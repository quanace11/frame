/* ===== 🪄 Nội suy thông minh (Frame VL G2) =====
   Nút #lgNi "🪄 Nội suy" trên Dòng layer, Menu → Nhân vật `smartib`, 🔎 → niDialog.
   Works on the segment(s) of the selected layer between 2 keyframes ◆: the one holding the frame on screen, or every
   segment that starts inside the ☑ selected frames. Instead of one ease for the whole body, each part gets its own
   progress curve niCurve(t):
     - 🔙 Lấy đà (ant): first NI_TA of the time the part goes the OTHER way by ant × its own change (pull the fist back
       before the punch, lean back before the lunge), then to the end pose;
     - 🎯 Vượt đà (ov): passes the end pose by ov × the change at NI_TB, then settles on it (smooth, no jerk at the key);
     - 🌀 Lệch nhịp (lag): a part starts lag × its depth in the layer's chain later (hips → body → shoulder → upper arm →
       forearm); rev = from the hands in to the body. Every part still arrives on the end keyframe;
     - ⏸ Giữ (hold): the first frames keep the start pose; 📏 Số hình (n): frames are added before the end key so the
       move has at least n in-betweens (other layers just tween over the longer time).
   The root's dx/dy follow the main ease only (the body does not jump back), its turn r follows the curve. Angles go the
   short way (lerpA / 📐 jlFold of ppLerpPose) and stay in the 📐 joint limits; 🦶 Giữ chân trụ keeps the lower foot
   where it is when it is at the same place on both keys (cnPlant of move-chain.js).
   The in-betweens are BAKED as keyframes of the layer (ease Đều), so each one can be edited by hand (and 〰 G3 paths
   drag them); their root pose carries `nib: 1`, the start key carries `ni = {o, e}` (the options + its old ease), all
   inside f.pp so undo / save / ZIP / frame copies carry it with no new field. Running again on the same segment first
   takes the old in-betweens out; ↺ Bỏ = in-betweens back to tweened frames, the old ease back. One undo step each. ===== */
const NI_KEY = 'fs-ni';
const NI_TA = 0.3, NI_TB = 0.8;
const NI_PRESETS = [
  ['punch', '🥊 Ra đòn', { e: 'in', ant: 0.2, ov: 0.08, lag: 0.12, rev: 0, hold: 0 }],
  ['nat', '🙋 Tự nhiên', { e: 'inout', ant: 0.08, ov: 0.04, lag: 0.08, rev: 0, hold: 0 }],
  ['heavy', '🪨 Nặng', { e: 'inout', ant: 0.14, ov: 0, lag: 0.05, rev: 0, hold: 1 }],
  ['soft', '🪶 Nhẹ nhàng', { e: 'inout', ant: 0, ov: 0.03, lag: 0.16, rev: 0, hold: 0 }],
  ['robot', '🤖 Đều', { e: 'linear', ant: 0, ov: 0, lag: 0, rev: 0, hold: 0 }]];
const NI_ANT = [[0, 'Không'], [0.1, 'Nhẹ'], [0.2, 'Vừa'], [0.32, 'Mạnh']];
const NI_OV = [[0, 'Không'], [0.04, 'Nhẹ'], [0.08, 'Vừa'], [0.15, 'Mạnh']];
const NI_LAG = [[0, 'Không'], [0.06, 'Ít'], [0.12, 'Vừa'], [0.2, 'Nhiều']];
const NI_EASE = [['inout', 'Mượt'], ['in', 'Nhanh dần'], ['out', 'Chậm dần'], ['linear', 'Đều']];
const NI_N = [0, 4, 6, 8, 12];
let NI_OUT = null;   // last run: { rid, segs: [{a, b}] } (frame indices after the run), for the tests
function niOpt() {
  let o = {}; try { o = JSON.parse(localStorage.getItem(NI_KEY) || '{}') || {}; } catch (e) { softFail('smart-tween.js:niOpt', e); }
  return niClean({ pre: 'punch', ...NI_PRESETS[0][2], n: 0, plant: 1, ...o });
}
function niOptSave(o) { try { localStorage.setItem(NI_KEY, JSON.stringify(niClean(o))); } catch (e) { softFail('smart-tween.js:niOptSave', e); } }
function niClean(o) {
  const num = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  return { pre: String(o.pre || ''), e: NI_EASE.some(x => x[0] === o.e) ? o.e : 'inout', ant: num(o.ant, 0, 0.5, 0), ov: num(o.ov, 0, 0.3, 0),
    lag: num(o.lag, 0, 0.3, 0), rev: o.rev ? 1 : 0, hold: Math.round(num(o.hold, 0, 6, 0)), n: Math.round(num(o.n, 0, 48, 0)), plant: o.plant ? 1 : 0 };
}
const niSm = u => u * u * (3 - 2 * u);
// progress of one part at time t (0…1): dips below 0 (🔙), overshoots 1 (🎯), always 0 at 0 and 1 at 1
function niCurve(t, o, E) {
  if (!(t > 0)) return 0; if (t >= 1) return 1;
  const a = o.ant || 0, v = o.ov || 0, ta = a > 0 ? NI_TA : 0, tb = v > 0 ? NI_TB : 1;
  if (t < ta) return -a * niSm(t / ta);
  if (t < tb) return -a + (1 + v + a) * E((t - ta) / (tb - ta));
  return 1 + v - v * niSm((t - tb) / (1 - tb));
}
// depth of each part in its layer (root 0), and the start time of each part with 🌀
function niDepths(rid) {
  const parts = lyrParts(rid), byId = new Map(parts.map(p => [p.id, p])), D = {};
  const dep = p => { let d = 0, q = p; while (q && q.parent && byId.has(q.parent) && d < 20) { q = byId.get(q.parent); d++; } return d; };
  for (const p of parts) D[p.id] = dep(p);
  return D;
}
function niStarts(rid, o) {
  const D = niDepths(rid), mx = Math.max(0, ...Object.values(D)), S0 = {};
  for (const id in D) S0[id] = Math.min(0.6, o.lag * (o.rev ? mx - D[id] : D[id]));
  return S0;
}
const niIsBaked = (f, rid) => !!(f.pp && f.pp[rid] && f.pp[rid].nib);
// the layer's own keyframes (not the baked in-betweens)
function niKeys(rid) { const k = []; S.frames.forEach((f, i) => { if (ppLayerKey(f, rid) && !niIsBaked(f, rid)) k.push(i); }); return k; }
// segments to work on: ☑ frames → every segment starting inside them, else the one holding the frame on screen
function niSegs(rid) {
  const k = niKeys(rid), out = []; if (k.length < 2) return out;
  if (mselOn && msel.size >= 2) {
    const idx = mselIdx(), lo = idx[0], hi = idx[idx.length - 1];
    for (let j = 0; j < k.length - 1; j++) if (k[j] >= lo && k[j] < hi) out.push({ a: k[j], b: k[j + 1] });
    return out;
  }
  let j = k.length - 2; while (j > 0 && k[j] > S.cur) j--;
  if (S.cur >= k[k.length - 1]) j = k.length - 2;
  out.push({ a: k[j], b: k[j + 1] }); return out;
}
const niSub = (f, rid) => { const o = {}; for (const p of lyrParts(rid)) if (f.pp && f.pp[p.id]) o[p.id] = ppClone(f.pp[p.id]); return o; };
// the pose of the layer at time t of the segment A → B (poses of this layer only)
function niPoseAt(rid, A, B, t, o, St) {
  const E = easeFn(o.e), out = {};
  for (const p of lyrParts(rid)) {
    const id = p.id; if (!A[id] && !B[id]) continue;
    const s = St[id] || 0, u = s >= 1 ? (t >= 1 ? 1 : 0) : Math.max(0, Math.min(1, (t - s) / (1 - s)));
    const q = ppLerpPose({ [id]: A[id] || {} }, { [id]: B[id] || {} }, niCurve(u, o, E))[id];
    if (id === rid) { const m = E(t), a = A[id] || {}, b = B[id] || {}; q.dx = lerp(a.dx || 0, b.dx || 0, m); q.dy = lerp(a.dy || 0, b.dy || 0, m); }
    q.sx = Math.max(0.05, q.sx); q.sy = Math.max(0.05, q.sy);
    if (!q.jx && !q.ws && jlHas(p)) q.r = jlClampR(p, q.r);   // 📐 the dip / overshoot never bends a joint past its limit
    out[id] = q;
  }
  return out;
}
// 🦶 the lower foot is (nearly) at the same place on both keys → plant it
function niPlantOk(rid, fa, A, fb, B) {
  const ta = cnFeet(rid, fa, A), tb = cnFeet(rid, fb, B), ks = Object.keys(ta).filter(k => tb[k]); if (!ks.length) return false;
  const low = ks.reduce((x, y) => (ta[y].y > ta[x].y ? y : x));
  return Math.hypot(ta[low].x - tb[low].x, ta[low].y - tb[low].y) <= 0.03 * cnH(rid);
}
// take the baked in-betweens of segment a…b out (inside the caller's undo step)
function niUnbake(rid, a, b) {
  const fa = S.frames[a];
  for (let i = a + 1; i < b; i++) {
    const f = S.frames[i]; if (!niIsBaked(f, rid)) continue;
    const q = { ...f.pp[rid] }; delete q.nib; f.pp = { ...f.pp, [rid]: q };
    ppLayerSetKey(f, rid, false); if (f.ppE) { const e = { ...f.ppE }; delete e[rid]; if (Object.keys(e).length) f.ppE = e; else delete f.ppE; }
    f.ver++; markEdited(f);
  }
  const ni = fa.pp && fa.pp[rid] && fa.pp[rid].ni;
  if (ni) { const q = { ...fa.pp[rid] }; delete q.ni; fa.pp = { ...fa.pp, [rid]: q }; ppLayerSetEase(fa, rid, ni.e || 'inout'); fa.ver++; markEdited(fa); }
}
// one segment: frames a…b → returns { a, b (new index), added }
async function niBake(rid, a, b, o) {
  niUnbake(rid, a, b);
  const added = [];
  if (o.n && b - a - 1 < o.n) {
    const src = S.frames[b - 1]; await ensureLoaded(src);
    for (let k = b - a - 1; k < o.n; k++) { const f = frameCopyOf(src, true); f.ppKey = false; delete f.ppK; delete f.ppE; delete f.cn; added.push(f); }
    S.frames.splice(b, 0, ...added); loaded.push(...added); b += added.length;
  }
  const fa = S.frames[a], fb = S.frames[b], A = niSub(fa, rid), B = niSub(fb, rid), St = niStarts(rid, o), L = b - a;
  const plant = o.plant && niPlantOk(rid, fa, A, fb, B), st = { foot: null, pin: null, ground: 0, h: cnH(rid) };
  if (plant) cnSupport(rid, fa, A, st);
  for (let i = a + 1; i < b; i++) {
    const k = i - a, t = k <= o.hold ? 0 : Math.max(0, (k - o.hold) / Math.max(1, L - o.hold));
    const Q = niPoseAt(rid, A, B, t, o, St);
    if (plant) cnPlant(rid, fa, Q, st);
    Q[rid] = { ...(Q[rid] || {}), nib: 1 };
    const f = S.frames[i]; ppSetCharPose(f, rid, Q, false); ppLayerSetEase(f, rid, 'linear'); markEdited(f);
  }
  const old = ppLayerEase(fa, rid), q = { ...(fa.pp[rid] || {}), ni: { o: niClean(o), e: old } };
  fa.pp = { ...fa.pp, [rid]: q }; ppLayerSetEase(fa, rid, 'linear'); fa.ver++; markEdited(fa);
  return { a, b, added };
}
async function niApply(o, opt = {}) {
  const rid = opt.rid || lgSelRoot(); if (!rid || !S.pp || !ppPart(rid)) { toast('Chạm chọn 1 layer nhân vật trước'); return false; }
  const segs = opt.segs || niSegs(rid); if (!segs.length) { toast('Layer cần ít nhất 2 keyframe ◆'); return false; }
  o = niClean(o); const out = [];
  await ppSnapStep(async () => {
    const addedFrames = [];
    for (const s of [...segs].sort((x, y) => y.a - x.a)) {   // from the last one: adding frames never moves an earlier segment
      const r = await niBake(rid, s.a, s.b, o); addedFrames.push(...r.added);
      const sh = r.b - s.b; for (const x of out) { x.a += sh; x.b += sh; }
      out.push({ a: r.a, b: r.b });
    }
    return { addedFrames };
  });
  out.sort((x, y) => x.a - y.a); NI_OUT = { rid, segs: out };
  lgSync(true);
  if (!opt.quiet) { playRangeOnce = [out[0].a, out[out.length - 1].b]; await startPlay(); toast(`🪄 Nội suy thông minh: ${out.length} đoạn`, 2200); }
  return true;
}
async function niRemove(opt = {}) {
  const rid = opt.rid || lgSelRoot(); if (!rid) return false;
  const segs = opt.segs || niSegs(rid); if (!segs.length) return false;
  await ppSnapStep(async () => { for (const s of segs) niUnbake(rid, s.a, s.b); });
  NI_OUT = null; lgSync(true); if (!opt.quiet) toast('↺ Đã bỏ nội suy thông minh (về tự chuyển thường)', 2200);
  return true;
}
// curves of the body / upper arm / hand for the dialog
function niDrawGraph(cv, o) {
  const ctx = cv.getContext('2d'), dpr = devicePixelRatio || 1, W = cv.clientWidth || 300, H = 120;
  cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const lo = -0.4, hi = 1.25, X = t => 8 + t * (W - 16), Y = v => H - 8 - (v - lo) / (hi - lo) * (H - 16), E = easeFn(o.e);
  ctx.strokeStyle = 'rgba(128,128,128,.4)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
  for (const v of [0, 1]) { ctx.beginPath(); ctx.moveTo(X(0), Y(v)); ctx.lineTo(X(1), Y(v)); ctx.stroke(); }
  ctx.setLineDash([]);
  const rows = [[0, '#7fb3ff', 'Thân'], [1, '#ffcf5a', 'Vai, đầu'], [2, '#ff7a7a', 'Cẳng tay, ống chân']];
  rows.forEach(([d, c, name], j) => {
    const s = Math.min(0.6, o.lag * (o.rev ? 2 - d : d));
    ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let k = 0; k <= 60; k++) { const t = k / 60, u = s >= 1 ? 0 : Math.max(0, Math.min(1, (t - s) / (1 - s))), v = niCurve(u, o, E); k ? ctx.lineTo(X(t), Y(v)) : ctx.moveTo(X(t), Y(v)); }
    ctx.stroke(); ctx.fillStyle = c; ctx.font = '11px sans-serif'; ctx.fillText(name, 12, 14 + j * 13);
  });
}
function niDialog() {
  const rid = lgSelRoot(); if (!rid || !S.pp) { toast('Chạm chọn 1 layer nhân vật trước (trên khung hoặc Dòng layer)'); return; }
  const segs = niSegs(rid); if (!segs.length) { toast('Layer này cần ít nhất 2 keyframe ◆'); return; }
  const had = S.frames[segs[0].a].pp && S.frames[segs[0].a].pp[rid] && S.frames[segs[0].a].pp[rid].ni;
  const O = had ? niClean({ ...niOpt(), ...had.o }) : niOpt();
  const nm = s => String(s).replace(/[<>&"]/g, '');
  const chips = (k, list, fmt) => `<span class="grp">${list.map(([v, t]) => `<button class="chip small" data-nik="${k}" data-niv="${v}">${fmt ? fmt(t) : t}</button>`).join('')}</span>`;
  const html = `<p class="lbl" id="niWhat"></p>
<div class="grp" id="niPre">${NI_PRESETS.map(([k, t]) => `<button class="chip" data-nipre="${k}">${t}</button>`).join('')}</div>
<canvas id="niGraph" style="width:100%;height:120px;display:block;margin:8px 0;border-radius:8px;background:var(--panel2)"></canvas>
<div class="set-row"><span>🔙 Lấy đà</span>${chips('ant', NI_ANT)}</div>
<div class="set-row"><span>🎯 Vượt đà</span>${chips('ov', NI_OV)}</div>
<div class="set-row"><span>🌀 Lệch nhịp</span>${chips('lag', NI_LAG)}</div>
<div class="set-row"><span>Thứ tự</span>${chips('rev', [[0, 'Thân → tay'], [1, 'Tay → thân']])}</div>
<div class="set-row"><span>Tốc độ</span>${chips('e', NI_EASE)}</div>
<div class="set-row"><span>⏸ Giữ dáng đầu</span>${chips('hold', [[0, '0'], [1, '1'], [2, '2'], [3, '3']], t => t + ' hình')}</div>
<div class="set-row"><span>📏 Số hình giữa ít nhất</span>${chips('n', NI_N.map(n => [n, n ? String(n) : 'Giữ nguyên']))}</div>
<label class="set-row"><span>🦶 Giữ chân trụ (khi chân đứng cùng chỗ ở 2 keyframe)</span><input type="checkbox" id="niPlant" ${O.plant ? 'checked' : ''}></label>
<p class="lbl">Các hình giữa thành keyframe ◆ nên sửa tay từng hình được (hoặc kéo 〰 Quỹ đạo). Thêm hình giữa làm phim dài thêm.</p>`;
  const btns = [{ label: 'Đóng', value: null }];
  if (had) btns.push({ label: '↺ Bỏ nội suy', cls: 'niOff', action: async () => { await niRemove({ rid }); } });
  btns.push({ label: '✓ Áp dụng', primary: true, cls: 'niGo', action: async () => { niOptSave(O); const ok = await niApply(O, { rid }); return ok ? undefined : false; } });
  modal({ title: '🪄 Nội suy thông minh', html, buttons: btns,
    onOpen: ov => {
      const cv = ov.querySelector('#niGraph');
      const sync = () => {
        const sg = niSegs(rid);
        ov.querySelector('#niWhat').innerHTML = `<b>${nm(lyrName(ppPart(rid)))}</b> · ${sg.length === 1 ? `keyframe ${sg[0].a + 1} → ${sg[0].b + 1}` : `${sg.length} đoạn trong frame ☑`}${NI_OUT && NI_OUT.rid === rid ? ' · đã nội suy ' + NI_OUT.segs.length + ' đoạn' : ''}`;
        ov.querySelectorAll('[data-nipre]').forEach(b => b.classList.toggle('on', b.dataset.nipre === O.pre));
        ov.querySelectorAll('[data-nik]').forEach(b => { const k = b.dataset.nik, v = k === 'e' ? b.dataset.niv : +b.dataset.niv; b.classList.toggle('on', O[k] === v); });
        niDrawGraph(cv, O);
      };
      ov.addEventListener('click', e => {
        const t = e.target.closest('[data-nipre],[data-nik]'); if (!t) return;
        if (t.dataset.nipre) { const p = NI_PRESETS.find(x => x[0] === t.dataset.nipre); if (p) Object.assign(O, p[2], { pre: p[0] }); }
        else { const k = t.dataset.nik; O[k] = k === 'e' ? t.dataset.niv : +t.dataset.niv; O.pre = ''; }
        sync();
      });
      ov.addEventListener('change', e => { if (e.target.id === 'niPlant') O.plant = e.target.checked ? 1 : 0; });
      requestAnimationFrame(sync);
    } });
}
$('#lgNi').addEventListener('click', niDialog);
