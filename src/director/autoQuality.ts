import type { Quality } from '../core/store'

const ORDER: Quality[] = ['low', 'medium', 'high']
const WINDOW = 1
/** Dưới mức này trong vài cửa sổ liên tiếp thì hạ. 27 để máy bị khóa 30 fps không bị hạ oan. */
const DOWN_FPS = 27
const DOWN_STREAK = 3
const UP_FPS = 55
const UP_STREAK = 10
/** Sau khi đổi mức: bỏ qua đo trong ngần này giây (biên dịch shader, cấp lại bộ đệm gây khựng). */
const SETTLE = 3
/** Mức vừa bị hạ khỏi thì không nâng lại trong ngần này giây. */
const BAN = 90

/** Theo dõi FPS và quyết định mức chất lượng, có trễ để không nhảy qua lại. */
export class AutoQuality {
  private acc = 0
  private frames = 0
  private low = 0
  private high = 0
  private settle = SETTLE
  private bannedLevel: Quality | null = null
  private bannedUntil = 0
  private clock = 0
  private last: Quality | null = null
  private longRun = 0
  constructor(private max: Quality) {}

  /** Gọi mỗi khung. Trả về mức mới nếu cần đổi, ngược lại null. */
  tick(dt: number, current: Quality, active: boolean): Quality | null {
    this.clock += dt
    if (this.last !== current) {
      this.last = current
      this.reset()
    }
    if (!active) {
      this.longRun = 0
      this.settle = Math.max(this.settle, 1)
      return null
    }
    // khung quá dài lẻ tẻ: tab bị treo, tải trang, đổi mức... không đại diện cho hiệu năng.
    // Nhưng nhiều khung dài liên tiếp nghĩa là máy đang cực kỳ chậm: tính như một cửa sổ tệ.
    if (dt > 0.25) {
      if (this.settle > 0) {
        this.settle -= dt
        return null
      }
      if (++this.longRun < 4) return null
      this.longRun = 0
      this.low++
      this.high = 0
      if (this.low >= DOWN_STREAK && ORDER.indexOf(current) > 0) return this.down(current)
      return null
    }
    this.longRun = 0
    if (this.settle > 0) {
      this.settle -= dt
      return null
    }
    this.acc += dt
    this.frames++
    if (this.acc < WINDOW) return null
    const fps = this.frames / this.acc
    this.acc = 0
    this.frames = 0

    const i = ORDER.indexOf(current)
    this.low = fps < DOWN_FPS ? this.low + 1 : 0
    this.high = fps >= UP_FPS ? this.high + 1 : 0

    if (this.low >= DOWN_STREAK && i > 0) {
      return this.down(current)
    }
    const up = ORDER[i + 1]
    if (this.high >= UP_STREAK && up && ORDER.indexOf(up) <= ORDER.indexOf(this.max)) {
      if (up === this.bannedLevel && this.clock < this.bannedUntil) return null
      return up
    }
    return null
  }

  private down(current: Quality): Quality {
    this.bannedLevel = current
    this.bannedUntil = this.clock + BAN
    return ORDER[ORDER.indexOf(current) - 1]
  }

  private reset() {
    this.acc = 0
    this.frames = 0
    this.low = 0
    this.high = 0
    this.longRun = 0
    this.settle = SETTLE
  }
}
