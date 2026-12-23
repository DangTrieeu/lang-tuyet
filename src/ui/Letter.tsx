import { useRef } from 'react'
import { useApp, type Card } from '../core/store'
import { usePanelFocus } from './util'

export const DEFAULT_LETTER: Card = {
  to: '',
  from: 'Làng Tuyết',
  message: 'Chúc bạn một đêm Giáng Sinh thật ấm.\nNgoài kia tuyết cứ rơi, còn trong này luôn có một ngọn đèn đang đợi bạn về.',
  theme: 'dem-xanh',
}

/** Nội dung bức thư; chỉ render dạng text (lời chúc là dữ liệu không tin cậy). */
export function LetterBody({ card }: { card: Card | null }) {
  const c = card && card.message ? card : { ...DEFAULT_LETTER, to: card?.to ?? '', from: card?.from || DEFAULT_LETTER.from }
  return (
    <>
      <h2 id="letter-title" className="title">{c.to ? `Gửi ${c.to},` : 'Gửi bạn,'}</h2>
      <p className="body">{c.message}</p>
      <p className="sign">{c.from ? `– ${c.from}` : '– Một người bạn'}</p>
    </>
  )
}

/** Phase gift: lời chúc hiện như bức thư. Đóng thì về explore. */
export function Letter() {
  const received = useApp((s) => s.received)
  const setPhase = useApp((s) => s.setPhase)
  const ref = useRef<HTMLDivElement>(null)
  const close = () => setPhase('explore')
  usePanelFocus(ref, close, { trap: false, initial: () => ref.current?.querySelector<HTMLElement>('[data-close]') ?? null })
  return (
    <div className="letter-wrap">
      <div ref={ref} className="letter" role="dialog" aria-labelledby="letter-title" tabIndex={-1}>
        <span className="seal" aria-hidden="true" />
        <div className="scroll">
          <LetterBody card={received} />
        </div>
        <div className="actions">
          <button type="button" className="btn ghost small" onClick={() => setPhase('create')}>Gửi quả cầu của bạn</button>
          <button type="button" className="btn primary small" data-close onClick={close}>Đóng thư</button>
        </div>
      </div>
    </div>
  )
}
