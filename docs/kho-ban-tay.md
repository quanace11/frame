# ✋ Kho bàn tay theo tên

Nhập nhiều hình bàn tay PNG cho một nhân vật. Khi nhân vật cầm vũ khí, app tự lấy đúng hình nắm kiếm theo bên tay và góc nhìn; tay kia dùng kiếm chỉ hoặc thủ. Không đổi tư thế, chiều dài xương hay góc khớp.

## Dùng
1. Menu → Nhân vật → **Kho bàn tay** (hoặc 🔎 gõ "ban tay").
2. **＋ Nhập nhiều PNG**. App đọc tên tệp để điền tay, góc, động tác. Hình viền nét đứt là hình cần xem lại.
3. Chọn từng hình, xem trên nhân vật ở khung bên trái: **Bàn tay** / **Cả người**, **Cầm thử kiếm**, **Lật ngang**. Kéo dấu **CỔ TAY** và **NẮM** ngay trên hình; chỉnh Cỡ, Xoay. "Dùng cỡ này cho mọi hình cùng góc" áp cỡ cho cả đợt.
4. **Chuôi kiếm**: Cả bàn tay trước chuôi · Ngón trước, lòng bàn tay sau (bấm *Khoanh ngón trước* rồi khoanh) · Cả bàn tay sau chuôi.
5. **✓ Lưu** = 1 bước hoàn tác. Trước đó dự án không đổi. Hình còn thiếu tay hoặc góc thì không được lưu, app có báo.
6. Tab **Đoạn frame**: chọn hình cho tay phải / trái rồi *Khóa đoạn này*, hoặc *Khóa hình đang hiện*. *Mở khóa* thì app tự chọn lại.
7. Tab **Còn thiếu**: hình phim đang cần, kèm tên tệp gợi ý và nút nạp thẳng vào chỗ đó.

## Tên tệp
Không phân biệt hoa thường, có dấu hay không, thứ tự nào cũng được. Tên khác vẫn nhập được, sửa sau.

| Phần | Chữ nhận ra |
|---|---|
| Tay (theo cơ thể nhân vật) | `tay_phai`, `tay_trai`, `right`, `left` |
| Góc | `chinh_dien`, `cheo`, `nghieng`, `cheo_sau`, `sau_lung`, hoặc `goc_0` … `goc_315` |
| Hướng (khi góc có 2 bên) | `quay_phai`, `quay_trai`. Thiếu thì lấy góc nhân vật đang có, ưu tiên góc đang hiện |
| Động tác | `nam_kiem`, `kiem_chi`, `thu`, `nam_dam`, `xoe` hoặc `mo`, `long_ban_tay`, `chi_tay`, `ket_an`, `trao` hoặc `mong_vuot`; chữ lạ = động tác riêng |
| Tách lớp | cùng tên + `_ngon_truoc` và `_long_sau`, cùng cỡ ảnh → ghép thành 1 hình |

Ví dụ: `tay_phai_nghieng_nam_kiem_01.png`, `tay_trai_nghieng_kiem_chi_01.png`. Nhập lại hình cùng tên, tay, góc, động tác = thay hình cũ, giữ nguyên chỗ đã khóa.

## App chọn hình thế nào
1. Đoạn đã khóa: đúng hình đã khóa. Sang góc khác thì lấy hình cùng động tác của góc đó.
2. Tay đang cầm vũ khí: hình Nắm kiếm, hoặc hình có điểm nắm, đúng bên và đúng góc.
3. Tay phụ: Kiếm chỉ, rồi Thủ (đang thủ thế thì Thủ trước). Tay phụ đang tự ra đòn hoặc người đang bị đánh ngã thì theo bảng của 🎭 Hình thay.
4. Không có: **giữ hình hiện tại và báo thiếu**. Không mượn hình của góc khác hay của tay kia. Kiểu tay bạn đã khóa mà góc đang hiện chưa có hình cũng nằm trong tab Còn thiếu, kể cả khi không cầm vũ khí.

**Trảo** không bao giờ được tự chọn cho nhân vật nào. Muốn dùng thì khóa đoạn, hoặc đặt luật động tác cho hình.

Chỉ chạy khi nhân vật có ít nhất 1 hình Nắm kiếm, Thủ hoặc hình có điểm nắm, nên dự án cũ không đổi.

## Dữ liệu
Không có field mới ở dự án hay frame. Hình = mục `p.alts` của mảnh Bàn tay (qua `ppAltMeta`), `a.name` = tên tự do, `a.ps` của 🎭 (`k: 'hand'`, `sh`, `side`, `ax, ay` cổ tay, `hx, hy` chạm, `mir`, `acts`, `phs`) thêm:

| Field | Nghĩa |
|---|---|
| `uid` | mã riêng của hình |
| `gx, gy` | điểm nắm, px trong hình |
| `fr` | phần vẽ trước chuôi: `'all'`, hoặc `[[x0, y0, x1, y1, …], …]`; không có = cả bàn tay sau chuôi |
| `fv` | 1 = hình khai cho góc lật ngang (đã lật sẵn khi cất) |

- `sh` thêm 2 kiểu: `grip` Nắm kiếm, `guard` Thủ.
- Khóa: `f.ps[nhân vật].L` / `.R` = `'động tác#uid'`, hoặc `'-'` = hình gốc. L, R là bên giải phẫu.
- Hình đang hiện vẫn là lớp phủ `f.pp[mảnh].pv` của 🎭, tính lại được.

## Cách tính
- `hnHolds` đọc người cầm từ đạo cụ (`q.tgh` / `p.tg`); `hnPick` chọn hình trong `psResolve`; `hnAfter` (cuối `ppSnapStep`) đổi hình ở frame vừa rút, đổi tay hoặc buông.
- `hnSeat` (trong `tgApply`) chỉ **dời** đạo cụ cho chuôi trùng điểm nắm, không xoay, không đổi cỡ. Là hàm của (ma trận, tư thế) nên tua ngược, phát mượt, xuất ra cùng một chỗ. Chuôi còn xa tay (đang rút kiếm) thì dời dần.
- Ngón trước: `drawPuppet` vẽ lại bàn tay, cắt theo `fr`, ngay sau đạo cụ.

## API
`FrameStudioPoses.parseName(tên)`; `assign` nhận thêm `name`, `gripPoint`, `frontLayer` (`'all'`, `'none'` hoặc mảng vòng `[{x, y}, …]`); `getFrame` trả `holding`; khóa bằng `setFrames(…, {rightHand: 'grip#mã hình'})`, mã = `pictureId` của `listPictures`.

## Giới hạn
- Góc vẽ liền bàn tay với cẳng tay thì chưa đổi riêng được; bảng ghi rõ góc nào.
- Góc **lật ngang**: tay phải của nhân vật là hình vẽ tay trái, nên hình nhập cho góc gốc không dùng được cho cùng tay ở góc lật. Nhập thêm hình có `quay_phai` / `quay_trai` của góc đó.
- Nhân vật đang 🫠 Uốn mềm cả người thì không tách ngón trước.

Kiểm thử: `tests/test_kho_ban_tay.py`
