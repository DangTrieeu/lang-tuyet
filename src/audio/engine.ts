import { live } from '../core/live'
import { SECRET_IDS, useApp, type AppState } from '../core/store'
import { freq, JINGLE_BELLS, SILENT_NIGHT, type Song } from './songs'
import { makeReverb, SFX, tine, type Bus } from './synth'

const LOOKAHEAD = 0.7
const TICK_MS = 50
const MASTER = 0.9
const SFX_GAP = 0.05
const UNLOCK_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const

/**
 * Âm thanh dựng hoàn toàn bằng Web Audio: hộp nhạc tự soạn, gió nhẹ và hiệu ứng.
 * Chỉ tạo AudioContext sau cú chạm đầu tiên; tắt tiếng thì fade rồi tạm dừng; ẩn tab thì tạm dừng.
 */
export class Engine {
  private ctx: AudioContext | null = null
  private bus!: Bus
  private master!: GainNode
  private musicGain!: GainNode
  private windGain!: GainNode
  private windFilter!: BiquadFilterNode
  private analyser: AnalyserNode | null = null
  private timer = 0
  private offStore: () => void
  private muted: boolean
  /** do chính engine tạm dừng (tắt tiếng hoặc ẩn tab) */
  private held = false
  private muteTimer = 0

  // nhạc
  private song: Song | null = null
  private barIdx = 0
  private nextBar = 0
  private jinglePending = false
  private musicOn = false
  private lastSfx = new Map<string, number>()

  constructor(private debug = false) {
    const s = useApp.getState()
    this.muted = s.muted
    this.jinglePending = s.giftOpened || s.secrets.length >= SECRET_IDS.length
    this.musicOn = this.phaseOn(s.phase)
    this.offStore = useApp.subscribe((st, prev) => this.onStore(st, prev))
    for (const ev of UNLOCK_EVENTS) window.addEventListener(ev, this.unlock, true)
    document.addEventListener('visibilitychange', this.onVisibility)
  }

  private phaseOn = (p: string) => p !== 'loading' && p !== 'ready'

  private unlock = () => {
    // Một số sự kiện (vd. nhả chuột, phím Ctrl) không phải cử chỉ người dùng thật: tạo AudioContext
    // lúc đó sẽ bị Chrome chặn và báo "not allowed to start". Chờ tới khi trang thực sự được kích hoạt.
    if (!this.ctx && navigator.userActivation && !navigator.userActivation.isActive) return
    if (!this.ctx) this.create()
    const ctx = this.ctx
    if (!ctx) return
    if (ctx.state === 'suspended' && !this.held) void ctx.resume()
    // iOS: phát một bộ đệm câm trong cú chạm để mở khóa hẳn
    try {
      const b = ctx.createBuffer(1, 1, 22050)
      const src = ctx.createBufferSource()
      src.buffer = b
      src.connect(ctx.destination)
      src.start(0)
    } catch { /* bỏ qua */ }
    if (ctx.state === 'running') for (const ev of UNLOCK_EVENTS) window.removeEventListener(ev, this.unlock, true)
  }

  private create() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    let ctx: AudioContext
    try { ctx = new AC({ latencyHint: 'interactive' }) } catch { return }
    this.ctx = ctx

    this.master = ctx.createGain()
    this.master.gain.value = 0
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -16
    comp.ratio.value = 3
    comp.attack.value = 0.01
    comp.release.value = 0.25
    this.master.connect(comp)
    comp.connect(ctx.destination)
    if (this.debug) {
      this.analyser = ctx.createAnalyser()
      this.analyser.fftSize = 1024
      comp.connect(this.analyser)
    }

    const musicGain = ctx.createGain()
    musicGain.gain.value = 0
    musicGain.connect(this.master)
    this.musicGain = musicGain
    const sfxGain = ctx.createGain()
    sfxGain.gain.value = 0.9
    sfxGain.connect(this.master)
    const reverbIn = ctx.createGain()
    const reverb = makeReverb(ctx)
    const reverbOut = ctx.createGain()
    reverbOut.gain.value = 0.55
    reverbIn.connect(reverb)
    reverb.connect(reverbOut)
    reverbOut.connect(this.master)
    this.bus = { ctx, sfx: sfxGain, music: musicGain, reverb: reverbIn }

    this.buildWind(ctx)
    this.applyMuted(false)
    this.timer = window.setInterval(this.tick, TICK_MS)
    if (document.hidden) this.hold()
  }

  /** Gió: nhiễu nâu qua bộ lọc, cửa sổ lọc và âm lượng đung đưa chậm. */
  private buildWind(ctx: AudioContext) {
    const len = ctx.sampleRate * 6
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c)
      let last = 0
      for (let i = 0; i < len; i++) {
        last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03
        d[i] = last * 3.2
      }
      // nối vòng không có tiếng lách tách: trộn đuôi vào đầu
      const fade = Math.floor(ctx.sampleRate * 0.25)
      for (let i = 0; i < fade; i++) {
        const k = i / fade
        d[i] = d[i] * k + d[len - fade + i] * (1 - k)
      }
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.loopEnd = (len - Math.floor(ctx.sampleRate * 0.25)) / ctx.sampleRate
    this.windFilter = ctx.createBiquadFilter()
    this.windFilter.type = 'bandpass'
    this.windFilter.frequency.value = 420
    this.windFilter.Q.value = 0.6
    this.windGain = ctx.createGain()
    this.windGain.gain.value = 0
    const swell = ctx.createGain()
    swell.gain.value = 0.7
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.11
    const lfoDepth = ctx.createGain()
    lfoDepth.gain.value = 0.3
    lfo.connect(lfoDepth)
    lfoDepth.connect(swell.gain)
    const lfo2 = ctx.createOscillator()
    lfo2.frequency.value = 0.07
    const lfo2Depth = ctx.createGain()
    lfo2Depth.gain.value = 140
    lfo2.connect(lfo2Depth)
    lfo2Depth.connect(this.windFilter.frequency)
    src.connect(this.windFilter)
    this.windFilter.connect(swell)
    swell.connect(this.windGain)
    this.windGain.connect(this.master)
    src.start()
    lfo.start()
    lfo2.start()
  }

  private onStore(s: AppState, prev: AppState) {
    if (s.sfx.nonce !== prev.sfx.nonce) this.playSfx(s.sfx.name)
    if (s.muted !== prev.muted) {
      this.muted = s.muted
      this.applyMuted(true)
    }
    if (s.phase !== prev.phase) {
      const on = this.phaseOn(s.phase)
      if (on && !this.musicOn && this.ctx) this.nextBar = this.ctx.currentTime + 0.8
      this.musicOn = on
    }
    if ((s.giftOpened && !prev.giftOpened) || (s.secrets.length >= SECRET_IDS.length && prev.secrets.length < SECRET_IDS.length)) {
      this.jinglePending = true
    }
  }

  private playSfx(name: string) {
    const ctx = this.ctx
    if (!ctx || this.held || this.muted || ctx.state === 'closed') return
    const now = performance.now() / 1000
    const last = this.lastSfx.get(name) ?? -1
    if (now - last < SFX_GAP) return
    this.lastSfx.set(name, now)
    try { SFX[name]?.(this.bus) } catch { /* một hiệu ứng lỗi không được làm hỏng cả trang */ }
  }

  private applyMuted(animate: boolean) {
    const ctx = this.ctx
    if (!ctx) return
    window.clearTimeout(this.muteTimer)
    const t = ctx.currentTime
    if (this.muted) {
      this.master.gain.cancelScheduledValues(t)
      this.master.gain.setTargetAtTime(0, t, 0.07)
      this.muteTimer = window.setTimeout(() => { if (this.muted) this.hold() }, 600)
    } else {
      this.release()
      const t2 = ctx.currentTime
      this.master.gain.cancelScheduledValues(t2)
      this.master.gain.setTargetAtTime(MASTER, t2, animate ? 0.12 : 0.5)
    }
  }

  private hold() {
    const ctx = this.ctx
    if (!ctx || this.held) return
    this.held = true
    void ctx.suspend()
  }

  private release() {
    const ctx = this.ctx
    if (!ctx || this.muted || document.hidden) return
    this.held = false
    if (ctx.state === 'suspended') void ctx.resume()
  }

  private onVisibility = () => {
    if (!this.ctx) return
    if (document.hidden) this.hold()
    else this.release()
  }

  private tick = () => {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || this.held) return
    const now = ctx.currentTime
    const e = live.energy
    const on = this.musicOn
    // gió: nhỏ khi chờ, rõ hơn khi vào cảnh, rít lên khi lắc
    this.windGain.gain.setTargetAtTime((on ? 0.05 : 0.02) + 0.16 * e, now, 0.35)
    this.windFilter.frequency.setTargetAtTime(380 + 1200 * e, now, 0.3)
    this.musicGain.gain.setTargetAtTime(on ? 1 : 0, now, on ? 1.4 : 0.3)
    if (on && !this.muted) this.schedule(now)
  }

  private schedule(now: number) {
    if (this.nextBar < now) this.nextBar = now + 0.2
    while (this.nextBar < now + LOOKAHEAD) this.scheduleBar()
  }

  private scheduleBar() {
    if (!this.song) {
      this.song = this.jinglePending ? JINGLE_BELLS : SILENT_NIGHT
      if (this.song === JINGLE_BELLS) this.jinglePending = false
      this.barIdx = 0
    } else if (this.jinglePending && this.song === SILENT_NIGHT && this.barIdx > 0) {
      // sự kiện lớn (mở quà, ông già Noel): sang Jingle Bells ở đầu ô nhịp kế
      this.song = JINGLE_BELLS
      this.jinglePending = false
      this.barIdx = 0
    }
    const song = this.song
    const notes = song.bars[this.barIdx]
    let t = this.nextBar
    const melody = song.id === 'silent' ? 0.16 : 0.13
    notes.forEach(([name, units], i) => {
      if (name !== '-') {
        const accent = i === 0 ? 1.18 : 1
        tine(this.bus, freq(name), t + (Math.random() - 0.5) * 0.008, {
          vel: melody * accent * (0.9 + Math.random() * 0.2),
          decay: song.id === 'silent' ? 2.1 : 1.3,
          pan: 0.12,
        })
      }
      t += units * song.unit
    })
    this.nextBar = t
    this.barIdx++
    if (this.barIdx >= song.bars.length) {
      this.song = null
      this.nextBar += song.id === 'silent' ? 5 : 6
    }
  }

  /** Chỉ dùng khi ?debug: mức tín hiệu đầu ra (0..1) để kiểm thử. */
  level(): number {
    if (!this.analyser) return -1
    const d = new Float32Array(this.analyser.fftSize)
    this.analyser.getFloatTimeDomainData(d)
    let peak = 0
    for (const v of d) peak = Math.max(peak, Math.abs(v))
    return peak
  }

  state() {
    return { ctx: this.ctx?.state ?? 'none', held: this.held, muted: this.muted, song: this.song?.id ?? null, bar: this.barIdx, musicOn: this.musicOn }
  }

  dispose() {
    this.offStore()
    window.clearInterval(this.timer)
    window.clearTimeout(this.muteTimer)
    for (const ev of UNLOCK_EVENTS) window.removeEventListener(ev, this.unlock, true)
    document.removeEventListener('visibilitychange', this.onVisibility)
    void this.ctx?.close()
    this.ctx = null
  }
}

