# E9 · Phim thử 24 giây

Chạy `python3 tests/run_all.py -j 1 test_vl_e9` (cổng 9833, khoảng 8 phút cho cả hai tỉ lệ; `FS_E9_ONLY=16x9` hoặc `9x16` chạy một bản). Bài dựng phim 24 giây từ dự án trống bằng các hộp thoại của app, cho 16:9 (1280 × 720) và 9:16 (720 × 1280), mỗi bản **576 hình ở 24 fps**. Sau đó bài kiểm tra từng đoạn, xuất ZIP, mở lại, thay riêng 3 thứ và xuất MP4. Mọi tệp ra nằm ở `tests/out/vl-e9/` (không commit).

Tài nguyên đều do bài tự vẽ / tự tạo trong `tests/out/vl-e9/src/` (không có nhân vật, logo hay tác phẩm có bản quyền): Bạch = 12 lớp PNG (10 xương + 🧣 khăn + hồ lô), 4 ảnh biểu cảm mỗi vai, 3 câu thoại WAV tổng hợp, nhạc nền, tiếng gõ gỗ, ảnh lá.

## Kịch bản

| Giây | Diễn | Kiểm tra |
|---|---|---|
| 0–5 | Máy lia từ cận rừng trúc bên phải ra toàn cảnh. Lão (võ sĩ mẫu) nói, Bạch nói. Lão đổi Bình thản → Đắc ý giữa câu (1,25 s), Bạch Nghi ngờ. Hai người nhìn nhau. Nhạc nền tự hạ khi có lời. | Ai nói người đó mở miệng, người kia ngậm. Lão vẫn nói sau lúc đổi mặt. Hướng nhìn ngược nhau. 3 lớp độ sâu. Chân trụ đứng yên. Có bóng. |
| 5–10 | Lão rút gậy từ lưng ra tay phải, bước tới, 🥢 quét gậy, Bạch 🛡 đỡ. | Đúng 1 tiếng đỡ. Gậy trong tay phải. Tiếng + tia lửa ở điểm chạm nằm trên nửa ngoài cây gậy (lệch ≤ 3 px). Có vệt gậy. |
| 10–15 | Lão 🕊 nhảy qua đầu Bạch, đáp bên kia, cả hai tự quay lại nhìn nhau. Lão tung 🔮 chưởng lúc Bạch đang nhảy tránh, chưởng bay qua và đánh gãy trúc phía sau. | Hai người đổi bên, hướng nhìn đổi theo, Lão lật ít lần. Chưởng không chạm Bạch, kể cả thử lại với Bạch = Trúng. Đúng 1 cây gãy. Không có tiếng trúng người. Bạch rời sàn, bóng ở sàn lúc bay. |
| 15–20 | Bạch đáp có bụi. 13 lá rơi, chưởng cuốn lá. Khăn + hồ lô 🎐 trễ sau thân rồi về chỗ. | Bụi ở chân lúc đáp. Lá cùng seed thì cùng chỗ, chưởng làm lá dời. Khăn / hồ lô lệch rồi về 0. |
| 20–24 | Cận mặt Bạch sửng sốt, Lão nói câu chốt, máy về toàn cảnh. | Máy z 2,4 rồi về z 1. Lão nói, Bạch im. Trúc vẫn gãy ở cuối. Cả phim 1 cảnh. |

## Bước nào qua giao diện, bước nào bằng script

Mỗi bản có **30 bước qua giao diện** và **8 bước bằng script** (danh sách ở `steps` trong `tests/out/vl-e9/vl-e9.json`). Bước bằng script là bước chưa có nút gọn hoặc chỉ để đo:

- Đặt 2 người + 3 thân trúc lên sàn (trên máy tính bảng làm bằng ⬚ kéo trên khung).
- Cho gậy hiện ở mọi frame (như 📍 Hiện ở… → mọi frame).
- 2 key camera mở màn và 2 key cận mặt / toàn cảnh (tab 🎥 làm tay được).
- ＋ 1 giây ở Dòng layer (6 lần) và chia lại thời lượng cho đúng mốc 5 / 10 / 15 / 20 / 24 s (ô Thời lượng / 📋 Bảng thời gian làm tay được).
- Mở lại ZIP bằng `importZip`, gọi thẳng ⚡ Xuất nhanh để đo thời gian từng hình.

## Kết quả lần chạy cục bộ (Chromium, 2026-12-21)

| | 16:9 | 9:16 |
|---|---|---|
| App sẵn sàng | 276 ms | 358 ms |
| Hình đầu tiên | 21,3 ms | 21 ms |
| Mở lại ZIP | 2,87 s | 2,75 s |
| Xuất, bật hiệu ứng: tổng / p50 / p95 mỗi hình | 15,8 s / 8,6 ms / 10,7 ms | 16,6 s / 8,1 ms / 10,1 ms |
| Xuất, tắt hiệu ứng | 14,1 s / 5,5 ms / 8,5 ms | 14,9 s / 5,2 ms / 7,4 ms |
| ffprobe | 1280×720, 24/1, 24,000 s, 576 hình, có tiếng | 720×1280, 24/1, 24,000 s, 576 hình, có tiếng |
| Âm lượng 0,5 s đầu / cuối | −24,9 / −31,8 dB | −24,9 / −31,8 dB |
| Lúc có lời / lúc chỉ có nhạc | −21,1 / −31,8 dB | −21,1 / −31,8 dB |
| Yêu cầu tới dịch vụ AI | 0 | 0 |

- ZIP mở lại giữ nguyên id frame, thời lượng, camera, SFX, giọng, mảnh, bộ biểu cảm, bộ tiếng, hạt, chuyển động phụ.
- Sau khi mở lại, thay **riêng** từng thứ, mỗi lần kiểm tra hai thứ kia không đổi: biểu cảm lúc cận mặt Sửng sốt → Hoảng (chạm ở hàng 😀), tiếng đỡ thay bằng tệp gõ gỗ (🔊 Kho tiếng → 🛡 Đỡ → ＋), số lá 13 → 30.
- Ảnh trước / sau ở 5 mốc đối mặt · va chạm · nhảy · tiếp đất · cận mặt: `vl-e9-<tỉ lệ>-truoc-sau.png`. Ảnh 5 đoạn: `vl-e9-<tỉ lệ>-5-doan.png`, từng đoạn `-doanN.png`, giao diện `giao-dien-<tỉ lệ>.png`.

## Lỗi công cụ tìm thấy và đã sửa trong PR này

- **🗣 Nhép miệng ngậm cả câu.** Bước "gộp hình lẻ 1 frame" của `vlFrames` (voice-lip.js) sửa mảng tại chỗ và gộp cả hình mở nằm giữa 2 frame ngậm. Với lời nói nhanh (mở, ngậm, mở, ngậm theo từng tiếng), hình ngậm lan dần sang phải nên Lão ngậm miệng suốt 1,1 s đầu câu. Giờ chỉ gộp hình lẻ nằm giữa 2 hình **mở** giống nhau, đọc từ bản chép. Ảnh hưởng 🗣 Nhép miệng theo giọng và 🎭 Thoại theo vai.
- **👀 Đối mặt chọn nhầm cây trúc.** Hộp thoại mặc định chọn 2 layer ngoài cùng trái / phải, nên trong rừng trúc thì A là "Thân trúc 1". Giờ mặc định bỏ qua vật thể sân khấu, đạo cụ, hạt, nền tranh (`ob`, `prop`, `em`, `bp`) và chọn 2 người.

## Cần người dùng duyệt

Bài kiểm tra chỉ đo dữ liệu và hình học. Những việc dưới đây cần mắt và tai người xem MP4:

- **Hình:** lá ở lớp Gần to và mờ, có lúc che gần hết pha đánh ở đoạn 2 (16:9). Ở 9:16 lúc cận mặt, Lão bị cắt nửa ở mép phải. Đoạn 3 bản 16:9, máy chỉ thấy Bạch ở mốc nhảy. Hình nhân vật và lá là hình test tự vẽ, không phải mỹ thuật thật.
- **Tiếng:** giọng là âm tổng hợp, chỉ kiểm tra được to / nhỏ và chỗ có lời. Cần nghe tiếng đỡ, tiếng gió chưởng, tiếng gãy trúc có hợp không.
- **Nhịp phim:** mỗi đoạn đúng 5 giây là do bài chia lại thời lượng theo tỉ lệ. Cần xem pha quét gậy và cú nhảy có quá nhanh / quá chậm không.

## Còn thiếu

- ZIP rất nặng (16:9: 179 MB, trong đó 171 MB là ảnh gộp `frames/frame_N.png` của 201 frame, ~0,9 MB mỗi ảnh). Nên xem lại có cần ảnh gộp đủ cỡ cho mọi frame không.
- Chưa đo trên iPad. Mọi bước do Playwright bấm.
