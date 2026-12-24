/* ===== ⚔ Thư viện thế kiếm V3 (TuThe-V3.json): đọc thử, ghi vào dự án, thay thế ở 1 mốc (docs/the-kiem-v3.md) =====
   3 lớp tách rời, để số liệu gốc không bao giờ bị sửa cho vừa hình:
   1. tkParse: đọc + kiểm tra tệp, KHÔNG đụng dự án. Sai phiên bản / sai số = lỗi, cảnh giữ nguyên.
   2. TK_RIG: số V3 (px tranh gốc, độ) → vị trí hông, cổ chân, góc tay, góc kiếm trên khung (G). Phép này phải lấy đúng từ form / actor trong
      NguyetDau-V3.html; chưa có thì để null và mọi lệnh ghi trả NO_TRANSFORM, không đoán.
   3. tkPut: đặt G lên các mảnh của nhân vật. Chỉ xoay mảnh và dời gốc, không kéo dài xương; thiếu tầm chân thì trả short (px).
   Dự án: S.tk = {v: 1, name, forms: [{id, name, p: {12 số gốc}, x?}], stage: {cx, y, fps}, cast: {blue, red: {r: mảnh gốc, w: layer kiếm | null, hand: L|R, nat: ±1 hướng nhìn của hình gốc, sc: cỡ nhân vật, ws: cỡ kiếm}},
   marks: [{id, at: frameId, t, d, h, spin, blue, red, own?: {blue?, red?: {số thay riêng ở mốc này}}}]}. Luôn thay bằng object mới (undo tự động);
   lưu trong IndexedDB + ZIP (timing.tk, mốc theo số frame). Mỗi frame trong đoạn là keyframe 2D thường của 2 nhân vật và 2 thanh kiếm. */
const TK_VER = 3, TK_FORMS = 20, TK_MARKS = 39, TK_ROLES = ['blue', 'red'], TK_ROLE_NAMES = { blue: '🔵 Vai xanh', red: '🔴 Vai đỏ' };
// [tên trong tệp, nhãn, đơn vị]
const TK_FIELDS = [['front', 'Chân trước: khoảng ngang từ hông', 'px'], ['back', 'Chân sau: khoảng ngang từ hông', 'px'], ['sink', 'Hạ hông', 'px'], ['lift', 'Nâng gót sau', 'px'], ['knee', 'Cổ chân trước khi bay: khoảng dọc', 'px'], ['trail', 'Cổ chân sau khi bay: khoảng dọc', 'px'],
  ['lean', 'Nghiêng thân', '°'], ['arm', 'Bắp tay cầm kiếm', '°'], ['elbow', 'Cẳng tay cầm kiếm', '°'], ['off', 'Bắp tay phụ', '°'], ['guard', 'Cẳng tay phụ', '°'], ['blade', 'Hướng kiếm', '°']];
const TK_IDS = TK_FIELDS.map(f => f[0]);
let TK_RIG = null;   // {id, mix(a, b, u) → trạng thái giữa 2 mốc, solve(trạng thái, vai, C) → G}

/* --- 1. đọc tệp --- */
const tkErr = (code, message) => ({ ok: false, error: { code, message } });
function tkVersion(o) { for (const k of ['version', 'schemaVersion', 'formatVersion', 'v']) if (o[k] !== undefined) { const m = /^\s*v?(\d+)(\.\d+)*\s*$/i.exec(String(o[k])); return { key: k, raw: String(o[k]).slice(0, 30), n: m ? +m[1] : NaN }; } return null; }
function tkParse(text) {
  let o = text; if (typeof text === 'string') { if (text.length > 5e6) return tkErr('TOO_BIG', 'Tệp lớn hơn 5 MB, không phải tệp thế kiếm.'); try { o = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) { return tkErr('NOT_JSON', 'Tệp không phải JSON hợp lệ: ' + String(e.message).slice(0, 120)); } }
  if (!rjObj(o)) return tkErr('NOT_STANCES', 'Tệp không phải thư viện thế kiếm.');
  const ver = tkVersion(o); if (ver && ver.n !== TK_VER) return tkErr('UNSUPPORTED_VERSION', `Tệp ghi phiên bản “${ver.raw}”, app chỉ đọc bản V${TK_VER}. Cảnh giữ nguyên.`);
  if (!Array.isArray(o.forms) || !Array.isArray(o.timeline)) return tkErr('NOT_STANCES', `Tệp thiếu ${['forms', 'timeline'].filter(k => !Array.isArray(o[k])).join(' và ')}.`);
  const bad = [], warn = [], forms = [], marks = [], seen = new Set(), num = v => typeof v === 'number' && Number.isFinite(v);
  if (!o.forms.length || o.forms.length > 500 || o.timeline.length > 5000) return tkErr('NOT_STANCES', 'Số thế hoặc số mốc không hợp lệ.');
  o.forms.forEach((f, i) => {
    if (!rjObj(f) || !Number.isInteger(f.id) || f.id < 1) { bad.push(`forms[${i}]: id phải là số nguyên từ 1`); return; } if (seen.has(f.id)) { bad.push(`Thế ${f.id} bị lặp id`); return; } seen.add(f.id);
    const p = {}, x = {}; for (const k in f) if (TK_IDS.includes(k)) { if (num(f[k])) p[k] = f[k]; else bad.push(`Thế ${f.id}: ${k} không phải số`); } else if (k !== 'id' && k !== 'name') x[k] = f[k];
    const miss = TK_IDS.filter(k => !(k in f)); if (miss.length) warn.push(`Thế ${f.id} không ghi: ${miss.join(', ')}`);
    forms.push({ id: f.id, name: typeof f.name === 'string' && f.name.trim() ? f.name.trim().slice(0, 80) : `Thế ${f.id}`, p, ...(Object.keys(x).length ? { x } : {}) });
  });
  let last = -Infinity;
  o.timeline.forEach((m, i) => {
    const at = `Mốc ${i + 1}`; if (!rjObj(m)) { bad.push(`${at} không phải object`); return; }
    const no = ['t', 'd', 'h', 'spin'].filter(k => !num(m[k])); if (no.length) { bad.push(`${at}: ${no.join(', ')} không phải số`); return; }
    if (m.t < 0 || m.t <= last) bad.push(`${at}: thời điểm ${m.t} giây không tăng dần`); last = m.t; for (const r of TK_ROLES) if (!seen.has(m[r])) bad.push(`${at}: ${r} trỏ tới thế ${JSON.stringify(m[r])} không có trong forms`);
    const x = {}; for (const k in m) if (!['t', 'd', 'h', 'spin', 'blue', 'red'].includes(k)) x[k] = m[k]; marks.push({ t: m.t, d: m.d, h: m.h, spin: m.spin, blue: m.blue, red: m.red, ...(Object.keys(x).length ? { x } : {}) });
  });
  if (bad.length) return { ...tkErr('BAD_DATA', `Tệp có ${bad.length} chỗ sai, app không tự sửa.`), details: bad };
  if (!ver) warn.unshift(`Tệp không ghi phiên bản; đọc theo cấu trúc V${TK_VER}`);
  if (forms.length !== TK_FORMS || marks.length !== TK_MARKS) warn.unshift(`Có ${forms.length} thế, ${marks.length} mốc; bản V3 đầy đủ có ${TK_FORMS} thế, ${TK_MARKS} mốc`);
  const used = new Set(marks.flatMap(m => [m.blue, m.red])), idle = forms.filter(f => !used.has(f.id)).map(f => f.id);
  return { ok: true, lib: { name: typeof o.name === 'string' ? o.name.slice(0, 80) : 'Thế kiếm V3', forms: structuredClone(forms), marks: structuredClone(marks) }, report: { forms: forms.length, marks: marks.length, seconds: marks.length ? marks[marks.length - 1].t : 0, roles: TK_ROLES.slice(), unusedForms: idle, warnings: warn } };
}
// nhịp hình khớp mọi mốc nhất: {fps, err: lệch lớn nhất (giây), clash: số mốc trùng hình}
function tkFps(marks) {
  let best = null; for (const fps of [12, 24, 25, 30, 50, 60]) { const at = marks.map(m => Math.round(m.t * fps)), err = Math.max(0, ...marks.map((m, i) => Math.abs(at[i] / fps - m.t))), clash = at.length - new Set(at).size, q = { fps, err, clash }; if (!best || clash < best.clash || (clash === best.clash && err < best.err - 1e-4)) best = q; } return best;
}

/* --- nhân vật --- */
const TK_NEED = ['torso', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR'];
// {vai trò: mảnh}: tay chân trái / phải theo CƠ THỂ (vwBody, 🦴 liên kết khớp), vì có nhân vật đặt vai trò theo bên màn hình. Chỉ dùng khi đủ cả 8 đoạn, không thì theo vai trò:
// trộn 2 nguồn có thể lấy 1 mảnh cho 2 bên. Không theo hình lật: kiếm ở đúng 1 mảnh tay suốt phim
const TK_BODY = { arm: 'upperArm', fore: 'foreArm', leg: 'thigh', shin: 'shin' };
function tkBody(rid) {
  const out = {}; for (const p of lyrParts(rid)) if (p.role && !out[p.role]) out[p.role] = p;
  const root = ppPart(rid), b = root ? vwBody(root).part : {}, limbs = Object.entries(TK_BODY).flatMap(([k, v]) => ['L', 'R'].map(s => [k + s, b[v + s]]));
  if (limbs.every(q => q[1])) Object.assign(out, Object.fromEntries(limbs)); return out;
}
// thiếu gì để dựng: [{role, text, need}] (need = không có thì không dựng được)
function tkMissing(c) {
  const root = c && ppPart(c.r); if (!root || root.parent) return [{ role: 'character', text: 'Chưa chọn nhân vật', need: true }];
  const body = tkBody(c.r), out = TK_NEED.filter(r => !body[r]).map(r => ({ role: r, text: PP_ROLES[r], need: r !== 'head' })); if (!c.w || !ppPart(c.w)) out.push({ role: 'sword', text: 'Kiếm (layer đạo cụ)', need: false }); return out;
}
// lựa chọn mặc định cho nhân vật r ở frame đang xem: kiếm đang cầm, tay cầm, hướng nhìn của hình gốc
function tkCast(r, w) {
  const f = curFrame(), held = ppRoots().map(p => ({ p, h: p.id !== r && kcHolder(f, p.id) })).filter(q => q.h && ppCharOf(ppPart(q.h.id)) === r), one = (w && held.find(q => q.p.id === w)) || held[0], id = w === undefined ? (one ? one.p.id : null) : w, by = one && one.p.id === id && ppPart(one.h.id), root = ppPart(r), a = root.vw ? vwAngleOf(root.vw.k) : null;
  const body = tkBody(r), nat = root.fc && root.fc.nat ? root.fc.nat : a !== null && Math.abs(Math.sin(a * DEG)) > 0.5 ? (a < 180 ? 1 : -1) : gaitFacing(body.head) < 0 ? -1 : 1;
  return { r, w: id, hand: by && (by === body.armL || by === body.foreL) ? 'L' : 'R', nat, sc: Math.sqrt(Math.abs((ppQ(f, r).sx ?? 1) * (ppQ(f, r).sy ?? 1))) || 1, ws: id ? kcScaleOf(ppMats(ppPoseFor0(f))[id]) : 1 };
}
// độ dài đo trên hình gốc (px khung, chưa co giãn)
function tkMeasure(rid) {
  const M = ppMats({}), at = (p, q) => mApply(M[p.id], q.x, q.y), piv = p => at(p, { x: p.px, y: p.py }), d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), body = tkBody(rid), P = r => body[r], two = (a, b) => ['L', 'R'].map(s => P(a + s) && P(b + s) ? [d(piv(P(a + s)), piv(P(b + s))), d(piv(P(b + s)), at(P(b + s), ppTipOf(P(b + s))))] : [0, 0]);
  const L = two('leg', 'shin'), A = two('arm', 'fore'); return { thigh: Math.min(L[0][0], L[1][0]), shin: Math.min(L[0][1], L[1][1]), upper: Math.min(A[0][0], A[1][0]), fore: Math.min(A[0][1], A[1][1]) };
}

/* --- 3. đặt lên hình. G = {face: ±1 (mặt nhìn phải / trái), hip: {x, y}, feet: {L, R: {x, y} cổ chân}, lean (độ, dương = nghiêng theo chiều kim đồng hồ), head?,
   arms: {L, R: [bắp tay, cẳng tay]}, blade?, spin, pivot: {x, y}}; góc theo màn hình: 0 = phải, 90 = xuống --- */
const TK_POSE = ['r', 'dx', 'dy', 'sx', 'sy', 'ws', 'pz', 'nb', 'lf', 'pf', 'fl', 'vm', 'gh', 'pin'];
function tkPut(f, c, G, body = tkBody(c.r)) {
  const parts = lyrParts(c.r), P = r => body[r], root = ppPart(c.r), out = { short: 0 }; f.pp = { ...(f.pp || {}) };
  for (const p of parts) { const q = { ...(f.pp[p.id] || {}) }; for (const k of TK_POSE) delete q[k]; f.pp[p.id] = q; } const R = f.pp[c.r]; if (G.face !== c.nat) R.fl = 1; R.sx = R.sy = c.sc || 1; R.jx = 1;   // góc V3 là góc đã duyệt: 📐 không kẹp lại
  const mats = () => ppMats(f.pp), at = (p, q, M = mats()) => mApply(M[p.id], q.x, q.y), piv = p => ({ x: p.px, y: p.py }), ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const turn = (p, deg) => { const q = f.pp[p.id]; q.r = (q.r || 0) + deg * (p.parent ? ppTurnSg(p, mats(), q) : 1); }, aim = (p, to, deg) => { const M = mats(); turn(p, wrapRad(deg * DEG - ang(at(p, piv(p), M), at(p, to, M))) / DEG); };
  const T = P('torso') || root; turn(T, G.lean || 0); if (Number.isFinite(G.head) && P('head')) turn(P('head'), G.head);
  const hipL = P('legL'), hipR = P('legR'); { const M = mats(), a = at(hipL, piv(hipL), M), b = at(hipR, piv(hipR), M); R.dx = (R.dx || 0) + G.hip.x - (a.x + b.x) / 2; R.dy = (R.dy || 0) + G.hip.y - (a.y + b.y) / 2; }
  for (const s of ['L', 'R']) {   // chân: 2 đoạn giữ nguyên độ dài, gối luôn gập về phía mặt
    const up = P('leg' + s), lo = P('shin' + s), M = mats(), h = at(up, piv(up), M), k = at(lo, piv(lo), M), e = at(lo, ppTipOf(lo), M), a = Math.hypot(k.x - h.x, k.y - h.y), b = Math.hypot(e.x - k.x, e.y - k.y), t = G.feet[s], far = Math.hypot(t.x - h.x, t.y - h.y), d = clamp(far, Math.abs(a - b) + 1e-3, a + b - 1e-3);
    out.short = Math.max(out.short, Math.abs(far - d)); const th = ang(h, t) - G.face * Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), K = { x: h.x + a * Math.cos(th), y: h.y + a * Math.sin(th) }; aim(up, piv(lo), th / DEG); aim(lo, ppTipOf(lo), ang(K, t) / DEG);
  }
  for (const s of ['L', 'R']) { const up = P('arm' + s), lo = P('fore' + s); aim(up, piv(lo), G.arms[s][0]); aim(lo, ppTipOf(lo), G.arms[s][1]); }
  const w = c.w && ppPart(c.w); if (w && Number.isFinite(G.blade)) {   // 🗡 chuôi ở bàn tay, thân kiếm đúng góc
    const h = P('fore' + c.hand), M = mats(), g = at(h, ppTipOf(h), M), sh = kcShaft(w), s = c.ws || 1, W1 = mMul(mMul(mMul(mT(g.x, g.y), mR(G.blade * DEG)), mS(s, s * (G.face === c.nat ? 1 : -1))), mMul(mR(-ang(sh.g, sh.b)), mT(-sh.g.x, -sh.g.y)));
    const q = { ...(f.pp[w.id] || {}), tgh: { id: h.id, rel: mMul(mInv(M[h.id]), W1) } }; delete q.tgo; delete q.viewTarget; f.pp[w.id] = q;
  }
  if (G.spin) {   // xoay cả người quanh tâm; giữ nguyên số vòng (360 vẫn là 360, không quấn về 0)
    const c0 = G.pivot || G.hip, M = mats(), o = at(root, piv(root), M), a = G.spin * DEG, x = o.x - c0.x, y = o.y - c0.y; R.r = (R.r || 0) + G.spin; R.dx += c0.x + x * Math.cos(a) - y * Math.sin(a) - o.x; R.dy += c0.y + x * Math.sin(a) + y * Math.cos(a) - o.y;
  }
  return out;
}

/* --- dữ liệu trong dự án --- */
const tkForm = (T, id) => T.forms.find(f => f.id === id);
const tkValsIn = (T, m, role) => ({ ...tkForm(T, m[role]).p, ...((m.own && m.own[role]) || {}) });
const tkVals = (m, role) => tkValsIn(S.tk, m, role);
// mốc còn frame, theo thứ tự trên dòng thời gian: [{m, i}]
const tkList = (T = S.tk) => { if (!T) return []; const at = new Map(S.frames.map((f, i) => [f.id, i])); return T.marks.filter(m => at.has(m.at)).map(m => ({ m, i: at.get(m.at) })).sort((a, b) => a.i - b.i); };
const tkState = (T, m, role) => ({ t: m.t, d: m.d, h: m.h, spin: m.spin, form: m[role], vals: tkValsIn(T, m, role), x: m.x });
function tkClean(o) {
  const n = v => Number.isFinite(v), c = q => rjObj(q) && typeof q.r === 'string' && (q.hand === 'L' || q.hand === 'R'); if (!rjObj(o) || o.v !== 1 || !Array.isArray(o.forms) || !Array.isArray(o.marks) || !rjObj(o.stage) || !rjObj(o.cast) || !TK_ROLES.every(r => c(o.cast[r]))) return null;
  const forms = o.forms.filter(f => rjObj(f) && Number.isInteger(f.id) && rjObj(f.p)), ids = new Set(forms.map(f => f.id)); return { ...o, forms, marks: o.marks.filter(m => rjObj(m) && typeof m.at === 'string' && ['t', 'd', 'h', 'spin'].every(k => n(m[k])) && TK_ROLES.every(r => ids.has(m[r]))) };
}
const tkZipOut = () => { if (!S.tk) return null; const { marks, ...r } = S.tk; void marks; return { ...r, marks: tkList().map(({ m, i }) => { const { at, ...q } = m; void at; return { ...q, frame: i + 1 }; }) }; };
const tkZipIn = (o, frames) => (rjObj(o) && Array.isArray(o.marks) ? tkClean({ ...o, marks: o.marks.filter(m => rjObj(m) && frames[(m.frame | 0) - 1]).map(({ frame, ...m }) => ({ ...m, at: frames[(frame | 0) - 1].id })) }) : null);

/* --- ghi --- */
const tkC = (T, role) => ({ ...T.stage, role, cast: T.cast[role], size: tkMeasure(T.cast[role].r) });
// dựng lại 1 vai ở các frame a…b (trong 1 ppSnapStep có sẵn); short = thiếu tầm chân lớn nhất
function tkBake(role, a, b) {
  const T = S.tk, c = T.cast[role], L = tkList(T), C = tkC(T, role), body = tkBody(c.r), group = ppPart(c.r).vw ? vwGroup(c.r) : [], res = { frames: 0, short: 0 }; let k = 0;
  for (let i = Math.max(a, L[0].i); i <= Math.min(b, L[L.length - 1].i); i++) {
    while (k < L.length - 2 && L[k + 1].i <= i) k++; const A = L[k], B = L[k + 1] || A, u = B.i > A.i ? (i - A.i) / (B.i - A.i) : 0, sa = tkState(T, A.m, role), sb = tkState(T, B.m, role), f = S.frames[i];
    const lip = { ...(f.lip || {}) }, drop = (key, ids) => { if (lip[key]) { lip[key] = { ...lip[key] }; for (const id of ids) delete lip[key][id]; } }; drop('mv', [c.r, c.w]); if (lip.stg && lip.stg.on) { lip.stg = { ...lip.stg, on: { ...lip.stg.on } }; for (const id of [c.r, c.w]) delete lip.stg.on[id]; } lip.off = { ...(lip.off || {}) }; for (const g of group) lip.off[g.id] = 1; for (const id of [c.r, c.w]) delete lip.off[id]; f.lip = lip;
    const r = tkPut(f, c, TK_RIG.solve(u <= 0 ? sa : u >= 1 ? sb : TK_RIG.mix(sa, sb, u), role, C), body); res.short = Math.max(res.short, r.short); for (const id of [c.r, c.w]) if (id) ppLayerSetKey(f, id, true); f.ver++; f.playKey = ''; markEdited(f); queueThumbFor(f); res.frames++;
  } return res;
}
const tkBlock = cast => { if (!TK_RIG) return tkErr('NO_TRANSFORM', 'Chưa có phép dựng hình lấy từ NguyetDau-V3.html nên app chưa ghi vào dự án.'); if (!cast) return null; if (TK_ROLES.some(r => !cast[r]) || cast.blue.r === cast.red.r) return tkErr('BAD_CAST', 'Cần chọn 2 nhân vật khác nhau cho vai xanh và vai đỏ.'); if (cast.blue.w && cast.blue.w === cast.red.w) return tkErr('BAD_CAST', 'Hai vai cần 2 thanh kiếm riêng.'); const m = TK_ROLES.flatMap(r => tkMissing(cast[r]).filter(q => q.need).map(q => `${TK_ROLE_NAMES[r]}: ${q.text}`)); return m.length ? tkErr('MISSING_PARTS', 'Thiếu bộ phận: ' + m.join(', ')) : null; };
// ghi cả đoạn vào SAU frame đang xem: frame cũ và hình gốc không đổi. 1 bước hoàn tác
async function tkApply(lib, cast, opt = {}) {
  const no = tkBlock(cast); if (no) return no; if (S.tk && tkList().length) return tkErr('ALREADY', 'Dự án đã có một đoạn thế kiếm. Hoàn tác hoặc xoá các frame đó, hoặc dùng dự án khác.'); if (!lib.marks.length) return tkErr('BAD_DATA', 'Tệp không có mốc nào.');
  const pick = tkFps(lib.marks), fps = opt.fps || pick.fps, idx = lib.marks.map(m => Math.round(m.t * fps)), n = idx[idx.length - 1] + 1; if (new Set(idx).size < idx.length) return tkErr('FPS_TOO_LOW', `Ở ${fps} hình/giây có 2 mốc rơi vào cùng 1 hình.`);
  const src = curFrame(), at = S.cur; await ensureLoaded(src); const P0 = ppPoseFor0(src), y = Math.max(...TK_ROLES.map(r => pbLowest(cast[r].r, P0)).filter(Number.isFinite)); let res = null;
  await ppSnapStep(() => {
    const add = Array.from({ length: n }, () => { const f = prodHold(src); f.dur = 1000 / fps; return f; }); S.frames.splice(at + 1, 0, ...add); for (const r of TK_ROLES) if (cast[r].w) { const w = ppPart(cast[r].w); if (w.tg) kcBake(w.id); }
    S.tk = { v: 1, name: lib.name, rig: TK_RIG.id, forms: structuredClone(lib.forms), stage: { cx: W / 2, y: Number.isFinite(y) ? y : H * 0.9, fps }, cast: { blue: { ...cast.blue }, red: { ...cast.red } }, marks: lib.marks.map((m, i) => ({ ...structuredClone(m), id: newId(), at: add[idx[i]].id })) };
    const R = TK_ROLES.map(r => tkBake(r, at + 1, at + n)); res = { ok: true, from: at + 1, frames: n, fps, timeError: Math.max(...lib.marks.map((m, i) => Math.abs(idx[i] / fps - m.t))), short: Math.max(...R.map(q => q.short)) }; return {};
  }); return res;
}
// đổi dữ liệu 1 vai ở vài mốc rồi dựng lại đúng vai đó, từ sau mốc trước tới trước mốc sau
async function tkEdit(role, ids, change) {
  const no = tkBlock(S.tk && S.tk.cast); if (no) return no; const L = tkList(), hit = L.map((q, k) => (ids.includes(q.m.id) ? k : -1)).filter(k => k >= 0); if (!TK_ROLES.includes(role) || !hit.length) return tkErr('MARK_NOT_FOUND', 'Không tìm thấy mốc.'); const res = { ok: true, frames: 0, short: 0 };
  await ppSnapStep(() => { S.tk = change(S.tk); const done = new Set(); for (const k of hit) for (let i = k ? L[k - 1].i + 1 : L[k].i; i <= (L[k + 1] ? L[k + 1].i - 1 : L[k].i); i++) done.add(i); for (const i of done) { const r = tkBake(role, i, i); res.frames += r.frames; res.short = Math.max(res.short, r.short); } return {}; }); return res;
}
const tkMarkWith = (id, fn) => T => ({ ...T, marks: T.marks.map(m => (m.id === id ? fn({ ...m }) : m)) });
const tkOwn = (m, role, v) => { const own = { ...(m.own || {}) }; if (v && Object.keys(v).length) own[role] = v; else delete own[role]; if (Object.keys(own).length) m.own = own; else delete m.own; return m; };
const tkNums = p => rjObj(p) && Object.keys(p).every(k => TK_IDS.includes(k) && Number.isFinite(p[k]));
// thay thế ở 1 mốc của 1 vai (số thay riêng của mốc đó bỏ đi)
const tkSetForm = async (markId, role, formId) => (S.tk && !tkForm(S.tk, formId) ? tkErr('FORM_NOT_FOUND', `Không có thế ${formId}.`) : tkEdit(role, [markId], tkMarkWith(markId, m => tkOwn({ ...m, [role]: formId }, role, null))));
// áp dụng 1 lần: chỉ mốc này, mẫu dùng chung không đổi. null = bỏ
const tkSetOwn = async (markId, role, patch) => (patch !== null && !tkNums(patch) ? tkErr('BAD_DATA', 'Chỉ nhận 12 số của thế.') : tkEdit(role, [markId], tkMarkWith(markId, m => tkOwn(m, role, patch && { ...patch }))));
// cập nhật mẫu dùng chung trong dự án: mọi mốc đang dùng thế đó, cả 2 vai, 1 bước hoàn tác
async function tkSetShared(formId, patch) {
  const no = tkBlock(S.tk && S.tk.cast); if (no) return no; if (!tkForm(S.tk, formId)) return tkErr('FORM_NOT_FOUND', `Không có thế ${formId}.`); if (!tkNums(patch)) return tkErr('BAD_DATA', 'Chỉ nhận 12 số của thế.'); const res = { ok: true, frames: 0, short: 0 };
  await ppSnapStep(() => { S.tk = { ...S.tk, forms: S.tk.forms.map(f => (f.id === formId ? { ...f, p: { ...f.p, ...patch } } : f)) }; const L = tkList(); for (const role of TK_ROLES) { const done = new Set(); L.forEach((q, k) => { if (q.m[role] === formId) for (let i = k ? L[k - 1].i + 1 : q.i; i <= (L[k + 1] ? L[k + 1].i - 1 : q.i); i++) done.add(i); }); for (const i of done) { const r = tkBake(role, i, i); res.frames += r.frames; res.short = Math.max(res.short, r.short); } } return {}; }); return res;
}
// frame nháp của 1 nhân vật ở 1 thế (ảnh nhỏ, xem thử): không ghi gì. null = chưa dựng được
function tkDraft(c, vals, role = 'blue', st = {}) {
  if (!TK_RIG || tkMissing(c).some(q => q.need)) return null; const f = { id: 'tk-draft', pp: ppClone(curFrame().pp), lip: null }, stage = S.tk ? S.tk.stage : { cx: W / 2, y: H * 0.9, fps: 25 };
  const short = tkPut(f, c, TK_RIG.solve({ t: 0, d: 0, h: 0, spin: 0, ...st, vals }, role, { ...stage, role, cast: c, size: tkMeasure(c.r) })).short; return { pp: f.pp, short };
}
