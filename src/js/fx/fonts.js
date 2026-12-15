/* ===== ⭐ Font chữ của riêng mình =====
   File font (.ttf/.otf/.woff/.woff2) lưu THEO MÁY trong IndexedDB: danh sách `user-fonts` = [{id, name, ext}] + dữ liệu `ufont:<id>` (ArrayBuffer).
   Mở app thì `ufLoadAll` nạp hết bằng `new FontFace('fsu <tên>', dữ liệu)` (chạy offline). Chữ lưu `t.font = tên`; `fxFont(style, font)`
   (text-camera.js) dùng font đó khi đã nạp (`ufHas`), không có thì font mặc định + báo 1 lần mỗi tên (`ufWarn`). `fontsReady` chờ `ufReady`.
   Hàng `#ufRow` trong tab 🔤 Chữ: Có sẵn · từng font (viết bằng chính font đó, câu thử có dấu) · ＋ Thêm font…; chạm = đổi font của chữ đang
   chọn (cả đoạn frame cùng id, undo tự động) hoặc của chữ sắp thêm (`ufNew`); giữ = xoá khỏi máy. ZIP mang theo font đang dùng
   (`ufZipOut` → `fonts/…`, `timing.fonts`; `ufZipIn` khi mở ZIP). Chưa đi kèm ☁ đồng bộ. */
const UF_KEY = 'user-fonts', UF_SAMPLE = 'Tiếng Việt ổn không?';
const UF = { list: [], faces: new Map(), warned: new Set(), done: false };
let ufNew = '';   // font for the next ＋ Thêm chữ ('' = built-in)
const ufFam = n => 'fsu ' + n;
const ufHas = n => UF.faces.has(n);
function ufCss(n) { return `"${ufFam(n).replace(/"/g, '')}"`; }
function ufWarn(n) {
  if (!n || ufHas(n) || !UF.done || UF.warned.has(n)) return;
  UF.warned.add(n); setTimeout(() => toast(`Máy này chưa có font "${n}": tạm dùng font có sẵn. Thêm font ở 🔤 Chữ → ＋ Thêm font…`, 4000), 0);
}
async function ufRegister(name, buf) {
  const ff = new FontFace(ufFam(name), buf.slice ? buf.slice(0) : buf); await ff.load();
  const old = UF.faces.get(name); if (old) document.fonts.delete(old);
  document.fonts.add(ff); UF.faces.set(name, ff); return ff;
}
let ufReadyP = null;
async function ufLoadAll() {
  try {
    UF.list = (await idbGet(UF_KEY)) || [];
    for (const e of UF.list) { try { const b = await idbGet('ufont:' + e.id); if (b) await ufRegister(e.name, b); } catch (err) { console.warn('font', e.name, err); } }
  } catch (e) { /* no IDB */ }
  UF.done = true; if (typeof requestRender === 'function') requestRender(); ufSync();
}
const ufReady = () => ufReadyP || (ufReadyP = ufLoadAll());
setTimeout(ufReady, 0);   // after the whole script (idb helpers are further down)
function ufCleanName(fileName) {
  return String(fileName || 'Font').replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[_]+/g, ' ').replace(/["\\]/g, '').trim().slice(0, 40) || 'Font';
}
// add a font file; returns its name (null = not a font)
async function ufAdd(name, buf, ext) {
  await ufReady();
  name = ufCleanName(name);
  try { await ufRegister(name, buf); } catch (e) { toast('File này không phải font dùng được (.ttf, .otf, .woff, .woff2)', 3500); return null; }
  let e = UF.list.find(x => x.name === name);
  if (!e) { e = { id: newId(), name, ext: ext || 'ttf' }; UF.list.push(e); } else e.ext = ext || e.ext;
  try { await idbPut('ufont:' + e.id, buf); await idbPut(UF_KEY, UF.list); msyChanged(); } catch (err) { toast('Không lưu được font: ' + err.message, 3000); }
  UF.warned.delete(name); ufSync(); requestRender(); return name;
}
function ufPick() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.ttf,.otf,.woff,.woff2,font/*'; inp.multiple = true; inp.id = 'ufFile'; inp.hidden = true;
  inp.addEventListener('change', async () => {
    const fs = [...inp.files]; inp.remove(); let last = null;
    for (const f of fs) { const ext = ((f.name.match(/\.(ttf|otf|woff2?)$/i) || [])[1] || 'ttf').toLowerCase(); const n = await ufAdd(f.name, await f.arrayBuffer(), ext); if (n) last = n; }
    if (last) { ufChoose(last); toast(`Đã thêm font "${last}". Nhớ chỉ dùng font bạn có quyền dùng (font miễn phí cho thương mại hoặc đã mua).`, 4500); }
  });
  document.body.append(inp); inp.click();
}
async function ufRemove(name) {
  const e = UF.list.find(x => x.name === name); if (!e) return;
  const ok = await modal({ title: 'Xoá font khỏi máy?', html: `<p>Font <b>${escHtml(name)}</b> sẽ bị xoá khỏi máy này (cả máy khác nếu đang bật ☁ đồng bộ). Chữ đang dùng font này chuyển về font có sẵn (thêm lại font thì hiện lại).</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '🗑 Xoá', value: 'del', danger: true }] });
  if (ok !== 'del') return;
  UF.list = UF.list.filter(x => x !== e); const ff = UF.faces.get(name); if (ff) document.fonts.delete(ff); UF.faces.delete(name);
  try { await idbDel('ufont:' + e.id); await idbPut(UF_KEY, UF.list); msyChanged(); } catch (err) { /* ignore */ }
  UF.warned.add(name); if (ufNew === name) ufNew = '';
  S.frames.forEach(f => { if ((f.texts || []).some(t => t.font === name)) f.ver++; });
  ufSync(); requestRender(); toast('Đã xoá font ' + name, 2000);
}
// tap a font: the selected text (its whole run of copies) or the next new text
function ufChoose(name) {
  const t = (curFrame().texts || []).find(x => x.id === fxSel);
  if (!t) { ufNew = name; ufSync(); toast(name ? `Chữ thêm sau sẽ dùng font ${name}` : 'Chữ thêm sau dùng font có sẵn', 1800); return; }
  const [a, b] = txRun(S.cur, t.id);
  for (let k = a; k <= b; k++) { const g = S.frames[k], x = (g.texts || []).find(y => y.id === t.id); if (!x) continue; if (name) x.font = name; else delete x.font; g.ver++; }
  scheduleSave(); fxSyncBar(); requestRender();
}
function ufSync() {
  const row = document.getElementById('ufRow'); if (!row) return;
  const t = typeof curFrame === 'function' && S.frames && S.frames.length ? (curFrame().texts || []).find(x => x.id === fxSel) : null, cur = t ? t.font || '' : ufNew;
  const key = JSON.stringify([UF.list.map(e => e.name), cur, UF.faces.size, cur && !ufHas(cur)]); if (row.dataset.k === key) return; row.dataset.k = key;
  const miss = cur && !ufHas(cur) ? `<button class="chip small on miss" data-uf="${escHtml(cur)}" title="Máy này chưa có font này">⚠ ${escHtml(cur)}</button>` : '';
  row.innerHTML = `<span class="lbl"><b>Font:</b></span><button class="chip small${cur ? '' : ' on'}" data-uf="">Có sẵn</button>` + miss +
    UF.list.map(e => `<button class="chip small ufc${cur === e.name ? ' on' : ''}" data-uf="${escHtml(e.name)}" title="Chạm = dùng · giữ = xoá khỏi máy" style="font-family:${escHtml(ufCss(e.name))},system-ui"><b>${escHtml(e.name)}</b> <span>${UF_SAMPLE}</span></button>`).join('') +
    `<button class="chip small" id="ufAdd" title="Chọn file .ttf, .otf, .woff, .woff2">＋ Thêm font…</button>`;
  row.querySelector('#ufAdd').addEventListener('click', ufPick);
  row.querySelectorAll('[data-uf]').forEach(b => {
    let tm = 0, held = false; const n = b.dataset.uf;
    b.addEventListener('pointerdown', () => { held = false; clearTimeout(tm); if (n && UF.list.some(e => e.name === n)) tm = setTimeout(() => { held = true; ufRemove(n); }, 600); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => clearTimeout(tm)));
    b.addEventListener('contextmenu', e => { e.preventDefault(); if (n && UF.list.some(x => x.name === n)) { held = true; ufRemove(n); } });
    b.addEventListener('click', () => { if (held) { held = false; return; } ufChoose(n); });
  });
}
// ZIP: the fonts the project uses go along (fonts/<id>.<ext>)
async function ufZipOut(files) {
  await ufReady(); const used = new Set(); S.frames.forEach(f => (f.texts || []).forEach(t => { if (t.font) used.add(t.font); }));
  const out = [];
  for (const e of UF.list) { if (!used.has(e.name)) continue; try { const b = await idbGet('ufont:' + e.id); if (!b) continue; const file = `fonts/${e.id}.${e.ext || 'ttf'}`; files.push({ name: file, data: new Uint8Array(b) }); out.push({ name: e.name, file, ext: e.ext }); } catch (err) { /* skip */ } }
  return out;
}
async function ufZipIn(list, zbuf) {
  for (const e of list || []) { if (ufHas(e.name)) continue; const b = zbuf(e.file); if (b) await ufAdd(e.name, b, e.ext); }
}
