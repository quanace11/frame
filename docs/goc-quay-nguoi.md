# 🔄 Ghép góc, giữ tay cầm kiếm, xem lúc quay người

Mở: Menu → Nhân vật → **Góc nhân vật** (hoặc 🔎 "quay người").

## Ghép nhiều layer 1 lần
**🔗 Ghép nhiều layer**: mỗi hình chọn hướng nhìn, ✓ Ghép = 1 bước hoàn tác. App đoán sẵn hướng theo tên layer ("trước", "lưng", "nghiêng trái", "3/4 phải", "135"), hoặc theo chỗ 2 vai; không chắc thì để trống.

## 🧩 Bộ phận còn thiếu
Bảng bộ phận × góc. Trái / phải là tay chân **của nhân vật**.

| Dấu | Nghĩa |
|---|---|
| ✓ | có |
| ? | góc nghiêng, app đoán tay nào gần: xác nhận ở 🦴 Liên kết khớp |
| ∪ | bàn tay / bàn chân liền đoạn trên, chưa cắt riêng |
| – | mặt không thấy từ sau lưng |
| ✕ | thiếu |

## Kiếm luôn ở đúng tay
Đổi góc ghép mảnh theo **cơ thể** (`vwPair` trong `char-views.js`, đọc liên kết khớp R2), không theo `role` hay bên màn hình:

- Hình lật ngang: tay phải của nhân vật là mảnh vẽ tay kia, đồ cầm chuyển sang mảnh đó.
- Trước ↔ sau: tay chân đổi bên màn hình, nên góc tay chân và đồ cầm được soi gương. Góc nghiêng tính cùng phía với góc trước, nên quay từng nấc 0° → 270° → 180° ra cùng dáng với quay thẳng 0° → 180°.
- Góc mới không cắt riêng bàn tay thì đồ bám cẳng tay cùng bên.
- Không đọc được 2 tay ở một trong 2 góc: dùng `role` như trước.
- App không bao giờ tự đổi tay thuận. Góc nghiêng chưa xác nhận bên thì vẫn dùng phần đoán, bảng ghi `?`.

Thay đổi so với trước: nhân vật đặt vai trò theo bên màn hình ("Tay phải" vẽ bên phải ở góc trước) thì dáng tay giơ nay sang đúng tay cơ thể ở góc kia. Frame đã đổi góc từ trước không bị tính lại, trừ khi dựng lại Xương 3D / Camera 3D.

## 🔄 Xem lúc quay
Liệt kê mọi lần đổi góc; mỗi lần là dãy hình trước và sau, cùng 1 khung cắt. Mỗi hình ghi góc, tay đang cầm. Có ◀ ▶, chạy chậm 1/4, 📍 Tới frame này. Chỉ xem, không sửa dự án.

Cảnh báo: `HAND_CHANGED` đồ sang tay kia · `PROP_LEFT` đồ rời tay · `FOOT_JUMP` chỗ đứng nhảy > 3% chiều cao · `SIZE_JUMP` cỡ người đổi > 8%.

## Lớp sửa được trong ZIP
Mở ZIP xong app báo phim có gì sửa riêng được (nhân vật, góc, đạo cụ, mốc tư thế, âm thanh); dòng này cũng ở 📦 Tài nguyên dự án. Phim chỉ gồm ảnh kín khung thì ghi rõ "ảnh ghép phẳng": không tách ngược thành khớp được, phải lấy chuyển động từ mã nguồn của phim.

## Cho AI (`window.FrameStudioViews`)
- `bodyMap(groupId)` → `{views: [{rid, kind, angle, sure}], rows: [{id, label, cells: [{state, partId, name}]}], missing}`; state = ok / unsure / joined / away / missing.
- `turns(groupId, around = 3)` → `{turns: [{frameId, frameNumber, fromAngle, toAngle, frames: [{frameId, number, angle, turned, held: [{rootId, hand}], warnings}]}]}`.

Kiểm tra: `tests/test_quay_nguoi.py`.
