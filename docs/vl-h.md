# Frame VL · Nhóm H — Biên đạo chiến đấu (giai đoạn 2)

Backlog: [giai-doan-2-vo-thuat.md](giai-doan-2-vo-thuat.md#nhóm-h--biên-đạo-chiến-đấu). So với main trước khi làm:

| Mục | Đã có | Còn thiếu (làm ở đây) |
| --- | --- | --- |
| H1 Cấu trúc một đòn | 🥁 Nhịp (E3): 6 pha, hệ số độ dài chung cho mọi lượt, dừng hình 0–3, phát lực hông → vai → tay, điểm chạm giữ nguyên khi chia lại pha. | Lực riêng từng lượt (đòn nhẹ / mạnh nhịp khác nhau), nối thẳng từ dư lực sang chiêu sau, số đo "tắt hiệu ứng vẫn nhận ra chiêu". |
| H2 Tương tác 2 người | A1/A2: tay / chân với tới điểm chạm, hụt khi lệch độ sâu / xa quá tầm / ngoài hình (không ai bị trúng), đỡ chạm tay đỡ, chọn mảnh điểm chạm chung cho cả trận. | Nhắm từng lượt (Mặt / Thân / Chân), đỡ bằng vũ khí đang cầm, né sớm + né thật sự thoát, 🔄 Tính lại sau khi dời người, lời đề xuất khi đòn không khả thi. |
| H3 Phản ứng trúng đòn | Trúng đòn = 1 dáng 😱 Giật mình chung cho mọi chỗ, Té ngửa = 1 dáng ngã; lực H1 chỉ đổi rung / tiếng. | Phản ứng theo chỗ trúng (7 chỗ) và hướng lực, 5 mức lực, đứng lại / lùi lại / bay ra, về thế thủ. |

## H1 · 🥊 Cấu trúc hoàn chỉnh của một đòn

Trong 🥋 Đánh nhau…, mỗi lượt có thêm 2 ô (lưu trong `fs-fight` cùng lượt):

- **Lực** `bt.f` ∈ `FR_STR` (🪶 Nhẹ / ✊ Vừa / 💥 Mạnh, thiếu = Vừa). Hệ số của lực NHÂN với hệ số chung của 🥁 Nhịp cho từng pha
  (chuẩn bị, tích lực, phát lực, dư lực, thu thế), `stop` CỘNG vào số hình dừng (kẹp 0–4), `ov` nhân độ vượt của dư lực,
  `pow` nhân sức va chạm của mốc `hit`/`block` gửi cho D (tiếng, rung, tia lửa). Đòn mạnh: tích lực lâu, dừng hình nhiều, dư
  lực xa; đòn nhẹ: gọn, không dừng hình.
- **Sau dư lực** `bt.nx`: ↩ Thu thế (như cũ) / ↪ Nối thẳng: pha thu thế = 0 hình và khối frame của lượt kết thúc ngay sau dư
  lực (không chờ người kia phản ứng xong), nên lượt sau bắt đầu từ dáng dư lực; người kia nối tiếp từ dáng đang dở. Lượt cuối
  luôn thu thế.

Chỉnh riêng từng giai đoạn vẫn bằng hàng 🥁 Nhịp (E3). Đổi tốc độ (`FC_SPEEDS`) chỉ đổi `dur` nên điểm chạm không đổi.

**Độ rõ khi tắt hiệu ứng**: `frRead(dáng tích lực, dáng trúng)` = `{swing: góc đổi nhiều nhất của 1 mảnh (độ), move: dời gốc / cao
người, ok}` (ok khi swing ≥ `FR_READ_MIN` 30° hoặc dời ≥ 5% chiều cao), ghi ở `FC_OUT.phases[].read` cùng `f`, `nx`. Có lượt không
đạt thì toast lúc tạo trận đánh gợi ý 💥 Mạnh hoặc chiêu khác. Mọi đòn trong `FC_ATK` đều đạt (test).

Test: `tests/test_vl_h1.py` (nhẹ/vừa/mạnh khác số hình tích lực, dư lực, dừng hình, sức va chạm; 3 tốc độ cùng điểm chạm;
nối thẳng bỏ thu thế và lượt sau bắt đầu ngay sau dư lực; mọi đòn đủ rõ; hộp thoại lưu lực).

## H2 · 🤼 Tương tác giữa hai nhân vật

Mỗi lượt trong 🥋 có thêm (lưu cùng lượt, AI gọi `fcApply({a, b, beats: [{by, atk, re, tg, ld, f, nx}], lock: true, …})`):

- **🎯 Nhắm** `bt.tg` ∈ `FC_TG` (Tự chọn / Mặt / Thân / Chân): mảnh đích của người kia (Chân = đùi / ống chân phía trước), điểm
  đích = giữa hình mảnh. Mốc `hit` có `targetPartId` đúng mảnh đó (A2 vẫn kiểm điểm chạm nằm trong hình).
- **Đỡ bằng vũ khí**: người đỡ đang cầm 🗡 đạo cụ (🎯 gắn vào cẳng tay) thì chỗ chạm là điểm trên thân vũ khí gần đầu tay / chân
  người đánh nhất (25–95% từ chỗ cầm tới mũi), `targetPartId` = mảnh vũ khí.
- **⏪ Né / đỡ sớm** `bt.ld` ∈ `FC_LEAD` 0–3 hình: người kia tới dáng né / đỡ trước lúc đòn tới. Không phản ứng trước lúc chạm vẫn
  giữ cho Trúng / Té (dáng phản ứng bắt đầu đúng frame chạm).
- **Né thật**: khi Căn điểm chạm, lúc đòn tới đầu tay / chân / vũ khí người đánh phải nằm ngoài hình người né; nếu còn lọt vào thì
  người đánh với tới khoảng trống ngay trước hình (đánh vào chỗ người kia vừa bỏ, không xuyên người). Mốc `dodge` có `lead`, `clear`.
- **🔄 Tính lại**: frame của trận có `f.fc = {id}` (frame đầu thêm `d` = mọi tuỳ chọn để dựng lại; H_FKEYS, lưu, ZIP). Dời người ở
  frame ngay trước trận rồi đứng trên 1 frame của trận → 🥋 → 🔄 Tính lại trận này (`fcRebuild(id)`): bỏ frame + tiếng của trận,
  dựng lại cùng id từ chỗ đứng mới, 1 bước hoàn tác.
- **Đề xuất** `FC_OUT.advice = [{beat, reason: z | reach | zone | dodge, text, dz?, dx?}]` (`fcAdvice`): lệch độ sâu bao nhiêu,
  xa quá tầm bao nhiêu px, gợi ý Bước tới / dời người / đòn dài hơn / chỗ nhắm khác / né sớm; toast sau khi tạo / tính lại.

Phản công = lượt sau do người kia ra đòn (mẫu Đánh – đỡ – phản đòn, Né – phản đòn).

Test: `tests/test_vl_h2.py` (nhắm Mặt / Thân / Chân, đỡ tay không + đỡ bằng kiếm, hụt không ai bị trúng + đề xuất xa tầm / lệch sâu,
không phản ứng trước lúc chạm, né sớm 2 hình, né thoát, tính lại sau khi dời người + hoàn tác + mở lại dự án, hộp thoại).

## H3 · 💢 Phản ứng trúng đòn theo chỗ trúng và hướng lực

`src/js/puppet/hit-react.js`. Bật bằng ô **💢 Phản ứng theo chỗ trúng** trong 🥋 (`o.hr`, mặc định bật trong hộp thoại; gọi
`fcApply` không có `hr` = dáng 😱 cũ). Chỉ cho kết quả 💥 Trúng đòn (😵 Té ngửa giữ dáng ngã). Lượt Trúng đòn có thêm 3 ô:

- **Chỗ trúng** `bt.hz` ∈ `HR_ZONES`: 😵 Mặt (đầu bật theo hướng lực TRƯỚC, thân theo sau 1 hình) · 🙃 Dưới cằm (ngửa đầu, bị hất lên:
  bàn chân rời đất) · 🫁 Ngực (bật thân ra sau, bị đẩy xa nhất) · 🤢 Bụng (gập người về phía người đánh, tay co, hông chùng) · 🤕 Vai
  (xoay thân, tay bên trúng văng) · 🦵 Chân (hông hạ, khuỵu gối) · 🔙 Lưng (chúi về trước). Tự chọn = `hrGuess`: mảnh trúng + chỗ chạm
  (đầu: dưới tâm + đòn đi lên = cằm; thân: trên 55% trục hông → cổ = ngực) + người trúng quay lưng = lưng.
- **Lực phản ứng** `bt.lv` ∈ `HR_LV` (Nhẹ / Vừa / Mạnh / Cực mạnh / 🤪 Hài: bẹp rồi giãn người), thiếu = theo Lực của đòn (H1).
- **Kết quả** `bt.out` ∈ `HR_OUT`: Đứng lại / ↩ Lùi lại (bước lùi từng chân: chân sau nhấc đi trước, chân trước theo sau, chân đang chạm sàn không trượt) / 🕊 Bay ra (rời đất theo đường
  cong; trên 🏟 sân khấu ghi độ cao `q.gh` nên không bị co nhỏ, chạm đất có bụi 🦶 của B5). Tự chọn: nhẹ / vừa đứng lại, mạnh lùi lại,
  cực mạnh / hài bay.

`hrApply` (gọi trong `fcApply` sau khi có điểm chạm thật): dáng gốc = dáng ngay trước lúc chạm (không phản ứng trước khi chạm), hướng
lực s = từ người đánh sang người trúng (đường đi của đầu tay / chân 2 hình cuối cho cằm), mỗi mảnh có đường bao riêng (tới đỉnh, giữ
`HR_LV[2]` hình, hồi `HR_LV[3]` hình) rồi về đúng thế thủ ban đầu ở chỗ bị đẩy tới (tư thế hồi phục). Bàn chân bước theo (`hrFeetAt`) và khoá lại
(`hrPlant`), khớp không hở. `fcApply` cấp đủ hình cho phản ứng (`hrLen`). Kết quả ghi `FC_OUT.reacts = [{frameId, actorId, by, zone,
lv, out, s, dir, push, frames}]` cho D / kiểm tra.

Test: `tests/test_vl_h3.py` (7 chỗ trúng: đúng phản ứng, khác nhau từng đôi, không phản ứng trước lúc chạm, khớp không hở, về thế
thủ, 1 bước hoàn tác; mạnh > nhẹ; lùi lại bằng bước chân, chân chạm sàn không trượt; bay ra rời đất rồi đáp; hài bẹp người; tự chọn theo chỗ nhắm; mặc định
theo lực H1; tắt 💢; hộp thoại).

## K1 · 🧪 Bài kiểm tra đánh nhau trên nền trắng

Menu → Nhân vật → 🧪 Bài kiểm tra K1 (hoặc 🔎 "kiểm tra k1") → chọn 1 trong 3 bộ xương (`K1_RIGS`: Chuẩn · A nhỏ tay dài, B to ·
Chân dài, thân ngắn). `k1Build({rig})` (`src/js/puppet/k1-test.js`) dựng cảnh trong **một dự án mới** (dự án đang mở không đổi):
1280×720, 24 hình/giây, 2 võ sĩ ⚽ mẫu đứng trên cùng mặt sàn, người cao nhất ≤ 70% khung, 1 giây vào thế, rồi 5 lượt `K1_BEATS` qua
đúng 🥋 `fcApply` người dùng có (Căn điểm chạm A1/A2, 🥁 Nhịp E3 + Lực H1, 🎯 Nhắm H2, 💢 Phản ứng H3):
A quyền → B gạt · B phản đòn → A né · A đá ngang (mạnh) → B đỡ · B lao tới đấm thân → A chặn · A chưởng ngực (mạnh) → B bật lùi rồi
lấy lại thế. Còn lại giữ thế thủ tới đủ 240 hình; dừng hình lúc trúng được bù ở các hình giữ cuối nên cả cảnh đúng 10,00 giây. Nền
trắng, không camera / rung / chớp / tàn ảnh / tiếng, 1 cảnh.

`k1Check()` đo trên dự án đang mở và trả `pass` theo `K1_CRIT` (bảng `k1Report`):
| Tiêu chí | Cách đo |
| --- | --- |
| Nhìn rõ | mỗi chiêu đổi ≥ `FR_READ_MIN` (30°) giữa dáng thủ và dáng ra đòn (`FC_OUT.phases[].read`) |
| Ai đánh / ai đỡ | 5 lượt, mỗi lượt có người đánh + người nhận |
| Có lực | ≥ 4 mốc trúng / đỡ, sức ≥ 0,5, không đòn hụt |
| Không tách khớp | khớp con – khớp cha lệch < 0,5 px ở mọi hình |
| Không bẻ ngược gối | tích chéo hông→gối × gối→bàn chân cùng dấu hướng mặt (cả lúc đá chéo lên), lệch ≤ 2% chiều cao |
| Không trượt chân trụ | bàn chân chạm sàn ở 2 hình liền nhau dời ≤ 1,5 px |
| Không xuyên người | ngoài lúc chạm (±3 hình + pha dư lực), đầu tay / chân không lút vào thân / đầu người kia quá `K1_PIERCE` (5% chiều cao) |
| Không nhảy chỗ | gốc người dời ≤ 12% chiều cao mỗi hình, 2 người không đổi bên |
| Liền mạch, xem chậm 0,25× | lấy 4 mẫu mỗi hình bằng 🌊 `ppPoseAt`: khớp không hở, gốc dời ≤ 6% chiều cao mỗi mẫu |
| Thấy toàn thân | khung của 2 người nằm trong khung hình |
| Sạch | camera / hiệu ứng / tiếng / cảnh / nền trắng, đúng 240 hình |

Ô "người dùng xem và duyệt" không tự đo được: xem video trong PR hoặc bấm ▶ Phát / tua chậm sau khi dựng. Giới hạn còn thấy
bằng mắt: võ sĩ mẫu vẽ chính diện, nên lúc đỡ / đá hai người vẫn đứng sát, hình chồng lên nhau (máy đo chỉ bắt lỗi lút sâu > 5%).

Sửa trong 🥋 do K1 tìm ra (dùng cho mọi trận, không riêng K1):
- **Chạm ở mép, không lút vào tâm** (`fcSurface`, `FC_SURF_IN`): với tới tâm đầu / thân như trước (để A2 tính trúng / hụt y như cũ),
  chạm rồi thì rút nắm tay / bàn chân về mép hình phía người đánh; IK không tới được mép thì giữ chỗ cũ.
- **Đỡ quyền thì bước tới theo chỗ đòn nhắm** (mép đầu / thân), không theo tay đỡ đang buông (tay đỡ đưa ra đón sau), chỉ khi nhờ
  vậy bước ngắn hơn: trước đây hai người đứng chồng lên nhau. Đỡ cú đá giữ như cũ (chân đá không với ngược về được).
- **Không lút vào người** (`fcUnpierce`): đầu tay / chân nằm trong thân / đầu người kia (tay đỡ đã rút về, tay người đá khi bước sát)
  thì IK kéo về mép hình, gối giữ phía gập; tay / chân ra đòn chỉ xét sau lúc chạm; người đang 💢 phản ứng giữ nguyên dáng.
- 💢 **Bị đẩy kéo dài qua nửa pha hồi** (`hrApply`): bật lùi mạnh không còn dời 15% chiều cao trong 1 hình.

Test: `tests/test_vl_k1.py` (3 bộ xương đều đạt mọi tiêu chí tự đo, dự án ban đầu còn nguyên, hộp thoại mở được).
