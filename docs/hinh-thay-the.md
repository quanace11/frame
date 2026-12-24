# 🎭 Hình thay theo động tác (R6)

Mỗi góc của nhân vật có thêm hình riêng cho bàn tay, cả tay / cả chân hoặc **cả dáng**. App tự đổi đúng hình theo động tác và pha của đòn đánh, giữ nguyên chỗ đứng và thứ tự layer.

Hình tay khi cầm vũ khí, nhập nhiều PNG theo tên: xem [Kho bàn tay](kho-ban-tay.md).

## Dùng
1. Menu → Nhân vật → **🎭 Hình thay theo động tác** (hoặc 🔎 gõ "hình thay").
2. Tab **Hình**: chọn góc, chọn phần muốn thay (Bàn tay · Cả tay / cả chân · Cả dáng), **＋ Nạp ảnh**. Kéo dấu hồng = điểm neo, dấu cam = điểm chạm.
   - **Vẽ sẵn 6 kiểu tay**: nắm, xòe, lòng bàn tay, chỉ một ngón, kiếm chỉ, kết ấn, tô theo màu da của nhân vật. **＋ Tay trảo** là nút riêng: trảo không nằm trong bộ chung và app không bao giờ tự chọn, chỉ hiện khi bạn khóa hoặc đặt luật cho hình.
   - **Dựng 5 pose tạm từ xương**: co chân nhảy, đánh trên không, ngửa người chịu đòn, tiếp đất thấp, song chưởng. Đây là hình giữ chỗ, luôn có chữ "tạm".
3. Tab **Dòng thời gian**: đặt động tác, pha hoặc hình cho một đoạn frame. Đòn 3D tự ghi động tác và pha nên thường không cần.
4. Tab **Còn thiếu**: danh sách hình cần vẽ (góc, bên, điểm neo, cách vẽ, frame dùng) và ZIP khung mẫu. Vẽ đè lên khung mẫu, giữ cỡ ảnh và tên file, rồi **＋ Nạp nhiều ảnh đã vẽ**: app tự gán.
5. **✓ Áp dụng** = 1 bước hoàn tác. Trước đó dự án không đổi gì. Đặt đè đoạn đã đặt thì app hỏi.

## App chọn hình thế nào
1. Hình vẽ đúng góc, đúng bên.
2. Không có: bộ xương của **đúng góc đó**, kèm bàn tay thay, và báo thiếu.
3. Góc đang lật ngang: chỉ dùng hình có ô "Được dùng khi góc này lật ngang".

Không mượn hình của góc khác, không chép góc xoay giữa các góc, không nội suy số thứ tự hình.

## Dữ liệu
- Hình = 1 mục trong `p.alts` có `ps = {k, sh, acts, phs, side, at, ax, ay, hx, hy, fs, mir, tmp}`. Hình cả dáng / cả tay nằm ở mảnh giữ chỗ vô hình `p.psh`.
- Nhãn động tác: `key.ph` (đòn 3D ghi) hoặc `f.ps[nhân vật]` (người dùng đặt, ưu tiên hơn).
- Kết quả là lớp phủ trong tư thế: `pv` hình thay, `ph` mảnh bị giấu, `pm` chỗ đặt hình, `pf` vẽ trước. Không đè lên `v`, `h` của người dùng; bỏ nhãn là về như cũ.
- Dự án cũ không có các field này thì chạy như trước.

## API `window.FrameStudioPoses`
```js
const A = FrameStudioFight3D.listFighters().fighters[0].groupId;
await FrameStudioPoses.addHands(A);                          // 6 kiểu chung; trảo: addHands(A, {shapes: ['claw']})
await FrameStudioPoses.addTemporaryPoses(A);
const { missing } = FrameStudioPoses.listMissing(A, { all: true });
const m = missing.find(q => q.kind === 'pose');
const t = FrameStudioPoses.template(A, { angle: m.angle, kind: m.kind, shape: m.shape, side: m.side });
await FrameStudioPoses.assign(A, { angle: m.angle, kind: m.kind, shape: m.shape, side: m.side, image: t.image, fromTemplate: true });
await FrameStudioPoses.setFrames(A, [S.frames[0].id], { action: 'guard', rightHand: 'sword' });
```
Còn có `help getSchema listPictures getFrame previewImage remove clearFrames`. Mỗi lệnh ghi = 1 bước hoàn tác. Ghi đè nhãn cần `{overwrite: true}`.

## Giới hạn
- Bàn tay chỉ thay riêng được khi góc đó có mảnh Bàn tay rời.
- Pose tạm chụp từ bộ xương nên nét chỗ khớp không đẹp bằng hình vẽ thật.
- Hình cả dáng là 1 hình phẳng: trong lúc hiện, tay chân không cử động riêng.

## Kiểm thử
`tests/test_hinh_thay_the.py`
