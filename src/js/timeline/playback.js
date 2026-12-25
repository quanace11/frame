/* ========= Playback ========= */
let playIdx = 0, playTimer = null, playT0 = 0, playFT0 = 0, playAC = null, playStopAudio = () => {};
// preview speed (1, 0.5, 0.25: slow motion to check the movement) and play range ([a, b] from the multi-selected frames, or null = whole film)
var playSpeed = 1, playRange = null, playPreview = false;   // playPreview: a one-off ▶ Xem thử (playRangeOnce) plays once, never loops
const pNow = () => performance.now() * playSpeed;   // virtual clock: all playback times are measured on it, so slow motion keeps everything in step
function playRangeGet() { if (!msel || msel.size < 2) return mkLoopRange(); const idx = S.frames.map((f, i) => msel.has(f.id) ? i : -1).filter(i => i >= 0); return idx.length >= 2 ? [idx[0], idx[idx.length - 1]] : null; }
// voice clips: S.audio.voice is the first one (older projects have only that), S.audio.voices the extra ones (2 players can talk)
const voiceClips = () => { const A = S.audio || {}; return [A.voice, ...(A.voices || [])].filter(Boolean); };
const voiceStart = c => clipFrame(c, 'voice');
// music clips: S.audio.music is the first one (older projects: the only one, starting at 0 s), S.audio.musics the pieces made by ✂ Cắt / ⧉
const musicClips = () => { const A = S.audio || {}; return [A.music, ...(A.musics || [])].filter(Boolean); };
const hasAudio = () => !!(S.audio && (musicClips().length || voiceClips().length || (S.audio.sfx || []).length)) || kxHasBed() || vtHasAudio() || pipHasAudio();
/* --- where a sound clip sits in time (🎚 audio timeline). Each clip is pinned to a frame (voice/sfx: frameId, music: fa; music without
   fa starts at 0 s like before) + dt seconds after that frame starts, so it follows the frame when earlier frames get longer/shorter.
   off = seconds skipped at the start of the file (trim), len = seconds played (missing = to the end of the file). --- */
function clipFrame(c, kind) { const id = kind === 'music' ? c.fa : c.frameId; if (!id) return 0; const i = S.frames.findIndex(f => f.id === id); return i < 0 ? (kind === 'sfx' ? -1 : 0) : i; }
function clipStart(c, kind, T) { const i = clipFrame(c, kind); if (i < 0) return null; T = T || frameStartTimes(); return Math.max(0, (T[i] || 0) + (c.dt || 0)); }
function clipSetStart(c, kind, t, T) {
  T = T || frameStartTimes(); t = Math.max(0, t); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t + 1e-6) i++;
  if (kind === 'music') c.fa = S.frames[i].id; else c.frameId = S.frames[i].id;
  const dt = Math.round((t - T[i]) * 1000) / 1000; if (Math.abs(dt) < 1e-3) delete c.dt; else c.dt = dt;
}
const clipOff = c => c.off || 0;
const srcDurCache = new WeakMap();
function clipSrcDur(c, kind) { if (kind === 'sfx') return SFX[c.kind] ? SFX[c.kind].dur : null; if (!c.buf) return null; const d = srcDurCache.get(c.buf); if (d == null) audioPeaks(c.buf); return d ?? null; }
// seconds this clip plays (null while the file is still being read)
function clipLen(c, kind, srcDur) { const sd = srcDur ?? clipSrcDur(c, kind); if (sd == null) return c.len ?? null; const rest = Math.max(0, sd - clipOff(c)); return c.len != null ? Math.min(c.len, rest) : rest; }
// giải mã tiếng mất một lúc: dừng, phát lại hay lặp trong lúc đó thì lần hẹn cũ phải im, không thì mỗi tiếng kêu 2 lần
let playAudioRun = 0;
// playSync: âm thanh đang kêu thì đồng hồ của nó là chuẩn. Giây phim `pos` rời máy lúc ac.currentTime = t0
let playSync = null;
function playAudioStop() { playAudioRun++; playSync = null; playStopAudio(); playStopAudio = () => {}; }
async function playAudioFrom(i, range = playRange) {
  playAudioStop(); const run = playAudioRun, stale = () => run !== playAudioRun;
  if (!hasAudio() || playSpeed !== 1) return;
  try {
    if (!playAC) playAC = new (window.AudioContext || window.webkitAudioContext)();
    const ac = playAC, T = frameStartTimes(), lead = 0.05;
    if (ac.state === 'suspended') await Promise.race([ac.resume().catch(e => softFail('playback:resume', e)), new Promise(res => setTimeout(res, 400))]);   // loa mới mở cần một lúc; trình duyệt chặn tiếng thì không chờ mãi
    if (stale()) return;
    const stop = await scheduleAudio(ac, ac.destination, T[i], range ? T[range[1] + 1] : T[T.length - 1], lead, stale);
    if (stale()) { stop(); return; }
    playStopAudio = stop; playSync = { ac, t0: ac.currentTime + lead, pos: T[i] };
  } catch (e) { console.error(e); }
}
// giây phim đang nghe thấy (đã trừ độ trễ của loa), null = không có tiếng để theo
function playAudioPos() { const y = playSync; return y && y.ac.state === 'running' ? y.pos + y.ac.currentTime - y.t0 - clamp(y.ac.outputLatency || 0, 0, 0.4) : null; }
// Playback renders every frame to a small canvas first. Keep that cache inside a memory budget (lower
// resolution for long films) and free it a while after playback stops, so RAM doesn't grow forever.
const PLAY_BUDGET = (navigator.deviceMemory && navigator.deviceMemory <= 4 ? 120 : 260) * 1e6;
let playFreeT = null;
function freePlayCache(except) { for (const f of S.frames) if (f.play && f !== except) { f.play.width = 0; f.play.height = 0; f.play = null; f.playKey = ''; } }
// play cache as sharp as the frame on screen (a 900 px cap made playback look blurry on 2× tablet screens); memory budget still wins
function playCacheSize(n) { let ph = Math.min(H, Math.max(320, Math.round(H * vs))); if (pqLv() < 1) ph = Math.max(120, Math.round(ph * pqLv()));   // ⚡ Chất lượng xem thử (preview-quality.js)
  if (PQ.cap) ph = Math.min(ph, Math.round(PQ.cap * H / Math.min(W, H)));
  const perPx = 4 * n * W / H; if (ph * ph * perPx > PLAY_BUDGET) ph = Math.max(1, Math.floor(Math.sqrt(PLAY_BUDGET / perPx))); return ph; }
// A stop, undo or second preview can supersede an asynchronous cache build.
let playGeneration = 0, playPreparing = false;
function cancelPlayBuild() {
  playGeneration++;
  if (playPreparing) { playPreparing = false; playAudioStop(); setSaveState(); }   // tiếng được hẹn ngay trong lúc chuẩn bị: huỷ thì tiếng cũng phải im
}
async function buildPlayCache(range = playing ? playRange : null, generation = playGeneration) {
  const frames = S.frames.slice();
  const stale = () => generation !== playGeneration || S.frames.length !== frames.length;
  clearTimeout(playFreeT); await panoReady();
  if (stale()) return false;
  const a = range ? Math.max(0, range[0] - 1) : 0;
  const b = range ? Math.min(S.frames.length - 1, range[1] + 1) : S.frames.length - 1;
  if (range && !playing) freePlayCache();
  const ph = playCacheSize(b - a + 1), k = ph / H, pw = Math.max(1, Math.round(W * k));
  // đang phát (⚡ Tự hạ) thì dựng từ frame đang chiếu trở đi và nhường máy sau mỗi frame, không thì hình đứng cả giây
  const from = playing ? clamp(playIdx, a, b) : a; let rest = performance.now();
  for (let n = 0; n <= b - a; n++) {
    const i = a + (from - a + n) % (b - a + 1);
    if (performance.now() - rest > (playing ? 6 : 120)) { await new Promise(res => setTimeout(res, 0)); rest = performance.now(); }
    if (stale() || S.frames[i] !== frames[i]) return false;
    const f = frames[i], bg = bgOf(f);
    const live = ppSmoothOn(), key = ghostKey(i) + lookKey(i) + f.ver + ':' + (bg ? bg.id + '.' + bg.ver : '') + ':' + pw + ':' + (S.bgVideo ? 'v' : '') + (live ? 's' : '') + ':q' + pqLv();
    if (f.play && f.playKey === key) continue;
    await ghostLoad(f); await ensureLoaded(f); if (bg) await ensureLoaded(bg);
    if (stale() || S.frames[i] !== f) return false;
    if (!f.play) f.play = makeCanvas(pw, ph); else { f.play.width = pw; f.play.height = ph; }
    const x = f.play.getContext('2d');
    if (S.bgVideo) x.clearRect(0, 0, pw, ph); else { x.fillStyle = '#fff'; x.fillRect(0, 0, pw, ph); }
    if (S.showBg) drawPano(x, f, pw, ph);
    if (bg && bg.canvas) drawBgImg(x, i, bg.canvas, pw, ph);
    drawSpeedLines(x, f, i, pw, ph); drawGlowBack(x, f, i, pw, ph); cwDraw(x, f, i, pw, ph);
    drawCol(x, f, pw, ph); drawGhosts(x, f, pw, ph); if (f.canvas) x.drawImage(f.canvas, 0, 0, pw, ph);
    if (!live && S.pp && S.showPP) { x.save(); x.scale(pw / W, ph / H); drawPuppet(x, f.pp, f.lip); x.restore(); }
    if (!live && f.vec && f.vec.length) { x.save(); x.scale(pw / W, ph / H); drawVec(x, f.vec); x.restore(); }
    f.playKey = key; if (n % 6 === 5) scrubDraw();   // green ticks grow while the cache builds
  }
  scrubDraw();
  return !stale() && frames.every((f,i)=>S.frames[i] === f);
}
async function startPlay() {
  if (playing) { stopPlay(); return; }
  if (stroke) strokeEnd(); commitFloating(); motionClose(); rigClose();
  $('#saveState').textContent = 'Đang chuẩn bị phát…';
  const generation = ++playGeneration, preview = !!playRangeOnce, range = playRangeOnce || playRangeGet();
  playRangeOnce = null;
  playPreparing = true;
  let ready; const at = range && (S.cur < range[0] || S.cur > range[1]) ? range[0] : S.cur;
  // chuẩn bị xong hết (dựng hình, giải mã tiếng, mở loa) rồi đồng hồ phát mới bắt đầu
  try {
    ready = await buildPlayCache(range, generation);
    if (ready && generation === playGeneration) {
      await playAudioFrom(at, range); const p = playAudioPos();
      if (p != null) await new Promise(res => setTimeout(res, clamp((frameStartTimes()[at] - p) * 1000, 0, 500)));
    }
  }
  finally { if (generation === playGeneration) { playPreparing = false; setSaveState(); } }
  if (generation !== playGeneration) return;
  if (!ready || (range && (!S.frames[range[0]] || !S.frames[range[1]]))) { playAudioStop(); return; }
  playing = true; playPreview = preview; playRange = range; trSrc = playTrSrc;
  step.last = 0; step.tot = null; playIdx = at;
  playT0 = pNow() - Math.max(frameStartTimes()[at], playAudioPos() ?? 0) * 1000;
  if (playRange) toast(`Phát đoạn frame ${playRange[0] + 1}–${playRange[1] + 1}` + (S.loop && !playPreview ? ' (lặp)' : ''), 1600);
  if (playSpeed !== 1) toast(`Phát chậm ${playSpeed === 0.5 ? '½' : '¼'}× (tắt tiếng) — bấm 1× để về tốc độ thật`, 2200);
  if (vtOn()) vtPlayTick(frameStartTimes()[playIdx], playSpeed);
  else if (S.bgVideo && bgVid.ready) { const v = bgVid.el; try { v.currentTime = bgVideoTimeAt(playIdx); v.playbackRate = playSpeed; } catch (e) { softFail('playback:69', e); } v.muted = !S.bgVideo.audio || playSpeed !== 1; v.volume = S.bgVideo.vol ?? 0.7; v.play().catch(() => {}); }
  $('#playBtn span').textContent = 'Dừng'; $('#playHint').hidden = false; $('#app').classList.add('playing');
  step();
}
// Hình luôn tính từ đồng hồ (playT0), không cộng dồn setTimeout: máy chậm thì bỏ bớt hình chứ phim không dài ra và không lệch tiếng
const PLAY_EPS = 0.002, PLAY_DRIFT = 0.06;   // giây: hẹn giờ kêu sớm chút xíu / lệch tiếng quá chừng này thì chỉnh theo tiếng
function step() {
  if (!playing) return;
  const T = frameStartTimes(), n = S.frames.length, a = playRange ? playRange[0] : 0, last = playRange ? Math.min(playRange[1], n - 1) : n - 1;
  const now = performance.now(); if (step.last) pqTick(now - step.last, step.want); step.last = now;
  if (step.tot != null && step.tot !== T[n] && playIdx < n) { playT0 = pNow() - T[playIdx] * 1000; playSync = null; }   // đổi thời lượng trong lúc phát: đi tiếp từ hình này
  step.tot = T[n];
  const heard = playAudioPos();
  if (heard != null && playIdx <= last && Math.abs(heard - (pNow() - playT0) / 1000) > PLAY_DRIFT) playT0 = pNow() - Math.max(heard, T[playIdx]) * 1000;
  let pos = (pNow() - playT0) / 1000;
  if (playIdx > last || pos + PLAY_EPS >= T[last + 1]) {
    if (!S.loop || playPreview || !(T[last + 1] > T[a])) { stopPlay(); return; }
    const span = T[last + 1] - T[a], k = Math.max(1, Math.floor((pos + PLAY_EPS - T[a]) / span)); playT0 += k * span * 1000; pos -= k * span;
    playIdx = a; while (playIdx < last && T[playIdx + 1] <= pos + PLAY_EPS) playIdx++;
    playAudioFrom(playIdx); if (S.bgVideo && bgVid.ready && !vtOn()) { try { bgVid.el.currentTime = bgVideoTimeAt(playIdx); } catch (e) { softFail('playback:81', e); } }
  } else while (playIdx < last && T[playIdx + 1] <= pos + PLAY_EPS) playIdx++;
  playCanvas = S.frames[playIdx].play; playFT0 = playT0 + T[playIdx] * 1000;
  S.frames.forEach((g, i) => g.el && g.el.classList.toggle('playing', i === playIdx));
  requestRender(); scrubDraw();
  step.want = Math.max(0, (T[playIdx + 1] - pos) * 1000 / playSpeed); playTimer = setTimeout(step, step.want);
}
function stopPlay() {
  cancelPlayBuild();
  playing = false; trSrc = null; playRange = null; clearTimeout(playTimer); playCanvas = null; pipPauseAll(); if (vtOn()) { vtPauseAll(); setTimeout(() => bgVideoSync(true), 0); } else if (bgVid.el) { try { bgVid.el.playbackRate = 1; } catch (e) { softFail('playback:86', e); } bgVid.el.pause(); bgVid.el.muted = true; setTimeout(() => bgVideoSync(true), 0); } playAudioStop(); if (playAC) { try { playAC.close(); } catch (e) { softFail('playback:86', e); } playAC = null; }
  clearTimeout(playFreeT); playFreeT = setTimeout(() => { if (!playing) freePlayCache(); }, 45000);
  $('#playBtn span').textContent = 'Phát'; $('#playHint').hidden = true; $('#app').classList.remove('playing');
  S.frames.forEach(g => g.el && g.el.classList.remove('playing'));
  requestRender(); scrubDraw();
}

// a button of the Ghép panel / Dòng layer pressed while playing: stop first, so the pose change shows (and lands on the frame on screen)
['#ppbar', '#lg'].forEach(sel => { const el = $(sel); if (el) el.addEventListener('pointerdown', e => { if (playing && e.target.closest('button, input, select, canvas')) stopPlay(); }, true); });
