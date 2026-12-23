/* ===== 💥 Trúc gãy theo va chạm (Frame VL B3, docs/2.5d-chia-viec.md) =====
   Thân trúc của 🎋 Rừng trúc (stage-forest.js, `p.ob`) gãy MỘT lần: mảnh gốc có `p.brk = {at: frameId, ms, y, dir, v, ev}`
   (y = chỗ cắt theo pixel hình mảnh, dir = ±1 hướng đổ trên khung, v = lực 0–1, ev = id sự kiện), qua ppPartMeta nên
   lưu dự án / ZIP / undo tự động (object mới mỗi lần đổi). Thời điểm gãy = đầu frame `at` + ms, nên dời / kéo dài frame
   trước thì cú gãy đi theo; frame `at` bị xoá = cây nguyên.
   Vẽ theo THỜI GIAN PHIM (`bkTime`: 🌊 alClock khi phát mượt / xuất, không thì giờ đầu của frame đang vẽ): trước lúc gãy
   = cây nguyên (tua về trước thấy cây nguyên); sau đó gốc đứng yên, ngọn xoay quanh mép vết cắt (bản lề, gia tốc theo
   trọng lực + cú đẩy theo lực), quá ~57° thì tuột khỏi gốc, rơi tự do tới khi điểm thấp nhất chạm sàn rồi nằm yên
   (`bkState`, tích phân bước 1/240 s nên tua / phát / xuất cho cùng hình). Vết cắt răng cưa chung cho 2 mảnh.
   Va chạm: `bkShoot(path, o)` = đường bay mẫu trong toạ độ sân khấu {from, to: {X, Z, H}}, bắt đầu ở frame `o.at` + `o.ms`,
   dài `o.dur` giây: lấy mẫu 1/240 s, điểm bay chiếu bằng `c3World` (theo 🎥 camera 3D nếu có), trúng khi nằm trong vùng va chạm (`bfObjects`) VÀ
   lệch độ xa theo hướng nhìn ≤ `bkZTol` (bắn lệch Z = hụt). Đòn không xuyên dừng ở cây đầu tiên (cả gốc cây đã gãy cũng chặn);
   `o.pierce` = đi tiếp. Cây đã gãy không gãy lần nữa. 1 bước hoàn tác; phim ngắn quá thì thêm frame 1/12 s cho cây kịp đổ.
   Trả sự kiện theo mẫu của D: {version: 1, sceneId, id, frameId, offsetMs, actorId, partId, anchor, kind: 'break',
   targetId, strength, seed, point}. B4 (chưởng) sẽ gọi bkShoot với quỹ đạo thật. */
const BK_HINGE = 1.0;      // rad: quá góc này thì ngọn tuột khỏi gốc
const BK_REST = 1.62;      // rad: nằm trên sàn
const BK_DT = 1 / 240;
const bkZTol = (D, Z) => 0.1 * (D + Z);   // độ dày theo chiều sâu mà đòn còn chạm (xa thì rộng hơn trên trục Z)
// cùng ý đó theo hướng nhìn, dep = độ xa của người / cây. Có 🎥 camera 3D: không rộng hơn mức ở đường chuẩn, để máy lùi xa mà bay thẳng vào trong thì chưởng không trúng từ lúc mới rời tay
const bkDepTol = (st, dep) => bkZTol(0, c3Ok(st.c) ? Math.min(stgD(), dep) : dep);
// thời gian phim (giây) của lần vẽ này, null = không biết (cây nguyên)
function bkTime(pose0, lip) {
  if (alClock) return alClock.t;
  const i = S.frames.findIndex(f => f.pp === pose0 || (lip && f.lip === lip));
  return i < 0 ? null : alStartT(i);
}
function bkStart(p) { const b = p && p.brk; if (!b) return null; const i = S.frames.findIndex(f => f.id === b.at); return i < 0 ? null : alStartT(i) + (b.ms || 0) / 1000; }
const bkBroken = (p, t) => { const t0 = bkStart(p); return t0 != null && t != null && t >= t0 - 1e-9; };
// hình học của thân (toạ độ hình mảnh): giữa thân, bề ngang, đỉnh, sàn
function bkGeo(p) { const hb = p.ob.hb, sw = (hb[2] - hb[0]) / 1.2; return { cu: (hb[0] + hb[2]) / 2, sw, top: hb[1], floor: p.c ? p.c.height - 1 : hb[3] }; }
// điểm viền của phần hình (toạ độ hình) theo hàng: [u trái, u phải, v] mỗi ~1/80 chiều cao, cache theo canvas
const BK_HULL = new WeakMap();
function bkRowsOf(c) {
  let r = BK_HULL.get(c); if (r) return r;
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, step = Math.max(1, Math.round(h / 80)); r = [];
  for (let v = 0; v < h; v += step) { let a = -1, b = -1; for (let u = 0; u < w; u++) if (d[(v * w + u) * 4 + 3] > 40) { if (a < 0) a = u; b = u; } if (a >= 0) r.push([a, b + 1, v]); }
  BK_HULL.set(c, r); return r;
}
// trạng thái ngọn ở τ giây sau lúc gãy: góc θ (rad, quanh bản lề) + độ dời bản lề (ox, oy)
function bkState(p, tau) {
  const b = p.brk, G = bkGeo(p), L = Math.max(4, b.y - G.top), g = 1.2 * Math.max(10, G.floor - G.top), dir = b.dir < 0 ? -1 : 1;
  const pu = G.cu + dir * G.sw / 2, pts = []; bkRowsOf(p.c).forEach(([a, c, v]) => { if (v < b.y) pts.push([a, v], [c, v]); }); pts.push([0, b.y], [p.c.width, b.y]);
  let th = 0.03, w = 0.6 + 2.4 * clamp(b.v == null ? 0.7 : b.v, 0, 1), ox = 0, oy = 0, vx = 0, vy = 0, free = false, t = 0;
  // điểm thấp nhất của ngọn (toạ độ hình) ở trạng thái hiện tại
  const lowest = () => { const cs = Math.cos(dir * th), sn = Math.sin(dir * th); let m = -1e9; for (const [u, v] of pts) { const y = b.y + oy + (u - pu) * sn + (v - b.y) * cs; if (y > m) m = y; } return m; };
  while (t < tau - 1e-9 && t < 6) {
    const dt = Math.min(BK_DT, tau - t);
    if (!free) { w += (3 * g / (2 * L)) * Math.sin(th) * dt; th += w * dt; if (th >= BK_HINGE) { free = true; vx = dir * w * L * 0.5 * Math.cos(th) * 0.4; vy = w * L * 0.5 * Math.sin(th) * 0.4; } }
    else { vy += g * dt; ox += vx * dt; oy += vy * dt; th = Math.min(BK_REST, th + w * dt); }
    t += dt;
    if (free && lowest() >= G.floor) { oy -= lowest() - G.floor; return { th, ox, oy, rest: true }; }
  }
  return { th, ox, oy, rest: false };
}
// vết cắt răng cưa (toạ độ hình): mảng [u, v] từ trái sang phải
function bkZig(p) { const b = p.brk, w = p.c.width, G = bkGeo(p), n = 6, a = G.sw * 0.18, out = []; for (let k = 0; k <= n; k++) out.push([k * w / n, b.y + (k % 2 ? a : -a)]); return out; }
// vẽ thân đã gãy (gọi từ drawOne của drawPuppet); false = vẽ như thường
function bkDraw(cx, p, im, M, pose0, lip) {
  if (!p.brk || !p.ob || !p.c || im.c !== p.c) return false;
  const t = bkTime(pose0, lip); if (!bkBroken(p, t)) return false;
  const st = bkState(p, t - bkStart(p)), b = p.brk, G = bkGeo(p), dir = b.dir < 0 ? -1 : 1, zig = bkZig(p), w = p.c.width, h = p.c.height, X = im.x, Y = im.y;
  const clip = (c, below) => { c.beginPath(); c.moveTo(X + zig[0][0], Y + zig[0][1]); zig.forEach(([u, v]) => c.lineTo(X + u, Y + v)); c.lineTo(X + w, Y + (below ? h : 0)); c.lineTo(X, Y + (below ? h : 0)); c.closePath(); c.clip(); };
  cx.save(); cx.transform(...M); cx.save(); clip(cx, true); cx.drawImage(im.c, X, Y); cx.restore();   // gốc đứng yên
  const pu = X + G.cu + dir * G.sw / 2, pv = Y + b.y;   // bản lề = mép vết cắt phía cây đổ
  cx.translate(pu + st.ox, pv + st.oy); cx.rotate(dir * st.th); cx.translate(-pu, -pv); clip(cx, false); cx.drawImage(im.c, X, Y);
  cx.restore(); return true;
}
// chỗ cắt (pixel hình) nếu cây đã gãy ở thời điểm t (vùng va chạm còn lại = gốc)
const bkCut = (p, t) => (p && p.brk && bkBroken(p, t) ? p.brk.y : null);
/* --- đường bay mẫu → sự kiện gãy --- */
function bkShoot(path, o = {}) {
  const T = frameStartTimes(), i0 = clamp(o.at == null ? S.cur : o.at, 0, S.frames.length - 1), t0 = T[i0] + (o.ms || 0) / 1000, dur = Math.max(0.05, o.dur || 0.5);
  const hits = [], done = new Set(), plan = [];
  for (let tau = 0; tau <= dur + 1e-9; tau += BK_DT) {
    const t = t0 + tau, k = clamp(T.findIndex((x, j) => j < S.frames.length && t >= x - 1e-9 && t < T[j + 1] - 1e-9), 0, S.frames.length - 1), f = S.frames[Math.max(0, k)];
    const st = stgOf(f); if (!st) continue;
    const cam = c3Ok(st.c) ? st.c.a : 0, u = tau / dur, X = lerp(path.from.X, path.to.X, u), Z = lerp(path.from.Z, path.to.Z, u), Hh = lerp(path.from.H || 0, path.to.H || 0, u), q = c3World(st, X, Z, Hh);
    let stop = false;
    for (const ob of bfObjects(f, t)) {
      if (done.has(ob.id) || ob.dep == null) continue;
      if (q.x < ob.hb[0] || q.x > ob.hb[2] || q.y < ob.hb[1] || q.y > ob.hb[3] || Math.abs(q.dep - ob.dep) > bkDepTol(st, ob.dep)) continue;
      done.add(ob.id); const p = ppPart(ob.id), broken = bkBroken(p, t);
      if (!broken && !plan.some(x => x.id === ob.id)) {
        const P = ppPoseFor0(f), Mx = ppMats(P), L = mApply(mInv(Mx[p.id]), q.x, q.y), ms = Math.max(0, Math.round((t - T[S.frames.indexOf(f)]) * 1000));
        plan.push({ id: p.id, f, ms, y: clamp(Math.round(L.y - p.oy), 2, p.c.height - 2), dir: Math.sign((path.to.X - path.from.X) * Math.cos(cam * DEG) + (path.to.Z - path.from.Z) * Math.sin(cam * DEG)) || 1, pt: { x: q.x, y: q.y }, world: { X, Z, H: Hh } });   // đổ theo hướng bay NHÌN THẤY trên khung
      }
      if (!o.pierce) { stop = true; break; }
    }
    if (stop) break;
  }
  const v = clamp(o.v == null ? 0.7 : o.v, 0, 1), seed = o.seed == null ? 17 : o.seed, scene = (sceneList().find(s => s.a <= i0 && i0 <= s.b) || {}).name || '';
  for (const x of plan) {
    const ev = { version: 1, sceneId: scene, id: newId(), frameId: x.f.id, offsetMs: x.ms, actorId: o.actorId || null, partId: o.partId || null, anchor: o.anchor || null, kind: 'break', targetId: x.id, strength: v, seed, point: x.pt };
    hits.push(ev); x.ev = ev;
  }
  return { hits, plan, apply: () => { for (const x of plan) { const p = ppPart(x.id); p.brk = { at: x.f.id, ms: x.ms, y: x.y, dir: x.dir, v, ev: x.ev.id }; } } };
}
// bắn + ghi (1 bước hoàn tác); phim hết sớm thì thêm frame 1/12 s để cây kịp đổ
async function bkShootApply(path, o = {}) {
  const r = bkShoot(path, o); if (!r.plan.length) return r;
  await ppSnapStep(async () => {
    r.apply();
    const T = frameStartTimes(), n = S.frames.length, last = Math.max(...r.plan.map(x => bkStart(ppPart(x.id)))), need = Math.ceil((last + 1.6 - T[n]) * 12), added = [];
    if (need > 0) { const src = S.frames[n - 1]; await ensureLoaded(src); for (let k = 0; k < need; k++) { const g = frameCopyOf(src, false); g.dur = Math.round(1000 / 12); added.push(g); } S.frames.push(...added); loaded.push(...added); }
    S.frames.forEach(f => { f.ver++; f.playKey = ''; });
    return { addedFrames: added };
  });
  return r;
}
function bkReset(p) { if (!p || !p.brk) return; delete p.brk; S.frames.forEach(f => { f.ver++; f.playKey = ''; }); scheduleSave(); requestRender(); }
// sự kiện gãy đã có trong dự án (cho D)
const bkEvents = () => (S.pp ? S.pp.parts.filter(p => p.brk && p.ob).map(p => { const i = S.frames.findIndex(f => f.id === p.brk.at); return { version: 1, id: p.brk.ev, frameId: p.brk.at, offsetMs: p.brk.ms, kind: 'break', targetId: p.id, strength: p.brk.v, cut: p.brk.y, dir: p.brk.dir, lost: i < 0 }; }) : []);
// 💥 Bắn thử vào thân trúc đang chọn: đường bay mẫu ngang qua thân ở độ cao chọn
function bkTestPath(rid, hi, dir, dz) {
  const f = curFrame(), o = bfObjects(f, alStartT(S.cur)).find(q => q.id === rid), st = stgOf(f); if (!o || !st || !o.foot) return null;
  // bay ngang khung (song song với mặt kính máy quay), lệch dz theo hướng nhìn
  const a = c3Unview(st, o.foot.x, o.foot.y, o.dep), cam = c3Ok(st.c) ? st.c.a : 0, k = Math.cos(cam * DEG), n = Math.sin(cam * DEG), scale = stgD() / o.dep, top = Math.max(o.hb[1], 0), Hh = (o.foot.y - top) * hi / scale, span = W * 0.8 / scale;
  const at = u => ({ X: a.X + u * k - (dz || 0) * n, Z: a.Z + u * n + (dz || 0) * k, H: Hh });
  return { from: at(-dir * span), to: at(dir * span) };
}
async function bkDialog(rid) {
  const p = ppPart(rid); if (!bfOb(p)) { toast('Chọn một thân trúc của 🎋 Rừng trúc trước'); return; }
  const O = { hi: 0.4, dir: 1, pierce: false };
  const v = await modal({ title: '💥 Bắn thử cho trúc gãy', html: `<div class="lbl" style="margin-bottom:6px">Đường bay mẫu bay ngang qua <b>${escHtml(lyrName(p))}</b> từ frame này. Cây chạm đầu tiên gãy, ngọn xoay rồi rơi xuống sàn. Mỗi cây chỉ gãy 1 lần.</div>
<div class="lbl">Độ cao vết cắt:</div><div class="grp" role="radiogroup" aria-label="Độ cao vết cắt" style="gap:6px;margin:4px 0 8px">${[[0.25, 'Thấp'], [0.4, 'Giữa'], [0.6, 'Cao']].map(([k, l]) => `<button class="chip${k === O.hi ? ' on' : ''}" data-bkh="${k}" role="radio" aria-label="Cắt ${l}">${l}</button>`).join('')}</div>
<div class="lbl">Hướng bay:</div><div class="grp" role="radiogroup" aria-label="Hướng bay" style="gap:6px;margin:4px 0 8px"><button class="chip on" data-bkd="1" role="radio" aria-label="Trái sang phải">→ Trái sang phải</button><button class="chip" data-bkd="-1" role="radio" aria-label="Phải sang trái">← Phải sang trái</button></div>
<label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="bkPierce" style="width:22px;height:22px" aria-label="Đòn xuyên qua nhiều cây"> Đòn xuyên (gãy cả các cây phía sau trên đường bay)</label>`,
    onOpen: ov => { const grp = (sel, key) => ov.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => { O[key] = +b.dataset[sel === '[data-bkh]' ? 'bkh' : 'bkd']; ov.querySelectorAll(sel).forEach(c => c.classList.toggle('on', c === b)); }));
      grp('[data-bkh]', 'hi'); grp('[data-bkd]', 'dir'); ov.querySelector('#bkPierce').addEventListener('change', e => { O.pierce = e.target.checked; }); },
    buttons: [{ label: 'Huỷ', value: null }, { label: '💥 Bắn thử', value: 'ok', primary: true }] });
  if (v !== 'ok') return;
  const path = bkTestPath(rid, O.hi, O.dir); if (!path) { toast('Thân trúc này cần đứng trên 🏟 sân khấu'); return; }
  const r = await bkShootApply(path, { at: S.cur, ms: 0, dur: 0.5, pierce: O.pierce });
  toast(r.plan.length ? `💥 Gãy ${r.plan.length} cây. ▶ Phát để xem ngọn đổ` : 'Đường bay không chạm cây nào còn nguyên', 3500);
  if (r.plan.length) { playRangeOnce = [S.cur, S.frames.length - 1]; startPlay(); }
}
// Thuộc tính → Layer của thân trúc
function bkRows(s) {
  const p = s.p; if (!bfOb(p)) return [];
  const b = p.brk, ev = b && bkEvents().find(e => e.targetId === p.id), i = ev && !ev.lost ? S.frames.findIndex(f => f.id === b.at) : -1;
  return [{ k: 'bk', label: '💥 Gãy', type: 'btn', get: () => !!b, on: !!b, text: () => (b ? (i < 0 ? 'Mất frame gãy (cây nguyên)' : `Gãy ở frame ${i + 1} + ${b.ms} ms · Bắn lại…`) : 'Bắn thử…'), run: () => bkDialog(p.id) },
    ...(b ? [{ k: 'bk0', label: '  ↺ Cây nguyên', type: 'btn', get: () => 0, text: () => 'Bỏ cú gãy', run: () => bkReset(p) }] : [])];
}
