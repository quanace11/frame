/* ===== 🧊 Tay chân ra trước / ra sau (góc Chính diện + Nghiêng 90°) =====
   A cut-out character is flat, so an arm pointing at the camera used to look like an arm pointing down, only shorter.
   Here every piece may carry a depth angle in its pose: `q.pz` degrees (+ = towards the camera, − = away, ±LD_MAX).
   The piece is then shortened along its own bone (cos) and, with perspective, drawn bigger when it comes closer:
   k = D / (D − z), z = depth of the middle of the piece, D = camera distance = character height × LD_PERSP level.
   Depth adds up along the chain (a hand on a forward arm is closer too, so it grows), every joint stays attached.
   Applied once at the end of ppMats (`ldApply`), so drawing, touching, ⬚ khung, IK, 🎯, export all see the same thing.
   Pose field → keyframes, tween (ppLerpPose / ppPoseAt), undo, copy, save and ZIP carry it with the pose.
   Layer setting `p.v3 = {k: front|side, d: 1..3}` (root, through ppPartMeta, a new object each change → undo):
     🧍 Chính diện: 🧊 Ra trước drag = the hand pulled in towards the shoulder means the arm comes towards the camera
                    (straight arm, grows), ↩ Ra sau = away (shrinks).
     🚶 Nghiêng 90°: forward is inside the picture, so the 🧊 drag bends the elbow / knee in the picture (no growing);
                    the depth row still turns a limb out towards the camera.
   No v3: 🔄 Góc nhìn sideL/sideR = side, otherwise front. `tests/test_tay_ra_truoc.py`. --- */
const LD_MAX = 80;
const LD_PERSP = [[1, 'Nhẹ', 1.6], [2, 'Vừa', 1], [3, 'Mạnh', 0.6]];   // camera distance ÷ character height (cartoon arms are short: a near camera)
const LD_VIEWS = [['front', '🧍 Chính diện'], ['side', '🚶 Nghiêng 90°']];
let ldBack = false;   // 🧊 drag goes away from the camera (only in this session)
function ldOn(pose) { if (!pose) return false; for (const id in pose) { const q = pose[id]; if (q && (q.pz || q.lf)) return true; } return false; }
function ldView(root) { if (root && root.v3 && root.v3.k) return root.v3.k; return root && root.vw && /^side/.test(root.vw.k || '') ? 'side' : 'front'; }
// end of ppMats: depth of every piece → shorten along its bone + perspective size, each joint follows its parent's change
function ldApply(M, pose) {
  if (!ldOn(pose)) return;
  const parts = S.pp.parts, by = {}; for (const p of parts) by[p.id] = p;
  const rootOf = p => { let g = p, n = 0; while (g.parent && by[g.parent] && n++ < 30) g = by[g.parent]; return g; };
  const Hm = {}, Dm = {}, info = { z: {}, end: {}, lf: {} }, limb = {}, camD = rt => {
    if (Dm[rt.id] == null) {
      let y0 = Infinity, y1 = -Infinity; for (const p of parts) if (p.c && rootOf(p) === rt) { y0 = Math.min(y0, p.oy); y1 = Math.max(y1, p.oy + p.c.height); }
      const m = M[rt.id], s = m ? Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1 : 1, lv = LD_PERSP.find(x => x[0] === ((rt.v3 && rt.v3.d) || 2)) || LD_PERSP[1];
      Hm[rt.id] = Math.max(40, (y1 > y0 ? y1 - y0 : 200) * s); Dm[rt.id] = Hm[rt.id] * lv[2];
    }
    return Dm[rt.id];
  };
  const A = {}, Z = {}, seen = {};
  const go = (p, g) => {
    if (seen[p.id]) return; seen[p.id] = 1;
    const par = p.parent && by[p.parent]; if (par && g < 30) go(par, g + 1);
    const M0 = M[p.id]; if (!M0) return;
    const q = (pose && pose[p.id]) || {}, ph = clamp(+q.pz || 0, -LD_MAX, LD_MAX) * DEG, piv = mApply(M0, p.px, p.py);
    let z = 0, pv = piv;
    if (par && Z[par.id]) { const zp = Z[par.id]; z = zp.z + ((piv.x - zp.x) * zp.ux + (piv.y - zp.y) * zp.uy) * zp.s; pv = mApply(A[par.id], piv.x, piv.y); }
    if (!ph && !Z[par && par.id]) return;
    let ux = 1, uy = 0;
    if (ph && (p.tip || p.c)) { const t = ppTipOf(p), e = mApply(M0, t.x, t.y), l = Math.hypot(e.x - piv.x, e.y - piv.y); if (l > 0.5) { ux = (e.x - piv.x) / l; uy = (e.y - piv.y) / l; } }
    let L = 0; if (ph && (p.tip || p.c)) { const t = ppTipOf(p), e = mApply(M0, t.x, t.y); L = Math.hypot(e.x - piv.x, e.y - piv.y); }
    const s = Math.sin(ph), D = camD(rootOf(p)), k = D / Math.max(0.35 * D, D - z - 0.5 * L * s), a = Math.cos(ph) * k, b = k;
    const Ms = [a * ux * ux + b * uy * uy, (a - b) * ux * uy, (a - b) * ux * uy, a * uy * uy + b * ux * ux, 0, 0];
    const Ap = mMul(mT(pv.x, pv.y), mMul(Ms, mT(-piv.x, -piv.y)));
    M[p.id] = mMul(Ap, M0); A[p.id] = Ap; Z[p.id] = { z, x: piv.x, y: piv.y, ux, uy, s: s * (L ? 1 : 0) };
    const rt = rootOf(p), zm = z + 0.5 * L * s; // depth counts from where the limb leaves the body: a leaning trunk (and the hair, belt… on it) keeps its own order
    const from = par && limb[par.id] !== undefined ? limb[par.id] : ph && par && !/^(torso|head)$/.test(p.role || '') ? z : undefined;
    if (from !== undefined) { limb[p.id] = from; const v = (zm - from) / Hm[rt.id]; info.z[p.id] = q.nb ? Math.max(0, v) : v; }   // q.nb: tay ở vai gần máy, vòng qua trước ngực vẫn vẽ trước thân (fight-ground-rig.js)
    // the hand / foot at the end of a limb pointing at the camera is not squashed flat: the last part of the piece keeps
    // its shape (only the perspective size), drawn from where the shortened limb ends (ldDrawEnd)
    if (ph && L > 4 && p.c && LOWER[p.role] && !parts.some(c => c.parent === p.id && c.c)) {
      const g = ppGeom(p), hand = clamp(1.1 * g.wid, 0.15 * g.L, 0.5 * g.L), cr = { x: p.px + g.ux * (g.L - hand), y: p.py + g.uy * (g.L - hand) };
      const c0 = mApply(M0, cr.x, cr.y), c1 = mApply(M[p.id], cr.x, cr.y), kh = D / Math.max(0.35 * D, D - z - (L - 0.5 * hand * L / g.L) * s);   // the hand's own (nearer) size
      info.end[p.id] = { x: c1.x, y: c1.y, ux, uy, M: mMul(mMul(mT(c1.x, c1.y), mMul([kh, 0, 0, kh, 0, 0], mT(-c0.x, -c0.y))), M0) };
    }
  };
  for (const p of parts) { go(p, 0); const lf = pose[p.id] && pose[p.id].lf; if (lf) info.lf[p.id] = lf; }   // q.lf: 1 = chân gần máy, −1 = chân xa (fight-ground-rig.js)
  LD_INFO.set(M, info);
}
const LD_INFO = new WeakMap();
// 🎥 z-depth.js changes the matrices after ppMats: the hand matrix goes along
function ldPre(M, pid, Zm) {
  const info = LD_INFO.get(M), e = info && info.end[pid]; if (!e) return;
  const c = mApply(Zm, e.x, e.y), ux = Zm[0] * e.ux + Zm[2] * e.uy, uy = Zm[1] * e.ux + Zm[3] * e.uy, l = Math.hypot(ux, uy) || 1;
  info.end[pid] = { x: c.x, y: c.y, ux: ux / l, uy: uy / l, M: mMul(Zm, e.M) };
}
// drawPuppet: the shortened limb up to the wrist / ankle, then the hand / foot in its own shape
function ldDrawEnd(cx, e, im, plain) {
  const R = 1e5, half = sg => { cx.beginPath(); const vx = -e.uy, vy = e.ux; cx.moveTo(e.x + vx * R, e.y + vy * R); cx.lineTo(e.x + vx * R + sg * e.ux * R, e.y + vy * R + sg * e.uy * R); cx.lineTo(e.x - vx * R + sg * e.ux * R, e.y - vy * R + sg * e.uy * R); cx.lineTo(e.x - vx * R, e.y - vy * R); cx.closePath(); cx.clip(); };
  cx.save(); half(-1); plain(cx); cx.restore();
  cx.save(); half(1); cx.transform(...e.M); cx.drawImage(im.c, im.x, im.y); cx.restore();
}
// drawPuppet: a limb that comes well towards the camera is drawn in front of its own body, one going back behind it
function ldOrder(order, M) {
  const info = LD_INFO.get(M); if (!info) return order;
  const zs = info.z, lf = info.lf, legs = Object.keys(lf).length > 0, over = p => (/^leg/.test(p.role || '') ? 0.08 : 0.05); if (!legs && !Object.keys(zs).some(id => Math.abs(zs[id]) > 0.05)) return order;   // a thigh stays under the shirt until it is well raised
  const rootOf = p => ppCharOf(p) || p.id, lo = {}, hi = {};
  for (const p of order) { const r = rootOf(p); lo[r] = Math.min(lo[r] == null ? Infinity : lo[r], p.z); hi[r] = Math.max(hi[r] == null ? -Infinity : hi[r], p.z); }
  const key = p => { const v = lf[p.id] ? Math.max(0, zs[p.id] || 0) : zs[p.id] || 0, r = rootOf(p); return v > over(p) ? hi[r] + 0.5 + p.z * 1e-3 : v < -over(p) ? lo[r] - 0.5 + p.z * 1e-3 : p.z; };
  const out = order.map(p => [key(p), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return legs ? ldLegOrder(out, lf, rootOf) : out;
}
// 🥋 hai chân của một người: cả chân xa máy luôn nằm dưới cả chân gần máy, dù gối và ống chân nghiêng vào hay ra
function ldLegOrder(order, lf, rootOf) {
  let out = order;
  for (const r of new Set(order.filter(p => lf[p.id] < 0).map(rootOf))) {
    const first = out.findIndex(p => lf[p.id] > 0 && rootOf(p) === r); if (first < 0) continue;
    const up = out.filter((p, i) => i > first && lf[p.id] < 0 && rootOf(p) === r); if (!up.length) continue;
    const near = out[first], rest = out.filter(p => !up.includes(p)); rest.splice(rest.indexOf(near), 0, ...up); out = rest;
  }
  return out;
}
// 🧊 Ra trước drag: the hand / foot (or a single piece) points at the finger; in the front view the part of the limb's
// length missing on screen becomes depth (towards the camera, or away with ↩ Ra sau)
function ldDrag(part, T, f) {
  const rt = ppPart(ppCharOf(part) || part.id);
  if (ldView(rt) === 'side') { ppIKDrag(part, T, f); return; }   // side view: forward is in the picture, the elbow bends there
  const up = LOWER[part.role] && part.parent && ppPart(part.parent), two = !!up && up.role === LOWER[part.role], chain = two ? [up, part] : [part];
  const base = { ...(ppPoseFor(f) || {}) };
  for (const c of chain) if (base[c.id]) { base[c.id] = { ...base[c.id] }; delete base[c.id].pz; }
  const M = ppMats(base), first = chain[0], S0 = mApply(M[first.id], first.px, first.py), tip = ppTipOf(part), H0 = mApply(M[part.id], tip.x, tip.y);
  if (Math.hypot(T.x - S0.x, T.y - S0.y) < 2) return;
  const ang = Math.atan2(T.y - S0.y, T.x - S0.x);
  if (two) {
    const E0 = mApply(M[part.id], part.px, part.py), qu = ppQ(f, up.id), ql = ppQ(f, part.id);
    const d1 = wrapRad(ang - Math.atan2(E0.y - S0.y, E0.x - S0.x)), d2 = wrapRad(ang - (Math.atan2(H0.y - E0.y, H0.x - E0.x) + d1));
    qu.r = (qu.r || 0) + ppTurnSg(up, M, qu) * d1 / DEG; ql.r = (ql.r || 0) + ppTurnSg(part, M, ql) * (d2 + (ql.ws ? d1 : 0)) / DEG;
  } else { const q = ppQ(f, part.id); q.r = (q.r || 0) + wrapRad(ang - Math.atan2(H0.y - S0.y, H0.x - S0.x)) / DEG * ppTurnSg(part, M, q); }
  const d = Math.hypot(T.x - S0.x, T.y - S0.y), sg = ldBack ? -1 : 1;
  const setZ = v => { for (const c of chain) { const q = ppQ(f, c.id); if (v) q.pz = v; else delete q.pz; } };
  const len = () => { const Mx = ppMats(ppPoseFor(f)), s = mApply(Mx[first.id], first.px, first.py), h = mApply(Mx[part.id], tip.x, tip.y); return Math.hypot(h.x - s.x, h.y - s.y); };
  let best = 0, bd = Infinity; const tryV = v => { setZ(sg * v); const e = Math.abs(len() - d); if (e < bd - 1e-6) { bd = e; best = v; } };
  for (let v = 0; v <= LD_MAX; v += 5) tryV(v);
  const b0 = best; for (let v = Math.max(0, b0 - 4); v <= Math.min(LD_MAX, b0 + 4); v++) tryV(v);
  setZ(sg * best);
}
function ldStart(p, base, f) {
  const hit = ppHit(p, ppPoseFor(f), true);
  if (!hit) { ppSel = null; ppSyncBar(); requestRender(); return; }
  if (hit.id !== ppSel) { ppSel = hit.id; ppSyncBar(); }
  const M = ppMats(ppPoseFor(f)), wp = mApply(M[hit.id], hit.px, hit.py);
  action = { ...base, kind: hit.parent ? 'ppd3' : 'ppmove', before: ppState(f), part: hit, last: p, wp };
  ldHint(ppPart(ppCharOf(hit) || hit.id)); requestRender();
}
function ldHint(rt) {
  const k = 'fs-hint-ld-' + ldView(rt); try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch (e) { softFail('limb-depth.js:hint', e); return; }
  toast(ldView(rt) === 'side' ? '🚶 Nghiêng 90°: tay đưa ra trước nằm trong hình nên không to lên. Muốn tay chĩa về phía mình: Thuộc tính → 🧊 Ra trước / sau'
    : '🧍 Chính diện: kéo bàn tay lại gần vai = tay chĩa về phía mình, ngắn lại và to lên. ↩ Ra sau = chĩa ra xa, nhỏ đi', 5000);
}
// numbers beside every piece that comes forward / goes back (on top of the 🦴 bones)
function ldDraw(c, f, px) {
  ppDrawBones(c, f, px);
  const P = ppPoseFor(f); if (!ldOn(P)) return;
  const M = ppMats(P), sel = ppPart(ppSel), rid = sel && (ppCharOf(sel) || sel.id);
  c.save(); c.font = `bold ${13 * px}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const p of S.pp.parts) {
    const v = Math.round((P[p.id] && P[p.id].pz) || 0); if (!v || (rid && (ppCharOf(p) || p.id) !== rid) || !M[p.id]) continue;
    const t = ppTipOf(p), e = mApply(M[p.id], t.x, t.y), s = (v > 0 ? '▲ ' : '▼ ') + Math.abs(v) + '°', w = c.measureText(s).width + 10 * px;
    c.fillStyle = v > 0 ? 'rgba(255,149,0,.92)' : 'rgba(47,123,255,.92)'; c.beginPath(); c.roundRect(e.x - w / 2, e.y - 22 * px, w, 18 * px, 9 * px); c.fill();
    c.fillStyle = '#fff'; c.fillText(s, e.x, e.y - 13 * px);
  }
  c.restore();
}
function ldSync() {
  const b = $('#ldBack'); if (!b) return;
  b.hidden = ppDrag !== 'd3'; b.classList.toggle('on', ldBack); b.textContent = ldBack ? '↩ Ra sau (đang bật)' : '↩ Ra sau';
}
$('#ldBack').addEventListener('click', () => { ldBack = !ldBack; ldSync(); toast(ldBack ? '↩ Kéo bàn tay vào gần vai = tay chĩa ra xa, nhỏ đi' : '🧊 Kéo bàn tay vào gần vai = tay chĩa về phía mình, to lên', 2500); });
function ldSetView(rt, o) {
  rt.v3 = { ...(rt.v3 || {}), ...o }; S.frames.forEach(f => { f.ver++; queueThumbFor(f); }); scheduleSave(); ppSyncBar(); requestRender();
}
// Thuộc tính rows: layer = góc nhìn + phối cảnh; piece = 🧊 Ra trước / sau (degrees, ◆ keyframe like the other pose numbers)
function ldRows(s, keyOf) {
  const p = s.p, rt = ppPart(s.rid) || p;
  if (!p.parent) return [
    { k: 'v3', label: '🧊 Góc nhìn', type: 'select', opts: LD_VIEWS, get: () => ldView(rt), set: v => ldSetView(rt, { k: v }) },
    { k: 'v3d', label: '🧊 Phối cảnh', type: 'select', opts: LD_PERSP.map(x => [x[0], x[1]]), get: () => (rt.v3 && rt.v3.d) || 2, set: v => ldSetView(rt, { d: +v || 2 }) }
  ];
  return [sdPoseNum(s, p.id, 'pz', '🧊 Ra trước / sau', '°', 0.5, 0, q => q.pz || 0, (q, v) => { v = clamp(Math.round(v), -LD_MAX, LD_MAX); if (v) q.pz = v; else delete q.pz; }, keyOf(s.rid))];
}
