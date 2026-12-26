# Góc nhân vật, xương 3D, camera 3D

Thư mục: `src/js/puppet/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `char-views` + `-api` · 🔄 góc nhân vật R1

🔄 góc nhân vật, R1

`char-views-api`: API `FrameStudioViews` cho AI

**🔄 Góc nhân vật (R1)** (`char-views.js` + API `char-views-api.js`, `docs/rig-r1.md`, `docs/rig-r1-api.md`; Menu → Nhân vật `views`, `#vwSetBtn`, hàng `#vwRow`; `tests/test_rig_r1.py`, `tests/test_goc_nhin.py`, `tests/test_goc_api.py`): 1 nhân vật logic = nhiều góc, mỗi góc 1 layer nhân vật ghép với xương riêng; mảnh gốc `p.vw = {g, k, name, mirror}` (qua `ppPartMeta`; `mirror` thiếu = dự án cũ, vẫn tự lật; nhóm mới = false). `VW_ANGLES` 0 front · 45 q34R · 90 sideR · 135 rearR · 180 back · 225 rearL · 270 sideL · 315 q34L: góc tăng = mặt quay sang PHẢI màn hình. Mỗi frame 1 góc hiện (`lip.off`; 👁/📍 gọi `vwHideOthers`). `vwSwitch(kind, rid, {frameIndex, scope: frame|from, frameIds, pose: auto|match})` = 1 `ppSnapStep` → `vwDo` → `vwGuard` (frame ngoài đoạn không đổi hình) → `vwCarry(frames, Sr, T, fl, keep)`: góc đã có dáng riêng (`vwOwn`: keyframe + khác dấu `vm`) thì `vwPlace` giữ dáng, không thì `vwPut` dựng theo hướng tay chân trên màn hình; cùng chỗ bàn chân `vwStand`, cỡ theo `vwRestH`; `vwTransfer` mang biểu cảm (theo tên hình), bóng, sân khấu, đồ cầm (`tgh` mới / `viewTarget`). Bảng `vwSetupDialog` → `vwManager` (mỗi nút 1 bước undo), `vwSetGroup`, `vwReplace`, `vwUnlink` (không xoá hình), `vwCheck` cảnh báo, `vwFrameShot`/`vwDraft` xem trước không đổi dự án. API `window.FrameStudioViews`. **🧍 Cả nhóm vào Kho** (A3b, `tests/test_kho_goc_nhin.py`): `charLibSave` gặp nhân vật có ≥ 2 góc thì `vwLibAsk` (Chỉ góc này / 🔄 Lưu cả N góc) → `vwLibSave` = `charLibStore(mảnh mọi góc, tên, {views, link: false, thumb: vwThumb})`: mảnh gốc trong bản ghi giữ `vw = {k}`, mục kho có `views` (không nối 📋 hồ sơ); `charAddRec` gọi `vwAfterAdd` = nhóm g mới, chỉ góc front (hoặc đầu) hiện từ frame này, góc khác `lip.off`. **🔗 Liên kết khi chép / xoá** (`char-view-links.js`, `tests/test_goc_luu_tru.py`): bản ghi Kho lấy id mảnh qua `charRecIds` (không trùng khi 2 góc làm từ cùng 1 nhân vật Kho, `charKeyRemap` đổi khoá `sets`/`smart`), 🎯 `tg` đổi id bằng `tgRemap` ở `charLibStore`/`charAddRec`/`cmApplyRec`; field mới của mảnh trỏ tới id mảnh khác thì thêm vào 3 chỗ đó. Xoá layer: `vwFillGap(rids)` TRƯỚC khi xoá (góc còn lại hiện thay, đồ gắn theo chuyển sang), `ppDropIds(ids)` SAU khi xoá (bỏ id chết khỏi `lip`, `ppK`, `ppE`, `viewTarget`, `tgh`); mảnh gốc của 1 góc không xoá riêng được (`vwKeepRoot`).

## `char-view-links` · liên kết góc khi chép / xoá

giữ liên kết góc khi lưu Kho / nhân bản / xoá

## `char-view-turn` · 🔄 quay người

🧩 bộ phận × góc, 🔗 ghép nhiều layer, 🔄 xem từng hình lúc quay

**🔄 Quay người** (`char-view-turn.js`, `docs/goc-quay-nguoi.md`, `tests/test_quay_nguoi.py`): đổi góc ghép mảnh theo CƠ THỂ bằng `vwPair(A, lật A, B, lật B)` = `{of(mảnh), mir, body}` (đọc `r3Map`), KHÔNG ghép bằng `role`: `role` L/R có nhân vật đặt theo bên màn hình. Tay đang cầm = `vwSideIn(map, id mảnh)`. `mir` = trước ↔ sau nên góc tay chân + đồ cầm soi gương (`vwTurnPose`, `vwHandOver`). `vwBodyMap`, `vwTurns`, `vwTurnFrames` chỉ đọc. Phim ghép phẳng / sửa được: `asFilm` (assets.js).

## `rig-joints` + `-auto` + `-ui` + `-api` · 🦴 liên kết khớp R2

🦴 liên kết khớp giữa các góc, R2

**🦴 Liên kết khớp (R2)** (`rig-joints.js` model · `rig-joints-auto.js` 🪄 tự nhận diện · `rig-joints-ui.js` bảng `rjDialog` · `rig-joints-api.js` `window.FrameStudioRig`; `docs/rig-r2.md`, `docs/rig-r2-api.md`; nút `#vwRig` trong 🔄 Góc nhân vật, 🔎 `rigmap`; `tests/test_rig_r2.py`, `_api`, `_ui`): mỗi góc giữ mapping riêng trên mảnh gốc `p.rj = {v, k, side?, mirrorSwap?, joints, bones, anchors, rest}` (qua `ppPartMeta`, không sửa tại chỗ, ghi bằng `rjWrite` = 1 `ppSnapStep`, đọc bằng `rjOf` = bản sao đã lọc). Liên kết `{partId, type: pivot|tip|point|virtual|hidden|none, x?, y?, source}`; x, y = hệ hình gốc như `px/py`, trên khung = `rjAt(b, rjFrameMats(f))`. L/R = trái / phải GIẢI PHẪU (`rjFacing`; ở 0° tay R bên trái màn hình), `p.role` không bao giờ bị sửa. `rjCheck` chỉ báo, không tự sửa. 🏷 Nhãn khớp / lớp (R11, chỉ xem): `rjDebug` = bên giải phẫu, gần / xa, thứ tự lớp, chân dẫn / trụ (`rjFeet`) cho bảng + `getDebug`; `tests/test_r11_debug_overlay.py`. Chỗ nào đổi id mảnh thì gọi `rjRemap`, chỗ nào vẽ lại hình mảnh sang hệ khác thì gọi `rjMovePoints`. Danh mục id khớp là hợp đồng với AI ngoài: không đổi tên.

## `rig-calib` + `-ui` + `-api` · 📐 hiệu chuẩn R2.5

**📐 Hiệu chuẩn đa góc (R2.5)** (`rig-calib.js` model · `rig-calib-ui.js` bảng `rcDialog` · `rig-cal-report.js` `rcReport` · `rig-cal-turn.js` 🔄 `rcTurnOpen` xoay thử 360° · `rig-calib-api.js` `window.FrameStudioCalib`; `docs/rig-r25.md`, `docs/rig-r25-api.md`; nút `#vwCal` trong 🔄 Góc nhân vật, Menu → Nhân vật `rigcal`, 🔎; `tests/test_rig_r25.py`, `_api`, `_store`, `_turn`): mỗi góc có `p.rc = {s, o, d, marks, feet, stand, dir, grip, ref?, h?}` (qua `ppPartMeta`, ghi bằng `rcWrite` = 1 `ppSnapStep`, đọc bằng `rcOf` = bản sao đã lọc); điểm chạm đất / cầm dùng lại neo R2 `p.rj.anchors`. Hệ nhân vật: gốc = tâm người trên mặt đất, đơn vị = px góc chuẩn, `rcMat = T(d)·S(s)·T(−o)`, không sửa hình / khớp / keyframe. `rcSkullTop` khớp elip nên tóc búi không tính. Bản nháp = Map(rootId → cal, `cal.map` = mapping nháp); bảng mở thì `RCD` khác null và API báo BUSY. Góc xoay: `rcAngleNorm`, `rcAngleDiff`, `rcAngleIssues` (vòng cố ý ≥ 300° giữ nguyên), `rcFixFrames` chỉ khi người dùng xác nhận. Chưa dùng cho đổi góc trên timeline và R3. Tiền tố `rc`/`RC`, CSS bảng `.rcu`.

## `rig-cal-report` · báo cáo: xem `rig-calib`

Xem `rig-calib`.

## `rig-cal-turn` · xoay thử 360°: xem `rig-calib`

Xem `rig-calib`.

## `rig3d` + `-apply` + `-ui` + `-api` · 🧊 xương 3D R3

🧊 xương 3D trung gian, R3

**🧊 Xương 3D (R3)** (`rig3d.js` chỉ tính · `rig3d-apply.js` dựng xuống 2D · `rig3d-ui.js` bảng `r3Dialog` · `rig3d-api.js` `window.FrameStudio3D`; `docs/rig-r3.md`, `docs/rig-r3-api.md`; nút `#vw3d` trong 🔄 Góc nhân vật, Menu → Nhân vật `rig3d`, 🔎; `tests/test_rig_r3.py`, `_api`, `_ui`): 1 bộ xương 3D ảo cho cả nhóm góc `vw.g`; dáng = góc khớp có tên `R3_DOF` (hợp đồng với AI ngoài: không đổi tên), độ dài `r3Skel` = số dài nhất đo ở mọi góc, đặt tay ở `p.s3`. Keyframe `f.r3 = {[vw.g]: {v, yaw, x, y, h, s, p, e, end?}}` (H_FKEYS, 3 chỗ lưu, `frameCopyOf` không chép), `r3At` nội suy. `r3Write` / `r3Drop` = 1 `ppSnapStep` → `r3Bake`: mỗi frame `r3Pick` chọn góc (trễ `R3_HYS`) → `vwCarry` → `r3Pose` xoay mảnh theo HƯỚNG TRÊN MÀN HÌNH giữa 2 khớp R2 (không chép góc xoay), chiều sâu = `q.pz`, chân trụ đúng chỗ; đánh dấu `vm` nên frame sửa tay sau đó được giữ. Đặt `jx` khi vượt 📐. `r3Draft` = frame nháp để xem trước. Tiền tố `r3`/`R3`.

## `camera3d` + `-ui` · 🎥 camera 3D

**🎥 Camera 3D** (`camera3d.js` tính + phông · `camera3d-ui.js` bảng `c3Dialog` · `camera-fight-api.js` `window.FrameStudioCamera3D`; `docs/camera-3d.md`; Menu → Nhân vật `cam3d`, 🔎; `tests/test_camera_danh_nhau_3d.py`, `_ui`): máy bay quanh 🏟 sân khấu. Chỗ đứng mọi layer vẫn ghi theo KHUNG GỐC, camera chỉ đổi lúc vẽ (`c3Scr` trong `stgMatOf`), tắt camera = như cũ. Máy `{a góc bay, x, z điểm nhìn, o lệch ngang, d khoảng cách, h cao, v đẩy hình}` (`C3_K`), chiếu 1 chỗ duy nhất `c3View`, ngược lại `c3Ground`. Keyframe `f.c3 = {v, c, e, end?}` (H_FKEYS, 3 chỗ lưu, chỉ trong cảnh); `c3Write` = 1 `ppSnapStep` → `c3Bake` chép máy từng frame vào `f.lip.stg.c` rồi `r3Bake` (góc hình = hướng mặt − `c3A(f)`, qua `c3See`). `lip.stg.an` = điểm đứng của nhân vật 3D (`r3Anchor`), `lip.stg.bk` = phông `C3_BK` vẽ dưới lớp Nền (`c3Back`, `c3BackKey` vào khoá cache). `c3Fit` đặt máy vừa khung cả đoạn frame, `c3Draft`/`c3Shot` = frame nháp xem trước không đổi dự án. 🔮 chưởng / 💥 trúc gãy / 🍂 hạt chiếu bằng `c3World` (có hay không camera), ngược lại `c3Unview(st, x, y, dep)` với dep = độ xa theo hướng nhìn = `stgD() / STG_ON.s`; so độ xa bằng `bkDepTol`, đừng so trục Z (máy ở 90° thì Z nằm ngang khung). Hướng chưởng `z.dir` + `z.da` (góc máy lúc bấm); `c3Bake` gọi `zcRebreak` tính lại cú gãy; nhân vật nhiều góc: `zcShown`/`zcMan` (`tests/test_chuong_camera_3d.py`). Tiền tố `c3`/`C3`.

## `camera-fight-api` · API camera + đánh nhau 3D: xem `camera3d`

Xem `camera3d`.
