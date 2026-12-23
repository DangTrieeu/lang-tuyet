/** Toạ độ dùng chung. Mọi module phải lấy số từ đây, không tự đặt lại. Đơn vị: three.js units. */
export const GLOBE_RADIUS = 2
/** Mặt tuyết trung bình bên trong quả cầu (y, theo toạ độ của nhóm quả cầu, tâm cầu = 0,0,0). */
export const GROUND_Y = -0.7
/** Bán kính nền tuyết: giao tuyến của mặt phẳng GROUND_Y với mặt cầu trong (có trừ hao). */
export const GROUND_RADIUS = 1.82
/** Đế gỗ: từ STAND_TOP xuống TABLE_Y. */
export const STAND_TOP = -1.55
export const TABLE_Y = -2.55
/** Hộp quà trên bàn, phía trước quả cầu, vẫn nằm trong khung hình dọc của điện thoại. */
export const GIFT_POSITION: [number, number, number] = [1.35, TABLE_Y, 2.35]
/** Cây thông lớn: gốc cây trong toạ độ quả cầu. Đỉnh cây khoảng y = 0.75. */
export const TREE_POSITION: [number, number, number] = [0, GROUND_Y, -0.15]
export const SNOWMAN_POSITION: [number, number, number] = [-0.62, GROUND_Y, 0.95]
/** Tâm dòng chữ mà tuyết xếp thành (trong quả cầu, trước cây). */
export const NAME_CENTER: [number, number, number] = [0, 0.72, 0.75]
export const NAME_MAX_WIDTH = 2.5
/** Hướng ánh trăng chính (vị trí directional light). */
export const MOON_DIRECTION: [number, number, number] = [-4.5, 6.5, 3.5]
