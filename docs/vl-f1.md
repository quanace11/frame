# Giai đoạn 2 · Nhóm F — đối chiếu với main + F1 🩺 Kiểm tra bộ xương

## Đối chiếu F1–F5 với main (2026-12-21)

| Mục | Đã có trong main | Còn thiếu |
|---|---|---|
| F1 Kiểm tra bộ xương | 🔎 Kiểm tra xương **chỉ trong 🦴 Xưởng ghép xương** (`rsValidateRig`). 🔧 Sửa khớp: kéo chấm = dời tâm khớp ở dáng gốc, 🔄 Thử cử động, 🦴 Gập thử từng khớp (`ppPrev`), điểm xoay cả người giữ chỗ ở mọi frame (`ppJERootKeep`). Khớp lưu qua `ppPartMeta`. | Kiểm tra cho **mọi nhân vật trong dự án** (cắt tay, nhập 12 lớp, 🧍 Kho, 📮), tự báo khi vừa thêm, khớp nằm ngoài hình, gắn nhầm bên, đổi nhầm trái/phải, chỉ đúng mảnh, thử xoay 1 khớp. → **làm ở PR này.** |
| F2 Giới hạn góc | 📐 `p.al` từng khớp, đoán phía gập (`jlGuess`), kẹp khi xoay tay và khi IK (`jlFixIK`, thử gập phía kia trước), rung nhẹ khi chạm giới hạn, giới hạn theo góc cục bộ nên lật nhân vật vẫn đúng. | Cử chỉ / mẫu / đánh nhau / đi bộ **không bị kẹp** (ghi chú ở joint-limits.js). Chưa có công tắc "bỏ giới hạn cho động tác hài". Chưa có cổ tay / cổ chân (bàn tay vẽ chung với cẳng tay). Chưa báo bằng chữ khi kéo quá tầm. |
| F3 IK toàn thân | IK 2 xương (`ppIKDrag`), ⇄ đổi hướng gập, 📌 ghim bàn tay/bàn chân khi kéo thân, 🥋 `fcReach`/`fcNeed` bước tới khi xa (chỉ trong Đánh nhau). | Kéo bàn tay quá tầm trong lúc tạo dáng: vai đưa ra, thân nghiêng, hông dịch, chân trụ giữ, cuối cùng báo "ngoài tầm". |
| F4 Che khớp | ◯ Bo tròn khớp (`ppJERound`), 〰 Uốn mềm khớp, hình thay thế (`alts`), 🧊 tay ra trước/sau đổi lớp, 🛡 Bảo vệ hình. | Bài tự thử 4 dáng khó (gập tay, ngồi xổm, đá cao, giơ tay qua đầu) và đo chỗ hở ở khớp, nói rõ mảnh nào cần vẽ thêm. |
| F5 Trọng tâm | Chân trụ không trượt trong 🥋 (`fcPlant`), 🚶 bước đi chân chạm đất, 🕊 nhún trước khi nhảy + đứng lên sau khi đáp, dư lực / thu thế của 🥁 Nhịp chiến đấu. | Tính trọng tâm từ hình, dồn trọng lượng sang chân trụ khi đá, phản ứng khi mất cân bằng, gập gối khi tiếp đất cho mọi động tác, mức cường điệu. |

## F1 · 🩺 Kiểm tra bộ xương

Mở bằng Menu → Nhân vật → 🩺 Kiểm tra bộ xương, nút 🩺 Kiểm tra trên thanh 🔧 Sửa khớp, hàng 🩺 Bộ xương ở Thuộc tính → Layer, hoặc 🔎 tìm "kiểm tra xương". Code: `src/js/puppet/rig-check.js`.

**Kiểm tra trên dáng gốc (lúc cắt)**:

- 🔴 mảnh trong suốt hết, mảnh gắn vào mảnh không còn, cẳng tay / ống chân gắn nhầm mảnh hoặc nhầm bên, khớp nằm ngoài cả hình nó lẫn hình mảnh cha;
- 🟡 trùng vai trò, thiếu Thân / Đầu / một đoạn tay chân, tay/chân/đầu không gắn vào Thân, khuỷu tay / đầu gối quá gần vai / hông, tay hoặc chân trái nằm bên phải màn hình (có thể đặt nhầm tên), khớp nằm ngoài hình chính nó, điểm xoay cả người nằm ngoài hình.

**Không tự sửa.** Mỗi dòng có 👁 Chỉ chỗ (chọn đúng mảnh), 🔧 Sửa khớp (mở trình sửa khớp có sẵn ở mảnh đó), 🔄 Thử xoay (chỉ khớp đó lắc), Bỏ qua. Hai loại có nút sửa theo gợi ý (🔗 Gắn đúng, ⇄ Đổi trái ↔ phải), luôn hỏi lại trước, là 1 bước hoàn tác. Mục Bỏ qua lưu ở mảnh gốc `p.rk` (qua `ppPartMeta`, nên đi theo ZIP / 🧍 Kho), khoá theo vai trò nên vẫn khớp khi Kho cấp id mới.

**Tự báo khi thêm nhân vật** (mọi đường đi qua `ppPushChar`): 0,7 giây sau, có vấn đề thì chỉ hiện toast, không mở hộp chặn màn hình.

**Test** `tests/test_vl_f1.py` (cổng 9834): võ sĩ mẫu không có lỗi; nhân vật hỏng có chủ đích báo đúng 3 loại và đúng mảnh; kiểm tra / mở hộp không đổi dữ liệu; toast khi thêm nhân vật hỏng; 👁, 🔄 (chỉ 1 khớp lắc), Huỷ không đổi, ✓ Sửa = 1 bước hoàn tác / làm lại, Bỏ qua; dời điểm xoay cả người không đổi hình ở các frame có xoay / co / lật; ZIP mở lại giữ khớp, vai trò, mục Bỏ qua.

## F2 · 📐 Giới hạn khớp cho mọi chuyển động

- `ppMats` vẽ góc đã kẹp (`jlLive`) cho mọi dáng, cả dáng do cử chỉ, mẫu, 🥋 Đánh nhau, AI hay JSON ghi thẳng vào. Số đã ghi **không bị ghi đè**, bỏ giới hạn là hình trở lại đúng như cũ.
- Frame tự chuyển giữa 2 keyframe (`ppLerpPose`) và 🌊 phát mượt (`ppPoseAt`) đi qua phía cho phép (`jlFold`), không quay đường ngắn qua gối gập ngược.
- Giới hạn tính theo góc của chính mảnh, nên lật nhân vật thì gối vẫn gập đúng phía cơ thể.
- Kéo tay / chân quá tầm (IK) thì báo "Ngoài tầm: thiếu N px", xương không bao giờ dài ra.
- 🤪 Bỏ giới hạn ở frame này (Thuộc tính → Layer → 📐 Giới hạn khớp; frame ☑ thì cả các frame đó): `f.pp[gốc].jx = 1`, giữ tới keyframe sau như 📌, 1 bước hoàn tác, đi theo ZIP.
- 📐 Đặt cả người: tay / chân thẳng chưa đoán được phía gập thì theo hướng mặt (`gaitFacing`): gối = bàn chân ra sau, khuỷu = bàn tay ra trước.
- Còn thiếu: cổ tay / cổ chân (bàn tay đang vẽ chung với cẳng tay, chưa có vai trò riêng); nhân vật nhìn thẳng thì vẫn cần kéo cung 📐 để chọn phía gập.
- Test `tests/test_vl_f2.py` (cổng 9835).

## F3 · 🧍 Cả thân với theo khi kéo tay quá tầm

- Bảng Ghép → hàng Kéo để → 🧍 Cả thân với (mặc định bật, nhớ ở localStorage `fs-wbik`). Code: `src/js/puppet/body-reach.js`, gọi từ `ppMove` trước `ppIKDrag`.
- Kéo cẳng tay (IK) xa hơn tầm tay: thân nghiêng về phía đó (tối đa ±35°, theo 📐 giới hạn của Thân), còn thiếu thì hông dịch ngang (tối đa 18% chiều cao), cuối cùng mới báo "Ngoài tầm".
- Chân treo dưới mảnh nghiêng được xoay ngược lại nên bàn chân không bay theo; chân có 📌 thì hông hạ xuống cho bàn chân vẫn chạm đúng chỗ.
- Kéo tay về gần: thân trở lại dáng lúc bắt đầu kéo. Cả lần kéo = 1 bước hoàn tác. Xương không bao giờ dài ra.
- Tắt 🧍 Cả thân với = như cũ (chỉ tay với).
- Test `tests/test_vl_f3.py` (cổng 9836): kéo chuột thật; nghiêng thân 0 px hụt, xương giữ độ dài, 1 bước hoàn tác, về gần thì thẳng lại, quá xa báo Ngoài tầm, 📌 chân đứng yên khi hông dịch, tắt công tắc, đường kéo qua vai không lật phía, nhân vật to 1,6× vẫn đúng.

## F4 · 🧪 Thử 4 dáng khó (che khớp, chống lộ mảnh)

Mở bằng nút 🧪 Thử dáng khó trên thanh 🔧 Sửa khớp, nút 🧪 trong 🩺 Kiểm tra bộ xương, Menu → Nhân vật → Thử 4 dáng khó, hoặc 🔎 "hở khớp". Code: `src/js/puppet/joint-gaps.js`.

- Đặt nhân vật (chỉ trên hình xem trước, không đổi phim) ở 💪 Gập tay, 🧎 Ngồi xổm, 🦵 Đá cao, 🙌 Giơ tay qua đầu. Dáng đi qua `ppMats` nên 📐 giới hạn khớp và 〰 uốn mềm khớp áp y như trên timeline (gối bị khoá thì không gập, không báo).
- Ở mỗi khớp có gập trong dáng đó, đo một vòng tròn quanh khớp (¾ nửa bề ngang tay chân) so với dáng gốc lúc cắt:
  - 🕳 **Hở**: chỗ nhìn xuyên qua người tăng ≥ 10% vòng (đầu tay áo vuông mở ra một khe). Chỗ hở tự nhiên ở nách khi giơ tay (khoảng 6%) không bị báo.
  - ⬜ **Viền trắng**: giấy trắng tăng ≥ 10% vòng (giấy còn sót ở đầu mảnh bị che lúc nghỉ, lộ ra khi xoay). Tên mảnh là mảnh thật sự còn giấy trắng.
- Mỗi chỗ nói rõ khớp, dáng và **mảnh cần vẽ thêm** (đầu tròn của mảnh phía trước, hoặc phần cuối của mảnh nằm dưới nó). 4 ảnh nhỏ có vòng đỏ ở chỗ hở.
- Sửa bằng công cụ có sẵn: ◯ Bo tròn khớp (miếng tròn cùng màu áo dưới mảnh sau + đầu tròn cho mảnh trước; "Bo tròn mọi khớp hở" = 1 bước hoàn tác), ✎ Vẽ ở dáng này / 🧽 Tẩy ở dáng này (✎ Vẽ lại mảnh với tay chân gập thử như dáng khó qua `ppPrev`, không đổi tư thế frame). Áo màu tối giờ cũng bo tròn được (`ppJECols` dùng màu tối khi không có màu sáng).
- Không làm nhoè cả nhân vật: chỉ sửa đúng mảnh ở chỗ khớp.
- Test `tests/test_vl_f4.py` (cổng 9837): võ sĩ mẫu không hở; nhân vật tay chân hình chữ nhật báo đúng khuỷu / gối / hông và đúng mảnh, cẳng tay còn giấy trắng báo viền trắng; kiểm tra không đổi dữ liệu; 📐 khoá gối thì không báo gối đó; ◯ Bo tròn mọi khớp hở = hết hở, 1 bước hoàn tác / làm lại; ✎ và 🧽 mở đúng mảnh với dáng gập thử.

## F5 · ⚖ Trọng tâm và cân bằng

Mở bằng nút ⚖ Cân bằng (bảng Ghép → tab Tạo frame), Menu → Nhân vật → Trọng tâm và cân bằng, hoặc 🔎 "cân bằng". Áp cho nhân vật đang chọn, ở các frame ☑ hoặc cả phim. Code: `src/js/puppet/balance.js`.

- **Trọng tâm** = giữa mọi điểm hình của các mảnh đang hiện (mảnh to nặng hơn).
- 🦵 **Đứng 1 chân** (đá, co chân): hông dời để trọng tâm về trên chân trụ, chân trụ đứng đúng chỗ (IK 2 xương; chân thẳng thì hông hạ vừa đủ cho chân với tới). Đá chân phải thì chân trái giữ, và ngược lại.
- 🛬 **Tiếp đất**: frame đầu tiên chạm đất sau khi ở trên không + 2 frame sau hạ hông dần (1 → 0,55 → 0,2), hai bàn chân giữ chỗ nên gối gập, không đứng thẳng đơ.
- 🏃 **Chạy rồi dừng**: frame thân dừng lại + frame sau nghiêng người theo hướng đang chạy (8° → 3° ở mức Vừa), bàn chân giữ chỗ.
- 🦶 **Mất cân bằng**: đứng 1 chân mà trọng tâm lệch quá 22% chiều cao thì frame sau đặt chân kia xuống đất, dưới trọng tâm (bước đỡ).
- **Mức cường điệu**: Tắt / Nhẹ / Vừa / Mạnh nhân mọi lượng. Tắt = trả đúng dáng cũ. Mỗi frame đã sửa giữ giá trị cũ ở `f.pp[gốc].bn` (dữ liệu tư thế nên hoàn tác, lưu, ZIP tự mang), chạy lại thì trả về trước rồi mới tính, nên không cộng dồn. Cả lần chạy = 1 bước hoàn tác; frame đã sửa thành keyframe của layer. Lựa chọn nhớ ở localStorage `fs-bal`.
- Đã có từ trước, không làm lại: 🥋 Đánh nhau giữ chân trụ (`fcPlant`), 🥁 Nhịp chiến đấu xoay vai + hông khi đấm, né (`FC_RE`), 🕊 nhún trước khi nhảy, trúng đòn bật theo hướng lực.
- Test `tests/test_vl_f5.py` (cổng 9838), dự án 1280×720: chân trụ lệch 0,00 px (yêu cầu ≤ 2 px) khi đá, tiếp đất, dừng lại; trọng tâm 29 → 8 px so với chân trụ; bước đỡ đặt chân xuống đúng mặt đất; chạy lại không đổi; Tắt = dáng cũ; Mạnh > Nhẹ; hoàn tác.
