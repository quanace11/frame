# D4 · Kiểm thử ghép cảnh đối luyện

**Phạm vi:** chỉ thêm kiểm thử và hướng dẫn; không sửa mã nguồn ứng dụng.

## Trạng thái tiền đề

Chạy trên bản tích hợp D1, D2 và D3. Thiếu một trong ba phần sẽ làm bài kiểm thử thất bại.

## Cách dựng cảnh

1. Tạo dự án 640 × 360. Dùng hai mẫu Võ sĩ áo đỏ và Võ sĩ áo xanh.
2. Chọn **Võ đài ngang 16:9** trong Kho hình; chèn rừng trúc xa, sàn có vạch và trúc tiền cảnh. Xếp rừng xa, sàn, hai võ sĩ rồi trúc tiền cảnh. Căn giữa lớp trúc để chừa khoảng trống cho cả hai người. Với dự án 9:16, thay bằng nhóm **Võ đài dọc 9:16**.
3. Đặt hai võ sĩ ở hai độ sâu, bật **Sân khấu** cho cả hai. Kiểm tra bàn chân trụ bám sàn khi tua.
4. Dựng đoạn 6 giây: võ sĩ đỏ thủ thế vững rồi đấm, võ sĩ xanh lùi né rồi bật nhảy với tùy chọn Tay kia. Chia đều 6.000 ms cho các frame, làm tròn theo mốc thời gian cộng dồn. Đặt camera toàn cảnh, tăng từ 1× lên 1,25× trong 2 giây. Từ giây thứ 3, thu về 1× trong 2 giây.
5. Thêm tiếng đòn vào frame thứ 4 và thứ 8 của động tác đấm. Lùi né và bật nhảy đã có tiếng lướt. Phát, tua ngược, kiểm tra tiếng không tràn ra ngoài cảnh.
6. Xuất ZIP, mở lại và so frame ID, thời lượng, sân khấu, camera và SFX.
7. Nếu trình duyệt hỗ trợ WebCodecs, xuất video và kiểm tra thời lượng gần 6 giây. Ở 24 fps, mục tiêu là 144 frame video; số frame timeline không nhất thiết bằng số frame video.

## Kiểm thử tự động

- `python3 tools/build.py --check`
- `node tools/lint/lint.mjs`
- `python3 tests/test_free_d4.py`
- `python3 tests/run_all.py`

Bài test tạo hai võ sĩ, dựng bốn chuyển động, bật sân khấu, đặt camera và SFX, xác nhận tổng thời lượng 6 giây, kiểm tra mixer âm thanh và vòng xuất/nhập ZIP. Nếu có bộ mã hóa tương thích, trình duyệt đọc thời lượng MP4 sau khi mở lại dự án. Khi có ffprobe, bài kiểm thử còn đếm 144 frame và kiểm tra luồng âm thanh nếu hỗ trợ mã hóa âm thanh.

## Chưa thể xác nhận

- Thao tác cảm ứng, nhiệt độ, hiệu năng phát và chất lượng hình trên iPad/Android cần kiểm tra trực tiếp trên thiết bị.
- Xem dòng SKIP trong log để biết phần xuất video hoặc kiểm tra luồng nào chưa chạy.
