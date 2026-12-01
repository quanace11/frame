/* ===== 🔥 Vệt lửa (tab 🌈 Hiệu ứng + nút 🔥 Lửa của ⚽ Đường bay): a cartoon flame trail behind a flying ball =====
   f.fire = {id, x, y, r, L?, len, sz, c, sp}: the ball's centre + radius on this frame (doc px). L = id of a layer (root piece) to
   follow instead: its centre / size come from the pose (live, so moving the ball layer moves the fire; 🌊 smooth play follows the
   in-between pose). Frames next to each other with the same id are one run: the trail lies along the path the ball took over
   the earlier frames of the run, stretched straight back to len × r when that path is shorter, and grows in over the first 0.2 s.
   Drawn on top inside the camera (drawFrameFx0, editing screen) with a hole where the ball is, so the flames wrap round the back
   of the ball. Flames flicker in film time (all drawn in code: original shapes). In H_FKEYS (automatic undo), fxState
   (⚽ Đường bay = one undo step), lookCopy and the 3 save places. ===== */
const FI_COLS = {
  fire: ['🔥', 'Lửa đỏ', ['#e3261c', '#ff7b14', '#ffc71f', '#fff6c4']],
  gold: ['🌟', 'Vàng chói', ['#ff8a00', '#ffc400', '#fff06a', '#ffffff']],
  blue: ['🔵', 'Lửa xanh', ['#1d52ff', '#2aa4ff', '#8fe6ff', '#f2fdff']],
  purple: ['💜', 'Tím', ['#7316cf', '#b04cff', '#e59cff', '#fff0ff']],
  green: ['💚', 'Xanh lá', ['#0c9a36', '#3fd648', '#b9ff6a', '#f7ffd9']]
};
const FI_LENS = [[4, 'Ngắn'], [7, 'Vừa'], [11, 'Dài'], [16, 'Rất dài']];
const FI_SIZES = [[0.8, 'Nhỏ'], [1.15, 'Vừa'], [1.6, 'To']];
SETTINGS_KEYS.push('fireOpt'); S.fireOpt = { len: 11, sz: 1.15, c: 'fire', sp: 1, snd: 1 };
let fiTap = null;   // 👆 Chạm vào bóng: {id, r} while the ball is tapped frame after frame
let fiDrawOn = false;   // ✏️ Vẽ vệt lửa: the next drag (from the ball toward the tail) draws the trail's direction
// a drawn trail (g.pts = offsets from the ball centre, drawn when len was g.pl): the offsets scaled by the length chosen now
const fiPtsK = g => (g.len || 11) / (g.pl || g.len || 11);
const fiPtsLen = g => { let L = 0, px = 0, py = 0; for (const [x, y] of g.pts) { L += Math.hypot(x - px, y - py); px = x; py = y; } return L * fiPtsK(g); };
const fiOn = () => S.tool === 'fx' && TABS.fx === 'look' && !panelHidden.fx;
const fiOptObj = () => { const o = S.fireOpt; return { len: o.len, sz: o.sz, c: o.c, sp: o.sp }; };
// the run of frames around i that share this fire: [a, b]
function fiRun(i) {
  const f = S.frames[i]; if (!f || !f.fire) return null; const id = f.fire.id; let a = i, b = i;
  while (a > 0 && S.frames[a - 1].fire && S.frames[a - 1].fire.id === id) a--;
  while (b < S.frames.length - 1 && S.frames[b + 1].fire && S.frames[b + 1].fire.id === id) b++;
  return [a, b];
}
// centre + radius of a layer (the ball picture) in a pose: its box in the root piece's own space, so a spinning ball keeps its size
function fiLayerAt(pose, root) {
  if (!root || root.lh) return null; const q0 = pose && pose[root.id]; if (q0 && q0.h) return null;
  const M = ppMats(pose), inv = mInv(M[root.id]);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of lyrParts(root.id)) {
    const q = pose && pose[p.id]; if ((q && q.h) || !p.c) continue;
    const im = ppImg(p, q), T = mMul(inv, M[p.id]);
    for (const [x, y] of [[im.x, im.y], [im.x + im.c.width, im.y], [im.x, im.y + im.c.height], [im.x + im.c.width, im.y + im.c.height]]) {
      const l = mApply(T, x, y); x0 = Math.min(x0, l.x); y0 = Math.min(y0, l.y); x1 = Math.max(x1, l.x); y1 = Math.max(y1, l.y);
    }
  }
  if (x0 === Infinity) return null;
  const Mr = M[root.id], c = mApply(Mr, (x0 + x1) / 2, (y0 + y1) / 2), k = Math.sqrt(Math.abs(Mr[0] * Mr[3] - Mr[1] * Mr[2])) || 1;
  return { x: c.x, y: c.y, r: Math.min(x1 - x0, y1 - y0) / 2 * k };
}
// where the ball is on frame i at tIn seconds into it (null = hidden there)
function fiAnchor(i, tIn, smooth) {
  const f = S.frames[i], g = f && f.fire; if (!g) return null;
  const root = g.L && ppPart(g.L);
  if (root) {
    let pose;
    if (smooth) { pose = ppPoseAt(i, tIn, S.loop); const lp = ppLipAt(i, tIn); if (lp && lp.mv) pose = ppApplyMv(pose, lp.mv); if (f.lip && f.lip.off) pose = ppApplyOff(pose, f.lip.off); }
    else pose = ppPoseFor(f);
    return fiLayerAt(pose, root);
  }
  return { x: g.x, y: g.y, r: g.r || W * 0.05 };
}
// the trail's middle line: pts[0] = ball centre, going back along the path, exactly Lmax long
function fiSpine(i, tIn, smooth, A, Lmax) {
  const g = S.frames[i].fire, [a, b] = fiRun(i), st = frameStartTimes(), pts = [{ x: A.x, y: A.y }]; let acc = 0;
  const add = q => { if (!q || acc >= Lmax) return; const l = pts[pts.length - 1], d = Math.hypot(q.x - l.x, q.y - l.y); if (d < 0.5) return; if (acc + d > Lmax) { const u = (Lmax - acc) / d; q = { x: l.x + (q.x - l.x) * u, y: l.y + (q.y - l.y) * u }; } pts.push({ x: q.x, y: q.y }); acc += Math.min(d, Lmax - acc); };
  if (g.pts && g.pts.length) {   // ✏️ drawn by hand: the drawn line, moving with the ball
    const k = fiPtsK(g); for (const [x, y] of g.pts) add({ x: A.x + x * k, y: A.y + y * k });
  } else if (smooth && g.L) {   // the in-between poses back in time (1/24 s steps, up to 1.2 s)
    const T = st[i] - st[a] + tIn; let j = i;
    for (let k = 1; k <= 29 && acc < Lmax; k++) { const tau = T - k / 24; if (tau < 0) break; while (j > a && st[j] - st[a] > tau) j--; add(fiAnchor(j, tau - (st[j] - st[a]), true)); }
  } else for (let j = i - 1; j >= a && acc < Lmax; j--) add(fiAnchor(j, 0, false));
  if (acc < Lmax - 0.5) {   // stretch straight back: along the path's end, else away from where the ball goes next, else up (a ball on fire)
    let dx = 0, dy = -1;
    if (pts.length > 1) { const p = pts[pts.length - 1], q = pts[pts.length - 2]; dx = p.x - q.x; dy = p.y - q.y; }
    else if (i < b) { const N = fiAnchor(i + 1, 0, false); if (N && Math.hypot(A.x - N.x, A.y - N.y) > 1) { dx = A.x - N.x; dy = A.y - N.y; } }
    const l = Math.hypot(dx, dy) || 1, e = pts[pts.length - 1], rest = Lmax - acc; pts.push({ x: e.x + dx / l * rest, y: e.y + dy / l * rest });
  }
  // Chaikin: round the corners between frame positions (the ball end stays put)
  let P = pts;
  for (let it = 0; it < 2 && P.length > 2; it++) { const Q = [P[0]]; for (let k = 0; k < P.length - 1; k++) { const p = P[k], q = P[k + 1]; if (k) Q.push({ x: p.x * 0.75 + q.x * 0.25, y: p.y * 0.75 + q.y * 0.25 }); Q.push({ x: p.x * 0.25 + q.x * 0.75, y: p.y * 0.25 + q.y * 0.75 }); } Q.push(P[P.length - 1]); P = Q; }
  return P;
}
// points every `step` px along a polyline, each with the backward direction (tx, ty)
function fiResample(P, step) {
  const cum = [0]; for (let k = 1; k < P.length; k++) cum.push(cum[k - 1] + Math.hypot(P[k].x - P[k - 1].x, P[k].y - P[k - 1].y));
  const L = cum[cum.length - 1], n = clamp(Math.ceil(L / step), 2, 220), out = []; let k = 1;
  for (let m = 0; m <= n; m++) {
    const s = L * m / n; while (k < P.length - 1 && cum[k] < s) k++;
    const p = P[k - 1], q = P[k], seg = (cum[k] - cum[k - 1]) || 1, u = clamp((s - cum[k - 1]) / seg, 0, 1), dx = q.x - p.x, dy = q.y - p.y, dl = Math.hypot(dx, dy) || 1;
    out.push({ x: p.x + dx * u, y: p.y + dy * u, tx: dx / dl, ty: dy / dl, s });
  }
  return { pts: out, L };
}
const fiHash = id => String(id).split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);
// the flames: 4 nested tongue shapes (dark → white-hot, shorter + thinner inside), loose flame drops and sparks flying off the tail
function fiFlames(ctx, sp, R, g, t) {
  const cols = (FI_COLS[g.c] || FI_COLS.fire)[2], sz = g.sz || 1.15, { pts, L } = fiResample(sp, R * 0.12), rnd = slRand(fiHash(g.id));
  const at = s => { const k = clamp(Math.round(s / L * (pts.length - 1)), 0, pts.length - 1); return pts[k]; };
  const LAY = [[1, 1], [0.74, 0.8], [0.5, 0.56], [0.28, 0.32]];
  // loose drops + sparks behind the outer flame
  const drops = [];
  for (let k = 0; k < 9; k++) {
    const ph = (t * (1.1 + rnd() * 0.6) + rnd()) % 1, side = rnd() * 2 - 1, big = rnd();
    const s = L * (0.5 + 0.7 * ph), q = s <= L ? at(s) : (() => { const e = pts[pts.length - 1]; return { x: e.x + e.tx * (s - L), y: e.y + e.ty * (s - L), tx: e.tx, ty: e.ty }; })();
    drops.push({ q, side, ph, r: R * sz * (0.34 - 0.24 * ph) * (0.6 + 0.7 * big), c: big > 0.55 ? cols[0] : cols[1] });
  }
  ctx.save(); ctx.lineJoin = 'round';
  for (const d of drops) {
    const w = R * sz * 0.9 * (1 - d.ph * 0.4), x = d.q.x - d.q.ty * d.side * w, y = d.q.y + d.q.tx * d.side * w;
    ctx.globalAlpha = clamp(1 - d.ph * d.ph, 0, 1); ctx.fillStyle = d.c; ctx.beginPath();
    // a drop: round head toward the ball, pointed tail pointing back
    const a = Math.atan2(d.q.ty, d.q.tx); ctx.arc(x, y, d.r, a + Math.PI / 2, a - Math.PI / 2); ctx.lineTo(x + d.q.tx * d.r * 2.6, y + d.q.ty * d.r * 2.6); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  LAY.forEach(([wk, lk], m) => {
    const Lm = L * lk, lam = R * (1.35 - m * 0.15), spd = 3.2 + m * 0.6, ph0 = m * 1.7 + rnd() * 3, hw0 = R * sz * wk * 1.2;
    const prof = u => u < 0.15 ? 0.8 + 1.33 * u : Math.pow(Math.max(0, 1 - (u - 0.15) / 0.85), 0.6);
    const edge = side => {
      const out = [];
      for (const q of pts) {
        if (q.s > Lm) break;
        const u = q.s / Lm, hw = hw0 * prof(u), v = q.s / lam - t * spd + (side > 0 ? ph0 : ph0 + 0.5), n = Math.floor(v);
        const amp = 0.62 + 0.38 * Math.sin(t * 7.3 + n * 2.31 + side), tg = (1 - Math.sqrt(Math.abs(Math.sin(Math.PI * v)))) * amp * Math.min(1, u * 6 + 0.25);
        const ex = hw * 0.75 * tg, off = hw + ex;
        out.push([q.x - q.ty * side * off + q.tx * ex * 0.9, q.y + q.tx * side * off + q.ty * ex * 0.9]);
      }
      return out;
    };
    const left = edge(1), right = edge(-1), q0 = pts[0], tail = at(Lm), flick = 0.25 + 0.15 * Math.sin(t * 9 + m);
    ctx.beginPath();
    // round front around the ball, then the left edge to the tail tip and back along the right edge
    const a0 = Math.atan2(q0.ty, q0.tx); ctx.arc(q0.x, q0.y, Math.min(hw0 * 0.85, R * 1.03), a0 + Math.PI / 2, a0 + Math.PI * 1.5);
    for (const [x, y] of right) ctx.lineTo(x, y);
    ctx.lineTo(tail.x + tail.tx * R * flick * (2 - m * 0.4), tail.y + tail.ty * R * flick * (2 - m * 0.4));
    for (let k = left.length - 1; k >= 0; k--) ctx.lineTo(left[k][0], left[k][1]);
    ctx.closePath(); ctx.fillStyle = cols[m]; ctx.fill();
  });
  if (g.sp) {   // ✨ sparks: little bright dots with a short streak, flying back and out
    for (let k = 0; k < 12; k++) {
      const ph = (t * (0.9 + rnd() * 0.9) + rnd()) % 1, side = rnd() * 2 - 1, s = L * (0.15 + 0.95 * ph), q = at(Math.min(s, L));
      const w = R * sz * (0.6 + 1.1 * ph) * side, x = q.x - q.ty * w + q.tx * Math.max(0, s - L), y = q.y + q.tx * w + q.ty * Math.max(0, s - L), r = R * (0.07 - 0.04 * ph);
      ctx.globalAlpha = clamp(1.2 - ph * 1.2, 0, 1); ctx.strokeStyle = cols[2]; ctx.lineWidth = r; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + q.tx * r * 4, y + q.ty * r * 4); ctx.stroke();
      ctx.fillStyle = cols[3]; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
// frame i at tIn seconds (smooth = 🌊 in-between poses of a followed layer), on top of the picture, inside the camera
function drawFireTop(ctx, f, i, tIn, smooth, still) {   // still = editing screen: the trail at full length (no grow-in)
  const g = f && f.fire; if (!g || !fiRun(i)) return;
  const A = fiAnchor(i, tIn || 0, smooth); if (!A || !(A.r > 1)) return;
  const [a] = fiRun(i), st = frameStartTimes(), t = st[i] - st[a] + (tIn || 0);
  const Lmax = (g.pts && g.pts.length ? fiPtsLen(g) : A.r * (g.len || 11)) * (still ? 1 : clamp(0.35 + t / 0.2, 0, 1)), sp = fiSpine(i, tIn || 0, smooth, A, Lmax);
  ctx.save();
  // a hole where the ball is: the flames show only round its back and sides
  ctx.beginPath(); ctx.rect(-W, -H, W * 3, H * 3); ctx.arc(A.x, A.y, A.r * 0.97, 0, Math.PI * 2); ctx.clip('evenodd');
  fiFlames(ctx, sp, A.r, g, t + fiHash(g.id) % 7);
  ctx.restore();
}
// the frames to give a fire: the run of this frame
const fiRunIdx = () => { const r = fiRun(S.cur); if (!r) return []; const out = []; for (let i = r[0]; i <= r[1]; i++) out.push(i); return out; };
function fiSetFrames(idx, mk) {
  for (const i of idx) { const f = S.frames[i], v = mk(f, i); if (v) f.fire = v; else delete f.fire; f.ver++; f.playKey = ''; }
  scheduleSave(); fiSync(); requestRender();
}
// a 🔥 sound on the first frame (one per run)
function fiSound(frame) {
  if (!S.fireOpt.snd || !frame) return;
  S.audio = S.audio || {}; S.audio.sfx = S.audio.sfx || []; S.audio.sfx.push({ id: newId(), frameId: frame.id, kind: 'fire', vol: 0.8 }); updateWaves();
}
// 🎯 Theo layer đang chọn: the fire follows the selected layer (a ball picture) on the N frames from here / the selected frames
function fiFollowLayer() {
  const roots = ppRoots();
  if (!roots.length) { toast('Chưa có layer nào: thêm hình quả bóng thành layer (🎨 Kho hình → 🗂 Layer mới, hoặc Nhập ảnh) rồi cho nó bay', 4500); return; }
  const s = ppPart(ppSel), rid = s ? (ppCharOf(s) || s.id) : roots.length === 1 ? roots[0].id : null;
  if (!rid) { toast('Chọn layer quả bóng trước: công cụ Ghép rồi chạm vào bóng (hoặc chọn trong 🗂 Layer)', 4000); return; }
  const idx = lkIdx(), id = newId(), o = fiOptObj(), root = ppPart(rid); let last = { x: W / 2, y: H / 2, r: W * 0.05 };
  fiSetFrames(idx, f => { const A = fiLayerAt(ppPoseFor0(f), root); if (A) last = A; return { ...o, id, L: rid, x: Math.round(last.x), y: Math.round(last.y), r: Math.round(last.r) }; });
  fiSound(S.frames[idx[0]]);
  toast(`🔥 Lửa bám theo "${lyrName(root)}" ở frame ${idx[0] + 1}–${idx[idx.length - 1] + 1} — bấm ▶ Xem thử. Dời layer thì lửa đi theo`, 4500);
}
// 👆 Chạm vào bóng từng frame (a ball drawn by hand): tap the ball's middle (drag out to its edge = its size), the next frame comes up
function fiTapToggle() {
  if (fiTap) { fiTap = null; fiSync(); requestRender(); return; }
  const f = curFrame(), prev = S.frames[S.cur - 1], g = (f && f.fire && !f.fire.L && f.fire) || (prev && prev.fire && !prev.fire.L && prev.fire);
  fiTap = { id: g ? g.id : newId(), r: g ? g.r : Math.round(W * 0.05), n: 0 };
  fiSync(); requestRender(); toast('👆 Chạm vào giữa quả bóng (kéo ra tới mép bóng để đặt cỡ). Xong frame này thì tự sang frame sau', 4000);
}
function fiDrawToggle() {
  fiDrawOn = !fiDrawOn; if (fiDrawOn) fiTap = null; fiSync(); requestRender();
  if (fiDrawOn) toast('✏️ Đặt bút lên quả bóng rồi kéo về phía đuôi lửa (vẽ cong cũng được)', 4000);
}
// the drag is done: the line from the ball becomes the trail of this frame's fire run (each frame keeps its own ball spot),
// or, no fire here yet, a new fire on the N frames from here with the ball where the drag started
function fiDrawEnd(a) {
  fiDrawOn = false;
  const P = a.pts, p0 = P[0], f = curFrame(), run = fiRunIdx();
  let L = 0; for (let k = 1; k < P.length; k++) L += Math.hypot(P[k].x - P[k - 1].x, P[k].y - P[k - 1].y);
  const r0 = f.fire ? (fiAnchor(S.cur, 0, false) || f.fire).r : Math.round(ballR());
  if (L < r0 * 1.5) { fiSync(); requestRender(); toast('Vệt ngắn quá: đặt bút lên bóng rồi kéo dài hơn về phía đuôi lửa', 3000); return; }
  // every ~r/2 along the line, as offsets from where it started (≤ 40 points)
  const step = Math.max(L / 40, r0 * 0.5), out = []; let acc = 0, next = step;
  for (let k = 1; k < P.length; k++) {
    const p = P[k - 1], q = P[k], d = Math.hypot(q.x - p.x, q.y - p.y);
    while (d > 0 && acc + d >= next) { const u = (next - acc) / d; out.push([Math.round(p.x + (q.x - p.x) * u - p0.x), Math.round(p.y + (q.y - p.y) * u - p0.y)]); next += step; }
    acc += d;
  }
  const e = P[P.length - 1]; out.push([Math.round(e.x - p0.x), Math.round(e.y - p0.y)]);
  if (run.length) {
    const A = fiAnchor(S.cur, 0, false), near = A && Math.hypot(A.x - p0.x, A.y - p0.y) < A.r * 2.5;
    fiSetFrames(run, q => ({ ...q.fire, pts: out, pl: q.fire.len || 11, ...(near || q.fire.L ? {} : { x: Math.round(p0.x), y: Math.round(p0.y) }) }));
    toast(`🔥 Đã đổi hướng vệt lửa ở frame ${run[0] + 1}–${run[run.length - 1] + 1} — bấm ↩ Theo đường bay để về như cũ`, 3500); return;
  }
  const idx = lkIdx(), id = newId(), o = fiOptObj();
  fiSetFrames(idx, () => ({ ...o, id, x: Math.round(p0.x), y: Math.round(p0.y), r: r0, pts: out, pl: o.len }));
  fiSound(S.frames[idx[0]]);
  toast(`🔥 Vệt lửa ở frame ${idx[0] + 1}–${idx[idx.length - 1] + 1} — bấm ▶ Xem thử. Vẽ lại để đổi hướng`, 3500);
}
// ↩ Theo đường bay: forget the drawn line, the trail follows where the ball went again
function fiAuto() { const idx = fiRunIdx(); if (!idx.length) return; fiSetFrames(idx, q => { const v = { ...q.fire }; delete v.pts; delete v.pl; return v; }); toast('🔥 Vệt lửa lại đi theo đường bóng bay', 2200); }
function fiStart(p, base) {
  if (fiDrawOn) { action = { ...base, kind: 'fitap', draw: true, pts: [p] }; requestRender(); return true; }
  if (!fiTap) return false; action = { ...base, kind: 'fitap', p0: p, r: 0 }; requestRender(); return true; }
function fiMove(p) { const a = action; if (a.draw) { const l = a.pts[a.pts.length - 1]; if (Math.hypot(p.x - l.x, p.y - l.y) > 3) a.pts.push(p); requestRender(); return; } a.r = Math.hypot(p.x - a.p0.x, p.y - a.p0.y); requestRender(); }
async function fiEnd() {
  const a = action; action = null; if (a.draw) { fiDrawEnd(a); return; } if (!fiTap) return;
  if (a.r >= W * 0.012) fiTap.r = Math.round(a.r);
  const f = curFrame(), first = !fiTap.n++;
  f.fire = { ...fiOptObj(), id: fiTap.id, x: Math.round(a.p0.x), y: Math.round(a.p0.y), r: fiTap.r }; f.ver++; f.playKey = '';
  if (first && !(S.frames[S.cur - 1] && S.frames[S.cur - 1].fire && S.frames[S.cur - 1].fire.id === fiTap.id)) fiSound(f);
  scheduleSave();
  if (S.cur < S.frames.length - 1) { await selectFrame(S.cur + 1); toast(`🔥 Xong frame ${S.cur} — chạm vào bóng ở frame ${S.cur + 1} (bấm 👆 lần nữa để thôi)`, 2600); }
  else { fiTap = null; toast('🔥 Xong tới frame cuối — bấm ▶ Xem thử', 3000); }
  fiSync(); requestRender();
}
// change one option: kept for next time + applied to the fire of this frame's run
function fiOption(k, v) {
  S.fireOpt = { ...S.fireOpt, [k]: v }; saveSettings();
  const f = curFrame(); if (f && f.fire && k !== 'snd') fiSetFrames(fiRunIdx(), q => ({ ...q.fire, [k]: v })); else fiSync();
}
function fiOff() { const idx = fiRunIdx(); fiTap = null; fiDrawOn = false; if (!idx.length) { fiSync(); return; } fiSetFrames(idx, () => null); toast(`Đã tắt vệt lửa ở ${idx.length} frame`, 2000); }
// editing screen (tab Hiệu ứng): where the ball is on each frame of the run, the tap being dragged
function renderFireMarks(c, f, px) {
  if (!fiOn()) return;
  c.save(); c.lineWidth = 2.5 * px; c.strokeStyle = '#ff7b14'; c.fillStyle = '#ff7b14';
  if (action && action.kind === 'fitap' && action.draw) { const P = action.pts; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 5 * px; c.setLineDash([12 * px, 7 * px]); c.beginPath(); P.forEach((q, k) => k ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(P[0].x, P[0].y, 9 * px, 0, Math.PI * 2); c.fill(); c.restore(); return; }
  if (action && action.kind === 'fitap') { const a = action, r = a.r >= W * 0.012 ? a.r : fiTap ? fiTap.r : W * 0.05; c.setLineDash([10 * px, 6 * px]); c.beginPath(); c.arc(a.p0.x, a.p0.y, r, 0, Math.PI * 2); c.stroke(); c.restore(); return; }
  const run = fiRun(S.cur);
  if (run) {
    const P = []; for (let i = run[0]; i <= run[1]; i++) { const A = fiAnchor(i, 0, false); if (A) P.push([A, i === S.cur]); }
    c.globalAlpha = 0.7; c.setLineDash([8 * px, 6 * px]); c.beginPath(); P.forEach(([A], k) => k ? c.lineTo(A.x, A.y) : c.moveTo(A.x, A.y)); c.stroke(); c.setLineDash([]);
    for (const [A, me] of P) { c.beginPath(); c.arc(A.x, A.y, (me ? 7 : 5) * px, 0, Math.PI * 2); c.fill(); }
    const A = P.find(q => q[1]); if (A) { c.globalAlpha = 1; c.setLineDash([10 * px, 6 * px]); c.beginPath(); c.arc(A[0].x, A[0].y, A[0].r, 0, Math.PI * 2); c.stroke(); }
  }
  c.restore();
}
function fiSync() {
  if (!$('#fiStat')) return;
  const f = curFrame(), g = f && f.fire, o = g || S.fireOpt;
  const on = (sel, key, val) => document.querySelectorAll(sel).forEach(b => b.classList.toggle('on', String(b.dataset[key]) === String(val)));
  on('[data-fic]', 'fic', o.c); on('[data-fil]', 'fil', o.len); on('[data-fis]', 'fis', o.sz);
  $('#fiSp').classList.toggle('on', !!o.sp); $('#fiSnd').classList.toggle('on', !!S.fireOpt.snd); $('#fiTap').classList.toggle('on', !!fiTap); $('#fiDraw').classList.toggle('on', fiDrawOn); $('#fiAuto').style.display = g && g.pts ? '' : 'none';
  const r = g && fiRun(S.cur), root = g && g.L && ppPart(g.L);
  $('#fiStat').textContent = fiDrawOn ? '✏️ Đặt bút lên quả bóng rồi kéo về phía đuôi lửa' : fiTap ? `👆 Chạm vào giữa quả bóng ở frame ${S.cur + 1} (kéo ra mép bóng = cỡ bóng)`
    : r ? `🔥 Vệt lửa ở frame ${r[0] + 1}–${r[1] + 1}${root ? ` · bám theo "${lyrName(root)}"` : ''} · đổi màu / dài / cỡ là áp cho cả đoạn`
    : 'Chưa có lửa ở frame này: ⚽ bóng bay bằng Đường bay thì bật 🔥 Lửa ở tab ⚡ Combo; bóng là layer thì chọn nó rồi bấm 🎯; hoặc bấm ✏️ rồi kéo từ quả bóng ra phía sau';
}
// wiring of the 🔥 rows in tab 🌈 Hiệu ứng
$('#fiCB').innerHTML = Object.entries(FI_COLS).map(([k, d]) => `<button class="chip small" data-fic="${k}">${d[0]} ${d[1]}</button>`).join('');
$('#fiLB').innerHTML = FI_LENS.map(([v, l]) => `<button class="chip small" data-fil="${v}">${l}</button>`).join('');
$('#fiSB').innerHTML = FI_SIZES.map(([v, l]) => `<button class="chip small" data-fis="${v}">${l}</button>`).join('');
$('#fxbar').addEventListener('click', e => {
  const b = e.target.closest('[data-fic],[data-fil],[data-fis]'); if (!b) return; const d = b.dataset;
  if (d.fic) fiOption('c', d.fic); else if (d.fil) fiOption('len', +d.fil); else if (d.fis) fiOption('sz', +d.fis);
});
$('#fiLayer').addEventListener('click', fiFollowLayer);
$('#fiTap').addEventListener('click', () => { fiDrawOn = false; fiTapToggle(); });
$('#fiDraw').addEventListener('click', fiDrawToggle);
$('#fiAuto').addEventListener('click', fiAuto);
$('#fiOff').addEventListener('click', fiOff);
$('#fiSp').addEventListener('click', () => { const f = curFrame(); fiOption('sp', (f.fire || S.fireOpt).sp ? 0 : 1); });
$('#fiSnd').addEventListener('click', () => fiOption('snd', S.fireOpt.snd ? 0 : 1));
