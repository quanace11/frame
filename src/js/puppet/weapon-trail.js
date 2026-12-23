/* ===== ⚔ Vệt gậy và kiếm (Frame VL A5) =====
   Mảnh gốc của đạo cụ (hoặc layer bất kỳ) có `p.wt = {a: [u, v], b: [u, v], c, L, o, on}` (qua ppPartMeta, object mới mỗi lần
   đổi → undo tự động): a = gốc vệt, b = mũi (0..1 theo hình mảnh), c = màu, L = độ dài (giây phim), o = độ rõ, on = bật.
   Vệt = dải quét giữa 2 đầu qua thời gian (không theo tâm mảnh) nên gậy xoay quanh tâm đứng yên vẫn có vệt. Đầu vệt = đúng
   ma trận đang vẽ (mũi cách đầu vệt 0 px); phía sau lấy mẫu mỗi `WT_DT` giây phim lùi về `L` giây: tư thế lúc đó
   (`wtPoseAt` = ppPoseAt + ppLipAt + ẩn + 🏟 stgTag + 🎥 zdApply) rồi ppMats. Dừng (không kéo vệt qua) khi: sang cảnh khác
   (`sceneList`), người cầm khác (🥢 `tgh` / 🎯 `p.tg` / `tgo`: đổi tay, buông), đạo cụ bị ẩn. Tính thuần từ dữ liệu theo thời
   gian nên tua tới, tua ngược, phát và xuất ra như nhau; mẫu nhớ trong `WT_MEMO` theo (id, ô thời gian), xoá khi phim đổi.
   Vẽ trong drawPuppet → drawOne phía sau mảnh (`wtDraw`). Chỉnh: Thuộc tính → Layer `wt` → `wtDialog` (chạm 2 đầu trên hình
   đạo cụ, màu, độ dài, độ rõ, tắt), Menu → Nhân vật `wtrail`, 🔎. ===== */
const WT_DT = 1 / 60, WT_LENS = [[0.08, 'Ngắn'], [0.16, 'Vừa'], [0.3, 'Dài']], WT_MAX = 0.6;
const WT_MEMO = new Map(); let wtSigNow = '';
const wtOn = p => !!(p && p.wt && p.wt.on && p.c);
// 2 đầu mặc định: mũi = điểm có hình xa chỗ cầm nhất theo trục đạo cụ, gốc vệt = 45% từ chỗ cầm tới mũi
// có 2 mốc chuôi / mũi (blade-contact.js) thì vệt theo đúng mũi đó
function wtGuess(p) {
  const m = prOf(p) || { g: { x: 0.5, y: 0.9 }, a: -90 }, w = p.c.width, h = p.c.height, ax = (m.a ?? -90) * DEG, ux = Math.cos(ax), uy = Math.sin(ax);
  const g = { x: m.g.x * w, y: m.g.y * h }, d = p.c.getContext('2d').getImageData(0, 0, w, h).data;
  let best = -Infinity, tip = { x: g.x + ux * h * 0.4, y: g.y + uy * h * 0.4 };
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { if (d[(y * w + x) * 4 + 3] < 40) continue; const s = (x - g.x) * ux + (y - g.y) * uy; if (s > best) { best = s; tip = { x, y }; } }
  if (m.t) tip = { x: m.t.x * w, y: m.t.y * h };
  const a = { x: g.x + (tip.x - g.x) * 0.45, y: g.y + (tip.y - g.y) * 0.45 };
  return { a: [a.x / w, a.y / h], b: [tip.x / w, tip.y / h] };
}
const wtLocal = (p, uv) => ({ x: p.ox + uv[0] * p.c.width, y: p.oy + uv[1] * p.c.height });
// người cầm lúc đó (chuỗi so sánh): đổi = vệt dừng
function wtHolderKey(p, P) {
  const q = P && P[p.id]; if (q && q.tgo) return '-';
  if (q && q.tgh) return 'h' + q.tgh.id + (q.tgh.bk ? 'b' : '');
  return p.tg ? 't' + p.tg.id : '-';
}
// tư thế đầy đủ ở giây phim T: {P, i, M}
function wtPoseAt(T, fst) {
  const n = S.frames.length; let i = 0;
  while (i < n - 1 && T >= fst[i + 1]) i++;
  const f = S.frames[i], tIn = clamp(T - fst[i], 0, Math.max(1, f.dur) / 1000);
  let P = ppPoseAt(i, tIn, false) || {}; const lp = ppLipAt(i, tIn);
  if (lp && lp.mv) P = ppApplyMv(P, lp.mv);
  if (f.lip && f.lip.off) P = ppApplyOff(P, f.lip.off);
  P = stgTag(P === f.pp ? { ...P } : P, f.lip);
  const M = ppMats(P); if (zdCam) zdApply(M);
  return { P, i, M };
}
// dấu của mọi thứ làm đổi tư thế theo thời gian (dáng sửa tại chỗ không đổi f.ver, nên lấy cả dữ liệu dáng): đổi thì mẫu nhớ xoá
const wtSig = () => JSON.stringify([S.frames.map(f => [f.id, f.dur, f.pp, f.lip, f.ppKey, f.ppK, f.ppE, f.ppEase, f.cam]), S.pp ? S.pp.parts.map(p => [p.id, p.parent, p.px, p.py, p.ox, p.oy, p.tg, p.zd, p.lh]) : 0], (k, x) => (x && typeof x === 'object' && (typeof x.getContext === 'function' || ArrayBuffer.isView(x)) ? 0 : x));
const wtShown = (p, P, i) => { const q = P && P[p.id]; return !(q && q.h) && !(p.lh) && !(S.frames[i].lip && S.frames[i].lip.off && S.frames[i].lip.off[p.id]); };
// mẫu vệt của layer p lúc giây T (M = ma trận đang vẽ, P0 = tư thế đang vẽ): [{a, b}] từ đầu (mới) về đuôi (cũ)
function wtSamples(p, T, M, P0, iNow) {
  if (!wtOn(p) || !M[p.id]) return null;
  const o = p.wt, L = clamp(o.L || 0.16, 0.02, WT_MAX), fst = frameStartTimes(), sig = wtSig();
  if (sig !== wtSigNow) { WT_MEMO.clear(); wtSigNow = sig; }
  const A = wtLocal(p, o.a), B = wtLocal(p, o.b), key0 = wtHolderKey(p, P0);
  const scenes = sceneList ? sceneList() : [{ a: 0 }], sc = scenes.filter(s => s.a <= iNow).pop(), s0 = sc ? fst[sc.a] : 0;
  const out = [{ a: mApply(M[p.id], A.x, A.y), b: mApply(M[p.id], B.x, B.y), t: T }];
  const memoKey = p.id + ':' + o.a.join(',') + ':' + o.b.join(',') + ':' + (zdCam ? JSON.stringify(zdCam) : '') + ':';
  for (let g = Math.ceil(T / WT_DT - 1e-6) - 1; g * WT_DT >= T - L - 1e-9; g--) {
    const t = g * WT_DT; if (t < s0 - 1e-9 || t < 0) break;   // không qua đầu cảnh
    let s = WT_MEMO.get(memoKey + g);
    if (s === undefined) {
      const w = wtPoseAt(t, fst), Mp = w.M[p.id];
      s = (!Mp || !wtShown(p, w.P, w.i)) ? null : { a: mApply(Mp, A.x, A.y), b: mApply(Mp, B.x, B.y), k: wtHolderKey(p, w.P) };
      if (WT_MEMO.size > 6000) WT_MEMO.clear();
      WT_MEMO.set(memoKey + g, s);
    }
    if (!s || s.k !== key0) break;   // ẩn / đổi người cầm: vệt dừng ở đây
    out.push({ a: s.a, b: s.b, t });
  }
  return out;
}
const wtRgb = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const v = m ? parseInt(m[1], 16) : 0xdff3ff; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
// vẽ phía sau mảnh gốc p (gọi từ drawOne)
// thời điểm: giờ phim khi phát mượt / xuất (alClock), không thì đầu frame đang vẽ (bkTime của stage-break.js)
const wtFrameAt = T => { const fst = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T >= fst[i + 1] - 1e-9) i++; return i; };
function wtDraw(cx, p, M, pose0, P, lip) {
  const T = bkTime(pose0, lip); if (T == null) return;
  const s = wtSamples(p, T, M, P, wtFrameAt(T)); if (!s || s.length < 2) return;
  const o = p.wt, L = clamp(o.L || 0.16, 0.02, WT_MAX), [r, g, b] = wtRgb(o.c), al = clamp(o.o == null ? 0.7 : o.o, 0, 1);
  cx.save();
  for (let k = 0; k < s.length - 1; k++) {
    const u0 = (T - s[k].t) / L, u1 = (T - s[k + 1].t) / L, A0 = s[k], A1 = s[k + 1];
    cx.fillStyle = `rgba(${r},${g},${b},${(al * (1 - (u0 + u1) / 2)).toFixed(3)})`;
    cx.beginPath(); cx.moveTo(A0.a.x, A0.a.y); cx.lineTo(A0.b.x, A0.b.y); cx.lineTo(A1.b.x, A1.b.y); cx.lineTo(A1.a.x, A1.a.y); cx.closePath(); cx.fill();
  }
  // mép sắc ở phía mũi
  cx.strokeStyle = `rgba(255,255,255,${(al * 0.9).toFixed(3)})`; cx.lineWidth = Math.max(1.5, (S.W || W) / 540); cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(s[0].b.x, s[0].b.y); for (let k = 1; k < s.length; k++) { if ((T - s[k].t) / L > 0.85) break; cx.lineTo(s[k].b.x, s[k].b.y); } cx.stroke();
  cx.restore();
}
/* --- chỉnh --- */
function wtSet(p, o) { p.wt = o ? { ...o } : null; if (!p.wt) delete p.wt; WT_MEMO.clear(); S.frames.forEach(f => { f.ver++; f.playKey = ''; }); scheduleSave(); requestRender(); if (typeof sdPropsSync === 'function') sdPropsSync(true); }
async function wtDialog(rid) {
  const cand = ppRoots().filter(r => r.c), sel = ppSel && ppPart(ppSel), sc = sel && (ppCharOf(sel) || sel.id);
  const p = ppPart(rid || (cand.find(r => r.id === sc && r.prop) || cand.find(r => r.prop) || cand.find(r => r.id === sc) || {}).id);
  if (!p || !p.c) { toast('Chọn một layer gậy / kiếm (thêm từ Kho → Hình → 🗡 Đạo cụ)', 2800); return; }
  const D = { ...(p.wt || {}), ...(p.wt ? {} : { ...wtGuess(p), c: '#dff3ff', L: 0.16, o: 0.7, on: 1 }) };
  const sz = 220, k = sz / Math.max(p.c.width, p.c.height), cw = Math.round(p.c.width * k), ch = Math.round(p.c.height * k);
  const v = await modal({ title: '⚔ Vệt gậy / kiếm — ' + lyrName(p),
    html: `<div class="lbl">Chạm gần chấm rồi kéo: <b style="color:#1e88e5">● gốc vệt</b> · <b style="color:#e53935">● mũi</b></div>
<canvas id="wtCv" width="${cw * 2}" height="${ch * 2}" style="width:${cw}px;height:${ch}px;display:block;margin:6px auto;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0/16px 16px;border-radius:8px;touch-action:none"></canvas>
<label class="lbl"><input type="checkbox" id="wtOn" ${D.on ? 'checked' : ''}> Bật vệt</label>
<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:6px"><label class="lbl">Màu <input type="color" id="wtC" value="${escHtml(D.c || '#dff3ff')}"></label>
<label class="lbl">Độ dài <select id="wtL">${WT_LENS.map(([s, t]) => `<option value="${s}" ${Math.abs(s - D.L) < 1e-6 ? 'selected' : ''}>${t} (${Math.round(s * 1000)} ms)</option>`).join('')}${WT_LENS.some(([s]) => Math.abs(s - D.L) < 1e-6) ? '' : `<option value="${D.L}" selected>${Math.round(D.L * 1000)} ms</option>`}</select></label>
<label class="lbl">Độ rõ <input type="range" id="wtO" min="0.1" max="1" step="0.05" value="${D.o}" style="width:110px"></label></div>`,
    onOpen: ov => {
      const cv = ov.querySelector('#wtCv'), cx = cv.getContext('2d');
      const draw = () => {
        cx.setTransform(2, 0, 0, 2, 0, 0); cx.clearRect(0, 0, cw, ch); cx.drawImage(p.c, 0, 0, cw, ch);
        const pa = { x: D.a[0] * cw, y: D.a[1] * ch }, pb = { x: D.b[0] * cw, y: D.b[1] * ch };
        cx.strokeStyle = D.c; cx.lineWidth = 3; cx.globalAlpha = D.o; cx.beginPath(); cx.moveTo(pa.x, pa.y); cx.lineTo(pb.x, pb.y); cx.stroke(); cx.globalAlpha = 1;
        for (const [q, col] of [[pa, '#1e88e5'], [pb, '#e53935']]) { cx.fillStyle = col; cx.beginPath(); cx.arc(q.x, q.y, 6, 0, 7); cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.stroke(); }
      };
      let drag = null;
      const at = e => { const r = cv.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
      cv.addEventListener('pointerdown', e => { const u = at(e), da = Math.hypot((u[0] - D.a[0]) * cw, (u[1] - D.a[1]) * ch), db = Math.hypot((u[0] - D.b[0]) * cw, (u[1] - D.b[1]) * ch); drag = da < db ? 'a' : 'b'; D[drag] = u; cv.setPointerCapture(e.pointerId); draw(); });
      cv.addEventListener('pointermove', e => { if (!drag) return; D[drag] = at(e); draw(); });
      cv.addEventListener('pointerup', () => { drag = null; });
      ov.querySelector('#wtOn').addEventListener('change', e => { D.on = e.target.checked ? 1 : 0; });
      ov.querySelector('#wtC').addEventListener('input', e => { D.c = e.target.value; draw(); });
      ov.querySelector('#wtL').addEventListener('change', e => { D.L = +e.target.value; });
      ov.querySelector('#wtO').addEventListener('input', e => { D.o = +e.target.value; draw(); });
      draw();
    },
    buttons: [{ label: 'Huỷ', value: null }, ...(p.wt ? [{ label: '🗑 Bỏ vệt', value: 'del' }] : []), { label: '✓ Xong', value: 'ok', primary: true }] });
  if (v === 'del') { wtSet(p, null); toast('Đã bỏ vệt', 1500); return; }
  if (v !== 'ok') return;
  wtSet(p, { a: D.a, b: D.b, c: D.c, L: D.L, o: D.o, on: D.on ? 1 : 0 });
  toast(D.on ? '⚔ Vệt hiện khi gậy / kiếm vung (▶ Phát để xem)' : 'Đã tắt vệt', 2200);
}
function wtRows(s) {
  const p = s.p; if (p.parent || !p.c) return [];
  return [{ k: 'wt', label: '⚔ Vệt vũ khí', type: 'btn', get: () => (wtOn(p) ? 1 : 0), on: wtOn(p), text: () => (p.wt ? (p.wt.on ? '✓ Đang bật · Chỉnh…' : 'Đang tắt · Chỉnh…') : 'Thêm vệt…'), run: () => wtDialog(p.id) }];
}
