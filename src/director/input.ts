import { addShake, markDragEnd } from '../core/live'
import type { CameraRig } from './cameraRig'

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Tốc độ (số lần cạnh ngắn của viewport / giây) để coi là "lắc" thay vì "xoay". */
const SHAKE_SPEED = 1.6
const MIN_SAMPLE_MS = 10
/** Nét kéo dài hơn mức này (px) thì không còn được coi là chạm. */
const DRAG_TAP_PX = 12
/** Một chiều kéo nhanh phải đảo chiều trong khoảng này mới tính là lắc. */
const REVERSAL_WINDOW_MS = 420

interface Options {
  /** Có cho phép xoay/lắc lúc này không (khác loading/ready/intro). */
  enabled: () => boolean
  /** Chạm vào cảnh khi đang intro: bỏ qua intro. */
  onTapDuringIntro: () => void
  /** Cho biết intro đang chạy, để quyết định onTapDuringIntro. */
  introActive: () => boolean
}

/**
 * Điều khiển bằng chuột/chạm trên canvas: kéo chậm = xoay, kéo nhanh đổi chiều = lắc, bánh xe/chụm = zoom.
 * Trả về hàm gỡ.
 */
export function attachPointerControls(el: HTMLElement, rig: CameraRig, opt: Options): () => void {
  const pointers = new Map<number, { x: number; y: number }>()
  let pinchDist = 0
  // trạng thái kéo một ngón
  let lastX = 0, lastY = 0, lastT = 0
  let accX = 0, accY = 0
  let vx = 0, vy = 0
  let fastDX = 0, fastDY = 0, fastT = -1e9
  let rotVelYaw = 0, rotVelPitch = 0
  /** tổng quãng đường nét kéo hiện tại (px) và có lắc trong nét này không */
  let pathLen = 0
  let shook = false

  const size = () => Math.max(240, Math.min(el.clientWidth || innerWidth, el.clientHeight || innerHeight))

  const resetStroke = (x: number, y: number, t: number) => {
    lastX = x; lastY = y; lastT = t
    accX = accY = 0
    vx = vy = 0
    fastT = -1e9
    rotVelYaw = rotVelPitch = 0
    pathLen = 0
    shook = false
  }

  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) {
      resetStroke(e.clientX, e.clientY, e.timeStamp)
      rig.dragging = true
      rig.yawVel = rig.pitchVel = 0
      rig.touch()
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onUp)
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y)
    }
    if (opt.introActive()) opt.onTapDuringIntro()
  }

  const onMove = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    p.x = e.clientX
    p.y = e.clientY

    if (pointers.size >= 2) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinchDist > 0 && d > 0) rig.zoomBy(pinchDist / d)
      pinchDist = d
      return
    }
    if (!opt.enabled()) return

    pathLen += Math.hypot(e.clientX - lastX, e.clientY - lastY)
    accX += e.clientX - lastX
    accY += e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    const dt = e.timeStamp - lastT
    if (dt < MIN_SAMPLE_MS) return
    const s = size()
    const k = 1000 / dt / s
    const ix = accX * k, iy = accY * k
    // làm mượt nhẹ để một mẫu nhiễu không bị coi là cú giật
    vx = vx * 0.4 + ix * 0.6
    vy = vy * 0.4 + iy * 0.6
    const speed = Math.hypot(vx, vy)
    const dx = accX, dy = accY
    accX = accY = 0
    lastT = e.timeStamp

    // phát hiện lắc: đang nhanh và ngược hướng với đoạn nhanh trước đó
    if (speed > SHAKE_SPEED) {
      const ux = vx / speed, uy = vy / speed
      if (e.timeStamp - fastT < REVERSAL_WINDOW_MS && ux * fastDX + uy * fastDY < -0.35) {
        const strength = 0.3 + 0.6 * clamp((speed - SHAKE_SPEED) / (SHAKE_SPEED * 2.5), 0, 1)
        addShake(strength, ux, -uy)
        shook = true
      }
      fastDX = ux
      fastDY = uy
      fastT = e.timeStamp
    }

    // xoay: giảm dần khi kéo quá nhanh để lắc không làm quả cầu quay tít
    const rot = 1 - 0.9 * smoothstep(SHAKE_SPEED * 0.65, SHAKE_SPEED * 1.4, speed)
    const yawStep = (-dx / s) * 2.2 * rot
    const pitchStep = (dy / s) * 1.7 * rot
    rig.rotate(yawStep, pitchStep)
    const inv = 1000 / dt
    rotVelYaw = rotVelYaw * 0.5 + yawStep * inv * 0.5
    rotVelPitch = rotVelPitch * 0.5 + pitchStep * inv * 0.5
  }

  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId)
    if (pointers.size === 0) {
      rig.dragging = false
      // kéo xa hoặc vừa lắc: cú thả tay này không phải là một cú chạm (kể cả khi thả đúng chỗ bấm xuống)
      if (shook || pathLen > DRAG_TAP_PX) markDragEnd()
      // chỉ giữ quán tính nếu còn đang di chuyển ngay trước khi thả
      if (e.timeStamp - lastT < 90) rig.fling(rotVelYaw, rotVelPitch)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    } else if (pointers.size === 1) {
      const [p] = [...pointers.values()]
      resetStroke(p.x, p.y, e.timeStamp)
      pinchDist = 0
    }
  }

  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
    rig.zoomBy(Math.exp(clamp(e.deltaY * unit, -240, 240) * 0.0011))
  }

  el.addEventListener('pointerdown', onDown)
  el.addEventListener('wheel', onWheel, { passive: false })
  return () => {
    el.removeEventListener('pointerdown', onDown)
    el.removeEventListener('wheel', onWheel)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    rig.dragging = false
  }
}

/** Phím Space = lắc. Bỏ qua khi đang gõ vào ô nhập hoặc bấm nút. */
export function attachKeyboardShake(enabled: () => boolean): () => void {
  let dir = 1
  let last = 0
  const onKey = (e: KeyboardEvent) => {
    if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey) return
    const t = e.target as HTMLElement | null
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName))) return
    if (!enabled()) return
    e.preventDefault()
    const now = performance.now()
    if (e.repeat && now - last < 180) return
    last = now
    dir = -dir
    addShake(0.9, dir, 0.3)
  }
  window.addEventListener('keydown', onKey)
  return () => window.removeEventListener('keydown', onKey)
}
