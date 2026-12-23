import { useState } from 'react'
import { useApp, useTheme } from '../core/store'
import { CreatePanel } from './CreatePanel'
import { LetterBody } from './Letter'
import { IconSend, themeVars } from './util'

const FLAKES = Array.from({ length: 34 }, (_, i) => ({
  x: 55 + ((i * 97) % 290),
  y: 20 + ((i * 53) % 90),
  r: 1.2 + ((i * 7) % 5) * 0.45,
  d: 7 + ((i * 13) % 9),
  delay: -((i * 29) % 11),
}))
const STARS = [[86, 70], [130, 48], [168, 96], [236, 56], [312, 92], [102, 118], [284, 128], [352, 150], [60, 160]]

/** Quả cầu tự vẽ bằng SVG: dùng khi thiết bị không có WebGL. */
function StaticGlobe() {
  return (
    <svg viewBox="0 0 400 430" role="img" aria-label="Quả cầu tuyết: ngôi làng nhỏ có cây thông sáng đèn dưới ánh trăng">
      <defs>
        <clipPath id="fb-clip"><circle cx="200" cy="185" r="160" /></clipPath>
        <radialGradient id="fb-sky" cx="50%" cy="30%" r="80%">
          <stop offset="0" stopColor="var(--night)" />
          <stop offset="1" stopColor="var(--night-deep)" />
        </radialGradient>
        <radialGradient id="fb-moonglow"><stop offset="0" stopColor="var(--moon)" stopOpacity=".55" /><stop offset="1" stopColor="var(--moon)" stopOpacity="0" /></radialGradient>
        <linearGradient id="fb-wood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--wood)" /><stop offset="1" stopColor="#2b1810" /></linearGradient>
      </defs>
      <ellipse cx="200" cy="410" rx="170" ry="14" fill="#000" opacity=".35" />
      {/* đế gỗ */}
      <path d="M86 332 Q200 356 314 332 L336 392 Q200 418 64 392 Z" fill="url(#fb-wood)" />
      <path d="M86 332 Q200 356 314 332 L318 346 Q200 372 82 346 Z" fill="#000" opacity=".18" />
      <path d="M72 372 Q200 398 328 372" fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" opacity=".9" />

      <circle cx="200" cy="185" r="160" fill="url(#fb-sky)" />
      <g clipPath="url(#fb-clip)">
        {STARS.map(([x, y], i) => <circle key={i} className="twinkle" cx={x} cy={y} r="1.5" fill="#fff" style={{ ['--d' as string]: `${2.5 + (i % 4)}s`, ['--delay' as string]: `${-i * 0.7}s` }} />)}
        <circle cx="282" cy="96" r="58" fill="url(#fb-moonglow)" />
        <circle cx="282" cy="96" r="19" fill="var(--moon)" />
        <circle cx="290" cy="90" r="17" fill="var(--night)" opacity=".18" />
        {/* đồi tuyết */}
        <path d="M20 268 C90 246 150 256 200 258 C260 254 320 244 380 268 L380 380 L20 380Z" fill="var(--snowShade)" opacity=".7" />
        <path d="M20 278 C100 258 150 268 200 270 C260 266 320 256 380 278 L380 380 L20 380Z" fill="var(--snow)" />
        {/* nhà trái */}
        <rect x="72" y="256" width="46" height="36" fill="var(--wood)" />
        <path d="M63 258 L95 228 L127 258 Z" fill="var(--accent)" />
        <path d="M63 258 L95 228 L127 258" fill="none" stroke="var(--snow)" strokeWidth="3" strokeLinejoin="round" />
        <rect className="win" x="87" y="266" width="15" height="14" rx="1.5" />
        {/* nhà phải */}
        <rect x="286" y="254" width="42" height="34" fill="var(--wood)" />
        <path d="M278 256 L307 227 L336 256 Z" fill="var(--accent)" />
        <path d="M278 256 L307 227 L336 256" fill="none" stroke="var(--snow)" strokeWidth="3" strokeLinejoin="round" />
        <rect className="win" x="299" y="264" width="14" height="13" rx="1.5" style={{ animationDelay: '-1.4s' }} />
        {/* người tuyết */}
        <circle cx="150" cy="300" r="15" fill="var(--snow)" />
        <circle cx="150" cy="282" r="11" fill="var(--snow)" />
        <circle cx="150" cy="268" r="8" fill="var(--snow)" />
        <path d="M150 268 l11 2.5 -11 2z" fill="#f08a3c" />
        <circle cx="147" cy="266" r="1.1" fill="#1b1018" /><circle cx="153" cy="266" r="1.1" fill="#1b1018" />
        {/* cây thông */}
        <rect x="193" y="258" width="14" height="16" fill="var(--wood)" />
        <path d="M200 124 L238 192 H162 Z" fill="var(--pine)" />
        <path d="M200 152 L254 228 H146 Z" fill="var(--pine)" />
        <path d="M200 184 L270 264 H130 Z" fill="var(--pine)" />
        <path d="M200 124 L238 192 H162 Z M200 152 L254 228 H146 Z M200 184 L270 264 H130 Z" fill="#fff" opacity=".07" />
        {[[190, 168, 0], [212, 190, 1], [178, 210, 2], [222, 224, 3], [196, 244, 0], [160, 248, 1], [246, 248, 2], [204, 142, 3]].map(([x, y, c], i) => (
          <circle key={i} className="twinkle" cx={x} cy={y} r="3.4" fill={['#ffcf6b', '#ff6a55', '#7fd6ff', '#fff1cf'][c]} style={{ ['--d' as string]: `${2 + (i % 3)}s`, ['--delay' as string]: `${-i * 0.5}s` }} />
        ))}
        <path d="M200 108 l4 11 12 1 -9 8 3 12 -10 -7 -10 7 3 -12 -9 -8 12 -1z" fill="var(--glow)" className="twinkle" />
        {/* tuyết rơi */}
        {FLAKES.map((f, i) => <circle key={i} className="flake" cx={f.x} cy={f.y} r={f.r} style={{ ['--d' as string]: `${f.d}s`, ['--delay' as string]: `${f.delay}s` }} />)}
      </g>
      {/* mặt kính */}
      <circle cx="200" cy="185" r="160" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="2" />
      <path d="M78 130 A135 135 0 0 1 150 62" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="318" cy="268" rx="6" ry="14" transform="rotate(30 318 268)" fill="#fff" opacity=".12" />
    </svg>
  )
}

/** Trang tĩnh khi không có WebGL: vẫn đọc được lời chúc và gửi tiếp được. */
export function Fallback() {
  const received = useApp((s) => s.received)
  const reduced = useApp((s) => s.reducedMotion)
  const theme = useTheme()
  const [creating, setCreating] = useState(false)
  const style = themeVars(theme)
  return (
    <>
      <main className="fb" style={style} data-reduced={reduced ? '' : undefined}>
        <div className="fb-inner">
          <figure className="fb-globe"><StaticGlobe /></figure>
          <div className="fb-side">
            <h1 className="title">{received?.to ? `${received.to} ơi, có quà cho bạn` : 'Có quà cho bạn'}</h1>
            <section className="letter static" aria-labelledby="letter-title">
              <span className="seal" aria-hidden="true" />
              <div className="scroll"><LetterBody card={received} /></div>
            </section>
            <button type="button" className="btn primary" onClick={() => setCreating(true)}>
              <IconSend /> Gửi quả cầu của bạn
            </button>
            <p className="note">Thiết bị này chưa hiển thị được cảnh 3D nên bạn đang xem bản tĩnh.</p>
          </div>
        </div>
      </main>
      {creating && (
        <div className="ui" style={style} data-reduced={reduced ? '' : undefined}>
          <CreatePanel onClose={() => setCreating(false)} />
        </div>
      )}
    </>
  )
}
