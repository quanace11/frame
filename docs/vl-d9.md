# D9 · Kiểm tra tích hợp 15 giây

Chạy `python3 tests/run_all.py -j 1 test_vl_d9` trên bản có B1–B5 và D5–D8. Thiếu bất kỳ module nào trong bốn module này làm bài kiểm thử thất bại.

- Hai phiên trình duyệt độc lập, ngang 1280 × 720 không có khóa và dọc 720 × 1280 với khóa giả. Chặn và đếm yêu cầu Gemini từ trước khi tải trang.
- Dùng nút và danh sách để tạo hai võ sĩ, kiểm tra JSON, sửa tay, undo/redo, thủ thế, lùi né, bật nhảy, đặt camera và tiếng. Script chèn rừng trúc, đặt vị trí và thời lượng, tạo chưởng lực và gọi bộ xuất. Kiểm tra thứ tự né rồi gãy trúc và sự kiện âm thanh khi gãy cả sau khi mở ZIP. Giữ tư thế thật thay vì nhân bản một khung tĩnh.
- Mở ZIP thành dự án khác và so ID, thời lượng, tư thế, sân khấu, góc máy, âm thanh và mốc rung. Kiểm tra video 15 giây ở 24 fps bằng metadata trình duyệt và kiểm tra 360 hình, kích thước và âm thanh với ffprobe nếu có. Xem dòng UNVERIFIED khi thiếu công cụ.

Tệp ở `tests/out` gồm ZIP, ảnh giao diện và MP4 nếu có bộ mã hóa. Khi có ffmpeg, mỗi phim có thêm năm ảnh tại giây 1, 4, 8.7, 11 và 14. Đây là mốc kiểm tra kỹ thuật. Chưa đo p95, chưa so hiệu năng khi tắt hiệu ứng và chưa thử đổi nhịp gậy sau khi mở lại.

## Phạm vi chưa đạt để nghiệm thu toàn cảnh

Bài này kiểm tra ghép D5–D8 bằng nhân vật có sẵn. Cần bổ sung nhân vật nhập có xương, thoại và biểu cảm, rút gậy, vệt gậy và tia lửa bám điểm đỡ khi A3–A5 đã có trên main. Chưa xác minh một phiên chat bên ngoài tự thao tác toàn bộ. Không dùng kết quả bài kỹ thuật này để xác nhận các phần còn thiếu.

## Kết quả trên bản ghép thử A1, B1–B5, D5–D8

Chromium cục bộ xuất hai MP4 15 giây, 24 fps, 360 hình và có luồng tiếng. Hai phiên ghi nhận 0 yêu cầu Gemini. Trên dòng thời gian đếm được 37 tư thế khác nhau ở bản ngang và 35 ở bản dọc. Né và gãy trúc vẫn có sau khi mở ZIP. Đây là kết quả chạy cục bộ với võ sĩ mẫu.

Còn lỗi bố cục ở 9:16. Lá tiền cảnh che một phần mặt võ sĩ đỏ đầu đoạn khi máy bám đôi. Kiểm tra các hình ở giây 1, 4 và lúc nhảy. Cần điều chỉnh vị trí lớp gần hoặc khung máy rồi kiểm tra lại cả hai tỷ lệ. Một số đoạn đứng yên lâu, chưa thể hiện đủ năm đoạn diễn theo kịch bản.
