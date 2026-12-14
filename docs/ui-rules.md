# Luật giao diện Frame Studio (theo quy ước bố cục của Moho và Adobe Animate)

> Nguyên văn của Quan (2026-12-14). Mọi tính năng mới và mọi lần sửa giao diện phải theo file này. Kế hoạch chuyển đổi: xem `docs/ROADMAP.md`.

Mục đích: người đã dùng Moho/Animate ngồi vào là biết thứ gì ở đâu; người mới chỉ thấy thứ cần cho việc đang làm.
Học theo CÁCH SẮP XẾP, không chép icon, màu, tên riêng hay hình dáng cửa sổ của họ.

## 1. Năm vùng cố định (không tính năng nào được tự tạo vùng mới)
| Vùng | Vị trí màn ngang | Màn dọc | Chỉ chứa |
|---|---|---|---|
| Thanh công cụ | trái | trái, thu hẹp | CÔNG CỤ tác động lên khung vẽ |
| Thanh tuỳ chọn | trên | trên, 1 hàng cuộn ngang | tuỳ chọn của công cụ ĐANG chọn |
| Khung vẽ | giữa | giữa | hình + tay nắm kéo trực tiếp |
| Bảng bên | phải, có tab | tấm trượt từ dưới | Thuộc tính · Layer · Kho |
| Dòng thời gian | dưới | dưới | frame, layer, âm thanh, camera |

## 2. Thanh công cụ
- Chỉ chứa công cụ, tối đa 10 nút nhìn thấy. Công cụ cùng họ gom thành 1 nút, chạm giữ để mở nhóm (vd. Bút/Tẩy/Hình; Chọn vùng/Khung 8 chấm/Kéo uốn).
- Hoàn tác, Làm lại: góc trên trái của thanh tuỳ chọn.
- Nút xem (Onion, Vừa khung, An toàn, Xoay, Lật, Ẩn công cụ): gom vào cụm cạnh `#zoomBox` ở góc khung vẽ.
- Layer, Kho, Thuộc tính là TAB của bảng bên, không phải công cụ.
- Menu, Dự án, trạng thái lưu, ☁: bên phải thanh tuỳ chọn.

## 3. Thanh tuỳ chọn
- Đổi công cụ thì đổi nội dung. Không hiện cỡ bút khi đang chọn nhân vật.
- Tối đa 8 điều khiển; phần còn lại vào nút "Thêm…" hoặc bảng Thuộc tính.
- Thứ tự cố định từ trái sang: kiểu → cỡ → độ đậm → màu → công tắc → Thêm….

## 4. Bảng bên
- 3 tab, luôn cùng thứ tự: **Thuộc tính** (của thứ đang chọn; không chọn gì = của frame) · **Layer** (MỘT danh sách layer duy nhất) · **Kho**.
- Mỗi nhóm trong bảng có tiêu đề gập mở được và nhớ trạng thái.
- Số: kéo ngang trên ô để đổi, chạm 2 lần để gõ. Mỗi thuộc tính diễn hoạt được có nút ◆ bên cạnh.

## 5. Dòng thời gian
- MỘT dòng thời gian, MỘT thanh tua. Các hàng từ trên xuống: Camera · các layer (cùng thứ tự với tab Layer) · Chữ · Âm thanh.
- Hàng gập mở được; hàng âm thanh hiện sóng âm.
- Ký hiệu chung: ◆ đặc = có keyframe, ◇ rỗng = chưa có, thanh nối 2 ◆ = đang nội suy, cờ = mốc, dải màu trên thước = vùng lặp.
- Các nút phát luôn ở giữa phía trên dòng thời gian: ⏮ ◀ ▶ ▶ ⏭ 🔁, kèm số frame và thời gian.
- Camera, âm thanh, chuyển cảnh chỉnh ngay trên hàng của chúng; không nằm trong công cụ "Chữ & FX".

## 6. Menu
- Chia nhóm theo thứ tự quen thuộc: **Tệp** (dự án, mở, ZIP, đồng bộ) · **Sửa** (hoàn tác, thay hàng loạt, gỡ hiệu ứng) · **Xem** (onion, an toàn, lưới, toàn màn hình) · **Chèn** (ảnh, video, âm thanh, nền, nhân vật) · **Nhân vật** (các xưởng, kho) · **Xuất** · **Trợ giúp** (hướng dẫn, phím tắt, cập nhật).
- Lệnh xoá nhiều dữ liệu nằm cuối nhóm, màu cảnh báo, tách bằng 1 vạch.
- Mỗi mục: 1 icon + tên ngắn + phím tắt bên phải. Không viết câu dài trong tên mục.

## 7. Không gian làm việc
- 3 chế độ, đổi bằng 1 nút ở trên: **Vẽ · Diễn hoạt · Dựng video**. Mỗi chế độ chỉ hiện công cụ, tab và hàng thời gian cần cho việc đó. Không tính năng nào bị xoá, chỉ ẩn.
- "Chế độ gọn" hiện có trở thành một không gian làm việc.

## 8. Thống nhất
- Một bộ icon SVG nét đơn, cùng độ dày. Emoji không được là icon duy nhất của nút (emoji hiện khác nhau trên từng máy).
- Một bảng từ: chọn 1 từ cho mỗi khái niệm và dùng ở mọi nơi (vd. chỉ "Layer" hoặc chỉ "Lớp"; chỉ "Hiệu ứng", không "FX"). Bảng từ ghi ở cuối file này.
- Màu và khoảng cách chỉ lấy từ biến CSS; không viết màu cứng trong `style="…"` của JS. Khoảng cách theo bội số 4 px.
- Trạng thái nút giống nhau ở mọi nơi: thường · đang bật · không dùng được (mờ, kèm lý do khi chạm).

## 9. Trợ giúp trên màn cảm ứng
- Mọi nút có tên ngắn nhìn thấy hoặc hiện khi chạm giữ. Không được để thông tin quan trọng chỉ nằm trong `title`.
- `title` tối đa 1 câu ngắn + phím tắt. Giải thích dài đưa vào dòng gợi ý của bảng hoặc bài học.
- Việc đang chờ người dùng làm gì thì hiện 1 dòng gợi ý ngay trên khung vẽ.

## 10. Giới hạn độ dày
- Một thanh: tối đa 8 điều khiển nhìn thấy. Một bảng: tối đa 6 hàng trước khi phải cuộn hoặc gập nhóm.
- Thêm nút mới vào thanh đã đầy thì phải chuyển 1 nút khác vào "Thêm…".

## 11. Phím tắt theo thói quen chung
- Giữ các phím đã có. Phím mới ưu tiên thói quen phổ biến của phần mềm hoạt hình: Space + kéo = di khung, `,` `.` = lùi/tới 1 frame, Enter = phát/dừng, Ctrl+Z / Ctrl+Shift+Z.

## 12. Cách chuyển đổi an toàn
- Làm từng vùng một, mỗi vùng 1 PR, theo thứ tự: Menu → Thanh công cụ → Thanh tuỳ chọn → Bảng bên → Dòng thời gian.
- GIỮ NGUYÊN `id` của các nút và bảng hiện có: 153 file test tìm nút theo `id`. Chỉ di chuyển phần tử, không đổi tên.
- Mỗi PR chạy toàn bộ test, đặc biệt `tests/test_smoke_tour.py` và `tests/test_ux_tablet.py`, ở cả màn ngang và dọc.
- Nút tối thiểu 42–44 px và các luật tablet trong `CLAUDE.md` vẫn giữ nguyên.

## Bảng từ
**Bản đề xuất (PR chuyển đổi Menu), chờ Quan duyệt.** Cột trái = từ dùng ở mọi nơi; cột phải = từ đang có trong app, sẽ đổi dần ở các PR chuyển đổi sau.

| Dùng | Không dùng nữa | Nghĩa |
|---|---|---|
| Layer | Lớp (khi nói về layer nhân vật/ảnh) | một hàng trong bảng Layer / dòng thời gian |
| Lớp vẽ | Lớp (Nét, Màu, Nền, Vẽ tay) | 4 lớp pixel/nét của 1 frame |
| Frame | Khung hình, khung (khi nói về frame) | 1 ô trên dòng thời gian |
| Khung vẽ | Khung, canvas | vùng giữa màn hình để vẽ |
| Keyframe | Khung chính, 🔑 khoá | frame đặt dáng; ◆ trên dòng thời gian |
| Tự chuyển | Tween, ∿, nội suy | frame app tự tính giữa 2 keyframe |
| Hiệu ứng | FX | 🌈, rung, chớp, lửa… |
| Chữ | Text, chữ & FX | |
| Nhân vật | Nhân vật ghép, puppet | layer có xương |
| Mảnh | Bộ phận (trong nhân vật) | 1 hình trong nhân vật; "Bộ phận" chỉ dùng cho 🧩 Kho bộ phận |
| Xương | Bone, khớp (khi nói về đoạn) | đoạn nối 2 khớp; "Khớp" = điểm xoay |
| Kho | Thư viện | 🧍 Kho nhân vật, 🧩 Kho bộ phận, 🎨 Kho hình |
| Xưởng | Workshop, màn hình riêng | 🦴 Xưởng ghép xương, ✏️ Xưởng vẽ xương, 🌄 xưởng nền dài |
| Dự án | Bài, project | 1 file làm phim |
| Xuất | Lưu ra, export | tạo video / GIF / PNG / ZIP |
| Hoàn tác / Làm lại | Undo / Redo, ↶ ↷ | |
| Onion skin | Bóng mờ frame | (giữ tên quen của phần mềm hoạt hình) |

