/* ===== 🥋 Bảng chọn thế: dữ liệu + cách áp (bảng: stance-panel-ui.js, tài liệu: docs/bang-chon-the.md) =====
   Một "thế" (item) = {id, name, cat, src} lấy từ 3 nguồn, tuỳ nhân vật đang chọn:
   - Nhân vật nhiều góc (p.vw, có xương 3D): BTH_3D = thế dựng bằng bộ tính có sẵn của 🦶 / 🎭 / 🧊 (FG_STANCES, FG_GUARDS, FG_ATK, PS_LIB,
     R3_POSES), cộng mẫu của tôi {id, name, cat, p: góc khớp R3_DOF, h}. File này KHÔNG có công thức xương mới.
   - Nhân vật 1 góc: tư thế 2D của 🧘 pose-lib.js (PB_POSES + mẫu của tôi fs-poselib) + BTH_2D.
   - 📥 20 thế kiếm V3 khi dự án đã nhập (S.tk, stance-lib.js): chỉ hiện và gọi đúng hàm tk… của nó, không tự đổi số V3 ra góc khớp.
   Lưu THEO MÁY ở localStorage `fs-stances` = {v: 1, mine: [mẫu 3D], pins: [id], cats: {id: nhóm người dùng tự xếp}}.
   Hai việc tách hẳn nhau:
   - Áp 1 lần (bthApply): 1 nhân vật, 1 frame, 1 bước hoàn tác. Giữ chỗ đứng, hướng mặt, cỡ; không đổi tay cầm vũ khí. Không đụng mẫu.
   - Mẫu dùng chung (bthSaveNew / bthUpdate / bthRename / bthRemove): chỉ đổi mẫu trên máy, KHÔNG đổi frame nào. Keyframe 3D nhớ nó sinh ra
     từ mẫu nào (key.sid) chỉ để đếm. */
const BTH_CATS = [['def', '🛡 Thủ'], ['atk', '👊 Công'], ['dodge', '💨 Né'], ['air', '🕊 Bay'], ['land', '⤓ Tiếp đất'], ['etc', '🧍 Khác']];
const BTH_CAT = Object.fromEntries(BTH_CATS), BTH_KEY = 'fs-stances';

/* --- thế 3D có sẵn --- */
// c = {L: fgLen, tab: thế riêng của nhân vật, lead: chân dẫn, s: tay / chân ra đòn}; trả {p, h: cách đất (phần chiều cao)}
function bthGround(c, id, vals, o = {}) {
  const st = fgFit(c.L, fgStanceIn(c.tab, id)), a = { X: 0, Z: 0, yaw: 0, vy: 0, s: 1, L: c.L }, feet = fgFeet(a, st, c.lead); if (st.heel) feet[c.lead].pitch = st.heel;
  const F = fgMid(a, feet[c.lead]), B = fgMid(a, feet[fgOther(c.lead)]), w = o.w ?? st.weight; a.X = lerp(B.X, F.X, w); a.Z = lerp(B.Z, F.Z, w);
  return { p: fgLegs(a, r3Clean(vals), Math.min(fgHipMax(a, feet), fgStand(c.L) - st.drop - (o.drop || 0)), feet), h: 0 };
}
function bthGuard(c, id, more = {}) {
  const G = FG_GUARDS[id], l = c.lead, r = fgOther(l);
  return { turn: fgSg(l) * G.hy * 0.6, lean: G.lean, headNod: -G.lean * 0.4, ['armFwd' + l]: G.lead.f, ['armOut' + l]: G.lead.o, ['elbow' + l]: G.lead.e, ['hand' + l]: G.lead.h, ['armFwd' + r]: G.rear.f, ['armOut' + r]: G.rear.o, ['elbow' + r]: G.rear.e, ['hand' + r]: G.rear.h, ...more };
}
function bthHit(c, atk) {
  const M = FG_ATK[atk], q = M.hit, s = c.s, r = fgOther(s);
  return bthGround(c, M.stance, { turn: fgSg(s) * (q.hy + q.turn), lean: q.lean, headNod: -2, ['armFwd' + s]: q.f, ['armOut' + s]: q.o, ['elbow' + s]: q.e, ['hand' + s]: q.h, ['armFwd' + r]: q.f2, ['armOut' + r]: q.o2, ['elbow' + r]: q.e2, ...(M.both ? { ['hand' + r]: q.h } : {}) });
}
// đá bằng chân s: chân trụ đứng thẳng dưới hông, chân đá tới điểm [ra trước, cao hơn hông] (phần của chiều dài chân)
function bthKick(c, vals, f, u) {
  const leg = c.L.thigh + c.L.shin, s = c.s, l = fgOther(s); let p = r3Clean(s === 'R' ? vals : r3Mirror(vals));
  p = r3Ik(c.L, p, 'ankle' + s, r3V(fgSg(s) * c.L.hip, u * leg, f * leg)).pose; p = r3Ik(c.L, p, 'ankle' + l, r3V(fgSg(l) * c.L.hip * 0.4, -0.985 * leg, 0)).pose; return { p: r3Clean(p), h: 0 };
}
const bthSided = (c, p, h = 0) => ({ p: r3Clean(c.s === 'L' ? r3Mirror(p) : p), h }), bthR3 = id => R3_POSES.find(q => q[0] === id)[2];
const BTH_3D = [
  ['guard', 'def', 'Thủ so le, tay cao', c => bthGround(c, 'stagger', bthGuard(c, 'high'))],
  ['low', 'def', 'Thủ so le, tay thấp', c => bthGround(c, 'stagger', bthGuard(c, 'low'))],
  ['horse', 'def', 'Mã bộ', c => bthGround(c, 'horse', bthGuard(c, 'high'))],
  ['empty', 'def', 'Hư bộ', c => bthGround(c, 'empty', bthGuard(c, 'low'))],
  ['block', 'def', 'Đưa tay đỡ', c => bthGround(c, 'stagger', bthGuard(c, 'high', { lean: FG_BRACE.lean, ['armFwd' + c.lead]: FG_BRACE.f, ['elbow' + c.lead]: FG_BRACE.e, ['armOut' + c.lead]: 0, ['armFwd' + fgOther(c.lead)]: -8, ['elbow' + fgOther(c.lead)]: 96 }), { drop: 0.025, w: 0.42 })],
  ['punch', 'atk', 'Đấm thẳng', c => bthGround(c, 'bow', bthGuard(c, 'high', { turn: fgSg(c.s) * 34, lean: 10, ['armFwd' + c.s]: 90, ['armOut' + c.s]: -4, ['elbow' + c.s]: 5, ['hand' + c.s]: 0 }))],
  ['palm', 'atk', 'Chưởng', c => bthHit(c, 'palm')],
  ['palm2', 'atk', 'Song chưởng', c => bthHit(c, 'palm2')],
  ['finger', 'atk', 'Chỉ lực', c => bthHit(c, 'finger')],
  ['kick', 'atk', 'Đá thẳng', c => bthKick(c, { hipLean: -14, lean: 10, armFwdL: 50, elbowL: 95, armFwdR: -20, armOutR: 28, elbowR: 50, footR: -10 }, 0.96, 0.12)],
  ['round', 'atk', 'Đá cao', c => bthKick(c, { hipSide: -14, hipLean: -26, lean: 14, side: 4, armFwdL: 42, armOutL: 10, elbowL: 100, armFwdR: -35, armOutR: 35, elbowR: 24, footR: 30 }, 0.72, 0.66)],
  ['duck', 'dodge', 'Hụp xuống', c => bthGround(c, 'horse', bthGuard(c, 'high', { lean: 30, headNod: -14 }), { drop: 0.13 })],
  ['sway', 'dodge', 'Ngả ra sau', c => bthGround(c, 'stagger', bthGuard(c, 'high', { lean: -24, headNod: 12 }), { drop: 0.03, w: 0.12 })],
  ['slip', 'dodge', 'Lách sang bên', c => bthGround(c, 'horse', bthGuard(c, 'high', { side: fgSg(fgOther(c.lead)) * 26, headSide: -fgSg(fgOther(c.lead)) * 8, lean: 12, turn: fgSg(fgOther(c.lead)) * -24 }), { drop: 0.03 })],
  ['hop', 'dodge', 'Nhảy lùi', c => bthSided(c, { lean: 20, headNod: -8, armFwdL: 58, armOutL: 10, elbowL: 80, armFwdR: 40, armOutR: 16, elbowR: 100, legFwdL: 40, kneeL: 48, footL: 24, legFwdR: 20, kneeR: 52, footR: 30 }, 0.09)],
  ['rise', 'air', 'Bật lên cao', c => bthSided(c, bthR3('jump'), 0.3)],
  ['tuck', 'air', 'Co gối trên không', c => bthSided(c, PS_LIB.tuck.p, 0.34)],
  ['airkick', 'air', 'Đá trên không', c => bthSided(c, PS_LIB.airhit.p, 0.34)],
  ['blown', 'air', 'Bị đánh văng', c => bthSided(c, PS_LIB.arch.p, 0.2)],
  ['land', 'land', 'Vừa chạm đất', c => bthGround(c, 'land', { lean: 16, headNod: -8, armFwdL: 24, armOutL: 40, elbowL: 34, armFwdR: 24, armOutR: 40, elbowR: 34 })],
  ['landlow', 'land', 'Tiếp đất sâu', c => bthSided(c, PS_LIB.lowland.p)],
  ['kneel', 'land', 'Quỳ một gối', c => bthSided(c, bthR3('kneel'))],
  ['stand', 'etc', 'Đứng thẳng', () => ({ p: {}, h: 0 })],
  ['salute', 'etc', 'Cúi chào', () => ({ p: r3Clean(bthR3('bow')), h: 0 })],
];

/* --- thế 2D cho nhân vật 1 góc: góc màn hình theo vai trò, như PB_POSES (vẽ quay sang phải) --- */
const BTH_2D_CAT = { tan: 'def', guard: 'def', draw: 'def', staff1: 'def', staff2: 'def', prejump: 'air', float: 'air', land: 'land', kneel: 'land' };
const BTH_2D = [
  ['punch', 'atk', 'Đấm thẳng', { a: { armR: 4, foreR: 0, armL: 62, foreL: -62, legL: 118, shinL: 100, legR: 62, shinR: 92 }, torso: 8, head: -4 }],
  ['palm', 'atk', 'Song chưởng', { a: { armL: 8, foreL: 0, armR: 0, foreR: -4, legL: 122, shinL: 102, legR: 58, shinR: 92 }, torso: 10, head: -6 }],
  ['kick', 'atk', 'Đá thẳng', { a: { armL: 120, foreL: 62, armR: 58, foreR: -48, legL: 94, shinL: 90, legR: 0, shinR: 0 }, torso: -14, head: 6 }],
  ['duck', 'dodge', 'Hụp xuống', { a: { armL: 70, foreL: -62, armR: 20, foreR: -68, legL: 140, shinL: 62, legR: 34, shinR: 112 }, torso: 24, head: -10 }],
  ['sway', 'dodge', 'Ngả ra sau', { a: { armL: 74, foreL: -40, armR: 24, foreR: -56, legL: 112, shinL: 92, legR: 60, shinR: 82 }, torso: -24, head: 10 }],
  ['tuck', 'air', 'Co gối trên không', { a: { armL: 150, foreL: 100, armR: 40, foreR: -20, legL: 58, shinL: 150, legR: 14, shinR: 118 }, torso: 10, lift: 0.3 }],
  ['airkick', 'air', 'Đá trên không', { a: { armL: 140, foreL: 80, armR: 40, foreR: -40, legL: 52, shinL: 162, legR: -2, shinR: -2 }, torso: -12, lift: 0.3 }],
];

/* --- dữ liệu theo máy --- */
function bthRead() {
  let o = null; try { o = JSON.parse(localStorage.getItem(BTH_KEY) || 'null'); } catch (e) { softFail('stance-panel.js:read', e); }
  o = rjObj(o) ? o : {}; const str = v => typeof v === 'string' && v;
  return { v: 1, mine: (Array.isArray(o.mine) ? o.mine : []).filter(m => rjObj(m) && str(m.id) && rjObj(m.p)).map(m => ({ id: m.id, name: String(m.name || 'Thế của tôi').slice(0, 40), cat: rjHas(BTH_CAT, m.cat) ? m.cat : 'etc', p: r3Clean(m.p), h: Number.isFinite(m.h) ? clamp(m.h, 0, 3) : 0 })),
    pins: [...new Set((Array.isArray(o.pins) ? o.pins : []).filter(str))], cats: Object.fromEntries(Object.entries(rjObj(o.cats) ? o.cats : {}).filter(([, c]) => rjHas(BTH_CAT, c))) };
}
function bthWrite(o) { try { localStorage.setItem(BTH_KEY, JSON.stringify(o)); return true; } catch (e) { softFail('stance-panel.js:write', e); toast('Không lưu được (bộ nhớ trình duyệt đầy?)'); return false; } }
const bthEdit = fn => { const o = bthRead(); fn(o); return bthWrite(o); };
const bthPin = id => bthEdit(o => { o.pins = o.pins.includes(id) ? o.pins.filter(q => q !== id) : [...o.pins, id]; });

/* --- nhân vật --- */
// mọi nhân vật chọn được: {id, group, three, name, role}. three = có ≥ 1 góc trong 8 hướng nên dùng xương 3D
function bthChars() {
  if (!S.pp) return []; const tk = rjObj(S.tk) && rjObj(S.tk.cast) ? S.tk.cast : {}, roleOf = g => ['blue', 'red'].find(k => tk[k] && g.some(r => r.id === tk[k].r)) || null;
  const one = (group, three) => { const role = roleOf(group), name = vwCharName(group); return { id: three ? group[0].vw.g : group[0].id, group, three, role, name: role ? `${role === 'blue' ? 'Vai xanh' : 'Vai đỏ'}: ${name}` : name }; };
  return [...vwAll().map(g => one(g, g.some(r => vwAngleOf(r.vw.k) != null))), ...lyrOrder().filter(r => !r.vw && !r.pinr && !r.ob && !r.bp && !r.em && !r.prop && lyrParts(r.id).length > 3).map(r => one([r], false))];
}
const bthShown = (ch, f) => { const r = ch.group[0].vw ? vwShown(f, ch.group) : ch.group[0]; return r && !(f.lip && f.lip.off && f.lip.off[r.id]) && !r.lh ? r : null; };
// chữ báo vì sao không áp được ở frame này, '' = áp được
const bthBlock = (ch, i) => (bthShown(ch, S.frames[i]) ? '' : `${ch.name} đang ẩn ở frame ${i + 1}`);
// hướng mặt ở frame này (2D): 1 = sang phải, −1 = sang trái
function bthFace(ch, f) { const r = bthShown(ch, f) || ch.group[0], hd = lyrParts(r.id).find(p => p.role === 'head'); return ((hd && gaitFacing(hd)) || 1) * (((f.pp || {})[r.id] || {}).fl ? -1 : 1); }

/* --- 📥 thế V3 đã nhập: mọi việc đổi số V3 → dáng nằm ở stance-lib.js --- */
// gọi hàm của stance-lib.js; bản app chưa có file đó thì trả null
/* eslint-disable no-undef */
const BTH_TK = { draft: (...a) => (typeof tkDraft === 'undefined' ? null : tkDraft(...a)), form: (...a) => (typeof tkSetForm === 'undefined' ? null : tkSetForm(...a)), shared: (...a) => (typeof tkSetShared === 'undefined' ? null : tkSetShared(...a)) };
/* eslint-enable no-undef */
const BTH_NO_TK = 'Chưa vẽ được thế V3: còn thiếu cách đổi số V3 ra dáng (NguyetDau-V3.html)';
const bthTk = ch => (ch.role && Array.isArray(S.tk.forms) ? S.tk : null);
const bthTkMark = i => (Array.isArray(S.tk.marks) ? S.tk.marks : []).find(m => m.at === S.frames[i].id) || null;

/* --- danh sách thế --- */
function bthList(ch) {
  const o = bthRead(), tk = bthTk(ch), cat = (id, c) => o.cats[id] || c, L = [];
  if (tk) for (const f of tk.forms) L.push({ id: 'v3:' + f.id, name: `${f.id}. ${f.name || 'Thế ' + f.id}`, cat: cat('v3:' + f.id, 'etc'), src: 'v3', form: f });
  if (ch.three) { for (const m of o.mine) L.push({ id: 'm3:' + m.id, name: m.name, cat: m.cat, src: 'mine', st: m }); for (const [id, c, name, make] of BTH_3D) L.push({ id: 'b3:' + id, name, cat: cat('b3:' + id, c), src: 'app', make }); return L; }
  for (const q of pbList()) L.push({ id: q.id, name: q.mine ? q.name.replace(/^⭐ /, '') : q.name.replace(/^\S+ /, ''), cat: cat(q.id, q.mine ? 'etc' : BTH_2D_CAT[q.id.slice(2)] || 'etc'), src: q.mine ? 'mine' : 'app', st: q.st });
  for (const [id, c, name, st] of BTH_2D) L.push({ id: 'x:' + id, name, cat: cat('x:' + id, c), src: 'app', st }); return L;
}

/* --- áp 1 lần --- */
// keyframe 3D của thế ở frame i: chỗ đứng, hướng mặt, cỡ = như đang có; tay chân, độ cao = của thế. mir = người dùng bấm đổi trái ↔ phải
function bthKey(ch, i, item, mir) {
  const f = S.frames[i], k0 = r3Start(ch.group, i); if (!k0) return null; const own = r3KeyOf(f, ch.group[0].vw.g), yaw = k0.vy ?? k0.yaw; let q = item.st;
  if (item.make) { const lead = fgLeadForYaw(yaw - c3A(f), own && own.g ? own.g.lead : null), wp = fgWeaponOf(ch.group, i, k0.s); q = item.make({ L: fgLen(ch.group), tab: fgTab(ch.group), lead, s: wp ? wp.side : fgOther(lead) }); }   // đang cầm vũ khí thì ra đòn bằng đúng tay cầm
  return { v: 1, yaw, x: k0.x, y: k0.y, h: q.h || 0, s: k0.s, p: r3Clean(mir ? r3Mirror(q.p) : q.p), e: k0.e || 'inout', ...(own && own.end ? { end: 1 } : {}), sid: item.id };
}
const bthMir2 = (ch, f, mir) => (bthFace(ch, f) < 0 ? !mir : !!mir);
// frame nháp có thế đã đặt, không đụng dự án: {f, T: góc đang hiện} | {why: chữ}
async function bthDraft(ch, i, item, mir) {
  const f = S.frames[i], r = bthShown(ch, f); if (!r) return { why: bthBlock(ch, i) };
  if (item.src === 'v3') { const m = bthTkMark(i), d = BTH_TK.draft(S.tk.cast[ch.role], { ...item.form.p }, ch.role, m ? { t: m.t, d: m.d, h: m.h, spin: m.spin } : {}); return d && d.pp ? { f: { ...vwDraft(f), pp: d.pp }, T: ppPart(S.tk.cast[ch.role].r) } : { why: BTH_NO_TK }; }
  if (ch.three) { const key = bthKey(ch, i, item, mir), d = key && r3Draft(ch.group, i, key); return d ? { f: d.f, T: d.T, view: d.view } : { why: 'Nhân vật chưa có góc nào dùng được' }; }
  const P = await pbPoseOn(f, r.id, item.st, { part: 'all', mir: bthMir2(ch, f, mir), lock: [] }); return P ? { f: { ...vwDraft(f), pp: P }, T: r } : { why: 'Nhân vật chưa gán vai trò tay chân nên chưa đặt thế được' };
}
// 1 nhân vật, 1 frame, 1 bước hoàn tác. Trả {ok, redo: số frame chuyển tiếp dựng lại} | {why}
async function bthApply(ch, i, item, mir) {
  const f = S.frames[i], r = bthShown(ch, f); if (!r) return { why: bthBlock(ch, i) };
  if (item.src === 'v3') { const m = bthTkMark(i); if (!m) return { why: `Frame ${i + 1} không phải mốc nào của trận V3. Chuyển tới frame có mốc rồi áp` }; const R = await BTH_TK.form(m.id, ch.role, item.form.id); return R && R.ok ? { ok: 1, redo: R.frames - 1 } : { why: (R && R.error && R.error.message) || BTH_NO_TK }; }
  if (!ch.three) { const P = await pbPoseOn(f, r.id, item.st, { part: 'all', mir: bthMir2(ch, f, mir), lock: [] }); if (!P) return { why: 'Nhân vật chưa gán vai trò tay chân nên chưa đặt thế được' }; await ppSnapStep(() => { ppSetCharPose(f, r.id, P); markEdited(f); }); return { ok: 1, redo: 0 }; }
  const g = ch.group[0].vw.g, key = bthKey(ch, i, item, mir), free = !r3At(g, i), prev = r3Keys(g).filter(j => j < i).pop(); let res = null;
  await ppSnapStep(() => {
    // frame chưa thuộc đoạn 3D nào: đặt riêng đúng frame này, không nối với keyframe 3D ở xa
    if (free) { key.end = 1; const pk = prev !== undefined && S.frames[prev].r3[g]; if (pk && !pk.end) r3Put(S.frames[prev], g, { ...pk, end: 1 }); }
    r3Put(f, g, r3Norm(key)); const [a, b] = free ? [i, i] : r3Span(g, [i]); res = r3Bake(ch.group, a, b, { always: [i] });
  });
  const sh = vwShown(f, ch.group); if (sh && S.cur === i) ppSel = sh.id; ppSyncBar(); lyrSync(); requestRender(); return { ok: 1, redo: res.frames.length - 1 };
}

/* --- mẫu dùng chung: không hàm nào ở đây đụng tới frame (thế V3 dùng chung là của dự án, đổi bằng tkSetShared) --- */
// dáng của nhân vật ở frame i để làm mẫu: {st} | {why}
function bthGrab(ch, i) {
  const f = S.frames[i], r = bthShown(ch, f); if (!r) return { why: bthBlock(ch, i) }; if (!ch.three) return { st: pbCapture(f, r.id) };
  const k = r3At(ch.group[0].vw.g, i); if (!k) return { why: `Frame ${i + 1} chưa có dáng 3D. Áp một thế hoặc đặt keyframe ở 🧊 Xương 3D trước` };
  if (vwOwn(f, r)) return { why: `Frame ${i + 1} đã được sửa tay ngoài xương 3D nên không lấy làm mẫu được` }; return { st: { p: r3Clean(k.p), h: Math.round(k.h * 1e4) / 1e4 } };
}
const bthNm = name => String(name || '').trim().slice(0, 40) || 'Thế của tôi';
function bthSaveNew(ch, name, cat, st) {
  const id = newId(); name = bthNm(name); if (ch.three) return bthEdit(o => { o.mine.push({ id, name, cat, p: r3Clean(st.p), h: st.h || 0 }); }) ? 'm3:' + id : null;
  const L = pbMine(); L.push({ id, name, st: structuredClone(st), t: Date.now() }); return pbStore(L) && bthEdit(o => { o.cats['m:' + id] = cat; }) ? 'm:' + id : null;
}
function bthMineEdit(ch, item, fn) { const id = item.id.slice(item.id.indexOf(':') + 1); if (item.src !== 'mine') return false; if (ch.three) return bthEdit(o => { o.mine = o.mine.map(m => (m.id === id ? fn({ ...m }) : m)).filter(Boolean); }); return pbStore(pbMine().map(m => (m.id === id ? fn({ ...m }) : m)).filter(Boolean)); }
const bthUpdate = (ch, item, st) => bthMineEdit(ch, item, m => (ch.three ? { ...m, p: r3Clean(st.p), h: st.h || 0 } : { ...m, st: structuredClone(st), t: Date.now() }));
const bthRename = (ch, item, name) => bthMineEdit(ch, item, m => ({ ...m, name: bthNm(name) }));
// nhóm: mẫu 3D của tôi giữ trong mẫu, còn lại (có sẵn, 2D, V3) là nhãn riêng trên máy
const bthSetCat = (item, cat) => (rjHas(BTH_CAT, cat) ? bthEdit(o => { const m = item.id.startsWith('m3:') && o.mine.find(q => 'm3:' + q.id === item.id); if (m) m.cat = cat; else o.cats[item.id] = cat; }) : false);
const bthRemove = (ch, item) => bthMineEdit(ch, item, () => null) && bthEdit(o => { o.pins = o.pins.filter(q => q !== item.id); delete o.cats[item.id]; });
// bao nhiêu keyframe trong dự án này đặt từ thế id
const bthUsed = id => S.frames.reduce((n, f) => n + (f.r3 ? Object.values(f.r3).filter(k => k && k.sid === id).length : 0), 0);
