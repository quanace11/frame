# ⚔ Thế kiếm V3 (`stance-lib.js`, `stance-lib-ui.js`)

Nhập thư viện `TuThe-V3.json` (20 thế, 39 mốc, 2 vai) vào dự án. Tablet: **Menu → Nhân vật → Thế kiếm V3**, hoặc 🔎 "thế kiếm".

## Trạng thái
- Đọc thử, báo cáo, lưu, thay thế, hoàn tác: chạy được, kiểm tra bằng **dữ liệu giả** `tests/assets/the-kiem-v3-GIA.json`.
- **Chưa có phép dựng hình V3.** `TK_RIG` là `null` cho tới khi đọc được `form` và `actor` trong `NguyetDau-V3.html`. Lúc này bấm Áp dụng bị khoá và API trả `NO_TRANSFORM`. Không đoán phép này.
- Chưa nghiệm thu hình ở 2,36 · 5 · 13,48 giây.

## Có sẵn trước đây, dùng lại
`tgh` + `kcShaft` (kiếm trong tay), `ppSnapStep` (1 bước hoàn tác), `prodHold` (frame mới), `vwApiTurn`. `FrameStudio3D` và 🧘 Kho tư thế không nhận khoảng cổ chân, mốc giây hay 2 vai nên không thay được bộ nhập này.

## Tệp
`forms[]`: `id` + 12 số `front back sink lift knee trail` (px tranh gốc), `lean arm elbow off guard blade` (độ). `timeline[]`: `t d h spin blue red`. Field lạ được giữ ở `x`.

| Mã lỗi | Khi nào (dự án không đổi) |
|---|---|
| `UNSUPPORTED_VERSION` | tệp ghi phiên bản khác 3 (không ghi thì cảnh báo) |
| `NOT_JSON`, `NOT_STANCES`, `TOO_BIG` | không phải tệp thế kiếm |
| `BAD_DATA` | id lặp, số viết bằng chữ, `t` không tăng, mốc trỏ tới thế không có; `details` ghi từng chỗ |
| `MISSING_PARTS`, `BAD_CAST` | nhân vật thiếu thân, tay, chân; trùng vai / trùng kiếm |
| `NO_TRANSFORM` | chưa có `TK_RIG` |

Thiếu số trong 1 thế: báo, không tự điền 0.

## Ghi vào dự án
`S.tk` (undo tự động, IndexedDB, ZIP `timing.tk`, mốc theo số frame). Áp dụng thêm frame **sau** frame đang xem; frame cũ, hình, khớp không đổi. Nhịp hình tự chọn để mốc rơi đúng hình (25 hình/giây cho 2,36 · 5 · 13,48).

- `tkSetForm(mốc, vai, thế)`: đổi thế ở 1 mốc. Chỉ dựng lại vai đó, sau mốc trước và trước mốc sau.
- `tkSetOwn(mốc, vai, số)`: số thay riêng ở 1 mốc, mẫu dùng chung không đổi.
- `tkSetShared(thế, số)`: đổi mẫu dùng chung trong dự án, mọi mốc đang dùng thế đó.

Mỗi việc là 1 bước hoàn tác. Chỗ sửa tay trong đoạn được dựng lại sẽ mất.

## Phép dựng hình `TK_RIG`
`{id, mix(a, b, u), solve(trạng thái, vai, C)}`. Trạng thái `{t, d, h, spin, vals, x}`; `C = {cx, y, fps, role, cast, size: {thigh, shin, upper, fore}}` (`size` = px chưa nhân `cast.sc`). `solve` trả `{face, hip, feet: {L, R}, lean, head?, arms: {L, R: [bắp, cẳng]}, blade, spin, pivot}`: toạ độ khung, góc màn hình 0 = phải, 90 = xuống. `tkPut` đặt lên hình: chỉ xoay và dời, không kéo xương; chân thiếu tầm thì trả `short` (px). Mốc 360° không quấn về 0.

Tay chân trái / phải lấy theo cơ thể (`tkBody` → `vwBody`, 🦴 liên kết khớp) khi nhận ra đủ 8 đoạn, không thì theo vai trò của mảnh. Tay cầm kiếm là 1 mảnh cố định, không đổi khi lật người.

## API
`window.FrameStudioStances`: `inspect(json)`, `listCharacters()`, `canApply()`, `apply(json, {blue: {rootId, swordId?, hand?, facing?}, red}, {fps?})`, `getState()`, `values(markId, role)`, `preview(rootId, số)`, `setForm`, `setOwnValues`, `setSharedValues`.
