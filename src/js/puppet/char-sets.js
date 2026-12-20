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
  const chips = k => p.sets.filter(s => s.k === k).map(s => `<button class="chip small setChip" data-set="${s.id}" title="Đổi cả bộ từ frame này tới chỗ mảnh đó đổi hình lần sau (☑ Chọn nhiều = chỉ các frame đã chọn)"><canvas class="setTh" width="28" height="28"></canvas>${s.def ? '⭐' : ''}${setEsc(s.name)}</button>`).join('');
  const f = chips('face'), o = chips('outfit');
  row.innerHTML = (f ? `<span class="lbl"><b>😀</b></span>${f}<button class="chip small" data-setdef="1" title="Về biểu cảm mặc định từ frame này">↺ Mặc định</button>` : '') + (o ? `<span class="lbl"><b>👕</b></span>${o}` : '')
    + `<button class="chip small" id="setAdd" title="Lưu hình đang dùng ở frame này thành 1 bộ">＋ Lưu bộ</button><button class="chip small" id="setImp2" title="Nhập ảnh biểu cảm (mỗi ảnh = 1 bộ)">📥 Nhập</button><button class="chip small" id="setEdit" title="Đổi tên / xoá bộ">✎</button>`;
  row.querySelectorAll('[data-set]').forEach(b => { b.addEventListener('click', () => setApply(p.id, b.dataset.set)); const s = p.sets.find(x => x.id === b.dataset.set); setThumb(b.querySelector('canvas'), p, s); });
  const dfb = row.querySelector('[data-setdef]'); if (dfb) dfb.addEventListener('click', () => setResetFace(p.id));
  row.querySelector('#setImp2').addEventListener('click', () => setImportDialog(p.id));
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
  let miss = 0; const lost = new Set();
  await ppSnapStep(() => {
    for (const i of fr) {
      const f = S.frames[i];
      if (i === fr[0] && s.k === 'face') ppQ(f, rid).fs = s.id;   // 😀 the mark: which set starts here (A4: deleting a set in use finds these)
      for (const [key, vi] of Object.entries(s.v)) {
        const q = byKey.get(key); if (!q) { miss++; continue; }
        const ok = vi > 0 && vi <= (q.alts || []).length && q.alts[vi - 1] && q.alts[vi - 1].c; if (vi > 0 && !ok) lost.add(charBaseName(q.name) || PP_ROLES[q.role] || 'Mảnh');
        const ps = ppQ(f, q.id); if (ok) ps.v = vi; else delete ps.v;
        if (i === fr[0] || mselOn) ppMarkKey(f, q.id);
      }
      if (s.sw) { const ps = ppQ(f, rid); ps.sw = { ...(ps.sw || {}), ...s.sw }; if (ps.swm) for (const k of Object.keys(s.sw)) delete ps.swm[k]; if (i === fr[0] || mselOn) ppMarkKey(f, rid); }
      markEdited(f);
    }
  });
  ppSyncBar();
  toast(`${s.k === 'face' ? '😀' : '👕'} ${s.name}: ${fr.length === 1 ? 'frame ' + (fr[0] + 1) : `frame ${fr[0] + 1}–${fr[fr.length - 1] + 1}`}${miss ? ' (có mảnh không còn trong nhân vật)' : ''}${lost.size ? `. ⚠ Thiếu hình ở ${[...lost].join(', ')}: giữ hình gốc` : ''}. ↶ Hoàn tác nếu lỡ tay`, lost.size ? 5000 : 2500);
  setApply.lost = [...lost];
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
      const draw = () => { const el = ov.querySelector('#setList'); el.innerHTML = L.map((s, i) => `<div class="set-row"><span>${s.k === 'face' ? '😀' : '👕'}</span><input data-sn="${i}" value="${setEsc(s.name)}" maxlength="30" style="flex:1"><span class="lbl">${Object.keys(s.v).length} mảnh</span>${s.k === 'face' ? `<button class="chip small${s.def ? ' on' : ''}" data-sdef="${i}" title="Biểu cảm mặc định" style="min-width:44px">⭐</button>` : ''}<button class="chip small" data-sd="${i}" style="min-width:44px">🗑</button></div>`).join('') || '<p class="lbl">Không còn bộ nào</p>';
        el.querySelectorAll('[data-sdef]').forEach(b => b.addEventListener('click', () => { const k = +b.dataset.sdef, on = !L[k].def; L = L.map((x, j) => { const o = { ...x }; delete o.def; if (j === k && on) o.def = 1; return o; }); draw(); }));
        el.querySelectorAll('[data-sd]').forEach(b => b.addEventListener('click', async () => {
          const s = L[+b.dataset.sd], uses = setUses(p.id, s.id);
          if (uses.length) {   // in use: name the marks, pick a replacement (or another set / default) or cancel
            const r = await setAskReplace(p, s, uses); if (r === null) return;
            await setDeleteUse(p.id, s.id, r); L = L.filter(x => x.id !== s.id); draw(); return;
          }
          L.splice(+b.dataset.sd, 1); draw(); }));
        el.querySelectorAll('[data-sn]').forEach(x => x.addEventListener('input', () => { L[+x.dataset.sn].name = x.value.trim().slice(0, 30) || L[+x.dataset.sn].name; })); };
      draw();
    },
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Xong', primary: true, value: 1, action: () => { p.sets = L.length ? L : null; scheduleSave(); setSync(); } }] });
}
$('#setSaveBtn').addEventListener('click', () => setSaveDialog());

/* ===== 😀 A4 · Bộ biểu cảm cố định riêng từng vai (Frame VL A4) =====
   📥 Nhập: mỗi ảnh = 1 hình mới (alt, có name) của mảnh mặt đã chọn (mặc định Đầu) + 1 bộ 😀 cùng tên (id riêng, 2 bộ trùng tên
   không lẫn). Ảnh đúng cỡ hình gốc của mảnh = đặt đúng toạ độ (dx = dy = 0, sai neo 0 px); khác cỡ = bỏ giấy trắng, cắt sát, cao
   bằng hình gốc, giữa + đáy trùng đáy cũ. Mảnh khác (râu, mắt rời) giữ z nên không bị che. Mốc: setApply ghi f.pp[root].fs = id bộ
   ở frame đầu đoạn; xoá bộ đang dùng = hỏi bộ thay thế (hoặc Mặc định) rồi đặt lại ở các mốc đó (setDeleteUse, 1 bước hoàn tác).
   ⭐ s.def = bộ mặc định, ↺ Mặc định = bộ đó (không có thì hình gốc của các mảnh mặt). Hình mất (alt thiếu) = giữ hình gốc + báo tên mảnh. */
function setFacePiece(root, s) {
  const by = new Map(charParts(root).map(q => [charRid(q), q]));
  for (const [k, vi] of Object.entries((s && s.v) || {})) { const q = by.get(k); if (q && vi > 0) return { q, vi }; }
  const k0 = Object.keys((s && s.v) || {})[0], q0 = k0 && by.get(k0); return q0 ? { q: q0, vi: 0 } : null;
}
function setThumb(cv, root, s) {
  if (!cv || !root || !s) return; const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
  const fp = setFacePiece(root, s); if (!fp) return; const im = ppImg(fp.q, { v: fp.vi }); if (!im.c || !im.c.width) return;
  const k = Math.min(cv.width / im.c.width, cv.height / im.c.height); x.drawImage(im.c, (cv.width - im.c.width * k) / 2, (cv.height - im.c.height * k) / 2, im.c.width * k, im.c.height * k);
}
// frames that start a run of set sid (its marks)
function setUses(rid, sid) { return S.frames.map((f, i) => (f.pp && f.pp[rid] && f.pp[rid].fs === sid ? i : -1)).filter(i => i >= 0); }
function setAskReplace(root, s, uses) {
  const others = (root.sets || []).filter(x => x.k === s.k && x.id !== s.id);
  return modal({ title: '😀 Bộ đang được dùng', html: `<p>Bộ <b>${setEsc(s.name)}</b> đang được chọn ở ${uses.length} mốc: frame ${uses.slice(0, 12).map(i => i + 1).join(', ')}${uses.length > 12 ? '…' : ''}.</p>
    <label>Thay ở các mốc đó bằng <select id="setRepl">${s.k === 'face' ? '<option value="">↺ Mặc định</option>' : ''}${others.map(o => `<option value="${o.id}">${setEsc(o.name)}</option>`).join('')}</select></label>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '🗑 Thay rồi xoá bộ', primary: true, value: 'go', action: () => { setAskReplace.v = document.getElementById('setRepl').value; } }] })
    .then(v => (v === 'go' ? setAskReplace.v || '' : null));
}
// delete set sid: at each of its marks put repl (set id, or '' = default), one undo step
async function setDeleteUse(rid, sid, repl) {
  const root = ppPart(rid); if (!root) return 0; const uses = setUses(rid, sid), keep = S.cur;
  const rs = repl && (root.sets || []).find(x => x.id === repl);
  await ppSnapStep(async () => {
    for (const i of uses) { S.cur = i; delete ppQ(S.frames[i], rid).fs; await setPut(root, rs || setDefault(root), i); }
    root.sets = (root.sets || []).filter(x => x.id !== sid); if (!root.sets.length) root.sets = null;
  });
  S.cur = keep; ppSyncBar(); return uses.length;
}
// the default face set: the ⭐ one, or "every face piece of the sets back to its own picture"
function setDefault(root) {
  const d = (root.sets || []).find(x => x.k === 'face' && x.def); if (d) return d;
  const v = {}; for (const s of (root.sets || []).filter(x => x.k === 'face')) for (const k of Object.keys(s.v)) v[k] = 0;
  return { id: '', name: 'Mặc định', k: 'face', v };
}
// like setApply's body, without its own undo step (frames from i on, until those pieces change again)
function setPut(root, s, i) {
  const byKey = new Map(charParts(root).map(q => [charRid(q), q])); byKey.root = root.id;
  const fr = setRun(s, byKey, i);
  for (const j of fr) {
    const f = S.frames[j];
    if (j === fr[0]) { if (s.id) ppQ(f, root.id).fs = s.id; else if (f.pp && f.pp[root.id]) delete ppQ(f, root.id).fs; }
    for (const [key, vi] of Object.entries(s.v)) { const q = byKey.get(key); if (!q) continue; const ps = ppQ(f, q.id); if (vi > 0 && q.alts && q.alts[vi - 1] && q.alts[vi - 1].c) ps.v = vi; else delete ps.v; if (j === fr[0]) ppMarkKey(f, q.id); }
    markEdited(f);
  }
  return fr.length;
}
async function setResetFace(rid) {
  const root = ppPart(rid); if (!root) return 0; if (playing) stopPlay();
  let n = 0; await ppSnapStep(() => { n = setPut(root, setDefault(root), S.cur); });
  ppSyncBar(); toast(`↺ Biểu cảm mặc định từ frame ${S.cur + 1} (${n} frame)`, 2000); return n;
}
// make an alt of piece q from an image canvas c (same size as the piece's own picture = same place)
function setMakeAlt(q, c, name) {
  const same = Math.abs(c.width - q.c.width) <= 1 && Math.abs(c.height - q.c.height) <= 1;
  if (same) return { c, dx: 0, dy: 0, name };
  const x = c.getContext('2d', { willReadFrequently: true }), img = x.getImageData(0, 0, c.width, c.height), d = img.data, w = c.width, h = c.height;
  let opaque = 0; for (const i of [0, w - 1, (h - 1) * w, h * w - 1]) if (d[i * 4 + 3] > 250) opaque++;
  if (opaque >= 3) { const fig = aiWhiteMask(img); for (let i = 0; i < w * h; i++) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * fig[i]); x.putImageData(img, 0, 0); }
  let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) if (d[(y * w + xx) * 4 + 3] > 16) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, k = q.c.height / ch, nw = Math.max(1, Math.round(cw * k)), nh = Math.max(1, Math.round(ch * k));
  const o = makeCanvas(nw, nh), ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(c, x0, y0, cw, ch, 0, 0, nw, nh);
  return { c: o, dx: Math.round(q.c.width / 2 - nw / 2), dy: q.c.height - nh, name };
}
// items = [{name, c}] → one alt + one 😀 set each on piece pid (default: the head) of character rid
async function setImport(rid, items, pid) {
  const root = ppPart(rid); if (!root) return [];
  const q = ppPart(pid) || charParts(root).find(x => x.role === 'head') || charParts(root).find(setIsFace); if (!q || !q.c) { toast('Nhân vật chưa có mảnh Đầu để gắn biểu cảm'); return []; }
  const made = [], alts = [...(q.alts || [])], sets = [...(root.sets || [])], bad = [];
  for (const it of items) {
    const name = String(it.name || '').trim().slice(0, 30) || ('Biểu cảm ' + (sets.filter(x => x.k === 'face').length + 1));
    const a = setMakeAlt(q, it.c, name); if (!a) { bad.push(name); continue; }
    await encodeHolder(a); alts.push(a);
    const s = { id: newId(), name, k: 'face', v: { [charRid(q)]: alts.length } }; sets.push(s); made.push(s);
  }
  if (!made.length) { if (bad.length) toast('Ảnh trống: ' + bad.join(', ')); return []; }
  if (!sets.some(x => x.k === 'face' && x.def) && !sets.some(x => x.k === 'face' && x.v[charRid(q)] === 0)) sets.unshift({ id: newId(), name: 'Bình thường', k: 'face', v: { [charRid(q)]: 0 }, def: 1 });
  q.alts = alts; root.sets = sets; scheduleSave(); ppSyncBar(); requestRender();
  toast(`📥 Đã nhập ${made.length} biểu cảm cho ${root.lname || 'nhân vật'}${bad.length ? ' (bỏ ảnh trống: ' + bad.join(', ') + ')' : ''}. Chạm tên ở tab Tạo dáng để dùng`, 3500);
  return made;
}
async function setFileCanvas(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = makeCanvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k))); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); if (bmp.close) bmp.close(); return c;
}
function setImportDialog(rid) {
  const root = ppPart(rid || (setRoot() || {}).id || ppSelChar()); if (!root) { toast('Chạm chọn nhân vật trước'); return; }
  const pieces = charParts(root).filter(q => q.c && (setIsFace(q) || q.role === 'head')), def = pieces.find(q => q.role === 'head') || pieces[0];
  if (!def) { toast('Nhân vật chưa có mảnh Đầu / mặt: gán vai trò Đầu trước (👀 Đối mặt → Gán xương… hoặc 🧩 Mảnh & hình)', 4500); return; }
  let items = [];
  return modal({ title: '📥 Nhập bộ biểu cảm', html: `<p class="lbl" style="margin-top:0">Mỗi ảnh = 1 biểu cảm của <b>${setEsc(root.lname || 'nhân vật')}</b>. Ảnh cùng cỡ với hình đầu gốc được đặt đúng chỗ; ảnh khác cỡ được cắt sát, cao bằng đầu, đáy trùng cổ.</p>
    <label>Gắn vào mảnh <select id="setImpPc">${pieces.map(q => `<option value="${q.id}"${q === def ? ' selected' : ''}>${setEsc(charBaseName(q.name) || PP_ROLES[q.role] || 'Mảnh')}</option>`).join('')}</select></label>
    <div class="mrow"><button class="chip small" id="setImpPick">🖼 Chọn ảnh…</button></div><div id="setImpList" class="setImpList"></div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Nhập', primary: true, value: 'go', action: () => { if (!items.length) { toast('Chọn ít nhất 1 ảnh'); return false; } } }],
    onOpen: ov => {
      const list = ov.querySelector('#setImpList'), draw = () => {
        list.innerHTML = items.map((it, i) => `<div class="set-row"><canvas width="44" height="44" data-sit="${i}"></canvas><input data-sin="${i}" value="${setEsc(it.name)}" maxlength="30" style="flex:1"><button class="chip small" data-six="${i}" style="min-width:44px">✕</button></div>`).join('');
        list.querySelectorAll('[data-sit]').forEach(cv => { const c = items[+cv.dataset.sit].c, k = Math.min(44 / c.width, 44 / c.height); cv.getContext('2d').drawImage(c, (44 - c.width * k) / 2, (44 - c.height * k) / 2, c.width * k, c.height * k); });
        list.querySelectorAll('[data-sin]').forEach(x => x.addEventListener('input', () => { items[+x.dataset.sin].name = x.value; }));
        list.querySelectorAll('[data-six]').forEach(b => b.addEventListener('click', () => { items.splice(+b.dataset.six, 1); draw(); }));
      };
      ov.querySelector('#setImpPick').addEventListener('click', () => {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
        inp.onchange = async () => { for (const f of inp.files) { try { items.push({ name: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 30), c: await setFileCanvas(f) }); } catch (e) { toast('Không đọc được ' + f.name); softFail('char-sets:import', e); } } draw(); };
        inp.click();
      });
      setImportDialog.ov = ov; setImportDialog.add = (name, c) => { items.push({ name, c }); draw(); };   // tests / drag-drop
    } }).then(v => (v === 'go' ? setImport(root.id, items, (document.getElementById('setImpPc') || {}).value || def.id) : null));
}
{ const b0 = $('#setSaveBtn'); if (b0) { const b = document.createElement('button'); b.className = 'chip small'; b.id = 'setImpBtn'; b.textContent = '📥 Nhập biểu cảm'; b.title = 'Nhập ảnh biểu cảm cho đầu nhân vật (mỗi ảnh = 1 bộ)'; b.addEventListener('click', () => setImportDialog()); b0.after(b); } }
