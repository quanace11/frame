/* ===== 🥋 Đánh nhau 3D: 2 nhân vật có 🧊 Xương 3D đánh nhau trong không gian sân khấu (docs/danh-nhau-3d.md) =====
   Mỗi lượt = 1 đòn (F3_ATK) + 1 phản ứng (F3_RE). Mọi thứ tính trong toạ độ thế giới của 🏟 sân khấu (X, Z, H px) TRƯỚC khi chiếu:
   - tầm đánh: tay / chân với tới đúng điểm trên người kia bằng IK 3D (r3Ik), xa thì bước tới, gần quá thì bước lùi;
   - bàn chân trụ đứng yên trên sàn, mỗi lần chỉ nhấc 1 chân; hông tự hạ khi 2 chân dang rộng;
   - lúc chạm, key có c = {l: khớp đánh, g: nhóm kia, j: khớp bị chạm, r: bán kính}: f3Touch chỉnh lại tay / chân trên HÌNH VẼ 2D để
     nắm tay nằm đúng mép hình người kia, ở góc hình và góc máy nào cũng vậy (camera đổi thì tính lại).
   Kết quả = keyframe 3D thường (f.r3) cho cả 2 người + tiếng, rung, chớp; 1 bước hoàn tác. f3Apply trả sự kiện + số đo từng cú chạm. */
// đòn: tên, khớp đánh, chỗ nhắm mặc định, lực, dáng lấy đà / lúc chạm (thân + tay), hạ hông, quay hông thêm (độ)
const F3_ATK = {
  jab: { name: '👊 Đấm thẳng', limb: 'handL', aim: 'head', pow: 0.6, wind: { turn: 8, armFwdL: 30, elbowL: 130 }, hit: { turn: -30, lean: 8 }, push: 0.05 },
  cross: { name: '👊 Đấm mạnh', limb: 'handR', aim: 'head', pow: 0.85, wind: { turn: -34, lean: 2, armFwdR: 8, armOutR: 26, elbowR: 128 }, hit: { turn: 30, lean: 13 }, push: 0.1 },
  body: { name: '🤛 Đấm bụng', limb: 'handR', aim: 'belly', pow: 0.8, wind: { turn: -34, lean: 14, armFwdR: -8, armOutR: 18, elbowR: 110 }, hit: { turn: 30, lean: 20 }, push: 0.1, drop: 0.06 },
  palm: { name: '🖐 Chưởng đôi', limb: 'handR', both: 1, aim: 'chest', pow: 1, wind: { lean: -4, armFwdL: -5, armOutL: 24, elbowL: 125, armFwdR: -5, armOutR: 24, elbowR: 125 }, hit: { lean: 14, handL: -60, handR: -60 }, push: 0.12, drop: 0.03 },
  front: { name: '🦵 Đá thẳng', limb: 'ankleR', aim: 'chest', pow: 0.9, wind: { hipLean: -6, lean: 8 }, hit: { hipLean: -20, lean: 8, armFwdR: -20, armOutR: 30, elbowR: 40 }, push: 0.02, foot: -50 },
  round: { name: '🌀 Đá vòng', limb: 'ankleR', aim: 'head', pow: 1, wind: { hipSide: -8, turn: -14 }, hit: { hipSide: -34, hipLean: -6, side: 6, armFwdR: -35, armOutR: 35, elbowR: 20 }, push: 0.02, foot: 40, dyaw: 62 },
  low: { name: '🦶 Đá thấp', limb: 'ankleR', aim: 'leg', pow: 0.65, wind: { turn: -10, lean: 6 }, hit: { hipLean: -8, lean: 10, armFwdR: -20, armOutR: 25, elbowR: 50 }, push: 0.02, drop: 0.05, dyaw: 24, foot: 10 },
};
const F3_RE = { hit: '💥 Trúng đòn', block: '🛡 Đỡ', dodge: '💨 Né', fall: '😵 Té ngã' };
const F3_AIM = { auto: '🎯 Theo đòn', head: '🎯 Mặt', chest: '🎯 Ngực', belly: '🎯 Bụng', leg: '🎯 Chân' };
const F3_J = { head: 'head', chest: 'chest', belly: 'spine', leg: 'kneeL' }, F3_R = { head: 0.85, chest: 0.075, belly: 0.075, leg: 0.045, arm: 0.03 };   // head = × L.head
const F3_SPD = { slow: ['🐢 Chậm', 120], normal: ['Vừa', 83], fast: ['⚡ Nhanh', 58] };
const F3_CAM = { none: '⏺ Giữ máy', orbit: '🔄 Bay quanh', cuts: '🎬 Đổi góc mỗi lượt' };
const F3_TPL = {
  duel: ['Đấm – đỡ – đá', [['a', 'jab', 'block'], ['a', 'cross', 'hit'], ['b', 'front', 'dodge'], ['a', 'round', 'hit']]],
  counter: ['Né rồi phản đòn', [['a', 'cross', 'dodge'], ['b', 'body', 'hit'], ['b', 'low', 'hit'], ['b', 'palm', 'fall']]],
  finish: ['Hạ gục', [['a', 'low', 'hit'], ['a', 'jab', 'hit'], ['a', 'round', 'fall']]],
};
const F3_GUARD = { lean: 7, turn: -14, armFwdL: 58, armOutL: 8, elbowL: 98, armFwdR: 34, armOutR: 14, elbowR: 98 };
const F3_LIE = { hipLean: -84, lean: 4, headNod: -8, armOutL: 58, armOutR: 66, elbowL: 24, elbowR: 14, legFwdL: 6, legFwdR: 26, legOutL: 12, legOutR: 10, kneeL: 8, kneeR: 52, footL: -40, footR: -20 };
const F3_FALL = { hipLean: -46, lean: 10, headNod: 20, armFwdL: 82, armFwdR: 70, armOutL: 24, armOutR: 26, elbowL: 26, elbowR: 20, legFwdL: 74, legFwdR: 48, kneeL: 34, kneeR: 44, footL: -20, footR: -10 };
const f3Ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, f3PMix = (A, B, t) => r3Clean(Object.fromEntries(R3_DOF.map(d => [d.id, lerp(A[d.id] || 0, B[d.id] || 0, t)])));
const f3Legless = p => { const o = {}; for (const k in p) if (!/^(leg|knee|foot)/.test(k)) o[k] = p[k]; return o; };

/* --- người trong thế giới: a = {L, s, X, Z, yaw} --- */
const f3Out = (a, v, hh) => { const q = r3Proj(v, a.yaw); return { X: a.X + q.x * a.s, Z: a.Z - q.z * a.s, H: (hh - q.y) * a.s }; };                                  // điểm nhân vật → thế giới (hh = cao hông)
const f3In = (a, w, hh) => r3Unproj({ x: (w.X - a.X) / a.s, y: hh - w.H / a.s, z: -(w.Z - a.Z) / a.s }, a.yaw);
const f3Face = (a, b) => Math.atan2(b.X - a.X, -(b.Z - a.Z)) / DEG, f3Near = (v, o) => v + 360 * Math.round((o - v) / 360);
const f3Foot = (a, s) => f3Out(a, r3V(s === 'R' ? 0.075 : -0.06, 0, s === 'R' ? -0.17 : 0.17), 0);                                                                   // chỗ bàn chân lúc thủ thế: chân trái trước
const f3Hip = a => { const l = (a.L.thigh + a.L.shin) * 0.965; return Math.sqrt(l * l - 0.17 * 0.17); };
const f3Dir = yaw => ({ X: Math.sin(yaw * DEG), Z: -Math.cos(yaw * DEG) });
// dáng + cao hông khi 2 cổ chân ở feet (thế giới). Không với tới thì hạ hông
function f3Stand(a, p, feet, drop = 0, pole) {
  let hh = f3Hip(a) - drop, q = p; for (let n = 0; n < 14; n++) { q = f3Legless(p); let ok = true; for (const s of ['L', 'R']) { const R = r3Ik(a.L, q, 'ankle' + s, f3In(a, feet[s], hh), pole && pole.s === s ? pole.at : undefined); q = { ...R.pose, ['foot' + s]: feet[s].pitch || 0 }; if (!R.reached && !feet[s].free) ok = false; } if (ok) break; hh -= 0.018; }
  return { p: r3Clean(q), hh };
}
// đưa nắm tay / cổ chân tới điểm w; trả dáng mới
function f3Reach(a, p, hh, limb, w) {
  if (limb.startsWith('ankle')) return r3Ik(a.L, p, limb, f3In(a, w, hh)).pose; const s = limb.slice(-1), t = f3In(a, w, hh); let q = p, aim = t;
  for (let n = 0; n < 5; n++) { const sh = r3Fk(a.L, q).J['shoulder' + s]; q = r3Ik(a.L, q, 'wrist' + s, n ? aim : r3Add(aim, r3Unit(r3Add(aim, sh, -1)), -a.L.hand)).pose; const F = r3Fk(a.L, q).J, e = r3Add(t, F['hand' + s], -1); if (r3Len(e) < 0.002) break; aim = r3Add(F['wrist' + s], e); }
  return q;
}
const f3Rad = (b, z) => (z === 'head' ? b.L.head * F3_R.head : F3_R[z]) * b.s;

// đánh nhóm: chỗ đứng đánh vướng người thứ ba (avoid = chỗ đứng của họ) thì vòng sang bên, ít nhất có thể. null = không vướng
function f3Clear(a, foe, want, avoid) {
  if (!avoid || !avoid.length) return null; const base = f3Face(a, foe), off = (p, q) => Math.hypot(p.X - q.X, p.Z - q.Z) / a.s, way = (p, q) => { const dx = p.X - a.X, dz = p.Z - a.Z, t = clamp(((q.X - a.X) * dx + (q.Z - a.Z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return off({ X: a.X + dx * t, Z: a.Z + dz * t }, q); };
  let best = null; for (let n = 0; n <= 20; n++) { const deg = Math.ceil(n / 2) * 12 * (n % 2 ? 1 : -1), D = f3Dir(base + deg), p = { X: foe.X - D.X * want, Z: foe.Z - D.Z * want }, room = Math.min(...avoid.map(q => Math.min(off(p, q) / 0.42, Math.max(way(p, q), off(a, q) < 0.2 ? 0.2 : 0) / 0.2)), n ? way(p, foe) / 0.3 : 9); if (room >= 1) return n ? p : null; if (!best || room > best.room + 1e-6) best = { room, p, n }; }
  return best.n ? best.p : null;
}

/* --- dựng cả trận: trả {n, keys: {a: [], b: []}, events, contacts, beats} (thời gian = số frame tính từ frame đang đứng) --- */
function f3Plan(A0, B0, beats, o = {}) {
  const T = { a: { ...A0 }, b: { ...B0 } }, keys = { a: [], b: [] }, events = [], contacts = [], marks = [], notes = []; let t = 0; const other = k => (k === 'a' ? 'b' : 'a');
  const feetOf = a => ({ L: f3Foot(a, 'L'), R: f3Foot(a, 'R') }), rec = (k, a, p, hh, more) => { const J = r3Fk(a.L, p).J, h = Math.max(0, hh + r3Low(J)); keys[k][t] = { a: { X: a.X, Z: a.Z, yaw: a.yaw, s: a.s }, p, h: h < 0.004 ? 0 : h, hh, ...more }; };
  const lift = (F, G, u) => ({ X: lerp(F.X, G.X, f3Ease(u)), Z: lerp(F.Z, G.Z, f3Ease(u)), H: Math.hypot(F.X - G.X, F.Z - G.Z) < 2 ? 0 : Math.sin(Math.PI * clamp(u, 0, 1)) * 0.05 * T.a.s });
  // bước: chân dẫn đi nửa đầu, chân kia nửa sau; chân trụ đứng yên
  const step = (F, G, u, lead) => { const s2 = lead === 'L' ? 'R' : 'L'; return { [lead]: lift(F[lead], G[lead], u * 2), [s2]: lift(F[s2], G[s2], u * 2 - 1) }; };
  // nhảy lùi né đòn: 2 chân rời đất cùng lúc (bước từng chân thì quãng dài làm xoạc chân)
  const hop = (F, G, u) => ({ X: lerp(F.X, G.X, f3Ease(u)), Z: lerp(F.Z, G.Z, f3Ease(u)), H: Math.sin(Math.PI * u) * 0.07 * T.a.s, pitch: Math.sin(Math.PI * u) * 20 });
  const guard = (k, u) => ({ ...F3_GUARD, lean: F3_GUARD.lean + 1.5 * Math.sin((t + (k === 'a' ? 0 : 3)) * 0.7), ...u });
  for (const k of ['a', 'b']) { const S0 = T[k]; if (S0.feet) continue;   /* nối tiếp đoạn trước (f3Chain): giữ bàn chân đang đứng */ S0.feet = { L: f3Out(S0, r3V(-S0.L.hip, 0, 0), 0), R: f3Out(S0, r3V(S0.L.hip, 0, 0), 0) }; S0.hh = (S0.L.thigh + S0.L.shin) * 0.995; }
  const lenAt = (k, x, z) => Math.hypot(T[other(k)].X - x, T[other(k)].Z - z);
  if (Math.hypot(T.a.X - T.b.X, T.a.Z - T.b.Z) < 0.2 * T.a.s) { T.b.X += 0.5 * T.a.s; }   // đứng trùng chỗ: tách ra cho có hướng
  // vào thế: quay mặt vào nhau, 5 frame
  { const st = {}; for (const k of ['a', 'b']) st[k] = { ...T[k] }; const to = {}; for (const k of ['a', 'b']) { const a = { ...T[k] }; if (!a.down) { a.yaw = f3Near(f3Face(T[k], T[other(k)]), T[k].yaw); a.feet = feetOf(a); } to[k] = a; }
    for (let i = 0; i <= 5; i++, t++) for (const k of ['a', 'b']) { const u = f3Ease(i / 5), a = { ...T[k], yaw: lerp(st[k].yaw, to[k].yaw, u) }; if (!i || a.down) { rec(k, a, r3Clean(st[k].p || {}), a.hh); continue; } const R = f3Stand(a, f3PMix(st[k].p || {}, guard(k), u), step(st[k].feet, to[k].feet, i / 5, 'L')); rec(k, a, R.p, R.hh); }
    for (const k of ['a', 'b']) T[k] = { ...T[k], yaw: to[k].yaw, feet: to[k].feet }; }
  // nhân vật k dời tới (X, Z), quay mặt vào người kia, trong n frame; mỗi bước dài nhất 0,18 chiều cao (dài hơn thì giữa bước 2 chân xoạc quá rộng)
  const hold = (k, i) => { const a = T[k]; if (a.down) { rec(k, a, r3Clean(F3_LIE), 0); return; } const R = f3Stand(a, guard(k), a.feet, 0.008 * (1 + Math.sin((t + i) * 0.7))); rec(k, a, R.p, R.hh); };
  const walk = (k, X, Z) => {
    const a0 = T[k], far = Math.hypot(X - a0.X, Z - a0.Z) / a0.s, m = Math.max(1, Math.ceil(far / 0.18)), per = 4, fw = f3Dir(a0.yaw), lead = (X - a0.X) * fw.X + (Z - a0.Z) * fw.Z >= 0 ? 'L' : 'R', d = other(k), foe = T[d];
    for (let j = 0; j < m; j++) { const s0 = T[k], u1 = (j + 1) / m, a1 = { ...s0, X: lerp(a0.X, X, u1), Z: lerp(a0.Z, Z, u1) }; a1.yaw = f3Near(f3Face(a1, foe), s0.yaw); a1.feet = feetOf(a1);
      for (let i = 1; i <= per; i++, t++) { const u = i / per, a = { ...s0, X: lerp(s0.X, a1.X, u), Z: lerp(s0.Z, a1.Z, u), yaw: lerp(s0.yaw, a1.yaw, u) }, R = f3Stand(a, guard(k), step(s0.feet, a1.feet, u, lead), 0.02); rec(k, a, R.p, R.hh); hold(d, i); }
      T[k] = a1; }
  };
  const rise = k => { const a = T[k], y0 = a.yaw; a.down = false; a.yaw = f3Near(f3Face(a, T[other(k)]), a.yaw); a.feet = feetOf(a); const G = f3Stand(a, guard(k), a.feet), low = r3Low(r3Fk(a.L, F3_LIE).J), K = { hipLean: 10, lean: 40, armFwdL: 40, armFwdR: 30, elbowL: 40, elbowR: 40, legFwdL: 95, kneeL: 110, legFwdR: 15, kneeR: 105, footR: 60 };
    for (let i = 1; i <= 8; i++, t++) { const u = i / 8, p = u < 0.5 ? f3PMix(F3_LIE, K, f3Ease(u * 2)) : f3PMix(K, G.p, f3Ease(u * 2 - 1)); rec(k, { ...a, yaw: lerp(y0, a.yaw, f3Ease(u)) }, p, i === 8 ? G.hh : -r3Low(r3Fk(a.L, p).J)); hold(other(k), i); } T[k].hh = low; const m = marks[marks.length - 1]; if (m) m.up = t - 1; };

  beats.forEach((bt, n) => {
    const k = bt.by === 'b' ? 'b' : 'a', d = other(k), M = F3_ATK[bt.atk], leg = M.limb.startsWith('ankle'), re = bt.re; let zone = !bt.aim || bt.aim === 'auto' ? M.aim : bt.aim;
    for (const q of [k, d]) if (T[q].down) rise(q);
    const sideL = M.limb.slice(-1), WIND = 3, HIT = 5, KEEP = 6, END = 11;
    // người kia lúc bị chạm (chưa kịp phản ứng), điểm chạm phía người đánh
    const spotOf = (att, foe) => { const G = f3Stand(foe, { ...F3_GUARD }, foe.feet), J = r3Fk(foe.L, G.p).J, c = f3Out(foe, J[F3_J[zone]], G.hh), dir = f3Dir(f3Face(att, foe)), r = f3Rad(foe, zone); return { X: c.X - dir.X * r, Z: c.Z - dir.Z * r, H: c.H }; };
    const hitPose = att => { const a = { ...att, yaw: att.yaw + (M.dyaw || 0) }, D = f3Dir(att.yaw), b = { ...a, X: a.X + D.X * M.push * a.s, Z: a.Z + D.Z * M.push * a.s }; return { b, G: f3Stand(b, { ...F3_GUARD, ...M.hit }, { ...att.feet, ...(leg ? { [sideL]: { ...f3Out(b, r3V(0.05, 0.25, 0.3), 0), free: 1 } } : {}) }, M.drop || 0) }; };
    // tầm đánh: đứng ở khoảng cách mà tay / chân duỗi gần hết
    const foe = T[d], reachAt = q => { const D = f3Dir(f3Face(T[k], foe)), att = { ...T[k], X: foe.X - D.X * q, Z: foe.Z - D.Z * q, yaw: f3Face(T[k], foe) }; att.feet = feetOf(att); const { b, G } = hitPose(att), sp = re === 'block' ? guardAt(att, foe).w : spotOf(att, foe), J = r3Fk(b.L, G.p).J, o1 = f3Out(b, leg ? J['hip' + sideL] : r3Add(J.shoulderL, r3Add(J.shoulderR, J.shoulderL, -1), 0.5), G.hh);   // đấm: tính từ giữa 2 vai vì hình 2D nhìn nghiêng không xoay vai ra trước
       return Math.hypot(sp.X - o1.X, sp.Z - o1.Z, sp.H - o1.H) / b.s / (leg ? b.L.thigh + b.L.shin : b.L.upperArm + b.L.foreArm + b.L.hand); };
    // đỡ: cẳng tay (hoặc chân nhấc lên, khi đòn nhắm chân) chặn trước chỗ bị nhắm
    const guardAt = (att, f0) => { const dir = f3Dir(f3Face(att, f0)), sp = spotOf(att, f0), side = M.limb.slice(-1) === 'L' ? 'R' : 'L';
      if (zone === 'leg') return { leg: 1, side: 'L', w: { X: sp.X - dir.X * 0.12 * f0.s, Z: sp.Z - dir.Z * 0.12 * f0.s, H: sp.H + 0.12 * f0.s }, j: 'kneeL' };
      return { side, w: { X: sp.X - dir.X * 0.13 * f0.s, Z: sp.Z - dir.Z * 0.13 * f0.s, H: sp.H + (zone === 'head' ? -0.02 : 0.03) * f0.s }, j: 'wrist' + side }; };
    // người kia cao hơn hẳn mà đòn không với tới từ chỗ đứng hợp lý: nhắm thấp xuống
    const room = (leg ? 0.36 : 0.3) * Math.max(foe.s, T[k].s), full = (leg ? 0.87 : 0.94) * (T[k].reach ? T[k].reach[!leg ? 'arm' : M.dyaw ? 'leg' : 'legS'] : 1), LOWER = ['head', 'chest', 'belly', 'leg']; while (reachAt(room) > full && zone !== 'leg' && !(zone === 'belly' && !leg)) zone = LOWER[LOWER.indexOf(zone) + 1];
    let lo = room, hi = 1.6 * foe.s; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (reachAt(m) > full) hi = m; else lo = m; } const want = lo, way = f3Clear(T[k], foe, want, o.avoid); if (way) walk(k, way.X, way.Z); const now = lenAt(k, T[k].X, T[k].Z), gap = now - want;
    if (Math.abs(gap) > 0.2 * T[k].s) { const D = f3Dir(f3Face(T[k], foe)), w = gap - Math.sign(gap) * 0.12 * T[k].s; walk(k, T[k].X + D.X * w, T[k].Z + D.Z * w); }
    // vị trí chân người đánh sau bước dồn cuối (trong lúc lấy đà)
    const s0 = T[k], D = f3Dir(f3Face(s0, foe)), a1 = { ...s0, X: foe.X - D.X * want, Z: foe.Z - D.Z * want, yaw: f3Near(f3Face(s0, foe), s0.yaw) }; a1.feet = feetOf(a1); const moved = Math.hypot(a1.X - s0.X, a1.Z - s0.Z) / s0.s > 0.02, lead = (a1.X - s0.X) * D.X + (a1.Z - s0.Z) * D.Z >= 0 ? 'L' : 'R';
    const f0 = { ...foe, yaw: f3Near(f3Face(foe, a1), foe.yaw) }, sp = spotOf(a1, f0), blk = re === 'block' ? guardAt(a1, f0) : null, goal = blk ? { ...blk.w } : sp;
    if (blk) { const r = F3_R.arm * f0.s; goal.X -= D.X * r; goal.Z -= D.Z * r; }
    // né: đòn vào mặt → hụp xuống; vào thân → nhảy lùi; vào chân → nhảy lên
    const dodge = re === 'dodge' ? (zone === 'head' ? 'duck' : zone === 'leg' ? 'jump' : 'back') : null, back = re === 'hit' ? 0.1 + 0.12 * M.pow : re === 'fall' ? 0.36 : re === 'block' ? 0.05 : dodge === 'back' ? 0.42 : dodge === 'duck' ? 0.05 : 0, bEnd = { ...f0, X: f0.X + D.X * back * f0.s, Z: f0.Z + D.Z * back * f0.s }; bEnd.feet = back ? feetOf(bEnd) : f0.feet;
    const bGo = re === 'dodge' ? [1, 5] : [HIT, HIT + 4], kickF = (i, b, hh) => {   // đường đi của bàn chân đá: đất → co gối → điểm chạm → co gối → đất
      const g0 = a1.feet[sideL], ch = f3Out(b, r3V(M.dyaw ? 0.16 : 0.05, -0.2, 0.2), hh), at = i <= WIND ? [g0, ch, i / WIND] : i <= HIT ? [ch, goal, (i - WIND) / (HIT - WIND)] : i <= KEEP ? [goal, goal, 1] : i <= 8 ? [goal, ch, (i - KEEP) / 2] : [ch, g0, (i - 8) / (END - 8)], u = f3Ease(at[2]);
      return { X: lerp(at[0].X, at[1].X, u), Z: lerp(at[0].Z, at[1].Z, u), H: lerp(at[0].H || 0, at[1].H || 0, u), pitch: (M.foot || 0) * (i < HIT ? i / HIT : i > KEEP ? (END - i) / (END - KEEP) : 1), free: 1 }; };
    const first = t; let hitP = null;
    for (let i = 1; i <= END; i++, t++) {
      // người đánh
      const w = i <= WIND ? f3Ease(i / WIND) : i <= HIT ? 1 - f3Ease((i - WIND) / (HIT - WIND)) : 0, h = i <= WIND ? 0 : i <= HIT ? f3Ease((i - WIND) / (HIT - WIND)) : i <= KEEP ? 1 : 1 - f3Ease((i - KEEP) / (END - KEEP)), g = Math.max(0, 1 - w - h);
      const mv = clamp(i / WIND, 0, 1), base = { ...s0, X: lerp(s0.X, a1.X, mv), Z: lerp(s0.Z, a1.Z, mv), yaw: lerp(s0.yaw, a1.yaw, mv) }, a = { ...base, X: base.X + D.X * M.push * h * s0.s - D.X * 0.03 * w * s0.s, Z: base.Z + D.Z * M.push * h * s0.s - D.Z * 0.03 * w * s0.s, yaw: base.yaw + (M.dyaw || 0) * h };
      const Wp = { ...F3_GUARD, ...M.wind }, Hp = { ...F3_GUARD, ...M.hit }, G0 = guard(k), mix = Object.fromEntries(R3_DOF.map(q => [q.id, (G0[q.id] || 0) * g + (Wp[q.id] || 0) * w + (Hp[q.id] || 0) * h]));
      const feet = moved ? step(s0.feet, a1.feet, mv, lead) : { L: a1.feet.L, R: a1.feet.R }; let R = f3Stand(a, mix, feet, (M.drop || 0) * h);
      if (leg) { const F2 = { ...a1.feet, [sideL]: kickF(i, a, R.hh) }; if (moved && i <= WIND) F2[sideL === 'R' ? 'L' : 'R'] = lift(s0.feet[sideL === 'R' ? 'L' : 'R'], a1.feet[sideL === 'R' ? 'L' : 'R'], mv * 1.6); R = f3Stand(a, mix, F2, (M.drop || 0) * h, M.dyaw && h > 0 ? { s: sideL, at: r3V(0.45, -0.02, 0.25) } : null); }
      else if (i >= HIT && i <= KEEP) { let p = f3Reach(a, R.p, R.hh, M.limb, goal); if (M.both) { const off = f3In(a, goal, R.hh), g2 = f3Out(a, r3Add(off, r3V(-0.07, 0, 0)), R.hh); p = f3Reach(a, p, R.hh, 'handL', g2); p = f3Reach(a, p, R.hh, 'handR', f3Out(a, r3Add(off, r3V(0.0, 0, 0)), R.hh)); } R = { ...R, p: { ...p, ...(M.both ? { handL: -60, handR: -60 } : {}) } }; hitP = R.p; }
      else if (i > KEEP && hitP) { const u = f3Ease((i - KEEP) / 3); if (u < 1) for (const q of Object.keys(R3_DOF_ARM)) R.p[q] = lerp(hitP[q] || 0, R.p[q] || 0, u); }
      const touch = re !== 'dodge' && (i === HIT || i === KEEP) ? { c: { l: M.limb, g: d, j: i === HIT || blk ? (blk ? blk.j : F3_J[zone]) : F3_J[zone], r: Math.round((blk ? F3_R.arm : f3Rad(f0, zone) / f0.s) * 1e4) / 1e4 } } : {};
      rec(k, a, r3Clean(R.p), R.hh, i === HIT || (i === KEEP && blk) ? touch : {});
      // người kia
      const u = clamp((i - bGo[0]) / (bGo[1] - bGo[0]), 0, 1), jerk = i < HIT ? 0 : i === HIT ? 0.12 : i <= HIT + 2 ? 1 : 1 - f3Ease((i - HIT - 2) / (END - HIT - 2)), b = { ...f0, X: lerp(f0.X, bEnd.X, f3Ease(u)), Z: lerp(f0.Z, bEnd.Z, f3Ease(u)), yaw: lerp(foe.yaw, f0.yaw, clamp(i / 3, 0, 1)) }, bf = dodge === 'back' ? { L: hop(f0.feet.L, bEnd.feet.L, u), R: hop(f0.feet.R, bEnd.feet.R, u) } : back ? step(f0.feet, bEnd.feet, u, 'R') : f0.feet;
      if (re === 'fall' && i > HIT) { const v = (i - HIT) / (END - HIT), p = v < 0.45 ? f3PMix(T[d].last, F3_FALL, f3Ease(v / 0.45)) : f3PMix(F3_FALL, F3_LIE, f3Ease((v - 0.45) / 0.55)), low = r3Low(r3Fk(b.L, p).J); rec(d, { ...b, X: lerp(f0.X, bEnd.X, f3Ease(v)), Z: lerp(f0.Z, bEnd.Z, f3Ease(v)) }, p, -low + 0.06 * Math.sin(Math.PI * Math.min(1, v * 1.4))); continue; }
      let p = guard(d), drop = 0, F2 = bf;
      if (re === 'hit' || re === 'fall') { const z = zone === 'head' ? { lean: -20, headNod: -30, headSide: sideL === 'R' ? 14 : -14, turn: sideL === 'R' ? 26 : -26, armFwdL: -25, armFwdR: -20, elbowL: -40, elbowR: -50 } : zone === 'leg' ? { lean: 18, side: 12, headNod: 10, armOutL: 25, armFwdR: -25 } : { lean: 34, headNod: 16, armFwdL: -12, armFwdR: -10, elbowL: 18, elbowR: 14 }; const q = jerk * (0.6 + 0.5 * M.pow); p = { ...p }; for (const n2 in z) p[n2] = (p[n2] || 0) + z[n2] * q; drop = (zone === 'head' ? 0.02 : zone === 'leg' ? 0.1 : 0.05) * jerk; }
      if (dodge) { const q = i <= 2 ? f3Ease(i / 4) : i <= KEEP ? 1 : 1 - f3Ease((i - KEEP) / (END - KEEP)); if (dodge === 'duck') { p = { ...p, lean: p.lean + 26 * q, headNod: -16 * q }; drop = Math.min(0.2, 0.42 * (f0.L.thigh + f0.L.shin)) * q; } else if (dodge === 'back') p = { ...p, lean: p.lean + 16 * q, headNod: -8 * q }; else { const up = Math.sin(Math.PI * clamp((i - 2) / 7, 0, 1)) * 0.26 * f0.s; F2 = { L: { ...bf.L, H: up, pitch: up ? 25 : 0 }, R: { ...bf.R, H: up, pitch: up ? 25 : 0 } }; drop = -up / f0.s * 0.82; } }
      if (blk && blk.leg) { const q = i <= HIT ? f3Ease(i / HIT) : i <= KEEP ? 1 : 1 - f3Ease((i - KEEP) / (END - KEEP)), kn = { X: b.X - D.X * 0.17 * b.s, Z: b.Z - D.Z * 0.17 * b.s, H: 0.2 * b.s }; F2 = { ...bf, L: { X: lerp(bf.L.X, kn.X, q), Z: lerp(bf.L.Z, kn.Z, q), H: 0.17 * b.s * q, pitch: 20 * q, free: 1 } }; }
      let Q = f3Stand(b, p, F2, drop);
      if (blk && !blk.leg) { const q = i < 2 ? 0 : i <= HIT ? f3Ease((i - 1) / (HIT - 1)) : i <= KEEP + 1 ? 1 : 1 - f3Ease((i - KEEP - 1) / (END - KEEP - 1)); if (q > 0) { const Z2 = r3Ik(b.L, Q.p, 'wrist' + blk.side, f3In(b, { X: blk.w.X + (b.X - f0.X), Z: blk.w.Z + (b.Z - f0.Z), H: blk.w.H }, Q.hh), r3V(blk.side === 'R' ? 0.3 : -0.3, 0, 0.2)).pose; Q = { ...Q, p: f3PMix(Q.p, Z2, q) }; } }
      T[d].last = r3Clean(Q.p); rec(d, b, r3Clean(Q.p), Q.hh);
    }
    const at = first + HIT - 1, kind = re === 'block' ? 'block' : re === 'dodge' ? 'dodge' : 'hit'; events.push({ t: first + WIND, by: k, kind: 'swing', pow: 0.5, beat: n }); events.push({ t: at, by: k, kind, pow: Math.min(1, M.pow * (re === 'fall' ? 1.25 : re === 'block' ? 0.7 : 1)), beat: n, fall: re === 'fall', leg });
    // số đo trong 3D: đầu đòn cách điểm chạm bao xa (theo chiều cao); né thì cách người kia bao xa
    { const Ka = keys[k][at], Kb = keys[d][at], tip = f3Out({ ...Ka.a, L: T[k].L }, r3Fk(T[k].L, Ka.p).J[M.limb], Ka.hh), J = r3Fk(T[d].L, Kb.p).J, c = f3Out({ ...Kb.a, L: T[d].L }, J[blk ? blk.j : F3_J[zone]], Kb.hh), dist = Math.hypot(tip.X - c.X, tip.Y || 0, tip.Z - c.Z, tip.H - c.H) / T[d].s;
      contacts.push({ beat: n, t: at, by: k, kind, zone, dist3d: dist, radius: blk ? F3_R.arm : f3Rad(f0, zone) / f0.s }); if (kind !== 'dodge' && dist > (blk ? 0.12 : 0.2)) notes.push(n); }
    marks.push({ beat: n, from: first, at, to: t - 1, by: k, pow: M.pow, re });
    T[k] = { ...a1 }; T[d] = { ...T[d], ...bEnd, feet: bEnd.feet, down: re === 'fall', last: null };
  });
  for (let i = 1; i <= 4; i++, t++) { hold('a', i); hold('b', i); }
  return { n: t - 1, keys, events, contacts, marks, notes, end: T };
}
const R3_DOF_ARM = Object.fromEntries(R3_DOF.filter(d => /^(arm|elbow|hand)/.test(d.id)).map(d => [d.id, 1]));

/* --- chạm thật trên hình 2D: đầu đòn (khớp key.c.l) tới mép hình quanh khớp key.c.j của nhân vật key.c.g, nhìn từ máy của frame đó --- */
function f3Joint(f, group, id) { const r = vwShown(f, group); if (!r) return null; const { map } = r3Map(r, vwKindOn(f, r) !== r.vw.k), M = ppMats(ppPoseFor0(f)), at = j => (rjHas(map.joints, j) ? rjAt(map.joints[j], M) : null), s = id.slice(-1); return (/^hand[LR]$/.test(id) && psHitAt(map.joints[id], M, ppPoseFor0(f))) || at(id) || (id.startsWith('hand') ? at('wrist' + s) : id === 'spine' || id === 'chest' ? at('pelvis') : null); }
const f3Size = (f, r, key) => { const st = stgOf(f); return key.s * (st && st.on && st.on[r.id] ? c3Scr(st, key.x, key.y).s : 1); };
function f3TouchOne(f, group, key, foeKey) {
  const c = key.c, foe = vwAll().find(g => g[0].vw.g === c.g), T = vwShown(f, group), F = foe && vwShown(f, foe); if (!T || !F || !foeKey) return null; const see = c3See(f, key), fl = vwKindOn(f, T) !== T.vw.k, L = r3Skel(group).len, sA = f3Size(f, T, key), s = c.l.slice(-1), leg = c.l.startsWith('ankle');
  const mid = f3Joint(f, foe, c.j), root = f3Joint(f, group, (leg ? 'hip' : 'shoulder') + s); if (!mid || !root) return null; const d = Math.hypot(root.x - mid.x, root.y - mid.y) || 1, r = Math.min(c.r * f3Size(f, F, foeKey), d * 0.6), goal = { x: mid.x + (root.x - mid.x) / d * r, y: mid.y + (root.y - mid.y) / d * r };
  const N = leg ? ['hip', 'ankle'] : ['shoulder', 'wrist'], max = (leg ? L.thigh + L.shin : L.upperArm + L.foreArm) - 1e-4; let best = null;
  // tay vẽ ngắn quá không tới: chồm người thêm (gập ở hông, bàn chân không đổi) rồi với lại
  for (const add of leg ? [0] : [0, 5, 10, 15, 20]) { if (best && best.err < 0.004 * sA) break; let p = add ? r3Clean({ ...key.p, lean: (key.p.lean || 0) + add }) : key.p, off; r3Pose(f, T, fl, { ...see, p }, L); r3Anchor(f, group, T, key); for (let n = 0; n < 7; n++) {
    const tip = f3Joint(f, group, c.l); if (!tip) return null; const ex = goal.x - tip.x, ey = goal.y - tip.y, err = Math.hypot(ex, ey); if (!best || err < best.err - 0.05) best = { err, p }; if (err < 0.6) break;
    // sai bao nhiêu trên màn hình thì dời cổ tay bấy nhiêu trong mặt phẳng khung; chiều sâu giữ, trừ khi quá tầm
    const J = r3Fk(L, p).J, a = J[N[0] + s], e = r3Proj(r3Add(J[N[1] + s], a, -1), see.yaw); off = { x: e.x + ex / sA, y: e.y + ey / sA }; const xy = Math.hypot(off.x, off.y), k = xy > max ? max / xy : 1, z = Math.sign(e.z || 1) * Math.min(Math.abs(e.z), Math.sqrt(Math.max(0, max * max - Math.min(xy, max) ** 2)));
    p = r3Ik(L, p, N[1] + s, r3Add(a, r3Unproj({ x: off.x * k, y: off.y * k, z }, see.yaw))).pose; r3Pose(f, T, fl, { ...see, p }, L); r3Anchor(f, group, T, key);
  } }
  if (best) { r3Pose(f, T, fl, { ...see, p: best.p }, L); r3Anchor(f, group, T, key); } const tip = f3Joint(f, group, c.l); return { err: Math.hypot(goal.x - tip.x, goal.y - tip.y), x: goal.x, y: goal.y, size: sA };
}
// các frame a…b có điểm chạm (bỏ frame người dùng đã sửa tay). Trả {frame: {err, x, y, size}}
function f3Touch(a, b) {
  fgSettle(a, b);   // 🦶 đoạn võ thuật có trọng lượng
  const out = {}, all = vwAll(); for (let i = Math.max(0, a); i <= Math.min(b, S.frames.length - 1); i++) { const f = S.frames[i]; if (!f.r3) continue;
    for (const g of all) { const key = r3KeyOf(f, g[0].vw.g); if (!key || !f3COk(key.c)) continue; const T = vwShown(f, g); if (!T || (f.pp[T.id] || {}).vm !== vwSig(f, T.id)) continue; const R = f3TouchOne(f, g, key, r3At(key.c.g, i)); if (R) { out[i] = R; f.ver++; } } }
  return out;
}
const f3COk = c => rjObj(c) && /^(hand|wrist|ankle)[LR]$/.test(c.l) && typeof c.g === 'string' && typeof c.j === 'string' && Number.isFinite(c.r) && c.r >= 0 && c.r < 1;

// tay / chân VẼ ở góc ngắn nhất dài bao nhiêu so với xương 3D: đứng gần lại cho hình chạm được thật
function f3Arms(group) {
  const L = r3Skel(group).len, o = { arm: 1, leg: 1, legS: 1 }, side = group.filter(r => Math.abs(Math.sin((vwAngleOf(r.vw.k) || 0) * DEG)) > 0.9);   // legS: chân ở hình nghiêng, cho đòn đá không quay hông (đo ở mọi góc thì đứng quá gần, chân đá bị co)
  for (const r of group) { if (vwAngleOf(r.vw.k) == null) continue; const J = rjMeasure(r, r3Map(r).map, {}).joints, h = vwRestH(r.id), far = (a, b) => (J[a] && J[b] ? Math.hypot(J[a].x - J[b].x, J[a].y - J[b].y) / h : 0); for (const s of ['L', 'R']) for (const [k, a, b, c, l] of [['arm', 'shoulder', 'elbow', 'wrist', L.upperArm + L.foreArm + L.hand], ['leg', 'hip', 'knee', 'ankle', L.thigh + L.shin]]) { const d = (J[b + s] ? far(a + s, b + s) + far(b + s, c + s) : far(a + s, c + s)) + (k === 'arm' ? far(c + s, 'hand' + s) : 0);   // hình không có khớp bàn tay thì nắm đấm = cổ tay
      if (d > 0) { const v = clamp(d / l, 0.7, 1); o[k] = Math.min(o[k], v); if (k === 'leg' && (side.includes(r) || !side.length)) o.legS = Math.min(o.legS, v); } } }
  return o;
}

// nhân vật lúc bắt đầu, trong toạ độ sân khấu st (đang ẩn thì null)
const f3Man = (g, i, st) => { const k = r3Start(g, i); if (!k) return null; const w = stgInv(st, k.x, k.y); return { L: r3Skel(g).len, reach: f3Arms(g), s: k.s, X: w.X, Z: w.Z, yaw: k.yaw, p: k.p }; };

/* --- ghi vào dự án sau frame i (1 bước hoàn tác) --- */
const f3Clean = b => (rjObj(b) && F3_ATK[b.atk] && F3_RE[b.re] ? { by: b.by === 'b' ? 'b' : 'a', atk: b.atk, re: b.re, aim: F3_AIM[b.aim] ? b.aim : 'auto' } : null);
const f3Ready = g => !r3Issues(g).some(q => q.code === 'NO_VIEW' || q.code === 'MAPPING_ERROR'), f3Groups = () => vwAll().filter(f3Ready);
// nhiều đoạn nối nhau, mỗi đoạn 2 người (segs = [{a, b, beats}], a / b = nhóm góc): chỉ tính. Ai đã đánh ở đoạn trước thì vào đoạn sau từ đúng chỗ, dáng, bàn chân cuối (đang nằm thì đứng dậy)
function f3Chain(segs, i0, st, all = []) {
  const men = new Map(), man = g => { const id = g[0].vw.g; if (!men.has(id)) men.set(id, f3Man(g, i0, st)); return men.get(id); };
  return segs.map(q => { const P = f3Plan(man(q.a), man(q.b), q.beats, { avoid: all.filter(g => g !== q.a && g !== q.b).map(man).filter(Boolean) }); for (const [k, g] of [['a', q.a], ['b', q.b]]) { const e = P.keys[k][P.n]; men.set(g[0].vw.g, { ...P.end[k], yaw: e.a.yaw, p: e.p, hh: e.hh, last: null }); } return P; });
}
const f3Apply = (ga, gb, beats, o = {}) => f3Run([{ a: ga, b: gb, beats }], o);
// ghi các đoạn của f3Chain. o.all = mọi người của trận đánh nhóm: ai không ở trong đoạn thì giữ dáng 3D (có keyframe nên máy quay đổi góc thì hình của họ cũng đổi góc)
async function f3Run(segs, o = {}) {
  const i0 = o.at === undefined ? S.cur : o.at, dur = (F3_SPD[o.speed] || F3_SPD.normal)[1], cam = o.cam || 'none', all = o.all || [segs[0].a, segs[0].b], gid = g => g[0].vw.g, out = { events: [], contacts: [], frames: [], notes: [], segs: [] };
  await ppSnapStep(async () => {
    const had = all.some(g => r3At(gid(g), i0)); c3Stage(i0); const st = stgOf(S.frames[i0]), plans = f3Chain(segs, i0, st, o.all), src = S.frames[i0], added = []; await ensureLoaded(src);
    for (const P of plans) for (let n = 0; n < P.n; n++) { const f = frameCopyOf(src, true); f.cam = null; f.shake = 0; f.flash = false; delete f.fc; delete f.c3; f.dur = dur; added.push(f); }
    S.frames.splice(i0 + 1, 0, ...added); loaded.push(...added); if (o.bk !== undefined) { const [a, b] = c3Scene(i0); stgPut(S.frames.slice(a, b + 1), s => { if (s) { if (o.bk) s.bk = o.bk; else delete s.bk; } return s; }); }
    let at = i0; const spans = plans.map((P, n) => { const q = segs[n], from = at; at += P.n; f3Lay(q, P, from, st, all.filter(g => g !== q.a && g !== q.b), o); if (cam !== 'orbit' || !o.all) f3Cam(cam, q, P, from, n, all.filter(g => g !== q.a && g !== q.b)); return { q, P, from }; }); if (cam === 'orbit' && o.all) f3Orbit(all, i0, at);
    const [a, b] = c3Scene(i0); if (c3Keys(i0).length || o.bk !== undefined || !had) out.kept = c3Bake(i0, { force: true }).kept;   // dựng lại cả cảnh
    else for (const g of all) out.kept = r3Bake(g, i0, at, { force: true }).kept;
    const hits = f3Touch(a, b);
    for (const [n, { q, P, from }] of spans.entries()) {
      const more = segs.length > 1 ? { seg: n } : {};
      for (const e of P.events) { const f = S.frames[from + e.t], R = hits[from + e.t], me = e.by === 'a' ? q.a : q.b, foe = me === q.a ? q.b : q.a; if (e.kind !== 'swing' && e.kind !== 'dodge') f.dur = Math.round(dur * (1 + 1.2 * e.pow)); out.events.push({ version: 1, id: newId(), frameId: f.id, offsetMs: 0, actorId: (vwShown(f, me) || me[0]).id, partId: null, anchor: 'tip', kind: e.kind, targetId: (vwShown(f, foe) || foe[0]).id, strength: e.pow, seed: 0, beat: e.beat, ...more, ...(R ? { x: R.x, y: R.y } : {}) }); }
      out.contacts.push(...P.contacts.map(c => { const R = hits[from + c.t]; const m = P.marks[c.beat], id = n => S.frames[from + n].id; return { ...c, ...more, frameId: id(c.t), fromId: id(m.from), toId: id(m.to), reached: !P.notes.includes(c.beat), error2d: R ? R.err / R.size : null, px2d: R ? R.err : null }; })); out.notes.push(...P.notes); out.segs.push(S.frames.slice(from + 1, from + P.n + 1).map(f => f.id));
    }
    out.frames = added.map(f => f.id);
    if (o.fx !== false) f3Fx(out.events);
    return { addedFrames: added };
  });
  const sh = vwShown(curFrame(), segs[0].a); if (sh) ppSel = sh.id; ppSyncBar(); lyrSync(); requestRender(); return out;
}
// keyframe 3D của 1 đoạn bắt đầu ở frame `from`; idle = người đứng ngoài
function f3Lay(q, P, from, st, idle, o) {
  const id = { a: q.a[0].vw.g, b: q.b[0].vw.g };
  for (const g of idle) { const own = r3At(g[0].vw.g, from), k = own || ((o.cam && o.cam !== 'none') || c3Keys(from).length ? r3Start(g, from) : null); if (!k) continue; const hold = { ...k }, end = k.end; for (const x of ['c', 'end', 'ev', 't', 'rt', 'sg']) delete hold[x]; r3Put(S.frames[from], g[0].vw.g, r3Norm({ ...hold, e: 'linear' })); r3Put(S.frames[from + P.n], g[0].vw.g, r3Norm({ ...hold, e: own ? own.e : 'inout', end: own ? end : 1 })); }
  for (const k of ['a', 'b']) P.keys[k].forEach((q2, n) => { const g = stgProj(st, q2.a.X, q2.a.Z, 0); r3Put(S.frames[from + n], id[k], r3Norm({ yaw: q2.a.yaw, x: g.x, y: g.y, h: q2.h, s: q2.a.s, p: q2.p, e: 'linear', end: n === P.n ? 1 : 0, ...(q2.c ? { c: { ...q2.c, g: id[q2.c.g] } } : {}) })); });
}
// máy quay của 1 đoạn
// đánh nhóm + 🔄 Bay quanh: một vòng cung liền qua mọi lượt, vừa khung cả nhóm
function f3Orbit(all, a, b) {
  const c0 = c3At(a), mid = c0 ? c0.a : 0, ids = all.map(g => g[0].id), n = clamp(Math.round((b - a) / 12), 3, 24), L = []; for (const j of c3Keys(a)) if (j >= a && j <= b) delete S.frames[j].c3;
  for (let j = 0; j <= n; j++) { const i = Math.round(lerp(a, b, j / n)); L.push([i, c3Fit(i, ids, mid - 38 + 76 * j / n, 1, 0, Math.round(lerp(a, b, Math.min(1, (j + 1) / n))))]); }
  for (const [i, c] of L) if (c) S.frames[i].c3 = c3Norm(c, 'linear');
}
// người đứng ngoài che 2 người đang đánh bao nhiêu khi máy ở góc a (0 = không che): đứng gần máy hơn và nằm trong bề ngang của 2 người
function f3Hide(pair, idle, a) {
  const c = Math.cos(a * DEG), s = Math.sin(a * DEG), at = p => ({ u: p.X * c + p.Z * s, v: p.Z * c - p.X * s }), A = pair.map(at), lo = Math.min(...A.map(p => p.u)), hi = Math.max(...A.map(p => p.u)), near = Math.max(...A.map(p => p.v));
  return idle.reduce((n, p) => { const q = at(p), k = p.s; return n + (q.v < near - 0.05 * k ? clamp(1 - Math.max(lo - q.u, q.u - hi, 0) / (0.32 * k), 0, 1) : 0); }, 0);
}
function f3Cam(cam, q, P, from, nth = 0, idle = []) {
  if (cam === 'none') return; const ids = [q.a[0].id, q.b[0].id];
  const c0 = c3At(from), a0 = c0 ? c0.a : 0; for (const j of c3Keys(from)) if (j >= from && j <= from + P.n) delete S.frames[j].c3; const w = c3Spots(from, ids), base = Math.atan2(w[1].Z - w[0].Z, w[1].X - w[0].X) / DEG, side = f3Near(((base + 90) % 180 + 180) % 180 - 90, a0),   // cùng vòng với góc máy đang có: cú bay quanh ngay trước trận không bị mất
    put = (n, a, tight, e, to = n) => { const c = c3Fit(from + n, ids, a, tight, 0, from + to); if (c) S.frames[from + n].c3 = c3Norm(c, e); };
  if (cam === 'orbit') { const m = P.marks, end = P.n; [0, 0.33, 0.66, 1].forEach((u, j) => put(Math.round(u * end), side - 38 + 76 * u, 1, 'linear')); if (m.length > 2) { const h = m[m.length - 1].at; put(Math.min(end - 1, h), side - 38 + 76 * h / end, 1.12, 'linear'); } }
  else { const A = [20, 21, 17, 14, 18, 12], turn = (sd, bs, n, m) => sd + (m.re === 'fall' ? 0.6 : 1) * A[(n + nth) % A.length] * ((m.by === 'a') === (Math.cos((bs - sd) * DEG) >= 0) ? -1 : 1);   // lệch ít hơn nửa khoảng giữa 2 góc hình (22,5°): người đánh đứng gần máy hơn mà lưng không che chỗ chạm
    // có người đứng ngoài: thử cả 2 phía và máy ít lệch hơn, lấy góc mà họ ít che nhất (tính theo chỗ đứng lúc chạm và lúc mở lượt)
    const shot = (n, m) => { if (!idle.length) return turn(side, base, n, m); const out = idle.map(g => g[0].id), T = [m.at, 0].map(t => [c3Spots(from + t, ids), c3Spots(from + t, out)]), [p, r] = T[0][0], bs = Math.atan2(r.Z - p.Z, r.X - p.X) / DEG, sd = f3Near(((bs + 90) % 180 + 180) % 180 - 90, a0); let best = null;
      for (const [k, x] of [sd, f3Near(sd + 180, sd)].entries()) { const a1 = turn(x, bs, n, m); for (const [j, a] of [a1, x, 2 * x - a1].entries()) { const v = 2 * f3Hide(...T[0], a) + f3Hide(...T[1], a) + 0.12 * k + 0.1 * j; if (!best || v < best.v) best = { v, a }; } } return best.a; };
    if (idle.length && P.marks.length) put(0, shot(0, P.marks[0]), 1, 'hold', P.marks[0].from); else put(0, side, 1, 'hold');
    P.marks.forEach((m, n) => { const a = shot(n, m), next = n + 1 < P.marks.length ? P.marks[n + 1].from - 1 : P.n;
    if (m.re !== 'fall') { put(m.from, a, m.pow >= 0.9 ? 1.2 : 1.12, 'hold', next); return; }
    put(m.from, a, 1.04, 'hold', m.at); put(m.at, a, 1.04, 'inout', m.at); if (m.up > m.to && m.up < next) { put(m.to, a, 1, 'inout', m.to); put(m.up, a, 1.12, 'hold', next); } else put(m.to, a, 1, 'hold', next); }); }   // té ngã: gần tới lúc trúng đòn, lùi ra theo người ngã, tiến vào lại trong lúc đứng dậy
}
// tiếng + rung + chớp: có 🔊 Kho tiếng thì 1 clip mỗi va chạm, không thì tiếng có sẵn
function f3Fx(events) {
  const at = events.map(e => S.frames.findIndex(f => f.id === e.frameId)).filter(i => i >= 0), arm = () => at.length && kbFight([], Math.max(0, Math.min(...at) - 4), Math.max(...at) + 4, new Set(add.filter(c => c.kind === 'slap').map(c => c.id))), add = [];   // 🗡 tiếng kim loại + tia lửa: chỉ ở chỗ hai lưỡi chạm thật
  if (kxFight(events)) { arm(); return; } S.audio = S.audio || {};
  for (const e of events) { const i = S.frames.findIndex(f => f.id === e.frameId); if (i < 0) continue; const sfx = e.kind === 'hit' ? 'punch' : e.kind === 'block' ? 'slap' : 'whoosh'; if (SFX[sfx]) add.push({ id: newId(), frameId: e.frameId, kind: sfx, vol: e.kind === 'swing' ? 0.5 : 0.9 });
    if (e.kind === 'hit' || e.kind === 'block') { for (let k = 0; k < 3; k++) { const f = S.frames[i + k]; if (f) f.shake = Math.max(f.shake || 0, Math.round((e.kind === 'hit' ? 18 : 7) * e.strength / (k + 1))); } if (e.kind === 'hit' && e.strength >= 0.85) S.frames[i].flash = true; } }
  S.audio.sfx = [...(S.audio.sfx || []), ...add]; arm();
}
