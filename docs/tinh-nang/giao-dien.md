# Giao diện, thao tác chạm

Thư mục: `src/js/ui/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `input` · cử chỉ, phím tắt

cử chỉ, phím tắt

Input (cử chỉ, phím tắt), Toolbar, Modal, Persistence, ZIP, Import dialog

**1 ngón tay** (khi tắt "Ngón tay cũng vẽ"): mặc định kéo khung, nhưng `fingerActs` cho ngón tay làm việc ở chỗ cần chạm: chọn chỗ 🔍 Cận cảnh/combo (`fxtap`, chỉ tính khi nhấc ngón mà không có ngón thứ 2), vẽ đường ⚽/〰, kéo chữ, khung camera, mảnh puppet, chấm khớp. Chưa từng dùng bút mà kéo 1 ngón ở Bút/Tẩy thì hiện gợi ý bật "Ngón tay cũng vẽ".

## `toolbar`

Nút bấm tối thiểu 42–44 px. Hỗ trợ cả màn hình ngang và dọc. Màn hình cảm ứng (`@media (pointer:coarse)` cuối `app.css`) tự nới chip/chấm màu/nút mắt lên ~40 px, kể cả khi chưa bật 👆 Nút to. Menu nằm ở thanh trên (bên phải), ↶ ↷ ở đầu thanh trên, nút xem (Onion, Vừa khung, An toàn, Xoay, Ẩn công cụ) thành cột cạnh − 100% + (`tests/test_thanh_cong_cu.py`); ở màn ngang thấp, nút frame hay dùng được đưa lên đầu hàng bằng CSS `order`. Hộp thoại `modal()` đóng bằng Esc. `tests/test_ux_tablet.py`.

**👆 Nút to** (`S.bigUi`, class `body.bigui`). Test `tests/test_more_features.py`.

## `pickers` · bảng màu, bút, ⭐ màu hay dùng

bảng màu/bút

**⭐ Màu hay dùng** (`pickers.js`, `tests/test_mau_hay_dung.py`): ô màu trên thanh trên = `favList()` (`S.favColors` trong settings, thiếu = `PALETTE`, tối đa `FAV_MAX`), vẽ bằng `renderFavSw` vào `#favSw`. Giữ lâu 1 ô = `favSwatchPop` (thay bằng màu đang chọn, 💧 hút để thay, dời ◀ ▶, bỏ); nút ＋ `#favAddBtn` = `favAddPop` (thêm màu đang chọn, 💧 hút nhiều màu liền, về mặc định); bảng màu đầy đủ có mục ⭐. Hút cho màu hay dùng: `pickFav` (`add` ở lại công cụ Dò màu, `#dropBtn` thành ✓ Xong; `set` thay 1 ô). 💧 Dò màu: `pickColorAt` (cả nền video), kéo ngón/bút thấy kính lúp `pickLoupe`, nhấc lên mới lấy màu; ngón tay luôn dò được (`fingerActs`), chạm nhanh 1 ngón ở Đổ màu = đổ (`fingerTap`), kéo vẫn là kéo khung.

## `tool-groups` · nhiều công cụ 1 ô

công cụ chung 1 ô `data-grp`: hiện cái dùng lần cuối `tgSync`, giữ / chuột phải = `tgOpen`; giữ nút chỉ có icon trong `#histGrp`/`#zoomBox` = hiện tên `.tipName`

## `options-bar` · thanh tuỳ chọn

thanh tuỳ chọn: `optCtx`/`optSync` đặt `#top[data-ctx]` theo công cụ + `ppPaint`, CSS cuối `app.css` chọn nút hiện; "Thêm…" `optMorePop` dời nút thật từ `#moreHold` vào hộp theo `OPT_MORE`, nút mới của 1 công cụ thì thêm vào đó

## `side-panel` · bảng bên 3 tab

bảng bên = `#lyrPanel` 3 tab Thuộc tính · Layer · Kho, `S.sideTab`, `sdOpen(tab)`; nút `#lyrBtn` "Bảng" ở thanh trên; Thuộc tính = `sdPropsSync` vẽ các nhóm `{id, title, rows, more}` do `propsFor(sdSel())` (`props-panel.js`) trả về: `sdSel` = layer / mảnh / nét (`vsel`) / chữ (`fxSel`) / frame; hàng `{k, label, type: num|color|select|text|btn|btn2, get, begin/live/commit hoặc set, key}` chỉ gọi hàm sửa có sẵn; nhóm Frame luôn có (thời lượng, zoom camera + ◆, màu phim, chuyển cảnh vào/ra); nút "Thêm…" `sdMore` mở bảng cũ đúng tab; thêm thuộc tính mới = 1 hàng trong `propsFor`, số `.sdNum` kéo ngang = `sdSet`/`sdCommit` 1 bước undo, chạm 2 lần = gõ; nhóm gập nhớ ở localStorage `fs-sd-groups`; màn dọc = tấm trượt từ dưới, `--sheetH` đẩy bảng công cụ lên

## `props-panel` · hàng Thuộc tính `propsFor`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/ui/props-panel.js`.

## `library` · 📚 kho chung

📚 Kho chung = tab Kho của bảng bên: `LIB_TABS` Nhân vật · Bộ phận · Hình · Nền · Chuyển động · Symbol, `libList(tab)` đọc danh sách của kho cũ, mỗi thẻ `{id, name, sub, thumb, use(pt)}` gọi đúng hàm cũ (`charLibAdd`, `plApply`, `assetToPart`/`assetToLayer`, `applyScene`, `myMoApply`, `symApply`); ô `#libQ` tìm không dấu trên mọi kho (`libNorm`), 🕘 Gần đây + ⭐ ở IDB `lib-meta` (theo máy, không vào dự án); chạm = dùng, kéo thẻ thả lên `view` = `libDropPoint` → đặt ở đó (`imgToLayer(…, at)`, `libMoveTo`) hoặc gắn cho nhân vật bị thả lên (`libCharAt`); `LIB.keep` giữ tab Kho khi thêm layer; nút "Mở … đầy đủ" `[data-libt]` = hộp thoại cũ; màn dọc lưới cuộn ngang, kéo lên = thả; thêm kho = 1 dòng `LIB_TABS` + 1 nhánh `libList`

## `history-list` · 🕘 lịch sử thao tác

🕘 Lịch sử thao tác: `pushEntry(e, label)` + `histLabel` gắn `e.lb` (đoán theo loại bước, bước tự động theo chỗ đổi `histSnapLabel`) + `e.at`; giữ ↶/↷ hoặc Menu → Sửa = `hlOpen` (popover `.hlPop`, mới nhất trên, bước làm lại được mờ), chạm 1 dòng = `hlJump` gọi `undo`/`redo` nhiều lần. 📝 Ghi chú frame = `f.xn` (chung với 📋 Bảng thời gian, không vào video): chấm vàng `xnDot` (từ `xpDecor`), hàng `xn` ở Thuộc tính → Frame (`xnEdit`), Menu → Xem `xnList`; `tests/test_lich_su_thao_tac.py`

## `modal`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/ui/modal.js`.

## `panel-tabs`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/ui/panel-tabs.js`.

## `wizard` · 🚀 làm nhanh

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/ui/wizard.js`.

## `icons` · `uiIcon`

bộ icon SVG nét đơn `uiIcon`

## `menu` · `MENU_GROUPS`

nhóm Tệp/Sửa/Xem/Chèn/Nhân vật/Xuất/Trợ giúp: `MENU_GROUPS` + `menuRun`, Cài đặt gập trong `<details>`

**🖼 Ảnh làm nền** (Nền ▾ → `bgImagePick`, `tests/test_anh_nen.py`): ảnh vào lớp Nền thì `floatFromImage` phủ kín khung (scale = max(W/w, H/h)), phần tràn bị cắt khi đặt xuống. Nút ⛶ Phủ kín khung trên thanh hình nổi (`floatCover`). Nhập ảnh khi đang chọn lớp Nền: không thành layer (`asLayer` bỏ qua khi `S.layer === 'bg'`, ẩn ô tích).

## `shortcuts` · ⌨ phím tắt `SC_LIST`

⌨ bảng phím tắt

**⌨ Phím tắt** (`shortcuts.js`, nạp sau `menu.js`, `tests/test_phim_tat.py`): `SC_LIST` = bảng mọi phím (cả phím cũ ở toolbar.js / animate-tools.js) hiện trong `scDialog` (phím ?, Menu → ⌨). Phím mới ở `scKey`: Home/End, Shift+←/→ keyframe của layer (`scKeyFrame`), D/N/Shift+Delete frame, [ ] cỡ bút, 1–4 lớp, + − 0 zoom, X/J kiểu kéo, K 🔑, Q ⇄ Gập, W 🎯, H 🙈, Y/U/A bảng Layer/Dòng layer/Dòng âm thanh, S Chọn nhiều, Ctrl+S/C/V. Xưởng ghép xương: 1–4 chế độ, A 🧍 Tự ghép, B 🪄. Chạm 4 ngón = phát. Thêm phím: 1 dòng `SC_LIST` + 1 nhánh `scKey`, đừng trùng phím cũ (toolbar.js lấy `e.key.toLowerCase()`, nên Shift+chữ = chữ thường).

## `desktop` · 🖱 chế độ máy tính

🖱 Chế độ máy tính: chuột phải = `.dkMenu` theo thứ đang trỏ (`dkMenuAt`: mảnh nhân vật → `dkItemsLayer`, nét vector `hitStroke` → `dkItemsStroke`, chỗ trống / ảnh frame `#strip .fr` → `dkItemsFrame`, đoạn trên `#atlCv` → cắt/nhân bản/xoá qua nút có sẵn); chỉ khi lần chạm cuối là chuột (`DK.pt`), nên chạm giữ trên tablet không đổi; kéo thả file: `dkDrop` (gọi đầu bộ thả của mailbox.js) âm thanh → hỏi Nhạc/Giọng rồi `dkFeed` vào `#musicFile`/`#voiceFile`, video → `vidAddChoose`, ZIP có timing.json → `importZip`; ảnh → `fscImageDialog` thêm 👻 Ảnh đồ theo (`opt.drop`, `setRef`); Space giữ + kéo chuột / kéo nút giữa = dời khung (pointer capture trên `view`, `stopImmediatePropagation`), Space nhả mà không kéo = Phát (`dkSpaceDown` từ toolbar.js, phát lúc keyup); `DK_KEYS` thêm phím tắt vào `title`; `tests/test_che_do_may_tinh.py`

## `personalize` · 🖐 cá nhân hoá

🖐 Cá nhân hoá, Menu → Cài đặt → 🖐 `#sMe` → `pzDialog`: `PZ = {hand: r|l, theme: dark|light|auto, pc: [x1, y1, x2, y2]}` ở localStorage `fs-me`; `body.lefty` đảo thanh công cụ + bảng sang bên kia (CSS cuối `app.css`), `body.light` = bộ biến màu sáng, `auto` theo `prefers-color-scheme`; lực bút = đường cong Bézier `pzPress` (LUT 257, `PZ_CURVES` Mềm/Bình thường/Cứng) gọi trong `toDoc` của input.js, ô vẽ thử `#pzPad`; `tests/test_ca_nhan_hoa.py`

## `replace-all` · 🔁 thay hàng loạt

🔁 Thay hàng loạt, Menu → Sửa → `rpDialog`: tab Màu / Chữ / Font và cỡ, phạm vi `RPL.sc` frame/scene/all (`rpFrames`); Màu: chạm ảnh nhỏ `#rpA` = `RPL.src`, `rpMatcher` độ lệch % khoảng cách RGB, điểm khớp dời theo (mới − cũ) nên viền mềm giữ; `rpScanCol(o, apply)` quét Nét/Màu/nền (mỗi nền 1 lần)/nét vector `c`+`fill`, apply = 1 entry `multi` (`pixEntry` + `vecEntry`), có tiến độ + Huỷ (`rpBusy`), cảnh báo bước undo lớn; `rpTextPlan(o, 'txt'|'font')` → `{n, m, run}` = 1 `ppSnapStep`; 🔍 Đếm trước "Sẽ đổi N chỗ ở M frame". Tên `RPL` vì `RP` đã có ở rig.js; `tests/test_thay_hang_loat.py`

## `find` · 🔎 `FEATURES`, 🎓 bài học

🔎 Tìm tính năng + 🎓 Bài học: `FEATURES` = bảng đăng ký `{id, e, name, desc, kw, run, at, need}` + mục Menu tự thêm (`fdFromMenu`); `fdSearch` không dấu (`libNorm`); `findDialog(q)` = phím `/`, ô `#mnFind` đầu Menu, Menu → Trợ giúp; `fdOpen` chạy rồi nhấp nháy chỗ cần nhìn (`at` = selector / hàm / danh sách thử lần lượt, `fdFlash`). `LESSONS` 5 bài `{steps: [{at, text, done(st)}]}`, `lsnStart` = lớp tối `#lsnHole` khoét đúng nút (không chặn chạm) + thẻ `#lsnCard`, `lsnTick` 250 ms tự sang bước khi `done`, xong bài nhớ `fs-lessons`; tính năng mới thì thêm 1 dòng `FEATURES`; `tests/test_tim_tinh_nang.py`

## `ref-board` · 📌 ảnh tham khảo

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/ui/ref-board.js`.

## `studio` · Studio loạt phim

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/ui/studio.js`.
