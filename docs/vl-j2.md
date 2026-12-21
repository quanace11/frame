# Frame VL J2 · 🩺 Kiểm tra chuyển động

`src/js/puppet/motion-check.js`. Mở: Menu → Nhân vật → **Kiểm tra chuyển động**, 🔎 "kiểm tra chuyển động".

## Báo lỗi gì (`MC_RULES`, thêm luật = thêm 1 hàm)
| Loại | Khi nào báo | 🔧 Sửa |
|---|---|---|
| 📐 `lim` Khớp vượt giới hạn | góc `r` ngoài 📐 Giới hạn góc (`jlRange`) | kẹp về giới hạn (`jlClampR`) |
| ⇄ `bend` Gập sai hướng | gối / khuỷu gập ngược phía mà đa số frame của nhân vật gập | IK đổi phía gập, đầu mút đứng yên (`ppIKDrag` flip) |
| 🦶 `slide` Chân trượt | bàn chân chạm đất ở 2 frame liền nhau mà dời > max(4 px, 1,5% chiều cao) | 1 chân: IK về chỗ cũ; cả 2 chân cùng trượt: dời cả người lại |
| 🎯 `hit` Đòn chưa chạm | điểm va chạm 🥋 (clip `kx` hit/block có toạ độ) cách bàn tay/chân gần nhất > 6% chiều cao | IK tới điểm chạm nếu với tới (≤ 98% sải tay) |
| 🗡 `prop` Vũ khí rời tay | chỗ cầm đang trong tay ở frame trước, frame này xa tay (không tính khi ⏸ bỏ gắn `tgo`) | chỉ báo (vàng) |
| 🎥 `cam` Ra khỏi camera | hộp nhân vật nằm hẳn ngoài khung camera (`camAt`), báo frame đầu mỗi đoạn | chỉ báo (vàng) |

- **Tới** = chọn frame, bật Ghép, vòng đỏ nét đứt đúng chỗ lỗi trên nhân vật (`mcDraw` trong `renderPP`).
- **🔧 Sửa** từng lỗi, hoặc **Sửa tất cả**: 1 bước hoàn tác, chạy lại kiểm tra (chân trượt sửa từ frame sớm nhất, lặp tới hết) rồi hiện **Trước N → Sau M** với ✓ Giữ / ↶ Huỷ.
- **✓ Cố ý** = cường điệu có chủ đích: ghi `f.pp[id].mok[loại] = 1` (trong tư thế nên undo / lưu / ZIP mang theo), lần sau không báo nữa, chỉ đếm "đã đánh dấu cố ý". Nhân vật có `jx` (cường điệu) thì lỗi giới hạn khớp ghi "có thể cố ý".
- Gọi từ code: `mcRun()` → `MC_OUT = {list, n, ex, marked, frames}`; `mcFixAll()`, `mcFixOne(e)`, `mcMarkOk(e)`.

## Kiểm tra (`tests/test_vl_j2.py`)
2 võ sĩ + kiếm, 8 frame. Phim sạch: 0 lỗi. Cài 6 loại lỗi (vượt góc, dời gốc, gập ngược gối, điểm chạm lệch, kiếm rời tay, camera zoom 4×) → đủ 6 loại đúng frame; Tới chọn đúng frame; ✓ Cố ý không báo lại; Sửa tất cả = 1 bước hoàn tác, 8 → 3 (còn kiếm + camera chỉ báo), hoàn tác trả lại; hộp thoại so sánh + Huỷ.

## Chưa làm
- Vũ khí rời tay và ra khỏi camera chưa tự sửa (cần chọn: gắn lại hay dời camera).
