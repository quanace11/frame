# D7 · Chat điều khiển Frame qua giao diện

- Nút **Điều khiển Frame** xuất hiện trong **Ghép → Thêm…**.
- Giao diện liệt kê nhân vật ghép bằng ID, cho chọn vai và động tác thủ thế/giơ tay, lùi né, bật nhảy.
- **Xem trước** chỉ đọc thư viện chuyển động; **Áp dụng** chọn đúng vai theo ID rồi gọi bộ máy chuyển động sẵn có rồi chuyển đến frame cuối. Có thể chỉnh thời lượng mỗi frame và góc nâng tay phải khi thủ.
- Không cần JSON, DevTools, mã chạy từ bên ngoài hoặc API AI. Người điều khiển trình duyệt có thể thao tác các control có ID/label ổn định.
- Nếu thiếu xương bắt buộc, bộ máy động tác từ chối và báo lý do thay vì đổi vai hoặc đoán.
- Test riêng: `python3 tests/test_vl_d7.py`. Chưa xác minh một phiên chat bên ngoài thao tác trình duyệt thực tế; cần kiểm tra trên phiên browser được cấp quyền.
