# D6 · Chỉnh tư thế bằng lệnh

- Nút **Sửa tư thế bằng lệnh** nằm trong nhóm **Thêm…**.
- Có ô số góc xoay/dịch X/Y để tạo lệnh từ bảng điều khiển; JSON vẫn có thể sửa trực tiếp và được kiểm tra trước khi áp dụng.\n- Nhận mảng lệnh JSON: `actorId`, `partId`, `frameIndex`, `rotationDelta`, `dx`, `dy`.
- Kiểm tra ID vai/khớp theo bộ xương hiện có, frame, kiểu số và giới hạn góc/dịch chuyển. Một lệnh sai làm hủy toàn bộ lô.
- Xem trước không ghi dữ liệu. Áp dụng gọi `ppSnapStep` để gộp thành một bước undo, giữ nguyên các vai khác.
- Test riêng: `python3 tests/test_vl_d6.py`. Test hiện xác minh validation và từ chối nguyên tử; cần thêm fixture nhân vật để chứng minh thay đổi tư thế + undo/redo end-to-end.
