/* ===== 🏟 Sân khấu (2.5D, PR 1B: một nhân vật đứng trên sàn) =====
   Theo cảnh, mặc định tắt. Mỗi frame của cảnh có lớp phủ f.lip.stg = {hy, ry, on: {rootId: 1}} (đi theo lip nên chép
   frame, undo, lưu dự án, ZIP tự mang theo; dự án cũ không có = như trước):
     hy = đường chân trời (y trên khung), ry = đường chuẩn trên sàn (đứng ở đây = đúng cỡ đã vẽ).
   Phép chiếu (docs/2.5d.md, góc nhìn thẳng): X sang phải, Z ra xa, H lên trên, F = D = W, C = ry − hy
     depth = D + Z, scale = F / depth, x = W/2 + X·scale, y = hy + (C − H)·scale
   Gốc nhân vật = điểm dưới bàn chân trụ (đầu ống chân thấp nhất, không có chân thì giữa đáy hình), tính lại mỗi tư thế.
   Vị trí trên màn hình vẫn là dx/dy như cũ (mọi công cụ kéo/đi/đường đi chạy như trước); sân khấu đọc X, Z từ chỗ
   bàn chân đó (stgInv) rồi co cả nhân vật quanh bàn chân theo Z, và nâng lên H (q.gh trên mảnh gốc, keyframe như dx/dy).
   MỘT hàm cho vẽ, chạm (ppHit), khung, xem thử và xuất: ppMats gọi stgApply(M, tag) cuối cùng, tag = lip.stg do
   drawPuppet / ppPoseFor0 gắn vào object tư thế (stgTag, WeakMap nên không bao giờ lọt vào f.pp khi chép).
   Nhân vật đứng trên sân khấu KHÔNG nhân thêm zdMat (🎥 độ sâu): sàn là ảnh phẳng ở nấc Giữa, nên bàn chân dính sàn.
   PR 1C: stgOrder = vẽ / chạm xa → gần (bằng nhau giữ z), stgShadow = 🌑 elip trên sàn (st.sd === 0 = tắt). Chữ vẽ ngoài camera nên đã ghim vào màn hình. */
const STG_TAG = new WeakMap(), STG_ON = new WeakMap();
const STG_MIN = 0.05;   // co nhỏ nhất (gần chân trời)
function stgTag(pose, lip) {
  if (!pose || typeof pose !== 'object') return pose;
  const st = lip && lip.stg;
  if (st && st.on && stgOk(st)) STG_TAG.set(pose, st); else STG_TAG.delete(pose);
  return pose;
}
const stgOk = st => !!st && isFinite(st.hy) && isFinite(st.ry) && st.ry - st.hy > 4;
const stgD = () => W;
// chỗ trên khung của (X, Z, H) và ngược lại (y của bàn chân trên sàn → Z)
function stgProj(st, X, Z, H) { const D = stgD(), s = D / Math.max(D * STG_MIN, D + Z), C = st.ry - st.hy; return { x: W / 2 + X * s, y: st.hy + (C - (H || 0)) * s, s }; }
function stgInv(st, x, y) { const D = stgD(), C = st.ry - st.hy, s = Math.max(STG_MIN, (y - st.hy) / C); return { X: (x - W / 2) / s, Z: D / s - D, s }; }
// bàn chân trụ của nhân vật rid theo ma trận M (chưa chiếu)
function stgFoot(rid, M, pose) {
  let best = null; const mine = S.pp.parts.filter(p => (ppCharOf(p) || p.id) === rid && M[p.id] && !(pose && pose[p.id] && pose[p.id].h));
  for (const p of mine) if (/^shin[LR]$/.test(p.role)) { const t = p.tip || (typeof ppTipOf === 'function' ? ppTipOf(p) : null); if (!t) continue; const q = mApply(M[p.id], t.x, t.y); if (!best || q.y > best.y) best = q; }
  if (best) return best;
  let x0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of mine) { if (!p.c) continue; for (const [u, v] of [[p.ox, p.oy], [p.ox + p.c.width, p.oy], [p.ox, p.oy + p.c.height], [p.ox + p.c.width, p.oy + p.c.height]]) { const q = mApply(M[p.id], u, v); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); } }
  return isFinite(y1) ? { x: (x0 + x1) / 2, y: y1 } : null;
}
// ma trận đưa nhân vật lên sân khấu: co quanh bàn chân theo độ xa, rồi nâng lên H
function stgMatOf(st, rid, M, pose) {
  const q = (pose && pose[rid]) || {}, A = c3Anchor(st, rid, q) || stgFoot(rid, M, pose); if (!A) return null;   // 🧊 nhân vật 3D: điểm đứng = hông trên mặt đất (camera3d.js)
  const P = c3Scr(st, A.x, A.y), s = P.s, h = Math.max(0, q.gh || 0), up = h * s;   // 🎥 camera 3D: chỗ + cỡ nhìn từ máy; không có camera = đứng yên tại chỗ
  if (P.near) return { G: [0.01, 0, 0, 0.01, -1e5, -1e5], ft: { x: -1e5, y: -1e5 }, s: 0.01, h: 0, st };   // sát hoặc sau lưng máy
  return { G: [s, 0, 0, s, P.x - s * A.x, P.y - s * A.y - up], ft: { x: P.x, y: P.y }, s, h: h + (A.h || 0), st: st.c ? { ...st, hy: P.hy } : st };
}
// cuối ppMats: mọi mảnh của nhân vật đứng trên sân khấu nhân thêm ma trận đó (pose = tư thế đã gắn tag)
function stgApply(M, tag, pose) {
  if (!tag || !S.pp) return;
  const done = new Map(), gs = new Map();
  for (const rid in tag.on) {
    const r = ppPart(rid); if (!r || r.parent) continue;
    const g = stgMatOf(tag, rid, M, pose); if (!g) continue;
    for (const p of S.pp.parts) if ((ppCharOf(p) || p.id) === rid && M[p.id]) { M[p.id] = mMul(g.G, M[p.id]); ldPre(M, p.id, g.G); }   // 🧊 bàn tay / chân đang chĩa ra trước đi cùng
    gs.set(rid, g.G);
    done.set(rid, { x: g.ft.x, y: g.ft.y, s: g.s, h: g.h, st: g.st, f: pose && pose[rid] && pose[rid].pf ? 3 : 0 });   // f: đang ra đòn thì vẽ trước người đứng cùng làn (pose-swap.js); chỗ bàn chân trên sàn (y lớn = gần máy), cỡ, độ cao
  }
  // 🥢 đạo cụ / layer đang 🔗 gắn vào người đứng trên sàn (q.tgh hoặc p.tg) đi theo cùng phép chiếu của người đó
  if (done.size) for (const r of S.pp.parts) {
    if (r.parent || done.has(r.id) || typeof tgOf !== 'function' || !tgOn(r, pose)) continue;
    const tg = tgOf(r, pose), tp = ppPart(tg.id), cid = tp && (ppCharOf(tp) || tp.id), g = cid && gs.get(cid); if (!g) continue;
    for (const p of S.pp.parts) if ((ppCharOf(p) || p.id) === r.id && M[p.id]) { M[p.id] = mMul(g, M[p.id]); ldPre(M, p.id, g); }
  }
  if (done.size) STG_ON.set(M, done);
}
const stgSkipZd = (M, rid) => { const d = STG_ON.get(M); return !!(d && d.has(rid)); };
/* --- PR 1C · nhiều lớp: vẽ xa → gần. Các nhân vật đứng trên sàn đổi chỗ cho nhau theo độ xa (bàn chân trên màn hình
   càng cao = càng xa = vẽ trước), bằng độ sâu thì giữ thứ tự người dùng đã đặt. Layer không đứng trên sàn (trúc tiền cảnh,
   núi…) giữ nguyên chỗ; mảnh trong từng nhân vật giữ nguyên thứ tự (cả ldOrder 🧊). Dùng chung cho vẽ và ppHit. --- */
function stgOrder(order, M) {
  const d = STG_ON.get(M); if (!d || d.size < 2) return order;
  const rootOf = p => ppCharOf(p) || p.id, blocks = [], at = new Map();
  for (const p of order) { const r = rootOf(p); if (d.has(r)) { if (!at.has(r)) { at.set(r, blocks.length); blocks.push({ r, ps: [] }); } blocks[at.get(r)].ps.push(p); } else blocks.push({ ps: [p] }); }
  const slots = blocks.map((b, i) => (b.r ? i : -1)).filter(i => i >= 0);
  const staged = slots.map((i, k) => ({ b: blocks[i], k })).sort((a, b) => (d.get(a.b.r).y + (d.get(a.b.r).f || 0) - d.get(b.b.r).y - (d.get(b.b.r).f || 0)) || (a.k - b.k));
  slots.forEach((i, k) => { blocks[i] = staged[k].b; });
  return blocks.flatMap(b => b.ps);
}
// 🌑 bóng: elip nằm trên sàn dưới bàn chân, dẹt theo độ xa (C / depth), hẹp + nhạt dần khi nhảy (H).
// Tắt cả cảnh: st.sd === 0; tắt từng người: st.ns = {rootId: 1}
const STG_SD = { o: 0.32, w: 0.5 };
function stgShadow(ctx, rid, M, pose, lip) {
  const d = STG_ON.get(M), g = d && d.get(rid); if (!g || g.st.sd === 0 || (g.st.ns && g.st.ns[rid])) return;
  if (lip && lip.nb && lip.nb[rid] && lip.nb[rid].sd) return;   // đã có 🌑 của stand-out.js
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of S.pp.parts) { if ((ppCharOf(p) || p.id) !== rid || !p.c || !M[p.id] || (pose && pose[p.id] && pose[p.id].h)) continue;
    for (const [u, v] of [[p.ox, p.oy], [p.ox + p.c.width, p.oy], [p.ox, p.oy + p.c.height], [p.ox + p.c.width, p.oy + p.c.height]]) { const q = mApply(M[p.id], u, v); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } }
  if (!isFinite(x0)) return;
  const tall = Math.max(1, y1 - y0), up = g.h * g.s, k = 1 / (1 + up / (0.35 * tall));   // k: 1 trên sàn → nhỏ dần khi lên cao
  // 🧊 nhân vật 3D: điểm đứng là hông chiếu xuống sàn, nên đang đá / chồm người thì bóng rời khỏi chân trụ → kéo bóng về giữa hông và các bàn chân đang chạm đất
  let gx = g.x, gy = g.y;
  if (g.st.an && g.st.an[rid] && up < 0.16 * tall) {
    const F = S.pp.parts.filter(p => /^shin[LR]$/.test(p.role) && (ppCharOf(p) || p.id) === rid && M[p.id]).map(p => { const t = ppTipOf(p); return mApply(M[p.id], t.x, t.y); }), lo = Math.max(...F.map(q => q.y)), on = F.filter(q => q.y > lo - 0.12 * (y1 - y0));
    if (on.length) { gx = (gx + on.reduce((n, q) => n + q.x, 0) / on.length) / 2; gy = on.reduce((n, q) => n + q.y, 0) / on.length + 0.03 * (y1 - y0); }
  }
  const rx = Math.max(4, Math.min(x1 - x0, tall * 0.6) * STG_SD.w * (0.45 + 0.55 * k)), ry = rx * clamp((g.y - g.st.hy) / stgD(), 0.08, 0.6);
  ctx.save(); ctx.globalAlpha *= STG_SD.o * k;
  const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, rx); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.translate(gx, gy); ctx.scale(1, ry / rx); ctx.translate(-gx, -gy); ctx.beginPath(); ctx.arc(gx, gy, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
/* --- dữ liệu theo cảnh --- */
const stgScene = () => (typeof nbScene === 'function' ? nbScene() : S.frames);
const stgOf = f => (f && f.lip && f.lip.stg) || null;
const stgHas = (f, rid) => { const st = stgOf(f); return !!(st && st.on && st.on[rid]); };
function stgPut(frames, fn) {
  for (const f of frames) {
    const lip = { ...(f.lip || {}) }, st = fn(lip.stg ? { ...lip.stg, on: { ...(lip.stg.on || {}) } } : null);
    if (st && Object.keys(st.on || {}).length) lip.stg = st; else delete lip.stg;
    f.lip = Object.keys(lip).length ? lip : null; f.ver++; f.playKey = '';
  }
}
// X, Z, H của nhân vật ở frame f (theo bàn chân, trước khi chiếu)
function stgXZH(f, rid) {
  const st = stgOf(f); if (!st) return null;
  const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P), ft = stgFoot(rid, M, P); if (!ft) return null;
  const v = stgInv(st, ft.x, ft.y); return { X: v.X, Z: v.Z, H: ((f.pp && f.pp[rid]) || {}).gh || 0, ft };
}
/* --- Thuộc tính → Layer --- */
function stgRows(s) {
  const r = s.p; if (!r || r.parent) return [];
  const on = stgHas(s.f, r.id), rows = [{ k: 'stg', label: '🏟 Sân khấu', type: 'btn', get: () => on, on, text: () => (on ? '✓ Đứng trên sàn (chạm = sửa)' : 'Đứng trên sàn…'), run: () => stgDialog(r.id) }];
  if (!on) return rows;
  const num = (k, label, get, put) => sdPoseNum(s, r.id, k, label, '', 1, 0, () => { const v = stgXZH(s.f, r.id); return v ? get(v) : 0; }, (q, v, c) => {
    if (!c.v0) { const f = s.f, keep = f.pp; f.pp = { ...(f.pp || {}), [r.id]: c.q0 }; c.v0 = stgXZH(f, r.id); f.pp = keep; }
    const st = stgOf(s.f), v0 = c.v0; if (!st || !v0) return; put(q, v, v0, st);
  });
  rows.push(num('stgx', '  Ngang X', v => v.X, (q, v, v0, st) => { const p = stgProj(st, v, v0.Z, 0); q.dx = (q.dx || 0) + (p.x - v0.ft.x); }));
  rows.push(num('stgz', '  Xa Z', v => v.Z, (q, v, v0, st) => { const p = stgProj(st, v0.X, Math.max(stgD() * (STG_MIN - 1), v), 0); q.dx = (q.dx || 0) + (p.x - v0.ft.x); q.dy = (q.dy || 0) + (p.y - v0.ft.y); }));
  rows.push(num('stgh', '  Cao H', v => v.H, (q, v) => { if (v > 0) q.gh = v; else delete q.gh; }));
  return rows;
}
/* --- hộp thoại: 2 lần kéo = đường chân trời + đường chuẩn trên sàn, chọn layer đứng trên sàn --- */
async function stgDialog(rid0) {
  const roots = typeof lyrOrder === 'function' ? lyrOrder() : [];
  if (!roots.length) { toast('Chưa có layer nhân vật nào để đặt lên sân khấu'); return; }
  const f = curFrame(); await ensureLoaded(f); const bg = bgOf(f); if (bg) await ensureLoaded(bg);
  const base = makeCanvas(); drawFrameBase(base.getContext('2d'), f, bg, true);
  const legs = r => S.pp.parts.some(p => /^shin[LR]$/.test(p.role) && ppCharOf(p) === r.id), sel = ppSel && ppPart(ppSel);
  const old = stgOf(f), rid = rid0 || (sel && (ppCharOf(sel) || sel.id)) || (roots.find(legs) || roots[0]).id;   // mặc định: layer đang chọn, không thì người đầu tiên có chân
  let ry = old ? old.ry : null;
  if (ry == null) { const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P), ft = ppPart(rid) && stgFoot(rid, M, P); ry = ft ? Math.round(ft.y) : Math.round(H * 0.85); }
  const D = { hy: old ? old.hy : Math.round(Math.min(H * 0.42, ry - H * 0.1)), ry, n: old ? 2 : 0, on: { ...(old ? old.on : {}) }, ns: { ...((old && old.ns) || {}) } };
  if (old && old.sd === 0) roots.forEach(r => { D.ns[r.id] = 1; });   // bản cũ tắt bóng cả cảnh
  if (!old) D.on[rid] = 1;
  const pw = W >= H ? 420 : Math.round(420 * W / H), ph = Math.round(pw * H / W);
  const list = () => roots.map(r => `<div style="display:flex;gap:14px;align-items:center;min-height:44px"><label class="lbl" style="display:flex;gap:6px;align-items:center;flex:1"><input type="checkbox" data-stgr="${r.id}" ${D.on[r.id] ? 'checked' : ''} style="width:22px;height:22px">${escHtml(lyrName(r))}</label>
<label class="lbl" style="display:flex;gap:6px;align-items:center" title="Bóng dưới chân (nhỏ và nhạt dần khi nhảy)"><input type="checkbox" data-stgs="${r.id}" ${D.ns[r.id] ? '' : 'checked'} style="width:22px;height:22px">🌑 Bóng</label></div>`).join('');
  const v = await modal({ title: '🏟 Sân khấu cho cảnh này',
    html: `<div class="lbl" id="stgHint" style="margin-bottom:6px"></div>
<canvas id="stgPrev" width="${pw * 2}" height="${ph * 2}" style="width:${pw}px;height:${ph}px;max-width:100%;border-radius:10px;background:#fff;touch-action:none;display:block"></canvas>
<div class="lbl" style="margin:8px 0 2px">Layer đứng trên sàn (bàn chân dính sàn khi camera lia, xa thì nhỏ lại):</div><div id="stgList">${list()}</div>`,
    onOpen: ov => {
      const cv = ov.querySelector('#stgPrev'), cx = cv.getContext('2d'), hint = ov.querySelector('#stgHint');
      const draw = () => {
        hint.innerHTML = D.n === 0 ? '① Kéo trên hình để đặt <b style="color:#1e88e5">đường chân trời</b>.' : D.n === 1 ? '② Kéo lần nữa để đặt <b style="color:#fb8c00">đường chuẩn trên sàn</b>: đứng ở đây là đúng cỡ đã vẽ.' : 'Kéo gần đường nào thì dời đường đó. Nhân vật ở trên đường chuẩn nhỏ lại, ở dưới to ra.';
        cx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.drawImage(base, 0, 0, W, H);
        const lip = { ...(f.lip || {}), stg: { hy: D.hy, ry: D.ry, on: D.on, ns: D.ns } };
        if (S.pp && S.showPP) drawPuppet(cx, f.pp, D.n >= 2 && stgOk(lip.stg) ? lip : { ...(f.lip || {}), stg: undefined });
        const line = (y, c, t) => { cx.strokeStyle = c; cx.lineWidth = Math.max(2, W / 400); cx.setLineDash([W / 60, W / 120]); cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); cx.setLineDash([]); cx.fillStyle = c; cx.font = `bold ${Math.round(H / 26)}px sans-serif`; cx.fillText(t, W * 0.01, y - H / 80); };
        if (D.n >= 1 || old) line(D.hy, '#1e88e5', 'Chân trời');
        if (D.n >= 2 || old) line(D.ry, '#fb8c00', 'Đường chuẩn (đúng cỡ)');
      };
      draw();
      const yOf = e => { const b = cv.getBoundingClientRect(); return clamp((e.clientY - b.top) / b.height * H, 0, H); };
      let which = null;
      cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); const y = yOf(e); which = D.n === 0 ? 'hy' : D.n === 1 ? 'ry' : (Math.abs(y - D.hy) < Math.abs(y - D.ry) ? 'hy' : 'ry'); D[which] = y; draw(); });
      cv.addEventListener('pointermove', e => { if (!which) return; D[which] = yOf(e); draw(); });
      const up = () => { if (!which) return; if (which === 'hy' && D.n < 1) D.n = 1; else if (which === 'ry' && D.n < 2) D.n = 2;
        if (D.ry - D.hy < 8) { if (which === 'hy') D.hy = D.ry - 8; else D.ry = D.hy + 8; } D.hy = Math.round(D.hy); D.ry = Math.round(D.ry); which = null; draw(); };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      ov.querySelector('#stgList').addEventListener('change', e => { const sh = e.target.closest('[data-stgs]'); if (sh) { if (sh.checked) delete D.ns[sh.dataset.stgs]; else D.ns[sh.dataset.stgs] = 1; draw(); return; }
        const c = e.target.closest('[data-stgr]'); if (!c) return; if (c.checked) D.on[c.dataset.stgr] = 1; else delete D.on[c.dataset.stgr]; draw(); });
    },
    buttons: [...(old ? [{ label: '✕ Tắt sân khấu', value: 'off' }] : []), { label: 'Huỷ', value: null }, { label: '✓ Dùng cho cảnh này', value: 'ok', primary: true }] });
  if (v === 'off') { await stgSet(null); toast('🏟 Đã tắt sân khấu ở cảnh này'); return; }
  if (v !== 'ok') return;
  await stgSet({ hy: D.hy, ry: D.ry, on: D.on, ns: D.ns });
  toast(Object.keys(D.on).length ? '🏟 Sân khấu bật cho cảnh này: kéo nhân vật lên xa thì nhỏ lại, bàn chân dính sàn khi camera lia' : '🏟 Không layer nào đứng trên sàn', 4000);
}
// đặt sân khấu cho mọi frame của cảnh đang xem (null = tắt), 1 bước hoàn tác
function stgSet(st, frames) {
  const fr = frames || stgScene();
  return ppSnapStep(() => { stgPut(fr, old => (st && stgOk(st) ? { ...(old && old.c ? { c: old.c } : {}), ...(old && old.an ? { an: old.an } : {}), ...(old && old.bk ? { bk: old.bk } : {}), hy: st.hy, ry: st.ry, on: { ...(st.on || {}) }, ...(st.sd === 0 ? { sd: 0 } : {}), ...(st.ns && Object.keys(st.ns).length ? { ns: { ...st.ns } } : {}) } : null)); fr.forEach(queueThumbFor); });
}
