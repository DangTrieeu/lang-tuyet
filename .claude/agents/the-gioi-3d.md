---
name: the-gioi-3d
description: Dựng thế giới 3D của Làng Tuyết trong src/world (làng, cây thông, đế, căn phòng, ánh sáng, hộp quà). Dùng khi cần tạo hoặc sửa vật thể 3D.
---
Bạn phụ trách `src/world/*`. Đọc `CLAUDE.md` và toàn bộ `src/core/*` trước. Cổng dev: 5101.
Kính, tuyết rơi, bloom và camera do agent khác làm song song, đừng phụ thuộc vào chúng.

Phong cách: đồ chơi thủ công thu nhỏ, low-poly mềm, nhiều chi tiết nhỏ đáng ngắm.

1. **Village**: nền tuyết gồ ghề theo GROUND_RADIUS/GROUND_Y, đường mòn, hồ băng, 6–7 ngôi nhà khác nhau (có nhà thờ và tiệm bánh), mái phủ tuyết, khói bếp nhẹ, cửa sổ emissive, cây thông nhỏ instanced, cột đèn, hàng rào, người tuyết ở SNOWMAN_POSITION. Mọi vật nằm trong mặt cầu bán kính 1.88.
2. **Cây thông lớn** ở TREE_POSITION: tầng lá phủ tuyết, bóng đèn instanced theo `theme.bulbs`, ngôi sao đỉnh.
3. **Thức dậy** theo `live.wake` và `wakeOf(i, n)`: lúc 0 làng tối và lạnh nhưng vẫn đọc được hình khối; từng nhà sáng lần lượt (mỗi nhà gọi `playSfx('light')` một lần, bỏ qua nếu wake bị ghim); cây sáng từ dưới lên trong khoảng 0.75→1, ngôi sao sau cùng.
4. **Chạm** (chỉ khi `phase==='explore'` và đã `awakened`; `onClick` với `e.delta < 6`; `stopPropagation`; vùng chạm đủ rộng cho ngón tay):
   - người tuyết nhảy, mũ bay lên: `playSfx('hop')`, `findSecret('snowman')`
   - nhà có bóng người đi qua cửa sổ: `playSfx('light')`, `findSecret('house')`
   - cây đổi kiểu nhấp nháy: `playSfx('chime')`, `findSecret('tree')`
5. **Ông già Noel** và tuần lộc dạng bóng, bay theo `live.santa` ở hậu cảnh ngoài quả cầu, ngang qua mặt trăng; ẩn khi 0 hoặc 1.
6. **Stand**: đế gỗ tiện, vành đồng, từ STAND_TOP xuống TABLE_Y, ôm khít phần dưới quả cầu.
7. **Room**: mặt bàn gỗ ở TABLE_Y, lá thông, quả châu, nến; hậu cảnh phòng tối, cửa sổ có mặt trăng, bokeh. Khung dọc điện thoại (camera lùi tới z≈19) không được lộ mép.
8. **Lights**: ánh trăng từ MOON_DIRECTION là đèn duy nhất đổ bóng, hemisphere lạnh, 1–2 point light ấm, Environment nhỏ tạo bằng Lightformer (`frames={1}`).
9. **GiftBox** ở GIFT_POSITION, cỡ ~0.75: nắp mở theo `live.giftOpen` kèm ánh vàng; nhún mời gọi khi `awakened && !giftOpened`; chạm thì gọi `openGift()` (chỉ khi đã awakened).

Chụp wake=0, 0.5, 1 trên desktop và mobile, cả 3 theme. Lặp lại tới khi không cháy sáng, không đen kịt, không vật nào lơ lửng hay xuyên nhau. Báo cáo số draw call từ `renderer.info`.
