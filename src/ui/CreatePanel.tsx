import { useEffect, useId, useRef, useState } from 'react'
import { THEMES, THEME_IDS, type ThemeId } from '../core/palette'
import { CARD_LIMITS, useApp, type Card } from '../core/store'
import { cardUrl } from './share'
import { IconCheck, IconClose, IconCopy, IconShare, usePanelFocus } from './util'

/** Bản nháp giữ lại khi đóng rồi mở lại panel. */
const draft = { to: '', from: '', message: '' }

type Status = { kind: 'idle' } | { kind: 'ok'; text: string } | { kind: 'manual'; text: string }

const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

/**
 * Form soạn quả cầu. Bottom sheet trên mobile, panel bên phải trên desktop (CSS).
 * Đóng bằng bất kỳ cách nào cũng trả lại theme cũ.
 */
export function CreatePanel({ onClose }: { onClose: () => void }) {
  const setTheme = useApp((s) => s.setTheme)
  const [to, setTo] = useState(draft.to)
  const [from, setFrom] = useState(draft.from)
  const [message, setMessage] = useState(draft.message)
  const [theme, setPick] = useState<ThemeId>(() => useApp.getState().theme)
  const [url, setUrl] = useState('')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [copied, setCopied] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const linkRef = useRef<HTMLInputElement>(null)
  const uid = useId()

  Object.assign(draft, { to, from, message })

  // Trả lại theme cũ khi panel đóng, bất kể đóng bằng đường nào.
  useEffect(() => {
    const before = useApp.getState().theme
    return () => useApp.getState().setTheme(before)
  }, [])

  usePanelFocus(ref, onClose, { trap: true, initial: () => ref.current })

  const card = (): Card => ({ to, from, message, theme })
  const hasMessage = message.trim().length > 0

  const pick = (id: ThemeId) => {
    setPick(id)
    setTheme(id)
    setUrl('')
    setCopied(false)
    setStatus({ kind: 'idle' })
  }
  const edit = <T extends string>(set: (v: T) => void) => (v: T) => {
    set(v)
    setCopied(false)
    setStatus({ kind: 'idle' })
  }

  const reveal = (link: string) => {
    setUrl(link)
    requestAnimationFrame(() => {
      const el = linkRef.current
      if (!el) return
      el.scrollIntoView({ block: 'nearest' })
    })
  }
  const selectLink = () => {
    const el = linkRef.current
    if (!el) return false
    el.focus({ preventScroll: true })
    el.select()
    el.setSelectionRange(0, el.value.length)
    return true
  }

  const copy = async () => {
    const link = cardUrl(card())
    reveal(link)
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setStatus({ kind: 'ok', text: 'Đã sao chép link. Dán vào tin nhắn là gửi được.' })
      return
    } catch {
      /* thử cách cũ bên dưới */
    }
    // Chờ ô link render rồi chọn sẵn để người dùng tự sao chép nếu cách cũ cũng hỏng.
    await new Promise((r) => requestAnimationFrame(() => r(null)))
    let done = false
    if (selectLink()) {
      try {
        done = document.execCommand('copy')
      } catch {
        done = false
      }
    }
    if (done) {
      setCopied(true)
      setStatus({ kind: 'ok', text: 'Đã sao chép link. Dán vào tin nhắn là gửi được.' })
    } else {
      setCopied(false)
      setStatus({ kind: 'manual', text: 'Trình duyệt không cho sao chép tự động. Link đã được chọn sẵn ở trên: nhấn giữ rồi chọn Sao chép, hoặc nhấn Ctrl+C.' })
    }
  }

  const share = async () => {
    const link = cardUrl(card())
    try {
      await navigator.share({
        title: 'Làng Tuyết',
        text: `${from.trim() || 'Một người bạn'} gửi bạn một quả cầu tuyết Giáng Sinh`,
        url: link,
      })
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return
      reveal(link)
      await new Promise((r) => requestAnimationFrame(() => r(null)))
      selectLink()
      setStatus({ kind: 'manual', text: 'Không mở được hộp chia sẻ. Hãy sao chép link ở trên.' })
    }
  }

  const left = CARD_LIMITS.message - message.length
  return (
    <div ref={ref} className="sheet" role="dialog" aria-modal="true" aria-labelledby={`${uid}-t`} tabIndex={-1}>
      <div className="grip" aria-hidden="true" />
      <header>
        <h2 id={`${uid}-t`} className="title">Gửi quả cầu của bạn</h2>
        <button type="button" className="iconbtn" onClick={onClose} aria-label="Đóng, không lưu" title="Đóng">
          <IconClose />
        </button>
      </header>
      <form className="form" onSubmit={(e) => { e.preventDefault(); if (hasMessage) void copy() }} autoComplete="off">
        <div className="row2">
          <div className="field">
            <label className="lab" htmlFor={`${uid}-to`}>Gửi tới</label>
            <input id={`${uid}-to`} type="text" value={to} maxLength={CARD_LIMITS.to} placeholder="Tên người nhận" enterKeyHint="next"
              onChange={(e) => edit(setTo)(e.target.value)} />
          </div>
          <div className="field">
            <label className="lab" htmlFor={`${uid}-from`}>Từ</label>
            <input id={`${uid}-from`} type="text" value={from} maxLength={CARD_LIMITS.from} placeholder="Tên của bạn" enterKeyHint="next"
              onChange={(e) => edit(setFrom)(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <div className="lab">
            <label htmlFor={`${uid}-msg`}>Lời chúc</label>
            <span id={`${uid}-cnt`} className={`count${left <= 20 ? ' warn' : ''}`}>{message.length}/{CARD_LIMITS.message}</span>
          </div>
          <textarea id={`${uid}-msg`} rows={3} value={message} maxLength={CARD_LIMITS.message} aria-describedby={`${uid}-cnt`}
            placeholder="Chúc bạn một mùa Giáng Sinh thật ấm…" onChange={(e) => edit(setMessage)(e.target.value)} />
        </div>
        <fieldset className="themes">
          <legend>Tông màu (xem trước ngay trên quả cầu)</legend>
          <div className="grid">
            {THEME_IDS.map((id) => {
              const t = THEMES[id]
              return (
                <label key={id}>
                  <input type="radio" name={`${uid}-theme`} className="sr" checked={theme === id} onChange={() => pick(id)} />
                  <span className="theme-card">
                    <span className="sw" style={{ background: `linear-gradient(135deg, ${t.nightDeep}, ${t.night} 55%, ${t.snowShade})`, ['--dot' as string]: t.glow }} />
                    {t.label}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div className="actions-row">
          <button type="submit" className="btn primary" disabled={!hasMessage} aria-describedby={`${uid}-st`}>
            {copied ? <IconCheck /> : <IconCopy />} {copied ? 'Đã sao chép' : 'Sao chép link'}
          </button>
          {canShare && (
            <button type="button" className="btn ghost iconish" disabled={!hasMessage} onClick={() => void share()} aria-label="Chia sẻ" title="Chia sẻ">
              <IconShare />
            </button>
          )}
          <button type="button" className="btn ghost" onClick={onClose}>{copied ? 'Xong' : 'Hủy'}</button>
        </div>

        {url && (
          <div className="linkbox-wrap">
            <label className="lab sr" htmlFor={`${uid}-link`}>Link quả cầu</label>
            <input id={`${uid}-link`} ref={linkRef} type="text" className="linkbox" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
          </div>
        )}
        <p id={`${uid}-st`} className={`status ${status.kind === 'ok' ? 'ok' : status.kind === 'manual' ? 'err' : ''}`} role="status" aria-live="polite">
          {status.kind !== 'idle' ? status.text : !hasMessage ? 'Viết đôi dòng lời chúc để tạo link.' : ''}
        </p>
      </form>
    </div>
  )
}
