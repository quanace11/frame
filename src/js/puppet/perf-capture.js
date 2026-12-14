/* ===== 🎬 Diễn trực tiếp (thu chuyển động khi đang phát, kiểu Character Animator) =====
   Nút ⏺ `#pcRecBtn` cạnh ▶ Phát (chỉ hiện khi đang Ghép + chọn nhân vật) → đếm 3-2-1 → phim chạy theo đồng hồ thật
   kèm âm thanh (`playAudioFrom`), người dùng kéo tay/đầu/cả người bằng ngón tay (nhiều ngón cùng lúc được):
   mảnh gốc = dời, mảnh khác = `ppIKDrag` như lúc kéo thường (trên frame giả `PC.ff`, không sửa frame thật).
   Mảnh đã chạm giữ chỗ khi thả tay; mảnh chưa chạm chạy theo keyframe đang có (nên thu nhiều lượt chồng nhau được).
   Mỗi khung hình ghi mẫu {t, r | dx, dy} cho mảnh đã chạm (`PC.smp`). ⏹ / hết 30 s / Esc = dừng → hộp
   Giữ · Thu lại · Bỏ + thanh Làm mượt (`PC_SM` = sai số Ramer–Douglas–Peucker) + xem thử nhỏ chạy ngay.
   ✓ Giữ (`pcApply`) = 1 bước undo (`ppSnapStep`): giá trị mỗi frame = nội suy mẫu ở đầu frame, RDP giữ ít keyframe,
   frame giữa = đường thẳng giữa các key (ease 'linear' của layer); thu quá cuối phim thì thêm frame (`frameCopyOf`).
   Chỉ ghi các mảnh đã chạm; mảnh khác của layer đổi trong đoạn thì mọi frame trong đoạn thành keyframe để giữ y nguyên. */
let PC = null;   // {rid, a, T, t0, ff, cur: {id: {r}|{dx,dy}}, smp: {id: [{t, ...}]}, drags: Map, raf, tf}
const PC_MAX = 30, PC_SM = [['Giữ nguyên', 0.3], ['Ít', 1.5], ['Vừa', 4], ['Nhiều', 9]];
function pcOn() { return !!(PC && PC.ff); }
const pcRoot = () => { const s = ppPart(ppSel); return s ? ppPart(ppCharOf(s) || s.id) : null; };
function pcSync() { const b = $('#pcRecBtn'); if (b) b.hidden = !(S.tool === 'puppet' && pcRoot()) && !PC; }
const pcFilmEnd = T => T[T.length - 1] + S.frames[S.frames.length - 1].dur / 1000;
// đầu frame chứa thời điểm t (giây)
function pcIdx(T, t) { let i = 0; while (i < T.length - 1 && T[i + 1] <= t + 1e-6) i++; return i; }
function pcOverlay(txt) {
  let o = $('#pcOv'); if (!o) { o = document.createElement('div'); o.id = 'pcOv'; document.body.appendChild(o); }
  o.textContent = txt; o.hidden = !txt;
}
function pcBar(on) {
  let b = $('#pcBar');
  if (!b) { b = document.createElement('div'); b.id = 'pcBar'; b.innerHTML = '<span id="pcTime">⏺ 0.0 s</span><span class="lbl">Kéo tay, đầu hoặc cả người</span><button class="chip" id="pcStop">⏹ Dừng</button>'; document.body.appendChild(b); b.querySelector('#pcStop').addEventListener('click', () => pcStop()); }
  b.hidden = !on;
}
async function pcStart() {
  const r = pcRoot(); if (!r) { toast('Chạm chọn nhân vật trước (công cụ Ghép)'); return; }
  if (playing) stopPlay(); if (PC) return;
  const a = S.cur; PC = { rid: r.id, a, cd: true };
  for (const n of ['3', '2', '1']) { pcOverlay(n); await new Promise(res => setTimeout(res, 650)); if (!PC) { pcOverlay(''); return; } }
  pcOverlay('');
  const f = S.frames[a]; await ensureLoaded(f);
  Object.assign(PC, { cd: false, T: frameStartTimes().slice(0, -1), t0: performance.now(), ff: { pp: {}, lip: f.lip }, cur: {}, smp: {}, drags: new Map(), tf: 0 });
  PC.tf = PC.T[a]; pcFrame(a);
  pcBar(true); $('#app').classList.add('pcRec'); pcSync();
  playAudioFrom(a);
  PC.raf = requestAnimationFrame(pcTick);
}
// frame giả: tư thế của frame i (bản chép riêng từng mảnh, IK sửa được) + mảnh đã chạm giữ giá trị đang kéo
function pcFrame(i) {
  const f = S.frames[i], P = {};
  for (const id in (f.pp || {})) P[id] = { ...f.pp[id] };
  for (const id in PC.cur) P[id] = { ...(P[id] || {}), ...PC.cur[id] };
  PC.ff = { pp: P, lip: f.lip }; PC.i = i;
}
function pcTick() {
  if (!pcOn()) return;
  const T = PC.T, tf = T[PC.a] + (performance.now() - PC.t0) / 1000, end = pcFilmEnd(T);
  PC.tf = tf;
  const i = tf < end ? pcIdx(T, tf) : S.frames.length - 1;
  if (i !== S.cur) { S.cur = i; const f = S.frames[i]; ensureLoaded(f).then(() => requestRender()); scrubDraw(); tpSync(); }
  pcFrame(i);
  for (const id in PC.cur) (PC.smp[id] = PC.smp[id] || []).push({ t: tf, ...PC.cur[id] });
  const tm = $('#pcTime'); if (tm) tm.textContent = `⏺ ${(tf - T[PC.a]).toFixed(1)} s`;
  requestRender();
  if (tf - T[PC.a] >= PC_MAX) { pcStop(); return; }
  PC.raf = requestAnimationFrame(pcTick);
}
// kéo trong lúc thu (bắt trước input.js)
function pcDown(e) {
  if (!pcOn()) return;
  e.preventDefault(); e.stopPropagation();
  const pt = toDoc(e, view.getBoundingClientRect()), P = ppPoseFor0(PC.ff), hit = ppHit(pt, P);
  if (!hit || (ppCharOf(hit) || hit.id) !== PC.rid) return;
  try { view.setPointerCapture(e.pointerId); } catch (er) { /* synthetic */ }
  PC.drags.set(e.pointerId, { p: hit, x: pt.x, y: pt.y });
}
function pcMove(e) {
  const d = PC && PC.drags && PC.drags.get(e.pointerId); if (!d) return;
  e.preventDefault(); e.stopPropagation();
  const pt = toDoc(e, view.getBoundingClientRect());
  if (!d.p.parent || !ppPart(d.p.parent)) {   // mảnh gốc: dời cả người
    const q = PC.ff.pp[d.p.id] = { ...(PC.ff.pp[d.p.id] || {}) }; q.dx = (q.dx || 0) + pt.x - d.x; q.dy = (q.dy || 0) + pt.y - d.y;
    PC.cur[d.p.id] = { ...(PC.cur[d.p.id] || {}), dx: q.dx, dy: q.dy };
  } else {
    ppIKDrag(d.p, pt, PC.ff);
    const up = LOWER[d.p.role] && ppPart(d.p.parent);
    for (const p of [d.p, up]) if (p && PC.ff.pp[p.id]) PC.cur[p.id] = { ...(PC.cur[p.id] || {}), r: PC.ff.pp[p.id].r || 0 };
  }
  d.x = pt.x; d.y = pt.y; requestRender();
}
function pcUp(e) { if (PC && PC.drags && PC.drags.delete(e.pointerId)) { e.preventDefault(); e.stopPropagation(); } }
window.addEventListener('pointerdown', e => { if (pcOn() && view.contains(e.target)) pcDown(e); }, true);
window.addEventListener('pointermove', e => { if (pcOn()) pcMove(e); }, true);
window.addEventListener('pointerup', pcUp, true);
window.addEventListener('pointercancel', pcUp, true);
window.addEventListener('keydown', e => { if (PC && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pcStop(); } }, true);
async function pcStop() {
  if (!PC) return;
  if (PC.cd) { PC = null; pcOverlay(''); pcSync(); return; }
  cancelAnimationFrame(PC.raf); playStopAudio(); playStopAudio = () => {};
  const take = { rid: PC.rid, a: PC.a, T: PC.T, smp: PC.smp, t1: PC.tf };
  PC = null; pcBar(false); $('#app').classList.remove('pcRec'); pcSync();
  await selectFrame(take.a);
  if (!Object.keys(take.smp).length) { toast('🎬 Chưa kéo mảnh nào nên không có gì được ghi'); return; }
  await pcReview(take);
}
// RDP trên dãy số v[0..n-1] (trục x = số frame): chỉ số được giữ
function pcRdp(v, eps) {
  const keep = new Set([0, v.length - 1]);
  const go = (a, b) => {
    if (b - a < 2) return; let m = -1, dm = eps;
    for (let k = a + 1; k < b; k++) { const y = v[a] + (v[b] - v[a]) * (k - a) / (b - a), d = Math.abs(v[k] - y); if (d > dm) { dm = d; m = k; } }
    if (m >= 0) { keep.add(m); go(a, m); go(m, b); }
  };
  go(0, v.length - 1); return keep;
}
// giá trị mẫu ở thời điểm t (nội suy thẳng), null = trước lần chạm đầu
function pcSampleAt(arr, t, ch) {
  if (!arr.length || t < arr[0].t - 1e-6 || arr[0][ch] == null) return null;
  let k = 0; while (k < arr.length - 1 && arr[k + 1].t <= t) k++;
  const A = arr[k], B = arr[k + 1]; if (!B || B[ch] == null) return A[ch];
  return A[ch] + (B[ch] - A[ch]) * clamp((t - A.t) / Math.max(1e-6, B.t - A.t), 0, 1);
}
// kết quả 1 lượt thu ở mức mượt lv: frame a..e (e có thể quá cuối phim = frame sẽ thêm), giá trị mỗi frame, keyframe
function pcResult(take, lv) {
  const step = fpsMs() / 1000, T = take.T.slice(), n0 = S.frames.length, end = pcFilmEnd(T);
  let extra = 0; while (end + extra * step < take.t1 - step * 0.5 && extra < 600) { T.push(end + extra * step); extra++; }
  const a = take.a, e = Math.max(a, pcIdx(T, take.t1)), eps = PC_SM[clamp(lv, 0, PC_SM.length - 1)][1];
  const base = k => (S.frames[Math.min(k, n0 - 1)].pp || {});
  const vals = {}, keys = new Set([0, e - a]);
  for (const id in take.smp) for (const ch of ['r', 'dx', 'dy']) {
    if (take.smp[id][0][ch] == null) continue;
    const v = []; for (let k = a; k <= e; k++) { const s = pcSampleAt(take.smp[id], T[k] + 1e-4, ch); v.push(s == null ? ((base(k)[id] || {})[ch] || 0) : s); }
    const kp = pcRdp(v, ch === 'r' ? eps : eps * Math.max(W, H) / 360);
    kp.forEach(x => keys.add(x));
    vals[id + '.' + ch] = { id, ch, v, kp: [...kp].sort((x, y) => x - y) };
  }
  // giá trị đã làm mượt = đường thẳng giữa các điểm RDP của chính kênh đó
  for (const k in vals) { const o = vals[k], s = o.v.slice(); for (let j = 0; j < o.kp.length - 1; j++) { const x0 = o.kp[j], x1 = o.kp[j + 1]; for (let x = x0 + 1; x < x1; x++) s[x] = o.v[x0] + (o.v[x1] - o.v[x0]) * (x - x0) / (x1 - x0); } o.s = s; }
  return { a, e, extra, T, vals, keys: [...keys].sort((x, y) => x - y).map(x => x + a) };
}
const pcPose = (res, k) => { const P = {}; const b = S.frames[Math.min(k, S.frames.length - 1)].pp || {}; for (const id in b) P[id] = { ...b[id] }; for (const key in res.vals) { const o = res.vals[key]; (P[o.id] = P[o.id] || {})[o.ch] = o.s[k - res.a]; } return P; };
async function pcApply(take, lv) {
  const res = pcResult(take, lv), rid = take.rid, mine = new Set(S.pp.parts.filter(p => (ppCharOf(p) || p.id) === rid).map(p => p.id));
  const touched = new Set(Object.values(res.vals).map(o => o.id)), sig = f => JSON.stringify([...mine].filter(id => !touched.has(id)).map(id => (f.pp || {})[id] || null));
  await ppSnapStep(async () => {
    const added = [];
    if (res.extra) { const last = S.frames[S.frames.length - 1]; for (let k = 0; k < res.extra; k++) { const f = frameCopyOf(last); f.dur = Math.round(fpsMs()); added.push(f); } S.frames.push(...added); loaded.push(...added); }
    const s0 = sig(S.frames[res.a]), dense = S.frames.slice(res.a, res.e + 1).some(f => sig(f) !== s0), keys = new Set(res.keys);
    for (let k = res.a; k <= res.e; k++) {
      const f = S.frames[k], P = pcPose(res, k), key = dense || keys.has(k);
      f.pp = { ...(f.pp || {}) }; for (const id of touched) f.pp[id] = P[id];
      ppLayerSetKey(f, rid, key);
      if (key && k < res.e) ppLayerSetEase(f, rid, 'linear');
      f.ver++; queueThumbFor(f);
    }
    return { addedFrames: added };
  });
  playRangeOnce = [res.a, res.e]; startPlay();
  toast(`🎬 Đã ghi ${res.e - res.a + 1} frame, ${res.keys.length} keyframe — ↶ để bỏ cả lượt`, 3500);
}
async function pcReview(take) {
  let lv = 1, raf = 0, out = null;
  const f0 = S.frames[take.a], bg = bgOf(f0); if (bg) await ensureLoaded(bg);
  const pw = W >= H ? 280 : Math.round(260 * W / H), ph = Math.round(pw * H / W);
  await modal({ title: '🎬 Lượt diễn vừa thu',
    html: `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><canvas id="pcPrev" width="${pw * 2}" height="${ph * 2}" style="width:${pw}px;height:${ph}px;border-radius:10px;background:#fff;flex:none"></canvas>
<div style="flex:1;min-width:170px"><p class="lbl" style="margin-top:0">Xem thử đang chạy lặp. Kéo thanh để làm mượt hơn (ít keyframe hơn, bớt rung tay).</p>
<div class="mrow" style="gap:8px;align-items:center"><span class="lbl">〰 Làm mượt</span><input type="range" id="pcSm" min="0" max="${PC_SM.length - 1}" step="1" value="${lv}" style="flex:1;min-height:44px"><b id="pcSmL"></b></div>
<p class="lbl" id="pcInfo"></p></div></div>`,
    onOpen: ov => {
      const cv = ov.querySelector('#pcPrev'), cx = cv.getContext('2d'); let res = pcResult(take, lv); const t0 = performance.now();
      const info = () => { ov.querySelector('#pcSmL').textContent = PC_SM[lv][0]; ov.querySelector('#pcInfo').textContent = `${res.e - res.a + 1} frame (${(res.T[res.e] - res.T[res.a] + fpsMs() / 1000).toFixed(1)} s), giữ ${res.keys.length} keyframe` + (res.extra ? `, thêm ${res.extra} frame cuối phim` : ''); };
      info();
      ov.querySelector('#pcSm').addEventListener('input', e => { lv = +e.target.value; res = pcResult(take, lv); info(); });
      const tick = () => {
        if (!ov.isConnected) return;
        const len = res.T[res.e] - res.T[res.a] + fpsMs() / 1000, t = res.T[res.a] + ((performance.now() - t0) / 1000) % Math.max(0.1, len), k = clamp(pcIdx(res.T, t), res.a, res.e), f = S.frames[Math.min(k, S.frames.length - 1)];
        cx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H);
        if (bg && bg.canvas && S.showBg) cx.drawImage(bg.canvas, 0, 0);
        drawPuppet(cx, ppPoseFor0({ pp: pcPose(res, k), lip: f.lip }), { ...(f.lip || {}), mv: null, off: null });
        raf = requestAnimationFrame(tick);
      };
      tick();
    },
    buttons: [{ label: '🗑 Bỏ', value: null }, { label: '↺ Thu lại', value: null, action: () => { out = 'again'; } }, { label: '✓ Giữ', primary: true, value: null, action: () => { out = 'keep'; } }] });
  cancelAnimationFrame(raf);
  if (out === 'keep') await pcApply(take, lv);
  else if (out === 'again') pcStart();
  else toast('🎬 Đã bỏ lượt thu');
}
{ const b = $('#pcRecBtn'); if (b) b.addEventListener('click', () => (PC ? pcStop() : pcStart())); }
