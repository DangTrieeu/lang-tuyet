import '@fontsource/bellota/700.css'
import { NAME_MAX_WIDTH } from '../core/layout'

/**
 * Biến một chuỗi chữ thành các điểm đích (đơn vị thế giới, tâm 0,0, x phải, y lên)
 * để hạt tuyết bay tới. Vẽ bằng Bellota 700 lên canvas rồi lấy mẫu điểm sáng.
 */

const FONT_FAMILY = `Bellota, 'Be Vietnam Pro', system-ui, sans-serif`
/** Số pixel canvas trên mỗi đơn vị thế giới. */
const PX_PER_UNIT = 420
/** Chữ không cao quá mức này (đơn vị thế giới) để 3 dòng không chạm kính. */
const MAX_FONT_WORLD = 0.46
const MAX_BLOCK_HEIGHT = 1.15
const LINE_HEIGHT = 1.22
const MAX_CHARS = 72
/** Độ dày viền thêm quanh nét chữ, tính theo cỡ chữ (em). */
const STROKE_EM = 0.025

/** Chờ Bellota 700 (có timeout, không bao giờ treo). */
export function waitForFont(sample: string, timeoutMs = 2500): Promise<void> {
  if (!document.fonts) return Promise.resolve()
  const load = Promise.all([
    document.fonts.load(`700 64px Bellota`, sample || 'Aa'),
    // luôn nạp tập con tiếng Việt để dấu không rơi về font dự phòng
    document.fonts.load(`700 64px Bellota`, 'ẤẦẨẪẬỄỆỒỔỖỘƠỜỞỠỢƯỨỪỬỮỰ'),
  ]).then(() => undefined, () => undefined)
  const timeout = new Promise<void>((res) => setTimeout(res, timeoutMs))
  return Promise.race([load, timeout])
}

/** Chia các từ thành tối đa 3 dòng, chọn cách chia cho cỡ chữ lớn nhất. */
function bestLayout(words: string[], measure: (s: string) => number) {
  const n = words.length
  let best: { lines: string[]; font: number } | null = null
  const tryLines = (lines: string[]) => {
    // cỡ chữ tính trên 1 đơn vị font; width đo ở font 100px
    const widest = Math.max(...lines.map((l) => measure(l))) / 100 // theo "em"
    const byWidth = NAME_MAX_WIDTH / Math.max(0.001, widest)
    const byHeight = MAX_BLOCK_HEIGHT / (LINE_HEIGHT * lines.length)
    const font = Math.min(MAX_FONT_WORLD, byWidth, byHeight)
    // ưu tiên ít dòng khi cỡ chữ gần bằng nhau
    const score = font * (1 - 0.04 * (lines.length - 1))
    if (!best || score > best.font * (1 - 0.04 * (best.lines.length - 1))) best = { lines, font }
  }
  tryLines([words.join(' ')])
  if (n >= 2) for (let i = 1; i < n; i++) tryLines([words.slice(0, i).join(' '), words.slice(i).join(' ')])
  if (n >= 3)
    for (let i = 1; i < n - 1; i++)
      for (let j = i + 1; j < n; j++)
        tryLines([words.slice(0, i).join(' '), words.slice(i, j).join(' '), words.slice(j).join(' ')])
  return best!
}

/** mulberry32 */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Trả về `total` điểm (x,y,z) trong Float32Array. Rỗng (null) nếu chữ trống.
 */
export function sampleText(raw: string, total: number, out: Float32Array): boolean {
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS)
  if (!text) return false
  const words = text.split(' ').slice(0, 14)

  const measureCanvas = document.createElement('canvas')
  const mctx = measureCanvas.getContext('2d')!
  mctx.font = `700 100px ${FONT_FAMILY}`
  const layout = bestLayout(words, (s) => mctx.measureText(s).width)

  const fontPx = layout.font * PX_PER_UNIT
  const linePx = fontPx * LINE_HEIGHT
  const pad = Math.ceil(fontPx * 0.5)
  const cw = Math.ceil(NAME_MAX_WIDTH * PX_PER_UNIT) + pad * 2
  const ch = Math.ceil(fontPx * 1.4 + linePx * (layout.lines.length - 1)) + pad * 2
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'
  ctx.font = `700 ${fontPx}px ${FONT_FAMILY}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  // Làm nét chữ dày thêm một chút: hạt tuyết rải rời nên các chi tiết mảnh (thanh ngang chữ G,
  // dấu thanh) dễ mất, khiến "G" trông như số 6.
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = fontPx * STROKE_EM
  ctx.lineJoin = 'round'
  layout.lines.forEach((l, i) => {
    const y = pad + fontPx * 0.95 + linePx * i
    ctx.fillText(l, cw / 2, y)
    ctx.strokeText(l, cw / 2, y)
  })

  const data = ctx.getImageData(0, 0, cw, ch).data
  const lit: number[] = []
  let minX = cw, maxX = 0, minY = ch, maxY = 0
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (data[(y * cw + x) * 4 + 3] > 110) {
        lit.push(y * cw + x)
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (lit.length === 0) return false
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2

  const rand = rng(text.length * 7919 + 17)
  // xáo trộn rồi lấy lần lượt; nếu thiếu điểm thì quay vòng với độ lệch dưới pixel
  for (let i = lit.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const t = lit[i]; lit[i] = lit[j]; lit[j] = t
  }
  for (let k = 0; k < total; k++) {
    const p = lit[k % lit.length]
    const px = (p % cw) + rand()
    const py = Math.floor(p / cw) + rand()
    out[k * 3] = (px - cx) / PX_PER_UNIT
    out[k * 3 + 1] = -(py - cy) / PX_PER_UNIT
    out[k * 3 + 2] = (rand() - 0.5) * 0.05
  }
  return true
}
