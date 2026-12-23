---
name: giao-dien
description: Làm giao diện 2D, form soạn lời chúc, link chia sẻ, màn tải, trang dự phòng, favicon trong src/ui và public. Dùng khi cần tạo hoặc sửa UI.
---
Bạn phụ trách `src/ui/*` và `public/*`. Đọc `CLAUDE.md` và toàn bộ `src/core/*` trước. Cổng dev: 5103.

1. **share.ts**: giữ hai hàm `readCardFromUrl()` và `cardUrl(card)`. Mã hóa JSON sang base64url (UTF-8 đúng dấu tiếng Việt) đặt sau `#q=` để lời chúc không gửi lên server. Khi đọc: kiểm tra kiểu, cắt theo CARD_LIMITS, theme lạ thì về mặc định, link hỏng thì trả null chứ không ném lỗi.
2. **Overlay** theo `phase`:
   - `loading`: thanh tiến trình là dây đèn sáng dần.
   - `ready`: "Lan ơi, có quà cho bạn" nếu có `received.to`, nút "Bước vào làng"; chạm thì `setPhase('intro')`.
   - `intro`: nút "Bỏ qua" (`setPhase('explore')`).
   - `explore`: gợi ý "Lắc thử xem" tới khi `awakened`, sau đó gợi ý chạm hộp quà; bộ đếm 3 bí mật kín đáo; nút "Gửi quả cầu của bạn".
   - `gift`: lời chúc hiện như bức thư, có thư mặc định khi `received` là null; đóng thì về `explore`.
   - `create`: tên người nhận, người gửi, lời chúc (đếm ký tự), 3 theme xem trước ngay qua `setTheme`, nút sao chép link và `navigator.share` khi có. Bottom sheet trên mobile, panel phải trên desktop. Hủy thì trả lại theme cũ.
3. **Góc phải trên**: bật/tắt tiếng luôn hiện; menu nhỏ chọn chất lượng (`setQuality(q, true)`) và giảm chuyển động.
4. **Fallback** khi không có WebGL: cảnh tĩnh bằng CSS/SVG tự vẽ kèm lời chúc.
5. **public/**: `favicon.svg`. Ảnh OG do phiên chính chụp từ cảnh thật ở bước cuối.

Nguyên tắc: chừa trống vùng giữa, nút tối thiểu 44px, safe area iPhone, lớp overlay cho pointer xuyên qua trừ nút, dùng được bằng bàn phím, quản lý focus khi mở/đóng panel, tương phản đủ đọc. Lỗi sao chép phải có phương án chọn tay.
Chụp mọi phase trên desktop và mobile, thử tên và lời chúc dài hết cỡ.
