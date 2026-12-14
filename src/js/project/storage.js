/* ===== 📊 Dung lượng máy (tính năng 18) =====
   Báo TRƯỚC khi lưu thất bại: sau mỗi lần lưu (tối đa 1 lần / STO_EVERY) đọc navigator.storage.estimate(); còn dưới
   STO_LOW (10%) chỗ trống thì hiện cảnh báo 1 lần mỗi ngày ('fs-sto-warn') với 2 nút 💾 Xuất ZIP và 🗑 Dọn thùng rác.
   Menu → Tệp: dòng "Đã dùng X / Y" + thanh (stoMenuBar), chạm = stoDialog: thanh + danh sách dự án xếp theo dung lượng
   (stoProjSizes: 1 lượt cursor qua IndexedDB, cộng bản ghi 'project:<id>' + blob 'blob:<id>:…' + bản trước 'hist:<id>…';
   dự án trong 🗑 Thùng rác có nhãn riêng; phần còn lại = kho dùng chung, cài đặt). */
const STO_LOW = 0.1, STO_EVERY = 60e3;
let stoLastCheck = 0;
function stoFmt(b) { if (!(b >= 0)) return '?'; if (b < 1e6) return (b > 0 && b < 1e3 ? '< 1' : Math.round(b / 1e3)) + ' KB'; if (b < 1e9) return (b < 1e7 ? (b / 1e6).toFixed(1) : Math.round(b / 1e6)) + ' MB'; return (b / 1e9).toFixed(1).replace('.', ',') + ' GB'; }
async function stoEstimate() {
  try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); if (e && e.quota > 0) return { usage: e.usage || 0, quota: e.quota, free: Math.max(0, e.quota - (e.usage || 0)) }; } } catch (e) { /* trình duyệt không cho biết */ }
  return null;
}
// rough bytes of a stored value (Blob / ArrayBuffer by size, other things by their text)
function stoSizeOf(v, depth = 0) {
  if (v == null) return 0;
  if (typeof v === 'string') return v.length;
  if (typeof v !== 'object') return 8;
  if (typeof Blob !== 'undefined' && v instanceof Blob) return v.size;
  if (v instanceof ArrayBuffer) return v.byteLength;
  if (ArrayBuffer.isView(v)) return v.byteLength;
  if (depth > 40) return 0;
  let n = 0; for (const k in v) n += k.length + stoSizeOf(v[k], depth + 1); return n;
}
async function stoProjSizes() {
  const db = await idbOpen(), by = new Map(); let other = 0;
  await new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readonly'), cur = tx.objectStore('kv').openCursor();
    cur.onsuccess = () => {
      const c = cur.result; if (!c) return;
      const k = String(c.key), sz = stoSizeOf(c.value), m = /^(?:project|blob|hist):([^:]+)/.exec(k);
      if (m) by.set(m[1], (by.get(m[1]) || 0) + sz); else other += sz;
      c.continue();
    };
    cur.onerror = () => rej(cur.error); tx.oncomplete = () => res(); tx.onabort = () => rej(tx.error || new Error('abort'));
  });
  return { by, other };
}
async function stoRows() {
  const [{ by, other }, L, T] = await Promise.all([stoProjSizes(), projIndex(), trashList()]);
  const rows = [...L.map(x => ({ id: x.id, name: x.name || 'Dự án', frames: x.frames, thumb: x.thumb, size: by.get(x.id) || 0 })), ...T.map(x => ({ id: x.id, name: x.name || 'Dự án', frames: x.frames, thumb: x.thumb, size: by.get(x.id) || 0, trash: true }))];
  const known = new Set(rows.map(r => r.id)); let lost = 0; for (const [id, n] of by) if (!known.has(id)) lost += n;
  return { rows: rows.sort((a, b) => b.size - a.size), other: other + lost, trash: T.length, trashSize: rows.filter(r => r.trash).reduce((a, r) => a + r.size, 0) };
}
function stoBarHtml(e) {
  if (!e) return '<div class="stoBar"><div class="stoTxt">💾 Trình duyệt không cho biết dung lượng máy</div></div>';
  const p = Math.min(1, e.usage / e.quota), low = e.free < e.quota * STO_LOW;
  return `<div class="stoBar${low ? ' low' : ''}"><div class="stoTxt">💾 Đã dùng <b>${stoFmt(e.usage)}</b> / ${stoFmt(e.quota)}${low ? ' · sắp đầy' : ''}</div><div class="stoTrack"><i style="width:${(p * 100).toFixed(1)}%"></i></div></div>`;
}
// Menu → Tệp: the bar, filled when the estimate arrives; tap = details
function stoMenuBar(ov) {
  const sec = ov.querySelector('.mnG'); if (!sec) return;
  const b = document.createElement('button'); b.className = 'stoMenu'; b.id = 'stoMenu'; b.innerHTML = stoBarHtml(null).replace('Trình duyệt không cho biết dung lượng máy', 'Dung lượng máy…');
  sec.append(b);
  stoEstimate().then(e => { b.innerHTML = stoBarHtml(e); });
  b.addEventListener('click', () => { const c = ov.querySelector('.btns .btn'); if (c) c.click(); stoDialog(); });
}
async function stoCleanTrash() {
  const T = await trashList(); if (!T.length) { toast('Thùng rác đang trống'); return 0; }
  const pm = progress('Đang dọn thùng rác…');
  try { for (const x of T) await trashPurge(x.id); } finally { pm.close(); }
  toast(`🗑 Đã xoá hẳn ${T.length} dự án trong thùng rác`, 3000); return T.length;
}
async function stoDialog() {
  if (saveT) { clearTimeout(saveT); await saveProject(); }
  const pm = progress('Đang đo dung lượng…'); let e = null, R = null;
  try { [e, R] = await Promise.all([stoEstimate(), stoRows()]); } finally { pm.close(); }
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rows = R.rows.map(r => `<div class="prow${r.id === curProjId ? ' on' : ''}" data-id="${r.id}"><img src="${esc(r.thumb)}" alt=""><div class="pinfo"><b>${r.trash ? '🗑 ' : ''}${esc(r.name)}</b><span>${r.frames || 1} frame${r.trash ? ' · trong thùng rác' : ''}${r.id === curProjId ? ' · đang mở' : ''}</span></div><div class="stoSz">${stoFmt(r.size)}</div></div>`).join('');
  return modal({ title: '📊 Dung lượng máy', html: stoBarHtml(e) +
    `<p class="lbl">Dự án lưu trong trình duyệt của máy này. Đầy thì app không lưu được nữa: nên Xuất ZIP dự án lớn rồi xoá bớt.</p>` +
    `<div class="menu-grid" style="margin-top:4px"><button class="btn" id="stoZip">💾 Xuất ZIP dự án đang mở</button><button class="btn" id="stoTrash"${R.trash ? '' : ' disabled'}>🗑 Dọn thùng rác${R.trash ? ` (${R.trash} · ${stoFmt(R.trashSize)})` : ''}</button><button class="btn" id="stoProj">📁 Dự án của bạn</button></div>` +
    `<div class="plist" id="stoList">${rows || '<p class="lbl">Chưa có dự án</p>'}</div>` +
    `<p class="lbl">Kho dùng chung (nhân vật, bộ phận, cài đặt…): ${stoFmt(R.other)}</p>`,
    buttons: [{ label: 'Đóng', value: null }], onOpen: (ov, close) => {
      ov.querySelector('.dlg').classList.add('wide');
      ov.querySelector('#stoZip').addEventListener('click', () => { close(); exportZip(); });
      ov.querySelector('#stoProj').addEventListener('click', () => { close(); projectsDialog(); });
      ov.querySelector('#stoTrash').addEventListener('click', async () => { close(); await stoCleanTrash(); stoDialog(); });
    } });
}
// after a save: warn once a day while less than 10% is free
async function stoCheck(force) {
  const e = await stoEstimate(); if (!e) return false;
  if (e.free >= e.quota * STO_LOW) return false;
  const today = new Date().toDateString(); let seen = ''; try { seen = localStorage.getItem('fs-sto-warn') || ''; } catch (err) { /* không có localStorage */ }
  if (!force && seen === today) return false;
  try { localStorage.setItem('fs-sto-warn', today); } catch (err) { /* không có localStorage */ }
  const nT = (await trashList()).length;
  modal({ title: '⚠ Máy sắp hết chỗ lưu', html: stoBarHtml(e) + `<p>Chỉ còn ${stoFmt(e.free)}. Khi đầy, app sẽ <b>không lưu được</b> bài đang vẽ. Hãy Xuất ZIP để giữ bài, rồi dọn bớt.</p>`,
    buttons: [{ label: 'Để sau', value: null }, ...(nT ? [{ label: `🗑 Dọn thùng rác (${nT})`, value: null, action: () => { stoCleanTrash(); } }] : [{ label: '📊 Xem chi tiết', value: null, action: () => { setTimeout(stoDialog, 0); } }]), { label: '💾 Xuất ZIP', primary: true, value: null, action: () => { setTimeout(exportZip, 0); } }] });
  return true;
}
function stoCheckSoon() { if (Date.now() - stoLastCheck < STO_EVERY) return; stoLastCheck = Date.now(); stoCheck().catch(e => console.error(e)); }
