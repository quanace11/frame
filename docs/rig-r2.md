# R2: Liên kết khớp đa góc, tư thế nghỉ và điểm neo

R1 ([rig-r1.md](rig-r1.md)) cho một nhân vật nhiều góc, mỗi góc một bộ xương 2D riêng. R2 nói cho app và AI bên ngoài biết **khớp nào của góc này ứng với khớp nào của góc kia**, góc đó đứng yên trông thế nào (tư thế nghỉ), và những điểm chức năng nằm ở đâu (cầm đồ, chạm đất, phóng chưởng).

R2 chỉ thêm dữ liệu, giao diện, kiểm tra và API. Không có xương 3D, IK 3D, nội suy giữa các góc hay tự đổi góc. API: [rig-r2-api.md](rig-r2-api.md).

## Khảo sát trước khi làm

| Phần đã có | R2 dùng thế nào |
|---|---|
| `S.pp.parts` (mảnh phẳng, `parent`, khớp `px/py`, đầu mút `tip`), `ppMats(pose)` | liên kết trỏ tới mảnh; vị trí thật = ma trận mảnh × điểm trong hệ hình gốc |
| `p.vw = {g, k, name, mirror}` trên mảnh gốc (R1) | mỗi góc = một mảnh gốc, nên liên kết đặt ngay trên mảnh gốc của góc đó |
| `p.role` đặt theo **phía màn hình** ở góc chính diện (`armL` = tay bên trái màn hình) | giữ nguyên, không sửa; R2 dịch nhãn sang bên giải phẫu |
| `ppPartMeta` = chỗ duy nhất ghi field của mảnh (dự án, ZIP, Kho, 📮) | thêm 1 field `rj`, mọi đường lưu trữ tự mang theo |
| `histSnap` + `ppSnapStep` (undo) | mỗi lần áp dụng = object mới, 1 bước hoàn tác |
| `charLibStore` / `charAddRec` / `cmApplyRec` đổi id mảnh | thêm `rjRemap` cạnh `faRemap`, `tgRemap` |
| `FrameStudioViews` (API R1) | `FrameStudioRig` cùng quy ước, dùng chung hàng đợi ghi `vwApiTurn` |

## Kiến trúc dữ liệu

Bốn khái niệm tách riêng:

- **Joint** (khớp): điểm giải phẫu, vd. `elbowR`. 24 khớp trong danh mục.
- **Bone** (xương): đoạn nối hai khớp, vd. `foreArmR`. Có thể trỏ tới mảnh vẽ đoạn đó.
- **Part** (mảnh): hình có thật trong dự án. Một mảnh chứa được nhiều khớp, khớp không cần mảnh riêng.
- **Anchor** (điểm neo): điểm chức năng, 14 điểm có sẵn + điểm tự thêm.

Mỗi góc giữ liên kết của riêng nó, trên mảnh gốc:

```js
p.rj = {
  v: 1, k: 'sideR',                 // góc lúc liên kết (đổi góc sau đó thì cảnh báo)
  side: 'same' | 'swap',            // chỉ có khi người dùng chọn cứng cách hiểu nhãn trái / phải
  mirrorSwap: true,                 // chỉ có khi bật: hình lật ngang đổi tên bên
  joints:  { elbowR: { partId, type: 'pivot', source: 'manual' }, chest: { partId, type: 'virtual', x, y, source: 'auto', confidence, method } },
  bones:   { foreArmR: { partId, source } },
  anchors: { gripR: { partId, type: 'tip', source }, a7f3: { partId, type: 'point', x, y, name: 'Điểm phóng chưởng', source } },
  rest:    { v, frameId, pose, joints, bones, parts, size } | null
}
```

Vì liên kết nằm trên chính góc đó nên: gỡ góc thì layer mang theo liên kết của nó; thay góc thì layer mới dùng liên kết của chính nó (hoặc chưa có), không nhận nhầm liên kết của layer cũ; sửa 90° không đụng 0°.

### Kiểu liên kết

`pivot` khớp xoay của mảnh · `tip` đầu mút · `point` điểm tự đặt · `virtual` khớp ảo · `hidden` có nhưng bị che (vị trí nếu có là ước lượng) · `none` nhân vật không có. Không có mục = chưa thiết lập. `hidden` khác "chưa thiết lập": một bên là đã xem và biết là bị che, một bên là chưa ai xem.

### Toạ độ

- `x, y` của liên kết: hệ **hình gốc của góc đó** (cùng hệ với `px/py/tip`), không phải toạ độ màn hình.
- Trên khung: `ppMats(tư thế)[mảnh] · (x, y)`. Nhờ vậy điểm tự đi theo khi mảnh dời, xoay, lật, đổi cỡ, mà dữ liệu không đổi. Chưa tính camera.
- Tư thế nghỉ đo trong **hệ nhân vật**: gốc ở khớp mảnh gốc, chưa tính dời, xoay, cỡ, lật của cả người.
- 🦴 Xưởng ghép xương vẽ lại hình mảnh thì `rjMovePoints` dời điểm tự đặt đi theo hình.

### 🏷 Nhãn khớp / lớp (R11)

Nút 🏷 dưới hình (mặc định tắt, chỉ để xem, không lưu): xương trái xanh, phải đỏ, nhãn `id khớp #lớp`, và bảng mảnh: thứ tự lớp, bên giải phẫu, gần / xa người xem, id, mảnh nào lẫn bên. Chọn "Frame" thì có thêm chân dẫn và chân trụ (đoạn dựng bằng 🦶). Dữ liệu lấy từ `rjDebug`, API: `FrameStudioRig.getDebug`.

### Trái / phải

`L` / `R` là trái / phải **của nhân vật**, không đổi khi quay góc. Hướng bên phải của nhân vật ở góc a: trên màn hình x = −cos a, về phía người xem = sin a.

| Góc | Tay phải (R) nằm ở |
|---|---|
| 0° chính diện | bên trái màn hình |
| 90° nhìn sang phải | gần người xem |
| 180° sau lưng | bên phải màn hình |
| 270° nhìn sang trái | xa người xem |

Nhãn cũ trong app ("Tay trái", `armL`) đặt theo màn hình nên ở 0° ngược với giải phẫu. Khi nhận diện, app so chỗ đứng của cặp tay, cặp chân với bảng trên rồi đổi bên nếu cần, và **ghi rõ điều đó** trong bảng. Người dùng chọn lại được ở ô "Nhãn trái / phải trên mảnh". Vai trò và tên mảnh không bị sửa. Góc nghiêng chỉ dựa được vào mảnh nào nằm trước, nên các khớp tay chân ở đó luôn vàng, chờ người dùng xác nhận.

### Hình lật ngang

Góc lật (vd. 270° lấy từ 90°) không có bộ xương riêng. Đọc thì tính trên góc gốc, ghi thì bị từ chối. Mặc định tên khớp giữ nguyên; bật "đổi tên bên trái ↔ phải" thì tên bên đổi cho nhau **lúc đọc**, dữ liệu gốc không đổi. Bảng nhắc rằng lật đảo cả đồ cầm một tay, sẹo, tóc lệch.

## Tự nhận diện

`rjAuto` chạy trong máy, không gọi AI ngoài, không ghi gì. Thứ tự tin:

1. Khớp người dùng đã đặt: luôn giữ.
2. Vai trò `p.role`.
3. Cây cha con (mảnh treo ở đầu cẳng tay = bàn tay).
4. Tên mảnh: Việt / Anh, có dấu / không dấu, `Tay_Phai`, `ForeArmR`. Bỏ qua đồ mặc ("Áo tay dài").
5. Hình dạng, chỉ khi không ai nói gì.

Mỗi đề xuất có mảnh, cách tìm, độ tin, ứng viên khác. Độ tin dưới 70% là vàng. Vai trò và tên cãi nhau (vai trò `armL`, tên "Tay phải trên") thì đưa cả hai ứng viên, chờ xác nhận.

## Tư thế nghỉ

Lấy từ dáng ở một frame hoặc từ hình gốc. Lưu: góc xoay từng mảnh, vị trí khớp, chiều dài và hướng xương trên hình, khớp xoay + đầu mút + mảnh cha, cỡ tham chiếu. Bộ xương đổi sau đó (thêm, bớt mảnh, dời khớp, đổi mảnh cha, dời liên kết) thì báo "đã cũ" và nêu chỗ, không tự sửa. "Đưa về tư thế nghỉ" hỏi phạm vi trước, giữ chỗ đứng, cỡ, lật, biểu cảm.

Chiều dài là chiều dài **trên hình của góc đó**. Cùng một cánh tay dài 81 px ở 0° có thể ngắn hơn ở 90° vì bị rút ngắn theo hướng nhìn, nên không dùng nó như chiều dài thật.

## Đổi ID

| Việc | ID mảnh | Liên kết |
|---|---|---|
| Lưu, mở lại, ZIP, nhân bản dự án | giữ nguyên | giữ nguyên |
| Lưu vào Kho, thêm từ Kho, nhân bản nhân vật, 📤 file nhân vật | mới | `rjRemap` đổi `partId` ở khớp, xương, điểm neo, tư thế nghỉ; mảnh không đi theo thì `partId: null` và báo lỗi, không bao giờ trỏ về nhân vật cũ |
| 📋 Cập nhật theo hồ sơ gốc | giữ nguyên | giữ của dự án; chỗ không còn khớp thì báo |
| Xoá mảnh | mất | giữ mục, báo đỏ để người dùng gắn lại |
| Thay góc / gỡ góc | không đổi | theo layer |

Dự án cũ không có `rj`: mở bình thường, mỗi góc ở trạng thái chưa liên kết. File hỏng: app vẫn mở, mục hỏng báo đỏ.

## Cách dùng

1. Menu → Nhân vật → 🔄 Góc nhân vật → **🦴 Liên kết khớp** (hoặc 🔎 Tìm "liên kết khớp").
2. Chọn góc, bấm **🪄 Tự nhận diện khớp**, đọc phần đề xuất, **Nhận đề xuất**.
3. Xem các dòng vàng. Đúng thì **✓ Đúng rồi**, hoặc một nút xác nhận hết. Sai thì kéo chấm trên hình, hoặc đổi kiểu / mảnh.
4. Khớp không thấy ở góc này: đặt **Bị che**.
5. Tab **📍 Điểm neo**: kéo điểm, thêm điểm riêng. Tab **🧍 Tư thế nghỉ**: lấy dáng frame này.
6. Tab **🩺 Kiểm tra**: chạm dòng lỗi để tới khớp đó.
7. **👁 Xem trước**, rồi **✓ Áp dụng**. Mọi góc đã sửa vào một bước hoàn tác.

Màu luôn đi kèm ký hiệu và chữ: ✓ xanh đã liên kết · ! vàng cần xác nhận · ✕ đỏ sai hoặc thiếu · ◌ bị che · – không áp dụng · ○ chưa thiết lập.

![Đề xuất tự nhận diện, tablet ngang](img/rig-r2/nhan-dien-ngang.png)
![Điểm neo](img/rig-r2/diem-neo-ngang.png)
![Tư thế nghỉ](img/rig-r2/tu-the-nghi-ngang.png)
![Kiểm tra bộ xương](img/rig-r2/kiem-tra-ngang.png)
![Tablet dọc](img/rig-r2/xac-nhan-doc.png)

## Kiểm thử

| File | Nội dung |
|---|---|
| `tests/test_rig_r2.py` | nhận diện 15 / 12 / 10 mảnh, khớp ảo / che / chưa đặt, điểm neo so với phép biến hình tính riêng trong Python (dời, xoay, lật, cỡ), tính độc lập, tư thế nghỉ, undo, xoá mảnh, thay góc, IndexedDB, ZIP thật, nhân bản, Kho, ZIP cũ và ZIP hỏng. Chạy ở 1280×720 và 720×1280 |
| `tests/test_rig_r2_api.py` | hơn 40 đầu vào sai mà dự án y nguyên, ghi cả lô hoặc không gì, hàng đợi, góc lật ngang, Xưởng ghép xương, file nhân vật, hồ sơ, ví dụ trong tài liệu |
| `tests/test_rig_r2_ui.py` | bảng bằng chuột / chạm thật, tablet ngang và dọc, nút ≥ 44 px, kéo khớp đúng chỗ thả, không mất nháp |

## Giới hạn

- Góc nghiêng: bên trái / phải của tay chân chỉ là phỏng đoán theo mảnh nào nằm trước, cần người xác nhận.
- Hình không có mảnh riêng (cổ, bàn chân) thì app không tự đặt khớp đó; người dùng chạm hình để đặt, hoặc đánh dấu Bị che / Không áp dụng.
- 🦴 Xương mềm (một ảnh nguyên khối, `p.sk`) và ✏️ hình vẽ xương: liên kết được, nhưng điểm theo ma trận của cả mảnh, chưa theo từng xương mềm bên trong.
- 🫠 Uốn mềm và 🫨 rung chỉ là hiệu ứng lúc vẽ, không tính vào vị trí khớp và điểm neo.
- `world` chưa có camera.
- Chưa có nội suy giữa hai góc, IK 3D, tự đổi góc: để cho R3 trở đi.
