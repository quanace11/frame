# Vẽ, chọn vùng, nét vector

Thư mục: `src/js/draw/`, `src/js/select/`, `src/js/vector/`, `src/js/rig/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `strokes` · bút, cỡ, độ đậm

bút, cỡ, độ đậm

**Cỡ / Độ đậm** (trong Strokes): `setSize`/`setOp`/`syncSizeOp`/`wireSizeOp` (nút − + giữ để lặp, bấm số = `sizeOpPop`). Thanh cỡ không tuyến tính (`sizeToPos`/`posToSize`). Độ đậm lưu riêng cho mỗi bút/kiểu tẩy trong `S.brushOp` (`curOp()`), mặc định = `B.op0`/`B.alpha`; bút dab vượt `op0` thì tăng flow (`flowK`). Tẩy cũng dùng độ đậm (xoá nhạt). Cỡ thật = `bsz()`: khi `S.sizeScreen` (mặc định bật, "Giữ cỡ bút khi phóng to") thì `S.size * fitS / vs`, nên phóng to vẽ được nét mảnh. Nét vector lưu độ đậm ở `st.a` (thiếu = 100%); `drawVec(ctx, v, true)` bỏ qua `a` (tường đổ màu). Test `test_brush_zoom`. **Cỡ tẩy riêng** (`S.eSize`, mặc định `ERASER_SIZE0` = 30): `isErasing()` (Tẩy, hoặc 🧽 của ✎ Vẽ lại mảnh) → `curSize()`; luôn đọc cỡ qua `curSize()`/`bsz()`, không đọc thẳng `S.size`. Nhãn `.sizeL` = Cỡ bút / Cỡ tẩy. **⭕ Vòng cỡ bút** (`brush-cursor.js`, `#brushCur`, DOM nên không vào hình/xuất): rê bút/chuột = vòng đúng cỡ nét trên màn hình (`bcDia`, × `sizeK` của bút), đang tẩy = vòng đi theo đầu tẩy, đổi cỡ = chấm xem trước giữa khung (`bcPreview`). `tests/test_co_but_tay.py`.

## `brush-cursor` · ⭕ vòng cỡ bút

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/draw/brush-cursor.js`.

## `paint-fx` · 🖌 tô khoanh, miết, làm mờ

🖌 3 loại bút ở mục "Tô & làm mờ" của Loại bút, bảng `PFX` riêng (không ở `BRUSHES` vì không phải bộ vẽ; độ đậm khoá `x:<loại>` trong `opKey`): `S.brush` = `lfill` Khoanh để tô (vòng xem trước trên lớp nét tạm, nhấc bút = tô kín màu đang chọn vào lớp Màu, lớp Nền thì vào nền) / `smudge` Miết màu (bộ đệm `carry` premultiplied, nhặt dần màu đi qua) / `blur` Làm mờ (box blur 2 lượt trong ô bút, viền mềm); `strokeBegin` → `pfBegin`, `strokePoint` → `pfPoint`, `strokeEnd` → `pfEnd`; miết/làm mờ sửa thẳng canvas của lớp trong lúc kéo, bản "trước" là canvas chép lúc bắt đầu, xong = 1 `pixEntry` có bytes; `tests/test_to_khoanh_miet.py`

## `fill` · đổ màu, hút màu

đổ màu, hút màu

## `auto-colour` · 🪄 tô theo frame trước

🪄 tô theo frame trước

## `draw-aids` · 📏 trợ giúp vẽ

📏 Trợ giúp vẽ, nút `#aidBtn` trong Thêm… của Bút/Tẩy → `aidPop`: ⇋ `S.sym` soi gương quanh trục `S.aidAx = {x, y, a}` dời/xoay được (`aidSym`, `symPt` của strokes.js; nét soi gương = engine thứ 2 cùng lớp nên 1 bước undo), ▦ `S.aidGrid`, 📏 thước `S.aidGuides = [{k: h|v, v}]` (nét bắt đầu sát thước chạy theo thước: `aidBegin`/`aidPt` trong `strokeBegin`/`strokePoint`), 🎯 `S.aidPersp` + điểm tụ `S.aidVp` (nét thẳng theo hướng điểm tụ / ngang / dọc, chọn sau 12 px; không áp ở lớp Nét); ✋ `AID.edit` = kéo trục, nút ⟳, điểm tụ, thước (action `aid` = `aidStart`/`aidMove`/`aidEnd` trong input.js; kéo từ mép khung = thước mới, kéo ra ngoài = bỏ); chỉ vẽ trên màn hình `aidDraw` (render.js), không vào ảnh/video; lưu trong settings; `tests/test_tro_giup_ve.py`

## `reference` · 👻 ảnh mờ đồ theo

ảnh mờ đồ theo

## `shapes` · ⬛ hình

⬛ công cụ Hình `S.tool = 'shape'`, chung ô `data-grp="pen"` với Bút; kéo = nét vector của lớp Nét: thẳng/chữ nhật/bo góc/elip kéo góc→góc, đa giác/sao kéo từ tâm; Shift / ◻ Giữ đều / ngón thứ 2 chạm màn hình = vuông, tròn, 45°; field nét `pk` góc nhọn, `cl` khép kín, `sh` kiểu, `fill` = màu hoặc `{g: lin|rad, stops, x0, y0, x1, y1}` theo khung của nét (0..1); mọi chỗ chép nét dùng `vecXtra` (vector.js), vẽ bằng `vecPath` + `vecFillStyle` trong `drawVec`; `SH.cur` = hình đang sửa: hộp ▾ Tô trên thanh tuỳ chọn áp ngay cho nó, 2 chấm trên hình = hướng chuyển màu (action `shgrad`); tẩy cắt hình thành nét thường; `tests/test_cong_cu_hinh.py`

## `bez-pen` · ✒ bút Bézier

✒ Bút Bézier = kiểu `pen` của ⬛ Hình (`SH_KINDS`): `BZ` = nét đang chấm, chạm = điểm góc, chạm + kéo = điểm cong (tay cầm đối xứng), chạm điểm đầu = khép (tô theo ▾ Tô), điểm cuối / ✓ `#bzDone` / Enter = xong, ⌫ bỏ điểm, Esc/✕ huỷ; xong = 1 `pushVecUndo`. Nét: `pts` = cong lấy mẫu dày (`bzSample`, `pk`) nên mọi công cụ nét chạy như cũ + `bz = [{x, y, ix, iy, ox, oy, c?}]` (qua `vecXtra`); chạm nét có `bz` bằng ✒ = chọn (`SH.cur`), kéo điểm neo / tay cầm (action `shbzed`, điểm cong thì tay kia xoay theo) = 1 bước undo; `bzSync` giữ tay cầm khi cả nét bị dời/co/xoay/lật (affine), đổi kiểu khác thì bỏ `bz`; action `shbz*` qua `shStart`/`shMove`/`shEnd`; `tests/test_but_bezier.py`

## `lasso` · chọn vùng, hình nổi

chọn vùng, hình nổi

**Chọn vùng lấy cả người + 🎞 Chuyển động** (`tests/test_truot.py`): Chọn vùng ở lớp Nét/Màu tự về lớp Nhân vật (không nhảy sang Sửa nét); `liftSelection` lấy nét pixel + màu (`cc`) + nét vector ≥ 75% trong vùng (`floatLiftVec`, vẽ vào hình nổi, `floating.vecBefore` cho undo/Huỷ, `floatVecEntry`/`floatVecRestore`). `liftAll` (nút ✋ Dời cả hình khi chạm nét pixel ở Sửa nét) = chọn cả frame (`frameContentBox`). Nút 🎞 Chuyển động (`twStart` → `floating.tw` = chỗ bắt đầu, kéo tới chỗ cuối, `twPoseAt` nội suy vị trí/cỡ/xoay theo `TW.path` line/bump/arc/hop + `TW.ease`) → `twMake`: vẽ vào N frame (thiếu thì thêm frame = bản sao frame gốc không có hình), 1 bước undo. Sửa nét: kéo nét đã khoanh / Nhiều chấm thì màu trong vùng khoanh đi theo (`colLiftPoly`, `vselLoop`).

**Kiểu chọn vùng** (`S.selMode`, thanh `#lassobar` hiện khi đang Chọn vùng mà chưa có hình nổi, `tests/test_chon_vung_kieu.py`): `pic` 👤 Cả hình vẽ (nét + màu + vector, như cũ) / `part` 🧩 Từng mảng (`partMask`: chia thành mảng cùng màu, chỉ lấy mảng ≥ 75% trong vòng + nét tối/viền mềm sát chúng, vd. lấy đầu mà không lấy TV/áo; nhìn mọi lớp: nét + Màu của frame và phần đã vẽ (không trắng) của lớp Nền qua `inkMask`/`inkCount`, vì màu của hình có thể nằm khác lớp với nét) / `layer` 📄 Chỉ 1 lớp (`floating.only`, chọn lớp ngay trên thanh; `only='col'` thì không khoét nét) / `all` 🔲 Tất cả + nền (`floating.bc` = mảnh lớp Nền, bản "trước" giữ sẵn trong `fl.extra` lúc khoét, `floatDraws` đặt lại vào Nền; không dùng được 🎞 Chuyển động). Cắt bằng mask chung `cutPiece`.

## `warp` · 🫳 kéo uốn

🫳 kéo uốn

**🫳 Kéo uốn** (`selMode` `warp`, `tests/test_keo_uon.py`): khoanh (`warpBuild` → `warpSel` = vòng + khoảng cách tới vòng `d` + trọng số `w`) rồi kéo từ trong vòng (`warpBegin`/`warpApply`/`warpEnd`): điểm p đi tới p + D·w(p), trong vòng w = 1, dải ngoài smoothstep rộng `S.warpSoft` (Cứng/Vừa/Mềm × cỡ vòng) nhưng ≥ 1,6 × độ kéo (`warpSetR`, để hình không gập), ngoài = 0. Ảnh lấy mẫu ngược bằng chia đôi + bilinear premultiplied, áp lên nét + Màu + Nền (khi trong vòng có hình vẽ ở Nền) + điểm nét vector; mỗi lần kéo = 1 entry `multi`. Vòng đi theo chỗ vừa kéo; kéo ngoài vòng = khoanh mới.

## `place` · đặt trước / sau

đặt trước/sau

**Đặt trước/sau cho hình đang nổi** (thanh Chọn vùng, hàng "Đặt"): `floating.place` = `top` (lớp Nhân vật) / `under` (vẽ `destination-over` vào lớp Màu, sau nét + màu) / `bg` (🖼 Lên nền: đè lên hình trong lớp Nền) / `bottom` (⏬ Dưới cùng: `destination-over` vào lớp Nền, sau cả hình đã có trong nền; `floatBgUsed` để cảnh báo). `floatDraws`/`floatPutDown` vẽ, `floatTarget` giữ bản "trước" của lớp khác (`fl.extra`) cho undo/Huỷ. `floatToPart` biến hình thành mảnh ghép gốc ("Hình N") để đặt trước/sau nhân vật; `ppCharZ` (⏫/⏬) đưa cả nhân vật lên trước/ra sau. Test55.

## `xbox` · ⬚ khung 8 chấm

⬚ khung 8 chấm

## `tween` · 🎞 chuyển động hình nổi

🎞 chuyển động

## `clipboard`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/select/clipboard.js`.

## `vector` · lớp Nét, Sửa nét

lớp Nét, Sửa nét

**Nét vector**

Vector line layer: `vecStart`/`vecMove`/`vecEnd`. Chế độ kéo chấm `S.vdm` gồm `point` / `soft` / `move` / `multi`.

**Tẩy ở lớp Nét** (`vecEraseAt`, `tests/test_tay_theo_cuc_tay.py`): mặc định tẩy tới đâu mất tới đó: nét bị cắt ở vòng tẩy (`vecCutCircle`, đầu mút đặt ở r + w/2 để đầu tròn chạm mép tẩy), mảnh đầu giữ `id`, mảnh sau `newId()`. Ô "Tẩy cả nét (lớp Nét)" trong Bút ▾ (`S.vecEraseWhole`) = xoá cả nét như cũ. QuickShape (giữ yên bút → thẳng/tròn) **tắt mặc định** (`S.quickShape`, ô trong Bút ▾) và chỉ nắn khi nét thật sự gần thẳng/tròn: trước đây vẽ chậm/đồ mà dừng tay thì nét bị vẽ lại.

**Nhiều chấm** (`multi`): khoanh chọn chấm (`vecMultiLasso`, chặt: bỏ chấm sát viền vùng khoanh, `distToPoly`), chấm cam = chọn/đi theo, chấm xanh = đứng yên. Chạm 1 chấm = thêm/bỏ; chạm nhanh 2 lần cùng chấm = bỏ cả nét (`vpLastTap`); nút ➖ Khoanh bớt (`vpMinus`) = khoanh để bỏ chọn. Cả nét: khoanh chỉ lấy nét có ≥ 75% chiều dài trong vùng (`strokeInsideFrac`). Zoom tối đa `ZOOM_MAX` = 48× vừa khung. Test56.

Motion generator; Rig xương + biểu cảm; Gap filling (diffusion + MI-GAN)

## `stroke-width` · 🖌 độ dày nét

🖌 Nét có độ dày thay đổi: nét có `st.wp` = K hệ số độ dày chia đều theo CHIỀU DÀI nét (`wdK`, `wdAt(wp, t)`), chép qua `vecXtra`; `drawVec` gặp `wp` thì `wdDraw` = 1 đường bao tô kín (`wdSamples` cùng đường cong `vecPath`); `S.wprof` ∈ `WD_PROFS` (Đều/Nhọn 2 đầu/Nhọn cuối/Phồng giữa/Mực tàu/Bút dạ vát) → `wdProfileFor` lúc `vecEnd`, nét pixel chỉ thon đầu (`wdRasterProf` → `o.prof` của `makeBrushEngine`); Sửa nét `S.vdm = 'wid'` 📏 Độ dày (`wdEditStart/Move/End`, action `vwid` — dùng `sid`, đừng ghi đè `id` = pointerId) + `#wdProf` Kiểu nét… (`wdApplySel`); bảng bút `wdBrushHtml`/`wdBrushWire`; 💾 Bút của tôi localStorage `fs-mybrush` (`mybList`/`mybApply`/`mybSave`). Tiền tố `wd`/`myb`: `sw`/`mb` đã dùng ở switch-ring/motion-blur; `tests/test_net_do_day.py`

## `vec-knife` · ✂ dao cắt, nối, gộp hình

✂ Dao cắt `S.vdm = 'knife'` (`vkCut`/`vkCutStroke`: tách ở mọi chỗ giao đoạn dao, hình kín → nét hở, `wp` chia theo mảnh `vkWpSlice`) · 🔗 Nối `'join'` (`vkEndAt` hút đầu nét, `vkJoin` nối / khép kín) · ⊕ `vkUnion` / ◐ `vkBool(op)` (nút `#vkBool` ◐ Trừ ▾ → ⊖ `sub` hình dưới cùng trừ hình trên / ⊗ `int` phần chung: vẽ hình ra ảnh tạm (`destination-out`/`-in`) → `dwContours` + `dwSimplify` của draw-rig, mỗi vùng ngoài = 1 hình `pk` + `cl`, lỗ GIỮ LẠI: nối vào `pts` + `hs` = chỉ số điểm đầu mỗi lỗ (`vecHs`/`vecLoopsOf` trong vector.js, tô `evenodd`, `vecXtra` chép; tẩy + dao cắt từng viền riêng, `strokeDist`/`vecInside` theo từng viền); `tests/test_tru_giao_hinh.py`) · 〰 `vkReducePop` (RDP `rdp`, xem thử, đóng bảng = 1 bước undo); action `vknife`/`vjoin`, `vkOverlay` trong `renderVec`; `tests/test_dao_cat_net.py`

## `motion` · tạo chuyển động nét

tạo chuyển động nét

## `morph` · 🔀 biến hình nét

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/vector/morph.js`.

## `trace` · ảnh → nét

ảnh → nét

Image → vector (centre-line tracing), Snap-to-line, Delete all

## `snap` · 🧲 hút nét

🧲 hút nét

## `pixel-to-vec`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/vector/pixel-to-vec.js`.

## `rig` · xương cho nét vector

xương + biểu cảm cho nét vector
