/* ===== ✒ Bút Bézier có tay cầm (kiểu Pen tool của Illustrator / Animate) =====
   Là 1 kiểu của công cụ ⬛ Hình (`shOpt.kind = 'pen'`, SH_KINDS). Chạm = thêm điểm góc, chạm rồi kéo = điểm cong (2 tay cầm
   đối xứng), chạm điểm đầu = khép kín (tô theo ô ▾ Tô), chạm điểm cuối / ✓ Xong / Enter = xong nét hở, ⌫ = bỏ điểm vừa chấm,
   Esc / ✕ = huỷ. Đang chấm chưa vào hoàn tác: ✓ Xong = 1 bước undo (pushVecUndo).
   Nét là nét vector của lớp Nét: `pts` = đường cong lấy mẫu dày (`bzSample`, có `pk` nên vẽ / tẩy / dao cắt / Sửa nét chạy như
   nét thường) + `bz = [{x, y, ix, iy, ox, oy}]` = điểm neo + tay cầm vào / ra (toạ độ khung; vecXtra chép theo).
   Chạm 1 nét Bézier bằng ✒ = chọn nó (SH.cur): hiện điểm neo + tay cầm, kéo = sửa, 1 bước undo. Kéo tay cầm của điểm cong thì
   tay kia xoay theo (giữ độ dài), điểm góc chỉ tay đó. Nét bị đổi bằng công cụ khác: dời / co / xoay / lật cả nét thì `bzSync`
   tìm phép biến đổi affine và áp cho `bz`; đổi kiểu khác (kéo 1 chấm, tẩy cắt…) thì nét thành nét thường (bỏ `bz`). */
var BZ = null;   // đang chấm: {f, nodes: [{x, y, ix, iy, ox, oy, c}]}
SH_KINDS.push(['pen', '✒', 'Bút Bézier']);

function bzSeg(a, b, out) {
  const L = Math.hypot(a.ox - a.x, a.oy - a.y) + Math.hypot(b.ix - a.ox, b.iy - a.oy) + Math.hypot(b.x - b.ix, b.y - b.iy);
  const n = clamp(Math.ceil(L / 6), 1, 64);
  for (let k = 1; k <= n; k++) {
    const t = k / n, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t;
    out.push({ x: A * a.x + B * a.ox + C * b.ix + D * b.x, y: A * a.y + B * a.oy + C * b.iy + D * b.y });
  }
}
function bzSample(nodes, cl) {
  if (!nodes.length) return [];
  const out = [{ x: nodes[0].x, y: nodes[0].y }];
  for (let i = 0; i < nodes.length - 1; i++) bzSeg(nodes[i], nodes[i + 1], out);
  if (cl && nodes.length > 2) { bzSeg(nodes[nodes.length - 1], nodes[0], out); out.pop(); }
  return out;
}
const bzNode = (x, y) => ({ x, y, ix: x, iy: y, ox: x, oy: y, c: 1 });
const bzCopy = nodes => nodes.map(q => ({ ...q }));

// is st.bz still the shape of st.pts? Moved / scaled / rotated / flipped as a whole → carry the handles along (affine)
function bzSync(st) {
  if (!st || !st.bz || !st.bz.length) return false;
  const S0 = bzSample(st.bz, st.cl), P = st.pts, n = P.length;
  if (S0.length !== n) { delete st.bz; return false; }
  const near = (M) => { for (let i = 0; i < n; i++) { const x = M[0] * S0[i].x + M[1] * S0[i].y + M[2], y = M[3] * S0[i].x + M[4] * S0[i].y + M[5]; if (Math.hypot(x - P[i].x, y - P[i].y) > 0.75) return false; } return true; };
  const I = [1, 0, 0, 0, 1, 0];
  if (near(I)) return true;
  let M = null;
  const a = 0, b = Math.floor(n / 3), c = Math.floor(2 * n / 3);
  const d = (S0[b].x - S0[a].x) * (S0[c].y - S0[a].y) - (S0[c].x - S0[a].x) * (S0[b].y - S0[a].y);
  if (n >= 3 && Math.abs(d) > 1e-6) {
    const solve = k => {   // P_k = m0·x + m1·y + m2 cho 3 điểm (Cramer)
      const [p, q, r] = [a, b, c].map(i => [S0[i].x, S0[i].y, k === 'x' ? P[i].x : P[i].y]);
      const det = (A) => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
      const Mx = [[p[0], p[1], 1], [q[0], q[1], 1], [r[0], r[1], 1]], D = det(Mx), col = (j) => Mx.map((row, i) => row.map((v, jj) => (jj === j ? [p, q, r][i][2] : v)));
      return [det(col(0)) / D, det(col(1)) / D, det(col(2)) / D];
    };
    M = [...solve('x'), ...solve('y')];
  } else M = [1, 0, P[0].x - S0[0].x, 0, 1, P[0].y - S0[0].y];   // thẳng hàng: chỉ thử dời
  if (!near(M)) { delete st.bz; return false; }
  const T = (x, y) => [M[0] * x + M[1] * y + M[2], M[3] * x + M[4] * y + M[5]];
  st.bz = st.bz.map(q => { const [x, y] = T(q.x, q.y), [ix, iy] = T(q.ix, q.iy), [ox, oy] = T(q.ox, q.oy); return { ...q, x, y, ix, iy, ox, oy }; });
  return true;
}

/* --- pointer (gọi từ shStart / shMove / shEnd của shapes.js) --- */
const bzTol = () => 22 * DPR / vs;
function bzHandleAt(st, p) {   // [index, 'a' | 'i' | 'o'] của điểm neo / tay cầm dưới ngón tay
  const tol = bzTol(); let best = null, bd = tol;
  st.bz.forEach((q, i) => {
    for (const [k, x, y] of [['i', q.ix, q.iy], ['o', q.ox, q.oy], ['a', q.x, q.y]]) {
      if (k !== 'a' && q.c) continue;
      const dd = Math.hypot(x - p.x, y - p.y); if (dd < bd || (k === 'a' && dd <= bd)) { bd = dd; best = [i, k]; }
    }
  });
  return best;
}
function bzStart(p, base) {
  const f = curFrame();
  if (BZ && BZ.f !== f) BZ = null;
  if (BZ) {
    const N = BZ.nodes, tol = bzTol(), first = N[0], last = N[N.length - 1];
    if (N.length > 2 && Math.hypot(p.x - first.x, p.y - first.y) < tol) { action = { ...base, kind: 'shbzclose' }; return; }
    if (N.length > 1 && Math.hypot(p.x - last.x, p.y - last.y) < tol) { action = { ...base, kind: 'shbzdone' }; return; }
    N.push(bzNode(p.x, p.y)); action = { ...base, kind: 'shbz', a: p }; bzSyncBar(); requestRender(); return;
  }
  const cur = shCurSt(f);
  if (cur && bzSync(cur)) {
    const h = bzHandleAt(cur, p);
    if (h) { action = { ...base, kind: 'shbzed', sid: cur.id, h, a: p, before: cloneVec(f.vec), q0: { ...cur.bz[h[0]] } }; return; }
  }
  // chạm trúng 1 nét Bézier = chọn nó để sửa tay cầm
  const tol = bzTol(), hit = [...f.vec].reverse().find(s => s.bz && s.pts.some(q => Math.hypot(q.x - p.x, q.y - p.y) < Math.max(tol * 0.6, (s.w || 0) / 2)) && bzSync(s));
  if (hit) { action = { ...base, kind: 'shbzpick', sid: hit.id }; return; }
  BZ = { f, nodes: [bzNode(p.x, p.y)] }; SH.cur = null; action = { ...base, kind: 'shbz', a: p };
  bzSyncBar(); requestRender();
}
function bzMove(p) {
  const a = action;
  if (a.kind === 'shbz' && BZ) {
    const q = BZ.nodes[BZ.nodes.length - 1], dx = p.x - q.x, dy = p.y - q.y;
    if (!a.drag && Math.hypot(dx, dy) < 4 / vs) return;
    a.drag = 1; q.c = 0; q.ox = p.x; q.oy = p.y; q.ix = q.x - dx; q.iy = q.y - dy; requestRender(); return;
  }
  if (a.kind === 'shbzed') {
    const st = curFrame().vec.find(s => s.id === a.sid); if (!st) return;
    const [i, k] = a.h, q = st.bz[i], o = a.q0, dx = p.x - a.a.x, dy = p.y - a.a.y;
    if (k === 'a') Object.assign(q, { x: o.x + dx, y: o.y + dy, ix: o.ix + dx, iy: o.iy + dy, ox: o.ox + dx, oy: o.oy + dy });
    else {
      const hx = (k === 'o' ? o.ox : o.ix) + dx, hy = (k === 'o' ? o.oy : o.iy) + dy;
      if (k === 'o') { q.ox = hx; q.oy = hy; } else { q.ix = hx; q.iy = hy; }
      // điểm cong: tay kia xoay theo, giữ độ dài
      const L = k === 'o' ? Math.hypot(o.ix - o.x, o.iy - o.y) : Math.hypot(o.ox - o.x, o.oy - o.y), ang = Math.atan2(hy - o.y, hx - o.x) + Math.PI;
      if (k === 'o') { q.ix = o.x + Math.cos(ang) * L; q.iy = o.y + Math.sin(ang) * L; } else { q.ox = o.x + Math.cos(ang) * L; q.oy = o.y + Math.sin(ang) * L; }
    }
    st.pts = bzSample(st.bz, st.cl); a.moved = 1; requestRender();
  }
}
function bzEnd() {
  const a = action, f = curFrame(); action = null;
  if (a.kind === 'shbzclose') { bzFinish(true); return; }
  if (a.kind === 'shbzdone') { bzFinish(false); return; }
  if (a.kind === 'shbzpick') { SH.cur = { f, id: a.sid }; shSyncBar(); bzSyncBar(); requestRender(); return; }
  if (a.kind === 'shbzed') { if (a.moved) { pushVecUndo(f, a.before); markEdited(f); } requestRender(); return; }
  if (a.kind === 'shbz' && BZ && BZ.nodes.length === 1 && !a.drag && !BZ.hint) { BZ.hint = 1; toast('✒ Chạm thêm điểm (kéo = cong). Chạm điểm đầu = khép kín, chạm điểm cuối = xong', 3200); }
  requestRender();
}
function bzFinish(close) {
  const B = BZ; BZ = null; bzSyncBar();
  if (!B || B.f !== curFrame()) { requestRender(); return; }
  const N = B.nodes, cl = !!close && N.length > 2;
  if (N.length < 2) { requestRender(); return; }
  const f = B.f, fill = cl ? shFillOf(shOpt.fill) : null, op = curOp();
  const w = fill ? (shOpt.ink ? Math.max(2, bsz() * 0.6) : 0) : bsz(), c = fill ? '#1b1b1f' : S.color;
  const st = { id: newId(), c, w, pts: bzSample(N, cl), sh: 'pen', pk: 1, bz: bzCopy(N).map(q => { delete q.c; if (q.ix === q.x && q.iy === q.y && q.ox === q.x && q.oy === q.y) q.c = 1; return q; }), ...(cl ? { cl: 1 } : {}), ...(fill ? { fill } : {}), ...(op < 1 ? { a: op } : {}) };
  const before = cloneVec(f.vec); f.vec.push(st); pushVecUndo(f, before); markEdited(f);
  SH.cur = { f, id: st.id }; shSyncBar(); requestRender();
}
function bzCancel() { BZ = null; bzSyncBar(); requestRender(); }
function bzBack() { if (!BZ) return; BZ.nodes.pop(); if (!BZ.nodes.length) BZ = null; bzSyncBar(); requestRender(); }

/* --- thanh tuỳ chọn: ✓ Xong / ✕ khi đang chấm --- */
function bzSyncBar() {
  const d = $('#bzDone'), x = $('#bzCancel'); if (!d) return;
  const on = !!BZ && S.tool === 'shape';
  d.hidden = x.hidden = !on;
}
{ const box = $('#shapeOpts');
  box.insertAdjacentHTML('beforeend', '<button class="chip small" id="bzDone" hidden title="Xong nét Bézier (Enter)">✓ Xong</button><button class="chip small" id="bzCancel" hidden title="Huỷ nét đang chấm (Esc)">✕</button>');
  $('#bzDone').addEventListener('click', e => { e.stopPropagation(); bzFinish(false); });
  $('#bzCancel').addEventListener('click', e => { e.stopPropagation(); bzCancel(); });
  addEventListener('keydown', e => {
    if (!BZ || S.tool !== 'shape' || typingIn(e) || document.querySelector('.ov')) return;
    if (e.key === 'Enter') bzFinish(false); else if (e.key === 'Escape') bzCancel(); else if (e.key === 'Backspace') bzBack(); else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true); }

/* --- vẽ trên khung sửa --- */
function bzDots(c, nodes, px, cl) {
  c.save(); c.lineWidth = 1.2 * px; c.strokeStyle = '#2f7bff';
  for (const q of nodes) if (!q.c) { c.beginPath(); c.moveTo(q.ix, q.iy); c.lineTo(q.ox, q.oy); c.stroke(); }
  for (const q of nodes) {
    if (!q.c) for (const [x, y] of [[q.ix, q.iy], [q.ox, q.oy]]) { c.beginPath(); c.arc(x, y, 5 * px, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.stroke(); }
    const r = 5.5 * px; c.fillStyle = q === nodes[0] && cl ? '#ff3b5c' : '#2f7bff'; c.fillRect(q.x - r, q.y - r, r * 2, r * 2); c.strokeStyle = '#fff'; c.strokeRect(q.x - r, q.y - r, r * 2, r * 2); c.strokeStyle = '#2f7bff';
  }
  c.restore();
}
function bzOverlay(c, f, px) {
  if (S.tool !== 'shape') return;
  if (BZ && BZ.f === f) {
    const N = BZ.nodes;
    if (N.length > 1) drawVec(c, [{ c: S.color, w: bsz(), pk: 1, pts: bzSample(N, false), a: 0.85 }]);
    bzDots(c, N, px, N.length > 2);
    return;
  }
  const st = shCurSt(f); if (st && bzSync(st)) bzDots(c, st.bz, px, false);
}
