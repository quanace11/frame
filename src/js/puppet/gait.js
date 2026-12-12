/* ===== 🚶 Bước đi chân chạm đất (walk / run cycle with planted feet) =====
   The old walk swung the legs like pendulums while the body slid across the screen, so the feet skated. Here every frame
   of the cycle is worked out like an animator's walk: the foot on the ground stays put while the body passes over it
   (it moves back under the hip exactly as fast as the character moves forward), the other foot lifts and swings forward,
   the knee bends forward (2-bone IK: thigh + shin), the hip dips when the legs are apart (contact) and rises when they
   pass, arms swing against the legs. Needs a character with thigh + shin pieces on both sides (roles legL/shinL/legR/shinR);
   otherwise the old swing is used. `gaitStep(kind, H)` = how far the character moves per frame, so 🚶 walks keep the feet
   from sliding. --- */
const GAIT = {
  walk: { cyc: 12, dur: 83, stride: 0.42, stance: 0.6, lift: 0.1, arm: 20, fore: 14, lean: 2, bounce: 0 },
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
function gaitStep(kind, G) { const K = GAIT[kind] || GAIT.walk; G = G || gaitLegs(); if (!G) return null; return 2 * K.stride * gaitLen(G) / K.cyc; }
const gaitWrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
// IK: the thigh / shin turns (degrees, shin relative to thigh) that put the sole at T with the hip at Hp, knee towards dir
function gaitIK(leg, Hp, T, dir) {
  const dx = T.x - Hp.x, dy = T.y - Hp.y, l1 = leg.l1, l2 = leg.l2;
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.5, (l1 + l2) * 0.9995);
  const al = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), ph = Math.atan2(dy, dx);
  const t1 = ph - dir * al, K = { x: Hp.x + l1 * Math.cos(t1), y: Hp.y + l1 * Math.sin(t1) }, t2 = Math.atan2(T.y - K.y, T.x - K.x);
  const r1 = gaitWrap(t1 - leg.a1), r2 = gaitWrap((t2 - leg.a2) - (t1 - leg.a1));
  return [r1 / DEG, r2 / DEG];
}
// one frame of the cycle: k of n, dir = 1 facing right / -1 left (in the character's own, unflipped pixels).
// Returns the pose P (a copy of base) or null when the character has no two-piece legs.
function gaitPose(kind, k, n, base, dir) {
  const G = gaitLegs(); if (!G) return null;
  const K = GAIT[kind] || GAIT.walk, len = gaitLen(G), step = 2 * K.stride * len / n, a = step * n * K.stance / 2;
  const P = ppClone(base), tor = ppByRole('torso'), q = id => (P[id] = P[id] || {});
  const lift = K.lift * len;
  // each foot keeps its own rest spot as its lane + ground line: in a 3/4 drawing the far foot stands higher, so it
  // passes behind the near one instead of both being forced onto one ground (that made one step a lunge, the next a cross)
  const feet = {}, ph0 = k / n;
  for (const [side, off] of [['L', 0], ['R', 0.5]]) {
    const leg = G[side], p = (ph0 + off) % 1;
    let x, y = 0, down = false;
    if (p < K.stance) { x = a - 2 * a * p / K.stance; down = true; }
    else { const u = (p - K.stance) / (1 - K.stance), e = 0.5 - 0.5 * Math.cos(Math.PI * u); x = -a + 2 * a * e; y = lift * Math.sin(Math.PI * u); }
    feet[side] = { x: leg.foot.x + dir * x, y: leg.foot.y - y, down, xr: x };
  }
  // the hip goes as high as the planted leg(s) allow (a little under full reach): low at contact, high when the legs pass
  let drop = 0;
  for (const side of ['L', 'R']) {
    const f = feet[side], leg = G[side]; if (!f.down && kind !== 'run') continue;
    const reach = (leg.l1 + leg.l2) * 0.985, dx = f.x - leg.hip.x, need = leg.foot.y - leg.hip.y - Math.sqrt(Math.max(0, reach * reach - dx * dx));
    if (f.down) drop = Math.max(drop, need);
  }
  if (K.bounce) drop -= K.bounce * len * Math.max(0, Math.sin(2 * Math.PI * (ph0 * 2 % 1)));   // run: up in the air between steps
  const lean = dir * K.lean;
  if (tor) { const t = q(tor.id), sy = t.sy == null ? 1 : t.sy; t.dy = ((base[tor.id] && base[tor.id].dy) || 0) + drop * sy; t.r = ((base[tor.id] && base[tor.id].r) || 0) + lean; }
  for (const side of ['L', 'R']) {
    const leg = G[side], f = feet[side], Hp = { x: leg.hip.x, y: leg.hip.y + drop };
    const [r1, r2] = gaitIK(leg, Hp, f, dir);
    q(leg.th.id).r = r1 - lean; q(leg.sh.id).r = r2;
  }
  // arms against the legs; forearms a little bent, more when the arm swings forward
  const sw = Math.sin(2 * Math.PI * ph0), arm = (role, v) => { const p = ppByRole(role); if (p) { const t = q(p.id); t.r = ((base[p.id] && base[p.id].r) || 0) + v; } };
  arm('armL', -dir * K.arm * sw); arm('armR', dir * K.arm * sw);
  arm('foreL', -dir * (K.fore * 0.6 + K.fore * 0.4 * Math.max(0, -sw))); arm('foreR', -dir * (K.fore * 0.6 + K.fore * 0.4 * Math.max(0, sw)));
  arm('head', -lean * 0.6 + 1.5 * Math.sin(4 * Math.PI * ph0));
  return P;
}
