# D3 · Võ công

**Phạm vi:** `src/js/puppet/motion-lib.js` bổ sung ba chuyển động dùng lại cho nhân vật ghép và kiểm tra vai trò xương trước khi tạo frame.

## Ba chuyển động mới

- **Thủ thế vững:** hạ trọng tâm, hai tay che trước thân, chân mở thế đứng và giữ nhịp phòng thủ.
- **Lùi né:** nghiêng thân, lùi khỏi hướng đòn, thu tay che chắn rồi trở về thế cân bằng.
- **Bật nhảy:** lấy đà, bật lên với hai chân co, giữ trên không rồi tiếp đất.

Ba chuyển động nằm trong nhóm **Võ thuật** / **Khinh công**. Có tùy chọn **Tay kia** để đổi hướng, **Nhanh / Vừa / Chậm** để đổi tốc độ, xem trước bằng hình người que và hoàn tác bằng một lần ↶.

## Cách thử

1. Chọn nhân vật ghép có đủ vai trò Thân, hai tay, hai cẳng tay, hai đùi và hai ống chân.
2. Mở **🎬 Thư viện chuyển động** → **Võ thuật** hoặc **Khinh công**.
3. Chọn từng chuyển động; thử xem trước, đổi **Tay kia**, đổi tốc độ rồi bấm **✓ Dùng**.
4. Phát và tua qua các frame được tạo; xác nhận chuyển động kết thúc ở tư thế cân bằng.
5. Bấm ↶ một lần: toàn bộ frame vừa tạo phải được gỡ; bấm ↷ để phục hồi.
6. Thử với nhân vật thiếu một vai trò xương bắt buộc. App phải báo rõ tên vai trò thiếu và không chèn, sửa hay thay thế frame kế bên.

## Kiểm thử

- `python3 tools/build.py --check`
- `node tools/lint/lint.mjs`
- `python3 tests/test_free_d3.py`
- `python3 tests/run_all.py`

Bài test D3 kiểm tra ba chuyển động, trạng thái xem trước, đổi hướng, ba tốc độ, hoàn tác và đường thoát an toàn khi thiếu vai trò. Kiểm tra trực quan trên iPad / Android vẫn cần thực hiện bằng thiết bị thật.
