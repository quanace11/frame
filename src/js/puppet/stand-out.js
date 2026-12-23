/* ===== 🌑 Bóng dưới chân + ⬜ Viền quanh nhân vật (đợt 5, tính năng 47) =====
   Nhân vật "đứng" trên nền thay vì trôi, và nổi bật trên nền rối (kiểu nhãn dán viền trắng của Shorts).
   Dữ liệu = lớp phủ của frame f.lip.nb = { rootId: { sd: {o đậm 0..1, w rộng 0.3..2, gy vạch đất (toạ độ khung)}, ol: {c màu, w px} } }
   (như lip.mv / lip.jg: tween không xoá, chép frame / undo / lưu / ZIP đi theo `lip`). Bật / đổi ở tab Thuộc tính → nhóm Layer
   (`nbRows`): áp cho cả CẢNH đang xem (`nbScene`), 1 bước undo (`ppSnapStep`).
   Vẽ (drawPuppet → `nbDraw` trước mảnh đầu tiên của nhân vật): bóng = elip mờ (gradient tròn, KHÔNG dùng ctx.filter) ở vạch đất,
   giữa theo bề ngang nhân vật, nhỏ + nhạt dần khi điểm thấp nhất của nhân vật rời vạch đất (nhảy). Viền = vẽ cả nhân vật ra
   canvas tạm (đúng phép biến đổi màn hình / xuất), vẽ chồng lệch theo vòng tròn để làm dày, tô 1 màu (`source-in`), đặt phía
   sau; cache theo tư thế (`NB_CACHE`). Kéo vạch đất: chấm ⇕ ở ⬚ Cả nhóm (`nbGroundHit`, action `ppground`). */
const NB_SD0 = { o: 0.45, w: 1 }, NB_OL0 = { c: '#ffffff', w: 8 };
const NB_CACHE = new Map();
const nbOf = (lip, rid) => (lip && lip.nb && lip.nb[rid]) || null;
// khung của nhân vật trên khung hình (toạ độ khung), từ ma trận đã tính của drawPuppet
function nbBox(ids, pose, M) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const id of ids) {
    const p = ppPart(id), m = M[id]; if (!p || !p.c || !m) continue;
    const q = pose && pose[id]; if (q && (q.h || q.ph)) continue;
    const im = ppImg(p, q);
    for (const [x, y] of [[im.x, im.y], [im.x + im.c.width, im.y], [im.x, im.y + im.c.height], [im.x + im.c.width, im.y + im.c.height]]) {
      const l = mApply(m, x, y); x0 = Math.min(x0, l.x); y0 = Math.min(y0, l.y); x1 = Math.max(x1, l.x); y1 = Math.max(y1, l.y);
    }
  }
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}
function nbShadow(ctx, b, sd) {
  const gy = sd.gy == null ? b.y1 : sd.gy, up = Math.max(0, gy - b.y1), H = S.H || 1920;
  const k = 1 / (1 + 3 * up / H), rx = Math.max(4, (b.x1 - b.x0) * 0.42 * clamp(sd.w == null ? 1 : sd.w, 0.2, 3) * k), ry = rx * 0.17;
  const a = clamp(sd.o == null ? NB_SD0.o : sd.o, 0, 1) * k * k; if (a < 0.01) return;
  ctx.save(); ctx.translate((b.x0 + b.x1) / 2, gy); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function nbOutline(ctx, b, ol, key, draw) {
  const T = ctx.getTransform(), sc = Math.hypot(T.a, T.b) || 1, r = Math.max(1, (ol.w == null ? NB_OL0.w : ol.w) * sc), cv = ctx.canvas;
  let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
  for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) { const X = T.a * x + T.c * y + T.e, Y = T.b * x + T.d * y + T.f; X0 = Math.min(X0, X); Y0 = Math.min(Y0, Y); X1 = Math.max(X1, X); Y1 = Math.max(Y1, Y); }
  const pad = Math.ceil(r + 2), bx = Math.max(0, Math.floor(X0 - pad)), by = Math.max(0, Math.floor(Y0 - pad));
  const bw = Math.min(cv.width, Math.ceil(X1 + pad)) - bx, bh = Math.min(cv.height, Math.ceil(Y1 + pad)) - by;
  if (bw < 2 || bh < 2) return;
  const k = key + '|' + [T.a, T.b, T.c, T.d, T.e, T.f].map(v => v.toFixed(3)).join(',') + '|' + bx + ',' + by + ',' + bw + ',' + bh + '|' + ol.c + r.toFixed(2);
  let o = NB_CACHE.get(k);
  if (!o) {
    const s = document.createElement('canvas'); s.width = bw; s.height = bh; const sx = s.getContext('2d');
    sx.setTransform(1, 0, 0, 1, -bx, -by); sx.transform(T.a, T.b, T.c, T.d, T.e, T.f); draw(sx);
    o = document.createElement('canvas'); o.width = bw; o.height = bh; const ox = o.getContext('2d');
    const rings = r > 4 ? [r, r * 0.55] : [r];
    for (const rr of rings) { const n = clamp(Math.round(rr * 1.6), 10, 32); for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; ox.drawImage(s, Math.cos(t) * rr, Math.sin(t) * rr); } }
    ox.drawImage(s, 0, 0); ox.globalCompositeOperation = 'source-in'; ox.fillStyle = ol.c || NB_OL0.c; ox.fillRect(0, 0, bw, bh);
    NB_CACHE.set(k, o); if (NB_CACHE.size > 30) NB_CACHE.delete(NB_CACHE.keys().next().value);
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(o, bx, by); ctx.restore();
}
// gọi từ drawPuppet ngay trước mảnh đầu tiên của nhân vật rid; draw(cx) vẽ cả nhân vật lên cx
function nbDraw(ctx, rid, ids, pose, M, lip, draw) {
  const n = nbOf(lip, rid); if (!n || (!n.sd && !n.ol)) return;
  const b = nbBox(ids, pose, M); if (!b) return;
  if (n.sd) nbShadow(ctx, b, n.sd);
  if (n.ol) {
    const key = rid + JSON.stringify(ids.map(id => [M[id] && M[id].map(v => Math.round(v * 100)), pose && pose[id]])) + (jgClock == null ? '' : jgClock.toFixed(3)) + (dynAt ? JSON.stringify(dynAt) : '') + (alClock ? JSON.stringify(alClock) : '');
    nbOutline(ctx, b, n.ol, key, draw);
  }
}
/* --- cả cảnh đang xem --- */
function nbScene() { const s = sceneList().find(x => S.cur >= x.a && S.cur <= x.b) || { a: 0, b: S.frames.length - 1 }; return S.frames.slice(s.a, s.b + 1); }
function nbPut(frames, rid, fn) {
  for (const f of frames) {
    const lip = { ...(f.lip || {}) }, all = { ...(lip.nb || {}) }, o = fn(all[rid] ? { ...all[rid] } : {});
    if (o && (o.sd || o.ol)) all[rid] = o; else delete all[rid];
    if (Object.keys(all).length) lip.nb = all; else delete lip.nb;
    f.lip = Object.keys(lip).length ? lip : null; f.ver++; f.playKey = '';
  }
}
const nbSave = frames => frames.map(f => [f, f.lip]);
const nbBack = sv => sv.forEach(([f, l]) => { f.lip = l; f.ver++; f.playKey = ''; });
function nbStep(rid, fn) { const fr = nbScene(); return ppSnapStep(() => { nbPut(fr, rid, fn); fr.forEach(queueThumbFor); }); }
function nbGroundOf(f, rid) {
  const pose = ppPoseFor(f), M = ppMats(pose), b = nbBox(lyrParts(rid).map(p => p.id), pose, M); return b;
}
function nbToggle(rid, k) {
  const f = curFrame(), on = !!(nbOf(f.lip, rid) || {})[k], b = nbGroundOf(f, rid);
  return nbStep(rid, o => { if (on) delete o[k]; else o[k] = k === 'sd' ? { ...NB_SD0, gy: b ? Math.round(b.y1) : S.H * 0.9 } : { ...NB_OL0 }; return o; });
}
function nbRows(s) {
  const rid = s.rid, f = s.f, n = nbOf(f.lip, rid) || {}, rows = [];
  const num = (k, label, unit, step, min, max, get, put) => ({ k, label, type: 'num', unit, step, dec: 0, min, max, get: () => get(nbOf(f.lip, rid) || {}),
    begin: () => ({ fr: nbScene(), sv: nbSave(nbScene()) }),
    live: (c, v) => { nbPut(c.fr, rid, o => (put(o, v), o)); requestRender(); },
    commit: (c, v) => { nbBack(c.sv); nbStep(rid, o => (put(o, v), o)); } });
  rows.push({ k: 'nbs', label: '🌑 Bóng dưới chân', type: 'btn', get: () => !!n.sd, on: !!n.sd, text: () => (n.sd ? '✓ Bật (chạm = tắt)' : 'Bật cho cảnh này'), run: () => nbToggle(rid, 'sd') });
  if (n.sd) {
    rows.push(num('nbo', '  Đậm', '%', 0.5, 5, 100, o => Math.round(((o.sd || {}).o == null ? NB_SD0.o : o.sd.o) * 100), (o, v) => { o.sd = { ...NB_SD0, ...(o.sd || {}), o: clamp(v, 5, 100) / 100 }; }));
    rows.push(num('nbw', '  Rộng', '%', 0.5, 30, 200, o => Math.round(((o.sd || {}).w == null ? 1 : o.sd.w) * 100), (o, v) => { o.sd = { ...NB_SD0, ...(o.sd || {}), w: clamp(v, 30, 200) / 100 }; }));
  }
  rows.push({ k: 'nbl', label: '⬜ Viền quanh', type: 'btn', get: () => !!n.ol, on: !!n.ol, text: () => (n.ol ? '✓ Bật (chạm = tắt)' : 'Bật cho cảnh này'), run: () => nbToggle(rid, 'ol') });
  if (n.ol) {
    rows.push({ k: 'nbc', label: '  Màu viền', type: 'color', get: () => n.ol.c || NB_OL0.c, set: v => nbStep(rid, o => { o.ol = { ...NB_OL0, ...(o.ol || {}), c: v }; return o; }) });
    rows.push(num('nbt', '  Độ dày', 'px', 0.2, 1, 60, o => Math.round((o.ol || {}).w == null ? NB_OL0.w : o.ol.w), (o, v) => { o.ol = { ...NB_OL0, ...(o.ol || {}), w: clamp(Math.round(v), 1, 60) }; }));
  }
  return rows;
}
/* --- ⇕ kéo vạch đất trên khung (⬚ Cả nhóm, layer đang chọn có bóng) --- */
function nbGround(f) {
  const sel = ppDrag === 'box' && ppPart(ppSel), rid = sel && (ppCharOf(sel) || sel.id), n = rid && nbOf(f.lip, rid);
  if (!n || !n.sd) return null;
  const b = nbGroundOf(f, rid); if (!b) return null;
  const gy = n.sd.gy == null ? b.y1 : n.sd.gy, w = (b.x1 - b.x0) * 0.75;
  return { rid, gy, xa: (b.x0 + b.x1) / 2 - w, xb: (b.x0 + b.x1) / 2 + w };
}
function nbGroundHit(p, f) { const g = nbGround(f); return g && Math.hypot(p.x - g.xb, p.y - g.gy) <= 26 * DPR / vs ? g : null; }
function nbGroundDraw(c, f, px) {
  const g = nbGround(f); if (!g) return;
  c.save(); c.setLineDash([10 * px, 7 * px]); c.lineWidth = 2 * px; c.strokeStyle = '#ffd400';
  c.beginPath(); c.moveTo(g.xa, g.gy); c.lineTo(g.xb, g.gy); c.stroke(); c.setLineDash([]);
  c.beginPath(); c.arc(g.xb, g.gy, 13 * px, 0, Math.PI * 2); c.fillStyle = '#ffd400'; c.fill(); c.lineWidth = 2 * px; c.strokeStyle = '#222'; c.stroke();
  c.fillStyle = '#222'; c.font = `bold ${16 * px}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('⇕', g.xb, g.gy + px); c.restore();
}
function nbGroundStart(p, base, f) {
  const g = nbGroundHit(p, f); if (!g) return false;
  const fr = nbScene(); action = { ...base, kind: 'ppground', rid: g.rid, fr, sv: nbSave(fr), y0: g.gy, p0: p.y }; return true;
}
function nbGroundMove(a, p) { const gy = Math.round(a.y0 + p.y - a.p0); a.gy = gy; nbPut(a.fr, a.rid, o => { o.sd = { ...NB_SD0, ...(o.sd || {}), gy }; return o; }); requestRender(); }
function nbGroundEnd(a) { if (a.gy == null) return; const gy = a.gy; nbBack(a.sv); nbStep(a.rid, o => { o.sd = { ...NB_SD0, ...(o.sd || {}), gy }; return o; }); toast('🌑 Đã dời vạch đất cho cả cảnh', 1500); }
