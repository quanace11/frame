/* ===== 🔷 Xuất SVG (nét vector giữ là vector) ===== */
// Định dạng `svg` của hộp 🎬 Xuất video (XF_FMTS). Nét ở lớp Nét (cả hình ⬛, ✒ Bézier, lỗ ◐, chuyển màu, nét dày mỏng 🖌)
// được vẽ lại qua `svRec()` = một "canvas giả" ghi lệnh moveTo/bezierCurveTo/arc/fill/stroke thành <path>,
// nên dùng đúng `drawVec` của app: hình trong SVG giống hệt trên khung.
// `S.xfOpt.svBg`: 'none' = chỉ nét vector, nền trong suốt; 'img' = phần còn lại của frame (nền, màu, nét bút, nhân vật ghép)
// thành 1 ảnh PNG nằm dưới nét. 1 frame = 1 file .svg; nhiều frame (✂ Xuất một đoạn) = ZIP các file frame_0001.svg…
// Chữ, camera, hiệu ứng không vào SVG.

const SV_BG = { none: '🔷 Chỉ nét vector', img: '🖼 Kèm hình vẽ (ảnh)' };
const svOpt = () => ({ bg: SV_BG[S.xfOpt.svBg] ? S.xfOpt.svBg : 'none' });
const svNum = v => +(+v).toFixed(2);
const svEsc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// canvas giả: chỉ đủ lệnh mà drawVec / wdDraw dùng
function svRec() {
  const els = [], defs = [], stack = []; let d = '', gid = 0;
  const P = (x, y) => `${svNum(x)} ${svNum(y)}`;
  const KEYS = ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'globalAlpha', 'globalCompositeOperation'];
  const grad = (tag, at) => {
    const g = { id: 'g' + (++gid), tag, at, stops: [], used: false, addColorStop(t, c) { this.stops.push([t, c]); } };
    return g;
  };
  const paint = v => {
    if (v && typeof v === 'object' && v.tag) {
      if (!v.used) {
        v.used = true;
        const at = Object.entries(v.at).map(([k, x]) => `${k}="${svNum(x)}"`).join(' ');
        defs.push(`<${v.tag} id="${v.id}" gradientUnits="userSpaceOnUse" ${at}>${v.stops.map(([t, c]) => `<stop offset="${svNum(t)}" stop-color="${svEsc(c)}"/>`).join('')}</${v.tag}>`);
      }
      return `url(#${v.id})`;
    }
    return svEsc(v || '#000');
  };
  const r = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1, globalCompositeOperation: 'source-over',
    save() { stack.push(KEYS.map(k => this[k])); },
    restore() { const v = stack.pop(); if (v) KEYS.forEach((k, i) => { this[k] = v[i]; }); },
    beginPath() { d = ''; },
    moveTo(x, y) { d += 'M' + P(x, y); },
    lineTo(x, y) { d += (d ? 'L' : 'M') + P(x, y); },
    bezierCurveTo(a, b, c, e, x, y) { d += 'C' + P(a, b) + ' ' + P(c, e) + ' ' + P(x, y); },
    quadraticCurveTo(a, b, x, y) { d += 'Q' + P(a, b) + ' ' + P(x, y); },
    closePath() { if (d) d += 'Z'; },
    arc(x, y, R, a0, a1, ccw) {
      const at = a => [x + R * Math.cos(a), y + R * Math.sin(a)], T = Math.PI * 2;
      let sw = ccw ? -(a0 - a1) : a1 - a0;
      const full = Math.abs(sw) >= T - 1e-9;
      if (!full) { sw = ccw ? -(((a0 - a1) % T + T) % T) : ((a1 - a0) % T + T) % T; }
      const s = at(a0); d += (d ? 'L' : 'M') + P(s[0], s[1]);
      if (R <= 0) return;
      const flag = sw >= 0 ? 1 : 0;
      if (full) { const m = at(a0 + Math.PI), e = at(a0); d += `A${svNum(R)} ${svNum(R)} 0 0 ${flag} ${P(m[0], m[1])}A${svNum(R)} ${svNum(R)} 0 0 ${flag} ${P(e[0], e[1])}`; return; }
      if (!sw) return;
      const e = at(a0 + sw); d += `A${svNum(R)} ${svNum(R)} 0 ${Math.abs(sw) > Math.PI ? 1 : 0} ${flag} ${P(e[0], e[1])}`;
    },
    createLinearGradient(x0, y0, x1, y1) { return grad('linearGradient', { x1: x0, y1: y0, x2: x1, y2: y1 }); },
    createRadialGradient(ax, ay, r0, bx, by, r1) { return grad('radialGradient', { cx: bx, cy: by, r: r1, fx: ax, fy: ay }); },
    fill(rule) {
      if (!d) return;
      const op = this.globalAlpha < 1 ? ` opacity="${svNum(this.globalAlpha)}"` : '';
      els.push(`<path d="${d}" fill="${paint(this.fillStyle)}"${rule === 'evenodd' ? ' fill-rule="evenodd"' : ''}${op}/>`);
    },
    stroke() {
      if (!d) return;
      const op = this.globalAlpha < 1 ? ` opacity="${svNum(this.globalAlpha)}"` : '';
      els.push(`<path d="${d}" fill="none" stroke="${paint(this.strokeStyle)}" stroke-width="${svNum(this.lineWidth)}" stroke-linecap="${this.lineCap}" stroke-linejoin="${this.lineJoin}"${op}/>`);
    },
    setTransform() {}, translate() {}, scale() {}, rotate() {},
    out: () => ({ els, defs }),
  };
  return r;
}
// 1 frame → chuỗi SVG
async function svFrame(i, o) {
  const f = S.frames[i]; await ensureLoaded(f);
  let img = '';
  if (o.bg === 'img') {
    const bg = bgOf(f); if (bg) await ensureLoaded(bg);
    await panoReady();
    const c = makeCanvas(W, H), x = c.getContext('2d'), sv = S.showVec;
    S.showVec = false; try { drawFrameBase(x, f, bg); } finally { S.showVec = sv; }
    img = `<image width="${W}" height="${H}" href="${c.toDataURL('image/png')}"/>`; c.width = 0;
  }
  const rec = svRec();
  if (S.showVec && f.vec && f.vec.length) drawVec(rec, f.vec);
  const { els, defs } = rec.out();
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">\n` +
    (defs.length ? `<defs>${defs.join('')}</defs>\n` : '') + (img ? img + '\n' : '') + els.join('\n') + '\n</svg>\n';
}
// nút Xuất: 1 frame = .svg, nhiều frame = ZIP
async function svExport(deliver = true) {
  if (exportBusy) return null; exportBusy = true;
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating();
  const o = svOpt(), [ia, ib] = xsIdx(), n = ib - ia + 1, pm = xfProgress('Đang tạo SVG…');
  const name = (S.projName || 'frame').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'frame';
  try {
    const files = []; let paths = 0;
    for (let i = ia; i <= ib; i++) {
      if (pm.stopped) { toast('Đã huỷ', 1500); return null; }
      pm.set(`Đang tạo SVG ${i - ia + 1}/${n}…`); await new Promise(r => setTimeout(r, 0));
      const s = await svFrame(i, o); paths += (s.match(/<path /g) || []).length;
      files.push({ name: `frame_${String(i + 1).padStart(4, '0')}.svg`, data: new TextEncoder().encode(s) });
      if (i < ib) evictSoon();
    }
    pm.close();
    if (!paths && o.bg === 'none') toast('Đoạn này chưa có nét vector nào (lớp Nét): file SVG sẽ trống. Chọn 🖼 Kèm hình vẽ để có cả hình.', 4500);
    const blob = n === 1 ? new Blob([files[0].data], { type: 'image/svg+xml' }) : makeZip(files);
    if (deliver) await deliverFile(blob, n === 1 ? `${name}-${ia + 1}.svg` : `${name}-svg-${stamp()}.zip`);
    if (paths || o.bg === 'img') toast(`🔷 SVG · ${n} frame · ${paths} đường nét`, 3000);
    return { blob, files };
  } catch (e) { console.error(e); toast('Không tạo được SVG: ' + e.message, 4000); return null; }
  finally { pm.close(); exportBusy = false; }
}
function svRowHtml() {
  const o = svOpt(), ch = Object.entries(SV_BG).map(([k, v]) => `<button class="chip small${o.bg === k ? ' on' : ''}" data-svbg="${k}">${v}</button>`).join('');
  return `<div class="mrow" id="svRow" style="display:${S.xfOpt.fmt === 'svg' ? 'flex' : 'none'};gap:6px;flex-wrap:wrap;align-items:center"><span class="lbl">Gồm</span>${ch}</div>`;
}
function svWire(ov) {
  const row = ov.querySelector('#svRow'); if (!row) return;
  const sync = () => { row.style.display = S.xfOpt.fmt === 'svg' ? 'flex' : 'none'; row.querySelectorAll('[data-svbg]').forEach(b => b.classList.toggle('on', b.dataset.svbg === svOpt().bg)); };
  row.querySelectorAll('[data-svbg]').forEach(b => b.addEventListener('click', () => { S.xfOpt = { ...S.xfOpt, svBg: b.dataset.svbg }; saveSettings(); sync(); }));
  ov.addEventListener('xf-fmt', sync); sync();
}
const svNote = () => 'Nét ở lớp Nét giữ là vector (phóng to không vỡ), mở được trong Illustrator, Figma, Inkscape. 1 frame = 1 file SVG, nhiều frame = ZIP. Chữ, camera, hiệu ứng không vào SVG.';
XF_FMTS.svg = '🔷 SVG'; XF_BTN.svg = '🔷 Xuất SVG';
