# API góc nhân vật cho AI (R1, bước 5)

`window.FrameStudioViews` cho công cụ tự động hoặc AI bên ngoài đọc và điều khiển 🔄 Góc nhân vật.
Code: `src/js/puppet/char-views-api.js`. Test: `tests/test_goc_api.py` (test này chạy luôn đoạn mã ở mục "Ví dụ đầy đủ").

## Quy tắc chung

- **ID ổn định.** `groupId` = nhân vật logic, `rootId` = mảnh gốc của một góc, `frameId` = frame. Đổi tên, đổi thứ tự layer hay frame thì ID không đổi. Không gọi bằng tên hay số thứ tự.
- **Góc** là số `0, 45, 90, 135, 180, 225, 270, 315`. 0° = mặt nhìn về phía người xem. Góc tăng khi nhân vật quay mặt sang **phải màn hình**: 90° nhìn sang phải, 180° quay lưng, 270° nhìn sang trái.
- **Kết quả** là object JSON mới: `{ok: true, …}` hoặc `{ok: false, error: {code, message}}`. API không ném lỗi. Riêng `list()` và `candidates()` trả mảng.
- **Lệnh ghi** trả Promise, chạy lần lượt, mỗi lệnh = 1 bước hoàn tác. Lệnh bị từ chối thì dự án không đổi.
- **Chỉ nhận dữ liệu.** Không chạy chuỗi mã. Object lệnh có trường lạ hoặc chứa hàm thì bị từ chối.

## Đọc

| Hàm | Trả về |
|---|---|
| `help()` | Quy ước góc, danh sách lệnh, trường bắt buộc, mã lỗi. AI nên gọi đầu tiên. |
| `list()` / `get(groupId)` | Tên, 8 góc (`independent` / `mirrored` / `missing`), góc có / thiếu / lật, cảnh báo |
| `candidates()` | Nhân vật ghép chưa thuộc nhóm nào: `{rootId, name, parts, visibleFrames}` |
| `frames(groupId?)` | ID từng frame, thời lượng, góc đang hiện của mỗi nhân vật |
| `current(groupId, frameId)` | Góc đang hiện ở 1 frame |
| `skeleton(groupId, angle)` | Từng mảnh: `id, parentId, role, pivot, tip, length, limits, z, image, alternates` (có 🦴 Xương mềm thì thêm `softBones`) |
| `bodyMap(groupId)` | Bộ phận nào có ở góc nào, `missing` = còn thiếu (`goc-quay-nguoi.md`) |
| `turns(groupId, around?)` | Các lần đổi góc và từng hình quanh đó: góc, tay cầm đồ (`L` / `R` của nhân vật), cảnh báo |
| `check(groupId)` | Góc thiếu, góc lật được, `warnings` (vai trò thiếu, 2 góc chồng nhau…), `rigIssues` (🩺 lỗi xương từng góc) |
| `viewImage(groupId, angle, {size, bones})` | Ảnh PNG của 1 góc lúc nghỉ, `bones: true` = vẽ thêm xương |

Góc lật ngang (`mirrored`) vẫn nằm trong `missingAngles`, vì nó chưa có hình và xương riêng. Toạ độ trong `skeleton()` của góc lật là toạ độ của hình gốc chưa lật.

## Thử trước, dự án không đổi

- `plan({command, …})`: kiểm tra một lệnh bất kỳ và cho biết nó sẽ đổi gì (`affectedFrameIds`, `before` / `after`…).
- `preview(groupId, angle, frameId, scope, pose)`: như `plan` cho lệnh đổi góc.
- `previewImage(groupId, angle, frameId, {width, pose})`: ảnh PNG thật của frame sau khi đổi góc, ở `image.dataUrl`. Ảnh chưa có camera, chữ và chuyển cảnh.

## Ghi

Dùng `apply({command, …})` hoặc tên ngắn tương ứng.

| `command` | Trường | Tên ngắn |
|---|---|---|
| `switch` | `groupId, angle, frameId, scope?, pose?` | `switchAt(groupId, angle, frameId, scope, pose)` |
| `show` | `groupId, angle, frameId, scope?` | `show(groupId, angle, frameId, scope)` |
| `create` | `name, views: [{angle, rootId}], mirror?` | `createGroup(name, views, mirror)`, `create(name, angle, rootId)` |
| `link` | `groupId, angle, rootId` | `link(…)` |
| `replace` | `groupId, angle, rootId` | `replace(…)` |
| `unlink` | `groupId, angle` | `unlink(…)` |
| `rename` | `groupId, name` | `rename(…)` |
| `mirror` | `groupId, enabled` | `setMirroring(groupId, enabled)` |

- `scope`: `'frame'` (mặc định) = chỉ frame đó. `'from'` = từ frame đó tới lần đổi góc sau, nên các lần đổi góc đã đặt trước được giữ.
- `pose`: `'auto'` (mặc định) = góc mới đã có dáng riêng ở frame đó thì giữ dáng đó. `'match'` = luôn dựng theo dáng đang thấy.
- `show`: đổi góc cần nhân vật đang hiện. Gặp `NO_VISIBLE_VIEW` thì gọi `show` trước (chỉ góc có hình riêng). Các góc khác vẫn ẩn.
- `unlink` và `replace` không xoá layer cũ. Gỡ góc cuối cùng thì nhân vật logic hết.
- Nhân vật mới tắt lật ngang; muốn dùng thì gọi `setMirroring(groupId, true)`.

## Ví dụ đầy đủ

```js
const V = window.FrameStudioViews;
// 1. lấy 2 nhân vật ghép còn trống, tạo nhân vật logic
const [front, side] = V.candidates();
const made = await V.createGroup('Đệ tử', [{ angle: 0, rootId: front.rootId }]);
if (!made.ok) return made.error;
const id = made.groupId;
await V.link(id, 90, side.rootId);
// 2. còn thiếu góc nào, bộ xương góc 90° ra sao
const missing = V.check(id).missingAngles;
const bones = V.skeleton(id, 90).parts;
// 3. xem trước rồi mới đổi góc từ frame 2 về sau
const frameId = V.frames(id).frames[1].id;
const cmd = { command: 'switch', groupId: id, angle: 90, frameId, scope: 'from' };
const plan = V.plan(cmd);
const shot = await V.previewImage(id, 90, frameId, { width: 480 });
const done = plan.ok ? await V.apply(cmd) : plan;
return { missing, bones, plan, shot, done, now: V.current(id, frameId) };
```

## Mã lỗi

`INVALID_ARGUMENT`, `INVALID_COMMAND`, `INVALID_ANGLE`, `INVALID_SCOPE`, `INVALID_POSE`, `INVALID_NAME`, `INVALID_BOOLEAN`, `GROUP_NOT_FOUND`, `FRAME_NOT_FOUND`, `ROOT_NOT_FOUND`, `VIEW_MISSING`, `NO_VISIBLE_VIEW`, `ALREADY_VISIBLE`, `ANGLE_OCCUPIED`, `ROOT_ALREADY_ASSIGNED`, `ROOT_LINKED`, `BUSY`, `SWITCH_FAILED`, `INTERNAL`. Lời giải thích từng mã: `help().errors`.

## Hạn chế

- API chạy trong trang Frame đang mở. Công cụ ngoài phải điều khiển trình duyệt (Playwright, Console). Frame không mở cổng mạng.
- API chưa thêm nhân vật từ 🧍 Kho hoặc file; hãy thêm vào dự án trước rồi lấy `rootId` từ `candidates()`.
- API R1 chỉ đọc bộ xương, chưa sửa khớp hay dáng. Chưa có xương 3D và nội suy giữa các góc.
