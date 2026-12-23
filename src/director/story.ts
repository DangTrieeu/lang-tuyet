import { debugPins } from '../core/boot'
import { live } from '../core/live'
import { SECRET_IDS, useApp } from '../core/store'
import { ENERGY, FALLBACK_WISH, FOCUS, GIFT_OPEN_SECONDS, NAME_FORM, SANTA_SECONDS, SHAKE_SFX_GAP, WAKE_SECONDS } from './config'

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (x: number) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

type FormPhase = 'idle' | 'rise' | 'hold' | 'fall'

/**
 * Máy trạng thái của câu chuyện: lắc → energy → thức dậy → mở quà → chữ tuyết → ông già Noel.
 * Là nơi duy nhất ghi `live` (ngoài camera và GlobeGroup chỉ đọc). Không cấp phát trong update().
 */
export class Story {
  private time = 0
  private lastShakeSfx = -10
  private shakeSfxAcc = 0

  private wakeP = 0

  private giftStarted = false
  private prevPhase = ''
  private giftP = 0

  private formState: FormPhase = 'idle'
  private formP = 0
  private formHold = 0
  private seenNonce = 0

  private santaStarted = false
  private santaP = 0
  private seenSecrets = 0
  private seenCall = 0
  private santaCue = false

  update(dt: number) {
    const app = useApp.getState()
    const { phase } = app
    this.time += dt
    const active = phase !== 'loading'
    const playing = phase === 'explore' || phase === 'gift' || phase === 'create'

    this.energy(dt, active, playing, app.reducedMotion)
    this.wake(dt, app.awakened)
    this.focus(dt, app.awakened, app.reducedMotion)
    this.gift(dt, phase, app.giftOpened)
    this.nameForm(dt, playing || phase === 'intro')
    this.santa(dt, app.secrets.length)
  }

  private energy(dt: number, active: boolean, playing: boolean, reduced: boolean) {
    const app = useApp.getState()
    const pinned = debugPins.energy !== undefined
    if (live.impulse > 0) {
      const imp = live.impulse
      live.impulse = 0
      if (active && !pinned) {
        live.energy = Math.min(1, live.energy + imp * ENERGY.gain * (reduced ? 0.8 : 1))
        this.shakeSfxAcc += imp
        if (this.shakeSfxAcc > 0.2 && this.time - this.lastShakeSfx > SHAKE_SFX_GAP) {
          this.lastShakeSfx = this.time
          this.shakeSfxAcc = 0
          app.playSfx('shake')
        }
        if (playing && live.energy >= ENERGY.awakenAt) app.awaken()
      }
    } else {
      this.shakeSfxAcc = Math.max(0, this.shakeSfxAcc - dt)
    }
    if (!pinned) {
      live.energy = Math.max(0, live.energy - (ENERGY.decayBase + ENERGY.decaySlope * live.energy) * dt)
      // hướng lắc lặng dần theo tuyết
      const k = Math.exp(-1.5 * dt)
      live.shakeX *= k
      live.shakeY *= k
    }
  }

  private wake(dt: number, awakened: boolean) {
    if (debugPins.wake !== undefined) return
    if (awakened && live.energy < ENERGY.settleBelow && this.wakeP < 1) {
      this.wakeP = Math.min(1, this.wakeP + dt / WAKE_SECONDS)
      live.wake = this.wakeP
    }
  }

  /** Phòng tối đi khi lắc và trong lúc làng thức dậy, rồi sáng lại từ từ. */
  private focus(dt: number, awakened: boolean, reduced: boolean) {
    if (debugPins.focus !== undefined) return
    const k = reduced ? FOCUS.reduced : 1
    const swirl = Math.min(1, live.energy * 1.5)
    const target = (awakened && this.wakeP < 1 ? 1 : swirl * FOCUS.later) * k
    const rate = (target > live.focus ? 1 / FOCUS.rise : 1 / FOCUS.fall) * k
    const step = rate * dt
    live.focus = target > live.focus ? Math.min(target, live.focus + step) : Math.max(target, live.focus - step)
  }

  private gift(dt: number, phase: string, giftOpened: boolean) {
    const enteredGift = phase === 'gift' && this.prevPhase !== 'gift'
    this.prevPhase = phase
    if (debugPins.giftOpen !== undefined) return
    // lần đầu mở quà, và mỗi lần "Đọc lại lời chúc": tuyết xếp lại tên người nhận
    if ((!this.giftStarted && (phase === 'gift' || giftOpened)) || (this.giftStarted && enteredGift)) {
      this.giftStarted = true
      const app = useApp.getState()
      const to = app.received?.to?.trim()
      app.writeInSnow(to || FALLBACK_WISH)
    }
    if (this.giftStarted && this.giftP < 1) {
      this.giftP = Math.min(1, this.giftP + dt / GIFT_OPEN_SECONDS)
      live.giftOpen = smooth(this.giftP)
    }
  }

  /** Mỗi lần chuỗi chữ tuyết đổi: xếp thành chữ, giữ vài giây rồi tan. */
  private nameForm(dt: number, ready: boolean) {
    if (debugPins.nameForm !== undefined) return
    const { snowText } = useApp.getState()
    if (ready && snowText.nonce !== this.seenNonce) {
      this.seenNonce = snowText.nonce
      this.formState = snowText.text.trim() ? 'rise' : 'fall'
      this.formHold = 0
    }
    switch (this.formState) {
      case 'rise':
        this.formP = Math.min(1, this.formP + dt / NAME_FORM.rise)
        if (this.formP >= 1) {
          this.formState = 'hold'
          this.formHold = 0
        }
        break
      case 'hold':
        this.formHold += dt
        if (this.formHold >= NAME_FORM.hold) this.formState = 'fall'
        break
      case 'fall':
        this.formP = Math.max(0, this.formP - dt / NAME_FORM.fall)
        if (this.formP <= 0) this.formState = 'idle'
        break
    }
    live.nameForm = smooth(this.formP)
  }

  private santa(dt: number, found: number) {
    if (found !== this.seenSecrets) {
      if (found > this.seenSecrets) useApp.getState().playSfx('pop')
      this.seenSecrets = found
    }
    if (debugPins.santa !== undefined) return
    const app = useApp.getState()
    if (!this.santaStarted && found >= SECRET_IDS.length) {
      this.santaStarted = true
      this.santaCue = true // chuyến đầu: Director dẫn camera về phía cửa sổ
      app.playSfx('sleigh')
    }
    // người dùng chạm mặt trăng: bay lại (chỉ khi chuyến trước đã xong)
    if (app.santaCall !== this.seenCall) {
      this.seenCall = app.santaCall
      if (this.santaStarted && this.santaP >= 1) {
        this.santaP = 0
        app.playSfx('sleigh')
      }
    }
    if (this.santaStarted && this.santaP < 1) {
      this.santaP = Math.min(1, this.santaP + dt / SANTA_SECONDS)
      live.santa = this.santaP
      if (this.santaP >= 1 && !app.santaSeen) useApp.setState({ santaSeen: true })
    }
  }

  /** true đúng một lần khi chuyến bay đầu tiên bắt đầu. */
  takeSantaCue(): boolean {
    const c = this.santaCue
    this.santaCue = false
    return c
  }
}
