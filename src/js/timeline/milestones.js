/* ===== ⏱ Mốc đòn đánh: lấy đà · chạm · thu thế, khoá mốc và chia lại thời gian (docs/khoang-chuyen.md) =====
   File này CHỈ có dữ liệu + phép tính, dùng chung cho bảng Khoảng chuyển (transition-panel.js) và bảng ghép hai vai theo nhịp.
   Lưu ở frame của mốc: f.nh = [{id, c, k, b, a?, lk?}] (H_FKEYS, 3 chỗ lưu, ZIP; frameCopyOf không chép). Mảng + object MỚI mỗi lần đổi.
     c = nhân vật (kbWho: 'g' + nhóm góc, hoặc id mảnh gốc) · k = 'ant' bắt đầu lấy đà | 'hit' chạm | 'rec' đã thu thế xong
     b = id lượt: các mốc cùng b (cả 2 vai) là một lượt · a = nhãn: atk | counter | block | dodge | miss | hurt (giá trị lạ vẫn giữ)
     lk = giây phim lúc khoá (không có = không khoá). Chỉ để biết công cụ khác đã làm mốc lệch đi; giờ thật của mốc luôn là đầu frame của nó.
   Đoạn đánh 3D (🦶, 🥋, 🕊) có sẵn key.ph + key.ev nên mốc của nó được ĐỌC RA (src: 'r3'), chỉ ghi vào f.nh khi khoá / dời / đổi nhãn.
   Dời mốc = chỉ đổi f.dur của các frame giữa 2 mốc. Không đụng tư thế, xương, góc khớp, nên tiếng, tia lửa, f.kb gắn theo frame đi cùng.
   nhPlan chỉ tính: mốc khoá đứng yên tuyệt đối, không được thì trả đúng 2 mốc vướng nhau. nhApply = 1 bước hoàn tác, được hết hoặc không gì cả. */
/* exported nhDrift, nhLock, nhLen */
const NH_KINDS = { ant: 'Lấy đà', hit: 'Chạm', rec: 'Thu thế' }, NH_ORDER = ['ant', 'hit', 'rec'], NH_MIN = 20, NH_EPS = 1e-4;
const NH_ACTS = { atk: 'Tấn công', counter: 'Phản công', block: 'Đỡ', dodge: 'Né', miss: 'Hụt', hurt: 'Trúng đòn' };

/* --- đọc --- */
const nhOk = m => rjObj(m) && [m.id, m.c, m.b].every(v => typeof v === 'string' && v) && rjHas(NH_KINDS, m.k);
const nhOf = f => (Array.isArray(f.nh) ? f.nh.filter(nhOk) : []);
// mốc đọc ra từ keyframe 3D: người đánh có đủ 3 mốc, người kia có mốc chạm và lúc bắt đầu / hết phản ứng
function nhDerived() {
  const out = [], F = S.frames, ph = (i, g) => { const k = F[i] && F[i].r3 && F[i].r3[g]; return rjObj(k) && rjObj(k.ph) ? k.ph : null; };
  const AFT = ['contact', 'hold', 'recover', 'absorb', 'knock', 'settle'], BEF = ['load', 'coil', 'drive', 'strike', 'brace'];   // pha sau / trước lúc chạm: hai lượt cùng đòn nối liền nhau thì dừng ở đây
  // đoạn liền nhau của động tác a quanh lúc chạm i: [frame đầu, frame đầu tiên sau khi xong]
  const span = (i, g, a, def) => {
    const has = (j, stop) => { const p = ph(j, g); return !!p && p.a === a && (p.r === 'def') === def && !stop.includes(p.k); }; let s = i, e = i;
    while (has(s - 1, AFT)) s--; while (has(e + 1, BEF)) e++; return [s, ph(e + 1, g) ? e + 1 : e];
  };
  F.forEach((f, i) => {
    for (const g in f.r3 || {}) {
      const ev = rjObj(f.r3[g]) && f.r3[g].ev; if (!rjObj(ev) || typeof ev.id !== 'string') continue;
      const add = (gg, k, at, a) => out.push({ i: at, m: { id: `${ev.id}|g${gg}|${k}`, c: 'g' + gg, k, b: ev.id, a }, src: 'r3' }), me = ph(i, g), foe = typeof ev.g === 'string' && ev.g !== g ? ev.g : null, a = ev.kind === 'miss' ? 'miss' : 'atk';
      if (me) { const [s, e] = span(i, g, me.a, false); if (s < i) add(g, 'ant', s, a); add(g, 'hit', i, a); if (e > i) add(g, 'rec', e, a); } else add(g, 'hit', i, a);
      const p = foe && ph(i, foe); if (p && p.r === 'def') { const [s, e] = span(i, foe, p.a, true), r = { block: 'block', dodge: 'dodge', miss: 'miss' }[ev.kind] || 'hurt'; if (s < i) add(foe, 'ant', s, r); add(foe, 'hit', i, r); if (e > i) add(foe, 'rec', e, r); }
    }
  });
  return out;
}
// mọi mốc theo thứ tự phim: [{m, i, t, src: 'own' | 'r3'}]. c = chỉ 1 nhân vật
function nhList(c) {
  const T = frameStartTimes(), L = [], ids = new Set();
  S.frames.forEach((f, i) => { for (const m of nhOf(f)) if (!ids.has(m.id)) { ids.add(m.id); L.push({ m, i, src: 'own' }); } });
  for (const q of nhDerived()) if (!ids.has(q.m.id)) { ids.add(q.m.id); L.push(q); }
  return L.filter(q => !c || q.m.c === c).map(q => ({ ...q, t: T[q.i] })).sort((a, b) => a.i - b.i || NH_ORDER.indexOf(a.m.k) - NH_ORDER.indexOf(b.m.k));
}
const nhGet = id => nhList().find(q => q.m.id === id) || null;
// các lượt: [{b, i, t, who: {c: {ant?, hit?, rec?}}}], i / t = lúc chạm (không có thì mốc đầu)
function nhBeats(c) {
  const by = new Map(); for (const q of nhList(c)) { if (!by.has(q.m.b)) by.set(q.m.b, { b: q.m.b, who: {}, all: [] }); const B = by.get(q.m.b); (B.who[q.m.c] = B.who[q.m.c] || {})[q.m.k] = q; B.all.push(q); }
  return [...by.values()].map(B => { const h = B.all.find(q => q.m.k === 'hit') || B.all[0]; return { b: B.b, who: B.who, i: h.i, t: h.t }; }).sort((x, y) => x.t - y.t);
}
// khoá đang giữ frame i (mốc của bất kỳ vai nào nằm ở frame đó), trừ các id trong free
const nhLockAt = (i, L, free) => L.find(q => q.i === i && q.m.lk !== undefined && !(free && free.has(q.m.id))) || null;
// mốc khoá mà công cụ khác đã làm lệch: giây lệch, 0 = đúng chỗ
const nhDrift = q => (Number.isFinite(q.m.lk) && Math.abs(q.t - q.m.lk) > 1e-3 ? q.t - q.m.lk : 0);

/* --- ghi --- */
// ghi thẳng, KHÔNG tạo bước hoàn tác (gọi trong ppSnapStep của người gọi). L = [{id?, c, k, b, a?, lk?, i: frame}]; cùng id thì thay mốc cũ. Trả các id
function nhRaw(L) {
  const gone = new Set(L.map(q => q.id).filter(Boolean)), ids = [];
  for (const f of S.frames) if (Array.isArray(f.nh) && f.nh.some(m => m && gone.has(m.id))) { const n = nhOf(f).filter(m => !gone.has(m.id)); f.nh = n.length ? n : undefined; }
  for (const { i, ...q } of L) { const m = { ...q, id: q.id || newId() }; if (!nhOk(m) || !S.frames[i]) continue; for (const k of Object.keys(m)) if (m[k] == null) delete m[k]; S.frames[i].nh = [...nhOf(S.frames[i]), m]; ids.push(m.id); }
  return ids;
}
const nhSet = async L => { let ids = []; await ppSnapStep(() => { ids = nhRaw(L); }); return ids; };
const nhDrop = ids => { const s = new Set(ids); for (const f of S.frames) if (Array.isArray(f.nh) && f.nh.some(m => m && s.has(m.id))) { const n = nhOf(f).filter(m => !s.has(m.id)); f.nh = n.length ? n : undefined; } };
// bỏ mốc đã ghi. Mốc của đoạn 3D thì trở về mốc tự nhận
const nhRemove = ids => { const q = rxAll().find(o => ids.includes(o.m.id)); return q ? rxRun(q.m.c, X => X.delete(q.m.b), () => nhDrop(ids)) : ppSnapStep(() => nhDrop(ids)); };   // mốc có phản ứng tự chọn: gỡ cả phản ứng
const nhLockSet = (q, on) => ({ ...q.m, i: q.i, lk: on ? Math.round(q.t * 1e6) / 1e6 : undefined });
async function nhLock(id, on) { const q = nhGet(id); if (!q) return false; await nhSet([nhLockSet(q, on)]); return true; }

/* --- chia lại thời gian (chỉ tính) --- */
// chia total ms cho các frame idx theo tỉ lệ độ dài cũ, không frame nào ngắn hơn mức tối thiểu
const nhMin = i => Math.min(S.frames[i].dur, NH_MIN);
function nhFill(idx, total) {
  const out = new Map(), left = new Set(idx); let rest = total;
  for (;;) { const sum = [...left].reduce((a, i) => a + S.frames[i].dur, 0), k = rest / sum, low = [...left].filter(i => S.frames[i].dur * k < nhMin(i)); if (!low.length) { for (const i of left) out.set(i, S.frames[i].dur * k); break; } for (const i of low) { out.set(i, nhMin(i)); rest -= nhMin(i); left.delete(i); } if (!left.size) break; }
  let got = 0, big = idx[0]; for (const i of idx) { const v = Math.round(out.get(i) * 1000) / 1000; out.set(i, v); got += v; if (v > out.get(big)) big = i; } out.set(big, out.get(big) + total - got); return out;   // phần lẻ dồn vào frame dài nhất nên mốc khoá không lệch
}
// các frame gánh phần dài ra / ngắn đi giữa 2 mốc khác lượt: khoảng nghỉ gần mốc vừa dời trước, để đòn khác giữ nhịp
function nhTake(p, q, delta, L) {
  const idx = []; for (let i = p.i; i < q.i; i++) idx.push(i); if (p.m && q.m && p.m.b === q.m.b) return idx; if (q.mv || !p.mv) idx.reverse();
  const busy = new Set(), span = {}; for (const w of L) { const s = span[w.m.b + '/' + w.m.c] = span[w.m.b + '/' + w.m.c] || [w.i, w.i]; s[0] = Math.min(s[0], w.i); s[1] = Math.max(s[1], w.i); } for (const s of Object.values(span)) for (let i = s[0]; i < s[1]; i++) busy.add(i);
  for (const pool of [idx.filter(i => !busy.has(i)), idx]) { let sum = 0; const got = []; for (const i of pool) { got.push(i); sum += S.frames[i].dur; if (sum >= Math.abs(delta) * 3) return got; } }   // mỗi frame nhanh / chậm đi nhiều nhất 1/3
  return idx;
}
const nhSig = () => S.frames.map(f => f.id + ':' + f.dur).join();
/* moves = [{id, t: giây phim mới}], dời cùng lúc. o.free = id mốc coi như không khoá.
   → {ok: true, durs: [[frame, ms]], shifted: [{q, t}] mốc KHÁC cũng đổi giờ, film: giây phim dài thêm, sig}
   → {ok: false, clash: [mốc A, mốc B] (null = đầu phim), why} */
function nhPlan(moves, o = {}) {
  const T = frameStartTimes(), L = nhList(), free = new Set(o.free || []), no = (a, b, why) => ({ ok: false, clash: [a, b], why }), A = new Map([[0, { i: 0, t: 0, m: null }]]), mv = new Map();
  for (const w of moves) { const q = L.find(x => x.m.id === w.id); if (!q || !Number.isFinite(w.t)) return no(null, null, 'Không tìm thấy mốc cần dời'); mv.set(w.id, { ...q, to: w.t }); }
  for (const q of L) if (q.i > 0 && q.m.lk !== undefined && !free.has(q.m.id)) A.set(q.i, { i: q.i, t: q.t, m: q.m, q });
  for (const q of mv.values()) {
    const w = A.get(q.i); if (w && Math.abs(w.t - q.to) > NH_EPS) return !w.m ? no(null, q, 'Mốc nằm ở frame đầu phim nên không dời được') : w.m.id === q.m.id ? no(q, q, 'Mốc này đang khoá') : no(w.q, q, w.mv ? 'Hai mốc nằm cùng một frame nên không dời khác nhau được' : 'Hai mốc nằm cùng một frame và một mốc đang khoá');
    if (!w) A.set(q.i, { i: q.i, t: q.to, m: q.m, q, mv: 1 });
  }
  // mốc kế bên của cùng vai, cùng lượt: đứng yên nếu còn chỗ, hết chỗ thì được đẩy theo
  for (const q of mv.values()) for (const d of [-1, 1]) { const n = L.filter(x => x.m.b === q.m.b && x.m.c === q.m.c && !mv.has(x.m.id) && (x.i - q.i) * d > 0).sort((a, b) => (a.i - b.i) * d)[0]; if (n && !A.has(n.i)) A.set(n.i, { i: n.i, t: n.t, m: n.m, q: n, soft: 1 }); }
  let P; const need = (p, q) => { let s = 0; for (let i = p.i; i < q.i; i++) s += nhMin(i); return s / 1000; };
  for (;;) {
    P = [...A.values()].sort((a, b) => a.i - b.i); const j = P.findIndex((q, n) => n && q.t - P[n - 1].t < need(P[n - 1], q) - NH_EPS); if (j < 0) break;
    const s = [P[j], P[j - 1]].find(x => x.soft); if (s) { A.delete(s.i); continue; }
    return no(P[j - 1].q || null, P[j].q, P[j - 1].m ? 'Không đủ thời gian giữa hai mốc này' : 'Không đủ thời gian từ đầu phim tới mốc này');
  }
  const durs = new Map();
  for (let n = 1; n < P.length; n++) { const p = P[n - 1], q = P[n], was = (T[q.i] - T[p.i]) * 1000, now = (q.t - p.t) * 1000, delta = now - was; if (Math.abs(delta) < NH_EPS * 1000) continue; let idx = nhTake(p, q, delta, L), sum = idx.reduce((a, i) => a + S.frames[i].dur, 0); if (sum + delta < idx.reduce((a, i) => a + nhMin(i), 0)) { idx = []; for (let i = p.i; i < q.i; i++) idx.push(i); sum = was; } for (const [i, v] of nhFill(idx, sum + delta)) durs.set(i, v); }
  const N = [0]; S.frames.forEach((f, i) => N.push(N[i] + (durs.has(i) ? durs.get(i) : f.dur) / 1000));
  return { ok: true, durs: [...durs], shifted: L.filter(q => !mv.has(q.m.id) && Math.abs(N[q.i] - q.t) > 1e-3).map(q => ({ q, t: N[q.i] })), film: N[N.length - 1] - T[T.length - 1], sig: nhSig() };
}
/* đổi độ dài 1 chặng của 1 vai trong 1 lượt: k = 'ant' (lấy đà → chạm) | 'rec' (chạm → thu thế), sec = giây muốn có.
   Chạm khoá: lấy đà bắt đầu sớm / muộn hơn. Chạm không khoá: phần sau của lượt dời theo. Cả 2 đầu khoá: báo đúng 2 mốc */
function nhLen(b, c, k, sec, o = {}) {
  const L = nhList(), M = Object.fromEntries(L.filter(q => q.m.b === b && q.m.c === c).map(q => [q.m.k, q])), free = new Set(o.free || []), lock = q => q && (nhLockAt(q.i, L, free) || (q.i === 0 ? { m: null } : null)), p = k === 'ant' ? M.ant : M.hit, q = k === 'ant' ? M.hit : M.rec;
  if (!p || !q || !(sec > 0)) return { ok: false, clash: [p || null, q || null], why: 'Lượt này chưa có đủ hai mốc của chặng' };
  const d = sec - (q.t - p.t), lp = lock(p), lq = lock(q); if (Math.abs(d) < NH_EPS) return nhPlan([], o); if (lp && lq) return { ok: false, clash: [lp.m ? lp : null, lq], why: 'Hai mốc này đều đang khoá nên độ dài giữa chúng không đổi được' };
  const by = (x, s) => ({ id: x.m.id, t: x.t + s }), mv = [];
  if (k === 'ant' && lq) mv.push(by(p, -d));   // chạm khoá: dời lúc bắt đầu lấy đà
  else if (k === 'ant') { mv.push(by(q, d)); if (M.rec && !lock(M.rec)) mv.push(by(M.rec, d)); } else if (!lq) mv.push(by(q, d)); else { mv.push(by(p, -d)); if (M.ant && !lock(M.ant)) mv.push(by(M.ant, -d)); }
  return nhPlan(mv, o);
}

/* --- áp: 1 bước hoàn tác --- */
// o.unlock = id các mốc mở khoá trong cùng bước. Trả false nếu frame đã đổi từ lúc tính
async function nhApply(plan, o = {}) {
  if (!plan || !plan.ok || plan.sig !== nhSig()) return false; const un = (o.unlock || []).map(nhGet).filter(Boolean); if (!plan.durs.length && !un.length) return true;
  await ppSnapStep(() => {
    rxPull(); const T0 = frameStartTimes(), D0 = S.frames.map(f => f.dur), at = new Map(S.frames.map((f, i) => [f.id, i])); if (un.length) nhRaw(un.map(q => nhLockSet(q, false)));
    for (const [i, v] of plan.durs) S.frames[i].dur = v; const T1 = frameStartTimes(), n = S.frames.length;
    // giờ phim cũ → mới, và số ms trễ trong frame i sau khi chia lại
    const map = t => { if (t < 0) return t; if (t >= T0[n]) return T1[n] + t - T0[n]; let i = 0; while (i < n - 1 && T0[i + 1] <= t) i++; return T1[i] + (t - T0[i]) * S.frames[i].dur / D0[i]; }, ms = (i, v) => (!v || (v < D0[i] && v > 0 && S.frames[i].dur === D0[i]) ? v : (map(T0[i] + v / 1000) - T1[i]) * 1000), rnd = v => Math.round(v * 1000) / 1000;
    if (S.audio && S.audio.sfx) S.audio.sfx = S.audio.sfx.map(c => (c.dt && at.has(c.frameId) ? { ...c, dt: Math.round(ms(at.get(c.frameId), c.dt * 1000) * 1000) / 1e6 } : c));
    S.frames.forEach((f, i) => { if (f.cam && f.cam.d) { const d = rnd(ms(i, f.cam.d * 1000)) / 1000; if (Math.abs(d - f.cam.d) > 1e-4) f.cam = { ...f.cam, d }; } if (Array.isArray(f.fv) && f.fv.some(e => e && e.ms)) f.fv = f.fv.map(e => (e && e.ms ? { ...e, ms: rnd(ms(i, e.ms)) } : e)); });
    for (const p of S.pp ? S.pp.parts : []) { if (Array.isArray(p.zc) && p.zc.some(z => z && z.ms && at.has(z.at))) p.zc = p.zc.map(z => (z && z.ms && at.has(z.at) ? { ...z, ms: rnd(ms(at.get(z.at), z.ms)) } : z)); if (p.brk && p.brk.ms && at.has(p.brk.at)) p.brk = { ...p.brk, ms: rnd(ms(at.get(p.brk.at), p.brk.ms)) }; }
    rxPush();   // 🥢 tiếng của phản ứng tự chọn giữ đúng độ trễ (hit-choice.js)
  });
  return true;
}
