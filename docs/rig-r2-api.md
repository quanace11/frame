# API liên kết khớp cho AI (R2)

`window.FrameStudioRig` cho công cụ tự động hoặc AI bên ngoài đọc và ghi: khớp tương ứng giữa các góc của một nhân vật, tư thế nghỉ, điểm neo.
Code: `src/js/puppet/rig-joints-api.js`. Test: `tests/test_rig_r2_api.py` (test này chạy luôn đoạn mã ở "Ví dụ đầy đủ").
Đổi góc theo frame, tạo và gỡ góc vẫn là việc của `window.FrameStudioViews` ([rig-r1-api.md](rig-r1-api.md)).

## Quy tắc chung

- **ID ổn định.** `groupId` = nhân vật logic (cùng id với `FrameStudioViews`), `angle` = số góc, `jointId` / `anchorId` = id trong `getSchema()`, `partId` = mảnh, `frameId` = frame. Không gọi bằng tên hiển thị hay số thứ tự.
- **Kết quả** luôn là bản sao mới: `{ok: true, …}` hoặc `{ok: false, error: {code, message}}`. API không ném lỗi.
- **Hàm đọc** chạy ngay và không đổi gì trong dự án. **Hàm ghi** trả Promise, xếp hàng chung với `FrameStudioViews`, mỗi lệnh = 1 bước hoàn tác. Đầu vào được kiểm tra hết trước khi ghi: sai một chỗ thì không ghi chỗ nào. Ghi lại y hệt thì `changed: false` và không thêm bước hoàn tác.
- Chỉ nhận dữ liệu JSON. Chuỗi không bao giờ được chạy như mã.
- Khi người dùng đang vẽ, kéo hoặc mở bất kỳ hộp thoại nào, lệnh ghi trả `BUSY` để hai bên không ghi đè nhau.

## Quy ước

| Thứ | Quy ước |
|---|---|
| Góc | `0, 45, 90, 135, 180, 225, 270, 315`. 0° = mặt nhìn về phía người xem, góc tăng khi nhân vật quay mặt sang **phải màn hình** |
| L / R | trái / phải **của chính nhân vật**, không theo màn hình. Ở 0° tay phải (R) nằm bên trái màn hình, ở 180° nằm bên phải, ở 90° là tay gần người xem |
| `local` (x, y của liên kết) | pixel trong hệ **hình gốc** của góc đó, cùng hệ với `pivot` / `tip` của mảnh; y xuống dưới |
| `world` | pixel trên khung hình ở frame được hỏi, đã tính dời, xoay, lật, cỡ, đường đi, gắn theo, sân khấu; **chưa có camera** |
| Tư thế nghỉ | hệ nhân vật: gốc ở khớp của mảnh gốc, chưa tính dời, xoay, cỡ, lật của cả nhân vật |
| `length2D` | chiều dài trên hình của **riêng góc đó**. Không phải chiều dài thật 3D, không đem so giữa hai góc như một tỉ lệ thật |

Kiểu liên kết (`type`):

| type | Nghĩa | Cần |
|---|---|---|
| `pivot` | khớp xoay của mảnh | `partId` |
| `tip` | đầu mút của mảnh | `partId` |
| `point` | điểm tự đặt trên mảnh | `partId`, `x`, `y` |
| `virtual` | khớp ảo (vd. ngực trên mảnh Thân) | `partId`, `x`, `y` |
| `hidden` | có, nhưng góc này bị che | không cần gì; có thể thêm `partId`, `x`, `y` làm vị trí **ước lượng** |
| `none` | nhân vật này không có khớp đó | không gì cả |

Không có mục nào = chưa thiết lập (`status: 'unset'`). Điểm neo chỉ dùng `pivot`, `tip`, `point`.
`status` của một khớp: `ok`, `confirm` (cần người xác nhận), `error`, `hidden`, `none`, `unset`.

## Hàm đọc

| Hàm | Trả về |
|---|---|
| `help()` | danh sách hàm, quy ước, mã lỗi |
| `getSchema()` | danh mục khớp (có khớp cha), xương, điểm neo, kiểu liên kết |
| `listGroups()` | `groups`: mỗi nhân vật và các góc, số khớp, có tư thế nghỉ chưa, số lỗi / cảnh báo |
| `getMapping(groupId, angle)` | `mapping` (đưa lại cho `applyMapping` được), kèm `joints` / `bones` có trạng thái từng mục |
| `getJoint(groupId, angle, jointId)` | một khớp, hoặc một xương nếu `jointId` là id xương (`upperArmR`, `shinL`…) |
| `getJointWorld(groupId, angle, jointId, frameId?)` | `world`, `local`, `visible`, `matchesAngle` (frame đó có đang hiện đúng góc này không), `estimated` (khớp bị che). Không có `frameId` = frame đang xem |
| `getAnchors(groupId, angle)` | mọi điểm neo có sẵn và tự thêm |
| `getAnchorWorld(groupId, angle, anchorId, frameId?)` | như `getJointWorld` |
| `previewAutoMap(groupId, angle, {side?})` | đề xuất tự nhận diện: mỗi khớp có `binding`, `method`, `confidence`, `candidates`, `action`; `mapping` để áp dụng. Không ghi gì |
| `getRestPose(groupId, angle)` | tư thế nghỉ, kèm `stale` và lý do nếu bộ xương đã đổi |
| `validate(groupId, angle?, mapping?)` | `valid`, `issues`. Không có `angle` = mọi góc; có `mapping` = thử trước như `applyMapping` mà không ghi |
| `compareViews(groupId, angleA, angleB)` | từng khớp ở hai góc, khớp nào so được, khớp nào chỉ một góc có |
| `getDebug(groupId, angle, frameId?)` | `parts` xếp từ lớp sau ra trước: `order`, `partId`, `side` (`L` / `R` giải phẫu, `both` = gắn nhầm cả hai bên), `depth` (`near` / `far` / `null` ở góc trước, sau), `sideMismatch` (vd. đùi phải mang ống chân trái), `pivot`, `jointIds`; `swapped` = góc lật có đổi tên bên; `feet` = `{lead, support}` ở đoạn 🦶, không có thì `null`. Không có `frameId` = frame đang xem, `null` = hình gốc |
| `exportDescriptor(groupId)` | cả nhân vật dạng JSON cho AI: mảnh, khớp, xương, điểm neo, tư thế nghỉ, lỗi. Không chứa ảnh |

## Hàm ghi

| Hàm | Ghi chú |
|---|---|
| `applyMapping(groupId, angle, mapping)` | `mapping = {joints, bones, anchors, side, mirrorSwap, replace}`, trường nào không có thì giữ nguyên. `{elbowR: null}` = bỏ khớp đó. `replace: true` = bỏ mọi mục không có trong mapping. Mục `source: 'auto'` không bao giờ ghi đè mục người dùng đã đặt tay; các mục bị bỏ qua nằm trong `kept` |
| `setJoint(groupId, angle, jointId, binding)` | đặt một khớp, coi như người dùng đã xác nhận |
| `removeJoint(groupId, angle, jointId)` | về "chưa thiết lập" |
| `setAnchor(groupId, angle, anchorId, binding)` | điểm neo có sẵn, hoặc id tự đặt (`talisman1`) kèm `name` |
| `removeAnchor(groupId, angle, anchorId)` | |
| `captureRestPose(groupId, angle, frameId)` | lấy dáng ở frame đó làm tư thế nghỉ; `null` = hình gốc lúc mọi mảnh chưa xoay |
| `applyRestPose(groupId, angle, frameId, scope)` | đưa nhân vật về tư thế nghỉ. `'frame'` = chỉ frame đó, `'from'` = từ đó về sau ở các frame góc này đang hiện. Giữ chỗ đứng, cỡ, lật, biểu cảm |

`side`: cách hiểu nhãn trái / phải trên mảnh, `'same'` = đúng bên giải phẫu, `'swap'` = ngược bên, `null` = để app tự xét. `p.role` của mảnh không bao giờ bị sửa.

**Góc lật ngang** (`mirrored: true`) đọc được nhưng không ghi được (`VIEW_MIRRORED`): sửa ở góc gốc. Mặc định tên khớp giữ nguyên khi lật; đặt `mirrorSwap: true` ở góc gốc thì khi đọc góc lật, tên bên trái và phải đổi cho nhau. Dữ liệu gốc không đổi.

## Mã lỗi

`INVALID_ARGUMENT`, `INVALID_ANGLE`, `INVALID_TYPE`, `INVALID_COORDINATE`, `INVALID_ANCHOR_ID`, `GROUP_NOT_FOUND`, `VIEW_MISSING`, `VIEW_MIRRORED`, `VIEW_NOT_VISIBLE`, `FRAME_NOT_FOUND`, `UNKNOWN_JOINT`, `JOINT_NOT_MAPPED`, `ANCHOR_NOT_FOUND`, `NO_POSITION`, `PART_NOT_FOUND`, `PART_OTHER_VIEW`, `PART_OTHER_CHARACTER`, `REST_MISSING`, `BUSY`, `INTERNAL`.

Mã trong `issues` (kiểm tra bộ xương) có `level`: `error`, `warn`, `info`:

| Mức | Mã |
|---|---|
| error | `PART_NOT_FOUND`, `PART_OTHER_VIEW`, `PART_OTHER_CHARACTER`, `ANCHOR_NO_PART`, `BAD_TYPE`, `BAD_COORD`, `PART_CYCLE`, `REQUIRED_MISSING`, `UNKNOWN_JOINT`, `UNKNOWN_BONE` |
| warn | `NEEDS_CONFIRM`, `ROLE_NAME_CONFLICT`, `BAD_HIERARCHY`, `SIDE_SWAPPED`, `SAME_POINT`, `ZERO_BONE`, `POINT_FAR`, `ANGLE_CHANGED`, `REST_STALE` |
| info | `NOT_MAPPED` |

## Ví dụ đầy đủ

Dự án có một nhân vật đã có góc 0° và 90° (tạo bằng 🔄 Góc nhân vật hoặc `FrameStudioViews.createGroup`).

```js
const rig = FrameStudioRig, group = rig.listGroups().groups.find(g => g.views.length > 1);

// 1. tự nhận diện hai góc, xem trước rồi mới ghi
const applied = [];
for (const { angle } of group.views) {
  const preview = rig.previewAutoMap(group.groupId, angle);
  const unsure = preview.joints.filter(j => j.binding && j.confidence < 0.7).map(j => j.jointId);
  const result = await rig.applyMapping(group.groupId, angle, preview.mapping);
  applied.push({ angle, unsure, errors: result.errors });
}

// 2. xác nhận một khớp app chưa chắc: dùng đúng liên kết đang có
const elbow = rig.getJoint(group.groupId, 90, 'elbowR').binding;
await rig.setJoint(group.groupId, 90, 'elbowR', { type: elbow.type, partId: elbow.partId });

// 3. điểm phóng chưởng: cách cổ tay phải 30 px về bên phải hình
const wrist = rig.getJoint(group.groupId, 0, 'wristR').local;
await rig.setAnchor(group.groupId, 0, 'energyBlast', { type: 'point', partId: wrist.partId, x: wrist.x + 30, y: wrist.y, name: 'Điểm phóng chưởng' });

// 4. tư thế nghỉ lấy từ hình gốc, rồi hỏi vị trí thật trên khung hình
await rig.captureRestPose(group.groupId, 0, null);
const blast = rig.getAnchorWorld(group.groupId, 0, 'energyBlast');

return { applied, blast, check: rig.validate(group.groupId), compare: rig.compareViews(group.groupId, 0, 90), json: rig.exportDescriptor(group.groupId) };
```
