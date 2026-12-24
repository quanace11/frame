/* ===== 🧊 Xương 3D → các bộ hình 2D (R3): dựng dáng 3D xuống góc hình đang chọn, ghi keyframe 3D lên dòng thời gian =====
   r3Pose(f, T, fl, key, L) = đặt mảnh của góc T ở frame f theo dáng 3D. Không chép góc xoay giữa các góc: mỗi đoạn xương xoay tới khi
   HƯỚNG TRÊN MÀN HÌNH của nó (đo giữa 2 khớp R2 của chính góc đó) trùng hướng chiếu của xương 3D; phần chĩa về phía / ra xa người xem
   thành q.pz (limb-depth.js: ngắn lại, to / nhỏ theo phối cảnh, vẽ trước / sau thân). Bàn tay, bàn chân, đầu, thân: quay theo phần
   THAY ĐỔI so với hình vẽ, vì hình các mảnh đó vốn đã vẽ theo góc nhìn.
   r3Bake(group, a, b) = mỗi frame a…b: tính dáng 3D (r3At) → chọn góc hình (r3Pick) → đổi góc bằng vwCarry của R1 (mang biểu cảm, đồ cầm,
   bóng, sân khấu) → r3Pose. Kết quả là keyframe 2D thường nên phát, xuất, 🗂 Dòng layer… chạy như cũ và sửa tay được. Frame đã sửa tay
   sau khi dựng (vwOwn) được giữ, trừ khi force. Frame ngoài đoạn không đổi hình (vwGuard). Mọi lệnh ghi = 1 ppSnapStep. */
const R3_TILT = v => Math.atan2(v.x, -v.y) / DEG;   // góc lệch khỏi phương thẳng đứng trên màn hình, dương = ngả sang phải
// các đoạn tay chân lái được ở góc này: [{a, b, p}] = từ khớp a tới khớp b, mảnh p xoay. Khớp thiếu thì nối thẳng (tay 1 mảnh: vai → cổ tay)
function r3Segs(root, map) {
  const has = id => rjHas(map.joints, id) && rjLocal(map.joints[id]), body = new Set([root.id, ...['pelvis', 'spine', 'chest', 'neck', 'head'].map(id => has(id) && map.joints[id].partId)]), out = [];
  for (const s of ['L', 'R']) for (const names of [['shoulder', 'elbow', 'wrist'], ['hip', 'knee', 'ankle']]) {
    const ids = names.map(n => n + s).filter(has);
    for (let i = 0; i + 1 < ids.length; i++) {
      const A = map.joints[ids[i]], B = map.joints[ids[i + 1]], par = ppPart(B.partId).parent, cand = [A.type === 'pivot' && A.partId, B.type !== 'pivot' && B.partId, B.type === 'pivot' && par].map(id => id && ppPart(id)).filter(p => p && !body.has(p.id) && lyrParts(root.id).includes(p));
      const p = cand[0]; if (!p) continue; const last = out[out.length - 1];
      if (last && last.p === p) last.b = ids[i + 1]; else out.push({ a: ids[i], b: ids[i + 1], p });   // khuỷu ảo trên tay 1 mảnh: cả tay là 1 đoạn
    }
  }
  return out;
}
const r3Up = (M, p) => { const a = mApply(M[p.id], p.px, p.py), b = mApply(M[p.id], p.px, p.py - 100); return { x: b.x - a.x, y: b.y - a.y }; };
function r3Pose(f, T, fl, key, L) {
  const { map } = r3Map(T, fl), parts = lyrParts(T.id), at = id => { const b = rjHas(map.joints, id) && map.joints[id]; return b && rjLocal(b) ? b : null; }, partOf = id => { const b = at(id), p = b && ppPart(b.partId); return p && parts.includes(p) ? p : null; };
  const { J, P, C, D } = r3Fk(L, key.p), pr = v => r3Proj(v, key.yaw), segs = r3Segs(T, map), rest = vwRestH(T.id), k = key.s / Math.max(1, rest);
  f.pp = { ...(f.pp || {}) }; const mats = () => ppMats(vwPose(f)), Q = p => ppQ(f, p.id), clear = p => { const q = { ...(f.pp[p.id] || {}) }; for (const n of ['r', 'dx', 'dy', 'sx', 'sy', 'ws', 'pz', 'nb', 'lf', 'pf']) delete q[n]; f.pp[p.id] = q; };
  const chest = partOf('neck') && partOf('neck') !== partOf('head') && partOf('chest') === partOf('neck') ? partOf('neck') : partOf('chest') || T, neck = partOf('neck'), head = partOf('head'), ends = [];
  for (const s of ['L', 'R']) for (const [a, b] of [['wrist', 'hand'], ['ankle', 'foot']]) { const p = partOf(b + s); if (at(a + s) && p && p !== T && !segs.some(q => q.p === p)) ends.push({ a: a + s, b: b + s, p }); }
  const mine = new Set([T, chest, neck, head, ...segs.map(q => q.p), ...ends.map(q => q.p)].filter(Boolean)); for (const p of mine) clear(p);
  for (const p of lyrParts(T.id)) if ((f.pp[p.id] || {}).lf) { f.pp[p.id] = { ...f.pp[p.id] }; delete f.pp[p.id].lf; }   // thứ tự 2 chân của lần dựng trước, cả mảnh phụ treo trên chân
  // mảnh nối ở giữa (bụng nằm giữa hông và ngực…) đứng yên theo cha
  for (const id of ['pelvis', 'spine']) { const p = partOf(id); if (p && !mine.has(p)) { clear(p); mine.add(p); } }
  const rq = Q(T), free = rq.jx; rq.jx = 1;   // 📐 giới hạn góc 2D đo trong mặt phẳng hình nên không hợp với tay chân chĩa ra trước: dáng 3D có giới hạn riêng (R3_DOF)
  if (fl) rq.fl = true; else delete rq.fl; if (Math.abs(k - 1) > 1e-4) { rq.sx = k; rq.sy = k; }
  const drawn = ppMats({ [T.id]: { ...(fl ? { fl: true } : {}) } }), dir = (M, a, b) => { const x = rjAt(map.joints[a], M), y = rjAt(map.joints[b], M); return { x: y.x - x.x, y: y.y - x.y }; }, ang = v => Math.atan2(v.y, v.x);
  const turn = (p, d) => { if (Math.abs(d) > 1e-6) { const q = Q(p); q.r = (q.r || 0) + d / DEG * (p.parent ? vwDet(mats()[p.parent]) : 1); } };   // góc xoay tính trong hệ của mảnh cha: cha bị lật thì đổi chiều; mảnh gốc đang lật vẫn xoay cùng chiều màn hình
  const lean = (p, R) => turn(p, wrapRad((R3_TILT(pr(r3Ap(R, r3V(0, 1, 0)))) - R3_TILT(r3Up(mats(), p))) * DEG));
  // thân: chiếu của trục đứng. Mảnh gốc là cả thân thì theo ngực; gốc là hông riêng thì theo hông
  lean(T, chest === T ? C : P); if (chest !== T) lean(chest, C); if (neck && neck !== T && neck !== chest && neck !== head) lean(neck, C); if (head && head !== T && head !== chest) lean(head, D);
  // tay chân, từ gốc ra ngọn. Xương chĩa thẳng về phía người xem không có hướng trên màn hình: giữ hướng đang có
  const deep = [];
  for (const g of segs) {
    const v = r3Add(J[g.b], J[g.a], -1), q = pr(v), l = r3Len(v), flat = Math.hypot(q.x, q.y); if (l < 1e-6) continue;
    if (flat / l > 0.03) turn(g.p, wrapRad(ang(q) - ang(dir(mats(), g.a, g.b))));
    const d2 = dir(drawn, g.a, g.b), own = Math.hypot(d2.x, d2.y) / rest; let z = Math.asin(clamp(q.z / l, -1, 1)) / DEG;
    if (own < 0.75 * l) z = Math.sign(z) * Math.acos(clamp(flat / Math.max(1e-3, own), 0, 1)) / DEG;   // hình vẽ vốn đã chĩa về phía người xem (ngắn): chỉ rút thêm phần còn thiếu
    if (Math.abs(z) > 4) deep.push([g.p, clamp(z, -LD_MAX, LD_MAX)]);
  }
  for (const e of ends) {   // bàn tay theo cẳng tay, bàn chân theo mặt đất, cộng phần gập nhìn thấy được
    const foot = e.b.startsWith('foot'), s = e.b.slice(-1), M = mats(), now = dir(M, e.a, e.b), d0 = dir(drawn, e.a, e.b), v = pr(r3Add(J[e.b], J[e.a], -1)), seen = Math.hypot(v.x, v.y) > 0.45 * (foot ? L.foot : L.hand); let want;
    if (foot) { const h = r3Add(J[e.b], J[e.a], -1), z = pr(r3V(h.r, 0, h.f)); want = ang(d0) + (seen && Math.hypot(z.x, z.y) > 1e-4 ? wrapRad(ang(v) - ang(z)) : 0); }
    else { const up = segs.find(g => g.b === 'wrist' + s), w = pr(r3Add(J['wrist' + s], J['elbow' + s], -1)); if (!up) continue; want = ang(dir(M, up.a, up.b)) + wrapRad(ang(d0) - ang(dir(drawn, up.a, up.b))) + (seen && Math.hypot(w.x, w.y) > 0.45 * L.foreArm ? wrapRad(ang(v) - ang(w)) : 0); }
    if (Math.hypot(now.x, now.y) > 1e-3) turn(e.p, wrapRad(want - ang(now)));
  }
  const cz = Math.asin(clamp(pr(r3Ap(C, r3V(0, 1, 0))).z, -1, 1)) / DEG; if (Math.abs(cz) > 8) { const M = mats(), t = ppTipOf(chest), u = r3Up(M, chest), a = mApply(M[chest.id], chest.px, chest.py), b = mApply(M[chest.id], t.x, t.y), c = ((b.x - a.x) * u.x + (b.y - a.y) * u.y) / Math.max(1e-6, Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(u.x, u.y));   // đầu mút của thân ở trên hay dưới khớp gốc
    if (Math.abs(c) > 0.7) deep.push([chest, clamp(Math.sign(c) * cz, -60, 60)]); }
  if (!free && ![...mine].some(p => p.al && Math.abs(jlWrap(jlClampR(p, Q(p).r || 0) - (Q(p).r || 0))) > 0.01)) delete rq.jx;   // không mảnh nào vượt: giữ giới hạn cho lần sửa tay sau
  for (const [p, z] of deep) Q(p).pz = Math.round(z * 100) / 100;
  // chỗ đứng: chân nào đang trụ (thấp nhất) thì bàn chân đó nằm đúng chỗ của xương 3D nên không trượt; điểm thấp nhất chạm mặt đất
  const M = mats(), low = r3Low(J), gx = v => key.x + pr(v).x * key.s, pel = at('pelvis') ? rjAt(at('pelvis'), M) : mApply(M[T.id], T.px, T.py); let w = 0, ex = 0;
  for (const id of ['ankleL', 'ankleR']) { const b = at(id), q = b && rjAt(b, M); if (q) { const n = Math.exp(-(J[id].u - Math.min(J.ankleL.u, J.ankleR.u)) / 0.015); w += n; ex += n * (gx(J[id]) - q.x); } }
  rq.dx = (rq.dx || 0) + (w ? ex / w : key.x - pel.x);
  const sole = r3Sole(T, map, drawn) * k; let y1 = -Infinity;
  for (const id of ['ankleL', 'ankleR', 'footL', 'footR', 'kneeL', 'kneeR', 'pelvis']) { const b = at(id), q = b && rjAt(b, M); if (q) y1 = Math.max(y1, q.y + (/^(ankle|foot)/.test(id) ? sole : 0)); }
  if (y1 === -Infinity) y1 = pel.y - low * key.s;
  rq.dy = (rq.dy || 0) + key.y - key.h * key.s - y1;
  if (T.vw) rq.vm = vwSig(f, T.id);   // dấu: app dựng, chưa ai sửa tay
}
// từ khớp chân thấp nhất tới đế giày trong hình vẽ (px hình gốc)
function r3Sole(T, map, M) {
  const pts = ['ankleL', 'ankleR', 'footL', 'footR'].map(id => rjHas(map.joints, id) && rjAt(map.joints[id], M)).filter(Boolean); if (!pts.length) return 0;
  let y = -Infinity; for (const p of lyrParts(T.id)) if (p.c) for (const [a, b] of [[p.ox, p.oy + p.c.height], [p.ox + p.c.width, p.oy + p.c.height]]) y = Math.max(y, mApply(M[p.id], a, b).y);
  return Math.max(0, y - Math.max(...pts.map(q => q.y)));
}

/* --- keyframe 3D bắt đầu từ chỗ nhân vật đang đứng: dáng đứng thẳng, hướng = góc đang hiện --- */
function r3Start(group, i) {
  const f = S.frames[i], old = r3At(group[0].vw.g, i); if (old) return { ...old, sid: undefined, p: r3Clean(old.p) }; const Sr = vwShown(f, group); if (!Sr) return null;
  const { map } = r3Map(Sr, vwKindOn(f, Sr) !== Sr.vw.k), M = ppMats(vwPose(f)), b = rjHas(map.joints, 'pelvis') && rjAt(map.joints.pelvis, M), st = vwStand(f, Sr.id), a = vwAngleOf(vwKindOn(f, Sr)) || 0;
  const near = r3Keys(group[0].vw.g).filter(j => j < i).pop(), prev = near !== undefined && r3KeyOf(S.frames[near], group[0].vw.g), yaw = prev ? a + c3A(f) + 360 * Math.round((prev.yaw - a - c3A(f)) / 360) : a;
  return { v: 1, yaw: yaw + (prev ? 0 : c3A(f)), x: b ? b.x : st.x, y: st.y, h: 0, s: Math.abs(ppSv((f.pp[Sr.id] || {}).sy)) * vwRestH(Sr.id), p: {}, e: 'inout' };
}
// thiếu gì để chạy 3D: [{code, level, text}]
function r3Issues(group) {
  const out = [], av = vwAvail(group), n = Object.keys(av).filter(k => vwAngleOf(k) != null).length; if (!n) out.push({ code: 'NO_VIEW', level: 'error', text: 'Nhân vật chưa có góc nào trong 8 hướng' });
  for (const r of group) {
    if (vwAngleOf(r.vw.k) == null) continue; const { map, guessed } = r3Map(r), nm = VW_LONG[r.vw.k], x = { angle: vwAngleOf(r.vw.k), rootId: r.id }, segs = r3Segs(r, map);
    if (guessed) out.push({ code: 'GUESSED', level: 'warn', text: `${nm}: chưa liên kết khớp, đang dùng tạm app đoán. Nên xem lại ở 🦴 Liên kết khớp`, ...x });
    else if (rjCheck(r).some(q => q.level === 'error')) out.push({ code: 'MAPPING_ERROR', level: 'error', text: `${nm}: liên kết khớp đang có lỗi, mở 🦴 Liên kết khớp để sửa`, ...x });
    const miss = [['shoulder', 'tay'], ['hip', 'chân']].flatMap(([j, t]) => ['L', 'R'].filter(s => !segs.some(q => q.a === j + s)).map(s => `${t} ${s === 'L' ? 'trái' : 'phải'}`)); if (miss.length) out.push({ code: 'LIMB_FIXED', level: 'warn', text: `${nm}: ${miss.join(', ')} không có mảnh riêng nên không cử động`, ...x });
  }
  if (n && n < 4) out.push({ code: 'FEW_VIEWS', level: 'info', text: `Mới có ${n}/8 hướng: khi quay, app dùng góc gần nhất nên hình sẽ nhảy xa hơn` });
  return out;
}

/* --- ghi --- */
// dựng lại frame a…b từ các keyframe 3D (trong 1 ppSnapStep có sẵn). Trả {views: [góc từng frame], kept: [frame sửa tay được giữ]}
function r3Bake(group, a, b, opt = {}) {
  const g = group[0].vw.g, L = r3Skel(group).len, fr = [], res = { frames: [], kept: [] }, always = new Set(opt.always || []);
  for (let i = Math.max(0, a); i <= Math.min(b, S.frames.length - 1); i++) if (r3At(g, i)) fr.push(i);
  const hung = new Set(fr.flatMap(i => { const Sr = vwShown(S.frames[i], group); return Sr ? vwHung(S.frames[i], Sr.id).map(q => ppCharOf(q) || q.id) : []; }));
  vwGuard(fr, [...group.map(r => r.id), ...hung], { id: null }, () => {
    let now = null;   // góc của frame trước: đổi góc có độ trễ
    if (fr.length && fr[0] > 0) { const p = S.frames[fr[0] - 1], q = r3At(g, fr[0] - 1) && vwShown(p, group); if (q) now = vwKindOn(p, q); }
    for (const i of fr) {
      const f = S.frames[i], key = r3At(g, i), Sr = vwShown(f, group); if (!Sr) continue;   // nhân vật đang ẩn ở frame này
      if (!opt.force && !always.has(i) && vwOwn(f, Sr) && (f.pp[Sr.id] || {}).vm) { res.kept.push(i); now = vwKindOn(f, Sr); continue; }
      const see = c3See(f, key), V = r3Pick(group, see.vy ?? see.yaw, now), T = ppPart(V.rid); now = V.kind;
      if (T !== Sr || vwKindOn(f, Sr) !== V.kind) vwCarry([f], Sr, T, V.fl, false);
      r3Pose(f, T, V.fl, see, L); r3Anchor(f, group, T, key); ppLayerSetKey(f, T.id, true); f.ver++; markEdited(f); queueThumbFor(f); res.frames.push({ i, kind: V.kind, off: V.off });
    }
  });
  return res;
}
// 🎥 góc máy ở frame f, và dáng nhìn từ máy đó
const c3A = f => { const c = c3Of(f); return c ? c.a : 0; }, c3See = (f, key) => (c3A(f) ? { ...key, yaw: key.yaw - c3A(f), ...(Number.isFinite(key.vy) ? { vy: key.vy - c3A(f) } : {}) } : key);   // vy = hướng chọn góc hình (fight-ground.js)
// 🏟 nhân vật 3D đứng trên sân khấu: ghi điểm đứng (hông trên mặt đất) so với mảnh gốc
// 🦶 bàn chân, bàn tay đúng điểm khoá (fight-ground-rig.js) → điểm đứng → 🎭 hình thay đặt sau cùng, theo khớp đã đúng chỗ
function r3Anchor(f, group, T, key) {
  if (key.wp) psWipe(f, T); if (key.g) fgPlant(f, group, T, key); r3AnchorAt(f, group, T, key); psApply(f, group[0].vw.g, T, key);
  if (key.g && fgWpOk(key.wp) && hnHandShown(f, T)) fgAimWeapon(f, group, T, key, fgLen(group), fgMapOf(T, !!((f.pp || {})[T.id] || {}).fl));   // ✋ tay vừa đổi sang hình có điểm nắm: ngắm lại từ điểm đó để mũi vẫn tới đúng chỗ chạm
}
function r3AnchorAt(f, group, T, key) {
  const st = stgOf(f); if (!st || !st.on || !st.on[T.id]) return; const q = f.pp[T.id] || {}, m = (f.lip.mv && f.lip.mv[T.id]) || { x: 0, y: 0 }, an = { ...(st.an || {}) }; for (const r of group) delete an[r.id];
  an[T.id] = [key.x - (q.dx || 0) - m.x, key.y - (q.dy || 0) - m.y, key.h * key.s]; f.lip = { ...f.lip, stg: { ...st, an } };
}
const r3Put = (f, g, key) => { const o = { ...(f.r3 || {}) }; if (key) o[g] = key; else delete o[g]; if (Object.keys(o).length) f.r3 = o; else delete f.r3; };
const r3Norm = k => ({ v: 1, yaw: k.yaw, x: Math.round(k.x * 100) / 100, y: Math.round(k.y * 100) / 100, h: k.h, s: Math.round(k.s * 100) / 100, p: r3Clean(k.p), e: k.e || 'inout', ...(k.end ? { end: 1 } : {}), ...(k.c ? { c: k.c } : {}), ...(typeof k.sid === 'string' ? { sid: k.sid } : {}), ...fgKeep(k) });   // sid = đặt từ thế nào (stance-panel.js)
// đoạn bị ảnh hưởng khi các keyframe ở idx đổi: tới keyframe liền trước và liền sau
function r3Span(g, idx) { const K = r3Keys(g), a = Math.min(...idx), b = Math.max(...idx); return [Math.max(...K.filter(i => i < a), -1) + 1 || a, (K.find(i => i > b) ?? b + 1) - 1].map((v, n) => (n ? Math.max(v, b) : Math.min(v, a))); }
// đặt nhiều keyframe 3D một lượt: list = [[chỉ số frame, key]]; add = số frame thêm vào trước khi đặt ({at, n}); 1 bước hoàn tác
async function r3Write(group, list, opt = {}) {
  const g = group[0].vw.g; let res = null;
  await ppSnapStep(async () => {
    const addedFrames = [];
    if (opt.add) { const src = S.frames[opt.add.at - 1]; await ensureLoaded(src); for (let n = 0; n < opt.add.n; n++) { const f = frameCopyOf(src, true); f.cam = null; f.shake = 0; f.flash = false; delete f.fc; addedFrames.push(f); } S.frames.splice(opt.add.at, 0, ...addedFrames); loaded.push(...addedFrames); }
    if (opt.clear) for (let i = opt.clear[0]; i <= opt.clear[1]; i++) r3Put(S.frames[i], g, null);
    for (const [i, key] of list) r3Put(S.frames[i], g, r3Norm(key));
    const idx = list.map(q => q[0]), [a, b] = r3Span(g, idx); res = r3Bake(group, a, b, { always: idx, force: opt.force }); f3Touch(a, b);
    return { addedFrames };
  });
  const sh = vwShown(curFrame(), group); if (sh && group.some(r => r.id === (vwRootOf(ppSel) || {}).id)) ppSel = sh.id;
  ppSyncBar(); lyrSync(); requestRender(); return res;
}
// bỏ keyframe 3D: hình 2D đã dựng ở chính frame đó và 2 bên còn nguyên; giữa 2 keyframe còn lại thì dựng lại
async function r3Drop(group, idx) {
  const g = group[0].vw.g; let res = null;
  await ppSnapStep(() => { for (const i of idx) r3Put(S.frames[i], g, null); const K = r3Keys(g), a = K.filter(i => i < Math.min(...idx)).pop(), b = K.find(i => i > Math.max(...idx)); res = a !== undefined && b !== undefined ? r3Bake(group, a + 1, b - 1) : { frames: [], kept: [] }; if (res.frames.length) f3Touch(a + 1, b - 1); });
  requestRender(); return res;
}
async function r3SetLen(group, len) { const o = {}; for (const k in R3_LEN) if (len && Number.isFinite(len[k])) o[k] = Math.round(len[k] * 1e4) / 1e4; const v = Object.keys(o).length ? { v: 1, len: o } : null; await ppSnapStep(() => group.forEach(r => { r.s3 = v && { v: 1, len: { ...o } }; })); }
// frame nháp như sau khi đặt key (không đụng dự án): cho bảng và API xem trước
// raw = bỏ qua camera 3D (bảng Xương 3D xem dáng tại chỗ)
function r3Draft(group, i, key, raw) {
  const f = S.frames[i], g = vwDraft(f), Sr = vwShown(f, group), prev = i > 0 && r3At(group[0].vw.g, i - 1) && vwShown(S.frames[i - 1], group), see = raw ? key : c3See(f, key), V = r3Pick(group, see.vy ?? see.yaw, prev ? vwKindOn(S.frames[i - 1], prev) : null); if (!Sr || !V) return null;
  const T = ppPart(V.rid); if (T !== Sr || vwKindOn(f, Sr) !== V.kind) vwCarry([g], Sr, T, V.fl, false); r3Pose(g, T, V.fl, see, r3Skel(group).len); r3Anchor(g, group, T, key); if (raw && g.lip) delete g.lip.stg; return { f: g, view: V, T };
}

/* --- động tác dựng sẵn: trả {n frame thêm, keys: [[lệch frame, key]]} tính từ keyframe k0 --- */
// quay người tại chỗ: chỉ 2 keyframe, hướng đi đều
const r3Spin = (k0, deg, n) => ({ n, keys: [[0, { ...k0, e: 'linear', end: 0 }], [n, { ...k0, yaw: k0.yaw + deg, end: 1 }]] });
// đi bộ / chạy theo hướng mặt: bàn chân trụ đứng yên trên đất, chân kia nhấc đưa lên bằng IK. steps bước, per frame mỗi bước
function r3Walk(L, k0, o = {}) {
  const steps = o.steps || 4, per = o.per || 6, run = !!o.run, leg = L.thigh + L.shin, stride = leg * (run ? 1.1 : 0.72), n = steps * per, keys = [], base = leg * (run ? 0.93 : 0.965), v = r3Proj(r3V(0, 0, 1), k0.yaw);
  // trên sân khấu có camera 3D: đi thật trong không gian; không thì đi về phía người xem là xuống thấp một chút (nhìn hơi từ trên)
  const w0 = o.st && stgInv(o.st, k0.x, k0.y), at = z => { if (!w0) return { x: k0.x + v.x * z * k0.s, y: k0.y + v.z * z * k0.s * 0.3 }; const q = stgProj(o.st, w0.X + v.x * z * k0.s, w0.Z - v.z * z * k0.s, 0); return { x: q.x, y: q.y }; };
  for (let i = 0; i <= n; i++) {
    const t = i / per, amp = clamp(Math.min(t, steps - t) * 2, 0, 1), z = t * stride / 2; let p = { lean: (run ? 14 : 4) * amp };   // z = quãng đã đi của hông
    const hip = base + (leg * 0.995 - base) * (1 - amp) - (run ? 0 : 0.012 * leg * (1 - Math.cos(t * 2 * Math.PI)) * amp);
    for (const [s, ph] of [['R', 0], ['L', 1]]) {
      // mỗi chân: 1 bước đứng yên ở mốc m·(stride/2), 1 bước đưa tới mốc sau 2 bước. Bước đầu và cuối về đúng tư thế 2 chân ngang nhau
      const c = Math.floor((t - ph) / 2), u = t - ph - 2 * c, spot = q => clamp(2 * q + ph + 0.5, 0, steps) * stride / 2, sw = clamp(u - 1, 0, 1), e = sw * sw * (3 - 2 * sw), ground = spot(c) + (spot(c + 1) - spot(c)) * e;
      const lift = Math.sin(Math.PI * sw) * (run ? 0.3 : 0.13) * leg * (spot(c + 1) > spot(c) ? 1 : 0); p = r3Ik(L, p, 'ankle' + s, r3V((s === 'R' ? 1 : -1) * L.hip, lift - hip, ground - z)).pose; p['foot' + s] = sw > 0 && sw < 1 ? Math.sin(Math.PI * sw) * (sw < 0.5 ? 35 : -10) * amp : 0;
      const a = Math.cos((t - ph - 0.5) * Math.PI) * amp; p['armFwd' + s] = -a * (run ? 48 : 26); p['elbow' + s] = (run ? 85 : 14) * amp + Math.max(0, -a) * 14; p['armOut' + s] = 4;
    }
    keys.push([i, { ...k0, ...at(z), p: r3Clean(p), e: 'linear', end: i === n ? 1 : 0 }]);
  }
  return { n, keys };
}
const R3_POSES = [
  ['stand', '🧍 Đứng', {}], ['guard', '🛡 Thủ thế', { lean: 8, turn: -12, armFwdL: 62, armOutL: 8, elbowL: 95, armFwdR: 42, armOutR: 14, elbowR: 118, legFwdL: 34, kneeL: 38, legFwdR: -10, kneeR: 24, legOutR: 8 }],
  ['punch', '👊 Đấm thẳng', { lean: 12, turn: 22, armFwdR: 92, armOutR: 2, elbowR: 4, armFwdL: 40, armOutL: 12, elbowL: 125, legFwdL: 40, kneeL: 46, legFwdR: -22, kneeR: 12, footR: 20 }], ['kick', '🦵 Đá trước', { hipLean: -10, lean: 4, armFwdL: 45, elbowL: 95, armFwdR: -20, armOutR: 28, elbowR: 50, legFwdR: 100, kneeR: 6, footR: -10, legFwdL: 4, kneeL: 14 }],
  ['tpose', '✚ Dang tay', { armOutL: 88, armOutR: 88 }], ['bow', '🙇 Cúi chào', { lean: 60, headNod: 18, armFwdL: 52, armFwdR: 52, elbowL: 10, elbowR: 10 }], ['kneel', '🧎 Quỳ 1 gối', { legFwdL: 88, kneeL: 92, legFwdR: 0, kneeR: 92, footR: 60, armFwdL: 30, elbowL: 50 }],
  ['sit', '🪑 Ngồi', { legFwdL: 88, kneeL: 88, legFwdR: 88, kneeR: 88, armFwdL: 35, elbowL: 55, armFwdR: 35, elbowR: 55 }], ['jump', '🦘 Nhảy', { lean: 10, armFwdL: 150, armOutL: 20, armFwdR: 150, armOutR: 20, legFwdL: 62, kneeL: 100, legFwdR: 25, kneeR: 110, footL: 25, footR: 35 }], ['palm', '🖐 Chưởng', { lean: 14, armFwdL: 88, elbowL: 8, handL: -60, armFwdR: 88, elbowR: 8, handR: -60, legFwdL: 42, kneeL: 48, legFwdR: -26, kneeR: 14 }],
];
