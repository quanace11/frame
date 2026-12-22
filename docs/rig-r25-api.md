# API hiệu chuẩn nhân vật đa góc cho AI (R2.5)

`window.FrameStudioCalib` cho công cụ tự động hoặc AI bên ngoài đọc, xem trước và ghi hiệu chuẩn: các góc của một nhân vật cao bằng nhau, đứng cùng mặt đất, cùng tâm, cầm đồ đúng hướng.
Code: `src/js/puppet/rig-calib-api.js`. Test: `tests/test_rig_r25_api.py` (chạy luôn đoạn mã ở "Ví dụ đầy đủ"), `tests/test_rig_r25_store.py`.
Tạo và gỡ góc là việc của `FrameStudioViews` ([rig-r1-api.md](rig-r1-api.md)); khớp, điểm neo và tư thế nghỉ là việc của `FrameStudioRig` ([rig-r2-api.md](rig-r2-api.md)). API này đọc lại dữ liệu của hai API đó, không lưu bản thứ hai.

## Quy tắc chung

- **ID ổn định.** `groupId` và `angle` giống hệt hai API trên. `partId` = mảnh, `frameId` = frame.
- **Kết quả** luôn là bản sao mới: `{ok: true, …}` hoặc `{ok: false, error: {code, message}}`. API không ném lỗi.
- **Đọc và xem trước** chạy ngay, không đổi dự án, không tạo keyframe, không thêm bước hoàn tác.
- **Ghi** trả Promise, xếp hàng chung với hai API trên. Mỗi lệnh = 1 bước hoàn tác. Cả nhóm góc được kiểm tra trước khi ghi: sai một góc thì không ghi góc nào. Ghi lại y hệt thì `changed: false`.
- **Không đụng hình.** Hiệu chuẩn chỉ thêm số cạnh hình. Ảnh, khớp, dáng, keyframe giữ nguyên. Ngoại lệ duy nhất: `fixRotations(…, 'frames')` bỏ vòng xoay thừa trong keyframe, hình vẫn y nguyên.
- Chỉ nhận dữ liệu JSON. Khi app đang bận hoặc đang mở bảng Hiệu chuẩn / Liên kết khớp / Xương 3D thì lệnh ghi trả `BUSY`.

## Ba hệ toạ độ

| Hệ | Nghĩa |
|---|---|
| `local` | `{partId, x, y}`: pixel trong hệ **hình gốc** của góc đó, cùng hệ với `FrameStudioRig`. Mọi mốc gửi vào API dùng hệ này |
| `character` | chung cho mọi góc. Gốc = tâm nhân vật **trên mặt đất**, x sang phải hình, y xuống dưới nên đỉnh đầu có y âm. Đơn vị = pixel của góc chuẩn |
| `world` | pixel trên khung hình ở một frame, **chưa có camera** |

Số đo `measured` nằm trong hệ `rest`: hình gốc sau tư thế nghỉ của góc đó. Góc xoay tính theo độ, tăng theo chiều kim đồng hồ trên màn hình. L / R là trái / phải của chính nhân vật.

Phép đổi `rest` sang `character` của một góc: `x' = scale · (x − origin.x) + offset.x`, y tương tự. Luôn tính lại từ số đã lưu, không nhân dồn, nên xoay bao nhiêu vòng cũng không lệch.

## Hàm đọc và xem trước

| Hàm | Trả về |
|---|---|
| `help()` | danh sách hàm, quy ước, mã lỗi |
| `getSchema()` | góc, tên thiết lập, trạng thái bàn chân, mốc, giới hạn số |
| `listCharacters()` | mọi nhân vật nhiều góc: các góc, số mảnh, góc nào đã hiệu chuẩn, góc chuẩn, `complete` |
| `getCalibration(groupId, angle)` | `scale`, `origin`, `offset`, mốc đặt tay, bàn chân, hướng, điểm cầm; `measured` (đo được gì, `source`: `manual`, `auto`, `estimated`), `normalized` (cùng số đó trong hệ `character`), `rotationIssues`. `mappingGuessed: true` = khớp do app tự đoán, chưa ai xác nhận |
| `previewCalibration(groupId, options?)` | đúng những số `applyCalibration` sẽ ghi: `views[].before / after / problems`, `incomplete` (góc thiếu mốc nào), `report` |
| `getNormalizedSkeleton(groupId, angle, {calibration}?)` | khớp, xương, điểm neo, phía gập khuỷu / gối, hướng bàn chân, điểm cầm trong hệ `character` |
| `convertPoint(groupId, angle, {from, to, point, partId?, frameId?, calibration?})` | đổi một điểm giữa `local` (cần `partId`), `character`, `world` (cần `frameId`) |
| `getCalibrationReport(groupId, {calibration}?)` | từng hướng Đạt / Cần kiểm tra / Thiếu dữ liệu / Lỗi, kèm số đo. Thiếu mốc thì không bao giờ "Đạt" |
| `previewTurntable(groupId, {from, direction, turns, images, …}?)` | thứ tự 8 hướng khi xoay, hướng nào là hình riêng (`own`), hình lật (`mirrored`), chưa có (`missing`). `images: true` = kèm PNG từng hướng |
| `renderViewPreview(groupId, angle, {mode, bones, anchors, width, height, calibration}?)` | PNG một góc: `image.dataUrl`. `mode: 'before'` = như lúc chưa hiệu chuẩn |

`calibration` = cùng kiểu với `options` ở dưới: thử một bộ thiết lập **chưa ghi** (`{}` = tự căn hết).

**Từ ảnh về hình.** `image.view = {scale, x, y}`: điểm ảnh `(u, v)` ứng với điểm `((u − x) / scale, (v − y) / scale)` trong hệ `character` khi `mode: 'after'`. AI nhìn ảnh, chọn điểm, đổi sang `character`, rồi dùng `convertPoint` (cùng `calibration`) để ra `local` và đặt mốc.

## Hàm ghi

| Hàm | Ghi chú |
|---|---|
| `applyCalibration(groupId, options?)` | hiệu chuẩn cả nhóm trong 1 bước. Không có `options` = tự căn mọi góc |
| `setReferenceView(groupId, angle)` | đổi góc chuẩn. Tỉ lệ giữa các góc giữ nguyên, chỉ đổi đơn vị chung |
| `setHeightReference(groupId, angle, {skullTop, ground, height})` | mốc đỉnh sọ, mốc mặt đất (`{partId, x, y}`, `null` = bỏ). `height` = chiều cao chuẩn tự đặt, chỉ ở góc chuẩn |
| `setGroundAnchor(groupId, angle, 'L' \| 'R' \| 'center', point \| null)` | L / R là điểm neo `groundL` / `groundR` của `FrameStudioRig`; `center` là mặt đất đặt tay, thắng hai chân. Góc chưa liên kết khớp thì liên kết do app đoán được lưu cùng lúc (`mappingSaved: true`) |
| `fixRotations(groupId, angle, 'rest' \| 'frames')` | 754,57° thành 34,57°, hình y nguyên. Mảnh thật sự quay vòng (đá xoay, xoay kiếm) được giữ và nằm trong `kept` |
| `resetCalibration(groupId, angle?)` | bỏ hiệu chuẩn một góc, hoặc cả nhân vật. Khớp, tư thế nghỉ, điểm neo không đổi |

Đặt mốc ở góc đã hiệu chuẩn thì app tính lại luôn; ở góc chuẩn thì mọi góc đã hiệu chuẩn tính theo (`recalculatedAngles`).

`options`:

| Trường | Nghĩa |
|---|---|
| `reference` | góc chuẩn. Thiếu = góc đang chuẩn, chưa có thì chếch trước, rồi chính diện |
| `height` | chiều cao chuẩn tự đặt, `null` = đo từ hình |
| `auto` | `true`, `false`, hoặc các bước `'height'`, `'ground'`, `'center'`. Thiếu = `true` khi không có `views`, ngược lại `false` |
| `angles` | chỉ tự căn các góc này; góc nào thiếu mốc thì báo `MISSING_MARKS` |
| `views` | `{góc: thiết lập}`: `scale`, `offset`, `skullTop`, `ground`, `feet` (`{L, R}`: `stand`, `step`, `lift`, `hidden`, `none`), `standing` (`L`, `R`, `both`), `directions` (`elbowL`, `kneeR`… = −1, 0, 1; `footL`, `footR` = độ), `grips` (`{L, R}`: `direction`, `palm`, `wrist`, `weapon`, độ), `fixRestRotation`. `null` = bỏ mục đó. `scale` và `offset` đặt tay thắng số tự căn |

**Góc lật ngang** đọc được nhưng không ghi được (`VIEW_MIRRORED`): sửa ở góc gốc.

## Lưu trữ

Hiệu chuẩn là `p.rc` trên mảnh gốc của từng góc, chỉ có số và chữ, không kèm ảnh. Nó đi theo IndexedDB, ZIP dự án, file `.fschar.png`, ZIP nhiều nhân vật, 🧍 Kho, nhân bản và hoàn tác. Dự án cũ không có `p.rc` thì mở như trước, mọi góc là chưa hiệu chuẩn.

- Bản nhân có số riêng: sửa bản này không đổi bản kia.
- Thay hoặc thêm một góc vào nhóm: góc mới giữ mốc của nó, nhưng `scale` và `origin` phải tính lại theo nhóm mới.
- Gỡ hoặc xoá góc chuẩn: một góc đã hiệu chuẩn nhận vai trò đó cùng chiều cao cũ, các góc khác không đổi cỡ.

## Mã lỗi

`INVALID_ARGUMENT`, `INVALID_ANGLE`, `INVALID_COORDINATE`, `OUT_OF_RANGE`, `GROUP_NOT_FOUND`, `VIEW_MISSING`, `VIEW_MIRRORED`, `FRAME_NOT_FOUND`, `PART_NOT_FOUND`, `NOT_CALIBRATED`, `MISSING_MARKS`, `NO_POSITION`, `BUSY`, `INTERNAL`.

## Ví dụ đầy đủ

Dự án có một nhân vật nhiều góc, trong đó có góc 45°.

```js
const cal = FrameStudioCalib, hero = cal.listCharacters().characters.find(c => c.views.length > 1), id = hero.groupId;

// 1. thử trước, không đổi gì: góc nào thiếu mốc, góc nào còn lỗi
const preview = cal.previewCalibration(id, { reference: 45 });

// 2. nhìn ảnh từng góc (bản nháp), AI chọn đỉnh sọ trên ảnh rồi đổi về hình gốc
const draft = { reference: 45 }, shot = cal.renderViewPreview(id, 45, { calibration: draft, bones: true, width: 480, height: 720 }).image;
const before = cal.getNormalizedSkeleton(id, 45, { calibration: draft }), headPart = before.joints.head.partId;
const pixel = { u: shot.view.x, v: shot.view.y - before.reference.height * shot.view.scale };   // chỗ AI bấm trên ảnh
const inCharacter = { x: (pixel.u - shot.view.x) / shot.view.scale, y: (pixel.v - shot.view.y) / shot.view.scale };
const skull = cal.convertPoint(id, 45, { from: 'character', to: 'local', partId: headPart, point: inCharacter, calibration: draft }).point;

// 3. ghi cả nhóm trong 1 bước hoàn tác: tự căn, kèm mốc vừa chọn
const applied = await cal.applyCalibration(id, { reference: 45, auto: true, views: { 45: { skullTop: { partId: headPart, ...skull } } } });

// 4. kiểm tra lại bằng số và bằng ảnh
const report = cal.getCalibrationReport(id).report, turn = cal.previewTurntable(id, { images: true, width: 240, height: 360 });
return { preview, applied, report, missing: turn.missingAngles, pictures: Object.keys(turn.images), skeleton: cal.getNormalizedSkeleton(id, 45) };
```
