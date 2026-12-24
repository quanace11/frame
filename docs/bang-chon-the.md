# 🥋 Bảng chọn thế

Chọn thế võ cho một nhân vật bằng ảnh nhỏ của chính nhân vật đó, xem thử rồi mới áp.

## Mở bảng trên tablet

- Menu → Nhân vật → **Bảng chọn thế**, hoặc
- công cụ Ghép → tab Tạo dáng → **🥋 Bảng chọn thế**, hoặc
- 🔎 Tìm, gõ "bảng chọn thế".

## Dùng

1. Chạm tên vai ở hàng đầu. Ảnh nhỏ được vẽ lại bằng vai đó.
2. Lọc: Tất cả, Đã ghim, Thủ, Công, Né, Bay, Tiếp đất, Khác. Chạm ☆ để ghim; thế đã ghim đứng đầu.
3. Chạm một thế để **xem thử** ở frame đang xem, theo hướng mặt và góc máy hiện tại. Chưa ghi gì vào dự án.
   - **Sát người**: cả người nằm gọn trong ảnh. **Cả khung**: thấy nền và vai kia.
   - **⇄ Đổi trái ↔ phải** chỉ khi bạn bấm. App không tự đổi tay. Đang cầm vũ khí thì đấm, chưởng, chỉ dùng đúng tay cầm.
   - ◀ ▶ đổi frame mà không phải đóng bảng.
4. **✓ Áp vào frame N** mới ghi.

Màn hình dọc: ảnh xem thử dính ở trên khi cuộn danh sách, nên luôn thấy tay và chân.

## Áp một lần và mẫu dùng chung

| | Chọn thế → ✓ Áp | Mẫu dùng chung |
|---|---|---|
| Đổi cái gì | 1 vai ở 1 frame | mẫu lưu trên máy |
| Frame khác, vai khác | giữ nguyên các mốc; frame chuyển tiếp giữa 2 mốc của vai đó được nối lại | không frame nào đổi |
| Hoàn tác | 1 bước, có nút ↶ ngay trong bảng | không vào lịch sử hoàn tác (xoá phải chạm 2 lần) |

Áp thế giữ chỗ đứng, hướng mặt và cỡ của nhân vật. Frame thuộc một đoạn đánh đã dựng (🦶, 🥋) thì bảng báo trước: khoá bàn chân và điểm chạm bị bỏ ở riêng frame đó.

Thế có sẵn không sửa được. Muốn chỉnh: áp vào một frame, sửa ở đó, rồi lưu thành mẫu mới.

## Dữ liệu

- Nhân vật nhiều góc: thế 3D `BTH_3D`, tính bằng bộ thế đứng, đòn và IK có sẵn. Không thêm công thức xương.
- Nhân vật một góc: tư thế của 🧘 Thư viện tư thế, thêm vài thế công, né, bay.
- `fs-stances` (theo máy) = `{v: 1, mine: [{id, name, cat, p, h}], pins: [id], cats: {id: nhóm}}`. Mẫu 2D nằm chung ở `fs-poselib`.
- Keyframe 3D có thêm `sid` = id thế đã áp, chỉ dùng để đếm. Dự án cũ không có trường này vẫn mở bình thường.

## Thế kiếm V3

Khi dự án đã nhập bộ thế V3 (`S.tk`, `stance-lib.js`, PR #384), bảng hiện thêm vai xanh / đỏ và 20 thế:

- **Áp một lần**: thay thế ở đúng mốc của frame đang xem, chỉ vai đang chọn (`tkSetForm`).
- **Thế V3 dùng chung**: nếu mốc đang có phần chỉnh riêng, tab Mẫu dùng chung cho đưa phần đó vào thế chung (`tkSetShared`). Khác với mẫu của tôi, việc này đổi mọi mốc của cả 2 vai đang dùng thế đó; bảng báo trước và hoàn tác được.
- Nhóm thủ, công… là nhãn riêng ở `fs-stances`, không ghi vào số V3. Thế V3 mới nhập nằm ở nhóm Khác cho tới khi bạn xếp nhóm.

Chưa có phép đổi số V3 ra dáng (lấy từ `NguyetDau-V3.html`) thì bảng không vẽ, không áp và nói rõ lý do.

## Tệp thử

`python3 tests/run_all.py test_bang_chon_the`. Nhân vật thử vẽ bằng code (`tests/assets/r25_fixture.js`), trong dự án riêng.
