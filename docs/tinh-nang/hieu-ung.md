# Chữ, camera, hiệu ứng, kho hình, nền

Thư mục: `src/js/fx/`, `src/js/assets/`, `src/js/scenes/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `text-camera` · chữ, camera, SFX

chữ, camera, SFX, nhép miệng, xuất video thường

Text/camera/FX + SFX tổng hợp + lip sync + xuất video MP4 (MediaRecorder)

**🎥 Camera** (tab trong Chữ & FX): key trên frame `f.cam = {z, x, y, tr?, d?}`. `camAt(i, tIn)` tính theo **thời gian**: key cũ (không có `tr`) lia tới key sau (2 key liền nhau = đổi ngay); key mới `tr:'cut'` = đổi ngay tại frame đó, `tr:'smooth'` = bắt đầu đẩy từ frame đó, tới nơi sau `d` giây (1 frame tĩnh dài vẫn đẩy được). `camEdit(i)` = khung hiển thị khi sửa. Ở tab Camera: kéo ngoài khung = vẽ khung mới (`camFromRect`), kéo trong = dời, kéo chấm góc = zoom; `camKeySet` đặt key; nút 🔍 Cận cảnh / 🎬 Đẩy vào (`camPreset` rồi chạm). Test `test_camera_shots`. **🎥 Nghiêng** (roll): key có `r` = độ (±`CAM_RMAX` 45, nội suy trong `camMix`, `camKeySet` giữ `r` khi khung đổi), `camApply` xoay quanh tâm và phóng thêm `camRollZ` để không lộ góc trống; hàng `cr` ở Thuộc tính → Frame, khung hồng nghiêng trên khung sửa; `tests/test_xoay_camera.py`.

**🎬 Kỹ thuật zoom phim** (`CAM_FX`, `camPresetApply`, `camShotKey` = 1 bước undo kèm SFX): 🔙 Kéo ra, ⚡ Zoom giật, 🥁 Zoom 3 nhịp, 🖼 Lia + zoom chậm (Ken Burns), ↔ Lia máy. Key mượt có thêm `s` (khung đầu, thiếu = camera lúc trước), `e` (`CAM_EASE`: inout/linear/in/out/crash/steps), `k` (tên kỹ thuật), `hit` (rung lúc tới), `hh` (cầm tay, tới key sau). `camFx(i, tIn)` = rung + lắc, chỉ vẽ ở `drawFrameFx0`. GIF chia nhỏ theo `camWins`. 🧍 Cỡ cảnh (`CAM_SHOTS`, `camSubject` = khung nhân vật/hình + tâm đầu `hx`). Nội suy khung giữa 2 key bằng `camMix`: zoom theo log quanh điểm cố định, nên chỗ được chọn đi thẳng vào giữa màn hình, không lượn (`tests/test_zoom_thang.py`). Chỉnh khung: `camSide` start/end (`camEditBox`/`camSetBox`), kéo góc giữ góc đối diện (`camCornerBox`), ⇄ Đảo chiều. `tests/test_zoom_phim.py`.

**✨ Chữ động** (tab Chữ, `TX_IN`/`TX_LP`/`TX_OUT`): chữ có `t.an` (vào: pop/type/up/drop/zoom/spin/fade), `t.lp` (lặp: shake/pulse/float/wiggle), `t.ao` (ra: fade/shrink/up). `txAnim(t, i, tIn)` tính theo thời gian trên cả đoạn frame liền nhau có cùng `id` chữ (`txRun`, do "Giữ cho" tạo), `txSetAnim` đặt cho cả đoạn. Chỉ chạy khi `drawTexts` nhận chỉ số frame (drawFrameFx: phát/xuất); sửa, PNG, ảnh bìa (`trSkip`) = chữ đứng yên. GIF chia nhỏ theo `txWins`. ▶ Xem thử dùng `playRangeOnce`.

## `fonts` · ⭐ font riêng

⭐ Font riêng: file font THEO MÁY ở IDB `user-fonts` = [{id, name, ext}] + `ufont:<id>`, `ufLoadAll` nạp bằng `FontFace('fsu <tên>')` lúc mở app (`ufReady`, có trong `fontsReady`); chữ có `t.font` = tên, `fxFont(style, font)` dùng font đó khi `ufHas`, thiếu thì font có sẵn + `ufWarn` báo 1 lần; hàng `#ufRow` tab 🔤 Chữ (`ufSync` trong `fxSyncBar`): chạm = `ufChoose` (chữ đang chọn cả đoạn `txRun`, undo tự động; hoặc `ufNew` cho chữ thêm sau), giữ = `ufRemove`, ＋ `ufPick`; ZIP: `ufZipOut` → `fonts/…` + `timing.fonts`, `ufZipIn` khi mở; đi theo ☁ (`machine-sync`); `tests/test_font_rieng.py`

**Font chữ truyện tranh Bangers** nhúng base64 (`@font-face` đầu file, 3 bộ chữ có tiếng Việt), không lấy từ Google Fonts nữa để chạy offline. Trước khi xuất ảnh/video thì `await fontsReady()`. Xuất chuỗi PNG chia thành nhiều ZIP khi vượt `PNG_ZIP_PART` (mỗi phần bấm 💾 Lưu để có thao tác người dùng). `tests/test_xuat_offline.py`.

## `speech-bubbles` · 💬 bong bóng thoại

💬 Bong bóng thoại: chữ kiểu `bubble` có `t.bk` say/think/yell/whisper (`bbDraw` thay nhánh bóng cũ trong `drawTexts`, nhận `T0` = transform trước camera), đuôi `t.ta = {id, x, y}` bám mảnh (`bbTip`: tư thế `ppPoseAt`/`ppPoseFor0` + camera khi xuất) hoặc `t.tp` cũ; chấm hồng `bbEditDraw`/`bbHit`/`bbStart` action `bbtail` trong input.js, thả lên mảnh (`ppHit`) khi `BB.follow` (localStorage `fs-bb-follow`); `bbSetRun` áp cho cả `txRun`; hàng `#bbRow` `[data-bbk]` tab Chữ. 🏷 Nhãn dán `ASSET_CATS.stick` = `STK_ITEMS` vẽ bằng code; `tests/test_bong_bong_thoai.py`

## `infographics` · 📊 đồ hoạ thông tin

📊 Đồ hoạ thông tin: `IG_KINDS` score/clock/count/bar/num/top vẽ bằng code (`igPaint(ctx, g, {tRun, runLen, tFilm, total})`, font Bangers, không logo thật); frame có `f.ig = [{id, k, x, y, s, o}]` (H_FKEYS, `lookCopy`, 3 chỗ lưu, 🧹 Gỡ hiệu ứng), frame liền nhau cùng id = 1 đồ hoạ (`igRun`): đồng hồ/đếm ngược/bộ đếm chạy theo thời gian trên cả đoạn, thanh tiến độ theo cả phim; KHÔNG sửa tại chỗ (`igMap` tạo mảng + object mới) → undo tự động. Thêm: hàng `#igRow` tab Chữ (`igSync` trong `fxSyncBar`), thẻ `igLibItems` trong Kho → Hình, Menu → Chèn; `igAdd(k, at)` = frame này tới hết cảnh (thanh tiến độ = cả phim). Công cụ Chữ & FX: `igStart` (đầu `startAction`, `fingerActs`) action `igmove`/`igsize` dời/đổi cỡ cả đoạn, chạm = `igEdit` (✓ Từ frame này = keyframe, Cả đoạn, 🗑); vẽ `igDraw` trong `drawFrameFx0` (ngoài camera, dưới chữ) + `igEditDraw` ở render; `tests/test_do_hoa_thong_tin.py`

## `my-styles` · 💾 kiểu của tôi

💾 Kiểu của tôi: hàng `.msRow[data-msg=text|cam|look|trans]` trong 4 tab Chữ & FX, `MS_GROUPS[g] = {grab, apply, label}` (thêm nhóm = 1 mục), lưu THEO MÁY ở IDB `my-styles` (`msSave`/`msList`/`msRemove`/`msRename`, đi theo ☁ (`machine-sync`)), chạm = `msApply`, giữ = `msManage`; chữ = cả `txRun` của chữ đang chọn, không chọn thì `msTextNext()` cho chữ thêm sau (fxAddText); camera = `fxEdit` giữ chỗ đang nhìn, chỉ lấy zoom + cách chạy; hiệu ứng = `MS_LOOK` trên `lkIdx()`; chuyển cảnh = `f[trKey()]`; nạp sau khi cả script chạy xong (`dbp` của persistence.js khai báo sau); `tests/test_kieu_cua_toi.py`

## `gag-sound` · 🤡 âm thanh hài

🤡 Âm thanh hài: `GS_NEW` thêm vào `SFX` 10 tiếng tự tổng hợp có `gag: 1` (không vào hàng chip 🔊, toolbar.js lọc), `sfxBuffer` gọi `GS_SYN[kind]({oc, out, d, noise, osc, envAt, thump, hiss})`; nạp ngay sau text-camera.js; chip `#gsBtn` cuối `#fxSfx` / Menu → Chèn → `gsDialog` (`GS_GROUPS`, ▶ nghe, ＋ `gsAdd` = 1 entry `sfxadd`)

## `cam-follow` · 🎯 camera bám

🎯 Camera bám nhân vật: nút `#cfBtn` hàng 🧍 Cỡ cảnh tab Camera → `cfDialog` (đích = layer hoặc đầu `cfTargets`, mức `CF_LV` Sát/Vừa/Lỏng = vùng chết × nửa khung + nửa cửa sổ làm mượt, zoom); `cfIdx` = frame ☑ hoặc từ frame này tới hết cảnh; `cfPlan`: `cfPoint` (tâm layer `fiLayerAt` / tâm hình mảnh, tư thế `ppPoseFor0`, ẩn = giữ điểm cũ) → tâm camera chỉ dời khi điểm ra ngoài vùng chết → `cfSmooth` trung bình trượt giữa (cửa sổ co ở 2 đầu, không trễ) → `camClamp`; `cfApply` = 1 `ppSnapStep`: mỗi frame 1 key thường `{z, x, y, tr: smooth, e: linear, s = tâm frame này, d = thời lượng frame, k: 'follow'}` tới tâm frame sau, nên phát mượt và sửa tay được; `tests/test_camera_bam.py`

## `director` · 🎬 đạo diễn camera

🎬 Đạo diễn: `#drBtn` hàng 🧍 Cỡ cảnh / Menu → Xem → `drDialog`; `drApply({k, all, beat})` = 1 `ppSnapStep`: xoá `cam` trong cảnh (`sceneList`) rồi đặt theo `DR_PATTERNS` est/reveal/push/talk/third/none; khung = `drShot(f, cỡ CAM_SHOTS, rid, third)` (camSubject với `ppOnlyRoot`); `drSubjects` = layer đang chọn rồi layer to nhất; cảnh kết thúc đang zoom mà frame đầu cảnh sau không có key thì thêm key toàn cảnh

## `fight-director` · cỡ cảnh đánh nhau

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/fx/fight-director.js`.

## `fight-vfx` + `-paint` + `-ui` + `-api` · 🐉 nội lực

**🐉 Nội lực và máy quay** (`src/js/fx/fight-vfx.js` dữ liệu + neo + thời gian + tiếng · `fight-vfx-paint.js` hình vẽ `FV_DRAW` · `fight-cam.js` máy quay + kịch bản song long · `fight-vfx-ui.js` bảng `fvDialog` · `fight-vfx-api.js` `window.FrameStudioFightFx`; `docs/hieu-ung-noi-luc.md`; Menu → Nhân vật `fightfx`, 🔎; `tests/test_hieu_ung_noi_luc.py`): hiệu ứng ở frame bắt đầu `f.fv = [{id, k ∈ FV_KINDS, g, to, j, p, o, ms, d, hold, col, a, sz, seed, sh}]` (H_FKEYS, 3 chỗ lưu, 🧹 `fv`, `frameCopyOf` không chép), mảng + object mới mỗi lần đổi, ghi bằng `fvPut` trong 1 `ppSnapStep` (`fvWrite` / `fvCommit`). KHÔNG lưu hạt: công thức đóng theo (seed, giờ phim). Vị trí trong toạ độ thế giới của 🏟 sân khấu, chiếu qua `c3View`; `drawPuppet` gọi `fvUpTo` trước mỗi nhân vật theo độ xa nên thân rồng chui ra sau lưng rồi vòng ra trước. Tiếng = đoạn SFX thật có `fv: id`. `S.fvm = {fx, sh, zm, sd}` = tắt hiệu ứng / rung / zoom 2D / tiếng khi xem và xuất (bản sạch và bản đủ từ cùng timeline; timeline không đổi). Xem thử: `FV_DRAFT` + `fvShot` không đụng dự án. Máy: `fqWide` = 1 key 🎥 3D đứng yên đủ chỗ cho đầu rồng, `fqPush` = key `f.cam` đẩy vào lúc vận khí rồi về 1× TRƯỚC khi rồng hiện, `fvCheck` = ai bị cắt khỏi khung ở frame nào. Thêm loại hiệu ứng = 1 mục `FV_KINDS` + 1 hàm `FV_DRAW`. Tiền tố `fv`/`FV`, `fd`/`FD`, `fq`/`FQ` (`fc` là của 🥋 fight-choreo). 🎐 `secondary.js`: nhân vật nhiều góc thì chỉ góc đang hiện lắc, đổi góc thì mảnh cùng loại (duy nhất) hoặc cùng tên nối tiếp độ lắc (`folSwap`).

## `fight-cam` · máy quay trận đấu: xem `fight-vfx`

Xem `fight-vfx`.

## `transitions` · 🎞 chuyển cảnh

🎞 chuyển cảnh

**🎞 Chuyển cảnh** (tab trong Chữ & FX, `TR_KINDS`): `f.tr` = chuyển cảnh ở chỗ nối TRƯỚC frame (frame 1 = mở đầu phim), `f.tre` = chỗ nối SAU frame (frame cuối = kết thúc phim), `{k, d, snd}`, nằm trong undo tự động (`H_FKEYS`). Theo thời gian (`trList`: `side` both/out/in, cửa sổ có thể trùm nhiều frame). `drawFrameFx` → `trRender` vẽ frame vào buffer rồi `trDraw` (mờ qua đen/trắng, hoà cảnh, 📺 tắt/bật TV `trTv`, lau, đẩy, phóng mờ, glitch, khép tròn). Kiểu cần 2 hình (`two`) lấy hình frame kia qua `trSrc` (phát: `playTrSrc` = cache phát; xuất: `trSrcCache`). GIF chia frame trong chuyển cảnh thành ảnh 1/20 s; PNG/ảnh bìa bỏ qua (`trSkip`). Tiếng (`tvoff`/`tvon`/`glitch`/`whoosh`) lên lịch trong `scheduleAudio`. `tests/test_chuyen_canh.py`.

## `look` · 🌈 hiệu ứng

🌈 hiệu ứng

**🌈 Hiệu ứng** (tab `look` trong Chữ & FX, `tests/test_hieu_ung.py`): `f.bgs = {d, v}` 🏃 nền chạy (`bgsOff(i)` cộng dồn theo thời gian từ đầu đoạn liền nhau cùng nền/cảnh, `drawBgImg` lát ảnh kiểu soi gương nên không có đường nối; khi vẽ ở lớp Nền thì hiện nền đứng yên), `f.sl = {k: h/v/focus, c}` đường tốc độ (`drawSpeedLines` sau nền, trong cache phát) / tia tập trung (`drawFocusLines`, trên cùng, nhấp nháy theo thời gian), `f.flt` màu phim (`drawFilter`, dùng blend mode, không dùng `ctx.filter` vì iPad). Tia tập trung + màu phim chỉ vẽ ở `drawFrameFx0` (dưới chữ) và khi đang mở tab này. Cả 3 nằm trong `H_FKEYS` + 3 chỗ lưu; `lookKey(i)` vào playKey. Nút áp cho N frame (`lkIdx`, hoặc frame chọn nhiều). 📺 `replayMake`: chép N frame tới frame đang xem (hoặc frame chọn nhiều) ra ngay sau, chậm `S.lookOpt.rs`×, `flt='replay'`, chữ "● PHÁT LẠI" cùng id, `tr` glitch ở frame đầu, 1 bước undo (`add`).

## `ghost` · 👻 bóng mờ lướt

👻

**👻 Bóng mờ lướt** (tab Camera, 残影): `f.ghost = {n, c?}` (H_FKEYS + 3 chỗ lưu). `drawGhosts` vẽ lớp Nhân vật + puppet + nét vector của n frame trước (dừng ở đầu cảnh) mờ dần, dưới nhân vật frame này; gọi trong `render`, `drawFrameBase`, `buildPlayCache` (`ghostKey` vào playKey). Trước khi xuất phải `await ghostLoad(f)`.

## `bg-blur` · 🌫 mờ nền

🌫 Mờ nền: key `f.bb = {v}` 0–100 ở frame (H_FKEYS, `lookCopy`, 3 chỗ lưu, 🧹 Gỡ hiệu ứng), `bbAt(i)` = giữa 2 key mờ dần theo thời gian (smoothstep), sau key cuối giữ, trước key đầu = nét; chỉ làm mờ hình lớp Nền (không 🌄/video): `drawBgImg` → `bbImg` → `bbBlur` thu nhỏ rồi phóng lại từng bậc (không `ctx.filter`), cache LRU `BB_CACHE` (`BB_MAX`) theo (ảnh, `bg.ver`, cỡ, mức bậc 2%), `bbKey` vào `lookKey`; hàng `bb` ◆ ở Thuộc tính → Frame (`bbRows`) + thanh trong Nền ▾ (`bbMenuRow`). Tiền tố `bb` còn có ở speech-bubbles (`bbDraw`, `BB`): đừng đặt trùng; `tests/test_mo_nen.py`

## `pano` · 🌄 nền dài

🌄 nền dài

**🌄 Nền dài** (`pano.js`, Nền ▾ → 🌄 Nền dài, tab 🌈 Hiệu ứng `#pnOpen`, `tests/test_nen_dai.py`): nền rộng hơn khung (1,5–8 × W, cao H), khung nhìn trượt dần qua các frame. `S.panos = [{id, name, w, layers: [{id, name, k, png}]}]` (lớp sau → trước, `k` = tốc độ parallax: 1 Gần, 0,5 Giữa, 0,2 Xa, 0 Đứng yên). Pano/lớp **không sửa tại chỗ**: sửa = object mới (pixel đổi thì lớp có id mới), nên undo tự động (`panos` trong `histSnap`) giữ bản cũ; lớp chỉ giữ PNG, canvas ở cache `PN_CV` theo id lớp (`panoCv` giải mã lười, `panoReady()` trước khi phát/xuất: có trong `buildPlayCache`, `fontsReady`, `exportVideo`, ZIP; `panoGc` nhả canvas không dùng). Frame: `f.pan = {id, x, lp}` = mép trái khung ở x (lớp dời x·k), `lp` = 🔁 lặp (vẽ 2 khúc nối đuôi); trong `H_FKEYS`, `lookCopy`, lưu (blob `n:<id lớp>`) + ZIP (`pano/…png`, `timing.panos`). `drawPano` vẽ DƯỚI lớp Nền của frame (render, `drawFrameBase`, cache phát, ảnh nhỏ, ZIP), `panoKey` vào `lookKey`. Hộp thoại `panoDialog` → `panoApply(id, a, b, {dir, sp: 'fit'|tốc độ khung/giây, lp})`: x theo thời gian (🎯 Vừa hết nền = đi hết bề ngang trong đoạn; tốc độ thì nối tiếp frame trước cùng nền). Xưởng `#pnWrap` (dùng chung CSS với 🦴 Xưởng qua `:is(#rsWrap,#pnWrap)`): bút/tẩy (`makeBrushEngine`, chỉ ghép lại vùng bẩn), **trợ giúp vẽ** (`tests/test_net_thang_nen_dai.py`): 📏 Nét thẳng / ▭ Chữ nhật (kéo, xem trước trong `pnDrawAids`; `pnShapeEnd`: gần ngang/dọc/chéo 45° thì thẳng hẳn; vẽ qua bút thật `pnStrokePath` = 1 bước undo), 📐 Thước = đường ngang chạy suốt nền (`PE.gd` → `P.gd`, lưu + ZIP; chạm = thêm, kéo = dời, kéo ra ngoài = bỏ; trong undo của xưởng qua `pnSnapL`), ▦ Lưới (`pnGridStep` = H/12), 🧲 Hút (`pnSnapPt`: bám thước, lưới, mép, chỗ nối khung), 🪣 `pnFill` (đổ cả vùng trống chạm mép), 💧, lớp (＋, ⏫⏬, 🗑, tốc độ), độ dài, 🖼 ảnh vào lớp (bỏ giấy trắng `rsCutPaper`), ▶ Xem thử parallax, bản sao mờ "↻ đầu nền" sau mép phải để vẽ chỗ nối khi lặp. Undo riêng: `{px: uid, x, y, before, after}` + ảnh chụp danh sách lớp (`pnSnapL`); canvas còn dùng chung với `PN_CV` được chép trước lần sửa đầu (`pnOwn`). ✓ Xong (`pnFinish`) = 1 bước undo (`histFlush`), pano mới thì mở luôn hộp thoại áp.

## `glow` · ✨ lóe sáng

✨ lóe sáng ở cửa

**✨ Lóe sáng ở cửa** (`glow.js`, hàng trong tab 🌈 Hiệu ứng, `tests/test_loe_sang.py`): `f.gl = {id, x, y, w, h, sh: door/arch/round, c, s, k: burst/steady/pulse, ray, fl, z: back/top, fi, fo}`. ⬚ Khoanh chỗ sáng (`glPick`, action `gldraw`) → `glMark` áp cho N frame (`lkIdx`); khung vàng: kéo trong = dời, chấm góc = to/nhỏ (`glHit`/`glStart`/`glMove`/`glEnd`, cả đoạn cùng `gl.id` = `glRun`). `glLevel(i, tIn)` theo thời gian phim trên cả đoạn: hiện dần `fi` / tắt dần `fo`, ✨ lóe = trắng cả màn hình (`w`) lúc sáng đủ. `z: 'back'` vẽ ngay trên nền, DƯỚI lớp Màu/Nhân vật/nhân vật ghép (`drawGlowBack` trong `drawFrameBase`, cache phát + `glKey` trong `lookKey`, `glEditBack` trên khung sửa) nên nhân vật bước ra đứng trước ánh sáng; `top` + chớp trắng vẽ trong camera ở `drawFrameFx0` (`drawGlowTop`). Nằm trong `H_FKEYS`, `lookCopy`, 3 chỗ lưu.

## `fire` · 🔥 vệt lửa

🔥 vệt lửa sau bóng

**🔥 Vệt lửa sau bóng** (`fire.js`, hàng trong tab 🌈 Hiệu ứng + nút `#ballFire` 🔥 Lửa của ⚽ Đường bay, `tests/test_vet_lua.py`): `f.fire = {id, x, y, r, L?, len, sz, c, sp}` = tâm + bán kính bóng ở frame này; frame liền nhau cùng `id` = 1 đoạn (`fiRun`). `L` = id layer (mảnh gốc) để bám theo: tâm/cỡ tính từ tư thế lúc vẽ (`fiLayerAt`, như `ppBoxOf`), 🌊 phát mượt theo tư thế nội suy (`fiAnchor(i, tIn, smooth)`), layer ẩn = không lửa. Đuôi lửa = đường bóng đã đi ở các frame trước trong đoạn (`fiSpine`, Chaikin), thiếu thì kéo thẳng ra sau tới `len × r`, mọc dần 0,2 s đầu. `fiFlames`: 4 lớp lưỡi lửa lồng nhau (đậm → trắng nóng, lưỡi nhọn trôi về sau theo thời gian phim) + giọt lửa rời + ✨ tia lửa (`sp`); màu `FI_COLS`, dài `FI_LENS`, cỡ `FI_SIZES`. `drawFireTop` vẽ trên cùng trong camera (`drawFrameFx0`, khung sửa sau `glEditTop`) với lỗ tròn ở chỗ bóng (clip `evenodd`) nên lửa ôm sau bóng. Đặt bóng: ⚽ Đường bay + 🔥 Lửa (`ballRun` ghi `f.fire` qua `plan.fx`, `fxState` có `fire` nên cả cú sút = 1 bước undo, tắt 〰 Vệt bay trắng) / 🎯 Theo layer đang chọn (`fiFollowLayer`, `lkIdx`) / 👆 Chạm vào bóng từng frame (`fiTap`, action `fitap`: chạm giữa bóng, kéo ra mép = cỡ, tự sang frame sau). Đổi màu/dài/cỡ áp cho cả đoạn (`fiOption`). SFX `fire` (Lửa phừng). Trong `H_FKEYS`, `lookCopy`, 3 chỗ lưu.

## `particles` · 🌧 mưa, tuyết, confetti

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/fx/particles.js`.

## `ball-gags` · ⚽ bóng, combo, 📸 paparazzi

⚽ bóng & combo

**⚽ Bóng & combo** (tab trong Chữ & FX): `ballMode` → kéo vẽ đường → `ballRun` (`ballPlan` chia đường theo tốc độ, `ballItem` vẽ bóng `aBall`/giày + vệt bay + bẹp cuối). Combo 1 chạm `GAGS` (sốc, bóng vào mặt, VÀO!, choáng, tức điên) → `gagApply(i0, {n, pix, fx, sfx})`: thiếu frame thì thêm, vẽ pixel + đổi camera/rung/chớp/chữ + gắn SFX, tất cả là **1 bước undo** (entry `multi` gồm `add`, pixel, `fxe`, `sfxadd`).

**📸 Paparazzi** (hàng trong tab ⚡ Combo, `GAGS.paparazzi` → `gagPaparazzi`, `tests/test_paparazzi.py`): đèn flash (`aFlashPop`: quầng vàng/xanh + sao 8 cánh viền mảnh, sống 2 frame) nháy ngẫu nhiên trên vòng quanh nhân vật (`camSubject`, `papSpots`), vẽ vào lớp Nhân vật (nên nằm sau nhân vật ghép), qua `gagApply` = 1 bước undo. Tuỳ chọn `S.ballOpt.pap` (`papOpt()`: `n`, `k` 1–3 = Ít/Vừa/Dày, `white` = `f.flash` mỗi 4 frame, `snd`). SFX `shutter` + `snaps` (chụp liên tục, ~mỗi giây 1 lần).

## `fx-clear` · 🧹 gỡ hiệu ứng

**🧹 Gỡ hiệu ứng** (`fx-clear.js`, nút `.fxcOpen` ở tab Tạo frame của bảng Ghép + tab 🌈 Hiệu ứng, Menu, `tests/test_go_hieu_ung.py`): `fxcDialog` liệt kê hiệu ứng có trong phạm vi (frame này / ☑ frame đã chọn / từ đây trở đi / cả phim, `fxcFrames`) theo `FXC_KINDS` (🫨 `lip.jg`, 🫠 `lip.bw`, camera, rung, chớp, chuyển cảnh, look, lửa, nền dài, chữ động), 🗑 Gỡ từng loại hoặc 🧹 Gỡ hết = `fxcClear` = 1 bước undo (`ppSnapStep`). Loại hiệu ứng mới thì thêm 1 dòng vào `FXC_KINDS`. Phát thử (`playRangeOnce`) chỉ chạy 1 lần (`playPreview`); `selectFrame` và nút trong `#ppbar`/`#lg` dừng phát (`tests/test_rung_roi_sua_dang.py`).

## `asset-lib` · 🎨 kho hình

Kho hình

**Kho hình** (`ASSET_CATS`, `assetDialog`, `assetToPart`, `assetToFrame`)

Mắt, miệng, biểu cảm, tay, hiệu ứng.

Gắn vào mảnh thì tạo mảnh con có `alts` (hình thay thế theo frame). Bộ nhép miệng = 3 hình, dùng với `fxLipSync`.

## `anim-fx` · hiệu ứng động

hiệu ứng động

Hiệu ứng động (`ANIM_CATS`: 💫 Choáng, 🥊 Đánh nhau, 💥 Chữ âm thanh): mỗi hình là vòng lặp nhiều frame, hàm vẽ nhận `o.t`, số frame + âm thanh ở `items[k][2]` = `{n, sfx}`. `assetToFrameAnim` đặt frame 0, bấm ✓ thì `assetStampAnim` vẽ tiếp lên các frame sau (thiếu thì thêm frame), gắn SFX và ghi undo.

## `martial-fx` · ⚔ hiệu ứng chiến đấu

⚔ Hiệu ứng chiến đấu, Võ Lâm C1: nhóm `martial` ⚔ Võ thuật của `ANIM_CATS`/`ASSET_CATS` (Kho → Hình): vệt chém, chém chéo X, chưởng, va chạm, kiếm chạm kiếm, khí công, khói, bụi đất, tia sét, vẽ bằng code; mục có thêm `sh = {at, a: [..]}` = `f.shake` từng frame từ frame `at` và `fl` = chớp trắng; `assetStampAnim` gọi `mfxShakeEntries` để ghi chúng thành bước `fxe` trong CÙNG 1 entry `multi` (hình + frame thêm + rung + chớp, 1 lần hoàn tác); `tests/test_hieu_ung_chien_dau.py`

## `gag-face` · 😜 biểu cảm hài

😜 Biểu cảm hài: thêm `ASSET_CATS.fx.items.gloom`; `GF_PRESETS` = các hình 💦 Hiệu ứng đặt theo khung mảnh Đầu (`gfHeadBox`, không có Đầu = 35% trên của layer), `gfCompose` ghép thành 1 ảnh → `gfApply` = 1 `ppSnapStep`: 1 layer mới + `tgLink(…, 'both')` vào Đầu, chỉ hiện `o.sec` giây từ frame này (`lip.off`), tiếng; `#gfBtn` tab Tạo frame / Menu → Nhân vật

## `props` · 🗡 đạo cụ

🗡 Đạo cụ, Võ Lâm E1–E2: `ASSET_CATS.prop` = `PR_ITEMS` vẽ bằng code + `PR_META` chỗ cầm/hướng/`up`; `assetToLayer('prop')` → `prAdd` = `imgToLayer(…, {prop})`, mảnh gốc `p.prop = {k, g: {x, y} 0..1, a, up}` qua `ppPartMeta`; 🤲 `prHold(rid, tay)` = 1 `ppSnapStep`: chỗ cầm vào đầu cẳng tay (lưỡi vuông góc cẳng tay phía trên, `up` = đứng thẳng) rồi `tgLink(…, 'both')` (attach.js), frame sau bỏ `tgo`, lần cầm đầu thì frame trước `tgo`; `prDrop(rid, fall)` = từ frame này tư thế = ma trận thế giới (`prPoseFromM`) + `tgo`, ⬇ rơi trọng lực tới `prBottom` của người cầm, đồ dài ngả nằm; hàng `prh`/`prd` ở Thuộc tính → Layer (`prRows`); Kho thả lên nhân vật = cầm (`prLibUse` từ `libUseAsset`); `tests/test_dao_cu.py`

## `scene-lib` · 🏞 nền vẽ sẵn

🏞 nền vẽ sẵn, nền bóng đá

**⚽ Nền bóng đá** (trong `SCENES`, 🏞 Nền vẽ sẵn): `pitch`/`pitchNight` (`scStadium`), `goal` (khung thành có lưới), `stands`, `tunnel`, `locker`, `press`, `trophy`. Hàm phụ `scCrowd` (khán giả, xa nhỏ trước), `scBoards` (bảng quảng cáo trơn, không chữ/logo), `scGrass`, `scLines`, `scBall`, `scShirt`. `tests/test_nen_bong_da.py`.
