/* ===== ⬛ Công cụ Hình + 🌈 tô chuyển màu (brief đợt 2 §11) =====
   Công cụ `shape` chung 1 ô với Bút trên thanh trái (data-grp="pen": giữ nút = chọn Bút / Hình). Kéo trên khung = vẽ hình,
   hình là nét vector của lớp Nét (f.vec) nên Sửa nét kéo được từng điểm, hoàn tác bằng pushVecUndo, có trong ảnh nhỏ / phát / xuất
   (mọi chỗ vẽ nét đều qua drawVec). Kiểu hình SH_KINDS: đường thẳng, chữ nhật, bo góc, tròn/elip (kéo từ góc tới góc),
   đa giác, sao (kéo từ tâm ra). Giữ vuông / tròn: ngón thứ 2 chạm màn hình trong lúc kéo (input.js), phím Shift, hoặc nút ◻.
   Field thêm trên nét (vecXtra trong vector.js giữ khi chép): pk = góc nhọn (nối thẳng), cl = khép kín, fill = màu (chuỗi) hoặc
   chuyển màu {g: 'lin' | 'rad', stops: [[0..1, màu]…], x0, y0, x1, y1} với x/y tính theo khung của nét (0..1) nên dời / kéo điểm
   bằng Sửa nét thì chuyển màu đi theo. Nét không có field mới vẽ y như cũ.
   Sau khi vẽ (hoặc chạm vào 1 hình kín bằng công cụ Hình) hình đó là "hình đang sửa" (SH.cur): đổi kiểu tô trên thanh tuỳ chọn
   áp ngay cho nó, chuyển màu có thanh 2 chấm trên hình, kéo chấm = đổi hướng / độ dài (1 bước hoàn tác). */
var SH = { cur: null };
const SH_KINDS = [['line', '╱', 'Đường thẳng'], ['rect', '▭', 'Chữ nhật'], ['round', '▢', 'Bo góc'], ['ellipse', '◯', 'Tròn / elip'], ['poly', '⬠', 'Đa giác'], ['star', '★', 'Sao']];
const SH_FILLS = [['none', '▢', 'Không tô'], ['solid', '■', 'Tô màu'], ['grad', '🌈', 'Chuyển màu']];
const SH_PRESETS = [['#ffd23f', '#ff3b5c'], ['#8fd3ff', '#2f7bff'], ['#b8f27c', '#1f9d55'], ['#fff3b0', '#ff8a00', '#c81d25'], ['#2b1055', '#7597de'], ['#ffffff', '#222222']];
const SH_OPT0 = { kind: 'rect', fill: 'none', ink: true, sq: false, sides: 5, g: 'lin', stops: [[0, '#ffd23f'], [1, '#ff3b5c']] };
let shOpt = (() => { try { return { ...SH_OPT0, ...JSON.parse(localStorage.getItem('fs-shape') || '{}') }; } catch (_) { return { ...SH_OPT0 }; } })();
function shSaveOpt() { try { localStorage.setItem('fs-shape', JSON.stringify(shOpt)); } catch (_) { softFail('shapes:17', _); } }

/* --- geometry: points of a shape from the drag a → b --- */
function shGeom(kind, a, b, sq, sides) {
  let dx = b.x - a.x, dy = b.y - a.y;
  if (sq && kind !== 'line' && kind !== 'poly' && kind !== 'star') { const m = Math.max(Math.abs(dx), Math.abs(dy)); dx = Math.sign(dx || 1) * m; dy = Math.sign(dy || 1) * m; }
  if (sq && kind === 'line') { const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, L = Math.hypot(dx, dy); dx = Math.cos(ang) * L; dy = Math.sin(ang) * L; }
  const x0 = Math.min(a.x, a.x + dx), y0 = Math.min(a.y, a.y + dy), x1 = Math.max(a.x, a.x + dx), y1 = Math.max(a.y, a.y + dy), P = (x, y) => ({ x, y });
  if (kind === 'line') return { pts: [P(a.x, a.y), P(a.x + dx, a.y + dy)], pk: 1 };
  if (kind === 'rect') return { pts: [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], pk: 1, cl: 1 };
  if (kind === 'round') {
    const r = Math.min(x1 - x0, y1 - y0) * 0.2, pts = [], C = [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]];
    for (const [cx, cy, a0] of C) for (let k = 0; k <= 4; k++) { const t = (a0 + k * 22.5) * Math.PI / 180; pts.push(P(cx + Math.cos(t) * r, cy + Math.sin(t) * r)); }
    return { pts, pk: 1, cl: 1 };
  }
  if (kind === 'ellipse') {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, pts = [];
    for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2 - Math.PI / 2; pts.push(P(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry)); }
    return { pts, cl: 1 };
  }
  // đa giác / sao: tâm = chỗ bắt đầu kéo, bán kính + góc = chỗ thả
  const n = clamp(sides | 0, 3, 12), R = Math.hypot(dx, dy), t0 = Math.atan2(dy, dx), pts = [];
  if (kind === 'poly') for (let k = 0; k < n; k++) { const t = t0 + k / n * Math.PI * 2; pts.push(P(a.x + Math.cos(t) * R, a.y + Math.sin(t) * R)); }
  else for (let k = 0; k < n * 2; k++) { const t = t0 + k / (n * 2) * Math.PI * 2, rr = k % 2 ? R * 0.45 : R; pts.push(P(a.x + Math.cos(t) * rr, a.y + Math.sin(t) * rr)); }
  return { pts, pk: 1, cl: 1 };
}
// fill of a new shape from the options (null = outline only)
function shFillOf(mode) {
  if (mode === 'solid') return S.color;
  if (mode === 'grad') return { g: shOpt.g, stops: shOpt.stops.map(s => [s[0], s[1]]), ...(shOpt.g === 'rad' ? { x0: 0.5, y0: 0.5, x1: 1, y1: 0.5 } : { x0: 0.5, y0: 0, x1: 0.5, y1: 1 }) };
  return null;
}
function shMake(a, b, sq) {
  const g = shGeom(shOpt.kind, a, b, sq, shOpt.sides), closed = !!g.cl, fill = closed ? shFillOf(shOpt.fill) : null, op = curOp();
  // tô màu thì viền đen mảnh (tắt "Viền" = không viền); không tô thì viền là màu đang chọn
  const w = fill ? (shOpt.ink ? Math.max(2, bsz() * 0.6) : 0) : bsz(), c = fill ? '#1b1b1f' : S.color;
  const st = { id: newId(), c, w, pts: g.pts, sh: shOpt.kind, ...(g.pk ? { pk: 1 } : {}), ...(g.cl ? { cl: 1 } : {}), ...(fill ? { fill } : {}), ...(op < 1 ? { a: op } : {}) };
  return st;
}

/* --- pointer: drag = new shape, drag a ● of the gradient bar = change it, tap inside a closed shape = pick it --- */
function shCurSt(f) { f = f || curFrame(); return SH.cur && f && SH.cur.f === f ? f.vec.find(s => s.id === SH.cur.id) || null : null; }
function shGradPts(st) {
  const b = vecBox(st), g = st.fill;
  return [{ x: b.x0 + g.x0 * b.w, y: b.y0 + g.y0 * b.h }, { x: b.x0 + g.x1 * b.w, y: b.y0 + g.y1 * b.h }];
}
function shStart(p, base) {
  const f = curFrame();
  if (!S.showVec) { toast('Lớp Nét đang ẩn — bấm 👁 để hiện'); return; }
  if (shOpt.kind === 'pen') { bzStart(p, base); return; }   // ✒ Bút Bézier (bez-pen.js)
  const cur = shCurSt(f), tol = 22 * DPR / vs;
  if (cur && cur.fill && typeof cur.fill === 'object') {
    const G = shGradPts(cur), k = G.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < tol);
    if (k >= 0) { action = { ...base, kind: 'shgrad', k, before: cloneVec(f.vec), sid: cur.id }; return; }
  }
  action = { ...base, kind: 'shape', a: p, b: p, sq: 0 };
  requestRender();
}
function shMove(p, e) {
  const a = action;
  if (a.kind.startsWith('shbz')) { bzMove(p); return; }
  if (a.kind === 'shgrad') {
    const st = curFrame().vec.find(s => s.id === a.sid); if (!st) return;
    const b = vecBox(st), u = (p.x - b.x0) / (b.w || 1), v = (p.y - b.y0) / (b.h || 1);
    st.fill = { ...st.fill, ...(a.k ? { x1: u, y1: v } : { x0: u, y0: v }) }; a.moved = true; requestRender(); return;
  }
  a.b = p; if (e) a.shift = e.shiftKey; a.st = Math.hypot(p.x - a.a.x, p.y - a.a.y) > 3 / vs ? shMake(a.a, p, shSq()) : null; requestRender();
}
const shSq = () => !!(shOpt.sq || (action && (action.sq > 0 || action.shift)));
function shEnd() {
  if (action.kind.startsWith('shbz')) { bzEnd(); return; }
  const a = action, f = curFrame(), sq = shSq(); action = null;
  if (a.kind === 'shgrad') { if (a.moved) { pushVecUndo(f, a.before); markEdited(f); } requestRender(); return; }
  if (!a.st) {   // tap: pick the closed shape under the finger (top first) as the one the options change
    const hit = [...f.vec].reverse().find(s => s.cl && vecInside(s, a.a));
    SH.cur = hit ? { f, id: hit.id } : null; shSyncBar(); requestRender();
    if (!hit) toast(shHint(), 2600);
    return;
  }
  const st = shMake(a.a, a.b, sq), before = cloneVec(f.vec);
  f.vec.push(st); pushVecUndo(f, before); markEdited(f);
  SH.cur = st.cl ? { f, id: st.id } : null; shSyncBar(); requestRender();
  if (st.fill && typeof st.fill === 'object' && !shOpt.gHint) { shOpt.gHint = 1; shSaveOpt(); toast('🌈 Kéo 2 chấm trên hình để đổi hướng chuyển màu', 3000); }
}
function shHint() { if (shOpt.kind === 'pen') return '✒ Chạm = điểm góc, chạm rồi kéo = điểm cong. Chạm điểm đầu = khép kín, chạm điểm cuối = xong'; return shOpt.kind === 'poly' || shOpt.kind === 'star' ? 'Kéo từ tâm ra để vẽ ' + shName().toLowerCase() + ' (ngón thứ 2 / Shift = giữ đều)' : 'Kéo từ góc này tới góc kia để vẽ ' + shName().toLowerCase() + ' (ngón thứ 2 chạm màn hình / Shift = vuông, tròn)'; }
function shName() { return (SH_KINDS.find(k => k[0] === shOpt.kind) || SH_KINDS[1])[2]; }
// a second finger touches the screen while a shape is being dragged = keep it square / round until the drag ends (input.js)
function shSecond() { if (!action || action.kind !== 'shape') return; action.sq = 1; shMove(action.b); }

/* --- helpers on strokes --- */
function vecBox(st) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of st.pts) { if (q.x < x0) x0 = q.x; if (q.y < y0) y0 = q.y; if (q.x > x1) x1 = q.x; if (q.y > y1) y1 = q.y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
function vecInside(st, p) { let c = false; for (const P of vecLoopsOf(st)) for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > p.y) !== (P[j].y > p.y) && p.x < (P[j].x - P[i].x) * (p.y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; }   // ◐ lỗ = ngoài (evenodd)

/* --- options bar (#shapeOpts, ctx "shape") --- */
function shSetKind(k) { if (k !== 'pen' && BZ) bzFinish(false); shOpt.kind = k; shSaveOpt(); shSyncBar(); bzSyncBar(); toast(shHint(), 2200); }
// change the fill kind: for new shapes, and right away for the shape being edited (1 undo step)
function shSetFill(mode) {
  shOpt.fill = mode; shSaveOpt();
  const f = curFrame(), st = shCurSt(f);
  if (st) {
    const before = cloneVec(f.vec), fill = shFillOf(mode);
    if (fill) { st.fill = fill; if (st.c === S.color && st.w >= bsz() * 0.99) { st.c = '#1b1b1f'; st.w = shOpt.ink ? Math.max(2, st.w * 0.6) : 0; } }
    else { delete st.fill; if (!(st.w > 0)) { st.w = bsz(); st.c = S.color; } }
    pushVecUndo(f, before); markEdited(f); requestRender();
  }
  shSyncBar();
}
function shGradSet(mut) {
  mut(shOpt); shSaveOpt();
  const f = curFrame(), st = shCurSt(f);
  if (st && st.fill && typeof st.fill === 'object') {
    const before = cloneVec(f.vec), old = st.fill, g = shFillOf('grad');
    st.fill = old.g === g.g ? { ...old, stops: g.stops } : g; pushVecUndo(f, before); markEdited(f); requestRender();
  }
}
// 1 hộp chung cho "Tô": không tô / tô màu / chuyển màu (+ chỉnh chuyển màu ngay trong hộp) + viền
function shFillPop() {
  const btn = $('#shFillBtn'); if (!btn) return;
  const st = shCurSt(), mode = shModeOf(st);
  const sw = s => `<input type="color" class="shStop" data-i="${s}" value="${shOpt.stops[s] ? shOpt.stops[s][1] : '#ffffff'}" aria-label="Màu ${s + 1}">`;
  const html = `<div class="cp-lbl">Tô hình kín</div>
<div class="shRow">${SH_FILLS.map(k => `<button class="chip small${mode === k[0] ? ' on' : ''}" data-shf="${k[0]}">${k[1]} ${k[2]}</button>`).join('')}</div>
<div class="shRow"><button class="chip small${shOpt.ink ? ' on' : ''}" id="shInk" title="Hình có tô màu thì có viền đen mảnh">✒ Viền đen</button></div>
${mode === 'grad' ? `<div class="cp-lbl">🌈 Chuyển màu</div>
<div class="shRow"><button class="chip small${shOpt.g === 'lin' ? ' on' : ''}" data-shg="lin">▤ Thẳng</button><button class="chip small${shOpt.g === 'rad' ? ' on' : ''}" data-shg="rad">◉ Tròn</button></div>
<div class="shRow">${sw(0)}${shOpt.stops.length > 2 ? sw(1) : ''}${sw(shOpt.stops.length - 1)}<button class="chip small" id="shStop3">${shOpt.stops.length > 2 ? '− Bớt màu giữa' : '＋ Màu giữa'}</button></div>
<div class="shRow"><button class="chip small" id="shUseCol">💧 Màu đầu = màu đang chọn</button></div>
<div class="shRow">${SH_PRESETS.map((q, i) => `<button class="shPre" data-pre="${i}" style="background:linear-gradient(90deg,${q.join(',')})" aria-label="Mẫu ${i + 1}"></button>`).join('')}</div>
<div class="shTip">Kéo 2 chấm trên hình để đổi hướng</div>` : ''}`;
  const d = openPop(btn, html, 'shGradPop'), redo = () => setTimeout(shFillPop, 0);
  const even = cs => cs.map((c, i) => [i / (cs.length - 1), c]);
  d.querySelectorAll('[data-shf]').forEach(b => b.addEventListener('click', () => { shSetFill(b.dataset.shf); redo(); }));
  d.querySelector('#shInk').addEventListener('click', () => { shSetInk(!shOpt.ink); redo(); });
  if (mode !== 'grad') return;
  d.querySelectorAll('[data-shg]').forEach(b => b.addEventListener('click', () => { shGradSet(o => { o.g = b.dataset.shg; }); redo(); }));
  d.querySelectorAll('.shStop').forEach(inp => inp.addEventListener('input', () => {
    const cs = shOpt.stops.map(q => q[1]), i = +inp.dataset.i; cs[i === 0 ? 0 : i === 1 && cs.length > 2 ? 1 : cs.length - 1] = inp.value; shGradSet(o => { o.stops = even(cs); });
  }));
  d.querySelector('#shStop3').addEventListener('click', () => { const cs = shOpt.stops.map(q => q[1]); shGradSet(o => { o.stops = even(cs.length > 2 ? [cs[0], cs[cs.length - 1]] : [cs[0], '#ffffff', cs[cs.length - 1]]); }); redo(); });
  d.querySelector('#shUseCol').addEventListener('click', () => { const cs = shOpt.stops.map(q => q[1]); cs[0] = S.color; shGradSet(o => { o.stops = even(cs); }); redo(); });
  d.querySelectorAll('[data-pre]').forEach(b => b.addEventListener('click', () => { shGradSet(o => { o.stops = even(SH_PRESETS[+b.dataset.pre]); }); redo(); }));
}
function shKindPop() {
  const btn = $('#shKindBtn'); if (!btn) return;
  const d = openPop(btn, `<div class="cp-lbl">Kiểu hình</div><div class="shRow">${SH_KINDS.map(k => `<button class="chip shK${k[0] === shOpt.kind ? ' on' : ''}" data-shk="${k[0]}"><b>${k[1]}</b> ${k[2]}</button>`).join('')}</div>`, 'shGradPop');
  d.querySelectorAll('[data-shk]').forEach(b => b.addEventListener('click', () => { shSetKind(b.dataset.shk); closePop(); }));
}
// viền đen của hình có tô: cho hình mới + hình đang sửa
function shSetInk(on) {
  shOpt.ink = on; shSaveOpt();
  const f = curFrame(), st = shCurSt(f);
  if (st && st.fill) { const before = cloneVec(f.vec); st.w = on ? Math.max(2, bsz() * 0.6) : 0; if (on) st.c = '#1b1b1f'; pushVecUndo(f, before); markEdited(f); requestRender(); }
  shSyncBar();
}
const shModeOf = st => st ? (st.fill ? (typeof st.fill === 'object' ? 'grad' : 'solid') : 'none') : shOpt.fill;
function shSyncBar() {
  const box = $('#shapeOpts'); if (!box) return;
  const k = SH_KINDS.find(q => q[0] === shOpt.kind) || SH_KINDS[1], fl = SH_FILLS.find(q => q[0] === shModeOf(shCurSt())) || SH_FILLS[0];
  $('#shKindBtn').innerHTML = `<b>${k[1]}</b> ${k[2]} ▾`;
  $('#shFillBtn').textContent = fl[1] + ' ' + fl[2] + ' ▾';
  $('#shSq').classList.toggle('on', !!shOpt.sq);
  $('#shSides').hidden = !(shOpt.kind === 'poly' || shOpt.kind === 'star'); $('#shSides').textContent = (shOpt.kind === 'star' ? '★ ' : '⬠ ') + (shOpt.sides | 0) + (shOpt.kind === 'star' ? ' cánh' : ' cạnh');
}
{ const box = $('#shapeOpts');
  box.innerHTML = '<button class="chip small" id="shKindBtn" title="Kiểu hình: đường thẳng, chữ nhật, bo góc, tròn / elip, đa giác, sao, ✒ bút Bézier"></button>'
    + '<button class="chip small" id="shFillBtn" title="Tô hình kín: không tô, tô màu đang chọn, hoặc chuyển màu (thẳng / tròn)"></button>'
    + '<button class="chip small" id="shSides" title="Số cạnh của đa giác / số cánh của sao: chạm để đổi"></button>'
    + '<button class="chip small" id="shSq" title="Giữ hình vuông / tròn / thẳng góc 45° (hoặc chạm ngón thứ 2 trong lúc kéo, hoặc giữ Shift)">◻ Giữ đều</button>';
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'shKindBtn') shKindPop();
    else if (b.id === 'shFillBtn') shFillPop();
    else if (b.id === 'shSides') { shOpt.sides = (shOpt.sides | 0) >= 12 ? 3 : (shOpt.sides | 0) + 1; shSaveOpt(); shSyncBar(); }
    else if (b.id === 'shSq') { shOpt.sq = !shOpt.sq; shSaveOpt(); shSyncBar(); }
  });
  shSyncBar(); }

/* --- drawing on the edit canvas: the shape being dragged + the gradient bar of the shape being edited --- */
function shOverlay(c, f, px) {
  if (S.tool !== 'shape') return;
  bzOverlay(c, f, px);
  if (action && action.kind === 'shape' && action.st) drawVec(c, [action.st]);
  const st = shCurSt(f); if (!st) return;
  const b = vecBox(st);
  c.save(); c.setLineDash([6 * px, 5 * px]); c.lineWidth = 1.5 * px; c.strokeStyle = 'rgba(47,123,255,.8)'; c.strokeRect(b.x0, b.y0, b.w, b.h); c.restore();
  if (!st.fill || typeof st.fill !== 'object') return;
  const [A, B] = shGradPts(st);
  c.save(); c.lineWidth = 3 * px; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
  c.lineWidth = 1.5 * px; c.strokeStyle = '#2f7bff'; c.stroke();
  [[A, st.fill.stops[0][1]], [B, st.fill.stops[st.fill.stops.length - 1][1]]].forEach(([q, col]) => { c.beginPath(); c.arc(q.x, q.y, 11 * px, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 3 * px; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth = 1.5 * px; c.strokeStyle = '#2f7bff'; c.stroke(); });
  c.restore();
}
