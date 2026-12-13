/* ===== 👕 Bộ đồ + 😀 Bộ biểu cảm (named sets of pictures, part A2 of the Võ Lâm roadmap) =====
   A character keeps named sets on its root part: p.sets = [{id, name, k: 'outfit'|'face', v: {pieceKey: pictureIndex}, sw?}]
   pieceKey = charRid(piece) (the hồ sơ piece id, so a set still fits after 🧍 Kho / 📋 hồ sơ / 📮 give the pieces new ids);
   pictureIndex = f.pp[id].v (0 = the piece's own picture, k = alts[k-1]); sw = 😀 face pictures of a ✏️ drawn character (f.pp[root].sw).
   One tap on the row (tab Tạo dáng, only shown when the character has sets) shows every piece of the set together, from this
   frame on until those pieces change again (setRun: like a Moho switch layer holds until the next switch), or on the ☑
   multi-selected frames; one undo step.
   Saved through ppPartMeta (sets), so they travel with the character into 🧍 Kho, 📋 hồ sơ, ZIP and 📮. Changing the list = a new array. */
const SET_FACE_RX = /mắt|miệng|mày|mặt|râu|eye|mouth|brow|face/i;
const SET_KINDS = { face: '😀 Biểu cảm', outfit: '👕 Bộ đồ' };
function setRoot() { const sel = S.pp && ppSel && ppPart(ppSel); return sel ? ppPart(ppCharOf(sel) || sel.id) : null; }
const setEsc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// pieces of the character that can change picture (have alts), and whether they belong to the face by default
function setPieces(root) { return charParts(root).filter(q => (q.alts || []).length); }
const setIsFace = q => q.role === 'eyes' || q.role === 'mouth' || q.role === 'head' || SET_FACE_RX.test(q.name || '');
function setSync() {
  const row = document.getElementById('setRow'); if (!row) return;
  const p = S.tool === 'puppet' ? setRoot() : null;
  if (!p || !(p.sets || []).length) { row.style.display = 'none'; row.innerHTML = ''; return; }   // a row only when there is something to tap
  row.style.display = '';
  const chips = k => p.sets.filter(s => s.k === k).map(s => `<button class="chip small" data-set="${s.id}" title="Đổi cả bộ từ frame này tới chỗ mảnh đó đổi hình lần sau (☑ Chọn nhiều = chỉ các frame đã chọn)">${setEsc(s.name)}</button>`).join('');
  const f = chips('face'), o = chips('outfit');
  row.innerHTML = (f ? `<span class="lbl"><b>😀</b></span>${f}` : '') + (o ? `<span class="lbl"><b>👕</b></span>${o}` : '')
    + `<button class="chip small" id="setAdd" title="Lưu hình đang dùng ở frame này thành 1 bộ">＋ Lưu bộ</button><button class="chip small" id="setEdit" title="Đổi tên / xoá bộ">✎</button>`;
  row.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => setApply(p.id, b.dataset.set)));
  row.querySelector('#setAdd').addEventListener('click', () => setSaveDialog(p.id));
  row.querySelector('#setEdit').addEventListener('click', () => setManage(p.id));
}
// capture the pictures shown on frame f for the chosen pieces
function setCapture(rid, name, k, ids, f = curFrame()) {
  const root = ppPart(rid); if (!root) return null;
  const v = {}; for (const q of charParts(root)) if (ids.includes(q.id)) v[charRid(q)] = (f.pp && f.pp[q.id] && f.pp[q.id].v) || 0;
  const s = { id: newId(), name: String(name || '').slice(0, 30) || (SET_KINDS[k].slice(3) + ' ' + ((root.sets || []).filter(x => x.k === k).length + 1)), k, v };
  const sw = f.pp && f.pp[rid] && f.pp[rid].sw; if (k === 'face' && sw && root.dv) s.sw = { ...sw };
  root.sets = [...(root.sets || []), s]; scheduleSave(); setSync(); return s;
}
// frames from i0 on while the set's pieces still show what they show on frame i0 (the run a new set replaces)
function setRun(s, byKey, i0) {
  const sig = f => Object.keys(s.v).map(k => { const q = byKey.get(k); return q ? ((f.pp && f.pp[q.id] && f.pp[q.id].v) || 0) : ''; }).join() + '|' + (s.sw ? JSON.stringify((f.pp && f.pp[byKey.root] && f.pp[byKey.root].sw) || {}) : '');
  const a = sig(S.frames[i0]), out = [i0];
  for (let i = i0 + 1; i < S.frames.length && sig(S.frames[i]) === a; i++) out.push(i);
  return out;
}
// show set sid of character rid (scope 'one' = this frame only; default = setRun; ☑ multi-selected frames win), one undo step
async function setApply(rid, sid, scope) {
  const root = ppPart(rid), s = root && (root.sets || []).find(x => x.id === sid); if (!s) return false;
  if (playing) stopPlay();
  const byKey = new Map(charParts(root).map(q => [charRid(q), q])); byKey.root = rid;
  const fr = mselOn && msel.size ? plFrames('one', rid) : scope === 'one' ? [S.cur] : setRun(s, byKey, S.cur);
  let miss = 0;
  await ppSnapStep(() => {
    for (const i of fr) {
      const f = S.frames[i];
      for (const [key, vi] of Object.entries(s.v)) {
        const q = byKey.get(key); if (!q) { miss++; continue; }
        const ps = ppQ(f, q.id); if (vi > 0 && vi <= (q.alts || []).length) ps.v = vi; else delete ps.v;
        if (i === fr[0] || mselOn) ppMarkKey(f, q.id);
      }
      if (s.sw) { const ps = ppQ(f, rid); ps.sw = { ...(ps.sw || {}), ...s.sw }; if (ps.swm) for (const k of Object.keys(s.sw)) delete ps.swm[k]; if (i === fr[0] || mselOn) ppMarkKey(f, rid); }
      markEdited(f);
    }
  });
  ppSyncBar();
  toast(`${s.k === 'face' ? '😀' : '👕'} ${s.name}: ${fr.length === 1 ? 'frame ' + (fr[0] + 1) : `frame ${fr[0] + 1}–${fr[fr.length - 1] + 1}`}${miss ? ' (có mảnh không còn trong nhân vật)' : ''}. ↶ Hoàn tác nếu lỡ tay`, 2500);
  return true;
}
async function setSaveDialog(rid) {
  const root = ppPart(rid || (setRoot() || {}).id); if (!root) { toast('Chạm chọn nhân vật trước'); return; }
  const P = setPieces(root), f = curFrame(), hasSw = !!(root.dv && f.pp && f.pp[root.id] && f.pp[root.id].sw);
  if (!P.length && !hasSw) { toast('Nhân vật chưa có hình thay thế: chọn mảnh → tab 🧩 Mảnh & hình → ＋ Nhập hình / ⧉ Nhân bản', 4500); return; }
  let out = null;
  const row = q => { const vi = (f.pp && f.pp[q.id] && f.pp[q.id].v) || 0; return `<label class="set-row" style="gap:8px;justify-content:flex-start"><input type="checkbox" data-sp="${q.id}" data-face="${setIsFace(q) ? 1 : 0}"><span>${setEsc(charBaseName(q.name) || q.role || 'Mảnh')}</span><span class="lbl">${vi ? 'hình ' + (vi + 1) : 'hình gốc'} / ${(q.alts || []).length + 1}</span></label>`; };
  await modal({ title: '👕😀 Lưu thành bộ', html: `<p class="lbl" style="margin-top:0">Lưu hình đang hiện ở <b>frame ${S.cur + 1}</b> của các mảnh đã tích thành 1 bộ có tên. Sau đó chạm tên bộ (tab Tạo dáng) là đổi cả bộ cùng lúc, từ frame đang xem tới chỗ đổi bộ khác. Bộ đi theo nhân vật vào 🧍 Kho.</p>
<div class="mrow" style="gap:6px"><button class="chip small on" data-sk="face">😀 Biểu cảm (mắt, miệng, mày)</button><button class="chip small" data-sk="outfit">👕 Bộ đồ (áo, tóc, mũ, kiếm…)</button></div>
<input id="setName" placeholder="vd. Cười gian, Hoảng sợ, Áo rách" maxlength="30" style="width:100%;margin:8px 0;box-sizing:border-box">
<div id="setParts" style="display:flex;flex-direction:column;gap:2px">${P.map(row).join('')}${hasSw ? '<label class="set-row lbl">😀 Mặt vẽ (✏️ Xưởng vẽ) được lưu cùng bộ biểu cảm</label>' : ''}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '💾 Lưu bộ', primary: true, action: () => {
      const ov = document.querySelector('.ov:last-child'), k = ov.querySelector('[data-sk].on').dataset.sk;
      const ids = [...ov.querySelectorAll('[data-sp]')].filter(x => x.checked).map(x => x.dataset.sp);
      if (!ids.length && !(k === 'face' && hasSw)) { toast('Tích ít nhất 1 mảnh'); return false; }
      out = { k, ids, name: ov.querySelector('#setName').value.trim() };
    } }],
    onOpen: ov => {
      const pick = k => { ov.querySelectorAll('[data-sk]').forEach(b => b.classList.toggle('on', b.dataset.sk === k)); ov.querySelectorAll('[data-sp]').forEach(x => { x.checked = (x.dataset.face === '1') === (k === 'face'); }); };
      ov.querySelectorAll('[data-sk]').forEach(b => b.addEventListener('click', () => pick(b.dataset.sk)));
      pick(P.some(setIsFace) || hasSw ? 'face' : 'outfit');
    } });
  if (!out) return;
  const s = setCapture(root.id, out.name, out.k, out.ids);
  if (s) toast(`Đã lưu ${SET_KINDS[s.k]} "${s.name}". Chạm tên bộ ở tab Tạo dáng để đổi cả bộ`, 3500);
}
async function setManage(rid) {
  const p = ppPart(rid); if (!p || !(p.sets || []).length) return;
  let L = p.sets.map(s => ({ ...s }));
  await modal({ title: '👕😀 Bộ của nhân vật', html: `<div id="setList"></div>`,
    onOpen: ov => {
      const draw = () => { const el = ov.querySelector('#setList'); el.innerHTML = L.map((s, i) => `<div class="set-row"><span>${s.k === 'face' ? '😀' : '👕'}</span><input data-sn="${i}" value="${setEsc(s.name)}" maxlength="30" style="flex:1"><span class="lbl">${Object.keys(s.v).length} mảnh</span><button class="chip small" data-sd="${i}" style="min-width:44px">🗑</button></div>`).join('') || '<p class="lbl">Không còn bộ nào</p>';
        el.querySelectorAll('[data-sd]').forEach(b => b.addEventListener('click', () => { L.splice(+b.dataset.sd, 1); draw(); }));
        el.querySelectorAll('[data-sn]').forEach(x => x.addEventListener('input', () => { L[+x.dataset.sn].name = x.value.trim().slice(0, 30) || L[+x.dataset.sn].name; })); };
      draw();
    },
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Xong', primary: true, value: 1, action: () => { p.sets = L.length ? L : null; scheduleSave(); setSync(); } }] });
}
$('#setSaveBtn').addEventListener('click', () => setSaveDialog());
