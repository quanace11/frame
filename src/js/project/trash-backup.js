/* ========= 🗑 Thùng rác + 🕘 Bản trước (bản lưu tự động trên máy, không cần GitHub) =========
   - Xoá dự án = chuyển vào IDB 'trash' = [{id, name, frames, thumb, updated, del}] (bản ghi `project:<id>` + blob giữ
     nguyên), bỏ khỏi 'projects' nên mọi chỗ đọc projIndex() (☁ đồng bộ, init…) không phải đổi. Giữ BK.days ngày,
     dọn khi mở app (trashClean). Lấy lại = đưa về 'projects' với updated mới (☁ coi như sửa ở máy này → gửi lại).
   - Mốc tự lưu của dự án đang mở: mỗi BK.every có thay đổi (bkTick), giữ BK.keep mốc. Mốc = bản ghi JSON của dự án
     (`bkr:<pid>:<t>`), blob (PNG frame, âm thanh, video) chép theo NỘI DUNG vào `bkb:<pid>:<sha>`: blob không đổi giữa
     các mốc chỉ lưu 1 lần. Khoá `bkb:`/`bkr:` nằm ngoài blobRange nên phần dọn blob trong idbBlobPut không đụng tới.
     Danh sách mốc: `bkl:<pid>` = [{t, upd, name, frames, thumb}] mới trước. Lấy lại = DỰ ÁN MỚI (bkRestore).
   - 7 ngày chưa Xuất ZIP: 1 dòng nhắc trên khung (`#bkZipBan`), bấm là xuất. Lần xuất cuối ở localStorage `fs-zip-at`. */
const BK = { days: 30, every: 10 * 60000, keep: 10, zipDays: 7, tick: 60000, busy: false, hash: new WeakMap(), zipShown: false };
const bkRange = pre => IDBKeyRange.bound(pre, pre + '￿');
async function bkKeys(pre) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readonly'), r = tx.objectStore('kv').getAllKeys(bkRange(pre)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); tx.onabort = () => rej(tx.error || new Error('abort')); }); }
async function bkDelRange(pre) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(bkRange(pre)); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('abort')); }); }
const bkFmt = t => { const d = new Date(t); return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + d.toLocaleDateString('vi-VN'); };
const bkEsc = s => String(s || '').replace(/[<&"]/g, c => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' })[c]);

/* --- 🗑 Thùng rác --- */
async function trashList() { try { return (await idbGet('trash')) || []; } catch (e) { return []; } }
async function trashProject(id) {
  const L = await projIndex(), it = L.find(x => x.id === id); if (!it) return false;
  const T = (await trashList()).filter(x => x.id !== id); T.push({ ...it, del: Date.now() });
  await idbPut('trash', T);                                     // into the trash first: a crash in between never loses it
  await idbPut('projects', L.filter(x => x.id !== id));
  await syncNoteDeleted(id);
  return true;
}
async function trashRestore(id) {
  const T = await trashList(), it = T.find(x => x.id === id); if (!it) return false;
  if (!(await idbGet('project:' + id))) { await idbPut('trash', T.filter(x => x.id !== id)); toast('Dự án này không còn dữ liệu trên máy'); return false; }
  const L = (await projIndex()).filter(x => x.id !== id), row = { ...it, updated: Date.now() }; delete row.del;
  L.push(row); await idbPut('projects', L);
  await idbPut('trash', T.filter(x => x.id !== id));
  syncSoon(); return true;
}
async function trashPurge(id) {
  await idbDel('project:' + id); try { await deleteProjectBlobs(id); } catch (e) { console.error(e); }
  await bkDropAll(id);
  await idbPut('trash', (await trashList()).filter(x => x.id !== id));
}
// on app start: empty what is older than BK.days, and the mốc of projects that are gone (e.g. deleted by ☁ from the other device)
async function trashClean() {
  try {
    const T = await trashList(), old = T.filter(x => Date.now() - (x.del || 0) > BK.days * 864e5);
    for (const x of old) await trashPurge(x.id);
    const keep = new Set([...(await projIndex()).map(x => x.id), ...(await trashList()).map(x => x.id)]);
    for (const k of await bkKeys('bkl:')) { const id = k.slice(4); if (!keep.has(id)) await bkDropAll(id); }
  } catch (e) { console.error(e); }
}
async function trashDialog() {
  if (saveT) { clearTimeout(saveT); await saveProject(); }
  const T = (await trashList()).sort((a, b) => b.del - a.del);
  const left = x => Math.max(1, Math.ceil(BK.days - (Date.now() - x.del) / 864e5));
  const rows = T.map(x => `<div class="prow" data-id="${x.id}"><img src="${x.thumb || ''}" alt=""><div class="pinfo"><b>${bkEsc(x.name || 'Dự án')}</b><span>${x.frames || 1} frame · xoá lúc ${bkFmt(x.del)} · còn ${left(x)} ngày</span></div>
    <div class="pbtns"><button class="chip small on" data-ta="back">↩ Lấy lại</button><button class="chip small" data-ta="kill" style="color:var(--danger)">Xoá hẳn</button></div></div>`).join('');
  modal({ title: '🗑 Thùng rác', html: `${bkTabs('t', T.length)}<p class="lbl">Dự án đã xoá nằm đây ${BK.days} ngày rồi mới mất hẳn.</p><div class="plist">${rows || '<p class="lbl">Thùng rác trống</p>'}</div>`,
    buttons: T.length ? [{ label: 'Dọn sạch thùng rác', value: 'all', cls: 'danger' }, { label: 'Đóng', value: null }] : [{ label: 'Đóng', value: null }],
    onOpen: (ov, close) => {
      ov.querySelector('.dlg').classList.add('wide'); bkTabsWire(ov, close);
      ov.querySelectorAll('.prow [data-ta]').forEach(b => b.addEventListener('click', async () => {
        const id = b.closest('.prow').dataset.id;
        if (b.dataset.ta === 'back') { if (await trashRestore(id)) toast('↩ Đã lấy lại dự án'); }
        else {
          const ok = await modal({ title: 'Xoá hẳn dự án này?', html: '<p>Xoá hẳn thì không lấy lại được nữa.</p>', buttons: [{ label: 'Huỷ', value: false }, { label: 'Xoá hẳn', value: true, cls: 'danger' }] });
          if (!ok) return; await trashPurge(id); toast('Đã xoá hẳn');
        }
        close(null); trashDialog();
      }));
    } }).then(async v => {
    if (v !== 'all') return;
    const ok = await modal({ title: `Xoá hẳn ${T.length} dự án?`, html: '<p>Xoá hẳn thì không lấy lại được nữa.</p>', buttons: [{ label: 'Huỷ', value: false }, { label: 'Xoá hẳn', value: true, cls: 'danger' }] });
    if (!ok) { trashDialog(); return; }
    for (const x of T) await trashPurge(x.id);
    toast('🗑 Đã dọn sạch thùng rác');
  });
}
// tab row shared by 📁 Dự án và 🗑 Thùng rác
function bkTabs(on, n) { return `<div class="bkTabs"><button class="chip ${on === 'p' ? 'on' : ''}" data-bkt="p">📁 Dự án</button><button class="chip ${on === 't' ? 'on' : ''}" data-bkt="t">🗑 Thùng rác${n ? ' (' + n + ')' : ''}</button></div>`; }
function bkTabsWire(ov, close) {
  ov.querySelectorAll('[data-bkt]').forEach(b => b.addEventListener('click', () => { if (b.classList.contains('on')) return; close(null); if (b.dataset.bkt === 't') trashDialog(); else projectsDialog(); }));
}
// the 🗑 tab of 📁 Dự án shows how many items are in it (filled in after the dialog opened)
async function bkTabCount(ov) { const n = (await trashList()).length; const b = ov.querySelector('[data-bkt="t"]'); if (b && n) b.textContent = `🗑 Thùng rác (${n})`; }

/* --- 🕘 Bản trước (mốc tự lưu) --- */
async function bkHash(buf) {
  if (BK.hash.has(buf)) return BK.hash.get(buf);
  const ab = buf instanceof Blob ? await buf.arrayBuffer() : buf;
  let h;
  if (crypto.subtle) h = [...new Uint8Array(await crypto.subtle.digest('SHA-1', ab))].map(x => x.toString(16).padStart(2, '0')).join('');
  else { const u = new Uint8Array(ab); let a = 0x811c9dc5, c = 0; for (let i = 0; i < u.length; i++) { a = Math.imul(a ^ u[i], 16777619); c = (c + u[i] * (i + 1)) >>> 0; } h = (a >>> 0).toString(16) + c.toString(16) + u.length.toString(16); }
  if (typeof buf === 'object') BK.hash.set(buf, h);
  return h;
}
// visit every { ref: '…' } in a project record (frames, nền, âm thanh, video, nền dài)
async function bkWalk(o, fn) {
  if (!o || typeof o !== 'object' || o instanceof ArrayBuffer || ArrayBuffer.isView(o) || o instanceof Blob) return;
  if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { const v = o[i]; if (v && typeof v === 'object') { if (typeof v.ref === 'string') o[i] = await fn(v); else await bkWalk(v, fn); } } return; }
  for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object') { if (typeof v.ref === 'string') o[k] = await fn(v); else await bkWalk(v, fn); } }
}
async function bkList(pid) { try { return (await idbGet('bkl:' + pid)) || []; } catch (e) { return []; } }
async function bkTake(pid) {
  const rec = await idbGet('project:' + pid); if (!rec) return null;
  const it = (await projIndex()).find(x => x.id === pid) || {};
  const have = new Set(await bkKeys('bkb:' + pid + ':')), pre = blobPrefix(pid);
  await bkWalk(rec, async v => {
    if (!v.ref.startsWith(pre)) return v;
    const buf = (savedBlobsProj === pid && savedBlobs.get(v.ref)) || await idbGet(v.ref); if (!buf) return null;
    const key = 'bkb:' + pid + ':' + await bkHash(buf);
    if (!have.has(key)) { await idbPut(key, buf); have.add(key); }
    return { ref: key, n: v.ref.slice(pre.length) };
  });
  const t = Date.now();
  await idbPut('bkr:' + pid + ':' + t, rec);
  let list = await bkList(pid);
  list.unshift({ t, upd: it.updated || t, name: rec.name || it.name || 'Dự án', frames: (rec.frames || []).length, thumb: it.thumb || '' });
  const drop = list.slice(BK.keep); list = list.slice(0, BK.keep);
  await idbPut('bkl:' + pid, list);
  for (const d of drop) await idbDel('bkr:' + pid + ':' + d.t);
  if (drop.length) await bkGc(pid, list);
  return t;
}
// delete the content blobs no mốc uses any more
async function bkGc(pid, list) {
  const used = new Set();
  for (const s of list) { const r = await idbGet('bkr:' + pid + ':' + s.t); if (r) await bkWalk(r, async v => { used.add(v.ref); return v; }); }
  for (const k of await bkKeys('bkb:' + pid + ':')) if (!used.has(k)) await idbDel(k);
}
async function bkDropAll(pid) { await bkDelRange('bkr:' + pid + ':'); await bkDelRange('bkb:' + pid + ':'); await idbDel('bkl:' + pid); }
// every BK.tick: the open project changed since the last mốc and that mốc is ≥ BK.every old → take a new one
async function bkTick() {
  if (BK.busy || !curProjId || saving || saveT || stroke || playing) return;
  BK.busy = true;
  try {
    const pid = curProjId, it = (await projIndex()).find(x => x.id === pid);
    if (it) {
      const last = (await bkList(pid))[0];
      if (!last || (it.updated > last.upd && Date.now() - last.t >= BK.every)) await bkTake(pid);
    }
    bkZipCheck();
  } catch (e) { console.error(e); }
  BK.busy = false;
}
// a mốc becomes a NEW project (never overwrites): its blobs are copied under the new id
async function bkRestore(pid, t) {
  const s = (await bkList(pid)).find(x => x.t === t), rec = await idbGet('bkr:' + pid + ':' + t);
  if (!s || !rec) { toast('Không tìm thấy bản này'); return null; }
  const nid = newId(), pre = blobPrefix(nid);
  let k = 0;
  await bkWalk(rec, async v => { if (!v.ref.startsWith('bkb:')) return v; const buf = await idbGet(v.ref); if (!buf) return null; const key = pre + (v.n || 'x' + (k++)); await idbPut(key, buf); return { ref: key }; });
  const d = new Date(t), z = n => String(n).padStart(2, '0');
  rec.name = `${s.name} (bản ${z(d.getHours())}:${z(d.getMinutes())} ${z(d.getDate())}/${z(d.getMonth() + 1)})`.slice(0, 80);
  await idbPut('project:' + nid, rec);
  const L = await projIndex(); L.push({ id: nid, name: rec.name, updated: Date.now(), frames: (rec.frames || []).length, thumb: s.thumb || '' }); await idbPut('projects', L);
  syncSoon(); return nid;
}
async function bkDialog(pid) {
  pid = pid || curProjId; if (!pid) return;
  if (saveT) { clearTimeout(saveT); await saveProject(); }
  const list = await bkList(pid), it = (await projIndex()).find(x => x.id === pid) || (await trashList()).find(x => x.id === pid) || {};
  const rows = list.map(s => `<div class="prow" data-t="${s.t}"><img src="${s.thumb || ''}" alt=""><div class="pinfo"><b>${bkFmt(s.t)}</b><span>${s.frames} frame</span></div>
    <div class="pbtns"><button class="chip small on" data-ba="get">↩ Lấy lại thành dự án mới</button></div></div>`).join('');
  modal({ title: '🕘 Bản trước: ' + (it.name || 'Dự án'), html: `<p class="lbl">App tự giữ ${BK.keep} bản gần nhất, ${Math.round(BK.every / 60000)} phút 1 bản khi có thay đổi. Lấy lại thì thành dự án mới, bài đang làm giữ nguyên.</p><div class="plist">${rows || '<p class="lbl">Chưa có bản nào. Cứ vẽ tiếp, app sẽ tự lưu.</p>'}</div>`,
    buttons: [{ label: 'Đóng', value: null }], onOpen: (ov, close) => {
      ov.querySelector('.dlg').classList.add('wide');
      ov.querySelectorAll('[data-ba="get"]').forEach(b => b.addEventListener('click', async () => {
        close(null); const pm = progress('Đang lấy lại bản cũ…');
        let nid = null; try { nid = await bkRestore(pid, +b.closest('.prow').dataset.t); } catch (e) { console.error(e); toast('Không lấy lại được: ' + e.message, 3000); }
        pm.close(); if (!nid) return;
        await openProject(nid); toast('↩ Đã mở bản cũ thành dự án mới');
      }));
    } });
}

/* --- nhắc Xuất ZIP --- */
function bkZipMap() { try { return JSON.parse(localStorage.getItem('fs-zip-at') || '{}'); } catch (e) { return {}; } }
function bkZipSet(m) { try { localStorage.setItem('fs-zip-at', JSON.stringify(m)); } catch (e) {} }
function bkZipDone() { if (!curProjId) return; const m = bkZipMap(); m[curProjId] = Date.now(); bkZipSet(m); const b = $('#bkZipBan'); if (b) b.hidden = true; }
// a project never exported counts from the first time it was seen here
function bkZipCheck() {
  if (!curProjId || BK.zipShown) return;
  const m = bkZipMap(); if (!m[curProjId]) { m[curProjId] = Date.now(); bkZipSet(m); return; }
  let snooze = 0; try { snooze = +localStorage.getItem('fs-zip-snooze') || 0; } catch (e) {}
  if (Date.now() - m[curProjId] < BK.zipDays * 864e5 || Date.now() < snooze) return;
  BK.zipShown = true;
  let b = $('#bkZipBan');
  if (!b) {
    b = document.createElement('div'); b.id = 'bkZipBan';
    b.innerHTML = '<span>💾 Đã 7 ngày chưa Xuất ZIP. Xuất 1 bản để giữ bài an toàn?</span><button class="chip small on" id="bkZipGo">Xuất ZIP</button><button class="chip small" id="bkZipLater">Để sau</button>';
    document.body.append(b);
    $('#bkZipGo').addEventListener('click', () => { b.hidden = true; exportZip(); });
    $('#bkZipLater').addEventListener('click', () => { b.hidden = true; try { localStorage.setItem('fs-zip-snooze', String(Date.now() + 864e5)); } catch (e) {} });
  }
  b.hidden = false;
}

setTimeout(() => { trashClean(); bkTick(); }, 4000);
setInterval(bkTick, BK.tick);
