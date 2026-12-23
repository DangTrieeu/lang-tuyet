import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { Theme } from '../core/palette'

/** Độ sáng tương đối theo WCAG. */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}
/** Chữ tối hoặc sáng, chọn màu nào tương phản hơn trên nền `bg`. */
export function readableOn(bg: string): string {
  const l = luminance(bg)
  const dark = '#1b1018'
  const light = '#ffffff'
  const cr = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  return cr(l, luminance(dark)) >= cr(l, luminance(light)) ? dark : light
}

/** Đưa theme hiện tại vào biến CSS để giao diện đổi tông theo. */
export function themeVars(t: Theme): CSSProperties {
  return {
    '--night': t.night,
    '--night-deep': t.nightDeep,
    '--glow': t.glow,
    '--moon': t.moon,
    '--accent': t.accent,
    '--accent-soft': t.accentSoft,
    '--snow': t.snow,
    '--pine': t.pine,
    '--wood': t.wood,
    '--snowShade': t.snowShade,
    '--on-accent': readableOn(t.accent),
  } as CSSProperties
}

/** Giữ phần tử thêm `ms` mili giây sau khi `show` tắt để chạy hiệu ứng mờ dần. */
export function Fade({ show, ms = 500, delay = 0, className = '', children }: { show: boolean; ms?: number; delay?: number; className?: string; children: ReactNode }) {
  const [mounted, setMounted] = useState(show)
  useEffect(() => {
    if (show) {
      setMounted(true)
      return
    }
    const id = setTimeout(() => setMounted(false), ms + delay)
    return () => clearTimeout(id)
  }, [show, ms, delay])
  if (!show && !mounted) return null
  return (
    <div className={`${className} ${show ? 'is-in' : 'is-out'}`} inert={!show} style={{ '--fade-ms': `${ms}ms`, '--fade-delay': `${delay}ms` } as CSSProperties}>
      {children}
    </div>
  )
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'

/**
 * Quản lý focus cho panel: đưa focus vào khi mở, trả lại khi đóng, Esc để đóng,
 * và (nếu trap) giữ Tab quay vòng trong panel.
 */
export function usePanelFocus(ref: RefObject<HTMLElement | null>, onEscape: () => void, opts: { trap: boolean; initial?: () => HTMLElement | null }) {
  const esc = useRef(onEscape)
  esc.current = onEscape
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const previous = document.activeElement as HTMLElement | null
    const target = opts.initial?.() ?? root.querySelector<HTMLElement>(FOCUSABLE) ?? root
    target.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        esc.current()
        return
      }
      if (!opts.trap || e.key !== 'Tab') return
      const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || !root.contains(active))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !root.contains(active))) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (previous && previous !== document.body && previous.isConnected) previous.focus({ preventScroll: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/* Biểu tượng nét mảnh, tự vẽ. */
const svg = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false } as const
export const IconSound = () => (
  <svg {...svg}><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></svg>
)
export const IconMuted = () => (
  <svg {...svg}><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></svg>
)
export const IconGear = () => (
  <svg {...svg}><circle cx="12" cy="12" r="3" /><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" /></svg>
)
export const IconClose = () => (
  <svg {...svg}><path d="M6 6l12 12M18 6L6 18" /></svg>
)
export const IconCopy = () => (
  <svg {...svg} width={20} height={20}><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15" /></svg>
)
export const IconShare = () => (
  <svg {...svg} width={20} height={20}><path d="M12 15V4M8 8l4-4 4 4" /><path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12" /></svg>
)
export const IconCheck = () => (
  <svg {...svg} width={20} height={20}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)
export const IconGift = () => (
  <svg {...svg} width={20} height={20}><rect x="4" y="10" width="16" height="10" rx="2" /><path d="M3 7h18v3H3zM12 7v13M12 7c-1-3.5-5-4-5-1.6C7 7 9 7 12 7zM12 7c1-3.5 5-4 5-1.6C17 7 15 7 12 7z" /></svg>
)
/** Minh họa "kéo qua kéo lại": ngón tay (chấm) chạy ngang giữa hai mũi tên. */
export const SwipeDemo = () => (
  <svg className="swipe" width="64" height="24" viewBox="0 0 64 24" aria-hidden="true" focusable="false">
    <path d="M8 12h48M14 6l-6 6 6 6M50 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
    <circle className="dot" cx="32" cy="12" r="5.5" fill="#ffd9a8" />
  </svg>
)
export const IconEnter = () => (
  <svg {...svg} width={20} height={20}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)
export const IconSend = () => (
  <svg {...svg} width={20} height={20}><path d="M4 12l16-8-6 16-2.5-6.5L4 12z" /></svg>
)
