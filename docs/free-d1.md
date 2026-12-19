# D1 · Võ sĩ mẫu

**Phạm vi:** `src/js/puppet/kit.js` chỉ bổ sung lựa chọn nhanh cho hai võ sĩ áo đỏ và áo xanh trong hộp **Cầu thủ mẫu**. Cả hai dùng chung cách dựng nhân vật ghép hiện có; không thay đổi mô hình xương, vai trò mảnh, cử chỉ hay dữ liệu lưu.

## Cách thử thủ công

1. Mở **Nhân vật → Cầu thủ mẫu** (hoặc nút Cầu thủ mẫu).
2. Trong nhóm **Võ sĩ**, chọn lần lượt **Võ sĩ áo đỏ** và **Võ sĩ áo xanh**. Xem trước phải đổi màu áo tương ứng; các tuỳ chọn kiểu áo, số áo, màu da và tóc vẫn hoạt động.
3. Thêm cả hai vào cùng dự án. Chọn từng nhân vật, thử cử chỉ đấm và đá; kiểm tra đầu, thân, hai tay, hai cẳng tay, hai đùi và hai ống chân có thể chọn/tạo dáng độc lập.
4. Đổi màu áo sau khi chọn võ sĩ; lưu dự án, **Xuất ZIP**, rồi mở lại bằng **Menu → Tệp → Mở từ ZIP**. Hai nhân vật và cấu trúc mảnh phải còn nguyên.
5. Mở dự án cũ có **Cầu thủ mẫu** đã tạo trước thay đổi. Hình, khớp, cử chỉ và áo đấu cũ phải giữ nguyên.

## Kiểm thử

- `python3 tools/build.py --check`
- `node tools/lint/lint.mjs`
- `python3 tests/test_free_d1.py`
- `python3 tests/run_all.py`

Bài test D1 kiểm tra hai lựa chọn trong hộp thoại, cấu trúc 10 mảnh cho mỗi nhân vật, ID riêng, ma trận tạo dáng và vòng xuất/nhập ZIP. Kiểm tra cử chỉ thực tế và dự án cũ trên thiết bị vẫn cần xác nhận bằng thao tác giao diện.
