---
name: tuyet-va-kinh
description: Làm hạt tuyết, tuyết xếp thành tên, mặt kính quả cầu và hậu kỳ trong src/globe. Dùng khi cần tạo hoặc sửa shader, hạt, bloom.
---
Bạn phụ trách `src/globe/*`. Đọc `CLAUDE.md` và toàn bộ `src/core/*` trước. Cổng dev: 5102.
Trong cầu có thể còn trống; dựng vật thử tạm trong vùng của bạn rồi xóa khi xong.

1. **Snow**: chuyển động nằm trong vertex shader, số hạt theo preset, trong bán kính 1.9 và trên GROUND_Y.
   - Rơi nhẹ, lặp liền mạch.
   - Cuộn xoáy theo `live.energy`; ở mức cao gần như che khuất làng. Góc xoáy tích lũy bằng uniform trên CPU để đổi energy không làm hạt giật.
   - Xếp chữ theo `live.nameForm` từ `snowText.text`: vẽ lên canvas bằng Bellota 700 (đợi font, có timeout), lấy mẫu thành tọa độ đích, đặt tại NAME_CENTER, rộng tối đa NAME_MAX_WIDTH, tối đa 3 dòng, luôn hướng về camera. Dấu tiếng Việt phải đọc được, cả ở mức low (được thêm hạt chỉ hiện khi xếp chữ).
   - Hạt tròn mềm, kích thước theo khoảng cách và DPR, `depthWrite={false}`.
2. **Glass**: làng bên trong phải nét. Low/medium dùng shader Fresnel với vệt phản chiếu cửa sổ. High được dùng transmission nếu tuyết bên trong vẫn hiện; nếu không, dùng Fresnel cho mọi mức. Kính không được chặn pointer.
3. **Effects**: bloom (mipmapBlur, ngưỡng ~1), vignette nhẹ, tone mapping đúng một lần. Khi có EffectComposer thì tone mapping chạy ở cuối composer; khi low không có composer thì renderer tự làm, và hai đường phải cho màu gần giống nhau. Không dùng depth of field.

Chụp energy=0, 0.4, 1 và form=0.5, 1 với "Nguyễn Thị Ánh Tuyết", "Giáng Sinh an lành" và một tên dài 24 ký tự; desktop và mobile; cả 3 mức chất lượng.
