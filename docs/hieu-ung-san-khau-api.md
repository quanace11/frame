# API hiệu ứng sân khấu cho AI (R16)

`window.FrameStudioStageFX` cho công cụ tự động hoặc AI bên ngoài đọc và chỉnh 🍃 Lá, bụi, ánh sáng của 🏟 sân khấu.
Code: `src/js/puppet/stage-fx-api.js`. Test: `tests/test_r16_stage_fx_api.py` (test này chạy luôn đoạn mã ở mục "Ví dụ").

Lá, bụi và ánh viền **tự sinh** từ sân khấu, API này không thêm hiệu ứng bằng tay. Rồng, khiên, khí, máy quay: dùng `FrameStudioFightFx` (`docs/hieu-ung-noi-luc.md`).

## Quy tắc chung
- Kết quả là object JSON mới: `{ok: true, …}` hoặc `{ok: false, error: {code, message}}`. API không ném lỗi.
- `setOptions` và `measure` trả Promise, chạy lần lượt với các API khác. Các hàm còn lại trả kết quả ngay.
- Tuỳ chọn nhớ **theo máy**, áp cho mọi dự án và có tác dụng cả khi xuất video. Không nằm trong dự án, không phải bước hoàn tác.

## Hàm
| Hàm | Trả về |
|---|---|
| `help()` | Danh sách hàm, quy ước, mã lỗi, ví dụ. AI nên gọi đầu tiên |
| `getSchema()` | Kiểu của từng tuỳ chọn, loại sự kiện, trường của sự kiện, giới hạn của `measure` |
| `getOptions()` | `options: {enabled, lite, noFlash}` |
| `setOptions({enabled, lite, noFlash})` | Đổi các trường được đưa vào; trả `changed` và `options` mới |
| `getEvents({fromFrameId, toFrameId}?)` | `events`, xếp theo thời gian |
| `measure({rounds, maxFrames}?)` | `onMs, offMs, extraMs, draws, sampledFrames, totalFrames` |

- `enabled`: bật / tắt lá, bụi và ánh viền. `lite`: nửa số hạt. `noFlash`: tắt chớp; đòn, sóng và tiếng vẫn giữ.
- `measure`: `rounds` 1–5 (mặc định 1), `maxFrames` 1–200 (mặc định 60). Phim dài thì đo các frame rải đều. App đứng yên trong lúc đo.

### Một sự kiện
| Trường | Nghĩa |
|---|---|
| `kind` | `land` chân chạm sàn · `break` trúc gãy · `hit` trúng chưởng · `block` đỡ chưởng |
| `timeMs`, `frameId`, `frameIndex` | Lúc xảy ra theo giờ phim, và frame đang hiện lúc đó |
| `point` | `{x, y}` pixel trên khung, trước camera 2D |
| `characterId` | Người tiếp đất / trúng / đỡ (`groupId` của `FrameStudioViews`, nhân vật 1 góc thì id mảnh gốc); `break` thì `null` |
| `layerId` | Mảnh gốc của layer đó; `break` thì là thân trúc |
| `strength` | 0 đến 1 |

## Mã lỗi
| Mã | Khi nào |
|---|---|
| `INVALID_ARGUMENT` | Thiếu trường, trường lạ, sai kiểu. Không có gì bị đổi |
| `OUT_OF_RANGE` | `rounds` hoặc `maxFrames` ngoài giới hạn |
| `FRAME_NOT_FOUND` | Sai `fromFrameId` / `toFrameId` |
| `BUSY` | Đang vẽ, đang xuất hoặc đang mở một hộp thoại |
| `INTERNAL` | Lỗi trong app |

## Ví dụ
```js
const fx = FrameStudioStageFX;
const { events } = fx.getEvents();                       // bụi, lá, ánh viền ở đâu, lúc nào
const cost = await fx.measure({ maxFrames: 20 });        // máy vẽ thêm bao nhiêu ms
const set = await fx.setOptions({ lite: true, noFlash: true });
if (!set.ok) throw new Error(set.error.message);
return { events, cost, set };
```
