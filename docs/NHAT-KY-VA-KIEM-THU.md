# Nhật ký làm việc và kết quả kiểm thử

Tài liệu này gom lại những gì đã làm trong các phiên làm việc đầu tiên của dự án Làng Tuyết (đến 2026-12-23), các quyết định đã chốt, và báo cáo kiểm thử độc lập. Kế hoạch gốc nằm ở `docs/KE-HOACH.md`, luật chung cho agent ở `CLAUDE.md`.

Bản chạy thật: https://lang-tuyet.vercel.app/ · Repo: `DangTrieeu/lang-tuyet` (nhánh `main`) · Dev server: cổng 5170 (`npm run dev`).

## 1. Diễn biến

1. **Dựng khung.** Giải nén gói khởi đầu vào thư mục dự án, `git init`, nối remote GitHub (qua SSH vì máy đã đăng nhập `gh` theo giao thức SSH), commit mốc đầu.
2. **Kiểm tra môi trường.** Node 24, `npm ci`, `npm run build`, Playwright chromium kèm thư viện hệ thống. Chụp ảnh bằng SwiftShader (render bằng CPU) chạy được.
3. **Bốn agent dựng song song,** mỗi agent chỉ sửa vùng file của mình:
   - `the-gioi-3d` (`src/world/*`): làng 7 nhà, cây thông 40 bóng đèn, người tuyết, ông già Noel, đế, phòng, ánh sáng, hộp quà.
   - `tuyet-va-kinh` (`src/globe/*`): hạt tuyết, tuyết xếp chữ (Bellota 700), kính Fresnel, bloom và tone mapping.
   - `giao-dien` (`src/ui/*`, `public/*`): các phase của Overlay, form soạn quà, link chia sẻ, thư lời chúc, trang dự phòng khi không có WebGL.
   - `dao-dien` (`src/director/*`, `src/audio/*`): camera, thao tác lắc, nhịp thức dậy, chất lượng tự động, âm thanh tổng hợp bằng Web Audio.
4. **Ghép, build, chụp ảnh,** rồi push lên `main`.
5. **Chỉnh theo góp ý của người dùng** (xem mục 2).
6. **Deploy Vercel** và làm ảnh OG cùng thẻ meta.
7. **Kiểm thử độc lập** bằng agent `kiem-thu` (mục 3), sau đó sửa ba lỗi ưu tiên cao.

## 2. Quyết định và thay đổi từ góp ý

| Chủ đề | Quyết định |
|---|---|
| Không xem được cảnh 3D | Do Chrome tắt GPU sau khi tiến trình GPU crash quá số lần cho phép. Thêm log chẩn đoán trong `App.tsx`; người dùng bật cờ `chrome://flags` "Override software rendering list". Máy không có WebGL vẫn có trang dự phòng 2D. |
| Màn tải | Dây đèn 13 bóng thắp lần lượt (0,25 giây một bóng), màn tải giữ tối thiểu 4,2 giây (`LOADING_MIN_MS`); bỏ qua khi `?debug` hoặc `reducedMotion`. |
| Nút ở màn `ready` | Đổi "Mở quà" thành **"Bước vào làng"** vì nút này chỉ bắt đầu trải nghiệm; "mở quà" thật là chạm hộp quà 3D. Cú chạm này mở khóa âm thanh và xin quyền cảm biến iOS, nên không thêm màn xác nhận riêng. |
| Âm thanh | Trình duyệt chặn âm thanh tới khi có cú chạm đầu; nhạc bắt đầu ngay từ intro, không chờ lắc. `AudioContext` chỉ được tạo khi `navigator.userActivation.isActive`. |
| Chữ G trong chữ tuyết | Thanh ngang của chữ G quá mảnh nên bị mất khi lấy mẫu thành hạt, trông như số 6. Vẽ thêm viền 0,025 em quanh nét chữ trước khi lấy mẫu (`globe/snowText.ts`). |
| Tối nền khi lắc | `live.focus`: đèn phòng (trăng, bầu trời, nến) giảm còn 38%, đèn làng và vật tự phát sáng giữ nguyên. Lần lắc đầu giữ tối tới khi làng thức xong; các lần sau chỉ tối nhẹ theo lực lắc. |
| Hướng dẫn thao tác | Lớp 1: gợi ý lắc có hình minh họa và câu "Kéo thật nhanh qua lại để lắc"; sau 8 giây chưa lắc thì nổi bật hơn và tuyết khẽ xoáy. Lớp 2: nhãn "Bí mật 0/3" và lời nhắc chạm người tuyết, nhà, cây thông. Chưa làm Lớp 3 (nút "?"). |
| Ông già Noel | Chuyến đầu (đủ 3 bí mật): camera tự quay về hướng cửa sổ, kéo tay thì hủy. Sau đó chạm mặt trăng để gọi bay lại. Chưa làm: tự bay định kỳ, đổi hướng/độ cao. |
| Ảnh xem trước link | Một ảnh OG chung `public/og.jpg` (1200x630). `og:image` cần địa chỉ tuyệt đối nên Vite tự điền tên miền lúc build từ `VERCEL_PROJECT_PRODUCTION_URL` hoặc `SITE_URL`. Zalo giữ cache bản xem trước cũ; thử gửi link kèm `?v=2` để làm mới. |

Lưu ý: lời chúc nằm sau dấu `#` nên mạng xã hội không đọc được, mọi link quà dùng chung một ảnh xem trước.

## 3. Báo cáo kiểm thử độc lập (commit `7244090`)

Agent `kiem-thu` chạy không sửa code, đi hết hành trình bằng thao tác thật trên desktop và mobile.

**Kết quả chung:** build và typecheck sạch; console không có lỗi (chỉ hai cảnh báo đã biết: `THREE.Clock deprecated` của R3F và `KHR_parallel_shader_compile` của SwiftShader); bản build production không lộ công cụ debug.

**Không thấy lỗi:**
- Luồng tải, lắc (kéo nhanh, Space, bấm gợi ý), nền tối khi lắc, ông già Noel, chạm mặt trăng nhiều lần.
- 25 mẫu link lời chúc xấu: `<img onerror>`, `<script>`, base64 hỏng, JSON sai kiểu, theme lạ, emoji, chuỗi dài hết cỡ. Không có mẫu nào chạy được mã.
- Không rò rỉ tài nguyên khi đổi theme và chất lượng, mở/đóng panel (geometries 56, textures 30, ổn định).
- Trang dự phòng không có WebGL, thứ tự Tab, `prefers-reduced-motion`.
- Ngân sách: tối đa 55 draw call và 84k tam giác; dung lượng tải khoảng 0,5 MB sau gzip.

**Danh sách lỗi:**

| # | Mức | Lỗi | Trạng thái |
|---|---|---|---|
| 1 | Trung bình | Lắc/kéo rồi thả tay đúng chỗ bấm xuống (trên cây, người tuyết) bị tính là chạm, nên tự tìm ra bí mật và ông già Noel bay "oan". | **Đã sửa** |
| 2 | Trung bình | Mất ngữ cảnh WebGL: cảnh trống, không báo gì, không tự phục hồi (iOS Safari dễ gặp khi chạy nền). | **Đã sửa** |
| 3 | Trung bình | Dán link quà mới vào tab đang mở thì vẫn hiện thiệp cũ (chỉ đọc link một lần lúc khởi động). | **Đã sửa** |
| 4 | Trung bình | Chỉ dùng bàn phím thì không tìm được 3 bí mật (người tuyết, nhà, cây, mặt trăng chỉ chạm được bằng con trỏ), nên không gọi được ông già Noel. | Mở, cần thiết kế lối vào cho bàn phím |
| 5 | Thấp | Esc đóng cùng lúc menu cài đặt và panel (`ui/util.tsx`, `ui/TopBar.tsx`). | Mở (chưa dựng lại bằng thao tác thật) |
| 6 | Thấp | Phím Space vẫn lắc quả cầu khi tiêu điểm ở khung soạn quà (`director/input.ts`). | Mở (chưa dựng lại bằng thao tác thật) |
| 7 | Thấp | Tiêu điểm bàn phím rơi về `body` khi nút gợi ý đổi và khi đóng panel soạn quà (`ui/Overlay.tsx`). | Mở |
| 8 | Thấp | Ký tự điều khiển chiều văn bản (U+202E) và ký tự rộng 0 không bị lọc (`ui/share.ts`); chỉ ảnh hưởng dòng chứa nó. | Mở |
| 9 | Thấp | Cắt chuỗi tại 24/200 đơn vị UTF-16 có thể cắt giữa emoji ghép (`ui/share.ts`, `clip`). | Mở |
| 10 | Thấp | Nhãn "Bí mật 0/3" khó đọc khi mặt trăng sáng nằm ngay sau, ở khung hẹp ngang (`ui/styles.css`). | Mở |
| 11 | Thấp | Thẩm mỹ: điện thoại nằm ngang (thanh trên đè đầu thư); chuỗi dài không dấu cách làm dấu "–" chữ ký đứng một dòng; thư dài che hơn nửa quả cầu trên điện thoại dọc; gợi ý lắc chồng lên chân đế và hộp quà bị cắt ở mép dưới (1280x720). | Mở |
| 12 | Thấp | `og:image` là đường dẫn tương đối nếu build không có biến môi trường (bản Vercel đã đúng); chưa có `og:url`, `canonical`, `apple-touch-icon`. | Mở |

**Cách đã sửa ba lỗi đầu**
1. `core/live.ts` thêm `markDragEnd()` và `justDragged()`. `director/input.ts` đánh dấu khi một nét kéo dài hơn 12 px hoặc có lắc; `world/interact.ts` (`canTouch`) và chạm mặt trăng trong `world/Room.tsx` bỏ qua cú chạm ngay sau đó. Chạm thật (không kéo) vẫn tìm được bí mật.
2. `Experience.tsx` lắng nghe `webglcontextlost`: hiện hộp thoại "Cảnh 3D tạm dừng" kèm nút "Tải lại" (`ui/ContextLost.tsx`), và khi context được trả lại thì tự tải lại một lần (chống vòng lặp bằng `sessionStorage`).
3. `core/boot.ts` tải lại trang khi `hashchange`.

Đã kiểm tra lại cả ba bằng Playwright: bấm thật sau cú kéo không còn tìm ra bí mật, mất và trả context cho kết quả đúng như trên, đổi hash sang link khác hiện đúng tên người nhận mới.

**Chưa kiểm tra được** (cần máy thật): FPS và tự chỉnh chất lượng theo FPS, âm thanh thật, cảm biến lắc và xin quyền trên iOS, iOS Safari (thanh địa chỉ co giãn, bàn phím ảo, vùng an toàn), `navigator.share`, bản xem trước Zalo/Messenger, bloom và kính trên GPU thật, mất context xảy ra thật.

## 4. Việc còn lại

- Sửa các lỗi mở ở mục 3; ưu tiên 5, 6, 7, 8, 10 vì rẻ, và bàn riêng cách giải quyết lỗi 4.
- Ông già Noel tự bay định kỳ và đổi hướng/độ cao.
- Hướng dẫn Lớp 3 (nút "?") và câu "Hãy lắc nhẹ để đánh thức" ở màn intro.
- Thử trên iPhone Safari, Android Chrome, Zalo, Messenger bằng máy thật.
- Cá nhân hóa ảnh xem trước theo từng link (cần server, để sau).
