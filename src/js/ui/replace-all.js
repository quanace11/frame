/* ===== 🔁 Tìm và thay hàng loạt (ROADMAP 60) =====
   Menu → Sửa → 🔁 Thay hàng loạt (rpDialog): 3 tabs, scope RPL.sc = frame (đang xem) / scene (cảnh này) / all (cả dự án).
   - Màu: tap the small picture of this frame = colour to find (RPL.src), pick the new colour, Độ lệch = tolerance (% of RGB
     distance). Pixels of the chosen layers (Nét vẽ tay / Màu / Nền, unique backgrounds) and vector line / fill colours
     that are close enough shift by (new − old), so soft edges and shading stay. "🔍 Đếm" scans first (progress + Huỷ),
     shows "Sẽ đổi N chỗ ở M frame" + before/after picture; ✓ Thay = 1 undo entry `multi` (pixEntry per changed layer,
     with bytes; vecEntry per frame), warns when the step is big for the undo memory.
   - Chữ: find → replace in every text of the scope (f.texts mapped to new objects), optional match case.
   - Font và cỡ: texts of one style (or all) get another style / user font / size (× or exact). Chữ + Font = 1 ppSnapStep.
   rpScanCol / rpApplyCol / rpTextPlan are plain functions (tests call them). tests/test_thay_hang_loat.py ===== */
const RPL = { tab: 'col', sc: 'all', src: null, dst: '#3060ff', tol: 12, ly: { char: 1, col: 1, bg: 1, vec: 1 }, find: '', rep: '', mc: false, fs: '', ns: '', nf: '', sz: '' };
function rpFrames(sc) {
  if (sc === 'frame') return [S.cur];
  if (sc === 'scene') { const s = sceneList().find(x => S.cur >= x.a && S.cur <= x.b); const out = []; for (let i = s ? s.a : 0; i <= (s ? s.b : S.frames.length - 1); i++) out.push(i); return out; }
  return S.frames.map((_, i) => i);
}
const rpScopeName = sc => sc === 'frame' ? 'frame đang xem' : sc === 'scene' ? 'cảnh này' : 'cả dự án';
// colour matcher: (r, g, b) → true when within tolerance of src
function rpMatcher(src, tol) {
  const [r0, g0, b0] = hexToRgb(src), lim = (tol / 100) * 441.7, l2 = lim * lim;
  return (r, g, b) => { const dr = r - r0, dg = g - g0, db = b - b0; return dr * dr + dg * dg + db * db <= l2; };
}
const rpShift = (src, dst) => { const a = hexToRgb(src), b = hexToRgb(dst); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };
// pixels of one canvas: count (and change when apply) — returns {n, rect, before, after}
function rpCanvas(cv, hit, d, apply) {
  if (!cv || !cv.width) return null;
  const g = cv.getContext('2d'), im = g.getImageData(0, 0, cv.width, cv.height), px = im.data, w = cv.width;
  let n = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8 || !hit(px[i], px[i + 1], px[i + 2])) continue;
    n++; const p = i >> 2, x = p % w, y = (p - x) / w;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (apply) { px[i] = clamp(px[i] + d[0], 0, 255); px[i + 1] = clamp(px[i + 1] + d[1], 0, 255); px[i + 2] = clamp(px[i + 2] + d[2], 0, 255); }
  }
  if (!n) return { n: 0 };
  const rect = [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  if (!apply) return { n, rect };
  const before = g.getImageData(...rect); g.putImageData(im, 0, 0, ...rect); const after = g.getImageData(...rect);
  return { n, rect, before, after };
}
function rpVecColor(c, hit, d) {
  if (typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c)) return null;
  const [r, g, b] = hexToRgb(c); return hit(r, g, b) ? rgbHex(r + d[0], g + d[1], b + d[2]) : null;
}
// scan (apply = false) or change (apply = true) every chosen layer of the scope; cancel() → stop early
async function rpScanCol(o, apply, onStep, cancel) {
  const idx = rpFrames(o.sc), hit = rpMatcher(o.src, o.tol), d = rpShift(o.src, o.dst), ly = o.ly, entries = [], frames = new Set();
  let n = 0, k = 0; const seenBg = new Set();
  for (const i of idx) {
    if (cancel && cancel()) return null;
    const f = S.frames[i]; await ensureLoaded(f);
    const objs = [];
    if (ly.char) objs.push([f, f.canvas, false]);
    if (ly.col && f.col) objs.push([f, f.col, true]);
    if (ly.bg) { const bg = bgOf(f); if (bg && !seenBg.has(bg)) { seenBg.add(bg); await ensureLoaded(bg); objs.push([bg, bg.canvas, false]); } }
    for (const [ob, cv, col] of objs) {
      const r = rpCanvas(cv, hit, d, apply); if (!r || !r.n) continue;
      n += r.n > 0 ? 1 : 0; frames.add(i);
      if (apply) { entries.push(pixEntry(ob, r.rect, r.before, r.after, col)); if (col) ob.colVer++; markEdited(ob); }
    }
    if (ly.vec && f.vec && f.vec.length) {
      let m = 0; const after = f.vec.map(st => { const c = rpVecColor(st.c, hit, d), fl = rpVecColor(st.fill, hit, d); if (!c && !fl) return st; m++; return { ...st, ...(c ? { c } : {}), ...(fl ? { fill: fl } : {}) }; });
      if (m) {
        n += m; frames.add(i);
        if (apply) { const before = cloneVec(f.vec); f.vec = after; entries.push(vecEntry(f, before, cloneVec(after))); markEdited(f); }
      }
    }
    if (onStep) onStep(++k, idx.length);
    evictSoon(); if (k % 4 === 0) await new Promise(r => setTimeout(r, 0));
  }
  if (apply && entries.length) pushEntry(entries.length === 1 ? entries[0] : { multi: entries });
  return { n, m: frames.size, bytes: entries.reduce((a, e) => a + (e.bytes || 0), 0) };
}
// texts: plan of changes {n, m, run()} for the Chữ / Font tabs
function rpTextPlan(o, tab) {
  const idx = rpFrames(o.sc); let n = 0; const fr = new Set(), jobs = [];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const i of idx) {
    const f = S.frames[i]; if (!f.texts || !f.texts.length) continue;
    const nt = f.texts.map(t => {
      if (tab === 'txt') {
        if (!o.find) return t; const re = new RegExp(esc(o.find), o.mc ? 'g' : 'gi'), c = (t.str.match(re) || []).length;
        if (!c) return t; n += c; return { ...t, str: t.str.replace(re, () => o.rep) };
      }
      if (o.fs && (t.style || 'comic') !== o.fs) return t;
      const u = { ...t }; let ch = false;
      if (o.ns && u.style !== o.ns) { u.style = o.ns; ch = true; }
      if (o.nf === '-') { if (u.font) { delete u.font; ch = true; } } else if (o.nf && u.font !== o.nf) { u.font = o.nf; ch = true; }
      if (o.sz) { const v = String(o.sz); const ns = v[0] === 'x' ? Math.round((t.size || 100) * parseFloat(v.slice(1))) : parseInt(v, 10); if (ns > 0 && ns !== t.size) { u.size = clamp(ns, 8, 600); ch = true; } }
      if (!ch) return t; n++; return u;
    });
    if (nt.some((t, k) => t !== f.texts[k])) { fr.add(i); jobs.push([f, nt]); }
  }
  return { n, m: fr.size, run: () => ppSnapStep(() => { for (const [f, nt] of jobs) { f.texts = nt; f.ver++; f.playKey = ''; } }) };
}
// small "flattened" picture of the frame, optionally with the colour already replaced (preview)
function rpShot(cv, after) {
  const f = curFrame(), full = makeCanvas(W, H), g = full.getContext('2d');
  drawFrameBase(g, f, bgOf(f), false);
  if (after && RPL.src) { const r = rpCanvas(full, rpMatcher(RPL.src, RPL.tol), rpShift(RPL.src, RPL.dst), true); void r; }
  const k = Math.min(cv.width / W, cv.height / H), x = cv.getContext('2d');
  x.fillStyle = '#222'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(full, (cv.width - W * k) / 2, (cv.height - H * k) / 2, W * k, H * k);
  return full;
}
function rpBusy(text) {
  let stop = false; const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = '<div class="dlg" style="max-width:340px;text-align:center"><h3>Đang xử lý…</h3><div class="body"></div><div class="btns"><button class="btn">Huỷ</button></div></div>';
  const b = ov.querySelector('.body'); b.textContent = text; ov.querySelector('.btn').addEventListener('click', () => { stop = true; b.textContent = 'Đang dừng…'; });
  document.body.append(ov);
  return { set: t => { if (!stop) b.textContent = t; }, close: () => ov.remove(), cancelled: () => stop };
}
async function rpDialog() {
  if (stroke || action) return;
  const styles = [['', 'Mọi kiểu'], ['comic', 'Truyện tranh'], ['bubble', 'Bóng thoại'], ['shout', 'Hét to'], ['caption', 'Phụ đề']];
  const fonts = (typeof UF !== 'undefined' && UF.list ? UF.list.map(e => e.name) : []);
  const sel = (id, opts, v) => `<select id="${id}" class="chip small">${opts.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const html = `<div class="rpDlg">
    <div class="mrow rpTabs">${[['col', '🎨 Màu'], ['txt', '🔤 Chữ'], ['font', '🅰 Font và cỡ']].map(([k, t]) => `<button class="chip small${RPL.tab === k ? ' on' : ''}" data-rpt="${k}">${t}</button>`).join('')}</div>
    <div class="mrow"><span class="lbl">Phạm vi</span>${[['frame', 'Frame này'], ['scene', 'Cảnh này'], ['all', 'Cả dự án']].map(([k, t]) => `<button class="chip small${RPL.sc === k ? ' on' : ''}" data-rps="${k}">${t}</button>`).join('')}</div>
    <div class="rpPane" data-rpp="col">
      <p class="lbl">Chạm vào hình để chọn màu cần đổi.</p>
      <div class="rpShots"><canvas id="rpA" width="216" height="384" title="Chạm để chọn màu"></canvas><canvas id="rpB" width="216" height="384"></canvas></div>
      <div class="mrow"><span class="lbl">Màu cũ</span><span class="rpSw" id="rpSrc"></span><span class="lbl">→ Màu mới</span><input type="color" id="rpDst" value="${RPL.dst}"></div>
      <div class="mrow"><span class="lbl">Độ lệch cho phép</span><input type="range" id="rpTol" min="0" max="60" value="${RPL.tol}"><span class="val" id="rpTolV">${RPL.tol}%</span></div>
      <div class="mrow"><span class="lbl">Lớp</span>${[['char', 'Nét vẽ tay'], ['col', 'Màu'], ['bg', 'Nền'], ['vec', 'Nét vector']].map(([k, t]) => `<label class="lbl"><input type="checkbox" data-rpl="${k}"${RPL.ly[k] ? ' checked' : ''}> ${t}</label>`).join('')}</div>
    </div>
    <div class="rpPane" data-rpp="txt">
      <div class="mrow"><span class="lbl">Tìm</span><input id="rpFind" class="rpIn" value="${(RPL.find || '').replace(/"/g, '&quot;')}" placeholder="vd. GOAL"></div>
      <div class="mrow"><span class="lbl">Thay bằng</span><input id="rpRep" class="rpIn" value="${(RPL.rep || '').replace(/"/g, '&quot;')}" placeholder="vd. VÀO!"></div>
      <label class="lbl"><input type="checkbox" id="rpMc"${RPL.mc ? ' checked' : ''}> Phân biệt hoa / thường</label>
    </div>
    <div class="rpPane" data-rpp="font">
      <div class="mrow"><span class="lbl">Chữ kiểu</span>${sel('rpFs', styles, RPL.fs)}</div>
      <div class="mrow"><span class="lbl">Đổi sang kiểu</span>${sel('rpNs', [['', '— giữ —'], ...styles.slice(1)], RPL.ns)}</div>
      <div class="mrow"><span class="lbl">Font</span>${sel('rpNf', [['', '— giữ —'], ['-', 'Font có sẵn'], ...fonts.map(n => [n, '⭐ ' + n])], RPL.nf)}</div>
      <div class="mrow"><span class="lbl">Cỡ</span>${sel('rpSz', [['', '— giữ —'], ['x0.8', 'Nhỏ hơn (×0,8)'], ['x1.25', 'To hơn (×1,25)'], ['64', '64'], ['90', '90'], ['120', '120'], ['160', '160']], RPL.sz)}</div>
    </div>
    <p class="lbl rpInfo" id="rpInfo">Chạm 🔍 Đếm để xem sẽ đổi bao nhiêu chỗ.</p></div>`;
  let plan = null;
  const v = await modal({ title: '🔁 Thay hàng loạt', html, buttons: [{ label: 'Đóng', value: null }, { label: '🔍 Đếm', value: null, action: () => { void count(); return false; } }, { label: '✓ Thay', value: 'go', primary: true, action: () => { if (!plan || !plan.n) { void count(true); return false; } } }],
    onOpen: ov => {
      const $$ = s => ov.querySelector(s), info = $$('#rpInfo');
      const show = () => { ov.querySelectorAll('[data-rpp]').forEach(p => { p.hidden = p.dataset.rpp !== RPL.tab; }); ov.querySelectorAll('[data-rpt]').forEach(b => b.classList.toggle('on', b.dataset.rpt === RPL.tab)); ov.querySelectorAll('[data-rps]').forEach(b => b.classList.toggle('on', b.dataset.rps === RPL.sc)); };
      const stale = () => { plan = null; info.textContent = 'Chạm 🔍 Đếm để xem sẽ đổi bao nhiêu chỗ.'; };
      const shots = () => { rpShot($$('#rpA')); rpShot($$('#rpB'), true); const sw = $$('#rpSrc'); sw.style.background = RPL.src || 'transparent'; sw.textContent = RPL.src ? '' : '?'; };
      ov.querySelectorAll('[data-rpt]').forEach(b => b.addEventListener('click', () => { RPL.tab = b.dataset.rpt; show(); stale(); }));
      ov.querySelectorAll('[data-rps]').forEach(b => b.addEventListener('click', () => { RPL.sc = b.dataset.rps; show(); stale(); }));
      $$('#rpA').addEventListener('click', e => {
        const cv = e.currentTarget, r = cv.getBoundingClientRect(), k = Math.min(cv.width / W, cv.height / H), ox = (cv.width - W * k) / 2, oy = (cv.height - H * k) / 2;
        const fx = ((e.clientX - r.left) * cv.width / r.width - ox) / k, fy = ((e.clientY - r.top) * cv.height / r.height - oy) / k;
        if (fx < 0 || fy < 0 || fx >= W || fy >= H) return;
        const full = rpShot(cv), d = full.getContext('2d').getImageData(Math.floor(fx), Math.floor(fy), 1, 1).data;
        RPL.src = rgbHex(d[0], d[1], d[2]); shots(); stale();
      });
      $$('#rpDst').addEventListener('input', e => { RPL.dst = e.target.value; shots(); stale(); });
      $$('#rpTol').addEventListener('input', e => { RPL.tol = +e.target.value; $$('#rpTolV').textContent = RPL.tol + '%'; shots(); stale(); });
      ov.querySelectorAll('[data-rpl]').forEach(c => c.addEventListener('change', () => { RPL.ly[c.dataset.rpl] = c.checked ? 1 : 0; stale(); }));
      const txt = () => { RPL.find = $$('#rpFind').value; RPL.rep = $$('#rpRep').value; RPL.mc = $$('#rpMc').checked; RPL.fs = $$('#rpFs').value; RPL.ns = $$('#rpNs').value; RPL.nf = $$('#rpNf').value; RPL.sz = $$('#rpSz').value; stale(); };
      ov.querySelectorAll('#rpFind,#rpRep,#rpMc,#rpFs,#rpNs,#rpNf,#rpSz').forEach(x => x.addEventListener(x.tagName === 'INPUT' && x.type !== 'checkbox' ? 'input' : 'change', txt));
      show(); shots();
      ov._info = info;
    } });
  async function count(thenGo) {
    const info = document.getElementById('rpInfo'); if (!info) return;
    if (RPL.tab === 'col') {
      if (!RPL.src) { info.textContent = '⚠ Chạm vào hình để chọn màu cần đổi trước.'; return; }
      const pb = rpBusy('Đang đếm…'); let r;
      try { r = await rpScanCol(RPL, false, (k, n) => pb.set(`Đang đếm… ${k}/${n} frame`), pb.cancelled); } finally { pb.close(); }
      if (!r) { info.textContent = 'Đã huỷ.'; return; }
      plan = { n: r.n, m: r.m, col: true };
      info.textContent = r.n ? `Sẽ đổi ${r.n} chỗ ở ${r.m} frame (${rpScopeName(RPL.sc)}).` : 'Không thấy màu này trong ' + rpScopeName(RPL.sc) + '.';
    } else {
      if (RPL.tab === 'txt' && !RPL.find) { info.textContent = '⚠ Gõ chữ cần tìm trước.'; return; }
      plan = rpTextPlan(RPL, RPL.tab);
      info.textContent = plan.n ? `Sẽ đổi ${plan.n} chỗ ở ${plan.m} frame (${rpScopeName(RPL.sc)}).` : 'Không có chữ nào khớp trong ' + rpScopeName(RPL.sc) + '.';
    }
    if (thenGo && plan && plan.n) info.textContent += ' Chạm ✓ Thay lần nữa để áp.';
  }
  if (v !== 'go' || !plan || !plan.n) return;
  if (plan.col) {
    const pb = rpBusy('Đang thay màu…'); let r;
    histFlush();
    try { r = await rpScanCol(RPL, true, (k, n) => pb.set(`Đang thay màu… ${k}/${n} frame`), pb.cancelled); } finally { pb.close(); }
    tintCache.clear(); buildStrip(); requestRender();
    if (!r) { toast('Đã huỷ giữa chừng: phần đã thay vẫn hoàn tác được bằng ↶', 2600); return; }
    toast(`🔁 Đã đổi màu ở ${r.m} frame`, 1600);
    if (r.bytes > UNDO_BYTES * 0.5) toast('Bước này lớn: lịch sử hoàn tác cũ có thể bị bớt để đủ bộ nhớ', 3200);
  } else { await plan.run(); fxSyncBar(); toast(`🔁 Đã đổi ${plan.n} chỗ ở ${plan.m} frame`, 1600); }
}
