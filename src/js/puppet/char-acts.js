/* ===== 🎭 Hành động của nhân vật (like Moho's Actions / an Animate symbol kept inside the character) =====
   A character keeps its own named pieces of motion: p.acts on its root part = symbols (symCapture: keyframes of the layer
   between 2 frames, every part's pose incl. 🦴 bone angles and 😀 face pictures, root move relative to the start, eases).
   Saved through ppPartMeta, so they travel with the character into 🧍 Kho nhân vật, ZIP and 📮. One tap on the row
   (tab Tạo dáng) plays one from the frame being viewed (symApply: frames added at the end when the film is too short).
   Changing the list = a new array (undo tự động). */
function actRoot() { const sel = S.pp && ppSel && ppPart(ppSel); return sel ? ppPart(ppCharOf(sel) || sel.id) : null; }
function actSync() {
  const row = document.getElementById('actRow'); if (!row) return;
  const p = S.tool === 'puppet' ? actRoot() : null;
  if (!p || !(p.acts || []).length) { row.style.display = 'none'; row.innerHTML = ''; return; }   // a row only when there is something to tap (the panel stays short in portrait); ＋ = 🎭 Hành động button
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  row.style.display = '';
  row.innerHTML = `<span class="lbl" title="Hành động lưu trong nhân vật này (theo nhân vật vào 🧍 Kho nhân vật). Chạm = phát từ frame đang xem"><b>🎭 Hành động:</b></span>`
    + (p.acts || []).map(a => `<button class="chip small" data-act="${a.id}" title="${a.n} frame — chạm để đặt từ frame ${S.cur + 1}">${esc(a.name)}</button>`).join('')
    + `<button class="chip small" id="actSave" title="Lưu các frame đang có chuyển động của nhân vật này thành 1 hành động">＋ Lưu</button>`
    + ((p.acts || []).length ? `<button class="chip small" id="actDel" title="Đổi tên / xoá hành động">✎</button>` : '');
  row.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => actPlay(p.id, b.dataset.act)));
  const sv = row.querySelector('#actSave'); if (sv) sv.addEventListener('click', () => actSaveDialog(p.id));
  const dl = row.querySelector('#actDel'); if (dl) dl.addEventListener('click', () => actManage(p.id));
}
// save frames a..b of character rid as an action
function actSave(rid, a, b, name) {
  const p = ppPart(rid); if (!p || b <= a) return null;
  const act = symCapture(rid, a, b, String(name || '').slice(0, 30) || 'Hành động ' + ((p.acts || []).length + 1));
  p.acts = [...(p.acts || []), act]; scheduleSave(); actSync(); return act;
}
async function actPlay(rid, id) {
  const p = ppPart(rid), a = p && (p.acts || []).find(x => x.id === id); if (!a) return;
  await symApply(a, rid, S.cur); actSync();
  if (playing) stopPlay(); playRangeOnce = [S.cur, Math.min(S.frames.length - 1, S.cur + a.n - 1)]; startPlay();
  toast(`🎭 ${a.name}: ${a.n} frame từ frame ${S.cur + 1}`, 2500);
}
async function actSaveDialog(rid) {
  const keys = []; S.frames.forEach((f, i) => { if (ppLayerKey(f, rid)) keys.push(i); });
  let a = S.cur; for (let k = S.cur; k >= 0; k--) if (ppLayerKey(S.frames[k], rid)) { a = k; break; }
  const b0 = keys.filter(i => i > a).pop(), b = b0 == null ? Math.min(S.frames.length - 1, a + 1) : b0;
  if (S.frames.length < 2) { toast('Cần ít nhất 2 frame có chuyển động'); return; }
  let out = null;
  await modal({ title: '🎭 Lưu hành động', html: `<p class="lbl">Hành động được lưu trong <b>${lyrName(ppPart(rid)).replace(/</g, '&lt;')}</b>: dùng lại ở frame khác, và đi theo nhân vật khi lưu vào 🧍 Kho nhân vật.</p>
<input id="actName" placeholder="vd. Cười lớn, Khóc, Vẫy tay" style="width:100%;margin:6px 0" maxlength="30">
<div class="set-row"><span>Từ frame</span><input id="actA" type="number" min="1" max="${S.frames.length}" value="${a + 1}" style="width:80px"></div>
<div class="set-row"><span>Tới frame</span><input id="actB" type="number" min="1" max="${S.frames.length}" value="${b + 1}" style="width:80px"></div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: 'Lưu', primary: true, action: () => {
      const A = clamp((+document.getElementById('actA').value || 1) - 1, 0, S.frames.length - 1), B = clamp((+document.getElementById('actB').value || 1) - 1, 0, S.frames.length - 1);
      if (B <= A) { toast('"Tới frame" phải sau "Từ frame"'); return false; }
      out = { A, B, name: document.getElementById('actName').value.trim() };
    } }] });
  if (!out) return;
  const act = actSave(rid, out.A, out.B, out.name);
  if (act) toast(`🎭 Đã lưu "${act.name}" (${act.n} frame). Chạm tên trên hàng 🎭 để đặt ở frame khác`, 3500);
}
async function actManage(rid) {
  const p = ppPart(rid); if (!p || !(p.acts || []).length) return;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let L = p.acts.slice();
  await modal({ title: '🎭 Hành động của nhân vật', html: `<div id="actList"></div>`,
    onOpen: ov => {
      const draw = () => { const el = ov.querySelector('#actList'); el.innerHTML = L.map((a, i) => `<div class="set-row"><input data-an="${i}" value="${esc(a.name)}" maxlength="30" style="flex:1"><span class="lbl">${a.n} frame</span><button class="chip small" data-ad="${i}">🗑</button></div>`).join('') || '<p class="lbl">Không còn hành động nào</p>';
        el.querySelectorAll('[data-ad]').forEach(b => b.addEventListener('click', () => { L.splice(+b.dataset.ad, 1); draw(); }));
        el.querySelectorAll('[data-an]').forEach(inp => inp.addEventListener('input', () => { const i = +inp.dataset.an; L[i] = { ...L[i], name: inp.value.slice(0, 30) || L[i].name }; })); };
      draw();
    },
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Xong', primary: true, value: 1, action: () => { p.acts = L.length ? L : null; scheduleSave(); actSync(); } }] });
}
{ const b = document.getElementById('actOpen'); if (b) b.addEventListener('click', () => { const p = actRoot(); if (!p) { toast('Chạm chọn 1 nhân vật / layer trước'); return; } actSaveDialog(p.id); }); }
