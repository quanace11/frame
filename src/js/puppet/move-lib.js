/* ===== 📜 Thư viện chiêu (Frame VL E8): mẫu chiêu theo vai trò xương, dùng lại cho mọi cặp vai, chỉnh riêng từng lần dùng =====
   Mẫu chiêu (template) = {id, name, k: duo|solo, beats: [{by, atk, re, rg?, rk?}] (duo, như 🥋 fight-choreo.js) | g: id GESTURES
   (solo), sp: ms mỗi hình, str: lực 0..1, snd: tiếng va chạm ('' = tự chọn), shake, flash, ghost (👻 tàn ảnh khi lướt), lock
   (căn điểm chạm), fl (tia tập trung), w: vũ khí cần cầm ('' | staff | sword)}. Mọi tư thế tính theo vai trò (GESTURES), nên mẫu
   dùng được cho 2 vai bất kỳ, khác id. Mẫu có sẵn CQ_TPL + mẫu của tôi ở localStorage `fs-chieu`.
   Lần dùng: cqApply(t, a, b) = 1 bước undo (ppSnapStep): fcApply({raw}) (duo) hoặc ppGesture raw (solo) chèn frame sau frame đang
   xem, rồi lực / tiếng / rung / chớp / tàn ảnh. Frame đầu của lần dùng giữ BẢN SAO mẫu `f.cq = {id, d: {name, a, b, t}}`, các frame
   khác `f.cq = {id}` (H_FKEYS, 3 chỗ lưu; frameCopyOf không chép). ✎ Sửa 1 lần dùng (cqRedo) = gỡ frame của lần đó (+ tiếng ghim
   vào chúng) rồi dựng lại từ bản sao đã sửa, cùng 1 bước undo: mẫu và các lần dùng khác không đổi.
   Trước khi dùng cqCheck báo thiếu khớp (vai trò GESTURES cần, có lật trái/phải) hoặc thiếu vũ khí (🗡 đạo cụ `p.prop.k` đang
   gắn vào tay người ra chiêu ở frame này); người dựng chọn Huỷ hoặc Vẫn dùng. Tiền tố cq / CQ (chiêu). */
GESTURES.sweep = ['🥢 Quét gậy', [{ a: { armR: 200, foreR: 215, armL: 165, foreL: 190 }, torso: 10, dy: 0.03, n: 3, hold: 1 },
  { a: { armR: 25, foreR: 15, armL: 40, foreL: 30 }, torso: -14, dy: 0.05, n: 1, hold: 2, sfx: 'whoosh' }, { n: 3, back: 1 }]];
GESTURES.hop_dodge = ['🦘 Bật né', [{ a: { armL: 140, foreL: 160, armR: 40, foreR: 20, legL: 112, shinL: 80, legR: 68, shinR: 104 }, dy: 0.05, n: 2 },
  { a: { armL: 215, foreL: 235, armR: -35, foreR: -55, legL: 135, shinL: 55, legR: 45, shinR: 125 }, dy: -0.3, torso: -6, n: 2, hold: 2, sfx: 'whoosh' },
  { a: { legL: 112, shinL: 82, legR: 68, shinR: 102 }, dy: 0.04, torso: 0, n: 2 }, { n: 3, back: 1 }]];
GESTURES.qi_gather = ['🌀 Vận khí', [{ a: { armL: 105, foreL: 15, armR: 75, foreR: 165, legL: 115, shinL: 92, legR: 65, shinR: 88 }, dy: 0.04, n: 4 },
  { shiv: 1, hold: 8 }, { a: { armL: 240, foreL: 255, armR: -60, foreR: -75 }, dy: -0.01, head: -6, n: 3, hold: 3, sfx: 'zap' }, { n: 4, back: 1 }]];
FC_ATK.sweep = ['🥢 Quét gậy', 1, 1];
const CQ_W = { staff: ['🥢 gậy', ['staff']], sword: ['🗡 kiếm', ['sword', 'saber']] };
const CQ_D = { sp: 80, str: 0.6, snd: '', shake: true, flash: false, ghost: false, lock: false, fl: false, w: '' };
const CQ_TPL = [
  { id: 'b:punch', name: '👊 Đấm – đỡ', k: 'duo', beats: [{ by: 'a', atk: 'punch', re: 'block' }] },
  { id: 'b:kick', name: '🦵 Đá – né', k: 'duo', beats: [{ by: 'a', atk: 'kick', re: 'dodge' }], ghost: true },
  { id: 'b:sweep', name: '🥢 Quét gậy', k: 'duo', beats: [{ by: 'a', atk: 'sweep', re: 'block' }], w: 'staff', str: 0.7 },
  { id: 'b:slash', name: '⚔ Chém kiếm', k: 'duo', beats: [{ by: 'a', atk: 'slash', re: 'block' }], w: 'sword', str: 0.7 },
  { id: 'b:palm', name: '🖐 Chưởng', k: 'duo', beats: [{ by: 'a', atk: 'palm', re: 'fall' }], str: 1, flash: true, sp: 90 },
  { id: 'b:hop', name: '🦘 Bật né', k: 'duo', beats: [{ by: 'a', atk: 'kick', re: 'dodge', rg: 'hop_dodge', rk: 1 }], ghost: true },
  { id: 'b:qi', name: '🌀 Vận khí', k: 'solo', g: 'qi_gather', sp: 90, snd: 'zap', shake: false, fl: true }
].map(t => ({ ...CQ_D, ...t }));
const CQ_SPEEDS = [[0.5, '×0.5'], [0.75, '×0.75'], [1, '×1'], [1.5, '×1.5'], [2, '×2']];
const CQ_SNDS = ['punch', 'slap', 'crash', 'bonk', 'bang', 'boom', 'zap', 'whoosh'];
let CQ_OUT = null;   // kết quả lần dùng cuối (cho test / báo cáo): {id, frames: [id], hits: [id], ghost: [id], missing}

const cqEsc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function cqMine() { try { const v = JSON.parse(lsGet('fs-chieu') || '[]'); return Array.isArray(v) ? v.filter(t => t && t.id && t.name).map(t => ({ ...CQ_D, ...t })) : []; } catch (e) { softFail('move-lib:cqMine', e); return []; } }
function cqMineSet(list) { lsSet('fs-chieu', JSON.stringify(list)); }
const cqAll = () => [...CQ_TPL, ...cqMine()];
const cqGet = id => cqAll().find(t => t.id === id) || null;
// a clean copy of a template: only known fields, beats that 🥋 knows
function cqClean(t) {
  const o = { ...CQ_D, ...jcopy(t || {}) };
  o.k = o.k === 'solo' ? 'solo' : 'duo';
  o.beats = (Array.isArray(o.beats) ? o.beats : []).filter(b => b && FC_ATK[b.atk] && FC_RE[b.re]).map(b => ({ by: b.by === 'b' ? 'b' : 'a', atk: b.atk, re: b.re, ...(b.rg && GESTURES[b.rg] ? { rg: b.rg, rk: b.rk | 0 } : {}) }));
  if (o.k === 'solo' && !GESTURES[o.g]) o.g = 'qi_gather';
  o.sp = clamp(+o.sp || 80, 30, 300); o.str = clamp(+o.str || 0, 0, 1);
  if (o.snd && !SFX[o.snd]) o.snd = '';
  if (!CQ_W[o.w]) o.w = '';
  for (const k of ['shake', 'flash', 'ghost', 'lock', 'fl']) o[k] = !!o[k];
  return o;
}

/* --- kiểm tra trước khi dùng: khớp + vũ khí --- */
const cqMap = (r, mir) => mir ? r.replace(/L$/, '#').replace(/R$/, 'L').replace(/#$/, 'R') : r;
function cqRolesOf(gid, mir) {
  const G = GESTURES[gid], out = new Set(); if (!G) return out;
  for (const k of G[1]) {
    for (const r of Object.keys(k.a || {})) out.add(cqMap(r, mir));
    for (const r of Object.keys(k.sy || {})) out.add(cqMap(r, mir));
    if (k.head) out.add('head');
    if (k.torso || k.dy || k.dx) out.add('torso');
  }
  return out;
}
function cqHolds(f, rid, kinds) {
  const mine = new Set(lyrParts(rid).map(p => p.id)), P = f.pp || {};
  return S.pp.parts.some(p => p.prop && kinds.includes(p.prop.k) && tgOn(p, P) && mine.has(tgOf(p, P).id));
}
// → [{actor, roles: [role], weapon: 'staff'|'sword'|null}] (rỗng = đủ)
function cqCheck(t, a, b) {
  t = cqClean(t); const f = curFrame(), need = new Map();
  if (!S.pp || !a) return [{ actor: a, roles: ['torso'], weapon: null }];
  const add = (rid, roles) => { if (!rid) return; const s = need.get(rid) || new Set(); for (const r of roles) s.add(r); need.set(rid, s); };
  if (t.k === 'solo') { const mir = b ? fcX(f, a) > fcX(f, b) : false; add(a, cqRolesOf(t.g, mir)); }
  else {
    const mirA = b ? fcX(f, a) > fcX(f, b) : false;
    for (const bt of t.beats) {
      const att = bt.by === 'b' ? b : a, def = att === a ? b : a, ma = att === a ? mirA : !mirA;
      add(att, cqRolesOf(bt.atk, ma)); add(def, cqRolesOf(bt.rg || FC_RE[bt.re][1], !ma));
      if (t.lock && bt.re !== 'dodge') { add(att, FC_LEGS); add(def, FC_LEGS); }
    }
  }
  const out = [];
  for (const [rid, s] of need) {
    const have = new Set(lyrParts(rid).map(p => p.role)), roles = [...s].filter(r => !have.has(r));
    const wields = t.w && (t.k === 'solo' ? rid === a : t.beats.some(bt => (bt.by === 'b' ? b : a) === rid));
    const weapon = wields && !cqHolds(f, rid, CQ_W[t.w][1]) ? t.w : null;
    if (roles.length || weapon) out.push({ actor: rid, roles, weapon });
  }
  return out;
}
function cqMissText(miss, a, b) {
  return miss.map(m => {
    const who = cqEsc(fcName(m.actor, m.actor === a ? 0 : 1)), bits = [];
    if (m.roles.length) bits.push('thiếu khớp ' + m.roles.map(r => (PP_ROLES[r] || r) + ' (' + r + ')').join(', '));
    if (m.weapon) bits.push('chưa cầm ' + CQ_W[m.weapon][0] + ' (🗡 Đạo cụ → 🤲 Cầm)');
    return `<li><b>${who}</b>: ${bits.join('; ')}</li>`;
  }).join('');
}

/* --- dựng 1 lần dùng (bên trong 1 bước undo của người gọi) --- */
function cqCenter(f, rid) { const bx = ppBoxOf(f, rid); if (!bx) return null; return mApply(bx.M, (bx.x0 + bx.x1) / 2, (bx.y0 + bx.y1) / 2); }
async function cqBuild(t, a, b, id, name) {
  const i0 = S.cur, f00 = S.frames[i0], dur = Math.round(t.sp), sfx0 = new Set(((S.audio && S.audio.sfx) || []).map(c => c.id));
  let added = [];
  if (t.k === 'solo') {
    const mir = b ? fcX(f00, a) > fcX(f00, b) : false;
    const g = await ppGesture(t.g, { raw: 1, ch: a, f0: f00, mir, dur: dur / 1000 });
    if (!g || !g.poses.length) return null;
    added = g.poses.map(() => prodHold(f00));
    S.frames.splice(i0 + 1, 0, ...added);
    added.forEach((f, j) => { f.pp = { ...(f.pp || {}) }; f.dur = dur; fcPut(f, a, g.poses[j]); ppLayerSetKey(f, a, true); f.ver = (f.ver || 0) + 1; });
    ppLayerSetKey(f00, a, true);
    const keys = g.isKey.map((v, j) => v ? j : -1).filter(j => j >= 0), peak = keys.length > 1 ? keys[keys.length - 2] : keys[0] || 0;
    S.audio = S.audio || {}; S.audio.sfx = [...(S.audio.sfx || [])];
    if (SFX.whoosh) S.audio.sfx.push({ id: newId(), frameId: added[0].id, kind: 'whoosh', vol: 0.7 });
    if (t.snd && SFX[t.snd]) S.audio.sfx.push({ id: newId(), frameId: added[peak].id, kind: t.snd, vol: 0.9 });
    if (t.shake) added[peak].shake = Math.max(added[peak].shake || 0, 6);
    if (t.fl) for (let j = keys[0] || 0; j <= peak; j++) added[j].sl = { k: 'focus', c: '#fff3c4' };
  } else {
    const n = await fcApply({ a, b, beats: t.beats, dur, fx: true, lock: t.lock, reach: 'step', hitMs: 0, raw: 1 });
    if (!n) return null;
    added = (FC_OUT.added || []).filter(f => S.frames.includes(f));
  }
  // lực: rung + âm lượng; tiếng va chạm thay theo mẫu; chớp
  const k = t.str / 0.6, hits = added.filter(f => f.shake);
  for (const f of hits) { f.shake = t.shake ? Math.max(1, Math.round(f.shake * k)) : 0; if (!f.shake) delete f.shake; f.flash = t.flash || (t.k === 'duo' && !!f.flash && t.str >= 0.5); if (!f.flash) delete f.flash; }
  const mine = new Set(added.map(f => f.id));
  if (S.audio && S.audio.sfx) S.audio.sfx = S.audio.sfx.map(c => {
    if (sfx0.has(c.id) || !mine.has(c.frameId)) return c;
    const o = { ...c, vol: Math.round((0.35 + 0.65 * t.str) * 100) / 100 };
    if (t.snd && !c.kx && c.kind !== 'whoosh' && SFX[t.snd] && t.k === 'duo') o.kind = t.snd;
    return o;
  });
  // 👻 tàn ảnh khi lướt: frame mà một trong hai vai dời ≥ 2,5% chiều cao so với frame trước
  const ghost = [];
  if (t.ghost) {
    let prev = f00;
    for (const f of added) {
      const fast = [a, b].filter(Boolean).some(r => { const p = cqCenter(prev, r), q = cqCenter(f, r); return p && q && Math.hypot(q.x - p.x, q.y - p.y) >= H * 0.025; });
      if (fast) { f.ghost = { n: 2 }; ghost.push(f.id); }
      prev = f;
    }
  }
  added.forEach((f, j) => { f.cq = j ? { id } : { id, d: { name, a, b, t: jcopy(t) } }; });
  CQ_OUT = { id, frames: added.map(f => f.id), hits: hits.map(f => f.id), ghost };
  return added;
}
// remove the frames of a use (and the sounds pinned to them); → index of the frame before it, or -1
function cqDrop(id) {
  const idx = S.frames.map((f, i) => (f.cq && f.cq.id === id ? i : -1)).filter(i => i >= 0);
  if (!idx.length) return -1;
  const gone = new Set(idx.map(i => S.frames[i].id));
  S.frames = S.frames.filter(f => !gone.has(f.id));
  if (S.audio && S.audio.sfx) S.audio.sfx = S.audio.sfx.filter(c => !gone.has(c.frameId));
  return Math.max(0, idx[0] - 1);
}
async function cqApply(t, a, b, o = {}) {
  t = cqClean(t);
  if (!a || (t.k === 'duo' && (!b || a === b))) { toast('Chọn 2 vai khác nhau'); return 0; }
  const miss = cqCheck(t, a, b);
  if (miss.length && !o.force) { CQ_OUT = { missing: miss }; return 0; }
  const id = o.id || newId(), name = o.name || t.name;
  let added = null;
  await ppSnapStep(async () => {
    if (o.id) { const at = cqDrop(o.id); if (at >= 0) S.cur = at; }
    added = await cqBuild(t, a, b, id, name);
    return { addedFrames: added || [] };
  });
  return added ? added.length : 0;
}
// the uses in this project, film order: [{id, i, n, d}]
function cqUses() {
  const out = [], seen = new Map();
  S.frames.forEach((f, i) => { const c = f.cq; if (!c || !c.id) return; let u = seen.get(c.id); if (!u) { u = { id: c.id, i, n: 0, d: null }; seen.set(c.id, u); out.push(u); } u.n++; if (c.d) u.d = c.d; });
  return out.filter(u => u.d);
}
async function cqRemove(id) {
  let n = 0;
  await ppSnapStep(async () => { const before = S.frames.length, at = cqDrop(id); if (at >= 0) S.cur = Math.min(at, S.frames.length - 1); n = before - S.frames.length; return {}; });
  return n;
}

/* --- hộp thoại --- */
function cqOptsHtml(t) {
  const sp0 = t.sp0 || t.sp, fac = Math.round(sp0 / t.sp * 100) / 100;
  return `<div class="fcTpl">Tốc độ ${CQ_SPEEDS.map(([v, l]) => `<button class="chip small${Math.abs(v - fac) < 0.01 ? ' on' : ''}" data-cqsp="${v}">${l}</button>`).join('')}</div>
    <div class="fcTpl"><label>💪 Lực <input id="cqStr" type="range" min="0" max="1" step="0.05" value="${t.str}" aria-label="Lực"></label>
      <label>🔊 Tiếng <select id="cqSnd" aria-label="Tiếng va chạm"><option value="">Tự chọn</option>${CQ_SNDS.filter(k => SFX[k]).map(k => `<option value="${k}"${t.snd === k ? ' selected' : ''}>${cqEsc(SFX[k].label)}</option>`).join('')}</select></label></div>
    <div class="fcTpl"><label><input type="checkbox" id="cqShake"${t.shake ? ' checked' : ''}> Rung</label><label><input type="checkbox" id="cqFlash"${t.flash ? ' checked' : ''}> Chớp trắng</label>
      <label><input type="checkbox" id="cqGhost"${t.ghost ? ' checked' : ''}> 👻 Tàn ảnh khi lướt</label>${t.k === 'duo' ? `<label><input type="checkbox" id="cqLock"${t.lock ? ' checked' : ''}> Căn điểm chạm</label>` : `<label><input type="checkbox" id="cqFl"${t.fl ? ' checked' : ''}> Tia tập trung</label>`}</div>`;
}
function cqBeatsHtml(t) {
  if (t.k !== 'duo') return `<p class="hint">Chiêu 1 người: ${cqEsc((GESTURES[t.g] || ['?'])[0])}</p>`;
  const opts = (M, v) => Object.entries(M).map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}>${x[0]}</option>`).join('');
  return t.beats.map((bt, i) => `<div class="fcBeat" data-cqi="${i}"><b>${i + 1}.</b>
    <select data-cqk="by" aria-label="Ai ra đòn"><option value="a"${bt.by !== 'b' ? ' selected' : ''}>A ra chiêu</option><option value="b"${bt.by === 'b' ? ' selected' : ''}>B ra chiêu</option></select>
    <select data-cqk="atk" aria-label="Đòn">${opts(FC_ATK, bt.atk)}</select><span>→</span>
    <select data-cqk="re" aria-label="Người kia">${opts(FC_RE, bt.re)}</select>${bt.rg ? `<span class="hint">${cqEsc(GESTURES[bt.rg][0])}</span>` : ''}
    <button class="chip small" data-cqdel="${i}" title="Bỏ lượt này">🗑</button></div>`).join('') + '<button class="chip small" id="cqAdd">＋ Thêm lượt</button>';
}
function cqReadOpts(ov, t) {
  const q = s => ov.querySelector(s);
  t.str = clamp(+q('#cqStr').value, 0, 1); t.snd = q('#cqSnd').value; t.shake = q('#cqShake').checked; t.flash = q('#cqFlash').checked; t.ghost = q('#cqGhost').checked;
  if (q('#cqLock')) t.lock = q('#cqLock').checked; if (q('#cqFl')) t.fl = q('#cqFl').checked;
  return t;
}
function cqWire(ov, getT, redraw) {
  ov.addEventListener('change', e => {
    const r = e.target.closest('[data-cqi]'), k = e.target.dataset.cqk, t = getT();
    if (r && k) { const bt = t.beats[+r.dataset.cqi]; bt[k] = e.target.value; if (k === 're') { delete bt.rg; delete bt.rk; } redraw(); }
  });
  ov.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const t = getT();
    if (b.dataset.cqsp) { cqReadOpts(ov, t); t.sp = Math.round((t.sp0 || t.sp) / +b.dataset.cqsp); redraw(); }
    else if (b.dataset.cqdel != null) { cqReadOpts(ov, t); t.beats.splice(+b.dataset.cqdel, 1); redraw(); }
    else if (b.id === 'cqAdd') { cqReadOpts(ov, t); const l = t.beats[t.beats.length - 1]; t.beats.push({ by: l && l.by === 'a' ? 'b' : 'a', atk: 'punch', re: 'block' }); redraw(); }
  });
}
function cqWho(roots, a, b) {
  const ch = v => roots.map((p, i) => `<option value="${p.id}"${p.id === v ? ' selected' : ''}>${cqEsc(fcName(p.id, i))}</option>`).join('');
  return `<div class="fcWho"><label>A <select id="cqA" aria-label="Vai A">${ch(a)}</select></label><label>B <select id="cqB" aria-label="Vai B"><option value="">(không có)</option>${ch(b)}</select></label>
    <button class="chip small" id="cqSwap" title="Đổi bên: B ra chiêu, A đỡ">⇄ Đổi bên</button></div>`;
}
async function cqConfirmMiss(miss, a, b) {
  const v = await modal({ title: '⚠ Chưa đủ để dùng chiêu', html: `<ul class="cqWarn">${cqMissText(miss, a, b)}</ul><p class="hint">Phần thiếu sẽ đứng yên. Gán vai trò cho mảnh (🧩 Mảnh & hình) hoặc cho vai cầm đạo cụ rồi dùng lại.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: 'Vẫn dùng', value: 'go' }] });
  return v === 'go';
}
async function cqGo(t, a, b, o = {}) {
  const miss = cqCheck(t, a, b);
  if (miss.length && !(await cqConfirmMiss(miss, a, b))) return 0;
  const i0 = S.cur, n = await cqApply(t, a, b, { ...o, force: true });
  if (n) {
    toast(`📜 ${o.id ? 'Đã sửa' : 'Đã dùng'} chiêu "${o.name || t.name}": ${n} frame${CQ_OUT && CQ_OUT.ghost && CQ_OUT.ghost.length ? `, 👻 tàn ảnh ở ${CQ_OUT.ghost.length} frame lướt` : ''}. Sửa riêng lần dùng này ở 📜 → 🎬 Lần dùng, mẫu không đổi.`, 4000);
    const s = Math.max(0, Math.min(S.cur, i0)); playRangeOnce = [s, Math.min(S.frames.length - 1, s + n)]; startPlay();
  }
  return n;
}
function cqRoots() { return lyrOrder().filter(p => !p.lh && !p.pinr && !p.prop); }
function cqDialog(tab) {
  if (playing) stopPlay();
  const roots = cqRoots();
  if (!roots.length) { toast('Cần nhân vật ghép trong frame (🧍 Kho nhân vật, ⚽ Cầu thủ mẫu…)', 4000); return; }
  const f = curFrame(), byX = [...roots].sort((p, q) => fcX(f, p.id) - fcX(f, q.id)), sel = ppSelChar();
  let a = roots.some(p => p.id === sel) ? sel : byX[0].id, b = (byX.find(p => p.id !== a) || {}).id || '';
  let cur = cqClean(cqAll()[0]); cur.sp0 = cur.sp; cur.src = CQ_TPL[0].id;
  let mode = tab === 'uses' ? 'uses' : 'tpl', OV = null;
  const cards = () => cqAll().map(t => `<button class="chip${t.id === cur.src ? ' on' : ''}" data-cqt="${cqEsc(t.id)}">${cqEsc(t.name)}${t.w ? ' · ' + CQ_W[t.w][0] : ''}</button>`).join('');
  const usesHtml = () => { const U = cqUses(); return U.length ? U.map(u => `<div class="fcBeat" data-cqu="${u.id}"><b>${u.i + 1}</b> ${cqEsc(u.d.name)} · ${cqEsc(fcName(u.d.a, 0))}${u.d.b ? ' ↔ ' + cqEsc(fcName(u.d.b, 1)) : ''} · ${u.n} frame
      <button class="chip small" data-cqgo="${u.id}" title="Tới frame đầu">▶</button><button class="chip small" data-cqed="${u.id}">✎ Sửa lần này</button><button class="chip small" data-cqrm="${u.id}" title="Gỡ frame của lần dùng này">🗑</button></div>`).join('') : '<p class="hint">Chưa dùng chiêu nào trong phim.</p>'; };
  const body = () => mode === 'uses' ? `<div id="cqUses">${usesHtml()}</div>` : `${cqWho(roots, a, b)}<div class="fcTpl cqCards" id="cqCards">${cards()}</div>
      <div id="cqBeats" class="fcBeats">${cqBeatsHtml(cur)}</div><div id="cqOpts">${cqOptsHtml(cur)}</div><div id="cqStat" class="hint"></div>
      <div class="fcTpl"><input id="cqName" placeholder="Tên mẫu mới" value="" aria-label="Tên mẫu" style="width:150px"><button class="chip small" id="cqSave">💾 Lưu thành mẫu</button>
      <button class="chip small" id="cqFromFc" title="Lấy chuỗi lượt đang đặt ở 🥋 Đánh nhau">📥 Chuỗi 🥋</button><button class="chip small" id="cqDelT"${cur.src && cur.src.startsWith('m:') ? '' : ' disabled'}>🗑 Xoá mẫu</button></div>`;
  return modal({
    title: '📜 Thư viện chiêu',
    html: `<div class="fcTpl"><button class="chip${mode === 'tpl' ? ' on' : ''}" data-cqm="tpl">📚 Mẫu chiêu</button><button class="chip${mode === 'uses' ? ' on' : ''}" data-cqm="uses">🎬 Lần dùng</button></div><div id="cqBody">${body()}</div>
      <p class="hint">Mẫu theo vai trò xương nên dùng cho mọi cặp vai. Chỉnh ở đây chỉ áp cho lần dùng này; 💾 mới đổi thành mẫu.</p>`,
    buttons: [{ label: 'Đóng', value: null }, { label: '✓ Dùng chiêu', value: 'go', primary: true, action: () => {
      const ov = OV; if (mode !== 'tpl') { toast('Chọn 📚 Mẫu chiêu để dùng'); return false; }
      a = ov.querySelector('#cqA').value; b = ov.querySelector('#cqB').value; cqReadOpts(ov, cur);
      if (cur.k === 'duo' && (!b || a === b)) { toast('Chiêu 2 người: chọn A và B khác nhau'); return false; }
      if (cur.k === 'duo' && !cur.beats.length) { toast('Thêm ít nhất 1 lượt'); return false; }
    } }],
    onOpen: (ov, close) => {
      OV = ov;
      const box = () => ov.querySelector('#cqBody');
      const stat = () => { const s = ov.querySelector('#cqStat'); if (!s) return; const m = cqCheck(cur, ov.querySelector('#cqA').value, ov.querySelector('#cqB').value); s.innerHTML = m.length ? `⚠ <ul class="cqWarn">${cqMissText(m, a, b)}</ul>` : '✅ Đủ khớp' + (cur.w ? ' và ' + CQ_W[cur.w][0] : '') + '.'; };
      const redraw = () => { if (mode !== 'tpl') return; ov.querySelector('#cqBeats').innerHTML = cqBeatsHtml(cur); ov.querySelector('#cqOpts').innerHTML = cqOptsHtml(cur); stat(); };
      const full = () => { box().innerHTML = body(); ov.querySelectorAll('[data-cqm]').forEach(x => x.classList.toggle('on', x.dataset.cqm === mode)); if (mode === 'tpl') stat(); };
      full();
      cqWire(ov, () => cur, redraw);
      ov.addEventListener('change', e => { if (e.target.id === 'cqA' || e.target.id === 'cqB') { a = ov.querySelector('#cqA').value; b = ov.querySelector('#cqB').value; stat(); } });
      ov.addEventListener('click', async e => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.cqm) { mode = t.dataset.cqm; full(); }
        else if (t.dataset.cqt) { const T = cqGet(t.dataset.cqt); if (!T) return; cur = cqClean(T); cur.sp0 = cur.sp; cur.src = T.id; full(); }
        else if (t.id === 'cqSwap') { const A = ov.querySelector('#cqA'), B = ov.querySelector('#cqB'); if (!B.value) return; const x = A.value; A.value = B.value; B.value = x; a = A.value; b = B.value; stat(); }
        else if (t.id === 'cqSave') {
          cqReadOpts(ov, cur); const nm = ov.querySelector('#cqName').value.trim() || cur.name + ' (của tôi)';
          const T = cqClean(cur); delete T.sp0; delete T.src; T.id = 'm:' + newId(); T.name = nm; cqMineSet([...cqMine(), T]); cur = cqClean(T); cur.sp0 = cur.sp; cur.src = T.id; full(); toast('💾 Đã lưu mẫu "' + nm + '"');
        } else if (t.id === 'cqDelT' && cur.src && cur.src.startsWith('m:')) { cqMineSet(cqMine().filter(x => x.id !== cur.src)); cur = cqClean(CQ_TPL[0]); cur.sp0 = cur.sp; cur.src = CQ_TPL[0].id; full(); }
        else if (t.id === 'cqFromFc') { const st = fcState(); cur.k = 'duo'; cur.beats = jcopy(st.beats); redraw(); }
        else if (t.dataset.cqgo) { const u = cqUses().find(x => x.id === t.dataset.cqgo); if (u) selectFrame(u.i); }
        else if (t.dataset.cqed) { const id = t.dataset.cqed; close(null); setTimeout(() => cqEditUse(id), 0); }
        else if (t.dataset.cqrm) { await cqRemove(t.dataset.cqrm); full(); }
      });
    }
  }).then(v => { if (v === 'go') return cqGo(cur, a, b); });
}
// ✎ chỉnh riêng 1 lần dùng: bản sao trong frame, không đụng mẫu và các lần khác
function cqEditUse(id) {
  const u = cqUses().find(x => x.id === id); if (!u) { toast('Không tìm thấy lần dùng này'); return; }
  const roots = cqRoots(), t = cqClean(u.d.t); t.sp0 = u.d.t.sp0 || t.sp;
  let a = u.d.a, b = u.d.b || '', OV = null;
  return modal({
    title: '✎ Sửa lần dùng: ' + u.d.name,
    html: `${cqWho(roots, a, b)}<div id="cqBeats" class="fcBeats">${cqBeatsHtml(t)}</div><div id="cqOpts">${cqOptsHtml(t)}</div>
      <p class="hint">Chỉ lần dùng này ở frame ${u.i + 1} được dựng lại. Mẫu chiêu và các lần dùng khác giữ nguyên. 1 lần hoàn tác trả lại như cũ.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Dựng lại lần này', value: 'go', primary: true, action: () => {
      const ov = OV; a = ov.querySelector('#cqA').value; b = ov.querySelector('#cqB').value; cqReadOpts(ov, t);
      if (t.k === 'duo' && (!b || a === b)) { toast('Chọn A và B khác nhau'); return false; }
    } }],
    onOpen: ov => {
      OV = ov;
      const redraw = () => { ov.querySelector('#cqBeats').innerHTML = cqBeatsHtml(t); ov.querySelector('#cqOpts').innerHTML = cqOptsHtml(t); };
      cqWire(ov, () => t, redraw);
      ov.querySelector('#cqSwap').onclick = () => { const A = ov.querySelector('#cqA'), B = ov.querySelector('#cqB'); if (!B.value) return; const x = A.value; A.value = B.value; B.value = x; };
    }
  }).then(async v => {
    if (v !== 'go') return 0;
    // dựng lại tại chỗ cũ: tạm về frame trước lần dùng để kiểm tra khớp / vũ khí đúng frame đó
    const i = cqUses().find(x => x.id === id).i; S.cur = Math.max(0, i - 1);
    return cqGo(t, a, b, { id, name: u.d.name });
  });
}
{ const row = $('#ppGests'), kc = $('#kcBtn') || $('#faBtn') || $('#fcBtn'); if (row) { const b = document.createElement('button'); b.className = 'chip small'; b.id = 'cqBtn'; b.textContent = '📜 Chiêu…'; b.title = 'Thư viện chiêu: đấm – đỡ, đá – né, quét gậy, chém kiếm, chưởng, bật né, vận khí; dùng lại cho mọi cặp vai'; b.addEventListener('click', () => { setTool('puppet'); cqDialog(); }); if (kc) kc.after(b); else row.prepend(b); } }
