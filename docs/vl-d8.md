# D8 · Camera và âm thanh

- Nút **Camera + tiếng** nằm trong nhóm **Thêm…**.
- Cỡ cảnh dùng lại các mẫu của Đạo diễn: mở màn, hé lộ, đẩy vào mặt, đối đáp và một phần ba. Các mẫu tự tính theo khung hình hiện tại, nên dùng được cả ngang/dọc.
- Va chạm tạo tiếng động trong `S.audio.sfx` và key camera rung trong cùng một bước `ppSnapStep`. Cùng `dt`/`d` mili giây quy đổi từ đầu frame; offset có thể vượt qua ranh giới frame (tối đa 30 giây), nên giữ được mốc 200 ms ở 24 fps.
- Dời mốc bằng `FrameFightDirector.moveImpact(eventId, offsetMs)` sẽ dời tiếng và thời điểm rung cùng nhau.
- Test riêng: `python3 tests/test_vl_d8.py`. Cần thêm test xuất video và kiểm tra lệch tiếng-hình bằng phép đo file thực tế; chưa tuyên bố đạt toàn bộ D8.
