/* ===== 📥 Nhập nhiều lớp (nhiều PNG / ZIP) + nhập SVG thành nét ===== */
// Vẽ ở app khác (Procreate, Krita, Illustrator, Figma…) rồi mang sang mà giữ các lớp:
// - nhiều PNG cùng lúc, hoặc 1 file ZIP chứa PNG: xếp theo tên file, đoán bộ phận theo tên, rồi thành 1 nhân vật có xương
//   (mảnh cứng `hard`, khớp = chỗ 2 lớp chồng nhau) hoặc mỗi lớp 1 layer riêng; vị trí giữa các lớp giữ nguyên.
// - SVG: đọc bằng DOMParser (KHÔNG chèn vào trang), path/rect/circle/ellipse/line/polyline/polygon thành nét ở lớp Nét
//   (màu tô + viền, chuyển màu, transform, class trong <style>); thứ không đọc được thì bỏ qua và báo số lượng.
// - PSD: `psdRead` (psd.js) đọc từng lớp (8 bit RGB/xám), giữ thứ tự + lớp ẩn; đọc không được thì hướng dẫn xuất PNG từng lớp.
// Vào từ: 🖼 Nhập ảnh / ＋ Ảnh (chọn nhiều file, ZIP hoặc SVG), Menu → Chèn → Nhiều lớp / SVG, kéo thả file vào cửa sổ.

const ML_IMG = /\.(png|webp|jpe?g|gif|bmp)$/i;
// có cần xử lý ở đây không (để 🖼 Nhập ảnh và kéo thả gọi): nhiều ảnh, ZIP, SVG, PSD
function mlWants(files) {
  const fs = [...files];
  return fs.length > 1 || fs.some(f => /\.(zip|svg|psd)$/i.test(f.name) || /svg|zip/.test(f.type || ''));
}
async function mlRoute(files) {
  const fs = [...files]; if (!mlWants(fs)) return false;
  if (playing) stopPlay();
  for (const f of fs.filter(f => /\.svg$/i.test(f.name) || /svg/.test(f.type || ''))) await svgImport(await f.text(), f.name);
  const zips = fs.filter(f => /\.zip$/i.test(f.name) || /zip/.test(f.type || ''));
  const imgs = fs.filter(f => !zips.includes(f) && ML_IMG.test(f.name));
  const items = imgs.map(f => ({ name: f.name, blob: f }));
  let zipName = '';
  for (const f of fs.filter(f => /\.psd$/i.test(f.name))) {
    try {
      const r = psdRead(await f.arrayBuffer());
      r.layers.forEach((L, i) => items.push({ name: L.name, k: f.name + '#' + String(i).padStart(4, '0'), blob: L.c, off: L.hidden }));
      zipName = zipName || f.name.replace(/\.psd$/i, '');
    } catch (e) { mlPsdHelp(e.message); }
  }
  for (const z of zips) {
    try {
      const m = await readZip(z); zipName = zipName || z.name.replace(/\.zip$/i, '');
      let svgN = 0;
      for (const [n, u8] of m) {
        if (/(^|\/)__MACOSX\/|(^|\/)\._/.test(n) || /\/$/.test(n)) continue;
        if (ML_IMG.test(n)) items.push({ name: n.split('/').pop(), blob: new Blob([u8]) });
        else if (/\.svg$/i.test(n)) { svgN++; await svgImport(new TextDecoder().decode(u8), n.split('/').pop()); }
      }
      if (!svgN && !items.length) toast('Trong ZIP không có ảnh PNG nào');
    } catch (e) { toast('Không mở được ZIP: ' + e.message, 3500); }
  }
  if (items.length === 1) { const b = await mlBitmap(items[0].blob); if (b) openImport(b); }
  else if (items.length > 1) await mlDialog(items, zipName);
  return true;
}
function mlPsdHelp(why) {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  modal({ title: '📥 File PSD', html: `<p>Không đọc được file PSD này${why ? ': ' + esc(why) : ''}. App đọc được PSD 8 bit RGB hoặc xám.</p><p>Cách khác: trong Photoshop / Procreate / Krita, xuất <b>mỗi lớp 1 file PNG</b> (cùng kích thước khung), đặt tên theo bộ phận như <b>dau.png, than.png, tay-trai.png</b>… (hoặc gom vào 1 file ZIP), rồi 🖼 Nhập ảnh chọn tất cả cùng lúc.</p>`, buttons: [{ label: 'Đã hiểu', value: 1, primary: true }] });
}
async function mlBitmap(blob) { try { return await createImageBitmap(blob); } catch (_) { return null; } }
// sắp xếp tên kiểu người đọc: "lop 2" trước "lop 10"
const mlCmp = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

/* --- đoán bộ phận theo tên file --- */
function mlGuessRole(name) {
  const raw = String(name || '').toLowerCase().replace(/\.[a-z0-9]+$/, ''), n = ' ' + libNorm(raw).replace(/[^a-z0-9]+/g, ' ') + ' ';
  const has = re => re.test(n);
  const side = has(/ (l|left|trai|t) /) || /(_l|-l|\bl)$/.test(raw) ? 'L' : has(/ (r|right|phai|p) /) || /(_r|-r)$/.test(raw) ? 'R' : '';
  if (/mắt|eye/.test(raw)) return 'eyes';
  if (has(/ (mieng|mouth|moi|lip|lips) /)) return 'mouth';
  if (/mặt|đầu/.test(raw) || has(/ (dau|head|face|toc|hair) /)) return 'head';
  if (has(/ (than|body|torso|chest|nguc|ao|shirt) /)) return 'torso';
  const fore = has(/ (cang tay|forearm|fore|lower ?arm|hand|ban tay|tay duoi|arm ?2|lowerarm) /) || /forearm|lowerarm|hand/.test(n);
  const shin = has(/ (cang chan|ong chan|shin|calf|lower ?leg|foot|ban chan|giay|shoe|chan duoi|leg ?2|lowerleg) /) || /lowerleg|shin|foot/.test(n);
  const arm = has(/ (tay|arm|upperarm|bap tay|canh tay) /) || /arm/.test(n);
  const leg = has(/ (chan|dui|leg|thigh|upperleg) /) || /leg|thigh/.test(n);
  const k = fore ? 'fore' : shin ? 'shin' : arm ? 'arm' : leg ? 'leg' : '';
  if (!k) return '';
  return k + (side || '?');
}

/* --- đọc các lớp: canvas chung (lớp cùng cỡ = giữ đúng chỗ) --- */
async function mlLoad(items) {
  const out = [];
  for (const it of items.slice().sort((a, b) => mlCmp(a.k ?? a.name, b.k ?? b.name))) {
    const b = await mlBitmap(it.blob); if (!b) continue;
    const c = makeCanvas(b.width, b.height); c.getContext('2d').drawImage(b, 0, 0); if (b.close) b.close();
    const box = mlBox(c); if (!box) continue;
    out.push({ id: newId(), name: it.k ? it.name : it.name.replace(/\.[a-z0-9]+$/i, ''), c, box, on: !it.off, role: mlGuessRole(it.name) });
  }
  // chưa biết bên trái/phải: theo chỗ trên hình (trái màn hình = trái, như ⚽ Cầu thủ mẫu)
  for (const k of ['arm', 'fore', 'leg', 'shin']) {
    const q = out.filter(L => L.role === k + '?').sort((a, b) => (a.box.x + a.box.w / 2) - (b.box.x + b.box.w / 2));
    const taken = new Set(out.map(L => L.role));
    q.forEach((L, i) => { const r = q.length === 1 ? (taken.has(k + 'L') ? k + 'R' : k + 'L') : i === 0 ? k + 'L' : k + 'R'; L.role = taken.has(r) ? '' : r; taken.add(L.role); });
  }
  out.forEach(L => { if (!PP_ROLES[L.role]) L.role = ''; });
  return out;
}
function mlBox(c) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0, sx = 0, sy = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { n++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n, cx: sx / n, cy: sy / n };
}

/* --- hộp thoại: danh sách lớp (trước → sau), vai trò, thứ tự, xem trước --- */
const ML = { list: [], mode: 'char', name: '' };
async function mlDialog(items, name) {
  const pm = progress('Đang đọc các lớp…'); let list;
  try { list = await mlLoad(items); } finally { pm.close(); }
  if (list.length < 2) { if (list[0]) openImport(list[0].c); else toast('Không đọc được ảnh nào'); return; }
  ML.list = list.reverse();   // file đầu (lop1, 01…) thường là lớp dưới cùng: hiện trước → sau như bảng Layer
  ML.name = name || ''; ML.mode = list.filter(L => L.role).length >= 2 ? 'char' : 'layers';
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const opts = Object.entries(PP_ROLES).filter(([k]) => k !== 'other').map(([k, v]) => `<option value="${k}">${k ? v : '— không rõ —'}</option>`).join('');
  const rows = () => ML.list.map((L, i) => `<div class="ml-row${L.on ? '' : ' off'}" data-mli="${i}"><input type="checkbox" data-mlon ${L.on ? 'checked' : ''} title="Dùng lớp này"><img src="${mlThumb(L)}" alt=""><span class="ml-n">${esc(L.name)}</span><select data-mlr>${opts}</select><button class="chip small" data-mlu title="Lên trước">▲</button><button class="chip small" data-mld title="Ra sau">▼</button></div>`).join('');
  let ov;
  const redraw = () => {
    const box = ov.querySelector('#mlList'); box.innerHTML = rows();
    box.querySelectorAll('[data-mlr]').forEach((s, i) => { s.value = ML.list[i].role; });
    ov.querySelectorAll('[data-mlm]').forEach(b => b.classList.toggle('on', b.dataset.mlm === ML.mode));
    ov.querySelector('#mlRoleHint').hidden = ML.mode !== 'char';
    mlPreview(ov.querySelector('#mlPrev'));
  };
  const v = await modal({ title: `📥 Nhập ${list.length} lớp`, html: `<div class="ml-wrap"><canvas id="mlPrev"></canvas><div>
<div class="mrow"><button class="chip small" data-mlm="char" title="Các lớp thành 1 nhân vật: đầu, thân, tay, chân gắn vào nhau ở chỗ chồng lên nhau; kéo tay chân để tạo dáng">🧍 1 nhân vật có xương</button><button class="chip small" data-mlm="layers" title="Mỗi lớp thành 1 layer riêng, giữ đúng chỗ">🗂 Mỗi lớp 1 layer</button></div>
<p class="lbl" id="mlRoleHint">Bộ phận đoán theo tên file (dau, than, tay-trai, arm_L…): sửa lại nếu sai. Lớp không rõ bộ phận gắn vào Thân.</p>
<div class="lbl">Trước ↑ · Sau ↓ <button class="chip small" id="mlFlip" title="Đảo thứ tự trước/sau của mọi lớp">⇅ Đảo</button></div>
<div id="mlList"></div></div></div>`,
  onOpen: o => {
    ov = o; redraw();
    o.addEventListener('click', e => {
      const m = e.target.closest('[data-mlm]'); if (m) { ML.mode = m.dataset.mlm; redraw(); return; }
      if (e.target.closest('#mlFlip')) { ML.list.reverse(); redraw(); return; }
      const r = e.target.closest('[data-mli]'); if (!r) return; const i = +r.dataset.mli;
      const sw = j => { if (j < 0 || j >= ML.list.length) return; [ML.list[i], ML.list[j]] = [ML.list[j], ML.list[i]]; redraw(); };
      if (e.target.closest('[data-mlu]')) sw(i - 1); else if (e.target.closest('[data-mld]')) sw(i + 1);
    });
    o.addEventListener('change', e => {
      const r = e.target.closest('[data-mli]'); if (!r) return; const L = ML.list[+r.dataset.mli];
      if (e.target.matches('[data-mlon]')) { L.on = e.target.checked; redraw(); }
      else if (e.target.matches('[data-mlr]')) { const k = e.target.value; ML.list.forEach(q => { if (k && q !== L && q.role === k) q.role = ''; }); L.role = k; redraw(); }
    });
  },
  buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Thêm vào frame', primary: true, value: 1 }] });
  if (!v) return;
  return mlApply();
}
function mlThumb(L) {
  if (L.th) return L.th;
  const s = Math.min(1, 44 / Math.max(L.box.w, L.box.h)), c = makeCanvas(Math.max(1, Math.round(L.box.w * s)), Math.max(1, Math.round(L.box.h * s)));
  c.getContext('2d').drawImage(L.c, L.box.x, L.box.y, L.box.w, L.box.h, 0, 0, c.width, c.height);
  return (L.th = c.toDataURL());
}
// cả các lớp đang dùng, theo thứ tự (sau vẽ trước)
function mlUnion(list) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const L of list) { x0 = Math.min(x0, L.box.x); y0 = Math.min(y0, L.box.y); x1 = Math.max(x1, L.box.x + L.box.w); y1 = Math.max(y1, L.box.y + L.box.h); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function mlPreview(cv) {
  const on = ML.list.filter(L => L.on); cv.width = 220; cv.height = 300; const x = cv.getContext('2d'); x.clearRect(0, 0, 220, 300);
  if (!on.length) return; const u = mlUnion(on), s = Math.min(200 / u.w, 280 / u.h);
  x.setTransform(s, 0, 0, s, 110 - (u.x + u.w / 2) * s, 150 - (u.y + u.h / 2) * s);
  for (const L of on.slice().reverse()) x.drawImage(L.c, 0, 0);
}

/* --- ✓ thành mảnh ghép --- */
const ML_PARENT = { head: ['torso'], armL: ['torso'], armR: ['torso'], legL: ['torso'], legR: ['torso'], foreL: ['armL', 'torso'], foreR: ['armR', 'torso'], shinL: ['legL', 'torso'], shinR: ['legR', 'torso'], mouth: ['head', 'torso'], eyes: ['head', 'torso'] };
async function mlApply(o = {}) {
  const mode = o.mode || ML.mode, on = ML.list.filter(L => L.on); if (!on.length) return null;
  commitFloating(); histFlush();
  const u = mlUnion(on), k = Math.min(1, W * 0.9 / u.w, H * 0.9 / u.h), ox = (W - u.w * k) / 2 - u.x * k, oy = (H - u.h * k) / 2 - u.y * k;
  const T = (x, y) => ({ x: x * k + ox, y: y * k + oy });
  const n = on.length, parts = on.map((L, i) => {
    const tw = Math.max(1, Math.round(L.box.w * k)), th = Math.max(1, Math.round(L.box.h * k)), c = makeCanvas(tw, th), cx = c.getContext('2d');
    cx.imageSmoothingQuality = 'high'; cx.drawImage(L.c, L.box.x, L.box.y, L.box.w, L.box.h, 0, 0, tw, th);
    const p0 = T(L.box.x, L.box.y), cc = T(L.box.cx, L.box.cy);
    return { id: newId(), name: L.name, role: mode === 'char' ? L.role : '', parent: null, z: n - 1 - i, ox: Math.round(p0.x), oy: Math.round(p0.y), px: cc.x, py: cc.y, c, alts: [], hard: 1, L };
  });
  if (mode === 'char') {
    const by = r => parts.find(p => p.role === r);
    const root = by('torso') || parts.slice().sort((a, b) => b.L.box.n - a.L.box.n)[0];
    for (const p of parts) {
      if (p === root) continue;
      const par = ((ML_PARENT[p.role] || []).map(by).find(q => q && q !== p)) || root;
      p.parent = par.id;
      const j = mlJoint(p.L, par.L); const J = T(j.x, j.y); p.px = J.x; p.py = J.y;
    }
    // đầu xương: chỗ mảnh con nối vào, không thì điểm xa khớp nhất
    for (const p of parts) {
      const kid = parts.find(q => q.parent === p.id && ML_PARENT[q.role] && ML_PARENT[q.role][0] === p.role);
      if (kid) { p.tip = { x: kid.px, y: kid.py }; continue; }
      const f = mlFar(p.L, (p.px - ox) / k, (p.py - oy) / k); p.tip = T(f.x, f.y);
    }
    const nm = ML.name || `Nhân vật ${S.pp ? ppRoots().length + 1 : 1}`;
    root.lname = nm; root.name = root.name || nm;
  } else parts.forEach(p => { p.lname = p.name; });
  for (const p of parts) { delete p.L; await encodePart(p); }
  ppPushChar(parts);
  const sel = mode === 'char' ? parts.find(p => !p.parent) : parts[0];
  lyrShowNew(sel);
  toast(mode === 'char' ? `Đã ghép ${parts.length} lớp thành nhân vật — kéo tay chân để tạo dáng, 🔧 Sửa khớp nếu khớp lệch` : `Đã thêm ${parts.length} layer — Bảng → Layer để đặt trước/sau`, 5000);
  if (!o.quiet) await ppAskNew(sel.id);
  return parts;
}
// khớp: giữa chỗ 2 lớp chồng lên nhau (lưới thưa); không chồng thì điểm của lớp con gần lớp cha nhất
function mlJoint(A, B) {
  const st = Math.max(1, Math.round(Math.max(A.box.w, A.box.h) / 120)), a = mlAlpha(A), b = mlAlpha(B), w = A.c.width;
  let sx = 0, sy = 0, n = 0, bd = Infinity, bx = A.box.cx, byy = A.box.cy;
  for (let y = A.box.y; y < A.box.y + A.box.h; y += st) for (let x = A.box.x; x < A.box.x + A.box.w; x += st) {
    const i = y * w + x; if (a[i] < 40) continue;
    if (x < B.c.width && y < B.c.height && b[y * B.c.width + x] > 40) { sx += x; sy += y; n++; continue; }
    if (!n) { const d = (x - B.box.cx) ** 2 + (y - B.box.cy) ** 2; if (d < bd) { bd = d; bx = x; byy = y; } }
  }
  return n ? { x: sx / n, y: sy / n } : { x: bx, y: byy };
}
function mlFar(L, jx, jy) {
  const a = mlAlpha(L), w = L.c.width, st = Math.max(1, Math.round(Math.max(L.box.w, L.box.h) / 120)); let bd = -1, out = { x: jx, y: jy + 1 };
  for (let y = L.box.y; y < L.box.y + L.box.h; y += st) for (let x = L.box.x; x < L.box.x + L.box.w; x += st) if (a[y * w + x] > 40) { const d = (x - jx) ** 2 + (y - jy) ** 2; if (d > bd) { bd = d; out = { x, y }; } }
  return out;
}
function mlAlpha(L) {
  if (L.al) return L.al;
  const d = L.c.getContext('2d').getImageData(0, 0, L.c.width, L.c.height).data, a = new Uint8Array(L.c.width * L.c.height);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
  return (L.al = a);
}
function mlPick() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'image/*,.png,.zip,.svg,.psd';
  inp.onchange = () => { if (inp.files && inp.files.length) mlRouteAny([...inp.files]); };
  inp.click();
}
// từ Menu: 1 ảnh thường cũng nhận (mở Nhập ảnh như cũ)
async function mlRouteAny(files) { if (!(await mlRoute(files))) { const b = await mlBitmap(files[0]); if (b) openImport(b); } }

/* ===== SVG → nét ở lớp Nét ===== */
// số đọc từ chuỗi path (cả kiểu viết dính "1.5.5", "-1-2", cờ cung "011")
function svgPathSubs(d) {
  const subs = []; let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0, cur = null, lc = null, lq = null;
  const ws = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; };
  const num = () => { ws(); const m = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/.exec(d.slice(i, i + 40)); if (!m) throw new Error('path'); i += m[0].length; return +m[0]; };
  const flag = () => { ws(); const ch = d[i]; if (ch !== '0' && ch !== '1') throw new Error('flag'); i++; return ch === '1'; };
  const at = (x, y) => { cur = { pts: [[x, y]], cl: false }; subs.push(cur); };
  const to = (x, y) => { if (!cur) at(cx, cy); cur.pts.push([x, y]); cx = x; cy = y; };
  const cubic = (x1, y1, x2, y2, x, y) => { const x0 = cx, y0 = cy; for (let k = 1; k <= 16; k++) { const t = k / 16, u = 1 - t; to(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y); } lc = [x2, y2]; };
  const quad = (x1, y1, x, y) => { const x0 = cx, y0 = cy; for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t; to(u * u * x0 + 2 * u * t * x1 + t * t * x, u * u * y0 + 2 * u * t * y1 + t * t * y); } lq = [x1, y1]; };
  try {
    for (;;) {
      ws(); if (i >= d.length) break;
      if (/[A-Za-z]/.test(d[i])) cmd = d[i++]; else if (!cmd) break;
      const rel = cmd !== cmd.toUpperCase(), C = cmd.toUpperCase(), ax = rel ? cx : 0, ay = rel ? cy : 0;
      if (C !== 'C' && C !== 'S') lc = null; if (C !== 'Q' && C !== 'T') lq = null;
      if (C === 'M') { const x = num() + ax, y = num() + ay; at(x, y); cx = sx = x; cy = sy = y; cmd = rel ? 'l' : 'L'; }
      else if (C === 'L') { const x = num() + ax, y = num() + ay; to(x, y); }
      else if (C === 'H') to(num() + ax, cy);
      else if (C === 'V') to(cx, num() + (rel ? cy : 0));
      else if (C === 'C') { const a = [num() + ax, num() + ay, num() + ax, num() + ay, num() + ax, num() + ay]; cubic(...a); }
      else if (C === 'S') { const r = lc ? [2 * cx - lc[0], 2 * cy - lc[1]] : [cx, cy], a = [num() + ax, num() + ay, num() + ax, num() + ay]; cubic(r[0], r[1], ...a); }
      else if (C === 'Q') { const a = [num() + ax, num() + ay, num() + ax, num() + ay]; quad(...a); }
      else if (C === 'T') { const r = lq ? [2 * cx - lq[0], 2 * cy - lq[1]] : [cx, cy], x = num() + ax, y = num() + ay; quad(r[0], r[1], x, y); }
      else if (C === 'A') { const rx = num(), ry = num(), ph = num(), fa = flag(), fs = flag(), x = num() + ax, y = num() + ay; svgArc(cx, cy, rx, ry, ph * Math.PI / 180, fa, fs, x, y, to); }
      else if (C === 'Z') { if (cur) cur.cl = true; cx = sx; cy = sy; cur = null; cmd = ''; }
      else throw new Error('cmd');
    }
  } catch (_) { /* path hỏng: giữ phần đọc được */ }
  return subs.filter(s => s.pts.length > 1);
}
// cung elip (SVG 1.1 phụ lục F.6.5: từ 2 đầu mút ra tâm + góc)
function svgArc(x1, y1, rx, ry, phi, fa, fs, x2, y2, to) {
  if (!rx || !ry) { to(x2, y2); return; }
  rx = Math.abs(rx); ry = Math.abs(ry); const c = Math.cos(phi), s = Math.sin(phi), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const xp = c * dx + s * dy, yp = -s * dx + c * dy, lam = xp * xp / (rx * rx) + yp * yp / (ry * ry);
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  const nu = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp, de = rx * rx * yp * yp + ry * ry * xp * xp;
  const co = Math.sqrt(Math.max(0, nu / (de || 1))) * (fa === fs ? -1 : 1), cxp = co * rx * yp / ry, cyp = -co * ry * xp / rx;
  const ccx = c * cxp - s * cyp + (x1 + x2) / 2, ccy = s * cxp + c * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry); let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
  const n = Math.max(2, Math.ceil(Math.abs(dt) / (Math.PI / 16)));
  for (let k = 1; k <= n; k++) { const t = t1 + dt * k / n, a = rx * Math.cos(t), b = ry * Math.sin(t); to(k === n ? x2 : ccx + a * c - b * s, k === n ? y2 : ccy + a * s + b * c); }
}
function svgXform(str) {
  let M = [1, 0, 0, 1, 0, 0]; const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g; let m;
  while ((m = re.exec(str || ''))) {
    const v = m[2].split(/[\s,]+/).filter(Boolean).map(Number), t = m[1]; let T = [1, 0, 0, 1, 0, 0];
    if (t === 'matrix' && v.length === 6) T = v;
    else if (t === 'translate') T = [1, 0, 0, 1, v[0] || 0, v[1] || 0];
    else if (t === 'scale') T = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0];
    else if (t === 'rotate') { const a = (v[0] || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); T = [c, s, -s, c, 0, 0]; if (v.length >= 3) T = mMul(mMul([1, 0, 0, 1, v[1], v[2]], T), [1, 0, 0, 1, -v[1], -v[2]]); }
    else if (t === 'skewX') T = [1, 0, Math.tan((v[0] || 0) * Math.PI / 180), 1, 0, 0];
    else if (t === 'skewY') T = [1, Math.tan((v[0] || 0) * Math.PI / 180), 0, 1, 0, 0];
    M = mMul(M, T);
  }
  return M;
}
let svgCx = null;
// màu CSS → {c: '#rrggbb', a}; không màu → null
function svgColor(v, st) {
  v = String(v || '').trim(); if (!v || v === 'none' || v === 'transparent') return null;
  if (/^currentcolor$/i.test(v)) v = st.color || '#000';
  if (!svgCx) svgCx = makeCanvas(1, 1).getContext('2d');
  svgCx.fillStyle = '#000001'; svgCx.fillStyle = v; const o = svgCx.fillStyle;
  if (o === '#000001' && !/^#000001$/i.test(v)) return null;
  if (o[0] === '#') return { c: o, a: 1 };
  const m = /rgba?\(([^)]*)\)/.exec(o); if (!m) return null; const p = m[1].split(',').map(Number);
  return { c: '#' + p.slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, '0')).join(''), a: p[3] ?? 1 };
}
const SVG_PROPS = ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'display', 'visibility', 'color', 'opacity'];
const SVG_SHAPES = ['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'];
const SVG_QUIET = ['defs', 'style', 'title', 'desc', 'metadata', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'symbol', 'pattern', 'filter', 'marker', 'sodipodi:namedview', 'namedview'];
function svgDecl(txt, into) { for (const s of String(txt || '').split(';')) { const i = s.indexOf(':'); if (i < 0) continue; const k = s.slice(0, i).trim().toLowerCase(), v = s.slice(i + 1).trim().replace(/\s*!important$/, ''); if (SVG_PROPS.includes(k)) into[k] = v; } }
function svgRules(doc) {
  const rules = [];
  for (const el of doc.querySelectorAll('style')) {
    const css = (el.textContent || '').replace(/\/\*[\s\S]*?\*\//g, ''), re = /([^{}]+)\{([^}]*)\}/g; let m;
    while ((m = re.exec(css))) for (const sel of m[1].split(',')) { const s = sel.trim(); if (/^[.#]?[\w-]+$/.test(s)) rules.push([s, m[2]]); }
  }
  return rules;
}
const svgLen = (v, d = 0) => { const n = parseFloat(v); return isFinite(n) ? n : d; };
function svgShapeD(el) {
  const g = n => svgLen(el.getAttribute(n)), t = el.tagName.toLowerCase().replace(/^svg:/, '');
  if (t === 'path') return el.getAttribute('d') || '';
  if (t === 'rect') {
    const x = g('x'), y = g('y'), w = g('width'), h = g('height'); if (!(w > 0 && h > 0)) return '';
    let rx = el.hasAttribute('rx') ? g('rx') : el.hasAttribute('ry') ? g('ry') : 0, ry = el.hasAttribute('ry') ? g('ry') : rx; rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
    if (!(rx > 0 && ry > 0)) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
    return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
  }
  if (t === 'circle' || t === 'ellipse') {
    const cx = g('cx'), cy = g('cy'), rx = t === 'circle' ? g('r') : g('rx'), ry = t === 'circle' ? g('r') : g('ry'); if (!(rx > 0 && ry > 0)) return '';
    return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
  }
  if (t === 'line') return `M${g('x1')} ${g('y1')}L${g('x2')} ${g('y2')}`;
  const pts = (el.getAttribute('points') || '').trim(); if (!pts) return '';
  return 'M' + pts + (t === 'polygon' ? 'Z' : '');
}
// chuyển màu: {g: lin|rad, stops, x0, y0, x1, y1} theo khung của hình (0..1), như ⬛ Hình
function svgGrad(doc, id, box) {
  let el = doc.getElementById(id); if (!el) return null;
  const tag = el.tagName.toLowerCase().replace(/^svg:/, ''); if (!/gradient$/.test(tag)) return null;
  let src = el; for (let k = 0; k < 5 && !src.querySelector('stop'); k++) { const h = (src.getAttribute('href') || src.getAttribute('xlink:href') || '').replace(/^#/, ''); const n = h && doc.getElementById(h); if (!n) break; src = n; }
  const stops = [...src.querySelectorAll('stop')].map(s => {
    const st = {}; svgDecl(s.getAttribute('style'), st); const col = svgColor(s.getAttribute('stop-color') || (s.getAttribute('style') || '').replace(/.*stop-color\s*:\s*([^;]+).*/s, '$1') || '#000', {}) || { c: '#000000' };
    const o = s.getAttribute('offset') || '0'; return [/%$/.test(o) ? parseFloat(o) / 100 : +o || 0, col.c];
  });
  if (!stops.length) return null;
  const user = el.getAttribute('gradientUnits') === 'userSpaceOnUse', fr = (v, d, a, b) => { if (v == null) return d; const n = /%$/.test(v) ? parseFloat(v) / 100 : parseFloat(v); if (!isFinite(n)) return d; return user ? (n - a) / (b || 1) : n; };
  const bx = box.x, by = box.y, bw = box.w, bh = box.h, A = n => el.getAttribute(n);
  if (tag === 'radialgradient') { const cx = fr(A('cx'), 0.5, bx, bw), cy = fr(A('cy'), 0.5, by, bh), r = fr(A('r'), 0.5, 0, bw); return { g: 'rad', stops, x0: cx, y0: cy, x1: cx + r, y1: cy }; }
  return { g: 'lin', stops, x0: fr(A('x1'), 0, bx, bw), y0: fr(A('y1'), 0, by, bh), x1: fr(A('x2'), 1, bx, bw), y1: fr(A('y2'), 0, by, bh) };
}
// đọc cả file: {strokes, n, skip: {tên thẻ: số}, holes}
function svgParse(text, w = W, h = H) {
  const doc = new DOMParser().parseFromString(String(text || ''), 'image/svg+xml'), root = doc.documentElement;
  if (!root || root.tagName.toLowerCase().replace(/^svg:/, '') !== 'svg' || doc.querySelector('parsererror')) return null;
  const rules = svgRules(doc), shapes = [], skip = {}; let holes = 0;
  const walk = (el, M, st, op) => {
    const tag = el.tagName.toLowerCase();
    const t = tag.replace(/^svg:/, '');
    if (SVG_QUIET.includes(t) || SVG_QUIET.includes(tag)) return;
    const s = { ...st, display: '', visibility: st.visibility };
    for (const k of SVG_PROPS) if (el.hasAttribute(k)) s[k] = el.getAttribute(k);
    const cls = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean), id = el.getAttribute('id');
    for (const [sel, decl] of rules) if (sel === t || (sel[0] === '.' && cls.includes(sel.slice(1))) || (sel[0] === '#' && sel.slice(1) === id)) svgDecl(decl, s);
    svgDecl(el.getAttribute('style'), s);
    if (s.display === 'none') return;
    let m = mMul(M, svgXform(el.getAttribute('transform')));
    const o = op * (s.opacity != null && s.opacity !== '' ? clamp(svgLen(s.opacity, 1), 0, 1) : 1); delete s.opacity;
    if (t === 'svg' || t === 'g' || t === 'a' || t === 'switch') {
      if (t === 'svg' && el !== root) m = mMul(m, [1, 0, 0, 1, svgLen(el.getAttribute('x')), svgLen(el.getAttribute('y'))]);
      for (const c of el.children) walk(c, m, s, o);
      return;
    }
    if (!SVG_SHAPES.includes(t)) { skip[t] = (skip[t] || 0) + 1; return; }
    if (s.visibility === 'hidden') return;
    const subs = svgPathSubs(svgShapeD(el)); if (!subs.length) return;
    shapes.push({ el, t, subs, M: m, s, o });
  };
  walk(root, [1, 0, 0, 1, 0, 0], { fill: '#000' }, 1);
  // khung: viewBox, không thì width/height, không thì vừa hình
  let vb = (root.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  if (!(vb.length === 4 && vb[2] > 0 && vb[3] > 0)) {
    const rw = svgLen(root.getAttribute('width')), rh = svgLen(root.getAttribute('height'));
    if (rw > 0 && rh > 0 && !/%/.test(root.getAttribute('width') || '')) vb = [0, 0, rw, rh];
    else {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const sh of shapes) for (const sp of sh.subs) for (const [x, y] of sp.pts) { const q = mApply(sh.M, x, y); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
      vb = isFinite(x0) ? [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)] : [0, 0, 1, 1];
    }
  }
  const k = Math.min(w * 0.9 / vb[2], h * 0.9 / vb[3]), F = [k, 0, 0, k, (w - vb[2] * k) / 2 - vb[0] * k, (h - vb[3] * k) / 2 - vb[1] * k];
  const strokes = [];
  for (const sh of shapes) {
    const s = sh.s, M = mMul(F, sh.M), sc = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || k;
    let fill = null, fa = 1; const fv = String(s.fill ?? '#000').trim(), um = /^url\(\s*['"]?#([^)'"]+)['"]?\s*\)/.exec(fv);
    let ub = null;
    if (um) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const sp of sh.subs) for (const [x, y] of sp.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      ub = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; fill = svgGrad(doc, um[1], ub);
      if (!fill) { const fb = /\)\s*(.+)$/.exec(fv); const c = fb && svgColor(fb[1], s); fill = c ? c.c : null; if (c) fa = c.a; }
    } else { const c = svgColor(fv, s); if (c) { fill = c.c; fa = c.a; } }
    if (sh.t === 'line' || sh.t === 'polyline') fill = sh.t === 'polyline' ? fill : null;
    const sv = svgColor(s.stroke, s), sw = sv ? Math.max(0.5, svgLen(s['stroke-width'], 1) * sc) : 0;
    if (!fill && !sv) continue;
    const fo = clamp(svgLen(s['fill-opacity'], 1), 0, 1) * fa, so = clamp(svgLen(s['stroke-opacity'], 1), 0, 1) * (sv ? sv.a : 1);
    const polys = sh.subs.map(sp => sp.pts.map(([x, y]) => mApply(M, x, y)));
    sh.subs.forEach((sp, j) => {
      let pts = rdp(polys[j], 0.35); if (pts.length < 2) return;
      if (fill && j > 0 && polys.slice(0, j).some(P => P.length > 2 && svgInPoly(polys[j][0], P))) holes++;
      const base = { pk: 1 }, mk = o2 => strokes.push({ id: newId(), ...base, ...o2, pts: pts.map(q => ({ x: q.x, y: q.y })) });
      const closed = sp.cl || (fill && !sv);
      if (fill && sv && !sp.cl) { mk({ c: sv.c, w: 0, a: fo, cl: 1, fill: typeof fill === 'object' ? { ...fill, stops: fill.stops.map(z => [z[0], z[1]]) } : fill }); mk({ c: sv.c, w: sw, a: so }); return; }
      if (closed && pts.length > 2 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.5) pts = pts.slice(0, -1);
      const o2 = { c: sv ? sv.c : (typeof fill === 'string' ? fill : '#000000'), w: sv ? sw : 0, a: (fill ? fo : so) * sh.o };
      if (closed && pts.length > 2) { o2.cl = 1; if (fill) o2.fill = typeof fill === 'object' ? { ...fill, stops: fill.stops.map(z => [z[0], z[1]]) } : fill; }
      if (o2.a >= 0.999) delete o2.a;
      if (!o2.fill && !(o2.w > 0)) return;
      mk(o2);
    });
  }
  return { strokes, n: shapes.length, skip, holes };
}
function svgInPoly(p, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > p.y) !== (P[j].y > p.y) && p.x < (P[j].x - P[i].x) * (p.y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; }
const SVG_MAX = 4000;
async function svgImport(text, name) {
  const r = svgParse(text);
  if (!r) { toast(`Không đọc được ${name || 'file SVG'}`, 3000); return null; }
  if (!r.strokes.length) { toast('File SVG không có hình nào app đọc được (chỉ đọc path, rect, circle, ellipse, line, polyline, polygon)', 4500); return r; }
  let strokes = r.strokes, cut = 0; if (strokes.length > SVG_MAX) { cut = strokes.length - SVG_MAX; strokes = strokes.slice(0, SVG_MAX); }
  if (playing) stopPlay(); commitFloating(); histFlush();
  const f = curFrame(), before = cloneVec(f.vec || []);
  f.vec = [...(f.vec || []), ...strokes];
  pushEntry(vecEntry(f, before, cloneVec(f.vec)));
  S.showVec = true; setLayer('vec'); updateToggles(); markEdited(f); requestRender();
  const sk = Object.entries(r.skip), parts = [];
  if (sk.length) parts.push(`bỏ qua ${sk.reduce((a, [, n]) => a + n, 0)} thứ chưa hỗ trợ (${sk.map(([t, n]) => `${n} ${t}`).join(', ')})`);
  if (r.holes) parts.push(`${r.holes} lỗ trong hình (vd. chữ O) bị tô kín`);
  if (cut) parts.push(`chỉ lấy ${SVG_MAX} nét đầu`);
  toast(`📥 Đã thêm ${strokes.length} nét vào lớp Nét${parts.length ? ' — ' + parts.join('; ') : ''}. Hoàn tác được.`, parts.length ? 6000 : 3500);
  return r;
}
