/* ===== 💨 Vệt chuyển động cho mọi mảnh / layer (đợt 6, tính năng 48) =====
   Tay vung, chân đá, nhân vật lao đi có vệt kiểu hoạt hình. Mỗi mảnh (cả mảnh gốc = cả layer ảnh) có thể có
   p.mt = { k: 'lines' (Vạch tốc độ) | 'ghost' (Bóng mờ kéo dài) | 'blur' (Nhoè theo hướng), L: độ dài 0.3..3, any: 1 = hiện cả khi chậm }
   (lưu qua ppPartMeta, object mới mỗi lần đổi → undo tự động). Tốc độ = chỗ giữa hình mảnh ở frame trước so với frame này
   (`mtPrevMats`: tư thế frame i−1 + lip.mv, phát mượt thì `ppPoseAt(i−1, tIn)`), dưới ngưỡng `MT_MIN` thì không vẽ, đầu cảnh
   thì không vẽ — tính thuần từ dữ liệu frame nên tua và xuất ra như nhau. Vẽ trong drawPuppet → drawOne (`mtDraw`, phía sau mảnh).
   Bật ở tab Thuộc tính (nhóm Layer / Mảnh, `mtRows`). Khác 💨 Nhoè chuyển động khi xuất (motion-blur.js, cả khung). */
const MT_KINDS = { lines: '〰 Vạch tốc độ', ghost: '👻 Bóng mờ kéo dài', blur: '💨 Nhoè theo hướng' };
const MT_MIN = 0.012;   // × chiều cao khung mỗi frame: chậm hơn thì không có vệt (trừ khi any)
let mtCache = null;   // { pose0, M } của frame trước cho lần vẽ đang chạy
function mtPrevMats(pose0) {
  if (mtCache && mtCache.pose0 === pose0) return mtCache.M;
  let M = null; const w = dynWhen(pose0);
  if (w && w.i > 0 && !S.frames[w.i].scene) {
    const j = w.i - 1, f = S.frames[j];
    let P = dynAt ? ppPoseAt(j, Math.min(w.tIn || 0, Math.max(1, f.dur) / 1000), false) : f.pp;
    const lp = dynAt ? ppLipAt(j, w.tIn || 0) : f.lip;
    if (lp && lp.mv) P = ppApplyMv(P, lp.mv);
    if (lp && lp.off) P = ppApplyOff(P, lp.off);
    M = { M: ppMats(P), P };
  }
  mtCache = { pose0, M }; return M;
}
const mtLerpM = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
// vẽ vệt của mảnh p (hình im, ma trận M1) lên cx, phía sau mảnh
function mtDraw(cx, p, im, M1, pose0) {
  const o = p.mt; if (!o || !MT_KINDS[o.k] || !im || !im.c) return;
  const pm = mtPrevMats(pose0); if (!pm) return;
  const q0 = pm.P && pm.P[p.id]; if (q0 && q0.h) return;
  const M0 = pm.M[p.id]; if (!M0) return;
  const cxI = im.x + im.c.width / 2, cyI = im.y + im.c.height / 2, c1 = mApply(M1, cxI, cyI), c0 = mApply(M0, cxI, cyI);
  const dx = c1.x - c0.x, dy = c1.y - c0.y, d = Math.hypot(dx, dy), H0 = S.H || 1920;
  if (d < (o.any ? 2 : MT_MIN * H0)) return;
  const L = clamp(o.L == null ? 1 : o.L, 0.3, 3), sp = Math.min(1, d / (MT_MIN * H0 * 4));   // nhanh hơn = vệt đậm hơn
  cx.save();
  if (o.k === 'ghost' || o.k === 'blur') {
    const n = o.k === 'ghost' ? 4 : 9;
    for (let s = n; s >= 1; s--) {
      const t = 1 - s / n * L;   // t < 0 = kéo dài ra sau chỗ của frame trước
      cx.save(); cx.globalAlpha *= o.k === 'ghost' ? (0.38 * (1 - s / (n + 1))) * (0.5 + 0.5 * sp) : 0.16 * (0.5 + 0.5 * sp);
      cx.transform(...mtLerpM(M0, M1, t)); cx.drawImage(im.c, im.x, im.y); cx.restore();
    }
  } else {   // 〰 vạch tốc độ: các vạch song song hướng đi, từ mép sau của mảnh kéo ra sau
    const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
    let lo = Infinity, hi = -Infinity, back = Infinity;
    for (const [x, y] of [[im.x, im.y], [im.x + im.c.width, im.y], [im.x, im.y + im.c.height], [im.x + im.c.width, im.y + im.c.height]]) {
      const w = mApply(M1, x, y), a = (w.x - c1.x) * nx + (w.y - c1.y) * ny, b = (w.x - c1.x) * ux + (w.y - c1.y) * uy;
      lo = Math.min(lo, a); hi = Math.max(hi, a); back = Math.min(back, b);
    }
    const len = d * 1.6 * L, k = 5, wd = Math.max(2, (hi - lo) * 0.04);
    cx.lineCap = 'round';
    for (let i = 0; i < k; i++) {
      const a = lo + (hi - lo) * (0.15 + 0.7 * i / (k - 1)), wob = ((i * 37) % 7) / 7;   // vạch dài ngắn khác nhau, cố định (không nhấp nháy)
      const sx = c1.x + nx * a + ux * back * (0.6 + 0.3 * wob), sy = c1.y + ny * a + uy * back * (0.6 + 0.3 * wob), l = len * (0.6 + 0.4 * wob);
      const g = cx.createLinearGradient(sx, sy, sx - ux * l, sy - uy * l);
      g.addColorStop(0, `rgba(255,255,255,${0.85 * (0.5 + 0.5 * sp)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      cx.strokeStyle = 'rgba(30,30,40,' + (0.35 * (0.5 + 0.5 * sp)) + ')'; cx.lineWidth = wd + 3;
      cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(sx - ux * l * 0.8, sy - uy * l * 0.8); cx.stroke();
      cx.strokeStyle = g; cx.lineWidth = wd; cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(sx - ux * l, sy - uy * l); cx.stroke();
    }
  }
  cx.restore();
}
/* --- tab Thuộc tính: hàng 💨 Vệt (gọi từ props-panel.js) --- */
function mtSet(p, fn) {
  const o = { k: 'lines', L: 1, ...(p.mt || {}) }; fn(o);
  p.mt = o.k ? o : null; if (!p.mt) delete p.mt;
  mtCache = null; S.frames.forEach(f => { f.ver++; f.playKey = ''; }); scheduleSave(); requestRender(); sdPropsSync(true);
}
function mtRows(s) {
  const p = s.p, o = p.mt, rows = [];
  rows.push({ k: 'mt', label: '💨 Vệt', type: 'select', opts: [['', '— không —'], ...Object.entries(MT_KINDS)], get: () => (p.mt && p.mt.k) || '',
    set: v => { mtSet(p, x => { x.k = v || null; }); if (v) mtHint(); } });
  if (o) {
    rows.push({ k: 'mtl', label: '  Độ dài vệt', type: 'num', unit: '%', step: 0.5, dec: 0, min: 30, max: 300, get: () => Math.round((p.mt ? p.mt.L : 1) * 100),
      begin: () => ({ o0: p.mt }), live: (c, v) => { p.mt = { ...c.o0, L: clamp(v, 30, 300) / 100 }; mtCache = null; S.frames.forEach(f => f.ver++); requestRender(); },
      commit: (c, v) => { p.mt = c.o0; mtSet(p, x => { x.L = clamp(v, 30, 300) / 100; }); } });
    rows.push({ k: 'mta', label: '  Khi nào hiện', type: 'btn', get: () => !o.any, on: !o.any, text: () => (o.any ? 'Luôn hiện khi di chuyển' : '✓ Chỉ khi chuyển động nhanh'), run: () => mtSet(p, x => { x.any = x.any ? null : 1; if (!x.any) delete x.any; }) });
  }
  return rows;
}
function mtHint() { try { if (localStorage.getItem('fs-hint-mt')) return; localStorage.setItem('fs-hint-mt', '1'); } catch (_) { return; } toast('💨 Vệt hiện ở frame mà mảnh này di chuyển nhanh so với frame trước (▶ Phát để xem)', 4000); }
