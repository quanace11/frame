/* ===== 🖐 Cá nhân hoá: thuận tay trái, đường cong lực bút, giao diện sáng (roadmap 36) =====
   Menu → Cài đặt → 🖐 Cá nhân hoá (pzDialog). Saved per device in localStorage fs-me = {hand: r|l, theme: dark|light|auto, pc: [x1, y1, x2, y2]}.
   - Thuận tay trái = body.lefty: CSS at the end of app.css mirrors the tool rail to the right and the side panels / zoom box to the left.
   - Giao diện = body.light (CSS swaps the colour variables --bg, --panel, --panel2, --line, --text, --muted, --accent…);
     'auto' follows the device (prefers-color-scheme, live).
   - Lực bút: cubic Bézier (0,0) → (1,1) with 2 handles, like a CSS easing curve. pzPress(p) maps the pen's raw pressure through it
     (lookup table PZ.lut, 257 steps); toDoc (input.js) calls it for pen events that report pressure, so every brush gets it. */
var PZ = { hand: 'r', theme: 'dark', pc: [0.33, 0.33, 0.67, 0.67], lut: null };
const PZ_CURVES = [['Mềm (nhẹ tay cũng đậm)', [0.1, 0.55, 0.4, 0.95]], ['Bình thường', [0.33, 0.33, 0.67, 0.67]], ['Cứng (phải ấn mạnh)', [0.6, 0.05, 0.9, 0.45]]];
try {
  const o = JSON.parse(localStorage.getItem('fs-me') || '{}');
  if (o.hand === 'l') PZ.hand = 'l';
  if (['dark', 'light', 'auto'].includes(o.theme)) PZ.theme = o.theme;
  if (Array.isArray(o.pc) && o.pc.length === 4 && o.pc.every(v => typeof v === 'number' && v >= 0 && v <= 1)) PZ.pc = o.pc;
} catch (e) { softFail('personalize:15', e); }
function pzSave() { try { localStorage.setItem('fs-me', JSON.stringify({ hand: PZ.hand, theme: PZ.theme, pc: PZ.pc })); } catch (e) { softFail('personalize:16', e); } }
function pzBez(t, a, b) { const u = 1 - t; return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t; }
function pzLinear() { const c = PZ.pc; return Math.abs(c[0] - c[1]) < 1e-3 && Math.abs(c[2] - c[3]) < 1e-3; }
function pzBuild() {
  if (pzLinear()) { PZ.lut = null; return; }
  const [x1, y1, x2, y2] = PZ.pc, N = 256, lut = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const x = i / N; let lo = 0, hi = 1;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (pzBez(m, x1, x2) < x) lo = m; else hi = m; }
    lut[i] = clamp(pzBez((lo + hi) / 2, y1, y2), 0, 1);
  }
  PZ.lut = lut;
}
// raw pen pressure 0..1 → pressure the brushes use
function pzPress(p) {
  if (!PZ.lut) return p;
  const f = clamp(p, 0, 1) * 256, i = Math.floor(f), t = f - i;
  return i >= 256 ? PZ.lut[256] : PZ.lut[i] + (PZ.lut[i + 1] - PZ.lut[i]) * t;
}
const pzMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
function pzApply() {
  const b = document.body; b.classList.toggle('lefty', PZ.hand === 'l');
  b.classList.toggle('light', PZ.theme === 'light' || (PZ.theme === 'auto' && !!(pzMQ && pzMQ.matches)));
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = b.classList.contains('light') ? '#ffffff' : '#141519';
}
if (pzMQ && pzMQ.addEventListener) pzMQ.addEventListener('change', () => { if (PZ.theme === 'auto') { pzApply(); requestRender(); } });
function pzSet(k, v) {
  PZ[k] = v; pzSave(); if (k === 'pc') pzBuild(); else pzApply();
  if (k === 'hand') setTimeout(() => { fitView(); requestRender(); }, 60);   // the canvas gets the middle again
  else requestRender();
}
// curve editor + test pad inside the dialog
function pzCurveDraw(cv) {
  const d = DPR || 1, w = cv.clientWidth || 220, h = cv.clientHeight || 220; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  const x = cv.getContext('2d'), cs = getComputedStyle(document.body), P = 14, S2 = w - 2 * P; x.setTransform(d, 0, 0, d, 0, 0);
  const X = v => P + v * S2, Y = v => h - P - v * (h - 2 * P), [x1, y1, x2, y2] = PZ.pc;
  x.fillStyle = cs.getPropertyValue('--panel2') || '#25272f'; x.fillRect(0, 0, w, h);
  x.strokeStyle = cs.getPropertyValue('--line') || '#30333d'; x.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(X(i / 4), Y(0)); x.lineTo(X(i / 4), Y(1)); x.moveTo(X(0), Y(i / 4)); x.lineTo(X(1), Y(i / 4)); x.stroke(); }
  x.strokeStyle = cs.getPropertyValue('--muted') || '#999'; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(X(0), Y(0)); x.lineTo(X(x1), Y(y1)); x.moveTo(X(1), Y(1)); x.lineTo(X(x2), Y(y2)); x.stroke(); x.setLineDash([]);
  x.strokeStyle = cs.getPropertyValue('--accent') || '#ffb21e'; x.lineWidth = 3; x.beginPath(); x.moveTo(X(0), Y(0)); x.bezierCurveTo(X(x1), Y(y1), X(x2), Y(y2), X(1), Y(1)); x.stroke();
  x.fillStyle = cs.getPropertyValue('--accent') || '#ffb21e';
  for (const [a, b] of [[x1, y1], [x2, y2]]) { x.beginPath(); x.arc(X(a), Y(b), 9, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = cs.getPropertyValue('--muted') || '#999'; x.font = '11px system-ui,sans-serif'; x.fillText('ấn nhẹ', X(0), h - 2); x.fillText('ấn mạnh', X(1) - 44, h - 2); x.fillText('nét to', 2, P - 3);
}
function pzWire(ov) {
  const cv = ov.querySelector('#pzCurve'), pad = ov.querySelector('#pzPad'), strip = ov.querySelector('#pzStrip');
  const drawStrip = () => {   // what each pressure gives: thin → thick, under the curve
    const d = DPR || 1, w = strip.clientWidth || 220, h = strip.clientHeight || 30; strip.width = Math.round(w * d); strip.height = Math.round(h * d);
    const x = strip.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.fillStyle = getComputedStyle(document.body).getPropertyValue('--text') || '#eee';
    for (let i = 0; i <= 40; i++) { const p = i / 40, r = 0.6 + 12 * pzPress(p) / 2; x.beginPath(); x.arc(8 + p * (w - 16), h / 2, r, 0, Math.PI * 2); x.fill(); }
  };
  const redraw = () => { pzCurveDraw(cv); drawStrip(); };
  let drag = -1;
  const at = e => { const r = cv.getBoundingClientRect(), P = 14; return [clamp((e.clientX - r.left - P) / (r.width - 2 * P), 0, 1), clamp(1 - (e.clientY - r.top - P) / (r.height - 2 * P), 0, 1)]; };
  cv.addEventListener('pointerdown', e => {
    const [u, v] = at(e), c = PZ.pc, d1 = Math.hypot(u - c[0], v - c[1]), d2 = Math.hypot(u - c[2], v - c[3]);
    drag = d1 <= d2 ? 0 : 2; try { cv.setPointerCapture(e.pointerId); } catch (_) { softFail('personalize:73', _); } e.preventDefault();
  });
  cv.addEventListener('pointermove', e => { if (drag < 0) return; const [u, v] = at(e), c = PZ.pc.slice(); c[drag] = u; c[drag + 1] = v; PZ.pc = c; pzBuild(); redraw(); });
  const up = () => { if (drag < 0) return; drag = -1; pzSave(); ov.querySelectorAll('[data-pzc]').forEach(b => b.classList.remove('on')); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  // test pad: real pen pressure through the curve (finger / mouse = medium)
  let last = null; const px = pad.getContext('2d');
  const padPt = e => { const r = pad.getBoundingClientRect(); return { x: (e.clientX - r.left) * (DPR || 1), y: (e.clientY - r.top) * (DPR || 1), p: pzPress(e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5) }; };
  const sizePad = () => { const d = DPR || 1; pad.width = Math.round((pad.clientWidth || 300) * d); pad.height = Math.round((pad.clientHeight || 120) * d); };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (_) { softFail('personalize:82', _); } last = padPt(e); });
  pad.addEventListener('pointermove', e => {
    if (!last) return; const q = padPt(e), wd = (1 + 16 * q.p) * (DPR || 1);
    px.strokeStyle = getComputedStyle(document.body).getPropertyValue('--text') || '#eee'; px.lineCap = 'round'; px.lineWidth = wd;
    px.beginPath(); px.moveTo(last.x, last.y); px.lineTo(q.x, q.y); px.stroke(); last = q;
  });
  pad.addEventListener('pointerup', () => { last = null; });
  ov.querySelector('#pzClear').addEventListener('click', () => px.clearRect(0, 0, pad.width, pad.height));
  ov.querySelectorAll('[data-pzc]').forEach(b => b.addEventListener('click', () => {
    pzSet('pc', PZ_CURVES[+b.dataset.pzc][1].slice()); redraw(); ov.querySelectorAll('[data-pzc]').forEach(c => c.classList.toggle('on', c === b));
  }));
  ov.querySelectorAll('[data-pzh]').forEach(b => b.addEventListener('click', () => { pzSet('hand', b.dataset.pzh); ov.querySelectorAll('[data-pzh]').forEach(c => c.classList.toggle('on', c === b)); }));
  ov.querySelectorAll('[data-pzt]').forEach(b => b.addEventListener('click', () => { pzSet('theme', b.dataset.pzt); ov.querySelectorAll('[data-pzt]').forEach(c => c.classList.toggle('on', c === b)); redraw(); }));
  requestAnimationFrame(() => { sizePad(); redraw(); });
}
function pzDialog() {
  const on = c => c ? ' on' : '', same = c => c.every((v, i) => Math.abs(v - PZ.pc[i]) < 1e-3);
  return modal({ title: '🖐 Cá nhân hoá', buttons: [{ label: 'Xong', value: true, primary: true }], onOpen: ov => pzWire(ov),
    html: `<div class="pzSec"><b>Thuận tay</b><div class="mrow">
        <button class="chip${on(PZ.hand === 'r')}" data-pzh="r">✋ Phải (công cụ bên trái)</button><button class="chip${on(PZ.hand === 'l')}" data-pzh="l">🤚 Trái (công cụ bên phải)</button></div></div>
      <div class="pzSec"><b>Giao diện</b><div class="mrow">
        <button class="chip${on(PZ.theme === 'dark')}" data-pzt="dark">🌙 Tối</button><button class="chip${on(PZ.theme === 'light')}" data-pzt="light">☀ Sáng</button><button class="chip${on(PZ.theme === 'auto')}" data-pzt="auto">🖥 Theo máy</button></div></div>
      <div class="pzSec"><b>Lực bút</b> <span class="hint">kéo 2 chấm cam để đổi; chỉ bút cảm ứng có lực nhấn</span>
        <div class="mrow">${PZ_CURVES.map((c, i) => `<button class="chip${on(same(c[1]))}" data-pzc="${i}">${c[0]}</button>`).join('')}</div>
        <div class="pzWrap"><div><canvas id="pzCurve"></canvas><canvas id="pzStrip"></canvas></div>
          <div class="pzPadBox"><canvas id="pzPad"></canvas><button class="chip small" id="pzClear">🧽 Xoá vùng thử</button></div></div></div>` });
}
pzBuild(); pzApply();
