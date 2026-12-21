# Frame VL giai đoạn 2 · Nhóm G (chất lượng diễn hoạ)

Đối chiếu với `main` trước khi làm (theo luật của `giai-doan-2-vo-thuat.md`). G2 Nội suy thông minh đang là PR nháp #312 của một luồng khác, không làm trùng.

| Mục | Đã có | Còn thiếu (làm ở đây) |
| --- | --- | --- |
| G1 Tạo dáng chuyên sâu | 8 tư thế tay/chân (`BUILTIN_POSES`), 💾 Lưu tư thế theo id mảnh trong dự án (`S.poses`), Lật cả người, ⭐ Chuyển động của tôi (nhiều frame), 🎬 Thư viện chuyển động có hình que. | 15 tư thế võ thuật / đời thường, lưu tư thế dùng cho nhân vật khác và dự án khác, chỉ thân trên / thân dưới, giữ khớp đã khoá, lật, ảnh xem trước trên chính nhân vật. |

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
