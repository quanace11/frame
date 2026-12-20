# D9 · Kiểm thử ghép phim 15 giây

- Bài kiểm thử yêu cầu các module D5–D8 đã merge. Nếu thiếu bất kỳ module nào, test ghi `BLOCKED` và dừng; không tự đổi sang đường dựng mẫu thay thế.
- Tạo hai võ sĩ mẫu và sân khấu, kiểm tra event schema D5, chỉnh khớp D6, điều khiển động tác D7 và camera/tiếng D8.
- Chuẩn hóa đầu ra 360 frame ở 24 fps, tổng thời lượng đúng 15.000 ms; dựng cảnh ngang 640×360, lưu ảnh bằng chứng.
- Kiểm tra mốc tiếng và rung camera cùng 200 ms, ZIP round-trip giữ nguyên ID frame, thời lượng, camera, SFX và bộ phận.
- Kiểm tra hình học camera cho cả 16:9 và 9:16; video 15 giây được xuất trước khi tạo fixture dọc.\n- Nếu WebCodecs có sẵn, xuất MP4 và kiểm tra thời lượng 15 giây; nếu không, báo **chưa xác minh video**, không đánh dấu đạt.
- Test: `python3 tests/test_vl_d9.py`. Nghiệm thu cuối còn cần chạy lại sau khi D5–D8 merge, kiểm tra 16:9 và 9:16, ffprobe số frame/audio, và thiết bị thật.
