# Lộ trình Frame Studio (cập nhật 2026-12-15)

File này giữ **mọi việc còn phải làm**, theo thứ tự. Làm xong việc nào thì đánh dấu ✓ và ghi số PR.

## Hướng phát triển 2.5D

Xem [tổng quan trong README](../README.md) và [kế hoạch triển khai 2.5D](2.5d.md). Bắt đầu bằng cảnh chuẩn và phép chiếu mặt sàn. Khi hoàn thành từng mốc, ghi số PR vào danh sách trong kế hoạch.

## Thứ tự làm hiện tại

**Giai đoạn 2 (sau 14 việc của [2.5d-chia-viec.md](2.5d-chia-viec.md)):** [backlog biên đạo võ thuật](giai-doan-2-vo-thuat.md), Quan ghi 2026-12-20.

**Luật giao diện** (`docs/ui-rules.md`, Quan gửi 2026-12-14) áp dụng cho MỌI tính năng từ nay. Chuyển giao diện hiện có sang 5 vùng = 5 PR theo thứ tự Menu → Thanh công cụ → Thanh tuỳ chọn → Bảng bên → Dòng thời gian (giữ nguyên `id`). Thời điểm làm (Quan chốt 2026-12-14): **ngay sau đợt 1, trước đợt 2**.
  - ✓ 1/5 Menu: PR #159 (`ui/icons.js` bộ icon SVG, `ui/menu.js` 7 nhóm, Cài đặt gập, bảng từ đề xuất trong `docs/ui-rules.md`, `tests/test_menu_nhom.py`).
  - ✓ 2/5 Thanh công cụ: PR #160 (thanh trái chỉ còn 9 công cụ + Thu gọn; Đổ màu + Hút màu chung 1 ô `ui/tool-groups.js`, giữ / chuột phải = chọn; ↶ ↷ đầu thanh trên; Onion, Vừa khung, An toàn, Xoay, Ẩn công cụ thành cột cạnh − 100% +; Menu lên thanh trên; giữ nút chỉ có icon = hiện tên; sửa: Đổ màu ở iPad dọc đẩy cả app sang ngang; `tests/test_thanh_cong_cu.py`). Còn 🗂 Layer trên thanh trái: thành tab ở bước 4/5.
  - ✓ 3/5 Thanh tuỳ chọn: PR #161 + sửa màn ngang PR này (thanh trên = ↶ ↷ | `#topOpts` chỉ tuỳ chọn của công cụ đang chọn (`ui/options-bar.js`, `#top[data-ctx]`), kiểu → cỡ → độ đậm → màu → lớp/hình/vẽ trong vùng → Thêm… | `#topRight` Dự án, lưu, ☁, Menu; Ghép không hiện cỡ bút trừ khi ✎ Vẽ lại mảnh; Đối xứng, Hút nét, Lực nhấn, 🚀 Làm nhanh, 🎨 Kho hình vào "Thêm…"; màn dọc 1 hàng cuộn ngang (trước 4–5 hàng); `tests/test_thanh_tuy_chon.py`).
  - ✓ 4/5 Bảng bên: PR #163 (`#lyrPanel` thành bảng 3 tab Thuộc tính · Layer · Kho, `ui/side-panel.js`; nút "Bảng" `#lyrBtn` từ thanh công cụ lên thanh trên; màn ngang cột phải (bảng Ghép sang trái ở màn ngang rộng), màn dọc tấm trượt từ dưới; Thuộc tính: X/Y/Cỡ/Xoay của layer + ◆ keyframe, Thời lượng frame, số kéo ngang / chạm 2 lần để gõ, nhóm gập nhớ trạng thái; Kho: 🧍 nhân vật, 🧩 bộ phận, 🎨 hình (`#assetBtn` từ Thêm… vào đây), 🏞 nền; `tests/test_bang_ben.py`). Còn lại cho sau: nút lớp vẽ trên thanh tuỳ chọn (Nền/Màu/Nhân vật/Ghép/Nét) vẫn giữ vì là "vẽ vào lớp nào" của công cụ vẽ; bảng Ghép, Chữ & FX chưa gộp vào Thuộc tính.
  - ✓ 5/5 Dòng thời gian: PR này (nút phát chung ⏮ ◀ ▶ ▶ ⏭ 🔁 1× + "frame n/N" + thời gian đang ở / độ dài phim ở đầu thanh frame, `timeline/transport.js`; thanh frame 1 hàng ở mọi màn hình (nút việc frame cuộn ngang, hay dùng trước: ＋ Frame trống, Nhân bản, Vẽ giữa, Chọn nhiều, Xoá; rồi 🗂 Layer, 🎚 Âm thanh…), iPad ngang 1366 lấy lại ~90 px cho khung vẽ; Dòng layer xếp hàng 🎥 Camera · layer · Vẽ tay · Nền · 🔤 Chữ · 🔊 Âm thanh, ◆ = keyframe, chạm hàng Camera = tab Camera, chạm hàng Âm thanh = mở 🎚; sửa: hàng dưới của Dòng layer bị cắt khi có nhiều hàng; `tests/test_dong_thoi_gian.py`). Còn lại cho sau: dòng 🎚 Âm thanh vẫn là bảng riêng (thước theo giây) dưới Dòng layer; chỉnh camera/chuyển cảnh ngay trên hàng; hàng gập mở; không gian làm việc Vẽ · Diễn hoạt · Dựng video.

1. **Brief 7 tính năng** (mục II bên dưới), làm trước theo đúng thứ tự trong brief:
   sửa nhỏ → 1 📈 Đồ thị chuyển động → 2 🌧 Hạt → 3 📤 Xuất thêm định dạng → 4 🧩 Dự án mẫu + phân cảnh → 5 💬 Phụ đề từng chữ → 6 🔀 Biến hình nét → 7 🧠 Xương thông minh.
2. Sau đó **brief đợt 2** (mục III): 8 → 9 → 10 → 11 → 12 → 13 → 14 → 15 → 16. Trước mỗi mục sẽ rà code và báo phần đã có.
3. Sau đó **brief đợt 3** (mục III-b): 17 → 18 → 19 → 20 → 21 → 22 → 23 → 24 → 25 → 26.
4. Sau đó **brief đợt 4** (mục III-c): 27 → 28 → 29 → 30 → 31 → 32 → 33 → 34 → 35 → 36.
5. Sau đó **brief đợt 5** (mục III-d): 37 → 38 → 39 → 40 → 41 → 42 → 43 → 44 → 45 → 46. Ghi chú: 43 phần góc nhìn đã có ở A3 (🔄 Góc nhìn, PR #150); 46 cần khoá Gemini trả phí (hiện khoá của Quan chưa dùng được) nên làm sau cùng, luôn có lối chia cảnh bằng tay.
6. Sau đó **brief đợt 6** (mục III-e): 47 → 48 → 49 → 50 → 51 → 52 → 53 → 54 → 55 → 56.
7. Sau đó **brief đợt 7** (mục III-f): 57 → 64.
8. Rồi làm tiếp **lộ trình Võ Lâm** (mục I), bắt đầu từ B1.

**Tình trạng 2026-12-15:** các bước 1–8 ở trên đã xong (brief đợt 1–7 và lộ trình Võ Lâm, PR tới #234). Mục duy nhất của các brief còn mở là **43 👥 Bảng diễn viên** (phần nhiều góc nhìn đã có ở 🔄 Góc nhìn). Việc tiếp theo nằm ở **mục IV** (từ bản đánh giá 2026-12-15), làm từ trên xuống, mỗi việc 1 PR.

---

## I. Lộ trình Võ Lâm (A–H), phần chưa làm

Đã xong: A1 Hồ sơ gốc + phiên bản (PR #149) · A2 Bộ đồ + bộ biểu cảm, A3 Góc nhìn, A4 Bảo vệ hình (PR #150).

Luật riêng: **dự án cũ luôn phải mở được** (chuyển dữ liệu + test tương thích). Mỗi tính năng làm xong thì tự đánh giá, quay video thử trên iPad, sửa chỗ khó dùng rồi mới báo.

- [x] **A3b** Lưu cả nhóm góc nhìn vào 1 hồ sơ trong 🧍 Kho. (💾 Lưu hỏi "Lưu cả N góc"; thêm từ kho = nhóm 🔄 Góc mới, chỉ Chính diện hiện. Bản nhiều góc không nối 📋 hồ sơ phiên bản.)
- [x] **B1 Thư viện chuyển động** — ✓ xong (`puppet/motion-lib.js`, `tests/test_thu_vien_chuyen_dong.py`; chiêu kiếm chỉ cử động tay, chưa có đạo cụ kiếm): 7 nhóm (Cơ bản, Hội thoại, Hài, Võ thuật, Kiếm, Khinh công, Cảm xúc) + bộ võ hiệp (đấm, đá, đỡ, né, rút kiếm, chém, đâm, nhảy, đáp, té, giật mình, run). Gộp ⭐ Chuyển động của tôi + 🎭 hành động của nhân vật vào cùng 1 hộp.
- [x] **B2 Trộn chuyển động** (nối 2 chuyển động mượt, chồng 1 chuyển động lên 1 phần cơ thể).
- [x] **B3 Chuyển động phụ** (tóc, tay áo, râu lắc theo) — ✓ `puppet/secondary.js`, hàng 🎐 Lắc theo ở Thuộc tính của mảnh con, `tests/test_chuyen_dong_phu.py`.
- [x] **C1 Hiệu ứng chiến đấu** (vệt chém, chưởng, va chạm, khói, rung).
- [x] **C2 Biên đạo chiến đấu** (chuỗi chiêu 2 nhân vật, đánh – đỡ – phản đòn) — ✓ `puppet/fight-choreo.js`, nút 🥋 Đánh nhau… ở hàng Cử chỉ + Menu → Nhân vật, `tests/test_bien_dao_chien_dau.py`.
- [x] **D1–D3 Thoại + diễn xuất** — ✓ `audio/dialogue.js` (nút 🎭 Diễn theo lời thoại… tab 🎵, Menu → Nhân vật / Xuất → Phụ đề SRT, `tests/test_thoai_dien_xuat.py`): nhép miệng theo vần tiếng Việt từ 💬 Phụ đề, tự đổi biểu cảm theo câu (bộ 😀 đặt tên Vui/Buồn/Tức/Ngạc nhiên/Bình thường hoặc mặt ✏️ Xưởng vẽ xương), xuất .srt. Kịch bản → cảnh đã có ở 46 (🤖 Từ kịch bản ra bảng phân cảnh). Chưa có: nhận dạng giọng nói tự động (vẫn dán lời rồi app chia chữ).
- [x] **F1–F3 Cấu trúc phim** — ✓ `timeline/structure.js` (Menu → Xem → Cấu trúc phim, `tests/test_cau_truc_phim.py`): Phim + Tập (`S.ser`, mỗi tập 1 dự án) → 📚 Hồi (`f.act`) → 🎬 Cảnh → 📷 Shot (`f.shot`), cây có thời lượng, chạm = tới, 🎥 tự chia shot ở chỗ camera cắt, ✂ Xuất một đoạn theo hồi / shot.
- [x] **E1–E2 Bối cảnh + đạo cụ tương tác** — ✓ `assets/props.js` (Kho → Hình → 🗡 Đạo cụ, Menu → Chèn → Đạo cụ + bối cảnh, `tests/test_dao_cu.py`): 13 đạo cụ vẽ bằng code (kiếm, đao, gậy, quạt, chén trà, bình rượu, đèn lồng, cuộn giấy, bàn, ghế đẩu, tảng đá, bụi tre, bảng gỗ); thả lên nhân vật = cầm trong tay gần nhất; Thuộc tính → 🤲 Cầm bằng / ⬇ Thả rơi / ✋ Buông tại chỗ (1 bước hoàn tác). Bối cảnh = đạo cụ lớn làm layer + 🎥 Độ sâu để đưa ra tiền cảnh. Chưa có: ném theo đường bay (dùng ⚙ Thả rơi sau khi buông).
- [x] **G Quản lý dự án/asset, kiểm tra trước khi xuất, sao lưu tự động** — ✓ `project/assets.js` (Menu → Tệp → 📦 Tài nguyên dự án, `tests/test_tai_nguyen.py`): liệt kê layer/nhân vật (số mảnh, số frame hiện), nền, nền dài, âm thanh, video, font riêng; 🧹 Dọn thứ không dùng (1 bước hoàn tác), 📍 Tới layer, 🕘 Sao lưu ngay + Bản trước, tóm tắt ✅ Kiểm tra trước khi xuất. Kiểm tra trước khi xuất (✅ preflight) và sao lưu tự động 10 phút (🕘 history) đã có từ trước.
- [x] **H** Xuất 24/25/60 fps, 4K, từng cảnh / hàng loạt, xuất tiếp khi bị ngắt. (`export/quality.js`: hàng Khung/giây + Độ nét trong hộp Xuất video; Menu → Xuất → Xuất từng cảnh, nhớ cảnh đã xong. 2K/4K phóng mượt từ cỡ dự án, cần ⚡ Xuất nhanh.)
- [x] **5 xưởng**: biểu cảm hài, biến dạng hài (có giới hạn), hiệu ứng võ thuật mẫu, đạo diễn (cỡ cảnh/bố cục), âm thanh hài. (😜 `assets/gag-face.js`, 🤪 `puppet/gag-deform.js`, 🎬 `fx/director.js`, 🤡 `fx/gag-sound.js`; ⚔ võ thuật mẫu = C1 ⚔ Kho → Võ thuật + C2 🥋 Biên đạo chiến đấu. `tests/test_xuong_hai.py`)

---

## II. Brief: 7 tính năng mới cho Frame Studio (nguyên văn của Quan, 2026-12-14)

### 0. Luật chung (đọc CLAUDE.md của repo trước)
- Mỗi tính năng = 1 file mới `src/js/<nhóm>/<tên>.js` + 1 dòng `<script>` trong `src/index.html`. Không `import/export`, không thư viện, không CDN: app phải chạy offline.
- Chữ trên giao diện bằng tiếng Việt. Không dùng `alert`/`confirm`: dùng `modal()`, `toast()`, `progress()`.
- Tablet trước: nút tối thiểu 42–44 px, chạy được ở màn ngang và dọc, kéo bằng Pointer Events.
- KHÔNG thêm nút vào thanh công cụ chính (vừa được dọn gọn). Đặt tính năng vào bảng/tab đang có hoặc Menu.
- Undo: thay đổi nhẹ gọi `scheduleSave()`; pixel và nét vector phải tự `pushEntry`.
- Field mới của frame: thêm vào `H_FKEYS`, `saveProject`/`loadProjectData`, xuất/nhập ZIP. Field mới của mảnh puppet: thêm qua `ppPartMeta`.
- Tạo frame mới chỉ qua `frameCopyOf` + `insertFrames`.
- Dự án cũ (không có field mới) phải mở được như trước.
- Mỗi tính năng có `tests/test_<tên>.py` (mẫu `tests/test21.py`, cổng riêng, dòng cuối `ERR []`). Lint sạch.
- Không chép icon, tên gọi, bố cục hay định dạng file của Moho/Adobe Animate. Chỉ học ý tưởng.
- Làm từng tính năng trong 1 PR riêng. Trước khi code, đọc phần code liên quan và báo lại nếu đề xuất dưới đây không khớp code thật.

### Thứ tự làm
1 Đồ thị chuyển động → 2 Hạt → 3 Xuất thêm định dạng → 4 Dự án mẫu → 5 Phụ đề → 6 Biến hình nét → 7 Xương thông minh (bản nhỏ).

### 1. 📈 Đồ thị chuyển động (curve editor) — ✓ PR #152 (ease-curve.js, test_do_thi_chuyen_dong)
- **Mục tiêu:** chỉnh tốc độ giữa 2 keyframe bằng đường cong, thay vì chỉ chọn kiểu có sẵn.
- **Giao diện:** trong bảng keyframe đang có, cạnh chỗ chọn kiểu ease, thêm nút "📈 Tự chỉnh". Mở một bảng trượt từ dưới lên: hàng trên là 6 nút mẫu to (Đều, Chậm dần, Nhanh dần, Mềm 2 đầu, Nảy, Vượt rồi lùi); bên dưới là ô vuông ~240 px có đường cong và 2 chấm kéo được (chấm ≥ 40 px); một chấm tròn chạy lặp theo đường cong để xem thử. Nút "Dùng cho mọi keyframe đã chọn".
- **Dữ liệu:** `f.ppEase` hiện là chuỗi (vd. `'inout'`). Cho phép thêm dạng `{ c: [x1, y1, x2, y2] }` (cubic-bezier) và 2 tên mới `'bounce'`, `'over'`. Chuỗi cũ giữ nguyên nghĩa.
- **Cách làm:** tìm 1 hàm duy nhất đang đổi `ppEase` thành hệ số t (keyframes.js) và mở rộng ở đó, để phát, xuất video và ảnh nhỏ cùng dùng. Giải bezier bằng Newton 5 bước + chia đôi dự phòng.
- **Xong khi:** phát và video xuất ra giống nhau; dự án cũ không đổi; undo được.

### 2. 🌧 Hạt (mưa, tuyết, bụi, confetti, tia sao) — ✓ PR #153 (particles.js, test_hat)
- **Mục tiêu:** thả hiệu ứng hạt lên một đoạn frame.
- **Giao diện:** thêm 1 nhóm trong bảng 🌈 Hiệu ứng đang có: 5 ô mẫu có hình xem trước, 3 thanh kéo (Số lượng, Tốc độ, Hướng gió), nút "Áp cho cả cảnh". Chấm nhỏ trên ảnh frame báo frame có hạt.
- **Dữ liệu:** field frame mới `f.pt = { k, n, sp, wind, seed }`.
- **Cách làm:** theo mẫu `fx/fire.js`. Vị trí hạt tính thuần từ `seed` + thời gian của frame (không lưu trạng thái, không `Math.random()` lúc vẽ), để tua, phát và xuất video ra cùng một hình. Hạt vẽ bằng code, không dùng ảnh.
- **Xong khi:** tua tới frame bất kỳ thấy đúng hình như khi phát tới đó; gỡ được bằng 🧹 gỡ hiệu ứng (`fx-clear.js`).

### 3. 📤 Xuất thêm định dạng — ✓ PR #154 (export-formats.js, test_xuat_dinh_dang)
- **Mục tiêu:** GIF và chuỗi PNG (ZIP) ngoài MP4.
- **Giao diện:** trong hộp thoại xuất video đang có, thêm hàng chọn "Định dạng: MP4 · GIF · Chuỗi PNG". GIF có thêm chọn cỡ (480/720) và fps (10/12/15), hiện ước tính dung lượng.
- **Cách làm:** dùng lại đúng hàm vẽ frame của xuất video. GIF: tự viết bộ mã hoá (bảng 256 màu + LZW) trong 1 file, chạy theo lô có `progress()`. PNG: dùng `project/zip.js`. WebM nền trong suốt: chỉ làm nếu trình duyệt hỗ trợ thật, kiểm tra trước, không được thì bỏ.
- **Xong khi:** file GIF mở được, đúng số frame và thời lượng; huỷ giữa chừng không treo app.

### 4. 🧩 Dự án mẫu + bảng phân cảnh — ✓ PR #155 (templates.js, test_mau_phan_canh)
- **Mục tiêu:** người mới có video đầu tiên trong vài phút.
- **Giao diện:** hộp thoại "Dự án mới" thêm hàng thẻ mẫu (vd. "Mở đầu 3 giây", "Hỏi – đáp", "Pha bóng hài"), mỗi thẻ có ảnh nhỏ và số giây. Thêm chế độ xem "🎬 Phân cảnh" trong 📁/🎬 cảnh: lưới thẻ cảnh, kéo đổi thứ tự, chạm để ghi chú 1 dòng.
- **Dữ liệu:** mẫu là hàm dựng dự án bằng code (frame, cảnh, chữ, camera) với nhân vật mẫu vẽ bằng code đã có. Ghi chú cảnh lưu trong `f.scene` (kiểm tra cấu trúc hiện tại).
- **Xong khi:** tạo từ mẫu → bấm Phát chạy ngay; không nhúng asset có bản quyền.

### 5. 💬 Phụ đề từng chữ — ✓ PR #156 (subtitles.js, test_phu_de_tung_chu)
- **Mục tiêu:** chữ hiện theo giọng nói, kiểu Shorts.
- **Giao diện:** nút "💬 Phụ đề" trên clip giọng nói ở 🎚 dòng âm thanh. Bước 1: dán lời thoại. Bước 2: app tự chia chữ theo các khoảng lặng của âm thanh. Bước 3: người dùng sửa bằng cách phát và chạm nhịp từng chữ, hoặc kéo mép từng ô chữ trên dòng thời gian. Chọn 3 kiểu: từng chữ, từng câu, chữ đang nói đổi màu.
- **Dữ liệu:** `S.audio.subs = [{ t0, t1, text }]` + kiểu hiển thị; vẽ bằng hệ thống chữ đang có (font Bangers), trong vùng an toàn Shorts.
- **Cách làm:** bản 1 KHÔNG nhận dạng giọng nói (Web Speech API cần mạng và không đọc được file âm thanh). Dò khoảng lặng bằng năng lượng âm thanh (dữ liệu của `audio/waveform.js`). Nhận dạng tự động bằng model ONNX là bản 2, cần chủ dự án duyệt vì model nặng.
- **Xong khi:** phụ đề có trong MP4 xuất ra, khớp thời gian với lúc phát.

### 6. 🔀 Biến hình nét (shape morph) — ✓ PR #157 (morph.js, test_bien_hinh_net)
- **Mục tiêu:** một nét vector ở frame A chuyển mượt thành nét ở frame B.
- **Giao diện:** ở công cụ Sửa nét: chọn nét ở frame A → nút "🔀 Biến thành…" → app nhảy sang frame đích, chạm nét đích → chọn số frame giữa (2–12) → xem thử → "Tạo".
- **Cách làm:** lấy mẫu lại 2 nét về cùng N điểm theo độ dài, xoay điểm bắt đầu của nét kín cho khớp nhất, nội suy vị trí, độ dày và màu. Frame giữa tạo bằng `frameCopyOf` + `insertFrames` (1 bước undo). Xem `vector/motion.js` để dùng lại phần nội suy đã có.
- **Giới hạn bản 1:** 1 nét ↔ 1 nét; khác số nét thì báo bằng `toast`.

### 7. 🧠 Xương thông minh (bản nhỏ) — ✓ PR #158 (smart-bones.js, test_xuong_thong_minh)
- **Mục tiêu:** xoay 1 xương điều khiển là nhiều mảnh tự đổi theo (vd. quay đầu, gập khuỷu tay đẹp).
- **Giao diện:** trong 🦴 Xưởng ghép xương thêm tab "🧠 Thông minh". Trình tự 3 bước có số: (1) chọn mảnh điều khiển; (2) "Đặt dáng đầu" tại góc hiện tại; (3) xoay tới góc cuối, chỉnh các mảnh khác, bấm "Đặt dáng cuối". Sau đó có thanh trượt thử 0–100%. Danh sách các xương thông minh có nút bật/tắt và xoá.
- **Dữ liệu:** `S.pp.smart = [{ id, name, ctl: partId, a0, a1, d: { partId: { dx, dy, rot, sx, sy, alt } } }]`, lưu cùng dự án, ZIP và Kho nhân vật.
- **Cách làm:** tại 1 chỗ duy nhất nơi tư thế của frame được tính ra để vẽ (đường vào `drawPuppet`), tính `t = clamp((góc ctl − a0) / (a1 − a0), 0, 1)` rồi cộng `d × t` vào từng mảnh; `alt` đổi hình khi `t ≥ 0.5`. Không ghi kết quả vào `f.pp`, để keyframe của người dùng không bị đổi.
- **Giới hạn bản 1:** 2 đầu mút, chỉ vị trí/xoay/co giãn/đổi hình, chưa uốn lưới.
- **Rủi ro:** đụng `puppet.js`. Phải chạy toàn bộ test puppet; dự án không có `smart` phải vẽ y như cũ.

### Sửa trước khi làm tính năng (nhỏ) — ✓ PR #151 (test_luu_an_toan)
- `src/js/app/pwa.js:10`: "Tải lại ngay" phải `await saveProject()` rồi mới tải lại.
- `src/js/project/persistence.js:11, :48`: thêm `tx.onabort` để promise không treo.
- `tools/build.py:98-99`: file `.wasm` và model cache mãi mãi; đưa phiên bản vào tên cache khi nâng cấp onnxruntime.

---

## III. Brief đợt 2: 9 tính năng theo cách làm của Moho / Adobe Animate (nguyên văn của Quan, 2026-12-14; làm SAU khi xong đợt 1)

Áp dụng "0. Luật chung" của brief đợt 1. Mỗi mục: đọc code liên quan trước, nếu tính năng đã có thì chỉ báo lại và cải thiện phần còn thiếu.

### Thứ tự làm
A (dễ dùng, làm trước): 8 → 9 → 10.  B (vẽ): 11 → 12.  C (xương và chuyển động): 13 → 14 → 15 → 16.

### A. Dễ dùng

#### 8. 🎛 Bảng thuộc tính theo ngữ cảnh (như Properties của Animate) — ✓ PR #165 (props-panel.js, test_bang_thuoc_tinh)
- **Vấn đề:** mỗi tính năng có bảng riêng, người mới không biết chỉnh ở đâu.
- **Mục tiêu:** chạm vào thứ gì thì MỘT bảng hiện đúng các thuộc tính của thứ đó.
- **Giao diện:** một bảng cố định (bên phải ở màn ngang, trượt từ dưới ở màn dọc), tiêu đề đổi theo thứ đang chọn:
  - Mảnh nhân vật: vị trí, xoay, co giãn, độ mờ, hình thay thế, trước/sau.
  - Nét vector: màu, độ dày, tô trong.
  - Chữ: nội dung, cỡ, màu, kiểu động.
  - Frame (không chọn gì): thời lượng, camera, hiệu ứng, chuyển cảnh.
  Mỗi thuộc tính có nút ◆ nhỏ bên cạnh = "đặt keyframe cho riêng thuộc tính này". Số chỉnh bằng kéo ngang trên ô số (không cần bàn phím).
- **Cách làm:** bảng KHÔNG chứa logic mới: chỉ gọi các hàm sửa đã có của từng tính năng. Một hàm `propsFor(selection)` trả về danh sách hàng `{ nhãn, kiểu, get, set }`; bảng vẽ từ danh sách đó. Bảng cũ vẫn giữ, mở từ nút "Thêm…" ở cuối bảng.
- **Xong khi:** chọn 4 loại trên đều hiện đúng hàng; mọi chỉnh sửa undo được.

#### 9. 📚 Một Kho chung có tìm kiếm (như Library của Animate) — ✓ PR #166 (library.js, test_kho_chung)
- **Vấn đề:** đang có nhiều kho riêng (Kho hình, Kho nhân vật, Kho bộ phận, nền vẽ sẵn, chuyển động đã lưu, symbol). Tôi không thấy ô tìm kiếm ở kho nào.
- **Giao diện:** một cửa "📚 Kho" với các tab: Nhân vật · Bộ phận · Hình · Nền · Chuyển động · Symbol. Trên cùng có ô tìm theo tên, hàng "Dùng gần đây" và nút ⭐ yêu thích. Kéo thẻ từ kho thả thẳng vào khung vẽ (chạm 1 lần vẫn dùng được như cũ).
- **Cách làm:** chỉ là lớp vỏ: mỗi tab gọi hàm liệt kê/hiển thị của kho cũ. "Gần đây" và ⭐ lưu trong IndexedDB theo máy, không lưu trong dự án.
- **Xong khi:** mọi thứ trước đây thêm được từ kho cũ đều thêm được từ Kho chung; lối vào cũ vẫn chạy.

#### 10. 🏷 Mốc trên dòng thời gian + vùng lặp — ✓ PR #167 (markers.js, test_moc_vung_lap)
- **Mục tiêu:** đánh dấu chỗ quan trọng và phát lặp một đoạn để chỉnh (Animate: frame label; Moho: marker).
- **Giao diện:** chạm giữ trên thước thời gian → "🏷 Thêm mốc" (tên + màu). Mốc hiện là cờ nhỏ trên dòng frame và dòng âm thanh; chạm cờ để nhảy tới. Kéo 2 tay nắm trên thước để đặt vùng lặp; nút Phát chỉ phát trong vùng đó khi bật 🔁.
- **Dữ liệu:** `S.marks = [{ id, at: frameId, name, col }]` (gắn theo id frame để không lệch khi chèn/xoá frame). Vùng lặp là trạng thái giao diện, không cần lưu.
- **Kiểm tra trước:** `audio/beats.js` đã có mốc nhịp nhạc và đã có "lặp chu kỳ"; dùng lại cách vẽ, đừng làm cái thứ hai.

### B. Vẽ

#### 11. ⬛ Công cụ hình cơ bản + tô chuyển màu — ✓ PR #168 (shapes.js, test_cong_cu_hinh; kiểu hình chọn ở thanh tuỳ chọn, chuyển màu ở hộp "Tô" trên thanh tuỳ chọn thay cho tab trong bảng màu)
- **Kiểm tra trước:** tôi không thấy công cụ hình riêng; `strokes.js` có nhắc tới ellipse.
- **Giao diện:** một nút "Hình" trong nhóm bút, chạm giữ để chọn: Đường thẳng · Chữ nhật · Bo góc · Tròn/Elip · Đa giác · Sao. Kéo để vẽ; kéo thêm ngón thứ 2 = giữ tỉ lệ vuông/tròn. Hình tạo ra là nét vector (sửa được bằng Sửa nét).
  Tô chuyển màu: trong bảng màu thêm tab "Chuyển màu" (thẳng / tròn, 2–3 điểm màu); sau khi tô, kéo một thanh có 2 chấm trên hình để đổi hướng.
- **Dữ liệu:** thêm kiểu tô cho nét vector, vd. `fill: { g: 'lin' | 'rad', stops: [[0, màu], [1, màu]], x0, y0, x1, y1 }`. Chuỗi màu cũ giữ nguyên nghĩa.
- **Xong khi:** hình và chuyển màu có trong ảnh nhỏ, khi phát và trong video xuất ra.

#### 12. 🎨 Màu theo bản thể (tint cho symbol/nhân vật) — ✓ PR #169 (color-fx.js, test_mau_ban_the; cho cả layer nhân vật, chưa làm từng mảnh riêng)
- **Mục tiêu:** dùng 1 nhân vật cho nhiều "vai" khác màu mà không vẽ lại (Animate: Color Effect).
- **Giao diện:** trong bảng thuộc tính của nhân vật/symbol: Độ mờ, Độ sáng, Nhuộm màu (chọn màu + mức %). Có nút ◆ để đổi màu theo thời gian (vd. nhân vật đỏ mặt dần).
- **Dữ liệu:** trong tư thế của frame, vd. `{ a, br, tint: [màu, mức] }` cho cả nhân vật hoặc từng mảnh.
- **Cách làm:** áp khi vẽ (canvas tạm + `source-atop`), không sửa canvas của mảnh (luật snapshot undo). Nhớ cache theo khoá (màu, mức) vì tablet yếu.
- **Kiểm tra trước:** `kit-maker.js` (áo đấu) đã đổi màu áo; đây là lớp phủ lúc vẽ, không trùng.

### C. Xương và chuyển động

#### 13. 📐 Giới hạn góc khớp + ghim tay/chân (Moho: angle constraint, bone lock) — ✓ PR #171 (joint-limits.js, test_gioi_han_goc; giới hạn lưu `p.al = [min, max]` thay cho amin/amax; dáng mẫu/cử chỉ/đi bộ chưa bị kẹp; 📌 giữ khi kéo trên 1 frame, chưa giữ chân khi tween giữa 2 keyframe)
- **Kiểm tra trước:** tôi không thấy giới hạn góc trong `puppet/`. `gait.js` đã giữ chân chạm đất khi đi.
- **Giao diện:** trong 🔧 Sửa khớp: khi chọn 1 khớp hiện cung tròn có 2 tay nắm = góc nhỏ nhất/lớn nhất; kéo quá thì dừng lại, có rung nhẹ nếu máy hỗ trợ. Nút 📌 trên bàn tay/bàn chân: mảnh đó đứng yên trên màn hình khi kéo thân (IK tự giải phần còn lại); 📌 đặt keyframe được.
- **Dữ liệu:** `amin`, `amax` trên mảnh (qua `ppPartMeta`); trạng thái ghim trong tư thế frame.
- **Cách làm:** kẹp góc ở cuối bước giải IK (`puppet/ik.js`) và khi kéo tay.
- **Xong khi:** khuỷu tay không gập ngược được; kéo hông xuống thì bàn chân đã ghim không trượt.

#### 14. 🎯 Điểm nhìn theo và gắn theo (Moho: target bone, layer parenting) — ✓ PR #173 (attach.js, test_gan_theo; đích là mảnh / layer bất kỳ (quả bóng = layer ảnh), chưa bám theo hình vẽ pixel trong frame; 🔗 Gắn chặt = đi + xoay theo)
- **Mục tiêu:** tay luôn cầm quả bóng, mắt luôn nhìn theo vật, mũ đi theo đầu.
- **Giao diện:** chọn mảnh → bảng thuộc tính → "Gắn vào…" rồi chạm thứ muốn theo (mảnh khác, hình trong frame, bóng). Một sợi dây chấm nối 2 thứ để thấy quan hệ. Kiểu: Đi theo (vị trí) · Xoay hướng về · Cả hai. Tắt/bật theo từng đoạn frame.
- **Kiểm tra trước:** đã có quan hệ cha–con giữa các mảnh và `ball-gags.js`; chỉ thêm phần còn thiếu ("xoay hướng về" và gắn vào thứ ngoài nhân vật).

#### 15. 💨 Nhoè chuyển động khi xuất (motion blur) — ✓ PR #179 (motion-blur.js, test_nhoe_chuyen_dong; chỉ MP4 ⚡ Xuất nhanh, chưa cho GIF / quay thường; nhoè theo cả khung hình (nhân vật 🌊, camera, chữ động), chưa chọn riêng từng layer)
- **Kiểm tra trước:** chỉ thấy nhoè trong `fx/transitions.js`.
- **Giao diện:** 1 công tắc trong hộp thoại xuất: "💨 Nhoè khi chuyển động nhanh" + mức Nhẹ/Vừa/Mạnh; nút xem thử trên frame hiện tại.
- **Cách làm:** mỗi frame xuất ra = trung bình 3–5 lần vẽ ở các thời điểm lệch nhỏ. Chỉ dùng khi xuất và xem thử, không dùng khi vẽ. Báo thời gian xuất tăng bao nhiêu lần.

#### 16. 🎭 Bộ miệng + bộ tay chuẩn (Moho: switch layer; Animate: lip-sync) — ✓ PR #181 (switch-ring.js, test_vong_doi_hinh; vòng 🎭 cạnh mảnh miệng/tay, 👄 Điền đủ bộ miệng / ✋ bộ tay ở tab Mảnh & hình, ảnh nhỏ + kéo đổi chỗ trên Dòng layer; nhép miệng dùng `lipv`; chưa có mục Menu)
- **Mục tiêu:** đổi hình miệng/bàn tay nhanh và đồng bộ với giọng nói.
- **Kiểm tra trước:** đã có `alts` (hình thay thế), nhép miệng (`f.lip`) và Kho bộ phận. Chỉ làm phần giao diện còn thiếu.
- **Giao diện:** chọn miệng hoặc bàn tay → một vòng tròn các hình thay thế hiện quanh ngón tay, trượt tới hình muốn rồi thả (1 thao tác). Trên dòng layer, mỗi lần đổi hình là 1 ô có ảnh nhỏ, kéo được. Nút "Điền đủ bộ miệng": tạo 6–8 hình miệng chuẩn từ Kho hình cho nhân vật mới.

### Nguyên tắc dễ dùng cho mọi tính năng (cả 2 đợt)
1. Một thao tác chính cho mỗi việc; tuỳ chọn nâng cao nằm sau nút "Thêm…".
2. Sửa trực tiếp trên khung vẽ bằng tay nắm kéo, không bắt nhập số.
3. Thấy ngay kết quả: mọi thanh kéo cập nhật hình khi đang kéo.
4. Lần đầu mở tính năng: 1 dòng hướng dẫn ngắn, tự ẩn sau lần dùng đầu.
5. Mọi thứ undo được bằng chạm 2 ngón; không có hộp thoại "Bạn chắc chứ?" cho việc undo được.
6. Tên tiếng Việt dễ hiểu + 1 emoji, không dùng từ chuyên ngành (viết "Giới hạn góc", không viết "constraint").

---

## III-b. Brief đợt 3: 10 tính năng về video, âm thanh, an toàn bài vẽ và trợ giúp (nguyên văn của Quan, 2026-12-14; làm SAU đợt 2)

Áp dụng "0. Luật chung" (brief đợt 1) và "Nguyên tắc dễ dùng" (brief đợt 2). Mỗi mục: đọc code liên quan trước; đã có thì báo lại và chỉ làm phần thiếu.

### Thứ tự làm
D (an toàn + trợ giúp, làm trước): 17 → 18 → 19.  E (âm thanh, video): 20 → 21 → 22 → 23.  F (animation): 24 → 25 → 26.

### D. An toàn bài vẽ và trợ giúp

#### 17. 🗑 Thùng rác + bản lưu tự động trên máy — ✓ PR này (history.js, test_thung_rac; thùng rác là danh sách `trash` riêng thay vì `del` trong `projects`, để ☁ và mọi chỗ đọc danh sách dự án không phải đổi; khoá blob thành bất biến để bản trước dùng chung PNG)
- **Kiểm tra trước:** tôi không thấy thùng rác hay nhắc sao lưu. Lịch sử bản cũ hiện chỉ có khi bật ☁ đồng bộ.
- **Mục tiêu:** xoá nhầm dự án hoặc làm hỏng bài vẫn lấy lại được, không cần GitHub.
- **Giao diện:** trong 📁 Dự án thêm tab "🗑 Thùng rác" (giữ 30 ngày, nút Lấy lại / Xoá hẳn). Trong mỗi dự án: "🕘 Bản trước" liệt kê các mốc tự lưu (mỗi 10 phút có thay đổi, giữ 10 mốc gần nhất) kèm ảnh nhỏ và giờ; lấy lại thành DỰ ÁN MỚI, không ghi đè. Nếu 7 ngày chưa Xuất ZIP: 1 dòng nhắc nhẹ, bấm là xuất.
- **Cách làm:** xoá = đánh dấu `del: thời điểm` trong danh sách `projects` thay vì xoá ngay; dọn khi mở app. Mốc tự lưu chỉ chép bản ghi JSON của dự án; PNG dùng chung theo khoá blob nên không nhân đôi dung lượng. Chú ý: phần dọn blob trong `idbBlobPut` không được xoá blob mà một mốc còn dùng.
- **Rủi ro:** đụng tới lưu trữ và ☁ đồng bộ (`syncNoteDeleted`). Phải có test: xoá → lấy lại → đủ frame, đủ âm thanh.

#### 18. 📊 Dung lượng máy — ✓ PR này (storage.js, test_dung_luong; thanh ở đầu nhóm Tệp của Menu + Menu → Tệp → Thùng rác / Dung lượng máy)
- **Kiểm tra trước:** không thấy `navigator.storage.estimate`.
- **Giao diện:** trong Menu, 1 thanh "Đã dùng X / Y" và danh sách dự án xếp theo dung lượng. Khi còn dưới 10%: cảnh báo một lần kèm 2 nút "Xuất ZIP" và "Dọn thùng rác".
- **Xong khi:** người dùng được báo TRƯỚC khi lưu thất bại, không phải sau.

#### 19. 🔎 Tìm tính năng + bài học từng bước — ✓ PR này (ui/find.js, test_tim_tinh_nang; ô tìm ở đầu Menu + phím / + Menu → Trợ giúp, không thêm nút trên thanh; `/` trước đây mở bảng phím tắt, nay chỉ `?`)
- **Vấn đề:** app có hơn 100 tính năng; người mới không biết tên và chỗ của chúng.
- **Giao diện:**
  - Nút 🔎 (và phím `/`): gõ "đi bộ", "tách nền", "chữ"… → danh sách tính năng khớp, mỗi dòng có emoji, tên, 1 câu mô tả; chạm là mở đúng công cụ. Tìm không dấu cũng ra ("di bo").
  - "🎓 Bài học": 5 bài ngắn (Vẽ frame đầu tiên · Tạo nhân vật từ ảnh · Cho nhân vật đi · Thêm chữ và nhạc · Xuất video). Mỗi bước làm tối vùng còn lại, chỉ sáng nút cần bấm, tự sang bước khi người dùng làm đúng. Có nút Bỏ qua.
- **Cách làm:** một bảng đăng ký duy nhất `FEATURES = [{ id, tên, từ khoá, mở: hàm }]`; Menu và bảng phím tắt (`ui/shortcuts.js`) về sau lấy chung từ bảng này. Xem `ui/wizard.js` đã có gì để dùng lại.

### E. Âm thanh và video

#### 20. 🎙 Thu giọng ngay trong app — ✓ PR này (audio/record.js, test_thu_giong; nút 🎙 Thu trên dòng Giọng của 🎚 + tab 🎵 Âm thanh; PCM qua ScriptProcessor → WAV `vfWav`)
- **Kiểm tra trước:** không thấy `getUserMedia`; hiện phải nhập file âm thanh.
- **Giao diện:** nút 🎙 trên dòng giọng nói. Đếm ngược 3-2-1, video phát theo trong lúc thu để lồng tiếng khớp hình; sóng âm chạy trực tiếp; Dừng → Nghe lại / Thu lại / Dùng. Clip thu xong nằm đúng vị trí thanh tua.
- **Cách làm:** `getUserMedia` + ghi PCM → lưu như clip giọng nói đang có, để nhép miệng và xuất video dùng được ngay. Xin quyền micro chỉ khi bấm 🎙; bị từ chối thì giải thích bằng `modal()`. Lưu ý: cần HTTPS (GitHub Pages đủ điều kiện).

#### 21. 🎚 Âm lượng theo thời gian + tự hạ nhạc khi có giọng nói — ✓ PR này (audio/volume.js, test_am_luong; 2 chấm trắng to/nhỏ dần `fi/fo` trên đoạn, 〰 + 🔉 trên 🎚, `S.audio.duck`, một hàm `auEnvPts` cho vẽ + `scheduleAudio`)
- **Kiểm tra trước:** `audio-timeline.js` đã có âm lượng/fade ở mức nào.
- **Giao diện:** kéo 2 góc trên của mỗi clip để to dần/nhỏ dần. Một công tắc "🔉 Tự hạ nhạc khi có lời" + mức hạ. Đường âm lượng vẽ đè lên sóng âm.
- **Cách làm:** tính đường âm lượng thành 1 hàm dùng chung cho cả lúc phát (Web Audio gain) và lúc xuất video, để nghe thử giống file xuất.

#### 22. 🎬 Clip video như một layer (cắt, tốc độ, hình trong hình) — ✓ PR này (video/pip.js, test_hinh_trong_hinh; dòng 📺 trên 🎚, khung 4 chấm + nút xoay trên khung, tốc độ 0.5/1/2×, bo góc, viền, tắt tiếng; bản 1: 1 đoạn hiện cùng lúc, file ≤ 200 MB)
- **Kiểm tra trước:** `video/video-track.js` hiện dùng video làm NỀN và tách thành frame.
- **Mục tiêu:** đặt đoạn video thật cạnh hoạt hình (vd. video phản ứng ở góc, nhân vật hoạt hình bình luận).
- **Giao diện:** video là 1 dòng riêng trên dòng thời gian: kéo 2 đầu để cắt, chạm giữ → Tách đôi / Tốc độ (0.5×, 1×, 2×) / Tắt tiếng. Trên khung vẽ: kéo, phóng, xoay bằng khung 8 chấm như hình khác; chọn bo góc và viền.
- **Rủi ro:** bộ nhớ trên tablet. Bản 1 giới hạn 1 clip hiện cùng lúc, và hỏi chủ dự án về giới hạn độ dài.

#### 23. 📐 Một dự án, nhiều tỉ lệ + hàng đợi xuất — ✓ PR này (export/aspect.js, test_ti_le_xuat; hàng 📐 Tỉ lệ Gốc · 9:16 · 4:5 · 1:1 · 16:9 trong 🎬 Xuất video MP4, ✂ Cắt (khung vàng kéo được) / 🌫 Nền mờ, cảnh báo chữ bị cắt, hàng đợi `xrQueue` có tiến độ từng file + Huỷ, mỗi file 1 nút 💾)
- **Kiểm tra trước:** dự án tạo theo cỡ cố định (`createProject(1080, 1920)`).
- **Giao diện:** trong hộp thoại xuất: chọn 9:16 · 1:1 · 16:9. Với tỉ lệ khác gốc, hiện khung cắt kéo được trên bản xem trước + lựa chọn "Lấp 2 bên bằng nền mờ". Tick nhiều tỉ lệ → xuất lần lượt, có thanh tiến độ từng file và nút Huỷ.
- **Cách làm:** không đổi `W`/`H` của dự án; chỉ đổi phép biến đổi ở bước vẽ ra khung xuất. Vùng an toàn và chữ phải kiểm tra lại theo tỉ lệ mới (cảnh báo nếu chữ bị cắt).

### F. Animation

#### 24. 😌 Tự sống động (chớp mắt, thở, đung đưa) — ✓ PR #182 (auto-alive.js, test_tu_song_dong; `p.alive` trên mảnh gốc, chỉ cộng lúc phát/xuất 🌊 nên khung sửa đứng yên; chớp mắt cần mảnh Mắt (đổi sang hình Nhắm nếu là mắt từ 👀 Kho hình); nút ở tab Tạo frame + hàng ở Thuộc tính)
- **Kiểm tra trước:** đã có chớp mắt/biểu cảm ở `rig.js`, `bone-moves.js`; kiểm tra xem đã tự động cho cả đoạn chưa.
- **Mục tiêu:** nhân vật đứng yên không bị "chết": 1 công tắc là có sức sống.
- **Giao diện:** chọn nhân vật → "😌 Tự sống động": 3 công tắc (Chớp mắt · Thở · Đung đưa nhẹ) + mức Ít/Vừa/Nhiều. Áp cho đoạn frame đang chọn hoặc cả cảnh.
- **Cách làm:** lớp cộng thêm lúc vẽ, tính từ thời gian + `seed` (như Hạt ở đợt 1), KHÔNG ghi keyframe, nên không làm rối dòng thời gian và tắt là hết. Chớp mắt ngẫu nhiên 2–5 giây nhưng cố định theo seed.

#### 25. 🎭 Mặt nạ layer (Moho: masking) — ✓ PR #183 (layer-mask.js, test_mat_na_layer; `clipTo` cả layer (nút 🎭 trên dòng 🗂 Layer = chỉ hiện bên trong layer ngay dưới, dòng thụt vào + vạch nối) hoặc từng mảnh trong cùng nhân vật (hàng 🎭 ở Thuộc tính); 🧍 Kho đổi id theo; layer đích ẩn thì layer bị che cũng ẩn)
- **Kiểm tra trước:** có nhiều chỗ dùng `clip()` nhưng tôi không chắc đã có mặt nạ do người dùng đặt.
- **Mục tiêu:** con ngươi chỉ hiện trong lòng trắng mắt; bóng đổ chỉ hiện trên thân; logo chỉ hiện trên áo.
- **Giao diện:** trong 🗂 Layer, kéo một layer vào dưới layer khác rồi bấm "🎭 Chỉ hiện bên trong"; layer con thụt vào và có vạch nối. Chạm lần nữa để bỏ.
- **Dữ liệu:** `clipTo: partId` trên mảnh (qua `ppPartMeta`).
- **Cách làm:** vẽ mảnh con vào canvas tạm rồi `destination-in` với hình mảnh cha. Xem `logo-wrap.js`, có thể đã làm việc tương tự cho logo trên áo.

#### 26. 🎥 Camera có chiều sâu (Moho: Z depth) — ✓ PR #184 (z-depth.js, test_do_sau_layer; `p.zd` −2…2 trên mảnh gốc = Rất gần…Rất xa, hệ số dời 1,6/1,3/1/0,6/0,3 + zoom z^k, chỉ áp lúc phát/xuất 🌊 (cần Phát mượt), khung sửa không đổi; hàng 🎥 Gần ↔ Xa ở Thuộc tính, 👀 Độ sâu layer ở tab Camera = 5 cột kéo thẻ + camera lắc thử; nền/vẽ tay/chữ = nấc Giữa. Sửa thêm: `alive` (24) giờ được lưu qua ppPartMeta)
- **Kiểm tra trước:** 🌄 nền dài đã có lớp chạy nhanh/chậm (`L.k`); camera có zoom/pan.
- **Mục tiêu:** khi camera di chuyển, vật gần chạy nhanh, vật xa chạy chậm, cho MỌI layer chứ không riêng nền dài.
- **Giao diện:** mỗi layer có thanh "Gần ↔ Xa" (5 nấc). Nút xem "nhìn từ bên cạnh": các layer xếp thành hàng theo độ sâu, kéo để đổi. Lắc camera nhẹ để xem thử.
- **Cách làm:** hệ số dịch chuyển của layer = hàm của độ sâu, áp trong phép biến đổi camera lúc vẽ. Mặc định mọi layer ở nấc giữa = hình giống hệt hiện tại.


---

## III-c. Brief đợt 4: 10 tính năng về diễn hoạt nhanh, công cụ vẽ và nhập file (nguyên văn của Quan, 2026-12-14; làm SAU đợt 3)

Áp dụng "0. Luật chung" (đợt 1) và "Nguyên tắc dễ dùng" (đợt 2). Mỗi mục: đọc code liên quan trước; đã có thì báo lại và chỉ làm phần thiếu.

### Thứ tự làm
G (diễn hoạt nhanh): 27 → 28 → 29.  H (vẽ): 30 → 31 → 32 → 33.  I (nhập, hiệu năng, cá nhân hoá): 34 → 35 → 36.

### G. Diễn hoạt nhanh

#### 27. 🎬 Diễn trực tiếp (thu chuyển động khi đang phát) — ✓ PR #185 (perf-capture.js, test_dien_truc_tiep; nút ⏺ `#pcRecBtn` cạnh ▶ khi Ghép + chọn nhân vật; kéo mảnh gốc = dời, mảnh khác = IK như kéo thường, nhiều ngón cùng lúc; hộp Giữ/Thu lại/Bỏ + thanh Làm mượt (RDP) + xem thử; 1 bước undo; thu quá cuối phim thì thêm frame; tối đa 30 s; chưa có: thu cả xương mềm `b`, đổi hình miệng/tay khi thu)
- **Ý tưởng từ:** Adobe Character Animator (record take).
- **Kiểm tra trước:** tôi không thấy tính năng thu chuyển động theo thời gian thực.
- **Mục tiêu:** thay vì đặt từng keyframe, người dùng bấm Thu, nhạc/giọng nói chạy, họ kéo tay/đầu nhân vật bằng ngón tay và app ghi lại.
- **Giao diện:** nút ⏺ cạnh nút Phát khi đang chọn nhân vật. Đếm 3-2-1 → phát kèm âm thanh → kéo mảnh (IK chạy như lúc kéo thường). Dừng → "Giữ / Thu lại / Làm mượt hơn" (thanh kéo mức làm mượt, xem thử ngay). Thu nhiều lượt chồng nhau: lượt 1 tay phải, lượt 2 đầu.
- **Cách làm:** lấy mẫu tư thế theo đồng hồ phát → ghi vào các frame tương ứng → giảm số keyframe bằng thuật toán đơn giản hoá đường (Ramer–Douglas–Peucker) rồi nội suy bằng ease đang có. Toàn bộ 1 lượt thu = 1 bước undo. Chỉ ghi các mảnh người dùng đã chạm, không ghi đè mảnh khác.
- **Xong khi:** thu 5 giây trên tablet không giật; hoàn tác 1 lần là về như trước khi thu.

#### 28. ⏱ Công cụ thời gian cho keyframe — ✓ PR #194 (key-time.js, test_thoi_gian_keyframe; nút ⏱ Thời gian `#lgKt` trên Dòng layer → hộp có dải xem trước ◆ cũ/mới; vùng = frame ☑ hoặc keyframe đầu → cuối; ↔ chip ×0,5–×2 hoặc kéo vạch cam; ⇄ đổi chiều ease; 🔁 ×N, Nối tiếp chỗ đứng, đầu ≠ cuối thì giữ 1 frame rồi về; 🪜 1–3 frame theo thứ tự bảng Layer, bỏ tích layer; ô Cả các layer khác; 1 bước undo; chưa dời 〰 đường đi `lip.mv`)
- **Kiểm tra trước:** đã có chép/dán keyframe (`layer-timeline.js`). Tôi không thấy giãn thời gian hay lệch nhịp cho keyframe.
- **Giao diện:** chọn nhiều keyframe trên dòng layer → thanh nổi có 4 nút: "↔ Giãn/Co" (kéo tay nắm ở 2 đầu vùng chọn) · "⇄ Đảo ngược" · "🔁 Lặp ×N" · "🪜 Lệch nhịp" (mỗi layer trễ hơn layer trước 1–3 frame, tạo cảm giác mềm, theo sau).
- **Cách làm:** thao tác thuần trên dữ liệu keyframe, 1 bước undo cho mỗi lệnh. Khi co lại làm 2 keyframe trùng 1 frame: giữ cái sau, báo bằng `toast`.

#### 29. ⚙ Vật lý đơn giản (rơi, nảy, lăn) — ✓ PR #195 (physics.js, test_tha_roi; nút ⚙ Thả rơi `#phBtn` tab Tạo frame của bảng Ghép + 🔎 Tìm; chế độ trên khung: kéo mũi tên = ném, chấm ⇕ = mặt đất, thanh `#phBar` 🏀 Bóng nảy · 🪨 Nặng · 🍃 Nhẹ như lá + số frame/lần chạm đất; đường bay chấm chấm cập nhật ngay; ✓ Tạo = mỗi frame 1 keyframe của layer (ease Đều), bẹp–giãn, bóng lăn thì xoay, nảy ở 2 mép khung; 1 bước undo; chưa có: va chạm với layer khác, nghiêng mặt đất)
- **Kiểm tra trước:** chỉ thấy nhắc trọng lực trong `assets/anim-fx.js`; `ball-gags.js` đã có quỹ đạo bóng theo mẫu.
- **Mục tiêu:** thả 1 vật là nó tự rơi và nảy đúng kiểu hoạt hình.
- **Giao diện:** chọn hình/mảnh → "⚙ Thả rơi". Kéo mũi tên để đặt hướng và lực ném; chọn chất: Bóng nảy · Nặng · Nhẹ như lá. Vạch đất kéo lên xuống được. Đường bay chấm chấm hiện trước khi bấm "Tạo".
- **Cách làm:** tính trước toàn bộ quỹ đạo (không mô phỏng lúc phát) rồi ghi thành keyframe thường qua `insertFrames`, kèm bẹp–giãn (squash & stretch) lúc chạm đất. Người dùng sửa tay được sau đó. Bản 1: chỉ va chạm với mặt đất và 2 mép khung.

### H. Vẽ

#### 30. 🖌 Nét có độ dày thay đổi + bộ bút — ✓ PR #196 (stroke-width.js, test_net_do_day; bảng bút: 6 kiểu đầu nét có hình xem trước, nét vector có `st.wp` = độ dày chia đều theo chiều dài nét (chèn/bớt điểm không lệch); Sửa nét → 📏 Độ dày: nắm mép nét kéo ra = dày, vào = mảnh, lan mềm sang 2 bên; ô Kiểu nét… đổi đầu nét cho nét đang chọn; lớp Nhân vật (pixel) chỉ thon đầu nét vì lúc vẽ chưa biết cuối nét; 💾 Bút của tôi = loại bút + cỡ + kiểu đầu nét + chống run + độ đậm, theo máy, ✕ xoá có ↶ Lấy lại; chưa có: tẩy cắt nét giữ đúng đoạn độ dày (mảnh cắt giãn cả hồ sơ độ dày))
- **Kiểm tra trước:** `draw/strokes.js`, `ui/pickers.js` đã có lực nhấn và vuốt nhọn ở mức nào.
- **Ý tưởng từ:** Width tool của Animate, stroke profile của Moho.
- **Giao diện:** trong bảng bút: 6 kiểu đầu nét có hình xem trước (Đều · Nhọn 2 đầu · Nhọn cuối · Phồng giữa · Mực tàu · Bút dạ). Với nét vector đã vẽ: ở Sửa nét, kéo 1 điểm ra/vào theo chiều ngang nét để đổi độ dày tại chỗ đó. Lưu được "Bút của tôi" (cỡ + kiểu + độ mượt).
- **Dữ liệu:** độ dày theo từng điểm của nét vector (kiểm tra cấu trúc `f.vec` hiện tại; nếu đã có lực nhấn theo điểm thì dùng lại).

#### 31. ✂ Dao cắt và gộp nét vector — ✓ PR #197 (vec-knife.js, test_dao_cat_net; Sửa nét: ✂ Cắt = vạch qua nét, tách ở mọi chỗ giao (nét đang chọn, không chọn thì mọi nét), hình kín cắt thành nét hở, độ dày 🖌 chia đúng theo mảnh; 🔗 Nối = kéo đầu nét vào đầu nét kia (hút ~26 px), 2 đầu cùng 1 nét = khép kín; ⊕ Gộp hình = vẽ các hình ra ảnh tạm rồi lấy đường viền ngoài (hình tự cắt cũng được), không chồng nhau thì báo, lỗ trong được lấp; 〰 Bớt điểm = thanh kéo xem thử, ↺ Như cũ, đóng = 1 bước undo; chưa có: trừ/giao hình, giữ lỗ khi gộp)
- **Kiểm tra trước:** không thấy dao cắt hay phép gộp hình trong `vector/`.
- **Giao diện:** ở Sửa nét thêm 3 nút: "✂ Cắt" (vạch 1 đường qua nét → tách làm 2) · "🔗 Nối" (kéo đầu nét này vào đầu nét kia, hút bằng 🧲) · "⊕ Gộp hình" (2 hình kín chồng nhau thành 1). Thêm "〰 Bớt điểm" với thanh kéo, xem thử trực tiếp.
- **Giới hạn bản 1:** Gộp chỉ cho hình kín đơn giản; hình tự cắt chính nó thì báo không làm được. Trừ/giao hình để bản sau.

#### 32. 🎨 Màu dùng chung của nhân vật (Moho: Styles) — ✓ PR #198 (char-styles.js, test_mau_nhan_vat; nút 🎨 Màu nhân vật ở tab 🧩 Mảnh & hình + hàng ở Thuộc tính; tự tìm màu chính + đặt tên (Da, Đỏ, Trắng…, sửa được), chạm hình xem trước = 💧 thêm màu; đổi ô màu = cả nhân vật, mọi frame, mọi hình thay thế; hình mảnh không bị sửa (bản đổi màu vẽ lúc hiện, giữ nếp gấp như 👕 Áo đấu); nhân vật ✏️ vẽ nét thì đổi đúng mã màu nét/tô; 💾 phiên bản màu (đội nhà/đội khách); đi theo 🧍 Kho/📋/ZIP/📮; chưa có: màu viền đen trên ảnh pixel chỉ đổi được khi tự thêm bằng 💧)
- **Kiểm tra trước:** `ui/pickers.js` có bảng màu hay dùng; `kit-maker.js` đổi màu áo. Tôi không thấy màu liên kết.
- **Mục tiêu:** đổi màu da 1 lần là mọi mảnh và mọi frame của nhân vật đổi theo.
- **Giao diện:** trong hồ sơ nhân vật: hàng ô màu có tên (Da · Tóc · Áo · Quần · Viền). Chạm 1 ô → chọn màu mới → cả nhân vật đổi ngay. "Tạo phiên bản màu" lưu thành bộ (vd. đội nhà / đội khách).
- **Cách làm:** nét vector lưu `khoá màu` thay vì mã màu khi được gán style; lúc vẽ tra bảng `styles` của nhân vật. Với mảnh là ảnh pixel: thay màu theo vùng màu gốc và tạo canvas MỚI (không sửa tại chỗ, luật snapshot undo). Bản 1 có thể chỉ làm cho nét vector.

#### 33. 💬 Bong bóng thoại và nhãn dán — ✓ PR #199 (speech-bubbles.js, test_bong_bong_thoai; Chữ ▸ Bóng thoại có hàng Dáng: 💬 Nói · 💭 Nghĩ (mây + chấm) · 💥 Hét (răng cưa) · 🤫 Thì thầm (nét đứt), mặc định hiện kiểu pop; kéo chấm hồng = đuôi, thả lên nhân vật = 🎯 bám theo mảnh đó (đuôi đi theo đầu/miệng ở mọi frame, cả khi phát mượt + camera), áp cho cả đoạn chữ; bóng cũ vẫn vẽ như trước; 🏷 Nhãn dán = 12 hình vẽ bằng code trong Kho hình (!, ?, gân tức, mồ hôi, lấp lánh, sốc, mây đen, vệt nhanh, …, nốt nhạc, tim); chưa có: đuôi co giãn theo bóng lúc hiệu ứng pop)
- **Kiểm tra trước:** `fx/text-camera.js` có nhắc tới lời thoại/bong bóng; xem đã có đuôi bong bóng bám theo nhân vật chưa.
- **Giao diện:** trong công cụ Chữ thêm kiểu "💬 Bong bóng": Nói · Nghĩ · Hét · Thì thầm. Kéo đuôi bong bóng tới miệng nhân vật; bật "Bám theo" thì đuôi theo mảnh đầu khi nhân vật di chuyển. Bong bóng tự co giãn theo chữ, tự hiện kiểu "bật ra" khi xuất hiện. Thêm tab nhãn dán vẽ bằng code (❗ ❓ 💢 💦 ✨ vạch tốc độ).
- **Ràng buộc:** nhãn dán phải là thiết kế gốc vẽ bằng code, theo luật bản quyền của repo.

### I. Nhập file, hiệu năng, cá nhân hoá

#### 34. 📥 Nhập SVG và nhập nhiều lớp cùng lúc — ✓ (layer-import.js, test_nhap_nhieu_lop; 🖼 Nhập ảnh / ＋ Ảnh / kéo thả nhận nhiều file, ZIP, SVG; Menu → Chèn → Nhiều lớp / SVG; hộp thoại: xem trước, danh sách lớp trước → sau (▲▼, ⇅ Đảo, bỏ tích = không dùng), bộ phận đoán theo tên (dau, than, tay-trai, arm_L, cang tay, forearm…; chưa rõ bên thì theo chỗ trên hình), 🧍 1 nhân vật có xương (Thân là gốc, khớp = giữa chỗ 2 lớp chồng nhau, mảnh cứng) hoặc 🗂 mỗi lớp 1 layer, giữ đúng chỗ, 1 bước hoàn tác; SVG = nét ở lớp Nét (path đủ lệnh cả cung A, rect bo góc, circle, ellipse, line, polyline, polygon, màu tô/viền/độ rõ, chuyển màu tuyến tính/tròn, transform lồng nhau, class trong <style>), thứ chưa hỗ trợ (text, image, script…) bỏ qua và báo số lượng, script không bao giờ chạy; PSD = hướng dẫn xuất PNG từng lớp; chưa có: lỗ trong hình SVG (chữ O) bị tô kín (có báo), lớp khác cỡ khung xếp ở góc trên trái)
- **Kiểm tra trước:** không thấy đọc SVG hay PSD.
- **Mục tiêu:** vẽ nhân vật ở app khác (Illustrator, Procreate, Figma) rồi mang sang mà giữ nguyên các lớp.
- **Giao diện:** Nhập → "Nhiều lớp": chọn nhiều PNG cùng lúc hoặc 1 file ZIP. App xếp lớp theo tên file, hiện danh sách để kéo đổi thứ tự, đoán bộ phận theo tên ("tay-trai", "arm_L", "dau", "head") và cho sửa lại, rồi tạo nhân vật ghép. Nhập SVG: các hình thành nét ở lớp Nét.
- **Cách làm:** SVG đọc bằng `DOMParser` có sẵn của trình duyệt; bản 1 chỉ hỗ trợ `path`, `rect`, `circle`, `ellipse`, `polygon`, màu tô và viền, `transform` cơ bản. Thứ không hỗ trợ thì bỏ qua và báo số lượng. KHÔNG chèn SVG vào trang bằng `innerHTML` (an toàn). PSD: không làm (cần bộ giải mã lớn); hướng dẫn người dùng xuất PNG từng lớp.

#### 35. ⚡ Chất lượng xem thử + thanh "đã dựng sẵn" — ✓ PR này (timeline/preview-quality.js, test_xem_thu_nhanh; nút `#pqBtn` cạnh 1× HD → ½ → ¼, vạch xanh dưới thanh tua, ⚡ Tự hạ ở Menu → Xem → Chất lượng xem thử)
- **Kiểm tra trước:** frame có cache phát (`f.play`, `f.playKey`). Tôi không thấy chế độ xem thử độ phân giải thấp.
- **Mục tiêu:** phát mượt trên tablet yếu khi cảnh có nhiều hiệu ứng.
- **Giao diện:** nút nhỏ cạnh Phát: "Đủ nét · Nhanh (½) · Rất nhanh (¼)". Trên thước thời gian có vạch xanh mảnh ở các frame đã dựng sẵn trong bộ nhớ. Tuỳ chọn "Tự hạ chất lượng khi phát bị chậm".
- **Cách làm:** chỉ đổi cỡ canvas xem thử; xuất video LUÔN dùng đủ độ phân giải. Khoá cache phải gồm cả mức chất lượng.

#### 36. 🖐 Cá nhân hoá: thuận tay trái, đường cong lực bút, giao diện sáng — ✓ PR này (ui/personalize.js, test_ca_nhan_hoa; Menu → Cài đặt → 🖐, localStorage `fs-me`)
- **Kiểm tra trước:** các kết quả "tay trái" tôi thấy đều là bộ phận nhân vật, không phải cài đặt giao diện.
- **Giao diện:** trong Cài đặt: "Thuận tay: Phải / Trái" (đảo vị trí thanh công cụ và bảng) · "Lực bút": ô vuông có đường cong kéo được + vùng vẽ thử · "Giao diện: Tối / Sáng / Theo máy".
- **Cách làm:** thuận tay = 1 class trên `<body>` + CSS đảo hướng. Giao diện sáng = đổi bộ biến CSS (`--panel2`, `--line`, `--text`, `--accent`…); rà các màu viết cứng trong `style="…"` của JS. Lưu vào settings qua cơ chế `GS_KEYS` đang có.


---

## III-d. Brief đợt 5: 10 tính năng về dàn cảnh, sản xuất video và dùng trên máy tính (nguyên văn của Quan, 2026-12-14; làm SAU đợt 4)

Áp dụng "0. Luật chung" (đợt 1) và "Nguyên tắc dễ dùng" (đợt 2). Mỗi mục: đọc code liên quan trước; đã có thì báo lại và chỉ làm phần thiếu.

### Thứ tự làm
J (xuất và kiểm tra, nhỏ, làm trước): 37 → 38 → 39.  K (sản xuất): 40 → 41 → 42.  L (dàn cảnh): 43 → 44.  M (máy tính, AI): 45 → 46.

### J. Xuất và kiểm tra

#### 37. ✅ Kiểm tra trước khi xuất + xem như trên điện thoại — ✓ PR này (export/preflight.js, test_kiem_tra_xuat; ô ✅ Kiểm tra đầu hộp 🎬 Xuất video, luật = 1 hàm trong `PF_RULES`, `PF_SHORTS_MAX` = 180 giây (Shorts 3 phút), có 🔴 thì hỏi Sửa lại / Vẫn xuất, 📱 `pfPhone`)
- **Kiểm tra trước:** tôi không thấy bước kiểm tra nào trước khi xuất. Vùng an toàn Shorts đã có ở `render/render.js`.
- **Mục tiêu:** bắt lỗi dễ thấy trước khi mất vài phút xuất rồi mới phát hiện.
- **Giao diện:** khi bấm Xuất, hiện danh sách ngắn, mỗi dòng có nút "Tới chỗ đó":
  - 🔴 Chữ nằm ngoài vùng an toàn (bị nút của Shorts che).
  - 🟡 Video dài hơn giới hạn Shorts · Âm thanh dài hơn hình (hoặc ngược lại) · Có đoạn im lặng dài · Frame đầu trống · Chữ hiện quá ngắn để đọc kịp.
  Không có 🔴 thì xuất luôn, không bắt bấm thêm. Thêm nút "📱 Xem như trên điện thoại": phát toàn màn hình với khung nút Shorts giả đè lên.
- **Cách làm:** mỗi luật là 1 hàm nhỏ trả về `{ mức, chữ, frameId }`; thêm luật mới dễ dàng. Thời lượng đọc chữ: tối thiểu khoảng 0,3 giây cho mỗi từ.
- **Lưu ý:** giới hạn độ dài Shorts thay đổi theo thời gian; để thành 1 hằng số ở đầu file và hỏi chủ dự án con số đang dùng.

#### 38. ✂ Xuất một đoạn + xuất sprite sheet — ✓ PR này (export/range.js + export/sprite.js, test_xuat_mot_doan; hàng ✂ Xuất đoạn trong hộp 🎬 Xuất video: Cả phim / Cảnh này / Frame đã chọn / Vùng lặp 🔁 / Từ mốc tới mốc, áp cho MP4 (cả âm thanh), GIF, PNG; 🧩 Sprite sheet = PNG lưới + JSON kiểu TexturePacker, nền trong suốt, cắt sát theo khung chung)
- **Kiểm tra trước:** không thấy xuất theo đoạn hay sprite sheet.
- **Giao diện:** trong hộp thoại xuất: "Xuất: Cả video · Cảnh đang chọn · Từ mốc… đến mốc…" (dùng mốc và vùng lặp của mục 10). Thêm định dạng "Sprite sheet" cho người làm game: 1 ảnh PNG lưới các frame nền trong suốt + 1 file JSON (vị trí từng ô, thời lượng).
- **Cách làm:** dùng lại hàm vẽ frame của xuất video; đóng gói bằng `project/zip.js`.

#### 39. 🔁 Vòng lặp hoàn hảo — ✓ PR này (export/loop.js, test_vong_lap; Menu → Xuất → 🔁 Vòng lặp hoàn hảo: đo chỗ lệch cuối/đầu, ảnh xem trước frame cuối đè mờ frame đầu, 🔁 Xem nối vòng = khung điện thoại phát 0,5/1/2 giây cuối rồi nhảy về đầu, ✓ Làm khớp = tư thế + chỗ đứng + camera + 🥁 dừng đúng nhịp, 1 bước undo)
- **Mục tiêu:** Shorts tự phát lại; video nối đầu–cuối mượt thì người xem coi lâu hơn.
- **Giao diện:** nút "🔁 Xem nối vòng": phát 1 giây cuối rồi nhảy ngay về 1 giây đầu, lặp lại. Nút "Làm khớp": chép tư thế nhân vật và camera của frame đầu vào frame cuối (có xem trước, 1 bước undo), và gợi ý điểm cắt nhạc đúng nhịp gần nhất (`audio/beats.js`).

### K. Sản xuất video

#### 40. 🏷 Bộ nhận diện kênh (mở đầu, kết thúc, logo, màu, chữ) — ✓ (brand.js, test_kenh_cua_toi; Menu → Xuất → 🏷 Kênh của tôi; mở đầu/kết thúc lưu thành ảnh phẳng + chữ còn sửa được; mang sang máy khác bằng 📤 file `.fsbrand.json`, chưa đi kèm ☁ đồng bộ)
- **Kiểm tra trước:** đã có `export/logo.js` (logo kênh) và `export/cover.js` (ảnh bìa). Tôi không thấy mở đầu/kết thúc dùng lại được.
- **Mục tiêu:** mọi video của kênh trông cùng một nhà, không phải dựng lại mỗi lần.
- **Giao diện:** Menu → "🏷 Kênh của tôi": chọn logo, 3 màu chính, kiểu chữ tiêu đề; lưu 1 "Mở đầu" và 1 "Kết thúc" lấy từ các frame đang chọn. Khi tạo dự án mới: ô tick "Thêm mở đầu và kết thúc của kênh". Sửa bộ nhận diện KHÔNG tự đổi video cũ (tránh bất ngờ); có nút "Cập nhật" riêng trong từng dự án.
- **Dữ liệu:** lưu theo máy trong IndexedDB (khoá riêng, không nằm trong dự án), có đi kèm ☁ đồng bộ và xuất/nhập thành 1 file để mang sang máy khác.

#### 41. 🔊 Tự thêm tiếng động theo chuyển động — ✓ (sfx-suggest.js, test_goi_y_tieng_dong; thêm tiếng 🦶 Bước chân vào bộ SFX; bóng = đoạn 🔥 vệt lửa, vì đường bóng ⚽ đã tự gắn tiếng sút)
- **Kiểm tra trước:** đã có bộ `SFX` (`fx/text-camera.js`) và gắn tiếng theo hiệu ứng (`anim-fx.js`).
- **Mục tiêu:** bước chân có tiếng, cú sút có tiếng, chuyển cảnh có tiếng "vút", không phải đặt tay.
- **Giao diện:** nút "🔊 Gợi ý tiếng động" trên dòng âm thanh. App quét video và đề xuất từng tiếng dưới dạng ô mờ trên dòng thời gian: bàn chân chạm đất (từ `gait.js`), bóng chạm/nảy, chuyển cảnh, chữ bật ra, camera rung. Chạm ô để nghe thử, vuốt để bỏ, "Nhận tất cả" để giữ. Tiếng đã nhận là clip thường, sửa được.
- **Cách làm:** mỗi nguồn sự kiện là 1 hàm trả về `[{ thời điểm, loại }]`. Không tự thêm khi chưa được đồng ý.

#### 42. 🥁 Cắt cảnh theo nhịp nhạc — ✓ (beat-cuts.js, test_cat_canh_theo_nhip; nút 🎬 Xếp cảnh theo nhịp… tab 🎵 Âm thanh + Menu → Sửa; 🎚 đã hút clip vào nhịp từ trước, nay vạch nhịp sáng lên khi hút)
- **Kiểm tra trước:** `audio/beats.js` đã tìm nhịp; xem đã có hút frame/cảnh vào nhịp chưa.
- **Giao diện:** công tắc 🧲 "Hút vào nhịp" khi kéo mép cảnh, mép clip, chữ và chuyển cảnh trên dòng thời gian (vạch nhịp sáng lên khi hút). Nút "Xếp cảnh theo nhịp": giãn/co thời lượng các cảnh để điểm cắt rơi đúng nhịp gần nhất, có xem trước và hoàn tác.
- **Cách làm:** chỉ đổi `dur` của frame; không thêm, không xoá frame. Giới hạn mức đổi (vd. tối đa ±20%) để chuyển động không bị méo.

### L. Dàn cảnh

#### 43. 👥 Bảng diễn viên + nhiều góc nhìn của một nhân vật
- **Kiểm tra trước:** `puppet.js`, `box-scope.js`, `menu.js` có nhắc nhiều nhân vật; `gait.js`, `kit.js` có ảnh 3/4. Xác định rõ một cảnh hiện chứa được mấy nhân vật và bằng cách nào, rồi báo lại trước khi thiết kế tiếp.
- **Mục tiêu:** quản lý cảnh có 2–3 nhân vật, và đổi nhân vật từ nhìn thẳng sang nhìn nghiêng trong 1 chạm.
- **Giao diện:** bảng "👥 Diễn viên": mỗi nhân vật 1 hàng (ảnh nhỏ, tên, 👁 ẩn, 🔒 khoá, "chỉ mình tôi"); chạm để chọn cả nhân vật, kéo để đổi trước/sau. Mỗi nhân vật có hàng nút góc nhìn: Thẳng · 3/4 · Nghiêng · Sau lưng (ô nào chưa có hình thì hiện dấu ＋ để thêm từ Kho). Đổi góc nhìn giữ nguyên vị trí và tỉ lệ, đặt keyframe được.
- **Ý tưởng từ:** Moho (nhiều bộ xương cho các góc của cùng nhân vật).
- **Rủi ro:** lớn nhất đợt này, đụng cấu trúc dữ liệu nhân vật. Bảng diễn viên (phần giao diện) làm trước; nhiều góc nhìn là bước 2, cần chủ dự án duyệt thiết kế dữ liệu.

#### 44. 🏟 Đám đông (nhân bản có biến thể) — ✓ xong (`puppet/crowd.js`, `tests/test_dam_dong.py`)
- **Kiểm tra trước:** `scenes/scene-lib.js` và `ball-gags.js` có nhắc khán giả; xem đó là hình vẽ sẵn hay nhân vật động.
- **Mục tiêu:** khán đài reo hò từ 1 nhân vật mẫu, hợp với chủ đề bóng đá của app.
- **Giao diện:** chọn 1 nhân vật đã có chuyển động → "🏟 Tạo đám đông": kéo 1 vùng chữ nhật, chọn số hàng và số người mỗi hàng, 3 thanh kéo "Lệch nhịp · Khác cỡ · Khác màu". Xem thử trực tiếp.
- **Cách làm:** đám đông là MỘT đối tượng vẽ lặp (không tạo N nhân vật thật): mỗi bản sao vẽ lại nhân vật mẫu với độ trễ thời gian, tỉ lệ và màu tính từ `seed`. Vẽ sẵn ra ảnh cho từng frame và cache, vì tablet không vẽ nổi 50 nhân vật ghép mỗi frame.

### M. Dùng trên máy tính và AI

#### 45. 🖱 Chế độ máy tính — ✓ xong (`ui/desktop.js`, `tests/test_che_do_may_tinh.py`)
- **Kiểm tra trước:** đã có phím tắt (`ui/shortcuts.js`) và xử lý `contextmenu` ở vài chỗ; kéo-thả file mới có ở vài bảng.
- **Mục tiêu:** dùng chuột và bàn phím thoải mái như Moho/Animate trên laptop.
- **Giao diện:** chuột phải ở đâu cũng ra menu ngữ cảnh đúng thứ đang trỏ (frame, mảnh, nét, clip âm thanh), cùng các lệnh với chạm giữ trên tablet. Kéo file từ máy thả vào bất kỳ đâu: ảnh → hỏi "Nền / Nhân vật / Ảnh đồ theo", âm thanh → dòng âm thanh, video → nền video, ZIP → dự án. Rê chuột lên nút hiện tên + phím tắt. Cuộn chuột = zoom tại con trỏ; giữ Space + kéo = di khung.
- **Cách làm:** một bảng lệnh ngữ cảnh dùng chung cho chuột phải và chạm giữ (lấy từ bảng `FEATURES` của mục 19). Chỉ bật các phần này khi `matchMedia('(pointer:fine)')`.

#### 46. 🤖 Từ kịch bản ra bảng phân cảnh (AI, tuỳ chọn) — ✓ xong (`ai/script-board.js`, `tests/test_kich_ban.py`)
- **Kiểm tra trước:** `ai/ai-char.js` đã gọi Gemini bằng khoá của chính người dùng; dùng lại đúng cơ chế đó.
- **Mục tiêu:** dán kịch bản → có sẵn khung video để điền hình.
- **Giao diện:** Dự án mới → "🤖 Từ kịch bản": dán chữ → AI trả về danh sách cảnh (lời thoại, số giây, gợi ý góc máy, chữ trên màn hình). Người dùng sửa từng thẻ rồi bấm "Tạo": app dựng các cảnh trống đúng thời lượng, có sẵn chữ và ghi chú cảnh (dùng mục 4 và mục 10).
- **Ràng buộc:** cần mạng và khoá của người dùng nên phải là TUỲ CHỌN; không có khoá thì app vẫn đầy đủ, và có lối "chia cảnh bằng tay" (mỗi dòng trống = 1 cảnh). Nói rõ trên giao diện rằng kịch bản sẽ được gửi tới Google. Yêu cầu AI trả về JSON và kiểm tra kỹ trước khi dùng; chữ từ AI chỉ đưa vào trang bằng `textContent`...


---

## III-e. Brief đợt 6: 10 tính năng trau chuốt hình ảnh, hỗ trợ vẽ, chữ và âm thanh (nguyên văn của Quan, 2026-12-14; làm SAU đợt 5)

Áp dụng "0. Luật chung" (đợt 1) và "Nguyên tắc dễ dùng" (đợt 2). Mỗi mục: đọc code liên quan trước; đã có thì báo lại và chỉ làm phần thiếu.
⭐ = ít công, hiệu quả rõ.

### Thứ tự làm
N (hình ảnh): 47 ⭐ → 48 → 49 → 50.  O (hỗ trợ vẽ): 51 → 52.  P (chữ, âm thanh, đồ hoạ): 53 ⭐ → 54 → 55 ⭐.  Q (quy trình): 56.

### N. Trau chuốt hình ảnh

#### 47. ⭐ Bóng dưới chân + viền quanh nhân vật — ✓ PR này (puppet/stand-out.js, test_bong_vien; tab Thuộc tính → Layer: 🌑 Bóng dưới chân / ⬜ Viền quanh, áp cho cả cảnh, `f.lip.nb`, ⇕ kéo vạch đất ở ⬚ Cả nhóm)
- **Kiểm tra trước:** tôi chỉ thấy bóng trong `fx/transitions.js` và `render.js`; viền có trong công cụ vẽ, không thấy viền cho cả nhân vật.
- **Mục tiêu:** nhân vật "đứng" trên nền thay vì trôi lơ lửng, và nổi bật trên nền rối (kiểu nhãn dán viền trắng hay gặp ở Shorts).
- **Giao diện:** chọn nhân vật → bảng thuộc tính → 2 công tắc: "Bóng dưới chân" (thanh kéo Đậm/Nhạt, Rộng/Hẹp; kéo vạch đất trên khung vẽ) và "Viền" (màu + độ dày).
- **Cách làm:** bóng = elip mờ tại vạch đất, tự nhỏ và nhạt đi khi nhân vật nhảy lên (dùng khoảng cách từ điểm thấp nhất của nhân vật tới vạch đất). Viền = vẽ cả nhân vật ra canvas tạm, làm dày hình bóng rồi tô màu, đặt phía sau. Cache theo tư thế vì làm dày hình tốn thời gian.
- **Dữ liệu:** thuộc tính của nhân vật trong frame (để bật/tắt theo cảnh), mặc định tắt.

#### 48. 💨 Vệt chuyển động cho mọi thứ — ✓ PR này (puppet/motion-trail.js, test_vet_chuyen_dong; tab Thuộc tính → 💨 Vệt cho layer hoặc 1 mảnh: Vạch tốc độ · Bóng mờ kéo dài · Nhoè theo hướng, Độ dài, "Chỉ khi chuyển động nhanh"; `p.mt` qua ppPartMeta)
- **Kiểm tra trước:** đã có vệt lửa sau bóng (`fx/fire.js`) và vệt trong `ball-gags.js`, `look.js`. Chỉ mở rộng, không viết lại.
- **Mục tiêu:** tay vung, chân đá, nhân vật lao đi đều có vệt kiểu hoạt hình.
- **Giao diện:** chọn mảnh hoặc hình → "💨 Vệt": 3 kiểu (Vạch tốc độ · Bóng mờ kéo dài · Nhoè theo hướng) + độ dài. Công tắc "Chỉ hiện khi chuyển động nhanh" (mặc định bật) để không phải bật/tắt theo từng frame.
- **Cách làm:** tốc độ = khoảng cách vị trí giữa frame trước và frame này; dưới ngưỡng thì không vẽ. Tính thuần từ dữ liệu frame nên tua và xuất ra giống nhau.

#### 49. 🐢 Quay chậm và tua nhanh một đoạn ✓ (`timeline/speed-ramp.js`)
- **Kiểm tra trước:** `timeline/playback.js` và `look.js` có nhắc; xác định đó là tốc độ phát thử hay tốc độ thật trong video.
- **Mục tiêu:** quay chậm cú sút, tua nhanh đoạn đi bộ.
- **Giao diện:** chọn nhiều frame → "🐢 Tốc độ": 0,25× · 0,5× · 2× · 4×, hoặc kéo đường tốc độ để chậm dần rồi nhanh lại. Âm thanh trong đoạn: chọn "Giữ nguyên / Đổi theo".
- **Cách làm:** quay chậm = tăng `dur` và, với nhân vật ghép, chèn frame nội suy tư thế (dùng phần tween/vẽ giữa đã có) để không bị giật. Frame vẽ tay không nội suy được: chỉ giữ hình lâu hơn và nói rõ điều đó. 1 bước undo.

#### 50. 🌫 Làm mờ nền (tách lớp bằng độ nét) ✓ (`fx/bg-blur.js`)
- **Kiểm tra trước:** `blur` chỉ thấy trong xử lý ảnh và nhập ảnh.
- **Giao diện:** trong bảng nền của frame: thanh kéo "Mờ nền" 0–100; nút ◆ để đổi dần theo thời gian (vd. nền mờ dần khi nhân vật bắt đầu nói). Kết hợp được với độ sâu ở mục 26.
- **Cách làm:** làm mờ 1 lần rồi cache theo (nền, mức mờ); KHÔNG làm mờ lại mỗi frame. Kiểm tra `ctx.filter` có chạy trên Safari của iPad không; nếu không, tự làm mờ bằng cách thu nhỏ rồi phóng to nhiều lần.

### O. Hỗ trợ vẽ

#### 51. 🪞 Vẽ đối xứng + lưới, thước, đường phối cảnh ✓ (`draw/draw-aids.js`, test_tro_giup_ve)
- **Kiểm tra trước:** `draw/strokes.js` có nhắc tới mirror; xác định đã có vẽ đối xứng trực tiếp chưa.
- **Giao diện:** 1 nút "📏 Trợ giúp vẽ" mở 4 công tắc: Đối xứng (trục dọc kéo và xoay được; vẽ bên này bên kia hiện ngay) · Lưới (cỡ ô) · Thước (kéo từ mép khung ra đường gióng, nét vẽ hút vào) · Phối cảnh 1 điểm (kéo điểm tụ; nét thẳng tự hướng về điểm tụ).
- **Cách làm:** đường trợ giúp chỉ vẽ trên lớp giao diện, không vào ảnh, không vào video. Đối xứng: mỗi nét sinh thêm nét soi gương, cả hai nằm trong CÙNG 1 bước undo.

#### 52. 🎞 Bảng thời gian kiểu hoạt hình (giữ hình, vẽ theo 2) ✓ (`timeline/exposure.js`, test_bang_thoi_gian)
- **Kiểm tra trước:** `ui/menu.js` có nhắc; mỗi frame đã có `dur`.
- **Mục tiêu:** người vẽ tay chỉnh nhịp nhanh theo cách của nghề: "theo 1", "theo 2", "theo 3".
- **Giao diện:** chọn nhiều frame → 3 nút to "Theo 1 · Theo 2 · Theo 3" (đặt thời lượng mỗi hình bằng 1, 2, 3 nhịp của fps dự án). Kéo mép phải của 1 frame trên dòng thời gian để giữ hình lâu hơn, có nhãn số nhịp. Chế độ xem "Bảng": mỗi hàng 1 frame, cột là ảnh nhỏ · số nhịp · ghi chú, sửa số ngay trong bảng.
- **Cách làm:** chỉ đổi `dur`; tất cả trong 1 bước undo.

### P. Chữ, âm thanh, đồ hoạ

#### 53. ⭐ Nhập font chữ của riêng mình — ✓ (fonts.js, test_font_rieng; hàng Font trong tab 🔤 Chữ; font theo máy ở IndexedDB, đi kèm ZIP; chưa đi kèm ☁ đồng bộ)
- **Kiểm tra trước:** tôi không thấy `FontFace` hay chỗ chọn font; app nhúng sẵn 1 font Bangers trong `css/fonts.css`.
- **Mục tiêu:** mỗi kênh có kiểu chữ riêng, và dùng được font hiển thị đủ dấu tiếng Việt.
- **Giao diện:** trong công cụ Chữ: danh sách font (font có sẵn + "＋ Thêm font…" chọn file .ttf/.otf/.woff2). Mỗi font hiện bằng chính kiểu chữ đó với câu thử có dấu ("Tiếng Việt ổn không?"). Xoá font bằng chạm giữ.
- **Cách làm:** lưu file font trong IndexedDB theo máy, nạp bằng `new FontFace(tên, dữ liệu)` khi mở app, vẫn chạy offline. Chữ lưu `font: tên`. Dự án mở trên máy chưa có font đó: dùng font mặc định và báo 1 lần. Font đi kèm trong ZIP xuất ra và trong ☁ đồng bộ; nhắc người dùng chỉ dùng font họ có quyền dùng.
- **Chú ý khi xuất video:** phải chờ `document.fonts.ready` trước khi vẽ frame đầu tiên, nếu không chữ ra sai font.

#### 54. 🎤 Đổi giọng (cao, trầm, robot, vang) — ✓ (voice-change.js, test_doi_giong; nút 🎤 Đổi giọng trên 🎚 khi chọn đoạn giọng; đổi cao độ GIỮ độ dài nên nhép miệng không cần tính lại; file gốc giữ trong `src0`, chọn 🙂 Gốc để quay lại)
- **Kiểm tra trước:** `fx/text-camera.js` có nhắc tới pitch; xem đã áp cho clip giọng nói chưa.
- **Mục tiêu:** 1 người lồng tiếng được nhiều nhân vật.
- **Giao diện:** chạm clip giọng nói → "🎤 Đổi giọng": 6 nút (Gốc · Trẻ con · Ông già · Sóc chuột · Robot · Trong hang) + thanh kéo mức độ; nghe thử ngay; "Dùng" tạo clip mới, clip gốc vẫn giữ để quay lại.
- **Cách làm:** xử lý trước bằng `OfflineAudioContext` thành buffer mới (không xử lý lúc phát, để lúc xuất giống lúc nghe). Đổi cao độ mà giữ nguyên độ dài cần thuật toán ghép đoạn chồng lấn (tự viết, không thư viện); bản 1 có thể chấp nhận đổi cả độ dài và nói rõ trên giao diện. Nhép miệng phải tính lại theo clip mới.

#### 55. ⭐ Đồ hoạ thông tin có sẵn (bảng tỉ số, đồng hồ, thanh tiến độ, bộ đếm) — ✓ (infographics.js, test_do_hoa_thong_tin; hàng 📊 Đồ hoạ ở tab Chữ + thẻ trong Kho → Hình + Menu → Chèn; `f.ig` theo frame, đổi thông số "Từ frame này" = keyframe)
- **Kiểm tra trước:** không thấy bảng tỉ số, đồng hồ đếm hay thanh tiến độ.
- **Mục tiêu:** video bóng đá và video "đếm ngược", "top 5" cần các thứ này liên tục.
- **Giao diện:** trong Kho hình thêm nhóm "📊 Đồ hoạ": Bảng tỉ số (2 tên đội, 2 màu, 2 số) · Đồng hồ trận đấu · Đếm ngược · Thanh tiến độ video (tự chạy theo độ dài video) · Bộ đếm số (chạy từ A tới B) · Nhãn "Top N". Chạm để đặt vào frame; sửa nội dung ngay trên khung; số đổi theo thời gian bằng keyframe (vd. tỉ số 0–0 thành 1–0 đúng lúc bóng vào lưới).
- **Cách làm:** mỗi đồ hoạ là 1 hàm vẽ bằng code nhận `(thông số, thời gian)`, cùng kiểu với asset trong `assets/asset-lib.js`. Lưu là 1 đối tượng có thông số, không phải ảnh, nên sửa lại được.
- **Ràng buộc:** không dùng logo, tên hay màu nhận diện của giải đấu và đội bóng thật; người dùng tự gõ tên.

### Q. Quy trình

#### 56. 🕘 Bảng lịch sử thao tác + ghi chú trên frame — ✓ (history-list.js, test_lich_su_thao_tac; ghi chú dùng chung `f.xn` với 📋 Bảng thời gian; chạm giữ frame đã dùng cho chọn nhiều/kéo đổi chỗ nên ghi chú mở ở Thuộc tính → Frame và Menu → Xem)
- **Kiểm tra trước:** không thấy danh sách các bước hoàn tác; `undoStack` đã có sẵn (tối đa 400 bước).
- **Giao diện:** chạm giữ nút ↶ → danh sách các bước gần đây, mỗi dòng có tên dễ hiểu ("Vẽ nét", "Dời tay trái", "Đổi thời lượng") và giờ; chạm 1 dòng để quay về đúng lúc đó (các bước sau mờ đi, chạm lại để làm lại). Ghi chú: chạm giữ 1 frame → "📝 Ghi chú"; frame có ghi chú hiện chấm vàng; danh sách mọi ghi chú trong Menu, chạm để nhảy tới.
- **Cách làm:** mỗi `pushEntry` thêm 1 nhãn chữ (tham số tuỳ chọn, mặc định "Chỉnh sửa") để không phải sửa hết mọi chỗ gọi ngay. Nhảy nhiều bước = gọi undo/redo đã có nhiều lần, không viết cơ chế mới. Ghi chú là field frame mới `f.note`, không hiện trong video.


---

## III-f. Brief đợt 7: 8 tính năng (đợt cuối, đánh giá lại sau) (nguyên văn của Quan, 2026-12-14; làm SAU đợt 6)

Áp dụng "0. Luật chung" (đợt 1). Mỗi mục: ĐỌC KHUNG TRANG `src/index.html` và code liên quan trước, vì nhiều thứ đã có dưới tên khác; đã có thì báo lại, chỉ làm phần thiếu.

#### 57. 🎥 Camera tự bám nhân vật — ✓ (cam-follow.js, test_camera_bam; nút 🎯 Bám nhân vật… ở hàng 🧍 Cỡ cảnh của tab Camera mở hộp thoại thay vì công tắc, để không thêm hàng mới)
- **Giao diện:** trong tab 🎥 Camera: công tắc "Bám theo" + chọn nhân vật hoặc mảnh (vd. đầu) + 3 mức Sát/Vừa/Lỏng. Khung camera trên hình chạy theo, có "vùng chết" ở giữa để camera không rung theo từng cử động nhỏ.
- **Cách làm:** tính vị trí camera từ vị trí nhân vật các frame lân cận rồi làm mượt; ghi thành keyframe camera thường (sửa tay được), 1 bước undo.

#### 58. 🖌 Tô bằng khoanh vùng + bút miết, bút làm mờ — ✓ (paint-fx.js, test_to_khoanh_miet)
- **Giao diện:** thêm vào danh sách loại bút (`#brushBtn`): "Khoanh để tô" (vẽ 1 vòng, thả tay là tô kín bằng màu đang chọn vào lớp Màu), "Miết màu", "Làm mờ".
- **Cách làm:** khoanh để tô dùng lại đường khoanh của công cụ Chọn vùng. Bút miết và làm mờ thay đổi pixel: phải `pushEntry` có `bytes`.

#### 59. 🪞 Lật khung nhìn + bảng ảnh tham khảo — ✓ (view.js `flipView`, ref-board.js, test_lat_khung_tham_khao; Ảnh tham khảo là thẻ nhỏ ghim trên khung vẽ, mở từ Menu → Xem, không thêm nút ở thanh công cụ)
- **Giao diện:** cạnh nút Xoay 90°: "Lật ngang khung nhìn" (chỉ lật cách nhìn để soát lỗi hình, không đổi bài vẽ; có nhãn "Đang lật" trên khung). "📌 Ảnh tham khảo": cửa sổ nổi nhỏ kéo, phóng được, chứa 1–4 ảnh để nhìn theo (khác "Ảnh mờ" dùng để đồ).
- **Cách làm:** lật là trạng thái khung nhìn trong `core/view.js`; toạ độ bút phải đổi theo. Ảnh tham khảo lưu theo dự án, không vào video.

#### 60. 🔁 Tìm và thay hàng loạt ✓ (`ui/replace-all.js`)
- **Giao diện:** Menu → "🔁 Thay hàng loạt", 3 tab: Màu (chạm màu trên hình → màu mới, phạm vi: frame / cảnh / cả dự án, có độ lệch màu cho phép) · Chữ (tìm → thay) · Font và cỡ chữ. Luôn hiện "Sẽ đổi N chỗ ở M frame" và xem trước, rồi mới áp.
- **Cách làm:** chạy theo lô có `progress()` và nút Huỷ; `await ensureLoaded(f)` cho từng frame; cả lệnh là 1 bước undo. Dự án lớn: cảnh báo dung lượng undo.

#### 61. 💾 Lưu kiểu dùng lại (chữ, camera, hiệu ứng) ✓ (`fx/my-styles.js`; chưa đi theo ☁ và 🏷 Kênh của tôi)
- **Giao diện:** mỗi bảng Chữ, Camera, Hiệu ứng, Chuyển cảnh có hàng "Kiểu của tôi": các ô đã lưu + nút ＋ lưu thiết lập đang dùng. Chạm 1 ô là áp. Chạm giữ để đổi tên/xoá.
- **Cách làm:** 1 cơ chế chung `presetSave(nhóm, dữ liệu)` / `presetList(nhóm)`, lưu theo máy trong IndexedDB, có trong ☁ đồng bộ và mục 40 (bộ nhận diện kênh).

#### 62. 🎙 Làm sạch giọng nói — ✓ (voice-clean.js, test_lam_sach_giong; nút 🎙 Làm sạch trên 🎚 khi chọn đoạn giọng; cắt khoảng lặng chỉ đổi off/len nên lời nói giữ đúng chỗ; file gốc giữ trong `src0`)
- **Giao diện:** chạm clip giọng nói → "✨ Làm sạch": 3 công tắc (Cân âm lượng · Bớt tiếng ồn nền · Cắt khoảng lặng đầu/cuối), nghe thử Trước/Sau, tạo clip mới và giữ clip gốc.
- **Cách làm:** xử lý trước thành buffer mới. Cân âm lượng theo đỉnh và mức trung bình; bớt ồn bản 1 = cổng ồn đơn giản (dưới ngưỡng thì giảm nhỏ), nói rõ là không lọc được tiếng ồn lớn.

#### 63. ⏩ Video quá trình vẽ (time-lapse) — ✓ (timelapse.js, test_qua_trinh_ve; mỗi bước undo hẹn chụp 1 ảnh JPEG 360 px sau 0,6 s, cách nhau ≥ 1,2 s; quá 900 ảnh bỏ xen kẽ; Menu → Xuất → Video quá trình vẽ; chưa đi theo ☁)
- **Mục tiêu:** video "xem tôi vẽ" là nội dung Shorts phổ biến, lấy được từ chính việc đang làm.
- **Giao diện:** công tắc trong Cài đặt "Ghi lại quá trình vẽ". Menu → "⏩ Xuất quá trình vẽ": chọn độ dài (15/30/60 giây), có giữ 2 giây hình hoàn chỉnh ở cuối.
- **Cách làm:** sau mỗi vài nét, lưu 1 ảnh JPEG nhỏ của khung vẽ vào IndexedDB (khoá riêng theo dự án, giới hạn số ảnh, quá thì bỏ bớt xen kẽ). Mặc định TẮT vì tốn dung lượng; hiện dung lượng đang dùng và nút xoá.

#### 64. 📷 Chụp hình vẽ trên giấy — ✓ (paper-photo.js, test_chup_giay; Menu → Chèn → 📷 hoặc nút 📷 trong Nhập ảnh; tự tìm 4 góc, kéo chỉnh có kính lúp, nắn phối cảnh, Sạch giấy bỏ bóng; tỉ lệ ảnh ra = trung bình 2 cạnh đối nên ảnh chụp quá nghiêng có thể hơi dẹt)
- **Giao diện:** trong Nhập ảnh thêm "📷 Chụp": mở camera sau, có khung gióng; chụp xong kéo 4 góc tờ giấy để nắn thẳng, thanh kéo "Sạch giấy" (bỏ nền giấy, giữ nét) rồi chuyển tiếp vào các bước Nhập ảnh đang có (đồ theo / tách nét / tách nhân vật).
- **Cách làm:** `<input type="file" accept="image/*" capture="environment">` là đủ, không cần xin quyền camera riêng. Nắn 4 góc bằng phép biến đổi phối cảnh tự viết. Dùng lại tách nét trong `image/processing.js`.


---

## IV. Rà brief đợt 1 với code thật (2026-12-14)

Những chỗ brief không khớp code, và cách làm đã chọn:

- **Sửa nhỏ**
  - `pwa.js:10` đúng: `saveProject()` chưa được `await`, app tải lại sau 2,5 s hoặc ngay khi service worker đổi. → Sửa.
  - `persistence.js`: `idbPut` (dòng 11) và `idbBlobPut` đã có `tx.onabort`. Còn thiếu ở `idbGet` (dòng 12), `deleteProjectBlobs` và đọc khoá trong `copyProjectBlobs`. → Thêm vào những chỗ còn thiếu.
  - `build.py:83/99`: cache model/wasm tên cố định `fs-runtime`. → Tên cache có phiên bản onnxruntime + model; khi đổi thì xoá cache cũ lúc `activate`.
- **1 📈 Đồ thị:** `EASE` (keyframes.js) đã có `bounce` (Nảy) và `back` (Vượt đà rồi về = "over" của brief), nên không thêm tên mới, chỉ thêm `{c: [...]}`. Ease không chỉ ở `f.ppEase` mà còn ở **từng layer** `f.ppE[rootId]` (`ppLayerEase`), chọn ở bảng Ghép và `#lgEase` Dòng layer. Hàm duy nhất: thêm `easeFn(e)` thay cho mọi chỗ `EASE[...]` đọc ease của puppet (`ppRetween`, `ppSegEase`/`hold`, `EASE_SHORT`). `ppE`/`ppEase` hiện so sánh bằng chuỗi (`=== 'hold'`, `ppLayerSetEase` so `===`) nên phải so theo giá trị.
- **3 📤 Xuất:** phần lớn **đã có**: `exportImagesDialog` (Menu → 🖼 Xuất GIF / ảnh PNG) có GIF tự mã hoá (`gifEncoder` + `gifLzw` + bảng màu, transitions.js) cỡ 320/480/720, chuỗi PNG chia ZIP, ảnh 1 frame. Còn thiếu: chọn fps 10/12/15, ước tính dung lượng, nút Huỷ, và hàng "Định dạng" ngay trong hộp xuất video. → Chỉ làm phần thiếu, không viết lại bộ mã hoá.
- **4 🧩 Mẫu:** `f.scene` chỉ là **chuỗi tên** ở frame đầu cảnh. Ghi chú cảnh → field mới `f.sn` (ghi chú 1 dòng) ở frame đầu cảnh, thêm vào `H_FKEYS` + lưu + ZIP; giữ nguyên `f.scene`.
- **5 💬 Phụ đề:** đã có **📝 Phụ đề nhanh** (`quickSubtitles`, text-camera.js): dán lời, chia theo giọng bằng `voiceSegments` (dò khoảng lặng), mỗi câu là 1 chữ `sub: true` gắn vào frame. Phụ đề từng chữ sẽ dùng lại `voiceSegments` và lưu theo thời gian (`S.audio.subs`), vẽ trong `drawFrameFx` nên có trong MP4; bản cũ vẫn chạy.
- **6 🔀 Biến hình:** ✨ Vẽ giữa (`inbetween`, `ibResample`, `ibPairs` trong animate-tools.js) đã nội suy nét vector giữa 2 frame liền nhau, có lấy mẫu lại và xoay điểm đầu cho nét kín. Biến hình = cùng phần nội suy đó, nhưng cho người dùng chọn đúng 2 nét ở 2 frame bất kỳ. `vector/motion.js` là chuyển động mẫu (lắc, nảy…), không có nội suy 2 nét.
- **7 🧠 Xương thông minh:** nhân vật trong 🦴 Xưởng là `RS.pcs`, bấm ✓ Xong mới thành mảnh trong dự án. Để "lưu cùng Kho nhân vật" và đi theo nhân vật (như `p.acts`, `p.sets`), dữ liệu sẽ nằm trên **mảnh gốc** `p.smart` (qua `ppPartMeta`) thay vì `S.pp.smart`; id mảnh trong `d` theo `charRid` để vẫn khớp khi thêm từ Kho. Chỗ áp dụng: `ppMats` (nơi mọi đường vẽ/chạm đều đi qua) thay vì riêng `drawPuppet`, để chạm và khung 8 chấm khớp với hình.


---

## IV. Việc từ bản đánh giá 2026-12-15

Mỗi việc 1 PR, làm từ trên xuống.

### Lỗi và việc dọn dẹp
- [x] **ZIP sao lưu đủ âm thanh + video** — ✓ PR #235 (`zipMediaOut`/`zipMediaIn`, giữ id frame, bỏ chữ "gửi Claude", `tests/test_zip_am_thanh.py`).
- [x] **Tài liệu**: tiêu đề ROADMAP, số file trong CLAUDE.md, ghi chú ZIP của 🎤 Đổi giọng — PR này.
- [x] **Dữ liệu theo máy đi theo ☁**: bộ nhận diện kênh, font riêng, 💾 Kiểu của tôi (#247; video quá trình vẽ không đồng bộ vì quá nặng).
- [x] **Bớt `catch {}` rỗng** (#246, `softFail`) (78 chỗ): ít nhất ghi `console.warn` ở chỗ lỗi làm mất dữ liệu.

### Tính năng nhỏ
- [x] **🎥 Camera nghiêng (roll)** — PR #236 (`f.cam.r`, hàng 🎥 Nghiêng ở Thuộc tính → Frame, `tests/test_xoay_camera.py`).
- [x] **Kiểu hoà trộn layer** (Nhân, Phủ, Sáng hơn…).
- [x] **Căn thẳng / chia đều** nhiều layer.
- [x] **Cỡ dự án tuỳ ý** (ngoài 9:16).
- [x] **🎧 Giọng N1** cho giọng đọc phim + API `FrameStudioVoice` cho AI (`docs/giong-n1.md`, `tests/test_giong_n1.py`).

### Tính năng vừa
- [x] **43 👥 Bảng diễn viên + thư mục layer + chỉ hiện 1 layer (solo)**.
- [x] **Bút Bézier có tay cầm** (#242).
- [x] **Trừ / giao hình** giữ lỗ (#243).
- [x] **Xuất SVG** (#245), **video nền trong suốt** (#248).
- [x] **Xuất Lottie** (nét vector, mỗi frame 1 layer; kèm ảnh phần còn lại nếu chọn).
- [x] **Nhập PSD** đủ lớp (#244).
- [x] **Rig kiểu Moho mạnh hơn**: 🧠 Xương thông minh trong ✏️ Xưởng vẽ xương.

### Tính năng lớn (cần chốt thiết kế dữ liệu với Quan trước)
- [ ] Symbol thật (lồng nhau, có timeline riêng).
- [ ] Tween hình dạng trực tiếp.
- [ ] Keyframe từng thuộc tính + bảng đồ thị (graph editor).
- [x] Nhép miệng tự động từ giọng nói — ✓ `audio/voice-lip.js` (🗣 Tự nhép miệng → 👄 5 hình theo âm: formant F1/F2 từ LPC, lặng/m/b/p = ngậm, âm gió = E; vẫn còn 🔉 3 mức cũ; `tests/test_nhep_mieng_giong.py`).

### Nhân vật nhiều góc và 3D
- [x] R1 góc nhân vật, R2 liên kết khớp, R3 xương 3D (`docs/rig-r1.md`, `docs/rig-r2.md`, `docs/rig-r3.md`).
- [x] 🎥 Camera 3D (`docs/camera-3d.md`) và 🥋 Đánh nhau 3D (`docs/danh-nhau-3d.md`).
- [ ] Vũ khí và nhiều người trong 🥋 Đánh nhau 3D; 🔮 chưởng và 💥 trúc gãy tính theo 🎥 Camera 3D. (Đã có `createGroupFight` và bảng 👥 Đánh nhóm cho 3–6 người theo lượt, và đâm / chém / quét / đỡ vũ khí ở `grounded`; chưa có đòn đồng thời, cầm gậy bằng 2 tay, vũ khí ở `classic` và trận nhóm.)
