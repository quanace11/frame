# Frame VL · Nhóm H — Biên đạo chiến đấu (giai đoạn 2)

Backlog: [giai-doan-2-vo-thuat.md](giai-doan-2-vo-thuat.md#nhóm-h--biên-đạo-chiến-đấu). So với main trước khi làm:

| Mục | Đã có | Còn thiếu (làm ở đây) |
| --- | --- | --- |
| H1 Cấu trúc một đòn | 🥁 Nhịp (E3): 6 pha, hệ số độ dài chung cho mọi lượt, dừng hình 0–3, phát lực hông → vai → tay, điểm chạm giữ nguyên khi chia lại pha. | Lực riêng từng lượt (đòn nhẹ / mạnh nhịp khác nhau), nối thẳng từ dư lực sang chiêu sau, số đo "tắt hiệu ứng vẫn nhận ra chiêu". |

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
