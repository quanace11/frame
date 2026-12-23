/* ===== 🕊 Không chiến 3D: ghi lên dòng thời gian, xem nháp, đo (docs/khong-chien.md) =====
   Ghi = chèn frame sau frame đang xem, mỗi hình 1 keyframe 3D ở f.r3 của từng nhóm (cùng dạng với đánh nhau dưới đất: ph, g, t, ev, sg).
   Đoạn dựng xong nhớ công thức ở key.sg.d của frame đầu (d.k = 'air') nên mở lại sửa được, kể cả sau khi mở ZIP. Tất cả = 1 bước hoàn tác. */
const afRecipe = id => { const d = id && fgSegData(id); return d && d.k === 'air' ? d : null; };
// chỗ sẽ chèn có vấn đề gì: {from, to, lost} = các keyframe 3D của 2 người nằm sau chỗ chèn sẽ bị nối cứng
function afWhere(i0, replace) { const seg = fgInside(i0); return { inside: seg && seg !== replace ? seg : null }; }
const afMen = (ga, gb, i0, o) => { c3Stage(i0); const st = stgOf(S.frames[i0]); return { st, A: fgMan(ga, i0, st, o.a), B: fgMan(gb, i0, st, o.b) }; };
function afCut(id) { const L = fgSegFrames(id); if (!L.length) return null; const set = new Set(L), gone = new Set(S.frames.filter((_, i) => set.has(i)).map(f => f.id)); S.frames = S.frames.filter(f => !gone.has(f.id)); if (S.audio && S.audio.sfx) S.audio.sfx = S.audio.sfx.filter(c => !gone.has(c.frameId)); const i0 = Math.max(0, L[0] - 1); S.cur = clamp(i0, 0, S.frames.length - 1); return i0; }
async function afApply(ga, gb, o0 = {}) {
  const o = afClean(o0), cam = o0.cam === 'fit' || o0.cam === 'none' ? o0.cam : 'fit', fx = o0.fx !== false, out = { uid: newId(), events: [], contacts: [], frames: [], notes: [] }; let i0 = o0.at === undefined ? S.cur : o0.at;
  await ppSnapStep(async () => {
    if (o0.replace) { const at = afCut(o0.replace); if (at !== null) i0 = at; }
    const { st, A, B } = afMen(ga, gb, i0, o), start = o0.start === 'guard' ? 'guard' : 'step', P = afPlan(A, B, { ...o, uid: out.uid, start }), src = S.frames[i0], added = []; await ensureLoaded(src);
    for (let n = 1; n <= P.n; n++) { const f = frameCopyOf(src, true); f.cam = null; f.shake = 0; f.flash = false; delete f.fc; delete f.c3; delete f.ps; f.dur = 1000 / P.fps; added.push(f); } S.frames.splice(i0 + 1, 0, ...added); loaded.push(...added);
    const id = { a: ga[0].vw.g, b: gb[0].vw.g }, recipe = { v: 1, k: 'air', a: id.a, b: id.b, o, cam, fx, start };
    for (const k of ['a', 'b']) P.keys[k].forEach((q, n) => { if (n) r3Put(S.frames[i0 + n], id[k], r3Norm(fgKey(st, q, { e: 'linear', end: n === P.n ? 1 : 0, lead: P.lead[k], sg: { id: out.uid, ...(n === 1 && k === 'a' ? { d: recipe } : {}) }, g: id[k === 'a' ? 'b' : 'a'] }))); });
    if (cam === 'fit') { for (const j of c3Keys(i0)) if (j > i0 && j <= i0 + P.n) delete S.frames[j].c3; const c = c3Fit(i0 + 1, [ga[0].id, gb[0].id], fgSideOf(P), 1, 0, i0 + P.n); if (c) S.frames[i0 + 1].c3 = c3Norm(c, 'hold'); }
    if (c3Keys(i0).length) c3Bake(i0, { force: true }); else for (const g of [ga, gb]) r3Bake(g, i0 + 1, i0 + P.n, { force: true });
    Object.assign(out, { plan: P, frames: added.map(f => f.id), from: i0 + 1, to: i0 + P.n, notes: P.notes, events: fgEvents(i0, P, ga, gb), contacts: fgContacts(i0 + 1, i0 + P.n) });
    if (fx) f3Fx(out.events.filter(e => /^(swing|hit|block|miss)$/.test(e.kind))); return { addedFrames: added };
  });
  const sh = vwShown(curFrame(), ga); if (sh) ppSel = sh.id; ppSyncBar(); lyrSync(); requestRender(); return out;
}
