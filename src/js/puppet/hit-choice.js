/* ===== 🥢 Tự chọn phản ứng (docs/tu-chon-phan-ung.md) =====
   Đạo diễn tự quyết người kia phản ứng ra sao ở một cặp mốc của 🥢 Ghép hai vai, kể cả khi hai hình CHƯA chạm nhau. Bảng: hit-choice-ui.js.
   Mọi lựa chọn nằm ngay trên mốc chạm của người bị đánh (không có field frame mới, nên lưu / ZIP / hoàn tác có sẵn):
     m.rx = {k: kiểu, lv: mức, dir: độ | null (tự động: ra xa người đánh), dist: phần bề ngang khung | null, fly, hold, rec (giây), end: stay | up | home,
             d: giây trễ của phản ứng, part: mảnh rụt, bare: tắt tiếng thép, src: {chặng: dáng của 🧘}, hand: {chặng: dáng sửa tay}, fx: {lớp: {on, d, at, …}}}
     và phần để gỡ ra sạch: st = frame + chữ ký của từng chặng, base = khoá / dáng gốc, mv + tail = độ dời đã cộng vào f.lip.mv, was = tiếng cũ, rid.
   Phản ứng chỉ đặt KEYFRAME ở vài chặng (trúng, đang bay, dừng…), giữa chúng app tự chuyển, nên từng dáng sửa tay được. Áp lại = gỡ hết phản ứng của
   người đó (sau → trước), dựng lại (trước → sau); dáng sửa tay được giữ. Người ra đòn và nhân vật khác không bị đụng tới.
   Rung, bụi, lá tính từ mốc theo giờ phim (không lưu hạt). Tiếng = đoạn SFX thật có id nhớ ở fx.*.sid nên áp lại / tua lại không sinh thêm. */
const RX_KINDS = {
  knock: { n: 'Bật ngược', a: 'hurt', fly: 0.45, hold: 0.6, rec: 0.4, end: 'stay', dist: [0.2, 0.36, 0.55], stages: ['hit', 'fly', 'stop'] },
  stagger: { n: 'Loạng choạng', a: 'hurt', fly: 0.4, hold: 0.25, rec: 0.4, end: 'up', dist: [0.05, 0.1, 0.16], stages: ['hit', 'fly', 'stop'] },
  flinch: { n: 'Giật mình', a: 'hurt', in: 0.08, hold: 0.25, rec: 0.35, end: 'home', stages: ['hit'] },
  duck: { n: 'Rụt đầu', a: 'dodge', in: 0.1, hold: 0.6, rec: 0.3, end: 'home', stages: ['hit'] },
  still: { n: 'Giữ yên', a: 'block', hold: 1, end: 'home', stages: [] },
};
const RX_LV = [['Nhẹ', 0.6], ['Vừa', 1], ['Mạnh', 1.6]];
const RX_STAGE = { knock: { hit: 'Lúc trúng', fly: 'Đang bay', stop: 'Lúc dừng' }, stagger: { hit: 'Lúc trúng', fly: 'Đang lùi', stop: 'Đứng lại' }, flinch: { hit: 'Giật mình' }, duck: { hit: 'Rụt đầu' }, still: {} };
const RX_FX = { snd: 'Tiếng chạm', thud: 'Tiếng va đập', shake: 'Rung', dust: 'Bụi', leaf: 'Lá rơi' };
const RX_SND = ['bonk', 'kxblock', 'punch', 'slap', 'bang', 'boom', 'kxland', 'kxcrack', 'step', 'whoosh'];
const RX_LIFE = { dust: 0.9, leaf: 2.8 }, RX_SHAKE = 0.4, RX_FPS = 24, RX_HIT = 0.06;
const rxMoves = k => !!(RX_KINDS[k] && RX_KINDS[k].fly), rxLv = x => clamp(Number(x.lv) || 1, 0.2, 2.5), rxNum = (v, d, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : d);

/* --- đọc --- */
// đọc an toàn: file hỏng thì coi như không có phản ứng tự chọn
const rxOk = m => !!m && rjObj(m.rx) && rjHas(RX_KINDS, m.rx.k);
// mọi mốc có phản ứng: [{m, i, att: người ra đòn}] theo thứ tự phim
function rxAll(c) {
  const out = [], foe = new Map(); S.frames.forEach((f, i) => { if (!Array.isArray(f.nh)) return; for (const m of nhOf(f)) if (m.k === 'hit') { const L = foe.get(m.b) || []; L.push(m.c); foe.set(m.b, L); if (rxOk(m) && (!c || m.c === c)) out.push({ m, i }); } });
  for (const q of out) q.att = (foe.get(q.m.b) || []).find(x => x !== q.m.c) || null; return out;
}
const rxFind = b => rxAll().find(q => q.m.b === b) || null;
const rxIdx = id => S.frames.findIndex(f => f.id === id);
// giờ của phản ứng: T0 = lúc bắt đầu phản ứng, stop = lúc dừng lại, end = hết (theo frame thật nên đúng cả sau khi chia lại thời gian)
function rxTimes(q, T = frameStartTimes()) {
  const x = q.m.rx, t = T[q.i], T0 = Math.max(0, t + (x.d || 0)), at = k => { const s = x.st && x.st[k], i = s ? rxIdx(s.f) : -1; return i < 0 ? null : T[i]; }, stop = rxMoves(x.k) ? at('stop') ?? T0 + rxNum(x.fly, 0.4, 0.05, 5) : t;
  return { t, T0, stop, end: Math.max(stop + 0.2, at('end') ?? stop + rxNum(x.hold, 0, 0, 30)) };
}
const rxAnchor = (e, q, w) => (e.at === 'stop' ? w.stop : w.t);
// mặc định của một kiểu
function rxNew(k, o = {}) {
  const K = RX_KINDS[k], fall = k === 'knock'; return { k, lv: 1, dir: null, dist: null, fly: K.fly || 0, hold: K.hold, rec: K.rec || 0, end: K.end, d: k === 'duck' ? -0.12 : 0, src: {}, hand: {}, bare: !!o.bare,
    fx: { snd: { on: k !== 'duck' && k !== 'flinch', d: 0, at: 'hit', kind: 'bonk', vol: 0.9 }, thud: { on: fall, d: 0, at: 'stop', kind: 'kxland', vol: 0.9 }, shake: { on: fall, d: 0, at: 'stop', v: 1 }, dust: { on: fall, d: 0, at: 'stop', v: 1 }, leaf: { on: false, d: 0.1, at: 'stop', v: 1 } } };
}

/* --- hình học --- */
const rxCentre = (f, rid) => { const b = ppBoxOf(f, rid); return b ? mApply(b.M, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2) : { x: W / 2, y: H / 2 }; };
// 1 = bay sang phải, −1 = sang trái (hướng tự động = ra xa người đánh)
function rxAway(f, rid, arid) { const a = arid ? rxCentre(f, arid).x : 0, b = rxCentre(f, rid).x; return arid && a > b ? -1 : 1; }
function rxDir(x, away) { const a = Number.isFinite(x.dir) ? x.dir * DEG : away > 0 ? 0 : Math.PI, u = { x: Math.cos(a), y: Math.sin(a) }; return { ...u, s: Math.abs(u.x) > 0.2 ? Math.sign(u.x) : away }; }
const rxDist = x => (Number.isFinite(x.got) ? x.got : rxDist0(x)), rxDist0 = x => { const L = RX_KINDS[x.k].dist; if (!L) return 0; if (Number.isFinite(x.dist)) return clamp(x.dist, 0, 3); const v = rxLv(x); return v <= 1 ? lerp(L[0], L[1], (v - 0.6) / 0.4) : lerp(L[1], L[2], (v - 1) / 0.6); };
// độ dời ở phần u của cú bay (0 → 1): đi nhanh rồi chậm dần, thân vồng lên giữa đường
function rxArc(x, D, u) { const e = 1 - Math.pow(1 - u, 1.7), up = x.k === 'knock' ? (0.12 + 0.1 * rxLv(x)) * Math.hypot(D.x, D.y) : 0; return { x: D.x * e, y: D.y * e - up * 4 * u * (1 - u) }; }
const rxHead = (rid, id) => { const L = lyrParts(rid); return L.find(p => p.id === id) || L.find(p => p.role === 'head') || L.filter(p => p.parent).sort((a, b) => a.oy - b.oy)[0] || L[0]; };

/* --- dáng có sẵn (chỉ là chỗ bắt đầu: thay bằng dáng của 🧘 hoặc sửa tay từng dáng) --- */
const RX_ABS = {
  knock: { hit: [14, -14, { armL: 165, foreL: 192, armR: 148, foreR: 170, legL: 102, shinL: 108, legR: 86, shinR: 95 }], fly: [38, -16, { armL: 202, foreL: 186, armR: 176, foreR: 168, legL: 152, shinL: 168, legR: 136, shinR: 142 }], stop: [24, -24, { armL: 118, foreL: 96, armR: 74, foreR: 92, legL: 170, shinL: 176, legR: 156, shinR: 146 }] },
  stagger: { hit: [10, -10, { armL: 152, foreL: 168, armR: 138, foreR: 150 }], fly: [16, -8, { armL: 160, foreL: 176, armR: 34, foreR: 12, legL: 114, shinL: 102, legR: 66, shinR: 82 }], stop: [7, -6, { armL: 118, foreL: 96, armR: 70, foreR: 88, legL: 107, shinL: 98, legR: 74, shinR: 86 }] },
};
const rxOnly = (pp, ids) => Object.fromEntries(ids.filter(id => pp && pp[id]).map(id => [id, ppClone(pp[id])]));
// P0 = dáng gốc của mọi mảnh ở frame đó; s = phía bay; trả dáng mới (không ghi)
function rxAuto(f, P0, rid, k, stage, s, lv) {
  const [tilt, head, abs] = RX_ABS[k][stage], t = { pp: ppClone(P0), lip: f.lip }, w = clamp(0.45 + 0.45 * lv, 0, 1.1), q = ppQ(t, rid); q.r = (q.r || 0) + s * tilt * w;
  const now = ppCurAbs(t, rid), to = {}; for (const r in abs) if (now[r] != null) to[r] = angLerp(now[r], s > 0 ? abs[r] : 180 - abs[r], Math.min(1, w)); ppApplyAbs(t, to, rid);
  const hd = lyrParts(rid).find(p => p.role === 'head' && p.parent); if (hd) { const h = ppQ(t, hd.id); h.r = (h.r || 0) + s * head * w * ppTurnSg(hd, ppMats(t.pp), h); } return t.pp;
}
// kiểu cộng thêm (giật mình, rụt đầu): dáng gốc ở frame đó + phần w của phản ứng
function rxAdd(f, P0, rid, x, s, w) {
  const t = { pp: ppClone(P0), lip: f.lip }, lv = rxLv(x); if (!w) return t.pp;
  if (x.k === 'duck') { const p = rxHead(rid, x.part), M = ppMats(t.pp), h = p.c.height * 0.3 * lv * w, u = p.parent && M[p.parent], q = ppQ(t, p.id), I = u ? mInv([u[0], u[1], u[2], u[3], 0, 0]) : null, d = I ? mApply(I, 0, h) : { x: 0, y: h }; q.dx = (q.dx || 0) + d.x; q.dy = (q.dy || 0) + d.y; return t.pp; }
  const q = ppQ(t, rid); q.r = (q.r || 0) + s * 5 * lv * w; for (const p of lyrParts(rid)) { if (!p.parent) continue; const v = { head: 7, armL: 16, armR: 16, foreL: 14, foreR: 14 }[p.role]; if (v) { const z = ppQ(t, p.id); z.r = (z.r || 0) + s * v * lv * w * ppTurnSg(p, ppMats(t.pp), z); } } return t.pp;
}
// chân (điểm thấp nhất) đứng lại đúng mặt đất cũ
function rxGround(f, P0, P, rid) { const lo = pp => pbLowest(rid, ppPoseFor0({ pp, lip: f.lip })), a = lo(P0), b = lo(P); if (Number.isFinite(a) && Number.isFinite(b)) { const q = P[rid] = { ...(P[rid] || {}) }; q.dy = (q.dy || 0) + a - b; } return P; }

/* --- frame: chia nhỏ chỗ cần, mọi hình khác giữ y nguyên --- */
// cuts = giây phải có đầu frame, fine = [[từ, tới]] đoạn cần đủ hình. Trả frame mới thêm. Phim có keyframe / máy 3D thì không chia (đã đủ hình)
async function rxCut(cuts, fine) {
  if (S.frames.some(f => f.r3 || f.c3)) return []; const T = frameStartTimes(), plan = new Map();
  S.frames.forEach((f, i) => {
    if (f.dur <= 60) return; let L = []; if (fine.some(([a, b]) => T[i] < b - 1e-3 && T[i + 1] > a + 1e-3)) { const n = Math.round(f.dur * RX_FPS / 1000); for (let k = 1; k < n; k++) L.push(f.dur * k / n); }
    for (const t of cuts) { const v = (t - T[i]) * 1000; if (v > 20 && v < f.dur - 20) { L = L.filter(q => Math.abs(q - v) >= 20); L.push(v); } } if (L.length) plan.set(i, L.sort((a, b) => a - b));
  });
  if (!plan.size) return [];
  for (const r of ppRoots()) for (const i of plan.keys()) {   // hình đang tự chuyển ở chỗ bị chia: giữ đúng dáng đang có
    if (ppLayerKey(S.frames[i], r.id)) continue; let a = i, b = i; while (a >= 0 && !ppLayerKey(S.frames[a], r.id)) a--; while (b < S.frames.length && !ppLayerKey(S.frames[b], r.id)) b++; if (a < 0 || b >= S.frames.length) continue;
    for (let j = a + 1; j < b; j++) ppLayerSetKey(S.frames[j], r.id, true);
  }
  const added = []; for (const i of [...plan.keys()].sort((a, b) => b - a)) {
    const f = S.frames[i], L = [...plan.get(i), f.dur]; await ensureLoaded(f); const mk = []; for (let k = 1; k < L.length; k++) { const g = frameCopyOf(f, true); g.dur = L[k] - L[k - 1]; g.cam = null; g.flash = false; mk.push(g); }
    f.dur = L[0]; if (f.tre) { mk[mk.length - 1].tre = f.tre; delete f.tre; } S.frames.splice(i + 1, 0, ...mk); loaded.push(...mk); added.push(...mk);
  } return added;
}
// phim hết sớm hơn phản ứng: thêm frame cuối
async function rxGrow(t) { const T = frameStartTimes(), n = S.frames.length, left = t - T[n]; if (left < 0.02) return []; const f = S.frames[n - 1]; await ensureLoaded(f); const g = frameCopyOf(f, true); g.dur = Math.round(left * 1000); g.cam = null; g.shake = 0; g.flash = false; if (f.tre) { g.tre = f.tre; delete f.tre; } S.frames.push(g); loaded.push(g); return [g]; }

/* --- gỡ / dựng (gọi trong 1 ppSnapStep) --- */
const rxKeyOf = (f, rid, ids) => { const k = ppLayerKey(f, rid), o = { k: k ? 1 : 0 }; if (f.ppE && f.ppE[rid]) o.e = f.ppE[rid]; if (k) o.p = rxOnly(f.pp, ids); return o; };
function rxPose(f, rid, ids, P, ease) { f.pp = { ...(f.pp || {}) }; for (const id of ids) { if (P[id]) f.pp[id] = ppClone(P[id]); else delete f.pp[id]; } ppLayerSetKey(f, rid, true); if (ease) ppLayerSetEase(f, rid, ease); f.ver++; }
const rxShift = (f, rid, x, y) => { const L = { ...(f.lip || {}) }, mv = { ...(L.mv || {}) }, o = mv[rid] || { x: 0, y: 0 }, n = { x: o.x + x, y: o.y + y }; if (Math.hypot(n.x, n.y) < 1e-6) delete mv[rid]; else mv[rid] = n; if (Object.keys(mv).length) L.mv = mv; else delete L.mv; f.lip = L; f.ver++; };
const rxPut = (b, c, fn) => { for (const f of S.frames) if (Array.isArray(f.nh) && f.nh.some(m => m && m.b === b && m.c === c && m.k === 'hit')) f.nh = f.nh.map(m => (m && m.b === b && m.c === c && m.k === 'hit' ? fn(m) : m)); };
const rxSig = (pp, ids) => JSON.stringify(ids.map(id => (pp && pp[id] && Object.keys(pp[id]).length ? Object.entries(pp[id]).sort((a, b) => (a[0] < b[0] ? -1 : 1)) : 0)));
// dáng đang có ở một chặng (nếu lượt sau của cùng người phủ lên frame đó thì đọc phần nó cất giữ)
function rxStageNow(q, k) {
  const x = q.m.rx, s = x.st && x.st[k], f = s && S.frames[rxIdx(s.f)]; if (!f || !x.rid) return null; const ids = lyrParts(x.rid).map(p => p.id), over = rxAll(q.m.c).find(o => (o.i > q.i || (o.i === q.i && o.m.b > q.m.b)) && o.m.rx.base && o.m.rx.base[f.id]), B = over && over.m.rx.base[f.id];
  if (B) return B.k ? { f, ids, pp: B.p } : null; return ppLayerKey(f, x.rid) ? { f, ids, pp: rxOnly(f.pp, ids) } : null;
}
const rxEdited = (q, k) => { const n = rxStageNow(q, k); return !!n && rxSig(n.pp, n.ids) !== q.m.rx.st[k].sig; };
// tiếng đã kéo / xoá trên 🎚 → lựa chọn của lớp đó đổi theo
function rxFxNow(q, T = frameStartTimes()) {
  const x = q.m.rx, w = rxTimes(q, T), fx = {}; for (const k in x.fx || {}) { const e = x.fx[k]; if (!e.sid) { fx[k] = e; continue; } const c = ((S.audio && S.audio.sfx) || []).find(z => z.id === e.sid), i = c ? clipFrame(c, 'sfx') : -1; fx[k] = !c || i < 0 ? { ...e, on: false, sid: undefined } : { ...e, d: Math.round((T[i] + (c.dt || 0) - rxAnchor(e, q, w)) * 1000) / 1000, kind: c.kind, vol: c.vol ?? 0.9 }; } return fx;
}
function rxPull(c) { const T = frameStartTimes(); for (const q of rxAll(c)) { const fx = rxFxNow(q, T); if (JSON.stringify(fx) !== JSON.stringify(q.m.rx.fx)) rxPut(q.m.b, q.m.c, m => ({ ...m, rx: { ...m.rx, fx } })); } }
// đặt tiếng đúng chỗ của mốc: cùng id nên không bao giờ sinh thêm
function rxPush(c) {
  const T = frameStartTimes(), L = [...((S.audio && S.audio.sfx) || [])]; let ch = false;
  for (const q of rxAll(c)) {
    const w = rxTimes(q, T), fx = { ...q.m.rx.fx }; let mine = false;
    for (const k of ['snd', 'thud']) {
      const e = fx[k]; if (!e) continue; const n = e.sid ? L.findIndex(z => z.id === e.sid) : -1;
      if (!e.on || !SFX[e.kind]) { if (n >= 0) { L.splice(n, 1); ch = true; } if (e.sid) { fx[k] = { ...e }; delete fx[k].sid; mine = true; } continue; }
      const at = rxAnchor(e, q, w), i = Math.max(0, S.frames.findIndex((f, j) => T[j + 1] > at + 1e-6)), dt = Math.round((at + (e.d || 0) - T[i]) * 1000) / 1000, o = { ...(n >= 0 ? L[n] : { id: newId() }), frameId: S.frames[i].id, kind: e.kind, vol: e.vol ?? 0.9, rx: q.m.b }; if (Math.abs(dt) < 1e-3) delete o.dt; else o.dt = dt;
      if (n < 0) { L.push(o); ch = true; } else if (JSON.stringify(o) !== JSON.stringify(L[n])) { L[n] = o; ch = true; } if (e.sid !== o.id) { fx[k] = { ...e, sid: o.id }; mine = true; }
    }
    if (mine) rxPut(q.m.b, q.m.c, m => ({ ...m, rx: { ...m.rx, fx } }));
  }
  if (ch) S.audio = { ...(S.audio || {}), sfx: L };
}
// gỡ phản ứng q ra khỏi phim; trả phần lựa chọn (đã gồm dáng sửa tay), extra = keyframe người dùng tự thêm ở giữa
function rxOff(q) {
  const x = q.m.rx, rid = x.rid, keep = { ...x, hand: { ...(x.hand || {}) } }, extra = []; for (const k of ['st', 'base', 'mv', 'got', 'tail', 'was', 'rid', 'a0']) delete keep[k]; if (!rid || !x.base || !ppPart(rid)) return { rx: keep, extra };
  const ids = lyrParts(rid).map(p => p.id), F = S.frames, at = Object.keys(x.base).map(rxIdx).filter(i => i >= 0), T = frameStartTimes(), t0 = T[q.i], own = new Set(Object.values(x.st || {}).map(s => s.f));
  for (const k in RX_STAGE[x.k]) if (x.st && x.st[k] && rxEdited(q, k)) keep.hand[k] = rxStageNow(q, k).pp;
  const a = at.length ? Math.min(...at) : 0, b = at.length ? Math.max(...at) : -1; let was = null, m = null;
  for (let i = a; i <= b; i++) {   // frame chèn thêm vào giữa: theo frame đứng trước nó
    const f = F[i], own1 = x.base[f.id]; if (rxMoves(x.k) && own1 && !own.has(f.id) && !own1.g && ppLayerKey(f, rid)) extra.push({ dt: T[i] - t0, p: rxOnly(f.pp, ids) }); const B = own1 || was; was = B; if (x.mv && x.mv[f.id]) m = x.mv[f.id]; else if (own1) m = null; if (m) rxShift(f, rid, -m[0], -m[1]); if (!B) continue;
    if (f.ppE) { const e = { ...f.ppE }; delete e[rid]; if (Object.keys(e).length) f.ppE = e; else delete f.ppE; } if (B.e) f.ppE = { ...(f.ppE || {}), [rid]: B.e };
    if (B.k) rxPose(f, rid, ids, B.p || {}); else { ppLayerSetKey(f, rid, false); f.ver++; }
  }
  if (x.tail) { const e = rxIdx(x.tail.to), z = e < 0 ? b : e; for (let i = b + 1; i <= z; i++) rxShift(F[i], rid, -x.tail.x, -x.tail.y); }
  if (x.was) {   // tiếng, rung, chớp của phản ứng cũ trở lại
    if (x.was.sfx && x.was.sfx.length) S.audio = { ...(S.audio || {}), sfx: [...((S.audio && S.audio.sfx) || []), ...x.was.sfx.filter(c => rxIdx(c.frameId) >= 0)] }; for (const [id, v] of Object.entries(x.was.shake || {})) { const f = F[rxIdx(id)]; if (f) f.shake = v; } if (x.was.flash) { const f = F[rxIdx(x.was.flash)]; if (f) f.flash = true; }
  }
  return { rx: keep, extra };
}
// người bị đánh ở frame i: {rid, ch} | {err}
function rxMan(c, i) { const ch = gnChars().find(q => q.c === c), r = ch && bthShown(ch.ch, S.frames[i]); return r ? { rid: r.id, ch: ch.ch } : { err: 'NO_DEFENDER' }; }
// dựng phản ứng của mốc b. added = nơi gom frame mới. Trả {err} | {warn}
async function rxOn(b, c, x, extra, added) {
  let i = S.frames.findIndex(f => nhOf(f).some(m => m.b === b && m.c === c && m.k === 'hit')); if (i < 0) return { err: 'NO_HIT' }; const K = RX_KINDS[x.k], man = rxMan(c, i); let warn = ''; if (man.err) return man; const rid = man.rid, ids = lyrParts(rid).map(p => p.id);
  const save = o => rxPut(b, c, m => ({ ...m, a: K.a, rx: { ...x, ...o, rid, ...(m.a ? { a0: m.a } : {}) } })), move = rxMoves(x.k), pose = x.k !== 'still';
  if (pose && S.frames[i].r3 && S.frames.some(f => f.r3 && f.r3[c.slice(1)])) return { err: 'IS_3D' };
  if (pose) {
    // chỗ của nó trong phim: cùng cảnh, cùng hình đang hiện
    const wall = () => { const s = sceneList().find(z => z.a <= i && i <= z.b), ok = j => { const r = bthShown(man.ch, S.frames[j]); return !!r && r.id === rid; }; let lo = i, hi = i; while (lo > s.a && ok(lo - 1)) lo--; while (hi < s.b && ok(hi + 1)) hi++; return [lo, hi]; };
    const fly = move ? rxNum(x.fly, K.fly, 0.08, 5) : 0, hold = rxNum(x.hold, K.hold, 0, 30), rec = x.end === 'stay' ? 0 : rxNum(x.rec, K.rec, 0.04, 5), pre = move ? 0 : K.in, mark = S.frames[i].id; let T = frameStartTimes(), [lo, hi] = wall(); const T0 = Math.max(T[lo] + (move ? 0 : 0.02), T[i] + rxNum(x.d, 0, -5, 5)), tS = Math.max(T[lo], T0 - pre), tStop = T0 + fly, need = tStop + (x.end === 'stay' ? Math.max(0.3, Math.min(hold, 1)) : hold + rec);
    if (hi === S.frames.length - 1) { added.push(...await rxGrow(need)); [, hi] = wall(); T = frameStartTimes(); } if (T[hi + 1] < tStop + 0.04) return { err: 'SCENE_END' }; if (T0 >= T[hi + 1] - 0.05) return { err: 'SCENE_END' };
    const last = T[hi + 1], full = need <= last + 0.02, tHold = x.end === 'stay' ? last : Math.min(tStop + hold, Math.max(tStop, last - Math.min(rec, (last - tStop) / 2))), tEnd = x.end === 'stay' ? last : Math.min(tHold + rec, last); if (!full && x.end !== 'stay') warn = 'Cảnh kết thúc sớm hơn nên phần giữ và hồi thế bị rút ngắn';
    added.push(...await rxCut([tS, T0, T0 + (move ? RX_HIT : 0), T0 + fly / 2, tStop, tHold, tEnd].filter(t => t > 0.01 && t < last - 0.01), [[tS, tStop + 0.02], ...(rec ? [[tHold, tEnd]] : [])])); ppRetween();
    const F = S.frames; T = frameStartTimes(); i = rxIdx(mark); [lo, hi] = wall(); const at = t => { let j = lo; while (j < hi && T[j + 1] <= t + 0.021) j++; return j; };
    // chặng → frame, luôn tăng dần
    const S1 = {}, put = (k, t, min) => { S1[k] = clamp(Math.max(at(t), min), lo, hi); return S1[k]; }; let n = put('start', tS, lo); if (move) { n = put('hit', T0 + RX_HIT, n + 1); n = put('fly', T0 + fly / 2, n + 1); n = put('stop', tStop, n + 1); if (n - S1.start < 3) return { err: 'SHORT' }; } else n = put('hit', T0, n + (tS < T0 - 0.02 ? 1 : 0));
    const stay = x.end === 'stay', iHold = stay ? hi : clamp(at(tHold), n, hi), iEnd = stay ? hi : clamp(at(tEnd), Math.min(hi, iHold + 1), hi), P0 = F.map((f, j) => (j >= lo - 1 && j <= hi + 1 ? rxOnly(f.pp, ids) : null)), a = S1.start, z = iEnd;
    // cất dáng gốc. g = frame ngoài phản ứng, chỉ đóng băng để đoạn tự chuyển bên cạnh không đổi
    const base = {}, keep = (j, g) => { base[F[j].id] = { ...rxKeyOf(F[j], rid, ids), ...(g ? { g: 1 } : {}) }; }, side = (from, d) => { let j = from; const L = []; while (j >= 0 && j < F.length && !ppLayerKey(F[j], rid)) { L.push(j); j += d; } return L; }, same = (p, q) => JSON.stringify(rxOnly(F[p].pp, ids)) === JSON.stringify(rxOnly(F[q].pp, ids));
    const L0 = a > 0 && !ppLayerKey(F[a], rid) ? side(a - 1, -1) : [], L1 = z < F.length - 1 ? side(z + 1, 1) : []; const flat = L => L.every(j => same(j, L[0])), g0 = L0.length && !(flat(L0) && same(L0[0], a)) ? L0 : [], g1 = L1.length ? (flat(L1) ? [L1[0]] : L1) : []; for (let j = a; j <= z; j++) keep(j); for (const j of [...g0, ...g1]) keep(j, 1);
    for (const j of [...g0, ...g1]) ppLayerSetKey(F[j], rid, true);
    const to = move && rjObj(x.to) && Number.isFinite(x.to.x) && Number.isFinite(x.to.y) ? x.to : null, c0 = to && rxCentre(F[i], rid), D0 = rxDir(to ? { dir: Math.atan2(to.y - c0.y, to.x - c0.x) / DEG } : x, rxAway(F[i], rid, rxShownOf(rxFoe(b, c), i))), st = {}, hand = x.hand || {}, src = x.src || {};
    const make = async (k, j) => { if (hand[k]) return rxOnly(hand[k], ids); const it = src[k] && pbGet(src[k]), all = { ...F[j].pp, ...P0[move ? a : j] }; if (it) { const mir = D0.s > 0 ? 1 : 0, P = await pbPoseOn({ pp: all, lip: F[j].lip }, rid, it.st, { part: 'all', mir, lock: [] }); if (P) return rxOnly(P, ids); } if (!move) return rxOnly(rxAdd(F[j], all, rid, x, D0.s, 1), ids); const P = rxAuto(F[j], all, rid, x.k, k, D0.s, rxLv(x)); return rxOnly(k === 'fly' ? P : rxGround(F[j], all, P, rid), ids); };
    // đứng yên ở một dáng tới hết phần giữ rồi mới chuyển: chỉ 1 keyframe cho mỗi dáng nên sửa dáng đó là cả đoạn giữ đổi theo
    const wait = j => (stay || iEnd <= iHold ? 'hold' : iHold <= j ? 'inout' : { c: [0.42, 0, 0.58, 1], w: Math.round((iHold - j) / (iEnd - j) * 1e4) / 1e4 });
    const put1 = (j, P, e) => rxPose(F[j], rid, ids, P, e); for (let j = a; j <= z; j++) ppLayerSetKey(F[j], rid, false);
    if (move) {
      const Q = {}; for (const k of K.stages) Q[k] = await make(k, S1[k]); put1(a, P0[a], 'out'); put1(S1.hit, Q.hit, 'out'); put1(S1.fly, Q.fly, 'inout'); put1(S1.stop, Q.stop, wait(S1.stop)); if (iEnd > iHold) put1(iEnd, P0[iEnd], base[F[iEnd].id].e || 'inout');
      for (const e of extra || []) { const j = at(T[i] + e.dt); if (j > a && j < z && !Object.values(S1).includes(j)) put1(j, e.p, j > S1.stop ? wait(j) : 'inout'); }
    } else {
      const Q = await make('hit', S1.hit), free = !!(hand.hit || src.hit), mix = (j, w) => (free ? ppLerpPose(P0[j], Q, w) : rxOnly(rxAdd(F[j], { ...F[j].pp, ...P0[j] }, rid, x, D0.s, w), ids)), w = j => (j <= S1.hit ? (S1.hit === a ? 1 : (T[j] - T[a]) / (T[S1.hit] - T[a])) : j <= iHold ? 1 : iEnd === iHold ? 1 : 1 - (T[j] - T[iHold]) / (T[iEnd] - T[iHold])), step = u => u * u * (3 - 2 * u);
      const poses = new Map(), set = (j, v) => poses.set(j, mix(j, v)), calm = P0.slice(a, z + 1).every(P => rxSig(P, ids) === rxSig(P0[a], ids)); if (!calm) for (let j = a; j <= z; j++) set(j, step(clamp(w(j), 0, 1)));   // người đang cử động: phản ứng cộng lên từng hình
      set(a, S1.hit === a ? 1 : 0); set(S1.hit, 1); if (iEnd > iHold) set(iEnd, 0); for (const [j, P] of poses) put1(j, j === S1.hit ? Q : P, calm && j === S1.hit ? wait(j) : 'inout');
    }
    // độ dời cả người
    const mv = {}; let tail = null, got = null; if (move) {
      let k = rxDist(x) * W; if (!to && !Number.isFinite(x.dist)) { const w = rxWhere(S1.stop, c, rid), room = (p, lo, hi, d) => (Math.abs(d) < 1e-6 || p[0] < lo || p[1] > hi ? Infinity : ((d > 0 ? hi - p[1] : p[0] - lo) / Math.abs(d))); if (w) k = Math.min(k, room([w.x - w.w / 2, w.x + w.w / 2], W * 0.02, W * 0.98, D0.x), room([w.top, w.y], 0, H, D0.y)); got = Math.round(k / W * 1000) / 1000; }   // quãng tự động không đẩy người ra khỏi khung
      const c1 = to && rxCentre(F[S1.stop], rid), D = to ? { x: to.x - c1.x, y: to.y - c1.y } : { x: D0.x * k, y: D0.y * k };   // đã chỉ chỗ dừng: giữa người ở đúng điểm đó
      for (let j = a; j <= z; j++) { const t = T[j], u = clamp((t - T[a]) / Math.max(0.01, T[S1.stop] - T[a]), 0, 1); let o = rxArc(x, D, u); if (x.end === 'home' && j > iHold) { const v = EASE.inout(clamp((t - T[iHold]) / Math.max(0.01, T[iEnd] - T[iHold]), 0, 1)); o = { x: D.x * (1 - v), y: D.y * (1 - v) }; } if (Math.hypot(o.x, o.y) < 1e-3) continue; const v = [Math.round(o.x * 100) / 100, Math.round(o.y * 100) / 100]; mv[F[j].id] = v; rxShift(F[j], rid, v[0], v[1]); }
      const s = sceneList().find(q => q.a <= i && i <= q.b), sb = s.b, far = g1.length ? Math.max(...g1) : z; if (x.end !== 'home') { for (let j = z + 1; j <= Math.min(far, sb); j++) { mv[F[j].id] = [D.x, D.y]; rxShift(F[j], rid, D.x, D.y); } if (far < sb) { tail = { x: D.x, y: D.y, to: F[sb].id }; for (let j = far + 1; j <= sb; j++) rxShift(F[j], rid, D.x, D.y); } }
    }
    ppRetween(); hnAfter(); for (const k of K.stages) st[k] = { f: F[S1[k]].id, sig: rxSig(rxOnly(F[S1[k]].pp, ids), ids) }; st.a = { f: F[a].id }; st.end = { f: F[iEnd].id };
    save({ st, base, mv, ...(got !== null ? { got } : {}), ...(tail ? { tail } : {}) });
  } else save({});
  // tiếng / rung / chớp của phản ứng có sẵn ở nhịp này nhường chỗ (gỡ phản ứng thì trở lại)
  i = S.frames.findIndex(f => nhOf(f).some(m => m.b === b && m.c === c && m.k === 'hit')); const f = S.frames[i], L = (S.audio && S.audio.sfx) || [], old = L.filter(q => q.frameId === f.id && !q.kb && !q.rx && !q.me && (/^(punch|slap|crash)$/.test(q.kind) || (q.kx && q.ev))), was = {};
  if (old.length) { was.sfx = old; S.audio = { ...S.audio, sfx: L.filter(q => !old.includes(q)) }; was.shake = {}; for (let k = 0; k < 3; k++) { const g = S.frames[i + k]; if (g && g.shake) { was.shake[g.id] = g.shake; g.shake = 0; } } if (f.flash) { was.flash = f.id; f.flash = false; } rxPut(b, c, m => ({ ...m, rx: { ...m.rx, was } })); }
  return { warn };
}
const rxFoe = (b, c) => { for (const f of S.frames) { const m = nhOf(f).find(q => q.b === b && q.k === 'hit' && q.c !== c); if (m) return m.c; } return null; };
const rxShownOf = (c, i) => { const r = c && rxMan(c, i); return r && !r.err ? r.rid : null; };
const RX_WHY = { NO_HIT: 'Không tìm thấy mốc chạm của cặp này', NO_DEFENDER: 'Người kia không hiện ở frame của mốc', IS_3D: 'Người kia đang chuyển động bằng xương 3D ở đoạn này. Dùng Đỡ, Né, Trúng đòn, Hụt ở trên, hoặc chọn Giữ yên để đặt tiếng, rung, bụi', SCENE_END: 'Cảnh này hết trước khi phản ứng xong. Dời mốc sớm hơn hoặc giảm thời gian bay', SHORT: 'Đoạn này có quá ít hình để dựng phản ứng. Tăng thời gian bay' };

// phản ứng bị bỏ hẳn: tiếng của nó đi theo
function rxDropSfx(L) { const gone = new Set(L.flatMap(x => Object.values(x.fx || {}).map(e => e.sid)).filter(Boolean)); if (gone.size && S.audio && S.audio.sfx) S.audio = { ...S.audio, sfx: S.audio.sfx.filter(c => !gone.has(c.id)) }; }

/* --- việc của bảng: mỗi hàm = đúng 1 bước hoàn tác, hỏng giữa chừng thì phim giữ nguyên --- */
// fn(map b → rx | null) sửa lựa chọn; mark(added) = việc làm giữa lúc gỡ và dựng (dời mốc…). Trả {ok, warn} | {why}
async function rxRun(c, fn, mark) {
  const top = undoStack.length, cur = curFrame(); let bad = null, warn = '';
  await ppSnapStep(async () => {
    rxPull(c); const L = rxAll(c), saved = new Map(), added = []; for (const q of [...L].reverse()) { saved.set(q.m.b, rxOff(q)); ppRetween(); rxPut(q.m.b, c, m => { const { rx, ...r } = m; if (rx.a0) r.a = rx.a0; return r; }); }
    const X = new Map([...saved].map(([b, s]) => [b, s.rx])); fn(X); if (mark) await mark(added); rxDropSfx([...saved].filter(([b]) => !X.has(b)).map(([, s]) => s.rx));
    const order = []; S.frames.forEach((f, i) => { for (const m of nhOf(f)) if (m.c === c && m.k === 'hit' && X.get(m.b)) order.push({ b: m.b, i }); }); order.sort((a, b) => a.i - b.i || (a.b < b.b ? -1 : 1));
    for (const { b } of order) { const R = await rxOn(b, c, X.get(b), (saved.get(b) || {}).extra, added); if (R.err) { bad = R.err; break; } warn = R.warn || warn; }
    rxPush(c); rxMuteKb(); S.cur = Math.max(0, S.frames.indexOf(cur)); return { addedFrames: added };
  });
  if (bad) { if (undoStack.length > top) { await undo(); redoStack.length = 0; } return { why: RX_WHY[bad] || bad }; } if (typeof atlDraw === 'function') atlDraw(); return { ok: 1, warn };
}
// đặt / đổi phản ứng của cặp P: ch = các field đổi; ch.k khác kiểu cũ = bắt đầu từ mặc định của kiểu mới
function rxSet(P, ch) {
  const { fxk, fxv, ...c } = ch, bare = c.k === 'still' && rxNoBlade(P);   // chỉ người ĐỠ bằng tay không mới tắt tiếng thép sẵn
  return rxRun(P.def, X => { const o = X.get(P.b), n = o && (!c.k || c.k === o.k) ? { ...o, ...c } : { ...rxNew(c.k || 'knock', { bare }), ...(o ? { lv: o.lv, dir: o.dir } : {}), ...c }; if (fxk) n.fx = { ...n.fx, [fxk]: { ...n.fx[fxk], ...fxv } }; else if (o && n.fx !== o.fx) for (const k in o.fx) if (o.fx[k].sid) n.fx[k] = { ...n.fx[k], sid: o.fx[k].sid }; X.set(P.b, n); });
}
// bỏ dáng sửa tay của một chặng
const rxUnhand = (P, k) => rxRun(P.def, X => { const n = { ...X.get(P.b) }; n.hand = { ...n.hand }; delete n.hand[k]; X.set(P.b, n); });
// lấy dáng của chính người này ở frame n làm dáng của chặng k: chỉ lấy tay chân, thân, đầu; chỗ đứng và mặt đất giữ như lúc bị đánh
function rxGrab(P, k, n) {
  const q = rxFind(P.b), x = q && q.m.rx, f = S.frames[n], a = x && x.st && S.frames[rxIdx((x.st.a || {}).f)], rid = x && x.rid; if (!f || !a) return { why: 'Không có frame đó' }; if (rxShownOf(P.def, n) !== rid) return { why: 'Ở frame đó người này không hiện, hoặc đang dùng góc khác' };
  const ids = lyrParts(rid).map(p => p.id), G = rxOnly(f.pp, ids), P0 = rxOnly(a.pp, ids), r = G[rid] = { ...(G[rid] || {}) }, r0 = P0[rid] || {}; for (const z of ['dx', 'dy']) if (r0[z]) r[z] = r0[z]; else delete r[z]; const g = k === 'fly' ? G : rxOnly(rxGround(a, { ...a.pp, ...P0 }, { ...a.pp, ...G }, rid), ids);
  return rxRun(P.def, X => { const o = X.get(P.b); X.set(P.b, { ...o, hand: { ...(o.hand || {}), [k]: g } }); });
}
const rxClear = P => rxRun(P.def, X => X.delete(P.b));
// bỏ ghép cặp: gỡ phản ứng rồi bỏ mốc, cùng 1 bước
const rxDropPair = P => rxRun(P.def, X => X.delete(P.b), () => nhDrop(P.marks.filter(q => q.src === 'own').map(q => q.m.id)));
// dời mốc chạm sang giây t (chỗ đó đang là một hình dài thì tách hình), KHÔNG đổi độ dài phim; phản ứng, tiếng, rung, bụi đi theo
function rxMoveTo(P, t) {
  const T = frameStartTimes(), n = S.frames.length, i = Math.max(0, S.frames.findIndex((f, k) => T[k + 1] > t + 1e-6)); if (t < 0 || t > T[n] - 0.05 || sxSceneOf(i) !== sxSceneOf(P.i)) return { why: 'Không dời mốc ra khỏi cảnh được' }; const M = P.marks.filter(q => q.m.k === 'hit' && q.src === 'own'); if (M.length < 2) return { why: 'Mốc của đoạn 3D đi theo động tác, không dời riêng được' }; if (M.some(q => q.m.lk !== undefined)) return { why: 'Mốc này đang khoá' };
  return rxRun(P.def, () => {}, async added => {
    added.push(...await rxCut([t], [])); const Q = frameStartTimes(), was = S.frames.findIndex(f => nhOf(f).some(m => m.b === P.b && m.k === 'hit')); let j = 0; for (let k = 0; k < S.frames.length; k++) if (Math.abs(Q[k] - t) < Math.abs(Q[j] - t)) j = k; if (j === was) j = clamp(was + (t < P.t ? -1 : 1), 0, S.frames.length - 1);
    const L = []; for (const f of S.frames) for (const m of nhOf(f)) if (m.b === P.b && m.k === 'hit') L.push({ ...m, i: j }); nhRaw(L);
  });
}

/* --- tắt tiếng thép: ngón tay giữ lưỡi kiếm thì không có tiếng kim loại, không tia lửa --- */
// người bị đánh không cầm vũ khí ở nhịp này
function rxNoBlade(P) { const f = S.frames[P.i], g = P.def; return !kbWeapons().some(p => { const h = kcHolder(f, p.id), u = h && !h.bk && ppPart(h.id); return u && kbWho(ppCharOf(u) || u.id) === g; }); }
function rxMutes() { const T = frameStartTimes(); return rxAll().filter(q => q.m.rx.bare).map(q => { const w = rxTimes(q, T); return { a: Math.min(w.t, w.T0) - 0.15, b: w.t + Math.max(0.2, q.m.rx.k === 'still' ? rxNum(q.m.rx.hold, 0, 0, 30) : 0), who: [q.att, q.m.c] }; }); }
// lọc va chạm thép (gọi từ kbHits)
function rxNoSteel(L) { if (!L.length) return L; const M = rxMutes(); return M.length ? L.filter(e => !M.some(m => e.t >= m.a && e.t <= m.b && (m.who.includes(kbWho(e.by)) || (e.to && m.who.includes(kbWho(e.to)))))) : L; }
// đoạn tiếng thép đã đặt từ trước trong lúc đó: bỏ hẳn khỏi 🎚
function rxMuteKb() { const M = rxMutes(), A = S.audio && S.audio.sfx; if (!M.length || !A || !A.some(c => c.kb)) return; const T = frameStartTimes(), n = A.filter(c => { if (!c.kb) return true; const t = clipStart(c, 'sfx', T); return !M.some(m => t >= m.a && t <= m.b && [c.kb.a, c.kb.b].some(id => { const i = clipFrame(c, 'sfx'), h = i >= 0 && ppPart(id) && kcHolder(S.frames[i], id), u = h && ppPart(h.id); return u && m.who.includes(kbWho(ppCharOf(u) || u.id)); })); }); if (n.length !== A.length) S.audio = { ...S.audio, sfx: n }; }

/* --- rung, bụi, lá: công thức theo giờ phim --- */
const RX_POS = new WeakMap();   // chỗ của người đó lúc va, nhớ theo tư thế của frame
function rxWhere(i, c, rid0) {
  const f = S.frames[i], rid = rid0 && ppPart(rid0) ? rid0 : rxShownOf(c, i); if (!f || !rid || !ppPart(rid)) return null; const o = f.pp || f, m = f.lip && f.lip.mv && f.lip.mv[rid], key = rid + (m ? m.x + ',' + m.y : ''), had = RX_POS.get(o); if (had && had.key === key) return had.v;
  const P = ppPoseFor0(f), M = ppMats(P); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of lyrParts(rid)) { const q = P && P[p.id]; if ((q && q.h) || !M[p.id]) continue; for (const s of rkPts(p)) { const w = mApply(M[p.id], s.x, s.y); x0 = Math.min(x0, w.x); x1 = Math.max(x1, w.x); y0 = Math.min(y0, w.y); y1 = Math.max(y1, w.y); } }
  const v = Number.isFinite(x0) ? { x: (x0 + x1) / 2, y: y1, top: y0, w: x1 - x0 } : null; RX_POS.set(o, { key, v }); return v;
}
// các lớp hình đang bật: [{k, e, t: giây phim, i: frame va}]
function rxFxList(T, ks) { const out = []; for (const q of rxAll()) { const w = rxTimes(q, T); for (const k of ks) { const e = q.m.rx.fx && q.m.rx.fx[k]; if (!e || !e.on) continue; const at = rxAnchor(e, q, w); let i = q.i; if (e.at === 'stop' && at !== w.t) { i = 0; while (i < S.frames.length - 1 && T[i + 1] <= at + 1e-6) i++; } out.push({ k, e, q, i, t: Math.max(0, at + (e.d || 0)), v: rxLv(q.m.rx) * rxNum(e.v, 1, 0, 3) }); } } return out; }
function rxShake(tau, T) { let s = 0; for (const o of rxFxList(T, ['shake'])) { const u = (tau - o.t) / RX_SHAKE; if (u >= 0 && u < 1) s += 16 * o.v * (1 - u) * (1 - u); } return s * Math.min(W, H) / 720; }
const rxWins = T => rxFxList(T, ['shake', 'dust', 'leaf']).filter(o => !(fvOff(o.k === 'shake' ? 'sh' : 'fx'))).map(o => ({ t0: o.t, t1: o.t + (RX_LIFE[o.k] || RX_SHAKE) }));
// hạt của 1 lớp ở τ giây sau: [{x, y, r, a, c, rot?, leaf?}]
function rxParts(o, tau, at) {
  const seed = sxHash(o.q.m.b + o.k), R = Math.min(W, H) * 0.012, out = [], life = RX_LIFE[o.k], n = Math.max(1, Math.round((o.k === 'dust' ? 16 : 14) * clamp(0.6 + 0.4 * o.v, 0.4, 2) / (SX.lite ? 2 : 1)));
  for (let k = 0; k < n; k++) {
    const [a, b, c, d] = [0, 1, 2, 3].map(j => sxRnd(seed, k * 4 + j));
    if (o.k === 'dust') { const L = life * (0.65 + 0.35 * b); if (tau > L) continue; const u = (1 - Math.exp(-3.2 * tau)) / 3.2, s = k % 2 ? 1 : -1; out.push({ x: at.x + s * (at.w * 0.2 + W * (0.12 + 0.2 * a) * o.v * u * 2), y: at.y - W * 0.09 * u * (0.2 + c), r: R * (0.9 + 1.6 * b) * (1 + 2.2 * tau / L), a: 0.6 * (1 - tau / L), c: d < 0.5 ? '#c9ab7c' : '#b8986a' }); continue; }
    const t = tau - a * 0.7; if (t < 0) continue; const top = at.top - H * (0.04 + 0.14 * b), sp = (at.y - top) / (1 + 0.8 * c), y = Math.min(at.y - R * 0.4, top + sp * t), fall = y < at.y - R * 0.4, fade = clamp((life - tau) / 0.6, 0, 1); if (fade <= 0) continue;
    out.push({ x: at.x + (d - 0.5) * Math.max(at.w, W * 0.12) * 1.8 + Math.sin(Math.min(t, (at.y - top) / sp) * (3 + 2 * a) + b * 6) * W * 0.018, y, r: R * (1 + 0.6 * c), a: fade * Math.min(1, t * 8), c: a < 0.5 ? '#5f9a3c' : '#86b84f', rot: fall ? t * (2 + 3 * b) + a * 6 : 0, leaf: 1 });
  } return out;
}
// vẽ trong camera, trên nhân vật (drawFrameFx0); chỉ khi phát / xem thử / xuất. Trả số hạt
function rxDraw(ctx, i, tIn) {
  if (!S.pp) return 0; const T = frameStartTimes(), tau = T[i] + (tIn || 0); let n = 0;
  for (const o of rxFxList(T, ['dust', 'leaf'])) {
    const t = tau - o.t; if (t < 0 || t > RX_LIFE[o.k] || sxSceneOf(o.i) !== sxSceneOf(i)) continue; const at = rxWhere(o.i, o.q.m.c, o.q.m.rx.rid); if (!at) continue; ctx.save();
    for (const p of rxParts(o, t, at)) { n++; ctx.globalAlpha = p.a; ctx.fillStyle = p.c; ctx.beginPath(); if (p.leaf) ctx.ellipse(p.x, p.y, p.r * 1.6, p.r * 0.55, p.rot, 0, Math.PI * 2); else ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); } ctx.restore();
  } return n;
}
