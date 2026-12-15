/* ===== 🗑 Thùng rác + 🕘 Bản trước + nhắc Xuất ZIP (tính năng 17) =====
   Xoá nhầm dự án hoặc làm hỏng bài vẫn lấy lại được trên chính máy này, không cần ☁ GitHub.
   - 🗑 Thùng rác: Xoá trong 📁 Dự án chỉ dời dòng của dự án từ danh sách 'projects' sang 'trash' (thêm `del` = lúc xoá);
     bản ghi 'project:<id>' và blob vẫn giữ. Giữ TRASH_DAYS ngày, dọn khi mở app (trashClean). Lấy lại = dự án với id MỚI
     (☁ đồng bộ đã ghi id cũ là đã xoá, syncNoteDeleted), Xoá hẳn = xoá bản ghi + blob + các bản trước.
     Danh sách 'trash' nằm riêng, nên mọi chỗ đọc projIndex (☁, mở app) không thấy dự án trong thùng rác.
   - 🕘 Bản trước: mỗi HIST_EVERY (10 phút) có lưu, saveProject gọi histMaybeSnap TRƯỚC khi ghi đè: bản ghi đang có của dự án
     được chép sang 'hist:<pid>:<sid>', danh sách ở 'hist:<pid>' = {list: [{id, t, at, frames, thumb, name, keys}]} (mới trước,
     tối đa HIST_MAX). Chỉ chép JSON: PNG/âm thanh dùng chung blob của dự án theo khoá. Khoá blob không bao giờ bị ghi bytes khác
     (persistence.js: dữ liệu đổi = khoá mới name~n), và phần dọn blob (idbBlobPut, syncWriteLocal) giữ mọi khoá trong `keys`
     của các bản trước (histKeptKeys). Lấy lại = dự án MỚI "(bản …)", không ghi đè.
   - 💾 Nhắc Xuất ZIP: 'fs-zip-at' = lần Lưu file ZIP gần nhất (lần đầu = lúc bắt đầu đếm); quá ZIP_REMIND_DAYS ngày thì
     1 dòng #zipNag trên cùng (mỗi ngày tối đa 1 lần), bấm = exportZip. */
const HIST_EVERY = 10 * 60e3, HIST_MAX = 10, TRASH_DAYS = 30, ZIP_REMIND_DAYS = 7, DAY_MS = 864e5;
const histKey = pid => 'hist:' + pid;
const histRecKey = (pid, sid) => 'hist:' + pid + ':' + sid;
const histRange = pid => IDBKeyRange.bound('hist:' + pid, 'hist:' + pid + ':￿');
function histKeptKeys(ix) { const s = new Set(); for (const e of (ix && ix.list) || []) for (const k of e.keys || []) s.add(k); return s; }
// every blob key a project record points at ({ref: key})
function histRefs(o, out = new Set()) {
  if (!o || typeof o !== 'object' || o instanceof ArrayBuffer || ArrayBuffer.isView(o) || (typeof Blob !== 'undefined' && o instanceof Blob)) return out;
  if (typeof o.ref === 'string' && Object.keys(o).length === 1) { out.add(o.ref); return out; }
  for (const k in o) histRefs(o[k], out);
  return out;
}
async function histIndex(pid) { try { const ix = await idbGet(histKey(pid)); return ix && Array.isArray(ix.list) ? ix : { list: [] }; } catch (e) { return { list: [] }; } }
const histLast = new Map();   // pid → when the newest point was made (cache of the index)
async function histMaybeSnap(pid, force) {
  try {
    let t = histLast.get(pid);
    if (t == null) { const ix = await histIndex(pid); t = ix.list.length ? ix.list[0].at || ix.list[0].t : 0; histLast.set(pid, t); }
    if (!force && Date.now() - t < HIST_EVERY) return false;
    const rec = await idbGet('project:' + pid);
    if (!rec) { if (!t) histLast.set(pid, Date.now()); return false; }   // brand-new project: the first point comes 10 min later
    const row = (await projIndex()).find(x => x.id === pid) || {};
    const sid = newId(), e = { id: sid, t: row.updated || Date.now(), at: Date.now(), frames: (rec.frames || []).length, thumb: row.thumb || '', name: rec.name || row.name || 'Dự án', keys: [...histRefs(rec)] };
    await idbPut(histRecKey(pid, sid), rec);
    const ix = await histIndex(pid); ix.list = [e, ...ix.list]; const drop = ix.list.splice(HIST_MAX);
    await idbPut(histKey(pid), ix);
    for (const d of drop) await idbDel(histRecKey(pid, d.id));   // its blobs go at the next save's clean-up
    histLast.set(pid, e.at); return true;
  } catch (err) { console.error(err); return false; }
}
// copy a record whose refs point into project `from` into a NEW project (only the blobs it uses), add it to the list
async function histMakeProject(from, rec, row) {
  const nid = newId(), pre0 = blobPrefix(from), pre1 = blobPrefix(nid), keys = [...histRefs(rec)];
  for (const k of keys) { if (!k.startsWith(pre0)) continue; const v = await idbGet(k); if (v != null) await idbPut(pre1 + k.slice(pre0.length), v); }
  const fix = o => { if (!o || typeof o !== 'object' || o instanceof ArrayBuffer || ArrayBuffer.isView(o) || o instanceof Blob) return; if (typeof o.ref === 'string' && o.ref.startsWith(pre0)) o.ref = pre1 + o.ref.slice(pre0.length); else for (const k in o) fix(o[k]); };
  fix(rec); rec.name = row.name; await idbPut('project:' + nid, rec);
  const L = await projIndex(); L.push({ id: nid, name: row.name, updated: Date.now(), frames: (rec.frames || []).length, thumb: row.thumb || '' }); await idbPut('projects', L);
  syncSoon(); return nid;
}
const histFmt = t => { const d = new Date(t); return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + d.toLocaleDateString('vi-VN'); };
const histEsc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function histRestore(pid, sid) {
  const ix = await histIndex(pid), e = ix.list.find(x => x.id === sid); if (!e) return null;
  const rec = await idbGet(histRecKey(pid, sid)); if (!rec) { toast('Không tìm thấy bản này'); return null; }
  return histMakeProject(pid, rec, { name: `${(e.name || 'Dự án').slice(0, 40)} (bản ${histFmt(e.t)})`, thumb: e.thumb });
}
async function histDialog(pid) {
  if (pid === curProjId && saveT) { clearTimeout(saveT); await saveProject(); }
  const ix = await histIndex(pid), row = (await projIndex()).find(x => x.id === pid) || {};
  const rows = ix.list.map(e => `<div class="prow" data-sid="${e.id}"><img src="${histEsc(e.thumb)}" alt=""><div class="pinfo"><b>🕘 ${histFmt(e.t)}</b><span>${e.frames} frame</span></div><div class="pbtns"><button class="chip small on" data-ha="get">Lấy lại thành dự án mới</button></div></div>`).join('');
  return modal({ title: `🕘 Bản trước của "${histEsc(row.name || 'Dự án')}"`, html: `<p class="lbl">App tự giữ 1 bản mỗi ${HIST_EVERY / 60e3} phút có sửa (${HIST_MAX} bản gần nhất), trên máy này. Lấy lại thành <b>dự án mới</b>, dự án đang có không bị ghi đè.</p>` + (rows ? `<div class="plist">${rows}</div>` : `<p class="lbl">Chưa có bản nào. Bản đầu tiên có sau khoảng ${HIST_EVERY / 60e3} phút làm việc.</p>`),
    buttons: [{ label: 'Đóng', value: null }], onOpen: (ov, close) => {
      ov.querySelector('.dlg').classList.add('wide');
      ov.querySelectorAll('[data-ha="get"]').forEach(b => b.addEventListener('click', async () => {
        const sid = b.closest('.prow').dataset.sid, pm = progress('Đang lấy lại…'); let nid = null;
        try { nid = await histRestore(pid, sid); } finally { pm.close(); }
        if (!nid) return; close(); await openProject(nid); toast('🕘 Đã lấy lại thành dự án mới: ' + S.projName, 3500);
      }));
    } });
}

/* --- 🗑 Thùng rác --- */
async function trashList() { try { const T = await idbGet('trash'); return Array.isArray(T) ? T : []; } catch (e) { return []; } }
async function trashMove(id) {
  const L = await projIndex(), it = L.find(x => x.id === id); if (!it) return false;
  if (id === curProjId) { await saveNow(); clearTimeout(saveT); saveT = null; }
  const T = await trashList(); T.unshift({ ...it, del: Date.now() }); await idbPut('trash', T);
  await idbPut('projects', L.filter(x => x.id !== id));
  try { await syncNoteDeleted(id); } catch (e) { console.error(e); }
  return true;
}
async function trashPurge(id) {
  try { await idbDel('project:' + id); await deleteProjectBlobs(id); await tlClear(id); } catch (e) { console.error(e); }
  histLast.delete(id); await idbPut('trash', (await trashList()).filter(x => x.id !== id));
}
async function trashRestore(id) {
  const e = (await trashList()).find(x => x.id === id); if (!e) return null;
  const rec = await idbGet('project:' + id); if (!rec) { await trashPurge(id); toast('Dự án này không còn dữ liệu'); return null; }
  const nid = await histMakeProject(id, rec, { name: e.name || 'Dự án', thumb: e.thumb });
  // keep its 🕘 points: copy them over too (their own blobs come along)
  const ix = await histIndex(id), out = [];
  for (const h of ix.list) {
    const r = await idbGet(histRecKey(id, h.id)); if (!r) continue;
    const pre0 = blobPrefix(id), pre1 = blobPrefix(nid);
    for (const k of h.keys || []) if (k.startsWith(pre0)) { const v = await idbGet(k); if (v != null) await idbPut(pre1 + k.slice(pre0.length), v); }
    const fix = o => { if (!o || typeof o !== 'object' || o instanceof ArrayBuffer || ArrayBuffer.isView(o) || o instanceof Blob) return; if (typeof o.ref === 'string' && o.ref.startsWith(pre0)) o.ref = pre1 + o.ref.slice(pre0.length); else for (const k in o) fix(o[k]); };
    fix(r); await idbPut(histRecKey(nid, h.id), r); out.push({ ...h, keys: (h.keys || []).map(k => k.startsWith(pre0) ? pre1 + k.slice(pre0.length) : k) });
  }
  if (out.length) await idbPut(histKey(nid), { list: out });
  await trashPurge(id); return nid;
}
async function trashClean() {
  const T = await trashList(), old = T.filter(x => Date.now() - (x.del || 0) > TRASH_DAYS * DAY_MS);
  for (const x of old) await trashPurge(x.id);
  return old.length;
}
async function trashDialog() {
  const T = await trashList(), fmt = t => new Date(t).toLocaleDateString('vi-VN');
  const left = x => Math.max(0, Math.ceil((TRASH_DAYS * DAY_MS - (Date.now() - (x.del || 0))) / DAY_MS));
  const rows = T.map(x => `<div class="prow" data-id="${x.id}"><img src="${histEsc(x.thumb)}" alt=""><div class="pinfo"><b>${histEsc(x.name || 'Dự án')}</b><span>${x.frames || 1} frame · xoá ngày ${fmt(x.del)} · còn ${left(x)} ngày</span></div>
    <div class="pbtns"><button class="chip small on" data-ta="get">Lấy lại</button><button class="chip small" data-ta="del" style="color:var(--danger)">Xoá hẳn</button></div></div>`).join('');
  return modal({ title: '🗑 Thùng rác', html: `<p class="lbl">Dự án đã xoá được giữ ${TRASH_DAYS} ngày trên máy này, sau đó tự xoá hẳn.</p>` + (rows ? `<div class="plist">${rows}</div>` : '<p class="lbl">Thùng rác trống.</p>'),
    buttons: [{ label: '← Dự án', value: 'back' }, { label: 'Đóng', value: null }], onOpen: (ov, close) => {
      ov.querySelector('.dlg').classList.add('wide');
      ov.querySelectorAll('[data-ta]').forEach(b => b.addEventListener('click', async () => {
        const id = b.closest('.prow').dataset.id;
        if (b.dataset.ta === 'get') {
          const pm = progress('Đang lấy lại…'); let nid = null;
          try { nid = await trashRestore(id); } finally { pm.close(); }
          if (nid) { close(null); await openProject(nid); toast('Đã lấy lại "' + S.projName + '"', 3000); }
        } else {
          const ok = await modal({ title: 'Xoá hẳn dự án này?', html: '<p>Không lấy lại được nữa.</p>', buttons: [{ label: 'Huỷ', value: false }, { label: 'Xoá hẳn', value: true, cls: 'danger' }] });
          if (!ok) return; await trashPurge(id); close(null); trashDialog();
        }
      }));
    } }).then(v => { if (v === 'back') projectsDialog(); });
}
// 📁 Dự án → Xoá: into the trash, no "are you sure?" (it can be taken back)
async function projTrash(id) {
  const name = ((await projIndex()).find(x => x.id === id) || {}).name || 'Dự án';
  if (!await trashMove(id)) return false;
  if (id === curProjId) { const L = (await projIndex()).sort((a, b) => b.updated - a.updated); curProjId = null; if (L.length) await openProject(L[0].id); else await createProject(1080, 1920); }
  toast(`🗑 Đã chuyển "${name}" vào Thùng rác (giữ ${TRASH_DAYS} ngày)`, 3500);
  return true;
}

/* --- 💾 nhắc Xuất ZIP --- */
function zipLastAt() { let t = 0; try { t = +localStorage.getItem('fs-zip-at') || 0; if (!t) { t = Date.now(); localStorage.setItem('fs-zip-at', String(t)); } } catch (e) { t = Date.now(); } return t; }
function zipNoteDone() { try { localStorage.setItem('fs-zip-at', String(Date.now())); } catch (e) { softFail('history:142', e); } const n = document.getElementById('zipNag'); if (n) n.hidden = true; }
function zipDue() { return Date.now() - zipLastAt() > ZIP_REMIND_DAYS * DAY_MS; }
function zipNagCheck() {
  if (!zipDue()) return false;
  let day = ''; try { day = localStorage.getItem('fs-zip-nag') || ''; } catch (e) { softFail('history:146', e); }
  const today = new Date().toDateString(); if (day === today) return false;
  try { localStorage.setItem('fs-zip-nag', today); } catch (e) { softFail('history:148', e); }
  let n = document.getElementById('zipNag');
  if (!n) {
    n = document.createElement('div'); n.id = 'zipNag';
    n.innerHTML = `<span>💾 Đã hơn ${ZIP_REMIND_DAYS} ngày chưa Xuất ZIP để giữ bài</span><button class="chip small on" id="zipNagGo">Xuất ZIP</button><button class="chip small" id="zipNagX" aria-label="Để sau">✕</button>`;
    document.body.append(n);
    n.querySelector('#zipNagGo').addEventListener('click', () => { n.hidden = true; exportZip(); });
    n.querySelector('#zipNagX').addEventListener('click', () => { n.hidden = true; });
  }
  n.hidden = false; return true;
}
setTimeout(() => { trashClean().catch(e => console.error(e)); zipNagCheck(); }, 4000);
