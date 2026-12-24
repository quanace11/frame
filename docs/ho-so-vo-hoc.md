# 📜 Hồ sơ võ học

Menu → Nhân vật → **Hồ sơ võ học** (hoặc `/` rồi gõ "võ học"). Năm thông tin được lưu tách riêng, đổi cái này không ảnh hưởng cái kia.

| Thông tin | Thuộc về | Chỗ lưu |
|---|---|---|
| Hồi truyện (I–VI) | cả dự án (1 tập) | `S.ser.hoi` = 1…6 |
| Địa hình | từng cảnh | `f.dh` ở frame đầu cảnh |
| Môn phái | từng nhân vật | `p.vh.phai` trên mảnh gốc |
| Võ học đã học, học ở hồi nào | từng nhân vật | `p.vh.hoc` = `[{n: tên, h: hồi, 0 = trước phim}]` |
| Vũ khí | từng nhân vật | `p.vh.vk` |

- Tên là chữ tự do, danh sách trong ô chỉ để gợi ý. Phụ lục võ học V2.1 còn chờ duyệt, đổi tên sau này không làm hỏng dự án cũ.
- "Hồi truyện" khác 📚 Hồi trong Cấu trúc phim: cái kia chia đoạn bên trong một video.
- Ô vũ khí là ghi chú cho truyện, không tự gắn kiếm vào tay.
- Môn phái, võ học, vũ khí đi theo nhân vật vào Kho, ZIP, hộp thư. Nhân vật nhiều góc dùng chung 1 hồ sơ.

## Cảnh báo phát kình
Tiểu Bạch (đoán theo tên layer, hoặc tích "Đây là Tiểu Bạch") ở **Hồi I** mà có chưởng lực, khí quanh cổ tay, rồng, nổ nội lực hoặc tia chỉ lực thì app báo:
1. ngay sau khi đặt chưởng hoặc hiệu ứng;
2. dòng 🔴 trong ô Kiểm tra trước khi xuất, có nút "Tới chỗ đó"; bấm Xuất thì hỏi lại, vẫn cho xuất;
3. trong bảng Hồ sơ võ học.

Chưa chọn hồi truyện thì chỉ nhắc 🟡. Hồi II trở đi không báo.

## Giới hạn
- App chỉ thấy nội lực là **dữ liệu**. Hình chưởng / khí công trong Kho hình dán thẳng vào frame thành nét vẽ, không biết của ai, nên không báo.
- Động tác đẩy tay (dáng chưởng) không có nội lực thì không báo.
- Đổi hồi truyện không vào Hoàn tác (giống tên phim, số tập).

Kiểm tra: `tests/test_ho_so_vo_hoc.py` (bảng, cảnh báo, lưu + mở lại, ZIP, Kho, xuất video thật, dự án cũ `tuong_thich_v1.zip`).
