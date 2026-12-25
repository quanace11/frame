# Nền tảng: dữ liệu, undo, lưu, khung nhìn

Thư mục: `src/js/core/`, `src/js/render/`, `src/js/app/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `basics` · `$`, `S`, settings, `softFail`

`$`, `S`, settings

Basics / Settings (`S`, `SETTINGS_KEYS` lưu vào localStorage)

**Không để `catch {}` rỗng.** Lỗi nhỏ cố ý bỏ qua thì `catch (e) { softFail('tên-file:dòng', e); }` (basics.js): in console 1 lần mỗi chỗ + `softFail.log` 50 lỗi gần nhất (`tests/test_loi_bo_qua.py` chặn `catch {}` mới).

## `objects` · frame, nền, nạp lười

frame, nền, nạp lười

Objects (frames, nền, lazy load)

**Bộ nhớ:** frame được giải phóng theo LRU (`MAX_LOADED`) xuống PNG trong IndexedDB. Luôn `await ensureLoaded(f)` trước khi đọc `f.canvas`. Nền nạp lười (vd. nền của frame tách từ video) cũng được giải phóng theo LRU riêng (`loadedBg`, `MAX_BG`), nên cũng phải `await ensureLoaded(bgOf(f))` trước khi đọc `bg.canvas` của frame không phải frame đang xem.

## `view` · zoom, xoay, 🪞 lật khung

zoom/xoay khung

**View**: `vs`/`vtx`/`vty`/`vr`, `viewMat()`, `scrToDoc()`, `fitView()`, `rotateView90()`; 🪞 `vf` = -1 lật ngang khung nhìn (`flipView`, nút `#flipBtn` cụm nút xem, nhãn `#flipBadge` chạm = thôi lật): chỉ `viewMat`/`scrToDocWith`/`setViewAnchor` đổi, bài vẽ không đổi. 📌 Ảnh tham khảo (`ref-board.js`, Menu → Xem `rbToggle`): thẻ `#rbCard` ghim trong `#stage` (kéo `.rbGrip` = dời, `.rbSize` = cỡ, kéo/chụm/lăn trên ảnh = dời/phóng `RB`, chạm 2 lần = cả ảnh), 1–4 ảnh (`rbAdd`, ≤ `RB_MAX` px dataURL), `S.refs = {imgs, k, x, y, w, open}` lưu dự án + ZIP (`timing.refs`), không vào video, không vào undo; `tests/test_lat_khung_tham_khao.py`

## `undo` · `pushEntry`, undo tự động

`pushEntry`, undo tự động

Ngoài ra có **undo tự động** (`histSnap`/`histCheck`/`histApply`): mỗi `scheduleSave()` hẹn kiểm tra sau 400 ms; nếu trạng thái nhẹ (thứ tự/thời lượng frame, nền, mảnh puppet, tư thế, chữ/camera, âm thanh, rig, ảnh mờ, nền video) đổi mà không có `pushEntry` nào thì tự đẩy 1 bước `snap`. Vì vậy thay đổi mới chỉ cần gọi `scheduleSave()` là hoàn tác được. Pixel và nét vector **không** nằm trong snapshot: vẫn phải tự `pushEntry`. Đừng sửa canvas của mảnh tại chỗ (hãy tạo canvas mới) để snapshot giữ được bản cũ. Lịch sử tối đa `UNDO_MAX` = 400 bước. Sau một `pushEntry` riêng, thay đổi nhẹ chỉ được "che" 150 ms (`histCover`); `pushEntry` của bước pixel/nét ghi trước thay đổi nhẹ đang chờ thành bước riêng (`histLight`), nên thao tác nhanh ngay sau khi vẽ vẫn hoàn tác được (`tests/test_luong_chinh.py`).

## `edits` · lưu, ảnh nhỏ

lưu, ảnh nhỏ

**Xoá frame / Xoá hết hoàn tác được**: `removeFrameAt` + entry `del`; Xoá hết dùng entry `wipe` (`wipeSnap`/`wipeSwap`). Frame bị xoá được "cất" bằng `parkObj` (giữ PNG, nhả canvas).

**🖼 Nền chung cho nhiều frame** (thanh Chọn nhiều, `mselBg`, `tests/test_nen_chon_nhieu.py`): 🖼 Nền mới chung = các frame đã chọn (không cần liền nhau) dùng 1 nền trống mới; 🖼 Dùng nền frame này = lấy `bgId` của frame đang xem. Hoàn tác qua undo tự động.

## `render` · vẽ màn hình, vùng an toàn

canvas làm việc, vẽ màn hình, vùng an toàn Shorts

Render, Strokes, Fill, Lasso/floating (`floatFromImage`), Undo, Timeline, Playback

**📝 Giấy can** (`ppTracing`/`ppDrawTrace` trong render.js, `S.ppTrace`, công tắc trong Menu): cầm Bút/Tẩy/Đổ màu ở lớp không phải Nền (hoặc đang ✂ Cắt từng bộ phận) thì nhân vật ghép vẽ mờ 40% và **dưới** lớp Màu/Nét, để đồ qua và đổ màu được. Phát/xuất không đổi.

## `init`

Video nền, Panel tabs, Wizard (🚀 Làm nhanh), Menu/Help, Init, PWA

## `pwa` · cập nhật, 📲 cài app

cập nhật

**📲 Cài app + cuộn bảng trên tablet** (`tests/test_cuon_bang_ghep.py`): manifest `display_override: [fullscreen, standalone]` + `id`. `pwa.js` giữ `beforeinstallprompt` (`installEvt`), Menu → 📲 Cài Frame thành app (`installDialog`: hiện hộp cài của Chrome, không có thì `installHelp` hướng dẫn: mở bằng chính Chrome, không trong app khác/ẩn danh) và ⛶ Toàn màn hình (`fullscreenToggle`). `input.js` chặn `touchmove` trên `#stage` (không cho trang cuộn/zoom) **trừ** khi 1 ngón vuốt trên bảng cuộn được (`touchScrollable`): trước đây bảng Ghép/Chữ & FX không cuộn được bằng ngón tay.
