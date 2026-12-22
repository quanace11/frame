/* ========= Projects ========= */
let curProjId = null;
async function idbDel(k) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }
async function projIndex() { try { return (await idbGet('projects')) || []; } catch (e) { return []; } }
function setCurProj(id) { curProjId = id; try { localStorage.setItem('fs-cur-proj', id); } catch (e) { softFail('projects:5', e); } updateProjLabel(); }
function updateProjLabel() { const el = document.getElementById('projBtn'); if (el) el.textContent = '📁 ' + (S.projName || 'Dự án'); }
async function createProject(w, h, name) {
  if (!await saveBeforeLeaving()) return false;
  const list = await projIndex();
  S.projName = name || `Dự án ${list.length + 1}`; S.poses = [];
  setCurProj(newId()); newProject(w, h); return saveBeforeLeaving(true);
}
async function openProject(id) {
  if (id === curProjId) return true;
  if (!await saveBeforeLeaving()) return false;
  const pm = progress('Đang mở dự án…');
  try { const p = await idbGet('project:' + id); if (!p) throw new Error('Không tìm thấy dự án'); await resolveProjectRefs(p, id); setCurProj(id); await loadProjectData(p); S.projName = p.name || S.projName; updateProjLabel(); }
  catch (e) { toast('Không mở được: ' + e.message, 3000); return false; } finally { pm.close(); }
  return curProjId === id;
}
async function projectsDialog() {
  if (!await saveBeforeLeaving()) return false;
  const list = (await projIndex()).sort((a, b) => b.updated - a.updated), nTrash = (await trashList()).length;
  const fmt = t => { const d = new Date(t); return d.toLocaleDateString('vi-VN') + ' ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); };
  const rows = list.map(p => `<div class="prow ${p.id === curProjId ? 'on' : ''}" data-id="${p.id}">
    <img src="${p.thumb || ''}" alt=""><div class="pinfo"><b>${(p.name || 'Dự án').replace(/</g, '&lt;')}</b><span>${p.frames || 1} frame · ${fmt(p.updated || Date.now())}</span></div>
    <div class="pbtns"><button class="chip small" data-pa="open">Mở</button><button class="chip small" data-pa="ren">Đổi tên</button><button class="chip small" data-pa="dup">Nhân bản</button><button class="chip small" data-pa="hist" title="Các bản app tự giữ mỗi 10 phút, lấy lại thành dự án mới">🕘 Bản trước</button><button class="chip small" data-pa="del" style="color:var(--danger)">Xoá</button></div></div>`).join('');
  modal({ title: '📁 Dự án của bạn', html: `<div class="menu-grid" style="margin-top:0"><button class="btn primary" data-pn="916">＋ Dự án mới 9:16 (Shorts)</button><button class="btn" data-pn="169">＋ Dự án mới 16:9</button><button class="btn" data-pn="size" title="Dự án mới 4:5, 1:1, 21:9 hoặc tự gõ rộng × cao">📐 Cỡ khác…</button><button class="btn" data-pn="tpl">🧩 Từ mẫu…</button><button class="btn" data-pn="script">🤖 Từ kịch bản…</button><button class="btn" data-pn="sync">☁ ${syncCfg() ? 'Đồng bộ ngay' : 'Làm tiếp trên máy khác'}</button><button class="btn" data-pn="trash" id="trashBtn">🗑 Thùng rác${nTrash ? ` (${nTrash})` : ''}</button></div>${brNewRowHtml()}${zipDue() ? `<button class="chip small" data-pn="zip" id="zipRemind" style="margin:4px 0">💾 Đã hơn ${ZIP_REMIND_DAYS} ngày chưa Xuất ZIP · bấm để xuất</button>` : ''}<div class="plist">${rows || '<p class="lbl">Chưa có dự án</p>'}</div>`,
    buttons: [{ label: 'Đóng', value: null }], onOpen: (ov, close) => {
      ov.querySelector('.dlg').classList.add('wide');
      ov.querySelectorAll('[data-pn]').forEach(b => b.addEventListener('click', async () => { const brOn = brNewOn(ov); close(); if (b.dataset.pn === 'size') { pszDialog(); return; } if (b.dataset.pn === 'tpl') { tplDialog(); return; } if (b.dataset.pn === 'script') { ksDialog('new'); return; } if (b.dataset.pn === 'trash') { trashDialog(); return; } if (b.dataset.pn === 'zip') { exportZip(); return; } if (b.dataset.pn === 'sync') { if (!syncCfg()) syncDialog(); else { await syncNow({ manual: true }); projectsDialog(); } return; } if (!await createProject(b.dataset.pn === '916' ? 1080 : 1920, b.dataset.pn === '916' ? 1920 : 1080)) return; if (brOn) await brAddToNew(); toast('Đã tạo dự án mới — dự án cũ vẫn được giữ'); }));
      ov.querySelectorAll('.prow').forEach(row => row.querySelectorAll('[data-pa]').forEach(b => b.addEventListener('click', async () => {
        const id = row.dataset.id, act = b.dataset.pa, item = list.find(x => x.id === id);
        if (act === 'open') { close(); await openProject(id); }
        else if (act === 'ren') { let v = null; await modal({ title: 'Đổi tên dự án', html: `<input id="pnIn" value="${(item.name || '').replace(/"/g, '&quot;')}" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text)">`, buttons: [{ label: 'Huỷ', value: null }, { label: 'Lưu', primary: true, action: () => { v = document.getElementById('pnIn').value.trim(); } }] });
          if (v) { if (id === curProjId) { S.projName = v.slice(0, 60); updateProjLabel(); await saveProject(); } else { const p = await idbGet('project:' + id); if (p) { p.name = v.slice(0, 60); await idbPut('project:' + id, p); } const L = await projIndex(); const it = L.find(x => x.id === id); if (it) { it.name = v.slice(0, 60); it.updated = Date.now(); await idbPut('projects', L); syncSoon(); } } close(); projectsDialog(); } }
        else if (act === 'dup') { if (id === curProjId && !await saveBeforeLeaving()) return; const p = await idbGet('project:' + id); if (!p) return; const nid = newId(); p.name = (p.name || 'Dự án') + ' (bản sao)'; await copyProjectBlobs(id, nid, p); await idbPut('project:' + nid, p); const L = await projIndex(); L.push({ ...item, id: nid, name: p.name, updated: Date.now() }); await idbPut('projects', L); close(); projectsDialog(); }
        else if (act === 'hist') { close(); histDialog(id); }
        else if (act === 'del') { close(); if (await projTrash(id) && id !== curProjId) projectsDialog(); }
      })));
    } });
}
