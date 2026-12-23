# 🥋 Đánh nhau 3D

2 nhân vật nhiều góc, có 🧊 Xương 3D, đánh nhau trong không gian 🏟 sân khấu: tự bước tới, đòn chạm đúng người kia ở mọi góc 🎥 Camera 3D.

## Dùng
1. Cần 2 nhân vật có nhiều góc hình và đã 🦴 Liên kết khớp.
2. Menu → Nhân vật → **🥋 Đánh nhau 3D**.
3. Chọn mẫu (Đấm – đỡ – đá · Né rồi phản đòn · Hạ gục) hoặc tự xếp lượt: ai đánh, đòn, người kia phản ứng, nhắm vào đâu.
4. Chọn tốc độ, camera (Giữ máy · Bay quanh · Đổi góc mỗi lượt), phông, tiếng + rung + chớp.
5. Xem xương chạy thử trong bảng (kéo ngang để xoay), bấm **✓ Dựng**. Frame mới nằm ngay sau frame đang xem; 1 lần ↶ là bỏ hết.

### 👥 Đánh nhóm 3–6 người
1. Cần ít nhất 3 nhân vật nhiều góc đang hiện ở frame này. Dùng 1 nhân vật nhiều lần cũng được: thêm lại từ 🧍 Kho nhân vật.
2. Trong bảng 🥋 Đánh nhau 3D bấm **👥 Đánh nhóm**.
3. Ảnh frame ghi số trên đầu từng người; danh sách dùng đúng số đó. Tích 3–6 người.
4. Xếp các lượt nối tiếp: ai đánh, mục tiêu, đòn, phản ứng, nhắm vào đâu. Người ngoài lượt giữ dáng của mình.
5. Bảng báo trước số frame, số giây và lượt nào với chưa tới. Bấm **✓ Dựng trận nhóm**; 1 lần ↶ là bỏ hết.

| Đòn | 👊 Đấm thẳng · Đấm mạnh · 🤛 Đấm bụng · 🖐 Chưởng đôi · 🦵 Đá thẳng · 🌀 Đá vòng · 🦶 Đá thấp |
|---|---|
| Phản ứng | 💥 Trúng đòn · 🛡 Đỡ · 💨 Né (hụp, nhảy lùi hoặc nhảy lên tuỳ chỗ nhắm) · 😵 Té ngã (lượt sau tự đứng dậy) |

![Bảng đánh nhau](img/camera-3d/bang-danh-nhau-ngang.jpg)
![5 lượt, camera đổi góc mỗi lượt: trước, lúc chạm, sau](img/camera-3d/danh-nhau.jpg)

## Cách hoạt động
- Cả trận tính trong toạ độ thế giới (`f3Plan`) trước khi chiếu: tầm đánh, bước chân, IK tay chân, hông tự hạ. Bàn chân đổi chỗ thì nhấc lên, không trượt.
- Lúc chạm, keyframe có `c = {l, g, j, r}` (khớp đánh, nhóm kia, khớp bị chạm, bán kính). `f3Touch` chỉnh tay / chân trên **hình vẽ thật** để đầu đòn nằm đúng mép hình người kia. Đổi góc máy sau đó thì tính lại.
- Kết quả là keyframe 🧊 Xương 3D thường: mở bảng Xương 3D sửa từng dáng được.
- **Đổi góc mỗi lượt**: máy đứng về phía người đánh, lệch dưới 22,5° nên lưng không che chỗ chạm. Lượt té ngã: máy gần tới lúc trúng đòn, lùi ra, rồi tiến lại trong lúc người đó đứng dậy. Có 🔄 Bay quanh ngay trước trận thì vòng bay được giữ nguyên.
- Bóng dưới sân khấu nằm về phía chân đang đứng, kể cả khi đá.
- Gối luôn gập về phía trước người, mũi chân không quay ra sau. Mỗi bước dồn dài nhất 0,18 chiều cao; né đòn vào thân thì nhảy lùi cả 2 chân, nên không bị xoạc chân.
- Tiếng đi qua 🔊 Kho tiếng nếu dự án có, không thì dùng tiếng có sẵn.

## API `window.FrameStudioFight3D`
```js
const { fighters } = FrameStudioFight3D.listFighters();
await FrameStudioFight3D.createFight({
  fighterA: fighters[0].groupId, fighterB: fighters[1].groupId,
  beats: [{ by: 'a', attack: 'cross', reaction: 'dodge' }, { by: 'b', attack: 'body', reaction: 'fall' }],
  camera: 'cuts', backdrop: 'arena', speed: 'normal', effects: true,
});

// Đánh nhóm 3–6 người: mỗi lượt chỉ rõ người đánh và mục tiêu bằng groupId.
await FrameStudioFight3D.createGroupFight({
  fighters: fighters.slice(0, 3).map(f => f.groupId),
  beats: [
    { by: fighters[0].groupId, target: fighters[1].groupId, attack: 'cross', reaction: 'block' },
    { by: fighters[2].groupId, target: fighters[0].groupId, attack: 'round', reaction: 'dodge' },
  ],
  camera: 'cuts', speed: 'normal', effects: true,
});
```
`previewGroupFight(fight)` nhận cùng tham số, trả số frame, frame chạm và lượt nào với tới mà không đổi gì. Trong đánh nhóm:
- Người đứng ngoài giữ dáng cuối của mình nhưng vẫn đổi góc hình theo 🎥 Camera 3D. Người bị ngã nằm yên tới lượt có mình mới đứng dậy.
- Chỗ ra đòn vướng người thứ ba thì người đánh đi vòng sang bên, nên lượt đó dài hơn.
- `cuts` chọn phía quay ít bị người đứng ngoài che nhất; `orbit` là một vòng cung liền qua mọi lượt, vừa khung cả nhóm.

`createGroupFight` trả thêm `timeline`: `timeline[n]` ứng với `previewGroupFight().beats[n]`, để AI đặt lời, tiếng, hiệu ứng đúng frame.
- `from` / `contactAt` / `to` = id frame bắt đầu ra đòn / chạm / hết đòn (xem trước trả số thứ tự: số k = `addedFrameIds[k - 1]`). `frameIds`, `frameCount` = mọi frame của lượt, kể cả lúc đi tới.
- `reached` = với tới theo tính toán, giống xem trước; né thì luôn `true`.
- `error`, `touched` = đo trên hình đã vẽ. `touched: true` khi đầu đòn cách mép hình ≤ 5 px (quy về khung 720p). Né hoặc không đo được thì cả hai là `null`; `false` = nên đổi đòn, chỗ nhắm hoặc góc máy.

`template` (`duel`, `counter`, `finish`) thay cho `beats`. `preview(fight)` trả số frame, frame chạm và khoảng cách mà không đổi gì. `createFight` trả `contacts[].error` = đầu đòn cách mép hình bao xa theo chiều cao nhân vật. Mã đòn: `getSchema()`.

## API `window.FrameStudioFightDirector` (1 cửa cho AI)
Không cần nhớ API nào làm kiểu nào: gửi 1 `input`, app tự chọn đường. Tham số bên trong giữ nguyên như API gốc của từng đường.

| `input` có | Đường (`route`) | `plan` gọi | `render` gọi |
|---|---|---|---|
| `fighterA`, `fighterB` (không `motion`, hoặc `classic`) | `classic` | `FrameStudioFight3D.preview` | `createFight` |
| … + `motion: 'grounded'` | `grounded` | `FrameStudioFight3D.preview` | `createFight` |
| … + `motion: 'air'` | `air` | `FrameStudioAirFight.preview` | `create` |
| `fighters` (3–6 `groupId`) | `group` | `FrameStudioFight3D.previewGroupFight` | `createGroupFight` |

```js
const [a, b] = FrameStudioFight3D.listFighters().fighters.map(f => f.groupId);
const input = { motion: 'air', fighterA: a, fighterB: b, finish: 'kick' };
const p = FrameStudioFightDirector.plan(input);              // không đổi dự án
if (p.ok) await FrameStudioFightDirector.render(input);      // 1 bước hoàn tác
```
Kết quả là của API gốc, thêm `route`. Lỗi: `{ok: false, error: {code, message}}`. Đánh nhóm chưa có `grounded` / `air`. `getSchema()` trả mọi đường và mã lựa chọn.

Đây là phần đầu của R17: chưa có `createScene`, chuỗi nhiều đoạn, tự chọn góc / thân pháp, kiểm tra lỗi chung, sửa đoạn, lưu và xuất video qua API.

## Giới hạn
- `createGroupFight` hỗ trợ 3–6 người theo lượt nối tiếp; chưa có hai đòn 3D đồng thời trong cùng một lượt. Bảng 👥 Đánh nhóm báo trước số frame nhưng chưa xem thử bằng xương như bảng 2 người. Người bị đẩy lùi có thể chạm vào người đứng sau.
- Vũ khí 3D (`thrust`, `slash`, `sweep`, đỡ bằng đạo cụ) chỉ có ở `motion: 'grounded'` (🦶, `docs/vo-thuat-r4-r5.md`); `classic` và trận nhóm chưa có.
- Mỗi lượt là đòn dựng sẵn; chưa có động tác tự quay hay nhập từ ngoài.
- Tay hoặc chân vẽ quá ngắn thì app cho chồm người thêm tối đa 20°, xa hơn nữa thì đòn có thể hụt nhẹ (`error` ghi rõ).
- Thân 2D không tự vặn, nên cú vặn hông thấy qua tay chân là chính.

## Kiểm thử
`tests/test_dao_dien_danh_nhau.py` (1 cửa cho AI), `tests/test_camera_danh_nhau_3d.py`, `tests/test_camera_danh_nhau_3d_ui.py`, `tests/test_danh_nhau_3d_dung_phim.py` (góc máy, sàn, bóng), `tests/test_chan_danh_nhau_3d.py` (gối, mũi chân, bước).
