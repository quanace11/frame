/* ===== 🤖 window.FrameStudioFight3D: ghép thêm võ thuật có trọng lượng vào API đánh nhau 3D (docs/vo-thuat-r4-r5.md) =====
   createFight / preview không có motion thì chạy y như cũ. motion: 'grounded' = fgPlan / fgApply (cùng đường với bảng 🦶).
   Cùng quy ước: {ok: true, …} | {ok: false, error: {code, message}}; đọc không đổi gì, ghi 1 lệnh = 1 bước hoàn tác. */
const FrameStudioFight3D = (() => {
  const { ERRORS, FSIGN, err, read, later, obj, num, flag, one, frameOf, fighter } = F3_API_KIT, LR = { L: 1, R: 1, auto: 1 }, BASIC = { stagger: 1, horse: 1, bow: 1, empty: 1 };
  Object.assign(ERRORS, { WEAPON_REQUIRED: 'Đòn vũ khí cần đạo cụ đang được cầm ở tay tại frame bắt đầu.', SEGMENT_HERE: 'Frame này nằm giữa một đoạn đã dựng. Chọn frame khác, dùng replaceFrameId để dựng lại, hoặc allowInside: true.', SEGMENT_NOT_FOUND: 'Frame này không thuộc đoạn võ thuật nào.' });
  Object.assign(FSIGN, { getContacts: '({fromFrameId?, toFrameId?}?)', measure: '({fromFrameId?, toFrameId?}?)', getStance: '(groupId)', setStance: '(groupId, stance, values | null)', getSegment: '(frameId?)' });
  const tuneIn = t => { if (t === undefined) return {}; obj(t, 'tune', Object.keys(FG_CH)); for (const c in t) { obj(t[c], `tune.${c}`, Object.keys(FG_TUNE)); for (const k in t[c]) num(t[c][k], `tune.${c}.${k}`, FG_TUNE[k][1], FG_TUNE[k][2]); } return fgTuneClean(t); };
  const sideIn = (q, w) => { if (q === undefined) return {}; obj(q, w, ['lead', 'stance', 'guard']); const o = { lead: one(q.lead, LR, w + '.lead'), stance: one(q.stance, BASIC, w + '.stance'), guard: one(q.guard, FG_GUARDS, w + '.guard') }; for (const k in o) if (o[k] === undefined) delete o[k]; return o; };
  function plan(o) {
    obj(o, 'fight', ['motion', 'fighterA', 'fighterB', 'frameId', 'template', 'beats', 'speed', 'fps', 'camera', 'effects', 'stepIn', 'start', 'tune', 'a', 'b', 'leadFrames', 'tailFrames', 'replaceFrameId', 'allowInside']); const a = fighter(o.fighterA), b = fighter(o.fighterB); if (o.fighterA === o.fighterB) err('INVALID_ARGUMENT', 'fighterA và fighterB phải là 2 nhân vật.'); if ((o.template === undefined) === (o.beats === undefined)) err('INVALID_ARGUMENT', 'Đưa đúng 1 trong 2: template hoặc beats.');
    if (o.beats !== undefined && (!Array.isArray(o.beats) || !o.beats.length || o.beats.length > 30)) err('INVALID_ARGUMENT', 'beats: mảng từ 1 đến 30 lượt.');
    const beats = o.beats ? o.beats.map((q, n) => { const w = `beats[${n}]`; obj(q, w, ['by', 'attack', 'reaction', 'hand', 'ranged', 'speed', 'holdMs', 'distance']); for (const k of ['by', 'attack']) if (q[k] === undefined) err('INVALID_ARGUMENT', `${w}.${k} là bắt buộc.`); const atk = one(q.attack, FG_ATK, w + '.attack'), solo = !!FG_ATK[atk].solo; if (!solo && q.reaction === undefined) err('INVALID_ARGUMENT', `${w}.reaction là bắt buộc.`); if (q.ranged && atk !== 'finger') err('INVALID_ARGUMENT', `${w}.ranged chỉ dùng cho finger.`); const duo = atk === 'clash'; for (const k of ['holdMs', 'distance']) if (q[k] !== undefined && !duo) err('INVALID_ARGUMENT', `${w}.${k} chỉ dùng cho clash.`); const by = one(q.by, duo ? { both: 1 } : solo && atk !== 'swap' ? { a: 1, b: 1, both: 1 } : { a: 1, b: 1 }, w + '.by'); return fgClean({ by, atk, speed: q.speed === undefined ? undefined : num(q.speed, w + '.speed', 0.25, 4), holdMs: q.holdMs === undefined ? undefined : num(q.holdMs, w + '.holdMs', 0, 10000), distance: q.distance === undefined ? undefined : num(q.distance, w + '.distance', 0.5, 6), re: solo ? undefined : one(q.reaction, FG_RE, w + '.reaction'), hand: one(q.hand, LR, w + '.hand'), ranged: flag(q.ranged, w + '.ranged', false) }); }) : FG_TPL[one(o.template, FG_TPL, 'template')][1].map(fgRow);
    let i, replace; if (o.replaceFrameId !== undefined) { if (o.frameId !== undefined) err('INVALID_ARGUMENT', 'Chỉ đưa frameId hoặc replaceFrameId.'); replace = fgSegOf(frameOf(o.replaceFrameId)) || err('SEGMENT_NOT_FOUND'); i = Math.max(0, fgSegFrames(replace)[0] - 1); } else i = frameOf(o.frameId);
    for (const g of [a, b]) if (!vwShown(S.frames[i], g)) err('NOT_VISIBLE', `(${vwCharName(g)})`); for (const [k, g] of [['a', a], ['b', b]]) if (beats.some(bt => bt.by === k && FG_ATK[bt.atk].weapon) && !fgWeaponOf(g, i)) err('WEAPON_REQUIRED', `(${vwCharName(g)})`); if (!replace && !flag(o.allowInside, 'allowInside', false) && fgInside(i)) err('SEGMENT_HERE');
    const opt = { at: i, fps: o.fps === undefined ? 30 : num(o.fps, 'fps', 8, 120), speed: o.speed === undefined ? 1 : num(o.speed, 'speed', 0.25, 4), cam: one(o.camera, FG_CAMS, 'camera', 'none'), fx: flag(o.effects, 'effects', false), stepIn: flag(o.stepIn, 'stepIn', true), start: one(o.start, { step: 1, guard: 1 }, 'start', 'step'), tune: tuneIn(o.tune), a: sideIn(o.a, 'a'), b: sideIn(o.b, 'b'), ...(o.leadFrames === undefined ? {} : { lead: num(o.leadFrames, 'leadFrames', 0, 600, true) }), ...(o.tailFrames === undefined ? {} : { tail: num(o.tailFrames, 'tailFrames', 0, 600, true) }), ...(replace ? { replace } : {}) }; return { a, b, i, beats, opt };
  }
  const beatsOut = L => L.map(b => ({ by: b.by, attack: b.atk, ...(b.re ? { reaction: b.re } : {}), ...(b.hand ? { hand: b.hand } : {}), ...(b.ranged ? { ranged: true } : {}), ...(b.speed ? { speed: b.speed } : {}), ...(b.holdMs !== undefined ? { holdMs: b.holdMs } : {}), ...(b.distance ? { distance: b.distance } : {}) })), notesOut = L => L.map(({ text, ...q }) => ({ ...q, message: text }));
  const marksOut = (P, id) => P.marks.map(m => ({ beat: m.beat, from: id(m.from), ...(m.at === undefined || m.at === null ? {} : { contactAt: id(m.at) }), ...(m.recoil === undefined ? {} : { recoilAt: id(m.recoil) }), to: id(m.to) }));
  // chân dẫn theo bên GIẢI PHẪU của nhân vật (không phải chân gần / xa máy): lúc vào thế và lúc hết đoạn (đòn swap đổi chân)
  const feetOut = P => Object.fromEntries(['a', 'b'].map(k => [k, { leadFoot: P.lead0[k], otherFoot: fgOther(P.lead0[k]), endLeadFoot: P.lead[k] }]));
  const span = o => { const q = o === undefined ? {} : obj(o, 'range', ['fromFrameId', 'toFrameId']); return [q.fromFrameId === undefined ? 0 : frameOf(q.fromFrameId), q.toFrameId === undefined ? S.frames.length - 1 : frameOf(q.toFrameId)]; }, group = id => (typeof id === 'string' && S.pp && vwAll().find(g => g[0].vw.g === id)) || err('GROUP_NOT_FOUND');
  const contactOut = c => ({ contactId: c.id, frameId: c.frameId, frameIndex: c.i, kind: c.kind, attack: c.move, limb: c.limb, strength: c.strength, weaponId: c.weaponId, targetWeaponId: c.targetWeaponId, actorGroupId: c.actorG, targetGroupId: c.targetG, actorLayerId: c.actorId, targetLayerId: c.targetId, world: c.world, x: c.x, y: c.y, ranged: c.ranged, launchFrameId: c.launchFrameId, ...(c.reason ? { reason: c.reason } : {}) });
  const isG = o => rjObj(o) && o.motion === 'grounded', check = o => { if (rjObj(o) && o.motion !== undefined && o.motion !== 'classic' && o.motion !== 'grounded') err('INVALID_ARGUMENT', 'motion: classic, grounded.'); };
  const old = o => { if (!rjObj(o) || o.motion !== 'classic') return o; const q = { ...o }; delete q.motion; return q; };
  Object.assign(FSIGN, { previewGroupFight: '(như createGroupFight; không đổi dự án)', createGroupFight: '( {fighters: [groupId, …], beats: [{by: groupId, target: groupId, attack, reaction, aim?}], frameId?, speed?, camera?, backdrop?, effects?} )' });
  const groupPlan = o => {
    obj(o, 'groupFight', ['fighters', 'beats', 'frameId', 'speed', 'camera', 'backdrop', 'effects']);
    if (!Array.isArray(o.fighters) || o.fighters.length < 3 || o.fighters.length > 6 || new Set(o.fighters).size !== o.fighters.length) err('INVALID_ARGUMENT', 'fighters phải có 3–6 groupId khác nhau.');
    const groups = o.fighters.map(fighter), i = frameOf(o.frameId);
    for (const [n, q] of groups.entries()) if (!vwShown(S.frames[i], q)) err('NOT_VISIBLE', `fighters[${n}] đang ẩn.`);
    if (!Array.isArray(o.beats) || !o.beats.length || o.beats.length > 60) err('INVALID_ARGUMENT', 'beats phải có 1–60 lượt.');
    const beats = o.beats.map((q, n) => { const w = `beats[${n}]`; obj(q, w, ['by', 'target', 'attack', 'reaction', 'aim']);
      for (const k of ['by', 'target', 'attack', 'reaction']) if (q[k] === undefined) err('INVALID_ARGUMENT', `${w}.${k} là bắt buộc.`);
      if (!o.fighters.includes(q.by) || !o.fighters.includes(q.target) || q.by === q.target) err('INVALID_ARGUMENT', `${w}: by và target phải là hai người khác nhau trong fighters.`);
      return { by: q.by, target: q.target, atk: one(q.attack, F3_ATK, w + '.attack'), re: one(q.reaction, F3_RE, w + '.reaction'), aim: one(q.aim, F3_AIM, w + '.aim', 'auto') };
    });
    const bk = o.backdrop === undefined || o.backdrop === null ? o.backdrop : one(o.backdrop, C3_BK, 'backdrop');
    return { groups, i, beats, opt: { speed: one(o.speed, F3_SPD, 'speed', 'normal'), cam: one(o.camera, F3_CAM, 'camera', 'none'), fx: flag(o.effects, 'effects', true), ...(bk === undefined ? {} : { bk }) } };
  };
  const groupSegs = q => q.beats.map(t => ({ a: q.groups.find(g => g[0].vw.g === t.by), b: q.groups.find(g => g[0].vw.g === t.target), beats: [{ by: 'a', atk: t.atk, re: t.re, aim: t.aim }] })), beatOut = t => ({ by: t.by, target: t.target, attack: t.atk, reaction: t.re, aim: t.aim });
  const previewGroupFight = read(o => { const q = groupPlan(o), L = f3Chain(groupSegs(q), q.i, c3StageOf(q.i), q.groups); let at = 0; const beats = L.map((P, n) => { const m = P.marks[0], c = P.contacts[0], b = { ...beatOut(q.beats[n]), from: at + m.from, contactAt: at + m.at, to: at + m.to, zone: c.zone, distance: c.dist3d, reached: !P.notes.length }; at += P.n; return b; }); return { frames: at, durationMs: at * F3_SPD[q.opt.speed][1], beats }; });
  const createGroupFight = later(async o => {
    const q = groupPlan(o), R = await f3Run(groupSegs(q), { ...q.opt, at: q.i, all: q.groups });
    return { addedFrameIds: R.frames, segments: R.segs.map((frameIds, n) => ({ beat: n, actorGroupId: q.beats[n].by, targetGroupId: q.beats[n].target, frameIds })), contacts: R.contacts.map(c => ({ beat: c.seg || 0, by: q.beats[c.seg || 0].by, target: q.beats[c.seg || 0].target, kind: c.kind, zone: c.zone, frameId: c.frameId, error: c.error2d })), beats: q.beats.map(beatOut) };
  }, true);
  const gSchema = () => ({ use: "createFight({motion: 'grounded', …}) / preview({motion: 'grounded', …})", fields: '{fighterA, fighterB, frameId? | replaceFrameId?, template | beats: [{by, attack, reaction?, hand?, ranged?, speed?, holdMs?, distance?}], fps?, speed?, camera?, effects?, stepIn?, start?, tune?, a?, b? (lead: auto|L|R), leadFrames?, tailFrames?, allowInside?}', output: { resolvedFeet: { a: { leadFoot: 'L|R', otherFoot: 'R|L', endLeadFoot: 'L|R' }, b: { leadFoot: 'L|R', otherFoot: 'R|L', endLeadFoot: 'L|R' } } }, footSemantics: 'L/R là chân trái / phải theo giải phẫu của nhân vật, không phải chân gần / xa máy; lật hình không đổi nhãn. leadFoot, otherFoot: lúc vào thế; endLeadFoot: chân dẫn lúc hết đoạn (khác leadFoot khi có đòn swap).', attacks: Object.entries(FG_ATK).map(([id, q]) => ({ id, name: q.name, solo: !!q.solo, both: !!q.solo && id !== 'swap', weapon: !!q.weapon })), reactions: Object.entries(FG_RE).map(([id, name]) => ({ id, name })), stances: Object.entries(FG_STANCES).map(([id, q]) => ({ id, name: q.name, selectable: !!BASIC[id] })), stanceValues: Object.entries(FG_ST_RANGE).map(([id, [min, max]]) => ({ id, name: FG_ST_NAMES[id], min, max })), guards: Object.entries(FG_GUARDS).map(([id, q]) => ({ id, name: q.name })), channels: Object.keys(FG_CH), tune: Object.entries(FG_TUNE).map(([id, [name, min, max, , def]]) => ({ id, name, min, max, default: def })), phases: Object.entries(FG_PH).map(([id, name]) => ({ id, name })), templates: Object.entries(FG_TPL).map(([id, [name, L]]) => ({ id, name, beats: beatsOut(L.map(fgRow)) })), cameras: Object.keys(FG_CAMS) });
  return Object.freeze({
    ...F3_API, version: 1, createGroupFight, previewGroupFight,
    getSchema: read(() => { const { ok, ...s } = F3_API.getSchema(); return ok ? { ...s, motions: ['classic', 'grounded'], groupFight: { function: 'createGroupFight', preview: 'previewGroupFight', participants: '3–6 fighters', beats: '{by: groupId, target: groupId, attack, reaction, aim?}', note: 'Các lượt chạy nối tiếp; người không nằm trong lượt giữ dáng hiện tại (đang nằm thì tới lượt mình mới đứng dậy).' }, grounded: gSchema() } : err('INTERNAL'); }),
    preview: o => { const c = read(check)(o); if (!c.ok) return c; if (!isG(o)) return F3_API.preview(old(o)); return read(q => { const p = plan(q), st = c3StageOf(p.i); if (p.opt.cam === 'fit') delete st.c; const P = fgPlan(fgMan(p.a, p.i, st, p.opt.a), fgMan(p.b, p.i, st, p.opt.b), p.beats, p.opt); return { motion: 'grounded', frames: P.n, fps: P.fps, durationMs: P.n * 1000 / P.fps, resolvedFeet: feetOut(P), beats: marksOut(P, n => n).map((m, n) => ({ ...beatsOut([p.beats[n]])[0], ...m })), contacts: P.contacts.map(e => ({ at: e.t, by: e.by, kind: e.kind, world: { X: e.X, Z: e.Z, H: e.H } })), notes: notesOut(P.notes), warnings: notesOut(fgNeeds([p.a, p.b], p.beats, p.i)) }; })(o); },
    createFight: o => { const c = read(check)(o); if (!c.ok) return Promise.resolve(c); if (!isG(o)) return F3_API.createFight(old(o)); return later(async q => { const p = plan(q), R = await fgApply(p.a, p.b, p.beats, p.opt), P = R.plan, id = n => S.frames[R.from - 1 + n].id; return { motion: 'grounded', segmentId: R.uid, addedFrameIds: R.frames, resolvedFeet: feetOut(P), beats: marksOut(P, id).map((m, n) => ({ ...beatsOut([p.beats[n]])[0], ...m })), contacts: fgContacts(R.from, R.to).map(contactOut), notes: notesOut(P.notes), warnings: notesOut(fgNeeds([p.a, p.b], p.beats, p.i)) }; }, true)(o); },
    getContacts: read(o => ({ contacts: fgContacts(...span(o)).map(contactOut) })),
    measure: read(o => { const [a, b] = span(o), id = q => (q && q.frame !== undefined ? { ...q, frameId: S.frames[q.frame].id } : q), m = fgMeasure(a, b); return { unit: 'px', width: W, height: H, soleLock: id(m.sole), soleEdge: id(m.edge), contact: id(m.contact), lockStart: id(m.start), lockedPhases: m.phases, frames: m.frames, errors: m.errors }; }),
    getStance: read(id => { const g = group(id); return { groupId: id, stances: Object.keys(FG_STANCES).map(k => ({ id: k, name: FG_STANCES[k].name, own: rjHas(fgTab(g), k), values: Object.fromEntries(Object.keys(FG_ST_RANGE).map(q => [q, fgStance(g, k)[q]])) })) }; }),
    setStance: later(async (id, k, v) => { const g = group(id); if (one(k, FG_STANCES, 'stance') === undefined) err('INVALID_ARGUMENT', 'Thiếu stance.'); if (v !== null) { obj(v, 'values', Object.keys(FG_ST_RANGE)); for (const q in v) num(v[q], `values.${q}`, ...FG_ST_RANGE[q]); } await fgSetStance(g, k, v && { ...fgStance(g, k), ...v }); return { groupId: id, stance: k, own: rjHas(fgTab(g), k) }; }, true),
    getSegment: read(id => { const s = fgSegOf(frameOf(id)) || err('SEGMENT_NOT_FOUND'), L = fgSegFrames(s), d0 = fgSegData(s), d = d0 && !d0.k ? d0 : null; return { segmentId: s, frameIds: L.map(i => S.frames[i].id), recipe: d ? { fighterA: d.a, fighterB: d.b, beats: beatsOut(d.beats), fps: d.fps, speed: d.speed, tune: d.tune, stepIn: d.stepIn, start: d.start, camera: d.cam, effects: d.fx, a: d.oa, b: d.ob } : null }; }),
  });
})();
window.FrameStudioFight3D = FrameStudioFight3D;

// ===== Bộ điều phối thống nhất cho AI / công cụ dựng: preview trước, ghi sau =====
window.FrameStudioFightDirector = Object.freeze({
  version: 1,
  getSchema() {
    const air = window.FrameStudioAirFight;
    return {
      version: 1,
      flow: ['plan(input)', 'render(input)'],
      routing: { default: 'FrameStudioFight3D', motion: 'air → FrameStudioAirFight', fighters: '3–6 groupId → group fight' },
      ground: FrameStudioFight3D.getSchema(),
      air: air && typeof air.getSchema === 'function' ? air.getSchema() : null
    };
  },
  plan(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return { ok: false, error: { code: 'INVALID_ARGUMENT', message: 'input phải là object.' } };
    if (Array.isArray(input.fighters)) return FrameStudioFight3D.previewGroupFight(input);
    if (input.motion === 'air') {
      const air = window.FrameStudioAirFight;
      return air && typeof air.preview === 'function' ? air.preview(input) : { ok: false, error: { code: 'UNAVAILABLE', message: 'API không chiến chưa được tải.' } };
    }
    return FrameStudioFight3D.preview(input);
  },
  render(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return Promise.resolve({ ok: false, error: { code: 'INVALID_ARGUMENT', message: 'input phải là object.' } });
    if (Array.isArray(input.fighters)) return FrameStudioFight3D.createGroupFight(input);
    if (input.motion === 'air') {
      const air = window.FrameStudioAirFight;
      return air && typeof air.create === 'function' ? air.create(input) : Promise.resolve({ ok: false, error: { code: 'UNAVAILABLE', message: 'API không chiến chưa được tải.' } });
    }
    return FrameStudioFight3D.createFight(input);
  }
});
