/* ========= IK & aiming ========= */
function ppTipOf(p) {
  if (p.tip) return p.tip;
  // farthest solid pixel from the pivot (rest space)
  const a = ppAlphaH(p), w = p.c.width; let best = { x: p.px, y: p.py }, bd = -1;
  for (let y = 0; y < p.c.height; y += 2) for (let x = 0; x < w; x += 2) if (a[y * w + x] > 100) { const X = p.ox + x, Y = p.oy + y, d = Math.hypot(X - p.px, Y - p.py); if (d > bd) { bd = d; best = { x: X, y: Y }; } }
  p.tip = best; return best;
}
const LOWER = { foreL: 'armL', foreR: 'armR', shinL: 'legL', shinR: 'legR' };
function ppIKDrag(part, target, f, flip) {
  // Pointer coordinates can become non-finite after a cancelled gesture or a stale canvas transform.
  // Never let one bad sample poison the frame pose with NaN rotations.
  if (!part || !target || !f || !S.pp || !Array.isArray(S.pp.parts) ||
      !Number.isFinite(Number(target.x)) || !Number.isFinite(Number(target.y)) ||
      !Number.isFinite(Number(part.px)) || !Number.isFinite(Number(part.py))) return false;
  const M = ppMats(ppPoseFor(f)), qOf = p => ppQ(f, p.id), wrap = wrapRad;
  if (!M || !M[part.id]) return false;
  const up = part.parent && ppPart(part.parent);
  if (LOWER[part.role] && up && up.role === LOWER[part.role]) {
    const S0 = mApply(M[up.id], up.px, up.py), E0 = mApply(M[part.id], part.px, part.py), tip = ppTipOf(part), H0 = mApply(M[part.id], tip.x, tip.y);
    const L1 = Math.hypot(E0.x - S0.x, E0.y - S0.y), L2 = Math.hypot(H0.x - E0.x, H0.y - E0.y); if (L1 < 2 || L2 < 2) return;
    const d = clamp(Math.hypot(target.x - S0.x, target.y - S0.y), Math.abs(L1 - L2) + 0.5, L1 + L2 - 0.5);
    { const far = Math.hypot(target.x - S0.x, target.y - S0.y) - (L1 + L2); if (action && far > 0.08 * (L1 + L2) && !action.farTold) { action.farTold = 1; toast(`Ngoài tầm ${/^fore/.test(part.role) ? 'tay' : 'chân'}: thiếu ${Math.round(far)} px. Dời cả người tới gần hơn (⬚ Cả nhóm) hoặc nghiêng thân`, 2600); } }   // 📐 F2: tell, do not stretch
    const base = Math.atan2(target.y - S0.y, target.x - S0.x), A = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const cross = (E0.x - S0.x) * (H0.y - E0.y) - (E0.y - S0.y) * (H0.x - E0.x), sgn = (cross >= 0 ? 1 : -1) * (flip ? -1 : 1);
    const th1 = base - sgn * A, E1 = { x: S0.x + L1 * Math.cos(th1), y: S0.y + L1 * Math.sin(th1) }, th2 = Math.atan2(target.y - E1.y, target.x - E1.x);
    const d1 = wrap(th1 - Math.atan2(E0.y - S0.y, E0.x - S0.x)), d2 = wrap(th2 - (Math.atan2(H0.y - E0.y, H0.x - E0.x) + d1));
    const su = ppTurnSg(up, M, qOf(up)), sl = ppTurnSg(part, M, qOf(part));   // nhân vật lật gương: xoay ngược
    qOf(up).r = (qOf(up).r || 0) + su * d1 / DEG; qOf(part).r = (qOf(part).r || 0) + sl * (d2 + (qOf(part).ws ? d1 : 0)) / DEG;   // 🚶 a `ws` piece does not inherit the upper piece's turn
  } else {
    const P0 = mApply(M[part.id], part.px, part.py), tip = ppTipOf(part), H0 = mApply(M[part.id], tip.x, tip.y);
    const dd = wrap(Math.atan2(target.y - P0.y, target.x - P0.x) - Math.atan2(H0.y - P0.y, H0.x - P0.x));
    qOf(part).r = (qOf(part).r || 0) + dd / DEG * ppTurnSg(part, M, qOf(part));
  }
  jlFixIK(part, target, f);   // 📐 stop at the joint's limits (joint-limits.js)
  return true;
}

// ⇄ Đổi hướng gập: the elbow / knee of the selected arm or leg bends to the other side, the hand / foot stays where it is
// (IK keeps the side the limb already bends to, so later drags keep the new side). A straight limb gets a small bend first.
function ppBendFlip() {
  const f = curFrame(), sel = ppPart(ppSel);
  let lo = sel && LOWER[sel.role] ? sel : sel && S.pp.parts.find(p => p.parent === sel.id && LOWER[p.role] === sel.role);
  const up = lo && lo.parent && ppPart(lo.parent);
  if (!lo || !up || up.role !== LOWER[lo.role]) { toast('Chạm chọn 1 cánh tay hoặc 1 chân (🦴 Tạo dáng hoặc chạm 2 lần vào mảnh) rồi bấm ⇄ Đổi hướng gập', 3500); return; }
  const before = ppState(f), M = ppMats(ppPoseFor(f)), tip = ppTipOf(lo), H = mApply(M[lo.id], tip.x, tip.y);
  const S0 = mApply(M[up.id], up.px, up.py), E0 = mApply(M[lo.id], lo.px, lo.py);
  const cross = (E0.x - S0.x) * (H.y - E0.y) - (E0.y - S0.y) * (H.x - E0.x), L = Math.hypot(H.x - S0.x, H.y - S0.y);
  const T = Math.abs(cross) < 0.02 * L * L ? { x: S0.x + (H.x - S0.x) * 0.92, y: S0.y + (H.y - S0.y) * 0.92 } : H;   // straight: bend a little so there is a side to flip to
  ppIKDrag(lo, T, f, true);
  ppMarkKey(f, up.id); ppMarkKey(f, lo.id); pushEntry(ppEntry(f, before, ppState(f))); markEdited(f); ppRetween(); ppSyncBar(); updateFrameUI(); requestRender();
  toast('⇄ Đã đổi hướng gập ' + (/^(leg|shin)/.test(lo.role) ? 'gối' : 'khuỷu tay'));
}
$('#ppBendFlip').addEventListener('click', ppBendFlip);
