/* ===== 🌧 Hạt: mưa, tuyết, bụi, confetti, tia sao =====
   f.pt = { k, n, sp, wind, seed }: k = kiểu (PT_KINDS), n = số hạt, sp = tốc độ (× bình thường), wind = gió -1…1,
   seed = hạt giống. Frame liền nhau cùng seed = 1 đoạn (đổi thanh kéo là đổi cả đoạn). Vị trí mỗi hạt tính THUẦN từ
   seed + số thứ tự hạt + thời gian phim (giây), không lưu trạng thái, không Math.random lúc vẽ: tua, phát, xuất video
   đều ra cùng một hình. Vẽ ngoài camera (hạt phủ cả màn hình), dưới chữ. Hạt vẽ bằng code.
   Trong H_FKEYS, lookCopy, 3 chỗ lưu, 🧹 Gỡ hiệu ứng. Chấm xanh trên ảnh frame = frame có hạt. */
const PT_KINDS = {
  rain: { name: 'Mưa', ic: '🌧', n: 160 },
  snow: { name: 'Tuyết', ic: '❄', n: 120 },
  dust: { name: 'Bụi', ic: '🌫', n: 90 },
  confetti: { name: 'Confetti', ic: '🎉', n: 110 },
  spark: { name: 'Tia sao', ic: '✨', n: 40 }
};
const PT_CONF = ['#ff4d6d', '#ffd23f', '#3ec1d3', '#7bd389', '#a06cd5', '#ff9f1c', '#ffffff'];
SETTINGS_KEYS.push('ptOpt'); S.ptOpt = { k: 'snow', n: 1, sp: 1, wind: 0 };   // n here = amount factor of the kind's default
// deterministic 0..1 from (seed, particle, channel)
function ptRnd(seed, j, c) {
  let h = (seed | 0) ^ Math.imul(j + 1, 0x9E3779B1) ^ Math.imul(c + 7, 0x85EBCA77);
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D); h = Math.imul(h ^ (h >>> 15), 0x846CA68B); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const ptMod = (v, m) => ((v % m) + m) % m;
// draw the particles of f.pt at film time t (seconds) into ctx covering W×H
function ptDraw(ctx, pt, t, w = W, h = H, uu = 0) {
  if (!pt || !PT_KINDS[pt.k]) return;
  const n = clamp(Math.round(pt.n || PT_KINDS[pt.k].n), 1, 600), sp = clamp(pt.sp || 1, 0.1, 4), wind = clamp(pt.wind || 0, -1, 1), sd = pt.seed | 0, u = uu || Math.min(w, h) / 1080;
  ctx.save();
  if (pt.k === 'rain') {
    ctx.lineCap = 'round';
    for (let j = 0; j < n; j++) {
      const z = 0.4 + ptRnd(sd, j, 0) * 0.6, v = (1500 + 900 * z) * sp * u, L = (26 + 34 * z) * u * Math.min(2, sp), vx = wind * v * 0.45;
      const span = h + L * 2, y = ptMod(ptRnd(sd, j, 1) * span + v * t, span) - L, x = ptMod(ptRnd(sd, j, 2) * (w + 200 * u) + vx * t, w + 200 * u) - 100 * u;
      const dx = vx / v * L, dy = L;
      ctx.strokeStyle = `rgba(200,220,255,${(0.25 + 0.45 * z).toFixed(3)})`; ctx.lineWidth = (1.2 + 1.8 * z) * u;
      ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x, y); ctx.stroke();
    }
  } else if (pt.k === 'snow') {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(110,135,170,0.55)'; ctx.lineWidth = Math.max(0.6, u);
    for (let j = 0; j < n; j++) {
      const z = 0.3 + ptRnd(sd, j, 0) * 0.7, v = (70 + 110 * z) * sp * u, r = (2.5 + 6 * z) * u, span = h + 4 * r;
      const y = ptMod(ptRnd(sd, j, 1) * span + v * t, span) - 2 * r, ph = ptRnd(sd, j, 3) * 6.283, sway = Math.sin(t * (0.8 + ptRnd(sd, j, 4)) + ph) * 26 * u;
      const x = ptMod(ptRnd(sd, j, 2) * (w + 80 * u) + wind * v * 1.2 * t + sway, w + 80 * u) - 40 * u;
      ctx.globalAlpha = 0.55 + 0.45 * z; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.stroke();   // thin blue-grey ring: visible on white paper too
    }
  } else if (pt.k === 'dust') {
    for (let j = 0; j < n; j++) {
      const z = ptRnd(sd, j, 0), r = (1.5 + 4.5 * z) * u, ph = ptRnd(sd, j, 3) * 6.283, s = (14 + 26 * z) * sp * u;
      const x = ptMod(ptRnd(sd, j, 2) * w + (wind * 60 + 6) * sp * u * t + Math.sin(t * 0.7 + ph) * s, w);
      const y = ptMod(ptRnd(sd, j, 1) * h - 10 * sp * u * t + Math.cos(t * 0.5 + ph * 1.3) * s, h);
      const a = 0.18 + 0.32 * (0.5 + 0.5 * Math.sin(t * (1 + z * 2) + ph));
      ctx.fillStyle = `rgba(235,215,170,${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
  } else if (pt.k === 'confetti') {
    for (let j = 0; j < n; j++) {
      const z = 0.4 + ptRnd(sd, j, 0) * 0.6, v = (160 + 160 * z) * sp * u, sz = (9 + 9 * z) * u, span = h + 4 * sz, ph = ptRnd(sd, j, 3) * 6.283;
      const y = ptMod(ptRnd(sd, j, 1) * span + v * t, span) - 2 * sz;
      const x = ptMod(ptRnd(sd, j, 2) * (w + 80 * u) + wind * v * t + Math.sin(t * 2.2 + ph) * 34 * u, w + 80 * u) - 40 * u;
      const rot = ph + t * (2 + 4 * ptRnd(sd, j, 4)) * (ptRnd(sd, j, 5) < 0.5 ? -1 : 1), flip = Math.cos(t * (3 + 3 * ptRnd(sd, j, 6)) + ph);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, Math.max(0.15, Math.abs(flip)));
      ctx.fillStyle = PT_CONF[Math.floor(ptRnd(sd, j, 7) * PT_CONF.length)]; ctx.fillRect(-sz / 2, -sz * 0.3, sz, sz * 0.6); ctx.restore();
    }
  } else if (pt.k === 'spark') {
    for (let j = 0; j < n; j++) {
      // each spark lives a short cycle at its own place, then reappears somewhere else (cycle number feeds the seed)
      const per = (1.1 + ptRnd(sd, j, 0) * 1.4) / sp, tt = t + ptRnd(sd, j, 1) * per, cyc = Math.floor(tt / per), q = (tt - cyc * per) / per;
      const x = ptRnd(sd + cyc * 131, j, 2) * w, y = ptRnd(sd + cyc * 131, j, 3) * h + wind * 0, s = Math.sin(q * Math.PI);
      if (s < 0.05) continue;
      const R = (10 + 22 * ptRnd(sd, j, 4)) * u * s, r2 = R * 0.18;
      ctx.globalAlpha = s; ctx.fillStyle = ptRnd(sd, j, 5) < 0.7 ? '#ffe680' : '#ffffff';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + q * 1.2, rr = k % 2 ? r2 : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}
// film time of frame i (+ seconds into it)
const ptTime = (i, tIn) => frameStartTimes()[i] + (tIn || 0);
function drawParticles(ctx, f, i, tIn, tsec) { if (f && f.pt) ptDraw(ctx, f.pt, tsec != null ? tsec : ptTime(i, tIn)); }
// the run of frames sharing this frame's particles (same seed)
function ptRun(i) {
  const f = S.frames[i]; if (!f || !f.pt) return [i, i]; const sd = f.pt.seed; let a = i, b = i;
  while (a > 0 && S.frames[a - 1].pt && S.frames[a - 1].pt.seed === sd) a--;
  while (b + 1 < S.frames.length && S.frames[b + 1].pt && S.frames[b + 1].pt.seed === sd) b++;
  return [a, b];
}
const ptNewSeed = () => (Date.now() ^ Math.floor(performance.now() * 1000)) & 0x7fffffff || 1;
function ptOf(k) { const o = S.ptOpt; return { k, n: Math.round(PT_KINDS[k].n * (o.n || 1)), sp: +(o.sp || 1).toFixed(2), wind: +(o.wind || 0).toFixed(2) }; }
function ptMark(idx) { for (const i of idx) { const g = S.frames[i]; g.ver++; g.playKey = ''; queueThumbFor(g); } ptBadges(); scheduleSave(); requestRender(); }
// tap a kind: the frames of "Áp cho" (or ☑ chosen) get it; same kind already there = keep its seed (the motion continues)
function ptApply(k, idx) {
  const f = curFrame(), seed = f.pt && f.pt.k === k ? f.pt.seed : ptNewSeed(), pt = { ...ptOf(k), seed };
  S.ptOpt = { ...S.ptOpt, k }; saveSettings();
  for (const i of idx) S.frames[i].pt = { ...pt };
  ptMark(idx); ptSync();
  toast(`${PT_KINDS[k].ic} ${PT_KINDS[k].name} ở ${idx.length} frame (frame ${idx[0] + 1}–${idx[idx.length - 1] + 1}) — bấm ▶ Xem thử`, 2200);
}
function ptScene() { const s = sceneList().find(x => S.cur >= x.a && S.cur <= x.b); const out = []; if (s) for (let i = s.a; i <= s.b; i++) out.push(i); return out; }
function ptOff() {
  const f = curFrame(); if (!f.pt) { toast('Frame này chưa có hạt'); return; }
  const [a, b] = ptRun(S.cur), idx = []; for (let i = a; i <= b; i++) { delete S.frames[i].pt; idx.push(i); }
  ptMark(idx); ptSync(); toast(`Đã tắt hạt ở ${idx.length} frame`, 1800);
}
// sliders: change the whole run of the current frame (live), or only remember the option when there are no particles here
function ptSlide(key, v) {
  S.ptOpt = { ...S.ptOpt, [key]: v }; saveSettings();
  const f = curFrame(); if (!f.pt) { ptSync(); return; }
  const [a, b] = ptRun(S.cur), idx = [];
  for (let i = a; i <= b; i++) { const g = S.frames[i]; g.pt = { ...g.pt, [key]: key === 'n' ? Math.round(PT_KINDS[g.pt.k].n * v) : +(+v).toFixed(2) }; idx.push(i); }
  ptMark(idx); ptSync(true);
}
function ptBadges() {
  S.frames.forEach(g => {
    if (!g.el) return; let d = g.el.querySelector('.ptb');
    if (!g.pt) { if (d) d.remove(); return; }
    if (!d) { d = document.createElement('span'); d.className = 'ptb'; g.el.append(d); }
    d.textContent = (PT_KINDS[g.pt.k] || PT_KINDS.snow).ic; d.title = 'Frame có hạt: ' + (PT_KINDS[g.pt.k] || PT_KINDS.snow).name;
  });
}
// preview tiles: each tile animates its kind while the 🌈 tab is open
let ptTileRaf = 0;
function ptTiles() {
  const box = $('#ptTiles'); if (!box) return;
  if (!box.childElementCount) {
    box.innerHTML = Object.entries(PT_KINDS).map(([k, o]) => `<button class="chip ptT" data-ptk="${k}" title="${o.name}"><canvas width="88" height="64"></canvas><span>${o.ic} ${o.name}</span></button>`).join('');
    box.querySelectorAll('[data-ptk]').forEach(b => b.addEventListener('click', () => ptApply(b.dataset.ptk, lkIdx())));
  }
  const tick = now => {
    ptTileRaf = 0; if (!box.isConnected || !box.offsetParent) return;
    box.querySelectorAll('[data-ptk]').forEach((b, j) => {
      const cv = b.querySelector('canvas'), x = cv.getContext('2d'), k = b.dataset.ptk;
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = k === 'snow' || k === 'rain' ? '#2b3d57' : k === 'dust' ? '#5a4a36' : '#26233a'; x.fillRect(0, 0, cv.width, cv.height);
      ptDraw(x, { k, n: Math.max(8, Math.round(PT_KINDS[k].n / 4)), sp: S.ptOpt.sp || 1, wind: S.ptOpt.wind || 0, seed: 77 + j }, now / 1000, cv.width, cv.height, 0.3);
    });
    ptTileRaf = requestAnimationFrame(tick);
  };
  if (!ptTileRaf) ptTileRaf = requestAnimationFrame(tick);
}
function ptSync(fromSlider) {
  const f = curFrame(); if (!$('#ptTiles')) return;
  ptTiles();
  document.querySelectorAll('[data-ptk]').forEach(b => b.classList.toggle('on', !!(f && f.pt && f.pt.k === b.dataset.ptk)));
  if (!fromSlider) {
    const o = S.ptOpt, k = f && f.pt ? f.pt.k : o.k;
    $('#ptN').value = f && f.pt ? (f.pt.n / PT_KINDS[k].n).toFixed(2) : o.n; $('#ptSp').value = f && f.pt ? f.pt.sp : o.sp; $('#ptWind').value = f && f.pt ? f.pt.wind : o.wind;
  }
  const [a, b] = f && f.pt ? ptRun(S.cur) : [0, -1];
  $('#ptStat').textContent = f && f.pt ? `${PT_KINDS[f.pt.k].ic} frame ${a + 1}–${b + 1}` : 'Chưa có hạt ở frame này';
  $('#ptOff').disabled = !(f && f.pt);
}
$('#ptN').addEventListener('input', e => ptSlide('n', +e.target.value));
$('#ptSp').addEventListener('input', e => ptSlide('sp', +e.target.value));
$('#ptWind').addEventListener('input', e => ptSlide('wind', +e.target.value));
$('#ptScene').addEventListener('click', () => { const f = curFrame(); ptApply(f.pt ? f.pt.k : S.ptOpt.k, ptScene()); });
$('#ptOff').addEventListener('click', ptOff);
