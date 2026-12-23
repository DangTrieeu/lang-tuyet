Dán đoạn dưới đây vào phiên Claude Code mở tại thư mục này:

---

Đọc CLAUDE.md và docs/KE-HOACH.md. Bạn là người điều phối dự án Làng Tuyết.

1. Kiểm tra môi trường: Node từ 22, `npm ci`, `npm run build`, và `node scripts/shot.mjs` chụp được ảnh. Nếu thiếu trình duyệt cho Playwright thì báo tôi lệnh cần chạy.
2. Commit mốc khởi đầu.
3. Chạy song song 4 agent: `the-gioi-3d`, `tuyet-va-kinh`, `giao-dien`, `dao-dien`. Mỗi agent chỉ sửa vùng file của mình.
4. Khi cả 4 xong: ghép lại, xử lý các đề nghị đổi core, chạy build, xem ảnh chụp desktop và mobile, chỉnh cho hình ảnh thống nhất, rồi commit.
5. Dừng lại cho tôi xem trên trình duyệt và góp ý.
6. Sau khi tôi đồng ý: chạy agent `kiem-thu`, sửa các lỗi nó tìm được, chụp ảnh OG 1200x630 từ cảnh thật, thêm thẻ meta, rồi hướng dẫn tôi deploy lên Vercel.

Sau mỗi bước, báo cáo ngắn: agent nào đã xong, còn vướng gì.
