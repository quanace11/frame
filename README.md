# Frame Studio

App vẽ và làm hoạt hình Shorts 9:16 trên tablet: vẽ từng frame, nét vector, tách nhân vật từ ảnh thành nhân vật ghép (cut-out), kho mắt/miệng/tay, cử chỉ có sẵn, chữ, camera, âm thanh, nhép miệng và xuất MP4. Chạy offline sau khi cài (PWA).

**Link app:** https://quanace11.github.io/frame/

## Phim Tiểu Bạch · Võ Lâm Truyền Kỳ – Giang Hồ Bất Tận

[Đọc cốt truyện sáu hồi](docs/tieu-bach/README.md) · [Dựng gọn 10 tập](docs/tieu-bach/hoi-01-gon.md) · [14 tập Hồi I](docs/tieu-bach/hoi-01.md) · [Kịch bản tập 1](docs/tieu-bach/tap-01-kich-ban.md)


## Dựng loạt phim
Vào **Menu → Tệp → Studio · Loạt phim** để quản lý tập, dựng thoại, kiểm tra góc nhân vật và ghép cảnh. Xem [hướng dẫn và kịch bản mẫu](docs/studio.md).

## Lộ trình 2.5D cho phim hành động

**Mục tiêu** là dựng một lần rồi dùng lại nhân vật, bối cảnh và chuỗi đòn cho nhiều tập. Người dựng đặt hai nhân vật lên cùng mặt sàn, chọn đòn, xem thử, chỉnh điểm chạm rồi xuất cảnh. Hình nhân vật vẫn là tranh 2D. Muốn thấy mặt sau hoặc góc nghiêng mới, người vẽ cần chuẩn bị thêm hình cho góc đó.

### Thử chiều sâu ngay trên bản hiện tại

1. Tách cảnh thành các lớp. Đặt trúc tiền cảnh ở **Rất gần**, võ sĩ thứ nhất ở **Gần**, võ sĩ thứ hai ở **Xa** trong công cụ **Độ sâu**. Dùng **Nền dài** nếu muốn núi và mây trôi với tốc độ khác nhau.
2. Bật **Phát mượt** trong bảng Ghép. Tạo hai mốc Camera cách nhau khoảng 3 giây, lia ngang và tăng dần mức zoom. Phát hoặc xuất thử để thấy chênh lệch chuyển động giữa các lớp. Ảnh thu nhỏ tĩnh không thể hiện đầy đủ hiệu ứng này.
3. Chọn cánh tay nhân vật ghép, thử **Ra trước** rồi xem lại ở góc nghiêng. Để ý cả vị trí bàn chân so với đường kẻ trên sàn. Hai lớp có thể trượt tương đối khi camera di chuyển.

### Những việc cần làm

Các ô dưới đây là **đề xuất phát triển**. Mỗi hàng là một mốc có thể kiểm tra độc lập và có thể chia thành nhiều PR.

| Mốc | Người dựng cần gì? | Giải pháp và cách kiểm tra |
| --- | --- | --- |
| 1. Sân khấu | Đặt nhân vật gần, xa mà chân vẫn bám sàn | Dùng chung phép chiếu cho nhân vật, điểm đặt chân và bóng. Lia máy qua hai người đứng yên để phát hiện trượt. |
| 2. Camera | Theo kịp hai người khi giao đấu | Mở rộng camera bám mục tiêu, giữ cả hai trong khung, cho phép khóa góc đã chỉnh. Thử cả 16:9 và 9:16. |
| 3. Đòn đánh | Đặt combo một lần, sửa từng cú | Tách một chiêu thành nhiều mốc tiếp xúc. Căn tay, chân, phản ứng và tiếng theo từng mốc. Kiểm tra hai cú đấm liên tiếp và một cú né. |
| 4. Hiệu năng | Tua và xuất nhanh trên tablet | Đo trước khi tối ưu. Dựng trước đoạn đang xem, tái sử dụng lớp tĩnh, thử GPU trên cùng cảnh và giữ đường vẽ Canvas 2D. |
| 5. Nhân vật | Quay đầu, đổi biểu cảm, giữ đúng hình | Nối các góc đã vẽ bằng mốc mắt, mũi, cằm và biến dạng lưới có giới hạn. Thử lời thoại khi quay từ chính diện sang nghiêng. |
| 6. Ánh sáng | Chưởng sáng lên đúng lúc va chạm | Gắn ánh viền, bụi và vệt chiêu vào điểm chạm. Khi dời đòn, hình và tiếng phải đi cùng. |
| 7. Studio | Dùng lại diễn viên và cách dựng qua nhiều tập | Ghép vai với hồ sơ nhân vật, tạo bản nháp từ kịch bản và cho duyệt thay đổi theo cảnh. Dựng lại phải giữ phần đã khóa. |

**Việc đầu tiên** là dựng cảnh thử có vạch sàn, đo độ trượt và tốc độ trên thiết bị mục tiêu, rồi làm phép chiếu cho một nhân vật đứng yên. Dùng kết quả đó để quyết định có cần đổi bộ dựng hình.

Xem [thiết kế kỹ thuật, danh sách PR và bài nghiệm thu](docs/2.5d.md) · [Lộ trình chung](docs/ROADMAP.md) · [Quy ước giao diện](docs/ui-rules.md).

## Cài lên tablet
- **iPad (Safari):** mở link → nút Chia sẻ ⬆ → **Thêm vào Màn hình chính**.
- **Android (Chrome):** mở link → menu ⋮ → **Cài đặt ứng dụng**.

Tính năng AI (tách nền, vá hình) tải mô hình ở lần dùng đầu nên lần đó cần mạng. Sau đó dùng offline được.

## Cập nhật
Mỗi lần có bản mới trên nhánh `main`, app sẽ hiện **"Có bản cập nhật mới — Tải lại ngay"**. Có thể kiểm tra tay ở Menu → 🔄 Kiểm tra cập nhật.
Bài vẽ lưu trên tablet nên không mất khi cập nhật. Nên thỉnh thoảng vào Menu → **Xuất ZIP** để sao lưu.

## Bật GitHub Pages (chỉ làm 1 lần)
Settings → Pages → Build and deployment → Source: **GitHub Actions**. Mỗi lần push lên `main`, Action **Pages** tự build và đăng.

## Phát triển
- Mã nguồn: `src/` (`index.html` + `css/` + `js/<nhóm>/<tính năng>.js`). Build nối lại thành 1 file chạy offline.
- Build: `python3 tools/build.py` → `dist/` (mở `dist/index.html` qua một web server, vd. `python3 -m http.server -d dist`).
- Lint: `npm ci --prefix tools/lint && node tools/lint/lint.mjs`.
- Test: `pip install -r requirements.txt` rồi `python3 tests/run_all.py` (Chrome thật, 4 test song song). Windows: `py -m pip install -r requirements.txt` rồi `py tests\run_all.py`; chạy 1 test: `py tests\run_all.py test21`. Mỗi PR tự chạy lint + test.

Chi tiết cấu trúc, quy trình và quy ước code xem trong [CLAUDE.md](CLAUDE.md).
