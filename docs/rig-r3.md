# 🧊 R3: bộ xương 3D trung gian

R1 cho 1 nhân vật nhiều góc hình 2D. R2 nối khớp tương ứng giữa các góc. R3 thêm **một bộ xương 3D ảo** điều khiển tất cả: tạo dáng một lần,
chọn hướng mặt, app tự chọn góc hình gần nhất và xoay tay chân của góc đó cho đúng.

> Chủ dự án chưa có bản mô tả riêng cho R3. Phạm vi dưới đây được chọn theo phần "để dành cho R3" trong yêu cầu R1 và R2.

## Có gì
| Phần | Nội dung |
|---|---|
| Bộ xương 3D | 27 góc khớp có tên (`R3_DOF`), độ dài đo từ các góc hình, chỉnh tay được |
| Hướng mặt | 0–359°, cùng quy ước với R1 (0° nhìn người xem, 90° mặt sang phải màn hình), quay nhiều vòng được |
| Chọn góc hình | Góc gần nhất đang có (kể cả hình lật nếu nhân vật cho phép); có độ trễ 6° nên không nhấp nháy ở ranh giới |
| IK 3D | Kéo bàn tay, bàn chân; kéo hông thì 2 bàn chân đứng yên |
| Keyframe 3D | `f.r3`, tự chuyển giữa 2 keyframe; mỗi frame dựng ra là keyframe 2D thường |
| Động tác dựng sẵn | 10 dáng mẫu, quay người, đi bộ, chạy theo hướng mặt |
| Bảng 🧊 Xương 3D | 🔄 Góc nhân vật → 🧊, Menu → Nhân vật, 🔎 Tìm |
| API | `window.FrameStudio3D`, xem [rig-r3-api.md](rig-r3-api.md) |

## Dùng
1. Tạo nhân vật nhiều góc (🔄 Góc nhân vật), nên xem lại 🦴 Liên kết khớp. Chưa liên kết thì app dùng tạm phần tự đoán và ghi rõ trong tab 📏.
2. Mở 🧊 Xương 3D. Bên trái là xương, bên phải là hình 2D thật sẽ dùng. Chọn dáng mẫu, kéo chấm T / P (trái / phải của nhân vật) hoặc chỉnh thanh trượt.
3. Bấm **◆ Đặt keyframe 3D**. Sang frame khác, đặt keyframe nữa: các frame giữa tự chuyển.
4. Tab 🎬: quay người, đi bộ, xem thử, bỏ keyframe.

![Bảng ở màn hình ngang](img/rig-r3/bang-ngang.png)
![Quay người 1 vòng bằng 3 góc hình + 1 góc lật](img/rig-r3/quay-nguoi.png)
![Đi bộ](img/rig-r3/di-bo.png)

## Cách hoạt động
```
dáng 3D + hướng (r3At) → r3Pick chọn góc → vwCarry (R1: biểu cảm, đồ cầm, bóng) → r3Pose xoay từng mảnh → keyframe 2D
```
- **Không chép góc xoay giữa các góc hình.** Mỗi đoạn xương được xoay tới khi hướng trên màn hình của nó, đo giữa 2 khớp R2 của chính góc đó, trùng với hướng chiếu của xương 3D.
- Phần chĩa về phía người xem thành `q.pz` (🧊 Ra trước có sẵn): ngắn lại, to hơn khi gần, vẽ trước hoặc sau thân.
- **Độ dài xương 3D = số dài nhất** đo được ở mọi góc và cả 2 bên, vì hình 2D chỉ có thể làm xương ngắn đi. Không lấy độ dài của riêng 1 góc.
- Bàn chân trụ được đặt đúng chỗ của xương 3D nên không trượt.
- Hình lật ngang luôn đổi tay trái ↔ phải khi tính 3D, dù ô "đổi tên bên" của R2 tắt: tay gần người xem ở 90° là tay phải, ở 270° là tay trái.
- 📐 Giới hạn góc là góc đo trên hình phẳng, nên frame nào dáng 3D vượt giới hạn đó thì app bật 🤪 `jx` cho frame đó. Dáng 3D có giới hạn riêng.

## Dữ liệu
- Frame: `f.r3 = {[vw.g]: {v: 1, yaw, x, y, h, s, p: {góc khớp}, e, end?}}`. x = hông, y = mặt đất, h = nhấc khỏi đất, s = cao lúc đứng thẳng (px).
- Mảnh gốc: `p.s3 = {v: 1, len: {xương: độ dài}}`, chỉ khi người dùng chỉnh tay.
- Có trong hoàn tác, IndexedDB, ZIP. Dự án cũ không có 2 trường này thì mở như trước. Dữ liệu hỏng thì bỏ qua đúng chỗ hỏng.
- Keyframe 3D không đi theo khi nhân bản 1 frame hoặc 1 nhân vật; hình 2D đã dựng thì vẫn được chép.
- Frame app dựng rồi mà bạn sửa tay thì được giữ khi dựng lại. Frame tạo tay **trước đó** nằm giữa 2 keyframe 3D thì bị thay: bảng báo số frame trước khi ghi, 1 lần ↶ là trả lại.

## Giới hạn
- Chiếu vuông góc khi không có camera 3D. Muốn máy bay quanh thì dùng [🎥 Camera 3D](camera-3d.md).
- Hình 2D không tự vẽ thêm góc. Nhân vật có 3 góc mà quay 45° thì vẫn dùng hình gần nhất; bảng ghi rõ lệch bao nhiêu độ. Càng nhiều góc càng mượt.
- Vặn thân (`turn`) làm tay đổi hướng, nhưng hình thân 2D không tự vặn.
- Tay hoặc chân không có mảnh riêng thì không cử động; tab 📏 kể ra.
- Đòn đánh và va chạm giữa 2 người: [🥋 Đánh nhau 3D](danh-nhau-3d.md). Các bộ phận của cùng 1 người thì chưa tránh nhau.

## Kiểm thử
| Test | Nội dung |
|---|---|
| `test_rig_r3.py` | Python tự tính động học và phép chiếu, so với khớp thật trên hình: 3 dáng × 12 hướng; đứng yên khi xoay, IK, quay, đi, chạy, hoàn tác, IndexedDB, ZIP, dự án cũ, dữ liệu hỏng |
| `test_rig_r3_api.py` | Đầu vào sai, không ghi dở, xếp hàng, BUSY |
| `test_rig_r3_ui.py` | Thao tác tay ở tablet ngang và dọc |
