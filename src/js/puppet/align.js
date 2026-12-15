/* ===== 📐 Căn thẳng / chia đều layer (như Align & Distribute của Animate) =====
   Chỉ dời dx/dy của mảnh gốc ở frame đang xem (thành keyframe của layer đó, ppMarkKey), 1 bước undo ppose.
   Khung của layer = khung các mảnh đang hiện trên màn hình (ppBoxOf, đổi ra toạ độ khung bằng ma trận gốc).
   Căn = mép / giữa khung hình (W×H). Chia đều = mọi layer đang hiện ở frame này (≥ 3): giữ 2 layer ngoài cùng,
   các layer giữa cách đều nhau (khoảng trống giữa các khung bằng nhau). Hàng 📐 Căn ở Thuộc tính → Layer. */
const AG_KINDS = { l: '⇤ Sát trái', c: '↔ Giữa ngang', r: '⇥ Sát phải', t: '⤒ Sát trên', m: '↕ Giữa dọc', b: '⤓ Sát dưới' };
// khung của layer trên khung hình ở frame f
function agBox(f, rid) {
  const b = ppBoxOf(f, rid); if (!b) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) { const p = mApply(b.M, x, y); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x0, y0, x1, y1 };
}
const agShown = (f, rid) => { const r = ppPart(rid); return !!r && !r.lh && !ppOffAt(f, rid) && !!agBox(f, rid); };
// dời cả layer (dx/dy của mảnh gốc) ở frame f; ms = [[rid, ddx, ddy]]
function agMove(f, ms, msg) {
  ms = ms.filter(([, x, y]) => Math.abs(x) > 0.01 || Math.abs(y) > 0.01);
  if (!ms.length) { toast('📐 Đã thẳng hàng rồi', 1500); return false; }
  const before = ppState(f);
  for (const [rid, x, y] of ms) { const q = ppQ(f, rid); q.dx = (q.dx || 0) + x; q.dy = (q.dy || 0) + y; ppMarkKey(f, rid); }
  pushEntry(ppEntry(f, before, ppState(f))); markEdited(f); ppRetween(); ppSyncBar(); updateFrameUI(); requestRender();
  if (typeof sdPropsSync === 'function') sdPropsSync();
  if (msg) toast(msg, 1500);
  return true;
}
function agAlign(rid, k, f = curFrame()) {
  const b = agBox(f, rid); if (!b || !AG_KINDS[k]) return false;
  const dx = k === 'l' ? -b.x0 : k === 'r' ? W - b.x1 : k === 'c' ? W / 2 - (b.x0 + b.x1) / 2 : 0;
  const dy = k === 't' ? -b.y0 : k === 'b' ? H - b.y1 : k === 'm' ? H / 2 - (b.y0 + b.y1) / 2 : 0;
  return agMove(f, [[rid, dx, dy]], '📐 ' + AG_KINDS[k].slice(2));
}
function agDistribute(axis, f = curFrame()) {
  const h = axis === 'h', L = lyrRoots().map(r => r.id).filter(id => agShown(f, id)).map(id => ({ id, b: agBox(f, id) }));
  if (L.length < 3) { toast('📐 Cần ít nhất 3 layer đang hiện ở frame này', 2000); return false; }
  const lo = o => (h ? o.b.x0 : o.b.y0), hi = o => (h ? o.b.x1 : o.b.y1);
  L.sort((a, b) => (lo(a) + hi(a)) - (lo(b) + hi(b)));
  const span = hi(L[L.length - 1]) - lo(L[0]), sizes = L.reduce((s, o) => s + hi(o) - lo(o), 0), gap = (span - sizes) / (L.length - 1);
  let at = lo(L[0]); const ms = [];
  for (const o of L) { const d = at - lo(o); ms.push(h ? [o.id, d, 0] : [o.id, 0, d]); at += hi(o) - lo(o) + gap; }
  return agMove(f, ms, h ? '📐 Đã chia đều theo chiều ngang' : '📐 Đã chia đều theo chiều dọc');
}
/* --- tab Thuộc tính → nhóm Layer (gọi từ props-panel.js) --- */
function agRows(s) {
  const r = s.p; if (!r || r.parent) return [];
  const opts = [['', 'Chọn cách căn…'], ...Object.entries(AG_KINDS)];
  if (lyrRoots().filter(x => agShown(s.f, x.id)).length >= 3) opts.push(['dh', '↔ Chia đều mọi layer (ngang)'], ['dv', '↕ Chia đều mọi layer (dọc)']);
  return [{ k: 'ag', label: '📐 Căn trong khung', type: 'select', opts, get: () => '',
    set: v => { if (v === 'dh' || v === 'dv') agDistribute(v === 'dh' ? 'h' : 'v', s.f); else if (v) agAlign(r.id, v, s.f); } }];
}
