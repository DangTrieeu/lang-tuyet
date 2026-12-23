import type { PerspectiveCamera } from 'three'
import type { Phase } from '../core/store'
import { PANEL_FRAME, FIT, INTRO_SECONDS, INTRO_SKIP_SECONDS, INTRO_START, LIMITS, LOOK_Y, REST_PITCH, REST_YAW } from './config'

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const damp = (cur: number, target: number, lambda: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-lambda * dt))
const smoother = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

/** Khoảng cách camera để quả cầu + đế + hộp quà lọt khung ở tỉ lệ này. */
export function fitDistance(aspect: number, fovDeg: number): number {
  const t = Math.tan((fovDeg * Math.PI) / 360)
  return Math.max(FIT.halfHeight / t, FIT.halfWidth / (t * aspect))
}

export interface RigFrame {
  width: number
  height: number
  phase: Phase
  reducedMotion: boolean
  time: number
}

/**
 * Camera quỹ đạo quanh quả cầu: xoay/zoom có quán tính, giới hạn góc,
 * bay vào ở intro và dịch khung khi soạn quà. Không cấp phát trong update().
 */
export class CameraRig {
  yaw = REST_YAW
  pitch = REST_PITCH
  zoom = 1
  yawT = REST_YAW
  pitchT = REST_PITCH
  zoomT = 1
  /** vận tốc quán tính sau khi thả tay (rad/s) */
  yawVel = 0
  pitchVel = 0
  dragging = false
  /** tiến độ intro 0..1; 0 = camera xa, 1 = vị trí nghỉ */
  intro = 0
  private idle = 0
  private phaseMul = 1
  private shiftX = 0
  private shiftY = 0
  private viewOn = false
  /** thời gian còn lại (giây) camera tự dịu dàng quay về hướng cửa sổ; người dùng chạm vào là hủy */
  private guideLeft = 0

  /** Dẫn camera về tư thế nghỉ (nhìn thẳng cửa sổ, zoom chuẩn) trong chừng này giây; kéo tay là dừng ngay. */
  guideToRest(seconds: number) {
    this.guideLeft = seconds
  }

  /** Kéo chậm: đổi góc mục tiêu (rad). */
  rotate(dyaw: number, dpitch: number) {
    this.guideLeft = 0
    this.yawT = clamp(this.yawT + dyaw, -LIMITS.yaw, LIMITS.yaw)
    this.pitchT = clamp(this.pitchT + dpitch, LIMITS.pitchMin, LIMITS.pitchMax)
    this.idle = 0
  }

  /** Zoom theo hệ số nhân (<1 là lại gần). */
  zoomBy(factor: number) {
    this.guideLeft = 0
    this.zoomT = clamp(this.zoomT * factor, LIMITS.zoomMin, LIMITS.zoomMax)
    this.idle = 0
  }

  /** Thả tay: tiếp tục trôi theo vận tốc rồi tắt dần. */
  fling(yawVel: number, pitchVel: number) {
    this.guideLeft = 0
    this.yawVel = clamp(yawVel, -4, 4)
    this.pitchVel = clamp(pitchVel, -3, 3)
  }

  touch() {
    this.guideLeft = 0
    this.idle = 0
  }

  update(cam: PerspectiveCamera, dt: number, f: RigFrame) {
    const reduced = f.reducedMotion
    const interactive = f.phase === 'explore' || f.phase === 'gift' || f.phase === 'create'

    // tiến độ intro
    if (reduced) this.intro = 1
    else if (f.phase === 'intro') this.intro = Math.min(1, this.intro + dt / INTRO_SECONDS)
    else if (interactive) this.intro = Math.min(1, this.intro + dt / INTRO_SKIP_SECONDS)
    const e = smoother(this.intro)

    // quán tính sau khi thả
    if (!this.dragging && (this.yawVel !== 0 || this.pitchVel !== 0)) {
      this.yawT = clamp(this.yawT + this.yawVel * dt, -LIMITS.yaw, LIMITS.yaw)
      this.pitchT = clamp(this.pitchT + this.pitchVel * dt, LIMITS.pitchMin, LIMITS.pitchMax)
      const k = Math.exp(-3.2 * dt)
      this.yawVel *= k
      this.pitchVel *= k
      if (Math.abs(this.yawVel) < 0.002 && Math.abs(this.pitchVel) < 0.002) this.yawVel = this.pitchVel = 0
    }

    if (this.guideLeft > 0 && !this.dragging) {
      this.guideLeft -= dt
      this.yawT = damp(this.yawT, REST_YAW, 2.2, dt)
      this.pitchT = damp(this.pitchT, REST_PITCH, 2.2, dt)
      this.zoomT = damp(this.zoomT, 1, 2.2, dt)
    }
    this.yaw = damp(this.yaw, this.yawT, 9, dt)
    this.pitch = damp(this.pitch, this.pitchT, 9, dt)
    this.zoom = damp(this.zoom, this.zoomT, 8, dt)
    this.idle += dt

    // lơ lửng nhẹ khi không ai chạm
    const idleFade = reduced ? 0 : smoother((this.idle - 1.5) / 2.5)
    const sway = Math.sin(f.time * 0.3) * 0.04 * idleFade
    const bob = Math.sin(f.time * 0.23) * 0.01 * idleFade
    // trôi chậm khi chờ ở màn bắt đầu
    const drift = reduced ? 0 : Math.sin(f.time * 0.22) * 0.14 * (1 - e)

    const aspect = f.width / Math.max(1, f.height)
    const portrait = aspect < 1
    const panel = f.phase === 'create' ? PANEL_FRAME.create : f.phase === 'gift' ? PANEL_FRAME.gift : null

    // khung có panel
    const wantShiftX = panel && !portrait ? Math.min(panel.landscapePx, f.width * 0.46) / 2 / f.width : 0
    const wantShiftY = panel && portrait ? panel.portraitShiftY : 0
    const wantMul = panel && portrait ? panel.portraitDistMul : 1
    const kf = reduced ? 1 : 1 - Math.exp(-4 * dt)
    this.shiftX += (wantShiftX - this.shiftX) * kf
    this.shiftY += (wantShiftY - this.shiftY) * kf
    this.phaseMul += (wantMul - this.phaseMul) * kf

    const yaw = this.yaw + sway + drift + INTRO_START.yaw * (1 - e)
    const pitch = this.pitch + bob + (INTRO_START.pitch - REST_PITCH) * (1 - e)
    const dist = fitDistance(aspect, cam.fov) * this.zoom * this.phaseMul * (1 + (INTRO_START.distMul - 1) * (1 - e))
    const cp = Math.cos(pitch)
    cam.position.set(Math.sin(yaw) * cp * dist, LOOK_Y + Math.sin(pitch) * dist, Math.cos(yaw) * cp * dist)
    cam.lookAt(0, LOOK_Y, 0)

    const shifting = Math.abs(this.shiftX) > 0.0005 || Math.abs(this.shiftY) > 0.0005
    if (shifting) {
      cam.setViewOffset(f.width, f.height, this.shiftX * f.width, this.shiftY * f.height, f.width, f.height)
      this.viewOn = true
    } else if (this.viewOn) {
      cam.clearViewOffset()
      this.viewOn = false
    }
  }
}
