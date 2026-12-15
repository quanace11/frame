/* ===== 📁 Thư mục layer + 🔦 Chỉ mình tôi (solo) =====
   Like Animate's layer folders and Moho's solo button, in the 🗂 Layer tab of the side panel.
   📁 A folder is just a name on the root piece: p.fd (saved through ppPartMeta, undone by the automatic undo).
      Layers of one folder always sit next to each other (lfGroup inside lyrApplyOrder), so the folder row in the list
      stands where its front-most layer is. Folder row: ▸/▾ fold (only in this session, LF.fold), 👁 hide/show all of them
      on every frame (lh, like each row's 👁), 🔦 solo the whole folder; chạm 2 lần = đổi tên. Button 📁 at the bottom of the
      panel (#lyrFd) puts the layer being chosen into a folder / takes it out.
   🔦 Solo (LF.solo = Set of root ids, NOT saved, not in undo): only those layers are drawn on the EDITING canvas and only they
      can be picked there (ppHit). Playing, the frame pictures, export: unchanged. Render sets lfSoloNow around its drawPuppet. */
var LF = { solo: null, soloKey: null, fold: new Set() };
var lfSoloNow = null;   // read by drawPuppet's shown(): set only while render() draws the frame being edited
const lfSoloView = () => (LF.solo && !playing ? LF.solo : null);
const lfFolders = () => { const out = []; for (const r of lyrOrder()) if (r.fd && !out.includes(r.fd)) out.push(r.fd); return out; };
const lfMembers = name => lyrOrder().filter(r => r.fd === name);
// keep each folder's layers together, where its front-most layer stands (order = front first)
function lfGroup(order) {
  const out = [], done = new Set();
  for (const r of order) {
    if (!r.fd) { out.push(r); continue; }
    if (done.has(r.fd)) continue; done.add(r.fd);
    for (const q of order) if (q.fd === r.fd) out.push(q);
  }
  return out;
}
function lfSoloSet(key, ids) {
  if (LF.soloKey === key) { LF.solo = null; LF.soloKey = null; toast('Đã thôi 🔦 Chỉ mình tôi: hiện lại mọi layer', 1600); }
  else { LF.solo = new Set(ids); LF.soloKey = key; toast('🔦 Chỉ mình tôi: khung sửa chỉ hiện ' + (key.startsWith('F:') ? 'thư mục "' + key.slice(2) + '"' : '"' + lyrName(ppPart(key)) + '"') + ' (phát và xuất vẫn đủ)', 2400); }
  requestRender(); lyrSync(true);
}
function lfSoloCheck() {   // a layer removed / taken out of the folder: keep the solo set honest
  if (!LF.solo) return;
  const ids = LF.soloKey.startsWith('F:') ? lfMembers(LF.soloKey.slice(2)).map(r => r.id) : (ppPart(LF.soloKey) ? [LF.soloKey] : []);
  if (!ids.length) { LF.solo = null; LF.soloKey = null; requestRender(); } else LF.solo = new Set(ids);
}
function lfEyeAll(name) {
  const m = lfMembers(name); if (!m.length) return; const hide = m.some(r => !r.lh);
  for (const r of m) r.lh = hide ? true : null;
  S.frames.forEach(f => { f.ver++; queueThumbFor(f); });
  toast(hide ? `Đã ẩn cả thư mục "${name}" ở mọi frame` : `Đã hiện cả thư mục "${name}"`, 1800);
  scheduleSave(); requestRender(); lyrSync(true); ppSyncBar();
}
function lfSetFolder(rootId, name) {
  const r = ppPart(rootId); if (!r) return; r.fd = name ? String(name).trim().slice(0, 30) || null : null;
  if (r.fd) LF.fold.delete(r.fd);
  lyrApplyOrder(lyrOrder()); lfSoloCheck();
  toast(r.fd ? `"${lyrName(r)}" vào thư mục "${r.fd}"` : `"${lyrName(r)}" ra khỏi thư mục`, 1600);
}
function lfRename(name) {
  return (async () => {
    let val = null;
    await modal({ title: 'Đổi tên thư mục', html: `<input id="lfNameIn" value="${name.replace(/"/g, '&quot;')}" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text)">`,
      buttons: [{ label: 'Huỷ', value: null }, { label: 'Lưu', primary: true, action: () => { val = $('#lfNameIn').value.trim().slice(0, 30); } }] });
    if (!val || val === name) return;
    for (const r of lfMembers(name)) r.fd = val;
    if (LF.fold.delete(name)) LF.fold.add(val);
    if (LF.soloKey === 'F:' + name) LF.soloKey = 'F:' + val;
    lyrApplyOrder(lyrOrder());
  })();
}
// 📁 button: put the chosen layer into a folder (one already there or a new name), or take it out
async function lfDialog(rootId) {
  const r = ppPart(rootId); if (!r) { toast('Chọn 1 layer trước (chạm vào dòng của nó)', 1800); return; }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const fs = lfFolders(); let pick;
  const html = `<div class="hint" style="margin-bottom:8px">Layer "${esc(lyrName(r))}"${r.fd ? ` đang ở thư mục "${esc(r.fd)}"` : ''}. Các layer cùng thư mục luôn đứng liền nhau, ẩn/hiện và 🔦 Chỉ mình tôi được cả nhóm.</div>`
    + (fs.length ? `<div class="chips" style="flex-wrap:wrap;margin-bottom:8px">${fs.map(n => `<button class="chip${n === r.fd ? ' on' : ''}" data-lfp="${esc(n)}">📁 ${esc(n)}</button>`).join('')}</div>` : '')
    + `<div style="display:flex;gap:6px"><input id="lfNew" placeholder="Tên thư mục mới (vd. Nhân vật chính)" style="flex:1;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text)"></div>`;
  await modal({ title: '📁 Thư mục layer', html,
    onOpen: box => { box.querySelectorAll('[data-lfp]').forEach(b => b.addEventListener('click', () => { pick = b.dataset.lfp; box.querySelectorAll('[data-lfp]').forEach(x => x.classList.toggle('on', x === b)); $('#lfNew').value = ''; })); },
    buttons: [{ label: 'Huỷ', value: null }].concat(r.fd ? [{ label: 'Ra khỏi thư mục', action: () => { pick = ''; } }] : [])
      .concat([{ label: '✓ Cho vào', primary: true, action: () => { const v = $('#lfNew').value.trim(); if (v) pick = v; } }]) });
  if (pick === undefined || pick === (r.fd || '')) return;
  lfSetFolder(rootId, pick);
}
// the folder row in 🗂 Layer
function lfRowHtml(name, n) {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const m = lfMembers(name), allOff = m.every(r => r.lh), folded = LF.fold.has(name), solo = LF.soloKey === 'F:' + name;
  return `<div class="lyr fold${allOff ? ' off' : ''}" data-lf="${esc(name)}"><button class="lfTog" data-lft="${esc(name)}" title="Gập / mở thư mục">${folded ? '▸' : '▾'}</button><span class="lic">📁</span><span class="lnm">${esc(name)} <small>(${n})</small></span>`
    + `<button class="leye" data-lfe="${esc(name)}" title="Ẩn/hiện cả thư mục ở mọi frame">${allOff ? '🚫' : '👁'}</button><button class="lsolo${solo ? ' on' : ''}" data-lfs="${esc(name)}" title="Chỉ mình tôi: khung sửa chỉ hiện thư mục này">🔦</button></div>`;
}
const lfSoloBtn = r => `<button class="lsolo${LF.soloKey === r.id ? ' on' : ''}" data-lrs="${r.id}" title="Chỉ mình tôi: khung sửa chỉ hiện layer này">🔦</button>`;
// list rows for the ppRow maker of lyrSync: folder headers + indented members (folded ones left out)
function lfListHtml(order, ppRow) {
  let out = ''; const done = new Set();
  for (const r of order) {
    if (!r.fd) { out += ppRow(r); continue; }
    if (done.has(r.fd)) continue; done.add(r.fd);
    const m = order.filter(q => q.fd === r.fd); out += lfRowHtml(r.fd, m.length);
    if (!LF.fold.has(r.fd)) out += m.map(q => ppRow(q).replace('class="lyr pp', 'class="lyr pp infd')).join('');
  }
  return out;
}
// clicks on folder rows / 🔦 (called first by lyrWire's click handler; true = handled)
function lfClick(t) {
  if (t.dataset.lrs) { lfSoloSet(t.dataset.lrs, [t.dataset.lrs]); return true; }
  if (t.dataset.lfs) { const n = t.dataset.lfs; lfSoloSet('F:' + n, lfMembers(n).map(r => r.id)); return true; }
  if (t.dataset.lfe) { lfEyeAll(t.dataset.lfe); return true; }
  const row = t.closest('.lyr.fold');
  if (t.dataset.lft || row) { const n = t.dataset.lft || row.dataset.lf; if (LF.fold.has(n)) LF.fold.delete(n); else LF.fold.add(n); lyrSync(true); return true; }
  return false;
}
