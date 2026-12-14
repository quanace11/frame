/* ===== 🎙 Thu giọng ngay trong app (tính năng 20) =====
   Nút 🎙 Thu (`#atlRec` trên dòng Giọng của 🎚, `#fxVoiceRec` tab 🎵 Âm thanh) → recDialog(): xin micro CHỈ lúc bấm
   (getUserMedia; bị từ chối / không có micro / không phải HTTPS → recDenied giải thích bằng modal). Hộp thu nằm dưới đáy
   (`.recOv`, không che khung vẽ). ⏺ Thu: đếm ngược REC.count (3-2-1), rồi phát phim từ frame đang xem (tắt tiếng, trừ khi
   tích "Nghe nhạc khi thu" = cần tai nghe) và ghi PCM (ScriptProcessor → REC.chunks), sóng âm chạy trực tiếp (`recDrawLive`).
   ⏹ Dừng (hoặc phim phát hết) → 🔊 Nghe lại / 🔁 Thu lại / ✓ Dùng. Dùng = WAV 16-bit (`vfWav`) thành 1 clip giọng như
   file nhập (`voiceAdd`, bắt đầu ở frame lúc bấm thu: `frameId`), nên nhép miệng, 🎚 và xuất video dùng ngay; undo tự động. */
const REC = { count: 3, hear: false, chunks: [], sr: 48000, stream: null, ac: null, node: null, src: null, on: false, t0: 0, startId: null, peaks: [] };
function recSupported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && (window.isSecureContext !== false); }
function recDenied(err) {
  const name = err && err.name || '';
  const why = !recSupported() ? 'Trình duyệt này không cho web dùng micro (cần mở app bằng địa chỉ https://, ví dụ bản trên GitHub Pages).'
    : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'Không tìm thấy micro. Cắm tai nghe có micro hoặc kiểm tra micro của máy.'
      : name === 'NotReadableError' ? 'Micro đang bị app khác dùng (cuộc gọi, ghi âm…). Tắt app đó rồi thử lại.'
        : 'Bạn (hoặc trình duyệt) đã chặn micro cho app này.';
  return modal({ title: '🎙 Chưa dùng được micro', html: `<p>${why}</p><p class="lbl">Cách mở lại: chạm biểu tượng ổ khoá / ⓘ cạnh địa chỉ trang → <b>Micrô</b> → <b>Cho phép</b>, rồi bấm 🎙 Thu lần nữa. Trên app đã cài: Cài đặt của máy → Ứng dụng → Chrome → Quyền → Micrô.</p><p class="lbl">Vẫn có thể ghi âm bằng app khác rồi bấm ＋ Giọng để nhập file.</p>`,
    buttons: [{ label: 'Đã hiểu', value: null, primary: true }] });
}
async function recOpenMic() {
  if (!recSupported()) { recDenied(null); return false; }
  try { REC.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { REC.stream = null; recDenied(e); return false; }
  return true;
}
function recCloseMic() {
  recStopNode();
  if (REC.stream) { REC.stream.getTracks().forEach(t => t.stop()); REC.stream = null; }
  if (REC.ac) { try { REC.ac.close(); } catch (e) { /* đã đóng */ } REC.ac = null; }
}
function recStopNode() {
  if (REC.node) { try { REC.node.disconnect(); } catch (e) { /* đã ngắt */ } REC.node.onaudioprocess = null; REC.node = null; }
  if (REC.src) { try { REC.src.disconnect(); } catch (e) { /* đã ngắt */ } REC.src = null; }
}
// start the PCM capture (the microphone is already open)
function recBegin() {
  REC.ac = REC.ac || new (window.AudioContext || window.webkitAudioContext)();
  if (REC.ac.state === 'suspended') REC.ac.resume();
  REC.sr = REC.ac.sampleRate; REC.chunks = []; REC.peaks = [];
  REC.src = REC.ac.createMediaStreamSource(REC.stream);
  REC.node = REC.ac.createScriptProcessor(2048, 1, 1);
  REC.node.onaudioprocess = e => {
    if (!REC.on) return;
    const d = new Float32Array(e.inputBuffer.getChannelData(0)); REC.chunks.push(d);
    let m = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > m) m = a; } REC.peaks.push(m);
  };
  // the node must reach the output to run: through a silent gain, so the mic is not heard twice
  const g = REC.ac.createGain(); g.gain.value = 0; REC.src.connect(REC.node); REC.node.connect(g); g.connect(REC.ac.destination);
  REC.on = true; REC.t0 = performance.now();
}
function recSamples() { const n = REC.chunks.reduce((a, c) => a + c.length, 0), out = new Float32Array(n); let o = 0; for (const c of REC.chunks) { out.set(c, o); o += c.length; } return out; }
function recWav() { const s = recSamples(); return { buf: vfWav({ sampleRate: REC.sr, numberOfChannels: 1, length: s.length, getChannelData: () => s }, 0, s.length / REC.sr), dur: s.length / REC.sr }; }
function recDrawLive(cv) {
  if (!cv) return; const g = cv.getContext('2d'), w = cv.width, h = cv.height, P = REC.peaks, bw = 3, n = Math.floor(w / bw);
  g.clearRect(0, 0, w, h); g.fillStyle = REC.on ? '#e5484d' : '#ffb21e';
  const from = Math.max(0, P.length - n);
  for (let i = from; i < P.length; i++) { const a = Math.min(1, P[i] * 1.6), bh = Math.max(2, a * (h - 4)); g.fillRect((i - from) * bw, (h - bh) / 2, bw - 1, bh); }
}
function recFmt(s) { const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + String(r).padStart(2, '0'); }
async function recDialog() {
  if (REC.ov) return;
  if (playing) stopPlay();
  if (!await recOpenMic()) return;
  const startAt = S.cur; let state = 'idle', cd = 0, timer = 0, take = null, listen = null;
  const html = `<div class="recInfo" id="recInfo">Bấm ⏺ Thu: đếm 3-2-1 rồi phim phát từ frame ${startAt + 1}, bạn nói theo hình.</div>
    <canvas id="recWave" width="600" height="64"></canvas>
    <div class="recRow"><span class="recTime" id="recTime">0:00</span><label class="lbl"><input type="checkbox" id="recHear"${REC.hear ? ' checked' : ''}> 🎧 Nghe nhạc + giọng cũ khi thu (cần tai nghe)</label></div>
    <div class="recBtns"><button class="btn primary" id="recGo">⏺ Thu</button><button class="btn" id="recPlay" hidden>🔊 Nghe lại</button><button class="btn" id="recAgain" hidden>🔁 Thu lại</button><button class="btn primary" id="recUse" hidden>✓ Dùng</button></div>`;
  return modal({ title: '🎙 Thu giọng', html, buttons: [{ label: 'Đóng', value: null }], onOpen: (ov, close) => {
    REC.ov = ov; ov.classList.add('recOv'); ov.querySelector('.dlg').classList.add('recDlg');
    const $r = s => ov.querySelector(s), wave = $r('#recWave'), info = $r('#recInfo'), tm = $r('#recTime');
    const show = () => {
      $r('#recGo').hidden = state === 'done'; $r('#recGo').textContent = state === 'rec' ? '⏹ Dừng' : state === 'count' ? 'Huỷ' : '⏺ Thu';
      $r('#recGo').classList.toggle('dng', state === 'rec');
      ['#recPlay', '#recAgain', '#recUse'].forEach(s => { $r(s).hidden = state !== 'done'; });
      $r('#recHear').disabled = state === 'rec' || state === 'count';
    };
    const tick = () => {
      if (state === 'rec') { tm.textContent = recFmt((performance.now() - REC.t0) / 1000); recDrawLive(wave); if (!playing && REC.chunks.length) stopRec(); }
      timer = requestAnimationFrame(tick);
    };
    const stopListen = () => { if (listen) { try { listen.stop(); } catch (e) { /* đã dừng */ } listen = null; } };
    const startRec = async () => {
      selectFrame(startAt); REC.startId = curFrame().id;
      await startPlay();
      if (!REC.hear) { playStopAudio(); playStopAudio = () => {}; if (bgVid.el) bgVid.el.muted = true; }
      recBegin(); state = 'rec'; info.textContent = `🔴 Đang thu… phim chạy từ frame ${startAt + 1}. Bấm ⏹ Dừng khi nói xong.`; show();
    };
    const stopRec = () => {
      REC.on = false; recStopNode(); if (playing) stopPlay();
      take = recWav(); state = 'done'; show(); recDrawLive(wave);
      info.textContent = take.dur < 0.3 ? 'Bản thu quá ngắn: bấm 🔁 Thu lại.' : `Đã thu ${recFmt(take.dur)}. Nghe lại, thu lại, hoặc ✓ Dùng.`;
      $r('#recUse').disabled = take.dur < 0.3;
    };
    const countdown = () => {
      state = 'count'; cd = REC.count; show();
      const step = () => {
        if (state !== 'count') return;
        if (cd <= 0) { startRec(); return; }
        info.innerHTML = `<span class="recCd">${cd}</span>`; cd--; setTimeout(step, 1000);
      };
      step();
    };
    $r('#recHear').addEventListener('change', e => { REC.hear = e.target.checked; });
    $r('#recGo').addEventListener('click', () => {
      if (state === 'idle') countdown();
      else if (state === 'count') { state = 'idle'; info.textContent = 'Đã huỷ. Bấm ⏺ Thu để bắt đầu lại.'; show(); }
      else if (state === 'rec') stopRec();
    });
    $r('#recAgain').addEventListener('click', () => { stopListen(); take = null; REC.peaks = []; recDrawLive(wave); tm.textContent = '0:00'; countdown(); });
    $r('#recPlay').addEventListener('click', async () => {
      stopListen(); if (!take) return;
      const ac = REC.ac || new AudioContext(); REC.ac = ac;
      try { const ab = await ac.decodeAudioData(take.buf.slice(0)); const s = ac.createBufferSource(); s.buffer = ab; s.connect(ac.destination); s.start(); listen = s; } catch (e) { toast('Không phát lại được bản thu'); }
    });
    $r('#recUse').addEventListener('click', () => {
      stopListen(); if (!take) return;
      const n = voiceClips().length + 1, d = new Date();
      voiceAdd({ name: `🎙 Thu âm ${n} (${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')})`, buf: take.buf, vol: 1, frameId: REC.startId || S.frames[startAt].id });
      waveKey = ''; updateWaves(); fxSyncBar(); scheduleSave(); if (!atlOpen()) atlShow(true);
      toast(`Đã thêm giọng ${n} ở frame ${startAt + 1} — bấm 🗣 Tự nhép miệng theo giọng`, 3500);
      close(null);
    });
    // closing the dialog (Đóng / Esc) always lets the microphone go
    const obs = new MutationObserver(() => { if (!ov.isConnected) { obs.disconnect(); cancelAnimationFrame(timer); stopListen(); state = 'gone'; REC.on = false; if (playing) stopPlay(); recCloseMic(); REC.ov = null; } });
    obs.observe(document.body, { childList: true });
    show(); tick();
  } });
}
$('#atlRec').addEventListener('click', () => recDialog());
$('#fxVoiceRec').addEventListener('click', () => recDialog());
