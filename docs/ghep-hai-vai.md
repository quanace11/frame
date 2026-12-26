# 🥢 Ghép hai vai theo nhịp

Code: `src/js/puppet/beat-pair.js` (dữ liệu, đổi phản ứng), `beat-pair-ui.js` (bảng), mốc ở `src/js/timeline/milestones.js`. Test: `tests/test_ghep_hai_vai.py`.

## Cách mở
Menu → Nhân vật → **Ghép hai vai theo nhịp**, hoặc 🔎 gõ "ghép hai vai". Màn dọc: hình và hai hàng dính ở trên, phần chỉnh ở dưới.

## Dùng
- **Hai hàng** theo giây phim, mỗi người một hàng. Nhãn: Tấn công, Phản công, Đỡ, Né, Hụt, Trúng đòn, Ngoài tầm. Hai thẻ cùng một lượt thẳng hàng nhau, nối bằng một vạch.
- **Chạm một thẻ** (hoặc ◀ ▶ Cặp trước / sau): chọn cặp và tua thẳng tới frame chạm. **Phát cặp này** chạy từ 0,9 giây trước tới 1,1 giây sau lúc chạm, có tiếng.
- **Hình xem thử** ôm sát hai người đang chọn và vũ khí họ cầm. Nút **Toàn cảnh** = cả khung phim đúng như máy quay; bấm lại để nhìn sát (app nhớ lựa chọn). Hình đứng yên không vẽ chớp trắng và rung, vì đúng frame chạm chúng phủ mờ cả hình; bấm Phát thì vẫn có. Chỉ là cách nhìn trong bảng: phim và bản xuất không đổi.
- **Đổi phản ứng**: Đỡ / Né / Trúng đòn / Hụt. Người ra đòn giữ y nguyên từng mảnh ở mọi frame, không thêm hay bớt frame.
- **Kéo thẻ của cặp đang chọn**, bấm ±0,05 hoặc gõ giây chạm: cả cặp dời theo. Chỉ thời lượng frame đổi nên tiếng và tia lửa (gắn theo frame) đi cùng. Nhạc và giọng đứng yên.
- **Vướng mốc khoá**: bảng nêu đúng hai mốc vướng nhau, chạm vào từng mốc để tới đó, hoặc **Mở khoá rồi dời**. Không bao giờ tự bỏ khoá.
- Mỗi việc = 1 bước hoàn tác. Nút **↶ Hoàn tác** trong bảng chỉ lùi các việc vừa làm trong bảng.

## Cặp mốc lấy từ đâu
- Đoạn đánh 3D (🦶, 🥋 3D, 🕊): đọc thẳng từ keyframe, không phải ghép.
- Nhân vật 1 góc: **Ghép thêm cặp** ở frame đang xem, hoặc **Lấy … chỗ kiếm chạm nhau** (từ `kbScan` của 🗡 Kiếm và va chạm).
- Phản công: người vừa đỡ / né xong mà lấy đà đánh lại trong 0,6 giây (`GN_COUNTER`) thì tự ghi Phản công. Chọn nhãn khác được.

## Đổi phản ứng chạy ra sao
- **🦶 Đoạn có trọng lượng** (`gnGroundPlan` → `gnGroundWrite`): tính lại phần của người kia bằng `fgPlan` với điểm chạm cố định (`o.fix`), người kia tự bước để vừa đòn, rồi nối mượt vào chuyển động cũ ở hai đầu. Đế chân vẫn khoá.
- **Nhân vật 1 góc** (`gnFlatPlan` → `gnFlatWrite`): đặt cử chỉ phản ứng của 🥋 (`FC_RE`) đúng lúc chạm. Hụt = đứng yên ở dáng thủ.
- Tiếng, rung, chớp ở nhịp chạm đổi theo. Tia lửa và tiếng kim loại chỉ có khi hai lưỡi chạm thật.
- **Không bẻ tay, không kéo dài xương, không dời người ra đòn** để khớp hiệu ứng. Không vừa thì báo lý do và giữ nguyên phim, hoặc làm xong rồi báo chỗ còn lệch.

## Dữ liệu
Không có field riêng. Mốc ghi tay, nhãn và khoá ở `f.nh` (xem đầu `milestones.js`): cùng `b` = cùng lượt, `a` = nhãn. Phản ứng của đoạn 🦶 nằm ở `f.r3[g].ev.kind` và công thức `sg.d.beats`.

## Tự chọn phản ứng
Bật ngược, loạng choạng, giật mình, rụt đầu, giữ yên, kèm tiếng, rung, bụi, lá theo mốc: xem [tu-chon-phan-ung.md](tu-chon-phan-ung.md).

## Còn hạn chế
- Đoạn 🥋 3D và 🕊 không có trọng lượng (không khoá đế chân) chưa đổi phản ứng được ở đây: đổi trong bảng của đoạn đó.
- Nhân vật 1 góc: app không biết động tác nào chưa ghép. Nên ghép cả lượt trước và lượt sau.
- Đòn chém bằng vũ khí vốn nhắm vào lưỡi người đỡ: đổi sang Trúng đòn có thể lệch khoảng 18 px, bảng có báo.
- Trận Nguyệt Đấu V3 chưa nối, vì chưa có dữ liệu V3 trong app.
