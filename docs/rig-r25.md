# R2.5: Hiệu chuẩn nhân vật đa góc

Đưa mọi góc của một nhân vật (🔄 Góc nhân vật, R1) về cùng chiều cao, mặt đất, tâm và cách cầm vũ khí, dù mỗi góc được vẽ ở cỡ khác nhau. API cho AI: [rig-r25-api.md](rig-r25-api.md).

**Chỉ thêm dữ liệu.** Hình, điểm khớp, cỡ mảnh và keyframe không bị sửa. R2.5 không có xương 3D và chưa đổi cách app đổi góc trên timeline (xem Giới hạn).

## Mở ở đâu
🔄 Góc nhân vật → **📐 Hiệu chuẩn đa góc** · Menu → Nhân vật · 🔎 Tìm "hiệu chuẩn".

Cách nhanh nhất: **🪄 Hiệu chuẩn tất cả góc** → **👁 Xem trước** → **✓ Áp dụng** (1 bước hoàn tác).

| Tab | Làm gì |
|---|---|
| 📏 Cỡ, chỗ đứng | Góc chuẩn, chiều cao tham chiếu, cỡ và lệch X / Y của từng góc; kéo mốc đỉnh sọ, bàn chân, tâm; bảng lệch từng mốc |
| 👣 Bàn chân | Trạng thái từng chân (trụ, bước, nhấc, bị che, không có mảnh riêng), chân trụ, điểm chạm đất ảo |
| 🦴 Hướng xương | Dáng nghỉ, góc xoay quá 1 vòng, phía gập khuỷu / gối, hướng mũi chân, dài và hướng từng xương |
| 🗡 Điểm cầm | Từng tay: chỗ cầm, hướng cầm, lòng bàn tay, bù cổ tay, bù vũ khí; thử với thanh thẳng, kiếm, đao, gậy, quạt |
| 🩺 Kiểm tra | Kết quả của góc này, 🔄 Xoay thử 360°, 📊 Báo cáo mọi hướng |

Khung hình: Cạnh nhau hoặc Xếp chồng (có thanh độ rõ), vạch đỉnh sọ / vai / hông / mặt đất, xương, tên khớp, xem hình lật. ↶ Lùi 1 bước chỉ lùi trong bảng.

## Hệ toạ độ
| Hệ | Gốc, đơn vị |
|---|---|
| Hình gốc | pixel của mảnh, như `px / py / tip` |
| Nghỉ | hình gốc sau dáng nghỉ R2 (`p.rj.rest`) |
| **Nhân vật** | gốc = tâm người trên mặt đất, x sang phải, y xuống dưới; 1 đơn vị = 1 pixel của góc chuẩn |

`rcMat = T(d) · S(s) · T(−o)`: một hệ số cỡ cho cả 2 chiều nên không méo; mỗi lần tính lại từ số đã lưu nên không tích luỹ sai số. Hình lật đổi dấu x. Mọi phép đổi có chiều ngược (`rcLocalToChar` / `rcCharToLocal`, `rcCharToWorld` / `rcWorldToChar`).

## Dữ liệu
Trên mảnh gốc của mỗi góc, object mới mỗi lần đổi:
```
p.rc = { v: 1, ref?, h?, s, o: {x, y}, d: {x, y},
         marks: { skullTop?, ground? }, feet: { L?, R? }, stand?,
         dir: { elbowL…, kneeL…, footL… }, grip: { L?, R?: { a, p, w, o } } }
```
Điểm chạm đất, điểm cầm, tâm hông dùng lại điểm neo R2 (`p.rj.anchors`), không lưu 2 lần. Khi sửa điểm neo trong bảng này thì mapping R2 của góc đó được ghi cùng bước hoàn tác. Dữ liệu đi theo undo, IndexedDB, ZIP, 🧍 Kho, nhân bản; mỗi bản sao nhân vật hiệu chuẩn riêng. Dự án cũ không có `rc` = chưa hiệu chuẩn.

## App đo thế nào
- **Chiều cao** = đỉnh hộp sọ → mặt đất, không phải chiều cao file. Hộp sọ được khớp bằng một elip theo bề ngang đầu nên tóc búi, mũ, trâm không tính; vũ khí không nằm trong mảnh đầu nên cũng không tính.
- Đỉnh sọ app đoán mà lệch hơn 5% so với vai + hông thì app căn theo thân người và nói rõ. Mốc bạn tự đặt luôn được ưu tiên.
- **Mặt đất** = điểm thấp nhất của các chân đang trụ. Chân đang bước, nhấc, bị che không kéo mặt đất. Không chân nào chạm đất thì báo thiếu.
- **Góc xoay**: 754,57° = 34,57° + 2 vòng. Mảnh thật sự quay ≥ 300° qua các frame được coi là cố ý và giữ nguyên. "Xem và bỏ vòng thừa…" cho xem số cũ → mới, hỏi trước, trừ cùng số vòng ở mọi frame của mảnh nên hình và chuyển động không đổi.

## Kiểm tra
`tests/test_rig_r25.py` (model, bảng, lưu trữ), `tests/test_rig_r25_api.py`, `tests/test_rig_r25_store.py`, `tests/test_rig_r25_turn.py`. Nhân vật thử `tests/assets/r25_fixture.js` vẽ bằng công thức nên biết trước đỉnh sọ và mặt đất thật; test so với số đó.

| Mục tiêu | Đo được trên nhân vật thử (2 nhân vật × 2 khung) |
|---|---|
| Chiều cao ≤ 1% | tối đa 0,31% |
| Mặt đất ≤ 2 px ở 720p | tối đa 1,27 px |
| Đổi toạ độ < 0,01 px | khoảng 10⁻¹² px |
| 100 vòng xoay | không đổi |

Nhân vật vẽ tay thật khó hơn: tóc phồng làm app khó biết đỉnh sọ, nên hãy nhìn vạch Đỉnh sọ và kéo mốc nếu cần.

## Giới hạn
- **Áp dụng chỉ lưu dữ liệu.** 🔄 đổi góc trên timeline và 🧊 Xương 3D vẫn xếp góc như trước; việc dùng `p.rc` ở đó để cho bước sau.
- Khớp do app đoán (chưa mở 🦴 Liên kết khớp) làm hướng cầm, phía gập kém chắc; báo cáo ghi "Cần kiểm tra".
- Hình lật ngang dùng hiệu chuẩn của góc gốc, không chỉnh riêng.
- Vũ khí thử chỉ hiện trong bảng, không đổi đạo cụ trên timeline.
- Giới hạn góc của khớp chỉ xem ở đây; sửa ở 🔧 Sửa khớp.

## Ảnh
Trước và sau, 8 hướng:

![Trước](img/rig-r25/8-huong-truoc.jpg)
![Sau](img/rig-r25/8-huong-sau.jpg)

![Cạnh nhau](img/rig-r25/canh-nhau-ngang.jpg)
![Góc bất thường](img/rig-r25/goc-bat-thuong-ngang.jpg)
![Điểm cầm](img/rig-r25/diem-cam-ngang.jpg)
![Xoay 360°](img/rig-r25/xoay-360-ngang.jpg)
![Màn dọc](img/rig-r25/canh-nhau-doc.jpg)
![Xem trước, màn dọc](img/rig-r25/xem-truoc-doc.jpg)
