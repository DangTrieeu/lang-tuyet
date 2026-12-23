import { useEffect, useRef, useState } from 'react'
import { addShake } from '../core/live'
import { SECRET_IDS, useApp, useTheme } from '../core/store'
import { CreatePanel } from './CreatePanel'
import { Letter } from './Letter'
import { TopBar } from './TopBar'
import { Fade, IconEnter, IconSend, themeVars } from './util'

const BULB_COLORS = ['#ffcf6b', '#ff6a55', '#7fd6ff', '#fff1cf', '#ff9bb0', '#a4f0d5']
const BULBS = 13

/** Nhịp thắp đèn: bóng đầu tiên sau BULB_START ms, rồi cứ BULB_STEP ms thắp thêm một bóng. */
const BULB_START = 350
const BULB_STEP = 250

/** Dây đèn: thắp lần lượt từng bóng một. */
function Loading({ done }: { done: boolean }) {
  const [lit, setLit] = useState(0)
  useEffect(() => {
    if (done) {
      setLit(BULBS)
      return
    }
    // Không có tiến độ thật (mọi thứ dựng bằng code, chỉ chờ biên dịch shader), nên dây đèn
    // thắp theo nhịp cố định. Director giữ màn này tối thiểu LOADING_MIN_MS để thắp đủ cả dây
    // và dừng lại một nhịp; nếu máy chậm hơn thì bóng cuối nhấp nháy chờ.
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const n = Math.min(BULBS, Math.max(0, Math.floor((now - t0 - BULB_START) / BULB_STEP) + 1))
      setLit((v) => (v === n ? v : n))
      if (n < BULBS) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [done])
  const p = lit / BULBS

  // Dây võng: đường cong bậc hai, bóng đặt đều theo tham số t.
  const pts = Array.from({ length: BULBS }, (_, i) => {
    const t = (i + 0.5) / BULBS
    const x = 2 * (1 - t) * t * 300 + t * t * 600
    const y = (1 - t) ** 2 * 26 + 2 * (1 - t) * t * 96 + t * t * 26
    return { x, y, t }
  })
  return (
    <div className="screen loading" role="progressbar" aria-label="Đang tải" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}>
      <h1 className="title brand">Làng Tuyết</h1>
      <svg className="lights" viewBox="0 0 600 120" aria-hidden="true">
        <path className="wire" d="M0 26 Q300 96 600 26" />
        {pts.map((b, i) => (
          <g key={i}>
            <rect className="cap" x={b.x - 3} y={b.y - 1} width="6" height="8" rx="1.5" />
            <ellipse
              className={`bulb${i < lit ? ' on' : ''}${!done && lit >= BULBS && i === BULBS - 1 ? ' wait' : ''}`}
              cx={b.x}
              cy={b.y + 15}
              rx="7"
              ry="10"
              style={{ color: BULB_COLORS[i % BULB_COLORS.length] }}
            />
          </g>
        ))}
      </svg>
      <p className="caption">{done ? 'Sẵn sàng' : 'Đang thắp đèn…'}</p>
    </div>
  )
}

function Ready() {
  const to = useApp((s) => s.received?.to)
  const from = useApp((s) => s.received?.from)
  const setPhase = useApp((s) => s.setPhase)
  return (
    <div className="screen ready">
      <div className="head">
        <p className="eyebrow">Làng Tuyết</p>
        <h1 className="title">{to ? `${to} ơi, có quà cho bạn` : 'Có quà cho bạn'}</h1>
        {from && <p className="from">từ {from}</p>}
      </div>
      <div className="foot">
        <button type="button" className="btn primary big hit" onClick={() => setPhase('intro')}>
          Bước vào làng <IconEnter />
        </button>
        <p className="note">Bật loa để nghe trọn vẹn nhé</p>
      </div>
    </div>
  )
}

function Intro() {
  const setPhase = useApp((s) => s.setPhase)
  return (
    <div className="screen intro">
      <p className="line">Đêm Giáng Sinh, cả ngôi làng đang ngủ…</p>
      <button type="button" className="btn ghost small" onClick={() => setPhase('explore')}>Bỏ qua</button>
    </div>
  )
}

function Secrets() {
  const found = useApp((s) => s.secrets.length)
  const [toast, setToast] = useState('')
  const prev = useRef(found)
  useEffect(() => {
    if (found > prev.current) {
      setToast(found >= SECRET_IDS.length ? 'Đủ ba bí mật rồi. Nhìn lên mặt trăng nhé.' : `Bạn vừa tìm được một bí mật (${found}/${SECRET_IDS.length})`)
      const id = setTimeout(() => setToast(''), 3600)
      prev.current = found
      return () => clearTimeout(id)
    }
    prev.current = found
  }, [found])
  return (
    <>
      <div className={`secrets${found >= SECRET_IDS.length ? ' done' : ''}`} title="Bí mật" role="img" aria-label={`Bí mật đã tìm thấy: ${found} trên ${SECRET_IDS.length}`}>
        {SECRET_IDS.map((id, i) => <i key={id} className={i < found ? 'on' : ''} />)}
      </div>
      <div role="status" aria-live="polite">{toast && <p className="toast">{toast}</p>}</div>
    </>
  )
}

function Explore() {
  const awakened = useApp((s) => s.awakened)
  const giftOpened = useApp((s) => s.giftOpened)
  const setPhase = useApp((s) => s.setPhase)
  const openGift = useApp((s) => s.openGift)
  return (
    <div className="screen">
      <Secrets />
      <div className="hud-bottom">
        {!awakened ? (
          <button type="button" key="shake" className="hint" onClick={() => addShake(0.9, (Math.random() - 0.5) * 2, 0.4)}>
            Lắc thử xem
            <small>Kéo quả cầu, hoặc lắc điện thoại</small>
          </button>
        ) : !giftOpened ? (
          <button type="button" key="gift" className="hint" onClick={openGift}>
            Trên bàn có một hộp quà
            <small>Chạm vào hộp quà để mở</small>
          </button>
        ) : (
          <button type="button" key="reread" className="hint" onClick={() => setPhase('gift')}>
            Đọc lại lời chúc
          </button>
        )}
        <button type="button" className="btn primary" onClick={() => setPhase('create')}>
          <IconSend /> Gửi quả cầu của bạn
        </button>
      </div>
    </div>
  )
}

export function Overlay() {
  const phase = useApp((s) => s.phase)
  const reduced = useApp((s) => s.reducedMotion)
  const setPhase = useApp((s) => s.setPhase)
  const theme = useTheme()
  return (
    <div className="ui" style={themeVars(theme)} data-phase={phase} data-reduced={reduced ? '' : undefined}>
      <Fade show={phase === 'loading'} ms={700} delay={650} className="screen"><Loading done={phase !== 'loading'} /></Fade>
      <Fade show={phase === 'ready'} ms={500} className="screen"><Ready /></Fade>
      <Fade show={phase === 'intro'} ms={500} className="screen"><Intro /></Fade>
      {phase === 'explore' && <Explore />}
      {phase === 'gift' && <Letter />}
      {phase === 'create' && <CreatePanel onClose={() => setPhase('explore')} />}
      <TopBar />
    </div>
  )
}
