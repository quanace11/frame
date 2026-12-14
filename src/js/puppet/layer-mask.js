/* ===== 🎭 Mặt nạ layer (Moho: masking) =====
   p.clipTo = id (qua ppPartMeta, 🧍 Kho đổi id theo, undo tự động vì sửa field của mảnh + scheduleSave):
   - trên mảnh gốc: cả layer chỉ hiện bên trong hình của layer kia (bóng đổ trên thân, hoa văn trên áo);
   - trên mảnh con: mảnh chỉ hiện bên trong 1 mảnh khác của cùng nhân vật (con ngươi trong lòng trắng mắt).
   drawPuppet vẽ phần bị che vào canvas tạm rồi `destination-in` với hình của mảnh/layer đích (lmDraw). Đích ẩn = không hiện. */
var lmBusy = new Set();   // var: drawPuppet (puppet.js) reads it
const LM_POOL = [];
let lmDepth = 0;
function lmBuf(w, h) {
  let b = LM_POOL[lmDepth]; if (!b) { const c = document.createElement('canvas'); b = LM_POOL[lmDepth] = { c, x: c.getContext('2d') }; }
  if (b.c.width !== w || b.c.height !== h) { b.c.width = w; b.c.height = h; }
  lmDepth++; return b;
}
// draw(cx) = what shows, mask(cx) = the shape it shows inside; both in the same coordinates as ctx
function lmDraw(ctx, draw, mask) {
  const w = ctx.canvas.width, h = ctx.canvas.height, T = ctx.getTransform(), d0 = lmDepth;
  try {
    const a = lmBuf(w, h), m = lmBuf(w, h);
    for (const b of [a, m]) { b.x.setTransform(1, 0, 0, 1, 0, 0); b.x.globalAlpha = 1; b.x.globalCompositeOperation = 'source-over'; b.x.clearRect(0, 0, w, h); b.x.setTransform(T); }
    draw(a.x); mask(m.x);
    a.x.setTransform(1, 0, 0, 1, 0, 0); a.x.globalAlpha = 1; a.x.globalCompositeOperation = 'destination-in'; a.x.drawImage(m.c, 0, 0); a.x.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(a.c, 0, 0); ctx.restore();
  } finally { lmDepth = d0; }
}
const lmName = q => (q.parent ? q.name || PP_ROLES[q.role] || q.role || 'Mảnh' : lyrName(q));
// what a part / layer can be masked by: layers → other layers; parts → other parts of the same character
function lmChoices(p) {
  if (!p.parent) return lyrOrder().filter(r => r.id !== p.id);
  const rid = ppCharOf(p) || p.id; return lyrParts(rid).filter(q => q.id !== p.id && q.c);
}
function lmSet(p, id) {
  const t = id && ppPart(id);
  p.clipTo = t && t.id !== p.id ? t.id : null; if (!p.clipTo) delete p.clipTo;
  S.frames.forEach(f => { f.ver++; queueThumbFor(f); }); scheduleSave(); requestRender(); lyrSync(true);
  if (typeof sdPropsSync === 'function') sdPropsSync();
  toast(t ? `🎭 "${lmName(p)}" chỉ hiện bên trong "${lmName(t)}"` : `🎭 "${lmName(p)}" hiện bình thường`, 2200);
}
// 🗂 Layer: 🎭 on a row = only inside the layer right behind it (chạm lần nữa = bỏ)
function lmToggleLayer(rid) {
  const r = ppPart(rid); if (!r) return;
  if (r.clipTo) { lmSet(r, null); return; }
  const o = lyrOrder(), i = o.findIndex(x => x.id === rid), t = o[i + 1];
  if (!t) { toast('Kéo layer này lên trên layer muốn làm khung (mặt nạ) rồi bấm 🎭 lần nữa', 3500); return; }
  lmSet(r, t.id);
}
function lmRowBtn(r) {
  const t = r.clipTo && ppPart(r.clipTo);
  return `<button class="lmask${t ? ' on' : ''}" data-lrm="${r.id}" title="${t ? 'Đang chỉ hiện bên trong ' + String(lmName(t)).replace(/"/g, '') + '. Chạm = bỏ' : 'Chỉ hiện bên trong layer ngay dưới'}">🎭</button>`;
}
{ const l = $('#lyrList'); if (l) l.addEventListener('click', e => { const b = e.target.closest('[data-lrm]'); if (!b) return; e.stopPropagation(); lmToggleLayer(b.dataset.lrm); }, true); }
// Thuộc tính
function lmRows(s) {
  const p = s.p; if (!p) return [];
  const ch = lmChoices(p); if (!ch.length && !p.clipTo) return [];
  return [{ k: 'lm', label: '🎭 Chỉ hiện trong', type: 'select', opts: [['', 'Không (hiện bình thường)'], ...ch.map(q => [q.id, lmName(q)])], get: () => p.clipTo || '', set: v => lmSet(p, v) }];
}
