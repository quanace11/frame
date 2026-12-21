# K3 · Bài kiểm tra phim hoàn chỉnh 30 giây

Menu → Nhân vật → **Kiểm tra K3: phim 30 giây** (`k3test`, tìm bằng `/` cũng được) → `k3Dialog`.
Dựng trong một dự án MỚI (dự án đang mở không đổi), rồi tự đo và hiện bảng tiêu chí.

## Phim được dựng (`k3Build`, `src/js/puppet/k3-test.js`)

24 hình/giây · 720 hình · 30 giây · 3 cảnh (`K3_SCENES`).

| Cảnh | Nội dung | Camera |
| --- | --- | --- |
| 1 Gặp mặt | A quát, B đáp (2 câu thoại, mặt 😠), cả hai rút gậy (`k2DrawIn`) | 🎬 `drApply` `talk` (đối đáp) |
| 2 Giao đấu | 5 lượt `K2_BEATS` qua `fcApply` (khoá chân, tầm đánh, nhịp, phản ứng trúng đòn) | 🎯 `cfApply` đích `pair:A,B` (giữ cả 2 đầu trong khung) |
| 3 Kết | B sợ hãi (😮), A cười (😄), cất vũ khí | 🎬 `drApply` `push` (đẩy vào) |

- Người: 2 `KIT_FIGHTERS` như K2. Dùng chung `k2Cast` (tạo dự án, đặt người, đeo vũ khí, hook `face`) và `k2DrawIn` (rút vũ khí) của `k2-test.js`; `k2Build` cũng dùng 2 hàm này nên K2 không đổi.
- 😀 Biểu cảm: `k3Face` gắn mắt Kho hình (4 hình `K3_EYES`) + `swFill` bộ miệng, rồi 4 bộ `K3_FACES` (bình thường ⭐, tức, vui, ngạc nhiên). `setPut` đổi mặt theo câu thoại và lúc vào trận.
- 🗣 Thoại: 4 câu `K3_LINES`, mỗi câu 1 đoạn giọng `voiceAdd` gắn vai + miệng, rồi `rlRun` (🎭 Thoại theo vai) nhép miệng. Bong bóng `bubble` có đuôi bám miệng (`ta`). **Giọng là giọng tổng hợp giữ chỗ** (`k3Voice`: xung thanh môn qua 2 bộ cộng hưởng formant theo `dlVowel`), chỉ để thử nhép miệng; phim thật nên thu giọng rồi bấm 🎭 Thoại theo vai.
- 🎋 Bối cảnh: `bfInsert({n: 3})` rừng trúc nhiều lớp suốt phim.
- 🔊 Âm thanh: 🔊 Kho tiếng `kxSet` bật nền rừng + gió; tiếng va chạm từ `fcApply`.
- ⚔ Võ công: vệt gậy `wtSet` cho 2 vũ khí; dấu hiệu ứng Kho hình ⚔ (`k3Stamp`): `clash` ở mốc đỡ, `impact` ở mốc trúng, `aura` trước cú trúng cuối; rung màn hình.
- Mờ vào / mờ ra: `tr`/`tre` kiểu `dip` ở frame đầu/cuối.

## Tiêu chí tự đo (`k3Check`, `K3_CRIT`)

`k3Check()` = mọi tiêu chí K2 (`k2Check({out})`, trừ `du` vì phim dài hơn) + :

| Mã | Đạt khi |
| --- | --- |
| `bieucam` | mỗi người dùng ≥ 3 bộ mặt và ≥ 3 hình mắt |
| `thoai` | mỗi câu: ≥ 2 hình miệng, ≥ 3 lần đổi miệng, bong bóng hiện ≥ 95% thời gian câu, người không nói ngậm miệng |
| `camera` | cả 3 cảnh có key camera, có lúc zoom ≥ 3 |
| `amthanh` | 4 giọng, ≥ 5 tiếng động, 2 nền |
| `boicanh` | ≥ 5 layer rừng hiện ở mọi frame |
| `vocong` | 2 vệt vũ khí, có `impact` + `clash` + `aura`, có rung |
| `phim` | 720 hình, 30 giây, 3 cảnh, có `tr` và `tre` |

Kết quả lần chạy: đạt tất cả. Hình miệng mỗi câu 3/5/3/2, đổi miệng 14/16/13/9, bong bóng 100%; camera [5, 269, 1] key; 11 tiếng động; 7 layer rừng; điểm nắm 0,017, trượt chân 0,496, gối 0, xuyên người 0.

## Test

`tests/test_vl_k3.py` (cổng 9863): dựng phim, kiểm tra mọi tiêu chí đạt và dự án cũ còn nguyên, vẽ 8 thời điểm bằng `drawFrameBase` + `drawFrameFx` vào `tests/out/vl_k3.jpg`, mở/đóng `k3Dialog` bằng Esc.

## Còn lại

- [ ] Người dùng xem phim (▶ Phát) và duyệt; thay giọng giữ chỗ bằng giọng thu thật.
