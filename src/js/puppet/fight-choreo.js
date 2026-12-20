/* ===== 🥋 Biên đạo chiến đấu (Võ Lâm C2): chuỗi chiêu cho 2 nhân vật, đánh – đỡ – phản đòn =====
   A fight = a list of beats {by: 'a'|'b', atk, re}: the attacker plays a GESTURES move (đấm, đá, chém, đâm, phi cước) and the
   other one reacts (đỡ, né, trúng đòn, té ngửa). ppGesture(id, {raw, ch, f0, mir}) builds the poses of each side without inserting
   frames; the two runs are lined up so the attacker's strike key (FC_ATK[].k) lands on the same frame as the reaction key
   (FC_RE[].k). Each side faces the other (mir from the screen x of both). Everything (new frames via prodHold, poses, keys,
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
  FC = { beats: Array.isArray(o.beats) && o.beats.length ? o.beats.filter(b => FC_ATK[b.atk] && FC_RE[b.re]) : FC_TPL.counter[1].map(b => ({ ...b })), hitMs: clamp(+o.hitMs || 0,0,1000), lock: !!o.lock, duo: !!o.duo, multi: !!o.multi, sp: o.sp || 'mid', fx: o.fx !== false };
  return FC;
}
function fcStore() { try { localStorage.setItem('fs-fight', JSON.stringify({ beats: FC.beats, lock:FC.lock, duo:FC.duo, multi:FC.multi, hitMs:FC.hitMs, sp: FC.sp, fx: FC.fx })); } catch (e) { softFail('fight-choreo:24', e); } }
const fcName = (rid, i) => { const p = ppPart(rid); return (p && p.lname) || 'Nhân vật ' + (i + 1); };
// screen x of a character's middle at frame f
function fcX(f, rid) { const b = ppBoxOf(f, rid); if (!b) return W / 2; return mApply(b.M, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2).x; }
// index of the k-th key frame of a gesture run (the strike / the reaction)
function fcKeyAt(g, k) { const ks = []; g.isKey.forEach((v, i) => { if (v) ks.push(i); }); return ks.length ? ks[Math.min(k, ks.length - 1)] : g.poses.length - 1; }
function fcPut(f, rid, P) { for (const p of lyrParts(rid)) if (P[p.id]) f.pp[p.id] = { ...P[p.id] }; }

// The built-in punch has two extensions. Count authored poses, excluding duplicated holds.
function fcStrikes(bt, ga, first, multi) {
  if (!multi || bt.atk !== 'punch') return [first];
  const keys = GESTURES.punch[1];
  if (!keys[3]?.n) return [first];
  const second = keys.slice(0, 3).reduce((n,k) => n + (k.n || 0) + (k.hold || 0), 0) + keys[3].n - 1;
  return second > first && second < ga.poses.length ? [first, second] : [first];
}

// Fit both puppets including attached props. Plan only from the newly inserted poses.
function fcBounds(f, parts) {
  const P = ppPoseFor0(f), M = ppMats(P);
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
  for (const p of parts) {
    if (!p.c || !M[p.id] || P[p.id]?.h) continue;
    const {x,y,c} = ppImg(p,P[p.id]);
    for (const u of [x,x+c.width]) for (const v of [y,y+c.height]) {
      const q = mApply(M[p.id],u,v);
      l=Math.min(l,q.x); r=Math.max(r,q.x); t=Math.min(t,q.y); b=Math.max(b,q.y);
    }
  }
  return isFinite(l) ? {l,r,t,b} : {l:0,r:W,t:0,b:H};
}
function fcCamera(frames, a, b, impacts, restore) {
  const parts = [...lyrParts(a), ...lyrParts(b)];
  const boxes = frames.map(f => fcBounds(f,parts));
  const plan = boxes.map((_,i) => {
    // A shared envelope keeps both ends of each camera move clear of the fighters.
    const near = boxes.slice(Math.max(0,i-2),i+3);
    const l=Math.min(...near.map(q=>q.l)), r=Math.max(...near.map(q=>q.r));
    const t=Math.min(...near.map(q=>q.t)), bottom=Math.max(...near.map(q=>q.b));
    const punch = impacts.has(i);
    const z = Math.min(punch ? 2.35 : 1.8, (punch ? 0.91 : 0.81)*Math.min(W/(r-l), H/(bottom-t)));
    // Legacy layer parallax applies an additional transform. Prefer a wide shot there.
    const wide = [a,b].some(id => ppPart(id)?.zd && !stgHas(frames[i],id));
    return camClamp({x:(l+r)/2,y:(t+bottom)/2,z:wide ? 1 : z});
  });
  frames.forEach((f,i) => {
    const prev = plan[i-1], now = plan[i];
    f.cam = i && !impacts.has(i)
      ? {...now,tr:'smooth',s:prev,d:f.dur/1000,e:'linear',k:'follow'}
      : {...now,tr:'cut',k:'follow'};
  });
  if (restore && frames.length) frames[frames.length-1].cam = {...restore,tr:'cut'};
}

// Use an explicit weapon / hand tip when provided. Ease into the contact and out again.
function fcContact(block, hit, att, def, beat, mir, parts, lo, hi) {
  const tip = (id,roles) => {
    const group=lyrParts(id), manual=group.find(p=>p.id===parts?.[id]);
    const p=manual || roles.map(k=>group.find(q=>q.role===k)).find(Boolean);
    if (!p?.c) return null;
    const pos=p.role==='torso' && !manual ? tgCenter(p) : ppTipOf(p);
    return mApply(ppMats(ppPoseFor0(block[hit]))[p.id],pos.x,pos.y);
  };
  const side=mir[att]?'L':'R', guard=mir[def]?'R':'L';
  const a=tip(att,/kick/.test(beat.atk)?['shin'+side,'leg'+side]:['fore'+side,'arm'+side]);
  const b=tip(def,beat.re==='block'?['fore'+guard,'arm'+guard,'torso']:['torso','head']);
  if (!a || !b) return;
  block.forEach((f,i)=>{
    if (i<=lo || i>=hi) return;
    const k=i<=hit?(i-lo)/(hit-lo):(hi-i)/(hi-hit);
    const q=ppQ(f,att);
    q.dx=(q.dx||0)+(b.x-a.x)*k; q.dy=(q.dy||0)+(b.y-a.y)*k;
  });
}
async function fcApply(o) {
  const A = o.a, B = o.b; if (!A || !B || A === B) { toast('Chọn 2 nhân vật khác nhau'); return 0; }
  const beats = (o.beats || []).filter(b => FC_ATK[b.atk] && FC_RE[b.re]); if (!beats.length) { toast('Thêm ít nhất 1 lượt đánh'); return 0; }
  const i0 = S.cur, dur = o.dur || 80, f00 = S.frames[i0];
  const mirA = fcX(f00, A) > fcX(f00, B), mir = { [A]: mirA, [B]: !mirA };   // moves are written facing right
  const restore = o.duo && S.frames[i0+1] ? camAt(i0+1) : null;
  const hits = []; let total = 0;
  await ppSnapStep(async () => {
    const addedFrames = [];
    await ensurePng(f00,true);
    let at = i0;
    for (const bt of beats) {
      const att = bt.by === 'b' ? B : A, def = att === A ? B : A, f0 = S.frames[at], R = FC_RE[bt.re];
      const ga = await ppGesture(bt.atk, { raw: 1, ch: att, f0, mir: mir[att], dur: dur / 1000 });
      const gd = await ppGesture(R[1], { raw: 1, ch: def, f0, mir: mir[def], dur: dur / 1000 });
      if (!ga || !gd || !ga.poses.length || !gd.poses.length) continue;
      const ca = fcKeyAt(ga, FC_ATK[bt.atk][1]), cd = fcKeyAt(gd, R[2]), offA = Math.max(0, cd - ca), offD = Math.max(0, ca - cd);
      const strikes = fcStrikes(bt,ga,ca,o.multi).map(k=>k+offA);
      const last = strikes[strikes.length-1];
      // Keep the defender upright until the final knockdown.
      const stagger = strikes.length > 1 && bt.re === 'fall'
        ? await ppGesture('startle', {raw:1,ch:def,f0,mir:mir[def],dur:dur/1000}) : null;
      const L = Math.max(offA + ga.poses.length, last - cd + gd.poses.length);
      const block = Array.from({length:L},()=>prodHold(f00));
      S.frames.splice(at+1,0,...block); addedFrames.push(...block);
      const startA = f0.pp, pick = (g, off, j) => (j < off ? startA : g.poses[Math.min(g.poses.length - 1, j - off)]);
      for (let j = 0; j < L; j++) {
        const f = S.frames[at + 1 + j]; f.pp = { ...(f.pp || {}) }; f.dur = dur;
        fcPut(f, att, pick(ga, offA, j));
        const finalReaction = j >= last - cd;
        const reaction = !finalReaction && stagger ? stagger : gd;
        const reactionStart = finalReaction ? last - cd : stagger ? strikes[0] : offD;
        fcPut(f, def, pick(reaction, reactionStart, j));
        ppLayerSetKey(f, att, true); ppLayerSetKey(f, def, true); f.ver = (f.ver || 0) + 1;
      }
      strikes.forEach((hit,k) => {
        if (bt.re !== 'dodge') {
          block[hit].dur += clamp(+o.hitMs || 0,0,1000);
          if (o.lock) {
            const lo = k ? Math.floor((hit+strikes[k-1])/2) : -1;
            const hi = k+1 < strikes.length ? Math.floor((hit+strikes[k+1])/2) : L-1;
            fcContact(block,hit,att,def,bt,mir,o.parts,lo,hi);
          }
        }
        hits.push({ i: at + 1 + hit, re: stagger && hit !== last ? 'hit' : bt.re, blade: FC_ATK[bt.atk][2] });
      });
      at += L; total += L;
    }
    ppLayerSetKey(S.frames[i0], A, true); ppLayerSetKey(S.frames[i0], B, true);
    if (o.duo) fcCamera(addedFrames,A,B,new Set(hits.filter(h=>h.re!=='dodge').map(h=>h.i-i0-1)),restore);
    if (o.fx) {
      S.audio = S.audio || {}; S.audio.sfx = [...(S.audio.sfx || [])];
      for (const h of hits) {
        const R = FC_RE[h.re], f = S.frames[h.i]; if (!f) continue;
        for (let k = 0; k < 3 && R[3]; k++) { const g = S.frames[h.i + k]; if (g && h.i+k<=at) g.shake = Math.max(g.shake || 0, Math.round(R[3] / (k + 1))); }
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
  let a=a0,b=b0,parts={};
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
      <div class="fcTpl"><label><input id="fcDuo" type="checkbox"${st.duo?' checked':''}> Camera bám đôi, zoom khi trúng</label>
        <label><input id="fcMulti" type="checkbox"${st.multi?' checked':''}> Tính cả hai cú đấm</label></div>
      <div class="fcTpl"><label><input id="fcLock" type="checkbox"${st.lock?' checked':''}> Căn điểm chạm</label>
      <label>A <select id="fcPointA"></select></label><label>B <select id="fcPointB"></select></label>
      <label>Dừng khi trúng (ms) <input id="fcHold" type="number" min="0" max="1000" style="width:75px" value="${st.hitMs}"></label></div>
      <div class="fcTpl"><button id="fcSave" class="chip">Lưu chuỗi này</button><select id="fcSaved"><option value="">Chọn chuỗi đã lưu</option></select></div>
      <p class="hint">Mỗi lượt: 1 người ra đòn, người kia đỡ / né / trúng đòn đúng lúc đòn tới. Hai người tự quay mặt vào nhau. Frame mới thêm sau frame đang xem, 1 lần hoàn tác gỡ hết.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Tạo trận đánh', value: 'go', primary: true, action:()=>{
      a=$('#fcA').value; b=$('#fcB').value;
      if (a===b || !st.beats.length) { toast('Chọn hai người khác nhau và ít nhất một lượt'); return false; }
      parts={[a]:$('#fcPointA').value,[b]:$('#fcPointB').value};
      st.duo=$('#fcDuo').checked; st.multi=$('#fcMulti').checked;
      st.hitMs=clamp(+$('#fcHold').value,0,1000); st.lock=$('#fcLock').checked; fcStore();
    } }],
    onOpen: ov => {
      const box = ov.querySelector('#fcBeats'), redraw = () => { box.innerHTML = rowsHtml(); };
      for (const side of ['A','B']) {
        const pick=ov.querySelector('#fc'+side), dest=ov.querySelector('#fcPoint'+side);
        pick.onchange=()=>{ dest.innerHTML='<option value="">Tự chọn</option>'+lyrParts(pick.value).map(p=>prodOption(p.id,p.name || p.role || 'Mảnh')).join(''); };
        pick.onchange();
      }
      const saved=ov.querySelector('#fcSaved'); let seq=[];
      try { seq=JSON.parse(lsGet('fs-fc-seq') || '[]'); if (!Array.isArray(seq)) seq=[]; } catch { seq=[]; }
      const menu=()=>{ saved.innerHTML='<option value="">Chọn chuỗi đã lưu</option>'+seq.map((x,i)=>prodOption(i,'Chuỗi '+(i+1)+' · '+x.length+' lượt')).join(''); };
      menu();
      ov.querySelector('#fcSave').onclick=()=>{ if (!st.beats.length) return; seq.push(jcopy(st.beats)); lsSet('fs-fc-seq',JSON.stringify(seq)); menu(); saved.value=seq.length-1; };
      saved.onchange=()=>{ if (saved.value!=='') { st.beats=jcopy(seq[+saved.value]); redraw(); fcStore(); } };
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
    return fcRun(a, b, parts);
  });
}
async function fcRun(a, b, parts) {
  const st = fcState(), i0 = S.cur, sp = FC_SPEEDS.find(x => x[0] === st.sp) || FC_SPEEDS[1];
  if (a === b) { toast('Chọn 2 nhân vật khác nhau'); return 0; }
  const n = await fcApply({ a, b, beats: st.beats, dur: sp[2], fx: st.fx, duo:st.duo, multi:st.multi, lock:st.lock, hitMs:st.hitMs, parts });
  if (n) { toast(`🥋 Đã tạo trận đánh: ${st.beats.length} lượt, ${n} frame. Sửa dáng ở từng frame được, bấm Phát để xem lại.`, 4500); playRangeOnce = [i0, Math.min(S.frames.length - 1, i0 + n)]; startPlay(); }
  return n;
}
{ const row = $('#ppGests'), mx = $('#mxBtn'); if (row) { const b = document.createElement('button'); b.className = 'chip small'; b.id = 'fcBtn'; b.textContent = '🥋 Đánh nhau…'; b.title = 'Biên đạo chiến đấu: chuỗi đòn cho 2 nhân vật (đánh – đỡ – phản đòn)'; b.addEventListener('click', () => { setTool('puppet'); fcDialog(); }); if (mx) mx.after(b); else row.prepend(b); } }
