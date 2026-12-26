# Dự án, lưu trữ, đồng bộ, nhập ảnh / video, AI

Thư mục: `src/js/project/`, `src/js/import/`, `src/js/image/`, `src/js/ai/`, `src/js/video/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `martial-profile` · 📜 hồ sơ võ học

📜 Hồ sơ võ học, `docs/ho-so-vo-hoc.md`: Menu → Nhân vật `vohoc`, 🔎 → `vhDialog`; 5 thông tin tách riêng: hồi truyện `S.ser.hoi` 1–6 (KHÁC `f.act`), địa hình `f.dh` ở frame đầu cảnh (H_FKEYS, 3 chỗ lưu), mảnh gốc `p.vh = {tb, phai, vk, hoc: [{n, h}]}` qua `ppPartMeta` (mọi góc cùng 1 bản, đọc qua `vhOf`); `vhWarnings()` = Tiểu Bạch ở Hồi I có `p.zc` / `f.fv` nội lực → `pfRuleKinh` 🔴 + `vhNote()` nối vào toast; `fvPeople()` trả object mới mỗi lần gọi nên khoá Map bằng `P.id`; `tests/test_ho_so_vo_hoc.py`

## `projects`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/project/projects.js`.

## `custom-size` · 📐 cỡ khung

📐 Cỡ khung tuỳ ý: nút `[data-pn=size]` 📐 Cỡ khác… trong 📁 Dự án / 🔎 `projsize` → `pszDialog`: mẫu `PSZ_PRESETS` 9:16 · 4:5 · 1:1 · 16:9 · 4:3 · 21:9 hoặc tự gõ rộng × cao (`pszClamp`: `PSZ_MIN`…`PSZ_MAX`, cạnh chẵn), ✓ = `createProject(w, h)` (dự án cũ giữ nguyên); `tests/test_co_khung_du_an.py`

## `templates` · 🧩 dự án mẫu, bảng phân cảnh

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/project/templates.js`.

## `sync` · ☁ đồng bộ GitHub

☁

**☁ Làm tiếp trên máy khác** (Menu → ☁, nút ☁ cạnh "Đã lưu", `syncDialog`/`syncNow`/`syncOnce`): **mã phiên** `FS1-…` (`syncCodeMake`/`syncCodeParse` = repo + token, base64url) tạo 1 lần ở 1 máy (🔑 Tạo mã), máy kia dán mã → `syncConnect` + `syncNow({join})` (bỏ dự án trống của máy mới, mở dự án mới nhất). Mở app / F5 = `syncNow({startup})` lấy bản mới nhất trước. 🕘 Bản cũ (`syncHistoryDialog`/`syncRestore`): mỗi lần đồng bộ là 1 commit, `GET /commits?path=p/<id>/rec.json` liệt kê bản cũ, lấy lại thành dự án mới "(bản …)" (cả dự án đã xoá). Cách lưu: qua **repo GitHub riêng tư** của người dùng bằng git data API (blobs/trees/commits/refs, 1 commit mỗi lần, ref PATCH không force → bị từ chối thì làm lại). Repo: `index.json` + `p/<id>/rec.json` (bản ghi IndexedDB, binary → `{$b: git sha}`, ref blob → `{$r, $v}`) + `p/<id>/b/<sha>` (ảnh không đổi thì không gửi lại). Trạng thái lần đồng bộ trước ở IDB `sync-state` (`items[id] = {l, r}`, `dels`): chỉ máy này sửa → gửi, chỉ máy kia → nhận (dự án đang mở thì mở lại), cả hai → giữ 2 bản "(từ máy khác)". GitHub chỉ cho ~80 lần ghi/phút: `gh` giãn các lần ghi (`GH_PACE`), bị báo rate limit thì chờ `retry-after` rồi đi tiếp; blob đã gửi nhớ ở IDB `sync-known`; mỗi dự án gửi xong là commit ngay (`flush`), nên gửi dở vẫn có phần đã lên. Blob đọc bằng JSON base64 (không dùng Accept raw). Join/mở app: mở dự án mới nhất vừa nhận từ máy kia (`out.pulledIds`) nếu mới hơn. Tự đồng bộ: 5 s sau khi lưu (`SYNC_AFTER_SAVE`), khi mở app, khi ẩn/hiện app, khi rời cửa sổ (`blur`). **👀 Kiểm tra trực tiếp** (`syncPoll`, mỗi `SYNC_POLL_MS` = 8 s khi app đang hiện): GET ref `main` có `If-None-Match` (`syncEtag`, 304 không tốn lượt); khác `syncHeadSeen` (commit lần đồng bộ trước) thì đồng bộ → máy đang mở tự lấy bản của máy kia. Lấy dự án đang mở bị hoãn (`out.deferred`, vd. đang mở hộp thoại) thì thử lại sau 4 s. Hai máy cùng sửa dự án đang mở → `syncConflictDialog` (mở bản "(từ máy khác)"). `tests/test_dong_bo_truc_tiep.py`. **Token chỉ ở localStorage `fs-sync-gh-token`**, không vào dự án/ZIP/repo; repo Public bị từ chối. Service worker không cache request khác origin. `tests/test_sync.py` (GitHub giả, 2 máy, mã phiên, F5, bản cũ).

## `machine-sync` · ☁ đồ dùng theo máy

☁ đồ dùng theo máy: 🏷 Kênh của tôi, ⭐ Font riêng, 💾 Kiểu của tôi đi theo ☁ trong CÙNG commit với dự án: `msySync` cuối `syncOnce`, `m/<loại>.json` + byte ở `m/b/<sha>`; gộp 3 chiều theo id so với IDB `msy-state` (`msyMerge`: chỉ 1 bên đổi → bên đó, cả hai → máy này, mất ở 1 bên mà lần trước có = đã xoá); lưu xong gọi `msyChanged` → `syncSoon`; thêm loại = 1 mục `MSY_KINDS {read, write, name}`; ⏩ Video quá trình vẽ không đồng bộ (quá nặng); `tests/test_dong_bo_do_dung.py`

## `persistence` · IndexedDB

IndexedDB

**Lưu trữ:** IndexedDB key-value `frame-studio`, gồm `projects` và `project:<id>`. Field của mảnh puppet được lưu qua **một** hàm `ppPartMeta` (puppet.js), dùng chung cho `saveProject`, xuất ZIP và `charLibSave` (Kho nhân vật); cả 3 chỗ đọc lại bằng `{ ...q }`. Field mới của frame thì thêm vào `H_FKEYS` (undo), `saveProject`/`loadProject` và xuất/nhập ZIP. ZIP là bản sao lưu đầy đủ: `zipMediaOut`/`zipMediaIn` (export-import.js) ghi `S.audio` (nhạc, giọng, SFX, phụ đề), `S.bgVideo`, `S.pip` vào `timing.media`, mỗi buffer = 1 file `media/mN.bin` (`{$z: tên}`), giữ id frame (`tests/test_zip_am_thanh.py`). ZIP cũng mang tư thế đã lưu (`poses`), rig nét, ảnh mờ đồ theo (`ref/`) và id nét. Thêm field cho frame / dự án mà quên 1 chỗ thì `tests/test_tuong_thich.py` báo tên field; test này còn mở offline mọi `tests/assets/tuong_thich_v*.zip` (tệp do bản app cũ ghi, không ghi đè, `docs/tuong-thich.md`).

**Chờ lưu:** `saveNow(maxMs)` bỏ cuộc khi 8 giây KHÔNG tiến triển (`saveBeat`), không phải 8 giây tổng cộng. `createProject` / `openProject` trả `false` khi bài cũ chưa lưu được: test phải kiểm tra giá trị trả về.

## `zip`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/project/zip.js`.

## `export-import` · ZIP dự án

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/project/export-import.js`.

## `history` · 🗑 thùng rác, 🕘 bản trước

🗑 Thùng rác `trash` riêng khỏi `projects`, giữ 30 ngày, `trashMove`/`trashRestore` (id mới)/`trashPurge`/`trashClean`; 🕘 Bản trước: `histMaybeSnap` trong `saveProject` mỗi 10 phút chép bản ghi cũ sang `hist:<pid>:<sid>`, danh sách `hist:<pid>` = `{list: [{id, t, at, frames, thumb, keys}]}` tối đa 10, `histRestore` = dự án mới; khoá blob không bao giờ ghi bytes khác (dữ liệu đổi = khoá mới `name~n`, `blobKeyOf`), dọn blob ở `idbBlobPut`/`syncWriteLocal` giữ `histKeptKeys`; 💾 nhắc Xuất ZIP sau 7 ngày `fs-zip-at`, `#zipNag`; `tests/test_thung_rac.py`

## `storage` · 📊 dung lượng máy

📊 Dung lượng máy: `stoEstimate` = `navigator.storage.estimate`, `stoRows` đo từng dự án bằng 1 lượt cursor (`project:`/`blob:`/`hist:` theo id, cả dự án trong thùng rác), thanh `#stoMenu` ở nhóm Tệp của Menu (`stoMenuBar`), `stoDialog` (Menu → Dung lượng máy) xếp dự án lớn trước + 🗑 Dọn thùng rác; sau khi lưu `stoCheckSoon` (≤ 1 lần/phút): còn < 10% thì cảnh báo 1 lần mỗi ngày `fs-sto-warn` với 💾 Xuất ZIP; `tests/test_dung_luong.py`

## `store` · 🏠 kho trên máy

🏠 Kho trên máy: Menu → Tệp `khomay` → `khoDialog`; máy chủ `tools/kho/server.py`, `docs/kho.md`; `khoInfo` / `khoGet` / `khoPut(path, data, rev)` = đọc / ghi có số bản, null = cửa sổ khác đã ghi trước; mới là bước 1, dự án và asset vẫn ở IndexedDB; `tests/test_kho.py`

## `assets` · 📦 tài nguyên

📦 Tài nguyên dự án, Võ Lâm G: Menu → Tệp `assets` → `asDialog`; `asLayers` (số frame hiện = không `lh`, không `lip.off`, `linked` = có mảnh layer khác 🎯 gắn vào), `asBgs`, `asPanos`, `asAudio`, `asVideo`, `asFonts`; `asUnused` = nền không frame nào dùng (trừ nền đang xem), nền dài không dùng, layer không hiện ở đâu và không là đích 🎯; `asClean(what)` = 1 `ppSnapStep` (S.bgs/S.panos/S.pp.parts trong histSnap); 🕘 `asBackupNow` = chờ lưu xong + `saveProject` + `histMaybeSnap(pid, true)`; đầu hộp tóm tắt `await pfCheck()` (async!); `tests/test_tai_nguyen.py`

## `mailbox` · 📮 hộp thư, 📱 chế độ gọn

📮 gửi/nhận nhân vật, ảnh; 📱 chế độ gọn — nạp ngay trước `ui/menu.js` vì dùng `lsGet`/`lsSet` của `ai-char.js` lúc nạp

**📮 Gửi / nhận nhân vật tablet ↔ máy tính + 📱 chế độ gọn** (`mailbox.js`, `tests/test_hop_thu.py`): **file nhân vật = ảnh PNG** (hình nhân vật theo dáng ở frame này, cắt sát, vẽ bằng `ppOnlyRoot`) + chunk riêng `fsCh` = `FSC1` + deflate(JSON `{fschar, name, w, h, from, root, parts: [ppPartMeta + png base64 + alts], pose, flat: {x, y}}`) (`fscPack`/`fscRead`, `pngAddChunk`/`pngChunk`, đuôi `.fschar.png`). Là ảnh nên chia sẻ được trên Android (`fscShareFile`: Web Share, không thì `deliverFile`); bị nén mất chunk thì nhập như ảnh. 📤 Gửi = `fscSendDialog` (`#sendBtn`, `#ppSendBtn` tab Mảnh & hình, Menu). Nhận = `fscReceive` → `fscCharDialog`: **vừa mở là tự lưu vào 🧍 Kho nhân vật** (`fscToKho`, cả hình + xương + `pose` lúc gửi trong `rec.pose`, khoá `rx` = `fscRxKey` chống lưu trùng; 🗑 Bỏ thì xoá khỏi kho `charLibRemove`), rồi chọn frame số…, **🧍 Thêm vào frame (còn xương)** = `charAddRec` (áp `rec.pose` từ frame đang xem, nên thêm lại từ kho cũng giữ dáng) + hiện mọi frame / chỉ frame này bằng `ppOffEdit` (1 bước undo), chuyển sang Ghép và chọn layer mới; **🖼 Thành ảnh phẳng** = `floatFromImage` ở lớp Nhân vật/Nền, đặt đúng `flat.x/y`, scale 1. `#mailBtn` hiện cả ngoài chế độ gọn khi có thư (`.hasMail`); Hộp thư có nút 🧍 Kho nhân vật hoặc `fscImageDialog` (✂ Cắt nhân vật = `openImport`, 🖼 Đặt vào frame). 📥 Nhập file = `fscPickFiles` hoặc kéo thả vào cửa sổ. **📤 Xuất từ 🧍 Kho** (Menu → Tệp `fscout` / Xuất `fscout2`, nút 📤 trên mỗi nhân vật + `#chExport`/`#chImport` trong 🧍 Kho, 📮 → 📤 Gửi nhân vật…) = `fscExportDialog(ids)`: chọn nhiều nhân vật trong kho (hoặc nhân vật đang chọn → `fscSendDialog`); `fscPackRec(e, rec)` đóng gói bản ghi kho thành `.fschar.png` (hình = mảnh ở dáng gốc, `t` = `e.t` nên gửi lại cùng phiên bản không lưu trùng), nhiều nhân vật = 1 ZIP `nhan-vat-N.fschar.zip` (`fscExportKho`), 📮 = mỗi nhân vật 1 thư. Nhận ZIP (`fscReceiveZip`/`fscZipChars`, cả kéo thả: bộ thả lọc file nhân vật TRƯỚC `dkDrop`/`mlRoute`) = `fscKhoMany` lưu hết vào kho rồi mở kho; `tests/test_xuat_nhan_vat.py`. **📮 Hộp thư**: thư mục `hop-thu/` trên **nhánh riêng `hop-thu`** của repo ☁ (`mboxEnsure` tạo nhánh từ `main` + file `.keep` để thư mục không bao giờ 404) — không ghi vào `main` nên không làm ☁ đồng bộ dự án chạy lại. Gửi = 1 PUT contents (`mboxSend`, tên `<ms>_<mã máy fs-dev-id>_<tablet|may-tinh>_<tên có dấu>`); máy kia `mboxPoll` mỗi `MBOX_POLL_MS` = 5 s với `If-None-Match` (304 không tốn lượt), thư của máy khác → `#mboxBanner` (Mở / Để sau) + số trên `#mailBadge`; lấy blob `/git/blobs/<sha>`, xử lý xong thì DELETE (`mboxDelete`). Lỗi khi kiểm tra hộp thư (token hết hạn 401, sai repo 404 → hỏi `/repos/<repo>` 1 lần để phân biệt với hộp trống) không im lặng nữa: `mboxFail` → `mboxState.err`, toast 1 lần mỗi lỗi + dòng ⚠ `#mbErr` trong hộp thư; tắt "Nhận thư" thì hộp thư nói rõ. File nhân vật chọn qua 📥 Nhập ảnh (`#imgFile`) cũng đi qua `fscTakeChars` như kéo thả. `mboxDialog` (Menu → 📮): danh sách thư, 🖼 Gửi ảnh sang máy kia, công tắc nhận thư (`fs-mbox`) và **☁ Tự đồng bộ cả dự án** (`fs-sync-auto`, tắt cho máy chỉ dùng để cắt). **📱 Chế độ gọn** (`gonSet`, `body.gon`, localStorage `fs-gon`, Menu → 📱 rồi bấm Bật, nút `#gonExit`): CSS cuối `app.css` ẩn Chọn vùng, Sửa nét, Chữ & FX, Camera, Layer, An toàn, Onion, Nền, AI, Kho hình, dòng frame, tab 🎞 Tạo frame; hiện `.gon-only` (📤 Gửi, 📮 Hộp thư, Đủ công cụ).

## `import-dialog` · nhập ảnh, sửa tay tách nền

Nhập ảnh, sửa tay vùng tách nền

**🧽 Sửa tay vùng tách nền** (trong `openImport`, tab cut/pp/split/cari): `st.ed` (Int8Array, -100 xoá … +100 lấy lại) cộng lên mask tự động qua `edApply(a)` (không sửa `a` vì có cache); cọ `edDab`, undo riêng `st.edUndo/edRedo` (chụp cả mảng), zoom/pan ảnh xem trước bằng CSS transform (`st.vz/vx/vy`, `zoomAt`), toạ độ ảnh lấy từ `getBoundingClientRect`. Chạm 2 ngón = hoàn tác. `tests/test_sua_nen_tay.py`.

## `paper-photo` · 📷 chụp giấy

📷 Chụp hình vẽ trên giấy: Menu → Chèn (`paperPick`, ô file `capture="environment"`) hoặc nút `#impPaper` trong Nhập ảnh → `paperDialog(img)`: 4 chấm góc (`paperDetect` = Otsu + loang vùng sáng từ giữa, góc = cực trị x±y), kéo có kính lúp `paperLoupe`, 🔄 Xoay 90°, 👁 Xem kết quả; `paperWarp` = phối cảnh tự viết (`paperHomo` 8×8, lấy mẫu ngược song tuyến, cỡ `paperSize` ≤ `PAPER_MAX`), `paperClean(cv, k)` chia cho nền giấy ước lượng (sáng nhất mỗi ô, mượt, nội suy) rồi đẩy gần trắng thành trắng; ✓ Tiếp tục → `openImport(canvas)`; không lưu gì; `tests/test_chup_giay.py`

## `psd`

📥 Đọc PSD tự viết: `psdRead(buf)` → `{w, h, layers: [{name, c, hidden}]}` dưới → trên; PSD bản 1, 8 bit RGB/xám, kênh thường + RLE PackBits, tên `luni`, độ rõ lớp, thư mục `lsct` bỏ qua, không có lớp thì lấy ảnh gộp; lỗi → `mlPsdHelp(lý do)`; `tests/test_nhap_psd.py`

## `layer-import` · 📥 nhiều lớp, SVG

📥 Nhập nhiều lớp / SVG / PSD (item `{name, k, blob, off}`: `k` = khoá xếp thứ tự, `off` = lớp ẩn bỏ tích): `mlRoute(files)` được `#imgFile` (multiple, nhận .svg/.zip/.psd) và kéo thả (mailbox.js) gọi trước, trả false khi chỉ 1 ảnh thường (`mlWants`); ZIP qua `readZip`; `mlLoad` = canvas từng lớp + `mlBox`, `mlGuessRole` theo tên; `mlDialog` (`ML = {list, mode: char|layers}`, `[data-mli]` ▲▼, `[data-mlm]`, `#mlFlip`) → `mlApply`: vừa 90% khung, giữ chỗ, `ML_PARENT` theo vai trò, khớp `mlJoint` = giữa chỗ chồng, `tip` = khớp con / `mlFar`, `hard: 1`, `ppPushChar` + `lyrShowNew` (undo tự động); SVG: `svgParse` (DOMParser, KHÔNG innerHTML; `svgPathSubs` + `svgArc`, `svgXform`, `svgRules` cho `<style>`, `svgGrad` → fill chuyển màu của ⬛ Hình) → nét `pk` (+ `cl`/`fill`) vào `f.vec`, `svgImport` = 1 `vecEntry`, báo `skip`/`holes`; Menu → Chèn `layers` = `mlPick`; `tests/test_nhap_nhieu_lop.py`

## `processing` · tách nền, tách nét + màu

tách nền u2netp, tách nét + màu

**🎨 Tách nét + màu** (tab trong Import dialog, `splitLineColor`): nét tối (`inkAlpha`) → lớp Nhân vật, màu gốc từng vùng (Màu phẳng: gom về vài màu chính mỗi vùng) → lớp Màu, lan dưới nét. `floatFromImage(line, col)` đặt cả 2 lớp (floating `cc`/`csnap`). Tab Nhân vật ghép có công tắc Làm sạch (`st.ppClean`). Test48.

## `caricature` · 🤪 biếm hoạ

🤪

**Caricature** (tab 🤪 Biếm hoạ trong Import dialog): `cariFindHead` (tìm cổ từ mask u2netp), `cariToon` (bilateral + k-means + nét DoG), `cariCompose` (đầu to/thân nhỏ/phồng mặt/viền ngoài). Kết quả cache trong `st.cariC`: đổi thanh hình dáng chỉ chạy lại `cariCompose`.

## `gap-fill` · vá khe MI-GAN

vá khe, MI-GAN

## `ai-char` · 🤖 AI nhân vật

🤖

**AI tạo nhân vật** (nút 🤖 AI nhân vật, `aiCharDialog`): gửi ảnh mẫu phong cách (image 1, có sẵn vẽ bằng code `aiStyleRefCanvas` hoặc ảnh người dùng chọn, IndexedDB `ai-style-ref`) + ảnh chụp (photo 2) + câu lệnh tới Gemini `generateContent` (`geminiGenerate`, model mặc định `gemini-2.5-flash-image`). Kết quả lưu IndexedDB `ai-chars`, ✂ Cắt mảnh = `openImport` chế độ Nhân vật ghép. **Key Gemini chỉ nằm trong localStorage `fs-gemini-key`** (gửi qua header `x-goog-api-key`), không bao giờ commit/hardcode, không lưu vào dự án/ZIP. Test dùng API giả (test30).

## `ai-draw` · 🪄 AI vẽ đẹp

🪄 AI vẽ đẹp

**🪄 AI vẽ đẹp** (nút thanh trên + Menu, `aiFxDialog`, mục `🪄 AI vẽ đẹp` trước Import dialog): `clean` làm đẹp nét phác (gửi `aiFrameShot` = Màu + Nhân vật + puppet + vector trên nền trắng, + ảnh mẫu phong cách), `color` chỉ tô màu, `ib` vẽ frame giữa (gửi frame này + frame sau, thêm frame mới = entry `add`). `geminiGenerate` nhận `images: [{label, img}]` + `aspect` (`aiAspect`, 9:16). Kết quả: `aiWhiteMask` (giấy trắng nối viền → trong suốt) → `splitLineColor` → `aiPlace` = `floatFromImage(line, col)` phủ cả frame; `clean` + Thay nét cũ thì xoá Nhân vật/Màu/vector dưới hình nổi (`snap`/`csnap`/`vecBefore` giữ bản cũ cho Huỷ/undo). Test với Gemini giả `tests/test_ai_ve_dep.py`.

## `script-board` · 🤖 kịch bản → phân cảnh

🤖 Từ kịch bản ra bảng phân cảnh: 📁 Dự án → 🤖 Từ kịch bản… / Menu → Tệp → `ksDialog`; bước 1 dán chữ, ✂ `ksSplit` (đoạn cách 1 dòng trống = 1 cảnh, dòng đầu "Tên:" = tên cảnh, giây theo số từ `ksSecFor`) hoặc 🤖 `ksAi` (TUỲ CHỌN, Gemini bằng khoá `fs-gemini-key`, JSON mode, `ksClean` kiểm tra mọi field); bước 2 thẻ `{name, sec, say, text, shot}` sửa được (giá trị đặt qua `.value`, không innerHTML); `ksBuild(cards, 'new'|'end')`: mỗi thẻ = 1 frame đầu cảnh (`f.scene`, `dur`, 1 chữ, ghi chú `f.xn` = góc máy + lời thoại, nhân vật ẩn như + Frame trống), 'end' = `insertFrames` 1 bước undo; `tests/test_kich_ban.py`

## `frame-control` · điều khiển giao diện cho AI

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/ai/frame-control.js`.

## `local-scene` · cầu nối cảnh trong máy

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/ai/local-scene.js`.

## `pose-commands` · lệnh tư thế an toàn

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/ai/pose-commands.js`.

## `video-track` · 🎞 nền video, ghép theo video

nền video, 🎞 ghép theo video

**🎞 Ghép theo video** (nút 🎬 Thêm video hỏi Theo video / Theo frame: `vidAddChoose`; ＋ Video trên dòng 🎚; mục `Video track` trong Video background, `tests/test_ghep_video.py`): cả video giữ nguyên là video. `S.bgVideo.track = 1`, `srcs` = file `{id, name, type, buf, dur}` (lưu blob `m:vs<id>`), `clips` = các đoạn phát nối liền từ 0 s `{id, s, off, len, vol, fit}` (`vtList`/`vtAt`/`vtEnd`/`vtLen`). Dòng 🎞 Video trên cùng của `#atl`: kéo giữa = đổi chỗ (`vtDragMove`), kéo mép = cắt bớt, ✂/🔗/⧉/🗑 dùng chung nút với âm thanh, 🔳 Lấp đầy/Vừa khung, 🔇, ➕ Frame ở vạch đỏ (`vtFrameAtPh`). Mỗi file 1 `<video>` ẩn luôn tắt tiếng (`vt.els`, `vtUse` đặt `bgVid.el`/`bgVid.fit`); tiếng do `scheduleAudio` phát (nên ⚡ Xuất nhanh trộn được); phát: `vtPlayTick` trong `render`; xuất/GIF: `vtSeekAt(t)`. Frame cuối tự kéo dài tới hết video (`vtFitFrames`). Sửa xong gọi `vtAfterEdit` (undo tự động, `vidCopy` trong snapshot). Nền video cũ (1 video lặp, không `track`) vẫn chạy; `vtToTrack` chuyển sang dòng video.

## `pip` · 📺 hình trong hình

📺 Hình trong hình = video nằm TRÊN hình vẽ: `S.pip = {srcs, clips}`, clip `{s, frameId, dt, off, len (giây file), sp tốc độ, vol, x, y (tâm), w, r, rad, bd}` (lưu blob `m:pv<id>`, undo tự động `pipCopy` trong `histSnap`); dòng 📺 của 🎚 (`kind: 'pip'`, kéo/cắt theo tốc độ `pipDragMove`/`pipSplit`/`pipJoin`, nút `#atlAddPip`, `#atlPipSp`/`#atlPipRad`/`#atlPipBd` + `#atlVMute`); mỗi lúc hiện 1 đoạn `pipAt`; đoạn đang chọn ở 🎚 có khung trên khung vẽ (`pipHit`/`pipStart` đầu `startAction`, action `pipmove`/`pipsize`/`piprot`, `fingerActs`); vẽ `pipDraw` trong `drawFrameFx0` ngoài camera dưới chữ + `pipDrawEdit` ở render; phát `pipPlayTick`, xuất `pipSeekAt`; tiếng qua `scheduleAudio` có `playbackRate`; `tests/test_hinh_trong_hinh.py`

## `video-frames` · 🎬 video → frame

🎬 video → frame

**🎬 Video → frame** (🖼 Nền ▾ hoặc Menu, `vidFramesDialog` → `vidFramesMake`): chọn đoạn (từ/tới giây), số khung mỗi giây, Lấp đầy/Vừa khung (`vfDraw`), làm nhạt để đồ theo; mỗi khung thành 1 frame có **nền riêng** chứa ảnh JPEG trong `bg.png` (canvas null, nạp khi xem, `loadedBg`). Thời lượng `vfDur` bám đồng hồ video; tiếng cắt ra WAV (`vfWav`) thành 1 clip giọng (không gắn miệng) bắt đầu ở frame đầu. Dự án chỉ có 1 frame trống thì thay frame đó (`vfBlank`), không thì chèn sau frame đang xem. Tối đa `VF.max` = 300 frame. Hoàn tác qua undo tự động. `tests/test_video_frame.py` (`tests/assets/clip_rgb.webm`). **Giữ nét** (`tests/test_video_net.py`, `tests/assets/clip_sharp.webm`): JPEG chất lượng `VF.q` = 0,92 + `imageSmoothingQuality = 'high'` trong `vfDraw`; video nhỏ hơn khung (vd. video ngang ở Lấp đầy = phóng ×1,8) thì hộp thoại cảnh báo (`vfUpNote`). Xuất video `VX_BITRATE` = 16 Mbps (cả ⚡ nhanh và MediaRecorder). Cache phát `playCacheSize` cao bằng khung trên màn hình (bỏ giới hạn 900 px), vẫn theo `PLAY_BUDGET`. **Vẽ lại frame lỗi** (`tests/test_video_ve_lai.py`): frame chưa từng vẽ không có `png`, nên `ensureLoaded` chạy xong không qua `await`; không được để lại promise cũ trong `o.loading` (trước đây frame bị giải phóng rồi không bao giờ có lại canvas, bút ngừng vẽ tới khi F5).
