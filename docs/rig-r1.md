# R1 — Khảo sát hiện trạng nhân vật đa góc

Ngày khảo sát: 2026-12-21  
Nhánh khảo sát/triển khai: `feat/rig-r1-multi-view`  
Phạm vi tài liệu: đọc mã nguồn trên `main`; đây là kết quả kiểm tra tĩnh, chưa phải kết quả chạy app.

## Kết luận nhanh

Frame Studio **đã có nền tảng đa góc thực sự**, không phải bắt đầu từ số 0. Module `src/js/puppet/char-views.js` đã quản lý nhiều layer nhân vật độc lập trong một nhóm, có chuyển góc theo frame, ẩn góc không dùng, lưu cả nhóm vào Kho nhân vật và hỗ trợ undo. Vì vậy R1 nên mở rộng hệ thống `vw` hiện có, không tạo manager nhân vật thứ hai.

Tuy nhiên, hệ thống hiện tại **chưa đáp ứng đầy đủ R1**:
- Góc đang là các key định danh kiểu `front/q34L/q34R/sideL/sideR/back/rear/high/low`, không phải 8 góc phương vị cố định 0–315°.
- Mỗi góc được chọn bằng một root layer có `vw={g,k}`; chưa có thực thể nhân vật logic độc lập với layer gốc và chưa có API công khai ổn định cho AI.
- Bảng góc hiện chỉ là hàng chip ở tab Tạo dáng khi đang chọn Nhân vật ghép và nhóm có ít nhất 2 góc; hộp thiết lập chọn root layer có sẵn trong dự án. Chưa có thumbnail từng góc, trạng thái thiếu góc, cảnh báo, tên nhóm và thao tác thêm từ Kho ngay trong bảng.
- Chuyển góc hiện có cơ chế đo tư thế nguồn theo vai trò rồi áp vào skeleton đích. Đây là retarget theo khớp/ma trận chứ không chép nguyên tọa độ pixel, nhưng vẫn có thể ghi tư thế chuyển đổi vào pose của góc đích ở frame bị tác động. Cần có chế độ đổi góc không phá pose đã lưu riêng của góc đích.

## 1. Cách app đang quản lý góc nhìn

File `src/js/puppet/char-views.js` định nghĩa:
- `VW_KINDS`: 9 kiểu hiện có: `front`, `q34L`, `q34R`, `sideL`, `sideR`, `back`, `rear`, `high`, `low`.
- `VW_MIRROR`: chỉ ghép cặp `q34L ↔ q34R` và `sideL ↔ sideR`. `front/back/rear/high/low` không có hướng lật đối diện.
- Root của mỗi nhân vật ghép có metadata `vw = { g, k }`: `g` là ID nhóm, `k` là loại góc. `vwRootOf`, `vwGroup`, `vwAvail` truy xuất nhóm và góc khả dụng.
- Mỗi góc là một nhân vật ghép/layer riêng. Các mảnh con, ảnh, pivot, parent, tip, giới hạn và thứ tự layer thuộc các part của góc đó. Số lượng part giữa các góc không cần bằng nhau.
- Một nhóm chỉ hiển thị một root trên mỗi frame; trạng thái ẩn dùng `f.lip.off` thông qua `ppOffSet`, không xóa part.

### Chuyển góc và tư thế

`vwSwitch(kind, rid)` tìm góc đang hiện và góc đích, xác định phạm vi frame từ frame hiện tại tới khi góc nguồn ngừng hiện (hoặc frame chọn nhiều), sau đó gói thay đổi trong `ppSnapStep`.

Các hàm retarget hiện có:
- `vwMeasure`: đo góc màn hình của các vai trò tay/chân có mặt, độ nghiêng torso/head, scale và root.
- `vwBox`: đo hộp nhân vật và vị trí chân trong không gian thế giới.
- `vwPut`: dựng pose trên skeleton đích từ phép đo và vai trò tương ứng, dùng pivot/tip và ma trận của skeleton đích.
- `vwTransfer`: chuyển lựa chọn mắt/miệng và chuyển mục tiêu đạo cụ theo vai trò tương ứng nếu tìm được.
- `ppLayerSetKey`: ghi key cho layer đích theo mẫu key của nguồn.

Đây là cơ chế chuyển tư thế theo ngữ nghĩa vai trò, không phải áp trực tiếp góc xoay hoặc tọa độ pixel của skeleton nguồn. Tuy vậy, `vwPut` ghi root/rotation/scale vào `f.pp` của góc đích. R1 cần bảo toàn pose riêng của từng góc và chỉ retarget khi người dùng chủ động chọn cách chuyển tư thế phù hợp.

## 2. Những module liên quan đã có

| Module | Năng lực liên quan đã thấy trong mã |
| --- | --- |
| `puppet.js` | Part có `parent`, `px/py`, `tip`, `z`, ảnh, ảnh thay thế, pose theo ID; `ppPartMeta` đã lưu `vw`; `ppOffSet` ẩn/hiện theo frame; `ppSnapStep` tạo một bước undo. |
| `char-views.js` | Nhóm view, ánh xạ góc, đổi góc theo frame, thiết lập nhóm, lưu cả nhóm vào Kho, thêm lại nhóm từ Kho. |
| `char-lib.js` | Kho nhân vật IndexedDB; lưu record `char:<id>` với part metadata/PNG/ảnh thay thế; khi thêm vào dự án tạo ID part mới và remap parent/clipTo/fc/cmp; gọi `vwAfterAdd` để tạo nhóm view mới. |
| `char-sets.js` | Bộ trang phục/biểu cảm trên root, tham chiếu part qua `charRid`; dữ liệu bộ lưu trong metadata part. |
| `char-master.js` | Hồ sơ gốc và phiên bản; cập nhật hồ sơ giữ ID part hiện có. Chưa thấy liên kết một hồ sơ gốc duy nhất cho cả nhóm đa góc; `vwLibSave` hiện lưu nhóm vào Kho với `link:false`. |
| `joint-control.js` | Có bộ phân tích lệnh tiếng Việt/Anh để điều khiển khớp, không gọi API AI. Hiện thao tác theo nhân vật/layer đang chọn. |
| `joint-limits.js` | Giới hạn góc lưu ở `p.al`, được áp khi vẽ và khi điều khiển pose. |
| `stage.js` | Sân khấu 2.5D là metadata theo frame; không phải skeleton đa góc và không nên trộn vào R1. |
| `rig/rig.js` | Skeleton khớp chuẩn cho nhân vật vẽ/rig vector; khác hệ part cut-out của `puppet.js`. Không nên thay thế hoặc đồng nhất hai hệ này trong R1. |
| `face-to.js` | Hướng đối mặt giữa hai vai, cấu hình trên root; có remap ID khi lưu/nhập nhân vật. Không phải bộ chọn góc vẽ độc lập. |

## 3. UI hiện có

- `#vwRow` trong `char-views.js`: hàng chip góc chỉ hiện khi công cụ là puppet và nhóm có ít nhất hai root.
- `#vwEdit` mở `vwSetupDialog`; dialog liệt kê các loại góc hiện tại và select root layer từ `ppRoots()`.
- `#vwSetBtn` mở cùng dialog từ điểm gắn giao diện có sẵn.
- `charLibSave` hỏi lưu cả nhóm hoặc chỉ góc đang chọn; record Kho có `views` và thumbnail ghép các góc.
- `charLibDialog` hiển thị nhãn số góc của record đã lưu.

Chưa thấy bảng quản lý độc lập với thumbnail mỗi góc, nút thêm góc từ Kho trong dialog, hoặc trạng thái 8 hướng còn thiếu.

## 4. Lưu trữ, ZIP, nhân bản và tương thích

### IndexedDB dự án

Theo `CLAUDE.md` và `project/persistence.js`:
- IndexedDB dùng store key-value `frame-studio`, gồm index `projects` và record `project:<id>`.
- Dự án lưu `S.pp.parts` cùng metadata part; `ppPartMeta` là nguồn chung cho save project, ZIP và Kho nhân vật.
- `ppPartMeta` đã chứa `vw`; pose theo frame lưu trong `f.pp`, keyframe/lớp và ẩn góc lưu theo frame (`ppKey`/các field puppet và `lip.off`).
- Khi load, frame khôi phục `pp`, `ppKey`, `ppK`, `ppE`, `ppEase`, `lip` và các field hiện có. Dự án cũ không có `vw` vẫn đọc được vì các trường view được kiểm tra có điều kiện.

### Kho nhân vật và ID

- Kho nằm trong IndexedDB: `char-lib` là danh sách, `char:<id>` là record; phiên bản cũ ở `char:<id>@<v>`.
- Khi thêm record vào dự án, `charAddRec` cấp ID mới cho part và remap `parent`, `clipTo`, `fc`, `cmp`; nhóm view nhận `g` mới trong `vwAfterAdd`.
- Nhóm góc được lưu dưới một record Kho bằng `vwLibSave`; metadata view trong record chỉ giữ `k`, không giữ ID nhóm của dự án. Điều này đúng để không dùng lại group ID giữa các lần thêm.
- Xóa một root góc khỏi nhóm hiện tại trong `vwSetGroup` chỉ bỏ metadata liên kết `vw`; không xóa part hoặc ảnh gốc. UI hiện tại chưa có quy trình gỡ góc độc lập có xác nhận rõ.

### ZIP

- `project/export-import.js` ghi metadata puppet qua `ppPartMeta` vào `timing.json` và ghi PNG từng part vào thư mục `puppet/`.
- `importZip` khôi phục part và frame pose; ID frame được giữ nếu không trùng, còn asset/background được cấp ID mới theo cơ chế hiện tại.
- ZIP có cơ chế media riêng cho âm thanh/video; R1 không được làm thay đổi nhánh đó.
- Cần bổ sung test ZIP cụ thể cho nhóm view và remap group/part ID; bài test ZIP âm thanh hiện có chỉ xác minh media và frame ID, không đủ chứng minh đa góc.

### Nhân bản

Mã khảo sát hiện chưa đủ để kết luận mọi đường nhân bản dự án/nhân vật đều remap group ID đa góc đúng cách. Cần lần theo các đường clone dự án, clone hồ sơ, nhập ZIP và nhân bản layer trước khi sửa; không được tự kết luận PASS.

## 5. Các điểm chưa đáp ứng R1

1. **Định danh hướng:** cần map 8 góc phương vị cố định và mô tả quy ước góc rõ ràng. Đề xuất góc tăng theo chiều kim đồng hồ khi nhìn từ trên xuống: 0° chính diện; 90° nghiêng phải của nhân vật; 180° sau lưng; 270° nghiêng trái. Cần xác nhận quy ước trục/hướng nhìn trên UI trước khi chốt.
2. **Nhóm logic:** `vw.g` đã là ID nhóm ổn định nhưng hiện gắn trực tiếp vào root part; cần API truy xuất theo ID và bảo đảm remap khi clone/import. Không cần tạo kho dữ liệu thứ hai.
3. **Nguồn liên kết:** dialog hiện chỉ chọn root đã có trong dự án; cần thêm nhân vật từ Kho hoặc thay root góc bằng nhân vật ghép khác mà không xóa dữ liệu gốc.
4. **Bảng quản lý:** thiếu thumbnail từng góc, tên nhóm, góc hiện tại/đã có/còn thiếu, cảnh báo và trạng thái lật.
5. **Lật ngang:** hiện chỉ có cặp góc 3/4 và nghiêng. Cần chỉ bật mirror khi người dùng chủ động cho phép và cảnh báo khi skeleton/ảnh có bất đối xứng hoặc metadata không phù hợp.
6. **Timeline:** chuyển góc hiện mặc định áp dụng từ frame hiện tại tới khi nguồn ngừng hiện; chưa thấy lựa chọn rõ ràng “frame này” so với “từ đây về sau”. Cần bảo toàn pose đích khi chỉ đổi hiển thị và không ghi key ngoài phạm vi đã chọn.
7. **API AI:** `jcRun` là API lệnh khớp hiện có, nhưng chưa có API dữ liệu logic đa góc, preview/apply có schema, xác thực ID và lỗi có cấu trúc.
8. **Kiểm thử:** đã có `tests/test_goc_nhin.py` và `tests/test_kho_goc_nhin.py`; chúng xác minh hai góc, đổi góc, mirror 3/4, undo/redo, reload, Kho và dự án cũ. Chưa đáp ứng kịch bản 3 góc 15/12/10 part, skeleton/pivot riêng, hai nhân vật độc lập, ZIP đa góc, clone/remap, 16:9 + 9:16 và ảnh PNG thực tế cho các kịch bản mới.

## 6. Chiến lược mở rộng R1

- Giữ `p.vw`, `ppPartMeta`, `vwSwitch`, `ppOffSet`, `ppSnapStep`, `charLibStore/charAddRec` làm nguồn dữ liệu và đường thao tác chính.
- Nâng `vw.k` thành bộ key hướng chuẩn có `angle` cố định, có lớp tương thích đọc key cũ; không đổi dữ liệu cũ hàng loạt nếu chưa có migration an toàn.
- Giữ mỗi góc là cây part độc lập; không dùng skeleton chuẩn `rig.js` để ép cây part của các góc giống nhau.
- Bổ sung một facade API thuần JS trên ID ổn định, kiểm tra group/root/frame IDs, cung cấp preview không mutate và apply đi qua `ppSnapStep`.
- Tách hành động “chỉ đổi góc hiển thị ở frame hiện tại” khỏi “đổi từ frame này về sau”. Mặc định không retarget pose đích đã có; nếu có retarget thì phải là lựa chọn riêng.
- UI quản lý dùng dialog/panel hiện có, giữ ID phần tử và luật tablet trong `docs/ui-rules.md`.
- Mở rộng save/load/ZIP/clone bằng cách kiểm tra mọi đường serialize/remap; giữ nguyên schema cũ và media.
- Bổ sung Playwright tests bằng asset tự tạo; test ảnh PNG cho mỗi góc, hai tỷ lệ khung, undo/redo, reload, ZIP, clone và dự án cũ.

## 7. Trạng thái kiểm tra tại thời điểm khảo sát

- Đã đọc `CLAUDE.md`, `README.md`, `docs/ui-rules.md` và các module liên quan nêu trong yêu cầu.
- Đã đọc các bài test hiện có `test_goc_nhin.py`, `test_kho_goc_nhin.py`, `test_zip_am_thanh.py`.
- Đây là kiểm tra mã nguồn từ GitHub; môi trường hiện tại chưa có checkout làm việc để chạy `tools/build.py`, lint, Playwright/Chrome hoặc chụp PNG từ app. Vì vậy **chưa chạy build/lint/test và không có kết quả PASS**.
- Chưa kiểm tra thực nghiệm việc giữ tư thế, biểu cảm, đạo cụ qua mọi đường chuyển góc, clone và ZIP; các nội dung đó được ghi là việc cần kiểm chứng, không coi là đã đạt.


## 8. Tiến độ triển khai tiếp sau khảo sát (chưa phải hoàn tất R1)

Các thay đổi đã được đẩy lên nhánh `feat/rig-r1-multi-view` sau commit khảo sát:

- Mở rộng danh mục góc bằng `rearR` và `rearL` để có đủ 8 hướng phương vị chuẩn, đồng thời giữ nguyên key cũ `rear`, `high`, `low` và các key `front/q34L/q34R/sideL/sideR/back`.
- Bổ sung `VW_ANGLES`: 0° = front, 45° = q34R, 90° = sideR, 135° = rearR, 180° = back, 225° = rearL, 270° = sideL, 315° = q34L.
- Quy ước hiển thị: nhìn từ trên xuống; 0° hướng về camera; góc tăng theo chiều kim đồng hồ; 90° là sườn phải nhân vật, 270° là sườn trái.
- Bổ sung API `window.FrameStudioViews` phiên bản 1: `list()`, `get(groupId)`, `skeleton(groupId, angle)`, `preview(groupId, angle, frameId, scope)`, `switchAt(groupId, angle, frameId, scope)`, `link(groupId, angle, rootId)`, `unlink(groupId, angle)`, `rename(groupId, name)`. API dùng ID nhóm/root/frame; trả lỗi có mã; không thực thi chuỗi code.
- `vwSwitch` nhận tùy chọn phạm vi frame; API có thể đổi đúng một frame hoặc từ frame chỉ định về sau. Đường thao tác UI cũ vẫn giữ mặc định từ frame hiện tại tới khi góc cũ ngừng hiện.
- Bổ sung mục Menu → Nhân vật → Góc nhân vật; nút `#vwSetBtn` cũ vẫn được giữ.
- Tên nhóm được ghi trên metadata `vw` của các root và vẫn nằm trong cơ chế `ppPartMeta` hiện có.

**Chưa xác nhận bằng runtime:** syntax/build, lint, API trong trình duyệt, undo/redo của từng API, hình ảnh thumbnail, lưu/load/ZIP/clone và test Playwright. Các thay đổi trên mới là triển khai mã nguồn ban đầu; chưa được coi là PASS. Bảng góc với thumbnail, thêm góc trực tiếp từ Kho, thay thế/gỡ góc qua UI, lựa chọn lật chủ động theo từng hướng và kiểm thử đủ bộ R1 vẫn còn phải hoàn thiện.


## 9. Cập nhật triển khai R1 trên nhánh

Sau phản hồi review commit `513ce1b`:

- Đã bỏ biến `VW_ANGLE_BY_KIND` (commit 91f0963) theo lỗi lint `no-unused-vars`.
- Mở rộng hộp quản lý thành bảng 8 phương vị có thumbnail theo layer được chọn, số mảnh, trường tên nhóm logic và nút mở Kho nhân vật để thêm góc mới; giữ nguyên dữ liệu legacy `rear/high/low` và các chip góc cũ.
- `vwSetGroup` nhận tên nhóm tùy chọn và lưu đồng nhất trên các root trong một bước undo.
- Thêm `tests/test_rig_r1.py` để kiểm tra hai nhân vật logic độc lập; nhóm 3 góc có số part 15/12/10 và pivot riêng; API `FrameStudioViews`; hướng mirror/góc thiếu; link/unlink; preview; chuyển đúng một frame; undo; ZIP roundtrip và ảnh chụp viewport 16:9 + 9:16. Test này được `tests/run_all.py` tự động phát hiện theo quy ước `test_*.py`.

**Trạng thái:** đây là thay đổi mã và test đã push lên nhánh; chưa có kết quả chạy CI cho tới khi Draft PR kích hoạt GitHub Actions. Không tuyên bố build/lint/Playwright PASS trước khi workflow hoàn tất.


## Vòng sửa lỗi trước merge
- Đồng bộ `main` vào nhánh R1 bằng merge commit hai parent; không force-push, giữ thay đổi của cả hai nhánh.
- `FrameStudioViews.link()` từ chối root đã gán trong cùng nhóm bằng `ROOT_ALREADY_ASSIGNED`, không sửa trạng thái; test xác nhận liên kết cũ còn nguyên.
- Tuỳ chọn lật ngang lưu theo nhóm nhân vật; dự án cũ không có trường `mirror` tiếp tục mặc định bật để tương thích. API/UI phân biệt skeleton độc lập, ảnh lật và góc chưa có dữ liệu.
- Kho nhân vật có callback để chọn một mục rồi liên kết root đã remap ID vào góc trống; test kiểm tra cây cha-con sau khi thêm.
- Test ảnh R1 tạo canvas dự án thật 1280×720 và 720×1280.
- `test_vl_e9` trên `main` cũng tái hiện đúng sai lệch 0.119 ở ảnh toàn canvas 720×1280. Bản sửa đo vùng đầu/biểu cảm sau camera transform, giữ nguyên ngưỡng 0.3 và không bỏ assertion.
