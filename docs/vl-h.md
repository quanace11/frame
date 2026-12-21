# Frame VL · Nhóm H — Biên đạo chiến đấu (giai đoạn 2)

Backlog: [giai-doan-2-vo-thuat.md](giai-doan-2-vo-thuat.md#nhóm-h--biên-đạo-chiến-đấu). So với main trước khi làm:

| Mục | Đã có | Còn thiếu (làm ở đây) |
| --- | --- | --- |
| H1 Cấu trúc một đòn | 🥁 Nhịp (E3): 6 pha, hệ số độ dài chung cho mọi lượt, dừng hình 0–3, phát lực hông → vai → tay, điểm chạm giữ nguyên khi chia lại pha. | Lực riêng từng lượt (đòn nhẹ / mạnh nhịp khác nhau), nối thẳng từ dư lực sang chiêu sau, số đo "tắt hiệu ứng vẫn nhận ra chiêu". |
| H2 Tương tác 2 người | A1/A2: tay / chân với tới điểm chạm, hụt khi lệch độ sâu / xa quá tầm / ngoài hình (không ai bị trúng), đỡ chạm tay đỡ, chọn mảnh điểm chạm chung cho cả trận. | Nhắm từng lượt (Mặt / Thân / Chân), đỡ bằng vũ khí đang cầm, né sớm + né thật sự thoát, 🔄 Tính lại sau khi dời người, lời đề xuất khi đòn không khả thi. |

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
