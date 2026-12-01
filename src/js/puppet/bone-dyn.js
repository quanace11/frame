/* ===== 🌀 Lắc theo (like Moho's bone dynamics): hair, a tail, ears, a coat flap swing behind the motion =====
   A bone with `dy` (0..1, set in ✏️ Xưởng vẽ xương → 🦴 Xương, on p.sk.b, so 🦴 Xương mềm pictures can use it too) is a damped
   spring on top of its posed angle: it lags when its parent bone (or the whole character) turns, and swings when the
   character moves or stops (its head point accelerates). Computed from FILM TIME, never stored: the last 1.2 s of the
   character's motion are replayed (ppPoseAt + 〰 Đường đi) at 30 steps a second, so editing, ▶ Phát and export all agree.
   The frame being drawn: dynAt (set by ppLiveOver while playing smoothly / exporting) or the frame whose pose object it is. */
let dynAt = null;
const dynHas = p => skBones(p).some(b => b.dy > 0);
function dynWhen(pose) { if (dynAt) return dynAt; const i = S.frames.findIndex(f => f.pp === pose); return i < 0 ? null : { i, tIn: 0 }; }
function dynPoseAt(T) {   // pose of every part at film time T (seconds)
  let t = 0; const n = S.frames.length;
  for (let k = 0; k < n; k++) {
    const d = Math.max(1, S.frames[k].dur) / 1000;
    if (T < t + d || k === n - 1) { const tIn = clamp(T - t, 0, d); let P = ppPoseAt(k, tIn, false) || {}; const lp = ppLipAt(k, tIn); if (lp && lp.mv) P = ppApplyMv(P, lp.mv); return P; }
    t += d;
  }
  return null;
}
// {boneId: angle with the swing} for the bones of p that swing, at frame w.i + w.tIn s; q = the pose drawn now
function dynOffsets(p, w, q) {
  const bones = skBones(p).filter(b => b.dy > 0); if (!bones.length || !S.frames[w.i]) return null;
  let T = w.tIn; for (let k = 0; k < w.i; k++) T += Math.max(1, S.frames[k].dur) / 1000;
  const dt = 1 / 30, N = 36, by = skById(p), st = {};
  for (const b of bones) st[b.id] = { off: 0, v: 0, tg: null, tv: null, h: null, hv: null };
  for (let s = Math.min(N, Math.floor(T / dt + 1e-6)); s >= 0; s--) {
    const P = dynPoseAt(T - s * dt), Q = P && P[p.id]; if (!Q) continue;
    const M = ppMats(P)[p.id], base = (Q.b) || {}, ang = { ...base };
    for (const b of bones) ang[b.id] = (ang[b.id] || 0) + st[b.id].off;
    const BM = skMats(p, ang), flip = M[0] * M[3] - M[1] * M[2] < 0 ? -1 : 1;
    for (const b of bones) {
      const o = st[b.id], MP = b.par && by[b.par] ? mMul(M, BM[b.par]) : M;
      const tg = flip * Math.atan2(MP[1], MP[0]) / DEG + (base[b.id] || 0), h = mApply(MP, b.x, b.y), sc = Math.hypot(MP[0], MP[1]) || 1, len = Math.max(8, Math.hypot(b.ex - b.x, b.ey - b.y) * sc);
      if (o.tg == null) { o.tg = tg; o.h = h; continue; }
      const tv = skDegWrap(tg - o.tg) / dt, hv = { x: (h.x - o.h.x) / dt, y: (h.y - o.h.y) / dt };
      let acc = 0;
      if (o.tv != null) {
        const ta = (tv - o.tv) / dt, ha = { x: (hv.x - o.hv.x) / dt, y: (hv.y - o.hv.y) / dt };
        const dir = (flip * Math.atan2(MP[1], MP[0]) / DEG + flip * Math.atan2(b.ey - b.y, b.ex - b.x) / DEG + (base[b.id] || 0) + o.off) * DEG;
        const perp = ha.x * -Math.sin(dir) + ha.y * Math.cos(dir);
        acc = -ta - 0.4 * flip * perp / len / DEG;   // 0.4: a drawn character feels better a bit stiffer than real hair
      }
      const f = 4.2 - 2.8 * b.dy, om = 2 * Math.PI * f, z = 0.18 + 0.12 * (1 - b.dy);
      acc += -om * om * o.off - 2 * z * om * o.v;
      o.v += acc * dt; o.off = clamp(o.off + o.v * dt, -60, 60); if (Math.abs(o.off) >= 60) o.v = 0;
      o.tg = tg; o.tv = tv; o.h = h; o.hv = hv;
    }
  }
  const cur = (q && q.b) || {}, out = {}; let any = false;
  for (const b of bones) { const v = st[b.id].off; if (Math.abs(v) > 0.05) any = true; out[b.id] = (cur[b.id] || 0) + v; }
  return any ? out : null;
}
