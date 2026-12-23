/* ===== 🥋 Biên đạo chiến đấu (Võ Lâm C2): chuỗi chiêu cho 2 nhân vật, đánh – đỡ – phản đòn =====
   A fight = a list of beats {by: 'a'|'b', atk, re}: the attacker plays a GESTURES move (đấm, đá, chém, đâm, phi cước) and the
   other one reacts (đỡ, né, trúng đòn, té ngửa). ppGesture(id, {raw, ch, f0, mir}) builds the poses of each side without inserting
   frames; the two runs are lined up so the attacker's strike key (FC_ATK[].k) lands on the same frame as the reaction key
   (FC_RE[].k). Each side faces the other (mir from the screen x of both). Everything (new frames via prodHold, poses, keys,
   shake/flash, sounds) is 1 undo step (ppSnapStep). Opened from 🥋 in the Cử chỉ row, Menu → Nhân vật, / Tìm. */
const FC_ATK = { punch: ['👊 Đấm', 1, 0], kick: ['🦵 Đá', 1, 0], slash: ['⚔ Chém', 1, 1], thrust: ['🤺 Đâm', 1, 1], flykick: ['🦶 Phi cước', 2, 0], palm: ['🖐 Chưởng', 1, 0] };
// reaction: [label, gesture, key index = contact, shake, sound (fist), sound (blade)]
const FC_RE = { block: ['🛡 Đỡ', 'block', 1, 6, 'slap'], dodge: ['💨 Né', 'dodge', 0, 0, 'whoosh'], hit: ['💥 Trúng đòn', 'startle', 0, 16, 'punch'], fall: ['😵 Té ngửa', 'fall', 0, 22, 'punch'] };
// H2 🎯 chỗ nhắm của lượt (bt.tg): vai trò mảnh đích của người kia, thử lần lượt (guard = tay / chân phía trước của người kia)
const FC_TG = { auto: ['🎯 Tự chọn'], head: ['🎯 Mặt', () => ['head', 'torso']], torso: ['🎯 Thân', () => ['torso']], legs: ['🎯 Chân', g => ['leg' + g, 'shin' + g, 'leg' + (g === 'L' ? 'R' : 'L'), 'torso']] };
const FC_LEAD = [0, 1, 2, 3];   // H2 né / đỡ sớm: người kia tới dáng né / đỡ trước lúc chạm bao nhiêu hình
const FC_SPEEDS = [['fast', 'Nhanh', 60], ['mid', 'Vừa', 80], ['slow', 'Chậm', 110]];
const FC_TPL = {
  counter: ['Đánh – đỡ – phản đòn', [{ by: 'a', atk: 'punch', re: 'block' }, { by: 'b', atk: 'kick', re: 'dodge' }, { by: 'a', atk: 'punch', re: 'hit' }]],
  sword: ['Đấu kiếm', [{ by: 'a', atk: 'slash', re: 'block' }, { by: 'b', atk: 'slash', re: 'block' }, { by: 'a', atk: 'thrust', re: 'dodge' }, { by: 'b', atk: 'slash', re: 'hit' }]],
  ko: ['Hạ gục', [{ by: 'a', atk: 'punch', re: 'block' }, { by: 'a', atk: 'kick', re: 'hit' }, { by: 'a', atk: 'flykick', re: 'fall' }]],
  evade: ['Né – phản đòn', [{ by: 'a', atk: 'punch', re: 'dodge' }, { by: 'b', atk: 'punch', re: 'dodge' }, { by: 'a', atk: 'kick', re: 'hit' }]],
  kickbox: ['Đối kháng tay chân', [{ by: 'a', atk: 'punch', re: 'block' }, { by: 'b', atk: 'kick', re: 'block' }, { by: 'a', atk: 'kick', re: 'dodge' }, { by: 'b', atk: 'punch', re: 'hit' }]],
  staff: ['Đối luyện binh khí', [{ by: 'a', atk: 'thrust', re: 'dodge' }, { by: 'b', atk: 'slash', re: 'block' }, { by: 'a', atk: 'slash', re: 'block' }, { by: 'b', atk: 'thrust', re: 'hit' }]],
  duel: ['Song đấu liên hoàn', [{ by: 'a', atk: 'punch', re: 'block' }, { by: 'b', atk: 'punch', re: 'block' }, { by: 'a', atk: 'flykick', re: 'dodge' }, { by: 'b', atk: 'kick', re: 'hit' }, { by: 'a', atk: 'slash', re: 'fall' }]]
};
let FC = null;
function fcLoad() { try { return JSON.parse(localStorage.getItem('fs-fight') || 'null'); } catch (e) { return null; } }
function fcState() {
  if (FC) return FC;
  const o = fcLoad() || {};
  FC = { beats: Array.isArray(o.beats) && o.beats.length ? o.beats.filter(b => FC_ATK[b.atk] && FC_RE[b.re]) : FC_TPL.counter[1].map(b => ({ ...b })), hitMs: clamp(+o.hitMs || 0,0,1000), lock: !!o.lock, reach: o.reach === 'miss' ? 'miss' : 'step', duo: !!o.duo, multi: !!o.multi, sp: o.sp || 'mid', fx: o.fx !== false, rh: frClean(o.rh), hr: o.hr !== false };
  return FC;
}
function fcStore() { try { localStorage.setItem('fs-fight', JSON.stringify({ beats: FC.beats, lock:FC.lock, reach:FC.reach, duo:FC.duo, multi:FC.multi, hitMs:FC.hitMs, sp: FC.sp, fx: FC.fx, rh: FC.rh, hr: FC.hr })); } catch (e) { softFail('fight-choreo:24', e); } }
const fcName = (rid, i) => { const p = ppPart(rid); return (p && p.lname) || 'Nhân vật ' + (i + 1); };
// screen x of a character's middle at frame f
function fcX(f, rid) { const b = ppBoxOf(f, rid); if (!b) return W / 2; return mApply(b.M, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2).x; }
// index of the k-th key frame of a gesture run (the strike / the reaction)
function fcKeyAt(g, k) { const ks = []; g.isKey.forEach((v, i) => { if (v) ks.push(i); }); return ks.length ? ks[Math.min(k, ks.length - 1)] : g.poses.length - 1; }
function fcPut(f, rid, P) { for (const p of lyrParts(rid)) if (P[p.id]) f.pp[p.id] = { ...P[p.id] }; }

// The built-in punch has two extensions. Count authored poses, excluding duplicated holds.
function fcStrikes(bt, ga, first, multi) {
  if (!multi || bt.atk !== 'punch') return [first];
  const keys = GESTURES.punch[1];
  if (!keys[3]?.n) return [first];
  const second = keys.slice(0, 3).reduce((n,k) => n + (k.n || 0) + (k.hold || 0), 0) + keys[3].n - 1;
  return second > first && second < ga.poses.length ? [first, second] : [first];
}

// Fit both puppets including attached props. Plan only from the newly inserted poses.
function fcBounds(f, parts) {
  const P = ppPoseFor0(f), M = ppMats(P);
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
  for (const p of parts) {
    if (!p.c || !M[p.id] || P[p.id]?.h) continue;
    const {x,y,c} = ppImg(p,P[p.id]);
    for (const u of [x,x+c.width]) for (const v of [y,y+c.height]) {
      const q = mApply(M[p.id],u,v);
      l=Math.min(l,q.x); r=Math.max(r,q.x); t=Math.min(t,q.y); b=Math.max(b,q.y);
    }
  }
  return isFinite(l) ? {l,r,t,b} : {l:0,r:W,t:0,b:H};
}
function fcCamera(frames, a, b, impacts, restore) {
  const parts = [...lyrParts(a), ...lyrParts(b)];
  const boxes = frames.map(f => fcBounds(f,parts));
  const plan = boxes.map((_,i) => {
    // A shared envelope keeps both ends of each camera move clear of the fighters.
    const near = boxes.slice(Math.max(0,i-2),i+3);
    const l=Math.min(...near.map(q=>q.l)), r=Math.max(...near.map(q=>q.r));
    const t=Math.min(...near.map(q=>q.t)), bottom=Math.max(...near.map(q=>q.b));
    const punch = impacts.has(i);
    const z = Math.min(punch ? 2.35 : 1.8, (punch ? 0.91 : 0.81)*Math.min(W/(r-l), H/(bottom-t)));
    // Legacy layer parallax applies an additional transform. Prefer a wide shot there.
    const wide = [a,b].some(id => ppPart(id)?.zd && !stgHas(frames[i],id));
    return camClamp({x:(l+r)/2,y:(t+bottom)/2,z:wide ? 1 : z});
  });
  frames.forEach((f,i) => {
    const prev = plan[i-1], now = plan[i];
    f.cam = i && !impacts.has(i)
      ? {...now,tr:'smooth',s:prev,d:f.dur/1000,e:'linear',k:'follow'}
      : {...now,tr:'cut',k:'follow'};
  });
  if (restore && frames.length) frames[frames.length-1].cam = {...restore,tr:'cut'};
}

/* ===== A1 · Khoá chân khi căn điểm chạm =====
   Trước đây "Căn điểm chạm" dời cả gốc người ra đòn về phía đối thủ trong từng frame, nên hai bàn chân trượt theo (đo ở
   1280×720: 94 / 299 / 606 px với khoảng cách 16 / 32 / 56% bề ngang). Giờ:
   - Với tới được: chỉ tay (cẳng tay + tay trên) với tới bằng IK, gốc và hai chân đứng yên (pha trụ).
   - Xa quá tầm tay: người ra đòn BƯỚC TỚI trước khi đánh (bước trượt: chân trước bước, chân sau theo; mỗi lần 1 chân,
     chân kia đứng yên bằng IK chân), đánh ở chỗ mới, rồi bước về chỗ cũ. Các frame bước là pha bước chủ động, có ghi lại.
   - Thiếu đùi / ống chân thì báo đúng vai trò thiếu và không sửa gì.
   Kết quả lần dựng cuối ở FC_OUT (chỉ trong bộ nhớ): steps = pha bước từng bàn chân, events = mốc đòn theo mẫu sự kiện
   của docs/2.5d-chia-viec.md (version 1) cho B và D: swing / hit / block / dodge, điểm neo tip, điểm chạm x, y. */
const FC_LEGS = ['legL', 'shinL', 'legR', 'shinR'];
let FC_OUT = { steps: [], events: [] };
const FC_POW = { block: 0.6, dodge: 0.3, hit: 0.8, fall: 1 };
function fcLegMissing(rid) { const g = lyrParts(rid); return FC_LEGS.filter(r => !g.some(p => p.role === r)); }
const fcWorld = (f, p, pt) => mApply(ppMats(ppPoseFor0(f))[p.id], pt.x, pt.y);
const fcRole = (rid, r) => lyrParts(rid).find(p => p.role === r);
function fcFeet(f, rid) { const o = {}; for (const sd of ['L', 'R']) { const p = fcRole(rid, 'shin' + sd); if (p) o[sd] = fcWorld(f, p, ppTipOf(p)); } return o; }
function fcLegLen(f, rid, sd) {
  const up = fcRole(rid, 'leg' + sd), lo = fcRole(rid, 'shin' + sd); if (!up || !lo) return 0;
  const a = fcWorld(f, up, { x: up.px, y: up.py }), b = fcWorld(f, lo, { x: lo.px, y: lo.py }), c = fcWorld(f, lo, ppTipOf(lo));
  return Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - b.x, c.y - b.y);
}
// dời cả người (gốc) sao cho trên màn hình đi đúng (ux, uy), kể cả khi có sân khấu / độ sâu
function fcShift(f, rid, ux, uy) {
  const r = ppPart(rid), q = ppQ(f, rid), at = () => fcWorld(f, r, { x: r.px, y: r.py });
  for (let k = 0, p0 = at(), want = { x: p0.x + ux, y: p0.y + uy }; k < 3; k++) {
    const p = at(), ex = want.x - p.x, ey = want.y - p.y; if (Math.abs(ex) < 0.05 && Math.abs(ey) < 0.05) break;
    q.dx = (q.dx || 0) + ex; q.dy = (q.dy || 0) + ey;
  }
}
// IK 2 xương có kiểm tra phía gập: giữ phía cũ, chân thẳng thì gối gập về phía mặt (face = ±1)
function fcIK(f, lo, T, face) {
  const up = ppPart(lo.parent), cr = () => { const a = fcWorld(f, up, { x: up.px, y: up.py }), b = fcWorld(f, lo, { x: lo.px, y: lo.py }), c = fcWorld(f, lo, ppTipOf(lo)); return { v: (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x), L: Math.hypot(c.x - a.x, c.y - a.y) }; };
  const c0 = cr(), want = Math.abs(c0.v) > 0.02 * c0.L * c0.L ? Math.sign(c0.v) : face, qu = ppQ(f, up.id), ql = ppQ(f, lo.id), save = [qu.r, ql.r];
  for (let k = 0; k < 4; k++) ppIKDrag(lo, T, f);
  const c1 = cr();
  if (Math.sign(c1.v) !== want && Math.abs(c1.v) > 0.02 * c1.L * c1.L) { qu.r = save[0]; ql.r = save[1]; for (let k = 0; k < 4; k++) ppIKDrag(lo, T, f, !k); }
}
/* Sân khấu (stage.js) co cả người quanh bàn chân thấp nhất A với tỉ lệ k theo độ xa: màn hình = A + k·(điểm − A). Nên chân
   được khoá TRƯỚC khi chiếu (không có phép co, IK không vòng lặp theo điểm co): bàn chân đặt ở T trên màn hình ⇔ trước khi
   chiếu ở A + (T − A) / k, A = bàn chân thấp nhất (bằng nhau thì theo thứ tự mảnh như stgFoot). Không có sân khấu: k = 1. */
function fcNoStg(f, fn) { const lip = f.lip; if (!(lip && lip.stg)) return fn(); f.lip = { ...lip }; delete f.lip.stg; try { return fn(); } finally { f.lip = lip; } }
function fcPre(f, rid, T, an0) {
  const st = stgHas(f, rid) && stgOk(stgOf(f)) ? stgOf(f) : null, ks = Object.keys(T).filter(sd => T[sd]);
  if (!st || !ks.length) return { T, map: P => P };
  const ord = sd => S.pp.parts.findIndex(p => p.role === 'shin' + sd && (ppCharOf(p) || p.id) === rid);
  const an = an0 && T[an0] ? an0 : ks.sort((u, v) => (T[v].y - T[u].y) || (ord(u) - ord(v)))[0], A = T[an], k = stgInv(st, A.x, A.y).s;
  const map = P => ({ x: A.x + (P.x - A.x) / k, y: A.y + (P.y - A.y) / k });
  // chân kia đứng cùng mặt sàn thì đặt cao hơn 0,02 px: stgFoot luôn chọn đúng bàn chân A làm tâm co (không lật qua lật lại vì sai số)
  return { T: Object.fromEntries(ks.map(sd => { const P = map(T[sd]); if (sd !== an && P.y > A.y - 0.02) P.y = A.y - 0.02; return [sd, P]; })), map };
}
// bước trượt: từ chỗ đứng của tpl tới chỗ đứng của frame `end` (bàn chân + gốc trên màn hình), mỗi lần 1 bàn chân
// (2 frame: nhấc giữa chừng + đặt xuống, chân kia đứng yên), dáng người giữ như tpl; fix = chỗ đặt riêng cho 1 bàn chân
function fcSteps(tpl, end, rid, face, dur, side, fix) {
  const r = ppPart(rid), piv = { x: r.px, y: r.py }, F0 = fcFeet(tpl, rid), F1 = { ...fcFeet(end, rid), ...(fix || {}) }, R0 = fcWorld(tpl, r, piv), R1 = fcWorld(end, r, piv);
  const Lg = fcNoStg(tpl, () => Math.min(fcLegLen(tpl, rid, 'L'), fcLegLen(tpl, rid, 'R'))), Ls = Math.min(fcLegLen(tpl, rid, 'L'), fcLegLen(tpl, rid, 'R'));
  if (!F0.L || !F0.R || !F1.L || !F1.R || Ls < 4) return { frames: [], steps: [] };
  const D = { L: { x: F1.L.x - F0.L.x, y: F1.L.y - F0.L.y }, R: { x: F1.R.x - F0.R.x, y: F1.R.y - F0.R.y } }, far = Math.max(Math.abs(D.L.x), Math.abs(D.R.x));
  if (far < 0.5) return { frames: [], steps: [] };
  const dir = Math.sign(D.L.x + D.R.x) || 1, n = Math.max(1, Math.ceil(far / (1.1 * Ls))), lift = 0.18 * Ls;
  const lead = F0.L.x * dir >= F0.R.x * dir ? 'L' : 'R', rear = lead === 'L' ? 'R' : 'L', F = { L: { ...F0.L }, R: { ...F0.R } };
  const frames = [], steps = []; let u = 0;
  const make = (t, Ts) => {
    const g = prodHold(tpl); g.pp = ppClone(tpl.pp || {}); g.dur = dur; ppLayerSetKey(g, rid, true);
    const pre = fcPre(g, rid, Ts), Rt = pre.map({ x: R0.x + (R1.x - R0.x) * t, y: R0.y + (R1.y - R0.y) * t });
    fcNoStg(g, () => {
      const q = ppQ(g, rid), now = fcWorld(g, r, piv); q.dx = (q.dx || 0) + Rt.x - now.x; q.dy = (q.dy || 0) + Rt.y - now.y;
      // hông hạ xuống vừa đủ để cả 2 chân với tới chỗ đặt (chân không bao giờ phải duỗi quá 97%)
      let drop = 0;
      for (const sd of ['L', 'R']) { const h = fcRole(rid, 'leg' + sd), H0 = fcWorld(g, h, { x: h.px, y: h.py }), T = pre.T[sd], dx = T.x - H0.x, R = 0.97 * Lg; drop = Math.max(drop, (T.y - H0.y) - Math.sqrt(Math.max(0, R * R - dx * dx))); }
      if (drop > 0) q.dy += drop;
      for (let k = 0; k < 2; k++) for (const sd of ['L', 'R']) fcIK(g, fcRole(rid, 'shin' + sd), pre.T[sd], face);
    });
    g.ver = (g.ver || 0) + 1; frames.push(g); return g;
  };
  for (let k = 0; k < n; k++) for (const mv of [lead, rear]) {
    const still = mv === lead ? rear : lead, st = { x: D[mv].x / n, y: D[mv].y / n };
    const a = make(u + 1 / (4 * n), { [still]: { ...F[still] }, [mv]: { x: F[mv].x + st.x / 2, y: F[mv].y + st.y / 2 - lift } });
    F[mv] = { x: F[mv].x + st.x, y: F[mv].y + st.y }; u += 1 / (2 * n);
    if (k === n - 1) F[mv] = { ...F1[mv] };
    const b = make(u, { [still]: { ...F[still] }, [mv]: { ...F[mv] } });
    steps.push({ actor: rid, foot: mv, from: a.id, to: b.id, dx: st.x, side });
  }
  return { frames, steps };
}
// pha trụ trong đoạn đánh: hai bàn chân đứng yên ở chỗ của frame `from` (IK chân). Thân nghiêng làm chân không với tới thì
// hông hạ xuống một chút (gập gối, tối đa 1/4 chân); phản ứng trúng đòn / té / né mà thân nhấc LÊN cao hơn lúc đầu
// (giật mình nảy lên, ngã) thì bàn chân rời đất: để nguyên dáng, ghi thành pha bước {from: frame rời đất, to: frame chạm
// lại}, rồi chạm lại đúng chỗ cũ. Chân đang đá (kick = 'L' | 'R') không khoá, cả đoạn là pha bước 'kick' của chân đó.
function fcPlant(block, rid, from, face, kind, kick, ref) {
  ref = ref || block[from];   // chỗ đứng gốc: frame ngay trước đoạn đánh (dáng đầu của động tác có thể đã đổi chân)
  const steps = [], anc = fcFeet(ref, rid), legs = ['L', 'R'].map(sd => ({ sd, lo: fcRole(rid, 'shin' + sd), up: fcRole(rid, 'leg' + sd) })).filter(q => q.lo && q.up && anc[q.sd] && q.sd !== kick);
  if (kick && block.length > from + 2) steps.push({ actor: rid, foot: kick, from: block[from].id, to: block[block.length - 1].id, dx: 0, side: 'kick' });   // chân đá = động tác, không phải chân trụ
  const hipOf = (f, q) => fcWorld(f, q.up, { x: q.up.px, y: q.up.py }), air = {}, air0 = /^(hit|fall|dodge)$/.test(kind);
  // bàn chân mà 🏟 sân khấu đang co quanh ở frame đầu (như stgFoot: thấp nhất trước khi chiếu, bằng nhau thì mảnh đứng trước):
  // giữ đúng chân đó làm tâm co, không thì 2 chân cùng mặt sàn có thể đổi tâm co → cả người nhảy trên hình
  const an0 = fcNoStg(ref, () => { let best = null, by = -Infinity; for (const p of S.pp.parts) if ((ppCharOf(p) || p.id) === rid && /^shin[LR]$/.test(p.role) && legs.some(q => q.lo === p)) { const y = fcWorld(ref, p, ppTipOf(p)).y; if (y > by) { by = y; best = p.role.slice(-1); } } return best; });
  const hip0 = fcNoStg(block[from], () => Object.fromEntries(legs.map(q => [q.sd, hipOf(block[from], q)])));
  for (let i = from; i < block.length; i++) {   // cả frame đầu: chân trùng mặt sàn được tách 0,02 px như các frame sau
    const f = block[i], pre = fcPre(f, rid, anc, an0).T;
    fcNoStg(f, () => {
      let drop = 0;
      for (const q of legs) {
        const hp = hipOf(f, q), L = fcLegLen(f, rid, q.sd), T = pre[q.sd], dx = T.x - hp.x;
        if (Math.hypot(dx, T.y - hp.y) > L + 0.5 && (!air0 || hp.y >= hip0[q.sd].y - 1)) drop = Math.max(drop, (T.y - hp.y) - Math.sqrt(Math.max(0, L * L - dx * dx)) + 0.5);
      }
      if (drop > 0 && drop <= 0.25 * fcLegLen(f, rid, legs[0]?.sd || 'L')) { const q = ppQ(f, rid); q.dy = (q.dy || 0) + drop; }
      const down = [];
      for (const q of legs) {
        const T = pre[q.sd], now = fcWorld(f, q.lo, ppTipOf(q.lo)), hp = hipOf(f, q), off = Math.hypot(T.x - now.x, T.y - now.y);
        if (off < 0.005 || Math.hypot(T.x - hp.x, T.y - hp.y) <= fcLegLen(f, rid, q.sd) + 0.5) { if (off >= 0.005) fcIK(f, q.lo, T, face); down.push(q); if (air[q.sd]) { air[q.sd].to = f.id; delete air[q.sd]; } continue; }
        if (!air[q.sd]) { air[q.sd] = { actor: rid, foot: q.sd, from: f.id, to: block[block.length - 1].id, dx: 0, side: kind }; steps.push(air[q.sd]); }
      }
      // 1 chân rời đất: sân khấu co quanh chân còn trên sàn, nên đặt lại chân đó theo tâm co mới (không thì nó trượt trên hình)
      if (down.length && down.length < legs.length) { const T2 = fcPre(f, rid, Object.fromEntries(down.map(q => [q.sd, anc[q.sd]])), down[0].sd).T; for (const q of down) fcIK(f, q.lo, T2[q.sd], face); }
      // chân đá hạ xuống sàn: giữ cao hơn chân trụ 0,02 px để 🏟 sân khấu vẫn co quanh chân trụ (không thì chân trụ trượt trên hình)
      const ks = kick && fcRole(rid, 'shin' + kick), floor = Math.max(...(down.length ? down : legs).map(q => fcWorld(f, q.lo, ppTipOf(q.lo)).y));
      if (ks && legs.length && isFinite(floor)) { const t = fcWorld(f, ks, ppTipOf(ks)); if (t.y > floor - 0.02) fcIK(f, ks, { x: t.x, y: floor - 0.02 }, face); }
    });
  }
  return steps;
}
// tầm với dùng khi tính bước tới: chừa phần cho hông hạ khi khoá chân (chân đá với tới tay đỡ ở cao)
const FC_REACH = 0.85;
// tầm với của đòn ở frame đánh trúng: cần bước tới bao nhiêu px (theo chiều ngang) để tay với tới đích b
function fcNeed(f, p, a, b, ext = 0) {   // ext: K2 vũ khí trong tay dài thêm tầm với (px)
  const up = p.parent && ppPart(p.parent);
  if (!(LOWER[p.role] && up && up.role === LOWER[p.role])) return b.x - a.x;   // 1 mảnh (thân, vũ khí cứng): không có IK, bước cả đoạn
  const S0 = fcWorld(f, up, { x: up.px, y: up.py }), E = fcWorld(f, p, { x: p.px, y: p.py });
  const R = FC_REACH * (Math.hypot(E.x - S0.x, E.y - S0.y) + Math.hypot(a.x - E.x, a.y - E.y) + ext), dx = b.x - S0.x, dy = b.y - S0.y;
  if (Math.hypot(dx, dy) <= R) return 0;
  return Math.abs(dy) < R ? dx - Math.sign(dx) * Math.sqrt(R * R - dy * dy) : b.x - a.x;
}
// mảnh ra đòn (đầu tay / chân / vũ khí) và chỗ trúng trên người kia
function fcPoints(block, hit, att, def, beat, mir, parts) {
  const pick = (id, roles) => { const group = lyrParts(id), manual = group.find(p => p.id === parts?.[id]); return { p: manual || roles.map(k => group.find(q => q.role === k)).find(Boolean), manual: !!manual }; };
  const side = mir[att] ? 'L' : 'R', guard = mir[def] ? 'R' : 'L';
  const A = pick(att, /kick/.test(beat.atk) ? ['shin' + side, 'leg' + side] : ['fore' + side, 'arm' + side]);
  const tg = FC_TG[beat.tg] && FC_TG[beat.tg][1];
  let B = pick(def, beat.re === 'block' ? ['fore' + guard, 'arm' + guard, 'torso'] : tg ? tg(guard) : ['torso', 'head']);
  if (!A.p?.c || !B.p?.c) return null;
  // H2: đỡ bằng vũ khí đang cầm (gậy, kiếm) thì chỗ chạm nằm trên thân vũ khí, không phải tay
  const wdA = beat.re === 'block' && !B.manual ? ['fore' + guard, 'fore' + (guard === 'L' ? 'R' : 'L')].map(r => fcRole(def, r)).filter(Boolean).map(p => ({ arm: p, w: fcWeapon(block[hit], def, p) })).find(x => x.w) : null, wd = wdA && wdA.w;
  const ptA = A.p.role === 'torso' && !A.manual ? tgCenter(A.p) : ppTipOf(A.p);
  let ptB = (B.p.role === 'torso' || (tg && B.p.role !== 'head')) && !B.manual ? tgCenter(B.p) : ppTipOf(B.p);
  if (tg && B.p.role === 'head' && !B.manual) ptB = tgCenter(B.p);
  // K1: đánh vào mặt ngoài của mảnh đích (phía người đánh), không vào tâm hình: nắm tay / bàn chân dừng ở mép, không lút vào người
  const ptS = !wd && beat.re !== 'block' && !B.manual ? fcSurface(block[hit], B.p, ptB, fcX(block[hit], att)) : null;
  if (wd) {   // chỗ trên lưỡi / thân vũ khí gần đầu tay / chân người đánh nhất (không lấy phần đã chĩa ra sau lưng người đánh)
    const a = fcWorld(block[hit], A.p, ptA), G = fcWorld(block[hit], wd.p, wd.grip), T = fcWorld(block[hit], wd.p, wd.pt), dx = T.x - G.x, dy = T.y - G.y;
    const t = clamp(((a.x - G.x) * dx + (a.y - G.y) * dy) / Math.max(1e-6, dx * dx + dy * dy), 0.25, 0.95);
    B = { p: wd.p }; ptB = { x: wd.grip.x + (wd.pt.x - wd.grip.x) * t, y: wd.grip.y + (wd.pt.y - wd.grip.y) * t };
  }
  return { pa: A.p, ptA, pb: B.p, ptB, ptS: ptS && !wd ? ptS : null, bs: ptS && !wd ? fcWorld(block[hit], B.p, ptS) : null, a: fcWorld(block[hit], A.p, ptA), b: fcWorld(block[hit], B.p, ptB), wp: fcWeapon(block[hit], att, A.p), wd: !!wd, wdArm: wdA && wdA.arm, wdGrip: wd && wd.grip };
}
// điểm (toạ độ mảnh p) trên mép hình p, đi ngang từ pt về phía x (FC_SURF_IN px vào trong hình); không có hình thì giữ pt
const FC_SURF_IN = 6;
function fcSurface(f, p, pt, x) {
  const M = ppMats(ppPoseFor0(f))[p.id], q = (f.pp || {})[p.id]; if (!M || !p.c) return pt;
  const im = ppImg(p, q), A = ppAlphaH(im.holder), w = im.c.width, h = im.c.height, Mi = mInv(M);
  const inside = w0 => { const l = mApply(Mi, w0.x, w0.y), u = Math.floor(l.x - im.x), v = Math.floor(l.y - im.y); return u >= 0 && v >= 0 && u < w && v < h && A[v * w + u] > 30; };
  const b = mApply(M, pt.x, pt.y), dir = Math.sign(x - b.x) || 1; if (!inside(b)) return pt;
  let k = 0; while (k < 2000 && inside({ x: b.x + dir * (k + 2), y: b.y })) k += 2;
  const e = { x: b.x + dir * Math.max(0, k - Math.min(FC_SURF_IN, k / 2)), y: b.y };   // hơi vào trong mép: IK lệch 1–2 px vẫn chạm
  return mApply(Mi, e.x, e.y);
}
/* ===== K2 · Quỹ đạo vũ khí liền mạch =====
   Khi một trong hai người cầm 🗡 vũ khí, sau khi dựng xong trận (frame i0+1 … at):
   hai hình liền nhau mà một khớp của người cầm vũ khí xoay quá FC_WJUMP độ (hoặc mũi vũ khí đi quá FC_WTIP chiều cao người) thì chèn hình giữa (dáng nội suy theo đường ngắn),
      nên mũi gậy / kiếm không nhảy chỗ, xem chậm không quay ngược. Trả số hình đã chèn. */
const FC_WJUMP = 45, FC_WTIP = 0.4;   // độ mỗi hình · mũi vũ khí đi tối đa × chiều cao người mỗi hình
async function fcWeaponSmooth(A, B, i0, at, dur) {
  const f0 = S.frames[i0]; if (!f0) return 0;
  const who = [A, B].filter(rid => S.frames.slice(i0, at + 1).some(f => fcHolds(f, rid))); if (!who.length) return 0;
  // chèn hình giữa chỗ một khớp xoay quá FC_WJUMP độ
  const parts = [...lyrParts(A), ...lyrParts(B)], wrapD = d => wrapRad(d * DEG) / DEG;
  let added = 0;
  for (let i = i0 + 1; i <= at + added && i < S.frames.length; i++) {
    const fa = S.frames[i - 1], fb = S.frames[i], Pa = fa.pp || {}, Pb = fb.pp || {};
    let m = 0; for (const p of parts) { const a = Pa[p.id], b = Pb[p.id]; if (a && b && !!a.fl === !!b.fl) m = Math.max(m, Math.abs(wrapD((b.r || 0) - (a.r || 0)))); }
    let d = 0; for (const rid of who) { const t = q => { const M = ppMats(ppPoseFor0(q)); let o = null; for (const w of S.pp.parts) if (!w.parent && w.prop && w.c && M[w.id] && lyrParts(rid).some(p => p.id === (tgOf(w, ppPoseFor0(q)) || {}).id)) { const e = kcShaft(w).b; o = mApply(M[w.id], e.x, e.y); } return o; };
      const ta = t(fa), tb = t(fb); if (ta && tb) d = Math.max(d, Math.hypot(tb.x - ta.x, tb.y - ta.y) / Math.max(1, kcTall(f0, rid))); }
    const n = Math.min(5, Math.max(Math.ceil(m / FC_WJUMP), Math.ceil(d / FC_WTIP)) - 1); if (n < 1) continue;
    const Pb2 = {}; for (const id in Pb) { const a = Pa[id], b = Pb[id]; Pb2[id] = a && b ? { ...b, r: (a.r || 0) + wrapD((b.r || 0) - (a.r || 0)) } : b; }
    const ins = []; await ensureLoaded(fa);
    for (let k = 1; k <= n; k++) {
      const g = frameCopyOf(fa); g.dur = dur; g.shake = 0; g.flash = false;
      const L = ppLerpPose(Pa, Pb2, k / (n + 1)); g.pp = { ...g.pp }; for (const p of parts) if (L[p.id]) g.pp[p.id] = L[p.id];
      ppLayerSetKey(g, A, true); ppLayerSetKey(g, B, true); ins.push(g);
    }
    S.frames.splice(i, 0, ...ins); added += n; i += n;
  }
  return added;
}
// K2: người rid đang cầm 🗡 đạo cụ trong tay ở frame f
function fcHolds(f, rid) {
  const P = ppPoseFor0(f), mine = new Set(lyrParts(rid).map(p => p.id));
  return S.pp.parts.some(w => !w.parent && w.prop && w.c && tgOn(w, P) && mine.has(tgOf(w, P).id));
}
// 🗡 đạo cụ (gậy, kiếm) đang cầm trong tay ra đòn ở frame f: điểm chạm nằm trên vũ khí, từ mũi (⚔ p.wt.b, thiếu thì đoán như
// vệt) về phía chỗ cầm (p.prop.g)
function fcWeapon(f, att, arm) {
  const P = ppPoseFor0(f);
  for (const w of S.pp.parts) {
    if (w.parent || !w.prop || !w.c || !tgOn(w, P)) continue;
    const h = tgOf(w, P).id; if (!lyrParts(att).some(p => p.id === h)) continue;
    if (!(tgUnder(h, arm.id) || tgUnder(arm.id, h))) continue;
    const m = prOf(w);
    return { p: w, pt: wtLocal(w, (w.wt && w.wt.b) || wtGuess(w).b), grip: wtLocal(w, m ? [m.g.x, m.g.y] : [0.5, 0.9]) };
  }
  return null;
}
const FC_SHAFT = [1, 0.85, 0.7, 0.55];   // chỗ chạm thử dần trên vũ khí: mũi trước, rồi lùi về phía tay (gậy dài không chĩa mũi vào sát người mình được)
// tay cầm vũ khí: IK cả cánh tay cho một điểm trên vũ khí (mũi nếu với tới) tới chỗ trúng. Vũ khí gắn chặt vào tay nên điểm đó
// đứng yên trong toạ độ cẳng tay: tạm coi nó là đầu mút của cẳng tay (p.tip) trong lúc với tới. Trả điểm chạm trên hình.
function fcReachTip(block, hit, P, lo, hi, face) {
  const f = block[hit], wp = P.wp, M = ppMats(ppPoseFor0(f)); if (!M[P.pa.id]) return fcWorld(f, wp.p, wp.pt);
  const inv = mInv(M[P.pa.id]), W = q => { const w = fcWorld(f, wp.p, q); return mApply(inv, w.x, w.y); }, T0 = W(wp.pt), G0 = W(wp.grip);
  const had = Object.prototype.hasOwnProperty.call(P.pa, 'tip'), keep = P.pa.tip, save = block.map(g => ppClone(g.pp));
  let best = null;
  try {
    for (const s of FC_SHAFT) {
      if (best) block.forEach((g, i) => { g.pp = ppClone(save[i]); });
      const loc = { x: G0.x + (T0.x - G0.x) * s, y: G0.y + (T0.y - G0.y) * s }; P.pa.tip = loc;
      let e = Infinity;
      for (let k = 0; k < 3; k++) { fcReach(block, hit, { ...P, ptA: loc }, lo, hi, face); const t = fcWorld(f, P.pa, loc); e = Math.hypot(P.b.x - t.x, P.b.y - t.y); if (e < 0.5) break; }
      if (!best || e < best.e - 1) best = { e, s, loc, st: block.map(g => ppClone(g.pp)) };
      if (e < 2) break;
    }
    block.forEach((g, i) => { g.pp = best.st[i]; });
  } finally { if (had) P.pa.tip = keep; else delete P.pa.tip; }
  P.wpAt = best.s;
  return fcWorld(f, P.pa, best.loc);
}
// đầu tay / chân của rid lọt vào thân / đầu của other ở frame block[a…b−1] thì kéo về mép hình (phía rid), từng frame;
// mảnh skip (tay / chân ra đòn) chỉ xét sau frame upTo (lúc chạm)
function fcUnpierce(block, a, b, rid, other, face, skip, upTo) {
  for (let i = Math.max(0, a); i < Math.min(block.length, b); i++) {
    const f = block[i];
    for (const role of ['foreL', 'foreR', 'shinL', 'shinR']) {
      const p = fcRole(rid, role); if (!p || (p.id === skip && i <= upTo)) continue;   // tay / chân ra đòn: chỉ sau lúc chạm
      for (let k = 0; k < 3; k++) {
        const tp = fcWorld(f, p, ppTipOf(p)), z = fcZone(f, other, tp, null, 0); if (!z || !/^(torso|head)$/.test(z.role || 'torso')) break;
        const M = ppMats(ppPoseFor0(f))[z.id]; if (!M) break;
        const e = mApply(M, ...(q => [q.x, q.y])(fcSurface(f, z, mApply(mInv(M), tp.x, tp.y), fcX(f, rid)))), d = Math.sign(fcX(f, rid) - tp.x) || 1, T = { x: e.x + d * 2, y: tp.y };
        if (Math.abs(T.x - tp.x) < 1) break;
        const up = p.parent && ppPart(p.parent);
        if (up && up.role === LOWER[p.role]) fcIK(f, p, T, face); else for (let n = 0; n < 3; n++) ppIKDrag(p, T, f);
      }
    }
  }
}
// tay (hoặc chân) với tới chỗ trúng, dịu vào / dịu ra; gốc và hai bàn chân không đổi
function fcReach(block, hit, P, lo, hi, face) {
  const a = fcWorld(block[hit], P.pa, P.ptA), d = { x: P.b.x - a.x, y: P.b.y - a.y }, two = LOWER[P.pa.role] && P.pa.parent && ppPart(P.pa.parent)?.role === LOWER[P.pa.role];
  block.forEach((f, i) => {
    if (i <= lo || i >= hi) return;
    const k = i <= hit ? (i - lo) / (hit - lo) : (hi - i) / (hi - hit), t = fcWorld(f, P.pa, P.ptA), T = { x: t.x + d.x * k, y: t.y + d.y * k };
    if (two) fcIK(f, P.pa, T, face); else for (let n = 0; n < 3; n++) ppIKDrag(P.pa, T, f);
  });
}
/* ===== A2 · Tầm đánh và né =====
   Khi bật Căn điểm chạm, một đòn chỉ "trúng" khi chạm được thật:
   - Lệch độ sâu (🏟 sân khấu: Z hai người cách nhau quá FC_ZTOL × chiều cao) = hụt, dù trên hình hai người chồng lên nhau.
   - Xa quá tầm tay: bước lấy đà tới (A1) hoặc, nếu chọn "Đánh hụt" (o.reach = 'miss'), đánh vào khoảng không.
   - Sau khi tay / chân với tới, điểm chạm phải nằm trong hình của mảnh đích (vùng mục tiêu, fcZone); không thì hụt.
   Hụt: người kia đứng yên ở dáng đầu, không mốc trúng (event kind 'miss' + reason), không rung / chớp / tiếng trúng (chỉ tiếng
   gió), không dời gốc. Tắt Căn điểm chạm = như cũ. */
const FC_ZTOL = 0.25;
const FC_MISS = { z: 'lệch độ sâu', reach: 'xa quá tầm', zone: 'không chạm vào người' };
// độ lệch sâu giữa 2 người trên sân khấu (null = không cùng đứng trên sàn)
function fcDepth(f, a, b) {
  if (!stgHas(f, a) || !stgHas(f, b)) return null;
  const st = stgOf(f), va = stgXZH(f, a), vb = stgXZH(f, b); if (!va || !vb) return null;
  const tall = rid => { const v = rid === a ? va : vb, bx = fcBounds(f, lyrParts(rid)); return (bx.b - bx.t) / stgInv(st, v.ft.x, v.ft.y).s; };
  const tol = FC_ZTOL * Math.max(tall(a), tall(b)), dz = vb.Z - va.Z;
  return { dz, tol, miss: Math.abs(dz) > tol };
}
// điểm pt (màn hình) nằm trong hình mảnh nào của người def ở frame f: ưu tiên mảnh đích, rồi mảnh khác (bán kính r px)
function fcZone(f, def, pt, pref, r = 2) {
  const P = ppPoseFor0(f), M = ppMats(P), parts = lyrParts(def), order = pref ? [pref, ...parts.filter(p => p !== pref)] : parts;
  for (const p of order) {
    const q = P[p.id]; if (!p.c || !M[p.id] || (q && q.h)) continue;
    const im = ppImg(p, q), l = mApply(mInv(M[p.id]), pt.x, pt.y), A = ppAlphaH(im.holder), w = im.c.width, h = im.c.height;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = Math.floor(l.x - im.x) + dx, y = Math.floor(l.y - im.y) + dy;
      if (x >= 0 && y >= 0 && x < w && y < h && A[y * w + x] > 30) return p;
    }
  }
  return null;
}
// H2: đề xuất khi đòn không chạm được (A2 hụt): người / AI đọc FC_OUT.advice
function fcAdvice(i, why, v) {
  const n = `Lượt ${i + 1}: `, px = x => Math.round(Math.abs(x || 0));
  if (why === 'z') return { beat: i, reason: why, dz: Math.round(v.dz || 0), text: n + `hai người lệch độ sâu ${px(v.dz)} (cho phép ${px(v.tol)}): dời người kia lại gần trên 🏟 sân khấu rồi 🔄 Tính lại, hoặc đổi thành Né.` };
  if (why === 'reach') return { beat: i, reason: why, dx: Math.round(v.need || 0), text: n + `xa quá tầm ${px(v.need)} px: chọn "Xa quá tầm → Bước tới", dời người kia lại gần, hoặc dùng đòn dài hơn (Đá, Đâm).` };
  return { beat: i, reason: why, text: n + `điểm chạm không trúng người${v.tg && v.tg !== 'auto' ? ` (${FC_TG[v.tg][0]})` : ''}: chọn chỗ nhắm khác (🎯 Thân) hoặc đổi đòn.` };
}
// bản ghi để dựng lại trận (f.fc.d ở frame đầu)
const fcRec = o => jcopy({ a: o.a, b: o.b, beats: o.beats, dur: o.dur || 80, fx: !!o.fx, duo: !!o.duo, multi: !!o.multi, lock: !!o.lock, reach: o.reach || 'step', hitMs: o.hitMs || 0, rh: o.rh || null, hr: !!o.hr, parts: o.parts || null });
// 🔄 Tính lại: bỏ frame + tiếng của trận rồi dựng lại từ frame ngay trước (chỗ người dùng vừa dời người), cùng id, 1 bước undo
const fcAdviceText = () => (FC_OUT && FC_OUT.advice && FC_OUT.advice.length ? ' ⚠ ' + FC_OUT.advice.map(a => a.text).join(' ') : '');
async function fcRebuild(id) {
  const idx = S.frames.map((f, i) => (f.fc && f.fc.id === id ? i : -1)).filter(i => i >= 0), d = idx.length && S.frames[idx[0]].fc.d;
  if (!d) { toast('Không tìm thấy trận đánh này'); return 0; }
  if (!ppPart(d.a) || !ppPart(d.b)) { toast('Một trong hai nhân vật của trận đã bị xoá'); return 0; }
  let n = 0;
  await ppSnapStep(async () => {
    const gone = new Set(idx.map(i => S.frames[i].id));
    S.frames = S.frames.filter(f => !gone.has(f.id));
    if (S.audio && S.audio.sfx) S.audio.sfx = S.audio.sfx.filter(c => !gone.has(c.frameId));
    S.cur = Math.max(0, idx[0] - 1);
    n = await fcApply({ ...d, raw: 1, fcId: id });
  });
  return n;
}
async function fcApply(o) {
  const A = o.a, B = o.b; if (!A || !B || A === B) { toast('Chọn 2 nhân vật khác nhau'); return 0; }
  const beats = (o.beats || []).filter(b => FC_ATK[b.atk] && FC_RE[b.re]); if (!beats.length) { toast('Thêm ít nhất 1 lượt đánh'); return 0; }
  const i0 = S.cur, dur = o.dur || 80, f00 = S.frames[i0];
  const mirA = fcX(f00, A) > fcX(f00, B), mir = { [A]: mirA, [B]: !mirA };   // moves are written facing right
  const restore = o.duo && S.frames[i0+1] ? camAt(i0+1) : null;
  if (o.lock) {   // A1: khoá chân cần đủ đùi + ống chân của người ra đòn; thiếu thì báo đúng vai trò, không sửa cảnh
    for (const rid of [A, B]) {
      if (!beats.some(b => (b.by === 'b' ? B : A) === rid && b.re !== 'dodge')) continue;
      const miss = fcLegMissing(rid);
      if (miss.length) { const i = [A, B].indexOf(rid); toast(`🦶 Căn điểm chạm cần đủ 2 chân để giữ chân trụ: ${fcName(rid, i)} thiếu ${miss.map(r => PP_ROLES[r] + ' (' + r + ')').join(', ')}. Gán vai trò cho mảnh hoặc tắt Căn điểm chạm.`, 6000); FC_OUT = { steps: [], events: [], missing: { actor: rid, roles: miss } }; return 0; }
    }
  }
  const hits = [], cues = [], out = { steps: [], events: [], phases: [], advice: [], reacts: [] }; let total = 0;
  await (o.raw ? (fn => fn()) : ppSnapStep)(async () => {   // E8 o.raw: chạy bên trong 1 bước undo của người gọi
    const addedFrames = out.added = [];
    await ensurePng(f00,true);
    let at = i0;
    for (const bt of beats) {
      const att = bt.by === 'b' ? B : A, def = att === A ? B : A, f0 = S.frames[at], R0 = FC_RE[bt.re];
      const R = bt.rg && GESTURES[bt.rg] ? [R0[0], bt.rg, bt.rk ?? R0[2], ...R0.slice(3)] : R0;   // E8: phản ứng riêng của 1 chiêu (vd. 🦘 bật né = né bằng cú nhảy)
      let ga = await ppGesture(bt.atk, { raw: 1, ch: att, f0, mir: mir[att], dur: dur / 1000 });
      const gd = await ppGesture(R[1], { raw: 1, ch: def, f0, mir: mir[def], dur: dur / 1000 });
      if (!ga || !gd || !ga.poses.length || !gd.poses.length) continue;
      // E3 🥁 nhịp: chia lại đòn thành chuẩn bị · tích lực · phát lực (hông → vai → tay) · va chạm · dư lực · thu thế (fight-rhythm.js)
      const rt = o.rh && ga && ga.poses.length && !(o.multi && bt.atk === 'punch') ? frRetime(ga, fcKeyAt(ga, FC_ATK[bt.atk][1]), att, o.rh, f0.pp, bt.re, { f: bt.f, nx: bt.nx && +bt.nx && bt !== beats[beats.length - 1], wp: fcHolds(f0, att) }) : null;
      if (rt) ga = rt.g;
      const lead = bt.re === 'dodge' || bt.re === 'block' ? clamp(Math.round(+bt.ld || 0), 0, 3) : 0;   // H2 né / đỡ sớm
      const ca = rt ? rt.s : fcKeyAt(ga, FC_ATK[bt.atk][1]), cd = fcKeyAt(gd, R[2]) + lead, offA = Math.max(0, cd - ca), offD = Math.max(0, ca - cd);
      const strikes = fcStrikes(bt,ga,ca,o.multi).map(k=>k+offA);
      const last = strikes[strikes.length-1];
      // Keep the defender upright until the final knockdown.
      const stagger = strikes.length > 1 && bt.re === 'fall'
        ? await ppGesture('startle', {raw:1,ch:def,f0,mir:mir[def],dur:dur/1000}) : null;
      // H1 ↪ nối thẳng: không chờ người kia phản ứng xong, lượt sau bắt đầu ngay sau dư lực (người kia nối tiếp từ dáng đang dở)
      const nxt = rt && bt.nx && +bt.nx && bt !== beats[beats.length - 1];
      const hrN = o.hr && bt.re === 'hit' && !nxt ? hrLen(bt) : 0;   // H3: phản ứng theo chỗ trúng cần đủ hình sau lúc chạm
      const L = nxt ? Math.max(offA + ga.poses.length, last + 1) : Math.max(offA + ga.poses.length, last - cd + gd.poses.length, hrN ? last + 1 + hrN : 0);
      const block = Array.from({length:L},()=>prodHold(f00));
      S.frames.splice(at+1,0,...block); addedFrames.push(...block);
      const startA = f0.pp, pick = (g, off, j) => (j < off ? startA : g.poses[Math.min(g.poses.length - 1, j - off)]);
      for (let j = 0; j < L; j++) {
        const f = S.frames[at + 1 + j]; f.pp = { ...(f.pp || {}) }; f.dur = dur;
        fcPut(f, att, pick(ga, offA, j));
        const finalReaction = j >= last - cd;
        const reaction = !finalReaction && stagger ? stagger : gd;
        const reactionStart = finalReaction ? last - cd : stagger ? strikes[0] : offD;
        fcPut(f, def, pick(reaction, reactionStart, j));
        ppLayerSetKey(f, att, true); ppLayerSetKey(f, def, true); f.ver = (f.ver || 0) + 1;
      }
      // A1: xa quá tầm thì bước tới trước khi đánh (cả đoạn đánh đứng ở chỗ mới, chân trụ yên), đánh xong bước về
      // A2: lệch độ sâu = hụt; xa quá tầm mà chọn "Đánh hụt" = hụt (không bước)
      let pre = [], post = [], stepOut = null;
      let needX = 0;
      const real = o.lock && bt.re !== 'dodge', dep = real ? fcDepth(f0, att, def) : null;
      let miss = dep && dep.miss ? 'z' : null;
      const P0 = real && !miss ? fcPoints(block, strikes[0], att, def, bt, mir, o.parts) : null, face = mir[att] ? -1 : 1;
      // chân đá (không có điểm chạm, vd. khi người kia né / hụt: lấy theo đòn) không phải chân trụ
      const kick = P0 ? (/^(shin|leg)[LR]$/.test(P0.pa.role) ? P0.pa.role.slice(-1) : null) : /kick/.test(bt.atk) ? (mir[att] ? 'L' : 'R') : null;
      if (P0) {
        // đỡ: tay đỡ sẽ đưa ra đón, nên bước tới theo chỗ đòn nhắm (mép đầu / thân phía người đánh), không theo tay đỡ đang buông
        const Pn = bt.re === 'block' ? fcPoints(block, strikes[0], att, def, { ...bt, re: 'hit' }, mir, o.parts) || P0 : P0;
        // (đứng sát sẵn, hoặc đỡ cú đá: như cũ, bước theo tay đỡ — chân đá không với ngược về được)
        const wx = P0.wp ? (g => { const t = fcWorld(g, P0.wp.p, P0.wp.pt), q = fcWorld(g, P0.wp.p, P0.wp.grip); return Math.hypot(t.x - q.x, t.y - q.y) * 0.85; })(block[strikes[0]]) : 0;   // K2: gậy / kiếm với xa hơn tay không
        const n0 = fcNeed(block[strikes[0]], P0.pa, P0.a, P0.b, wx), nb = bt.re === 'block' && Pn.bs && /^(fore|arm)/.test(P0.pa.role) ? fcNeed(block[strikes[0]], Pn.pa, Pn.a, Pn.bs) : 0;
        const need = Math.abs(nb) > 0.5 && Math.sign(nb) === Math.sign(n0) && Math.abs(nb) < Math.abs(n0) ? nb : n0; needX = need;
        if (Math.abs(need) > 0.5 && o.reach === 'miss') miss = 'reach';
        else if (Math.abs(need) > 0.5) {
          const tplIn = prodHold(f00); tplIn.pp = { ...(f0.pp || {}) }; fcPut(tplIn, att, f0.pp); fcPut(tplIn, def, f0.pp);
          block.forEach(f => fcShift(f, att, need, 0));
          // chân sắp đá: bước tới đặt chân xuống sàn (dáng đầu của cú đá có thể đã nhấc chân)
          const fix = kick ? { [kick]: (F => F && { x: F.x + need, y: F.y })(fcFeet(tplIn, att)[kick]) } : null;
          const sIn = fcSteps(tplIn, block[0], att, face, dur, 'in', fix);
          pre = sIn.frames; out.steps.push(...sIn.steps);
          for (const g of pre) ppLayerSetKey(g, def, true);
          S.frames.splice(at + 1, 0, ...pre); addedFrames.push(...pre);
          // bước về: dựng SAU khi đã khoá chân / với tay / đỡ (frame cuối đoạn đánh lúc đó mới là dáng thật)
          stepOut = () => { const sOut = fcSteps(block[L - 1], tplIn, att, face, dur, 'out'); post = sOut.frames; out.steps.push(...sOut.steps); for (const g of post) ppLayerSetKey(g, def, true); S.frames.splice(at + 1 + pre.length + L, 0, ...post); addedFrames.push(...post); };
        }
      }
      const hold = () => { for (const f of block) for (const p of lyrParts(def)) { if (f0.pp && f0.pp[p.id]) f.pp[p.id] = { ...f0.pp[p.id] }; else delete f.pp[p.id]; } };   // hụt: người kia đứng yên ở dáng đầu
      if (miss) hold();
      const defSteps = () => fcPlant(block, def, 0, mir[def] ? -1 : 1, miss ? 'miss' : bt.re, null, f0);
      let dSt = [];
      if (o.lock) { out.steps.push(...fcPlant(block, att, 0, face, 'attack', kick, pre.length ? pre[pre.length - 1] : f0)); dSt = defSteps(); }
      // với tới chỗ trúng, rồi xem điểm chạm có nằm trong hình mảnh đích không (A2: vùng mục tiêu)
      const contact = [];
      if (real && !miss) for (const [k, hit] of strikes.entries()) {
        const lo = k ? Math.floor((hit+strikes[k-1])/2) : -1;
        const hi = k+1 < strikes.length ? Math.floor((hit+strikes[k+1])/2) : L-1;
        const P = fcPoints(block, hit, att, def, bt, mir, o.parts); if (!P) continue;
        fcReach(block, hit, P, lo, hi, face); P.a = P.wp ? fcReachTip(block, hit, P, lo, hi, face) : fcWorld(block[hit], P.pa, P.ptA); P.zone = fcZone(block[hit], def, P.a, P.pb);
        // K1: chạm rồi thì rút về mép hình phía người đánh (nắm tay / bàn chân không lút tới giữa đầu, thân); không được thì giữ như cũ
        if (P.zone && P.ptS && !P.wp) {
          const sv = block.map(g => ppClone(g.pp)), Q = { ...P, ptB: P.ptS, b: fcWorld(block[hit], P.pb, P.ptS) };
          fcReach(block, hit, Q, lo, hi, face); const a2 = fcWorld(block[hit], P.pa, P.ptA), z2 = fcZone(block[hit], def, a2, P.pb);
          if (z2 && Math.hypot(a2.x - Q.b.x, a2.y - Q.b.y) < 3) { P.a = a2; P.zone = z2; P.ptB = P.ptS; P.b = Q.b; } else block.forEach((g, i) => { g.pp = sv[i]; });
        }
        // K2: đỡ bằng vũ khí mà đòn chưa chạm thân vũ khí (gậy, kiếm mảnh): tay cầm vũ khí đưa chỗ đỡ trên vũ khí ra đón đúng chỗ chạm
        for (let k = 0; k < 4 && P.wd && P.wdArm && P.zone !== P.pb; k++) {
          fcReachTip(block, hit, { pa: P.wdArm, b: P.a, wp: { p: P.pb, pt: P.ptB, grip: P.wdGrip } }, lo, hi, mir[def] ? -1 : 1);
          P.zone = fcZone(block[hit], def, P.a, P.pb); if (P.zone === P.pb) break;
          P.b = fcWorld(block[hit], P.pb, P.ptB); fcReach(block, hit, P, lo, hi, face); P.a = P.wp ? fcReachTip(block, hit, P, lo, hi, face) : fcWorld(block[hit], P.pa, P.ptA);
          P.zone = fcZone(block[hit], def, P.a, P.pb);
        }
        // đỡ mà tay / chân chưa tới tay đỡ (chân đá không với cao được): tay đỡ của người kia đưa ra đón đúng chỗ chạm
        // (2 bên đưa ra đón nhau vài lần: chỗ gặp nằm giữa tầm chân / tay của cả hai)
        for (let k = 0; k < 4 && bt.re === 'block' && P.zone !== P.pb && /^(fore|arm)[LR]$/.test(P.pb.role); k++) {
          fcReach(block, hit, { pa: P.pb, ptA: P.ptB, b: P.a }, lo, hi, mir[def] ? -1 : 1);
          P.zone = fcZone(block[hit], def, P.a, P.pb); if (P.zone === P.pb) break;
          P.b = fcWorld(block[hit], P.pb, P.ptB); fcReach(block, hit, P, lo, hi, face); P.a = P.wp ? fcReachTip(block, hit, P, lo, hi, face) : fcWorld(block[hit], P.pa, P.ptA);
          P.zone = fcZone(block[hit], def, P.a, P.pb);
        }
        contact[k] = P;
      }
      if (real && !miss && strikes.some((_, k) => !contact[k] || !contact[k].zone)) { miss = 'zone'; hold(); dSt = defSteps(); }
      // H3 💢 phản ứng theo chỗ trúng + hướng lực (thay dáng giật mình chung): sau khi biết điểm chạm thật; không căn điểm chạm thì đoán theo 🎯
      if (hrN && !miss) {
        const ki = strikes.length - 1, P = contact[ki] || (!real ? fcPoints(block, last, att, def, bt, mir, o.parts) : null);
        if (P && !P.zone) P.zone = P.pb;
        const rx = hrApply(block, last, def, att, P, bt, mir); out.reacts.push(rx);
        if (o.lock) { const ids = new Set(rx.frames); dSt = dSt.filter(q => !ids.has(q.from)); }
      }
      out.steps.push(...dSt);
      { const re = frChain(block, offA, rt, att, kick); if (re && re.length && o.lock) fcPlant(re, att, 0, face, 'attack', kick, pre.length ? pre[pre.length - 1] : f0); }   // E3: hông → vai → tay trên dáng đã căn điểm chạm, chân trụ khoá lại
      // K1: sau lúc chạm, đầu tay / chân không lút vào thân / đầu người kia (tay đỡ đã rút về mà đòn còn duỗi): dừng ở mép hình
      if (o.lock && !miss && strikes.length) { fcUnpierce(block, 0, L, att, def, face, P0 && P0.pa.id, strikes[strikes.length - 1]); if (!(hrN && out.reacts.length && out.reacts[out.reacts.length - 1].frameId === block[last].id)) fcUnpierce(block, strikes[0] + 1, L, def, att, mir[def] ? -1 : 1); }   // người trúng đang 💢 phản ứng: giữ nguyên dáng phản ứng
      if (stepOut) stepOut();
      const base = at + 1 + pre.length;
      out.events.push({ version: 1, id: newId(), frameId: block[Math.max(0, offA)].id, offsetMs: 0, actorId: att, partId: P0?.pa.id || null, anchor: 'tip', kind: 'swing', targetId: def, strength: 0.5, seed: 0 });
      strikes.forEach((hit,k) => {
        if (miss) out.events.push({ version: 1, id: newId(), frameId: block[hit].id, offsetMs: 0, actorId: att, partId: P0?.pa.id || null, anchor: 'tip', kind: 'miss', reason: miss, targetId: def, strength: 0, seed: 0, ...(miss === 'z' ? { dz: Math.round(dep.dz) } : {}) });
        else if (bt.re !== 'dodge') {
          block[hit].dur += clamp(+o.hitMs || 0,0,1000) + (rt ? rt.stop * dur : 0);   // E3: dừng hình chỉ khi trúng / đỡ
          const P = contact[k];
          if (P) out.events.push({ version: 1, id: newId(), frameId: block[hit].id, offsetMs: 0, actorId: att, partId: P.pa.id, anchor: 'tip', kind: bt.re === 'block' ? 'block' : 'hit', targetId: def, targetPartId: P.zone.id, strength: Math.min(1, FC_POW[bt.re] * (rt ? rt.pow : 1)), seed: 0, x: P.a.x, y: P.a.y, blade: !!FC_ATK[bt.atk][2] });
          else if (!real) cues.push({ version: 1, id: newId(), frameId: block[hit].id, offsetMs: 0, actorId: att, partId: null, anchor: 'tip', kind: bt.re === 'block' ? 'block' : 'hit', targetId: def, strength: FC_POW[bt.re], seed: 0, blade: !!FC_ATK[bt.atk][2] });   // không căn điểm chạm: mốc va chạm cho 🔊 Kho tiếng (không toạ độ, không vào FC_OUT.events)
        } else {
          // H2: né thật = lúc đòn tới, đầu tay / chân / vũ khí của người đánh không nằm trong hình người né
          const Q = o.lock ? fcPoints(block, hit, att, def, { ...bt, re: 'hit' }, mir, o.parts) : null, tipAt = () => Q.wp ? fcWorld(block[hit], Q.wp.p, Q.wp.pt) : fcWorld(block[hit], Q.pa, Q.ptA);
          let clear = !Q || !fcZone(block[hit], def, tipAt());
          if (!clear) {   // đòn vẫn lọt vào chỗ người né: người đánh đánh vào khoảng trống người kia vừa bỏ (dừng ngay trước hình), không xuyên qua người
            const up = Q.pa.parent ? ppPart(Q.pa.parent) : Q.pa, S0 = fcWorld(block[hit], up, { x: up.px, y: up.py }), a = tipAt();
            let pt = null; for (let t = 0.08; t <= 1 && !pt; t += 0.04) { const c = { x: a.x + (S0.x - a.x) * t, y: a.y + (S0.y - a.y) * t }; if (!fcZone(block[hit], def, c, null, 6)) pt = c; }
            if (pt) { const P = { ...Q, b: pt }; if (Q.wp) fcReachTip(block, hit, P, -1, L - 1, face); else fcReach(block, hit, P, -1, L - 1, face); clear = !fcZone(block[hit], def, tipAt()); }
          }
          out.events.push({ version: 1, id: newId(), frameId: block[hit].id, offsetMs: 0, actorId: def, partId: null, anchor: 'tip', kind: 'dodge', targetId: att, strength: FC_POW.dodge, seed: 0, lead, ...(Q ? { clear } : {}) });
          if (!clear) out.advice.push({ beat: beats.indexOf(bt), reason: 'dodge', text: `Lượt ${beats.indexOf(bt) + 1}: né chưa thoát (đòn vẫn chạm người). Chọn Né sớm ${Math.min(3, lead + 2)} hình hoặc cho người né lùi xa hơn.` });
        }
        hits.push({ i: base + hit, re: miss ? 'miss' : stagger && hit !== last ? 'hit' : bt.re, blade: FC_ATK[bt.atk][2] });
      });
      if (miss) out.advice.push(fcAdvice(beats.indexOf(bt), miss, { dz: dep && dep.dz, tol: dep && dep.tol, need: needX, tg: bt.tg }));
      if (rt) out.phases.push({ actorId: att, targetId: def, atk: bt.atk, re: miss ? 'miss' : bt.re, stop: miss || bt.re === 'dodge' ? 0 : rt.stop, f: bt.f || 'mid', nx: !!(bt.nx && +bt.nx), read: rt.read,
        ph: Object.fromEntries(Object.entries(rt.ph).map(([k, [a, b]]) => [k, block.slice(offA + a, offA + b).map(f => f.id)])) });
      at += pre.length + L + post.length; total += pre.length + L + post.length;
    }
    ppLayerSetKey(S.frames[i0], A, true); ppLayerSetKey(S.frames[i0], B, true);
    if (o.duo) fcCamera(S.frames.slice(i0 + 1, at + 1),A,B,new Set(hits.filter(h=>h.re!=='dodge'&&h.re!=='miss').map(h=>h.i-i0-1)),restore);
    const clang = new Set();   // tiếng đỡ thường, nhường chỗ cho tiếng kim loại khi hai lưỡi chạm thật
    if (o.fx && kxFight([...out.events, ...cues])) { /* 🔊 Kho tiếng: 1 clip mỗi va chạm = tiếng + rung + tia lửa (sound-kit.js) */ } else if (o.fx) {
      S.audio = S.audio || {}; S.audio.sfx = [...(S.audio.sfx || [])];
      for (const h of hits) {
        const R = FC_RE[h.re], f = S.frames[h.i]; if (!f) continue;
        if (h.re === 'miss') { if (SFX.whoosh) S.audio.sfx.push({ id: newId(), frameId: f.id, kind: 'whoosh', vol: 0.9 }); continue; }   // A2: hụt = chỉ tiếng gió
        for (let k = 0; k < 3 && R[3]; k++) { const g = S.frames[h.i + k]; if (g && h.i+k<=at) g.shake = Math.max(g.shake || 0, Math.round(R[3] / (k + 1))); }
        if (h.re === 'hit' || h.re === 'fall') f.flash = true;
        const kind = R[4], id = newId(); if (SFX[kind]) S.audio.sfx.push({ id, frameId: f.id, kind, vol: 0.9 }); if (h.blade && h.re === 'block') clang.add(id);
      }
    }
    { const n = await fcWeaponSmooth(A, B, i0, at, dur); at += n; total += n; if (n) addedFrames.splice(0, addedFrames.length, ...S.frames.slice(i0 + 1, at + 1)); }   // K2: vũ khí không quét nửa vòng trong 1 hình; hình chèn thêm cũng là frame của trận
    { const ev = [...out.events, ...cues].filter(e => e.blade); if (o.fx) kbFight(ev, i0 + 1, at, clang); else kbDeclare(ev); }   // 🗡 blade-contact.js
    if (!o.raw || o.fcId) {   // H2: đánh dấu frame của trận này để 🔄 Tính lại sau khi dời người
      const id = out.id = o.fcId || newId(), d = fcRec(o);
      S.frames.slice(i0 + 1, at + 1).forEach((f, k) => { f.fc = k ? { id } : { id, d }; });
    }
    return { addedFrames };
  });
  FC_OUT = out;
  return total;
}

function fcDialog() {
  if (playing) stopPlay();
  const roots = lyrOrder().filter(p => !p.lh && !p.pinr);
  if (roots.length < 2) { toast('Cần ít nhất 2 nhân vật ghép trong frame (🧍 Kho nhân vật, ⚽ Cầu thủ mẫu…)', 4000); return; }
  const st = fcState(), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = curFrame(), byX = [...roots].sort((p, q) => fcX(f, p.id) - fcX(f, q.id));
  const sel = ppSelChar(), a0 = roots.some(p => p.id === sel) ? sel : byX[0].id, b0 = (byX.find(p => p.id !== a0) || byX[1]).id;
  let a=a0,b=b0,parts={};
  const chOpts = v => roots.map((p, i) => `<option value="${p.id}"${p.id === v ? ' selected' : ''}>${esc(fcName(p.id, i))}</option>`).join('');
  const opts = (M, v) => Object.entries(M).map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}>${x[0]}</option>`).join('');
  const rowsHtml = () => st.beats.map((b, i) => `<div class="fcBeat" data-fci="${i}"><b>${i + 1}.</b>
    <select data-fck="by" title="Ai ra đòn"><option value="a"${b.by !== 'b' ? ' selected' : ''}>A đánh</option><option value="b"${b.by === 'b' ? ' selected' : ''}>B đánh</option></select>
    <select data-fck="atk" title="Đòn">${opts(FC_ATK, b.atk)}</select><span>→</span>
    <select data-fck="re" title="Người kia">${opts(FC_RE, b.re)}</select>
    <select data-fck="f" title="Lực: đòn nhẹ nhanh gọn, đòn mạnh tích lực lâu, dừng hình và dư lực nhiều hơn">${Object.entries(FR_STR).map(([k, x]) => `<option value="${k}"${(b.f || 'mid') === k ? ' selected' : ''}>${x.n}</option>`).join('')}</select>
    <select data-fck="nx" title="Sau dư lực: thu thế rồi mới sang lượt sau, hoặc nối thẳng (lượt sau bắt đầu từ dáng dư lực)"><option value="0"${!+b.nx ? ' selected' : ''}>↩ Thu thế</option><option value="1"${+b.nx ? ' selected' : ''}>↪ Nối thẳng</option></select>
    <select data-fck="tg" title="Nhắm vào đâu của người kia (đỡ: tay hoặc vũ khí đỡ)">${opts(FC_TG, b.tg || 'auto')}</select>
    <select data-fck="ld" title="Né / đỡ sớm: người kia tới dáng né, đỡ trước lúc đòn tới bao nhiêu hình">${FC_LEAD.map(x => `<option value="${x}"${(+b.ld || 0) === x ? ' selected' : ''}>${x ? '⏪ Sớm ' + x : '⏱ Đúng lúc'}</option>`).join('')}</select>
    ${b.re === 'hit' ? `<select data-fck="hz" title="Trúng chỗ nào: phản ứng theo chỗ trúng (Tự chọn = theo chỗ chạm thật)">${Object.entries(HR_ZONES).map(([k, z]) => `<option value="${k}"${(b.hz || 'auto') === k ? ' selected' : ''}>${z.n}</option>`).join('')}</select>
    <select data-fck="lv" title="Lực phản ứng (thiếu = theo Lực của đòn)">${['', ...Object.keys(HR_LV)].map(k => `<option value="${k}"${(b.lv || '') === k ? ' selected' : ''}>${k ? HR_LV[k][0] : 'Phản ứng theo lực'}</option>`).join('')}</select>
    <select data-fck="out" title="Sau khi trúng: đứng lại, lùi trượt hay bay ra">${opts(HR_OUT, b.out || 'auto')}</select>` : ''}
    <button class="chip small" data-fcdel="${i}" title="Bỏ lượt này">🗑</button></div>`).join('');
  return modal({
    title: '🥋 Biên đạo chiến đấu',
    html: `${f.fc ? `<div class="fcTpl"><button class="chip small" id="fcRe" title="Dựng lại trận đánh này với chỗ đứng hiện tại của hai người (dời người ở frame ngay trước trận rồi bấm)">🔄 Tính lại trận này</button></div>` : ''}<div class="fcWho"><label>A <select id="fcA">${chOpts(a0)}</select></label><label>B <select id="fcB">${chOpts(b0)}</select></label></div>
      <div class="fcTpl">${Object.entries(FC_TPL).map(([k, t]) => `<button class="chip small" data-fctpl="${k}">${t[0]}</button>`).join('')}</div>
      <div id="fcBeats" class="fcBeats">${rowsHtml()}</div>
      <div class="fcTpl"><button class="chip small" id="fcAdd">＋ Thêm lượt</button>
        ${FC_SPEEDS.map(([k, l]) => `<button class="chip small${st.sp === k ? ' on' : ''}" data-fcsp="${k}">${l}</button>`).join('')}
        <label class="chip small"><input type="checkbox" id="fcFx"${st.fx ? ' checked' : ''}> Rung + tiếng lúc trúng</label></div>
      <div class="fcTpl"><label><input id="fcDuo" type="checkbox"${st.duo?' checked':''}> Camera bám đôi, zoom khi trúng</label>
        <label><input id="fcMulti" type="checkbox"${st.multi?' checked':''}> Tính cả hai cú đấm</label>
        <label title="Trúng mặt thì đầu bật trước, trúng bụng thì gập người, trúng chân thì khuỵu…; đòn mạnh lùi / bay xa hơn rồi về thế thủ"><input id="fcHr" type="checkbox"${st.hr ? ' checked' : ''}> 💢 Phản ứng theo chỗ trúng</label></div>
      <div class="fcTpl"><label title="Tay / chân với tới đúng chỗ trúng, chân trụ đứng yên; xa quá tầm thì bước tới trước khi đánh rồi bước về"><input id="fcLock" type="checkbox" aria-label="Căn điểm chạm, giữ chân trụ"${st.lock?' checked':''}> Căn điểm chạm (chân trụ đứng yên)</label>
      <label title="Khi tay / chân không với tới người kia: bước lấy đà tới rồi đánh, hoặc đánh vào khoảng không (hụt, không có tiếng trúng)">Xa quá tầm <select id="fcReach" aria-label="Khi xa quá tầm"><option value="step"${st.reach !== 'miss' ? ' selected' : ''}>Bước tới</option><option value="miss"${st.reach === 'miss' ? ' selected' : ''}>Đánh hụt</option></select></label>
      <label>A <select id="fcPointA" aria-label="Điểm chạm của A"></select></label><label>B <select id="fcPointB" aria-label="Điểm chạm của B"></select></label>
      <label>Dừng khi trúng (ms) <input id="fcHold" type="number" min="0" max="1000" style="width:75px" value="${st.hitMs}"></label></div>
      ${frRowHtml(st.rh)}
      <div class="fcTpl"><button id="fcSave" class="chip">Lưu chuỗi này</button><select id="fcSaved"><option value="">Chọn chuỗi đã lưu</option></select></div>
      <p class="hint">Mỗi lượt: 1 người ra đòn, người kia đỡ / né / trúng đòn đúng lúc đòn tới. Hai người tự quay mặt vào nhau. Frame mới thêm sau frame đang xem, 1 lần hoàn tác gỡ hết.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Tạo trận đánh', value: 'go', primary: true, action:()=>{
      a=$('#fcA').value; b=$('#fcB').value;
      if (a===b || !st.beats.length) { toast('Chọn hai người khác nhau và ít nhất một lượt'); return false; }
      parts={[a]:$('#fcPointA').value,[b]:$('#fcPointB').value};
      st.duo=$('#fcDuo').checked; st.multi=$('#fcMulti').checked; st.hr=$('#fcHr').checked;
      st.hitMs=clamp(+$('#fcHold').value,0,1000); st.lock=$('#fcLock').checked; st.reach=$('#fcReach').value === 'miss' ? 'miss' : 'step'; st.rh = frRowRead(document); fcStore();
    } }],
    onOpen: (ov, close) => {
      const box = ov.querySelector('#fcBeats'), redraw = () => { box.innerHTML = rowsHtml(); };
      for (const side of ['A','B']) {
        const pick=ov.querySelector('#fc'+side), dest=ov.querySelector('#fcPoint'+side);
        pick.onchange=()=>{ dest.innerHTML='<option value="">Tự chọn</option>'+lyrParts(pick.value).map(p=>prodOption(p.id,p.name || p.role || 'Mảnh')).join(''); };
        pick.onchange();
      }
      const saved=ov.querySelector('#fcSaved'); let seq=[];
      try { seq=JSON.parse(lsGet('fs-fc-seq') || '[]'); if (!Array.isArray(seq)) seq=[]; } catch { seq=[]; }
      const menu=()=>{ saved.innerHTML='<option value="">Chọn chuỗi đã lưu</option>'+seq.map((x,i)=>prodOption(i,'Chuỗi '+(i+1)+' · '+x.length+' lượt')).join(''); };
      menu();
      ov.querySelector('#fcSave').onclick=()=>{ if (!st.beats.length) return; seq.push(jcopy(st.beats)); lsSet('fs-fc-seq',JSON.stringify(seq)); menu(); saved.value=seq.length-1; };
      saved.onchange=()=>{ if (saved.value!=='') { st.beats=jcopy(seq[+saved.value]); redraw(); fcStore(); } };
      box.addEventListener('change', e => { const r = e.target.closest('[data-fci]'), k = e.target.dataset.fck; if (r && k) { st.beats[+r.dataset.fci][k] = e.target.value; fcStore(); if (k === 're') redraw(); } });
      ov.addEventListener('click', e => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.fcdel != null) { st.beats.splice(+t.dataset.fcdel, 1); redraw(); fcStore(); }
        else if (t.dataset.fctpl) { st.beats = FC_TPL[t.dataset.fctpl][1].map(b => ({ ...b })); redraw(); fcStore(); }
        else if (t.id === 'fcAdd') { const l = st.beats[st.beats.length - 1]; st.beats.push({ by: l && l.by === 'a' ? 'b' : 'a', atk: 'punch', re: 'block' }); redraw(); fcStore(); }
        else if (t.id === 'fcRe') { close(null); fcRebuild(f.fc.id).then(n => { if (n) { toast(`🔄 Đã tính lại trận đánh: ${n} frame${fcAdviceText()}`, 5000); } }); }
        else if (t.dataset.fcsp) { st.sp = t.dataset.fcsp; ov.querySelectorAll('[data-fcsp]').forEach(b => b.classList.toggle('on', b === t)); fcStore(); }
      });
      ov.querySelector('#fcFx').addEventListener('change', e => { st.fx = e.target.checked; fcStore(); });
    }
  }).then(async v => {
    if (v !== 'go') return;
    return fcRun(a, b, parts);
  });
}
async function fcRun(a, b, parts) {
  const st = fcState(), i0 = S.cur, sp = FC_SPEEDS.find(x => x[0] === st.sp) || FC_SPEEDS[1];
  if (a === b) { toast('Chọn 2 nhân vật khác nhau'); return 0; }
  const n = await fcApply({ a, b, beats: st.beats, dur: sp[2], fx: st.fx, duo:st.duo, multi:st.multi, lock:st.lock, reach:st.reach, hitMs:st.hitMs, rh: st.rh, hr: st.hr, parts });
  if (n) { const walk = FC_OUT.steps.filter(q => q.side === 'in').length, miss = FC_OUT.events.filter(e => e.kind === 'miss').length; toast(`🥋 Đã tạo trận đánh: ${st.beats.length} lượt, ${n} frame${walk ? `, bước tới ${walk} bước cho tay với tới (chân trụ đứng yên)` : ''}${miss ? `, ${miss} đòn hụt (${[...new Set(FC_OUT.events.filter(e => e.kind === 'miss').map(e => FC_MISS[e.reason]))].join(', ')})` : ''}${(FC_OUT.phases || []).some(q => q.read && !q.read.ok) ? '. ⚠ Có lượt cử động ít (dưới 30°), tắt hiệu ứng sẽ khó nhận ra: thử 💥 Mạnh hoặc chiêu khác' : ''}. Sửa dáng ở từng frame được, bấm Phát để xem lại.${fcAdviceText()}`, 6000); playRangeOnce = [i0, Math.min(S.frames.length - 1, i0 + n)]; startPlay(); }
  return n;
}
{ const row = $('#ppGests'), mx = $('#mxBtn'); if (row) { const b = document.createElement('button'); b.className = 'chip small'; b.id = 'fcBtn'; b.textContent = '🥋 Đánh nhau…'; b.title = 'Biên đạo chiến đấu: chuỗi đòn cho 2 nhân vật (đánh – đỡ – phản đòn)'; b.addEventListener('click', () => { setTool('puppet'); fcDialog(); }); if (mx) mx.after(b); else row.prepend(b); } }
