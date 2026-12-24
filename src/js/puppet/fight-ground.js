/* ===== 🦶 Võ thuật có trọng lượng (R4 + R5, docs/vo-thuat-r4-r5.md): thế đứng, chân trụ, chuỗi phát lực, điểm chạm chung =====
   File này chỉ TÍNH (không đụng dự án). fight-ground-rig.js = đặt đúng bàn chân / bàn tay trên hình vẽ, ghi, đo · fight-ground-ui.js = bảng.
   Khác f3Plan (fight3d.js): mỗi bàn chân có đường đi riêng trong toạ độ sân khấu, hông nằm trên chân đang chịu lực, và lực đi lần lượt
   chân sau → hông → thân → vai → khuỷu → cổ tay. Thời gian tính bằng GIÂY (số trong FG_ATK là hình ở 30 hình/giây) nên đổi fps không đổi nhịp.
   Đơn vị thế đứng = chiều cao nhân vật. Key của 1 frame (nằm trong f.r3[vw.g], xem r3Norm) thêm:
     ph = {a: động tác, k: pha, u: 0..1, s: tay đánh L|R, r: 'def' khi là người đỡ}
     g  = {L, R: {X, Z, H, yaw, pitch, m: lock|step|pivot|slide|air}, hp: cao hông, o: [x, y]}: chỗ mũi bàn chân chạm sàn (px sân khấu)
     t  = {limb: hand|fore|chest + L/R, X, Z, H, id, o: [dX, dZ, dH]}: điểm chạm chung của 2 người (o = từ điểm chạm vào tới xương) · rt = đích của tay lúc đang vào / rời điểm chạm (w = phần theo đích)
     wp = {id, dir: [X, Z, H], len}: đạo cụ đang cầm chĩa hướng nào trong không gian, dài bao nhiêu từ chỗ nắm tới mũi (phần chiều cao); t.wc = điểm chạm nằm ở phần nào của đoạn đó
     vy = hướng dùng để chọn góc hình (vặn hông không làm đổi góc) · ev = sự kiện va chạm · sg = đoạn dựng sẵn chứa frame này */
const FG_STANCES = {
  stagger: { name: '🧍 Thủ thế so le', width: 0.11, length: 0.25, drop: 0.03, weight: 0.45, toeL: 6, toeR: 36 },
  horse: { name: '🐎 Mã bộ', width: 0.13, length: 0.31, drop: 0.075, weight: 0.5, toeL: 24, toeR: 40 },
  bow: { name: '🏹 Cung bộ', width: 0.12, length: 0.36, drop: 0.045, weight: 0.68, toeL: 4, toeR: 34 },
  empty: { name: '🐈 Hư bộ', width: 0.08, length: 0.19, drop: 0.055, weight: 0.12, toeL: 0, toeR: 40, heel: 26 },
  load: { name: '⤵ Lấy đà', width: 0.11, length: 0.25, drop: 0.085, weight: 0.24, toeL: 6, toeR: 40 },
  air: { name: '🕊 Trên không', width: 0.1, length: 0.16, drop: 0, weight: 0.5, toeL: 0, toeR: 10, lift: 0.3 },
  land: { name: '⤓ Tiếp đất', width: 0.14, length: 0.24, drop: 0.12, weight: 0.5, toeL: 10, toeR: 26 },
};
const FG_ST_RANGE = { width: [0.02, 0.4], length: [0, 0.6], drop: [0, 0.25], weight: [0, 1], toeL: [-60, 90], toeR: [-60, 90] };   // toeL = mũi chân trước, toeR = mũi chân sau (độ, + = xoè ra ngoài)
const FG_ST_NAMES = { width: 'Rộng ngang', length: 'Khoảng trước sau', drop: 'Hạ hông', weight: 'Dồn vào chân trước', toeL: 'Mũi chân trước', toeR: 'Mũi chân sau' };
// tay thủ: [tay trước, tay sau] = góc vai ra trước, dang ngang, khuỷu, cổ tay
const FG_GUARDS = {
  high: { name: 'Thủ cao', lead: { f: 64, o: 4, e: 58, h: -14 }, rear: { f: 34, o: 12, e: 100, h: -8 }, lean: 5, hy: 24 },
  low: { name: 'Thủ thấp', lead: { f: 46, o: 6, e: 48, h: -20 }, rear: { f: 4, o: 16, e: 92, h: -6 }, lean: 3, hy: 34 },
};
/* đòn: tm = mốc (hình ở 30 fps, 0 = bắt đầu): load hạ tấn xong, coil thu tay xoay thân xong, drive hông tới nơi, strike khuỷu bắt đầu duỗi, hit chạm,
   hold hết giữ tiếp xúc, rec bắt đầu thu tay, end về thủ. coil / hit = góc của bên đánh (hy hông, turn thân, f o e h = vai, dang, khuỷu, cổ tay), f2 o2 e2 = tay kia */
const FG_ATK = {
  palm: { name: '🖐 Chưởng', stance: 'bow', load: 'load', aim: 'chest', pow: 0.9, push: 0.025, tm: { load: 7, coil: 17, drive: 22, strike: 22, hit: 25, hold: 28, rec: 33, end: 44 },
    coil: { hy: -30, turn: -30, lean: -2, f: -26, o: 14, e: 118, h: 14, f2: 74, o2: 0, e2: 34 }, hit: { hy: 22, turn: 30, lean: 12, f: 86, o: -4, e: 8, h: -26, f2: -18, o2: 14, e2: 112 } },
  finger: { name: '☝ Chỉ lực', stance: 'bow', load: 'stagger', aim: 'chest', pow: 0.6, push: 0.012, tm: { load: 5, coil: 9, drive: 13, strike: 13, hit: 16, hold: 19, rec: 22, end: 32 },
    coil: { hy: -14, turn: -16, lean: 1, f: 36, o: 10, e: 104, h: 0, f2: 60, o2: 2, e2: 50 }, hit: { hy: 12, turn: 22, lean: 7, f: 88, o: -4, e: 5, h: 0, f2: -26, o2: 12, e2: 108 } },
  palm2: { name: '👐 Chưởng đôi', both: 1, stance: 'bow', load: 'load', aim: 'chest', pow: 1, push: 0.03, tm: { load: 8, coil: 18, drive: 23, strike: 23, hit: 26, hold: 30, rec: 35, end: 47 },
    coil: { hy: 0, turn: 0, lean: -5, f: -18, o: 20, e: 116, h: 10, f2: -18, o2: 20, e2: 116 }, hit: { hy: 0, turn: 0, lean: 15, f: 86, o: -4, e: 8, h: -26, f2: 86, o2: -4, e2: 8 } },
  clash: { name: '💥 Đấu chưởng', solo: 1, duo: 1, stance: 'bow', load: 'load', pow: 1, tm: { load: 8, coil: 18, drive: 23, strike: 23, hit: 26, hold: 30, rec: 35, end: 47 } },   // cả hai cùng đẩy, không chạm người; dáng lấy của palm2
  charge: { name: '🌀 Vận khí', solo: 1, stance: 'horse', pow: 0, tm: { load: 8, end: 48 } },
  hold: { name: '⏸ Đứng thủ', solo: 1, stance: 'stagger', pow: 0, tm: { load: 6, end: 24 } },
  swap: { name: '🔁 Đổi chân trước', solo: 1, stance: 'stagger', pow: 0, tm: { load: 5, end: 22 } },
};
/* Đòn vũ khí: phải đang cầm ở frame bắt đầu. dirs = hướng vũ khí [ra trước, sang bên tay cầm, lên trên] lúc lấy đà / lúc chạm / theo đà;
   c = chỗ chạm trên vũ khí (0 = chỗ nắm, 1 = mũi). Bàn tay đứng lùi lại đúng c × độ dài theo hướng lúc chạm */
FG_ATK.thrust = { ...FG_ATK.finger, name: '🗡 Đâm vũ khí', weapon: 1, pow: 0.88, push: 0.018, c: 1, dirs: { coil: [0.99, 0, 0.12], hit: [1, 0, 0], thru: [0.96, 0, 0.2] } };
FG_ATK.slash = { ...FG_ATK.palm, name: '⚔ Chém vũ khí', weapon: 1, pow: 0.95, push: 0.022, hit: { ...FG_ATK.palm.hit, turn: 46, lean: 10, f: 80, o: 16, e: 18 }, c: 0.85, dirs: { coil: [-0.35, 0.2, 0.92], hit: [0.97, 0, -0.24], thru: [0.6, -0.35, -0.7] } };
FG_ATK.sweep = { ...FG_ATK.palm, name: '🪵 Quét gậy', weapon: 1, pow: 0.9, push: 0.02, hit: { ...FG_ATK.palm.hit, turn: 38, lean: 14, f: 72, o: 26, e: 34 }, c: 0.9, dirs: { coil: [-0.1, 0.98, 0.1], hit: [0.99, 0, -0.12], thru: [0.35, -0.92, -0.1] } };
const FG_WP = { guard: [0.55, 0.05, 0.83], block: [0.22, 0.12, 0.97], knock: [-0.12, 0.2, 0.97], under: 0.16 };   // thủ, dựng lên đỡ, bị dội; under = tay nắm dưới điểm đỡ bao nhiêu (× chiều cao)
const FG_RE = { block: '🛡 Đỡ', hit: '💥 Trúng', dodge: '💨 Né', miss: '⭕ Đánh hụt' };
const FG_PH = { guard: 'Thủ', step: 'Bước', load: 'Hạ tấn', coil: 'Thu tay, xoay thân', drive: 'Đạp chân, chuyển hông', strike: 'Vai dẫn, duỗi khuỷu', contact: 'Chạm', hold: 'Giữ tiếp xúc', recover: 'Thu về thủ', brace: 'Đưa tay đỡ', absorb: 'Khuỷu nhún', knock: 'Hông lùi', settle: 'Lấy lại thế', dodge: 'Né' };
const FG_CH = { hip: 'Hông', torso: 'Thân', shoulder: 'Vai', elbow: 'Khuỷu', wrist: 'Cổ tay', head: 'Đầu' };   // tune = {kênh: {phase: hình, amp: hệ số, speed: hệ số}}
const FG_TPL = {
  test: ['Chưởng – đỡ – chỉ lực – né', [['a', 'palm', 'block'], ['b', 'finger', 'dodge']]],
  hit: ['Chưởng trúng', [['a', 'palm', 'hit']]],
  clash: ['Vận khí rồi đấu chưởng', [['both', 'charge'], ['both', 'clash']]],
  trade: ['Đỡ qua lại', [['a', 'palm', 'block'], ['b', 'palm', 'block'], ['a', 'finger', 'hit']]],
};
const FG_KNEE = 0.988, FG_ARM = 0.88, FG_SHOT = 2.6;   // chân duỗi tối đa, tay lúc chạm, tốc độ chỉ khí (chiều cao / giây)

/* --- đường cong đi qua các mốc: nối êm, không vượt quá mốc (nội suy đơn điệu) --- */
function fgVal(c, t) {
  const n = c.length; if (t <= c[0][0]) return c[0][1]; if (t >= c[n - 1][0]) return c[n - 1][1]; let i = 0; while (c[i + 1][0] < t) i++;
  const sec = j => (j < 0 || j >= n - 1 ? 0 : (c[j + 1][1] - c[j][1]) / (c[j + 1][0] - c[j][0])), slope = j => { const a = sec(j - 1), b = sec(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = c[i + 1][0] - c[i][0], u = (t - c[i][0]) / h, a = slope(i), b = slope(i + 1), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * c[i][1] + (u3 - 2 * u2 + u) * h * a + (3 * u2 - 2 * u3) * c[i + 1][1] + (u3 - u2) * h * b;
}
// từ lúc t0 (đang ở đâu thì từ đó) tới giá trị v lúc t1; bỏ các mốc cũ sau t0
function fgTo(c, t0, t1, v) { const now = fgVal(c, t0); while (c.length && c[c.length - 1][0] > t0 - 1e-6) c.pop(); c.push([t0, now], [Math.max(t1, t0 + 1e-3), v]); }

const fgStep01 = u => { u = clamp(u, 0, 1); return u * u * u * (u * (6 * u - 15) + 10); };   // đứng yên ở 2 đầu: bàn chân đặt xuống không giật
const fgOther = s => (s === 'L' ? 'R' : 'L'), fgSg = s => (s === 'R' ? 1 : -1);
// Chân dẫn = chân gần máy. yaw = hướng mặt NHÌN TỪ MÁY: quay phải → chân phải, quay trái → chân trái.
// Mặt gần thẳng về phía máy / quay lưng (lệch ≤ FG_AXIS độ) thì 2 chân gần như nhau: đang có chân dẫn cũ thì giữ, máy nhích vài độ không làm đổi chân.
const FG_AXIS = 8, fgLeadForYaw = (yaw, previous = null) => {
  const x = Number.isFinite(yaw) ? Math.sin(yaw * DEG) : 0;
  if ((previous === 'L' || previous === 'R') && Math.abs(x) <= Math.sin(FG_AXIS * DEG)) return previous;
  return x > 1e-6 ? 'R' : 'L';
};
const fgDot = (p, D) => p.X * D.X + p.Z * D.Z, fgMove = (p, D, d) => ({ ...p, X: p.X + D.X * d, Z: p.Z + D.Z * d });
const fgStanceIn = (tab, id) => ({ ...FG_STANCES[id], ...((tab && tab[id]) || {}) });
const fgTabMix = (tab, own) => { if (!own) return tab; const o = { ...tab }; for (const id in own) o[id] = { ...o[id], ...own[id] }; return o; };
// thế riêng theo góc: M = fgMan(…), face = hướng mặt lúc vào thế. Đế chân khoá trong không gian nên cả đoạn dùng 1 bộ số, theo góc hình đang hiện lúc đó
const fgTabSeen = (M, face) => (M.views && M.seen ? fgTabMix(M.tab, M.views[M.seen(face - (M.cam || 0))]) : M.tab);
// thế vẽ cho chân dài 0,42 chiều cao; nhân vật chân ngắn / dài hơn thì thế thu / nới theo
const FG_LEG = 0.42, fgFit = (L, st) => { const k = clamp((L.thigh + L.shin) / FG_LEG, 0.6, 1.2); return { ...st, width: st.width * k, length: st.length * k, drop: st.drop * k }; }, fgStand = L => (L.thigh + L.shin) * FG_KNEE + L.sole;   // fgStand = hông cao nhất lúc đứng thẳng
// 2 bàn chân của thế st quanh điểm giữa a (X, Z), mặt nhìn hướng a.yaw, chân trước = lead
function fgFeet(a, st, lead) {
  const o = {}; for (const s of ['L', 'R']) { const k = fgSg(s), fr = s === lead, q = f3Out(a, r3V(k * st.width / 2, 0, (fr ? 0.5 : -0.5) * st.length), 0); o[s] = { X: q.X, Z: q.Z, H: 0, yaw: a.yaw - k * (fr ? st.toeL : st.toeR), pitch: 0, m: 'lock' }; } return o;
}
// giữa bàn chân (chỗ hông nằm lên khi dồn hết lực vào chân đó)
const fgMid = (a, F) => { const D = f3Dir(F.yaw), k = a.L.foot * a.s * 0.5; return { X: F.X - D.X * k, Z: F.Z - D.Z * k }; };
const fgAnkle = (a, F) => { const D = f3Dir(F.yaw), p = (F.pitch || 0) * DEG, k = a.L.foot * a.s; return { X: F.X - D.X * k * Math.cos(p), Z: F.Z - D.Z * k * Math.cos(p), H: (F.H || 0) + a.L.sole * a.s + k * Math.sin(p) }; };
// hông cao nhất mà cả 2 chân còn với tới (đơn vị chiều cao); X, Z = hông, yaw = hướng hông
function fgHipMax(a, feet) {
  const leg = (a.L.thigh + a.L.shin) * FG_KNEE; let hh = Infinity;
  for (const s of ['L', 'R']) { const h = f3Out(a, r3V(fgSg(s) * a.L.hip, 0, 0), 0), k = fgAnkle(a, feet[s]), d = Math.hypot(h.X - k.X, h.Z - k.Z) / a.s; hh = Math.min(hh, k.H / a.s + Math.sqrt(Math.max(0.09 * leg * leg, leg * leg - d * d))); } return hh;
}
// 2 chân bằng IK, gối luôn hướng theo mũi bàn chân
function fgLegs(a, p, hh, feet) {
  let q = f3Legless(p); for (const s of ['L', 'R']) { const F = feet[s], t = f3In(a, fgAnkle(a, F), hh), D = f3Dir(F.yaw), hip = f3Out(a, r3V(fgSg(s) * a.L.hip, 0, 0), hh), pole = f3In(a, { X: hip.X + D.X * a.s, Z: hip.Z + D.Z * a.s, H: hip.H }, hh); q = { ...r3Ik(a.L, q, 'ankle' + s, t, pole).pose }; q['foot' + s] = F.pitch || 0; } return r3Clean(q);
}
// khớp vai trên hình chỉ dời được một chút khi vặn người (thân 1 mảnh): tính tầm tay theo đúng giới hạn đó
// tay gần / tay xa người xem (nhìn từ phía trước sân khấu)
const fgNear = (D, s) => ((D.X >= 0) === (s === 'R') ? 'near' : 'far'), FG_NO = { f: 0, u: 0 }, FG_SHOULDER = 0.035, fgShoulder = (a, p, s, hh, D) => { const q = f3Out(a, r3Fk(a.L, p).J['shoulder' + s], hh), a0 = { ...a, yaw: a.vy }, b = f3Out(a0, r3Fk(a.L, { ...p, turn: 0 }).J['shoulder' + s], hh), d = clamp(fgDot(q, D) * 0.6 - fgDot(b, D) * 0.6, -FG_SHOULDER * a.s, FG_SHOULDER * a.s); const e = (a.L.off && a.L.off[fgNear(D, s)]) || FG_NO; return { fwd: fgDot(b, D) + d + e.f * a.s, H: q.H + e.u * a.s }; };
const fgArm = (L, D, s) => (L.arm && L.arm[fgNear(D, s)]) || { a: L.upperArm + L.foreArm, h: L.hand };   // tay gần thường vẽ dài hơn tay xa
// cẳng tay chặn: điểm 60% cẳng tay nằm ở w, cẳng tay dựng lên
const FG_FORE = 0.6, FG_BRACE = { f: 80, e: 44, lean: 7 };
function fgForeArm(a, p, hh, s, w) {
  const t = f3In(a, w, hh), k = fgSg(s), dir = r3Unit(r3V(-k * 0.15, 0.94, 0.35)); let q = p, aim = r3Add(t, dir, (1 - FG_FORE) * a.L.foreArm);
  for (let n = 0; n < 8; n++) { q = r3Ik(a.L, q, 'wrist' + s, aim, r3V(k * 0.25, -0.5, 0.35)).pose; const J = r3Fk(a.L, q).J, e = r3Add(t, r3Add(J['elbow' + s], r3Add(J['wrist' + s], J['elbow' + s], -1), FG_FORE), -1); if (r3Len(e) < 0.001) break; aim = r3Add(aim, e); }
  return q;
}
function fgHandTo(a, p, hh, s, w) {   // đầu bàn tay tới w, khuỷu buông xuống
  const t = f3In(a, w, hh), k = fgSg(s); let q = p, aim = r3Add(t, r3Add(r3Fk(a.L, p).J['wrist' + s], r3Fk(a.L, p).J['hand' + s], -1));
  for (let n = 0; n < 8; n++) { q = r3Ik(a.L, q, 'wrist' + s, aim, r3V(k * 0.22, -0.4, 0.05)).pose; const e = r3Add(t, r3Fk(a.L, q).J['hand' + s], -1); if (r3Len(e) < 0.001) break; aim = r3Add(aim, e); } return q;
}

/* --- dựng cả đoạn. A0, B0 = {L (đã co theo hình vẽ, có sole), s, X, Z, yaw, p?, g?, lead, guard, stance, tab: thế riêng của nhân vật} ---
   trả {n, fps, keys: {a, b}, events, contacts, marks, notes} */
function fgPlan(A0, B0, beats, o = {}) {
  const fps = o.fps || 30, pace = (o.speed || 1) * 30, F = f => f / sp, grid = t => Math.round(t * fps) / fps, tune = o.tune || {}, stepIn = o.stepIn !== false;
  let sp = pace; const T = {}, C = {}, MV = {}, fin = {}, IK = { a: [], b: [] }, PH = { a: [], b: [] }, CP = {}, EV = [], notes = [], contacts = [], marks = [], other = k => (k === 'a' ? 'b' : 'a');
  const stOf = (k, id) => fgFit(T[k].L, fgStanceIn(T[k].tab, id)), gd = k => FG_GUARDS[T[k].guard] || FG_GUARDS.high, wl = (k, share) => (T[k].lead === 'L' ? share : 1 - share);   // w = phần lực trên chân TRÁI
  // đứng trùng chỗ thì tách ra
  T.a = { ...A0 }; T.b = { ...B0 }; if (Math.hypot(T.a.X - T.b.X, T.a.Z - T.b.Z) < 0.2 * T.a.s) { T.b.X += 0.6 * T.a.s; notes.push({ code: 'MOVED', text: '2 người đứng trùng chỗ nên người B được đẩy ra một chút' }); }
  const guardCh = k => { const G = gd(k), l = T[k].lead, r = fgOther(l), u = l === 'L' ? -1 : 1; return { hy: u * G.hy, turn: -u * G.hy * 0.4, lean: G.lean, side: 0, nod: -G.lean * 0.4, ['f' + l]: G.lead.f, ['o' + l]: G.lead.o, ['e' + l]: G.lead.e, ['h' + l]: G.lead.h, ['f' + r]: G.rear.f, ['o' + r]: G.rear.o, ['e' + r]: G.rear.e, ['h' + r]: G.rear.h, drop: stOf(k, T[k].stance).drop, w: wl(k, stOf(k, T[k].stance).weight), ...wdir(k, FG_WP.guard) }; };
  const KIND = q => (/^(w|drop|hy)$/.test(q) ? 'hip' : /^(turn|lean|side)$/.test(q) ? 'torso' : /^[fo][LR]$/.test(q) ? 'shoulder' : /^e[LR]$/.test(q) ? 'elbow' : /^h[LR]$/.test(q) ? 'wrist' : 'head');
  const set = (k, t0, t1, vals) => { for (const q in vals) fgTo(C[k][q], t0, t1, vals[q]); };
  // hướng vũ khí v = [ra trước, sang bên tay cầm, lên trên] của người k → hướng trong không gian (kênh wx wz wh); không cầm gì = không có kênh
  const wdir = (k, v) => { const w = T[k].weapon; if (!w) return {}; const D = dirOf(k), S1 = f3Out({ X: 0, Z: 0, yaw: T[k].face, s: 1 }, r3V(fgSg(w.side), 0, 0), 0), x = D.X * v[0] + S1.X * v[1], z = D.Z * v[0] + S1.Z * v[1], n = Math.hypot(x, z, v[2]); return { wx: x / n, wz: z / n, wh: v[2] / n }; };
  const woff = (k, v, c) => { const d = wdir(k, v), l = -c * T[k].weapon.length * T[k].s; return [d.wx * l, d.wz * l, d.wh * l]; };   // từ điểm chạm trên vũ khí vào bàn tay
  // như set nhưng qua phần chỉnh pha / tốc độ / biên độ của người dùng, đo quanh mốc chạm tc
  const act = (k, tc, t0, t1, vals) => { const G = guardCh(k); for (const q in vals) { const u = tune[KIND(q)] || {}, m = t => tc + (t - tc) / (u.speed || 1) + F(u.phase || 0), v = q === 'w' ? vals[q] : G[q] + (vals[q] - G[q]) * (u.amp === undefined ? 1 : u.amp); fgTo(C[k][q], Math.max(0, m(t0)), m(t1), v); } };
  const foot = (k, s, t) => { let f = MV[k][s][0].to, m = 'lock', lift = 0, yaw = f.yaw; for (const q of MV[k][s]) { if (t <= q.t0) break; const u = q.t1 > q.t0 ? clamp((t - q.t0) / (q.t1 - q.t0), 0, 1) : 1, e = q.m === 'slide' ? 1 - (1 - u) ** 2.4 : fgStep01(u), p = f; f = { X: lerp(p.X, q.to.X, e), Z: lerp(p.Z, q.to.Z, e) }; yaw = lerp(yaw, q.to.yaw, e); m = u >= 1 ? 'lock' : q.m; lift = q.m === 'step' && u < 1 ? Math.sin(Math.PI * fgStep01(u)) * q.lift : 0; }
    const pitch = Math.max(0, fgVal(C[k]['p' + s], t)) + lift * 420; return { X: f.X, Z: f.Z, H: lift * T[k].s, yaw, pitch: Math.min(48, pitch), m: m === 'lock' && pitch > 0.5 ? 'pivot' : m }; };
  const step = (k, s, t0, t1, to, lift = 0.035) => { MV[k][s].push({ t0, t1, to: { X: to.X, Z: to.Z, yaw: to.yaw === undefined ? fin[k][s].yaw : to.yaw }, m: 'step', lift }); fin[k][s] = { ...fin[k][s], ...MV[k][s][MV[k][s].length - 1].to }; };
  const slide = (k, s, t0, t1, to) => { MV[k][s].push({ t0, t1, to: { X: to.X, Z: to.Z, yaw: fin[k][s].yaw }, m: 'slide', lift: 0 }); fin[k][s] = { ...fin[k][s], X: to.X, Z: to.Z }; };   // cố ý trượt theo quán tính
  const pivot = (k, s, t0, t1, yaw) => { MV[k][s].push({ t0, t1, to: { X: fin[k][s].X, Z: fin[k][s].Z, yaw }, m: 'pivot', lift: 0 }); fin[k][s] = { ...fin[k][s], yaw }; };
  const phase = (k, a, name, t0, t1, s, def) => { const L = PH[k]; while (L.length && L[L.length - 1].t0 >= t0 - 1e-6) L.pop(); if (L.length && L[L.length - 1].t1 > t0) L[L.length - 1].t1 = t0; L.push({ a, k: name, t0, t1, s, def }); };
  const mid = (k, wt, feet = fin[k]) => { const l = fgMid(T[k], feet.L), r = fgMid(T[k], feet.R); return { X: lerp(r.X, l.X, wt), Z: lerp(r.Z, l.Z, wt) }; };
  const faceOf = k => f3Near(f3Face(mid(k, 0.5), mid(other(k), 0.5)), T[k].face), dirOf = k => f3Dir(T[k].face);

  /* vào thế: từ chỗ đang đứng bước vào thủ. Đang ở cuối một đoạn dựng sẵn (key có g) thì đứng tiếp đúng chỗ đó */
  let t = 0; const lead0 = {}; for (const k of ['a', 'b']) {
    const a = T[k], G0 = a.g, p = a.p || {}; a.stance = FG_STANCES[a.stance] ? a.stance : 'stagger'; a.face = f3Near(f3Face(a, T[other(k)]), a.yaw); lead0[k] = a.lead = a.lead || fgLeadForYaw(a.face - (a.cam || 0), a.prev);
    a.tab = fgTabSeen(a, a.face);
    const F0 = G0 || (o.start === 'guard' ? fgFeet({ ...a, yaw: a.face }, stOf(k, a.stance), a.lead) : { L: { ...f3Out(a, r3V(-a.L.hip, 0, a.L.foot / 2), 0), yaw: a.yaw }, R: { ...f3Out(a, r3V(a.L.hip, 0, a.L.foot / 2), 0), yaw: a.yaw } });
    MV[k] = {}; fin[k] = {}; for (const s of ['L', 'R']) { const q = { X: F0[s].X, Z: F0[s].Z, yaw: f3Near(F0[s].yaw, a.face) }; fin[k][s] = q; MV[k][s] = [{ t0: -1, t1: -1, to: q, m: 'lock', lift: 0 }]; }
    const g = guardCh(k), from = o.start === 'guard' && !G0 ? g : { hy: a.yaw - a.face, turn: p.turn || 0, lean: p.lean || 0, side: p.side || 0, nod: p.headNod || 0, fL: p.armFwdL || 0, fR: p.armFwdR || 0, oL: p.armOutL || 0, oR: p.armOutR || 0, eL: p.elbowL || 0, eR: p.elbowR || 0, hL: p.handL || 0, hR: p.handR || 0, drop: G0 ? g.drop : 0.004, w: 0.5, ...(a.weapon ? { wx: a.weapon.dir[0], wz: a.weapon.dir[1], wh: a.weapon.dir[2] } : {}) };
    C[k] = {}; for (const q in g) C[k][q] = [[0, from[q]]]; C[k].pL = [[0, 0]]; C[k].pR = [[0, 0]]; T[k].tw = [p.armTwistL || 0, p.armTwistR || 0];
  }
  const enter = (k, t0) => {   // mỗi lần 1 chân: dồn lực sang chân kia trước, đặt xuống rồi mới chuyển lực
    const st = stOf(k, T[k].stance), c = mid(k, 0.5), want = fgFeet({ ...T[k], X: c.X + dirOf(k).X * T[k].L.foot * T[k].s * 0.5, Z: c.Z + dirOf(k).Z * T[k].L.foot * T[k].s * 0.5, yaw: T[k].face }, st, T[k].lead), far = s => Math.hypot(want[s].X - fin[k][s].X, want[s].Z - fin[k][s].Z) / T[k].s > 0.03; let u = t0; const g = guardCh(k), l = T[k].lead, r = fgOther(l);
    set(k, t0, t0 + F(12), { ...g, w: C[k].w[C[k].w.length - 1][1] }); fgTo(C[k].w, t0, t0 + F(1), fgVal(C[k].w, t0));
    for (const s of [l, r]) { if (!far(s)) { if (Math.abs(want[s].yaw - fin[k][s].yaw) > 4) pivot(k, s, u, u + F(6), want[s].yaw); continue; } set(k, u, u + F(4), { w: s === 'L' ? 0.08 : 0.92 }); step(k, s, u + F(3), u + F(9), want[s]); u += F(9); }
    set(k, u, u + F(5), { w: g.w }); phase(k, 'guard', 'step', t0, u, l); phase(k, 'guard', 'guard', u, 1e9, l); return u + F(5);
  };
  t = Math.max(...['a', 'b'].map((k, n) => enter(k, F(n * 2)))); if (t < F(8)) t = F(8); if (o.lead) t += F(o.lead);

  // k dời tới trước d px (âm = lùi): chân đi trước theo hướng đi, chân kia theo sau. Trả thời điểm xong
  const walk = (k, d, t0) => {
    const a = T[k], D = dirOf(k), n = Math.max(1, Math.ceil(Math.abs(d) / (0.12 * a.s))), one = d / n, l = a.lead, first = d >= 0 ? l : fgOther(l), g = guardCh(k); let u = t0;
    for (let i = 0; i < n; i++) { set(k, u, u + F(3), { w: first === 'L' ? 0.2 : 0.8, drop: g.drop + 0.012 }); set(k, u + F(4), u + F(9), { w: first === 'L' ? 0.42 : 0.58 }); step(k, first, u + F(3), u + F(9), fgMove(fin[k][first], D, one)); set(k, u + F(9), u + F(12), { w: first === 'L' ? 0.8 : 0.2 }); step(k, fgOther(first), u + F(10), u + F(16), fgMove(fin[k][fgOther(first)], D, one)); u += F(16); set(k, u - F(1), u + F(3), { w: g.w, drop: g.drop }); }
    phase(k, 'step', 'step', t0, u + F(2), l); phase(k, 'guard', 'guard', u + F(2), 1e9, l); return u + F(2);
  };
  const back = (k, t0, d, both) => {   // lùi về thế thủ: chân trước rút về, (tuỳ) chân sau lùi thêm
    const D = dirOf(k), l = T[k].lead, r = fgOther(l), st = stOf(k, T[k].stance); let u = t0;
    if (both && fgDot(fin[k][l], D) - fgDot(fin[k][r], D) > st.length * T[k].s) {   // đang đứng dài: rút chân trước về trước, rồi chân sau mới lùi (không xoạc)
      const f = fgFeet({ ...T[k], X: 0, Z: 0, yaw: T[k].face }, st, l), at = { X: fin[k][r].X + f[l].X - f[r].X, Z: fin[k][r].Z + f[l].Z - f[r].Z, yaw: f[l].yaw }; step(k, l, u + F(1), u + F(8), fgMove(at, D, -d), 0.03); u += F(8);
      set(k, u, u + F(4), { w: wl(k, 0.88) }); step(k, r, u + F(3), u + F(10), fgMove(fin[k][r], D, -d), 0.03); return u + F(10);
    }
    if (both) { step(k, r, u, u + F(7), fgMove(fin[k][r], D, -d), 0.03); u += F(7); set(k, u - F(2), u + F(3), { w: wl(k, 0.06) }); }
    const c = fin[k][r], a = { ...T[k], X: c.X + D.X * st.length * T[k].s / 2, Z: c.Z + D.Z * st.length * T[k].s / 2, yaw: T[k].face }, w0 = fgFeet(a, st, l), dx = c.X - w0[r].X, dz = c.Z - w0[r].Z; step(k, l, u + F(1), u + F(8), { X: w0[l].X + dx, Z: w0[l].Z + dz, yaw: w0[l].yaw }, 0.03); return u + F(8);
  };
  // dáng lúc chạm của người đánh, để biết tay với xa bao nhiêu (đo từ hông, theo hướng mặt)
  const hitPose = (k, M, s) => { const q = M.hit, g = guardCh(k), z = fgSg(s), r = fgOther(s); return { hy: z * q.hy, p: r3Clean({ turn: z * q.turn, lean: q.lean, ['armFwd' + s]: q.f, ['armOut' + s]: q.o, ['elbow' + s]: q.e, ['armFwd' + r]: q.f2, ['elbow' + r]: q.e2, headNod: g.nod }) }; };
  const reachOf = (k, M, s, Hw, wt, feet) => { const P = hitPose(k, M, s), a = { ...T[k], X: 0, Z: 0, yaw: T[k].face + P.hy }, D = dirOf(k), m = mid(k, wt, feet), hh = Math.min(fgHipMax({ ...a, X: m.X, Z: m.Z }, feet), fgStand(a.L) - stOf(k, M.stance).drop), wo = M.weapon && T[k].weapon ? woff(k, M.dirs.hit, M.c) : [0, 0, 0], sh = fgShoulder({ ...a, vy: T[k].face }, P.p, s, hh, D), ar = fgArm(a.L, D, s), R = (ar.a * FG_ARM + ar.h * 0.92) * a.s, dh = clamp(Hw + wo[2] - sh.H, -0.62 * R, 0.62 * R); return { fwd: sh.fwd + Math.sqrt(R * R - dh * dh) - (wo[0] * D.X + wo[1] * D.Z), H: sh.H + dh - wo[2], hh, shH: sh.H }; };
  // chỗ bị nhắm trên người đỡ: trả {fwd: cách hông theo hướng mặt của họ, H, o: từ điểm chạm vào xương}
  const spotOf = (d, re, wt) => { const g = guardCh(d), a = { ...T[d], X: 0, Z: 0, yaw: T[d].face + g.hy }, m = mid(d, wt), hh = Math.min(fgHipMax({ ...a, X: m.X, Z: m.Z }, fin[d]), fgStand(a.L) - g.drop - (re === 'block' ? 0.025 : 0)), J = r3Fk(a.L, r3Clean({ turn: g.turn, lean: g.lean })).J, D = dirOf(d), at = v => f3Out(a, v, hh);
    if (re === 'block') { const s = T[d].weapon ? T[d].weapon.side : T[d].lead, p = r3Clean({ turn: g.turn, lean: FG_BRACE.lean, ['armFwd' + s]: FG_BRACE.f, ['elbow' + s]: FG_BRACE.e }), Q = r3Fk(a.L, p).J, w = at(r3Add(Q['elbow' + s], r3Add(Q['wrist' + s], Q['elbow' + s], -1), FG_FORE)), sh = fgShoulder({ ...a, vy: T[d].face }, p, s, hh, D); return { fwd: fgDot(w, D) - fgDot(at(Q['shoulder' + s]), D) + sh.fwd - 0.035 * a.s, H: w.H - at(Q['shoulder' + s]).H + sh.H, r: 0.02 * a.s }; }
    const c = at(J.chest), e = (a.L.off && a.L.off.chest) || FG_NO; return { fwd: fgDot(c, D) + (e.f + 0.095) * a.s, H: c.H + (e.u - 0.02) * a.s, r: 0.095 * a.s }; };

  // đòn 1 người tự làm; trả thời điểm xong
  const solo = (k, bt, n, t0) => {
    const g = guardCh(k), l = T[k].lead, r = fgOther(l), q = FG_ATK[bt.atk].tm;
    if (bt.atk === 'swap') {   // chân sau bước lên thành chân trước, chỉ đổi lực sau khi đặt xuống
      const st = stOf(k, T[k].stance); set(k, t0, t0 + F(5), { w: l === 'L' ? 0.92 : 0.08 }); T[k].lead = r; const c = fin[k][l], w0 = fgFeet({ ...T[k], X: 0, Z: 0, yaw: T[k].face }, st, r), to = { X: c.X + w0[r].X - w0[l].X, Z: c.Z + w0[r].Z - w0[l].Z, yaw: w0[r].yaw };
      step(k, r, t0 + F(5), t0 + F(14), to, 0.045); pivot(k, l, t0 + F(7), t0 + F(14), w0[l].yaw); set(k, t0 + F(5), t0 + F(18), { ...guardCh(k), w: l === 'L' ? 0.9 : 0.1 }); set(k, t0 + F(14), t0 + F(19), { w: guardCh(k).w }); phase(k, 'step', 'step', t0, t0 + F(19), r); phase(k, 'guard', 'guard', t0 + F(19), 1e9, r); return t0 + F(q.end);
    } else if (bt.atk === 'charge') {   // 2 tay vòng tròn rồi hạ về đan điền
      const st = stOf(k, 'horse'); set(k, t0, t0 + F(8), { drop: st.drop, w: wl(k, 0.5), hy: g.hy * 0.4 }); [[8, 10, 60, 60], [18, 150, 40, 40], [28, 90, 6, 90], [38, 34, 6, 96], [44, 34, 6, 96]].reduce((p, [f, a, out, e]) => { for (const s of ['L', 'R']) set(k, t0 + F(p), t0 + F(f), { ['f' + s]: a, ['o' + s]: out, ['e' + s]: e }); return f; }, 0);
      phase(k, 'charge', 'load', t0, t0 + F(8), l); phase(k, 'charge', 'coil', t0 + F(8), t0 + F(44), l); set(k, t0 + F(44), t0 + F(54), g); phase(k, 'guard', 'guard', t0 + F(54), 1e9, l); EV.push({ t: grid(t0 + F(40)), by: k, kind: 'charge', pow: 0.5, beat: n }); return t0 + F(q.end);
    }
    return t0 + F(q.end);
  };
  // 💥 đấu chưởng: cả hai dồn từ thế thấp sang cung bộ, đẩy 2 tay về phía nhau, GIỮ (holdMs), rồi cùng bị dội lùi trượt theo quán tính, chống lại, thu thế
  const clash = (bt, n, t0) => {
    const q = FG_ATK.clash.tm, M = FG_ATK.palm2, h = M.hit, cl = M.coil, s = T.a.s, id = 'fg' + n + '-' + (o.uid || ''), gap = Math.hypot(mid('a', 0.5).X - mid('b', 0.5).X, mid('a', 0.5).Z - mid('b', 0.5).Z), more = Number.isFinite(bt.distance) ? gap - bt.distance * s : 0; let t1 = t0;
    if (Math.abs(more) > 0.04 * s) t1 = Math.max(walk('a', more / 2, t0), walk('b', more / 2, t0));
    const tl = grid(t1 + F(q.hit)), tr = grid(tl + (Number.isFinite(bt.holdMs) ? bt.holdMs / 1000 : 1)), at = f => tl + F(f - q.hit), e = f => tr + F(f), two = v => ({ hy: 0, turn: 0, lean: v.lean, fL: v.f, fR: v.f, oL: v.o, oR: v.o, eL: v.e, eR: v.e, hL: v.h, hR: v.h }); let done = tr;
    for (const k of ['a', 'b']) {
      const g = guardCh(k), l = T[k].lead, r = fgOther(l), D = dirOf(k), bow = stOf(k, 'bow'), ld = stOf(k, 'horse'), x = clamp((bow.length + 0.02) * T[k].s - (fgDot(fin[k][l], D) - fgDot(fin[k][r], D)), 0, 0.17 * T[k].s), ry = fin[k][r].yaw;
      phase(k, 'clash', 'load', t1, at(q.load), l); phase(k, 'clash', 'coil', at(q.load), at(q.coil), l); phase(k, 'clash', 'drive', at(q.coil), at(q.strike), l); phase(k, 'clash', 'strike', at(q.strike), tl, l); phase(k, 'clash', 'hold', tl, tr, l); phase(k, 'clash', 'knock', tr, e(9), l); phase(k, 'clash', 'brace', e(9), e(20), l); phase(k, 'clash', 'settle', e(20), e(40), l); phase(k, 'guard', 'guard', e(40), 1e9, l);
      act(k, tl, t1, at(q.load), { drop: ld.drop, w: wl(k, 0.42), lean: g.lean - 2 }); act(k, tl, at(q.load), at(q.coil), { ...two(cl), nod: 2 }); if (x > 0.012 * T[k].s) step(k, l, at(q.load + 2), at(q.coil + 1), { ...fgMove(fin[k][l], D, x), yaw: T[k].face - fgSg(l) * bow.toeL }, 0.03);
      act(k, tl, at(q.coil + 1), at(q.hit - 1), { w: wl(k, bow.weight), drop: bow.drop + 0.01 }); act(k, tl, at(q.coil + 2), tl, { lean: h.lean, nod: -h.lean * 0.6 }); act(k, tl, at(q.strike - 2), tl, { fL: h.f, fR: h.f, oL: h.o, oR: h.o }); act(k, tl, at(q.strike), tl, { eL: h.e, eR: h.e }); act(k, tl, at(q.hit - 2), at(q.hit + 1), { hL: h.h, hR: h.h });
      set(k, at(q.coil), tl, { ['p' + r]: 24 }); pivot(k, r, at(q.coil), at(q.drive), T[k].face - fgSg(r) * bow.toeR * 0.45); act(k, tl, tl, tr, { w: wl(k, Math.min(0.86, bow.weight + 0.08)), lean: h.lean + 4, drop: bow.drop + 0.025 });   // giữ thế đẩy: người dồn thêm dần
      // dội lùi: 2 chân cùng trượt, thân ngửa rồi chúi lại chống, sau đó chân trước rút về
      const d = 0.24 * T[k].s; set(k, tr, e(3), { ['p' + r]: 0 }); for (const u of ['L', 'R']) slide(k, u, tr, e(16), fgMove(fin[k][u], D, -d));
      set(k, tr, e(5), { w: wl(k, 0.22), lean: -11, nod: 14, eL: 52, eR: 52, fL: 74, fR: 74, oL: 12, oR: 12 }); set(k, e(5), e(13), { w: wl(k, 0.34), lean: 13, nod: -5, drop: bow.drop + 0.04 }); set(k, e(13), e(20), { lean: 8 }); pivot(k, r, e(17), e(21), ry); set(k, e(20), e(36), { ...g, w: wl(k, 0.14) }); const b = back(k, e(22), 0, false); fgTo(C[k].w, b, b + F(5), g.w); done = Math.max(done, b + F(6), e(38));
      EV.push({ id: id + k, t: tl, by: k, kind: 'clash', pow: 1, beat: n, move: 'clash', limb: 'hand' + r }, { id: id + k + 'r', t: tr, by: k, kind: 'recoil', pow: 1, beat: n, move: 'clash', limb: 'hand' + r });
    }
    marks.push({ beat: n, by: 'both', atk: 'clash', re: null, from: grid(t0), start: grid(t1), at: tl, recoil: tr, to: grid(done) }); return done;
  };

  beats.forEach((bt, n) => {
    sp = pace * (bt.speed || 1); const k = bt.by === 'b' ? 'b' : 'a', d = other(k), M = FG_ATK[bt.atk], q = M.tm, nx = beats[n + 1];
    T[k].face = faceOf(k); T[d].face = faceOf(d);
    if (bt.atk === 'clash') { t = clash(bt, n, t); return; }
    if (M.solo) {
      const t0 = t; let end = t0; for (const w of bt.by === 'both' ? ['a', 'b'] : [k]) end = Math.max(end, solo(w, bt, n, t0)); t = end; marks.push({ beat: n, by: bt.by, atk: bt.atk, re: null, from: grid(t0), at: null, to: grid(t) }); return;
    }
    let re = bt.re; const actorWeapon = M.weapon ? T[k].weapon : null, defenderWeapon = re === 'block' ? T[d].weapon : null, s = actorWeapon ? actorWeapon.side : bt.hand === 'L' || bt.hand === 'R' ? bt.hand : fgOther(T[k].lead), s2 = fgOther(s), z = fgSg(s), D = dirOf(k), l = T[k].lead, r = fgOther(l), g = guardCh(k), bow = stOf(k, M.stance), ld = stOf(k, M.load), ranged = !!bt.ranged && bt.atk === 'finger', weaponOff = actorWeapon ? woff(k, M.dirs.hit, M.c) : [0, 0, 0];
    const wHit = bt.atk === 'finger' ? 0.6 : bow.weight, wB = re === 'block' ? 0.42 : re === 'dodge' ? stOf(d, T[d].stance).weight : 0.42, sp0 = spotOf(d, re === 'miss' ? 'hit' : re, wl(d, wB)), len = fgDot(fin[k][l], D) - fgDot(fin[k][r], D), addMax = clamp((bow.length + 0.02) * T[k].s - len, 0, 0.17 * T[k].s);
    // khoảng cách: chân trước bước thêm x trong lúc lấy đà, còn thiếu bao nhiêu thì bước vào trước
    const mB = mid(d, wl(d, wB)), Wf = fgDot(mB, D) - sp0.fwd, need = x => { const ft = { ...fin[k], [l]: fgMove(fin[k][l], D, x) }, R = reachOf(k, M, s, sp0.H, wl(k, wHit), ft); return { gap: Wf - (fgDot(mid(k, wl(k, wHit), ft), D) + R.fwd), R }; };
    let x = addMax, N = need(x), y = N.gap, miss = null; if (Math.abs(y) < 0.05 * T[k].s) { x = clamp(x + y / wHit, 0, 0.2 * T[k].s); N = need(x); y = 0; }
    if (re === 'miss') { miss = 'short'; y = Math.min(y, 0) + Math.min(0, N.gap - 0.12 * T[k].s); if (N.gap > 0.12 * T[k].s) y = 0; }
    else if (!stepIn && y > 0 && !ranged) { miss = 'range'; re = 'miss'; y = 0; notes.push({ code: 'OUT_OF_RANGE', beat: n, text: `Lượt ${n + 1}: xa quá tầm ${(N.gap / T[k].s).toFixed(2)} chiều cao nên đánh hụt` }); }
    const fx = o.fix; if (fx) { miss = re === 'miss' ? 'short' : null; y = 0; }   // 🥢 đổi phản ứng (beat-pair.js): đòn đã có sẵn, điểm chạm fx.W cố định, chỉ lấy phần của người kia
    const t00 = t; if (ranged) { y = 0; x = Math.min(x, 0.04 * T[k].s); } if (Math.abs(y) > 0.02 * T[k].s) t = walk(k, y, t);
    const t0 = t, tl = grid(t0 + F(q.hit)), at = f => tl + F(f - q.hit), ft = { ...fin[k], [l]: fgMove(fin[k][l], D, x) }, R = reachOf(k, M, s, sp0.H, wl(k, wHit), ft), pk = mid(k, wl(k, wHit), ft);
    if (Math.abs(R.H - sp0.H) > 0.02 * T[k].s) notes.push({ code: 'AIM_MOVED', beat: n, text: `Lượt ${n + 1}: 2 người cao thấp khác nhau, đòn nhắm ${R.H < sp0.H ? 'thấp' : 'cao'} hơn ${(Math.abs(R.H - sp0.H) / T[d].s).toFixed(2)} chiều cao` });
    // điểm chạm chung trong không gian: nằm trên người kia (hụt / né: chỗ người kia vừa đứng, hoặc hết tầm tay)
    const endF = fgDot(pk, D) + R.fwd, wf = miss || ranged ? Math.min(endF, miss ? endF : Wf) : Wf, side = { X: mB.X - D.X * fgDot(mB, D), Z: mB.Z - D.Z * fgDot(mB, D) }, W0 = fx ? { ...fx.W } : { X: side.X + D.X * wf, Z: side.Z + D.Z * wf, H: clamp(R.H, 0.05 * T[k].s, 1.2 * T[k].s) };
    const goalF = Wf, fly = ranged ? Math.max(0, goalF - endF) / (FG_SHOT * T[k].s) : 0, tc = ranged ? grid(tl + Math.max(fly, 1 / fps)) : tl, id = 'fg' + n + '-' + (o.uid || ''), hold = at(q.hold), rel = tc + F(q.hold - q.hit), Wg = ranged && !fx ? { ...W0, X: side.X + D.X * goalF, Z: side.Z + D.Z * goalF, H: sp0.H } : W0;
    const push = (M.push || 0) * T[k].s, Wt = u => fgMove(W0, D, re === 'block' || re === 'hit' ? push * fgStep01((u - tl) / Math.max(1e-3, hold - tl)) : 0);

    /* người đánh */
    const cl = M.coil, h = M.hit, side2 = (c, v) => ({ hy: z * v.hy, turn: z * v.turn, lean: v.lean, ['f' + s]: v.f, ['o' + s]: v.o, ['e' + s]: v.e, ['h' + s]: v.h, ['f' + s2]: v.f2, ['o' + s2]: v.o2, ['e' + s2]: v.e2, ...c }), pick = (v, re2) => Object.fromEntries(Object.entries(v).filter(([c]) => re2.test(c)));
    phase(k, bt.atk, 'load', at(0), at(q.load), s); phase(k, bt.atk, 'coil', at(q.load), at(q.coil + 0.5), s); phase(k, bt.atk, 'drive', at(q.coil + 0.5), at(q.strike), s); phase(k, bt.atk, 'strike', at(q.strike), tl, s); phase(k, bt.atk, 'contact', tl, tl + 1 / fps, s); phase(k, bt.atk, 'hold', tl + 1 / fps, at(q.rec), s); phase(k, bt.atk, 'recover', at(q.rec), at(q.end), s); phase(k, 'guard', 'guard', at(q.end), 1e9, l);
    act(k, tl, at(0), at(q.load), { drop: ld.drop, w: wl(k, ld.weight + 0.08), lean: g.lean - 2 }); act(k, tl, at(q.load), at(q.coil - 4), { w: wl(k, ld.weight), drop: ld.drop }); act(k, tl, at(q.coil - 4), at(q.coil + 1), { w: wl(k, ld.weight + 0.08) });
    const cv = side2({}, cl); act(k, tl, at(q.load - 2), at(q.coil), pick(cv, /^(hy|turn|lean)/)); act(k, tl, at(q.load), at(q.coil), pick(cv, /^[foeh][LR]/)); act(k, tl, at(q.load), at(q.coil), { nod: -cl.lean * 0.5 });
    // vũ khí: chĩa đúng hướng chạm từ lúc tl tới hết giữ, không qua phần chỉnh của người dùng (lệch hướng là mũi trượt khỏi điểm chạm)
    if (actorWeapon) { set(k, at(q.load - 2), at(q.coil), wdir(k, M.dirs.coil)); set(k, at(q.strike - 2), tl, wdir(k, M.dirs.hit)); set(k, hold, at(q.rec + 3), wdir(k, M.dirs.thru)); }
    // chuỗi phát lực: hông xong ở drive, thân đuổi theo tới lúc chạm, vai đi trước khuỷu
    act(k, tl, at(q.coil + 1), at(q.drive), { hy: z * h.hy }); act(k, tl, at(q.coil + 1), at(q.hit - 1), { w: wl(k, wHit), drop: bow.drop + 0.01 }); act(k, tl, at(q.coil + 2), at(q.hit), { turn: z * h.turn, lean: h.lean, nod: -h.lean * 0.6 });
    act(k, tl, at(q.strike - 2), at(q.hit), { ['f' + s]: h.f, ['o' + s]: h.o, ['f' + s2]: h.f2, ['o' + s2]: h.o2, ['e' + s2]: h.e2 }); act(k, tl, at(q.strike), at(q.hit), { ['e' + s]: h.e }); act(k, tl, at(q.hit - 2), at(q.hit + 1), { ['h' + s]: h.h });
    act(k, tl, tl, hold, { w: wl(k, Math.min(0.86, wHit + 0.07)), lean: h.lean + 3 });   // cả người đẩy theo lúc giữ tiếp xúc, tay không phải tự dài ra
    if (M.both) { act(k, tl, at(q.strike), at(q.hit), { ['e' + s2]: h.e }); act(k, tl, at(q.hit - 2), at(q.hit + 1), { ['h' + s2]: h.h }); }
    if (x > 0.012 * T[k].s) step(k, l, at(Math.min(q.coil - 7, q.load + 1)), at(q.coil + 1), { ...ft[l], yaw: T[k].face - fgSg(l) * bow.toeL }, 0.03);
    // chân sau đạp: gót nhấc, xoay trên mũi chân (mũi chân đứng yên)
    const heel = bt.atk === 'finger' ? 16 : 26, ry = fin[k][r].yaw; act(k, tl, at(q.coil), at(q.hit), {}); set(k, at(q.coil), at(q.hit), { ['p' + r]: heel }); pivot(k, r, at(q.coil), at(q.drive), T[k].face - fgSg(r) * bow.toeR * 0.45);
    set(k, at(q.rec), at(q.rec + 6), { ['p' + r]: 0 }); pivot(k, r, at(q.rec), at(q.rec + 6), ry);
    act(k, tl, at(q.rec - 1), at(q.end), { ...g, w: wl(k, 0.16) }); const stay = Math.abs(fgDot(ft[l], D) - fgDot(ft[r], D) - stOf(k, T[k].stance).length * T[k].s) < 0.02 * T[k].s;
    if (stay && !(!nx && re === 'dodge')) fgTo(C[k].w, at(q.rec - 1), at(q.end), g.w); else { fgTo(C[k].w, at(q.rec), at(q.rec + 4), wl(k, 0.12)); const tight = Math.hypot(mid(k, 0.5).X - mid(d, 0.5).X, mid(k, 0.5).Z - mid(d, 0.5).Z) < 0.72 * T[k].s && !nx, e = back(k, at(q.rec + 3), tight ? 0.08 * T[k].s : 0, tight); fgTo(C[k].w, e, e + F(4), g.w); }
    IK[k].push({ limb: 'hand' + s, t0: at(q.strike), tc: tl, t1: hold, t2: hold + F(6), W: Wt, id, o: weaponOff, ...(actorWeapon ? { wc: M.c } : {}), free: !!miss || ranged || re === 'dodge' }); if (M.both) IK[k].push({ limb: 'hand' + s2, t0: at(q.strike), tc: tl, t1: hold, t2: hold + F(6), W: Wt, id: id + 'x', free: true });
    const ev = (kk, tt, extra) => { const e = { id, t: tt, by: k, kind: kk, pow: M.pow, beat: n, move: bt.atk, limb: 'hand' + s, W: ranged && kk !== 'release' ? Wg : W0, ranged, ...(actorWeapon ? { weaponId: actorWeapon.id } : {}), ...(defenderWeapon ? { targetWeaponId: defenderWeapon.id } : {}), ...extra }; EV.push(e); return e; };
    EV.push({ id: id + 's', t: grid(at(q.strike)), by: k, kind: 'swing', pow: 0.4, beat: n, move: bt.atk, limb: 'hand' + s, ...(actorWeapon ? { weaponId: actorWeapon.id } : {}) }); if (ranged) ev('release', tl, { id: id + 'r' }); if (heel) EV.push({ id: id + 'p', t: grid(at(q.coil + 2)), by: k, kind: 'push', pow: 0.4, beat: n, move: bt.atk, limb: 'foot' + r });
    ev(re === 'miss' ? 'miss' : re, tc, { reason: miss, launch: ranged ? tl : null }); CP[n] = { t: tc };

    /* người kia */
    const gB = guardCh(d), lB = defenderWeapon ? defenderWeapon.side : T[d].lead, rB = fgOther(lB), DB = dirOf(d), bk = { X: -DB.X, Z: -DB.Z }, c = f => tc + F(f), counter = nx && !FG_ATK[nx.atk].solo && (nx.by === 'b' ? 'b' : 'a') === d, pw = M.pow, off = r1 => [bk.X * r1, bk.Z * r1, 0]; let done = tc;
    const em = stOf(d, 'empty');
    // điểm chạm không dời được: người kia tự bước vào / lùi ra cho vừa, từng chân một, xong trước lúc phản ứng
    if (fx) {
      const far = fgDot(fx.W, D) - Wf + (re === 'miss' ? 0.2 * T[d].s : 0), mv = /^(dodge|miss)$/.test(re) ? Math.max(0, far) : far; fx.move = mv / T[d].s;
      if (Math.abs(fx.move) > 0.025) { const a = mv < 0 ? T[d].lead : fgOther(T[d].lead), b = fgOther(a), z0 = tc - fx.pre, z1 = c(-9), h = (z1 - z0) / 2; set(d, z0, z0 + h * 0.8, { w: a === 'L' ? 0.3 : 0.7 }); step(d, a, z0 + h * 0.3, z0 + h, fgMove(fin[d][a], D, mv), 0.03); set(d, z0 + h * 0.8, z0 + h * 1.7, { w: a === 'L' ? 0.7 : 0.3 }); step(d, b, z0 + h * 1.2, z1, fgMove(fin[d][b], D, mv), 0.03); phase(d, 'step', 'step', z0, z1, a); phase(d, 'guard', 'guard', z1, 1e9, a); set(d, z1, z1 + F(5), { w: gB.w }); }
    }
    if (re === 'block') {
      const hd = F(q.hold - q.hit), e = f => rel + F(f); phase(d, 'block', 'brace', c(-11), tc, lB, 1); phase(d, 'block', 'absorb', tc, rel, lB, 1); phase(d, 'block', 'knock', rel, e(5), lB, 1); phase(d, 'block', 'settle', e(5), e(18), lB, 1); phase(d, 'guard', 'guard', e(18), 1e9, lB);
      set(d, c(-12), c(-3), { drop: gB.drop + 0.025, lean: FG_BRACE.lean, nod: -5, w: wl(d, 0.42), ['f' + lB]: FG_BRACE.f, ['e' + lB]: FG_BRACE.e, ['o' + lB]: 0, ['f' + rB]: -8, ['e' + rB]: 96 });
      set(d, tc, rel, { lean: 4, drop: gB.drop + 0.035 }); set(d, rel, e(5), { w: wl(d, -0.06 * pw - 0.02), lean: -16 * pw, nod: 15 * pw, drop: em.drop + 0.012, ['f' + lB]: 86, ['e' + lB]: 58, ['f' + rB]: 16, ['o' + rB]: 30 });   // khuỷu nhún trước (rel), rồi hông mới lùi
      set(d, e(5), e(11), { lean: 6, nod: -4, w: wl(d, 0.02) }); const dn = back(d, e(5), 0.12 * T[d].s, false); done = dn; set(d, e(9), e(18), { ...gB, w: wl(d, 0.05) }); fgTo(C[d].w, dn, dn + F(5), gB.w);
      const wc = defenderWeapon ? Math.round(Math.min(0.5, FG_WP.under / defenderWeapon.length) * 100) / 100 : 0, defOff = defenderWeapon ? woff(d, FG_WP.block, wc) : off(sp0.r);   // đỡ bằng vũ khí: dựng lên trước mặt, tay nắm ngay dưới chỗ chạm
      if (defenderWeapon) { set(d, c(-12), c(-2), wdir(d, FG_WP.block)); set(d, rel, e(5), wdir(d, FG_WP.knock)); set(d, e(9), e(18), wdir(d, FG_WP.guard)); }
      IK[d].push({ limb: defenderWeapon ? 'hand' + lB : 'fore' + lB, t0: c(-10), tc: c(-1), t1: rel, t2: e(3), W: u => Wt(Math.max(u, tl)), id, o: defOff, ...(defenderWeapon ? { wc } : {}), carry: rel }); void hd;
    } else if (re === 'hit') {
      const e = f => rel + F(f); phase(d, 'hit', 'absorb', tc, rel, lB, 1); phase(d, 'hit', 'knock', rel, e(6), lB, 1); phase(d, 'hit', 'settle', e(6), e(24), lB, 1); phase(d, 'guard', 'guard', e(24), 1e9, lB);
      set(d, c(-4), tc, { w: wl(d, 0.42) }); set(d, tc, rel, { w: wl(d, 0.3), lean: gB.lean + 5 }); set(d, rel, e(5), { w: wl(d, 0.04), lean: -16 * pw, nod: 22 * pw, side: 6 * pw, drop: gB.drop + 0.03, fL: gB.fL + 26, fR: gB.fR + 30, oL: 26, oR: 30, eL: 40, eR: 46 });
      const dn = back(d, e(2), (0.06 + 0.07 * pw) * T[d].s, true); set(d, e(5), e(12), { lean: 12, nod: -6, side: 0 }); set(d, e(12), e(24), { ...gB, w: wl(d, 0.06) }); fgTo(C[d].w, dn, dn + F(5), gB.w); done = dn; IK[d].push({ limb: 'chest', t0: tc, tc, t1: rel, t2: rel, W: Wt, id, o: off(sp0.r) });
    } else if (re === 'dodge') {
      phase(d, 'dodge', 'dodge', c(-8), c(3), lB, 1); phase(d, 'dodge', 'settle', c(3), c(14), lB, 1); phase(d, 'guard', 'guard', c(14), 1e9, lB); const u = lB === 'L' ? 1 : -1;
      set(d, c(-8), c(-1), { w: wl(d, 0.04), lean: -15, side: 9 * u, nod: 9, drop: em.drop + 0.018, turn: gB.turn - 14 * u, ['f' + lB]: 52, ['e' + lB]: 84, ['o' + lB]: 14 }); set(d, c(3), c(14), gB); done = c(12);
    }
    const end = at(q.end); marks.push({ beat: n, by: k, atk: bt.atk, re, hand: s, from: grid(t00), start: grid(t0), at: tc, launch: tl, release: grid(rel), to: grid(end), reach: { fwd: R.fwd / T[k].s } });
    contacts.push({ id, beat: n, by: k, kind: re === 'miss' ? 'miss' : re, reason: miss, t: tc, X: (ranged ? Wg : W0).X, Z: (ranged ? Wg : W0).Z, H: (ranged ? Wg : W0).H, ...(actorWeapon ? { weaponId: actorWeapon.id } : {}), ...(defenderWeapon ? { targetWeaponId: defenderWeapon.id } : {}) });
    t = counter ? Math.max(done + F(1), tc + F(14)) : Math.max(end + F(2), done + F(6));
  });
  sp = pace; const tEnd = Math.max(t, ...['a', 'b'].flatMap(k => [...MV[k].L, ...MV[k].R].map(m => m.t1))) + F(o.tail === undefined ? 14 : o.tail), n = Math.max(1, Math.round(tEnd * fps));

  /* lượt 1: chỗ bàn chân, hông (chưa có độ cao) từng hình */
  const raw = { a: [], b: [] }, keys = { a: [], b: [] };
  for (const k of ['a', 'b']) {
    const fc = []; for (let i = 0; i <= n; i++) {
      const u = i / fps, ch = {}; for (const c in C[k]) ch[c] = fgVal(C[k][c], u); const br = Math.sin(u * 2 * Math.PI / (k === 'a' ? 2.6 : 3.1) + (k === 'a' ? 0 : 2)); ch.lean += 0.9 * br; ch.drop += 0.003 * br; ch.fL += 1.2 * br; ch.fR -= 1.2 * br;
      const ft = { L: foot(k, 'L', u), R: foot(k, 'R', u) }, a = { ...T[k], yaw: T[k].face + ch.hy }, m = mid(k, ch.w, ft); a.X = m.X; a.Z = m.Z; raw[k].push({ a, ch, ft, top: Math.min(fgHipMax(a, ft), fgStand(a.L) - Math.max(0, ch.drop)) }); fc.push(0);
    }
    // hông cao: nhỏ nhất trong cửa sổ rồi trung bình, nên mượt mà không bao giờ vượt tầm chân
    const w = Math.max(1, Math.round(0.12 * fps)), low = raw[k].map((_, i) => Math.min(...raw[k].slice(Math.max(0, i - w), i + w + 1).map(q => q.top))); raw[k].forEach((q, i) => { let sm = 0, c = 0; for (let j = i - w; j <= i + w; j++) { sm += low[clamp(j, 0, n)]; c++; } q.hh = Math.min(q.top, sm / c); });
  }
  /* lượt 2: dáng */
  const phAt = (k, u) => { const q = PH[k].filter(p => p.t0 <= u + 1e-6).pop() || PH[k][0]; return { a: q.a, k: q.k, u: q.t1 > 1e8 ? 0 : Math.round(clamp((u - q.t0) / Math.max(1e-3, q.t1 - q.t0), 0, 1) * 1000) / 1000, s: q.s || 'R', ...(q.def ? { r: 'def' } : {}) }; };
  for (const k of ['a', 'b']) for (let i = 0; i <= n; i++) {
    const { a, ch, ft, hh } = raw[k][i], u = i / fps; let p = r3Clean({ turn: ch.turn, lean: ch.lean, side: ch.side, headNod: ch.nod, ...Object.fromEntries(['L', 'R'].flatMap(s => [['armFwd' + s, ch['f' + s]], ['armOut' + s, ch['o' + s]], ['elbow' + s, Math.max(0, ch['e' + s])], ['hand' + s, ch['h' + s]]])) }), tt = null, near = null;
    for (const q of IK[k]) {
      if (u < q.t0 - 1e-6 || u > q.t2 + 1e-6 || q.limb === 'chest' && u > q.t1 + 1e-6) continue; const on = u >= q.tc - 1e-6 && u <= q.t1 + 1e-6, m = on ? 1 : u < q.tc ? fgStep01((u - q.t0) / Math.max(1e-3, q.tc - q.t0)) : 1 - fgStep01((u - q.t1) / Math.max(1e-3, q.t2 - q.t1)); let w = q.W(u);
      if (q.carry && u > q.carry) { const r0 = raw[k][clamp(Math.round(q.carry * fps), 0, n)].a; w = { ...w, X: w.X + a.X - r0.X, Z: w.Z + a.Z - r0.Z }; }
      const s = q.limb.slice(-1);
      if (q.limb !== 'chest' && m > 0) { const oo = q.o || [0, 0, 0], bone = { X: w.X + oo[0], Z: w.Z + oo[1], H: w.H + oo[2] }, J = r3Fk(a.L, p).J, D = f3Dir(T[k].face), sh = fgShoulder({ ...a, vy: T[k].face }, p, s, hh, D), s3 = f3Out(a, J['shoulder' + s], hh), df = sh.fwd - fgDot(s3, D), du = sh.H - s3.H,   // vai vẽ lệch so với vai 3D: cánh tay 3D phải cùng hướng với cánh tay vẽ
          v = f3Out(a, q.limb.startsWith('hand') ? J['hand' + s] : r3Add(J['elbow' + s], r3Add(J['wrist' + s], J['elbow' + s], -1), FG_FORE), hh), goal = { X: lerp(v.X, bone.X - D.X * df, m), Z: lerp(v.Z, bone.Z - D.Z * df, m), H: lerp(v.H, bone.H - du, m) };
        near = { limb: q.limb, X: bone.X, Z: bone.Z, H: bone.H, w: Math.round(m * 1e3) / 1e3 }; p = q.limb.startsWith('hand') ? fgHandTo(a, p, hh, s, goal) : f3PMix(p, fgForeArm(a, p, hh, s, goal), clamp(m * 1.6, 0, 1)); }
      if (on && !q.free && u >= q.tc - 1e-6) tt = { limb: q.limb, X: w.X, Z: w.Z, H: w.H, id: q.id, o: q.o || [0, 0, 0], ...(q.wc ? { wc: q.wc } : {}) };
    }
    const W1 = T[k].weapon, wn = W1 && Math.hypot(ch.wx, ch.wz, ch.wh), wv = W1 && (wn > 0.05 ? [ch.wx, ch.wz, ch.wh].map(v => Math.round(v / wn * 1e4) / 1e4) : keys[k][i - 1] ? keys[k][i - 1].wp.dir : W1.dir);
    p = fgLegs(a, p, hh, ft); keys[k].push({ a: { X: a.X, Z: a.Z, yaw: a.yaw, s: a.s }, p, h: 0, hh, vy: T[k].face, ph: phAt(k, u), g: { L: ft.L, R: ft.R, hp: hh }, ...(tt ? { t: tt } : {}), ...(near ? { rt: near } : {}), ...(W1 ? { wp: { id: W1.id, dir: wv, len: W1.length } } : {}) });
  }
  // điểm chạm chỉ ghi khi CẢ 2 người đang chạm (người đỡ giơ tay sớm hơn 1 hình thì chưa tính)
  for (let i = 0; i <= n; i++) for (const k of ['a', 'b']) { const q = keys[k][i], o2 = keys[other(k)][i]; if (q.t && !(o2.t && o2.t.id === q.t.id)) delete q.t; }
  const events = EV.map(e => ({ ...e, t: clamp(Math.round(e.t * fps), 0, n), ...(e.launch === null || e.launch === undefined ? {} : { launch: Math.round(e.launch * fps) }) })).sort((a, b) => a.t - b.t);
  for (const e of events) if (/^(block|hit|dodge|miss)$/.test(e.kind)) keys[e.by][e.t].ev = { id: e.id, kind: e.kind, move: e.move, limb: e.limb, st: e.pow, ...(e.weaponId ? { weaponId: e.weaponId } : {}), ...(e.targetWeaponId ? { targetWeaponId: e.targetWeaponId } : {}), X: e.W.X, Z: e.W.Z, H: e.W.H, ...(e.reason ? { why: e.reason } : {}), ...(e.ranged ? { ranged: 1, from: e.launch } : {}) };
  const fr = v => (v === null || v === undefined ? null : clamp(Math.round(v * fps), 0, n)); for (const m of marks) for (const q of ['from', 'start', 'at', 'launch', 'recoil', 'release', 'to']) if (q in m) m[q] = fr(m[q]); for (const c of contacts) c.t = fr(c.t);
  return { n, fps, keys, events, contacts, marks, notes, lead: { a: T.a.lead, b: T.b.lead }, lead0 };   // lead0 = chân dẫn lúc vào thế, lead = lúc hết đoạn (đòn swap đổi chân)
}
const fgClean = b => (rjObj(b) && rjHas(FG_ATK, b.atk) ? { by: b.atk === 'clash' || (b.by === 'both' && b.atk !== 'swap' && FG_ATK[b.atk].solo) ? 'both' : b.by === 'b' ? 'b' : 'a', atk: b.atk, re: FG_ATK[b.atk].solo ? null : rjHas(FG_RE, b.re) ? b.re : 'block', ...(b.hand === 'L' || b.hand === 'R' ? { hand: b.hand } : {}), ...(b.ranged && b.atk === 'finger' ? { ranged: true } : {}),
  ...(Number.isFinite(b.speed) && b.speed !== 1 ? { speed: clamp(b.speed, 0.25, 4) } : {}), ...(b.atk === 'clash' && Number.isFinite(b.holdMs) ? { holdMs: clamp(b.holdMs, 0, 10000) } : {}), ...(b.atk === 'clash' && Number.isFinite(b.distance) ? { distance: clamp(b.distance, 0.5, 6) } : {}) } : null);
const fgRow = q => fgClean({ by: q[0], atk: q[1], re: q[2] });
