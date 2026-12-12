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
function skWeights(p, im) {
  const bones = skBones(p), w = im.c.width, h = im.c.height, holder = im.holder || p;
  const key = JSON.stringify([bones, S.skSoft, w, h, im.x, im.y]);
  const old = skWCache.get(holder); if (old && old.key === key && old.c === im.c) return old;
  if (old) old.layers.forEach(L => { if (L) L.c.width = 0; });
  const d = im.c.getContext('2d').getImageData(0, 0, w, h).data;
  // 1) which bone owns each spot: one geodesic "flood" from all bones at once, on a fine grid (~1/360 of the picture);
  //    a dark outline is almost a wall, so an arm drawn against the body stays apart from it (like Moho's regions)
  const g = Math.max(1, Math.max(w, h) / 360), GW = Math.ceil(w / g), GH = Math.ceil(h / g), NG = GW * GH;
  const mask = new Uint8Array(NG), dark = new Uint8Array(NG); let nm = 0, nd = 0;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    let best = 0, lum = 255;
    for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const x = Math.min(w - 1, Math.floor((i + u) * g)), y = Math.min(h - 1, Math.floor((j + v) * g)), k = (y * w + x) * 4;
      if (d[k + 3] > best) best = d[k + 3]; if (d[k + 3] > 200) lum = Math.min(lum, 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]);
    }
    if (best > 40) { mask[j * GW + i] = 1; nm++; if (lum < 70) { dark[j * GW + i] = 1; nd++; } }
  }
  const darkCost = nd < 0.35 * nm ? 25 : 1;   // unless the drawing is mostly dark
  const toG = (x, y) => ({ x: (x - im.x) / g, y: (y - im.y) / g });
  const segs = bones.map(b => [toG(b.x, b.y), toG(b.ex, b.ey)]);
  const segOwner = (gx, gy) => { let bi = 0, bd = Infinity; segs.forEach(([A, B], k) => { const e = skSegDist(gx, gy, A.x, A.y, B.x, B.y); if (e < bd) { bd = e; bi = k; } }); return bi; };
  const D = new Float64Array(NG).fill(Infinity), own = new Int16Array(NG).fill(-1), hp = { d: [], i: [] };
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
      const nd2 = dd + (dx && dy ? Math.SQRT2 : 1) * (dark[n] ? darkCost : 1);
      if (nd2 < D[n]) { D[n] = nd2; own[n] = o; skHeapPush(hp, nd2, n); }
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
  const idx = {}; bones.forEach((b, k) => idx[b.id] = k); const joints = [];
  bones.forEach((b, k) => {
    const a = b.par != null ? idx[b.par] : undefined; if (a == null) return;
    const pa = bones[a], lb = Math.hypot(b.ex - b.x, b.ey - b.y), la = Math.hypot(pa.ex - pa.x, pa.ey - pa.y); if (lb < 1) return;
    const R = clamp((S.skSoft || 1) * 0.035 * Math.max(w, h), 3, 0.45 * Math.max(4, Math.min(lb, la || lb)));
    joints.push({ a, b: k, x: b.x, y: b.y, ux: (b.ex - b.x) / lb, uy: (b.ey - b.y) / lb, R });
  });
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
  const layers = box.map(([x0, y0, x1, y1]) => { if (x1 < x0) return null; const lw = x1 - x0 + 1, lh = y1 - y0 + 1; return { x: x0, y: y0, w: lw, h: lh, img: new ImageData(lw, lh) }; });
  const copy = (k, L) => { const t = layers[L]; if (!t) return; const x = k % w, y = (k - x) / w, o = ((y - t.y) * t.w + x - t.x) * 4, s0 = k * 4; t.img.data[o] = d[s0]; t.img.data[o + 1] = d[s0 + 1]; t.img.data[o + 2] = d[s0 + 2]; t.img.data[o + 3] = d[s0 + 3]; };
  for (let k = 0; k < w * h; k++) if (lay[k] >= 0) copy(k, lay[k]);
  for (let k = 0; k < dual.length; k += 2) copy(dual[k], dual[k + 1]);
  const outL = layers.map(t => { if (!t) return null; const c = makeCanvas(t.w, t.h); c.getContext('2d').putImageData(t.img, 0, 0); return { c, x: im.x + t.x, y: im.y + t.y }; });
  const out = { key, c: im.c, layers: outL, soft };
  skWCache.set(holder, out); return out;
}

/* --- drawing one piece through its bones (ctx: untransformed, M = the piece's world matrix) --- */
function skDrawPiece(ctx, p, im, M, q) {
  const bones = skBones(p); if (!bones.length || !im.c) return false;
  const W8 = skWeights(p, im), BM = skMats(p, skAngles(q)), mats = bones.map(b => BM[b.id]);
  const pos = c => { let x = 0, y = 0; for (const [b, w] of c.w) { const m = mats[b]; x += w * (m[0] * c.x + m[2] * c.y + m[4]); y += w * (m[1] * c.x + m[3] * c.y + m[5]); } return { x, y }; };
  const T0 = ctx.getTransform(), sc = (Math.hypot(M[0], M[1]) || 1) * (Math.hypot(T0.a, T0.b) || 1), grow = 1.1 / sc;
  ctx.save(); ctx.transform(...M);
  bones.forEach((b, bi) => {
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
const skJointsOk = J => !!J && ['L', 'R'].every(sd => J.head.y < J.neck.y && J.neck.y <= J.chest.y && J.chest.y < J.root.y && J.root.y < J['kn' + sd].y && J['kn' + sd].y < J['ft' + sd].y && J['sh' + sd].y < J.root.y);
// the 11 bones of a standing person from fitted joints (piece coords): hip → back → head, arms, legs (left = left of the screen)
function skHumanBones(J) {
  const hgt = Math.max(J.ftL.y, J.ftR.y) - J.head.y || 100, r = J.root, mk = (id, n, a, b, par) => ({ id, n, x: a.x, y: a.y, ex: b.x, ey: b.y, par });
  return [
    mk('hip', 'Hông', r, { x: r.x, y: r.y + 0.07 * hgt }, null), mk('spine', 'Lưng', r, J.chest, 'hip'),
    mk('legL', 'Đùi trái', J.hpL, J.knL, 'hip'), mk('shinL', 'Ống chân trái', J.knL, J.ftL, 'legL'),
    mk('legR', 'Đùi phải', J.hpR, J.knR, 'hip'), mk('shinR', 'Ống chân phải', J.knR, J.ftR, 'legR'),
    mk('head', 'Đầu', J.neck, J.head, 'spine'),
    mk('armL', 'Tay trái', J.shL, J.elL, 'spine'), mk('foreL', 'Cẳng tay trái', J.elL, J.haL, 'armL'),
    mk('armR', 'Tay phải', J.shR, J.elR, 'spine'), mk('foreR', 'Cẳng tay phải', J.elR, J.haR, 'armR'),
  ];
}
function skAuto() {
  const p = skTarget(); if (!p) return;
  const f = curFrame(), P = ppPoseFor(f), M = ppMats(P)[p.id], src = makeCanvas(W, H), x = src.getContext('2d');
  skRestId = p.id; ppOnlyRoot = p.id;
  try { drawPuppet(x, P, { ...(f.lip || {}), bw: null, jg: null }); } finally { ppOnlyRoot = null; skRestId = skMode === 'edit' ? p.id : null; }
  const d = x.getImageData(0, 0, W, H).data, pts = []; for (let y = 0; y < H; y += 4) for (let X = 0; X < W; X += 4) if (d[(y * W + X) * 4 + 3] > 100) pts.push({ x: X, y });
  // 1) rows of the picture itself  2) the photo cutter's fit  3) generic human proportions in the box
  let J = null; try { const F = skFitFigure(p); if (skJointsOk(F)) { J = {}; for (const k in F) J[k] = mApply(M, F[k].x, F[k].y); } } catch (e) { console.warn(e); }
  if (!J) { try { J = pts.length > 20 ? ppFitJoints(src, pts) : null; } catch (e) { console.warn(e); } if (!skJointsOk(J)) J = null; }
  if (!J && pts.length > 20) { try { J = rigAutoFit([{ id: 'img', pts }]); } catch (e) { J = null; } }
  src.width = 0;
  if (!J) { toast('Không tìm được dáng người trong ảnh. Dùng ✎ Đặt xương để tự kéo xương'); return; }
  const li = mInv(M), JL = {}; for (const k in J) JL[k] = mApply(li, J[k].x, J[k].y);
  const bones = skHumanBones(JL);
  skSelB = null; skSetBones(p, bones); histFlush();
  if (skMode !== 'edit') { skMode = 'edit'; skRestId = p.id; }
  skTool = 'move'; skSync(); ppSyncBar(); requestRender();
  toast('Đã đặt 11 xương. Chấm nào lệch khuỷu tay / đầu gối thì kéo cho đúng, rồi bấm 🤸 Kéo xương để tạo dáng', 6000);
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
