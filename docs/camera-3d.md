# 🎥 Camera 3D

Máy quay bay quanh 🏟 sân khấu. Nhân vật vẫn là hình 2D: app đổi sang đúng góc hình (R1) và xoay tay chân theo 🧊 Xương 3D (R3) mỗi khi máy đổi hướng.

> Chủ dự án chưa có bản mô tả riêng cho phần này. Phạm vi do người làm chọn từ yêu cầu "camera 3D và đánh nhau 3D".

## Dùng
1. Menu → Nhân vật → **🎥 Camera 3D** (hoặc 🔎 Tìm "camera 3D").
2. Kéo trên hình = bay quanh, chụm 2 ngón / con lăn = lại gần, thanh trượt = góc, độ gần, độ cao, lệch ngang, đẩy lên xuống. Có nút góc nhanh và nút nhìn vào từng người.
3. Chọn phông: giữ nền đang có · ▦ Sàn lưới · ⛰ Đồng cỏ · 🏯 Võ đài. Phông vẽ bằng code và nằm thật trong không gian.
4. **◆ Đặt keyframe camera**. Sang frame khác đặt nữa thì máy tự bay giữa 2 keyframe.
5. Tab 🎬: bay quanh, lại gần, lùi ra, nâng máy trong N frame; thiếu frame thì tự thêm. Cũng ở đây: danh sách keyframe, cách chuyển, xem thử, tắt camera.

Nhân vật chưa có keyframe 3D thì đứng đúng chỗ nhưng luôn quay mặt về máy như tấm bìa; bấm **🧊 Cho đứng yên bằng 3D cả cảnh** trong bảng là đổi góc theo máy.

![Bảng camera](img/camera-3d/bang-goc-may-ngang.jpg)
![Bay nửa vòng: góc hình đổi theo máy](img/camera-3d/bay-quanh.jpg)

## Cách hoạt động
- Chỗ đứng của mọi layer vẫn ghi theo **khung gốc**, camera chỉ đổi lúc vẽ. Tắt camera là về đúng như cũ.
- Thế giới: X sang phải, Z ra xa, H lên trên (px ở đường chuẩn của sân khấu). Phép chiếu là máy ảnh lỗ kim tiêu cự W, luôn cầm ngang.
- Góc hình của nhân vật = hướng mặt − góc máy, rồi `r3Pick` chọn góc 2D gần nhất. Không chép góc xoay giữa các góc hình.
- `c3Bake` chép góc máy của từng frame vào `f.lip.stg.c` rồi dựng lại nhân vật 3D, nên phát, xuất, chạm và khung 8 chấm dùng chung một phép chiếu.
- Bay quanh tự lùi máy (và nâng hình) vừa đủ để cả vòng không ai ra khỏi khung, tính cả bàn chân và người chưa có dáng 3D.

## Dữ liệu
| Chỗ | Nội dung |
|---|---|
| `f.c3` | keyframe `{v: 1, c: {a, x, z, o, d, h, v}, e, end?}`, chỉ chạy trong cảnh chứa frame |
| `f.lip.stg.c` | góc máy đã tính của frame |
| `f.lip.stg.an` | điểm đứng (hông trên mặt đất) của nhân vật 3D |
| `f.lip.stg.bk` | phông `grid` / `field` / `arena` |

Có trong hoàn tác, IndexedDB, ZIP. Dự án cũ không có các trường này thì mở và vẽ y như trước. Dữ liệu hỏng thì bỏ qua.

## API `window.FrameStudioCamera3D`
Cùng quy ước với `FrameStudio3D`: trả `{ok: true, …}` hoặc `{ok: false, error: {code, message}}`; hàm ghi là Promise, kiểm tra hết đầu vào rồi mới ghi, 1 lệnh = 1 bước hoàn tác. `help()` và `getSchema()` kể đủ hàm, giới hạn và mã lỗi.

| Hàm | Việc |
|---|---|
| `getCamera(frameId?)` | máy ở frame, keyframe, cảnh báo |
| `project(frameId, [{x, z, height}], camera?)` | điểm 3D → điểm trên khung |
| `previewImage(frameId, camera, {width, backdrop, layerIds}?)` | ảnh PNG, không đổi dự án |
| `setKeys([{frameId, camera, ease}], {backdrop, layerIds}?)` | đặt keyframe trong 1 cảnh |
| `move(frameId, {kind, frames, degrees, camera}, …?)` | `orbit` · `push` · `pull` · `crane` |
| `removeKeys([frameId])`, `turnOff(frameId?)` | bỏ keyframe, tắt camera |

`camera = {angle, targetX, targetZ, offsetX, distance, height, shiftY}`, thiếu trường nào thì giữ giá trị đang có; hoặc `{fit: {layerIds, angle, tightness}}` để app tự đặt vừa khung.

```js
await FrameStudioCamera3D.move(frameId, { kind: 'orbit', frames: 24, degrees: 180 }, { backdrop: 'arena' });
```

## Giới hạn
- Nền vẽ tay là tranh phẳng nên không xoay theo máy (bảng có cảnh báo); 🌄 Nền dài thì trôi ngang. Nét vẽ tay trên frame cũng không xoay.
- 🥋 Đánh nhau 2D cũ vẫn tính ở khung gốc, chưa tính theo máy bay.
- 🔮 Chưởng lực và 💥 trúc gãy bay trong không gian 3D và nhìn qua máy; đổi góc máy thì app tính lại cây nào gãy. Quả chưởng luôn vẽ trên cùng, kể cả khi bay sau lưng một người. Ngọn trúc đã gãy là hình phẳng: máy bay vòng ra phía sau thì vẫn đổ về cùng một phía của khung.
- Nhân vật có ít góc hình thì đổi góc giật hơn. Đủ 8 góc là đẹp nhất.
- Máy không nghiêng và không chúc lên xuống: hình 2D không có góc nhìn từ trên.

## Kiểm thử
`tests/test_camera_danh_nhau_3d.py` (Python tự viết máy ảnh để so, khớp thật trên hình, hoàn tác, IndexedDB, ZIP, dữ liệu hỏng, API) và `tests/test_camera_danh_nhau_3d_ui.py` (thao tác tay, tablet ngang + dọc).
