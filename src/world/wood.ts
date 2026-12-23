import * as THREE from 'three'
import { rng } from './geo'

/**
 * Vân gỗ vẽ bằng canvas. Vân chạy dọc theo trục y của ảnh (đổi theo x).
 * planks > 1: chia thành các tấm ván với khe tối và sắc độ khác nhau.
 */
export function makeWoodTexture(base: string, opts: { planks?: number; seed?: number; size?: number } = {}) {
  const size = opts.size ?? 256
  const planks = opts.planks ?? 1
  const r = rng(opts.seed ?? 5)
  const c = document.createElement('canvas')
  c.width = c.height = size
  const x = c.getContext('2d')!
  const b = new THREE.Color(base)
  // chuyển sang sRGB cho canvas
  const toS = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055))
  const srgb = (k: number, a = 1) => {
    const cc = b.clone().multiplyScalar(k)
    return `rgba(${toS(Math.min(1, cc.r))},${toS(Math.min(1, cc.g))},${toS(Math.min(1, cc.b))},${a})`
  }
  const pw = size / planks
  for (let p = 0; p < planks; p++) {
    const tone = 0.88 + r() * 0.24
    x.fillStyle = srgb(tone)
    x.fillRect(p * pw, 0, pw, size)
    for (let i = 0; i < 46; i++) {
      const px = p * pw + r() * pw
      const w = 0.6 + r() * 2.2
      x.fillStyle = srgb(tone * (r() < 0.5 ? 0.78 : 1.18), 0.28)
      x.beginPath()
      x.moveTo(px, 0)
      let cx = px
      for (let y = 0; y <= size; y += 32) {
        cx += (r() - 0.5) * 2.2
        x.lineTo(cx, y)
      }
      x.lineTo(cx + w, size)
      x.lineTo(px + w, 0)
      x.fill()
    }
    // mắt gỗ
    if (r() < 0.6) {
      const ex = p * pw + pw * (0.25 + r() * 0.5), ey = r() * size
      x.strokeStyle = srgb(tone * 0.6, 0.45)
      for (let k = 1; k < 4; k++) {
        x.lineWidth = 1.2
        x.beginPath()
        x.ellipse(ex, ey, 2 + k * 2.4, 6 + k * 7, 0, 0, Math.PI * 2)
        x.stroke()
      }
    }
    if (planks > 1) {
      x.fillStyle = 'rgba(0,0,0,0.5)'
      x.fillRect(p * pw, 0, 1.5, size)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}
