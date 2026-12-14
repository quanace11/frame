/* ===== Tool groups + names on long-press (docs/ui-rules.md: ≤ 10 tools on the rail, icon-only buttons show their name) ===== */
// Tools of one family share one rail slot (`data-grp`): the slot shows the member used last, a small corner mark says
// there is more, press and hold (or right-click) opens a popover with every member. Keys (G, I) still pick a member directly.
// tgSync is called from setTool, which can run before this file's `let`s exist, so it only reads the DOM.
function tgSync(t) {
  const cur = document.querySelector(`#rail .tool[data-grp][data-tool="${t}"]`);
  if (!cur) return;
  document.querySelectorAll(`#rail .tool[data-grp="${cur.dataset.grp}"]`).forEach(b => b.classList.toggle('gHide', b !== cur));
}
function tgName(b) { return b.dataset.name || b.getAttribute('aria-label') || b.textContent.trim(); }
function tgOpen(btn) {
  const g = btn.dataset.grp, items = [...document.querySelectorAll(`#rail .tool[data-grp="${g}"]`)];
  const d = openPop(btn, `<div class="cp-lbl">Chọn công cụ</div><div class="tgList">${items.map(b =>
    `<button class="tgI${b.dataset.tool === S.tool ? ' on' : ''}" data-t="${b.dataset.tool}">${b.querySelector('svg').outerHTML}<span>${tgName(b)}</span><kbd>${(b.title.match(/\(([A-Z])\)/) || [])[1] || ''}</kbd></button>`).join('')}</div>`, 'tgPop');
  const r = btn.getBoundingClientRect();   // beside the rail, not under the button
  d.style.left = Math.min(r.right + 6, innerWidth - d.offsetWidth - 8) + 'px';
  d.style.top = clamp(r.top, 8, Math.max(8, innerHeight - d.offsetHeight - 8)) + 'px';
  d.querySelectorAll('.tgI').forEach(x => x.addEventListener('click', () => { closePop(); setTool(x.dataset.t); }));
}
let tgLP = null, tgFired = null;
document.querySelectorAll('#rail .tool[data-grp]').forEach(b => {
  b.addEventListener('pointerdown', () => { clearTimeout(tgLP); tgFired = null; tgLP = setTimeout(() => { tgFired = b; tgOpen(b); }, 450); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, () => clearTimeout(tgLP)));
  b.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(tgLP); if (tgFired !== b) { tgFired = b; tgOpen(b); } });
  // the click that ends a long-press only opened the popover: do not also switch tool
  b.addEventListener('click', e => { if (tgFired === b) { tgFired = null; e.stopImmediatePropagation(); } }, true);
});

// Icon-only buttons (Hoàn tác / Làm lại, view buttons beside − 100% +): holding a finger shows the name above the button.
let tnEl = null, tnT = null;
function tnShow(b) {
  tnHide(); tnEl = document.createElement('div'); tnEl.className = 'tipName'; tnEl.textContent = tgName(b);
  document.body.append(tnEl);
  const r = b.getBoundingClientRect(), w = tnEl.offsetWidth, h = tnEl.offsetHeight;
  tnEl.style.left = clamp(r.left + r.width / 2 - w / 2, 4, innerWidth - w - 4) + 'px';
  tnEl.style.top = (r.top - h - 6 < 4 ? r.bottom + 6 : r.top - h - 6) + 'px';
}
function tnHide() { clearTimeout(tnT); if (tnEl) { tnEl.remove(); tnEl = null; } }
document.querySelectorAll('#histGrp .tbtn, #zoomBox .vbtn').forEach(b => {
  b.addEventListener('pointerdown', () => { tnHide(); tnT = setTimeout(() => tnShow(b), 350); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, () => { clearTimeout(tnT); if (tnEl) setTimeout(tnHide, 700); }));
  b.addEventListener('mouseenter', () => { if (!matchMedia('(pointer:coarse)').matches) { tnT = setTimeout(() => tnShow(b), 500); } });
  b.addEventListener('mouseleave', tnHide);
});
tgSync(S.tool);
