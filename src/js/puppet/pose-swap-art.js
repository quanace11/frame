/* ===== 🎭 Hình thay: bàn tay vẽ bằng code, pose tạm từ xương, khung mẫu để vẽ và danh sách còn thiếu (R6, docs/hinh-thay-the.md) =====
   - psHandArt: 6 kiểu bàn tay, màu da / nét / cổ tay áo lấy từ chính bàn tay của nhân vật ở góc đó, cổ tay trùng khớp cũ;
   - psBake: dựng dáng 3D (PS_LIB) bằng bộ xương của ĐÚNG góc đó rồi chụp thành 1 hình có sẵn điểm neo: pose TẠM, chờ hình vẽ thật;
   - psTemplate: khung mẫu PNG (bóng dáng mờ, điểm neo, đường đất) cùng cỡ với hình cần vẽ; vẽ đè rồi nạp lại đúng tên file thì app tự gán. */
// dáng 3D của từng pose, viết cho bên PHẢI là bên ra đòn / chân trước
const PS_LIB = {
  tuck: { at: 'pelvis', p: { lean: 16, turn: -10, headNod: -6, armFwdL: 74, armOutL: 24, elbowL: 82, armFwdR: 22, armOutR: 40, elbowR: 96, legFwdR: 104, kneeR: 122, footR: 24, legFwdL: 44, kneeL: 104, footL: 34 }, hint: 'Đang bay ở điểm cao nhất: gối bên này co sát ngực, gối bên kia thấp hơn, 2 bàn chân rời đất, mặt nhìn đối thủ.' },
  airhit: { at: 'pelvis', hit: 'foot', p: { hipLean: -30, lean: 14, turn: 12, armFwdL: 66, armOutL: 18, elbowL: 96, armFwdR: -42, armOutR: 38, elbowR: 42, legFwdR: 86, kneeR: 6, footR: -20, legFwdL: 72, kneeL: 132, footL: 36 }, hint: 'Đá thẳng trên không: 1 chân duỗi hết về phía đối thủ, chân kia co gập dưới hông, thân ngả ra sau giữ thăng bằng.' },
  arch: { at: 'pelvis', p: { hipLean: -14, lean: -22, headNod: -24, armFwdL: 58, armOutL: 34, elbowL: 24, armFwdR: 74, armOutR: 42, elbowR: 18, legFwdR: 38, kneeR: 42, footR: 26, legFwdL: 14, kneeL: 62, footL: 34 }, hint: 'Vừa trúng đòn: ngực bị đẩy ra sau, đầu ngửa, tay chân trễ lại phía trước vì quán tính.' },
  lowland: { at: 'foot', p: { hipLean: 26, lean: 26, headNod: -26, armFwdL: 46, armOutL: 52, elbowL: 30, armFwdR: 10, armOutR: 58, elbowR: 34, legFwdR: 96, legOutR: 14, kneeR: 122, legFwdL: 50, legOutL: 22, kneeL: 112, footL: 26 }, hint: 'Vừa chạm đất: hông hạ sâu, 2 gối gập hấp thụ lực, cả bàn chân trước dán đất, tay dang giữ thăng bằng.' },
  twin: { at: 'foot', hit: 'hand', p: { lean: 16, armFwdL: 90, armOutL: 0, elbowL: 10, handL: -62, armFwdR: 90, armOutR: 0, elbowR: 10, handR: -62, legFwdL: 48, kneeL: 58, legFwdR: -26, kneeR: 12, footR: 16 }, hint: 'Đẩy 2 lòng bàn tay cùng lúc: tay duỗi ngang ngực, chân trước gập gối, chân sau duỗi đạp đất.' },
};
const PS_HAND_HINT = { fist: 'nắm chặt, ngón cái gập ngoài', open: 'xòe, 5 ngón thấy rõ', palm: 'các ngón khép, lòng bàn tay đẩy tới', point: '1 ngón trỏ duỗi, các ngón khác nắm', sword: 'ngón trỏ + giữa khép duỗi, 2 ngón kia gập dưới ngón cái', seal: 'ngón cái chạm ngón trỏ thành vòng, 3 ngón duỗi', claw: '5 ngón xòe rộng, đốt cuối gập lại như móng vuốt' };
const PS_NARROW = 0.3;   // dáng đứng đất: 2 bàn chân gần như trên 1 đường (lệch theo chiều sâu thì hình phẳng không khớp sàn)
const PS_SIDED = { tuck: 1, airhit: 1, lowland: 1, twin: 1 };   // pose có bên: trái và phải là 2 hình khác nhau

/* --- bàn tay --- */
// màu của bàn tay đang có: da = vùng sáng nhiều nhất, nét = tối, cổ tay áo = màu quanh khớp cổ tay
function psHandCols(p) {
  const c = p.c, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, L = [], cuff = [], wx = p.px - p.ox, wy = p.py - p.oy, r = Math.max(2, c.width * 0.1), lum = q => q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 220) { const q = [d[i], d[i + 1], d[i + 2]]; L.push(q); if (Math.hypot(i / 4 % c.width - wx, Math.floor(i / 4 / c.width) - (wy - r)) < r) cuff.push(q); }
  const mid = (list, u) => { const s = list.slice().sort((a, b) => lum(a) - lum(b)); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * u))] : null; }, css = q => `rgb(${q.join()})`, bright = L.filter(q => lum(q) > 110), skin = mid(bright, 0.85) || [250, 226, 206], ink = mid(L, 0.02) || [30, 28, 32], cu = mid(cuff, 0.4);
  return { skin: css(skin), shade: css(skin.map(v => Math.round(v * 0.82))), ink: css(lum(ink) > 90 ? [34, 30, 34] : ink), cuff: cu && lum(cu) < 110 ? css(cu) : null };
}
// vẽ trong hệ: cổ tay (0, 0), ngón tay hướng +y, dài 1 = từ cổ tay tới đầu bàn tay; ngón cái ở −x
function psHandArt(x, kind, col) {
  const lw = 0.04, cap = (x1, y1, x2, y2, r) => [x1, y1, x2, y2, r], line = (r, w, c, s) => { x.beginPath(); x.moveTo(s[0], s[1]); x.lineTo(s[2], s[3] + 1e-4); x.lineCap = 'round'; x.lineWidth = r; x.strokeStyle = c; x.stroke(); };
  const group = (list, det = []) => { for (const s of list) line(s[4] * 2 + lw * 2, 0, col.ink, s); for (const s of list) line(s[4] * 2, 0, col.skin, s); x.lineCap = 'round'; x.lineWidth = lw * 0.8; x.strokeStyle = col.ink; for (const s of det) { x.beginPath(); x.moveTo(s[0], s[1]); if (s.length > 4) x.quadraticCurveTo(s[2], s[3], s[4], s[5]); else x.lineTo(s[2], s[3]); x.stroke(); } };
  const wrist = cap(0, 0, 0, 0.16, 0.2), base = [wrist, cap(-0.12, 0.34, -0.12, 0.5, 0.2), cap(0.12, 0.34, 0.12, 0.5, 0.2)];
  if (kind === 'fist') { group([...base, cap(-0.24, 0.56, -0.24, 0.8, 0.11), cap(-0.07, 0.58, -0.07, 0.87, 0.115), cap(0.1, 0.57, 0.1, 0.85, 0.11), cap(0.25, 0.54, 0.25, 0.77, 0.1)], [[-0.155, 0.66, -0.155, 0.86], [0.015, 0.68, 0.015, 0.9], [0.18, 0.66, 0.18, 0.84]]); group([cap(-0.3, 0.36, 0.04, 0.62, 0.095)]); }
  else if (kind === 'open') { group([cap(-0.22, 0.32, -0.46, 0.56, 0.085)]); group([...base, cap(-0.22, 0.56, -0.3, 0.92, 0.075), cap(-0.07, 0.58, -0.09, 1, 0.078), cap(0.09, 0.58, 0.12, 0.96, 0.075), cap(0.23, 0.52, 0.32, 0.8, 0.066)], [[-0.13, 0.36, 0, 0.44, 0.02, 0.56]]); }
  else if (kind === 'palm') { group([wrist, cap(-0.04, 0.34, -0.02, 0.5, 0.2), cap(0.04, 0.6, 0.05, 0.9, 0.085), cap(-0.09, 0.6, -0.08, 0.93, 0.085)], [[-0.02, 0.62, -0.015, 0.92], [0.13, 0.3, 0.08, 0.42, 0.12, 0.54]]); group([cap(-0.14, 0.34, -0.3, 0.64, 0.08)]); }
  else if (kind === 'point') { group([...base, cap(-0.2, 0.56, -0.17, 1.18, 0.082), cap(-0.03, 0.56, -0.03, 0.74, 0.115), cap(0.12, 0.55, 0.12, 0.72, 0.11), cap(0.26, 0.5, 0.26, 0.64, 0.1)], [[-0.115, 0.56, -0.115, 0.78], [0.045, 0.62, 0.045, 0.8], [0.19, 0.6, 0.19, 0.74]]); group([cap(-0.3, 0.36, 0.0, 0.58, 0.09)]); }
  else if (kind === 'sword') { group([...base, cap(-0.19, 0.56, -0.12, 1.14, 0.08), cap(-0.03, 0.57, 0, 1.2, 0.082), cap(0.13, 0.54, 0.13, 0.68, 0.11), cap(0.26, 0.5, 0.26, 0.62, 0.1)], [[-0.108, 0.6, -0.056, 1.14], [0.055, 0.6, 0.06, 0.76], [0.2, 0.58, 0.2, 0.7]]); group([cap(-0.3, 0.36, 0.16, 0.6, 0.088)]); }
  else if (kind === 'claw') {   // đốt trên xòe ra, đốt cuối gập vào lòng bàn tay
    group([cap(-0.2, 0.32, -0.5, 0.5, 0.088), cap(-0.5, 0.5, -0.45, 0.74, 0.066)]);
    group([...base, cap(-0.21, 0.54, -0.36, 0.84, 0.084), cap(-0.36, 0.84, -0.24, 1, 0.06), cap(-0.07, 0.56, -0.12, 0.94, 0.086), cap(-0.12, 0.94, 0, 1.08, 0.06), cap(0.1, 0.56, 0.16, 0.92, 0.082), cap(0.16, 0.92, 0.24, 1.05, 0.058), cap(0.24, 0.5, 0.4, 0.74, 0.072), cap(0.4, 0.74, 0.44, 0.9, 0.052)], [[-0.42, 0.8, -0.35, 0.78, -0.3, 0.83], [-0.19, 0.9, -0.12, 0.87, -0.05, 0.91], [0.1, 0.89, 0.16, 0.86, 0.22, 0.88], [-0.13, 0.36, 0, 0.44, 0.02, 0.54]]);
  }
  else { group([...base, cap(-0.02, 0.58, 0, 1.04, 0.076), cap(0.12, 0.56, 0.17, 0.98, 0.074), cap(0.25, 0.5, 0.33, 0.82, 0.066)], [[0.06, 0.62, 0.085, 0.94], [0.2, 0.58, 0.25, 0.86]]); for (const [w, c] of [[0.125 + lw * 2, col.ink], [0.125, col.skin]]) { x.beginPath(); x.ellipse(-0.25, 0.68, 0.15, 0.17, 0.4, 0, 7); x.lineWidth = w; x.strokeStyle = c; x.stroke(); } }
  if (col.cuff) { x.fillStyle = col.cuff; x.strokeStyle = col.ink; x.lineWidth = lw; x.beginPath(); x.roundRect(-0.26, -0.24, 0.52, 0.3, 0.07); x.fill(); x.stroke(); }
}
// điểm chạm theo kiểu tay (cùng hệ)
const PS_HAND_HIT = { fist: [0, 0.99], open: [-0.02, 0.98], palm: [0, 0.5], point: [-0.17, 1.26], sword: [-0.03, 1.28], seal: [0, 1.1], claw: [0, 1.02] };
// hình bàn tay cho bên s của HÌNH VẼ ở góc root. null = tay vẽ liền, không thay riêng được
function psHandMake(root, s, kind) {
  const map = r3Map(root).map, p = psHandPart(root, s, map), h = p && rjLocal(map.joints['hand' + s]); if (!h) return null;
  const len = Math.max(12, Math.hypot(h.x - p.px, h.y - p.py)), turn = Math.atan2(h.y - p.py, h.x - p.px) - Math.PI / 2, M = ppMats({}), w = rjAt(map.joints['wrist' + s], M), o = map.joints.pelvis && rjAt(map.joints.pelvis, M), a = root.vw && vwAngleOf(root.vw.k);
  // ngón cái: nhìn trước / sau thì hướng vào người, nhìn nghiêng thì hướng về phía mặt
  const thumb = a !== null && a !== undefined && Math.abs(Math.sin(a * DEG)) > 0.3 ? Math.sign(Math.sin(a * DEG)) : w && o ? Math.sign(o.x - w.x) || 1 : 1, R = Math.ceil(len * 1.5), c = makeCanvas(R * 2, R * 2), x = c.getContext('2d'); x.translate(R, R); x.rotate(turn); x.scale(thumb > 0 ? -len : len, len); psHandArt(x, kind, psHandCols(p));
  const box = kitOpaqueBox(c), pad = 2, cut = makeCanvas(box.w + pad * 2, box.h + pad * 2); cut.getContext('2d').drawImage(c, pad - box.x, pad - box.y); const ax = R - box.x + pad, ay = R - box.y + pad, [u, v] = PS_HAND_HIT[kind], cs = Math.cos(turn), sn = Math.sin(turn), U = u * len * (thumb > 0 ? -1 : 1), V = v * len;
  return { root, slot: 'hand', c: cut, dx: Math.round(p.px - p.ox - ax), dy: Math.round(p.py - p.oy - ay), ps: { k: 'hand', sh: kind, side: s, at: 'wrist', ax, ay, hx: psR(ax + U * cs - V * sn), hy: psR(ay + U * sn + V * cs), mir: 1 } };
}
const psR = v => Math.round(v * 10) / 10;

/* --- pose tạm --- */
// chỗ chạm đất của bàn chân ở dáng có ma trận M (cùng điểm với khoá chân 🦶 nên đổi hình không làm trượt chân): bên want, không nói bên nào thì chân thấp nhất
function psFoot(map, M, want) { const L = ['L', 'R'].filter(s => !want || s === want).map(s => { const b = fgTouchPt(map, M, 'foot' + s); return b && { x: b.x, y: b.y, s }; }).filter(Boolean).sort((a, b) => b.y - a.y); return L[0] || null; }
// chụp góc T đang tạo dáng trong frame nháp g: {c, x0, y0} (px hình gốc, cỡ 1), nét đủ cỡ
function psShot(g, T, pad = 6) {
  const b = (() => { const P = vwPose(g), M = ppMats(P); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of lyrParts(T.id)) { const q = P[p.id] || {}; if (!p.c || q.h || q.ph) continue; const im = ppImg(p, q); for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const w = mApply(M[p.id], im.x + u * im.c.width, im.y + v * im.c.height); x0 = Math.min(x0, w.x); y0 = Math.min(y0, w.y); x1 = Math.max(x1, w.x); y1 = Math.max(y1, w.y); } } return { x0: Math.floor(x0) - pad, y0: Math.floor(y0) - pad, x1: Math.ceil(x1) + pad, y1: Math.ceil(y1) + pad }; })();
  const c = makeCanvas(Math.max(1, b.x1 - b.x0), Math.max(1, b.y1 - b.y0)), x = c.getContext('2d'), was = ppOnlyRoot; x.translate(-b.x0, -b.y0); try { ppOnlyRoot = T.id; drawPuppet(x, g.pp, null); } finally { ppOnlyRoot = was; }
  return { c, x0: b.x0, y0: b.y0 };
}
// dáng trong thư viện hình thay (viết cho bên R) → kênh thân + tay, và chỗ 2 mũi bàn chân so với hông
function psLib(L, sh, s) {
  const p = r3Clean(s === 'L' ? r3Mirror(PS_LIB[sh].p) : PS_LIB[sh].p), J = r3Fk(L, p).J, g = k => p[k] || 0, ch = { hy: 0, hl: g('hipLean'), turn: g('turn'), lean: g('lean'), side: g('side'), nod: g('headNod') }, feet = {};
  for (const q of ['L', 'R']) { Object.assign(ch, { ['f' + q]: g('armFwd' + q), ['o' + q]: g('armOut' + q), ['e' + q]: g('elbow' + q), ['h' + q]: g('hand' + q) }); const v = J['foot' + q]; feet[q] = { r: v.r, u: v.u - L.sole, f: v.f, p: g('foot' + q) }; }
  return { ch, feet };
}
// hình của pose sh ở góc root, bên s = bên ra đòn / chân trước (của hình vẽ). Trả mục cho psAdd kèm xương để vẽ khung mẫu
function psBake(root, sh, s) {
  const Q = PS_LIB[sh], group = vwGroup(root.id), L = r3Skel(group).len, yaw = (root.vw && vwAngleOf(root.vw.k)) || 0, h = vwRestH(root.id), p = s === 'L' ? r3Mirror(Q.p) : { ...Q.p }, g = { kind: 'draft', id: 'ps', pp: {}, lip: null };
  const key = { yaw, x: W / 2, y: H / 2, h: 0, s: h, p: r3Clean(p) }; if (Q.at === 'foot' && root.vw) {   // dáng đứng đất: 2 bàn chân nằm trên sàn đúng cách bộ xương khoá chân, nên đổi hình không nhảy chỗ
    const b = psLib(fgLen(group), sh, s || 'R'), a = { L: fgLen(group), s: h, X: 0, Z: 0, yaw }, feet = {}, hp = Math.max(-b.feet.L.u, -b.feet.R.u); for (const z of ['L', 'R']) { const v = f3Out(a, r3V(b.feet[z].r * PS_NARROW, 0, b.feet[z].f), 0); feet[z] = { X: v.X, Z: v.Z, H: 0, yaw, pitch: Math.max(0, b.feet[z].p), m: 'lock' }; }
    g.lip = { stg: { hy: key.y - 0.3 * W, ry: key.y, on: { [root.id]: 1 } } }; key.g = { ...feet, hp }; key.p = fgLegs(a, key.p, hp, feet); r3Pose(g, root, false, key, L); fgPlant(g, group, root, key); g.lip = null;
  } else r3Pose(g, root, false, key, L); const tag = { a: sh === 'airhit' ? 'airkick' : sh === 'twin' ? 'twin' : sh === 'lowland' ? 'guard' : 'hit', k: { tuck: 'fist', airhit: 'strike', arch: 'knock', lowland: 'x', twin: 'strike' }[sh], s: s || 'R', pose: '-' }; g.ps = { [psId(root)]: tag }; psApply(g, psId(root), root, null);
  const { map } = r3Map(root), M = ppMats(g.pp), at = j => (rjHas(map.joints, j) ? rjAt(map.joints[j], M) : null), foot = psFoot(map, M), A = (Q.at === 'foot' ? foot : at('pelvis')) || at('pelvis') || mApply(M[root.id], root.px, root.py), hit = Q.hit && (Q.hit === 'hand' ? psHitAt(map.joints['hand' + (s || 'R')], M, g.pp) : null) || (Q.hit && (Q.hit === 'foot' ? fgTouchPt(map, M, 'foot' + (s || 'R')) : at(Q.hit + (s || 'R'))));
  const im = psShot(g, root), ps = { k: 'pose', sh, side: PS_SIDED[sh] ? s || 'R' : null, at: Q.at, ax: psR(A.x - im.x0), ay: psR(A.y - im.y0), ...(Q.at === 'foot' && foot ? { fs: foot.s } : {}), mir: 1, tmp: 1, ...(hit ? { hx: psR(hit.x - im.x0), hy: psR(hit.y - im.y0) } : {}) };
  return { root, slot: 'pose', c: im.c, ps, ground: foot ? foot.y - im.y0 : null };
}
// chụp đúng dáng đang hiện ở frame f thành 1 hình thay (người dùng tự kéo dáng trước)
function psGrab(f, T, sh, at = 'pelvis') { const g = vwDraft(f), q = g.pp[T.id] || {}, k = ppSv(q.sx); g.pp[T.id] = { ...q, sx: ppSv(q.sx) / k, sy: ppSv(q.sy) / k, fl: undefined, r: q.fl ? -(q.r || 0) : q.r }; const { map } = r3Map(T), M = ppMats(g.pp), low = psFoot(map, M), A = (at === 'foot' ? low : rjAt(map.joints.pelvis || {}, M)) || mApply(M[T.id], T.px, T.py), im = psShot(g, T); return { root: T, slot: 'pose', c: im.c, ps: { k: 'pose', sh, side: null, at, ax: psR(A.x - im.x0), ay: psR(A.y - im.y0), ...(at === 'foot' && low ? { fs: low.s } : {}), mir: 1, tmp: 1 } }; }

/* --- còn thiếu hình nào ---
   all = cả bộ ưu tiên ở mọi góc đang có; không thì chỉ các dáng mà dòng thời gian đang cần, kèm số frame */
function psMissing(group, all) {
  const out = new Map(), put = (root, k, sh, side, i, why) => { const id = [root.id, k, sh, side || ''].join('|'); if (!out.has(id)) { const at = k === 'hand' ? 'wrist' : (PS_LIB[sh] || {}).at || 'pelvis'; out.set(id, { rootId: root.id, view: root.vw ? root.vw.k : null, k, sh, side: side || null, at, name: psName(k, sh), hint: k === 'hand' ? `Bàn tay ${PS_HAND_HINT[sh] || (sh === 'grip' ? 'nắm chuôi kiếm, các ngón khép quanh điểm nắm' : sh === 'guard' ? 'thủ thế, lòng bàn tay hướng ra trước' : '')}` : (PS_LIB[sh] || {}).hint || '', why, frames: [], file: psFile(root, k, sh, side) }); } if (i !== undefined) out.get(id).frames.push(i); };
  if (all) for (const r of group) { const have = psPics(r), has = (k, sh, s) => have.find(q => q.ps.k === k && q.ps.sh === sh && (!s || !q.ps.side || q.ps.side === s)); for (const sh of psHandSet()) for (const s of ['L', 'R']) if (psHandPart(r, s) && !has('hand', sh, s)) put(r, 'hand', sh, s, undefined, 'MISSING'); for (const sh in PS_POSES) for (const s of PS_SIDED[sh] ? ['L', 'R'] : [null]) { const q = has('pose', sh, s); if (!q || q.ps.tmp) put(r, 'pose', sh, s, undefined, q ? 'TEMPORARY' : 'MISSING'); } }
  else S.frames.forEach((f, i) => { const T = vwShown(f, group), id = psId(group[0]), tag = T && hnTag(f, T, id, group[0].vw && r3At(id, i)); if (!tag) return; const fl = !!(f.pp && f.pp[T.id] && f.pp[T.id].fl), want = psWantPose(tag), R = psResolve(T, fl, tag); for (const w of R.warn) if (w.kind !== 'limb') put(T, w.kind, w.shape, w.kind === 'pose' ? (PS_SIDED[w.shape] && w.side ? (fl ? psFlip(w.side) : w.side) : null) : fl ? psFlip(w.side) : w.side, i, w.code); if (!psPics(T).length && !want && (tag.a || tag.k)) for (const s of ['L', 'R']) if (psHandPart(T, s)) put(T, 'hand', psWantHand(tag, s), fl ? psFlip(s) : s, i, 'MISSING'); });
  return [...out.values()];
}
const psFile = (root, k, sh, side) => [k, sh, root.vw ? root.vw.k : 'goc', side, k === 'hand' ? 'wrist' : (PS_LIB[sh] || {}).at || 'pelvis'].filter(Boolean).join('_') + '.png';

/* --- khung mẫu + nạp hình người dùng vẽ --- */
// hình nháp + lề của 1 dáng ở góc root; up = số lần phóng to của file mẫu. null = góc này không có bàn tay rời
function psGeom(root, k, sh, side) { const b = k === 'hand' ? psHandMake(root, side, PS_HANDS[sh] ? sh : sh === 'grip' ? 'fist' : 'open') : psBake(root, PS_LIB[sh] ? sh : 'twin', side); if (!b) return null; const pad = Math.round(Math.max(b.c.width, b.c.height) * 0.2), w = b.c.width + pad * 2, h = b.c.height + pad * 2; return { b, pad, w, h, up: clamp(Math.round(900 / h), 1, 10) }; }
function psTemplate(root, k, sh, side) {
  const G = psGeom(root, k, sh, side); if (!G) return null; const u = G.up, c = makeCanvas(G.w * u, G.h * u), x = c.getContext('2d'), px = G.h * u / 900, at = (a, b) => [(a + G.pad) * u, (b + G.pad) * u], ps = G.b.ps;
  x.globalAlpha = 0.32; x.imageSmoothingQuality = 'high'; x.drawImage(G.b.c, G.pad * u, G.pad * u, G.b.c.width * u, G.b.c.height * u); x.globalAlpha = 1; x.lineWidth = 2 * px; x.strokeStyle = 'rgba(120,120,140,.8)'; x.setLineDash([10 * px, 8 * px]); x.strokeRect(px, px, c.width - 2 * px, c.height - 2 * px);
  if (Number.isFinite(G.b.ground)) { const [, y] = at(0, G.b.ground); x.beginPath(); x.moveTo(0, y); x.lineTo(c.width, y); x.stroke(); } x.setLineDash([]); x.font = `700 ${22 * px}px sans-serif`; x.textBaseline = 'top';
  const mark = (a, b, col, t) => { const [X, Y] = at(a, b); x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 4 * px; x.beginPath(); x.moveTo(X - 18 * px, Y); x.lineTo(X + 18 * px, Y); x.moveTo(X, Y - 18 * px); x.lineTo(X, Y + 18 * px); x.stroke(); x.fillText(t, clamp(X + 14 * px, 0, c.width - x.measureText(t).width), Y + 8 * px); };
  mark(ps.ax, ps.ay, '#d61f7f', 'NEO: ' + PS_ATS[ps.at]); if (Number.isFinite(ps.hx)) mark(ps.hx, ps.hy, '#e8590c', 'CHẠM');
  x.fillStyle = '#333'; x.fillText(`${psName(k, sh)} · ${root.vw ? VW_LONG[root.vw.k] : 'góc duy nhất'}${side ? ' · bên ' + (side === 'L' ? 'trái' : 'phải') : ''}`, 8 * px, 8 * px); return c;
}
// bỏ giấy trắng khi ảnh không trong suốt, cắt sát hình
function psCut(img) {
  const c = makeCanvas(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const D = x.getImageData(0, 0, c.width, c.height), d = D.data, w = c.width, h = c.height; let solid = 0; for (const i of [0, w - 1, (h - 1) * w, h * w - 1]) if (d[i * 4 + 3] > 250) solid++;
  if (solid >= 3) { const m = aiWhiteMask(D); for (let i = 0; i < w * h; i++) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * m[i]); x.putImageData(D, 0, 0); } let any = false; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) { any = true; break; } return any ? { c, box: kitOpaqueBox(c) } : null;
}
// ảnh → mục cho psAdd. Đúng khung mẫu (cùng tỉ lệ, mẫu = true) thì cỡ và điểm neo lấy từ mẫu; không thì ước lượng rồi người dùng kéo
function psFromImage(root, k, sh, side, img, tpl) {
  const q = psCut(img); if (!q) return null; const { c, box } = q, limb = k === 'limb', G = limb ? null : psGeom(root, k, sh, side); if (!limb && !G) return null; const same = tpl && G && Math.abs(img.width / img.height / (G.w / G.h) - 1) < 0.02;
  let s; if (same) s = G.w / img.width; else if (limb) { const m = rjMeasure(root, r3Map(root).map, {}).joints, leg = /^leg/.test(side || ''), a = m[leg ? 'hipL' : 'shoulderL'], b = m[leg ? 'ankleL' : 'wristL']; s = (a && b ? Math.hypot(a.x - b.x, a.y - b.y) * 1.2 : vwRestH(root.id) * 0.4) / Math.max(box.w, box.h); } else s = Math.min(G.b.c.height / box.h, 1.6 * G.b.c.width / box.w);
  const o = psFitTo(c, box, s, 0), ps = limb ? { k, sh, side: null, at: 'shoulder', ax: o.width / 2, ay: psR(o.height * 0.06), hx: o.width / 2, hy: psR(o.height * 0.94), mir: 1 } : { ...G.b.ps, sh }; delete ps.tmp;
  if (same) { const mv = (a, b) => [psR(a + G.pad - box.x * s), psR(b + G.pad - box.y * s)]; [ps.ax, ps.ay] = mv(ps.ax, ps.ay); if (Number.isFinite(ps.hx)) [ps.hx, ps.hy] = mv(ps.hx, ps.hy); }
  else if (!limb) { const fx = o.width / G.b.c.width, fy = o.height / G.b.c.height; ps.ax = psR(ps.ax * fx); ps.ay = psR(ps.ay * fy); if (Number.isFinite(ps.hx)) { ps.hx = psR(ps.hx * fx); ps.hy = psR(ps.hy * fy); } }
  const hp = k === 'hand' && psHandPart(root, side); return { root, slot: k === 'limb' ? side : k, c: o, ps, raw: { c, box, s, r: 0 }, ...(hp ? { dx: Math.round(hp.px - hp.ox - ps.ax), dy: Math.round(hp.py - hp.oy - ps.ay) } : {}) };
}
// vẽ phần box của c với cỡ s, xoay r độ quanh giữa
function psFitTo(c, box, s, r) { const w = box.w * s, h = box.h * s, t = r * DEG, W2 = Math.abs(w * Math.cos(t)) + Math.abs(h * Math.sin(t)), H2 = Math.abs(w * Math.sin(t)) + Math.abs(h * Math.cos(t)), o = makeCanvas(Math.max(2, Math.ceil(W2)), Math.max(2, Math.ceil(H2))), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.translate(o.width / 2, o.height / 2); x.rotate(t); x.drawImage(c, box.x, box.y, box.w, box.h, -w / 2, -h / 2, w, h); return o; }
// tên file mẫu → {k, sh, kind, side}; null = tên tự do
function psParse(name) { const m = /(hand|pose)_([a-z]+)_([A-Za-z0-9]+)(?:_([LR]))?_/.exec(String(name || '')); return m && (m[1] === 'hand' ? { ...PS_HANDS, ...HN_SHAPES } : PS_POSES)[m[2]] ? { k: m[1], sh: m[2], kind: m[3], side: m[4] || null } : null; }
