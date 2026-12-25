# Xuất video, ảnh

Thư mục: `src/js/export/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `video-fast` · ⚡ WebCodecs + mp4Mux

⚡ WebCodecs + mp4Mux

**⚡ Xuất video nhanh** (`exportVideoFast`, trước phần MediaRecorder): WebCodecs `VideoEncoder` (H.264, `fastVideoCfg`) vẽ từng frame 30 fps không cần chờ thời gian thực, âm thanh trộn offline (`vxMixAudio` = `scheduleAudio(..., lead=0)`) rồi `AudioEncoder` (AAC, không có thì Opus), đóng gói bằng `mp4Mux` (tự viết, 1 sample/chunk, moov ở cuối). Có nền video, máy không hỗ trợ, hoặc tắt trong Menu (`S.fastVideo`) thì quay thường như cũ.

## `cover` · 📸 ảnh bìa

📸 ảnh bìa

**📸 Ảnh bìa Shorts** (`coverDialog`, `drawCoverText`): frame + chữ to (3 kiểu, 3 chỗ), lưu PNG W×H hoặc thêm làm frame đầu 0,5 s.

## `logo` · 🏷 logo kênh

🏷 logo kênh

**🏷 Logo kênh** (`logo.js`, `tests/test_logo_kenh.py`): mọi nút 🎬 Xuất video (`#videoBtn`, `#fxExport`, `#fxExport2`, Menu, 🚀 Làm nhanh) gọi `exportVideoAsk`: hộp thoại tải logo (`logoFromFile`: ≤ 600 px, bỏ giấy trắng nối viền `aiWhiteMask`, cắt sát `kitOpaqueBox`; giữ cả ảnh gốc `raw` cho ô Giữ nền), bật/tắt, góc (`LOGO_CORNERS`, mặc định ↗ trên phải), cỡ (`LOGO_SIZES` = tỉ lệ bề ngang khung), độ rõ, rồi `logoReady()` + `exportVideo()`. Lưu localStorage `fs-logo` (dùng chung mọi dự án, không vào dự án/ZIP). `drawLogo` vẽ trên cùng ở cuối `drawFrameFx` (sau chuyển cảnh/chữ/chớp) nên có trong video, GIF/PNG, ảnh bìa và lúc ▶ Phát, không có trên khung đang sửa. Id/thuộc tính dùng tiền tố `logo` (đừng dùng `lg…`: trùng Dòng layer, vd. `#lgBody`).

## `motion-blur` · 💨 nhoè

💨 Nhoè chuyển động: `MB` = localStorage `fs-mblur` {on, lv}, `MB_LV` Nhẹ/Vừa/Mạnh = n lần vẽ trong cửa trập; `mbDrawFx` = trung bình n lần `drawFrameFx` ở thời điểm lệch nhau trong frame, gọi từ `exportVideoFast` khi `mbOn()`; hàng `mbRowHtml`/`mbWire` trong hộp 🎬 Xuất video (ẩn khi chọn GIF/PNG), 👁 `mbPreview`; `tests/test_nhoe_chuyen_dong.py`

## `export-formats` · MP4, GIF, PNG

MP4 · GIF · PNG

## `aspect` · 📐 nhiều tỉ lệ

📐 Nhiều tỉ lệ: hàng `#xrRow` trong hộp 🎬 Xuất video (MP4) Gốc · 9:16 · 4:5 · 1:1 · 16:9, tỉ lệ trùng gốc không hiện (`xrKeys`), nhớ ở `S.xfOpt.ars/arMode/arPos`; W×H của dự án KHÔNG đổi: `XR` = tỉ lệ đang xuất, `xrOut()` = cỡ file (cạnh ngắn = cạnh ngắn dự án), `xrDraw(ctx, fn)` vẽ khung đầy đủ vào canvas tạm rồi `xrCompose` (✂ cắt theo `xrCropRect`, khung vàng kéo được trên ảnh xem trước / 🌫 nền mờ = thu nhỏ rồi phóng lại, không `ctx.filter`); dùng trong ⚡ Xuất nhanh và quay thường; `xrTextWarn` cảnh báo chữ ra ngoài khung cắt. Chọn khác Gốc thì `xfRun` → `xrQueue(keys)`: `exportVideo({msg, isCancelled})` lần lượt (có `q` thì không tự mở hộp tiến độ/hộp xong, trả `{blob, ext}`), 1 cửa sổ tiến độ + Huỷ, xong mỗi file 1 nút 💾 (tên có `-1x1`, `-16x9`); `tests/test_ti_le_xuat.py`

## `preflight` · ✅ kiểm tra trước khi xuất

✅ Kiểm tra trước khi xuất: ô `#pfBox` đầu hộp 🎬 Xuất video (`pfBoxHtml`/`pfWire` trong logo.js), `pfCheck()` chạy `PF_RULES` = các hàm `(cx = {T, total, aud}) → [{lv: red|yel, text, i}]` (thêm luật = thêm 1 hàm): 🔴 chữ lòi ra vùng an toàn `safeRect` (`pfTextBox` đo như `drawTexts`), 🟡 dài hơn `PF_SHORTS_MAX`, âm thanh dài/ngắn hơn hình, im lặng ≥ `PF_SILENCE` (`pfAudible` từ `atlClips`), frame đầu trống, chữ hiện ít hơn `PF_WORD_S`/từ; "Tới chỗ đó" = `pfGo`; bấm Xuất: `pfGate` chỉ hỏi khi có 🔴. 📱 `pfPhone()` = `#pfPh` toàn màn hình, khung điện thoại vẽ bằng `drawFrameFx` trên cache phát (`buildPlayCache`) theo đồng hồ riêng `PH` + `scheduleAudio`, nút Shorts giả (HTML, không logo thật), chạm/Space = dừng/tiếp, Esc/✕ = đóng, phím của app bị chặn khi mở; `tests/test_kiem_tra_xuat.py`

## `range` · ✂ xuất một đoạn

✂ Xuất một đoạn: hàng `#xsRow` trong hộp 🎬 Xuất video, `xsChoices()` = Cả phim / Cảnh này (`sceneList`) / Frame ☑ chọn nhiều / 🔁 Vùng lặp / Từ mốc tới mốc (`#xsA`/`#xsB`, mốc ngược thì khoá nút Xuất); `xsRun(fn)` đặt `XS = [ia, ib]` trong lúc xuất, `xsIdx()`/`xsSpan(T)` = chỉ số + giây đầu/cuối: `exportVideo` (tiếng `scheduleAudio(…, ta, tb)`), ⚡ `vxMixAudio(total, sr, t0)`, GIF (`xfTimes`), PNG (`exportPngSeq`) đều đọc; `tests/test_xuat_mot_doan.py`

## `sprite` · 🧩 sprite sheet

🧩 Sprite sheet = định dạng `sprite` của `XF_FMTS`: `spExport` 2 lượt (đo khung chung có hình `spAlphaBox` rồi vẽ vào ô lưới), nền trong suốt = Màu + Nhân vật + nhân vật ghép + nét (`spDrawFrame`) hoặc cả nền, cao ô `S.xfOpt.spH`, ZIP = PNG + JSON kiểu TexturePacker hash (`duration` ms, `animations.film`)

## `svg-export`

🔷 Xuất SVG = định dạng `svg` của `XF_FMTS`: `svRec()` = canvas giả ghi moveTo/bezierCurveTo/arc/fill/stroke/gradient thành `<path>`, nên `drawVec(svRec(), f.vec)` cho SVG giống hệt khung (chuyển màu, lỗ evenodd, độ đậm, nét dày mỏng); `S.xfOpt.svBg` `none` chỉ nét / `img` = phần còn lại (`drawFrameBase` với `showVec` tắt) thành 1 `<image>` PNG dưới nét; `svFrame(i, o)`, `svExport` (1 frame = .svg, nhiều frame theo `xsIdx` = ZIP `frame_000N.svg`); hàng `#svRow`; `tests/test_xuat_svg.py`

## `alpha-video` · 🫥 video trong suốt

🫥 Video trong suốt = định dạng `webma` của `XF_FMTS`: `xaExport` đặt cờ `XA` rồi `exportVideo(q)` (bỏ ⚡ nhanh vì VideoEncoder chưa mã hoá alpha, chỉ WebM VP9/VP8 qua MediaRecorder, ảnh frame PNG, xoá khung mỗi lần vẽ); `XA` làm `drawFrameBase` bỏ trắng/lớp Nền/🌄/🏃, `drawFrameFx0` bỏ nền video + màu phim, `xrDraw` không tô trắng; `xaHasAlpha` giải mã lại file, máy làm mất alpha (iPad, vài Android) thì báo + gợi ý 🗂 Chuỗi PNG; `tests/test_video_trong_suot.py`

## `lottie`

🎞 Xuất Lottie = định dạng `lottie` của `XF_FMTS`: `lotRec()` = canvas giả như `svRec` ghi moveTo/lineTo/bezierCurveTo/quadraticCurveTo/arc (cung → Bézier ≤ 90°) thành `sh` {v, i, o tương đối, c} + `fl`/`st`/`gf`/`gs` (evenodd = `r: 2`, độ đậm = `o`), mỗi fill/stroke 1 nhóm `gr`, thứ tự đảo (đầu mảng = trên cùng); `lotBuild(ia, ib, o)`: mỗi frame 1 layer hình ty 4, ip/op = `frameStartTimes` × `LOT_FR` 30, frame liền nhau nét y hệt gộp 1 layer; `S.xfOpt.ltBg` `img` = phần còn lại (`drawFrameBase` với `showVec` tắt) thành asset PNG base64 + layer ảnh ty 2 dưới nét; `lotExport` = 1 file `.json` theo `xsIdx`; hàng `#ltRow`; chữ/camera/hiệu ứng/âm thanh không vào; `tests/test_xuat_lottie.py` (so pixel bằng bộ vẽ Lottie nhỏ trong test)

## `loop` · 🔁 vòng lặp

🔁 Vòng lặp hoàn hảo, Menu → Xuất: `lpDialog`; `lpDiff()` = chỗ lệch frame cuối ↔ đầu theo từng nhân vật (`ppRootPos`, góc mảnh, cỡ, ẩn) + camera (`camAt`); xem trước `lpPreview` = frame cuối (tạm áp `lpApplyLast` rồi trả lại) đè mờ frame đầu; 🔁 Xem nối vòng = `pfPhone({seam: giây})` (đồng hồ `PH.u` chạy 0…2L, `PH.t` = L giây cuối rồi L giây đầu, `PH.jumps`); ✓ Làm khớp = `lpMatch(o)` trong `ppSnapStep`: `ppSetCharPose` frame cuối = dáng frame đầu (keyframe của layer, frame giữa tự chuyển) + `lip.mv`, `cam` = `camAt(0, 0)`, 🥁 `lpBeat()` = nhịp gần nhất (ưu tiên đầu ô 4 phách trong 1 nhịp) → đổi `dur` frame cuối; tuỳ chọn `S.lpOpt`; `tests/test_vong_lap.py`

## `timelapse` · ⏩ quá trình vẽ

⏩ Video quá trình vẽ: `S.tlRec` (Cài đặt + công tắc `#tlOn` trong hộp, mặc định tắt); `pushEntry` gọi `tlNote` → chụp `drawFrameBase` thu nhỏ `TL_W` JPEG vào IDB `tl:<pid>` = {seq, list, bytes} + `tl:<pid>:<n>`, giãn `TL_WAIT`/`TL_GAP`, quá `TL_MAX` bỏ xen kẽ giữ đầu + cuối; `tlDialog` (Menu → Xuất) xem trước, 15/30/60 s + giữ 2 s cuối (`tlPlan`), `tlExport` WebCodecs + `mp4Mux` (không có thì WebM), 🗑 `tlClear` (cả khi `trashPurge`); `tests/test_qua_trinh_ve.py`

## `quality` · fps, độ nét, từng cảnh

🎞 Khung/giây + độ nét + 🎬 Xuất từng cảnh, Võ Lâm H: hàng `#vqRow` trong hộp 🎬 Xuất video (MP4, `vqRowHtml`/`vqWire` trong `xfRowHtml`/`xfWire`): `S.xfOpt.vfps` ∈ `VQ_FPS` 24/25/30/60, `S.xfOpt.res` ∈ `VQ_RES` Gốc/2K/4K; `vxFps()` dùng ở video-fast.js (mdhd timescale = fps·1000), motion-blur.js, cover.js (`captureStream`); `vxResSize(w, h)` chỉ ⚡ Xuất nhanh: vẽ ở cỡ `xrOut()` vào canvas `mid` rồi phóng mượt; `fastVideoCfg(w, h, fps)` bitrate theo cỡ. `vqScenes(opt)` (Menu → Xuất `xscenes`): mỗi cảnh `sceneList` 1 file qua `XS` + `exportVideo(q)`, file xong cất ngay IDB `xq:<pid>:<id frame đầu cảnh>`, danh sách `xq:<pid>` = {done: [{id, sig, name, size, ext}]}; lần sau hỏi ▶ Xuất tiếp / Làm lại (`vqStillDone`: sig = id + dur các frame của cảnh), `vqDone` 💾 từng file + 🗑 `vqClear`; `tests/test_xuat_hang_loat.py`

## `brand` · 🏷 kênh của tôi

🏷 Kênh của tôi, Menu → Xuất: `brDialog`; bộ nhận diện THEO MÁY ở IDB `brand-kit` = `BR = {name, cols[3], ts kiểu chữ, intro, outro}`, đoạn = `{v, w, h, frames: [{dur, img JPEG phẳng (`drawFrameBase`), texts, cam, tr, tre, flt, sl, shake, flash}]}` lấy từ frame ☑ hoặc cảnh đang xem (`brSrcIdx`, `brCapture`); `brInsert(kinds)` = frame mới, mỗi frame 1 nền chứa ảnh + `f.brand = {k, v}` (H_FKEYS, lưu, ZIP), chữ đổi sang kiểu chữ kênh + `{kênh}` = tên kênh (`brText`), 1 bước undo `ppSnapStep`; sửa bộ nhận diện KHÔNG đổi dự án: `brStale` + 🔄 Cập nhật / ✕ Bỏ (`brRemove`); ô tích `#brNew` trong 📁 Dự án (`brNewRowHtml`/`brNewOn`/`brAddToNew`); logo = `vxLogo` (logo.js); 📤📥 file `.fsbrand.json` (`brExportFile`/`brImportText`) mang sang máy khác, bật ☁ thì tự đi theo (`machine-sync`; logo `fs-logo` thì chưa); `tests/test_kenh_cua_toi.py`
