# 🦶 Võ thuật có trọng lượng (R4 thế chân + R5 phát lực + phản ứng va chạm tối thiểu của R8)

Mở: Menu → Nhân vật → **Võ thuật có trọng lượng**, hoặc 🔎 gõ "võ thuật". AI ngoài gọi `FrameStudioFight3D.createFight({motion: 'grounded', …})`.

## Nền và phần kế thừa
- Commit nền: `cc6dda7` (main, sau PR 359).
- Dùng lại: xương R3 (`rig3d.js`), dựng xuống hình (`rig3d-apply.js`), khớp R2, hiệu chuẩn R2.5, 🏟 sân khấu, 🎥 Camera 3D, API `FrameStudioFight3D`.
- Đường cũ (`motion: 'classic'` hoặc không ghi `motion`) giữ nguyên: `f3Plan`, `f3Apply`, bảng 🥋 Đánh nhau 3D.

## Vì sao trước đây hai bàn chân bị chụm
Đo hông, gối, cổ chân, đế và điểm chạm ở từng lớp, trên cùng thế thủ của bản cũ:

| Lớp | Kết quả |
|---|---|
| Trong không gian (trước chiếu) | 2 đế cách nhau 0,366 chiều cao: **không** chụm |
| Sau chiếu, máy ở 135° / 0° | còn 0,145 / 0,135 chiều cao: che nhau do góc nhìn |
| Người quay trái | chỉ 0,257: thế thủ không đối xứng khi lật |
| Vẽ mảnh lên khung | đế lệch khỏi điểm neo, tay lệch điểm chạm khoảng 13 px, vì chỉ căn theo hông |
| Chuyển động | không có chuyển trọng lượng, chân trụ và thân không liên quan |

Nên phải sửa cả hai: thế chân khai báo rõ trong không gian, và khoá đế **trên hình** sau khi chiếu.

## Cách làm
| File | Việc |
|---|---|
| `fight-ground.js` | `fgPlan`: tính 1 dòng thời gian, chưa đụng dự án. Thế đứng, bước, trọng tâm, chuỗi phát lực, sự kiện chạm |
| `fight-ground-rig.js` | `fgPlant`: đặt đế, gối, hông, tay lên hình; `fgSettle`: tay đánh theo đúng chỗ chạm đã vẽ; `fgMeasure`: đo |
| `fight-ground-ui.js` | bảng `fgDialog` |
| `fight-ground-api.js` | phần `motion: 'grounded'` của `FrameStudioFight3D` |

- **R4.** Thế: thủ so le, mã bộ, cung bộ, hư bộ, tụ lực, trên không, tiếp đất. Mỗi thế có dài, rộng, hạ hông, tỉ lệ trọng lượng, hướng mũi 2 bàn chân (đơn vị = chiều cao nhân vật), lưu riêng cho từng nhân vật. Chân có 4 kiểu: `lock` khoá, `step` nhấc theo cung, `pivot` xoay trên mũi, `slide` cố ý trượt. Với không tới thì **hạ hông hoặc thêm bước**, không kéo dài xương, không dời riêng chiếc giày.
- **Chân dẫn (R11).** `lead: 'auto'` (mặc định, cả 🦶 và 🕊): nhìn từ máy, quay phải (90°) thì chân phải trước, quay trái (270°) thì chân trái trước, nên chân dẫn luôn là chân gần máy. Tính theo góc máy ở frame xuất phát. Đánh tiếp ngay sau một đoạn thì giữ chân đang dẫn. Đã dời nhân vật rồi dựng đoạn mới thì chọn lại, nhưng khi mặt lệch trục máy ≤ 8° (thẳng mặt hoặc quay lưng) vẫn giữ chân cũ. `'L'` / `'R'` = tự chọn.
- **R5.** Hông, thân, vai, khuỷu, cổ tay, đầu có đường chuyển động riêng. Chưởng 45 hình ở 30 fps: hạ tấn 0–7, thu tay 8–17, chuyển hông 18–22, vai rồi khuỷu 23–25, chạm 25, giữ 26–27, thu thế 33–44. Đổi fps thì giữ nguyên thời gian.
- **R8 tối thiểu.** 1 sự kiện chạm chung cho cả hai. Đỡ: khuỷu nhún, hông lùi, chân sau chống. Né hoặc hụt: không có phản ứng. Bắn từ xa: phản ứng khi khí tới nơi.
- **Trước / sau.** Người đang ra đòn vẽ trước (`q.pf`); tay ở vai gần máy không chui ra sau thân mình (`q.nb`). Hai chân: chân gần máy hơn (trung bình độ sâu hông, gối, cổ chân) luôn vẽ trên cả chân kia (`q.lf` = 1 / −1), nên hai chân đi ngang qua nhau không đổi lớp.

### Đòn vũ khí trong Camera 3D
- Ba đòn `thrust` (đâm), `slash` (chém) và `sweep` (quét gậy) dùng đạo cụ đang được cầm ở tay tại frame bắt đầu. Không cầm gì thì API trả `WEAPON_REQUIRED`, bảng khoá nút Dựng; không chèn frame.
- Mỗi hình của người đang cầm có `key.wp = {id, dir: [X, Z, H], len}` = vũ khí chĩa hướng nào trong không gian, dài bao nhiêu từ chỗ nắm tới mũi (phần chiều cao). `FG_ATK[đòn].dirs` = hướng lúc lấy đà / chạm / theo đà, `c` = chỗ chạm trên vũ khí (`t.wc`, 1 = mũi). Bàn tay đứng lùi lại đúng đoạn đó nên chỗ chạm của vũ khí rơi vào điểm chạm.
- `fgAimWeapon` (cuối `fgPlant`) chiếu hướng đó qua góc máy của frame rồi ghi `f.pp[đạo cụ].tgh` (🥢 người cầm theo frame): nắm ở bàn tay vẽ của góc hình đang hiện, chỉ ngắn lại khi chĩa về phía / ra xa máy, không kéo dài (lệch tối đa vài % vì nắm trong lòng bàn tay, `FG_GRIP`). Đổi góc máy là tính lại. Đã buông hoặc đưa người khác ở frame nào thì frame đó để nguyên.
- `tgh.z` = 1 / −1: vẽ ngay trước / ngay sau người cầm (`fgWpOrder`), nên nhìn từ sau lưng thì vũ khí nằm sau người, và người đứng gần che được vũ khí của người đứng xa.
- Người đỡ (`block`) đang cầm vũ khí thì dựng nó lên trước mặt để đỡ, tay nắm ngay dưới chỗ chạm. Sự kiện ghi `partId` và `targetPartId` để nhận biết hai đạo cụ.
- `measure().contact` đo điểm trên HÌNH VẼ của vũ khí, không đo bàn tay.
- Chưa có: cầm gậy bằng 2 tay, vũ khí bật khỏi tay.

## API chạy được ngay
```js
const [a, b] = FrameStudioFight3D.listFighters().fighters.map(f => f.groupId);
const o = { motion: 'grounded', fighterA: a, fighterB: b, fps: 30, beats: [
  { by: 'a', attack: 'palm', reaction: 'block' },
  { by: 'b', attack: 'finger', reaction: 'dodge' } ] };
FrameStudioFight3D.preview(o);                       // không đổi dự án
const r = await FrameStudioFight3D.createFight(o);   // 1 bước hoàn tác
FrameStudioFight3D.measure();                        // px: soleLock, soleEdge, contact
```
Lượt cho cả hai: `{ by: 'both', attack: 'charge' }`, `{ by: 'both', attack: 'clash', holdMs: 1000, distance: 1.6 }` (trả `contactAt` lúc đẩy, `recoilAt` lúc dội). `speed` 0,25–4 cho từng lượt. Chèn vào giữa đoạn đã dựng thì báo `SEGMENT_HERE`, không ghi đè. Mọi trường: `FrameStudioFight3D.getSchema()`.

`preview` và `createFight` trả `resolvedFeet: {a, b}`, mỗi người `{leadFoot, otherFoot, endLeadFoot}` = chân dẫn và chân kia lúc vào thế, chân dẫn lúc hết đoạn (khác `leadFoot` khi có đòn `swap`). `L` / `R` là chân trái / phải theo giải phẫu của nhân vật, không phải chân gần / xa máy.

### Thế đứng riêng cho từng góc (R13)
`setStance(groupId, stance, values, view)` với `view` = 0, 45 … 315 chỉ sửa thế đó ở góc hình đó; không có `view` = phần chung cho mọi góc (như bảng 🦶). `values: null` + `view` = bỏ phần riêng, về phần chung. `getStance(groupId, view)` đọc lại, `ownViews` = các góc có phần riêng.
```js
await FrameStudioFight3D.setStance(a, 'stagger', { length: 0.42 }, 45);
```
- Góc được chọn 1 lần lúc vào thế, theo hướng mặt nhìn từ máy ở frame xuất phát, rồi giữ cho cả đoạn: đế chân khoá trong không gian nên máy bay quanh giữa đoạn không đổi thế. Dùng cho cả 🦶 và 🕊.
- Góc lấy hình lật của góc đối diện vẫn có số riêng của nó.
- Lưu ở `p.st = {v: 2, <thế>: …, views: {'45': {<thế>: chỉ số khác phần chung}}}`. Không có góc riêng thì vẫn ghi đúng dạng cũ `v: 1`.
- Bảng 🦶 chưa có chỗ sửa theo góc: thanh trượt sửa phần chung, góc có phần riêng vẫn giữ số của nó.

## Test
```bash
python3 tools/build.py --check && node tools/lint/lint.mjs
python3 tests/run_all.py test_vu_khi_3d test_vo_thuat_r4r5 test_vo_thuat_goc_may test_vo_thuat_r4r5_ui test_r13_view_stance_overrides test_r11_lead_foot_api
```

## Giới hạn
- Thân 1 mảnh: xoay thân trên hình = xoay + dời khớp vai có giới hạn. Muốn thấy vặn thân rõ cần thêm hình thân góc 3/4.
- Chưa có hình bàn tay mở / 1 ngón: app cảnh báo `NO_PALM_DRAWING`, `NO_FINGER_DRAWING` và dùng bàn tay sẵn có. Hình tay thay ở PR 2.
- Tay nhân vật đầu to rất ngắn nên lúc chạm hai người đứng sát nhau.
- Ở một số góc máy 2 bàn chân che nhau do phép chiếu. App không dời chân, chỉ báo và gợi ý góc rõ hơn.
- Dựng khoảng 40 ms mỗi frame: đoạn 6 giây mất khoảng 7 giây trên máy thử.
