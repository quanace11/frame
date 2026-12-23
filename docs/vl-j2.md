# Frame VL J2 · 🩺 Kiểm tra chuyển động

`src/js/puppet/motion-check.js`. Mở: Menu → Nhân vật → **Kiểm tra chuyển động**, 🔎 "kiểm tra chuyển động".

## Báo lỗi gì (`MC_RULES`, thêm luật = thêm 1 hàm)
| Loại | Khi nào báo | 🔧 Sửa |
|---|---|---|
| 📐 `lim` Khớp vượt giới hạn | góc `r` ngoài 📐 Giới hạn góc (`jlRange`) | kẹp về giới hạn (`jlClampR`) |
| ⇄ `bend` Gập sai hướng | gối / khuỷu gập ngược phía mà đa số frame của nhân vật gập | IK đổi phía gập, đầu mút đứng yên (`ppIKDrag` flip) |
| 🦶 `slide` Chân trượt | bàn chân chạm đất ở 2 frame liền nhau mà dời > max(4 px, 1,5% chiều cao) | 1 chân: IK về chỗ cũ; cả 2 chân cùng trượt: dời cả người lại |
| 🦶 `slide` (đế khoá 3D, `ckSole`) | nhân vật 🦶 Võ thuật: đế đang `lock` / `pivot` mà hình bàn chân lệch khỏi chỗ đã đặt (`fgMeasure`) > max(4 px, 1,5% chiều cao) | IK ống chân về chỗ đặt |
| 🔗 `gap` Khớp rời (`ckGap`) | đầu mảnh cách khớp của mảnh cha > max(4 px, 1% chiều cao), quá phần đầu tròn che được; 2 hình còn đè nhau ở chỗ khớp thì cho lệch tới 3% (vai 7%); bỏ qua mức vặn vai cố ý của 🦶 (`FG_SHOULDER`) | đưa mảnh về đúng khớp |
| ⚔ `pierce` Xuyên người (`ckPierce`) | đọc `kbThrough` của `blade-contact.js` khi có | mở `kbDialog` để chỉnh tay |
| 🎯 `hit` Đòn chưa chạm | điểm va chạm 🥋 (clip `kx` hit/block có toạ độ) cách bàn tay/chân gần nhất > 6% chiều cao | IK tới điểm chạm nếu với tới (≤ 98% sải tay) |
| 🗡 `prop` Vũ khí rời tay | chỗ cầm đang trong tay ở frame trước, frame này xa tay (không tính khi ⏸ bỏ gắn `tgo`) | chỉ báo (vàng) |
| 🎥 `cam` Ra khỏi camera | hộp nhân vật nằm hẳn ngoài khung camera (`camAt`), báo frame đầu mỗi đoạn | chỉ báo (vàng) |

- **Tới** = chọn frame, bật Ghép, vòng đỏ nét đứt đúng chỗ lỗi trên nhân vật (`mcDraw` trong `renderPP`).
- **🔧 Sửa** từng lỗi, hoặc **Sửa tất cả**: 1 bước hoàn tác, chạy lại kiểm tra (chân trượt sửa từ frame sớm nhất, lặp tới hết) rồi hiện **Trước N → Sau M** với ✓ Giữ / ↶ Huỷ.
- **✓ Cố ý** = cường điệu có chủ đích: ghi `f.pp[id].mok[loại] = 1` (trong tư thế nên undo / lưu / ZIP mang theo), lần sau không báo nữa, chỉ đếm "đã đánh dấu cố ý". Nhân vật có `jx` (cường điệu) thì lỗi giới hạn khớp ghi "có thể cố ý".
- Gọi từ code: `mcRun()` → `MC_OUT = {list, n, ex, marked, frames}`; `mcFixAll()`, `mcFixOne(e)`, `mcMarkOk(e)`.

## Kiểm tra (`tests/test_vl_j2.py`)
2 võ sĩ + kiếm, 8 frame. Phim sạch: 0 lỗi. Cài 6 loại lỗi (vượt góc, dời gốc, gập ngược gối, điểm chạm lệch, kiếm rời tay, camera zoom 4×) → đủ 6 loại đúng frame; Tới chọn đúng frame; ✓ Cố ý không báo lại; Sửa tất cả = 1 bước hoàn tác, 8 → 3 (còn kiếm + camera chỉ báo), hoàn tác trả lại; hộp thoại so sánh + Huỷ.

## 👁 Lớp xem kiểm tra (`motion-overlay.js`, `tests/test_lop_xem_kiem_tra.py`)
Mở: Menu → Xem → **Lớp xem kiểm tra**, 🔎 "lớp xem", nút 👁 trong hộp Kiểm tra chuyển động, hoặc "Tới chỗ đó" ở ✅ Kiểm tra của 🎬 Xuất video.
- Thanh `#ckBar`: ▼ Tiếp đất (elip dưới bàn chân đang chạm đất, `▼ 12` = tiếp đất ở frame 12) · 〰 Cổ tay · 🗡 Mũi vũ khí (vệt liền = đã qua, nét đứt = sắp tới, mỗi chấm = 1 frame) · khoảng xem ±0,5 / ±1 giây / cả cảnh · ◀ n frame lỗi ▶ · ✕. Vàng = trái, xanh = phải.
- Frame có lỗi: vòng đỏ trên khung, dấu đỏ ở dòng frame và thanh tua. 3 loại: trượt chân, khớp rời, xuyên người.
- Chỉ vẽ trong `render()`; mọi đường xuất đi qua `drawFrameFx` nên không bao giờ có lớp này (test so từng pixel). Không lưu vào dự án, không vào undo.

## Chưa làm
- Vũ khí rời tay và ra khỏi camera chưa tự sửa (cần chọn: gắn lại hay dời camera).
