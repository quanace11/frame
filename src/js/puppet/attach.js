/* ===== 🎯 Gắn theo + nhìn theo (like Moho's target bone / layer parenting, Animate's attach) =====
   A piece or a layer can follow another piece of any character / layer (a ball layer, a hat, a hand…):
   `p.tg = {id: target part, k, rel: [6], a0}` (saved through ppPartMeta; a new object on every change → automatic undo).
     k = 'pos'  📍 Đi theo: its joint stays at the same spot of the target (rel = target⁻¹·piece when linked)
         'aim'  👀 Xoay hướng về: it turns round its joint so its axis (joint → tip) points at the middle of the target (+ a0)
         'both' 🔗 Gắn chặt: it moves AND turns with the target (piece = target · rel)
   Applied at the end of ppMats (tgApply: the piece and every piece hung on it get the same world change), so drawing,
   touching, ⬚ boxes, export and 🌊 smooth playback all see it. Per frame `f.pp[id].tgo = 1` turns it off (held until the
   next keyframe by ppLerpPose, so a stretch of frames can be off). A dotted line joins the piece to its target in Ghép.
   Set from Thuộc tính: 🎯 Gắn vào… → tap the thing to follow on the frame (tgPick, taken first in ppStart). ===== */
var tgPick = null;   // id of the piece waiting for its target
const TG_KINDS = [['pos', '📍 Đi theo'], ['aim', '👀 Xoay hướng về'], ['both', '🔗 Gắn chặt (đi + xoay theo)']];
// 🥢 người cầm theo frame (qinggong.js): q.tgh = {id, rel, bk?} trên tư thế thay cho p.tg, kiểu 🔗 Gắn chặt
const tgOf = (p, pose) => { const h = pose && pose[p.id] && pose[p.id].tgh; return h && h.id && h.rel ? { id: h.id, k: 'both', rel: h.rel } : p.tg; };
function tgOn(p, pose) { const tg = tgOf(p, pose); return !!(tg && tg.id && tg.id !== p.id && !(pose && pose[p.id] && pose[p.id].tgo) && S.pp.parts.some(x => x.id === tg.id)); }
function tgCenter(t) { return t.c ? { x: t.ox + t.c.width / 2, y: t.oy + t.c.height / 2 } : { x: t.px, y: t.py }; }
function tgUnder(id, anc) {   // is part `id` the same as or hung (at any depth) on part `anc`?
  let p = S.pp.parts.find(x => x.id === id), g = 0;
  while (p && g++ < 40) { if (p.id === anc) return true; const pid = p.parent; p = pid && S.pp.parts.find(x => x.id === pid); }
  return false;
}
// end of ppMats: move / turn constrained pieces (targets first; a few passes settle chains, cycles are refused at link time)
function tgApply(M, pose) {
  const parts = S.pp.parts; let list = null;
  for (const p of parts) if (tgOn(p, pose)) (list = list || []).push(p);
  if (!list) return;
  const done = new Set();
  for (let pass = 0; pass < 3 && done.size < list.length; pass++) for (const p of list) {
    if (done.has(p.id)) continue;
    const tg = tgOf(p, pose), pq = pose?.[p.id], tid = (!pq?.tgh && pq?.viewTarget && ppPart(pq.viewTarget) ? pq.viewTarget : tg.id); if (list.some(o => o !== p && !done.has(o.id) && tgUnder(tid, o.id))) continue;   // its target still moves
    const Mt = M[tid], Mp = M[p.id]; if (!Mt || !Mp) { done.add(p.id); continue; }
    let A = null;
    if (tg.k === 'both' || tg.k === 'pos') {
      let rel = tg.rel;
      if (tid !== tg.id) {
        const src = ppPart(tg.id), dest = ppPart(tid);
        if (src && dest) {
          const a = src.c ? ppTipOf(src) : {x:src.px,y:src.py}, b = dest.c ? ppTipOf(dest) : {x:dest.px,y:dest.py};
          rel = mMul(mT(b.x-a.x,b.y-a.y),rel);
        }
      }
      let want = mMul(Mt, rel); const seat = tg.k === 'both' && hnSeat(p, tid, want, M, pose); if (seat) want = mMul(mT(seat.x, seat.y), want);   // ✋ chuôi nằm ở điểm nắm của hình bàn tay (hand-lib.js)
      if (tg.k === 'both') A = mMul(want, mInv(Mp));
      else { const T = mApply(want, p.px, p.py), W = mApply(Mp, p.px, p.py); A = mT(T.x - W.x, T.y - W.y); }
    } else {
      const t = ppPart(tid), G = mApply(Mt, tgCenter(t).x, tgCenter(t).y), W = mApply(Mp, p.px, p.py), tip = p.tip || ppTipOf(p), E = mApply(Mp, tip.x, tip.y);
      const d = Math.atan2(G.y - W.y, G.x - W.x) + (tg.a0 || 0) - Math.atan2(E.y - W.y, E.x - W.x);
      A = mMul(mMul(mT(W.x, W.y), mR(d)), mT(-W.x, -W.y));
    }
    for (const q of parts) if (tgUnder(q.id, p.id) && M[q.id]) M[q.id] = mMul(A, M[q.id]);
    done.add(p.id);
  }
}
// link piece p to target t (kind k), measured on the frame being edited so nothing jumps
function tgLink(p, tid, k) {
  const f = curFrame(), old = p.tg; p.tg = null;
  const M = ppMats(ppPoseFor(f)), t = ppPart(tid);
  if (!t || !M[tid] || !M[p.id]) { p.tg = old; return false; }
  const tg = { id: tid, k: k || 'pos', rel: mMul(mInv(M[tid]), M[p.id]) };
  const c = tgCenter(t), G = mApply(M[tid], c.x, c.y), W = mApply(M[p.id], p.px, p.py), tip = p.tip || ppTipOf(p), E = mApply(M[p.id], tip.x, tip.y);
  tg.a0 = Math.atan2(E.y - W.y, E.x - W.x) - Math.atan2(G.y - W.y, G.x - W.x);
  p.tg = tg; return true;
}
function tgStartPick(pid) {
  if (!ppPart(pid)) return;
  if (S.tool !== 'puppet') setTool('puppet');
  tgPick = pid; requestRender();
  toast('🎯 Chạm vào thứ muốn ' + ppPart(pid).name + ' đi theo (mảnh khác, nhân vật khác, layer quả bóng…). Chạm chỗ trống = huỷ', 4000);
}
// ppStart calls this first while picking
function tgPickAt(pt, f) {
  if (tgPick == null) return false;
  const p = ppPart(tgPick); tgPick = null;
  const hit = ppHit(pt, ppPoseFor(f), true);
  if (!p || !hit) { toast('Đã huỷ gắn', 1500); requestRender(); return true; }
  if (tgUnder(hit.id, p.id)) { toast('Không gắn vào chính nó hoặc mảnh đang treo trên nó được', 2800); requestRender(); return true; }
  if (hit.tg && tgUnder(p.id, hit.tg.id)) { toast('Hai thứ không thể đi theo nhau vòng tròn', 2800); requestRender(); return true; }
  const k = p.tg ? p.tg.k : (p.parent ? 'aim' : 'pos');
  if (tgLink(p, hit.id, k)) {
    scheduleSave(); S.frames.forEach(fr => fr.ver++); ppSyncBar(); requestRender();
    toast(`🎯 ${p.name} ${k === 'aim' ? 'xoay hướng về' : 'đi theo'} ${hit.name}. Đổi kiểu ở bảng Thuộc tính`, 3000);
  }
  return true;
}
function tgSetKind(p, k) { if (!p.tg) return; tgLink(p, p.tg.id, k); scheduleSave(); S.frames.forEach(fr => fr.ver++); ppSyncBar(); requestRender(); }
function tgRemove(p) { if (!p.tg) return; p.tg = null; scheduleSave(); S.frames.forEach(fr => fr.ver++); ppSyncBar(); requestRender(); toast('Đã bỏ gắn: ' + p.name, 1600); }
// ⏸ off / ▶ on on this frame (or the ☑ chosen frames): held until the next keyframe
function tgToggleFrame(p) {
  const f = curFrame(), off = !((f.pp && f.pp[p.id] && f.pp[p.id].tgo));
  const idx = mselOn && msel.size ? mselIdx() : [S.cur];
  const entries = [];
  for (const i of idx) {
    const fr = S.frames[i]; if (!fr) continue;
    const before = ppState(fr), q = ppQ(fr, p.id); if (off) q.tgo = 1; else delete q.tgo;
    ppMarkKey(fr, p.id); entries.push(ppEntry(fr, before, ppState(fr))); markEdited(fr);
  }
  if (entries.length) pushEntry(entries.length > 1 ? { multi: entries } : entries[0]);
  ppRetween(); ppSyncBar(); updateFrameUI(); requestRender();
  toast(off ? '⏸ Thôi đi theo từ frame này (tới keyframe sau)' : '▶ Đi theo lại từ frame này', 2200);
}
function tgDraw(c, f, px) {
  if (playing || !S.pp) return;
  const P = ppPoseFor(f), M = ppMats(P);
  c.save(); c.lineCap = 'round';
  for (const p of S.pp.parts) {
    if (!p.tg || !ppPart(p.tg.id) || !M[p.id] || !M[p.tg.id]) continue;
    const t = ppPart(p.tg.id), on = tgOn(p, P), A = mApply(M[p.id], p.px, p.py), cc = tgCenter(t), B = mApply(M[t.id], cc.x, cc.y);
    c.setLineDash([2 * px, 6 * px]); c.lineWidth = 3 * px; c.strokeStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
    c.lineWidth = 2 * px; c.strokeStyle = on ? '#00c7be' : 'rgba(160,160,160,.8)'; c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(B.x, B.y, 5 * px, 0, Math.PI * 2); c.fillStyle = on ? '#00c7be' : '#999'; c.fill();
    c.font = `${12 * px}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(on ? '🎯' : '⏸', A.x, A.y - 14 * px);
  }
  if (tgPick != null) { const p = ppPart(tgPick); if (p && M[p.id]) { const A = mApply(M[p.id], p.px, p.py); c.beginPath(); c.arc(A.x, A.y, 14 * px, 0, Math.PI * 2); c.lineWidth = 3 * px; c.strokeStyle = '#00c7be'; c.stroke(); } }
  c.restore();
}
// Thuộc tính rows (props-panel.js), for a layer and for a piece
function tgRows(s) {
  const p = s.p, f = s.f; if (!p) return [];
  const t = p.tg && ppPart(p.tg.id), rows = [];
  const kname = k => (TG_KINDS.find(x => x[0] === k) || TG_KINDS[0])[1];
  rows.push({ k: 'tg', label: '🎯 Gắn vào', type: 'btn', get: () => (p.tg ? p.tg.id + p.tg.k : '') + (tgPick === p.id ? '?' : ''),
    text: () => (tgPick === p.id ? '👆 Chạm thứ muốn theo…' : t ? `${t.name} (đổi…)` : 'Chưa gắn (chọn…)'), run: () => tgStartPick(p.id) });
  if (t) {
    rows.push({ k: 'tgk', label: 'Kiểu', type: 'select', opts: TG_KINDS, get: () => p.tg.k, set: v => tgSetKind(p, v) });
    rows.push({ k: 'tgo', label: 'Ở frame này', type: 'btn', get: () => ((f.pp && f.pp[p.id] && f.pp[p.id].tgo) ? 1 : 0),
      text: () => ((f.pp && f.pp[p.id] && f.pp[p.id].tgo) ? '▶ Đi theo lại' : '⏸ Tắt từ đây') + ' · ' + kname(p.tg.k).split(' ')[0], run: () => tgToggleFrame(p) });
    rows.push({ k: 'tgx', label: 'Bỏ gắn', type: 'btn', get: () => 0, text: () => '✕ Bỏ gắn', run: () => tgRemove(p) });
  }
  return rows;
}
