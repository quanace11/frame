# K2 · 🧪 Bài kiểm tra gậy đấu kiếm (15 giây)

Menu → Nhân vật → 🧪 Kiểm tra K2: gậy đấu kiếm (hoặc 🔎 "kiểm tra k2") → 🧪 Dựng và kiểm tra.
`k2Build()` (`src/js/puppet/k2-test.js`) dựng cảnh trong **một dự án mới** (dự án đang mở không đổi): 1280×720, 24 hình/giây,
360 hình = 15,00 giây, 2 võ sĩ ⚽ mẫu (Lão ăn mày đỏ cầm gậy, Kiếm khách xanh cầm kiếm), cùng mặt sàn, người cao ≤ 62% khung.

Diễn biến (mọi bước đi qua đúng công cụ người dùng có):
1. Vào thế, vũ khí 🎒 đeo lưng (`kcBack`).
2. ✋ Rút vũ khí: A rút gậy tay phải, B rút kiếm tay trái (`kcPass 'draw'`).
3. Thế thủ có vũ khí, rồi 5 lượt 🥋 `fcApply` (Căn điểm chạm, 🥁 Nhịp, 💢 Phản ứng) theo `K2_BEATS`:
   A quét gậy → B né · B chém kiếm (mạnh) → A chặn bằng gậy · A đâm gậy → B chặn bằng kiếm · B phản công đâm → A né ·
   A quét gậy (mạnh) vào ngực → B bật lùi.
4. Giữ thế, rồi ✋ thu thế: cả hai cất vũ khí về lưng (`kcPass 'stow'`).

`k2Check()` = các tiêu chí K1 (`k1Check({ids, out})`, bỏ "nền sạch" vì có vũ khí) + tiêu chí vũ khí:
| Tiêu chí | Cách đo |
| --- | --- |
| Có lực | ≥ 3 mốc trúng / đỡ, sức ≥ 0,5, không đòn hụt |
| Rút vũ khí | thứ tự người cầm của mỗi vũ khí: lưng → tay → lưng |
| Điểm nắm | bàn tay nằm trên thân vũ khí ≤ `K2_GRIP` (5% chiều cao) ở mọi hình (trừ `KC.m` hình đang trôi về chỗ cầm); đeo lưng lệch ≤ 25% |
| Quỹ đạo vũ khí | mũi vũ khí dời ≤ `K2_TIP` (60% chiều cao) mỗi hình, ≤ `K2_TIP_SLOW` (25%) mỗi mẫu xem chậm 0,25× |
| Vũ khí chạm vũ khí | ≥ 2 lần chặn bằng vũ khí, 2 đoạn thân vũ khí cách nhau ≤ `K2_TOUCH` (4%) ở điểm chạm; đòn trúng thì vũ khí chạm người |
| Đủ thời lượng | 360 hình, 15 giây |

Sửa chung (dùng cho mọi trận, không riêng K2):
- **Đỡ bằng vũ khí** (`fcPoints` → `wdArm`/`wdGrip`): người đỡ cầm vũ khí thì đưa mũi / thân vũ khí ra đón chỗ đòn (`fcReachTip`).
- **Người cầm vũ khí đứng xa hơn** (`fcNeed(…, ext)`): tầm đánh cộng 85% chiều dài vũ khí nên không bước lút vào người kia.
- **Quỹ đạo vũ khí liền mạch** (`fcWeaponSmooth`): khớp xoay > `FC_WJUMP` 45° hoặc mũi vũ khí nhảy > `FC_WTIP` 40% chiều cao giữa 2
  hình thì chèn hình giữa (tối đa 5), nội suy đường ngắn.
- 🥁 **Nhịp có vũ khí** (`frDegN`, `FR_DEG` 40°): pha chuẩn bị / thu thế đủ dài để vũ khí không quay quá 40° mỗi hình.
- ✋ **Nắm đúng thân vũ khí** (`kcShaft` = chỗ cầm, mũi, chuôi; `kcShaftNear`): rút vũ khí thì tay nắm điểm gần nhất trên thân,
  rồi trượt dọc thân về chỗ cầm chuẩn (`kcRelSlide`), không xoay quanh gốc toạ độ.
- 🌊 **Phát mượt khi đổi chỗ cầm** (`ppPoseAt`): 2 hình cùng người cầm mà khác `tgh.rel` thì nội suy `rel` (`kcRelLerp`).

Test: `tests/test_vl_k2.py` (đạt mọi tiêu chí tự đo, dự án ban đầu còn nguyên, hộp thoại mở được).
Ô "người dùng xem và duyệt" không tự đo được: bấm ▶ Phát / tua chậm sau khi dựng.
