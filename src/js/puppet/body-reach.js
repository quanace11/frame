/* ===== 🧍 Cả thân với theo (Frame VL F3: IK toàn thân) =====
   Dragging a hand with IK (🦴 Tạo dáng / Kéo để IK) farther than the arm reaches:
   1. the arm straightens (2-bone IK, as before);
   2. the body leans from its waist / hips towards the target (the Thân piece, or the root when Thân is the root), at most WB_LEAN°
      from where it was when the drag began, inside Thân's own 📐 limit;
   3. still short: the hips shift sideways towards it, at most WB_SHIFT × the character's height. Feet that have 📌 on stay where
      they were (jlPinHold bends the legs; wbSit lowers the body when a hip got too far from its foot), so "khoá chân trụ" = 📌;
   4. still short: the "Ngoài tầm" note of ppIKDrag. Bones never get longer.
   Every move starts again from the pose at the start of the drag, so bringing the hand back un-leans the body. Only user drags
   (the ppik action); scripts that call ppIKDrag are unchanged. Toggle #wbBtn (localStorage fs-wbik, on by default). ===== */
const WB_LEAN = 35, WB_SHIFT = 0.18;
const WB = { on: (() => { try { return localStorage.getItem('fs-wbik') !== '0'; } catch (e) { softFail('body-reach:13', e); return true; } })() };
function wbSync() { const b = $('#wbBtn'); if (b) b.classList.toggle('on', !!WB.on); }
function wbToggle() { WB.on = !WB.on; try { localStorage.setItem('fs-wbik', WB.on ? '1' : '0'); } catch (e) { softFail('body-reach:15', e); } wbSync(); toast(WB.on ? '🧍 Kéo tay quá tầm: thân nghiêng, hông dịch theo' : '🧍 Tắt: chỉ tay duỗi ra', 2000); }
// the arm chain of a forearm drag → {up, lean, root, rid} or null
function wbChain(part) {
  if (!part || !/^fore/.test(part.role)) return null;
  const up = part.parent && ppPart(part.parent); if (!up || up.role !== LOWER[part.role]) return null;
  const rid = ppCharOf(part), root = rid && ppPart(rid); if (!root) return null;
  const torso = lyrParts(rid).find(p => p.role === 'torso'), lean = torso && (torso.id === rid || ppCharOf(torso) === rid) ? torso : root;
  return { up, lean, root, rid };
}
// a = the drag (holds the pose of the lean piece + root from its start), part = forearm, T = target
function wbReach(a, part, T, f) {
  if (!WB.on || !a) return 0;
  const ch = wbChain(part); if (!ch) return 0;
  const ql = ppQ(f, ch.lean.id), qr = ppQ(f, ch.root.id);
  // the legs hang on the piece that leans (Thân is the root): they turn back by the same angle, so only the upper body leans
  const legs = lyrParts(ch.rid).filter(p => /^leg[LR]$/.test(p.role) && p.parent === ch.lean.id);
  if (!a.wb) a.wb = { r: ql.r || 0, dx: qr.dx || 0, dy: qr.dy || 0, legs: legs.map(p => ppQ(f, p.id).r || 0), h: (() => { const b = ppBoxOf(f, ch.rid); return b ? b.y1 - b.y0 : H * 0.6; })() };
  ql.r = a.wb.r; qr.dx = a.wb.dx; qr.dy = a.wb.dy; legs.forEach((p, k) => { ppQ(f, p.id).r = a.wb.legs[k]; });   // start again from the pose at the start of the drag
  const M = ppMats(ppPoseFor(f)), up = ch.up, Sh = mApply(M[up.id], up.px, up.py), E = mApply(M[part.id], part.px, part.py), tp = ppTipOf(part), Hd = mApply(M[part.id], tp.x, tp.y);
  const R = (Math.hypot(E.x - Sh.x, E.y - Sh.y) + Math.hypot(Hd.x - E.x, Hd.y - E.y)) * 0.985;
  let short = Math.hypot(T.x - Sh.x, T.y - Sh.y) - R; if (short <= 0) return 0;
  // 2. lean: turn the shoulder round the lean piece's joint P towards the target
  const P = mApply(M[ch.lean.id], ch.lean.px, ch.lean.py), par = ch.lean.parent && M[ch.lean.parent], sg = par && par[0] * par[3] - par[1] * par[2] < 0 ? -1 : 1;
  const rS = Math.hypot(Sh.x - P.x, Sh.y - P.y), a0 = Math.atan2(Sh.y - P.y, Sh.x - P.x), aT = Math.atan2(T.y - P.y, T.x - P.x), dT = Math.hypot(T.x - P.x, T.y - P.y);
  // smallest turn that brings the shoulder within R of the target (law of cosines), else straight at it
  let need = wrapRad(aT - a0);
  if (rS > 1 && dT > 1) { const c = (rS * rS + dT * dT - R * R) / (2 * rS * dT); if (c <= 1) need = Math.sign(need) * Math.max(0, Math.abs(need) - Math.acos(clamp(c, -1, 1))); }
  let dl = clamp(need / DEG, -WB_LEAN, WB_LEAN), rr = a.wb.r + dl * sg;
  if (jlHas(ch.lean)) { rr = jlClampR(ch.lean, rr); dl = (rr - a.wb.r) * sg; }
  ql.r = rr; legs.forEach((p, k) => { ppQ(f, p.id).r = a.wb.legs[k] - (rr - a.wb.r); });
  const S2 = { x: P.x + rS * Math.cos(a0 + dl * DEG), y: P.y + rS * Math.sin(a0 + dl * DEG) };
  short = Math.hypot(T.x - S2.x, T.y - S2.y) - R; if (short <= 0) { wbSit(a, ch, f, qr); return 1; }
  // 3. hips shift sideways: |T − (S2 + (s, 0))| = R, the smallest s towards the target
  const dx = T.x - S2.x, dy = T.y - S2.y; let s = Math.abs(dy) < R ? dx - Math.sign(dx) * Math.sqrt(R * R - dy * dy) : dx;
  s = clamp(s, -WB_SHIFT * a.wb.h, WB_SHIFT * a.wb.h); qr.dx = a.wb.dx + s;
  wbSit(a, ch, f, qr);
  return 2;
}
// 📌 feet that must stay: a hip that went farther from its foot than the leg reaches sinks the body (knees bend)
function wbSit(a, ch, f, qr) {
  const pins = (a.pins || []).filter(o => /^shin/.test(o.p.role) && ppCharOf(o.p) === ch.rid); if (!pins.length) return;
  for (let k = 0; k < 2; k++) {
    const M = ppMats(ppPoseFor(f)); let need = 0;
    for (const o of pins) {
      const lo = o.p, up = lo.parent && ppPart(lo.parent); if (!up) continue;
      const Hp = mApply(M[up.id], up.px, up.py), Kn = mApply(M[lo.id], lo.px, lo.py), t = ppTipOf(lo), Ft = mApply(M[lo.id], t.x, t.y);
      const L = (Math.hypot(Kn.x - Hp.x, Kn.y - Hp.y) + Math.hypot(Ft.x - Kn.x, Ft.y - Kn.y)) * 0.995, dx = o.t.x - Hp.x, dy = o.t.y - Hp.y;
      if (Math.hypot(dx, dy) > L && Math.abs(dx) < L) need = Math.max(need, dy - Math.sqrt(L * L - dx * dx));   // sink so the foot is just in reach
    }
    if (need <= 0.01) return; qr.dy = (qr.dy || 0) + need;
  }
}
$('#wbBtn').addEventListener('click', wbToggle); wbSync();
