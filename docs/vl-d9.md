# D9 · Bài ghép thử 15 giây

Chạy `python3 tests/run_all.py -j 1 test_vl_d9` (cổng 9832). Bài dựng một cảnh võ 15 giây từ dự án trống, chủ yếu bằng các hộp thoại của app, cho cả 16:9 (1280 × 720) và 9:16 (720 × 1280). Sau đó bài kiểm tra từng đoạn, xuất ZIP, mở lại, đổi riêng nhịp vung gậy và xuất MP4. Mọi tệp ra nằm ở `tests/out/vl-d9/`, thư mục này không được commit.

## Kịch bản

| Giây | Diễn | Kiểm tra |
|---|---|---|
| 0–3 | Máy lia từ cận trúc ra toàn cảnh. Lão (võ sĩ mẫu) nói, rồi Bạch (nhân vật nhập từ 10 lớp PNG tự vẽ) nói. Hai người nhìn nhau. Gậy đeo sau lưng Lão. | Miệng ai nói người đó mở, người kia ngậm. Hướng nhìn ngược nhau. Có 3 lớp độ sâu. Chân trụ không trượt. Có bóng dưới chân. Gậy ở lưng. |
| 3–6 | Rút gậy ra tay phải, vung chém, Bạch đỡ. | Có đúng 1 tiếng đỡ, kèm toạ độ tia lửa. Gậy trong tay phải lúc đỡ. Vệt gậy có ≥ 3 mẫu. |
| 6–9 | Bạch bật nhảy lùi rồi đáp. | Không có tiếng trúng. Bạch rời sàn ≥ 3 hình. Bóng nằm ở sàn khi đang bay. Có bụi lúc đáp. |
| 9–12 | Lão tung chưởng, Bạch né, chưởng bay tiếp làm gãy trúc phía sau. | Né xảy ra trước gãy. Chỉ 1 thân trúc gãy. Có lá rơi ở chỗ gãy. Không có tiếng trúng. |
| 12–15 | Thu thế, máy về toàn cảnh, Lão nói câu cuối. | Máy z = 1 ở cuối. Trúc vẫn gãy. Cả phim là 1 cảnh, nên hiệu ứng không sang cảnh khác. |

## Bước nào qua giao diện, bước nào bằng script

Mỗi lần chạy, bài ghi 44 bước qua giao diện và 16 bước bằng script, xem `steps` trong `tests/out/vl-d9/vl-d9.json`. Các bước bằng script là những bước chưa có nút gọn, hoặc là bước chỉ dùng để đo:

- Đặt 2 người và 3 thân trúc lên sàn. Trên máy tính bảng làm bằng ⬚ kéo trên khung.
- Cho gậy hiện ở mọi frame, giống 📍 Hiện ở… → mọi frame.
- Chia lại thời lượng để mỗi đoạn đúng 3 giây. Làm tay được bằng ô Thời lượng hoặc 📋 Bảng thời gian.
- Đặt 2 key camera (lia mở màn, về toàn cảnh). Làm tay được ở tab 🎥.
- ＋ 1 giây ở Dòng layer.
- Mở lại ZIP bằng `importZip`. Bộ chọn tệp của 📁 Dự án → Nhập ZIP không điều khiển được trong test.
- Gọi thẳng ⚡ Xuất nhanh, để chèn đồng hồ đo thời gian từng hình.
- Chọn layer cho 👄 Điền đủ bộ miệng.

## Kết quả lần chạy cục bộ (Chromium, 2026-12-20)

| | 16:9 | 9:16 |
|---|---|---|
| App sẵn sàng | 506 ms | 435 ms |
| Hình đầu tiên | 25,5 ms | 20,2 ms |
| Mở lại ZIP | 2,95 s | 2,39 s |
| Xuất, bật hiệu ứng: thời gian / p50 / p95 mỗi hình | 8,44 s / 5,5 ms / 8,4 ms | 9,33 s / 5,6 ms / 8,3 ms |
| Xuất, tắt hiệu ứng (`SX.on`, `MB.on` tắt) | 7,73 s / 3,3 ms / 5,1 ms | 8,06 s / 3,0 ms / 4,7 ms |
| ffprobe | 1280×720, 24/1, 15,000 s, 360 hình, có tiếng | 720×1280, 24/1, 15,000 s, 360 hình, có tiếng |
| Âm lượng 0,5 s đầu / cuối | −25,1 / −24,7 dB | −25,1 / −24,7 dB |
| Yêu cầu tới dịch vụ AI (không khoá / khoá giả) | 0 | 0 |

Khi thiếu ffmpeg hoặc ffprobe, bài in `UNVERIFIED` cho các dòng liên quan và không báo đạt.

- ZIP mở lại giữ nguyên id frame, thời lượng, camera, sân khấu, SFX, giọng, mảnh (chưởng, gãy, vệt) và người cầm gậy.
- Đổi nhịp vung gậy sau khi mở lại: frame trước lúc đỡ +125 ms, 5 frame cuối −25 ms mỗi frame. Tiếng đỡ, tia lửa, lúc gãy trúc và lá rơi đều dời đúng 125 ms, và phim vẫn dài 15 giây.
- JSON dự phòng (🎬 Cảnh cục bộ → Dán JSON) từ chối lệnh lạ `{"cmd": "eval", …}` và báo từng trường sai.
- Ảnh 5 đoạn: `vl-d9-<tỉ lệ>-5-doan.png` (giây 1,5 · 4,5 · 7,5 · 10,5 · 13,5) và ảnh giao diện `giao-dien-<tỉ lệ>.png`.

## Còn thiếu

- ~~Điểm đỡ chưa nằm ở mũi gậy.~~ Đã sửa: khi tay ra đòn cầm 🗡 đạo cụ (`tgh` / `p.tg`), 🥋 Đánh nhau lấy điểm chạm trên vũ khí (`fcWeapon`, `fcReachTip` trong fight-choreo.js): IK cả cánh tay cho mũi gậy (⚔ `p.wt.b`) tới chỗ đỡ; gậy dài mà hai người đứng quá gần thì lùi dần điểm chạm về phía tay (`FC_SHAFT` 100 → 55% chiều dài). Bài kiểm tra đòi điểm đỡ nằm trên nửa ngoài cây gậy, lệch ≤ 3 px (16:9: 55% chiều dài, 9:16: đúng mũi).
- Chưa thử với một phiên chat bên ngoài tự thao tác. Mọi bước đều do Playwright bấm.
- Thời gian đo trên máy CI hoặc máy chủ, chưa đo trên iPad.
