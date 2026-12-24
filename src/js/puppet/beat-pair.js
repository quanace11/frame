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
