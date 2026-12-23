/* ===== 🧊 Xương 3D trung gian (R3, docs/rig-r3.md): bộ xương, dáng, động học thuận / ngược, chiếu, chọn góc hình =====
   1 nhân vật logic (nhóm góc vw.g của R1) có 1 bộ xương 3D ẢO: không có hình, chỉ điều khiển các bộ hình 2D qua liên kết khớp R2.
   File này chỉ TÍNH, không sửa dự án. rig3d-apply.js = ghi xuống từng góc 2D · rig3d-ui.js = bảng · rig3d-api.js = window.FrameStudio3D.
   Hệ toạ độ NHÂN VẬT: r = sang bên PHẢI của nhân vật, u = lên trên, f = phía trước mặt; gốc ở giữa hông; đơn vị = chiều cao nhân vật.
   Hướng yaw: quy ước góc của R1 (0° nhìn người xem, tăng khi quay mặt sang phải màn hình). Chiếu vuông góc: x màn hình = −r', y = −u, z (về
   phía người xem) = f', với (r', f') = (r, f) đã quay yaw. Có 🎥 Camera 3D (camera3d.js) thì lúc dựng hình hướng nhìn thấy = yaw − góc máy.
   Dáng = các góc độ có tên (R3_DOF), 0 hết = đứng thẳng, tay xuôi. Thiếu = 0. Không lưu góc xoay của mảnh 2D nào.
   Keyframe 3D nằm ở frame: f.r3 = {[vw.g]: {v: 1, yaw, x, y, h, s, p: {góc}, e}} (rig3d-apply.js). */
// [id, tên, nhỏ nhất, lớn nhất]; bên L/R sinh từ 1 danh sách. id là hợp đồng với AI bên ngoài: không đổi tên
const R3_DOF = (() => {
  const mid = [['hipLean', 'Cả người ngả tới trước', -180, 180], ['hipSide', 'Cả người nghiêng sang phải', -180, 180], ['lean', 'Lưng cúi tới trước', -60, 100], ['side', 'Lưng nghiêng sang phải', -60, 60], ['turn', 'Vặn thân', -80, 80], ['headNod', 'Đầu cúi', -60, 60], ['headSide', 'Đầu nghiêng sang phải', -50, 50]];
  const one = [['armFwd', 'Tay đưa ra trước', -120, 200], ['armOut', 'Tay dang ngang', -60, 90], ['armTwist', 'Xoay bắp tay ra ngoài', -180, 180], ['elbow', 'Gập khuỷu', 0, 155], ['hand', 'Gập bàn tay', -80, 80],
    ['legFwd', 'Chân đưa ra trước', -90, 165], ['legOut', 'Chân dang ngang', -45, 90], ['legTwist', 'Xoay đùi ra ngoài', -180, 180], ['knee', 'Gập gối', 0, 155], ['foot', 'Mũi chân chúi xuống', -60, 90]];
  return [...mid.map(([id, name, min, max]) => ({ id, name, min, max, side: null })), ...['L', 'R'].flatMap(s => one.map(([id, name, min, max]) => ({ id: id + s, name: `${name} (${s === 'L' ? 'trái' : 'phải'})`, min, max, side: s })))];
})();
const R3_D = new Map(R3_DOF.map(d => [d.id, d]));
// kích thước theo chiều cao nhân vật (người vẽ tỉ lệ thường); r3Skel đo lại từ các góc hình đã liên kết khớp
const R3_LEN = { spine: 0.09, chest: 0.16, neck: 0.05, head: 0.1, shoulder: 0.11, hip: 0.05, upperArm: 0.16, foreArm: 0.15, hand: 0.05, thigh: 0.23, shin: 0.22, foot: 0.08 };
const R3_LEN_NAMES = { spine: 'Hông → bụng', chest: 'Bụng → ngực', neck: 'Ngực → cổ', head: 'Cổ → giữa đầu', shoulder: 'Nửa bề ngang vai', hip: 'Nửa bề ngang hông', upperArm: 'Bắp tay', foreArm: 'Cẳng tay', hand: 'Bàn tay', thigh: 'Đùi', shin: 'Ống chân', foot: 'Bàn chân' };

/* --- phép quay 3×3 trên (r, u, f), viết theo hàng --- */
const r3Mul = (A, B) => [0, 3, 6].flatMap(i => [0, 1, 2].map(j => A[i] * B[j] + A[i + 1] * B[j + 3] + A[i + 2] * B[j + 6]));
const r3Ap = (A, v) => ({ r: A[0] * v.r + A[1] * v.u + A[2] * v.f, u: A[3] * v.r + A[4] * v.u + A[5] * v.f, f: A[6] * v.r + A[7] * v.u + A[8] * v.f });
const r3T = A => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
const r3Fwd = d => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG); return [1, 0, 0, 0, c, s, 0, -s, c]; };            // chúc xuống → ra trước (tay, chân đưa ra trước)
const r3Out = (d, s1) => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG) * s1; return [c, -s, 0, s, c, 0, 0, 0, 1]; };   // chúc xuống → sang bên s1 (+1 phải, −1 trái)
const r3Yaw = d => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG); return [c, 0, -s, 0, 1, 0, s, 0, c]; };            // mặt quay sang trái của nhân vật = sang phải màn hình
const r3V = (r, u, f) => ({ r, u, f }), r3Add = (a, b, k = 1) => ({ r: a.r + b.r * k, u: a.u + b.u * k, f: a.f + b.f * k }), r3Dot = (a, b) => a.r * b.r + a.u * b.u + a.f * b.f, r3Len = a => Math.sqrt(r3Dot(a, a));
const r3Unit = a => { const l = r3Len(a) || 1; return { r: a.r / l, u: a.u / l, f: a.f / l }; };
// điểm nhân vật → màn hình ở hướng yaw (đơn vị vẫn là chiều cao nhân vật): x phải, y xuống, z về phía người xem
function r3Proj(v, yaw) { const q = r3Ap(r3Yaw(yaw), v); return { x: -q.r, y: -q.u, z: q.f }; }
const r3Unproj = (p, yaw) => r3Ap(r3T(r3Yaw(yaw)), { r: -p.x, u: -p.y, f: p.z });

/* --- động học thuận: dáng → vị trí khớp (tên khớp của R2) + hướng thân --- */
function r3Fk(L, p) {
  const g = k => p[k] || 0, J = {}, down = r3V(0, -1, 0), up = r3V(0, 1, 0);
  const P = r3Mul(r3Out(-g('hipSide'), 1), r3Fwd(-g('hipLean')));   // hông
  const C = r3Mul(P, r3Mul(r3Yaw(g('turn')), r3Mul(r3Out(-g('side'), 1), r3Fwd(-g('lean')))));   // lưng: gập ở hông, cả bụng lẫn ngực đi theo
  const D = r3Mul(C, r3Mul(r3Out(-g('headSide'), 1), r3Fwd(-g('headNod'))));   // đầu
  J.root = J.pelvis = r3V(0, 0, 0); J.spine = r3Ap(C, r3V(0, L.spine, 0)); J.chest = r3Add(J.spine, r3Ap(C, up), L.chest); J.neck = r3Add(J.chest, r3Ap(C, up), L.neck); J.head = r3Add(J.neck, r3Ap(D, up), L.head);
  for (const [s, k] of [['L', -1], ['R', 1]]) {
    const A = r3Mul(C, r3Mul(r3Fwd(g('armFwd' + s)), r3Mul(r3Out(g('armOut' + s), k), r3Yaw(-k * g('armTwist' + s))))), F = r3Mul(A, r3Fwd(g('elbow' + s))), N = r3Mul(F, r3Fwd(g('hand' + s)));
    J['shoulder' + s] = r3Add(J.chest, r3Ap(C, r3V(k * L.shoulder, 0, 0))); J['elbow' + s] = r3Add(J['shoulder' + s], r3Ap(A, down), L.upperArm); J['wrist' + s] = r3Add(J['elbow' + s], r3Ap(F, down), L.foreArm); J['hand' + s] = r3Add(J['wrist' + s], r3Ap(N, down), L.hand);
    const T = r3Mul(P, r3Mul(r3Fwd(g('legFwd' + s)), r3Mul(r3Out(g('legOut' + s), k), r3Yaw(-k * g('legTwist' + s))))), K = r3Mul(T, r3Fwd(-g('knee' + s)));
    J['hip' + s] = r3Ap(P, r3V(k * L.hip, 0, 0)); J['knee' + s] = r3Add(J['hip' + s], r3Ap(T, down), L.thigh); J['ankle' + s] = r3Add(J['knee' + s], r3Ap(K, down), L.shin);
    // bàn chân: hướng mũi theo gối (nhìn từ trên), độ chúi đo so với MẶT ĐẤT nên gối gập mà bàn chân vẫn phẳng
    // hướng mũi = vuông góc với trục ngang của gối (nằm ngang ở mọi độ nhấc chân); trục "trước đùi" chỉ góp khi cùng phía: đùi nhấc quá ngang thì trục đó quay ra sau lưng
    const ax = r3Ap(T, r3V(1, 0, 0)), fr = r3Ap(T, r3V(0, 0, 1)), same = fr.f * ax.r - fr.r * ax.f > -0.02 ? 1 : 0;
    let d = r3V(-ax.f + fr.r * same, 0, ax.r + fr.f * same), h = Math.hypot(d.r, d.f); if (h < 0.05) { d = r3Ap(T, down); h = Math.hypot(d.r, d.f) || 1; } const c = Math.cos(g('foot' + s) * DEG);
    J['foot' + s] = r3Add(J['ankle' + s], r3V(d.r / h * c, -Math.sin(g('foot' + s) * DEG), d.f / h * c), L.foot);
  }
  return { J, P, C, D };
}
// điểm thấp nhất của người (để đặt lên mặt đất): cổ chân, mũi chân, gối, hông
const R3_LOW = ['ankleL', 'ankleR', 'footL', 'footR', 'kneeL', 'kneeR', 'pelvis'];
const r3Low = J => Math.min(...R3_LOW.map(k => J[k].u));

/* --- động học ngược 2 xương: đưa cổ tay / cổ chân tới điểm t (toạ độ nhân vật), giữ phía gập gần như dáng p. Trả các góc mới, KHÔNG sửa p ---
   pole = điểm mà khuỷu / gối nên hướng về (tuỳ chọn). reached = false khi xa quá tầm (duỗi thẳng về phía đó) */
function r3Ik(L, p, limb, t, pole) {
  const s = limb.slice(-1), arm = /^(arm|hand|wrist)/.test(limb), k = s === 'R' ? 1 : -1, F = r3Fk(L, p), B = arm ? F.C : F.P, N = arm ? ['shoulder', 'elbow', 'wrist'] : ['hip', 'knee', 'ankle'], [a, m, e] = N.map(n => F.J[n + s]);
  const l1 = arm ? L.upperArm : L.thigh, l2 = arm ? L.foreArm : L.shin, to = r3Add(t, a, -1), full = r3Len(to), d = clamp(full, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-5), u = full > 1e-6 ? r3Unit(to) : r3V(0, -1, 0);
  // hướng gập: từ dáng đang có (hoặc pole), thẳng quá thì khuỷu ra sau, gối ra trước
  const side = v => r3Add(v, u, -r3Dot(v, u)); let n = pole ? side(r3Add(pole, a, -1)) : side(r3Add(m, a, -1));
  if (r3Len(n) < (pole ? 1e-4 : 0.02)) { const line = r3Add(e, a, -1), bent = p[(arm ? 'elbow' : 'knee') + s] || 0; n = side(r3Ap(B, r3V(arm ? k * 0.25 : k * 0.1, arm ? -0.3 : 0, arm ? -1 : 1))); if (bent > 3 && r3Len(line) > 0.02) n = r3Add(n, side(r3Add(m, a, -1)), 20); if (r3Len(n) < 1e-3) n = side(r3Ap(B, r3V(0, 1, 0))); }
  // chân: gối luôn gập về phía trước đùi. Lấy hướng "trước đùi" đang có (chân thẳng thì theo hông) rồi quay theo chân từ hướng cũ sang hướng mới;
  // đo bằng chỗ đầu gối thẳng như tay thì chân bước ra trước bị gập ngược ra sau
  if (!arm && !pole) {
    const g0 = r3Unit(r3Add(e, a, -1)), T = r3Mul(B, r3Mul(r3Fwd(p['legFwd' + s] || 0), r3Mul(r3Out(p['legOut' + s] || 0, k), r3Yaw(-k * (p['legTwist' + s] || 0))))), v = r3Unit(r3Ap(T, r3V((p['knee' + s] || 0) > 3 ? 0 : k * 0.1, 0, 1))), sum = r3Add(g0, u), w = 1 + r3Dot(g0, u);
    if (w > 0.02) { const q = side(r3Add(r3Add(v, sum, -r3Dot(sum, v) / w), u, 2 * r3Dot(g0, v))); if (r3Len(q) > 1e-3) n = q; }
  }
  n = r3Unit(n); const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), h = Math.sqrt(Math.max(0, 1 - c * c)), d1 = r3Unit(r3Add(r3V(u.r * c, u.u * c, u.f * c), n, h)), d2 = r3Unit(r3Add(r3V(u.r * d, u.u * d, u.f * d), d1, -l1));
  // hướng 2 xương → góc có tên, đo trong khung ngực / hông
  const q = r3Ap(r3T(B), d1), out = Math.asin(clamp(k * q.r, -1, 1)) / DEG, fwd = Math.hypot(q.f, q.u) < 1e-4 ? p[(arm ? 'armFwd' : 'legFwd') + s] || 0 : Math.atan2(q.f, -q.u) / DEG, w = r3Ap(r3T(r3Mul(B, r3Mul(r3Fwd(fwd), r3Out(out, k)))), d2), bend = Math.acos(clamp(-w.u, -1, 1)) / DEG;
  const tw = bend < 1 ? p[(arm ? 'armTwist' : 'legTwist') + s] || 0 : (arm ? Math.atan2(k * w.r, w.f) : Math.atan2(-k * w.r, -w.f)) / DEG;
  const near = (v, id) => { const D = R3_D.get(id), o = p[id] || 0; v += 360 * Math.round((o - v) / 360); while (v > D.max && v - 360 >= D.min) v -= 360; while (v < D.min && v + 360 <= D.max) v += 360; return v; };
  const out2 = arm ? { ['armFwd' + s]: near(fwd, 'armFwd' + s), ['armOut' + s]: out, ['armTwist' + s]: near(tw, 'armTwist' + s), ['elbow' + s]: bend } : { ['legFwd' + s]: near(fwd, 'legFwd' + s), ['legOut' + s]: out, ['legTwist' + s]: near(tw, 'legTwist' + s), ['knee' + s]: bend };
  const pose = r3Clean({ ...p, ...out2 }), end = r3Fk(L, pose).J[N[2] + s], error = r3Len(r3Add(end, t, -1));
  return { pose, error, reached: error < 0.005 };
}
// kẹp trong giới hạn, bỏ số 0 / số lạ
function r3Clean(p) { const o = {}; for (const d of R3_DOF) { const v = p && p[d.id]; if (typeof v === 'number' && Number.isFinite(v)) { const c = Math.round(clamp(v, d.min, d.max) * 100) / 100; if (c) o[d.id] = c; } } return o; }
// đổi trái ↔ phải của cả dáng
function r3Mirror(p) { const o = {}; for (const k in p) { const s = /[LR]$/.test(k) && R3_D.get(k).side; o[s ? k.slice(0, -1) + (s === 'L' ? 'R' : 'L') : k] = /^(hipSide|side|turn|headSide)$/.test(k) ? -p[k] : p[k]; } return o; }

/* --- keyframe --- */
const R3_KEYS = ['yaw', 'x', 'y', 'h', 's'];
function r3Lerp(A, B, t) { const o = { v: 1, p: {}, e: A.e, ...(A.ph ? { ph: A.ph } : {}) }; for (const k of R3_KEYS) o[k] = A[k] + (B[k] - A[k]) * t; for (const d of R3_DOF) { const v = lerp(A.p[d.id] || 0, B.p[d.id] || 0, t); if (Math.abs(v) > 1e-6) o.p[d.id] = v; } return o; }
const r3KeyOf = (f, g) => { const k = f && f.r3 && f.r3[g]; return k && R3_KEYS.every(q => Number.isFinite(k[q])) && rjObj(k.p) ? { ...k, p: r3Clean(k.p) } : null; };   // file hỏng: bỏ qua keyframe đó
const r3Keys = g => S.frames.map((f, i) => (r3KeyOf(f, g) ? i : -1)).filter(i => i >= 0);
// dáng 3D ở frame i: keyframe, hoặc nội suy giữa 2 keyframe liền nhau theo ease của keyframe trước ('hold' = giữ tới keyframe sau).
// key mang `end` = hết đoạn chuyển động: sau nó không nội suy tiếp. null = frame này không do 3D điều khiển
function r3At(g, i) {
  const own = r3KeyOf(S.frames[i], g); if (own) return own;
  let a = i, b = i; while (a >= 0 && !r3KeyOf(S.frames[a], g)) a--; while (b < S.frames.length && !r3KeyOf(S.frames[b], g)) b++; if (a < 0 || b >= S.frames.length) return null;
  const A = r3KeyOf(S.frames[a], g), B = r3KeyOf(S.frames[b], g); if (A.end) return null; if (A.e === 'hold') return A;
  return r3Lerp(A, B, easeFn(A.e || 'inout')((i - a) / (b - a)));
}

/* --- bộ xương của nhân vật: đo từ hình của các góc đã liên kết khớp, người dùng chỉnh đè (p.s3 = {v: 1, len: {…}} trên mọi mảnh gốc của nhóm) ---
   Hình 2D có thể vẽ xương ngắn hơn thật (chĩa về phía người xem), không thể dài hơn: chiều dài 3D = số DÀI NHẤT đo được ở mọi góc và cả 2 bên. */
const r3Over = group => { const r = group.find(q => rjObj(q.s3) && rjObj(q.s3.len)), o = {}; if (r) for (const k in R3_LEN) { const v = r.s3.len[k]; if (Number.isFinite(v) && v >= 0.005 && v <= 1) o[k] = v; } return o; };
// liên kết khớp của góc r: bản đã lưu; chưa có thì dùng đề xuất tự nhận diện (không ghi). Hình lật ngang: tay phải thành tay trái
function r3Map(r, fl) { const own = rjOf(r), blank = rjBlank(own), m = blank ? rjAuto(r, own).mapping : own; return { map: fl ? rjMirrored({ ...m, mirrorSwap: true }, true) : m, guessed: blank }; }
function r3Skel(group) {
  const got = {}, put = (k, v) => { if (Number.isFinite(v) && v > 0.01 && v < 0.8) (got[k] = got[k] || []).push(v); };
  for (const r of group) {
    const a = vwAngleOf(r.vw && r.vw.k); if (a == null) continue; const { map } = r3Map(r), h = vwRestH(r.id), at = rjMeasure(r, map, {}).joints, far = (x, y) => (at[x] && at[y] ? Math.hypot(at[x].x - at[y].x, at[x].y - at[y].y) / h : NaN);
    for (const s of ['L', 'R']) for (const [k, x, y] of [['upperArm', 'shoulder', 'elbow'], ['foreArm', 'elbow', 'wrist'], ['hand', 'wrist', 'hand'], ['thigh', 'hip', 'knee'], ['shin', 'knee', 'ankle'], ['foot', 'ankle', 'foot']]) put(k, far(x + s, y + s));
    for (const [k, x, y] of [['spine', 'pelvis', 'spine'], ['chest', 'spine', 'chest'], ['neck', 'chest', 'neck'], ['head', 'neck', 'head']]) put(k, far(x, y));
    const c = Math.abs(Math.cos(a * DEG)); if (c > 0.6) for (const [k, x] of [['shoulder', 'shoulder'], ['hip', 'hip']]) put(k, far(x + 'L', x + 'R') / 2 / c);
  }
  const over = r3Over(group), len = {}, from = {}; for (const k in R3_LEN) { len[k] = over[k] || (got[k] ? Math.max(...got[k]) : R3_LEN[k]); from[k] = over[k] ? 'manual' : got[k] ? 'measured' : 'default'; }
  return { len, from };
}

/* --- chọn góc hình theo hướng: góc gần nhất trong các góc đang có; đang ở góc now thì chỉ đổi khi góc khác gần hơn hẳn (khỏi nhấp nháy) --- */
const R3_HYS = 6;
const r3Gap = (a, b) => Math.abs(((a - b + 540) % 360 + 360) % 360 - 180);
function r3Pick(group, yaw, now) {
  const av = vwAvail(group), list = Object.keys(av).filter(k => vwAngleOf(k) != null).map(k => ({ kind: k, rid: av[k].rid, fl: !!av[k].fl, gap: r3Gap(yaw, vwAngleOf(k)) + (av[k].fl ? 0.01 : 0) - (k === now ? R3_HYS : 0) })).sort((a, b) => a.gap - b.gap || vwAngleOf(a.kind) - vwAngleOf(b.kind));
  if (!list.length) return null; const v = list[0]; return { kind: v.kind, rid: v.rid, fl: v.fl, off: r3Gap(yaw, vwAngleOf(v.kind)) };
}
