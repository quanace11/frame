/* ===== 🏷 Mốc trên dòng thời gian + 🔁 vùng lặp (brief đợt 2 §10; Animate: frame label, Moho: marker) =====
   S.marks = [{id, at: frameId, name, col}] gắn theo id frame, nên chèn / xoá / dời frame khác thì mốc vẫn ở đúng chỗ
   (frame của mốc bị xoá thì mốc ẩn, hoàn tác lại frame thì mốc hiện lại). Lưu trong dự án + ZIP, hoàn tác bằng undo tự động
   (histSnap có `marks`; mỗi lần sửa = mảng mới, không sửa tại chỗ).
   Giữ ngón tay trên thước tua #scrub (chuột phải, phím M, Menu → Chèn, bảng Thuộc tính) = 🏷 Thêm / sửa mốc. Cờ hiện trên thước,
   trên ảnh frame (.mkb), trên hàng số của Dòng layer và thước của 🎚 Dòng âm thanh; chạm sát cờ trên thước = nhảy đúng tới mốc.
   Vùng lặp: bật 🔁 thì thước có 2 tay nắm xanh; kéo để chọn đoạn (lúc chưa có đoạn, tay nắm nằm ở 2 đầu: giữ 0,3 s rồi kéo,
   để kéo nhanh từ đầu thước vẫn là tua), ▶ Phát chỉ phát + lặp trong đoạn đó (playRangeGet → mkLoopRange).
   Vùng lặp là trạng thái giao diện (MK.loop = {a, b} id frame), không lưu. Kéo 2 tay nắm về 2 đầu = cả phim. */
var MK = { loop: null, drag: null, lp: null, arm: null };
const MK_COLS = ['#ff3b5c', '#ffb21e', '#4cd964', '#2f7bff', '#b36bff', '#00c7be'];
const mkAll = () => S.marks || [];
// visible marks, film order: [{m, i}]
function mkList() {
  const ix = new Map(S.frames.map((f, i) => [f.id, i]));
  return mkAll().filter(m => ix.has(m.at)).map(m => ({ m, i: ix.get(m.at) })).sort((a, b) => a.i - b.i);
}
function mkAt(i) { const f = S.frames[i]; return f ? mkAll().find(m => m.at === f.id) || null : null; }
const mkEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function mkSync() { mkBadges(); scrubDraw(); if (typeof lgSync === 'function') lgSync(); atlDraw(); if (typeof sdPropsSync === 'function' && S.sideTab === 'props') sdPropsSync(); }
function mkSet(list) { S.marks = list; mkSync(); scheduleSave(); }

// 🏷 add a mark at frame i, or rename / recolour / remove the one already there
async function mkEdit(i) {
  if (playing) stopPlay();
  i = clamp(i == null ? S.cur : i, 0, S.frames.length - 1);
  const f = S.frames[i], old = mkAt(i);
  let col = old ? old.col : MK_COLS[mkAll().length % MK_COLS.length], name = old ? old.name : '';
  const html = `<label class="lbl" for="mkName">Tên mốc ở frame ${i + 1}</label>
<input id="mkName" type="text" maxlength="40" value="${mkEsc(name)}" placeholder="vd. Bắt đầu đánh nhau" autocomplete="off">
<div class="mkCols" role="group" aria-label="Màu cờ">${MK_COLS.map(c => `<button class="mkCol${c === col ? ' on' : ''}" data-c="${c}" style="background:${c}" aria-label="Màu ${c}"></button>`).join('')}</div>
<p class="lbl">Cờ hiện trên thước tua, trên ảnh frame và trên Dòng layer. Chạm cờ để nhảy tới.</p>`;
  const buttons = old
    ? [{ label: '🗑 Bỏ mốc', value: 'del' }, { label: 'Huỷ', value: null }, { label: '✓ Lưu', value: 'ok', primary: true }]
    : [{ label: 'Huỷ', value: null }, { label: '🏷 Thêm mốc', value: 'ok', primary: true }];
  const r = await modal({
    title: old ? '🏷 Sửa mốc' : '🏷 Thêm mốc', html, buttons,
    onOpen: (ov, close) => {
      const inp = ov.querySelector('#mkName');
      inp.addEventListener('input', () => { name = inp.value; });
      inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { name = inp.value; close('ok'); } });
      setTimeout(() => { try { inp.focus(); inp.select(); } catch (_) { softFail('markers:42', _); } }, 60);
      ov.querySelectorAll('.mkCol').forEach(b => b.addEventListener('click', () => { col = b.dataset.c; ov.querySelectorAll('.mkCol').forEach(x => x.classList.toggle('on', x === b)); }));
    }
  });
  if (!r) return null;
  if (r === 'del') { mkSet(mkAll().filter(m => m !== old)); toast('Đã bỏ mốc (chạm 2 ngón để hoàn tác)', 1500); return null; }
  name = String(name || '').trim().slice(0, 40) || `Mốc ${mkList().length + (old ? 0 : 1)}`;
  const m = { id: old ? old.id : newId(), at: f.id, name, col };
  mkSet(old ? mkAll().map(x => x === old ? m : x) : [...mkAll(), m]);
  if (!old) toast(`🏷 Đã thêm mốc "${name}"`, 1300);
  return m;
}
// ⏮ / ⏭ to the mark before / after the frame on screen (-1 = none)
function mkNear(dir) { const L = mkList(); if (dir < 0) { for (let k = L.length - 1; k >= 0; k--) if (L[k].i < S.cur) return L[k].i; } else for (const o of L) if (o.i > S.cur) return o.i; return -1; }

/* --- flags on the frame strip --- */
function mkBadges() {
  S.frames.forEach(g => {
    if (!g.el) return; let d = g.el.querySelector('.mkb'); const m = mkAll().find(x => x.at === g.id);
    g.el.classList.toggle('mk', !!m);
    if (!m) { if (d) d.remove(); g.el.style.removeProperty('--mk'); return; }
    if (!d) { d = document.createElement('span'); d.className = 'mkb'; g.el.append(d); }
    d.textContent = '🏷 ' + m.name; d.title = 'Mốc: ' + m.name; d.style.background = m.col; g.el.style.setProperty('--mk', m.col);
  });
}

/* --- 🔁 loop range --- */
function mkLoopIdx() {
  const n = S.frames.length; if (!MK || !MK.loop) return [0, n - 1];
  let a = S.frames.findIndex(f => f.id === MK.loop.a), b = S.frames.findIndex(f => f.id === MK.loop.b);
  if (a < 0) a = 0; if (b < 0) b = n - 1; if (a > b) [a, b] = [b, a]; return [a, b];
}
// [a, b] to play when 🔁 is on and a range is set (null = whole film)
function mkLoopRange() {
  if (!S.loop || !MK || !MK.loop) return null;
  const [a, b] = mkLoopIdx(); return a === 0 && b === S.frames.length - 1 ? null : [a, b];
}
function mkLoopSet(a, b) {
  const n = S.frames.length; a = clamp(a, 0, n - 1); b = clamp(b, 0, n - 1); if (a > b) [a, b] = [b, a];
  MK.loop = a === 0 && b === n - 1 ? null : { a: S.frames[a].id, b: S.frames[b].id };
}

/* --- drawing (scrub bar, 🗂 Dòng layer header, 🎚 audio ruler) --- */
function mkScrubDraw(x, w, h, T, tot) {
  if (!MK) return;
  if (S.loop && S.frames.length > 1) {
    const [a, b] = mkLoopIdx(), xa = T[a] / tot * w, xb = T[b + 1] / tot * w;
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, 0, xa, h); x.fillRect(xb, 0, w - xb, h);
    x.fillStyle = '#3ddc84'; x.fillRect(xa, 0, w > 0 ? Math.max(1, xb - xa) : 0, 2); x.fillRect(xa, h - 2, Math.max(1, xb - xa), 2);
    for (const [px, s] of [[xa, 1], [xb, -1]]) {   // the 2 grips
      x.fillStyle = '#3ddc84'; x.fillRect(px - (s > 0 ? 0 : 4), 0, 4, h);
      x.beginPath(); x.moveTo(px, 0); x.lineTo(px + s * 9, 0); x.lineTo(px, 9); x.closePath(); x.fill();
    }
  }
  for (const { m, i } of mkList()) {
    const px = T[i] / tot * w; x.fillStyle = m.col; x.fillRect(px, 0, 2, h);
    x.beginPath(); x.moveTo(px + 2, 0); x.lineTo(px + 11, 3.5); x.lineTo(px + 2, 7); x.closePath(); x.fill();
  }
}
function mkLgDraw(x, cw, hd) {
  if (!MK) return;
  for (const { m, i } of mkList()) { const px = i * cw; x.fillStyle = m.col; x.fillRect(px, 0, 2, hd); x.beginPath(); x.moveTo(px + 2, 0); x.lineTo(px + 10, 3); x.lineTo(px + 2, 6); x.closePath(); x.fill(); }
  if (S.loop && MK.loop) { const [a, b] = mkLoopIdx(); x.fillStyle = 'rgba(61,220,132,.8)'; x.fillRect(a * cw, hd - 2, (b - a + 1) * cw, 2); }
}
function mkAtlDraw(x, X, t0, t1, T, top) {
  if (!MK) return;
  x.font = 'bold 9px system-ui,sans-serif'; x.textBaseline = 'middle';
  for (const { m, i } of mkList()) {
    const t = T[i]; if (t < t0 - 1 || t > t1) continue; const px = X(t);
    x.fillStyle = m.col; x.fillRect(px, 0, 2, top); x.beginPath(); x.moveTo(px + 2, 0); x.lineTo(px + 11, 3.5); x.lineTo(px + 2, 7); x.closePath(); x.fill();
    const tw = x.measureText(m.name).width; x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(px + 3, top - 12, tw + 6, 11); x.fillStyle = m.col; x.fillText(m.name, px + 6, top - 6.5);
  }
}

/* --- scrub bar touch: grips of the loop range, flags, hold = 🏷 --- */
// called by the #scrub pointerdown: 'grip' = dragging a loop grip (scrubbing stops), otherwise the frame to show (a flag close by wins), -1 = normal
function mkScrubDown(e, cv) {
  if (!MK) return -1;
  const r = cv.getBoundingClientRect(), T = frameStartTimes(), tot = T[T.length - 1] || 1, px = e.clientX - r.left;
  if (S.loop && S.frames.length > 1) {
    const [a, b] = mkLoopIdx(), xa = T[a] / tot * r.width, xb = T[b + 1] / tot * r.width, da = Math.abs(px - xa), db = Math.abs(px - xb), R = 16;
    if (Math.min(da, db) <= R) {
      const side = da < db || (da === db && px < xa) ? 'a' : 'b';
      if (MK.loop) { MK.drag = { side, pid: e.pointerId }; return 'grip'; }
      // no range yet: the grips sit at the 2 ends, where a quick drag still scrubs; hold 0.3 s on a grip, then drag = loop range
      clearTimeout(MK.arm && MK.arm.t);
      MK.arm = { pid: e.pointerId, x0: e.clientX, t: setTimeout(() => { if (!MK.arm) return; MK.drag = { side, pid: MK.arm.pid }; MK.arm = null; toast('🔁 Kéo để chọn đoạn lặp', 1200); }, 300) };
      return -1;
    }
  }
  clearTimeout(MK.lp && MK.lp.t);
  const i0 = scrubIndexAt(e.clientX);
  MK.lp = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, t: setTimeout(() => { if (!MK.lp) return; MK.lp = null; mkEdit(i0); }, 550) };
  let best = -1, bd = 10;
  for (const { i } of mkList()) { const d = Math.abs(px - T[i] / tot * r.width); if (d <= bd) { bd = d; best = i; } }
  return best;
}
function mkScrubMove(e, cv) {
  if (!MK) return false;
  if (MK.lp && MK.lp.pid === e.pointerId && Math.hypot(e.clientX - MK.lp.x0, e.clientY - MK.lp.y0) > 8) { clearTimeout(MK.lp.t); MK.lp = null; }
  if (MK.arm && MK.arm.pid === e.pointerId && Math.abs(e.clientX - MK.arm.x0) > 6) { clearTimeout(MK.arm.t); MK.arm = null; }
  const g = MK.drag; if (!g || g.pid !== e.pointerId) return false;
  const r = cv.getBoundingClientRect(), T = frameStartTimes(), n = S.frames.length, tot = T[n] || 1, t = clamp((e.clientX - r.left) / r.width, 0, 1) * tot;
  // nearest frame edge: the start grip sits on a frame start, the end grip on a frame end
  let k = 0, bd = Infinity; for (let j = 0; j <= n; j++) { const d = Math.abs(T[j] - t); if (d < bd) { bd = d; k = j; } }
  let [a, b] = mkLoopIdx();
  if (g.side === 'a') { a = Math.min(clamp(k, 0, n - 1), b); } else { b = Math.max(clamp(k - 1, 0, n - 1), a); }
  mkLoopSet(a, b); g.moved = true; scrubDraw(); if (typeof lgSync === 'function' && g.side) lgSync();
  return true;
}
function mkScrubUp(e) {
  if (!MK) return false;
  if (MK.lp && MK.lp.pid === e.pointerId) { clearTimeout(MK.lp.t); MK.lp = null; }
  if (MK.arm && MK.arm.pid === e.pointerId) { clearTimeout(MK.arm.t); MK.arm = null; }
  const g = MK.drag; if (!g || g.pid !== e.pointerId) return false;
  MK.drag = null;
  const R = mkLoopRange(); if (g.moved) toast(R ? `🔁 Lặp frame ${R[0] + 1}–${R[1] + 1}` : '🔁 Lặp cả phim', 1200);
  return true;
}

// 🔁 on for the first time: one line on how to pick the range (hidden after the first use)
$('#loopBtn').addEventListener('click', () => setTimeout(() => {
  scrubDraw(); if (typeof lgSync === 'function') lgSync();
  if (S.loop && !lsGetHint('loop')) { lsSetHint('loop'); toast('🔁 Giữ rồi kéo 2 tay nắm xanh ở 2 đầu thước tua để chọn đoạn lặp', 3200); }
}, 0));
function lsGetHint(k) { try { return localStorage.getItem('fs-hint-' + k) === '1'; } catch (_) { return true; } }
function lsSetHint(k) { try { localStorage.setItem('fs-hint-' + k, '1'); } catch (_) { softFail('markers:168', _); } }
$('#scrub').addEventListener('contextmenu', e => { e.preventDefault(); mkEdit(scrubIndexAt(e.clientX)); });
