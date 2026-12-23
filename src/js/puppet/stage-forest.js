/* ===== 🎋 Rừng trúc 2.5D (Frame VL B2, docs/2.5d-chia-viec.md) =====
   Một lần chèn = 1 bước hoàn tác, mọi lớp là layer riêng (mảnh gốc 1 mảnh, vẽ bằng code, thiết kế gốc), từ sau ra trước:
     🏔 Trời + núi (nền sạch, Rất xa) · 🎋 Rừng trúc xa (Xa) · 🟫 Sàn đất (Giữa) · Thân trúc 1…N (đứng trên 🏟 sân khấu)
     · [nhân vật] · 🌿 Trúc tiền cảnh (Rất gần, chỉ ở 2 mép, chừa giữa khung cho mặt nhân vật).
   Không lớp nền nào có hình thân trúc sẽ gãy: ẩn 1 thân trúc là thấy rừng xa + sàn phía sau.
   Lớp xa rộng hơn khung (BF_WIDE) để camera lia/zoom không lộ mép. Lia máy: 🎥 độ sâu (z-depth.js) cho lớp gần chạy
   nhanh hơn lớp xa; thân trúc đứng trên sân khấu (stage.js) nên co theo độ xa, xếp xa → gần với nhân vật (người đi sau
   cây thì cây che người) và ppHit chọn đúng vật ở chỗ chồng hình.
   Vật thể: mảnh gốc có `p.ob = {k: 'bamboo', n: 'truc-1', hb: [x0, y0, x1, y1]}` (toạ độ pixel trong hình mảnh, qua
   ppPartMeta nên lưu, ZIP, 🧍 Kho, undo tự động; object mới mỗi lần đổi). Vùng va chạm chỉnh ở Thuộc tính → Layer
   (`bfRows`), khung đứt vàng trên khung vẽ khi chọn layer đó (`bfDraw`).
   Bàn giao cho D/B3: `bfObjects(f)` = [{id, n, k, name, hb: [x0, y0, x1, y1] trên khung (sau tư thế + sân khấu, trước
   camera), Z, foot}] (ẩn ở frame đó thì không có). */
const BF_WIDE = 1.3;             // lớp xa: bề ngang = 1,3 × khung
const BF_COUNTS = [3, 5, 7];
const BF = { n: 5 };
const bfHy = () => Math.round(H * (W >= H ? 0.46 : 0.5));   // chân trời của tranh (không có sân khấu thì đặt sân khấu theo nó)
const bfRy = hy => Math.round(hy + (H - hy) * 0.72);
// màu: cổ phong xanh xám, sàn đất ấm
const BF_COL = { sky0: '#c9d3d6', sky1: '#e9ece4', mtn: ['#aab8bd', '#93a6ac', '#7f9399'], far: '#8fa894', floor0: '#d9c29a', floor1: '#a8875c', stalk: '#5f9c56', stalkD: '#3d6e3a', leaf: '#4f8f49', leafD: '#36703a' };
// 🏔 trời + núi: nền sạch, không cây (w = W·BF_WIDE)
function bfDrawSky(x, w, h, hy) {
  const g = x.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, BF_COL.sky0); g.addColorStop(1, BF_COL.sky1); x.fillStyle = g; x.fillRect(0, 0, w, hy + h * 0.02);
  // khoảng sáng sau đầu nhân vật: quầng nhạt giữa trời
  const r = x.createRadialGradient(w / 2, hy * 0.62, 0, w / 2, hy * 0.62, w * 0.28); r.addColorStop(0, 'rgba(255,253,240,.55)'); r.addColorStop(1, 'rgba(255,253,240,0)'); x.fillStyle = r; x.fillRect(0, 0, w, hy);
  BF_COL.mtn.forEach((c, k) => {
    const base = hy + h * 0.01, top = hy - h * (0.24 - k * 0.06); x.beginPath(); x.moveTo(0, base);
    for (let i = 0; i <= 24; i++) { const u = i / 24, n = Math.sin(u * 9.1 + k * 2.3) * 0.5 + Math.sin(u * 23.7 + k) * 0.22 + Math.sin(u * 4.2 + k * 5) * 0.4; x.lineTo(u * w, top + (base - top) * (0.45 + 0.35 * n)); }
    x.lineTo(w, base); x.closePath(); x.globalAlpha = 0.55 + k * 0.15; x.fillStyle = c; x.fill(); x.globalAlpha = 1;
    x.strokeStyle = 'rgba(70,90,96,.25)'; x.lineWidth = Math.max(1, w / 1600); x.stroke();
  });
  const m = x.createLinearGradient(0, hy - h * 0.08, 0, hy + h * 0.02); m.addColorStop(0, 'rgba(236,240,232,0)'); m.addColorStop(1, 'rgba(236,240,232,.85)'); x.fillStyle = m; x.fillRect(0, hy - h * 0.08, w, h * 0.1);
}
// 1 thân trúc (bx = giữa gốc, base = y gốc, hh = cao, sw = bề ngang thân); leaves = số chùm lá
function bfStalk(x, bx, base, hh, sw, col, colD, leaves, seed) {
  const rnd = k => { const v = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const lean = (rnd(1) - 0.5) * sw * 1.4, top = base - hh, seg = 6 + Math.floor(rnd(2) * 3);
  x.save(); x.lineCap = 'round';
  const g = x.createLinearGradient(bx - sw / 2, 0, bx + sw / 2, 0); g.addColorStop(0, colD); g.addColorStop(0.35, col); g.addColorStop(1, colD);
  x.beginPath(); x.moveTo(bx - sw / 2, base); x.quadraticCurveTo(bx - sw / 2 + lean * 0.4, base - hh * 0.5, bx - sw * 0.38 + lean, top);
  x.lineTo(bx + sw * 0.38 + lean, top); x.quadraticCurveTo(bx + sw / 2 + lean * 0.4, base - hh * 0.5, bx + sw / 2, base); x.closePath(); x.fillStyle = g; x.fill();
  x.strokeStyle = 'rgba(30,60,30,.55)'; x.lineWidth = Math.max(1, sw * 0.06); x.stroke();
  for (let i = 1; i < seg; i++) { const t = i / seg, y = base - hh * t, cx = bx + lean * t * t; x.beginPath(); x.moveTo(cx - sw * 0.5, y); x.quadraticCurveTo(cx, y + sw * 0.12, cx + sw * 0.5, y); x.strokeStyle = 'rgba(30,58,30,.6)'; x.lineWidth = Math.max(1, sw * 0.09); x.stroke(); }
  for (let j = 0; j < leaves; j++) {
    const t = 0.55 + rnd(10 + j) * 0.42, y = base - hh * t, cx = bx + lean * t * t, side = j % 2 ? 1 : -1, len = sw * (2.2 + rnd(20 + j) * 1.6);
    x.beginPath(); x.moveTo(cx, y); x.lineTo(cx + side * len * 0.55, y - len * 0.3); x.strokeStyle = colD; x.lineWidth = Math.max(1, sw * 0.08); x.stroke();
    for (let q = 0; q < 3; q++) aArenaLeaf(x, cx + side * len * (0.3 + q * 0.12), y - len * (0.16 + q * 0.06), len * (0.55 - q * 0.08), side > 0 ? 0.25 + q * 0.35 : Math.PI - 0.25 - q * 0.35, q % 2 ? BF_COL.leafD : BF_COL.leaf);
  }
  x.restore();
}
// 🎋 rừng trúc xa: nhiều thân mảnh, nhạt, sương dưới gốc
function bfDrawForest(x, w, h, hy) {
  for (let k = 0; k < 2; k++) for (let i = 0; i < 34; i++) {
    const u = (i + 0.5 + (k ? 0.45 : 0)) / 34, r = Math.sin(i * 7.31 + k * 3.7) * 0.5 + 0.5, base = hy + h * (0.035 + k * 0.03), hh = h * (0.42 + r * 0.22) + hy * 0.4;
    x.globalAlpha = k ? 0.62 : 0.38; bfStalk(x, u * w, base, hh, w * (k ? 0.0062 : 0.0045), k ? '#86a687' : '#a3b9a3', k ? '#6c8d6d' : '#8aa38b', 2, i + k * 50);
  }
  x.globalAlpha = 1;
  const m = x.createLinearGradient(0, hy - h * 0.12, 0, hy + h * 0.08); m.addColorStop(0, 'rgba(233,237,228,0)'); m.addColorStop(1, 'rgba(233,237,228,.8)'); x.fillStyle = m; x.fillRect(0, hy - h * 0.12, w, h * 0.2);
}
// 🟫 sàn đất ấm (từ chân trời xuống đáy), nét xa mảnh
function bfDrawFloor(x, w, h, hy) {
  const g = x.createLinearGradient(0, hy, 0, h); g.addColorStop(0, BF_COL.floor0); g.addColorStop(1, BF_COL.floor1); x.fillStyle = g; x.fillRect(0, hy, w, h - hy);
  for (let i = 0; i < 70; i++) { const r = Math.sin(i * 12.7) * 0.5 + 0.5, t = Math.pow((Math.sin(i * 4.13) * 0.5 + 0.5), 1.4), y = hy + (h - hy) * t, s = 0.3 + t;
    x.beginPath(); x.ellipse(r * w, y, w * 0.012 * s, h * 0.003 * s, 0, 0, 7); x.fillStyle = `rgba(110,82,50,${0.12 + 0.15 * t})`; x.fill(); }
  for (let i = 0; i < 9; i++) { const t = Math.pow((i + 1) / 10, 1.5), y = hy + (h - hy) * t; x.beginPath(); x.moveTo(w * (0.1 + 0.07 * Math.sin(i)), y); x.quadraticCurveTo(w * 0.5, y + h * 0.004, w * (0.9 - 0.06 * Math.cos(i)), y); x.strokeStyle = `rgba(120,90,55,${0.08 + 0.1 * t})`; x.lineWidth = Math.max(1, w / 1200 * (0.5 + t)); x.stroke(); }
}
// 🌿 trúc tiền cảnh: 2 mép, giữa khung trống
function bfDrawFront(x, w, h) {
  const side = (bx, dir) => {
    bfStalk(x, bx, h * 1.02, h * 1.15, w * 0.045, '#2f6a34', '#1f4d24', 0, 7 + dir);
    bfStalk(x, bx + dir * w * 0.05, h * 1.02, h * 1.05, w * 0.03, '#3a7c40', '#27572b', 0, 11 + dir);
    for (let j = 0; j < 7; j++) aArenaLeaf(x, bx + dir * w * 0.02, h * (0.06 + j * 0.12), Math.min(w, h) * (0.12 + (j % 3) * 0.02), dir > 0 ? 0.2 + (j % 3) * 0.25 : Math.PI - 0.2 - (j % 3) * 0.25, j % 2 ? '#3f8749' : '#2f6d37');
  };
  side(w * 0.025, 1); side(w * 0.975, -1);
}
// 1 thân trúc riêng (hình mảnh): cao hh, gốc ở đáy hình; trả {c, hb}
function bfTrunkCanvas(hh, sw, seed) {
  const cw = Math.ceil(sw * 7), ch = Math.ceil(hh + sw), c = makeCanvas(cw, ch), x = c.getContext('2d');
  bfStalk(x, cw / 2, ch - 1, hh, sw, BF_COL.stalk, BF_COL.stalkD, 6, seed);
  return { c, hb: [Math.round(cw / 2 - sw * 0.6), Math.round(ch - 1 - hh * 0.98), Math.round(cw / 2 + sw * 0.6), ch - 1] };
}
// chỗ đứng các thân trúc: x (0..1 khung), t = độ xa trên sàn (0 = chân trời, 1 = đường chuẩn); chừa giữa khung
const bfSpots = n => [[0.2, 0.42], [0.8, 0.5], [0.36, 0.22], [0.64, 0.3], [0.1, 0.62], [0.9, 0.7], [0.5, 0.12]].slice(0, n);
function bfMakeParts(n) {
  const hy = bfHy(), wide = Math.round(W * BF_WIDE), ox = Math.round((W - wide) / 2), mk = (w, h, fn) => { const c = makeCanvas(w, h); fn(c.getContext('2d')); return c; };
  const layer = (name, c, x0, y0, extra) => ({ id: newId(), name, lname: name, role: '', parent: null, z: 0, ox: x0, oy: y0, px: x0 + c.width / 2, py: y0 + c.height, c, alts: [], ...(extra || {}) });
  const sky = layer('🏔 Trời + núi', mk(wide, Math.round(hy + H * 0.03), x => bfDrawSky(x, wide, H, hy)), ox, 0, { zd: 2, lk: 1 });
  const far = layer('🎋 Rừng trúc xa', mk(wide, Math.round(hy + H * 0.12), x => bfDrawForest(x, wide, H, hy)), ox, 0, { zd: 1, lk: 1 });
  const floor = layer('🟫 Sàn đất', mk(W, H - hy + 2, x => { x.translate(0, -hy + 2); bfDrawFloor(x, W, H, hy); }), 0, hy - 2, { lk: 1 });
  const front = layer('🌿 Trúc tiền cảnh', mk(W, H, x => bfDrawFront(x, W, H)), 0, 0, { zd: -2 });
  const ry = bfRy(hy), trunks = bfSpots(n).map(([u], k) => {
    const sw = W * 0.028, t = bfTrunkCanvas(H * 2.1, sw, 31 + k * 17), x0 = Math.round(u * W - t.c.width / 2), y0 = Math.round(ry - t.c.height + 1);
    return layer('Thân trúc ' + (k + 1), t.c, x0, y0, { ob: { k: 'bamboo', n: 'truc-' + (k + 1), hb: t.hb } });
  });
  return { hy, ry, sky, far, floor, front, trunks };
}
// chèn rừng trúc vào cảnh đang xem (1 bước hoàn tác). Trả {ids}
async function bfInsert(o = {}) {
  const n = clamp(Math.round(o.n || BF.n), 1, 7), P = bfMakeParts(n), all = [P.sky, P.far, P.floor, ...P.trunks, P.front];
  for (const p of all) await encodePart(p);
  const scene = stgScene(), inScene = new Set(scene.map(f => f.id)), ids = all.map(p => p.id);
  await ppSnapStep(() => {
    const old = S.pp ? [...S.pp.parts] : [];
    all.forEach((p, i) => { p.z = i; });
    ppPushChar(all);
    // nền ra sau mọi thứ đã có, trúc tiền cảnh lên trên cùng
    const back = [P.sky, P.far, P.floor, ...P.trunks], minZ = old.reduce((m, q) => Math.min(m, q.z), 0);
    back.forEach((p, i) => { p.z = minZ - back.length - 1 + i; }); P.front.z = S.pp.parts.reduce((m, q) => Math.max(m, q.z), 0) + 1; ppRenormZ();
    // hiện ở mọi frame của cảnh này (ppPushChar ẩn ở frame trước), ẩn ở cảnh khác
    S.frames.forEach(f => ppOffEdit(f, off => { for (const id of ids) off[id] = inScene.has(f.id) ? 0 : 1; }));
    // thân trúc đứng trên sân khấu: dùng sân khấu sẵn có của cảnh, chưa có thì đặt theo chân trời của tranh
    stgPut(scene, st => { const s = st || { hy: P.hy, ry: P.ry, on: {} }; s.ns = { ...(s.ns || {}) }; P.trunks.forEach(t => { s.on[t.id] = 1; s.ns[t.id] = 1; }); return s; });   // thân trúc không cần 🌑 bóng elip
    // mỗi thân ở 1 độ xa trên sàn (dời bàn chân lên phía chân trời)
    const spots = bfSpots(n);
    P.trunks.forEach((t, k) => { const st = stgOf(curFrame()), y = st.hy + (st.ry - st.hy) * spots[k][1]; for (const f of scene) { const q = ppQ(f, t.id); q.dy = (q.dy || 0) + (y - P.ry); } });
    S.frames.forEach(f => { f.ver++; f.playKey = ''; });
  });
  ppShowAdded(); ppSel = null;
  toast(`🎋 Đã chèn rừng trúc: ${n} thân trúc riêng (đứng trên sân khấu), nền sạch, rừng xa, sàn, trúc tiền cảnh. Bảng → Layer để ẩn/sửa từng lớp`, 5000);
  return { ids, trunks: P.trunks.map(t => t.id) };
}
async function bfDialog() {
  const v = await modal({ title: '🎋 Rừng trúc 2.5D',
    html: `<div class="lbl" style="margin-bottom:8px">Chèn 1 lần cho cảnh đang xem: nền sạch (trời + núi), rừng trúc xa, sàn đất, các thân trúc riêng có vùng va chạm, trúc tiền cảnh ở 2 mép. Khi camera lia, lớp gần chạy nhanh hơn lớp xa.</div>
<div class="lbl">Số thân trúc riêng:</div><div class="grp" role="radiogroup" aria-label="Số thân trúc riêng" style="gap:6px;margin:6px 0">${BF_COUNTS.map(n => `<button class="chip${n === BF.n ? ' on' : ''}" data-bfn="${n}" role="radio" aria-checked="${n === BF.n}" aria-label="${n} thân trúc">${n}</button>`).join('')}</div>`,
    onOpen: ov => ov.querySelectorAll('[data-bfn]').forEach(b => b.addEventListener('click', () => { BF.n = +b.dataset.bfn; ov.querySelectorAll('[data-bfn]').forEach(c => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); }); })),
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Chèn rừng trúc', value: 'ok', primary: true }] });
  if (v === 'ok') return bfInsert({ n: BF.n });
}
/* --- vật thể + vùng va chạm --- */
const bfOb = p => (p && !p.parent && p.ob) || null;
// vật thể trong frame f: vùng va chạm trên khung (sau tư thế + sân khấu, trước camera)
function bfObjects(f, t) {
  if (!S.pp || !f) return [];
  if (t == null) { const i = S.frames.indexOf(f); t = i < 0 ? null : alStartT(i); }
  const P = ppPoseFor0(f), M = ppMats(P), d = STG_ON.get(M), out = [];
  for (const p of S.pp.parts) {
    const ob = bfOb(p); if (!ob || !M[p.id] || p.lh || (P && P[p.id] && P[p.id].h) || ppOffAt(f, p.id)) continue;
    const cut = typeof bkCut === 'function' ? bkCut(p, t) : null, [x0, y00, x1, y1] = ob.hb, y0 = cut == null ? y00 : Math.max(y00, cut);   // 💥 cây đã gãy: chỉ còn gốc
    const c = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([u, v]) => mApply(M[p.id], p.ox + u, p.oy + v));
    const xs = c.map(q => q.x), ys = c.map(q => q.y), g = d && d.get(p.id), st = stgOf(f);
    if (g && g.x < -5e4) continue;   // 🎥 ở sát hoặc sau lưng máy: không vẽ nên không va chạm
    const dep = g && st ? stgD() / g.s : null;   // độ xa theo hướng nhìn
    out.push({ id: p.id, n: ob.n, k: ob.k, name: lyrName(p), hb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], Z: dep ? c3Unview(st, g.x, g.y, dep).Z : null, dep, foot: g ? { x: g.x, y: g.y } : null });
  }
  return out;
}
function bfSetHb(p, fn) { const ob = bfOb(p); if (!ob) return; const hb = fn([...ob.hb]), w = p.c ? p.c.width : 1e4, h = p.c ? p.c.height : 1e4;
  hb[0] = clamp(Math.round(hb[0]), 0, w - 1); hb[2] = clamp(Math.round(hb[2]), hb[0] + 1, w); hb[1] = clamp(Math.round(hb[1]), 0, h - 1); hb[3] = clamp(Math.round(hb[3]), hb[1] + 1, h);
  p.ob = { ...ob, hb }; S.frames.forEach(f => f.ver++); scheduleSave(); requestRender(); }
// Thuộc tính → Layer: tên vật thể + vùng va chạm (% của hình)
function bfRows(s) {
  const p = s.p, ob = bfOb(p); if (!ob || !p.c) return [];
  const w = p.c.width, h = p.c.height, num = (k, label, get, set) => ({ k, label, type: 'num', unit: '%', step: 0.5, dec: 0, min: 0, max: 100, get: () => Math.round(get(bfOb(p).hb)),
    begin: () => ({ o0: p.ob }), live: (c, v) => { p.ob = c.o0; const ob1 = { ...c.o0, hb: [...c.o0.hb] }; set(ob1.hb, clamp(v, 0, 100)); p.ob = ob1; S.frames.forEach(f => f.ver++); requestRender(); },
    commit: (c, v) => { p.ob = c.o0; bfSetHb(p, hb => { set(hb, clamp(v, 0, 100)); return hb; }); } });
  return [{ k: 'bfo', label: '🎋 Vật thể', type: 'btn', get: () => 0, text: () => `${ob.n} (va chạm: khung vàng)`, run: () => toast(`Mã vật thể: ${ob.n} · id layer ${p.id}`, 3000) },
    num('bfw', '  Va chạm rộng', hb => (hb[2] - hb[0]) / w * 100, (hb, v) => { const cx = (hb[0] + hb[2]) / 2, half = Math.max(0.5, v / 100 * w / 2); hb[0] = cx - half; hb[2] = cx + half; }),
    num('bft', '  Va chạm từ (đỉnh)', hb => hb[1] / h * 100, (hb, v) => { hb[1] = Math.min(v / 100 * h, hb[3] - 1); }),
    num('bfb', '  Va chạm tới (gốc)', hb => hb[3] / h * 100, (hb, v) => { hb[3] = Math.max(v / 100 * h, hb[1] + 1); })];
}
// khung đứt vàng = vùng va chạm của layer vật thể đang chọn (khung vẽ, chế độ ⬚ Cả nhóm)
function bfDraw(c, f, px) {
  const sel = ppSel && ppPart(ppSel), rid = sel && (ppCharOf(sel) || sel.id), o = rid && bfObjects(f).find(q => q.id === rid); if (!o) return;
  const [x0, y0, x1, y1] = o.hb; c.save(); c.setLineDash([8 * px, 5 * px]); c.lineWidth = 2.5 * px; c.strokeStyle = '#ffb21e'; c.strokeRect(x0, y0, x1 - x0, y1 - y0);
  c.setLineDash([]); c.fillStyle = '#ffb21e'; c.font = `bold ${Math.round(14 * px)}px sans-serif`; c.fillText(o.n, x0, y0 - 6 * px); c.restore();
}
