import { useEffect, useRef, useState } from 'react'
import { addShake, live } from '../core/live'
import { SECRET_IDS, useApp, useTheme } from '../core/store'
import { ContextLost } from './ContextLost'
import { CreatePanel } from './CreatePanel'
import { Letter } from './Letter'
import { TopBar } from './TopBar'
import { Fade, IconEnter, IconSend, SwipeDemo, themeVars } from './util'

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

/** Gợi ý "chạm thử" chỉ hiện một lần mỗi phiên, sau khi làng thức xong. */
let secretsTipDone = false
const SECRETS_TIP = 'Thử chạm vào người tuyết, ngôi nhà và cây thông nhé.'
/** Nhắc một lần sau chuyến bay đầu của ông già Noel: chạm mặt trăng để gọi lại. */
let moonTipDone = false
const MOON_TIP = 'Chạm vào mặt trăng để gọi lại ông già Noel.'

function Secrets() {
  const found = useApp((s) => s.secrets.length)
  const awakened = useApp((s) => s.awakened)
  const [toast, setToast] = useState('')
  const prev = useRef(found)
  const tipTimer = useRef(0)
  useEffect(() => {
    if (found > prev.current) {
      window.clearTimeout(tipTimer.current)
      secretsTipDone = true
      setToast(found >= SECRET_IDS.length ? 'Đủ ba bí mật rồi. Nhìn lên mặt trăng nhé.' : `Bạn vừa tìm được một bí mật (${found}/${SECRET_IDS.length})`)
      const id = setTimeout(() => setToast(''), 3600)
      prev.current = found
      return () => clearTimeout(id)
    }
    prev.current = found
  }, [found])
  // Làng thức dậy xong (live.wake chạm 1) mà chưa tìm được bí mật nào thì nhắc một lần.
  useEffect(() => {
    if (!awakened || secretsTipDone) return
    const poll = window.setInterval(() => {
      if (live.wake < 1) return
      window.clearInterval(poll)
      if (secretsTipDone || useApp.getState().secrets.length > 0) return
      secretsTipDone = true
      setToast(SECRETS_TIP)
      tipTimer.current = window.setTimeout(() => setToast((t) => (t === SECRETS_TIP ? '' : t)), 7000)
    }, 300)
    return () => window.clearInterval(poll)
  }, [awakened])
  useEffect(() => () => window.clearTimeout(tipTimer.current), [])
  const santaSeen = useApp((s) => s.santaSeen)
  useEffect(() => {
    if (!santaSeen || moonTipDone) return
    moonTipDone = true
    setToast(MOON_TIP)
    const id = window.setTimeout(() => setToast((t) => (t === MOON_TIP ? '' : t)), 9000)
    return () => window.clearTimeout(id)
  }, [santaSeen])
  return (
    <>
      <div className={`secrets${found >= SECRET_IDS.length ? ' done' : ''}`} title="Bí mật" role="img" aria-label={`Bí mật đã tìm thấy: ${found} trên ${SECRET_IDS.length}`}>
        {SECRET_IDS.map((id, i) => <i key={id} className={i < found ? 'on' : ''} />)}
        {awakened && <span className="secrets-label" aria-hidden="true">Bí mật {found}/{SECRET_IDS.length}</span>}
      </div>
      <div role="status" aria-live="polite">{toast && <p className="toast">{toast}</p>}</div>
    </>
  )
}

/** Sau chừng này ms vào cảnh mà chưa lắc: gợi ý nổi bật hơn và quả cầu tự lắc nhẹ mời gọi (một lần). */
const SHAKE_NUDGE_MS = 8000
let shakeInvited = false

function Explore() {
  const awakened = useApp((s) => s.awakened)
  const giftOpened = useApp((s) => s.giftOpened)
  const reduced = useApp((s) => s.reducedMotion)
  const setPhase = useApp((s) => s.setPhase)
  const openGift = useApp((s) => s.openGift)
  const [nudge, setNudge] = useState(false)
  const touch = useRef(matchMedia('(pointer: coarse)').matches).current
  useEffect(() => {
    if (awakened) {
      setNudge(false)
      return
    }
    const id = setTimeout(() => {
      setNudge(true)
      if (!shakeInvited && !reduced) {
        shakeInvited = true
        addShake(0.5, 1, 0.2) // đủ để tuyết khẽ xoáy, chưa đủ để đánh thức làng
      }
    }, SHAKE_NUDGE_MS)
    return () => clearTimeout(id)
  }, [awakened, reduced])
  return (
    <div className="screen">
      <Secrets />
      <div className="hud-bottom">
        {!awakened ? (
          <button type="button" key="shake" className={`hint shake-hint${nudge ? ' nudge' : ''}`} onClick={() => addShake(1.3, (Math.random() - 0.5) * 2, 0.4)}>
            <SwipeDemo />
            Kéo thật nhanh qua lại để lắc
            <small>{touch ? 'Hoặc lắc điện thoại' : 'Hoặc nhấn phím Space hai lần'}</small>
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
      <ContextLost />
    </div>
  )
}
