/* ===== 🦶 Võ thuật có trọng lượng: đặt lên hình vẽ, ghi, đo (docs/vo-thuat-r4-r5.md) =====
   fgPlant chạy ngay trước r3Anchor (mọi đường dựng: r3Bake, r3Draft, c3Draft, c3Bake khi máy quay xoay) khi key có g:
   1. hông vẽ nằm đúng chỗ chiếu của hông 3D · 2. mỗi chân = IK 2 đoạn trên HÌNH VẼ tới khi điểm chạm đất của bàn chân vẽ trùng chỗ chiếu của
   key.g (điểm trong không gian nên máy quay xoay thì tính lại, không trượt) · 3. key.t: bàn tay / cẳng tay vẽ tới đúng điểm chạm chung.
   Không kéo dài xương: đoạn chỉ ngắn lại khi chĩa về phía / ra xa máy (q.pz). Chân không với tới thì HẠ HÔNG, không dời giày. */
const FG_CACHE = new Map();
const fgMark = r => lyrParts(r.id).map(p => [p.px, p.py, p.ox, p.oy, p.parent, p.role, p.c && p.c.width, p.c && p.c.height, p.tip && p.tip.x, p.tip && p.tip.y].join()).join(';') + JSON.stringify([r.rj || 0, r.s3 || 0, r.vw]);
function fgMemo(key, sig, make) { const q = FG_CACHE.get(key); if (q && q.sig === sig) return q.v; const v = make(); if (FG_CACHE.size > 200) FG_CACHE.clear(); FG_CACHE.set(key, { sig, v }); return v; }
const fgMap0 = (r, fl) => fgMemo('m' + r.id + (fl ? 1 : 0), fgMark(r), () => r3Map(r, fl).map);
// + hit = chỗ trúng đòn trên thân: cùng độ cao ở mọi góc hình (khớp Ngực của từng góc hay đặt cao thấp khác nhau)
const fgMapOf = (r, fl) => { const up = fgLen(vwGroup(r.id)).chestUp, map = fgMap0(r, fl); return fgMemo('h' + r.id + (fl ? 1 : 0), fgMark(r) + up, () => {
  const c = rjHas(map.joints, 'chest') && rjLocal(map.joints.chest), M = ppMats({ [r.id]: fl ? { fl: true } : {} }), a = ['hipL', 'hipR'].map(id => rjHas(map.joints, id) && rjAt(map.joints[id], M)); if (!c || !a[0] || !a[1]) return map;
  const w = mApply(M[c.p.id], c.x, c.y), v = mApply(mInv(M[c.p.id]), w.x, (a[0].y + a[1].y) / 2 - up * vwRestH(r.id)); return { ...map, hit: { p: c.p, x: v.x, y: v.y } };
}); };
// hàng điểm ảnh thấp nhất của mảnh p quanh cột x (hệ hình gốc)
const FG_ALPHA = new WeakMap();
function fgLow(p) {
  if (!p.c || !p.c.width || !p.c.height) return null; let a = FG_ALPHA.get(p.c); if (!a) { const w = p.c.width, h = p.c.height, d = p.c.getContext('2d').getImageData(0, 0, w, h).data; a = new Int32Array(w).fill(-1); for (let x = 0; x < w; x++) for (let y = h - 1; y >= 0; y--) if (d[(y * w + x) * 4 + 3] > 100) { a[x] = y; break; } FG_ALPHA.set(p.c, a); } return a;
}
// chỗ chạm đất của bàn chân s trong hình góc r: mũi bàn chân (khớp foot) kéo xuống mép dưới hình; heel, toe = 2 đầu đế (để đo)
function fgSoleOf(r, map, s) {
  const has = id => rjHas(map.joints, id) && rjLocal(map.joints[id]), F = has('foot' + s), A = has('ankle' + s), q = F || A; if (!q) return null; const p = q.p, low = fgLow(p); if (!low) return { p, x: q.x, y: q.y, heel: null, toe: null };
  const col = x => { const i = clamp(Math.round(x - p.ox), 0, low.length - 1), w = Math.max(1, Math.round(low.length * 0.08)); let y = -1; for (let j = Math.max(0, i - w); j <= Math.min(low.length - 1, i + w); j++) y = Math.max(y, low[j]); return y < 0 ? q.y : p.oy + y + 1; };
  const xs = []; for (let i = 0; i < low.length; i++) if (low[i] >= 0) xs.push(i); const x0 = p.ox + (xs[0] || 0), x1 = p.ox + (xs[xs.length - 1] || 0), in1 = clamp(q.x, x0 + (x1 - x0) * 0.12, x1 - (x1 - x0) * 0.12); return { p, x: in1, y: col(in1), l: { x: x0, y: col(x0) }, r: { x: x1, y: col(x1) } };
}
// bộ xương để TÍNH: dài đúng bằng tay chân VẼ ở góc nghiêng (góc dùng nhiều nhất khi đánh nhau), nên dáng 3D luôn vẽ ra được mà không kéo xương
function fgLen(group) {
  return fgMemo('L' + group[0].vw.g, group.map(fgMark).join('#'), () => {
    const L = r3Skel(group).len, side = group.filter(r => vwAngleOf(r.vw.k) != null && Math.abs(Math.sin(vwAngleOf(r.vw.k) * DEG)) > 0.9), use = side.length ? side : group.filter(r => vwAngleOf(r.vw.k) != null), out = { ...L }, cut = {}, off = {}, arm = {}, F0 = r3Fk(L, r3Clean({})).J; let sole = null;
    for (const r of use) { const map = fgMap0(r, false), J = rjMeasure(r, map, {}).joints, h = vwRestH(r.id), far = (a, b) => (J[a] && J[b] ? Math.hypot(J[a].x - J[b].x, J[a].y - J[b].y) / h : 0), M = ppMats({}), dir = Math.sign(Math.sin(vwAngleOf(r.vw.k) * DEG));
      // khớp vai, ngực trên hình lệch bao nhiêu so với xương 3D (ra trước, lên trên; phần chiều cao). near / far = vai gần / xa người xem: hình góc kia là hình lật nên không theo trái phải
      if (side.length && J.hipL && J.hipR) for (const n of ['shoulderL', 'shoulderR', 'chest']) if (J[n]) { const m = n === 'chest' ? n : (dir > 0) === (n === 'shoulderR') ? 'near' : 'far'; (off[m] = off[m] || []).push({ f: dir * (J[n].x - (J.hipL.x + J.hipR.x) / 2) / h - F0[n].f, u: ((J.hipL.y + J.hipR.y) / 2 - J[n].y) / h - F0[n].u }); }
      for (const s of side.length ? ['L', 'R'] : []) { const v = far('shoulder' + s, 'elbow' + s) + far('elbow' + s, 'wrist' + s), m = (dir > 0) === (s === 'R') ? 'near' : 'far'; if (far('shoulder' + s, 'elbow' + s) > 0.01 && far('elbow' + s, 'wrist' + s) > 0.01) arm[m] = { a: Math.min(arm[m] ? arm[m].a : 9, v), h: Math.min(arm[m] ? arm[m].h : 9, far('wrist' + s, 'hand' + s) || L.hand) }; }
      for (const s of ['L', 'R']) { for (const [k, a, b] of [['upperArm', 'shoulder', 'elbow'], ['foreArm', 'elbow', 'wrist'], ['hand', 'wrist', 'hand'], ['thigh', 'hip', 'knee'], ['shin', 'knee', 'ankle'], ['foot', 'ankle', 'foot']]) { const v = far(a + s, b + s); if (v > 0.01) cut[k] = Math.min(cut[k] || 9, v); }
        const q = fgSoleOf(r, map, s), an = rjHas(map.joints, 'ankle' + s) && rjAt(map.joints['ankle' + s], M); if (q && an) { const v = (mApply(M[q.p.id], q.x, q.y).y - an.y) / h; if (v > 0) sole = Math.max(sole || 0, v); } } }
    for (const k in cut) out[k] = clamp(cut[k], 0.6 * L[k], L[k]); out.sole = clamp(sole === null ? 0.04 : sole, 0.005, 0.12); if (arm.near && arm.far) out.arm = arm; out.off = {}; for (const n in off) out.off[n] = { f: clamp(off[n].reduce((v, q) => v + q.f, 0) / off[n].length, -0.1, 0.1), u: clamp(off[n].reduce((v, q) => v + q.u, 0) / off[n].length, -0.1, 0.1) }; out.chestUp = F0.chest.u + (out.off.chest ? out.off.chest.u : 0); return out;
  });
}
const FG_KLIMB = { arm: ['shoulder', 'elbow', 'wrist'], leg: ['hip', 'knee', 'ankle'] };
function fgPlant(f, group, T, key) {
  if (!fgGOk(key.g)) return null; const all = S.pp.parts, mine = lyrParts(T.id), L = fgLen(group), map = fgMapOf(T, !!((f.pp || {})[T.id] || {}).fl);
  let out; S.pp.parts = mine; try { out = fgPlant0(f, T, key, L, map); } finally { S.pp.parts = all; }   // chỉ tính ma trận của góc đang dựng: nhanh hơn nhiều lần
  if (out && fgWpOk(key.wp)) fgAimWeapon(f, group, T, key, L, map); return out;
}
// thứ tự vẽ: đạo cụ có tgh.z nằm ngay trước / ngay sau người cầm, nên người đứng gần máy che được vũ khí của người đứng xa
function fgWpOrder(order, pose) {
  if (!pose) return order; let out = order; const root = p => ppCharOf(p) || p.id;
  for (const p of order) { const h = !p.parent && pose[p.id] && !pose[p.id].tgo && pose[p.id].tgh, by = h && h.z && !h.bk && ppPart(h.id); if (!by) continue; const rid = root(by), mine = out.filter(q => root(q) === p.id), rest = out.filter(q => root(q) !== p.id), at = rest.map(q => root(q) === rid); const i = h.z < 0 ? at.indexOf(true) : at.lastIndexOf(true) + 1; if (at.includes(true)) out = [...rest.slice(0, i), ...mine, ...rest.slice(i)]; }
  return out;
}
const FG_GRIP = 0.45;   // chỗ nắm nằm bao xa từ đầu ngón tay về cổ tay
/* --- 🗡 đạo cụ đang cầm: chỗ nắm nằm ở bàn tay VẼ, thân chĩa đúng hướng 3D key.wp.dir nhìn từ góc máy này. Chỉ ngắn lại theo trục khi chĩa về phía / ra xa máy,
   không kéo dài, không đổi bề ngang. Ghi bằng q.tgh (🥢 người cầm theo frame) của đúng góc hình đang hiện --- */
const fgWpOk = w => rjObj(w) && typeof w.id === 'string' && Array.isArray(w.dir) && w.dir.length === 3 && w.dir.every(Number.isFinite) && w.len > 0;
const fgWpFore = (f, group, id) => { const h = kcHolder(f, id), p = h && !h.bk && ppPart(h.id); return p && /^fore[LR]$/.test(p.role) && group.some(r => r.id === (ppCharOf(p) || p.id)) ? p : null; };
function fgAimWeapon(f, group, T, key, L, map) {
  const p = ppPart(key.wp.id), old = p && p.c && fgWpFore(f, group, p.id), st = stgOf(f); if (!old || !st) return;   // đã buông, đeo lưng hoặc đưa người khác: thôi
  const mine = lyrParts(T.id), s = vwSideIn(map, old.id) || old.role.slice(-1), fore = mine.includes(old) ? old : mine.find(q => q.role === old.role), all = S.pp.parts; if (!fore) return; let M; S.pp.parts = mine; try { M = ppMats(vwPose(f)); } finally { S.pp.parts = all; } const hand = fgTouchPt(map, M, 'hand' + s); if (!hand || !M[fore.id]) return;
  // 2 đầu đoạn nắm → chỗ chạm trong không gian, chiếu qua máy của frame này
  const t = fgTOk(key.t) && key.t.limb === 'hand' + s && key.t.wc ? key.t : null, w = stgInv(st, key.x, key.y), P = c3Scr(st, key.x, key.y), c = t ? t.wc : 1, l = key.wp.len * key.s * c, d = key.wp.dir;
  const h3 = t ? { X: t.X + t.o[0], Z: t.Z + t.o[1], H: t.H + t.o[2] } : f3Out({ X: w.X, Z: w.Z, yaw: key.yaw, s: key.s }, r3Fk(L, key.p).J['hand' + s], key.g.hp), e3 = t || { X: h3.X + d[0] * l, Z: h3.Z + d[1] * l, H: h3.H + d[2] * l };
  const pr = v => (c3Ok(st.c) ? c3View(st, st.c, v.X, v.Z, v.H) : stgProj(st, v.X, v.Z, v.H)), a = pr(h3), b = pr(e3), wr = rjHas(map.joints, 'wrist' + s) && rjAt(map.joints['wrist' + s], M), own = hnHandOf(fore.id, vwPose(f)), pic = own && M[own.id] && hnShownPic(own, vwPose(f)), grip = pic ? hnPt(own, pic, M, pic.ps.gx, pic.ps.gy) : wr ? { x: lerp(hand.x, wr.x, FG_GRIP), y: lerp(hand.y, wr.y, FG_GRIP) } : hand;   // khớp bàn tay ở đầu ngón: nắm trong lòng bàn tay
  const x = (hand.x + (b.x - a.x) / P.s - grip.x) / c, y = (hand.y + (b.y - a.y) / P.s - grip.y) / c, far = Math.hypot(x, y); if (![x, y].every(Number.isFinite)) return;
  const sh = kcShaft(p), gx = sh.b.x - sh.g.x, gy = sh.b.y - sh.g.y, n = Math.hypot(gx, gy), k = key.wp.len * key.s / n, th = far > 1e-3 ? Math.atan2(y, x) : -Math.PI / 2, ax = Math.atan2(gy, gx), D = f3Dir((Number.isFinite(key.vy) ? key.vy : key.yaw) - c3A(f)), mir = D.X < 0 ? -1 : 1;   // quay mặt sang trái: lưỡi đao cũng lật theo
  const want = mMul(mMul(mMul(mT(grip.x, grip.y), mR(th)), mS(Math.max(0.004, far / (key.wp.len * key.s)) * k, k * mir)), mMul(mR(-ax), mT(-sh.g.x, -sh.g.y)));
  // lớp: đi cùng người cầm; nửa thân vũ khí nằm sâu hơn ngực thì vẽ sau lưng họ (nhìn từ phía sau người đang đâm), không thì vẽ trước
  const see = c3See(f, key), J = r3Fk(L, key.p).J, v = c3A(f) * DEG, z = r3Proj(J['hand' + s], see.yaw).z - r3Proj(J.chest, see.yaw).z + 0.5 * key.wp.len * (d[0] * Math.sin(v) - d[1] * Math.cos(v));
  const was = ((f.pp || {})[p.id] || {}).tgh, tgh = { id: fore.id, rel: mMul(mInv(M[fore.id]), want), z: z < -0.15 ? -1 : 1 }, q = { ...((f.pp || {})[p.id] || {}), tgh: was && was.tw ? kbTwist(p, tgh, was.tw) : tgh };   // tw = góc người dùng tự xoay quanh chuôi: giữ khi đổi góc máy
  delete q.viewTarget; f.pp[p.id] = q;
  const rid = ppCharOf(p) || p.id; if (!ppLayerKey(f, rid)) ppLayerSetKey(f, rid, true);
}
function fgPlant0(f, T, key, L, map) {
  const st = stgOf(f), rq = f.pp && f.pp[T.id]; if (!st || !stgOk(st) || !st.on || !st.on[T.id] || !rq || !fgGOk(key.g)) return null;
  const see = c3See(f, key), J = r3Fk(L, key.p).J, pr = v => r3Proj(v, see.yaw), P = c3Scr(st, key.x, key.y); if (P.near) return null;
  const rest = vwRestH(T.id), k = key.s / Math.max(1, rest), parts = lyrParts(T.id), segs = r3Segs(T, map), at0 = id => { const b = rjHas(map.joints, id) && map.joints[id]; return b && rjLocal(b) ? b : null; },
    // vai, khuỷu, hông, gối: lấy đúng TÂM XOAY của mảnh (khớp R2 có thể lệch vài px so với tâm xoay, tính theo khớp thì IK không bao giờ khít)
    at = id => { const b = at0(id); if (!b || !/^(shoulder|elbow|hip|knee)/.test(id)) return b; const q = segs.find(v => v.a === id); return q && q.p.parent ? { type: 'point', partId: q.p.id, x: q.p.px, y: q.p.py } : b; }, mats = () => ppMats(vwPose(f)), Q = p => ppQ(f, p.id), ang = v => Math.atan2(v.y, v.x);
  const drawn = ppMats({ [T.id]: { ...(rq.fl ? { fl: true } : {}) } }), far = (M, a, b) => { const x = rjAt(at(a), M), y = rjAt(at(b), M); return { x: y.x - x.x, y: y.y - x.y }; }, own = (a, b) => { const v = far(drawn, a, b); return Math.hypot(v.x, v.y) * k; };
  const turn = (p, d) => { if (Math.abs(d) > 1e-7) { const q = Q(p); q.r = (q.r || 0) + d / DEG * (p.parent ? vwDet(mats()[p.parent]) : 1); } };
  // người dùng dời key (x, y) sau khi dựng: cả bàn chân đi theo
  const now = stgInv(st, key.x, key.y), was = key.g.o ? stgInv(st, key.g.o[0], key.g.o[1]) : now, mx = now.X - was.X, mz = now.Z - was.Z, moved = Math.hypot(mx, mz) > 0.5;
  // thế giới → chỗ trên khung → hệ của layer (trước khi lên sân khấu)
  const lay = w => { const X = w.X + mx, Z = w.Z + mz, q = c3Ok(st.c) ? c3View(st, st.c, X, Z, w.H) : stgProj(st, X, Z, w.H); return { x: key.x + (q.x - P.x) / P.s, y: key.y + (q.y - P.y) / P.s }; };
  delete rq.pz;   // thân nghiêng về phía máy: không bóp thân, nếu không cả đầu và tóc sau lưng bị vẽ lên trước ngực
  // thứ tự trước / sau: người đang ra đòn vẽ trước (thấy tay chạm); tay ở vai gần máy không bao giờ chui ra sau thân mình
  if (key.ph && key.ph.r !== 'def' && /^(strike|contact|hold)$/.test(key.ph.k || '')) rq.pf = 1; else delete rq.pf;
  for (const s of ['L', 'R']) { const nb = pr(J['shoulder' + s]).z - pr(J.chest).z > 0.03, h = at0('hand' + s); for (const p of new Set([...segs.filter(q => q.a === 'shoulder' + s || q.a === 'elbow' + s).map(q => q.p), h && ppPart(h.partId)])) if (p && p.parent && parts.includes(p)) { if (nb) Q(p).nb = 1; else delete Q(p).nb; } }
  // chân: gần / xa máy tính theo độ sâu trung bình hông – gối – cổ chân, nên hai chân đi ngang qua nhau vẫn giữ đúng thứ tự lớp
  { const dep = s => (pr(J['hip' + s]).z + pr(J['knee' + s]).z + pr(J['ankle' + s]).z) / 3, d = dep('L') - dep('R');
    for (const s of ['L', 'R']) { const top = (segs.find(q => q.a === 'hip' + s) || {}).p; if (!top || !top.parent) continue; const under = p => { for (let q = p, n = 0; q && n < 30; q = q.parent && ppPart(q.parent), n++) if (q === top) return true; return false; }; for (const p of parts) if (under(p)) Q(p).lf = (d >= 0) === (s === 'L') ? 1 : -1; } }
  rq.jx = 1; const shift = (dx, dy) => { rq.dx = (rq.dx || 0) + dx; rq.dy = (rq.dy || 0) + dy; }, res = { drop: 0, short: [] };
  // vai: thân 1 mảnh không vặn được trên hình nên dời khớp vai theo phần xoay hông + thân, có giới hạn
  const J0 = r3Fk(L, { ...key.p, turn: 0 }).J, vy = Number.isFinite(key.vy) ? key.vy - (key.yaw - see.yaw) : see.yaw; for (const s of ['L', 'R']) { const p = (segs.find(q => q.a === 'shoulder' + s) || {}).p, par = p && p.parent && ppPart(p.parent); if (!par || !parts.includes(par)) continue;
    const dx = clamp((pr(J['shoulder' + s]).x - r3Proj(J0['shoulder' + s], vy).x) * key.s * 0.6, -FG_SHOULDER * key.s, FG_SHOULDER * key.s), m = mInv(mats()[par.id]), q = Q(p); q.dx = (q.dx || 0) + m[0] * dx; q.dy = (q.dy || 0) + m[1] * dx; }
  // hông
  { const M = mats(), hs = ['hipL', 'hipR'].map(at).filter(Boolean).map(b => rjAt(b, M)), b = at('pelvis'), h = hs.length === 2 ? { x: (hs[0].x + hs[1].x) / 2, y: (hs[0].y + hs[1].y) / 2 } : b ? rjAt(b, M) : mApply(M[T.id], T.px, T.py); shift(key.x - h.x, key.y - key.g.hp * key.s - h.y); }
  // bị trúng: chỗ bị chạm trên thân nằm đúng điểm chạm, chân tự nhún theo
  const tt = !moved && fgTOk(key.t) ? key.t : null, nd = FG_NUDGE.get(f.id + '|' + T.vw.g) || { x: 0, y: 0 }, near = v => ({ x: v.x + nd.x * key.s, y: v.y + nd.y * key.s }), bone = tt && near(lay({ X: tt.X + tt.o[0], Z: tt.Z + tt.o[1], H: tt.H + tt.o[2] }));
  if (tt && tt.limb === 'chest' && at('chest')) { const c = fgTouchPt(map, mats(), 'chest'), lim = 0.05 * key.s; shift(clamp(bone.x - c.x, -lim, lim), clamp(bone.y - c.y, -lim, lim)); }

  // 1 chi 2 đoạn: khớp cuối tới tgt; hướng gập + độ ngắn lại theo xương 3D
  const solve = (kind, s, tgt) => {
    const [a, b, c] = FG_KLIMB[kind].map(n => n + s); if (!at(a) || !at(b) || !at(c)) return false; const S1 = segs.find(q => q.a === a && q.b === b), S2 = segs.find(q => q.a === b && q.b === c); if (!S1 || !S2) return false;
    const v1 = pr(r3Add(J[b], J[a], -1)), v2 = pr(r3Add(J[c], J[b], -1)), all = { x: v1.x + v2.x, y: v1.y + v2.y }, o1 = own(a, b), o2 = own(b, c), turnTo = wrapRad(ang(v1) - ang(all)); let sg = Math.sign(turnTo) || 1;
    if (kind === 'leg' && Math.abs(turnTo) < 0.03 && key.g[s]) { const x = Math.sin((key.g[s].yaw - c3A(f)) * DEG); if (Math.abs(x) > 0.2) sg = -Math.sign(x) * (all.y >= 0 ? 1 : -1); }
    let e1 = Math.min(o1, Math.hypot(v1.x, v1.y) * key.s), e2 = Math.min(o2, Math.hypot(v2.x, v2.y) * key.s); const p1 = S1.p, p2 = S2.p, z1 = Math.sign(v1.z) || 1, z2 = Math.sign(v2.z) || 1;
    for (let n = 0; n < 9; n++) {
      let M = mats(); const A = rjAt(at(a), M), d = Math.hypot(tgt.x - A.x, tgt.y - A.y), lack = d * 1.0015 - e1 - e2; if (lack > 0) { const room = o1 + o2 - e1 - e2, u = room > 1e-6 ? Math.min(1, lack / room) : 1; e1 += (o1 - e1) * u; e2 += (o2 - e2) * u; }
      { const over = Math.abs(e1 - e2) - d * 0.998; if (over > 0) { if (e1 > e2) e1 = Math.max(0.17 * o1, e1 - over); else e2 = Math.max(0.17 * o2, e2 - over); } }   // đích sát khớp vai (đánh thẳng về phía máy): đoạn dài phải ngắn lại mới gập tới được
      for (const [p, x, y, e, z] of [[p1, a, b, e1, z1], [p2, b, c, e2, z2]]) { const v = far(M, x, y), l = Math.hypot(v.x, v.y), q = Q(p), cs = clamp(Math.cos((q.pz || 0) * DEG) * e / Math.max(1e-6, l), Math.cos(LD_MAX * DEG), 1), ph = Math.acos(cs) / DEG; if (ph < 0.6) delete q.pz; else q.pz = z * ph; M = mats(); }
      const l1 = (v => Math.hypot(v.x, v.y))(far(M, a, b)), l2 = (v => Math.hypot(v.x, v.y))(far(M, b, c)), B0 = rjAt(at(a), M), to = { x: tgt.x - B0.x, y: tgt.y - B0.y }, miss = Math.hypot(to.x, to.y) - l1 - l2, dd = clamp(Math.hypot(to.x, to.y), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), al = Math.acos(clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1));
      if (miss > 0) { e1 = Math.min(o1, e1 + miss + 0.3); e2 = Math.min(o2, e2 + miss + 0.3); }   // đoạn trên chĩa ra xa máy làm đoạn dưới nhỏ đi: duỗi thêm
      turn(p1, wrapRad(ang(to) + sg * al - ang(far(M, a, b)))); M = mats(); const K = rjAt(at(b), M); turn(p2, wrapRad(ang({ x: tgt.x - K.x, y: tgt.y - K.y }) - ang(far(M, b, c)))); const C = rjAt(at(c), mats()); if (Math.hypot(C.x - tgt.x, C.y - tgt.y) < 0.04) return true;
    } return Math.hypot(rjAt(at(c), mats()).x - tgt.x, rjAt(at(c), mats()).y - tgt.y) < 0.6;
  };

  // chân: góc bàn chân trên hình = góc vẽ sẵn + độ nhấc gót (nhìn thấy được khi bàn chân nằm ngang màn hình)
  const legs = ['L', 'R'].map(s => { const F = key.g[s], so = fgSoleOf(T, map, s); if (!so || !at('ankle' + s) || !at('hip' + s)) return null; const y = (F.yaw - c3A(f)) * DEG, x = Math.sin(y), rot = (F.pitch || 0) * DEG * Math.sign(x) * clamp((Math.abs(x) - 0.15) / 0.35, 0, 1), sep = so.p !== (segs.find(q => q.b === 'ankle' + s) || {}).p, D0 = drawn[so.p.id];
    return { s, so, goal: lay(F), rot, sep, base: Math.atan2(D0[1], D0[0]) }; }).filter(Boolean);
  // bàn chân nằm trên sàn: luôn đúng cỡ vẽ (đùi / ống chân chĩa gần xa làm nó phồng xẹp theo)
  const pose = g => { if (!g.sep) return; const u = Q(g.so.p); delete u.pz; const m0 = mats()[g.so.p.id], z = Math.hypot(drawn[g.so.p.id][0], drawn[g.so.p.id][1]) * k / Math.max(1e-6, Math.hypot(m0[0], m0[1])); u.sx = (u.sx === undefined ? 1 : u.sx) * z; u.sy = (u.sy === undefined ? 1 : u.sy) * z; const m = mats()[g.so.p.id]; turn(g.so.p, wrapRad(g.base + g.rot - Math.atan2(m[1], m[0]))); }, ankT = g => { const M = mats(), c = mApply(M[g.so.p.id], g.so.x, g.so.y), a = rjAt(at('ankle' + g.s), M); return { x: g.goal.x - c.x + a.x, y: g.goal.y - c.y + a.y }; };
  // chưa với tới thì hạ hông vừa đủ (2 chân cùng lúc)
  for (const g of legs) pose(g);
  const stand = () => {
    for (let n = 0; n < 3; n++) { let low = 0; const M = mats(); for (const g of legs) { if (key.g[g.s].m === 'air') continue; const h = rjAt(at('hip' + g.s), M), t = ankT(g), r = (own('hip' + g.s, 'knee' + g.s) + own('knee' + g.s, 'ankle' + g.s)) * 0.9985, dx = t.x - h.x; low = Math.max(low, t.y - Math.sqrt(Math.max(0, r * r - dx * dx)) - h.y); if (Math.abs(dx) > r) res.short.push(g.s); } if (low <= 0.01) break; shift(0, Math.min(low, 0.2 * key.s)); res.drop += low; }
    for (const g of legs) for (let n = 0; n < 4; n++) { solve('leg', g.s, ankT(g)); pose(g); const c = mApply(mats()[g.so.p.id], g.so.x, g.so.y); if (Math.hypot(c.x - g.goal.x, c.y - g.goal.y) < 0.08) break; }
  };
  stand();
  // tay chạm đúng điểm chung
  const soft = !moved && !tt && key.rt && fgTOk({ o: [0, 0, 0], ...key.rt }) ? key.rt : null, go = tt && !/^(chest|foot)/.test(tt.limb) ? tt : soft;   // đòn chân: bàn chân đã nằm đúng key.g
  const touch = () => {
    const tt = go, goal = soft && near(lay(soft)), s = tt.limb.slice(-1), pt = () => fgTouchPt(map, mats(), tt.limb); let w = at('wrist' + s) && rjAt(at('wrist' + s), mats()), q = pt(); const end = soft && q ? { x: q.x + (goal.x - q.x) * soft.w, y: q.y + (goal.y - q.y) * soft.w } : bone;
    if (w && q) for (let n = 0; n < 16; n++) { const ex = end.x - q.x, ey = end.y - q.y; if (Math.hypot(ex, ey) < 0.1) break; const u0 = n < 2 ? 1 : 0.55; w = { x: w.x + ex * u0, y: w.y + ey * u0 }; const ok = solve('arm', s, w); q = pt();
      if (!ok && n < 2) { const p = segs.find(g => g.a === 'shoulder' + s).p, par = ppPart(p.parent), m = mInv(mats()[par.id]), dx = clamp(end.x - q.x, -0.008 * key.s, 0.008 * key.s), dy = clamp(end.y - q.y, -0.008 * key.s, 0.008 * key.s), u = Q(p); u.dx = (u.dx || 0) + m[0] * dx + m[2] * dy; u.dy = (u.dy || 0) + m[1] * dx + m[3] * dy; w = rjAt(at('wrist' + s), mats()); q = pt(); } }   // hết tầm: vai với thêm một chút
    if (!q) return null; let e = { x: end.x - q.x, y: end.y - q.y }, d = Math.hypot(e.x, e.y); const S1 = segs.find(g => g.a === 'shoulder' + s && g.b === 'elbow' + s), S2 = segs.find(g => g.a === 'elbow' + s && g.b === 'wrist' + s);
    // tay chĩa gần thẳng vào máy: vòng trên hay dao động. Bình phương tối thiểu có tắt dần trên 2 góc xoay + 2 độ chĩa
    if (d > 0.25 && S1 && S2) {
      const V = [[S1.p, 'r', 200], [S2.p, 'r', 200], [S1.p, 'pz', LD_MAX], [S2.p, 'pz', LD_MAX]].map(([p, n, m]) => ({ q: Q(p), n, m })), get = () => V.map(v => v.q[v.n] || 0), put = z => V.forEach((v, i) => { v.q[v.n] = v.n === 'pz' ? clamp(z[i], -v.m, v.m) : z[i]; }), off = () => { const c = pt(); return { x: end.x - c.x, y: end.y - c.y }; }; let mu = 1, z = get();
      for (let n = 0; n < 14 && d > 0.1; n++) {
        const G = V.map((v, i) => { const y = z.slice(); y[i] += v.n === 'pz' && y[i] > 0 ? -0.5 : 0.5; const h = y[i] - z[i]; put(y); const c = off(); return [(e.x - c.x) / h, (e.y - c.y) / h]; }), xx = G.reduce((v, g) => v + g[0] * g[0], mu), yy = G.reduce((v, g) => v + g[1] * g[1], mu), xy = G.reduce((v, g) => v + g[0] * g[1], 0), det = xx * yy - xy * xy, l0 = (yy * e.x - xy * e.y) / det, l1 = (xx * e.y - xy * e.x) / det;
        const y = z.map((v, i) => v + clamp(G[i][0] * l0 + G[i][1] * l1, -25, 25)); put(y); const c = off(), dc = Math.hypot(c.x, c.y); if (dc < d) { z = get(); e = c; d = dc; mu = Math.max(1e-3, mu * 0.3); } else { put(z); mu *= 5; }
      } put(z);
    }
    return e;
  };
  // vẫn thiếu (góc máy chéo, hình góc đó tay ngắn hơn): cả người nhoài theo có giới hạn, đế chân vẫn khoá, chân tính lại. Không kéo dài tay
  if (go) { let e = touch(), left = FG_LUNGE * key.s; for (let n = 0; n < 3 && e; n++) { const d = Math.hypot(e.x, e.y); if (d < 0.4 || left < 0.25) break; const u = Math.min(1, left / d); left -= d * u; shift(e.x * u, e.y * u); for (const g of legs) pose(g); stand(); e = touch(); } }
  // đòn chân trên không mà chân vẽ ở góc này ngắn hơn: cả người lướt tới phần còn thiếu, cùng giới hạn
  if (tt && tt.limb.startsWith('foot') && ['L', 'R'].every(s => key.g[s].m === 'air')) for (let n = 0, left = FG_LUNGE * key.s; n < 4; n++) { const c = fgTouchPt(map, mats(), tt.limb), x = c && bone.x - c.x, y = c && bone.y - c.y, d = c ? Math.hypot(x, y) : 0; if (d < 0.3 || left < 0.25) break; const u = Math.min(1, left / d); left -= d * u; shift(x * u, y * u); for (const g of legs) pose(g); stand(); }
  for (const p of parts) { const q = f.pp[p.id]; if (q) for (const n of ['r', 'dx', 'dy', 'pz', 'sx', 'sy']) if (q[n] !== undefined) { q[n] = Math.round(q[n] * 1e4) / 1e4; } }
  if (T.vw) rq.vm = vwSig(f, T.id); return res;
}
// 2 người dựng riêng từng người, hình vẽ mỗi góc cao thấp khác nhau: đo chỗ hở còn lại giữa 2 điểm chạm rồi cho TAY người đánh đuổi theo (cả các hình vào / rời)
const FG_NUDGE = new Map();   // frameId|groupId → {x, y} phần chiều cao; chỉ là kết quả tính, không lưu (mọi đường dựng đều gọi lại fgSettle)
function fgSettle(a, b) {
  a = Math.max(0, a); b = Math.min(b, S.frames.length - 1); if (FG_NUDGE.size > 4000) FG_NUDGE.clear();
  for (let n = 0; n < 3; n++) {
    const redo = new Map(), all = vwAll();
    for (let i = a; i <= b; i++) {
      const f = S.frames[i], st = stgOf(f), P = f.r3 && st ? all.map(g => ({ g, k: r3KeyOf(f, g[0].vw.g), T: vwShown(f, g) })).filter(q => q.k && q.T && fgGOk(q.k.g) && fgTOk(q.k.t)) : []; if (P.length !== 2 || P[0].k.t.id !== P[1].k.t.id) continue;
      const me = P.find(q => q.k.t.fol) || P.find(q => q.k.t.limb.startsWith('hand') && !(q.k.ph && q.k.ph.r === 'def')) || P.find(q => q.k.t.limb.startsWith('hand')), foe = P.find(q => q !== me); if (!me || !foe) continue; const M = ppMats(ppPoseFor0(f)), gap = q => { const t = q.k.t, v = fgTouchPt(fgMapOf(q.T, !!(f.pp[q.T.id] || {}).fl), M, t.limb), at = w => (c3Ok(st.c) ? c3View(st, st.c, w.X, w.Z, w.H) : stgProj(st, w.X, w.Z, w.H)), w = v && at({ X: t.X + t.o[0], Z: t.Z + t.o[1], H: t.H + t.o[2] }); return w && { x: v.x - w.x, y: v.y - w.y, s: w.s }; }, u = gap(me), v = gap(foe); if (!u || !v || Math.hypot(u.x - v.x, u.y - v.y) < 0.6) continue;
      const id = me.g[0].vw.g, key = f.id + '|' + id, was = FG_NUDGE.get(key) || { x: 0, y: 0 }, z = (v.s || 1) * me.k.s, now = { x: was.x + (v.x - u.x) / z, y: was.y + (v.y - u.y) / z }; if (Math.hypot(now.x, now.y) > 0.2) continue; FG_NUDGE.set(key, now); if (!redo.has(id)) redo.set(id, { g: me.g, at: new Map() }); redo.get(id).at.set(i, now);
    }
    if (!redo.size) return;
    for (const { g, at } of redo.values()) {
      const gid = g[0].vw.g, soft = new Set(at.keys()); for (const [i, v] of at) for (const d of [-1, 1]) for (let j = i + d, m = 0; m < 40 && S.frames[j]; j += d, m++) { const k = r3KeyOf(S.frames[j], gid); if (!k || fgTOk(k.t) || !k.rt) break; FG_NUDGE.set(S.frames[j].id + '|' + gid, v); soft.add(j); }
      const L = [...soft].sort((x, y) => x - y); let from = L[0]; L.forEach((j, m) => { if (L[m + 1] !== j + 1) { r3Bake(g, from, j); from = L[m + 1]; } });
    }
  }
}
// điểm trên hình ứng với limb của key.t
function fgTouchPt(map, M, limb) {
  const s = limb.slice(-1), g = id => (rjHas(map.joints, id) ? rjAt(map.joints[id], M) : null); if (limb === 'chest') return map.hit ? mApply(M[map.hit.p.id], map.hit.x, map.hit.y) : g('chest'); if (limb.startsWith('foot')) { const q = fgSoleOf(null, map, s); return q && mApply(M[q.p.id], q.x, q.y); } if (limb.startsWith('hand')) return g('hand' + s) || g('wrist' + s); const a = g('elbow' + s), b = g('wrist' + s); return a && b ? { x: a.x + (b.x - a.x) * FG_FORE, y: a.y + (b.y - a.y) * FG_FORE } : null;
}
const fgFOk = q => rjObj(q) && ['X', 'Z', 'H', 'yaw'].every(k => Number.isFinite(q[k])), fgGOk = g => rjObj(g) && fgFOk(g.L) && fgFOk(g.R) && Number.isFinite(g.hp);
const fgTOk = t => rjObj(t) && typeof t.limb === 'string' && ['X', 'Z', 'H'].every(k => Number.isFinite(t[k])) && Array.isArray(t.o) && t.o.length === 3 && t.o.every(Number.isFinite);
// các trường thêm của key được giữ khi ghi (r3Norm gọi)
const FG_LUNGE = 0.12;   // người đánh được nhoài thêm nhiều nhất bao nhiêu (× chiều cao) để tay tới điểm chạm
const FG_KEEP = ['ph', 'g', 't', 'rt', 'vy', 'ev', 'sg'];
function fgKeep(k) { const r = v => (typeof v === 'number' ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(r) : rjObj(v) ? Object.fromEntries(Object.entries(v).map(([a, b]) => [a, a === 'u' || a === 'w' || a === 'hp' ? Math.round(b * 1e4) / 1e4 : a === 'd' ? b : r(b)])) : v), o = {}; for (const n of FG_KEEP) if (k[n] !== undefined && k[n] !== null) o[n] = r(k[n]); if (fgWpOk(k.wp)) o.wp = { id: k.wp.id, dir: k.wp.dir.map(v => Math.round(v * 1e4) / 1e4), len: Math.round(k.wp.len * 1e4) / 1e4 }; return o; }

/* --- thế riêng của nhân vật: p.st = {v, <thế>: {width, …}, views?: {<góc>: {<thế>: {width, …}}}} trên mọi mảnh gốc của nhóm (qua ppPartMeta) ---
   Phần chung nằm y chỗ cũ (dự án v1 đọc / ghi như trước, bản app cũ vẫn đọc được phần chung của v2). views = chỉ những số KHÁC phần chung,
   khoá = góc của hình '0' … '315' (VW_ANGLES), dùng khi nhân vật vào thế ở góc đó (fgTabSeen). */
const fgCleanTab = raw => { const o = {}; if (rjObj(raw)) for (const id in FG_STANCES) if (rjObj(raw[id])) { o[id] = {}; for (const k in FG_ST_RANGE) if (Number.isFinite(raw[id][k])) o[id][k] = clamp(raw[id][k], ...FG_ST_RANGE[k]); } return o; };
const fgStRaw = group => { const r = group.find(q => rjObj(q.st)); return r ? r.st : {}; };
const fgTab = group => fgCleanTab(fgStRaw(group));
const fgTabViews = group => { const v = fgStRaw(group).views, o = {}; if (rjObj(v)) for (const a in VW_ANGLES) if (rjHas(v, a)) { const t = fgCleanTab(v[a]); for (const id in t) if (!Object.keys(t[id]).length) delete t[id]; if (Object.keys(t).length) o[a] = t; } return o; };
const fgStance = (group, id, view) => fgStanceIn(view === undefined || view === null ? fgTab(group) : fgTabMix(fgTab(group), fgTabViews(group)[view]), id);
// vals = null: về thế gốc (có view: về phần chung). view = góc 0 … 315; không có = phần chung cho mọi góc
async function fgSetStance(group, id, vals, view) {
  const tab = fgTab(group), views = fgTabViews(group), one = view !== undefined && view !== null, to = one ? (views[view] = views[view] || {}) : tab, from = one ? fgStanceIn(tab, id) : FG_STANCES[id]; delete to[id];
  if (vals) { const o = {}; for (const k in FG_ST_RANGE) if (Number.isFinite(vals[k]) && Math.abs(vals[k] - from[k]) > 1e-6) o[k] = Math.round(clamp(vals[k], ...FG_ST_RANGE[k]) * 1e4) / 1e4; if (Object.keys(o).length) to[id] = o; }
  if (one && !Object.keys(to).length) delete views[view]; const more = Object.keys(views).length, any = more || Object.keys(tab).length;
  await ppSnapStep(() => group.forEach(r => { r.st = any ? JSON.parse(JSON.stringify({ v: more ? 2 : 1, ...tab, ...(more ? { views } : {}) })) : null; }));
}

/* --- ghi --- */
// Vũ khí đang được cầm thật ở frame i: độ dài (chỗ nắm → mũi) theo chiều cao người + hướng trong không gian. tall = cỡ người trong key 3D
function fgWeaponOf(g, i, tall = 0) {
  const f = S.frames[i], rid = (vwShown(f, g) || g[0]).id, M = kcM(f), own = r3KeyOf(f, g[0].vw.g); tall = Math.max(1, tall || kcTall(f, rid));
  for (const p of S.pp.parts) {
    if (p.parent || !p.prop || p.prop.up || !p.c || !M[p.id]) continue;   // up = đồ luôn đứng thẳng (chén, đèn lồng…): không phải vũ khí
    const h = kcHolder(f, p.id), hp = h && !h.bk && ppPart(h.id); if (!hp || !/^fore[LR]$/.test(hp.role) || (ppCharOf(hp) || hp.id) !== rid) continue;
    const m = M[p.id], sh = kcShaft(p), ux = sh.b.x - sh.g.x, uy = sh.b.y - sh.g.y, w = own && fgWpOk(own.wp) && own.wp.id === p.id ? own.wp : null;   // tiếp đoạn trước: giữ đúng hướng + độ dài đã ghi
    const length = w ? w.len : Math.round(Math.hypot(m[2] * ux - m[0] * uy, m[3] * ux - m[1] * uy) / tall * 1e4) / 1e4; if (!(length > 0.04)) continue;   // đo theo bề ngang: thân đang bị rút ngắn vì chĩa về phía máy vẫn ra đúng độ dài
    let dir = w && w.dir; if (!dir) { const x = m[0] * ux + m[2] * uy, y = m[1] * ux + m[3] * uy, n = Math.hypot(x, y) || 1, c = c3A(f) * DEG; dir = [x / n * Math.cos(c), x / n * Math.sin(c), -y / n]; }   // chưa ghi: coi như nằm trong mặt phẳng màn hình
    return { id: p.id, side: vwSideIn(r3Map(ppPart(rid), !!(f.pp[rid] && f.pp[rid].fl)).map, hp.id) || hp.role.slice(-1), length, dir, kind: p.prop.k || 'weapon' };
  }
  return null;
}
// nhân vật lúc bắt đầu, trong toạ độ sân khấu
function fgMan(g, i, st, o = {}) {
  const k = r3Start(g, i); if (!k) return null; const w = stgInv(st, k.x, k.y), own = r3KeyOf(S.frames[i], g[0].vw.g), on = own && fgGOk(own.g) && (!own.g.o || Math.hypot(own.g.o[0] - own.x, own.g.o[1] - own.y) < 1), lead = o.lead === 'L' || o.lead === 'R' ? o.lead : on && own.g.lead ? own.g.lead : null;   // không chọn / 'auto': đứng tiếp đoạn trước thì giữ chân đang dẫn, không thì để fgPlan chọn theo hướng nhìn
  return { L: fgLen(g), s: k.s, X: w.X, Z: w.Z, yaw: k.yaw, cam: c3A(S.frames[i]), p: k.p, weapon: fgWeaponOf(g, i, k.s), g: on ? { L: { ...own.g.L }, R: { ...own.g.R } } : null, lead, prev: own && fgGOk(own.g) && own.g.lead ? own.g.lead : null, guard: rjHas(FG_GUARDS, o.guard) ? o.guard : 'high', stance: rjHas(FG_STANCES, o.stance) && !/^(air|land|load)$/.test(o.stance) ? o.stance : 'stagger', tab: fgTab(g), views: fgTabViews(g), seen: yaw => { const v = r3Pick(g, yaw, null); return v && vwAngleOf(v.kind); } };
}
const fgSegOf = i => { const f = S.frames[i]; if (!f || !f.r3) return null; for (const g in f.r3) { const k = r3KeyOf(f, g); if (k && k.sg && typeof k.sg.id === 'string') return k.sg.id; } return null; };
const fgSegFrames = id => S.frames.map((f, i) => (fgSegOf(i) === id ? i : -1)).filter(i => i >= 0);
const fgSegData = id => { for (const i of fgSegFrames(id)) for (const g in S.frames[i].r3) { const k = r3KeyOf(S.frames[i], g); if (k && k.sg && rjObj(k.sg.d)) return k.sg.d; } return null; };
// lý do nên hỏi trước khi chèn sau frame i: đang đứng giữa một đoạn đã dựng
const fgInside = i => { const a = fgSegOf(i); return a && fgSegOf(i + 1) === a ? a : null; };
// thiếu hình tay: [{groupId, name, need}]
function fgNeeds(groups, beats, frameIndex = S.cur) {
  const out = [], names = g => g.flatMap(r => lyrParts(r.id)).flatMap(p => (p.alts || []).map(a => libNorm(a.name || ''))), miss = (g, re) => !names(g).some(n => re.test(n));
  for (const [k, g] of [['a', groups[0]], ['b', groups[1]]]) if (beats.some(b => b.by === k && FG_ATK[b.atk] && FG_ATK[b.atk].weapon) && !fgWeaponOf(g, frameIndex)) out.push({ code: 'NO_WEAPON', groupId: g[0].vw.g, text: `${vwCharName(g)}: đòn vũ khí cần một đạo cụ đang được cầm ở tay tại frame bắt đầu.` });
  for (const [k, g] of [['a', groups[0]], ['b', groups[1]]]) { const mine = beats.filter(b => b.by === k); if (mine.some(b => /^palm/.test(b.atk)) && miss(g, /chuong|xoe|palm/)) out.push({ code: 'NO_PALM_DRAWING', groupId: g[0].vw.g, text: `${vwCharName(g)}: chưa có hình bàn tay xoè (chưởng), đang dùng bàn tay vẽ sẵn. Thêm hình tay tên "Chưởng" để đúng thế` }); if (mine.some(b => b.atk === 'finger') && miss(g, /chi luc|ngon|finger|chi tay/)) out.push({ code: 'NO_FINGER_DRAWING', groupId: g[0].vw.g, text: `${vwCharName(g)}: chưa có hình tay chỉ 1 ngón, đang dùng bàn tay vẽ sẵn. Thêm hình tay tên "Chỉ lực" để đúng thế` }); }
  for (const g of groups) { const chest = g.some(r => { const m = fgMapOf(r, false).joints, id = q => m[q] && m[q].partId; return id('chest') && id('pelvis') && id('chest') !== id('pelvis'); }); if (!chest) out.push({ code: 'ONE_PIECE_TORSO', groupId: g[0].vw.g, text: `${vwCharName(g)}: thân là 1 mảnh nên hông và vai không vặn riêng được trên hình; app dùng độ nghiêng thân và dời khớp vai có giới hạn. Muốn thấy vặn eo cần vẽ tách Hông và Ngực` }); }
  return out;
}
async function fgApply(ga, gb, beats, o = {}) {
  let i0 = o.at === undefined ? S.cur : o.at; const out = { events: [], contacts: [], frames: [], notes: [], uid: newId() };
  await ppSnapStep(async () => {
    let gone = []; if (o.replace) { const L = fgSegFrames(o.replace); if (L.length) { i0 = Math.max(0, L[0] - 1); const set = new Set(L); gone = S.frames.filter((_, i) => set.has(i)); S.frames = S.frames.filter((_, i) => !set.has(i)); const ids = new Set(gone.map(f => f.id)); if (S.audio && S.audio.sfx) S.audio.sfx = S.audio.sfx.filter(c => !ids.has(c.frameId)); S.cur = clamp(i0, 0, S.frames.length - 1); } }
    c3Stage(i0); const st = stgOf(S.frames[i0]), A = fgMan(ga, i0, st, o.a), B = fgMan(gb, i0, st, o.b), P = fgPlan(A, B, beats, { ...o, uid: out.uid }), src = S.frames[i0], dur = 1000 / P.fps; await ensureLoaded(src);
    const added = []; for (let n = 1; n <= P.n; n++) { const f = frameCopyOf(src, true); f.cam = null; f.shake = 0; f.flash = false; delete f.fc; delete f.c3; f.dur = dur; added.push(f); } S.frames.splice(i0 + 1, 0, ...added); loaded.push(...added);
    const id = { a: ga[0].vw.g, b: gb[0].vw.g }, recipe = { v: 1, a: id.a, b: id.b, beats, fps: P.fps, speed: o.speed || 1, oa: o.a || {}, ob: o.b || {}, tune: o.tune || {}, stepIn: o.stepIn !== false, start: o.start || 'step', cam: o.cam || 'none', fx: !!o.fx };
    for (const k of ['a', 'b']) P.keys[k].forEach((q, n) => { if (!n) return; r3Put(S.frames[i0 + n], id[k], r3Norm(fgKey(st, q, { e: 'linear', end: n === P.n ? 1 : 0, lead: P.lead[k], sg: { id: out.uid, ...(n === 1 && k === 'a' ? { d: recipe } : {}) }, g: id[k === 'a' ? 'b' : 'a'], frame: j => S.frames[i0 + j].id }))); });
    if (o.cam === 'fit') { for (const j of c3Keys(i0)) if (j >= i0 && j <= i0 + P.n) delete S.frames[j].c3; const c = c3Fit(i0 + 1, [ga[0].id, gb[0].id], fgSideOf(P), 1, 0, i0 + P.n); if (c) S.frames[i0 + 1].c3 = c3Norm(c, 'hold'); }
    if (c3Keys(i0).length) c3Bake(i0, { force: true }); else { for (const g of [ga, gb]) r3Bake(g, i0 + 1, i0 + P.n, { force: true }); fgSettle(i0 + 1, i0 + P.n); }
    out.plan = P; out.frames = added.map(f => f.id); out.notes = [...P.notes, ...fgNeeds([ga, gb], beats, i0)]; out.from = i0 + 1; out.to = i0 + P.n; out.events = fgEvents(i0, P, ga, gb); out.contacts = fgContacts(i0 + 1, i0 + P.n);
    if (o.fx) f3Fx(out.events.filter(e => /^(swing|hit|block|dodge|miss)$/.test(e.kind))); return { addedFrames: added };
  });
  const sh = vwShown(curFrame(), ga); if (sh) ppSel = sh.id; ppSyncBar(); lyrSync(); requestRender(); return out;
}
// 1 hình của kế hoạch → key 3D
function fgKey(st, q, o = {}) { const g = stgProj(st, q.a.X, q.a.Z, 0); return { yaw: q.a.yaw, x: g.x, y: g.y, h: q.h, s: q.a.s, p: q.p, e: o.e || 'linear', end: o.end, ph: q.ph, g: { L: q.g.L, R: q.g.R, hp: q.g.hp, o: [g.x, g.y], ...(o.lead ? { lead: o.lead } : {}) }, vy: q.vy, ...(q.t ? { t: q.t } : {}), ...(q.rt ? { rt: q.rt } : {}), ...(q.wp ? { wp: q.wp } : {}), ...(q.ev ? { ev: { ...q.ev, g: o.g, ...(q.ev.from !== undefined && o.frame ? { from: o.frame(q.ev.from) } : {}) } } : {}), ...(o.sg ? { sg: o.sg } : {}) }; }
const fgSideOf = P => { const a = P.keys.a[0].a, b = P.keys.b[0].a, base = Math.atan2(b.Z - a.Z, b.X - a.X) / DEG; return ((base + 90) % 180 + 180) % 180 - 90; };
function fgEvents(i0, P, ga, gb) {
  return P.events.map(e => { const f = S.frames[i0 + e.t], me = e.by === 'a' ? ga : gb, foe = me === ga ? gb : ga, st = stgOf(f), v = e.W && st && (c3Ok(st.c) ? c3View(st, st.c, e.W.X, e.W.Z, e.W.H) : stgProj(st, e.W.X, e.W.Z, e.W.H)); return { version: 1, id: e.id || newId(), frameId: f.id, offsetMs: 0, actorId: (vwShown(f, me) || me[0]).id, partId: e.weaponId || null, targetPartId: e.targetWeaponId || null, anchor: 'tip', kind: e.kind, targetId: (vwShown(f, foe) || foe[0]).id, strength: e.pow, seed: 0, beat: e.beat, move: e.move, ...(e.limb ? { limb: e.limb } : {}), ...(e.reason ? { reason: e.reason } : {}), ...(e.launch !== undefined && e.launch !== null ? { ranged: true, launchFrameId: S.frames[i0 + e.launch].id } : {}), ...(e.W ? { world: { X: e.W.X, Z: e.W.Z, H: e.W.H } } : {}), ...(v ? { x: v.x, y: v.y } : {}) }; });
}
// sự kiện va chạm chung, đọc lại từ các frame đã lưu (mở lại dự án vẫn đủ)
function fgContacts(a = 0, b = S.frames.length - 1) {
  const out = [], all = vwAll(); for (let i = Math.max(0, a); i <= Math.min(b, S.frames.length - 1); i++) { const f = S.frames[i]; if (!f.r3) continue; for (const g of all) { const k = r3KeyOf(f, g[0].vw.g), e = k && k.ev; if (!rjObj(e) || !['X', 'Z', 'H'].every(q => Number.isFinite(e[q]))) continue; const foe = all.find(q => q[0].vw.g === e.g), st = stgOf(f), v = st && (c3Ok(st.c) ? c3View(st, st.c, e.X, e.Z, e.H) : stgProj(st, e.X, e.Z, e.H)); out.push({ id: e.id, frameId: f.id, i, kind: e.kind, move: e.move, actorG: g[0].vw.g, targetG: e.g, actorId: (vwShown(f, g) || g[0]).id, targetId: foe ? (vwShown(f, foe) || foe[0]).id : null, limb: e.limb, strength: e.st, weaponId: e.weaponId || null, targetWeaponId: e.targetWeaponId || null, world: { X: e.X, Z: e.Z, H: e.H }, x: v ? v.x : null, y: v ? v.y : null, ranged: !!e.ranged, launchFrameId: e.from || null, ...(e.why ? { reason: e.why } : {}) }); } } return out;
}

/* --- đo trên hình đã dựng (px của khung). Mỗi pha khoá: 3 điểm của đế giày (mũi chạm đất, 2 mép đế) so với chỗ chiếu của điểm khoá,
   trừ phần lệch lúc bắt đầu pha; máy quay xoay thì so với điểm neo chiếu lại --- */
function fgMeasure(a = 0, b = S.frames.length - 1, log = null) {   // log = {mats(i), push({i, rid, pid, foot, from, x, y, ex, ey})}: thêm từng frame khoá (👁 motion-overlay.js)
  const res = { sole: { max: 0 }, edge: { max: 0 }, contact: { max: 0, n: 0 }, start: { max: 0 }, hip: { max: 0 }, phases: 0, frames: 0, errors: [] }, up = (o, v, w) => { if (v > o.max) Object.assign(o, { max: v, ...w }); }, pend = {};
  for (let i = Math.max(0, a); i <= Math.min(b, S.frames.length - 1); i++) {
    const f = S.frames[i], st = stgOf(f); if (!f.r3 || !st) continue; const M = log ? log.mats(i) : ppMats(ppPoseFor0(f)), pts = {}, scr = w => (c3Ok(st.c) ? c3View(st, st.c, w.X, w.Z, w.H || 0) : stgProj(st, w.X, w.Z, w.H || 0)); let any = false;
    for (const g of vwAll()) {
      const gid = g[0].vw.g, k = r3KeyOf(f, gid), T = vwShown(f, g); if (!k || !fgGOk(k.g) || !T) continue; any = true; const fl = !!(f.pp[T.id] || {}).fl, map = fgMapOf(T, fl);
      for (const s of ['L', 'R']) { const F = k.g[s], id = gid + s, on = F.m === 'lock' || F.m === 'pivot', q = fgSoleOf(T, map, s); if (!q) continue; const v = scr(F), pt = p => { const w = mApply(M[q.p.id], p.x, p.y); return { x: w.x - v.x, y: w.y - v.y, ax: w.x, ay: w.y }; }, c = pt(q); if (!on) { delete pend[id]; continue; }
        const P0 = pend[id]; if (!P0 || Math.hypot(P0.X - F.X, P0.Z - F.Z) > 0.6 || Math.abs(P0.t - i) > 1) { pend[id] = { X: F.X, Z: F.Z, t: i, c, i, flat: null }; res.phases++; up(res.start, Math.hypot(c.x, c.y), { frame: i, foot: s, groupId: gid }); continue; }
        P0.t = i; if (log) log.push({ i, rid: T.id, pid: q.p.id, foot: s, from: P0.i, x: c.ax, y: c.ay, ex: c.x - P0.c.x, ey: c.y - P0.c.y }); up(res.sole, Math.hypot(c.x - P0.c.x, c.y - P0.c.y), { frame: i, foot: s, groupId: gid, from: P0.i }); const kind = T.id + fl;   // mép đế: chỉ khi bàn chân nằm phẳng, cùng một hình
        if (F.pitch < 0.3 && !c3Ok(st.c)) { const l = pt(q.l), r = pt(q.r); if (!P0.flat || P0.flat.kind !== kind) P0.flat = { kind, l, r }; else up(res.edge, Math.max(Math.hypot(l.x - P0.flat.l.x, l.y - P0.flat.l.y), Math.hypot(r.x - P0.flat.r.x, r.y - P0.flat.r.y)), { frame: i, foot: s, groupId: gid }); } else P0.flat = null; }
      // đòn / đỡ bằng vũ khí: đo đúng điểm trên HÌNH VẼ của vũ khí, không đo bàn tay
      if (fgTOk(k.t) && k.t.wc && fgWpOk(k.wp)) { const m = M[k.wp.id], W = ppPart(k.wp.id), sh = m && W && fgWpFore(f, g, W.id) && kcShaft(W); if (sh) { const q = mApply(m, lerp(sh.g.x, sh.b.x, k.t.wc), lerp(sh.g.y, sh.b.y, k.t.wc)); (pts[k.t.id] = pts[k.t.id] || []).push({ x: q.x, y: q.y, Z: k.t.Z }); } else res.errors.push({ frame: i, code: 'WEAPON_LOST', groupId: gid }); }
      else if (fgTOk(k.t)) { const q = fgTouchPt(map, M, k.t.limb), p = q && scr(k.t), w = scr({ X: k.t.X + k.t.o[0], Z: k.t.Z + k.t.o[1], H: k.t.H + k.t.o[2] }); if (q) (pts[k.t.id] = pts[k.t.id] || []).push({ x: q.x - w.x + p.x, y: q.y - w.y + p.y, Z: k.t.Z }); }
    }
    for (const id in pts) if (pts[id].length === 2) { const [p, q] = pts[id]; res.contact.n++; up(res.contact, Math.hypot(p.x - q.x, p.y - q.y), { frame: i, id }); if (Math.abs(p.Z - q.Z) > 1) res.errors.push({ frame: i, code: 'DEPTH' }); }
    if (any) res.frames++;
  } return res;
}
// 2 bàn chân cách nhau bao xa trên màn hình ở góc máy a (phần chiều cao); gợi ý góc rõ nhất trong ±45° khi bị che
function fgSeen(key, a) { const g = key.g, dx = g.L.X - g.R.X, dz = g.L.Z - g.R.Z, at = v => Math.abs(dx * Math.cos(v * DEG) + dz * Math.sin(v * DEG)) / key.s, now = at(a); let best = a, m = now; if (now < 0.1) for (let d = -45; d <= 45; d += 5) if (at(a + d) > m + 1e-3) { m = at(a + d); best = a + d; } return { gap: now, hidden: now < 0.1, best, bestGap: m }; }
