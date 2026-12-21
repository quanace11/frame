/* ===== 📐 Giới hạn góc khớp + 📌 Ghim tay/chân (like Moho's angle constraints and bone lock) =====
   📐 A piece hung on a parent may have `p.al = [min, max]` (degrees of its own turn `r`, 0 = as it was cut; saved through
   ppPartMeta so it goes with the character to 🧍 Kho / 📋 / ZIP / 📮; never changed in place: a new array → automatic undo).
   Turning it by hand (pprot), IK (ppIKDrag → jlFixIK: the forearm/shin stops at its limit and the upper piece turns so the
   hand/foot still points at the finger) and 🔄 Thử cử động stop at the limit (a light vibration where the device has it).
   F2: every pose is drawn inside the limits too (ppMats → jlLive: gestures, presets, 🥋, AI, tweens), and tweens bend
   through the allowed side (jlFold in ppLerpPose / ppPoseAt) instead of the short way round through a reversed knee.
   🤪 Bỏ giới hạn: `f.pp[rootId].jx = 1` on a frame (held to the next keyframe like 📌) = that layer's limits off there, for
   cartoon gags; stored poses are never rewritten, so turning limits off brings the drawing back exactly. Set in 🔧 Sửa khớp: the selected joint shows an arc with 2 round
   handles = smallest / largest turn; dragging a handle shows the piece at that angle (ppPrev).
   📌 `f.pp[lowerPiece].pin = 1` (forearm / shin: the hand / foot at its tip) is part of the frame's pose (keyframe, undo `ppose`,
   kept through tweens until the next keyframe): while the body is dragged / turned / resized, IK bends the arm/leg so the
   hand/foot stays where it was on screen (jlPinGrab at the first move, jlPinHold after every move). Toggle with the 📌 knob
   beyond the hand/foot in 🦴 Tạo dáng / ↻ Xoay / IK, or the row in Thuộc tính. ===== */
var JL_PIN_ROLES = { foreL: 1, foreR: 1, shinL: 1, shinR: 1 };
function jlRange(p) {
  if (!p || !p.parent || !Array.isArray(p.al) || p.al.length !== 2) return null;
  let a = Number(p.al[0]), b = Number(p.al[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  a = clamp(a, -180, 180); b = clamp(b, -180, 180);
  if (a > b) [a, b] = [b, a];
  return [a, b];
}
function jlHas(p) { return !!jlRange(p); }
// angle r moved by whole turns next to the middle of the range (so a tween goes through the allowed side)
function jlFold(p, r) { const g = jlRange(p); if (!g) return r; const c = (g[0] + g[1]) / 2; return c + jlWrap(r - c); }
function jlRootOf(p) { let g = p, n = 0; while (g && g.parent && n++ < 30) { const u = ppPart(g.parent); if (!u) break; g = u; } return g; }
function jlFree(p, pose) { const r = jlRootOf(p), q = r && pose && pose[r.id]; return !!(q && q.jx); }
// the turn ppMats draws: clamped into the limits unless 🤪 off on this frame (a `ws` 🚶 turn is measured from the root: not clamped)
function jlLive(p, q, pose) {
  const r = Number(q.r) || 0;
  if (!p.parent || q.ws || !jlRange(p) || jlFree(p, pose)) return r;
  return jlClampR(p, r);
}
// frames ☑ (or this one): 🤪 limits off / on for the layer, one undo step
function jlFreeSet(rid, on) {
  const fs = msel.size ? S.frames.filter(f => msel.has(f.id)) : [curFrame()];
  const es = [];
  for (const f of fs) { const before = ppState(f), q = ppQ(f, rid); if (!!q.jx === !!on) continue; if (on) q.jx = 1; else delete q.jx; ppMarkKey(f, rid); es.push(ppEntry(f, before, ppState(f))); f.ver++; }
  if (!es.length) return 0;
  pushEntry(es.length === 1 ? es[0] : { multi: es, bytes: 200 * es.length }); ppRetween(); ppSyncBar(); requestRender(); scheduleSave(); return es.length;
}
function jlWrap(d) { return ((d % 360) + 540) % 360 - 180; }
// r clamped into a validated, ordered degree interval.
function jlClampR(p, r) {
  const range = jlRange(p);
  if (!range || !Number.isFinite(Number(r))) return Number.isFinite(Number(r)) ? Number(r) : 0;
  const [a, b] = range, c = (a + b) / 2;
  return clamp(c + jlWrap(Number(r) - c), a, b);
}
function jlBuzz(a) { if (a && a.jlHit) return; if (a) a.jlHit = 1; try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* not supported */ } }
// called right after a drag set q.r of a piece: stop at the limit
function jlClampQ(p, q, a) {
  if (!jlHas(p) || !q || q.ws) return false;
  const r = q.r || 0, n = jlClampR(p, r), c = (p.al[0] + p.al[1]) / 2, inside = Math.abs(c + jlWrap(r - c) - n) < 1e-6;
  if (Math.abs(n - r) > 1e-6) q.r = n;
  if (inside) { if (a) a.jlHit = 0; return false; }
  jlBuzz(a); return true;
}
// end of ppIKDrag: clamp the lower piece, turn the upper piece so the tip still points at the target, clamp the upper piece
let jlBusy = false;
function jlInside(p, r) { const range = jlRange(p); if (!range) return true; if (!Number.isFinite(Number(r))) return false; const [a, b] = range, c = (a + b) / 2, rr = c + jlWrap(Number(r) - c); return rr >= a - 1e-6 && rr <= b + 1e-6; }
function jlFixIK(part, target, f) {
  if (jlBusy) return;
  const up = part.parent && ppPart(part.parent), qp = ppQ(f, part.id), two = up && LOWER[part.role] && up.role === LOWER[part.role];
  const qu = two && ppQ(f, up.id), save = two && [qu.r, qp.r];
  let hit = jlClampQ(part, qp);
  if (two && hit) {   // the elbow / knee wanted to bend the forbidden way: try bending it the other way first
    jlBusy = true; ppIKDrag(part, target, f, true); jlBusy = false;
    if (!qp.ws && jlInside(part, qp.r) && jlInside(up, qu.r)) return;
    qu.r = save[0]; qp.r = save[1]; jlClampQ(part, qp);
  }
  if (two) {
    if (hit) {
      const M = ppMats(ppPoseFor(f)), S0 = mApply(M[up.id], up.px, up.py), tip = ppTipOf(part), H = mApply(M[part.id], tip.x, tip.y);
      const det = M[up.id][0] * M[up.id][3] - M[up.id][1] * M[up.id][2], sg = det < 0 ? -1 : 1;
      const d = wrapRad(Math.atan2(target.y - S0.y, target.x - S0.x) - Math.atan2(H.y - S0.y, H.x - S0.x)) / DEG * sg;
      qu.r = (qu.r || 0) + d; if (qp.ws) qp.r = (qp.r || 0) + d;
    }
    if (jlClampQ(up, qu)) hit = true;
  }
  if (hit) jlBuzz(action);
}
/* --- the arc in 🔧 Sửa khớp --- */
// world angle (radians) of the piece's axis (joint → tip) at turn r, and the turn direction on screen
function jlAxis(f, p) {
  const par = ppPart(p.parent), M = ppMats(ppPoseFor(f)), Mp = M[par.id], t = p.tip || ppTipOf(p);
  const vx = Mp[0] * (t.x - p.px) + Mp[2] * (t.y - p.py), vy = Mp[1] * (t.x - p.px) + Mp[3] * (t.y - p.py);
  const det = Mp[0] * Mp[3] - Mp[1] * Mp[2], w = mApply(M[p.id], p.px, p.py);
  return { w, th0: Math.atan2(vy, vx), sg: det < 0 ? -1 : 1, L: Math.hypot(vx, vy) };
}
function jlRad() { return 70 * DPR / vs; }
function jlHandles(f, p) {
  if (!jlHas(p) || !p.c || !ppPart(p.parent)) return null;
  const A = jlAxis(f, p), R = Math.max(jlRad(), Math.min(A.L * 0.8, 120 * DPR / vs));
  const at = d => { const t = A.th0 + A.sg * d * DEG; return { x: A.w.x + Math.cos(t) * R, y: A.w.y + Math.sin(t) * R }; };
  return { A, R, a: at(p.al[0]), b: at(p.al[1]) };
}
function jlDraw(c, f, px) {
  const p = ppPart(ppSel), h = p && jlHandles(f, p); if (!h) return;
  const { A, R } = h, t0 = A.th0 + A.sg * p.al[0] * DEG, t1 = A.th0 + A.sg * p.al[1] * DEG, hot = action && action.kind === 'jlarc';
  c.save(); c.lineCap = 'round';
  c.beginPath(); c.moveTo(A.w.x, A.w.y); c.arc(A.w.x, A.w.y, R, Math.min(t0, t1), Math.max(t0, t1)); c.closePath();
  c.fillStyle = 'rgba(52,199,89,.18)'; c.fill();
  c.beginPath(); c.arc(A.w.x, A.w.y, R, Math.min(t0, t1), Math.max(t0, t1)); c.strokeStyle = '#34c759'; c.lineWidth = 4 * px; c.stroke();
  c.setLineDash([4 * px, 4 * px]); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.5 * px;   // rest direction
  c.beginPath(); c.moveTo(A.w.x, A.w.y); c.lineTo(A.w.x + Math.cos(A.th0) * R, A.w.y + Math.sin(A.th0) * R); c.stroke(); c.setLineDash([]);
  for (const [k, q, lab] of [['a', h.a, '◀'], ['b', h.b, '▶']]) {
    const on = hot && action.end === k;
    c.beginPath(); c.arc(q.x, q.y, (on ? 15 : 12) * px, 0, Math.PI * 2); c.fillStyle = on ? '#ff9500' : '#34c759'; c.fill(); c.lineWidth = 2.5 * px; c.strokeStyle = '#fff'; c.stroke();
    c.fillStyle = '#fff'; c.font = `bold ${11 * px}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lab, q.x, q.y + px);
  }
  if (hot) {
    const v = Math.round(p.al[action.end === 'a' ? 0 : 1]), q = action.end === 'a' ? h.a : h.b;
    c.font = `bold ${14 * px}px sans-serif`; c.lineWidth = 4 * px; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(v + '°', q.x, q.y - 24 * px); c.fillStyle = '#fff'; c.fillText(v + '°', q.x, q.y - 24 * px);
  }
  c.restore();
}
// ppJEStart calls this first: a handle of the arc → drag it
function jlStart(pt, base, f) {
  const p = ppPart(ppSel), h = p && jlHandles(f, p); if (!h) return false;
  const tol = 22 * DPR / vs, da = Math.hypot(h.a.x - pt.x, h.a.y - pt.y), db = Math.hypot(h.b.x - pt.x, h.b.y - pt.y);
  if (Math.min(da, db) > tol) return false;
  const end = da <= db ? 'a' : 'b';
  action = { ...base, kind: 'jlarc', part: p, end, al0: p.al.slice() }; requestRender(); return true;
}
function jlMove(a, pt) {
  const p = a.part, f = curFrame(); if (!ppPart(p.id)) return;
  const A = jlAxis(f, p); let d = jlWrap((Math.atan2(pt.y - A.w.y, pt.x - A.w.x) - A.th0) / DEG * A.sg);
  d = Math.round(d / 5) * 5;   // 5° steps: easy to hit 0 (as drawn) and round numbers
  let [lo, hi] = jlRange(p) || [-180, 180];
  if (a.end === 'a') lo = Math.min(d, hi); else hi = Math.max(d, lo);
  if (lo !== p.al[0] || hi !== p.al[1]) p.al = [lo, hi];   // a new array: the automatic undo keeps the old one
  ppPrev[p.id] = a.end === 'a' ? lo : hi;   // see the piece turned to that limit while dragging
  jlSync();
  f.ver++; requestRender();
}
function jlEnd(a) {
  delete ppPrev[a.part.id];
  if (a.al0[0] !== a.part.al[0] || a.al0[1] !== a.part.al[1]) { scheduleSave(); toast(`📐 ${a.part.name}: xoay được từ ${a.part.al[0]}° tới ${a.part.al[1]}°`, 2000); }
  ppSyncBar(); requestRender();
}
// guess a range from the drawing: an elbow / knee bends only one way (the way it is drawn bent, or bent on the frames),
// the head turns a little; the shoulder stays free (arms go over the head: 180° from hanging down), a thigh gets a wide
// symmetric range (high wuxia kicks ~120° still pass, the leg cannot spin round behind the back). Symmetric because a
// character may be mirrored; the bend side of elbows / knees comes from the drawing below.
function jlGuess(p) {
  if (p.role === 'head') return [-35, 35];
  if (p.role === 'legL' || p.role === 'legR') return [-130, 130];
  if (!JL_PIN_ROLES[p.role]) return null;
  const up = ppPart(p.parent); let s = 0;
  if (up && up.tip) {
    const t = p.tip || ppTipOf(p), E = { x: p.px, y: p.py }, S0 = { x: up.px, y: up.py };
    const cr = (E.x - S0.x) * (t.y - E.y) - (E.y - S0.y) * (t.x - E.x), L = Math.hypot(E.x - S0.x, E.y - S0.y) * Math.hypot(t.x - E.x, t.y - E.y);
    if (L > 0 && Math.abs(cr) > 0.08 * L) s = Math.sign(cr);
  }
  if (!s) { let sum = 0; for (const fr of S.frames) { const q = fr.pp && fr.pp[p.id]; if (q && !q.ws) sum += q.r || 0; } if (Math.abs(sum) > 5) s = Math.sign(sum); }
  if (!s) {   // F2: still unknown (a straight limb): a side-facing character bends like a person (knee: foot goes back, elbow: hand comes forward)
    const hd = lyrParts(ppCharOf(p) || p.id).find(q => q.role === 'head'), fc = hd && typeof gaitFacing === 'function' ? gaitFacing(hd) : 0;
    if (fc) s = /^shin/.test(p.role) ? fc : -fc;
  }
  return s > 0 ? [-5, 150] : s < 0 ? [-150, 5] : [-150, 150];
}
function jlToggle() {
  const p = ppPart(ppSel);
  if (!p || !p.parent) { toast('Chạm chấm xanh của 1 khớp (khuỷu tay, đầu gối…) trước', 2600); return; }
  if (jlHas(p)) { p.al = null; toast('📐 Bỏ giới hạn: ' + p.name + ' xoay tự do', 1800); }
  else { p.al = jlGuess(p) || [-90, 90]; toast('📐 Kéo 2 nút tròn xanh để đặt góc nhỏ nhất / lớn nhất', 3000); }
  scheduleSave(); ppSyncBar(); requestRender();
}
function jlAuto() {
  const sel = ppPart(ppSel), rid = sel && (ppCharOf(sel) || sel.id);
  if (!rid) { toast('Chạm chọn 1 nhân vật trước'); return; }
  let n = 0;
  for (const p of S.pp.parts) if (p.parent && ppCharOf(p) === rid) { const g = jlGuess(p); if (g) { p.al = g; n++; } }
  if (!n) { toast('Nhân vật chưa có vai trò Đầu / Cẳng tay / Ống chân: gán vai trò ở tab 🧩 Mảnh & hình trước', 3500); return; }
  scheduleSave(); ppSyncBar(); requestRender();
  toast(`📐 Đã đặt giới hạn cho ${n} khớp: khuỷu tay, đầu gối chỉ gập 1 phía, đầu xoay ít. Chạm 1 khớp để sửa`, 3500);
}
function jlSync() {
  const b = $('#jlBtn'); if (!b) return;
  const p = ppPart(ppSel); b.disabled = !(p && p.parent); b.classList.toggle('on', jlHas(p));
  b.textContent = jlHas(p) ? `📐 ${p.al[0]}°…${p.al[1]}°` : '📐 Giới hạn góc';
}
/* --- 📌 pin --- */
function jlPinned(f, p) { return !!(f.pp && f.pp[p.id] && f.pp[p.id].pin); }
function jlPinParts(f, rid) {
  const P = ppPoseFor(f);
  return S.pp.parts.filter(p => JL_PIN_ROLES[p.role] && p.c && p.parent && ppPart(p.parent) && (!rid || ppCharOf(p) === rid) && !(P[p.id] && P[p.id].h));
}
function jlPinGrab(a, f) {
  if (!['pprot', 'ppmove', 'ppik', 'ppd3', 'ppbox'].includes(a.kind)) return null;
  const dp = a.kind === 'ppbox' ? ppPart(a.root) : a.part; if (!dp) return null;
  const rid = ppCharOf(dp) || dp.id, M = ppMats(ppPoseFor(f)), out = [];
  for (const p of jlPinParts(f, rid)) {
    if (!jlPinned(f, p) || p.id === dp.id || p.parent === dp.id) continue;   // the hand being dragged (or its upper arm) is not held
    const t = ppTipOf(p); out.push({ p, t: mApply(M[p.id], t.x, t.y) });
  }
  return out.length ? out : null;
}
function jlPinHold(a, f) {
  if (!a.pins) return;
  for (const o of a.pins) { if (!ppPart(o.p.id)) continue; ppIKDrag(o.p, o.t, f); ppMarkKey(f, o.p.id); }
}
// the 📌 knob: beyond the tip of each hand / foot of the selected character (🦴 Tạo dáng, ↻ Xoay, IK)
function jlKnobMode() { return S.tool === 'puppet' && !!S.pp && !playing && !ppSetup && !HC && !ppPaint && !ppJEOn() && !skMode && !bwMode && !jgMode && ['bone', 'rotate', 'ik'].includes(ppDrag); }
function jlKnobs(f) {
  const sel = ppPart(ppSel), rid = sel && (ppCharOf(sel) || sel.id); if (!rid) return [];
  const M = ppMats(ppPoseFor(f)), k = 26 * DPR / vs;
  return jlPinParts(f, rid).map(p => {
    const t = ppTipOf(p), e = mApply(M[p.id], t.x, t.y), w = mApply(M[p.id], p.px, p.py), l = Math.hypot(e.x - w.x, e.y - w.y) || 1;
    return { p, e, x: e.x + (e.x - w.x) / l * k, y: e.y + (e.y - w.y) / l * k, on: jlPinned(f, p) };
  });
}
function jlPinToggle(p, f) {
  f = f || curFrame(); if (!p || !JL_PIN_ROLES[p.role]) { toast('📌 Ghim dùng cho cẳng tay (bàn tay) hoặc ống chân (bàn chân)', 2600); return; }
  const before = ppState(f), q = ppQ(f, p.id); if (q.pin) delete q.pin; else q.pin = 1;
  ppMarkKey(f, p.id); pushEntry(ppEntry(f, before, ppState(f))); markEdited(f); ppRetween(); ppSyncBar(); updateFrameUI(); requestRender();
  const what = /^shin/.test(p.role) ? 'Bàn chân' : 'Bàn tay';
  toast(q.pin ? `📌 ${what} đứng yên khi kéo thân` : `${what} thôi ghim`, 1800);
  try { if (!localStorage.getItem('fs-hint-pin')) { localStorage.setItem('fs-hint-pin', '1'); if (q.pin) toast('📌 Kéo hông / thân: bàn chân đã ghim đứng yên, gối tự gập. Ghim nằm trong keyframe của frame này', 4500); } } catch (e) { /* private mode */ }
}
// ppStart calls this first in 🦴 / ↻ / IK: a tap on a 📌 knob toggles the pin
function jlPinStart(pt, f) {
  if (!jlKnobMode()) return false;
  const tol = 18 * DPR / vs; let best = null, bd = tol;
  for (const k of jlKnobs(f)) { const d = Math.hypot(k.x - pt.x, k.y - pt.y); if (d <= bd) { bd = d; best = k; } }
  if (!best) return false;
  jlPinToggle(best.p, f); return true;
}
function jlPinDraw(c, f, px) {
  if (S.tool !== 'puppet' || !S.pp || playing || ppSetup || HC || ppPaint || ppJEOn() || skMode) return;
  const knobs = jlKnobMode() ? jlKnobs(f) : [];
  c.save(); c.lineCap = 'round';
  for (const k of knobs) {
    c.setLineDash([3 * px, 3 * px]); c.strokeStyle = k.on ? '#ff3b30' : 'rgba(255,255,255,.8)'; c.lineWidth = 1.5 * px;
    c.beginPath(); c.moveTo(k.e.x, k.e.y); c.lineTo(k.x, k.y); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(k.x, k.y, 12 * px, 0, Math.PI * 2); c.fillStyle = k.on ? '#ff3b30' : 'rgba(60,60,67,.75)'; c.fill(); c.lineWidth = 2 * px; c.strokeStyle = '#fff'; c.stroke();
    c.font = `${13 * px}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('📌', k.x, k.y + px);
  }
  // pinned hands / feet of every character: a red ring on the tip (also in ⬚ Cả nhóm, where there are no knobs)
  if (!knobs.length) {
    const M = ppMats(ppPoseFor(f));
    for (const p of jlPinParts(f, null)) if (jlPinned(f, p)) {
      const t = ppTipOf(p), e = mApply(M[p.id], t.x, t.y);
      c.beginPath(); c.arc(e.x, e.y, 7 * px, 0, Math.PI * 2); c.lineWidth = 3 * px; c.strokeStyle = '#ff3b30'; c.stroke();
    }
  }
  c.restore();
}
// Thuộc tính rows of a piece (props-panel.js)
// Thuộc tính → Layer: 🤪 limits off on this frame (only shown when some piece of the layer has a limit)
function jlLayerRows(s) {
  if (!s || s.kind !== 'layer' || !lyrParts(s.rid).some(p => p.parent && jlHas(p))) return [];
  const on = () => !!((s.f.pp && s.f.pp[s.rid]) || {}).jx;
  return [{ k: 'jx', label: '📐 Giới hạn khớp', type: 'btn', get: () => (on() ? 1 : 0), text: () => (on() ? '🤪 Đang bỏ ở frame này (bật lại)' : '✓ Đang giữ (🤪 bỏ ở frame này)'), run: () => jlFreeSet(s.rid, !on()) }];
}
function jlRows(s) {
  const p = s.p, f = s.f, rows = [];
  if (!p || !p.parent) return rows;
  if (JL_PIN_ROLES[p.role]) rows.push({ k: 'pin', label: /^shin/.test(p.role) ? '📌 Bàn chân' : '📌 Bàn tay', type: 'btn', get: () => (jlPinned(f, p) ? 1 : 0),
    text: () => (jlPinned(f, p) ? '📌 Đang ghim (bỏ)' : '📌 Ghim khi kéo thân'), run: () => jlPinToggle(p, f) });
  rows.push({ k: 'al', label: '📐 Giới hạn góc', type: 'btn', get: () => (jlHas(p) ? p.al.join() : ''),
    text: () => (jlHas(p) ? `${p.al[0]}° … ${p.al[1]}° (sửa)` : 'Xoay tự do (đặt…)'),
    run: () => { if (!ppJE) ppJEGo(); ppSel = p.id; if (!jlHas(p)) jlToggle(); ppSyncBar(); requestRender(); } });
  return rows;
}
$('#jlBtn').addEventListener('click', jlToggle);
$('#jlAuto').addEventListener('click', jlAuto);
