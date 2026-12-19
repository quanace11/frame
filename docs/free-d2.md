# D2 · Võ đài

**Phạm vi:** `src/js/assets/asset-lib.js` bổ sung hình vẽ Canvas gốc cho Kho hình. Không dùng ảnh ngoài, thư viện ngoài hoặc thay phép chiếu sân khấu.

## Tài nguyên trong Kho → Hình

Hai nhóm khung hình, mỗi nhóm gồm ba layer độc lập:

- **Ngang 16:9:** sàn võ đài có vạch, rừng trúc xa, trúc tiền cảnh trong suốt.
- **Dọc 9:16:** cùng ba loại tài nguyên được bố cục lại theo khung dọc.

Sàn có mặt sàn màu gỗ, đường biên, đường giữa và vòng trung tâm theo phối cảnh. Rừng trúc xa dùng nét mờ và dải sương; trúc tiền cảnh chỉ vẽ thân/lá ở hai mép để chừa vùng giữa cho diễn viên. Rừng và trúc tiền cảnh giữ nền alpha trong suốt.

## Cách thử

1. Mở bảng bên **Kho → Hình** hoặc **Menu → Chèn → Kho hình**.
2. Tìm `Võ đài`, chọn nhóm **Ngang 16:9** hoặc **Dọc 9:16**.
3. Chèn riêng từng layer: **Sàn võ đài có vạch**, **Rừng trúc xa**, **Trúc tiền cảnh trong suốt**.
4. Trong tab **Layer**, xếp rừng xa ở dưới, sàn ở giữa, võ sĩ ở trên, trúc tiền cảnh ở trên cùng. Dùng tay nắm phóng lớp sàn/rừng phủ kín khung và căn theo tỷ lệ dự án.
5. Hoàn tác ngay sau mỗi lần chèn để xác nhận từng layer là một thao tác riêng; làm lại để phục hồi.
6. Xuất ZIP, mở ZIP vừa xuất và kiểm tra đủ layer, vị trí, độ trong suốt và thứ tự.

## Kiểm thử

- `python3 tools/build.py --check`
- `node tools/lint/lint.mjs`
- `python3 tests/test_free_d2.py`
- `python3 tests/run_all.py`

Bài test D2 kiểm tra đăng ký trong Kho hình, đủ sáu bản vẽ, tỷ lệ 16:9/9:16, nội dung alpha và đường chèn layer hiện có. Kiểm tra hoàn tác từng lần chèn, bố trí layer và ZIP vẫn cần xác nhận bằng giao diện thực tế.
