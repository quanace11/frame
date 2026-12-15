/* ===== 📊 Đồ hoạ thông tin (infographics.js) =====
   Bảng tỉ số · Đồng hồ trận đấu · Đếm ngược · Thanh tiến độ · Bộ đếm số · Nhãn Top N, vẽ bằng code (không ảnh, không logo thật).
   Mỗi frame có f.ig = [{id, k, x, y, s, o}] (x, y = tâm trên khung, s = cỡ, o = thông số). Các frame liền nhau có cùng id = 1 đồ hoạ
   (igRun): đồng hồ / đếm ngược / bộ đếm chạy theo thời gian phim trên cả đoạn; mỗi frame giữ thông số riêng nên đổi tỉ số ở
   1 frame "từ đây" = keyframe (0–0 thành 1–0 đúng lúc bóng vào lưới). f.ig KHÔNG bao giờ sửa tại chỗ (mảng + object mới) nên
   undo tự động (H_FKEYS) giữ bản cũ. Vẽ: igDraw trong drawFrameFx0 (phát/xuất, ngoài camera, dưới chữ) và trên khung sửa. */
const IG_KINDS = {
  score: { e: '⚽', name: 'Bảng tỉ số', y: 0.09, o: () => ({ a: 'ĐỘI A', b: 'ĐỘI B', ca: '#d62828', cb: '#1d5fd6', sa: 0, sb: 0 }) },
  clock: { e: '⏱', name: 'Đồng hồ trận đấu', y: 0.16, o: () => ({ m0: 0, sp: 1 }) },
  count: { e: '⏳', name: 'Đếm ngược', y: 0.3, o: () => ({ n: 10, c: '#ff3b3b' }) },
  bar: { e: '▬', name: 'Thanh tiến độ', y: 0.985, all: true, o: () => ({ c: '#ff2d55' }) },
  num: { e: '🔢', name: 'Bộ đếm số', y: 0.32, o: () => ({ a: 0, b: 100, pre: '', suf: '', c: '#ffd400' }) },
  top: { e: '🏆', name: 'Nhãn Top N', y: 0.2, o: () => ({ t: 'TOP', n: 5, c: '#ffd400' }) }
};
var IG = { sel: null };
const igFont = px => `${Math.round(px)}px Bangers, 'Impact', 'Arial Black', sans-serif`;
const igU = g => W / 1000 * (g.s || 1);
const igOf = (f, id) => (f && f.ig || []).find(g => g.id === id) || null;
function igRun(i, id) {
  const n = S.frames.length, has = k => !!igOf(S.frames[k], id);
  let a = i, b = i; while (a > 0 && has(a - 1)) a--; while (b < n - 1 && has(b + 1)) b++; return [a, b];
}
// size of the graphic (doc units, before scale) for drawing, hit tests and the selection box
function igSize(g) {
  const u = igU(g);
  return { score: [640, 96], clock: [230, 84], count: [190, 190], bar: [1000 / (g.s || 1), 16], num: [420, 150], top: [300, 116] }[g.k].map((v, k) => k === 0 && g.k === 'bar' ? W * 0.94 : v * u);
}
const igPad2 = v => String(v).padStart(2, '0');
const igFmt = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function igRound(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function igText(ctx, s, x, y, px, col, align) {
  ctx.font = igFont(px); ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = px * 0.14; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(s, x, y);
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
// clip text to a width: smaller font first, then cut
function igFit(ctx, s, px, maxW) { ctx.font = igFont(px); const w = ctx.measureText(s).width; return w > maxW ? px * Math.max(0.55, maxW / w) : px; }
// draw one graphic; v = {tRun, runLen, tFilm, total}
function igPaint(ctx, g, v) {
  const o = g.o || {}, u = igU(g), [w, h] = igSize(g);
  ctx.save(); ctx.translate(g.x, g.y);
  if (g.k === 'score') {
    const side = w * 0.38, mid = w - side * 2;
    igRound(ctx, -w / 2, -h / 2, w, h, 14 * u); ctx.fillStyle = 'rgba(12,14,22,.92)'; ctx.fill();
    for (const [sx, col, name] of [[-1, o.ca, o.a], [1, o.cb, o.b]]) {
      const x0 = sx < 0 ? -w / 2 : w / 2 - side;
      igRound(ctx, x0 + 6 * u, -h / 2 + 6 * u, side - 12 * u, h - 12 * u, 10 * u); ctx.fillStyle = col || '#888'; ctx.fill();
      const s = String(name || '').toUpperCase(), px = igFit(ctx, s, 46 * u, side - 30 * u); igText(ctx, s, x0 + side / 2, 2 * u, px, '#fff');
    }
    igText(ctx, `${o.sa | 0} - ${o.sb | 0}`, 0, 3 * u, igFit(ctx, `${o.sa | 0} - ${o.sb | 0}`, 60 * u, mid - 16 * u), '#fff');
  } else if (g.k === 'clock') {
    const sec = Math.max(0, (+o.m0 || 0) * 60 + v.tRun * (+o.sp || 1)), m = Math.floor(sec / 60);
    igRound(ctx, -w / 2, -h / 2, w, h, 12 * u); ctx.fillStyle = 'rgba(12,14,22,.92)'; ctx.fill();
    ctx.fillStyle = '#2bd36b'; ctx.fillRect(-w / 2 + 10 * u, -h / 2 + 12 * u, 8 * u, h - 24 * u);
    igText(ctx, `${igPad2(m)}:${igPad2(Math.floor(sec % 60))}`, 8 * u, 3 * u, 58 * u, '#fff');
  } else if (g.k === 'count') {
    const n = Math.max(1, +o.n || 10), left = Math.max(0, n - v.tRun), r = w / 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(12,14,22,.9)'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r - 10 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / n); ctx.lineWidth = 14 * u; ctx.lineCap = 'round'; ctx.strokeStyle = o.c || '#ff3b3b'; ctx.stroke();
    const k = left > 0 ? 1 + 0.18 * Math.max(0, 1 - (left % 1) * 4) : 1;   // each new second pops
    igText(ctx, String(Math.ceil(left)), 0, 4 * u, 96 * u * k, '#fff');
  } else if (g.k === 'bar') {
    const p = clamp(v.total > 0 ? v.tFilm / v.total : 0, 0, 1);
    igRound(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
    if (p > 0) { igRound(ctx, -w / 2, -h / 2, Math.max(h, w * p), h, h / 2); ctx.fillStyle = o.c || '#ff2d55'; ctx.fill(); }
  } else if (g.k === 'num') {
    const T = Math.max(0.1, v.runLen * 0.8), q = clamp(v.tRun / T, 0, 1), e = 1 - Math.pow(1 - q, 3);
    const s = (o.pre || '') + igFmt((+o.a || 0) + ((+o.b || 0) - (+o.a || 0)) * e) + (o.suf || '');
    igText(ctx, s, 0, 0, igFit(ctx, s, 130 * u, w), o.c || '#ffd400');
  } else if (g.k === 'top') {
    igRound(ctx, -w / 2, -h / 2, w, h, 18 * u); ctx.fillStyle = o.c || '#ffd400'; ctx.fill();
    ctx.lineWidth = 6 * u; ctx.strokeStyle = '#111'; ctx.stroke();
    const s = `${String(o.t || 'TOP').toUpperCase()} ${o.n | 0}`; ctx.font = igFont(84 * u); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111'; ctx.fillText(s, 0, 6 * u, w - 30 * u);
  }
  ctx.restore();
}
// every graphic of frame i (tIn = seconds into the frame). Called by drawFrameFx0 (play / export) and the edit view.
function igDraw(ctx, f, i, tIn) {
  if (!f || !f.ig || !f.ig.length) return;
  const T = frameStartTimes(), total = T[S.frames.length];
  for (const g of f.ig) {
    if (!IG_KINDS[g.k]) continue;
    const [a, b] = igRun(i, g.id);
    igPaint(ctx, g, { tRun: T[i] - T[a] + (tIn || 0), runLen: T[b + 1] - T[a], tFilm: T[i] + (tIn || 0), total });
  }
}
function igEditDraw(c, f, px) {
  igDraw(c, f, S.cur, 0);
  const g = S.tool === 'fx' && IG.sel && igOf(f, IG.sel); if (!g) return;
  const [w, h] = igSize(g), hh = Math.max(h, 30 * px);
  c.save(); c.setLineDash([8 * px, 6 * px]); c.lineWidth = 2 * px; c.strokeStyle = '#ffd400'; c.strokeRect(g.x - w / 2, g.y - hh / 2, w, hh); c.setLineDash([]);
  if (g.k !== 'bar') { c.fillStyle = '#fff'; c.fillRect(g.x + w / 2 - 9 * px, g.y + hh / 2 - 9 * px, 18 * px, 18 * px); c.strokeRect(g.x + w / 2 - 9 * px, g.y + hh / 2 - 9 * px, 18 * px, 18 * px); }
  c.restore();
}
/* --- adding --- */
function igNewId() { return 'ig' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
// frames a new graphic goes on: the progress bar = whole film, the rest = this frame to the end of its scene
function igSpan(k) {
  if (IG_KINDS[k].all) return [0, S.frames.length - 1];
  const sc = sceneList().find(s => S.cur >= s.a && S.cur <= s.b); return [S.cur, sc ? sc.b : S.frames.length - 1];
}
function igAdd(k, at) {
  const K = IG_KINDS[k]; if (!K) return null;
  const id = igNewId(), [a, b] = igSpan(k), g = { id, k, x: Math.round(at ? at.x : W / 2), y: Math.round(at && !K.all ? at.y : H * K.y), s: 1, o: K.o() };
  if (K.all) g.x = Math.round(W / 2);
  for (let i = a; i <= b; i++) { const f = S.frames[i]; f.ig = [...(f.ig || []), { ...g, o: { ...g.o } }]; }
  IG.sel = id; if (S.tool !== 'fx') setTool('fx'); igSync(); scheduleSave(); requestRender();
  toast(`📊 ${K.name}: frame ${a + 1}–${b + 1}. Chạm vào để sửa, kéo để dời.`);
  return id;
}
// replace graphic id on frames a..b through fn(g) → new g (or null = remove)
function igMap(a, b, id, fn) {
  for (let i = a; i <= b; i++) {
    const f = S.frames[i]; if (!igOf(f, id)) continue;
    const L = f.ig.map(g => g.id === id ? fn(g, i) : g).filter(Boolean);
    if (L.length) f.ig = L; else delete f.ig;
  }
}
/* --- on the frame: tap = edit, drag = move, corner = size (Chữ & FX tool) --- */
function igHitAt(p) {
  const f = curFrame(); if (!f || !f.ig || S.tool !== 'fx') return null;
  for (let k = f.ig.length - 1; k >= 0; k--) {
    const g = f.ig[k]; if (!IG_KINDS[g.k]) continue;
    const [w, h0] = igSize(g), tol = 22 * DPR / vs, h = Math.max(h0, 30 * DPR / vs);
    if (g.k !== 'bar' && Math.hypot(p.x - (g.x + w / 2), p.y - (g.y + h / 2)) <= tol) return { g, k: 'size' };
    if (Math.abs(p.x - g.x) <= w / 2 + 4 && Math.abs(p.y - g.y) <= h / 2 + 4) return { g, k: 'move' };
  }
  return null;
}
function igStart(p, base) {
  const hit = igHitAt(p); if (!hit) { if (IG.sel) { IG.sel = null; igSync(); requestRender(); } return false; }
  const g = hit.g; IG.sel = g.id; igSync();
  action = { ...base, kind: 'ig' + hit.k, id: g.id, run: igRun(S.cur, g.id), p0: p, g0: { x: g.x, y: g.y, s: g.s || 1 }, moved: false };
  requestRender(); return true;
}
function igMove(p) {
  const a = action, [ra, rb] = a.run, dx = p.x - a.p0.x, dy = p.y - a.p0.y;
  if (!a.moved && Math.hypot(dx, dy) < 6 * DPR / vs) return; a.moved = true;
  if (a.kind === 'igmove') {
    // the whole run moves by the same offset (each frame keeps its own spot relative to the others)
    const g = igOf(curFrame(), a.id), ox = Math.round(a.g0.x + dx) - g.x, oy = Math.round(a.g0.y + dy) - g.y;
    igMap(ra, rb, a.id, q => ({ ...q, x: q.k === 'bar' ? q.x : q.x + ox, y: q.y + oy }));
  } else {
    const d0 = Math.max(1, Math.hypot(a.p0.x - a.g0.x, a.p0.y - a.g0.y)), s = Math.round(clamp(a.g0.s * Math.hypot(p.x - a.g0.x, p.y - a.g0.y) / d0, 0.3, 4) * 100) / 100;
    igMap(ra, rb, a.id, q => ({ ...q, s }));
  }
  requestRender();
}
function igEnd() {
  const a = action; action = null;
  if (a.moved) { scheduleSave(); return; }
  if (performance.now() - a.t0 < 600) igEdit(S.cur, a.id);
}
/* --- edit box --- */
function igFields(g) {
  const o = g.o || {}, num = (k, l, v, st) => `<label class="igF">${l}<input type="number" data-igf="${k}" value="${escHtml(String(v))}" step="${st || 1}"></label>`,
    txt = (k, l, v) => `<label class="igF">${l}<input type="text" data-igf="${k}" value="${escHtml(String(v || ''))}" maxlength="24"></label>`,
    col = (k, l, v) => `<label class="igF">${l}<input type="color" data-igf="${k}" value="${escHtml(v || '#ffffff')}"></label>`;
  if (g.k === 'score') return txt('a', 'Đội 1', o.a) + col('ca', 'Màu', o.ca) + num('sa', 'Bàn', o.sa) + txt('b', 'Đội 2', o.b) + col('cb', 'Màu', o.cb) + num('sb', 'Bàn', o.sb);
  if (g.k === 'clock') return num('m0', 'Bắt đầu ở phút', o.m0) + num('sp', 'Nhanh gấp (1 = thật)', o.sp, 0.5);
  if (g.k === 'count') return num('n', 'Đếm từ (giây)', o.n) + col('c', 'Màu vòng', o.c);
  if (g.k === 'bar') return col('c', 'Màu thanh', o.c) + '<p class="hint">Thanh tự chạy từ đầu tới cuối phim.</p>';
  if (g.k === 'num') return num('a', 'Từ', o.a) + num('b', 'Tới', o.b) + txt('pre', 'Chữ trước', o.pre) + txt('suf', 'Chữ sau', o.suf) + col('c', 'Màu', o.c);
  if (g.k === 'top') return txt('t', 'Chữ', o.t) + num('n', 'Số', o.n) + col('c', 'Màu nền', o.c);
  return '';
}
async function igEdit(i, id) {
  const f = S.frames[i], g = igOf(f, id); if (!g) return;
  const K = IG_KINDS[g.k], [a, b] = igRun(i, id); let o = null;
  const read = ov => { const q = { ...g.o }; ov.querySelectorAll('[data-igf]').forEach(el => { q[el.dataset.igf] = el.type === 'number' ? (+el.value || 0) : el.value; }); return q; };
  const v = await modal({
    title: `${K.e} ${K.name}`,
    html: `<div class="igForm">${igFields(g)}</div><p class="hint">Đồ hoạ ở frame ${a + 1}–${b + 1}. "Từ frame này" = đổi từ frame ${i + 1} tới frame ${b + 1} (vd. tỉ số đổi đúng lúc bóng vào lưới), frame trước giữ như cũ.</p>`,
    buttons: [{ label: '🗑 Xoá', value: 'del', cls: 'danger' }, { label: 'Cả đoạn', value: 'all' }, { label: '✓ Từ frame này', value: 'from', primary: true }],
    onOpen: ov => { ov.querySelectorAll('[data-igf]').forEach(el => el.addEventListener('input', () => { o = read(ov); })); }
  });
  if (!v) return;
  if (v === 'del') { igMap(a, b, id, () => null); IG.sel = null; }
  else if (o) igMap(v === 'from' ? i : a, b, id, q => ({ ...q, o: { ...o } }));
  igSync(); scheduleSave(); requestRender();
}
/* --- the 📊 row in the 🔤 Chữ tab + the Kho (Hình tab) --- */
function igRowHtml() {
  return '<span class="lbl"><b>📊 Đồ hoạ:</b></span>' + Object.entries(IG_KINDS).map(([k, K]) => `<button class="chip small" data-igk="${k}" title="Thêm ${K.name} vào khung">${K.e} ${K.name}</button>`).join('');
}
function igSync() {
  const r = $('#igRow'); if (!r) return;
  if (!r.dataset.wired) { r.innerHTML = igRowHtml(); r.dataset.wired = '1'; r.addEventListener('click', e => { const b = e.target.closest('[data-igk]'); if (b) igAdd(b.dataset.igk); }); }
}
// 🎨 Hình tab of the Kho: one card per kind
function igLibItems(tab) {
  return Object.entries(IG_KINDS).map(([k, K]) => {
    const id = 'ig:' + k;
    return { id, tab, name: K.name, sub: '📊 Đồ hoạ', thumb: () => libCanvasUrl(id, () => igThumb(k)), use: pt => igAdd(k, pt) };
  });
}
function igThumb(k) {
  const c = makeCanvas(144, 144), x = c.getContext('2d'), g = { id: 'th', k, x: W / 2, y: H / 2, s: 1, o: IG_KINDS[k].o() }, [w, h] = igSize(g);
  const z = 132 / Math.max(w, h); x.fillStyle = '#3a4660'; x.fillRect(0, 0, 144, 144);
  x.translate(72, 72); x.scale(z, z); x.translate(-W / 2, -H / 2);
  igPaint(x, g, { tRun: 0.4, runLen: 2, tFilm: 4, total: 10 }); return c;
}
