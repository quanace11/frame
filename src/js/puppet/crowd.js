/* ===== 🏟 Đám đông (crowd.js) =====
   1 nhân vật mẫu đã có chuyển động → cả khán đài (ROADMAP 44). Đám đông là MỘT đối tượng vẽ lặp, không tạo N nhân vật thật:
   frame có `f.cw = [{id, rid, x, y, w, h, rows, per, lag, sz, col, seed, fa, fb, fai, fbi}]` (H_FKEYS, `lookCopy`, 3 chỗ lưu,
   🧹 Gỡ hiệu ứng). `rid` = mảnh gốc của nhân vật mẫu; đoạn chuyển động mẫu = frame `fa`…`fb` (id, thiếu thì theo chỉ số
   `fai`/`fbi`, rồi cả phim) lặp mãi. Mỗi người trong đám đông = nhân vật mẫu ở thời điểm (giờ phim + độ trễ riêng) theo vòng lặp,
   cỡ + màu nhuộm riêng, tất cả tính từ `seed` (`cwMembers`), nên tua, phát và xuất ra cùng một hình.
   Vẽ: hình mẫu ở mỗi frame nguồn vẽ 1 lần ra ảnh nhỏ (`cwSprite`, cache LRU `CW_SPR`), cả đám đông của 1 frame vẽ sẵn ra ảnh
   (`cwRender`, cache LRU `CW_IMG`); `cwDraw` ngay trên nền, DƯỚI lớp Màu/Nhân vật/nhân vật ghép (drawFrameBase, cache phát,
   khung sửa); `cwKey` vào `lookKey` để cache phát vẽ lại khi đổi.
   Tạo: nút `#cwBtn` (bảng Ghép, tab Tạo frame) → `cwBegin` (nhân vật đang chọn) → kéo 1 vùng (action `cwrect` trong
   ppStart/ppMove/ppEnd, `fingerActs`) → `cwDialog` (hàng, người/hàng, Lệch nhịp · Khác cỡ · Khác màu, xem thử chạy trực tiếp)
   → `cwApply` = 1 bước `ppSnapStep` cho frame này tới hết cảnh (hoặc frame ☑). Frame đang có đám đông: 🏟 = sửa đám đông đó. */
const CW = { pick: null, ver: 0 };
const CW_TINTS = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa', '#fb8c00', '#00acc1', '#ffffff', '#212121'];
const CW_SPR = new Map(), CW_IMG = new Map(), CW_SPR_MAX = 90, CW_IMG_MAX = 16;
function cwLru(m, k, v, max) { m.delete(k); m.set(k, v); while (m.size > max) m.delete(m.keys().next().value); return v; }
function cwGet(m, k) { const v = m.get(k); if (v !== undefined) { m.delete(k); m.set(k, v); } return v; }
// seeded random 0..1
function cwRnd(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
// source loop frame indices [a, b]
function cwRange(c) {
  const n = S.frames.length, byId = id => S.frames.findIndex(f => f.id === id);
  let a = c.fa ? byId(c.fa) : -1, b = c.fb ? byId(c.fb) : -1;
  if (a < 0 && c.fai != null) a = clamp(c.fai, 0, n - 1);
  if (b < 0 && c.fbi != null) b = clamp(c.fbi, 0, n - 1);
  if (a < 0) a = 0; if (b < 0 || b < a) b = n - 1;
  return [a, b];
}
// the source frame shown at film time t for a member delayed by off seconds
function cwSrcFrame(c, T, t) {
  const [a, b] = cwRange(c), t0 = T[a], L = Math.max(0.001, T[b + 1] - t0);
  let u = (t + (c.off || 0)) % L; if (u < 0) u += L;
  const tt = t0 + u; let j = a; while (j < b && T[j + 1] <= tt) j++;
  return j;
}
// one member per seat: [{x, y (feet), s (height in doc px), lag (s), tint index, amt}] back row first
function cwMembers(c) {
  const R = cwRnd(c.seed || 1), out = [], rows = clamp(c.rows | 0, 1, 8), per = clamp(c.per | 0, 1, 20);
  const rowH = c.h / (rows + 0.55), T = frameStartTimes(), [a, b] = cwRange(c), L = Math.max(0.001, T[b + 1] - T[a]);
  for (let r = 0; r < rows; r++) {
    const ds = rows > 1 ? 0.72 + 0.28 * r / (rows - 1) : 1, shift = (r % 2 ? 0.5 : 0) / per;
    for (let k = 0; k < per; k++) {
      const jx = (R() - 0.5) * 0.3 / per, sv = 1 + (R() * 2 - 1) * 0.28 * (c.sz || 0);
      const x = c.x + c.w * (((k + 0.5) / per + shift + jx) % 1 || 0.5 / per);
      out.push({ x, y: c.y + rowH * (r + 1.55), s: rowH * 1.55 * ds * sv, lag: R() * (c.lag || 0) * L, tint: Math.floor(R() * CW_TINTS.length), amt: (c.col || 0) * (0.35 + R() * 0.35), row: r });
    }
  }
  return out;
}
const cwRoot = c => ppPart(c.rid);
// pose signature of the template on frame j (so a changed pose redraws)
function cwPoseSig(rid, f) {
  const ids = lyrParts(rid).map(p => p.id), q = f.pp || {};
  let s = ''; for (const id of ids) if (q[id]) s += id + JSON.stringify(q[id]);
  const mv = f.lip && f.lip.mv && f.lip.mv[rid]; return s + (mv ? 'm' + mv.x + ',' + mv.y : '');
}
// draw the template as it is on frame j into a W×H canvas (scale k), hidden layer / hidden-on-this-frame ignored
function cwDrawTemplate(ctx, rid, f, k) {
  const r = ppPart(rid); if (!r) return;
  const lh = r.lh, lip = f.lip ? { ...f.lip } : null;
  if (lip && lip.off && lip.off[rid]) { lip.off = { ...lip.off }; delete lip.off[rid]; }
  r.lh = 0; ppOnlyRoot = rid;
  try { ctx.save(); ctx.scale(k, k); drawPuppet(ctx, f.pp, lip); ctx.restore(); } finally { ppOnlyRoot = null; r.lh = lh; }
}
function cwAlphaBox(cv) {
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, w = cv.width, h = cv.height;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
// the template's box (doc px) on the first loop frame, padded: every sprite is cut to it so the motion inside stays
function cwRefBox(c) {
  const [a] = cwRange(c), f = S.frames[a]; if (!f || !cwRoot(c)) return null;
  const key = 'ref:' + c.rid + ':' + a + ':' + cwPoseSig(c.rid, f), hit = cwGet(CW_SPR, key); if (hit) return hit;
  const k = 0.25, cv = makeCanvas(Math.ceil(W * k), Math.ceil(H * k)); cwDrawTemplate(cv.getContext('2d'), c.rid, f, k);
  const b = cwAlphaBox(cv); cv.width = 0; if (!b) return null;
  const px = b.w / k * 0.3, py = b.h / k * 0.15;
  return cwLru(CW_SPR, key, { x: b.x / k - px, y: b.y / k - py, w: b.w / k + 2 * px, h: b.h / k + py * 1.2 }, CW_SPR_MAX);
}
// sprite of frame j at height hpx (rounded so a few sizes are shared)
function cwSprite(c, j, ref, hpx, tint, amt) {
  const f = S.frames[j]; if (!f) return null;
  const hh = Math.max(16, Math.min(512, Math.ceil(hpx / 16) * 16)), k = hh / ref.h, a = Math.round(amt * 10) / 10;
  const base = c.rid + ':' + j + ':' + hh + ':' + cwPoseSig(c.rid, f) + ':' + Math.round(ref.x) + ',' + Math.round(ref.y);
  const key = base + ':' + (a > 0 ? tint + '@' + a : '-');
  let cv = cwGet(CW_SPR, key); if (cv) return cv;
  let raw = a > 0 ? cwGet(CW_SPR, base + ':-') : null;
  if (!raw) {
    raw = makeCanvas(Math.max(1, Math.ceil(ref.w * k)), hh);
    const g = raw.getContext('2d'); g.translate(-ref.x * k, -ref.y * k); cwDrawTemplate(g, c.rid, f, k);
    cwLru(CW_SPR, base + ':-', raw, CW_SPR_MAX);
  }
  if (!(a > 0)) return raw;
  cv = makeCanvas(raw.width, raw.height); const g = cv.getContext('2d');
  g.drawImage(raw, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = CW_TINTS[tint]; g.fillRect(0, 0, cv.width, cv.height);
  return cwLru(CW_SPR, key, cv, CW_SPR_MAX);
}
// all members of crowd c at film time t, drawn into ctx (doc coordinates)
function cwPaint(ctx, c, t) {
  const ref = cwRefBox(c); if (!ref) return 0;
  const T = frameStartTimes(); let n = 0;
  for (const m of cwMembers(c)) {
    const j = cwSrcFrame({ ...c, off: m.lag }, T, t), sp = cwSprite(c, j, ref, m.s, m.tint, m.amt); if (!sp) continue;
    const s = m.s / ref.h, w = ref.w * s;
    ctx.drawImage(sp, m.x - w / 2, m.y - m.s, w, m.s); n++;
  }
  return n;
}
const cwSig = c => [c.id, c.rid, c.x, c.y, c.w, c.h, c.rows, c.per, c.lag, c.sz, c.col, c.seed, c.fa, c.fb].join(',');
// the crowd of frame i, pre-drawn once into an image of its box
function cwRender(c, i) {
  const T = frameStartTimes(), t = T[i] || 0, [a, b] = cwRange(c);
  let ps = ''; for (let j = a; j <= b; j++) ps += cwPoseSig(c.rid, S.frames[j]).length + '.';
  const key = cwSig(c) + ':' + i + ':' + t + ':' + ps + (cwRoot(c) ? '' : 'x'), hit = cwGet(CW_IMG, key); if (hit) return hit;
  const pad = c.h * 0.4, cv = makeCanvas(Math.max(1, Math.ceil(c.w + pad * 2)), Math.max(1, Math.ceil(c.h + pad * 2))), g = cv.getContext('2d');
  g.translate(pad - c.x, pad - c.y); cwPaint(g, c, t);
  return cwLru(CW_IMG, key, { cv, x: c.x - pad, y: c.y - pad }, CW_IMG_MAX);
}
function cwDraw(ctx, f, i, w, h) {
  if (!f || !f.cw || !f.cw.length || !S.pp) return;
  if (i == null || i < 0) i = S.frames.indexOf(f);
  ctx.save(); if (w) ctx.scale(w / W, h / H);
  for (const c of f.cw) { const r = cwRender(c, i); if (r) ctx.drawImage(r.cv, r.x, r.y); }
  ctx.restore();
}
function cwKey(i) { const f = S.frames[i]; return f && f.cw && f.cw.length ? 'cw' + f.cw.map(cwSig).join('|') + ':' : ''; }

/* --- making one --- */
function cwBegin() {
  if (playing) stopPlay();
  const cur = curFrame().cw && curFrame().cw[0];
  if (cur) { cwDialog(cur); return; }
  const rid = ppSelChar(); if (!rid || !S.pp) { toast('Chạm chọn 1 nhân vật (đã có chuyển động) trước, rồi bấm 🏟 Đám đông'); return; }
  CW.pick = { rid }; setTool('puppet'); requestRender();
  toast('🏟 Kéo 1 vùng chữ nhật trên khung: chỗ đặt khán đài. Bấm 🏟 lần nữa để thôi', 3500);
  cwBtnSync();
}
function cwCancel() { CW.pick = null; cwBtnSync(); requestRender(); }
function cwBtnSync() { const b = $('#cwBtn'); if (b) b.classList.toggle('on', !!CW.pick); }
function cwRectOf(a) { return { x: Math.min(a.a.x, a.b.x), y: Math.min(a.a.y, a.b.y), w: Math.abs(a.b.x - a.a.x), h: Math.abs(a.b.y - a.a.y) }; }
function cwPickDraw(c, px) {
  const a = action && action.kind === 'ppcwrect' ? action : null; if (!a) return;
  const r = cwRectOf(a); c.save(); c.setLineDash([10 * px, 6 * px]); c.lineWidth = 3 * px; c.strokeStyle = '#ffd400'; c.strokeRect(r.x, r.y, r.w, r.h);
  c.fillStyle = 'rgba(255,212,0,.12)'; c.fillRect(r.x, r.y, r.w, r.h); c.restore();
}
function cwRectEnd(a) {
  const r = cwRectOf(a), rid = CW.pick && CW.pick.rid; requestRender();
  if (!rid) return;
  if (r.w < W * 0.08 || r.h < H * 0.04) { toast('Vùng nhỏ quá: kéo rộng hơn'); return; }
  CW.pick = null; cwBtnSync();
  const [fa, fb] = mselOn && msel && msel.size > 1 ? [Math.min(...cwMselIdx()), Math.max(...cwMselIdx())] : [0, S.frames.length - 1];
  cwDialog({ id: newId(), rid, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h), rows: 3, per: 8, lag: 0.6, sz: 0.4, col: 0.5,
    seed: 1 + Math.floor(Math.random() * 1e6), fa: S.frames[fa].id, fb: S.frames[fb].id, fai: fa, fbi: fb }, true);
}
function cwMselIdx() { return S.frames.map((f, i) => (msel.has(f.id) ? i : -1)).filter(i => i >= 0); }
// frames the crowd goes on: ☑ frames, else this frame → end of scene (editing: the frames that have it)
function cwTargets(c, isNew) {
  if (!isNew) { const out = []; S.frames.forEach((f, i) => { if (f.cw && f.cw.some(q => q.id === c.id)) out.push(i); }); if (out.length) return out; }
  if (mselOn && msel && msel.size > 1) return cwMselIdx();
  const sc = sceneList().find(s => S.cur >= s.a && S.cur <= s.b) || { b: S.frames.length - 1 };
  const out = []; for (let i = S.cur; i <= sc.b; i++) out.push(i); return out;
}
async function cwApply(c, idx, hideSrc) {
  return ppSnapStep(() => {
    for (const i of idx) { const f = S.frames[i]; f.cw = [...(f.cw || []).filter(q => q.id !== c.id), { ...c }]; f.ver = (f.ver || 0) + 1; }
    if (hideSrc) { const r = ppPart(c.rid); if (r) r.lh = 1; }
    CW.ver++;
  });
}
async function cwRemove(c) {
  return ppSnapStep(() => { for (const f of S.frames) if (f.cw) { const l = f.cw.filter(q => q.id !== c.id); if (l.length) f.cw = l; else delete f.cw; } });
}
function cwDialog(c0, isNew) {
  if (!cwRoot(c0)) { toast('Không còn nhân vật mẫu của đám đông này'); return; }
  const c = { ...c0 }, idx = cwTargets(c, isNew);
  const sl = (k, lab, mn, mx, st) => `<label class="lbl cwSl">${lab} <input type="range" data-cwk="${k}" min="${mn}" max="${mx}" step="${st}"><b data-cwv="${k}"></b></label>`;
  let raf = 0, hide = !!isNew;
  modal({ title: '🏟 Đám đông', html: `<canvas id="cwPrev" class="cwPrev"></canvas>
    <div class="cwRow">${sl('rows', 'Số hàng', 1, 8, 1)}${sl('per', 'Người mỗi hàng', 1, 20, 1)}</div>
    <div class="cwRow">${sl('lag', 'Lệch nhịp', 0, 1, 0.05)}${sl('sz', 'Khác cỡ', 0, 1, 0.05)}${sl('col', 'Khác màu', 0, 1, 0.05)}</div>
    <div class="btnrow"><button class="chip small" id="cwSeed">🎲 Xếp lại</button>${isNew ? '<label class="lbl"><input type="checkbox" id="cwHide" checked> Ẩn nhân vật mẫu</label>' : ''}</div>
    <p class="hint">Áp cho ${idx.length} frame (${idx[0] + 1}–${idx[idx.length - 1] + 1}). Chuyển động mẫu: frame ${cwRange(c)[0] + 1}–${cwRange(c)[1] + 1} của nhân vật mẫu, lặp lại.</p>`,
    buttons: [...(isNew ? [] : [{ label: '🗑 Bỏ đám đông', value: 'del', cls: 'danger' }]), { label: 'Huỷ', value: null }, { label: '✓ Xong', value: 'go', primary: true }],
    onOpen: ov => {
      const cv = ov.querySelector('#cwPrev'), ref = cwRefBox(c);
      const asp = (c.w + c.h * 0.8) / (c.h * 1.8); cv.width = 520; cv.height = Math.round(clamp(520 / asp, 120, 320));
      ov.querySelectorAll('[data-cwk]').forEach(inp => {
        const k = inp.dataset.cwk, show = () => { ov.querySelector(`[data-cwv="${k}"]`).textContent = /lag|sz|col/.test(k) ? Math.round(c[k] * 100) + '%' : c[k]; };
        inp.value = c[k]; show(); inp.addEventListener('input', () => { c[k] = +inp.value; show(); });
      });
      const hb = ov.querySelector('#cwHide'); if (hb) hb.addEventListener('change', () => { hide = hb.checked; });
      ov.querySelector('#cwSeed').addEventListener('click', () => { c.seed = 1 + Math.floor(Math.random() * 1e6); });
      const g = cv.getContext('2d'), t0 = performance.now(), T = frameStartTimes(), tStart = T[S.cur] || 0;
      const tick = () => {
        if (!cv.isConnected) return;
        const pad = c.h * 0.4, k = Math.min(cv.width / (c.w + pad * 2), cv.height / (c.h + pad * 2));
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#20232b'; g.fillRect(0, 0, cv.width, cv.height);
        g.setTransform(k, 0, 0, k, (cv.width - (c.w + pad * 2) * k) / 2 + (pad - c.x) * k, (cv.height - (c.h + pad * 2) * k) / 2 + (pad - c.y) * k);
        if (ref) cwPaint(g, c, tStart + (performance.now() - t0) / 1000);
        raf = requestAnimationFrame(tick);
      };
      tick();
    }
  }).then(async v => {
    cancelAnimationFrame(raf);
    if (v === 'del') { await cwRemove(c); toast('🏟 Đã bỏ đám đông'); return; }
    if (v !== 'go') return;
    await cwApply(c, idx, hide);
    toast(`🏟 Đã thêm đám đông ${c.rows * c.per} người vào ${idx.length} frame — bấm ▶ để xem. Bấm 🏟 lần nữa để sửa`, 3500);
  });
}
{ const b = $('#cwBtn'); if (b) b.addEventListener('click', () => (CW.pick ? cwCancel() : cwBegin())); }
