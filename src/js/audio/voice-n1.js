/* ===== 🎧 Giọng N1 (docs/giong-n1.md) =====
   Công thức Quan đã chọn cho giọng đọc phim: nhanh hơn 1 chút, tông cao hơn nửa cung mà GIỮ chất giọng, bớt ồm, bớt chói, âm lượng đều.
   Mọi con số nằm ở `VN_N1`, đo từ file mẫu N1. Nút `#atlVoiceN1` trên 🎚 → `vnDialog`; AI bên ngoài gọi qua voice-api.js.
   `vnStretch` = PSOLA tự viết: tìm chu kỳ rung của giọng (`vnPitch`), đặt mốc từng chu kỳ (`vnMarks`), rồi xếp lại từng chu kỳ sát nhau
   hơn. Hình dạng mỗi chu kỳ không đổi nên chất giọng giữ nguyên (khác 🐿 Sóc chuột). `vnTone` = lọc + nén nhẹ + đưa về độ to mẫu.
   Xử lý trước thành clip MỚI: `buf` = WAV mới, `src0` = file gốc, `vn = 'n1'`. File mới NGẮN hơn nên `off`, `len` và giờ của 💬 phụ đề đổi
   theo (`vnRetime`). 🎤 Đổi giọng làm lại từ `src0` nên trả các số đó về như cũ. Chạy N1 lần nữa = làm lại từ `src0`, không chồng 2 lần. */
const VN_N1 = {
  speed: 1.1, semi: 1,
  eq: [['hp', 72, 0, 0.707], ['pk', 220, -3.4, 0.3], ['pk', 2760, 2.6, 1.28], ['hs', 7650, -3.6, 0.707]],   // kind, Hz, dB, Q
  comp: { th: -26, ratio: 1.35, att: 0.01, rel: 0.15 },
  lufs: -16.2, peak: -1.5,
};
const vnPause = () => new Promise(r => setTimeout(r, 0));   // let the screen breathe during a long file
// pitch track, one value per 5 ms: period in samples of x, 0 = not voiced. Normalised correlation on a ~11 kHz copy
async function vnPitch(x, sr) {
  const D = Math.max(1, Math.round(sr / 11025)), fs = sr / D, lp = vcLowpass(vcLowpass(x, sr, 1500), sr, 1500), n = Math.floor(x.length / D), z = new Float32Array(n);
  for (let i = 0; i < n; i++) z[i] = lp[i * D];
  const hop = Math.round(sr * 0.005), L0 = Math.floor(fs / 500), L1 = Math.ceil(fs / 70), W = Math.round(fs * 0.02), K = Math.floor(x.length / hop) + 1, P = new Float32Array(K), r = new Float32Array(L1 + 2);
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(z[i]));
  for (let k = 0; k < K; k++) {
    if (k % 2000 === 1999) await vnPause();
    const c = Math.round(k * hop / D), a = c - ((W + L1) >> 1); if (a < 0 || a + W + L1 + 2 >= n) continue;
    let e0 = 0; for (let i = 0; i < W; i++) e0 += z[a + i] * z[a + i];
    if (Math.sqrt(e0 / W) < top * 0.01) continue;
    let eL = 0; for (let i = 0; i < W; i++) eL += z[a + L0 - 1 + i] ** 2;
    let best = 0;
    for (let L = L0 - 1; L <= L1 + 1; L++) {
      let s = 0; for (let i = 0; i < W; i++) s += z[a + i] * z[a + i + L];
      r[L] = s / Math.sqrt(e0 * eL + 1e-12); if (L >= L0 && L <= L1 && r[L] > best) best = r[L];
      eL += z[a + L + W] ** 2 - z[a + L] ** 2;
    }
    if (best < 0.6) continue;
    // the shortest lag that is nearly as good: avoids landing one octave too low
    for (let L = L0; L <= L1; L++) if (r[L] > best * 0.88 && r[L] >= r[L - 1] && r[L] >= r[L + 1]) { const q = r[L - 1] - 2 * r[L] + r[L + 1]; P[k] = (L + (q ? 0.5 * (r[L - 1] - r[L + 1]) / q : 0)) * D; break; }
  }
  // a frame that jumps away from its neighbours is a tracking slip
  const M = P.slice(); for (let k = 2; k < K - 2; k++) if (P[k]) { const w = [P[k - 2], P[k - 1], P[k], P[k + 1], P[k + 2]].filter(Boolean).sort((p, q) => p - q), m = w[w.length >> 1]; M[k] = w.length < 3 ? 0 : Math.abs(P[k] / m - 1) > 0.18 ? m : P[k]; }
  return { P: M, hop };
}
// one mark per vocal period (voiced) or every 5 ms (not voiced): [{t, v}], each voiced mark placed where the wave best repeats the previous one
async function vnMarks(x, sr) {
  const { P, hop } = await vnPitch(x, sr), n = x.length, un = Math.round(sr * 0.005), at = t => P[Math.min(P.length - 1, Math.round(t / hop))], M = []; let t = 0, prev = 0, cnt = 0;
  while (t < n) {
    if (++cnt % 4000 === 0) await vnPause();
    const p = at(t);
    if (!p) { M.push({ t, v: 0 }); prev = 0; t += un; continue; }
    if (!prev) { let b = Math.round(t), m = -1; for (let i = b; i < Math.min(n, t + p); i++) { const a = Math.abs(x[i]); if (a > m) { m = a; b = i; } } M.push({ t: b, v: p }); prev = p; t = b + p; continue; }
    const q = M[M.length - 1].t, h = Math.round(p * 0.5), R = Math.round(p * 0.15), c0 = Math.round(q + p), q0 = Math.round(q); let bs = -Infinity, b = c0; const S3 = [];
    for (let c = c0 - R; c <= c0 + R; c++) { let s = 0, e = 1e-9; for (let i = -h; i <= h; i++) { const u = x[q0 + i] || 0, w = x[c + i] || 0; s += u * w; e += w * w; } s /= Math.sqrt(e); S3.push(s); if (s > bs) { bs = s; b = c; } }
    const j = b - (c0 - R); let f = 0; if (j > 0 && j < S3.length - 1) { const d = S3[j - 1] - 2 * S3[j] + S3[j + 1]; if (d) f = 0.5 * (S3[j - 1] - S3[j + 1]) / d; }
    const nt = b + f + (q - q0); M.push({ t: nt, v: p }); prev = p; t = nt + p;
  }
  return M;
}
// shorter by `speed`, higher by `semi` semitones, same voice character
async function vnStretch(x, sr, speed, semi) {
  const n = x.length, N = Math.round(n / speed), y = new Float32Array(N), g = new Float32Array(N), up = Math.pow(2, semi / 12), M = await vnMarks(x, sr); if (!M.length) return y;
  // windowed-sinc read between samples, 64 steps: marks are not whole samples
  const ST = 64, TP = 8, SK = []; for (let s = 0; s <= ST; s++) { const a = new Float32Array(TP * 2); for (let i = 0; i < TP * 2; i++) { const d = i - TP + 1 - s / ST; a[i] = Math.abs(d) < 1e-6 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d) * (0.5 + 0.5 * Math.cos(Math.PI * d / TP)); } SK.push(a); }
  let o = 0, k = 0, cnt = 0;
  while (o < N) {
    if (++cnt % 4000 === 0) await vnPause();
    const ti = o * speed; while (k + 1 < M.length && Math.abs(M[k + 1].t - ti) <= Math.abs(M[k].t - ti)) k++;
    const m = M[k], l = k ? m.t - M[k - 1].t : sr * 0.005, r = k + 1 < M.length ? M[k + 1].t - m.t : sr * 0.005, a = Math.max(0, Math.ceil(o - l)), b = Math.min(N - 1, Math.floor(o + r)), sh = m.t - o, si = Math.floor(sh), K = SK[Math.round((sh - si) * ST)];
    for (let i = a; i <= b; i++) {
      const d = i - o, w = 0.5 + 0.5 * Math.cos(Math.PI * (d < 0 ? d / l : d / r)), c = i + si - TP + 1; let s = 0;
      if (c >= 0 && c + TP * 2 <= n) for (let j = 0; j < TP * 2; j++) s += x[c + j] * K[j];
      y[i] += s * w; g[i] += w;
    }
    o += m.v ? m.v / up : (l + r) / 2;
  }
  for (let i = 0; i < N; i++) if (g[i] > 0.05) y[i] /= Math.max(g[i], 0.3);
  return y;
}
// filter coefficients (RBJ cookbook), normalised: [b0, b1, b2, a1, a2]
function vnBq(k, hz, db, q, sr) {
  const A = Math.pow(10, db / 40), w = 2 * Math.PI * Math.min(hz, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / 2 / q; let b, a;
  if (k === 'hp') { b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]; }
  else if (k === 'pk') { b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]; }
  else { const r = 2 * Math.sqrt(A) * al; b = [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r)]; a = [A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r]; }
  return [b[0] / a[0], b[1] / a[0], b[2] / a[0], a[1] / a[0], a[2] / a[0]];
}
function vnRun(x, [b0, b1, b2, a1, a2]) { const y = new Float32Array(x.length); let p = 0, q = 0; for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + p; p = b1 * v - a1 * o + q; q = b2 * v - a2 * o; y[i] = o; } return y; }
// loudness of a mono file as players measure it (BS.1770, gated); null = silence
function vnLufs(x, sr) {
  const z = vnRun(vnRun(x, vnBq('hs', 1682, 4, 0.707, sr)), vnBq('hp', 38.1, 0, 0.5, sr)), h = Math.round(sr * 0.1), E = []; for (let i = 0; i + h <= z.length; i += h) { let s = 0; for (let j = i; j < i + h; j++) s += z[j] * z[j]; E.push(s / h); }
  let B = E.length < 4 ? [E.reduce((a, b) => a + b, 0) / Math.max(1, E.length)] : E.slice(3).map((v, i) => (E[i] + E[i + 1] + E[i + 2] + v) / 4);
  const db = v => -0.691 + 10 * Math.log10(v + 1e-20), mean = a => a.reduce((p, q) => p + q, 0) / a.length;
  B = B.filter(v => db(v) > -70); if (!B.length) return null; const g = db(mean(B)) - 10; return db(mean(B.filter(v => db(v) > g)));
}
function vnTone(x, sr, R) {
  let y = x; for (const [k, hz, db, q] of R.eq) y = vnRun(y, vnBq(k, hz, db, q, sr));
  if (y === x) y = x.slice();
  const C = R.comp, aP = Math.exp(-1 / (0.02 * sr)), aA = Math.exp(-1 / (C.att * sr)), aR = Math.exp(-1 / (C.rel * sr)), n = y.length; let pw = 0, cut = 0;
  for (let i = 0; i < n; i++) { pw = y[i] * y[i] + (pw - y[i] * y[i]) * aP; const w = Math.max(0, 10 * Math.log10(pw + 1e-12) - C.th) * (1 - 1 / C.ratio); cut = w + (cut - w) * (w > cut ? aA : aR); y[i] *= Math.pow(10, -cut / 20); }
  const L = vnLufs(y, sr); if (L == null) return y;
  const g = Math.pow(10, Math.min(24, R.lufs - L) / 20), top = Math.pow(10, R.peak / 20), A = Math.round(0.004 * sr), rel = Math.exp(-1 / (0.06 * sr)); let e = 1;
  for (let i = 0; i < n; i++) y[i] *= g;
  // look-ahead limiter: only the few peaks above the ceiling, so one loud word does not make the whole line quieter
  const need = new Float32Array(n).fill(1); for (let i = 0; i < n; i++) { const v = Math.abs(y[i]); if (v > top) { const q = top / v; for (let j = Math.max(0, i - A); j <= i; j++) { const f = 1 + (q - 1) * (1 - (i - j) / A); if (f < need[j]) need[j] = f; } } }
  for (let i = 0; i < n; i++) { e = Math.min(need[i], 1 + (e - 1) * rel); y[i] *= e; }
  return y;
}
async function vnRender(x, sr, R = VN_N1) { const y = await vnStretch(x, sr, R.speed, R.semi); await vnPause(); return vnTone(y, sr, R); }
// the clip's file became k times as long: trims (nc) and the subtitles of this clip follow
function vnRetime(nc, k) {
  const r = v => Math.round(v * 10000) / 10000; for (const q of ['off', 'len']) if (nc[q] != null) nc[q] = r(nc[q] * k);
  const s = S.audio && S.audio.subs; if (s && s.cid === nc.id && s.w) S.audio.subs = { ...s, w: s.w.map(w => ({ ...w, a: r(w.a * k), b: r(w.b * k) })) };
}
async function vnApply(c) {
  const { x, sr } = await vcDecode(vcSrc(c)), nc = { ...c, buf: vcWav(await vnRender(x, sr), sr), src0: vcSrc(c), vn: 'n1' }; delete nc.vfx; delete nc.vcl;
  if (!c.vn) vnRetime(nc, 1 / VN_N1.speed);
  srcDurCache.set(nc.buf, x.length / sr / VN_N1.speed); vcReplace(c, nc); return nc;
}
async function vnDialog(c = vcSel()) {
  if (!c) { toast('Chọn 1 đoạn giọng nói ở dòng 🎚 Giọng trước', 2500); return; }
  if (playing) stopPlay();
  let pm = progress('Đang làm giọng N1…'), src, y; try { src = await vcDecode(vcSrc(c)); y = await vnRender(src.x, src.sr); } catch (e) { softFail('voice-n1:dialog', e); pm.close(); toast('Không đọc được đoạn giọng này', 2500); return; } pm.close();
  const off0 = clipOff(c) * (c.vn ? VN_N1.speed : 1), n = voiceClips().length; let all = false;
  const v = await modal({ title: '🎧 Giọng N1', html: `<p class="lbl">Nhanh hơn 1 chút, tông cao hơn nửa cung, bớt ồm và bớt chói, âm lượng đều. File gốc vẫn được giữ: 🎤 Đổi giọng → 🙂 Gốc để quay lại.</p>
    <div class="mrow"><button class="chip" id="vnPre">▶ Trước</button><button class="chip on" id="vnPost">▶ Sau</button><button class="chip" id="vnStop">⏹</button></div>
    ${n > 1 ? `<label class="mrow"><input type="checkbox" id="vnAll"> Làm cho cả ${n} đoạn giọng</label>` : ''}<p class="lbl">Giọng ngắn hơn trước, nên nhép miệng lại sau khi dùng.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Dùng', value: 'go', primary: true }],
    onOpen: ov => {
      ov.querySelector('#vnPre').addEventListener('click', () => vcPlay(src.x, src.sr, off0, 8));
      ov.querySelector('#vnPost').addEventListener('click', () => vcPlay(y, src.sr, off0 / VN_N1.speed, 8));
      ov.querySelector('#vnStop').addEventListener('click', vcStop);
      if (n > 1) ov.querySelector('#vnAll').addEventListener('change', e => { all = e.target.checked; });
    } });
  vcStop(); if (v !== 'go') return;
  const L = all ? voiceClips() : [c]; pm = progress('Đang làm giọng N1…'); let bad = 0;
  try { await ppSnapStep(async () => { for (const q of L) try { await vnApply(q); } catch (e) { softFail('voice-n1:apply', e); bad++; } }); } finally { pm.close(); }
  toast(bad ? `🎧 Có ${bad} đoạn không đọc được, giữ nguyên` : '🎧 Đã dùng giọng N1. Bấm ↶ để bỏ', 2800);
}
function vnSync() { const b = document.getElementById('atlVoiceN1'); if (b) { const c = vcSel(); b.disabled = !c; b.classList.toggle('on', !!(c && c.vn)); } }
document.getElementById('atlVoiceN1').addEventListener('click', () => vnDialog());
