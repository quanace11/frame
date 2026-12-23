/* ===== 🎬 Máy quay trận đấu (R9) + kịch bản 🐉 Song long đối chưởng (docs/hieu-ung-noi-luc.md) =====
   Mặc định 1 góc 🎥 Camera 3D toàn cảnh ĐỨNG YÊN cho cả đoạn (fqWide: lùi tới khi đủ 2 người từ bàn chân tới đỉnh đầu + đầu, thân rồng), nên bàn
   chân khoá không trôi vì máy. Đẩy vào lúc vận khí và lùi ra TRƯỚC khi rồng hiện = keyframe camera 2D thường (f.cam, sửa tay được, tắt riêng bằng
   S.fvm.zm); rung nằm trong hiệu ứng (sh, tắt riêng bằng S.fvm.sh). fvCheck soi từng frame: ai / cái gì bị cắt khỏi khung.
   Kịch bản: fvDuelPlan chỉ TÍNH, fvCommit ghi hiệu ứng + tiếng + máy quay = 1 bước hoàn tác. Dáng 2 người do 🥋 lo, ở đây không sửa dáng. */
const FQ_PAD = 0.035;   // lề an toàn quanh khung (theo cạnh)
// giây tính từ đầu frame at → frame + ms (trong cảnh; quá cuối cảnh thì gắn vào frame cuối, chỉ dùng để xem thử)
function fvWhen(at, sec, T = frameStartTimes()) { const [, b] = c3Scene(at), t = T[at] + sec; let i = at; while (i < b && T[i + 1] <= t + 1e-6) i++; return { i, ms: Math.max(0, Math.round((t - T[i]) * 1e4) / 10) }; }
// những điểm phải nằm trong khung ở frame i, trong thế giới: bàn chân, đỉnh đầu, 2 bên người; đầu + thân rồng ở giờ phim t
function fqPoints(i, ids, list, T) {
  const out = []; for (const id of ids) { const w = fvWho(id, i); if (w) for (const [r, h] of [[0.24, 0], [-0.24, 0], [0.2, 1.04], [-0.2, 1.04]]) out.push({ id, what: h ? 'head' : 'feet', X: w.X, Z: w.Z, H: w.H * (h || w.H > 1 ? 1 : 0) + h * w.tall, r: r * w.tall }); }
  for (const { i: k, e } of list) if (e.k === 'dragon') for (const u of [0, 0.5]) { const t = T[i] + u * (T[i + 1] - T[i]), tau = t - T[k] - e.ms / 1000; if (tau < 0 || tau > e.d + (e.hold || 0)) continue; const q = fvDragonAt(e, Math.min(k, i), i); if (!q) continue; const hd = fvDragonHead(e, tau, q.R.len); for (const [s, r, what] of [[0, 0.3, 'dragonHead'], [0.8, 0.14, 'dragonBody'], [1.6, 0.14, 'dragonBody'], [2.6, 0.1, 'dragonBody']]) if (hd - s * q.w.tall > 0) { const v = fvAlong(q.R, hd - s * q.w.tall); for (const z of [1, -1]) out.push({ id: e.g, what, ...v, r: z * r * q.w.tall * e.sz, dh: z * r * q.w.tall * e.sz }); } }
  return out;
}
const fqXY = (st, c, p) => { const v = c3View(st, c, p.X, p.Z, p.H); return { x: v.x + p.r * v.s, y: v.y - (p.dh || 0) * v.s, near: v.near }; };
// góc máy 3D đứng yên, toàn cảnh cho cả đoạn i0…i1 nhìn từ góc a; list = hiệu ứng (kể cả đang xem thử). null = không có ai
function fqWide(i0, i1, ids, a = 0, list = fvAll()) {
  const T = frameStartTimes(), rids = ids.map(id => (fvWho(id, i0) || {}).rid).filter(Boolean); if (!rids.length) return null; const st = c3StageOf(i0, rids), P = []; for (let i = i0; i <= i1; i++) P.push(...fqPoints(i, ids, list, T)); const c = c3Fit(i0, rids, a, 1, 0, i1); if (!c || !P.length) return c;
  for (let k = 0; k < 90; k++) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, near = false; for (const p of P) { const v = fqXY(st, c, p); near = near || v.near; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const sx = (x0 + x1) / 2 - W / 2; c.o -= sx * c.d / stgD(); c.v += H * 0.5 - (y0 + y1) / 2; if (!near && x1 - x0 <= W * (1 - 2 * FQ_PAD) && y1 - y0 <= H * (1 - 2 * FQ_PAD)) break; c.d *= 1.03;
  }
  c.v += Math.min(0, H * 0.94 - Math.max(...P.filter(p => p.what === 'feet').map(p => fqXY(st, c, p).y))); return c;
}
// đẩy vào lúc vận khí, lùi ra xong TRƯỚC khi rồng hiện: [{i, cam}] keyframe 2D. c = máy 3D sẽ dùng (thiếu = máy đang có)
function fqPush(ids, i0, i1, list, opt = {}) {
  const T = frameStartTimes(), at = q => T[q.i] + q.e.ms / 1000, inR = list.filter(q => q.i >= i0 && q.i <= i1), au = inR.filter(q => q.e.k === 'aura').sort((p, q) => at(p) - at(q)), out = []; if (!au.length) return out;
  const t0 = at(au[0]), dr = inR.filter(q => q.e.k === 'dragon' && at(q) > t0).map(at).sort((p, q) => p - q)[0], end = dr === undefined ? Math.max(...au.map(q => at(q) + q.e.d)) : dr, back = opt.back || 0.4, tb = end - back - 0.05, din = Math.min(1, tb - t0 - 0.1); if (din < 0.3) return out;
  const st0 = c3StageOf(i0, ids.map(id => (fvWho(id, i0) || {}).rid).filter(Boolean)), c = opt.c || (c3Ok(st0.c) ? st0.c : c3Base(0, 0)); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = i0; i <= i1; i++) if (T[i + 1] > t0 && T[i] < end) for (const p of fqPoints(i, ids, [], T)) { const v = fqXY(st0, c, p); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
  const z = Math.min(opt.zoom || 1.35, W * 0.92 / Math.max(1, x1 - x0), H * 0.92 / Math.max(1, y1 - y0)); if (!(z > 1.03)) return out; const hw = W / (2 * z), hh = H / (2 * z), r3 = v => Math.round(v * 1000) / 1000, A = fvWhen(i0, t0 - T[i0], T), B = fvWhen(i0, tb - T[i0], T);
  out.push({ i: A.i, cam: { z: r3(z), x: r3(clamp((x0 + x1) / 2, hw, W - hw)), y: r3(clamp((y0 + y1) / 2, hh, H - hh)), tr: 'smooth', d: r3(din), e: 'inout', k: 'fight' } }, { i: B.i, cam: { z: 1, x: W / 2, y: H / 2, tr: 'smooth', d: back, e: 'inout', k: 'fight' } }); return out;
}
// soi khung hình thật (cả máy 3D, zoom 2D): [{frame, frameId, groupId, what, out}] phần nào ra khỏi khung bao nhiêu px. Rung không tính
function fvCheck(i0 = 0, i1 = S.frames.length - 1, ids = fvPeople().map(q => q.id)) {
  const T = frameStartTimes(), list = fvOff('fx') ? [] : fvAll(), bad = []; let seen = 0, worst = Infinity;
  for (let i = i0; i <= i1; i++) {
    const st = fvStage(S.frames[i]), c = fvCam(st), k = fvOff('zm') ? { hw: W / 2, hh: H / 2, cx: W / 2, cy: H / 2, z: 1 } : camBox(camAt(i, 0)), got = new Map(), pts = fqPoints(i, ids, list, T).filter(p => p.what !== 'dragonBody').map(p => ({ ...p, ...fqXY(st, c, p) }));
    for (const id of ids) { const w = fvWho(id, i); if (!w) continue; const M = ppMats(ppPoseFor0(S.frames[i])), b = zcBox(w.rid, M, ppPoseFor0(S.frames[i])); if (b) { for (let q = pts.length - 1; q >= 0; q--) if (pts[q].id === id && (pts[q].what === 'feet' || pts[q].what === 'head')) pts.splice(q, 1); pts.push({ id, what: 'head', x: (b[0] + b[2]) / 2, y: b[1] }, { id, what: 'feet', x: (b[0] + b[2]) / 2, y: b[3] }, { id, what: 'body', x: b[0], y: (b[1] + b[3]) / 2 }, { id, what: 'body', x: b[2], y: (b[1] + b[3]) / 2 }); } }
    for (const p of pts) { seen++; const m = Math.min(k.hw - Math.abs(p.x - k.cx), k.hh - Math.abs(p.y - k.cy)) * k.z; worst = Math.min(worst, m); const key = p.id + p.what; if (m < 0 && !(got.has(key) && got.get(key).out >= -m)) got.set(key, { frame: i + 1, frameId: S.frames[i].id, groupId: p.id, what: p.what, out: Math.round(-m * 10) / 10 }); }
    bad.push(...got.values());
  }
  return { bad, checked: seen, margin: Number.isFinite(worst) ? Math.round(worst * 10) / 10 : null };
}

/* --- 🐉 Song long đối chưởng: vận khí → đẩy chưởng → 2 rồng quấn thân lao vào nhau → nổ → bụi 2 người trượt lùi --- */
const FD_DEF = { charge: 1.5, push: 0.5, fly: 1.15, clash: 0.35, after: 2, col: FV_COL, colB: FV_COL, pow: 1, sz: 1, seed: 7, snd: true, cam: true, zoom: true, wide: true, angle: 0 };
const fdLen = o => o.charge + o.push + o.fly + o.clash + o.after;
function fvDuelPlan(o) {   // {a, b, at, …FD_DEF} → danh sách [{i, e}]; null = có người đang ẩn
  const T = frameStartTimes(), when = s => fvWhen(o.at, s, T), tb = o.charge + o.push + o.fly + o.clash, hit = when(tb), dr = when(o.charge + o.push), p = fvMeet(o.a, o.b, Math.max(o.at, hit.ms > 0 || hit.i === o.at ? hit.i : hit.i - 1)); if (!p) return null; const out = [], base = { a: o.pow, sz: o.sz }, add = (w, e) => out.push({ i: w.i, e: fvNorm({ ...base, ...e, ms: w.ms }) });
  for (const [g, to, col, s] of [[o.a, o.b, o.col, 0], [o.b, o.a, o.colB, 13]]) { add(when(0), { k: 'aura', g, col, d: o.charge + o.push, seed: o.seed + s }); add(dr, { k: 'dragon', g, to, col, p, d: o.fly, hold: o.clash, seed: o.seed + s + 1 }); }
  add(hit, { k: 'blast', g: o.a, to: o.b, col: o.col, p, d: Math.max(0.6, Math.min(2.6, o.after + 0.3)), seed: o.seed + 2 }); for (const [g, s] of [[o.a, 3], [o.b, 4]]) for (const f of ['L', 'R']) add(when(tb + 0.04), { k: 'dust', g, j: 'foot' + f, d: 0.6, seed: o.seed + s + (f === 'L' ? 0 : 20), a: 0.9 }); return out;
}
// thứ đang có trong đoạn mà việc áp sẽ đụng tới: hiệu ứng của 2 người, keyframe camera 2D / 3D
function fvDuelHits(o) {
  const T = frameStartTimes(), a = o.at, b = fvWhen(o.at, fdLen(o), T).i, ids = [o.a, o.b]; return { fx: fvAll().filter(q => q.i >= a && q.i <= b && (ids.includes(q.e.g) || ids.includes(q.e.to))).map(q => q.e.id), cams: o.cam && o.zoom ? S.frames.map((f, i) => (f.cam && i >= a && i <= b ? i : -1)).filter(i => i >= 0) : [], c3: o.cam && o.wide ? c3Keys(a) : [], short: Math.max(0, T[a] + fdLen(o) - T[c3Scene(a)[1] + 1]) };
}
// ghi 1 lần = 1 bước hoàn tác. c = {list, del, snd: sửa tay} + {duel: kịch bản, replace: thay thứ fvDuelHits báo, grow: cảnh ngắn thì thêm frame đứng yên ở cuối}
async function fvCommit(c) {
  const o = c.duel, res = { list: [], added: [], from: o ? o.at : S.cur, to: o ? o.at : S.cur }, h = o ? fvDuelHits(o) : null; await ppSnapStep(async () => {
    fvPut(c.list || [], c.del || [], c.snd); if (!o) return {}; const [, end] = c3Scene(o.at), n = c.grow && h.short > 0.001 ? Math.ceil(h.short * 1000 / S.frames[end].dur - 1e-6) : 0, addedFrames = n ? await c3Grow(end + 1, n) : [], list = fvDuelPlan(o); res.added = addedFrames.map(f => f.id); res.to = fvWhen(o.at, fdLen(o)).i;
    if (list) { fvPut(list, c.replace ? h.fx : [], o.snd); res.list = list; if (o.cam) fqPut([o.a, o.b], o.at, res.to, { ...o, zoom: o.zoom && (c.replace || !h.cams.length), replace: c.replace }); } return { addedFrames };
  }); fxSyncBar(); updateWaves(); lyrSync(); requestRender(); return res;
}
// đặt máy quay cho đoạn i0…i1 (gọi trong 1 ppSnapStep). wide = góc 3D đứng yên cho CẢ CẢNH, zoom = đẩy vào / lùi ra 2D
function fqPut(ids, i0, i1, o) {
  const list = fvAll(), [a, b] = c3Scene(i0);
  if (o.wide) { const c = fqWide(a, b, ids, o.angle || 0, list); if (c) { const rids = ids.map(id => (fvWho(id, i0) || {}).rid).filter(Boolean); c3Stage(a, rids); if (o.replace) for (const j of c3Keys(a)) delete S.frames[j].c3; if (!c3Keys(a).length) S.frames[a].c3 = c3Norm(c); c3Bake(a); } }
  if (o.zoom) { if (o.replace) for (let i = i0; i <= i1; i++) if (S.frames[i].cam) S.frames[i].cam = null; for (const { i, cam } of fqPush(ids, i0, i1, list)) S.frames[i].cam = cam; }
}

/* --- hình 1 khoảnh khắc như lúc phát / xuất, kể cả khi đang xem thử danh sách chưa ghi (không đụng dự án) --- */
async function fvShot(t, o = {}) {
  const { i, tIn } = zcIdx(t), f = S.frames[i], b = bgOf(f), cv = o.cv || makeCanvas(o.w || W, Math.round((o.w || W) * H / W)), x = cv.getContext('2d'), base = makeCanvas(cv.width, cv.height), y = base.getContext('2d'); await ensureLoaded(f); if (b) await ensureLoaded(b); if (o.live && !o.live()) return cv;
  const k = cv.width / W, D0 = FV_DRAFT, A0 = alClock, cams = o.cams ? S.frames.map(q => q.cam) : null, stg = o.c ? [f, S.frames[i + 1]].filter(q => q && stgOf(q)).map(q => [q, q.lip]) : [];
  try {
    if (o.list) FV_DRAFT = o.list; if (cams) { S.frames.forEach((q, n) => { const c = o.cams.find(v => v.i === n); if (c) q.cam = c.cam; }); }
    for (const [q, l] of stg) q.lip = { ...l, stg: { ...l.stg, c: o.c } };
    y.scale(k, k); drawFrameBase(y, f, b, true); x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); alClock = { i, t }; drawFrameFx0(x, i, base, t, tIn, null, c => { if (S.showPP) drawPuppet(c, ppPoseAt(i, tIn, false), ppLipAt(i, tIn)); if (S.showVec) drawVec(c, f.vec); });
  } finally { for (const [q, l] of stg) q.lip = l; FV_DRAFT = D0; alClock = A0; if (cams) S.frames.forEach((q, n) => { q.cam = cams[n]; }); x.setTransform(1, 0, 0, 1, 0, 0); } return cv;
}
