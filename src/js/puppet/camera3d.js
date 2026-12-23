/* ===== 🎥 Camera 3D: máy quay bay quanh 🏟 sân khấu (docs/camera-3d.md) =====
   Hình 2D không bị sửa: chỗ đứng của mọi layer trên sân khấu vẫn ghi theo KHUNG GỐC (máy ở chính giữa, như trước), camera chỉ đổi lúc vẽ.
   Thế giới = toạ độ sân khấu (stage.js): X sang phải, Z ra xa, H lên trên, px ở đường chuẩn. Máy luôn cầm ngang (người vẽ 2D không bị nghiêng).
     {a, x, z, o, d, h, v}: a = góc bay quanh điểm nhìn (độ, dương = máy vòng sang PHẢI cảnh), (x, z) = điểm nhìn trên sàn, o = điểm nhìn lệch
     ngang khỏi giữa khung, d = khoảng cách, h = cao máy so với chân trời gốc (1 = như cũ), v = đẩy hình lên / xuống (px).
     {a: 0, x, z, o: x, d: W + z, h: 1} = đúng khung gốc.
   Keyframe ở frame: f.c3 = {v: 1, c: {…}, e, end?}; hết keyframe cuối thì máy đứng yên tới hết cảnh. c3Bake chép góc máy từng frame vào
   f.lip.stg.c (đi theo undo, chép frame, lưu, ZIP) rồi dựng lại các nhân vật 🧊 Xương 3D (góc hình = hướng nhân vật − a).
   lip.stg.an = {rid: [ox, oy, h]}: điểm đứng (hông trên mặt đất) của nhân vật 3D so với dx, dy mảnh gốc, để chỗ đứng không phụ thuộc chân
   nào đang trụ. lip.stg.bk = phông 3D ('grid' | 'field' | 'arena') vẽ dưới lớp Nền, xoay cùng máy. */
const C3_K = ['a', 'x', 'z', 'o', 'd', 'h', 'v'], C3_NEAR = 0.3, C3_BK = { grid: '▦ Sàn lưới', field: '⛰ Đồng cỏ', arena: '🏯 Võ đài' };
const c3Ok = c => rjObj(c) && C3_K.every(k => Number.isFinite(c[k])) && c.d > 1 && c.h > 0;
const c3Of = f => { const st = stgOf(f); return st && stgOk(st) && c3Ok(st.c) ? st.c : null; };
const c3Base = (X, Z) => ({ a: 0, x: X, z: Z, o: X, d: stgD() + Z, h: 1, v: 0 });
// điểm thế giới → khung hình qua máy c. s = cỡ (1 = cỡ ở đường chuẩn), hy = chân trời, near = ở sát hoặc sau lưng máy (không vẽ)
function c3View(st, c, X, Z, H) {
  const D = stgD(), C = st.ry - st.hy, k = Math.cos(c.a * DEG), n = Math.sin(c.a * DEG), dx = X - c.x, dz = Z - c.z, dep = c.d - dx * n + dz * k, s = D / Math.max(D * 0.02, dep), hy = st.hy + C * D / (D + c.z) - C * c.h * D / c.d + c.v;
  return { x: W / 2 + (c.o + dx * k + dz * n) * s, y: hy + (C * c.h - (H || 0)) * s, s, hy, dep, near: dep < D * C3_NEAR };
}
// Chiếu điểm thế giới qua camera nếu có, nếu không giữ phép chiếu sân khấu cũ.
function c3ProjectWorld(st, X, Z, H) { return c3Ok(st && st.c) ? c3View(st, st.c, X, Z, H) : stgProj(st, X, Z, H); }
// Khôi phục X/H từ điểm màn hình khi đã biết Z (dùng cho điểm tay gắn trên nhân vật).
function c3WorldAtScreenZ(st, x, y, Z) {
  const D = stgD(), C = st.ry - st.hy, c = st.c;
  if (!c3Ok(c)) { const s = D / Math.max(D * STG_MIN, D + Z); return { X: (x - W / 2) / s, Z, H: C - (y - st.hy) / s, s }; }
  const k = Math.cos(c.a * DEG), n = Math.sin(c.a * DEG), dz = Z - c.z, A = (x - W / 2) / D, den = k + A * n;
  if (Math.abs(den) < 1e-7) return null;
  const dx = (A * (c.d + dz * k) - c.o - dz * n) / den, dep = c.d - dx * n + dz * k;
  if (!(dep > D * 0.02)) return null;
  const s = D / dep, hy = st.hy + C * D / (D + c.z) - C * c.h * D / c.d + c.v;
  return { X: c.x + dx, Z, H: C * c.h - (y - hy) / s, s };
}
// chỗ trên khung của 1 điểm mặt sàn → X, Z (null = trên chân trời)
function c3Ground(st, c, x, y) {
  const D = stgD(), C = st.ry - st.hy, hy = c3View(st, c, c.x, c.z, 0).hy, s = (y - hy) / (C * c.h); if (s < 0.03) return null;
  const u = (x - W / 2) / s - c.o, w = D / s - c.d, k = Math.cos(c.a * DEG), n = Math.sin(c.a * DEG); return { X: c.x + u * k - w * n, Z: c.z + u * n + w * k };
}
// điểm sàn ghi theo khung gốc (x, y) → chỗ thật trên khung ở frame có sân khấu st
function c3Scr(st, x, y) { const g = stgInv(st, x, y); if (!c3Ok(st.c)) return { x, y, s: g.s, hy: st.hy }; return c3View(st, st.c, g.X, g.Z, 0); }
const c3Anchor = (st, rid, q) => { const n = st.an && st.an[rid]; return Array.isArray(n) && n.every(Number.isFinite) ? { x: (q.dx || 0) + n[0], y: (q.dy || 0) + n[1], h: n[2] || 0 } : null; };
// kéo nhân vật trên khung khi máy đang xoay: đổi quãng kéo thấy được (từ lúc bắt đầu) thành quãng dời ở khung gốc
function c3Drag(f, rid, ref, dx, dy) {
  const st = stgOf(f); if (!c3Of(f) || !st.on[rid] || !ref) return { dx, dy }; const p = c3Scr(st, ref.x, ref.y), g = c3Ground(st, st.c, p.x + dx, p.y + dy); if (!g || g.Z < stgD() * (C3_NEAR - 1)) return { dx: 0, dy: 0 };
  const q = stgProj(st, g.X, g.Z, 0); return { dx: q.x - ref.x, dy: q.y - ref.y };
}
const c3RefFoot = (f, rid) => { if (!c3Of(f) || !stgHas(f, rid)) return null; const st = stgOf(f), P = ppPoseFor0(f), A = c3Anchor(st, rid, P[rid] || {}); STG_TAG.delete(P); return A || stgFoot(rid, ppMats(P), P); };

/* --- keyframe --- */
const c3KeyOf = f => { const k = f && f.c3; return rjObj(k) && c3Ok(k.c) ? k : null; };
const c3Scene = i => { const s = sceneList().find(q => i >= q.a && i <= q.b) || { a: 0, b: S.frames.length - 1 }; return [s.a, s.b]; };
const c3Keys = (i = S.cur) => { const [a, b] = c3Scene(i), o = []; for (let j = a; j <= b; j++) if (c3KeyOf(S.frames[j])) o.push(j); return o; };
const c3Mix = (A, B, t) => Object.fromEntries(C3_K.map(k => [k, k === 'd' ? A.d * Math.pow(B.d / A.d, t) : A[k] + (B[k] - A[k]) * t]));
// góc máy ở frame i theo các keyframe của cảnh; null = cảnh chưa có camera 3D
function c3At(i, keys = c3Keys(i)) {
  if (!keys.length) return null; const a = keys.filter(j => j <= i).pop(), b = keys.find(j => j > i); if (a === undefined) return c3KeyOf(S.frames[b]).c; const A = c3KeyOf(S.frames[a]); if (b === undefined || a === i || A.end || A.e === 'hold') return A.c;
  return c3Mix(A.c, c3KeyOf(S.frames[b]).c, easeFn(A.e || 'inout')((i - a) / (b - a)));
}
const c3Norm = (c, e = 'inout', end) => ({ v: 1, c: Object.fromEntries(C3_K.map(k => [k, Math.round(c[k] * 1000) / 1000])), e, ...(end ? { end: 1 } : {}) });

/* --- sân khấu cho camera: chưa có thì bật, đường chuẩn ở chân người đứng gần nhất. Nhân vật nhiều góc luôn được đứng trên sàn --- */
const c3Who = (f, ids = []) => { const o = {}; for (const g of vwAll()) { const r = vwShown(f, g); if (r) o[r.id] = 1; } for (const id of ids) o[id] = 1; return o; };
// sân khấu ở frame i, chưa có thì tính ra (không ghi)
function c3StageOf(i, ids) {
  const f = S.frames[i], st = stgOf(f); if (st && stgOk(st)) return { ...st, on: { ...st.on, ...c3Who(f, ids) } };
  const on = c3Who(f, ids), ys = Object.keys(on).map(id => { const v = vwStand(f, id); return v && v.y; }).filter(Number.isFinite), ry = Math.round(ys.length ? Math.max(...ys) : H * 0.85); return { hy: Math.round(Math.min(H * 0.45, ry - H * 0.2)), ry, on };
}
function c3Stage(i, ids) {
  const [a, b] = c3Scene(i), { hy, ry } = c3StageOf(i, ids), had = stgOf(S.frames[i]); for (let j = a; j <= b; j++) stgPut([S.frames[j]], s => (s && had && stgOk(had) ? { ...s, on: { ...s.on, ...c3Who(S.frames[j], ids) } } : { ...(s || {}), hy, ry, on: { ...((s && s.on) || {}), ...c3Who(S.frames[j], ids) } }));
  return stgOf(S.frames[i]);
}
// frame nháp nhìn qua máy c (không đụng dự án): cho bảng và API xem trước. bk: undefined = giữ phông đang có
function c3Draft(i, c, o = {}) {
  const f = S.frames[i], g = vwDraft(f), st = c3StageOf(i, o.ids); st.c = c3Norm(c).c; if (o.bk !== undefined) { if (o.bk) st.bk = o.bk; else delete st.bk; } g.lip = { ...(g.lip || {}), stg: st };
  for (const group of vwAll()) { const key = r3At(group[0].vw.g, i), Sr = key && vwShown(g, group); if (!Sr) continue; const see = c3See(g, key), V = r3Pick(group, see.vy ?? see.yaw, null), T = ppPart(V.rid); if (T !== Sr || vwKindOn(g, Sr) !== V.kind) { vwCarry([g], Sr, T, V.fl, false); if (T !== Sr) { const on = { ...g.lip.stg.on, [T.id]: 1 }; delete on[Sr.id]; g.lip = { ...g.lip, stg: { ...g.lip.stg, on } }; } } r3Pose(g, T, V.fl, see, r3Skel(group).len); r3Anchor(g, group, T, key); }
  return g;
}
function c3Shot(i, c, o = {}) {   // canvas W×H của frame nháp
  const g = c3Draft(i, c, o), cv = o.cv || makeCanvas(W, H), x = cv.getContext('2d'); drawFrameBase(x, g, bgOf(S.frames[i]), true); if (S.showPP) drawPuppet(x, g.pp, g.lip); if (S.showVec) drawVec(x, g.vec); return cv;
}
// chép góc máy vào từng frame của cảnh rồi dựng lại nhân vật 3D (trong 1 ppSnapStep có sẵn)
function c3Bake(i, opt = {}) {
  const [a, b] = c3Scene(i), keys = c3Keys(i), res = { kept: [], frames: 0 };
  for (let j = a; j <= b; j++) { const f = S.frames[j], c = c3At(j, keys); if (!stgOf(f)) continue; stgPut([f], s => { if (c) s.c = { ...c }; else delete s.c; return s; }); markEdited(f); queueThumbFor(f); res.frames++; }
  for (const g of vwAll()) if (r3Keys(g[0].vw.g).some(j => j >= a && j <= b)) res.kept.push(...r3Bake(g, a, b, { force: opt.force }).kept);
  f3Touch(a, b); return res;
}
// đặt / bỏ nhiều keyframe camera, 1 bước hoàn tác. list = [[frame, key | null]]; add = {at, n} thêm frame trước khi đặt
async function c3Write(i, list, opt = {}) {
  let res = null; await ppSnapStep(async () => {
    const addedFrames = opt.add ? await c3Grow(opt.add.at, opt.add.n) : []; c3Stage(i, opt.ids);
    if (opt.off && opt.off.length) { const [a, b] = c3Scene(i); stgPut(S.frames.slice(a, b + 1), s => { if (s) for (const id of opt.off) delete s.on[id]; return s; }); }   // layer người dùng cho đứng ngoài sàn
    if (opt.clear) for (const j of c3Keys(i)) delete S.frames[j].c3;
    for (const [j, k] of list) { if (k) S.frames[j].c3 = k; else delete S.frames[j].c3; }
    if (opt.bk !== undefined) { const [a, b] = c3Scene(i); stgPut(S.frames.slice(a, b + 1), s => { if (s) { if (opt.bk) s.bk = opt.bk; else delete s.bk; } return s; }); }
    res = c3Bake(i); return { addedFrames };
  });
  ppSyncBar(); lyrSync(); requestRender(); return res;
}
// n frame mới sau frame at − 1, giữ nguyên hình; nhân vật có 3D đứng yên ở dáng của frame đó
async function c3Grow(at, n) {
  const src = S.frames[at - 1], added = []; await ensureLoaded(src); const hold = vwAll().map(g => [g[0].vw.g, r3At(g[0].vw.g, at - 1), r3KeyOf(src, g[0].vw.g)]);
  for (let k = 0; k < n; k++) { const f = frameCopyOf(src, true); f.cam = null; f.shake = 0; f.flash = false; delete f.fc; added.push(f); } S.frames.splice(at, 0, ...added); loaded.push(...added);
  for (const [g, k, own] of hold) if (k && added.length) { r3Put(src, g, r3Norm({ ...k, e: 'linear', end: 0 })); r3Put(added[added.length - 1], g, r3Norm({ ...k, e: k.e, end: own ? own.end : k.end })); }
  return added;
}
/* --- đặt máy theo người: vừa khung mọi nhân vật ids ở frame i, nhìn từ góc a. tight = 1 vừa đủ, > 1 sát hơn --- */
// đỉnh đầu lúc này cao hơn lúc đứng thẳng bao nhiêu (× chiều cao người)
function c3Up(g, k) { const L = fgLen(g); return Math.max(0, k.g.hp + r3Fk(L, k.p).J.head.u - (L.thigh + L.shin + L.sole + L.spine + L.chest + L.neck + L.head)); }
function c3Spots(i, ids) {
  const f = S.frames[i], st = c3StageOf(i, ids), out = [];
  for (const id of ids) { const r = vwRootOf(id); if (!r) continue; const g = vwGroup(r.id), k = r.vw && r3At(r.vw.g, i), Sr = (r.vw && vwShown(f, g)) || r; let p = k, low = 0, w0 = 0.24; if (!p) { const b = vwStand(f, Sr.id), P = vwPose(f), t = b && stgFoot(Sr.id, ppMats(P), P); if (!t) continue; const q = f.pp[Sr.id] || {}; low = Math.max(0, b.y - t.y); p = { x: t.x, y: t.y, s: Math.max(1, Math.abs(ppSv(q.sy)) * vwRestH(Sr.id) - low) }; w0 += Math.abs(b.x - t.x) / p.s; }   // đúng điểm stgMatOf dùng để đặt hình; low = phần hình nằm dưới điểm đó
     const w = stgInv(st, p.x, p.y); out.push({ id: Sr.id, X: w.X, Z: w.Z, s: p.s, w: w0, low, hi: k && k.g && k.h > 0 ? c3Up(g, k) * p.s : 0 });
    const lie = k ? k.p.hipLean || 0 : 0; if (Math.abs(lie) > 40) out.push({ id: Sr.id, X: w.X + Math.sin(k.yaw * DEG) * p.s * 0.55 * Math.sign(lie), Z: w.Z - Math.cos(k.yaw * DEG) * p.s * 0.55 * Math.sign(lie), s: p.s * 0.5, w: 0.2, low: 0, hi: 0 }); }   // hi = đang bay thì đỉnh đầu cao hơn lúc đứng bao nhiêu; w = nửa bề ngang theo chiều cao; đang nằm thì tính cả chỗ cái đầu
  return out;
}
function c3Fit(i, ids, a, tight = 1, h = 0, to = i) {   // h = 0: máy cao hơn đầu người một chút; to = vừa khung cho cả đoạn frame i…to
  const st = c3StageOf(i, ids), P = []; for (let j = i; j <= Math.min(to, S.frames.length - 1); j++) P.push(...c3Spots(j, ids)); if (!P.length) return null; const m = k => (Math.min(...P.map(p => p[k])) + Math.max(...P.map(p => p[k]))) / 2, tall = Math.max(...P.map(p => p.s)), top = Math.max(...P.map(p => p.s + p.hi)), D = stgD(); if (!h) h = clamp(1.15 * tall / (st.ry - st.hy), 0.3, 1); const base = { a, x: m('X'), z: m('Z'), o: 0, d: D, h, v: 0 };
  // lùi máy tới khi mọi người lọt khung: bề ngang 88%, cao 70%, đầu và chân cách mép 4%
  const put = d => { const c = { ...base, d }, y = c3View(st, c, base.x, base.z, 0).y; c.v = Math.min(H * 0.84, H * 0.52 + top * D / d * 0.5) - y; return c; }, dist = d0 => { let d = d0; for (; d < D * 8; d *= 1.03) { const c = put(d); if (P.every(p => { const v = c3View(st, c, p.X, p.Z, 0); return !v.near && Math.abs(v.x - W / 2) + p.w * p.s * v.s < W * 0.44 && p.s * v.s < H * 0.7 && v.y + p.low * v.s < H * 0.96 && v.y - (p.s + p.hi) * v.s > H * 0.04; })) break; } return d; };
  return put(dist(D * 0.45) / tight);
}

/* --- phông 3D: trời, dãy núi, mặt sàn và đồ vật thật sự nằm trong không gian nên trôi đúng khi máy bay --- */
const C3_PAL = { grid: ['#eef2f8', '#ffffff', '#f7f8fb', '#dfe4ee', '#c9d2e3'], field: ['#8ecbf2', '#e9f6ff', '#a9d67a', '#6fae4e', '#7f9fbd'], arena: ['#35305e', '#e08a63', '#8d7565', '#5a463d', '#3c3355'] };
const c3Rnd = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const C3_THINGS = Array.from({ length: 90 }, (_, n) => { const r = 0.75 + 4.2 * Math.sqrt(c3Rnd(n)), t = c3Rnd(n + 200) * 2 * Math.PI; return { X: Math.cos(t) * r, Z: Math.sin(t) * r, k: n % 5, z: 0.6 + 0.8 * c3Rnd(n + 400) }; });
const c3BackOf = f => { const st = stgOf(f); return st && stgOk(st) && rjHas(C3_BK, st.bk) ? st : null; };
const c3BackKey = f => { const st = stgOf(f); return st && (st.bk || st.c) ? 'c3' + (st.bk || '') + st.hy + ',' + st.ry + (c3Ok(st.c) ? C3_K.map(k => st.c[k]).join() : '') : ''; };
function c3Back(ctx, f, w, h) {
  const st = c3BackOf(f); if (!st) return; const D = stgD(), c = c3Ok(st.c) ? st.c : c3Base(0, 0), P = C3_PAL[st.bk], hy = c3View(st, c, c.x, c.z, 0).hy, near = D * C3_NEAR;
  ctx.save(); ctx.scale((w || W) / W, (h || H) / H); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  let g = ctx.createLinearGradient(0, Math.min(0, hy - H), 0, hy); g.addColorStop(0, P[0]); g.addColorStop(1, P[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.max(0, hy + 1));
  // dãy núi ở rất xa: chỉ xoay theo hướng máy, không dời theo máy
  if (st.bk !== 'grid') for (const [amp, seed, al] of [[0.2, 0, 0.45], [0.11, 5, 0.85]]) {
    ctx.globalAlpha = al; ctx.fillStyle = P[4]; ctx.beginPath(); ctx.moveTo(0, hy + 1);
    for (let x = 0; x <= W; x += W / 90) { const b = Math.atan((x - W / 2) / D) - c.a * DEG, r = 0.5 + 0.22 * Math.sin(3 * b + seed) + 0.16 * Math.sin(7 * b + 2 * seed) + 0.12 * Math.sin(17 * b + seed) + 0.06 * Math.sin(41 * b); ctx.lineTo(x, hy - D * amp * Math.max(0.05, r)); } ctx.lineTo(W, hy + 1); ctx.fill(); ctx.globalAlpha = 1;
  }
  g = ctx.createLinearGradient(0, hy, 0, Math.max(hy + 1, H)); g.addColorStop(0, P[2]); g.addColorStop(1, P[3]); ctx.fillStyle = g; ctx.fillRect(0, hy, W, H - hy);
  const cut = (A, B) => { const da = c3View(st, c, A[0], A[1], 0).dep, db = c3View(st, c, B[0], B[1], 0).dep; if (da < near && db < near) return null; const at = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], t = (near - da) / (db - da); return da < near ? [at(t), B] : db < near ? [A, at(t)] : [A, B]; };
  const line = (A, B) => { const q = cut(A, B); if (!q) return; const a = c3View(st, c, q[0][0], q[0][1], 0), b = c3View(st, c, q[1][0], q[1][1], 0); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); };
  const step = D / 4, X0 = 0, Z0 = 0;
  if (st.bk === 'grid') { ctx.strokeStyle = '#b8c3d8'; ctx.lineWidth = Math.max(1, W / 700); ctx.beginPath(); for (let n = -16; n <= 16; n++) { line([X0 + n * step, Z0 - 16 * step], [X0 + n * step, Z0 + 16 * step]); line([X0 - 16 * step, Z0 + n * step], [X0 + 16 * step, Z0 + n * step]); } ctx.stroke(); }
  // mặt võ đài: phần sau lưng máy được cắt ở mép gần, nên máy đứng trên võ đài vẫn thấy sàn (trước đây chỉ còn viền)
  const disc = r => { const P = []; for (let n = 0; n < 72; n++) { const a = n * Math.PI / 36, b = (n + 1) * Math.PI / 36, q = cut([X0 + Math.cos(a) * r, Z0 + Math.sin(a) * r], [X0 + Math.cos(b) * r, Z0 + Math.sin(b) * r]); if (q) P.push(...q); } return P.map(v => c3View(st, c, v[0], v[1], 0)); };
  if (st.bk === 'arena') for (const [r, col] of [[1.5, '#6e5a4e'], [1.42, '#c9ab86'], [0.95, '#b5936d'], [0.9, '#d2b590']]) { ctx.fillStyle = col; ctx.beginPath(); disc(r * D).forEach((v, n) => (n ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y))); ctx.fill(); }
  const U = 0.5 * (st.ry - st.hy), things = (st.bk === 'field' ? C3_THINGS.map(t => ({ ...t, X: X0 + t.X * D, Z: Z0 + t.Z * D })) : st.bk === 'arena' ? Array.from({ length: 12 }, (_, n) => ({ X: X0 + Math.cos(n * Math.PI / 6 + 0.26) * 1.75 * D, Z: Z0 + Math.sin(n * Math.PI / 6 + 0.26) * 1.75 * D, k: 9, z: 1 })) : []).map(t => ({ ...t, v: c3View(st, c, t.X, t.Z, 0) })).filter(t => t.v.dep > c.d * 0.75 && !t.v.near).sort((a, b) => b.v.dep - a.v.dep);
  for (const t of things) {   // cây, bụi cỏ, đá, cột đèn; vật ở trước nhân vật thì bỏ để không che
    const { x, y } = t.v, s = t.v.s * U * t.z; if (x < -2 * s || x > W + 2 * s) continue;
    if (t.k === 9) { ctx.fillStyle = '#6b2f2a'; ctx.fillRect(x - s * 0.09, y - s * 3.2, s * 0.18, s * 3.2); ctx.fillStyle = '#3c2321'; ctx.fillRect(x - s * 0.55, y - s * 3.35, s * 1.1, s * 0.16); ctx.fillStyle = '#ffcf6b'; ctx.beginPath(); ctx.ellipse(x, y - s * 2.75, s * 0.3, s * 0.38, 0, 0, 7); ctx.fill(); }
    else if (t.k < 2) { ctx.fillStyle = '#7a5a3c'; ctx.fillRect(x - s * 0.1, y - s * 1.5, s * 0.2, s * 1.5); ctx.fillStyle = t.k ? '#4f8f45' : '#5c9e4b'; ctx.beginPath(); ctx.arc(x, y - s * 2.1, s * 0.85, 0, 7); ctx.arc(x - s * 0.6, y - s * 1.6, s * 0.55, 0, 7); ctx.arc(x + s * 0.6, y - s * 1.6, s * 0.55, 0, 7); ctx.fill(); }
    else if (t.k === 2) { ctx.fillStyle = '#9aa3a8'; ctx.beginPath(); ctx.ellipse(x, y - s * 0.12, s * 0.45, s * 0.28, 0, 0, 7); ctx.fill(); }
    else { ctx.strokeStyle = '#4f8f45'; ctx.lineWidth = Math.max(1, s * 0.07); ctx.beginPath(); for (let n = -2; n <= 2; n++) { ctx.moveTo(x + n * s * 0.06, y); ctx.lineTo(x + n * s * 0.15, y - s * (0.42 - 0.06 * Math.abs(n))); } ctx.stroke(); }
  }
  ctx.restore();
}
// 🌄 nền dài coi như tranh cuộn quanh sân khấu: máy quay sang trái bao nhiêu thì tranh trôi bấy nhiêu
const c3PanX = f => { const c = c3Of(f); return c ? -c.a * DEG * stgD() : 0; };
