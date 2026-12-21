/* ===== 🧘 Thư viện tư thế (Frame VL G1) =====
   A pose = the screen angle of each arm/leg by role (arms: before the body turn, they turn with it; legs: after) (0 = right, 90 = down, facing right, Trái = left of the screen, like
   GESTURES) + head / body turn + squash `sy` + `lift` (× height above the ground, only for 🕊 Lơ lửng). So one pose fits
   every cut-out character with roles, without re-rigging anything.
   - PB_POSES: 15 built-in poses (đứng, khoanh tay, tấn, thủ thế, rút kiếm, gậy 1 / 2 tay, thiền, cúi chào, quỳ, ngã, nằm,
     chuẩn bị nhảy, lơ lửng, tiếp đất); ⭐ Tư thế của tôi = captured from the selected character (pbCapture), kept on this
     device in localStorage `fs-poselib` (every project, every character).
   - Áp (pbApply) on the frame (or the frames ☑): one undo step (ppSnapStep), the layer becomes a keyframe there.
     Always absolute: head / body turn and limb squash start from 0 / 1, and the lowest point of the character stays on the
     ground it stood on, so applying twice changes nothing. Parts: 🧍 Cả người / 🙆 Thân trên (legs keep their screen angle)
     / 🦵 Thân dưới (+ the hips' height). ↔ Lật = left ↔ right. 🔒 Giữ = roles left exactly as they are, and every 📌 hand /
     foot stays where it is (IK). Built through ppGesture (raw), the same code as gestures and the motion library.
   - Previews: each card is the selected character drawn in that pose (cgRender, ppOnlyRoot).
   Menu → Nhân vật → 🧘 Thư viện tư thế, #pbBtn (tab Tạo dáng), 🔎. ===== */
const PB_STAND = { armL: 100, foreL: 95, armR: 80, foreR: 85, legL: 92, shinL: 90, legR: 88, shinR: 90 };
const PB_POSES = [
  ['stand', '🧍 Đứng bình thường', {}],
  ['cross', '🙅 Đứng khoanh tay', { a: { armL: 110, foreL: 8, armR: 70, foreR: 172 }, head: -4 }],
  ['tan', '🏯 Đứng tấn', { a: { armL: 105, foreL: 20, armR: 75, foreR: 160, legL: 135, shinL: 95, legR: 45, shinR: 85 } }],
  ['guard', '🥋 Thủ thế', { a: { armL: 60, foreL: -80, armR: -20, foreR: -70, legL: 108, shinL: 96, legR: 68, shinR: 88 }, torso: -5 }],
  ['draw', '🗡 Chuẩn bị rút kiếm', { a: { armL: 95, foreL: 70, armR: 118, foreR: 165, legL: 104, shinL: 94, legR: 74, shinR: 92 }, torso: 6, head: -4 }],
  ['staff1', '🥢 Cầm gậy một tay', { a: { armR: 62, foreR: 10 } }],
  ['staff2', '🥢 Cầm gậy hai tay', { a: { armL: 72, foreL: -8, armR: 52, foreR: 2, legL: 104, legR: 76 } }],
  ['zen', '🧘 Ngồi thiền', { a: { armL: 118, foreL: 62, armR: 62, foreR: 118, legL: 165, shinL: 8, legR: 15, shinR: 172 } }],
  ['bow', '🙇 Cúi chào', { torso: 22, head: 10 }],
  ['kneel', '🙏 Quỳ', { a: { legL: 94, shinL: 92, legR: 86, shinR: 88 }, sy: { shinL: 0.18, shinR: 0.18 } }],
  ['fall', '😵 Ngã', { a: { armL: 210, foreL: 232, armR: -30, foreR: -62, legL: 68, shinL: 58, legR: 112, shinR: 122 }, torso: -32, head: -14 }],
  ['lie', '🛌 Nằm', { a: { armL: 86, foreL: 88, armR: 94, foreR: 92, legL: 182, shinL: 181, legR: 178, shinR: 179 }, torso: 90 }],   // arms turn with the body (+90°), legs keep their screen angle
  ['prejump', '🐸 Chuẩn bị bật nhảy', { a: { armL: 138, foreL: 150, armR: 42, foreR: 30, legL: 128, shinL: 74, legR: 52, shinR: 106 }, torso: 8, head: -6 }],
  ['float', '🕊 Lơ lửng trên không', { a: { armL: 160, foreL: 172, armR: 20, foreR: 8, legL: 100, shinL: 140, legR: 62, shinR: 98 }, lift: 0.22 }],
  ['land', '🦶 Tiếp đất', { a: { armL: 150, foreL: 162, armR: 30, foreR: 18, legL: 122, shinL: 82, legR: 58, shinR: 98 }, torso: 10 }],
];
const PB_PARTS = [['all', '🧍 Cả người'], ['top', '🙆 Thân trên'], ['bottom', '🦵 Thân dưới']];
const PB_LOCKS = [['head', '🙂 Đầu', ['head']], ['torso', '🫁 Thân', ['torso']], ['armL', '💪 Tay trái', ['armL', 'foreL']], ['armR', '💪 Tay phải', ['armR', 'foreR']], ['legL', '🦵 Chân trái', ['legL', 'shinL']], ['legR', '🦵 Chân phải', ['legR', 'shinR']]];
const PB_TOP = new Set(['head', 'torso', 'armL', 'armR', 'foreL', 'foreR', 'mouth', 'eyes']), PB_LEGS = new Set(['legL', 'legR', 'shinL', 'shinR']);
const PB = (() => { const d = { part: 'all', mir: 0, lock: [] }; try { return { ...d, ...JSON.parse(localStorage.getItem('fs-pbopt') || '{}') }; } catch (e) { softFail('pose-lib.js:38', e); return d; } })();
const pbOptSave = () => { try { localStorage.setItem('fs-pbopt', JSON.stringify(PB)); } catch (e) { softFail('pose-lib.js:39', e); } };
function pbMine() { try { const L = JSON.parse(localStorage.getItem('fs-poselib') || '[]'); return Array.isArray(L) ? L.filter(x => x && x.id && x.st) : []; } catch (e) { softFail('pose-lib.js:40', e); return []; } }
function pbStore(L) { try { localStorage.setItem('fs-poselib', JSON.stringify(L)); return true; } catch (e) { softFail('pose-lib.js:41', e); toast('Không lưu được (bộ nhớ trình duyệt đầy?)'); return false; } }
function pbList() { return [...PB_POSES.map(([id, name, st]) => ({ id: 'b:' + id, name, st })), ...pbMine().map(m => ({ id: 'm:' + m.id, name: '⭐ ' + m.name, st: m.st, mine: 1 }))]; }
const pbGet = id => pbList().find(x => x.id === id) || null;
// lowest drawn point of a character in a pose (doc y): the ground it stands on
function pbLowest(rid, P) {
  const M = ppMats(P); let lo = -Infinity;
  for (const p of lyrParts(rid)) { const q = P && P[p.id]; if ((q && q.h) || !M[p.id]) continue; for (const s of rkPts(p)) { const w = mApply(M[p.id], s.x, s.y); if (w.y > lo) lo = w.y; } }
  return lo;
}
const pbHeight = rid => { const b = cgBox(rid); return b ? b.h : H * 0.6; };
// the pose of frame f with the library pose `st` put on character rid → a new f.pp (nothing written)
async function pbPoseOn(f, rid, st, o = PB) {
  const parts = lyrParts(rid), old = ppClone(f.pp || {});
  const base = ppClone(old);
  for (const p of parts) { const q = base[p.id]; if (!q) continue; if (p.role === 'head' || p.role === 'torso') q.r = 0; if (PB_LEGS.has(p.role) || /^(arm|fore)/.test(p.role || '')) delete q.sy; }   // absolute: no turn / squash left over
  const tmp = { pp: base, lip: f.lip }, G = ['pose', [{ a: { ...PB_STAND, ...(st.a || {}) }, head: st.head || 0, torso: st.torso || 0, dy: 0, sy: st.sy || {}, n: 1 }]];
  const r = await ppGesture(null, { g: G, raw: 1, ch: rid, f0: tmp, mir: !!o.mir, dur: 0.1 }); if (!r || !r.poses || !r.poses.length) return null;
  const nw = r.poses[r.poses.length - 1], out = ppClone(old), lock = new Set();
  (o.lock || []).forEach(k => { const g = PB_LOCKS.find(x => x[0] === k); if (g) g[2].forEach(x => lock.add(x)); });
  for (const p of parts) {
    const role = p.role || '', take = !lock.has(role) && (o.part === 'all' || (o.part === 'top' ? PB_TOP.has(role) || !p.parent : PB_LEGS.has(role)));
    if (!p.parent && o.part === 'bottom') { if (!lock.has(role)) { const q = out[p.id] = { ...(out[p.id] || {}) }, n = nw[p.id] || {}; q.dy = n.dy || 0; } continue; }
    if (take) { if (nw[p.id]) out[p.id] = { ...nw[p.id] }; else delete out[p.id]; }
  }
  const ft = { pp: out, lip: f.lip };
  if (o.part === 'top' || lock.size) {   // legs (or locked limbs) keep their screen angle when the body turns
    const keep = {}, A0 = ppCurAbs({ pp: old, lip: f.lip }, rid);
    for (const role of Object.keys(A0)) if ((o.part === 'top' && PB_LEGS.has(role)) || lock.has(role)) keep[role] = A0[role];
    if (Object.keys(keep).length) ppApplyAbs(ft, keep, rid);
  }
  const M0 = ppMats(ppPoseFor0({ pp: old, lip: f.lip })), pins = parts.filter(p => old[p.id] && old[p.id].pin && p.parent && ppPart(p.parent)).map(p => { const t = ppTipOf(p); return { p, w: mApply(M0[p.id], t.x, t.y) }; });
  const g0 = pbLowest(rid, ppPoseFor0({ pp: old, lip: f.lip })), g1 = pbLowest(rid, ppPoseFor0(ft)), root = ppPart(rid);
  if (!pins.some(x => PB_LEGS.has(x.p.role)) && Number.isFinite(g0) && Number.isFinite(g1) && root) { const q = ppQ(ft, rid); q.dy = (q.dy || 0) + (g0 - g1) - (o.part !== 'top' && st.lift ? st.lift * pbHeight(rid) : 0); }   // a 📌 foot is the ground itself
  // 📌 pinned hands / feet stay where they were (the hips sink first if a straight leg could not reach)
  for (let it = 0; it < 3 && pins.length; it++) {
    const M = ppMats(ppPoseFor0(ft)); let need = 0;
    for (const { p, w } of pins) { if (!PB_LEGS.has(p.role)) continue; const u = ppPart(p.parent), S0 = mApply(M[u.id], u.px, u.py), E0 = mApply(M[p.id], p.px, p.py), t = ppTipOf(p), T0 = mApply(M[p.id], t.x, t.y), L = 0.995 * (Math.hypot(E0.x - S0.x, E0.y - S0.y) + Math.hypot(T0.x - E0.x, T0.y - E0.y)), ex = w.x - S0.x; if (Math.hypot(ex, w.y - S0.y) > L && Math.abs(ex) < L) need = Math.max(need, (w.y - S0.y) - Math.sqrt(L * L - ex * ex)); }
    if (need <= 0.01) break; const q = ppQ(ft, rid); q.dy = (q.dy || 0) + need + 0.2;
  }
  for (const { p, w } of pins) ppIKDrag(p, w, ft);
  return ft.pp;
}
async function pbApply(id, o = PB, rid = ppSelChar()) {
  const it = typeof id === 'string' ? pbGet(id) : id; if (!it) return 0;
  if (!rid || lyrParts(rid).length < 2) { toast('Chọn nhân vật ghép (có vai trò tay/chân) trước'); return 0; }
  const fs = msel.size ? S.frames.filter(f => msel.has(f.id)) : [curFrame()];
  let n = 0;
  await ppSnapStep(async () => {
    for (const f of fs) { const P = await pbPoseOn(f, rid, it.st, o); if (!P) continue; ppSetCharPose(f, rid, P); n++; }
  });
  if (n) toast(`${it.name}: đã áp cho ${n} frame${o.mir ? ' (lật)' : ''}`, 2200);
  return n;
}
// ⭐ the selected character's pose on this frame, by role (fits any character)
function pbCapture(f = curFrame(), rid = ppSelChar()) {
  const parts = lyrParts(rid), q = r => { const p = parts.find(x => x.role === r); return p && f.pp && f.pp[p.id] ? f.pp[p.id] : {}; };
  const a = ppCurAbs(f, rid), sy = {}, tr = tor0 => (tor0 ? (f.pp && f.pp[tor0.id] && f.pp[tor0.id].r) || 0 : 0), t0 = tr(parts.find(p => p.role === 'torso'));
  for (const r of ['armL', 'armR', 'foreL', 'foreR']) if (a[r] != null) a[r] -= t0;   // arms are put on before the body turns (they turn with it)
  for (const r of ['legL', 'legR', 'shinL', 'shinR', 'armL', 'armR', 'foreL', 'foreR']) { const v = q(r).sy; if (v != null && Math.abs(v - 1) > 0.01) sy[r] = v; }
  const tor = parts.find(p => p.role === 'torso');
  let lift = 0; { const P = ppPoseFor0(f), g = pbLowest(rid, P), G = Math.max(...S.frames.map(x => pbLowest(rid, ppPoseFor0(x))).filter(Number.isFinite)); if (Number.isFinite(g) && G - g > 0.05 * pbHeight(rid)) lift = Math.round((G - g) / pbHeight(rid) * 100) / 100; }
  return { a, head: q('head').r || 0, torso: tor ? q('torso').r || 0 : 0, sy, lift };
}
async function pbSave(name, rid = ppSelChar()) {
  if (!rid) return null; name = String(name || '').trim().slice(0, 40) || 'Tư thế';
  const st = pbCapture(curFrame(), rid), L = pbMine(), e = { id: newId(), name, st, t: Date.now() };
  L.push(e); return pbStore(L) ? e : null;
}
function pbRemove(id) { pbStore(pbMine().filter(x => x.id !== id)); }
// card preview: the character drawn in the pose
async function pbThumb(rid, st, size, o) {
  const f = curFrame(), P = await pbPoseOn(f, rid, st, o), c = makeCanvas(size, size), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); if (!P) return c;
  const box = cgBox(rid); if (!box) return c;
  const R = cgRender(rid, ppPoseFor0({ pp: P, lip: f.lip }), box), L = Math.max(box.w, box.h), s = size / (1.45 * L);
  x.setTransform(s / R.k, 0, 0, s / R.k, size / 2 - (box.cx - R.ox) * s, size / 2 - (box.cy - R.oy) * s); x.drawImage(R.c, 0, 0);
  return c;
}
async function pbDialog() {
  const rid = ppSelChar(); if (!rid || lyrParts(rid).length < 2) { toast('Chọn nhân vật ghép (có vai trò tay/chân) trước'); return; }
  let ov = null, closed = false;
  const opts = () => `<div class="mrow" style="flex-wrap:wrap"><span class="lbl">Áp cho</span>${PB_PARTS.map(([k, n]) => `<button class="chip small${PB.part === k ? ' on' : ''}" data-pbp="${k}">${n}</button>`).join('')}
      <label class="chip small"><input type="checkbox" id="pbMir"${PB.mir ? ' checked' : ''}> ↔ Lật trái/phải</label></div>
    <div class="mrow" style="flex-wrap:wrap"><span class="lbl">🔒 Giữ</span>${PB_LOCKS.map(([k, n]) => `<button class="chip small${PB.lock.includes(k) ? ' on' : ''}" data-pbl="${k}">${n}</button>`).join('')}</div>`;
  const cards = () => pbList().map(it => `<div class="pbCard" data-pb="${it.id}" style="display:inline-block;width:104px;margin:3px;text-align:center;font-size:11px;cursor:pointer;vertical-align:top"><canvas width="96" height="96" style="width:96px;height:96px;border-radius:8px;background:#fff;display:block;margin:auto"></canvas><span>${escHtml(it.name)}</span>${it.mine ? `<button class="chip small" data-pbx="${it.id}" title="Xoá tư thế này">🗑</button>` : ''}</div>`).join('');
  const html = () => `<p class="hint">${escHtml(lyrName(ppPart(rid)))} · ${msel.size ? `${msel.size} frame ☑` : 'frame này'}. Chạm 1 tư thế = áp (hoàn tác được). Bàn chân giữ trên mặt đất, 📌 tay/chân ghim đứng yên.</p>${opts()}
    <div id="pbGrid" style="max-height:52vh;overflow:auto">${cards()}</div>
    <div class="mrow"><input id="pbName" placeholder="Tên tư thế của tôi" style="flex:1;padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text)"><button class="chip small" id="pbSaveBtn">＋ Lưu tư thế này</button></div>`;
  const paint = async () => {
    const list = pbList();
    for (const el of ov.querySelectorAll('.pbCard')) { if (closed) return; const it = list.find(x => x.id === el.dataset.pb); if (!it) continue; const c = await pbThumb(rid, it.st, 96, PB); const cv = el.querySelector('canvas'); if (cv) cv.getContext('2d').drawImage(c, 0, 0); }
  };
  const wire = () => {
    ov.querySelectorAll('[data-pbp]').forEach(b => b.onclick = () => { PB.part = b.dataset.pbp; pbOptSave(); refresh(); });
    ov.querySelector('#pbMir').onchange = e => { PB.mir = e.target.checked ? 1 : 0; pbOptSave(); refresh(); };
    ov.querySelectorAll('[data-pbl]').forEach(b => b.onclick = () => { const k = b.dataset.pbl; PB.lock = PB.lock.includes(k) ? PB.lock.filter(x => x !== k) : [...PB.lock, k]; pbOptSave(); refresh(); });
    ov.querySelectorAll('.pbCard').forEach(el => el.onclick = async e => { if (e.target.closest('[data-pbx]')) return; await pbApply(el.dataset.pb, PB, rid); refresh(); });
    ov.querySelectorAll('[data-pbx]').forEach(b => b.onclick = () => { pbRemove(b.dataset.pbx.slice(2)); refresh(); });
    ov.querySelector('#pbSaveBtn').onclick = async () => { const e = await pbSave(ov.querySelector('#pbName').value, rid); if (e) toast('⭐ Đã lưu tư thế “' + e.name + '” (dùng được cho nhân vật khác, dự án khác)', 3000); refresh(); };
  };
  const refresh = () => { if (closed || !ov) return; ov.querySelector('.body').innerHTML = html(); wire(); paint(); };
  await modal({ title: '🧘 Thư viện tư thế', html: html(), buttons: [{ label: 'Đóng', value: true, primary: true }], onOpen: o => { ov = o; wire(); paint(); } });
  closed = true;
}
$('#pbBtn').addEventListener('click', pbDialog);
