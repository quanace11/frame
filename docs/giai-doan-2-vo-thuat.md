# Frame · Backlog giai đoạn 2 — Biên đạo võ thuật và chuyển động nhân vật

[Hàng đợi hiện tại (14 việc)](2.5d-chia-viec.md) · [Thiết kế 2.5D](2.5d.md) · [Lộ trình](ROADMAP.md) · [Quy ước giao diện](ui-rules.md)

> **Chưa làm.** Đây là backlog Quan ghi ngày 2026-12-20 cho **giai đoạn sau khi Claude hoàn thành 14 công việc đã giao** trong [2.5d-chia-viec.md](2.5d-chia-viec.md) (E1, A4, E2, A2, E3, E4, A3, A5, E5, E6, E7, E8, D9, E9). Không bắt đầu mục nào ở đây trước khi 14 việc đó xong, trừ khi Quan nói khác. Khi bắt đầu, đối chiếu từng mục với tính năng đã có trong main (nhiều phần như IK, giới hạn góc, khoá chân, nhịp chiến đấu, khinh công, chuyển động phụ, thư viện chuyển động đã có bản đầu) và báo phần đã có / còn thiếu trước khi làm.

Nội dung dưới đây giữ nguyên lời của Quan.

---

## Mục tiêu tổng thể

Mục tiêu quan trọng nhất là nhân vật 2D có thể thực hiện các động tác võ thuật đẹp, tự nhiên, có lực và dễ dàng điều khiển bằng AI.

Người dùng cung cấp nhân vật 2D đã tách mảnh và gắn xương. Hệ thống phải hỗ trợ AI hoặc người dựng điều khiển nhân vật thực hiện các động tác phức tạp, tự nhiên, có lực, có trọng lượng và có thể chỉnh sửa đến từng khớp.

Phong cách hướng tới phim hoạt hình điêu khắc cát võ hiệp, cho phép chuyển động cường điệu để tạo sự hài hước.

Tiêu chuẩn cao nhất là cảnh đánh nhau trên nền trắng, không hiệu ứng, không âm thanh, camera cố định mà vẫn đẹp và thuyết phục.

---

## Bảng tóm tắt — ưu tiên biên đạo chiến đấu

### 🔴 P0 — Hệ thống xương và khớp

| Mã | Công việc | Điều kiện hoàn thành |
| --- | --- | --- |
| F01 | Chuẩn hóa bộ xương | Nhận diện và gán đúng vai trò từng bộ phận |
| F02 | Chỉnh tâm xoay khớp | Khuỷu tay, đầu gối, cổ, vai xoay đúng vị trí |
| F03 | Giới hạn góc khớp | Không bẻ ngược đầu gối, khuỷu tay bất thường |
| F04 | IK hai đoạn | Kéo bàn tay hoặc bàn chân, các khớp liên quan tự điều chỉnh |
| F05 | IK toàn thân | Khi vươn tay, vai, thân và hông phối hợp hợp lý |
| F06 | Khóa chân trụ | Chân không trượt quá 2 px trong pha đứng trụ ở 720p |
| F07 | Chống hở khớp | Không lộ khoảng trắng hoặc đứt tay chân khi gập mạnh |
| F08 | Thứ tự trước sau | Tay chân tự chuyển lớp hợp lý khi vung qua thân |
| F09 | Hướng nhìn | Hai nhân vật hướng về nhau, tự đổi hướng khi đổi vị trí |
| F10 | Co ngắn theo phối cảnh | Tay chân hướng về camera có cảm giác chiều sâu |

### 🔴 P0 — Biên đạo chuyển động

| Mã | Công việc | Điều kiện hoàn thành |
| --- | --- | --- |
| F11 | Trọng tâm cơ thể | Dồn trọng lượng sang chân trụ trước khi đá |
| F12 | Tích lực | Có động tác chuẩn bị trước khi tung đòn |
| F13 | Truyền lực | Chân, hông, thân, vai, tay chuyển động có thứ tự |
| F14 | Quỹ đạo tự nhiên | Tay chân di chuyển theo cung phù hợp |
| F15 | Tăng giảm tốc | Có nhịp nhanh chậm, tránh chuyển động đều như robot |
| F16 | Dư lực | Sau khi đánh, cơ thể tiếp tục chuyển động rồi thu thế |
| F17 | Cân bằng | Tự điều chỉnh dáng khi nghiêng, đá hoặc tiếp đất |
| F18 | Nội suy tư thế | Không giật hoặc xoay khớp sai chiều giữa hai keyframe |
| F19 | Nối chuỗi động tác | Chạy → nhảy → đá → tiếp đất liền mạch |
| F20 | Chuyển động phụ | Đầu, tóc, râu, áo, hồ lô có độ trễ khi có lớp riêng |
| F21 | Chỉnh riêng từng khớp | AI có thể sửa tay mà không phá chuyển động chân |
| F22 | Phát hiện lỗi tự động | Báo khớp sai, chân trượt, xuyên người và mất liên kết |

### 🔴 P0 — Tương tác đánh nhau giữa nhân vật

| Mã | Công việc | Điều kiện hoàn thành |
| --- | --- | --- |
| F23 | Tính khoảng cách | Xa thì bước tới hoặc đánh hụt |
| F24 | Xác định mục tiêu | Chọn đầu, ngực, bụng, chân hoặc tay đối thủ |
| F25 | Điểm tiếp xúc | Nắm đấm, bàn chân, vũ khí chạm đúng mục tiêu |
| F26 | Phản ứng trúng đòn | Phản ứng theo vị trí, hướng và sức mạnh đòn |
| F27 | Đỡ đòn | Hai tay hoặc vũ khí gặp nhau đúng thời điểm |
| F28 | Né đòn | Người né thực sự tránh được quỹ đạo tấn công |
| F29 | Phản công | Nối tiếp động tác phòng thủ sang tấn công |
| F30 | Đẩy lùi | Trượt, lùi bước hoặc bay theo lực tác động |
| F31 | Ngã và đứng dậy | Có trình tự mất thăng bằng, chạm đất và phục hồi |
| F32 | Đồng bộ hai người | Sửa tốc độ người đánh thì phản ứng đối thủ cập nhật theo |
| F33 | Khựng va chạm | Cho phép dừng 1–3 hình khi đòn mạnh trúng mục tiêu |
| F34 | Khinh công | Bật nhảy có lấy đà, quỹ đạo bay và hạ người khi đáp |

### 🟠 P1 — Thư viện động tác

Cần xây dựng các động tác cơ sở trước khi phát triển tuyệt chiêu.

| Nhóm | Động tác cần có |
| --- | --- |
| Đứng | Đứng thường, thở, khoanh tay, thủ thế, hạ tấn |
| Di chuyển | Đi, chạy, lùi, bước ngang, xoay người |
| Quyền | Đấm thẳng, móc, đấm lên, liên hoàn |
| Cước | Đá thẳng, đá ngang, đá xoay, phi cước |
| Phòng thủ | Đỡ cao, đỡ thấp, nghiêng né, cúi né, lùi né |
| Chưởng | Thu tay, tụ khí, đơn chưởng, song chưởng |
| Kiếm | Rút kiếm, chém ngang, bổ xuống, đâm, thu kiếm |
| Côn | Rút gậy, quét, xoay, đập, chống đỡ |
| Khinh công | Bật lên, lướt tới, nhảy lùi, tiếp đất |
| Trúng đòn | Giật đầu, gập bụng, loạng choạng, té ngửa |
| Hài hước | Giật mình, đứng hình, run rẩy, quỳ, ngất |

Yêu cầu bắt buộc:
- Một động tác dùng lại được cho nhiều nhân vật khác tỷ lệ.
- Tự điều chỉnh theo chiều dài tay chân.
- Đổi được hướng trái phải.
- Chỉnh được tốc độ, biên độ và lực.
- Chỉnh được từng giai đoạn.
- Lưu được động tác mới vào kho.
- Ghép được nhiều động tác thành một bộ chiêu.

### 🟠 P1 — Công cụ dành cho AI biên đạo

AI cần thực hiện được những yêu cầu cụ thể như:
- Nâng khuỷu tay phải lên 15 độ.
- Giữ nguyên bàn chân trái.

(Chi tiết ở nhóm J bên dưới.)

---

## NHÓM F — HỆ THỐNG XƯƠNG VÀ KHỚP

### F1. Kiểm tra và chuẩn hóa bộ xương ✓ (PR #324, xem [vl-f1.md](vl-f1.md))

**Mong muốn**

Nhân vật sau khi nhập vào Frame có thể được kiểm tra tự động trước khi sử dụng để diễn hoạt.

**Cần làm**
- Kiểm tra vị trí khớp vai, khuỷu tay, cổ tay, hông, đầu gối và cổ chân.
- Phát hiện xương gắn sai cha con.
- Phát hiện khớp đặt ngoài vị trí hợp lý.
- Phát hiện mảnh thiếu, mảnh trùng và sai bên trái/phải.
- Cho phép chỉnh tâm xoay trực quan.
- Lưu cấu hình xương riêng của từng nhân vật.

**Điều kiện hoàn thành**
- [ ] Nhập nhân vật và biết ngay bộ xương có vấn đề gì.
- [ ] Xác định chính xác mảnh cần sửa.
- [ ] Có chế độ thử xoay từng khớp.
- [ ] Chỉnh tâm khớp mà không làm thay đổi hình dáng ban đầu.
- [ ] Lưu và nhập lại vẫn giữ cấu hình.
- [ ] Không tự ý sửa khi chưa được xác nhận.

### F2. Giới hạn chuyển động của khớp ✓ (PR #325, xem [vl-f1.md](vl-f1.md#f2--giới-hạn-khớp-cho-mọi-chuyển-động))

**Mong muốn**

Không còn hiện tượng khuỷu tay gập ngược, đầu gối bẻ sai chiều hoặc cổ xoay vô lý khi AI điều khiển.

**Cần làm**

Mỗi khớp có giới hạn riêng.

| Khớp | Yêu cầu |
| --- | --- |
| Cổ | Giới hạn nghiêng và xoay theo góc nhân vật |
| Vai | Cho phép chuyển động rộng |
| Khuỷu tay | Có hướng gập ưu tiên |
| Cổ tay | Có giới hạn và độ mềm |
| Hông | Hỗ trợ đứng tấn, đá và bật nhảy |
| Đầu gối | Giữ hướng gập hợp lý |
| Cổ chân | Điều chỉnh theo mặt đất |

**Điều kiện hoàn thành**
- [ ] Không tự đảo chiều khớp trong quá trình chuyển động.
- [ ] Kéo tay quá tầm có cảnh báo hoặc giới hạn.
- [ ] Giới hạn thay đổi theo hướng nhân vật.
- [ ] Cho phép người dựng chỉnh giới hạn riêng.
- [ ] Có chế độ bỏ giới hạn có chủ đích cho động tác hài.

### F3. IK toàn thân — Tự động điều chỉnh tư thế ✓ (PR #326, xem [vl-f1.md](vl-f1.md#f3--cả-thân-với-theo-khi-kéo-tay-quá-tầm))

Mức ưu tiên: **Cực kỳ cao.**

**Mong muốn**

Khi kéo bàn tay nhân vật đến vị trí mong muốn, cơ thể tự điều chỉnh vai, khuỷu tay và thân người cho hợp lý.

Ví dụ, nhân vật muốn đấm vào mặt đối thủ đang đứng xa:
1. Duỗi cánh tay.
2. Đưa vai về phía trước.
3. Nghiêng và xoay thân.
4. Dịch chuyển trọng tâm.
5. Nếu vẫn không đủ tầm thì bước tới hoặc báo ngoài tầm.

**Điều kiện hoàn thành**
- [ ] Kéo bàn tay mà khuỷu tay tự gập hợp lý.
- [ ] Kéo bàn chân mà đầu gối tự điều chỉnh.
- [ ] Có thể khóa chân trụ trong khi di chuyển tay.
- [ ] Giữ nguyên chiều dài xương trong chế độ thông thường.
- [ ] Không kéo dài tay chân bất thường để đạt mục tiêu.
- [ ] Không giật hoặc đảo khớp khi mục tiêu đi qua vị trí khó.
- [ ] Cho phép chỉnh thủ công kết quả IK.
- [ ] Hoạt động trên nhiều nhân vật khác tỷ lệ.

### F4. Che khớp và chống lộ mảnh ✓ (PR #327, xem [vl-f1.md](vl-f1.md#f4--thử-4-dáng-khó-che-khớp-chống-lộ-mảnh))

**Mong muốn**

Khi nhân vật gập tay, đá cao hoặc xoay người, các mảnh vẫn nối liền và giữ phong cách hình vẽ.

**Cần làm**
- Tạo vùng chồng lấn tại khớp.
- Điều chỉnh thứ tự trước sau của mảnh.
- Hỗ trợ ảnh thay thế khi tay chân gập mạnh.
- Cho phép thêm miếng che khớp cùng màu trang phục.
- Hỗ trợ biến dạng nhẹ tại khuỷu tay, đầu gối và vai.

**Điều kiện hoàn thành**
- [ ] Không xuất hiện khoảng trống nhìn xuyên qua cơ thể.
- [ ] Không xuất hiện viền trắng khi xoay.
- [ ] Tay áo không bị tách khỏi cánh tay.
- [ ] Gập tay, ngồi xổm, đá cao và giơ tay qua đầu đều có thể kiểm tra được.
- [ ] Không làm nhòe toàn bộ hình nhân vật.
- [ ] Nếu thiếu hình bổ sung, phải cho biết chính xác mảnh nào cần vẽ thêm.

### F5. Trọng tâm và cân bằng cơ thể ✓ (PR #328, xem [vl-f1.md](vl-f1.md#f5--trọng-tâm-và-cân-bằng))

**Mong muốn**

Nhân vật có cảm giác đang đứng trên mặt đất, có sức nặng và chịu tác động của lực.

| Động tác | Phản ứng mong muốn |
| --- | --- |
| Đấm | Vai và hông xoay theo, trọng tâm dịch về trước |
| Đá | Trọng lượng chuyển sang chân trụ |
| Né | Hông và đầu dịch khỏi đường đánh |
| Nhảy | Hạ người trước khi bật |
| Tiếp đất | Gập đầu gối để giảm lực |
| Trúng đòn | Thân phản ứng theo hướng lực |
| Chạy rồi dừng | Cơ thể còn quán tính trước khi đứng lại |

**Điều kiện hoàn thành**
- [ ] Không trượt chân khi đang trụ.
- [ ] Chân trụ lệch tối đa 2 px trong bài kiểm tra 720p.
- [ ] Đá bằng chân phải thì chân trái giữ trọng lượng và ngược lại.
- [ ] Khi mất cân bằng có bước điều chỉnh hoặc phản ứng ngã.
- [ ] Không đứng thẳng đơ ngay sau khi tiếp đất.
- [ ] Cho phép điều chỉnh mức độ cường điệu.

---

## NHÓM G — CHẤT LƯỢNG DIỄN HOẠ

### G1. Hệ thống tạo dáng chuyên sâu ✓ (PR #329, xem [vl-g.md](vl-g.md#g1--thư-viện-tư-thế))

**Mong muốn**

Người dựng có thể tạo một tư thế đẹp, lưu lại và dùng làm tư thế nền cho nhiều động tác khác.

**Các tư thế cần có**
- Đứng bình thường.
- Đứng khoanh tay.
- Đứng tấn.
- Thủ thế.
- Chuẩn bị rút kiếm.
- Cầm gậy một tay.
- Cầm gậy hai tay.
- Ngồi thiền.
- Cúi chào.
- Quỳ.
- Ngã.
- Nằm.
- Chuẩn bị bật nhảy.
- Lơ lửng trên không.
- Tiếp đất.

**Điều kiện hoàn thành**
- [ ] Lưu được tư thế cá nhân.
- [ ] Áp dụng cho nhân vật khác.
- [ ] Chỉ áp dụng phần thân trên hoặc thân dưới.
- [ ] Giữ nguyên những khớp đã khóa.
- [ ] Lật tư thế trái/phải.
- [ ] Có ảnh xem trước từng tư thế.
- [ ] Không bắt buộc người dùng chỉnh lại toàn bộ xương.

### G2. Nội suy chuyển động thông minh ✓ (PR #348, xem [vl-g.md](vl-g.md#g2--nội-suy-thông-minh))

Mức ưu tiên: **Cực kỳ cao.**

**Mong muốn**

Khi cung cấp tư thế đầu và cuối, hệ thống tạo được chuyển động trung gian hợp lý.

Ví dụ từ đứng bình thường sang tung quyền, nhân vật cần thu tay lấy đà, xoay người rồi mới duỗi tay.

**Cần làm**
- Đường cong tốc độ.
- Tăng tốc và giảm tốc.
- Nội suy theo cung tròn.
- Điều chỉnh thời điểm bắt đầu chuyển động của từng bộ phận.
- Tự động tránh nội suy qua góc xoay sai.
- Chỉnh sửa các khung trung gian.
- Cho phép giữ tư thế trong một khoảng thời gian.

**Điều kiện hoàn thành**
- [x] Không có hiện tượng tay quay một vòng bất thường.
- [x] Không chuyển động đều đều như robot.
- [x] Không giật khi đi qua keyframe.
- [x] Đầu, vai, thân và tay có thể chuyển động lệch nhịp.
- [x] Tua chậm 0,25× vẫn giữ khớp hợp lý.
- [x] Có thể can thiệp vào đường đi của bàn tay và bàn chân.

### G3. Quỹ đạo chuyển động ✓ (PR #330, xem [vl-g.md](vl-g.md#g3--quỹ-đạo-chuyển-động))

**Mong muốn**

Người dựng nhìn thấy đường di chuyển của từng bộ phận trong không gian.

Ví dụ khi vung gậy, có thể nhìn thấy đường cong mà đầu gậy sẽ đi qua.

**Điều kiện hoàn thành**
- [x] Hiển thị đường đi của tay, chân, đầu và vũ khí.
- [x] Có thể kéo điểm trên đường để chỉnh quỹ đạo.
- [x] Hiển thị vị trí từng frame.
- [x] Phân biệt đoạn nhanh và đoạn chậm.
- [x] Sau khi chỉnh quỹ đạo, các khớp liên quan tự điều chỉnh.
- [x] Đường hỗ trợ không xuất hiện trong video.

### G4. Ghép và chuyển tiếp động tác ✓ (PR #332, xem [vl-g.md](vl-g.md#g4--chuỗi-động-tác))

**Mong muốn**

Có thể ghép nhiều động tác thành một chuỗi liên tục.

```
Đứng
→ Chạy
→ Bật nhảy
→ Tung cước
→ Tiếp đất
→ Xoay người
→ Rút kiếm
→ Chém
→ Thu thế
```

Nhân vật không được tự trở về tư thế đứng mặc định sau mỗi động tác.

**Điều kiện hoàn thành**
- [x] Động tác sau bắt đầu từ kết quả động tác trước.
- [x] Có thể chỉnh thời gian chuyển tiếp.
- [x] Không dịch chuyển tức thời giữa hai động tác.
- [x] Chân trụ được kế thừa khi phù hợp.
- [x] Giữ nguyên hướng nhìn, vị trí và đạo cụ.
- [x] Có thể thay một động tác giữa chuỗi mà không phải dựng lại cả cảnh.

### G5. Chuyển động phụ và độ trễ ✓ (PR #337, xem [vl-g.md](vl-g.md#g5--chuyển-động-phụ-và-độ-trễ))

**Mong muốn**

Nhân vật sống động hơn ngay cả lúc đứng yên.
- Hơi thở.
- Chuyển trọng lượng giữa hai chân.
- Tóc và râu đung đưa.
- Tà áo chuyển động.
- Dây buộc tóc bay.
- Hồ lô lắc theo bước chân.
- Vũ khí trên lưng rung nhẹ.

**Điều kiện hoàn thành**
- [x] Khi cơ thể dừng, phụ kiện tiếp tục chuyển động rồi ổn định.
- [x] Điều chỉnh được độ cứng, độ trễ và biên độ.
- [x] Không tích lũy sai lệch khi phát lặp.
- [x] Tua tới cùng một frame luôn cho cùng kết quả.
- [x] Có thể tắt riêng từng hiệu ứng.
- [x] Chỉ áp dụng cho mảnh có dữ liệu phù hợp.

---

## NHÓM H — BIÊN ĐẠO CHIẾN ĐẤU

Đây là nhóm quyết định chất lượng phim võ lâm.

### H1. Cấu trúc hoàn chỉnh cho một đòn đánh ✓ (PR #333, xem [vl-h.md](vl-h.md#h1--cấu-trúc-hoàn-chỉnh-của-một-đòn))

Mỗi chiêu thức cần có các giai đoạn riêng.

| Giai đoạn | Ý nghĩa |
| --- | --- |
| Chuẩn bị | Chọn hướng và mục tiêu |
| Lấy đà | Thu tay, hạ trọng tâm |
| Phát lực | Chân, hông, vai và tay phối hợp |
| Tiếp xúc | Đòn đánh chạm mục tiêu |
| Dư lực | Cơ thể tiếp tục theo quán tính |
| Thu thế | Chuẩn bị hành động tiếp theo |

Ví dụ một cú đấm ở 24 fps, đây là nhịp mẫu có thể chỉnh sửa.

| Frame | Động tác |
| --- | --- |
| 1–4 | Thu tay, xoay vai |
| 5–6 | Chuyển trọng tâm |
| 7–9 | Tung quyền |
| 10 | Tiếp xúc |
| 11–12 | Khựng hình tùy lực |
| 13–16 | Dư lực |
| 17–22 | Thu tay |

**Điều kiện hoàn thành**
- [x] Chỉnh riêng được từng giai đoạn.
- [x] Đòn mạnh và đòn nhẹ có nhịp khác nhau.
- [x] Thay tốc độ không làm sai điểm tiếp xúc.
- [x] Có thể chuyển thẳng từ dư lực sang chiêu tiếp theo.
- [x] Tắt hết hiệu ứng vẫn nhìn rõ nhân vật đang thực hiện chiêu gì.

### H2. Hệ thống tương tác giữa hai nhân vật ✓ (PR #334, xem [vl-h.md](vl-h.md#h2--tương-tác-giữa-hai-nhân-vật))

**Mong muốn**

Hai người thực sự đánh nhau, từng hành động của người này ảnh hưởng đến người kia.

Ví dụ:

```
A tung quyền vào mặt B
             ↓
B có thể
├── Ngửa đầu né
├── Nghiêng người
├── Dùng tay đỡ
├── Chụp cổ tay A
├── Bị đánh trúng
└── Phản công
```

**Điều kiện hoàn thành**
- [x] Đòn đánh nhằm đúng bộ phận được chọn.
- [x] Cú đỡ tiếp xúc đúng tay hoặc vũ khí.
- [x] Không đánh vào khoảng không mà đối thủ vẫn bị thương.
- [x] Không phản ứng trúng đòn trước khi tiếp xúc.
- [x] Đối thủ có thể chủ động né trước khi đòn tới.
- [x] Khi thay đổi vị trí đối thủ, có thể tính lại đòn đánh.
- [x] AI có thể lựa chọn kết quả mong muốn của từng lượt.
- [x] Nếu kết quả không khả thi về tầm đánh, phải báo và đề xuất điều chỉnh.

### H3. Phản ứng trúng đòn theo vị trí và hướng lực ✓ (PR #335, xem [vl-h.md](vl-h.md#h3--phản-ứng-trúng-đòn-theo-chỗ-trúng-và-hướng-lực))

| Vị trí trúng | Phản ứng |
| --- | --- |
| Mặt | Đầu bật theo hướng lực, thân theo sau |
| Bụng | Gập người, mất hơi |
| Ngực | Bật thân về sau |
| Vai | Xoay thân, lệch trọng tâm |
| Chân | Khuỵu hoặc mất thăng bằng |
| Lưng | Người chúi về trước |
| Dưới cằm | Đầu ngửa, có thể bị hất lên |

Có các cấp độ lực:
- Nhẹ.
- Vừa.
- Mạnh.
- Cực mạnh.
- Cường điệu hài hước.

**Điều kiện hoàn thành**
- [x] Phản ứng phù hợp vị trí và hướng đánh.
- [x] Đòn mạnh tạo chuyển động lớn hơn đòn nhẹ.
- [x] Có thể lùi, ngã hoặc bay tùy thiết lập.
- [x] Chuyển tiếp được sang tư thế hồi phục.
- [x] Không dùng chung một hoạt ảnh trúng đòn cho mọi tình huống.

### H4. Biên đạo cận chiến ✓ (PR #338, xem [vl-h4.md](vl-h4.md))

Cần hỗ trợ những tương tác phức tạp hơn đấm và đá.
- Nắm cổ tay.
- Chặn quyền.
- Gạt tay.
- Túm cổ áo.
- Kéo đối thủ.
- Đẩy người.
- Vật ngã.
- Khóa tay.
- Hai tay giữ cùng một vũ khí.
- Hai vũ khí va chạm và giằng co.

**Điều kiện hoàn thành**
- [x] Có thể khóa hai điểm tiếp xúc thuộc hai nhân vật khác nhau.
- [x] Khi người này di chuyển, người kia có thể bị kéo theo.
- [x] Tay đang nắm không tự rời mục tiêu.
- [x] Sai lệch điểm nắm tối đa 3 px ở 720p.
- [x] Có thể đặt thời điểm buông tay.
- [x] Sau khi buông, hai nhân vật chuyển động độc lập bình thường.

### H5. Khinh công và chiến đấu trên không ✓ (PR #339, xem [vl-h5.md](vl-h5.md))

**Mong muốn**

Nhân vật có thể thực hiện các động tác đặc trưng phim võ hiệp.
- Nhảy thẳng lên.
- Lộn người.
- Nhảy lùi.
- Lướt ngang.
- Lao tới.
- Tung cước trên không.
- Đạp tường.
- Đạp cành cây.
- Đổi hướng trên không theo phong cách võ hiệp.
- Bị đánh bay.
- Tiếp đất rồi trượt lùi.

**Điều kiện hoàn thành**
- [x] Có điểm xuất phát, điểm cao nhất và điểm đáp.
- [x] Chỉnh được độ cao và thời gian bay.
- [x] Bóng vẫn nằm trên mặt đất.
- [x] Tay chân có tư thế phù hợp trong từng pha.
- [x] Không có hiện tượng cả nhân vật đứng thẳng rồi trôi lên như thang máy.
- [x] Hạ người lấy đà và khuỵu gối khi đáp.
- [x] Camera theo được chuyển động mà không cắt đầu hoặc chân ngoài chủ ý.

### H6. Biên đạo nhiều nhân vật ✓ (PR #340, xem [vl-h6.md](vl-h6.md))

**Mong muốn**

Hỗ trợ các cảnh một cao thủ đánh nhiều người.

**Điều kiện hoàn thành**
- [x] Một đấu hai và một đấu ba.
- [ ] Nhiều nhân vật có thể hành động đồng thời. (Một phần: người chờ chuyển động cùng lúc với cặp đang đánh; 2 đòn cùng frame chưa có, xem vl-h6.md.)
- [x] Mỗi nhân vật có mục tiêu riêng.
- [x] Thay đổi mục tiêu giữa trận.
- [x] Người chưa ra đòn vẫn có chuyển động chờ, di chuyển hoặc thủ thế.
- [x] Không đứng chồng lên nhau vô lý.
- [x] Phân biệt trước sau theo chiều sâu sân khấu.
- [x] Điều chỉnh được từng nhân vật mà không phá toàn bộ chuỗi.

---

## NHÓM I — THƯ VIỆN VÕ THUẬT

### I1. Kho động tác dùng chung ✓ (PR #349)

Mục tiêu ban đầu là khoảng 100 động tác chất lượng, xây dựng từng đợt và duyệt chất lượng trước khi tăng số lượng.

| Nhóm | Số lượng dự kiến |
| --- | --- |
| Đứng, sinh hoạt, giao tiếp | 15 |
| Di chuyển | 10 |
| Quyền pháp | 12 |
| Cước pháp | 10 |
| Né và phòng thủ | 10 |
| Trúng đòn và ngã | 12 |
| Kiếm pháp | 8 |
| Côn pháp | 8 |
| Khinh công | 8 |
| Hài hước | 7 |
| **Tổng** | **100** |

**Điều kiện hoàn thành**
- [x] Mỗi động tác có hình xem trước.
- [x] Có tìm kiếm và phân loại.
- [x] Áp dụng được cho nhân vật khác tỷ lệ.
- [x] Chỉnh tốc độ, biên độ, hướng và sức mạnh.
- [x] Có thể lưu phiên bản tùy chỉnh.
- [x] Không tính hai động tác chỉ khác tốc độ hoặc lật ngang thành hai chiêu riêng.

Đã làm: `src/js/puppet/move-bank.js` (`KD_MOVES` 55 động tác mới + `KD_GROUPS` 10 nhóm đúng số lượng trên, nhóm 😀 Cảm xúc ngoài 100), trong 🎬 Thư viện chuyển động: tab theo 10 nhóm, tìm không dấu, Tốc độ / Biên độ / Lực / ↔ Đổi hướng là tuỳ chọn khi dùng (`mxVariantG`), 💾 Lưu phiên bản vào ⭐ Của tôi (localStorage `fs-mxv`). Test `tests/test_vl_i1.py`.

### I2. Xưởng tạo chiêu thức ✓ (PR #350)

Người dùng có thể tự tạo chiêu mà không cần sửa code.

Ví dụ:

```
Tên chiêu: Thanh Phong Chưởng

Động tác nền: Song thủ phát chưởng
Thời gian tích lực: 0,8 giây
Tốc độ phát lực: 150%
Tầm đánh: 600 px
Loại phản ứng: Đánh bật lùi
Màu hiệu ứng: Vàng
Cường độ: 85%
Âm thanh: Chưởng lực 03
Camera: Đẩy gần → Toàn cảnh
```

**Điều kiện hoàn thành**
- [x] Tạo, sửa, nhân bản, xóa và lưu chiêu.
- [x] Gắn nhiều hiệu ứng vào cùng một chiêu.
- [x] Thử trên hai nhân vật.
- [x] Xuất và nhập chiêu giữa các dự án.
- [x] Thay nhân vật vẫn giữ được cấu trúc chiêu.
- [x] AI có thể đọc danh sách và lựa chọn chiêu phù hợp.

**Đã làm** (📜 Thư viện chiêu → 📚 Mẫu chiêu, `move-lib.js`, `tests/test_vl_i2.py`): ＋ Chiêu mới, tên, 👥 2 người / 🧍 1 người (động tác nền chọn trong 📚 Kho động tác), 💾 Lưu (ghi đè mẫu của tôi) / ⧉ Nhân bản / 🗑 Xoá (chạm 2 lần). Mỗi mẫu có thêm ⏳ Tích lực (giây), ⚡ Phát lực (%), 📏 Tầm đánh (px: A lướt tới / lùi cho đúng khoảng cách, frame sau dời theo, gỡ lần dùng thì trả lại), 🎨 Màu hiệu ứng (tia tập trung, 💨 đường tốc độ, tàn ảnh), 💪 Cường độ, 🔊 Tiếng, 🎥 Camera (Đẩy gần lúc chạm / Đẩy gần → Toàn cảnh, hết chiêu trả camera cũ). Ví dụ "🌬 Thanh Phong Chưởng" có sẵn đúng các thông số trên. Xem thử hình que 2 vai ngay trong hộp. 📤 Xuất mẫu / 📥 Nhập mẫu = file `.fschieu.json` (id mới, trùng tên thêm "(nhập)"). 📋 Danh sách cho AI = `cqCatalog()` (JSON: id, kiểu, lượt, vai trò xương cần, vũ khí, hiệu ứng) + `cqPick("mô tả")` chọn mẫu hợp nhất (ô 🔎 Chọn chiêu hợp). Mẫu tính theo vai trò xương nên dùng cho cặp nhân vật khác vẫn ra cùng cấu trúc (số hình, chỗ tích lực / chạm, thời lượng, hiệu ứng).

---

## NHÓM J — AI ĐIỀU KHIỂN VÀ TỰ KIỂM TRA

### J1. AI điều khiển đến từng khớp ✓ (PR #341, xem [vl-j1.md](vl-j1.md))

AI bên ngoài phải có thể thực hiện những yêu cầu như:
- Nâng tay phải thêm 15 độ.
- Hạ trọng tâm xuống 20 px.
- Giữ nguyên chân trái.
- Đưa bàn tay tới vai đối thủ.
- Dời thời điểm tung quyền sớm hơn ba frame.
- Giảm độ nghiêng người.
- Tăng lực đá.
- Giữ tư thế thủ trong nửa giây.

**Điều kiện hoàn thành**
- [x] Thao tác được qua giao diện có nhãn rõ ràng.
- [x] Có thể nhập thông số chính xác.
- [x] Xem trước kết quả.
- [x] Hủy hoặc hoàn tác được.
- [x] Chỉnh một phần không phá những phần đã khóa.
- [x] Không cần API AI trả phí trong Frame.

### J2. Tự động kiểm tra lỗi diễn hoạt ✓ (PR #342, xem [vl-j2.md](vl-j2.md))

Frame cần có nút **Kiểm tra chuyển động**.

Ví dụ báo cáo mong muốn:

```
⚠ Frame 024: Khuỷu tay phải vượt giới hạn
⚠ Frame 037: Chân trái trượt 12 px
⚠ Frame 052: Tay chưa chạm mục tiêu
⚠ Frame 064: Vũ khí rời khỏi bàn tay
⚠ Frame 081: Đầu gối gập sai hướng
⚠ Frame 105: Nhân vật bị cắt khỏi camera
```

**Điều kiện hoàn thành**
- [x] Bấm vào lỗi để chuyển đến đúng frame.
- [x] Hiển thị vị trí lỗi trên nhân vật.
- [x] Đề xuất phương án sửa.
- [x] Có thể sửa riêng hoặc sửa hàng loạt sau khi xem trước.
- [x] Phân biệt chuyển động cường điệu có chủ đích với lỗi.
- [x] Kiểm tra lại sau khi sửa và so sánh kết quả.

---

## NHÓM K — NGHIỆM THU THỰC TẾ

### K1. Bài kiểm tra quan trọng nhất — Đánh nhau trên nền trắng — máy đo ✓ (PR #336, xem [vl-h.md](vl-h.md#k1--bài-kiểm-tra-đánh-nhau-trên-nền-trắng)), chờ người dùng duyệt

Thời lượng 10 giây, 24 fps, 240 hình.

| Thời gian | Nội dung |
| --- | --- |
| 0–1s | Hai người đối mặt, vào thế |
| 1–2s | A bước lên tung quyền |
| 2–3s | B gạt tay, phản đòn |
| 3–4s | A nghiêng người né |
| 4–5s | A xoay hông đá ngang |
| 5–6s | B đỡ và lùi |
| 6–7s | B lao tới |
| 7–8s | A chặn và đẩy bật B |
| 8–9s | B mất thăng bằng, lấy lại thế |
| 9–10s | Hai người trở về tư thế thủ |

**Yêu cầu bắt buộc**
- Nền trắng.
- Camera cố định.
- Không âm thanh.
- Không hiệu ứng ánh sáng.
- Không rung màn hình.
- Không tàn ảnh.
- Không dùng cắt cảnh để che lỗi.
- Nhìn thấy toàn bộ cơ thể hai nhân vật.

**Tiêu chí nghiệm thu**
- [x] Nhìn rõ từng động tác.
- [x] Biết ai đang tấn công và ai đang phòng thủ.
- [x] Đòn đánh có lực.
- [x] Tay chân không tách rời.
- [x] Không bẻ ngược khớp.
- [x] Không trượt chân trụ.
- [x] Không xuyên người vô lý.
- [x] Không dịch chuyển tức thời.
- [x] Các đòn liên kết tự nhiên.
- [x] Xem chậm 0,25× vẫn hợp lý.
- [x] Thử lại trên ít nhất ba bộ xương khác tỷ lệ.
- [ ] Người dùng xem và duyệt chất lượng chuyển động.

**Chưa vượt qua K1 thì chưa ưu tiên mở rộng phong cảnh và hiệu ứng mới.**

### K2. Bài kiểm tra chiến đấu có vũ khí ✓ (PR #343, xem [vl-k2.md](vl-k2.md))

Thời lượng 15 giây.

Lão ăn mày đấu gậy với kiếm khách, có rút vũ khí, quét gậy, chặn kiếm, né, phản công và thu thế.

Ưu tiên kiểm tra điểm nắm, quỹ đạo vũ khí và tiếp xúc giữa hai vũ khí.

- [x] Dựng cảnh 15 giây tự động, đạt mọi tiêu chí tự đo (điểm nắm, quỹ đạo, vũ khí chạm vũ khí).
- [ ] Người dùng xem và duyệt chất lượng chuyển động.

### K3. Bài kiểm tra phim hoàn chỉnh ✓ (PR #344, xem [vl-k3.md](vl-k3.md))

Thời lượng 30 giây.

Kết hợp biểu cảm, lời thoại, động tác, camera, âm thanh, bối cảnh và hiệu ứng võ công đã hoàn thành.

- [x] Dựng phim 30 giây 3 cảnh tự động, đạt mọi tiêu chí tự đo (biểu cảm, thoại, camera, âm thanh, bối cảnh, hiệu ứng võ công + toàn bộ tiêu chí K2).
- [ ] Người dùng xem và duyệt (giọng thoại hiện là giọng tổng hợp giữ chỗ, nên thay bằng giọng thu thật).

---

## THỨ TỰ TRIỂN KHAI SAU 14 VIỆC HIỆN TẠI

| Đợt | Công việc | Ưu tiên |
| --- | --- | --- |
| 1 | F1–F5 · Xương, khớp, IK, trọng tâm | 🔴 P0 |
| 2 | G1–G4 · Tạo dáng, nội suy, quỹ đạo, ghép động tác | 🔴 P0 |
| 3 | H1–H3 · Đòn đánh, tiếp xúc, phản ứng | 🔴 P0 |
| 4 | K1 · Nghiệm thu đấu tay không | 🔴 P0 |
| 5 | G5, H4–H6 · Chuyển động phụ và chiến đấu nâng cao | 🟠 P1 |
| 6 | I1–I2 · Thư viện và xưởng chiêu thức | 🟠 P1 |
| 7 | J1–J2 · AI điều khiển và tự kiểm lỗi | 🟠 P1 |
| 8 | K2–K3 · Nghiệm thu phim | 🟠 P1 |

Khi làm xong mục nào, đánh dấu ✓ và ghi số PR ngay cạnh mục đó.
