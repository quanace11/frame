/* ===== ✏️ Xưởng vẽ xương (draw a character in layers with vector lines, then bones — like Moho) =====
   A workshop of its own (#dwWrap, same look as 🦴 Xưởng ghép xương). One workshop = one bone group = one character, made of
   LAYERS drawn apart (Thân, Tay trái, Đầu…): an arm drawn on its own layer is never stuck to the body.
   ✏ Vẽ      ✏ Bút (vector line), ◯ Hình kín (closed shape filled with the fill colour), 🪣 Tô (tap inside a closed shape),
             ✋ Sửa điểm (drag a point; the 🧲 magnet moves the points round it softly, like Moho's Transform Points),
             🧽 Xoá nét. Lines are points, so a drawn line can still be bent and smoothed later.
   🦴 Xương   ✚ Thêm (drag joint → joint; starting on a bone's end = its child), ✋ Sửa (drag the ends / the middle), 🗑,
             🪄 Tự đặt xương người (skFitFigure on the drawing), each layer follows the bones it lies over (🦴 Tự động) or
             one chosen bone (cứng)
   🤸 Thử     drag a bone = turn it round its joint, drag the end of a forearm / shin = the whole limb bends (IK)
   The drawing is redrawn from its points after the bones move them, so a bent elbow is a curve, never a tear.
   ✓ Xong makes (or updates) a layer in the project: a root part whose picture p.c is the drawing at rest (taps, box, thumbs),
   p.dv = {layers} (the vector drawing, piece coords = frame coords) and p.sk = {b: bones} (same as 🦴 Xương mềm, so the
   Ghép panel's 🤸 Kéo xương poses it on every frame: f.pp[id].b). drawPuppet draws it with dwDrawDoc. Saved through
   ppPartMeta. Workshop undo of its own (snapshots); new drawing = draft in IndexedDB `draw-rig`. --- */
let DW = null;
const DW_KEY = 'draw-rig', DW_UNDO = 100, DW_STEP = 8;
const DW_COLS = ['#111111', '#ffffff', '#f1c27d', '#c68642', '#e84a4a', '#ff9f1c', '#ffd23f', '#3fb950', '#2f7bff', '#8e44ad', '#ff6fa8', '#7a7a7a'];
const dwId = () => Math.random().toString(36).slice(2, 9);
const dwClone = o => JSON.parse(JSON.stringify(o));

/* --- geometry --- */
function dwPath(ctx, pts, closed, pk) {   // smooth line through the points (Catmull-Rom); pk = straight segments; a point with k = a sharp corner
  const n = pts.length; ctx.beginPath(); if (!n) return;
  if (pk) { pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); if (closed) ctx.closePath(); return; }
  if (n === 1) { ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[0].x + 0.01, pts[0].y); return; }
  const P = closed && n > 2 ? i => pts[(i + n) % n] : i => pts[clamp(i, 0, n - 1)];
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < (closed && n > 2 ? n : n - 1); i++) { const [c1, c2, p2] = dwSeg(P, i); ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, p2.x, p2.y); }
  if (closed) ctx.closePath();
}
function dwSeg(P, i) {   // control points of the segment from point i to i+1
  const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
  const f1 = p1.k ? 0 : (p1.c ?? 1) / 6, f2 = p2.k ? 0 : (p2.c ?? 1) / 6;   // c = how round the curve is at that point (Moho's Curvature), k = sharp corner
  return [{ x: p1.x + (p2.x - p0.x) * f1, y: p1.y + (p2.y - p0.y) * f1 }, { x: p2.x - (p3.x - p1.x) * f2, y: p2.y - (p3.y - p1.y) * f2 }, p2];
}
// the drawn curve as close points (so a line with few points still bends smoothly with the bones)
function dwDense(pts, closed, pk, step = 10) {
  const n = pts.length; if (n < 2) return pts.slice();
  const P = closed && n > 2 ? i => pts[(i + n) % n] : i => pts[clamp(i, 0, n - 1)], out = [];
  for (let i = 0; i < (closed && n > 2 ? n : n - 1); i++) {
    const p1 = P(i), p2 = P(i + 1), k = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / step));
    if (pk) { for (let j = 0; j < k; j++) out.push({ x: p1.x + (p2.x - p1.x) * j / k, y: p1.y + (p2.y - p1.y) * j / k }); continue; }
    const [c1, c2] = dwSeg(P, i);
    for (let j = 0; j < k; j++) { const t = j / k, u = 1 - t; out.push({ x: u * u * u * p1.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p2.x, y: u * u * u * p1.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p2.y }); }
  }
  if (!closed) out.push({ x: pts[n - 1].x, y: pts[n - 1].y });
  return out;
}
// fewer points, same line (Ramer–Douglas–Peucker): what the hand drew, not a re-drawn line
function dwSimplify(pts, eps) {
  if (pts.length < 3) return pts.map(q => ({ x: q.x, y: q.y }));
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let bi = -1, bd = eps; for (let i = a + 1; i < b; i++) { const d = skSegDist(pts[i].x, pts[i].y, pts[a].x, pts[a].y, pts[b].x, pts[b].y); if (d > bd) { bd = d; bi = i; } } if (bi > 0) { keep[bi] = 1; st.push([a, bi], [bi, b]); } }
  return pts.filter((q, i) => keep[i]).map(q => { const o = { x: q.x, y: q.y }; if (q.pr != null) o.pr = q.pr; if (q.i != null) o.i = q.i; return o; });
}
// ✍ a line whose width changes point by point (q.p = width × p, from the pen's pressure or 📏): short round segments
function dwVarLine(ctx, st, fn) {   // one filled outline (left side, round end, right side back), not hundreds of small strokes
  const n = st.pts.length; if (n < 2) return;
  const segs = st.closed && n > 2 ? n : n - 1, m = i => st.pts[(i + n) % n].p ?? 1, d = [], per = [];
  const P = st.closed && n > 2 ? i => st.pts[(i + n) % n] : i => st.pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < segs; i++) {
    const p1 = P(i), p2 = P(i + 1), k = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 6)), [c1, c2] = st.pk ? [p1, p2] : dwSeg(P, i);
    for (let j = 0; j < k; j++) { const t = j / k, u = 1 - t; d.push({ x: u * u * u * p1.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p2.x, y: u * u * u * p1.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p2.y }); per.push(m(i) + (m(i + 1) - m(i)) * t); }
  }
  if (!st.closed) { d.push({ x: st.pts[n - 1].x, y: st.pts[n - 1].y }); per.push(m(n - 1)); }
  const Q = fn ? d.map(fn) : d, N = Q.length, L = [], R = [];
  for (let i = 0; i < N; i++) {
    const a = Q[st.closed ? (i - 1 + N) % N : Math.max(0, i - 1)], b = Q[st.closed ? (i + 1) % N : Math.min(N - 1, i + 1)];
    let nx = a.y - b.y, ny = b.x - a.x; const l = Math.hypot(nx, ny) || 1, h = Math.max(0.3, st.w * per[i]) / 2; nx *= h / l; ny *= h / l;
    L.push({ x: Q[i].x + nx, y: Q[i].y + ny }); R.push({ x: Q[i].x - nx, y: Q[i].y - ny });
  }
  ctx.beginPath(); ctx.fillStyle = dwCol(st.c);
  if (st.closed) { L.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); R.reverse().forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); ctx.fill('evenodd'); return; }
  L.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
  for (let i = N - 1; i >= 0; i--) ctx.lineTo(R[i].x, R[i].y);
  ctx.closePath(); ctx.fill();
  for (const i of [0, N - 1]) { ctx.beginPath(); ctx.arc(Q[i].x, Q[i].y, Math.max(0.3, st.w * per[i]) / 2, 0, Math.PI * 2); ctx.fill(); }   // round ends
}
const dwStrokePts = st => { const a = st.holes && st.holes.length ? st.pts.concat(...st.holes) : st.pts; return st.seed ? a.concat([st.seed]) : a; };
const dwLineOf = st => st.w > 0 || !st.seed;   // the points shown / edited: lines (a 🪣 fill follows them by itself)
function dwInPoly(p, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; }
function dwStrokeDist(p, st) { let d = Infinity; const n = st.pts.length; for (let i = 0; i < n - 1 + (st.closed ? 1 : 0); i++) { const a = st.pts[i], b = st.pts[(i + 1) % n]; d = Math.min(d, skSegDist(p.x, p.y, a.x, a.y, b.x, b.y)); } if (n === 1) d = Math.hypot(p.x - st.pts[0].x, p.y - st.pts[0].y); return d; }
function dwHull(pts) {
  const P = [...pts].sort((a, b) => a.x - b.x || a.y - b.y); if (P.length < 3) return P;
  const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/* --- which bones move a layer: the chosen one (cứng), or the bones lying over the layer's drawing (🦴 Tự động) --- */
const dwSetCache = new WeakMap();
function dwLayerBones(layer, bones, bk) {
  if (layer.bind && bones.some(b => b.id === layer.bind)) return { set: [layer.bind], rigid: true };
  const pts = []; layer.strokes.forEach(st => pts.push(...st.pts));
  const key = (bk || JSON.stringify(bones)) + ':' + pts.length + ':' + (pts[0] ? pts[0].x + ',' + pts[0].y : '');
  const old = dwSetCache.get(layer); if (old && old.key === key) return old.v;
  let v;
  if (!pts.length || !bones.length) v = { set: [], rigid: true };
  else {
    const hull = dwHull(pts), set = bones.filter(b => { let n = 0; for (let k = 0; k <= 10; k++) if (dwInPoly({ x: b.x + (b.ex - b.x) * k / 10, y: b.y + (b.ey - b.y) * k / 10 }, hull)) n++; return n >= 6; }).map(b => b.id);
    if (!set.length) {   // no bone over it (a small hat, an eye): the nearest bone carries it
      const c = pts.reduce((a, q) => ({ x: a.x + q.x / pts.length, y: a.y + q.y / pts.length }), { x: 0, y: 0 });
      let bd = Infinity, bi = null; for (const b of bones) { const e = skSegDist(c.x, c.y, b.x, b.y, b.ex, b.ey); if (e < bd) { bd = e; bi = b.id; } }
      set.push(bi);
    }
    v = { set, rigid: set.length === 1 };
  }
  dwSetCache.set(layer, { key, v }); return v;
}
// a function moving a rest point of the layer with the bones (null = it does not move)
function dwSkinFn(layer, bones, mats, bk) {
  const { set, rigid } = dwLayerBones(layer, bones, bk); if (!set.length) return null;
  if (rigid && set.length === 1) { const m = mats[set[0]]; return m ? q => mApply(m, q.x, q.y) : null; }
  const by = {}; bones.forEach(b => by[b.id] = b); const inSet = new Set(set);
  const joints = [];   // child b in the set, parent a in the set or right above it (the shoulder blends into the body)
  for (const id of set) {
    const b = by[id], a = b && b.par && by[b.par]; if (!a) continue;
    const lb = Math.hypot(b.ex - b.x, b.ey - b.y), la = Math.hypot(a.ex - a.x, a.ey - a.y); if (lb < 1) continue;
    joints.push({ a: a.id, b: id, x: b.x, y: b.y, ux: (b.ex - b.x) / lb, uy: (b.ey - b.y) / lb, R: clamp((S.skSoft || 1) * 0.035 * H, 6, 0.45 * Math.max(4, Math.min(lb, la || lb))) });
  }
  const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  return q => {
    let o = set[0], bd = Infinity; for (const id of set) { const b = by[id], e = skSegDist(q.x, q.y, b.x, b.y, b.ex, b.ey); if (e < bd) { bd = e; o = id; } }
    let J = null, jd = Infinity; for (const j of joints) { if (j.a !== o && j.b !== o) continue; const e = Math.hypot(q.x - j.x, q.y - j.y); if (e < 2.5 * j.R && e < jd) { jd = e; J = j; } }
    let w = [[o, 1]];
    if (J) {
      let t = sm(((q.x - J.x) * J.ux + (q.y - J.y) * J.uy + J.R) / (2 * J.R));
      t = o === J.b ? Math.max(t, 0.5) : Math.min(t, 0.5) * (1 - sm((jd - J.R) / (1.5 * J.R)));
      if (!inSet.has(J.a)) t = Math.max(t, 0.5);
      w = t >= 1 ? [[J.b, 1]] : t <= 0 ? [[J.a, 1]] : [[J.b, t], [J.a, 1 - t]];
    }
    let x = 0, y = 0; for (const [id, k] of w) { const m = mats[id]; x += k * (m[0] * q.x + m[2] * q.y + m[4]); y += k * (m[1] * q.x + m[3] * q.y + m[5]); }
    return { x, y };
  };
}
/* 🔀 a layer with several pictures (like Moho's switch layer: a face laughing / crying / silly): L.vars = [{id, name, strokes}],
   L.vi = the picture shown at rest / edited in the workshop (L.strokes points at it there, dwNorm); on the timeline the pose
   field q.sw = {layerId: index} picks one per frame (holds until the next keyframe) */
function dwStrokesOf(L, sw, swm) {
  if (!L.vars || !L.vars.length) return L.strokes;
  const m = L.mo && swm && swm[L.id]; if (m) return dwMorph(L, m[0], m[1], m[2]);   // 〰 Chuyển dần: between 2 pictures
  const i = sw && sw[L.id] != null ? sw[L.id] : (L.vi || 0); return (L.vars[i] || L.vars[0]).strokes;
}
/* --- 〰 Chuyển dần giữa 2 hình (like Moho's interpolated switch layer / point animation): the k-th line of picture A turns into
   the k-th line of picture B. Same number of points (a picture made with ＋ Chép hình then edited) = the points move; otherwise
   both lines are re-drawn with as many points along them (a loop starts where it matches best). A line only one picture has
   pops at half way. Colours, widths and fills blend. Pairs are cached on the line objects (they are never edited in place
   outside the workshop). --- */
const dwMorphC = new WeakMap();
function dwHexMix(a, b, t) {
  if (!a || !b || a === b || a[0] !== '#' || b[0] !== '#' || a.length !== 7 || b.length !== 7) return t < 0.5 ? a : b;
  const A = hexToRgb(a), B = hexToRgb(b); return '#' + A.map((v, k) => Math.round(v + (B[k] - v) * t).toString(16).padStart(2, '0')).join('');
}
function dwArcRes(d, n, closed) {   // n points evenly along polyline d
  const pts = closed ? [...d, d[0]] : d, cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const L = cum[cum.length - 1] || 1, out = []; let j = 0;
  for (let k = 0; k < n; k++) { const s = closed ? L * k / n : L * k / Math.max(1, n - 1); while (j < cum.length - 2 && cum[j + 1] < s) j++; const u = clamp((s - cum[j]) / ((cum[j + 1] - cum[j]) || 1), 0, 1); out.push({ x: pts[j].x + (pts[j + 1 < pts.length ? j + 1 : j].x - pts[j].x) * u, y: pts[j].y + (pts[j + 1 < pts.length ? j + 1 : j].y - pts[j].y) * u }); }
  return out;
}
function dwMorphPair(a, b) {
  let m = dwMorphC.get(a); if (!m) dwMorphC.set(a, m = new WeakMap()); let r = m.get(b); if (r) return r;
  const same = a.pts.length === b.pts.length && !!a.pk === !!b.pk;
  if (same) r = { same, pa: a.pts, pb: b.pts };
  else {
    const da = dwDense(a.pts, a.closed, a.pk, 4), db = dwDense(b.pts, b.closed, b.pk, 4), n = clamp(Math.max(da.length, db.length), 8, 160);
    const pa = dwArcRes(da, n, a.closed); let pb = dwArcRes(db, n, b.closed);
    if (a.closed) { let best = 0, bd = Infinity; for (let o = 0; o < n; o++) { let e = 0; for (let i = 0; i < n; i += 2) { const q = pb[(i + o) % n]; e += (q.x - pa[i].x) ** 2 + (q.y - pa[i].y) ** 2; } if (e < bd) { bd = e; best = o; } } pb = pb.map((_, i) => pb[(i + best) % n]); }
    else { const fw = Math.hypot(pb[0].x - pa[0].x, pb[0].y - pa[0].y), bw = Math.hypot(pb[n - 1].x - pa[0].x, pb[n - 1].y - pa[0].y); if (bw < fw) pb = pb.slice().reverse(); }
    r = { same, pa, pb };
  }
  m.set(b, r); return r;
}
function dwMorph(L, ia, ib, t) {
  const A = (L.vars[ia] || L.vars[0]).strokes, B = (L.vars[ib] || L.vars[0]).strokes;
  if (t <= 0 || A === B) return A; if (t >= 1) return B;
  const out = [];
  for (let k = 0; k < Math.max(A.length, B.length); k++) {
    const a = A[k], b = B[k];
    if (!a || !b || !!a.closed !== !!b.closed || a.pts.length < 2 || b.pts.length < 2) { const x = t < 0.5 ? a : b; if (x) out.push(x); continue; }
    const { same, pa, pb } = dwMorphPair(a, b), near = t < 0.5 ? a : b;
    const pts = pa.map((q, i) => {
      const r = pb[i], o = { x: q.x + (r.x - q.x) * t, y: q.y + (r.y - q.y) * t }; if (!same) return o;
      if (q.k && r.k) o.k = 1; else if (q.k || r.k || q.c != null || r.c != null) o.c = (q.k ? 0 : q.c ?? 1) + ((r.k ? 0 : r.c ?? 1) - (q.k ? 0 : q.c ?? 1)) * t;
      if (q.p != null || r.p != null) o.p = (q.p ?? 1) + ((r.p ?? 1) - (q.p ?? 1)) * t; return o;
    });
    const st = { ...near, pts, c: dwHexMix(a.c, b.c, t), w: (a.w || 0) + ((b.w || 0) - (a.w || 0)) * t, fill: a.fill && b.fill ? dwHexMix(a.fill, b.fill, t) : near.fill, pk: same ? near.pk : !!(a.pk && b.pk) };
    if (!same) { delete st.vw; delete st.holes; if (!st.pk) st.pts = pts.map(q => ({ ...q, k: 1 })); }
    out.push(st);
  }
  return out;
}
function dwNorm(doc) { for (const L of (doc && doc.layers) || []) if (L.vars && L.vars.length) { L.vi = clamp(L.vi || 0, 0, L.vars.length - 1); L.strokes = L.vars[L.vi].strokes; } return doc; }
const dwAllStrokes = L => L.vars && L.vars.length ? L.vars.flatMap(v => v.strokes) : L.strokes;
/* --- 🧠 Xương thông minh của hình vẽ (like Moho's smart bone actions): turning a control bone moves the drawing's points, e.g. a
   bent elbow keeps its shape, a head bone turned sideways turns the face. doc.smart = [{id, bone, keys: [{a, d}]}]: `a` = the
   control bone's angle (degrees from rest, both sides), d = {strokeId: [dx0, dy0, dx1, dy1, …]} = rest-space offsets of that
   line's points at that angle. Angle 0 = no offsets; between 2 keys the offsets blend, past the last key they hold. A line
   whose number of points changed since (➕ Điểm, 🧽) is skipped. Applied before the bones bend the drawing (dwDrawDoc), so it
   works on the timeline, in export, ✓ save, ZIP and 🧍 Kho with no extra field (it lives inside p.dv). --- */
const dwSmList = doc => (doc && doc.smart) || [];
function dwSmDelta(doc, ang) {
  const list = dwSmList(doc); if (!list.length || !ang) return null; let out = null;
  for (const s of list) {
    const A = ang[s.bone] || 0; if (Math.abs(A) < 0.01 || !s.keys || !s.keys.length) continue;
    const ks = [{ a: 0, d: {} }, ...s.keys].sort((u, v) => u.a - v.a), i = ks.findIndex(k => k.a >= A);
    let k0, k1, t = 0;
    if (i < 0) k0 = k1 = ks[ks.length - 1]; else if (i === 0) k0 = k1 = ks[0]; else { k0 = ks[i - 1]; k1 = ks[i]; t = (A - k0.a) / ((k1.a - k0.a) || 1); }
    for (const id of new Set([...Object.keys(k0.d), ...Object.keys(k1.d)])) {
      const a = k0.d[id], b = k1.d[id], n = (a || b).length; out = out || {};
      const o = out[id] || (out[id] = new Array(n).fill(0)); if (o.length !== n) continue;
      for (let j = 0; j < n; j++) o[j] += (a && a.length === n ? a[j] : 0) * (1 - t) + (b && b.length === n ? b[j] : 0) * t;
    }
  }
  return out;
}
function dwSmSt(st, smd) {
  const d = smd && smd[st.id]; if (!d || d.length !== st.pts.length * 2) return st;
  return { ...st, pts: st.pts.map((q, i) => ({ ...q, x: q.x + d[2 * i], y: q.y + d[2 * i + 1] })) };
}
// draw a vector drawing, bones turned by ang ({boneId: degrees}; null = rest)
function dwDrawDoc(ctx, doc, bones, ang, opt) {
  if (!doc || !doc.layers) return; opt = opt || {};
  const bent = ang && bones && bones.length && Object.keys(ang).some(k => Math.abs(ang[k]) > 0.01), mats = bent ? skMats({ sk: { b: bones } }, ang) : null;
  const bk = mats ? JSON.stringify(bones) : '', smd = bent ? dwSmDelta(doc, ang) : null;   // 🧠 smart bones: points moved at this angle
  if (smd) opt = { ...opt, smd };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  let base = null;   // the last plain layer below: ✂ mask layers only show inside its filled shapes (like Moho's masking)
  for (const L of doc.layers) {
    if (L.hide && !opt.all) continue;
    const fn = mats ? dwSkinFn(L, bones, mats, bk) : null, fade = opt.focus && opt.focus !== L.id;
    ctx.globalAlpha = fade ? 0.35 : 1;
    if (L.clip && base) {
      const T = ctx.getTransform(), off = dwOffscreen(ctx.canvas.width, ctx.canvas.height), o = off.getContext('2d');
      o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, off.width, off.height); o.setTransform(T); o.lineCap = 'round'; o.lineJoin = 'round';
      dwDrawLayer(o, L, fn, opt); o.globalCompositeOperation = 'destination-in'; dwDrawLayer(o, base.L, base.fn, opt, true); o.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, 0, 0); ctx.restore(); continue;
    }
    dwDrawLayer(ctx, L, fn, opt); base = { L, fn };
  }
  ctx.restore();
}
function dwDrawLayer(ctx, L, fn, opt, maskOnly) {   // maskOnly: just the filled shapes, solid (the mask of a ✂ layer)
  for (const st0 of dwStrokesOf(L, opt && opt.sw, opt && opt.swm)) {
    const st = dwSmSt(st0, opt && opt.smd), pts = fn ? dwDense(st.pts, st.closed, st.pk, 14).map(fn) : st.pts, pk = fn ? true : st.pk;
    if (st.fill && st.closed && pts.length > 2) {
      dwPath(ctx, pts, true, pk);
      for (const h of st.holes || []) { const hp = fn ? h.map(fn) : h; hp.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); }
      ctx.fillStyle = maskOnly ? '#000' : dwCol(st.fill); ctx.fill('evenodd');
    }
    if (st.w > 0 && !maskOnly) {
      if (st.vw) dwVarLine(ctx, st, fn);
      else { dwPath(ctx, pts, st.closed, pk); ctx.strokeStyle = dwCol(st.c); ctx.lineWidth = st.w; ctx.stroke(); }
    }
  }
}
let dwOffC = null;
function dwOffscreen(w, h) { if (!dwOffC) dwOffC = makeCanvas(w, h); if (dwOffC.width !== w || dwOffC.height !== h) { dwOffC.width = w; dwOffC.height = h; } return dwOffC; }
// drawPuppet: a part drawn in the workshop (its pose q.b bends the drawing; ✎ Đặt xương shows the rest)
function dwDrawPart(ctx, p, M, q) {
  ctx.save(); ctx.transform(...M);
  dwDrawDoc(ctx, p.dv, skBones(p), skRestId === p.id ? null : skAngles(q), { sw: q && q.sw, swm: q && q.swm });
  ctx.restore();
}
// the drawing at rest as a picture (cropped): {c, x, y} or null when empty
function dwRaster(doc) {
  const cv = makeCanvas(W, H), x = cv.getContext('2d'); dwDrawDoc(x, doc, null, null);
  const d = x.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y += 2) for (let X = 0; X < W; X += 2) if (d[(y * W + X) * 4 + 3] > 4) { if (X < x0) x0 = X; if (X > x1) x1 = X; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { cv.width = 0; return null; }
  x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(W - 1, x1 + 4); y1 = Math.min(H - 1, y1 + 4);
  const c = makeCanvas(x1 - x0 + 1, y1 - y0 + 1); c.getContext('2d').drawImage(cv, -x0, -y0); cv.width = 0;
  return { c, x: x0, y: y0 };
}

const DW_DYN = [[0, 'Tắt'], [0.35, 'Ít'], [0.65, 'Vừa'], [1, 'Nhiều']];
/* --- workshop state + undo --- */
const dwLayer = () => DW && DW.doc.layers.find(l => l.id === DW.sel);
const dwSnap = () => JSON.stringify({ d: DW.doc, b: DW.bones });
function dwPush() { DW.undo.push(dwSnap()); if (DW.undo.length > DW_UNDO) DW.undo.shift(); DW.redo = []; DW.dirty = true; dwDraftSoon(); }
function dwPutBack(s) { const o = JSON.parse(s); DW.psel = null; DW.node = null; DW.doc = dwNorm(o.d); DW.bones = o.b; if (!dwLayer()) DW.sel = DW.doc.layers.length ? DW.doc.layers[DW.doc.layers.length - 1].id : null; }
function dwUndo() { if (!DW.undo.length) return; DW.redo.push(dwSnap()); dwPutBack(DW.undo.pop()); dwSync(); dwDraw(); dwDraftSoon(); }
function dwRedo() { if (!DW.redo.length) return; DW.undo.push(dwSnap()); dwPutBack(DW.redo.pop()); dwSync(); dwDraw(); dwDraftSoon(); }
let dwDraftT = null;
function dwDraftSoon() { if (!DW || DW.edit) return; clearTimeout(dwDraftT); dwDraftT = setTimeout(dwDraftSave, 1200); }
async function dwDraftSave() { clearTimeout(dwDraftT); dwDraftT = null; if (!DW || DW.edit) return; try { await idbPut(DW_KEY, DW.doc.layers.some(l => l.strokes.length) || DW.bones.length ? { t: Date.now(), doc: DW.doc, bones: DW.bones } : null); } catch (e) { console.warn('draw-rig draft', e); } }
function dwAddLayer(name) {
  const L = { id: dwId(), name: name || 'Lớp ' + (DW.doc.layers.length + 1), bind: null, hide: false, strokes: [] };
  DW.doc.layers.push(L); DW.sel = L.id; return L;
}
// a stroke into the selected layer (API used by the canvas and by tests); pts in frame coords
function dwAddStroke(pts, o) {
  o = o || {}; if (!DW || pts.length < 1) return null;
  let L = dwLayer(); if (!L) L = dwAddLayer();
  const scr = DW.vw ? DW.vw[0] / DPR : 1;   // closing a loop: the two ends meet within ~22 screen px
  let rs = o.simplify ? dwSimplify(pts, 0.7 / scr) : pts.map(q => ({ ...q })), closed = !!o.closed;
  if (o.simplify && DW.snap !== false && rs.length > 1) {   // 🧲 the two ends weld onto points / lines already there
    const a = dwSnapPt(rs[0]); if (a) Object.assign(rs[0], a);
    const z = rs[rs.length - 1], self = Math.hypot(z.x - rs[0].x, z.y - rs[0].y) < 14 / scr && rs.length > 3;
    const b = self ? null : dwSnapPt(z); if (b) Object.assign(z, b); else if (self && !closed) closed = true;
  }
  if (!closed && !o.simplify && o.autoClose !== false && rs.length > 6 && Math.hypot(rs[0].x - rs[rs.length - 1].x, rs[0].y - rs[rs.length - 1].y) < 22 / scr) closed = true;
  if (closed && rs.length > 3 && Math.hypot(rs[0].x - rs[rs.length - 1].x, rs[0].y - rs[rs.length - 1].y) < DW_STEP) rs = rs.slice(0, -1);
  let vw = false;
  if (DW.press !== false && rs.some(q => q.pr != null)) { const prs = rs.map(q => q.pr ?? 0.5); if (Math.max(...prs) - Math.min(...prs) > 0.05) { vw = true; rs.forEach((q, i) => { q.p = Math.round((0.25 + 1.5 * prs[i]) * 100) / 100; }); } }
  rs.forEach(q => { delete q.pr; });
  const fl = closed && (o.fill || (DW.tool === 'shape' ? DW.fill : null)) || null, st = { id: dwId(), pts: rs, c: o.c || (fl && DW.ink !== false ? '#111111' : DW.color), w: o.w != null ? o.w : DW.width, closed, fill: fl };
  if (vw) st.vw = true;
  if (o.simplify && !closed && DW.snap !== false) { const j = dwJoin(L, st); if (j) return j; }   // drawn on from the end of a line = one line
  L.strokes.push(st); return st;
}

/* --- open / close --- */
async function dwOpen(editRoot) {
  if (DW) return;
  if (playing) stopPlay(); commitFloating();
  DW = { doc: { layers: [] }, bones: [], sel: null, mode: 'draw', tool: 'pen', btool: 'add', selB: null, color: '#111111', fill: '#f1c27d', width: 6, mag: 40, pose: {}, undo: [], redo: [], edit: null, dirty: false, vw: null, ref: null, ik: true };
  if (editRoot) {
    const p = ppPart(editRoot); if (!p || !p.dv) { DW = null; toast('Layer này không vẽ bằng ✏️ Xưởng vẽ xương'); return; }
    DW.edit = p.id; DW.doc = dwClone(p.dv); DW.bones = dwClone(skBones(p));
  } else {
    let d = null; try { d = await idbGet(DW_KEY); } catch (e) { d = null; }
    if (d && d.doc) { DW.doc = d.doc; DW.bones = d.bones || []; toast('Mở tiếp hình đang vẽ dở. 🗑 Bỏ hết để vẽ nhân vật khác', 3500); }
  }
  dwNorm(DW.doc); if (!DW.doc.layers.length) { dwAddLayer('Thân'); }
  DW.sel = DW.doc.layers[DW.doc.layers.length - 1].id;
  try {   // the frame being viewed (background, drawings, other characters' frame content) to draw over and pick colours from
    const f = curFrame(); await ensureLoaded(f); const bg = typeof bgOf === 'function' ? bgOf(f) : null; if (bg) await ensureLoaded(bg);
    const fc = makeCanvas(W, H); drawFrameBase(fc.getContext('2d'), f, bg, true); DW.frame = fc; DW.showFrame = true;
  } catch (e) { console.warn('draw-rig frame', e); }
  dwBuild(); dwSync(); dwFit(); dwDraw();
}
async function dwClose(done) {
  if (!DW) return;
  if (!done && DW.edit && DW.dirty) {
    const v = await modal({ title: 'Đóng xưởng vẽ?', html: '<p>Bỏ các thay đổi của nhân vật này?</p>', buttons: [{ label: 'Ở lại', value: null }, { label: 'Bỏ thay đổi', value: 1, cls: 'danger' }] });
    if (!v) return;
  }
  if (!DW.edit && !done) await dwDraftSave();
  document.removeEventListener('keydown', dwKey, true); if (DW.ro) DW.ro.disconnect();
  DW.el.remove(); DW = null; requestRender();
}
const DW_MODES = [['draw', '✏ Vẽ'], ['bone', '🦴 Xương'], ['smart', '🧠 Thông minh'], ['pose', '🤸 Thử dáng']];
const DW_TOOLS = [['pen', '✏ Bút', 'Vẽ nét tay: giữ đúng đường bạn vẽ, bớt điểm thừa'], ['node', '✚ Chấm điểm', 'Như Add Point của Moho: chạm từng điểm để dựng đường (chấm sát nhau cũng được), kéo để chỉnh điểm vừa chấm; chạm điểm đầu = khép kín, chạm 2 lần điểm cuối hoặc ✓ = xong'], ['shape', '◯ Hình kín', 'Vẽ 1 vòng kín, tự tô màu tô'], ['fill', '🪣 Tô vùng', 'Chạm vào trong vùng được các nét bao quanh để tô (tự bịt khe nhỏ; vùng hở thì báo, không tô tràn)'], ['edit', '✋ Sửa điểm', 'Kéo 1 điểm của nét; 🧲 nam châm kéo mềm các điểm quanh nó'], ['erase', '🧽 Xoá nét', 'Chạm / quẹt qua nét để xoá'], ['move', '✥ Dời lớp', 'Kéo để dời cả lớp đang chọn (mọi hình của lớp)'], ['geo', '⬭ Vẽ hình', 'Kéo để vẽ chữ nhật, tròn, sao, mũi tên, đường thẳng'], ['pts', '➕ Điểm', 'Thêm / xoá điểm, làm mượt, góc nhọn (như Add Point, Curvature của Moho)'], ['style', '🖌 Đổi nét', 'Chạm 1 nét: đổi sang màu nét + độ dày đang chọn'], ['pick', '💧 Hút màu', 'Chạm để lấy màu từ hình vẽ, ảnh mẫu hoặc nền của frame phía sau']];
const DW_GEO = [['rect', '▭ Chữ nhật'], ['oval', '◯ Tròn'], ['star', '☆ Sao'], ['arrow', '➜ Mũi tên'], ['line', '╱ Thẳng']];
const DW_PTM = [['add', '➕ Thêm điểm'], ['del', '➖ Xoá điểm'], ['smooth', '〰 Làm mượt'], ['peak', '◣ Góc nhọn / cong (chạm 1 điểm)'], ['curve', '〰 Độ cong (kéo trái / phải trên điểm)'], ['cut', '✂ Cắt nét (chạm chỗ cắt)'], ['dele', '✂ Xoá đoạn (chạm đoạn giữa 2 điểm)'], ['wid', '📏 Độ dày điểm (kéo lên / xuống)']];
function dwBuild() {
  const el = document.createElement('div'); el.id = 'dwWrap';
  el.innerHTML = `<div class="rs-top"><b class="rs-title">✏️ Xưởng vẽ xương</b>
  <span class="rs-modes">${DW_MODES.map(([k, l]) => `<button class="chip" data-dwm="${k}">${l}</button>`).join('')}</span>
  <span class="rs-gap"></span>
  <button class="chip" id="dwUndo" title="Hoàn tác (trong xưởng)">↶</button><button class="chip" id="dwRedo" title="Làm lại">↷</button>
  <button class="chip" id="dwFrameBtn" title="Hiện / ẩn hình của frame đang xem (nền, hình vẽ) mờ phía sau, để vẽ đúng chỗ và hút màu nền">🎞 Frame</button>
  <button class="chip" id="dwRefBtn" title="Đặt 1 ảnh mờ bên dưới để đồ theo (không lưu vào nhân vật)">🖼 Ảnh mẫu</button>
  <button class="chip on" id="dwDone">✓ Xong</button><button class="chip" id="dwClose" title="Đóng (hình vẽ dở vẫn được giữ)">✕</button></div>
<div class="rs-main"><canvas id="dwCv"></canvas><div class="rs-zoom"><button class="chip" data-dwz="-1">−</button><button class="chip" data-dwz="0">⛶</button><button class="chip" data-dwz="1">＋</button></div></div>
<div class="rs-side"><div class="rs-hint" id="dwHint"></div><div class="rs-tools" id="dwTools"></div><div class="rs-props" id="dwProps"></div>
<div class="rs-props"><div class="rs-row"><b style="flex:1">🗂 Lớp trong nhóm xương</b><button class="chip" id="dwAddL" title="Thêm lớp để vẽ riêng 1 bộ phận (tay, chân, đầu…)">＋ Lớp</button></div><div id="dwLayers" class="dw-layers"></div></div></div>
<input type="file" id="dwRefFile" accept="image/*" hidden>`;
  document.body.append(el); DW.el = el; DW.cv = el.querySelector('#dwCv');
  el.querySelectorAll('[data-dwm]').forEach(b => b.addEventListener('click', () => dwMode(b.dataset.dwm)));
  el.querySelector('#dwUndo').addEventListener('click', dwUndo); el.querySelector('#dwRedo').addEventListener('click', dwRedo);
  el.querySelector('#dwDone').addEventListener('click', dwFinish); el.querySelector('#dwClose').addEventListener('click', () => dwClose(false));
  el.querySelector('#dwAddL').addEventListener('click', () => { dwPush(); dwAddLayer(); dwSync(); dwDraw(); });
  el.querySelector('#dwRefBtn').addEventListener('click', () => { if (DW.ref) { DW.ref = null; dwSync(); dwDraw(); } else el.querySelector('#dwRefFile').click(); });
  el.querySelector('#dwRefFile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { DW.ref = await createImageBitmap(f); } catch (er) { toast('Không mở được ảnh'); } dwSync(); dwDraw(); });
  el.querySelectorAll('[data-dwz]').forEach(b => b.addEventListener('click', () => { const k = +b.dataset.dwz; if (!k) { DW.zoomed = false; dwFit(); } else dwZoomAt(k > 0 ? 1.25 : 0.8); dwDraw(); }));
  const cv = DW.cv;
  cv.addEventListener('pointerdown', dwDown); cv.addEventListener('pointermove', dwMove); cv.addEventListener('pointerup', dwUp); cv.addEventListener('pointercancel', dwUp);
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); dwZoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, (e.clientX - r.left) * DPR, (e.clientY - r.top) * DPR); dwDraw(); }, { passive: false });
  DW.ro = new ResizeObserver(() => { const r = cv.getBoundingClientRect(), w = Math.max(1, Math.round(r.width * DPR)), h = Math.max(1, Math.round(r.height * DPR)); if (w === cv.width && h === cv.height) return; cv.width = w; cv.height = h; if (!DW.zoomed) dwFit(); dwDraw(); });
  DW.ro.observe(cv);
  document.addEventListener('keydown', dwKey, true);
}
function dwKey(e) {
  if (!DW || document.querySelector('.ov') || typingIn(e)) return;
  const k = e.key.toLowerCase(); e.stopPropagation();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? dwRedo() : dwUndo(); }
  else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); dwRedo(); }
  else if (k === 'escape') { e.preventDefault(); dwClose(false); }
}
function dwMode(m) { if ((m === 'smart') !== (DW.mode === 'smart')) DW.pose = {}; DW.mode = m; DW.pose = DW.pose || {}; dwSync(); dwDraw(); }
function dwFit() { const cv = DW.cv, w = cv.width || 1, h = cv.height || 1, k = Math.min(w / W, h / H) * 0.92; DW.vw = [k, 0, 0, k, (w - W * k) / 2, (h - H * k) / 2]; }
function dwZoomAt(f, cx, cy) { const v = DW.vw, cv = DW.cv; cx = cx == null ? cv.width / 2 : cx; cy = cy == null ? cv.height / 2 : cy; DW.zoomed = true; const k = clamp(v[0] * f, 0.05, 40), g = k / v[0]; DW.vw = [k, 0, 0, k, cx - (cx - v[4]) * g, cy - (cy - v[5]) * g]; }
const dwDoc = e => { const r = DW.cv.getBoundingClientRect(), x = (e.clientX - r.left) * DPR, y = (e.clientY - r.top) * DPR; return mApply(mInv(DW.vw), x, y); };

/* --- side panel --- */
function dwSync() {
  if (!DW) return; const el = DW.el, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  el.querySelectorAll('[data-dwm]').forEach(b => b.classList.toggle('on', b.dataset.dwm === DW.mode));
  el.querySelector('#dwRefBtn').textContent = DW.ref ? '🖼 Bỏ ảnh mẫu' : '🖼 Ảnh mẫu';
  el.querySelector('#dwFrameBtn').classList.toggle('on', !!(DW.frame && DW.showFrame)); el.querySelector('#dwFrameBtn').disabled = !DW.frame;
  const hint = { draw: 'Mỗi bộ phận (thân, tay, chân, đầu…) vẽ ở 1 lớp riêng, bấm ＋ Lớp để thêm. Nét vẽ xong vẫn kéo điểm để chỉnh được.', bone: 'Kéo từ khớp này tới khớp kia = 1 xương (bắt đầu ở đầu 1 xương cũ = xương con). Hoặc 🪄 Tự đặt xương người rồi kéo chấm cho đúng khớp.', pose: 'Kéo 1 xương = xoay quanh khớp. Kéo đầu cẳng tay / ống chân = cả tay / chân gập theo. Chỉ để thử, không lưu.', smart: '① Kéo 1 xương = xoay nó (xương điều khiển). ② Ở góc chỗ hình bị méo (khuỷu gập, đầu quay), kéo điểm của nét cho đẹp. Góc ở giữa app tự chuyển dần. Sửa được nhiều góc, cả 2 phía.' }[DW.mode];
  el.querySelector('#dwHint').textContent = hint;
  let tools = '', props = '';
  if (DW.mode === 'draw') {
    const tb = ks => DW_TOOLS.filter(t => ks.includes(t[0])).map(([k, l, t]) => `<button class="chip${DW.tool === k ? ' on' : ''}" data-dwt="${k}" title="${t}">${l}</button>`).join('');
    tools = `<div class="rs-row"><span class="lbl dw-grp">Vẽ</span>${tb(['pen', 'node', 'shape', 'geo'])}</div><div class="rs-row"><span class="lbl dw-grp">Sửa</span>${tb(['edit', 'pts', 'move', 'erase'])}</div><div class="rs-row"><span class="lbl dw-grp">Tô</span>${tb(['fill', 'style', 'pick'])}</div>` + `<button class="chip" id="dwFace" title="Thêm lớp Mặt có sẵn 6 biểu cảm vẽ bằng nét (bình thường, cười, khóc, ngớ ngẩn, tức, ngạc nhiên), đặt lên đầu. Ngoài timeline chạm 1 mặt để đổi">😀 Mặt biểu cảm</button>`;
    props = (DW.tool === 'geo' ? `<div class="rs-row">${DW_GEO.map(([k, l]) => `<button class="chip${(DW.geo || 'rect') === k ? ' on' : ''}" data-dwgeo="${k}">${l}</button>`).join('')}<label class="lbl"><input type="checkbox" id="dwGeoFill"${DW.geoFill !== false ? ' checked' : ''}> Tô màu</label></div>` : '')
      + (DW.tool === 'edit' && DW.psel ? `<div class="rs-row"><span class="lbl" title="Độ cong ở các điểm đang chọn: 0 = góc nhọn, 1 = bình thường, 2,5 = rất tròn">〰 Độ cong ${DW.psel.size} điểm</span><input type="range" id="dwCurv" min="0" max="2.5" step="0.05" value="${(() => { const q = [...DW.psel][0]; return q.k ? 0 : q.c ?? 1; })()}" style="flex:1"><button class="chip" id="dwSharp">◣ Nhọn</button><button class="chip" id="dwRound">◯ Tròn</button></div>` : '')
      + (DW.tool === 'pts' || DW.tool === 'edit' ? `<div class="rs-row"><button class="chip" id="dwReduce" title="Bớt điểm thừa trên mọi nét của lớp đang chọn (góc nhọn giữ nguyên)">🔻 Bớt điểm</button><span class="lbl">Chạm điểm = chọn thêm / bỏ chọn · kéo chỗ trống = khoanh</span></div>` : '')
      + (DW.tool === 'pts' ? `<div class="rs-row">${DW_PTM.map(([k, l]) => `<button class="chip${(DW.ptm || 'add') === k ? ' on' : ''}" data-dwptm="${k}">${l}</button>`).join('')}</div>` : '')
      + (DW.tool === 'fill' ? `<div class="rs-row"><span class="lbl">Bịt khe hở</span>${[[2, 'Nhỏ'], [4, 'Vừa'], [7, 'Lớn']].map(([g, l]) => `<button class="chip${(DW.gap || 4) === g ? ' on' : ''}" data-dwgap="${g}">${l}</button>`).join('')}<label class="lbl"><input type="checkbox" id="dwFillAll"${DW.fillAll !== false ? ' checked' : ''}> Nhìn nét mọi lớp</label></div>` : '')
      + (DW.tool === 'node' ? `<div class="rs-row"><button class="chip" id="dwNodeEnd"${DW.node ? '' : ' disabled'}>✓ Xong đường này</button><label class="lbl"><input type="checkbox" id="dwGeoFill2"${DW.geoFill !== false ? ' checked' : ''}> Khép kín thì tô màu</label></div>` : '')
      + (DW.tool === 'pen' ? `<div class="rs-row"><label class="lbl" title="Vẽ bằng bút cảm ứng: nhấn mạnh nét dày, nhấn nhẹ nét mảnh"><input type="checkbox" id="dwPress"${DW.press !== false ? ' checked' : ''}> ✍ Ăn lực nhấn bút</label></div>` : '')
      + `<div class="rs-row"><label class="lbl" title="Đầu nét / điểm mới dính vào điểm hoặc nét có sẵn ở gần (như Auto-weld của Moho), để các nét nối kín và tô được"><input type="checkbox" id="dwSnap"${DW.snap !== false ? ' checked' : ''}> 🧲 Hút nét</label></div>`
      + `<div class="rs-row"><span class="lbl" title="Một màu dùng chung cho Bút, Tô vùng, Hình kín / Vẽ hình và 💧 Hút màu">Màu</span>${DW_COLS.map(c => `<button class="dw-sw${c === DW.color ? ' on' : ''}" data-dwc="${c}" style="background:${c}"></button>`).join('')}<label class="rs-col"><input type="color" id="dwColor" value="${DW.color}"></label><label class="lbl" title="Hình kín / Vẽ hình / chấm điểm khép kín: viền đen, ruột tô màu đang chọn"><input type="checkbox" id="dwInk"${DW.ink !== false ? ' checked' : ''}> Hình có viền đen</label></div>
      <div class="rs-row"><span class="lbl">Độ dày nét</span><input type="range" id="dwW" min="0" max="40" step="1" value="${DW.width}" style="flex:1"><span class="lbl" id="dwWV">${DW.width}</span></div>
      <div class="rs-row"><span class="lbl">Cỡ lớp đang chọn</span><button class="chip" data-dwsc="0.9">➖</button><button class="chip" data-dwsc="1.1">➕</button></div>
      <div class="rs-row"><span class="lbl" title="Kéo 1 điểm thì các điểm trong vòng này đi theo, càng xa càng ít">🧲 Nam châm</span><input type="range" id="dwMag" min="0" max="200" step="5" value="${DW.mag}" style="flex:1"><span class="lbl" id="dwMagV">${DW.mag ? DW.mag + ' px' : 'tắt'}</span></div>`;
  } else if (DW.mode === 'bone') {
    tools = `<button class="chip${DW.btool === 'add' ? ' on' : ''}" data-dwb="add">✚ Thêm xương</button><button class="chip${DW.btool === 'move' ? ' on' : ''}" data-dwb="move">✋ Sửa xương</button><button class="chip" id="dwAuto" title="App tìm đầu, vai, khuỷu, hông, gối, bàn chân trong hình người đứng và đặt 11 xương">🪄 Tự đặt xương người</button>`;
    const sb = DW.bones.find(x => x.id === DW.selB);
    props = `<div class="rs-row"><button class="chip" id="dwBDel">🗑 Xoá xương đang chọn</button><button class="chip" id="dwBAll">🗑 Xoá hết xương</button><span class="lbl">${DW.bones.length} xương</span></div>`
      + (sb ? `<div class="rs-row"><span class="lbl" title="Như Bone dynamics của Moho: xương này tự lắc, trễ nhịp theo chuyển động của xương cha và cả người (tóc, đuôi, tai, vạt áo). Chạy khi phát / xuất video">🌀 Lắc theo (${String(sb.n || '').replace(/</g, '&lt;')})</span>${DW_DYN.map(([v, n]) => `<button class="chip small${(sb.dy || 0) === v ? ' on' : ''}" data-dwdy="${v}">${n}</button>`).join('')}</div>` : '<div class="rs-row"><span class="lbl">✋ Chạm 1 xương để chọn: 🗑 xoá, 🌀 cho tóc / đuôi / áo tự lắc theo</span></div>');
  } else if (DW.mode === 'smart') {
    const cur = dwSmCur(), bn = id => { const b = DW.bones.find(x => x.id === id); return esc(b ? b.n : id); }, A = cur ? Math.round(DW.pose[cur.bone] || 0) : 0, kAt = cur && dwSmKeyAt(cur, A);
    tools = DW.bones.length ? dwSmList(DW.doc).map(sm => `<button class="chip${cur === sm ? ' on' : ''}" data-dwsm="${sm.id}" title="Chạm để sửa tiếp xương này">🧠 ${bn(sm.bone)} <small>(${sm.keys.length} góc)</small></button>`).join('') + (cur ? `<button class="chip" id="dwSmDel" title="Bỏ xương thông minh này (hình về như chưa sửa)">🗑</button>` : '') : '<span class="lbl">Chưa có xương: sang 🦴 Xương để đặt xương trước</span>';
    props = cur ? `<div class="rs-row"><span class="lbl">Góc đã sửa</span>${cur.keys.slice().sort((u, v) => u.a - v.a).map(k => `<button class="chip small${kAt === k ? ' on' : ''}" data-dwsk="${k.a}" title="Xoay xương tới góc này">${k.a > 0 ? '+' : ''}${k.a}°</button>`).join('') || '<span class="lbl">chưa có</span>'}</div>
      <div class="rs-row"><span class="lbl">Đang ở ${A > 0 ? '+' : ''}${A}°</span><button class="chip" id="dwSmKDel"${kAt ? '' : ' disabled'} title="Bỏ phần sửa ở góc này">🗑 Bỏ góc này</button><button class="chip" id="dwSmZero" title="Xương về dáng gốc">↺ Về 0°</button></div>
      <div class="rs-row"><span class="lbl" title="Kéo 1 điểm thì các điểm trong vòng này đi theo, càng xa càng ít">🧲 Nam châm</span><input type="range" id="dwMag" min="0" max="200" step="5" value="${DW.mag}" style="flex:1"><span class="lbl" id="dwMagV">${DW.mag ? DW.mag + ' px' : 'tắt'}</span></div>` : '';
  } else {
    tools = `<label class="lbl"><input type="checkbox" id="dwIK"${DW.ik ? ' checked' : ''}> Kéo đầu tay / chân cả chuỗi (IK)</label><button class="chip" id="dwPoseReset">↺ Dáng gốc</button><button class="chip" id="dwWiggle" title="Lắc thử mọi khớp">🔄 Lắc thử</button>`;
    props = `<div class="rs-row"><span class="lbl">Mềm ở khớp</span><input type="range" id="dwSoft" min="0.4" max="3" step="0.1" value="${S.skSoft}" style="flex:1"></div>`;
  }
  el.querySelector('#dwTools').innerHTML = tools; el.querySelector('#dwProps').innerHTML = props;
  const on = (s, ev, fn) => { const x = el.querySelector(s); if (x) x.addEventListener(ev, fn); };
  el.querySelectorAll('[data-dwt]').forEach(b => b.addEventListener('click', () => { DW.tool = b.dataset.dwt; DW.node = null; DW.psel = null; dwSync(); dwDraw(); }));
  el.querySelectorAll('[data-dwb]').forEach(b => b.addEventListener('click', () => { DW.btool = b.dataset.dwb; dwSync(); }));
  el.querySelectorAll('[data-dwc]').forEach(b => b.addEventListener('click', () => { DW.color = DW.fill = b.dataset.dwc; dwSync(); }));
  on('#dwInk', 'change', e => { DW.ink = e.target.checked; });
  el.querySelectorAll('[data-dwgeo]').forEach(b => b.addEventListener('click', () => { DW.geo = b.dataset.dwgeo; dwSync(); }));
  el.querySelectorAll('[data-dwptm]').forEach(b => b.addEventListener('click', () => { DW.ptm = b.dataset.dwptm; dwSync(); dwDraw(); }));
  on('#dwGeoFill', 'change', e => { DW.geoFill = e.target.checked; }); on('#dwGeoFill2', 'change', e => { DW.geoFill = e.target.checked; });
  on('#dwFrameBtn', 'click', () => { DW.showFrame = !DW.showFrame; dwSync(); dwDraw(); });
  on('#dwReduce', 'click', dwReduce);
  const setCurv = (v, push) => { if (!DW.psel) return; if (push) dwPush(); for (const q of DW.psel) { if (v < 0.05) { q.k = 1; delete q.c; } else { delete q.k; q.c = v; } } for (const L of DW.doc.layers) for (const st of L.strokes) if (st.pts.some(q => DW.psel.has(q))) delete st.pk; dwDraw(); };
  on('#dwCurv', 'input', e => { if (!DW.cvPush) { dwPush(); DW.cvPush = 1; } setCurv(+e.target.value, false); });
  on('#dwCurv', 'change', () => { DW.cvPush = 0; dwRefill(); dwDraw(); });
  on('#dwSharp', 'click', () => { setCurv(0, true); dwRefill(); dwSync(); dwDraw(); }); on('#dwRound', 'click', () => { setCurv(1, true); dwRefill(); dwSync(); dwDraw(); });
  on('#dwPress', 'change', e => { DW.press = e.target.checked; });
  on('#dwSnap', 'change', e => { DW.snap = e.target.checked; }); on('#dwFillAll', 'change', e => { DW.fillAll = e.target.checked; });
  el.querySelectorAll('[data-dwgap]').forEach(b => b.addEventListener('click', () => { DW.gap = +b.dataset.dwgap; dwSync(); }));
  on('#dwNodeEnd', 'click', () => { DW.node = null; dwSync(); dwDraw(); });
  on('#dwColor', 'input', e => { DW.color = DW.fill = e.target.value; });
  on('#dwW', 'input', e => { DW.width = +e.target.value; el.querySelector('#dwWV').textContent = DW.width; });
  on('#dwMag', 'input', e => { DW.mag = +e.target.value; el.querySelector('#dwMagV').textContent = DW.mag ? DW.mag + ' px' : 'tắt'; });
  on('#dwAuto', 'click', dwAutoBones); on('#dwFace', 'click', dwAddFace);
  el.querySelectorAll('[data-dwsc]').forEach(b => b.addEventListener('click', () => dwScaleLayer(+b.dataset.dwsc)));
  on('#dwBDel', 'click', () => { const b = DW.bones.find(x => x.id === DW.selB); if (!b) { toast('Chạm chọn 1 xương trước'); return; } dwPush(); DW.bones = DW.bones.filter(x => x !== b).map(x => x.par === b.id ? { ...x, par: b.par || null } : x); DW.selB = null; dwSync(); dwDraw(); });
  el.querySelectorAll('[data-dwdy]').forEach(b => b.addEventListener('click', () => { const v = +b.dataset.dwdy; dwPush(); DW.bones = DW.bones.map(x => x.id === DW.selB ? (v ? { ...x, dy: v } : (({ dy, ...r }) => (void dy, r))(x)) : x); dwSync(); dwDraw(); }));
  on('#dwBAll', 'click', () => { if (!DW.bones.length) return; dwPush(); DW.bones = []; DW.selB = null; DW.pose = {}; dwSync(); dwDraw(); });
  on('#dwIK', 'change', e => { DW.ik = e.target.checked; });
  on('#dwPoseReset', 'click', () => { DW.pose = {}; dwDraw(); });
  on('#dwWiggle', 'click', dwWiggle);
  on('#dwSoft', 'change', e => { S.skSoft = +e.target.value; saveSettings(); dwDraw(); });
  el.querySelectorAll('[data-dwsm]').forEach(b => b.addEventListener('click', () => { const sm = dwSmList(DW.doc).find(x => x.id === b.dataset.dwsm); if (!sm) return; DW.smSel = sm.id; DW.selB = sm.bone; DW.pose = {}; dwSync(); dwDraw(); }));
  el.querySelectorAll('[data-dwsk]').forEach(b => b.addEventListener('click', () => { const cur = dwSmCur(); if (!cur) return; DW.pose = { [cur.bone]: +b.dataset.dwsk }; dwSync(); dwDraw(); }));
  on('#dwSmDel', 'click', () => { const cur = dwSmCur(); if (!cur) return; dwPush(); DW.doc.smart = dwSmList(DW.doc).filter(x => x !== cur); if (!DW.doc.smart.length) delete DW.doc.smart; DW.smSel = null; DW.pose = {}; dwSync(); dwDraw(); });
  on('#dwSmKDel', 'click', () => { const cur = dwSmCur(), k = cur && dwSmKeyAt(cur, DW.pose[cur.bone] || 0); if (!k) return; dwPush(); cur.keys = cur.keys.filter(x => x !== k); dwSync(); dwDraw(); });
  on('#dwSmZero', 'click', () => { DW.pose = {}; dwSync(); dwDraw(); });
  // layers (front on top of the list)
  const bopt = L => `<select data-dwbind="${L.id}" title="Lớp này đi theo xương nào"><option value="">🦴 Tự động</option>${DW.bones.map(b => `<option value="${b.id}"${L.bind === b.id ? ' selected' : ''}>${esc(b.n)}</option>`).join('')}</select>`;
  el.querySelector('#dwLayers').innerHTML = [...DW.doc.layers].reverse().map(L => `<div class="dw-layer${L.id === DW.sel ? ' on' : ''}" data-dwl="${L.id}">
    <span class="rs-name">${esc(L.name)} <small>(${L.strokes.length} nét)</small></span>
    <button class="chip small" data-dwlh="${L.id}" title="Ẩn / hiện">${L.hide ? '🙈' : '👁'}</button><button class="chip small" data-dwlu="${L.id}" title="Lên trước">▲</button><button class="chip small" data-dwld="${L.id}" title="Ra sau">▼</button><button class="chip small" data-dwln="${L.id}" title="Đổi tên">✎</button><button class="chip small" data-dwlx="${L.id}" title="Xoá lớp">🗑</button><button class="chip small" data-dwldup="${L.id}" title="Nhân bản lớp (vd. vẽ 1 tay rồi chép ra tay kia)">⧉</button><button class="chip small" data-dwlfl="${L.id}" title="Lật lớp trái ↔ phải">↔</button><button class="chip small${L.clip ? ' on' : ''}" data-dwlc="${L.id}" title="✂ Mask: lớp này chỉ hiện bên trong phần tô màu của lớp ngay dưới (vd. con ngươi trong lòng trắng mắt)">✂</button>${L.vars ? '' : `<button class="chip small" data-dwvs="${L.id}" title="Thêm hình khác cho lớp này (vd. mặt cười / khóc), ngoài timeline chọn hình cho từng frame">🔀</button>`}${DW.bones.length ? bopt(L) : ''}
    ${L.vars ? `<div class="rs-row" style="width:100%;gap:4px">${L.vars.map((v, i) => `<button class="chip small${i === (L.vi || 0) ? ' on' : ''}" data-dwv="${L.id}:${i}">${esc(v.name)}</button>`).join('')}<button class="chip small" data-dwva="${L.id}" title="Thêm 1 hình (chép hình đang chọn)">＋</button><button class="chip small" data-dwvx="${L.id}" title="Bỏ hình đang chọn">🗑</button></div>` : ''}</div>`).join('');
  const lid = x => x.closest('[data-dwl]').dataset.dwl, idx = id => DW.doc.layers.findIndex(l => l.id === id);
  el.querySelectorAll('[data-dwl]').forEach(r => r.addEventListener('click', e => { if (e.target.closest('button,select')) return; DW.sel = r.dataset.dwl; dwSync(); dwDraw(); }));
  el.querySelectorAll('[data-dwlh]').forEach(b => b.addEventListener('click', () => { const L = DW.doc.layers[idx(lid(b))]; dwPush(); L.hide = !L.hide; dwSync(); dwDraw(); }));
  el.querySelectorAll('[data-dwlu],[data-dwld]').forEach(b => b.addEventListener('click', () => { const i = idx(lid(b)), j = clamp(i + (b.dataset.dwlu ? 1 : -1), 0, DW.doc.layers.length - 1); if (i === j) return; dwPush(); const [L] = DW.doc.layers.splice(i, 1); DW.doc.layers.splice(j, 0, L); dwSync(); dwDraw(); }));
  el.querySelectorAll('[data-dwln]').forEach(b => b.addEventListener('click', async () => {
    const L = DW.doc.layers[idx(lid(b))]; let name = null;
    await modal({ title: 'Tên lớp', html: `<input id="dwLName" value="${esc(L.name)}" style="width:100%;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--panel2);color:inherit">`, buttons: [{ label: 'Huỷ', value: null }, { label: 'Đổi tên', value: 1, primary: true, action: () => { name = document.querySelector('#dwLName').value.trim(); } }] });
    if (name) { dwPush(); L.name = name; dwSync(); }
  }));
  el.querySelectorAll('[data-dwlx]').forEach(b => b.addEventListener('click', () => { if (DW.doc.layers.length < 2) { toast('Cần ít nhất 1 lớp'); return; } dwPush(); DW.doc.layers.splice(idx(lid(b)), 1); if (!dwLayer()) DW.sel = DW.doc.layers[DW.doc.layers.length - 1].id; dwSync(); dwDraw(); }));
  const layerOf = id => DW.doc.layers[idx(id)];
  el.querySelectorAll('[data-dwldup]').forEach(b => b.addEventListener('click', () => { const i = idx(b.dataset.dwldup), c = dwClone(DW.doc.layers[i]); c.id = dwId(); c.name = c.name + ' (2)'; dwAllStrokes(c).forEach(st => { st.id = dwId(); }); (c.vars || []).forEach(v => { v.id = dwId(); }); dwNorm({ layers: [c] }); dwPush(); DW.doc.layers.splice(i + 1, 0, c); DW.sel = c.id; dwSync(); dwDraw(); }));
  el.querySelectorAll('[data-dwlfl]').forEach(b => b.addEventListener('click', () => { const L = layerOf(b.dataset.dwlfl), all = dwAllStrokes(L).flatMap(dwStrokePts); if (!all.length) return; let x0 = Infinity, x1 = -Infinity; for (const q of all) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); } dwPush(); for (const q of all) q.x = x0 + x1 - q.x; dwDraw(); }));
  el.querySelectorAll('[data-dwlc]').forEach(b => b.addEventListener('click', () => { const L = layerOf(b.dataset.dwlc); dwPush(); L.clip = !L.clip; if (!L.clip) delete L.clip; dwSync(); dwDraw(); if (L.clip && idx(L.id) === 0) toast('Mask cần 1 lớp tô màu nằm ngay dưới (▼ / ▲ để xếp)', 3500); }));
  el.querySelectorAll('[data-dwv]').forEach(b => b.addEventListener('click', () => { const [id, i] = b.dataset.dwv.split(':'), L = layerOf(id); L.vi = +i; dwNorm(DW.doc); DW.sel = id; dwSync(); dwDraw(); }));
  el.querySelectorAll('[data-dwvs]').forEach(b => b.addEventListener('click', () => { const L = layerOf(b.dataset.dwvs); dwPush(); L.vars = [{ id: dwId(), name: 'Hình 1', strokes: L.strokes }, { id: dwId(), name: 'Hình 2', strokes: dwClone(L.strokes) }]; L.vi = 1; dwNorm(DW.doc); DW.sel = L.id; dwSync(); dwDraw(); toast('Lớp này có 2 hình. Vẽ lại Hình 2 (vd. mặt khóc); ngoài timeline chọn hình cho từng frame', 4000); }));
  el.querySelectorAll('[data-dwva]').forEach(b => b.addEventListener('click', () => { const L = layerOf(b.dataset.dwva); dwPush(); const c = dwClone(L.vars[L.vi || 0]); c.id = dwId(); c.name = 'Hình ' + (L.vars.length + 1); L.vars.push(c); L.vi = L.vars.length - 1; dwNorm(DW.doc); dwSync(); dwDraw(); }));
  el.querySelectorAll('[data-dwvx]').forEach(b => b.addEventListener('click', () => { const L = layerOf(b.dataset.dwvx); if (L.vars.length < 2) { toast('Cần ít nhất 1 hình'); return; } dwPush(); L.vars.splice(L.vi || 0, 1); dwNorm(DW.doc); dwSync(); dwDraw(); }));
  el.querySelectorAll('[data-dwbind]').forEach(s => s.addEventListener('change', () => { const L = DW.doc.layers[idx(s.dataset.dwbind)]; dwPush(); L.bind = s.value || null; dwDraw(); }));
}

/* --- drawing the workshop --- */
function dwBoneWorld(posed) {   // [{b, h, t}] in frame coords
  const BM = posed ? skMats({ sk: { b: DW.bones } }, DW.pose) : null;
  return DW.bones.map(b => { const m = BM ? BM[b.id] : [1, 0, 0, 1, 0, 0]; return { b, h: mApply(m, b.x, b.y), t: mApply(m, b.ex, b.ey) }; });
}
function dwDraw() {
  if (!DW || !DW.cv.width) return;
  const cv = DW.cv, x = cv.getContext('2d'), V = DW.vw, px = DPR / V[0];
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#2a2b31'; x.fillRect(0, 0, cv.width, cv.height);
  x.setTransform(...V); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  if (DW.frame && DW.showFrame) { x.globalAlpha = 0.5; x.drawImage(DW.frame, 0, 0); x.globalAlpha = 1; }
  if (DW.ref) { const k = Math.min(W / DW.ref.width, H / DW.ref.height); x.globalAlpha = 0.35; x.drawImage(DW.ref, (W - DW.ref.width * k) / 2, (H - DW.ref.height * k) / 2, DW.ref.width * k, DW.ref.height * k); x.globalAlpha = 1; }
  const posed = DW.mode === 'pose' || DW.mode === 'smart';
  dwDrawDoc(x, DW.doc, DW.bones, posed ? DW.pose : null, { focus: DW.mode === 'draw' && DW.doc.layers.length > 1 ? DW.sel : null });
  const a = DW.act;
  if (a && a.k === 'line' && a.pts.length) { x.lineCap = 'round'; x.lineJoin = 'round'; strokePath(x, a.pts); x.strokeStyle = DW.tool === 'shape' ? '#ff3b9a' : DW.color; x.lineWidth = DW.tool === 'shape' ? Math.max(2 * px, DW.width) : Math.max(1, DW.width); x.stroke(); }
  // ✋ points of the selected layer
  if (DW.mode === 'draw' && (DW.tool === 'edit' || DW.tool === 'pts')) {
    const L = dwLayer(); if (L) for (const st of L.strokes) if (dwLineOf(st)) for (const q of st.pts) { const on = DW.psel && DW.psel.has(q); x.beginPath(); x.arc(q.x, q.y, (on ? 5 : 3.5) * px, 0, Math.PI * 2); x.fillStyle = on ? '#ff8a00' : q.k ? '#ff3b5a' : '#2f7bff'; x.fill(); }
    const hb = DW.psel && DW.tool === 'edit' && dwSelBox();
    if (hb) { x.setLineDash([5 * px, 4 * px]); x.strokeStyle = '#ff8a00'; x.lineWidth = 1.5 * px; x.strokeRect(hb.x0, hb.y0, hb.x1 - hb.x0, hb.y1 - hb.y0); x.setLineDash([]);
      x.fillStyle = '#ff8a00'; x.fillRect(hb.sx - 7 * px, hb.sy - 7 * px, 14 * px, 14 * px); x.beginPath(); x.moveTo((hb.x0 + hb.x1) / 2, hb.y0); x.lineTo(hb.rx, hb.ry); x.stroke(); x.beginPath(); x.arc(hb.rx, hb.ry, 9 * px, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.font = `bold ${13 * px}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('⟳', hb.rx, hb.ry + px); }
    if (a && a.k === 'plasso' && a.pts.length > 1) { x.setLineDash([6 * px, 5 * px]); x.strokeStyle = '#ff8a00'; x.lineWidth = 2 * px; x.beginPath(); a.pts.forEach((q, i) => i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y)); x.closePath(); x.stroke(); x.setLineDash([]); }
    if (a && a.k === 'pt' && DW.mag) { const q = a.hit.st.pts[a.hit.i]; x.beginPath(); x.arc(q.x, q.y, DW.mag * px, 0, Math.PI * 2); x.setLineDash([6 * px, 5 * px]); x.strokeStyle = 'rgba(255,138,0,.9)'; x.lineWidth = 2 * px; x.stroke(); x.setLineDash([]); }
  }
  if (DW.mode === 'smart' && dwSmCur()) {   // 🧠 the points where they show now; orange = moved at this angle
    const cur = dwSmCur(), k = dwSmKeyAt(cur, DW.pose[cur.bone] || 0);
    for (const q of dwSmPoints()) { const d = k && k.d[q.st.id], on = d && (Math.abs(d[2 * q.i]) > 0.3 || Math.abs(d[2 * q.i + 1]) > 0.3); x.beginPath(); x.arc(q.x, q.y, (on ? 4.5 : 3) * px, 0, Math.PI * 2); x.fillStyle = on ? '#ff8a00' : '#2f7bff'; x.fill(); }
  }
  if (DW.mode === 'draw' && DW.node) { const st = DW.node.st; st.pts.forEach((q, i) => { x.beginPath(); x.arc(q.x, q.y, (i === 0 ? 8 : 5) * px, 0, Math.PI * 2); x.fillStyle = i === 0 ? '#34c759' : '#ff8a00'; x.fill(); x.lineWidth = 1.5 * px; x.strokeStyle = '#fff'; x.stroke(); }); }
  if (a && a.k === 'geo') { const g = dwGeoPts(DW.geo || 'rect', a.A, a.B); x.setLineDash([8 * px, 5 * px]); dwPath(x, g, (DW.geo || 'rect') !== 'line', false); x.strokeStyle = '#ff3b9a'; x.lineWidth = Math.max(2 * px, DW.width); x.stroke(); x.setLineDash([]); }
  if (a && a.k === 'erase') { x.beginPath(); x.arc(a.cur.x, a.cur.y, 14 * px, 0, Math.PI * 2); x.strokeStyle = '#ff3b5a'; x.lineWidth = 2 * px; x.stroke(); }
  // bones
  if (DW.mode !== 'draw' || DW.bones.length) {
    x.globalAlpha = DW.mode === 'draw' ? 0.35 : 1;
    for (const w of dwBoneWorld(posed)) {
      const dx = w.t.x - w.h.x, dy = w.t.y - w.h.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, wd = Math.min(0.12 * l, 10 * px), mx = w.h.x + dx * 0.2, my = w.h.y + dy * 0.2, sel = w.b.id === DW.selB;
      x.beginPath(); x.moveTo(w.h.x, w.h.y); x.lineTo(mx - uy * wd, my + ux * wd); x.lineTo(w.t.x, w.t.y); x.lineTo(mx + uy * wd, my - ux * wd); x.closePath();
      x.fillStyle = sel ? 'rgba(255,59,90,.35)' : 'rgba(0,199,190,.28)'; x.fill(); x.lineWidth = 2 * px; x.strokeStyle = sel ? '#ff3b5a' : '#00a8a0'; x.stroke();
      x.beginPath(); x.arc(w.h.x, w.h.y, 6 * px, 0, Math.PI * 2); x.fillStyle = sel ? '#ff3b5a' : '#00a8a0'; x.fill();
      if (DW.mode === 'bone' || (DW.ik && w.b.par)) { x.beginPath(); x.arc(w.t.x, w.t.y, 6 * px, 0, Math.PI * 2); x.lineWidth = 2 * px; x.strokeStyle = sel ? '#ff3b5a' : '#00a8a0'; x.stroke(); }
    }
    x.globalAlpha = 1;
  }
  if (a && a.k === 'badd') { x.setLineDash([8 * px, 5 * px]); x.lineWidth = 3 * px; x.strokeStyle = '#ffb21e'; x.beginPath(); x.moveTo(a.A.x, a.A.y); x.lineTo(a.B.x, a.B.y); x.stroke(); x.setLineDash([]); }
}

/* --- pointer: 1 pen / finger = the tool, 2 fingers = zoom + pan (quick 2-finger tap = undo) --- */
function dwHitBone(p, posed, ends) {
  const tol = 24 * DPR / DW.vw[0], ws = dwBoneWorld(posed); let best = null, bd = tol;
  for (const w of ws) {
    const lt = Math.min(tol, 0.3 * Math.hypot(w.t.x - w.h.x, w.t.y - w.h.y));
    for (const [end, q] of ends ? [['t', w.t], ['h', w.h]] : [['t', w.t]]) { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < bd && e <= lt) { bd = e; best = { w, end }; } }
  }
  if (best) return best;
  for (const w of [...ws].reverse()) { const e = skSegDist(p.x, p.y, w.h.x, w.h.y, w.t.x, w.t.y); if (e < bd) { bd = e; best = { w, end: 'm' }; } }
  return best;
}
function dwDown(e) {
  if (!DW) return; const cv = DW.cv; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* gone */ }
  DW.pts = DW.pts || new Map(); DW.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (DW.pts.size >= 2) {
    if (DW.act && DW.act.snap) { dwPutBack(DW.act.snap); DW.undo.pop(); }
    const [p1, p2] = [...DW.pts.values()];
    DW.act = { k: 'pinch', d0: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1, m0: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }, v0: DW.vw.slice(), t0: performance.now(), moved: 0 };
    dwSync(); dwDraw(); return;
  }
  const p = dwDoc(e), snap = dwSnap();
  if (DW.mode === 'draw') {
    if (DW.tool === 'pen' || DW.tool === 'shape') { p.pr = e.pointerType === 'pen' ? e.pressure || 0.5 : null; DW.act = { k: 'line', pts: [p] }; return; }
    if (DW.tool === 'geo') { DW.act = { k: 'geo', A: p, B: p }; return; }
    if (DW.tool === 'node') { dwNodeDown(p); return; }
    if (DW.tool === 'pick') { dwPick(p); return; }
    if (DW.tool === 'pts' || DW.tool === 'style') { dwPointTool(p); return; }
    if (DW.tool === 'erase') { DW.act = { k: 'erase', cur: p, snap, n: 0 }; dwPush(); dwEraseAt(p); dwDraw(); return; }
    const L = dwLayer(); if (!L) return;
    if (DW.tool === 'fill') { dwRegionFill(p); return; }
    if (DW.tool === 'move') { dwPush(); DW.act = { k: 'lmove', last: p, L, snap }; return; }
    if (DW.tool === 'edit') {
      const tol = 26 * DPR / DW.vw[0]; let hit = null, bd = tol;
      for (const st of L.strokes) if (dwLineOf(st)) st.pts.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; hit = { st, i }; } });
      const hb = DW.psel && dwSelBox();   // ⬚ the box of the selected points: corner = resize, knob = turn (Moho's Transform Points)
      if (hb) { const t2 = 24 * DPR / DW.vw[0], grab = [...DW.psel].map(q => ({ q, x0: q.x, y0: q.y }));
        if (Math.hypot(p.x - hb.sx, p.y - hb.sy) < t2) { dwPush(); DW.act = { k: 'xs', c: hb.c, p0: p, grab, snap }; return; }
        if (Math.hypot(p.x - hb.rx, p.y - hb.ry) < t2) { dwPush(); DW.act = { k: 'xr', c: hb.c, p0: p, grab, snap }; return; } }
      if (!hit) { DW.act = { k: 'plasso', pts: [p] }; return; }   // ⬚ round up several points (Moho's Transform Points)
      if (DW.psel && DW.psel.has(hit.st.pts[hit.i])) { dwPush(); DW.act = { k: 'pt', hit, grab: [...DW.psel].map(q => ({ q, w: 1, x0: q.x, y0: q.y })), p0: p, snap, many: true }; dwDraw(); return; }
      dwPush(); const q0 = hit.st.pts[hit.i], R = DW.mag * DPR / DW.vw[0], grab = [];
      for (const st of L.strokes) st.pts.forEach((q, i) => { const d = Math.hypot(q.x - q0.x, q.y - q0.y); const u = R > 0 ? 1 - d / R : 0, w = st === hit.st && i === hit.i ? 1 : u > 0 ? u * u * (3 - 2 * u) : 0; if (w > 0) grab.push({ q, w, x0: q.x, y0: q.y }); });
      DW.act = { k: 'pt', hit, grab, p0: p, snap }; dwDraw(); return;
    }
    return;
  }
  if (DW.mode === 'bone') {
    const hit = dwHitBone(p, false, true);
    if (DW.btool === 'move' && hit) { dwPush(); DW.selB = hit.w.b.id; DW.act = { k: 'bmove', bid: hit.w.b.id, end: hit.end, last: p, snap }; dwSync(); dwDraw(); return; }
    let A = p, par = null;
    if (hit && hit.end !== 'm') { const b = hit.w.b; if (hit.end === 't') { A = { x: b.ex, y: b.ey }; par = b.id; } else { A = { x: b.x, y: b.y }; par = b.par || null; } }
    else if (DW.bones.length) { let bd = Infinity; for (const b of DW.bones) { const e = skSegDist(A.x, A.y, b.x, b.y, b.ex, b.ey); if (e < bd) { bd = e; par = b.id; } } }
    DW.act = { k: 'badd', A, B: A, par, hit }; dwDraw(); return;
  }
  if (DW.mode === 'smart') { dwSmDown(p); dwDraw(); return; }
  // 🤸 pose (preview only)
  const hit = dwHitBone(p, true, false); if (!hit) { DW.selB = null; dwDraw(); return; }
  const b = hit.w.b; DW.selB = b.id; cancelAnimationFrame(DW.wigF); DW.wigF = 0;
  DW.act = { k: 'pose', bid: b.id, ik: DW.ik && hit.end === 't' && !!b.par && DW.bones.some(x => x.id === b.par), a0: { ...DW.pose }, wh: hit.w.h, g0: Math.atan2(p.y - hit.w.h.y, p.x - hit.w.h.x) };
  dwDraw();
}
function dwMove(e) {
  if (!DW || !DW.pts || !DW.pts.has(e.pointerId)) return;
  DW.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const a = DW.act; if (!a) return;
  if (a.k === 'pinch') {
    const [p1, p2] = [...DW.pts.values()]; if (!p2) return;
    const d = Math.hypot(p1.x - p2.x, p1.y - p2.y), m = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }, f = d / a.d0, v = a.v0, r = DW.cv.getBoundingClientRect();
    const cx = (a.m0.x - r.left) * DPR, cy = (a.m0.y - r.top) * DPR, k = clamp(v[0] * f, 0.05, 40), g = k / v[0];
    DW.vw = [k, 0, 0, k, cx - (cx - v[4]) * g + (m.x - a.m0.x) * DPR, cy - (cy - v[5]) * g + (m.y - a.m0.y) * DPR]; DW.zoomed = true;
    a.moved = Math.max(a.moved, Math.abs(f - 1) * 100, Math.hypot(m.x - a.m0.x, m.y - a.m0.y)); dwDraw(); return;
  }
  const p = dwDoc(e);
  if (a.k === 'line') { const l = a.pts[a.pts.length - 1]; if (Math.hypot(p.x - l.x, p.y - l.y) > 1.5 * DPR / DW.vw[0]) { p.pr = e.pointerType === 'pen' ? e.pressure || 0.5 : null; a.pts.push(p); } dwDraw(); return; }
  if (a.k === 'erase') { a.cur = p; dwEraseAt(p); dwDraw(); return; }
  if (a.k === 'pt') { const dx = p.x - a.p0.x, dy = p.y - a.p0.y; if (Math.hypot(dx, dy) > 3 * DPR / DW.vw[0]) a.moved = true; for (const g of a.grab) { g.q.x = g.x0 + dx * g.w; g.q.y = g.y0 + dy * g.w; } dwDraw(); return; }
  if (a.k === 'badd') { a.B = p; dwDraw(); return; }
  if (a.k === 'plasso') { a.pts.push(p); dwDraw(); return; }
  if (a.k === 'curv') { const c = Math.round(clamp(a.c0 + (p.x - a.x0) * DW.vw[0] / DPR / 120, 0, 2.5) * 100) / 100; if (c < 0.05) { a.q.k = 1; delete a.q.c; } else { delete a.q.k; a.q.c = c; } dwDraw(); return; }
  if (a.k === 'wid') { a.q.p = Math.round(clamp(a.m0 * Math.exp((a.y0 - p.y) * DW.vw[0] / DPR / 120), 0.05, 5) * 100) / 100; dwDraw(); return; }
  if (a.k === 'xs' || a.k === 'xr') { const c = a.c, d0 = Math.hypot(a.p0.x - c.x, a.p0.y - c.y) || 1, k = a.k === 'xs' ? Math.hypot(p.x - c.x, p.y - c.y) / d0 : 1, r = a.k === 'xr' ? Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(a.p0.y - c.y, a.p0.x - c.x) : 0, co = Math.cos(r), si = Math.sin(r);
    for (const g of a.grab) { const dx = (g.x0 - c.x) * k, dy = (g.y0 - c.y) * k; g.q.x = c.x + dx * co - dy * si; g.q.y = c.y + dx * si + dy * co; } dwDraw(); return; }
  if (a.k === 'node') { const q = DW.node && DW.node.st.pts[a.i]; if (q) { q.x = p.x; q.y = p.y; } dwDraw(); return; }
  if (a.k === 'geo') { a.B = p; dwDraw(); return; }
  if (a.k === 'lmove') { const dx = p.x - a.last.x, dy = p.y - a.last.y; a.last = p; for (const st of dwAllStrokes(a.L)) for (const q of dwStrokePts(st)) { q.x += dx; q.y += dy; } dwDraw(); return; }
  if (a.k === 'bmove') {
    const dx = p.x - a.last.x, dy = p.y - a.last.y; a.last = p;
    const bones = DW.bones, b = bones.find(x => x.id === a.bid); if (!b) return; const near = (x, y, X, Y) => Math.hypot(x - X, y - Y) < 0.5;
    if (a.end === 'h' || a.end === 'm') { const par = bones.find(x => x.id === b.par); if (a.end === 'h' && par && near(par.ex, par.ey, b.x, b.y)) { par.ex += dx; par.ey += dy; for (const s of bones) if (s !== b && s.par === par.id && near(s.x, s.y, b.x, b.y)) { s.x += dx; s.y += dy; } } b.x += dx; b.y += dy; }
    if (a.end === 't' || a.end === 'm') { for (const c of bones) if (c.par === b.id && near(c.x, c.y, b.ex, b.ey)) { c.x += dx; c.y += dy; } b.ex += dx; b.ey += dy; }
    dwDraw(); return;
  }
  if (a.k === 'smpt') { dwSmDrag(a, p); dwDraw(); return; }
  if (a.k === 'smrot') { DW.pose = { ...DW.pose, [a.bid]: Math.round(clamp((a.a0 || 0) + skDegWrap((Math.atan2(p.y - a.wh.y, p.x - a.wh.x) - a.g0) / DEG), -180, 180)) }; dwSync(); dwDraw(); return; }
  if (a.k === 'pose') {
    const ang = { ...a.a0 }, P = { sk: { b: DW.bones } };
    if (a.ik) skIK(P, a.bid, p, ang, [1, 0, 0, 1, 0, 0]);
    else ang[a.bid] = (a.a0[a.bid] || 0) + skDegWrap((Math.atan2(p.y - a.wh.y, p.x - a.wh.x) - a.g0) / DEG);
    DW.pose = ang; dwDraw();
  }
}
function dwUp(e) {
  if (!DW || !DW.pts) return; DW.pts.delete(e.pointerId); const a = DW.act;
  if (a && ['pt', 'xs', 'xr', 'curv', 'wid', 'erase', 'node'].includes(a.k)) setTimeout(() => { if (!DW || DW.act) return; dwRefill(); dwDraw(); }, 0);
  if (a && a.k === 'pinch') { if (DW.pts.size === 0) { if (a.moved < 8 && performance.now() - a.t0 < 300) dwUndo(); DW.act = null; } return; }
  if (DW.pts.size) return; DW.act = null; if (!a) return;
  if (a.k === 'line') {
    if (a.pts.length < 2) { dwDraw(); return; }
    dwPush(); dwAddStroke(a.pts, { closed: DW.tool === 'shape', fill: DW.tool === 'shape' ? DW.fill : null, simplify: true }); dwSync(); dwDraw(); return;
  }
  if (a.k === 'erase') { if (!a.n) { DW.undo.pop(); } dwSync(); dwDraw(); return; }
  if (a.k === 'smpt') { if (!a.moved) { DW.undo.pop(); if (a.fresh) a.cur.keys = a.cur.keys.filter(k => k !== a.fresh); for (const g of a.grab) { g.arr[2 * g.i] = g.b0x; g.arr[2 * g.i + 1] = g.b0y; } } else dwSmFills(a.key); dwSmTidy(); dwSync(); dwDraw(); return; }
  if (a.k === 'plasso') { const L = dwLayer(); DW.psel = null; if (L && a.pts.length > 2) { const set = new Set(); for (const st of L.strokes) if (dwLineOf(st)) for (const q of st.pts) if (dwInPoly(q, a.pts)) set.add(q); if (set.size) DW.psel = set; } dwSync(); dwDraw(); return; }
  if (a.k === 'node') { const q = DW.node && DW.node.st.pts[a.i]; if (q && a.i > 0 && DW.snap !== false) { const s2 = dwSnapPt(q, DW.node.st); if (s2) Object.assign(q, s2); } dwSync(); dwDraw(); return; }
  if (a.k === 'pt' && !a.moved) {   // a tap on a point (no drag) adds it to / takes it out of the selection (Moho's Select Points)
    DW.undo.pop(); const q = a.hit.st.pts[a.hit.i]; DW.psel = DW.psel || new Set(); if (DW.psel.has(q)) DW.psel.delete(q); else DW.psel.add(q); if (!DW.psel.size) DW.psel = null; dwSync(); dwDraw(); return;
  }
  if (a.k === 'pt' && !a.many && !DW.mag && DW.snap !== false) { const q = a.hit.st.pts[a.hit.i], s2 = dwSnapPt(q, a.hit.st); if (s2) { q.x = s2.x; q.y = s2.y; } }
  if (a.k === 'geo') {
    if (Math.hypot(a.B.x - a.A.x, a.B.y - a.A.y) < 10 * DPR / DW.vw[0]) { dwDraw(); return; }
    let L = dwLayer(); dwPush(); if (!L) L = dwAddLayer();
    const k = DW.geo || 'rect', g = dwGeoPts(k, a.A, a.B), closed = k !== 'line';
    const fl = closed && DW.geoFill !== false ? DW.fill : null; L.strokes.push({ id: dwId(), pts: g, c: fl && DW.ink !== false ? '#111111' : DW.color, w: DW.width, closed, fill: fl });
    dwSync(); dwDraw(); return;
  }
  if (a.k === 'badd') {
    const sc = DPR / DW.vw[0];
    if (Math.hypot(a.B.x - a.A.x, a.B.y - a.A.y) < 14 * sc) { DW.selB = a.hit ? a.hit.w.b.id : null; dwDraw(); return; }
    dwPush(); const n = DW.bones.length + 1; let id = 'b' + n; while (DW.bones.some(b => b.id === id)) id += 'x';
    DW.bones.push({ id, n: 'Xương ' + n, x: a.A.x, y: a.A.y, ex: a.B.x, ey: a.B.y, par: a.par }); DW.selB = id; dwSync(); dwDraw(); return;
  }
  dwSync(); dwDraw();
}
function dwEraseAt(p) {   // 🧽 like Moho's Eraser: only the part of a line under the eraser goes; inside a 🪣 fill = that fill goes
  const r = 14 * DPR / DW.vw[0], eps = 0.6 * DPR / DW.vw[0];
  for (const L of DW.doc.layers) {
    if (L.hide) continue; const out = []; let ch = false;
    for (const st of L.strokes) {
      if (!st.w) { if (st.fill && st.closed && dwInPoly(p, st.pts) && !(st.holes || []).some(h => dwInPoly(p, h)) && !L.strokes.some(o => o.w && dwStrokeDist(p, o) < r + o.w / 2)) { ch = true; continue; } out.push(st); continue; }
      if (dwStrokeDist(p, st) > r + st.w / 2 + 2 * r) { out.push(st); continue; }
      const d = dwDense(st.pts, st.closed, st.pk, Math.max(1, r / 4)), keep = d.map(q => Math.hypot(q.x - p.x, q.y - p.y) > r + st.w / 2);
      if (keep.every(Boolean)) { out.push(st); continue; }
      ch = true; let runs = [], cur = [];
      d.forEach((q, i) => { if (keep[i]) cur.push(q); else { if (cur.length > 1) runs.push(cur); cur = []; } });
      if (cur.length > 1) runs.push(cur);
      if (st.closed && runs.length > 1 && keep[0] && keep[keep.length - 1]) { const last = runs.pop(); runs[0] = last.concat(runs[0]); }
      for (const run of runs) out.push({ ...st, id: dwId(), pts: dwSimplify(run, eps), closed: false, fill: null, vw: undefined });
    }
    if (ch) { L.strokes = out; if (DW.act) DW.act.n++; }
  }
}
// 🔻 Bớt điểm (Moho's Point Reduction): fewer points on every line of the selected layer, sharp corners kept
function dwReduce() {
  const L = dwLayer(); if (!L) return; const eps = 2.5 * DPR / DW.vw[0]; let n0 = 0, n1 = 0; dwPush();
  for (const st of dwAllStrokes(L)) {
    if (!dwLineOf(st) || st.pts.length < 4) continue; n0 += st.pts.length;
    const keep = new Uint8Array(st.pts.length); keep[0] = keep[st.pts.length - 1] = 1; st.pts.forEach((q, i) => { if (q.k) keep[i] = 1; });
    const idx = [...keep.keys()].filter(i => keep[i]);
    for (let j = 0; j < idx.length - 1; j++) { const part = dwSimplify(st.pts.slice(idx[j], idx[j + 1] + 1).map((q, i) => ({ ...q, i: idx[j] + i })), eps); for (const q of part) keep[q.i] = 1; }
    st.pts = st.pts.filter((q, i) => keep[i]); n1 += st.pts.length;
  }
  dwRefill(); dwSync(); dwDraw(); toast(n0 ? `🔻 ${n0} → ${n1} điểm` : 'Lớp này chưa có nét để bớt điểm', 2000);
}
function dwWiggle() {
  if (!DW.bones.length) { toast('Chưa có xương'); return; }
  cancelAnimationFrame(DW.wigF); const t0 = performance.now();
  const tick = t => { if (!DW || !DW.wigF) return; const s = (t - t0) / 1000; if (s > 3) { DW.pose = {}; DW.wigF = 0; dwDraw(); return; } DW.pose = {}; DW.bones.forEach((b, i) => { if (b.par) DW.pose[b.id] = 25 * Math.sin(s * 5 + i); }); dwDraw(); DW.wigF = requestAnimationFrame(tick); };
  DW.wigF = requestAnimationFrame(tick);
}
function dwAutoBones() {
  const r = dwRaster(DW.doc); if (!r) { toast('Vẽ nhân vật trước rồi mới đặt xương'); return; }
  let J = null; try { J = skFitFigure({ c: r.c, ox: r.x, oy: r.y }); } catch (e) { console.warn(e); }
  if (!skJointsOk(J)) { const d = r.c.getContext('2d').getImageData(0, 0, r.c.width, r.c.height).data, pts = []; for (let y = 0; y < r.c.height; y += 4) for (let x = 0; x < r.c.width; x += 4) if (d[(y * r.c.width + x) * 4 + 3] > 100) pts.push({ x: x + r.x, y: y + r.y }); J = pts.length > 20 ? rigAutoFit([{ id: 'img', pts }]) : null; }
  r.c.width = 0;
  if (!J) { toast('Không tìm được dáng người. Dùng ✚ Thêm xương để tự kéo'); return; }
  dwPush(); DW.bones = skHumanBones(J); DW.btool = 'move'; DW.selB = null; dwSync(); dwDraw();
  toast('Đã đặt 11 xương. Chấm nào lệch khuỷu tay / đầu gối thì kéo cho đúng, rồi bấm 🤸 Thử dáng', 5000);
}

/* --- ✓ Xong: into the project as a layer (new) or back into the same part (edit) --- */
async function dwFinish() {
  if (!DW) return;
  const doc = dwNorm({ layers: dwClone(DW.doc.layers) }), bones = dwClone(DW.bones), r = dwRaster(doc);
  const sm = dwSmList(DW.doc).filter(x => x.keys.length && bones.some(b => b.id === x.bone)); if (sm.length) doc.smart = dwClone(sm);
  if (!r) { toast('Chưa vẽ gì'); return; }
  if (DW.edit) {
    const p = ppPart(DW.edit); if (!p) { toast('Không còn layer này trong dự án'); await dwClose(true); return; }
    p.dv = doc; p.sk = bones.length ? { b: bones } : null; if (!p.sk) delete p.sk;
    p.c = r.c; p.ox = r.x; p.oy = r.y; await encodePart(p);
    S.frames.forEach(f => { f.ver++; queueThumbFor(f); }); scheduleSave(); ppSyncBar();
    await dwClose(true); toast('Đã cập nhật nhân vật ở mọi frame'); return;
  }
  const n = (S.pp ? S.pp.parts.filter(q => /^Hình vẽ \d+$/.test(q.lname || '')).length : 0) + 1, name = 'Hình vẽ ' + n;
  const hip = bones.find(b => !b.par);
  const p = { id: newId(), name, lname: name, role: '', parent: null, z: 0, ox: r.x, oy: r.y, px: hip ? hip.x : r.x + r.c.width / 2, py: hip ? hip.y : r.y + r.c.height / 2, c: r.c, alts: [], dv: doc };
  if (bones.length) p.sk = { b: bones };
  p.z = S.pp && S.pp.parts.length ? Math.max(...S.pp.parts.map(q => q.z)) + 1 : 0;
  await encodePart(p); ppPushChar([p]);
  try { await idbPut(DW_KEY, null); } catch (e) { /* no storage */ }
  await dwClose(true);
  lyrShowNew(p);
  toast(bones.length ? `Đã thành layer "${name}". Bảng Ghép → 🦴 Xương mềm → 🤸 Kéo xương để tạo dáng ở từng frame` : `Đã thành layer "${name}"`, 5000);
  await ppAskNew(p.id);
}
// the Ghép panel / menu buttons: the selected layer drawn here = edit it, else a new drawing
function dwOpenAuto() { const sel = ppSel && ppPart(ppSel), root = sel && ppPart(ppCharOf(sel) || sel.id); dwOpen(root && root.dv ? root.id : null); }
document.querySelectorAll('.dwOpen').forEach(b => b.addEventListener('click', dwOpenAuto));

/* --- ✥ / ➖➕ the selected layer (every picture of it) --- */
function dwScaleLayer(k) {
  const L = dwLayer(); if (!L) return; const all = dwAllStrokes(L), pts = all.flatMap(dwStrokePts); if (!pts.length) return;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of pts) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; dwPush();
  for (const st of all) { for (const q of dwStrokePts(st)) { q.x = cx + (q.x - cx) * k; q.y = cy + (q.y - cy) * k; } st.w = Math.max(0, Math.round(st.w * k * 10) / 10); }
  dwDraw();
}
/* --- 😀 Mặt biểu cảm: a ready face layer with 6 expressions drawn as editable vector lines (original simple designs) --- */
const DW_FACES = [['normal', '😐 Bình thường'], ['smile', '😀 Cười'], ['cry', '😭 Khóc'], ['silly', '🤪 Ngớ ngẩn'], ['angry', '😠 Tức'], ['wow', '😲 Ngạc nhiên']];
function dwFaceStrokes(k, cx, cy, s) {
  const ink = '#111111', mouth = '#7a1f2b', pink = '#ff6fa8', tear = '#5ab4ff', w = Math.max(3, s * 0.06), out = [];
  const E = (x, y, rx, ry, n = 28) => { const p = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; p.push({ x: cx + (x + rx * Math.cos(a)) * s, y: cy + (y + ry * Math.sin(a)) * s }); } return p; };
  const A = (x, y, r, a0, a1, n = 18) => { const p = []; for (let i = 0; i <= n; i++) { const a = Math.PI * (a0 + (a1 - a0) * i / n); p.push({ x: cx + (x + r * Math.cos(a)) * s, y: cy + (y + r * Math.sin(a)) * s }); } return p; };
  const L = pts => pts.map(([x, y]) => ({ x: cx + x * s, y: cy + y * s }));
  const add = (pts, o) => out.push({ id: dwId(), pts, c: ink, w, closed: false, fill: null, ...o });
  const dotEyes = r => { for (const sx of [-1, 1]) add(E(sx * 0.33, -0.08, r, r), { closed: true, fill: ink, w: 0 }); };
  const roundEyes = (r, pr) => { for (const sx of [-1, 1]) { add(E(sx * 0.33, -0.1, r, r), { closed: true, fill: '#ffffff' }); add(E(sx * 0.33, -0.08, pr, pr), { closed: true, fill: ink, w: 0 }); } };
  if (k === 'normal') { dotEyes(0.09); add(A(0, 0.05, 0.3, 0.3, 0.7)); }
  else if (k === 'smile') { for (const sx of [-1, 1]) add(A(sx * 0.33, -0.02, 0.13, 1, 2)); add(A(0, 0.18, 0.36, 0, 1), { closed: true, fill: mouth }); add(E(0, 0.42, 0.15, 0.07), { closed: true, fill: pink, w: 0 }); }
  else if (k === 'cry') { for (const sx of [-1, 1]) { add(A(sx * 0.33, -0.12, 0.13, 0, 1)); add(E(sx * 0.36, 0.22, 0.07, 0.2), { closed: true, fill: tear, c: '#2a7fd4', w: w * 0.5 }); } add(A(0, 0.58, 0.28, 1.1, 1.9), { closed: true, fill: mouth }); }
  else if (k === 'silly') { add(E(-0.33, -0.1, 0.17, 0.17), { closed: true, fill: '#ffffff' }); add(E(-0.28, -0.06, 0.07, 0.07), { closed: true, fill: ink, w: 0 }); add(E(0.33, -0.06, 0.1, 0.1), { closed: true, fill: '#ffffff' }); add(E(0.36, -0.04, 0.045, 0.045), { closed: true, fill: ink, w: 0 }); add(E(0.12, 0.5, 0.1, 0.15), { closed: true, fill: pink, w: w * 0.6 }); add(A(0, 0.08, 0.34, 0.15, 0.85)); }
  else if (k === 'angry') { add(L([[-0.55, -0.34], [-0.14, -0.2]]), { w: w * 1.4 }); add(L([[0.55, -0.34], [0.14, -0.2]]), { w: w * 1.4 }); dotEyes(0.08); add(A(0, 0.6, 0.3, 1.2, 1.8)); }
  else if (k === 'wow') { for (const sx of [-1, 1]) add(A(sx * 0.33, -0.2, 0.2, 1.2, 1.8)); roundEyes(0.15, 0.06); add(E(0, 0.38, 0.12, 0.18), { closed: true, fill: mouth }); }
  return out;
}
function dwAddFace() {
  if (!DW) return;
  const hb = DW.bones.find(b => b.id === 'head'); let cx, cy, s;
  if (hb) { cx = hb.x + (hb.ex - hb.x) * 0.5; cy = hb.y + (hb.ey - hb.y) * 0.5; s = 0.55 * Math.hypot(hb.ex - hb.x, hb.ey - hb.y); }
  else { const r = dwRaster(DW.doc); if (r) { cx = r.x + r.c.width / 2; s = Math.min(r.c.width, r.c.height) * 0.18; cy = r.y + s * 1.2; r.c.width = 0; } else { cx = W / 2; cy = H * 0.3; s = 120; } }
  s = Math.max(30, s);
  dwPush();
  const L = { id: dwId(), name: 'Mặt', bind: hb ? 'head' : null, hide: false, strokes: [], vars: DW_FACES.map(([k, n]) => ({ id: dwId(), name: n, strokes: dwFaceStrokes(k, cx, cy, s) })), vi: 0 };
  DW.doc.layers.push(L); dwNorm(DW.doc); DW.sel = L.id; DW.mode = 'draw'; DW.tool = 'move'; dwSync(); dwDraw();
  toast(hb ? 'Đã thêm lớp Mặt có 6 biểu cảm, đi theo xương đầu. ✥ Dời lớp / ➖➕ để chỉnh cho vừa mặt' : 'Đã thêm lớp Mặt có 6 biểu cảm. ✥ Dời lớp / ➖➕ để đặt vào đầu (có xương 🪄 thì tự đặt lên đầu)', 5000);
}
/* --- 😀 Biểu cảm on the timeline: the Ghép panel row for a drawn layer with switch layers; one tap = this frame (or the ☑ frames) --- */
function dwFaceSync() {
  const row = document.getElementById('dwFaceRow'); if (!row) return;
  const sel = S.pp && ppSel && ppPart(ppSel), p = sel && ppPart(ppCharOf(sel) || sel.id), Ls = p && p.dv ? p.dv.layers.filter(L => L.vars && L.vars.length > 1) : [];
  if (!Ls.length || S.tool !== 'puppet') { row.style.display = 'none'; row.innerHTML = ''; return; }
  const f = curFrame(), sw = (f && f.pp && f.pp[p.id] && f.pp[p.id].sw) || {}, esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  row.style.display = '';
  row.innerHTML = Ls.map(L => `<span class="lbl" title="Chạm 1 hình: frame này (hoặc các frame ☑ chọn nhiều) dùng hình đó, giữ tới keyframe sau"><b>😀 ${esc(L.name)}:</b></span>` + L.vars.map((v, i) => `<button class="chip small${(sw[L.id] != null ? sw[L.id] : (L.vi || 0)) === i ? ' on' : ''}" data-dwfs="${L.id}:${i}">${esc(v.name)}</button>`).join('')
    + `<button class="chip small${L.mo ? ' on' : ''}" data-dwmo="${L.id}" title="Bật: các frame tự chuyển giữa 2 keyframe đổi dần từ hình này sang hình kia (miệng cười dần thành khóc). Tắt: đổi ngay ở keyframe">〰 Chuyển dần</button>`).join('');
  row.querySelectorAll('[data-dwfs]').forEach(b => b.addEventListener('click', () => { const [lid, i] = b.dataset.dwfs.split(':'); dwFaceSet(p.id, lid, +i); }));
  row.querySelectorAll('[data-dwmo]').forEach(b => b.addEventListener('click', () => dwMorphToggle(p.id, b.dataset.dwmo)));
}
// 〰 Chuyển dần on / off for one switch layer of a drawn character (a new drawing object: undo tự động keeps the old one)
function dwMorphToggle(rid, lid) {
  const p = ppPart(rid); if (!p || !p.dv) return;
  p.dv = { ...p.dv, layers: p.dv.layers.map(L => L.id === lid ? { ...L, mo: L.mo ? 0 : 1 } : L) };
  const on = p.dv.layers.find(L => L.id === lid).mo; scheduleSave(); dwFaceSync(); requestRender(); updateFrameUI();
  toast(on ? '〰 Frame tự chuyển giữa 2 keyframe sẽ đổi dần hình (cần ít nhất 1 frame giữa 2 keyframe)' : 'Đổi hình ngay ở keyframe', 3000);
}
function dwFaceSet(rid, lid, i) {
  const frames = msel.size ? S.frames.filter(f => msel.has(f.id)) : [curFrame()], multi = [];
  for (const f of frames) { const before = ppState(f), q = ppQ(f, rid); q.sw = { ...(q.sw || {}), [lid]: i }; if (q.swm) { q.swm = { ...q.swm }; delete q.swm[lid]; } ppMarkKey(f, rid); multi.push(ppEntry(f, before, ppState(f))); markEdited(f); }
  pushEntry(multi.length > 1 ? { multi } : multi[0]); ppRetween(); ppSyncBar(); updateFrameUI(); requestRender();
}

/* --- ⬭ Vẽ hình (like Moho's Draw Shape): points every ~10 px so the shape still bends with the bones --- */
function dwGeoPts(k, A, B) {   // few points like Moho's Draw Shape: corners are sharp points, an oval 8 round points
  const x0 = Math.min(A.x, B.x), x1 = Math.max(A.x, B.x), y0 = Math.min(A.y, B.y), y1 = Math.max(A.y, B.y), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
  const K = pts => pts.map(q => ({ x: q.x, y: q.y, k: 1 }));
  if (k === 'oval') { const p = []; for (let i = 0; i < 8; i++) { const a = 2 * Math.PI * i / 8; p.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), c: 1.08 }); } return p; }
  if (k === 'star') { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + Math.PI * i / 5, r = i % 2 ? 0.45 : 1; p.push({ x: cx + rx * r * Math.cos(a), y: cy + ry * r * Math.sin(a) }); } return K(p); }
  if (k === 'arrow') {
    const L = Math.hypot(B.x - A.x, B.y - A.y) || 1, ux = (B.x - A.x) / L, uy = (B.y - A.y) / L, P = (u, v) => ({ x: A.x + ux * u - uy * v, y: A.y + uy * u + ux * v });
    const sw = 0.07 * L, hl = 0.35 * L, hw = 0.17 * L;
    return K([P(0, -sw), P(L - hl, -sw), P(L - hl, -hw), P(L, 0), P(L - hl, hw), P(L - hl, sw), P(0, sw)]);
  }
  if (k === 'line') return [{ x: A.x, y: A.y }, { x: B.x, y: B.y }];
  return K([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]);
}
/* --- ➕ Điểm (add / delete / smooth / sharp corner) and 🖌 Đổi nét: one tap on the selected layer's lines --- */
function dwPointTool(p) {
  const L = dwLayer(); if (!L) return; const tol = 22 * DPR / DW.vw[0];
  if (DW.tool === 'pts' && DW.ptm === 'curve') {   // 〰 Moho's Curvature: drag right = rounder, left = sharper
    let hit = null, hd = tol * 1.5; for (const st of L.strokes) if (dwLineOf(st)) for (const q of st.pts) { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < hd) { hd = e; hit = { st, q }; } }
    if (!hit) { toast('Chạm đúng 1 điểm rồi kéo sang trái / phải'); return; }
    dwPush(); delete hit.st.pk; DW.act = { k: 'curv', ...hit, c0: hit.q.k ? 0 : hit.q.c ?? 1, x0: p.x }; return;
  }
  if (DW.tool === 'pts' && DW.ptm === 'wid') {   // 📏 like Moho's Line Width: drag a point up = thicker there, down = thinner
    let hit = null, hd = tol * 1.5; for (const st of L.strokes) if (st.w > 0) for (const q of st.pts) { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < hd) { hd = e; hit = { st, q }; } }
    if (!hit) { toast('Chạm đúng 1 điểm của nét rồi kéo lên / xuống'); return; }
    dwPush(); hit.st.vw = true; DW.act = { k: 'wid', ...hit, m0: hit.q.p ?? 1, y0: p.y }; return;
  }
  let best = null, bd = tol;   // nearest stroke (by its line; a filled closed shape also by its inside)
  for (const st of L.strokes) { if (!dwLineOf(st)) continue; const d = Math.max(0, dwStrokeDist(p, st) - st.w / 2); if (d < bd) { bd = d; best = st; } }
  if (!best && DW.tool === 'style') best = [...L.strokes].reverse().find(st => st.closed && st.fill && dwInPoly(p, st.pts));
  if (!best) { toast('Chạm lên 1 nét của lớp đang chọn'); return; }
  const st = best, n = st.pts.length; dwPush();
  if (DW.tool === 'style') { st.c = DW.color; st.w = DW.width; }
  else if ((DW.ptm || 'add') === 'add') {
    let bi = 0, bt = 0, dd = Infinity;
    for (let i = 0; i < n - 1 + (st.closed ? 1 : 0); i++) { const a = st.pts[i], b = st.pts[(i + 1) % n], vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1, t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / l2, 0, 1), e = Math.hypot(a.x + vx * t - p.x, a.y + vy * t - p.y); if (e < dd) { dd = e; bi = i; bt = t; } }
    const a = st.pts[bi], b = st.pts[(bi + 1) % n]; st.pts.splice(bi + 1, 0, { x: a.x + (b.x - a.x) * bt, y: a.y + (b.y - a.y) * bt });
  } else if (DW.ptm === 'del') {
    let bi = -1, dd = tol * 1.5; st.pts.forEach((q, i) => { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < dd) { dd = e; bi = i; } });
    if (bi < 0) { DW.undo.pop(); toast('Chạm đúng 1 điểm (bật ✋ Sửa điểm để thấy các điểm)'); return; }
    st.pts.splice(bi, 1); if (st.pts.length < 2) L.strokes = L.strokes.filter(x => x !== st);
  } else if (DW.ptm === 'smooth') {
    for (let pass = 0; pass < 2; pass++) { const P = st.pts.map(q => ({ ...q })), m = P.length; for (let i = 0; i < m; i++) { if (!st.closed && (i === 0 || i === m - 1)) continue; const a = P[(i - 1 + m) % m], b = P[(i + 1) % m]; st.pts[i].x = (a.x + 2 * P[i].x + b.x) / 4; st.pts[i].y = (a.y + 2 * P[i].y + b.y) / 4; } }
    delete st.pk; st.pts.forEach(q => { delete q.k; delete q.c; });
  } else if (DW.ptm === 'cut' || DW.ptm === 'dele') {   // ✂ split the line where it was tapped (a closed loop opens there)
    let bi = 0, bt = 0, dd = Infinity;
    for (let i = 0; i < n - 1 + (st.closed ? 1 : 0); i++) { const a = st.pts[i], b = st.pts[(i + 1) % n], vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1, t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / l2, 0, 1), e = Math.hypot(a.x + vx * t - p.x, a.y + vy * t - p.y); if (e < dd) { dd = e; bi = i; bt = t; } }
    const a = st.pts[bi], b = st.pts[(bi + 1) % n], c = { x: a.x + (b.x - a.x) * bt, y: a.y + (b.y - a.y) * bt };
    if (DW.ptm === 'dele') {   // ✂ Xoá đoạn (Moho's Delete Edge): the curve between those 2 points goes
      if (st.closed) { st.pts = [...st.pts.slice(bi + 1), ...st.pts.slice(0, bi + 1)]; st.closed = false; st.fill = null; }
      else { const head = st.pts.slice(0, bi + 1), tail = st.pts.slice(bi + 1), i0 = L.strokes.indexOf(st); L.strokes.splice(i0, 1, ...[head, tail].filter(x => x.length > 1).map((pts, j) => ({ ...st, id: j ? dwId() : st.id, pts }))); }
    } else if (st.closed) { st.pts = [{ ...c }, ...st.pts.slice(bi + 1), ...st.pts.slice(0, bi + 1), { ...c }]; st.closed = false; st.fill = null; }
    else { const tail = { ...st, id: dwId(), pts: [{ ...c }, ...st.pts.slice(bi + 1).map(q => ({ ...q }))] }; st.pts = [...st.pts.slice(0, bi + 1), { ...c }]; L.strokes.splice(L.strokes.indexOf(st) + 1, 0, tail); }
  } else if (DW.ptm === 'peak') {
    let bi = -1, dd = tol * 1.5; st.pts.forEach((q, i) => { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < dd) { dd = e; bi = i; } });
    if (bi >= 0 && !st.pk) { const q = st.pts[bi]; if (q.k) delete q.k; else q.k = 1; }   // one point: sharp corner ↔ smooth (Moho's Curvature)
    else if (st.pk) delete st.pk; else st.pk = true;
  }
  if (DW.tool === 'pts') dwRefill();   // a 🪣 fill follows its edited lines
  dwSync(); dwDraw();
}

/* --- 🧲 Hút nét: a point near a point / line already drawn (any visible layer) lands exactly on it --- */
function dwSnapPt(p, skip) {
  if (!DW) return null; const R = 14 * DPR / DW.vw[0]; let best = null, bd = R;
  for (const L of DW.doc.layers) { if (L.hide) continue; for (const st of L.strokes) { if (st === skip || !st.w) continue; for (const q of st.pts) { if (q === p) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = { x: q.x, y: q.y }; } } } }
  if (best) return best;
  for (const L of DW.doc.layers) { if (L.hide) continue; for (const st of L.strokes) { if (st === skip || !st.w) continue; const d = dwDense(st.pts, st.closed, st.pk, 4); for (let i = 0; i < d.length - 1; i++) { const a = d[i], b = d[i + 1], vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1, t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / l2, 0, 1), X = a.x + vx * t, Y = a.y + vy * t, e = Math.hypot(X - p.x, Y - p.y); if (e < bd) { bd = e; best = { x: X, y: Y }; } } } }
  return best;
}
/* --- ✚ Chấm điểm (Moho's Add Point): tap point after point; tap the first again = closed shape, the last again = done --- */
function dwNodeDown(p) {
  const tol = 22 * DPR / DW.vw[0], n = DW.node;
  if (n && dwLayer() === n.L) {
    const pts = n.st.pts, f = pts[0], z = pts[pts.length - 1];
    const now = performance.now(), tight = 12 * DPR / DW.vw[0];
    if (pts.length > 2 && Math.hypot(f.x - p.x, f.y - p.y) < tight && Math.hypot(z.x - p.x, z.y - p.y) > tight) { dwPush(); n.st.closed = true; if (DW.geoFill !== false) { n.st.fill = DW.fill; if (DW.ink !== false) n.st.c = '#111111'; } DW.node = null; dwSync(); dwDraw(); return; }
    if (Math.hypot(z.x - p.x, z.y - p.y) < tol && now - (n.t || 0) < 400) { pts.pop(); DW.undo.pop(); DW.node = null; dwSync(); dwDraw(); return; }   // double tap on the last point = done (points close together are fine)
    n.t = now;
    dwPush(); const q = DW.snap !== false ? dwSnapPt(p, n.st) || p : p; pts.push({ x: q.x, y: q.y }); DW.act = { k: 'node', i: pts.length - 1 }; dwDraw(); return;
  }
  let L = dwLayer(); dwPush(); if (!L) L = dwAddLayer();
  const q = DW.snap !== false ? dwSnapPt(p) || p : p, st = { id: dwId(), pts: [{ x: q.x, y: q.y }], c: DW.color, w: DW.width, closed: false, fill: null };
  L.strokes.push(st); DW.node = { st, L, t: performance.now() }; DW.act = { k: 'node', i: 0 }; dwSync(); dwDraw();
}
/* --- 🪣 Tô vùng (like Moho / Animate's paint bucket): the area the lines close round the tap becomes a filled shape made of
   points (it bends with the bones), with holes for what is inside (eyes…), placed above the older fills and under the lines.
   Small gaps between lines are bridged (Bịt khe hở); an open area is reported instead of flooding the page. --- */
function dwRegionFill(p) {
  const L = dwLayer(); if (!L) return;
  // tapping a fill already there recolours it (no second fill piled on top)
  const inFill = st => st.closed && st.fill && dwInPoly(p, st.pts) && !(st.holes || []).some(h => dwInPoly(p, h));
  const old = [...L.strokes].reverse().find(st => !st.w && inFill(st));
  const all = DW.fillAll !== false; let gap = DW.gap || 4, r = null;
  for (const g of [...new Set([gap, Math.min(gap, 2), 1, 0])]) { r = dwFillShape(L, p, g, all); gap = g; if (r !== 'wall') break; }   // only a tiny area clogged by the bridge itself gets a smaller one
  // a small area drawn later inside a big fill (an eye on the face) gets its own fill; the same area = recolour it
  if (old && !(r && typeof r === 'object' && dwArea(r.pts) < 0.8 * dwArea(old.pts))) { if (old.fill !== DW.fill) { dwPush(); old.fill = DW.fill; dwDraw(); } return; }
  if (r === 'none') { toast('Chưa có nét nào bao quanh chỗ này'); return; }
  if (r === 'wall') { toast('Chạm vào bên trong vùng, không chạm lên nét'); return; }
  if (r === 'leak') { toast('Vùng này còn hở nên không tô (tránh tô tràn). Nối kín các nét (bật 🧲 Hút nét) hoặc chọn Bịt khe hở: Lớn', 5000); return; }
  if (!r) return;
  // the fill remembers where it was tapped: when its lines are edited it is made again from them (it follows the lines, like Moho)
  const st = { id: dwId(), pts: r.pts, c: DW.color, w: 0, closed: true, fill: DW.fill, pk: true, seed: { x: p.x, y: p.y }, gap, all: all ? 1 : 0 };
  if (r.holes.length) st.holes = r.holes;
  dwPush();
  let at = 0; L.strokes.forEach((q, i) => { if (!q.w && q.fill) at = i + 1; });   // above the older fills, under the lines
  L.strokes.splice(at, 0, st); dwSync(); dwDraw();
}
const dwArea = l => { let a = 0; for (let i = 0; i < l.length; i++) { const u = l[i], v = l[(i + 1) % l.length]; a += u.x * v.y - v.x * u.y; } return Math.abs(a / 2); };
// the area round point p closed by the lines (this layer or every visible layer): {pts, holes} | 'leak' | 'wall' | 'none'
// Like Moho's paint bucket: the lines are drawn as they look (pressure widths too) and made `gap` px fatter to bridge small gaps;
// the area flooded from the tap then grows back under the lines up to their centre lines, so no white sliver is left between
// the fill and a thin part of a line, and nothing leaks out past it. A tap on a line (or in the bridged band next to it) starts
// from the nearest free point instead of making the bridge smaller (that let the fill run into the next area).
function dwFillShape(L, p, gap, all) {
  const src = (all ? DW.doc.layers.filter(l => !l.hide) : [L]).flatMap(l => dwStrokesOf(l)).filter(st => st.w > 0 || (st.closed && !st.fill));
  if (!src.length) return 'none';
  let x0 = p.x, y0 = p.y, x1 = p.x, y1 = p.y, wMax = 1; for (const st of src) { wMax = Math.max(wMax, (st.w || 1) * (st.vw ? 1.75 : 1)); for (const q of st.pts) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); } }
  const pad = 30 + wMax + gap * 1.5; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const sc = Math.min(2, 1000 / Math.max(x1 - x0, y1 - y0)), cw = Math.ceil((x1 - x0) * sc) + 2, ch = Math.ceil((y1 - y0) * sc) + 2, N = cw * ch;
  const cv = makeCanvas(cw, ch), c = cv.getContext('2d'); c.lineCap = 'round'; c.lineJoin = 'round';
  const raster = thin => {   // lines as drawn (thin = only their centre lines) → 0/1 mask
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.setTransform(sc, 0, 0, sc, -x0 * sc, -y0 * sc); c.strokeStyle = c.fillStyle = '#000';
    for (const st of src) {
      if (st.vw && !thin && st.w > 0) { dwVarLine(c, { ...st, c: '#000', w: Math.max(st.w, 1.5 / sc) }, null); continue; }
      dwPath(c, st.pts, st.closed, st.pk); c.lineWidth = thin ? 1.5 / sc : Math.max(st.w || 1, 1.5 / sc); c.stroke();
    }
    const d = c.getImageData(0, 0, cw, ch).data, m = new Uint8Array(N); for (let i = 0; i < N; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0; return m;
  };
  const vis = raster(false), mid = raster(true); cv.width = 0;
  const dil = (m, r) => {   // square dilation by r px (2 running-window passes)
    if (r <= 0) return m.slice(); const t = new Uint8Array(N), o = new Uint8Array(N);
    for (let y = 0; y < ch; y++) { let n = 0; const row = y * cw; for (let x = -r; x < cw; x++) { const a = x + r, b = x - r - 1; if (a < cw && m[row + a]) n++; if (b >= 0 && m[row + b]) n--; if (x >= 0) t[row + x] = n > 0 ? 1 : 0; } }
    for (let x = 0; x < cw; x++) { let n = 0; for (let y = -r; y < ch; y++) { const a = y + r, b = y - r - 1; if (a < ch && t[a * cw + x]) n++; if (b >= 0 && t[b * cw + x]) n--; if (y >= 0) o[y * cw + x] = n > 0 ? 1 : 0; } }
    return o;
  };
  const g = Math.max(gap ? 1 : 0, Math.round(gap * 1.5 * sc)), wall = dil(vis, g);   // the bridge in drawing px (Vừa = 6 px each side), whatever the size of the area
  let sx = Math.round((p.x - x0) * sc), sy = Math.round((p.y - y0) * sc);
  if (wall[sy * cw + sx]) {   // on a line / in the bridged band: the nearest free point (not across the line: the side the tap is on)
    let best = null, bd = Infinity; const R = g + Math.ceil(wMax * sc / 2) + 3;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const x = sx + dx, y = sy + dy, d = dx * dx + dy * dy; if (x < 1 || y < 1 || x >= cw - 1 || y >= ch - 1 || d >= bd || wall[y * cw + x]) continue; bd = d; best = [x, y]; }
    if (!best) return 'wall';
    [sx, sy] = best;
  }
  const reg = new Uint8Array(N), stk = [sy * cw + sx]; reg[sy * cw + sx] = 1;
  while (stk.length) { const k = stk.pop(), x = k % cw, y = (k - x) / cw; if (x === 0 || y === 0 || x === cw - 1 || y === ch - 1) return 'leak'; for (const n of [k - 1, k + 1, k - cw, k + cw]) if (!reg[n] && !wall[n]) { reg[n] = 1; stk.push(n); } }
  // grow back (8 neighbours = the same square as the bridge): through the bridged band to the line's edge, then under the line up to its centre line
  const grow = (steps, ok) => { let front = []; for (let k = cw; k < N - cw; k++) if (reg[k] && (!reg[k - 1] || !reg[k + 1] || !reg[k - cw] || !reg[k + cw])) front.push(k);   // only the edge grows
    for (let s = 0; s < steps && front.length; s++) { const nx = []; for (const k of front) { const x = k % cw; for (const n of [x > 0 ? k - 1 : -1, x < cw - 1 ? k + 1 : -1, k - cw, k + cw, x > 0 ? k - cw - 1 : -1, x < cw - 1 ? k - cw + 1 : -1, x > 0 ? k + cw - 1 : -1, x < cw - 1 ? k + cw + 1 : -1]) if (n >= 0 && n < N && !reg[n] && ok(n)) { reg[n] = 1; nx.push(n); } } front = nx; } };
  grow(g + 1, n => !vis[n] || !mid[n]);
  grow(Math.ceil(wMax * sc / 2) + 2, n => vis[n] && !mid[n]);
  const loops = dwContours(reg, cw, ch).map(l => dwSimplify(l, 0.7).map(q => ({ x: x0 + q.x / sc, y: y0 + q.y / sc }))).filter(l => l.length > 3);
  if (!loops.length) return null;
  loops.sort((a, b) => dwArea(b) - dwArea(a));
  return { pts: loops[0], holes: loops.slice(1).filter(l => dwArea(l) > 30) };
}
// after the lines changed: every fill made by 🪣 is made again from its tap point (an area that opened keeps its old shape)
function dwRefill() {
  for (const L of DW.doc.layers) for (const st of dwAllStrokes(L)) {
    if (!st.seed || st.w) continue; const r = dwFillShape(L, st.seed, st.gap || 4, !!st.all);
    if (r && typeof r === 'object') { st.pts = r.pts; if (r.holes.length) st.holes = r.holes; else delete st.holes; }
  }
}
// outlines of a 0/1 mask (marching squares), every loop closed, in mask pixels
function dwContours(m, w, h) {
  const V = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? m[y * w + x] : 0, W2 = 2 * w + 3, key = (x2, y2) => (y2 + 1) * W2 + x2 + 1, nb = new Map();
  const link = (a, b) => { (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); };
  const T = { 1: [['l', 'b']], 2: [['b', 'r']], 3: [['l', 'r']], 4: [['t', 'r']], 5: [['l', 't'], ['b', 'r']], 6: [['b', 't']], 7: [['l', 't']], 8: [['t', 'l']], 9: [['t', 'b']], 10: [['t', 'r'], ['l', 'b']], 11: [['t', 'r']], 12: [['r', 'l']], 13: [['r', 'b']], 14: [['b', 'l']] };
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const c = (V(x, y) ? 8 : 0) | (V(x + 1, y) ? 4 : 0) | (V(x + 1, y + 1) ? 2 : 0) | (V(x, y + 1) ? 1 : 0); if (!c || c === 15) continue;
    const E = { t: key(2 * x + 1, 2 * y), r: key(2 * x + 2, 2 * y + 1), b: key(2 * x + 1, 2 * y + 2), l: key(2 * x, 2 * y + 1) };
    for (const [a, b] of T[c]) link(E[a], E[b]);
  }
  const seen = new Set(), loops = [], pt = k => { const y2 = Math.floor(k / W2) - 1, x2 = k % W2 - 1; return { x: x2 / 2 + 0.5, y: y2 / 2 + 0.5 }; };
  for (const k0 of nb.keys()) {
    if (seen.has(k0)) continue; const loop = []; let prev = -1, k = k0;
    for (let guard = 0; guard < 4e6; guard++) { seen.add(k); loop.push(pt(k)); const ns = nb.get(k) || [], nx = ns[0] !== prev && !(ns[0] === k0 && loop.length < 3) ? ns[0] : ns[1]; prev = k; k = nx; if (k === undefined || k === k0 || seen.has(k)) break; }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

/* --- 💧 Hút màu: the drawing first, then the 🖼 reference picture, then the frame behind (its background) --- */
function dwPick(p) {
  const c = makeCanvas(1, 1), x = c.getContext('2d'), X = Math.floor(p.x), Y = Math.floor(p.y);
  const at = draw => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 1, 1); x.setTransform(1, 0, 0, 1, -X, -Y); draw(); const d = x.getImageData(0, 0, 1, 1).data; return d[3] > 20 ? '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('') : null; };
  let col = at(() => dwDrawDoc(x, DW.doc, null, null));
  if (!col && DW.ref) col = at(() => { const k = Math.min(W / DW.ref.width, H / DW.ref.height); x.drawImage(DW.ref, (W - DW.ref.width * k) / 2, (H - DW.ref.height * k) / 2, DW.ref.width * k, DW.ref.height * k); });
  if (!col && DW.frame) col = at(() => x.drawImage(DW.frame, 0, 0));
  if (!col) { toast('Chỗ này chưa có màu'); return; }
  if (DW.pickTo === 'line') DW.color = col; else if (DW.pickTo === 'fill') DW.fill = col; else DW.color = DW.fill = col;
  dwSync(); toast(`💧 Đã lấy màu ${col}`, 1500);
}

/* --- ⬚ box of the selected points: corner square = resize, knob above = turn --- */
function dwSelBox() {
  if (!DW.psel || DW.psel.size < 2) return null; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of DW.psel) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  const pad = 10 * DPR / DW.vw[0]; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  return { x0, y0, x1, y1, c: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, sx: x1, sy: y1, rx: (x0 + x1) / 2, ry: y0 - 34 * DPR / DW.vw[0] };
}
/* --- drawn on from the end of a line already there (same colour + width, ends welded) = the two become one line --- */
function dwJoin(L, st) {
  const eq = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01, f = st.pts[0], z = st.pts[st.pts.length - 1];
  for (const o of L.strokes) {
    if (o.closed || !o.w || o.c !== st.c || o.w !== st.w || o.pts.length < 2) continue;
    const of = o.pts[0], oz = o.pts[o.pts.length - 1]; let pts = null;
    if (eq(oz, f)) pts = [...o.pts, ...st.pts.slice(1)];
    else if (eq(of, z)) pts = [...st.pts, ...o.pts.slice(1)];
    else if (eq(of, f)) pts = [...st.pts.slice().reverse(), ...o.pts.slice(1)];
    else if (eq(oz, z)) pts = [...o.pts, ...st.pts.slice(0, -1).reverse()];
    if (!pts) continue;
    o.pts = pts; if (st.vw) { o.vw = true; } if (o.vw) o.pts.forEach(q => { if (q.p == null) q.p = 1; });
    if (pts.length > 3 && eq(pts[0], pts[pts.length - 1])) { o.pts = pts.slice(0, -1); o.closed = true; }
    return o;
  }
  return null;
}

/* --- 🧠 Thông minh mode of the workshop: drag a bone = turn it (it becomes the control bone); at that angle drag the points of
   the lines to fix the shape. The offsets are kept in rest space: a drag on screen is turned back through the bend at that
   point (inverse of the local stretch of the skin), so the point lands under the pen whatever the bones do. --- */
const dwSmCur = () => DW && dwSmList(DW.doc).find(s => s.id === DW.smSel) || null;
const dwSmKeyAt = (s, A) => s.keys.find(k => Math.abs(k.a - A) < 2) || null;
function dwSmFns(ang) {   // layer → skin function at this pose (null = not bent)
  const bent = DW.bones.length && Object.keys(ang).some(k => Math.abs(ang[k]) > 0.01); if (!bent) return () => null;
  const mats = skMats({ sk: { b: DW.bones } }, ang), bk = JSON.stringify(DW.bones), m = new Map();
  return L => { if (!m.has(L)) m.set(L, dwSkinFn(L, DW.bones, mats, bk)); return m.get(L); };
}
function dwSmPoints() {   // the line points of the shown layers: where they show (x, y) and their rest + offset place (rx, ry)
  const smd = dwSmDelta(DW.doc, DW.pose), fnOf = dwSmFns(DW.pose), out = [];
  for (const L of DW.doc.layers) {
    if (L.hide) continue; const fn = fnOf(L);
    for (const st of L.strokes) { if (!dwLineOf(st)) continue; dwSmSt(st, smd).pts.forEach((q, i) => { const w = fn ? fn(q) : q; out.push({ L, st, i, fn, x: w.x, y: w.y, rx: q.x, ry: q.y }); }); }
  }
  return out;
}
function dwSmDown(p) {
  const cur = dwSmCur(), A = cur ? DW.pose[cur.bone] || 0 : 0;
  if (cur && Math.abs(A) >= 2) {   // a point at this angle
    const tol = 26 * DPR / DW.vw[0]; let hit = null, bd = tol; const pts = dwSmPoints();
    for (const q of pts) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; hit = q; } }
    if (hit) {
      dwPush(); let key = dwSmKeyAt(cur, A), fresh = null;
      if (!key) {   // a new angle starts from what shows there now (the blend of its neighbours)
        const d0 = dwSmDelta({ smart: [cur] }, { [cur.bone]: Math.round(A) }) || {};
        key = fresh = { a: Math.round(A), d: d0 }; cur.keys.push(key);
      }
      DW.pose = { ...DW.pose, [cur.bone]: key.a };
      const R = DW.mag * DPR / DW.vw[0], grab = [];
      for (const q of pts) {
        if (q.L !== hit.L) continue; const d = Math.hypot(q.rx - hit.rx, q.ry - hit.ry), u = R > 0 ? 1 - d / R : 0, w = q === hit ? 1 : u > 0 ? u * u * (3 - 2 * u) : 0; if (w <= 0) continue;
        let J = [1, 0, 0, 1];
        if (q.fn) { const f0 = q.fn({ x: q.rx, y: q.ry }), fx = q.fn({ x: q.rx + 1, y: q.ry }), fy = q.fn({ x: q.rx, y: q.ry + 1 }); J = [fx.x - f0.x, fx.y - f0.y, fy.x - f0.x, fy.y - f0.y]; }
        const det = J[0] * J[3] - J[2] * J[1], inv = Math.abs(det) > 1e-4 ? [J[3] / det, -J[1] / det, -J[2] / det, J[0] / det] : [1, 0, 0, 1];
        const arr = key.d[q.st.id] && key.d[q.st.id].length === q.st.pts.length * 2 ? key.d[q.st.id] : (key.d[q.st.id] = new Array(q.st.pts.length * 2).fill(0));
        grab.push({ arr, i: q.i, w, inv, b0x: arr[2 * q.i], b0y: arr[2 * q.i + 1] });
      }
      DW.act = { k: 'smpt', p0: p, grab, key, fresh, cur, moved: false }; return;
    }
  }
  const hb = dwHitBone(p, true, false); if (!hb) return;
  const b = hb.w.b;
  if (!cur || cur.bone !== b.id) {   // this bone becomes the control bone (its smart action is made / picked)
    DW.doc.smart = DW.doc.smart || []; let sm = DW.doc.smart.find(x => x.bone === b.id);
    if (!sm) { dwPush(); sm = { id: dwId(), bone: b.id, keys: [] }; DW.doc.smart.push(sm); }
    DW.smSel = sm.id; DW.pose = {};
  }
  DW.selB = b.id; const w = dwBoneWorld(true).find(x => x.b.id === b.id);
  DW.act = { k: 'smrot', bid: b.id, a0: DW.pose[b.id] || 0, wh: w.h, g0: Math.atan2(p.y - w.h.y, p.x - w.h.x) }; dwSync();
}
function dwSmDrag(a, p) {
  const dx = p.x - a.p0.x, dy = p.y - a.p0.y; if (Math.hypot(dx, dy) > 3 * DPR / DW.vw[0]) a.moved = true;
  for (const g of a.grab) { const ux = (g.inv[0] * dx + g.inv[2] * dy) * g.w, uy = (g.inv[1] * dx + g.inv[3] * dy) * g.w; g.arr[2 * g.i] = Math.round((g.b0x + ux) * 10) / 10; g.arr[2 * g.i + 1] = Math.round((g.b0y + uy) * 10) / 10; }
}
// 🪣 fills (and shapes nobody edits by points) follow the lines moved near them: each of their points takes the blend of the
// nearest moved line points (within ~20 px), so a filled arm keeps its colour inside its outline
function dwSmFills(key) {
  const src = [];
  for (const L of DW.doc.layers) for (const st of dwAllStrokes(L)) { const d = key.d[st.id]; if (!dwLineOf(st) || !d || d.length !== st.pts.length * 2) continue; st.pts.forEach((q, i) => src.push({ x: q.x, y: q.y, dx: d[2 * i], dy: d[2 * i + 1] })); }
  const R = 0.02 * H;
  for (const L of DW.doc.layers) for (const st of dwAllStrokes(L)) {
    if (dwLineOf(st)) continue; let any = false;
    const arr = st.pts.flatMap(q => { let sx = 0, sy = 0, sw = 0; for (const s of src) { const e = Math.hypot(s.x - q.x, s.y - q.y); if (e > R) continue; const w = 1 / (1 + e * e); sx += s.dx * w; sy += s.dy * w; sw += w; } if (!sw) return [0, 0]; any = true; return [Math.round(sx / sw * 10) / 10, Math.round(sy / sw * 10) / 10]; });
    if (any) key.d[st.id] = arr; else delete key.d[st.id];
  }
}
function dwSmTidy() {   // drop all-zero offsets and empty keys
  for (const s of dwSmList(DW.doc)) { for (const k of s.keys) for (const id in k.d) if (!k.d[id].some(v => Math.abs(v) > 0.05)) delete k.d[id]; s.keys = s.keys.filter(k => Object.keys(k.d).length); }
}
