# Layer của nhân vật / ảnh

Thư mục: `src/js/puppet/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `layers` · 🗂 layer, ⬚ cả nhóm, ảnh → layer

🗂 Layer, ⬚ Cả nhóm, ảnh → layer

**🗂 Layer + ⬚ khung 8 chấm (kiểu Adobe Animate)** (`tests/test_layer_animate.py`): mỗi nhân vật ghép / ảnh = 1 layer = mảnh gốc + mảnh con (`lyrRoots`, `lyrParts`, `lyrOrder` trước → sau theo `z`, `lyrApplyOrder` giữ thứ tự mảnh bên trong). Field trên mảnh gốc: `lname` (tên), `lh` (ẩn mọi frame, cả khi xuất; `lyrOff` trong `drawPuppet`/`ppHit`), `lk` (khoá: `ppHit(.., skipLocked)`), lưu qua `ppPartMeta`, hoàn tác bằng undo tự động. Bảng `#lyrPanel` (tab Layer của bảng bên, nút "Bảng" `#lyrBtn` ở thanh trên, `S.lyrOpen`): kéo ≡ đổi trước/sau, ▲▼, 👁, 🔒, ✎, 🗑, ＋ Ảnh; cũng liệt kê lớp vẽ (Nét/Vẽ tay/Màu/Nền) theo thứ tự vẽ. **Nhập ảnh → layer riêng** (`S.impLayer`, mặc định bật, ô tích trong hộp Nhập ảnh): `imgToLayer(line, col)` cắt lề, vừa 90% khung, thành mảnh gốc qua `ppPushChar`; tắt thì về hình nổi như cũ. Ghép mặc định `ppDrag = 'box'` (⬚ Cả nhóm): chạm = chọn cả nhân vật (`ppSel` = mảnh gốc), kéo = dời cả người (mảnh không rời), 8 chấm `xbHit`/`xbDrag` (góc giữ tỉ lệ, cạnh kéo dãn 1 chiều, nút tròn xoay, chấm đối diện đứng yên `xbKeep`) sửa `sx/sy/r/dx/dy` của mảnh gốc ở frame này (`ppBoxOf`, `ppBoxStart/Move`, 1 entry `ppose`); chạm 2 lần 1 mảnh = sửa riêng mảnh (`ppDrag = 'rotate'`). Hình nổi cũng có khung 8 chấm (`floatXbox`, `floating.ay` = tỉ lệ dọc, `flxb`). Nút − 100% + trên khung (`zoomStep`), 🎥 Camera ở thanh trái (mở tab Camera).

## `layer-timeline` · 🗂 dòng layer

🗂 Dòng layer, keyframe từng layer, dòng 🖼 Nền

**🗂 Dòng layer = timeline layer × frame** (nút ở thanh frame, `#lg`, `S.lgOpen`, `layer-timeline.js`, `tests/test_dong_layer.py`): hàng từ trên xuống 🎥 Camera (◆ = `f.cam`, chạm = tab Camera) · mỗi layer 1 dòng · Vẽ tay · 🖼 Nền · 🔤 Chữ · 🔊 Âm thanh (`lgAuClips`, chạm = mở 🎚); ◆ = keyframe của layer, dải tím + mũi tên = app tự chuyển, ô viền = layer ẩn ở frame đó. **Keyframe riêng từng layer**: `f.ppK = {rootId: bool}` ghi đè `f.ppKey` của frame cho layer đó (`ppLayerKey(f, rid)`, `ppLayerSetKey`), nằm trong `ppState` (undo `ppose`), `H_FKEYS`, `frameCopyOf`, lưu + ZIP. `ppRetween` tween từng layer theo keyframe của chính nó. Kéo/sửa tư thế gọi `ppMarkKey(f, pid)`: frame tự chuyển mà có ≥ 2 layer thì chỉ layer đó thành keyframe (layer khác vẫn tự chuyển). ✂ Tách = `lgSetKey(true)`, 🔗 Nối = `lgSetKey(false)` (cần ≥ 2 keyframe), ＋ Frame = `lgAddFrame` (frame tự chuyển sau frame này), − Frame = `delFrame`. `xbHit`: khung nhỏ trên màn hình thì vùng bắt chấm ≤ 0,3 × cạnh ngắn để kéo giữa vẫn là dời.

**Dòng layer, phần 2 + UX tablet** (`tests/test_animate_ux.py`, `tests/test_dong_layer.py`): hàng số frame trên cùng (`LG.hd`, chạm = tới frame); **kéo ● dọc dòng = dời keyframe** (`lgMoveKey`: chép tư thế các mảnh của layer sang frame mới, đổi `ppK` 2 frame, 1 entry `multi` 2 `ppose`); kéo chỗ khác = cuộn ngang (`#lgCv` `touch-action:none`). Mở Dòng layer thì tự thu dòng hình frame (`LG.foldedTl`, đóng thì mở lại). **Màn ngang rộng** (`@media (min-width:1100px) and (orientation:landscape)`): bảng Ghép `#ppbar` nằm dọc bên trái, bảng bên `#lyrPanel` bên phải; `freeBand()` trả thêm `x/w` (bảng bên = `FIT_SIDE`) nên `fitView` đặt khung vào cột giữa. Màn dọc: − 100% + lên góc trái trên. `imgToLayer` đặt layer mới cạnh layer cũ (giữa → trái → phải). `fingerActs`: ngón tay chạm 8 chấm/nút xoay của khung (`xbHit`) hay của hình nổi thì sửa khung, không kéo màn hình.

**Dòng layer, phần 3**: **ease từng đoạn của từng layer** `f.ppE = {rootId: ease}` trên keyframe đầu đoạn (`ppLayerEase`/`ppLayerSetEase`, thiếu = `f.ppEase`), trong `ppState` (`E`), `H_FKEYS`, `frameCopyOf`, lưu + ZIP; chọn ở `#lgEase` "Đoạn này" (`lgSegAt`, `lgSetEase`) hoặc ô Chuyển tới keyframe sau của bảng Ghép (≥ 2 layer thì ghi cho layer đang chọn); dải tím ghi tên ngắn (`EASE_SHORT`). ⧉ Chép dáng / 📋 Dán dáng (`lgCopy`/`lgPaste`, `LG.clip`): cùng layer theo mảnh, layer khác theo vai trò (gốc → gốc), dán = keyframe (`ppMarkKey`), 1 entry `ppose`.

**Dòng layer, phần 4** (`tests/test_nen_theo_doan.py`): dòng **🖼 Nền** cuối `lgRows` (`bg: true`): `lgBgSpans` = các đoạn frame liền nhau cùng `bgId` ("Nền k"), kéo trong dòng = dời cuối đoạn (`lgBgStretch`: dài ra thì frame sau lấy nền này, ngắn lại thì frame bỏ ra lấy nền đoạn sau hoặc nền trống mới), chạm = frame đó + lớp Nền. 🖼 Nền mới từ đây (`lgBgNewFrom`). ＋ 1 giây (`lgAddSecond`: thêm round(1000/dur) frame tự chuyển, `insertFrames`). Thước có vạch giây vàng theo thời lượng thật. Hoàn tác qua undo tự động (`bgId` trong `H_FKEYS`).

**🔤 Dòng chữ trên Dòng layer** (`lgTxRows`/`lgTxSpans`/`lgTxStretch`, `tests/test_chu_dong_layer.py`): mỗi chữ (theo `id`) 1 dòng, mỗi đoạn frame liền nhau có chữ = 1 thanh vàng; kéo ô đầu thanh = dời đầu, kéo chỗ khác (hoặc ô ngay sau cuối) = dời cuối: frame thêm vào nhận bản sao chữ ở mép đó, frame bỏ ra mất chữ. Chạm = frame đó + tab Chữ, chọn chữ. Undo tự động (`texts` trong `H_FKEYS`). Phím tắt bỏ qua khi đang gõ trong ô chữ (`typingIn(e)`: input/textarea/select/contenteditable), nếu không Space = Phát chặn dấu cách.

**🧅 Onion riêng 1 layer** (`S.onionLayer`, nút 🧅 Onion trên Dòng layer + ô trong hộp Onion skin): ở Ghép có layer đang chọn thì `onionTint` chỉ vẽ layer đó (`onionOnly()`, biến `ppOnlyRoot` làm `drawPuppet` bỏ layer khác; không vẽ nét pixel/vector), khoá cache có `L<rootId>`.

## `layer-folders` · 📁 thư mục, 🔦 chỉ mình tôi

📁 Thư mục layer + 🔦 Chỉ mình tôi: mảnh gốc `p.fd` = tên thư mục qua `ppPartMeta`, undo tự động; `lfGroup` trong `lyrApplyOrder` giữ layer cùng thư mục liền nhau; 🗂 Layer: dòng `.lyr.fold` (▸/▾ `LF.fold` chỉ trong phiên, 👁 `lfEyeAll` = `lh` cả nhóm, 🔦, chạm 2 lần = `lfRename`), dòng thành viên `.infd`, nút 📁 `#lyrFd` → `lfDialog`; 🔦 `LF.solo` = Set id gốc, KHÔNG lưu/undo: chỉ khung sửa (render đặt `lfSoloNow` quanh `drawPuppet`) và `ppHit`, phát/ảnh frame/xuất vẫn đủ; `tests/test_thu_muc_layer.py`

## `box-scope` · 🔗 sửa cho nhiều frame

🔗 sửa cả nhóm cho nhiều frame

**🔗 Sửa cả nhóm cho nhiều frame** (`box-scope.js`, hàng `[data-ppsc]` tab Tạo dáng của bảng Ghép, `tests/test_co_moi_frame.py`): `S.ppScope` = `one`/`after`/`all` (chỉ trong phiên). Sửa ⬚ Cả nhóm (hoặc kéo/xoay mảnh gốc) xong thì `ppEnd` gọi `ppScopeSpread`: cùng tỉ lệ `sx/sy`, góc `r` và độ dời áp lên các keyframe khác của layer đó (`ppLayerKey`), mỗi frame co/xoay quanh chân của chính nó (`ppFeetLocal` = giữa đáy khung, `ppRootChange`), frame tự chuyển theo `ppRetween`; 1 entry `multi`. 📐 Cỡ frame này cho frame khác (`ppSizeSync`): chép `sx/sy` mảnh gốc sang các keyframe sau / mọi frame, chân đứng yên.

## `layer-mask` · 🎭 mặt nạ

🎭 Mặt nạ: `p.clipTo = id` qua `ppPartMeta` (🧍 Kho đổi id: `charLibStore`/`charAddRec`), undo tự động; mảnh gốc = cả layer chỉ hiện trong hình layer kia (nhánh `lmT` trong vòng vẽ của `drawPuppet`, cả 🎨 `ceDraw`), mảnh con = chỉ trong 1 mảnh cùng nhân vật (đầu `drawOne`, `lmBusy` chống lặp); `lmDraw(ctx, draw, mask)` vẽ vào canvas tạm (`LM_POOL` theo độ sâu, cùng `getTransform`) rồi `destination-in`; 🗂 Layer: nút 🎭 `[data-lrm]` (`lmRowBtn`/`lmToggleLayer` = layer ngay dưới), dòng `.clip` thụt vào; Thuộc tính hàng `lm` (`lmRows`); `tests/test_mat_na_layer.py`

## `z-depth` · 🎥 độ sâu layer

🎥 Độ sâu layer: mảnh gốc `p.zd` −2…2 (Rất gần…Rất xa, `ZD_LV` hệ số k) qua `ppPartMeta`, undo tự động; `zdCam` = camera đang vẽ, do `drawFrameFx0` đặt quanh `over` (🌊 phát mượt/xuất) → `zdApply(M)` ngay sau `ppMats` trong `drawPuppet` nhân `zdMat` = T(c)·S(z^k/z)·T(−c_k), c_k = giữa + (c − giữa)·k; không có camera / nấc Giữa = không đổi, khung sửa không đổi; hàng `zd` + nút `zdv` ở Thuộc tính (`zdRows`), `#zdBtn` tab Camera → `zdDialog` (5 cột `.zdCol`, thẻ `[data-zdr]` kéo được / ◀ ▶ `[data-zdm]`, xem thử `zdDrawShot` + `zdShake`); `tests/test_do_sau_layer.py`

## `blend` · 🔀 hoà trộn

🔀 Kiểu hoà trộn layer: mảnh gốc `p.bl` ∈ `BL_MODES` (multiply/screen/overlay/…, thiếu = Bình thường) qua `ppPartMeta`, undo tự động; nhánh `blM` đầu vòng vẽ của `drawPuppet` vẽ cả layer (kèm 🎨 `ceDraw`, 🎭 `lmDraw`) vào canvas tạm `BL_POOL` rồi đặt lên bằng `globalCompositeOperation` (`blDraw`); hàng `bl` ở Thuộc tính → Layer (`blRows`, `blSet`); `tests/test_hoa_tron_layer.py`

## `align` · 📐 căn, chia đều

📐 Căn + chia đều layer: hàng `ag` ở Thuộc tính → Layer (`agRows`): căn trái/giữa/phải/trên/giữa dọc/dưới trong khung (`agAlign`, theo hộp `agBox` = 4 góc `ppBoxOf` qua ma trận), ≥ 3 layer hiện thì ↔/↕ Chia đều (`agDistribute`, 2 layer ngoài đứng yên); cộng vào dx/dy mảnh gốc ở frame này, `ppMarkKey`, 1 entry `ppose`. Tiền tố `ag` vì `al` đã dùng ở auto-alive; `tests/test_can_chia_deu.py`

## `color-fx` · 🎨 màu theo bản thể

🎨 Màu theo bản thể: `f.pp[rootId].ce = {a, br, t, tk}` = độ rõ, độ sáng −1..1, màu + mức nhuộm; trong tư thế nên ◆ keyframe / `ppLerpPose` + `ppPoseAt` (`ceLerp`) / chép frame / undo / lưu + ZIP tự mang theo; `drawPuppet` vẽ cả nhân vật vào canvas tạm rồi phủ `source-atop` + độ rõ (`ceDraw`, không sửa canvas mảnh); 4 hàng `ca/cb/ct/ck` + ↺ `c0` ở nhóm Layer của tab Thuộc tính (`ceRows`); 🧹 Gỡ hiệu ứng loại `ce`; `tests/test_mau_ban_the.py`

## `stand-out` · 🌑 bóng, ⬜ viền

🌑 Bóng dưới chân + ⬜ Viền: lớp phủ `f.lip.nb = {rootId: {sd: {o, w, gy}, ol: {c, w}}}` (đi theo `lip`: tween không xoá, chép frame, undo, lưu, ZIP); bật/đổi ở Thuộc tính → Layer (`nbRows`) cho cả cảnh đang xem (`nbScene`, 1 `ppSnapStep`); `drawPuppet` gọi `nbDraw` trước mảnh đầu tiên của nhân vật: bóng = elip gradient ở vạch đất `gy`, nhỏ + nhạt theo khoảng cách đáy nhân vật (`nbBox`) tới vạch, viền = vẽ nhân vật vào canvas tạm theo transform màn hình rồi vẽ chồng lệch vòng tròn + `source-in` (`nbOutline`, cache `NB_CACHE` theo tư thế); ⇕ kéo vạch đất ở ⬚ Cả nhóm (`nbGroundDraw`/`nbGroundStart`, action `ppground`, `fingerActs`); 🧹 Gỡ hiệu ứng loại `nb`; `tests/test_bong_vien.py`
