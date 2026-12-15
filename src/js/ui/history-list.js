/* ===== 🕘 Lịch sử thao tác + 📝 ghi chú frame (ROADMAP 56) =====
   - Every undo step gets a short name + time: pushEntry(e, label) (label optional) → histLabel guesses one from the entry
     kind (pixel / vector / pose / frames…) and, for automatic snapshot steps, from what changed (histSnapLabel).
   - Hold ↶ or ↷ (or Menu → Sửa → 🕘 Lịch sử) = list of recent steps (hlOpen): newest on top, steps after "now" are dimmed.
     Tapping a row = undo / redo the existing way, several times, until that step is the last one done (hlJump).
   - Frame note = f.xn (same note as the 📋 Bảng thời gian), never drawn in the video: yellow dot on the frame strip
     (xpDecor → xnDot), row 📝 Ghi chú in Thuộc tính → Frame (xnEdit), Menu → Xem → 📝 Ghi chú frame (xnList, tap = go).
   tests/test_lich_su_thao_tac.py ===== */
const HL_FKEY = { dur: 'Đổi thời lượng', bgId: 'Đổi nền', pp: 'Đổi dáng nhân vật', ppKey: 'Đổi keyframe', ppK: 'Đổi keyframe', ppE: 'Đổi kiểu chuyển', ppEase: 'Đổi kiểu chuyển',
  texts: 'Sửa chữ', cam: 'Đổi camera', shake: 'Rung màn hình', flash: 'Chớp sáng', lip: 'Đổi miệng / đường đi', scene: 'Đổi cảnh', tr: 'Chuyển cảnh', tre: 'Chuyển cảnh',
  ghost: 'Bóng mờ lướt', bgs: 'Nền chạy', sl: 'Đường tốc độ', flt: 'Màu phim', gl: 'Lóe sáng', pan: 'Nền dài', fire: 'Vệt lửa', brand: 'Kênh của tôi', xn: 'Ghi chú frame' };
function histSnapLabel(s) {
  const a = s.before, b = s.after; if (!a || !b) return 'Chỉnh sửa';
  const ids = g => g.frames.map(f => f.id).join(',');
  if (a.frames.length !== b.frames.length) return b.frames.length > a.frames.length ? 'Thêm frame' : 'Xoá frame';
  if (ids(a) !== ids(b)) return 'Đổi thứ tự frame';
  const J = v => histJSON(v);
  if (J(a.pp && a.pp.meta) !== J(b.pp && b.pp.meta)) return (a.pp ? a.pp.parts.length : 0) !== (b.pp ? b.pp.parts.length : 0) ? 'Thêm / bỏ nhân vật' : 'Sửa nhân vật';
  if (J(a.audio) !== J(b.audio)) return 'Sửa âm thanh';
  if (J(a.bgVideo) !== J(b.bgVideo) || J(a.pip) !== J(b.pip)) return 'Sửa video';
  if (J(a.marks) !== J(b.marks)) return 'Đổi mốc';
  if (J(a.panos) !== J(b.panos)) return 'Sửa nền dài';
  if (J(a.bgs.map(x => x.id)) !== J(b.bgs.map(x => x.id))) return 'Đổi nền';
  if (a.rig !== b.rig) return 'Sửa xương';
  const fr = s.fr || [];
  if (fr.length) {
    const [, x, y] = fr[0]; let k = '';
    try { const A = JSON.parse(x), B = JSON.parse(y); const i = H_FKEYS.findIndex((_, n) => JSON.stringify(A[n]) !== JSON.stringify(B[n])); k = H_FKEYS[i] || ''; } catch (err) { k = ''; }
    const lb = HL_FKEY[k] || 'Sửa frame';
    return fr.length > 1 ? `${lb} (${fr.length} frame)` : lb;
  }
  return 'Chỉnh sửa';
}
function histGuess(e) {
  if (e.lb) return e.lb;
  if (e.multi) { const named = e.multi.map(histGuess).filter(x => x !== 'Chỉnh sửa'); return named[0] || 'Nhiều thay đổi'; }
  if (e.snap) return histSnapLabel(e.snap);
  if (e.add) return e.add.frames && e.add.frames.length > 1 ? `Thêm ${e.add.frames.length} frame` : 'Thêm frame';
  if (e.del) return 'Xoá frame';
  if (e.fdel) return 'Xoá nhiều frame';
  if (e.ford) return 'Đổi thứ tự frame';
  if (e.wipe) return 'Xoá hết';
  if (e.sfxadd) return 'Thêm tiếng động';
  if (e.partpix) return 'Vẽ lại mảnh';
  if (e.ppose) return 'Đổi dáng nhân vật';
  if (e.lipe) return 'Đổi miệng / đường đi';
  if (e.fxe) return 'Sửa chữ / hiệu ứng';
  if (e.vec) return S.tool === 'eraser' ? 'Tẩy nét' : S.tool === 'vedit' ? 'Sửa nét' : 'Vẽ nét';
  if (e.rect) return S.tool === 'eraser' ? 'Tẩy' : S.tool === 'fill' ? 'Đổ màu' : e.col ? 'Tô màu' : 'Vẽ nét';
  return 'Chỉnh sửa';
}
function histLabel(e, lb) {
  if (lb) e.lb = String(lb);
  if (!e.at) e.at = Date.now();
  if (!e.lb) e.lb = histGuess(e);
}
const hlTime = t => { const d = new Date(t || Date.now()); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const hlEsc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HL_MAX = 80;
let hlAnchor = null, hlBusy = false;
function hlHtml() {
  const rows = [];
  const fut = redoStack.slice(-HL_MAX);
  fut.forEach(e => rows.push(`<button class="hlRow fut" data-hlr="${redoStack.indexOf(e)}"><span class="hlLb">${hlEsc(e.lb || histGuess(e))}</span><span class="hlT">${hlTime(e.at)}</span></button>`));
  rows.push('<div class="hlNow">▲ làm lại được · ▼ đã làm</div>');
  const past = undoStack.slice(-HL_MAX);
  for (let k = past.length - 1; k >= 0; k--) { const e = past[k], i = undoStack.length - past.length + k;
    rows.push(`<button class="hlRow${i === undoStack.length - 1 ? ' on' : ''}" data-hlu="${i}"><span class="hlLb">${hlEsc(e.lb || histGuess(e))}</span><span class="hlT">${hlTime(e.at)}</span></button>`); }
  if (undoStack.length <= HL_MAX) rows.push(`<button class="hlRow${undoStack.length ? '' : ' on'}" data-hlu="-1"><span class="hlLb">⏮ Lúc bắt đầu</span><span class="hlT"></span></button>`);
  return `<div class="hlHead">🕘 Lịch sử · chạm 1 dòng để quay về lúc đó</div><div class="hlList">${rows.join('')}</div>`;
}
function hlRender() {
  if (!popEl || !popEl.classList.contains('hlPop')) return;
  popEl.innerHTML = hlHtml();
  const on = popEl.querySelector('.hlRow.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
}
function hlOpen(anchor) {
  hlAnchor = anchor || $('#undoBtn');
  if (typeof tnHide === 'function') tnHide();
  histFlush();
  openPop(hlAnchor, hlHtml(), 'hlPop');
  popEl.addEventListener('click', ev => {
    const b = ev.target.closest('.hlRow'); if (!b) return;
    if (b.dataset.hlu != null) hlJump(+b.dataset.hlu, 'u'); else if (b.dataset.hlr != null) hlJump(+b.dataset.hlr, 'r');
  });
  hlRender();
}
// u: i = index in undoStack that must become the last step done (-1 = undo everything). r: i = index in redoStack to redo up to.
async function hlJump(i, side) {
  if (hlBusy) return; hlBusy = true;
  try {
    const target = side === 'u' ? (i >= 0 ? undoStack[i] : null) : redoStack[i];
    for (let guard = 0; guard < UNDO_MAX + 5; guard++) {
      const n0 = undoStack.length + redoStack.length * 1000;
      if (side === 'u') {
        if (target ? undoStack[undoStack.length - 1] === target || !undoStack.includes(target) : !undoStack.length) break;
        await undo();
      } else {
        if (!target || !redoStack.includes(target)) break;
        await redo();
      }
      if (undoStack.length + redoStack.length * 1000 === n0) break;   // nothing moved (busy drawing…)
    }
  } finally { hlBusy = false; }
  hlRender();
}
// hold ↶ / ↷ = the list; the click that ends the hold does not also undo
let hlLP = null, hlFired = null;
['#undoBtn', '#redoBtn'].forEach(sel => {
  const b = $(sel); if (!b) return;
  b.addEventListener('pointerdown', () => { clearTimeout(hlLP); hlFired = null; hlLP = setTimeout(() => { hlFired = b; hlOpen(b); }, 550); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, () => clearTimeout(hlLP)));
  b.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(hlLP); hlFired = b; hlOpen(b); });
  b.addEventListener('click', e => { if (hlFired === b) { hlFired = null; e.stopImmediatePropagation(); } }, true);
});

/* ----- 📝 ghi chú frame ----- */
function xnDot(el, f) {
  el.querySelectorAll('.xnDot').forEach(x => x.remove());
  if (!f.xn) return;
  const d = document.createElement('span'); d.className = 'xnDot'; d.title = '📝 ' + f.xn; el.append(d);
}
async function xnEdit(i) {
  const f = S.frames[i]; if (!f) return;
  let v = null;
  const r = await modal({ title: `📝 Ghi chú · frame ${i + 1}`, html: `<textarea id="xnIn" rows="3" maxlength="200" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:17px" placeholder="vd. chỗ này cần thêm tiếng động">${hlEsc(f.xn || '')}</textarea><p class="lbl" style="font-size:12px">Ghi chú chỉ để bạn nhớ, không hiện trong video.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, ...(f.xn ? [{ label: '🗑 Bỏ ghi chú', value: 'del' }] : []), { label: 'Xong', primary: true, value: 'ok', action: () => { v = document.getElementById('xnIn').value; } }],
    onOpen: ov => setTimeout(() => { const t = ov.querySelector('#xnIn'); if (t) t.focus(); }, 50) });
  if (!r) return;
  const nv = r === 'del' ? '' : (v || '').trim().slice(0, 200);
  if (nv === (f.xn || '')) return;
  if (nv) f.xn = nv; else delete f.xn;
  buildStrip(); scheduleSave(); if (typeof sdPropsSync === 'function') sdPropsSync();
  toast(nv ? '📝 Đã ghi chú' : 'Đã bỏ ghi chú', 900);
}
async function xnList() {
  const rows = S.frames.map((f, i) => f.xn ? `<button class="btn xnItem" data-xni="${i}"><b>Frame ${i + 1}</b> · ${hlEsc(f.xn)}</button>` : '').filter(Boolean);
  const html = (rows.length ? `<div class="xnList">${rows.join('')}</div>` : '<p class="lbl">Chưa có ghi chú nào. Mở Bảng → Thuộc tính → 📝 Ghi chú để ghi cho frame đang xem.</p>');
  const v = await modal({ title: '📝 Ghi chú frame', html, buttons: [{ label: 'Đóng', value: null }, { label: '＋ Ghi chú frame này', value: 'add', primary: !rows.length }],
    onOpen: ov => ov.querySelectorAll('[data-xni]').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.xni; ov.querySelector('.btns .btn').click(); (async () => { await selectFrame(i); })(); })) });
  if (v === 'add') xnEdit(S.cur);
}
