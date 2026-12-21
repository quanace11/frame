/* ===== 〰 Quỹ đạo chuyển động (Frame VL G3) =====
   With 〰 Quỹ đạo on (#qdBtn, bảng Ghép → Kéo để; Menu → Xem; 🔎) the selected character shows, on the edit screen only
   (renderPP, never in drawFrameBase / drawFrameFx, so never in a video, a picture or a thumbnail), the path its
   ✋ hands, 🦶 feet, 🙂 head and 🗡 weapon (a prop it holds: 🥢 tgh / 🎯 tg on one of its pieces) take through the scene:
   - a dot at the start of every frame (bigger, white edge = keyframe of the layer; ringed = the frame on screen);
   - the line between dots follows the 🌊 smooth playback (ppPoseAt + ppLipAt, 4 samples per frame) when it is on;
   - each piece of line is coloured by speed against the character's height per second: 🔵 chậm < 1 · 🟡 vừa < 3 · 🔴 nhanh.
   Dragging a dot changes THAT frame: hand / foot = 2-bone IK of the arm / leg (ppIKDrag, 📐 limits apply), head = the head
   turns round the neck, weapon = the holding hand moves by as much (so the weapon follows). The frame becomes a keyframe
   of the layer, one undo step (ppose entry), tweens are rebuilt. Points are cached by every frame's `ver`. ===== */
const QD = { on: false, tr: { hand: 1, foot: 1, head: 1, weapon: 1 }, memo: null };
const QD_COLS = { slow: '#47a3ff', mid: '#ffd23f', fast: '#ff4d4d' };
function qdTracks(rid) {
  const ps = lyrParts(rid), by = r => ps.find(p => p.role === r), out = [];
  if (QD.tr.hand) for (const r of ['foreL', 'foreR']) { const p = by(r); if (p) out.push({ k: 'hand', key: r, p, lab: r === 'foreL' ? 'Tay trái' : 'Tay phải' }); }
  if (QD.tr.foot) for (const r of ['shinL', 'shinR']) { const p = by(r); if (p) out.push({ k: 'foot', key: r, p, lab: r === 'shinL' ? 'Chân trái' : 'Chân phải' }); }
  if (QD.tr.head) { const p = by('head'); if (p && p.parent) out.push({ k: 'head', key: 'head', p, lab: 'Đầu' }); }
  if (QD.tr.weapon) {
    const mine = new Set(ps.map(p => p.id)), P = ppPoseFor0(curFrame());
    for (const w of ppRoots()) { if (!w.prop || mine.has(w.id)) continue; const tg = tgOf(w, P); if (!tg || !mine.has(tg.id)) continue; const hand = ppPart(tg.id); out.push({ k: 'weapon', key: 'w:' + w.id, p: w, hand: hand && hand.parent ? hand : null, lab: lyrName(w) }); }
  }
  return out;
}
// the far end of a prop from its grip (rest coordinates), cached per picture
const QD_FAR = new WeakMap();
function qdFar(p) {
  if (!p.c) return { x: p.px, y: p.py }; const o = QD_FAR.get(p.c); if (o && o.ox === p.ox && o.oy === p.oy) return o.pt;
  const g = p.prop && p.prop.g ? { x: p.ox + p.prop.g.x * p.c.width, y: p.oy + p.prop.g.y * p.c.height } : { x: p.px, y: p.py };
  let best = g, d = -1; for (const q of rkPts(p)) { const e = Math.hypot(q.x - g.x, q.y - g.y); if (e > d) { d = e; best = q; } }
  QD_FAR.set(p.c, { ox: p.ox, oy: p.oy, pt: best }); return best;
}
const qdPt = (t, M) => { if (!M[t.p.id]) return null; const v = t.k === 'weapon' ? qdFar(t.p) : ppTipOf(t.p); return mApply(M[t.p.id], v.x, v.y); };
function qdRange() {
  const sc = sceneList().find(s => S.cur >= s.a && S.cur <= s.b) || { a: 0, b: S.frames.length - 1 };
  return [Math.max(sc.a, S.cur - 60), Math.min(sc.b, S.cur + 60)];
}
// → { rid, h, tr: [{t, dots: [{i, x, y, key}], line: [{x, y, v}]}] }
function qdPoints(rid) {
  const [a, b] = qdRange(), sig = rid + '|' + a + '|' + b + '|' + S.ppSmooth + '|' + Object.values(QD.tr).join('') + '|' + S.frames.slice(a, b + 1).map(f => f.id + ':' + f.ver).join(',');
  if (QD.memo && QD.memo.sig === sig) return QD.memo.out;
  const tracks = qdTracks(rid), FT = frameStartTimes(), box = cgBox(rid), h = box ? box.h : H * 0.5;
  const out = { rid, h, tr: tracks.map(t => ({ t, dots: [], line: [] })) };
  for (let i = a; i <= b; i++) {
    const f = S.frames[i], M = ppMats(ppPoseFor0(f)), key = ppLayerKey(f, rid);
    out.tr.forEach(o => { const w = qdPt(o.t, M); if (w) { o.dots.push({ i, x: w.x, y: w.y, key }); o.line.push({ x: w.x, y: w.y, t: FT[i] / 1000 }); } });
    if (i === b) break;
    const n = S.ppSmooth ? 4 : 1, dur = (FT[i + 1] - FT[i]) / 1000;
    for (let s = 1; s < n; s++) {
      const tIn = dur * s / n, lip = ppLipAt(i, tIn); let P = ppPoseAt(i, tIn); if (lip && lip.mv) P = ppApplyMv(P, lip.mv);
      const M2 = ppMats(P); out.tr.forEach(o => { const w = qdPt(o.t, M2); if (w) o.line.push({ x: w.x, y: w.y, t: FT[i] / 1000 + tIn }); });
    }
  }
  for (const o of out.tr) for (let k = 1; k < o.line.length; k++) { const p = o.line[k - 1], q = o.line[k]; q.v = Math.hypot(q.x - p.x, q.y - p.y) / Math.max(0.005, q.t - p.t) / h; }
  QD.memo = { sig, out }; return out;
}
const qdSpeedCol = v => (v < 1 ? QD_COLS.slow : v < 3 ? QD_COLS.mid : QD_COLS.fast);
function qdDraw(c, f, px) {
  const rid = ppSelChar(); if (!QD.on || !rid) return;
  const D = qdPoints(rid); c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const o of D.tr) {
    for (let k = 1; k < o.line.length; k++) { const p = o.line[k - 1], q = o.line[k]; c.strokeStyle = qdSpeedCol(q.v || 0); c.lineWidth = 3 * px; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
    for (const d of o.dots) {
      c.beginPath(); c.arc(d.x, d.y, (d.key ? 6 : 3.5) * px, 0, Math.PI * 2); c.fillStyle = d.key ? '#fff' : '#20232b'; c.fill(); c.lineWidth = 2 * px; c.strokeStyle = d.key ? '#20232b' : '#fff'; c.stroke();
      if (d.i === S.cur) { c.beginPath(); c.arc(d.x, d.y, 11 * px, 0, Math.PI * 2); c.strokeStyle = '#ff3b9a'; c.lineWidth = 2.5 * px; c.stroke(); }
    }
  }
  c.restore();
}
function qdHit(p) {
  const rid = ppSelChar(); if (!QD.on || !rid) return null;
  const tol = 16 * DPR / vs; let best = null, bd = tol;
  for (const o of qdPoints(rid).tr) for (const d of o.dots) { const e = Math.hypot(d.x - p.x, d.y - p.y) - (d.i === S.cur ? 2 : 0); if (e < bd) { bd = e; best = { o, d }; } }
  return best;
}
function qdDown(p, base) {
  const h = qdHit(p); if (!h) return false;
  const f = S.frames[h.d.i]; action = { ...base, kind: 'ppqd', t: h.o.t, f, rid: ppSelChar(), off: { x: h.d.x - p.x, y: h.d.y - p.y }, before: ppState(f), moved: false };
  return true;
}
function qdMove(a, p) {
  const f = a.f, T = { x: p.x + a.off.x, y: p.y + a.off.y }, t = a.t;
  if (t.k === 'weapon') { if (!t.hand) return; qdWeaponTo(t, T, f, a.rid); } else ppIKDrag(t.p, T, f);
  a.moved = true; f.ver++; requestRender();
}
// the blade turns with the forearm, so moving the hand by the blade's error over-shoots: damped steps, keep the best
function qdWeaponTo(t, T, f, rid) {
  const ids = lyrParts(rid).map(p => p.id), pp = f.pp || (f.pp = {}), snap = () => ids.map(id => (pp[id] ? { ...pp[id] } : null));
  const put = s => ids.forEach((id, k) => { if (s[k]) pp[id] = { ...s[k] }; else delete pp[id]; });
  const err = () => { const now = qdPt(t, ppMats(ppPoseFor0(f))); return now ? { x: T.x - now.x, y: T.y - now.y, d: Math.hypot(T.x - now.x, T.y - now.y) } : null; };
  let best = snap(), e = err(), g = 0.6; if (!e) return;
  for (let it = 0; it < 14 && e.d > 1 && g > 0.02; it++) {
    const M = ppMats(ppPoseFor0(f)), ht = ppTipOf(t.hand), hw = mApply(M[t.hand.id], ht.x, ht.y);
    ppIKDrag(t.hand, { x: hw.x + e.x * g, y: hw.y + e.y * g }, f);
    const e2 = err(); if (e2 && e2.d < e.d) { best = snap(); e = e2; g = Math.min(0.9, g * 1.3); } else { put(best); g *= 0.5; }
  }
  put(best);
}
function qdEnd(a) {
  const f = a.f; if (!a.moved) { if (S.frames.indexOf(f) !== S.cur) selectFrame(S.frames.indexOf(f)); return; }
  ppMarkKey(f, a.rid); pushEntry(ppEntry(f, a.before, ppState(f))); ppRetween(); f.ver++; queueThumbFor(f); scheduleSave(); requestRender();
}
function qdToggle(on = !QD.on) {
  QD.on = !!on; QD.memo = null; $('#qdBtn').classList.toggle('on', QD.on); const r = $('#qdRow'); if (r) r.hidden = !QD.on;
  if (QD.on) { if (S.tool !== 'puppet') setTool('puppet'); toast('〰 Quỹ đạo: 🔵 chậm · 🟡 vừa · 🔴 nhanh. Kéo 1 chấm = sửa dáng frame đó. Không có trong video', 3500); }
  requestRender();
}
$('#qdBtn').addEventListener('click', () => qdToggle());
document.querySelectorAll('#qdRow [data-qdt]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.qdt; QD.tr[k] = QD.tr[k] ? 0 : 1; b.classList.toggle('on', !!QD.tr[k]); QD.memo = null; requestRender(); }));
