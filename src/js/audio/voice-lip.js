/* ===== 🗣 Nhép miệng theo âm thanh giọng (5 hình) =====
   Không cần lời thoại: đọc file giọng từng ô 10 ms (`vlAnalyze`): âm lượng RMS, tỉ lệ đổi dấu (âm gió s/x/ch) và 2 formant
   F1/F2 (đặc trưng nguyên âm) từ đường bao LPC bậc 12 trên tín hiệu thu về ~11 kHz (Levinson-Durbin, tìm đỉnh của 1/|A|
   trên lưới tần số; không cần giải nghiệm đa thức). Mỗi ô → hình (`vlShape`): lặng = closed; chỗ tụt tiếng ngắn giữa 2 chỗ
   có tiếng (m, b, p) = closed; âm gió = e; F1 cao = open (a); F1 thấp + F2 thấp = o (o, u); F2 cao = e (e, i); còn lại = half.
   Ngưỡng F1/F2 co theo giọng (trung vị formant của cả clip so với giọng chuẩn, kẹp 0,85–1,3) nên giọng trẻ con vẫn đúng.
   Mỗi frame lấy hình nặng nhất (theo âm lượng) của các ô trong frame (`vlFrames`); hình chỉ 1 frame mà 2 bên giống nhau
   thì gộp vào bên cạnh (chống nháy), trừ closed (m/b/p phải thấy được). Ghi `f.lip.m[id miệng]` như 🎭 (`dlLip`): số 0/0,5/1
   hoặc tên hình `o`/`e` → `swLipV`. Frame dài > 140 ms trong lúc nói chia thành ~0,1 s (`dlSplit`); giọng dài hơn phim thì
   thêm frame 0,1 s (`ppAddFramesTo`). Tất cả = 1 bước hoàn tác (`ppSnapStep`).
   Nút 🗣 Tự nhép miệng (`fxLipSync`) mở `vlDialog`: 👄 5 hình (mới) / 🔉 3 mức (cũ, theo âm lượng), ô Chia frame dài;
   nhớ ở localStorage `fs-vlip`. */
const VL_SR = 11025, VL_HOP = 0.01, VL_WIN = 0.025, VL_ORD = 12;
const VL_KINDS = { shape: '👄 5 hình (theo âm)', lvl: '🔉 3 mức (theo độ to)' };
let VL = { k: 'shape', split: true };
try { const o = JSON.parse(localStorage.getItem('fs-vlip') || 'null'); if (o) VL = { ...VL, ...o }; } catch (e) { softFail('voice-lip:15', e); }
function vlKeep() { try { localStorage.setItem('fs-vlip', JSON.stringify(VL)); } catch (e) { softFail('voice-lip:16', e); } }
// mono samples → ~11 kHz (box average, enough for formants below 4 kHz)
function vlDown(data, sr) {
  const k = Math.max(1, Math.round(sr / VL_SR)), n = Math.floor(data.length / k), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < k; j++) s += data[i * k + j]; out[i] = s / k; }
  return { x: out, sr: sr / k };
}
// LPC coefficients a[0..p] (a[0] = 1) by Levinson-Durbin
function vlLpc(w, p) {
  const n = w.length, R = new Float64Array(p + 1);
  for (let l = 0; l <= p; l++) { let s = 0; for (let i = l; i < n; i++) s += w[i] * w[i - l]; R[l] = s; }
  if (R[0] <= 1e-12) return null; R[0] *= 1.0001;
  let a = new Float64Array(p + 1); a[0] = 1; let E = R[0];
  for (let i = 1; i <= p; i++) {
    let acc = R[i]; for (let j = 1; j < i; j++) acc += a[j] * R[i - j];
    const k = -acc / E, b = a.slice(); for (let j = 1; j < i; j++) b[j] = a[j] + k * a[i - j]; b[i] = k; a = b; E *= 1 - k * k; if (E <= 0) return null;
  }
  return a;
}
// peaks of the LPC envelope 1/|A(f)| between 200 and 3500 Hz, low → high
function vlPeaks(a, sr) {
  const N = 240, f0 = 150, f1 = 3600, env = new Float64Array(N);
  for (let q = 0; q < N; q++) {
    const w = 2 * Math.PI * (f0 + (f1 - f0) * q / (N - 1)) / sr; let re = 0, im = 0;
    for (let j = 0; j < a.length; j++) { re += a[j] * Math.cos(w * j); im -= a[j] * Math.sin(w * j); }
    env[q] = 1 / Math.max(1e-9, re * re + im * im);
  }
  const out = [];
  for (let q = 1; q < N - 1; q++) if (env[q] > env[q - 1] && env[q] >= env[q + 1]) out.push(f0 + (f1 - f0) * q / (N - 1));
  return out.filter(f => f >= 200 && f <= 3500);
}
// one entry per 10 ms: { t (s in file), e (rms), z (zero-cross rate), f1, f2 }
function vlAnalyze(data, sr) {
  const { x, sr: s2 } = vlDown(data, sr), hop = Math.round(VL_HOP * s2), win = Math.round(VL_WIN * s2), out = [];
  const ham = new Float64Array(win); for (let i = 0; i < win; i++) ham[i] = 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (win - 1));
  const w = new Float64Array(win);
  for (let st = 0; st + win <= x.length; st += hop) {
    let e = 0, z = 0;
    for (let i = 0; i < win; i++) { const v = x[st + i]; e += v * v; if (i && (v >= 0) !== (x[st + i - 1] >= 0)) z++; w[i] = (v - (i ? 0.97 * x[st + i - 1] : 0)) * ham[i]; }
    const r = { t: (st + win / 2) / s2, e: Math.sqrt(e / win), z: z / win, f1: 0, f2: 0 };
    const a = vlLpc(w, VL_ORD), pk = a ? vlPeaks(a, s2) : [];
    const F1 = pk.find(f => f >= 220 && f <= 1100); if (F1) { r.f1 = F1; r.f2 = pk.find(f => f > F1 + 250 && f >= 600) || 0; }
    out.push(r);
  }
  return out;
}
// shape of every 10 ms window: closed / half / open / o / e
function vlShapes(A) {
  if (!A.length) return [];
  const es = A.map(r => r.e).sort((p, q) => p - q), ref = Math.max(1e-4, es[Math.floor(es.length * 0.95)]);
  const loud = A.map(r => r.e >= ref * 0.1);
  const v1 = [], v2 = []; A.forEach((r, i) => { if (loud[i] && r.z < 0.3 && r.f1) { v1.push(r.f1); if (r.f2) v2.push(r.f2); } });
  const med = a => a.length ? a.slice().sort((p, q) => p - q)[a.length >> 1] : 0;
  const k1 = Math.min(1.3, Math.max(0.85, med(v1) ? med(v1) / 560 : 1)), k2 = Math.min(1.3, Math.max(0.85, med(v2) ? med(v2) / 1500 : 1));
  return A.map((r, i) => {
    if (!loud[i]) return 'closed';
    let mx = 0; for (let j = Math.max(0, i - 8); j <= Math.min(A.length - 1, i + 8); j++) mx = Math.max(mx, A[j].e);
    if (r.e < mx * 0.3) return 'closed';   // short dip between sounds: m, b, p
    if (r.z >= 0.3) return 'e';            // hiss: s, x, ch (teeth show)
    return vlShape(r.f1 / k1, r.f2 / k2);
  });
}
function vlShape(f1, f2) {
  if (!f1) return 'half';
  if (f1 >= 650) return 'open';
  if (f2 && f2 >= 1800 && f1 < 560) return 'e';
  if (f1 < 500 && f2 && f2 < 1150) return 'o';
  return 'half';
}
// shape per frame for one clip: array (null = not inside the clip), plus the loudness used to merge clips
function vlFrames(A, sh, T, st, off, len) {
  const n = T.length - 1, out = new Array(n).fill(null), en = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const a = T[i] - st + off, b = T[i + 1] - st + off; if (b <= off || a >= off + len) continue;
    const wgt = {}; let tot = 0, cnt = 0, shut = 0;
    A.forEach((r, j) => { if (r.t < a || r.t >= b || r.t < off || r.t > off + len) return; const s = sh[j]; cnt++; tot += r.e; if (s === 'closed') shut++; else wgt[s] = (wgt[s] || 0) + r.e; });
    if (!cnt) { const j = A.findIndex(r => r.t >= (a + b) / 2); out[i] = j >= 0 ? sh[j] : 'closed'; continue; }
    // lips shut for ≥ 40% of the frame (pause, m/b/p) win; otherwise the loudest shape
    out[i] = shut >= cnt * 0.4 || !Object.keys(wgt).length ? 'closed' : Object.entries(wgt).sort((p, q) => q[1] - p[1])[0][0]; en[i] = tot;
  }
  // no one-frame flicker: a lone open shape between two equal OPEN neighbours joins them. A lone closed stays (m/b/p),
  // and a lone open between two closed stays too: that is a short syllable, merging it shut the mouth for whole lines
  const was = out.slice();
  for (let i = 1; i < n - 1; i++) if (was[i] && was[i] !== 'closed' && was[i - 1] && was[i - 1] !== 'closed' && was[i - 1] === was[i + 1] && was[i] !== was[i - 1]) out[i] = was[i - 1];
  return { out, en };
}
const VL_NUM = { closed: 0, half: 0.5, open: 1 };
function vlVal(s) { return s in VL_NUM ? VL_NUM[s] : s; }
// decode every voice clip once
async function vlDecode() {
  const ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 44100, 44100), out = [];
  for (const c of voiceClips()) {
    const m = voiceMouth(c); if (!m) continue;
    if (!S.frames.some(f => f.id === c.frameId)) c.frameId = S.frames[S.cur].id;
    let b; try { b = await decodeAB(ac, c.buf); } catch (e) { softFail('voice-lip:106', e); continue; }
    srcDurCache.set(c.buf, b.duration); const A = vlAnalyze(b.getChannelData(0), b.sampleRate);
    out.push({ c, m, dur: b.duration, A, sh: vlShapes(A) });
  }
  return out;
}
// main: o = { split } → { n frames changed, added, mouths }
async function vlRun(o) {
  const D = await vlDecode(); if (!D.length) return null;
  let n = 0, na = 0; const mouths = new Set(D.map(d => d.m.id));
  await ppSnapStep(async () => {
    let added = [], T = frameStartTimes();
    const span = D.map(d => { const st = clipStart(d.c, 'voice', T); return [st, st + clipLen(d.c, 'voice', d.dur)]; });
    const end = Math.max(...span.map(s => s[1]));
    if (end - T[S.frames.length] > 0.05) { const k = Math.ceil((end - T[S.frames.length]) / 0.1); added = await ppAddFramesTo(S.frames.length + k, () => 100); added.forEach(f => { f.ppKey = false; }); T = frameStartTimes(); }
    if (o.split) for (const s of span) added.push(...await dlSplit(s[0], s[1]));
    T = frameStartTimes();
    const best = new Map();   // mouth id → { out, en }
    for (const d of D) {
      const r = vlFrames(d.A, d.sh, T, clipStart(d.c, 'voice', T), clipOff(d.c), clipLen(d.c, 'voice', d.dur)), cur = best.get(d.m.id);
      if (!cur) { best.set(d.m.id, r); continue; }
      r.out.forEach((s, i) => { if (s != null && (cur.out[i] == null || r.en[i] > cur.en[i])) { cur.out[i] = s; cur.en[i] = r.en[i]; } });
    }
    S.frames.forEach((f, i) => {
      let ch = false; const m = { ...((f.lip && f.lip.m) || {}) };
      for (const [id, r] of best) { const s = r.out[i]; if (s == null) continue; const v = vlVal(s); if (m[id] !== v) { m[id] = v; ch = true; } }
      if (!ch) return;
      f.lip = { ...(f.lip || {}), m }; delete f.lip.pid; delete f.lip.lv; f.ver++; queueThumbFor(f); n++;
    });
    na = added.length; return { addedFrames: added };
  });
  return { n, na, mouths: mouths.size };
}
// 🗣 button: choose the kind, then run
async function vlDialog() {
  const clips = voiceClips(); if (!clips.length) { toast('Chưa có giọng — bấm ＋ Thêm giọng'); return; }
  if (!clips.some(c => voiceMouth(c))) return fxLipSyncLvl();
  const html = `<p>App nghe giọng rồi tự chọn hình miệng cho từng frame.</p>
    <div class="mrow" id="vlKinds">${Object.entries(VL_KINDS).map(([k, l]) => `<button class="chip small${VL.k === k ? ' on' : ''}" data-vlk="${k}">${l}</button>`).join('')}</div>
    <p class="lbl" id="vlNote"></p>
    <label class="mrow"><input type="checkbox" id="vlSplit"${VL.split ? ' checked' : ''}> Chia frame dài thành 0,1 s để miệng kịp đổi</label>`;
  const note = ov => { ov.querySelector('#vlNote').textContent = VL.k === 'shape' ? 'Ngậm · Hé · Há · O · E (dùng bộ 👄 Điền đủ bộ miệng; thiếu hình O/E thì dùng Hé/Há). Có lời thoại thì 🎭 chính xác hơn.' : 'Ngậm · Hé · Há theo độ to của giọng (như trước).'; ov.querySelector('#vlSplit').closest('label').style.display = VL.k === 'shape' ? '' : 'none'; };
  const ok = await modal({ title: '🗣 Tự nhép miệng theo giọng', html, buttons: [{ label: 'Huỷ', value: false }, { label: '✓ Nhép miệng', value: true, primary: true }], onOpen: ov => {
    ov.querySelectorAll('[data-vlk]').forEach(b => b.addEventListener('click', () => { VL.k = b.dataset.vlk; ov.querySelectorAll('[data-vlk]').forEach(x => x.classList.toggle('on', x === b)); note(ov); }));
    ov.querySelector('#vlSplit').addEventListener('change', e => { VL.split = e.target.checked; });
    note(ov);
  } });
  if (!ok) return; vlKeep();
  if (VL.k !== 'shape') return fxLipSyncLvl();
  const pm = progress('Đang nghe giọng…'); let r;
  try { r = await vlRun({ split: VL.split }); } finally { pm.close(); }
  if (!r) { toast('Không đọc được giọng'); return; }
  fxSyncBar();
  toast(`👄 Nhép miệng ${r.n} frame${r.mouths > 1 ? ` (${r.mouths} nhân vật)` : ''}${r.na ? ` · thêm ${r.na} frame` : ''}. ↶ Hoàn tác nếu lỡ tay`, 3500);
}
