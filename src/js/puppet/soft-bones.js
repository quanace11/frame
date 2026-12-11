/* ===== 🦴 Xương mềm trên 1 ảnh (bones that bend ONE picture, like Moho / Spine meshes) =====
   Cắt ảnh thành mảnh rời thì gập tay là hở / xé ở khớp. Ở đây ảnh nhân vật giữ NGUYÊN 1 khối: đặt xương lên ảnh
   (🪄 Tự đặt xương người, hoặc ✎ Đặt xương bằng tay), app phủ 1 lưới lên ảnh và gắn mỗi đỉnh lưới vào xương gần nhất
   (đi BÊN TRONG hình, qua nét viền tối thì xa hơn, nên tay sát người không kéo theo bụng). Gần khớp thì đỉnh theo cả 2
   xương, nên khi xoay xương hình cong mềm, không bao giờ đứt.
   Data: rest bones on the piece  p.sk = {b: [{id, n, x, y, ex, ey, par}]}  (piece coords, same space as px/py; head = (x, y),
   tail = (ex, ey), array order = drawing order back → front), saved through ppPartMeta, undone by the automatic undo
   (p.sk is never changed in place: every edit makes a new object). Pose per frame: f.pp[partId].b = {boneId: degrees}
   (rotation round the bone's head, added down the chain), so keyframes, tween (ppLerpPose), 🌊 smooth playback (ppPoseAt),
   frame copies and the 'ppose' undo carry it like any other pose field.
   Drawing (drawPuppet → skDrawPiece): rigid cells of one bone are drawn as one clipped image; cells that blend bones are
   two affine triangles each (ppAffine3 + ppPolyDraw). Weights are cached per picture (skWeights). */
SETTINGS_KEYS.push('skSoft', 'skIK'); S.skSoft = 1; S.skIK = true;
var skMode = null, skTool = 'add', skSelB = null, skRestId = null;   // var: ppSyncBar may call skSync before this file has run
function skBones(p) { return (p && p.sk && p.sk.b) || []; }
const skById = p => { const o = {}; for (const b of skBones(p)) o[b.id] = b; return o; };
const skDegWrap = x => ((x % 360) + 540) % 360 - 180;

/* --- forward kinematics: matrix of each bone in the piece's own space (rest point → posed point) --- */
function skMats(p, ang) {
  const by = skById(p), out = {};
  const get = (b, g = 0) => {
    if (out[b.id]) return out[b.id];
    const par = b.par && by[b.par] && g < 40 ? get(by[b.par], g + 1) : [1, 0, 0, 1, 0, 0];
    const a = ((ang && ang[b.id]) || 0) * DEG;
    return (out[b.id] = mMul(par, mMul(mMul(mT(b.x, b.y), mR(a)), mT(-b.x, -b.y))));
  };
  skBones(p).forEach(b => get(b)); return out;
}
const skAngles = q => (q && q.b) || null;
const skBent = (p, q) => { const a = skAngles(q); if (!a || !skBones(p).length) return false; for (const b of skBones(p)) if (Math.abs(a[b.id] || 0) > 0.01) return true; return false; };

/* --- weights: geodesic distance (inside the picture) from every bone, on a small grid --- */
const skWCache = new WeakMap();
function skHeapPush(h, d, i) { h.d.push(d); h.i.push(i); let k = h.d.length - 1; while (k > 0) { const pa = (k - 1) >> 1; if (h.d[pa] <= h.d[k]) break; [h.d[pa], h.d[k]] = [h.d[k], h.d[pa]]; [h.i[pa], h.i[k]] = [h.i[k], h.i[pa]]; k = pa; } }
function skHeapPop(h) {
  const d = h.d[0], i = h.i[0], ld = h.d.pop(), li = h.i.pop();
  if (h.d.length) { h.d[0] = ld; h.i[0] = li; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < h.d.length && h.d[l] < h.d[m]) m = l; if (r < h.d.length && h.d[r] < h.d[m]) m = r; if (m === k) break; [h.d[m], h.d[k]] = [h.d[k], h.d[m]]; [h.i[m], h.i[k]] = [h.i[k], h.i[m]]; k = m; } }
  return [d, i];
}
function skSegDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
// grow (max) or shrink (min) a 0/1 grid by a square of radius r (separable)
function skMorph(a, GW, GH, r, grow) {
  const t = new Uint8Array(a.length), o = new Uint8Array(a.length);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let v = grow ? 0 : 1; for (let d = -r; d <= r; d++) { const X = x + d, u = X < 0 || X >= GW ? (grow ? 0 : 0) : a[y * GW + X]; if (grow ? u : !u) { v = grow ? 1 : 0; break; } } t[y * GW + x] = v; }
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let v = grow ? 0 : 1; for (let d = -r; d <= r; d++) { const Y = y + d, u = Y < 0 || Y >= GH ? 0 : t[Y * GW + x]; if (grow ? u : !u) { v = grow ? 1 : 0; break; } } o[y * GW + x] = v; }
  return o;
}
function skWeights(p, im) {
  const bones = skBones(p), w = im.c.width, h = im.c.height, holder = im.holder || p;
  const key = JSON.stringify([bones, S.skSoft, w, h, im.x, im.y]);
  const old = skWCache.get(holder); if (old && old.key === key && old.c === im.c) return old;
  if (old) old.layers.forEach(L => { if (L) L.c.width = 0; });
  const d = im.c.getContext('2d').getImageData(0, 0, w, h).data;
  // 1) which bone owns each spot: one geodesic "flood" from all bones at once, on a fine grid (~1/360 of the picture);
  //    a dark outline is almost a wall, so an arm drawn against the body stays apart from it (like Moho's regions)
  const g = Math.max(1, Math.max(w, h) / 360), GW = Math.ceil(w / g), GH = Math.ceil(h / g), NG = GW * GH;
  const mask = new Uint8Array(NG), dark = new Uint8Array(NG), rgb = new Float32Array(NG * 3); let nm = 0, nd = 0;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    let best = 0, lum = 255, n = 0;
    for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const x = Math.min(w - 1, Math.floor((i + u) * g)), y = Math.min(h - 1, Math.floor((j + v) * g)), k = (y * w + x) * 4;
      if (d[k + 3] > best) best = d[k + 3]; if (d[k + 3] > 200) { lum = Math.min(lum, 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]); n++; for (let c = 0; c < 3; c++) rgb[(j * GW + i) * 3 + c] += d[k + c]; }
    }
    if (n) for (let c = 0; c < 3; c++) rgb[(j * GW + i) * 3 + c] /= n;
    if (best > 40) { mask[j * GW + i] = 1; nm++; if (lum < 70) { dark[j * GW + i] = 1; nd++; } }
  }
  const darkCost = nd < 0.35 * nm ? 25 : 1;   // unless the drawing is mostly dark
  // only THIN dark marks are outlines (walls); a dark area (black shorts, hair) is paint: it must not split a limb into shards
  if (darkCost > 1) {
    const er = skMorph(dark, GW, GH, 3, false), op = skMorph(er, GW, GH, 3, true);
    for (let k = 0; k < NG; k++) if (op[k]) dark[k] = 0;
  }
  const toG = (x, y) => ({ x: (x - im.x) / g, y: (y - im.y) / g });
  const segs = bones.map(b => [toG(b.x, b.y), toG(b.ex, b.ey)]);
  const segOwner = (gx, gy) => { let bi = 0, bd = Infinity; segs.forEach(([A, B], k) => { const e = skSegDist(gx, gy, A.x, A.y, B.x, B.y); if (e < bd) { bd = e; bi = k; } }); return bi; };
  const D = new Float64Array(NG).fill(Infinity), own = new Int16Array(NG).fill(-1), cc = new Int32Array(NG).map((v, k) => k), hp = { d: [], i: [] };
  // which bones bend together and which are cut-out limbs: a limb that hangs off the side of its parent (shoulder, hip
  // joint: its head is away from the parent's ends, or several bones start there) is a separate piece, like a Moho limb
  // layer: it turns rigidly round its joint, drawn over (or under) the body, and the body gets paint under it (step 4b)
  const idx = {}; bones.forEach((b, k) => idx[b.id] = k); const splits = [], blendJ = [], gid = bones.map((b, k) => k);
  const root = k => { while (gid[k] !== k) k = gid[k]; return k; };
  bones.forEach((b, k) => {
    const a = b.par != null ? idx[b.par] : undefined; if (a == null) return;
    const pa = bones[a], lb = Math.hypot(b.ex - b.x, b.ey - b.y), la = Math.hypot(pa.ex - pa.x, pa.ey - pa.y); if (lb < 1) return;
    const tol = 0.08 * Math.max(4, la), at = (x, y) => Math.hypot(b.x - x, b.y - y) < tol;
    const sib = bones.filter(q => q.par === b.par && Math.hypot(q.x - b.x, q.y - b.y) < tol).length;
    if (!(at(pa.ex, pa.ey) || at(pa.x, pa.y)) || sib > 1) { splits.push({ a, b: k, x: b.x, y: b.y, lb }); return; }
    gid[root(k)] = root(a); blendJ.push({ a, k, b, pa, lb, la });
  });
  // each bone's own colours (what lies under it: sleeve + skin for the upper arm, skin for the forearm). Spreading into a
  // colour the bone does not have costs extra, so the forearm does not take the shirt's hem or the shorts beside the hand
  const pal = bones.map(() => []), cdist = (k, c) => Math.max(Math.abs(rgb[k * 3] - c[0]), Math.abs(rgb[k * 3 + 1] - c[1]), Math.abs(rgb[k * 3 + 2] - c[2])) / 255;
  segs.forEach(([A, B], bi) => {
    for (let s0 = 0, n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.y - A.y))); s0 <= n; s0++) {
      const x = Math.floor(A.x + (B.x - A.x) * s0 / n), y = Math.floor(A.y + (B.y - A.y) * s0 / n), k = y * GW + x;
      if (x < 0 || y < 0 || x >= GW || y >= GH || !mask[k] || dark[k]) continue;
      if (pal[bi].length < 16 && !pal[bi].some(c => cdist(k, c) < 0.16)) pal[bi].push([rgb[k * 3], rgb[k * 3 + 1], rgb[k * 3 + 2]]);
    }
  });
  const offPal = (o, n) => !dark[n] && pal[o].length && !pal[o].some(c => cdist(n, c) < 0.2);
  // a thick bone (the body) reaches further than a thin one (an arm): distance counts by the drawing's thickness around each
  // bone (distance to the nearest outline / edge, read along the bone), so the arm does not take the back of the shirt
  const dt = new Float32Array(NG).fill(1e9);
  for (let k = 0; k < NG; k++) if (!mask[k] || (darkCost > 1 && dark[k])) dt[k] = 0;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const k = y * GW + x; if (!dt[k]) continue; let v = Math.min(x ? dt[k - 1] + 1 : 1, y ? dt[k - GW] + 1 : 1); if (x && y) v = Math.min(v, dt[k - GW - 1] + 1.4); if (y && x < GW - 1) v = Math.min(v, dt[k - GW + 1] + 1.4); dt[k] = v; }
  for (let y = GH - 1; y >= 0; y--) for (let x = GW - 1; x >= 0; x--) { const k = y * GW + x; if (!dt[k]) continue; let v = dt[k]; v = Math.min(v, x < GW - 1 ? dt[k + 1] + 1 : 1, y < GH - 1 ? dt[k + GW] + 1 : 1); if (x < GW - 1 && y < GH - 1) v = Math.min(v, dt[k + GW + 1] + 1.4); if (x && y < GH - 1) v = Math.min(v, dt[k + GW - 1] + 1.4); dt[k] = v; }
  const thick = segs.map(([A, B]) => { const v = []; for (let s0 = 0, n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.y - A.y))); s0 <= n; s0++) { const x = Math.floor(A.x + (B.x - A.x) * s0 / n), y = Math.floor(A.y + (B.y - A.y) * s0 / n); if (x >= 0 && y >= 0 && x < GW && y < GH && mask[y * GW + x]) v.push(dt[y * GW + x]); } v.sort((a, b) => a - b); return Math.max(1, v.length ? v[v.length >> 1] : 1); });
  const tmax = Math.max(...thick, 1), mul = thick.map(t => darkCost > 1 ? clamp(Math.sqrt(tmax / t), 1, 3) : 1);
  segs.forEach(([A, B], bi) => {
    const L = Math.hypot(B.x - A.x, B.y - A.y); let seeded = false;
    for (let s0 = 0, n = Math.max(1, Math.ceil(L * 2)); s0 <= n; s0++) {
      const x = Math.floor(A.x + (B.x - A.x) * s0 / n), y = Math.floor(A.y + (B.y - A.y) * s0 / n), k = y * GW + x;
      if (x < 0 || y < 0 || x >= GW || y >= GH || !mask[k]) continue; seeded = true;
      if (D[k] > 0 || segOwner(x + 0.5, y + 0.5) === bi) { D[k] = 0; own[k] = bi; skHeapPush(hp, 0, k); }
    }
    if (!seeded) {   // a bone lying outside the drawing starts from the nearest drawn spot
      let bk = -1, bd = Infinity; for (let k = 0; k < NG; k++) if (mask[k]) { const e = skSegDist(k % GW + 0.5, Math.floor(k / GW) + 0.5, A.x, A.y, B.x, B.y); if (e < bd) { bd = e; bk = k; } }
      if (bk >= 0 && bd < D[bk]) { D[bk] = bd; own[bk] = bi; skHeapPush(hp, bd, bk); }
    }
  });
  while (hp.d.length) {
    const [dd, k] = skHeapPop(hp); if (dd > D[k]) continue;
    const x = k % GW, y = (k - x) / GW, o = own[k];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue;
      const n = Y * GW + X; if (!mask[n]) continue;
      if (dx && dy && darkCost > 1 && (dark[y * GW + X] || dark[Y * GW + x] || !mask[y * GW + X] || !mask[Y * GW + x])) continue;   // no slipping diagonally through a thin outline
      // crossing into another colour (skin → black shorts, a hand on the trousers) costs too: colour areas stay with one bone
      //   (compared with the last colour before the outline: across a fold line in the shirt, orange → orange is free)
      const ck = dark[k] ? cc[k] : k, cd = dark[n] ? 0 : Math.max(Math.abs(rgb[n * 3] - rgb[ck * 3]), Math.abs(rgb[n * 3 + 1] - rgb[ck * 3 + 1]), Math.abs(rgb[n * 3 + 2] - rgb[ck * 3 + 2])) / 255;
      const nd2 = dd + (dx && dy ? Math.SQRT2 : 1) * (dark[n] ? darkCost : mul[o]) + (darkCost > 1 ? 100 * Math.max(0, cd - 0.15) + (offPal(o, n) ? 4 : 0) : 0);
      if (nd2 < D[n]) { D[n] = nd2; own[n] = o; cc[n] = dark[n] ? ck : n; skHeapPush(hp, nd2, n); }
    }
  }
  if (darkCost > 1) {   // an outline goes with the part drawn in front of it (the arm's outline against the body moves with the arm)
    const rr = Math.max(2, Math.ceil(0.012 * Math.max(w, h) / g)), o2 = own.slice();
    for (let k = 0; k < NG; k++) {
      if (!dark[k]) continue; const x = k % GW, y = (k - x) / GW; let best = own[k];
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue; const n = Y * GW + X; if (mask[n] && !dark[n] && own[n] > best) best = own[n]; }
      o2[k] = best;
    }
    own.set(o2);
  }
  const ownAt = k => { if (own[k] >= 0) return own[k]; const x = k % GW, y = (k - x) / GW;   // faint edges: a drawn neighbour's bone
    for (let r = 1; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < GW && Y < GH && own[Y * GW + X] >= 0) return own[Y * GW + X]; }
    return segOwner(x + 0.5, y + 0.5); };
  // 2) joints: child bone b hangs on bone a; across b's head the two blend over R on each side (elbow, knee, shoulder…)
  //    (which bones are cut-out limbs and which bend together was decided before the flood: see `splits`)
  const joints = [];
  for (const { a, k, b, pa, lb, la } of blendJ) {
    // the back bends over a wide zone (hip is a short stub: measure by the spine), elbows and knees over a short one
    const rootPar = pa.par == null || !(pa.par in idx), lim = rootPar ? lb : Math.min(lb, la || lb);
    const R = Math.max(rootPar ? 0.3 * lb : 0, clamp((S.skSoft || 1) * 0.035 * Math.max(w, h), 3, 0.45 * Math.max(4, lim)));
    joints.push({ a, b: k, x: b.x, y: b.y, ux: (b.ex - b.x) / lb, uy: (b.ey - b.y) / lb, R });
  }
  // a cut-out limb starts at its joint: what lies on the body's side of the line across the joint stays with the body
  // (the shorts above the hip joints, the shoulder of the shirt), like where a Moho artist would cut the limb layer
  const grpB = bones.map((b, k) => root(k));
  for (const sp of splits) {
    const G = grpB[sp.b], b = bones[sp.b], ux = (b.ex - b.x) / sp.lb, uy = (b.ey - b.y) / sp.lb, c = toG(sp.x, sp.y), R = 1.5 * sp.lb / g;
    sp.back = bones[sp.a].par == null || !(bones[sp.a].par in idx);
    // a leg inside shorts / a skirt: the garment stays with the hips, the leg starts at its hem (and gets a hidden thigh
    // under the garment, step 4c), like a Moho rig where the legs swing out from under the shorts
    let cutAt = 0;
    if (sp.back) {
      const cell = t => { const X = Math.floor(c.x + ux * t), Y = Math.floor(c.y + uy * t); return X >= 0 && Y >= 0 && X < GW && Y < GH && mask[Y * GW + X] && !dark[Y * GW + X] ? Y * GW + X : -1; };
      const base = [0, 0, 0]; let n = 0; for (let t = 1; t <= 4; t++) { const k = cell(t); if (k >= 0) { for (let i = 0; i < 3; i++) base[i] += rgb[k * 3 + i]; n++; } }
      if (n) {
        for (let i = 0; i < 3; i++) base[i] /= n; let run = 0;
        for (let t = 4; t < 0.95 * sp.lb / g; t++) { const k = cell(t); if (k < 0) continue; if (cdist(k, base) > 0.25) { if (++run >= 2) { cutAt = t - 1; break; } } else run = 0; }
      }
    }
    sp.hem = cutAt;
    for (let k = 0; k < NG; k++) {
      if (own[k] < 0 || grpB[own[k]] !== G) continue; const x = k % GW + 0.5 - c.x, y = Math.floor(k / GW) + 0.5 - c.y;
      if (x * ux + y * uy < cutAt && x * x + y * y < R * R) own[k] = sp.a;
    }
    // side view: the arm is drawn over the body (its hand lies on the body, with body on both sides). Its piece is then
    // only what lies close around its bones (a few forearm widths), the rest is body; step 4b paints body under all of it
    if (!sp.back) {
      const rl = new Int32Array(GH).fill(GW), rr = new Int32Array(GH).fill(-1), cnt = new Int32Array(GH);
      const body = k => own[k] >= 0 && grpB[own[k]] !== G;   // the body here = any other part (the shorts may be the legs')
      for (let k = 0; k < NG; k++) if (body(k)) cnt[Math.floor(k / GW)]++;
      for (let k = 0; k < NG; k++) if (body(k)) { const x = k % GW, y = (k - x) / GW; if (cnt[y] < 6) continue; if (x < rl[y]) rl[y] = x; if (x > rr[y]) rr[y] = x; }
      const mine = bones.map((q, k) => k).filter(k => grpB[k] === G); let tip = null, td = -1;
      for (const k of mine) { const q = bones[k], e = Math.hypot(q.ex - sp.x, q.ey - sp.y); if (e > td) { td = e; tip = k; } }
      const tb = bones[tip]; let both = 0;
      for (const t of [0.6, 0.75, 0.9]) { const q = toG(tb.x + (tb.ex - tb.x) * t, tb.y + (tb.ey - tb.y) * t), y = Math.floor(q.y); if (y >= 0 && y < GH && rl[y] < q.x - 3 && rr[y] > q.x + 3) both++; }
      sp.over = both >= 2;
      if (sp.over) {
        const tl = Math.hypot(tb.ex - tb.x, tb.ey - tb.y) || 1, vx = (tb.ex - tb.x) / tl, vy = (tb.ey - tb.y) / tl, A = toG(tb.x + (tb.ex - tb.x) * 0.5, tb.y + (tb.ey - tb.y) * 0.5); let hw = 0;
        for (const s0 of [-1, 1]) { let q = 0; for (; q < 0.5 * tl / g; q++) { const X = Math.floor(A.x - vy * s0 * q), Y = Math.floor(A.y + vx * s0 * q); if (X < 0 || Y < 0 || X >= GW || Y >= GH || !mask[Y * GW + X] || own[Y * GW + X] < 0 || grpB[own[Y * GW + X]] !== G) break; } hw = Math.max(hw, q); }
        const Rc = 2.2 * Math.max(2, hw) + 1;
        for (let k = 0; k < NG; k++) {
          if (own[k] < 0 || grpB[own[k]] !== G) continue; const x = k % GW + 0.5, y = Math.floor(k / GW) + 0.5;
          if (mine.every(m => skSegDist(x, y, segs[m][0].x, segs[m][0].y, segs[m][1].x, segs[m][1].y) > Rc)) own[k] = sp.a;
        }
      }
    }
  }
  const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const wts = (x, y, o) => {   // [[bone, weight], …] of a point that belongs to bone o
    let J = null, bd = Infinity;
    for (const j of joints) { if (j.a !== o && j.b !== o) continue; const e = Math.hypot(x - j.x, y - j.y); if (e < 2.5 * j.R && e < bd) { bd = e; J = j; } }
    if (!J) return [[o, 1]];
    let t = sm(((x - J.x) * J.ux + (y - J.y) * J.uy + J.R) / (2 * J.R));
    // a point keeps at least half of its own bone, and the parent's side lets go further from the joint (the body beside a shoulder)
    t = o === J.b ? Math.max(t, 0.5) : Math.min(t, 0.5) * (1 - sm((bd - J.R) / (1.5 * J.R)));
    return t >= 1 ? [[J.b, 1]] : t <= 0 ? [[J.a, 1]] : [[J.b, t], [J.a, 1 - t]];
  };
  // 3) a coarse mesh: a square is rigid for a bone when its 4 corners follow only that bone, else it is drawn as 2 triangles
  const cs = Math.max(6, Math.max(w, h) / 90), NX = Math.ceil(w / cs), NY = Math.ceil(h / cs), nb = bones.length;
  const corners = (i, j, o) => [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => { const x = im.x + u * cs, y = im.y + v * cs; return { x, y, w: wts(x, y, o) }; });
  const sqState = new Int8Array(NX * NY * nb);   // 0 = not checked, 1 = rigid, 2 = soft
  const soft = bones.map(() => []);
  const stateOf = (sq, o) => { const k = sq * nb + o; if (!sqState[k]) { const c = corners(sq % NX, Math.floor(sq / NX), o); const r = c.every(q => q.w.length === 1 && q.w[0][0] === o); sqState[k] = r ? 1 : 2; if (!r) soft[o].push(c); } return sqState[k]; };
  // 4) split the picture into one rigid and one soft layer per bone (cropped canvases), so drawing is a few drawImage calls
  const lay = new Int16Array(w * h).fill(-1), box = []; for (let k = 0; k < 2 * nb; k++) box.push([w, h, -1, -1]);
  const put = (x, y, L) => { const bx = box[L]; if (x < bx[0]) bx[0] = x; if (y < bx[1]) bx[1] = y; if (x > bx[2]) bx[2] = x; if (y > bx[3]) bx[3] = y; };
  const dual = [];   // pixels on the edge of a soft square also go into the soft layer (no hairline between the two)
  for (let y = 0; y < h; y++) {
    const gy = Math.min(GH - 1, Math.floor(y / g)), sy = Math.min(NY - 1, Math.floor(y / cs));
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] < 4) continue;
      const o = ownAt(gy * GW + Math.min(GW - 1, Math.floor(x / g))), sx = Math.min(NX - 1, Math.floor(x / cs)), st = stateOf(sy * NX + sx, o);
      const L = 2 * o + (st === 2 ? 1 : 0); lay[y * w + x] = L; put(x, y, L);
      if (st === 1) for (const [ex, ey] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const tx = Math.min(NX - 1, Math.floor(ex / cs)), ty = Math.min(NY - 1, Math.floor(ey / cs));
        if (ex >= 0 && ey >= 0 && ex < w && ey < h && (tx !== sx || ty !== sy) && stateOf(ty * NX + tx, o) === 2) { dual.push(y * w + x, 2 * o + 1); put(x, y, 2 * o + 1); break; }
      }
    }
  }
  // 4b) paint under a cut-out limb near its joint: the parent's own colours spread into the limb's spot (nearest colour, then
  //     softened), within a disc a bit wider than the limb, so turning the arm / leg shows body, not a hole
  const inkC = [0, 0, 0]; { let n = 0; for (let k = 0; k < NG; k++) if (dark[k]) { for (let c = 0; c < 3; c++) inkC[c] += rgb[k * 3 + c]; n++; } for (let c = 0; c < 3; c++) inkC[c] = n ? inkC[c] / n : 40; }   // the drawing's outline colour
  const wall2 = skMorph(dark, GW, GH, 1, true), fills = [], grp = bones.map((b, k) => root(k)), gOf = k => grp[ownAt(k)];
  for (const sp of splits) {
    const G = grp[sp.b], P = grp[sp.a], c = toG(sp.x, sp.y), b = bones[sp.b], ux = (b.ex - b.x) / sp.lb, uy = (b.ey - b.y) / sp.lb;
    let half = 0;   // the limb's half width at its joint (grid cells), measured across the bone a little below the joint
    for (const s0 of [-1, 1]) for (const along of [0.15, 0.3]) {
      const ox = c.x + ux * along * sp.lb / g, oy = c.y + uy * along * sp.lb / g; let t = 0;
      for (; t < 0.8 * sp.lb / g; t++) { const X = Math.floor(ox - uy * s0 * t), Y = Math.floor(oy + ux * s0 * t); if (X < 0 || Y < 0 || X >= GW || Y >= GH || !mask[Y * GW + X] || gOf(Y * GW + X) !== G) break; }
      half = Math.max(half, t);
    }
    const r = Math.min(0.8 * sp.lb, ((sp.back ? 1.25 : 1.6) * half + 2) * g), cx = sp.x - im.x, cy = sp.y - im.y;
    let x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r));
    // a limb drawn OVER the body (side view: the arm lies on the shirt) hides body all along it: paint under every part of it
    // that has body on both sides in its row
    //    (side view: the arm hides the back edge too, so when a good part of the limb lies within the body's rows, paint under
    //    all of it that is level with the body)
    const inside = new Uint8Array(NG);
    if (!sp.back) {
      const rl = new Int32Array(GH).fill(GW), rr = new Int32Array(GH).fill(-1);
      // the body's extent in each row, ignoring a few stray cells (an outline the body kept on the far side of the arm)
      const pc = new Int32Array(NG + 1); for (let k = 0; k < NG; k++) pc[k + 1] = pc[k] + (mask[k] && gOf(k) === P ? 1 : 0);
      const mm = Math.max(3, Math.round(0.02 * GW));
      for (let y = 0; y < GH; y++) { const a = pc[y * GW], tot = pc[(y + 1) * GW] - a; if (tot < 2 * mm) continue; for (let x = 0; x < GW; x++) if (pc[y * GW + x + 1] - a >= mm) { rl[y] = x; break; } for (let x = GW - 1; x >= 0; x--) if (pc[(y + 1) * GW] - pc[y * GW + x] >= mm) { rr[y] = x; break; } }
      const over = !!sp.over;
      // the body's side under a hanging arm belongs to the arm's piece: take the body's width from the rows just above and
      // below too (a short vertical window), so the side of the shirt is painted back when the arm lifts
      const WR = Math.max(2, Math.round(0.07 * GH)), wl = new Int32Array(GH), wr = new Int32Array(GH);
      for (let y = 0; y < GH; y++) { let a = rl[y], b = rr[y]; if (b < 0) { wl[y] = GW; wr[y] = -1; continue; } for (let t = -WR; t <= WR; t++) { const Y = y + t; if (Y < 0 || Y >= GH || rr[Y] < 0) continue; a = Math.min(a, rl[Y]); b = Math.max(b, rr[Y]); } wl[y] = a; wr[y] = b; }
      // smooth the side line (no stair steps on the painted edge), tested per pixel below
      const sl = new Float32Array(GH), sr = new Float32Array(GH);
      for (let y = 0; y < GH; y++) { let a = 0, b = 0, n = 0; if (wr[y] >= 0) for (let t = -WR; t <= WR; t++) { const Y = y + t; if (Y < 0 || Y >= GH || wr[Y] < 0) continue; a += wl[Y]; b += wr[Y]; n++; } sl[y] = n ? Math.min(wl[y], a / n) : GW; sr[y] = n ? Math.max(wr[y], b / n) : -1; }
      sp.inPix = over ? (x, y) => rr[Math.min(GH - 1, Math.floor(y / g))] >= 0 : (x, y) => { const Y = Math.min(GH - 1, y / g), Y0 = Math.floor(Y), Y1 = Math.min(GH - 1, Y0 + 1), f = Y - Y0, X = x / g + 0.5; if (sr[Y0] < 0 || sr[Y1] < 0) return false; return X > sl[Y0] * (1 - f) + sl[Y1] * f + 1 && X < sr[Y0] * (1 - f) + sr[Y1] * f; };
      for (let k = 0; k < NG; k++) if (mask[k] && gOf(k) === G) {
        const x = k % GW, y = (k - x) / GW; if (!(over ? rr[y] >= 0 : x > wl[y] && x < wr[y])) continue;
        inside[k] = 1; x0 = Math.min(x0, Math.floor(x * g)); x1 = Math.max(x1, Math.min(w - 1, Math.ceil((x + 1) * g))); y0 = Math.min(y0, Math.floor(y * g)); y1 = Math.max(y1, Math.min(h - 1, Math.ceil((y + 1) * g)));
      }
    }
    // and a thin band of the limb along the body's edge: under the limb at rest, it becomes the body's outline when the limb moves
    const band = new Uint8Array(NG);
    if (!sp.back) for (let k = 0; k < NG; k++) {
      if (!mask[k] || gOf(k) !== G) continue; const x = k % GW, y = (k - x) / GW; let nb = false;
      for (let dy = -1; dy <= 1 && !nb; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < GW && Y < GH && mask[Y * GW + X] && gOf(Y * GW + X) === P) { nb = true; break; } }
      if (nb) { band[k] = 1; x0 = Math.min(x0, Math.floor(x * g)); x1 = Math.max(x1, Math.min(w - 1, Math.ceil((x + 1) * g))); y0 = Math.min(y0, Math.floor(y * g)); y1 = Math.max(y1, Math.min(h - 1, Math.ceil((y + 1) * g))); }
    }
    if (x1 < x0 || y1 < y0) continue;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, st = new Int8Array(bw * bh), col = new Float32Array(bw * bh * 3), q = [];
    const gk = (x, y) => Math.min(GH - 1, Math.floor(y / g)) * GW + Math.min(GW - 1, Math.floor(x / g));
    for (const pass of [0, 1]) {   // sources: the parent's paint in the disc, away from outlines (else even the outline)
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const k = y * w + x, i = (y - y0) * bw + x - x0; if (d[k * 4 + 3] < 200) continue;
        const gg = gOf(gk(x, y)); if (gg === G) { if (!pass && ((x - cx) ** 2 + (y - cy) ** 2 <= r * r || (inside[gk(x, y)] && sp.inPix(x, y)) || band[gk(x, y)])) st[i] = 1; continue; }   // 1 = to paint
        if (gg !== P) continue;
        if (pass ? !st[i] : !wall2[gk(x, y)]) { st[i] = 2; col[i * 3] = d[k * 4]; col[i * 3 + 1] = d[k * 4 + 1]; col[i * 3 + 2] = d[k * 4 + 2]; q.push(i); }
      }
      if (q.length || pass) break;
      for (let i = 0; i < st.length; i++) if (st[i] === 2) st[i] = 0;
    }
    if (!q.length) continue;
    for (let qi = 0; qi < q.length; qi++) {   // nearest colour, breadth first
      const i = q[qi], x = i % bw, y = (i - x) / bw;
      for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue; const n = Y * bw + X; if (st[n] !== 1) continue; st[n] = 3; col[n * 3] = col[i * 3]; col[n * 3 + 1] = col[i * 3 + 1]; col[n * 3 + 2] = col[i * 3 + 2]; q.push(n); }
    }
    const R2 = Math.max(2, Math.round(Math.max(r, 0.25 * Math.max(x1 - x0, y1 - y0)) * 0.12)), sm2 = new Float32Array(col.length);
    for (let i = 0; i < st.length; i++) if (st[i] === 3) {
      const x = i % bw, y = (i - x) / bw; let n = 0, a0 = 0, a1 = 0, a2 = 0;
      for (let dy = -R2; dy <= R2; dy += 2) for (let dx = -R2; dx <= R2; dx += 2) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue; const m = Y * bw + X; if (st[m] < 2) continue; n++; a0 += col[m * 3]; a1 += col[m * 3 + 1]; a2 += col[m * 3 + 2]; }
      sm2[i * 3] = a0 / n; sm2[i * 3 + 1] = a1 / n; sm2[i * 3 + 2] = a2 / n;
    }
    // the painted body gets its own outline where it meets the limb or the paper (the side of the shirt under the arm)
    const ow = Math.max(1, Math.round(0.003 * Math.max(w, h))), edge = new Int16Array(st.length).fill(-1), eq = [];
    for (let i = 0; i < st.length; i++) if (st[i] === 3) {
      const x = i % bw, y = (i - x) / bw;
      for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue; const n = Y * bw + X; if (st[n] !== 2 && st[n] !== 3 && !(d[((y0 + Y) * w + x0 + X) * 4 + 3] >= 200 && gOf(gk(x0 + X, y0 + Y)) === P)) { edge[i] = 0; eq.push(i); break; } }
    }
    for (let qi = 0; qi < eq.length; qi++) { const i = eq[qi], x = i % bw, y = (i - x) / bw; if (edge[i] >= ow - 1) continue; for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue; const n = Y * bw + X; if (st[n] === 3 && edge[n] < 0) { edge[n] = edge[i] + 1; eq.push(n); } } }
    for (let i = 0; i < st.length; i++) if (edge[i] >= 0) { const t = edge[i] === ow - 1 && ow > 1 ? 0.5 : 0.9; for (let c = 0; c < 3; c++) sm2[i * 3 + c] = sm2[i * 3 + c] * (1 - t) + inkC[c] * t; }
    const o = sp.a;
    for (let i = 0; i < st.length; i++) if (st[i] === 3) {
      const x = x0 + i % bw, y = y0 + Math.floor(i / bw), sx = Math.min(NX - 1, Math.floor(x / cs)), sy = Math.min(NY - 1, Math.floor(y / cs));
      const L = 2 * o + (stateOf(sy * NX + sx, o) === 2 ? 1 : 0); put(x, y, L); fills.push([y * w + x, L, sm2[i * 3], sm2[i * 3 + 1], sm2[i * 3 + 2], d[(y * w + x) * 4 + 3]]);
    }
  }
  // 4c) the hidden thigh: a leg cut at the hem of the shorts goes on, in its own colour, up to the hip joint under the
  //     shorts (drawn behind them, so it only shows when the leg swings out)
  for (const sp of splits) {
    if (!sp.hem) continue;
    const b = bones[sp.b], ux = (b.ex - b.x) / sp.lb, uy = (b.ey - b.y) / sp.lb, G = grp[sp.b], c = toG(sp.x, sp.y), hem = sp.hem;
    let hl = 0, hr = 0; const col = [0, 0, 0]; let n = 0;
    for (let t = hem + 1; t <= hem + 4; t++) for (const s0 of [-1, 1]) {
      let q = 0; for (; q < 0.8 * sp.lb / g; q++) { const X = Math.floor(c.x + ux * t - uy * s0 * q), Y = Math.floor(c.y + uy * t + ux * s0 * q); if (X < 0 || Y < 0 || X >= GW || Y >= GH || !mask[Y * GW + X] || gOf(Y * GW + X) !== G) break; const k = Y * GW + X; if (!dark[k]) { for (let i = 0; i < 3; i++) col[i] += rgb[k * 3 + i]; n++; } }
      if (s0 < 0) hl = Math.max(hl, q); else hr = Math.max(hr, q);
    }
    if (!n || hl + hr < 2) continue;
    for (let i = 0; i < 3; i++) col[i] /= n;
    const A0 = -0.15 * Math.max(hl, hr), A1 = hem + 1.5, wl = hl * g, wr = hr * g;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x; if (d[k * 4 + 3] < 200) continue;
      const px = x / g - c.x, py = y / g - c.y, a = px * ux + py * uy; if (a < A0 || a > A1) continue;
      const cr = (-px * uy + py * ux) * g; if (cr < -wl - g || cr > wr + g) continue;   // across the bone (− = left side of travel)
      if (gOf(Math.min(GH - 1, Math.floor(y / g)) * GW + Math.min(GW - 1, Math.floor(x / g))) === G) continue;   // the leg's own picture stays
      const sx = Math.min(NX - 1, Math.floor(x / cs)), sy = Math.min(NY - 1, Math.floor(y / cs)), L = 2 * sp.b + (stateOf(sy * NX + sx, sp.b) === 2 ? 1 : 0);
      put(x, y, L); fills.push([k, L, col[0], col[1], col[2], 255]);
    }
  }
  const layers = box.map(([x0, y0, x1, y1]) => { if (x1 < x0) return null; const lw = x1 - x0 + 1, lh = y1 - y0 + 1; return { x: x0, y: y0, w: lw, h: lh, img: new ImageData(lw, lh) }; });
  const copy = (k, L) => { const t = layers[L]; if (!t) return; const x = k % w, y = (k - x) / w, o = ((y - t.y) * t.w + x - t.x) * 4, s0 = k * 4; t.img.data[o] = d[s0]; t.img.data[o + 1] = d[s0 + 1]; t.img.data[o + 2] = d[s0 + 2]; t.img.data[o + 3] = d[s0 + 3]; };
  for (let k = 0; k < w * h; k++) if (lay[k] >= 0) copy(k, lay[k]);
  for (let k = 0; k < dual.length; k += 2) copy(dual[k], dual[k + 1]);
  for (const [k, L, r, gg, bb, a] of fills) { const t = layers[L]; if (!t) continue; const x = k % w, y = (k - x) / w, o = ((y - t.y) * t.w + x - t.x) * 4; t.img.data[o] = r; t.img.data[o + 1] = gg; t.img.data[o + 2] = bb; t.img.data[o + 3] = a; }
  const outL = layers.map(t => { if (!t) return null; const c = makeCanvas(t.w, t.h); c.getContext('2d').putImageData(t.img, 0, 0); return { c, x: im.x + t.x, y: im.y + t.y }; });
  const back = splits.filter(sp => bones[sp.a].par == null || !(bones[sp.a].par in idx)).map(sp => grpB[sp.b]);
  const order = [...bones.keys()].filter(k => back.includes(grpB[k])).concat([...bones.keys()].filter(k => !back.includes(grpB[k])));
  const out = { key, c: im.c, layers: outL, soft, order };
  skWCache.set(holder, out); return out;
}

/* --- drawing one piece through its bones (ctx: untransformed, M = the piece's world matrix) --- */
function skDrawPiece(ctx, p, im, M, q) {
  const bones = skBones(p); if (!bones.length || !im.c) return false;
  const W8 = skWeights(p, im), BM = skMats(p, skAngles(q)), mats = bones.map(b => BM[b.id]);
  const pos = c => { let x = 0, y = 0; for (const [b, w] of c.w) { const m = mats[b]; x += w * (m[0] * c.x + m[2] * c.y + m[4]); y += w * (m[1] * c.x + m[3] * c.y + m[5]); } return { x, y }; };
  const T0 = ctx.getTransform(), sc = (Math.hypot(M[0], M[1]) || 1) * (Math.hypot(T0.a, T0.b) || 1), grow = 1.1 / sc;
  ctx.save(); ctx.transform(...M);
  W8.order.forEach(bi => {
    const R = W8.layers[2 * bi], Sf = W8.layers[2 * bi + 1];
    if (R) { ctx.save(); ctx.transform(...mats[bi]); ctx.drawImage(R.c, R.x, R.y); ctx.restore(); }
    if (Sf) for (const c of W8.soft[bi]) {
      const Q = c.map(pos);
      for (const t of [[0, 1, 2], [0, 2, 3]]) { const Mx = ppAffine3(t.map(i => c[i]), t.map(i => Q[i])); if (Mx) ppPolyDraw(ctx, Mx, t.map(i => c[i]), Sf, grow); }
    }
  });
  ctx.restore(); return true;
}
// drawPuppet asks: should this piece be drawn through its bones?
const skUse = (p, q) => !!(p.sk && skRestId !== p.id && skBent(p, q));

/* --- tween helpers (used by ppLerpPose / ppPoseAt) --- */
function skLerpB(a, b, t) {
  if (!(a && a.b) && !(b && b.b)) return undefined;
  const A = (a && a.b) || {}, B = (b && b.b) || {}, o = {};
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) o[k] = lerpA(A[k] || 0, B[k] || 0, t);
  return o;
}
function skCubicB(q, u) {   // q = 4 poses of one piece
  if (!q.some(x => x.b)) return undefined;
  const o = {}, ks = new Set(); q.forEach(x => { if (x.b) Object.keys(x.b).forEach(k => ks.add(k)); });
  for (const k of ks) { const r = q.map(x => (x.b && x.b[k]) || 0); for (let i = 1; i < 4; i++) r[i] = r[i - 1] + skDegWrap(r[i] - r[i - 1]); o[k] = ppCubic(r[0], r[1], r[2], r[3], u); }
  return o;
}

/* --- target: a layer that is one picture --- */
function skTarget(quiet) {
  if (!S.pp || !S.pp.parts.length) { if (!quiet) toast('Chưa có hình. Nhập ảnh nhân vật (thành layer) trước'); return null; }
  let sel = ppSel && ppPart(ppSel), root = sel ? ppPart(ppCharOf(sel) || sel.id) : null;
  if (!root) { const one = lyrRoots().filter(r => !S.pp.parts.some(q => q.parent === r.id)); if (one.length === 1) root = one[0]; }
  if (!root) { if (!quiet) toast('Chạm chọn layer ảnh nhân vật trước (⬚ Cả nhóm)'); return null; }
  if (S.pp.parts.some(q => q.parent === root.id)) { if (!quiet) toast('Xương mềm dùng cho layer là 1 ảnh liền (Nhập ảnh → layer riêng). Nhân vật này đã cắt thành mảnh', 4500); return null; }
  return root;
}
const skPoseOf = (f, p) => { const P = ppPoseFor(f); return (P && P[p.id]) || {}; };
// bones in world coords as shown now: [{b, h: {x, y}, t: {x, y}, MP (matrix of the bone's parent chain)}]
function skWorld(f, p, rest) {
  const P = ppPoseFor(f), M = ppMats(P)[p.id], BM = rest ? {} : skMats(p, skAngles(P && P[p.id])), by = skById(p);
  return skBones(p).map(b => {
    const MB = rest ? M : mMul(M, BM[b.id]), MP = rest || !b.par || !by[b.par] ? M : mMul(M, BM[b.par]);
    return { b, h: mApply(MB, b.x, b.y), t: mApply(MB, b.ex, b.ey), MP, M };
  });
}
function skHit(f, p, pt, rest) {
  const tol = 22 * DPR / vs, ws = skWorld(f, p, rest);
  let best = null, bd = tol;
  const endTol = w => Math.min(tol, 0.3 * Math.hypot(w.t.x - w.h.x, w.t.y - w.h.y));   // the middle of a short bone is still the bone, not its end
  for (const w of ws) { const e = Math.hypot(w.t.x - pt.x, w.t.y - pt.y); if (e < bd && e <= endTol(w)) { bd = e; best = { w, end: 't' }; } }
  if (rest) for (const w of ws) { const e = Math.hypot(w.h.x - pt.x, w.h.y - pt.y); if (e < bd && e <= endTol(w)) { bd = e; best = { w, end: 'h' }; } }
  if (best) return best;
  for (const w of [...ws].reverse()) { const e = skSegDist(pt.x, pt.y, w.h.x, w.h.y, w.t.x, w.t.y); if (e < bd) { bd = e; best = { w, end: 'm' }; } }
  return best;
}
function skSetBones(p, bones) { p.sk = bones.length ? { ...(p.sk || {}), b: bones } : null; if (!p.sk) delete p.sk; S.frames.forEach(fr => fr.ver++); scheduleSave(); skSync(); requestRender(); }

/* --- mode --- */
function skToggle(mode) {
  if (skMode === mode) { skMode = null; skRestId = null; skSync(); requestRender(); return; }
  const p = skTarget(); if (!p) return;
  if (mode === 'pose' && !skBones(p).length) { toast('Layer này chưa có xương: bấm 🪄 Tự đặt xương người, hoặc ✎ Đặt xương rồi kéo từ hông lên', 4500); mode = 'edit'; }
  if (playing) stopPlay(); if (S.tool !== 'puppet') setTool('puppet');
  ppPathMode = ppCutMode = ppPatchMode = false; ppPaint = null;
  if (bwMode) { bwMode = false; bwSync(); } if (jgMode) { jgMode = false; jgSync(); }
  ppSel = p.id; skMode = mode; skRestId = mode === 'edit' ? p.id : null;
  skSync(); ppSyncBar(); requestRender();
  if (mode === 'edit') toast(skTool === 'add' ? '✚ Kéo từ khớp này tới khớp kia = 1 xương (bắt đầu ở đầu 1 xương cũ = xương con). Chạm xương = chọn' : '✋ Kéo chấm ở đầu / cuối xương để dời, kéo giữa xương = dời cả xương', 5000);
  else toast('Kéo 1 xương = xoay quanh khớp, cả ảnh cong theo. Kéo đầu tay / chân = cả cánh tay / chân gập theo (IK)', 5000);
}
function skSync() {
  if (!document.getElementById('skRow')) return;
  const p = skTarget(true), n = skBones(p).length, $q = id => document.getElementById(id);
  const a = $q('skPoseBtn'), b = $q('skEditBtn'); if (a) a.classList.toggle('on', skMode !== 'pose'); if (b) b.classList.toggle('on', skMode === 'edit');
  if (a) a.textContent = skMode === 'pose' ? '✓ Xong tạo dáng' : '🤸 Kéo xương'; if (b) b.textContent = skMode === 'edit' ? '✓ Xong đặt xương' : '✎ Đặt xương';
  const row = $q('skRow'); if (row) row.style.display = skMode || n ? '' : 'none';   // the full row only while in use or when the layer has bones
  const op = $q('skOpen'); if (op) op.classList.toggle('on', !!skMode);
  const et = $q('skEditTools'); if (et) et.style.display = skMode === 'edit' ? '' : 'none';
  const ot = $q('skOnTools'); if (ot) ot.style.display = skMode ? '' : 'none';
  document.querySelectorAll('[data-skt]').forEach(x => x.classList.toggle('on', x.dataset.skt === skTool));
  const ik = $q('skIK'); if (ik) ik.checked = !!S.skIK; const so = $q('skSoft'); if (so) so.value = S.skSoft;
  const inf = $q('skInfo'); if (inf) inf.textContent = p ? (n ? `${n} xương` : 'chưa có xương') : '';
}

/* --- canvas actions (Ghép tool): ppStart / ppMove / ppEnd hand them over --- */
function skStart(pt, base, f) {
  const p = skTarget(); if (!p) { skMode = null; skSync(); return; }
  const M = ppMats(ppPoseFor(f))[p.id], li = mInv(M), L = q => mApply(li, q.x, q.y);
  if (skMode === 'edit') {
    const hit = skHit(f, p, pt, true);
    if (skTool === 'move' && hit) {
      const bones = skBones(p).map(b => ({ ...b }));   // a new object: the snapshot of the automatic undo keeps the old bones
      p.sk = { ...p.sk, b: bones }; skSelB = hit.w.b.id;
      action = { ...base, kind: 'skmv', p, bid: hit.w.b.id, end: hit.end, last: L(pt), moved: false }; skSync(); requestRender(); return;
    }
    // ✚ a new bone starts at the tail (or head) of an old one when it begins there: it becomes that bone's child
    let A = L(pt), par = null;
    if (hit && hit.end !== 'm') { const b = hit.w.b; if (hit.end === 't') { A = { x: b.ex, y: b.ey }; par = b.id; } else { A = { x: b.x, y: b.y }; par = b.par || null; } }
    else if (skBones(p).length) { let bd = Infinity; for (const b of skBones(p)) { const e = skSegDist(A.x, A.y, b.x, b.y, b.ex, b.ey); if (e < bd) { bd = e; par = b.id; } } }
    action = { ...base, kind: 'skadd', p, A, B: A, par, hit, p0: pt }; requestRender(); return;
  }
  // 🤸 pose
  const hit = skHit(f, p, pt, false);
  if (!hit) { skSelB = null; requestRender(); return; }
  const b = hit.w.b, by = skById(p); skSelB = b.id;
  const ik = S.skIK && hit.end === 't' && b.par && by[b.par];
  const a0 = { ...(skAngles(skPoseOf(f, p)) || {}) };
  action = { ...base, kind: 'skpose', p, bid: b.id, ik: !!ik, before: ppState(f), a0, wh: hit.w.h, MP: hit.w.MP, g0: Math.atan2(pt.y - hit.w.h.y, pt.x - hit.w.h.x), moved: false, p0: pt };
  requestRender();
}
function skMove(a, pt) {
  const f = curFrame(), p = a.p, M = ppMats(ppPoseFor(f))[p.id], L = mApply(mInv(M), pt.x, pt.y);
  if (a.kind === 'skadd') { a.B = L; requestRender(); return; }
  if (a.kind === 'skmv') {
    const dx = L.x - a.last.x, dy = L.y - a.last.y; a.last = L; if (Math.abs(dx) + Math.abs(dy) > 0) a.moved = true;
    const bones = p.sk.b, b = bones.find(x => x.id === a.bid); if (!b) return;
    const near = (x, y, X, Y) => Math.hypot(x - X, y - Y) < 0.5;
    if (a.end === 'h' || a.end === 'm') {
      const par = bones.find(x => x.id === b.par);
      if (a.end === 'h' && par && near(par.ex, par.ey, b.x, b.y)) { par.ex += dx; par.ey += dy; for (const s of bones) if (s !== b && s.par === par.id && near(s.x, s.y, b.x, b.y)) { s.x += dx; s.y += dy; } }
      b.x += dx; b.y += dy;
    }
    if (a.end === 't' || a.end === 'm') { for (const c of bones) if (c.par === b.id && near(c.x, c.y, b.ex, b.ey)) { c.x += dx; c.y += dy; } b.ex += dx; b.ey += dy; }
    f.ver++; requestRender(); return;
  }
  if (a.kind !== 'skpose') return;
  if (!a.moved && Math.hypot(pt.x - a.p0.x, pt.y - a.p0.y) < 3 * DPR / vs) return;
  a.moved = true;
  const q = ppQ(f, p.id), ang = { ...a.a0 };
  if (a.ik) skIK(p, a.bid, pt, ang, M);
  else {
    const sg = (a.MP[0] * a.MP[3] - a.MP[1] * a.MP[2]) < 0 ? -1 : 1, g = Math.atan2(pt.y - a.wh.y, pt.x - a.wh.x);
    ang[a.bid] = (a.a0[a.bid] || 0) + sg * skDegWrap((g - a.g0) / DEG);
  }
  q.b = ang; f.ver++; requestRender();
}
// two-bone IK: the tail of bone `bid` goes to world point pt, its parent bone and itself turn (bend side stays as it was)
function skIK(p, bid, pt, ang, M) {
  const by = skById(p), b = by[bid], pb = b && by[b.par]; if (!pb) return;
  const BM = skMats(p, ang), MPP = pb.par && by[pb.par] ? mMul(M, BM[pb.par]) : M, Q = mApply(mInv(MPP), pt.x, pt.y);
  const L1 = Math.hypot(b.x - pb.x, b.y - pb.y), L2 = Math.hypot(b.ex - b.x, b.ey - b.y); if (L1 < 1 || L2 < 1) return;
  const d1 = Math.atan2(b.y - pb.y, b.x - pb.x), d2 = Math.atan2(b.ey - b.y, b.ex - b.x);
  const D = clamp(Math.hypot(Q.x - pb.x, Q.y - pb.y), Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.01), base = Math.atan2(Q.y - pb.y, Q.x - pb.x);
  const A = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), cur = ang[pb.id] || 0, curB = ang[b.id] || 0;
  let best = null;
  for (const s of [1, -1]) {
    const th = base + s * A, ex = pb.x + L1 * Math.cos(th), ey = pb.y + L1 * Math.sin(th), ph = Math.atan2(Q.y - ey, Q.x - ex);
    const ap = cur + skDegWrap((th - d1) / DEG - cur), ab = curB + skDegWrap((ph - d2) / DEG - ap - curB);
    const cost = Math.abs(ap - cur) + 0.5 * Math.abs(ab - curB) + (Math.sign(ab) !== Math.sign(curB) && Math.abs(curB) > 5 ? 90 : 0);
    if (!best || cost < best.cost) best = { ap, ab, cost };
  }
  ang[pb.id] = best.ap; ang[b.id] = best.ab;
}
function skEnd(a) {
  const f = curFrame(), p = a.p;
  if (a.kind === 'skadd') {
    const M = ppMats(ppPoseFor(f))[p.id], wa = mApply(M, a.A.x, a.A.y), wb = mApply(M, a.B.x, a.B.y);
    if (Math.hypot(wb.x - wa.x, wb.y - wa.y) < 14 * DPR / vs) {   // a tap: select the bone under the finger
      skSelB = a.hit ? a.hit.w.b.id : null; skSync(); requestRender(); return;
    }
    const bones = skBones(p), n = bones.length + 1; let id = 'b' + n; while (bones.some(b => b.id === id)) id += 'x';
    const nb = { id, n: 'Xương ' + n, x: a.A.x, y: a.A.y, ex: a.B.x, ey: a.B.y, par: a.par };
    skSelB = id; skSetBones(p, [...bones.map(b => ({ ...b })), nb]); return;
  }
  if (a.kind === 'skmv') { if (a.moved) { p.sk = { ...p.sk }; S.frames.forEach(fr => fr.ver++); scheduleSave(); } skSync(); requestRender(); return; }
  if (a.kind === 'skpose') {
    if (!a.moved) { skSync(); requestRender(); return; }
    ppMarkKey(f, p.id); pushEntry(ppEntry(f, a.before, ppState(f))); markEdited(f); ppRetween(); ppSyncBar(); updateFrameUI(); requestRender();
  }
}

/* --- overlay: bones on the canvas while 🦴 Xương mềm is on --- */
function skDraw(c, f, px) {
  if (!skMode || S.tool !== 'puppet') return;
  const p = skTarget(true); if (!p) return;
  const rest = skMode === 'edit', ws = skWorld(f, p, rest);
  c.save(); c.lineJoin = 'round';
  for (const w of ws) {
    const dx = w.t.x - w.h.x, dy = w.t.y - w.h.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, wd = Math.min(0.12 * l, 9 * px), mx = w.h.x + dx * 0.2, my = w.h.y + dy * 0.2, sel = w.b.id === skSelB;
    c.beginPath(); c.moveTo(w.h.x, w.h.y); c.lineTo(mx - uy * wd, my + ux * wd); c.lineTo(w.t.x, w.t.y); c.lineTo(mx + uy * wd, my - ux * wd); c.closePath();
    c.fillStyle = sel ? 'rgba(255,59,90,.35)' : 'rgba(0,199,190,.25)'; c.fill(); c.lineWidth = 2 * px; c.strokeStyle = sel ? '#ff3b5a' : '#00c7be'; c.stroke();
    c.beginPath(); c.arc(w.h.x, w.h.y, 5 * px, 0, Math.PI * 2); c.fillStyle = sel ? '#ff3b5a' : '#00c7be'; c.fill(); c.lineWidth = 1.5 * px; c.strokeStyle = '#fff'; c.stroke();
    if (rest || (S.skIK && w.b.par)) { c.beginPath(); c.arc(w.t.x, w.t.y, (rest ? 5 : 7) * px, 0, Math.PI * 2); c.lineWidth = 2 * px; c.strokeStyle = sel ? '#ff3b5a' : '#fff'; c.stroke(); }
  }
  if (action && action.kind === 'skadd') {
    const M = ppMats(ppPoseFor(f))[p.id], A = mApply(M, action.A.x, action.A.y), B = mApply(M, action.B.x, action.B.y);
    c.setLineDash([6 * px, 4 * px]); c.lineWidth = 3 * px; c.strokeStyle = '#ffb21e'; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke(); c.setLineDash([]);
  }
  c.restore();
}

/* --- 🪄 a human skeleton fitted to the picture (standing figure, arms anywhere) ---
   skFitFigure reads the picture row by row: dark outlines split a row into pieces (an arm drawn against the body is its own
   piece), the two legs are followed up from the feet until they meet (the crotch), the neck is the narrowest row under the
   head, the arms are the pieces beside the body. Joints in the piece's own coords; null when it cannot tell. */
function skFitFigure(p) {
  const c = p.c; if (!c) return null;
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const op = (x, y) => d[(y * w + x) * 4 + 3] > 100, dk = (x, y) => { const k = (y * w + x) * 4; return d[k + 3] > 200 && 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2] < 70; };
  let top = -1, bot = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 2) if (op(x, y)) { if (top < 0) top = y; bot = y; break; }
  const H0 = bot - top; if (top < 0 || H0 < 40) return null;
  const minW = Math.max(2, Math.round(H0 * 0.006));
  const spans = (y, cut) => { const o = []; let s0 = -1; y = Math.round(y); for (let x = 0; x <= w; x++) { const on = x < w && op(x, y) && !(cut && dk(x, y)); if (on && s0 < 0) s0 = x; if (!on && s0 >= 0) { if (x - s0 >= minW) o.push([s0, x - 1]); s0 = -1; } } return o; };
  const cen = r => (r[0] + r[1]) / 2, wid = r => r[1] - r[0] + 1, gapTo = (r, x) => x < r[0] ? r[0] - x : x > r[1] ? x - r[1] : 0;
  const near = (list, x, max) => { let b = null, bd = max; for (const r of list) { const e = gapTo(r, x); if (e < bd || (e === bd && b && Math.abs(cen(r) - x) < Math.abs(cen(b) - x))) { bd = e; b = r; } } return b; };
  // head
  const hr = spans(top + 0.04 * H0, false); if (!hr.length) return null;
  const hx = cen(hr.reduce((a, r) => wid(r) > wid(a) ? r : a));
  // feet and legs
  const yb = Math.round(bot - 0.02 * H0); let fr = spans(yb, false); if (fr.length < 2) fr = spans(yb, true); if (!fr.length) return null;
  let xL = fr.length > 1 ? cen(fr[0]) : cen(fr[0]) - 0.04 * H0, xR = fr.length > 1 ? cen(fr[fr.length - 1]) : cen(fr[0]) + 0.04 * H0;
  const trL = [], trR = []; let crotch = Math.round(top + 0.55 * H0);
  for (let y = yb; y > top + 0.3 * H0; y--) {
    const P = spans(y, true), a = near(P, xL, 0.05 * H0), b = near(P, xR, 0.05 * H0);
    if (!a || !b || a === b || wid(a) > 0.25 * H0 || wid(b) > 0.25 * H0) { crotch = y + 1; break; }
    xL = 0.7 * xL + 0.3 * cen(a); xR = 0.7 * xR + 0.3 * cen(b); trL[y] = xL; trR[y] = xR;
  }
  if (bot - crotch < 0.15 * H0) return null;
  const legX = (tr, y) => { for (let k = Math.round(y); k <= yb; k++) if (tr[k] != null) return tr[k]; return null; };
  const kneeY = (crotch + yb) / 2, ftY = bot - 0.03 * H0;
  // neck: walking down from the widest row of the head, the first row where the width stops shrinking
  const wAt = y => { const r = near(spans(y, false), hx, 0.02 * H0); return r ? wid(r) : 0; };
  let ym = top, wm = 0; for (let y = top; y < top + 0.3 * (crotch - top); y++) { const v = wAt(y); if (v > wm) { wm = v; ym = y; } }
  let neck = ym, wn = wm, up = 0;
  for (let y = ym + 1; y < crotch - 0.3 * (crotch - top); y++) { const v = wAt(y); if (v < wn) { wn = v; neck = y; up = 0; } else if (v > wn + 0.03 * H0 && ++up > 3) break; }
  if (neck <= ym) neck = Math.round(top + 0.2 * (crotch - top));
  const body = crotch - neck;
  // the body's piece on a row (contains / is nearest to the centre line)
  const torsoAt = y => near(spans(y, true), hx, 0.1 * H0);
  const midY = neck + 0.5 * body, tm = torsoAt(midY), tx = tm ? cen(tm) : hx;
  const J = { head: { x: hx, y: top }, neck: { x: hx, y: neck }, chest: { x: tx, y: neck + 0.25 * body }, root: { x: tx, y: crotch - 0.08 * body },
    hpL: { x: legX(trL, crotch) ?? tx - 0.05 * H0, y: crotch }, hpR: { x: legX(trR, crotch) ?? tx + 0.05 * H0, y: crotch },
    knL: { x: legX(trL, kneeY) ?? xL, y: kneeY }, knR: { x: legX(trR, kneeY) ?? xR, y: kneeY },
    ftL: { x: legX(trL, ftY) ?? xL, y: ftY }, ftR: { x: legX(trR, ftY) ?? xR, y: ftY } };
  // arms: pieces beside the body's piece, followed downwards
  for (const sd of ['L', 'R']) {
    const pts = [];
    for (let y = Math.round(neck + 0.04 * body); y < bot; y += 2) {
      const P = spans(y, true), t = near(P, tx, 0.1 * H0); if (!t) continue;
      const side = P.filter(r => sd === 'L' ? r[1] < t[0] : r[0] > t[1]); if (!side.length) { if (pts.length) break; continue; }
      const r = sd === 'L' ? side[side.length - 1] : side[0];
      if (pts.length && Math.abs(cen(r) - pts[pts.length - 1].x) > 0.06 * H0) break;
      pts.push({ x: cen(r), y });
    }
    if (pts.length < 0.12 * H0 / 2) return null;   // no arm found on this side (raised, or not outlined): let another fit try
    const a = pts[0], z = pts[pts.length - 1], m = pts[Math.floor(pts.length / 2)];
    J['sh' + sd] = { x: a.x, y: a.y + 0.02 * H0 }; J['el' + sd] = { x: m.x, y: m.y }; J['ha' + sd] = { x: z.x, y: z.y - 0.02 * H0 };
  }
  for (const k in J) { J[k].x += p.ox; J[k].y += p.oy; }   // picture pixels → the piece's coords
  return J;
}
/* 🪄 fit #2, for drawn characters in a turnaround sheet (front, 3/4 or side view, arms hanging, any build): the outline of
   the whole figure gives the neck (narrowest row under the head), the gap between the legs gives the crotch, and the skin
   colour (read on the face) finds the hands and forearms wherever they hang: beside the body (front) or over it (side
   view, only one arm shows: then only one arm gets bones). The rest comes from body proportions measured on the picture. */
function skFitFigure2(p) {
  const c = p.c; if (!c) return null;
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const op = (x, y) => d[(y * w + x) * 4 + 3] > 100;
  const L = new Int32Array(h).fill(-1), R = new Int32Array(h).fill(-1); let top = -1, bot = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (op(x, y)) { if (L[y] < 0) L[y] = x; R[y] = x; if (top < 0) top = y; bot = y; }
  const H0 = bot - top; if (top < 0 || H0 < 60) return null;
  const mid = y => { y = clamp(Math.round(y), top, bot); for (let k = 0; k < 20; k++) { const v = L[y + k] >= 0 ? y + k : L[y - k] >= 0 ? y - k : -1; if (v >= 0) return (L[v] + R[v]) / 2; } return w / 2; };
  const wid = y => L[y] < 0 ? 0 : R[y] - L[y] + 1;
  // neck: from the widest row of the head down to where the outline stops narrowing (the shoulders start)
  let ym = top, wm = 0, nar = 0; for (let y = top; y < top + 0.22 * H0; y++) { const v = wid(y), lo = y > top + 0.07 * H0; if (lo && v > 1.3 * wm) break; if (nar && v > 1.25 * nar) break; if (lo && v < 0.85 * wm) nar = nar ? Math.min(nar, v) : v; if (!nar && v > wm) { wm = v; ym = y; } }   // the head's widest row (below the hair tufts: stop at the chin narrowing / the shoulders)
  let neck = ym, wn = wm; for (let y = ym + 1; y < top + 0.45 * H0; y++) { const v = wid(y); if (v < wn) { wn = v; neck = y; } else if (v > wn + 0.15 * wm) break; }
  if (neck - top < 0.1 * H0) return null;
  // the legs: two spans at the feet, followed up while there is a gap between them
  // (side view: the far leg is a sliver behind the near one, split from it by an outline)
  const dk = (x, y) => { const k = (y * w + x) * 4; return 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2] < 70; };
  let cut = false;
  const spans = y => { const o = []; let s0 = -1; for (let x = 0; x <= w; x++) { const on = x < w && op(x, y) && !(cut && dk(x, y)); if (on && s0 < 0) s0 = x; if (!on && s0 >= 0) { if (x - s0 > 0.01 * H0) o.push([s0, x - 1]); s0 = -1; } } return o; };
  const yb = Math.round(bot - 0.12 * H0), lo = neck + 0.5 * (bot - neck), hi = neck + 0.68 * (bot - neck);
  let fr = spans(yb), crotch = neck + 0.64 * (bot - neck);
  if (fr.length < 2) { cut = true; fr = spans(yb); }
  const legs = []; let xA = null, xB = null;
  if (fr.length >= 2) {
    const sp = [...fr].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, 2).sort((a, b) => a[0] - b[0]);
    xA = (sp[0][0] + sp[0][1]) / 2; xB = (sp[1][0] + sp[1][1]) / 2; let y = yb;
    for (; y > lo; y--) {
      const P = spans(y), near = x => P.reduce((b, r) => { const e = x < r[0] ? r[0] - x : x > r[1] ? x - r[1] : 0; return !b || e < b.e ? { r, e } : b; }, null);
      const a = near(xA), b = near(xB); if (!a || !b || a.r === b.r || a.e > 0.04 * H0 || b.e > 0.04 * H0) break;
      xA = 0.8 * xA + 0.2 * (a.r[0] + a.r[1]) / 2; xB = 0.8 * xB + 0.2 * (b.r[0] + b.r[1]) / 2; legs[y] = [xA, xB];
    }
    if (y <= hi) crotch = clamp(y, lo, hi);
  }
  const legAt = (yy, i) => { for (let k = Math.round(yy); k <= yb; k++) if (legs[k]) return legs[k][i]; return null; };
  const apart = xA != null && Math.abs(xB - xA) > 0.12 * H0;   // front / 3-4: legs apart; side view: one behind the other
  const body = crotch - neck, hipY = crotch - 0.12 * body, ftY = bot - 0.05 * H0, knY = crotch + 0.55 * (ftY - crotch);
  const cx = mid(hipY), hx = mid(top + 0.5 * (neck - top));
  const leg = (i, sd) => {
    const hp = apart ? { x: legAt(hipY, i) ?? cx + (i ? 1 : -1) * 0.06 * H0, y: hipY } : { x: cx, y: hipY };
    const ft = { x: legAt(bot - 0.1 * H0, i) ?? (i ? xB : xA) ?? cx, y: ftY }, kn = { x: legAt(knY, i) ?? (hp.x + ft.x) / 2, y: knY };
    return { ['hp' + sd]: hp, ['kn' + sd]: kn, ['ft' + sd]: ft };
  };
  if (!apart && xA != null) {   // side view: the leg drawn in front (wider) gets the bones drawn last (R)
    const wa = spans(yb).map(r => r[1] - r[0]); if (wa.length >= 2 && wa[0] > wa[wa.length - 1]) legs.forEach(v => v && v.reverse());
  }
  if (!apart && xA != null) {   // side view: the leg drawn in front (wider) gets the bones drawn last (R)
    const wa = spans(yb).map(r => r[1] - r[0]); if (wa.length >= 2 && wa[0] > wa[wa.length - 1]) legs.forEach(v => v && v.reverse());
  }
  const J = { head: { x: hx, y: top }, neck: { x: mid(neck), y: neck }, chest: { x: mid(neck + 0.06 * body), y: neck + 0.06 * body },
    root: { x: cx, y: hipY - 0.05 * body }, ...leg(0, 'L'), ...leg(1, 'R') };
  // skin colour from the face (below the hair, middle of the head)
  const hw = wid(Math.round(top + 0.6 * (neck - top))) || wm, sk = [];
  for (let y = Math.round(top + 0.6 * (neck - top)); y < neck - 0.08 * (neck - top); y += 2) for (let x = Math.round(hx - 0.2 * hw); x < hx + 0.2 * hw; x += 2) {
    if (x < 0 || x >= w) continue; const k = (y * w + x) * 4; if (d[k + 3] > 200 && 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2] > 90) sk.push([d[k], d[k + 1], d[k + 2]]);
  }
  if (sk.length > 20) {
    const med = i => sk.map(v => v[i]).sort((a, b) => a - b)[sk.length >> 1], S0 = [med(0), med(1), med(2)];
    const st = Math.max(1, Math.round(H0 / 400)), GW = Math.ceil(w / st), y0 = Math.round(neck + 0.1 * body), y1 = Math.round(crotch + 0.12 * (bot - crotch));
    const isSk = (x, y) => { const k = (y * w + x) * 4; return d[k + 3] > 200 && Math.max(Math.abs(d[k] - S0[0]), Math.abs(d[k + 1] - S0[1]), Math.abs(d[k + 2] - S0[2])) < 24; };
    const lab = new Int32Array(GW * Math.ceil(h / st)).fill(-1), comps = [];
    for (let y = y0; y < y1; y += st) for (let x = 0; x < w; x += st) {
      const k = (y / st | 0) * GW + (x / st | 0); if (lab[k] !== -1 || !isSk(x, y)) continue;
      const cm = { n: 0, cells: [] }, q = [[x, y]]; lab[k] = comps.length;
      while (q.length) { const [X, Y] = q.pop(); cm.n++; cm.cells.push([X, Y]);
        for (const [u, v] of [[X + st, Y], [X - st, Y], [X, Y + st], [X, Y - st]]) { if (u < 0 || u >= w || v < y0 || v >= y1) continue; const kk = (v / st | 0) * GW + (u / st | 0); if (lab[kk] === -1 && isSk(u, v)) { lab[kk] = comps.length; q.push([u, v]); } } }
      comps.push(cm);
    }
    const arms = comps.filter(cm => cm.n * st * st > 0.0015 * H0 * H0).sort((a, b) => b.n - a.n).slice(0, 2);
    for (const cm of arms) {
      let ty = Infinity, by = -Infinity, sx = 0; for (const [x, y] of cm.cells) { ty = Math.min(ty, y); by = Math.max(by, y); sx += x; }
      let lx = Infinity, rx = -Infinity; for (const [x] of cm.cells) { lx = Math.min(lx, x); rx = Math.max(rx, x); }
      if (by - ty < 0.06 * H0 || by - ty < 1.2 * (rx - lx)) continue;   // a hand + forearm is long, a print on the shirt is not
      const rowX = yy => { let a = 0, n = 0; for (const [x, y] of cm.cells) if (Math.abs(y - yy) <= st) { a += x; n++; } return n ? a / n : null; };
      cm.mx = sx / cm.n; cm.ty = ty; cm.by = by; cm.rowX = rowX;
    }
    const ok = arms.filter(cm => cm.rowX).sort((a, b) => a.mx - b.mx);
    const sides = ok.length === 2 ? ['L', 'R'] : ok.length === 1 ? [ok[0].mx < cx ? 'L' : 'R'] : [];
    ok.forEach((cm, i) => {
      const sd = sides[i], ha = { x: cm.rowX(cm.by - 0.04 * H0) ?? cm.mx, y: cm.by - 0.04 * H0 }, shY = neck + 0.16 * body;
      const tx = cm.rowX(cm.ty + 2 * st) ?? ha.x, sh = { x: tx + (mid(shY) - tx) * 0.35, y: shY };
      const eY = Math.max(cm.ty + st, sh.y + 0.55 * (ha.y - sh.y)), el = { x: cm.rowX(eY) ?? sh.x + 0.6 * (ha.x - sh.x), y: eY };
      J['sh' + sd] = sh; J['el' + sd] = el; J['ha' + sd] = ha;
    });
  }
  for (const k in J) { J[k].x += p.ox; J[k].y += p.oy; }
  return J;
}
const skJointsOk = J => !!J && J.head.y < J.neck.y && J.neck.y <= J.chest.y && J.chest.y < J.root.y && ['L', 'R'].every(sd => J.root.y < J['kn' + sd].y && J['kn' + sd].y < J['ft' + sd].y && (!J['sh' + sd] || J['sh' + sd].y < J.root.y)) && (J.shL || J.shR);
// the 11 bones of a standing person from fitted joints (piece coords): hip → back → head, arms, legs (left = left of the screen)
function skHumanBones(J) {
  const hgt = Math.max(J.ftL.y, J.ftR.y) - J.head.y || 100, r = J.root, mk = (id, n, a, b, par) => ({ id, n, x: a.x, y: a.y, ex: b.x, ey: b.y, par });
  return [
    mk('hip', 'Hông', r, { x: r.x, y: r.y + 0.07 * hgt }, null), mk('spine', 'Lưng', r, J.chest, 'hip'),
    mk('legL', 'Đùi trái', J.hpL, J.knL, 'hip'), mk('shinL', 'Ống chân trái', J.knL, J.ftL, 'legL'),
    mk('legR', 'Đùi phải', J.hpR, J.knR, 'hip'), mk('shinR', 'Ống chân phải', J.knR, J.ftR, 'legR'),
    mk('head', 'Đầu', J.neck, J.head, 'spine'),
    ...(J.shL ? [mk('armL', 'Tay trái', J.shL, J.elL, 'spine'), mk('foreL', 'Cẳng tay trái', J.elL, J.haL, 'armL')] : []),
    ...(J.shR ? [mk('armR', 'Tay phải', J.shR, J.elR, 'spine'), mk('foreR', 'Cẳng tay phải', J.elR, J.haR, 'armR')] : []),
  ];
}
function skAuto() {
  const p = skTarget(); if (!p) return;
  const f = curFrame(), P = ppPoseFor(f), M = ppMats(P)[p.id], src = makeCanvas(W, H), x = src.getContext('2d');
  skRestId = p.id; ppOnlyRoot = p.id;
  try { drawPuppet(x, P, { ...(f.lip || {}), bw: null, jg: null }); } finally { ppOnlyRoot = null; skRestId = skMode === 'edit' ? p.id : null; }
  const d = x.getImageData(0, 0, W, H).data, pts = []; for (let y = 0; y < H; y += 4) for (let X = 0; X < W; X += 4) if (d[(y * W + X) * 4 + 3] > 100) pts.push({ x: X, y });
  // 1) rows of the picture itself  2) the photo cutter's fit  3) generic human proportions in the box
  let J = null; try { let F = skFitFigure2(p); if (!skJointsOk(F)) F = skFitFigure(p); if (skJointsOk(F)) { J = {}; for (const k in F) J[k] = mApply(M, F[k].x, F[k].y); } } catch (e) { console.warn(e); }
  if (!J) { try { J = pts.length > 20 ? ppFitJoints(src, pts) : null; } catch (e) { console.warn(e); } if (!skJointsOk(J)) J = null; }
  if (!J && pts.length > 20) { try { J = rigAutoFit([{ id: 'img', pts }]); } catch (e) { J = null; } }
  src.width = 0;
  if (!J) { toast('Không tìm được dáng người trong ảnh. Dùng ✎ Đặt xương để tự kéo xương'); return; }
  const li = mInv(M), JL = {}; for (const k in J) JL[k] = mApply(li, J[k].x, J[k].y);
  const bones = skHumanBones(JL);
  skSelB = null; skSetBones(p, bones); histFlush();
  if (skMode !== 'edit') { skMode = 'edit'; skRestId = p.id; }
  skTool = 'move'; skSync(); ppSyncBar(); requestRender();
  toast(`Đã đặt ${bones.length} xương${bones.length < 11 ? ' (ảnh nghiêng: chỉ thấy 1 tay)' : ''}. Chấm nào lệch khuỷu tay / đầu gối thì kéo cho đúng, rồi bấm 🤸 Kéo xương để tạo dáng`, 6000);
}
function skDelBone(all) {
  const p = skTarget(); if (!p) return;
  if (all) { skSelB = null; skSetBones(p, []); toast('Đã xoá hết xương của layer này'); return; }
  const bones = skBones(p), b = bones.find(x => x.id === skSelB); if (!b) { toast('Chạm chọn 1 xương trước'); return; }
  // its children hang on its parent instead
  skSetBones(p, bones.filter(x => x !== b).map(x => x.par === b.id ? { ...x, par: b.par || null } : { ...x })); skSelB = null;
}
function skOrder(d) {
  const p = skTarget(); if (!p) return; const bones = skBones(p).map(b => ({ ...b })), i = bones.findIndex(b => b.id === skSelB);
  if (i < 0) { toast('Chạm chọn 1 xương trước'); return; } const j = clamp(i + d, 0, bones.length - 1); if (i === j) return;
  const [b] = bones.splice(i, 1); bones.splice(j, 0, b); skSetBones(p, bones);
  toast(d > 0 ? 'Phần ảnh của xương này vẽ lên trước' : 'Phần ảnh của xương này vẽ ra sau', 1800);
}
function skReset() {
  const p = skTarget(); if (!p) return;
  ppKeyEdit(f => { const q = f.pp && f.pp[p.id]; if (q && q.b) delete q.b; ppMarkKey(f, p.id); });
  toast('Về dáng gốc ở frame này', 1500);
}
{
  const on = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', fn); };
  on('skOpen', () => { if (skMode) skToggle(skMode); else { const p = skTarget(); if (p) skToggle(skBones(p).length ? 'pose' : 'edit'); } });
  on('skPoseBtn', () => skToggle('pose')); on('skEditBtn', () => skToggle('edit')); on('skAuto', skAuto); on('skReset', skReset);
  on('skDel', () => skDelBone(false)); on('skDelAll', () => skDelBone(true)); on('skUp', () => skOrder(1)); on('skDown', () => skOrder(-1));
  document.querySelectorAll('[data-skt]').forEach(b => b.addEventListener('click', () => { skTool = b.dataset.skt; skSync(); if (skMode !== 'edit') skToggle('edit'); }));
  const ik = document.getElementById('skIK'); if (ik) ik.addEventListener('change', () => { S.skIK = ik.checked; saveSettings(); requestRender(); });
  const so = document.getElementById('skSoft'); if (so) so.addEventListener('change', () => { S.skSoft = +so.value; saveSettings(); S.frames.forEach(fr => fr.ver++); requestRender(); });
  skSync();
}
