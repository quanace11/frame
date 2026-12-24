/* ===== 🔮 Chưởng lực (Frame VL B4, docs/2.5d-chia-viec.md) =====
   Nhân vật đứng trên 🏟 sân khấu phóng chưởng: mảnh gốc có `p.zc = [{id, at: frameId, ms, ch, side: R|L, tg: {X, Z, H} | null,
   dir, da, sp, r, col, re: {rootId: hit|block|dodge}, pierce, v, seed}]` (qua ppPartMeta, mảng + object mới mỗi lần đổi → lưu dự án,
   ZIP, undo). Lúc phóng = đầu frame `at` + ms (dời frame trước thì đi theo).
   - Tụ sáng ở đầu cẳng tay (`tip` của mảnh fore) trong `ch` giây trước lúc phóng, bám theo tay.
   - Lúc phóng tách khỏi tay: điểm xuất phát = chỗ tay lúc đó (toạ độ sân khấu, `zcHand`), bay thẳng tới `tg` (hoặc thẳng
     theo `dir` = ±1 dọc trục X thế giới xoay `da` độ, da = góc 🎥 camera 3D lúc bấm nút nên "phía phải" = phải của khung) với tốc độ `sp` (đơn vị sân khấu/giây) rồi đi tiếp ra ngoài khung. Từ đó KHÔNG theo tay nữa.
   - Va chạm (`zcSolve`, nhớ theo dữ liệu): người khác trên sân khấu = điểm bay nằm trên hình người (alpha, tìm chính xác
     bằng chia đôi) VÀ lệch độ xa theo hướng nhìn ≤ `bkZTol`. Trúng = dừng + 🌊 sóng; Đỡ = dừng + ✨ tia lửa; Né = không lóe trên người, chưởng
     bay tiếp. Thân trúc = dùng `bkShoot` của B3 (gãy, đòn xuyên đi tiếp); cái nào tới trước thì chặn cái sau.
   - Cú gãy trúc do chưởng ghi `brk.src = id chưởng`; mỗi lần sửa chưởng (`zcSet`) xoá các cú gãy cũ của chưởng đó rồi tính
     lại trong CÙNG 1 bước hoàn tác, nên dời mốc / đổi tốc độ không bao giờ tạo va chạm thứ hai.
   - Vẽ (`zcDraw`, trong camera): tụ sáng, quả chưởng + vệt, chỗ lóe đặt ĐÚNG điểm giao (sự kiện `point`).
   - Cho D: `zcEvents()` = sự kiện theo mẫu {version: 1, sceneId, id, frameId, offsetMs, actorId, partId, anchor, kind:
     hit|block|dodge|break, targetId, strength, seed, point}. */
const ZC_KINDS = { hit: '💥 Trúng', block: '🛡 Đỡ', dodge: '💨 Né' };
const ZC_COLS = ['#7fd8ff', '#ffd24a', '#ff6a3d', '#b98cff'];
const ZC_FL = 0.35;   // giây lóe sau va chạm
const zcList = p => (p && Array.isArray(p.zc) ? p.zc : []);
const zcAll = () => (S.pp ? S.pp.parts.flatMap(p => zcList(p).map(z => ({ rid: p.id, z }))) : []);
function zcIdx(t) { const T = frameStartTimes(), n = S.frames.length; let i = 0; while (i < n - 1 && T[i + 1] <= t + 1e-9) i++; return { i, tIn: Math.max(0, t - T[i]) }; }
function zcT0(z) { const i = S.frames.findIndex(f => f.id === z.at); return i < 0 ? null : frameStartTimes()[i] + (z.ms || 0) / 1000; }
// tư thế + ma trận (sau 🏟 sân khấu) ở thời điểm phim t
function zcPose(t) {
  const { i, tIn } = zcIdx(t), f = S.frames[i]; let pose = ppPoseAt(i, tIn, false); const lip = ppLipAt(i, tIn);
  if (lip && lip.mv) pose = ppApplyMv(pose, lip.mv); if (lip && lip.off) pose = ppApplyOff(pose, lip.off);
  pose = stgTag({ ...(pose || {}) }, f.lip); return { i, tIn, f, pose, lip, M: ppMats(pose) };
}
// nhân vật nhiều góc 🔄 = 1 người: mã chung, và góc đang hiện ở frame f
const zcMan = rid => { const r = ppPart(rid); return (r && r.vw && r.vw.g) || rid; };
const zcShown = (f, rid) => { const r = ppPart(rid), v = r && r.vw && vwShown(f, vwGroup(rid)); return v ? v.id : rid; };
const zcRe = (z, pid) => { const R = z.re || {}, k = R[pid] ? pid : Object.keys(R).find(id => zcMan(id) === zcMan(pid)); return (k && R[k]) || 'hit'; };
const zcHandPart = (rid, side) => S.pp.parts.find(p => (ppCharOf(p) || p.id) === rid && p.role === 'fore' + side) || S.pp.parts.find(p => (ppCharOf(p) || p.id) === rid && /^fore/.test(p.role || ''));
// đầu bàn tay trên khung (trước camera) + toạ độ sân khấu của nó, ở thời điểm t
function zcHand(rid0, side, t) {
  const P = zcPose(t), rid = zcShown(P.f, rid0), st = stgOf(P.f), hp = zcHandPart(rid, side), g = STG_ON.get(P.M); if (!hp || !P.M[hp.id] || !st || !g || !g.has(rid)) return null;
  const tp = hp.tip || ppTipOf(hp), q = mApply(P.M[hp.id], tp.x, tp.y), ft = g.get(rid); if (ft.x < -5e4) return null;   // đứng sau lưng máy
  return { x: q.x, y: q.y, ...c3Unview(st, q.x, q.y, stgD() / ft.s), st };   // tay xa máy bằng bàn chân (hình 2D luôn quay mặt về máy)
}
// hộp hình của người rid (trước camera) theo ma trận M
function zcBox(rid, M, pose) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of S.pp.parts) { if ((ppCharOf(p) || p.id) !== rid || !p.c || !M[p.id] || (pose && pose[p.id] && pose[p.id].h)) continue;
    for (const [u, v] of [[p.ox, p.oy], [p.ox + p.c.width, p.oy], [p.ox, p.oy + p.c.height], [p.ox + p.c.width, p.oy + p.c.height]]) { const q = mApply(M[p.id], u, v); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); } }
  return x1 > x0 ? [x0, y0, x1, y1] : null;
}
// alpha của người rid ở thời điểm t trong vùng b (ảnh nhỏ, nhớ trong 1 lần tính)
function zcMask(rid, t, b) {
  const x0 = Math.floor(b[0]) - 2, y0 = Math.floor(b[1]) - 2, w = Math.ceil(b[2] - b[0]) + 4, h = Math.ceil(b[3] - b[1]) + 4, c = makeCanvas(Math.max(1, w), Math.max(1, h)), x = c.getContext('2d'), { i, tIn } = zcIdx(t);
  x.translate(-x0, -y0); const keep = ppOnlyRoot; ppOnlyRoot = rid; try { drawPuppet(x, ppPoseAt(i, tIn, false), ppLipAt(i, tIn)); } finally { ppOnlyRoot = keep; }
  const d = x.getImageData(0, 0, c.width, c.height).data; return (px, py) => { const u = Math.round(px - x0), v = Math.round(py - y0); return u >= 0 && v >= 0 && u < c.width && v < c.height && d[(v * c.width + u) * 4 + 3] > 100; };
}
// đường bay: điểm đầu (lúc phóng) + điểm cuối + thời gian bay
function zcPath(rid, z) {
  const t0 = zcT0(z); if (t0 == null) return null;
  const h = zcHand(rid, z.side || 'R', t0); if (!h) return null;
  const dir = z.dir < 0 ? -1 : 1, from = { X: h.X, Z: h.Z, H: h.H }, tg = z.tg || { X: h.X + dir * W * Math.cos((z.da || 0) * DEG), Z: h.Z + dir * W * Math.sin((z.da || 0) * DEG), H: h.H };
  const dX = tg.X - from.X, dZ = tg.Z - from.Z, dH = tg.H - from.H, L0 = Math.hypot(dX, dZ, dH) || 1, L = W * 2.2 / h.s, sp = Math.max(50, z.sp || W);
  return { t0, dur: L / sp, from, to: { X: from.X + dX / L0 * L, Z: from.Z + dZ / L0 * L, H: from.H + dH / L0 * L }, st: h.st };
}
const zcAt = (P, u) => ({ X: lerp(P.from.X, P.to.X, u), Z: lerp(P.from.Z, P.to.Z, u), H: lerp(P.from.H, P.to.H, u) });
// va chạm của 1 chưởng: {path, stop: {tau, kind, point, target} | null, ev: [sự kiện]} (không đổi dữ liệu)
function zcSolveRaw(rid, z, own) {
  const P = zcPath(rid, z); if (!P) return null;
  const D = stgD(), me = zcMan(rid), ev = [], seen = new Set(), scene = (sceneList().find(s => S.frames.findIndex(f => f.id === z.at) >= s.a && S.frames.findIndex(f => f.id === z.at) <= s.b) || {}).name || '';
  const mk = (kind, tau, pt, tid) => { const { i, tIn } = zcIdx(P.t0 + tau); return { version: 1, sceneId: scene, id: z.id + ':' + kind + ':' + tid, frameId: S.frames[i].id, offsetMs: Math.round(tIn * 1000), actorId: rid, partId: (zcHandPart(rid, z.side || 'R') || {}).id || null, anchor: 'hand', kind, targetId: tid, strength: z.v == null ? 0.8 : z.v, seed: z.seed || 1, point: { x: pt.x, y: pt.y }, tau }; };
  // người: điểm bay đầu tiên nằm trên hình (chính xác bằng chia đôi trên ảnh của lúc đó)
  let stop = null; const step = 1 / 240;
  for (let tau = step; tau <= P.dur + 1e-9 && !stop; tau += step) {
    const S1 = zcPose(P.t0 + tau), st = stgOf(S1.f), g = STG_ON.get(S1.M); if (!st || !g) continue;
    const a = zcAt(P, tau / P.dur), q = c3World(st, a.X, a.Z, a.H); if (q.near) continue;
    for (const [pid, ft] of g) {
      if (zcMan(pid) === me || seen.has(zcMan(pid)) || !S.pp.parts.some(p => p.id === pid && !p.ob)) continue;
      const dep = D / ft.s; if (Math.abs(q.dep - dep) > bkDepTol(st, dep)) continue;   // lệch theo hướng nhìn, không theo trục Z: máy ở 90° thì trục Z nằm ngang khung
      const b = zcBox(pid, S1.M, S1.pose); if (!b || q.x < b[0] || q.x > b[2] || q.y < b[1] || q.y > b[3]) continue;
      const m = zcMask(pid, P.t0 + tau, b); if (!m(q.x, q.y)) continue;
      let lo = Math.max(tau - step, frameStartTimes()[S1.i] - P.t0), hi = tau; for (let k = 0; k < 14; k++) { const md = (lo + hi) / 2, c = zcAt(P, md / P.dur), r = c3World(st, c.X, c.Z, c.H); if (m(r.x, r.y)) hi = md; else lo = md; }
      const c = zcAt(P, hi / P.dur), pt = c3World(st, c.X, c.Z, c.H), kind = zcRe(z, pid);
      seen.add(zcMan(pid)); ev.push(mk(kind, hi, pt, pid));
      if (kind !== 'dodge') { stop = { tau: hi, kind, point: { x: pt.x, y: pt.y }, world: c, target: pid }; break; }
    }
  }
  // thân trúc (B3): chỉ tới chỗ dừng; cú gãy cũ của chính chưởng này không tính (`own`)
  const f0 = S.frames.findIndex(f => f.id === z.at), dur = stop ? stop.tau : P.dur, end = zcAt(P, dur / P.dur);
  const hid = own || [], keep = hid.map(p => [p, p.brk]); hid.forEach(p => { delete p.brk; });
  let br; try { br = bkShoot({ from: P.from, to: end }, { at: f0, ms: z.ms || 0, dur, pierce: !!z.pierce, v: z.v == null ? 0.8 : z.v, seed: z.seed || 1, actorId: rid, anchor: 'hand' }); } finally { keep.forEach(([p, b]) => { if (b) p.brk = b; }); }
  const T = frameStartTimes(), trunk = br.plan.map(x => ({ x, tau: T[S.frames.indexOf(x.f)] + x.ms / 1000 - P.t0 })).sort((a, b) => a.tau - b.tau);
  if (trunk.length && !z.pierce && (!stop || trunk[0].tau < stop.tau)) {   // cây tới trước người: chưởng dừng ở cây
    const k = trunk[0]; stop = { tau: k.tau, kind: 'block', point: k.x.pt, world: k.x.world, target: k.x.id, trunk: true };
    for (let j = ev.length - 1; j >= 0; j--) if (ev[j].tau > k.tau) ev.splice(j, 1);
  }
  trunk.filter(k => !stop || k.tau <= stop.tau + 1e-6).forEach(k => ev.push({ ...mk('break', k.tau, k.x.pt, k.x.id), y: k.x.y, dir: k.x.dir }));
  ev.sort((a, b) => a.tau - b.tau);
  return { path: P, stop, ev };
}
const ZC_MEMO = new Map();
function zcSig() { return S.frames.map(f => f.id + ':' + f.dur + ':' + f.ver).join(',') + '|' + (S.pp ? S.pp.parts.map(p => p.id + (p.lh ? 'h' : '')).join(',') : ''); }
function zcSolve(rid, z) {
  const k = z.id, sg = zcSig() + '|' + JSON.stringify(z), m = ZC_MEMO.get(k); if (m && m.sg === sg) return m.r;
  const own = S.pp.parts.filter(p => p.brk && p.brk.src === z.id), r = zcSolveRaw(rid, z, own); ZC_MEMO.set(k, { sg, r }); return r;
}
// bỏ cú gãy cũ của chưởng z rồi ghi lại theo đường bay hiện tại (trong 1 ppSnapStep có sẵn)
function zcBreak(rid, z) {
  S.pp.parts.forEach(p => { if (p.brk && p.brk.src === z.id) delete p.brk; });
  const r = zcSolveRaw(rid, z, []);
  if (r) for (const e of r.ev) if (e.kind === 'break') { const p = ppPart(e.targetId); if (p) p.brk = { at: z.at, ms: Math.round((z.ms || 0) + e.tau * 1000), y: e.y, dir: e.dir, v: e.strength, ev: e.id, src: z.id }; }
  return r;
}
// 🎥 máy quay của frame a…b vừa đổi: mọi chưởng phóng trong đoạn đó
function zcRebreak(a, b) {
  if (!S.pp) return; const L = zcAll().filter(({ z }) => { const i = S.frames.findIndex(f => f.id === z.at); return i >= a && i <= b; }); if (!L.length) return;
  L.forEach(({ rid, z }) => zcBreak(rid, z)); S.frames.forEach(f => { f.ver++; f.playKey = ''; });
}
// ghi chưởng (mới hoặc sửa) + cú gãy trúc của nó: 1 bước hoàn tác
async function zcSet(rid, z) {
  const root = ppPart(rid); if (!root) return null;
  let out = null;
  await ppSnapStep(async () => {
    const L = zcList(root).filter(x => x.id !== z.id); root.zc = [...L, { ...z }];
    const r = zcBreak(rid, z); out = r;
    const T = frameStartTimes(), n = S.frames.length, endT = r ? r.path.t0 + (r.stop ? r.stop.tau + ZC_FL : r.path.dur) : 0, last = r ? Math.max(endT, ...r.ev.filter(e => e.kind === 'break').map(e => r.path.t0 + e.tau + 1.6)) : 0, need = Math.ceil((last - T[n]) * 12), added = [];
    if (need > 0) { const src = S.frames[n - 1]; await ensureLoaded(src); for (let k = 0; k < need; k++) { const g = frameCopyOf(src, false); g.dur = Math.round(1000 / 12); added.push(g); } S.frames.push(...added); loaded.push(...added); }
    S.frames.forEach(f => { f.ver++; f.playKey = ''; });
    return { addedFrames: added };
  });
  return out;
}
async function zcRemove(rid, id) {
  const root = ppPart(rid); if (!root) return;
  await ppSnapStep(async () => { S.pp.parts.forEach(p => { if (p.brk && p.brk.src === id) delete p.brk; }); root.zc = zcList(root).filter(x => x.id !== id); if (!root.zc.length) delete root.zc; S.frames.forEach(f => { f.ver++; f.playKey = ''; }); });
}
// mọi sự kiện va chạm của chưởng trong dự án (cho D)
const zcEvents = () => zcAll().flatMap(({ rid, z }) => { const r = zcSolve(rid, z); return r ? r.ev.map(e => ({ ...e, blast: z.id })) : []; });
/* --- vẽ --- */
function zcGlow(ctx, x, y, r, col, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.3, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
// chỗ lóe: sóng tròn (trúng) / tia lửa đối xứng (đỡ), tâm = đúng điểm giao
function zcFlash(ctx, kind, pt, u, r, col) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(pt.x, pt.y);
  if (kind === 'hit') { for (let k = 0; k < 2; k++) { const rr = r * (1 + 4 * u) * (1 - 0.35 * k); ctx.globalAlpha = (1 - u) * (k ? 0.6 : 1); ctx.lineWidth = Math.max(1.5, r * 0.35 * (1 - u)); ctx.strokeStyle = k ? '#fff' : col; ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke(); } }
  else { ctx.globalAlpha = 1 - u; ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = Math.max(1.5, r * 0.18); ctx.lineCap = 'round'; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, L = r * (k % 2 ? 1.6 : 2.6) * (0.4 + u); ctx.beginPath(); ctx.moveTo(Math.cos(a) * L * 0.35, Math.sin(a) * L * 0.35); ctx.lineTo(Math.cos(a) * L, Math.sin(a) * L); ctx.stroke(); } }
  if (!SX.nf) zcGlow(ctx, 0, 0, r * 0.8, col, 1 - u); ctx.restore();   // 🚫 Tắt chớp (stage-fx.js): không loá, sóng / tia lửa vẫn có
}
// vẽ mọi chưởng ở thời điểm phim t (gọi trong camera)
function zcDrawAt(ctx, t) {
  for (const { rid, z } of zcAll()) {
    const t0 = zcT0(z); if (t0 == null || t < t0 - (z.ch || 0) - 1e-6) continue;
    const col = z.col || ZC_COLS[0], R = Math.max(4, z.r || W * 0.03);
    if (t < t0) { const h = zcHand(rid, z.side || 'R', t); if (h) { const u = clamp(1 - (t0 - t) / Math.max(0.05, z.ch || 0.5), 0, 1); zcGlow(ctx, h.x, h.y, R * h.s * (0.3 + 0.7 * u), col, 0.5 + 0.5 * u); } continue; }
    const r = zcSolve(rid, z); if (!r) continue;
    const tau = t - t0, P = r.path, end = r.stop ? r.stop.tau : P.dur, st = stgOf(S.frames[zcIdx(t).i]) || P.st;   // cả vệt lẫn chỗ lóe nhìn qua máy LÚC NÀY
    if (tau <= end) { for (let k = 4; k >= 0; k--) { const tt = tau - k * 0.025; if (tt < 0) continue; const a = zcAt(P, tt / P.dur), q = c3World(st, a.X, a.Z, a.H); if (!q.near) zcGlow(ctx, q.x, q.y, R * q.s * (1 - k * 0.15), col, k ? 0.35 - k * 0.06 : 1); } }
    else if (r.stop && tau < end + ZC_FL) { const w = r.stop.world, q = c3World(st, w.X, w.Z, w.H); if (!q.near) zcFlash(ctx, r.stop.kind, q, (tau - end) / ZC_FL, R * q.s, col); }
  }
}
function zcDraw(ctx, i, tIn) { if (!S.pp || !S.pp.parts.some(p => p.zc)) return; const T = frameStartTimes(); zcDrawAt(ctx, (T[i] || 0) + (tIn || 0)); }
/* --- giao diện: Thuộc tính → Layer của người đứng trên sân khấu --- */
function zcPeople(rid) { const f = curFrame(), st = stgOf(f); return st && st.on ? Object.keys(st.on).filter(id => id !== rid && ppPart(id) && !ppPart(id).ob && !ppPart(id).parent) : []; }
async function zcDialog(rid, id) {
  const root = ppPart(rid); if (!root) return;
  if (!stgHas(curFrame(), rid)) { toast('Cho nhân vật đứng trên 🏟 sân khấu trước'); return; }
  const old = zcList(root).find(x => x.id === id), z = old ? { ...old, re: { ...(old.re || {}) } } : { id: newId(), at: curFrame().id, ms: 0, ch: 0.5, side: 'R', tg: null, dir: 1, da: (c3Of(curFrame()) || { a: 0 }).a, sp: W * 1.2, r: W * 0.03, col: ZC_COLS[0], re: {}, pierce: false, v: 0.8, seed: 1 };
  const ppl = zcPeople(rid), aim = { v: z.tgId ? zcShown(curFrame(), z.tgId) : '' }, camA = () => { const c = c3Of(S.frames[Math.max(0, S.frames.findIndex(f => f.id === z.at))]); return c ? c.a : 0; }, sd = z.dir * (Math.cos(((z.da || 0) - camA()) * DEG) < 0 ? -1 : 1);   // sd = hướng nhìn thấy trên khung lúc phóng
  const chip = (attr, val, label, on, grp) => `<button class="chip${on ? ' on' : ''}" data-${attr}="${val}" role="radio" aria-label="${grp}: ${label}">${label}</button>`;
  const v = await modal({ title: old ? '🔮 Sửa chưởng' : '🔮 Phóng chưởng', html: `<div class="lbl" style="margin-bottom:6px">Tụ sáng ở tay, phóng từ frame này. Chưởng bay thẳng, không theo tay nữa.</div>
<div class="lbl">Tay:</div><div class="grp" role="radiogroup" aria-label="Tay" style="gap:6px;margin:4px 0 8px">${chip('zcs', 'R', 'Tay phải', z.side === 'R', 'Tay')}${chip('zcs', 'L', 'Tay trái', z.side === 'L', 'Tay')}</div>
<div class="lbl">Bay về:</div><div class="grp" role="radiogroup" aria-label="Bay về" style="gap:6px;margin:4px 0 8px;flex-wrap:wrap">${chip('zcd', '1', '→ Phía phải', !z.tgId && sd > 0, 'Bay về')}${chip('zcd', '-1', '← Phía trái', !z.tgId && sd < 0, 'Bay về')}${ppl.map(pid => chip('zct', pid, '🎯 ' + escHtml(lyrName(ppPart(pid))), aim.v === pid, 'Bay về')).join('')}</div>
<div class="lbl">Tốc độ:</div><div class="grp" role="radiogroup" aria-label="Tốc độ" style="gap:6px;margin:4px 0 8px">${[[0.7, 'Chậm'], [1.2, 'Vừa'], [2, 'Nhanh']].map(([k, l]) => chip('zcv', k, l, Math.abs(z.sp / W - k) < 0.05, 'Tốc độ')).join('')}</div>
${ppl.map(pid => `<div class="lbl">${escHtml(lyrName(ppPart(pid)))}:</div><div class="grp" role="radiogroup" aria-label="Phản ứng của ${escHtml(lyrName(ppPart(pid)))}" style="gap:6px;margin:4px 0 8px">${Object.keys(ZC_KINDS).map(k => chip('zcr-' + pid, k, ZC_KINDS[k], zcRe(z, pid) === k, 'Phản ứng')).join('')}</div>`).join('')}
<label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="zcPierce" style="width:22px;height:22px" aria-label="Chưởng xuyên qua trúc"${z.pierce ? ' checked' : ''}> Xuyên qua trúc (gãy cả các cây phía sau)</label>`,
    onOpen: ov => {
      const grp = (attr, fn) => ov.querySelectorAll(`[data-${attr}]`).forEach(b => b.addEventListener('click', () => { fn(b.getAttribute('data-' + attr)); ov.querySelectorAll(`[data-${attr}]`).forEach(c => c.classList.toggle('on', c === b)); }));
      grp('zcs', x => { z.side = x; }); grp('zcv', x => { z.sp = W * +x; });
      const aimBtns = () => ov.querySelectorAll('[data-zcd],[data-zct]');
      aimBtns().forEach(b => b.addEventListener('click', () => { aimBtns().forEach(c => c.classList.toggle('on', c === b)); if (b.dataset.zct) aim.v = b.dataset.zct; else { aim.v = ''; z.dir = +b.dataset.zcd; z.da = camA(); } }));
      ppl.forEach(pid => grp('zcr-' + pid, x => { z.re[pid] = x; }));
      ov.querySelector('#zcPierce').addEventListener('change', e => { z.pierce = e.target.checked; });
    },
    buttons: [...(old ? [{ label: '🗑 Bỏ chưởng', value: 'del' }] : []), { label: 'Huỷ', value: null }, { label: '🔮 Phóng', value: 'ok', primary: true }] });
  if (v === 'del') { await zcRemove(rid, z.id); return; }
  if (v !== 'ok') return;
  z.tgId = aim.v || null; z.tg = null;
  if (z.tgId) { const t0 = zcT0(z), P = t0 != null && zcPose(t0), st = P && stgOf(P.f), g = P && STG_ON.get(P.M), tid = P && zcShown(P.f, z.tgId), ft = g && g.get(tid), b = P && zcBox(tid, P.M, P.pose), h = zcHand(rid, z.side, t0);
    if (st && ft && b && h) { const w = c3Unview(st, (b[0] + b[2]) / 2, h.y, stgD() / ft.s); z.tg = { X: w.X, Z: w.Z, H: h.H }; z.dir = Math.sign(z.tg.X - h.X) || 1; z.da = 0; } }
  const r = await zcSet(rid, z);
  if (!r) { toast('Không tìm thấy cẳng tay để phóng chưởng'); return; }
  const n = r.ev.length, note = vhNote(); toast((n ? r.ev.map(e => ({ hit: '💥 trúng', block: '🛡 đỡ', dodge: '💨 né', break: '🎋 gãy' }[e.kind] + ' ' + lyrName(ppPart(e.targetId)))).join(' · ') : '🔮 Chưởng bay ra ngoài khung, không chạm gì') + note, note ? 6000 : 4000);
  playRangeOnce = [S.cur, S.frames.length - 1]; startPlay();
}
function zcRows(s) {
  const p = s.p; if (!p || p.parent || p.ob || !S.pp.parts.some(q => (ppCharOf(q) || q.id) === p.id && /^fore/.test(q.role || ''))) return [];
  const L = zcList(p), evs = L.length ? zcEvents() : [], tag = id => evs.filter(e => e.blast === id).map(e => ({ hit: '💥', block: '🛡', dodge: '💨', break: '🎋' }[e.kind])).join('');
  return [{ k: 'zc', label: '🔮 Chưởng', type: 'btn', get: () => L.length, on: !!L.length, text: () => (L.length ? `${L.length} chưởng · ＋ Phóng thêm…` : 'Phóng chưởng…'), run: () => zcDialog(p.id) },
    ...L.map((z, k) => { const i = S.frames.findIndex(f => f.id === z.at); return { k: 'zc' + k, label: `  🔮 ${k + 1}`, type: 'btn', get: () => 0, text: () => (i < 0 ? 'Mất frame phóng' : `Frame ${i + 1} + ${z.ms || 0} ms ${tag(z.id)} · Sửa…`), run: () => zcDialog(p.id, z.id) }; })];
}
