/* ===== 🎨 Màu theo bản thể (đợt 2, tính năng 12; như Color Effect của Animate) =====
   Mỗi layer nhân vật / ảnh có hiệu ứng màu riêng ở từng frame: Độ mờ, Độ sáng, Nhuộm màu (màu + mức). Dùng 1 nhân vật cho nhiều
   "vai" khác màu mà không vẽ lại. Dữ liệu nằm trong tư thế của mảnh gốc: f.pp[rootId].ce = { a: 0..1 (độ rõ), br: -1..1
   (tối ↔ sáng), t: '#rrggbb', tk: 0..1 (mức nhuộm) } (thiếu = như cũ), nên keyframe ◆, frame tự chuyển (ppLerpPose / ppPoseAt
   trộn dần), chép frame, undo ppose, lưu dự án + ZIP đều mang theo mà không thêm code. Vẽ (drawPuppet → ceDraw): cả nhân vật vẽ
   vào 1 canvas tạm (nên tay chồng lên thân không lộ chỗ chồng khi mờ), phủ màu source-atop (sáng = trắng, tối = đen, nhuộm =
   màu), rồi đặt lên với độ rõ. Canvas của mảnh KHÔNG bao giờ bị sửa (luật undo snapshot). Sửa ở tab Thuộc tính → nhóm Layer. */
const CE0 = { a: 1, br: 0, t: '#ff3b5c', tk: 0 };
const ceOn = c => !!c && ((c.a != null && c.a < 0.999) || Math.abs(c.br || 0) > 0.001 || (c.tk || 0) > 0.001);
const ceOf = q => ({ ...CE0, ...((q && q.ce) || {}) });
function ceHex(h) { h = String(h || '#000000'); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) || 0); }
// trộn 2 hiệu ứng (frame tự chuyển): undefined khi cả 2 không có
function ceLerp(A, B, t) {
  if (!A && !B) return undefined;
  const a = { ...CE0, ...(A || {}) }, b = { ...CE0, ...(B || {}) };
  // chưa nhuộm thì dùng màu của bên kia, để nhuộm hiện dần chứ không đổi màu giữa chừng
  if (!(a.tk > 0)) a.t = b.t; if (!(b.tk > 0)) b.t = a.t;
  const ca = ceHex(a.t), cb = ceHex(b.t), col = '#' + ca.map((v, i) => Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, '0')).join('');
  return { a: a.a + (b.a - a.a) * t, br: a.br + (b.br - a.br) * t, t: col, tk: a.tk + (b.tk - a.tk) * t };
}
let ceBuf = null;
// vẽ cả nhân vật rid qua hiệu ứng màu: draw(cx) vẽ các mảnh của nó lên cx (cùng phép biến đổi với ctx)
function ceDraw(ctx, c, draw) {
  const cv = ctx.canvas, w = cv.width, h = cv.height;
  if (!w || !h) { draw(ctx); return; }
  if (!ceBuf || ceBuf.width !== w || ceBuf.height !== h) { ceBuf = document.createElement('canvas'); ceBuf.width = w; ceBuf.height = h; }
  const b = ceBuf.getContext('2d');
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, w, h);
  b.setTransform(ctx.getTransform()); b.imageSmoothingEnabled = ctx.imageSmoothingEnabled; b.imageSmoothingQuality = ctx.imageSmoothingQuality || 'low';
  draw(b);
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-atop';
  if (c.tk > 0.001) { b.globalAlpha = clamp(c.tk, 0, 1); b.fillStyle = c.t; b.fillRect(0, 0, w, h); }
  if (Math.abs(c.br) > 0.001) { b.globalAlpha = clamp(Math.abs(c.br), 0, 1); b.fillStyle = c.br > 0 ? '#ffffff' : '#000000'; b.fillRect(0, 0, w, h); }
  b.globalAlpha = 1; b.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= clamp(c.a == null ? 1 : c.a, 0, 1); ctx.drawImage(ceBuf, 0, 0); ctx.restore();
}

/* --- tab Thuộc tính → nhóm Layer: 4 hàng + ↺ (gọi từ props-panel.js) --- */
function ceRows(s, keyOf) {
  const rid = s.rid, f = s.f, key = keyOf(rid);
  const put = fn => (q, v) => { const c = ceOf(q); fn(c, v); if (ceOn(c)) q.ce = c; else delete q.ce; };
  const pn = (k, label, unit, step, get, set) => sdPoseNum(s, rid, k, label, unit, step, 0, q => get(ceOf(q)), put(set), key);
  // một bước hoàn tác cho nút / ô màu
  const step = fn => { const before = ppState(f), q = ppQ(f, rid); const c = ceOf(q); fn(c); if (ceOn(c)) q.ce = c; else delete q.ce; ppMarkKey(f, rid); pushEntry(ppEntry(f, before, ppState(f))); markEdited(f); ppRetween(); ppSyncBar(); updateFrameUI(); requestRender(); };
  const rows = [
    pn('ca', '🎨 Độ rõ', '%', 0.5, c => Math.round(c.a * 100), (c, v) => { c.a = clamp(v, 0, 100) / 100; }),
    pn('cb', '☀ Độ sáng', '%', 0.5, c => Math.round(c.br * 100), (c, v) => { c.br = clamp(v, -100, 100) / 100; }),
    { k: 'ct', label: '🖌 Màu nhuộm', type: 'color', get: () => ceOf((f.pp || {})[rid]).t, set: v => step(c => { c.t = v; if (!(c.tk > 0)) c.tk = 0.5; ceHint(); }) },
    pn('ck', '🖌 Mức nhuộm', '%', 0.5, c => Math.round(c.tk * 100), (c, v) => { c.tk = clamp(v, 0, 100) / 100; })
  ];
  if (ceOn(((f.pp || {})[rid] || {}).ce)) rows.push({ k: 'c0', label: 'Màu gốc', type: 'btn', get: () => false, text: () => '↺ Về màu gốc', run: () => step(c => Object.assign(c, CE0)) });
  return rows;
}
function ceHint() { try { if (localStorage.getItem('fs-hint-ce')) return; localStorage.setItem('fs-hint-ce', '1'); } catch (_) { return; } toast('🎨 Đổi màu ở frame khác rồi bật ◆: các frame ở giữa đổi màu dần (vd. đỏ mặt dần)', 4500); }
