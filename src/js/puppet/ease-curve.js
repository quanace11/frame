/* ========= 📈 Tự chỉnh tốc độ (đồ thị chuyển động giữa 2 keyframe) =========
   Bảng trượt từ dưới lên (#ecWrap, có class .ov nên undo tự động chờ tới khi đóng): 6 mẫu to, ô đồ thị có 2 tay nắm
   kéo được (= cubic-bezier { c: [x1, y1, x2, y2] }), chấm chạy lặp để xem thử. Chỉnh tới đâu nhân vật đổi tới đó
   (ppRetween); ✓ Xong = 1 bước undo cho mọi keyframe đã đổi, Huỷ = về như cũ. Dữ liệu và hàm đổi ease → t ở keyframes.js (easeFn). */
const EC_PRESETS = [['linear', '➖', 'Đều'], ['out', '🛬', 'Chậm dần'], ['in', '🛫', 'Nhanh dần'], ['inout', '〰', 'Mềm 2 đầu'], ['bounce', '🏀', 'Nảy'], ['back', '↩', 'Vượt rồi lùi']];
// starting handles when a named ease is turned into a curve the user can drag
const EC_BEZ = { linear: [1 / 3, 1 / 3, 2 / 3, 2 / 3], in: [0.42, 0, 1, 1], out: [0, 0, 0.58, 1], inout: [0.42, 0, 0.58, 1], back: [0.34, 1.56, 0.64, 1], bounce: [0.42, 0, 0.58, 1], hold: [0.42, 0, 0.58, 1] };
const EC_Y0 = -0.45, EC_Y1 = 1.45;   // the box shows progress from -45 % to 145 % so overshoot handles stay on screen
let EC = null;
const ecMulti = () => lyrRoots().length > 1;
const ecRid = () => lgSelRoot() || (ppRoots()[0] && ppRoots()[0].id) || null;
const ecGet = (f, rid) => ecMulti() ? ppLayerEase(f, rid) : (f.ppEase || 'inout');
function ecSet(f, rid, e) { if (ecMulti()) ppLayerSetEase(f, rid, e); else { f.ppEase = e; delete f.ppE; } }
// the ease the picker shows: this keyframe's own, or (on an auto frame) the one of the segment it sits in
function ecShown(f, isKey) {
  const rid = lgSelRoot(); let A = f;
  if (!isKey) { const r = ecRid(), seg = r && lgSegAt(r, S.cur); if (seg) A = S.frames[seg[0]]; }
  return rid ? ppLayerEase(A, rid) : (A.ppEase || 'inout');
}
const ecName = e => easeCurve(e) ? '📈 Tự chỉnh' : (EASE_LABEL[EASE_ALIAS[e] || e] || EASE_LABEL.inout);
// the keyframes whose "to the next keyframe" ease is edited: the segment holding the current frame, or ☑ chosen keyframes
function ecTargets(all) {
  const rid = ecRid(); if (!rid) return { rid, idx: [] };
  if (all) return { rid, idx: mselIdx().filter(i => ppLayerKey(S.frames[i], rid)) };
  const seg = lgSegAt(rid, S.cur); if (seg) return { rid, idx: [seg[0]], seg };
  return { rid, idx: ppLayerKey(curFrame(), rid) ? [S.cur] : [] };
}
function ecOpen() {
  if (!S.pp || !ppRoots().length) { toast('Chưa có nhân vật để chỉnh tốc độ'); return; }
  if (playing) stopPlay();
  const T = ecTargets(false);
  if (!T.idx.length) { toast('Frame này chưa nằm giữa 2 keyframe của layer đang chọn'); return; }
  const A = S.frames[T.idx[0]], e0 = ecGet(A, T.rid);
  EC = { rid: T.rid, idx: T.idx.slice(), seg: T.seg, before: new Map(), e: e0, c: easeCurve(e0) ? e0.c.slice() : (EC_BEZ[EASE_ALIAS[e0] || e0] || EC_BEZ.inout).slice(), t0: performance.now(), raf: 0, drag: -1, dirty: false };
  for (const i of EC.idx) EC.before.set(i, ppState(S.frames[i]));
  ecBuild(); ecDraw(); EC.raf = requestAnimationFrame(ecTick);
}
function ecBuild() {
  const el = document.createElement('div'); el.id = 'ecWrap'; el.className = 'ov';
  const seg = EC.seg ? `frame ${EC.seg[0] + 1} → ${EC.seg[1] + 1}` : `từ frame ${S.cur + 1}`;
  const nSel = ecTargets(true).idx.length;
  el.innerHTML = `<div class="ecSheet" role="dialog" aria-label="Tự chỉnh tốc độ">
  <div class="ecHead"><b>📈 Tự chỉnh tốc độ</b><span class="lbl">${seg}${ecMulti() ? ' · layer đang chọn' : ''}</span></div>
  <div class="ecPre">${EC_PRESETS.map(([k, ic, n]) => `<button class="chip ecP" data-ec="${k}"><span>${ic}</span>${n}</button>`).join('')}</div>
  <div class="ecMid"><div class="ecBox"><canvas id="ecCv"></canvas><div class="ecH" data-h="0"></div><div class="ecH" data-h="1"></div></div>
    <div class="ecSide"><p class="lbl" id="ecHint">Kéo 2 chấm tròn để đổi tốc độ. Đường dốc = nhanh, đường bằng = chậm.</p>
      <div class="ecTrack"><div class="ecDot" id="ecDot"></div></div><p class="lbl" id="ecName"></p>
      <button class="chip" id="ecPlay">▶ Xem thử trên nhân vật</button></div></div>
  <div class="ecBtns"><button class="chip" id="ecAll" ${nSel > 1 ? '' : 'disabled'} title="Các keyframe đã ☑ chọn nhiều trên dòng frame">Dùng cho mọi keyframe đã chọn${nSel > 1 ? ` (${nSel})` : ''}</button><span style="flex:1"></span><button class="chip" id="ecCancel">Huỷ</button><button class="chip on" id="ecOk">✓ Xong</button></div></div>`;
  document.body.appendChild(el); EC.el = el;
  el.addEventListener('pointerdown', ev => { if (ev.target === el) { ev.preventDefault(); ecClose(true); } });
  el.querySelectorAll('[data-ec]').forEach(b => b.addEventListener('click', () => ecPick(b.dataset.ec)));
  el.querySelectorAll('.ecH').forEach(h => {
    h.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); try { h.setPointerCapture(ev.pointerId); } catch (e) { softFail('ease-curve:54', e); } EC.drag = +h.dataset.h; if (!easeCurve(EC.e)) ecSetE({ c: EC.c.slice() }); });
    h.addEventListener('pointermove', ev => { if (EC.drag !== +h.dataset.h) return; ecDragTo(ev); });
    const up = () => { if (EC) EC.drag = -1; }; h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  });
  el.querySelector('#ecAll').addEventListener('click', ecApplyAll);
  el.querySelector('#ecPlay').addEventListener('click', () => { const s = EC.seg; if (!s) return; if (playing) stopPlay(); playRangeOnce = [s[0], s[1]]; startPlay(); });
  el.querySelector('#ecPlay').disabled = !EC.seg;
  el.querySelector('#ecCancel').addEventListener('click', () => ecClose(false));
  el.querySelector('#ecOk').addEventListener('click', () => ecClose(true));
  EC.key = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); ecClose(false); } };
  document.addEventListener('keydown', EC.key, true);
  const cv = el.querySelector('#ecCv'), r = cv.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); EC.cv = cv; EC.d = d;
}
// curve box: x 0..1 left → right, progress EC_Y0..EC_Y1 bottom → top; P = padding in css px so the 40 px handles fit
const EC_P = 22;
function ecMap(x, y) { const r = EC.cv.getBoundingClientRect(), w = r.width - 2 * EC_P, h = r.height - 2 * EC_P; return { x: EC_P + x * w, y: EC_P + (EC_Y1 - y) / (EC_Y1 - EC_Y0) * h }; }
function ecUnmap(px, py) { const r = EC.cv.getBoundingClientRect(), w = r.width - 2 * EC_P, h = r.height - 2 * EC_P; return { x: (px - r.left - EC_P) / w, y: EC_Y1 - (py - r.top - EC_P) / h * (EC_Y1 - EC_Y0) }; }
function ecDragTo(ev) {
  const p = ecUnmap(ev.clientX, ev.clientY), k = EC.drag * 2;
  let x = clamp(p.x, 0, 1), y = clamp(p.y, EC_Y0, EC_Y1);
  if (Math.abs(x - Math.round(x * 4) / 4) < 0.02) x = Math.round(x * 4) / 4;   // light snap to quarters
  if (Math.abs(y - Math.round(y * 4) / 4) < 0.02) y = Math.round(y * 4) / 4;
  const c = EC.c.slice(); c[k] = +x.toFixed(3); c[k + 1] = +y.toFixed(3); ecSetE({ c });
}
function ecPick(k) { ecSetE(k); EC.c = (EC_BEZ[k] || EC_BEZ.inout).slice(); ecDraw(); }
// live: write the ease into the target keyframes now (no undo step yet) and re-tween so the character changes as you drag
function ecSetE(e) {
  EC.e = e; if (easeCurve(e)) EC.c = e.c.slice(); EC.dirty = true;
  for (const i of EC.idx) ecSet(S.frames[i], EC.rid, easeCurve(e) ? { c: e.c.slice() } : e);
  if (!EC.rt) EC.rt = requestAnimationFrame(() => { if (!EC) return; EC.rt = 0; ppRetween(); requestRender(); });
  ecDraw();
}
function ecApplyAll() {
  const T = ecTargets(true); if (T.idx.length < 2) return;
  for (const i of T.idx) if (!EC.before.has(i)) { EC.before.set(i, ppState(S.frames[i])); EC.idx.push(i); }
  ecSetE(EC.e); toast(`Đã dùng cho ${T.idx.length} keyframe`, 1600);
}
function ecDraw() {
  if (!EC || !EC.cv) return;
  const cv = EC.cv, x = cv.getContext('2d'), d = EC.d, r = cv.getBoundingClientRect(), fn = easeFn(EC.e), cur = easeCurve(EC.e);
  x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, r.width, r.height);
  const o = ecMap(0, 0), e1 = ecMap(1, 1);
  x.fillStyle = '#ffffff0c'; x.fillRect(o.x, e1.y, e1.x - o.x, o.y - e1.y);
  x.strokeStyle = '#ffffff22'; x.lineWidth = 1; x.beginPath();
  for (let k = 1; k < 4; k++) { const a = ecMap(k / 4, EC_Y0), b = ecMap(k / 4, EC_Y1), c = ecMap(0, k / 4), dd = ecMap(1, k / 4); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.moveTo(c.x, c.y); x.lineTo(dd.x, dd.y); }
  x.stroke(); x.strokeStyle = '#ffffff55'; x.strokeRect(o.x, e1.y, e1.x - o.x, o.y - e1.y);
  if (cur) {   // handle arms
    const h0 = ecMap(EC.c[0], EC.c[1]), h1 = ecMap(EC.c[2], EC.c[3]);
    x.strokeStyle = '#ffb02e'; x.lineWidth = 2; x.beginPath(); x.moveTo(o.x, o.y); x.lineTo(h0.x, h0.y); x.moveTo(e1.x, e1.y); x.lineTo(h1.x, h1.y); x.stroke();
  }
  x.strokeStyle = '#7cf'; x.lineWidth = 3.5; x.lineJoin = 'round'; x.beginPath();
  for (let k = 0; k <= 120; k++) { const t = k / 120, p = ecMap(t, fn(t)); if (k) x.lineTo(p.x, p.y); else x.moveTo(p.x, p.y); }
  x.stroke();
  EC.el.querySelectorAll('.ecH').forEach(h => { const k = +h.dataset.h * 2, p = ecMap(EC.c[k], EC.c[k + 1]); h.style.left = p.x + 'px'; h.style.top = p.y + 'px'; h.classList.toggle('off', !cur); });
  EC.el.querySelectorAll('[data-ec]').forEach(b => b.classList.toggle('on', !cur && easeSame(b.dataset.ec, EC.e)));
  EC.el.querySelector('#ecName').textContent = cur ? '📈 Đường tự chỉnh' : ecName(EC.e);
}
// the preview dot runs along a track with the chosen speed: 1.2 s move, 0.4 s rest, loop
function ecTick(now) {
  if (!EC) return;
  const L = 1.6, u = ((now - EC.t0) / 1000) % L, t = Math.min(1, u / 1.2), v = easeFn(EC.e)(t), dot = EC.el.querySelector('#ecDot');
  if (dot) dot.style.left = `calc(${(v * 100).toFixed(2)}% - 14px)`;
  if (EC.cv) {   // dot on the curve
    const p = ecMap(t, v), x = EC.cv.getContext('2d'); ecDraw(); x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x, p.y, 6, 0, 7); x.fill();
  }
  EC.raf = requestAnimationFrame(ecTick);
}
function ecClose(keep) {
  if (!EC) return; const E = EC; EC = null;
  cancelAnimationFrame(E.raf); if (E.rt) cancelAnimationFrame(E.rt);
  document.removeEventListener('keydown', E.key, true); E.el.remove();
  if (playing) stopPlay();
  if (!keep || !E.dirty) { if (E.dirty) { for (const [i, st] of E.before) ppSetState(S.frames[i], st); ppRetween(); } ppSyncBar(); requestRender(); return; }
  const entries = [];
  for (const [i, st] of E.before) { const f = S.frames[i], after = ppState(f); if (JSON.stringify(after) !== JSON.stringify(st)) { entries.push(ppEntry(f, st, after)); markEdited(f); } }
  if (entries.length) pushEntry(entries.length === 1 ? entries[0] : { multi: entries });
  ppRetween(); ppSyncBar(); updateFrameUI(); requestRender(); lgSync(true);
  toast(`Tốc độ: ${ecName(E.e)}${entries.length > 1 ? ` · ${entries.length} keyframe` : ''}`, 1600);
}
// the ease pickers (bảng Ghép + Dòng layer) show a curve as "📈 Tự chỉnh" and open the sheet from that option
function ecPickerSync(sel, e) {
  if (!sel) return; const cur = easeCurve(e);
  let o = sel.querySelector('option[value="curve"]');
  if (!o) { o = document.createElement('option'); o.value = 'curve'; sel.appendChild(o); }
  o.textContent = cur ? '📈 Tự chỉnh (đường cong)' : '📈 Tự chỉnh…';
  if (cur) sel.value = 'curve';
}
$('#ecOpen').addEventListener('click', ecOpen);
$('#lgEcOpen').addEventListener('click', ecOpen);
