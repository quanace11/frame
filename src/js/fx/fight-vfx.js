/* ===== 🐉 Hiệu ứng nội lực (R10, docs/hieu-ung-noi-luc.md): dữ liệu, chỗ neo, thời gian =====
   Hiệu ứng nằm ở frame BẮT ĐẦU của nó: f.fv = [{id, k, g, j, to, p, o, ms, d, hold, col, a, sz, seed, sh, dir}] (H_FKEYS, 3 chỗ lưu, ZIP;
   frameCopyOf không chép, nên nhân bản frame không nhân đôi vụ nổ). Mảng + object MỚI mỗi lần đổi.
     k = loại (FV_KINDS) · g / to = người làm / người kia (nhóm góc vw.g hoặc id mảnh gốc) · j = khớp neo (tên khớp R2) · p = điểm thế giới
     {X, Z, H} · o = {x, h} dời điểm neo (đơn vị chiều cao người) · ms = trễ trong frame · d = giây · a = cường độ · sz = cỡ · sh = rung (px ở
     khung cao 720) · dir = chiều quấn của rồng.
   KHÔNG lưu hạt nào: mọi thứ là công thức đóng theo (seed, giây kể từ lúc bắt đầu) nên tua tới / tua lùi / xuất ra giống hệt nhau.
   Mọi chỗ đứng tính trong toạ độ thế giới của 🏟 sân khấu rồi chiếu qua 🎥 Camera 3D (c3View): máy xoay thì rồng, sóng, đá vẫn ở đúng chỗ.
   Vẽ: fvPlan(t) = danh sách món {dep, f(ctx)} xếp xa → gần; drawPuppet gọi fvUpTo ngay trước khi vẽ mỗi nhân vật (món xa hơn người đó)
   và 1 lần cuối (món gần hơn mọi người), nên thân rồng thật sự chui ra sau lưng rồi vòng ra trước.
   Công tắc riêng của dự án S.fvm = {fx, sh, zm, sd}: 1 = tắt hiệu ứng / rung / zoom 2D / tiếng động → xuất bản sạch và bản đủ từ CÙNG timeline.
   Hình rồng ở fight-vfx-paint.js · máy quay ở fight-cam.js · bảng ở fight-vfx-ui.js · API ở fight-vfx-api.js. */
const FV_KINDS = {
  aura: { name: '🌀 Khí quanh cổ tay', d: 1.5, tail: 0.35, snd: 'fvcharge', vol: 0.5, need: ['g'] },
  dragon: { name: '🐉 Rồng quấn thân', d: 1.15, hold: 0.35, tail: 0.5, snd: 'fvroar', vol: 0.5, need: ['g', 'to'] },
  blast: { name: '💥 Nổ nội lực', d: 2.4, tail: 0, sh: 20, snd: 'fvblast', vol: 0.45, need: ['p'] },
  beam: { name: '☄ Tia chỉ lực', d: 0.2, tail: 0.28, sh: 5, snd: 'fvbeam', vol: 0.8, need: ['g', 'to'] },
  spark: { name: '✨ Tia va chạm', d: 0.35, tail: 0, sh: 8, snd: 'slap', vol: 0.8, need: ['g'] },
  dust: { name: '💨 Bụi chân', d: 0.12, tail: 0.85, sh: 0, snd: 'kxland', vol: 0.6, need: ['g'] }
};
const FV_COL = '#ffc52e', FV_MUTE = { fx: 'Hiệu ứng', sh: 'Rung', zm: 'Zoom máy 2D', sd: 'Tiếng động' };
const FV_NUM = { ms: [0, 60000], d: [0.03, 20], hold: [0, 5], a: [0, 2], sz: [0.3, 3], seed: [0, 999999], sh: [0, 60] };
let FV_DRAFT = null;   // danh sách [{i, e}] đang xem thử (bảng / API): vẽ thay cho dữ liệu thật, không đụng dự án
const fvOff = k => !!(S.fvm && S.fvm[k]);
// đọc an toàn: file hỏng thì bỏ hiệu ứng đó, số ngoài khoảng thì kẹp
function fvNorm(e) {
  if (!rjObj(e) || !rjHas(FV_KINDS, e.k)) return null; const K = FV_KINDS[e.k], o = { id: String(e.id || newId()), k: e.k };
  for (const k in FV_NUM) if (Number.isFinite(e[k])) o[k] = clamp(e[k], ...FV_NUM[k]);
  o.ms = o.ms || 0; o.d = o.d || K.d; if (K.hold !== undefined && o.hold === undefined) o.hold = K.hold; if (o.a === undefined) o.a = 1; if (!o.sz) o.sz = 1; o.seed = Math.round(o.seed || 1); if (o.sh === undefined) o.sh = K.sh || 0;
  o.col = typeof e.col === 'string' && /^#[0-9a-f]{6}$/i.test(e.col) ? e.col : FV_COL; for (const k of ['g', 'to', 'j']) if (typeof e[k] === 'string' && e[k]) o[k] = e[k]; if (e.dir === -1 || e.dir === 1) o.dir = e.dir;
  if (rjObj(e.p) && ['X', 'Z', 'H'].every(k => Number.isFinite(e.p[k]))) o.p = { X: e.p.X, Z: e.p.Z, H: e.p.H }; if (rjObj(e.o) && ['x', 'h'].every(k => Number.isFinite(e.o[k]))) o.o = { x: clamp(e.o.x, -5, 5), h: clamp(e.o.h, -5, 5) };
  return o;
}
const fvOf = f => (f && Array.isArray(f.fv) ? f.fv.map(fvNorm).filter(Boolean) : []);
const fvAll = () => FV_DRAFT || S.frames.flatMap((f, i) => (f.fv ? fvOf(f).map(e => ({ i, e })) : []));
const fvLife = e => e.d + (e.hold || 0) + FV_KINDS[e.k].tail;
const fvKey = () => { const L = fvAll(); return L.length || S.fvm ? 'fv' + sxHash(JSON.stringify([L, S.fvm || 0])) + (SX.lite ? 'l' : '') + (SX.nf ? 'n' : '') : ''; };
// các hiệu ứng đang chạy ở giây phim t (cùng cảnh): [{i, e, t0, tau}]
function fvLive(t, T = frameStartTimes()) {
  const L = fvAll(); if (!L.length) return []; const [a, b] = c3Scene(zcIdx(t).i);
  return L.map(({ i, e }) => { const t0 = T[i] + e.ms / 1000; return { i, e, t0, tau: t - t0 }; }).filter(q => q.tau >= -1e-6 && q.tau <= fvLife(q.e) && q.i >= a && q.i <= b);
}

/* --- ai đứng ở đâu --- */
// người dùng được: nhân vật nhiều góc (id = vw.g) hoặc layer ghép 1 góc (id mảnh gốc)
const fvPeople = () => (S.pp ? [...vwAll().map(g => ({ id: g[0].vw.g, name: vwCharName(g), group: g })), ...lyrRoots().filter(r => !r.vw && !r.ob && !r.bp && !r.em && !r.pinr && !r.prop && !r.lh).map(r => ({ id: r.id, name: r.lname || r.name || 'Nhân vật', root: r }))] : []);
const fvPerson = id => fvPeople().find(q => q.id === id) || null;
const fvRoot = (f, P) => (P ? (P.group ? vwShown(f, P.group) : f.lip && f.lip.off && f.lip.off[P.id] ? null : P.root) : null);
const fvStage = f => { const st = stgOf(f); return st && stgOk(st) ? st : { hy: H * 0.45, ry: H * 0.85, on: {}, flat: 1 }; };
const fvCam = st => (c3Ok(st.c) ? st.c : c3Base(0, 0)), fvSee = (st, X, Z, h) => c3View(st, fvCam(st), X, Z, h);
// điểm trên khung (x, y) ở độ xa dep → thế giới
function fvUn(st, x, y, dep) {
  const c = fvCam(st), s = stgD() / dep, k = Math.cos(c.a * DEG), n = Math.sin(c.a * DEG), u = (x - W / 2) / s - c.o, w = dep - c.d, q = c3View(st, c, c.x, c.z, 0);
  return { X: c.x + u * k - w * n, Z: c.z + u * n + w * k, H: (st.ry - st.hy) * c.h - (y - q.hy) / s };
}
// {X, Z, H (chân cách đất), tall, fx, fz (hướng mặt), dep, rid} của người id ở frame i; null = không thấy. Nhớ theo frame
const FV_WHO = new WeakMap();
function fvMemo(f) { const tag = f.ver + '|' + (f.lip && f.lip.stg ? JSON.stringify(f.lip.stg) : ''); let m = FV_WHO.get(f); if (!m || m.tag !== tag || m.pp !== f.pp || m.r3 !== f.r3 || m.sel !== ppSel) FV_WHO.set(f, m = { tag, pp: f.pp, r3: f.r3, sel: ppSel, who: new Map(), joint: new Map() }); return m; }
function fvWho(id, i) {
  const f = S.frames[i], P = f && fvPerson(id), r = fvRoot(f, P); if (!r) return null; const m = fvMemo(f).who; if (m.has(id)) return m.get(id);
  const st = fvStage(f), k = P.group && r3At(id, i); let o = null;
  if (k) { const g = stgInv(st, k.x, k.y); o = { X: g.X, Z: g.Z, H: k.h * k.s, tall: k.s, fx: Math.sin(k.yaw * DEG), fz: -Math.cos(k.yaw * DEG) }; }
  else {
    const pose = ppPoseFor0(f), M = ppMats(pose), b = zcBox(r.id, M, pose), g = STG_ON.get(M), ft = g && g.get(r.id);
    if (b) { const dep = ft ? stgD() / ft.s : stgD(), w = fvUn(st, ft ? ft.x : (b[0] + b[2]) / 2, ft ? ft.y : b[3], dep); o = { X: w.X, Z: w.Z, H: w.H, tall: (b[3] - b[1]) * dep / stgD(), fx: f.pp && f.pp[r.id] && f.pp[r.id].fl ? -1 : 1, fz: 0 }; }
  }
  if (o) { o.rid = r.id; o.dep = fvSee(st, o.X, o.Z, 0).dep; } m.set(id, o); return o;
}
// khớp (tên R2) của người đó: chỗ trên khung theo ma trận M. Nhân vật ghép 1 góc: theo vai trò mảnh
const FV_ROLE = { wrist: 'fore', hand: 'fore', elbow: 'arm', ankle: 'shin', foot: 'shin', knee: 'leg' };
function fvJointXY(f, P, r, j, M) {
  if (P.group) { const { map } = r3Map(r, vwKindOn(f, r) !== r.vw.k), at = q => (rjHas(map.joints, q) ? rjAt(map.joints[q], M) : null), s = j.slice(-1), q = at(j) || (/^hand/.test(j) ? at('wrist' + s) : /^foot/.test(j) ? at('ankle' + s) : /^(chest|spine)$/.test(j) ? at('spine') || at('pelvis') : null); if (q) return q; }
  const m = /^(wrist|hand|elbow|ankle|foot|knee)([LR])$/.exec(j), want = m ? FV_ROLE[m[1]] + m[2] : j === 'head' ? 'head' : 'torso', p = S.pp.parts.find(q => q.role === want && (ppCharOf(q) || q.id) === r.id); if (!p || !M[p.id]) return null;
  if (!m && p.c) return mApply(M[p.id], p.ox + p.c.width / 2, p.oy + p.c.height * (j === 'head' ? 0.5 : 0.3)); const t = p.tip || ppTipOf(p); return mApply(M[p.id], t.x, t.y);
}
// khớp trong thế giới. M = ma trận đang vẽ (đúng tới từng điểm ảnh); thiếu = dáng của frame i
function fvJoint(id, j, i, M) {
  const f = S.frames[i], P = f && fvPerson(id), r = fvRoot(f, P), w = r && fvWho(id, i); if (!w) return null; const st = fvStage(f);
  const make = N => { const q = fvJointXY(f, P, r, j, N); return q && Number.isFinite(q.x) ? { ...fvUn(st, q.x, q.y, w.dep), x: q.x, y: q.y, dep: w.dep, s: stgD() / w.dep } : null; };
  if (M) return make(M); const m = fvMemo(f).joint, k = id + '|' + j; if (!m.has(k)) m.set(k, make(ppMats(ppPoseFor0(f)))); return m.get(k);
}
const fvChest = (id, i) => { const w = fvWho(id, i); return w && { X: w.X, Z: w.Z, H: w.H + w.tall * 0.66, tall: w.tall }; };
// chỗ gặp nhau của 2 người (giữa 2 ngực, nhích lên 0,2 người), ở frame i
function fvMeet(a, b, i) { const A = fvChest(a, i), B = fvChest(b, i); return A && B ? { X: (A.X + B.X) / 2, Z: (A.Z + B.Z) / 2, H: (A.H + B.H) / 2 + (A.tall + B.tall) * 0.1 } : null; }
function fvShift(e, q, st, tall) { if (!e.o || !q) return q; const c = fvCam(st), k = Math.cos(c.a * DEG), n = Math.sin(c.a * DEG); return { ...q, X: q.X + e.o.x * tall * k, Z: q.Z + e.o.x * tall * n, H: q.H + e.o.h * tall }; }

/* --- danh sách món cần vẽ ở giây t, xa → gần --- */
function fvPlan(t, M) {
  if (fvOff('fx') || t == null || !S.pp) return null; const T = frameStartTimes(), L = fvLive(t, T); if (!L.length) return null;
  const at = zcIdx(t).i, f = S.frames[at], st = fvStage(f), out = [], near = stgD() * C3_NEAR;
  const cx = { t, T, at, f, st, M, put: (dep, fn) => { if (dep > near) out.push({ dep, f: fn, n: out.length }); }, see: (X, Z, h) => fvSee(st, X, Z, h), n: v => Math.max(1, Math.round(SX.lite ? v / 2 : v)) };
  for (const q of L) { try { FV_DRAW[q.e.k](cx, q); } catch (e) { softFail('fight-vfx:' + q.e.k, e); } }
  return out.sort((a, b) => b.dep - a.dep || a.n - b.n);
}
// vẽ (và lấy ra khỏi danh sách) mọi món xa hơn dep; dep thiếu = hết. Chừa dải phụ đề như 🍃 stage-fx
function fvUpTo(ctx, list, t, dep) {
  if (!list || !list.length || (dep !== undefined && list[0].dep <= dep)) return; const band = sxSubBand(t); ctx.save();
  if (band) { ctx.beginPath(); ctx.rect(-W, -H, 3 * W, 3 * H); ctx.moveTo(band.q[0].x, band.q[0].y); for (const v of band.q.slice(1)) ctx.lineTo(v.x, v.y); ctx.closePath(); ctx.clip('evenodd'); }
  while (list.length && (dep === undefined || list[0].dep > dep)) { const q = list.shift(); ctx.save(); q.f(ctx); ctx.restore(); } ctx.restore();
}
const fvDep = (M, rid) => { const g = STG_ON.get(M), q = g && g.get(rid); return q ? stgD() / q.s : stgD(); };

/* --- rung: tắt dần theo bình phương, tính từ giờ phim nên tua lại y hệt --- */
const fvHitAt = e => (e.k === 'beam' ? e.d : 0), FV_SHK = 0.5;
function fvShake(tau, T) {
  let s = 0; for (const { i, e } of fvAll()) { if (!(e.sh > 0)) continue; const q = (tau - T[i] - e.ms / 1000 - fvHitAt(e)) / FV_SHK; if (q >= 0 && q < 1) s += e.sh * (1 - q) * (1 - q); } return s * Math.min(W, H) / 720;
}
const fvWins = T => (fvOff('fx') ? [] : fvAll().map(({ i, e }) => ({ t0: T[i] + e.ms / 1000, t1: T[i] + e.ms / 1000 + fvLife(e) })));

/* --- tiếng: tự tổng hợp, gắn thành đoạn thật trên 🎚 (x.fv = id hiệu ứng) nên dời / sửa / tắt được từng cái --- */
Object.assign(SFX, { fvcharge: { label: 'Vận khí', dur: 1.5, kx: 1 }, fvroar: { label: 'Rồng gầm', dur: 1.5, kx: 1 }, fvbeam: { label: 'Tia chỉ lực', dur: 0.4, kx: 1 }, fvblast: { label: 'Nổ nội lực', dur: 2.2, kx: 1 } });
Object.assign(GS_SYN, {
  fvcharge: ({ oc, out, d }) => {   // 3 dây trầm lên dần, rung càng lúc càng nhanh
    for (const [a, b, v] of [[58, 116, 0.34], [87, 232, 0.16], [174, 466, 0.07]]) {
      const o = oc.createOscillator(), w = oc.createOscillator(), wg = oc.createGain(), g = oc.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(a, 0); o.frequency.exponentialRampToValueAtTime(b, d); w.frequency.setValueAtTime(5, 0); w.frequency.linearRampToValueAtTime(13, d); wg.gain.value = v * 0.35;
      g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(v, d * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, d); w.connect(wg).connect(g.gain); o.connect(g).connect(out); o.start(); w.start(); o.stop(d); w.stop(d);
    }
  },
  fvroar: ({ oc, out, d, noise }) => {   // cổ họng: răng cưa trầm rung nhanh + hơi, bẻ méo rồi lọc như khoang miệng mở ra khép lại
    const sh = oc.createWaveShaper(), n = 257, c = new Float32Array(n), bp = oc.createBiquadFilter(), g = oc.createGain(); for (let k = 0; k < n; k++) c[k] = Math.tanh(3.2 * (k / (n - 1) * 2 - 1)); sh.curve = c;
    bp.type = 'bandpass'; bp.Q.value = 1.1; bp.frequency.setValueAtTime(260, 0); bp.frequency.exponentialRampToValueAtTime(900, d * 0.35); bp.frequency.exponentialRampToValueAtTime(240, d);
    for (const m of [1, 1.51, 2.02]) {
      const o = oc.createOscillator(), v = oc.createOscillator(), vg = oc.createGain(), og = oc.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(62 * m, 0); o.frequency.exponentialRampToValueAtTime(118 * m, d * 0.3); o.frequency.exponentialRampToValueAtTime(48 * m, d);
      v.frequency.value = 23 + 4 * m; vg.gain.value = 16 * m; og.gain.value = 0.4 / m; v.connect(vg).connect(o.frequency); o.connect(og).connect(sh); o.start(); v.start(); o.stop(d); v.stop(d);
    }
    const h = noise(d), hg = oc.createGain(); hg.gain.value = 0.35; h.connect(hg).connect(sh); h.start();
    g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(0.75, d * 0.22); g.gain.setValueAtTime(0.7, d * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, d); sh.connect(bp).connect(g).connect(out);
  },
  fvbeam: ({ oc, out, hiss }) => {
    const o = oc.createOscillator(), g = oc.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(2900, 0); o.frequency.exponentialRampToValueAtTime(420, 0.2);
    g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(0.26, 0.012); g.gain.exponentialRampToValueAtTime(0.0001, 0.24); o.connect(g).connect(out); o.start(); o.stop(0.3); hiss(0, 0.3, 'highpass', 4200, 0.3, 0.005);
  },
  fvblast: ({ thump, hiss }) => {   // tiếng nổ trầm, đuôi ầm ì, đá rơi lộp độp
    thump(0, 150, 26, 1, 0.75); thump(0.03, 72, 22, 0.9, 1.3); hiss(0, 0.5, 'lowpass', 2400, 0.9, 0.004); hiss(0.05, 1.9, 'lowpass', 420, 0.55, 0.05); for (let k = 0; k < 9; k++) thump(0.5 + 0.13 * k + 0.05 * sxRnd(7, k), 240 + 160 * sxRnd(8, k), 90, 0.16, 0.06);
  }
});
const fvClip = (i, e) => ({ id: newId(), frameId: S.frames[i].id, dt: e.ms / 1000, kind: FV_KINDS[e.k].snd, vol: FV_KINDS[e.k].vol, fv: e.id });

/* --- ghi: 1 lần áp = 1 bước hoàn tác. list = [{i, e}] thêm / thay theo id; del = id cần gỡ; snd = gắn tiếng cho cái mới (cùng loại, cùng lúc thì 1 tiếng: 4 bàn chân cùng bụi mà 4 tiếng chồng khít thì vỡ tiếng) --- */
function fvThumbs() { const T = frameStartTimes(); for (const { i, e } of fvAll()) { const t1 = T[i] + e.ms / 1000 + fvLife(e); for (let j = i; j < S.frames.length && T[j] <= t1; j++) queueThumbFor(S.frames[j]); } }
function fvPut(list, del = [], snd) {   // gọi trong 1 ppSnapStep
  const gone = new Set([...del, ...list.map(q => q.e.id)]); fvThumbs();
  for (const f of S.frames) if (f.fv) { const L = f.fv.filter(e => e && !gone.has(e.id)); if (L.length !== f.fv.length) { if (L.length) f.fv = L; else delete f.fv; f.ver++; } }
  for (const { i, e } of list) { const f = S.frames[i], n = fvNorm(e); if (n) { f.fv = [...(f.fv || []), n]; f.ver++; } }
  const A = S.audio || (S.audio = {}), keep = (A.sfx || []).filter(x => !x.fv || !del.includes(x.fv)).map(x => { const q = x.fv && list.find(v => v.e.id === x.fv); return q ? { ...x, frameId: S.frames[q.i].id, dt: q.e.ms / 1000 } : x; });
  A.sfx = snd ? [...keep, ...list.filter((q, n) => FV_KINDS[q.e.k].snd && !keep.some(x => x.fv === q.e.id) && list.findIndex(v => v.e.k === q.e.k && v.i === q.i && v.e.ms === q.e.ms) === n).map(q => fvClip(q.i, q.e))] : keep; fvThumbs();
}
async function fvWrite(list, del, snd) { await ppSnapStep(async () => { fvPut(list, del, snd); }); fxSyncBar(); updateWaves(); requestRender(); }
const fvRedraw = () => { S.frames.forEach(f => { f.playKey = ''; }); fvThumbs(); requestRender(); };
async function fvMuteSet(m) { const o = {}; for (const k in FV_MUTE) if (m[k]) o[k] = 1; await ppSnapStep(async () => { S.fvm = Object.keys(o).length ? o : null; }); fvRedraw(); }

/* --- tự tìm chỗ đặt hiệu ứng trên trận có sẵn (keyframe 🧊 xương 3D): va chạm (key.c), chạm đất (h > 0 → 0), chân trượt, chỉ lực --- */
function fvScan(a = 0, b = S.frames.length - 1) {
  const out = [], T = frameStartTimes(), add = (i, e) => out.push({ i, e: fvNorm({ seed: sxHash(S.frames[i].id + e.k + (e.g || '')) % 99999, ...e }) });
  const foot = (i, id, s) => { const k = S.frames[i] && S.frames[i].r3 && S.frames[i].r3[id]; return (k && rjObj(k.g) && rjObj(k.g[s]) && k.g[s].m) || ''; }, L = fvPeople().filter(q => q.group);
  // 🦶 võ thuật có trọng lượng (nếu bản này có): hỏi thẳng danh sách va chạm, đúng điểm chạm trong thế giới; trượt / né thì không có tia va chạm
  const api = window.FrameStudioFight3D, R = api && api.getContacts ? api.getContacts({ fromFrameId: S.frames[a].id, toFrameId: S.frames[b].id }) : null, hits = R && R.ok ? R.contacts : [], seen = new Set();
  for (const c of hits) {
    const i = c.frameIndex, hit = c.kind === 'hit' || c.kind === 'block', p = c.world, j = /^(hand|foot|elbow|knee)[LR]$/.test(c.limb) ? c.limb : 'handR'; seen.add(i + c.actorGroupId);
    if (c.ranged) { const from = S.frames.findIndex(f => f.id === c.launchFrameId); if (from >= 0 && from < i) add(from, { k: 'beam', g: c.actorGroupId, to: c.targetGroupId, j, p, d: T[i] - T[from], sh: hit ? 5 : 0 }); }
    else if (hit) add(i, { k: 'spark', g: c.actorGroupId, to: c.targetGroupId, j, p, a: clamp(0.5 + 0.7 * c.strength, 0.5, 1.2), sh: Math.round(3 + 6 * c.strength) });
  }
  for (const P of L) for (let i = Math.max(1, a); i <= b; i++) {
    const f = S.frames[i], k = r3KeyOf(f, P.id), k0 = r3At(P.id, i - 1), k1 = k || r3At(P.id, i); if (!k1 || !k0 || f.scene) continue;
    if (k0.h > 0.02 && k1.h <= 0.005) add(i, { k: 'dust', g: P.id, a: clamp(k0.h * 6, 0.5, 1.4), sh: 4 });
    for (const s of ['L', 'R']) if (foot(i, P.id, s) === 'slide' && foot(i - 1, P.id, s) !== 'slide') { let j = i; while (j < b && foot(j + 1, P.id, s) === 'slide') j++; add(i, { k: 'dust', g: P.id, j: 'foot' + s, d: Math.max(0.1, T[j + 1] - T[i]), a: 0.8 }); }
    if (k && !seen.has(i + P.id) && rjObj(k.c) && typeof k.c.l === 'string') add(i, { k: 'spark', g: P.id, j: k.c.l, ...(typeof k.c.g === 'string' ? { to: k.c.g } : {}), sh: 7 });
  }
  return out.sort((x, y) => x.i - y.i);
}
