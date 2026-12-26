# Âm thanh, thoại, nhép miệng

Thư mục: `src/js/audio/`. Mỗi mục là một file JS; chỉ đọc mục cần dùng.

## `waveform`

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/audio/waveform.js`.

## `audio-timeline` · 🎚 dòng âm thanh

🎚 dòng âm thanh

**🎚 Dòng âm thanh** (nút 🎚 Âm thanh ở thanh frame, `#atl`, `S.atlOpen`, `tests/test_dong_am_thanh.py`): mọi nhạc/giọng/tiếng động là 1 đoạn trên 3 dòng (Nhạc/Giọng/Tiếng động, chồng nhau thì thêm hàng), có sóng âm. Vị trí đoạn: ghim vào frame (`frameId`; nhạc dùng `fa`, thiếu = bắt đầu 0 s như bản cũ) + `dt` giây, nên đổi thời lượng frame trước thì đoạn đi theo; `off` = bỏ qua đầu file, `len` = độ dài phát. Luôn dùng `clipStart`/`clipSetStart`/`clipOff`/`clipLen`/`musicClips()` (nhạc thêm ở `S.audio.musics`). Kéo giữa = dời (🧲 hút vào đầu frame, vạch đỏ, nhịp, mép đoạn khác), kéo mép = cắt bớt, ✂ Cắt tại vạch đỏ (`atlSplit`), 🔗 Nối (`atlJoin`: 2 mảnh liền nhau cùng file thì gộp, không thì kéo sát), ⧉, 🗑, âm lượng từng đoạn; chụm 2 ngón = zoom. Hoàn tác qua undo tự động (`atlDrag` làm `histBusy`). Các mảnh cùng file dùng chung 1 blob khi lưu (`aref`). `scheduleAudio` (giải mã HẾT các file trước rồi mới hẹn giờ mọi đoạn trên cùng 1 đồng hồ, để đoạn chồng nhau phát trộn đúng lúc; ＋ Nhạc lần 2 thêm đoạn nhạc ở frame đang xem chứ không thay nhạc cũ, `tests/test_am_chong_nhau.py`), nhép miệng, vạch nhịp (`musicBeats` đã dời theo đoạn nhạc đầu) đều đọc các field này.

**🎤 Nhiều giọng**: `S.audio.voice` = giọng 1 (tương thích bản cũ), `S.audio.voices[]` = giọng thêm; luôn dùng `voiceClips()`/`voiceStart(c)`. Mỗi giọng có `mouth` (id mảnh Miệng của nhân vật nói, `voiceMouth`). Nhép miệng ghi `f.lip.m = {mouthId: 0|0.5|1}` (bản cũ `f.lip.pid/lv` vẫn vẽ được). Lưu: blob `m:v<id>`.

## `beats` · 🥁 nhịp nhạc

🥁 nhịp nhạc

**🥁 Nhịp nhạc** (tab Âm thanh, như CapCut tự bắt nhịp): `musicBeats()` (cache theo buffer nhạc, `beatsFromSamples`: onset 2 dải → tempo bằng tự tương quan → pha) → vạch vàng trên sóng âm (`updateWaves`). `beatSnap` (🎯 frame sau vào đúng nhịp gần nhất), `beatFit(a, b, per)` (mỗi frame = ½/1/2/4 nhịp). Đổi `f.dur` → undo tự động. `tests/test_chu_dong.py` (cả 3 tính năng).

## `record` · 🎙 thu giọng

🎙 Thu giọng: nút `#atlRec` dòng Giọng của 🎚 + `#fxVoiceRec` tab 🎵, `recDialog` xin micro chỉ khi bấm (`recOpenMic`, lỗi → `recDenied` giải thích), hộp `.recOv` dưới đáy không che khung; đếm `REC.count` rồi `startPlay` từ frame đang xem (tắt tiếng trừ ô 🎧 `REC.hear`) + ghi PCM `recBegin` (ScriptProcessor → `REC.chunks`, `REC.peaks` = sóng trực tiếp); ⏹ / phim hết → Nghe lại · Thu lại · ✓ Dùng = `vfWav` → `voiceAdd({frameId})` như file nhập (undo tự động); đóng hộp luôn nhả micro `recCloseMic`; `tests/test_thu_giong.py` dùng micro giả của Chrome

## `volume` · to / nhỏ dần, tự hạ nhạc

🎚 To/nhỏ dần + 🔉 Tự hạ nhạc: clip có `fi`/`fo` = giây to dần/nhỏ dần (kéo 2 chấm trắng góc trên đoạn đang chọn `auFadeHit`/`auFadeDrag`, nút 〰 `#atlFade`; ✂ Cắt bỏ `fo` nửa trái, `fi` nửa phải), `S.audio.duck = {on, lv}` (object mới mỗi lần đổi, `#atlDuck`/`#atlDuckLv`): `auSpeech` tìm chỗ có lời từ đỉnh sóng (`peaksOf`), `auDuckSpans` theo dòng thời gian; MỘT hàm `auEnvPts` cho đường âm lượng vẽ trên 🎚 (`auDrawEnv`) và gain trong `scheduleAudio` (`auGain`, giọng giải mã trước nhạc); `tests/test_am_luong.py`

## `subtitles` · 💬 phụ đề từng chữ

Chưa có ghi chú riêng: xem chú thích đầu file `src/js/audio/subtitles.js`.

## `voice-lip` · 🗣 nhép miệng theo giọng

🗣 Nhép miệng theo âm thanh giọng, không cần lời thoại: nút `#fxLip` → `fxLipSync` = `vlDialog` (👄 5 hình / 🔉 3 mức cũ = `fxLipSyncLvl`, ô Chia frame dài, localStorage `fs-vlip`); `vlAnalyze` mỗi 10 ms = RMS + đổi dấu + F1/F2 từ đường bao LPC bậc 12 (~11 kHz, `vlLpc`/`vlPeaks`), `vlShapes`: lặng/chỗ tụt ngắn = closed, âm gió = e, F1 cao = open, F1+F2 thấp = o, F2 cao = e, còn lại half (ngưỡng co theo trung vị formant của giọng); `vlFrames` mỗi frame: ngậm ≥ 40% thì closed, không thì hình to nhất, gộp hình lẻ 1 frame (trừ closed); `vlRun` = 1 `ppSnapStep`: thêm frame 0,1 s nếu giọng dài hơn phim, `dlSplit`, ghi `f.lip.m[id miệng]` như `dlLip`; `tests/test_nhep_mieng_giong.py`

## `sfx-suggest` · 🔊 gợi ý tiếng động

🔊 Gợi ý tiếng động: nút `#atlSuggest` trên 🎚 → `sgRun` = `sgScan()` chạy `SG_SRC` = các hàm trả `[{i, dt, kind}]` (thêm nguồn = thêm 1 hàm): 🦶 `sgSteps` (đầu mút ống chân đi xuống tới chân thấp nhất, SFX mới `step`), ⚽ `sgBall` (đoạn 🔥 `f.fire`: đầu = `kick`, rơi rồi bật lên = `bonk`), 🎞 `sgTrans` (`tr`/`tre` không có `snd` = `whoosh` trước chỗ nối), ✨ `sgText` (đầu đoạn chữ `an` pop/drop/zoom/spin), 💥 `sgShake` (đầu đoạn `shake`, `cam.hit`); bỏ chỗ đã có tiếng trong 0,15 s. Gợi ý `SG.list` chỉ trong bộ nhớ, không phát/lưu: `atlClips` thêm `ghost: 1` (`sgClips`), `atlDraw` → `sgDrawOne` (nét đứt), chạm = `sfxPreview` + chọn, vuốt dọc = bỏ (`sgDown`/`sgUp` trong pointer của 🎚), thanh `#sgBar` ✓ Giữ / ✕ Bỏ / ✓ Nhận tất cả (`sgAccept` = clip SFX thường, 1 entry `sfxadd`); `pfAudible` bỏ qua ghost; `tests/test_goi_y_tieng_dong.py`

## `beat-cuts` · 🥁 xếp cảnh theo nhịp

🥁 Xếp cảnh theo nhịp: `bcPlan(o)` đi từ đầu phim, điểm cắt cuối mỗi cảnh (`sceneList`, + hết phim nếu `o.end`) tới nhịp gần nhất của `beatGrid` mà cảnh chỉ đổi ≤ `o.max`; `bcDurs` chia lại `dur` các frame trong cảnh cùng tỉ lệ (không thêm/xoá frame); `bcDialog` (nút `#beatCuts` tab 🎵, Menu → Sửa) bảng cũ → mới, ✓ = `bcApply` 1 bước `ppSnapStep` rồi phát thử; `atlSnapT` đặt `atl.beatHit` khi hút vào nhịp → `bcBeatHitDraw` làm vạch sáng; `tests/test_cat_canh_theo_nhip.py`

## `dialogue` · 🎭 thoại + diễn xuất

🎭 Thoại + diễn xuất, Võ Lâm D1–D3: cần `S.audio.subs` của 💬 Phụ đề (`dlWords` = chữ theo giây phim). `dlVowel` = vần chính tiếng Việt (bỏ dấu thanh, giữ â ă ê ô ơ ư, qu/gi là phụ âm đầu) → `open`/`half`/`o`/`e`, m/b/p/ph/v đầu = 22% đầu ngậm, m/p cuối = 20% cuối ngậm (`dlShapeAt`, `dlShapeTime`); `dlLip` ghi `f.lip.m[id miệng]` = số hoặc TÊN hình (`o`, `e`): `swLipV` tìm hình cùng tên (`swIdx`), không có thì `dlNum` → mức há (cả trong `lipOpen` của `drawPuppet`). `dlSplit` chia frame > 140 ms lúc nói thành ~0,1 s (`frameCopyOf(…, true)`, camera/rung/chớp chỉ mảnh đầu, `tre` sang mảnh cuối). `dlMood` từ khoá không dấu (`DL_KW`) + ?! → `DL_MOODS`; `dlFaces(rid)` = bộ 😀 `p.sets` k face theo tên hoặc hình lớp ✏️ (`sw`), `dlMoodApply` từ đầu câu tới hết câu + 0,3 s, sau câu cuối về Bình thường. `dlRun` = 1 `ppSnapStep` rồi phát đoạn nói. 📄 `dlSrt`/`dlSrtExport`: câu của phụ đề, không có thì đoạn chữ trên phim (theo `id`). Nút `#dlBtn` sau `#fxLip`, Menu `dialog`/`srt`; `tests/test_thoai_dien_xuat.py`

## `role-lines` · 🎭 thoại theo vai

🎭 Thoại theo vai, Frame VL E2: nút `#rlBtn` sau `#dlBtn` / 🔎 → `rlDialog` (1 hàng mỗi đoạn `voiceClips()`: Vai, Biểu cảm đầu câu, ✋ Sửa miệng bằng tay, lời) → `rlRun({split, rows})` = 1 `ppSnapStep` (lựa chọn ghi vào clip TRONG bước: `c.rid` vai, `c.say`, `c.fs` bộ 😀 đặt bằng `setPut` của char-sets.js nếu có, `c.lk` khoá); chỉ clip có vai + mảnh Miệng của vai đó mới kích miệng (`rlMouth` không đoán), mỗi miệng lấy hình từ câu của chính nó (`vlFrames`), ghi `f.lip.m` + dấu `f.lip.ma[id miệng] = id clip`, frame đầu sau câu = ngậm; `rlPrune` (gọi đầu `histCheck`) trả frame có dấu mà clip không còn phủ (`rlOver`, cùng luật khi ghi) về ngậm, nên dời/xoá câu không để mốc mồ côi và cùng 1 bước undo; `tests/test_vl_e2.py`

## `voice-change` · 🎤 đổi giọng

🎤 Đổi giọng: nút `#atlVoiceFx` trên 🎚 khi chọn đoạn giọng (`vcSel`, `vcSync` trong `atlSync`) → `vcDialog`: `VC_KINDS` Gốc/Trẻ con/Ông già/Sóc chuột/Robot/Trong hang + Mức + ▶ Nghe thử (`vcPlay`); xử lý TRƯỚC thành WAV mới (`vcRender` trên mẫu mono `vcDecode`, `vcPitch` = dịch cao độ giữ độ dài bằng 2 đầu đọc trễ răng cưa, `vcReverb` comb + all-pass, `vcWav` qua `vfWav`); `vcApply` thay clip bằng object MỚI (`vcReplace`, undo tự động): `buf` mới, `src0` = file gốc (blob `m:v0<id>` / `m:voice0` trong persistence.js), `vfx = {k, a}`; kiểu khác luôn làm từ `src0`, Gốc = lấy lại `src0`; ZIP mang cả `buf` lẫn `src0`; `tests/test_doi_giong.py`

## `voice-clean` · 🎙 làm sạch giọng

🎙 Làm sạch giọng: nút `#atlVoiceClean` cạnh 🎤 (`vclSync` trong `atlSync`) → `vclDialog` 3 ô `VCL_OPTS`: 🔊 `vclLevel` (nén nhẹ + RMS lời nói về −20 dB, đỉnh ≤ −1 dB), 🤫 `vclGate` (cổng ồn: nền = phân vị 10% RMS 20 ms, dưới ~2,5× nền còn 15%), ✂ `vclTrim` (chỉ đổi `off/len` + `clipSetStart` để lời nói giữ đúng chỗ); ▶ Trước/Sau; `vclApply` = object clip mới qua `vcReplace` (undo tự động), `src0` = file gốc, `vcl = {l, n, t}`; 🎤 đổi kiểu/Gốc làm từ `src0` nên bỏ `vcl`; `tests/test_lam_sach_giong.py`

## `voice-n1` + `voice-api` · 🎧 giọng N1, API giọng cho AI

🎧 Giọng N1 cho giọng đọc phim, `docs/giong-n1.md`: nút `#atlVoiceN1` trên 🎚 → `vnDialog`; mọi số ở `VN_N1` (đo từ file mẫu Quan chọn, đừng đổi tuỳ ý); `vnStretch` = PSOLA tự viết (nhanh 1,1 lần + cao nửa cung, giữ chất giọng), `vnTone` = lọc + nén + −16,2 LUFS; `vnApply` = object clip mới, `src0` = file gốc, `vn: 'n1'`, clip NGẮN hơn nên `vnRetime` đổi `off/len` + giờ phụ đề, 🎤 đổi giọng / Gốc trả lại bằng `vcUnN1`; API cho AI `window.FrameStudioVoice` (`addVoice({audio: base64, say})` tự nối câu). App không tạo giọng từ chữ và không giữ token dịch vụ giọng; tiền tố `vn`/`VN`; `tests/test_giong_n1.py`

## `sound-kit` · 🔊 kho tiếng đánh nhau

🔊 Kho tiếng, Frame VL E4: bộ tiếng của dự án `S.audio.kit = {id, name, sync, ap, dk, g: {nhóm: {f, vol, pan, dt, mute, on}}, files: [{id, name, buf}], ref}` (object MỚI mỗi lần đổi qua `kxSet`/`kxSetG` → undo tự động; lưu blob `m:k<id>`/`m:kref`, ZIP tự mang); 12 nhóm `KX_G` (nền rừng, thoại, gió, áo, vũ khí, tụ lực, phóng, đỡ, trúng, gãy, chạm đất, lướt), nhóm không có tệp = tiếng tổng hợp `kx*` trong `GS_SYN`; 🥋 `kxFight(events)` (từ `fcApply`, cả mốc không toạ độ khi tắt Căn điểm chạm, điểm đoán `kxGuessPt`) = 1 clip SFX mỗi va chạm `{kx, ev, vlImpact, sp, fl, x, y}`: tiếng, rung (`FrameFightDirector.windows`), tia lửa `kxDraw` và chớp `kxFlash` cùng đọc mốc frameId + dt nên dời clip là dời cả bốn; né/hụt = chỉ tiếng lướt; 🏟 `kxSyncStage` (chưởng, trúc gãy, chạm sàn) clip `src: 'stage'`; trong `scheduleAudio`: `kxClip` (tệp/âm lượng/hướng/lệch ms), `kxDlgVol`, `kxBeds` (nền lặp, hạ dưới thoại theo `dk`), `kxOut` (limiter chỉ khi có bộ tiếng); `kxCheck` báo tệp thiếu, cảnh vẫn mở; bản phối mẫu `ref` chỉ nghe so sánh (`kxRefPlay`), không vào bản xuất; bộ theo máy IDB `snd-kits`/`snd-kit:<id>`; `kxDialog` (nút `#kxBtn`, Menu → Chèn `sndkit`); `tests/test_vl_e4.py`
