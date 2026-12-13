/* ===== 🚶 Bước đi chân chạm đất (walk / run cycle with planted feet) =====
   The old walk swung the legs like pendulums while the body slid across the screen, so the feet skated. Here every frame
   of the cycle is worked out like an animator's walk: the foot on the ground stays put while the body passes over it
   (it moves back under the hip exactly as fast as the character moves forward), the other foot lifts and swings forward,
   the knee bends forward (2-bone IK: thigh + shin), the hip dips when the legs are apart (contact) and rises when they
   pass, arms swing against the legs. Needs a character with thigh + shin pieces on both sides (roles legL/shinL/legR/shinR);
   otherwise the old swing is used. `gaitStep(kind, H)` = how far the character moves per frame, so 🚶 walks keep the feet
   from sliding. --- */
const GAIT = {
  walk: { cyc: 12, dur: 83, stride: 0.42, stance: 0.6, lift: 0.1, arm: 15, fore: 8, lean: 2, bounce: 0 },
  run: { cyc: 8, dur: 62, stride: 0.8, stance: 0.4, lift: 0.22, arm: 28, fore: 55, lean: 8, bounce: 0.05 }
};
// the leg chain of one side in the rest pose: hip pivot, knee pivot, sole point and the two lengths
function gaitLeg(side) {
  const th = ppByRole('leg' + side), sh = ppByRole('shin' + side);
  if (!th || !sh || sh.parent !== th.id) return null;
  const hip = { x: th.px, y: th.py }, knee = { x: sh.px, y: sh.py };
  // sole: the lowest drawn point of the shin piece (the shoe), not its tip (the toe can stick out sideways)
  let foot = sh.tip ? { x: sh.tip.x, y: sh.tip.y } : { x: knee.x, y: knee.y + 1 };
  if (sh.c) { const a = rsAlpha(sh.c), w = sh.c.width, h = sh.c.height; outer: for (let y = h - 1; y >= 0; y--) { let s = 0, k = 0; for (let x = 0; x < w; x++) if (a[y * w + x] > 60) { s += x; k++; } if (k > 2) { foot = { x: sh.ox + s / k, y: sh.oy + y }; break outer; } } }
  const l1 = Math.hypot(knee.x - hip.x, knee.y - hip.y), l2 = Math.hypot(foot.x - knee.x, foot.y - knee.y);
  if (l1 < 2 || l2 < 2) return null;
  return { th, sh, hip, knee, foot, l1, l2, a1: Math.atan2(knee.y - hip.y, knee.x - hip.x), a2: Math.atan2(foot.y - knee.y, foot.x - knee.x) };
}
function gaitLegs() { const L = gaitLeg('L'), R = gaitLeg('R'); return L && R ? { L, R } : null; }
// leg length (hip → sole) in the character's rest pixels
function gaitLen(G) { return (G.L.l1 + G.L.l2 + G.R.l1 + G.R.l2) / 2; }
// pixels the character travels per frame (rest scale) so the planted foot does not slide
function gaitStep(kind, G) { const K = GAIT[kind] || GAIT.walk; G = G || gaitLegs(); if (!G) return null; return 2 * K.stride * gaitLen(G) * Math.sin(gaitView(G).phi) / K.cyc; }
const gaitWrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/* --- which way the drawing faces. A 3/4 drawing (face turned to one side, both legs seen from the front) must step along
   the way it faces: the legs swing towards / away from the camera (shorter on screen), not sideways in the picture plane
   (that read as a crab / zombie walk), and it must face the way it walks (walking right while facing left = backwards).
   facing: -1 left / 1 right / 0 straight at us (from where the skin of the face sits inside the head piece);
   phi: angle between the walking direction and the camera axis (90° = side view, the legs swing in the picture). --- */
SETTINGS_KEYS.push('walkView'); S.walkView = S.walkView || 'auto';
const gaitViewC = new WeakMap();
let gaitFlip = false;   // set by ppWalk while it writes poses of a mirrored (fl) character
function gaitFacing() {
  const hd = ppByRole('head'); if (!hd || !hd.c) return 0;
  const k = hd.c.width + ':' + hd.c.height, o = gaitViewC.get(hd); if (o && o.k === k) return o.f;
  const w = hd.c.width, h = hd.c.height, d = hd.c.getContext('2d').getImageData(0, 0, w, h).data;
  // the face skin and the chin sit towards the side the head turns to (the ear and the back of the hair go the other way)
  let sa = 0, na = 0, ss = 0, ns = 0, x0 = w, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] < 128) continue; sa += x; na++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y > y1) y1 = y; if (raSkin(d[i], d[i + 1], d[i + 2])) { ss += x; ns++; } }
  let f = 0;
  if (na && ns > na * 0.08) {
    let cs = 0, cn = 0; const yc = y1 - 0.1 * h;
    for (let y = Math.max(0, Math.floor(yc)); y <= y1; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] >= 128) { cs += x; cn++; }
    const bw = Math.max(1, x1 - x0), mid = (x0 + x1) / 2, off = ((ss / ns - sa / na) + (cn ? cs / cn - mid : 0)) / 2 / bw;
    f = off < -0.02 ? -1 : off > 0.02 ? 1 : 0;
  }
  gaitViewC.set(hd, { k, f }); return f;
}
function gaitView(G) {
  G = G || gaitLegs(); const v = S.walkView;
  if (v === 'q34L' || v === 'q34R') return { phi: Math.PI / 4, side: false, facing: v === 'q34L' ? -1 : 1 };
  // side view = the two feet stand on top of each other; legs apart side by side = drawn from the front / 3/4
  const side = v === 'side' || (G && Math.abs(G.R.foot.x - G.L.foot.x) < 0.12 * gaitLen(G));
  return { phi: side ? Math.PI / 2 : Math.PI / 4, side, facing: v === 'side' || side ? 0 : gaitFacing() };
}
// 3D 2-bone IK: knee bends towards b3 (the walking direction); returns the projected knee
function gaitIK3(l1, l2, H, F, b3) {
  const v = [F[0] - H[0], F[1] - H[1], F[2] - H[2]], D0 = Math.hypot(v[0], v[1], v[2]) || 1, D = clamp(D0, Math.abs(l1 - l2) + 0.5, (l1 + l2) * 0.9995);
  const u = v.map(c => c / D0), bd = b3[0] * u[0] + b3[1] * u[1] + b3[2] * u[2];
  let b = [b3[0] - bd * u[0], b3[1] - bd * u[1], b3[2] - bd * u[2]]; const bl = Math.hypot(b[0], b[1], b[2]) || 1; b = b.map(c => c / bl);
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  return [H[0] + u[0] * x + b[0] * hh, H[1] + u[1] * x + b[1] * hh, H[2] + u[2] * x + b[2] * hh];
}
// a piece whose rest bone (pivot → end, picture pixels) should point along the screen vector t: turn + stretch, measured
// against the character (`ws`: not added to the parent's turn, so a shortened thigh does not squash the shin sideways)
function gaitAim(q, rest, t) {
  const lr = Math.hypot(rest.x, rest.y) || 1, lt = Math.hypot(t.x, t.y);
  q.r = gaitWrap(Math.atan2(t.y, t.x) - Math.atan2(rest.y, rest.x)) / DEG; q.sy = clamp(lt / lr, 0.35, 1.15); q.ws = 1;
}
// one frame of the cycle: k of n, dir = 1 walking right / -1 left (in the character's own, unflipped pixels).
// Returns the pose P (a copy of base) or null when the character has no two-piece legs.
function gaitPose(kind, k, n, base, dir) {
  const G = gaitLegs(); if (!G) return null;
  const V = gaitView(G), sn = Math.sin(V.phi), cs = Math.cos(V.phi), fw = [dir * sn, 0, cs];   // forward in 3D (x right, y down, z towards us)
  const K = GAIT[kind] || GAIT.walk, len = gaitLen(G), a = K.stride * len * K.stance;
  const P = ppClone(base), tor = ppByRole('torso'), q = id => (P[id] = P[id] || {});
  const lift = K.lift * len, feet = {}, ph0 = k / n;
  // each foot keeps its own rest spot as its lane + ground line (in a 3/4 drawing the far foot stands higher)
  for (const [side, off] of [['L', 0], ['R', 0.5]]) {
    const leg = G[side], p = (ph0 + off) % 1;
    let u, y = 0, down = false;   // u = how far ahead along the walking direction
    if (p < K.stance) { u = a - 2 * a * p / K.stance; down = true; }
    else { const t = (p - K.stance) / (1 - K.stance), e = 0.5 - 0.5 * Math.cos(Math.PI * t); u = -a + 2 * a * e; y = lift * Math.sin(Math.PI * t); }
    feet[side] = { F: [leg.foot.x + fw[0] * u, leg.foot.y - y, fw[2] * u], down };
  }
  // the hip goes as high as the planted leg(s) allow (a little under full reach): low at contact, high when the legs pass
  let drop = 0;
  for (const side of ['L', 'R']) {
    const f = feet[side], leg = G[side]; if (!f.down) continue;
    const reach = (leg.l1 + leg.l2) * 0.985, dx = f.F[0] - leg.hip.x, dz = f.F[2];
    drop = Math.max(drop, leg.foot.y - leg.hip.y - Math.sqrt(Math.max(0, reach * reach - dx * dx - dz * dz)));
  }
  if (K.bounce) drop -= K.bounce * len * Math.max(0, Math.sin(2 * Math.PI * (ph0 * 2 % 1)));   // run: up in the air between steps
  // the root piece turns in screen space (its own flip comes after the turn), so a flipped root leans the other way
  const lean = dir * K.lean * sn * (tor && !tor.parent && gaitFlip ? -1 : 1);
  if (tor) { const t = q(tor.id), sy = t.sy == null ? 1 : t.sy; t.dy = ((base[tor.id] && base[tor.id].dy) || 0) + drop * sy; t.r = ((base[tor.id] && base[tor.id].r) || 0) + lean; }
  for (const side of ['L', 'R']) {
    const leg = G[side], F = feet[side].F, H = [leg.hip.x, leg.hip.y + drop, 0], Kn = gaitIK3(leg.l1, leg.l2, H, F, fw);
    gaitAim(q(leg.th.id), { x: leg.knee.x - leg.hip.x, y: leg.knee.y - leg.hip.y }, { x: Kn[0] - H[0], y: Kn[1] - H[1] });
    gaitAim(q(leg.sh.id), { x: leg.foot.x - leg.knee.x, y: leg.foot.y - leg.knee.y }, { x: F[0] - Kn[0], y: F[1] - Kn[1] });
  }
  // arms swing forward / back along the walking direction against the legs (seen shorter in a 3/4 view), forearm bent forward
  const sw = Math.cos(2 * Math.PI * ph0);
  for (const [s, sg] of [['L', -1], ['R', 1]]) {
    const ar = ppByRole('arm' + s), fo = ppByRole('fore' + s); if (!ar) continue;
    const th = sg * K.arm * sw * DEG, rest = { x: (ar.tip ? ar.tip.x : ar.px) - ar.px, y: (ar.tip ? ar.tip.y : ar.py + 1) - ar.py };
    const swing = (v, ang) => ({ x: v.x + v.y * Math.sin(ang) * fw[0], y: v.y * Math.cos(ang) });
    gaitAim(q(ar.id), rest, swing(rest, th));
    if (fo) {
      const bend = (K.fore * 0.6 + K.fore * 0.4 * Math.max(0, sg * sw)) * DEG, fr = { x: (fo.tip ? fo.tip.x : fo.px) - fo.px, y: (fo.tip ? fo.tip.y : fo.py + 1) - fo.py };
      gaitAim(q(fo.id), fr, swing(fr, th + bend));
    }
  }
  { const hd = ppByRole('head'); if (hd) { const t = q(hd.id); t.r = ((base[hd.id] && base[hd.id].r) || 0) - lean * 0.6 + 1.5 * Math.sin(4 * Math.PI * ph0); } }
  return P;
}
