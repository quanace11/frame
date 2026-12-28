/* ===== 🎬 Thư viện chuyển động (Võ Lâm B1) =====
   One box for every ready-made motion of a cut-out character, in 7 groups (Cơ bản, Hội thoại, Hài, Võ thuật, Kiếm,
   Khinh công, Cảm xúc) + ⭐ Của tôi (my motions, gestures.js) + 🎭 Của nhân vật (p.acts, char-acts.js).
   New motions are written like GESTURES (role + absolute screen angle keyframes, 0 = right, 90 = down, R = screen right,
   aimed to the right; "Tay kia" mirrors) and played by ppGesture, so they work on any character with roles, are one undo
   step and can be edited at the 🔑 frames. MX_MOVES is merged into GESTURES after the Cử chỉ row was built, so that row
   stays short. A stick figure previews the selected card (mxStates replays the keyframes like ppGesture). */
const MX_MOVES = {
  // 🖐 Chưởng (Frame VL E3): kéo 2 tay về cạnh hông (tích lực) rồi đẩy thẳng 2 bàn tay ra trước
  palm: ['🖐 Chưởng', [{ a: { armL: 125, foreL: 20, armR: 135, foreR: 25 }, torso: 6, dy: 0.02, n: 3, hold: 1 }, { a: { armL: 0, foreL: -4, armR: 4, foreR: 0 }, torso: -10, dy: 0.01, n: 2, hold: 1, sfx: 'whoosh' }, { n: 4, back: 1 }]],
  lookaround: ['👀 Nhìn quanh', [{ head: -14, n: 3, hold: 3 }, { head: 14, n: 4, hold: 3 }, { head: 0, n: 3 }]],
  explain: ['🗣 Giải thích', [{ a: { armL: 120, foreL: 200, armR: 60, foreR: -20 }, n: 3 }, { a: { foreL: 220, foreR: -40 }, head: 4, n: 2 }, { a: { foreL: 190, foreR: -10 }, head: -3, n: 2 }, { a: { foreL: 220, foreR: -40 }, head: 3, n: 2 }, { n: 3, back: 1 }]],
  flail: ['🙆 Quơ tay loạn', [{ a: { armL: 220, foreL: 260, armR: -40, foreR: -80 }, dy: -0.02, n: 1 }, { a: { armL: 160, foreL: 140, armR: 20, foreR: 40 }, dy: 0, n: 1 },
    { a: { armL: 220, foreL: 260, armR: -40, foreR: -80 }, dy: -0.02, n: 1 }, { a: { armL: 160, foreL: 140, armR: 20, foreR: 40 }, dy: 0, n: 1 },
    { a: { armL: 220, foreL: 260, armR: -40, foreR: -80 }, dy: -0.02, n: 1 }, { n: 2, back: 1 }]],
  dance: ['💃 Nhảy múa', [{ a: { armL: 200, foreL: 160, armR: 60, foreR: 20 }, torso: 8, dy: 0.015, n: 2 }, { a: { armL: 120, foreL: 160, armR: -20, foreR: 20 }, torso: -8, dy: 0, n: 2 },
    { a: { armL: 200, foreL: 160, armR: 60, foreR: 20 }, torso: 8, dy: 0.015, n: 2 }, { a: { armL: 120, foreL: 160, armR: -20, foreR: 20 }, torso: -8, dy: 0, n: 2 }, { n: 2, back: 1 }]],
  slip: ['🍌 Trượt ngã', [{ a: { legR: -30, shinR: -30, armL: 230, foreL: 250, armR: -50, foreR: -70 }, torso: -30, dy: -0.05, n: 2, sfx: 'slide' },
    { torso: -88, dy: 0.3, a: { legL: -20, shinL: -20, legR: -40, shinR: -40 }, n: 2, shake: 12, sfx: 'bonk' }, { hold: 6 }]],
  kick: ['🦵 Đá', [{ a: { armL: 150, foreL: 200, armR: 30, foreR: -20, legR: 20, shinR: 110 }, torso: -6, n: 3 },
    { a: { legR: -12, shinR: -12, armL: 170, foreL: 190 }, torso: -14, n: 1, hold: 2, sfx: 'whoosh' }, { a: { legR: 30, shinR: 115 }, torso: -6, n: 2 }, { n: 3, back: 1 }]],
  block: ['🛡 Đỡ đòn', [{ a: { armL: 60, foreL: -70, armR: 120, foreR: -110 }, head: 5, dy: 0.015, n: 2 }, { dy: 0.02, n: 1, hold: 4, shake: 5, sfx: 'punch' }, { n: 3, back: 1 }]],
  dodge: ['💨 Né', [{ torso: -20, dx: -0.07, head: -10, a: { armL: 150, foreL: 170, armR: 120, foreR: 150 }, n: 2, sfx: 'whoosh' }, { hold: 3 }, { n: 3, back: 1 }]],
  stance: ['🥋 Thế thủ', [{ a: { armL: 20, foreL: -40, armR: 40, foreR: -60, legL: 120, shinL: 95, legR: 55, shinR: 85 }, dy: 0.04, torso: -4, n: 4, hold: 6 }, { n: 4, back: 1 }]],
  guard_stance: ['🛡 Thủ thế vững', [{ a: { armL: 24, foreL: -48, armR: 46, foreR: -68, legL: 116, shinL: 92, legR: 62, shinR: 88 }, torso: -5, dy: 0.025, n: 3, hold: 5 }, { a: { armL: 28, foreL: -54, armR: 42, foreR: -72 }, torso: -3, dy: 0.02, n: 2, hold: 2 }, { n: 3, back: 1 }]],
  retreat_dodge: ['💨 Lùi né', [{ a: { armL: 52, foreL: -62, armR: 126, foreR: 152, legL: 112, shinL: 92, legR: 64, shinR: 86 }, torso: -12, dx: -0.035, dy: 0.025, head: -7, n: 2, sfx: 'whoosh' }, { a: { armL: 38, foreL: -72, armR: 142, foreR: 164, legL: 126, shinL: 98, legR: 58, shinR: 82 }, torso: -22, dx: -0.16, dy: 0.035, head: -12, n: 2, hold: 3 }, { a: { legL: 104, shinL: 92, legR: 82, shinR: 90 }, torso: -5, dx: -0.08, dy: 0.01, n: 2 }, { n: 4, back: 1 }]],
  spring_jump: ['🦘 Bật nhảy', [{ a: { armL: 142, foreL: 164, armR: 38, foreR: 16, legL: 112, shinL: 80, legR: 68, shinR: 104 }, torso: -5, dy: 0.055, n: 2 }, { a: { armL: 218, foreL: 236, armR: -38, foreR: -54, legL: 128, shinL: 62, legR: 52, shinR: 122 }, torso: -12, dy: -0.3, dx: 0.035, n: 3, sfx: 'whoosh' }, { a: { legL: 116, shinL: 76, legR: 64, shinR: 112 }, dy: -0.24, dx: 0.08, torso: -5, n: 2, hold: 2 }, { a: { legL: 96, shinL: 92, legR: 84, shinR: 88, armL: 104, foreL: 98, armR: 76, foreR: 82 }, torso: 0, dy: 0, dx: 0.08, n: 3, shake: 3 }, { n: 3, back: 1 }]],
  combo: ['👊 Liên hoàn', [{ a: { armR: 80, foreR: -80, armL: 100, foreL: -100 }, n: 2 }, { a: { armR: -2, foreR: -2 }, torso: -5, n: 1, sfx: 'punch' }, { a: { armR: 80, foreR: -80 }, torso: 0, n: 1 },
    { a: { armL: -5, foreL: -5 }, torso: -8, n: 1, sfx: 'punch' }, { a: { armL: 100, foreL: -100 }, torso: 0, n: 1 }, { a: { legR: 20, shinR: 110 }, torso: -6, n: 2 },
    { a: { legR: -12, shinR: -12 }, torso: -14, n: 1, hold: 2, sfx: 'whoosh' }, { n: 3, back: 1 }]],
  fall: ['😵 Té ngửa', [{ torso: -25, dx: -0.03, a: { armL: 200, foreL: 230, armR: -30, foreR: -60 }, head: -10, n: 2, sfx: 'whoosh' },
    { torso: -88, dy: 0.3, dx: -0.1, a: { legL: 5, shinL: 2, legR: -5, shinR: -3, armL: 250, foreL: 260, armR: -80, foreR: -100 }, n: 3, shake: 10, sfx: 'bonk' }, { hold: 6 }]],
  tremble: ['🥶 Run sợ', [{ a: { armL: 60, foreL: -60, armR: 120, foreR: -120 }, head: 6, dy: 0.01, sh: 0.01, n: 2 }, { shiv: 2, hold: 12 }, { n: 3, back: 1 }]],
  draw: ['🗡 Rút kiếm', [{ a: { armR: 130, foreR: 150 }, torso: -4, head: -4, n: 3 }, { a: { armR: -35, foreR: -55 }, torso: 4, n: 2, sfx: 'whoosh' },
    { a: { armR: 30, foreR: -20, armL: 120, foreL: -30 }, torso: 0, head: 0, n: 2, hold: 5 }, { n: 4, back: 1 }]],
  slash: ['⚔ Chém', [{ a: { armR: -110, foreR: -140, armL: 130, foreL: 150 }, torso: -6, n: 3 }, { a: { armR: 50, foreR: 70 }, torso: 12, dy: 0.02, n: 1, sfx: 'whoosh', shake: 4 }, { hold: 3 }, { n: 3, back: 1 }]],
  thrust: ['🤺 Đâm', [{ a: { armR: 150, foreR: 10 }, torso: -6, n: 3 }, { a: { armR: -2, foreR: -2, armL: 170, foreL: 190 }, torso: 8, dx: 0.05, n: 1, sfx: 'whoosh' }, { hold: 3 }, { n: 3, back: 1 }]],
  spin: ['🌀 Chém xoay', [{ a: { armR: -20, foreR: -20 }, n: 2 }, { a: { armR: 180, foreR: 180 }, torso: 10, n: 2, sfx: 'whoosh' }, { a: { armR: -10, foreR: -10 }, torso: -10, n: 2, sfx: 'whoosh' }, { hold: 2 }, { n: 3, back: 1 }]],
  leap: ['🦘 Nhảy vút', [{ dy: 0.05, a: { armL: 60, foreL: 60, armR: 120, foreR: 120 }, n: 2 },
    { dy: -0.3, a: { armL: 230, foreL: 240, armR: -50, foreR: -60, legL: 120, shinL: 60, legR: 60, shinR: 120 }, n: 3, sfx: 'whoosh' }, { hold: 3 },
    { dy: 0, a: { legL: 95, shinL: 92, legR: 85, shinR: 88 }, n: 3 }, { n: 2, back: 1 }]],
  land: ['🛬 Đáp đất', [{ dy: -0.25, a: { legL: 115, shinL: 75, legR: 65, shinR: 105, armL: 200, foreL: 210, armR: -20, foreR: -30 }, n: 1 },
    { dy: 0.05, a: { legL: 125, shinL: 95, legR: 55, shinR: 85, armL: 150, foreL: 150, armR: 30, foreR: 30 }, n: 3, shake: 8, sfx: 'bonk' }, { hold: 3 }, { n: 4, back: 1 }]],
  glide: ['🕊 Bay lướt', [{ dy: -0.2, a: { armL: 160, foreL: 165, armR: 20, foreR: 15, legL: 100, shinL: 100, legR: 80, shinR: 80 }, n: 4, sfx: 'whoosh' },
    { dx: 0.1, dy: -0.22, n: 4 }, { dx: 0.2, dy: -0.2, n: 4 }, { dy: 0, a: { legL: 95, shinL: 92, legR: 85, shinR: 88, armL: 100, foreL: 95, armR: 80, foreR: 85 }, n: 4 }]],
  flykick: ['🦶 Phi cước', [{ dy: 0.04, n: 2 }, { dy: -0.2, dx: 0.05, a: { legR: -15, shinR: -15, legL: 120, shinL: 60, armL: 200, foreL: 210, armR: -20, foreR: -10 }, torso: -15, n: 2, sfx: 'whoosh' },
    { dx: 0.12, n: 2, hold: 1 }, { dy: 0, dx: 0.15, torso: 0, a: { legR: 85, shinR: 88, legL: 95, shinL: 92, armL: 100, foreL: 95, armR: 80, foreR: 85 }, n: 3, shake: 5 }, { hold: 2 }]]
};
Object.assign(GESTURES, MX_MOVES, KD_MOVES);   // KD_MOVES = 📚 Kho động tác I1 (move-bank.js)
// p: = Mẫu nhanh (PP_PRESETS), g: = GESTURES / MX_MOVES
// I1: 10 nhóm của 📚 Kho động tác (KD_GROUPS, move-bank.js) + ⭐ Của tôi (m: các frame đã lưu, v: phiên bản tuỳ chỉnh) + 🎭 Của nhân vật
const MX_GROUPS = [...KD_GROUPS, ['mine', '⭐ Của tôi', null], ['char', '🎭 Của nhân vật', null]];
const MX_KW = { palm: 'chuong luc day tay', kick: 'da cuoc', block: 'do chan', dodge: 'ne tranh', stance: 'the thu', combo: 'lien hoan dam da', fall: 'te nga', tremble: 'run so',
  guard_stance: 'the thu phong thu giu the', retreat_dodge: 'lui ve sau ne tranh don', spring_jump: 'bat nhay tung nguoi len khong trung',
  draw: 'rut kiem', slash: 'chem kiem', thrust: 'dam kiem', spin: 'xoay chem', leap: 'nhay khinh cong', land: 'dap dat', glide: 'bay luot', flykick: 'phi cuoc da bay',
  punch: 'dam', startle: 'giat minh', cry: 'khoc', explain: 'giai thich noi', flail: 'quo tay', dance: 'nhay mua', slip: 'truot nga chuoi', lookaround: 'nhin quanh' };
Object.assign(MX_KW, KD_KW);
const MX_SPEEDS = [['fast', 'Nhanh', 0.06], ['mid', 'Vừa', 0.08], ['slow', 'Chậm', 0.12]];
const MX_AMPS = [[0.6, 'Nhỏ'], [1, 'Vừa'], [1.4, 'Lớn']], MX_STRS = [[0.6, 'Nhẹ'], [1, 'Vừa'], [1.5, 'Mạnh']];
const MX = { g: 'base', sel: null, sp: 'mid', part: 'all', amp: 1, str: 1 };
try { Object.assign(MX, JSON.parse(localStorage.getItem('fs-mlib') || '{}')); } catch (e) { /* keep defaults */ }
function mxKeep() { try { localStorage.setItem('fs-mlib', JSON.stringify({ g: MX.g, sp: MX.sp, part: MX.part, amp: MX.amp, str: MX.str })); } catch (e) { /* full */ } }
function mxDur(sp = MX.sp) { const s = MX_SPEEDS.find(x => x[0] === sp) || MX_SPEEDS[1]; return s[2]; }

/* --- I1: biên độ + lực = biến thể của 1 động tác (không phải động tác mới). Biên độ co / giãn mọi góc quanh dáng đứng MX_REST
   và đầu, thân, dời, nhún; lực làm khung có tiếng (cú ra đòn) nhanh hơn / chậm hơn và rung camera mạnh / nhẹ hơn. --- */
function mxVariantG(G, amp = 1, str = 1) {
  if (!G || (amp === 1 && str === 1)) return G;
  const A = a => { const r = {}; for (const [k, v] of Object.entries(a)) r[k] = MX_REST[k] == null ? v : MX_REST[k] + wrapRad((v - MX_REST[k]) * DEG) / DEG * amp; return r; };
  const keys = G[1].map(k => {
    if (k.back) return { ...k };
    const o = { ...k };
    if (k.a) o.a = A(k.a);
    for (const f of ['head', 'torso', 'dx', 'dy', 'sh']) if (k[f] != null) o[f] = k[f] * amp;
    if (k.sy) o.sy = Object.fromEntries(Object.entries(k.sy).map(([r, v]) => [r, Math.max(0.05, 1 + (v - 1) * amp)]));
    if (k.shiv) o.shiv = k.shiv * amp;
    if (k.sfx && k.n) o.n = Math.max(1, Math.round(k.n / str));
    if (k.shake) o.shake = Math.round(k.shake * str);
    return o;
  });
  return [G[0], keys];
}
// 💾 phiên bản tuỳ chỉnh: {id, base: 'g:<id>', name, sp, amp, str, mir} ở localStorage fs-mxv (dùng chung mọi dự án)
function mxVers() { try { const v = JSON.parse(localStorage.getItem('fs-mxv') || '[]'); return Array.isArray(v) ? v.filter(x => x && x.id && x.base) : []; } catch (e) { softFail('motion-lib:vers', e); return []; } }
function mxVersSet(list) { try { localStorage.setItem('fs-mxv', JSON.stringify(list)); } catch (e) { softFail('motion-lib:vers-set', e); } }
const mxVer = id => mxVers().find(x => x.id === id) || null;
function mxVerSave(base) {
  if (!base || !base.startsWith('g:')) return null;
  const it = mxItem(base); if (!it) return null;
  const lab = (L, v) => (L.find(x => x[0] === v) || [0, ''])[1];
  const bits = [MX.amp !== 1 && 'biên độ ' + lab(MX_AMPS, MX.amp).toLowerCase(), MX.str !== 1 && 'lực ' + lab(MX_STRS, MX.str).toLowerCase(),
    MX.sp !== 'mid' && (MX_SPEEDS.find(x => x[0] === MX.sp) || [0, ''])[1].toLowerCase(), MX.mir && 'đổi hướng'].filter(Boolean);
  const v = { id: 'v' + Date.now().toString(36), base, name: it.name + (bits.length ? ' (' + bits.join(', ') + ')' : ' (của tôi)'), sp: MX.sp, amp: MX.amp, str: MX.str, mir: !!MX.mir };
  mxVersSet([...mxVers(), v]); return v;
}
function mxVerDel(id) { mxVersSet(mxVers().filter(x => x.id !== id)); }
// động tác GESTURES đã áp biến thể (cho xem thử và khi dùng)
function mxGOf(id) {
  if (id.startsWith('v:')) { const v = mxVer(id.slice(2)); return v ? mxVariantG(GESTURES[v.base.slice(2)], v.amp, v.str) : null; }
  return id.startsWith('g:') ? mxVariantG(GESTURES[id.slice(2)], MX.amp, MX.str) : null;
}

// one card: {id, e, name, sub, kw}
function mxItem(id) {
  const [k, v] = [id.slice(0, 1), id.slice(2)];
  if (k === 'g') { const G = GESTURES[v]; if (!G) return null; const m = G[0].match(/^(\S+)\s(.*)$/) || [0, '🎬', G[0]]; return { id, e: m[1], name: m[2], kw: (MX_KW[v] || '') + ' ' + v }; }
  if (k === 'p') { const P = PP_PRESETS[v]; if (!P) return null; return { id, e: { walk: '🚶', run: '🏃', jump: '⤴', breathe: '🫁', nod: '🙂', shake: '🙃', talk: '💬' }[v] || '🎬', name: P[0], kw: v }; }
  if (k === 'm') { const m = myMoLoad().find(x => x.id === v); return m ? { id, e: '⭐', name: m.name, sub: m.frames.length + ' frame' } : null; }
  if (k === 'a') { const p = actRoot(), a = p && (p.acts || []).find(x => x.id === v); return a ? { id, e: '🎭', name: a.name, sub: a.n + ' frame' } : null; }
  if (k === 'v') { const x = mxVer(v), b = x && mxItem(x.base); return b ? { id, e: '⭐', name: x.name, sub: 'phiên bản', kw: b.kw, ver: 1 } : null; }
  return null;
}
function mxGroupIds(g) {
  if (g === 'mine') return [...mxVers().map(x => 'v:' + x.id), ...myMoLoad().map(m => 'm:' + m.id)];
  if (g === 'char') { const p = actRoot(); return p ? (p.acts || []).map(a => 'a:' + a.id) : []; }
  const G = MX_GROUPS.find(x => x[0] === g) || MX_GROUPS[0]; return G[2] || [];
}
function mxSearch(q) {
  const n = libNorm(q).trim(); if (!n) return mxGroupIds(MX.g);
  const all = [...new Set(MX_GROUPS.flatMap(g => mxGroupIds(g[0])))];
  return all.filter(id => { const it = mxItem(id); return it && libNorm(it.name + ' ' + (it.kw || '')).includes(n); });
}

/* --- preview: replay the keyframes on a stick figure (same in-between as ppGesture) --- */
const MX_REST = { armL: 100, foreL: 95, armR: 80, foreR: 85, legL: 95, shinL: 92, legR: 85, shinR: 88 };
function mxStates(id, mir, gesture) {
  if (id.startsWith('v:')) { const x = mxVer(id.slice(2)); return x ? mxStates(x.base, x.mir, mxGOf(id)) : [{ a: { ...MX_REST }, head: 0, torso: 0, dy: 0, dx: 0, sy: {} }]; }
  const [k, v] = [id.slice(0, 1), id.slice(2)], rest = { a: { ...MX_REST }, head: 0, torso: 0, dy: 0, dx: 0, sy: {} };
  if (k === 'm') { const m = myMoLoad().find(x => x.id === v); return m ? m.frames.map(fr => ({ a: { ...MX_REST, ...(fr.a || {}) }, head: fr.head || 0, torso: fr.torso || 0, dy: fr.dy || 0, dx: 0, sy: {} })) : [rest]; }
  if (k === 'p') {   // a cheap look-alike of the preset (the real one is made by ppPresetPose on the character)
    const out = [], n = 8;
    for (let i = 0; i < n; i++) {
      const s = Math.sin(i / n * Math.PI * 2), st = { a: { ...MX_REST }, head: 0, torso: 0, dy: 0, dx: 0, sy: {} };
      if (v === 'walk' || v === 'run') { const A = v === 'run' ? 35 : 22; st.a.legL = 90 - A * s; st.a.shinL = st.a.legL + 8; st.a.legR = 90 + A * s; st.a.shinR = st.a.legR + 8; st.a.armL = 90 + A * s; st.a.armR = 90 - A * s; st.a.foreL = st.a.armL - 20; st.a.foreR = st.a.armR - 20; st.dy = -Math.abs(s) * 0.02; }
      else if (v === 'jump') { st.dy = -Math.max(0, s) * 0.25; }
      else if (v === 'breathe') st.dy = s * 0.008;
      else if (v === 'nod') st.head = 8 * s;
      else if (v === 'talk') { st.head = 4 * s; st.a.armR = 60 - 25 * Math.max(0, s); st.a.foreR = st.a.armR - 60 * Math.max(0, s); }
      else if (v === 'shake') st.head = 12 * s;
      out.push(st);
    }
    return out;
  }
  const G = k === 'g' && (gesture || GESTURES[v]); if (!G) return [rest];
  const mapRole = r => mir ? r.replace(/L$/, '#').replace(/R$/, 'L').replace(/#$/, 'R') : r, mapAng = a => mir ? 180 - a : a;
  const out = [rest]; let prev = rest, tick = 0;
  for (const kf of G[1]) {
    const tgt = kf.back ? rest : { a: { ...prev.a }, head: kf.head ?? prev.head, torso: kf.torso ?? prev.torso, dy: kf.dy ?? prev.dy, dx: kf.dx ?? prev.dx, sy: { ...prev.sy, ...(kf.sy ? Object.fromEntries(Object.entries(kf.sy).map(([r, x]) => [mapRole(r), x])) : {}) } };
    if (!kf.back && kf.a) for (const [r, x] of Object.entries(kf.a)) tgt.a[mapRole(r)] = mapAng(x);
    const sv = () => (kf.shiv ? kf.shiv * (tick++ % 2 ? 1 : -1) : 0);
    for (let i = 1; i <= (kf.n || 0); i++) {
      const t = i / kf.n, e = t * t * (3 - 2 * t), st = { a: {}, head: lerp(prev.head, tgt.head, e), torso: lerp(prev.torso, tgt.torso, e) + sv(), dy: lerp(prev.dy, tgt.dy, e), dx: lerp(prev.dx, tgt.dx, e), sy: {} };
      for (const r of Object.keys(MX_REST)) st.a[r] = angLerp(prev.a[r], tgt.a[r], e);
      for (const r of new Set([...Object.keys(prev.sy), ...Object.keys(tgt.sy)])) st.sy[r] = lerp(prev.sy[r] ?? 1, tgt.sy[r] ?? 1, e);
      out.push(st);
    }
    for (let h = 0; h < (kf.hold || 0); h++) out.push({ ...tgt, torso: tgt.torso + sv() });
    prev = tgt;
  }
  return out;
}
function mxDrawFig(g, st, cx, cy, h) {
  const sg = (MX.mir ? -1 : 1), D = Math.PI / 180, L = h * 0.3, ua = h * 0.16, fa = h * 0.15, th = h * 0.2, sh = h * 0.2;
  const hip = { x: cx + st.dx * h * 1.1 * sg, y: cy + st.dy * h * 1.1 }, tr = st.torso * sg * D;
  const at = (p, ang, len) => ({ x: p.x + Math.cos(ang) * len, y: p.y + Math.sin(ang) * len });
  const neck = at(hip, tr - Math.PI / 2, L), sl = at(neck, tr + Math.PI, h * 0.06), sr = at(neck, tr, h * 0.06);
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#f1f3f8'; g.lineWidth = h * 0.045;
  const limb = (p, r1, r2, l1, l2) => { const k1 = at(p, st.a[r1] * D, l1 * (st.sy[r1] ?? 1)), k2 = at(k1, st.a[r2] * D, l2 * (st.sy[r2] ?? 1)); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(k1.x, k1.y); g.lineTo(k2.x, k2.y); g.stroke(); };
  limb(hip, 'legL', 'shinL', th, sh); limb(hip, 'legR', 'shinR', th, sh);
  g.beginPath(); g.moveTo(hip.x, hip.y); g.lineTo(neck.x, neck.y); g.stroke();
  limb(sl, 'armL', 'foreL', ua, fa); limb(sr, 'armR', 'foreR', ua, fa);
  const hc = at(neck, tr + st.head * sg * D - Math.PI / 2, h * 0.1);
  g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(hc.x, hc.y, h * 0.085, 0, 7); g.fill();
  g.fillStyle = '#20232b'; const ey = at(hc, tr + st.head * sg * D, h * 0.04); g.beginPath(); g.arc(ey.x, ey.y, h * 0.014, 0, 7); g.fill();   // the eye shows where it faces
}

/* --- 🔀 Trộn chuyển động (Võ Lâm B2): put only some body parts of a move onto the frames that are already there,
   e.g. 👋 wave the arms while the legs keep walking. The other parts and the frame timing stay; the character's layer
   becomes a keyframe on those frames (so tweening keeps it); missing frames are added at the end (frameCopyOf).
   One undo step (ppSnapStep). Moves made one after another already join smoothly: each starts from the pose it finds. --- */
const MX_PARTS = [
  ['all', '🧍 Cả người', null],
  ['arms', '🙌 Chỉ tay', ['armL', 'armR', 'foreL', 'foreR']],
  ['legs', '🦵 Chỉ chân', ['legL', 'legR', 'shinL', 'shinR']],
  ['top', '🙆 Nửa trên', ['armL', 'armR', 'foreL', 'foreR', 'head', 'torso']],
  ['head', '🙂 Chỉ đầu', ['head']]
];
async function mxOverlay(poses, ch, part, dur) {
  const P0 = MX_PARTS.find(x => x[0] === part), roles = P0 && P0[2]; if (!roles) return 0;
  const parts = S.pp.parts.filter(p => ppCharOf(p) === ch && roles.includes(p.role));
  if (!parts.length) { toast('Nhân vật này chưa có mảnh ' + P0[1].replace(/^\S+\s/, '').toLowerCase() + ' (đặt Vai trò cho mảnh)', 3500); return 0; }
  const i0 = S.cur;
  await ppSnapStep(async () => {
    const addedFrames = [], need = i0 + 1 + poses.length, n0 = S.frames.length;
    if (need > n0) {
      const src = S.frames[n0 - 1]; await ensureLoaded(src);
      for (let k = n0; k < need; k++) { const f = frameCopyOf(src, true); f.dur = dur; addedFrames.push(f); }
      S.frames.push(...addedFrames); loaded.push(...addedFrames);
    }
    poses.forEach((P, j) => {
      const f = S.frames[i0 + 1 + j]; f.pp = { ...(f.pp || {}) };
      for (const p of parts) {
        const src = P[p.id] || {}, q = { ...(f.pp[p.id] || {}) };
        q.r = src.r || 0;
        if (p.role !== 'torso') { if (src.sy != null && src.sy !== 1) q.sy = src.sy; else delete q.sy; }
        f.pp[p.id] = q;
      }
      ppLayerSetKey(f, ch, true); f.ver = (f.ver || 0) + 1;
    });
    { const f = S.frames[i0]; ppLayerSetKey(f, ch, true); }   // the start stays where it is
    return { addedFrames };
  });
  toast(`🔀 Đã trộn vào ${poses.length} frame (${P0[1].replace(/^\S+\s/, '').toLowerCase()}), phần còn lại giữ nguyên`, 3500);
  return poses.length;
}

const MX_REQUIRED_ROLES = {
  guard_stance: ['torso','armL','foreL','armR','foreR','legL','shinL','legR','shinR'],
  retreat_dodge: ['torso','armL','foreL','armR','foreR','legL','shinL','legR','shinR'],
  spring_jump: ['torso','armL','foreL','armR','foreR','legL','shinL','legR','shinR']
};

/* --- using one --- */
async function mxUse(id) {
  if (!S.pp || !S.pp.parts.length) { toast('Cần nhân vật ghép trước: Nhập ảnh → Nhân vật ghép, hoặc 🧍 Kho nhân vật'); return 0; }
  if (playing) stopPlay();
  const ver = id.startsWith('v:') && mxVer(id.slice(2));   // ⭐ phiên bản: động tác gốc + tốc độ / biên độ / lực / hướng đã lưu
  if (id.startsWith('v:') && !ver) return 0;
  const G = mxGOf(id), mir = ver ? ver.mir : !!MX.mir, dur = mxDur(ver ? ver.sp : MX.sp);
  if (ver) id = ver.base;
  const [k, v] = [id.slice(0, 1), id.slice(2)], i0 = S.cur, n0 = S.frames.length;
  if (!ver) { gestMirror = !!MX.mir; const c = $('#gestMir'); if (c) c.checked = gestMirror; }
  let c = 0;
  if (k === 'g' && MX_REQUIRED_ROLES[v]) {
    const ch = ppSelChar(), roles = new Set(S.pp.parts.filter(p => ppCharOf(p) === ch).map(p => p.role));
    const missing = MX_REQUIRED_ROLES[v].filter(role => !roles.has(role));
    if (missing.length) {
      const names = { torso: 'thân', armL: 'tay trái', foreL: 'cẳng tay trái', armR: 'tay phải', foreR: 'cẳng tay phải', legL: 'đùi trái', shinL: 'ống chân trái', legR: 'đùi phải', shinR: 'ống chân phải' };
      toast('Thiếu vai trò xương: ' + missing.map(r => names[r] || r).join(', ') + '. Không tạo frame; cảnh hiện tại được giữ nguyên.', 4500);
      return 0;
    }
  }
  if (k === 'g') c = await ppGesture(v, { g: G, mir, dur, part: MX.part && MX.part !== 'all' ? MX.part : null });
  else if (k === 'p') { ppPreset = v; $('#ppPN').value = PP_PRESETS[v][1]; $('#ppPDur').value = MX.sp === 'mid' ? PP_PRESETS[v][2] : mxDur(); await ppMakePreset(); }
  else if (k === 'm') { myMoSync(); $('#myMoSel').value = v; await myMoApply(); }
  else if (k === 'a') { const p = actRoot(); if (!p) { toast('Chạm chọn nhân vật trước'); return 0; } await actPlay(p.id, v); }
  const added = Math.max(S.frames.length - n0, c || 0);
  if (k !== 'a' && S.frames.length > i0 + 1) { playRangeOnce = [i0, Math.min(S.frames.length - 1, i0 + Math.max(1, added))]; startPlay(); }
  return added;
}
function mxDialog() {
  if (playing) stopPlay();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let raf = 0, q = '', lastTap = { id: null, t: 0 };
  return modal({ title: '🎬 Thư viện chuyển động', html: `<input id="mxQ" class="mxQ" placeholder="🔎 Tìm: đá, chém, khóc, nhảy…" autocomplete="off">
    <div class="mxTabs">${MX_GROUPS.map(([g, n]) => `<button class="chip small" data-mxg="${g}">${n}</button>`).join('')}</div>
    <div class="mxMain"><canvas id="mxPrev" class="mxPrev" width="220" height="260"></canvas><div class="mxGrid" id="mxGrid"></div></div>
    <div class="btnrow mxOpts"><label class="lbl"><input type="checkbox" id="mxMir"> ↔ Đổi hướng</label>
      <span class="lbl">Tốc độ</span>${MX_SPEEDS.map(([k, n]) => `<button class="chip small" data-mxs="${k}">${n}</button>`).join('')}
      <label class="lbl" title="Tiếng vút/đấm/cốp và rung camera của chiêu"><input type="checkbox" id="mxFx"> 🔊 Tiếng + rung</label></div>
    <div class="btnrow mxOpts"><span class="lbl">Biên độ</span>${MX_AMPS.map(([k, n]) => `<button class="chip small" data-mxa="${k}">${n}</button>`).join('')}
      <span class="lbl">Lực</span>${MX_STRS.map(([k, n]) => `<button class="chip small" data-mxf="${k}">${n}</button>`).join('')}
      <button class="chip small" id="mxSaveV" title="Lưu động tác đang chọn với tốc độ, biên độ, lực, hướng này vào ⭐ Của tôi">💾 Lưu phiên bản</button></div>
    <div class="btnrow mxOpts" title="Chồng chuyển động lên các frame đang có: chỉ phần cơ thể này đổi, phần khác (vd. chân đang đi) giữ nguyên"><span class="lbl">🔀 Trộn:</span>${MX_PARTS.map(([k, n]) => `<button class="chip small" data-mxp="${k}">${n}</button>`).join('')}</div>
    <p class="hint">Chạm 1 thẻ = xem thử, chạm 2 lần hoặc ✓ Dùng = tạo frame từ dáng ở frame này cho nhân vật đang chọn (1 bước hoàn tác).</p>`,
    buttons: [{label:'Đi, dừng và ngoái lại',value:'el'},{ label: 'Đóng', value: null }, { label: '✓ Dùng', value: 'go', primary: true }],
    onOpen: ov => {
      const grid = ov.querySelector('#mxGrid'), cv = ov.querySelector('#mxPrev'), g = cv.getContext('2d');
      const go = ov.querySelector('.btns .primary');
      const sync = () => {
        ov.querySelectorAll('[data-mxg]').forEach(b => b.classList.toggle('on', !q && b.dataset.mxg === MX.g));
        ov.querySelectorAll('[data-mxs]').forEach(b => b.classList.toggle('on', b.dataset.mxs === MX.sp));
        ov.querySelectorAll('[data-mxa]').forEach(b => b.classList.toggle('on', +b.dataset.mxa === MX.amp));
        ov.querySelectorAll('[data-mxf]').forEach(b => b.classList.toggle('on', +b.dataset.mxf === MX.str));
        { const sv = ov.querySelector('#mxSaveV'); if (sv) sv.disabled = !MX.sel || !MX.sel.startsWith('g:'); }
        ov.querySelectorAll('[data-mxp]').forEach(b => { b.classList.toggle('on', b.dataset.mxp === (MX.part || 'all')); b.disabled = !!MX.sel && !/^[gv]:/.test(MX.sel); });
        const ids = mxSearch(q), items = ids.map(mxItem).filter(Boolean);
        let extra = '';
        if (!q && MX.g === 'mine') extra = `<button class="mxCard mxAdd" data-mxadd="mine"><b>＋</b><span>Lưu các frame từ frame này</span></button>`;
        if (!q && MX.g === 'char') extra = actRoot() ? `<button class="mxCard mxAdd" data-mxadd="char"><b>＋</b><span>Lưu hành động cho nhân vật này</span></button>` : '<p class="hint">Chạm chọn 1 nhân vật trước.</p>';
        grid.innerHTML = items.map(it => `<button class="mxCard${it.id === MX.sel ? ' on' : ''}" data-mxid="${esc(it.id)}"><b>${esc(it.e)}</b><span>${esc(it.name)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}${it.ver ? `<i class="mxDel" data-mxdel="${esc(it.id)}" title="Xoá phiên bản này">✕</i>` : ''}</button>`).join('')
          + (items.length || extra ? '' : '<p class="hint">Không có chuyển động nào.</p>') + extra;
        if (go) go.disabled = !MX.sel;
      };
      grid.addEventListener('click', e => {
        const add = e.target.closest('[data-mxadd]');
        if (add) { ov.querySelector('.btns button').click(); if (add.dataset.mxadd === 'mine') myMoSave(); else { const p = actRoot(); if (p) actSaveDialog(p.id); } return; }
        const del = e.target.closest('[data-mxdel]');
        if (del) { mxVerDel(del.dataset.mxdel.slice(2)); if (MX.sel === del.dataset.mxdel) MX.sel = null; sync(); toast('Đã xoá phiên bản'); return; }
        const b = e.target.closest('[data-mxid]'); if (!b) return;
        const id = b.dataset.mxid, now = performance.now();
        if (lastTap.id === id && now - lastTap.t < 450) { MX.sel = id; go && go.click(); return; }
        lastTap = { id, t: now }; MX.sel = id; MX.t0 = now; sync();
      });
      ov.querySelectorAll('[data-mxg]').forEach(b => b.addEventListener('click', () => { MX.g = b.dataset.mxg; q = ''; ov.querySelector('#mxQ').value = ''; mxKeep(); sync(); }));
      ov.querySelectorAll('[data-mxs]').forEach(b => b.addEventListener('click', () => { MX.sp = b.dataset.mxs; mxKeep(); sync(); }));
      ov.querySelectorAll('[data-mxa]').forEach(b => b.addEventListener('click', () => { MX.amp = +b.dataset.mxa; mxKeep(); sync(); }));
      ov.querySelectorAll('[data-mxf]').forEach(b => b.addEventListener('click', () => { MX.str = +b.dataset.mxf; mxKeep(); sync(); }));
      ov.querySelector('#mxSaveV').addEventListener('click', () => { const v = mxVerSave(MX.sel); if (v) { toast('💾 Đã lưu "' + v.name + '" vào ⭐ Của tôi', 3500); sync(); } });
      ov.querySelectorAll('[data-mxp]').forEach(b => b.addEventListener('click', () => { MX.part = b.dataset.mxp; mxKeep(); sync(); }));
      ov.querySelector('#mxQ').addEventListener('input', e => { q = e.target.value; sync(); });
      const mi = ov.querySelector('#mxMir'); mi.checked = !!MX.mir; mi.addEventListener('change', () => { MX.mir = mi.checked; });
      const fx = ov.querySelector('#mxFx'); fx.checked = gestFx; fx.addEventListener('change', () => { gestFx = fx.checked; const c = $('#gestFx'); if (c) c.checked = gestFx; });
      MX.t0 = performance.now(); sync();
      const tick = () => {
        if (!cv.isConnected) return;
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#20232b'; g.fillRect(0, 0, cv.width, cv.height);
        g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 2; g.beginPath(); g.moveTo(10, cv.height * 0.86); g.lineTo(cv.width - 10, cv.height * 0.86); g.stroke();
        const L = MX.sel ? mxStates(MX.sel, MX.mir, MX.sel.startsWith('g:') ? mxGOf(MX.sel) : null) : [{ a: { ...MX_REST }, head: 0, torso: 0, dy: 0, dx: 0, sy: {} }];
        const per = mxDur() * 1000, i = Math.floor((performance.now() - (MX.t0 || 0)) / per) % (L.length + 6);   // a short rest at the end of each loop
        mxDrawFig(g, L[Math.min(i, L.length - 1)], cv.width / 2, cv.height * 0.86 - cv.height * 0.4, cv.height * 0.55);
        raf = requestAnimationFrame(tick);
      };
      tick();
    }
  }).then(async v => {
    cancelAnimationFrame(raf);
    if(v==='el')return elDialog();
    if (v === 'go' && MX.sel) await mxUse(MX.sel);
  });
}
{ const row = $('#ppGests'); if (row) { const b = document.createElement('button'); b.className = 'chip small on'; b.id = 'mxBtn'; b.textContent = '🎬 Thư viện…'; b.title = 'Mọi chuyển động có sẵn: cơ bản, hội thoại, hài, võ thuật, kiếm, khinh công, cảm xúc + của tôi + của nhân vật'; b.addEventListener('click', mxDialog); row.prepend(b); } }
// cards for the Kho → Chuyển động tab (library.js): every built-in move, tap = use it from the frame being viewed
function mxLibItems(tab) {
  const seen = new Set(), out = [];
  for (const [g, n, ids] of MX_GROUPS) for (const id of ids || []) {
    if (seen.has(id)) continue; seen.add(id); const it = mxItem(id); if (!it) continue;
    out.push({ id: 'mx:' + id, tab, name: it.name, sub: n.replace(/^\S+\s/, ''), icon: it.e, use: () => mxUse(id), g });
  }
  return out;
}
