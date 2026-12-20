/* ===== 🎯 Camera tự bám nhân vật (ROADMAP 57) =====
   Button #cfBtn (tab 🎥 Camera, row 🧍 Cỡ cảnh) → cfDialog: what to follow (a character / layer, or one of its pieces such
   as the head), how tight (CF_LV Sát / Vừa / Lỏng = dead zone + smoothing), zoom, which frames (☑ selected, else from
   this frame to the end of the scene).
   cfPlan: point to follow on each frame (cfPoint: centre of the piece / of the whole layer, pose incl. lip.mv, hidden =
   keep the last point) → camera centre that only moves when the point leaves the dead zone around the middle → smoothed
   with a centred window (cfSmooth) → clamped into the picture.
   cfApply = 1 undo step (ppSnapStep): every frame gets an ordinary camera key (`k: 'follow'`), 〰 smooth + linear from the
   centre of this frame (`s`) to the centre of the next one over the frame's duration, so playback glides and every key
   can still be edited by hand. tests/test_camera_bam.py ===== */
const CF_LV = { tight: ['Sát', 0.04, 1], mid: ['Vừa', 0.14, 2], loose: ['Lỏng', 0.28, 4] };   // [name, dead zone (× half view), smoothing half-window in frames]
const CF_ZS = [1.3, 1.6, 2, 3];
const CF = { lv: 'mid', z: 0, tgt: '' };
function cfTargets() {
  const out = [];
  for (const r of lyrRoots()) {
    if (r.lh) continue;
    out.push({ id: r.id, name: '🧍 ' + lyrName(r) + ' (cả người)' });
    for (const p of lyrParts(r.id)) if (p.id !== r.id && p.role === 'head') out.push({ id: p.id, name: '🙂 ' + lyrName(r) + ' · ' + PP_ROLES.head });
  }
  // 👥 đôi (Frame VL E6): 2 nhân vật có Đầu đầu tiên → camera giữ cả hai trong hình
  const ch = lyrRoots().filter(r => !r.lh && lyrParts(r.id).some(p => p.role === 'head'));
  if (ch.length >= 2) out.unshift({ id: 'pair:' + ch[0].id + ',' + ch[1].id, name: '👥 ' + lyrName(ch[0]) + ' + ' + lyrName(ch[1]) + ' (đôi)' });
  return out;
}
// point to follow on frame f: centre of the piece (or of the whole layer when id is a root)
const cfPair = id => (typeof id === 'string' && id.startsWith('pair:') ? id.slice(5).split(',') : null);
function cfPoint(f, id) {
  const pr = cfPair(id); if (pr) { const a = cfPoint(f, pr[0]), b = cfPoint(f, pr[1]); return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a || b; }
  const p = ppPart(id); if (!p || !f) return null;
  const pose = ppPoseFor0(f), root = ppPart(ppCharOf(p) || p.id) || p;
  if (root.lh) return null;
  if (!p.parent || p.id === root.id) { const A = fiLayerAt(pose, root); return A ? { x: A.x, y: A.y } : null; }
  const q = pose && pose[p.id]; if ((q && q.h) || !p.c) return null;
  const M = ppMats(pose)[p.id], im = ppImg(p, q);
  return mApply(M, im.x + im.c.width / 2, im.y + im.c.height / 2);
}
// khung đầu (trên khung) của các nhân vật đang bám: [{x0, y0, x1, y1}]
function cfHeads(f, id) {
  const ids = cfPair(id) || [id], pose = ppPoseFor0(f), M = ppMats(pose), out = [];
  for (const k of ids) {
    const p0 = ppPart(k); if (!p0) continue; const root = ppPart(ppCharOf(p0) || p0.id) || p0; if (root.lh) continue;
    const hd = p0.role === 'head' ? p0 : lyrParts(root.id).find(p => p.role === 'head'); if (!hd || !hd.c || !M[hd.id]) continue;
    const q = pose && pose[hd.id]; if (q && q.h) continue; const im = ppImg(hd, q);
    const c = [[im.x, im.y], [im.x + im.c.width, im.y], [im.x, im.y + im.c.height], [im.x + im.c.width, im.y + im.c.height]].map(([u, v]) => mApply(M[hd.id], u, v));
    out.push({ x0: Math.min(...c.map(q => q.x)), y0: Math.min(...c.map(q => q.y)), x1: Math.max(...c.map(q => q.x)), y1: Math.max(...c.map(q => q.y)) });
  }
  return out;
}
function cfIdx() {
  if (typeof msel !== 'undefined' && msel.size > 1) return S.frames.map((f, i) => (msel.has(f.id) ? i : -1)).filter(i => i >= 0);
  const sc = sceneList().find(s => S.cur >= s.a && S.cur <= s.b), b = sc ? sc.b : S.frames.length - 1, out = [];
  for (let i = S.cur; i <= b; i++) out.push(i);
  return out;
}
// centred moving average, the window shrinks at both ends: a steady move keeps its speed (no lag), the first and last
// frames stay exact
function cfSmooth(xs, h) {
  const n = xs.length; return xs.map((_, k) => { const r = Math.min(h, k, n - 1 - k); let t = 0; for (let j = k - r; j <= k + r; j++) t += xs[j]; return t / (2 * r + 1); });
}
function cfPlan(idx, id, lv, z) {
  const L = CF_LV[lv] || CF_LV.mid, hw = W / (2 * z), hh = H / (2 * z), dzx = hw * L[1], dzy = hh * L[1];
  const heads = idx.map(i => cfHeads(S.frames[i], id));
  const pts = []; let last = null;
  for (const i of idx) { const P = cfPoint(S.frames[i], id); if (P) last = P; pts.push(last); }
  const first = pts.find(Boolean); if (!first) return null;
  for (let k = 0; k < pts.length && !pts[k]; k++) pts[k] = first;
  let cx = first.x, cy = first.y; const X = [], Y = [];
  for (const P of pts) {
    const dx = P.x - cx, dy = P.y - cy;
    if (Math.abs(dx) > dzx) cx += dx - Math.sign(dx) * dzx;
    if (Math.abs(dy) > dzy) cy += dy - Math.sign(dy) * dzy;
    X.push(cx); Y.push(cy);
  }
  const sx = cfSmooth(X, L[2]), sy = cfSmooth(Y, L[2]);
  // 👥 đôi: zoom lùi khi 2 đầu cách xa (mượt, không bao giờ chặt hơn mức cần)
  const zr = heads.map(hs => { if (hs.length < 2) return z; const x0 = Math.min(...hs.map(h => h.x0)), x1 = Math.max(...hs.map(h => h.x1)), y0 = Math.min(...hs.map(h => h.y0)), y1 = Math.max(...hs.map(h => h.y1));
    return clamp(Math.min(z, W * 0.8 / Math.max(1, x1 - x0 + W * 0.1), H * 0.8 / Math.max(1, y1 - y0 + H * 0.25)), 1, z); });
  const zs = cfSmooth(zr, L[2]).map((v, k) => Math.min(v, zr[k]));
  // giữ đầu trong hình: khung đầu + lề 6% phải nằm trong khung nhìn (cú nhảy cao thì camera đi lên theo)
  return idx.map((i, k) => {
    const zk = zs[k], w2 = W / (2 * zk), h2 = H / (2 * zk), mx = w2 * 0.12, my = h2 * 0.12; let x = sx[k], y = sy[k];
    for (const h of heads[k]) {
      if (h.y1 + my > y + h2) y = h.y1 + my - h2; if (h.y0 - my < y - h2) y = h.y0 - my + h2;   // đỉnh đầu ưu tiên
      if (h.x1 + mx > x + w2) x = h.x1 + mx - w2; if (h.x0 - mx < x - w2) x = h.x0 - mx + w2;
    }
    return camClamp({ z: zk, x, y });
  });
}
async function cfApply(idx, id, lv, z) {
  const plan = cfPlan(idx, id, lv, z); if (!plan) { toast('Nhân vật này bị ẩn ở mọi frame đã chọn'); return 0; }
  await ppSnapStep(() => {
    idx.forEach((i, k) => {
      const f = S.frames[i], A = plan[k], B = plan[k + 1] || A;
      f.cam = { ...B, tr: 'smooth', d: Math.max(0.05, (f.dur || 100) / 1000), s: { z: A.z, x: A.x, y: A.y }, e: 'linear', k: 'follow' };
    });
    // after the followed part the camera stays where it ended (a plain cut key holding the last shot)
    const nx = S.frames[idx[idx.length - 1] + 1];
    if (nx && !nx.cam && idx.length === idx[idx.length - 1] - idx[0] + 1) nx.cam = { ...plan[plan.length - 1], tr: 'cut' };
    S.frames.forEach(f => { f.playKey = ''; });
  });
  if (typeof fxSyncBar === 'function') fxSyncBar();
  return idx.length;
}
async function cfDialog() {
  const T = cfTargets(); if (!T.length) { toast('Chưa có nhân vật / layer nào để camera bám theo'); return; }
  const sel = ppPart(ppSel); let tgt = CF.tgt && T.some(t => t.id === CF.tgt) ? CF.tgt : (sel && T.some(t => t.id === sel.id) ? sel.id : (sel && ppCharOf(sel)) || T[0].id);
  if (!T.some(t => t.id === tgt)) tgt = T[0].id;
  const z0 = camAt(S.cur).z, idx = cfIdx();
  let z = CF.z || (z0 > 1.05 ? Math.round(z0 * 10) / 10 : 1.6), lv = CF.lv;
  const zs = [...new Set([...CF_ZS, z])].sort((a, b) => a - b);
  const html = `<div class="cfDlg"><p class="lbl">Camera chạy theo nhân vật, có <b>vùng chết</b> ở giữa nên không rung theo từng cử động nhỏ. Mỗi frame thành 1 camera key thường, sửa tay được.</p>
    <div class="mrow"><span class="lbl">Bám theo</span><select id="cfTgt" class="chip small">${T.map(t => `<option value="${t.id}"${t.id === tgt ? ' selected' : ''}>${t.name.replace(/</g, '&lt;')}</option>`).join('')}</select></div>
    <div class="mrow"><span class="lbl">Mức</span>${Object.entries(CF_LV).map(([k, v]) => `<button class="chip small${k === lv ? ' on' : ''}" data-cflv="${k}">${v[0]}</button>`).join('')}</div>
    <div class="mrow"><span class="lbl">Zoom</span>${zs.map(v => `<button class="chip small${v === z ? ' on' : ''}" data-cfz="${v}">${v}×</button>`).join('')}</div>
    <p class="lbl" id="cfInfo">${typeof msel !== 'undefined' && msel.size > 1 ? `${idx.length} frame đã chọn` : `Frame ${idx[0] + 1} → ${idx[idx.length - 1] + 1} (tới hết cảnh này)`}</p></div>`;
  const v = await modal({ title: '🎯 Camera bám nhân vật', html, buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Bám theo', value: 'go', primary: true, action: () => { tgt = document.getElementById('cfTgt').value; } }],
    onOpen: ov => {
      ov.querySelectorAll('[data-cflv]').forEach(b => b.addEventListener('click', () => { lv = b.dataset.cflv; ov.querySelectorAll('[data-cflv]').forEach(x => x.classList.toggle('on', x === b)); }));
      ov.querySelectorAll('[data-cfz]').forEach(b => b.addEventListener('click', () => { z = +b.dataset.cfz; ov.querySelectorAll('[data-cfz]').forEach(x => x.classList.toggle('on', x === b)); }));
    } });
  if (v !== 'go') return;
  CF.lv = lv; CF.z = z; CF.tgt = tgt;
  const n = await cfApply(idx, tgt, lv, z);
  if (n) { toast(`🎯 Camera bám theo ở ${n} frame`, 1400); if (typeof playRangeOnce === 'function' && n > 1) playRangeOnce(idx[0], idx[n - 1]); }
}
$('#cfBtn').addEventListener('click', () => { void cfDialog(); });
