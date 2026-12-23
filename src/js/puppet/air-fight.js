/* ===== 🕊 Không chiến 3D (R8, docs/khong-chien.md): lao vào – chạm đòn dưới đất – bật nhảy – trao đòn trên không – đánh văng – tiếp đất =====
   File này chỉ TÍNH. air-fight-rig.js = ghi, đo · air-fight-ui.js = bảng · air-fight-api.js = window.FrameStudioAirFight.
   Dựa trên fight-ground.js (thế đứng, IK bàn chân / bàn tay, điểm chạm chung) và trả cùng một dạng với fgPlan.
   Khác đánh nhau dưới đất: hông trên không đi theo đường ném (cùng 1 trọng lực cho 2 người, chỉ đổi vận tốc lúc chạm đòn), bàn chân trên không
   tính theo hông (m: 'air', không khoá), chạm đất rồi mới khoá lại. Bóng nằm ở key.x, y = chỗ hông chiếu xuống sàn.
   p = người mở màn và ra đòn quyết định, q = người kia. f = quãng dọc theo đường nối p → q (px sân khấu), độ cao hông tính bằng chiều cao nhân vật. */
const AF_BEATS = ['Giữ thế', 'Lao vào, chạm đòn', 'Bật nhảy, trao đòn', 'Đánh văng, rơi', 'Tiếp đất, về thế'], AF_TIME = [0.4, 3];
const AF_OPEN = { palm: { name: 'Chưởng', a: 'palm' }, fist: { name: 'Đấm', a: 'fist' }, twin: { name: 'Song chưởng', a: 'twin', both: 1 } };
const AF_MID = { fist: { name: 'Đấm', a: 'fist' }, palm: { name: 'Chưởng', a: 'airpalm' }, none: { name: 'Không trao đòn' } };
const AF_FIN = { kick: { name: 'Đá thẳng', a: 'airkick', foot: 1, pow: 1 }, palm: { name: 'Chưởng một tay', a: 'airpalm', pow: 0.9 }, twin: { name: 'Song chưởng', a: 'airtwin', both: 1, pow: 1 } };
const AF_RE = { hit: 'Trúng, văng ra', block: 'Đỡ được, dội lùi', miss: 'Đánh hụt' }, AF_AIM = { head: 'Đầu', chest: 'Ngực', belly: 'Bụng' };
const AF_ST = ['stagger', 'horse', 'bow', 'empty'], AF_HIGH = [0.3, 1];
const AF_DEF = { by: 'a', open: 'palm', mid: 'fist', fin: 'kick', re: 'hit', aim: 'chest', high: 0.62, sec: [1, 1, 1, 1, 1], a: { stance: 'stagger', guard: 'high', lead: 'auto' }, b: { stance: 'empty', guard: 'low', lead: 'auto' } };
function afClean(o) {
  o = rjObj(o) ? o : {}; const one = (v, t, d) => (typeof v === 'string' && rjHas(t, v) ? v : d), who = (v, d) => { v = rjObj(v) ? v : {}; return { stance: AF_ST.includes(v.stance) ? v.stance : d.stance, guard: one(v.guard, FG_GUARDS, d.guard), lead: ['auto', 'L', 'R'].includes(v.lead) ? v.lead : d.lead }; };
  return { by: o.by === 'b' ? 'b' : 'a', open: one(o.open, AF_OPEN, AF_DEF.open), mid: one(o.mid, AF_MID, AF_DEF.mid), fin: one(o.fin, AF_FIN, AF_DEF.fin), re: one(o.re, AF_RE, AF_DEF.re), aim: one(o.aim, AF_AIM, AF_DEF.aim), high: Number.isFinite(o.high) ? clamp(o.high, ...AF_HIGH) : AF_DEF.high, sec: AF_DEF.sec.map((d, n) => (Array.isArray(o.sec) && Number.isFinite(o.sec[n]) ? clamp(Math.round(o.sec[n] * 100) / 100, ...AF_TIME) : d)), a: who(o.a, AF_DEF.a), b: who(o.b, AF_DEF.b) };
}

/* --- đường cong --- */
// như fgVal nhưng có độ dốc lúc bắt đầu (chạm đất đang rơi nhanh, không khựng)
function afCurve(c, t, v0) { if (v0 === undefined || c.length < 2 || t <= c[0][0] || t >= c[1][0]) return fgVal(c, t); const h = c[1][0] - c[0][0], u = (t - c[0][0]) / h, u2 = u * u, u3 = u2 * u, d = c[1][1] - c[0][1]; return c[0][1] + (3 * u2 - 2 * u3) * d + (u3 - 2 * u2 + u) * h * clamp(v0, -Math.abs(3 * d / h), Math.abs(3 * d / h)); }
// đường ném qua 2 đầu (t0, y0) → (t1, y1) với trọng lực g
const afThrow = (s, t) => { const T = s.t1 - s.t0, u = t - s.t0; return s.y0 + (s.y1 - s.y0) * u / T + s.g / 2 * u * (T - u); }, afFall = (s, t) => (s.y1 - s.y0) / (s.t1 - s.t0) + s.g / 2 * (s.t1 + s.t0 - 2 * t);
// cú đá trong thư viện: cổ chân cao hơn khớp đùi bao nhiêu, bàn chân dựng bao nhiêu độ (− = mũi chân lên)
function afKick(L, s) { const J = r3Fk(L, r3Clean(s === 'L' ? r3Mirror(PS_LIB.airhit.p) : PS_LIB.airhit.p)).J, a = J['ankle' + s], f = J['foot' + s]; return { up: a.u - J['hip' + s].u, pit: clamp(-Math.atan2(f.u - a.u, Math.max(1e-6, Math.hypot(f.f - a.f, f.r - a.r))) / DEG, -88, 0) }; }
const afArm = L => L.upperArm + L.foreArm;
const afBody = c => r3Clean({ hipLean: c.hl, turn: c.turn, lean: c.lean, side: c.side, headNod: c.nod, ...Object.fromEntries(['L', 'R'].flatMap(s => [['armFwd' + s, c['f' + s]], ['armOut' + s, c['o' + s]], ['elbow' + s, Math.max(0, c['e' + s])], ['hand' + s, c['h' + s]]])) });
// hông cao nhất khi chân s với tới điểm F
function afLeg(a, F, s, k = FG_KNEE) { const l = (a.L.thigh + a.L.shin) * k, h = f3Out(a, r3V(fgSg(s) * a.L.hip, 0, 0), 0), q = fgAnkle(a, F), d = Math.hypot(h.X - q.X, h.Z - q.Z) / a.s; return q.H / a.s + Math.sqrt(Math.max(0.04 * l * l, l * l - d * d)); }

// bàn chân đang bay không bao giờ xa quá tầm chân: kéo về phía hông
function afReach(a, F, s, hh) { const h = f3Out(a, r3V(fgSg(s) * a.L.hip, 0, 0), hh), q = fgAnkle(a, F), d = Math.hypot(q.X - h.X, q.Z - h.Z, q.H - h.H), R = (a.L.thigh + a.L.shin) * 0.985 * a.s; if (d <= R) return F; const k = 1 - R / d; return { ...F, X: F.X + (h.X - q.X) * k, Z: F.Z + (h.Z - q.Z) * k, H: Math.max(0, F.H + (h.H - q.H) * k) }; }

/* --- dựng. A0, B0 = fgMan(…); o = afClean(…) + {fps, uid}. Trả {n, fps, keys: {a, b}, events, contacts, marks, notes, lead} --- */
function afPlan(A0, B0, o0 = {}) {
  const o = { ...afClean(o0), uid: o0.uid || '' }, fps = o0.fps || 30, grid = t => Math.round(t * fps) / fps, one = 1 / fps, at0 = o.sec.map((_, n) => o.sec.slice(0, n).reduce((x, y) => x + y, 0)), tt = (n, u) => grid(at0[n] + u * o.sec[n]), end = grid(at0[4] + o.sec[4]), notes = [], EV = [], contacts = [];
  const pk = o.by, qk = pk === 'a' ? 'b' : 'a', src = { a: A0, b: B0 }, P0 = src[pk], Q0 = src[qk], gap0 = Math.hypot(Q0.X - P0.X, Q0.Z - P0.Z);
  const face = f3Face(P0, gap0 > 1 ? Q0 : { X: P0.X + 1, Z: P0.Z }), D = f3Dir(face), dot = v => (v.X - P0.X) * D.X + (v.Z - P0.Z) * D.Z, w3 = (f, H) => ({ X: P0.X + D.X * f, Z: P0.Z + D.Z * f, H });
  const man = (k, M, sg, f0) => { const look = f3Near(sg > 0 ? face : face + 180, M.yaw), tab = fgTabSeen(M, look), m = { k, L: M.L, s: M.s, sg, f0, tab, face: look, yaw0: M.yaw, lead: M.lead || null, st: fgFit(M.L, fgStanceIn(tab, o[k].stance)), G: FG_GUARDS[o[k].guard], C: {}, seg: [], PH: [], ik: [], M }; m.lead = m.lead || fgLeadForYaw(m.face - (M.cam || 0), M.prev); m.r = fgOther(m.lead); m.k1 = clamp((M.L.thigh + M.L.shin) / FG_LEG, 0.6, 1.2); m.top = fgStand(M.L); m.at = (f, yaw = 0) => ({ L: m.L, s: m.s, X: P0.X + D.X * f, Z: P0.Z + D.Z * f, yaw: m.face + yaw }); return m; };
  const p = man(pk, P0, 1, 0), q = man(qk, Q0, -1, gap0), men = [p, q];
  /* kênh thân + tay */
  const guard = m => { const G = m.G, l = m.lead, r = m.r, u = l === 'L' ? -1 : 1; return { hy: u * G.hy, hl: 0, turn: -u * G.hy * 0.4, lean: G.lean, side: 0, nod: -G.lean * 0.4, ['f' + l]: G.lead.f, ['o' + l]: G.lead.o, ['e' + l]: G.lead.e, ['h' + l]: G.lead.h, ['f' + r]: G.rear.f, ['o' + r]: G.rear.o, ['e' + r]: G.rear.e, ['h' + r]: G.rear.h }; };
  const set = (m, t0, t1, v) => { for (const c in v) fgTo(m.C[c], t0, t1, v[c]); }, ph = (m, a, k, t, s, def) => { m.PH = m.PH.filter(x => x.t < t - 1e-6); m.PH.push({ a, k, t, s: s || m.r, def }); };
  // đòn tay của bên s: lấy đà / lúc chạm
  const coil = (s, both) => { const z = fgSg(s), x = fgOther(s); return both ? { hy: 0, hl: 0, turn: 0, lean: 6, side: 0, fL: -14, oL: 20, eL: 116, hL: 10, fR: -14, oR: 20, eR: 116, hR: 10 } : { hy: z * -28, hl: 0, turn: z * -28, lean: 8, side: 0, ['f' + s]: -20, ['o' + s]: 14, ['e' + s]: 116, ['h' + s]: 8, ['f' + x]: 72, ['o' + x]: 2, ['e' + x]: 40 }; };
  const blow = (s, both, fist) => { const z = fgSg(s), x = fgOther(s); return both ? { hy: 0, turn: 0, lean: 16, nod: -8, fL: 86, oL: -4, eL: 8, hL: -26, fR: 86, oR: -4, eR: 8, hR: -26 } : { hy: z * 20, turn: z * 30, lean: 14, nod: -8, ['f' + s]: 86, ['o' + s]: -4, ['e' + s]: 8, ['h' + s]: fist ? 0 : -26, ['f' + x]: -14, ['o' + x]: 14, ['e' + x]: 108 }; };
  const fwdOf = (m, v) => (v.X * D.X + v.Z * D.Z) * m.sg, zero = (m, c) => ({ L: m.L, s: m.s, X: 0, Z: 0, yaw: m.face + (c.hy || 0) });
  // tay s ở dáng c với tới độ cao Hw thì đầu bàn tay cách hông bao xa về phía trước
  const armTo = (m, c, s, Hw, hh) => { const a = zero(m, c), sh = f3Out(a, r3Fk(m.L, afBody(c)).J['shoulder' + s], hh), R = (afArm(m.L) * FG_ARM + m.L.hand * 0.92) * 0.975 * m.s, dh = clamp(Hw - sh.H, -0.62 * R, 0.62 * R); return { fwd: fwdOf(m, sh) + Math.sqrt(R * R - dh * dh), H: sh.H + dh }; };
  const kickTo = (m, c, s, up, hh, pit) => { const a = zero(m, c), h = f3Out(a, r3Fk(m.L, afBody(c)).J['hip' + s], hh), R = (m.L.thigh + m.L.shin) * FG_KNEE * 0.965 * m.s, dh = clamp(up * m.s, -0.7 * R, 0.7 * R), k = pit * DEG; return { fwd: fwdOf(m, h) + Math.sqrt(R * R - dh * dh) + m.L.foot * m.s * Math.cos(k), H: h.H + dh - m.L.sole * m.s - m.L.foot * m.s * Math.sin(k) }; };
  const Z = { head: ['head', 0.6 * q.L.head], chest: ['chest', 0.075], belly: ['spine', 0.075] };
  const spot = (m, c, hh, zone) => { const a = zero(m, c), J = r3Fk(m.L, afBody(c)).J; if (zone === 'fore') { const sh = f3Out(a, J['shoulder' + m.lead], hh); return { fwd: fwdOf(m, sh) + (0.84 * m.L.upperArm + 0.5 * m.L.foreArm) * m.s, H: sh.H - 0.05 * m.s, r: 0.02 * m.s }; } const [j, r] = Z[zone], v = f3Out(a, J[j], hh); return { fwd: fwdOf(m, v) + r * m.s, H: v.H, r: r * m.s }; };

  /* bàn chân dưới đất: chỗ đặt theo thế, các bước */
  const placeAt = (m, st, f) => fgFeet(m.at(f), st, m.lead), midF = (m, F, w) => { const l = dot(fgMid(m.at(0), F[m.lead])), r = dot(fgMid(m.at(0), F[m.r])); return lerp(r, l, w); }, placed = (m, st, f, w) => { const F = placeAt(m, st, 0), d = f - midF(m, F, w), o2 = {}; for (const s of ['L', 'R']) o2[s] = { ...F[s], X: F[s].X + D.X * d, Z: F[s].Z + D.Z * d }; return o2; };   // 2 bàn chân sao cho hông ở f khi dồn w lực vào chân trước
  const ground = (m, t0, F, kx, ky, v0) => { const g = { mode: 'ground', t0, F, steps: [], kx, ky, v0: v0 || {}, end: F && { L: F.L, R: F.R } }; m.seg.push(g); return g; }, step = (g, s, t0, t1, to, lift = 0.035) => { g.steps.push({ s, t0, t1, to, lift }); g.end = { ...g.end, [s]: to }; };
  const air = (m, t0, t1, x0, x1, y0, y1, g) => { const a = { mode: 'air', t0, t1, x0, x1, y0, y1, g }; m.seg.push(a); return a; };
  const footAt = (m, g, s, t) => { let f = g.F[s], lift = 0, md = 'lock'; for (const k of g.steps) { if (k.s !== s || t <= k.t0) continue; const u = clamp((t - k.t0) / (k.t1 - k.t0), 0, 1), e = fgStep01(u); f = { X: lerp(f.X, k.to.X, e), Z: lerp(f.Z, k.to.Z, e), H: (f.H || 0) * (1 - e), yaw: lerp(f3Near(f.yaw, k.to.yaw), k.to.yaw, e) }; lift = u < 1 ? Math.sin(Math.PI * e) * k.lift : 0; md = u < 1 ? 'step' : 'lock'; }
    const pitch = clamp(Math.max(0, fgVal(m.C['p' + s], t)) + lift * 420, 0, 55); return { X: f.X, Z: f.Z, H: (f.H || 0) + lift * m.s, yaw: f.yaw, pitch, m: md !== 'lock' ? md : (f.H || 0) > 0.5 ? 'step' : pitch > 0.5 ? 'pivot' : md }; };   // chưa đặt hẳn xuống thì chưa khoá
  const posAt = (m, t) => { let g = m.seg[0]; for (const k of m.seg) if (t >= k.t0 - 1e-6) g = k; return g.mode === 'air' ? { g, f: lerp(g.x0, g.x1, clamp((t - g.t0) / (g.t1 - g.t0), 0, 1)), y: afThrow(g, clamp(t, g.t0, g.t1)) } : { g, f: afCurve(g.kx, t, g.v0.x), y: afCurve(g.ky, t, g.v0.y) }; };

  /* 1. giữ thế: bước vào thế thủ (đang ở cuối một đoạn dựng sẵn thì đứng tiếp đúng chỗ đó) */
  for (const m of men) {
    const M = m.M, pp = M.p || {}, g = guard(m), G0 = M.g, from = { hy: M.yaw - m.face, hl: pp.hipLean || 0, turn: pp.turn || 0, lean: pp.lean || 0, side: pp.side || 0, nod: pp.headNod || 0, ...Object.fromEntries(['L', 'R'].flatMap(s => [['f' + s, pp['armFwd' + s] || 0], ['o' + s, pp['armOut' + s] || 0], ['e' + s, pp['elbow' + s] || 0], ['h' + s, pp['hand' + s] || 0]])) };
    const ready = o0.start === 'guard' && !G0; for (const c in g) m.C[c] = [[0, ready ? g[c] : from[c]]]; m.C.pL = [[0, 0]]; m.C.pR = [[0, 0]];
    const want = placed(m, m.st, m.f0, m.st.weight), a0 = { ...m.at(m.f0), yaw: M.yaw }, F = ready ? want : G0 ? { L: { ...G0.L, H: 0 }, R: { ...G0.R, H: 0 } } : Object.fromEntries(['L', 'R'].map(s => [s, { ...f3Out(a0, r3V(fgSg(s) * m.L.hip, 0, m.L.foot / 2), 0), H: 0, yaw: M.yaw }])), low = m.top - m.st.drop; m.low = low;
    const e = ground(m, 0, F, [[0, m.f0]], [[0, ready ? low : Math.min(m.top, G0 && Number.isFinite(M.hp) ? M.hp : m.top)], [tt(0, 0.5), low]]); if (!ready) { step(e, m.lead, tt(0, 0.08), tt(0, 0.28), want[m.lead]); step(e, m.r, tt(0, 0.3), tt(0, 0.5), want[m.r]); set(m, 0, tt(0, 0.5), g); } ph(m, 'guard', ready ? 'guard' : 'step', 0, m.lead); ph(m, 'guard', 'guard', tt(0, 0.5), m.lead); m.wait = e;
  }

  /* 2. p lao vào, q nghênh đón: 1 cú chạm rõ dưới đất */
  const O = AF_OPEN[o.open], s1 = p.r, tc = tt(1, 0.55), th1 = tc + 3 * one, id = n => 'af' + n + '-' + o.uid, bow = fgFit(p.L, fgStanceIn(p.tab, 'bow')), dn = m => ({ load: m.top - 0.115 * m.k1, deep: m.top - 0.16 * m.k1 });
  const braceC = m => { const l = m.lead, r = m.r; return { ...guard(m), lean: 8, nod: -5, ['f' + l]: 72, ['o' + l]: 0, ['e' + l]: 86, ['f' + r]: 30, ['e' + r]: 104 }; }, hb1 = q.top - 0.06 * q.k1, S1 = spot(q, braceC(q), hb1, 'fore'), hp1 = p.top - 0.07 * p.k1, R1 = armTo(p, blow(s1, O.both), s1, S1.H, hp1), need1 = S1.fwd + R1.fwd, trip = 0.24 * p.s, adv = clamp(gap0 - need1 - 0.55 * p.s, Math.min(0, gap0 - need1 - trip), 0.2 * q.s);
  const xq1 = q.f0 - adv, xp1 = xq1 - need1, run = xp1 - p.f0; if (run > 1.6 * p.s) notes.push({ code: 'FAR', text: `2 người đứng xa ${(gap0 / p.s).toFixed(1)} chiều cao nên cú lao vào rất nhanh. Đứng gần lại hoặc tăng thời gian nhịp 2` });
  if (Math.abs(R1.H - S1.H) > 0.02 * p.s) notes.push({ code: 'AIM_MOVED', text: `2 người cao thấp khác nhau: cú chạm dưới đất nhắm ${R1.H < S1.H ? 'thấp' : 'cao'} hơn ${(Math.abs(R1.H - S1.H) / q.s).toFixed(2)} chiều cao` });
  const W1 = w3(xq1 - S1.fwd, clamp(R1.H, 0.05 * p.s, 1.2 * p.s)), tl = tt(1, 0.45), t1 = tt(1, 0.24), bowF = placed(p, bow, xp1, 0.62);
  { const e = p.wait; e.kx.push([tt(1, 0), p.f0], [tt(1, 0.15), p.f0 + 0.02 * p.s], [t1, p.f0 + 0.1 * p.s]); e.ky.push([tt(1, 0), p.low], [tt(1, 0.15), dn(p).load], [t1, Math.min(...['L', 'R'].map(q => afLeg(p.at(p.f0 + 0.1 * p.s), { ...e.end[q], pitch: 26 }, q))) - 0.006]);
    set(p, tt(1, 0), t1, { ...coil(s1, O.both), lean: 26, nod: -16 }); set(p, tt(1, 0.12), t1, { pL: 42, pR: 42 }); ph(p, O.a, 'load', tt(1, 0), s1); ph(p, O.a, 'coil', tt(1, 0.12), s1); ph(p, O.a, 'drive', t1, s1);
    const a = air(p, t1, tl, p.f0 + 0.1 * p.s, xp1 - 0.1 * p.s, e.ky[e.ky.length - 1][1], hp1 + 0.015, 4.2); a.dash = 1; a.next = bowF; set(p, t1, tl, { pL: 0, pR: 0 });
    const g = ground(p, tl, null, [[tl, a.x1], [tc, xp1], [th1, xp1 + 0.02 * p.s]], [[tl, a.y1], [tc, hp1], [th1, hp1 - 0.01]], { x: (a.x1 - a.x0) / (tl - t1) }); g.from = a; g.end = { ...bowF }; g.late = [p.r, tl, tl + 2 * one, bowF[p.r]]; p.g1 = g;
    set(p, tl - 2 * one, tc, blow(s1, O.both, o.open === 'fist')); fgTo(p.C.nod, tl, tc, -8); ph(p, O.a, 'strike', tl - one, s1); ph(p, O.a, 'contact', tc, s1); ph(p, O.a, 'hold', tc + one, s1); ph(p, O.a, 'recoil', th1 + one, s1);
    const push = u => { const v = W1, k = 0.02 * p.s * fgStep01((u - tc) / (th1 - tc)); return { X: v.X + D.X * k, Z: v.Z + D.Z * k, H: v.H }; }; for (const s of O.both ? [s1, fgOther(s1)] : [s1]) p.ik.push({ limb: 'hand' + s, t0: tl, tc, t1: th1, t2: th1 + 0.14, W: push, id: id(1) + (s === s1 ? '' : 'x') }); p.push = push; }
  { const e = q.wait, F = placed(q, q.st, xq1, 0.45), lo = [tt(1, 0.06), tt(1, 0.24), tt(1, 0.42)], mv = Math.abs(adv) > 0.03 * q.s, A = adv >= 0 ? [q.lead, q.r] : [q.r, q.lead]; if (mv) { step(e, A[0], lo[0], lo[1], F[A[0]]); step(e, A[1], lo[1] + one, lo[2], F[A[1]]); }
    e.kx.push([tt(1, 0), q.f0], ...(mv ? [[lo[1], lerp(q.f0, xq1, 0.35)]] : []), [lo[2] + one, mv ? xq1 : q.f0]); if (!mv) { const d = q.f0 - xq1; p.fix = d; } e.kx.push([tc, xq1], [th1, xq1 + 0.025 * q.s]); e.ky.push([tt(1, 0), q.low], [tc, hb1], [th1, hb1 - 0.012]);
    set(q, tt(1, 0.2), tt(1, 0.5), braceC(q)); set(q, tc, th1, { lean: 3 }); ph(q, 'block', 'brace', tt(1, 0.2), q.lead, 1); ph(q, 'block', 'contact', tc, q.lead, 1); ph(q, 'block', 'absorb', tc + one, q.lead, 1); q.ik.push({ limb: 'fore' + q.lead, t0: tt(1, 0.32), tc: tc - one, t1: th1, t2: th1 + 0.2, W: p.push, id: id(1), o: S1.r }); }
  EV.push({ id: id('s1'), t: tl, by: p.k, kind: 'swing', pow: 0.5, beat: 1, move: O.a, limb: 'hand' + s1 }, { id: id(1), t: tc, by: p.k, kind: 'block', pow: 0.7, beat: 1, move: O.a, limb: 'hand' + s1, W: W1 }); contacts.push({ id: id(1), beat: 1, by: p.k, kind: 'block', t: tc, ...W1 });

  /* 3. p dội ngược rồi bật lên, q nhảy theo; trao 1 đòn ở gần đỉnh */
  const TA = tt(1, 0.96), TB = tt(2, 0.1), tx = tt(2, 0.55), th = tt(3, 0.08), rel = th + 3 * one, M3 = AF_MID[o.mid], N = AF_FIN[o.fin], re = o.re, legs = { p: p.g1.end, q: q.wait.end };
  const leave = (m, g, t0, tm, T, w, F) => { const f = midF(m, F, w), yT = Math.min(...['L', 'R'].map(s => afLeg(m.at(f), { ...F[s], pitch: 26 }, s))) - 0.006; g.kx.push([tm, lerp(g.kx[g.kx.length - 1][1], f, 0.8)], [T, f]); g.ky.push([tm, dn(m).load - 0.015], [T, yT]); set(m, tm, T, { pL: 46, pR: 46 }); set(m, T, T + 0.1, { pL: 0, pR: 0 }); void t0; return { f, y: yT }; };
  const up = (m, tm, T) => { set(m, tm - 0.16, tm, { hy: 0, hl: 0, turn: 0, lean: 28, side: 0, nod: -18, fL: -34, fR: -26, oL: 18, oR: 18, eL: 48, eR: 40, hL: 0, hR: 0 }); set(m, tm, T + 0.05, { lean: 6, nod: -8, fL: 92, fR: 74, oL: 20, oR: 24, eL: 70, eR: 76 }); };   // vung tay từ sau ra trước kéo người lên
  const mA = tt(1, 0.83), mB = tt(1, 0.97); set(q, th1, th1 + 0.12, { lean: -7, nod: 6 }); ph(q, 'block', 'settle', th1 + one, q.lead, 1); up(p, mA, TA); up(q, mB, TB); const LA = leave(p, p.g1, th1, mA, TA, 0.46, legs.p), LB = leave(q, q.wait, th1, mB, TB, 0.5, legs.q);
  ph(p, 'jump', 'load', mA - 0.1); ph(p, 'jump', 'launch', TA); ph(q, 'jump', 'load', mB - 0.1); ph(q, 'jump', 'launch', TB); EV.push({ id: id('ja'), t: TA, by: p.k, kind: 'jump', pow: 0.6, beat: 2 }, { id: id('jb'), t: TB, by: q.k, kind: 'jump', pow: 0.6, beat: 2 });
  // dáng lúc ra đòn quyết định → chỗ 2 hông phải ở; trọng lực chọn sao cho đỉnh nhảy = high
  const sF = p.r, sX = q.r, hitC = N.foot ? { ...guard(p), ...psLib(p.L, 'airhit', sF).ch } : { ...guard(p), ...blow(sF, N.both), hl: -4 }, KL = N.foot ? afKick(p.L, sF) : null, PIT = KL ? KL.pit : 0, high = o.high, dH = 0.7 * high, Tp = th - TA, y2 = 2 * high - dH + Math.sqrt((2 * high - dH) ** 2 - dH * dH), grav = 2 * y2 / (Tp * Tp), yp = LA.y + dH;
  const openC = { ...guard(q), hy: 0, hl: -6, turn: 0, lean: 2, side: 0, nod: -4, fL: -12, oL: 46, eL: 52, fR: 8, oR: 52, eR: 46, hL: 0, hR: 0 }, guardAir = { ...openC, ...braceC(q), hl: -4 }, rq = re === 'block' ? guardAir : openC, zone = re === 'block' ? 'fore' : o.aim;
  const K0 = N.foot ? kickTo(p, hitC, sF, KL.up, yp, PIT) : armTo(p, hitC, sF, (yp + r3Fk(p.L, afBody(hitC)).J['shoulder' + sF].u - 0.03) * p.s, yp), S0 = spot(q, rq, 0, zone); let yq = (K0.H - S0.H) / q.s; const yMax = LB.y + 1.25 * high, yMin = LB.y + 0.2 * high; yq = clamp(yq, yMin, yMax);
  const miss = re === 'miss', S3 = spot(q, rq, yq, zone), K = Math.abs(S3.H - K0.H) < 0.5 ? K0 : N.foot ? kickTo(p, hitC, sF, KL.up + (S3.H - K0.H) / p.s, yp, PIT) : armTo(p, hitC, sF, S3.H, yp), d3 = K.fwd + S3.fwd + (miss ? 0.2 * p.s : 0), gapL = LB.f - LA.f, c0 = (LA.f + LB.f) / 2 + 0.06 * p.s;
  if (Math.abs(S3.H - K.H) > 0.03 * q.s) notes.push({ code: 'HEIGHT', text: `2 người cao thấp khác nhau nhiều: đòn trên không chạm lệch chỗ nhắm ${(Math.abs(S3.H - K.H) / q.s).toFixed(2)} chiều cao` });
  // trao đòn: q đánh, p đỡ bằng cẳng tay trước
  const pre = { p: { t0: TA, t1: th, y0: LA.y, y1: yp, g: grav }, q: { t0: TB, t1: th, y0: LB.y, y1: yq, g: grav } }, yx = [afThrow(pre.p, tx), afThrow(pre.q, tx)], pG = { ...openC, ...braceC(p), hl: -4 }, qB = { ...blow(sX, false, o.mid === 'fist'), hl: -4, side: 0 }, S2 = spot(p, pG, yx[0], 'fore'), R2 = armTo(q, qB, sX, S2.H, yx[1]), has2 = o.mid !== 'none', d2 = has2 ? S2.fwd + R2.fwd - 0.025 * q.s : lerp(gapL, d3, (tx - TA) / (th - TA)), c2 = lerp((LA.f + LB.f) / 2, c0, 0.5);
  const xp2 = c2 - d2 / 2, xq2 = c2 + d2 / 2, xp3 = c0 - d3 / 2, xq3 = c0 + d3 / 2, split = (m, T0, L0, x2, x3, w) => { const y = afThrow(w, tx), a = air(m, T0, tx, L0.f, x2, L0.y, y, grav), b = air(m, tx, th, x2, x3, y, w.y1, grav); a.first = 1; return [a, b]; }; split(p, TA, LA, xp2, xp3, pre.p); split(q, TB, LB, xq2, xq3, pre.q);
  const tuckP = psLib(p.L, 'tuck', p.r), tuckQ = psLib(q.L, 'tuck', q.lead), hitF = N.foot ? psLib(p.L, 'airhit', sF).feet : null, archQ = psLib(q.L, 'arch', q.r), knots = { p: [], q: [] }, kn = (k, t, feet) => knots[k].push([t, feet]);
  const a1 = tt(2, 0.2), a2 = tt(2, 0.34), b1 = tt(2, 0.33), b2 = tt(2, 0.42); set(p, TA + 0.06, a1, tuckP.ch); set(q, TB + 0.06, b1, tuckQ.ch); kn('p', a1, tuckP.feet); kn('p', a2, tuckP.feet); kn('q', b1, tuckQ.feet); kn('q', b2, tuckQ.feet); ph(p, 'jump', 'air', a1, p.r); ph(p, 'block', 'brace', a2 + one, p.lead, 1); ph(q, 'jump', 'air', b1, q.lead);
  const half = L => ({ L: { r: -L.hip * 1.2, u: -0.62 * (L.thigh + L.shin), f: 0.1, p: 30 }, R: { r: L.hip * 1.2, u: -0.5 * (L.thigh + L.shin), f: 0.02, p: 36 } }), swap = (F, s) => (s === 'R' ? F : { L: { ...F.R, r: -F.R.r }, R: { ...F.L, r: -F.L.r } });
  if (has2) {
    const tw = tx + 2 * one, P2 = t => posAt(p, t), W2 = t => { const h = P2(t); return w3(h.f + S2.fwd, R2.H + (h.y - yx[0]) * p.s); }; set(p, a2, tx - one, pG); set(q, b2, tx - 3 * one, { ...coil(sX), hl: 0 }); set(q, tx - 3 * one, tx, qB); kn('p', tx, swap(half(p.L), p.lead)); kn('q', tx, swap(half(q.L), q.r));
    q.ik.push({ limb: 'hand' + sX, t0: tx - 3 * one, tc: tx, t1: tw, t2: tw + 0.14, W: W2, id: id(2) }); p.ik.push({ limb: 'fore' + p.lead, t0: tx - 5 * one, tc: tx - one, t1: tw, t2: tw + 0.16, W: W2, id: id(2), o: S2.r });
    ph(q, M3.a, 'coil', b2 + one, sX); ph(q, M3.a, 'strike', tx - one, sX); ph(q, M3.a, 'contact', tx, sX); ph(q, M3.a, 'hold', tx + one, sX); ph(q, 'jump', 'recoil', tw + one, sX); ph(p, 'block', 'contact', tx, p.lead, 1); ph(p, 'block', 'absorb', tx + one, p.lead, 1);
    EV.push({ id: id('s2'), t: tx - 2 * one, by: q.k, kind: 'swing', pow: 0.4, beat: 2, move: M3.a, limb: 'hand' + sX }, { id: id(2), t: tx, by: q.k, kind: 'block', pow: 0.5, beat: 2, move: M3.a, limb: 'hand' + sX, W: W2(tx) }); contacts.push({ id: id(2), beat: 2, by: q.k, kind: 'block', t: tx, ...W2(tx) });
  }

  /* 4. đòn quyết định: dừng 3 hình, rồi 2 người tách ra theo hướng lực */
  const cs = tt(2, 0.7), ce = tt(2, 0.96), sw = th - 2 * one, W3 = w3(xq3 - S3.fwd - (miss ? 0.2 * p.s : 0), K.H), W3t = t => { const k = (miss ? 0 : 0.02 * p.s) * fgStep01((t - th) / (rel - th)); return { X: W3.X + D.X * k, Z: W3.Z + D.Z * k, H: W3.H }; };
  set(p, cs, ce, N.foot ? { ...tuckP.ch, hl: -10, lean: 20 } : { ...coil(sF, N.both), hl: 6 }); kn('p', ce, sF === p.r ? tuckP.feet : swap(tuckP.feet, 'L')); set(p, ce, th - one, hitC); kn('p', th, N.foot ? hitF : swap(half(p.L), sF)); kn('p', rel, N.foot ? hitF : swap(half(p.L), sF)); set(q, tt(2, 0.75), th - 2 * one, rq); kn('q', th, swap(half(q.L), q.r));
  ph(p, N.a, 'coil', cs, sF); ph(p, N.a, 'drive', ce, sF); ph(p, N.a, 'strike', th - one, sF); ph(p, N.a, 'contact', th, sF); ph(p, N.a, 'hold', th + one, sF); if (re === 'block') ph(q, 'block', 'brace', tt(2, 0.75), q.lead, 1); else ph(q, 'jump', 'recover', tt(2, 0.75));
  const limb = N.foot ? 'foot' + sF : 'hand' + sF; if (N.foot) p.kick = { s: sF, t0: sw - one, tc: th, t1: rel, t2: rel + 0.13, W: W3t, pit: PIT, id: id(3), miss }; else for (const s of N.both ? [sF, fgOther(sF)] : [sF]) p.ik.push({ limb: 'hand' + s, t0: sw - one, tc: th, t1: rel, t2: rel + 0.14, W: W3t, id: id(3) + (s === sF ? '' : 'x'), free: miss });
  if (!miss) q.ik.push(re === 'block' ? { limb: 'fore' + q.lead, t0: th - 5 * one, tc: th - one, t1: rel, t2: rel + 0.16, W: W3t, id: id(3), o: S3.r } : { limb: o.aim === 'head' ? 'chest' : 'chest', t0: th, tc: th, t1: rel, t2: rel, W: W3t, id: id(3), o: S3.r, zone: o.aim });
  EV.push({ id: id('s3'), t: sw, by: p.k, kind: 'swing', pow: 0.7, beat: 3, move: N.a, limb }, { id: id(3), t: th, by: p.k, kind: re === 'hit' ? 'hit' : re === 'block' ? 'block' : 'miss', pow: N.pow * (re === 'block' ? 0.8 : 1), beat: 3, move: N.a, limb, W: W3, ...(miss ? { reason: 'short' } : {}) }); contacts.push({ id: id(3), beat: 3, by: p.k, kind: re === 'hit' ? 'hit' : re, t: th, ...W3, ...(miss ? { reason: 'short' } : {}) });
  const h0 = miss ? th : rel, fly = { p: [tt(3, 0.74), miss ? 0.12 : N.foot ? -0.34 : -0.28], q: [tt(3, 0.86), miss ? 0.05 : re === 'block' ? 0.42 : 0.74 * N.pow] };
  if (!miss) for (const [m, x, y] of [[p, xp3, yp], [q, xq3, yq]]) air(m, th, rel, x, x + 0.02 * m.s, y, y, 0);

  /* 5. rơi: chân duỗi đón đất, gối nhún, hông hạ thấp rồi mới đứng lên */
  for (const [n, m, x3, y3] of [['p', p, xp3, yp], ['q', q, xq3, yq]]) {
    const [TL0, dx] = fly[n], TL = Math.max(TL0, h0 + 0.3), x0 = x3 + (miss ? 0 : 0.02 * m.s), xL = x0 + dx * m.s, vx = (xL - x0) / (TL - h0), lib = psLib(m.L, 'lowland', m.lead), Tb = grid(TL + 0.22), xb = xL + clamp(vx * 0.1, -0.09 * m.s, 0.09 * m.s), rear = m.r, front = m.lead;
    const yB = Math.max(-lib.feet.L.u, -lib.feet.R.u), wF = {}; for (const s of ['L', 'R']) { const v = f3Out(m.at(xb), r3V(lib.feet[s].r * PS_NARROW, 0, lib.feet[s].f), 0); wF[s] = { X: v.X, Z: v.Z, H: 0, yaw: m.face - fgSg(s) * (s === front ? 8 : 26), pitch: 0 }; }
    const yL = afLeg(m.at(xL), { ...wF[rear], pitch: 30 }, rear) - 0.004, a = air(m, h0, TL, x0, xL, y3, yL, grav); a.land = { F: wF, first: rear };
    const vy = afFall(a, TL), g = ground(m, TL, null, [[TL, xL], [Tb, xb]], [[TL, yL], [Tb, yB]], { x: vx, y: vy }); g.from = a; g.end = { ...wF }; g.late = [front, TL, TL + 2 * one, wF[front]];
    // về thế thủ: chân sau đứng yên, chân trước chỉnh lại
    const t2 = Math.max(Tb + 0.16, tt(4, 0.3)), t3 = Math.max(t2 + 0.36, tt(4, 0.76)), F0 = placeAt(m, m.st, 0), ddX = wF[rear].X - F0[rear].X, ddZ = wF[rear].Z - F0[rear].Z, to = { ...F0[front], X: F0[front].X + ddX, Z: F0[front].Z + ddZ }, Fe = { [rear]: wF[rear], [front]: to }; if (Math.hypot(to.X - wF[front].X, to.Z - wF[front].Z) > 0.025 * m.s) step(g, front, t2 + 0.06, t2 + 0.3, to);
    g.kx.push([t2, lerp(xb, midF(m, Fe, 0.2), 0.7)], [t2 + 0.3, midF(m, Fe, 0.25)], [t3, midF(m, Fe, m.st.weight)]); g.ky.push([t2 - 0.04, yB + 0.012], [t3, m.low]);
    const down = psLib(m.L, 'lowland', m.lead).ch, ext = { L: { r: -m.L.hip * 1.3, u: -0.9 * (m.L.thigh + m.L.shin), f: 0.06, p: 34 }, R: { r: m.L.hip * 1.3, u: -0.9 * (m.L.thigh + m.L.shin), f: 0.06, p: 34 } }; if (n === 'q' && re === 'hit') { kn('q', rel, swap(half(q.L), q.r)); kn('q', rel + 0.14, archQ.feet); kn('q', rel + 0.4 * (TL - rel), archQ.feet); }
    if (n === 'q' && re === 'hit') { set(q, th, rel, o.aim === 'head' ? { lean: 3, nod: 8 } : { lean: 13, nod: 8 }); set(q, rel, rel + 0.13, archQ.ch); ph(q, 'hit', 'absorb', th, q.r, 1); ph(q, 'hit', 'knock', rel + 4 * one, q.r, 1); } else if (n === 'q' && re === 'block') { ph(q, 'block', 'contact', th, q.lead, 1); ph(q, 'block', 'recoil', rel + one, q.lead, 1); set(q, rel, rel + 0.14, { lean: -14, nod: 8, hl: -8 }); } else if (n === 'p') { ph(p, N.a, 'recoil', rel + one, sF); }
    const tf = lerp(h0, TL, n === 'q' && re === 'hit' ? 0.52 : 0.42); set(m, tf, TL, { hy: 0, hl: 4, turn: 0, lean: 6, side: 0, nod: -14, fL: 34, fR: 28, oL: 54, oR: 58, eL: 34, eR: 36, hL: 0, hR: 0 }); ph(m, 'jump', 'fall', tf); kn(n, lerp(tf, TL, 0.7), ext); set(m, TL, Tb, down); ph(m, 'jump', 'land', grid(Tb), m.lead); fgTo(m.C.pL, TL, TL + 0.01, rear === 'L' ? 30 : 0); fgTo(m.C.pR, TL, TL + 0.01, rear === 'R' ? 30 : 0); fgTo(m.C['p' + rear], TL + 0.02, Tb, lib.feet[rear].p);
    set(m, t2, t3, { ...guard(m), pL: 0, pR: 0 }); ph(m, 'jump', 'recover', t2, m.lead); ph(m, 'guard', 'guard', t3, m.lead); EV.push({ id: id('l' + n), t: TL, by: m.k, kind: 'land', pow: clamp(-vy / 2.2, 0.3, 1), beat: 4 }); m.done = t3; m.landed = TL;
  }
  const n = Math.round(Math.max(end, p.done + 0.1, q.done + 0.1) * fps);

  /* --- từng hình --- */
  const keys = { a: [], b: [] };
  for (const [nm, m] of [['p', p], ['q', q]]) {
    const relAt = (t, F) => { const h = posAt(m, t), a = m.at(h.f, fgVal(m.C.hy, t)), o2 = {}; for (const s of ['L', 'R']) { const v = f3In(a, { X: F[s].X, Z: F[s].Z, H: F[s].H || 0 }, h.y); o2[s] = { r: v.r, u: v.u, f: v.f, p: F[s].pitch || 0, y: f3Near(F[s].yaw, m.face) - m.face }; } return o2; };
    // các chặng bay: nối bàn chân từ chỗ rời đất, qua các mốc, tới chỗ chạm đất
    const hops = []; for (const g of m.seg) if (g.mode === 'air') { const l = hops[hops.length - 1]; if (l && Math.abs(l.t1 - g.t0) < 1e-6) { l.t1 = g.t1; l.last = g; } else hops.push({ t0: g.t0, t1: g.t1, first: g, last: g }); }
    for (const h of hops) {
      const G = m.seg[m.seg.indexOf(h.first) - 1], F0 = { L: footAt(m, G, 'L', h.t0), R: footAt(m, G, 'R', h.t0) }, list = [[h.t0, relAt(h.t0, F0)]], land = h.last.dash ? { F: h.last.next, first: m.lead } : h.last.land;
      if (h.last.dash) { const lg = m.L.thigh + m.L.shin; list.push([lerp(h.t0, h.t1, 0.5), { [m.lead]: { r: fgSg(m.lead) * m.L.hip * 1.2, u: -0.68 * lg, f: 0.16, p: 0 }, [m.r]: { r: fgSg(m.r) * m.L.hip * 1.2, u: -0.76 * lg, f: -0.2, p: 48 } }]); } else list.push(...knots[nm].filter(k => k[0] > h.t0 + 0.03 && k[0] < h.t1 - 0.03).sort((a, b) => a[0] - b[0]));
      const e = Object.fromEntries(['L', 'R'].map(s => [s, { ...land.F[s], H: s === land.first ? 0 : 0.045 * m.s, pitch: h.last.dash ? (s === m.lead ? 0 : 30) : s === land.first ? 30 : 8 }])); list.push([h.t1, relAt(h.t1, e)]);
      h.c = {}; for (const s of ['L', 'R']) for (const c of ['r', 'u', 'f', 'p', 'y']) h.c[s + c] = list.map(([t, F]) => [t, F[s][c] || 0]); h.e = e;
      const g = m.seg[m.seg.indexOf(h.last) + 1]; if (g) { g.F = {}; for (const q of ['L', 'R']) g.F[q] = { X: e[q].X, Z: e[q].Z, H: e[q].H, yaw: e[q].yaw }; g.steps.unshift({ s: g.late[0], t0: g.late[1], t1: g.late[2], to: g.late[3], lift: 0 }); }   // chạm đất: 1 bàn chân khoá ngay, bàn chân kia đặt xuống sau 2 hình
    }
    for (let i = 0; i <= n; i++) {
      const t = i / fps, h = posAt(m, t), c = {}; for (const x in m.C) c[x] = fgVal(m.C[x], t); const still = h.g === m.wait && t < at0[1] || t > m.done, br = Math.sin(t * 2 * Math.PI / (m === p ? 2.6 : 3.1) + (m === p ? 0 : 2)) * (still ? Math.min(1, Math.abs(t - (t > m.done ? m.done : at0[1])) * 4) : 0); c.lean += 0.9 * br; c.fL += 1.2 * br; c.fR -= 1.2 * br;
      const a = m.at(h.f, c.hy), feet = {}, flying = h.g.mode === 'air' && t < h.g.t1 - 1e-6 || (h.g.mode === 'air' && h.g !== m.seg[m.seg.length - 1]); let hh = h.y;
      if (flying) { const H0 = hops.find(x => t >= x.t0 - 1e-6 && t <= x.t1 + 1e-6); for (const s of ['L', 'R']) { const v = k => fgVal(H0.c[s + k], t), w = f3Out(a, r3V(v('r'), v('u'), v('f')), hh); feet[s] = { X: w.X, Z: w.Z, H: Math.max(0, w.H), yaw: m.face + v('y'), pitch: v('p'), m: 'air' }; feet[s] = afReach(a, feet[s], s, hh); } }
      else { for (const s of ['L', 'R']) feet[s] = footAt(m, h.g, s, t); hh = Math.min(hh - 0.003 * (br + (still ? 1 : 0)), fgHipMax(a, feet)); }
      const kc = m.kick; if (kc && t >= kc.t0 && t <= kc.t2) { const k = t < kc.tc ? fgStep01((t - kc.t0) / (kc.tc - kc.t0)) : t <= kc.t1 + 1e-6 ? 1 : 1 - fgStep01((t - kc.t1) / (kc.t2 - kc.t1)), w = kc.W(t), F = feet[kc.s]; feet[kc.s] = { ...F, X: lerp(F.X, w.X, k), Z: lerp(F.Z, w.Z, k), H: lerp(F.H, w.H, k), pitch: lerp(F.pitch, kc.pit, k) }; }
      let body = afBody(c), T = null; if (kc && !kc.miss && t >= kc.tc - 1e-6 && t <= kc.t1 + 1e-6) T = { limb: 'foot' + kc.s, ...kc.W(t), id: kc.id, o: [0, 0, 0] };
      for (const k of m.ik) {
        if (t < k.t0 - 1e-6 || t > k.t2 + 1e-6 || (k.limb === 'chest' && t > k.t1 + 1e-6)) continue; const on = t >= k.tc - 1e-6 && t <= k.t1 + 1e-6, v = on ? 1 : t < k.tc ? fgStep01((t - k.t0) / Math.max(1e-3, k.tc - k.t0)) : 1 - fgStep01((t - k.t1) / Math.max(1e-3, k.t2 - k.t1)), w = k.W(clamp(t, k.tc, k.t1)), r = k.o || 0, off = [D.X * r * -m.sg, D.Z * r * -m.sg, 0], bone = { X: w.X + off[0], Z: w.Z + off[1], H: w.H };
        if (k.limb === 'chest') { const J = r3Fk(m.L, body).J, u = f3Out(a, J.chest, hh), z = f3Out(a, J[Z[k.zone][0]], hh); off[0] += u.X - z.X; off[1] += u.Z - z.Z; off[2] += u.H - z.H; }
        else if (v > 0) { const s = k.limb.slice(-1), J = r3Fk(m.L, body).J, hand = k.limb.startsWith('hand'), now = f3Out(a, hand ? J['hand' + s] : r3Add(J['elbow' + s], r3Add(J['wrist' + s], J['elbow' + s], -1), FG_FORE), hh), goal = { X: lerp(now.X, bone.X, v), Z: lerp(now.Z, bone.Z, v), H: lerp(now.H, bone.H, v) }; body = hand ? fgHandTo(a, body, hh, s, goal) : f3PMix(body, fgForeArm(a, body, hh, s, goal), clamp(v * 1.6, 0, 1)); }
        if (on && !k.free) T = { limb: k.limb, X: w.X, Z: w.Z, H: w.H, id: k.id, o: off };
      }
      const pose = fgLegs(a, body, hh, feet), J = r3Fk(m.L, pose).J, low = Math.min(...['L', 'R'].map(s => feet[s].H)) / m.s, fly1 = feet.L.m === 'air' && feet.R.m === 'air', u = m.PH.filter(x => x.t <= t + 1e-6).pop() || m.PH[0], nx = m.PH[m.PH.indexOf(u) + 1]; void J;
      keys[m.k].push({ a: { X: a.X, Z: a.Z, yaw: a.yaw, s: m.s }, p: pose, h: fly1 ? Math.max(0, low) : 0, hh, vy: m.face, ph: { a: u.a, k: u.k, u: nx ? Math.round(clamp((t - u.t) / Math.max(1e-3, nx.t - u.t), 0, 1) * 1000) / 1000 : 0, s: u.s, ...(u.def ? { r: 'def' } : {}) }, g: { L: feet.L, R: feet.R, hp: hh }, ...(T ? { t: T } : {}) });
    }
  }
  for (let i = 0; i <= n; i++) for (const k of ['a', 'b']) { const x = keys[k][i], y = keys[k === 'a' ? 'b' : 'a'][i]; if (x.t && !(y.t && y.t.id === x.t.id)) delete x.t; }
  const events = EV.map(e => ({ ...e, t: clamp(Math.round(e.t * fps), 0, n) })).sort((x, y) => x.t - y.t); for (const e of events) if (e.W) keys[e.by][e.t].ev = { id: e.id, kind: e.kind, move: e.move, limb: e.limb, st: e.pow, X: e.W.X, Z: e.W.Z, H: e.W.H, ...(e.reason ? { why: e.reason } : {}) };
  const marks = AF_BEATS.map((name, k) => ({ beat: k, name, by: p.k, from: Math.round(at0[k] * fps), to: k < 4 ? Math.round(at0[k + 1] * fps) : n, at: contacts.filter(c => c.beat === k).map(c => Math.round(c.t * fps))[0] ?? null }));
  return { n, fps, keys, events, contacts: contacts.map(c => ({ ...c, t: Math.round(c.t * fps) })), marks, notes, lead: { a: src.a === P0 ? p.lead : q.lead, b: src.b === P0 ? p.lead : q.lead }, launch: { [p.k]: Math.round(TA * fps), [q.k]: Math.round(TB * fps) }, land: { [p.k]: Math.round(p.landed * fps), [q.k]: Math.round(q.landed * fps) } };
}
