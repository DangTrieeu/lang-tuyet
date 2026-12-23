/**
 * Giá trị đổi mỗi khung hình. KHÔNG đặt vào React state.
 * Chỉ <Director> được ghi (trừ shakeImpulse: nơi nào nhận thao tác lắc cũng cộng được qua addShake()).
 * Mọi module khác chỉ đọc trong useFrame.
 */
export const live = {
  /** 0..1 độ mạnh của cú lắc hiện tại; tuyết cuộn theo số này, tự tắt dần trong ~5 giây */
  energy: 0,
  /** hướng lắc theo màn hình, dùng cho hướng xoáy và độ nghiêng */
  shakeX: 0,
  shakeY: 0,
  /** 0..1 tiến độ thức dậy của ngôi làng. Nhà sáng lần lượt 0.05→0.7, cây bừng sáng 0.75→1 */
  wake: 0,
  /** 0..1 tuyết xếp thành chữ (0 = rơi tự do, 1 = thành chữ hoàn chỉnh) */
  nameForm: 0,
  /** 0..1 hộp quà mở nắp */
  giftOpen: 0,
  /** 0..1 ông già Noel bay ngang; 0 hoặc 1 = không hiển thị */
  santa: 0,
  /** 0..1 độ "tập trung": phòng tối đi để làng và cây thông sáng đèn nổi bật hơn. Director ghi; ánh sáng phòng đọc. */
  focus: 0,
  /** xung lắc chờ xử lý, Director đọc rồi đưa về 0 */
  impulse: 0,
}

/** Khi focus = 1, đèn phòng (trăng, bầu trời, nến) còn lại bấy nhiêu phần. */
export const ROOM_LEFT_AT_FOCUS = 0.38

/** Thời điểm (performance.now) một cú kéo/lắc vừa kết thúc; dùng để không tính cú thả tay đó là một cú chạm. */
let dragEndedAt = -1e9
export function markDragEnd() {
  dragEndedAt = performance.now()
}
export function justDragged(ms = 350): boolean {
  return performance.now() - dragEndedAt < ms
}

/** strength ~0..1 cho mỗi cú giật chuột/cảm biến. */
export function addShake(strength: number, x = 0, y = 0) {
  live.impulse = Math.min(1.5, live.impulse + Math.max(0, strength))
  live.shakeX = x
  live.shakeY = y
}

/** Tiến độ sáng 0..1 của vật thể thứ i trong n, theo live.wake. */
export function wakeOf(i: number, n: number): number {
  const start = 0.05 + (i / Math.max(1, n)) * 0.55
  return Math.min(1, Math.max(0, (live.wake - start) / 0.1))
}
