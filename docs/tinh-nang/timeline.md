# Dòng frame, phát, cảnh

Thư mục: `src/js/timeline/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `timeline` · dòng frame, chép frame

dòng frame, kéo đổi chỗ

**Chép frame chỉ qua `frameCopyOf(s0, run)`** (timeline.js; giữ hình, màu, vector, tư thế, `lip`, chữ, hiệu ứng) và `insertFrames(at, added)` (chèn + 1 bước undo). Tính năng tự tạo frame theo kiểu riêng thì ít nhất gọi `lipCopy` + `lookCopy`. Trước đây 4 bản chép tay của cùng đoạn code làm nhân bản/cử chỉ/combo mất hiệu ứng hoặc làm nhân vật nhảy về chỗ cũ (`tests/test_nhan_ban_frame.py`).

**Kéo đổi chỗ frame** (`frPointerDown` → `frDragStart/Move/Drop`, `moveFramesTo` + entry `ford`): chuột kéo ngay; cảm ứng giữ 0,5 s rồi kéo (giữ mà không kéo = chọn nhiều như cũ). Frame đang chọn nhiều thì cả nhóm đi cùng.

**⇕ Cỡ thanh frame** (tay kéo `#tlGrip` trên đầu thanh frame, `tlScaleSet`/`tlCap`, `tests/test_co_thanh_frame.py`): kéo lên/xuống đổi `S.tlScale` (0,75–2,5, lưu trong settings) → biến CSS `--tls` (ảnh frame, nút +, thanh tua) + `ATL_LANE` (dòng 🎚 Âm thanh). Chạm = 100% → 150% → 200%. Không cho thanh chiếm quá 60% chiều cao màn hình. `thumbSize()` vẽ ảnh frame nét hơn theo bậc 0,5.

Frame mới sao chép từ frame khác phải giữ `f.lip` (`lipCopy`: mắt/miệng + vị trí 〰 Đường đi `lip.mv`), nếu không nhân vật nhảy về chỗ cũ.

## `playback`

▶ chuẩn bị (dựng cache, mở loa, giải mã tiếng) xong hết mới bắt đầu tính giờ; `step()` lấy hình từ đồng hồ `playT0`, trễ thì bỏ hình chứ phim không dài ra, lệch tiếng đang nghe `playAudioPos()` quá `PLAY_DRIFT` thì chỉnh theo tiếng; dựng lại cache lúc đang phát phải nhường máy; `tests/test_phat_dung_gio.py`

## `delete-all`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/timeline/delete-all.js`.

## `multi-select`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/timeline/multi-select.js`.

## `animate-tools` · fps, thanh tua, ✨ vẽ giữa

fps, thanh tua, ✨ vẽ giữa

**Công cụ timeline kiểu Animate** (mục `Animate-style timeline tools`, `tests/test_animate_timeline.py`): `S.fps` + nút − N khung + (`expStep`, `fpsDialog`, thời lượng vẫn lưu ms trong `f.dur`); thanh tua `#scrub` (`scrubDraw`, kéo = `selectFrame`); phát chậm `playSpeed` (đồng hồ ảo `pNow()`, tắt tiếng khi ≠ 1×); phát đoạn `playRange` từ frame chọn nhiều (▶ Phát đoạn); ✨ Vẽ giữa `inbetween(n, ease)`: nội suy nét vector cùng `id` giữa frame này và frame sau (`ibVec`, lấy mẫu lại `ibResample`), puppet tween qua `ppKey=false`, pixel giữ A/B, 1 bước undo (`add`). Onion: tới 8 frame, `S.onionPal` (`ONION_PALS`), `onionTrue` màu thật, `onionCol` hiện lớp Màu, `onionKeys` bỏ frame giữ y hệt (`onionSame`). Phím , . F5/Shift+F5 F6 F7 Enter.

**✨ Vẽ giữa tự ghép nét** (`ibPairs`): nét vector cùng `id` ghép trước, nét vẽ lại (id khác) tự ghép theo chi phí = dời tâm + khác hình dạng (đã căn tâm, `ibShape`) + độ dài + màu + thứ tự vẽ, rẻ nhất trước, ngưỡng 0,3 × đường chéo; nét ngược chiều `rev`, vòng kín (đầu, bóng) chọn điểm bắt đầu `rot`. `inbetween(n, ease, pix)`: `pix` = dò nét bút lớp Nhân vật của 2 frame (`pixelsToStrokes`, chỉ trong bộ nhớ), ghép đôi, vẽ lại thành pixel ở frame giữa. `tests/test_ai_ve_dep.py`.

## `exposure` · 📋 bảng thời gian

🎞 Bảng thời gian: chỉ đổi `f.dur` (= n × `fpsMs()`, n = số khung `expOf`) + ghi chú `f.xn` (H_FKEYS, lưu, ZIP); mỗi việc = 1 `scheduleSave` → 1 bước undo tự động. Thanh ☑ Chọn nhiều có Giữ hình `[data-xpn]` Theo 1 / 2 / 3 (`xpHold`); frame đang xem có tay kéo `.xpGrip` ở mép phải (`xpDecor` gọi từ `buildStrip`, chỉ hiện ở `.fr.on`): kéo ngang `XP_PX` px = 1 khung, nhãn `.xpLab` "n khung" (`xpGripDown`, `stopPropagation` nên không thành kéo đổi chỗ/chọn nhiều); Menu → Xem 📋 Bảng thời gian (`xpSheet`): mỗi hàng ảnh nhỏ · − số khung + · thời gian · ghi chú, Theo 1/2/3 cho mọi frame (hoặc frame ☑), sửa trên bản nháp, ✓ Xong mới ghi; `tests/test_bang_thoi_gian.py`

## `scenes` · 🎬 cảnh

🎬 cảnh

**🎬 Cảnh** (`shotsDialog`, `sceneList`): `f.scene` = tên ở frame đầu cảnh (frame 1 luôn là đầu cảnh 1). Dời cả cảnh (`sceneMove`, entry `ford`), nhân bản, chọn cả cảnh (msel). Huy hiệu hồng trên timeline. Khác `sceneDialog` (= nền vẽ sẵn).

## `structure` · 🗂 phim, tập, hồi, shot

🗂 Cấu trúc phim, Võ Lâm F1–F3: Phim + Tập = `S.ser = {name, ep}` (lưu dự án + ZIP `timing.ser`, không undo); 📚 Hồi `f.act` + 📷 Shot `f.shot` = tên ở frame đầu như `f.scene` (H_FKEYS, 3 chỗ lưu, `frameCopyOf` không chép); `stActs`/`stShots` (shot đánh số lại ở mỗi đầu cảnh/hồi), `stTree` = hồi › cảnh › shot cắt theo cấp trên; `stDialog` (Menu → Xem `struct`): tên phim/tập, ＋ Hồi/Cảnh/Shot ở frame này, 🎥 `stShotsFromCam` (key camera `cut`/cũ mà khung đổi), ☑ chọn đoạn, ✎, ✕; huy hiệu `stBadges` từ `buildStrip`; `xsChoices` thêm `act`/`shot`; `tests/test_cau_truc_phim.py`

## `flipper` · ◀ n/N ▶

◀ n/N ▶

## `transport` · ⏯ nút phát

⏯ nút phát chung ⏮ ◀ ▶ ▶ ⏭ 🔁 1× + `#tpInfo` frame n/N + thời gian, `tpSync` gọi từ render + `updateFrameUI`; thanh `#tlBar` = `#tlTrans` + `#tlActs` cuộn ngang, 1 hàng

## `preview-quality` · ⚡ chất lượng xem thử

⚡ Chất lượng xem thử: nút `#pqBtn` cạnh 1× trong `#tlTrans` = HD → ½ → ¼ (`pqCycle`/`pqSet`), CHỈ cache phát nhỏ lại (`playCacheSize` × `pqLv()`, khoá `playKey` có `:q<mức>`), xuất luôn đủ nét; ⚡ Tự hạ `PQ.auto`: `step()` gọi `pqTick(thật, cần)`, ≥ 4/12 frame trễ thì `PQ.down` hạ 1 mức trong phiên + dựng lại cache nền; vạch xanh dưới `#scrub` = frame đã có cache (`pqScrubDraw`); localStorage `fs-pq` {lv, auto}; Menu → Xem `pqDialog`; `tests/test_xem_thu_nhanh.py`

## `markers` · 🏷 mốc, 🔁 vùng lặp

🏷 mốc `S.marks = [{id, at: frameId, name, col}]` gắn theo id frame, lưu dự án + ZIP (`timing.marks` theo số frame) + undo tự động (`marks` trong `histSnap`); giữ ngón tay trên `#scrub` / phím M / Menu → Chèn / hàng `mk` ở Thuộc tính = `mkEdit`; cờ trên thước (`mkScrubDraw`), ảnh frame (`.mkb`), Dòng layer (`mkLgDraw`), 🎚 (`mkAtlDraw`); chạm sát cờ = nhảy tới, Shift+M = mốc sau. 🔁 vùng lặp `MK.loop = {a, b}` id frame, không lưu: 2 tay nắm xanh trên `#scrub` khi `S.loop`, lúc chưa có đoạn phải giữ 0,3 s mới kéo (`MK.arm`) để tua nhanh từ đầu thước vẫn được; `playRangeGet` → `mkLoopRange()` khi không chọn nhiều; `tests/test_moc_vung_lap.py`

## `speed-ramp` · 🐢 quay chậm

🐢 Quay chậm / tua nhanh 1 đoạn: nút `#sloBtn` 🐢 Tốc độ trên thanh Chọn nhiều + Menu → Sửa → `sloDialog`; `sloIdx` = frame ☑ hoặc cảnh đang xem, `sloPlan(n, o)` hệ số m = 1/tốc độ (〰 Chậm ở giữa = sin²); chậm + có nhân vật ghép thì mỗi frame tách thành round(m) bản `frameCopyOf` tự chuyển (`ppK` false, `lip.mv` nội suy), không thì `dur` × m; tiếng `follow` dời `dt` theo / `keep` giữ đúng giây (`clipSetStart`); 1 bước `ppSnapStep`, tuỳ chọn localStorage `fs-slo`; `tests/test_quay_cham.py`

## `milestones` · ⏱ mốc đòn đánh `f.nh`: xem `transition-panel` ở danh-nhau.md

Xem `transition-panel` ở danh-nhau.md.
