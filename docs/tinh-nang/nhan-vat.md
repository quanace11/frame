# Nhân vật ghép: tư thế, keyframe, chuyển động

Thư mục: `src/js/puppet/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `puppet` · mảnh, khớp, `drawPuppet`, uốn mềm, đường đi

nhân vật ghép, cắt tự động, uốn mềm, đường đi

**Cut-out puppet** (`S.pp.parts`: `{id, role, parent, z, ox, oy, px, py, c, alts[], asset?}`)

Mỗi frame có `f.pp[partId] = {r, dx, dy, sx, sy, v, h}`. FK dùng ma trận 2×3 (`ppMats`).

**Nhân vật lật gương** (`fl` của mảnh gốc, vd. góc 🔄 dùng hình lật): góc đo trên màn hình đổi sang `r` của mảnh con phải nhân `ppTurnSg(p, M, q)` (−1 khi mảnh cha đang lật), không thì tay chân gập ngược. Đã dùng ở IK, 📐, tư thế mẫu, cử chỉ, kéo xoay, 🧊 Ra trước, 💢. `tests/test_nhan_vat_lat.py`

Vai trò (`PP_ROLES`): `head`, `torso`, `armL/R`, `foreL/R`, `legL/R`, `shinL/R`, `mouth`, `eyes`.

Cắt tự động 2 bước: `ppFitJoints` (+ `ppFitLimbs`: tìm bàn tay/bàn chân là đầu mút xa nhất khi đi bên trong hình; tay áp sát thân thì tìm theo viền) → `ppLabBegin` chia vùng (`ppAutoLabels`: lan từ xương, qua nét viền tốn thêm) và cho người dùng tô sửa (`ppSetup.hand`, bút / chạm cả mảng / khoanh, giá trị theo `PP_R10`, 10 = bỏ đi) → `ppAutoCut`. Nút "Sửa lại vùng cắt" mở lại từ `ppLastCut` (chỉ trong phiên), cắt lại giữ tư thế theo vai trò.

**〰 Uốn mềm khớp** (`S.ppSoft`): `drawPuppet` vẽ tay/chân bằng lưới tam giác (`ppDrawSoft`), điểm gần khớp trộn ma trận 2 mảnh (`ppSkinMat`, `ppSoftJoints`): khuỷu/gối trộn 2 phía, vai/hông chỉ phía tay/chân. `ppGeom` cache trục xương + bề rộng chi (WeakMap, không lưu).

**〰 Đường đi** (tab Tạo frame, `ppPathMode` → `ppApplyPath`): vẽ đường, nhân vật đang chọn đi theo qua N frame (thiếu frame thì lặp tư thế từ frame hiện tại, vd. chu kỳ đi bộ). Lưu dạng lớp phủ `f.lip.mv = {rootId: {x, y}}` (giống `eb`) nên tween lại/nhép miệng không xoá; `drawPuppet` cộng vào dx/dy của mảnh gốc, tương tác dùng `ppPoseFor(f)`, phát mượt dùng `ppLipAt`. 1 bước undo (`multi`: `add` + `lipe`). `tests/test_duong_di.py`.

**🙈 Ẩn ở frame này / + Frame trống** (`tests/test_frame_trong.py`): `f.lip.off = {rootId: 1}` ẩn cả nhân vật CHỈ ở 1 frame (nằm trong lớp phủ `lip`, không trong tư thế, nên tween không lan sang frame khác; `ppApplyOff` trong `drawPuppet`/`ppPoseFor`, `ppOffToggle`, nút `#ppOffBtn` bảng Ghép + `#lgOff` Dòng layer, undo `lipe`; đang ☑ Chọn nhiều thì `ppOffToggle` ẩn/hiện ở mọi frame đã chọn, 1 entry `multi`, `tests/test_an_nhieu_frame.py`). **📍 Hiện ở…** (`#ppShowBtn` bảng Ghép, `#lgShow` Dòng layer, `ppShowAsk`/`ppShowRange`): layer hiện ở mọi frame / chỉ frame này / từ frame này trở đi / ✓ Từ frame a tới b (`range`, ô `#psA`/`#psB`) (ghi `lip.off` mọi frame, 1 entry `multi`); **Layer/nhân vật mới** (Nhập ảnh, 🎨 Kho hình → 🗂 Layer mới `assetToLayer`, 🧍 Kho nhân vật, ⚽ Cầu thủ mẫu, cắt nhân vật, ✂ Cắt từng bộ phận không 🔁, hình nổi → mảnh) đều giống nhau: `ppHideBefore` ẩn ở frame trước bằng `lip.off` (không bằng `h` trong tư thế), rồi `ppAskNew` hỏi hiện ở frame nào (Esc = từ frame này). Hỏi ở chỗ bấm nút (kitDialog, charLibDialog) chứ không trong `kitAdd`/`charLibAdd`, để code/test gọi thẳng không bị hộp thoại chặn. Dự án cũ ẩn bằng `h` mọi mảnh: `ppOffSet` (📍/👁) gỡ luôn (`ppUnhideLegacy`). `tests/test_hien_layer_tu_kho.py`. Layer mới có **keyframe (●) giống hệt layer đầu tiên** (`ppHideBefore` chép kiểu keyframe của layer có sẵn, không có thì theo 🔑 của frame), là layer riêng, sửa không ảnh hưởng hình cũ; `ppKeyEdit` (🔑, tư thế mẫu, lật) trên frame layer đang chọn chỉ giữ dáng thì thành keyframe của layer đó. `tests/test_kho_dung_nhu_goc.py`. `addFrame` (+ Frame trống) khi có nhân vật: chép tư thế + `lip.mv` của frame đang xem (tự chuyển) rồi ẩn mọi nhân vật ở frame mới.

**🔄 Đổi hình mảnh** (`ppSwapImage`/`ppSwapPick`): thay hình mảnh đang chọn bằng ảnh (vd. đầu biếm hoạ): giấy trắng chạm viền → trong suốt (`aiWhiteMask`), cắt sát, cao bằng mảnh cũ, giữa + đáy trùng đáy cũ, giữ khớp/tư thế/mảnh con; xoá `alts` (đặt `v` = 0). Canvas mới → undo tự động.

## `keyframes` · tween, ease, 🌊 phát mượt

`ppPresetPose` (đi, chạy, nhảy...), `ppTween`/`ppRetween` (frame giữa tự cập nhật theo keyframe 🔑).

**🌊 Phát mượt** (`S.ppSmooth`): khi phát/xuất video, cache frame không có puppet + nét vector, rồi vẽ trực tiếp tư thế nội suy `ppPoseAt(i, tInFrame, wrap)` (cubic đơn điệu, frame dài giữ dáng rồi chuyển trong 0.16 s cuối) qua `drawFrameFx(..., over=ppLiveOver(...))`. `tests/test_khop_mem.py`. **Nhảy chỗ, không trượt** (`ppSnapChar`, dùng trong `ppPoseAt` + `ppLipAt`, theo từng nhân vật): đoạn của layer có ease `hold` (cả `ppE` riêng layer, `ppSegEase`), hoặc nhân vật đứng yên ở frame trước + frame sau mà bị đặt chỗ khác (`ppRootPos` = dx/dy gốc + `lip.mv`) thì nhảy thẳng, không vệt; đi bộ/đường đi/tween (dời mỗi frame) vẫn mượt. `tests/test_nhay_vi_tri.py`.

**🛷 Trượt gối** (tab Tạo frame, `ppSlide(dir)`): nhân vật lao vào, chậm dần (`EASE.out`) rồi dừng đúng chỗ đang đứng (`f.lip.mv`), bụi + cỏ ở phía sau (`slidePuffItem`, vẽ vào lớp pixel nên phải ở chỗ không bị nhân vật che), ngả thân ra sau, camera đẩy vào (key smooth ở frame n-3), SFX `slide` + `crowd`. Dùng `gagApply` (thêm `plan.copyOf` = frame để sao chép, `plan.edit(j, f)` trả về entry pose/đường đi) nên là 1 bước undo. `tests/test_truot_goi.py`.

**🚶 Đi sang hai bên** (tab Tạo frame, `ppWalk(dir)`, nút `data-walk` -1/1/0, `#walkKind` Đi bộ/Chạy): chu kỳ đi (`ppPresetPose` walk/run, `PP_WALK`) + dời ngang bằng `f.lip.mv` tới gần mép (số frame theo quãng đường ÷ tốc độ theo cỡ nhân vật); `0` = Đi rồi quay lại: đi về phía rộng hơn, đứng 2 frame, lật mảnh gốc (`fl`) rồi đi về chỗ cũ. Thiếu frame thì thêm (`frameCopyOf` frame cuối). 1 bước undo (`snap`). `tests/test_di_qua_lai.py`.

**Mỗi nhân vật chuyển động riêng trên frame chung** (như layer/symbol của Animate, `tests/test_lap_chu_ky.py`): `ppRoots()`; `ppPutPoses(charId, at, [[pose, dur]])` ghi tư thế CHỈ của 1 nhân vật lên frame có sẵn (thiếu thì thêm = bản sao frame cuối, nhân vật khác giữ dáng cuối), `ppLayerSetKey` chỉ cho layer đó; `ppSnapStep(fn)` = 1 bước undo `snap`. Có ≥ 2 nhân vật thì Mẫu nhanh (`ppMakePreset`) ghi lên frame có sẵn thay vì chèn frame. **🔁 Lặp chu kỳ** (`ppLoopCycle`, `#cycA/#cycB/#cycTo`, `ppCycSync` điền sẵn tới khi người dùng gõ): lặp tư thế frame a…b của nhân vật đang chọn tới frame `to` (giữ `fl` của frame đích), rồi 〰 Vẽ đường đi (`#ppPathN` tự đặt = số frame).

## `ease-curve` · 📈 đồ thị tốc độ

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/puppet/ease-curve.js`.

## `key-time` · ⏱ co dãn, lặp keyframe

⏱ Thời gian keyframe: nút `#lgKt` trên Dòng layer → `ktDialog`; vùng `ktRange` = frame ☑ hoặc keyframe đầu → cuối của layer; `ktPlan(rid, a, b, o, j)` = danh sách keyframe mới (tư thế layer + ease) từ `from` trở đi: `stretch` (`o.s` / `o.nl` độ dài mới), `reverse` (`ktEaseRev`), `loop` (`o.n`, `o.cont` cộng dx/dy gốc; đầu = cuối thì nối liền, không thì chu kỳ L+1), `stagger` (`o.d` × thứ tự `lyrOrder`, `KT.skip`); keyframe sau vùng dời theo, trùng frame giữ cái sau; `ktApply` = 1 `ppSnapStep` (thêm frame `frameCopyOf`, `ppSetCharPose` + `ppLayerSetEase`) rồi phát thử; dải `#ktStrip` (`ktDrawStrip`, vạch cam kéo được, `hiLock` giữ tỉ lệ khi kéo); `tests/test_thoi_gian_keyframe.py`

## `smart-tween` · 🪄 nội suy thông minh

🪄 Nội suy thông minh, Frame VL G2: nút `#lgNi` trên Dòng layer, Menu → Nhân vật `smartib`, 🔎 → `niDialog`; `niSegs(rid)` = đoạn giữa 2 keyframe của layer (bỏ hình giữa đã nội suy) chứa frame đang xem hoặc trong frame ☑; `niApply(o, {rid, segs, quiet})` = 1 `ppSnapStep`: mỗi mảnh có tiến độ riêng `niCurve` (🔙 `ant` lấy đà trong `NI_TA` đầu, 🎯 `ov` vượt đà từ `NI_TB`, ease `e`), 🌀 `lag` × tầng xương (`niDepths`, `rev` = tay → thân), `hold`, `n` hình giữa (thêm `frameCopyOf` trước keyframe cuối); gốc dx/dy chỉ theo ease chính, `jlClampR` giữ 📐, 🦶 `cnPlant` khi chân trụ cùng chỗ (`niPlantOk`); hình giữa = keyframe ease Đều có `f.pp[gốc].nib`, keyframe đầu `f.pp[gốc].ni = {o, e}`; chạy lại = `niUnbake` trước; `niRemove` = ↺ Bỏ; `NI_PRESETS`, localStorage `fs-ni`; `docs/vl-g.md`, `tests/test_vl_g2.py`

## `gait` · 🚶 bước đi

🚶 bước đi chân chạm đất

**🚶 Bước đi chân chạm đất** (`gait.js`, `GAIT.walk/run`): nhân vật có đùi + ống chân 2 bên (`gaitLegs`) thì `ppPresetPose` walk/run dùng `gaitPose`: chân trụ lùi đều dưới hông đúng bằng tốc độ đi (không trượt), chân kia nhấc + đưa lên, gối gập bằng IK 2 xương (`gaitIK`), hông hạ vừa đủ để chân trụ chạm đất, mỗi bàn chân giữ làn + mặt đất riêng của nó lúc nghỉ (ảnh 3/4: chân xa đứng cao hơn). **Góc người** (`gaitView`, `#walkView` = `S.walkView` auto/q34L/q34R/side): ảnh 3/4 (2 bàn chân đứng cạnh nhau) thì chân bước theo hướng người quay trong 3D (φ = 45°, chân vung về phía mình / ra xa nên ngắn lại trên màn hình: IK 3D `gaitIK3`, `gaitAim` = xoay + dãn `sy` với cờ `ws` trên tư thế = góc tính theo mảnh gốc chứ không cộng góc mảnh cha, `ppMats` xử lý, `ppLerpPose` giữ), tay vung trước/sau cũng vậy; `gaitFacing` đoán mặt quay trái/phải từ chỗ da mặt + cằm trong mảnh đầu, `ppWalk` lật nhân vật (`fl`) cho mặt nhìn theo hướng đi (`gaitFlip` để thân nghiêng đúng phía khi mảnh gốc bị lật). Ảnh nghiêng (2 bàn chân chồng nhau) thì chân vung ngang như cũ. `gaitStep` = quãng đi mỗi frame; `ppWalk(dir, to)` dùng nó (× cỡ mảnh gốc) nên số frame = quãng đường ÷ bước, frame cuối đứng nghỉ. **🎯 Kéo tới chỗ mới** (`#walkTo`, `ppWalkPick`, action `ppwalkto`): kéo trên khung từ A tới B → `ppWalk(1, {x, y})` đi/chạy (`#walkKind`) tới đúng B, mỗi frame là keyframe nên sửa từng dáng được.

## `ik` · IK, ⇄ gập

IK, Pose library, Projects

**⇄ Gập (đổi hướng gập)** (`ppBendFlip` trong `ik.js`, nút `#ppBendFlip` hàng Kéo để, `tests/test_doi_huong_gap.py`): tay/chân đang chọn (mảnh trên hoặc dưới) gập gối/khuỷu sang phía bên kia đường vai/hông → bàn tay/chân, bàn tay/chân đứng yên (`ppIKDrag(…, flip)`); tay/chân đang thẳng thì gập nhẹ trước; 1 entry `ppose` + `ppMarkKey`. IK sau đó giữ phía mới. `ppIKDrag` cộng cả góc mảnh trên vào mảnh dưới có `ws`.

## `body-reach` · cả thân với theo

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/puppet/body-reach.js`.

## `balance` · ⚖ cân bằng

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/puppet/balance.js`.

## `joint-limits` · 📐 giới hạn góc, 📌 ghim

📐 Giới hạn góc: `p.al = [min, max]` độ của `r` (0 = dáng cắt), qua `ppPartMeta`, mảng mới mỗi lần đổi → undo tự động; kẹp khi kéo xoay (`jlClampQ` trong `ppMove` pprot) và cuối `ppIKDrag` (`jlFixIK`: thử gập phía kia trước, không được thì kẹp + xoay mảnh trên cho bàn tay vẫn chỉ về ngón tay); 🔧 Sửa khớp: `#jlBtn` bật/tắt (`jlGuess` đoán phía gập từ hình vẽ / các frame; đầu ±35°, đùi ±130°, vai tự do; `jlRange` đọc `p.al` hỏng an toàn: bỏ số lạ, kẹp ±180, đảo nếu ngược), `#jlAuto` cả người, cung 2 nút kéo (action `jlarc`, bước 5°, `ppPrev` xem trước). 📌 Ghim: `f.pp[cẳng tay/ống chân].pin = 1` trong tư thế (keyframe, undo `ppose`, `ppLerpPose` giữ tới key sau); `jlPinGrab` ở lần `ppMove` đầu, `jlPinHold` sau mỗi bước (`ppMove`, `ppBoxMove`) gọi IK giữ đầu mút đứng yên; nút 📌 ngoài bàn tay/chân ở 🦴/Xoay/IK (`jlPinStart` trong `ppStart`), hàng `pin`/`al` ở Thuộc tính (`jlRows`); `tests/test_gioi_han_goc.py`

## `limb-depth` · 🧊 tay ra trước / sau

🧊 Tay chân ra trước / ra sau: tư thế `q.pz` độ (+ = về phía camera, ±`LD_MAX`; `ppLerpPose`/`ppPoseAt` nội suy) → `ldApply` cuối `ppMats` (trước `tgApply`): mảnh ngắn lại theo xương (cos) + to lên theo phối cảnh k = D/(D − z), z cộng dồn theo chuỗi, khớp vẫn dính; D = cao nhân vật × `LD_PERSP` (`p.v3.d` Nhẹ/Vừa/Mạnh); bàn tay/chân cuối chi (`LD_INFO.end`, `ldDrawEnd` trong `drawOne`) không bị bẹp, chỉ to theo độ gần; `ldOrder` vẽ tay ra trước lên trên thân, ra sau xuống dưới; 🎥 `zdApply` gọi `ldPre`. Góc nhìn layer `p.v3 = {k: front|side, d}` qua `ppPartMeta` (thiếu = 🔄 `vw` side* → side, không thì front): nút `data-ppd="d3"` 🧊 Ra trước (action `ppd3`, `ldDrag`): Chính diện = kéo bàn tay vào gần vai thì tay chĩa về phía mình (thẳng, tìm `pz` cho đúng chỗ ngón tay), `#ldBack` ↩ Ra sau = ra xa; Nghiêng 90° = `ppIKDrag` (gập trong hình). Thuộc tính: layer `v3`/`v3d`, mảnh `pz` (`ldRows`); `tests/test_tay_ra_truoc.py`

## `attach` · 🎯 gắn theo, nhìn theo

🎯 Gắn theo / nhìn theo: `p.tg = {id, k: pos|aim|both, rel, a0}` qua `ppPartMeta`, object mới mỗi lần đổi → undo tự động; `tgApply` cuối `ppMats` đổi ma trận thế giới của mảnh + mọi mảnh treo trên nó (📍 khớp tới điểm `rel` của đích, 👀 xoay trục khớp→đầu mút về giữa hình đích + `a0`, 🔗 = đích·`rel`); `tgLink` đo ở frame đang sửa nên không nhảy; chọn đích: `tgStartPick` → chạm (`tgPickAt` đầu `ppStart`), không cho gắn vào chính nó/mảnh con/vòng tròn; ⏸ `f.pp[id].tgo` theo frame (`ppLerpPose` giữ tới key sau, `tgToggleFrame`, cả frame ☑); dây chấm `tgDraw` trong `renderPP`; hàng `tg/tgk/tgo/tgx` ở Thuộc tính (`tgRows`); `tests/test_gan_theo.py`

## `switch-ring` · 🎭 vòng đổi hình

🎭 Vòng đổi hình: mảnh miệng/bàn tay có ≥ 2 hình (`alts`) có nút 🎭 ở góc trên phải (`swKnobs`), giữ/chạm = vòng ảnh nhỏ (`swOpen`, action `swring` trong `ppStart`/`ppMove`/`ppEnd`), thả/chạm 1 hình = `swSet` đặt `f.pp[id].v` ở frame này (`ppEntry` + `ppMarkKey`) hoặc frame ☑; Dòng layer vẽ ảnh nhỏ ở ô đổi hình (`swLgDraw`), kéo = dời chỗ đổi (`swLgMove`, 1 bước undo). 👄 Điền đủ bộ miệng / ✋ bộ tay (`#swFillBtn`, `swFill`): `SW_MOUTHS`/`SW_HANDS` từ Kho hình, alt có `name` + `ak` (qua `ppAltMeta`); mảnh miệng có `lipv = [đóng, hé, mở]` (qua `ppPartMeta`) cho nhép miệng (`swLipV`); `tests/test_vong_doi_hinh.py`

## `auto-alive` · 😌 tự sống động

😌 Tự sống động: mảnh gốc `p.alive = {b, br, sw, ws, lv, seed, a, b2}` (chớp mắt / thở / đung đưa / ⚖ dồn trọng lượng G5 với alShift giữ chân trụ, mức 1–3, đoạn frame theo id, null = cả phim) qua `ppPartMeta`, object mới mỗi lần đổi → undo tự động; KHÔNG ghi keyframe: `alPose` cuối phần tư thế của `drawPuppet` cộng `sy` thân, `r` gốc + đầu, mắt (`alBlink` theo seed 2–5 s, mắt 👀 Kho hình đổi sang hình `closed`/`half`, không thì bóp dẹt) chỉ khi `alClock` = {i, t} do `ppLiveOver` đặt (phát mượt/xuất), nên khung sửa đứng yên; `#alBtn` tab Tạo frame + hàng `al` ở Thuộc tính (`alRows`) mở `alDialog`; `tests/test_tu_song_dong.py`

## `secondary` · 🎐 chuyển động phụ

🎐 Chuyển động phụ, Võ Lâm B3: mảnh con (tóc, tay áo, râu, đuôi) có `p.fol` = 1/2/3 (`FOL_LV` Ít/Vừa/Nhiều) qua `ppPartMeta` → undo tự động; lò xo tắt dần trên `r` như 🌀 bone-dyn nhưng cho mảnh cắt: trễ theo góc mảnh cha (`-ta`) + gia tốc khớp vuông góc với trục khớp→`tip`; `folOffsets` chạy lại 1,2 s trước đó (`dynPoseAt`) 30 bước/giây, nhớ kết quả cuối `folMemo`; `folPose` sau `alPose` trong `drawPuppet`, CHỈ khi `dynAt` (phát mượt/xuất) nên khung sửa đứng yên; hàng `fol` ở Thuộc tính (`folRows`); `tests/test_chuyen_dong_phu.py`. **E7**: `p.fol` còn có thể là `{k ∈ FOL_KINDS (hair/beard/cloth/rope/gourd), lv, d trễ ms, m quán tính, lo/hi giới hạn ° mỗi bên}` (`folCfg`; số 1/2/3 cũ chạy y như trước), lực từ thân tới trễ `d` qua bộ đệm; mảnh gốc `p.fol = {off: 1}` = tắt cả layer (trả đúng dáng gốc); phát lại không lùi quá đầu cảnh (`folTimes`, `f.scene`) nên cắt cảnh bắt đầu đứng yên, nhảy chỗ > `FOL_JUMP` × cạnh ngắn khởi động lại lò xo; `folDialog` (Menu → Nhân vật `secmo`, hàng `folr`/`folx` Thuộc tính, 🪄 `folGuess` theo tên mảnh) → `folApply` = 1 bước undo tự động; `tests/test_vl_e7.py`

## `perf-capture` · 🎬 diễn trực tiếp

🎬 Diễn trực tiếp: nút ⏺ `#pcRecBtn` trong `#tlTrans` (hiện khi Ghép + có nhân vật chọn, `pcSync` trong `ppSyncBar`) → `pcStart`: đếm 3-2-1 (`#pcOv`), phim chạy theo đồng hồ thật (`pcTick` rAF đặt `S.cur`, `playAudioFrom`), thanh `#pcBar` ⏹; `PC.ff` = frame giả (tư thế frame đang chạy + mảnh đã chạm `PC.cur`), `ppPoseFor` + render trả `ppPoseFor0(PC.ff)` khi `pcOn()`; pointer bắt ở capture (`pcDown/Move/Up`): mảnh gốc = dời dx/dy, mảnh khác = `ppIKDrag(…, PC.ff)`; mẫu `PC.smp[id] = [{t, r|dx,dy}]`; Esc/⏹/30 s = `pcStop` → `pcReview` (xem thử `#pcPrev`, thanh `#pcSm` = `PC_SM` sai số RDP) → `pcApply` = 1 bước undo `ppSnapStep`: `pcResult` nội suy mẫu ở đầu mỗi frame, `pcRdp` giữ ít key, giá trị giữa = đường thẳng, ease `linear` của layer; mảnh khác của layer đổi trong đoạn thì mọi frame thành key; thu quá cuối phim thêm frame `frameCopyOf`. Lưu ý `frameStartTimes()` có n+1 phần tử; `tests/test_dien_truc_tiep.py`

## `physics` · ⚙ thả rơi

⚙ Thả rơi: nút `#phBtn` (tab Tạo frame) → `phBegin` = chế độ `PHY = {rid, at, me, v, mat, ground, path}` (KHÔNG đặt tên `PH`: trùng preflight.js); `phMeasure` = tâm + nửa cỡ trên màn hình (cả `lip.mv`) + tâm trong toạ độ gốc; `phSim` tính trước quỹ đạo bước 1/240 s theo `PH_MATS` (g, nảy `e`, mép `ew`, lăn `roll`, bẹp `sq`, xoay `spin`, lá: `drag` + `sway`), lấy mẫu mỗi frame `fpsMs`; `ppStart` → `phDown` (gần chấm ⇕ `phGrip` = đất, chỗ khác = mũi tên, action `ppphys`), `renderPP` → `phDraw`, `fingerActs` cho ngón tay; ✓ `phMake` = 1 `ppSnapStep`: thêm frame `frameCopyOf`, mỗi frame `ppSetCharPose` (`phRootQ` đổi tâm/xoay/bẹp sang dx/dy/r/sx/sy của mảnh gốc, trừ `lip.mv`) + ease `linear`, rồi phát thử; Esc = thôi; `tests/test_tha_roi.py`

## `crowd` · 🏟 đám đông

🏟 Đám đông: nút `#cwBtn` tab Tạo frame (cạnh ⚙) → `cwBegin` (đã có đám đông ở frame này thì mở `cwDialog` để sửa) cần nhân vật đang chọn (`ppSelChar`), `CW.pick` → kéo vùng (action `ppcwrect` trong `ppStart`/`ppMove`/`ppEnd`, tên phải bắt đầu `pp` để input.js chuyển tới, `fingerActs`) → `cwDialog` (Số hàng, Người mỗi hàng, Lệch nhịp, Khác cỡ, Khác màu, 🎲, Ẩn nhân vật mẫu, xem thử rAF `#cwPrev`) → `cwApply` = 1 `ppSnapStep`: `f.cw = [{id, rid, x, y, w, h, rows, per, lag, sz, col, seed, fa, fb}]` trên frame ☑ hoặc từ frame này tới hết cảnh (H_FKEYS, `lookCopy`, 3 chỗ lưu, 🧹 Gỡ hiệu ứng). KHÔNG tạo nhân vật thật: `cwMembers` (vị trí/cỡ/độ trễ/màu từ `seed`), mỗi người vẽ dáng nhân vật mẫu ở frame `cwSrcFrame` (vòng lặp frame fa…fb, lệch `lag`) qua `cwDrawTemplate` (bỏ qua `lh`/`lip.off`, `ppOnlyRoot`), sprite nhuộm `source-atop` cache `CW_SPR`, cả đám đông mỗi frame cache `CW_IMG`; `cwDraw` trong `drawFrameBase` (sau `drawGlowBack`), cache phát, render; `cwKey` vào `lookKey`; `tests/test_dam_dong.py`

## `gag-deform` · 🤪 biến dạng hài

🤪 Biến dạng hài: `#dfBtn` tab Tạo frame / Menu → Nhân vật → `dfDialog`; `dfApply(rid, {k, a, snd})` = 1 `ppSnapStep`: frame đang xem tách thành n frame 1/12 s (`DF_KINDS` bước [kx, ky, đầu, dx]), `ppRootChange` co giãn quanh chân, mảnh `head` nhân sx/sy, hệ số kẹp `DF_MIN`…`DF_MAX`, mỗi frame keyframe của layer, tiếng ở frame đầu

## `jiggle` · 🫨 rung 1 chỗ

🫨 Rung 1 chỗ

**🫨 Rung 1 chỗ** (`jiggle.js`, hàng `#jgBtn`/`#jgClear` tab Tạo frame của bảng Ghép, `tests/test_rung_1_cho.py`): ⭕ Khoanh chỗ rung (`jgMode`, action `ppjg` trong `ppStart`/`ppEnd`) quanh ngực/bụng/bắp tay → `jgRegionFrom` = elip trong toạ độ của mảnh dưới vòng (`ppHit`) → hộp thoại `jgAsk` (💪 Nảy / 💓 Phồng xẹp / 〰 Rung nhanh / 🍮 Lắc như thạch, Mạnh, Nhanh = lần/giây, Ngược nhịp `o`, Tắt dần, từ frame a tới b) → `jgApply` ghi lớp phủ `f.lip.jg = {id: {p, x, y, rx, ry, k, a, s, o}}` (như `lip.mv`, giữ khi tween/nhép miệng/chép frame, undo `lipe`, 1 entry `multi`) rồi phát thử. `drawPuppet` thay hình mảnh bằng `jgWarp` (lưới 12×12 tam giác `ppPolyDraw` trong elip, khung làm tròn theo pixel để không có viền mờ); chuyển động theo **thời gian phim**: `jgClock` do `ppLiveOver` đặt khi phát mượt/xuất, không thì giờ bắt đầu của frame (`jgTime`); đang ⭕ khoanh thì chạy trực tiếp trên khung. Không cần cắt mảnh, dùng được cho ảnh đã nhập thành layer.

## `body-warp` · 🫠 uốn mềm cả người

🫠 Uốn mềm cả người

**🫠 Uốn mềm cả người** (`body-warp.js`, hàng `#bwBtn`/`#bwAnim`/`#bwClear` tab Tạo frame của bảng Ghép, `tests/test_uon_mem.py`): như Puppet Warp của Photoshop. 📌 Ghim + kéo (`bwMode`, action `bwpin` trong `ppStart`/`ppMove`/`ppEnd`): chạm lên nhân vật = cắm ghim (`bwStart`, chỗ nghỉ của ghim = ngược phép uốn hiện tại nên hình không giật), kéo = uốn, chạm lại ghim = bỏ; bàn chân tự ghim (`bwShape`/`bwFeetPins`, điểm thấp nhất của từng cột ảnh mảnh `bwBottoms`, `feet: 0` = không ghim). Lớp phủ `f.lip.bw = {rootId: {p: [{x, y, dx, dy}] (toạ độ mảnh gốc), k: still/swing/bob/laugh, s, a}}`, undo `lipe`, giữ khi chép frame. `drawPuppet` vẽ cả nhân vật có ghim 1 lần: các mảnh (`drawOne`) vào buffer rồi `bwDraw` vẽ qua lưới tam giác dời bằng MLS affine (`bwMLS`). 🔁 Cho chuyển động (`bwAnimDialog` → `bwApply`, 1 entry `multi`): dáng vừa kéo hoặc dáng mẫu `BW_PRESETS` (😂 cười nhấp nhô, ↔ lắc ngang, 💃 đánh hông, ↕ nhún) lặp theo thời gian phim (`bwFactor`, `jgClock` do `ppLiveOver` đặt; phần cao hơn trễ nhịp), không thêm frame. Lúc sửa hiện đúng dáng kéo. Phát mượt nội suy ghim giữa 2 frame `still` (`bwLipAt`).

## `motion-trail` · 💨 vệt chuyển động

💨 Vệt chuyển động: mảnh / mảnh gốc có `p.mt = {k: lines|ghost|blur, L, any}` qua `ppPartMeta`, object mới mỗi lần đổi (`mtSet`) → undo tự động; `drawOne` gọi `mtDraw` trước khi vẽ mảnh: so chỗ giữa hình mảnh với frame trước (`mtPrevMats` = tư thế frame i−1 + `lip.mv`/`off`, phát mượt `ppPoseAt(i−1, tIn)`; frame lấy từ `dynWhen`, đầu cảnh = không có), dưới `MT_MIN` × H thì không vẽ trừ khi `any`; ghost/blur = vẽ lại hình theo ma trận nội suy `mtLerpM` (kéo dài ra sau theo `L`), lines = vạch gradient từ mép sau; `mtCache` xoá đầu mỗi `drawPuppet`; hàng `mt/mtl/mta` ở Thuộc tính (`mtRows`); `tests/test_vet_chuyen_dong.py`

## `motion-path` · 〰 quỹ đạo

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/puppet/motion-path.js`.

## `poses` · tư thế mẫu

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/puppet/poses.js`.

## `pose-lib` · 🧘 thư viện tư thế

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/puppet/pose-lib.js`.

## `gestures` · cử chỉ

**Cử chỉ** (`GESTURES`, `ppGesture`)

Keyframe theo vai trò và góc tuyệt đối của tay (`ppApplyAbs`), nên áp được cho mọi nhân vật đã gán vai trò.

Trong `BUILTIN_POSES`/`GESTURES`, góc tính theo độ trên màn hình: 0 = sang phải, 90 = xuống dưới.

Keyframe cử chỉ có thể có `sy: {role: tỉ lệ}` (ép ngắn mảnh, vd. ống chân chĩa ra sau khi quỳ nhìn từ trước); chân bị ép thì thân tự hạ xuống đúng chừng đó (`drop`) để gối chạm đất ở chỗ bàn chân cũ. Chân có trong `a` giữ góc màn hình khi thân nghiêng. 🙏 Quỳ gối xin tha (`beg`), 🙇 Quỳ gối vái lạy (`kowtow`). `tests/test_quy_goi.py`.

**⭐ Chuyển động của tôi** (tab Tạo frame, như Motion preset): `myMoSave` lưu các frame từ frame hiện tại thành góc tay/chân tuyệt đối theo vai trò (`ppCurAbs`) + đầu/thân/nhún tương đối (`myMoCapture`), thời lượng, keyframe; `myMoApply` dựng lại trên nhân vật đang chọn (có Tay kia = lật). Lưu chung mọi dự án ở localStorage `fs-motions`. `tests/test_chuyen_dong_cua_toi.py`.

## `move-bank` · 📚 kho động tác

📚 Kho động tác, Frame VL I1: `KD_MOVES` viết như GESTURES (gộp vào `GESTURES` ở motion-lib.js), `KD_GROUPS` = 10 nhóm × số lượng kế hoạch (100 động tác: Đứng 15, Di chuyển 10, Quyền 12, Cước 10, Né 10, Trúng đòn 12, Kiếm 8, Côn 8, Khinh công 8, Hài 7) + nhóm 😀 Cảm xúc ngoài 100 = tab của 🎬 Thư viện (`MX_GROUPS`); `KD_KW` từ khoá tìm; động tác di chuyển không có `back` cuối (giữ chỗ đã đi). Biến thể KHÔNG phải động tác mới: `MX.amp` Biên độ (`MX_AMPS`) / `MX.str` Lực (`MX_STRS`) → `mxVariantG(G, amp, str)` (co giãn góc quanh `MX_REST`, đầu/thân/dời; lực = khung có tiếng nhanh hơn + rung × lực), 💾 `mxVerSave` = phiên bản `{base, sp, amp, str, mir}` ở localStorage `fs-mxv`, id thẻ `v:` trong ⭐ Của tôi (✕ `mxVerDel`), `mxGOf(id)` cho xem trước + `mxUse`; `tests/test_vl_i1.py`

## `motion-lib` · 🎬 thư viện chuyển động

🎬 Thư viện chuyển động, Võ Lâm B1: nút `#mxBtn` đầu hàng Cử chỉ (tab Tạo frame), Menu → Nhân vật, thẻ trong Kho → Chuyển động (`mxLibItems`) → `mxDialog`: ô tìm không dấu `#mxQ` (`mxSearch`), tab `MX_GROUPS` Cơ bản/Hội thoại/Hài/Võ thuật/Kiếm/Khinh công/Cảm xúc + ⭐ Của tôi (`myMoLoad`, ＋ = `myMoSave`) + 🎭 Của nhân vật (`p.acts`, ＋ = `actSaveDialog`); id thẻ `g:` GESTURES, `p:` PP_PRESETS, `m:` ⭐, `a:` 🎭; chạm = hình que `mxDrawFig` chạy `mxStates` (cùng cách nội suy với `ppGesture`), chạm 2 lần / ✓ Dùng = `mxUse` (`ppGesture(id, {dur})` / `ppMakePreset` / `myMoApply` / `actPlay`, 1 bước undo) rồi phát thử; ↔ Tay kia = `gestMirror`, Tốc độ `MX_SPEEDS`, 🔊 = `gestFx`, nhớ localStorage `fs-mlib`. 🔀 Trộn (B2, hàng `[data-mxp]`, chỉ cho thẻ `g:`): `MX.part` ∈ `MX_PARTS` (Chỉ tay/chân/Nửa trên/Chỉ đầu) → `ppGesture(id, {part})` gọi `mxOverlay`: chỉ ghi `r` (+ `sy`) của các vai trò đó lên frame SAU frame đang xem (thiếu thì thêm `frameCopyOf`), giữ chân/thời lượng có sẵn, `ppLayerSetKey`, 1 bước `ppSnapStep`; `tests/test_tron_chuyen_dong.py`. Chiêu mới viết như GESTURES trong `MX_MOVES` (góc màn hình tuyệt đối theo vai trò, hướng sang phải; `dx` = dời thân ngang × chiều cao, lật theo Tay kia) rồi gộp vào `GESTURES` SAU khi hàng Cử chỉ đã dựng (hàng không dài thêm). Tiền tố `mx`/`MX` vì `ml`/`ML` đã dùng ở layer-import.js; `tests/test_thu_vien_chuyen_dong.py`

## `move-chain` · 🔗 chuỗi động tác

`cnBuild` nối động tác và giữ chân trụ bằng `cnSupport` / `cnPlant`. Sau pha có chuyển vị trí gốc (`dx`), trạng thái chân trụ cũ phải được bỏ để lần nối tiếp theo chọn lại chân và điểm chạm. Chân vừa tiếp đất lại được ghim tại tọa độ chân thực tế của frame mới (kể cả khi mặt đất đã đổi cao), không kéo về cao độ cũ. `tests/test_vl_g4.py` kiểm tra tiếp đất lại; xem chú thích đầu `src/js/puppet/move-chain.js`.

## `joint-control` · 🎛 điều khiển khớp bằng lệnh

🎛 Điều khiển khớp bằng lệnh, Frame VL J1: Menu → Nhân vật `jctl` / 🔎 → `jcDialog` (chọn người, 8 lệnh mẫu `JC_EX`, ô lệnh nhớ localStorage `fs-jctl`, 📋 chép `JC_HELP` cho AI bên ngoài, 👁 Xem trước = áp thử + ảnh Trước/Sau `jcThumb`, Huỷ = undo); `jcParse` đọc 1 dòng (không dấu qua `libNorm`, Việt/Anh; bộ phận theo vai trò `jcPartOf`/`jcChain`) → `jcRun(text, {rid, frames})` = 1 `ppSnapStep`: nâng/hạ (dấu theo đầu mút đi lên), xoay, hạ hông, khoá/mở khoá (đầu mút + 📌 `pin` được `fcIK` trả về sau mỗi lệnh), với tới (`jcSpotPt` vai/đầu/ngực/hông), sớm/muộn (dời keyframe layer), nghiêng ×k, lực ×k (so frame trước), giữ giây (`kcInsert`); dòng lỗi = không áp gì; `jlClampQ`; `JC_OUT`; `docs/vl-j1.md`, `tests/test_vl_j1.py`

## `motion-check` · 🩺 kiểm tra chuyển động

🩺 Kiểm tra chuyển động, Frame VL J2: Menu → Nhân vật `mcheck` / 🔎 → `mcDialog`; `MC_RULES` = hàm `(f, i, …) → [lỗi]` (thêm luật = 1 hàm): `lim` góc ngoài `jlRange`, `bend` gối/khuỷu gập ngược phía đa số, `slide` bàn chân chạm đất dời > max(4 px, `MC_SLIDE` × cao) (cả 2 chân = dời gốc `sh`), `hit` clip `kx` hit/block cách tay/chân > `MC_REACH` × H, `prop` chỗ cầm rời tay (bỏ khi `tgo`), `cam` hộp nhân vật ngoài `camBox(camAt)`; `mcRun` → `MC_OUT`; Tới = `mcGo` + vòng đỏ `mcDraw` trong `renderPP`; 🔧 `mcFixOne` / `mcFixAll` = 1 `ppSnapStep` (chân trượt sửa sớm nhất trước, chạy lại tới hết) + Trước → Sau, ✓ Giữ / ↶ Huỷ; ✓ Cố ý `mcMarkOk` = `f.pp[id].mok[loại]` trong tư thế (undo/lưu/ZIP), không báo lại; `docs/vl-j2.md`, `tests/test_vl_j2.py`

## `motion-overlay` · 👁 lớp xem kiểm tra

👁 Lớp xem kiểm tra trước khi xuất: Menu → Xem `ckview` → `ckSet`, thanh `#ckBar`: ▼ tiếp đất · 〰 vệt cổ tay · 🗡 vệt mũi vũ khí (`ckScan` → `CK.data`, tư thế nhớ ở `ckPose`), vẽ CHỈ trong `render()` (`ckDraw` / `ckDrawPlay`) nên không vào video; thêm luật vào `MC_RULES`: `ckSole` đế khoá 3D lệch, `ckGap` 🔗 khớp rời, `ckPierce` ⚔ đọc `kbThrough`; dấu đỏ `ckBadges` + `ckScrubDraw`; `ckFind` cho ✅ `pfRuleMotion`; localStorage `fs-ck`; `docs/vl-j2.md`, `tests/test_lop_xem_kiem_tra.py`

## `symbols` · ⭐ symbol

⭐ symbol chuyển động

**⭐ Symbol** (`symbols.js`, nút ⭐ Lưu symbol / 🎬 Thả symbol trên Dòng layer, `tests/test_symbol.py`): `symCapture(rid, a, b)` lưu keyframe của 1 layer giữa 2 frame (tư thế mọi mảnh, gốc lưu dx/dy so với key đầu, ease từng đoạn) vào localStorage `fs-symbols` (dùng chung mọi dự án). `symApply(sym, rid, at)`: thiếu frame thì thêm cuối (`frameCopyOf` + `insertFrames`, 1 bước undo riêng), đặt key/ease của layer trên các frame `at…at+n-1` (frame không có key trong symbol thành tự chuyển cho layer đó), gốc bắt đầu ở chỗ layer đang đứng; mảnh khớp theo id (cùng layer) → gốc → vai trò → thứ tự (`symTarget`); 1 entry `multi` các `ppose`. Layer khác không đổi.
