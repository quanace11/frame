/* ===== ⚙ Thả rơi: vật lý đơn giản (roadmap 29) =====
   Chọn 1 layer (ảnh/nhân vật) ở Ghép → nút ⚙ Thả rơi (tab Tạo frame) → chế độ trên khung: kéo mũi tên từ giữa vật
   = hướng + lực ném, kéo vạch đất (chấm ⇕ bên phải) lên/xuống, chọn chất trên thanh #phBar (🏀 Bóng nảy · 🪨 Nặng ·
   🍃 Nhẹ như lá). Đường bay chấm chấm cập nhật ngay. ✓ Tạo = tính trước cả quỹ đạo (`phSim`, bước 1/240 s, chỉ va
   chạm mặt đất + 2 mép khung) rồi ghi mỗi frame 1 keyframe thường của layer (dx/dy/r/sx/sy của mảnh gốc, ease Đều)
   từ frame đang xem, thiếu frame thì thêm (frameCopyOf); bẹp–giãn lúc chạm đất, giãn khi rơi nhanh, bóng lăn thì
   xoay. 1 bước undo (ppSnapStep), sửa tay từng frame được như keyframe thường. Esc / ✕ = thôi. */
let PHY = null;
const PH_MATS = {
  ball: { n: '🏀 Bóng nảy', g: 2600, e: 0.66, ew: 0.8, roll: 1.6, sq: 0.32, spin: 1 },
  heavy: { n: '🪨 Nặng', g: 3200, e: 0.2, ew: 0.3, roll: 4, sq: 0.12, spin: 0.35 },
  leaf: { n: '🍃 Nhẹ như lá', g: 420, e: 0, ew: 0.2, roll: 20, sq: 0, spin: 0, drag: 2.4, sway: 1 }
};
const PH_ARROW = 0.25;   // the arrow shows where the thing would be after 0.25 s at its start speed
function phRawPose(f) { return f.pp ? ppClone(f.pp) : {}; }
function phMv(f, rid) { const m = f.lip && f.lip.mv && f.lip.mv[rid]; return m ? { x: m.x || 0, y: m.y || 0 } : { x: 0, y: 0 }; }
// where the layer is on frame f: centre + half size on screen axes (with 〰 path offset), local centre of its box
function phMeasure(f, rid) {
  const b = ppBoxOf(f, rid); if (!b) return null;
  const P = phRawPose(f), M0 = ppMats(P)[rid], mv = phMv(f, rid), cl = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) { const q = mApply(M0, x, y); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  const c = mApply(M0, cl.x, cl.y);
  return { cl, c: { x: c.x + mv.x, y: c.y + mv.y }, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, mv, P };
}
// the whole flight, sampled once per frame: [{t, x, y, r, sx, sy}]
function phSim(o) {
  const m = PH_MATS[o.mat] || PH_MATS.ball, k = H / 1000, g = m.g * k, dt = 1 / 240, fr = fpsMs() / 1000;
  let x = o.c.x, y = o.c.y, vx = o.v.x, vy = o.v.y, rot = 0, t = 0, ground = false, lastHit = -1, stopT = null;
  const hw = Math.min(o.hw, W / 2 - 1), hh = o.hh, G = o.ground, hits = [], st = [];
  if (y + hh > G) y = G - hh;
  for (let n = 0; n < 240 * 8 && stopT == null; n++) {
    if (!ground) vy += g * dt;
    if (m.drag) { const d = Math.exp(-m.drag * dt); vx *= d; vy = vy * d + (1 - d) * Math.min(vy, g / m.drag); }
    const sway = m.sway && !ground ? Math.cos(t * 2 * Math.PI * 0.6) * 70 * k : 0;
    x += (vx + sway) * dt; y += vy * dt; t += dt;
    if (x - hw < 0) { x = hw; vx = Math.abs(vx) * m.ew; } else if (x + hw > W) { x = W - hw; vx = -Math.abs(vx) * m.ew; }
    if (y + hh >= G) {
      y = G - hh;
      if (vy > 0 && !ground) { hits.push({ t, s: vy }); lastHit = t; vy = -vy * m.e; if (Math.abs(vy) < 220 * k || m.e === 0) { vy = 0; ground = true; } }
    }
    if (ground) { vx *= Math.exp(-m.roll * dt); rot += vx * dt / Math.max(8, hh) * 180 / Math.PI * m.spin; }
    else if (m.sway) rot = Math.sin(t * 2 * Math.PI * 0.6) * 22;
    st.push({ t, x, y, vy, rot, ground });
    if (ground && Math.abs(vx) < 6 * k && t - lastHit > 0.25) stopT = t;
    if (t > 8) stopT = t;
  }
  const end = stopT || t, n = Math.max(2, Math.ceil(end / fr) + 1), out = [];
  for (let j = 0; j < n; j++) {
    const tj = j * fr; let s = { t: 0, x: o.c.x, y: Math.min(o.c.y, G - hh), vy: o.v.y, rot: 0, ground: false };
    if (j > 0) s = st[Math.min(st.length - 1, Math.max(0, Math.round(tj / dt) - 1))];
    let sx = 1, sy = 1, Y = s.y;
    const hit = j > 0 && hits.find(h => h.t > tj - fr && h.t <= tj + 1e-6);
    if (hit && m.sq) { const a = m.sq * Math.min(1, hit.s / (1500 * k)); sy = 1 - a; sx = 1 + a * 0.8; Y += hh * a; }
    else if (!s.ground && m.sq && j > 0) { const a = Math.min(0.15, Math.abs(s.vy) / (4000 * k)) * m.sq / 0.32; sy = 1 + a; sx = 1 - a * 0.6; }
    out.push({ t: tj, x: s.x, y: Y, r: s.rot, sx, sy, hit: !!hit });
  }
  return out;
}
function phSel() { const s = ppPart(ppSel); return s ? (ppCharOf(s) || s.id) : null; }
function phBegin() {
  if (playing) stopPlay();
  const rid = phSel(); if (!rid || !S.pp) { toast('Chạm chọn 1 hình hoặc nhân vật (layer) trước, rồi bấm ⚙ Thả rơi'); return; }
  const f = curFrame(), me = phMeasure(f, rid); if (!me) { toast('Layer này đang ẩn ở frame này'); return; }
  const ground = Math.round(Math.max(me.c.y + me.hh + 10, H * 0.94));
  PHY = { rid, at: S.cur, me, v: { x: 0, y: 0 }, mat: (PH_MATS[S.phMat] ? S.phMat : 'ball'), ground: Math.min(H, ground), path: null };
  phUpdate(); phBar(true); requestRender();
}
function phUpdate() { if (!PHY) return; PHY.path = phSim({ c: PHY.me.c, hw: PHY.me.hw, hh: PHY.me.hh, v: PHY.v, ground: PHY.ground, mat: PHY.mat }); phBarSync(); requestRender(); }
function phCancel() { PHY = null; phBar(false); requestRender(); }
function phBar(on) {
  let b = $('#phBar');
  if (!b && on) {
    b = document.createElement('div'); b.id = 'phBar';
    b.innerHTML = `<b>⚙ Thả rơi</b>${Object.entries(PH_MATS).map(([k, m]) => `<button class="chip small" data-phm="${k}">${m.n}</button>`).join('')}<span class="lbl" id="phInfo"></span><button class="chip" id="phCancel">✕ Thôi</button><button class="chip on" id="phGo">✓ Tạo</button>`;
    document.body.appendChild(b);
    b.addEventListener('click', e => {
      const m = e.target.closest('[data-phm]'); if (m && PHY) { PHY.mat = S.phMat = m.dataset.phm; phUpdate(); }
      if (e.target.closest('#phCancel')) phCancel();
      if (e.target.closest('#phGo')) phMake();
    });
  }
  if (b) b.hidden = !on;
}
function phBarSync() {
  const b = $('#phBar'); if (!b || !PHY) return;
  b.querySelectorAll('[data-phm]').forEach(x => x.classList.toggle('on', x.dataset.phm === PHY.mat));
  const n = PHY.path ? PHY.path.length : 0, hits = PHY.path ? PHY.path.filter(s => s.hit).length : 0;
  $('#phInfo').textContent = `${n} frame (${(n * fpsMs() / 1000).toFixed(1).replace('.', ',')} s)${hits ? ` · chạm đất ${hits} lần` : ''} · kéo mũi tên = ném, kéo ⇕ = mặt đất`;
}
function phTip() { return { x: PHY.me.c.x + PHY.v.x * PH_ARROW, y: PHY.me.c.y + PHY.v.y * PH_ARROW }; }
function phGrip() { return { x: W - 26 / vs * DPR, y: PHY.ground }; }
// pointer (from ppStart): near the ⇕ grip = move the ground, anywhere else = the arrow tip goes there
function phDown(p, base) {
  const tol = 30 * DPR / vs, g = phGrip();
  const k = Math.hypot(p.x - g.x, p.y - g.y) <= tol || Math.abs(p.y - PHY.ground) <= tol * 0.5 ? 'g' : 'a';
  action = { ...base, kind: 'ppphys', k }; phMove(p);
}
function phMove(p) {
  if (!PHY) return;
  if (action && action.k === 'g') PHY.ground = clamp(Math.round(p.y), Math.round(PHY.me.c.y + PHY.me.hh), H);
  else { PHY.v = { x: (p.x - PHY.me.c.x) / PH_ARROW, y: (p.y - PHY.me.c.y) / PH_ARROW }; if (Math.hypot(PHY.v.x, PHY.v.y) * PH_ARROW < 12 / vs * DPR) PHY.v = { x: 0, y: 0 }; }
  phUpdate();
}
function phDraw(c, f, px) {
  if (!PHY || playing) return;
  const P = PHY.path || [], me = PHY.me;
  c.save(); c.lineCap = 'round';
  // ground line + grip
  c.setLineDash([10 * px, 8 * px]); c.lineWidth = 3 * px; c.strokeStyle = '#8b5a2b'; c.beginPath(); c.moveTo(0, PHY.ground); c.lineTo(W, PHY.ground); c.stroke(); c.setLineDash([]);
  const g = phGrip(); c.beginPath(); c.arc(g.x, g.y, 14 * px, 0, Math.PI * 2); c.fillStyle = '#8b5a2b'; c.fill(); c.lineWidth = 2 * px; c.strokeStyle = '#fff'; c.stroke();
  c.fillStyle = '#fff'; c.font = `${14 * px}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('⇕', g.x, g.y);
  // flight: dots, bigger where it hits the ground
  for (const s of P) { c.beginPath(); c.arc(s.x, s.y + me.hh * (s.sy - 1), (s.hit ? 6 : 3) * px, 0, Math.PI * 2); c.fillStyle = s.hit ? '#ff9d2e' : 'rgba(0,199,190,.9)'; c.fill(); }
  const last = P[P.length - 1];
  if (last) { c.setLineDash([4 * px, 4 * px]); c.lineWidth = 2 * px; c.strokeStyle = 'rgba(0,199,190,.8)'; c.strokeRect(last.x - me.hw, last.y - me.hh, me.hw * 2, me.hh * 2); c.setLineDash([]); }
  // arrow
  const t = phTip(), a = Math.atan2(t.y - me.c.y, t.x - me.c.x), L = Math.hypot(t.x - me.c.x, t.y - me.c.y);
  c.strokeStyle = '#ff3b9a'; c.fillStyle = '#ff3b9a'; c.lineWidth = 4 * px;
  if (L > 2) { c.beginPath(); c.moveTo(me.c.x, me.c.y); c.lineTo(t.x, t.y); c.stroke(); c.beginPath(); c.moveTo(t.x + Math.cos(a) * 10 * px, t.y + Math.sin(a) * 10 * px); c.lineTo(t.x + Math.cos(a + 2.5) * 14 * px, t.y + Math.sin(a + 2.5) * 14 * px); c.lineTo(t.x + Math.cos(a - 2.5) * 14 * px, t.y + Math.sin(a - 2.5) * 14 * px); c.fill(); }
  c.beginPath(); c.arc(t.x, t.y, 9 * px, 0, Math.PI * 2); c.lineWidth = 3 * px; c.strokeStyle = '#fff'; c.stroke(); c.fill();
  c.restore();
}
// world target (centre x/y with 〰 offset, extra turn r, squash sx/sy) → the root's own pose values on frame f
function phRootQ(f, rid, s) {
  const me = PHY.me, q0 = me.P[rid] || {}, mv = phMv(f, rid);
  const q = { ...q0, dx: 0, dy: 0, r: (q0.r || 0) + s.r, sx: (q0.sx == null ? 1 : q0.sx) * s.sx, sy: (q0.sy == null ? 1 : q0.sy) * s.sy };
  const M = ppMats({ ...me.P, [rid]: q })[rid], at = mApply(M, me.cl.x, me.cl.y);
  q.dx = s.x - mv.x - at.x; q.dy = s.y - mv.y - at.y;
  return q;
}
async function phMake() {
  if (!PHY || !PHY.path) return;
  const { rid, at, path } = PHY, me = PHY.me, need = at + path.length, n0 = S.frames.length;
  await ppSnapStep(async () => {
    const addedFrames = [];
    if (need > n0) {
      const src = S.frames[n0 - 1]; await ensureLoaded(src);
      for (let k = n0; k < need; k++) { const f = frameCopyOf(src, true); f.ppKey = false; delete f.ppK; delete f.ppE; f.dur = fpsMs(); addedFrames.push(f); }
      S.frames.push(...addedFrames); loaded.push(...addedFrames);
    }
    path.forEach((s, j) => {
      const f = S.frames[at + j], P = {};
      for (const p of lyrParts(rid)) if (me.P[p.id]) P[p.id] = ppClone(me.P[p.id]);
      P[rid] = phRootQ(f, rid, s);
      ppSetCharPose(f, rid, P, false); ppLayerSetEase(f, rid, 'linear'); markEdited(f);
    });
    return { addedFrames };
  });
  const a = at, b = need - 1; phCancel(); lgSync(true);
  playRangeOnce = [a, b]; await startPlay();
  toast(`⚙ Đã tạo ${b - a + 1} frame rơi${need > n0 ? ` (thêm ${need - n0} frame)` : ''} — mỗi frame là keyframe, sửa tay được`, 3500);
}
SETTINGS_KEYS.push('phMat');
{ const b = $('#phBtn'); if (b) b.addEventListener('click', () => (PHY ? phCancel() : phBegin())); }
document.addEventListener('keydown', e => { if (PHY && e.key === 'Escape' && !document.querySelector('.ov')) { e.preventDefault(); phCancel(); } }, true);
