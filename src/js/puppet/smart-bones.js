/* ===== 🧠 Xương thông minh: one piece's turn drives other pieces (small version, 2 end poses) =====
   Made in 🦴 Xưởng ghép xương, tab 🧠 Thông minh: ① choose the control piece (e.g. the forearm), ② Đặt dáng đầu at its
   current angle, ③ turn it to the end angle, fix the other pieces (turn, ✥ move, size, 🔀 picture), Đặt dáng cuối.
   Stored on the character's root part (so save, ZIP, 🧍 Kho, 📋 hồ sơ and 📮 carry it through ppPartMeta):
     p.smart = [{id, name, ctl, a0, a1, on, d: {pieceKey: {r, dx, dy, sx, sy, v}}}]
   ctl / pieceKey = charRid(piece) (the hồ sơ id, so it still fits after the Kho gives the pieces new ids).
   Applied where the pose becomes matrices (ppMats, and drawPuppet for the picture switch): t = clamp((r − a0)/(a1 − a0)),
   every driven piece gets d × t added, `v` switches its picture once t ≥ 0.5. The result is never written into f.pp, so
   frames, tweens and undo only ever hold the control piece's angle. A project without `smart` draws exactly as before. --- */
const SM_DONE = new WeakSet(), SM_KEYS = new WeakMap();
// pieceKey → part id for the pieces of one character (cached per parts array)
function smKeys(root) {
  const arr = S.pp.parts; let c = SM_KEYS.get(root);
  if (c && c.arr === arr && c.n === arr.length) return c.map;
  const map = new Map(); for (const q of arr) if ((ppCharOf(q) || q.id) === root.id) { map.set(charRid(q), q.id); if (!map.has(q.id)) map.set(q.id, q.id); }
  SM_KEYS.set(root, { arr, n: arr.length, map }); return map;
}
// add the smart offsets of `list` to pose (a new object; the pose given is not touched). key(k) = part id or null
function smApply(list, pose, key, out) {
  for (const s of list) {
    if (s.on === false) continue;
    const cid = key(s.ctl), span = s.a1 - s.a0; if (!cid || Math.abs(span) < 0.5) continue;
    const src = pose && pose[cid], t = clamp((((src && src.r) || 0) - s.a0) / span, 0, 1);
    for (const k in s.d) {
      const id = key(k); if (!id || id === cid) continue;
      const d = s.d[k]; if (!out) out = { ...(pose || {}) };
      const q = out[id] = { ...(out[id] || {}) };
      if (d.r) q.r = (q.r || 0) + d.r * t;
      if (d.dx) q.dx = (q.dx || 0) + d.dx * t;
      if (d.dy) q.dy = (q.dy || 0) + d.dy * t;
      if (d.sx) q.sx = (q.sx == null ? 1 : q.sx) + d.sx * t;
      if (d.sy) q.sy = (q.sy == null ? 1 : q.sy) + d.sy * t;
      if (d.v != null && t >= 0.5) { if (d.v) q.v = d.v; else delete q.v; }
    }
  }
  return out;
}
function smPose(pose) {
  if (!S.pp || (pose && SM_DONE.has(pose))) return pose;
  let out = null;
  for (const root of S.pp.parts) {
    if (root.parent || !root.smart || !root.smart.length) continue;
    const m = smKeys(root); out = smApply(root.smart, pose, k => m.get(k) || null, out);
  }
  if (!out) return pose;
  SM_DONE.add(out); return out;
}
/* --- in the workshop: RS.smart = the same list keyed by piece id; RS.sp = the pose being made (piece id → {r, dx, dy, s, v}) --- */
function smRsInit(editRid) {
  RS.smart = []; RS.sp = {}; RS.smCtl = null; RS.smStart = null; RS.smSel = null; RS.smT = null; RS.smMove = false;
  const root = editRid && ppPart(editRid); if (!root || !root.smart) return;
  const m = smKeys(root);
  RS.smart = root.smart.map(s => { const d = {}; for (const k in s.d) { const id = m.get(k); if (id) d[id] = { ...s.d[k] }; } return { ...s, ctl: m.get(s.ctl) || s.ctl, d }; });
}
// ✓ Xong: the list goes onto the character's root, keyed by charRid of the baked parts
function smRsSave(rootId) {
  const root = ppPart(rootId); if (!root || !RS.smart) return;
  const key = id => { const q = ppPart(id); return q ? charRid(q) : null; };
  const out = [];
  for (const s of RS.smart) {
    const ctl = key(s.ctl); if (!ctl) continue; const d = {};
    for (const id in s.d) { const k = key(id); if (k) d[k] = { ...s.d[id] }; }
    if (Object.keys(d).length) out.push({ id: s.id, name: s.name, ctl, a0: s.a0, a1: s.a1, on: s.on !== false, d });
  }
  root.smart = out.length ? out : null;
}
// what the workshop shows in 🧠: the slider test (control turned to t, every smart bone applied) or the pose being made
function smRsView() {
  const s = RS.smart.find(x => x.id === RS.smSel);
  if (RS.smT != null && s) {
    const base = { [s.ctl]: { r: s.a0 + (s.a1 - s.a0) * RS.smT } };
    const out = smApply(RS.smart.map(x => x === s ? { ...x, on: true } : x), base, k => rsPc(k) ? k : null) || base;
    for (const id in out) { const q = out[id]; if (q.sx != null) q.s = q.sx; }
    return out;
  }
  return RS.sp;
}
// the picture a piece shows in 🧠 (🔀 another picture of the piece = one of its alts)
function smRsImg(p, q) {
  const v = q && typeof q === 'object' ? q.v : 0, a = v && p.alts && p.alts[v - 1];
  if (a && a.c) return { c: a.c, x: (a.dx || 0) + p.ao.x, y: (a.dy || 0) + p.ao.y };
  return { c: p.c, x: 0, y: 0 };
}
const smQ = id => (RS.sp[id] = RS.sp[id] || {});
function smRsDown(pt) {
  const h = rsHit(pt); if (!h) return false;
  RS.sel = h.id; RS.smT = null;
  const { P } = rsMats(), q = smQ(h.id);
  if (RS.smMove || !h.parent) {   // ✥ move: the screen drag turned into the parent's own coordinates (like dx/dy of a pose)
    const par = h.parent && P[h.parent];
    RS.act = { k: 'smm', p: h, p0: pt, x0: q.dx || 0, y0: q.dy || 0, inv: par ? mInv([par[0], par[1], par[2], par[3], 0, 0]) : [1, 0, 0, 1, 0, 0] };
  } else {
    const J = mApply(P[h.id], ...Object.values(rsJD(h)));
    RS.act = { k: 'smr', p: h, J, a0: Math.atan2(pt.y - J.y, pt.x - J.x), b0: q.r || 0 };
  }
  rsSync(); rsDraw(); return true;
}
function smRsMove(a, pt) {
  const q = smQ(a.p.id);
  if (a.k === 'smr') { const an = Math.atan2(pt.y - a.J.y, pt.x - a.J.x); q.r = a.b0 + (an - a.a0) / DEG; }
  else { const l = mApply(a.inv, pt.x - a.p0.x, pt.y - a.p0.y); q.dx = a.x0 + l.x; q.dy = a.y0 + l.y; }
  rsDraw();
}
function smRsAct(k) {
  const sel = rsPc(RS.sel), ctl = rsPc(RS.smCtl);
  if (k === 'ctl') {
    if (!sel) { toast('Chạm chọn mảnh điều khiển trước (vd. cẳng tay)'); return; }
    if (!sel.parent) { toast('Mảnh điều khiển phải gắn vào mảnh khác (có khớp để xoay)'); return; }
    RS.smCtl = sel.id; RS.smStart = null; RS.smT = null; toast('② Xoay ' + sel.name + ' tới góc bắt đầu (hoặc giữ nguyên) rồi bấm Đặt dáng đầu', 3500);
  } else if (k === 'start') {
    if (!ctl) return; RS.smT = null;
    RS.smStart = { a0: (RS.sp[ctl.id] && RS.sp[ctl.id].r) || 0, sp: JSON.parse(JSON.stringify(RS.sp)) };
    toast('③ Xoay ' + ctl.name + ' tới góc cuối, chỉnh các mảnh khác rồi bấm Đặt dáng cuối', 4000);
  } else if (k === 'end') {
    if (!ctl || !RS.smStart) return;
    const a0 = RS.smStart.a0, a1 = (RS.sp[ctl.id] && RS.sp[ctl.id].r) || 0;
    if (Math.abs(a1 - a0) < 3) { toast('Xoay ' + ctl.name + ' xa góc đầu hơn (kéo mảnh đó)'); return; }
    const d = {}, s0 = RS.smStart.sp;
    for (const p of RS.pcs) {
      if (p.id === ctl.id) continue;
      const e = RS.sp[p.id] || {}, b = s0[p.id] || {}, o = {}, ds = (e.s == null ? 1 : e.s) - (b.s == null ? 1 : b.s);
      if (Math.abs((e.r || 0) - (b.r || 0)) > 0.05) o.r = (e.r || 0) - (b.r || 0);
      if (Math.abs((e.dx || 0) - (b.dx || 0)) > 0.05) o.dx = (e.dx || 0) - (b.dx || 0);
      if (Math.abs((e.dy || 0) - (b.dy || 0)) > 0.05) o.dy = (e.dy || 0) - (b.dy || 0);
      if (Math.abs(ds) > 0.001) { o.sx = ds; o.sy = ds; }
      if ((e.v || 0) !== (b.v || 0)) o.v = e.v || 0;
      if (Object.keys(o).length) d[p.id] = o;
    }
    if (!Object.keys(d).length) { toast('Chỉnh ít nhất 1 mảnh khác ở dáng cuối (vd. bắp tay phồng, áo nhăn)', 3500); return; }
    rsPush();
    const s = { id: newId(), name: '🧠 ' + ctl.name + ' ' + (RS.smart.filter(x => x.ctl === ctl.id).length + 1), ctl: ctl.id, a0, a1, on: true, d };
    RS.smart = [...RS.smart, s]; RS.smSel = s.id; RS.smT = 1; RS.sp = {}; RS.smStart = null; RS.smCtl = null;
    rsChanged(); toast('Đã tạo ' + s.name + '. Kéo thanh Thử để xem, ✓ Xong để lưu vào nhân vật', 4000); return;
  } else if (k === 'move') RS.smMove = !RS.smMove;
  else if (k === 'sm' || k === 'bg') { if (!sel) { toast('Chạm chọn một mảnh trước'); return; } const q = smQ(sel.id); q.s = clamp((q.s == null ? 1 : q.s) * (k === 'bg' ? 1.08 : 1 / 1.08), 0.2, 5); RS.smT = null; }
  else if (k === 'alt') { if (!sel || !sel.alts || !sel.alts.length) return; const q = smQ(sel.id); q.v = ((q.v || 0) + 1) % (sel.alts.length + 1); RS.smT = null; }
  else if (k === 'reset') { RS.sp = RS.smStart ? JSON.parse(JSON.stringify(RS.smStart.sp)) : {}; RS.smT = null; }
  rsSync(); rsDraw();
}
function smRsList(k, id) {
  const s = RS.smart.find(x => x.id === id); if (!s) return;
  if (k === 'sel') { RS.smSel = id; RS.smT = RS.smT == null ? 1 : RS.smT; }
  else if (k === 'on') { rsPush(); RS.smart = RS.smart.map(x => x === s ? { ...x, on: x.on === false } : x); rsChanged(); return; }
  else if (k === 'del') { rsPush(); RS.smart = RS.smart.filter(x => x !== s); if (RS.smSel === id) { RS.smSel = null; RS.smT = null; } rsChanged(); toast('Đã xoá ' + s.name + ' (↶ để lấy lại)'); return; }
  rsSync(); rsDraw();
}
function smRsTools(t) {
  const sel = rsPc(RS.sel), ctl = rsPc(RS.smCtl), st = !!RS.smStart, s = RS.smart.find(x => x.id === RS.smSel);
  const step = (n, on, done, html) => `<div class="smStep${on ? ' on' : ''}${done ? ' done' : ''}"><b class="smN">${done ? '✓' : n}</b>${html}</div>`;
  let h = step(1, !ctl, !!ctl, `<span>${ctl ? 'Điều khiển: <b>' + escHtml(ctl.name) + '</b>' : 'Chạm mảnh điều khiển' + (sel ? ' (<b>' + escHtml(sel.name) + '</b>)' : '')}</span><button class="chip${!ctl ? ' on' : ''}" data-sma="ctl" ${sel ? '' : 'disabled'}>Mảnh này điều khiển</button>`)
    + step(2, !!ctl && !st, st, `<span>Góc bắt đầu</span><button class="chip${ctl && !st ? ' on' : ''}" data-sma="start" ${ctl ? '' : 'disabled'}>Đặt dáng đầu</button>`)
    + step(3, st, false, `<span>Xoay tới góc cuối, chỉnh mảnh khác</span><button class="chip${st ? ' on' : ''}" data-sma="end" ${st ? '' : 'disabled'}>Đặt dáng cuối</button>`);
  h += `<div class="smTools"><button class="chip${RS.smMove ? ' on' : ''}" data-sma="move" title="Kéo mảnh = dời (thay vì xoay quanh khớp)">✥ Dời</button><button class="chip" data-sma="sm" title="Nhỏ lại">−</button><button class="chip" data-sma="bg" title="To ra">＋</button>${sel && sel.alts && sel.alts.length ? '<button class="chip" data-sma="alt" title="Đổi sang hình khác của mảnh này">🔀 Hình</button>' : ''}<button class="chip" data-sma="reset">↺ Về dáng đầu</button></div>`;
  if (RS.smart.length) {
    h += `<div class="smTest"><label class="lbl">Thử ${s ? escHtml(s.name) : ''} <input type="range" id="smT" min="0" max="100" value="${Math.round((RS.smT == null ? 0 : RS.smT) * 100)}" ${s ? '' : 'disabled'}><b id="smTv">${Math.round((RS.smT == null ? 0 : RS.smT) * 100)}%</b></label></div><div class="smList">`
      + RS.smart.map(x => `<div class="smItem${x.id === RS.smSel ? ' on' : ''}"><button class="chip small" data-sml="sel" data-id="${x.id}">${escHtml(x.name)}</button><button class="chip small${x.on === false ? '' : ' on'}" data-sml="on" data-id="${x.id}">${x.on === false ? 'Tắt' : '✓ Bật'}</button><button class="chip small" data-sml="del" data-id="${x.id}" style="color:var(--danger)">🗑</button></div>`).join('') + '</div>';
  }
  t.innerHTML = h;
  t.querySelectorAll('[data-sma]').forEach(b => b.addEventListener('click', () => smRsAct(b.dataset.sma)));
  t.querySelectorAll('[data-sml]').forEach(b => b.addEventListener('click', () => smRsList(b.dataset.sml, b.dataset.id)));
  const r = t.querySelector('#smT'); if (r) r.addEventListener('input', e => { RS.smT = +e.target.value / 100; t.querySelector('#smTv').textContent = e.target.value + '%'; rsDraw(); });
}
