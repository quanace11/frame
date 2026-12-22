/* ===== 🔄 Góc nhân vật: 1 nhân vật logic = nhiều góc nhìn, mỗi góc 1 bộ xương 2D riêng (R1, docs/rig-r1.md) =====
   Mỗi góc là 1 layer nhân vật ghép đầy đủ (làm ở 🦴 Xưởng, ✂ Cắt, 🧍 Kho…): hình, cây cha con, khớp, giới hạn góc, thứ tự
   mảnh, số mảnh, hình thay thế đều của riêng nó. Các góc nối với nhau qua mảnh gốc: p.vw = {g, k, name, mirror}
   (g = id nhân vật logic, k = khoá góc trong VW_KINDS, name = tên nhân vật, mirror = cho dùng hình lật ngang; thiếu = dự án
   cũ = có), lưu qua ppPartMeta. Mỗi frame chỉ 1 góc của nhóm hiện (lip.off).
   Quy ước góc (VW_ANGLES): 0° = mặt nhìn về phía người xem; góc TĂNG khi nhân vật quay mặt sang PHẢI MÀN HÌNH
   (90° = nghiêng, mặt nhìn sang phải màn hình; 180° = lưng về phía người xem; 270° = mặt nhìn sang trái màn hình).
   Đổi góc (vwSwitch → vwCarry): góc mới đứng đúng chỗ bàn chân góc cũ. Frame mà góc mới đã có keyframe dáng riêng thì GIỮ
   dáng đó (vwOwn); còn lại dựng dáng theo hướng tay chân đang thấy trên màn hình, tính trên khớp của chính góc mới (không
   chép góc xoay / toạ độ của xương góc khác). Frame ngoài đoạn đổi không đổi hình (vwGuard). 1 bước undo (ppSnapStep). */
const VW_KINDS = { front: '🧍 Chính diện', q34R: 'Chếch trước ▶', sideR: 'Nghiêng ▶', rearR: 'Chếch sau ▶', back: '🔙 Sau lưng', rearL: '◀ Chếch sau', sideL: '◀ Nghiêng', q34L: '◀ Chếch trước', rear: '¾ Sau (cũ)', high: 'Từ trên', low: 'Từ dưới' };
const VW_LONG = { front: 'Chính diện (0°)', q34R: 'Chếch trước, quay phải (45°)', sideR: 'Nghiêng, quay phải (90°)', rearR: 'Chếch sau, quay phải (135°)', back: 'Sau lưng (180°)', rearL: 'Chếch sau, quay trái (225°)', sideL: 'Nghiêng, quay trái (270°)', q34L: 'Chếch trước, quay trái (315°)', rear: '3/4 sau (góc cũ)', high: 'Nhìn từ trên', low: 'Nhìn từ dưới' };
const VW_ANGLES = Object.freeze({ 0: 'front', 45: 'q34R', 90: 'sideR', 135: 'rearR', 180: 'back', 225: 'rearL', 270: 'sideL', 315: 'q34L' });
const VW_CONV = '0° = mặt nhìn về phía người xem. Góc tăng khi nhân vật quay mặt sang PHẢI màn hình: 90° nhìn sang phải, 180° quay lưng, 270° nhìn sang trái.';
// chỉ nhận số (không nhận null, '', true… vì Number() đổi chúng thành 0 / 1)
const vwKindForAngle = angle => (typeof angle === 'number' && Object.prototype.hasOwnProperty.call(VW_ANGLES, angle) ? VW_ANGLES[angle] : null);
const vwAngleOf = kind => { const a = Object.keys(VW_ANGLES).find(k => VW_ANGLES[k] === kind); return a == null ? null : +a; };
const VW_MIRROR = { q34L: 'q34R', q34R: 'q34L', sideL: 'sideR', sideR: 'sideL', rearL: 'rearR', rearR: 'rearL' };
const VW = { scope: 'from', keep: true };   // lựa chọn của người dùng trong phiên: đổi 'from' / 'frame', giữ dáng riêng
const VW_ROLES = ['armL', 'armR', 'legL', 'legR', 'foreL', 'foreR', 'shinL', 'shinR'];
function vwRootOf(rid) { const p = rid && ppPart(rid); return p ? ppPart(ppCharOf(p) || p.id) : null; }
function vwGroup(rid) { const r = vwRootOf(rid); if (!r || !r.vw) return r ? [r] : []; return ppRoots().filter(q => q.vw && q.vw.g === r.vw.g); }
// kind → {rid, fl}: a view that exists, or the mirror of one (shown flipped)
function vwMirrorOn(group) {
  const setting = group.find(r => r.vw && typeof r.vw.mirror === 'boolean');
  return setting ? setting.vw.mirror : true;   // dự án cũ (không có trường này) vẫn tự lật như trước
}
function vwAvail(group) {
  const out = {};
  for (const r of group) if (r.vw && !out[r.vw.k]) out[r.vw.k] = { rid: r.id, fl: false };
  if (vwMirrorOn(group)) for (const k of Object.keys(VW_MIRROR)) if (!out[k] && out[VW_MIRROR[k]] && !out[VW_MIRROR[k]].fl) out[k] = { rid: out[VW_MIRROR[k]].rid, fl: true };
  return out;
}
const vwOn = (f, r) => !r.lh && !ppOffAt(f, r.id);
// the view of the group that shows on frame f (the selected one first)
function vwShown(f, group) { const sel = vwRootOf(ppSel); if (sel && group.includes(sel) && vwOn(f, sel)) return sel; return group.find(r => vwOn(f, r)) || null; }
function vwKindOn(f, r) { const k = r.vw ? r.vw.k : 'front', fl = !!(f.pp && f.pp[r.id] && f.pp[r.id].fl); return fl && VW_MIRROR[k] ? VW_MIRROR[k] : k; }
// pose of frame f with the 〰 path but without the hiding (a hidden view must still be measured)
const vwPose = f => (f.lip && f.lip.mv ? ppApplyMv(f.pp || {}, f.lip.mv) : f.pp) || {};
// box of a character in world space: feet = bottom-middle, h = height
function vwBox(f, rid) {
  const P = vwPose(f), M = ppMats(P); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of lyrParts(rid)) {
    if (!p.c) continue; const im = ppImg(p, P[p.id]);
    for (const [x, y] of [[im.x, im.y], [im.x + im.c.width, im.y], [im.x, im.y + im.c.height], [im.x + im.c.width, im.y + im.c.height]]) {
      const w = mApply(M[p.id], x, y); x0 = Math.min(x0, w.x); y0 = Math.min(y0, w.y); x1 = Math.max(x1, w.x); y1 = Math.max(y1, w.y);
    }
  }
  return x0 === Infinity ? null : { x: (x0 + x1) / 2, y: y1, h: y1 - y0 };
}
const vwDet = m => m[0] * m[3] - m[1] * m[2] < 0 ? -1 : 1;
// screen angles of the arms/legs, lean (root r) and tilt of head/torso (relative turn × mirror sign of the parent)
function vwMeasure(f, rid) {
  const P = vwPose(f), M = ppMats(P), parts = lyrParts(rid), out = { abs: {}, rel: {} };
  for (const role of VW_ROLES) { const p = parts.find(q => q.role === role); if (!p) continue; const a = mApply(M[p.id], p.px, p.py), t = ppTipOf(p), b = mApply(M[p.id], t.x, t.y); out.abs[role] = Math.atan2(b.y - a.y, b.x - a.x); }
  for (const role of ['torso', 'head']) { const p = parts.find(q => q.role === role && q.parent); if (p && P[p.id] && P[p.id].r) out.rel[role] = P[p.id].r * vwDet(M[p.parent]); }
  const q = P[rid] || {}; out.r = q.r || 0; out.sx = ppSv(q.sx); out.sy = ppSv(q.sy); out.gh = q.gh; out.ce = q.ce;
  return out;
}
// put view T on frame g in the measured pose m; k = T's size / the old view's size (kept for the whole run)
function vwPut(g, T, m, fl, k, feet) {
  const parts = lyrParts(T.id), old = g.pp || {}; g.pp = { ...old };
  for (const p of parts) { const o = old[p.id] || {}, q = {}; if (o.v) q.v = o.v; if (o.sw) q.sw = { ...o.sw }; if (p.id !== T.id && o.h) q.h = o.h; if (Object.keys(q).length) g.pp[p.id] = q; else delete g.pp[p.id]; }
  const rq = ppQ(g, T.id); if (fl) rq.fl = true; if (m.r) rq.r = m.r; if (m.gh) rq.gh = m.gh; if (m.ce) rq.ce = m.ce;
  { if (Math.abs(m.sx * k - 1) > 1e-4) rq.sx = m.sx * k; if (Math.abs(m.sy * k - 1) > 1e-4) rq.sy = m.sy * k; }
  for (const role of ['torso', 'head']) { const p = parts.find(q => q.role === role && q.parent); if (p && m.rel[role]) ppQ(g, p.id).r = m.rel[role] * vwDet(ppMats(vwPose(g))[p.parent]); }
  for (const role of VW_ROLES) {   // parents first (VW_ROLES order), so a forearm is turned after its arm
    if (m.abs[role] == null) continue; const p = parts.find(q => q.role === role); if (!p) continue;
    const M = ppMats(vwPose(g)), a = mApply(M[p.id], p.px, p.py), t = ppTipOf(p), b = mApply(M[p.id], t.x, t.y);
    const dd = wrapRad(m.abs[role] - Math.atan2(b.y - a.y, b.x - a.x)); if (Math.abs(dd) < 1e-5) continue;
    const q = ppQ(g, p.id); q.r = (q.r || 0) + dd / DEG * vwDet(M[p.id]);   // mirrored: a local turn goes the other way on screen
  }
  const b = feet && vwStand(g, T.id); if (b) { rq.dx = (rq.dx || 0) + feet.x - b.x; rq.dy = (rq.dy || 0) + feet.y - b.y; }
  rq.vm = vwSig(g, T.id);   // dấu: dáng này do app dựng, chưa ai sửa tay
}
// chữ ký dáng của góc rid ở frame g (góc, dời, cỡ, độ sâu, xương mềm): còn đúng dấu vm = app dựng, khác = người dùng đã sửa
function vwSig(g, rid) {
  const n = v => Math.round((v || 0) * 100) / 100;
  return lyrParts(rid).map(p => { const q = (g.pp && g.pp[p.id]) || {}; return p.id === rid ? [n(q.r)] : [n(q.r), n(q.dx), n(q.dy), n(q.sx == null ? 1 : q.sx), n(q.sy == null ? 1 : q.sy), n(q.pz), q.b ? JSON.stringify(q.b) : '']; }).join('|');
}
// góc T có dáng riêng ở frame g: là keyframe của nó, có mảnh con đã tạo dáng, và không phải dáng app vừa dựng
function vwOwn(g, T) {
  if (!g.pp || !ppLayerKey(g, T.id)) return false;
  const posed = lyrParts(T.id).some(p => { const q = p.id !== T.id && g.pp[p.id]; return q && (Math.abs(q.r || 0) > 0.05 || Math.abs(q.dx || 0) > 0.05 || Math.abs(q.dy || 0) > 0.05 || Math.abs(ppSv(q.sx) - 1) > 1e-3 || Math.abs(ppSv(q.sy) - 1) > 1e-3 || q.pz || (q.b && Object.keys(q.b).length)); });
  return posed && (g.pp[T.id] || {}).vm !== vwSig(g, T.id);
}
// chỗ đứng để giữ khi 2 góc khác dáng: giữa 2 bàn chân (tay giơ không làm lệch), không có ống chân thì giữa đáy khung
function vwStand(f, rid) {
  const b = vwBox(f, rid), P = vwPose(f), M = ppMats(P), ft = lyrParts(rid).filter(p => /^shin[LR]$/.test(p.role) && M[p.id]).map(p => { const t = ppTipOf(p); return mApply(M[p.id], t.x, t.y); });
  return b && ft.length ? { x: ft.reduce((s, q) => s + q.x, 0) / ft.length, y: b.y, h: b.h } : b;
}
// cao của góc lúc nghỉ (dáng gốc, cỡ 1): so cỡ 2 góc mà không phụ thuộc đang cúi hay giơ tay
const vwRestH = rid => { const b = vwBox({ pp: {} }, rid); return b ? b.h : 1; };
// góc T hiện đúng dáng riêng đã lưu ở frame g: giữ tay chân, nghiêng, cỡ (trừ khi lệch cỡ > 15% so với góc cũ), chỉ dời gốc tới chỗ đang đứng
function vwPlace(g, T, m, Srid, stand) {
  g.pp = { ...g.pp, [T.id]: { ...(g.pp[T.id] || {}) } }; const rq = g.pp[T.id];
  if (m.gh) rq.gh = m.gh; else delete rq.gh;
  if (m.ce && !rq.ce) rq.ce = m.ce;
  const k = Math.abs(m.sy) * vwRestH(Srid) / Math.max(1e-3, Math.abs(ppSv(rq.sy)) * vwRestH(T.id));
  if (Math.abs(Math.log(k)) > 0.15) { rq.sx = ppSv(rq.sx) * k; rq.sy = ppSv(rq.sy) * k; }
  const b = stand && vwStand(g, T.id); if (b) { rq.dx = (rq.dx || 0) + stand.x - b.x; rq.dy = (rq.dy || 0) + stand.y - b.y; }
}
// frames the new view takes over: ☑ selection, or from frame i0 while the old view keeps showing
function vwRun(Sr, i0) {
  if (mselOn && msel.size) return S.frames.map((f, i) => msel.has(f.id) ? i : -1).filter(i => i >= 0 && vwOn(S.frames[i], Sr));
  return vwFrom(Sr, i0);
}
// đoạn liền nhau từ frame i0 mà góc Sr còn hiện (hình lật ngang tính là góc khác): "từ đây về sau" dừng ở lần đổi góc đã đặt sau đó
function vwFrom(Sr, i0) { const out = [], k = vwKindOn(S.frames[i0], Sr); for (let i = i0; i < S.frames.length && vwOn(S.frames[i], Sr) && vwKindOn(S.frames[i], Sr) === k; i++) out.push(i); return out; }
// layer 🎯 / 🥢 đang bám vào một mảnh của góc rid ở frame f (đạo cụ trong tay, mũ trên đầu…)
function vwHung(f, rid) {
  const mine = new Set(lyrParts(rid).map(p => p.id)), P = f.pp || {};
  return S.pp.parts.filter(q => { if (mine.has(q.id) || !tgOn(q, P)) return false; const vt = !P[q.id]?.tgh && P[q.id]?.viewTarget; return mine.has(vt && ppPart(vt) ? vt : tgOf(q, P).id); });
}
// biểu cảm, nhép miệng, sân khấu, bóng / viền và đồ đang cầm chuyển từ góc source sang góc target ở frame f.
// M0 = ma trận mọi mảnh trước khi đổi; own = target giữ dáng riêng (chỉ điền hình còn thiếu, không đè)
function vwTransfer(f, source, target, M0, hung, own) {
  const from = lyrParts(source.id), to = lyrParts(target.id), pair = p => p.role && p.role !== 'other' ? to.find(x => x.role === p.role) : null;
  const lip = { ...(f.lip || {}) };
  for (const p of from) {
    const q = pair(p); if (!q) continue;
    const v = f.pp[p.id]?.v || 0, alt = p.alts?.[v - 1], face = p.role === 'eyes' || p.role === 'mouth';
    const ix = alt ? (q.alts || []).findIndex(a => (alt.ak && alt.ak === a.ak) || (alt.name && a.name === alt.name)) : -1;
    if (!own || f.pp[q.id]?.v == null) {
      if (ix >= 0) ppQ(f, q.id).v = ix + 1;   // cùng tên / cùng hình Kho: chắc chắn đúng biểu cảm
      else if (face && (!v || (q.alts || []).length >= v)) ppQ(f, q.id).v = v;
    }
    if (face) {
      for (const k of p.role === 'eyes' ? ['eb'] : ['m', 'ma']) if (lip[k] && p.id in lip[k]) lip[k] = { ...lip[k], [q.id]: lip[k][p.id] };
      if (lip.pid === p.id) lip.pid = q.id;
    }
  }
  if (lip.nb && lip.nb[source.id]) lip.nb = { ...lip.nb, [target.id]: lip.nb[source.id] };   // 🌑 bóng / ⬜ viền
  if (lip.stg && lip.stg.on && lip.stg.on[source.id]) {   // 🏟 góc mới đứng trên sàn thay góc cũ
    const on = { ...lip.stg.on, [target.id]: 1 }; delete on[source.id];
    lip.stg = { ...lip.stg, on, ...(lip.stg.ns && lip.stg.ns[source.id] ? { ns: { ...lip.stg.ns, [target.id]: 1 } } : {}) };
  }
  f.lip = Object.keys(lip).length ? lip : null;
  if (!hung.length) return;
  const M = ppMats(vwPose(f));
  for (const q of hung) {
    const tg = tgOf(q, f.pp), vt = !f.pp[q.id]?.tgh && f.pp[q.id]?.viewTarget, p = ppPart(vt && ppPart(vt) ? vt : tg.id), t = p && pair(p); if (!t || tgUnder(t.id, q.id)) continue;
    const old = f.pp[q.id] || {};
    if (tg.k !== 'both') { f.pp[q.id] = { ...old, viewTarget: t.id }; continue; }
    // 🔗 cầm chặt: đồ giữ hướng và chỗ cầm trên màn hình, đo lại theo khớp của bàn tay mới
    const ends = (x, Mx) => { const e = ppTipOf(x), a = mApply(Mx, x.px, x.py), b = mApply(Mx, e.x, e.y); return { b, r: Math.atan2(b.y - a.y, b.x - a.x) }; };
    const A = ends(p, M0[p.id]), B = ends(t, M[t.id]);
    const G = mMul(mMul(mT(B.b.x, B.b.y), mR(p.role === 'torso' || p.role === 'head' ? 0 : wrapRad(B.r - A.r))), mT(-A.b.x, -A.b.y));
    const nq = { ...old, tgh: { ...(old.tgh || {}), id: t.id, rel: mMul(mInv(M[t.id]), mMul(G, M0[q.id])) } }; delete nq.viewTarget;
    f.pp[q.id] = nq;
  }
}
// góc T thay góc Sr ở các frame trong danh sách. keep = góc đã có dáng riêng thì giữ. Trả {own: [chỉ số frame giữ dáng riêng]}.
// Chỉ đổi dữ liệu của các frame đưa vào (dùng được cho frame nháp khi xem trước)
function vwCarry(list, Sr, T, fl, keep) {
  const k = T === Sr ? 1 : vwRestH(Sr.id) / Math.max(1, vwRestH(T.id)), own = [];   // cùng chiều cao lúc đứng thẳng: đổi góc ở lần nào cũng ra 1 cỡ
  list.forEach((g, n) => {
    const m = vwMeasure(g, Sr.id), stand = vwStand(g, Sr.id), key = ppLayerKey(g, Sr.id), M0 = ppMats(vwPose(g)), hung = T === Sr ? [] : vwHung(g, Sr.id);
    const mine = T !== Sr && keep && vwOwn(g, T); if (mine) own.push(n);
    if (T !== Sr) {
      const l = g.lip; if (l && l.mv && (l.mv[Sr.id] || l.mv[T.id])) { const mv = { ...l.mv }; if (mv[Sr.id]) mv[T.id] = { ...mv[Sr.id] }; else delete mv[T.id]; g.lip = { ...l, mv }; }
      if (!mine && g.ppE && g.ppE[Sr.id] !== undefined) g.ppE = { ...g.ppE, [T.id]: g.ppE[Sr.id] };
    }
    if (mine) { vwPlace(g, T, m, Sr.id, stand); if (fl) g.pp[T.id].fl = true; else delete g.pp[T.id].fl; }
    else vwPut(g, T, m, fl, k, stand);
    if (T !== Sr) vwTransfer(g, Sr, T, M0, hung, mine);
    ppLayerSetKey(g, T.id, mine || key || n === 0 || n === list.length - 1);
    if (hung.length) for (const q of hung) { const rid = ppCharOf(q) || q.id; if (n === 0) ppLayerSetKey(g, rid, true); }
    if (T !== Sr) { ppOffSet(g, T.id, 0); ppOffSet(g, Sr.id, 1); }
  });
  return { own };
}
// chạy fn rồi giữ nguyên hình của các layer rids ở mọi frame NGOÀI đoạn đổi: keyframe mới làm frame tự chuyển bên ngoài
// đổi dáng thì trả dáng cũ và ghi thành keyframe. all = kể cả frame layer đang ẩn (đạo cụ)
function vwGuard(fr, rids, T, fn) {
  const inside = new Set(fr), keep = [], pick = (f, rid) => JSON.stringify(lyrParts(rid).map(p => (f.pp && f.pp[p.id]) || null));
  S.frames.forEach((f, i) => { if (!inside.has(i)) for (const rid of rids) if (rid !== T.id || vwOn(f, T)) keep.push([f, rid, pick(f, rid)]); });
  const out = fn(); ppRetween(); let n = 0;
  for (const [f, rid, was] of keep) if (pick(f, rid) !== was) {
    const old = JSON.parse(was); f.pp = { ...f.pp }; lyrParts(rid).forEach((p, j) => { if (old[j]) f.pp[p.id] = old[j]; else delete f.pp[p.id]; });
    ppLayerSetKey(f, rid, true); f.ver++; queueThumbFor(f); n++;
  }
  if (n) ppRetween();
  return out;
}
// frame nào bị đổi: opts.frameIds (id) · opts.scope 'frame' / 'from' · không ghi gì = ☑ Chọn nhiều, không thì từ đây về sau
function vwFrames(Sr, i0, opts = {}) {
  if (Array.isArray(opts.frameIds)) return opts.frameIds.map(id => S.frames.findIndex(f => f.id === id)).filter(i => i >= 0 && vwOn(S.frames[i], Sr)).sort((a, b) => a - b);
  if (opts.scope === 'frame') return vwOn(S.frames[i0], Sr) ? [i0] : [];
  return opts.scope === 'from' ? vwFrom(Sr, i0) : vwRun(Sr, i0);
}
// làm góc T thay góc Sr ở các frame fr, trong 1 ppSnapStep có sẵn
function vwDo(fr, Sr, T, fl, keep) {
  const list = fr.map(i => S.frames[i]), hung = new Set(list.flatMap(f => vwHung(f, Sr.id)).map(q => ppCharOf(q) || q.id));
  const r = vwGuard(fr, [T.id, ...hung], T, () => vwCarry(list, Sr, T, fl, keep));
  for (const g of list) { g.ver++; markEdited(g); queueThumbFor(g); }
  return r;
}
async function vwSwitch(kind, rid, opts = {}) {
  const group = vwGroup(rid || ppSel), i0 = Number.isInteger(opts.frameIndex) ? opts.frameIndex : S.cur, f0 = S.frames[i0];
  if (!f0) { toast('Frame không hợp lệ'); return false; }
  const Sr = group.length && group[0].vw ? vwShown(f0, group) : null;
  if (!Sr) { toast(group.length && group[0].vw ? 'Nhân vật đang ẩn ở frame này: bấm 👁 Hiện ở frame này trước' : 'Nhân vật chưa có góc nhìn khác: Menu → Nhân vật → Góc nhân vật', 4000); return false; }
  const A = vwAvail(group)[kind]; if (!A) { toast('Chưa có góc này: thêm ở 🔄 Góc nhân vật', 3000); return false; }
  const T = ppPart(A.rid);
  if (T === Sr && vwKindOn(f0, Sr) === kind) { toast('Đang ở góc này rồi'); return false; }
  if (playing) stopPlay();
  const fr = vwFrames(Sr, i0, opts); if (!fr.length) { toast('Không có frame phù hợp để đổi góc'); return false; }
  let r = null; const keep = opts.pose !== 'match';
  await ppSnapStep(() => { r = vwDo(fr, Sr, T, A.fl, keep); });
  if (fr.includes(S.cur)) ppSel = T.id;
  ppSyncBar(); lyrSync(); requestRender();
  toast(`🔄 ${VW_LONG[kind]}: ${fr.length === 1 ? 'chỉ frame ' + (fr[0] + 1) : `frame ${fr[0] + 1}–${fr[fr.length - 1] + 1}`}. ${r.own.length ? `Giữ dáng riêng của góc này ở ${r.own.length} frame` : 'Tay chân giữ hướng, đứng đúng chỗ cũ'}. ↶ Hoàn tác nếu lỡ tay`, 3000);
  return true;
}
// hiện 1 góc ở frame f thì các góc khác của cùng nhân vật ẩn đi (👁 / 📍 Hiện ở…): các bước undo
function vwHideOthers(f, rid) { const r = ppPart(rid); return r && r.vw ? vwGroup(rid).filter(q => q.id !== rid && vwOn(f, q)).flatMap(q => ppOffSet(f, q.id, 1)) : []; }
function vwScopeLabel() { return mselOn && msel.size ? `☑ ${msel.size} frame đã chọn` : VW.scope === 'frame' ? '▣ Chỉ frame này' : '↦ Từ đây về sau'; }
const vwUiOpts = () => ({ ...(mselOn && msel.size ? {} : { scope: VW.scope }), pose: VW.keep ? 'auto' : 'match' });
function vwSync() {
  const row = document.getElementById('vwRow'); if (!row) return;
  const r = S.tool === 'puppet' ? vwRootOf(ppSel) : null, group = r && r.vw ? vwGroup(r.id) : [], av = vwAvail(group);
  if (Object.keys(av).length < 2) { row.style.display = 'none'; row.innerHTML = ''; return; }
  const f = curFrame(), sh = vwShown(f, group), cur = sh && vwKindOn(f, sh);
  row.style.display = '';
  row.innerHTML = '<span class="lbl"><b>🔄 Góc</b></span>' + Object.keys(VW_KINDS).filter(k => av[k]).map(k => `<button class="chip small${k === cur ? ' on' : ''}" data-vw="${k}" title="${VW_LONG[k]}${av[k].fl ? ' (hình lật ngang)' : ''}">${VW_KINDS[k]}${av[k].fl ? ' ⇋' : ''}</button>`).join('')
    + `<button class="chip small" id="vwScope" title="Đổi góc áp cho frame nào: chỉ frame đang xem, hoặc từ frame này tới lần đổi góc sau">${vwScopeLabel()}</button><button class="chip small" id="vwEdit" title="Góc nhân vật: thêm, thay, gỡ, xem trước từng góc">⚙ Góc…</button>`;
  row.querySelectorAll('[data-vw]').forEach(b => b.addEventListener('click', () => vwSwitch(b.dataset.vw, r.id, vwUiOpts())));
  row.querySelector('#vwScope').addEventListener('click', () => { if (mselOn && msel.size) { toast('Đang ☑ Chọn nhiều: đổi góc áp cho các frame đã chọn'); return; } VW.scope = VW.scope === 'frame' ? 'from' : 'frame'; vwSync(); });
  row.querySelector('#vwEdit').addEventListener('click', () => vwSetupDialog(r.id));
}

/* --- nối / gỡ góc --- */
// đặt lại cả nhóm: ok = {khoá góc: rootId | ''}. Góc không có trong ok thì gỡ (hình, khớp, dáng còn nguyên trên layer đó, chỗ đang
// hiện vẫn hiện). Góc mới vào nhóm thì ẩn ở chỗ góc cũ của nhóm đang hiện.
async function vwSetGroup(rid, ok, requestedName, requestedMirror) {
  const r = vwRootOf(rid); if (!r) return false;
  const before = vwGroup(r.id), prior = before.find(q => q.vw && typeof q.vw.mirror === 'boolean');
  const mirror = typeof requestedMirror === 'boolean' ? requestedMirror : prior ? prior.vw.mirror : !!r.vw;   // nhóm mới: chỉ lật khi người dùng cho phép
  const g = (r.vw && r.vw.g) || newId(), name = (typeof requestedName === 'string' && requestedName.trim()) || (r.vw && r.vw.name) || lyrName(r), used = new Set(Object.values(ok).filter(Boolean));
  const was = new Set(before.map(q => q.id));
  await ppSnapStep(() => vwApplyGroup(g, ok, { name, mirror }, used, was));
  ppSyncBar(); lyrSync(true); return true;
}
function vwApplyGroup(g, ok, meta, used, was) {
  for (const q of ppRoots()) if (q.vw && q.vw.g === g && !used.has(q.id)) q.vw = null;
  const fresh = [];
  for (const [k, id] of Object.entries(ok)) { const q = id && ppPart(id); if (!q) continue; if (!was.has(q.id)) fresh.push(q); q.vw = { g, k, ...meta }; if (q.lh) q.lh = null; }
  const mem = ppRoots().filter(q => q.vw && q.vw.g === g), base = mem.find(q => was.has(q.id));
  if (base && fresh.length) {   // góc mới nằm cạnh các góc cũ trong thứ tự trước / sau và cùng độ sâu 🎥, để đổi góc không nhảy ra sau người khác
    const o = lyrOrder().filter(q => !fresh.includes(q)); o.splice(o.indexOf(base) + 1, 0, ...fresh); lyrApplyOrder(o);
    for (const q of fresh) if (base.zd && !q.zd) q.zd = base.zd;
  }
  for (const f of S.frames) {   // mỗi frame 1 góc: góc cũ đang hiện ở đó ở lại
    const on = mem.filter(q => vwOn(f, q)); if (on.length < 2) continue;
    const stay = on.find(q => was.has(q.id)) || on.find(q => q.vw.k === 'front') || on[0]; for (const q of on) if (q !== stay) ppOffSet(f, q.id, 1);
  }
  S.frames.forEach(f => { f.ver++; });
}
const vwMapOf = group => Object.fromEntries(group.filter(q => q.vw).map(q => [q.vw.k, q.id]));
// gỡ 1 góc khỏi nhân vật: layer của nó còn nguyên. Gỡ góc cuối cùng = nhóm hết
async function vwUnlink(rid) {
  const r = vwRootOf(rid); if (!r || !r.vw) return false;
  await ppSnapStep(() => { r.vw = null; });
  ppSyncBar(); lyrSync(true); return true;
}
// thay góc: layer mới đứng vào chỗ góc cũ ở mọi frame góc cũ đang hiện, layer cũ được gỡ khỏi nhóm và ẩn (không xoá)
async function vwReplace(oldRid, newRid) {
  const O = vwRootOf(oldRid), N = vwRootOf(newRid); if (!O || !O.vw || !N || N === O || N.vw) return false;
  await ppSnapStep(() => {
    const meta = O.vw, fr = S.frames.map((f, i) => (vwOn(f, O) ? i : -1)).filter(i => i >= 0); if (N.lh) N.lh = null;
    const o = lyrOrder().filter(q => q !== N); o.splice(o.indexOf(O) + 1, 0, N); lyrApplyOrder(o); if (O.zd && !N.zd) N.zd = O.zd;
    const fl = i => !!(S.frames[i].pp && S.frames[i].pp[O.id] && S.frames[i].pp[O.id].fl);
    for (const want of [false, true]) { const part = fr.filter(i => fl(i) === want); if (part.length) vwDo(part, O, N, want, true); }   // chỗ đang dùng hình lật thì vẫn lật
    S.frames.forEach((f, i) => { if (!fr.includes(i)) ppOffSet(f, N.id, 1); });
    N.vw = { ...meta }; O.vw = null;
  });
  if (vwRootOf(ppSel) === O) ppSel = N.id;
  ppSyncBar(); lyrSync(true); return true;
}
// đổi tên / cho lật ngang: ghi trên mọi góc của nhóm
async function vwMeta(group, patch) { await ppSnapStep(() => group.forEach(q => { q.vw = { ...q.vw, ...patch }; })); lyrSync(true); ppSyncBar(); }

/* --- kiểm tra dữ liệu của nhân vật logic: [{code, level: 'warn' | 'info', kind?, rootId?, text, …}] --- */
function vwCheck(group) {
  const out = [], add = (code, level, text, x) => out.push({ code, level, text, ...x });
  for (const r of group) {
    const parts = lyrParts(r.id), x = { kind: r.vw.k, rootId: r.id }, nm = VW_LONG[r.vw.k], roles = parts.map(p => p.role).filter(q => q && q !== 'other');
    const noPic = parts.filter(p => !p.c && !p.pinr).length; if (noPic) add('NO_IMAGE', 'warn', `${nm}: ${noPic} mảnh chưa có hình`, x);
    const miss = ['head', 'torso'].filter(q => !roles.includes(q)); if (miss.length) add('MISSING_ROLE', 'warn', `${nm}: chưa gán vai trò ${miss.map(q => PP_ROLES[q]).join(', ')}`, { ...x, roles: miss });
    if (!roles.some(q => VW_ROLES.includes(q))) add('NO_LIMB_ROLE', 'warn', `${nm}: chưa có vai trò tay / chân nên dáng không chuyển từ góc khác sang được`, x);
    const twice = [...new Set(roles.filter((q, i) => roles.indexOf(q) !== i))]; if (twice.length) add('DUPLICATE_ROLE', 'warn', `${nm}: ${twice.map(q => PP_ROLES[q]).join(', ')} có ở nhiều mảnh`, { ...x, roles: twice });
  }
  const kinds = group.map(r => r.vw.k), dup = kinds.find((k, i) => kinds.indexOf(k) !== i); if (dup) add('DUPLICATE_ANGLE', 'warn', `${VW_LONG[dup]}: có 2 layer cùng góc`, { kind: dup });
  const many = [], none = []; S.frames.forEach((f, i) => { const n = group.filter(r => vwOn(f, r)).length; if (n > 1) many.push(i); if (!n) none.push(i); });
  const at = a => (a.length > 4 ? a.slice(0, 4).map(i => i + 1).join(', ') + '…' : a.map(i => i + 1).join(', '));
  if (many.length) add('OVERLAP', 'warn', `Frame ${at(many)}: nhiều góc hiện chồng nhau`, { frameIds: many.map(i => S.frames[i].id) });
  if (none.length) add('HIDDEN', 'info', `Frame ${at(none)}: nhân vật không hiện góc nào`, { frameIds: none.map(i => S.frames[i].id) });
  return out;
}

/* --- hình xem trước --- */
// frame nháp: bản sao tư thế + lớp phủ của f (hình vẽ dùng chung), sửa thoải mái mà dự án không đổi
const vwDraft = f => ({ ...f, kind: 'draft', thumb: null, pp: ppClone(f.pp || {}), lip: f.lip ? JSON.parse(JSON.stringify(f.lip)) : null, ppK: f.ppK ? { ...f.ppK } : undefined, ppE: f.ppE ? { ...f.ppE } : undefined });
// cả frame i như sau khi đổi sang góc kind (không ghi gì vào dự án). kind null = frame như bây giờ
async function vwFrameShot(group, kind, i, pose, width) {
  const f = S.frames[i], b = bgOf(f); await ensureLoaded(f); if (b) await ensureLoaded(b);
  let g = f;
  if (kind) { const Sr = vwShown(f, group), A = vwAvail(group)[kind]; g = vwDraft(f); vwCarry([g], Sr, ppPart(A.rid), A.fl, pose !== 'match'); }
  const full = makeCanvas(W, H), x = full.getContext('2d');
  drawFrameBase(x, f, b, true); if (S.showPP) drawPuppet(x, g.pp, g.lip); if (S.showVec) drawVec(x, f.vec);
  if (width >= W) return full;
  const c = makeCanvas(Math.max(1, Math.round(width)), Math.max(1, Math.round(H * width / W))), y = c.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(full, 0, 0, c.width, c.height);   // vẽ đủ cỡ rồi mới thu nhỏ: nét không răng cưa
  return c;
}
// hình lúc nghỉ của 1 góc, có thể vẽ xương: chấm = khớp, đường = mảnh con nối về khớp mảnh cha
function vwRestShot(r, size, bones, fl) {
  const parts = charParts(r).filter(p => p.c), c = makeCanvas(size, size), x = c.getContext('2d'); if (!parts.length) return c;
  const x0 = Math.min(...parts.map(q => q.ox)), y0 = Math.min(...parts.map(q => q.oy)), x1 = Math.max(...parts.map(q => q.ox + q.c.width)), y1 = Math.max(...parts.map(q => q.oy + q.c.height)), k = Math.min(size / (x1 - x0), size / (y1 - y0)) * 0.94;
  if (fl) { x.translate(size, 0); x.scale(-1, 1); }
  x.translate(size / 2, size / 2); x.scale(k, k); x.translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
  for (const q of parts) x.drawImage(q.c, q.ox, q.oy);
  if (bones) {
    x.lineCap = 'round';
    for (const [col, w] of [['#fff', 5], ['#e0218a', 2.5]]) { x.strokeStyle = col; x.lineWidth = w / k; for (const q of parts) { const u = q.parent && ppPart(q.parent); if (u) { x.beginPath(); x.moveTo(u.px, u.py); x.lineTo(q.px, q.py); x.stroke(); } if (VW_ROLES.includes(q.role)) { const t = ppTipOf(q); x.beginPath(); x.moveTo(q.px, q.py); x.lineTo(t.x, t.y); x.stroke(); } } }
    for (const q of parts) { x.beginPath(); x.arc(q.px, q.py, 4.5 / k, 0, 7); x.fillStyle = q.parent ? '#00a884' : '#f5a400'; x.fill(); x.lineWidth = 1.5 / k; x.strokeStyle = '#fff'; x.stroke(); }
  }
  return c;
}
async function vwPreviewDialog(group, kind) {
  const A = vwAvail(group)[kind], r = A && ppPart(A.rid); if (!r) return null;
  const Sr = vwShown(curFrame(), group), can = Sr && !(Sr === r && vwKindOn(curFrame(), Sr) === kind), parts = lyrParts(r.id), lim = parts.filter(p => p.al).length, alts = parts.reduce((n, p) => n + (p.alts || []).length, 0);
  const now = can && await vwFrameShot(group, null, S.cur, null, 480), next = can && await vwFrameShot(group, kind, S.cur, VW.keep ? 'auto' : 'match', 480);
  return modal({ title: '👁 ' + VW_LONG[kind], html: `<p class="lbl">"${setEsc(lyrName(r))}" · ${parts.length} mảnh · ${lim} mảnh có giới hạn xoay · ${alts} hình thay thế${A.fl ? ' · <b>⇋ hình lật ngang</b>, kiểm tra chữ, vết sẹo, tay cầm đồ' : ''}</p>
<div class="vwShots"><figure class="vwBone"><figcaption>Bộ xương (● khớp)</figcaption></figure>${can ? `<figure class="vwNow"><figcaption>Frame ${S.cur + 1} bây giờ</figcaption></figure><figure class="vwNext"><figcaption>Sau khi đổi góc</figcaption></figure>` : ''}</div>`,
    buttons: [{ label: 'Đóng', value: null }, ...(can ? [{ label: `🔄 Dùng góc này (${vwScopeLabel()})`, primary: true, value: 'use' }] : [])],
    onOpen: ov => { ov.querySelector('.dlg').classList.add('vwDlg'); ov.querySelector('.vwBone').prepend(vwRestShot(r, 480, true, A.fl)); if (can) { ov.querySelector('.vwNow').prepend(now); ov.querySelector('.vwNext').prepend(next); } } });
}

/* --- bảng 🔄 Góc nhân vật: mỗi thao tác áp ngay = 1 bước hoàn tác --- */
// layer có thể làm góc: chưa thuộc nhân vật logic nào, không phải nền / hạt / đạo cụ / vật thể sân khấu
const vwLoose = () => lyrRoots().filter(q => !q.parent && !q.vw && !q.em && !q.bp && !q.prop && !q.ob);
const vwCharName = group => (group[0].vw && group[0].vw.name) || lyrName(group[0]);
// danh sách nhân vật logic: [[góc…], …]
function vwAll() { const m = new Map(); for (const r of ppRoots()) if (r.vw && r.vw.g) { if (!m.has(r.vw.g)) m.set(r.vw.g, []); m.get(r.vw.g).push(r); } return [...m.values()]; }
// chọn layer cho 1 góc: trả {rid} | {kho: 1} | null
function vwPickLayer(title) {
  const L = vwLoose();
  return modal({ title, html: `<p class="lbl">${L.length ? 'Chạm nhân vật ghép làm góc này. Hình, khớp và dáng của nó giữ nguyên.' : 'Dự án chưa có nhân vật ghép nào còn trống. Lấy từ Kho, hoặc tạo ở 🦴 Xưởng ghép xương rồi quay lại.'}</p><div class="vwGrid" id="vwPick">${L.map(q => `<button class="vwCard" data-vwp="${q.id}"><b>${setEsc(lyrName(q))}</b><small>${lyrParts(q.id).length} mảnh</small></button>`).join('')}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '🧍 Từ Kho nhân vật…', value: { kho: 1 } }],
    onOpen: (ov, close) => { ov.querySelector('.dlg').classList.add('vwDlg'); ov.querySelectorAll('[data-vwp]').forEach(b => { b.prepend(vwRestShot(ppPart(b.dataset.vwp), 192)); b.addEventListener('click', () => close({ rid: b.dataset.vwp })); }); } });
}
// nhân vật vừa lấy từ Kho (idMap: id trong kho → id mới): mảnh gốc dùng cho góc kind. Bản ghi nhiều góc thì chọn đúng góc đó
function vwKhoRoot(idMap, kind) {
  const ids = new Set(Object.values(idMap || {})), roots = ppRoots().filter(q => ids.has(q.id)); if (!roots.length) return null;
  const r = roots.find(q => q.vw && q.vw.k === kind) || roots[0], extra = roots.filter(q => q !== r);
  if (extra.length) { const gone = new Set(extra.flatMap(q => lyrParts(q.id).map(p => p.id))); S.pp.parts = S.pp.parts.filter(p => !gone.has(p.id)); for (const f of S.frames) for (const id of gone) if (f.pp) delete f.pp[id]; }
  r.vw = null; for (const f of S.frames) ppOffSet(f, r.id, 1);   // vwSetGroup / vwReplace quyết định chỗ hiện
  return r;
}
async function vwAssign(group, kind, rid, old) {
  if (old) return vwReplace(old, rid);
  return vwSetGroup(group[0].id, { ...vwMapOf(group), [kind]: rid });
}
async function vwSetupDialog(rid) {
  const roots = lyrRoots().filter(q => !q.parent);
  let r = vwRootOf(rid || ppSel) || (vwAll()[0] || [])[0] || vwLoose()[0]; if (!r || !roots.length) { toast('Chưa có nhân vật ghép: thêm từ 🧍 Kho nhân vật hoặc 🦴 Xưởng ghép xương trước', 3500); return; }
  for (;;) {   // mỗi thao tác xong thì mở lại bảng với dữ liệu mới
    if (!ppPart(r.id)) return;
    const act = await vwManager(r); if (!act) return;
    const group = vwGroup(r.id);
    if (act.who) { r = ppPart(act.who) || r; continue; }
    if (act.make) { await vwSetGroup(r.id, { [act.make.kind]: r.id }, act.make.name, false); toast(`🔄 Đã tạo nhân vật "${vwCharName(vwGroup(r.id))}". Thêm các góc khác bằng nút ＋`, 3500); continue; }
    if (act.view) { if (await vwPreviewDialog(group, act.view) === 'use') await vwSwitch(act.view, r.id, vwUiOpts()); continue; }
    if (act.use) { await vwSwitch(act.use, r.id, vwUiOpts()); continue; }
    if (act.off) { const o = ppPart(act.off), nm = lyrName(o), next = group.find(q => q !== o); await vwUnlink(o.id); toast(`✂ Đã gỡ góc. Layer "${nm}" còn nguyên trong 🗂 Layer`, 3500); if (o === r && next) r = next; continue; }
    if (act.add) {
      const old = act.old && ppPart(act.old), v = await vwPickLayer(`${old ? '🔁 Thay' : '＋ Thêm'} góc ${VW_LONG[act.add]}`); if (!v) continue;
      if (v.kho) { charLibDialog(async idMap => { const n = vwKhoRoot(idMap, act.add); if (!n) return; await vwAssign(group, act.add, n.id, old && old.id); await vwSetupDialog(old === r ? n.id : r.id); }); return; }
      await vwAssign(group, act.add, v.rid, old && old.id); if (old === r) r = ppPart(v.rid);
    }
  }
}
function vwManager(r) {
  const linked = !!r.vw, group = vwGroup(r.id), av = linked ? vwAvail(group) : {}, f = curFrame(), sh = linked && vwShown(f, group), cur = sh && vwKindOn(f, sh), mir = linked && vwMirrorOn(group);
  const own = Object.values(av).filter(a => !a.fl).length, who = [...vwAll().map(g => [g[0].id, `🔄 ${vwCharName(g)} (${g.length} góc)`, g.includes(r)]), ...vwLoose().map(q => [q.id, lyrName(q), q === r])];
  if (!who.some(w => w[2])) who.push([r.id, lyrName(r), true]);
  const deg = k => { const a = vwAngleOf(k); return a == null ? '' : a + '° '; };
  const card = k => {
    const a = av[k], q = a && ppPart(a.rid), st = !a ? '○ Còn thiếu' : a.fl ? `⇋ Hình lật của ${deg(VW_MIRROR[k])}` : `✓ Xương riêng · ${lyrParts(q.id).length} mảnh`;
    return `<div class="vwCard${k === cur ? ' on' : ''}${a ? '' : ' none'}" data-vk="${k}"><div class="vwPic" data-vwpic="${k}">${a ? '' : '?'}</div><b>${deg(k)}${VW_KINDS[k]}</b><small data-vw-status="${k}">${st}</small>${q && !a.fl ? `<small class="vwNm">${setEsc(lyrName(q))}</small>` : ''}
<div class="vwBtns">${a ? `<button class="btn${k === cur ? '' : ' primary'}" data-vwa="use"${k === cur ? ' disabled' : ''}>${k === cur ? '● Đang hiện' : '🔄 Dùng'}</button><button class="btn" data-vwa="view" title="Xem trước góc này và bộ xương" aria-label="Xem trước">👁</button>` : ''}${a && !a.fl ? '<button class="btn" data-vwa="swap" title="Thay layer khác vào góc này" aria-label="Thay góc">🔁</button><button class="btn" data-vwa="off" title="Gỡ khỏi nhân vật, không xoá hình" aria-label="Gỡ góc">✂</button>' : '<button class="btn" data-vwa="add" title="Thêm góc có bộ xương riêng">＋ Thêm</button>'}</div></div>`;
  };
  const kinds = [...Object.values(VW_ANGLES), ...group.filter(q => q.vw && vwAngleOf(q.vw.k) == null).map(q => q.vw.k)], warn = linked ? vwCheck(group) : [];
  return modal({ title: '🔄 Góc nhân vật',
    html: `<div class="vwTop"><label class="lbl">Nhân vật<select id="vwWho">${who.map(w => `<option value="${w[0]}"${w[2] ? ' selected' : ''}>${setEsc(w[1])}</option>`).join('')}</select></label><label class="lbl">Tên<input id="vwGroupName" maxlength="60" value="${escHtml(vwCharName(group))}"></label></div>
<p class="lbl vwConv">${VW_CONV}</p>
${linked ? `<p class="lbl"><b>${own}/8 góc</b> có xương riêng. Đang hiện ở frame ${S.cur + 1}: <b>${cur ? VW_LONG[cur] : 'không góc nào'}</b></p>
<div class="vwOpts"><button class="chip" data-vws="frame">▣ Chỉ frame ${S.cur + 1}</button><button class="chip" data-vws="from">↦ Từ frame ${S.cur + 1} tới lần đổi góc sau</button></div>
<label class="vwChk"><input type="checkbox" id="vwKeep"${VW.keep ? ' checked' : ''}> Góc đã tạo dáng riêng ở frame đó thì giữ dáng đó</label>
<label class="vwChk"><input type="checkbox" id="vwMirrorEnabled"${mir ? ' checked' : ''}> Cho phép lật ngang hình để có hướng đối diện còn thiếu</label>
<div class="vwGrid" id="vwManagerRows">${kinds.map(card).join('')}</div>
${warn.length ? `<div class="vwWarn">${warn.map(w => `<div data-vwc="${w.code}">${w.level === 'warn' ? '⚠' : 'ℹ'} ${setEsc(w.text)}</div>`).join('')}</div>` : ''}`
    : `<p>Tạo 1 nhân vật gồm nhiều góc nhìn. "${setEsc(lyrName(r))}" đang vẽ ở góc nào?</p><label class="lbl">Góc của layer này<select id="vwFirst">${Object.entries(VW_ANGLES).map(([a, k]) => `<option value="${k}">${a}° · ${VW_LONG[k].replace(/ \(.*/, '')}</option>`).join('')}</select></label>`}`,
    buttons: [{ label: linked ? 'Xong' : 'Đóng', value: null, primary: linked }, ...(linked ? [] : [{ label: '＋ Tạo nhóm góc', primary: true, value: 'make' }])],
    onOpen: (ov, close) => {
      const $o = q => ov.querySelector(q); $o('.dlg').classList.add('vwDlg');
      ov.querySelectorAll('[data-vwpic]').forEach(d => { const a = av[d.dataset.vwpic]; if (a) d.append(vwRestShot(ppPart(a.rid), 192, false, a.fl)); });
      $o('#vwWho').addEventListener('change', e => close({ who: e.target.value }));
      if (!linked) { const b = [...ov.querySelectorAll('.btns .btn')].pop(); b.addEventListener('click', e => { e.stopImmediatePropagation(); close({ make: { kind: $o('#vwFirst').value, name: $o('#vwGroupName').value } }); }, true); return; }
      const scope = () => ov.querySelectorAll('[data-vws]').forEach(b => b.classList.toggle('on', b.dataset.vws === VW.scope)); scope();
      ov.querySelectorAll('[data-vws]').forEach(b => b.addEventListener('click', () => { VW.scope = b.dataset.vws; scope(); vwSync(); }));
      $o('#vwKeep').addEventListener('change', e => { VW.keep = e.target.checked; });
      $o('#vwGroupName').addEventListener('change', async e => { const v = e.target.value.trim(); if (v && v !== vwCharName(group)) await vwMeta(group, { name: v }); });
      $o('#vwMirrorEnabled').addEventListener('change', async e => { await vwMeta(group, { mirror: e.target.checked }); close({ who: r.id }); });
      ov.querySelectorAll('[data-vwa]').forEach(b => b.addEventListener('click', () => {
        const k = b.closest('[data-vk]').dataset.vk, a = b.dataset.vwa;
        close(a === 'use' ? { use: k } : a === 'view' ? { view: k } : a === 'off' ? { off: av[k].rid } : { add: k, old: a === 'swap' ? av[k].rid : null });
      }));
    } });
}
$('#vwSetBtn').addEventListener('click', () => vwSetupDialog());

/* --- 🧍 cả nhóm góc nhìn = 1 nhân vật trong Kho (A3b) ---
   💾 Lưu nhân vật đang chọn mà nó có ≥ 2 góc: hỏi lưu cả nhóm hay chỉ góc này. Cả nhóm = 1 bản ghi `char:<id>` chứa mảnh của
   mọi góc, mảnh gốc giữ `vw = {k}` (không có g); mục kho có `views` = số góc (không nối 📋 hồ sơ: 🔄 cập nhật chỉ cho 1 góc).
   Thêm vào dự án (`charAddRec` → `vwAfterAdd`): nhóm mới (g mới), chỉ góc Chính diện (hoặc góc đầu) hiện từ frame này,
   góc khác ẩn (`lip.off`) để 🔄 Góc đổi sang. */
async function vwLibAsk(rid) {
  const group = vwGroup(rid), r = vwRootOf(rid); let name = charBaseName(lyrName(r)), all = true;
  const inp = 'width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px';
  const v = await modal({ title: '💾 Lưu vào Kho nhân vật', html: `<p>Nhân vật này có <b>${group.length} góc nhìn</b> (${group.map(q => VW_LONG[q.vw.k] || '').filter(Boolean).join(', ')}). Lưu cả nhóm thì thêm vào dự án khác là đổi 🔄 Góc được ngay.</p>
<label class="lbl">Tên nhân vật<br><input id="vwLibName" maxlength="40" value="${escHtml(name)}" style="${inp}"></label>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: 'Chỉ góc này', value: 'one', action: () => { all = false; } }, { label: `🔄 Lưu cả ${group.length} góc`, primary: true, value: 'all', action: () => { name = $('#vwLibName').value.trim() || 'Nhân vật'; } }] });
  return v ? { all, name } : null;
}
// thumbnail: the views side by side
function vwThumb(group, size = 160) {
  const c = makeCanvas(size, size), x = c.getContext('2d'), n = group.length, w = size / n;
  group.forEach((r, i) => { const t = charThumb(charParts(r), size); x.drawImage(t, (size - w) / 2, 0, w, size, i * w, 0, w, size); });
  return c;
}
async function vwLibSave(rid, name) {
  const group = vwGroup(rid).filter(q => q.vw); if (group.length < 2) return null;
  const parts = group.flatMap(r => charParts(r));
  return charLibStore(parts, name, { views: group.length, link: false, thumb: vwThumb(group) });
}
// after a kho record was added: its views become one new group, one view shows. Returns the shown root (null = not a group).
function vwAfterAdd(parts) {
  const roots = parts.filter(q => !q.parent && q.vw && q.vw.k);
  if (roots.length < 2) { for (const q of roots) q.vw = null; return null; }
  const g = newId(), name = roots[0].vw.name || lyrName(roots[0]), mirror = roots[0].vw.mirror !== false; for (const q of roots) q.vw = { g, k: q.vw.k, name, mirror };
  const show = roots.find(q => q.vw.k === 'front') || roots[0];
  for (let i = S.cur; i < S.frames.length; i++) for (const q of roots) if (q !== show) ppOffSet(S.frames[i], q.id, 1);
  return show;
}

/* --- window.FrameStudioViews: API cho AI / công cụ ngoài (docs/rig-r1.md) ---
   Chỉ nhận dữ liệu (id, số góc, chuỗi tên), không chạy mã. Id nhân vật = vw.g, id góc = id mảnh gốc, id frame = f.id: không đổi khi
   đổi tên hay đổi thứ tự. Kết quả luôn là object mới: {ok: true, …} hoặc {ok: false, error: {code, message}}.
   Lệnh ghi trả Promise, mỗi lệnh = 1 bước hoàn tác. */
const FrameStudioViews = (() => {
  const err = (code, message) => { const e = new Error(message); e.vwCode = code; throw e; };
  const bad = e => { if (!e.vwCode) { console.error(e); return { ok: false, error: { code: 'INTERNAL', message: String(e.message || e) } }; } return { ok: false, error: { code: e.vwCode, message: e.message } }; };
  const read = fn => (...a) => { try { return fn(...a); } catch (e) { return bad(e); } };
  let queue = Promise.resolve();   // lệnh ghi chạy lần lượt: 2 lệnh gọi liền nhau không giẫm lên nhau
  const write = fn => (...a) => { const p = queue.then(async () => { try { return await fn(...a); } catch (e) { return bad(e); } }); queue = p; return p; };
  const groupOf = id => (typeof id === 'string' && id && S.pp && vwAll().find(g => g[0].vw.g === id)) || err('GROUP_NOT_FOUND', 'Không tìm thấy nhân vật theo groupId.');
  const kindOf = angle => vwKindForAngle(angle) || err('INVALID_ANGLE', 'angle phải là số: 0, 45, 90, 135, 180, 225, 270 hoặc 315.');
  const frameOf = id => { const i = S.frames.findIndex(f => f.id === id); return i >= 0 ? i : err('FRAME_NOT_FOUND', 'Không tìm thấy frame theo frameId.'); };
  const rootOf = id => { const r = typeof id === 'string' && S.pp ? ppPart(id) : null; return r && !r.parent ? r : err('ROOT_NOT_FOUND', 'rootId không phải id mảnh gốc của một nhân vật ghép.'); };
  const looseOf = (id, group) => { const r = rootOf(id); if (group && group.includes(r)) err('ROOT_ALREADY_ASSIGNED', 'Layer này đã là một góc của nhân vật; gỡ góc cũ trước khi đặt sang góc khác.'); if (r.vw) err('ROOT_LINKED', 'Layer này đang thuộc nhân vật khác; gỡ liên kết ở đó trước.'); return r; };
  const nameOf = v => (typeof v === 'string' && v.trim() && v.trim().length <= 60 ? v.trim() : err('INVALID_NAME', 'Tên phải có từ 1 đến 60 ký tự.'));
  const linkedAt = (group, kind) => group.find(r => r.vw.k === kind) || err('VIEW_MISSING', 'Nhân vật chưa có góc này với bộ xương riêng.');
  const describe = group => {
    const av = vwAvail(group);
    const views = Object.entries(VW_ANGLES).map(([a, kind]) => { const v = av[kind], r = v && ppPart(v.rid); return { angle: +a, kind, label: VW_LONG[kind], type: !v ? 'missing' : v.fl ? 'mirrored' : 'independent', mirrored: !!(v && v.fl), rootId: r ? r.id : null, name: r ? lyrName(r) : null, parts: r ? lyrParts(r.id).length : 0 }; });
    const by = t => views.filter(v => v.type === t).map(v => v.angle);
    return { ok: true, id: group[0].vw.g, name: vwCharName(group), mirrorEnabled: vwMirrorOn(group), views, availableAngles: views.filter(v => v.rootId).map(v => v.angle), missingAngles: views.filter(v => v.type !== 'independent').map(v => v.angle), mirroredAngles: by('mirrored'),
      legacyViews: group.filter(r => vwAngleOf(r.vw.k) == null).map(r => ({ kind: r.vw.k, rootId: r.id, name: lyrName(r), parts: lyrParts(r.id).length })), warnings: vwCheck(group) };
  };
  const plan = (groupId, angle, frameId, scope = 'frame', pose = 'auto') => {
    const group = groupOf(groupId), kind = kindOf(angle), i = frameOf(frameId);
    if (!['frame', 'from'].includes(scope)) err('INVALID_SCOPE', "scope chỉ nhận 'frame' (chỉ frame này) hoặc 'from' (từ frame này tới lần đổi góc sau).");
    if (!['auto', 'match'].includes(pose)) err('INVALID_POSE', "pose chỉ nhận 'auto' (giữ dáng riêng nếu có) hoặc 'match' (luôn theo dáng đang hiện).");
    const A = vwAvail(group)[kind] || err('VIEW_MISSING', 'Nhân vật chưa có góc này.'), Sr = vwShown(S.frames[i], group) || err('NO_VISIBLE_VIEW', 'Ở frame này nhân vật đang ẩn, không có góc nào để đổi.');
    const T = ppPart(A.rid), same = T === Sr && vwKindOn(S.frames[i], Sr) === kind, fr = same ? [] : vwFrames(Sr, i, { scope }), has = new Set(lyrParts(T.id).map(p => p.role));
    const own = T === Sr || pose === 'match' ? [] : fr.filter(j => vwOwn(S.frames[j], T));
    return { group, kind, i, fr, Sr, out: { ok: true, groupId, frameId, scope, pose, angle, mirrored: A.fl, unchanged: same, fromRootId: Sr.id, fromAngle: vwAngleOf(vwKindOn(S.frames[i], Sr)), toRootId: T.id, affectedFrameIds: fr.map(j => S.frames[j].id), affectedFrames: fr.length, keepsOwnPoseFrameIds: own.map(j => S.frames[j].id),
      unmappedRoles: T === Sr ? [] : [...new Set(lyrParts(Sr.id).map(p => p.role))].filter(q => q && q !== 'other' && !has.has(q)), sourcePartCount: lyrParts(Sr.id).length, targetPartCount: lyrParts(T.id).length, warning: A.fl ? 'Góc này dùng hình lật ngang: kiểm tra chữ, chi tiết bất đối xứng và tay cầm đồ.' : null } };
  };
  return Object.freeze({
    version: 1, convention: VW_CONV,
    list: read(() => (S.pp ? vwAll().map(describe) : [])),
    // nhân vật ghép chưa thuộc nhân vật logic nào: dùng cho create / link / replace
    candidates: read(() => vwLoose().map(r => ({ rootId: r.id, name: lyrName(r), parts: lyrParts(r.id).length }))),
    get: read(id => describe(groupOf(id))),
    current: read((id, frameId) => { const g = groupOf(id), f = S.frames[frameOf(frameId)], r = vwShown(f, g), k = r && vwKindOn(f, r); return { ok: true, groupId: id, frameId, visible: !!r, rootId: r ? r.id : null, kind: k, angle: k ? vwAngleOf(k) : null, mirrored: !!r && k !== r.vw.k }; }),
    skeleton: read((id, angle) => {
      const A = vwAvail(groupOf(id))[kindOf(angle)] || err('VIEW_MISSING', 'Nhân vật chưa có góc này.');
      return { ok: true, groupId: id, angle, rootId: A.rid, mirrored: A.fl, parts: lyrParts(A.rid).sort((a, b) => a.z - b.z).map(p => { const t = ppTipOf(p); return { id: p.id, parentId: p.parent || null, name: p.name || '', role: p.role || '', pivot: { x: p.px, y: p.py }, tip: { x: t.x, y: t.y }, length: Math.hypot(t.x - p.px, t.y - p.py), limits: Array.isArray(p.al) ? p.al.slice() : null, z: p.z, image: p.c ? { x: p.ox, y: p.oy, w: p.c.width, h: p.c.height } : null, alternates: (p.alts || []).map((a, i) => ({ index: i + 1, name: a.name || '' })) }; }) };
    }),
    check: read(id => ({ ok: true, groupId: id, warnings: vwCheck(groupOf(id)) })),
    preview: read((id, angle, frameId, scope, pose) => plan(id, angle, frameId, scope, pose).out),
    // ảnh PNG (data URL) của frame như sau khi đổi góc; dự án không đổi
    previewImage: write(async (id, angle, frameId, o = {}) => { const p = plan(id, angle, frameId, 'frame', (o && o.pose) || 'auto'), w = Number.isFinite(o && o.width) ? clamp(Math.round(o.width), 64, 2048) : 720; const c = await vwFrameShot(p.group, p.out.unchanged ? null : p.kind, p.i, p.out.pose, w); return { ...p.out, image: { width: c.width, height: c.height, dataUrl: c.toDataURL('image/png') } }; }),
    switchAt: write(async (id, angle, frameId, scope, pose) => { const p = plan(id, angle, frameId, scope, pose); if (p.out.unchanged) return p.out; return await vwSwitch(p.kind, p.Sr.id, { frameIndex: p.i, frameIds: p.out.affectedFrameIds, pose: p.out.pose }) ? p.out : err('SWITCH_FAILED', 'Không đổi được góc.'); }),
    create: write(async (name, angle, rootId) => { const n = nameOf(name), k = kindOf(angle), r = looseOf(rootId); await vwSetGroup(r.id, { [k]: r.id }, n, false); return describe(vwGroup(r.id)); }),
    link: write(async (id, angle, rootId) => { const g = groupOf(id), k = kindOf(angle), r = looseOf(rootId, g); if (g.some(q => q.vw.k === k)) err('ANGLE_OCCUPIED', 'Góc này đã có layer; dùng replace để thay.'); await vwAssign(g, k, r.id); return { ok: true, groupId: id, angle, rootId }; }),
    replace: write(async (id, angle, rootId) => { const g = groupOf(id), o = linkedAt(g, kindOf(angle)), r = looseOf(rootId, g); await vwReplace(o.id, r.id); return { ok: true, groupId: id, angle, rootId, detachedRootId: o.id }; }),
    unlink: write(async (id, angle) => { const g = groupOf(id), o = linkedAt(g, kindOf(angle)); await vwUnlink(o.id); return { ok: true, groupId: id, unlinkedAngle: angle, detachedRootId: o.id, remainingViews: g.length - 1 }; }),
    rename: write(async (id, name) => { const g = groupOf(id), n = nameOf(name); await vwMeta(g, { name: n }); return { ok: true, groupId: id, name: n }; }),
    setMirroring: write(async (id, on) => { const g = groupOf(id); if (typeof on !== 'boolean') err('INVALID_BOOLEAN', 'enabled phải là true hoặc false.'); await vwMeta(g, { mirror: on }); return { ok: true, groupId: id, mirrorEnabled: on }; })
  });
})();
window.FrameStudioViews = FrameStudioViews;
