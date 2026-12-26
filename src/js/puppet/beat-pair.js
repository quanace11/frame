/* ===== 🥢 Ghép hai vai theo nhịp: dữ liệu + đổi phản ứng (docs/ghep-hai-vai.md) =====
   Mốc của 2 người lấy từ f.nh (milestones.js); bảng ở beat-pair-ui.js. File này lo việc khó nhất: ĐỔI PHẢN ỨNG của người bị đánh mà
   người đánh giữ nguyên từng khớp ở từng hình, không thêm / bớt frame.
   🦶 đoạn có trọng lượng: gnGround lấy phần của người kia từ fgPlan với điểm chạm cố định (o.fix), nối mượt 2 đầu vào chuyển động cũ, chỉ
   dựng lại hình của người kia. Nhân vật ghép 1 góc: gnFlat đặt cử chỉ phản ứng (FC_RE của 🥋) đúng lúc chạm.
   Không với tới điểm chạm thì báo, KHÔNG kéo dài tay và không dời người đánh. */
const GN_RE = { block: 'Đỡ', dodge: 'Né', hit: 'Trúng đòn', miss: 'Đánh hụt' };
const gnGroup = g => vwAll().find(q => q[0].vw.g === g);
// đòn ở frame i của 🦶: {i, g người đánh, key, ev}
function gnHitAt(i) { const f = S.frames[i]; if (!f || !f.r3) return null; for (const g in f.r3) { const k = r3KeyOf(f, g), e = k && k.ev; if (rjObj(e) && typeof e.id === 'string' && /^(block|hit|dodge|miss)$/.test(e.kind) && fgGOk(k.g) && ['X', 'Z', 'H'].every(q => Number.isFinite(e[q]))) return { i, g, key: k, ev: e }; } return null; }

/* --- 🦶 --- */
// key 3D → 1 hình của kế hoạch, trong toạ độ sân khấu (bàn chân đi theo khi người dùng đã dời key)
function gnRaw(f, g) {
  const k = r3KeyOf(f, g), st = stgOf(f); if (!k || !st || !fgGOk(k.g)) return null; const w = stgInv(st, k.x, k.y), o = k.g.o ? stgInv(st, k.g.o[0], k.g.o[1]) : w, mv = F => ({ ...F, X: F.X + w.X - o.X, Z: F.Z + w.Z - o.Z });
  return { k, a: { X: w.X, Z: w.Z, yaw: k.yaw, s: k.s }, p: k.p, h: k.h, hh: k.g.hp, vy: Number.isFinite(k.vy) ? k.vy : k.yaw, ph: k.ph, g: { L: mv(k.g.L), R: mv(k.g.R), hp: k.g.hp }, ...(fgWpOk(k.wp) ? { wp: k.wp } : {}) };
}
const gnFlatFoot = q => ['L', 'R'].every(s => /^(lock|pivot)$/.test(q.g[s].m) && !(q.g[s].H > 0.5));
// khoảng được phép đổi của người kia: từ sau việc trước đó của họ tới trước việc kế tiếp
function gnWindow(hit) {
  const g = hit.ev.g, sg = hit.key.sg && hit.key.sg.id, at = i => { const f = S.frames[i], k = f && r3KeyOf(f, g); return k && k.sg && k.sg.id === sg ? k : null; }, idle = k => k.ph && k.ph.r !== 'def' && /^(guard|step)$/.test(k.ph.a), def = k => k.ph && k.ph.r === 'def', near = i => { const h = gnHitAt(i); return h && h.i !== hit.i; };
  if (!at(hit.i)) return null; const fps = Math.max(1, Math.round((fgSegData(sg) || {}).fps || 30)), far = Math.round(1.2 * fps); let a = hit.i, b = hit.i, own = false;
  // về trước: phần đang phản ứng của chính lượt này, rồi phần đứng thủ
  while (a > 0 && hit.i - a < far) { const k = at(a - 1); if (!k || near(a - 1)) break; if (def(k)) { if (own) break; } else if (idle(k)) own = true; else break; a--; }
  let calm = false, stop = S.frames.length - 1; for (let j = hit.i + 1; j < S.frames.length; j++) { const k = at(j); if (!k) { stop = j - 1; break; } if (def(k)) { if (calm && !/^settle$/.test(k.ph.k)) { stop = j - 1; break; } } else if (idle(k)) { if (k.ph.a === 'guard') calm = true; } else { stop = j - 1; break; } const h = gnHitAt(j); if (h && h.ev.g === g) { stop = Math.min(stop, j - Math.round(0.14 * fps)); break; } }
  b = Math.max(hit.i, stop); while (a < hit.i && !gnFlatFoot(gnRaw(S.frames[a], g) || { g: { L: { m: 'air' }, R: { m: 'air' } } })) a++;
  return { a, b, fps };
}
const gnFoot = (p, q, u) => { const e = fgStep01(u), far = Math.hypot(p.X - q.X, p.Z - q.Z); return { X: lerp(p.X, q.X, e), Z: lerp(p.Z, q.Z, e), H: lerp(p.H, q.H, u) + (far > 2 ? Math.sin(Math.PI * e) * Math.min(0.03 * 300, far * 0.25) : 0), yaw: lerp(p.yaw, f3Near(q.yaw, p.yaw), e), pitch: lerp(p.pitch || 0, q.pitch || 0, e) }; };
// giữa 2 hình: thân trên trộn đều, chân tính lại theo bàn chân. feet = bàn chân của hình này
function gnMix(L, p, q, u, feet) {
  const e = fgStep01(u), a = { X: lerp(p.a.X, q.a.X, e), Z: lerp(p.a.Z, q.a.Z, e), yaw: lerp(p.a.yaw, f3Near(q.a.yaw, p.a.yaw), e), s: lerp(p.a.s, q.a.s, e) }, body = { ...a, L }, hh = Math.min(lerp(p.hh, q.hh, e), fgHipMax(body, feet)), o = { a, p: fgLegs(body, f3PMix(p.p, q.p, e), hh, feet), h: 0, hh, vy: lerp(p.vy, f3Near(q.vy, p.vy), e), ph: u < 1 ? p.ph : q.ph, g: { L: feet.L, R: feet.R, hp: hh } };
  const v = p.wp && q.wp && p.wp.id === q.wp.id ? p.wp.dir.map((x, n) => lerp(x, q.wp.dir[n], e)) : null, n = v && Math.hypot(...v); if (p.wp || q.wp) o.wp = v && n > 0.05 ? { ...q.wp, dir: v.map(x => x / n) } : p.wp || q.wp; return o;
}
// kế hoạch của người kia với phản ứng re: {err} hoặc {hit, a, b, keys: [key 3D từng frame], move}
function gnGroundPlan(i, re) {
  const hit = gnHitAt(i); if (!hit) return { err: 'NO_HIT' }; const ga = gnGroup(hit.g), gb = gnGroup(hit.ev.g); if (!ga || !gb || !rjHas(GN_RE, re) || !rjHas(FG_ATK, hit.ev.move)) return { err: 'NO_HIT' };
  const W = gnWindow(hit); if (!W) return { err: 'NO_DEFENDER' }; const { a, b, fps } = W, sg = hit.key.sg.id, d = fgSegData(sg) || {}, n = +(/^fg(\d+)-/.exec(hit.ev.id) || [0, 0])[1], old = (d.beats || [])[n] || {}, g = hit.ev.g, i0 = Math.max(0, a), pre = (i - i0) / fps;
  if (i - i0 < Math.round(0.4 * fps)) return { err: 'SHORT_BEFORE', a, b };
  const st = stgOf(S.frames[i0]), A = fgMan(ga, i, stgOf(S.frames[i]), {}), B = fgMan(gb, i0, st, d.a === g ? d.oa : d.ob), q0 = gnRaw(S.frames[i0], g); if (!A || !B || !q0) return { err: 'NO_DEFENDER' }; B.g = { L: { ...q0.g.L }, R: { ...q0.g.R } }; B.X = q0.a.X; B.Z = q0.a.Z; B.lead = q0.k.g.lead || B.lead;
  const fix = { W: { X: hit.ev.X, Z: hit.ev.Z, H: hit.ev.H }, pre: Math.min(pre - 0.03, 1) }, beat = { by: 'a', atk: hit.ev.move, re, ...(/^hand[LR]$/.test(hit.ev.limb || '') ? { hand: hit.ev.limb.slice(-1) } : {}), ...(hit.ev.ranged ? { ranged: true } : {}), ...(old.speed ? { speed: old.speed } : {}) };
  const P = fgPlan(A, B, [beat], { fps, speed: d.speed || 1, fix, lead: 30 * (d.speed || 1), start: 'step' }), tc = P.marks[0].at, L = fgLen(gb), out = [], evId = hit.ev.id, defW = P.contacts[0] && P.contacts[0].targetWeaponId;
  if (Math.abs(fix.move) > 0.35) return { err: 'TOO_FAR', move: fix.move, a, b };
  const plan = j => P.keys.b[clamp(tc + j - i, 0, P.n)], last = b < S.frames.length - 1 && r3KeyOf(S.frames[b], g) ? gnRaw(S.frames[b], g) : null, inN = Math.min(Math.round(0.2 * fps), Math.max(1, i - a - Math.round(0.27 * fps)));
  // về lại chỗ cũ trước việc kế tiếp: từng chân, thân trộn dần
  const back = last ? Math.min(Math.round(0.6 * fps), b - i - Math.round(0.1 * fps)) : 0; if (last && back < Math.round(0.2 * fps)) return { err: 'SHORT_AFTER', a, b };
  const r0 = b - back, from = last ? plan(r0) : null;
  for (let j = a; j <= b; j++) {
    const f = S.frames[j], key = r3KeyOf(f, g), was = gnRaw(f, g); let q = plan(j); if (!was) return { err: 'NO_DEFENDER' };
    if (j < a + inN) { const u = (j - a) / inN; q = gnMix(L, was, q, u, q.g); }
    if (last && j > r0) { const u = (j - r0) / back, far = s => Math.hypot(from.g[s].X - last.g[s].X, from.g[s].Z - last.g[s].Z) > 1.5 || Math.abs(from.g[s].yaw - last.g[s].yaw) > 2, one = (s, k) => { const v = clamp(u * 2 - k, 0, 1); return { ...gnFoot(from.g[s], last.g[s], v), m: v > 0 && v < 1 && far(s) ? 'step' : 'lock' }; }, rear = fgOther(P.lead.b), feet = { [rear]: one(rear, 0), [P.lead.b]: one(P.lead.b, 1) }, Q = { ...plan(j), wp: from.wp }; q = gnMix(L, Q, last, u, feet); if (u >= 1) { q = { ...last, ph: last.ph }; } }
    const mine = r3KeyOf(S.frames[j], hit.g), t = q.t && mine ? { ...q.t, id: evId, fol: 1, ...(fgTOk(mine.t) && mine.t.id === evId ? { X: mine.t.X, Z: mine.t.Z, H: mine.t.H } : fix.W) } : null;
    const nk = fgKey(stgOf(f), { ...q, t }, { e: key.e, end: key.end, lead: P.lead.b, g: hit.g }); delete nk.ev; out.push(r3Norm({ ...nk, ...(key.sg ? { sg: key.sg } : {}), ...(key.ev ? { ev: key.ev } : {}) }));
  }
  return { hit, a, b, keys: out, move: fix.move, re, n, fps, defW, group: gb, att: ga, seg: sg };
}
// đầu tay / vũ khí đang VẼ của người đánh ở frame j so với chỗ nó phải chạm; phần lệch đó người kia tự theo
function gnGap(R, j) {
  const f = S.frames[j], st = stgOf(f), M = ppMats(ppPoseFor0(f)), at = w => (c3Ok(st.c) ? c3View(st, st.c, w.X, w.Z, w.H) : stgProj(st, w.X, w.Z, w.H)), off = (g, id) => { const k = r3KeyOf(f, id), T = vwShown(f, g); if (!k || !T) return null; const t = fgTOk(k.t) ? { l: k.t.limb, X: k.t.X + k.t.o[0], Z: k.t.Z + k.t.o[1], H: k.t.H + k.t.o[2] } : k.rt ? { l: k.rt.limb, X: k.rt.X, Z: k.rt.Z, H: k.rt.H } : null, p = t && fgTouchPt(fgMapOf(T, !!(f.pp[T.id] || {}).fl), M, t.l), w = p && at(t); return w && { x: p.x - w.x, y: p.y - w.y, s: w.s, k, T }; };
  const u = off(R.att, R.hit.g), v = off(R.group, R.hit.ev.g); return u && v ? { x: u.x - v.x, y: u.y - v.y, z: (v.s || 1) * v.k.s } : null;
}
function gnSettle(R) {
  const gid = R.hit.ev.g, on = j => { const k = S.frames[j] && r3KeyOf(S.frames[j], gid); return k && fgTOk(k.t) && k.t.id === R.hit.ev.id; }; for (let j = R.a; j <= R.b; j++) FG_NUDGE.delete(S.frames[j].id + '|' + gid);
  let max = 0; for (let n = 0; n < 5; n++) {
    const redo = new Set(); max = 0; for (let j = R.a; j <= R.b; j++) { if (!on(j)) continue; const q = gnGap(R, j); if (!q) continue; const e = Math.hypot(q.x, q.y); max = Math.max(max, e); if (e < 0.6) continue; const key = S.frames[j].id + '|' + gid, was = FG_NUDGE.get(key) || { x: 0, y: 0 }, now = { x: was.x + q.x / q.z, y: was.y + q.y / q.z }; if (Math.hypot(now.x, now.y) > 0.2) continue; FG_NUDGE.set(key, now); redo.add(j); for (const s of [-1, 1]) for (let m = j + s; m >= R.a && m <= R.b && !on(m) && (r3KeyOf(S.frames[m], gid) || {}).rt; m += s) { FG_NUDGE.set(S.frames[m].id + '|' + gid, now); redo.add(m); } }
    if (!redo.size) break; const L = [...redo].sort((x, y) => x - y); let from = L[0]; L.forEach((j, m) => { if (L[m + 1] !== j + 1) { r3Bake(R.group, from, j, { force: true }); from = L[m + 1]; } });
  } return max;
}
// tiếng, rung, chớp ở đúng nhịp chạm đổi theo phản ứng mới (chỉ khi lượt này vốn có tiếng)
function gnFx(R) {
  const { i, ev } = R.hit, f = S.frames[i], L = (S.audio && S.audio.sfx) || [], old = L.filter(c => c.frameId === f.id && !c.kb && (/^(punch|slap|whoosh)$/.test(c.kind) || (c.kx && c.ev && String(c.ev).split(':w')[0] === ev.id))), rec = fgSegData(R.seg), any = old.length || L.some(c => c.frameId === f.id && c.kb) || (rec && rec.fx);
  if (S.frames[i].kb && S.frames[i].kb.hit && R.re !== 'hit') kbPut(f, 'hit', 'g' + R.hit.g + '>g' + ev.g, 0);
  if (!any) return; const gone = new Set(old.map(c => c.id)); S.audio = { ...S.audio, sfx: L.filter(c => !gone.has(c.id)) }; for (let k = 0; k < 3; k++) if (S.frames[i + k]) S.frames[i + k].shake = 0; f.flash = false;
  const c = fgContacts(i, i).find(q => q.id === ev.id); if (c) f3Fx([{ version: 1, id: c.id, frameId: f.id, offsetMs: 0, actorId: c.actorId, partId: c.weaponId, targetPartId: c.targetWeaponId, anchor: 'tip', kind: R.re, targetId: c.targetId, strength: c.strength, seed: 0, beat: R.n, move: c.move, limb: c.limb, world: c.world, ...(c.x === null ? {} : { x: c.x, y: c.y }) }]);
}
// ghi (gọi trong 1 ppSnapStep). Trả {gap: px còn hở lúc chạm}
function gnGroundWrite(R) {
  const gid = R.hit.ev.g; R.keys.forEach((k, m) => r3Put(S.frames[R.a + m], gid, k));
  // người đánh: chỉ đổi NHÃN sự kiện của nhịp chạm, dáng và bàn chân không đụng tới
  const f = S.frames[R.hit.i], k = f.r3[R.hit.g], ev = { ...k.ev, kind: R.re }; delete ev.why; delete ev.targetWeaponId; if (R.re === 'miss') ev.why = 'short'; if (R.defW) ev.targetWeaponId = R.defW; r3Put(f, R.hit.g, { ...k, ev });
  for (const j of fgSegFrames(R.seg)) for (const g in S.frames[j].r3) { const q = S.frames[j].r3[g]; if (q.sg && rjObj(q.sg.d) && (q.sg.d.beats || [])[R.n]) r3Put(S.frames[j], g, { ...q, sg: { ...q.sg, d: { ...q.sg.d, beats: q.sg.d.beats.map((b, m) => (m === R.n ? { ...b, re: R.re } : b)) } } }); }
  r3Bake(R.group, R.a, R.b, { force: true }); const gap = gnSettle(R); gnFx(R); return { gap };
}

/* --- cặp mốc của 2 người --- */
// nhãn hiện trên hai hàng
const GN_TAG = { ...NH_ACTS, out: 'Ngoài tầm' }, GN_ATK = /^(atk|counter|miss)$/, GN_COUNTER = 0.6;   // đỡ / né xong mà lấy đà đánh lại trong chừng này giây = phản công
// nhân vật có thể ghép: [{c, name, group, role?}]
function gnChars() {
  const L = bthChars(), has = new Set(L.flatMap(q => q.group.map(r => r.id)));   // nhân vật chỉ 2, 3 mảnh PNG (nửa người, đầu + thân) cũng ghép được
  for (const r of lyrOrder()) if (!has.has(r.id) && !r.vw && !r.pinr && !r.ob && !r.bp && !r.em && !r.prop && lyrParts(r.id).length > 1) L.push({ id: r.id, group: [r], three: false, role: null, name: vwCharName([r]) });
  return L.map(q => ({ c: kbWho(q.group[0].id), name: q.name, group: q.group, role: q.role, ch: q }));
}
// 2 người đánh nhau nhiều nhất (người ra đòn đầu tiên đứng hàng trên), chưa có cặp nào thì 2 nhân vật đầu
function gnMain(chars) {
  const n = new Map(), has = new Set(chars.map(q => q.c)); for (const B of nhBeats()) { const w = Object.keys(B.who).filter(c => has.has(c)); if (w.length !== 2) continue; const k = [...w].sort().join('|'), o = n.get(k) || { w: [w.find(c => GN_ATK.test((B.who[c].hit || {}).m?.a || '')) || w[0]], n: 0, all: w }; o.n++; n.set(k, o); }
  const best = [...n.values()].sort((a, b) => b.n - a.n)[0]; const L = best ? [best.w[0], best.all.find(c => c !== best.w[0])] : chars.slice(0, 2).map(q => q.c), blue = c => (chars.find(q => q.c === c) || {}).role === 'blue'; return blue(L[1]) ? L.reverse() : L;   // trận V3: vai xanh luôn ở hàng trên
}
// các cặp của đúng 2 người A, B: {b, i, t, att, def, re, kind: 'r3' | 'flat', tag: {c: nhãn}, marks, lock}. Cả hai cùng ra đòn: def = null
function gnPairs(A, B) {
  const out = [];
  for (const q of nhBeats()) {
    const H0 = gnHitAt(q.i), foe = H0 && H0.ev.id === q.b ? 'g' + H0.ev.g : null;   // đòn hụt: người kia đứng ngoài tầm nên không có mốc riêng
    if (foe && (foe === A || foe === B) && !q.who[foe]) { const h = (q.who['g' + H0.g] || {}).hit; if (h) q.who[foe] = { hit: { ...h, m: { ...h.m, id: h.m.b + '|' + foe, c: foe, a: 'miss' }, ghost: 1 } }; }
    const a = q.who[A] && q.who[A].hit, b = q.who[B] && q.who[B].hit; if (!a || !b) continue; const ka = !a.ghost && GN_ATK.test(a.m.a || ''), kb = !b.ghost && GN_ATK.test(b.m.a || ''), att = ka ? A : kb ? B : null, def = ka && kb ? null : att === A ? B : A; if (!att) continue;
    const H = H0, r3 = !!foe, at = att === A ? a : b, df = def && (def === A ? a : b), re = !def ? null : r3 ? H.ev.kind : at.m.a === 'miss' ? 'miss' : df.m.a === 'hurt' ? 'hit' : rjHas(GN_RE, df.m.a) ? df.m.a : 'hit', prev = out[out.length - 1];
    const counter = at.m.a === 'counter' || (at.src === 'r3' && at.m.a === 'atk' && prev && prev.def === att && prev.re !== 'hit' && (q.who[att].ant || at).t - prev.end < GN_COUNTER), tag = { [att]: re === 'miss' ? 'miss' : counter ? 'counter' : 'atk' }; if (def) tag[def] = re === 'miss' ? 'out' : re === 'hit' ? 'hurt' : re; else tag[att === A ? B : A] = 'atk';
    const marks = [A, B].flatMap(c => NH_ORDER.map(k => q.who[c][k]).filter(m => m && !m.ghost)); out.push({ b: q.b, i: a.i, t: a.t, att, def, re, end: def ? (q.who[def].rec || df).t : a.t, kind: r3 ? 'r3' : 'flat', tag, marks, own: marks.some(m => m.src === 'own'), lock: marks.filter(m => m.m.lk !== undefined) });
  }
  return out;
}
// dời cả cặp tới giây t: giữ nhịp trong lượt nếu còn chỗ, không thì chỉ dời lúc chạm + thu thế, rồi chỉ lúc chạm. Mốc chạm 2 vai luôn đi cùng nhau
function gnMovePlan(P, t, free) {
  const d = t - P.t, by = L => L.map(q => ({ id: q.m.id, t: q.t + d })), o = { free: free || [] }, open = P.marks.filter(q => q.i > 0), hit = P.marks.filter(q => q.m.k === 'hit'); let first = null;
  for (const L of [open, open.filter(q => q.m.k !== 'ant'), hit]) { if (!L.length) continue; const R = nhPlan(by(L), o); if (R.ok) return R; first = first && first.clash.every(Boolean) ? first : R; }
  return first;
}
// nhãn của mốc đã ghi đi theo phản ứng mới (gọi trong ppSnapStep)
function gnTagWrite(P, re) { const L = P.marks.filter(q => q.src === 'own').map(q => ({ ...q.m, i: q.i, a: q.m.c === P.att ? (re === 'miss' ? 'miss' : q.m.a === 'miss' ? 'atk' : q.m.a) : re === 'miss' ? 'dodge' : re === 'hit' ? 'hurt' : re })); if (L.length) nhRaw(L); }
// ghép tay ở frame i
const gnAdd = (i, att, def, re, a = 'atk') => { const b = newId(); return ppSnapStep(() => { nhRaw([{ c: att, k: 'hit', b, a: re === 'miss' ? 'miss' : a, i }, { c: def, k: 'hit', b, a: re === 'hit' ? 'hurt' : re === 'miss' ? 'dodge' : re, i }]); }).then(() => b); };
// chỗ kiếm chạm / trúng / hụt giữa 2 người mà chưa có cặp nào ở gần (frame gần giờ chạm nhất)
function gnFind(A, B) {
  const T = frameStartTimes(), have = gnPairs(A, B).map(p => p.t), out = []; for (const e of kbScan().events) {
    const a = kbWho(e.by), b = e.to && kbWho(e.to); if (!/^(block|hit|miss)$/.test(e.kind) || a === b || !(a === A && b === B || a === B && b === A)) continue; const i = e.dt > S.frames[e.i].dur / 2000 && e.i < S.frames.length - 1 ? e.i + 1 : e.i;
    if (have.some(t => Math.abs(t - T[i]) < 0.15)) continue; have.push(T[i]); out.push({ i, att: a, def: b, re: e.kind });
  } return out;
}
const gnFindAdd = L => ppSnapStep(() => { nhRaw(L.flatMap(q => { const b = newId(); return [{ c: q.att, k: 'hit', b, a: q.re === 'miss' ? 'miss' : 'atk', i: q.i }, { c: q.def, k: 'hit', b, a: q.re === 'block' ? 'block' : q.re === 'miss' ? 'dodge' : 'hurt', i: q.i }]; })); });

/* --- nhân vật 1 góc (không có bộ xương 3D) --- */
// người kia làm cử chỉ phản ứng của 🥋, dáng đỡ / né / trúng rơi đúng frame chạm; hụt = đứng yên ở dáng thủ. Không thêm frame
async function gnFlatPlan(P, re) {
  const F = S.frames, T = frameStartTimes(), i = P.i, C = gnChars(), D = C.find(q => q.c === P.def), A = C.find(q => q.c === P.att), r = D && bthShown(D.ch, F[i]), ar = A && bthShown(A.ch, F[i]); if (!r || !ar) return { err: 'NO_DEFENDER' };
  const rid = r.id, ok = j => { const q = bthShown(D.ch, F[j]); return !!q && q.id === rid; }; let lo = i, hi = i; while (lo > 0 && !F[lo].scene && ok(lo - 1)) lo--; while (hi < F.length - 1 && !F[hi + 1].scene && ok(hi + 1)) hi++; const wall = hi;
  // không lấn sang việc khác của người này
  for (const q of nhList(P.def)) if (q.m.b !== P.b) { if (q.i < i) lo = Math.max(lo, q.m.k === 'rec' ? q.i : q.m.k === 'hit' ? Math.ceil((q.i + i) / 2) : lo); else if (q.i > i) hi = Math.min(hi, q.m.k === 'ant' ? q.i - 1 : q.m.k === 'hit' ? Math.floor((q.i + i) / 2) : hi); }
  const R = FC_RE[re] || FC_RE.dodge, d = 0.08, mir = fcX(F[i], rid) > fcX(F[i], ar.id), G0 = await ppGesture(R[1], { raw: 1, ch: rid, f0: F[i], mir, dur: d }); if (!G0) return { err: 'NO_ROLE' };
  const kd = fcKeyAt(G0, R[2]) + 1, want = Math.max(0.4, kd * d); let a = i; while (a > lo && T[i] - T[a] < want - 1e-6) a--; if (T[i] - T[a] < 0.12) return { err: 'SHORT_BEFORE', a };
  const ids = lyrParts(rid).map(p => p.id), only = pp => Object.fromEntries(ids.filter(id => pp && pp[id]).map(id => [id, pp[id]])), P0 = only(F[a].pp), G = re === 'miss' ? null : await ppGesture(R[1], { raw: 1, ch: rid, f0: F[a], mir, dur: d }), arr = G ? [P0, ...G.poses.map(only)] : [P0];
  const pre = Math.min(kd * d, T[i] - T[a]), tEnd = T[i] + (G ? (arr.length - 1 - kd) * d : 0.15), at = u => { u = clamp(u, 0, arr.length - 1); const n = Math.min(arr.length - 1, Math.floor(u)); return u === n ? arr[n] : ppLerpPose(arr[n], arr[n + 1], u - n); }, sig = j => JSON.stringify(only(F[j].pp));
  // về lại chuyển động cũ: sau khi phản ứng cũ và mới đều xong
  let b = i; while (b < hi && (T[b] < tEnd + 0.35 - 1e-6 || (b + 1 <= hi && sig(b) !== sig(b + 1) && T[b] < tEnd + 2))) b++; const open = b >= wall && (wall === F.length - 1 || F[wall + 1].scene), back = open ? 0 : Math.min(0.35, (T[b] - T[i]) * 0.6); if (!open && back < 0.12) return { err: 'SHORT_AFTER', b };
  const lean = f => { const m = ppMats(ppPoseFor0(f))[rid]; return Math.atan2(m[1], m[0]) * 180 / Math.PI; }; if (!open && Math.abs(f3Near(lean(F[b]), lean(F[a])) - lean(F[a])) > 50) return { err: 'FALLEN', b };
  const poses = []; for (let j = a; j <= b; j++) { const u = j <= i ? kd * clamp(1 - (T[i] - T[j]) / pre, 0, 1) : kd + (T[j] - T[i]) / d; let q = G ? at(u) : P0; if (back && T[j] > T[b] - back) q = ppLerpPose(q, only(F[b].pp), fgStep01(1 - (T[b] - T[j]) / back)); poses.push(only(q)); }
  return { pair: P, re, rid, arid: ar.id, i, a, b, poses, ids };
}
function gnFlatWrite(R) {
  const F = S.frames, { rid, a, b, i } = R, f = F[i], key = j => { F[j].pp = ppClone(F[j].pp || {}); ppLayerSetKey(F[j], rid, true); };   // frame tự chuyển kề bên thành keyframe để giữ y nguyên dáng đang có
  for (let j = a - 1; j >= 0 && !ppLayerKey(F[j], rid); j--) key(j); for (let j = b + 1; j < F.length && !ppLayerKey(F[j], rid); j++) key(j);
  R.poses.forEach((q, n) => { const g = F[a + n]; g.pp = { ...(g.pp || {}) }; for (const id of R.ids) if (q[id]) g.pp[id] = ppClone(q[id]); else delete g.pp[id]; ppLayerSetKey(g, rid, true); g.ver = (g.ver || 0) + 1; });
  const L = (S.audio && S.audio.sfx) || [], old = new Set(L.filter(c => c.frameId === f.id && !c.kb && (/^(punch|slap|whoosh|crash)$/.test(c.kind) || (c.kx && c.src !== 'stage'))).map(c => c.id)), any = old.size || L.some(c => c.frameId === f.id && c.kb); if (!any) return;
  S.audio = { ...S.audio, sfx: L.filter(c => !old.has(c.id)) }; for (let k = 0; k < 3; k++) if (F[i + k]) F[i + k].shake = 0; f.flash = false; f3Fx([{ version: 1, id: R.pair.b, frameId: f.id, offsetMs: 0, kind: R.re, actorId: R.arid, targetId: rid, strength: 0.8, seed: 0 }]);
}

/* --- đổi phản ứng: 1 bước hoàn tác, trả {ok, warn} hoặc {why} --- */
const GN_WHY = { NO_HIT: 'Không đọc được đòn này nên chưa đổi phản ứng được', NO_DEFENDER: 'Người kia không hiện ở nhịp này', NO_ROLE: 'Người kia chưa có vai trò tay hoặc đầu. Đặt Vai trò cho mảnh trước', SHORT_BEFORE: 'Người kia không đủ thời gian trước lúc chạm. Kéo cặp này ra xa lượt trước rồi đổi lại', SHORT_AFTER: 'Người kia không đủ thời gian sau lúc chạm để về lại việc kế tiếp. Kéo cặp này ra xa lượt sau rồi đổi lại', TOO_FAR: 'Hai người đứng lệch tầm quá nhiều nên phản ứng này không khớp được với đòn', FALLEN: 'Sau lượt này người kia vẫn đang ngã, nên đổi phản ứng sẽ làm họ bật dậy rồi ngã lại' };
async function gnReact(P, re) {
  if (!P.def) return { why: 'Cả hai cùng ra đòn ở nhịp này nên không có phản ứng để đổi' }; if (P.re === re) return { ok: 1, same: 1 };
  if (P.kind === 'r3') {
    const R = gnGroundPlan(P.i, re); if (R.err) return { why: GN_WHY[R.err] }; let w; await ppSnapStep(() => { w = gnGroundWrite(R); gnTagWrite(P, re); }); return { ok: 1, warn: /^(hit|block)$/.test(re) && w.gap > 5 ? `Đòn chạm lệch khoảng ${Math.round(w.gap)} px so với chỗ trúng, vì đòn vốn nhắm theo phản ứng cũ` : '' };
  }
  if (S.frames[P.i].r3 && S.frames[P.i].r3[P.def.slice(1)]) return { why: 'Lượt này dựng bằng xương 3D không khoá chân. Đổi phản ứng trong bảng Đánh nhau 3D hoặc Không chiến' };
  const R = await gnFlatPlan(P, re); if (R.err) return { why: GN_WHY[R.err] }; await ppSnapStep(() => { gnFlatWrite(R); gnTagWrite(P, re); });
  const f = S.frames[P.i], M = ppMats(ppPoseFor0(f)), near = kbScan().events.filter(e => Math.abs(e.i - P.i) <= 2 && kbWho(e.by) === P.att && e.to && kbWho(e.to) === P.def), blades = kbWeapons().filter(p => { const h = kcHolder(f, p.id); return h && !h.bk && M[p.id]; }).length;
  const bad = !blades ? 0 : re === 'block' ? blades > 1 && !near.some(e => e.kind === 'block') : re === 'hit' ? !near.some(e => e.kind === 'hit') : near.some(e => e.kind === 'hit');
  if (!blades && /^(dodge|miss)$/.test(re)) {   // tay không: nắm đấm / bàn chân còn nằm trên hình người kia
    const P0 = ppPoseFor0(f), man = kbPeople({ P: P0, M, i: P.i, lazy: {} }).find(o => o.rid === R.rid); if (man && lyrParts(R.arid).some(p => { if (!/^(fore|shin)/.test(p.role || '') || !M[p.id]) return false; const t = ppTipOf(p); return kbAt(mApply(M[p.id], t.x, t.y), man); })) return { ok: 1, warn: 'Tay hoặc chân của người ra đòn vẫn chạm hình người kia ở nhịp này. Kéo người kia ra xa hơn' };
  }
  return { ok: 1, warn: bad ? (re === 'block' ? 'Hai lưỡi chưa chạm nhau ở nhịp này nên không có tia lửa. Chỉnh tay hoặc xoay kiếm của người đỡ' : re === 'hit' ? 'Lưỡi chưa chạm người kia ở nhịp này. Kéo hai người lại gần hơn' : 'Lưỡi vẫn chạm người kia ở nhịp này. Kéo người kia ra xa hơn') : '' };
}
