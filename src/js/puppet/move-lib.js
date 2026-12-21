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
   gắn vào tay người ra chiêu ở frame này); người dựng chọn Huỷ hoặc Vẫn dùng. Tiền tố cq / CQ (chiêu).
   🛠 Xưởng chiêu (Frame VL I2): mẫu còn có ch (giây tích lực, cộng vào hình trước lúc phát lực), rs (% tốc độ phát lực: hình từ
   lúc phát tới lúc chạm), rng (px tầm đánh: A lướt tới / lùi cho khoảng cách ngang tới B đúng rng trước khi ra chiêu, frame sau
   dời theo), col (màu tia / đường tốc độ / tàn ảnh), cam (CQ_CAMS: đẩy gần ở cú chạm, rồi về toàn cảnh), sl (💨 đường tốc độ lúc
   phát lực), desc / kw (cho AI). Chiêu 1 người chọn động tác nền bất kỳ trong GESTURES (📚 100 động tác). Sửa / ⧉ nhân bản / xoá /
   lưu mẫu của tôi trong hộp thoại, xem thử hình que 2 vai (cqPvLoop), 📤 cqExportFile / 📥 cqImportText (.fschieu.json, id mới),
   📋 cqCatalog() = danh sách cho AI + cqPick(lời) chọn mẫu hợp nhất. */
GESTURES.sweep = ['🥢 Quét gậy', [{ a: { armR: 200, foreR: 215, armL: 165, foreL: 190 }, torso: 10, dy: 0.03, n: 3, hold: 1 },
  { a: { armR: 25, foreR: 15, armL: 40, foreL: 30 }, torso: -14, dy: 0.05, n: 1, hold: 2, sfx: 'whoosh' }, { n: 3, back: 1 }]];
GESTURES.hop_dodge = ['🦘 Bật né', [{ a: { armL: 140, foreL: 160, armR: 40, foreR: 20, legL: 112, shinL: 80, legR: 68, shinR: 104 }, dy: 0.05, n: 2 },
  { a: { armL: 215, foreL: 235, armR: -35, foreR: -55, legL: 135, shinL: 55, legR: 45, shinR: 125 }, dy: -0.3, torso: -6, n: 2, hold: 2, sfx: 'whoosh' },
  { a: { legL: 112, shinL: 82, legR: 68, shinR: 102 }, dy: 0.04, torso: 0, n: 2 }, { n: 3, back: 1 }]];
GESTURES.qi_gather = ['🌀 Vận khí', [{ a: { armL: 105, foreL: 15, armR: 75, foreR: 165, legL: 115, shinL: 92, legR: 65, shinR: 88 }, dy: 0.04, n: 4 },
  { shiv: 1, hold: 8 }, { a: { armL: 240, foreL: 255, armR: -60, foreR: -75 }, dy: -0.01, head: -6, n: 3, hold: 3, sfx: 'zap' }, { n: 4, back: 1 }]];
FC_ATK.sweep = ['🥢 Quét gậy', 1, 1];
const CQ_W = { staff: ['🥢 gậy', ['staff']], sword: ['🗡 kiếm', ['sword', 'saber']] };
const CQ_D = { sp: 80, str: 0.6, snd: '', shake: true, flash: false, ghost: false, lock: false, fl: false, w: '', ch: 0, rs: 100, rng: 0, col: '', cam: '', sl: false, desc: '', kw: '' };
const CQ_CAMS = [['', 'Giữ nguyên'], ['push', '🔍 Đẩy gần lúc chạm'], ['pushwide', '🔍 Đẩy gần → 🎬 Toàn cảnh']];
const CQ_RS = [50, 75, 100, 125, 150, 200, 300];
const CQ_COL0 = '#fff3c4';
const CQ_TPL = [
  { id: 'b:punch', name: '👊 Đấm – đỡ', k: 'duo', beats: [{ by: 'a', atk: 'punch', re: 'block' }] },
  { id: 'b:kick', name: '🦵 Đá – né', k: 'duo', beats: [{ by: 'a', atk: 'kick', re: 'dodge' }], ghost: true },
  { id: 'b:sweep', name: '🥢 Quét gậy', k: 'duo', beats: [{ by: 'a', atk: 'sweep', re: 'block' }], w: 'staff', str: 0.7 },
  { id: 'b:slash', name: '⚔ Chém kiếm', k: 'duo', beats: [{ by: 'a', atk: 'slash', re: 'block' }], w: 'sword', str: 0.7 },
  { id: 'b:palm', name: '🖐 Chưởng', k: 'duo', beats: [{ by: 'a', atk: 'palm', re: 'fall' }], str: 1, flash: true, sp: 90 },
  { id: 'b:hop', name: '🦘 Bật né', k: 'duo', beats: [{ by: 'a', atk: 'kick', re: 'dodge', rg: 'hop_dodge', rk: 1 }], ghost: true },
  { id: 'b:qi', name: '🌀 Vận khí', k: 'solo', g: 'qi_gather', sp: 90, snd: 'zap', shake: false, fl: true },
  { id: 'b:tpc', name: '🌬 Thanh Phong Chưởng', k: 'duo', beats: [{ by: 'a', atk: 'palm', re: 'fall' }], str: 0.85, flash: true, fl: true, sl: true, sp: 80, ch: 0.8, rs: 150, rng: 600, col: '#ffd84a', snd: 'boom', cam: 'pushwide', desc: 'Tích lực rồi phát chưởng đánh bật đối thủ lùi xa', kw: 'chuong luc phong song thu day lui bat lui' }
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
  for (const k of ['shake', 'flash', 'ghost', 'lock', 'fl', 'sl']) o[k] = !!o[k];
  o.ch = Math.round(clamp(+o.ch || 0, 0, 3) * 10) / 10; o.rs = Math.round(clamp(+o.rs || 100, 50, 300)); o.rng = Math.round(clamp(+o.rng || 0, 0, 4000));
  o.col = /^#[0-9a-f]{6}$/i.test(o.col || '') ? o.col.toLowerCase() : '';
  if (!CQ_CAMS.some(c => c[0] === o.cam)) o.cam = '';
  o.name = String(o.name || 'Chiêu mới').slice(0, 60); o.desc = String(o.desc || '').slice(0, 200); o.kw = String(o.kw || '').slice(0, 200);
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
// 📏 tầm đánh: A lướt tới (hoặc lùi) cho khoảng cách ngang tới B đúng t.rng px; frame sau lần dùng dời theo (không giật về)
function cqApproach(t, a, b) {
  const i0 = S.cur, f00 = S.frames[i0], pa = cqCenter(f00, a), pb = cqCenter(f00, b); if (!pa || !pb) return { frames: [] };
  const s = Math.sign(pb.x - pa.x) || 1, d = Math.round(s * (Math.abs(pb.x - pa.x) - t.rng)); if (Math.abs(d) < 4) return { frames: [] };
  const n = clamp(Math.round(Math.abs(d) / (H * 0.05)), 2, 8), out = [];
  for (let j = 1; j <= n; j++) {
    const g = prodHold(f00), u = j / n; g.dur = Math.round(t.sp); g.ver = (g.ver || 0) + 1;
    fcShift(g, a, d * u * u * (3 - 2 * u), 0); ppLayerSetKey(g, a, true); ppLayerSetKey(g, b, true); out.push(g);
  }
  for (const f of S.frames.slice(i0 + 1)) if (f.pp && f.pp[a]) { fcShift(f, a, d, 0); f.ver = (f.ver || 0) + 1; }
  ppLayerSetKey(f00, a, true);
  S.frames.splice(i0 + 1, 0, ...out); S.cur = i0 + out.length;
  return { frames: out, mv: { a, d } };
}
// 🎥 camera theo mẫu: đẩy gần vào giữa 2 vai tới lúc chạm, rồi (pushwide) lùi về toàn cảnh; hết chiêu thì trả camera cũ
function cqCam(t, added, hit, a, b, id) {
  if (!t.cam || !added.length) return;
  const fi = S.frames.indexOf(added[0]), fh = S.frames.indexOf(added[hit]), last = S.frames.indexOf(added[added.length - 1]); if (fi < 0 || fh < 0) return;
  const before = camAt(fi, 0), T = frameStartTimes(), F = added[hit], pa = cqCenter(F, a), pb = b ? cqCenter(F, b) : null;
  if (!pa) return;
  const mid = pb ? { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 } : pa, z = 1.35 + 0.45 * t.str;
  if (fh > fi) added[0].cam = { ...camClamp({ z, x: mid.x, y: mid.y }), tr: 'smooth', d: Math.max(0.1, T[fh] - T[fi]), e: 'in', k: 'cq' };
  else added[0].cam = { ...camClamp({ z, x: mid.x, y: mid.y }), tr: 'cut', k: 'cq' };
  let end = { z, x: mid.x, y: mid.y };
  if (t.cam === 'pushwide' && fh < last) { const g = S.frames[fh + 1]; g.cam = { ...camClamp({ z: 1, x: W / 2, y: H / 2 }), tr: 'smooth', d: Math.max(0.2, T[last + 1] - T[fh + 1]), e: 'out', k: 'cq' }; end = { z: 1, x: W / 2, y: H / 2 }; }
  const nx = S.frames[last + 1];
  if (nx && !nx.cam && (Math.abs(end.z - before.z) > 0.01 || Math.hypot(end.x - before.x, end.y - before.y) > 1)) nx.cam = { ...camClamp(before), tr: 'cut', k: 'cq', cq: id };
}
async function cqBuild(t, a, b, id, name) {
  const sfx0 = new Set(((S.audio && S.audio.sfx) || []).map(c => c.id));
  const ap = t.k === 'duo' && t.rng && b ? cqApproach(t, a, b) : { frames: [] }, pre = ap.frames;
  const i0 = S.cur, f00 = S.frames[i0], dur = Math.round(t.sp), col = t.col || CQ_COL0;
  let added = [], sw = 0, hit = 0;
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
    if (t.fl) for (let j = keys[0] || 0; j <= peak; j++) added[j].sl = { k: 'focus', c: col };
    const kp = keys.filter(j => j < peak); hit = peak; sw = kp.length ? kp[kp.length - 1] + 1 : Math.max(0, peak - 1);
  } else {
    const n = await fcApply({ a, b, beats: t.beats, dur, fx: true, lock: t.lock, reach: 'step', hitMs: 0, raw: 1 });
    if (!n) return null;
    added = (FC_OUT.added || []).filter(f => S.frames.includes(f));
    const at = id => added.findIndex(f => f.id === id), ev = FC_OUT.events || [];
    const e1 = ev.find(x => x.kind === 'swing'), e2 = ev.find(x => /^(hit|block|dodge|miss)$/.test(x.kind));
    hit = e2 ? Math.max(0, at(e2.frameId)) : Math.max(0, added.findIndex(f => f.shake)); sw = e1 ? Math.max(0, at(e1.frameId)) : Math.max(0, hit - 1);
    if (sw > hit) sw = Math.max(0, hit - 1);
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
  // ⏳ tích lực: hình ngay trước lúc phát lực giữ thêm ch giây; ⚡ phát lực: hình từ lúc phát tới lúc chạm nhanh / chậm theo rs %
  const chg = Math.max(0, sw - 1), r0 = Math.max(sw, chg + 1);   // swing ở hình đầu: hình đó là hình tích lực, phát lực từ hình sau
  for (let j = r0; j < hit; j++) added[j].dur = Math.max(16, Math.round(t.sp * 100 / t.rs));
  if (t.ch) { const g = added[chg]; g.dur = (g.dur || dur) + Math.round(t.ch * 1000); if (t.fl && !g.sl) g.sl = { k: 'focus', c: col }; }
  if (t.k === 'duo' && t.fl) added[hit].sl = { k: 'focus', c: col };
  if (t.sl) for (let j = r0; j < hit; j++) if (!added[j].sl) added[j].sl = { k: 'h', c: col };
  added = [...pre, ...added];
  const H0 = pre.length;
  // 👻 tàn ảnh khi lướt: frame mà một trong hai vai dời ≥ 2,5% chiều cao so với frame trước
  const ghost = [];
  if (t.ghost) {
    let prev = S.frames[Math.max(0, S.frames.indexOf(added[0]) - 1)];
    for (const f of added) {
      const fast = [a, b].filter(Boolean).some(r => { const p = cqCenter(prev, r), q = cqCenter(f, r); return p && q && Math.hypot(q.x - p.x, q.y - p.y) >= H * 0.025; });
      if (fast) { f.ghost = { n: 2, ...(t.col ? { c: t.col } : {}) }; ghost.push(f.id); }
      prev = f;
    }
  }
  cqCam(t, added, hit + H0, a, b, id);
  added.forEach((f, j) => { f.cq = j ? { id } : { id, d: { name, a, b, t: jcopy(t), ...(ap.mv ? { mv: ap.mv } : {}) } }; });
  CQ_OUT = { id, frames: added.map(f => f.id), hits: hits.map(f => f.id), ghost, pre: pre.map(f => f.id), swing: added[sw + H0].id, hit: added[hit + H0].id, charge: added[chg + H0].id };
  return added;
}
// remove the frames of a use (and the sounds pinned to them); → index of the frame before it, or -1
function cqDrop(id) {
  const idx = S.frames.map((f, i) => (f.cq && f.cq.id === id ? i : -1)).filter(i => i >= 0);
  if (!idx.length) return -1;
  const gone = new Set(idx.map(i => S.frames[i].id)), d0 = S.frames[idx[0]].cq.d, mv = d0 && d0.mv;
  // 📏 lần dùng đã dời A ở các frame sau: trả lại chỗ cũ
  if (mv && ppPart(mv.a)) for (const f of S.frames.slice(idx[idx.length - 1] + 1)) if (f.pp && f.pp[mv.a]) { fcShift(f, mv.a, -mv.d, 0); f.ver = (f.ver || 0) + 1; }
  const nx = S.frames[idx[idx.length - 1] + 1]; if (nx && nx.cam && nx.cam.cq === id) delete nx.cam;   // 🎥 key trả camera cũ của lần dùng này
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

/* --- 🛠 Xưởng chiêu (I2): mẫu của tôi, xuất / nhập, danh sách cho AI --- */
// lưu mẫu của tôi: id có sẵn (m:…) thì ghi đè, không thì thêm mới; → mẫu đã lưu
function cqSaveMine(t, asNew) {
  const T = cqClean(t); delete T.sp0; delete T.src;
  const list = cqMine();
  if (!asNew && T.id && T.id.startsWith('m:') && list.some(x => x.id === T.id)) { cqMineSet(list.map(x => x.id === T.id ? T : x)); return T; }
  T.id = 'm:' + newId(); cqMineSet([...list, T]); return T;
}
const cqDup = t => cqSaveMine({ ...t, name: String(t.name || 'Chiêu').slice(0, 48) + ' (bản sao)' }, true);
function cqDelMine(id) { const l = cqMine(), r = l.filter(x => x.id !== id); cqMineSet(r); return l.length - r.length; }
// 📤 mẫu của tôi ra file .fschieu.json (ids = null: tất cả)
function cqExportBlob(ids) {
  const list = cqMine().filter(t => !ids || ids.includes(t.id)).map(t => cqClean(t));
  return list.length ? new Blob([JSON.stringify({ fschieu: 1, list }, null, 1)], { type: 'application/json' }) : null;
}
async function cqExportFile(ids) {
  const b = cqExportBlob(ids); if (!b) { toast('Chưa có mẫu của tôi để xuất (💾 Lưu một chiêu trước)', 3500); return false; }
  await deliverFile(b, `chieu-${(ids || cqMine()).length}.fschieu.json`); return true;
}
// 📥 nhập: mỗi mẫu 1 id mới (không đè mẫu có sẵn), trùng tên thì thêm "(nhập)"; → số mẫu đã thêm
function cqImportText(txt) {
  let o; try { o = JSON.parse(txt); } catch (e) { o = null; }
  const list = o && o.fschieu === 1 && Array.isArray(o.list) ? o.list : (o && o.name && (o.beats || o.g) ? [o] : null);
  if (!list) { toast('File không phải mẫu chiêu (.fschieu.json)', 3000); return 0; }
  const mine = cqMine(), names = new Set(cqAll().map(t => t.name)); let n = 0;
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const T = cqClean(raw); delete T.sp0; delete T.src;
    if (T.k === 'duo' && !T.beats.length) continue;
    T.id = 'm:' + newId(); if (names.has(T.name)) T.name = T.name.slice(0, 52) + ' (nhập)';
    names.add(T.name); mine.push(T); n++;
  }
  cqMineSet(mine);
  return n;
}
function cqPickFile() {
  return new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => { const f = inp.files && inp.files[0]; res(f ? cqImportText(await f.text()) : 0); };
    inp.click();
  });
}
// 📋 danh sách cho AI: mỗi mẫu = id, tên, kiểu, các lượt / động tác nền, vai trò xương cần, vũ khí, hiệu ứng
function cqCatalog() {
  return cqAll().map(t0 => {
    const t = cqClean(t0), roles = new Set(), base = t.k === 'solo' ? [(GESTURES[t.g] || ['?'])[0]] : t.beats.map(b => `${b.by.toUpperCase()}: ${FC_ATK[b.atk][0]} → ${(b.rg ? GESTURES[b.rg][0] : FC_RE[b.re][0])}`);
    const gs = t.k === 'solo' ? [t.g] : t.beats.flatMap(b => [b.atk, b.rg || FC_RE[b.re][1]]);
    for (const g of gs) for (const r of cqRolesOf(g, false)) roles.add(r.replace(/[LR]$/, ''));
    return { id: t.id, name: t.name, kind: t.k === 'solo' ? 'solo' : 'duo', people: t.k === 'solo' ? 1 : 2, base, weapon: t.w || null, roles: [...roles].sort(),
      effects: { chargeSec: t.ch, releasePct: t.rs, rangePx: t.rng || null, color: t.col || null, strengthPct: Math.round(t.str * 100), sound: t.snd || 'auto', camera: t.cam || 'none',
        shake: t.shake, flash: t.flash, ghost: t.ghost, focusLines: t.fl, speedLines: t.sl }, desc: t.desc, mine: t.id.startsWith('m:') };
  });
}
function cqAiText() {
  return 'Frame Studio – danh sách mẫu chiêu (📜). Chọn 1 id rồi gọi trong trang: await cqApply(cqGet(id), idVaiA, idVaiB) (chiêu 1 người: idVaiB = ""). '
    + 'Hoặc cqPick("mô tả bằng lời") trả id hợp nhất. Vai trò xương cần có: head, torso, arm, fore, leg, shin (L/R).\n' + JSON.stringify(cqCatalog(), null, 1);
}
// chọn mẫu hợp nhất cho 1 câu mô tả (không dấu, theo từ): tên, mô tả, từ khoá, lượt, vũ khí, hiệu ứng → id hoặc null
function cqPick(text, o = {}) {
  const words = libNorm(text || '').split(/[^a-z0-9]+/).filter(w => w.length > 1); if (!words.length) return null;
  let best = null, bs = 0;
  for (const c of cqCatalog()) {
    if (o.people && c.people !== o.people) continue;
    const t = cqGet(c.id), hay = libNorm([c.name, c.desc, t.kw, c.base.join(' '), c.weapon ? CQ_W[c.weapon][0] : '', c.effects.camera !== 'none' ? 'camera day gan' : '', c.effects.ghost ? 'tan anh luot' : ''].join(' '));
    const ns = libNorm(c.name);
    let sc = 0; for (const w of words) { if (ns.includes(w)) sc += 3; else if (hay.includes(w)) sc += 1; }
    if (sc > bs) { bs = sc; best = c.id; }
  }
  return best;
}
// 👁 xem thử hình que 2 vai: A (trái) ra đòn, B (phải) phản ứng, tích lực giữ dáng, phát lực nhanh / chậm, chớp màu lúc chạm
function cqPvSeq(t) {
  const seq = [];
  const push = (A, B, ms, fx) => seq.push({ A, B, ms, fx });
  if (t.k === 'solo') { const st = mxStates('g:' + t.g, false); st.forEach((x, j) => push(x, null, t.sp, j === Math.round(st.length * 0.6) ? 1 : 0)); return seq; }
  for (const bt of t.beats) {
    const att = mxStates('g:' + bt.atk, false), rg = bt.rg || FC_RE[bt.re][1], def = GESTURES[rg] ? mxStates('g:' + rg, true) : [mxStates('g:block', true)[0]];
    const hit = Math.max(1, Math.round(att.length * 0.5)), n = Math.max(att.length, hit + def.length);
    for (let j = 0; j < n; j++) {
      const A = att[Math.min(j, att.length - 1)], B = def[clamp(j - hit + 1, 0, def.length - 1)];
      const ms = j === hit - 2 ? t.sp + t.ch * 1000 : (j >= hit - 1 && j < hit ? t.sp * 100 / t.rs : t.sp);
      push(bt.by === 'b' ? B : A, bt.by === 'b' ? A : B, ms, j === hit ? 1 : 0);
    }
  }
  return seq;
}
function cqPvLoop(ov, getT) {
  let key = '', seq = [], j = 0, tNext = 0;
  const tick = now => {
    if (!ov.isConnected) return;
    const cv = ov.querySelector('#cqPv');
    if (cv) {
      const t = getT(), k = JSON.stringify([t.k, t.g, t.beats, t.sp, t.ch, t.rs, t.col, t.flash]);
      if (k !== key) { key = k; seq = cqPvSeq(cqClean(t)); j = 0; tNext = now; }
      if (seq.length && now >= tNext) { j = (j + 1) % (seq.length + 4); tNext = now + (j < seq.length ? seq[j].ms : 120); }
      const s0 = seq[Math.min(j, seq.length - 1)], g = cv.getContext('2d'), w = cv.width, h = cv.height, mir = MX.mir;
      g.fillStyle = s0 && s0.fx && j < seq.length && t.flash ? '#ffffff' : '#20232b'; g.fillRect(0, 0, w, h);
      if (s0) {
        if (s0.fx && j < seq.length) { g.fillStyle = t.col || CQ_COL0; g.globalAlpha = 0.8; g.beginPath(); g.arc(w / 2, h * 0.42, h * 0.16, 0, 7); g.fill(); g.globalAlpha = 1; }
        try {
          MX.mir = false; mxDrawFig(g, s0.A, s0.B ? w * 0.36 : w / 2, h * 0.58, h * 0.8);
          if (s0.B) { MX.mir = true; mxDrawFig(g, s0.B, w * 0.64, h * 0.58, h * 0.8); }
        } finally { MX.mir = mir; }
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* --- hộp thoại --- */
function cqOptsHtml(t) {
  const sp0 = t.sp0 || t.sp, fac = Math.round(sp0 / t.sp * 100) / 100;
  return `<div class="fcTpl">Tốc độ ${CQ_SPEEDS.map(([v, l]) => `<button class="chip small${Math.abs(v - fac) < 0.01 ? ' on' : ''}" data-cqsp="${v}">${l}</button>`).join('')}</div>
    <div class="fcTpl"><label>💪 Lực <input id="cqStr" type="range" min="0" max="1" step="0.05" value="${t.str}" aria-label="Lực"></label>
      <label>🔊 Tiếng <select id="cqSnd" aria-label="Tiếng va chạm"><option value="">Tự chọn</option>${CQ_SNDS.filter(k => SFX[k]).map(k => `<option value="${k}"${t.snd === k ? ' selected' : ''}>${cqEsc(SFX[k].label)}</option>`).join('')}</select></label></div>
    <div class="fcTpl"><label><input type="checkbox" id="cqShake"${t.shake ? ' checked' : ''}> Rung</label><label><input type="checkbox" id="cqFlash"${t.flash ? ' checked' : ''}> Chớp trắng</label>
      <label><input type="checkbox" id="cqGhost"${t.ghost ? ' checked' : ''}> 👻 Tàn ảnh khi lướt</label>${t.k === 'duo' ? `<label><input type="checkbox" id="cqLock"${t.lock ? ' checked' : ''}> Căn điểm chạm</label>` : ''}
      <label><input type="checkbox" id="cqFl"${t.fl ? ' checked' : ''}> Tia tập trung</label><label><input type="checkbox" id="cqSl"${t.sl ? ' checked' : ''}> 💨 Đường tốc độ</label></div>
    <div class="fcTpl"><label>⏳ Tích lực <input id="cqCh" type="number" min="0" max="3" step="0.1" value="${t.ch}" aria-label="Thời gian tích lực" style="width:58px"> giây</label>
      <label>⚡ Phát lực <select id="cqRs" aria-label="Tốc độ phát lực">${[...new Set([...CQ_RS, t.rs])].sort((x, y) => x - y).map(v => `<option value="${v}"${v === t.rs ? ' selected' : ''}>${v}%</option>`).join('')}</select></label>
      ${t.k === 'duo' ? `<label>📏 Tầm đánh <input id="cqRng" type="number" min="0" max="4000" step="10" value="${t.rng}" aria-label="Tầm đánh" style="width:72px"> px</label>` : ''}</div>
    <div class="fcTpl"><label>🎨 Màu hiệu ứng <input type="color" id="cqCol" value="${t.col || CQ_COL0}" aria-label="Màu hiệu ứng"></label>
      <label>🎥 Camera <select id="cqCam" aria-label="Camera">${CQ_CAMS.map(([v, l]) => `<option value="${v}"${v === t.cam ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${t.k === 'duo' ? '<p class="hint">📏 Tầm đánh 0 = đứng nguyên chỗ; khác 0 thì A lướt tới / lùi cho đúng khoảng cách tới B rồi mới ra chiêu.</p>' : ''}`;
}
function cqBeatsHtml(t) {
  if (t.k !== 'duo') return `<div class="fcTpl"><label>Động tác nền <select id="cqG" aria-label="Động tác nền">${cqGestOpts(t.g)}</select></label></div>`;
  const opts = (M, v) => Object.entries(M).map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}>${x[0]}</option>`).join('');
  return t.beats.map((bt, i) => `<div class="fcBeat" data-cqi="${i}"><b>${i + 1}.</b>
    <select data-cqk="by" aria-label="Ai ra đòn"><option value="a"${bt.by !== 'b' ? ' selected' : ''}>A ra chiêu</option><option value="b"${bt.by === 'b' ? ' selected' : ''}>B ra chiêu</option></select>
    <select data-cqk="atk" aria-label="Đòn">${opts(FC_ATK, bt.atk)}</select><span>→</span>
    <select data-cqk="re" aria-label="Người kia">${opts(FC_RE, bt.re)}</select>${bt.rg ? `<span class="hint">${cqEsc(GESTURES[bt.rg][0])}</span>` : ''}
    <button class="chip small" data-cqdel="${i}" title="Bỏ lượt này">🗑</button></div>`).join('') + '<button class="chip small" id="cqAdd">＋ Thêm lượt</button>';
}
// động tác nền cho chiêu 1 người: mọi động tác trong 📚 Kho (theo nhóm), rồi các cử chỉ khác
function cqGestOpts(v) {
  const seen = new Set(), grp = (typeof MX_GROUPS !== 'undefined' ? MX_GROUPS : []).filter(g => Array.isArray(g[2]));
  const opt = id => { seen.add(id); return `<option value="${id}"${id === v ? ' selected' : ''}>${cqEsc(GESTURES[id][0])}</option>`; };
  let h = grp.map(g => { const ids = [...new Set(g[2].filter(x => x.startsWith('g:')).map(x => x.slice(2)))].filter(x => GESTURES[x] && !seen.has(x)); return ids.length ? `<optgroup label="${cqEsc(g[1])}">${ids.map(opt).join('')}</optgroup>` : ''; }).join('');
  const rest = Object.keys(GESTURES).filter(x => !seen.has(x));
  if (rest.length) h += `<optgroup label="Khác">${rest.map(opt).join('')}</optgroup>`;
  return h;
}
function cqReadOpts(ov, t) {
  const q = s => ov.querySelector(s); if (!q('#cqStr')) return t;
  t.str = clamp(+q('#cqStr').value, 0, 1); t.snd = q('#cqSnd').value; t.shake = q('#cqShake').checked; t.flash = q('#cqFlash').checked; t.ghost = q('#cqGhost').checked;
  if (q('#cqLock')) t.lock = q('#cqLock').checked; if (q('#cqFl')) t.fl = q('#cqFl').checked; if (q('#cqSl')) t.sl = q('#cqSl').checked;
  if (q('#cqCh')) t.ch = Math.round(clamp(+q('#cqCh').value || 0, 0, 3) * 10) / 10;
  if (q('#cqRs')) t.rs = +q('#cqRs').value || 100; if (q('#cqRng')) t.rng = Math.round(clamp(+q('#cqRng').value || 0, 0, 4000));
  if (q('#cqCol')) t.col = q('#cqCol').value === CQ_COL0 && !t.col ? '' : q('#cqCol').value; if (q('#cqCam')) t.cam = q('#cqCam').value;
  if (q('#cqG') && GESTURES[q('#cqG').value]) t.g = q('#cqG').value;
  return t;
}
function cqWire(ov, getT, redraw) {
  ov.addEventListener('input', e => { if (e.target.closest('#cqOpts') || e.target.id === 'cqG') cqReadOpts(ov, getT()); });
  ov.addEventListener('change', e => {
    if (e.target.closest('#cqOpts') || e.target.id === 'cqG') cqReadOpts(ov, getT());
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
  const cards = () => cqAll().map(t => `<button class="chip${t.id === cur.src ? ' on' : ''}" data-cqt="${cqEsc(t.id)}">${t.id.startsWith('m:') ? '⭐ ' : ''}${cqEsc(t.name)}${t.w ? ' · ' + CQ_W[t.w][0] : ''}</button>`).join('') + '<button class="chip small" id="cqNew" title="Chiêu mới trống: 1 lượt đấm – đỡ">＋ Chiêu mới</button>';
  const isMine = () => !!(cur.src && cur.src.startsWith('m:'));
  const usesHtml = () => { const U = cqUses(); return U.length ? U.map(u => `<div class="fcBeat" data-cqu="${u.id}"><b>${u.i + 1}</b> ${cqEsc(u.d.name)} · ${cqEsc(fcName(u.d.a, 0))}${u.d.b ? ' ↔ ' + cqEsc(fcName(u.d.b, 1)) : ''} · ${u.n} frame
      <button class="chip small" data-cqgo="${u.id}" title="Tới frame đầu">▶</button><button class="chip small" data-cqed="${u.id}">✎ Sửa lần này</button><button class="chip small" data-cqrm="${u.id}" title="Gỡ frame của lần dùng này">🗑</button></div>`).join('') : '<p class="hint">Chưa dùng chiêu nào trong phim.</p>'; };
  const body = () => mode === 'uses' ? `<div id="cqUses">${usesHtml()}</div>` : `${cqWho(roots, a, b)}<div class="fcTpl"><input id="cqAsk" placeholder="Tả chiêu cần, vd. chưởng đẩy lùi" aria-label="Tìm chiêu theo mô tả" style="width:200px"><button class="chip small" id="cqAskGo">🔎 Chọn chiêu hợp</button></div>
      <div class="fcTpl cqCards" id="cqCards">${cards()}</div>
      <div class="fcTpl"><input id="cqName" placeholder="${isMine() ? 'Tên chiêu' : 'Tên mẫu mới'}" value="${isMine() ? cqEsc(cur.name) : ''}" aria-label="Tên chiêu" style="width:170px">
        <button class="chip small${cur.k !== 'solo' ? ' on' : ''}" data-cqkind="duo">👥 2 người</button><button class="chip small${cur.k === 'solo' ? ' on' : ''}" data-cqkind="solo">🧍 1 người</button></div>
      <div id="cqBeats" class="fcBeats">${cqBeatsHtml(cur)}</div><div id="cqOpts">${cqOptsHtml(cur)}</div>
      <div class="fcTpl"><canvas id="cqPv" width="280" height="120" aria-label="Xem thử chiêu trên 2 hình que" style="border-radius:8px;max-width:100%"></canvas></div><div id="cqStat" class="hint"></div>
      <div class="fcTpl"><button class="chip small" id="cqSave" title="${isMine() ? 'Ghi đè mẫu của tôi này' : 'Lưu thành mẫu của tôi mới'}">💾 ${isMine() ? 'Lưu' : 'Lưu thành mẫu'}</button>
        <button class="chip small" id="cqDup" title="Chép thành mẫu của tôi mới">⧉ Nhân bản</button>
        <button class="chip small" id="cqDelT"${isMine() ? '' : ' disabled'}>🗑 Xoá mẫu</button>
        <button class="chip small" id="cqFromFc" title="Lấy chuỗi lượt đang đặt ở 🥋 Đánh nhau">📥 Chuỗi 🥋</button></div>
      <div class="fcTpl"><button class="chip small" id="cqExp" title="Mẫu của tôi ra file .fschieu.json để mở ở dự án / máy khác">📤 Xuất mẫu</button>
        <button class="chip small" id="cqImp" title="Thêm mẫu từ file .fschieu.json">📥 Nhập mẫu</button>
        <button class="chip small" id="cqAi" title="Chép danh sách mẫu chiêu (JSON) để AI đọc và chọn">📋 Danh sách cho AI</button></div>`;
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
      cqPvLoop(ov, () => cur);
      const pick = T => { cur = cqClean(T); cur.sp0 = cur.sp; cur.src = T.id; full(); };
      ov.addEventListener('change', e => { if (e.target.id === 'cqA' || e.target.id === 'cqB') { a = ov.querySelector('#cqA').value; b = ov.querySelector('#cqB').value; stat(); } });
      ov.addEventListener('click', async e => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.cqm) { mode = t.dataset.cqm; full(); }
        else if (t.dataset.cqt) { const T = cqGet(t.dataset.cqt); if (!T) return; pick(T); }
        else if (t.id === 'cqAskGo') { const id = cqPick(ov.querySelector('#cqAsk').value); const T = id && cqGet(id); if (T) { const q = ov.querySelector('#cqAsk').value; pick(T); ov.querySelector('#cqAsk').value = q; } else toast('Không thấy chiêu hợp. Thử từ khác (đấm, đá, gậy, kiếm, chưởng, né…)'); }
        else if (t.id === 'cqNew') pick({ ...CQ_D, id: '', name: 'Chiêu mới', k: 'duo', beats: [{ by: 'a', atk: 'punch', re: 'block' }] });
        else if (t.dataset.cqkind) {
          cqReadOpts(ov, cur); cur.k = t.dataset.cqkind;
          if (cur.k === 'duo' && !cur.beats.length) cur.beats = [{ by: 'a', atk: 'punch', re: 'block' }];
          if (cur.k === 'solo' && !GESTURES[cur.g]) cur.g = 'qi_gather';
          const nm = ov.querySelector('#cqName').value; full(); ov.querySelector('#cqName').value = nm;
        }
        else if (t.id === 'cqDup') { cqReadOpts(ov, cur); const nm = ov.querySelector('#cqName').value.trim(); const T = cqDup({ ...cur, name: nm || cur.name }); pick(T); toast('⧉ Đã nhân bản thành "' + T.name + '"'); }
        else if (t.id === 'cqExp') await cqExportFile();
        else if (t.id === 'cqImp') { const n = await cqPickFile(); if (n) { full(); toast(`📥 Đã thêm ${n} mẫu chiêu (⭐)`); } }
        else if (t.id === 'cqAi') { const txt = cqAiText(); try { await navigator.clipboard.writeText(txt); toast('📋 Đã chép danh sách ' + cqAll().length + ' mẫu chiêu cho AI'); } catch (er) { softFail('move-lib:cqAi', er); const st = ov.querySelector('#cqStat'); st.innerHTML = '<textarea readonly style="width:100%;height:160px" aria-label="Danh sách mẫu chiêu"></textarea>'; st.firstChild.value = txt; st.firstChild.select(); } }
        else if (t.id === 'cqSwap') { const A = ov.querySelector('#cqA'), B = ov.querySelector('#cqB'); if (!B.value) return; const x = A.value; A.value = B.value; B.value = x; a = A.value; b = B.value; stat(); }
        else if (t.id === 'cqSave') {
          cqReadOpts(ov, cur); const nm = ov.querySelector('#cqName').value.trim() || (isMine() ? cur.name : cur.name + ' (của tôi)');
          if (cur.k === 'duo' && !cur.beats.length) { toast('Thêm ít nhất 1 lượt'); return; }
          const T = cqSaveMine({ ...cur, id: isMine() ? cur.src : '', name: nm }); pick(T); toast('💾 Đã lưu mẫu "' + nm + '"');
        } else if (t.id === 'cqDelT' && isMine()) {
          const nm = cur.name;   // chạm 2 lần: lần đầu hỏi lại ngay trên nút (các lần đã dùng trong phim giữ nguyên)
          if (t.dataset.arm !== '1') { t.dataset.arm = '1'; t.textContent = '🗑 Chạm lần nữa để xoá'; return; }
          cqDelMine(cur.src); pick(CQ_TPL[0]); toast('🗑 Đã xoá mẫu "' + nm + '". Các lần đã dùng trong phim giữ nguyên.');
        }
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
