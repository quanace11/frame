# Mo-Frame: Frame và kho phim trên máy Windows

1. Cài Python 3.11 x64 (python.org, đánh dấu **Add python.exe to PATH**). Máy đã có Python 3.9 trở lên thì bỏ qua.
2. Giải nén gói này vào một thư mục riêng, vd. `C:\Mo-Frame`, rồi bấm đúp **Mo-Frame.cmd**. Giữ cửa sổ đen mở khi dùng Frame.
3. Chrome mở `http://127.0.0.1:17812`. Mọi Chrome trên máy (kể cả hồ sơ khác, Chrome do Codex hay Claude điều khiển) mở đúng địa chỉ này là thấy cùng một kho `C:\FrameKho`.

Lần đầu cần Internet để tải Frame. Các lần sau tự lấy bản mới, mất mạng thì mở bản đang có.

**Lưu ý:** hiện dự án và asset vẫn nằm trong từng Chrome. Dự án đang có ở địa chỉ cũ không tự sang đây, và vẫn còn nguyên ở đó. Muốn dùng thử một dự án ở địa chỉ mới: Lưu ra ZIP ở địa chỉ cũ rồi Mở từ ZIP.

**Giọng đọc (không bắt buộc, cần Python 3.11 x64):** tạo thư mục `C:\FrameKho\giong\` rồi chọn một cách:
- Giọng có sẵn của VieNeu: tạo tệp `giong.txt` (lưu UTF-8) chỉ ghi tên giọng, vd. `Trúc Ly`, `Mai Anh`, `Hải Đăng`, `Thiện Minh`.
- Giọng riêng: chép `ref.wav` (3–8 giây). Chỉ dùng giọng của bạn, hoặc giọng mà chủ giọng đã đồng ý. Không đăng ref.wav lên GitHub. Có cả hai tệp thì `ref.wav` được dùng.

Mở lại Mo-Frame.cmd; lần đầu cần Internet để tải thư viện và mô hình. Đóng cửa sổ NH12 cũ trước, vì cả hai dùng chung một cổng. Trong Studio → Kịch bản → Bảng thoại theo cảnh, nút NH12 đọc bằng giọng đã chọn; tối đa 400 ký tự mỗi câu.

Máy chủ chỉ nghe tại 127.0.0.1, máy khác trong mạng không vào được. Đổi thư mục kho: đặt biến môi trường `FRAME_KHO`.
