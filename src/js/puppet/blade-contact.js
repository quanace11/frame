/* ===== 🗡 Kiếm và va chạm: phần tính (docs/kiem-va-cham.md) =====
   Hai mốc của vũ khí: chuôi `p.prop.g` + mũi `p.prop.t` (0..1 theo hình mảnh, đặt trong kbMarkDialog; chưa đặt mũi thì kcShaft tự
   tìm điểm có hình xa chuôi nhất). MỌI chỗ đọc 2 mốc qua kcShaft (g = chuôi, b = mũi, e = đầu kia) / kbMarks.
   kbScan() đi hết phim: giữa 2 frame liền nhau cùng cảnh, lấy tư thế thật ở nhiều thời điểm (ppPoseAt qua wtPoseAt) rồi tìm lúc hai
   ĐOẠN lưỡi chạm nhau ngay trong quãng chuyển động (lần chạm đầu của 2 đoạn thẳng luôn là 1 đầu mút chạm đoạn kia → nghiệm của
   phương trình bậc 2, kbCross), nên kiếm vung nhanh vượt qua nhau giữa 2 hình vẫn bắt được. Trả {events, through}:
     events: block 🛡 hai lưỡi chạm cùng lớp sâu · hit 💥 lưỡi chạm người · miss 💨 vung gần mà không chạm · pass 🌫 cắt nhau trên
             hình nhưng khác lớp sâu (🏟 độ xa / 🎥 Gần–Xa). {id, kind, i, fid, dt, t, a: vũ khí, by, b: vũ khí kia | mảnh, to, x, y, power, key}
     through: frame có lưỡi xuyên đầu / thân ngoài chủ ý (của người kia, hoặc cắt hẳn qua đầu người cầm).
   Người dùng quyết định cuối cùng: `f.kb = {ok: {khoá: 1}, k: {khoá: loại | 'off'}, hit: {người>người: 1}}` (H_FKEYS, 3 chỗ lưu):
   ok = xuyên cố ý, k = đổi loại một va chạm, hit = đòn trúng do 🥋 dựng nên không báo xuyên.
   Tia lửa + tiếng kim loại = 1 đoạn SFX thường có `kb: {a, b}` do kbSync đặt. Lúc vẽ / phát luôn hỏi lại kbLive: hai lưỡi không
   còn chạm nhau ở chỗ đó thì im lặng, không tia lửa. Không hàm nào ở đây sửa tay, chân hay tư thế để khớp hiệu ứng. ===== */
const KB_REST = 0.35;     // chậm hơn (chiều cao người / giây) = tựa vào nhau, không phải va chạm
const KB_PASS = 1.5;      // lướt ngang trước / sau người khác lớp sâu: chỉ kể khi thật sự vung qua
const KB_SWING = 2.5;     // mũi nhanh hơn = đang vung
const KB_THRUST = 1.4;   // đâm thẳng chậm hơn vung (cùng thước): phần mũi đi tới theo hướng lưỡi, đã trừ phần cả người đang bước
const KB_NEAR = 0.45;     // vung mà lưỡi tới gần người kia chừng này (chiều cao người) mới tính là hụt
const KB_LIVE = 0.12;     // giây: tiếng còn được coi là ở đúng chỗ chạm
const KB_KINDS = { block: ['🛡', 'Đỡ'], hit: ['💥', 'Trúng'], miss: ['💨', 'Hụt'], pass: ['🌫', 'Lướt qua, khác lớp sâu'] };
const KB = { memo: null, sig: '', at: 0, ver: -1, half: new WeakMap(), pose: new Map(), base: '' };
const kbIsWeapon = p => !!(p && !p.parent && p.c && p.prop && p.prop.g && !p.prop.up);
const kbWeapons = () => (S.pp ? S.pp.parts.filter(kbIsWeapon) : []);
// chuôi a, mũi b trong hệ nghỉ của mảnh (cùng hệ px/py)
function kbMarks(p) { if (!kbIsWeapon(p)) return null; const s = kcShaft(p); return { a: { ...s.g }, b: { ...s.b } }; }
// đoạn dùng để va chạm: gậy = cả thân, còn lại = chuôi → mũi
function kbBlade(p, M) { const s = kcShaft(p), m = M[p.id], h = p.prop.k === 'staff' ? s.e : s.g; return m ? { a: mApply(m, h.x, h.y), b: mApply(m, s.b.x, s.b.y) } : null; }
// nửa bề dày trung bình của lưỡi (px của hình mảnh)
function kbHalf(p) {
  if (KB.half.has(p.c)) return KB.half.get(p.c);
  const s = kcShaft(p), A = ppAlphaH(p); let n = 0; for (let i = 0; i < A.length; i++) if (A[i] > 40) n++;
  const v = Math.max(1, n / Math.max(1, Math.hypot(s.b.x - s.e.x, s.b.y - s.e.y)) / 2); KB.half.set(p.c, v); return v;
}
const kbD = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), kbMix = (p, q, u) => ({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u });
const kbSegMix = (P, Q, u) => ({ a: kbMix(P.a, Q.a, u), b: kbMix(P.b, Q.b, u) });
const kbLen = s => Math.max(1, kbD(s.a, s.b));
function kbFoot(p, s) { const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, u = clamp(((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / Math.max(1e-9, dx * dx + dy * dy), 0, 1), q = { x: s.a.x + dx * u, y: s.a.y + dy * u }; return { d: kbD(p, q), u, q }; }
// chỗ gần nhau nhất của 2 đoạn: d (0 = cắt nhau), s / t = vị trí trên mỗi đoạn, x / y = điểm giữa
function kbNear(P, Q) {
  const r = { x: P.b.x - P.a.x, y: P.b.y - P.a.y }, q = { x: Q.b.x - Q.a.x, y: Q.b.y - Q.a.y }, det = r.x * q.y - r.y * q.x, w = { x: Q.a.x - P.a.x, y: Q.a.y - P.a.y };
  if (Math.abs(det) > 1e-9) { const s = (w.x * q.y - w.y * q.x) / det, t = (w.x * r.y - w.y * r.x) / det; if (s >= 0 && s <= 1 && t >= 0 && t <= 1) return { d: 0, s, t, x: P.a.x + r.x * s, y: P.a.y + r.y * s }; }
  let best = null; const put = (d, s, t, p, k) => { if (!best || d < best.d) best = { d, s, t, x: (p.x + k.x) / 2, y: (p.y + k.y) / 2 }; };
  for (const [e, s] of [[P.a, 0], [P.b, 1]]) { const f = kbFoot(e, Q); put(f.d, s, f.u, e, f.q); }
  for (const [e, t] of [[Q.a, 0], [Q.b, 1]]) { const f = kbFoot(e, P); put(f.d, f.u, t, e, f.q); }
  return best;
}
// thời điểm sớm nhất u ∈ [0, 1] mà đoạn P0→P1 và Q0→Q1 (mỗi đầu mút đi thẳng đều) chạm nhau, null = không chạm
function kbCross(P0, P1, Q0, Q1) {
  if (kbNear(P0, Q0).d === 0) return 0;
  let best = null;
  for (const [A0, A1, B0, B1] of [[P0, P1, Q0, Q1], [Q0, Q1, P0, P1]]) for (const e of ['a', 'b']) {
    // cross(b − a, e − a) = 0 theo u
    const ax = B0.b.x - B0.a.x, ay = B0.b.y - B0.a.y, bx = B1.b.x - B1.a.x - ax, by = B1.b.y - B1.a.y - ay, cx = A0[e].x - B0.a.x, cy = A0[e].y - B0.a.y, dx = A1[e].x - B1.a.x - cx, dy = A1[e].y - B1.a.y - cy;
    const k0 = ax * cy - ay * cx, k1 = ax * dy + bx * cy - ay * dx - by * cx, k2 = bx * dy - by * dx, us = [];
    if (Math.abs(k2) < 1e-9) { if (Math.abs(k1) > 1e-9) us.push(-k0 / k1); } else { const D = k1 * k1 - 4 * k2 * k0; if (D >= 0) { const r = Math.sqrt(D); us.push((-k1 - r) / (2 * k2), (-k1 + r) / (2 * k2)); } }
    for (const u of us) { if (!(u >= 0 && u <= 1) || (best !== null && u >= best)) continue; const p = kbMix(A0[e], A1[e], u), f = kbFoot(p, kbSegMix(B0, B1, u)); if (f.d < 0.01) best = u; }
  }
  return best;
}
/* --- ai cầm, lớp sâu --- */
const kbRootOf = p => ppCharOf(p) || p.id;
// một người = một nhóm góc 🔄 (đổi góc nhân vật không thành người khác)
const kbWho = rid => { const r = ppPart(rid); return r && r.vw && r.vw.g ? 'g' + r.vw.g : rid; };
function kbHold(p, Z) {   // tay đang cầm p ở tư thế Z.P (đeo lưng, cắm đất = null)
  if (!tgOn(p, Z.P)) return null; const t = tgOf(p, Z.P), h = ppPart(t.id), q = Z.P[p.id];
  if (!h || (q && q.tgh && q.tgh.bk) || t.k !== 'both' || /^(torso|head|leg|shin)/.test(h.role || '')) return null;
  const rid = kbRootOf(h); return { id: h.id, rid, who: kbWho(rid) };
}
const kbHidden = (p, Z) => !wtShown(p, Z.P, Z.i) || !!(Z.P[kbRootOf(p)] || {}).h || (S.frames[Z.i].lip && S.frames[Z.i].lip.off && S.frames[Z.i].lip.off[kbRootOf(p)]) || !!(ppPart(kbRootOf(p)) || {}).lh;
// độ xa của người rid: {dep, tol} theo hướng nhìn trên 🏟 sân khấu, không có sân khấu thì nấc 🎥 Gần–Xa
function kbDepth(Z, rid) {
  if (Z.dep[rid]) return Z.dep[rid];
  const g = STG_ON.get(Z.M), d = g && g.get(rid), r = ppPart(rid);
  if (!d) return (Z.dep[rid] = { zd: (r && r.zd) || 0 });
  const dep = stgD() / d.s; return (Z.dep[rid] = { dep, tol: Math.max(bkDepTol(d.st, dep), FC_ZTOL * kbTall(Z, rid) / d.s) });
}
const kbTall = (Z, rid) => { return Z.tall[rid] || (Z.tall[rid] = Math.max(20, kcTall(S.frames[Z.i], rid))); };
// độ xa ở vị trí u (0 chuôi, 1 mũi) trên lưỡi: đòn 3D ghi hướng thật của vũ khí (key.wp) thì tính theo hướng đó
function kbBladeDepth(Z, p, H, u) {
  const base = kbDepth(Z, H.rid); if (base.dep === undefined) return base;
  if (!(p.id in Z.wd)) {
    Z.wd[p.id] = null; const f = S.frames[Z.i], g = H.who.slice(1), k = H.who[0] === 'g' && f.r3 && r3KeyOf(f, g), st = stgOf(f), hr = (ppPart(H.id) || {}).role || '';
    if (k && fgWpOk(k.wp) && k.wp.id === p.id && fgGOk(k.g) && st && /[LR]$/.test(hr)) {
      const grp = vwAll().find(q => String(q[0].vw.g) === g);
      if (grp) { const w = stgInv(st, k.x, k.y), h = f3Out({ X: w.X, Z: w.Z, yaw: k.yaw, s: k.s }, r3Fk(fgLen(grp), k.p).J['hand' + hr.slice(-1)], k.g.hp), l = k.wp.len * k.s, d = k.wp.dir; Z.wd[p.id] = [c3World(st, h.X, h.Z, h.H).dep, c3World(st, h.X + d[0] * l, h.Z + d[1] * l, h.H + d[2] * l).dep]; }
    }
  }
  const w = Z.wd[p.id]; return w ? { dep: lerp(w[0], w[1], u), tol: base.tol } : base;
}
function kbSameDepth(A, B, k = 1) { return A.dep !== undefined && B.dep !== undefined ? Math.abs(A.dep - B.dep) <= Math.max(A.tol, B.tol) * k : (A.zd || 0) === (B.zd || 0); }
/* --- lưỡi trong người --- */
function kbZone(p) { let g = 0, q = p; while (q && g++ < 12) { if (q.role === 'head' || q.role === 'eyes' || q.role === 'mouth') return 'head'; if (q.role) return q.role === 'torso' ? 'torso' : 'limb'; if (!q.parent) return 'torso'; q = ppPart(q.parent); } return 'limb'; }
function kbPeople(Z) {   // mọi người đang hiện: {rid, who, parts, box}
  if (Z.lazy.men) return Z.lazy.men; const by = new Map();
  for (const p of S.pp.parts) {
    const rid = kbRootOf(p), r = ppPart(rid); if (!r || r.prop || r.ob || r.bp || r.em || r.lh || !p.c || !Z.M[p.id]) continue;
    const q = Z.P[p.id]; if ((q && (q.h || q.ph)) || kbHidden(r, Z)) continue;
    if (!by.has(rid)) by.set(rid, { rid, who: kbWho(rid), parts: [], box: [Infinity, Infinity, -Infinity, -Infinity], n: lyrParts(rid).length });
    const im = ppImg(p, q), m = Z.M[p.id], b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of [[im.x, im.y], [im.x + im.c.width, im.y], [im.x, im.y + im.c.height], [im.x + im.c.width, im.y + im.c.height]]) { const w = mApply(m, x, y); b[0] = Math.min(b[0], w.x); b[1] = Math.min(b[1], w.y); b[2] = Math.max(b[2], w.x); b[3] = Math.max(b[3], w.y); }
    const o = by.get(rid); o.parts.push({ p, im, inv: mInv(m), b, zone: kbZone(p) }); o.box = [Math.min(o.box[0], b[0]), Math.min(o.box[1], b[1]), Math.max(o.box[2], b[2]), Math.max(o.box[3], b[3])];
  }
  // ảnh 1 mảnh không có vai trò (nền, đồ vật) không phải người
  return (Z.lazy.men = [...by.values()].filter(o => o.n > 1 || (ppPart(o.rid).role || ppPart(o.rid).sk || ppPart(o.rid).dv)));
}
function kbAt(pt, man) {   // mảnh của người này nằm dưới điểm pt (đầu trước, rồi thân, rồi tay chân)
  let hit = null;
  for (const o of man.parts) {
    if (pt.x < o.b[0] || pt.y < o.b[1] || pt.x > o.b[2] || pt.y > o.b[3]) continue;
    const l = mApply(o.inv, pt.x, pt.y), x = Math.floor(l.x - o.im.x), y = Math.floor(l.y - o.im.y), w = o.im.c.width; if (x < 0 || y < 0 || x >= w || y >= o.im.c.height || ppAlphaH(o.im.holder)[y * w + x] < 60) continue;
    if (o.zone === 'head') return o; if (!hit || (o.zone === 'torso' && hit.zone !== 'torso')) hit = o;
  }
  return hit;
}
const kbBoxHit = (s, b, m) => Math.max(s.a.x, s.b.x) >= b[0] - m && Math.min(s.a.x, s.b.x) <= b[2] + m && Math.max(s.a.y, s.b.y) >= b[1] - m && Math.min(s.a.y, s.b.y) <= b[3] + m;
// lưỡi nằm trong người ra sao: null = không chạm; {o: mảnh gần mũi nhất, x, y, u, head, torso: phần chiều dài trong đầu / thân, thru: mũi ló ra phía bên kia}
function kbInside(s, man) {
  if (!kbBoxHit(s, man.box, 0)) return null;
  const L = kbLen(s), n = clamp(Math.ceil(L / 5), 12, 90), r = { head: 0, torso: 0, o: null, first: 1 }; let hd = null, to = null;
  for (let k = n; k >= 0; k--) {
    const u = 0.1 + 0.9 * k / n, pt = kbMix(s.a, s.b, u), o = kbAt(pt, man); if (!o) continue;
    if (!r.o) Object.assign(r, { o, x: pt.x, y: pt.y, u });
    if (o.zone !== 'limb') { r[o.zone] += 0.9 / n; if (o.zone === 'head') hd = hd || { o, ...pt, u }; else to = to || { o, ...pt, u }; r.first = Math.min(r.first, u); }
  }
  if (!r.o) return null;
  r.core = hd || to; r.thru = !!(r.core && r.core.u < 0.96 && r.first > 0.14 && r.head + r.torso > 0.06); return r;
}
/* --- quét phim --- */
const kbKey = (a, b) => a + '|' + b;
const kbUser = (i, sec, key) => { for (const j of [i, i + 1, i - 1]) { const f = S.frames[j], v = f && f.kb && f.kb[sec] && f.kb[sec][key]; if (v) return v; } return null; };
const kbSigNow = () => wtSig() + JSON.stringify([S.frames.map(f => [f.kb, f.r3 && Object.values(f.r3).map(k => k && k.ev), f.scene]), S.pp ? S.pp.parts.map(p => [p.prop, p.role, p.vw && p.vw.g]) : 0]);
const kbJson = o => JSON.stringify(o, (k, x) => (x && typeof x === 'object' && (typeof x.getContext === 'function' || ArrayBuffer.isView(x)) ? 0 : x));
// quãng mũi đâm tới theo hướng lưỡi so với thân người cầm (px); lùi hay vung ngang = số nhỏ hoặc âm
function kbThrust(A, B, id, P0, P1) {
  const rid = P1.h.rid, r = ppPart(rid), a = A.M[rid], b = B.M[rid], L = kbLen(P1); if (P0.h.rid !== rid || !r || !a || !b || L < 1) return 0;
  const p = mApply(a, r.px, r.py), q = mApply(b, r.px, r.py), x = P1.b.x - P0.b.x - q.x + p.x, y = P1.b.y - P0.b.y - q.y + p.y, go = (x * (P1.b.x - P1.a.x) + y * (P1.b.y - P1.a.y)) / L; return go > 0.8 * Math.hypot(x, y) ? go : 0;
}
function kbScan() {
  if (!S.pp || !S.pp.parts.length || !kbWeapons().length) return { events: [], through: [] };
  const sig = kbSigNow(); if (KB.memo && KB.sig === sig) return KB.memo;
  const keep = zdCam; zdCam = null; let r; try { r = kbRun(); } finally { zdCam = keep; }
  KB.memo = r; KB.sig = sig; return r;
}
function kbRun() {
  const fst = frameStartTimes(), n = S.frames.length, ws = kbWeapons(), events = [], raw = [], touch = new Map(), swing = new Map(), done = new Map(), stop = new Map(), held = new Map(), lost = [];
  // tư thế ở phần u của frame i phụ thuộc 4 frame quanh nó: nhớ theo nội dung 4 frame đó, nên sửa 1 frame chỉ tính lại quanh đó
  const base = kbJson([S.pp.parts.map(p => [p.id, p.parent, p.px, p.py, p.ox, p.oy, p.c && p.c.width, p.tg, p.zd, p.lh, p.role, p.prop, p.al, p.vw && p.vw.g]), W, H]), old = KB.base === base ? KB.pose : new Map(), poses = new Map(); KB.base = base;
  const part = S.frames.map(f => kbJson([f.dur, f.pp, f.lip, f.ppKey, f.ppK, f.ppE, f.ppEase, f.r3]));
  const pose = (t, i) => {   // i = frame chứa giây t
    const key = Math.round((t - fst[i]) * 1e5) + '#' + [i - 1, i, i + 1, i + 2].map(k => part[clamp(k, 0, n - 1)]).join('#') + (i ? '' : '^') + (i > n - 3 ? '$' + (n - i) : ''); let z = old.get(key) || poses.get(key);
    if (!z) z = look({ ...wtPoseAt(t, fst), i, dep: {}, tall: {}, wd: {}, lazy: {} });
    poses.set(key, z); return { ...z, B: { ...z.B }, i, t };
  };
  const look = Z => { Z.B = {}; for (const p of ws) { if (kbHidden(p, Z)) continue; const h = kbHold(p, Z), s = h && kbBlade(p, Z.M); if (s && [s.a.x, s.a.y, s.b.x, s.b.y].every(Number.isFinite)) Z.B[p.id] = { ...s, h, r: kbHalf(p) * kcScaleOf(Z.M[p.id]) }; } return Z; };
  const add = (kind, t, o) => {   // giờ phim → frame + phần giây trong frame; sát đầu frame sau thì thuộc về frame đó
    let i = 0; while (i < n - 1 && t >= fst[i + 1] - 0.002) i++;
    const e = { id: '', kind, i, fid: S.frames[i].id, dt: Math.max(0, Math.round((t - fst[i]) * 1000) / 1000), t, ...o, x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10 };
    const u = kbUser(i, 'k', e.key); e.auto = kind; if (u) { e.set = 1; e.kind = u; } e.id = e.fid + '|' + e.key; events.push(e); return e;
  };
  const flushSwing = (id, w) => {
    swing.delete(id); const { near, t1 } = w; if (!near || (done.get(id) || -9) >= w.t0 - 0.6) return;
    if (near.d <= KB_NEAR) lost.push([id, w.t0, t1, near, w.by]);
  };
  let Z0 = pose(0, 0);
  const start = Z => { touch.clear(); held.clear(); for (const [k, w] of [...swing]) flushSwing(k, w); step(Z, Z, 0, true); };
  // một bước nhỏ A → B (đầu mút lưỡi đi thẳng đều); init = chỉ ghi nhận trạng thái ban đầu
  const step = (A, B, dt, init) => {
    const ids = Object.keys(B.B).filter(k => A.B[k] && A.B[k].h.who === B.B[k].h.who);
    for (let x = 0; x < ids.length; x++) for (let y = x + 1; y < ids.length; y++) {
      const a = ids[x], b = ids[y], P0 = A.B[a], P1 = B.B[a], Q0 = A.B[b], Q1 = B.B[b], key = kbKey(a, b); if (P1.h.who === Q1.h.who) continue;
      const r = P1.r + Q1.r, st = touch.get(key), end = kbNear(P1, Q1);
      // 🦶 đúng nhịp đỡ đã dựng: hai lưỡi có thể đã sát nhau từ lúc vào đòn, cú va vẫn tính ở nhịp này (chỉ khi chúng đang chạm nhau thật)
      const cl = !init && Math.abs(B.t - fst[B.i]) < 1e-6 && end.d <= 2 * r + 4 && kbClash(S.frames[B.i], a, b);
      if (cl && kbSameDepth(kbBladeDepth(B, ppPart(a), P1.h, end.s), kbBladeDepth(B, ppPart(b), Q1.h, end.t))) {
        for (let j = events.length - 1; j >= 0; j--) if (events[j].key === key && events[j].kind === 'block' && B.t - events[j].t < 0.2) events.splice(j, 1);
        const me = cl === a, e = add('block', B.t, { a: cl, by: (me ? P1 : Q1).h.rid, b: me ? b : a, to: (me ? Q1 : P1).h.rid, x: end.x, y: end.y, power: 1, key }); touch.set(key, 1); if (e.kind === 'block') for (const w of [a, b]) { done.set(w, B.t); stop.set(w, B.t); } continue;
      }
      if (st) { if (end.d > 2 * r + 4 && kbCross(P0, P1, Q0, Q1) === null) touch.delete(key); continue; }
      let u = null; if (init) u = end.d <= r ? 1 : null; else { u = kbCross(P0, P1, Q0, Q1); if (u === null && end.d <= r) u = 1; }
      if (u === null) continue;
      if (!init) { let lo = 0, hi = u; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (kbNear(kbSegMix(P0, P1, m), kbSegMix(Q0, Q1, m)).d <= r) hi = m; else lo = m; } u = hi; }
      touch.set(key, 1); if (init) continue;
      const c = kbNear(kbSegMix(P0, P1, u), kbSegMix(Q0, Q1, u)), dp = (q0, q1, s) => { const f = kbMix(q0.a, q0.b, s), g = kbMix(q1.a, q1.b, s); return { x: g.x - f.x, y: g.y - f.y }; }, v0 = dp(P0, P1, c.s), v1 = dp(Q0, Q1, c.t);
      const tall = Math.max(kbTall(B, P1.h.rid), kbTall(B, Q1.h.rid)), v = Math.hypot(v0.x - v1.x, v0.y - v1.y) / Math.max(1e-4, dt) / tall, t = A.t + dt * u; if (v < KB_REST) continue;
      const fast = Math.hypot(v0.x, v0.y) >= Math.hypot(v1.x, v1.y), same = kbSameDepth(kbBladeDepth(B, ppPart(a), P1.h, c.s), kbBladeDepth(B, ppPart(b), Q1.h, c.t));
      const e = add(same ? 'block' : 'pass', t, { a: fast ? a : b, by: (fast ? P1 : Q1).h.rid, b: fast ? b : a, to: (fast ? Q1 : P1).h.rid, x: c.x, y: c.y, power: clamp(0.3 + v / 12, 0.3, 1), key }); if (e.kind === 'block') { done.set(a, t); done.set(b, t); stop.set(a, t); stop.set(b, t); }
    }
    for (const id of ids) {
      const P0 = A.B[id], P1 = B.B[id];
      const tall = kbTall(B, P1.h.rid), v = init ? 0 : kbD(P0.b, P1.b) / Math.max(1e-4, dt) / tall; let near = null;
      for (const man of kbPeople(B)) {
        const own = man.who === P1.h.who, key = kbKey(id, man.who), r = kbInside(P1, man), deep = (u, k) => own || kbSameDepth(kbBladeDepth(B, ppPart(id), P1.h, u), kbDepth(B, man.rid), k), same = deep(r ? r.u : 0.8);
        if (!own && same) { const q = kbBoxGap(P1, man.box), d = r ? 0 : q.d / tall; if (!near || d < near.d) near = { d, t: B.t, rid: man.rid, x: q.x, y: q.y }; }
        if (r && r.core && deep(r.core.u, 0.5)) raw.push({ i: B.i, staff: ppPart(id).prop.k === 'staff', id, own, man, key, r, v, by: P1.h.rid });
        if (own) continue;
        if (!r) { touch.delete(key); held.delete(key); continue; }
        if (touch.get(key)) continue;
        // vừa bị đỡ: chờ 0,12 giây, lưỡi còn đi tiếp vào người (hoặc 🥋 dựng là đòn trúng) mới là trúng, tính từ lúc chạm
        const now = held.get(key) || { t: B.t, v, r, same };
        if (!init && same && B.t - (stop.get(id) ?? -9) < 0.12 && !kbMeant(B.i - 2, B.i + 2, P1.h.rid, man.who)) { held.set(key, now); continue; }
        touch.set(key, 1); held.delete(key);
        if (init || now.v < (now.same ? KB_REST : KB_PASS) || now.t - (done.get(key) ?? -9) < 0.25) continue;   // lướt qua khe tay chân = vẫn một cú
        done.set(key, now.t);
        const e = add(now.same ? 'hit' : 'pass', now.t, { a: id, by: P1.h.rid, b: now.r.o.p.id, to: man.rid, x: now.r.x, y: now.r.y, power: clamp(0.3 + now.v / 12, 0.3, 1), key }); if (e.kind === 'hit') done.set(id, e.t);
      }
      const w = swing.get(id);
      if (v >= KB_SWING || !init && kbThrust(A, B, id, P0, P1) / Math.max(1e-4, dt) / tall >= KB_THRUST) { if (!w) swing.set(id, { t0: A.t, t1: B.t, by: P1.h.rid, near }); else { w.t1 = B.t; if (near && (!w.near || near.d < w.near.d)) w.near = near; } } else if (w && B.t - w.t1 > 0.2) flushSwing(id, w);
    }
    for (const [id, w] of [...swing]) if (!B.B[id]) flushSwing(id, w);
  };
  start(Z0);
  for (let i = 0; i < n - 1; i++) {
    const t1 = fst[i + 1], Z1 = pose(t1, i + 1);
    if (S.frames[i + 1].scene) { start(Z1); Z0 = Z1; continue; }
    const ids = Object.keys(Z1.B).filter(k => Z0.B[k]); let D = 0, turn = 0, L = Infinity;
    for (const k of ids) { const a = Z0.B[k], b = Z1.B[k]; D = Math.max(D, kbD(a.a, b.a), kbD(a.b, b.b)); L = Math.min(L, kbLen(b)); turn = Math.max(turn, Math.abs(wrapRad(Math.atan2(a.b.y - a.a.y, a.b.x - a.a.x) - Math.atan2(b.b.y - b.a.y, b.b.x - b.a.x)))); }
    // người đặt sang chỗ khác có chủ ý (nhảy chỗ, không trượt): không có quãng chuyển động để xét
    if (ids.some(k => Z0.B[k].h.who === Z1.B[k].h.who && Z0.B[k].h.rid === Z1.B[k].h.rid && ppSnapChar(i, S.frames[i + 1], Z1.B[k].h.rid))) { start(Z1); Z0 = Z1; continue; }
    const T = Math.min(Math.max(0.001, S.frames[i].dur / 1000), 0.16), m = !ids.length || (D < 1 && turn < 0.01) ? 1 : clamp(Math.ceil(Math.max(D / (0.14 * L), turn / 0.15)), 2, 20), Zs = [];
    // có ai ở gần thì mới lấy tư thế ở giữa (đắt), không thì 2 đầu là đủ
    const near = m > 1 && ids.some(k => { const b = Z1.B[k], a = Z0.B[k], hull = { a: { x: Math.min(a.a.x, a.b.x, b.a.x, b.b.x), y: Math.min(a.a.y, a.b.y, b.a.y, b.b.y) }, b: { x: Math.max(a.a.x, a.b.x, b.a.x, b.b.x), y: Math.max(a.a.y, a.b.y, b.a.y, b.b.y) } }, g = 0.4 * kbLen(b); return ids.some(q => q !== k && Z1.B[q].h.who !== b.h.who && [Z0.B[q], Z1.B[q]].some(s => kbBoxHit(hull, [Math.min(s.a.x, s.b.x), Math.min(s.a.y, s.b.y), Math.max(s.a.x, s.b.x), Math.max(s.a.y, s.b.y)], g + D))) || [...kbPeople(Z0), ...kbPeople(Z1)].some(o => o.who !== b.h.who && kbBoxHit(hull, o.box, g)); });
    if (near) for (let k = 1; k < m; k++) Zs.push(pose(t1 - T * (1 - k / m), i));
    // chỗ tư thế không trôi mượt tới frame sau (đổi góc nhân vật, khớp nhảy > 150°): lưỡi đi thẳng đều giữa 2 hình
    if (Zs.length) for (const k of ids) { const seq = [Z0, ...Zs, Z1].map(z => z.B[k]); if (seq.some(s => !s)) continue; const g = seq.slice(1).map((s, j) => Math.max(kbD(s.a, seq[j].a), kbD(s.b, seq[j].b))), last = g.pop(); if (last > 0.3 * L && last > 3 * Math.max(...g)) Zs.forEach((z, j) => { z.B[k] = { ...z.B[k], ...kbSwingMix(Z0.B[k], Z1.B[k], (j + 1) / m), h: Z1.B[k].h }; }); }
    let A = Z0, ta = t1 - T; for (const B of [...Zs, Z1]) { step({ ...A, t: ta }, B, B.t - ta, false); A = B; ta = B.t; }
    Z0 = Z1;
  }
  for (const [k, w] of [...swing]) flushSwing(k, w);
  // hụt = cả cú vung (và lúc ngay sau) không chạm gì; lấy đà rồi mới chạm thì không phải hụt
  const real = [...events]; let q = null; for (const [id, t0, t1, near, by] of lost.sort((a, b) => a[1] - b[1])) if (!(q && q.a === id && near.t - q.t < 0.35) && !real.some(e => (e.a === id || e.b === id) && e.t >= t0 - 0.1 && e.t <= t1 + 0.35)) q = add('miss', near.t, { a: id, by, b: null, to: near.rid, x: near.x, y: near.y, power: 0, key: kbKey(id, kbWho(near.rid)) });
  events.sort((a, b) => a.t - b.t); KB.pose = poses;
  return { events, through: kbWarn(raw) };
}
// lưỡi giữa 2 hình khi không có tư thế ở giữa: chuôi đi thẳng, hướng xoay đường ngắn, độ dài trôi đều
function kbSwingMix(P, Q, u) { const a = kbMix(P.a, Q.a, u), g0 = Math.atan2(P.b.y - P.a.y, P.b.x - P.a.x), g = g0 + wrapRad(Math.atan2(Q.b.y - Q.a.y, Q.b.x - Q.a.x) - g0) * u, l = lerp(kbLen(P), kbLen(Q), u); return { a, b: { x: a.x + Math.cos(g) * l, y: a.y + Math.sin(g) * l } }; }
function kbBoxGap(s, b) { let best = { d: Infinity }; for (const u of [0.3, 0.5, 0.75, 1]) { const p = kbMix(s.a, s.b, u), x = clamp(p.x, b[0], b[2]), y = clamp(p.y, b[1], b[3]), d = Math.hypot(p.x - x, p.y - y); if (d < best.d) best = { d, x: (p.x + x) / 2, y: (p.y + y) / 2 }; } return best; }
/* --- cảnh báo xuyên người: gộp các mẫu liền nhau thành 1 lần, rồi trả từng frame ---
   Người kia: mũi ló ra phía bên kia đầu / thân, hoặc chạm đầu / thân mà không phải cú vung. Người cầm: chỉ khi lưỡi cắt hẳn qua ĐẦU của chính họ
   (đưa kiếm ngang thân là bình thường; gậy dài cầm giữa thân luôn đi ngang trước người nên không xét). Đòn trúng do 🥋 / 🦶 dựng = có chủ ý */
// frame f là nhịp đỡ bằng vũ khí a × b của 🦶: trả id vũ khí người đánh
const kbClash = (f, a, b) => { for (const k of Object.values(f.r3 || {})) { const e = k && k.ev; if (rjObj(e) && e.kind === 'block' && ((e.weaponId === a && e.targetWeaponId === b) || (e.weaponId === b && e.targetWeaponId === a))) return e.weaponId; } return null; };
function kbMeant(a, b, by, who) {   // frame a…b có đòn trúng do 🥋 / 🦶 dựng từ người by vào người who
  const me = kbWho(by), key = me + '>' + who;
  for (let j = Math.max(0, a); j <= Math.min(S.frames.length - 1, b); j++) { const f = S.frames[j], k = f.r3 && f.r3[me.slice(1)]; if ((f.kb && f.kb.hit && f.kb.hit[key]) || (k && rjObj(k.ev) && k.ev.kind === 'hit' && String(k.ev.g) === who.slice(1))) return true; }
  return false;
}
function kbWarn(raw) {
  const runs = [], last = new Map();
  for (const q of raw) {
    const zone = q.r.head > 0 ? 'head' : 'torso', bad = q.own ? !q.staff && q.r.thru && zone === 'head' && q.r.head > 0.08 : q.r.thru || q.v < KB_REST * 2; if (!bad) continue;
    const k = q.key + ':' + zone; let R = last.get(k); if (!R || q.i - R.i1 > 1) { R = { key: k, zone, q, i0: q.i, i1: q.i, by: new Map() }; runs.push(R); last.set(k, R); }
    R.i1 = Math.max(R.i1, q.i); const o = R.by.get(q.i), size = q.r.head + q.r.torso; if (!o || size > o.size) R.by.set(q.i, { size, q });
  }
  const out = [];
  for (const R of runs) {
    const { q } = R; if (!q.own && kbMeant(R.i0 - 3, R.i1 + 3, q.by, q.man.who)) continue;
    const w = ppPart(q.id), name = q.own ? 'chính người cầm' : lyrName(ppPart(q.man.rid));
    for (const [i, o] of [...R.by].sort((a, b) => a[0] - b[0])) { const f = S.frames[i], c = o.q.r.core; out.push({ i, fid: f.id, propId: q.id, targetRootId: o.q.man.rid, targetPartId: c.o.p.id, kind: R.zone, own: q.own, x: Math.round(c.x), y: Math.round(c.y), msg: `${lyrName(w)} đi qua ${R.zone === 'head' ? 'đầu' : 'thân'} ${name}`, ok: !!(f.kb && f.kb.ok && f.kb.ok[R.key]), key: R.key, from: R.i0, to: R.i1 }); }
  }
  return out.sort((a, b) => a.i - b.i);
}
// frame (chỉ số) → các chỗ xuyên người; dùng chung cho 🔎 Kiểm tra chuyển động và ✅ trước khi xuất
function kbThrough(idx) { const set = idx ? new Set(idx) : null; return kbScan().through.filter(w => !set || set.has(w.i)); }
/* --- quyết định của người dùng (1 bước hoàn tác) --- */
function kbPut(f, sec, key, v) { const kb = { ...(f.kb || {}) }, o = { ...(kb[sec] || {}) }; if (v) o[key] = v; else delete o[key]; if (Object.keys(o).length) kb[sec] = o; else delete kb[sec]; f.kb = Object.keys(kb).length ? kb : undefined; f.ver++; }
async function kbMarkOk(w, on = true) { await ppSnapStep(() => { for (const q of kbScan().through) if (q.key === w.key && q.from === w.from) kbPut(S.frames[q.i], 'ok', w.key, on ? 1 : 0); }); }
async function kbSetKind(e, kind) { await ppSnapStep(() => { for (const j of [e.i - 1, e.i, e.i + 1]) if (S.frames[j]) kbPut(S.frames[j], 'k', e.key, 0); if (kind && kind !== e.auto) kbPut(S.frames[e.i], 'k', e.key, kind); if (S.audio && S.audio.sfx && S.audio.sfx.some(c => c.kb)) kbPutFx(Math.max(0, e.i - 1), e.i + 1); }); }
// đòn trúng bằng vũ khí do biên đạo dựng (sự kiện chung của 🥋): không phải xuyên người ngoài ý
function kbDeclare(events) { for (const e of events) { if (e.kind !== 'hit' || !e.actorId || !e.targetId) continue; const f = S.frames.find(q => q.id === e.frameId); if (f) kbPut(f, 'hit', kbWho(e.actorId) + '>' + kbWho(e.targetId), 1); } }
/* --- ✨ tia lửa + tiếng kim loại --- */
const kbPair = (c, e) => (c.kb.a === e.a && c.kb.b === e.b) || (c.kb.a === e.b && c.kb.b === e.a);
const kbHits = r => rxNoSteel(r.events.filter(e => e.kind === 'block' && e.b));   // 🥢 ngón tay giữ kiếm: không tính là thép chạm thép (hit-choice.js)
// va chạm thật ứng với đoạn tiếng c (null = hai lưỡi không còn chạm nhau ở đó)
function kbLive(c, T) {
  if (!c.kb) return null; const t = clipStart(c, 'sfx', T); if (t == null) return null;
  let v = S.frames.length; for (const f of S.frames) v += f.ver; const now = performance.now();
  if (!KB.memo || v !== KB.ver || now - KB.at > 400) { kbScan(); KB.ver = v; KB.at = now; }   // lúc phát: không so lại cả phim ở từng hình
  let best = null; for (const e of kbHits(KB.memo || { events: [] })) { const d = Math.abs(e.t - t); if (d <= KB_LIVE && kbPair(c, e) && (!best || d < Math.abs(best.t - t))) best = e; } return best;
}
// đặt / dời / bỏ đoạn tiếng cho đúng các va chạm trong frame a…b. drop = id tiếng đỡ thường nhường chỗ cho tiếng kim loại
function kbPutFx(a = 0, b = S.frames.length - 1, drop = null, dry = false) {   // dry = chỉ đếm
  const hits = kbHits(kbScan()).filter(e => e.i >= a && e.i <= b), T = frameStartTimes(), all = (S.audio && S.audio.sfx) || [], used = new Set(), out = [], n = { added: 0, removed: 0, kept: 0, moved: 0 };
  for (const c of all) {
    if (!c.kb) { if (!(drop && drop.has(c.id) && hits.some(e => Math.abs(e.t - (clipStart(c, 'sfx', T) ?? -9)) < 0.15))) out.push(c); continue; }
    const i = S.frames.findIndex(f => f.id === c.frameId); if (i >= 0 && (i < a || i > b)) { out.push(c); continue; }
    const t = clipStart(c, 'sfx', T), e = t == null ? null : hits.find(q => !used.has(q) && kbPair(c, q) && Math.abs(q.t - t) <= KB_LIVE); if (!e) { n.removed++; continue; }
    used.add(e); n.kept++; if (c.frameId !== e.fid || c.dt !== e.dt) n.moved++; out.push({ ...c, frameId: e.fid, dt: e.dt });
  }
  for (const e of hits) if (!used.has(e)) { n.added++; out.push({ id: newId(), frameId: e.fid, dt: e.dt, kind: 'kxclang', kx: 'weapon', vol: Math.round((0.5 + 0.4 * e.power) * 100) / 100, kb: { a: e.a, b: e.b } }); }
  if (!dry && (n.added || n.removed || n.moved || out.length !== all.length)) S.audio = { ...(S.audio || {}), sfx: out }; return n;
}
async function kbSync() { let r = kbPutFx(0, S.frames.length - 1, null, true); if (!(r.added || r.removed || r.moved)) return r;   // đã đúng chỗ: không thêm bước hoàn tác trống
  await ppSnapStep(() => { r = kbPutFx(); }); if (typeof atlDraw === 'function') atlDraw(); return r; }
// vẽ trong camera, theo giờ phim, ở đúng chỗ hai lưỡi đang chạm (tính lại, không dùng toạ độ cũ)
function kbDraw(ctx, i, tIn) {
  const L = S.audio && S.audio.sfx; if (!L || !L.some(c => c.kb)) return; const T = frameStartTimes(), tau = T[i] + (tIn || 0), D = 0.24;
  for (const c of L) {
    if (!c.kb) continue; const t0 = clipStart(c, 'sfx', T); if (t0 == null || tau < t0 - 1e-6 || tau >= t0 + D || S.frames.slice(S.frames.findIndex(f => f.id === c.frameId) + 1, i + 1).some(f => f.scene)) continue;
    const e = kbLive(c, T); if (!e) continue; const q = (tau - t0) / D, pw = e.power, R = Math.min(W, H) * (0.05 + 0.1 * q) * (0.6 + pw), h = kxHash(c.id);
    ctx.save(); ctx.translate(e.x, e.y); ctx.lineCap = 'round'; ctx.globalAlpha = 1 - q;
    for (let j = 0; j < 14; j++) { const a = ((h >>> (j % 24)) % 97) / 97 * 0.5 + j / 14 * Math.PI * 2, k = 0.65 + ((h >>> (j % 19)) % 11) / 16, r0 = R * (0.25 + 0.6 * q) * k, r1 = R * k, g = 0.35 * R * q * q; ctx.strokeStyle = j % 3 ? '#ffd76a' : '#fff6d0'; ctx.lineWidth = Math.max(1.5, Math.min(W, H) / 320) * (1 - 0.5 * q); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 + g); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 + g); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R * 0.22 * (1 - q), 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
}
/* --- hai mốc + xoay tay --- */
// mk = {h: [u, v], t: [u, v]} (0..1 theo hình). seat: đang cầm thì chuôi mới nằm đúng chỗ chuôi cũ trong tay, ở mọi frame
async function kbSetMarks(p, mk, seat = true) {
  const w = p.c.width, h = p.c.height, had = prOf(p), old = had ? kcGripLocal(p) : null, g = { x: clamp(mk.h[0], 0, 1), y: clamp(mk.h[1], 0, 1) }, t = { x: clamp(mk.t[0], 0, 1), y: clamp(mk.t[1], 0, 1) };
  if (Math.hypot((t.x - g.x) * w, (t.y - g.y) * h) < 4) return false;
  await ppSnapStep(() => {
    p.prop = { ...(p.prop || { k: 'custom' }), g, t, a: Math.atan2((t.y - g.y) * h, (t.x - g.x) * w) / DEG, up: 0 };
    if (seat && old) { const n = kcGripLocal(p), mv = rel => mMul(rel, mT(old.x - n.x, old.y - n.y)); if (p.tg && p.tg.k === 'both') p.tg = { ...p.tg, rel: mv(p.tg.rel) }; for (const f of S.frames) { const q = f.pp && f.pp[p.id]; if (q && q.tgh && q.tgh.rel) q.tgh = { ...q.tgh, rel: mv(q.tgh.rel) }; } }
    if (p.wt) p.wt = { ...p.wt, a: [lerp(g.x, t.x, 0.45), lerp(g.y, t.y, 0.45)], b: [t.x, t.y] };   // vệt sáng đi theo mũi mới
    S.frames.forEach(f => { f.ver++; f.playKey = ''; });
  }); return true;
}
// xoay thêm d độ quanh chuôi (chỉ khi người dùng bấm). tw nhớ tổng góc đã xoay tay, để đòn 3D dựng lại góc máy không xoá mất
function kbTwist(p, tgh, d) { const g = kcGripLocal(p); return { ...tgh, rel: mMul(tgh.rel, mMul(mMul(mT(g.x, g.y), mR(d * DEG)), mT(-g.x, -g.y))), tw: Math.round(((tgh.tw || 0) + d) * 100) / 100 }; }
const kbTghOf = (p, q) => (q && q.tgh ? q.tgh : p.tg && p.tg.k === 'both' ? { id: p.tg.id, rel: p.tg.rel.slice() } : null);
async function kbTurn(p, a, b, deg) {   // frame a…b xoay đủ, 1 frame mỗi đầu xoay một nửa cho khỏi giật
  await ppSnapStep(() => { for (let i = Math.max(0, a - 1); i <= Math.min(S.frames.length - 1, b + 1); i++) { const f = S.frames[i], h = kcHolder(f, p.id); if (!h || h.bk) continue; if ((i < a && f.scene === undefined && S.frames[a].scene) || (i > b && f.scene)) continue; const q = ppQ(f, p.id); q.tgh = kbTwist(p, kbTghOf(p, q), i < a || i > b ? deg / 2 : deg); kcKey(f, p.id); } });
}
// 🥋 gọi sau khi trận đã dựng xong (tư thế cuối cùng): ghi đòn trúng có chủ ý, đặt tia lửa + tiếng kim loại ở chỗ chạm thật
function kbFight(events, a, b, drop) { if (!kbWeapons().length) return; kbDeclare(events.filter(e => e.blade)); kbPutFx(a, b, drop); }
