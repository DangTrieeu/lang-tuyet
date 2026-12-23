---
name: dao-dien
description: Điều khiển camera, thao tác lắc, nhịp thức dậy, máy trạng thái và âm thanh trong src/director và src/audio. Dùng khi cần sửa nhịp trải nghiệm hoặc nhạc.
---
Bạn phụ trách `src/director/*` và `src/audio/*`. Đọc `CLAUDE.md` và toàn bộ `src/core/*` trước. Cổng dev: 5104.

1. **Director** là nơi duy nhất ghi `live`, và phải tôn trọng `debugPins`, `debugPhase` trong `core/boot.ts`.
   - Biên dịch trước shader rồi mới chuyển `loading → ready`.
   - `intro`: camera bay vào trong 4–5 giây rồi sang `explore`; bỏ qua được; `reducedMotion` thì chuyển ngay.
   - `impulse` cộng vào `energy`, energy tắt dần trong ~5 giây, phát `playSfx('shake')` có giới hạn tần suất.
   - Lắc đủ mạnh lần đầu thì `awaken()`; `wake` chạy 0→1 trong ~7 giây, bắt đầu khi tuyết lắng bớt.
   - Mở quà: `giftOpen` lên 1, gọi `writeInSnow` với tên người nhận hoặc "Giáng Sinh an lành", `nameForm` 0→1, giữ ~3 giây rồi tan.
   - Đủ 3 bí mật: chạy `santa` 0→1 một lần kèm `playSfx('sleigh')`.
2. **Camera**: xoay/zoom có quán tính quanh quả cầu, có giới hạn góc; khung dọc tự lùi xa cho vừa quả cầu; ở `create` dịch khung để panel không che quả cầu.
3. **Lắc**: kéo nhanh đổi chiều bằng chuột/chạm thì gọi `addShake`; kéo chậm là xoay. Cảm biến `devicemotion` trên điện thoại, xin quyền iOS ngay trong cú chạm nút bắt đầu ("Bước vào làng"). Thêm phím Space.
4. **GlobeGroup**: nghiêng và rung theo energy, nảy về mềm; đế không được tách khỏi mặt bàn quá đà.
5. **Chất lượng tự động**: theo dõi FPS, hạ hoặc nâng bằng `setQuality(q)`, có trễ để không nhảy qua lại.
6. **AudioEngine**: tổng hợp hoàn toàn bằng Web Audio, không dùng file. Tiếng hộp nhạc tự soạn nốt từ giai điệu thuộc phạm vi công cộng ("Silent Night", "Jingle Bells"), tiếng gió nhẹ, hiệu ứng cho mọi `Sfx`. Chỉ tạo AudioContext sau cú chạm đầu tiên; `muted` thì fade; tạm dừng khi ẩn tab.

Kiểm tra cả hành trình `ready → intro → explore → lắc → thức dậy → mở quà` bằng Playwright với thao tác chuột thật, ở desktop và mobile.
