/* ========= 🖌 Nét có độ dày thay đổi + Bút của tôi ========= */
// Nét vector (lớp Nét) có thể có st.wp = [hệ số độ dày] (× st.w) chia đều theo chiều dài nét (wdAt), nên chèn / bớt /
// làm mượt điểm vẫn vẽ đúng. vecXtra chép wp, nên chép frame / undo / lưu / ZIP tự mang theo. Không có wp = nét đều như cũ.
// S.wprof = kiểu đầu nét khi vẽ (WD_PROFS). Lớp Nhân vật (pixel) chỉ dùng phần thon đầu nét (wdRasterProf).
// Sửa nét → 📏 Độ dày (S.vdm = 'wid'): kéo 1 chỗ trên nét ra xa / lại gần đường giữa nét = dày / mảnh ở đó.
// 💾 Bút của tôi: localStorage fs-mybrush = [{id, name, brush, size, prof, smooth, op}] (theo máy).
const WD_PROFS = {
  even:   { e: '▬', name: 'Đều', tip: 'Nét đều như cũ (độ dày theo lực nhấn trung bình).' },
  both:   { e: '◆', name: 'Nhọn 2 đầu', tip: 'Hai đầu nét thon nhọn, giữa đậm. Hợp đi viền nhân vật.' },
  end:    { e: '◀', name: 'Nhọn cuối', tip: 'Đầu nét tròn đậm, cuối nét vuốt nhọn. Hợp tóc, lông mày, nét vuốt.' },
  belly:  { e: '⬮', name: 'Phồng giữa', tip: 'Giữa nét phồng to, hai đầu nhỏ. Hợp lá cây, giọt nước.' },
  ink:    { e: '🖋', name: 'Mực tàu', tip: 'Theo lực nhấn rất rõ, vào nét nhanh, ra nét dài như bút lông.' },
  chisel: { e: '✒', name: 'Bút dạ vát', tip: 'Đầu vát nghiêng: kéo chéo thì mảnh, kéo ngang/dọc thì đậm.' }
};
SETTINGS_KEYS.push('wprof'); S.wprof = 'even';
const wdProf = () => WD_PROFS[S.wprof] ? S.wprof : 'even';
const wdSm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// st.wp = K hệ số chia đều theo CHIỀU DÀI nét (t = j/(K−1), 0 = đầu, 1 = cuối), không theo điểm: nét thẳng 2 điểm, chèn /
// bớt / làm mượt điểm đều không làm lệch. K theo độ dài (wdK).
const wdK = L => clamp(Math.ceil(L / 8) + 1, 9, 96);
function wdCum(P, cl) { const c = [0]; const m = cl ? P.length + 1 : P.length; for (let i = 1; i < m; i++) { const a = P[i - 1], b = P[i % P.length]; c.push(c[i - 1] + Math.hypot(b.x - a.x, b.y - a.y)); } return c; }
// điểm (và lực nhấn, hướng) ở độ dài s trên đường gấp khúc
function wdPtAt(P, c, s) {
  let i = 1; while (i < c.length - 1 && c[i] < s) i++;
  const a = P[i - 1], b = P[i % P.length], t = c[i] > c[i - 1] ? clamp((s - c[i - 1]) / (c[i] - c[i - 1]), 0, 1) : 0;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, p: a.p != null && b.p != null ? a.p + (b.p - a.p) * t : null, th: Math.atan2(b.y - a.y, b.x - a.x) };
}
// hệ số độ dày cho nét vừa vẽ (pts có p = lực nhấn), W = độ dày cả nét. null = nét đều.
function wdProfileFor(kind, pts, W) {
  const n = pts.length; if (kind === 'even' || !WD_PROFS[kind] || n < 2) return null;
  const c = wdCum(pts), L = c[n - 1] || 1, K = wdK(L), T = Math.min(0.35 * L, Math.max(W * 4, 12));
  const out = [];
  for (let j = 0; j < K; j++) {
    const s = j / (K - 1) * L, q = wdPtAt(pts, c, s), pf = S.pressure && q.p != null && W > 0 ? widthFor(q.p) / W : 1;
    let k = 1;
    if (kind === 'both') k = 0.08 + 0.92 * wdSm(s / T) * wdSm((L - s) / T);
    else if (kind === 'end') k = 0.08 + 0.92 * wdSm((L - s) / (1.5 * T)) * (0.75 + 0.25 * wdSm(s / (0.3 * T)));
    else if (kind === 'belly') k = 0.15 + 0.85 * Math.sin(Math.PI * s / L);
    else if (kind === 'ink') k = (0.06 + 0.94 * wdSm(s / (0.4 * T)) * wdSm((L - s) / (1.3 * T))) * Math.pow(pf, 1.3);
    else if (kind === 'chisel') k = 0.22 + 0.78 * Math.abs(Math.sin(q.th + Math.PI / 4));
    if (kind !== 'ink' && kind !== 'chisel') k *= pf;
    out.push(Math.round(clamp(k, 0.03, 4) * 100) / 100);
  }
  return out;
}
// pixel brush: only the start can thin out (the end is not known while drawing)
function wdRasterProf(size) {
  const k = wdProf(); if (k !== 'both' && k !== 'ink' && k !== 'belly') return null;
  const T = size * (k === 'ink' ? 1.5 : 3) + 6;
  return d => 0.15 + 0.85 * wdSm(d / T);
}
// hệ số tại t (0..1 theo chiều dài)
function wdAt(wp, t) {
  if (!wp || !wp.length) return 1; if (wp.length === 1) return wp[0];
  const x = clamp(t, 0, 1) * (wp.length - 1), i = Math.min(wp.length - 2, Math.floor(x)), f = x - i;
  return wp[i] + (wp[i + 1] - wp[i]) * f;
}
// điểm dày đặc dọc nét (cùng đường cong như vecPath): {x, y, t} với t = độ dài đã đi / cả nét
function wdSamples(st) {
  const P = st.pts, n = P.length, out = [], cl = !!(st.cl && n > 2);
  if (n === 1) return [{ x: P[0].x, y: P[0].y, t: 0 }];
  const segs = cl ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const g = j => cl ? P[(j + n) % n] : P[clamp(j, 0, n - 1)];
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), c1 = st.pk ? p1 : { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }, c2 = st.pk ? p2 : { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    const m = Math.max(1, Math.min(60, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 3)));
    for (let k = i ? 1 : 0; k <= m; k++) {
      const t = k / m, v = 1 - t, a = v * v * v, b = 3 * v * v * t, c = 3 * v * t * t, d = t * t * t;
      out.push({ x: a * p1.x + b * c1.x + c * c2.x + d * p2.x, y: a * p1.y + b * c1.y + c * c2.y + d * p2.y });
    }
  }
  let L = 0; out[0].s = 0; for (let i = 1; i < out.length; i++) { L += Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y); out[i].s = L; }
  for (const q of out) q.t = L ? q.s / L : 0;
  if (cl) out.pop();   // last = first
  out.L = L; return out;
}
// vẽ nét có độ dày thay đổi = 1 đường bao tô kín (2 bên + 2 đầu tròn), nên độ đậm st.a không bị chồng ở chỗ nối
function wdDraw(ctx, st, col) {
  const Q = wdSamples(st), W = st.w, cl = !!(st.cl && st.pts.length > 2);
  const r = q => Math.max(0.15, W * wdAt(st.wp, q.t) / 2);
  ctx.fillStyle = col || st.c; ctx.beginPath();
  if (Q.length === 1) { ctx.arc(Q[0].x, Q[0].y, r(Q[0]), 0, Math.PI * 2); ctx.fill(); return; }
  const m = Q.length, Lf = [], Rt = [];
  for (let i = 0; i < m; i++) {
    const a = cl ? Q[(i - 1 + m) % m] : Q[Math.max(0, i - 1)], b = cl ? Q[(i + 1) % m] : Q[Math.min(m - 1, i + 1)];
    let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = r(Q[i]); Lf.push({ x: Q[i].x - dy * w, y: Q[i].y + dx * w, dx, dy, w }); Rt.push({ x: Q[i].x + dy * w, y: Q[i].y - dx * w });
  }
  if (cl) {
    Lf.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
    for (let i = m - 1; i >= 0; i--) i === m - 1 ? ctx.moveTo(Rt[i].x, Rt[i].y) : ctx.lineTo(Rt[i].x, Rt[i].y); ctx.closePath();
    ctx.fill(); return;
  }
  Lf.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
  const E = Q[m - 1], le = Lf[m - 1], ae = Math.atan2(le.dx, -le.dy);
  ctx.arc(E.x, E.y, le.w, ae, ae - Math.PI, true);
  for (let i = m - 1; i >= 0; i--) ctx.lineTo(Rt[i].x, Rt[i].y);
  const l0 = Lf[0], a0 = Math.atan2(-l0.dx, l0.dy);
  ctx.arc(Q[0].x, Q[0].y, l0.w, a0, a0 - Math.PI, true);
  ctx.closePath(); ctx.fill();
}

/* ----- Sửa nét → 📏 Độ dày: kéo ra / vào theo chiều ngang nét ----- */
// chỗ gần nhất trên nét (theo đường cong đang vẽ): {t, x, y, nx, ny}
function wdNearest(st, p) {
  const Q = wdSamples(st); let bi = 0, bd = Infinity;
  Q.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; bi = i; } });
  const a = Q[Math.max(0, bi - 1)], b = Q[Math.min(Q.length - 1, bi + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  return { t: Q[bi].t, x: Q[bi].x, y: Q[bi].y, nx: -dy / l, ny: dx / l, L: Q.L || 1 };
}
function wdEnsure(st, L) { if (!st.wp || st.wp.length < 2) { const K = wdK(L); st.wp = []; for (let j = 0; j < K; j++) st.wp.push(1); } return st.wp; }
function wdEditStart(p, base, f) {
  const tol = 22 * DPR / vs, sel = f.vec.filter(s => vsel.has(s.id) && s.w > 0);
  let st = sel.length ? hitStroke(sel, p, tol) : null; if (!st) st = hitStroke(f.vec.filter(s => s.w > 0), p, tol);
  if (!st || st.pts.length < 2) { toast('Chạm vào nét (lớp Nét) rồi kéo ra xa đường giữa nét để làm dày, kéo vào để làm mảnh'); return; }
  if (!vsel.has(st.id)) { vsel.clear(); vsel.add(st.id); updVecBar(); }
  const before = cloneVec(f.vec), hit = wdNearest(st, p), wp0 = wdEnsure(st, hit.L).slice();
  const s0 = (p.x - hit.x) * hit.nx + (p.y - hit.y) * hit.ny;   // phía đang nắm: kéo ra xa đường giữa = dày, vào = mảnh
  action = { ...base, kind: 'vwid', sid: st.id, hit, wp0, k0: wdAt(wp0, hit.t), s0, side: s0 < 0 ? -1 : 1, before, moved: false, p };
  requestRender();
}
function wdEditMove(a, p, f) {
  const st = f.vec.find(s => s.id === a.sid); if (!st) return;
  if (!a.moved && Math.hypot(p.x - a.p.x, p.y - a.p.y) < 3 * DPR / vs) return;
  a.moved = true; a.p = p;
  const h = a.hit, d = (p.x - h.x) * h.nx + (p.y - h.y) * h.ny, half = st.w * a.k0 / 2 + a.side * (d - a.s0), k = clamp(2 * half / (st.w || 1), 0.03, 8);
  const R = Math.max(st.w * 5, 0.1 * h.L, 24), n = a.wp0.length, wp = st.wp = a.wp0.slice();
  for (let j = 0; j < n; j++) { const t = Math.abs(j / (n - 1) - h.t) * h.L / R; if (t >= 1) continue; const g = (1 - t * t) * (1 - t * t); wp[j] = Math.round(clamp(a.wp0[j] + (k - a.k0) * g, 0.03, 8) * 100) / 100; }
  requestRender();
}
function wdEditEnd(a, f) {
  const st = f.vec.find(s => s.id === a.sid);
  if (st && st.wp && st.wp.every(v => Math.abs(v - 1) < 0.02)) delete st.wp;
  if (a.moved) { pushVecUndo(f, a.before); markEdited(f); }
}
// 2 chấm ở mép nét chỗ đang kéo
function wdOverlay(c, f, px) {
  if (S.tool !== 'vedit' || S.vdm !== 'wid' || !action || action.kind !== 'vwid') return;
  const st = f.vec.find(s => s.id === action.sid); if (!st) return;
  const h = action.hit, w = st.w * wdAt(st.wp, h.t) / 2;
  c.save(); c.lineWidth = 2 * px; c.strokeStyle = '#fff'; c.fillStyle = '#ff8a00';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(h.x + h.nx * w * s, h.y + h.ny * w * s, 7 * px, 0, Math.PI * 2); c.fill(); c.stroke(); }
  c.restore();
}
// kiểu đầu nét cho các nét đang chọn (ở Sửa nét)
function wdApplySel(kind) {
  const f = curFrame(), sel = selStrokes().filter(s => s.w > 0); if (!sel.length) { toast('Chọn nét trước'); return; }
  const before = cloneVec(f.vec);
  for (const st of sel) { const wp = wdProfileFor(kind, st.pts.map(q => ({ x: q.x, y: q.y })), st.w); if (wp) st.wp = wp; else delete st.wp; }
  pushVecUndo(f, before); markEdited(f); requestRender();
  toast(`${WD_PROFS[kind].e} ${WD_PROFS[kind].name}: ${sel.length} nét`);
}
const wdSelEl = $('#wdProf');
if (wdSelEl) {
  wdSelEl.innerHTML = '<option value="">Kiểu nét…</option>' + Object.entries(WD_PROFS).map(([k, o]) => `<option value="${k}">${o.e} ${o.name}</option>`).join('');
  wdSelEl.addEventListener('change', () => { const k = wdSelEl.value; wdSelEl.value = ''; if (k) wdApplySel(k); });
}

/* ----- bảng bút: 6 kiểu đầu nét + 💾 Bút của tôi ----- */
function wdPreview(cv, kind) {
  const w = cv.width = Math.round(cv.clientWidth * DPR) || 120, h = cv.height = Math.round(cv.clientHeight * DPR) || 40, x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push({ x: w * (0.08 + 0.84 * t), y: h * (0.5 - 0.25 * Math.sin(t * Math.PI * 2)), p: 0.25 + 0.75 * Math.sin(t * Math.PI) }); }
  const W = h * 0.28, st = { c: S.color || '#1b1b1f', w: W, pts };
  const pr = S.pressure; S.pressure = kind === 'ink'; const wp = wdProfileFor(kind, pts, W); S.pressure = pr;
  if (wp) { st.wp = wp; wdDraw(x, st); } else { x.strokeStyle = st.c; x.lineWidth = W; x.lineCap = 'round'; x.lineJoin = 'round'; strokePath(x, pts); x.stroke(); }
}
const MYB_KEY = 'fs-mybrush';
function mybList() { try { const a = JSON.parse(localStorage.getItem(MYB_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } }
function mybStore(a) { try { localStorage.setItem(MYB_KEY, JSON.stringify(a)); } catch (_) { toast('Không lưu được (bộ nhớ trình duyệt đầy)'); } }
function mybCurrent(name) { return { id: newId(), name, brush: BRUSHES[S.brush] ? S.brush : 'pen', size: S.size, prof: wdProf(), smooth: S.smooth, op: curOpOf(S.brush) }; }
function curOpOf(b) { const v = (S.brushOp || {})[b]; return v != null ? v : opDefault(BRUSHES[b] ? b : 'pen'); }
function mybApply(m) {
  if (!m) return;
  S.brush = BRUSHES[m.brush] ? m.brush : 'pen'; S.wprof = WD_PROFS[m.prof] ? m.prof : 'even';
  if (m.smooth != null) S.smooth = clamp(+m.smooth, 0, 0.9);
  if (m.op != null) { S.brushOp = S.brushOp || {}; S.brushOp[S.brush] = clamp(+m.op, 0.05, 1); }
  if (S.tool !== 'brush') setTool('brush');
  if (m.size) S.size = clamp(Math.round(m.size), 1, SIZE_MAX);
  saveSettings(); syncSizeOp(); updBrushBtn();
  toast(`🖌 ${m.name}`);
}
async function mybSave(after) {
  const n = mybList().length + 1; let nm = '';
  const name = await modal({ title: '💾 Lưu bút của tôi', html: `<p>Lưu bút đang dùng (loại bút, cỡ, kiểu đầu nét, chống run tay, độ đậm) để lần sau chạm 1 lần là có lại.</p>
    <label class="set-row"><span>Tên</span><input id="mybName" type="text" maxlength="24" value="Bút ${n}"></label>`,
  buttons: [{ label: 'Huỷ', value: null }, { label: '💾 Lưu', primary: true, action: () => { const el = document.querySelector('#mybName'); nm = ((el && el.value) || '').trim(); }, value: 'ok' }],
  onOpen: ov => { const i = ov.querySelector('#mybName'); i.focus(); i.select(); i.addEventListener('keydown', e => { if (e.key === 'Enter') ov.querySelector('.btn.primary').click(); }); } });
  if (name !== 'ok') return;
  const v = nm || `Bút ${n}`;
  const a = mybList(); a.push(mybCurrent(v)); mybStore(a); toast(`💾 Đã lưu "${v}"`); after && after();
}
function wdBrushHtml() {
  return `<div class="cp-lbl">Kiểu đầu nét <small>(lớp Nét: đủ kiểu · lớp Nhân vật: thon đầu nét)</small></div>
    <div class="wd-grid">${Object.entries(WD_PROFS).map(([k, o]) => `<button class="br wd" data-wdp="${k}" title="${o.tip}"><canvas></canvas><span>${o.e} ${o.name}</span></button>`).join('')}</div>
    <div class="cp-lbl">💾 Bút của tôi</div><div class="myb-row"></div>`;
}
function wdBrushWire(d) {
  const sync = () => d.querySelectorAll('[data-wdp]').forEach(b => b.classList.toggle('on', b.dataset.wdp === wdProf()));
  d.querySelectorAll('[data-wdp]').forEach(b => { wdPreview(b.querySelector('canvas'), b.dataset.wdp);
    b.addEventListener('click', () => { S.wprof = b.dataset.wdp; saveSettings(); sync(); toast(`${WD_PROFS[S.wprof].e} ${WD_PROFS[S.wprof].name}: ${WD_PROFS[S.wprof].tip}`); }); });
  const row = d.querySelector('.myb-row'); let lastDel = null;
  const draw = () => {
    const a = mybList();
    row.innerHTML = a.map(m => `<span class="myb-chip"><button class="chip small" data-myb="${m.id}" title="${(BRUSHES[m.brush] || BRUSHES.pen).name} · cỡ ${m.size} · ${(WD_PROFS[m.prof] || WD_PROFS.even).name}">${(WD_PROFS[m.prof] || WD_PROFS.even).e} ${m.name.replace(/[<>&"]/g, '')}</button><button class="chip small myb-del" data-mybdel="${m.id}" aria-label="Xoá bút này" title="Xoá bút này">✕</button></span>`).join('') +
      '<button class="chip small" data-mybsave title="Lưu bút đang dùng">＋ Lưu bút này</button>' + (lastDel ? '<button class="chip small" data-mybback title="Lấy lại bút vừa xoá">↶ Lấy lại</button>' : '');
    row.querySelectorAll('[data-myb]').forEach(b => b.addEventListener('click', () => { mybApply(mybList().find(m => m.id === b.dataset.myb)); sync(); d.dispatchEvent(new Event('mybsync')); }));
    row.querySelectorAll('[data-mybdel]').forEach(b => b.addEventListener('click', () => {
      const all = mybList(), i = all.findIndex(m => m.id === b.dataset.mybdel); if (i < 0) return;
      const [gone] = all.splice(i, 1); mybStore(all); lastDel = { m: gone, i }; draw();
      toast(`🗑 Đã xoá "${gone.name}" (↶ Lấy lại nếu lỡ tay)`);
    }));
    row.querySelector('[data-mybsave]').addEventListener('click', () => { lastDel = null; mybSave(draw); });
    const back = row.querySelector('[data-mybback]');
    if (back) back.addEventListener('click', () => { const a = mybList(); a.splice(Math.min(lastDel.i, a.length), 0, lastDel.m); mybStore(a); lastDel = null; draw(); });
  };
  draw(); sync();
}
