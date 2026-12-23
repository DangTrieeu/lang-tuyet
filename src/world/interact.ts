import { justDragged } from '../core/live'
import { useApp } from '../core/store'

/** Chỉ cho chạm khi đã vào pha khám phá, đã thức dậy, và không phải cú kéo. */
export function canTouch(e: { delta: number }) {
  const s = useApp.getState()
  return s.phase === 'explore' && s.awakened && e.delta < 6 && !justDragged()
}
export function touchable() {
  const s = useApp.getState()
  return s.phase === 'explore' && s.awakened
}
export const pointerOver = () => {
  if (touchable()) document.body.style.cursor = 'pointer'
}
export const pointerOut = () => {
  document.body.style.cursor = ''
}

/** Công cụ gỡ lỗi: chỉ khi ?debug, gom vào window.__world. */
export function debugWorld(extra: Record<string, unknown>) {
  if (typeof location === 'undefined' || !new URLSearchParams(location.search).has('debug')) return
  const w = window as unknown as { __world?: Record<string, unknown> }
  w.__world = Object.assign(w.__world ?? {}, extra)
}
