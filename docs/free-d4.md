# D4 · Kiểm thử ghép cảnh đối luyện

**Phạm vi:** chỉ thêm kiểm thử và hướng dẫn; không sửa mã nguồn ứng dụng.

## Trạng thái tiền đề

D4 cần D1 (võ sĩ), D2 (võ đài) và D3 (võ công) đã merge để nghiệm thu trọn vẹn. Tại thời điểm tạo PR này, các PR D1–D3 vẫn đang mở, chưa có commit nào trong `main`. Vì vậy bài test có kiểm tra tính năng và tự dùng các chuyển động/nhân vật tương đương đang có trên `main`; khi các PR tiền đề được merge, bài test tự chuyển sang dùng tài nguyên võ đài và ba chiêu D3. Đây là kiểm thử ghép tạm, chưa phải xác nhận nghiệm thu cuối cùng của D1–D3.

## Cách dựng cảnh

1. Tạo dự án 16:9, thêm hai nhân vật ghép có đủ vai trò xương.
2. Chọn **Võ đài ngang 16:9** trong Kho hình; chèn rừng trúc xa, sàn có vạch và trúc tiền cảnh. Xếp thứ tự từ xa tới gần. Với dự án 9:16, thay bằng nhóm **Võ đài dọc 9:16**.
3. Đặt hai võ sĩ ở hai độ sâu, bật **Sân khấu** cho cả hai. Kiểm tra bàn chân trụ bám sàn khi tua.
4. Dựng đoạn 6 giây: thủ thế, lùi né, bật nhảy/tiếp đất. Đặt camera toàn cảnh, đẩy vào rồi trở lại khung rộng.
5. Thêm tiếng đòn và tiếng lướt tại các frame tương ứng. Phát, tua ngược, kiểm tra tiếng không tràn ra ngoài cảnh.
6. Xuất ZIP, mở lại và so frame ID, thời lượng, sân khấu, camera và SFX.
7. Nếu trình duyệt hỗ trợ WebCodecs, xuất video và kiểm tra thời lượng gần 6 giây. Ở 24 fps, mục tiêu là 144 frame video; số frame timeline không nhất thiết bằng số frame video.

## Kiểm thử tự động

- `python3 tools/build.py --check`
- `node tools/lint/lint.mjs`
- `python3 tests/test_free_d4.py`
- `python3 tests/run_all.py`

Bài test tạo hai võ sĩ, dựng ba chuyển động, bật sân khấu, đặt camera và SFX, xác nhận tổng thời lượng 6 giây, kiểm tra mixer âm thanh và vòng xuất/nhập ZIP. Khi WebCodecs và ffprobe có mặt, test còn kiểm tra thời lượng file video thực tế.

## Chưa thể xác nhận

- D1–D3 chưa merge tại thời điểm mở PR này; cần chạy lại sau khi các PR đó được nhập vào `main`.
- Thao tác cảm ứng, nhiệt độ, hiệu năng phát và chất lượng hình trên iPad/Android cần kiểm tra trực tiếp trên thiết bị.
- Nếu CI không có WebCodecs hoặc ffprobe, phần xuất video sẽ được ghi rõ là bỏ qua, không được xem là đã nghiệm thu.
