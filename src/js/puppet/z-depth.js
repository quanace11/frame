/* ===== 🎥 Độ sâu layer (Z depth kiểu Moho) =====
   Mỗi layer nhân vật/ảnh có nấc "Gần ↔ Xa" (`p.zd` trên mảnh gốc: −2 Rất gần … 0 Giữa … 2 Rất xa, qua ppPartMeta,
   undo tự động). Khi camera lia/zoom, layer gần chạy nhanh + phóng nhiều hơn, layer xa chạy chậm + phóng ít hơn.
   Nền, hình vẽ tay, chữ = nấc Giữa (như cũ), nên mọi layer ở Giữa = hình y hệt trước đây.
   Cách làm: camera của layer có độ sâu k = cùng tâm màn hình, dời k lần (c_k = giữa + (c − giữa)·k), zoom z^k.
   drawPuppet nhân thêm ma trận Z = T(c)·S(z^k / z)·T(−c_k) vào mọi mảnh của layer đó, CHỈ khi zdCam được đặt
   (drawFrameFx0 đặt quanh phần nhân vật vẽ trực tiếp khi phát/xuất 🌊), nên khung sửa và ảnh frame không đổi.
   👀 Nhìn từ bên cạnh (`zdDialog`): 5 cột theo độ sâu, kéo thẻ layer sang cột khác, khung xem thử lắc camera nhẹ. */
var zdCam = null;   // {z, x, y}: camera đang vẽ phần nhân vật (do drawFrameFx0 / xem thử đặt), null = không áp độ sâu
const ZD_LV = [[-2, '🔍 Rất gần', 1.6], [-1, 'Gần', 1.3], [0, 'Giữa', 1], [1, 'Xa', 0.6], [2, '🏔 Rất xa', 0.3]];
const zdK = lv => { const r = ZD_LV.find(x => x[0] === lv); return r ? r[2] : 1; };
const zdAny = () => !!(S.pp && S.pp.parts.some(p => !p.parent && p.zd));
// ma trận đổi từ camera chung sang camera của layer nấc lv (null = không đổi)
function zdMat(cam, lv) {
  if (!cam || !lv) return null;
  const b = camBox(cam), k = zdK(lv), zk = Math.pow(b.z, k), s = zk / b.z;
  const ckx = W / 2 + (b.cx - W / 2) * k, cky = H / 2 + (b.cy - H / 2) * k;
  return [s, 0, 0, s, b.cx - s * ckx, b.cy - s * cky];
}
// gọi trong drawPuppet ngay sau ppMats: mọi mảnh của layer có độ sâu đi theo camera của layer đó
function zdApply(M) {
  if (!zdCam || !S.pp) return;
  const Z = {};
  for (const p of S.pp.parts) {
    const rid = ppCharOf(p) || p.id;
    if (!(rid in Z)) { const r = ppPart(rid); Z[rid] = r ? zdMat(zdCam, r.zd) : null; }
    if (Z[rid] && M[p.id] && !stgSkipZd(M, rid)) { M[p.id] = mMul(Z[rid], M[p.id]); ldPre(M, p.id, Z[rid]); }
  }
}
function zdSet(r, lv) {
  if (!r) return;
  lv = clamp(Math.round(+lv || 0), -2, 2);
  if (lv) r.zd = lv; else delete r.zd;
  scheduleSave(); requestRender();
  if (typeof sdPropsSync === 'function') sdPropsSync();
}
// Thuộc tính: hàng độ sâu cho layer đang chọn + nút mở cửa sổ nhìn từ bên cạnh
function zdRows(s) {
  const r = s.p; if (!r || r.parent) return [];
  return [{ k: 'zd', label: '🎥 Gần ↔ Xa', type: 'select', opts: ZD_LV.map(([v, l]) => [v, l]), get: () => r.zd || 0, set: v => zdSet(r, v) },
    { k: 'zdv', label: '👀 Độ sâu', type: 'btn', get: () => 0, text: () => 'Nhìn từ bên cạnh…', run: () => zdDialog() }];
}
// ảnh nhỏ của 1 layer (cắt sát phần có hình)
function zdThumb(rid, f) {
  const q = 4, c = makeCanvas(Math.ceil(W / q), Math.ceil(H / q)), x = c.getContext('2d');
  x.scale(1 / q, 1 / q); ppOnlyRoot = rid; try { drawPuppet(x, f.pp, f.lip); } finally { ppOnlyRoot = null; }
  const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const o = makeCanvas(44, 44), ox = o.getContext('2d');
  if (x1 >= 0) { const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min(44 / w, 44 / h); ox.drawImage(c, x0, y0, w, h, (44 - w * s) / 2, (44 - h * s) / 2, w * s, h * s); }
  return o.toDataURL();
}
// camera lắc nhẹ để xem thử (giây t)
const zdShake = t => ({ z: 1.18 + 0.06 * Math.sin(t * 0.8), x: W / 2 + W * 0.07 * Math.sin(t * 1.1), y: H / 2 + H * 0.025 * Math.sin(t * 0.7 + 1) });
// vẽ frame f qua camera cam, phần nhân vật theo độ sâu (base = ảnh frame không có nhân vật)
function zdDrawShot(ctx, f, base, cam) {
  ctx.save(); camApply(ctx, cam, 0, 0, 0); ctx.drawImage(base, 0, 0, W, H);
  if (S.pp && S.showPP) { zdCam = cam; try { drawPuppet(ctx, f.pp, f.lip); } finally { zdCam = null; } }
  if (S.showVec && f.vec && f.vec.length) drawVec(ctx, f.vec);
  ctx.restore();
}
async function zdDialog() {
  const roots = typeof lyrOrder === 'function' ? lyrOrder() : [];
  if (!roots.length) { toast('Chưa có layer nhân vật/ảnh nào để đặt độ sâu'); return; }
  const f = curFrame(); await ensureLoaded(f); const bg = bgOf(f); if (bg) await ensureLoaded(bg);
  const base = makeCanvas(); drawFrameBase(base.getContext('2d'), f, bg, true);
  const thumbs = {}; roots.forEach(r => { thumbs[r.id] = zdThumb(r.id, f); });
  const pw = W >= H ? 300 : Math.round(300 * W / H), ph = Math.round(pw * H / W);
  const card = r => `<div class="zdCard" data-zdr="${r.id}" title="Kéo sang cột khác để đổi độ sâu"><img src="${thumbs[r.id]}" alt=""><span>${escHtml(lyrName(r))}</span>
<span class="zdArr"><button class="chip small" data-zdm="-1" title="Gần hơn">◀</button><button class="chip small" data-zdm="1" title="Xa hơn">▶</button></span></div>`;
  const cols = () => ZD_LV.map(([v, l]) => `<div class="zdCol" data-zdc="${v}"><div class="zdHd">${l}</div>${roots.filter(r => (r.zd || 0) === v).map(card).join('')}</div>`).join('');
  let raf = 0, play = true, t0 = performance.now();
  await modal({ title: '👀 Độ sâu: nhìn từ bên cạnh',
    html: `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><canvas id="zdPrev" width="${pw * 2}" height="${ph * 2}" style="width:${pw}px;height:${ph}px;border-radius:10px;background:#fff;flex:none"></canvas>
<div class="lbl" style="flex:1;min-width:160px">Camera đang lắc nhẹ để xem thử. Layer <b>gần</b> chạy nhanh, layer <b>xa</b> chạy chậm khi camera lia/zoom.<br>Nền, hình vẽ tay, chữ ở nấc <b>Giữa</b>.<br><button class="chip small" id="zdPlay" style="margin-top:6px">⏸ Dừng lắc</button></div></div>
<div class="lbl" style="margin:8px 0 4px">⬅ Gần máy quay · · · Xa máy quay ➡ (kéo thẻ sang cột khác)</div>
<div id="zdCols">${cols()}</div>`,
    onOpen: ov => {
      const cv = ov.querySelector('#zdPrev'), cx = cv.getContext('2d'), box = ov.querySelector('#zdCols');
      const draw = () => { cx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); zdDrawShot(cx, f, base, zdShake(play ? (performance.now() - t0) / 1000 : 0)); };
      const tick = () => { if (!ov.isConnected) return; draw(); raf = requestAnimationFrame(tick); };
      tick();
      ov.querySelector('#zdPlay').addEventListener('click', e => { play = !play; e.target.textContent = play ? '⏸ Dừng lắc' : '▶ Lắc thử'; if (play) t0 = performance.now(); });
      const redo = () => { box.innerHTML = cols(); };
      const move = (rid, lv) => { const r = ppPart(rid); if (!r || (r.zd || 0) === lv) return; zdSet(r, lv); redo(); };
      box.addEventListener('click', e => { const b = e.target.closest('[data-zdm]'); if (!b) return; const c = b.closest('[data-zdr]'), r = ppPart(c.dataset.zdr); move(r.id, clamp((r.zd || 0) + +b.dataset.zdm, -2, 2)); });
      // kéo thẻ (bút, ngón tay, chuột): thả trên cột nào thì về nấc đó
      let drag = null;
      box.addEventListener('pointerdown', e => { if (e.target.closest('[data-zdm]')) return; const c = e.target.closest('[data-zdr]'); if (!c) return; drag = { c, id: c.dataset.zdr, x: e.clientX, y: e.clientY, on: false }; c.setPointerCapture(e.pointerId); });
      box.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.on && Math.hypot(dx, dy) > 6) { drag.on = true; drag.c.classList.add('drag'); } if (drag.on) drag.c.style.transform = `translate(${dx}px,${dy}px)`;
        box.querySelectorAll('.zdCol').forEach(k => k.classList.toggle('hot', drag.on && zdColAt(box, e.clientX) === k)); });
      const end = e => { if (!drag) return; const d = drag; drag = null; d.c.classList.remove('drag'); d.c.style.transform = ''; box.querySelectorAll('.zdCol.hot').forEach(k => k.classList.remove('hot'));
        if (d.on) { const k = zdColAt(box, e.clientX); if (k) move(d.id, +k.dataset.zdc); } };
      box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    },
    buttons: [{ label: '↺ Tất cả về Giữa', value: null, action: () => { lyrRoots().forEach(r => { if (r.zd) delete r.zd; }); scheduleSave(); requestRender(); if (typeof sdPropsSync === 'function') sdPropsSync(); toast('🎥 Mọi layer về nấc Giữa'); } },
      { label: '✓ Xong', value: true, primary: true }] });
  cancelAnimationFrame(raf);
  if (zdAny() && !ppSmoothOn()) toast('Bật 🌊 Phát mượt (bảng Ghép) để thấy độ sâu khi phát và xuất video', 4000);
  else if (zdAny() && !S.frames.some(x => x.cam)) toast('🎥 Độ sâu chỉ thấy khi camera lia/zoom: đặt camera ở tab 🎥 Camera', 4000);
}
// cột gần ngón tay nhất theo chiều ngang
function zdColAt(box, x) {
  let best = null, bd = 1e9;
  box.querySelectorAll('.zdCol').forEach(k => { const b = k.getBoundingClientRect(), d = x < b.left ? b.left - x : x > b.right ? x - b.right : 0; if (d < bd) { bd = d; best = k; } });
  return best;
}
{ const b = $('#zdBtn'); if (b) b.addEventListener('click', () => zdDialog()); }
