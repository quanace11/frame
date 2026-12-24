# Khoảng chuyển giữa hai thế

Xem kỹ lúc nhân vật đi từ thế này sang thế kia, và chỉnh nhịp mà không làm lệch lúc chạm.

## Mở trên tablet
Menu → Nhân vật → **Khoảng chuyển giữa hai thế** (hoặc nút **Khoảng chuyển** cạnh 🥋 Bảng chọn thế ở tab Tạo dáng, hoặc 🔎 Tìm "khoảng chuyển").

## Xem
- **Bóng trước** (xanh) và **Bóng sau** (cam) là hình đầu và hình cuối của đoạn, bật tắt riêng. Bóng chỉ có trong bảng, không vào video.
- **Chạy lặp** ở 1× / 0,5× / 0,25×. ◀ ▶ đi từng frame, kéo trên thanh giờ để tua. **Cả khung** xem toàn cảnh.
- Đoạn chạy: cả lượt, Lấy đà → Chạm, Chạm → Thu thế, hoặc gõ số frame của hai hình bất kỳ.
- Bản xem chưa áp zoom của camera 2D và không phát tiếng.

## Ba mốc
Mỗi vai trong một lượt có **Lấy đà** (bắt đầu lấy đà), **Chạm**, **Thu thế** (đã về thế). Đoạn đánh dựng bằng 🦶 (đánh nhau có trọng lượng) tự có đủ mốc. Đoạn khác: tua tới đúng hình rồi bấm **Đặt ở frame N**.
- **Khoá** từng mốc: mốc khoá giữ nguyên giây trong phim khi đổi nhịp trong bảng này.
- **Độ dài**: Chạm đang khoá thì đổi thời gian lấy đà làm lấy đà bắt đầu sớm / muộn hơn. Chạm chưa khoá thì lúc chạm dời theo.
- **Hai khoá vướng nhau**: chưa đổi gì, bảng chỉ đúng hai mốc (tên, frame, giây) để chọn mở khoá mốc nào.
- Công cụ khác (⏱, 🥁, sửa thời lượng frame…) không biết khoá. Nếu chúng làm mốc lệch, bảng báo giờ đã khoá và giờ hiện tại, có nút đưa về.

Chỉ **thời lượng frame** đổi. Dáng, góc khớp, chiều dài xương, số thế gốc không bị đụng tới. Mỗi thao tác là một bước hoàn tác. Tiếng động, zoom camera, hiệu ứng gắn trong đoạn đi theo hình của nó; nhạc và giọng đọc giữ nguyên.

## Dữ liệu (dùng chung với bảng ghép hai vai)
`f.nh = [{id, c, k, b, a?, lk?}]` ở frame của mốc, xem đầu tệp `src/js/timeline/milestones.js`.
- `nhList(c?)`, `nhBeats(c?)` đọc. Mốc của đoạn 3D đọc thẳng từ `key.ph` / `key.ev`, chỉ ghi khi khoá, dời, đổi nhãn.
- `nhPlan([{id, t}], {free})` chỉ tính, được hết hoặc trả `{ok: false, clash: [mốc, mốc], why}`. `nhApply(plan, {unlock})` ghi trong 1 bước.

## Chưa có
- Mốc của trận V3 nhập từ tệp (`S.tk`) chưa nối vào đây.
- Đoạn dựng bằng 🥋 2D không lưu pha nên phải tự đặt mốc.

Kiểm tra: `tests/test_khoang_chuyen.py`.
