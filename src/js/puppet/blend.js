/* ===== 🔀 Kiểu hoà trộn của layer (như Blend mode của Animate / Photoshop) =====
   Mảnh gốc có p.bl = tên kiểu trong BL_MODES (thiếu = Bình thường), lưu qua ppPartMeta nên đi theo dự án, ZIP, 🧍 Kho, 📮,
   undo tự động (histPartCopy). Vẽ (drawPuppet): cả layer vẽ vào 1 canvas tạm (tay chồng lên thân không bị "nhân" 2 lần),
   rồi đặt lên những gì đã vẽ bên dưới bằng globalCompositeOperation của kiểu đó. Canvas của mảnh KHÔNG bao giờ bị sửa.
   Sửa ở tab Thuộc tính → nhóm Layer, hàng 🔀 Hoà trộn. */
const BL_MODES = {
  multiply: 'Nhân (tối hơn)', screen: 'Sáng lên', overlay: 'Phủ', darken: 'Tối hơn', lighten: 'Sáng hơn',
  'color-dodge': 'Rọi sáng', 'hard-light': 'Ánh sáng gắt', 'soft-light': 'Ánh sáng dịu', difference: 'Đảo màu',
  hue: 'Sắc màu', color: 'Màu', luminosity: 'Độ sáng',
};
const blOf = p => (p && p.bl && BL_MODES[p.bl] ? p.bl : null);
const BL_POOL = [];
let blDepth = 0;
// vẽ draw(cx) (cùng phép biến đổi với ctx) vào canvas tạm rồi đặt lên ctx bằng kiểu mode
function blDraw(ctx, mode, draw) {
  const cv = ctx.canvas, w = cv.width, h = cv.height;
  if (!w || !h) { draw(ctx); return; }
  let b = BL_POOL[blDepth];
  if (!b || b.width !== w || b.height !== h) { b = BL_POOL[blDepth] = document.createElement('canvas'); b.width = w; b.height = h; }
  const x = b.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h);
  x.setTransform(ctx.getTransform()); x.imageSmoothingEnabled = ctx.imageSmoothingEnabled; x.imageSmoothingQuality = ctx.imageSmoothingQuality || 'low';
  blDepth++; try { draw(x); } finally { blDepth--; }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = mode; ctx.drawImage(b, 0, 0); ctx.restore();
}
function blSet(p, v) {
  if (!p || p.parent) return;
  if (v && BL_MODES[v]) p.bl = v; else delete p.bl;
  S.frames.forEach(f => { f.ver++; queueThumbFor(f); }); scheduleSave(); requestRender();
  if (typeof sdPropsSync === 'function') sdPropsSync();
  toast(`🔀 ${lyrName(p)}: ${v && BL_MODES[v] ? BL_MODES[v] : 'Bình thường'}`, 1800);
}
/* --- tab Thuộc tính → nhóm Layer (gọi từ props-panel.js) --- */
function blRows(s) {
  const r = s.p; if (!r || r.parent) return [];
  return [{ k: 'bl', label: '🔀 Hoà trộn', type: 'select', opts: [['', 'Bình thường'], ...Object.entries(BL_MODES)], get: () => r.bl || '', set: v => blSet(r, v) }];
}
