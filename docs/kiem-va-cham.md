# 🗡 Kiếm và va chạm

Code: `src/js/puppet/blade-contact.js` (tính), `blade-contact-ui.js` (bảng, Thuộc tính, API). Test: `tests/test_kiem_va_cham.py`.

## Cách mở
- Menu → Nhân vật → **Kiếm và va chạm**, hoặc 🔎 gõ "kiếm va chạm".
- Chọn layer vũ khí → bảng bên → Thuộc tính: **🗡 Chuôi + mũi** và **🗡 Xoay quanh chuôi**.

## Hai mốc
- **Chuôi** = chỗ bàn tay nắm (`p.prop.g`), **mũi** = đầu lưỡi (`p.prop.t`), đều là 0..1 theo hình vũ khí. `p.prop.a` = hướng chuôi → mũi, tự tính lại.
- Chưa đặt mũi: app lấy điểm có hình xa chuôi nhất. Đạo cụ có sẵn dùng được ngay.
- Kiếm tự vẽ (layer 1 mảnh): chọn layer, mở bảng, **Đặt mốc…**
- Mọi chỗ đọc hai mốc qua `kcShaft(p)` (`g` chuôi, `b` mũi, `e` đầu kia): vệt sáng, đòn đánh, va chạm. Đừng tự tìm mũi kiếm ở chỗ khác.
- Đổi chuôi khi đang cầm: chuôi mới vào đúng chỗ tay đang nắm (ô tích trong hộp).

## Bốn loại va chạm
| Loại | Khi nào |
|---|---|
| 🛡 Đỡ `block` | hai lưỡi chạm nhau, cùng lớp sâu |
| 💥 Trúng `hit` | lưỡi chạm người kia. Vừa bị đỡ thì phải còn đi tiếp vào người sau 0,12 giây, hoặc là đòn trúng do 🥋 / 🦶 dựng |
| 💨 Hụt `miss` | vung nhanh, tới gần người kia mà không chạm gì |
| 🌫 Khác lớp sâu `pass` | cắt nhau trên hình nhưng một người ở trước, một người ở sau |

- Kiểm tra **cả quãng chuyển động giữa hai hình**: lấy tư thế giống lúc ▶ phát ở nhiều thời điểm, rồi giải đúng lúc hai đoạn thẳng gặp nhau. Hai hình đều chưa chạm vẫn bắt được.
- Lớp sâu: trên 🏟 sân khấu (cả 🎥 camera 3D) là độ xa theo hướng nhìn, đòn 🦶 tính theo hướng thật của lưỡi. Không có sân khấu: nấc 🎥 Gần–Xa của layer.
- Không xét qua chỗ cắt cảnh và chỗ nhân vật được đặt nhảy sang nơi khác. Hai lưỡi tựa vào nhau hoặc dời rất chậm không phải va chạm.
- App đoán sai thì đổi loại ngay trong danh sách, hoặc chọn **Không tính**.

## Tia lửa và tiếng kim loại
- **✨ Đặt đúng chỗ chạm**: mỗi lần đỡ thật có 1 tiếng `kxclang` đúng lúc. 🥋, 🦶, 🕊 tự làm việc này sau khi dựng trận. Tiếng đỡ thường nhường chỗ cho tiếng kim loại khi hai lưỡi chạm thật.
- Tiếng nhớ hai vũ khí (`kb: {a, b}`). Lúc phát, xuất và vẽ, app **tính lại** chỗ chạm. Đã sửa động tác mà lưỡi không còn chạm trong 0,12 giây quanh đó: không tia lửa, không tiếng. Bấm ✨ để đặt lại.
- Dời cả đoạn frame thì tiếng và tia lửa đi theo, vì cùng gắn vào `frameId` + `dt`.

## Tiếng hụt và tiếng đặt chân
Ba loại sự kiện tách hẳn nhau, tính lại từ tư thế thật mỗi lần, không lưu:

| Loại | Khi nào | Tiếng |
|---|---|---|
| 💨 Hụt | vũ khí vung nhanh, hoặc đâm thẳng tới, gần người kia mà không chạm gì | gió ngắn, không bao giờ có tiếng thép |
| 🛡 Chạm thép | hai lưỡi chạm nhau thật | kim loại + tia lửa (phần trên) |
| 🦶 Đặt chân | bàn chân vừa đứng lại, hoặc vừa chạm sàn, sau khi đã dời hay nhấc | đế giày trên sàn |

- Bảng có hai dòng riêng, mỗi dòng một nút **Đặt tiếng** (1 bước hoàn tác). Bấm lại không sinh thêm tiếng: tiếng còn đúng chỗ thì giữ, lệch thì dời, thừa thì bỏ.
- **Xem từng lần đặt chân** → **Tới**, **Không tính**.
- Sửa động tác làm sự kiện mất đi thì tiếng cũ im ngay, không cần xóa.
- Tua, kéo thước, chọn frame không phát gì. Bấm phát lại, dừng, lặp vòng trong lúc tiếng còn đang giải mã thì chỉ lần phát mới nhất được kêu.
- Khuỵu gối, ngả người, đổi góc nhân vật, cắt cảnh, nhảy chỗ không phải là một bước chân.
- Đâm thẳng đo phần mũi đi tới theo hướng lưỡi, trừ phần cả người đang bước (`KB_THRUST`), vì cú đâm chậm hơn cú vung.
- Chưa có: hụt của tay không (chưởng, đấm).

Dữ liệu: đoạn SFX có `me: {k: 'miss' | 'foot', key}`; "Không tính" = `frame.kb.k[key] = 'off'`. API cho AI ngoài: `window.FrameStudioMotionEvents` với `getSchema()`, `scan()`, `sync({types})`, `setCounted(id, bật)`. Kiểm tra: `tests/test_su_kien_chuyen_dong.py`.

## Kiếm xuyên người
- 🔴 lưỡi ló ra phía bên kia đầu / thân người khác, hoặc nằm yên trong đó. 🟡 kiếm cắt qua đầu chính người cầm (gậy dài không xét, vì luôn đi ngang trước người).
- Đòn trúng do 🥋 / 🦶 dựng là có chủ ý nên không báo.
- **Tới** (vòng đỏ ở chỗ đó), **Xoay kiếm…** (xem trước, bàn tay giữ nguyên, 2 frame kề bên xoay một nửa), **✓ Cố ý**.
- App **không bao giờ** tự bẻ tay, đổi độ dài xương hay góc khớp để khớp hiệu ứng.

## Dữ liệu
- `part.prop = {k, g, t, a, up}` (thêm `t`). Dự án cũ không có `t` vẫn chạy.
- `frame.kb = {ok, k, hit}`: `ok['vũ khí|người:head']` = xuyên cố ý, `k['vũ khí|vũ khí hoặc người']` = loại người dùng chọn, `hit['người>người']` = đòn trúng đã dựng. Có trong hoàn tác, lưu, ZIP; chép frame không mang theo.
- `f.pp[vũ khí].tgh.tw` = tổng số độ đã tự xoay quanh chuôi. Đòn 3D dựng lại góc máy vẫn giữ.
- `S.audio.sfx[] = {kind: 'kxclang', kx: 'weapon', frameId, dt, vol, kb: {a, b}}`.
- Kết quả tìm được không lưu, luôn tính lại từ tư thế. Tư thế từng khoảng được nhớ theo nội dung 4 frame quanh nó, nên sửa 1 frame chỉ tính lại quanh đó.

## Hàm cho phần khác
- `kbMarks(p)` → `{a: chuôi, b: mũi}` trong hệ nghỉ của mảnh, `null` nếu không phải vũ khí.
- `kbScan()` → `{events, through}`.
- `kbThrough(idx?)` → `[{i, propId, targetRootId, targetPartId, kind: 'head'|'torso', own, x, y, msg, ok}]` (x, y trên khung, trước camera 2D). `kbMarkOk(w, bật)` = 1 bước hoàn tác. `kbDialog()` = mở bảng.

## API cho AI ngoài: `window.FrameStudioBlades`
`getSchema()`, `list()`, `scan()`, `setMarks(id, {hilt, tip, seat})`, `syncEffects()`, `setKind(eventId, kind)`, `markIntended(throughId, true)`, `turn({weaponId, from, to, degrees})`. Trả `{ok: true, …}` hoặc `{ok: false, error: {code, message}}`. Mỗi lệnh sửa = 1 bước hoàn tác.

## Sửa kèm
Cẳng tay chĩa về phía máy quay (🧊, 🎥 3D) làm chỗ cầm bị xiên. Trước đây `kcRelLerp` bỏ mất độ xiên, nên lúc ▶ phát và xuất, vũ khí văng khỏi tay ở giữa mọi cặp hình. Nay chuôi đi thẳng trong tay.

## Còn hạn chế
- Hình là 2D: lưỡi là đoạn thẳng, nên roi hay đao rất cong chỉ gần đúng.
- Nhìn dọc theo trục hai người (máy 90° / 270°), lưỡi chĩa thẳng vào máy nên cảnh báo xuyên đầu dễ là do góc nhìn. Xem lại rồi bấm ✓ Cố ý.
