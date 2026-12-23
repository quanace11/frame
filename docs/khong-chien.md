# 🕊 Không chiến 3D (R8)

Hai nhân vật nhiều góc lao vào, bật nhảy, trao đòn trên không, một người bị đánh văng, cả hai rơi xuống gập gối rồi đứng lại thế thủ.

## Nền và phần kế thừa
- Commit nền: `cc6dda7` (main). Xếp chồng trên PR 361 (R4 + R5, commit `f52ac3b`).
- Dùng lại từ PR 361: thế đứng, khoá đế trên hình (`fgPlant`), sự kiện chạm, phép đo, chuỗi phát lực.
- Dùng lại từ trước: xương R3, khớp R2, hiệu chuẩn R2.5, sân khấu, Camera 3D, bụi `sxEvents`, tiếng `f3Fx`.

## Dùng
1. Menu → Nhân vật → **🕊 Không chiến 3D** (hoặc 🔎 gõ "không chiến").
2. Chọn A, B, ai ra đòn quyết định, thế đứng và chân trước của từng người.
3. Chọn đòn mở màn, đòn trao trên không, đòn quyết định, kết quả (trúng, đỡ, hụt), chỗ nhắm, độ cao, số giây từng nhịp.
4. Kéo thanh xem thử, rồi **✓ Dựng**. Xem thử không đổi dự án, dựng = 1 bước hoàn tác.
5. Đứng ở một frame trong đoạn rồi mở lại bảng: sửa đúng đoạn đó. Chèn đoạn mới vào giữa đoạn cũ thì app báo.

## 5 nhịp (mặc định mỗi nhịp 1 giây, 30 hình/giây)
| Giây | Chuyện xảy ra |
|---|---|
| 0–1 | 2 thế thủ khác nhau, nhìn nhau |
| 1–2 | Người ra đòn lao vào, người kia đỡ, có điểm chạm rõ |
| 2–3 | Nén gối, bật nhảy, người kia nhảy theo, trao đòn, 2 gối co lệch nhau |
| 3–4 | Đòn mạnh: người trúng ngửa ra và văng theo hướng đòn, người đánh bật ngược lại |
| 4–5 | Chân duỗi đón đất, hông hạ hấp thụ lực, bụi tan, về thế thủ |

## Cách làm
- `air-fight.js` (`afPlan`) chỉ tính. Hông bay theo parabol, bàn chân có kiểu `lock` / `step` / `pivot` / `air`. Đang bay thì không khoá chân; bàn chân chưa chạm sàn thì là `step`.
- `air-fight-rig.js` (`afApply`) ghi keyframe 3D thường, nên sửa tay được ở 🧊 Xương 3D.
- Bóng nằm trên sàn dưới chỗ đứng, nhạt và nhỏ dần khi bay cao.
- Hình thay (🎭 R6) chỉ là lớp phủ: có hình thì dùng, thiếu thì vẽ bằng bộ xương đúng góc và báo ở tab Còn thiếu.
- Máy "vừa khung" tính cả đỉnh đầu lúc nhảy cao nhất (`c3Up`). Bụi tiếp đất theo cỡ người và độ cao cú nhảy; bước lướt sát đất không có bụi.

## API `window.FrameStudioAirFight`
```js
const [a, b] = FrameStudioFight3D.listFighters().fighters.map(f => f.groupId);
const o = {
  fighterA: a, fighterB: b, by: 'a',
  open: 'palm', exchange: 'fist', finish: 'kick', result: 'hit', target: 'chest',
  height: 0.62, seconds: [1, 1, 1, 1, 1],
  a: { stance: 'stagger', guard: 'high', lead: 'auto' },
  b: { stance: 'empty', guard: 'low', lead: 'auto' },
  camera: 'fit', effects: false,
};
FrameStudioAirFight.preview(o);                      // không đổi dự án
const r = await FrameStudioAirFight.create(o);       // 1 bước hoàn tác
FrameStudioAirFight.measure();                       // px: soleLock, contact
await FrameStudioAirFight.create({ ...o, finish: 'twin', replaceFrameId: r.addedFrameIds[0] });   // sửa đúng đoạn đó
```
Mã lựa chọn: `getSchema()`. `getSegment(frameId)` trả lại công thức của đoạn.

## Giới hạn
- Chỉ 2 người, tay không.
- Hình của nhân vật là 2D: thân 1 mảnh, vặn thân thấy qua tay chân.
- 5 dáng trên không đang là hình tạm chụp từ xương cho tới khi có hình vẽ thật.
- Chân vẽ ngắn hơn xương thì cú đá được chồm hông thêm một chút để chạm đúng chỗ.

## Test
```bash
python3 tests/run_all.py test_khong_chien test_hinh_thay_the
```
