/* ========= ✂ Dao cắt · 🔗 Nối · ⊕ Gộp hình · 〰 Bớt điểm cho nét vector (lớp Nét → Sửa nét) ========= */
// ✂ S.vdm = 'knife': vạch 1 đường qua nét → nét tách ở mọi chỗ giao (nét đang chọn, không chọn thì mọi nét). Mảnh đầu giữ id,
//   mảnh sau id mới; hình kín bị cắt thành nét hở (bỏ tô, như tẩy); 🖌 độ dày st.wp được chia đúng theo chiều dài mỗi mảnh.
// 🔗 S.vdm = 'join': kéo từ đầu nét này tới đầu nét kia (🧲 hút vào đầu nét gần nhất) → 1 nét; 2 đầu của cùng 1 nét = khép kín.
// ⊕ vkUnion: ≥ 2 hình kín đang chọn chồng nhau → 1 hình (vẽ ra ảnh tạm rồi lấy đường viền ngoài `dwContours`, nên hình tự cắt
//   chính nó cũng được); không chồng nhau thì báo, lỗ bên trong được lấp (bản 1). Kiểu (màu, viền, tô) theo hình nằm dưới cùng.
// 〰 vkReducePop: thanh kéo bớt điểm (RDP) cho nét đang chọn, xem thử ngay; đóng bảng = 1 bước undo.
// Mọi thao tác = 1 bước undo `pushVecUndo`.

// điểm giao của đoạn ab với đoạn cd: {t (trên ab), u (trên cd)} hoặc null
function vkSegX(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, den = rx * sy - ry * sx; if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u } : null;
}
// hồ sơ độ dày wp của đoạn [t0, t1] (0..1 theo chiều dài) của nét cũ
function vkWpSlice(wp, t0, t1, L) {
  if (!wp) return null; const K = wdK(L * (t1 - t0)), out = [];
  for (let j = 0; j < K; j++) out.push(Math.round(wdAt(wp, t0 + (t1 - t0) * j / (K - 1)) * 100) / 100);
  return out;
}
// tách 1 nét theo đường dao a→b; trả null nếu không giao
function vkCutStroke(st, a, b) {
  const cl = !!(st.cl && st.pts.length > 2), P = cl ? [...st.pts, st.pts[0]] : st.pts, c = cumLen(P), L = c[c.length - 1] || 1, X = [];
  for (let i = 0; i < P.length - 1; i++) { const h = vkSegX(P[i], P[i + 1], a, b); if (h) X.push({ i, t: h.t, s: c[i] + (c[i + 1] - c[i]) * h.t }); }
  if (!X.length) return null;
  X.sort((p, q) => p.s - q.s);
  const at = x => ({ x: P[x.i].x + (P[x.i + 1].x - P[x.i].x) * x.t, y: P[x.i].y + (P[x.i + 1].y - P[x.i].y) * x.t });
  const piece = (x0, x1) => {   // points from cut x0 to cut x1 (null = start / end of the polyline)
    const pts = [x0 ? at(x0) : { x: P[0].x, y: P[0].y }];
    const i0 = x0 ? x0.i + 1 : 1, i1 = x1 ? x1.i : P.length - 1;
    for (let i = i0; i <= i1; i++) pts.push({ x: P[i].x, y: P[i].y });
    if (x1) pts.push(at(x1));
    return { pts, t0: x0 ? x0.s / L : 0, t1: x1 ? x1.s / L : 1 };
  };
  let parts = [];
  if (cl) {   // closed: one cut opens it there, more cuts give pieces between neighbouring cuts (the last one wraps round)
    for (let k = 0; k < X.length - 1; k++) parts.push(piece(X[k], X[k + 1]));
    const tail = piece(X[X.length - 1], null), head = piece(null, X[0]);
    const wrap = { pts: [...tail.pts, ...head.pts.slice(1)], t0: tail.t0, t1: 1 + head.t1, wrap: true };
    parts = [wrap, ...parts];
  } else {
    parts.push(piece(null, X[0])); for (let k = 0; k < X.length - 1; k++) parts.push(piece(X[k], X[k + 1])); parts.push(piece(X[X.length - 1], null));
  }
  const base = { ...st }; delete base.cl; delete base.fill; delete base.sh; delete base.wp;
  return parts.filter(q => q.pts.length > 1 && cumLen(q.pts).pop() > 0.5).map((q, k) => {
    const o = { ...base, id: k ? newId() : st.id, pts: q.pts };
    if (st.wp) o.wp = q.wrap ? vkWpWrap(st.wp, q.t0, q.t1, L) : vkWpSlice(st.wp, q.t0, q.t1, L);
    return o;
  });
}
function vkWpWrap(wp, t0, t1, L) { const K = wdK(L * (t1 - t0)), out = []; for (let j = 0; j < K; j++) { const t = t0 + (t1 - t0) * j / (K - 1); out.push(Math.round(wdAt(wp, t > 1 ? t - 1 : t) * 100) / 100); } return out; }
function vkCut(f, a, b) {
  const only = vsel.size ? vsel : null, out = []; let n = 0;
  for (const st of f.vec) {
    if ((only && !only.has(st.id)) || !(st.w > 0)) { out.push(st); continue; }
    const r = vkCutStroke(st, a, b); if (!r) { out.push(st); continue; }
    n++; out.push(...r); if (only) for (const q of r) vsel.add(q.id);
  }
  if (n) f.vec = out;
  return n;
}

/* ----- 🔗 Nối ----- */
// đầu nét gần p nhất: {st, end: 0 | 1}
function vkEndAt(f, p, tol, skip) {
  let best = null, bd = tol;
  for (const st of f.vec) { if (!(st.w > 0) || st.cl || st.pts.length < 2) continue;
    for (const end of [0, 1]) { if (skip && skip.st === st && skip.end === end) continue; const q = st.pts[end ? st.pts.length - 1 : 0], d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = { st, end }; } } }
  return best;
}
function vkJoin(f, A, B) {
  const len = st => cumLen(st.pts).pop() || 1;
  if (A.st === B.st) {   // two ends of one stroke: close it
    const st = A.st; st.cl = 1; const P = st.pts; if (Math.hypot(P[0].x - P[P.length - 1].x, P[0].y - P[P.length - 1].y) < 1) P.pop();
    return st;
  }
  const a = A.st, b = B.st, pa = A.end ? a.pts.slice() : a.pts.slice().reverse(), pb = B.end ? b.pts.slice().reverse() : b.pts.slice();
  const wa = a.wp ? (A.end ? a.wp.slice() : a.wp.slice().reverse()) : null, wb = b.wp ? (B.end ? b.wp.slice().reverse() : b.wp.slice()) : null;
  const gap = Math.hypot(pa[pa.length - 1].x - pb[0].x, pa[pa.length - 1].y - pb[0].y), pts = [...pa, ...(gap < 1 ? pb.slice(1) : pb)].map(q => ({ x: q.x, y: q.y }));
  const st = { ...a, pts }; delete st.wp;
  if (wa || wb) {   // widths of both strokes, laid end to end by length (b's width rescaled to a's thickness)
    const La = len(a), Lb = len(b), L = La + gap + Lb, K = wdK(L), k = (b.w || 1) / (a.w || 1); st.wp = [];
    for (let j = 0; j < K; j++) { const s = j / (K - 1) * L; st.wp.push(Math.round((s <= La ? wdAt(wa, s / La) : s >= La + gap ? wdAt(wb, (s - La - gap) / Lb) * k : 1) * 100) / 100); }
  }
  f.vec = f.vec.filter(q => q !== b).map(q => q === a ? st : q);
  return st;
}

/* ----- kéo trên khung (gọi từ vecStart / vecMove / vecEnd) ----- */
function vkStart(p, base, f, mode) {
  if (mode === 'join') {
    const A = vkEndAt(f, p, 26 * DPR / vs);
    if (!A) { toast('🔗 Chạm đúng đầu một nét hở (chấm tròn) rồi kéo tới đầu nét kia'); requestRender(); return; }
    action = { ...base, kind: 'vjoin', A, cur: p, B: null };
  } else action = { ...base, kind: 'vknife', a: p, b: p };
  requestRender();
}
function vkMove(a, p, f) {
  if (a.kind === 'vknife') a.b = p;
  else { a.cur = p; a.B = vkEndAt(f, p, 26 * DPR / vs, a.A); }
  requestRender();
}
function vkEnd(a, f) {
  const before = cloneVec(f.vec);
  if (a.kind === 'vknife') {
    if (Math.hypot(a.b.x - a.a.x, a.b.y - a.a.y) < 4 * DPR / vs) { toast('✂ Vạch một đường cắt ngang qua nét'); return; }
    const n = vkCut(f, a.a, a.b);
    if (!n) { toast('Đường cắt không đi qua nét nào' + (vsel.size ? ' đang chọn' : '')); return; }
    pushVecUndo(f, before); markEdited(f); toast(`✂ Đã cắt ${n} nét`);
  } else {
    if (!a.B) { toast('Thả đúng vào đầu một nét khác (hoặc đầu kia của chính nét đó để khép kín)'); return; }
    const st = vkJoin(f, a.A, a.B); vsel.clear(); vsel.add(st.id);
    pushVecUndo(f, before); markEdited(f); toast(st.cl ? '🔗 Đã khép kín nét' : '🔗 Đã nối 2 nét thành 1');
  }
}
function vkOverlay(c, f, px) {
  if (S.tool !== 'vedit' || (S.vdm !== 'knife' && S.vdm !== 'join')) return;
  c.save(); c.lineWidth = 2 * px;
  if (S.vdm === 'join') {   // every open end is a target
    for (const st of f.vec) { if (!(st.w > 0) || st.cl || st.pts.length < 2) continue;
      for (const q of [st.pts[0], st.pts[st.pts.length - 1]]) { c.beginPath(); c.arc(q.x, q.y, 7 * px, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill(); c.strokeStyle = '#2f7bff'; c.stroke(); } }
    const a = action && action.kind === 'vjoin' ? action : null;
    if (a) {
      const s = a.A.st.pts[a.A.end ? a.A.st.pts.length - 1 : 0], e = a.B ? a.B.st.pts[a.B.end ? a.B.st.pts.length - 1 : 0] : a.cur;
      c.setLineDash([6 * px, 5 * px]); c.strokeStyle = a.B ? '#22c55e' : '#ff8a00'; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(e.x, e.y); c.stroke(); c.setLineDash([]);
      for (const q of [s, e]) { c.beginPath(); c.arc(q.x, q.y, 9 * px, 0, Math.PI * 2); c.fillStyle = a.B ? '#22c55e' : '#ff8a00'; c.fill(); }
    }
  } else if (action && action.kind === 'vknife') {
    const { a, b } = action; c.setLineDash([8 * px, 6 * px]); c.strokeStyle = '#ff3b5c'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]);
    const T = []; for (const st of f.vec) { if ((vsel.size && !vsel.has(st.id)) || !(st.w > 0)) continue; const P = st.cl ? [...st.pts, st.pts[0]] : st.pts;
      for (let i = 0; i < P.length - 1; i++) { const h = vkSegX(P[i], P[i + 1], a, b); if (h) T.push({ x: P[i].x + (P[i + 1].x - P[i].x) * h.t, y: P[i].y + (P[i + 1].y - P[i].y) * h.t }); } }
    for (const q of T) { c.beginPath(); c.arc(q.x, q.y, 7 * px, 0, Math.PI * 2); c.fillStyle = '#ff3b5c'; c.fill(); c.strokeStyle = '#fff'; c.stroke(); }
  }
  c.restore();
}

/* ----- ⊕ Gộp hình ----- */
const vkIsShape = st => !!(st.cl && st.pts.length > 2);
function vkUnion() {
  const f = curFrame(), sel = f.vec.filter(st => vsel.has(st.id));
  const shapes = sel.filter(vkIsShape);
  if (shapes.length < 2) { toast('⊕ Chọn ít nhất 2 hình kín (dùng chế độ Cả nét để chạm chọn nhiều)'); return false; }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const st of shapes) for (const q of st.pts) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  const s = Math.min(4, 900 / Math.max(1, x1 - x0, y1 - y0)), pad = 3, w = Math.ceil((x1 - x0) * s) + pad * 2, h = Math.ceil((y1 - y0) * s) + pad * 2;
  const cv = makeCanvas(w, h), g = cv.getContext('2d'); g.setTransform(s, 0, 0, s, pad - x0 * s, pad - y0 * s); g.fillStyle = '#000';
  for (const st of shapes) { vecPath(g, st); g.fill('nonzero'); }
  const d = g.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  const area = L => { let a = 0; for (let i = 0, j = L.length - 1; i < L.length; j = i++) a += (L[j].x + L[i].x) * (L[j].y - L[i].y); return a / 2; };
  const loops = dwContours(m, w, h).filter(L => L.length > 4 && Math.abs(area(L)) > 4);
  const outer = loops.filter(L => !loops.some(M => M !== L && Math.abs(area(M)) > Math.abs(area(L)) && pip(L[0], M)));
  if (outer.length !== 1) { toast(outer.length > 1 ? 'Các hình không chồng lên nhau nên không gộp được' : 'Không gộp được các hình này'); return false; }
  const holes = loops.length - 1;
  const pts = dwSimplify(outer[0], 0.7).map(q => ({ x: Math.round(((q.x - pad) / s + x0) * 10) / 10, y: Math.round(((q.y - pad) / s + y0) * 10) / 10 }));
  if (pts.length > 2 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.5) pts.pop();
  const before = cloneVec(f.vec), bottom = f.vec.find(st => shapes.includes(st)), ids = new Set(shapes.map(st => st.id));
  const st = { ...bottom, id: bottom.id, pts, pk: 1, cl: 1 }; delete st.wp; delete st.sh;
  if (!st.fill && !(st.w > 0)) st.w = 3;
  f.vec = f.vec.filter(q => !ids.has(q.id) || q === bottom).map(q => q === bottom ? st : q);
  vsel.clear(); vsel.add(st.id);
  pushVecUndo(f, before); markEdited(f); updVecBar(); requestRender();
  toast(`⊕ Đã gộp ${shapes.length} hình thành 1` + (holes > 0 ? ' (lỗ bên trong đã được lấp)' : ''));
  return true;
}

/* ----- 〰 Bớt điểm (thanh kéo, xem thử ngay) ----- */
const vkEps = v => 0.15 * Math.pow(1.045, v) * DPR / vs;   // 0..100 → sai số cho phép (px hình, theo độ phóng to)
function vkReduceStroke(st, eps) {
  if (st.pts.length < 3) return st.pts.map(q => ({ ...q }));
  if (st.cl && st.pts.length > 3) { const r = rdp([...st.pts, st.pts[0]], eps); r.pop(); return (r.length >= 3 ? r : st.pts).map(q => ({ x: q.x, y: q.y })); }
  return rdp(st.pts, eps).map(q => ({ x: q.x, y: q.y }));
}
function vkReducePop(btn) {
  const f = curFrame(), sel = f.vec.filter(st => vsel.has(st.id)); if (!sel.length) { toast('Chọn nét trước'); return; }
  if (popEl && popEl._anchor === btn) { closePop(); return; }
  const before = cloneVec(f.vec), base = new Map(sel.map(st => [st.id, st.pts.map(q => ({ ...q }))])), n0 = sel.reduce((a, st) => a + st.pts.length, 0);
  const d = openPop(btn, `<div class="cp-lbl">〰 Bớt điểm <small>(${sel.length} nét đang chọn)</small></div>
    <div class="set-row"><span>Ít bớt</span><input type="range" id="vkRed" min="0" max="100" step="1" value="0"><span>Bớt nhiều</span></div>
    <div class="vkInfo">${n0} chấm</div>
    <div class="set-row"><button class="chip small" id="vkRed0">↺ Như cũ</button><button class="chip small on" id="vkRedOk">✓ Xong</button></div>`);
  const r = d.querySelector('#vkRed'), info = d.querySelector('.vkInfo');
  const apply = () => {
    const v = +r.value, eps = vkEps(v); let n = 0;
    for (const st of f.vec) { const b = base.get(st.id); if (!b) continue; st.pts = v ? vkReduceStroke({ ...st, pts: b }, eps) : b.map(q => ({ ...q })); n += st.pts.length; }
    info.textContent = v ? `${n0} → ${n} chấm` : `${n0} chấm`; requestRender();
  };
  r.addEventListener('input', apply);
  d.querySelector('#vkRed0').addEventListener('click', () => { r.value = 0; apply(); });
  d.querySelector('#vkRedOk').addEventListener('click', () => closePop());
  d._onClose = () => { if (+r.value) { pushVecUndo(f, before); markEdited(f); updVecBar(); } };
}
$('#vkUnion').addEventListener('click', vkUnion);
$('#vkReduce').addEventListener('click', e => vkReducePop(e.currentTarget));
