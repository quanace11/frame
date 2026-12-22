# R1: Nhân vật đa góc và bộ xương 2D độc lập

Một nhân vật logic ("Đệ tử") có tối đa 8 góc nhìn. Mỗi góc là một nhân vật ghép riêng: hình, cây mảnh cha con, khớp, chiều dài xương, giới hạn góc và thứ tự mảnh đều riêng.
Code: `src/js/puppet/char-views.js` (dữ liệu, timeline, bảng), `src/js/puppet/char-view-links.js` (giữ liên kết khi lưu Kho, nhân bản, xoá góc), `src/js/puppet/char-views-api.js` (API, xem `docs/rig-r1-api.md`).

## 1. Hiện trạng trước R1

| Câu hỏi | Trả lời |
|---|---|
| Nhiều góc được quản lý thế nào? | 🔄 Góc nhìn: mỗi góc là một layer, mảnh gốc có `p.vw = {g, k}`. Mỗi frame ẩn các góc còn lại bằng `f.lip.off`. |
| Có những góc nào? | `front`, `q34L/R`, `sideL/R`, `back`, thêm `rear`, `high`, `low`. Chưa phân biệt chếch sau trái / phải (135° / 225°). |
| Xương đã độc lập chưa? | Rồi. Mỗi góc là một cây mảnh riêng trong `S.pp.parts`. |
| Lưu ở đâu? | `ppPartMeta` dùng chung cho IndexedDB, ZIP, 🧍 Kho. Hiện / ẩn và dáng nằm trong frame. |
| Đổi góc có mất gì không? | Có: dáng riêng của góc đích bị ghi đè; đồ cầm theo từng frame (`tgh`) không theo tay; bóng, sân khấu, chiều cao nhảy không theo; người giơ tay thì bị lệch chỗ đứng. |
| Còn thiếu gì? | Tên nhân vật logic, đủ 8 góc, tắt / bật lật ngang, xem trước, thay / gỡ an toàn, cảnh báo, API. Gỡ góc làm layer đó hiện ở mọi frame, chồng lên góc khác. |

R1 mở rộng chính hệ `p.vw` này, không tạo hệ thứ hai. Hai hệ khác tên gần giống nhưng khác việc: `p.v3` (🧊 tay ra trước) và `rig/` (xương cho nét vẽ).

## 2. Quy ước góc

0° = mặt nhìn về phía người xem. **Góc tăng khi nhân vật quay mặt sang PHẢI màn hình.** Phải / trái luôn là của màn hình, không phải của nhân vật.

| Góc | Khoá | Tên | Mặt nhìn |
|---|---|---|---|
| 0° | `front` | Chính diện | người xem |
| 45° | `q34R` | Chếch trước ▶ | người xem, chếch phải |
| 90° | `sideR` | Nghiêng ▶ | phải màn hình |
| 135° | `rearR` | Chếch sau ▶ | xa người xem, chếch phải |
| 180° | `back` | Sau lưng | xa người xem |
| 225° | `rearL` | ◀ Chếch sau (đối diện) | xa người xem, chếch trái |
| 270° | `sideL` | ◀ Nghiêng (đối diện) | trái màn hình |
| 315° | `q34L` | ◀ Chếch trước (đối diện) | người xem, chếch trái |

Cặp lật ngang: 45 ↔ 315, 90 ↔ 270, 135 ↔ 225. Góc cũ `rear`, `high`, `low` không có số độ, vẫn mở và dùng được.

## 3. Cấu trúc dữ liệu

```js
part.vw = { g: 'id nhân vật logic', k: 'sideR', name: 'Đệ tử', mirror: false }   // chỉ trên mảnh gốc
frame.lip.off = { [rootId]: 1 }      // góc đang ẩn ở frame này
frame.pp[rootId].vm = '…'            // dấu: dáng do app dựng lúc đổi góc, chưa ai sửa tay
frame.pp[propRootId].tgh = { id, rel }   // đồ cầm theo frame, trỏ vào bàn tay của góc đang hiện
frame.pp[layerRootId].viewTarget = partId // layer 🎯 đi theo / nhìn theo: mảnh cùng vai trò của góc đang hiện
```

- `mirror` thiếu = dự án cũ, vẫn tự lật như trước. Nhóm mới luôn là `false`, người dùng phải tự bật.
- Không có trường mới trong bản ghi dự án hay ZIP: tất cả đi qua `ppPartMeta`, `pp`, `lip` sẵn có.

## 4. Đổi góc làm gì

1. Danh sách frame: chỉ frame này, hoặc từ frame này tới lần đổi góc sau, hoặc các frame ☑.
2. Góc mới đã có dáng riêng ở frame đó (là keyframe và đã được tạo dáng) thì **giữ dáng đó**, chỉ dời tới chỗ bàn chân.
3. Chưa có dáng thì dựng: đo hướng tay chân **trên màn hình**, rồi tính góc xoay cho khớp của chính góc mới. Không chép góc xoay hay toạ độ pixel. Vai trò góc mới không có thì bỏ qua.
4. Cỡ theo chiều cao lúc đứng thẳng của hai góc.
5. Đi theo: đường đi, chiều cao nhảy, màu, bóng / viền, sân khấu, biểu cảm (khớp theo tên hình), nhép miệng, đồ đang cầm.
6. Dáng của góc cũ và các frame ngoài đoạn giữ nguyên. Đổi ngay, không nội suy. Một bước hoàn tác.

👁 / 📍 cho một góc hiện thì các góc khác của nhân vật đó tự ẩn, nên không chồng hình.

## 5. Bảng 🔄 Góc nhân vật

Mở từ Menu → Nhân vật → Góc nhân vật, nút 🔄 Góc nhân vật ở công cụ Ghép (tab Mảnh & hình), ⚙ Góc… ở hàng 🔄 Góc (tab Tạo dáng), hoặc 🔎 Tìm.
Có: tên, ảnh từng góc, góc đang hiện, góc còn thiếu, góc lật, cảnh báo; nút Dùng, 👁 xem trước (bộ xương, frame trước / sau), 🔁 thay, ✂ gỡ (không xoá hình), ＋ thêm từ dự án hoặc 🧍 Kho.

![Bảng Góc nhân vật](img/rig-r1/bang-16x9.jpg)

## 6. Kiểm thử

Chạy: `python3 tests/run_all.py test_rig_r1 test_goc_api test_goc_luu_tru test_goc_nhin test_kho_goc_nhin`. Mỗi file mở bản đã build bằng Chrome thật; dòng cuối `ERR []` là đạt.

| File | Kiểm tra |
|---|---|
| `tests/test_rig_r1.py` | 3 góc 15 / 12 / 10 mảnh từ PNG tạo trong test, 2 nhân vật, ở 16:9 (1280×720) và 9:16 (720×1280). Đổi góc giữ dáng riêng, chỗ đứng, đồ cầm; so điểm ảnh; hoàn tác / làm lại; gỡ, thay; lưu rồi mở lại; ZIP thật; ZIP cũ không có `vw` |
| `tests/test_goc_api.py` | Mọi lệnh API, lỗi trả về, ảnh xem trước trùng frame sau khi áp dụng, ví dụ trong tài liệu chạy được |
| `tests/test_goc_luu_tru.py` | Lưu, ZIP, nhân bản dự án, thêm 2 lần / nhân bản trong Kho, xoá góc, nhóm cũ không có `mirror` |
| `tests/test_goc_nhin.py`, `tests/test_kho_goc_nhin.py` | Test có từ trước, sửa theo bảng mới và lật ngang mặc định tắt |

Toàn bộ test chạy ở Action "Tests" của Pull Request; kết quả ghi trong mô tả Pull Request.

## 7. Hạn chế

- Đổi góc là đổi hình ngay, không có hình trung gian.
- Dựng dáng cần vai trò tay / chân đã gán. Mảnh "Khác" không nhận dáng từ góc cũ.
- 🗣 Nhép miệng chạy lại sau khi đổi góc vẫn ghi vào miệng của góc được chọn cho giọng đó. Đuôi bong bóng thoại bám mảnh cũ.
- 🫠 Uốn mềm và 🫨 Rung không chuyển sang góc mới vì toạ độ theo từng hình.
- Tự sống động, mặt nạ, hoà trộn… đặt riêng cho từng góc.
- 🗑 Xoá mảnh không xoá được mảnh gốc của một góc: gỡ góc trước hoặc xoá cả layer. Bản ghi Kho nhiều góc không áp lên một góc đơn được.
- ZIP chưa mang thư viện dáng, xương nét vẽ và ảnh đồ (đã như vậy trước R1).
- Thêm góc từ Kho là 2 bước hoàn tác (thêm layer, nối góc).
- Hình lật ngang đảo cả chữ và chi tiết bất đối xứng.

## 8. R2 cần gì

- Bảng tên khớp chuẩn dùng chung cho mọi góc, và cách khai báo khớp cho mảnh "Khác".
- Xương 3D trung gian → chiếu xuống từng góc theo quy ước ở mục 2, kèm luật chọn góc gần nhất và chống nhảy qua lại ở ranh giới.
- Độ ngắn lại của tay chân khi chĩa về phía người xem (có sẵn `q.pz` của 🧊).
- Lệnh API ghi dáng cho một góc.
