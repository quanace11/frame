/* ===== 🎐 Chuyển động phụ (Võ Lâm B3): tóc, tay áo, râu, vạt áo, đuôi… lắc theo =====
   A piece (not the root) with `p.fol` = 1 Ít / 2 Vừa / 3 Nhiều (saved through ppPartMeta, so 🧍 Kho, ZIP, 📮 and undo
   follow) swings behind the motion like 🌀 Lắc theo does for bones (bone-dyn.js), but for cut-out pieces: a damped spring
   on its rotation that lags when the piece it hangs on turns and swings when its joint speeds up or stops.
   Computed from FILM TIME and never stored: the last 1.2 s are replayed (dynPoseAt) at 30 steps a second.
   Only while ▶ Phát mượt / exporting (dynAt is set by ppLiveOver), so the frame being edited keeps the exact pose. */
const FOL_LV = [[1, 'Ít', 0.35], [2, 'Vừa', 0.65], [3, 'Nhiều', 1]];
let folMemo = null;   // {key, off} the last result (export / a still preview draws the same instant several times)
const folK = p => { const v = p && p.fol && FOL_LV.find(x => x[0] === p.fol); return v ? v[2] : 0; };
const folParts = () => (S.pp ? S.pp.parts.filter(p => p.parent && folK(p) > 0) : []);
const folAng = M => Math.atan2(M[1], M[0]) / DEG;
const folFlip = M => (M[0] * M[3] - M[1] * M[2] < 0 ? -1 : 1);
// {partId: degrees added to r} at frame w.i + w.tIn s
function folOffsets(w) {
  const ps = folParts();
  if (!ps.length || !w || !Number.isInteger(w.i) || w.i < 0 || !S.frames || !S.frames[w.i]) return null;
  // Playback cursors can briefly be incomplete during seek/export cancellation. Treat that as no secondary motion.
  const tIn = Number(w.tIn);
  if (!Number.isFinite(tIn)) return null;
  let T = Math.max(0, tIn);
  for (let k = 0; k < w.i; k++) {
    const dur = Number(S.frames[k] && S.frames[k].dur);
    T += Math.max(1, Number.isFinite(dur) ? dur : 1) / 1000;
  }
  if (!Number.isFinite(T)) return null;
  // Include frame revisions so editing a pose at the same film time cannot reuse stale spring offsets.
  const rev = S.frames.map(f => f && Number(f.ver) || 0).join('.');
  const key = T.toFixed(4) + '|' + rev + '|' + ps.map(p => p.id + ':' + p.fol).join(',');
  if (folMemo && folMemo.key === key) return folMemo.off;
  const dt = 1 / 30, N = 36, st = {};
  for (const p of ps) st[p.id] = { off: 0, v: 0, tg: null, tv: null, h: null, hv: null };
  for (let s = Math.min(N, Math.floor(T / dt + 1e-6)); s >= 0; s--) {
    const P0 = dynPoseAt(T - s * dt); if (!P0 || typeof P0 !== 'object') continue;
    const P = { ...P0 }; for (const p of ps) { const q = P[p.id] || {}; P[p.id] = { ...q, r: (q.r || 0) + st[p.id].off }; }
    const M = ppMats(P);
    if (!M || typeof M !== 'object') continue;
    for (const p of ps) {
      const o = st[p.id], PM = M[p.parent], MM = M[p.id]; if (!PM || !MM) continue;
      const flip = folFlip(PM), tg = flip * folAng(PM), h = mApply(MM, p.px, p.py);
      if (!Number.isFinite(tg) || !Number.isFinite(h.x) || !Number.isFinite(h.y)) continue;
      const tip = p.tip || { x: p.px, y: p.py + 40 }, e = mApply(MM, tip.x, tip.y), len = Math.max(8, Math.hypot(e.x - h.x, e.y - h.y));
      if (o.tg == null) { o.tg = tg; o.h = h; continue; }
      const tv = skDegWrap(tg - o.tg) / dt, hv = { x: (h.x - o.h.x) / dt, y: (h.y - o.h.y) / dt };
      if (!Number.isFinite(tv) || !Number.isFinite(hv.x) || !Number.isFinite(hv.y)) { o.tg = tg; o.h = h; o.tv = null; o.hv = null; continue; }
      let acc = 0;
      if (o.tv != null) {
        const ta = (tv - o.tv) / dt, ha = { x: (hv.x - o.hv.x) / dt, y: (hv.y - o.hv.y) / dt }, dir = Math.atan2(e.y - h.y, e.x - h.x);
        const perp = ha.x * -Math.sin(dir) + ha.y * Math.cos(dir);
        acc = -ta - 0.4 * flip * perp / len / DEG;
      }
      const k = folK(p), f = 4.2 - 2.8 * k, om = 2 * Math.PI * f, z = 0.18 + 0.12 * (1 - k), lim = 25 + 35 * k;
      acc += -om * om * o.off - 2 * z * om * o.v;
      if (!Number.isFinite(acc)) acc = 0;
      o.v = Number.isFinite(o.v + acc * dt) ? o.v + acc * dt : 0;
      o.off = clamp(Number.isFinite(o.off + o.v * dt) ? o.off + o.v * dt : 0, -lim, lim);
      if (Math.abs(o.off) >= lim) o.v = 0;
      o.tg = tg; o.tv = tv; o.h = h; o.hv = hv;
    }
  }
  const off = {}; let any = false;
  for (const p of ps) { const v = st[p.id].off; if (Math.abs(v) > 0.05) { off[p.id] = v; any = true; } }
  folMemo = { key, off: any ? off : null };
  return folMemo.off;
}
// drawPuppet: add the swing to the pose (only while playing smoothly / exporting)
function folPose(pose) {
  if (!dynAt || !S.pp) return pose;
  const off = folOffsets(dynAt); if (!off) return pose;
  const out = { ...(pose || {}) };
  for (const id in off) { const q = out[id] = { ...(out[id] || {}) }; q.r = (q.r || 0) + off[id]; }
  return out;
}
function folSet(p, lv) {
  p.fol = lv || null; if (!p.fol) delete p.fol;
  folMemo = null; S.frames.forEach(f => f.ver++); scheduleSave(); requestRender();
  if (lv) folHint();
}
function folHint() { try { if (localStorage.getItem('fs-hint-fol')) return; localStorage.setItem('fs-hint-fol', '1'); } catch (_) { return; } toast('🎐 Mảnh này sẽ lắc theo khi nhân vật chuyển động (▶ Phát để xem). Khung đang sửa giữ đúng dáng.', 4500); }
// Thuộc tính → Mảnh: 1 hàng
function folRows(s) {
  const p = s.p; if (!p.parent) return [];
  return [{ k: 'fol', label: '🎐 Lắc theo', type: 'select', opts: [['', '— không —'], ...FOL_LV.map(x => [x[0], x[1]])], get: () => p.fol || '',
    set: v => folSet(p, +v || null) }];
}
