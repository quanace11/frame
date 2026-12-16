/* ===== 🎞 Xuất Lottie (.json: nét vector chạy được trên web, app, After Effects) ===== */
// Định dạng `lottie` của hộp 🎬 Xuất video (XF_FMTS). Mỗi frame = 1 layer hình (ty 4) hiện đúng khoảng thời gian của frame
// (ip…op theo `frameStartTimes`, `LOT_FR` khung/giây); frame liền nhau có nét y hệt được gộp thành 1 layer dài hơn.
// Nét ở lớp Nét được vẽ lại qua `lotRec()` = canvas giả (như `svRec` của svg-export.js) ghi moveTo/lineTo/bezierCurveTo/
// quadraticCurveTo/arc thành đường Bézier của Lottie (`sh`: v, i, o tương đối), fill/stroke thành `fl`/`st` (hoặc `gf`/`gs`
// chuyển màu), nên hình giống hệt `drawVec`: hình ⬛, ✒ Bézier, lỗ ◐ (evenodd = r 2), nét dày mỏng 🖌, độ đậm.
// `S.xfOpt.ltBg`: 'none' = chỉ nét (nền trong suốt); 'img' = phần còn lại của frame thành 1 ảnh PNG (layer ảnh ty 2, asset
// nhúng base64) nằm dưới nét. Chữ, camera, hiệu ứng, âm thanh không vào Lottie. Đoạn = ✂ Xuất một đoạn (`xsIdx`).

const LOT_FR = 30;
const LOT_BG = { none: '🔷 Chỉ nét vector', img: '🖼 Kèm hình vẽ (ảnh)' };
const lotOpt = () => ({ bg: LOT_BG[S.xfOpt.ltBg] ? S.xfOpt.ltBg : 'none' });
const lotN = v => +(+v).toFixed(2);
const lotV = k => ({ a: 0, k });
// any CSS colour → [r, g, b, a] in 0..1 (the browser parses it)
const LOT_CC = new Map();
function lotColor(c) {
  const key = String(c || '#000'); if (LOT_CC.has(key)) return LOT_CC.get(key);
  const x = lotColor.cx || (lotColor.cx = makeCanvas(1, 1).getContext('2d', { willReadFrequently: true }));
  x.clearRect(0, 0, 1, 1); x.fillStyle = '#000'; x.fillStyle = key; x.fillRect(0, 0, 1, 1);
  const d = x.getImageData(0, 0, 1, 1).data, a = d[3] / 255;
  const out = a > 0 ? [d[0] / 255 / a, d[1] / 255 / a, d[2] / 255 / a, a].map(v => Math.min(1, lotN(v * 1000) / 1000)) : [0, 0, 0, 0];
  if (LOT_CC.size > 500) LOT_CC.clear(); LOT_CC.set(key, out); return out;
}
const lotTr = () => ({ ty: 'tr', p: lotV([0, 0]), a: lotV([0, 0]), s: lotV([100, 100]), r: lotV(0), o: lotV(100), sk: lotV(0), sa: lotV(0) });
const LOT_CAP = { butt: 1, round: 2, square: 3 }, LOT_JOIN = { miter: 1, round: 2, bevel: 3 };

// canvas giả: đủ lệnh mà drawVec / wdDraw / strokePath dùng → các nhóm hình Lottie (thứ tự vẽ: cái đầu mảng ở trên cùng)
function lotRec() {
  const groups = [], stack = []; let subs = [], cur = null, cp = null;
  const KEYS = ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'globalAlpha', 'globalCompositeOperation'];
  const start = (x, y) => { cp = null; cur = { v: [[x, y]], i: [[0, 0]], o: [[0, 0]], c: false }; subs.push(cur); };
  const last = () => cur.v[cur.v.length - 1];
  const add = (x, y, ix, iy) => { cur.v.push([x, y]); cur.i.push([ix, iy]); cur.o.push([0, 0]); };
  const cubic = (a, b, c, e, x, y) => {
    if (!cur) start(a, b); const p = last(); cur.o[cur.o.length - 1] = [a - p[0], b - p[1]]; add(x, y, c - x, e - y);
  };
  const grad = (t, s, e, extra) => ({ lot: true, t, s, e, ...extra, stops: [], addColorStop(o, c) { this.stops.push([o, c]); } });
  const paint = (v, alpha) => {
    if (v && v.lot) {
      const st = v.stops.slice().sort((a, b) => a[0] - b[0]), col = [], op = [];
      for (const [o, c] of st) { const k = lotColor(c); col.push(lotN(o), k[0], k[1], k[2]); op.push(lotN(o), k[3]); }
      const g = { p: st.length, k: lotV(col.concat(op.some((x, i) => i % 2 && x < 1) ? op : [])) };
      return { grad: { t: v.t, s: lotV([lotN(v.s[0]), lotN(v.s[1])]), e: lotV([lotN(v.e[0]), lotN(v.e[1])]), g, ...(v.t === 2 ? { h: lotV(0), a: lotV(0) } : {}) }, o: lotN(alpha * 100) };
    }
    const k = lotColor(v); return { c: lotV([k[0], k[1], k[2], 1]), o: lotN(alpha * k[3] * 100) };
  };
  const shapes = () => subs.filter(s => s.v.length > 1 || s.c).map((s, n) => ({
    ty: 'sh', nm: 'Đường ' + (n + 1), ks: lotV({ c: s.c, v: s.v.map(q => q.map(lotN)), i: s.i.map(q => q.map(lotN)), o: s.o.map(q => q.map(lotN)) }),
  }));
  const r = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1, globalCompositeOperation: 'source-over',
    save() { stack.push(KEYS.map(k => this[k])); },
    restore() { const v = stack.pop(); if (v) KEYS.forEach((k, i) => { this[k] = v[i]; }); },
    beginPath() { subs = []; cur = null; cp = null; },
    moveTo(x, y) { start(x, y); },
    lineTo(x, y) { if (!cur && cp) start(cp[0], cp[1]); if (!cur) start(x, y); else add(x, y, 0, 0); },
    bezierCurveTo(a, b, c, e, x, y) { cubic(a, b, c, e, x, y); },
    quadraticCurveTo(a, b, x, y) { if (!cur) start(a, b); const p = last(); cubic(p[0] + 2 / 3 * (a - p[0]), p[1] + 2 / 3 * (b - p[1]), x + 2 / 3 * (a - x), y + 2 / 3 * (b - y), x, y); },
    closePath() {
      if (!cur) return; const v = cur.v, a = v[0], b = v[v.length - 1];
      if (v.length > 1 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) { cur.i[0] = cur.i[v.length - 1]; v.pop(); cur.i.pop(); cur.o.pop(); }   // the end point = the first point
      cur.c = true; cp = cur.v[0]; cur = null;   // a later lineTo starts a new piece at the closed piece's first point
    },
    arc(x, y, R, a0, a1, ccw) {
      const T = Math.PI * 2; let sw;
      if (!ccw) sw = a1 - a0 >= T ? T : ((a1 - a0) % T + T) % T; else sw = a0 - a1 >= T ? -T : -(((a0 - a1) % T + T) % T);
      const P = a => [x + R * Math.cos(a), y + R * Math.sin(a)], s = P(a0);
      if (!cur) start(s[0], s[1]); else { const p = last(); if (Math.hypot(p[0] - s[0], p[1] - s[1]) > 1e-6) add(s[0], s[1], 0, 0); }
      if (!sw || R <= 0) return;
      const n = Math.ceil(Math.abs(sw) / (Math.PI / 2) - 1e-9), d = sw / n, k = 4 / 3 * Math.tan(d / 4) * R;
      for (let j = 0; j < n; j++) {
        const t0 = a0 + d * j, t1 = t0 + d, p0 = P(t0), p1 = P(t1);
        cubic(p0[0] - k * Math.sin(t0), p0[1] + k * Math.cos(t0), p1[0] + k * Math.sin(t1), p1[1] - k * Math.cos(t1), p1[0], p1[1]);
      }
    },
    createLinearGradient(x0, y0, x1, y1) { return grad(1, [x0, y0], [x1, y1]); },
    createRadialGradient(ax, ay, r0, bx, by, r1) { return grad(2, [bx, by], [bx + r1, by]); },
    fill(rule) {
      const sh = shapes(); if (!sh.length) return;
      const p = paint(this.fillStyle, this.globalAlpha), f = p.grad ? { ty: 'gf', nm: 'Tô', ...p.grad, o: lotV(p.o), r: rule === 'evenodd' ? 2 : 1 } : { ty: 'fl', nm: 'Tô', c: p.c, o: lotV(p.o), r: rule === 'evenodd' ? 2 : 1 };
      groups.push({ ty: 'gr', nm: 'Hình ' + (groups.length + 1), it: [...sh, f, lotTr()] });
    },
    stroke() {
      const sh = shapes(); if (!sh.length) return;
      const p = paint(this.strokeStyle, this.globalAlpha), base = { nm: 'Nét', o: lotV(p.o), w: lotV(lotN(this.lineWidth)), lc: LOT_CAP[this.lineCap] || 1, lj: LOT_JOIN[this.lineJoin] || 1, ml: 4 };
      const s = p.grad ? { ty: 'gs', ...base, ...p.grad } : { ty: 'st', ...base, c: p.c };
      groups.push({ ty: 'gr', nm: 'Nét ' + (groups.length + 1), it: [...sh, s, lotTr()] });
    },
    setTransform() {}, translate() {}, scale() {}, rotate() {}, setLineDash() {},
    out: () => groups.slice().reverse(),   // Lottie: first shape = on top
  };
  return r;
}
// the shapes of one frame (null = no vector lines)
function lotShapes(f) {
  if (!S.showVec || !f.vec || !f.vec.length) return null;
  const rec = lotRec(); drawVec(rec, f.vec); const g = rec.out(); return g.length ? g : null;
}
const lotLayerKs = () => ({ o: lotV(100), r: lotV(0), p: lotV([0, 0, 0]), a: lotV([0, 0, 0]), s: lotV([100, 100, 100]) });
// build the Lottie document of frames ia…ib (async: frames load, the picture layer is drawn)
async function lotBuild(ia, ib, o, tick) {
  const T = frameStartTimes(), t0 = T[ia], at = i => Math.round((T[i] - t0) * LOT_FR);
  const layers = [], assets = []; let prev = null, nPaths = 0;
  for (let i = ia; i <= ib; i++) {
    if (tick && await tick(i) === false) return null;
    const f = S.frames[i]; await ensureLoaded(f);
    const ip = at(i), op = Math.max(ip + 1, at(i + 1));
    const g = lotShapes(f), js = g ? JSON.stringify(g) : '';
    if (g) {
      if (prev && prev.js === js && prev.L.op === ip) prev.L.op = op;   // same lines as the frame before: one longer layer
      else { const L = { ddd: 0, ind: 0, ty: 4, nm: 'Frame ' + (i + 1), sr: 1, ks: lotLayerKs(), ao: 0, shapes: g, ip, op, st: 0, bm: 0 }; layers.push(L); prev = { js, L }; }
      nPaths += g.length;
    } else prev = null;
    if (o.bg === 'img') {
      const bg = bgOf(f); if (bg) await ensureLoaded(bg);
      await panoReady();
      const c = makeCanvas(W, H), x = c.getContext('2d'), sv = S.showVec;
      S.showVec = false; try { drawFrameBase(x, f, bg); } finally { S.showVec = sv; }
      const id = 'anh_' + (i + 1); assets.push({ id, w: W, h: H, u: '', p: c.toDataURL('image/png'), e: 1 }); c.width = 0;
      layers.push({ ddd: 0, ind: 0, ty: 2, nm: 'Hình frame ' + (i + 1), refId: id, sr: 1, ks: lotLayerKs(), ao: 0, ip, op, st: 0, bm: 0, _under: true });
    }
    if (i < ib) evictSoon();
  }
  // order: the lines of a frame lie over its picture; Lottie draws the first layer on top
  const lines = layers.filter(L => !L._under), pics = layers.filter(L => L._under);
  pics.forEach(L => delete L._under);
  const all = [...lines, ...pics]; all.forEach((L, k) => { L.ind = k + 1; });
  const name = (S.projName || 'Frame Studio').slice(0, 60);
  return { doc: { v: '5.7.4', fr: LOT_FR, ip: 0, op: Math.max(1, at(ib + 1)), w: W, h: H, nm: name, ddd: 0, assets, layers: all, markers: [] }, paths: nPaths };
}
// nút Xuất
async function lotExport(deliver = true) {
  if (exportBusy) return null; exportBusy = true;
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating();
  const o = lotOpt(), [ia, ib] = xsIdx(), n = ib - ia + 1, pm = xfProgress('Đang tạo Lottie…');
  const name = (S.projName || 'frame').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'frame';
  try {
    const r = await lotBuild(ia, ib, o, async i => {
      if (pm.stopped) return false; pm.set(`Đang tạo Lottie ${i - ia + 1}/${n}…`); await new Promise(res => setTimeout(res, 0)); return true;
    });
    pm.close();
    if (!r) { toast('Đã huỷ', 1500); return null; }
    if (!r.paths && o.bg === 'none') toast('Đoạn này chưa có nét vector nào (lớp Nét): file Lottie sẽ trống. Chọn 🖼 Kèm hình vẽ để có cả hình.', 4500);
    const blob = new Blob([JSON.stringify(r.doc)], { type: 'application/json' });
    if (deliver) await deliverFile(blob, `${name}-lottie.json`);
    if (r.paths || o.bg === 'img') toast(`🎞 Lottie · ${n} frame · ${(blob.size / 1024).toFixed(0)} KB`, 3000);
    return { blob, doc: r.doc };
  } catch (e) { console.error(e); toast('Không tạo được Lottie: ' + e.message, 4000); return null; }
  finally { pm.close(); exportBusy = false; }
}
function lotRowHtml() {
  const o = lotOpt(), ch = Object.entries(LOT_BG).map(([k, v]) => `<button class="chip small${o.bg === k ? ' on' : ''}" data-ltbg="${k}">${v}</button>`).join('');
  return `<div class="mrow" id="ltRow" style="display:${S.xfOpt.fmt === 'lottie' ? 'flex' : 'none'};gap:6px;flex-wrap:wrap;align-items:center"><span class="lbl">Gồm</span>${ch}</div>`;
}
function lotWire(ov) {
  const row = ov.querySelector('#ltRow'); if (!row) return;
  const sync = () => { row.style.display = S.xfOpt.fmt === 'lottie' ? 'flex' : 'none'; row.querySelectorAll('[data-ltbg]').forEach(b => b.classList.toggle('on', b.dataset.ltbg === lotOpt().bg)); };
  row.querySelectorAll('[data-ltbg]').forEach(b => b.addEventListener('click', () => { S.xfOpt = { ...S.xfOpt, ltBg: b.dataset.ltbg }; saveSettings(); sync(); }));
  ov.addEventListener('xf-fmt', sync); sync();
}
const lotNote = () => `1 file .json chạy được bằng Lottie (web, app Android/iOS, After Effects qua Bodymovin), ${LOT_FR} khung/giây. Nét ở lớp Nét giữ là vector; 🖼 Kèm hình vẽ thì phần còn lại thành ảnh (file to hơn). Chữ, camera, hiệu ứng, âm thanh không vào.`;
XF_FMTS.lottie = '🎞 Lottie'; XF_BTN.lottie = '🎞 Xuất Lottie';
