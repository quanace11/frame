# 🎧 Giọng N1 và API giọng đọc

Giọng N1 = công thức xử lý âm thanh Quan đã chọn cho giọng đọc phim. Nó làm được trên **mọi file giọng** và chạy offline trong app.
Code: `src/js/audio/voice-n1.js` (xử lý + bảng), `src/js/audio/voice-api.js` (API). Test: `tests/test_giong_n1.py`.

## Công thức (`VN_N1`)
| Bước | Số |
|---|---|
| Tốc độ | 1,1 lần |
| Tông | cao hơn nửa cung (1 semitone), giữ chất giọng |
| Lọc | cắt dưới 72 Hz · 220 Hz −3,4 dB (bớt ồm) · 2760 Hz +2,6 dB (rõ chữ) · trên 7650 Hz −3,6 dB (bớt chói) |
| Nén nhẹ | từ −26 dB, tỉ lệ 1,35 |
| Độ to | −16,2 LUFS, đỉnh −1,5 dB |

Tốc độ và tông lấy từ script làm ra N1. Các số lọc, nén và độ to được đo lại từ file N1 mẫu.
Đưa vào file giọng ở **tốc độ gốc 1.0**. File đã tăng tốc sẵn thì sẽ bị nhanh 2 lần.

## Dùng bằng tay
🎚 Âm thanh → ＋ Giọng → chạm đoạn giọng → **🎧 Giọng N1** → ▶ Trước / ▶ Sau → ✓ Dùng. File gốc được giữ: 🎤 Đổi giọng → 🙂 Gốc.
Giọng ngắn hơn trước nên cần nhép miệng lại. 💬 Phụ đề của đoạn đó tự đổi giờ theo.

## Tạo giọng từ kịch bản
App không tạo giọng từ chữ. AI điều khiển Frame lấy giọng ở dịch vụ của người dùng rồi gọi `addVoice`.
Với giọng Ngọc Huyền của Vbee (theo tài liệu Vbee, xem ngày 2026-12-26, chưa chạy thử với tài khoản thật):
- [Vbee MCP](https://api-docs.vbee.vn/vbee-mcp/mcp-server.md): `https://api.vbee.vn/mcp`, đăng nhập bằng tài khoản Vbee. Công cụ `text_to_speech` trả link âm thanh, link sống khoảng 3 phút nên tải ngay.
- [Realtime API](https://api-docs.vbee.vn/vbee-api/text-to-speech/realtime-api.md): `voiceCode` `hn_female_ngochuyen_full_48k-fhg`, tối đa 300 ký tự mỗi lần.
- Để `speed` 1.0. Mỗi câu 1 file. Mỗi lần tạo đều trừ điểm nên đừng tạo lại câu đã có.
- Token Vbee không đưa vào Frame, dự án, ZIP hay repo.

## API `window.FrameStudioVoice`
Mọi hàm trả `{ok: true, …}` hoặc `{ok: false, error: {code, message}}`, không ném lỗi. Trừ `help`, tất cả trả Promise. Mỗi lệnh ghi = 1 bước hoàn tác.

| Hàm | Việc |
|---|---|
| `help()` | Danh sách hàm, trường, mã lỗi. AI nên gọi đầu tiên |
| `getClips()` | `clips: [{clipId, name, say, style, startMs, endMs, durationMs}]`, `filmMs` |
| `addVoice({audio, …})` | Thêm 1 câu, tự làm thành giọng N1; trả `clip` và `filmMs` |
| `applyN1(clipId)` | Làm giọng N1 cho đoạn có sẵn. Gọi lại không bị chồng 2 lần |
| `restoreOriginal(clipId)` | Về file gốc |
| `removeVoice(clipId)` | Xoá đoạn |

`addVoice`: `audio` (base64 hoặc data URL, tối đa 40 MB) là bắt buộc. Còn lại tuỳ chọn:
- `name`, `say` (lời của câu), `style`: `n1` (mặc định) hoặc `original`.
- Chỗ đặt: `frameId` + `offsetMs`. Không có `frameId` thì nối sau câu cuối, nghỉ `gapMs` (mặc định 300).
- `extendFilm` (mặc định `true`): giọng dài hơn phim thì frame cuối dài thêm.

Mã lỗi: `INVALID_ARGUMENT` · `OUT_OF_RANGE` · `BAD_AUDIO` · `CLIP_NOT_FOUND` · `FRAME_NOT_FOUND` · `BUSY` · `INTERNAL`. Có lỗi thì dự án không đổi.

## Ví dụ
```js
const lines = [{ say: 'Câu thứ nhất.', audio: audio1 }, { say: 'Câu thứ hai.', audio: audio2 }];
for (const line of lines) {
  const r = await FrameStudioVoice.addVoice(line);        // câu sau tự nối sau câu trước
  if (!r.ok) throw new Error(r.error.message);
}
return FrameStudioVoice.getClips();                       // startMs, endMs của từng câu để canh hình
```
