# Frame Studio — hướng dẫn cho Claude / người cùng làm

Web app vẽ và làm hoạt hình (Shorts 9:16) trên tablet. PWA trên GitHub Pages: https://quanace11.github.io/frame/
Chủ dự án: Quan (frontend dev, nói tiếng Việt). **Toàn bộ chữ trên giao diện viết bằng tiếng Việt**, dễ hiểu cho người mới.

**Đọc thêm khi cần, đừng đọc hết:**
- Sửa / thêm giao diện: bắt buộc theo `docs/ui-rules.md`. Việc cần làm: `docs/ROADMAP.md`.
- **Trước khi sửa một tính năng:** đọc mục của nó trong `docs/tinh-nang/` (tên hàm, field lưu, bẫy, test). Mỗi mục là `` ## `tên-file` ``; tìm bằng `grep -rn 'tên' docs/tinh-nang` rồi chỉ đọc mục đó, đừng mở cả file.

## Cấu trúc repo
```
src/index.html        khung trang + danh sách <link css> / <script src="js/…"> theo THỨ TỰ chạy
src/css/              app.css (giao diện), fonts.css (font Bangers base64)
src/js/<nhóm>/*.js    mỗi file = 1 tính năng (bảng cuối trang)
vendor/ models/       onnxruntime-web, model tách nền + vá hình; chép ra GỐC của dist/ nên URL không đổi
tools/kho/            máy chủ kho chạy trên máy Windows (app + kho + giọng NH12), xem docs/kho.md
tools/build.py        src/ → dist/ (index.html, sw.js, manifest, icons). tools/lint/ = ESLint
tests/                Playwright (python) + run_all.py; tests/assets/ = tệp mẫu
.github/workflows/    pages.yml (đăng app khi push main), tests.yml (lint + test mỗi PR)
dist/                 bản build, KHÔNG commit
```
- **Các file JS chung 1 phạm vi script**: build nối chúng thành một `<script>`. Không dùng `import/export`; code chạy ngay khi nạp chỉ được dùng thứ khai báo ở file đứng trước. File mới = thêm 1 dòng `<script>` vào `src/index.html`.
- Vì chung phạm vi, mỗi tính năng có tiền tố riêng (`kb…`, `fg…`). `grep` tiền tố và class CSS trước khi đặt tên mới.
- `src/index.html` không mở trực tiếp được: build rồi mở `dist/`.

## Quy trình làm việc
```bash
python3 tools/build.py --check    # build + kiểm tra cú pháp
node tools/lint/lint.mjs          # lint phải sạch (lần đầu: npm ci --prefix tools/lint)
python3 tests/run_all.py          # build + toàn bộ test, 4 test song song (-j 1 nếu máy yếu; hoặc: run_all.py test5 test22)
```
- Cài: `pip install -r requirements.txt` và Chrome (đặt `CHROME=/đường/dẫn` nếu `run_all.py` không tự tìm thấy). Windows: `py` thay `python3`. Trong test luôn gọi `sys.executable`, không viết cứng `'python3'`.
- Làm trên nhánh `feat/…` / `fix/…`, mở PR; **Action "Tests" phải xanh** mới merge. `main` luôn build được. Push `main` = tự đăng app (khoảng 1 phút), app đã cài tự báo bản mới.
- Chỉ commit `src/`, `tests/`, `docs/`, `tools/`. **Không commit `index.html`/`sw.js` đã build**, không commit lại model không đổi.
- Test chạy trên `dist/` (`--no-build` để bỏ qua build); ảnh + log lỗi ở `tests/out/`. `tests/test_smoke_tour.py` = nghiệm thu nhanh mọi công cụ, tab, mục Menu.
- Test mới: `tests/test_<tên>.py` (không đánh số), theo mẫu `tests/test21.py`: header ROOT/DIST/ASSETS/OUT/CHROME, `http.server` ở **một cổng riêng chưa test nào dùng** (`cwd=DIST`), dòng cuối in `ERR []`. Chạm vào bảng có tab thì thêm init script xoá class `.tabhide` (xem test22).
- **Tài liệu:** thêm / đổi tính năng thì viết chi tiết vào mục của nó trong `docs/tinh-nang/`. Ở đây chỉ thêm tên file + vài chữ vào bảng cuối trang. File này nạp vào mọi phiên làm việc nên giữ khoảng 15 KB.

## Ràng buộc quan trọng
- **App là một file, chạy offline**: không CDN, không thêm thư viện / bundler.
- **Không vẽ hay nhúng nhân vật, logo, tác phẩm có bản quyền**, kể cả người thật. Asset trong Kho hình vẽ bằng code và là thiết kế gốc.
- **Ưu tiên tablet:** Pointer Events (lực nhấn, chống chạm lòng bàn tay); 2 ngón = zoom / dời / xoay, chạm 2 ngón = hoàn tác, 3 ngón = làm lại; nút tối thiểu 42–44 px; chạy cả màn ngang và dọc. Chi tiết: `toolbar`, `input` trong `giao-dien.md`.
- **Không dùng `alert`/`confirm`**: dùng `modal()`, `toast()`, `progress()`.
- **Không để `catch {}` rỗng**: lỗi nhỏ cố ý bỏ qua thì `catch (e) { softFail('tên-file:dòng', e); }`.
- **Bộ nhớ:** frame và nền bị giải phóng theo LRU. Luôn `await ensureLoaded(f)` trước khi đọc `f.canvas`, và `await ensureLoaded(bgOf(f))` trước khi đọc nền của frame không phải frame đang xem.
- **Undo:** thay đổi pixel và nét vector phải tự `pushEntry(...)` (pixel ghi `bytes`; puppet dùng `ppEntry`/`ppEdit`; gộp nhiều việc thành 1 bước = `ppSnapStep`). Thay đổi nhẹ (frame, tư thế, chữ, camera, âm thanh, mảnh…) chỉ cần `scheduleSave()` là có undo tự động. Đừng sửa object hay canvas của mảnh tại chỗ: tạo cái mới để snapshot giữ được bản cũ. Chi tiết: `undo` trong `nen-tang.md`.
- **Lưu trữ (3 chỗ lưu):** field mới của frame thì thêm vào `H_FKEYS`, `saveProject`/`loadProject` và xuất / nhập ZIP; field của mảnh puppet thì thêm vào `ppPartMeta`. Field trỏ tới id mảnh khác thì đổi id ở cả `charLibStore`/`charAddRec`/`cmApplyRec`. `tests/test_tuong_thich.py` báo field bị quên. Không ghi đè `tests/assets/tuong_thich_v*.zip`. Chi tiết: `persistence` trong `du-an.md`.
- **Chép frame chỉ qua `frameCopyOf(s0, run)`** + `insertFrames(at, added)`; tự tạo frame kiểu riêng thì ít nhất gọi `lipCopy` + `lookCopy`, nếu không sẽ mất hiệu ứng hoặc nhân vật nhảy về chỗ cũ.
- **Khoá / token** (Gemini, GitHub) chỉ ở localStorage: không commit, không vào dự án / ZIP / repo.
- **API cho AI ngoài:** lệnh ghi hỏi MỘT hàm `apiBusy()` + câu báo `API_BUSY` (char-views-api.js). Mọi `modal()` / `progress()` đều là `.ov` nên bảng mới tự được tính, không khai báo thêm; hộp tiến độ chờ chính lệnh API thì gọi `progress(chữ, true)` (`tests/test_api_bao_ban.py`).
- **Bảng / hộp thoại mới:** ít nhất 1 test chạm nút thật (`pg.tap`), không chỉ gọi hàm bằng `evaluate`; mẫu `tests/test_nut_bang_moi.py`.
- **Chờ lưu:** `createProject` / `openProject` trả `false` khi bài cũ chưa lưu được: test phải kiểm tra giá trị trả về.
- **API `window.FrameStudio…`** là hợp đồng với AI bên ngoài: không đổi tên id khớp, `R3_DOF`, id đòn.

## Bản đồ module
Tên file trong `src/js/<thư mục>/`, chi tiết ở `docs/tinh-nang/<tên>`. "`x` -ui -api" = `x.js`, `x-ui.js`, `x-api.js`.

| Tài liệu | Thư mục | File |
|---|---|---|
| `nen-tang.md` | core/ render/ app/ | `basics` `$`, `S`, settings, `softFail` · `objects` frame, nền, nạp lười · `view` zoom, xoay, 🪞 lật khung · `undo` `pushEntry`, undo tự động · `edits` lưu, ảnh nhỏ · `render` vẽ màn hình, vùng an toàn · `init` · `pwa` cập nhật, 📲 cài app |
| `ve.md` | draw/ select/ vector/ rig/ | `strokes` bút, cỡ, độ đậm · `brush-cursor` ⭕ vòng cỡ bút · `paint-fx` 🖌 tô khoanh, miết, làm mờ · `fill` đổ màu, hút màu · `auto-colour` 🪄 tô theo frame trước · `draw-aids` 📏 trợ giúp vẽ · `reference` 👻 ảnh mờ đồ theo · `shapes` ⬛ hình · `bez-pen` ✒ bút Bézier · `lasso` chọn vùng, hình nổi · `warp` 🫳 kéo uốn · `place` đặt trước / sau · `xbox` ⬚ khung 8 chấm · `tween` 🎞 chuyển động hình nổi · `clipboard` · `vector` lớp Nét, Sửa nét · `stroke-width` 🖌 độ dày nét · `vec-knife` ✂ dao cắt, nối, gộp hình · `motion` tạo chuyển động nét · `morph` 🔀 biến hình nét · `trace` ảnh → nét · `snap` 🧲 hút nét · `pixel-to-vec` · `rig` xương cho nét vector |
| `timeline.md` | timeline/ | `timeline` dòng frame, chép frame · `playback` ▶ phát đúng giờ · `delete-all` · `multi-select` · `animate-tools` fps, thanh tua, ✨ vẽ giữa · `exposure` 📋 bảng thời gian · `scenes` 🎬 cảnh · `structure` 🗂 phim, tập, hồi, shot · `flipper` ◀ n/N ▶ · `transport` ⏯ nút phát · `preview-quality` ⚡ chất lượng xem thử · `markers` 🏷 mốc, 🔁 vùng lặp · `speed-ramp` 🐢 quay chậm · `milestones` ⏱ mốc đòn đánh `f.nh` |
| `am-thanh.md` | audio/ | `waveform` · `audio-timeline` 🎚 dòng âm thanh · `beats` 🥁 nhịp nhạc · `record` 🎙 thu giọng · `volume` to / nhỏ dần, tự hạ nhạc · `subtitles` 💬 phụ đề từng chữ · `voice-lip` 🗣 nhép miệng theo giọng · `sfx-suggest` 🔊 gợi ý tiếng động · `beat-cuts` 🥁 xếp cảnh theo nhịp · `dialogue` 🎭 thoại + diễn xuất · `role-lines` 🎭 thoại theo vai · `voice-change` 🎤 đổi giọng · `voice-clean` 🎙 làm sạch giọng · `voice-n1` 🎧 giọng N1, `voice-api` API giọng cho AI · `sound-kit` 🔊 kho tiếng đánh nhau |
| `nhan-vat.md` | puppet/ | `puppet` mảnh, khớp, `drawPuppet`, uốn mềm, đường đi · `keyframes` tween, ease, 🌊 phát mượt · `ease-curve` 📈 đồ thị tốc độ · `key-time` ⏱ co dãn, lặp keyframe · `smart-tween` 🪄 nội suy thông minh · `gait` 🚶 bước đi · `ik` IK, ⇄ gập · `body-reach` cả thân với theo · `balance` ⚖ cân bằng · `joint-limits` 📐 giới hạn góc, 📌 ghim · `limb-depth` 🧊 tay ra trước / sau · `attach` 🎯 gắn theo, nhìn theo · `switch-ring` 🎭 vòng đổi hình · `auto-alive` 😌 tự sống động · `secondary` 🎐 chuyển động phụ · `perf-capture` 🎬 diễn trực tiếp · `physics` ⚙ thả rơi · `crowd` 🏟 đám đông · `gag-deform` 🤪 biến dạng hài · `jiggle` 🫨 rung 1 chỗ · `body-warp` 🫠 uốn mềm cả người · `motion-trail` 💨 vệt chuyển động · `motion-path` 〰 quỹ đạo · `poses` tư thế mẫu · `pose-lib` 🧘 thư viện tư thế · `gestures` cử chỉ · `move-bank` 📚 kho động tác · `motion-lib` 🎬 thư viện chuyển động · `move-chain` 🔗 chuỗi động tác · `joint-control` 🎛 điều khiển khớp bằng lệnh · `motion-check` 🩺 kiểm tra chuyển động · `motion-overlay` 👁 lớp xem kiểm tra · `symbols` ⭐ symbol |
| `tao-nhan-vat.md` | puppet/ | `hand-cut` ✂ cắt bộ phận · `rig-studio` 🦴 xưởng ghép xương · `rig-assemble` 🧍 tự ghép thành người · `rig-check` 🩺 kiểm tra xương · `joint-gaps` 🧪 thử dáng khó · `joint-edit` 🔧 sửa khớp · `part-paint` ✎ vẽ lại mảnh · `shape-guard` 🛡 bảo vệ hình · `soft-bones` 🦴 xương mềm · `draw-rig` ✏️ xưởng vẽ xương · `bone-moves` 🎬 chuyển động cho xương · `bone-dyn` 🌀 xương lắc theo · `char-acts` 🎭 hành động · `smart-bones` 🧠 xương thông minh · `char-lib` 🧍 kho nhân vật · `char-master` 📋 hồ sơ gốc · `char-sets` 👕😀 bộ đồ, biểu cảm · `char-styles` 🎨 màu nhân vật · `part-lib` 🧩 kho bộ phận · `kit` ⚽ cầu thủ mẫu · `kit-maker` 👕 áo đấu · `logo-wrap` 🏷 dán logo · `hand-lib` -ui ✋ kho bàn tay · `pose-swap` -art -ui -api 🎭 hình thay thế |
| `layer.md` | puppet/ | `layers` 🗂 layer, ⬚ cả nhóm, ảnh → layer · `layer-timeline` 🗂 dòng layer · `layer-folders` 📁 thư mục, 🔦 chỉ mình tôi · `box-scope` 🔗 sửa cho nhiều frame · `layer-mask` 🎭 mặt nạ · `z-depth` 🎥 độ sâu layer · `blend` 🔀 hoà trộn · `align` 📐 căn, chia đều · `color-fx` 🎨 màu theo bản thể · `stand-out` 🌑 bóng, ⬜ viền |
| `goc-3d.md` | puppet/ | `char-views` -api 🔄 góc nhân vật R1 · `char-view-links` liên kết góc khi chép / xoá · `char-view-turn` 🔄 quay người · `rig-joints` -auto -ui -api 🦴 liên kết khớp R2 · `rig-calib` -ui -api 📐 hiệu chuẩn R2.5 · `rig-cal-report` báo cáo · `rig-cal-turn` xoay thử 360° · `rig3d` -apply -ui -api 🧊 xương 3D R3 · `camera3d` -ui 🎥 camera 3D · `camera-fight-api` API camera + đánh nhau 3D |
| `danh-nhau.md` | puppet/ | `fight-choreo` 🥋 biên đạo 2D · `fight-rhythm` 🥁 nhịp · `hit-react` 💢 phản ứng trúng đòn · `multi-fight` 👥 đánh nhiều người · `grapple` 🤝 nắm, túm, kéo · `face-to` 👀 đối mặt · `qinggong` 🕊 khinh công, 🥢 đạo cụ · `move-lib` 📜 thư viện chiêu · `blade-contact` -ui 🗡 kiếm và va chạm · `motion-events` 🔔 hụt, chạm thép, đặt chân · `weapon-trail` ⚔ vệt vũ khí · `fight3d` -ui 🥋 đánh nhau 3D · `fight-ground` -rig -ui -api 🦶 R4 + R5 · `air-fight` -rig -ui -api 🕊 không chiến R8 · `fight-director-api` 🤖 cửa chung cho AI · `stance-panel` -ui 🥋 bảng chọn thế · `beat-pair` -ui 🥢 ghép hai vai · `hit-choice` -ui 🥢 tự chọn phản ứng · `transition-panel` ⏱ khoảng chuyển · `stage` 🏟 sân khấu `lip.stg` · `stage-forest` 🎋 rừng trúc · `stage-break` 💥 trúc gãy · `stage-blast` 🔮 chưởng lực · `stage-fx` -api 🍃 lá, bụi, ánh sáng · `stage-paint` 🖼 nền tranh nhiều lớp · `emitter` 🍂 hạt từ hình · `k1-test` 🧪 bài kiểm tra · `k2-test` · `k3-test` · `motion-sample` 🤺 bài thử của Codex |
| `hieu-ung.md` | fx/ assets/ scenes/ | `text-camera` chữ, camera, SFX · `fonts` ⭐ font riêng · `speech-bubbles` 💬 bong bóng thoại · `infographics` 📊 đồ hoạ thông tin · `my-styles` 💾 kiểu của tôi · `gag-sound` 🤡 âm thanh hài · `cam-follow` 🎯 camera bám · `director` 🎬 đạo diễn camera · `fight-director` cỡ cảnh đánh nhau · `fight-vfx` -paint -ui -api 🐉 nội lực · `fight-cam` máy quay trận đấu · `transitions` 🎞 chuyển cảnh · `look` 🌈 hiệu ứng · `ghost` 👻 bóng mờ lướt · `bg-blur` 🌫 mờ nền · `pano` 🌄 nền dài · `glow` ✨ lóe sáng · `fire` 🔥 vệt lửa · `particles` 🌧 mưa, tuyết, confetti · `ball-gags` ⚽ bóng, combo, 📸 paparazzi · `fx-clear` 🧹 gỡ hiệu ứng · `asset-lib` 🎨 kho hình · `anim-fx` hiệu ứng động · `martial-fx` ⚔ hiệu ứng chiến đấu · `gag-face` 😜 biểu cảm hài · `props` 🗡 đạo cụ · `scene-lib` 🏞 nền vẽ sẵn |
| `xuat.md` | export/ | `video-fast` ⚡ WebCodecs + mp4Mux · `cover` 📸 ảnh bìa · `logo` 🏷 logo kênh · `motion-blur` 💨 nhoè · `export-formats` MP4, GIF, PNG · `aspect` 📐 nhiều tỉ lệ · `preflight` ✅ kiểm tra trước khi xuất · `range` ✂ xuất một đoạn · `sprite` 🧩 sprite sheet · `svg-export` · `alpha-video` 🫥 video trong suốt · `lottie` · `loop` 🔁 vòng lặp · `timelapse` ⏩ quá trình vẽ · `quality` fps, độ nét, từng cảnh · `brand` 🏷 kênh của tôi |
| `du-an.md` | project/ import/ image/ ai/ video/ | `martial-profile` 📜 hồ sơ võ học · `projects` · `custom-size` 📐 cỡ khung · `templates` 🧩 dự án mẫu, bảng phân cảnh · `sync` ☁ đồng bộ GitHub · `machine-sync` ☁ đồ dùng theo máy · `persistence` IndexedDB · `zip` · `export-import` ZIP dự án · `history` 🗑 thùng rác, 🕘 bản trước · `storage` 📊 dung lượng máy · `store` 🏠 kho trên máy · `assets` 📦 tài nguyên · `mailbox` 📮 hộp thư, 📱 chế độ gọn · `import-dialog` nhập ảnh, sửa tay tách nền · `paper-photo` 📷 chụp giấy · `psd` · `layer-import` 📥 nhiều lớp, SVG · `processing` tách nền, tách nét + màu · `caricature` 🤪 biếm hoạ · `gap-fill` vá khe MI-GAN · `ai-char` 🤖 AI nhân vật · `ai-draw` 🪄 AI vẽ đẹp · `script-board` 🤖 kịch bản → phân cảnh · `frame-control` điều khiển giao diện cho AI · `local-scene` cầu nối cảnh trong máy · `pose-commands` lệnh tư thế an toàn · `video-track` 🎞 nền video, ghép theo video · `pip` 📺 hình trong hình · `video-frames` 🎬 video → frame |
| `giao-dien.md` | ui/ | `input` cử chỉ, phím tắt · `toolbar` · `pickers` bảng màu, bút, ⭐ màu hay dùng · `tool-groups` nhiều công cụ 1 ô · `options-bar` thanh tuỳ chọn · `side-panel` bảng bên 3 tab · `props-panel` hàng Thuộc tính `propsFor` · `library` 📚 kho chung · `history-list` 🕘 lịch sử thao tác · `modal` · `panel-tabs` · `wizard` 🚀 làm nhanh · `icons` `uiIcon` · `menu` `MENU_GROUPS` · `shortcuts` ⌨ phím tắt `SC_LIST` · `desktop` 🖱 chế độ máy tính · `personalize` 🖐 cá nhân hoá · `replace-all` 🔁 thay hàng loạt · `find` 🔎 `FEATURES`, 🎓 bài học · `ref-board` 📌 ảnh tham khảo · `studio` Studio loạt phim |
