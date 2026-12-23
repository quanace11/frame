# 🐉 Nội lực và máy quay (R7, R9, R10)

Menu → Nhân vật → **Nội lực và máy quay** (hoặc 🔎 gõ "rồng"). AI gọi `window.FrameStudioFightFx`.

Hiệu ứng chỉ thêm lên trên động tác, không sửa dáng, không đổi thời lượng frame. Động tác hỏng thì hiệu ứng không cứu được: tắt cả 4 công tắc rồi xem lại trước.

## Dùng trong app
1. Đứng ở frame bắt đầu vận khí, mở bảng, chọn người A và người B.
2. Tích **Song long đối chưởng**, chỉnh thời gian, màu, cường độ, cỡ, mẫu ngẫu nhiên. Khung bên trái là xem thử, phim chưa đổi.
3. **✓ Áp dụng** = 1 bước hoàn tác. Đoạn đã có hiệu ứng hoặc máy quay thì bảng báo; không tích "Thay" thì mọi thứ cũ giữ nguyên.
4. Sửa từng hiệu ứng ở mục **Đang có**. Tiếng là đoạn thường ở 🎚 Âm thanh.
5. **Hiện khi xem và xuất**: Hiệu ứng, Rung, Zoom máy 2D, Tiếng động. Tắt cả 4 rồi xuất = bản sạch; bật lại rồi xuất = bản đủ, cùng một timeline.

| Loại | Là gì |
|---|---|
| `aura` | Khí chạy vòng theo cổ tay |
| `dragon` | Rồng từ sau lưng quấn ra trước bụng rồi lao tới chỗ gặp |
| `blast` | Sóng xung kích, bụi, đá, tàn lửa tắt dần |
| `beam` | Tia mảnh từ đầu ngón tay (chỉ lực) |
| `spark` | Tia lửa ở chỗ chạm |
| `dust` | Bụi lúc đáp đất hoặc trượt chân |

**Rồng, khí, đá đều vẽ bằng code và là hình tạm.** Có hình rồng thật thì thay ở `fight-vfx-paint.js` (`fvHead`, `fvBody`, `fvLeg`), dữ liệu phim không đổi.

## Máy quay
- Máy 3D toàn cảnh đứng yên cả cảnh, lùi đủ xa cho bàn chân, đầu người và đầu rồng. Vì máy đứng yên nên chân khoá không trôi theo máy.
- Đẩy vào lúc vận khí và lùi ra là keyframe camera thường, luôn về 1× trước khi rồng hiện.
- Rung tắt hẳn sau 0,5 giây.
- **Soi khung hình cả phim** chỉ ra ai bị cắt khỏi khung, ở frame nào, bao nhiêu px. Rung không tính vào phép soi.

## Chuyển động phụ
Tóc, dây, tà áo dùng 🎐 Chuyển động phụ đã có (trễ, giới hạn góc, tắt dần, chỉ mảnh được gán). Phần thêm: nhân vật nhiều góc đổi góc giữa lúc lắc thì mảnh tương ứng ở góc mới nối tiếp độ lắc (góc chỉ có 1 mảnh loại đó thì theo loại, nhiều mảnh thì theo **tên giống nhau**). Mảnh phải tách rời; tóc vẽ dính vào đầu thì không lắc được.

## API
```js
const X = FrameStudioFightFx, [a, b] = X.listCharacters().characters;
X.previewDuel({characterA: a.characterId, characterB: b.characterId, chargeMs: 1500});           // không đổi gì
await X.createDuel({characterA: a.characterId, characterB: b.characterId, chargeMs: 1500, addFrames: true});
await X.setSwitches({effects: false, shake: false, zoom: false, sounds: false});                  // bản sạch
X.checkFraming();
await X.setSecondaryMotion([{partId, kind: 'hair', level: 2, delayMs: 40, minDeg: -30, maxDeg: 30}]);
```
`help()` và `getSchema()` liệt kê đủ hàm, trường, giới hạn, mã lỗi. Mỗi lệnh ghi = 1 bước hoàn tác; gặp thứ đang có thì trả `CONFLICT`, chỉ thay khi đưa `replace: true`.
