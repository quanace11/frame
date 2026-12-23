# Frame VL H6 · 👥 Đánh nhiều người (1 đấu 2, 1 đấu 3)

`src/js/puppet/multi-fight.js`. Mở: Menu → Nhân vật → Đánh nhiều người, 🔎 "đánh nhiều người", "1 đấu 2". Cần ≥ 3 nhân vật có tay chân.

## Cách dùng
- Trận = danh sách **lượt** `{a, b, atk, re}`: ai đánh ai, đòn gì (`FC_ATK`), người kia phản ứng ra sao (`FC_RE`). Đổi người ở lượt sau = đổi mục tiêu giữa trận.
- Mẫu nhanh: **1 đấu 2** / **1 đấu 3** (mỗi đối thủ tấn công cao thủ, bị đánh lại, cuối cùng lần lượt bị hạ). Lượt sửa được (chọn người, đòn, phản ứng, ✕ bỏ, ＋ thêm). Nhớ ở localStorage `fs-gw`.
- ✓ Tạo trận = `gwApply` = **1 bước hoàn tác**, rồi phát thử.
- Lượt sai (vd. chọn cùng 1 người ở 2 bên) → `gwRowsErr`: hộp thoại vẫn mở và ghi rõ lượt nào sai, vì sao; `gwApply` từ chối cả danh sách, không tự bỏ lượt.

## Cách chạy
- Mỗi lượt chạy 🥋 `fcApply({raw})` từ frame cuối lượt trước, nên khoá chân, bước tới, nhịp chiến đấu E3, rung, tiếng… y như đánh tay đôi.
- Ngay sau mỗi lượt, **người không đánh trong lượt đó** được làm chuyển động chờ trên các frame của lượt (`gwIdle`), cùng lúc với cặp đang đánh:
  - thủ thế: hạ hông `GW_CROUCH`, nhún lên xuống + nghiêng nhẹ, mỗi người một nhịp riêng;
  - giữ khoảng cách với đối thủ của mình (đối thủ = người sẽ đánh với họ ở lượt gần nhất): xa quá `GW_FAR` × cao thì lại gần, gần quá `GW_NEAR` thì lùi;
  - không đứng chồng lên người cùng làn độ sâu (cách < `GW_GAP` × cao thì dịch ra);
  - di chuyển bằng **bước dồn**: bàn chân đứng yên (IK) tới khi người đi quá `GW_STEP` × cao, rồi nhấc từng bàn chân theo cung thấp trong `GW_SF` = 3 frame.
- Lượt sau bắt đầu đúng từ chỗ và dáng người chờ đang đứng, nên không nhảy.
- 🏟 Sân khấu được bật cho mọi người trong trận: người đứng gần (chân thấp hơn trên hình) vẽ sau người xa (`stgOrder`).
- Mọi frame của trận là **keyframe của mọi người** → sửa 1 người ở 1 frame không làm người khác đổi.
- Kết quả để kiểm tra: `GW_OUT = {spans: [{a, b, from, to}], ids, i0, end}`.

## Kiểm tra (`tests/test_vl_h6.py`)
1 đấu 2 (5 lượt, đổi mục tiêu) và 1 đấu 3 (6 lượt): đủ lượt, đúng cặp, nối liền; người chờ nhún hông, bàn chân đứng yên phần lớn thời gian (chỉ đổi khi bước), không chồng lên người cùng làn; sân khấu bật cho tất cả; người gần vẽ sau; mọi frame là keyframe của mọi người; sửa người 1 ở 1 frame thì 2 người kia không đổi; 1 bước hoàn tác trả lại đúng như cũ; hộp thoại có mẫu 1 đấu 3; 🔎 tìm thấy.

## Chưa làm
- Hai đòn đánh **cùng một lúc** (2 người cùng ra đòn trong cùng frame): hiện các đòn đi theo lượt, chỉ có chuyển động chờ chạy song song. Cách làm sau: cho 1 lượt đánh dấu "cùng lúc với lượt trước" và ghi dáng của cặp thứ hai lên cùng các frame.
- Cặp đang đánh có thể đứng sát nhau (như 🥋 tay đôi); luật "không chồng" chỉ áp cho người đang chờ.
