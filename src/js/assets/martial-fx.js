/* ===== ⚔ Hiệu ứng chiến đấu (Võ Lâm C1): vệt chém, chưởng, va chạm, khói, khí công, kiếm chạm, bụi đất =====
   One more animated category of 🎨 Kho hình (ANIM_CATS + ASSET_CATS, so Kho → Hình and the old dialog list it too). Every item is
   a short loop drawn in code (original designs, no images). AN(n, sfx) as in anim-fx.js, plus optional `sh = {at, a: [..]}` =
   camera shake from frame `at` (f.shake per frame) and `fl` = white flash at `at`: assetStampAnim writes them as `fxe` steps inside
   the same undo entry, so a stamped hit shakes the screen and one undo removes picture, frames, shake and sound together. */
const MFX_W = 400, MFX_H = 300;
const mfxEase = p => 1 - Math.pow(1 - clamp(p, 0, 1), 3);
// tapered crescent from angle a0 to a1 on an ellipse (rx, ry), thickest in the middle
function mfxCrescent(x, cx, cy, rx, ry, a0, a1, w, rot, fill, edge) {
  if (Math.abs(a1 - a0) < 0.02) return;
  const N = 28, outer = [], inner = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = a0 + (a1 - a0) * u, th = w * Math.sin(Math.PI * Math.pow(u, 0.8)) + 1;
    outer.push([Math.cos(a) * rx, Math.sin(a) * ry]); inner.push([Math.cos(a) * (rx - th), Math.sin(a) * (ry - th * ry / rx)]);
  }
  x.save(); x.translate(cx, cy); x.rotate(rot); x.beginPath();
  outer.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); for (let i = N; i >= 0; i--) x.lineTo(inner[i][0], inner[i][1]); x.closePath();
  x.fillStyle = fill; x.fill(); if (edge) { x.lineWidth = 3; x.strokeStyle = edge; x.stroke(); } x.restore();
}
function mfxGlow(x, cx, cy, r, inner, outer) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, inner); g.addColorStop(0.45, outer); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); }
function mfxSparks(x, cx, cy, n, r0, r1, seed, col, lw = 5) { const r = aRnd(seed); x.lineCap = 'round'; x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, a0 = r0 * (0.7 + r() * 0.5), a1 = r1 * (0.6 + r() * 0.6); x.moveTo(cx + Math.cos(a) * a0, cy + Math.sin(a) * a0); x.lineTo(cx + Math.cos(a) * a1, cy + Math.sin(a) * a1); } x.stroke(); }
// 1 vệt chém: a blade arc sweeps in 3 frames, lingers, fades
function mfxSlash(x, o, rot = -0.5, col = 'rgba(210,245,255,.95)', edge = '#3ab8ff') {
  const t = o.t | 0, p = mfxEase((t + 1) / 3), fade = t <= 3 ? 1 : Math.max(0, 1 - (t - 3) * 0.33), a0 = -2.4, a1 = a0 + 2.6 * p;
  x.save(); x.globalAlpha = fade;
  mfxCrescent(x, 200, 160, 170, 110, a0 + Math.max(0, p - 0.55) * 2.6, a1, 42 * (t >= 4 ? 0.7 : 1), rot, edge, null);
  mfxCrescent(x, 200, 160, 162, 104, a0 + Math.max(0, p - 0.55) * 2.6 + 0.1, a1, 22, rot, col, null);
  if (t <= 3) { x.save(); x.translate(200, 160); x.rotate(rot); const ex = Math.cos(a1) * 166, ey = Math.sin(a1) * 108; x.restore(); const c = Math.cos(rot), s = Math.sin(rot); aStar(x, 200 + ex * c - ey * s, 160 + ex * s + ey * c, 18, '#fff', 4, 0.3); }
  x.restore();
}
function mfxSlashX(x, o) { const t = o.t | 0; mfxSlash(x, { t }, -0.55); if (t >= 1) mfxSlash(x, { t: t - 1 }, 0.55 + Math.PI, 'rgba(255,236,200,.95)', '#ff8a1f'); }
// 2 chưởng: an energy ball with a palm print flies to the right, then bursts
function mfxPalm(x, o) {
  const t = o.t | 0;
  if (t <= 3) {
    const p = mfxEase(t / 3), cx = 70 + p * 230, cy = 150, r = 36 + p * 34;
    x.save(); x.globalAlpha = 0.55; aInk(x, 0); x.strokeStyle = '#7fd6ff'; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath();
    for (const dy of [-28, 0, 28]) { x.moveTo(Math.max(0, cx - r - 120 * p - 40), cy + dy * p); x.lineTo(cx - r, cy + dy * 0.5 * p); } x.stroke(); x.restore();
    mfxGlow(x, cx, cy, r * 2.1, 'rgba(255,255,255,1)', 'rgba(90,190,255,.75)');
    x.save(); x.translate(cx, cy); x.scale(r / 60, r / 60); x.fillStyle = 'rgba(255,255,255,.9)'; x.strokeStyle = '#2a8fe0'; x.lineWidth = 5;
    x.beginPath(); x.ellipse(0, 10, 30, 32, 0, 0, Math.PI * 2); for (let i = 0; i < 4; i++) { const fx = -24 + i * 16; x.moveTo(fx + 7, -10); x.roundRect(fx, -52 + Math.abs(i - 1.5) * 6, 14, 44, 7); } x.moveTo(36, 10); x.ellipse(32, 14, 9, 22, -0.7, 0, Math.PI * 2);
    x.fill(); x.stroke(); x.restore();
  } else {
    const p = (t - 3) / 3, cx = 300, cy = 150;
    x.save(); x.globalAlpha = 1 - p * 0.7; mfxGlow(x, cx, cy, 90 + p * 70, 'rgba(255,255,255,1)', 'rgba(90,190,255,.8)');
    aBurst(x, cx, cy, 100 + p * 50, 50 + p * 30, 12, 'rgba(200,240,255,.9)', p, 4); mfxSparks(x, cx, cy, 14, 60 + p * 40, 130 + p * 60, 7 + t, '#bfeaff', 5); x.restore();
  }
}
// 3 va chạm mạnh: white flash, double ring, spikes
function mfxImpact(x, o) {
  const t = o.t | 0, p = (t + 1) / 6, cx = 200, cy = 150;
  x.save(); x.globalAlpha = t >= 4 ? 1 - (t - 3) * 0.3 : 1;
  if (t <= 1) mfxGlow(x, cx, cy, 160, 'rgba(255,255,255,1)', 'rgba(255,230,120,.7)');
  aBurst(x, cx, cy, 70 + p * 110, 30 + p * 50, 9, t < 2 ? '#fff' : '#ffd21f', t * 0.2, 6);
  for (const [k, w] of [[1, 12], [0.7, 6]]) { x.beginPath(); x.ellipse(cx, cy, (40 + p * 150) * k, (26 + p * 100) * k, 0, 0, Math.PI * 2); x.lineWidth = w * (1 - p * 0.6); x.strokeStyle = '#fff'; x.stroke(); }
  mfxSparks(x, cx, cy, 10, 50 + p * 80, 110 + p * 110, 3, AINK, 6);
  x.restore();
}
// 4 khói bốc: puffs rise and spread, then thin out
function mfxSmoke(x, o) {
  const t = o.t | 0, p = (t + 1) / 8, r = aRnd(21), L = [];
  for (let i = 0; i < 9; i++) { const a = r() * Math.PI * 2, d = 30 + r() * 60; L.push([200 + Math.cos(a) * d * (0.6 + p * 1.3), 220 - p * 120 - r() * 50 * p + Math.sin(a) * d * 0.4, (26 + r() * 22) * (0.6 + p * 1.1)]); }
  x.save(); x.globalAlpha = t >= 5 ? Math.max(0.15, 1 - (t - 4) * 0.28) : 0.95; aPuffs(x, L, '#d9d4cc', 5);
  x.fillStyle = 'rgba(255,255,255,.55)'; for (const [cx, cy, rr] of L.slice(0, 5)) { x.beginPath(); x.arc(cx - rr * 0.3, cy - rr * 0.3, rr * 0.35, 0, Math.PI * 2); x.fill(); }
  x.restore();
}
// 5 khí công: flickering flame aura around an empty middle (put it behind / around a character)
function mfxAura(x, o, col = ['rgba(255,214,60,.9)', 'rgba(255,120,30,.75)']) {
  const t = o.t | 0, cx = 200, cy = 170, N = 22;
  for (const [k, c] of [[1, col[1]], [0.84, col[0]]]) {
    x.beginPath();
    for (let i = 0; i <= N * 2; i++) {
      const a = Math.PI * 2 * i / (N * 2) - Math.PI / 2, up = Math.max(0, -Math.sin(a)), tip = i % 2 === 0;
      const rr = (tip ? 1 + 0.35 * up + 0.12 * Math.sin(t * 2.1 + i * 1.7) : 0.82) * k;
      x.lineTo(cx + Math.cos(a) * 140 * rr, cy + Math.sin(a) * 125 * rr - (tip ? up * 30 * k : 0));
    }
    x.closePath(); x.fillStyle = c; x.fill();
  }
  x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.ellipse(cx, cy + 6, 92, 100, 0, 0, Math.PI * 2); x.fill(); x.restore();
  mfxSparks(x, cx, cy - 40, 5, 130, 160, 40 + t, 'rgba(255,250,200,.9)', 4);
}
// 6 kiếm chạm kiếm: a hot spark burst with streaks, a ring of light
function mfxClash(x, o) {
  const t = o.t | 0, p = (t + 1) / 6, cx = 200, cy = 150;
  x.save(); x.globalAlpha = t >= 4 ? 1 - (t - 3) * 0.32 : 1;
  mfxGlow(x, cx, cy, 70 + p * 40, 'rgba(255,255,255,1)', 'rgba(255,200,80,.8)');
  aStar(x, cx, cy, 46 - p * 20, '#fff', 4, 0.18);
  mfxSparks(x, cx, cy, 18, 30 + p * 90, 70 + p * 150, 11, '#ffd34a', 5); mfxSparks(x, cx, cy, 10, 40 + p * 100, 80 + p * 140, 29, '#fff', 3);
  x.restore();
}
// 7 bụi đất: dust puffs roll out sideways along the ground (landing, a stomp, a slide)
function mfxDust(x, o) {
  const t = o.t | 0, p = (t + 1) / 6, L = [];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const d = (40 + i * 36) * (0.4 + p); L.push([200 + s * d, 250 - i * 6 - p * 18 * (i + 1) * 0.5, (22 + i * 5) * (0.5 + p * 0.8)]); }
  x.save(); x.globalAlpha = t >= 4 ? 1 - (t - 3) * 0.3 : 1; aPuffs(x, L, '#d8c29a', 5);
  x.fillStyle = 'rgba(120,90,50,.5)'; const r = aRnd(5); for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(200 + (r() - 0.5) * 300 * p, 260 - r() * 60 * p, 4 + r() * 4, 0, Math.PI * 2); x.fill(); }
  x.restore();
}
// 8 tia sét: a jagged bolt that flickers
function mfxBolt(x, o) {
  const t = o.t | 0, off = t % 3 === 2; const r = aRnd(13 + (t >> 1) * 7), P = [[200 + (r() - 0.5) * 60, 0]];
  for (let i = 1; i <= 8; i++) P.push([200 + (r() - 0.5) * 120, i * 36]);
  // flicker frame: only a faint after-image of the bolt + its glow on the ground
  if (off) { x.globalAlpha = 0.35; }
  for (const [w, c] of (off ? [[10, 'rgba(120,190,255,.6)']] : [[22, 'rgba(120,190,255,.55)'], [11, '#bfe4ff'], [4, '#fff']])) { x.lineJoin = 'round'; x.lineCap = 'round'; x.lineWidth = w; x.strokeStyle = c; x.beginPath(); P.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke(); }
  mfxGlow(x, P[8][0], 290, 60, 'rgba(255,255,255,.9)', 'rgba(120,190,255,.5)');
  x.globalAlpha = 1;
}
const MFX_ITEMS = {
  slash: ['Vệt chém', mfxSlash, { ...AN(6, 'whoosh'), sh: { at: 2, a: [10, 5] } }],
  slashx: ['Chém chéo X', mfxSlashX, { ...AN(7, 'whoosh'), sh: { at: 2, a: [14, 8, 4] } }],
  palm: ['Chưởng', mfxPalm, { ...AN(7, 'boom'), sh: { at: 4, a: [30, 18, 9] }, fl: 1 }],
  impact: ['Va chạm mạnh', mfxImpact, { ...AN(6, 'punch'), sh: { at: 0, a: [26, 14, 6] }, fl: 1 }],
  clash: ['Kiếm chạm kiếm', mfxClash, { ...AN(6, 'crash'), sh: { at: 0, a: [12, 6] } }],
  aura: ['Khí công', mfxAura, AN(6, 'zap')],
  smoke: ['Khói bốc', mfxSmoke, AN(8, 'pop')],
  dust: ['Bụi đất', mfxDust, { ...AN(6, 'bonk'), sh: { at: 0, a: [8, 4] } }],
  bolt: ['Tia sét', mfxBolt, { ...AN(6, 'zap'), fl: 1, sh: { at: 0, a: [12] } }]
};
ANIM_CATS.martial = ASSET_CATS.martial = { name: '⚔ Võ thuật', anim: true, w: MFX_W, h: MFX_H, items: MFX_ITEMS };
// assetStampAnim: shake / flash of a stamped hit, as fxe steps (frames j = 0…total-1 from i0)
function mfxShakeEntries(A, i0, total) {
  const m = ASSET_CATS[A.cat].items[A.key][2], sh = m && m.sh, out = [];
  if (!sh && !(m && m.fl)) return out;
  const n = (m && m.n) || 1;
  for (let j = 0; j < total; j++) {
    const f = S.frames[i0 + j]; if (!f) break; const k = j % n, b4 = fxState(f);
    const a = sh && k >= sh.at ? sh.a[k - sh.at] : 0;
    if (a) f.shake = Math.max(f.shake || 0, a);
    if (m.fl && k === (sh ? sh.at : 0)) f.flash = true;
    const af = fxState(f); if (JSON.stringify(af) !== JSON.stringify(b4)) out.push({ t: targetOf(f), fxe: true, before: b4, after: af, bytes: 400 });
  }
  return out;
}
