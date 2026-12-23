/* ===== 🦴 Liên kết khớp giữa các góc nhân vật (R2, docs/rig-r2.md): danh mục khớp, dữ liệu, toạ độ, tư thế nghỉ, kiểm tra =====
   Mỗi góc (mảnh gốc có p.vw, char-views.js) giữ mapping RIÊNG trên chính mảnh gốc đó, qua ppPartMeta (lưu, ZIP, 🧍 Kho, 📮, undo):
     p.rj = { v: 1, k: khoá góc lúc liên kết, side?: 'same' | 'swap', mirrorSwap?: true,
              joints:  { elbowR: {partId, type, x?, y?, source: 'manual' | 'auto', confidence?, method?, conflict?} },
              bones:   { upperArmR: {partId, …} },            // mảnh hình vẽ đoạn xương đó (tuỳ chọn)
              anchors: { gripR: {partId, type, x?, y?, name?, source, …} },
              rest:    tư thế nghỉ (rjRestMake) | null }
   Không sửa tại chỗ: mỗi lần đổi là object mới, để undo tự động giữ được bản cũ.
   - Joint = điểm giải phẫu · Bone = đoạn nối 2 joint · Part = mảnh hình (S.pp.parts) · Anchor = điểm chức năng (cầm, chạm đất…).
     1 mảnh chứa được nhiều joint; joint không cần có hình riêng.
   - type: pivot (khớp xoay của mảnh) · tip (đầu mút) · point (điểm tự đặt trên mảnh) · virtual (khớp ảo neo vào mảnh) ·
     hidden (có nhưng bị che; vị trí nếu có là ước lượng) · none (nhân vật này không có). Không có mục nào = chưa thiết lập.
   - Toạ độ x, y: hệ HÌNH GỐC của góc đó (cùng hệ với px / py / tip của mảnh, lúc mọi mảnh chưa xoay). Vị trí trên khung =
     ppMats()[mảnh] · (x, y), nên điểm tự đi theo khi mảnh dời, xoay, lật, đổi cỡ. Không lưu toạ độ màn hình.
   - L / R = trái / phải GIẢI PHẪU của nhân vật. Vai trò p.role (armL…) của app cũ đặt theo phía màn hình nên thường ngược với giải
     phẫu; `side` ghi cách hiểu nhãn đó (same = đúng bên, swap = ngược bên). p.role không bao giờ bị sửa.
   rig-joints-auto.js = tự nhận diện · rig-joints-ui.js = bảng 🦴 Liên kết khớp · rig-joints-api.js = window.FrameStudioRig. */
const RJ_TYPES = { pivot: 'Khớp xoay của mảnh', tip: 'Đầu mút của mảnh', point: 'Điểm tự đặt', virtual: 'Khớp ảo', hidden: 'Bị che', none: 'Không áp dụng' };
// [id, tên, khớp cha]; bên L/R sinh ra từ danh sách một bên. id là hợp đồng với AI bên ngoài: không đổi tên
const RJ_JOINTS = (() => {
  const mid = [['root', 'Gốc nhân vật', null], ['pelvis', 'Hông (giữa)', 'root'], ['spine', 'Cột sống', 'pelvis'], ['chest', 'Ngực', 'spine'], ['neck', 'Cổ', 'chest'], ['head', 'Đầu', 'neck']];
  const one = [['shoulder', 'Vai', 'chest'], ['elbow', 'Khuỷu tay', 'shoulder'], ['wrist', 'Cổ tay', 'elbow'], ['hand', 'Bàn tay', 'wrist'], ['hip', 'Khớp hông', 'pelvis'], ['knee', 'Đầu gối', 'hip'], ['ankle', 'Cổ chân', 'knee'], ['foot', 'Bàn chân', 'ankle'], ['toe', 'Mũi chân', 'foot']];
  const own = new Set(one.map(j => j[0])), out = mid.map(([id, name, parent]) => ({ id, name, parent, side: null }));
  for (const s of ['L', 'R']) for (const [id, name, par] of one) out.push({ id: id + s, name: `${name} ${s === 'L' ? 'trái' : 'phải'}`, parent: own.has(par) ? par + s : par, side: s });
  return out;
})();
const RJ_BONES = [{ id: 'lowerSpine', name: 'Bụng', from: 'pelvis', to: 'spine', side: null }, { id: 'upperSpine', name: 'Lưng', from: 'spine', to: 'chest', side: null }, { id: 'neckBone', name: 'Cổ', from: 'neck', to: 'head', side: null },
  ...['L', 'R'].flatMap(s => [['upperArm', 'Bắp tay', 'shoulder', 'elbow'], ['foreArm', 'Cẳng tay', 'elbow', 'wrist'], ['palm', 'Bàn tay', 'wrist', 'hand'], ['thigh', 'Đùi', 'hip', 'knee'], ['shin', 'Ống chân', 'knee', 'ankle'], ['sole', 'Bàn chân', 'ankle', 'foot']]
    .map(([id, name, a, b]) => ({ id: id + s, name: `${name} ${s === 'L' ? 'trái' : 'phải'}`, from: a + s, to: b + s, side: s })))];
const RJ_ANCHORS = [['rootOrigin', 'Gốc nhân vật'], ['groundL', 'Chân trái chạm đất'], ['groundR', 'Chân phải chạm đất'], ['gripL', 'Cầm đồ tay trái'], ['gripR', 'Cầm đồ tay phải'], ['palmL', 'Lòng bàn tay trái'], ['palmR', 'Lòng bàn tay phải'],
  ['fistL', 'Nắm đấm trái'], ['fistR', 'Nắm đấm phải'], ['headCenter', 'Tâm đầu'], ['chestCenter', 'Tâm ngực'], ['pelvisCenter', 'Tâm hông'], ['eyeCenter', 'Tâm mắt'], ['mouthCenter', 'Tâm miệng']].map(([id, name]) => ({ id, name, side: /[LR]$/.test(id) ? id.slice(-1) : null }));
const RJ_J = new Map(RJ_JOINTS.map(j => [j.id, j])), RJ_B = new Map(RJ_BONES.map(b => [b.id, b])), RJ_A = new Map(RJ_ANCHORS.map(a => [a.id, a]));
const RJ_ID = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;   // id điểm neo tự thêm
const rjParts = id => lyrParts(id).filter(p => !p.psh);   // 🎭 mảnh giữ chỗ cho hình thay không thuộc bộ xương
const rjHas = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const rjFlipId = id => (/[LR]$/.test(id) && (RJ_J.has(id) || RJ_B.has(id) || RJ_A.has(id)) ? id.slice(0, -1) + (id.endsWith('L') ? 'R' : 'L') : id);
const rjEmpty = kind => ({ v: 1, k: kind || null, joints: {}, bones: {}, anchors: {}, rest: null });
const rjCopy = m => (m ? JSON.parse(JSON.stringify(m)) : m);
const rjObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
// mapping của 1 góc, luôn đủ các ngăn. Trả bản sao: người gọi sửa thoải mái. File hỏng: mục không đọc được thành kiểu 'invalid' (rjCheck báo lỗi), không làm sập app
function rjOf(root) {
  const m = rjCopy(root.rj), e = rjEmpty(root.vw && root.vw.k); if (!rjObj(m)) return e;
  const box = o => Object.fromEntries(Object.entries(rjObj(o) ? o : {}).map(([k, b]) => [k, rjObj(b) ? b : { type: 'invalid' }])), clean = o => Object.fromEntries(Object.entries(rjObj(o) ? o : {}).filter(([, v]) => rjObj(v))), R = rjObj(m.rest) && rjObj(m.rest.parts) ? m.rest : null;
  return { ...e, ...m, joints: box(m.joints), bones: box(m.bones), anchors: box(m.anchors), rest: R && { ...R, pose: clean(R.pose), joints: clean(R.joints), bones: clean(R.bones), parts: clean(R.parts) } };
}
const rjBlank = m => !m || !(Object.keys(m.joints || {}).length || Object.keys(m.bones || {}).length || Object.keys(m.anchors || {}).length || m.rest || m.side || m.mirrorSwap);
// ghi mapping của 1 hay nhiều góc: list = [[mảnh gốc, mapping]], tất cả trong 1 bước hoàn tác. Trả false nếu không có gì đổi
async function rjWrite(list) {
  const todo = list.map(([r, m]) => [r, rjBlank(m) ? null : rjCopy(m)]).filter(([r, m]) => JSON.stringify(r.rj || null) !== JSON.stringify(m)); if (!todo.length) return false;
  await ppSnapStep(() => { for (const [r, m] of todo) r.rj = m; });
  return true;
}

/* --- toạ độ --- */
// đầu mút, KHÔNG ghi vào mảnh (ppTipOf nhớ kết quả vào p.tip, undo tự động sẽ tưởng là 1 lần sửa)
function rjTip(p) { if (p.tip) return p.tip; if (!p.c) return { x: p.px, y: p.py }; const had = 'tip' in p, was = p.tip, t = ppTipOf(p); if (had) p.tip = was; else delete p.tip; return t; }
// binding → {p, x, y} trong hệ hình gốc; null = không có vị trí (thiếu mảnh, toạ độ hỏng, bị che mà không ước lượng, không áp dụng)
function rjLocal(b) {
  const p = b && b.partId && ppPart(b.partId); if (!p || b.type === 'none') return null;
  if (b.type === 'pivot') return { p, x: p.px, y: p.py };
  if (b.type === 'tip') { const t = rjTip(p); return { p, x: t.x, y: t.y }; }
  return Number.isFinite(b.x) && Number.isFinite(b.y) ? { p, x: b.x, y: b.y } : null;
}
// vị trí trên khung ở tư thế có ma trận M
function rjAt(b, M) { const l = rjLocal(b), m = l && M[l.p.id]; if (!m) return null; const w = mApply(m, l.x, l.y); return Number.isFinite(w.x) && Number.isFinite(w.y) ? w : null; }
// ma trận của frame thật (có 〰 đường đi, 🎯 gắn theo, 🏟 sân khấu; chưa có camera)
const rjFrameMats = f => ppMats(ppPoseFor0(f) || {});
// điểm trên khung → hệ hình gốc của mảnh p
const rjToLocal = (p, M, w) => mApply(mInv(M[p.id]), w.x, w.y);
// hệ toạ độ NHÂN VẬT: gốc ở khớp mảnh gốc, chưa tính dời / xoay / cỡ / lật của cả người; x sang phải hình gốc, y xuống dưới
function rjToChar(root, M, w) { const q = mApply(mInv(M[root.id]), w.x, w.y); return { x: q.x - root.px, y: q.y - root.py }; }
const rjR = v => Math.round(v * 1000) / 1000;
const rjPt = p => ({ x: rjR(p.x), y: rjR(p.y) });

/* --- tư thế nghỉ: của riêng từng góc, đo trong hệ toạ độ nhân vật --- */
const RJ_POSE = ['r', 'dx', 'dy', 'sx', 'sy', 'ws', 'pz', 'nb', 'lf', 'b'];   // phần dáng của tư thế mảnh; không gồm hình thay thế, ẩn, đồ gắn theo
function rjPoseOf(root, pp) {
  const out = {};
  for (const p of rjParts(root.id)) {
    const q = pp && pp[p.id], o = {}; if (!q) continue;
    for (const k of p.id === root.id ? ['r'] : RJ_POSE) if (q[k] !== undefined && q[k] !== null) o[k] = rjCopy(q[k]);
    if (p.id === root.id && q.fl && o.r) o.r = -o.r;   // đang lật ngang: nghiêng ghi theo hình gốc
    if (Object.keys(o).length) out[p.id] = o;
  }
  return out;
}
// đo khớp + xương + mảnh ở tư thế pose = {partId: q}. mapping quyết định khớp nằm ở đâu
function rjMeasure(root, map, pose) {
  const M = ppMats(pose), joints = {}, bones = {}, parts = {};
  for (const j of RJ_JOINTS) { const w = rjHas(map.joints, j.id) && rjAt(map.joints[j.id], M); if (w) joints[j.id] = rjPt(rjToChar(root, M, w)); }
  for (const b of RJ_BONES) { const a = joints[b.from], c = joints[b.to]; if (a && c) bones[b.id] = { length: rjR(Math.hypot(c.x - a.x, c.y - a.y)), angle: rjR(Math.atan2(c.y - a.y, c.x - a.x) / DEG) }; }
  // pivot so với khớp mảnh gốc, tip so với pivot: cả nhân vật dời chỗ (🧍 Kho, khung cỡ khác) thì số không đổi
  for (const p of rjParts(root.id)) { const t = rjTip(p), q = pose[p.id] || {}; parts[p.id] = { parentId: p.parent || null, pivot: rjPt({ x: p.px - root.px, y: p.py - root.py }), tip: rjPt({ x: t.x - p.px, y: t.y - p.py }), rotation: rjR(q.r || 0) }; }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of rjParts(root.id)) if (p.c && !p.tg) for (const [x, y] of [[p.ox, p.oy], [p.ox + p.c.width, p.oy], [p.ox, p.oy + p.c.height], [p.ox + p.c.width, p.oy + p.c.height]]) { const c = rjToChar(root, M, mApply(M[p.id], x, y)); x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x); y1 = Math.max(y1, c.y); }
  return { joints, bones, parts, size: x1 >= x0 ? { width: rjR(x1 - x0), height: rjR(y1 - y0) } : { width: 0, height: 0 } };
}
// f = frame lấy dáng; null = dáng lúc cắt / ghép (mọi mảnh chưa xoay)
function rjRestMake(root, map, f) { const pose = f ? rjPoseOf(root, f.pp) : {}; return { v: 1, frameId: f ? f.id : null, pose, ...rjMeasure(root, map, pose) }; }
// đo lại với khớp / mapping bây giờ, giữ nguyên dáng nghỉ đã chọn
function rjRestAgain(root, map) { const old = map.rest || {}, pose = Object.fromEntries(Object.entries(old.pose || {}).filter(([id]) => { const p = ppPart(id); return p && (ppCharOf(p) || p.id) === root.id; })); return { v: 1, frameId: old.frameId || null, pose, ...rjMeasure(root, map, pose) }; }
// vì sao tư thế nghỉ không còn khớp với bộ xương bây giờ: [{code, text, partId?, jointId?}]
function rjRestDiff(root, map) {
  const R = map.rest; if (!R) return []; const out = [], now = rjParts(root.id), ids = new Set(now.map(p => p.id)), was = R.parts || {}, off = (a, b, d) => !a || !b || Math.hypot(a.x - b.x, a.y - b.y) > d;
  const gone = Object.keys(was).filter(id => !ids.has(id)).length + (R.lost || 0); if (gone) out.push({ code: 'REST_PART_GONE', text: `${gone} mảnh có lúc đặt tư thế nghỉ nay không còn` });
  const cur = rjMeasure(root, map, rjRestAgain(root, map).pose);
  for (const p of now) {
    const a = was[p.id], b = cur.parts[p.id], nm = rkName(p); if (!a) { out.push({ code: 'REST_PART_NEW', partId: p.id, text: `Mảnh “${nm}” được thêm sau khi đặt tư thế nghỉ` }); continue; }
    if ((a.parentId || null) !== b.parentId) out.push({ code: 'REST_PARENT', partId: p.id, text: `Mảnh “${nm}” đã gắn sang mảnh cha khác` });
    if (off(a.pivot, b.pivot, 1) || off(a.tip, b.tip, 1)) out.push({ code: 'REST_PIVOT', partId: p.id, text: `Khớp hoặc đầu mút của “${nm}” đã dời` });
  }
  for (const j of RJ_JOINTS) { const a = (R.joints || {})[j.id], b = cur.joints[j.id]; if ((a || b) && off(a, b, 1)) out.push({ code: 'REST_JOINT', jointId: j.id, text: `Khớp ${j.name} ${!a ? 'chưa có' : !b ? 'không còn vị trí' : 'nằm khác chỗ'} so với tư thế nghỉ` }); }
  return out;
}
// đưa góc root về tư thế nghỉ ở các frame fr (chỉ số): giữ chỗ bàn chân, cỡ, lật, hình đang hiện. Frame khác không đổi hình. 1 bước hoàn tác
async function rjRestApply(root, rest, fr) {
  const list = fr.map(i => S.frames[i]).filter(Boolean); if (!list.length) return 0;
  await ppSnapStep(() => vwGuard(fr, [root.id], root, () => {
    for (const f of list) {
      const stand = vwStand(f, root.id); f.pp = { ...(f.pp || {}) };
      for (const p of rjParts(root.id)) {
        const q = { ...(f.pp[p.id] || {}) }, n = (rest.pose || {})[p.id] || {};
        if (p.id === root.id) { const r = (n.r || 0) * (q.fl ? -1 : 1); if (r) q.r = r; else delete q.r; } else { for (const k of RJ_POSE) delete q[k]; Object.assign(q, rjCopy(n)); }
        if (Object.keys(q).length) f.pp[p.id] = q; else delete f.pp[p.id];
      }
      const b = stand && vwStand(f, root.id); if (b) { const q = ppQ(f, root.id); q.dx = (q.dx || 0) + stand.x - b.x; q.dy = (q.dy || 0) + stand.y - b.y; }
      ppLayerSetKey(f, root.id, true); f.ver++; markEdited(f); queueThumbFor(f);
    }
  }));
  return list.length;
}

/* --- id đổi theo nhân vật: 🧍 Kho, nhân bản, 📮, 📋 hồ sơ ---
   map(id cũ) → id mới | null. Mảnh không đi theo thì partId = null (báo lỗi, người dùng gắn lại), không bao giờ trỏ về nhân vật cũ.
   dx, dy = nhân vật mới đặt lệch bao nhiêu so với bản ghi (khung cỡ khác) */
function rjRemap(m, map, dx = 0, dy = 0) {
  if (!rjObj(m)) return null;
  const one = o => Object.fromEntries(Object.entries(o || {}).map(([k, b]) => [k, { ...b, ...(rjObj(b) && 'partId' in b ? { partId: map(b.partId) || null } : {}), ...(rjObj(b) && Number.isFinite(b.x) ? { x: b.x + dx, y: b.y + dy } : {}) }]));
  const out = { ...rjCopy(m), joints: one(m.joints), bones: one(m.bones), anchors: one(m.anchors) };
  if (rjObj(m.rest)) {
    const key = o => Object.fromEntries(Object.entries(o || {}).filter(([id]) => map(id)).map(([id, v]) => [map(id), v])), n = Object.keys(m.rest.parts || {}).filter(id => !map(id)).length;
    out.rest = { ...rjCopy(m.rest), frameId: null, pose: key(rjCopy(m.rest.pose)), parts: Object.fromEntries(Object.entries(key(rjCopy(m.rest.parts))).map(([id, v]) => [id, { ...v, parentId: map(v.parentId) || null }])) };
    if (n) out.rest.lost = (m.rest.lost || 0) + n;
  }
  return out;
}

/* --- phía giải phẫu ---
   Hướng bên PHẢI của nhân vật khi quay góc a (0° nhìn người xem, tăng khi quay sang phải màn hình): x màn hình = −cos a,
   về phía người xem = sin a. Ở 0° tay phải nằm bên trái màn hình; 180° thì bên phải; 90° thì là tay gần người xem. */
function rjFacing(kind) { const a = vwAngleOf(kind); if (a == null) return { x: kind === 'rear' ? 1 : -1, near: 0 }; return { x: -Math.cos(a * DEG), near: Math.sin(a * DEG) }; }
// phía L/R của khớp có ngược hẳn với hướng nhìn không: so vai và hông trong tư thế gốc
function rjSideWrong(root, map) {
  const fx = rjFacing(root.vw && root.vw.k).x, M = ppMats({}), h = vwRestH(root.id); if (Math.abs(fx) < 0.6) return false; let bad = 0, good = 0;
  for (const j of ['shoulder', 'hip']) { const L = rjHas(map.joints, j + 'L') && rjAt(map.joints[j + 'L'], M), R = rjHas(map.joints, j + 'R') && rjAt(map.joints[j + 'R'], M); if (L && R && Math.abs(R.x - L.x) > 0.03 * h) { if ((R.x - L.x) * fx < 0) bad++; else good++; } }
  return bad > 0 && !good;
}

/* --- kiểm tra 1 góc: [{code, level: 'error' | 'warn' | 'info', text, jointId? | boneId? | anchorId? | partId?}]. Chỉ đọc, không tự sửa --- */
function rjCheck(root, m = rjOf(root)) {
  const out = [], map = { ...rjEmpty(), ...(m || {}) }, add = (code, level, text, x) => out.push({ code, level, text, ...x }), num = Number.isFinite;
  const ofRoot = p => ppCharOf(p) === root.id || p.id === root.id;
  // vòng lặp cha con trong cây mảnh: ppCharOf không đi hết được, nên xét trước
  const loops = S.pp.parts.filter(p => { const seen = new Set(); let q = p; while (q && q.parent) { if (seen.has(q.id)) return true; seen.add(q.id); q = ppPart(q.parent); } return false; });
  const usedIds = new Set([...Object.values(map.joints), ...Object.values(map.bones), ...Object.values(map.anchors)].map(b => b && b.partId).filter(Boolean));
  for (const p of loops) if (usedIds.has(p.id) || lyrParts(root.id).includes(p)) add('PART_CYCLE', 'error', `Mảnh “${rkName(p)}” nằm trong vòng lặp cha con`, { partId: p.id });
  const looped = new Set(loops.map(p => p.id));
  if (rjBlank(map)) { add('NOT_MAPPED', 'info', 'Góc này chưa liên kết khớp: bấm 🪄 Tự nhận diện khớp', {}); return out; }
  if (map.k && root.vw && map.k !== root.vw.k) add('ANGLE_CHANGED', 'warn', `Liên kết được làm lúc hình này ở góc ${VW_LONG[map.k] || map.k}, nay là ${VW_LONG[root.vw.k]}: kiểm tra lại bên trái / phải`, {});
  const good = {};   // khớp có vị trí dùng được
  const test = (b, x, what) => {
    if (!b || typeof b !== 'object' || !rjHas(RJ_TYPES, b.type)) { add('BAD_TYPE', 'error', `${what}: kiểu liên kết không hợp lệ`, x); return false; }
    if (b.type === 'none') return false;
    if (b.type === 'hidden' && !b.partId && b.x === undefined) return !('partId' in b) || (add('PART_NOT_FOUND', 'error', `${what}: mảnh đã liên kết không còn`, x), false);
    const p = b.partId && ppPart(b.partId);
    if (!p) { add(x.anchorId ? 'ANCHOR_NO_PART' : 'PART_NOT_FOUND', 'error', `${what}: mảnh đã liên kết không còn. Chọn mảnh khác hoặc bỏ liên kết`, { ...x, partId: b.partId || null }); return false; }
    if (looped.has(p.id)) return false;
    if (!ofRoot(p)) { const o = ppPart(ppCharOf(p)), same = o && o.vw && root.vw && o.vw.g === root.vw.g; add(same ? 'PART_OTHER_VIEW' : 'PART_OTHER_CHARACTER', 'error', `${what}: mảnh “${rkName(p)}” thuộc ${same ? 'góc khác của nhân vật này' : 'nhân vật khác'}`, { ...x, partId: p.id }); return false; }
    if (b.type !== 'pivot' && b.type !== 'tip') {
      if (!num(b.x) || !num(b.y)) { if (b.type !== 'hidden' || b.x !== undefined || b.y !== undefined) { add('BAD_COORD', 'error', `${what}: toạ độ không phải số hợp lệ`, { ...x, partId: p.id }); return false; } return false; }
      if (p.c) { const m2 = Math.max(p.c.width, p.c.height, 40), d = Math.max(p.ox - b.x, b.x - p.ox - p.c.width, p.oy - b.y, b.y - p.oy - p.c.height); if (d > m2) add('POINT_FAR', 'warn', `${what}: điểm nằm rất xa hình của mảnh “${rkName(p)}”`, { ...x, partId: p.id }); }
    } else { const l = rjLocal(b); if (!num(l.x) || !num(l.y)) { add('BAD_COORD', 'error', `${what}: khớp của mảnh “${rkName(p)}” có toạ độ hỏng`, { ...x, partId: p.id }); return false; } }
    return true;
  };
  for (const [id, b] of Object.entries(map.joints)) {
    const j = RJ_J.get(id); if (!j) { add('UNKNOWN_JOINT', 'error', `Không có khớp tên “${id}” trong danh mục`, { jointId: id }); continue; }
    if (test(b, { jointId: id }, j.name) && rjLocal(b)) good[id] = b;
    if (b && b.type !== 'none' && b.source === 'auto' && b.type !== 'hidden' && ppPart(b.partId) && rjWeak(b)) add(b.conflict ? 'ROLE_NAME_CONFLICT' : 'NEEDS_CONFIRM', 'warn', `${j.name}: ${b.conflict ? 'tên mảnh và vai trò nói khác nhau' : 'app đoán chưa chắc'}, cần bạn xác nhận`, { jointId: id, partId: b.partId });
  }
  for (const [id, b] of Object.entries(map.bones)) { const B = RJ_B.get(id); if (!B) add('UNKNOWN_BONE', 'error', `Không có xương tên “${id}” trong danh mục`, { boneId: id }); else { const p = b && b.partId && ppPart(b.partId); if (!p) add('PART_NOT_FOUND', 'error', `Xương ${B.name}: mảnh hình đã liên kết không còn`, { boneId: id, partId: (b && b.partId) || null }); else if (!looped.has(p.id) && !ofRoot(p)) add('PART_OTHER_CHARACTER', 'error', `Xương ${B.name}: mảnh “${rkName(p)}” không thuộc góc này`, { boneId: id, partId: p.id }); } }
  for (const [id, b] of Object.entries(map.anchors)) test(b, { anchorId: id }, `Điểm neo ${rjAnchorName(id, b)}`);
  // khớp cần thiết: gốc, và khớp ngay trên của mỗi khớp tay chân đã có
  if (!rjHas(map.joints, 'root')) add('REQUIRED_MISSING', 'error', 'Thiếu khớp Gốc nhân vật', { jointId: 'root' });
  for (const [a, b] of [['elbow', 'shoulder'], ['wrist', 'elbow'], ['hand', 'wrist'], ['knee', 'hip'], ['ankle', 'knee'], ['foot', 'ankle']]) for (const s of ['L', 'R']) if (good[a + s] && !rjHas(map.joints, b + s)) add('REQUIRED_MISSING', 'error', `Có ${RJ_J.get(a + s).name} nhưng thiếu ${RJ_J.get(b + s).name}. Gắn khớp đó, hoặc đánh dấu Bị che`, { jointId: b + s });
  if (looped.size && lyrParts(root.id).some(p => looped.has(p.id))) return out;   // cây mảnh hỏng thì không tính được vị trí
  const M = ppMats({}), at = {}; for (const id in good) at[id] = rjAt(good[id], M);
  const under = (a, b) => { let q = ppPart(a), n = 0; while (q && n++ < 40) { if (q.id === b) return true; q = q.parent && ppPart(q.parent); } return false; };
  for (const id in good) {
    const j = RJ_J.get(id), par = j.side && j.parent && good[j.parent];   // khớp dưới phải nằm trên cùng mảnh hoặc mảnh treo dưới khớp trên
    if (par && par.partId !== good[id].partId && under(par.partId, good[id].partId)) add('BAD_HIERARCHY', 'warn', `${j.name} nằm trên mảnh “${rkName(ppPart(good[id].partId))}”, là mảnh cha của ${RJ_J.get(j.parent).name}: thứ tự cha con bị ngược`, { jointId: id });
    if (j.side === 'L' && good[rjFlipId(id)]) { const a = at[id], b = at[rjFlipId(id)]; if (good[id].partId === good[rjFlipId(id)].partId && Math.hypot(a.x - b.x, a.y - b.y) < 0.5 && !/^(hip|shoulder)/.test(id)) add('SAME_POINT', 'warn', `${j.name} và ${RJ_J.get(rjFlipId(id)).name} đang trỏ vào cùng một điểm`, { jointId: id }); }
  }
  for (const b of RJ_BONES) if (at[b.from] && at[b.to] && Math.hypot(at[b.from].x - at[b.to].x, at[b.from].y - at[b.to].y) < 0.5) add('ZERO_BONE', 'warn', `Xương ${b.name} dài bằng 0: ${RJ_J.get(b.from).name} và ${RJ_J.get(b.to).name} trùng nhau`, { boneId: b.id, jointId: b.to });
  if (rjSideWrong(root, map)) add('SIDE_SWAPPED', 'warn', `Bên trái và phải có vẻ bị đổi chỗ: ở góc ${VW_LONG[root.vw.k]}, tay phải của nhân vật nằm bên ${rjFacing(root.vw.k).x < 0 ? 'trái' : 'phải'} màn hình`, {});
  const diff = rjRestDiff(root, map); if (diff.length) add('REST_STALE', 'warn', `Tư thế nghỉ không còn khớp bộ xương (${diff[0].text}${diff.length > 1 ? `, và ${diff.length - 1} chỗ khác` : ''}). Bấm Hiệu chuẩn lại`, { details: diff });
  return out;
}
const rjWeak = b => !!b.conflict || (b.confidence == null ? 0 : b.confidence) < 0.7;
const rjAnchorName = (id, b) => (RJ_A.has(id) ? RJ_A.get(id).name : (b && b.name) || id);
// trạng thái 1 khớp / điểm neo cho giao diện và API: ok | confirm | error | hidden | none | unset
function rjStatus(map, issues, id, anchor) {
  const o = anchor ? map.anchors : map.joints, b = rjHas(o, id) ? o[id] : null, mine = issues.filter(q => q[anchor ? 'anchorId' : 'jointId'] === id);
  if (mine.some(q => q.level === 'error')) return 'error';
  if (!b) return 'unset'; if (b.type === 'none') return 'none'; if (b.type === 'hidden') return 'hidden';
  return mine.some(q => q.level === 'warn') || (b.source === 'auto' && rjWeak(b)) ? 'confirm' : 'ok';
}
// mapping nhìn qua hình lật ngang: chỉ đổi tên bên L/R khi người dùng bật mirrorSwap; dữ liệu gốc không đổi
function rjMirrored(map, fl) {
  if (!fl || !map.mirrorSwap) return map;
  const sw = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [rjFlipId(k), v]));
  return { ...map, joints: sw(map.joints), bones: sw(map.bones), anchors: sw(map.anchors), rest: map.rest ? { ...map.rest, joints: sw(map.rest.joints), bones: sw(map.rest.bones) } : null };
}
// đổi chỗ toàn bộ bên trái ↔ phải của 1 góc (người dùng bấm)
const rjSwapSides = map => { const o = rjMirrored({ ...map, mirrorSwap: true }, true); if (map.mirrorSwap) o.mirrorSwap = true; else delete o.mirrorSwap; return o; };
// 🦴 Xưởng ghép xương dời / xoay / đổi cỡ mảnh: điểm tự đặt trên mảnh đi theo hình. moves: Map(partId → ma trận hình gốc cũ → mới)
function rjMovePoints(root, moves) {
  const m = root && root.rj; if (!m) return;
  const one = o => Object.fromEntries(Object.entries(o || {}).map(([k, b]) => { const A = b && Number.isFinite(b.x) && moves.get(b.partId); return [k, A ? { ...b, ...rjPt(mApply(A, b.x, b.y)) } : b]; }));
  root.rj = { ...m, joints: one(m.joints), anchors: one(m.anchors) };
}

/* --- 🏷 xem lỗi trái / phải, lớp, chân (R11): chỉ đọc. Bảng 🦴 (rig-joints-ui.js) và FrameStudioRig.getDebug dùng chung ---
   Ba khái niệm tách riêng: side = trái / phải GIẢI PHẪU theo mapping (không theo tên mảnh) · depth = gần / xa người xem theo góc hình ·
   feet.lead, feet.support = chân dẫn, chân trụ theo động tác của frame. */
// bên của 1 mảnh: theo khớp xoay / xương gắn vào nó, không có thì theo mảnh cha. 'both' = mảnh bị gắn vào cả hai bên
function rjPartSide(map, p) {
  for (let q = p, n = 0; q && n++ < 40; q = q.parent && ppPart(q.parent)) {
    const on = new Set(); for (const j of RJ_JOINTS) { const b = map.joints[j.id]; if (j.side && b && b.type === 'pivot' && b.partId === q.id) on.add(j.side); } for (const d of RJ_BONES) if (d.side && map.bones[d.id] && map.bones[d.id].partId === q.id) on.add(d.side);
    if (on.size) return on.size > 1 ? 'both' : [...on][0];
  }
  return null;
}
// chân dẫn / chân trụ của nhóm g ở frame i. Đoạn 🦶 chỉ ghi chân dẫn lúc HẾT đoạn (đòn đổi chân thì khác lúc đầu), nên lấy chân đứng trước ở lần gần nhất cả 2 đế chạm đất
function rjFeet(g, i) {
  const k = r3KeyOf(S.frames[i], g); if (!k || !fgGOk(k.g)) return null; const down = q => q.m === 'lock' || q.m === 'pivot', sg = k.sg && k.sg.id; let lead = k.g.lead === 'L' || k.g.lead === 'R' ? k.g.lead : null;
  for (let n = i; n >= 0; n--) {
    const q = r3KeyOf(S.frames[n], g); if (!q || !fgGOk(q.g) || (q.sg && q.sg.id) !== sg) break; if (!down(q.g.L) || !down(q.g.R)) continue;
    const D = f3Dir(q.yaw), d = (q.g.R.X - q.g.L.X) * D.X + (q.g.R.Z - q.g.L.Z) * D.Z; if (Math.abs(d) > 0.02 * q.s) lead = d > 0 ? 'R' : 'L'; break;
  }
  return { lead, support: ['L', 'R'].filter(s => down(k.g[s])) };
}
// i = frame đang xét (đúng dáng, thứ tự vẽ và chân của frame đó); null = hình gốc. parts xếp từ lớp sau cùng (order 1) ra trước.
// map = mapping gốc của góc; fl = đang xem qua hình lật ngang (thiếu = theo frame): có mirrorSwap thì tên bên đổi cho nhau, còn gần / xa là của hình nên không đổi
const rjFlipped = (root, f) => !!(f && ((ppPoseFor0(f) || {})[root.id] || {}).fl);
function rjDebug(root, map, i = null, fl = rjFlipped(root, i === null ? null : S.frames[i])) {
  const f = i === null ? null : S.frames[i], swap = fl && !!map.mirrorSwap, M = f ? rjFrameMats(f) : ppMats({}), near = rjFacing(root.vw && root.vw.k).near, at = {};
  for (const j of RJ_JOINTS) { const b = map.joints[j.id]; if (b && b.partId) (at[b.partId] = at[b.partId] || []).push(swap ? rjFlipId(j.id) : j.id); }
  const parts = ldOrder(rjParts(root.id).filter(p => p.c).sort((a, b) => a.z - b.z), M).map((p, n) => { const side = rjPartSide(map, p); return { partId: p.id, name: rkName(p), parentId: p.parent || null, order: n + 1, side: swap && /^[LR]$/.test(side) ? fgOther(side) : side, depth: (side === 'L' || side === 'R') && Math.abs(near) > 0.01 ? ((near > 0) === (side === 'R') ? 'near' : 'far') : null, pivot: rjPt({ x: p.px, y: p.py }), jointIds: at[p.id] || [] }; });
  const by = new Map(parts.map(p => [p.partId, p])); for (const p of parts) { const up = by.get(p.parentId); p.sideMismatch = p.side === 'both' || !!(up && /^[LR]$/.test(p.side) && /^[LR]$/.test(up.side) && up.side !== p.side); }   // vd. đùi phải mang ống chân trái
  return { swapped: swap, parts, feet: f && root.vw && vwOn(f, root) ? rjFeet(root.vw.g, i) : null };
}
