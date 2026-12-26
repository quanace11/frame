/* ===== 🎤 Đổi giọng (cao, trầm, robot, vang) =====
   Chọn 1 đoạn giọng nói ở 🎚 → nút `#atlVoiceFx` → `vcDialog`: 6 kiểu `VC_KINDS` (Gốc · Trẻ con · Ông già · Sóc chuột · Robot · Trong hang)
   + Mức, ▶ Nghe thử (`vcPlay`, từ chỗ đoạn bắt đầu phát), ✓ Dùng. Xử lý TRƯỚC thành buffer mới (`vcRender`), không xử lý lúc phát, nên xuất
   video nghe giống hệt lúc thử. Đổi cao độ mà GIỮ độ dài (`vcPitch` = dịch cao độ bằng 2 đường trễ đan nhau, tự viết) nên chỗ đặt đoạn, cắt
   bớt (`off/len`) và nhép miệng không lệch. Đoạn mới = object mới thay đúng chỗ (`vcReplace`, undo tự động): `buf` = WAV mới, `src0` = file gốc
   (lưu blob riêng, persistence.js), `vfx = {k, a}`. Chọn "Gốc" = lấy lại `src0`. Các bước xử lý dùng chung với 🎙 Làm sạch giọng (voice-clean.js). */
const VC_KINDS = [['', '🙂 Gốc'], ['kid', '🧒 Trẻ con'], ['old', '👴 Ông già'], ['chip', '🐿 Sóc chuột'], ['robot', '🤖 Robot'], ['cave', '🕳 Trong hang']];
const VC_SR = 44100;
const vcSel = () => { const o = typeof atlSel !== 'undefined' && atlSel && atlFind(atlSel); return o && o.kind === 'voice' ? o.c : null; };
const vcSrc = c => c.src0 || c.buf;   // the untouched file of the clip
async function vcDecode(ab) {
  const ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, VC_SR, VC_SR);
  const b = await ac.decodeAudioData(ab.slice(0)), n = b.length, out = new Float32Array(n), ch = b.numberOfChannels;
  for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) out[i] += d[i] / ch; }
  return { x: out, sr: b.sampleRate };
}
const vcPeak = x => { let m = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; };
// pitch shift by p keeping the length: 2 read heads with a sawtooth delay (window w), cross-faded so the jump is never heard
function vcPitch(x, sr, p, ws = 0.06) {
  if (Math.abs(p - 1) < 1e-3) return x.slice();
  const n = x.length, y = new Float32Array(n), w = Math.round(ws * sr), rate = 1 - p;   // delay change per sample
  let d = rate < 0 ? w : 0;
  const read = t => { if (t < 0) return 0; const i = Math.floor(t), f = t - i; return i + 1 < n ? x[i] * (1 - f) + x[i + 1] * f : (i < n ? x[i] : 0); };
  for (let i = 0; i < n; i++) {
    d += rate; if (d < 0) d += w; else if (d >= w) d -= w;
    const d2 = (d + w / 2) % w, g1 = Math.sin(Math.PI * d / w), g2 = Math.sin(Math.PI * d2 / w);
    y[i] = read(i - d) * g1 * g1 + read(i - d2) * g2 * g2;
  }
  return y;
}
// simple one-pole filters
function vcLowpass(x, sr, hz) { const a = Math.exp(-2 * Math.PI * hz / sr), y = new Float32Array(x.length); let s = 0; for (let i = 0; i < x.length; i++) { s = (1 - a) * x[i] + a * s; y[i] = s; } return y; }
function vcHighpass(x, sr, hz) { const lp = vcLowpass(x, sr, hz), y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] - lp[i]; return y; }
function vcMix(a, b, k) { const y = new Float32Array(a.length); for (let i = 0; i < a.length; i++) y[i] = a[i] * (1 - k) + b[i] * k; return y; }
// cave: early echoes + a dense noise tail made by feedback combs (Schroeder), same length as the voice
function vcReverb(x, sr, k) {
  const n = x.length, wet = new Float32Array(n);
  const combs = [0.0297, 0.0371, 0.0411, 0.0437].map(s => Math.round(s * sr * (1 + k)));
  const fb = 0.72 + 0.2 * k;
  for (const L of combs) { const buf = new Float32Array(L); let j = 0; for (let i = 0; i < n; i++) { const o = buf[j]; buf[j] = x[i] + o * fb; wet[i] += o * 0.25; j = (j + 1) % L; } }
  for (const [L0, g] of [[0.005, 0.7], [0.0017, 0.7]]) { const L = Math.round(L0 * sr), buf = new Float32Array(L); let j = 0; for (let i = 0; i < n; i++) { const b = buf[j], v = wet[i] + b * -g; buf[j] = wet[i] + b * g; wet[i] = v; j = (j + 1) % L; } }   // all-pass
  const echo = Math.round(0.18 * sr * (0.6 + k)); for (let i = n - 1; i >= echo; i--) wet[i] += wet[i - echo] * 0.35 * k;
  return vcMix(x, vcLowpass(wet, sr, 3500), 0.35 + 0.4 * k);
}
// kind + amount (0..1) → new samples, peak kept as the original
function vcRender(x, sr, k, a = 0.7) {
  let y;
  if (k === 'kid') y = vcHighpass(vcPitch(x, sr, 1 + 0.5 * a), sr, 120);
  else if (k === 'chip') y = vcPitch(x, sr, 1 + 1.0 * a, 0.035);
  else if (k === 'old') {   // lower, a slow shaky vibrato, duller
    const lo = vcPitch(x, sr, 1 - 0.18 * a), n = lo.length, out = new Float32Array(n), dep = 0.004 * sr * a;
    for (let i = 0; i < n; i++) { const t = i - dep * (1 + Math.sin(2 * Math.PI * 5.5 * i / sr)), j = Math.floor(t), f = t - j; out[i] = j >= 0 && j + 1 < n ? lo[j] * (1 - f) + lo[j + 1] * f : 0; }
    y = vcLowpass(out, sr, 4200 - 1800 * a);
  } else if (k === 'robot') {   // ring modulation + a short metallic comb
    const n = x.length, f = 55 + 40 * a, L = Math.round(0.009 * sr), out = new Float32Array(n);
    for (let i = 0; i < n; i++) { const r = x[i] * Math.sin(2 * Math.PI * f * i / sr); out[i] = x[i] * (1 - a) + r * a * 1.6 + (i >= L ? out[i - L] * 0.45 * a : 0); }
    y = out;
  } else if (k === 'cave') y = vcReverb(x, sr, a);
  else y = x.slice();
  const p0 = vcPeak(x), p1 = vcPeak(y); if (p1 > 1e-6) { const g = Math.min(4, p0 / p1); for (let i = 0; i < y.length; i++) y[i] *= g; }
  return y;
}
// samples → WAV ArrayBuffer (vfWav, video-frames.js)
function vcWav(y, sr) { return vfWav({ sampleRate: sr, numberOfChannels: 1, length: y.length, getChannelData: () => y }, 0, y.length / sr); }
// replace the clip by a NEW object (undo snapshot keeps the old one)
function vcReplace(c, nc) {
  const A = S.audio; if (!A) return;
  if (A.voice === c) A.voice = nc; else if (A.voices) A.voices = A.voices.map(v => v === c ? nc : v);
  scheduleSave(); if (typeof atlChanged === 'function') atlChanged(); else atlDraw();
}
let vcAC = null, vcSrcNode = null;
function vcStop() { try { if (vcSrcNode) vcSrcNode.stop(); } catch (e) { /* stopped */ } vcSrcNode = null; }
// play samples from `off` seconds for at most `len` seconds
function vcPlay(y, sr, off = 0, len = 6) {
  vcStop(); try {
    vcAC = vcAC || new (window.AudioContext || window.webkitAudioContext)();
    const b = vcAC.createBuffer(1, y.length, sr); b.getChannelData(0).set(y);
    const s = vcAC.createBufferSource(); s.buffer = b; s.connect(vcAC.destination); s.start(0, Math.max(0, off), Math.max(0.1, len)); vcSrcNode = s;
  } catch (e) { /* no audio */ }
}
const vcUnN1 = nc => { if (nc.vn) { delete nc.vn; vnRetime(nc, VN_N1.speed); } };   // 🎧 N1 is shorter than src0: trims + subtitles back to the original's times
async function vcApply(c, k, a) {
  const { x, sr } = await vcDecode(vcSrc(c));
  if (!k) { if (!c.src0) return c; const nc = { ...c, buf: c.src0 }; delete nc.src0; delete nc.vfx; delete nc.vcl; vcUnN1(nc); vcReplace(c, nc); return nc; }
  const nc = { ...c, buf: vcWav(vcRender(x, sr, k, a), sr), src0: vcSrc(c), vfx: { k, a: Math.round(a * 100) / 100 } }; delete nc.vcl; vcUnN1(nc);   // made from the original: 🎙 cleaning and 🎧 N1 are gone
  vcReplace(c, nc); return nc;
}
async function vcDialog(c = vcSel()) {
  if (!c) { toast('Chọn 1 đoạn giọng nói ở dòng 🎚 Giọng trước', 2500); return; }
  if (playing) stopPlay();
  const pm = progress('Đang đọc giọng…'); let src; try { src = await vcDecode(vcSrc(c)); } catch (e) { pm.close(); toast('Không đọc được đoạn giọng này', 2500); return; } pm.close();
  let k = c.vfx ? c.vfx.k : 'kid', a = c.vfx ? c.vfx.a : 0.7, cache = null;
  const get = () => { const key = k + ':' + a; if (!cache || cache.key !== key) cache = { key, y: vcRender(src.x, src.sr, k, a) }; return cache.y; };
  const v = await modal({ title: '🎤 Đổi giọng', html: `<p class="lbl">1 người lồng tiếng được nhiều nhân vật. Độ dài giữ nguyên nên nhép miệng không lệch. File gốc vẫn được giữ: chọn 🙂 Gốc để quay lại.</p>
    <div class="mrow vcKinds">${VC_KINDS.map(([id, n]) => `<button class="chip${id === k ? ' on' : ''}" data-vck="${id}">${n}</button>`).join('')}</div>
    <div class="mrow"><span class="lbl">Mức</span><input type="range" id="vcAmt" min="10" max="100" value="${Math.round(a * 100)}" style="flex:1"><span class="val" id="vcAmtV">${Math.round(a * 100)}%</span></div>
    <div class="mrow"><button class="chip" id="vcPlay">▶ Nghe thử</button><button class="chip" id="vcPlay0">▶ Nghe giọng gốc</button><button class="chip" id="vcStopB">⏹</button></div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Dùng', value: 'go', primary: true }],
    onOpen: ov => {
      const off = (c.off || 0) * (c.vn ? VN_N1.speed : 1), len = Math.min(6, c.len || 6);
      ov.querySelectorAll('[data-vck]').forEach(b => b.addEventListener('click', () => { k = b.dataset.vck; ov.querySelectorAll('[data-vck]').forEach(x => x.classList.toggle('on', x === b)); vcPlay(k ? get() : src.x, src.sr, off, len); }));
      ov.querySelector('#vcAmt').addEventListener('input', e => { a = +e.target.value / 100; ov.querySelector('#vcAmtV').textContent = e.target.value + '%'; });
      ov.querySelector('#vcAmt').addEventListener('change', () => { if (k) vcPlay(get(), src.sr, off, len); });
      ov.querySelector('#vcPlay').addEventListener('click', () => vcPlay(k ? get() : src.x, src.sr, off, len));
      ov.querySelector('#vcPlay0').addEventListener('click', () => vcPlay(src.x, src.sr, off, len));
      ov.querySelector('#vcStopB').addEventListener('click', vcStop);
    } });
  vcStop();
  if (v !== 'go') return;
  await vcApply(c, k, a);
  toast(k ? `🎤 Đã đổi giọng: ${VC_KINDS.find(x => x[0] === k)[1]} — ↶ để bỏ` : 'Đã về giọng gốc', 2500);
}
function vcSync() { const b = document.getElementById('atlVoiceFx'); if (b) { const c = vcSel(); b.disabled = !c; b.classList.toggle('on', !!(c && c.vfx)); } }
document.getElementById('atlVoiceFx').addEventListener('click', () => vcDialog());
