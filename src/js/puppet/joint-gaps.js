/* ===== 🧪 Thử 4 dáng khó — che khớp, chống lộ mảnh (Frame VL F4) =====
   Puts a character (off screen, never saved) in 4 hard poses: 💪 Gập tay (elbows 125°), 🧎 Ngồi xổm, 🦵 Đá cao, 🙌 Giơ tay
   qua đầu, and measures every joint that bends in that pose: a disc round the joint (radius ¾ of the limb's half-width,
   ppJECapR) is compared with the same disc on the rest pose (the drawing as it was cut):
   - 🕳 hở = more see-through pixels than at rest (a square end of a sleeve opens a wedge, the body shows through);
   - ⬜ viền trắng = more near-white opaque pixels than at rest (paper left round a cut piece shows when it turns).
   Poses go through ppMats, so 📐 joint limits (jlLive) and 〰 soft joints apply exactly as on the timeline.
   Each problem names the joint, the pose and the piece to draw more of (the one in front = its rounded end, or the one
   behind = its end under it). Fixes are the existing tools: ◯ Bo tròn khớp (ppJERound: a disc in the costume colour under
   the piece behind + a rounded end on the piece in front; all failing joints = 1 undo step) and ✎ Vẽ ở dáng này
   (🔧 Sửa khớp + ✎ Vẽ lại mảnh with the limb bent like the test pose through ppPrev, so the joint is drawn where it tears).
   Nothing changes until a fix is chosen. Opened from 🔧 Sửa khớp (#cgBtn), 🩺 Kiểm tra bộ xương, Menu → Nhân vật, 🔎. ===== */
const CG_POSES = [
  { k: 'bend', n: '💪 Gập tay' },
  { k: 'squat', n: '🧎 Ngồi xổm' },
  { k: 'kick', n: '🦵 Đá cao' },
  { k: 'over', n: '🙌 Giơ tay qua đầu' },
];
const CG_JOINT = { foreL: 'khuỷu tay trái', foreR: 'khuỷu tay phải', shinL: 'đầu gối trái', shinR: 'đầu gối phải', armL: 'vai trái', armR: 'vai phải', legL: 'hông trái', legR: 'hông phải', head: 'cổ' };
const cgName = p => p.name || PP_ROLES[p.role] || 'Mảnh';
const cgJointName = p => CG_JOINT[p.role] || `khớp “${cgName(p)}”`;
function cgRestAng(p) { const t = p.tip || ppTipOf(p); return Math.atan2(t.y - p.py, t.x - p.px) / DEG; }
// the side a lower limb bends to: its 📐 range when it has one, else forward for an elbow / backward for a knee
function cgBendSign(p, fc, knee) {
  const g = jlRange(p); if (g) return g[1] >= -g[0] ? 1 : -1;
  return knee ? fc : -fc;
}
// rest pose + the hard pose k for one character: { partId: {r} } (relative to the drawing as it was cut)
function cgPose(rid, k) {
  const parts = lyrParts(rid), by = {}; parts.forEach(p => { if (p.role && !by[p.role]) by[p.role] = p; });
  const head = by.head, fc = (head && gaitFacing(head)) || 1, P = {};
  parts.forEach(p => { P[p.id] = {}; });
  const put = (up, lo, aUp, aLo) => {   // absolute screen angles (0 = right, 90 = down) for an upper + lower limb
    const U = by[up], L = by[lo];
    const rU = U && aUp != null ? jlWrap(aUp - cgRestAng(U)) : 0; if (U) P[U.id].r = rU;
    if (L && aLo != null) P[L.id].r = jlWrap(aLo - cgRestAng(L) - rU);
  };
  if (k === 'bend') for (const s of ['L', 'R']) { const L = by['fore' + s]; if (L) P[L.id].r = cgBendSign(L, fc, false) * 125; }
  if (k === 'squat') for (const s of ['L', 'R']) put('leg' + s, 'shin' + s, fc > 0 ? -10 : 190, fc > 0 ? 100 : 80);
  if (k === 'kick') put('legR', 'shinR', fc > 0 ? -35 : 215, fc > 0 ? -35 : 215);
  if (k === 'over') { put('armL', 'foreL', -100, -95); put('armR', 'foreR', -80, -85); }
  return P;
}
// joints worth measuring: pieces hung on a parent, not an eye/mouth lying inside its parent
function cgJoints(rid) {
  return lyrParts(rid).filter(p => p.parent && p.c && ppPart(p.parent) && ppPart(p.parent).c && p.role !== 'eyes' && p.role !== 'mouth' && !ppJEInside(p));
}
// the character drawn alone in a pose, on a canvas round its rest box: { c, k, ox, oy } (doc → canvas: (x − ox)·k)
function cgRender(rid, pose, box) {
  const L = Math.max(box.w, box.h), side = 3 * L, k = Math.min(1, 1400 / side), n = Math.max(8, Math.round(side * k));
  const c = makeCanvas(n, n), x = c.getContext('2d', { willReadFrequently: true }), ox = box.cx - 1.5 * L, oy = box.cy - 1.5 * L;
  x.setTransform(k, 0, 0, k, -ox * k, -oy * k);
  ppOnlyRoot = rid; try { drawPuppet(x, pose, null); } finally { ppOnlyRoot = null; }
  return { c, x, k, ox, oy };
}
function cgBox(rid) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of lyrParts(rid)) { const b = rkBox(p); if (!b) continue; x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); }
  if (!(x1 > x0)) return null;
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}
// pixels in the disc round a doc point: { hole, white, n } (counted in doc px)
function cgDisc(R, C, r) {
  const cx = (C.x - R.ox) * R.k, cy = (C.y - R.oy) * R.k, rr = Math.max(2, r * R.k);
  const x0 = Math.max(0, Math.floor(cx - rr)), y0 = Math.max(0, Math.floor(cy - rr)), x1 = Math.min(R.c.width - 1, Math.ceil(cx + rr)), y1 = Math.min(R.c.height - 1, Math.ceil(cy + rr));
  if (x1 < x0 || y1 < y0) return { hole: 0, white: 0, n: 0 };
  const d = R.x.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1).data, w = x1 - x0 + 1; let hole = 0, white = 0, n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > rr) continue;
    const i = ((y - y0) * w + (x - x0)) * 4; n++;
    if (d[i + 3] < 100) hole++; else if (d[i + 3] > 200 && d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) white++;
  }
  const a = 1 / (R.k * R.k); return { hole: hole * a, white: white * a, n: n * a };
}
// → { rid, name, ok, poses: [{k, n, pose, R, items}], items: [{pose, pid, front, back, kind: hole|white, px, msg}] }
function cgCheck(rid) {
  const root = ppPart(rid); if (!root) return null;
  const res = { rid, name: lyrName(root), poses: [], items: [], single: lyrParts(rid).length < 2 };
  const box = cgBox(rid); if (res.single || !box) { res.ok = true; return res; }
  const js = cgJoints(rid), P0 = cgPose(rid, null), R0 = cgRender(rid, P0, box), M0 = ppMats(P0);
  const rad = p => 0.75 * ppJECapR(p), base = new Map();
  for (const p of js) base.set(p.id, cgDisc(R0, mApply(M0[p.id], p.px, p.py), rad(p)));
  for (const t of CG_POSES) {
    const P = cgPose(rid, t.k), M = ppMats(P), R = cgRender(rid, P, box), items = [];
    for (const p of js) {
      const par = ppPart(p.parent), turn = Math.abs(jlWrap(Math.atan2(M[p.id][1], M[p.id][0]) / DEG - Math.atan2(M[par.id][1], M[par.id][0]) / DEG - (Math.atan2(M0[p.id][1], M0[p.id][0]) / DEG - Math.atan2(M0[par.id][1], M0[par.id][0]) / DEG)));
      if (turn < 15) continue;   // this joint does not bend in this pose
      const r = rad(p), m = cgDisc(R, mApply(M[p.id], p.px, p.py), r), b = base.get(p.id), lim = Math.max(8, 0.1 * Math.PI * r * r);   // ≥ 10% of the disc: a natural armpit opening stays under it
      const front = p.z >= par.z ? p : par, back = front === p ? par : p;
      const hole = m.hole - b.hole, white = m.white - b.white;
      if (hole >= lim) items.push({ pose: t.k, pid: p.id, front: front.id, back: back.id, kind: 'hole', px: Math.round(hole),
        msg: front.parent ? `Hở ${Math.round(hole)} px ở ${cgJointName(p)} khi ${t.n}: cần vẽ thêm đầu tròn của “${cgName(front)}” ở chỗ khớp, hoặc phần cuối của “${cgName(back)}” nằm dưới nó.`
          : `Hở ${Math.round(hole)} px ở ${cgJointName(p)} khi ${t.n}: cần vẽ thêm phần đầu tròn của “${cgName(back)}” (phần nằm dưới “${cgName(front)}”).` });
      if (white >= lim) { const C = { x: p.px, y: p.py }, wp = cgWhiteIn(par, C, 1.6 * r) > cgWhiteIn(p, C, 1.6 * r) ? par : p;
        items.push({ pose: t.k, pid: p.id, front: wp.id, back: (wp === p ? par : p).id, kind: 'white', px: Math.round(white),
          msg: `Viền trắng ${Math.round(white)} px ở ${cgJointName(p)} khi ${t.n}: “${cgName(wp)}” còn giấy trắng ở đầu chỗ khớp, cần tẩy bớt hoặc tô cùng màu áo.` }); }
    }
    res.poses.push({ k: t.k, n: t.n, pose: P, R, M, items }); res.items.push(...items);
  }
  res.ok = !res.items.length;
  return res;
}
// near-white opaque pixels of a piece's own picture round a rest point (the piece that still has paper on it)
function cgWhiteIn(p, C, r) {
  const c = p.c, w = c.width, h = c.height, x0 = Math.max(0, Math.floor(C.x - p.ox - r)), y0 = Math.max(0, Math.floor(C.y - p.oy - r)), x1 = Math.min(w - 1, Math.ceil(C.x - p.ox + r)), y1 = Math.min(h - 1, Math.ceil(C.y - p.oy + r));
  if (x1 < x0 || y1 < y0) return 0;
  const d = c.getContext('2d').getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) n++;
  return n;
}
const cgSummary = res => !res || res.single ? 'không có khớp' : res.ok ? '✅ 4 dáng khó: không hở khớp' : `⚠ ${res.items.length} chỗ hở / lộ mảnh`;
// ◯ Bo tròn every joint in the list: one undo step
function cgRound(pids) {
  const ed = new Map(); let n = 0;
  for (const id of new Set(pids)) { const p = ppPart(id); if (p && ppJERound(p, ed)) n++; }
  if (n) ppJECommit(ed);
  return n;
}
// ✎ Vẽ ở dáng này: 🔧 Sửa khớp on the piece, the limb previewed bent like the test pose (ppPrev, never saved)
function cgPaintAt(rid, k, pid, tool = 'brush') {
  setTool('puppet'); ppSel = pid; ppPaint = null; if (!ppJE) ppJEGo(); ppJE.wig = false; ppJE.only = null;
  const P = cgPose(rid, k), F = ppPoseFor(curFrame()) || {};
  ppPrev = {}; for (const id in P) { const d = jlWrap((P[id].r || 0) - ((F[id] && F[id].r) || 0)); if (Math.abs(d) > 0.5 && ppPart(id) && ppPart(id).parent) ppPrev[id] = d; }
  ppPrevJ = pid; ppPaintGo(tool); ppSyncBar(); requestRender();
  toast(tool === 'erase' ? '🧽 Tay/chân đang gập thử như dáng khó: tẩy giấy trắng ở chỗ khớp. ↺ Dáng cũ = thôi gập thử' : '✎ Tay/chân đang gập thử như dáng khó: vẽ thêm chỗ khớp hở. ↺ Dáng cũ = thôi gập thử', 3500);
}
function cgThumb(pr, box, size) {
  const R = pr.R, c = makeCanvas(size, size), x = c.getContext('2d'), L = Math.max(box.w, box.h), s = size / (1.6 * L), cx = box.cx, cy = box.cy + 0.1 * L;
  x.fillStyle = '#fff'; x.fillRect(0, 0, size, size);
  x.setTransform(s / R.k, 0, 0, s / R.k, size / 2 - (cx - R.ox) * s, size / 2 - (cy - R.oy) * s); x.drawImage(R.c, 0, 0);
  x.setTransform(1, 0, 0, 1, 0, 0); x.lineWidth = 2.5; x.strokeStyle = '#e8233a';
  for (const it of pr.items) { const p = ppPart(it.pid), w = mApply(pr.M[p.id], p.px, p.py); x.beginPath(); x.arc(size / 2 + (w.x - cx) * s, size / 2 + (w.y - cy) * s, Math.max(7, ppJECapR(p) * s * 1.3), 0, Math.PI * 2); x.stroke(); }
  return c;
}
let CGD = null;
async function cgDialog(rid) {
  const all = rkAll().filter(r => !r.single); if (!all.length) { toast('Chưa có nhân vật nhiều mảnh để thử dáng'); return; }
  rid = rid && all.some(r => r.rid === rid) ? rid : (all.find(r => r.rid === ppSelChar()) || all[0]).rid;
  CGD = { rid, go: null }; const res = cgCheck(rid), box = cgBox(rid);
  const rows = res.items.map((it, i) => `<div class="cgRow" data-cg="${i}" data-kind="${it.kind}" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--line,#333)">
    <span style="flex:1 1 220px">${it.kind === 'hole' ? '🕳' : '⬜'} ${escHtml(it.msg)}</span>${it.kind === 'hole' ? '<button class="chip small" data-cga="round">◯ Bo tròn khớp</button>' : '<button class="chip small" data-cga="erase">🧽 Tẩy ở dáng này</button>'}<button class="chip small" data-cga="paint">✎ Vẽ ở dáng này</button></div>`).join('');
  const html = `<div class="mrow" style="flex-wrap:wrap;gap:6px">${all.length > 1 ? `<select id="cgWho" class="chip small">${all.map(r => `<option value="${r.rid}"${r.rid === rid ? ' selected' : ''}>${escHtml(r.name)}</option>`).join('')}</select>` : `<b>${escHtml(res.name)}</b>`}<span id="cgSum">${cgSummary(res)}</span></div>
    <div id="cgThumbs" style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0"></div>
    <p class="hint">Chỉ thử trên hình xem trước, không đổi phim. Vòng đỏ = chỗ hở. Tay/chân theo 📐 giới hạn khớp.</p>
    <div id="cgList">${rows || '<p class="hint">✅ Gập tay, ngồi xổm, đá cao, giơ tay qua đầu: các khớp vẫn liền, không lộ giấy trắng.</p>'}</div>
    ${res.items.length > 1 ? '<div class="mrow"><button class="chip small" id="cgRoundAll">◯ Bo tròn mọi khớp hở (1 bước hoàn tác)</button></div>' : ''}`;
  let ov = null;
  const go = act => { CGD.go = act; const b = ov && ov.querySelector('.btns button'); if (b) b.click(); };
  await modal({ title: '🧪 Thử 4 dáng khó', html, buttons: [{ label: 'Đóng', value: true, primary: true }], onOpen: o => {
    ov = o; const th = o.querySelector('#cgThumbs');
    res.poses.forEach(pr => { const d = document.createElement('div'); d.className = 'cgPose'; d.dataset.k = pr.k; d.style.cssText = 'text-align:center;font-size:12px'; const c = cgThumb(pr, box, 120); c.style.cssText = 'display:block;border-radius:8px;border:2px solid ' + (pr.items.length ? '#e8233a' : '#3c8'); d.append(c, document.createTextNode(pr.n + (pr.items.length ? ' ⚠' : ' ✓'))); th.append(d); });
    const sel = o.querySelector('#cgWho'); if (sel) sel.onchange = () => go({ k: 'who', rid: sel.value });
    const ra = o.querySelector('#cgRoundAll'); if (ra) ra.onclick = () => go({ k: 'roundAll' });
    o.querySelectorAll('.cgRow [data-cga]').forEach(btn => btn.onclick = () => go({ k: btn.dataset.cga, it: res.items[+btn.closest('.cgRow').dataset.cg] }));
  } });
  const act = CGD.go; CGD.go = null; if (!act) return;
  if (act.k === 'who') return cgDialog(act.rid);
  if (act.k === 'round' || act.k === 'roundAll') {
    const n = cgRound(act.k === 'round' ? [act.it.pid] : res.items.map(i => i.pid));
    toast(n ? `◯ Đã bo tròn ${n} khớp. Thử lại…` : 'Không tìm thấy màu ở chỗ khớp này: dùng ✎ Vẽ ở dáng này', 2500);
    return cgDialog(rid);
  }
  if (act.k === 'paint' || act.k === 'erase') cgPaintAt(rid, act.it.pose, act.it.front, act.k === 'erase' ? 'erase' : 'brush');
}
$('#cgBtn').addEventListener('click', () => cgDialog(ppSel && ppPart(ppSel) ? ppCharOf(ppPart(ppSel)) : null));
