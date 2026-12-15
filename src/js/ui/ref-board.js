/* ===== 🪞 Lật khung nhìn + 📌 Ảnh tham khảo (ROADMAP 59) =====
   - #flipBtn (cụm nút xem cạnh − 100% +) → flipView (core/view.js): vf = -1 mirrors viewMat / scrToDoc only, so the pen
     still draws where it touches and the drawing itself is never changed; badge #flipBadge "Đang lật" on the frame.
   - 📌 Ảnh tham khảo (Menu → Xem, rbToggle): a small card #rbCard pinned on the drawing area (not a new panel), 1–4
     pictures to look at while drawing (unlike Ảnh mờ, which is for tracing). Drag the top bar = move, ⇲ corner = size,
     drag the picture = pan, wheel / 2 fingers = zoom, double tap = whole picture; ◀ ▶ switch, ＋ add, 🗑 remove, ✕ hide.
     Saved with the project as S.refs = {imgs: [{id, src (JPEG/PNG dataURL ≤ RB_MAX px)}], k, x, y, w, open}
     (persistence + ZIP `ref/…`), never drawn into the video. tests/test_lat_khung_tham_khao.py ===== */
$('#flipBtn').addEventListener('click', () => flipView());
{
  const b = document.createElement('div'); b.id = 'flipBadge'; b.hidden = true; b.textContent = '🪞 Đang lật'; b.title = 'Chạm để thôi lật';
  b.addEventListener('click', () => flipView(false)); $('#stage').append(b);
}
const RB_MAX = 900, RB_N = 4;
const RB = { z: 1, px: 0, py: 0 };   // zoom / pan of the shown picture (this session only)
const rbData = () => S.refs || (S.refs = { imgs: [], k: 0, x: 16, y: 70, w: 240, open: true });
function rbEl() {
  let el = document.getElementById('rbCard'); if (el) return el;
  el = document.createElement('div'); el.id = 'rbCard'; el.hidden = true;
  el.innerHTML = `<div class="rbTop"><span class="rbGrip" title="Kéo để dời">📌</span><button class="rbB" data-rb="prev" aria-label="Ảnh trước">◀</button><span class="rbN"></span><button class="rbB" data-rb="next" aria-label="Ảnh sau">▶</button>
    <button class="rbB" data-rb="add" title="Thêm ảnh tham khảo" aria-label="Thêm ảnh">＋</button><button class="rbB" data-rb="del" title="Bỏ ảnh này" aria-label="Bỏ ảnh">🗑</button><button class="rbB" data-rb="close" title="Ẩn (Menu → Xem → Ảnh tham khảo để mở lại)" aria-label="Ẩn">✕</button></div>
    <div class="rbPic"><canvas></canvas><p class="rbEmpty">Chạm ＋ để thêm 1–4 ảnh để nhìn theo khi vẽ.<br>Ảnh chỉ để xem, không vào video.</p></div><span class="rbSize" title="Kéo để to / nhỏ">⇲</span>
    <input type="file" accept="image/*" multiple hidden>`;
  $('#stage').append(el);
  el.addEventListener('pointerdown', e => e.stopPropagation());
  el.querySelector('.rbTop').addEventListener('click', e => { const b = e.target.closest('[data-rb]'); if (b) rbAct(b.dataset.rb); });
  el.querySelector('input').addEventListener('change', async e => { const fs = [...e.target.files]; e.target.value = ''; await rbAdd(fs); });
  rbWire(el); return el;
}
function rbAct(a) {
  const D = rbData();
  if (a === 'close') { D.open = false; rbSync(); scheduleSave(); return; }
  if (a === 'add') { if (D.imgs.length >= RB_N) { toast(`Tối đa ${RB_N} ảnh tham khảo`); return; } rbEl().querySelector('input').click(); return; }
  if (!D.imgs.length) return;
  if (a === 'prev' || a === 'next') { D.k = (D.k + (a === 'next' ? 1 : -1) + D.imgs.length) % D.imgs.length; RB.z = 1; RB.px = RB.py = 0; rbSync(); return; }
  if (a === 'del') { S.refs = { ...D, imgs: D.imgs.filter((_, i) => i !== D.k) }; S.refs.k = clamp(D.k, 0, Math.max(0, S.refs.imgs.length - 1)); rbSync(); scheduleSave(); toast('Đã bỏ ảnh tham khảo', 900); }
}
async function rbShrink(file) {
  const img = await new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); }; im.src = u; });
  const k = Math.min(1, RB_MAX / Math.max(img.naturalWidth, img.naturalHeight)), c = makeCanvas(Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k)));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(/png/i.test(file.type) ? 'image/png' : 'image/jpeg', 0.86);
}
async function rbAdd(files) {
  const D = rbData(), room = RB_N - D.imgs.length; if (room <= 0) { toast(`Tối đa ${RB_N} ảnh tham khảo`); return 0; }
  const add = [];
  for (const f of files.slice(0, room)) { try { add.push({ id: newId(), src: await rbShrink(f) }); } catch (err) { toast('Không đọc được ảnh ' + (f.name || '')); } }
  if (!add.length) return 0;
  S.refs = { ...D, imgs: [...D.imgs, ...add], k: D.imgs.length, open: true }; RB.z = 1; RB.px = RB.py = 0;
  rbSync(); scheduleSave();
  if (files.length > room) toast(`Chỉ thêm ${room} ảnh (tối đa ${RB_N})`);
  return add.length;
}
const RB_IMG = new Map();
function rbImg(src) {
  if (RB_IMG.has(src)) return RB_IMG.get(src);
  const im = new Image(); im.onload = () => rbDraw(); im.src = src; RB_IMG.set(src, im); return im;
}
function rbDraw() {
  const el = document.getElementById('rbCard'); if (!el || el.hidden) return;
  const D = rbData(), cv = el.querySelector('canvas'), box = el.querySelector('.rbPic');
  const w = Math.max(1, Math.round(box.clientWidth * DPR)), h = Math.max(1, Math.round(box.clientHeight * DPR));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
  const it = D.imgs[D.k]; el.querySelector('.rbEmpty').hidden = !!it; if (!it) return;
  const im = rbImg(it.src); if (!im.complete || !im.naturalWidth) return;
  const k = Math.min(w / im.naturalWidth, h / im.naturalHeight) * RB.z;
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, w / 2 + RB.px * DPR - im.naturalWidth * k / 2, h / 2 + RB.py * DPR - im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k);
}
function rbSync() {
  const D = S.refs, el = rbEl(), on = !!(D && D.open);
  el.hidden = !on; if (!on) return;
  const st = $('#stage').getBoundingClientRect(), w = clamp(D.w || 240, 140, Math.max(160, st.width * 0.6));
  el.style.width = w + 'px';
  el.style.left = clamp(D.x, 0, Math.max(0, st.width - w)) + 'px'; el.style.top = clamp(D.y, 0, Math.max(0, st.height - 80)) + 'px';
  el.querySelector('.rbN').textContent = D.imgs.length ? `${D.k + 1}/${D.imgs.length}` : '0/0';
  el.querySelectorAll('[data-rb=prev],[data-rb=next]').forEach(b => { b.disabled = D.imgs.length < 2; });
  el.querySelector('[data-rb=del]').disabled = !D.imgs.length;
  requestAnimationFrame(rbDraw);
}
function rbToggle(on) {
  const D = rbData(); D.open = on == null ? !D.open : !!on; rbSync(); scheduleSave();
  if (D.open && !D.imgs.length) toast('Chạm ＋ trên thẻ để thêm ảnh tham khảo', 1800);
}
function rbWire(el) {
  const drag = (sel, fn) => el.querySelector(sel).addEventListener('pointerdown', e => {
    e.preventDefault(); const D = rbData(), x0 = e.clientX, y0 = e.clientY, s = { x: D.x, y: D.y, w: D.w, px: RB.px, py: RB.py };
    const mv = ev => { fn(ev.clientX - x0, ev.clientY - y0, s, D); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); scheduleSave(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  drag('.rbGrip', (dx, dy, s, D) => { D.x = s.x + dx; D.y = s.y + dy; rbSync(); });
  drag('.rbSize', (dx, dy, s, D) => { D.w = s.w + dx; rbSync(); });
  // picture: 1 pointer = pan, 2 = pinch zoom, wheel = zoom, double tap = whole picture
  const pic = el.querySelector('.rbPic'), pts = new Map(); let g0 = null, lastTap = 0;
  pic.addEventListener('pointerdown', e => {
    pic.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = performance.now(); if (pts.size === 1 && now - lastTap < 320) { RB.z = 1; RB.px = RB.py = 0; rbDraw(); } lastTap = now;
    const P = [...pts.values()]; g0 = { z: RB.z, px: RB.px, py: RB.py, P: P.map(p => ({ ...p })), d: P.length > 1 ? Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y) : 0 };
  });
  pic.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !g0) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const P = [...pts.values()];
    if (P.length === 1) { RB.px = g0.px + P[0].x - g0.P[0].x; RB.py = g0.py + P[0].y - g0.P[0].y; }
    else if (g0.d > 0) RB.z = clamp(g0.z * Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y) / g0.d, 0.5, 8);
    rbDraw();
  });
  const end = e => { pts.delete(e.pointerId); const P = [...pts.values()]; g0 = P.length ? { z: RB.z, px: RB.px, py: RB.py, P: P.map(p => ({ ...p })), d: 0 } : null; };
  pic.addEventListener('pointerup', end); pic.addEventListener('pointercancel', end);
  pic.addEventListener('wheel', e => { e.preventDefault(); RB.z = clamp(RB.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 0.5, 8); rbDraw(); }, { passive: false });
}
new ResizeObserver(() => { if (S.refs && S.refs.open) rbSync(); }).observe($('#stage'));
