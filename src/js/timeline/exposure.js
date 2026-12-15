/* ===== 🎞 Bảng thời gian kiểu hoạt hình (roadmap 52): Theo 1 / 2 / 3 · kéo mép frame để giữ hình · 📋 Bảng =====
   Only f.dur changes (still ms; 1 khung = fpsMs() of the project fps, animate-tools.js), plus f.xn = a short note per frame
   (H_FKEYS, saved, ZIP). Every action ends with ONE scheduleSave → the auto undo makes it 1 step.
   - #mselBar [data-xpn] = 1/2/3: the selected frames each hold n khung (xpHold).
   - The frame being viewed has a grip on its right edge (.xpGrip, xpDecor from buildStrip): drag right = hold longer,
     left = shorter, 1 khung per XP_PX px, a label shows "n khung" while dragging (xpGripDown).
   - 📋 Bảng (Menu → Xem, xpSheet): one row per frame = small picture · khung (− n +, tap to type) · note; the
     Theo 1/2/3 buttons on top change every frame (or only the ☑ selected ones). Edits stay in a draft until ✓ Xong.
   tests/test_bang_thoi_gian.py ===== */
const XP_PX = 22;
function xpHold(n, ids) {
  const fs = S.frames.filter(f => ids.has(f.id)); if (!fs.length) return 0;
  fs.forEach(f => { f.dur = clamp(Math.round(n * fpsMs()), 20, 30000); });
  updateFrameUI(); scheduleSave(); if (typeof expSync === 'function') expSync();
  return fs.length;
}
$('#mselBar').addEventListener('click', e => {
  const b = e.target.closest('[data-xpn]'); if (!b || !msel) return;
  const n = +b.dataset.xpn, k = xpHold(n, msel);
  if (k) toast(`${k} frame: mỗi hình giữ ${n} khung (${fmtDur(n * fpsMs())} ở ${S.fps}fps)`);
});
/* --- drag the right edge of the frame being viewed --- */
function xpDecor(el, f) {
  const g = document.createElement('span'); g.className = 'xpGrip'; g.title = 'Kéo sang phải để giữ hình lâu hơn';
  g.addEventListener('pointerdown', e => xpGripDown(e, el, f));
  g.addEventListener('click', e => e.stopPropagation());
  el.append(g);
  if (typeof xnDot === 'function') xnDot(el, f);
}
function xpGripDown(e, el, f) {
  if (e.button > 0) return;
  e.preventDefault(); e.stopPropagation();
  if (playing) stopPlay();
  const x0 = e.clientX, n0 = expOf(f), d0 = f.dur, pid = e.pointerId;
  const lab = document.createElement('span'); lab.className = 'xpLab'; el.append(lab); el.classList.add('xpDrag');
  const show = () => { lab.textContent = `${expOf(f)} khung`; const d = el.querySelector('.dur'); if (d) d.textContent = fmtDur(f.dur); };
  show();
  const move = ev => {
    if (ev.pointerId !== pid) return; ev.preventDefault();
    const n = Math.max(1, n0 + Math.round((ev.clientX - x0) / XP_PX));
    const ms = clamp(Math.round(n * fpsMs()), 20, 30000);
    if (ms !== f.dur) { f.dur = ms; show(); if (typeof expSync === 'function') expSync(); }
  };
  const up = ev => {
    if (ev.pointerId !== pid) return;
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    lab.remove(); el.classList.remove('xpDrag');
    if (f.dur !== d0) { updateFrameUI(); scheduleSave(); toast(`Frame ${S.frames.indexOf(f) + 1} giữ ${expOf(f)} khung (${fmtDur(f.dur)})`, 1400); }
  };
  window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}
/* --- 📋 Bảng --- */
async function xpSheet() {
  if (playing) stopPlay();
  const sel = msel && msel.size ? new Set(msel) : null;
  const D = S.frames.map(f => ({ f, n: expOf(f), ex: Math.abs(f.dur / fpsMs() - expOf(f)) < 0.05, nt: f.xn || '' }));
  const row = (d, i) => `<div class="xpRow${i === S.cur ? ' on' : ''}${sel && sel.has(d.f.id) ? ' sel' : ''}" data-i="${i}">
      <span class="xpI">${i + 1}</span><canvas class="xpTh"></canvas>
      <span class="xpN"><button class="chip small" data-xpd="-1" aria-label="Bớt 1 khung">−</button><input class="xpIn" type="number" min="1" max="360" inputmode="numeric" value="${d.n}"><button class="chip small" data-xpd="1" aria-label="Thêm 1 khung">＋</button></span>
      <span class="xpT">${d.ex ? '' : '≈'}${fmtDur(d.n * fpsMs())}</span>
      <input class="xpNote" type="text" maxlength="80" placeholder="Ghi chú…" value="${(d.nt || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"></div>`;
  const total = () => D.reduce((s, d) => s + d.n, 0);
  const html = `<div class="xpTop"><span class="lbl">${sel ? `Áp cho ${sel.size} frame đã chọn:` : 'Áp cho mọi frame:'}</span>
      <button class="tbtn" data-xpall="1">Theo 1</button><button class="tbtn" data-xpall="2">Theo 2</button><button class="tbtn" data-xpall="3">Theo 3</button>
      <span class="lbl xpSum"></span></div>
    <div class="xpHead"><span>#</span><span>Hình</span><span>Số khung</span><span>Thời gian</span><span>Ghi chú</span></div>
    <div class="xpList">${D.map(row).join('')}</div>`;
  const v = await modal({ title: `📋 Bảng thời gian · ${S.fps}fps`, html,
    buttons: [{ label: 'Huỷ', value: false }, { label: '✓ Xong', value: true, primary: true }],
    onOpen: ov => {
      ov.querySelector('.dlg').classList.add('xpDlg');
      const sum = () => { const n = total(); ov.querySelector('.xpSum').textContent = `Cả phim: ${n} khung · ${fmtDur(n * fpsMs())}`; };
      const put = (i, n) => {
        const d = D[i]; d.n = clamp(Math.round(n) || 1, 1, 360); d.ex = true;
        const r = ov.querySelector(`.xpRow[data-i="${i}"]`); r.querySelector('.xpIn').value = d.n; r.querySelector('.xpT').textContent = fmtDur(d.n * fpsMs()); sum();
      };
      ov.querySelectorAll('.xpRow').forEach(r => {
        const i = +r.dataset.i, f = D[i].f, c = r.querySelector('.xpTh');
        if (f.thumb) { c.width = f.thumb.width; c.height = f.thumb.height; c.getContext('2d').drawImage(f.thumb, 0, 0); }
        r.querySelector('.xpIn').addEventListener('change', e => put(i, +e.target.value));
        r.querySelector('.xpNote').addEventListener('input', e => { D[i].nt = e.target.value; });
      });
      ov.querySelector('.xpList').addEventListener('click', e => {
        const b = e.target.closest('[data-xpd]'); if (!b) return; const i = +b.closest('.xpRow').dataset.i; put(i, D[i].n + +b.dataset.xpd);
      });
      ov.querySelector('.xpTop').addEventListener('click', e => {
        const b = e.target.closest('[data-xpall]'); if (!b) return;
        D.forEach((d, i) => { if (!sel || sel.has(d.f.id)) put(i, +b.dataset.xpall); });
      });
      sum();
      const on = ov.querySelector('.xpRow.on'); if (on) on.scrollIntoView({ block: 'center' });
    } });
  if (!v) return false;
  let ch = 0;
  for (const d of D) {
    if (!S.frames.includes(d.f)) continue;
    const ms = clamp(Math.round(d.n * fpsMs()), 20, 30000), nt = d.nt.trim() || undefined;
    if (Math.abs(d.f.dur - ms) > 1 && (d.n !== expOf(d.f) || d.ex)) { d.f.dur = ms; ch++; }   // untouched ≈ frames keep their exact ms
    if ((d.f.xn || undefined) !== nt) { d.f.xn = nt; ch++; }
  }
  if (ch) { updateFrameUI(); buildStrip(); scheduleSave(); if (typeof expSync === 'function') expSync(); toast('Đã cập nhật bảng thời gian'); }
  return true;
}
