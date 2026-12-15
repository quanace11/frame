/* ===== 💬 Bong bóng thoại + 🏷 Nhãn dán (feature 33 of the roadmap) =====
   Chữ kiểu "Bóng thoại" (t.style === 'bubble') có 4 dáng: t.bk = say 💬 Nói · think 💭 Nghĩ · yell 💥 Hét · whisper 🤫 Thì thầm
   (thiếu = Nói). Bong bóng tự to theo chữ (đo như cũ trong drawTexts) và mặc định "bật ra" (t.an = 'pop') khi tạo mới.
   Đuôi: t.tp = {x, y} mũi đuôi (toạ độ khung, như t.x/t.y); bản cũ chỉ có t.tx/t.ty (dời so với chỗ mặc định) vẫn vẽ đúng.
   🎯 Bám theo: thả mũi đuôi lên 1 mảnh nhân vật thì t.ta = {id, x, y} = điểm trong toạ độ của mảnh đó (ppMats), nên đuôi đi
   theo đầu/miệng ở mọi frame (lúc phát mượt/xuất theo tư thế nội suy ppPoseAt + lip.mv, qua camera của frame vì chữ vẽ
   ngoài camera). Đuôi đổi cho cả đoạn frame cùng id chữ (txRun) → undo tự động (texts trong H_FKEYS).
   Sửa: chữ bong bóng đang chọn có chấm hồng ở mũi đuôi (bbEditDraw trong render), kéo = action 'bbtail' (bbStart/bbMove/bbEnd).
   Hàng #bbRow trên thanh Chữ: 4 dáng [data-bbk] + 🎯 #bbFollow. Nhãn dán: ASSET_CATS.stick (vẽ bằng code, thiết kế gốc, viền
   trắng kiểu sticker) → có trong 🎨 Kho hình và tab Kho. */
const BB = { follow: (() => { try { return localStorage.getItem('fs-bb-follow') !== '0'; } catch (_) { return true; } })() };
const bbOf = t => (t && t.bk) || 'say';
// mặc định cho bong bóng mới: dáng Nói, bật ra
function bbInit(t) { if (t.style !== 'bubble') return t; if (!t.bk) t.bk = 'say'; if (!t.an) t.an = 'pop'; return t; }
// cỡ bong bóng (toạ độ trong của chữ, tâm 0,0)
const bbR = (w, h, s) => ({ rx: w / 2 + s * 0.6, ry: h / 2 + s * 0.45 });
// mũi đuôi trong toạ độ khung (hoặc màn hình xuất khi fi != null, qua camera)
function bbTip(t, f, fi, tIn) {
  if (t.ta && S.pp) {
    const p = ppPart(t.ta.id);
    if (p) {
      let pose;
      if (fi != null && S.ppSmooth) { const lp = ppLipAt(fi, tIn || 0); pose = ppPoseAt(fi, tIn || 0); if (lp && lp.mv) pose = ppApplyMv(pose, lp.mv); }
      else pose = ppPoseFor0(f);
      const off = pose && pose[p.id] && pose[p.id].h, m = ppMats(pose)[p.id];
      if (m && !off) {
        const q = mApply(m, t.ta.x, t.ta.y);
        if (fi == null) return q;
        const cam = camAt(fi, tIn || 0), z = Math.max(1, cam.z || 1), hw = W / (2 * z), hh = H / (2 * z), cx = clamp(cam.x, hw, W - hw), cy = clamp(cam.y, hh, H - hh);
        return { x: W / 2 + (q.x - cx) * z, y: H / 2 + (q.y - cy) * z };
      }
    }
  }
  if (t.tp) return t.tp;
  return null;
}
// vẽ bong bóng (đang ở toạ độ trong của chữ); T0 = phép biến đổi của ctx trước khi dời tới chữ
function bbDraw(ctx, t, w, h, s, f, fi, tIn, T0) {
  const { rx, ry } = bbR(w, h, s), k = bbOf(t), lw = s * (k === 'yell' ? 0.1 : k === 'whisper' ? 0.055 : 0.08);
  let tip = { x: -rx * 0.65 + (t.tx || 0), y: ry * 1.55 + (t.ty || 0) };
  const g = bbTip(t, f, fi, tIn);
  if (g) { const q = ctx.getTransform().inverse().transformPoint(T0.transformPoint(new DOMPoint(g.x, g.y))); tip = { x: q.x, y: q.y }; }
  const inE = (tip.x / rx) ** 2 + (tip.y / ry) ** 2 < 1.15, phi = Math.atan2(tip.y / ry, tip.x / rx);
  const P = new Path2D(), extra = [];
  if (k === 'think') {
    const n = Math.max(8, Math.round((rx + ry) / (s * 0.42))), br = Math.PI * (rx + ry) / n * 0.62;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P.moveTo(rx * 0.9 * Math.cos(a) + br, ry * 0.9 * Math.sin(a)); P.arc(rx * 0.9 * Math.cos(a), ry * 0.9 * Math.sin(a), br, 0, Math.PI * 2); }
    P.ellipse(0, 0, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
    if (!inE) { const e = { x: rx * 1.05 * Math.cos(phi), y: ry * 1.05 * Math.sin(phi) }; [[0.25, 0.32], [0.58, 0.22], [0.9, 0.13]].forEach(([u, r]) => extra.push([e.x + (tip.x - e.x) * u, e.y + (tip.y - e.y) * u, s * r])); }
  } else if (k === 'yell') {
    const n = Math.max(10, Math.round((rx + ry) / (s * 0.35))) * 2, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = i % 2 ? 0.94 : 1.2 + 0.08 * Math.sin(i * 2.3); pts.push([rx * r * Math.cos(a), ry * r * Math.sin(a), a]); }
    if (!inE) { let bi = 0, bd = 9; pts.forEach((q, i) => { if (i % 2) return; const d = Math.abs(Math.atan2(Math.sin(q[2] - phi), Math.cos(q[2] - phi))); if (d < bd) { bd = d; bi = i; } }); pts[bi] = [tip.x, tip.y]; }
    pts.forEach((q, i) => (i ? P.lineTo(q[0], q[1]) : P.moveTo(q[0], q[1]))); P.closePath();
  } else {   // say, whisper
    if (inE) P.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    else { const d = 0.2; P.ellipse(0, 0, rx, ry, 0, phi + d, phi - d + Math.PI * 2); P.lineTo(tip.x, tip.y); P.closePath(); }
  }
  ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#111'; ctx.fillStyle = '#fff';
  if (k === 'whisper') { ctx.setLineDash([s * 0.22, s * 0.16]); ctx.lineWidth = lw; ctx.fill(P); ctx.stroke(P); }
  else { ctx.lineWidth = lw * 2; ctx.stroke(P); for (const [x, y, r] of extra) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); } ctx.fill(P); for (const [x, y, r] of extra) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); } }
  ctx.restore();
}
// mũi đuôi của chữ đang chọn trên khung sửa (toạ độ khung)
function bbEditTip(t, f) {
  const g = bbTip(t, f); if (g) return g;
  const c = makeCanvas(1, 1).getContext('2d'); c.font = fxFont(t.style).replace('{s}', t.size || 90);
  const s = t.size || 90, lines = fxLines(t).map(l => l.toUpperCase()), w = Math.max(...lines.map(l => c.measureText(l).width), 10), h = s * 1.05 * lines.length, { rx, ry } = bbR(w, h, s);
  const lx = -rx * 0.65 + (t.tx || 0), ly = ry * 1.55 + (t.ty || 0), a = (t.rot || 0) * DEG;
  return { x: t.x + lx * Math.cos(a) - ly * Math.sin(a), y: t.y + lx * Math.sin(a) + ly * Math.cos(a) };
}
const bbSel = () => { const f = curFrame(), t = f && (f.texts || []).find(x => x.id === fxSel); return t && t.style === 'bubble' ? t : null; };
function bbEditDraw(c, f) {
  if (S.tool !== 'fx' || playing) return; const t = bbSel(); if (!t) return;
  const q = bbEditTip(t, f), r = 16 * DPR / vs;
  c.save(); c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.fillStyle = t.ta ? '#34c759' : '#ff3b9a'; c.fill(); c.lineWidth = 3 * DPR / vs; c.strokeStyle = '#fff'; c.stroke();
  if (t.ta) { c.fillStyle = '#fff'; c.font = `${14 * DPR / vs}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🎯', q.x, q.y); }
  c.restore();
}
function bbHit(p) { const t = bbSel(); if (!t) return null; const q = bbEditTip(t, curFrame()); return Math.hypot(p.x - q.x, p.y - q.y) <= 28 * DPR / vs ? t : null; }
function bbStart(p, base) { const t = bbHit(p); if (!t) return false; action = { ...base, kind: 'bbtail', tid: t.id, p }; requestRender(); return true; }
function bbSetRun(tid, fn) {
  const [a, b] = txRun(S.cur, tid);
  for (let k = a; k <= b; k++) { const g = S.frames[k], x = (g.texts || []).find(y => y.id === tid); if (x) { fn(x); g.ver++; } }
}
function bbMove(p) { const a = action; a.p = p; bbSetRun(a.tid, x => { x.tp = { x: p.x, y: p.y }; delete x.ta; }); requestRender(); }
function bbEnd() {
  const a = action, f = curFrame(); let hit = null; action = null;
  if (BB.follow && S.pp && S.pp.parts.length) {
    const pose = ppPoseFor0(f), part = ppHit(a.p, pose, true);
    if (part) { const m = ppMats(pose)[part.id], l = mApply(mInv(m), a.p.x, a.p.y); hit = { id: part.id, x: l.x, y: l.y }; }
  }
  bbSetRun(a.tid, x => { x.tp = { x: a.p.x, y: a.p.y }; if (hit) x.ta = { ...hit }; else delete x.ta; });
  if (hit) toast('🎯 Đuôi bám theo nhân vật ở mọi frame của chữ này', 2200);
  scheduleSave(); fxSyncBar(); requestRender();
}
function bbSetKind(k) {
  const t = bbSel(); if (!t) { toast('Chạm chọn 1 bong bóng trước (hoặc bấm ＋ Thêm chữ khi đang chọn Bóng thoại)'); return; }
  bbSetRun(t.id, x => { x.bk = k; }); scheduleSave(); fxSyncBar(); requestRender();
}
function bbSync() {
  const row = document.getElementById('bbRow'); if (!row) return;
  const t = (curFrame().texts || []).find(x => x.id === fxSel), on = t ? t.style === 'bubble' : fxNewStyle === 'bubble';
  row.hidden = !on; if (!on) return;
  row.querySelectorAll('[data-bbk]').forEach(b => { b.classList.toggle('on', !!t && bbOf(t) === b.dataset.bbk); b.disabled = !t; });
  $('#bbFollow').classList.toggle('on', BB.follow);
}
document.querySelectorAll('[data-bbk]').forEach(b => b.addEventListener('click', () => bbSetKind(b.dataset.bbk)));
$('#bbFollow').addEventListener('click', () => { BB.follow = !BB.follow; try { localStorage.setItem('fs-bb-follow', BB.follow ? '1' : '0'); } catch (_) { /* private mode */ } bbSync(); toast(BB.follow ? '🎯 Thả mũi đuôi lên nhân vật thì đuôi bám theo' : 'Đuôi đứng yên chỗ thả'); });

/* --- 🏷 Nhãn dán: vẽ bằng code, viền trắng dày như sticker --- */
function stkLine(x, w) { x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = w; }
// vẽ path 3 lần: viền trắng dày, viền mực, ruột màu
function stkShape(x, path, col, ink = 7) { x.save(); stkLine(x, ink + 16); x.strokeStyle = '#fff'; x.stroke(path); x.fillStyle = col; x.fill(path); stkLine(x, ink); x.strokeStyle = AINK; x.stroke(path); x.restore(); }
function stkStrokes(x, path, col, w) { x.save(); stkLine(x, w + 16); x.strokeStyle = '#fff'; x.stroke(path); stkLine(x, w + 6); x.strokeStyle = AINK; x.stroke(path); stkLine(x, w); x.strokeStyle = col; x.stroke(path); x.restore(); }
function stkGlyph(x, ch, col, size, cx, cy) { x.save(); x.font = `900 ${size}px system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 30; x.strokeStyle = '#fff'; x.strokeText(ch, cx, cy); x.lineWidth = 12; x.strokeStyle = AINK; x.strokeText(ch, cx, cy); x.fillStyle = col; x.fillText(ch, cx, cy); x.restore(); }
const STK_ITEMS = {
  excl: ['❗ Chấm than', x => stkGlyph(x, '!', '#ff3b3b', 190, 100, 108)],
  quest: ['❓ Chấm hỏi', x => stkGlyph(x, '?', '#ffcc22', 180, 100, 108)],
  both: ['⁉ Hỏi + than', x => { stkGlyph(x, '?', '#ffcc22', 150, 72, 108); stkGlyph(x, '!', '#ff3b3b', 160, 136, 104); }],
  anger: ['💢 Gân giận', x => { const P = new Path2D(); for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cx = 100 + sx * 18, cy = 100 + sy * 18; P.moveTo(cx + sx * 50, cy); P.quadraticCurveTo(cx + sx * 8, cy + sy * 8, cx, cy + sy * 50); } stkStrokes(x, P, '#ff2a4a', 16); }],
  sweat: ['💦 Giọt mồ hôi', x => { for (const [cx, cy, r] of [[78, 112, 34], [140, 76, 22], [146, 150, 16]]) { const P = new Path2D(); P.moveTo(cx, cy - r * 1.7); P.bezierCurveTo(cx + r * 0.4, cy - r * 0.9, cx + r, cy - r * 0.2, cx + r, cy + r * 0.3); P.arc(cx, cy + r * 0.3, r, 0, Math.PI); P.bezierCurveTo(cx - r, cy - r * 0.2, cx - r * 0.4, cy - r * 0.9, cx, cy - r * 1.7); stkShape(x, P, '#7fd3ff', 6); } }],
  sparkle: ['✨ Lấp lánh', x => { const star = (cx, cy, r) => { const P = new Path2D(); for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, rr = i % 2 ? r * 0.26 : r; P.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } P.closePath(); stkShape(x, P, '#ffe14d', 6); }; star(82, 92, 58); star(150, 148, 32); star(150, 50, 22); }],
  shock: ['⚡ Giật mình', x => { const P = new Path2D(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r0 = 46, r1 = i % 2 ? 78 : 94; P.moveTo(100 + Math.cos(a) * r0, 100 + Math.sin(a) * r0); P.lineTo(100 + Math.cos(a) * r1, 100 + Math.sin(a) * r1); } stkStrokes(x, P, '#ffe14d', 10); }],
  gloom: ['😰 Sọc tối sầm', x => { const P = new Path2D(); [30, 58, 86, 114, 142, 170].forEach((cx, i) => { P.moveTo(cx, 22); P.lineTo(cx, 120 + (i % 2) * 40); }); stkStrokes(x, P, '#6a5acd', 9); }],
  speed: ['💨 Vệt chạy', x => { const P = new Path2D(); [[20, 50, 170], [44, 84, 186], [12, 118, 160], [52, 152, 182]].forEach(([a, y, b]) => { P.moveTo(a, y); P.quadraticCurveTo((a + b) / 2, y - 10, b, y); }); stkStrokes(x, P, '#ffffff', 10); }],
  dots: ['… Im lặng', x => { for (const cx of [48, 100, 152]) { const P = new Path2D(); P.arc(cx, 108, 18, 0, Math.PI * 2); stkShape(x, P, AINK, 4); } }],
  note: ['🎵 Nốt nhạc', x => { const P = new Path2D(); P.ellipse(72, 148, 26, 19, -0.4, 0, Math.PI * 2); P.ellipse(146, 128, 26, 19, -0.4, 0, Math.PI * 2); stkShape(x, P, AINK, 4); const L = new Path2D(); L.moveTo(94, 144); L.lineTo(94, 46); L.lineTo(168, 28); L.lineTo(168, 124); stkStrokes(x, L, AINK, 9); }],
  heart: ['💗 Tim đập', x => { const P = new Path2D(); const cx = 100, cy = 108, r = 56; P.moveTo(cx, cy + r * 0.9); P.bezierCurveTo(cx - r * 1.6, cy - r * 0.1, cx - r * 0.7, cy - r * 1.3, cx, cy - r * 0.45); P.bezierCurveTo(cx + r * 0.7, cy - r * 1.3, cx + r * 1.6, cy - r * 0.1, cx, cy + r * 0.9); stkShape(x, P, '#ff4d7a', 7); const L = new Path2D(); [[24, 40, 44, 58], [176, 40, 156, 58], [20, 110, 40, 108]].forEach(([a, b, c, d]) => { L.moveTo(a, b); L.lineTo(c, d); }); stkStrokes(x, L, '#ff4d7a', 7); }]
};
ASSET_CATS.stick = { name: '🏷 Nhãn dán', w: 200, h: 200, rel: 0.4, at: 0.1, items: STK_ITEMS, sets: {} };
