# Tầng 13 · Bản phát triển trên 816c2d8

## Dùng thử

Mở index.html trong bản dựng, hoặc chạy python tools/build.py --check rồi python -m http.server 8000 -d dist và truy cập http://localhost:8000. Chọn Nhân vật → Tầng 13 · Đi, dừng và ngoái lại. Cũng có thể mở từ Thư viện chuyển động. Để tiếp tục dựng bản đã bàn giao, dùng Tệp → Mở từ ZIP và chọn Tang-13.zip. Giữ tốc độ xuất 24 fps, 1280 × 720. Số hình trong mã tính từ 0, trên giao diện từ 1.

- **Tạo dự án mẫu** lưu dự án hiện tại trước khi dựng 480 hình. Chọn hướng và bám máy nếu cần. Bản phim bàn giao dùng hướng phải và cắt cảnh. Bản kiểm tra dùng chính tư thế của các hình trong dự án, bỏ ẩn người thứ hai, bỏ nền, camera, chữ và âm thanh. Bản chậm giữ mỗi hình trong 4 khung xuất.
- **Chèn vào vai đang chọn** thêm 336 hình sau hình hiện tại. Cần rig có thân, hai cặp đùi và ống chân, hai cặp bắp tay và cẳng tay. Dành khoảng trống theo hướng đi. Dùng hoàn tác để bỏ cả đoạn. Góc ngoái tùy chỉnh có thể đặt tên hình thay đầu là “Ngoái lại”. Thiếu góc thì tùy chọn cắt cận được bật mặc định. Rig ngoài cần chuẩn bị hình thay tương ứng để có nét mặt và tay giống mẫu.
- **Khoảng chuyển** sửa thời gian lấy đà, chạm và thu thế. **Đo chân** cộng chiều dài đường đi của đầu mút đế trong từng pha đặt phẳng ở tọa độ cảnh. Khi không có mảnh đế, dùng đầu mút ống chân. Tách pha nhấc gót và vung chân. Chỉ đoạn có dữ liệu elFeet mới đo được.
- **Bộ đàm** chọn tay, vị trí X/Y, góc và lớp ngón theo góc nhìn. Máy có lớp riêng, gắn theo tay từ hình đang chọn. Bấm **Tách bộ đàm** ở hình muốn buông, máy giữ nguyên vị trí và góc trong cảnh, ngón tay trở về với bàn tay. Kéo lớp máy tới chỗ đặt hoặc tạo key cho chuyển động rơi. Chọn lại nhân vật và bấm **Bộ đàm** để cầm lại. Tách hoặc gắn đều hoàn tác được.
- **Đặt mốc** chọn hình trên timeline trước khi mở, chọn vai, cỡ, tiếng và bộ nét mặt đã lưu. Xem trước nền và nhân vật. Áp dụng một mốc mỗi lượt. Camera cũ được bảo vệ. Chọn lại mốc đã khóa để mở khóa. Chọn phản ứng và hình cuối để giữ nét thủ công qua lời thoại. Khi chỉnh lại thời lượng, dùng hoàn tác trước nếu cần khôi phục nét đã ghi trên đoạn cũ.
- **Thoại + diễn xuất** chọn giọng kể, bộ đàm ngoài hình hoặc người nói, rồi chọn vai phản ứng. Với lời kể và bộ đàm, lệnh không sinh key miệng. Các key miệng đã dựng trước đó vẫn được giữ. Muốn đổi nét tự động, bật lựa chọn tương ứng. Sáu nét mẫu được lưu trong bộ nhân vật. Mặt hài vẫn dùng công cụ riêng.
- **Âm thanh** gồm một giọng tổng hợp và năm clip bước. Ba clip đầu chỉ phát khi còn dấu chuyển từ vung sang đặt và chân có di chuyển. Hai clip ngoài hình không phụ thuộc chân. Dời thời gian bằng Khoảng chuyển để giữ đồng bộ. Giọng tổng hợp có một số âm chưa rõ, lời được ghi trên phụ đề theo câu.

## Kiểm tra

Chạy python tests/test_tang_13.py sau build, có thể đặt CHROME tới tệp Chromium. Kiểm tra cả hai hướng, bám và không bám, 4 mẫu tư thế mỗi hình để phát hiện đảo gối và lệch khớp cổ. Đo tổng trượt trên 24 hình/giây trước camera. Kiểm tra mốc, âm, khóa, hoàn tác, lưu và mở lại, sửa điểm nắm và chèn vào rig kitAdd. Kiểm tra khớp không thay thế duyệt hình vẽ, nhất là cổ và vai của nhân vật tự nhập.

Các tệp tang-13 dùng hình vẽ của rig mẫu Frame và hình thay vẽ bằng mã. Không sử dụng khung hình hoặc âm thanh từ hai đoạn tham khảo. Chưa xuất bản lên GitHub Pages.


## Kiểm tra mở rộng

Tệp Tang-13-du-an.zip chứa lớp gốc, bộ hình, camera, khớp, mốc và âm thanh. Bản gọn bỏ các PNG xem trước đã ghép sẵn để tránh lặp nền 480 lần. Mở bằng Tệp → Mở từ ZIP. Các bản MP4 được mã hóa bằng FFmpeg từ khung hình của Frame và bản trộn tiếng của ứng dụng.

Bài thử tests/test_tang_13.py kiểm tra tách máy không nhảy, giữ yên khi tay di chuyển, hoàn tác, cùng mười lượt đi trên năm bộ mảnh R25 đóng gói và nhập lại qua định dạng fschar. Các mẫu gồm 0°, 45°, 90°, 135° và 180°, tỉ lệ khác nhau, góc 135° thiếu bàn tay phải. Đây là mẫu dựng sẵn trong kho kiểm thử. Vẫn cần kiểm tra hình thay và tên khớp với từng bộ tranh mới.

## Dựng Trạm cuối với hai vai tự chọn

1. Thêm hai tệp .fschar.png vào cùng dự án dưới dạng nhân vật còn xương. Có thể dùng hai nhân vật đã có trong dự án. Cần đủ đầu, thân, tay, chân và bàn tay phải có điểm mút.
2. Mở Nhân vật → Tầng 13, bật **Dùng hai vai từ dự án hiện tại**. Chọn An làm người trực, Lão Định đứng sau hoặc chọn hai vai khác nhau. Bấm **Tạo dự án mẫu**. Frame chép bộ mảnh của góc nhìn đã chọn sang dự án 20 giây mới và giữ dự án cũ. Các liên kết đạo cụ cũ được bỏ để gắn bộ đàm riêng.
3. Nếu có các hình thay trên mảnh đầu, đặt tên **Chớp mắt**, **Liếc trái**, **Ngoái lại**. Trong bài mẫu, mắt chuyển trước khi vai và đầu chuyển. Ở hình 276 (chỉ số 275) máy cắt cận cùng lúc thay góc đầu. Bản vẽ dùng các hình rời, không nội suy góc nhìn 3D. Đích cầm được ước tính theo kích thước hình đầu, cần chỉnh lại điểm nắm nếu tóc hoặc mũ chiếm nhiều diện tích.
4. **ZIP gọn** trong hộp Tầng 13 lưu dữ liệu chỉnh sửa và âm thanh, bỏ ảnh PNG xem trước từng hình. Mở lại bằng Tệp → Mở từ ZIP. Chức năng xuất ZIP thông thường vẫn kèm ảnh xem trước.

Bài thử tự động kiểm tra thứ tự hai cổ chân khi dừng trên rig có hai hông cách nhau, độ lệch điểm cầm ở các mốc giữ, cắt cận lúc ngoái và từ chối chọn trùng hai vai trước khi tạo dự án. Kiểm tra khoảng cách dùng điểm miệng ước tính, không đo trực tiếp đường viền môi trong ảnh.
