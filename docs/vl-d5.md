# D5 · Chế độ cục bộ và mô tả cảnh

- Frame mặc định chặn mọi request tới `generativelanguage.googleapis.com` ở lớp `fetch`, bao gồm kiểm tra key, tạo ảnh, thử lại và chia kịch bản. Các request khác của app không bị chặn.
- Nút **Điều khiển cục bộ** nằm trong **Ghép → Thêm…**. Dữ liệu mô tả cảnh được tạo ngay trên thiết bị; người dùng chủ động sao chép hoặc chia sẻ.
- API trình duyệt: `FrameLocalScene.summary()`, `exportDescriptor()`, `validateEvent(event)`, `preview(events)`. API chỉ đọc trạng thái và tạo kế hoạch; không thực thi JavaScript hay ghi thay đổi vào dự án.
- Schema sự kiện phiên bản 1 dùng các trường trong tài liệu phân công. `preview` từ chối trường lạ, ID sai, frame không tồn tại, thời gian ngoài frame, cường độ ngoài 0–1, seed không hợp lệ và lô có ID trùng.
- Nhập JSON qua bảng điều khiển chỉ kiểm tra và xem trước. Không áp dụng sự kiện. D6 sẽ bổ sung thao tác khớp có undo/redo; D7 sẽ nối quy trình điều khiển giao diện.
- Kiểm thử: `python3 tests/test_vl_d5.py`. Cần chạy build và toàn bộ CI trước khi xem là đạt.
