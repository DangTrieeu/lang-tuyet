import { useEffect, useRef, useState } from 'react'
import { useApp, type Quality } from '../core/store'
import { IconGear, IconMuted, IconSound } from './util'

const QUALITIES: { id: Quality; label: string }[] = [
  { id: 'low', label: 'Thấp' },
  { id: 'medium', label: 'Vừa' },
  { id: 'high', label: 'Cao' },
]
const QUALITY_HELP: Record<Quality, string> = {
  low: 'Nhẹ nhất, hợp máy cũ hoặc pin yếu.',
  medium: 'Cân bằng giữa đẹp và mượt.',
  high: 'Đẹp nhất, cần máy khỏe.',
}

/** Góc phải trên: bật/tắt tiếng luôn hiện, menu nhỏ chọn chất lượng và giảm chuyển động. */
export function TopBar() {
  const muted = useApp((s) => s.muted)
  const toggleMuted = useApp((s) => s.toggleMuted)
  const quality = useApp((s) => s.quality)
  const setQuality = useApp((s) => s.setQuality)
  const reduced = useApp((s) => s.reducedMotion)
  const setReduced = useApp((s) => s.setReducedMotion)
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!menu.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <>
      <div className="topbar">
        <button type="button" className="iconbtn" onClick={toggleMuted} aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'} title={muted ? 'Bật tiếng' : 'Tắt tiếng'}>
          {muted ? <IconMuted /> : <IconSound />}
        </button>
        <button
          ref={btn}
          type="button"
          className="iconbtn"
          aria-label="Cài đặt hiển thị"
          title="Cài đặt hiển thị"
          aria-expanded={open}
          aria-controls="ui-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <IconGear />
        </button>
      </div>
      {open && (
        <div id="ui-menu" ref={menu} className="menu" role="group" aria-label="Cài đặt hiển thị">
          <fieldset>
            <legend>Chất lượng hình ảnh</legend>
            <div className="seg">
              {QUALITIES.map((q) => (
                <label key={q.id}>
                  <input type="radio" name="quality" className="sr" checked={quality === q.id} onChange={() => setQuality(q.id, true)} />
                  <span>{q.label}</span>
                </label>
              ))}
            </div>
            <p className="help">{QUALITY_HELP[quality]}</p>
          </fieldset>
          <label className="switch">
            Giảm chuyển động
            <input type="checkbox" role="switch" checked={reduced} onChange={(e) => setReduced(e.target.checked)} />
          </label>
        </div>
      )}
    </>
  )
}
