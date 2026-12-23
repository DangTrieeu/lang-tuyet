# Làng Tuyết: luật chung cho mọi agent

Web 3D Giáng Sinh. Một quả cầu tuyết đặt trên bàn gỗ, bên trong là ngôi làng đang ngủ.
Lắc quả cầu → tuyết cuộn mù mịt → khi tuyết lắng, đèn từng nhà sáng dần, cây thông bừng lên cuối cùng.
Hộp quà chứa lời chúc cá nhân (đọc từ link); người xem soạn được quả cầu của mình để gửi tiếp.

Mood: ấm áp, hoài niệm, như món đồ chơi thủ công thu nhỏ. Ánh trăng lạnh tương phản với đèn vàng ấm.
Kế hoạch đầy đủ: `docs/KE-HOACH.md`.

## Stack
Vite, React 19, TypeScript strict, R3F 9, drei 10, zustand 5, CSS thuần.
three ghim `<0.188` vì `postprocessing` chưa hỗ trợ bản mới hơn. Không nâng R3F lên v10 (beta).
Không thêm dependency khi chưa hỏi. Không tải model, texture, font, nhạc từ mạng: mọi thứ dựng bằng code.

## Ai sở hữu file nào (chỉ sửa file của mình)
| Agent | File |
|---|---|
| Phiên chính (điều phối) | `src/core/*`, `src/App.tsx`, `src/Experience.tsx`, `src/main.tsx`, cấu hình ở gốc |
| `the-gioi-3d` | `src/world/*` |
| `tuyet-va-kinh` | `src/globe/*` |
| `giao-dien` | `src/ui/*`, `public/*` |
| `dao-dien` | `src/director/*`, `src/audio/*` |
| `kiem-thu` | không sửa code, chỉ báo cáo |

Tên export và props của các file stub là hợp đồng, giữ nguyên. Được thêm file mới trong vùng của mình.
Cần đổi core thì ghi vào báo cáo cuối, đừng tự sửa. Agent phụ không commit và không cài gói.

## Hợp đồng dữ liệu
- `core/store.ts` (zustand): trạng thái đổi thưa.
- `core/live.ts`: giá trị đổi mỗi khung hình, chỉ Director ghi, nơi khác đọc trong `useFrame`. Ngoại lệ: ai cũng gọi được `addShake()`.
- `core/layout.ts`: tọa độ dùng chung. `core/palette.ts`: 3 theme. `core/quality.ts`: preset hiệu năng.
- Đổi theme và quality khi đang chạy không được lỗi.
- Mọi thứ trong quả cầu nằm trong `<GlobeGroup>` (tâm 0,0,0) nên tự nghiêng theo khi lắc.
- Vật phát sáng dùng màu HDR > 1 với `toneMapped={false}`. Ngưỡng bloom khoảng 1; tuyết và tường không vượt ngưỡng.

## Luật hiệu năng
- Không `setState` và không `new` trong `useFrame`. Chuyển động nhân với `delta`, kẹp delta ≤ 0.05.
- Gộp hình học tĩnh, instancing cho vật lặp lại. Mức medium: cả cảnh ≤ 80 draw call, ≤ 100k tam giác.
- Geometry/material/texture tạo bằng `new` phải `dispose()` khi unmount.
- Chỉ một đèn đổ bóng.

## Trải nghiệm
- Văn bản cho người dùng: tiếng Việt tự nhiên, đủ dấu. Font Bellota (tiêu đề) và Be Vietnam Pro (giao diện).
- `reducedMotion`: không rung, không bay camera dài.
- Lời chúc là dữ liệu không tin cậy: chỉ render dạng text, không dùng `dangerouslySetInnerHTML`.

## Tự kiểm tra
- `npm run typecheck` (lỗi ở file của agent khác thì bỏ qua).
- Dev server ở cổng riêng: `npx vite --port <cổng> --strictPort`; chỉ tắt đúng PID của mình khi xong.
- Chụp hình: `node scripts/shot.mjs <cổng> shots/<tên>.png "<query>" [desktop|mobile] [chờ ms]`, mở ảnh ra xem và tự phê bình.
- Query gỡ lỗi: `?debug&phase=explore&q=low|medium|high&wake=0..1&form=0..1&text=Lan&energy=0..1&gift=0..1&santa=0..1`
- Script render bằng CPU nên chậm: không dùng nó để đo FPS. FPS do người dùng đo trên trình duyệt thật.
- Báo cáo cuối ngắn gọn: đã làm gì, chỗ nào chưa chắc, đề nghị gì với core.
