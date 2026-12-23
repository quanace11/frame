/* ===== 🐉 Hiệu ứng nội lực (R10): hình vẽ =====
   FV_DRAW[loại](cx, {e, i, t0, tau}) thả các món vào cx.put(độ xa, vẽ). Mọi hình vẽ bằng code (rồng gốc, không theo nhân vật nào có sẵn);
   rồng ở đây là BẢN TẠM cho tới khi có tranh rồng riêng: thay fvHead (đầu) và fvBody (1 khúc thân) là đủ, đường bay và lớp trước / sau giữ nguyên. */
const FV_DRAW = {}, fvU = v => clamp(v, 0, 1), fvEase = u => u * u * (3 - 2 * u);
const fvRgb = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), fvMix = (a, b, u) => { const A = fvRgb(a), B = fvRgb(b); return '#' + A.map((v, k) => Math.round(v + (B[k] - v) * u).toString(16).padStart(2, '0')).join(''); };
const fvA = (c, a) => { const q = fvRgb(c); return `rgba(${q[0]},${q[1]},${q[2]},${fvU(a).toFixed(3)})`; };
// bảng màu của 1 hiệu ứng: nét tối, thân, sáng, bụng, lõi trắng nóng
const fvPal = c => ({ ink: fvMix(c, '#3a1500', 0.72), deep: fvMix(c, '#b34700', 0.5), mid: c, lite: fvMix(c, '#ffffff', 0.45), pale: fvMix(c, '#fffdf0', 0.78), core: '#fffef4' });
function fvGlow(ctx, x, y, r, c, a) { if (!(r > 0) || a <= 0) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, fvA(c, a)); g.addColorStop(0.45, fvA(c, a * 0.45)); g.addColorStop(1, fvA(c, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); }

/* --- đường rồng trong thế giới: từ sau lưng, quấn 1,25 vòng quanh người từ thấp lên cao, ra phía trước rồi uốn tới chỗ gặp nhau --- */
const FV_N = 190, FV_LEN = 3.7;
function fvDragonPath(w, P, dir, seed, c) {
  const T = w.tall, L = Math.hypot(P.X - w.X, P.Z - w.Z) || 1, fx = (P.X - w.X) / L, fz = (P.Z - w.Z) / L, a = c.a * DEG;
  // n = bên hông phía xa máy: vòng giữa vắt qua trước bụng, vòng cuối ra từ SAU vai nên không che mặt và 2 tay đang đẩy chưởng (dir = −1: ngược lại)
  let nx = -fz, nz = fx; if (-nx * Math.sin(a) + nz * Math.cos(a) < 0) { nx = -nx; nz = -nz; } if (dir < 0) { nx = -nx; nz = -nz; }
  const pt = [], N1 = 96, r0 = 0.3 * T, r1 = 0.52 * T, at = (th, r, h) => ({ X: w.X + (fx * Math.cos(th) + nx * Math.sin(th)) * r, Z: w.Z + (fz * Math.cos(th) + nz * Math.sin(th)) * r, H: w.H + h * T });
  for (let k = 0; k <= N1; k++) { const u = k / N1; pt.push(at(Math.PI - u * 2.5 * Math.PI, r0 + (r1 - r0) * Math.sin(Math.PI * 0.5 * u), 0.12 + 0.9 * u)); }   // 180° (sau lưng) → −270° = bên hông, đang đi về phía trước
  const E = pt[N1], end = { X: P.X - fx * T * 0.36, Z: P.Z - fz * T * 0.36, H: P.H }, far = Math.hypot(end.X - E.X, end.Z - E.Z, end.H - E.H), ph = sxRnd(seed, 1) * 0.6 - 0.3, N2 = FV_N - N1, ez = clamp(far / (2 * T), 0.2, 1);   // gần nhau thì bớt uốn lượn, không thì cổ rồng gãy góc
  const V0 = { X: fx * far * 0.9, Z: fz * far * 0.9, H: 0.45 * T * ez }, V1 = { X: fx * far * 0.7, Z: fz * far * 0.7, H: 0 };
  for (let k = 1; k <= N2; k++) { const u = k / N2, u2 = u * u, u3 = u2 * u, A = 2 * u3 - 3 * u2 + 1, B = u3 - 2 * u2 + u, C = -2 * u3 + 3 * u2, D = u3 - u2, wv = Math.sin(u * Math.PI * 2 + ph) * Math.sin(u * Math.PI) * 0.17 * T * ez; const q = {}; for (const z of ['X', 'Z', 'H']) q[z] = A * E[z] + B * V0[z] + C * end[z] + D * V1[z]; q.H += wv; pt.push(q); }
  for (let n = 0; n < 14; n++) for (let k = N1 - 14; k < pt.length - 3; k++) for (const z of ['X', 'Z', 'H']) pt[k][z] = (pt[k - 1][z] + 2 * pt[k][z] + pt[k + 1][z]) / 4;
  let s = 0; pt[0].s = 0; for (let k = 1; k < pt.length; k++) { s += Math.hypot(pt[k].X - pt[k - 1].X, pt[k].Z - pt[k - 1].Z, pt[k].H - pt[k - 1].H); pt[k].s = s; } return { pt, len: s, fx, fz };
}
function fvAlong(R, s) { const p = R.pt; s = clamp(s, 0, R.len); let a = 0, b = p.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (p[m].s <= s) a = m; else b = m; } const u = (s - p[a].s) / Math.max(1e-6, p[b].s - p[a].s); return { X: lerp(p[a].X, p[b].X, u), Z: lerp(p[a].Z, p[b].Z, u), H: lerp(p[a].H, p[b].H, u) }; }
// người + chỗ gặp của 1 con rồng lúc bắt đầu bay (chỗ gặp đứng yên trong thế giới; thân vẫn quấn theo người ở frame đang vẽ)
function fvDragonAt(e, i, at) {
  const w = e.g && (fvWho(e.g, at) || fvWho(e.g, i)); if (!w) return null; const f = S.frames[at], st = fvStage(f), i1 = Math.min(S.frames.length - 1, i); let P = e.p || (e.to && fvMeet(e.g, e.to, i1)); if (!P) P = { X: w.X + w.fx * 2.2 * w.tall, Z: w.Z + w.fz * 2.2 * w.tall, H: w.H + w.tall * 0.85 };
  return { w, st, R: fvDragonPath(w, fvShift(e, P, st, w.tall), e.dir || 1, e.seed, fvCam(st)) };
}
// đầu rồng ở giây τ: quãng đã bay + lúc đẩy nhau thì ghì tới lui
function fvDragonHead(e, tau, len) { const u = fvU(tau / e.d), q = len * (0.35 * u + 0.65 * Math.pow(u, 2.1)); return tau <= e.d ? q : len - Math.abs(Math.sin((tau - e.d) * 34 + e.seed)) * len * 0.008; }
FV_DRAW.dragon = (cx, { e, i, tau }) => {
  const q = fvDragonAt(e, i, cx.at); if (!q) return; const { w, R } = q, T = w.tall, sz = e.sz, P = fvPal(e.col), hd = fvDragonHead(e, tau, R.len), off = fvU((tau - e.d - (e.hold || 0)) / FV_KINDS.dragon.tail), al = e.a > 0 ? Math.min(1, e.a) * (1 - off * off) : 0, body = FV_LEN * T, SEG = SX.lite ? 44 : 78, step = body / SEG, r0 = 0.066 * T * sz;
  const spot = k => { const s = hd - k * step, v = fvAlong(R, s), sw = Math.sin(k * 0.42 - tau * 11) * 0.02 * T * Math.min(1, k / 8); return { ...v, H: v.H + sw, s }; }, pts = [];
  for (let k = 0; k <= SEG; k++) { const v = spot(k); if (v.s < 0) break; const c = cx.see(v.X, v.Z, v.H), u = k / SEG, prof = (0.62 + 0.38 * Math.min(1, k / 9)) * Math.pow(1 - u, 0.55) * Math.min(1, 0.25 + v.s / (0.5 * T)); pts.push({ x: c.x, y: c.y, r: Math.max(0.6, r0 * prof * c.s), dep: c.dep, near: c.near, k, u }); }
  // chỗ rồng chui ra sau lưng: xoáy khí
  const o = R.pt[0], c0 = cx.see(o.X, o.Z, o.H + T * 0.25), ga = al * Math.min(1, tau * 6) * (1 - 0.6 * fvU(tau / (e.d * 1.4))); cx.put(c0.dep + 2, ctx => { fvGlow(ctx, c0.x, c0.y, T * 0.75 * c0.s * sz, P.mid, 0.55 * ga); });
  const tw = (tau * 12) % (Math.PI * 2);
  for (let k = pts.length - 2; k >= 0; k--) { const a = pts[k + 1], b = pts[k], n = pts[Math.max(0, k - 1)], m = pts[Math.min(pts.length - 1, k + 2)]; if (a.near || b.near) continue; const kk = b.k, leg = kk === Math.round(SEG * 0.2) || kk === Math.round(SEG * 0.56); cx.put((a.dep + b.dep) / 2, ctx => { ctx.globalAlpha = al; fvBody(ctx, a, b, m, n, kk, P, leg, tw, a.k === pts[pts.length - 1].k && pts.length > SEG); }); }
  // đầu: hướng theo thân, há miệng khi lao tới
  if (pts.length > 3 && !pts[0].near) { const h = pts[0], g = pts[3], ang = Math.atan2(h.y - g.y, h.x - g.x), L = 0.38 * T * sz * (stgD() / h.dep), jaw = 0.18 + 0.5 * fvEase(fvU((tau / e.d - 0.45) / 0.4)) + 0.04 * Math.sin(tau * 19); cx.put(h.dep - T * 0.03, ctx => { ctx.globalAlpha = al; fvGlow(ctx, h.x, h.y, L * 0.95, P.mid, 0.4); ctx.translate(h.x, h.y); ctx.rotate(ang); if (Math.cos(ang) < 0) ctx.scale(1, -1); ctx.scale(L, L); fvHead(ctx, P, jaw, tau, e.seed); }); }
  // tia vàng rơi khỏi thân; lúc tan thì cả thân vỡ thành bụi sáng
  const N = cx.n(36); for (let k = 0; k < N; k++) { const a = sxRnd(e.seed, 40 + k * 3), b = sxRnd(e.seed, 41 + k * 3), c = sxRnd(e.seed, 42 + k * 3), life = 0.5, ph = (tau / life + a) % 1, idx = Math.floor(b * (pts.length - 1)), v = pts[idx]; if (!v) continue; const r = Math.max(0.7, T * 0.012 * (0.5 + c)) * (1 - ph) * (1 + off), dx = (c - 0.5) * T * 0.3 * ph * (1 + 2 * off), dy = (ph * ph * 0.22 - 0.08 * ph) * T; cx.put(v.dep - 1, ctx => { ctx.globalAlpha = Math.min(1, e.a) * (1 - ph) * (off > 0 ? 1 - off : 1); ctx.fillStyle = c > 0.5 ? P.lite : P.mid; ctx.beginPath(); ctx.arc(v.x + dx, v.y + dy, r, 0, 7); ctx.fill(); }); }
};
// 1 khúc thân từ a (phía đuôi) tới b (phía đầu); m, n = khúc kế để biết hướng cong
function fvBody(ctx, a, b, m, n, k, P, leg, tw, last) {
  const dx = n.x - m.x, dy = n.y - m.y, l = Math.hypot(dx, dy) || 1, tx = dx / l, ty = dy / l, r = (a.r + b.r) / 2, sg = clamp(tx * 3, -1, 1), nx = -ty, ny = tx;   // (nx, ny) · sg = phía bụng (chúc xuống)
  const line = (w, c, ox, cap, ex = 0) => { ctx.lineCap = cap; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(a.x + nx * ox - tx * ex, a.y + ny * ox - ty * ex); ctx.lineTo(b.x + nx * ox + tx * ex, b.y + ny * ox + ty * ex); ctx.stroke(); }, back = -sg, X = (a.x + b.x) / 2, Y = (a.y + b.y) / 2;
  // bờm lưng: vây nhọn ngả về sau
  if (k > 4 && k % 2 === 0) { const h = r * (1.05 + 0.35 * Math.sin(k)), q = back || 1; ctx.beginPath(); ctx.moveTo(X + nx * q * r * 0.7 + tx * r * 0.75, Y + ny * q * r * 0.7 + ty * r * 0.75); ctx.quadraticCurveTo(X + nx * q * (r + h * 0.7), Y + ny * q * (r + h * 0.7), X + nx * q * (r + h) - tx * r * 1.15, Y + ny * q * (r + h) - ty * r * 1.15); ctx.quadraticCurveTo(X + nx * q * r, Y + ny * q * r, X + nx * q * r * 0.7 - tx * r * 0.9, Y + ny * q * r * 0.7 - ty * r * 0.9); ctx.fillStyle = '#ff7b24'; ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(0.7, r * 0.12); ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke(); }
  if (leg) fvLeg(ctx, X, Y, r, tx, ty, nx * (sg || 1), ny * (sg || 1), P, tw + k);
  if (last) { for (const [w, c] of [[1, P.ink], [0.72, '#ff8a2b'], [0.36, P.lite]]) for (const q of [-0.55, 0, 0.55]) { ctx.beginPath(); ctx.fillStyle = c; const L = Math.max(b.r, 3) * 7 * w, ang = Math.atan2(-ty, -tx) + q * w + 0.12 * Math.sin(tw + q); ctx.moveTo(a.x + nx * r, a.y + ny * r); ctx.quadraticCurveTo(a.x + Math.cos(ang + 0.35) * L * 0.6, a.y + Math.sin(ang + 0.35) * L * 0.6, a.x + Math.cos(ang) * L, a.y + Math.sin(ang) * L); ctx.quadraticCurveTo(a.x + Math.cos(ang - 0.35) * L * 0.5, a.y + Math.sin(ang - 0.35) * L * 0.5, a.x - nx * r, a.y - ny * r); ctx.fill(); } }
  line(2 * r + Math.max(1.6, r * 0.34), P.ink, 0, 'butt'); line(2 * r, P.deep, 0, 'round'); line(1.66 * r, P.mid, -sg * r * 0.12, 'round'); line(0.62 * r, P.pale, sg * r * 0.6, 'butt', r * 0.8); line(0.22 * r, P.lite, -sg * r * 0.52, 'butt', r * 0.8);
  // đốt bụng + vảy
  ctx.lineCap = 'round'; ctx.lineWidth = Math.max(0.6, r * 0.1); ctx.strokeStyle = P.deep; ctx.beginPath(); ctx.moveTo(X + nx * sg * r * 0.3, Y + ny * sg * r * 0.3); ctx.lineTo(X + nx * sg * r * 0.95 - tx * r * 0.15, Y + ny * sg * r * 0.95 - ty * r * 0.15); ctx.stroke();
  if (r > 3) { ctx.strokeStyle = fvA(P.ink, 0.6); for (const q of k % 2 ? [-0.1, -0.68] : [-0.4]) { const cx = X + nx * sg * r * q, cy = Y + ny * sg * r * q, g = Math.atan2(ty, tx) + Math.PI; ctx.beginPath(); ctx.arc(cx, cy, r * 0.3, g - 1.25, g + 1.25); ctx.stroke(); } }
}
// chân 4 móng, co duỗi theo nhịp bơi
function fvLeg(ctx, x, y, r, tx, ty, nx, ny, P, ph) {
  const sw = 0.35 * Math.sin(ph), K = { x: x + nx * r * 1.5 + tx * r * (0.4 + sw), y: y + ny * r * 1.5 + ty * r * (0.4 + sw) }, F = { x: K.x + nx * r * 0.9 + tx * r * (1.5 - sw), y: K.y + ny * r * 0.9 + ty * r * (1.5 - sw) }; ctx.lineJoin = ctx.lineCap = 'round';
  for (const [w, c] of [[1, P.ink], [0.72, P.mid]]) { ctx.strokeStyle = c; ctx.lineWidth = r * w; ctx.beginPath(); ctx.moveTo(x + nx * r * 0.3, y + ny * r * 0.3); ctx.lineTo(K.x, K.y); ctx.lineTo(F.x, F.y); ctx.stroke(); }
  for (const q of [-0.8, -0.25, 0.3, 0.85]) { const a = Math.atan2(ty + ny * 0.4, tx + nx * 0.4) + q, L = r * 1.35; ctx.beginPath(); ctx.moveTo(F.x + Math.cos(a + 1.4) * r * 0.22, F.y + Math.sin(a + 1.4) * r * 0.22); ctx.quadraticCurveTo(F.x + Math.cos(a + 0.2) * L * 0.75, F.y + Math.sin(a + 0.2) * L * 0.75, F.x + Math.cos(a - 0.25) * L, F.y + Math.sin(a - 0.25) * L); ctx.quadraticCurveTo(F.x + Math.cos(a - 0.2) * L * 0.4, F.y + Math.sin(a - 0.2) * L * 0.4, F.x + Math.cos(a - 1.4) * r * 0.22, F.y + Math.sin(a - 1.4) * r * 0.22); ctx.fillStyle = P.pale; ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(0.6, r * 0.12); ctx.fill(); ctx.stroke(); }
}
// đầu rồng nhìn sang +x, cổ ở (0, 0), dài 1: bờm lửa, 2 sừng nhánh, mắt, mũi, hàm răng, râu dài. jaw = độ há (rad)
function fvHead(ctx, P, jaw, t, seed) {
  const pen = (w = 0.022) => { ctx.lineWidth = w; ctx.strokeStyle = P.ink; ctx.stroke(); }, blob = (d, c, w) => { ctx.beginPath(); ctx.moveTo(d[0], d[1]); for (let k = 2; k < d.length; k += 4) ctx.quadraticCurveTo(d[k], d[k + 1], d[k + 2], d[k + 3]); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); if (w !== 0) pen(w); }; ctx.lineJoin = ctx.lineCap = 'round'; ctx.save(); ctx.translate(-0.12, 0);
  // bờm lửa phía sau, phất theo gió
  for (const [L, c] of [[1, '#e2481c'], [0.72, '#ff8a2b'], [0.42, '#ffd45e']]) for (let k = 0; k < 8; k++) { const a = Math.PI - 1.25 + k * 0.36, l = (0.62 + 0.13 * Math.sin(k * 2.3)) * L, sw = 0.1 * Math.sin(t * 13 + k + seed), bx = 0.2 + Math.cos(a) * 0.16, by = Math.sin(a) * 0.17, ex = bx + Math.cos(a) * l - 0.1, ey = by + Math.sin(a) * l * 0.62 + sw; blob([bx + Math.sin(a) * 0.09, by - Math.cos(a) * 0.09, (bx + ex) / 2 + Math.sin(a) * 0.12, (by + ey) / 2 - Math.cos(a) * 0.12, ex, ey, (bx + ex) / 2 - Math.sin(a) * 0.05, (by + ey) / 2 + Math.cos(a) * 0.05, bx - Math.sin(a) * 0.09, by + Math.cos(a) * 0.09], c, L === 1 ? 0.018 : 0); }
  // sừng xa rồi sừng gần
  for (const [ox, c] of [[0.06, P.deep], [0, P.pale]]) { const horn = () => { ctx.beginPath(); ctx.moveTo(0.3 + ox, -0.17); ctx.quadraticCurveTo(0.2 + ox, -0.4, -0.12 + ox, -0.52); ctx.moveTo(0.16 + ox, -0.37); ctx.quadraticCurveTo(0.2 + ox, -0.5, 0.13 + ox, -0.6); ctx.moveTo(0.05 + ox, -0.45); ctx.lineTo(-0.02 + ox, -0.6); }; horn(); ctx.lineWidth = 0.095; ctx.strokeStyle = P.ink; ctx.stroke(); horn(); ctx.lineWidth = 0.055; ctx.strokeStyle = c; ctx.stroke(); }
  // hàm dưới (há), lưỡi, trong miệng
  ctx.save(); ctx.translate(0.3, 0.1); ctx.rotate(jaw); blob([-0.12, -0.02, 0.1, -0.03, 0.3, -0.05, 0.52, -0.08, 0.66, -0.1, 0.72, 0.0, 0.58, 0.07, 0.3, 0.17, 0.0, 0.16, -0.16, 0.14, -0.12, -0.02], P.mid); blob([0.05, 0.12, 0.3, 0.16, 0.56, 0.06, 0.3, 0.09, 0.05, 0.06], P.pale, 0);
  for (let k = 0; k < 5; k++) { const x = 0.2 + k * 0.1, h = k === 4 ? 0.13 : 0.07; blob([x - 0.03, -0.045, x, -0.05 - h * 0.6, x + 0.012, -0.05 - h, x + 0.03, -0.06, x + 0.035, -0.05], '#fffdf2', 0.012); }
  for (let k = 0; k < 4; k++) { const x = 0.08 + k * 0.1; blob([x - 0.05, 0.13, x - 0.12, 0.25, x - 0.17 + 0.03 * Math.sin(t * 9 + k), 0.36, x - 0.02, 0.26, x + 0.05, 0.13], '#ff8a2b', 0.014); } ctx.restore();
  ctx.save(); ctx.translate(0.3, 0.1); ctx.rotate(jaw * 0.55); blob([-0.05, -0.02, 0.2, -0.13, 0.42, -0.04, 0.52, 0.0, 0.56, -0.06, 0.45, 0.06, 0.3, 0.05, 0.1, 0.08, -0.05, 0.05], '#e8403a', 0.014); ctx.restore();
  // sọ + mõm trên
  blob([0.02, 0.12, -0.02, -0.12, 0.16, -0.2, 0.32, -0.26, 0.46, -0.16, 0.6, -0.1, 0.76, -0.15, 0.94, -0.2, 0.99, -0.06, 1.0, 0.03, 0.92, 0.03, 0.66, 0.02, 0.45, 0.1, 0.28, 0.2, 0.02, 0.12], P.mid); blob([0.3, -0.19, 0.42, -0.17, 0.52, -0.12, 0.7, -0.08, 0.88, -0.13, 0.7, -0.13, 0.55, -0.09, 0.42, -0.1, 0.3, -0.14], P.lite, 0);
  for (let k = 0; k < 6; k++) { const x = 0.5 + k * 0.085, h = k === 5 ? 0.15 : k === 0 ? 0.1 : 0.075; blob([x - 0.03, 0.05 - k * 0.006, x, 0.06 + h * 0.5, x + 0.01, 0.05 + h, x + 0.03, 0.05, x + 0.035, 0.045 - k * 0.006], '#fffdf2', 0.012); }
  blob([0.86, -0.1, 0.9, -0.17, 0.95, -0.12, 0.94, -0.06, 0.86, -0.1], P.deep, 0.014); ctx.beginPath(); ctx.arc(0.925, -0.075, 0.018, 0, 7); ctx.fillStyle = P.ink; ctx.fill();
  // tai, gò mày, mắt sáng
  blob([0.16, -0.06, 0.02, -0.2, -0.14, -0.2, -0.02, -0.02, 0.14, 0.04], P.deep); blob([0.34, -0.03, 0.42, -0.14, 0.57, -0.07, 0.5, 0.02, 0.34, -0.03], '#fffef0', 0.016); ctx.beginPath(); ctx.ellipse(0.475, -0.055, 0.028, 0.036, 0, 0, 7); ctx.fillStyle = '#c51f0e'; ctx.fill(); ctx.beginPath(); ctx.arc(0.482, -0.055, 0.014, 0, 7); ctx.fillStyle = '#200'; ctx.fill(); blob([0.3, -0.09, 0.44, -0.24, 0.62, -0.12, 0.45, -0.13, 0.3, -0.09], '#ff8a2b', 0.016);
  // râu dài lượn ra sau
  for (const [y, q, w] of [[-0.03, -1, 0.03], [0.02, 1, 0.036]]) { ctx.beginPath(); ctx.moveTo(0.9, y); for (let k = 1; k <= 16; k++) { const u = k / 16; ctx.lineTo(0.9 + 0.12 * Math.sin(u * 3) - u * u * 0.95, y + q * (0.1 + 0.42 * u) * Math.sin(Math.min(1.7, u * 2.4)) + 0.07 * u * Math.sin(u * 7 - t * 14 + q)); } ctx.lineWidth = w; ctx.strokeStyle = P.ink; ctx.stroke(); ctx.lineWidth = w * 0.45; ctx.strokeStyle = P.pale; ctx.stroke(); }
  ctx.restore();
}

/* --- khí quanh cổ tay: dải sáng đi đúng cung tay vừa vẽ qua, vòng xoáy quanh cổ tay, hạt hút vào --- */
FV_DRAW.aura = (cx, { e, i, tau }) => {
  const w = e.g && fvWho(e.g, cx.at); if (!w) return; const P = fvPal(e.col), T = w.tall, end = fvU((tau - e.d) / FV_KINDS.aura.tail), k0 = e.a * fvEase(fvU(tau / Math.max(0.15, e.d * 0.6))) * (1 - end);
  for (const j of e.j ? [e.j] : ['wristL', 'wristR']) {
    const now = fvJoint(e.g, j, cx.at, cx.M), hand = fvJoint(e.g, j.replace('wrist', 'hand'), cx.at, cx.M) || now; if (!now) continue; const s = now.s * T * e.sz, side = j.endsWith('L') ? 0 : 1, tail = [now];
    for (let a = cx.at; a >= i && cx.t - cx.T[a] < 0.42; a--) { const q = fvJoint(e.g, j, a); if (q && cx.t - cx.T[a] > 1e-4) { const v = cx.see(q.X, q.Z, q.H); tail.push({ x: v.x, y: v.y }); } }
    // dải đi theo cung tay (vẽ sau lưng người: tay che bớt gốc dải)
    if (tail.length > 2) for (const [wd, c, a] of [[0.15, P.deep, 0.35], [0.1, P.mid, 0.85], [0.04, P.core, 0.95]]) cx.put(now.dep + 1.5 - wd, ctx => { ctx.lineCap = 'round'; for (let k = 1; k < tail.length; k++) { const u = 1 - k / tail.length; ctx.globalAlpha = k0 * a * u; ctx.lineWidth = Math.max(0.6, s * wd * (0.25 + 0.75 * u)); ctx.strokeStyle = c; ctx.beginPath(); const p0 = tail[k - 1], p1 = tail[k], pm = tail[Math.min(tail.length - 1, k + 1)]; ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo(p1.x, p1.y, (p1.x + pm.x) / 2, (p1.y + pm.y) / 2); ctx.stroke(); } });
    // 3 vòng quấn quanh cổ tay: nửa sau nằm sau tay, nửa trước nằm trước
    const ang = Math.atan2(hand.y - now.y, hand.x - now.x) || 0; for (const back of [1, 0]) cx.put(now.dep + (back ? 1 : -1.5), ctx => { ctx.translate(now.x, now.y); ctx.rotate(ang); for (let k = 0; k < 3; k++) { const u = ((cx.t * 1.6 + k / 3 + sxRnd(e.seed, k)) % 1), x = (u - 0.7) * s * 0.26, ry = s * (0.082 - 0.03 * u), rx = ry * 0.38, a = k0 * Math.sin(Math.PI * u); ctx.lineCap = 'round'; for (const [wd, c] of [[0.024, P.deep], [0.015, P.mid], [0.006, P.core]]) { ctx.globalAlpha = a; ctx.lineWidth = Math.max(0.7, s * wd); ctx.strokeStyle = c; ctx.beginPath(); ctx.ellipse(x, 0, rx, ry, 0, back ? Math.PI / 2 : -Math.PI / 2, back ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke(); } } });
    cx.put(now.dep + 1.8, ctx => fvGlow(ctx, hand.x, hand.y, s * (0.22 + 0.2 * fvU(tau / e.d)), P.mid, 0.6 * k0)); cx.put(now.dep - 2, ctx => { ctx.globalAlpha = 0.8; fvGlow(ctx, hand.x, hand.y, s * 0.1 * (0.7 + fvU(tau / e.d)), P.core, 0.85 * k0); });
    const N = cx.n(14); for (let k = 0; k < N; k++) { const a = sxRnd(e.seed + side * 97, 10 + k * 2), b = sxRnd(e.seed + side * 97, 11 + k * 2), ph = (cx.t * (1.1 + b) + a) % 1, r = s * 0.55 * (1 - ph) * (0.5 + b), th = a * 7 + ph * 3.4, x = hand.x + Math.cos(th) * r, y = hand.y + Math.sin(th) * r * 0.8; cx.put(now.dep + (Math.sin(th) < 0 ? 1.2 : -1.2), ctx => { ctx.globalAlpha = k0 * Math.sin(Math.PI * ph); ctx.fillStyle = b > 0.5 ? P.mid : P.lite; ctx.beginPath(); ctx.arc(x, y, Math.max(0.8, s * 0.011 * (1 + b)), 0, 7); ctx.fill(); }); }
  }
};

/* --- tia chỉ lực: chỉ mảnh, nối đúng đầu ngón tay với chỗ trúng --- */
FV_DRAW.beam = (cx, { e, tau }) => {
  const a = e.g && fvJoint(e.g, e.j || 'handR', cx.at, cx.M), w = e.g && fvWho(e.g, cx.at); if (!a || !w) return; const c = e.p || (e.to && (fvJoint(e.to, 'chest', cx.at, cx.M) || fvChest(e.to, cx.at))); if (!c) return;
  const B = fvShift(e, c, cx.st, w.tall), P = fvPal(e.col), T = w.tall * e.sz, u1 = fvU(tau / e.d), u0 = fvU((tau - e.d * 0.75) / (e.d * 0.5 + 0.12)), at = u => { const v = cx.see(lerp(a.X, B.X, u), lerp(a.Z, B.Z, u), lerp(a.H, B.H, u)); return u < 1e-6 ? { ...v, x: a.x, y: a.y } : v; }, al = Math.min(1, e.a);
  const N = 10; for (let k = 0; k < N; k++) { const p = u0 + (u1 - u0) * k / N, q = u0 + (u1 - u0) * (k + 1) / N; if (q - p < 1e-4) continue; const A = at(p), C = at(q), s = (A.s + C.s) / 2 * T; if (A.near || C.near) continue; cx.put((A.dep + C.dep) / 2 - 3, ctx => { ctx.lineCap = 'butt'; for (const [wd, col, o] of [[0.05, P.mid, 0.3], [0.024, P.deep, 0.9], [0.015, P.mid, 1], [0.007, P.core, 1]]) { ctx.globalAlpha = al * o; ctx.lineWidth = Math.max(0.8, wd * s); ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(C.x, C.y); ctx.stroke(); } }); }
  if (tau < 0.22) cx.put(a.dep - 4, ctx => { const u = tau / 0.22; fvGlow(ctx, a.x, a.y, T * 0.1 * a.s, P.core, al * (1 - u)); ctx.globalAlpha = al * (1 - u); ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1, T * 0.012 * a.s); ctx.beginPath(); ctx.ellipse(a.x, a.y, T * a.s * 0.03 * (1 + 3 * u), T * a.s * 0.075 * (1 + 3 * u), 0, 0, 7); ctx.stroke(); });
  if (tau >= e.d) { const v = at(1); fvStar(cx, v, T * v.s * 0.16, (tau - e.d) / FV_KINDS.beam.tail, P, e.seed, al, 7); }
};
// ngôi sao va chạm: chớp + vạch toé
function fvStar(cx, v, R, u, P, seed, al, n) {
  if (u < 0 || u >= 1 || v.near) return; cx.put(v.dep - 5, ctx => { const g = 1 - (1 - u) * (1 - u), a = al * (1 - u); if (!SX.nf) fvGlow(ctx, v.x, v.y, R * 1.2, P.core, a); ctx.globalAlpha = a; ctx.lineCap = 'round';
    for (let k = 0; k < n; k++) { const th = k / n * 2 * Math.PI + sxRnd(seed, k), l = R * (0.7 + 0.9 * sxRnd(seed, 20 + k)); for (const [w, c] of [[0.09, P.deep], [0.045, P.core]]) { ctx.lineWidth = Math.max(0.8, R * w * (1 - u) * 1.6); ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(v.x + Math.cos(th) * l * (0.25 + 0.6 * g), v.y + Math.sin(th) * l * (0.25 + 0.6 * g)); ctx.lineTo(v.x + Math.cos(th) * l * (0.45 + g), v.y + Math.sin(th) * l * (0.45 + g)); ctx.stroke(); } }
    ctx.lineWidth = Math.max(0.8, R * 0.09 * (1 - u)); ctx.strokeStyle = P.mid; ctx.beginPath(); ctx.arc(v.x, v.y, R * (0.3 + 1.1 * g), 0, 7); ctx.stroke(); });
}
FV_DRAW.spark = (cx, { e, i, tau }) => { const w = e.g && fvWho(e.g, i), q = e.p || (w && fvJoint(e.g, e.j || 'handR', i)); if (!q || !w) return; const Q = fvShift(e, q, cx.st, w.tall), v = cx.see(Q.X, Q.Z, Q.H); fvStar(cx, v, w.tall * e.sz * v.s * 0.17, tau / e.d, fvPal(e.col), e.seed, Math.min(1, e.a), 9); };

/* --- bụi dưới chân: chạm đất (toả 2 bên) hoặc chân trượt (sinh liên tục ở chỗ bàn chân lúc đó) --- */
function fvPuff(cx, X, Z, h, r, al, c) { const v = cx.see(X, Z, h); if (v.near || al <= 0) return; cx.put(v.dep, ctx => { const R = r * v.s * 1.25, g = ctx.createRadialGradient(v.x, v.y - R * 0.2, R * 0.15, v.x, v.y, R); g.addColorStop(0, fvA(c, al)); g.addColorStop(0.6, fvA(c, al * 0.75)); g.addColorStop(1, fvA(c, 0)); ctx.fillStyle = g; ctx.fillRect(v.x - R, v.y - R, 2 * R, 2 * R); }); }
FV_DRAW.dust = (cx, { e, i, t0, tau }) => {
  const slide = !!e.j, N = cx.n(slide ? Math.min(60, Math.ceil(e.d * 34) + 6) : 22), life = FV_KINDS.dust.tail;
  for (let k = 0; k < N; k++) {
    const a = sxRnd(e.seed, k * 4), b = sxRnd(e.seed, k * 4 + 1), c = sxRnd(e.seed, k * 4 + 2), d = sxRnd(e.seed, k * 4 + 3), born = slide ? e.d * k / N : 0, u = (tau - born) / (life * (0.65 + 0.35 * b)); if (u < 0 || u >= 1) continue;
    let j = i; if (slide) while (j < S.frames.length - 1 && cx.T[j + 1] <= t0 + born + 1e-6) j++; const w = e.g && fvWho(e.g, j); if (!w) continue; const f = slide && fvJoint(e.g, e.j, j), T = w.tall * e.sz, th = 2 * Math.PI * (k + a) / N, sp = T * (0.2 + 0.34 * c) * e.a * (slide ? 0.45 : 1) * (1 - Math.exp(-3.4 * u)), X = (f ? f.X : w.X) + Math.cos(th) * sp, Z = (f ? f.Z : w.Z) + Math.sin(th) * sp * 0.6;
    fvPuff(cx, X, Z, T * (0.015 + 0.1 * u * d), T * (0.03 + 0.07 * u) * (0.6 + b), 0.7 * Math.min(1, e.a) * (1 - u), d > 0.5 ? '#9c8262' : '#efe4d0');
  }
};

/* --- nổ: chớp, sóng tròn + sóng chạy trên mặt đất, bụi cuộn, đá văng nảy 1 lần, tàn lửa rơi tắt dần --- */
FV_DRAW.blast = (cx, { e, i, tau }) => {
  let P0 = e.p || (e.g && e.to && fvMeet(e.g, e.to, i)); const w = e.g && fvWho(e.g, i); if (!P0 && w) P0 = fvChest(e.g, i); if (!P0) return; const T = (w ? w.tall : H * 0.4) * e.sz, P = fvPal(e.col), Q = fvShift(e, P0, cx.st, T), al = Math.min(1, e.a), pw = 0.6 + 0.4 * e.a, v = cx.see(Q.X, Q.Z, Q.H), s = v.s * T, q = tau / e.d; if (v.near) return;
  // chớp ngắn (tắt được bằng 🚫 Tắt chớp của 🍃) + quầng lửa
  if (tau < 0.5) cx.put(v.dep - T * 0.3, ctx => { const u = tau / 0.5, a = al * (1 - u) * (1 - u); fvGlow(ctx, v.x, v.y, s * (0.5 + 1.3 * Math.sqrt(u)) * pw, P.mid, a); if (!SX.nf) { fvGlow(ctx, v.x, v.y, s * 0.95 * pw, P.core, tau < 0.2 ? al * (1 - tau / 0.2) : 0); ctx.globalAlpha = a; ctx.fillStyle = P.core; for (let k = 0; k < 14; k++) { const th = sxRnd(e.seed, k) * 0.5 + k * Math.PI / 7, l = s * (0.8 + 1.5 * sxRnd(e.seed, 30 + k)) * (0.4 + u) * pw, h = 0.035 * (1 - u); ctx.beginPath(); ctx.moveTo(v.x + Math.cos(th - h) * s * 0.12, v.y + Math.sin(th - h) * s * 0.12); ctx.lineTo(v.x + Math.cos(th) * l, v.y + Math.sin(th) * l); ctx.lineTo(v.x + Math.cos(th + h) * s * 0.12, v.y + Math.sin(th + h) * s * 0.12); ctx.fill(); } } });
  // sóng tròn quanh chỗ nổ
  for (const [dl, k] of [[0, 1], [0.09, 0.72]]) { const u = (tau - dl) / 0.6; if (u > 0 && u < 1) cx.put(v.dep - T * 0.25, ctx => { const R = s * 1.9 * k * pw * (1 - Math.exp(-4 * u)); ctx.globalAlpha = al * (1 - u); for (const [wd, c] of [[0.075, P.deep], [0.045, P.mid], [0.016, P.core]]) { ctx.strokeStyle = c; for (let m = 0; m < 40; m++) { const th = m * Math.PI / 20, z = 0.25 + 0.95 * Math.abs(Math.sin(th * 1.5 + e.seed)) * (0.6 + 0.4 * sxRnd(e.seed, 900 + (m >> 2))); ctx.lineWidth = Math.max(0.8, s * wd * (1 - u) * z); ctx.beginPath(); ctx.arc(v.x, v.y, R, th, th + Math.PI / 19); ctx.stroke(); } } }); }
  // sóng trên mặt đất: từng cung có độ xa riêng nên vòng ra sau lưng và trước chân từng người
  const g = tau / 0.85; if (g < 1) { const R = T * 2.7 * pw * (1 - Math.exp(-3.2 * g)), n = 56; for (let k = 0; k < n; k++) { const at = m => cx.see(Q.X + Math.cos(m * 2 * Math.PI / n) * R, Q.Z + Math.sin(m * 2 * Math.PI / n) * R, 0), A = at(k), B = at(k + 1.15); if (A.near || B.near) continue; cx.put((A.dep + B.dep) / 2, ctx => { ctx.globalAlpha = al * (1 - g) * 0.9; for (const [wd, c] of [[0.085, P.deep], [0.05, P.lite]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(0.8, T * A.s * wd * (1 - g) * 0.7); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); } }); } }
  // bụi cuộn sát đất
  for (let k = 0, N = cx.n(46); k < N; k++) { const a = sxRnd(e.seed, 100 + k * 4), b = sxRnd(e.seed, 101 + k * 4), c = sxRnd(e.seed, 102 + k * 4), d = sxRnd(e.seed, 103 + k * 4), u = (tau - 0.05 * b) / (1.05 + 0.9 * c); if (u <= 0 || u >= 1) continue; const th = (k + a) / N * 2 * Math.PI, R = T * (0.5 + 1.5 * c) * pw * (1 - Math.exp(-3.4 * u)); fvPuff(cx, Q.X + Math.cos(th) * R, Q.Z + Math.sin(th) * R, T * (0.03 + 0.34 * u * d), T * (0.07 + 0.17 * u) * (0.6 + 0.7 * b), 0.75 * al * Math.pow(1 - u, 1.6), d > 0.5 ? '#a98f74' : '#cdb99c'); }
  // đá: bay theo trọng lực, nảy 1 lần rồi nằm lại, mờ dần cuối đoạn
  const G = 3.6 * T; for (let k = 0, N = cx.n(22); k < N; k++) { const a = sxRnd(e.seed, 400 + k * 4), b = sxRnd(e.seed, 401 + k * 4), c = sxRnd(e.seed, 402 + k * 4), d = sxRnd(e.seed, 403 + k * 4), th = a * 2 * Math.PI, vh = T * (0.45 + 1.25 * b) * pw, vv = T * (0.9 + 1.25 * c) * pw, t1 = 2 * vv / G, t2 = t1 + 0.64 * vv / G, r = T * (0.012 + 0.026 * d * d); let h = 0, x = 0; if (tau < t1) { h = vv * tau - G * tau * tau / 2; x = vh * tau; } else if (tau < t2) { const z = tau - t1; h = 0.32 * vv * z - G * z * z / 2; x = vh * t1 + vh * 0.35 * z; } else x = vh * t1 + vh * 0.35 * (t2 - t1); const rot = Math.min(tau, t2) * (5 + 9 * d), V = cx.see(Q.X + Math.cos(th) * x, Q.Z + Math.sin(th) * x, Math.max(0, h) + r * 0.7); if (V.near) continue; cx.put(V.dep, ctx => { ctx.globalAlpha = al * fvU((1 - q) / 0.25); ctx.translate(V.x, V.y); ctx.rotate(rot); const R = r * V.s; ctx.beginPath(); for (let m = 0; m < 6; m++) { const l = R * (0.72 + 0.45 * sxRnd(e.seed + k, m)); ctx[m ? 'lineTo' : 'moveTo'](Math.cos(m * Math.PI / 3) * l, Math.sin(m * Math.PI / 3) * l); } ctx.closePath(); ctx.fillStyle = d > 0.5 ? '#7c6a5b' : '#5d4e44'; ctx.fill(); ctx.lineWidth = Math.max(0.6, R * 0.16); ctx.strokeStyle = '#33271f'; ctx.stroke(); }); }
  // tàn lửa: bung ra, chậm lại vì gió, lượn xuống, nhấp nháy rồi tắt
  for (let k = 0, N = cx.n(84); k < N; k++) { const a = sxRnd(e.seed, 700 + k * 5), b = sxRnd(e.seed, 701 + k * 5), c = sxRnd(e.seed, 702 + k * 5), d = sxRnd(e.seed, 703 + k * 5), f = sxRnd(e.seed, 704 + k * 5), life = e.d * (0.45 + 0.55 * d), u = tau / life; if (u >= 1) continue; const th = a * 2 * Math.PI, R = T * (0.5 + 1.7 * b) * pw * (1 - Math.exp(-3 * tau)) , h = Math.max(T * 0.01, Q.H + T * (1.5 * c - 0.45) * pw * (1 - Math.exp(-3 * tau)) - T * 0.16 * tau * tau * (0.5 + d)), V = cx.see(Q.X + Math.cos(th) * R + Math.sin(tau * (2 + 3 * f) + a * 9) * T * 0.035 * tau, Q.Z + Math.sin(th) * R, h); if (V.near) continue; const r = Math.max(0.8, T * V.s * (0.006 + 0.011 * f) * (1 - 0.5 * u)); cx.put(V.dep, ctx => { ctx.globalAlpha = al * (1 - u) * (0.65 + 0.35 * Math.sin(tau * 23 + k)); ctx.fillStyle = f > 0.6 ? P.lite : f > 0.25 ? P.mid : '#ff6a1e'; ctx.beginPath(); ctx.arc(V.x, V.y, r, 0, 7); ctx.fill(); }); }
};
