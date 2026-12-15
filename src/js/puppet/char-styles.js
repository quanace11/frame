/* ===== 🎨 Màu dùng chung của nhân vật (Moho: Styles; feature 32 of the roadmap) =====
   Đổi màu da / tóc / áo… 1 lần là mọi mảnh, mọi hình thay thế và mọi frame của nhân vật đổi theo.
   Mảnh gốc giữ p.cs = {sw: [{k, n, f, c}], vs: [{id, n, m: {k: màu}}]} (lưu qua ppPartMeta, nên đi theo 🧍 Kho / 📋 hồ sơ / ZIP / 📮):
   - sw = các ô màu có tên: f = màu gốc trong hình, c = màu đang dùng (c = f là chưa đổi);
   - vs = phiên bản màu đã lưu (đội nhà / đội khách…): m = màu mới của từng ô theo khoá k.
   Hình của mảnh KHÔNG bị sửa: lúc vẽ (drawPuppet → drawOne) csImg thay hình bằng bản đổi màu, làm 1 lần cho mỗi hình
   và mỗi bộ màu (CS_CACHE theo canvas), dùng kitRecolor (👕 Áo đấu: giữ nếp gấp + bóng). Nhân vật vẽ bằng nét
   (✏️ Xưởng vẽ xương, p.dv) thì đổi đúng mã màu của nét / hình tô (dwCol trong draw-rig.js, csDvMap trong lúc vẽ).
   Mỗi lần đổi = object p.cs mới → undo tự động (scheduleSave). Hộp thoại csDialog (🎨 Màu nhân vật ở tab 🧩 Mảnh & hình
   và hàng ở Thuộc tính): ô màu đổi là thấy ngay trên hình xem trước, chạm hình xem trước = 💧 thêm màu từ chỗ đó. */
const CS_CACHE = new WeakMap(), CS_SIG = new WeakMap();
let csDvMap = null, csOff = false;   // csDvMap: màu nét → màu mới, chỉ trong lúc vẽ 1 mảnh ✏️; csOff = vẽ màu gốc (hút màu gốc)
const csRootOf = p => (p ? ppPart(ppCharOf(p) || p.id) : null);
const csHex = h => String(h || '').toLowerCase();
const csNear = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 36;
function csSig(cs) {
  if (!cs || !cs.sw) return ''; let s = CS_SIG.get(cs);
  if (s == null) { s = cs.sw.filter(w => w.c && csHex(w.c) !== csHex(w.f)).map(w => csHex(w.f) + '>' + csHex(w.c)).join(','); CS_SIG.set(cs, s); }
  return s;
}
function csSlots(cs) { return cs.sw.filter(w => w.c && csHex(w.c) !== csHex(w.f)).map(w => ({ from: hexToRgb(w.f), to: hexToRgb(w.c) })); }
// hình đã đổi màu của 1 mảnh (hoặc chính hình đó khi nhân vật không đổi màu)
function csImg(p, im) {
  if (csOff || !im || !im.c) return im;
  const root = csRootOf(p), cs = root && root.cs, sig = csSig(cs); if (!sig) return im;
  let e = CS_CACHE.get(im.c); if (!e || e.sig !== sig) { e = { sig, c: kitRecolor(im.c, csSlots(cs)) }; CS_CACHE.set(im.c, e); }
  return { ...im, c: e.c };
}
// vẽ 1 mảnh ✏️ (nét vector) với bảng màu của nhân vật
function csDrawDv(p, fn) {
  const root = csRootOf(p), cs = root && root.cs;
  if (csOff || !csSig(cs)) { fn(); return; }
  const m = new Map(cs.sw.filter(w => w.c && csHex(w.c) !== csHex(w.f)).map(w => [csHex(w.f), w.c]));
  const was = csDvMap; csDvMap = m; try { fn(); } finally { csDvMap = was; }
}
function dwCol(c) { return csDvMap && typeof c === 'string' ? (csDvMap.get(csHex(c)) || c) : c; }
/* --- tìm màu chính của nhân vật --- */
function csName(hex) {
  const [r, g, b] = hexToRgb(hex), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (raSkin(r, g, b)) return 'Da';
  if (mx < 60) return 'Đen'; if (mx - mn < 24) return l > 200 ? 'Trắng' : 'Xám';
  let h = 0; const d = mx - mn;
  if (mx === r) h = ((g - b) / d + 6) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60;
  if (h >= 12 && h <= 45 && d / mx > 0.15 && d / mx < 0.62 && mx > 120) return 'Da';   // mọi màu da (sáng → nâu)
  if (h < 20 || h >= 340) return l < 90 ? 'Nâu' : h >= 330 && l > 150 ? 'Hồng' : 'Đỏ';
  if (h < 45) return l < 110 ? 'Nâu' : 'Cam'; if (h < 70) return 'Vàng'; if (h < 165) return 'Xanh lá';
  if (h < 255) return 'Xanh dương'; if (h < 300) return 'Tím'; return 'Hồng';
}
function csDetect(root) {
  const P = charParts(root), cols = [];
  const pix = []; for (const p of P) { if (p.c && !p.dv) pix.push(p.c); for (const a of p.alts || []) if (a.c) pix.push(a.c); }
  if (pix.length) cols.push(...kitDetect(pix));
  // nét của nhân vật vẽ trong ✏️ Xưởng: đếm màu nét + hình tô
  const cnt = new Map();
  for (const p of P) if (p.dv) for (const L of p.dv.layers || []) for (const v of (L.vars ? L.vars.map(x => x.strokes) : [L.strokes])) for (const st of v || []) {
    for (const c of [st.c, st.fill]) if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) cnt.set(csHex(c), (cnt.get(csHex(c)) || 0) + 1);
  }
  cols.push(...[...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => e[0]));
  const seen = new Set(); return cols.map(csHex).filter(c => !seen.has(c) && seen.add(c)).slice(0, 8);
}
function csNewSw(hex, sw) {
  const base = csName(hex); let n = base, i = 2; while (sw.some(w => w.n === n)) n = `${base} ${i++}`;
  return { k: 'k' + newId(), n, f: csHex(hex), c: csHex(hex) };
}
/* --- đổi bảng màu (object mới → undo tự động) --- */
function csSet(root, cs) {
  root.cs = cs && cs.sw && cs.sw.length ? cs : (cs && cs.vs && cs.vs.length ? { sw: [], vs: cs.vs } : null);
  S.frames.forEach(f => { f.ver++; }); scheduleSave(); requestRender();
}
function csSetColor(root, k, c) { const cs = root.cs; if (!cs) return; csSet(root, { ...cs, sw: cs.sw.map(w => (w.k === k ? { ...w, c: csHex(c) } : w)) }); }
function csApplyVer(root, id) {
  const cs = root.cs, v = cs && (cs.vs || []).find(x => x.id === id); if (!v) return false;
  csSet(root, { ...cs, sw: cs.sw.map(w => (v.m[w.k] ? { ...w, c: v.m[w.k] } : { ...w, c: w.f })) }); return true;
}
function csSaveVer(root, name) {
  const cs = root.cs; if (!cs || !cs.sw.length) return null;
  const v = { id: 'v' + newId(), n: name || `Bản màu ${(cs.vs || []).length + 1}`, m: Object.fromEntries(cs.sw.map(w => [w.k, w.c])) };
  csSet(root, { ...cs, vs: [...(cs.vs || []), v] }); return v;
}
/* --- hình xem trước trong hộp thoại: chỉ nhân vật này, cắt sát --- */
function csShot(rid, orig) {
  const f = curFrame(), c = makeCanvas(W, H), x = c.getContext('2d'), was = ppOnlyRoot, wasOff = csOff;
  ppOnlyRoot = rid; csOff = !!orig;
  try { drawPuppet(x, ppPoseFor(f), f.lip); } finally { ppOnlyRoot = was; csOff = wasOff; }
  return c;
}
function csBox(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { x: 0, y: 0, w: c.width, h: c.height };
  const m = 6; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(c.width - 1, x1 + m); y1 = Math.min(c.height - 1, y1 + m);
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
async function csDialog(rid) {
  const root = ppPart(rid || (setRoot() || {}).id); if (!root) { toast('Chạm chọn nhân vật trước'); return; }
  if (!root.cs || !root.cs.sw.length) { const cols = csDetect(root), sw = []; for (const c of cols) sw.push(csNewSw(c, sw)); if (sw.length) csSet(root, { sw, vs: (root.cs && root.cs.vs) || [] }); }
  const orig = csShot(root.id, true), box = csBox(orig);
  const PH = 220, sc = Math.min(PH / box.h, 200 / box.w);
  const rowsHtml = () => (root.cs ? root.cs.sw : []).map(w => `<div class="cs-row" data-k="${w.k}">
<span class="cs-from" title="Màu gốc" style="background:${w.f}"></span><span class="lbl">→</span>
<input type="color" data-csc value="${w.c}" title="Chạm để chọn màu mới">
<input type="text" data-csn value="${setEsc(w.n)}" maxlength="20" title="Tên ô màu">
<button class="chip small" data-csr title="Về màu gốc">↺</button><button class="chip small" data-csx title="Bỏ ô màu này">✕</button></div>`).join('');
  const verHtml = () => ((root.cs && root.cs.vs) || []).map(v => `<span class="cs-ver"><button class="chip small" data-csv="${v.id}">${setEsc(v.n)}</button><button class="chip small" data-csvx="${v.id}" title="Xoá phiên bản">✕</button></span>`).join('') || '<span class="lbl">Chưa có phiên bản nào</span>';
  await modal({ title: `🎨 Màu nhân vật: ${setEsc(lyrName(root))}`,
    html: `<p class="lbl" style="margin-top:0">Đổi 1 ô màu là cả nhân vật đổi theo, ở mọi frame. Chạm vào hình bên trái để 💧 thêm màu từ chỗ đó.</p>
<div class="cs-wrap"><canvas id="csPrev" width="${Math.round(box.w * sc)}" height="${Math.round(box.h * sc)}" title="Chạm để thêm màu từ chỗ này"></canvas>
<div style="flex:1;min-width:220px"><div id="csRows">${rowsHtml()}</div>
<div class="mrow" style="gap:6px;margin-top:6px"><button class="chip small" id="csFind" title="Tìm lại các màu chính trong hình">🔍 Tìm màu</button><button class="chip small" id="csAllBack">↺ Tất cả về gốc</button></div></div></div>
<div class="mrow" style="gap:6px;margin-top:10px;flex-wrap:wrap"><b>Phiên bản màu</b><span id="csVers" style="display:flex;gap:4px;flex-wrap:wrap">${verHtml()}</span></div>
<div class="mrow" style="gap:6px;margin-top:6px"><input type="text" id="csVerName" placeholder="Tên, vd. Đội khách" maxlength="24" style="flex:1;min-height:42px"><button class="chip small" id="csVerSave">💾 Lưu phiên bản màu</button></div>`,
    onOpen: ov => {
      const cv = ov.querySelector('#csPrev'), x = cv.getContext('2d');
      const draw = () => { const c = csShot(root.id); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, cv.width, cv.height); };
      let t = 0; const drawSoon = () => { cancelAnimationFrame(t); t = requestAnimationFrame(draw); };
      const rerows = () => { ov.querySelector('#csRows').innerHTML = rowsHtml(); ov.querySelector('#csVers').innerHTML = verHtml(); drawSoon(); };
      draw();
      cv.addEventListener('pointerdown', e => {
        const r = cv.getBoundingClientRect(), px = Math.floor(box.x + (e.clientX - r.left) / r.width * box.w), py = Math.floor(box.y + (e.clientY - r.top) / r.height * box.h);
        // ngón tay: lấy chỗ có hình gần nhất trong vòng ~6 px của hình xem trước
        const R0 = Math.max(2, Math.round(6 / sc)), g = orig.getContext('2d').getImageData(px - R0, py - R0, 2 * R0 + 1, 2 * R0 + 1).data; let d = null, bd = 1e9;
        for (let y = 0; y <= 2 * R0; y++) for (let x = 0; x <= 2 * R0; x++) { const i = (y * (2 * R0 + 1) + x) * 4, dd = (x - R0) ** 2 + (y - R0) ** 2; if (g[i + 3] > 200 && dd < bd) { bd = dd; d = g.slice(i, i + 4); } }
        if (!d) { toast('Chạm đúng vào hình nhân vật'); return; }
        const hex = kitHex([d[0], d[1], d[2]]), cs = root.cs || { sw: [], vs: [] };
        if (cs.sw.some(w => csNear(hexToRgb(w.f), [d[0], d[1], d[2]]))) { toast('Màu này đã có ô rồi'); return; }
        csSet(root, { ...cs, sw: [...cs.sw, csNewSw(hex, cs.sw)] }); rerows();
      });
      ov.addEventListener('input', e => { const row = e.target.closest('.cs-row'); if (!row) return;
        if (e.target.matches('[data-csc]')) { csSetColor(root, row.dataset.k, e.target.value); drawSoon(); }
        else if (e.target.matches('[data-csn]')) csSet(root, { ...root.cs, sw: root.cs.sw.map(w => (w.k === row.dataset.k ? { ...w, n: e.target.value.trim() || w.n } : w)) });
      });
      ov.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const row = b.closest('.cs-row'), cs = root.cs;
        if (row && b.matches('[data-csr]')) { const w = cs.sw.find(q => q.k === row.dataset.k); csSetColor(root, w.k, w.f); rerows(); }
        else if (row && b.matches('[data-csx]')) { csSet(root, { ...cs, sw: cs.sw.filter(q => q.k !== row.dataset.k) }); rerows(); }
        else if (b.id === 'csFind') { const old = cs ? cs.sw : [], sw = old.slice(); for (const c of csDetect(root)) if (!sw.some(w => csNear(hexToRgb(w.f), hexToRgb(c)))) sw.push(csNewSw(c, sw)); csSet(root, { sw, vs: (cs && cs.vs) || [] }); rerows(); toast(sw.length > old.length ? `Thêm ${sw.length - old.length} màu` : 'Không có màu mới'); }
        else if (b.id === 'csAllBack' && cs) { csSet(root, { ...cs, sw: cs.sw.map(w => ({ ...w, c: w.f })) }); rerows(); }
        else if (b.id === 'csVerSave') { const inp = ov.querySelector('#csVerName'), v = csSaveVer(root, inp.value.trim()); if (v) { inp.value = ''; rerows(); toast(`💾 Đã lưu "${v.n}"`); } else toast('Chưa có ô màu nào'); }
        else if (b.dataset.csv) { csApplyVer(root, b.dataset.csv); rerows(); }
        else if (b.dataset.csvx && cs) { csSet(root, { ...cs, vs: cs.vs.filter(v => v.id !== b.dataset.csvx) }); rerows(); }
      });
    },
    buttons: [{ label: '✓ Xong', primary: true, value: true }] });
  ppSyncBar(); updateFrameUI();
}
function csSync() { const b = document.getElementById('csBtn'); if (!b) return; const r = setRoot(); b.classList.toggle('on', !!(r && csSig(r.cs))); }
// hàng ở tab Thuộc tính (props-panel.js) của layer nhân vật
function csRows(s) {
  const root = ppPart(s.rid); if (!root || !root.c && !root.dv && !charParts(root).some(q => q.c)) return [];
  const n = root.cs ? root.cs.sw.filter(w => csHex(w.c) !== csHex(w.f)).length : 0;
  return [{ k: 'cs', label: '🎨 Màu nhân vật', type: 'btn', get: () => n, text: () => (n ? `🎨 Đã đổi ${n} màu…` : '🎨 Đổi màu…'), run: () => csDialog(root.id) }];
}
$('#csBtn').addEventListener('click', () => csDialog());
