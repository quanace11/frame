/* ===== 🗡 Đạo cụ + cầm / thả (Võ Lâm E1–E2: bối cảnh + đạo cụ tương tác) =====
   ASSET_CATS.prop = đạo cụ vẽ bằng code (thiết kế gốc): kiếm, đao, gậy, quạt, chén trà, bình rượu, đèn lồng, cuộn giấy
   (cầm được) + bàn, ghế đẩu, tảng đá, bụi tre, bảng gỗ (bối cảnh, đặt như layer, dùng 🎥 Độ sâu để đưa ra tiền cảnh).
   Đạo cụ thêm vào = 1 layer (prAdd) có `p.prop = {k, g: {x, y} chỗ cầm (0..1 của hình), a: hướng trong hình (độ), up}`
   (qua ppPartMeta). 🤲 Cầm (prHold): đặt chỗ cầm của đạo cụ vào đầu cẳng tay, lưỡi vuông góc cẳng tay về phía trên
   (đồ `up` = luôn đứng thẳng), rồi 🎯 gắn chặt (`p.tg` k 'both', attach.js) → đi theo tay ở mọi frame từ frame này;
   lần cầm đầu thì frame trước tắt gắn (`tgo`). Thả (prDrop): từ frame này về sau đạo cụ thôi theo tay, đứng ở chỗ
   đang ở (tư thế layer = ma trận thế giới lúc thả), ⬇ Thả rơi = rơi theo trọng lực tới đất (đáy nhân vật đang cầm), đồ
   dài ngả nằm. Cả 2 = 1 bước undo (ppSnapStep). Hàng 🤲 ở Thuộc tính của layer (prRows). Kho: thả đạo cụ lên nhân vật =
   cầm luôn bằng tay gần chỗ thả (prLibUse). ===== */
const PR_LINE = x => { x.lineJoin = 'round'; x.lineCap = 'round'; x.strokeStyle = AINK; x.lineWidth = 5; };
function prPoly(x, pts, fill) { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fillStyle = fill; x.fill(); PR_LINE(x); x.stroke(); }
function prRect(x, a, b, w, h, fill, r = 4) { x.beginPath(); x.roundRect(a, b, w, h, r); x.fillStyle = fill; x.fill(); PR_LINE(x); x.stroke(); }
function prEll(x, cx, cy, rx, ry, fill) { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); PR_LINE(x); x.stroke(); }
const PR_ITEMS = {
  sword: ['🗡 Kiếm', x => {
    prPoly(x, [[150, 14], [162, 40], [160, 214], [140, 214], [138, 40]], '#dfe6ee');
    x.beginPath(); x.moveTo(150, 34); x.lineTo(150, 208); x.strokeStyle = '#9aa8b6'; x.lineWidth = 3; x.stroke();
    prRect(x, 112, 212, 76, 14, '#c9a227', 6); prRect(x, 141, 226, 18, 50, '#7a3b1e', 5);
    prEll(x, 150, 282, 11, 9, '#c9a227');
    x.beginPath(); x.moveTo(150, 290); x.quadraticCurveTo(136, 300, 128, 296); x.strokeStyle = '#d6332b'; x.lineWidth = 4; x.stroke();
  }],
  saber: ['🔪 Đao', x => {
    prPoly(x, [[146, 214], [146, 60], [160, 22], [184, 40], [178, 120], [168, 214]], '#e6ebf0');
    x.beginPath(); x.moveTo(152, 62); x.quadraticCurveTo(160, 34, 172, 40); x.strokeStyle = '#9aa8b6'; x.lineWidth = 3; x.stroke();
    prEll(x, 157, 218, 30, 9, '#c9a227'); prRect(x, 148, 226, 18, 54, '#3b2a20', 5); prEll(x, 157, 284, 10, 8, '#c9a227');
  }],
  staff: ['🥢 Gậy', x => {
    prRect(x, 142, 8, 16, 284, '#a0703c', 8);
    [44, 256].forEach(y => prRect(x, 139, y, 22, 12, '#5a3a1c', 4));
  }],
  fan: ['🪭 Quạt giấy', x => {
    x.beginPath(); x.moveTo(150, 250); x.arc(150, 250, 150, -Math.PI * 0.82, -Math.PI * 0.18); x.closePath(); x.fillStyle = '#f4ead2'; x.fill(); PR_LINE(x); x.stroke();
    x.beginPath(); x.arc(150, 250, 60, -Math.PI * 0.82, -Math.PI * 0.18); x.strokeStyle = AINK; x.lineWidth = 4; x.stroke();
    for (let i = 0; i <= 8; i++) { const a = -Math.PI * (0.82 - i * 0.08); x.beginPath(); x.moveTo(150 + Math.cos(a) * 60, 250 + Math.sin(a) * 60); x.lineTo(150 + Math.cos(a) * 148, 250 + Math.sin(a) * 148); x.lineWidth = 2; x.strokeStyle = '#8a6a3a'; x.stroke(); }
    x.beginPath(); x.arc(150, 180, 30, 0, Math.PI * 2); x.fillStyle = '#d6332b'; x.fill();
    prRect(x, 143, 236, 14, 50, '#5a3a1c', 5);
  }],
  cup: ['🍵 Chén trà', x => {
    x.beginPath(); x.moveTo(96, 130); x.lineTo(204, 130); x.quadraticCurveTo(200, 196, 150, 200); x.quadraticCurveTo(100, 196, 96, 130); x.closePath(); x.fillStyle = '#e9f1ea'; x.fill(); PR_LINE(x); x.stroke();
    x.beginPath(); x.moveTo(108, 160); x.quadraticCurveTo(150, 176, 192, 160); x.strokeStyle = '#3d7a5a'; x.lineWidth = 6; x.stroke();
    prEll(x, 150, 130, 54, 10, '#b8d4b0'); prRect(x, 126, 198, 48, 12, '#e9f1ea', 4);
    for (const dx of [-16, 8]) { x.beginPath(); x.moveTo(150 + dx, 110); x.bezierCurveTo(150 + dx - 12, 92, 150 + dx + 12, 80, 150 + dx, 62); x.strokeStyle = 'rgba(120,120,120,.6)'; x.lineWidth = 4; x.stroke(); }
  }],
  gourd: ['🍶 Bình rượu', x => {
    prEll(x, 150, 220, 62, 66, '#c98a3a'); prEll(x, 150, 128, 40, 42, '#c98a3a');
    prRect(x, 140, 66, 20, 26, '#5a3a1c', 5);
    x.beginPath(); x.moveTo(110, 168); x.quadraticCurveTo(150, 184, 190, 168); x.strokeStyle = '#d6332b'; x.lineWidth = 8; x.stroke();
  }],
  lantern: ['🏮 Đèn lồng', x => {
    prRect(x, 60, 16, 180, 10, '#5a3a1c', 5);
    x.beginPath(); x.moveTo(150, 26); x.lineTo(150, 74); x.strokeStyle = AINK; x.lineWidth = 3; x.stroke();
    prRect(x, 124, 72, 52, 14, '#3b2a20', 4); prEll(x, 150, 156, 64, 72, '#e0402e'); prRect(x, 124, 224, 52, 14, '#3b2a20', 4);
    for (const dx of [-30, 0, 30]) { x.beginPath(); x.ellipse(150, 156, Math.abs(dx) ? 34 : 2, 70, 0, 0, Math.PI * 2); x.strokeStyle = 'rgba(60,20,10,.55)'; x.lineWidth = 3; x.stroke(); }
    for (const dx of [-8, 0, 8]) { x.beginPath(); x.moveTo(150 + dx, 238); x.lineTo(150 + dx * 1.4, 284); x.strokeStyle = '#c9a227'; x.lineWidth = 4; x.stroke(); }
  }],
  scroll: ['📜 Cuộn giấy', x => {
    prRect(x, 70, 40, 160, 220, '#f4ead2', 2);
    for (let y = 80; y < 240; y += 28) { x.beginPath(); x.moveTo(98, y); x.lineTo(202 - (y % 56 ? 30 : 0), y); x.strokeStyle = '#4a4036'; x.lineWidth = 5; x.stroke(); }
    prRect(x, 56, 28, 188, 18, '#7a3b1e', 9); prRect(x, 56, 254, 188, 18, '#7a3b1e', 9);
  }],
  table: ['🪵 Bàn gỗ', x => {
    prRect(x, 40, 186, 20, 100, '#7a4b25', 4); prRect(x, 240, 186, 20, 100, '#7a4b25', 4);
    prRect(x, 20, 160, 260, 30, '#a0703c', 6);
    x.beginPath(); x.moveTo(40, 176); x.lineTo(260, 176); x.strokeStyle = 'rgba(70,40,20,.5)'; x.lineWidth = 3; x.stroke();
  }],
  stool: ['🪑 Ghế đẩu', x => {
    prRect(x, 96, 200, 16, 90, '#7a4b25', 4); prRect(x, 188, 200, 16, 90, '#7a4b25', 4); prRect(x, 104, 246, 92, 10, '#6a3f1e', 4);
    prRect(x, 80, 182, 140, 24, '#a0703c', 8);
  }],
  rock: ['🪨 Tảng đá', x => {
    prPoly(x, [[30, 286], [52, 200], [110, 150], [176, 142], [240, 186], [272, 286]], '#8d949b');
    x.beginPath(); x.moveTo(110, 170); x.lineTo(132, 230); x.moveTo(190, 168); x.lineTo(214, 214); x.strokeStyle = 'rgba(40,40,40,.5)'; x.lineWidth = 4; x.stroke();
  }],
  bamboo: ['🎋 Bụi tre', x => {
    for (const [bx, h] of [[90, 270], [140, 290], [196, 240]]) {
      prRect(x, bx, 296 - h, 18, h, '#5f9e3c', 6);
      for (let y = 296 - h + 50; y < 290; y += 56) { x.beginPath(); x.moveTo(bx, y); x.lineTo(bx + 18, y); x.strokeStyle = AINK; x.lineWidth = 4; x.stroke(); }
      for (const s of [-1, 1]) { x.beginPath(); x.ellipse(bx + 9 + s * 28, 296 - h + 40, 26, 7, s * -0.5, 0, Math.PI * 2); x.fillStyle = '#7cc25a'; x.fill(); PR_LINE(x); x.lineWidth = 3; x.stroke(); }
    }
  }],
  sign: ['🪧 Bảng gỗ', x => {
    prRect(x, 140, 120, 20, 172, '#6a3f1e', 4); prRect(x, 40, 60, 220, 90, '#b9874a', 8);
    x.beginPath(); x.moveTo(64, 92); x.lineTo(236, 92); x.moveTo(64, 120); x.lineTo(200, 120); x.strokeStyle = 'rgba(60,30,10,.5)'; x.lineWidth = 5; x.stroke();
  }]
};
// chỗ cầm (px trên khung 300×300), hướng trong hình (độ: −90 = lên), up = cầm thì giữ đứng thẳng; không có = không cầm được
const PR_META = {
  sword: { g: [150, 250], a: -90 }, saber: { g: [157, 252], a: -90 }, staff: { g: [150, 200], a: -90 }, fan: { g: [150, 262], a: -90 },
  cup: { g: [150, 200], a: -90, up: 1 }, gourd: { g: [150, 80], a: 90, up: 1 }, lantern: { g: [150, 21], a: 90, up: 1 }, scroll: { g: [150, 37], a: 90, up: 1 }
};
ASSET_CATS.prop = { name: '🗡 Đạo cụ', w: 300, h: 300, rel: 0.5, at: 0.5, items: PR_ITEMS, sets: {} };

// thêm đạo cụ thành 1 layer, nhớ chỗ cầm theo tỉ lệ của hình đã cắt sát
async function prAdd(key, at) {
  const C = ASSET_CATS.prop, k = (W * 0.3 * assetOpt.size) / C.w, src = assetRender('prop', key, k, { ...assetOpt, flip: false });
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, c = makeCanvas(cw, ch); c.getContext('2d').drawImage(src, x0, y0, cw, ch, 0, 0, cw, ch);
  const m = PR_META[key];
  const prop = m ? { k: key, g: { x: (m.g[0] * k - x0) / cw, y: (m.g[1] * k - y0) / ch }, a: m.a, up: m.up || 0 } : { k: key };
  return imgToLayer(c, null, C.items[key][0], at, { prop });
}
const prOf = p => p && p.prop && p.prop.g ? p.prop : null;
// bàn tay của các nhân vật khác: cẳng tay (đầu mút = bàn tay), thiếu thì tay trên
function prHands(rid) {
  if (!S.pp) return [];
  const out = [];
  for (const r of ppRoots()) {
    if (r.id === rid) continue;
    const ps = S.pp.parts.filter(p => ppCharOf(p) === r.id);
    for (const side of ['L', 'R']) {
      const h = ps.find(p => p.role === 'fore' + side) || ps.find(p => p.role === 'arm' + side);
      if (h) out.push([h.id, `${lyrName(r)} · Tay ${side === 'L' ? 'trái' : 'phải'}`]);
    }
  }
  return out;
}
// ma trận thế giới → tư thế của mảnh gốc (dx, dy, r, sx, sy, fl), trừ 〰 đường đi lip.mv của frame
function prPoseFromM(p, M, f) {
  const det = M[0] * M[3] - M[1] * M[2], fl = det < 0;
  const a = fl ? -M[0] : M[0], b = fl ? -M[1] : M[1], s = Math.hypot(a, b) || 1, r = Math.atan2(b, a) / DEG, sy = Math.abs(det) / s;
  const P = mApply(M, p.px, p.py), mv = f.lip && f.lip.mv && f.lip.mv[p.id];
  const q = { dx: P.x - p.px - (mv ? mv.x : 0), dy: P.y - p.py - (mv ? mv.y : 0), r, sx: s, sy };
  if (fl) q.fl = 1;
  return q;
}
function prSetPose(f, rid, q) { const o = ppQ(f, rid); for (const k of ['dx', 'dy', 'r', 'sx', 'sy', 'fl', 'tgo']) delete o[k]; Object.assign(o, q); ppLayerSetKey(f, rid, true); markEdited(f); }
// đáy (toạ độ khung) của nhân vật ở frame f = mặt đất khi thả rơi
function prBottom(f, rid) {
  const pose = ppPoseFor(f), M = ppMats(pose); let y = -Infinity;
  for (const p of lyrParts(rid)) {
    const q = pose && pose[p.id]; if ((q && q.h) || !p.c || !M[p.id]) continue;
    const im = ppImg(p, q);
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) y = Math.max(y, mApply(M[p.id], im.x + a * im.c.width, im.y + b * im.c.height).y);
  }
  return y > -Infinity ? y : null;
}
// 🤲 cầm bằng tay `hid` từ frame đang xem trở đi
async function prHold(rid, hid) {
  const p = ppPart(rid), h = ppPart(hid), m = prOf(p);
  if (!p || !h || p.parent) return false;
  if (tgUnder(hid, rid)) { toast('Không cầm bằng chính nó được', 2000); return false; }
  await ppSnapStep(() => {
    const f = curFrame(), first = !p.tg || p.tg.id !== hid;
    p.tg = null;
    if (f.pp && f.pp[rid]) delete f.pp[rid].tgh;   // 🥢 người cầm theo frame (qinggong.js) nhường cho cái mới
    const M = ppMats(ppPoseFor(f)), Mh = M[hid], tip = h.tip || ppTipOf(h), H0 = mApply(Mh, tip.x, tip.y), J = mApply(Mh, h.px, h.py);
    const q0 = (f.pp && f.pp[rid]) || {}, s = Math.abs(q0.sx || 1);
    const ga = m || { g: { x: 0.5, y: 0.5 }, a: -90, up: 1 }, G = { x: p.ox + ga.g.x * p.c.width, y: p.oy + ga.g.y * p.c.height };
    let th = 0;
    if (!ga.up) {   // lưỡi vuông góc với cẳng tay, phía hướng lên
      const phi = Math.atan2(H0.y - J.y, H0.x - J.x), c1 = phi - Math.PI / 2, c2 = phi + Math.PI / 2, psi = Math.sin(c1) < Math.sin(c2) ? c1 : c2;
      th = psi - ga.a * DEG;
    }
    // chỗ cầm nằm hơi lùi vào lòng bàn tay
    const Hx = H0.x + (J.x - H0.x) * 0.08, Hy = H0.y + (J.y - H0.y) * 0.08;
    const Mw = mMul(mMul(mMul(mT(Hx, Hy), mR(th)), mS(s, s)), mT(-G.x, -G.y));
    prSetPose(f, rid, prPoseFromM(p, Mw, f));
    tgLink(p, hid, 'both');
    S.frames.forEach((fr, j) => {
      if (j === S.cur) return;
      if (j > S.cur) { const o = ppQ(fr, rid); delete o.tgo; delete o.tgh; ppLayerSetKey(fr, rid, true); markEdited(fr); }
      else if (first) { const o = ppQ(fr, rid); o.tgo = 1; ppLayerSetKey(fr, rid, true); markEdited(fr); }
    });
    S.frames.forEach(fr => fr.ver++);
  });
  ppSyncBar(); requestRender();
  toast(`🤲 ${lyrName(p)} trong tay ${(prHands(rid).find(x => x[0] === hid) || ['', ''])[1]} — đi theo tay từ frame này`, 2600);
  return true;
}
// thả từ frame đang xem: đứng yên chỗ đó, hoặc ⬇ rơi xuống đất
async function prDrop(rid, fall) {
  const p = ppPart(rid), th = curFrame().pp && curFrame().pp[rid] && curFrame().pp[rid].tgh, t0 = th || p.tg; if (!p || !t0) return false;
  await ppSnapStep(() => {
    const f = curFrame(), M0 = ppMats(ppPoseFor(f))[rid], hold = ppPart(t0.id), holder = hold && ppCharOf(hold);
    let ground = H * 0.94;
    if (holder) { const b = prBottom(f, holder); if (b != null) ground = Math.min(H, b); }
    const m = prOf(p) || {}, lie = !m.up && fall;
    const corners = Mx => [[p.ox, p.oy], [p.ox + p.c.width, p.oy], [p.ox, p.oy + p.c.height], [p.ox + p.c.width, p.oy + p.c.height]].map(([x, y]) => mApply(Mx, x, y));
    // góc nằm: trục lưỡi về ngang gần nhất
    const cen = mApply(M0, p.ox + p.c.width / 2, p.oy + p.c.height / 2);
    const axis = Math.atan2(M0[1], M0[0]) + (m.a || 0) * DEG, flat = Math.round(axis / Math.PI) * Math.PI, turn = lie ? flat - axis : 0;
    const g = H * 3.2;   // px/s²
    let t = 0, landed = !fall, Mlast = M0, yOff = 0;
    for (let j = S.cur; j < S.frames.length; j++) {
      const fr = S.frames[j];
      let Mj = Mlast;
      if (j > S.cur && !landed) {
        t += (S.frames[j - 1].dur || 100) / 1000;
        yOff = 0.5 * g * t * t;
        const k = Math.min(1, t / 0.45), R = mMul(mMul(mT(cen.x, cen.y + yOff), mR(turn * k)), mT(-cen.x, -cen.y));
        Mj = mMul(R, M0);
        const bot = Math.max(...corners(Mj).map(c => c.y));
        if (bot >= ground) { Mj = mMul(mT(0, ground - bot), Mj); landed = true; }
        Mlast = Mj;
      }
      prSetPose(fr, rid, { ...prPoseFromM(p, Mj, fr), tgo: 1 });
    }
    S.frames.forEach(fr => fr.ver++);
  });
  ppSyncBar(); requestRender();
  toast(fall ? '⬇ Thả rơi từ frame này' : '✋ Buông tay: đạo cụ nằm yên từ frame này', 2200);
  return true;
}
const prHeldAt = (p, f) => !!(p && p.tg && p.tg.k === 'both' && tgOn(p, ppPoseFor(f)));
// Thuộc tính → Layer (props-panel.js): layer 1 mảnh / đạo cụ, có tay để cầm
function prRows(s) {
  const p = s.p, f = s.f; if (!p || p.parent) return [];
  if (!p.prop && lyrParts(p.id).length > 1) return [];
  const hands = prHands(p.id); if (!hands.length) return [];
  const rows = [{ k: 'prh', label: '🤲 Cầm bằng', type: 'select', opts: [['', 'Không ai cầm'], ...hands],
    get: () => (prHeldAt(p, f) ? p.tg.id : ''), set: v => (v ? prHold(p.id, v) : prDrop(p.id, false)) }];
  if (prHeldAt(p, f)) rows.push({ k: 'prd', label: 'Thả ở frame này', type: 'btn2', get: () => p.tg.id, btns: [['⬇ Thả rơi', () => prDrop(p.id, true)], ['✋ Buông tại chỗ', () => prDrop(p.id, false)]] });
  return rows;
}
// 📚 Kho: chạm = layer đạo cụ; thả lên nhân vật = cầm bằng tay gần chỗ thả
async function prLibUse(key, pt) {
  const at = typeof libCharAt === 'function' ? libCharAt(pt) : null;
  const p = await prAdd(key, at ? null : pt); if (!p) return false;
  if (at && PR_META[key]) {
    const M = ppMats(ppPoseFor(curFrame()));
    const hs = prHands(p.id).filter(([id]) => ppCharOf(ppPart(id)) === at.rid).map(([id]) => { const h = ppPart(id), tp = h.tip || ppTipOf(h), P = mApply(M[id], tp.x, tp.y); return [id, Math.hypot(P.x - pt.x, P.y - pt.y)]; }).sort((a, b) => a[1] - b[1]);
    if (hs.length) await prHold(p.id, hs[0][0]);
  }
  return true;
}
function prOpenLib() { sdOpen('kho'); if (typeof LIB !== 'undefined') { LIB.tab = 'asset'; LIB.fav = false; LIB.q = 'Đạo cụ'; const q = $('#libQ'); if (q) q.value = LIB.q; libSync(); } }
