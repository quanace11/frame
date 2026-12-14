/* ===== Bảng bên (giao diện 4/5): 3 tab Thuộc tính · Layer · Kho ===== */
// Bảng = #lyrPanel cũ (giữ id): màn ngang nằm bên phải, màn dọc là tấm trượt từ dưới. Mở/đóng = S.lyrOpen (nút #lyrBtn "Bảng",
// phím Y), tab đang mở = S.sideTab. Tab Layer = danh sách của layers.js (lyrSync). Tab Thuộc tính = của layer đang chọn ở
// công cụ Ghép, không chọn gì = của frame: số kéo ngang để đổi, chạm 2 lần để gõ, ◆ = keyframe của layer ở frame này.
SETTINGS_KEYS.push('sideTab'); S.sideTab = 'layer';
var SD_TABS = ['props', 'layer', 'kho'];
var sdSig = '', sdDrag = null, sdTap = null;
function sdGroups() { try { return JSON.parse(localStorage.getItem('fs-sd-groups') || '{}'); } catch (e) { return {}; } }
function sdOpen(tab) { if (SD_TABS.includes(tab)) S.sideTab = tab; S.lyrOpen = true; saveSettings(); lyrSync(true); }
function sdApply() {
  const pan = $('#lyrPanel'); if (!SD_TABS.includes(S.sideTab)) S.sideTab = 'layer';
  pan.dataset.tab = S.sideTab;
  pan.querySelectorAll('.sdTab').forEach(b => { const on = b.dataset.sd === S.sideTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  if (S.sideTab === 'props') sdPropsSync(true);
}
// layer đang chọn (chỉ khi cầm công cụ Ghép: ở công cụ khác thì "không chọn gì" = thuộc tính của frame)
function sdRoot() { if (S.tool !== 'puppet' || !S.pp) return null; const s = ppPart(ppSel); return s ? (ppCharOf(s) || s.id) : null; }
var SD_FIELDS = {   // k: [nhãn, đơn vị, bước mỗi px khi kéo, số lẻ]
  x: ['Ngang (X)', '', 2, 0], y: ['Dọc (Y)', '', 2, 0], s: ['Cỡ', '%', 0.5, 0], r: ['Xoay', '°', 0.5, 0], dur: ['Thời lượng', 's', 0.01, 2]
};
function sdVals(f, rid) {
  const v = { dur: f.dur / 1000 };
  if (rid) { const q = (f.pp && f.pp[rid]) || {}; Object.assign(v, { x: q.dx || 0, y: q.dy || 0, s: (q.sx == null ? 1 : q.sx) * 100, r: q.r || 0 }); }
  return v;
}
const sdFmt = (k, v) => (+v).toFixed(SD_FIELDS[k][3]).replace('.', ',') + SD_FIELDS[k][1];
function sdPropsSync(force) {
  const f = curFrame(), box = $('#sdProps'); if (!f || !box || sdDrag) return;
  const rid = sdRoot(), p = rid && ppPart(rid), key = rid ? ppLayerKey(f, rid) : false, v = sdVals(f, rid), g = sdGroups();
  const sig = JSON.stringify([S.cur, S.frames.length, v, rid, key, p && lyrName(p), g]);
  if (!force && sig === sdSig) return; sdSig = sig;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const row = (k, dia) => `<div class="sdRow"><span class="sdL">${SD_FIELDS[k][0]}</span><span class="sdNum" data-k="${k}" title="Kéo ngang để đổi, chạm 2 lần để gõ">${sdFmt(k, v[k])}</span>`
    + (dia ? `<button class="sdKey${key ? ' on' : ''}" title="${key ? 'Keyframe ở frame này (chạm: thành frame tự chuyển)' : 'Frame tự chuyển (chạm: thành keyframe)'}" aria-label="Keyframe">${key ? '◆' : '◇'}</button>` : '') + '</div>';
  const grp = (id, title, body) => `<details class="sdGrp" data-g="${id}"${g[id] === false ? '' : ' open'}><summary>${title}</summary>${body}</details>`;
  let h = '';
  if (rid) h += grp('layer', 'Layer: ' + esc(lyrName(p)), row('x', 1) + row('y', 1) + row('s', 1) + row('r', 1)
    + `<div class="sdNote">${key ? '◆ Keyframe: đổi số ở đây là đặt dáng của layer ở frame này' : '◇ Frame tự chuyển: đổi số ở đây thì frame này thành keyframe'}</div>`);
  h += grp('frame', `Frame ${S.cur + 1}/${S.frames.length}`, row('dur', 0));
  if (!rid) h += `<div class="sdNote">Cầm công cụ Ghép và chạm 1 nhân vật / ảnh để xem vị trí, cỡ, góc xoay của layer đó</div>`;
  box.innerHTML = h;
}
function sdTick() { if (!playing && S.lyrOpen && S.sideTab === 'props') sdPropsSync(); }
// đặt giá trị (đang kéo: chỉ đổi tư thế, khi thả mới thành 1 bước hoàn tác)
function sdSet(d, val) {
  const f = d.f;
  if (d.k === 'dur') { d.val = Math.max(0.02, Math.min(30, val)); d.el.textContent = sdFmt('dur', d.val); return; }
  const q = ppQ(f, d.rid), q0 = d.q0; for (const key of Object.keys(q)) delete q[key]; Object.assign(q, q0);
  if (d.k === 'x') q.dx = val; else if (d.k === 'y') q.dy = val;
  else {
    const b = d.b0; if (!b) return;
    if (d.k === 's') { const k = Math.max(1, val) / 100 / (q0.sx == null ? 1 : q0.sx); q.sx = (q0.sx == null ? 1 : q0.sx) * k; q.sy = (q0.sy == null ? 1 : q0.sy) * k; }
    else q.r = val;
    // cỡ: chân đứng yên; xoay: quanh giữa hình (như khung 8 chấm)
    const A = d.k === 's' ? { x: (b.x0 + b.x1) / 2, y: b.y1 } : { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
    const m = xbKeep(b.M, ppMats(ppPoseFor(f))[d.rid], A); q.dx = (q.dx || 0) + m.dx; q.dy = (q.dy || 0) + m.dy;
  }
  d.val = val; d.el.textContent = sdFmt(d.k, val); f.ver++; requestRender();
}
function sdCommit(d) {
  const f = d.f;
  if (d.k === 'dur') { setDur(Math.round(d.val * 1000)); sdPropsSync(true); return; }
  ppMarkKey(f, d.rid); pushEntry(ppEntry(f, d.before, ppState(f))); markEdited(f); ppRetween(); ppSyncBar(); updateFrameUI(); requestRender();
}
function sdBegin(el) {
  const f = curFrame(), k = el.dataset.k, rid = sdRoot(); if (!f || (k !== 'dur' && !rid)) return null;
  const v = sdVals(f, rid)[k];
  return { el, k, f, rid, v0: v, val: v, q0: rid ? { ...((f.pp && f.pp[rid]) || {}) } : null, b0: rid ? ppBoxOf(f, rid) : null, before: rid ? ppState(f) : null };
}
function sdType(el) {
  const d = sdBegin(el); if (!d) return;
  const inp = document.createElement('input'); inp.type = 'number'; inp.className = 'sdIn'; inp.step = d.k === 'dur' ? '0.01' : '1';
  inp.value = (+d.v0).toFixed(SD_FIELDS[d.k][3]); el.replaceWith(inp); inp.focus(); inp.select();
  let done = false;
  const fin = ok => {
    if (done) return; done = true; sdDrag = null;
    const val = parseFloat(inp.value);
    if (ok && isFinite(val) && val !== d.v0) { d.el = document.createElement('span'); sdSet(d, val); sdCommit(d); }
    sdPropsSync(true);
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); fin(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fin(false); } });
  inp.addEventListener('blur', () => fin(true));
  sdDrag = d;   // không vẽ lại bảng khi đang gõ
}
function sdWire() {
  const pan = $('#lyrPanel'), box = $('#sdProps');
  pan.querySelector('.sdTabs').addEventListener('click', e => { const b = e.target.closest('.sdTab'); if (b) { S.sideTab = b.dataset.sd; saveSettings(); lyrSync(true); } });
  box.addEventListener('toggle', e => { const d = e.target.closest('.sdGrp'); if (!d) return; const g = sdGroups(); if (d.open) delete g[d.dataset.g]; else g[d.dataset.g] = false; localStorage.setItem('fs-sd-groups', JSON.stringify(g)); }, true);
  box.addEventListener('click', e => { if (!e.target.closest('.sdKey')) return; const f = curFrame(), rid = sdRoot(); if (rid) { lgSetKey(!ppLayerKey(f, rid)); sdPropsSync(true); } });
  box.addEventListener('pointerdown', e => {
    const el = e.target.closest('.sdNum'); if (!el) return; e.preventDefault();
    const d = sdBegin(el); if (!d) return; d.x0 = e.clientX; d.moved = false; sdDrag = d;
    try { el.setPointerCapture(e.pointerId); } catch (er) {}
    el.classList.add('on');
    const mv = ev => { const dx = ev.clientX - d.x0; if (!d.moved && Math.abs(dx) < 4) return; d.moved = true; sdSet(d, d.v0 + Math.round(dx) * SD_FIELDS[d.k][2]); };
    const up = () => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.classList.remove('on');
      sdDrag = null;
      if (d.moved) { sdCommit(d); sdTap = null; return; }
      const now = performance.now();
      if (sdTap && sdTap.k === d.k && now - sdTap.t < 400) { sdTap = null; sdType(el); return; }   // chạm 2 lần = gõ số
      sdTap = { k: d.k, t: now };
    };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  $('#sdKho').addEventListener('click', e => {
    const b = e.target.closest('[data-kho]'); if (!b) return;
    const k = b.dataset.kho; if (k === 'char') charLibDialog(); else if (k === 'part') plDialog(); else if (k === 'scene') sceneDialog();
  });
  // màn dọc: tấm trượt từ dưới đẩy các bảng công cụ (Ghép, Chữ & FX…) lên trên nó
  new ResizeObserver(() => { const r = pan.hidden ? 0 : pan.getBoundingClientRect(), bottomSheet = r && r.width > stage.getBoundingClientRect().width * 0.6; stage.style.setProperty('--sheetH', bottomSheet ? Math.round(r.height) + 'px' : '0px'); }).observe(pan);
}
sdWire();
