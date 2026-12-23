import { freq } from './songs'

/** Các nốt âm giai ngũ cung dùng cho tiếng đèn sáng lần lượt. */
const PENTA = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7'].map(freq)

export interface Bus {
  ctx: AudioContext
  /** đầu vào âm khô của hiệu ứng */
  sfx: AudioNode
  /** đầu vào của nhạc hộp */
  music: AudioNode
  /** nhánh vang chung */
  reverb: AudioNode
}

let noiseBuf: AudioBuffer | null = null
let noiseCtx: AudioContext | null = null
export function noise(ctx: AudioContext): AudioBuffer {
  if (noiseBuf && noiseCtx === ctx) return noiseBuf
  const len = ctx.sampleRate * 2
  const b = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  noiseBuf = b
  noiseCtx = ctx
  return b
}

/** Vang phòng nhỏ: xung đáp tổng hợp từ nhiễu tắt dần. */
export function makeReverb(ctx: AudioContext, seconds = 2.4): ConvolverNode {
  const len = Math.floor(ctx.sampleRate * seconds)
  const b = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const t = i / len
      lp += (Math.random() * 2 - 1 - lp) * 0.55
      d[i] = lp * Math.pow(1 - t, 3.2)
    }
  }
  const conv = ctx.createConvolver()
  conv.buffer = b
  return conv
}

function pan(ctx: AudioContext, v: number): StereoPannerNode | null {
  if (!ctx.createStereoPanner) return null
  const p = ctx.createStereoPanner()
  p.pan.value = v
  return p
}

interface TineOpts {
  vel?: number
  /** thời gian tắt dần của hài chính (giây) */
  decay?: number
  pan?: number
  dest?: AudioNode
  wet?: number
}

/** Một nốt hộp nhạc: hài chính ngân dài, hai hài kim loại không nguyên tỉ lệ tắt nhanh. */
export function tine(bus: Bus, f: number, t: number, o: TineOpts = {}) {
  const { ctx } = bus
  const vel = o.vel ?? 0.15
  const decay = o.decay ?? 1.9
  const out = ctx.createGain()
  out.gain.value = 1
  const p = pan(ctx, o.pan ?? 0)
  const dest = o.dest ?? bus.music
  if (p) { out.connect(p); p.connect(dest) } else out.connect(dest)
  if (o.wet !== 0) {
    const send = ctx.createGain()
    send.gain.value = o.wet ?? 0.5
    out.connect(send)
    send.connect(bus.reverb)
  }
  const partials: [number, number, number][] = [
    [1, 1, decay],
    [2.01, 0.28, decay * 0.35],
    [5.43, 0.1, decay * 0.1],
  ]
  for (const [ratio, amp, dec] of partials) {
    const fr = f * ratio
    if (fr > 14000) continue
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = fr
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(vel * amp, t + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec)
    osc.connect(g)
    g.connect(out)
    osc.start(t)
    osc.stop(t + dec + 0.05)
  }
}

function sweepNoise(bus: Bus, t: number, dur: number, f0: number, f1: number, q: number, peak: number, type: BiquadFilterType = 'bandpass', wet = 0.3) {
  const { ctx } = bus
  const src = ctx.createBufferSource()
  src.buffer = noise(ctx)
  src.loop = true
  const flt = ctx.createBiquadFilter()
  flt.type = type
  flt.Q.value = q
  flt.frequency.setValueAtTime(f0, t)
  flt.frequency.exponentialRampToValueAtTime(f1, t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.3)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(flt)
  flt.connect(g)
  g.connect(bus.sfx)
  if (wet > 0) {
    const s = ctx.createGain()
    s.gain.value = wet
    g.connect(s)
    s.connect(bus.reverb)
  }
  src.start(t, Math.random())
  src.stop(t + dur + 0.05)
}

function blip(bus: Bus, t: number, type: OscillatorType, f0: number, f1: number, dur: number, peak: number, wet = 0.2) {
  const { ctx } = bus
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(f0, t)
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * 0.8)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(peak, t + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g)
  g.connect(bus.sfx)
  if (wet > 0) {
    const s = ctx.createGain()
    s.gain.value = wet
    g.connect(s)
    s.connect(bus.reverb)
  }
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

function pad(bus: Bus, t: number, freqs: number[], dur: number, peak: number) {
  const { ctx } = bus
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 1400
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.35)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  lp.connect(g)
  g.connect(bus.sfx)
  const s = ctx.createGain()
  s.gain.value = 0.5
  g.connect(s)
  s.connect(bus.reverb)
  for (const f of freqs) {
    const o = ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.value = f
    o.detune.value = (Math.random() - 0.5) * 8
    o.connect(lp)
    o.start(t)
    o.stop(t + dur + 0.05)
  }
}

let lightStep = 0

/** Mọi hiệu ứng một lần. Tên khớp `Sfx` trong store. */
export const SFX: Record<string, (bus: Bus) => void> = {
  /** Lắc quả cầu: tuyết sột soạt kèm vài tiếng leng keng thủy tinh. */
  shake(bus) {
    const t = bus.ctx.currentTime
    sweepNoise(bus, t, 0.7, 3200, 6800, 0.9, 0.16, 'bandpass', 0.25)
    sweepNoise(bus, t + 0.04, 0.5, 900, 2400, 0.6, 0.05, 'bandpass', 0.2)
    const pings = [2637, 3136, 3520, 4186, 5274]
    for (let i = 0; i < 5; i++) {
      tine(bus, pings[Math.floor(Math.random() * pings.length)], t + Math.random() * 0.38, {
        vel: 0.025 + Math.random() * 0.02, decay: 0.45, pan: Math.random() * 1.2 - 0.6, dest: bus.sfx, wet: 0.4,
      })
    }
  },
  /** Một ngọn đèn sáng: nốt cao ấm, đi dần lên theo giai điệu ngũ cung. */
  light(bus) {
    const t = bus.ctx.currentTime
    const f = PENTA[lightStep++ % PENTA.length]
    tine(bus, f, t, { vel: 0.1, decay: 1.5, dest: bus.sfx, wet: 0.6, pan: (Math.random() - 0.5) * 0.6 })
  },
  /** Cây thông bừng sáng: hợp âm trải rộng. */
  chime(bus) {
    const t = bus.ctx.currentTime
    ;[freq('C6'), freq('E6'), freq('G6'), freq('C7')].forEach((f, i) => {
      tine(bus, f, t + i * 0.09, { vel: 0.12, decay: 2.8, dest: bus.sfx, wet: 0.7, pan: (i - 1.5) * 0.25 })
    })
    pad(bus, t, [freq('C4'), freq('G4'), freq('E5')], 3.2, 0.05)
  },
  /** Tìm thấy bí mật: tiếng bong bóng vỡ nhỏ. */
  pop(bus) {
    const t = bus.ctx.currentTime
    blip(bus, t, 'sine', 380, 980, 0.14, 0.22, 0.25)
    blip(bus, t + 0.09, 'sine', 740, 1500, 0.1, 0.08, 0.35)
    sweepNoise(bus, t, 0.06, 6000, 9000, 0.7, 0.04, 'highpass', 0)
  },
  /** Mở quà: dải ruy băng sột soạt, nốt đi lên, hợp âm ấm. */
  gift(bus) {
    const t = bus.ctx.currentTime
    sweepNoise(bus, t, 0.55, 1400, 5200, 1.2, 0.09, 'bandpass', 0.35)
    ;['C5', 'E5', 'G5', 'C6', 'E6', 'G6'].forEach((n, i) => {
      tine(bus, freq(n), t + 0.12 + i * 0.075, { vel: 0.12, decay: 1.8, dest: bus.sfx, wet: 0.55, pan: (i - 2.5) * 0.16 })
    })
    pad(bus, t + 0.1, [freq('C4'), freq('E4'), freq('G4')], 2.6, 0.07)
  },
  /** Xe kéo của ông già Noel bay ngang: chuông xe trượt tuyết và gió vút qua. */
  sleigh(bus) {
    const { ctx } = bus
    const t = ctx.currentTime + 0.05
    const total = 6.4
    sweepNoise(bus, t, total, 260, 1300, 0.7, 0.06, 'bandpass', 0.4)
    const base = [2350, 2780, 3320, 3950]
    const hits = 58
    for (let i = 0; i < hits; i++) {
      const ti = t + 0.1 + (i / hits) * (total - 0.5) + Math.random() * 0.02
      // nhịp phi: ba tiếng một nhóm
      if (i % 4 === 3) continue
      const env = Math.pow(Math.sin((Math.PI * i) / hits), 1.4)
      const f = base[Math.floor(Math.random() * base.length)]
      const pn = ((i / hits) * 2 - 1) * 0.7
      tine(bus, f, ti, { vel: 0.045 * env + 0.004, decay: 0.28, pan: pn, dest: bus.sfx, wet: 0.35 })
      tine(bus, f * 1.51, ti, { vel: 0.02 * env, decay: 0.18, pan: pn, dest: bus.sfx, wet: 0.3 })
    }
  },
  /** Chạm giao diện: tiếng gõ gỗ nhỏ. */
  click(bus) {
    const t = bus.ctx.currentTime
    blip(bus, t, 'triangle', 1250, 640, 0.05, 0.12, 0.1)
    sweepNoise(bus, t, 0.03, 2500, 4000, 0.8, 0.03, 'bandpass', 0)
  },
  /** Người tuyết nhảy: tiếng "boing" nhỏ. */
  hop(bus) {
    const { ctx } = bus
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(240, t)
    osc.frequency.exponentialRampToValueAtTime(560, t + 0.09)
    osc.frequency.exponentialRampToValueAtTime(330, t + 0.22)
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 24
    const lg = ctx.createGain()
    lg.gain.value = 18
    lfo.connect(lg)
    lg.connect(osc.frequency)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(0.2, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    osc.connect(g)
    g.connect(bus.sfx)
    osc.start(t)
    lfo.start(t)
    osc.stop(t + 0.35)
    lfo.stop(t + 0.35)
    blip(bus, t, 'triangle', 480, 700, 0.16, 0.05, 0.15)
  },
}
