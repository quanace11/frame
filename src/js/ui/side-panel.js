/* ===== Bảng bên (giao diện 4/5): 3 tab Thuộc tính · Layer · Kho ===== */
// Bảng = #lyrPanel cũ (giữ id): màn ngang nằm bên phải, màn dọc là tấm trượt từ dưới. Mở/đóng = S.lyrOpen (nút #lyrBtn "Bảng",
// phím Y), tab đang mở = S.sideTab. Tab Layer = danh sách của layers.js (lyrSync). Tab Thuộc tính = của layer đang chọn ở
// thứ đang chọn (props-panel.js: propsFor), không chọn gì = của frame: số kéo ngang để đổi, chạm 2 lần để gõ, ◆ = keyframe.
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
  if (S.sideTab === 'kho' && S.lyrOpen) libSync();
}
// tab Thuộc tính: các nhóm hàng của thứ đang chọn (propsFor trong props-panel.js), vẽ lại khi giá trị đổi
var SD = { groups: [], rows: {} };
function sdFmt(r, v) { return (+v).toFixed(r.dec || 0).replace('.', ',') + (r.unit || ''); }
const sdEsc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function sdRowHtml(r) {
  const v = r.get(), key = r.key ? `<button class="sdKey${r.key.on ? ' on' : ''}" data-k="${r.k}" title="${r.key.on ? 'Keyframe ở frame này (chạm: bỏ)' : 'Chưa có keyframe ở frame này (chạm: đặt)'}" aria-label="Keyframe">${r.key.on ? '◆' : '◇'}</button>` : '';
  let ctl = '';
  if (r.type === 'num') ctl = `<span class="sdNum" data-k="${r.k}" title="Kéo ngang để đổi, chạm 2 lần để gõ">${sdFmt(r, v)}</span>`;
  else if (r.type === 'color') ctl = `<input type="color" class="sdCol" data-k="${r.k}" value="${sdEsc(v)}" aria-label="${sdEsc(r.label)}">`;
  else if (r.type === 'select') ctl = `<select class="sdSel" data-k="${r.k}" aria-label="${sdEsc(r.label)}">${r.opts.map(([o, l]) => `<option value="${sdEsc(o)}"${String(o) === String(v) ? ' selected' : ''}>${sdEsc(l)}</option>`).join('')}</select>`;
  else if (r.type === 'text') ctl = `<button class="sdTxt" data-k="${r.k}" title="Chạm để sửa"><span>${sdEsc(v)}</span> ✎</button>`;
  else if (r.type === 'btn') ctl = `<button class="sdBtn${v ? ' on' : ''}" data-k="${r.k}">${sdEsc(r.text ? r.text() : r.label)}</button>`;
  else if (r.type === 'btn2') ctl = `<span class="sdBtns">${r.btns.map((b, i) => `<button class="sdBtn" data-k="${r.k}" data-i="${i}">${sdEsc(b[0])}</button>`).join('')}</span>`;
  return `<div class="sdRow" data-type="${r.type}"><span class="sdL">${sdEsc(r.label)}</span>${ctl}${key}</div>`;
}
function sdPropsSync(force) {
  const f = curFrame(), box = $('#sdProps'); if (!f || !box || sdDrag) return;
  const groups = propsFor(sdSel()), g = sdGroups();
  const sig = JSON.stringify([S.cur, S.frames.length, g, groups.map(G => [G.id, G.title, G.note, G.rows.map(r => [r.k, r.get(), r.key && r.key.on, r.text && r.text()])])]);
  if (!force && sig === sdSig) return; sdSig = sig;
  const who = groups.length ? groups[0].id + '|' + groups[0].title : '';
  if (who !== SD.who) { SD.who = who; for (let e = box; e && e !== document.body; e = e.parentElement) if (e.scrollTop) e.scrollTop = 0; }   // another thing chosen: start at the top
  SD.groups = groups; SD.rows = {}; groups.forEach(G => G.rows.forEach(r => { SD.rows[r.k] = r; }));
  box.innerHTML = groups.map(G => `<details class="sdGrp" data-g="${G.id}"${g[G.id] === false ? '' : ' open'}><summary>${sdEsc(G.title)}</summary>`
    + G.rows.map(sdRowHtml).join('') + (G.note ? `<div class="sdNote">${sdEsc(G.note)}</div>` : '')
    + (G.more ? `<button class="sdMore" data-g="${G.id}">${sdEsc(G.more[0])}</button>` : '') + '</details>').join('');
}
function sdTick() { if (!playing && S.lyrOpen && S.sideTab === 'props') sdPropsSync(); }
// một lần sửa số: begin → live (đang kéo) → commit (1 bước hoàn tác)
function sdBegin(el) { const r = SD.rows[el.dataset.k]; if (!r || r.type !== 'num') return null; const v = +r.get(); return { el, r, k: r.k, v0: v, val: v, ctx: r.begin() || {} }; }
function sdSet(d, val) { const r = d.r; if (r.min != null) val = Math.max(r.min, val); if (r.max != null) val = Math.min(r.max, val); d.val = val; r.live(d.ctx, val); if (d.el) d.el.textContent = sdFmt(r, val); }
function sdCommit(d) { d.r.commit(d.ctx, d.val); sdPropsSync(true); }
function sdType(el) {
  const d = sdBegin(el); if (!d) return;
  const inp = document.createElement('input'); inp.type = 'number'; inp.className = 'sdIn'; inp.step = d.r.dec ? String(Math.pow(10, -d.r.dec)) : '1';
  inp.value = (+d.v0).toFixed(d.r.dec || 0); el.replaceWith(inp); inp.focus(); inp.select();
  let done = false;
  const fin = ok => {
    if (done) return; done = true; sdDrag = null;
    const val = parseFloat(inp.value);
    if (ok && isFinite(val) && val !== d.v0) { d.el = null; sdSet(d, val); sdCommit(d); }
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
  box.addEventListener('click', e => {
    const el = e.target.closest('.sdKey, .sdBtn, .sdTxt, .sdMore'); if (!el) return;
    if (el.classList.contains('sdMore')) { const G = SD.groups.find(x => x.id === el.dataset.g); if (G && G.more) G.more[1](); return; }
    const r = SD.rows[el.dataset.k]; if (!r) return;
    if (el.classList.contains('sdKey')) r.key.toggle();
    else if (r.type === 'btn2') r.btns[+el.dataset.i][1]();
    else if (r.run) r.run();
    setTimeout(() => sdPropsSync(true), 0);
  });
  box.addEventListener('change', e => {
    const el = e.target.closest('.sdCol, .sdSel'); if (!el) return; const r = SD.rows[el.dataset.k]; if (!r) return;
    r.set(el.value); setTimeout(() => sdPropsSync(true), 0);
  });
  box.addEventListener('pointerdown', e => {
    const el = e.target.closest('.sdNum'); if (!el) return; e.preventDefault();
    const d = sdBegin(el); if (!d) return; d.x0 = e.clientX; d.moved = false; sdDrag = d;
    try { el.setPointerCapture(e.pointerId); } catch (er) { softFail('side-panel:84', er); }
    el.classList.add('on');
    const mv = ev => { const dx = ev.clientX - d.x0; if (!d.moved && Math.abs(dx) < 4) return; d.moved = true; sdSet(d, d.v0 + Math.round(dx) * d.r.step); };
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
    const k = b.dataset.kho; if (k === 'char') charLibDialog(); else if (k === 'part') plDialog(); else if (k === 'scene') sceneDialog(); else if (k === 'motion') sdMore('puppet', 'pp', 'frames'); else if (k === 'sym') symDialog();
  });
  // màn dọc: tấm trượt từ dưới đẩy các bảng công cụ (Ghép, Chữ & FX…) lên trên nó
  new ResizeObserver(() => { const r = pan.hidden ? 0 : pan.getBoundingClientRect(), bottomSheet = r && r.width > stage.getBoundingClientRect().width * 0.6; stage.style.setProperty('--sheetH', bottomSheet ? Math.round(r.height) + 'px' : '0px'); }).observe(pan);
}
sdWire();
