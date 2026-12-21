# Frame VL H4 · 🤝 Nắm / túm / kéo (biên đạo cận chiến)

File: `src/js/puppet/grapple.js`. Mở: Menu → Nhân vật → Nắm / túm / kéo, hoặc 🔎 "nắm", "kéo".

## Cách dùng
1. Đứng ở frame bắt đầu nắm, mở hộp 🤝.
2. Chọn người A + tay (phải / trái màn hình), tuỳ chọn "bằng vũ khí đang cầm" (🗡 đạo cụ đã gắn vào tay A).
3. Chọn người B + chỗ nắm: Cổ tay, Cánh tay, Cổ áo, Ngực / thân, Đầu, Vũ khí (đạo cụ B đang cầm) + bên.
4. Chọn kiểu:
   - ✊ **Nắm theo**: tay A bám theo điểm trên B (IK 2 xương). B đi đâu tay A theo đó. Xa quá tầm tay thì B bị kéo lại đúng phần thiếu, nên tay không bao giờ rời điểm nắm.
   - 🫳 **Kéo / đẩy**: B bị dời theo tay A (điểm nắm trùng tay A ở mọi frame); dáng A giữ nguyên.
5. "Buông sau N frame": frame buông = frame thứ N tính cả frame đầu. Thiếu frame thì thêm (`frameCopyOf`).

## Cách làm
- Điểm trên B đo trong toạ độ mảnh B ở frame đầu nên đi theo B (`grSpot`). Đầu tay A = đầu mút cẳng tay (`ppTipOf`) hoặc đầu mút vũ khí.
- Mọi frame trong đoạn + frame ngay trước đoạn thành keyframe của cả 2 layer (frame trước đoạn giữ đúng dáng đang thấy, nên chuyển động trước lúc nắm không đổi).
- 🫳 sau khi buông: mọi keyframe sau của B dời cùng một đoạn bị kéo, nên B ở lại chỗ bị kéo tới, không giật, rồi chuyển động như cũ. ✊ sau khi buông: hai người tự chuyển tới keyframe sau của chính mình.
- Cả việc = 1 `ppSnapStep` (1 bước hoàn tác). `GR_OUT = {err, errs, from, to, dragged}`: sai lệch điểm nắm lớn nhất (px), > 3 px thì báo.

## Kiểm tra (`tests/test_vl_h4.py`)
| Tiêu chí | Kết quả |
|---|---|
| ✊ Nắm cổ tay khi B đang đi | lệch ≤ 0,5 px mọi frame |
| ✊ Nắm cổ áo khi đứng xa quá tầm | B bị kéo lại, lệch 0 px |
| 🫳 Kéo: A lùi 140 px | B đi theo tay A, lệch 0 px |
| Buông | đúng frame; B không giật (0 px); sau đó B chuyển động như cũ + đoạn bị kéo; A không đổi |
| Hoàn tác | 1 bước, trả đúng dáng cũ |

## Chưa làm
- Vật ngã, khoá tay, hai tay cùng giữ 1 vũ khí, giằng co 2 vũ khí: dùng H4 làm nền (khoá điểm) + 🥋 / H3 cho phản ứng; chưa có mẫu sẵn.
- 🫳 Kéo ở frame đầu đưa B tới tay A ngay (nếu 2 người đứng xa thì B nhảy tới). Nên đặt 2 người gần nhau trước khi kéo.
- Chỉ khoá 1 điểm mỗi lần; muốn 2 tay cùng nắm thì chạy 2 lần (mỗi tay 1 lần, kiểu ✊).
