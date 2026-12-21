# Frame VL J1 · 🎛 Điều khiển khớp bằng lệnh

`src/js/puppet/joint-control.js`. Mở: Menu → Nhân vật → **Điều khiển khớp bằng lệnh**, 🔎 "điều khiển khớp".

## Ý tưởng
AI bên ngoài (ChatGPT, Gemini… người dùng tự hỏi) viết **lệnh chữ**, người dùng dán vào hộp thoại. Frame chỉ đọc lệnh và chạy offline, **không gọi API AI nào**. Nút 📋 Chép hướng dẫn cho AI chép sẵn bảng lệnh (`JC_HELP`) để dán cho AI.

## Lệnh (mỗi dòng 1 lệnh, hoặc cách nhau bằng `;`; có dấu / không dấu / tiếng Anh đều được)
| Lệnh | Làm gì |
|---|---|
| `nâng tay phải 15` / `hạ chân trái 10` | xoay đoạn trên của tay/chân sao cho đầu mút đi lên / xuống đúng số độ |
| `xoay cẳng tay trái -30` | cộng đúng số độ vào khớp đó (đầu, thân, cánh tay, cẳng tay, đùi, ống chân) |
| `hạ hông 20` (`nâng hông 10`) | gốc xuống / lên đúng số px, 2 bàn chân đứng yên (IK) |
| `khoá chân trái` / `mở khoá chân trái` | đầu mút được giữ đúng chỗ trong các lệnh sau |
| `với tay phải tới đối thủ vai` | IK bàn tay tới vai / đầu / ngực / hông của người gần nhất (hoặc tên người); xa quá thì báo còn cách bao nhiêu px |
| `sớm 3` / `muộn 2` | dời keyframe của người đó ở frame này sớm / muộn n frame |
| `giảm nghiêng 50%` / `nghiêng 0.5` | nhân góc nghiêng thân, chân giữ chỗ |
| `tăng lực 30%` / `lực 1.3` | phóng to chuyển động so với frame trước (trừ phần đã khoá) |
| `giữ 0.5` | thêm frame giữ đúng dáng trong 0,5 giây |

- Áp cho nhân vật chọn trong hộp thoại, ở các frame ☑ (chọn nhiều) hoặc frame đang xem; frame sửa thành keyframe của người đó (người khác không đổi).
- 📌 Ghim có sẵn (`pin`) cũng được tính là khoá. Góc bị kẹp theo 📐 Giới hạn góc, có báo.
- Có 1 dòng không hiểu thì báo đúng dòng đó và **không áp gì**.
- Cả lô lệnh = **1 bước hoàn tác**. 👁 Xem trước = áp thử + ảnh Trước / Sau + báo từng dòng; Huỷ = trả lại; ✓ Áp dụng = giữ.
- Gọi từ code: `jcRun(text, {rid, frames})` → `{ok, lines: [{t, ok, msg}], frames}`.

## Kiểm tra (`tests/test_vl_j1.py`)
8 lệnh mẫu của kế hoạch đo bằng số: nâng tay đi lên, xoay đúng 30°, hạ hông đúng 20 px và chân lệch 0 px, khoá chân không nhúc nhích, với tới vai (đứng gần: 0 px; đứng xa: báo), sớm 3 dời keyframe, giảm nghiêng 20° → 10°, tăng lực ×1,3, giữ 0,5 s thêm đúng số frame; lệnh sai không áp gì; tiếng Anh / không dấu; 1 bước hoàn tác; hộp thoại xem trước + Huỷ trả lại + Áp dụng giữ.

## Chưa làm
- "Tăng lực" chỉ phóng góc / vị trí so với frame trước, chưa đổi nhịp (dùng 🥁 Nhịp chiến đấu E3 cho phần đó).
- Lệnh theo tên mảnh tự đặt (không có vai trò) chưa hỗ trợ: bộ phận đọc theo vai trò tay/chân/đầu/thân.
