/* ===== 📏 Trợ giúp vẽ (roadmap 51): ⇋ đối xứng có trục dời/xoay được · ▦ lưới · 📏 thước (nét hút vào) · 🎯 phối cảnh 1 điểm =====
   Everything here is drawn on the screen overlay only (render → aidDraw): never into a layer, never into the video.
   ⇋ S.sym (strokes.js: 0 off, 1 across the axis, 2 across the line square to it, 3 both = point mirror) now mirrors around
     S.aidAx = {x, y, a} (centre in frame pixels, a = turn of the axis in radians, 0 = upright). Default = middle, upright, so
     the old fixed axis behaves the same. The mirrored stroke is drawn by a 2nd brush engine into the SAME layer → 1 undo step.
   ▦ S.aidGrid = 0..3 → cell W/24, W/12, W/6.
   📏 S.aidGuides = [{k: 'h'|'v', v}] guide lines. A stroke that STARTS within ~14 screen px of a guide sticks to it (aidPt).
   🎯 S.aidPersp + S.aidVp = {x, y}: a stroke becomes a straight line from where it starts, along whichever of (toward the
     vanishing point, horizontal, vertical) is closest to the way the pen moves (decided after ~12 px, then locked).
   ✋ AID.edit (not saved): pen / finger drags the axis centre, its ⟳ knob, the vanishing point and guides instead of drawing;
     dragging from the frame edge pulls out a new guide, dragging a guide off the frame removes it.
   UI: #aidBtn in "Thêm…" (OPT_MORE draw / erase) → aidPop (popover). Settings keys = localStorage with the other settings.
   tests/test_tro_giup_ve.py ===== */
SETTINGS_KEYS.push('aidAx', 'aidGrid', 'aidGuides', 'aidPersp', 'aidVp');
S.aidAx = null; S.aidGrid = 0; S.aidGuides = []; S.aidPersp = false; S.aidVp = null;
const AID = { edit: false, act: null };
const AID_GRID = [0, 24, 12, 6];
const aidAx = () => S.aidAx || { x: W / 2, y: H / 2, a: 0 };
const aidVp = () => S.aidVp || { x: W / 2, y: H * 0.4 };
const aidTol = () => 14 * DPR / vs;
const aidDrawTool = () => S.tool === 'brush' || S.tool === 'eraser';
// mirrored point for the 2nd brush engine
function aidSym(p) {
  const c = aidAx(), ux = Math.sin(c.a), uy = Math.cos(c.a), vx = p.x - c.x, vy = p.y - c.y;
  if (S.sym === 3) return { ...p, x: c.x - vx, y: c.y - vy };
  const [dx, dy] = S.sym === 2 ? [uy, -ux] : [ux, uy], d = vx * dx + vy * dy;
  return { ...p, x: c.x + 2 * d * dx - vx, y: c.y + 2 * d * dy - vy };
}
const aidPerspOn = erase => !!S.aidPersp && !erase && !S.shapeMode && S.layer !== 'vec';
// stroke start: stick to a guide near the pen / set up the perspective line
function aidBegin(st, p) {
  st.aid = {};
  if (!st.shape || st.aidPersp) {
    const tol = aidTol(); let g = null, bd = tol;
    for (const q of S.aidGuides || []) { const d = Math.abs(q.k === 'h' ? p.y - q.v : p.x - q.v); if (d < bd) { bd = d; g = q; } }
    if (g) st.aid.g = g;
  }
  return aidPt(st, p);
}
function aidPt(st, p) {
  const A = st && st.aid; if (!A) return p;
  if (A.g) return A.g.k === 'h' ? { ...p, y: A.g.v } : { ...p, x: A.g.v };
  if (st.aidPersp && st.raw && st.raw.length) {
    const a = st.raw[0], mx = p.x - a.x, my = p.y - a.y, m = Math.hypot(mx, my);
    if (!A.d) {
      if (m < 12 * DPR / vs) return { ...p, x: a.x, y: a.y };
      const vp = aidVp(), tx = vp.x - a.x, ty = vp.y - a.y, tl = Math.hypot(tx, ty) || 1;
      const dirs = [[tx / tl, ty / tl], [1, 0], [0, 1]];
      A.d = dirs.reduce((b, d) => Math.abs(d[0] * mx + d[1] * my) > Math.abs(b[0] * mx + b[1] * my) ? d : b);
    }
    const t = mx * A.d[0] + my * A.d[1];
    return { ...p, x: a.x + A.d[0] * t, y: a.y + A.d[1] * t };
  }
  return p;
}
/* --- overlay --- */
function aidDraw(c, px) {
  const on = aidDrawTool() || AID.edit; if (!on) return;
  c.save();
  const n = AID_GRID[S.aidGrid | 0];
  if (n) {
    const s = W / n; c.lineWidth = px; c.strokeStyle = 'rgba(120,140,170,.35)'; c.beginPath();
    for (let x = s; x < W - 0.5; x += s) { c.moveTo(x, 0); c.lineTo(x, H); }
    for (let y = s; y < H - 0.5; y += s) { c.moveTo(0, y); c.lineTo(W, y); }
    c.stroke();
  }
  if (S.aidPersp) {
    const vp = aidVp(); c.strokeStyle = 'rgba(255,140,60,.35)'; c.lineWidth = px; c.beginPath();
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, R = Math.hypot(W, H); c.moveTo(vp.x, vp.y); c.lineTo(vp.x + Math.cos(a) * R, vp.y + Math.sin(a) * R); }
    c.stroke(); aidDot(c, vp, '#ff8c3c', px);
  }
  if (S.aidGuides && S.aidGuides.length) {
    c.strokeStyle = 'rgba(0,200,255,.9)'; c.lineWidth = 1.5 * px; c.beginPath();
    for (const g of S.aidGuides) { if (g.k === 'h') { c.moveTo(-W, g.v); c.lineTo(2 * W, g.v); } else { c.moveTo(g.v, -H); c.lineTo(g.v, 2 * H); } }
    c.stroke();
  }
  if (S.sym) {
    const a = aidAx(), ux = Math.sin(a.a), uy = Math.cos(a.a), R = Math.hypot(W, H);
    c.setLineDash([10 * px, 8 * px]); c.lineWidth = 1.5 * px; c.strokeStyle = 'rgba(125,107,255,.85)'; c.beginPath();
    if (S.sym !== 2) { c.moveTo(a.x - ux * R, a.y - uy * R); c.lineTo(a.x + ux * R, a.y + uy * R); }
    if (S.sym !== 1) { c.moveTo(a.x - uy * R, a.y + ux * R); c.lineTo(a.x + uy * R, a.y - ux * R); }
    c.stroke(); c.setLineDash([]);
    if (AID.edit) { aidDot(c, a, '#7d6bff', px); const k = aidKnob(); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(k.x, k.y); c.stroke(); aidDot(c, k, '#7d6bff', px, '⟳'); }
  }
  c.restore();
}
function aidDot(c, p, col, px, t) {
  c.beginPath(); c.arc(p.x, p.y, 11 * px, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 2 * px; c.strokeStyle = '#fff'; c.stroke();
  if (t) { c.fillStyle = '#fff'; c.font = `bold ${14 * px}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, p.x, p.y); }
}
function aidKnob() { const a = aidAx(), L = Math.min(W, H) * 0.3; return { x: a.x - Math.sin(a.a) * L, y: a.y - Math.cos(a.a) * L }; }
/* --- ✋ moving the helpers --- */
function aidStart(p, base) {
  if (!AID.edit || !aidDrawTool()) return false;
  const tol = aidTol() * 1.6, d = q => Math.hypot(q.x - p.x, q.y - p.y);
  let k = null;
  if (S.sym && d(aidKnob()) < tol) k = { w: 'rot' };
  else if (S.sym && d(aidAx()) < tol) k = { w: 'ax', o: { ...aidAx() }, p0: p };
  else if (S.aidPersp && d(aidVp()) < tol) k = { w: 'vp' };
  else {
    const gi = (S.aidGuides || []).findIndex(g => Math.abs(g.k === 'h' ? p.y - g.v : p.x - g.v) < tol);
    if (gi >= 0) k = { w: 'g', i: gi };
    else {
      const ex = Math.min(p.x, W - p.x), ey = Math.min(p.y, H - p.y), et = tol * 1.5;
      if (Math.min(ex, ey) < et || p.x < 0 || p.y < 0 || p.x > W || p.y > H) {
        const g = ex < ey ? { k: 'v', v: p.x } : { k: 'h', v: p.y };
        S.aidGuides = [...(S.aidGuides || []), g]; k = { w: 'g', i: S.aidGuides.length - 1 };
      }
    }
  }
  if (k) { AID.act = k; action = { ...base, kind: 'aid' }; requestRender(); }
  return true;   // while ✋ is on, the pen never draws
}
function aidMove(p) {
  const k = AID.act; if (!k) return;
  if (k.w === 'rot') { const a = aidAx(); let r = Math.atan2(-(p.x - a.x), -(p.y - a.y)); const st = Math.PI / 12, q = Math.round(r / st) * st; if (Math.abs(r - q) < 0.05) r = q; S.aidAx = { ...a, a: r }; }
  else if (k.w === 'ax') S.aidAx = { ...k.o, x: k.o.x + p.x - k.p0.x, y: k.o.y + p.y - k.p0.y };
  else if (k.w === 'vp') S.aidVp = { x: p.x, y: p.y };
  else if (k.w === 'g') { const g = S.aidGuides[k.i]; if (g) { S.aidGuides = S.aidGuides.slice(); S.aidGuides[k.i] = { ...g, v: g.k === 'h' ? p.y : p.x }; } }
  requestRender();
}
function aidEnd() {
  const k = AID.act; AID.act = null; action = null;
  if (k && k.w === 'g') { const g = S.aidGuides[k.i]; if (g && (g.v < 0 || g.v > (g.k === 'h' ? H : W))) { S.aidGuides = S.aidGuides.filter((_, j) => j !== k.i); toast('Đã bỏ 1 thước'); } }
  saveSettings(); requestRender(); aidPopSync();
}
/* --- popover --- */
function aidOnAny() { return !!(S.sym || S.aidGrid || (S.aidGuides && S.aidGuides.length) || S.aidPersp); }
function aidPop() {
  const btn = $('#moreBtn');
  const chip = (a, v, t) => `<button class="chip small" data-aid="${a}" data-v="${v}">${t}</button>`;
  const d = openPop(btn, `<div class="more-h">📏 Trợ giúp vẽ <span class="aidNote">(chỉ hiện khi vẽ, không vào video)</span></div>
    <div class="aidRow"><b>⇋ Đối xứng</b>${chip('sym', 0, 'Tắt')}${chip('sym', 1, 'Trái–phải')}${chip('sym', 2, 'Trên–dưới')}${chip('sym', 3, '4 góc')}${chip('axr', 0, '↺ Trục về giữa')}</div>
    <div class="aidRow"><b>▦ Lưới</b>${chip('grid', 0, 'Tắt')}${chip('grid', 1, 'Nhỏ')}${chip('grid', 2, 'Vừa')}${chip('grid', 3, 'To')}</div>
    <div class="aidRow"><b>📏 Thước</b>${chip('gd', 'h', '＋ Ngang')}${chip('gd', 'v', '＋ Dọc')}${chip('gd', 'x', '🗑 Bỏ hết')}<span class="aidCnt"></span></div>
    <div class="aidRow"><b>🎯 Phối cảnh</b>${chip('pv', 0, 'Tắt')}${chip('pv', 1, '1 điểm tụ')}</div>
    <div class="aidRow">${chip('edit', 0, '✋ Dời trục / thước / điểm tụ')}<span class="aidNote">Bật rồi kéo trên khung. Kéo từ mép khung ra = thước mới, kéo thước ra ngoài = bỏ.</span></div>`, 'aidPop');
  d.addEventListener('click', e => {
    const b = e.target.closest('[data-aid]'); if (!b) return;
    const a = b.dataset.aid, v = b.dataset.v;
    if (a === 'sym') { S.sym = +v; syncShapeBtns(); }
    else if (a === 'axr') S.aidAx = null;
    else if (a === 'grid') S.aidGrid = +v;
    else if (a === 'gd') { if (v === 'x') S.aidGuides = []; else S.aidGuides = [...(S.aidGuides || []), v === 'h' ? { k: 'h', v: Math.round(H / 2) } : { k: 'v', v: Math.round(W / 2) }]; if (v !== 'x') toast('Thước ở giữa khung — bật ✋ rồi kéo để dời. Nét bắt đầu sát thước sẽ chạy thẳng theo thước.', 3200); }
    else if (a === 'pv') { S.aidPersp = !!+v; if (S.aidPersp) toast('Kéo bút: nét thẳng tự hướng về điểm tụ cam (hoặc ngang / dọc). Bật ✋ để dời điểm tụ.', 3200); }
    else if (a === 'edit') { AID.edit = !AID.edit; toast(AID.edit ? '✋ Kéo trục, thước, điểm tụ trên khung. Bấm lại để vẽ tiếp.' : 'Vẽ tiếp', 2400); }
    saveSettings(); aidSync(); requestRender();
  });
  aidPopSync();
}
function aidPopSync() {
  const d = popEl && popEl.classList.contains('aidPop') ? popEl : null; if (!d) return;
  const cur = { sym: S.sym | 0, grid: S.aidGrid | 0, pv: S.aidPersp ? 1 : 0 };
  d.querySelectorAll('[data-aid]').forEach(b => { const a = b.dataset.aid; b.classList.toggle('on', a === 'edit' ? AID.edit : a in cur && cur[a] === +b.dataset.v); });
  const n = (S.aidGuides || []).length; d.querySelector('.aidCnt').textContent = n ? n + ' thước' : '';
}
function aidSync() { const b = $('#aidBtn'); if (b) b.classList.toggle('on', aidOnAny() || AID.edit); aidPopSync(); }
$('#aidBtn').addEventListener('click', () => setTimeout(aidPop, 0));
setTimeout(aidSync, 0);   // after loadSettings()
