/* ===== 🎭 Hình thay theo động tác (R6, docs/hinh-thay-the.md): đổi bàn tay, cụm tay / chân hoặc CẢ DÁNG đúng lúc =====
   Hình thay = 1 mục trong p.alts có thêm a.ps = {k, sh, acts, phs, side, at, ax, ay, hx, hy, mir, tmp}:
   - k: 'hand' (nằm ở mảnh Bàn tay của góc đó) · 'limb' (cả tay / cả chân) · 'pose' (cả người). 'limb' và 'pose' nằm ở mảnh giữ chỗ
     vô hình (p.psh = 'pose' | 'armL' | 'armR' | 'legL' | 'legR', con của mảnh gốc) nên cây mảnh, khớp, tư thế của góc không bị đụng tới;
   - sh: tên dáng (PS_HANDS / PS_POSES hoặc tên riêng) · acts, phs: động tác, pha được dùng (trống = theo bảng mặc định psWant);
   - side: bên trái / phải của HÌNH VẼ (chưa lật); null = dùng cho cả hai · at: khớp neo · (ax, ay) điểm neo, (hx, hy) điểm chạm, px trong hình;
   - fs: bàn chân neo là chân bên nào của hình vẽ · mir: 0 = không được dùng khi góc đang lật ngang (vd. áo có chữ) · tmp: 1 = pose tạm dựng từ xương, chờ hình vẽ thật.
   Mỗi góc có hình riêng, không chép góc xoay hay số thứ tự hình giữa các góc.
   Hiện ở frame nào = LỚP PHỦ trong tư thế, luôn tính lại được từ nhãn động tác, không đè lên lựa chọn của người dùng (v, h):
   q.pv = hình đang thay (như v) · q.ph = mảnh bị giấu vì đang thay · q.pm = ma trận đặt hình so với mảnh gốc (mảnh giữ chỗ) · q.pf = 1 (mảnh gốc): đang ra đòn, vẽ trước người đứng cùng làn.
   Khớp của bộ xương vẫn đọc được ở frame đang thay (f3Joint, rjAt): khoá chân, bóng, điểm chạm và hiệu ứng chạy như cũ.
   Nhãn động tác: key.ph của keyframe 3D (fight3d / air-fight ghi), hoặc f.ps[nhân vật] do người dùng đặt trên dòng thời gian (ưu tiên hơn).
   File này: dữ liệu, chọn hình, đặt hình. pose-swap-art.js: bàn tay vẽ bằng code, pose tạm, khung mẫu, danh sách thiếu. */
const PS_ACTS = { guard: 'Thủ thế', step: 'Bước', palm: 'Chưởng', twin: 'Song chưởng', finger: 'Chỉ', block: 'Đỡ', dodge: 'Né', hit: 'Trúng đòn', charge: 'Tụ khí', airkick: 'Đá trên không', airpalm: 'Chưởng trên không', airtwin: 'Song chưởng trên không', palm2: 'Hai tay chưởng', fist: 'Đấm', jump: 'Nhảy' };
const PS_PHS = { guard: 'Thủ thế', step: 'Dồn bước', load: 'Nén', coil: 'Lấy đà', drive: 'Phát lực', strike: 'Ra đòn', contact: 'Chạm', hold: 'Giữ', recoil: 'Dội', recover: 'Thu thế', brace: 'Gồng', absorb: 'Hấp thụ lực', knock: 'Bật người', settle: 'Đứng vững', dodge: 'Né', launch: 'Bật nhảy', air: 'Co chân trên không', fall: 'Rơi xuống', land: 'Tiếp đất' };
const PS_HANDS = { fist: 'Nắm', open: 'Xòe', palm: 'Lòng bàn tay', point: 'Chỉ một ngón', sword: 'Kiếm chỉ', seal: 'Kết ấn', claw: 'Trảo' };   // claw: chỉ dùng khi người dùng khoá hoặc đặt luật cho hình, app không bao giờ tự chọn
const psHandSet = () => Object.keys(PS_HANDS).filter(k => k !== 'claw');   // bộ vẽ sẵn chung cho mọi nhân vật
const PS_POSES = { tuck: 'Co chân nhảy', airhit: 'Đánh trên không', arch: 'Ngửa người chịu đòn', lowland: 'Tiếp đất thấp', twin: 'Song chưởng' };
const PS_KINDS = { hand: 'Bàn tay', limb: 'Cả tay / cả chân', pose: 'Cả dáng' };
const PS_ATS = { pelvis: 'Hông', shoulder: 'Vai', wrist: 'Cổ tay', hip: 'Khớp đùi', foot: 'Bàn chân trụ' };
const PS_LIMBS = { armL: 'Cả tay trái', armR: 'Cả tay phải', legL: 'Cả chân trái', legR: 'Cả chân phải' };
const psFlip = s => (s === 'L' ? 'R' : s === 'R' ? 'L' : s), psId = r => (r.vw && r.vw.g) || r.id, psGroupOf = id => (S.pp && (vwAll().find(g => g[0].vw.g === id) || (vwRootOf(id) && vwGroup(id)))) || null;
const psName = (k, sh) => (k === 'hand' ? PS_HANDS[sh] || HN_SHAPES[sh] : k === 'pose' ? PS_POSES[sh] : null) || sh;

/* --- hình của 1 góc: [{p: mảnh chứa, vi: số thứ tự, a: hình, ps}] --- */
function psPics(root) { const out = []; for (const p of lyrParts(root.id)) (p.alts || []).forEach((a, i) => { if (rjObj(a.ps) && PS_KINDS[a.ps.k] && a.c) out.push({ p, vi: i + 1, a, ps: a.ps }); }); return out; }
const psHolder = (root, slot) => lyrParts(root.id).find(p => p.psh === slot) || null;
// mảnh giữ chỗ (chưa có thì tạo object, chưa gắn vào dự án). z = chỗ của thân nên thứ tự layer không đổi
function psMakeHolder(root, slot) {
  const near = slot === 'pose' ? root : lyrParts(root.id).find(p => p.role === ({ armL: 'foreL', armR: 'foreR', legL: 'shinL', legR: 'shinR' })[slot]) || root;
  return { id: newId(), name: slot === 'pose' ? 'Hình thay cả dáng' : 'Hình thay ' + PS_LIMBS[slot].toLowerCase(), role: '', parent: root.id, z: near.z, ox: Math.round(root.px), oy: Math.round(root.py), px: root.px, py: root.py, tip: null, c: makeCanvas(1, 1), alts: [], hard: 1, psh: slot };
}
// mảnh Bàn tay ở bên s của HÌNH VẼ (null = tay vẽ liền cẳng tay)
function psHandPart(root, s, map) {
  const J = (map || r3Map(root).map).joints, h = J['hand' + s], e = J['elbow' + s], b = h && h.partId && ppPart(h.partId); return b && b.c && !(e && e.partId === b.id) && b.id !== root.id ? b : null;
}

/* --- nhãn động tác ở frame f: {a, k, s, r, t?, L?, R?, armL?…, pose?} --- */
const psOver = (f, id) => (f && rjObj(f.ps) && rjObj(f.ps[id]) ? f.ps[id] : null);
function psTag(f, id, key) { const k = key && rjObj(key.ph) ? key.ph : null, o = psOver(f, id); return k || o ? { ...(k || {}), ...(o || {}) } : null; }
// hình mặc định muốn có cho 1 nhãn. s = bên giải phẫu của bàn tay
function psWantHand(tag, s) {
  const k = tag.k, a = tag.a, hit = tag.s ? tag.s === s : s === 'L', out = /^(coil|drive|strike|contact|hold|recoil)$/.test(k || '');
  if (a === 'charge') return 'seal'; if (k === 'knock' || k === 'fall') return 'open'; if (a === 'twin' || a === 'airtwin' || a === 'palm2') return out ? 'palm' : 'open';
  if (a === 'palm' || a === 'airpalm') return hit && out ? 'palm' : 'fist'; if (a === 'finger') return hit ? 'point' : 'sword'; if (a === 'guard' || k === 'guard') return hit ? 'open' : 'fist';
  return 'fist';
}
function psWantPose(tag) {
  const k = tag.k, a = tag.a, go = /^(strike|contact|hold)$/.test(k || '');
  return k === 'air' ? 'tuck' : k === 'land' ? 'lowland' : k === 'knock' ? 'arch' : go && a === 'airkick' ? 'airhit' : go && (a === 'twin' || a === 'palm2') ? 'twin' : null;
}
// luật riêng của hình có hợp với nhãn không: 0 = không, càng cụ thể càng cao; null = hình không đặt luật
function psRule(ps, tag) { const A = ps.acts || [], P = ps.phs || []; if (!A.length && !P.length) return null; if ((A.length && !A.includes(tag.a)) || (P.length && !P.includes(tag.k))) return 0; return (A.length ? 2 : 0) + (P.length ? 2 : 0) + 1 / (A.length + P.length); }

/* --- chọn hình cho góc root (fl = đang lật ngang) theo nhãn. Trả {hand: {L, R}, limb: {…}, pose, warn: [{code, text, …}]}, bên = giải phẫu ---
   Ưu tiên: hình vẽ đúng góc → bộ xương đúng góc (kèm bàn tay thay) → hình lật ngang khi được phép. Không bao giờ mượn hình của góc khác. */
function psResolve(root, fl, tag) {
  const pics = psPics(root), out = { hand: {}, limb: {}, pose: null, warn: [] }, real = s => (fl ? psFlip(s) : s), nm = root.vw ? VW_LONG[fl ? VW_MIRROR[root.vw.k] || root.vw.k : root.vw.k] : 'góc duy nhất';
  const ok = q => !fl || q.ps.mir !== 0, miss = (k, sh, side, why) => out.warn.push({ code: why, kind: k, shape: sh, side, text: `${nm}: ${why === 'FLIP_NOT_ALLOWED' ? `hình “${psName(k, sh)}” không cho lật ngang` : why === 'WRONG_SIDE' ? `hình “${psName(k, sh)}” chỉ có bên kia` : why === 'TEMPORARY' ? `“${psName(k, sh)}” đang dùng pose tạm dựng từ xương` : `chưa có hình “${psName(k, sh)}”`}${side ? ` (bên ${side === 'L' ? 'trái' : 'phải'})` : ''}${why === 'TEMPORARY' ? '' : '; đang dùng bộ xương'}` });
  // chọn 1 hình trong list: want = dáng mặc định, force = người dùng chỉ định, side = bên của hình vẽ
  const pick = (k, list, want, force, side, said) => {
    if (force === '-') return null;
    const [fs, fu] = k === 'hand' && force ? force.split('#') : [force], L = list.map(q => ({ q, n: force ? (fu && q.ps.uid === fu ? 10 : q.ps.sh === fs ? 9 : 0) : (r => (r === null ? (want && q.ps.sh === want ? 1 : 0) : r ? 1 + r : 0))(psRule(q.ps, tag)) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n || (a.q.ps.tmp || 0) - (b.q.ps.tmp || 0));
    const sideOk = x => k !== 'pose' || !x.q.ps.side || !side || x.q.ps.side === side, good = L.find(x => sideOk(x) && ok(x.q)); if (good) { if (good.q.ps.tmp) miss(k, good.q.ps.sh, said, 'TEMPORARY'); return good.q; }
    const sh = fs || (L[0] && L[0].q.ps.sh) || want; if (sh) miss(k, sh, said, L.some(x => sideOk(x)) ? 'FLIP_NOT_ALLOWED' : L.length ? 'WRONG_SIDE' : 'MISSING'); return null;
  };
  out.pose = pick('pose', pics.filter(q => q.ps.k === 'pose'), psWantPose(tag), tag.pose, tag.s && real(tag.s), tag.s);
  if (out.pose) { out.warn = out.warn.filter(w => w.kind === 'pose'); return out; }
  for (const slot in PS_LIMBS) { const s = slot.slice(-1), n = slot.slice(0, 3) + real(s), list = pics.filter(q => q.ps.k === 'limb' && q.p.psh === n); if (list.length || tag[slot]) { const q = pick('limb', list, null, tag[slot], null, s); if (q) out.limb[slot] = q; } }
  for (const s of ['L', 'R']) { if (out.limb['arm' + s]) continue; const list = pics.filter(q => q.ps.k === 'hand' && (q.ps.side || real(s)) === real(s) && !q.p.psh);
    if (tag.hold && !tag[s]) { const h = hnPick(list, tag, s, ok); if (h && h.q) { out.hand[s] = h.q; continue; } if (h) out.warn.push({ code: h.warn.code, kind: 'hand', shape: h.warn.shape, side: s, hold: 1, text: `${nm}: ${h.warn.code === 'MISSING' ? 'chưa có hình' : 'không được lật ngang hình'} ${h.warn.name} (bên ${s === 'L' ? 'trái' : 'phải'}); giữ hình tay hiện tại` }); }   // ✋ tay cầm vũ khí, tay phụ (hand-lib.js)
    if (!tag.a && !tag.k && !tag[s]) continue;   // không có động tác: không đoán kiểu tay
    if (!list.length && !tag[s]) { const w = psWantHand(tag, s); if (pics.some(q => q.ps.k === 'hand')) miss('hand', w, s, 'MISSING'); continue; } const q = pick('hand', list, psWantHand(tag, s), tag[s], null, s); if (q) out.hand[s] = q; }
  return out;
}

/* --- đặt hình lên frame. key = keyframe 3D của frame (không có: nhân vật 2D, chỉ theo f.ps) --- */
function psWipe(f, T) { if (!f.pp) return; for (const p of lyrParts(T.id)) { const q = f.pp[p.id]; if (!q || !(q.pv || q.ph || q.pm || q.pf)) continue; const n = { ...q }; delete n.pv; delete n.ph; delete n.pm; delete n.pf; if (Object.keys(n).length) f.pp[p.id] = n; else delete f.pp[p.id]; } }
function psApply(f, id, T, key) {
  psWipe(f, T); const tag = hnTag(f, T, id, key); if (tag && tag.r !== 'def' && /^(strike|contact|hold)$/.test(tag.k || '') && f.pp && f.pp[T.id]) f.pp = { ...f.pp, [T.id]: { ...f.pp[T.id], pf: 1 } }; if (!tag || (!psPics(T).length && !tag.pose)) return null; const fl = !!(f.pp && f.pp[T.id] && f.pp[T.id].fl), R = psResolve(T, fl, tag); if (!R.pose && !Object.keys(R.limb).length && !Object.keys(R.hand).length) return R;
  const { map } = r3Map(T, fl), P = vwPose(f), M = ppMats(P), at = j => (rjHas(map.joints, j) ? rjAt(map.joints[j], M) : null), RM = (M.raw && M.raw[T.id]) || M[T.id]; f.pp = { ...(f.pp || {}) };
  const sc = Math.sqrt(Math.abs(RM[0] * RM[3] - RM[1] * RM[2])) || 1, hide = p => { f.pp[p.id] = { ...(f.pp[p.id] || {}), ph: 1 }; };
  const put = (q, W2) => { const m = mMul(mInv(RM), mMul(W2, mT(-q.p.ox, -q.p.oy))); f.pp[q.p.id] = { ...(f.pp[q.p.id] || {}), pv: q.vi, pm: m.map(v => Math.round(v * 1e5) / 1e5) }; };
  if (R.pose) {
    const ps = R.pose.ps, s = ps.side ? (fl ? psFlip(ps.side) : ps.side) : tag.s || 'R', hit = key && Number.isFinite(ps.hx) && tag.r !== 'def' && psStrike(key, map, M, at), foot = ps.at === 'foot' && psFoot(map, M, fl ? psFlip(ps.fs) : ps.fs);
    let J = hit || (ps.at === 'foot' ? foot : ps.at === 'pelvis' ? at('pelvis') : at(ps.at + s)); if (!J) J = mApply(RM, T.px, T.py);
    const [ax, ay] = hit ? [ps.hx, ps.hy] : [ps.ax, ps.ay]; put(R.pose, mMul(mMul(mT(J.x, J.y), mS(fl ? -sc : sc, sc)), mT(-ax, -ay))); for (const p of lyrParts(T.id)) if (p.id !== R.pose.p.id) hide(p); return R;
  }
  for (const slot in R.limb) {   // cả tay / chân: 2 đầu của hình (neo, đầu mút) trùng 2 khớp của bộ xương
    const q = R.limb[slot], ps = q.ps, s = slot.slice(-1), arm = slot.startsWith('arm'), a = at((arm ? 'shoulder' : 'hip') + s), b = at((arm ? 'hand' : 'ankle') + s) || at((arm ? 'wrist' : 'ankle') + s); if (!a || !b) continue;
    const u = { x: ps.hx - ps.ax, y: ps.hy - ps.ay }, sx = fl ? -1 : 1, l0 = Math.hypot(u.x, u.y) || 1, k = Math.hypot(b.x - a.x, b.y - a.y) / l0; if (k < 0.55 * sc || k > 1.5 * sc) { R.warn.push({ code: 'BAD_LENGTH', kind: 'limb', shape: ps.sh, side: s, text: `Hình “${ps.sh}” dài khác hẳn tay chân lúc này; đang dùng bộ xương` }); continue; }
    put(q, mMul(mMul(mMul(mT(a.x, a.y), mR(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(u.y, u.x * sx))), mS(sx * k, k)), mT(-ps.ax, -ps.ay)));
    const top = (map.joints[(arm ? 'shoulder' : 'hip') + s] || {}).partId, kids = id2 => lyrParts(T.id).filter(p => p.parent === id2 && !p.psh).forEach(p => { hide(p); kids(p.id); }); const t0 = top && ppPart(top); if (t0 && t0.id !== T.id) { hide(t0); kids(t0.id); }
  }
  for (const s in R.hand) { const q = R.hand[s]; if (!(f.pp[q.p.id] || {}).ph) f.pp[q.p.id] = { ...(f.pp[q.p.id] || {}), pv: q.vi }; }
  return R;
}
// điểm ra đòn của bộ xương ở frame có chạm: bàn chân = chỗ đế giày, bàn tay = đầu bàn tay
function psStrike(key, map, M, at) { const l = rjObj(key.t) ? key.t.limb : rjObj(key.c) ? key.c.l : null; return typeof l !== 'string' || /^(chest|fore)/.test(l) ? null : /^(foot|ankle)/.test(l) ? fgTouchPt(map, M, 'foot' + l.slice(-1)) : at(l); }
// cuối ppMats: mảnh giữ chỗ đang hiện hình thì nằm theo ma trận gốc của mảnh gốc (không theo co ngắn 🧊 của thân)
const psRaw = (M, pose) => { let o = null; for (const p of S.pp.parts) if (p.psh && pose && pose[p.id] && pose[p.id].pm && M[p.parent]) { o = o || {}; o[p.parent] = M[p.parent]; } return o; };
function psMats(M, pose, raw) { for (const p of S.pp.parts) { const q = p.psh && pose[p.id]; if (q && q.pm && raw[p.parent]) M[p.id] = mMul(raw[p.parent], q.pm); } }
// điểm chạm vẽ trên hình bàn tay đang thay (đầu ngón tay chỉ dài hơn nắm đấm); null = theo khớp của bộ xương
function psHitAt(b, M, P) { const p = b && b.partId && ppPart(b.partId), v = p && P && P[p.id] && P[p.id].pv, a = v && p.alts && p.alts[v - 1]; return a && rjObj(a.ps) && a.ps.k === 'hand' && Number.isFinite(a.ps.hx) && M[p.id] ? mApply(M[p.id], p.ox + (a.dx || 0) + a.ps.hx, p.oy + (a.dy || 0) + a.ps.hy) : null; }

/* --- làm lại lớp phủ cho đoạn frame a…b (đổi hình, đổi luật, đổi nhãn). Trong 1 ppSnapStep có sẵn. Không đụng tư thế, keyframe --- */
function psRefresh(group, a = 0, b = S.frames.length - 1) {
  const id = psId(group[0]), out = []; let hits = false;
  for (let i = Math.max(0, a); i <= Math.min(b, S.frames.length - 1); i++) {
    const f = S.frames[i], T = vwShown(f, group), key = group[0].vw && r3At(id, i), was = JSON.stringify(f.pp); for (const r of group) if (r !== T) psWipe(f, r); if (!T) continue;
    const R = psApply(f, id, T, key); if (R && R.warn.length) out.push({ i, warn: R.warn }); if (key && key.c) hits = true; if (JSON.stringify(f.pp) !== was) { f.ver++; f.playKey = ''; markEdited(f); queueThumbFor(f); }
  }
  if (hits) f3Touch(a, b); return out;
}
// nhân vật đổi góc bằng tay ở frame nháp / frame thật: góc mới tự chọn hình của nó
function psCarried(g, Sr, T) { psWipe(g, Sr); const id = psId(T); if (psOver(g, id) || S.pp.parts.some(hnArm)) psApply(g, id, T, null); }
// xoá hình thay số vi của mảnh p: số thứ tự ở mọi frame dồn lại
function psShift(p, vi) { for (const f of S.frames) { const q = f.pp && f.pp[p.id]; if (!q || (!q.v && !q.pv)) continue; const n = { ...q }; for (const k of ['v', 'pv']) if (n[k] === vi) delete n[k]; else if (n[k] > vi) n[k]--; f.pp = { ...f.pp, [p.id]: n }; f.ver++; } }

/* --- ghi: 1 lệnh = 1 bước hoàn tác --- */
const psClean = o => { const n = {}; if (PS_ACTS[o.a]) n.a = o.a; if (PS_PHS[o.k]) n.k = o.k; if (o.s === 'L' || o.s === 'R') n.s = o.s; for (const k of ['L', 'R', 'pose', ...Object.keys(PS_LIMBS)]) if (typeof o[k] === 'string' && o[k]) n[k] = o[k].slice(0, 40); return n; };
/* --- bản nháp của bảng / API: sửa thoải mái, chỉ psCommit mới ghi vào dự án ---
   D = {alts: Map(partId → [hình]), add: [mảnh giữ chỗ mới], from: Map(hình nháp → hình gốc), ops: Map(chỉ số frame → nhãn | null)} */
const psNew = () => ({ alts: new Map(), add: [], from: new Map(), ops: new Map() });
const psList = (D, p) => { if (!D.alts.has(p.id)) { const L = (p.alts || []).map(a => { const b = { ...a, ...(a.ps ? { ps: { ...a.ps } } : {}) }; D.from.set(b, a); return b; }); D.alts.set(p.id, L); } return D.alts.get(p.id); };
// chạy fn như thể bản nháp đã nằm trong dự án rồi trả lại nguyên trạng (fn chạy đồng bộ, chỉ để xem)
function psWith(D, fn) { const parts = S.pp.parts, was = parts.map(p => p.alts); S.pp.parts = [...parts, ...D.add]; for (const p of S.pp.parts) if (D.alts.has(p.id)) p.alts = D.alts.get(p.id); try { return fn(); } finally { parts.forEach((p, i) => { p.alts = was[i]; }); S.pp.parts = parts; } }
// thêm / thay 1 hình trong bản nháp, trả hình nháp
function psDraftAdd(D, q) {
  let p = q.slot === 'hand' ? psHandPart(q.root, q.ps.side) : psHolder(q.root, q.slot) || D.add.find(h => h.parent === q.root.id && h.psh === q.slot); if (!p) { if (q.slot === 'hand') return null; p = psMakeHolder(q.root, q.slot); D.add.push(p); }
  const L = psList(D, p), a = { c: q.c, dx: q.dx || 0, dy: q.dy || 0, name: q.name || psName(q.ps.k, q.ps.sh), ps: { ...q.ps } }, i = L.findIndex(b => rjObj(b.ps) && b.ps.k === a.ps.k && b.ps.sh === a.ps.sh && (b.ps.side || null) === (a.ps.side || null)); if (i >= 0) { D.from.set(a, D.from.get(L[i])); L[i] = a; } else L.push(a); return a;
}
const psDirty = D => D.ops.size > 0 || D.add.length > 0 || [...D.alts].some(([id, L]) => { const p = ppPart(id), o = (p && p.alts) || []; return L.length !== o.length || L.some((a, i) => D.from.get(a) !== o[i] || a.c !== o[i].c || a.dx !== (o[i].dx || 0) || a.dy !== (o[i].dy || 0) || JSON.stringify(a.ps || null) !== JSON.stringify(o[i].ps || null)); });
// ghi cả bản nháp: hình thêm / sửa / bỏ + nhãn trên dòng thời gian = 1 bước hoàn tác. Trả cảnh báo từng nhân vật
async function psCommit(D, groups) {
  for (const L of D.alts.values()) for (const a of L) { const o = D.from.get(a); if (o && o.c === a.c) a.png = o.png; else await encodeHolder(a); } for (const h of D.add) await encodeHolder(h); const out = [];   // mảnh giữ chỗ cũng phải có PNG, không thì mở lại ZIP bị bỏ
  await ppSnapStep(() => {
    S.pp.parts = [...S.pp.parts, ...D.add.filter(h => (D.alts.get(h.id) || []).length)]; const gone = new Set();
    for (const [id, L] of D.alts) { const p = ppPart(id); if (!p) continue; const o = p.alts || [], to = o.map(a => L.findIndex(b => D.from.get(b) === a) + 1); p.alts = L.map(a => ({ ...a }));
      if (to.some((v, i) => v !== i + 1)) for (const f of S.frames) { const q = f.pp && f.pp[id]; if (!q || (!q.v && !q.pv)) continue; const n = { ...q }; for (const k of ['v', 'pv']) if (n[k]) { const v = to[n[k] - 1]; if (v) n[k] = v; else delete n[k]; } f.pp = { ...f.pp, [id]: n }; f.ver++; }
      if (p.psh && !L.length) gone.add(id); }
    if (gone.size) { S.pp.parts = S.pp.parts.filter(p => !gone.has(p.id)); ppDropIds(gone); }
    for (const [i, m] of D.ops) for (const [id, tag] of Object.entries(m)) { const f = S.frames[i], o = { ...(f.ps || {}) }, n = tag && psClean(tag); if (n && Object.keys(n).length) o[id] = n; else delete o[id]; if (Object.keys(o).length) f.ps = o; else delete f.ps; }
    for (const g of groups) out.push({ groupId: psId(g[0]), warnings: psRefresh(g) });
  });
  ppSyncBar(); lyrSync(); requestRender(); return out;
}
