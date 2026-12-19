# Dựng một tập trong Studio

Vào **Menu → Tệp → Studio · Loạt phim**. Mỗi dự án là một tập. Điền tên phim, phần và tập, bấm **Lưu thông tin**. Các tập cùng tên phim hiện trong Studio sau khi được lưu bằng phiên bản này. **＋ Tập mới** tạo dự án trống cùng kích thước.

## Thử từ kịch bản

1. Mở tab **Kịch bản**, chọn **Từ kịch bản ra phân cảnh**, dán đoạn bên dưới rồi chọn **Chia bằng tay**. Dùng **Dự án mới** để giữ đúng tổng thời lượng. Nếu đã đặt thông tin phim cho dự án mới tạo, nhập lại thông tin đó sau bước tạo phân cảnh.
2. Chọn cảnh, thêm nhân vật ghép từ Kho. Đặt tên layer khớp tên nhân vật trong kịch bản và gán vai trò đầu, mắt, miệng, tay chân. Bấm **Thoại** trong hàng của cảnh để xem lại phân vai.
3. Chỉnh từng câu, người nghe, biểu cảm, góc máy, số giây và khoảng nghỉ. **Căn vừa cảnh** phân bố thời gian theo tỷ lệ và giữ khoảng nghỉ. **Lưu bảng** chỉ lưu thông tin. **Dựng vào cảnh** thay đổi timeline, có thể hoàn tác. Nếu lần dựng vẫn là thao tác cuối và cảnh chưa bị sửa, dựng lại sẽ thay các mốc cũ. Nếu đã chỉnh thêm hoặc mở lại dự án, Frame sẽ hỏi trước khi dựng chồng. Chọn **Giữ nguyên cảnh** để giữ phần đã chỉnh và lưu bảng thoại mới.
4. Chọn tiến độ cho từng cảnh. Xem thử một cảnh để giảm số ảnh cần dựng sẵn. Trong **Hoạt hình → Chất lượng xem thử** có giới hạn cạnh ngắn 360, 540, 720 px.
5. **Xuất phim → Xuất cảnh và ghép tập** giữ file trong bộ nhớ trình duyệt và cho xuất tiếp. Khi đủ tất cả cảnh, chọn **Ghép vào dự án mới**, kiểm tra đường nối, rồi xuất video cả tập. Frame kiểm tra lại nội dung cảnh khi xuất tiếp, kể cả khi thời lượng giữ nguyên. Đổi âm thanh, tài nguyên dùng chung hoặc thiết lập xuất có thể khiến cả tập phải xuất lại. **Tải từng cảnh** dành cho máy ít chỗ trống, tải từng tệp ra ngoài và không lưu video trung gian trong ứng dụng.

```text
CẢNH 1 – Đầu phố
00:00 – 00:10

MINH:
Chuyến tàu vừa đi rồi.

Im lặng ba giây.

LAN ANH:
Còn chuyến sau mà!

CẢNH 2 – Nhà ga
00:10 – 00:18

LAN ANH:
Mình đợi thêm chút nhé!

MINH:
Tớ đang cầm vé của hôm qua.
```

## Giới hạn và sao lưu

- Dùng tiêu đề CẢNH kèm số, mốc thời gian nối tiếp ở dòng riêng và tên người nói viết hoa trước dấu hai chấm. Mỗi lượt thoại một dòng. Giữ ghi chú hành động ở dòng khác. Kiểm tra các tên trước khi dựng. Chia thủ công chạy trên thiết bị. Nút AI tùy chọn gửi kịch bản tới Gemini bằng khóa riêng.
- Nhân bản cảnh giữ ghi chú và bảng thoại. Bản sao bắt đầu từ bước đầu tiên và cần gán bản thu riêng để tránh di chuyển giọng của cảnh gốc.
- Chọn một đoạn giọng đã nhập cho mỗi câu sẽ chuyển cả đoạn trên timeline. Cắt giọng trước nếu một file có nhiều câu. Khi không có dữ liệu phụ đề khớp giọng, nhép miệng ước tính theo chữ. Bảng thoại giới hạn 1.200 mốc mỗi lượt dựng.
- Mỗi góc toàn thân cần một layer riêng. Đầu có thể dùng hình thay thế. Đồng bộ màu dùng cùng mã màu gốc. Chuyển góc giữ các bộ phận khớp vai trò. Cần kiểm tra thủ công vị trí đạo cụ trên các bộ xương khác tỷ lệ.
- Biên đạo chiến đấu căn đầu mảnh đã chọn tại thời điểm va chạm, có tùy chọn kéo dài frame va chạm. Chuỗi lưu trên thiết bị gồm thứ tự đòn và phản ứng. Có thể sửa tư thế sau khi áp dụng.
- Dự án ở trong trình duyệt trên từng địa chỉ web. Dùng **Lưu ra ZIP** để sao lưu và chuyển giữa các địa chỉ. Nhập ZIP mở thành dự án riêng. Khi lưu lỗi, ở lại bài đang mở và xuất bản sao ZIP nếu thiết bị còn đủ bộ nhớ.
- Chạy thử phim 10 phút sau khi build bằng `CHROME=/usr/bin/chromium python3 tests/bench_studio.py`. Bài thử dùng 600 frame giữ hình, 320×180, 24 fps, chữ thay đổi mỗi giây, không âm thanh. Cần trình duyệt có WebCodecs H.264.
- Thêm `--720p` để thử lịch 8 cảnh dài 440 giây ở 1280×720, 24 fps với nhân vật mẫu, góc máy và hiệu ứng âm thanh.
