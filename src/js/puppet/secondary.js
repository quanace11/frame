/* ===== 🎐 Chuyển động phụ (Võ Lâm B3 + Frame VL E7): tóc, râu, tà áo, dây, hồ lô… lắc theo =====
   A piece (not the root) with `p.fol` swings behind the motion like 🌀 Lắc theo does for bones (bone-dyn.js), but for
   cut-out pieces: a damped spring on its rotation that lags when the piece it hangs on turns and swings when its joint
   speeds up or stops. `p.fol` = 1 Ít / 2 Vừa / 3 Nhiều (cũ) or, since E7, an object {k, lv, d, m, lo, hi}:
   k = kind (FOL_KINDS: tóc, râu, tà áo, dây, hồ lô → spring speed + damping), lv = 1..3, d = độ trễ ms (the push from the
   body reaches the piece d ms later), m = quán tính (how far the body's motion throws it), lo/hi = giới hạn xoay (degrees
   added to r, each side its own). On the ROOT, `p.fol = {off: 1}` turns the whole layer's secondary motion off (the drawn
   pose is the exact keyed pose again). All saved through ppPartMeta, so 🧍 Kho, ZIP, 📮 follow; a new object each change
   → undo tự động.
   Computed from FILM TIME and never stored: the last 1.2 s (+ delay) are replayed (dynPoseAt) at 30 steps a second, never
   further back than the start of the scene (f.scene), so a cut starts at rest and scrubbing back/forward gives the same
   pose (nothing accumulates). A jump of the hinge > FOL_JUMP × the short side of the frame (or a flip / > 120° turn of the
   parent in one step) restarts the spring there instead of jolting (E7 kinds only: the old 1/2/3 level keeps its old
   behaviour exactly).
   🔄 Nhân vật nhiều góc: only the angle on screen swings. When the angle changes, the matching piece in the new angle
   (its only piece of that kind, else the same name) takes over the swing (angle and speed as seen on screen) and measures the motion afresh, so hair neither jumps to
   rest nor is thrown by the stale poses of an angle that was hidden (folSwap).
   Only while ▶ Phát mượt / exporting (dynAt is set by ppLiveOver), so the frame being edited keeps the exact pose. */
const FOL_LV = [[1, 'Ít', 0.35], [2, 'Vừa', 0.65], [3, 'Nhiều', 1]];
// [k, tên, tần số Hz, tắt dần, giới hạn °, trễ ms, quán tính, từ khoá tên mảnh (không dấu)]
const FOL_KINDS = [
  ['hair', '💇 Tóc', 3.0, 0.2, 40, 40, 1, ['toc', 'hair', 'bim', 'duoi ngua', 'mai toc']],
  ['beard', '🧔 Râu', 3.6, 0.24, 30, 30, 0.8, ['rau', 'beard', 'ria']],
  ['cloth', '👘 Tà áo', 2.4, 0.28, 50, 60, 1.2, ['ta ao', 'vat ao', 'tay ao', 'ao choang', 'khan', 'cloth', 'sleeve', 'cape', 'scarf', 'vay']],
  ['rope', '🪢 Dây', 1.8, 0.12, 70, 80, 1.3, ['day', 'rope', 'tua', 'dai', 'ribbon', 'string']],
  ['gourd', '🍐 Hồ lô', 1.4, 0.1, 35, 0, 1.6, ['ho lo', 'gourd', 'bau', 'tui', 'chuong']],
];
const FOL_JUMP = 0.3;
let folMemo = null;   // {key, off} the last result (export / a still preview draws the same instant several times)
const folKind = k => FOL_KINDS.find(x => x[0] === k) || null;
const folK = p => { const v = p && p.fol && (typeof p.fol === 'object' ? FOL_LV.find(x => x[0] === (p.fol.lv || 2)) : FOL_LV.find(x => x[0] === p.fol)); return v && !(p.fol.off) ? v[2] : 0; };
// spring settings of a piece, null = no secondary motion
function folCfg(p) {
  const v = p && p.fol; if (!v || !p.parent) return null;
  if (typeof v !== 'object') {   // old level: exactly as before E7
    const k = folK(p); if (!k) return null;
    const lim = 25 + 35 * k; return { f: 4.2 - 2.8 * k, z: 0.18 + 0.12 * (1 - k), lo: -lim, hi: lim, d: 0, m: 1, old: 1 };
  }
  if (v.off) return null;
  if (!folKind(v.k)) return folCfg({ parent: p.parent, fol: clamp(v.lv || 2, 1, 3) });
  const K = folKind(v.k), lv = clamp(v.lv || 2, 1, 3);
  const fs = [1.2, 1, 0.82][lv - 1], ms = [0.6, 1, 1.5][lv - 1];
  const lim = K[4] * [0.75, 1, 1.3][lv - 1];
  return { f: K[2] * fs, z: K[3], lo: v.lo != null ? -Math.abs(v.lo) : -lim, hi: v.hi != null ? Math.abs(v.hi) : lim,
    d: clamp(v.d != null ? v.d : K[5], 0, 500), m: clamp((v.m != null ? v.m : K[6]) * ms, 0, 4) };
}
const folRootOff = p => { const r = p && ppPart(ppCharOf(p)); return !!(r && r.fol && r.fol.off); };
const folParts = () => (S.pp ? S.pp.parts.filter(p => p.parent && folCfg(p) && !folRootOff(p)) : []);
const folAng = M => Math.atan2(M[1], M[0]) / DEG;
const folFlip = M => (M[0] * M[3] - M[1] * M[2] < 0 ? -1 : 1);
// film time of frame w.i + w.tIn and the start of its scene
function folTimes(w) {
  let t = 0, tS = 0;
  for (let k = 0; k < w.i; k++) { const f = S.frames[k], d = Number(f && f.dur); if (k === 0 || (f && f.scene)) tS = t; t += Math.max(1, Number.isFinite(d) ? d : 1) / 1000; }
  if (w.i === 0 || S.frames[w.i].scene) tS = t;
  return { T: t + Math.max(0, w.tIn), tS };
}
// 🔄 nhóm góc: {id mảnh: {root, key}}, key giống nhau = cùng 1 món ở mọi góc: góc chỉ có 1 mảnh loại đó (1 mảnh tóc) thì theo loại,
// nhiều mảnh thì theo tên, không tên thì vai trò. Nhân vật 1 góc không có trong bảng
function folSwap(ps) {
  const out = {}, rootOf = p => ppPart(ppCharOf(p)), kind = p => (p.fol && p.fol.k) || '';
  for (const p of ps) { const r = rootOf(p); if (!r || !r.vw || !r.vw.g) continue; const one = kind(p) && ps.filter(q => rootOf(q) === r && kind(q) === kind(p)).length === 1, n = one ? '#' + kind(p) : libNorm(p.name || '').trim() || p.role; if (n) out[p.id] = { root: r.id, key: r.vw.g + '|' + n }; } return out;
}
// {partId: degrees added to r} at frame w.i + w.tIn s
function folOffsets(w) {
  const ps = folParts();
  // G2: a playback cursor can be incomplete for a moment while seeking / cancelling an export: no secondary motion then
  if (!ps.length || !w || !Number.isInteger(w.i) || w.i < 0 || !S.frames[w.i] || !Number.isFinite(Number(w.tIn))) return null;
  const { T, tS } = folTimes({ i: w.i, tIn: Number(w.tIn) }), cfg = {}; for (const p of ps) cfg[p.id] = folCfg(p);
  if (!Number.isFinite(T)) return null;
  // frame versions in the key, so editing a pose at the same film time never reuses stale spring offsets
  const rev = S.frames.map(f => (f && f.ver) || 0).join('.');
  const key = T.toFixed(4) + '|' + tS.toFixed(4) + '|' + rev + '|' + ps.map(p => p.id + JSON.stringify(cfg[p.id])).join(',');
  if (folMemo && folMemo.key === key) return folMemo.off;
  const dt = 1 / 30, dMax = Math.max(0, ...ps.map(p => cfg[p.id].d)) / 1000, N = 36 + Math.ceil(dMax / dt), st = {};
  const jump = FOL_JUMP * Math.min(W, H), swap = folSwap(ps), carry = {};
  for (const p of ps) st[p.id] = { off: 0, v: 0, tg: null, tv: null, h: null, hv: null, fl: 0, buf: [] };
  for (let s = Math.min(N, Math.floor((T - tS) / dt + 1e-6)); s >= 0; s--) {
    const lip = S.frames[zcIdx(Math.max(0, T - s * dt)).i].lip, hid = (lip && lip.off) || {};
    const P0 = dynPoseAt(T - s * dt); if (!P0 || typeof P0 !== 'object') continue;
    const P = { ...P0 }; for (const p of ps) { const q = P[p.id] || {}; P[p.id] = { ...q, r: (q.r || 0) + st[p.id].off }; }
    const M = ppMats(P); if (!M) continue;
    for (const p of ps) {
      const o = st[p.id], c = cfg[p.id], PM = M[p.parent], MM = M[p.id], sw = swap[p.id]; if (!PM || !MM) continue;
      if (sw && hid[sw.root]) { o.tg = null; o.away = 1; o.off = o.v = 0; o.buf.length = 0; continue; }
      const flip = folFlip(PM), tg = flip * folAng(PM), h = mApply(MM, p.px, p.py);
      if (!Number.isFinite(tg) || !Number.isFinite(h.x) || !Number.isFinite(h.y)) continue;
      const tip = p.tip || { x: p.px, y: p.py + 40 }, e = mApply(MM, tip.x, tip.y), len = Math.max(8, Math.hypot(e.x - h.x, e.y - h.y));
      // first sample, a teleport or a flip: (re)start the drive here, keep the swing already going
      if (o.tg == null || (!c.old && (flip !== o.fl || Math.hypot(h.x - o.h.x, h.y - o.h.y) > jump || Math.abs(skDegWrap(tg - o.tg)) > 120))) {
        if (o.away && carry[sw.key]) { o.off = clamp(carry[sw.key].off * flip, c.lo, c.hi); o.v = carry[sw.key].v * flip; }
        o.away = 0; o.tg = tg; o.h = h; o.fl = flip; o.tv = null; o.hv = null; continue;
      }
      const tv = skDegWrap(tg - o.tg) / dt, hv = { x: (h.x - o.h.x) / dt, y: (h.y - o.h.y) / dt };
      let drive = 0;
      if (o.tv != null) {
        const ta = (tv - o.tv) / dt, ha = { x: (hv.x - o.hv.x) / dt, y: (hv.y - o.hv.y) / dt }, dir = Math.atan2(e.y - h.y, e.x - h.x);
        const perp = ha.x * -Math.sin(dir) + ha.y * Math.cos(dir);
        drive = (-ta - 0.4 * flip * perp / len / DEG) * c.m;
      }
      // độ trễ: the push of d ms ago
      o.buf.push(Number.isFinite(drive) ? drive : 0);
      const back = c.d / 1000 / dt, j = o.buf.length - 1 - back, j0 = Math.floor(j);
      let acc = j0 < 0 ? 0 : j0 + 1 >= o.buf.length ? o.buf[j0] : o.buf[j0] + (o.buf[j0 + 1] - o.buf[j0]) * (j - j0);
      const om = 2 * Math.PI * c.f;
      acc += -om * om * o.off - 2 * c.z * om * o.v;
      if (!Number.isFinite(acc)) acc = 0;
      o.v += acc * dt; if (!Number.isFinite(o.v)) o.v = 0;
      o.off = clamp(o.off + o.v * dt, c.lo, c.hi); if (o.off <= c.lo || o.off >= c.hi) o.v = 0;
      o.tg = tg; o.tv = tv; o.h = h; o.hv = hv; if (sw) carry[sw.key] = { off: o.off * flip, v: o.v * flip };
    }
  }
  const off = {}; let any = false;
  for (const p of ps) { const v = st[p.id].off; if (Math.abs(v) > 0.05) { off[p.id] = v; any = true; } }
  folMemo = { key, off: any ? off : null };
  return folMemo.off;
}
// drawPuppet: add the swing to the pose (only while playing smoothly / exporting)
function folPose(pose) {
  if (!dynAt || !S.pp) return pose;
  const off = folOffsets(dynAt); if (!off) return pose;
  const out = { ...(pose || {}) };
  for (const id in off) { const q = out[id] = { ...(out[id] || {}) }; q.r = (q.r || 0) + off[id]; }
  return out;
}
function folTouched() { folMemo = null; S.frames.forEach(f => f.ver++); scheduleSave(); requestRender(); }
// v: null / 1..3 (old level) / a kind key ('hair'…) / an object
function folSet(p, v) {
  if (typeof v === 'string' && folKind(v)) v = { k: v, lv: (p.fol && p.fol.lv) || 2 };
  if (v && typeof v === 'object') v = { ...v };
  p.fol = v || null; if (!p.fol) delete p.fol;
  folTouched();
  if (v) folHint();
}
function folHint() { try { if (localStorage.getItem('fs-hint-fol')) return; localStorage.setItem('fs-hint-fol', '1'); } catch (_) { return; } toast('🎐 Mảnh này sẽ lắc theo khi nhân vật chuyển động (▶ Phát để xem). Khung đang sửa giữ đúng dáng.', 4500); }
// 🪄 kind from the piece name ('' = none)
function folGuess(p) {
  const n = ' ' + libNorm(p.name || '') + ' ';
  for (const K of FOL_KINDS) if (K[7].some(w => n.includes(' ' + w + ' ') || n.includes(' ' + w))) return K[0];
  return '';
}
// one undo step: rows = [{id, fol}] for the pieces of layer rid, on = the layer's switch
function folApply(rid, rows, on) {
  const r = ppPart(rid); if (!r) return 0;
  let n = 0;
  for (const row of rows) {
    const p = ppPart(row.id); if (!p || !p.parent || ppCharOf(p) !== rid) continue;
    const v = row.fol && typeof row.fol === 'object' ? { ...row.fol } : row.fol || null;
    if (v) p.fol = v; else delete p.fol;
    if (v) n++;
  }
  if (on) delete r.fol; else r.fol = { off: 1 };
  folTouched();
  return n;
}
const folLabel = p => { const v = p.fol; if (!v) return '— không —'; if (typeof v !== 'object') return '🎐 ' + (FOL_LV.find(x => x[0] === v) || [0, ''])[1]; const K = folKind(v.k); return (K ? K[1] : '🎐') + ' · ' + FOL_LV[clamp(v.lv || 2, 1, 3) - 1][1]; };
// 🎐 Chuyển động phụ… for the selected character
function folDialog(rid0) {
  if (playing) stopPlay();
  const rid = rid0 || ppSelChar();
  if (!rid || !ppPart(rid)) { toast('Chọn 1 nhân vật ghép trước (chế độ Ghép)', 3500); return Promise.resolve(null); }
  const parts = lyrParts(rid).filter(p => p.parent);
  if (!parts.length) { toast('Layer này chỉ có 1 mảnh: cần mảnh riêng (tóc, râu, tà áo, dây, hồ lô…) để lắc theo', 4500); return Promise.resolve(null); }
  const root = ppPart(rid);
  let on = !(root.fol && root.fol.off);
  const rows = parts.map(p => {
    const v = p.fol, o = v && typeof v === 'object' ? { ...v } : v ? { k: '', lv: v } : null;
    return { id: p.id, name: p.name || PP_ROLES[p.role] || 'Mảnh', o };
  });
  const kindOpts = v => prodOption('', '— không —', v) + prodOption('old', '🎐 Chung (cũ)', v) + FOL_KINDS.map(K => prodOption(K[0], K[1], v)).join('');
  const rowHtml = (r, i) => {
    const o = r.o, K = o && folKind(o.k), c = o && o.k ? folCfg({ parent: 1, fol: o }) : null;
    return `<div class="folRow" data-fi="${i}"><b>${escHtml(r.name)}</b>
      <select data-fk="k" aria-label="Loại">${kindOpts(o ? o.k || 'old' : '')}</select>
      <select data-fk="lv" aria-label="Mức"${o ? '' : ' disabled'}>${FOL_LV.map(x => prodOption(x[0], x[1], o ? o.lv || 2 : 2)).join('')}</select>
      ${K ? `<label>Trễ <input type="number" data-fk="d" min="0" max="500" step="10" value="${Math.round(c.d)}"> ms</label>
      <label>Quán tính <input type="number" data-fk="m" min="0" max="3" step="0.1" value="${o.m != null ? o.m : K[6]}"></label>
      <label>Giới hạn ↶ <input type="number" data-fk="lo" min="0" max="120" step="5" value="${Math.round(-c.lo)}">°</label>
      <label>↷ <input type="number" data-fk="hi" min="0" max="120" step="5" value="${Math.round(c.hi)}">°</label>` : ''}</div>`;
  };
  const out = () => rows.map(r => ({ id: r.id, fol: !r.o ? null : r.o.k ? r.o : r.o.lv || 2 }));
  let ov = null;
  const redraw = () => { ov.querySelector('#folRows').innerHTML = rows.map(rowHtml).join(''); ov.querySelector('#folOn').checked = on; };
  return modal({
    title: '🎐 Chuyển động phụ',
    html: `<label class="folSw"><input type="checkbox" id="folOn"> Bật chuyển động phụ cho <b>${escHtml(lyrName(root))}</b> (tắt = trả đúng dáng gốc)</label>
      <div class="folTools"><button class="chip small" id="folAuto">🪄 Tự nhận theo tên mảnh</button><button class="chip small" id="folNone">✕ Bỏ hết</button><button class="chip small" id="folTry">▶ Xem thử</button></div>
      <div id="folRows" class="folRows"></div>
      <p class="hint">Tóc, râu, tà áo, dây, hồ lô đi sau thân rồi trở về chỗ nghỉ khi nhân vật dừng. <b>Trễ</b> = lực từ thân tới chậm bao nhiêu, <b>Quán tính</b> = văng xa bao nhiêu, <b>Giới hạn</b> = xoay tối đa mỗi bên. Chỉ thấy khi ▶ Phát và khi xuất; khung đang sửa giữ đúng dáng. Mỗi cảnh bắt đầu đứng yên, tua đi tua lại vẫn y nguyên.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Áp dụng', value: 'go', primary: true }],
    onOpen: o => {
      ov = o; redraw();
      ov.querySelector('#folOn').onchange = e => { on = e.target.checked; };
      ov.querySelector('#folAuto').onclick = () => {
        let n = 0; rows.forEach(r => { const k = folGuess(ppPart(r.id)); if (k) { r.o = { k, lv: (r.o && r.o.lv) || 2 }; n++; } });
        toast(n ? `🪄 Nhận ra ${n} mảnh` : 'Không thấy mảnh nào tên tóc / râu / áo / dây / hồ lô: bỏ qua, chọn tay ở từng dòng', 3500); redraw();
      };
      ov.querySelector('#folNone').onclick = () => { rows.forEach(r => { r.o = null; }); redraw(); };
      ov.querySelector('#folTry').onclick = () => {
        const before = parts.map(p => [p, p.fol]), rb = root.fol;
        folApply(rid, out(), on);
        const sc = sceneList().find(s => S.cur >= s.a && S.cur <= s.b) || { a: 0, b: S.frames.length - 1 };
        const restore = () => { before.forEach(([p, v]) => { if (v) p.fol = v; else delete p.fol; }); if (rb) root.fol = rb; else delete root.fol; folTouched(); };
        ov.style.opacity = '0.15'; ov.style.pointerEvents = 'none';
        playRangeOnce = [sc.a, Math.max(sc.a + 1, sc.b)]; startPlay();
        const t0 = performance.now(), wait = () => { if (playing && performance.now() - t0 < 20000) return setTimeout(wait, 200); restore(); ov.style.opacity = ''; ov.style.pointerEvents = ''; };
        setTimeout(wait, 300);
      };
      ov.addEventListener('change', e => {
        const t = e.target, rw = t.closest('[data-fi]'); if (!rw) return; const r = rows[+rw.dataset.fi], k = t.dataset.fk;
        if (k === 'k') { r.o = !t.value ? null : t.value === 'old' ? { k: '', lv: (r.o && r.o.lv) || 2 } : { k: t.value, lv: (r.o && r.o.lv) || 2 }; redraw(); return; }
        if (!r.o) return;
        if (k === 'lv') { r.o.lv = +t.value; redraw(); return; }
        const v = +t.value; if (!isFinite(v)) return; r.o[k] = k === 'm' ? clamp(v, 0, 3) : clamp(Math.abs(v), 0, k === 'd' ? 500 : 120);
      });
    },
  }).then(v => {
    if (v !== 'go') return null;
    const n = folApply(rid, out(), on);
    toast(on ? (n ? `🎐 ${n} mảnh lắc theo (▶ Phát để xem)` : 'Không có mảnh nào lắc theo') : '🎐 Đã tắt chuyển động phụ: trả đúng dáng gốc', 3000);
    return n;
  });
}
// Thuộc tính → Mảnh / Layer
function folRows(s) {
  const p = s.p;
  if (!p.parent) {
    if (!lyrParts(p.id).some(q => q.parent)) return [];
    const n = lyrParts(p.id).filter(q => q.parent && q.fol).length;
    return [{ k: 'folr', label: '🎐 Chuyển động phụ', type: 'btn', get: () => JSON.stringify(p.fol || 0) + n,
      text: () => (p.fol && p.fol.off ? 'Tắt (bật…)' : n ? `${n} mảnh (sửa…)` : 'Chưa có (thêm…)'), run: () => folDialog(p.id) }];
  }
  const v = p.fol, cur = !v ? '' : typeof v === 'object' ? v.k || String(v.lv || 2) : String(v);
  return [{ k: 'fol', label: '🎐 Lắc theo', type: 'select', opts: [['', '— không —'], ...FOL_LV.map(x => [x[0], x[1]]), ...FOL_KINDS.map(K => [K[0], K[1]])], get: () => cur,
    set: v2 => folSet(p, folKind(v2) ? v2 : +v2 || null) },
  ...(v ? [{ k: 'folx', label: '', type: 'btn', get: () => JSON.stringify(v), text: () => folLabel(p) + ' (tuỳ chỉnh…)', run: () => folDialog(ppCharOf(p)) }] : [])];
}
