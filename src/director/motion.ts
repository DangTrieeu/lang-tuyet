import { addShake } from '../core/live'

type MotionCtor = typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> }

let state: 'unknown' | 'granted' | 'denied' = 'unknown'
let pending = false
let attempts = 0
let listening = false
let enabledFn: () => boolean = () => true

let gx = 0, gy = 0, gz = 0, have = false

function onMotion(e: DeviceMotionEvent) {
  const g = e.accelerationIncludingGravity
  if (!g || g.x == null || g.y == null || g.z == null) return
  if (!have) {
    gx = g.x; gy = g.y; gz = g.z; have = true
    return
  }
  const dx = g.x - gx, dy = g.y - gy, dz = g.z - gz
  gx = g.x; gy = g.y; gz = g.z
  if (!enabledFn()) return
  const mag = Math.hypot(dx, dy, dz)
  const s = Math.min(1, Math.max(0, (mag - 6) / 22))
  if (s > 0.04) addShake(s * 0.1, Math.max(-1, Math.min(1, dx / 18)), Math.max(-1, Math.min(1, -dy / 18)))
}

function start() {
  if (listening) return
  listening = true
  window.addEventListener('devicemotion', onMotion)
}

/**
 * Xin quyền cảm biến. iOS bắt buộc gọi trong cú chạm của người dùng,
 * nên hàm này phải được gọi đồng bộ từ trình xử lý click/touchend.
 */
export function requestMotion(enabled?: () => boolean) {
  if (enabled) enabledFn = enabled
  if (state !== 'unknown' || pending || typeof DeviceMotionEvent === 'undefined') return
  const D = DeviceMotionEvent as MotionCtor
  if (typeof D.requestPermission !== 'function') {
    state = 'granted'
    start()
    return
  }
  if (attempts >= 4) return
  attempts++
  pending = true
  D.requestPermission()
    .then((r) => {
      state = r === 'granted' ? 'granted' : 'denied'
      if (state === 'granted') start()
    })
    .catch(() => {
      // không nằm trong cú chạm hợp lệ: thử lại ở lần chạm sau
      state = 'unknown'
    })
    .finally(() => {
      pending = false
    })
}

export function stopMotion() {
  window.removeEventListener('devicemotion', onMotion)
  listening = false
}
