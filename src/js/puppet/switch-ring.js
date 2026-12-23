/* ===== 🎭 Vòng đổi hình (switch ring: mouths, eyes, hands…) =====
   Pieces with other pictures (p.alts) get a small 🎭 knob beside them when their character is chosen in Ghép. Press the
   knob and slide: every picture of that piece sits on a ring round the finger; let go on one = this frame shows it (or the
   ☑ frames chosen), a keyframe of that layer, 1 undo step. Let go on the knob = the ring stays open, a tap picks.
   Dòng layer: a small picture in the corner of each cell where a piece changes picture; drag it = that change happens on
   an earlier / later frame (swLgMove). 👄 Điền đủ bộ miệng (#swFillBtn): 8 standard mouths from the Kho hình (code-drawn),
   added to the character's mouth (or a new one on the head); `p.lipv` = which pictures Nhép miệng uses for closed / half /
   open (saved through ppPartMeta). On a forearm / kho hand the same button fills the hand gestures. ===== */
var SWR = null;   // the open ring: {p, c: {x, y}, R, items: [{v, x, y}], hov}
var SW_MOUTHS = ['closed', 'half', 'open', 'o', 'e', 'smile', 'frown', 'grin'];
var SW_HANDS = ['open', 'fist', 'point', 'thumb', 'peace', 'ok', 'wave', 'up'];
function swU() { return DPR / vs; }   // drawing units per screen pixel
function swN(p) { return 1 + ((p && p.alts) || []).filter(a => a && a.c).length; }
function swVAt(f, id) { const q = f && f.pp && f.pp[id]; return (q && q.v) || 0; }
function swLipV(mp, lv) { if (typeof lv === 'string') { const i = swIdx(mp, lv); if (i || (mp.asset && mp.asset.keys && mp.asset.keys[0] === lv)) return i; lv = dlNum(lv); } return mp.lipv ? (mp.lipv[lv >= 0.75 ? 2 : lv >= 0.25 ? 1 : 0] || 0) : Math.round(lv * mp.alts.length); }   // Nhép miệng: which picture
function swMode() { return S.tool === 'puppet' && !!S.pp && !playing && !ppSetup && !HC && !ppPaint && !ppJEOn() && !skMode && !bwMode && !jgMode && !ppPathMode && !ppWalkPick && !tgPick && !ppCutMode && !ppPatchMode; }
function swParts(rid) { return rid ? S.pp.parts.filter(p => (ppCharOf(p) || p.id) === rid && !p.psh && swN(p) > 1) : []; }
function swKnobs(f) {
  const sel = ppPart(ppSel), rid = sel && (ppCharOf(sel) || sel.id); if (!rid || (ppOffAt(f, rid))) return [];
  const pose = ppPoseFor(f), M = ppMats(pose), u = swU();
  return swParts(rid).filter(p => !(pose[p.id] && pose[p.id].h)).map(p => {
    const im = ppImg(p, pose[p.id]), c = mApply(M[p.id], im.x + im.c.width, im.y), o = mApply(M[p.id], im.x + im.c.width / 2, im.y + im.c.height / 2);
    const l = Math.hypot(c.x - o.x, c.y - o.y) || 1;
    return { p, x: c.x + (c.x - o.x) / l * 14 * u, y: c.y + (c.y - o.y) / l * 14 * u };
  });
}
function swOpen(p, at) {
  const n = swN(p), u = swU(), R = Math.max(70, n * 54 / (2 * Math.PI)) * u, items = [];
  for (let v = 0; v < n; v++) { const a = -Math.PI / 2 + 2 * Math.PI * v / n; items.push({ v, x: at.x + Math.cos(a) * R, y: at.y + Math.sin(a) * R }); }
  SWR = { p, c: { x: at.x, y: at.y }, R, items, hov: null }; requestRender();
}
function swClose() { if (SWR) { SWR = null; requestRender(); } }
function swHov(pt) {
  if (!SWR) return null; const u = swU(), d = Math.hypot(pt.x - SWR.c.x, pt.y - SWR.c.y);
  if (d < SWR.R * 0.45) return null;   // still on the knob
  let best = null, bd = 1e9; for (const it of SWR.items) { const e = Math.hypot(it.x - pt.x, it.y - pt.y); if (e < bd) { bd = e; best = it; } }
  return best && (bd < 34 * u || d < SWR.R * 1.6) ? best.v : null;
}
// ppStart: a tap on the open ring / a press on a 🎭 knob
function swStart(pt, base, f) {
  if (SWR) {
    const v = swHov(pt), d = Math.hypot(pt.x - SWR.c.x, pt.y - SWR.c.y);
    if (v != null) { const p = SWR.p; swClose(); swSet(p, v); return true; }
    if (d < SWR.R * 0.45) { swClose(); return true; }
    swClose(); return false;
  }
  if (!swMode()) return false;
  const tol = 20 * swU(); let best = null, bd = tol;
  for (const k of swKnobs(f)) { const d = Math.hypot(k.x - pt.x, k.y - pt.y); if (d <= bd) { bd = d; best = k; } }
  if (!best) return false;
  swOpen(best.p, best); action = { ...base, kind: 'swring' }; return true;
}
function swMove(a, pt) { if (!SWR) return; const v = swHov(pt); if (v !== SWR.hov) { SWR.hov = v; if (v != null && navigator.vibrate) try { navigator.vibrate(8); } catch (e) { /* no vibration */ } requestRender(); } }
function swEnd() {
  if (!SWR) return; const v = SWR.hov, p = SWR.p;
  if (v != null) { swClose(); swSet(p, v); return; }
  requestRender();   // let go on the knob: the ring stays, a tap picks
  try { if (!localStorage.getItem('fs-hint-swr')) { localStorage.setItem('fs-hint-swr', '1'); toast('🎭 Chạm 1 hình trên vòng để đổi. Lần sau: giữ 🎭, trượt tới hình rồi thả', 4000); } } catch (e) { /* private mode */ }
}
function swName(p, v) { if (!v) return 'Hình gốc'; const a = p.alts[v - 1]; return (a && a.name) || 'Hình ' + (v + 1); }
// this frame (or the ☑ frames): piece p shows picture v from here until its next change
function swSet(p, v) {
  const idx = mselOn && msel.size ? mselIdx() : [S.cur];
  if (idx.length === 1) {
    const f = S.frames[idx[0]], before = ppState(f), q = ppQ(f, p.id); if (v) q.v = v; else delete q.v;
    ppMarkKey(f, p.id); pushEntry(ppEntry(f, before, ppState(f))); markEdited(f); ppRetween(); ppSyncBar(); updateFrameUI(); requestRender();
  } else ppSnapStep(() => { for (const i of idx) { const f = S.frames[i], q = ppQ(f, p.id); if (v) q.v = v; else delete q.v; ppMarkKey(f, p.id); f.ver++; } });
  toast(`🎭 ${swName(p, v)}${idx.length > 1 ? ` · ${idx.length} frame` : ''}`, 1200);
}
function swThumb(c, im, x, y, s) { const k = Math.min(s / im.width, s / im.height); c.drawImage(im, x - im.width * k / 2, y - im.height * k / 2, im.width * k, im.height * k); }
function swDraw(c, f, px) {
  if (S.tool !== 'puppet' || !S.pp || playing) return;
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  if (!SWR && swMode()) for (const k of swKnobs(f)) {
    c.beginPath(); c.arc(k.x, k.y, 12 * px, 0, Math.PI * 2); c.fillStyle = 'rgba(60,60,67,.8)'; c.fill(); c.lineWidth = 2 * px; c.strokeStyle = '#fff'; c.stroke();
    c.font = `${13 * px}px sans-serif`; c.fillStyle = '#fff'; c.fillText('🎭', k.x, k.y + px);
  }
  if (SWR && ppPart(SWR.p.id)) {
    const p = SWR.p, cur = swVAt(f, p.id), pics = [p.c, ...(p.alts || []).map(a => a && a.c)];
    c.beginPath(); c.arc(SWR.c.x, SWR.c.y, SWR.R + 34 * px, 0, Math.PI * 2); c.fillStyle = 'rgba(20,22,28,.55)'; c.fill();
    for (const it of SWR.items) {
      const im = pics[it.v], r = (it.v === SWR.hov ? 30 : 24) * px;
      c.beginPath(); c.arc(it.x, it.y, r, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
      c.lineWidth = (it.v === SWR.hov ? 4 : 2) * px; c.strokeStyle = it.v === SWR.hov ? '#ffb21e' : it.v === cur ? '#3cc8be' : 'rgba(0,0,0,.35)'; c.stroke();
      if (im) { c.save(); c.beginPath(); c.arc(it.x, it.y, r - 3 * px, 0, Math.PI * 2); c.clip(); swThumb(c, im, it.x, it.y, r * 1.6); c.restore(); }
    }
    c.beginPath(); c.arc(SWR.c.x, SWR.c.y, 14 * px, 0, Math.PI * 2); c.fillStyle = '#ffb21e'; c.fill();
    c.font = `${14 * px}px sans-serif`; c.fillStyle = '#111'; c.fillText('🎭', SWR.c.x, SWR.c.y + px);
    if (SWR.hov != null) { const it = SWR.items[SWR.hov], t = swName(p, SWR.hov); c.font = `bold ${13 * px}px system-ui,sans-serif`; const w = c.measureText(t).width + 12 * px; c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(it.x - w / 2, it.y + 34 * px, w, 20 * px); c.fillStyle = '#fff'; c.fillText(t, it.x, it.y + 44 * px); }
  }
  c.restore();
}
/* --- Dòng layer: a picture in the corner of each cell where a piece of this layer changes picture --- */
function swLgChanges(rid) {
  const out = [], parts = swParts(rid); if (!parts.length) return out;
  for (let i = 0; i < S.frames.length; i++) {
    const f = S.frames[i]; if (lgHiddenAt(f, rid)) continue;
    for (const p of parts) { const v = swVAt(f, p.id), pv = i ? swVAt(S.frames[i - 1], p.id) : 0; if (v !== pv) { out.push({ i, p, v }); break; } }
  }
  return out;
}
function swLgDraw(x, rid, y, cw, rh, drag) {
  const s = 13;
  for (const ch of swLgChanges(rid)) {
    const i = drag && drag.sw && drag.sw.i === ch.i && drag.sw.p === ch.p ? drag.j : ch.i, x0 = i * cw + cw - s - 1, y0 = y + rh - s - 1;
    x.fillStyle = '#fff'; x.fillRect(x0, y0, s, s); x.strokeStyle = drag && drag.sw && drag.sw.i === ch.i ? '#ffb21e' : '#3cc8be'; x.lineWidth = 1.5; x.strokeRect(x0, y0, s, s);
    const im = ch.v ? ch.p.alts[ch.v - 1] && ch.p.alts[ch.v - 1].c : ch.p.c; if (im) swThumb(x, im, x0 + s / 2, y0 + s / 2, s - 2);
  }
}
function swLgHit(rid, i, ox, oy, cw, rh) { if (ox < cw - 17 || oy < rh - 17) return null; const ch = swLgChanges(rid).find(c => c.i === i); return ch && ch.i > 0 ? ch : null; }
// the change of piece p on frame i happens on frame j instead (between its neighbouring changes), 1 undo step
async function swLgMove(ch, j) {
  const p = ch.p, i = ch.i, all = swLgChanges(ppCharOf(p) || p.id).filter(c => c.p === p).map(c => c.i);
  const prev = Math.max(0, ...all.filter(k => k < i)), nx = Math.min(S.frames.length, ...all.filter(k => k > i));
  j = clamp(j, prev + 1, nx - 1); if (j === i) { lgSync(true); return; }
  const vNew = swVAt(S.frames[i], p.id), vOld = swVAt(S.frames[i - 1], p.id);
  const setV = (f, v) => { const q = ppQ(f, p.id); if (v) q.v = v; else delete q.v; ppMarkKey(f, p.id); f.ver++; };
  await ppSnapStep(() => {
    if (j < i) for (let k = j; k < i; k++) setV(S.frames[k], vNew);
    else { setV(S.frames[i], vOld); for (let k = i + 1; k < j; k++) if (swVAt(S.frames[k], p.id) === vNew) setV(S.frames[k], vOld); setV(S.frames[j], vNew); }
  });
  lgSync(true); toast(`🎭 ${swName(p, vNew)}: frame ${i + 1} → ${j + 1}`, 1600);
}
/* --- 👄 Điền đủ bộ miệng / ✋ Điền đủ bộ tay --- */
function swFillWhat() {
  const sel = ppPart(ppSel); if (!sel) return null; const rid = ppCharOf(sel) || sel.id, mine = S.pp.parts.filter(p => (ppCharOf(p) || p.id) === rid);
  if ((sel.asset && sel.asset.cat === 'hand') || /^fore/.test(sel.role)) return { k: 'hand', sel, rid, mine };
  return { k: 'mouth', sel, rid, mine };
}
function swSync() {
  const b = $('#swFillBtn'); if (!b) return; const w = swFillWhat();
  b.disabled = !w; b.textContent = w && w.k === 'hand' ? '✋ Điền đủ bộ tay' : '👄 Điền đủ bộ miệng';
}
// add the missing standard pictures to piece p, each scaled to p's own picture and centred on it
async function swAddPics(p, cat, keys) {
  const C = ASSET_CATS[cat], have = new Set(((p.asset && p.asset.cat === cat && p.asset.keys) || []).concat((p.alts || []).map(a => a.ak).filter(Boolean)));
  const k = p.asset && p.asset.cat === cat ? p.asset.k : Math.min(p.c.width / C.w, p.c.height / C.h), opt = (p.asset && p.asset.opt) || { ...assetOpt };
  const alts = [...(p.alts || [])]; let n = 0;
  for (const key of keys) {
    if (have.has(key)) continue;
    const c = assetRender(cat, key, k, opt), a = { c, dx: (p.c.width - c.width) / 2, dy: (p.c.height - c.height) / 2, name: C.items[key][0], ak: key };
    await encodeHolder(a); alts.push(a); n++;
  }
  p.alts = alts; return n;
}
function swIdx(p, key) { if (p.asset && p.asset.keys && p.asset.keys[0] === key) return 0; const i = (p.alts || []).findIndex(a => a.ak === key || (p.asset && p.asset.keys && p.asset.keys[(p.alts || []).indexOf(a) + 1] === key)); return i < 0 ? 0 : i + 1; }
async function swFill() {
  const w = swFillWhat(); if (!w) { toast('Chạm chọn nhân vật (hoặc cẳng tay) trước'); return; }
  if (playing) stopPlay();
  if (w.k === 'hand') {
    let hand = w.sel.asset && w.sel.asset.cat === 'hand' ? w.sel : w.mine.find(p => p.parent === w.sel.id && p.asset && p.asset.cat === 'hand');
    if (!hand) { ppSel = w.sel.id; await assetToPart('hand', SW_HANDS); hand = S.pp.parts[S.pp.parts.length - 1]; }
    else await swAddPics(hand, 'hand', SW_HANDS);
    hand.alts.forEach((a, i) => { if (!a.name) a.name = ASSET_CATS.hand.items[hand.asset.keys[i + 1]] ? ASSET_CATS.hand.items[hand.asset.keys[i + 1]][0] : a.name; });
    ppSel = hand.id; S.frames.forEach(f => { f.ver++; queueThumbFor(f); }); ppSyncBar(); scheduleSave(); requestRender();
    toast(`✋ Bộ tay có ${swN(hand)} hình — giữ 🎭 cạnh bàn tay, trượt tới hình muốn rồi thả`, 3500); return hand;
  }
  let mouth = w.mine.find(p => p.role === 'mouth') || w.mine.find(p => p.asset && p.asset.cat === 'mouth');
  if (!mouth) {
    const head = w.mine.find(p => p.role === 'head') || ppPart(w.rid); ppSel = head.id;
    await assetToPart('mouth', SW_MOUTHS); mouth = S.pp.parts[S.pp.parts.length - 1]; mouth.role = 'mouth';
    mouth.alts.forEach((a, i) => { a.name = ASSET_CATS.mouth.items[SW_MOUTHS[i + 1]][0]; a.ak = SW_MOUTHS[i + 1]; });
  } else if (!(await swAddPics(mouth, 'mouth', SW_MOUTHS))) { toast('👄 Miệng này đã đủ bộ'); ppSel = mouth.id; ppSyncBar(); return mouth; }
  mouth.lipv = [swIdx(mouth, 'closed'), swIdx(mouth, 'half'), swIdx(mouth, 'open')];
  ppSel = mouth.id; S.frames.forEach(f => { f.ver++; queueThumbFor(f); }); ppSyncBar(); scheduleSave(); requestRender();
  toast(`👄 Miệng có ${swN(mouth)} hình (Nhép miệng dùng Ngậm · Hé · Há) — giữ 🎭 cạnh miệng, trượt tới hình rồi thả`, 4000);
  return mouth;
}
$('#swFillBtn').addEventListener('click', () => swFill());
