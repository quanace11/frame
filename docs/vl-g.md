# Frame VL giai đoạn 2 · Nhóm G (chất lượng diễn hoạ)

Đối chiếu với `main` trước khi làm (theo luật của `giai-doan-2-vo-thuat.md`). G2 Nội suy thông minh: #312 chỉ chặn số hỏng của chuyển động phụ; phần nội suy thật làm ở mục G2 dưới đây.

| Mục | Đã có | Còn thiếu (làm ở đây) |
| --- | --- | --- |
| G1 Tạo dáng chuyên sâu | 8 tư thế tay/chân (`BUILTIN_POSES`), 💾 Lưu tư thế theo id mảnh trong dự án (`S.poses`), Lật cả người, ⭐ Chuyển động của tôi (nhiều frame), 🎬 Thư viện chuyển động có hình que. | 15 tư thế võ thuật / đời thường, lưu tư thế dùng cho nhân vật khác và dự án khác, chỉ thân trên / thân dưới, giữ khớp đã khoá, lật, ảnh xem trước trên chính nhân vật. |
| G3 Quỹ đạo chuyển động | 〰 Đường đi (`lip.mv`) chỉ cho cả nhân vật, ⚔ Vệt gậy (A5) chỉ là hiệu ứng trong video, 🧅 Onion vẽ cả hình. | Đường của bàn tay, bàn chân, đầu và vũ khí qua các frame, chấm mỗi frame, màu nhanh/chậm, kéo chấm để sửa dáng (IK), không vào video. |
| G4 Ghép và chuyển tiếp động tác | Mỗi cử chỉ / chiêu (🎬, 📜) dựng riêng từ frame đang xem; nhiều chiêu thì bấm từng cái, phần lớn tự về dáng đầu (`back`), không có chỗ chỉnh thời gian chuyển tiếp hay thay 1 chiêu giữa chừng. | Một danh sách động tác dựng liền từ dáng cuối của nhau, ⇢ chuyển tiếp + ⏸ giữ từng động tác, 🦶 chân trụ, giữ hướng / chỗ đứng / đạo cụ, sửa hoặc thay 1 động tác chỉ dựng lại frame của chuỗi. |

## G1 · 🧘 Thư viện tư thế

Mở bằng nút 🧘 Thư viện tư thế (bảng Ghép → tab Tạo dáng, cạnh Tư thế: Áp / Lưu), Menu → Nhân vật → Thư viện tư thế, hoặc 🔎 "tư thế". Code: `src/js/puppet/pose-lib.js`.

- **15 tư thế có sẵn**: đứng bình thường, khoanh tay, đứng tấn, thủ thế, chuẩn bị rút kiếm, cầm gậy một tay, cầm gậy hai tay, ngồi thiền, cúi chào, quỳ, ngã, nằm, chuẩn bị bật nhảy, lơ lửng trên không, tiếp đất. Tư thế ghi theo **vai trò** (góc tay chân trên màn hình + nghiêng đầu / thân + ép ngắn) nên dùng được cho mọi nhân vật đã có vai trò, không phải chỉnh lại xương.
- **Ảnh xem trước**: mỗi thẻ là chính nhân vật đang chọn ở tư thế đó.
- **Áp**: chạm thẻ = áp cho frame này (hoặc các frame ☑), 1 bước hoàn tác, layer thành keyframe ở đó. Luôn tuyệt đối: áp 2 lần không đổi; điểm thấp nhất của nhân vật giữ trên mặt đất cũ (Lơ lửng = cao hơn 22% chiều cao).
- **Áp cho**: 🧍 Cả người / 🙆 Thân trên (chân giữ nguyên góc trên màn hình kể cả khi thân nghiêng) / 🦵 Thân dưới (chân + độ cao hông, tay giữ nguyên).
- **↔ Lật trái/phải** (tay trái làm việc của tay phải). **🔒 Giữ**: đầu, thân, từng tay, từng chân đứng đúng như cũ. Bàn tay / bàn chân có 📌 ghim đứng yên (IK; chân thẳng thì hông hạ vừa đủ).
- **⭐ Tư thế của tôi**: ＋ Lưu tư thế này = lấy dáng nhân vật đang chọn ở frame này theo vai trò, lưu theo máy (localStorage `fs-poselib`), dùng cho nhân vật khác, dự án khác; 🗑 xoá. Lựa chọn Áp cho / Lật / Giữ nhớ ở `fs-pbopt`.
- Xây bằng cùng code với cử chỉ (`ppGesture` raw), nên ép ngắn ống chân khi quỳ, thân hạ theo, chân giữ góc khi thân nghiêng y như 🙏 Quỳ gối.
- Test `tests/test_vl_g1.py` (cổng 9839): 15 tư thế; đúng góc; chân trên đất ≤ 1 px; không cộng dồn; nằm ngang; lơ lửng; lật; thân trên / thân dưới; 🔒; 📌 bàn chân ≤ 1,5 px; ⭐ từ nhân vật A sang B cùng góc; frame ☑ 1 bước; hộp 16 thẻ có ảnh; chạm thẻ = áp; xoá.

## G2 · 🪄 Nội suy thông minh

Nút **🪄 Nội suy** trên Dòng layer (cạnh ⏱ Thời gian), Menu → Nhân vật → Nội suy thông minh, 🔎 "nội suy". Code: `src/js/puppet/smart-tween.js`.

- Làm trên đoạn giữa 2 keyframe ◆ của layer đang chọn (đoạn chứa frame đang xem), hoặc mọi đoạn bắt đầu trong các frame ☑.
- Mỗi mảnh có đường tiến độ riêng thay vì 1 ease cho cả người:
  - 🔙 **Lấy đà**: 30% thời gian đầu mảnh đi ngược lại một phần chuyển động của chính nó (thu tay về trước khi đấm, ngả người trước khi lao).
  - 🎯 **Vượt đà**: tới 80% thời gian thì vượt quá dáng cuối rồi về đúng dáng cuối, vận tốc về 0 ở keyframe nên không giật.
  - 🌀 **Lệch nhịp**: mảnh bắt đầu trễ theo tầng trong chuỗi xương (hông → thân → vai, đầu → cẳng tay, ống chân), hoặc ngược lại "Tay → thân"; mọi mảnh vẫn tới dáng cuối cùng lúc.
  - Tốc độ (Mượt / Nhanh dần / Chậm dần / Đều), ⏸ giữ dáng đầu 0–3 hình, 📏 số hình giữa ít nhất (thiếu thì thêm frame trước keyframe cuối).
  - 5 kiểu mẫu: 🥊 Ra đòn · 🙋 Tự nhiên · 🪨 Nặng · 🪶 Nhẹ nhàng · 🤖 Đều. Đồ thị trong hộp thoại vẽ đường tiến độ của thân / vai / cẳng tay.
- Góc luôn đi đường ngắn (170° → −170° qua 180°, không quay cả vòng); khớp có 📐 giới hạn thì lấy đà / vượt đà bị kẹp trong giới hạn. Vị trí gốc (dx/dy) chỉ theo tốc độ chính, không giật lùi. 🦶 Giữ chân trụ khi bàn chân thấp ở cùng chỗ trên 2 keyframe.
- Các hình giữa được ghi thành keyframe ◆ (ease Đều) nên sửa tay từng hình được, kéo 〰 Quỹ đạo (G3) để chỉnh đường bàn tay / bàn chân. Dấu `nib` ở mảnh gốc hình giữa, `ni = {o, e}` ở keyframe đầu (tuỳ chọn + ease cũ), đều trong tư thế nên hoàn tác / lưu / ZIP tự mang. Chạy lại trên cùng đoạn = bỏ hình giữa cũ trước (không cộng dồn); ↺ Bỏ nội suy = về tự chuyển thường với ease cũ. Mỗi lệnh 1 bước hoàn tác.
- Test `tests/test_vl_g2.py`: lấy đà, vượt đà, thân đi trước cẳng tay, không giật ở keyframe cuối, xem chậm 0,25× khớp liền, chạy lại không cộng dồn, sửa tay giữ nguyên, ↺ Bỏ + hoàn tác, góc ngắn nhất, giới hạn góc, thêm hình giữa, lưu / mở lại, hộp thoại.

## G4 · 🔗 Chuỗi động tác

Nút **🔗 Chuỗi…** (hàng Cử chỉ, tab Tạo frame), Menu → Nhân vật, 🔎 "chuỗi" — `src/js/puppet/move-chain.js`.

- Danh sách động tác cho 1 nhân vật: mọi cử chỉ / chiêu có sẵn (`GESTURES`, gồm các chiêu võ của 🎬 Thư viện) và mọi tư thế 🧘 (G1). 📜 Mẫu chuỗi võ = Thế thủ → Bật nhảy → Phi cước → Đáp đất → Chém xoay → Rút kiếm → Chém → Thu thế (Đứng).
- Mỗi động tác bắt đầu từ dáng cuối của động tác trước: cử chỉ chạy bằng `ppGesture(raw)` từ dáng đó, bỏ các bước `back` ở cuối (không tự về đứng thẳng); tư thế thì `pbPoseOn` rồi chuyển tới bằng smoothstep.
- ⇢ Chuyển tiếp = số frame của bước đầu (từ dáng trước sang động tác này), ⏸ Giữ = số frame giữ dáng cuối, ↔ = làm bằng tay / chân bên kia (tính theo hướng nhân vật đang quay), Tốc độ = thời lượng mỗi frame.
- Chỗ đứng, hướng (lật), đạo cụ đang cầm và các nhân vật khác lấy từ frame chuỗi bắt đầu sau (`frameCopyOf`), nên không có chỗ nhảy giữa 2 động tác.
- 🦶 Giữ chân trụ: bàn chân thấp hơn ở cuối động tác trước đứng yên (dời gốc bù) chừng nào nó còn trên đất; nhấc lên quá 8% chiều cao (nhảy, đá bằng chân đó) thì thả, chạm đất lại thì ghim ở chỗ mới. Động tác có dời thân (`dx`) không ghim.
- Frame của chuỗi có `f.cn = {id, k}`, frame đầu thêm `d` = bản sao định nghĩa (H_FKEYS, lưu dự án + ZIP; chép frame không mang theo). Đứng ở 1 frame của chuỗi rồi mở 🔗 = sửa chuỗi đó: đổi / thêm / bỏ / đổi chỗ động tác, ✓ Cập nhật chuỗi = gỡ frame của chuỗi rồi dựng lại cùng id từ cùng chỗ (`cnApply(d, {rebuild})`), frame ngoài chuỗi không đổi; các động tác trước chỗ sửa ra y hệt. 🗑 Gỡ chuỗi. Dựng / sửa / gỡ = 1 bước hoàn tác.

Test: `tests/test_vl_g4.py`.

## G3 · 〰 Quỹ đạo chuyển động

Nút **〰 Quỹ đạo** (bảng Ghép → Tạo dáng, hàng Kéo để; Menu → Nhân vật; 🔎 "quỹ đạo") — `src/js/puppet/motion-path.js`.

- Khi bật, nhân vật đang chọn hiện đường đi của ✋ 2 bàn tay (đầu cẳng tay), 🦶 2 bàn chân (đầu ống chân), 🙂 đầu và 🗡 vũ khí đang cầm (đạo cụ 🥢 `tgh` / 🎯 `tg` gắn vào một mảnh của nhân vật; điểm = đầu xa chỗ cầm nhất, `qdFar`). Chip ✋ 🦶 🙂 🗡 bật/tắt từng loại.
- Mỗi frame trong cảnh đang xem (tối đa ±60 frame) có 1 chấm ở đầu frame; keyframe của layer = chấm trắng to, frame đang xem có vòng hồng. Có 🌊 Phát mượt thì đường giữa 2 chấm đi theo đúng tư thế nội suy (`ppPoseAt` + `ppLipAt`, 4 mẫu mỗi frame).
- Màu từng đoạn theo tốc độ so với chiều cao nhân vật mỗi giây: 🔵 chậm (< 1) · 🟡 vừa (< 3) · 🔴 nhanh.
- Kéo một chấm = sửa dáng ĐÚNG frame đó (không cần chuyển frame): bàn tay / bàn chân = IK 2 xương (`ppIKDrag`, 📐 giới hạn góc vẫn áp), đầu = xoay quanh cổ, vũ khí = bàn tay cầm đi theo tới khi mũi vũ khí tới chỗ thả (`qdWeaponTo`, bước giảm dần, giữ kết quả tốt nhất). Frame đó thành keyframe của layer, 1 bước hoàn tác, frame tự chuyển được tính lại. Chạm (không kéo) = tới frame đó.
- Chỉ vẽ trên khung sửa (`renderPP`), không có trong `drawFrameBase` / `drawFrameFx`: video, GIF, PNG, ảnh frame không đổi.
- Điểm nhớ theo `ver` của các frame (`QD.memo`), nên phát/sửa không tính lại khi không cần.

Test: `tests/test_vl_g3.py`.

## G5 · ⚖ Chuyển động phụ và độ trễ

Phần lớn G5 đã có sẵn, G5 thêm phần còn thiếu và kiểm tra chung:
- 😌 **Tự sống động** (`auto-alive.js`, `p.alive`): 😉 chớp mắt, 🫁 thở, 🍃 đung đưa, **mới ⚖ Dồn trọng lượng** (`ws`): hông dời
  qua lại chậm (chu kỳ 6,4 s, 1,1% chiều cao × mức), mỗi đùi xoay bù (`alShift`, thử 2 chiều lấy chiều ít lệch) nên bàn chân đứng
  yên; chỉ khi nhân vật có đùi + ống chân 2 bên (`alLegs`), layer khác bỏ qua.
- **Sửa thở trượt chân**: thân là mảnh gốc thì thở làm cả người co giãn quanh hông, bàn chân nhích lên xuống 3 px; nay 🫁 / ⚖ dời gốc
  cho bàn chân về đúng sàn.
- 🎐 **Chuyển động phụ** (E7, `secondary.js`, `p.fol`): tóc, râu, tà áo, dây, hồ lô với độ cứng (loại + mức), độ trễ `d`, quán tính `m`,
  giới hạn `lo/hi`; dừng người thì vật còn đung đưa rồi về chỗ nghỉ; `p.fol = {off: 1}` ở mảnh gốc tắt cả layer.
- Cả hai tính theo **thời gian phim**, không lưu kết quả: tua tới cùng thời điểm luôn cùng dáng, phát lặp không cộng dồn; khung đang
  sửa đứng yên đúng dáng (chỉ chạy khi ▶ Phát mượt / xuất).

Chưa có: vũ khí đeo lưng rung nhẹ khi là layer riêng (🥢 `tgh` `bk`). Cách làm hiện tại: cắt vũ khí thành mảnh con của thân rồi đặt
🎐 kiểu 🍐 Hồ lô / 🪢 Dây.

Test: `tests/test_vl_g5.py` (⚖ hông qua lại 2 phía, bàn chân lệch < 1,5 px, khớp không hở, mức Ít < Nhiều; thở + ⚖ bàn chân vẫn trên
sàn; tua đi tua lại cùng dáng, phát lặp 3 lần không cộng dồn; tắt riêng từng mục; layer không có chân bỏ qua; khung sửa đứng yên;
hộp thoại có ô ⚖, 1 lần hoàn tác). Cùng với `test_vl_e7`, `test_chuyen_dong_phu`, `test_tu_song_dong`.
