---
name: code-an-toan
description: Quy trình code an toàn + dạy người dùng đọc và bắt lỗi code. Dùng cho MỌI yêu cầu sửa/thêm code (sửa lỗi, tính năng mới, tối ưu, refactor), khi gọi /code-an-toan, hoặc khi người dùng nói "code an toàn", "luyện đọc code", "luyện bắt lỗi", "review giúp tôi". Bắt buộc: lập kế hoạch, sửa nhỏ nhất, dò ảnh hưởng tới tính năng khác, chạy bộ lọc loc.sh, chạy test, rồi báo cáo bằng tiếng Việt kèm 1 bài luyện bắt lỗi.
---

# Code an toàn + luyện bắt lỗi

Người dùng là fresher đang học đọc code. Mục tiêu của skill này có 3 phần, ngang nhau:
1. **Code tốt**: đúng, gọn, tối ưu vừa đủ, dùng lại cái đã có.
2. **Không đẻ rác, không làm hỏng luồng khác**: thay đổi nhỏ nhất, dò hết chỗ dùng chung, qua bộ lọc + test.
3. **Người dùng học được**: hiểu thay đổi và tự bắt được lỗi.

Luôn đọc file hướng dẫn của dự án trước (`CLAUDE.md`, `README`, file CI) và theo nó: lệnh build/lint/test, ràng buộc, quy ước. Quy định của dự án đứng trên skill này khi mâu thuẫn.

Chế độ:
- Mặc định (có việc cần code): chạy **Bước 1 → 6**.
- `/code-an-toan luyen [file hoặc thư mục]`: chỉ chạy **Chế độ luyện** ở cuối, không sửa code.
- `/code-an-toan review`: chỉ chạy **Bước 4 → 5** trên thay đổi đang có (chưa commit hoặc so với `main`).

---

## Bước 1 — Hiểu việc + dò ảnh hưởng (TRƯỚC khi sửa)

1. Nhắc lại yêu cầu trong 1–2 câu. Chưa rõ thì hỏi đúng 1 câu, đừng đoán.
2. Tìm code liên quan. Với **mỗi** hàm / biến / CSS class / id / field dữ liệu sắp đổi:
   - `grep -rn "<tên>"` toàn bộ source (cả test) để có **danh sách chỗ dùng**.
   - Ghi lại: ai gọi nó, ai đọc/ghi state đó, có lưu xuống storage/file không (đổi tên field = dữ liệu cũ hỏng).
3. Tìm **hàm có sẵn** làm được việc này (helper, util, hàm chép/lưu chung). Có rồi thì dùng, không viết bản thứ hai.
4. Tìm test đang phủ vùng này (`grep -rln "<tên>" tests/`).

## Bước 2 — Kế hoạch ngắn, chờ đồng ý

Viết bằng tiếng Việt, tối đa ~12 dòng:
- Sẽ sửa file nào, mỗi file làm gì.
- **Vùng ảnh hưởng**: các chỗ dùng chung tìm được ở Bước 1, và vì sao chúng không hỏng.
- Cách khác (nếu có) và vì sao chọn cách này.
- Edge case sẽ xử lý.
- Test sẽ chạy / test mới sẽ viết.

Việc nhỏ, rõ ràng (sửa 1 chỗ, < ~20 dòng, không đổi hàm dùng chung) thì ghi kế hoạch 2–3 dòng rồi làm luôn. Còn lại: **dừng và chờ người dùng đồng ý**.

## Bước 3 — Code: nhỏ nhất, sạch nhất

Luật cứng:
- Chỉ sửa đúng chỗ cần. **Không** đổi format, đổi tên, "dọn" file không liên quan.
- **Không** thêm thư viện/dependency nếu chưa được đồng ý.
- **Không** để lại rác: `console.log` debug, `debugger`, code bị comment, biến/hàm không dùng, file tạm, TODO không cần.
- **Không** chép-dán khối code đã có: gọi hàm chung hoặc tách hàm.
- **Không** đổi chữ ký (tham số, kiểu trả về) của hàm dùng chung trừ khi đã sửa **mọi** chỗ gọi ở Bước 1.
- **Không** sửa, nới lỏng, skip hay xoá test để cho xanh. Test sai thật thì dừng, giải thích, hỏi người dùng.
- Không đưa key/token/mật khẩu vào code.
- Tối ưu **vừa đủ**: tránh việc lặp nặng trong vòng lặp/khi vẽ, tránh render thừa, giải phóng tài nguyên lớn; nhưng không tối ưu sớm làm code khó đọc.
- Xử lý lỗi + edge case: dữ liệu rỗng/null, mạng lỗi/chậm, bấm 2 lần, giá trị ngoài khoảng, async xong khi màn hình đã đổi.
- Tên rõ nghĩa; comment chỉ để giải thích **vì sao**, không kể lại code làm gì.

## Bước 4 — Bộ lọc (bắt buộc, trước khi báo xong)

1. Chạy bộ lọc tự động:
   ```bash
   bash .claude/skills/code-an-toan/loc.sh          # so với origin/main (hoặc HEAD)
   bash .claude/skills/code-an-toan/loc.sh HEAD     # chỉ phần chưa commit
   ```
   - 🔴 = **chặn**: phải sửa, hoặc (với test bị đổi) giải thích rõ cho người dùng và được đồng ý.
   - 🟡 = xem từng dòng: sửa nếu là rác, giữ nếu có lý do (ghi lý do vào báo cáo).
2. Chạy lint + build + test theo hướng dẫn dự án. Ưu tiên test của vùng bị ảnh hưởng, rồi bộ test chung / smoke test.
3. **Tự review như Tech Lead khó tính**: đọc lại `git diff` từng dòng, trả lời thật:
   - Mỗi dòng đổi có cần thiết không? Bỏ đi được không?
   - Mọi chỗ dùng chung ở Bước 1 vẫn đúng chứ?
   - Edge case nào chưa có test?
   - Có cách nào đơn giản hơn không?
   Thấy vấn đề thì sửa rồi chạy lại Bước 4.

Không được báo "xong" khi bộ lọc còn 🔴 hoặc test đỏ. Không chạy được test thì nói thẳng là chưa kiểm chứng.

## Bước 5 — Báo cáo (tiếng Việt, ngắn)

```
### Đã làm
- <file>: <sửa gì, vì sao> (1 dòng mỗi file)

### Vùng ảnh hưởng đã kiểm tra
- <hàm/chỗ dùng chung> → <vì sao vẫn đúng / test nào phủ>

### Bộ lọc
| Kiểm tra | Kết quả |
|---|---|
| loc.sh | 🟢 / 🟡 n (lý do giữ) / 🔴 |
| Lint / build | ✅ / ❌ |
| Test | ✅ <test nào> / ❌ <lỗi> |
| Test bị sửa? | Không / Có: <lý do> |

### Nên tự thử bằng tay
- <1–3 thao tác người dùng nên làm trên app để chắc chắn>

### 💡 Khái niệm đáng học
<1 khái niệm quan trọng nhất trong thay đổi này, giải thích ≤ 5 dòng, kèm link MDN/tài liệu chính thức nếu có>
```

## Bước 6 — Bài luyện bắt lỗi (sau mỗi lần code)

Mục tiêu: người dùng tự đọc code của chính thay đổi vừa làm. Đưa **đúng 3 câu**, chưa đưa đáp án:

1. **Đọc hiểu**: trích 3–8 dòng trong diff, hỏi "đoạn này làm gì / chạy khi nào?".
2. **Dự đoán**: "Nếu <edge case cụ thể> thì chuyện gì xảy ra?"
3. **Tìm lỗi**: lấy 1 đoạn ngắn (≤ 15 dòng) từ diff, **cài 1 lỗi** (off-by-one, quên `await`, sai điều kiện, quên xử lý null, sửa state dùng chung, rò rỉ listener...) rồi hỏi "Đoạn này có 1 lỗi, ở đâu, gây ra gì?". Chỉ đưa trong câu trả lời, **không bao giờ** ghi lỗi cài vào file.

Ghi: "Trả lời được bao nhiêu câu cũng được, gõ `bỏ qua` nếu bận." Khi người dùng trả lời: chấm từng câu (✅/🟡/❌), giải thích chỗ sai bằng tiếng Việt, đưa đáp án đúng, và 1 mẹo "lần sau nhìn vào đâu để thấy lỗi này".

Người dùng nói đang gấp → bỏ Bước 6, nhưng **không bao giờ** bỏ Bước 1, 4.

---

## Chế độ luyện (`/code-an-toan luyen`)

Không sửa file nào. Chọn 1 đoạn 20–40 dòng trong file/thư mục được chỉ (không chỉ thì chọn file lõi, hay được dùng nhất). Theo bậc, bắt đầu bậc 1, người dùng làm tốt 2 lần liền thì lên bậc:

| Bậc | Bài |
|---|---|
| 1. Đọc | Giải thích đoạn code bằng lời của mình; đoán giá trị biến sau khi chạy với input cụ thể |
| 2. Dò luồng | "Hàm này được gọi từ đâu, khi nào? Đổi nó thì ảnh hưởng gì?" (người dùng tự grep) |
| 3. Bắt lỗi | Đưa bản có 1 lỗi cài sẵn, tìm và giải thích |
| 4. Review | Đưa 1 diff nhỏ (giả lập AI viết) có 2–3 vấn đề: lỗi, rác, edge case, ảnh hưởng luồng khác. Người dùng review như Tech Lead |
| 5. Tự sửa | Người dùng tự viết bản sửa; Claude review theo Bước 4 |

Danh sách lỗi hay gặp để cài (trộn dần): quên `await`/không bắt lỗi Promise; điều kiện ngược / `<` thành `<=`; so sánh `==`; quên trường hợp mảng rỗng / `null`; sửa object/mảng dùng chung tại chỗ (mutation); biến bị che (shadowing); listener/timer không gỡ; dùng giá trị cũ trong closure; tính toán nặng trong vòng lặp vẽ; đổi tên field làm dữ liệu đã lưu không đọc được; quên gọi lưu/undo; lộ key.

Cuối mỗi buổi luyện: tóm tắt 1 dòng "hôm nay luyện được gì" + gợi ý 1 khái niệm nên đọc thêm.
