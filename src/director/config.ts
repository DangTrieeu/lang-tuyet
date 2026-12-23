/** Hằng số nhịp trải nghiệm và camera. Chỉnh nhịp ở đây, đừng rải số khắp nơi. */

/**
 * Màn tải giữ tối thiểu bấy nhiêu ms kể từ lúc mở trang (đo bằng performance.now()), để dây đèn
 * kịp thắp hết. Bỏ qua khi ?debug hoặc reducedMotion.
 */
export const LOADING_MIN_MS = 4200

/** Điểm camera nhìn vào: giữa quả cầu và đế. */
export const LOOK_Y = -0.3
export const REST_YAW = 0
export const REST_PITCH = 0.13

export const LIMITS = {
  /** góc xoay ngang tối đa so với chính diện (rad) */
  yaw: 1.05,
  pitchMin: 0.02,
  pitchMax: 0.78,
  /** hệ số zoom so với khoảng cách vừa khung */
  zoomMin: 0.62,
  zoomMax: 1.25,
}

/** Nửa kích thước nội dung cần lọt khung (đơn vị 3D): cao gồm đế + hộp quà, ngang gồm quả cầu + hộp quà. */
export const FIT = { halfHeight: 3.25, halfWidth: 2.55 }

export const INTRO_SECONDS = 4.6
/** Thời gian bay nốt khi người dùng bỏ qua intro. */
export const INTRO_SKIP_SECONDS = 0.9
/** Camera ở đầu intro: lùi xa hơn bao nhiêu lần, lệch ngang và nhìn từ trên xuống. */
export const INTRO_START = { distMul: 1.6, yaw: -0.85, pitch: 0.42 }

export const ENERGY = {
  /** cú lắc (impulse 0..1.5) cộng vào energy theo hệ số này */
  gain: 0.6,
  /** energy mất đi mỗi giây: base + slope * energy (từ 1 về 0 mất khoảng 5 giây) */
  decayBase: 0.1,
  decaySlope: 0.22,
  /** đủ mạnh để đánh thức làng */
  awakenAt: 0.7,
  /** tuyết lắng đến mức này thì làng bắt đầu thức */
  settleBelow: 0.35,
}
export const WAKE_SECONDS = 7
/**
 * Tối phòng khi lắc để làng và cây thông nổi bật. Lần lắc đầu (đang đánh thức làng) tối hết cỡ và
 * giữ tới khi làng thức xong; các lần sau chỉ tối nhẹ theo lực lắc.
 */
export const FOCUS = {
  /** thời gian lên / xuống (giây) */
  rise: 0.6,
  fall: 2.5,
  /** mức tối đa ở các lần lắc sau khi làng đã thức */
  later: 0.6,
  /** giảm chuyển động: biên độ và tốc độ nhân với hệ số này */
  reduced: 0.5,
}
export const SHAKE_SFX_GAP = 0.45

export const NAME_FORM = { rise: 1.8, hold: 3, fall: 2.2 }
export const GIFT_OPEN_SECONDS = 1.6
export const FALLBACK_WISH = 'Giáng Sinh an lành'
export const SANTA_SECONDS = 14

/**
 * Dịch khung khi có panel (soạn quà, đọc thư) để panel không che quả cầu.
 * Khung ngang: panel nằm bên phải (rộng px), quả cầu lùi sang trái.
 * Khung dọc: panel nằm dưới; shiftY là tỉ lệ chiều cao viewport đẩy quả cầu lên, distMul lùi camera xa thêm.
 */
export const PANEL_FRAME = {
  create: { landscapePx: 440, portraitShiftY: 0.22, portraitDistMul: 1.3 },
  gift: { landscapePx: 440, portraitShiftY: 0.14, portraitDistMul: 1.12 },
}
