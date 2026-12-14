/* ===== 🎚 Âm lượng theo thời gian + 🔉 tự hạ nhạc khi có lời (tính năng 21) =====
   Mỗi đoạn nhạc / giọng / tiếng động có `fi` (to dần, giây từ đầu đoạn) và `fo` (nhỏ dần, giây trước cuối đoạn): kéo 2 chấm
   trắng ở 2 góc trên của đoạn đang chọn trên 🎚 (`auFadeHit`, mode `fi`/`fo` trong atlDragMove). Field nằm trên clip nên lưu +
   undo tự động như `vol`. `S.audio.duck = {on, lv}` (nút `#atlDuck` + `#atlDuckLv` trên 🎚): nhạc hạ xuống lv × âm lượng ở chỗ
   giọng đang nói (`auSpeech`: đỉnh sóng `peaksOf` > AU_SPEAK, nối chỗ ngắt < 0,35 s), hạ trước 0,25 s, lên lại sau 0,4 s.
   MỘT hàm `auEnvPts(kind, c, len, duck)` = các điểm [giây trong đoạn, hệ số] dùng chung cho: vẽ đường âm lượng đè lên sóng
   âm (atlDraw → `auDrawEnv`) và hẹn gain trong `scheduleAudio` (`auGain`) — nên ▶ Phát, ⚡ Xuất nhanh và quay thường nghe
   giống nhau. */
const AU_SPEAK = 0.12, AU_GAP = 0.35, AU_DUCK_IN = 0.25, AU_DUCK_OUT = 0.4;
const AU_DUCK_LV = [[0.5, 'Hạ ít'], [0.3, 'Hạ vừa'], [0.15, 'Hạ nhiều']];
const auSpk = new WeakMap();
// speech spans of a file, in file seconds, from its normalized peaks (same numbers when drawing and when playing)
function auSpeechFromPeaks(pk) {
  const out = []; let a = -1, lastOn = -1;
  for (let i = 0; i <= pk.length; i++) {
    const on = i < pk.length && pk[i] > AU_SPEAK;
    if (on) { if (a < 0) a = i; else if ((i - lastOn) / PEAK_HZ > AU_GAP) { out.push([a / PEAK_HZ, (lastOn + 1) / PEAK_HZ]); a = i; } lastOn = i; }
  }
  if (a >= 0) out.push([a / PEAK_HZ, (lastOn + 1) / PEAK_HZ]);
  return out.filter(([s, e]) => e - s >= 0.08);
}
function auSpeech(buf, decoded) {
  if (!buf) return null; if (auSpk.has(buf)) return auSpk.get(buf);
  const pk = decoded ? peaksOf(decoded) : audioPeaks(buf); if (!pk) return null;
  const sp = auSpeechFromPeaks(pk); auSpk.set(buf, sp); return sp;
}
const auDuckOn = () => !!(S.audio && S.audio.duck && S.audio.duck.on);
const auDuckLv = () => (S.audio && S.audio.duck && S.audio.duck.lv) || 0.3;
// timeline spans (seconds) where some voice clip is talking; `dec` = Map buf → decoded AudioBuffer (playback) or null (drawing)
function auDuckSpans(T, dec) {
  if (!auDuckOn()) return null;
  const out = [];
  for (const c of voiceClips()) {
    const st = clipStart(c, 'voice', T); if (st == null) continue;
    const sp = auSpeech(c.buf, dec && dec.get(c.buf)); if (!sp) continue;
    const off = clipOff(c), len = clipLen(c, 'voice'); if (len == null) continue;
    for (const [a, b] of sp) { const s = Math.max(a, off), e = Math.min(b, off + len); if (e > s) out.push([st + s - off, st + e - off]); }
  }
  out.sort((p, q) => p[0] - q[0]);
  const m = []; for (const s of out) { const l = m[m.length - 1]; if (l && s[0] <= l[1] + AU_GAP) l[1] = Math.max(l[1], s[1]); else m.push([...s]); }
  return m;
}
function auFade(c, len) {
  let fi = Math.max(0, +c.fi || 0), fo = Math.max(0, +c.fo || 0);
  if (fi + fo > len) { const k = len / (fi + fo); fi *= k; fo *= k; }
  return { fi, fo };
}
// the volume curve of one clip: [[t in clip seconds 0..len, factor 0..1]]; st = clip start on the timeline (for ducking)
function auEnvPts(kind, c, len, st, duck) {
  const { fi, fo } = auFade(c, len), ts = new Set([0, len]);
  if (fi > 0) ts.add(fi); if (fo > 0) ts.add(len - fo);
  const ds = kind === 'music' && duck ? duck.map(([a, b]) => [a - st, b - st]).filter(([a, b]) => b + AU_DUCK_OUT > 0 && a - AU_DUCK_IN < len) : [];
  for (const [a, b] of ds) for (const t of [a - AU_DUCK_IN, a, b, b + AU_DUCK_OUT]) if (t > 0 && t < len) ts.add(t);
  if (!fi && !fo && !ds.length) return null;
  const lv = auDuckLv();
  const at = t => {
    let k = 1; if (fi > 0 && t < fi) k *= t / fi; if (fo > 0 && t > len - fo) k *= Math.max(0, (len - t) / fo);
    for (const [a, b] of ds) {
      let d = 1;
      if (t >= a && t <= b) d = lv; else if (t > a - AU_DUCK_IN && t < a) d = 1 - (1 - lv) * (t - (a - AU_DUCK_IN)) / AU_DUCK_IN; else if (t > b && t < b + AU_DUCK_OUT) d = lv + (1 - lv) * (t - b) / AU_DUCK_OUT;
      k *= d;
    }
    return k;
  };
  return [...ts].sort((p, q) => p - q).map(t => [t, at(t)]);
}
function auEnvAt(pts, t) {
  if (!pts) return 1; if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, ka] = pts[i - 1], [b, kb] = pts[i]; return b > a ? ka + (kb - ka) * (t - a) / (b - a) : kb; }
  return pts[pts.length - 1][1];
}
// schedule a gain node: the source starts at `when` (context time) from clip time `skip`
function auGain(g, vol, pts, when, skip) {
  if (!pts) { g.gain.value = vol; return; }
  g.gain.setValueAtTime(vol * auEnvAt(pts, skip), when);
  for (const [t, k] of pts) if (t > skip) g.gain.linearRampToValueAtTime(vol * k, when + (t - skip));
}
// 🎚 draw: the volume line over the wave, and the 2 fade dots of the selected clip
function auDrawEnv(x, o, a, b, y, hh, sel, duck, dotsOnly) {
  if (o.kind === 'video' || o.kind === 'pip') return;
  const vol = o.c.vol ?? (o.kind === 'music' ? 0.6 : o.kind === 'sfx' ? 0.9 : 1), pts = auEnvPts(o.kind, o.c, o.len, o.st, duck);
  const yy = k => y + 4 + (1 - Math.min(1, k * Math.min(1, vol))) * (hh - 8);
  x.save(); x.strokeStyle = '#ffffffd0'; x.lineWidth = 1.5; x.beginPath();
  if (dotsOnly) { /* line already drawn under the name */ } else if (!pts) { x.moveTo(a, yy(1)); x.lineTo(b, yy(1)); } else pts.forEach(([t, k], i) => { const px = a + t * atl.pps; if (i) x.lineTo(px, yy(k)); else x.moveTo(px, yy(k)); });
  if (!dotsOnly) x.stroke();
  if (sel) {
    const { fi, fo } = auFade(o.c, o.len);
    for (const px of [a + fi * atl.pps, b - fo * atl.pps]) { x.beginPath(); x.arc(px, y + 5, 5, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = '#15171d'; x.lineWidth = 1.5; x.stroke(); }
  }
  x.restore();
}
// a fade dot under the finger (only on the selected clip, top strip)
function auFadeHit(px, py) {
  const o = atlSel && atlFind(atlSel); if (!o || o.kind === 'video' || o.kind === 'pip' || o.load) return null;
  const y = o.y + 3; if (py < y - 6 || py > y + 11) return null;   // only the top strip: lower down the edges still trim
  const a = atlX(o.st), b = atlX(o.st + o.len), { fi, fo } = auFade(o.c, o.len), xi = a + fi * atl.pps, xo = b - fo * atl.pps;
  const di = Math.abs(px - xi), dO = Math.abs(px - xo);
  if (Math.min(di, dO) > 14) return null;
  return { o, mode: di <= dO ? 'fi' : 'fo' };
}
function auFadeDrag(g, dt) {
  const c = g.o.c, len = g.len0;
  if (g.mode === 'fi') { const v = clamp(g.fi0 + dt, 0, Math.max(0, len - (+c.fo || 0))); if (v < 0.02) delete c.fi; else c.fi = Math.round(v * 100) / 100; }
  else { const v = clamp(g.fo0 - dt, 0, Math.max(0, len - (+c.fi || 0))); if (v < 0.02) delete c.fo; else c.fo = Math.round(v * 100) / 100; }
}
function auDuckSync() {
  const o = atlSel && atlFind(atlSel), f = document.getElementById('atlFade');
  if (f) { f.disabled = !o || o.kind === 'video' || o.kind === 'pip'; f.classList.toggle('on', !!(o && (o.c.fi || o.c.fo))); }
  const b = document.getElementById('atlDuck'), s = document.getElementById('atlDuckLv'); if (!b) return;
  b.classList.toggle('on', auDuckOn()); s.value = String(auDuckLv()); s.disabled = !auDuckOn();
}
function auDuckSet(on, lv) {
  S.audio = S.audio || {}; const d = S.audio.duck || {};
  S.audio.duck = { on: on ?? !!d.on, lv: lv ?? d.lv ?? 0.3 };   // a new object every time: the undo snapshot keeps the old one
  auDuckSync(); atlChanged(on === true ? '🔉 Nhạc tự nhỏ lại khi có giọng nói' : on === false ? 'Đã tắt tự hạ nhạc' : '');
}
{
  const s = document.getElementById('atlDuckLv');
  s.innerHTML = AU_DUCK_LV.map(([v, n]) => `<option value="${v}">${n} (${Math.round(v * 100)}%)</option>`).join('');
  document.getElementById('atlFade').addEventListener('click', () => {   // quick 1 s fade in + out (or off again)
    const o = atlSel && atlFind(atlSel); if (!o || o.kind === 'video' || o.kind === 'pip') return;
    if (o.c.fi || o.c.fo) { delete o.c.fi; delete o.c.fo; atlChanged('Đã bỏ to/nhỏ dần'); return; }
    const d = Math.round(Math.min(1, o.len / 3) * 100) / 100; o.c.fi = d; o.c.fo = d;
    atlChanged('〰 To dần lúc vào, nhỏ dần lúc ra · kéo 2 chấm trắng để chỉnh');
  });
  document.getElementById('atlDuck').addEventListener('click', () => auDuckSet(!auDuckOn()));
  s.addEventListener('change', () => auDuckSet(undefined, +s.value));
  auDuckSync();
}
