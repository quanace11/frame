/* ===== 🎙 Làm sạch giọng nói =====
   Chọn 1 đoạn giọng ở 🎚 → nút `#atlVoiceClean` → `vclDialog`: 3 công tắc (`VCL_OPTS`) 🔊 Cân âm lượng (`vclLevel`: nén nhẹ chỗ to, kéo
   mức trung bình lên −20 dB RMS, đỉnh ≤ −1 dB) · 🤫 Bớt tiếng ồn nền (`vclGate`: cổng ồn = đo mức nền là phân vị 10% của RMS 20 ms,
   dưới ~2,5× nền thì giảm còn 15%, gain mượt để không lụp bụp; KHÔNG lọc được tiếng ồn lớn) · ✂ Cắt khoảng lặng đầu/cuối (`vclTrim`: chỉ
   đổi `off/len` của đoạn + dời chỗ bắt đầu cho lời nói vẫn đúng chỗ cũ trên dòng thời gian). ▶ Trước / ▶ Sau, ✓ Dùng = `vclApply`: object
   clip mới (`vcReplace` của voice-change.js, undo tự động), `buf` = WAV đã xử lý từ `c.buf` hiện tại (giữ đổi giọng nếu có), `src0` = file
   gốc (nên 🎤 Đổi giọng → 🙂 Gốc vẫn quay về bản thu đầu tiên), `vcl = {l, n, t}`. Xử lý trước nên xuất video nghe giống lúc thử. */
const VCL_OPTS = [['l', '🔊 Cân âm lượng'], ['n', '🤫 Bớt tiếng ồn nền'], ['t', '✂ Cắt khoảng lặng đầu/cuối']];
let vclOpt = { l: true, n: true, t: true };
// RMS of 20 ms blocks
function vclEnv(x, sr, ms = 20) { const h = Math.max(1, Math.round(sr * ms / 1000)), n = Math.ceil(x.length / h), e = new Float32Array(n); for (let k = 0; k < n; k++) { let s = 0, c = 0; for (let i = k * h; i < Math.min(x.length, (k + 1) * h); i++) { s += x[i] * x[i]; c++; } e[k] = Math.sqrt(s / Math.max(1, c)); } return { e, h }; }
function vclFloor(e) { const a = Array.from(e).filter(v => v > 1e-6).sort((p, q) => p - q); return a.length ? a[Math.floor(a.length * 0.1)] : 0; }
// noise gate: blocks under ~2.5 × the noise floor drop to 15 %, gains smoothed (attack 5 ms, release 60 ms)
function vclGate(x, sr) {
  const { e, h } = vclEnv(x, sr), fl = vclFloor(e), pk = Math.max(...e);
  if (!(pk > fl * 4)) return x.slice();   // no clear speech above the floor: leave it
  const th = Math.max(fl * 2.5, pk * 0.02), y = new Float32Array(x.length), aA = Math.exp(-1 / (0.005 * sr)), aR = Math.exp(-1 / (0.06 * sr));
  const want0 = k => e[k] >= th || (e[k - 1] || 0) >= th || (e[k + 1] || 0) >= th ? 1 : 0.15;
  let g = want0(0);
  for (let i = 0; i < x.length; i++) { const k = Math.floor(i / h), want = e[k] >= th || (e[k - 1] || 0) >= th || (e[k + 1] || 0) >= th ? 1 : 0.15; const a = want > g ? aA : aR; g = want + (g - want) * a; y[i] = x[i] * g; }
  return y;
}
// level: gentle compression above −18 dB, then RMS of the speech → −20 dB, peak ≤ −1 dB
function vclLevel(x, sr) {
  const y = new Float32Array(x.length), th = 0.126, ratio = 3, aA = Math.exp(-1 / (0.003 * sr)), aR = Math.exp(-1 / (0.15 * sr)); let env = 0;
  for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); env = v > env ? v + (env - v) * aA : v + (env - v) * aR; const g = env > th ? Math.pow(env / th, 1 / ratio - 1) : 1; y[i] = x[i] * g; }
  const { e } = vclEnv(y, sr), fl = vclFloor(e), sp = Array.from(e).filter(v => v > Math.max(fl * 2.5, 1e-4));
  const rms = sp.length ? Math.sqrt(sp.reduce((s, v) => s + v * v, 0) / sp.length) : 0; if (rms < 1e-5) return y;
  let g = 0.1 / rms; const pk = vcPeak(y); if (pk * g > 0.89) g = 0.89 / pk;
  for (let i = 0; i < y.length; i++) y[i] *= g;
  return y;
}
// silence at the start / end of the playing part [off, off + len] → [lead, tail] seconds to cut (0.08 s kept around the words)
function vclTrim(x, sr, off, len) {
  const { e, h } = vclEnv(x, sr, 10), fl = vclFloor(e), pk = Math.max(...e), th = Math.max(fl * 3, pk * 0.04);
  const k0 = Math.floor(off * sr / h), k1 = Math.min(e.length, Math.ceil((off + len) * sr / h));
  let a = k0; while (a < k1 && e[a] < th) a++; let b = k1 - 1; while (b > a && e[b] < th) b--;
  if (a >= k1) return [0, 0];
  const lead = Math.max(0, a * h / sr - off - 0.08), tail = Math.max(0, off + len - (b + 1) * h / sr - 0.08);
  return [lead > 0.03 ? lead : 0, tail > 0.03 ? tail : 0];
}
function vclRender(x, sr, o) { let y = x; if (o.n) y = vclGate(y, sr); if (o.l) y = vclLevel(y, sr); return y === x ? x.slice() : y; }
async function vclApply(c, o = vclOpt) {
  const { x, sr } = await vcDecode(c.buf), y = vclRender(x, sr, o);
  const nc = { ...c, buf: vcWav(y, sr), src0: vcSrc(c), vcl: { l: !!o.l, n: !!o.n, t: !!o.t } };
  if (o.t) {
    const T = frameStartTimes(), st = clipStart(c, 'voice', T), off = clipOff(c), len = clipLen(c, 'voice', x.length / sr) ?? x.length / sr;
    const [lead, tail] = vclTrim(y, sr, off, len);
    if (lead || tail) {
      const r = v => Math.round(v * 1000) / 1000;
      if (lead) { nc.off = r(off + lead); if (st != null) clipSetStart(nc, 'voice', st + lead, T); }
      nc.len = r(len - lead - tail);
    }
  }
  vcReplace(c, nc); return nc;
}
async function vclDialog(c = vcSel()) {
  if (!c) { toast('Chọn 1 đoạn giọng nói ở dòng 🎚 Giọng trước', 2500); return; }
  if (playing) stopPlay();
  const pm = progress('Đang đọc giọng…'); let src; try { src = await vcDecode(c.buf); } catch (e) { pm.close(); toast('Không đọc được đoạn giọng này', 2500); return; } pm.close();
  const o = { ...vclOpt }; let cache = null;
  const get = () => { const key = JSON.stringify(o); if (!cache || cache.key !== key) cache = { key, y: vclRender(src.x, src.sr, o) }; return cache.y; };
  const off = clipOff(c), len = Math.min(8, clipLen(c, 'voice', src.x.length / src.sr) ?? 8);
  const v = await modal({ title: '🎙 Làm sạch giọng nói', html: `<p class="lbl">Tạo bản giọng mới, bản thu gốc vẫn được giữ (↶ để bỏ). Bớt tiếng ồn chỉ làm nhỏ tiếng nền đều đều lúc không nói (quạt, máy lạnh), không lọc được tiếng ồn lớn.</p>
    ${VCL_OPTS.map(([k, n]) => `<label class="mrow"><input type="checkbox" data-vclo="${k}"${o[k] ? ' checked' : ''}> ${n}</label>`).join('')}
    <div class="mrow"><button class="chip" id="vclPre">▶ Trước</button><button class="chip on" id="vclPost">▶ Sau</button><button class="chip" id="vclStop">⏹</button></div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Dùng', value: 'go', primary: true }],
    onOpen: ov => {
      ov.querySelectorAll('[data-vclo]').forEach(b => b.addEventListener('change', () => { o[b.dataset.vclo] = b.checked; }));
      ov.querySelector('#vclPre').addEventListener('click', () => vcPlay(src.x, src.sr, off, len));
      ov.querySelector('#vclPost').addEventListener('click', () => vcPlay(get(), src.sr, off, len));
      ov.querySelector('#vclStop').addEventListener('click', vcStop);
    } });
  vcStop();
  if (v !== 'go') return;
  if (!o.l && !o.n && !o.t) { toast('Chưa chọn việc nào', 1800); return; }
  vclOpt = o; await vclApply(c, o);
  toast('🎙 Đã làm sạch giọng — ↶ để bỏ', 2500);
}
function vclSync() { const b = document.getElementById('atlVoiceClean'); if (b) { const c = vcSel(); b.disabled = !c; b.classList.toggle('on', !!(c && c.vcl)); } }
document.getElementById('atlVoiceClean').addEventListener('click', () => vclDialog());
