/* ===== 🖼 Nền tranh nhiều lớp (Frame VL E6) =====
   Nhập nền thành các LỚP riêng: 🌤 Trời · 🏔 Núi · 🌲 Rừng xa · 🟫 Đất · 🎋 thân trúc (mỗi ảnh 1 thân, có vùng va chạm,
   đứng trên 🏟 sân khấu như 🎋 Rừng trúc) · 🌿 Tiền cảnh. Mỗi lớp = 1 layer ảnh (mảnh gốc) có `p.bp = {slot, fog, fc, tc, ta}`
   (qua ppPartMeta, object mới mỗi lần đổi → undo tự động) + độ sâu `p.zd` của 🎥 z-depth.js (camera lia thì lớp gần chạy
   nhanh hơn lớp xa). Ô nào không có ảnh thì dùng hình vẽ sẵn (bằng code) hoặc bỏ trống.
   🌫 Sương / 🎨 Màu: KHÔNG sửa hình lớp; lúc vẽ (drawOne) `bpImg` thay bằng bản phủ màu sương + nhuộm (source-atop), nhớ
   theo canvas + chữ ký.
   🖼 Một ảnh nền duy nhất: 1 layer `slot: 'flat'`, phủ kín khung, không độ sâu, tên và Thuộc tính ghi rõ "nền phẳng". */
const BP_SLOTS = [
  ['sky', '🌤 Trời', 2, 0], ['mtn', '🏔 Núi', 2, 0.3], ['far', '🌲 Rừng xa', 1, 0.2], ['ground', '🟫 Đất', 0, 0], ['front', '🌿 Tiền cảnh', -2, 0]];   // [slot, tên, zd, sương]
const BP_FOG = '#e9eef0';
const BP = { slots: { sky: 'auto', mtn: 'auto', far: 'auto', ground: 'auto', front: 'auto' }, trunks: [], nAuto: 3, flat: null };
const bpOf = p => (p && !p.parent && p.bp) || null;
const bpSlotName = k => k === 'flat' ? '🖼 Nền phẳng (1 ảnh)' : k === 'trunk' ? '🎋 Thân trúc' : (BP_SLOTS.find(s => s[0] === k) || [0, k])[1];
/* --- 🌫🎨 sương + màu lúc vẽ --- */
const BP_CACHE = new WeakMap();
function bpImg(p, im) {
  const b = bpOf(p); if (!b || !im || !im.c) return im;
  const fog = clamp(+b.fog || 0, 0, 1), ta = clamp(+b.ta || 0, 0, 1); if (fog < 0.005 && ta < 0.005) return im;
  const sig = [fog.toFixed(3), b.fc || BP_FOG, ta.toFixed(3), b.tc || '#ffffff'].join('|');
  let e = BP_CACHE.get(im.c);
  if (!e || e.sig !== sig) {
    const c = makeCanvas(im.c.width, im.c.height), x = c.getContext('2d'); x.drawImage(im.c, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    if (ta >= 0.005) { x.globalAlpha = ta; x.fillStyle = b.tc || '#ffffff'; x.fillRect(0, 0, c.width, c.height); }
    if (fog >= 0.005) { x.globalAlpha = fog; x.fillStyle = b.fc || BP_FOG; x.fillRect(0, 0, c.width, c.height); }
    e = { sig, c }; BP_CACHE.set(im.c, e);
  }
  return { ...im, c: e.c };
}
/* --- hình vẽ sẵn cho ô không có ảnh --- */
function bpAutoSky(x, w, hy) {
  const g = x.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, BF_COL.sky0); g.addColorStop(1, BF_COL.sky1); x.fillStyle = g; x.fillRect(0, 0, w, x.canvas.height);
  const r = x.createRadialGradient(w / 2, hy * 0.62, 0, w / 2, hy * 0.62, w * 0.28); r.addColorStop(0, 'rgba(255,253,240,.55)'); r.addColorStop(1, 'rgba(255,253,240,0)'); x.fillStyle = r; x.fillRect(0, 0, w, hy);
}
function bpAutoMtn(x, w, h, hy) {
  BF_COL.mtn.forEach((c, k) => {
    const base = hy + h * 0.01, top = hy - h * (0.24 - k * 0.06); x.beginPath(); x.moveTo(0, base);
    for (let i = 0; i <= 24; i++) { const u = i / 24, n = Math.sin(u * 9.1 + k * 2.3) * 0.5 + Math.sin(u * 23.7 + k) * 0.22 + Math.sin(u * 4.2 + k * 5) * 0.4; x.lineTo(u * w, top + (base - top) * (0.45 + 0.35 * n)); }
    x.lineTo(w, base); x.closePath(); x.fillStyle = c; x.fill();
  });
}
/* --- dựng lớp --- */
// ảnh → canvas cỡ (w, h): 'cover' = phủ kín (cắt bớt), 'width' = vừa bề ngang, đáy chạm đáy (phần thừa phía trên cắt)
function bpFit(src, w, h, mode) {
  const c = makeCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))), x = c.getContext('2d'), sw = src.width, sh = src.height; x.imageSmoothingQuality = 'high';
  const s = mode === 'cover' ? Math.max(c.width / sw, c.height / sh) : c.width / sw, dw = sw * s, dh = sh * s;
  x.drawImage(src, (c.width - dw) / 2, mode === 'cover' ? (c.height - dh) / 2 : c.height - dh, dw, dh); return c;
}
// vùng va chạm của 1 ảnh thân cây: cột có hình ≥ 45% cột dày nhất, từ hàng có hình đầu tiên tới đáy
function bpTrunkHb(c) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, col = new Array(w).fill(0); let y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { col[x]++; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const mx = Math.max(...col); if (!mx) return null;
  let x0 = col.findIndex(v => v >= mx * 0.45), x1 = w - 1 - [...col].reverse().findIndex(v => v >= mx * 0.45);
  return [x0, y0, x1 + 1, y1 + 1];
}
function bpLayer(name, c, x0, y0, extra) { return { id: newId(), name, lname: name, role: '', parent: null, z: 0, ox: Math.round(x0), oy: Math.round(y0), px: x0 + c.width / 2, py: y0 + c.height, c, alts: [], ...(extra || {}) }; }
// các lớp (chưa thêm vào dự án): {flat?, back: [...], trunks: [...], front?}
function bpMakeParts(o) {
  const hy = bfHy(), ry = bfRy(hy), wide = Math.round(W * BF_WIDE), ox = Math.round((W - wide) / 2), out = { hy, ry, back: [], trunks: [], front: null };
  if (o.flat) { out.flat = bpLayer(bpSlotName('flat'), bpFit(o.flat, W, H, 'cover'), 0, 0, { lk: 1, bp: { slot: 'flat', fog: 0, ta: 0 } }); return out; }
  const S0 = o.slots || {}, mk = (w, h, fn) => { const c = makeCanvas(Math.round(w), Math.round(h)); fn(c.getContext('2d')); return c; };
  const bp = k => { const s = BP_SLOTS.find(q => q[0] === k); return { slot: k, fog: s[3], ta: 0 }; }, zd = k => BP_SLOTS.find(q => q[0] === k)[2];
  const add = (k, c, x0, y0) => { const p = bpLayer(bpSlotName(k), c, x0, y0, { lk: k === 'front' ? 0 : 1, bp: bp(k), ...(zd(k) ? { zd: zd(k) } : {}) }); if (k === 'front') out.front = p; else out.back.push(p); };
  const skyH = Math.round(hy + H * 0.03), mtnH = Math.round(H * 0.3), farH = Math.round(hy + H * 0.12);
  if (S0.sky) add('sky', S0.sky === 'auto' ? mk(wide, skyH, x => bpAutoSky(x, wide, hy)) : bpFit(S0.sky, wide, skyH, 'cover'), ox, 0);
  if (S0.mtn) add('mtn', S0.mtn === 'auto' ? mk(wide, mtnH, x => { x.translate(0, -(hy + H * 0.02 - mtnH)); bpAutoMtn(x, wide, H, hy); }) : bpFit(S0.mtn, wide, mtnH, 'width'), ox, hy + H * 0.02 - mtnH);
  if (S0.far) add('far', S0.far === 'auto' ? mk(wide, farH, x => bfDrawForest(x, wide, H, hy)) : bpFit(S0.far, wide, farH, 'width'), ox, 0);
  if (S0.ground) add('ground', S0.ground === 'auto' ? mk(W, H - hy + 2, x => { x.translate(0, -hy + 2); bfDrawFloor(x, W, H, hy); }) : bpFit(S0.ground, W, H - hy + 2, 'cover'), 0, hy - 2);
  if (S0.front) add('front', S0.front === 'auto' ? mk(W, H, x => bfDrawFront(x, W, H)) : bpFit(S0.front, W, H, 'width'), 0, 0);
  // 🎋 thân trúc: ảnh của người dùng (mỗi ảnh 1 thân, cao ≈ 1,25 khung) hoặc thân vẽ sẵn
  const imgs = (o.trunks || []).filter(Boolean), n = clamp(imgs.length || (o.nAuto | 0), 0, 7);
  bfSpots(n).forEach(([u], k) => {
    let c, hb;
    if (imgs[k]) { const s = H * 1.25 / imgs[k].height; c = bpFit(imgs[k], imgs[k].width * s, H * 1.25, 'width'); hb = bpTrunkHb(c); }
    else { const t = bfTrunkCanvas(H * 2.1, W * 0.028, 31 + k * 17); c = t.c; hb = t.hb; }
    if (!hb) return;
    const nm = `${bpSlotName('trunk')} ${k + 1}`;
    out.trunks.push(bpLayer(nm, c, u * W - c.width / 2, ry - c.height + 1, { bp: { slot: 'trunk', fog: 0, ta: 0 }, ob: { k: 'bamboo', n: 'truc-' + (k + 1), hb } }));
  });
  return out;
}
// chèn vào cảnh đang xem (1 bước hoàn tác). Trả {ids, trunks, flat}
async function bpInsert(o = {}) {
  const P = bpMakeParts(o), back = P.flat ? [P.flat] : [...P.back, ...P.trunks], all = [...back, ...(P.front ? [P.front] : [])];
  if (!all.length) { toast('Chưa có lớp nào để chèn'); return null; }
  for (const p of all) await encodePart(p);
  const scene = stgScene(), inScene = new Set(scene.map(f => f.id)), ids = all.map(p => p.id);
  await ppSnapStep(() => {
    const old = S.pp ? [...S.pp.parts] : [], minZ = old.reduce((m, q) => Math.min(m, q.z), 0);
    ppPushChar(all);
    back.forEach((p, i) => { p.z = minZ - back.length - 1 + i; });
    if (P.front) P.front.z = S.pp.parts.reduce((m, q) => Math.max(m, q.z), 0) + 1;
    ppRenormZ();
    S.frames.forEach(f => ppOffEdit(f, off => { for (const id of ids) off[id] = inScene.has(f.id) ? 0 : 1; }));
    if (P.trunks.length) {
      stgPut(scene, st => { const s = st || { hy: P.hy, ry: P.ry, on: {} }; s.on = { ...(s.on || {}) }; s.ns = { ...(s.ns || {}) }; P.trunks.forEach(t => { s.on[t.id] = 1; s.ns[t.id] = 1; }); return s; });
      const spots = bfSpots(P.trunks.length);
      P.trunks.forEach((t, k) => { const st = stgOf(curFrame()), y = st.hy + (st.ry - st.hy) * spots[k][1]; for (const f of scene) { const q = ppQ(f, t.id); q.dy = (q.dy || 0) + (y - P.ry); } });
    }
    S.frames.forEach(f => { f.ver++; f.playKey = ''; });
  });
  ppShowAdded(); ppSel = null;
  toast(P.flat ? '🖼 Đã chèn NỀN PHẲNG (1 ảnh): không có lớp sâu, camera lia thì cả nền chạy cùng tốc độ' : `🖼 Đã chèn nền ${all.length} lớp (${P.trunks.length} thân trúc có va chạm). Bảng → Layer để ẩn/sửa từng lớp`, 4500);
  return { ids, trunks: P.trunks.map(t => t.id), flat: P.flat ? P.flat.id : null };
}
/* --- chỉnh độ sâu / sương / màu --- */
function bpSet(p, patch) {
  const b = bpOf(p); if (!b) return;
  p.bp = { ...b, ...patch }; S.frames.forEach(f => { f.ver++; f.playKey = ''; }); scheduleSave(); requestRender();
}
const bpLayers = () => (S.pp ? lyrRoots().filter(p => bpOf(p)) : []);
async function bpTune() {
  const L = bpLayers(); if (!L.length) { toast('Chưa có nền tranh nhiều lớp. Menu → Chèn → Nền tranh nhiều lớp'); return; }
  const row = p => { const b = p.bp, flat = b.slot === 'flat';
    return `<div class="bpRow" data-bpr="${escHtml(p.id)}" style="border-top:1px solid #0002;padding:6px 0"><b>${escHtml(lyrName(p))}</b>${flat ? ' <span class="lbl">(nền phẳng: không có độ sâu)</span>' : ''}
${flat ? '' : `<div class="grp" style="gap:4px;margin:4px 0;flex-wrap:wrap">${ZD_LV.map(([v, l]) => `<button class="chip${(p.zd || 0) === v ? ' on' : ''}" data-bpz="${v}">${l}</button>`).join('')}</div>`}
<label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:40px">🌫 Sương <input type="range" min="0" max="1" step="0.05" value="${+b.fog || 0}" data-bpf style="flex:1"></label>
<label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:40px">🎨 Màu <input type="color" value="${escHtml(b.tc || '#ffffff')}" data-bpc style="width:44px;height:40px"><input type="range" min="0" max="1" step="0.05" value="${+b.ta || 0}" data-bpa style="flex:1"></label></div>`; };
  await modal({ title: '🖼 Nền tranh: độ sâu, sương, màu', html: `<div class="lbl">Lớp xa chạy chậm khi camera lia, lớp gần chạy nhanh.</div>${L.map(row).join('')}`,
    onOpen: ov => ov.querySelectorAll('[data-bpr]').forEach(el => {
      const p = ppPart(el.dataset.bpr);
      el.querySelectorAll('[data-bpz]').forEach(b => b.addEventListener('click', () => { zdSet(p, +b.dataset.bpz); el.querySelectorAll('[data-bpz]').forEach(c => c.classList.toggle('on', c === b)); S.frames.forEach(f => { f.playKey = ''; }); }));
      el.querySelector('[data-bpf]').addEventListener('input', e => bpSet(p, { fog: +e.target.value }));
      el.querySelector('[data-bpc]').addEventListener('input', e => bpSet(p, { tc: e.target.value, ta: Math.max(+el.querySelector('[data-bpa]').value, 0.05) }));
      el.querySelector('[data-bpa]').addEventListener('input', e => bpSet(p, { ta: +e.target.value }));
    }),
    buttons: [{ label: '✓ Xong', value: 'ok', primary: true }] });
}
/* --- hộp thoại nhập --- */
const bpPick = multiple => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = !!multiple;
  i.onchange = async () => { const out = []; for (const f of i.files || []) { try { const b = await createImageBitmap(f), c = makeCanvas(b.width, b.height); c.getContext('2d').drawImage(b, 0, 0); out.push(c); } catch (e) { softFail('stage-paint.js:file', e); toast('Không đọc được ảnh ' + f.name); } } res(out); }; i.click(); });
async function bpDialog() {
  const st = { slots: { ...BP.slots }, trunks: [], nAuto: BP.nAuto, flat: null };
  const lab = v => v === 'auto' ? '🎨 Vẽ sẵn' : v ? '🖼 Ảnh của bạn' : '— Bỏ trống';
  const html = () => `<label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="bpFlat" style="width:22px;height:22px"${st.flat ? ' checked' : ''}> 🖼 Chỉ có 1 ảnh nền (nền phẳng, không chiều sâu)</label>
<div id="bpMulti" style="${st.flat ? 'display:none' : ''}">${BP_SLOTS.map(([k, nm]) => `<div style="display:flex;gap:6px;align-items:center;min-height:44px"><b style="width:118px">${nm}</b><span class="lbl" data-bpl="${k}" style="flex:1">${lab(st.slots[k])}</span><button class="chip" data-bpi="${k}">🖼 Ảnh…</button><button class="chip" data-bpa0="${k}">🎨</button><button class="chip" data-bpx="${k}">✕</button></div>`).join('')}
<div style="display:flex;gap:6px;align-items:center;min-height:44px"><b style="width:118px">🎋 Trúc (va chạm)</b><span class="lbl" id="bpTl" style="flex:1"></span><button class="chip" id="bpTi">🖼 Ảnh… (nhiều)</button><button class="chip" id="bpTm">−</button><button class="chip" id="bpTp">＋</button></div></div>
<div id="bpOne" class="lbl" style="${st.flat ? '' : 'display:none'}"><button class="chip" id="bpFi">🖼 Chọn ảnh nền…</button> <span id="bpFl">${st.flat ? '✓ đã chọn' : 'chưa chọn'}</span></div>`;
  const v = await modal({ title: '🖼 Nền tranh nhiều lớp', html: `<div class="lbl" style="margin-bottom:6px">Mỗi lớp là 1 layer riêng. Ô trống dùng hình vẽ sẵn hoặc bỏ. Mỗi ảnh trúc = 1 thân có vùng va chạm, gãy khi trúng đòn.</div><div id="bpBody">${html()}</div>`,
    onOpen: ov => {
      const sync = () => { ov.querySelectorAll('[data-bpl]').forEach(s => { s.textContent = lab(st.slots[s.dataset.bpl]); }); const t = ov.querySelector('#bpTl'); if (t) t.textContent = st.trunks.length ? `🖼 ${st.trunks.length} ảnh` : st.nAuto ? `🎨 ${st.nAuto} thân vẽ sẵn` : '— không có'; const fl = ov.querySelector('#bpFl'); if (fl) fl.textContent = st.flat ? '✓ đã chọn' : 'chưa chọn'; };
      ov.querySelector('#bpFlat').addEventListener('change', e => { ov.querySelector('#bpMulti').style.display = e.target.checked ? 'none' : ''; ov.querySelector('#bpOne').style.display = e.target.checked ? '' : 'none'; if (!e.target.checked) st.flat = null; });
      ov.querySelectorAll('[data-bpi]').forEach(b => b.addEventListener('click', async () => { const [c] = await bpPick(false); if (c) { st.slots[b.dataset.bpi] = c; sync(); } }));
      ov.querySelectorAll('[data-bpa0]').forEach(b => b.addEventListener('click', () => { st.slots[b.dataset.bpa0] = 'auto'; sync(); }));
      ov.querySelectorAll('[data-bpx]').forEach(b => b.addEventListener('click', () => { st.slots[b.dataset.bpx] = null; sync(); }));
      ov.querySelector('#bpTi').addEventListener('click', async () => { const cs = await bpPick(true); if (cs.length) { st.trunks = cs.slice(0, 7); sync(); } });
      ov.querySelector('#bpTm').addEventListener('click', () => { st.trunks = []; st.nAuto = Math.max(0, st.nAuto - 1); sync(); });
      ov.querySelector('#bpTp').addEventListener('click', () => { st.trunks = []; st.nAuto = Math.min(7, st.nAuto + 1); sync(); });
      ov.querySelector('#bpFi').addEventListener('click', async () => { const [c] = await bpPick(false); if (c) { st.flat = c; sync(); } });
      sync();
    },
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Chèn nền', value: 'ok', primary: true }] });
  if (v !== 'ok') return null;
  if (st.flat) return bpInsert({ flat: st.flat });
  BP.nAuto = st.nAuto;
  const r = await bpInsert({ slots: st.slots, trunks: st.trunks, nAuto: st.nAuto });
  if (r) bpTune();
  return r;
}
// Thuộc tính → Layer
function bpRows(s) {
  const p = s.p, b = bpOf(p); if (!b) return [];
  if (b.slot === 'flat') return [{ k: 'bp', label: '🖼 Nền', type: 'btn', get: () => 0, text: () => 'Nền phẳng (1 ảnh, không chiều sâu)', run: () => bpTune() }];
  return [{ k: 'bp', label: '🖼 Nền tranh', type: 'btn', get: () => 0, text: () => `${bpSlotName(b.slot)} · sương ${Math.round((+b.fog || 0) * 100)}% · Chỉnh…`, run: () => bpTune() },
    { k: 'bpf', label: '  🌫 Sương', type: 'num', unit: '%', step: 1, dec: 0, min: 0, max: 100, get: () => Math.round((+bpOf(p).fog || 0) * 100), begin: () => ({ b0: p.bp }), live: (c, v) => { p.bp = { ...c.b0, fog: clamp(v, 0, 100) / 100 }; S.frames.forEach(f => f.ver++); requestRender(); }, commit: (c, v) => { p.bp = c.b0; bpSet(p, { fog: clamp(v, 0, 100) / 100 }); } }];
}
