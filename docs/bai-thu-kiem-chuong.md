# Bài thử kiếm và chưởng (chi-tiet.js của Codex)

Menu → Nhân vật → **Bài thử kiếm và chưởng**. Dựng đoạn mẫu 95 hình, 30 hình/giây, trong dự án mới 1280×720 (dự án đang mở được giữ nguyên), hoặc thêm vào sau frame đang xem cho 2 nhân vật có sẵn (1 bước hoàn tác). Bài này đánh hụt: không có va thép, không có trúng đòn. Nó không thay kịch bản cầu 6 giây.

## Quy đổi 8 số

Bảng `keys` và hàm `sampleAt` được chép nguyên văn (`MSP_KEYS`, `mspSample`). Mọi quy ước đọc số nằm trong một hàm `mspRead`:

| Số | Ý nghĩa | Trên khung |
|---|---|---|
| 1 | hông dời theo hướng mặt | × 1/4 = px ở 720p |
| 2 | hông hạ xuống so với lúc đứng thẳng | × 1/4 = px ở 720p |
| 3 | thân nghiêng, + là về phía mặt | độ |
| 4, 5 | bắp, cẳng tay chính | góc tuyệt đối, 0 = buông thẳng, 90 = chỉ thẳng ra trước |
| 6, vai kiếm | hướng lưỡi kiếm | so với đường ngang, + là mũi chếch lên |
| 6, vai chưởng | hướng bàn tay | cùng thước với cẳng tay |
| 7, 8 | bắp, cẳng tay phụ | như tay chính, âm = đưa ra sau |

**Đây là cách hiểu suy ra từ số**, chưa đối chiếu với `ThuThe.html`. Đọc theo góc cộng dồn thì cú đâm ở hình 29 chỉ lên trời, nên đã loại. Nếu đối chiếu thấy sai thì sửa `mspRead`, không sửa `MSP_KEYS`.

Dữ liệu không có số cho chân, cỡ người và khoảng cách. App tự chọn: 2 bàn chân đứng yên cả bài, gối tính bằng IK gập về phía mặt, khoảng cách 2 chân rộng nhất mà không hình nào phải duỗi quá tầm (`mspStance`), khoảng cách 2 người vừa đủ để kiếm không chạm (`mspGap`).

Tay chính là tay phải thật của cả hai. Vai kiếm quay phải nên tay cầm kiếm ở phía gần máy, vẽ trước thân. Vai chưởng quay trái nên tay chính ở phía xa, vẽ sau thân.

## Số hình

Codex đếm từ 0, app đếm từ 1: hình 13 là frame 14. Cờ đỏ trên thước đánh dấu 13, 29, 32, 44, 61, 66.

## Cho phần gắn tay, kiếm và sự kiện

```js
mspSample(f, s)                    // 8 số nguyên văn; s = +1 kiếm, −1 chưởng
mspCast(gốc, s, layerKiếm, mặt)    // {ok, c} hoặc {ok: false, missing}
mspPut(frame, c, tám_số)           // đặt dáng; kiếm gắn bằng tgh vào cẳng tay cầm
MSP_OUT                            // {sword, palm, ids: [frameId của 95 hình]}
mspCheck(4)                        // {angle, hip, slip, slipSub, knee, grip, gap, gapAt}
```

`c.main` là tay chính (`'R'`), `c.body['palm' + c.main]` là mảnh bàn tay. Muốn đặt sự kiện theo hình `n` thì dùng `MSP_OUT.ids[n]`.

Kiểm tra: `tests/test_bai_thu_kiem_chuong.py`.
