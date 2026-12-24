# 📦 Tệp thử tương thích

Tệp nhỏ (~0,9 MB) để kiểm tra: mở khi offline, lưu bản khác, xuất ZIP, nhập lại mà không mất gì. Nhân vật là hình thử vẽ bằng code, **không phải** tranh Tiểu Bạch; 3 thế là dữ liệu mẫu, chưa phải thế kiếm V3.

## Trong tệp
`tests/assets/tuong_thich_v1.zip` (960×540, 8 hình, 1,2 giây):
- 2 vai: Vai xanh, Vai đỏ (quay mặt vào nhau).
- 3 thế: Thủ, Đâm, Đỡ, có trong danh sách tư thế của dự án.
- 2 kiểu tay: tay kiếm "Nắm", tay phụ "Kiếm chỉ", chọn sẵn cho từng hình (`f.ps`).
- 2 thanh kiếm: kiếm xanh gắn vào tay cho cả phim (`p.tg`), kiếm đỏ gắn theo từng hình (`tgh`).
- 1 tiếng kim loại ở giây 0,34, hình đầu tiên hai lưỡi kiếm cắt nhau.
- Khoá: layer Vai đỏ và Kiếm đỏ, giới hạn góc khuỷu + gối Vai xanh, chân trụ Vai đỏ được ghim.

## Thử trên tablet
1. Mở Frame một lần khi có mạng, rồi bật chế độ máy bay và mở lại app.
2. Menu → Tệp → Mở từ ZIP, chọn tệp thử.
3. 📁 Dự án → Nhân bản, mở bản sao, Menu → Xuất ZIP, rồi mở lại ZIP vừa xuất.
4. So với danh sách ở trên. Ảnh từng hình lúc xuất nằm trong thư mục `frames/` của ZIP.

## Kiểm tra tự động: `tests/test_tuong_thich.py`
- Tắt hẳn máy chủ rồi mở app từ bộ nhớ đệm; làm trọn vòng ở trên với tệp vừa dựng và với **mọi** `tuong_thich_v*.zip`; so từng pixel, số lớp, mốc âm thanh, tay, khoá.
- Bỏ từng trường mới, rồi bỏ hết, cả trong ZIP lẫn bản ghi trên máy: vẫn mở được. Trường lạ của bản mới hơn cũng không làm hỏng.
- Mọi trường app lưu phải có trong ZIP và được đọc lại. Thêm trường mới mà quên một chỗ thì test báo đúng tên trường và chỗ thiếu.

## Khi có dữ liệu mới (thế V3, kho tay, mốc kiếm…)
1. Thêm dữ liệu đó vào `TT.build()` và `TT.snap()` trong `tests/assets/tuong_thich.js`.
2. `TT_WRITE=$PWD/tests/assets/tuong_thich_v2.zip python3 tests/test_tuong_thich.py` ghi tệp mới + danh sách đối chiếu `.json`.
3. **Không ghi đè tệp cũ**: `v1` chính là "dự án cũ chưa có trường mới".
