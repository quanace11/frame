/* ===== 🪄 Tự nhận diện khớp (R2, docs/rig-r2.md mục "Tự nhận diện"): đề xuất liên kết cho 1 góc, KHÔNG ghi gì =====
   rjAuto(root, map, {side}) → { side: {mode, by, sure, text}, items: [đề xuất từng khớp], anchors: [từng điểm neo], bones, mapping, notes }
     item = { id, action: 'keep' (đã đặt tay, giữ) | 'same' | 'add' | 'change' | 'none', binding, method, confidence, candidates: [{partId, binding, method, confidence}], conflict? }
     mapping = map + đề xuất, dùng để áp dụng. Khớp source 'manual' luôn được giữ nguyên.
   Thứ tự tin: đã xác nhận > vai trò p.role > cây cha con > tên mảnh (Việt / Anh, không dấu) > hình học.
   Mảnh → ô (slot: torso, head, arm, fore, hand, leg, shin, foot…) + bên → khớp.
   Bên L/R: nhãn trên mảnh được dịch sang giải phẫu theo góc nhìn (rjSideOf); người dùng chọn cứng được bằng map.side.
   Vai trò và tên mâu thuẫn: đưa cả hai làm ứng viên, hạ độ tin, đánh dấu conflict; không sửa p.role. */
const RJ_METHODS = { manual: 'bạn đã đặt', role: 'vai trò mảnh', tree: 'mảnh cha con', name: 'tên mảnh', geometry: 'hình dạng' };
const RJ_ROLE_SLOT = { head: ['head'], torso: ['torso'], eyes: ['eyes'], mouth: ['mouth'], armL: ['arm', 'L'], armR: ['arm', 'R'], foreL: ['fore', 'L'], foreR: ['fore', 'R'], legL: ['leg', 'L'], legR: ['leg', 'R'], shinL: ['shin', 'L'], shinR: ['shin', 'R'] };
// đồ mặc / phụ kiện có chữ tay, chân, cổ, đầu trong tên: không phải bộ phận
const RJ_NOT_BODY = /\b(ao|quan|vay|toc|rau|kiem|dao|gay|khan|dai|day|non|mu|bao|gang|vong|sleeve|hair|hat|glove|belt|scarf|sword|cape|shirt|cloak|choang|phu kien)\b/;
const RJ_NAME_RULES = [
  ['toe', /\b(ngon chan|mui chan|toes?)\b/], ['foot', /\b(ban chan|co chan|goi? ?giay|giay|foot|feet|ankle|shoes?|boots?)\b/],
  ['hand', /\b(ban tay|co tay|nam dam|nam tay|hand|wrist|fist|palm)\b/],
  ['fore', /\b(cang tay|khuyu( tay)?|fore ?arm|lower ?arm|elbow)\b|\btay\b.*\bduoi\b/],
  ['shin', /\b(ong chan|cang chan|dau goi|bap chan|shin|calf|knee|lower ?leg)\b|\bchan\b.*\bduoi\b/],
  ['leg', /\b(dui|thigh|upper ?leg|chan|leg)\b/], ['arm', /\b(bap tay|canh tay|vai|tay|upper ?arm|shoulder|arm)\b/],
  ['eyes', /\b(eyes?)\b/], ['mouth', /\b(mieng|mouth|lips)\b/], ['head', /\b(dau|head|khuon mat|face)\b/], ['neck', /\b(co|neck)\b/],
  ['pelvis', /\b(hong|xuong chau|pelvis|hips?)\b/], ['chest', /\b(nguc|chest)\b/], ['torso', /\b(than|torso|body|bung|lung)\b/]];
// "Tay_Phai trên", "ForeArmR", "left-hand" → {slot, side: 'L' | 'R' | null, near: ±1 | 0, whole}
function rjNameSlot(name) {
  const raw = String(name || '').replace(/ \(NV\d+\)$/, '').normalize('NFC'), low = raw.toLowerCase();
  let t = ' ' + libNorm(raw.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-.,/()[\]]+/g, ' ')).replace(/\s+/g, ' ').trim() + ' ';
  const side = /\b(trai|left|l)\b/.test(t) ? 'L' : /\b(phai|right|r)\b/.test(t) ? 'R' : null, near = /\b(gan|near)\b/.test(t) ? 1 : /\b(xa|far)\b/.test(t) ? -1 : 0;
  if (/\bmắt\b|(^|\s)mắt(\s|$)/.test(low)) return { slot: 'eyes', side, near };
  if (/(^|\s)mặt(\s|$)/.test(low)) return { slot: 'head', side: null, near: 0 };
  t = t.replace(/\bmat\b/, 'eyes');   // không dấu: "mat" gần như luôn là mắt
  const hit = RJ_NAME_RULES.find(r => r[1].test(t)); if (!hit) return null;
  if (RJ_NOT_BODY.test(t) && !(hit[0] === 'head' && /^ (dau|head)\b/.test(t))) return null;   // "Đầu + tóc" vẫn là đầu
  if (hit[0] === 'neck' && /\bco\b/.test(t) && !/cổ/.test(low) && !/(^|[^\p{L}])co([^\p{L}]|$)/u.test(low)) return null;   // cờ, cỏ… không phải cổ
  // "Tay phải trên" = đoạn trên; "Tay phải" không nói đoạn nào = có thể là cả cánh tay
  return { slot: hit[0], side, near, upper: /\b(tren|upper|bap|dui|thigh|canh)\b/.test(t) };
}
const rjPairX = (a, b) => b.px - a.px;
/* nhãn L/R trên mảnh có đúng bên giải phẫu không: so chỗ đứng (hoặc trước / sau ở góc nghiêng) của cặp tay, cặp chân với hướng nhìn */
function rjSideOf(root, parts, forced) {
  const F = rjFacing(root.vw && root.vw.k), h = vwRestH(root.id), votes = []; let how = '';
  const pick = (slot, s) => parts.find(p => (RJ_ROLE_SLOT[p.role] || []).join() === [slot, s].join()) || parts.find(p => { const n = !RJ_ROLE_SLOT[p.role] && rjNameSlot(p.name); return n && n.slot === slot && n.side === s; });
  for (const slot of ['arm', 'leg', 'fore', 'shin']) {
    const L = pick(slot, 'L'), R = pick(slot, 'R'); if (!L || !R) continue;
    if (Math.abs(F.x) > 0.3) { if (Math.abs(rjPairX(L, R)) > 0.03 * h) { votes.push(Math.sign(rjPairX(L, R) * F.x)); how = 'x'; } } else { votes.push(Math.sign((R.z - L.z) * F.near)); how = how || 'z'; }
  }
  const sum = votes.reduce((a, b) => a + b, 0), auto = sum < 0 ? 'swap' : 'same', sure = votes.length > 0 && Math.abs(sum) === votes.length && how === 'x' && vwAngleOf(root.vw && root.vw.k) != null;
  const mode = forced || auto, where = F.x < 0 ? 'trái' : 'phải';
  const any = parts.some(p => (RJ_ROLE_SLOT[p.role] || [])[1]) || parts.some(p => (rjNameSlot(p.name) || {}).side);
  const text = !any ? 'Mảnh chưa ghi bên trái / phải.' : forced ? `Bạn đã chọn: nhãn trái / phải trên mảnh ${mode === 'swap' ? 'ngược' : 'đúng'} bên của nhân vật.`
    : !votes.length ? 'Không so được bên trái / phải: hãy xác nhận từng khớp.'
      : how === 'z' ? `Góc nghiêng: app coi tay ${F.near > 0 ? 'phải' : 'trái'} là tay gần người xem (mảnh nằm trước). Hãy kiểm tra lại.`
        : `Ở góc này tay phải của nhân vật nằm bên ${where} màn hình. Nhãn trên mảnh ${auto === 'swap' ? 'đang ngược, nên app đổi bên khi liên kết (không sửa tên hay vai trò mảnh)' : 'đã đúng bên'}.`;
  return { mode, by: forced ? 'manual' : votes.length ? 'auto' : 'default', sure: !!forced || sure, any, text };
}
function rjAuto(root, m, opt = {}) {
  const map = m ? rjCopy(m) : rjOf(root), parts = lyrParts(root.id).slice().sort((a, b) => a.z - b.z), F = rjFacing(root.vw && root.vw.k), notes = [];
  const side = rjSideOf(root, parts, opt.side || map.side), flip = s => (s && side.mode === 'swap' ? (s === 'L' ? 'R' : 'L') : s), ids = new Set(parts.map(p => p.id)), h = vwRestH(root.id);
  // gần / xa người xem: chỉ rõ bên khi quay nghiêng
  const nearSide = n => (n && Math.abs(F.near) > 0.3 ? ((n > 0) === (F.near > 0) ? 'R' : 'L') : null);
  const cands = new Map(), key = (slot, s) => slot + (s || ''), put = (slot, s, p, method, confidence, x) => { const k = key(slot, s); if (!cands.has(k)) cands.set(k, []); const L = cands.get(k), was = L.find(c => c.p === p); if (!was) L.push({ p, method, confidence, ...x }); else if (was.confidence < confidence) Object.assign(was, { method, confidence }); };
  const PAIRED = { arm: 1, fore: 1, hand: 1, leg: 1, shin: 1, foot: 1, toe: 1 }, slotOf = new Map(), cap = side.sure || !side.any ? 1 : 0.6;
  const bodySlot = s => (s === 'chest' || s === 'pelvis' ? 'torso' : s);
  // 1. vai trò + tên
  for (const p of parts) {
    const r = RJ_ROLE_SLOT[p.role], n = rjNameSlot(p.name), rs = r && { slot: r[0], side: flip(r[1]) };
    let ns = n && { slot: n.slot, side: PAIRED[n.slot] ? (nearSide(n.near) || flip(n.side)) : null };
    if (ns && PAIRED[ns.slot] && !ns.side && !(rs && rs.slot === ns.slot)) ns = rs ? null : ns;   // "Tay" không rõ bên: không cãi vai trò
    if (rs) {
      const part = ns && bodySlot(ns.slot) !== bodySlot(rs.slot), wrong = ns && !part && ns.side && rs.side && ns.side !== rs.side && !(n.near && !side.sure);
      if (part || wrong) {
        const conflict = `Vai trò là “${PP_ROLES[p.role]}” nhưng tên là “${p.name}”`; notes.push({ code: 'ROLE_NAME_CONFLICT', partId: p.id, text: `${conflict}: chọn đúng khớp rồi xác nhận` });
        put(rs.slot, rs.side, p, 'role', 0.5, { conflict }); put(ns.slot, ns.side || rs.side, p, 'name', 0.45, { conflict }); slotOf.set(p.id, { ...rs, conflict }); continue;
      }
      const s = ns && ns.slot !== rs.slot ? ns.slot : rs.slot;   // vai trò Thân, tên "Ngực" / "Hông": tin tên cho phần nào của thân
      put(rs.slot, rs.side, p, 'role', Math.min(ns ? 0.97 : 0.9, rs.side ? cap : 1)); if (s !== rs.slot) put(s, null, p, 'name', 0.8); slotOf.set(p.id, { ...rs, upper: n && n.upper });
    } else if (ns) {
      if (PAIRED[ns.slot] && !ns.side) { slotOf.set(p.id, { slot: ns.slot, side: null, need: 1 }); continue; }
      put(ns.slot, ns.side, p, 'name', Math.min(0.78, ns.side ? cap : 1)); slotOf.set(p.id, { ...ns, upper: n.upper });
    }
  }
  // 2. cây cha con: mảnh có tên bộ phận mà thiếu bên thì lấy bên của mảnh cha; mảnh treo ở đầu cẳng tay / ống chân = bàn tay / bàn chân
  const kid = (p, slot) => parts.find(q => q.parent === p.id && (slotOf.get(q.id) || {}).slot === slot), BELOW = { arm: 'fore', fore: 'hand', leg: 'shin', shin: 'foot', foot: 'toe' };
  for (let n = 0; n < 3; n++) for (const p of parts) {
    const par = p.parent && ids.has(p.parent) && ppPart(p.parent), ps = par && slotOf.get(par.id), s = slotOf.get(p.id); if (!ps || !ps.side) continue;
    if (s && s.need) { put(s.slot, ps.side, p, 'tree', Math.min(0.74, cap)); slotOf.set(p.id, { slot: s.slot, side: ps.side }); } else if (!s && BELOW[ps.slot] && !kid(par, BELOW[ps.slot]) && !RJ_NOT_BODY.test(libNorm(p.name))) {
      const t = rjTip(par), len = Math.hypot(t.x - par.px, t.y - par.py); if (len < 4 || Math.hypot(p.px - t.x, p.py - t.y) > 0.25 * len) continue;
      put(BELOW[ps.slot], ps.side, p, 'tree', 0.55); slotOf.set(p.id, { slot: BELOW[ps.slot], side: ps.side });
    }
  }
  const best = (slot, s) => { const L = cands.get(key(slot, s)); return L && L.sort((a, b) => b.confidence - a.confidence)[0]; };
  // 3. hình học, chỉ khi không ai nói gì: mảnh gốc = thân; mảnh con cao nhất trên thân = đầu; 2 chuỗi trên = tay, 2 chuỗi dưới = chân
  if (!best('torso') && parts.length > 1 && !slotOf.get(root.id)) { put('torso', null, root, 'geometry', 0.5); slotOf.set(root.id, { slot: 'torso', side: null }); }
  const T = (best('torso') || best('chest') || best('pelvis') || {}).p, box = T && rkBox(T);
  if (T && box) {
    const free = parts.filter(p => p.parent === T.id && !slotOf.get(p.id) && p.c && !RJ_NOT_BODY.test(libNorm(p.name))), yOf = p => (p.py - box.y0) / Math.max(1, box.h);
    if (!best('head')) { const H = free.filter(p => yOf(p) < 0.2 && rjTip(p).y < p.py && Math.abs(p.px - box.cx) < 0.3 * box.w).sort((a, b) => rkBox(b) && rkBox(a) ? rkBox(b).w * rkBox(b).h - rkBox(a).w * rkBox(a).h : 0)[0]; if (H) { put('head', null, H, 'geometry', 0.5); slotOf.set(H.id, { slot: 'head', side: null }); } }
    if (Math.abs(F.x) > 0.3) for (const [slot, low, test] of [['arm', 'fore', p => yOf(p) < 0.4], ['leg', 'shin', p => yOf(p) > 0.6]]) {
      if (best(slot, 'L') || best(slot, 'R')) continue;
      const two = free.filter(p => !slotOf.get(p.id) && test(p) && rjTip(p).y > p.py).sort((a, b) => a.px - b.px); if (two.length !== 2 || two[1].px - two[0].px < 0.03 * h) continue;
      two.forEach((p, i) => { const s = (i === 1) === (F.x > 0) ? 'R' : 'L'; put(slot, s, p, 'geometry', 0.45); slotOf.set(p.id, { slot, side: s }); const q = parts.filter(x => x.parent === p.id && !slotOf.get(x.id)); if (q.length === 1) { put(low, s, q[0], 'geometry', 0.4); slotOf.set(q[0].id, { slot: low, side: s }); } });
    }
  }
  // 4. ô → khớp. at = cách lấy điểm trên mảnh
  const prop = new Map(), bones = {}, bind = (p, type, x, y) => (type === 'pivot' || type === 'tip' ? { partId: p.id, type } : { partId: p.id, type, x: rjR(x), y: rjR(y) });
  const offer = (id, list) => { const L = list.filter(c => c && c.binding).sort((a, b) => b.confidence - a.confidence); if (L.length) prop.set(id, L); };
  const from = (slot, s, type, k = 1) => (cands.get(key(slot, s)) || []).map(c => ({ binding: bind(c.p, type), partId: c.p.id, method: c.method, confidence: c.confidence * k, conflict: c.conflict }));
  const virt = (p, a, b, t, c) => ({ binding: bind(p, 'virtual', a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t), partId: p.id, method: 'geometry', confidence: c });
  offer('root', [{ binding: bind(root, 'pivot'), partId: root.id, method: 'tree', confidence: 0.95 }]);
  offer('head', from('head', null, 'pivot')); offer('neck', from('neck', null, 'pivot'));
  for (const s of ['L', 'R']) {
    const arm = best('arm', s), fore = best('fore', s), leg = best('leg', s), shin = best('shin', s), foot = best('foot', s), up = c => c && (slotOf.get(c.p.id) || {}).upper;
    offer('shoulder' + s, from('arm', s, 'pivot')); offer('hip' + s, from('leg', s, 'pivot'));
    // tay / chân chỉ có 1 đoạn: khớp giữa là khớp ảo, cần xác nhận
    const mid = (c, low, id) => (low.length ? low : c ? (up(c) ? [{ binding: bind(c.p, 'tip'), partId: c.p.id, method: 'tree', confidence: 0.6 }] : [{ ...virt(c.p, { x: c.p.px, y: c.p.py }, rjTip(c.p), 0.5, 0.4), id }]) : []);
    const end = (hand, low, c) => (hand.length ? hand : low.length ? low : c && !up(c) ? [{ binding: bind(c.p, 'tip'), partId: c.p.id, method: 'tree', confidence: 0.6 }] : []);
    offer('elbow' + s, mid(arm, from('fore', s, 'pivot'))); offer('wrist' + s, end(from('hand', s, 'pivot'), from('fore', s, 'tip', 0.95), arm)); offer('hand' + s, from('hand', s, 'tip', 0.95));
    offer('knee' + s, mid(leg, from('shin', s, 'pivot'))); offer('ankle' + s, end(from('foot', s, 'pivot'), from('shin', s, 'tip', 0.95), leg));
    offer('foot' + s, from('toe', s, 'pivot').length ? from('toe', s, 'pivot') : from('foot', s, 'tip', 0.95)); offer('toe' + s, from('toe', s, 'tip', 0.95));
    for (const [b, c] of [['upperArm', arm], ['foreArm', fore], ['palm', best('hand', s)], ['thigh', leg], ['shin', shin], ['sole', foot]]) if (c) bones[b + s] = { partId: c.p.id };
  }
  // thân: 1 mảnh chứa ngực, cột sống, hông
  const conf = c => (c && c[0] ? c[0].confidence : 0), P0 = id => { const L = prop.get(id), l = L && rjLocal(L[0].binding); return l && { x: l.x, y: l.y }; }, midOf = (a, b) => (a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a || b);
  if (T) {
    const hips = midOf(P0('hipL'), P0('hipR')), sh = midOf(P0('shoulderL'), P0('shoulderR')), bx = box || { cx: T.px, y0: T.py, h: 0 }, PT = (best('pelvis') || { p: T }).p, CT = (best('chest') || { p: T }).p;
    const pel = hips || { x: bx.cx, y: bx.y0 + bx.h * 0.9 }, che = sh ? { x: sh.x, y: sh.y } : { x: bx.cx, y: bx.y0 + bx.h * 0.25 }, tc = Math.min(0.8, conf(cands.get('torso')) || 0.8);
    offer('pelvis', [{ ...virt(PT, pel, pel, 0, hips ? tc : 0.5) }]); offer('chest', [{ ...virt(CT, che, che, 0, sh ? tc : 0.5) }]); offer('spine', [{ ...virt(T, pel, che, 0.5, hips && sh ? tc - 0.05 : 0.45) }]);
    bones.lowerSpine = { partId: PT.id }; bones.upperSpine = { partId: CT.id };
  }
  if (best('neck')) bones.neckBone = { partId: best('neck').p.id };
  // 5. điểm neo suy ra từ khớp và hình
  const anc = new Map(), mk = (id, c) => { if (c) anc.set(id, [c]); }, copy = (id, k) => { const L = prop.get(id); return L && { ...L[0], binding: { ...L[0].binding, ...(L[0].binding.type === 'virtual' ? { type: 'point' } : {}) }, confidence: L[0].confidence * k }; };
  const centre = (p, c) => { const b = p && rkBox(p); return b && { binding: bind(p, 'point', b.cx, b.cy), partId: p.id, method: c.method, confidence: c.confidence }; };
  mk('rootOrigin', copy('root', 1)); mk('pelvisCenter', copy('pelvis', 1)); mk('chestCenter', copy('chest', 1));
  for (const [id, slot] of [['headCenter', 'head'], ['eyeCenter', 'eyes'], ['mouthCenter', 'mouth']]) { const c = best(slot); if (c) mk(id, centre(c.p, c)); }
  for (const s of ['L', 'R']) {
    // bàn chân: điểm thấp nhất của mảnh cuối chân; bàn tay: giữa hình bàn tay, không có thì đầu cẳng tay
    const low = best('foot', s) || best('shin', s) || best('leg', s), b = low && rkBox(low.p), hand = best('hand', s), end = copy('wrist' + s, 0.9);
    if (b) { const base = rkPts(low.p).filter(q => q.y >= b.y1 - 3), x = base.reduce((a, q) => a + q.x, 0) / Math.max(1, base.length); mk('ground' + s, { binding: bind(low.p, 'point', x, b.y1), partId: low.p.id, method: low.method, confidence: low.confidence }); }
    const c = hand ? centre(hand.p, hand) : end; mk('grip' + s, c); mk('palm' + s, c); mk('fist' + s, hand ? copy('hand' + s, 1) : end);
  }
  // 6. so với mapping đang có
  const out = { ...map, k: (root.vw && root.vw.k) || map.k, joints: { ...map.joints }, bones: { ...map.bones }, anchors: { ...map.anchors } }; if (opt.side) out.side = opt.side;
  const same = (a, b) => a && b && a.partId === b.partId && a.type === b.type && (a.x === undefined || (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01));
  const decide = (id, L, box2) => {
    const old = rjHas(box2, id) ? box2[id] : null, top = L && L[0], list = (L || []).map(c => ({ partId: c.partId, binding: { ...c.binding }, method: c.method, confidence: rjR(c.confidence) }));
    if (old && old.source === 'manual') return { id, action: 'keep', binding: { ...old }, method: 'manual', confidence: 1, candidates: list };
    if (!top) return { id, action: old ? 'same' : 'none', binding: old ? { ...old } : null, method: old ? old.method || null : null, confidence: old ? old.confidence || 0 : 0, candidates: [] };
    const tie = L.length > 1 && L[1].partId !== top.partId && top.confidence - L[1].confidence < 0.15, c = rjR(tie ? Math.min(top.confidence, 0.6) : top.confidence);
    const b = { ...top.binding, source: 'auto', method: top.method, confidence: c }; if (top.conflict) b.conflict = top.conflict;
    box2[id] = b; return { id, action: !old ? 'add' : same(old, b) ? 'same' : 'change', binding: { ...b }, method: top.method, confidence: c, candidates: list, ...(top.conflict ? { conflict: top.conflict } : {}), ...(tie ? { ambiguous: true } : {}) };
  };
  const items = RJ_JOINTS.map(j => decide(j.id, prop.get(j.id), out.joints)), anchors = RJ_ANCHORS.map(a => decide(a.id, anc.get(a.id), out.anchors));
  for (const [id, b] of Object.entries(bones)) if (!(rjHas(out.bones, id) && out.bones[id].source === 'manual')) out.bones[id] = { ...b, source: 'auto' };
  if (side.any && side.mode === 'swap') notes.unshift({ code: 'SIDE_LABEL_SWAPPED', text: side.text }); else if (!side.sure && side.any) notes.unshift({ code: 'SIDE_UNSURE', text: side.text });
  return { side, items, anchors, bones, mapping: out, notes };
}
