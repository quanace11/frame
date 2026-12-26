# 🥢 Tự chọn phản ứng

Đạo diễn quyết người kia phản ứng ra sao ở một cặp mốc của **Ghép hai vai theo nhịp**, kể cả khi hai hình chưa chạm nhau. App không tính sát thương hay va chạm.

## Cách dùng
1. Tua tới lúc chạm. Menu → Nhân vật → **Ghép hai vai theo nhịp**, chọn người ra đòn và người kia, mở **Ghép thêm cặp** → **＋ Ghép ở frame này**. Hai người không cần đứng sát nhau.
2. Ở mục **Tự chọn phản ứng của …**, chọn một kiểu. Người ra đòn và người thứ ba giữ nguyên.
3. Ba người trong cảnh thì ghép từng cặp, ví dụ Hắc Phong và lão, Hắc Phong và Tiểu Bạch, ở cùng một frame.

| Kiểu | Người kia làm gì | Mặc định |
|---|---|---|
| Bật ngược | ngả ra, bay ra xa người đánh, nằm lại | bay 0,45 s, tiếng chạm lúc trúng, tiếng va đập + rung + bụi lúc dừng |
| Loạng choạng | lùi vài bước rồi đứng vững | lùi 0,4 s, giữ 0,25 s |
| Giật mình | tay và thân giật nhẹ rồi trở lại | giữ 0,25 s |
| Rụt đầu | CHỈ mảnh đầu hạ xuống, thân, tay chân và thứ tự lớp giữ nguyên | bắt đầu sớm 0,12 s, giữ 0,6 s |
| Giữ yên | không mảnh nào đổi, chỉ có tiếng / rung / bụi | tự tắt tiếng thép nếu người đó đỡ tay không |

- **Mức** Nhẹ / Vừa / Mạnh, **Hướng văng** 8 hướng hoặc Tự (ra xa người đánh, không ra khỏi khung), **Chỉ chỗ dừng trên hình** (ví dụ gốc cây), quãng văng, thời gian bay, giữ, hồi thế, trễ.
- **Sau đó**: nằm / giữ luôn tới hết cảnh, hồi thế tại chỗ mới, hoặc về chỗ cũ.
- **Từng dáng**: mỗi chặng (lúc trúng, đang bay, lúc dừng) là đúng 1 keyframe. Chọn dáng của 🧘 Thư viện tư thế, **Lấy từ frame…**, hoặc **Sửa tay** trên khung vẽ. Dáng sửa tay được giữ khi đổi mức, hướng, thời gian; **Bỏ sửa tay** để về dáng đã chọn.
- **Tiếng, rung, bụi, lá**: từng lớp bật / tắt, độ trễ riêng (số âm = sớm hơn), tính từ lúc chạm hoặc lúc dừng. Kéo đoạn tiếng trên 🎚 thì độ trễ trong bảng đổi theo.
- **Tắt tiếng thép**: trong nhịp này app không đặt và không phát tiếng, tia lửa thép chạm thép của hai người đó.
- Dời cả cặp (kéo thẻ, −0,05 / +0,05) hoặc **Sớm / Muộn 0,04 s** (phim không dài thêm): mọi lớp đi cùng.
- **Bỏ phản ứng tự chọn** trả dáng, chỗ đứng, tiếng cũ. Mỗi việc = 1 bước hoàn tác.

## Đưa dáng của Codex vào
Đặt nhân vật ở dáng đó tại một frame bất kỳ rồi **Lấy từ frame…**, hoặc lưu vào 🧘 Thư viện tư thế rồi chọn ở danh sách. Chỗ đứng và mặt đất lấy theo lúc bị đánh.

## Giới hạn
- Người bị đánh phải là nhân vật ghép ≥ 2 mảnh. Đang chuyển động bằng xương 3D (`f.r3`) thì chỉ dùng được Giữ yên.
- Đoạn phản ứng được chia thành khoảng 24 hình / giây, nên số frame tăng; hình của người khác không đổi.
- Giật mình / Rụt đầu trên người ĐANG cử động được cộng lên từng hình; keyframe tự thêm trong đoạn đó sẽ được dựng lại khi đổi thông số.

## Cho người sửa code
- `src/js/puppet/hit-choice.js` (dữ liệu, dựng, tiếng, hạt), `hit-choice-ui.js` (phần trong bảng). Tiền tố `rx` / `RX`.
- Dữ liệu nằm trên mốc chạm của người bị đánh: `f.nh[].rx` (đầu file ghi rõ từng field). Không có field frame mới.
- `rxRun(c, fn, mark)` là cửa duy nhất: gỡ mọi phản ứng của người đó (sau → trước), sửa, dựng lại (trước → sau), 1 `ppSnapStep`; lỗi thì hoàn tác và trả `{why}`.
- Giữ dáng bằng ease `{c, w}` của keyframe chặng cuối: `w` = phần đầu đoạn đứng yên (keyframes.js).
- Tiếng = đoạn SFX thường, id nhớ ở `fx.snd.sid` / `fx.thud.sid`; `rxPull` đọc chỗ người dùng đã kéo, `rxPush` đặt lại. Rung / bụi / lá tính theo giờ phim, không lưu hạt.
- `rxNoSteel` lọc `kbHits`, `rxMuteKb` bỏ tiếng thép đã đặt.
- Test: `tests/test_tu_chon_phan_ung.py`; 3 nhân vật tạm bằng PNG vẽ ở `tests/ba_vai_png.py`.
