# Kho trên máy (`tools/kho/`, `src/js/project/store.js`)

Mục tiêu: mọi Chrome trên máy Windows của Quan (kể cả Chrome do Codex hay Claude điều khiển) dùng chung một kho phim và asset.
Mo-Frame là máy chủ nhỏ chạy trên máy đó, mở app và kho ở cùng địa chỉ `http://127.0.0.1:17812`, nên app gọi kho không phải xin quyền mạng cục bộ.

## Các bước
1. **Máy chủ kho** (xong): app + kho + giọng NH12 trong một cửa sổ, đọc / ghi có số bản, tự tải bản Frame mới, mở được khi mất mạng.
2. Phim và tập: lưu dự án vào `phim/<phim>/`, khoá từng tập, cửa sổ gắn với phim bằng `?phim=…&ai=…`.
3. Chuyển dữ liệu cũ vào kho, sao lưu hằng ngày, khôi phục.
4. Kho phim + kho chung cho mọi loại asset.
5. Cửa cho AI: `FrameStudioStore`, thư mục `nhap/`, tệp hướng dẫn.

Hết bước 1, dự án và asset **vẫn ở IndexedDB của từng Chrome**. Địa chỉ mới và GitHub Pages là hai nơi lưu khác nhau.

## API
Chỉ trang của chính máy chủ gọi được (kiểm tra `Host`, `Origin`, `Sec-Fetch-Site`). `/nh12` thì trang GitHub Pages cũng gọi được, như trước.

| Lệnh | Kết quả |
|---|---|
| `GET /kho/trang-thai` | `{ok, api, folder, id, app, free, voice, voiceName}` |
| `GET /kho/ds/<thư mục>` | `{items: [{name, size, at} \| {name, dir}]}` |
| `GET /kho/tep/<đường dẫn>` | nội dung, `ETag` = số bản (sha256); 404 = chưa có |
| `PUT /kho/tep/<đường dẫn>` | phải có `If-Match: "<số bản đã đọc>"` hoặc `If-None-Match: *` (tệp mới). 200 `{rev}` · 412 = cửa sổ khác đã ghi trước, không ghi · 428 = thiếu số bản |
| `GET`, `HEAD`, `PUT /kho/b/<sha256>` | dữ liệu nặng, tên = nội dung, không bao giờ sửa; sai mã thì 400 |
| `POST /nh12` | `{text}` → WAV; 503 = chưa cài giọng |

- Lỗi đĩa (đầy, bị khoá) = 507. App không được báo "Đã lưu" khi chưa nhận 200.
- Đường dẫn: bắt đầu bằng `chung/`, `phim/`, `nhap/`, `thu/`; mỗi đoạn chỉ chữ thường không dấu, số, `.` `_` `-` (Windows không phân biệt hoa thường). Tên có dấu để trong nội dung tệp.
- Trong app: `khoInfo()`, `khoGet(path)`, `khoPut(path, data, rev)` (null = bị cửa sổ khác ghi trước).

## Tải bản Frame
`tools/build.py` ghi `ban-dung.json` (`{version, kho, files: {tên: sha256}}`) và `frame-kho.zip` (gói Mo-Frame) vào `dist/`. Máy chủ hỏi `ban-dung.json` lúc mở và mỗi giờ, tải đủ + đúng mã rồi mới đổi, giữ thêm 1 bản cũ.
Máy chủ **không tự thay chính nó**: đổi API thì tăng `API` trong `server.py`, cửa sổ Mo-Frame sẽ nhắc tải lại gói.
Service worker bỏ qua `/kho/`, `ban-dung.json` và `.zip`: kho không bao giờ được đọc từ cache.

Test: `tests/test_kho.py` (chạy cả trên Windows ở Action Tests, nhóm `kho-windows`).
