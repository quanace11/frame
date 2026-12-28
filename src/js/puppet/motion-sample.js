/* ===== 🤺 Bài thử kiếm và chưởng của Codex (chi-tiet.js: 95 hình, 30 hình/giây) =====
   3 lớp tách rời, để số nghệ thuật không bao giờ bị sửa cho vừa hình:
   1. MSP_KEYS + mspSample(f, s) = keys và sampleAt nguyên văn của chi-tiet.js. s = +1 kiếm (đứng trái), −1 chưởng (đứng phải). f = 0…94.
   2. mspRead(v, s, face, u): 8 số → đại lượng trên khung. Mọi quy ước đọc số nằm Ở ĐÂY, chỗ khác không đoán:
      - v[0], v[1] = hông dời theo hướng mặt / hạ xuống, đơn vị ảnh gốc × MSP_K (1/4) = px ở khung 720p
      - v[2] thân: + là nghiêng về phía mặt
      - v[3], v[4] bắp / cẳng tay chính, v[6], v[7] tay phụ: góc tuyệt đối (không cộng dồn), 0 = buông thẳng, 90 = chỉ thẳng ra trước
      - v[5] của vai kiếm = hướng lưỡi so với ĐƯỜNG NGANG, + là mũi chếch lên; của vai chưởng = hướng bàn tay, cùng thước với cẳng tay
   3. mspPut(f, c, v): đặt lên mảnh của nhân vật. Chỉ xoay mảnh và dời gốc, không kéo dài xương.
   Dữ liệu không có số cho chân: 2 bàn chân đứng yên suốt bài, gối tính bằng IK và gập về phía mặt; khoảng cách 2 chân, khoảng cách 2 người do app chọn
   (mspStance, mspGap: kiếm không chạm người, vì bài này đánh hụt). Tay chính là tay phải thật của nhân vật: quay trái thì tay phải nằm phía xa máy (vwBody).
   mspBuild() dựng trong dự án MỚI với người mẫu nhìn ngang vẽ bằng code; mspApply(cast) thêm vào sau frame đang xem, 1 bước hoàn tác.
   mspCheck() đo lại trên hình đã dựng. Menu → Nhân vật → Bài thử kiếm và chưởng. docs/bai-thu-kiem-chuong.md, tests/test_bai_thu_kiem_chuong.py */
const MSP_KEYS = [
  [0, [0, 30, 3, 12, 84, 9, 7, 130], [0, 49, 4, 21, 97, 132, 9, 135]],
  [13, [9, 34, 4, 21, 93, 14, 5, 124], [19, 58, 7, 43, 105, 147, 14, 132]],
  [24, [-23, 58, 1, 9, 87, 3, 11, 135], [30, 67, 9, 55, 108, 142, 16, 134]],
  [29, [61, 79, 17, 69, 102, 2, -30, 13], [-34, 84, -10, 71, 102, 139, 9, 118]],
  [32, [62, 77, 16, 70, 101, 2, -34, 6], [-68, 96, -15, 78, 99, 133, 5, 103]],
  [38, [9, 47, 6, 18, 92, 6, -9, 68], [-49, 105, -5, 17, 81, 111, 29, 136]],
  [44, [-33, 49, -5, 6, 71, 13, 5, 116], [47, 92, 18, 4, 65, 104, 71, 104]],
  [49, [-42, 54, -7, 4, 69, 17, 10, 129], [60, 100, 21, 0, 62, 95, 76, 102]],
  [61, [-16, 39, 1, 15, 95, 22, 12, 125], [0, 122, 7, 37, 112, 148, 23, 92]],
  [66, [28, 56, 9, 50, 107, 6, -8, 53], [-12, 126, 3, 32, 107, 142, 20, 90]],
  [78, [7, 38, 4, 24, 91, -7, 6, 110], [-10, 104, 3, 24, 98, 134, 17, 119]],
  [94, [0, 30, 3, 12, 84, 9, 7, 130], [0, 49, 4, 21, 97, 132, 9, 135]]];
const MSP_N = 95, MSP_FPS = 30, MSP_K = 0.25, MSP_LOOK = [13, 29, 32, 44, 61, 66];
function mspSample(f, s) {
  let j = 1; while (j < MSP_KEYS.length - 1 && MSP_KEYS[j][0] < f) j++;
  const a = MSP_KEYS[j - 1], b = MSP_KEYS[j], k = s > 0 ? 1 : 2;
  return a[k].map((v, i) => {
    const delay = s < 0 && j === 3 && i === 3 ? 2 : 0;
    const u = Math.max(0, Math.min(1, (f - a[0] - delay) / (b[0] - a[0] - delay)));
    return v + (b[k][i] - v) * u * u * (3 - 2 * u);
  });
}
// 8 số → {dx, dy: px so với hông lúc đứng thẳng, lean: độ xoay thân trên màn hình, main, off: [bắp, cẳng], tool: lưỡi kiếm / bàn tay}; góc màn hình: 0 = phải, 90 = xuống
const mspLimb = (deg, face) => 90 - face * deg, mspBlade = (deg, face) => 90 - face * (90 + deg);
function mspRead(v, s, face, u) {
  return { dx: face * v[0] * MSP_K * u, dy: v[1] * MSP_K * u, lean: face * v[2], main: [mspLimb(v[3], face), mspLimb(v[4], face)], tool: s > 0 ? mspBlade(v[5], face) : mspLimb(v[5], face), off: [mspLimb(v[6], face), mspLimb(v[7], face)] };
}

/* --- vai: c = {r: mảnh gốc, w: layer kiếm | null, s, face, nat, sc, ws, main: 'L' | 'R', body: {bộ phận: mảnh}, L: đo lúc nghỉ, base: {x, y mặt đất}, w0: nửa khoảng 2 chân, u} --- */
const MSP_NEED = ['torso', ...['upperArm', 'foreArm', 'thigh', 'shin'].flatMap(k => [k + 'R', k + 'L'])];
const MSP_NAMES = { torso: 'Thân', upperArm: 'Bắp tay', foreArm: 'Cẳng tay', palm: 'Bàn tay', thigh: 'Đùi', shin: 'Ống chân', sole: 'Bàn chân' };
const mspName = k => (MSP_NAMES[k] ? MSP_NAMES[k] : MSP_NAMES[k.slice(0, -1)] + (k.endsWith('R') ? ' phải' : ' trái'));
const mspAt = (M, p, q) => mApply(M[p.id], q.x, q.y), mspPiv = p => ({ x: p.px, y: p.py }), mspAng = (a, b) => Math.atan2(b.y - a.y, b.x - a.x), mspFar = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function mspNat(root) {   // hình gốc nhìn sang phải (1) hay trái (−1)
  const a = root.vw ? vwAngleOf(root.vw.k) : null; if (a != null && Math.abs(Math.sin(a * DEG)) > 0.5) return a < 180 ? 1 : -1;
  if (root.fc && root.fc.nat) return root.fc.nat; return gaitFacing(lyrParts(root.id).find(p => p.role === 'head')) < 0 ? -1 : 1;
}
// {ok, c} hoặc {ok: false, missing: [tên bộ phận]}
function mspCast(rid, s, w = null, face = s > 0 ? 1 : -1) {
  const root = ppPart(rid); if (!root || root.parent) return { ok: false, missing: ['Nhân vật'] };
  const nat = mspNat(root), body = vwBody(root, face !== nat && !!root.vw).part, miss = MSP_NEED.filter(k => !body[k]).map(mspName); if (miss.length) return { ok: false, missing: miss };
  // đo ở dáng gốc (chưa co giãn)
  const M = ppMats({}), dist = (a, b) => mspFar(mspAt(M, a, mspPiv(a)), mspAt(M, b, mspPiv(b))), leg = k => [dist(body['thigh' + k], body['shin' + k]), mspFar(mspAt(M, body['shin' + k], mspPiv(body['shin' + k])), mspAt(M, body['shin' + k], ppTipOf(body['shin' + k])))];
  const low = Math.max(...lyrParts(rid).filter(p => /^(shin|sole)/.test(Object.keys(body).find(k => body[k] === p) || '')).map(p => p.oy + p.c.height)), hipY = (body.thighL.py + body.thighR.py) / 2;
  const L = { leg: { L: leg('L'), R: leg('R') }, hip: low - hipY, ankle: { L: low - ppTipOf(body.shinL).y, R: low - ppTipOf(body.shinR).y } };
  const q = (curFrame().pp || {})[rid] || {}, wq = w && (curFrame().pp || {})[w];
  return { ok: true, c: { r: rid, w, s, face, nat, body, L, main: 'R', sc: Math.sqrt(Math.abs((q.sx ?? 1) * (q.sy ?? 1))) || 1, ws: w ? kcScaleOf(ppMats(ppPoseFor0(curFrame()))[w]) || Math.abs((wq && wq.sx) || 1) : 1, base: { x: 0, y: 0 }, w0: 0, u: Math.min(W, H) / 720 } };
}
// phần nên có nhưng không bắt buộc
const mspSoft = c => [...(c.s < 0 && !c.body['palm' + c.main] ? [mspName('palm' + c.main) + ' (góc cổ tay chưa hiện được)'] : []), ...(c.s > 0 && !c.w ? ['Kiếm'] : []), ...['R', 'L'].filter(k => !c.body['sole' + k]).map(k => mspName('sole' + k) + ' (đế giày xoay theo ống chân)')];
// hông của vai c ở hình f, và chỗ cổ chân: chân cùng bên tay chính đứng trước
const mspHip = (c, g) => ({ x: c.base.x + g.dx, y: c.base.y - c.L.hip * c.sc + g.dy });
const mspFoot = (c, k) => ({ x: c.base.x + c.face * (k === c.main ? c.w0 : -c.w0), y: c.base.y - c.L.ankle[k] * c.sc });
// nửa khoảng 2 chân: rộng nhất có thể (≤ 0,3 chân) mà ở cả 95 hình chân không phải duỗi quá 98,5%
function mspStance(c) {
  let w = 0.3 * c.sc * Math.min(...['L', 'R'].map(k => c.L.leg[k][0] + c.L.leg[k][1]));
  for (let f = 0; f < MSP_N; f++) { const g = mspRead(mspSample(f, c.s), c.s, c.face, c.u); for (const k of ['L', 'R']) { const h = mspHip(c, g), a = mspFoot(c, k), r = 0.985 * c.sc * (c.L.leg[k][0] + c.L.leg[k][1]), sg = c.face * (k === c.main ? 1 : -1); w = Math.min(w, Math.sqrt(Math.max(0, r * r - (a.y - h.y) ** 2)) + sg * g.dx); } }
  return Math.max(0, w);
}
const MSP_POSE = ['r', 'dx', 'dy', 'sx', 'sy', 'ws', 'pz', 'nb', 'lf', 'pf', 'fl', 'vm', 'gh', 'pin', 'b'];
// đặt 1 dáng lên frame (hoặc frame nháp {pp}). Trả về độ thiếu tầm chân lớn nhất (px)
function mspPut(f, c, v, targets = null) {
  const B = c.body, g = mspRead(v, c.s, c.face, c.u), parts = lyrParts(c.r); let short = 0;
  f.pp = { ...(f.pp || {}) }; for (const p of parts) { const q = { ...(f.pp[p.id] || {}) }; for (const k of MSP_POSE) delete q[k]; f.pp[p.id] = q; }
  const R = f.pp[c.r]; if (c.face !== c.nat) R.fl = 1; R.sx = R.sy = c.sc; R.jx = 1;   // 📐 không kẹp: góc của Codex là góc đã duyệt
  const mats = () => ppMats(f.pp), turn = (p, deg) => { const q = f.pp[p.id]; q.r = (q.r || 0) + deg * (p.parent ? ppTurnSg(p, mats(), q) : 1); };
  const aim = (p, to, deg) => { const M = mats(); turn(p, wrapRad(deg * DEG - mspAng(mspAt(M, p, mspPiv(p)), mspAt(M, p, to))) / DEG); };
  turn(B.torso, g.lean);
  const M0 = mats(), hl = mspAt(M0, B.thighL, mspPiv(B.thighL)), hr = mspAt(M0, B.thighR, mspPiv(B.thighR)), hip = mspHip(c, g);
  R.dx = (R.dx || 0) + hip.x - (hl.x + hr.x) / 2; R.dy = (R.dy || 0) + hip.y - (hl.y + hr.y) / 2;
  for (const k of ['L', 'R']) {   // chân: cổ chân ở đúng chỗ, gối gập về phía mặt, đế giày nằm phẳng
    const up = B['thigh' + k], lo = B['shin' + k], so = B['sole' + k], M = mats(), h = mspAt(M, up, mspPiv(up)), t = targets ? targets[k] : mspFoot(c, k), a = c.L.leg[k][0] * c.sc, b = c.L.leg[k][1] * c.sc, far = mspFar(h, t), d = clamp(far, Math.abs(a - b) + 0.01, a + b - 0.01);
    short = Math.max(short, Math.abs(far - d)); const th = mspAng(h, t) - c.face * Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), kn = { x: h.x + a * Math.cos(th), y: h.y + a * Math.sin(th) };
    aim(up, mspPiv(lo), th / DEG); aim(lo, ppTipOf(lo), mspAng(kn, t) / DEG);
    if (so) { const a0 = mspAng(mspPiv(so), ppTipOf(so)) / DEG; aim(so, ppTipOf(so), c.face === c.nat ? a0 : 180 - a0); }
  }
  const off = c.main === 'R' ? 'L' : 'R';
  for (const [k, A] of [[c.main, g.main], [off, g.off]]) { aim(B['upperArm' + k], mspPiv(B['foreArm' + k]), A[0]); aim(B['foreArm' + k], ppTipOf(B['foreArm' + k]), A[1]); }
  const hand = B['palm' + c.main], fore = B['foreArm' + c.main];
  if (c.s < 0) { if (hand) aim(hand, ppTipOf(hand), g.tool); } else if (c.w) {   // 🗡 chỗ cầm nằm trong bàn tay, lưỡi đúng góc; tay ở phía xa máy thì kiếm vẽ sau người
    const w = ppPart(c.w), M = mats(), G = hand ? mspAt(M, hand, tgCenter(hand)) : mspAt(M, fore, ppTipOf(fore)), sh = kcShaft(w), near = fore.z > B.torso.z;
    const want = mMul(mMul(mMul(mT(G.x, G.y), mR(g.tool * DEG)), mS(c.ws, c.ws * c.face)), mMul(mR(-mspAng(sh.g, sh.b)), mT(-sh.g.x, -sh.g.y))), q = { ...(f.pp[c.w] || {}), tgh: { id: fore.id, rel: mMul(mInv(M[fore.id]), want), z: near ? 1 : -1 } };
    delete q.tgo; delete q.viewTarget; f.pp[c.w] = q;
  }
  return short;
}
// điểm vươn xa nhất về phía mặt ở frame f (đầu mút tay chân, đầu, mũi kiếm)
function mspFront(f, c) { const M = ppMats(f.pp), xs = lyrParts(c.r).filter(p => p.c).map(p => mspAt(M, p, ppTipOf(p)).x); if (c.w) xs.push(mspAt(M, ppPart(c.w), kcShaft(ppPart(c.w)).b).x); return c.face > 0 ? Math.max(...xs) : Math.min(...xs); }
// khoảng cách 2 người: lúc gần nhau nhất vẫn hở 4% chiều cao người. Trả về khoảng cách giữa 2 chỗ đứng
function mspGap(a, b) {
  const lead = c => Array.from({ length: MSP_N }, (_, i) => { const f = { pp: ppClone(curFrame().pp) }; mspPut(f, c, mspSample(i, c.s)); return c.face * (mspFront(f, c) - c.base.x); }), A = lead(a), B = lead(b);
  return Math.max(...A.map((x, i) => x + B[i])) + 0.04 * 2 * a.L.hip * a.sc;
}

/* --- ghi vào frame --- */
let MSP_OUT = null;   // {sword, palm: vai, ids: [frameId…]} của lần dựng gần nhất (chỉ trong phiên)
function mspBake(frames, cs) {
  let short = 0; frames.forEach((f, i) => {
    f.dur = 1000 / MSP_FPS; const lip = { ...(f.lip || {}) }, ids = cs.flatMap(c => [c.r, c.w].filter(Boolean));
    if (lip.mv) { lip.mv = { ...lip.mv }; for (const id of ids) delete lip.mv[id]; } if (lip.stg && lip.stg.on) { lip.stg = { ...lip.stg, on: { ...lip.stg.on } }; for (const id of ids) delete lip.stg.on[id]; }
    lip.off = { ...(lip.off || {}) }; for (const c of cs) for (const g of vwGroup(c.r)) lip.off[g.id] = 1; for (const id of ids) delete lip.off[id]; f.lip = lip;
    for (const c of cs) { short = Math.max(short, mspPut(f, c, mspSample(i, c.s))); for (const id of [c.r, c.w]) if (id) { ppLayerSetKey(f, id, true); ppLayerSetEase(f, id, 'linear'); } } f.ver++; f.playKey = ''; markEdited(f); queueThumbFor(f);
  }); return short;
}
function mspSet(a, b, ground) {   // chỗ đứng, khoảng 2 chân, khoảng cách
  for (const c of [a, b]) { c.base = { x: 0, y: ground }; c.w0 = mspStance(c); } const D = mspGap(a, b); a.base.x = W / 2 - D / 2; b.base.x = W / 2 + D / 2; return D;
}
// cờ ở các hình cần so với bản mẫu; tên = số hình của Codex (đếm từ 0)
const mspMarks = frames => mkSet([...mkAll(), ...MSP_LOOK.map(i => ({ id: newId(), at: frames[i].id, name: 'Hình ' + i, col: MK_COLS[0] }))]);
const mspErr = (code, message) => ({ ok: false, error: { code, message } });
// {sword, weapon?, palm} = id mảnh gốc 2 nhân vật và layer kiếm → thêm 95 frame sau frame đang xem, 1 bước hoàn tác
async function mspApply(o) {
  if (!o || !o.sword || !o.palm || o.sword === o.palm) return mspErr('BAD_CAST', 'Cần chọn 2 nhân vật khác nhau.');
  await ensureLoaded(curFrame()); const A = mspCast(o.sword, 1, o.weapon || null), B = mspCast(o.palm, -1), miss = [['Vai kiếm', A], ['Vai chưởng', B]].filter(q => !q[1].ok).map(([n, q]) => `${n}: ${q.missing.join(', ')}`); if (miss.length) return mspErr('MISSING_PARTS', 'Thiếu bộ phận. ' + miss.join('. '));
  const src = curFrame(), at = S.cur, P = ppPoseFor0(src), low = Math.max(...[o.sword, o.palm].map(r => pbLowest(r, P)).filter(Number.isFinite)), ground = Number.isFinite(low) ? low : H * 0.9; let short = 0, add;
  await ppSnapStep(() => { if (A.c.w && ppPart(A.c.w).tg) kcBake(A.c.w); mspSet(A.c, B.c, ground); add = Array.from({ length: MSP_N }, () => prodHold(src)); S.frames.splice(at + 1, 0, ...add); short = mspBake(add, [A.c, B.c]); mspMarks(add); return {}; });
  MSP_OUT = { sword: A.c, palm: B.c, ids: add.map(f => f.id) }; return { ok: true, from: at + 1, frames: MSP_N, short, soft: [...mspSoft(A.c), ...mspSoft(B.c)] };
}

/* --- người mẫu nhìn ngang, vẽ bằng code (thiết kế gốc), quay sang phải. Đơn vị: chân y = 0, cao 400 --- */
async function mspFigure(cx, by, k, col, name) {
  const skin = '#f1c79b', dark = '#2b3040', pants = '#4a5168', far = c => shade(c, -0.22), shade = (h, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 + t)).toString(16).padStart(2, '0')).join('');
  const limb = (x, a, b, w0, w1, fill) => { for (const [g, st] of [[4, AINK], [0, fill]]) { x.fillStyle = st; const n = 24; for (let i = 0; i <= n; i++) { const t = i / n; x.beginPath(); x.arc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (w0 + (w1 - w0) * t) / 2 + g, 0, 7); x.fill(); } } };
  const poly = (x, pts, fill) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.fillStyle = fill; x.fill(); x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = AINK; x.stroke(); };
  const ell = (x, cx0, cy, rx, ry, fill) => { x.beginPath(); x.ellipse(cx0, cy, rx, ry, 0, 0, 7); x.fillStyle = fill; x.fill(); x.lineWidth = 4; x.strokeStyle = AINK; x.stroke(); };
  const L = [];   // [vai trò, tên, cha, khớp, đầu mút, z, vẽ]
  for (const [sd, vi, z, tint] of [['L', 'trái', -20, far], ['R', 'phải', 20, c => c]]) {   // quay phải: tay chân phải ở gần máy
    L.push(['arm' + sd, 'Bắp tay ' + vi, 'Thân', [0, -308], [0, -246], z, x => limb(x, [0, -308], [0, -246], 32, 26, tint(col))], ['fore' + sd, 'Cẳng tay ' + vi, 'Bắp tay ' + vi, [0, -246], [0, -190], z + 1, x => limb(x, [0, -246], [0, -192], 25, 19, tint(col))]);
    L.push(['', 'Bàn tay ' + vi, 'Cẳng tay ' + vi, [0, -190], [0, -160], z + 2, x => { limb(x, [0, -184], [0, -164], 17, 13, tint(skin)); limb(x, [3, -182], [10, -172], 7, 6, tint(skin)); }]);
    const y = sd === 'L' ? -12 : -6; L.push(['leg' + sd, 'Đùi ' + vi, 'Thân', [0, -204], [0, -108], y, x => limb(x, [0, -204], [0, -108], 42, 32, tint(pants))], ['shin' + sd, 'Ống chân ' + vi, 'Đùi ' + vi, [0, -108], [0, -16], y + 1, x => limb(x, [0, -108], [0, -20], 31, 22, tint(pants))]);
    L.push(['', 'Bàn chân ' + vi, 'Ống chân ' + vi, [0, -16], [30, -7], y + 2, x => poly(x, [[-13, -22], [9, -22], [18, -13], [36, -9], [38, -2], [-14, -2]], tint(dark))]);
  }
  L.push(['torso', 'Thân', null, [0, -204], [0, -314], 0, x => { poly(x, [[-24, -186], [-23, -250], [-27, -300], [-15, -322], [14, -322], [27, -298], [23, -250], [25, -186]], col); poly(x, [[-25, -226], [24, -226], [24, -212], [-25, -212]], dark); }]);
  L.push(['head', 'Đầu', 'Thân', [0, -318], [0, -398], 5, x => {
    limb(x, [0, -312], [2, -334], 17, 17, skin); ell(x, -9, -407, 12, 11, dark); ell(x, 2, -362, 33, 37, skin); poly(x, [[33, -364], [43, -352], [32, -349]], skin); x.fillStyle = skin; x.fillRect(24, -363, 9, 13);
    x.beginPath(); x.moveTo(27, -384); x.bezierCurveTo(12, -412, -36, -408, -35, -362); x.bezierCurveTo(-35, -344, -26, -330, -16, -328); x.bezierCurveTo(-8, -346, -6, -372, 27, -384); x.fillStyle = dark; x.fill(); x.stroke();
    x.beginPath(); x.ellipse(21, -363, 3.5, 5, 0, 0, 7); x.fillStyle = '#111'; x.fill(); x.beginPath(); x.moveTo(13, -375); x.lineTo(27, -373); x.moveTo(20, -340); x.lineTo(29, -341); x.lineWidth = 3; x.stroke();
  }]);
  const ids = Object.fromEntries(L.map(q => [q[1], newId()])), out = [];
  for (const [role, nm, par, j, t, z, art] of L.sort((a, b) => (a[2] ? 1 : 0) - (b[2] ? 1 : 0))) {
    const big = makeCanvas(Math.ceil(170 * k), Math.ceil(460 * k)), x = big.getContext('2d'); x.setTransform(k, 0, 0, k, 85 * k, 440 * k); art(x);
    const c = mspTrim(big), o = c.o, X = cx - 85 * k, Y = by - 440 * k; out.push({ id: ids[nm], role, name: nm, parent: par ? ids[par] : null, z, ox: X + o.x, oy: Y + o.y, px: cx + j[0] * k, py: by + j[1] * k, tip: { x: cx + t[0] * k, y: by + t[1] * k }, c: c.c, png: await (await toBlob(c.c)).arrayBuffer(), alts: [], hard: 1 });
  }
  out[0].lname = name; out[0].vw = { g: newId(), k: 'sideR', name, mirror: true }; ppPushChar(out); return out[0].id;
}
function mspTrim(cv) {   // cắt sát phần có hình: {c, o: góc trái trên}
  const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const c = makeCanvas(x1 - x0 + 1, y1 - y0 + 1); c.getContext('2d').drawImage(cv, -x0, -y0); return { c, o: { x: x0, y: y0 } };
}
// dự án mới 1280×720, 30 hình/giây, máy đứng yên: frame 1 của app = hình 0 của Codex
async function mspBuild() {
  if (await createProject(1280, 720, 'Bài thử kiếm và chưởng') === false) return mspErr('NOT_SAVED', 'Chưa lưu được dự án đang mở nên chưa tạo dự án mới.');
  S.fps = MSP_FPS; const f = curFrame(), k = H * 0.58 / 400, ground = Math.round(H * 0.86); await ensureLoaded(f);
  const a = await mspFigure(Math.round(W * 0.3), ground, k, '#5b86c4', 'Vai kiếm'), b = await mspFigure(Math.round(W * 0.7), ground, k, '#c4705b', 'Vai chưởng');
  await prAdd('sword'); const w = ppRoots().find(p => p.prop && p.prop.k === 'sword'), sh = kcShaft(w), ws = 0.44 * 400 * k / Math.max(1, mspFar(sh.g, sh.b)); ppQ(f, w.id).sx = ppQ(f, w.id).sy = ws;
  for (const id of [a, b, w.id]) ppOffSet(f, id, 0);
  const A = mspCast(a, 1, w.id).c, B = mspCast(b, -1).c; A.ws = ws; mspSet(A, B, ground);
  for (let i = 1; i < MSP_N; i++) S.frames.push(prodHold(f)); const short = mspBake(S.frames, [A, B]); mspMarks(S.frames); MSP_OUT = { sword: A, palm: B, ids: S.frames.map(g => g.id) };
  ppRetween(); S.cur = 0; histRebase(); buildStrip(); updateFrameUI(); setTool('puppet'); ppSel = a; ppSyncBar(); scheduleSave(); render();
  return { ok: true, from: 0, frames: MSP_N, short, soft: [...mspSoft(A), ...mspSoft(B)] };
}

/* --- đo lại trên hình đã dựng: so dáng đọc được từ ma trận với số của Codex; sub = số lần đo trong 1 hình (4 = xem chậm 0,25×) --- */
function mspCheck(sub = 4) {
  const O = MSP_OUT, at = new Map(S.frames.map((f, i) => [f.id, i])); if (!O || O.ids.some(id => !at.has(id))) return null;
  const r = { angle: 0, angleAt: null, hip: 0, slip: 0, slipAt: null, slipSub: 0, knee: 0, grip: 0, gap: Infinity, gapAt: 0, frames: O.ids.length, secs: 0 }, first = {};
  const soles = (M, c) => ['L', 'R'].flatMap(k => { const p = c.body['sole' + k]; if (!p) return [mspAt(M, c.body['shin' + k], ppTipOf(c.body['shin' + k]))]; const y = p.oy + p.c.height; return [mspAt(M, p, { x: p.ox, y }), mspAt(M, p, { x: p.ox + p.c.width, y })]; });
  O.ids.forEach((id, n) => {
    const i = at.get(id), f = S.frames[i]; r.secs += f.dur / 1000;
    for (let j = 0; j < sub; j++) {
      const M = ppMats(j ? ppPoseAt(i, f.dur * j / sub / 1000, false) : ppPoseFor0(f)), front = [];
      for (const c of [O.sword, O.palm]) {
        const B = c.body, g = mspRead(mspSample(n, c.s), c.s, c.face, c.u), off = c.main === 'R' ? 'L' : 'R', dir = (p, to) => mspAng(mspAt(M, p, mspPiv(p)), mspAt(M, p, to)) / DEG;
        soles(M, c).forEach((q, m) => { const key = c.s + ':' + m; if (!first[key]) first[key] = q; const e = mspFar(q, first[key]) * 720 / Math.min(W, H); if (j) r.slipSub = Math.max(r.slipSub, e); else if (e > r.slip) { r.slip = e; r.slipAt = n; } });
        if (j) continue;
        const hx = (mspAt(M, B.thighL, mspPiv(B.thighL)).x + mspAt(M, B.thighR, mspPiv(B.thighR)).x) / 2, hy = (mspAt(M, B.thighL, mspPiv(B.thighL)).y + mspAt(M, B.thighR, mspPiv(B.thighR)).y) / 2, hip = mspHip(c, g); r.hip = Math.max(r.hip, Math.hypot(hx - hip.x, hy - hip.y));
        const t0 = mspAng(mspPiv(B.torso), ppTipOf(B.torso)) / DEG, pairs = [['thân', dir(B.torso, ppTipOf(B.torso)), (c.face === c.nat ? t0 : 180 - t0) + g.lean], ...[[c.main, g.main, ''], [off, g.off, ' phụ']].flatMap(([k, A, t]) => [['bắp' + t, dir(B['upperArm' + k], mspPiv(B['foreArm' + k])), A[0]], ['cẳng' + t, dir(B['foreArm' + k], ppTipOf(B['foreArm' + k])), A[1]]])];
        const w = c.w && ppPart(c.w), hand = B['palm' + c.main]; if (w) { const sh = kcShaft(w), G = mspAt(M, w, sh.g); pairs.push(['kiếm', mspAng(G, mspAt(M, w, sh.b)) / DEG, g.tool]); r.grip = Math.max(r.grip, mspFar(G, hand ? mspAt(M, hand, tgCenter(hand)) : mspAt(M, B['foreArm' + c.main], ppTipOf(B['foreArm' + c.main])))); } else if (c.s < 0 && hand) pairs.push(['cổ tay', dir(hand, ppTipOf(hand)), g.tool]);
        for (const [what, got, want] of pairs) { const e = Math.abs(wrapRad((got - want) * DEG)) / DEG; if (e > r.angle) { r.angle = e; r.angleAt = [n, c.s > 0 ? 'kiếm' : 'chưởng', what]; } }
        for (const k of ['L', 'R']) { const a = mspAt(M, B['thigh' + k], mspPiv(B['thigh' + k])), b = mspAt(M, B['shin' + k], mspPiv(B['shin' + k])), t = mspAt(M, B['shin' + k], ppTipOf(B['shin' + k])); if (((b.x - a.x) * (t.y - a.y) - (b.y - a.y) * (t.x - a.x)) * c.face < -1) r.knee++; }
        front.push(mspFront({ pp: ppPoseFor0(f) }, c));
      }
      if (!j && front[1] - front[0] < r.gap) { r.gap = front[1] - front[0]; r.gapAt = n; }
    }
  });
  return r;
}

/* --- hộp thoại --- */
const mspNum = (v, d = 2) => v.toFixed(d).replace('.', ',');
function mspReport(res) {
  if (!res.ok) return modal({ title: 'Chưa dựng được', html: `<p>${setEsc(res.error.message)}</p>`, buttons: [{ label: 'Đóng', value: null }] });
  const r = mspCheck(), ok = v => (v ? '✅' : '❌');
  return modal({ title: 'Bài thử kiếm và chưởng: đã dựng xong', html: `<table class="k1Tab">
<tr><td>${ok(r.angle < 0.1)}</td><td>Góc trên hình khớp số mẫu, lệch nhiều nhất ${mspNum(r.angle)}°</td></tr>
<tr><td>${ok(r.slip <= 2 && r.slipSub <= 2)}</td><td>Bàn chân dời nhiều nhất ${mspNum(Math.max(r.slip, r.slipSub))} px ở 720p (cho phép 2)</td></tr>
<tr><td>${ok(!r.knee && res.short < 0.5)}</td><td>Gối gập về phía mặt, chân đủ tầm</td></tr>
<tr><td>${ok(r.gap > 0)}</td><td>Hai người không chạm nhau, gần nhất ${mspNum(r.gap, 0)} px ở hình ${r.gapAt}</td></tr></table>
${res.soft.length ? `<p class="hint">Còn thiếu: ${setEsc(res.soft.join(', '))}. Hình cũ giữ nguyên.</p>` : ''}<p class="hint">Cờ trên thước thời gian đánh dấu 6 hình cần so: ${MSP_LOOK.join(', ')}. Số hình đếm từ 0, nên hình 13 là frame ${res.from + 14} của app.</p>`, buttons: [{ label: 'Đóng', value: null }, { label: '▶ Phát thử', value: 'play', primary: true }] }).then(v => { if (v === 'play') { playRangeOnce = [res.from, res.from + MSP_N - 1]; startPlay(); } });
}
function mspDialog() {
  if (playing) stopPlay(); const R = S.pp ? ppRoots() : [], people = R.filter(r => lyrParts(r.id).length > 4 && !r.prop), arms = R.filter(r => prOf(r) && !r.lh), opt = (L, sel) => L.map(r => `<option value="${r.id}"${r.id === sel ? ' selected' : ''}>${setEsc(lyrName(r))}</option>`).join(''), two = people.length >= 2;
  let shut; return modal({ title: 'Bài thử kiếm và chưởng', onOpen: (ov, close) => { shut = close; }, html: `<p>Đoạn mẫu 95 hình, 30 hình/giây: người cầm kiếm bên trái, người ra chưởng bên phải.</p>
${two ? `<p class="lbl">Dùng nhân vật trong dự án này (thêm 95 frame sau frame đang xem):</p><p><label class="lbl">Vai kiếm <select id="mspA">${opt(people, people[0].id)}</select></label> <label class="lbl">Kiếm <select id="mspW"><option value="">Không có</option>${opt(arms, arms[0] && arms[0].id)}</select></label> <label class="lbl">Vai chưởng <select id="mspB">${opt(people, people[1].id)}</select></label></p>` : ''}<p class="hint">Dự án mới dùng hai người mẫu nhìn ngang vẽ sẵn. Dự án đang mở được giữ nguyên.</p>`,
    buttons: [{ label: 'Đóng', value: null }, ...(two ? [{ label: 'Dùng nhân vật này', action: () => shut({ sword: document.getElementById('mspA').value, weapon: document.getElementById('mspW').value || null, palm: document.getElementById('mspB').value }) }] : []), { label: 'Dựng trong dự án mới', value: 'new', primary: true }] }).then(async v => {
    if (!v) return; const pm = progress('Đang dựng 95 hình…'); let res; try { res = v === 'new' ? await mspBuild() : await mspApply(v); } finally { pm.close(); } return mspReport(res);
  });
}
