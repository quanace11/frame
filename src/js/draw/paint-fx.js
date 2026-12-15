/* ===== 🖌 Khoanh để tô · Miết màu · Làm mờ (ROADMAP 58) =====
   Three more "brush types" in the Loại bút list (#brushBtn), kept in PFX (not BRUSHES: they are not brush engines).
   S.brush = 'lfill' | 'smudge' | 'blur'; strokeBegin hands the stroke to pfBegin, strokePoint → pfPoint, strokeEnd → pfEnd.
   - lfill  Khoanh để tô: draw a loop, lift = the loop is filled with the current colour (Độ đậm = opacity) into the Màu
            layer of the frame (Nền layer → into the background), under the lines. Preview drawn on the stroke layer.
   - smudge Miết màu: drags the colour under the brush along (carry buffer, premultiplied, picks up a bit at each dab).
   - blur   Làm mờ: box-blurs the pixels under the brush, soft round falloff; Độ đậm = strength.
   smudge / blur change the layer canvas in place during the stroke (the work view shows it); the "before" picture is a
   copy taken at the start, so the end pushes one pixel undo step with bytes. tests/test_to_khoanh_miet.py ===== */
const PFX = {
  lfill:  { name: 'Khoanh để tô', tip: 'Vẽ 1 vòng quanh chỗ cần tô, nhấc bút là tô kín bằng màu đang chọn vào lớp Màu (nằm dưới nét).' },
  smudge: { name: 'Miết màu', tip: 'Kéo để miết màu như ngón tay trên sáp màu: màu dưới bút bị kéo theo, hoà vào chỗ bên cạnh.' },
  blur:   { name: 'Làm mờ', tip: 'Tô lên chỗ cần làm mờ (viền mềm, bóng, nền xa). Độ đậm cao = mờ nhanh hơn.' }
};
function pfBegin(p, t, o, isCol) {
  const cv = isCol ? colOf(o, true) : o.canvas, k = S.brush;
  stroke = { t: targetOf(o), o, cv, col: isCol, erase: false, B: BRUSHES.pen, pfx: k, eng: null, eng2: null, pred: null,
    bbox: [Infinity, Infinity, -Infinity, -Infinity], dirty: [0, 0, W, H], full: true, opacity: 1, raw: [{ ...p, t }], shape: null, hold: { x: p.x, y: p.y }, clip: false, pts: [{ x: p.x, y: p.y }] };
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalCompositeOperation = 'source-over'; sctx.globalAlpha = 1; sctx.clearRect(0, 0, W, H);
  if (k !== 'lfill') {
    const c0 = makeCanvas(W, H); c0.getContext('2d').drawImage(cv, 0, 0); stroke.before = c0;
    stroke.r = Math.max(2, bsz() / 2); stroke.last = { x: p.x, y: p.y };
    if (k === 'smudge') stroke.carry = pfGrab(cv, p.x, p.y, stroke.r);
    pfDab(p);
  } else { addRecentColor(S.color); pfLoopDraw(); }
  requestRender();
}
function pfPoint(raw, t) {
  const st = stroke; st.raw.push({ ...raw, t });
  if (st.pfx === 'lfill') {
    const L = st.pts[st.pts.length - 1]; if (Math.hypot(raw.x - L.x, raw.y - L.y) < 1.5) return;
    st.pts.push({ x: raw.x, y: raw.y }); pfLoopDraw(); requestRender(); return;
  }
  const a = st.last, d = Math.hypot(raw.x - a.x, raw.y - a.y), step = Math.max(1, st.r * 0.25);
  if (d < step) return;
  const n = Math.floor(d / step);
  for (let i = 1; i <= n; i++) pfDab({ x: a.x + (raw.x - a.x) * i * step / d, y: a.y + (raw.y - a.y) * i * step / d, p: raw.p });
  st.last = { x: a.x + (raw.x - a.x) * n * step / d, y: a.y + (raw.y - a.y) * n * step / d };
  requestRender();
}
function pfLoopDraw() {
  const st = stroke, P = st.pts, lw = Math.max(1, 2 * DPR / vs);
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, W, H);
  if (P.length < 2) return;
  sctx.beginPath(); sctx.moveTo(P[0].x, P[0].y); for (const q of P) sctx.lineTo(q.x, q.y); sctx.closePath();
  sctx.globalAlpha = 0.35 * curOp(); sctx.fillStyle = S.color; sctx.fill();
  sctx.globalAlpha = 1; sctx.setLineDash([6 * lw, 4 * lw]); sctx.lineWidth = lw; sctx.strokeStyle = '#ff3b9a'; sctx.stroke(); sctx.setLineDash([]);
  st.dirty = [0, 0, W, H];
}
// premultiplied float copy of the square around (x, y)
function pfGrab(cv, x, y, r) {
  const R = Math.ceil(r), D = 2 * R, img = cv.getContext('2d').getImageData(Math.round(x) - R, Math.round(y) - R, D, D).data, out = new Float32Array(D * D * 4);
  for (let i = 0; i < D * D; i++) { const a = img[i * 4 + 3] / 255; out[i * 4] = img[i * 4] * a; out[i * 4 + 1] = img[i * 4 + 1] * a; out[i * 4 + 2] = img[i * 4 + 2] * a; out[i * 4 + 3] = a; }
  return out;
}
function pfDab(q) {
  const st = stroke, r = st.r, R = Math.ceil(r), D = 2 * R, x0 = Math.round(q.x) - R, y0 = Math.round(q.y) - R;
  const ctx = st.cv.getContext('2d'), im = ctx.getImageData(x0, y0, D, D), px = im.data;
  const op = curOp(), pr = S.pressure && q.p != null ? 0.35 + 0.65 * q.p : 1;
  const cur = new Float32Array(D * D * 4);
  for (let i = 0; i < D * D; i++) { const a = px[i * 4 + 3] / 255; cur[i * 4] = px[i * 4] * a; cur[i * 4 + 1] = px[i * 4 + 1] * a; cur[i * 4 + 2] = px[i * 4 + 2] * a; cur[i * 4 + 3] = a; }
  let src = null;
  if (st.pfx === 'blur') src = pfBoxBlur(pfBoxBlur(cur, D, Math.max(1, Math.round(r / 5))), D, Math.max(1, Math.round(r / 5)));
  const C = st.carry, k = st.pfx === 'smudge' ? (0.25 + 0.7 * op) * pr : (0.15 + 0.6 * op) * pr;
  let any = false;
  for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
    const dx = x + 0.5 - R, dy = y + 0.5 - R, dd = (dx * dx + dy * dy) / (r * r); if (dd >= 1) continue;
    const w = k * (1 - dd) * (1 - dd), i = (y * D + x) * 4, S2 = src || C;
    for (let c = 0; c < 4; c++) {
      const v = cur[i + c], nv = v + (S2[i + c] - v) * w;
      if (C) C[i + c] += (v - C[i + c]) * 0.2;   // the finger picks up a little of what it passes over
      cur[i + c] = nv;
    }
    const a = cur[i + 3];
    if (a > 1e-4) { px[i] = cur[i] / a; px[i + 1] = cur[i + 1] / a; px[i + 2] = cur[i + 2] / a; px[i + 3] = a * 255; } else px[i + 3] = 0;
    any = true;
  }
  if (!any) return;
  ctx.putImageData(im, x0, y0);
  growDirty(q.x, q.y, R + 1);
  if (st.col) st.o.colVer++;
}
function pfBoxBlur(a, D, r) {
  const out = new Float32Array(a.length), tmp = new Float32Array(a.length), n = 2 * r + 1;
  for (let y = 0; y < D; y++) for (let c = 0; c < 4; c++) {
    let s = 0; for (let x = -r; x <= r; x++) s += a[(y * D + clamp(x, 0, D - 1)) * 4 + c];
    for (let x = 0; x < D; x++) { tmp[(y * D + x) * 4 + c] = s / n; s += a[(y * D + clamp(x + r + 1, 0, D - 1)) * 4 + c] - a[(y * D + clamp(x - r, 0, D - 1)) * 4 + c]; }
  }
  for (let x = 0; x < D; x++) for (let c = 0; c < 4; c++) {
    let s = 0; for (let y = -r; y <= r; y++) s += tmp[(clamp(y, 0, D - 1) * D + x) * 4 + c];
    for (let y = 0; y < D; y++) { out[(y * D + x) * 4 + c] = s / n; s += tmp[(clamp(y + r + 1, 0, D - 1) * D + x) * 4 + c] - tmp[(clamp(y - r, 0, D - 1) * D + x) * 4 + c]; }
  }
  return out;
}
function pfEnd() {
  const st = stroke; stroke = null;
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, W, H);
  const o = st.o;
  if (st.pfx === 'lfill') {
    const P = st.pts; if (P.length < 3) { requestRender(); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of P) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    const rect = rectFromBox([x0, y0, x1, y1], 2); if (!rect || (x1 - x0) * (y1 - y0) < 4) { requestRender(); return; }
    const col = o.kind === 'char' && S.layer !== 'bg', cv = col ? colOf(o, true) : o.canvas, lc = cv.getContext('2d');
    const before = lc.getImageData(...rect);
    lc.save(); lc.globalAlpha = curOp(); lc.fillStyle = S.color; lc.beginPath(); lc.moveTo(P[0].x, P[0].y); for (const q of P) lc.lineTo(q.x, q.y); lc.closePath(); lc.fill(); lc.restore();
    const after = lc.getImageData(...rect);
    pushEntry(pixEntry(o, rect, before, after, col), 'Khoanh để tô'); if (col) o.colVer++;
    markEdited(o); requestRender(); return;
  }
  const rect = rectFromBox(st.bbox, 2);
  if (rect) {
    const before = st.before.getContext('2d').getImageData(...rect), after = st.cv.getContext('2d').getImageData(...rect);
    pushEntry(pixEntry(o, rect, before, after, st.col), st.pfx === 'blur' ? 'Làm mờ' : 'Miết màu'); if (st.col) o.colVer++;
    markEdited(o);
  }
  requestRender();
}
function pfxPreview(cv, k) {
  const w = cv.width = Math.round(cv.clientWidth * DPR) || 260, h = cv.height = Math.round(cv.clientHeight * DPR) || 80, x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  if (k === 'lfill') {
    x.beginPath(); x.ellipse(w / 2, h / 2, w * 0.36, h * 0.32, -0.15, 0, Math.PI * 2); x.fillStyle = S.color; x.globalAlpha = 0.9; x.fill(); x.globalAlpha = 1;
    x.setLineDash([6, 4]); x.strokeStyle = '#ff3b9a'; x.lineWidth = 2; x.stroke(); x.setLineDash([]);
  } else {
    const g = x.createLinearGradient(w * 0.1, 0, w * 0.9, 0); g.addColorStop(0, S.color); g.addColorStop(k === 'smudge' ? 0.35 : 0.5, S.color); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = k === 'smudge' ? g : S.color; x.fillRect(w * 0.1, h * 0.3, w * 0.8, h * 0.4);
    if (k === 'blur') { for (let i = 0; i < 6; i++) { x.globalAlpha = 0.18; x.drawImage(cv, (i % 3 - 1) * 4, (i - 2.5) * 2); } x.globalAlpha = 1; }
  }
}
