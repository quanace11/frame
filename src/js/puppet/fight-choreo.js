/* ===== 🥋 Biên đạo chiến đấu (Võ Lâm C2): chuỗi chiêu cho 2 nhân vật, đánh – đỡ – phản đòn =====
   A fight = a list of beats {by: 'a'|'b', atk, re}: the attacker plays a GESTURES move (đấm, đá, chém, đâm, phi cước) and the
   other one reacts (đỡ, né, trúng đòn, té ngửa). ppGesture(id, {raw, ch, f0, mir}) builds the poses of each side without inserting
   frames; the two runs are lined up so the attacker's strike key (FC_ATK[].k) lands on the same frame as the reaction key
   (FC_RE[].k). Each side faces the other (mir from the screen x of both). Everything (new frames via frameCopyOf, poses, keys,
   shake/flash, sounds) is 1 undo step (ppSnapStep). Opened from 🥋 in the Cử chỉ row, Menu → Nhân vật, / Tìm. */
const FC_ATK = { punch: ['👊 Đấm', 1, 0], kick: ['🦵 Đá', 1, 0], slash: ['⚔ Chém', 1, 1], thrust: ['🤺 Đâm', 1, 1], flykick: ['🦶 Phi cước', 2, 0] };
// reaction: [label, gesture, key index = contact, shake, sound (fist), sound (blade)]
const FC_RE = { block: ['🛡 Đỡ', 'block', 1, 6, 'slap', 'crash'], dodge: ['💨 Né', 'dodge', 0, 0, 'whoosh', 'whoosh'], hit: ['💥 Trúng đòn', 'startle', 0, 16, 'punch', 'punch'], fall: ['😵 Té ngửa', 'fall', 0, 22, 'punch', 'punch'] };
const FC_SPEEDS = [['fast', 'Nhanh', 60], ['mid', 'Vừa', 80], ['slow', 'Chậm', 110]];
const FC_TPL = {
  counter: ['Đánh – đỡ – phản đòn', [{ by: 'a', atk: 'punch', re: 'block' }, { by: 'b', atk: 'kick', re: 'dodge' }, { by: 'a', atk: 'punch', re: 'hit' }]],
  sword: ['Đấu kiếm', [{ by: 'a', atk: 'slash', re: 'block' }, { by: 'b', atk: 'slash', re: 'block' }, { by: 'a', atk: 'thrust', re: 'dodge' }, { by: 'b', atk: 'slash', re: 'hit' }]],
  ko: ['Hạ gục', [{ by: 'a', atk: 'punch', re: 'block' }, { by: 'a', atk: 'kick', re: 'hit' }, { by: 'a', atk: 'flykick', re: 'fall' }]]
};
let FC = null;
function fcLoad() { try { return JSON.parse(localStorage.getItem('fs-fight') || 'null'); } catch (e) { return null; } }
function fcState() {
  if (FC) return FC;
  const o = fcLoad() || {};
  FC = { beats: Array.isArray(o.beats) && o.beats.length ? o.beats.filter(b => FC_ATK[b.atk] && FC_RE[b.re]) : FC_TPL.counter[1].map(b => ({ ...b })), sp: o.sp || 'mid', fx: o.fx !== false };
  return FC;
}
function fcStore() { try { localStorage.setItem('fs-fight', JSON.stringify({ beats: FC.beats, sp: FC.sp, fx: FC.fx })); } catch (e) { softFail('fight-choreo:24', e); } }
const fcName = (rid, i) => { const p = ppPart(rid); return (p && p.lname) || 'Nhân vật ' + (i + 1); };
// screen x of a character's middle at frame f
function fcX(f, rid) { const b = ppBoxOf(f, rid); if (!b) return W / 2; return mApply(b.M, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2).x; }
// index of the k-th key frame of a gesture run (the strike / the reaction)
function fcKeyAt(g, k) { const ks = []; g.isKey.forEach((v, i) => { if (v) ks.push(i); }); return ks.length ? ks[Math.min(k, ks.length - 1)] : g.poses.length - 1; }
function fcPut(f, rid, P) { for (const p of lyrParts(rid)) if (P[p.id]) f.pp[p.id] = { ...P[p.id] }; }

async function fcApply(o) {
  const A = o.a, B = o.b; if (!A || !B || A === B) { toast('Chọn 2 nhân vật khác nhau'); return 0; }
  const beats = (o.beats || []).filter(b => FC_ATK[b.atk] && FC_RE[b.re]); if (!beats.length) { toast('Thêm ít nhất 1 lượt đánh'); return 0; }
  const i0 = S.cur, dur = o.dur || 80, f00 = S.frames[i0];
  const mirA = fcX(f00, A) > fcX(f00, B), mir = { [A]: mirA, [B]: !mirA };   // moves are written facing right
  const hits = []; let total = 0;
  await ppSnapStep(async () => {
    const addedFrames = [];
    const ensure = async n => { while (S.frames.length < n) { const src = S.frames[S.frames.length - 1]; await ensureLoaded(src); const f = frameCopyOf(src, true); f.dur = dur; S.frames.push(f); loaded.push(f); addedFrames.push(f); } };
    let at = i0;
    for (const bt of beats) {
      const att = bt.by === 'b' ? B : A, def = att === A ? B : A, f0 = S.frames[at], R = FC_RE[bt.re];
      const ga = await ppGesture(bt.atk, { raw: 1, ch: att, f0, mir: mir[att], dur: dur / 1000 });
      const gd = await ppGesture(R[1], { raw: 1, ch: def, f0, mir: mir[def], dur: dur / 1000 });
      if (!ga || !gd || !ga.poses.length || !gd.poses.length) continue;
      const ca = fcKeyAt(ga, FC_ATK[bt.atk][1]), cd = fcKeyAt(gd, R[2]), offA = Math.max(0, cd - ca), offD = Math.max(0, ca - cd);
      const L = Math.max(offA + ga.poses.length, offD + gd.poses.length);
      await ensure(at + 1 + L);
      const startA = f0.pp, pick = (g, off, j) => (j < off ? startA : g.poses[Math.min(g.poses.length - 1, j - off)]);
      for (let j = 0; j < L; j++) {
        const f = S.frames[at + 1 + j]; f.pp = { ...(f.pp || {}) }; f.dur = dur;
        fcPut(f, att, pick(ga, offA, j)); fcPut(f, def, pick(gd, offD, j));
        ppLayerSetKey(f, att, true); ppLayerSetKey(f, def, true); f.ver = (f.ver || 0) + 1;
      }
      hits.push({ i: at + 1 + offA + ca, re: bt.re, blade: FC_ATK[bt.atk][2] });
      at += L; total += L;
    }
    ppLayerSetKey(S.frames[i0], A, true); ppLayerSetKey(S.frames[i0], B, true);
    if (o.fx) {
      S.audio = S.audio || {}; S.audio.sfx = [...(S.audio.sfx || [])];
      for (const h of hits) {
        const R = FC_RE[h.re], f = S.frames[h.i]; if (!f) continue;
        for (let k = 0; k < 3 && R[3]; k++) { const g = S.frames[h.i + k]; if (g) g.shake = Math.max(g.shake || 0, Math.round(R[3] / (k + 1))); }
        if (h.re === 'hit' || h.re === 'fall') f.flash = true;
        const kind = R[h.blade ? 5 : 4]; if (SFX[kind]) S.audio.sfx.push({ id: newId(), frameId: f.id, kind, vol: 0.9 });
      }
    }
    return { addedFrames };
  });
  return total;
}

function fcDialog() {
  if (playing) stopPlay();
  const roots = lyrOrder().filter(p => !p.lh && !p.pinr);
  if (roots.length < 2) { toast('Cần ít nhất 2 nhân vật ghép trong frame (🧍 Kho nhân vật, ⚽ Cầu thủ mẫu…)', 4000); return; }
  const st = fcState(), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = curFrame(), byX = [...roots].sort((p, q) => fcX(f, p.id) - fcX(f, q.id));
  const sel = ppSelChar(), a0 = roots.some(p => p.id === sel) ? sel : byX[0].id, b0 = (byX.find(p => p.id !== a0) || byX[1]).id;
  const chOpts = v => roots.map((p, i) => `<option value="${p.id}"${p.id === v ? ' selected' : ''}>${esc(fcName(p.id, i))}</option>`).join('');
  const opts = (M, v) => Object.entries(M).map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}>${x[0]}</option>`).join('');
  const rowsHtml = () => st.beats.map((b, i) => `<div class="fcBeat" data-fci="${i}"><b>${i + 1}.</b>
    <select data-fck="by" title="Ai ra đòn"><option value="a"${b.by !== 'b' ? ' selected' : ''}>A đánh</option><option value="b"${b.by === 'b' ? ' selected' : ''}>B đánh</option></select>
    <select data-fck="atk" title="Đòn">${opts(FC_ATK, b.atk)}</select><span>→</span>
    <select data-fck="re" title="Người kia">${opts(FC_RE, b.re)}</select>
    <button class="chip small" data-fcdel="${i}" title="Bỏ lượt này">🗑</button></div>`).join('');
  return modal({
    title: '🥋 Biên đạo chiến đấu',
    html: `<div class="fcWho"><label>A <select id="fcA">${chOpts(a0)}</select></label><label>B <select id="fcB">${chOpts(b0)}</select></label></div>
      <div class="fcTpl">${Object.entries(FC_TPL).map(([k, t]) => `<button class="chip small" data-fctpl="${k}">${t[0]}</button>`).join('')}</div>
      <div id="fcBeats" class="fcBeats">${rowsHtml()}</div>
      <div class="fcTpl"><button class="chip small" id="fcAdd">＋ Thêm lượt</button>
        ${FC_SPEEDS.map(([k, l]) => `<button class="chip small${st.sp === k ? ' on' : ''}" data-fcsp="${k}">${l}</button>`).join('')}
        <label class="chip small"><input type="checkbox" id="fcFx"${st.fx ? ' checked' : ''}> Rung + tiếng lúc trúng</label></div>
      <p class="hint">Mỗi lượt: 1 người ra đòn, người kia đỡ / né / trúng đòn đúng lúc đòn tới. Hai người tự quay mặt vào nhau. Frame mới thêm sau frame đang xem, 1 lần hoàn tác gỡ hết.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Tạo trận đánh', value: 'go', primary: true }],
    onOpen: ov => {
      const box = ov.querySelector('#fcBeats'), redraw = () => { box.innerHTML = rowsHtml(); };
      box.addEventListener('change', e => { const r = e.target.closest('[data-fci]'), k = e.target.dataset.fck; if (r && k) { st.beats[+r.dataset.fci][k] = e.target.value; fcStore(); } });
      ov.addEventListener('click', e => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.fcdel != null) { st.beats.splice(+t.dataset.fcdel, 1); redraw(); fcStore(); }
        else if (t.dataset.fctpl) { st.beats = FC_TPL[t.dataset.fctpl][1].map(b => ({ ...b })); redraw(); fcStore(); }
        else if (t.id === 'fcAdd') { const l = st.beats[st.beats.length - 1]; st.beats.push({ by: l && l.by === 'a' ? 'b' : 'a', atk: 'punch', re: 'block' }); redraw(); fcStore(); }
        else if (t.dataset.fcsp) { st.sp = t.dataset.fcsp; ov.querySelectorAll('[data-fcsp]').forEach(b => b.classList.toggle('on', b === t)); fcStore(); }
      });
      ov.querySelector('#fcFx').addEventListener('change', e => { st.fx = e.target.checked; fcStore(); });
    }
  }).then(async v => {
    if (v !== 'go') return;
    const a = document.querySelector('#fcA') ? $('#fcA').value : a0, b = document.querySelector('#fcB') ? $('#fcB').value : b0;
    return fcRun(a, b);
  });
}
async function fcRun(a, b) {
  const st = fcState(), i0 = S.cur, sp = FC_SPEEDS.find(x => x[0] === st.sp) || FC_SPEEDS[1];
  if (a === b) { toast('Chọn 2 nhân vật khác nhau'); return 0; }
  const n = await fcApply({ a, b, beats: st.beats, dur: sp[2], fx: st.fx });
  if (n) { toast(`🥋 Đã tạo trận đánh: ${st.beats.length} lượt, ${n} frame. Sửa dáng ở từng frame được, bấm Phát để xem lại.`, 4500); playRangeOnce = [i0, Math.min(S.frames.length - 1, i0 + n)]; startPlay(); }
  return n;
}
{ const row = $('#ppGests'), mx = $('#mxBtn'); if (row) { const b = document.createElement('button'); b.className = 'chip small'; b.id = 'fcBtn'; b.textContent = '🥋 Đánh nhau…'; b.title = 'Biên đạo chiến đấu: chuỗi đòn cho 2 nhân vật (đánh – đỡ – phản đòn)'; b.addEventListener('click', () => { setTool('puppet'); fcDialog(); }); if (mx) mx.after(b); else row.prepend(b); } }
