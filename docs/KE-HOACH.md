# Kế hoạch Làng Tuyết (bản đầy đủ)

## Trải nghiệm
1. **Tải trang:** nền xanh đêm, dây đèn sáng dần theo tiến trình.
2. **Chạm để bắt đầu:** "Lan ơi, có quà cho bạn". Cú chạm này mở khóa âm thanh và xin quyền cảm biến.
3. **Intro 4–5 giây**, bỏ qua được: camera bay vào quả cầu đang tối.
4. **Lắc:** tuyết cuộn mù mịt; khi lắng, từng nhà sáng đèn, cây thông bừng lên cuối cùng.
5. **Khám phá:** chạm người tuyết, ngôi nhà, cây thông. Tìm đủ 3 bí mật thì ông già Noel bay ngang mặt trăng.
6. **Mở quà:** lời chúc hiện ra, tuyết xếp thành tên người nhận.
7. **Gửi tiếp:** nhập tên, lời chúc, chọn 1 trong 3 tông màu, sao chép link.

## Quyết định đã chốt
| Hạng mục | Chọn | Lý do |
|---|---|---|
| Hình khối | Dựng toàn bộ bằng code | Tải nhẹ, không vướng bản quyền model |
| Âm thanh | Tổng hợp bằng Web Audio | Không tốn dung lượng, không vướng bản quyền bản thu |
| Lời chúc | Nằm trong URL sau dấu `#` | Không cần database, nội dung không gửi lên server. Ai có link đều đọc được |
| CSS | CSS thuần thay cho Tailwind | Lượng giao diện nhỏ |
| Ảnh preview | Một ảnh OG chung | Preview riêng từng link cần server đọc được nội dung, để sau |

## Ngân sách (mục tiêu tự đặt)
| | Mobile | Desktop |
|---|---|---|
| Tải lần đầu | ≤ 2 MB | ≤ 4 MB |
| FPS | ≥ 30 | 60 |
| Draw call | ≤ 80 | ≤ 150 |
| Tam giác | ≤ 100k | ≤ 300k |

## Các mốc
- [x] **0. Khung:** cấu hình, store, tọa độ, theme, preset chất lượng, stub cho từng module
- [x] **1. Bốn agent làm song song:** thế giới 3D, tuyết và kính, giao diện, đạo diễn và âm thanh
- [x] **2. Ghép:** build sạch, hình ảnh thống nhất, đi hết hành trình trên desktop và mobile
- [x] **3. Góp ý:** người dùng xem trên máy thật, chỉnh nhịp và hình ảnh
- [ ] **4. Kiểm thử độc lập** và sửa lỗi (đã chạy, đã sửa 3 lỗi đầu; còn lại xem `docs/NHAT-KY-VA-KIEM-THU.md`)
- [ ] **5. Deploy:** ảnh OG, thẻ meta, Vercel (đã xong); còn thử iPhone Safari, Android Chrome, Zalo, Messenger

## Rủi ro cần nhớ
- **Rò rỉ WebGL:** thứ gì tạo bằng `new` thì phải `dispose()`. Chỉ một `<Canvas>`.
- **Giật trên máy yếu:** hạ pixel ratio trước, rồi mới giảm chi tiết.
- **iOS:** cảm biến cần HTTPS và quyền từ một cú chạm; kéo bằng tay luôn phải dùng được.
- **Mất WebGL context:** bắt sự kiện và cho tải lại.
- **Vercel Hobby:** chỉ dành cho mục đích cá nhân, phi thương mại.
