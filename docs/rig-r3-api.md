# `window.FrameStudio3D`

API xương 3D cho AI và công cụ ngoài. Chỉ nhận dữ liệu JSON, không chạy mã. Kết quả luôn là bản sao `{ok: true, …}` hoặc `{ok: false, error: {code, message}}`.
`groupId` và `frameId` giống `FrameStudioViews` / `FrameStudioRig`.

## Hàm
| Hàm | Ghi? | Trả về |
|---|---|---|
| `help()` / `getSchema()` | | danh sách hàm, mã lỗi / 27 góc khớp kèm giới hạn, dáng mẫu, tên xương |
| `listCharacters()` | | nhân vật, góc hình đang có, frame có keyframe 3D, cảnh báo |
| `getSkeleton(groupId)` | | `lengths`, `sources` (`measured` / `manual` / `default`) |
| `getPose(groupId, frameId?)` | | `source`: `key` / `between` / `none`, `key`, `view` |
| `preview(groupId, frameId, key)` | | vị trí 3D, vị trí chiếu và khớp thật trên hình; không đổi dự án |
| `previewImage(groupId, frameId, key, {width}?)` | | Promise, `dataUrl` PNG; không đổi dự án |
| `solveIK(groupId, {pose, limb, target, pole?})` | | `pose` mới, `reached`, `error` |
| `validate(groupId)` | | `valid`, `issues` |
| `setSkeleton(groupId, {xương: dài} \| null)` | ✓ | thay mọi độ dài đặt tay; `null` = đo lại từ hình |
| `setKeys(groupId, [key…], {overwriteManual}?)` | ✓ | `frames` đã dựng, `keptFrameIds` (sửa tay, được giữ) |
| `removeKeys(groupId, [frameId…])` | ✓ | |
| `spin(groupId, frameId, {degrees, frames, pose?})` | ✓ | thêm frame sau `frameId` |
| `walk(groupId, frameId, {steps, framesPerStep, run, yaw})` | ✓ | thêm frame sau `frameId` |

Hàm ghi trả Promise, chạy lần lượt, kiểm tra hết đầu vào rồi mới ghi, mỗi lệnh = 1 bước hoàn tác.

## Keyframe
```js
{ frameId, yaw: 45, x, y, height: 0, size, pose: { armFwdR: 90, elbowR: 10 }, ease: 'inout', end: false }
```
- Trường thiếu: lấy từ dáng 3D đang có ở frame, chưa có thì từ chỗ nhân vật đang đứng. `pose` có mặt thì thay cả dáng; góc không ghi = 0.
- `yaw` vượt 360 được để quay nhiều vòng. `height` 1 = cao bằng nhân vật. `ease`: `hold`, `linear`, `in`, `out`, `inout`.
- `end: true`: sau keyframe này không tự chuyển sang keyframe tiếp theo.
- Toạ độ `target` / `position`: `right`, `up`, `forward` của nhân vật, gốc giữa hông, đơn vị = chiều cao nhân vật.

## Ví dụ
```js
const id = FrameStudio3D.listCharacters().characters[0].groupId, [a, b] = S.frames.map(f => f.id);
const hand = FrameStudio3D.solveIK(id, { limb: 'wristR', target: { right: 0.05, up: 0.25, forward: 0.25 } });
await FrameStudio3D.setKeys(id, [{ frameId: a, yaw: 0, pose: {} }, { frameId: b, yaw: 90, pose: hand.pose, end: true }]);
await FrameStudio3D.walk(id, b, { steps: 6, framesPerStep: 6 });
```

## Mã lỗi
`INVALID_ARGUMENT` `GROUP_NOT_FOUND` `FRAME_NOT_FOUND` `NO_VIEW` `NOT_VISIBLE` `UNKNOWN_DOF` `OUT_OF_RANGE` `UNKNOWN_BONE` `KEY_NOT_FOUND` `MAPPING_ERROR` `BUSY` `INTERNAL`
