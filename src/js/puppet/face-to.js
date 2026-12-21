/* ===== 👀 Đối mặt: hai nhân vật luôn nhìn về phía nhau (Frame VL E1) =====
   Chọn 2 layer (vai A, B) theo id. Mỗi vai có cấu hình trên mảnh gốc p.fc (qua ppPartMeta, 🧍 Kho đổi id qua faRemap):
   { nat: 1 | -1 = hình gốc (không lật) nhìn sang phải / trái, md: 'head' chỉ lật đầu | 'body' lật cả người | 'lock' khoá hướng,
     hd: id mảnh Đầu, nk: id mảnh Cổ (có thì lật từ cổ, đầu đi theo), tl: độ nghiêng đầu tối đa, alt: -1 = lật hình,
     k ≥ 0 = khi nhìn ngược dùng hình thứ k (alts) của mảnh đầu thay vì lật (cho đầu có sẵn góc kia) }.
   Trục lật của 1 mảnh = p.fax (px theo ảnh mảnh, tính từ khớp; ppMats lật quanh x = px + fax nên điểm cổ của hình đứng yên).
   faApply = 1 ppSnapStep: mỗi frame trong phạm vi tính hướng từ vị trí khớp gốc 2 vai (không đổi khi tự lật), có vùng chết
   FA_DEAD nên 2 vai trùng X không lật đi lật lại, chỉ đổi khi đã vượt hẳn nhau; ghi fl (gốc hoặc mảnh đầu/cổ, cờ faf), hoặc v
   (fav = hình cũ), và nghiêng đầu về phía đầu vai kia (kẹp ± tl, làm mượt 3 frame, fat = phần đã cộng để chạy lại không cộng dồn);
   frame được ghi thành keyframe của layer đó. Thiếu mảnh đầu ở chế độ Chỉ đầu = báo đúng vai và bỏ qua vai đó. */
const FA_MODES = [['head', '🙂 Chỉ đầu'], ['body', '🧍 Toàn thân'], ['lock', '🔒 Khoá hướng']];
const FA_TILTS = [0, 10, 15, 25];
const FA_DEAD = () => Math.max(6, 0.02 * W);
const FA_SCOPES = [['scene', 'Từ frame này tới hết cảnh'], ['sel', 'Các frame ☑ đã chọn'], ['all', 'Cả phim']];
function faRemap(fc, map) { if (!fc) return null; const o = { ...fc }; for (const k of ['hd', 'nk']) if (o[k]) o[k] = map(o[k]) || null; return o; }
const faNeckRx = /\b(cổ|co|neck)\b/i;
function faHeadOf(rid) { return lyrParts(rid).find(p => p.role === 'head') || null; }
function faNeckOf(rid, hd) {   // a piece named "Cổ" that the head hangs from
  if (!hd) return null; let g = hd.parent ? ppPart(hd.parent) : null, n = 0;
  while (g && n++ < 10) { if (faNeckRx.test(g.name || '') || faNeckRx.test(libNorm(g.name || ''))) return g; g = g.parent ? ppPart(g.parent) : null; }
  return null;
}
// the setup of one character: what is saved on its root, missing values guessed
function faCfg(rid) {
  const r = ppPart(rid), o = (r && r.fc) || {}, hd = (o.hd && ppPart(o.hd)) || faHeadOf(rid);
  const nk = o.nk === '' ? null : (o.nk && ppPart(o.nk)) || (o.nk === undefined ? faNeckOf(rid, hd) : null);
  const g = hd ? gaitFacing(hd) : 0;
  return { nat: o.nat === -1 || o.nat === 1 ? o.nat : g < 0 ? -1 : 1, md: o.md || (hd ? 'head' : 'body'), hd: hd ? hd.id : '', nk: nk ? nk.id : '', tl: o.tl == null ? 15 : o.tl, alt: o.alt == null ? -1 : o.alt, guess: o.nat == null };
}
// problems that stop a character from facing (named per character, nothing is changed for it)
function faCheck(rid, c, i) {
  const nm = fcName(rid, i), hd = c.hd && ppPart(c.hd);
  if (!ppPart(rid)) return `Vai ${'AB'[i]}: không còn layer này`;
  if (c.md === 'head' && !hd) return `${nm} (vai ${'AB'[i]}) thiếu mảnh Đầu: mở "Gán xương…" chọn vai trò Đầu cho 1 mảnh, hoặc chọn 🧍 Toàn thân`;
  if (hd && ppCharOf(hd) !== rid) return `${nm} (vai ${'AB'[i]}): mảnh Đầu đã chọn không thuộc nhân vật này`;
  if (c.md === 'head' && c.alt >= 0 && !(hd.alts && hd.alts[c.alt])) return `${nm} (vai ${'AB'[i]}): đầu không có hình thứ ${c.alt + 1}`;
  return null;
}
const faFl = (P, id) => !!(id && P[id] && P[id].fl);
// world points of a character on frame f (before this feature changes anything): root joint + head joint
function faPts(f, rid, c) {
  const r = ppPart(rid); if (!r || r.lh || ppOffAt(f, rid)) return null;
  const P = ppPoseFor0(f) || {}; if (P[rid] && P[rid].h) return null;
  const M = ppMats(P), o = mApply(M[rid], r.px, r.py), hd = c.hd && ppPart(c.hd);
  return { x: o.x, y: o.y, hy: hd && M[hd.id] ? mApply(M[hd.id], hd.px, hd.py).y : o.y, P };
}
// which way a character looks on screen in pose P: +1 right, -1 left
function faLook(P, rid, c) {
  const pc = c.nk || c.hd; let s = c.nat * (faFl(P, rid) ? -1 : 1);
  if (c.md !== 'body' && pc && pc !== rid && faFl(P, pc)) s = -s;
  if (c.alt >= 0 && c.hd && P[c.hd] && P[c.hd].fav != null) s = -s;
  return s;
}
function faIdx(scope) {
  if (scope === 'sel' && typeof msel !== 'undefined' && msel.size > 1) return S.frames.map((f, i) => (msel.has(f.id) ? i : -1)).filter(i => i >= 0);
  if (scope === 'all') return S.frames.map((_, i) => i);
  return cfIdx();
}
// per frame and per role: wanted look (±1) + head tilt (screen degrees); null = hidden there
function faPlan(idx, ids, cfgs) {
  const dead = FA_DEAD(), out = { [ids[0]]: [], [ids[1]]: [] };
  for (let s = 0; s < 2; s++) {
    const me = ids[s], ot = ids[1 - s], c = cfgs[s]; let d = null; const tilts = [];
    for (const i of idx) {
      const f = S.frames[i], A = faPts(f, me, c), B = faPts(f, ot, cfgs[1 - s]);
      if (!A) { out[me].push(null); tilts.push(null); continue; }
      if (d == null) d = faLook(A.P, me, c);   // start from where the character already looks
      if (B && c.md !== 'lock') { const dx = B.x - A.x; if (Math.abs(dx) >= dead) d = Math.sign(dx); }
      let t = 0;
      if (B && c.tl > 0 && c.hd) { const look = c.md === 'lock' ? faLook(A.P, me, c) : d; t = clamp(Math.atan2(B.hy - A.hy, Math.max(Math.abs(B.x - A.x), dead)) / DEG, -c.tl, c.tl) * look; }
      out[me].push({ i, d: c.md === 'lock' ? faLook(A.P, me, c) : d }); tilts.push(B ? t : 0);
    }
    // a light 3-frame smoothing of the tilt (no jitter when the other one jumps)
    out[me].forEach((e, k) => { if (!e) return; let n = 0, sum = 0; for (let j = k - 1; j <= k + 1; j++) if (tilts[j] != null && j >= 0 && j < tilts.length) { sum += tilts[j]; n++; } e.t = n ? sum / n : 0; });
  }
  return out;
}
// write the plan for one character into one frame's pose (returns true when anything changed)
function faWrite(f, rid, c, e) {
  const P0 = f.pp || {}; f.pp = { ...P0 };
  const Q = id => (f.pp[id] = { ...(f.pp[id] || {}) });
  const pc = c.nk || c.hd, hd = c.hd;
  // a flip this feature put on the head / neck before is taken back first in the other modes
  if (pc && pc !== rid && c.md !== 'head' && f.pp[pc] && f.pp[pc].faf) { const q = Q(pc); delete q.fl; delete q.faf; }
  if (hd && c.md !== 'head' && f.pp[hd] && f.pp[hd].fav != null) { const q = Q(hd); q.v = q.fav; delete q.fav; }
  const rootFl = () => faFl(f.pp, rid);
  if (c.md === 'body') {
    const pcFl = pc && pc !== rid && faFl(f.pp, pc), want = (e.d !== c.nat) !== !!pcFl, q = Q(rid);
    if (want) q.fl = true; else delete q.fl;
  } else if (c.md === 'head') {
    const opp = (c.nat * (rootFl() ? -1 : 1)) !== e.d;
    if (c.alt >= 0) {
      const q = Q(hd);
      if (pc && f.pp[pc] && f.pp[pc].faf) { const p = Q(pc); delete p.fl; delete p.faf; }
      if (opp) { if (q.fav == null) q.fav = q.v || 0; q.v = c.alt + 1; } else if (q.fav != null) { q.v = q.fav; delete q.fav; }
    } else {
      const q = Q(pc); if (opp) { q.fl = true; q.faf = 1; } else if (q.faf || q.fl) { delete q.fl; delete q.faf; }
    }
  }
  if (hd) {   // head tilt: screen degrees → pose degrees (a flipped parent turns the other way on screen)
    const par = (rootFl() ? -1 : 1) * (pc && pc !== hd && faFl(f.pp, pc) ? -1 : 1);
    const q = Q(hd), was = q.fat || 0, t = Math.round((e.t || 0) * par * 10) / 10;
    q.r = (q.r || 0) - was + t; if (t) q.fat = t; else delete q.fat;
  }
  ppLayerSetKey(f, rid, true); f.ver++; queueThumbFor(f);
  return true;
}
// one undo step. ids = [A, B] root ids, cfgs = setups (saved on the roots), roles = {partId: role} from "Gán xương…"
async function faApply(ids, cfgs, scope, roles, axes) {
  const idx = faIdx(scope || 'scene');
  if (!idx.length) { toast('Không có frame nào trong phạm vi đã chọn'); return { n: 0, skip: [] }; }
  if (ids[0] === ids[1]) { toast('Chọn 2 nhân vật khác nhau'); return { n: 0, skip: [] }; }
  let res = { n: 0, skip: [], flips: {} };
  await ppSnapStep(() => {
    for (const [pid, role] of Object.entries(roles || {})) { const p = ppPart(pid); if (p && (p.role || '') !== role) p.role = role || ''; }
    for (const [pid, ax] of Object.entries(axes || {})) { const p = ppPart(pid); if (p) { if (ax) p.fax = ax; else delete p.fax; } }
    const ok = [], use = cfgs.map((c, s) => {
      const r = ppPart(ids[s]); if (r) r.fc = { nat: c.nat, md: c.md, hd: c.hd || null, nk: c.nk || '', tl: c.tl, alt: c.alt };
      const err = faCheck(ids[s], c, s); if (err) res.skip.push(err); else ok.push(s); return c;
    });
    if (!ok.length) return;
    const plan = faPlan(idx, ids, use);
    for (const s of ok) {
      let last = null, n = 0;
      for (const e of plan[ids[s]]) { if (!e) continue; if (last != null && e.d !== last) n++; last = e.d; faWrite(S.frames[e.i], ids[s], use[s], e); }
      res.flips[ids[s]] = n;
    }
    res.n = idx.length; S.frames.forEach(f => { f.playKey = ''; });
  });
  if (res.skip.length) toast(res.skip.join(' · '), 6000);
  if (typeof ppSyncBar === 'function') ppSyncBar();
  return res;
}
let faLast = null;   // A/B chosen last time (this session)
function faDialog() {
  if (playing) stopPlay();
  const roots = lyrOrder().filter(p => !p.pinr);   // mặc định chọn 2 NGƯỜI = layer nhiều mảnh (bỏ trời / sàn / trúc 🎋, đạo cụ 🗡, hạt 🍂, nền tranh 🖼)
  if (roots.length < 2) { toast('Cần ít nhất 2 nhân vật ghép (🧍 Kho nhân vật, 🦴 Xưởng…)', 4000); return Promise.resolve(null); }
  const f = curFrame(), ppl = roots.filter(r => !r.ob && !r.prop && !r.em && !r.bp && lyrParts(r.id).length > 1), byX = [...(ppl.length >= 2 ? ppl : roots)].sort((p, q) => fcX(f, p.id) - fcX(f, q.id)), name = id => fcName(id, roots.findIndex(r => r.id === id));
  let ids = faLast && faLast.every(id => roots.some(r => r.id === id)) && faLast[0] !== faLast[1] ? [...faLast] : [byX[0].id, byX[1].id];
  const cfgs = ids.map(faCfg), roles = {}, axes = {};
  let scope = typeof msel !== 'undefined' && msel.size > 1 ? 'sel' : 'scene';
  const chOpts = v => roots.map(r => prodOption(r.id, name(r.id), v)).join('');
  const partOpts = (rid, v, none) => (none ? prodOption('', none, v) : '') + lyrParts(rid).map(p => prodOption(p.id, (p.name || PP_ROLES[p.role] || 'Mảnh'), v)).join('');
  const side = s => {
    const c = cfgs[s], rid = ids[s], hd = c.hd && ppPart(c.hd), pc = ppPart(c.nk || c.hd), alts = hd && hd.alts ? hd.alts : [];
    const ax = pc ? (axes[pc.id] != null ? axes[pc.id] : pc.fax || 0) : 0, err = faCheck(rid, c, s);
    return `<div class="faSide" data-fas="${s}"><div class="faHd"><b>Vai ${'AB'[s]}</b> <select data-fak="rid" aria-label="Nhân vật vai ${'AB'[s]}">${chOpts(rid)}</select></div>
      <div class="faRow">${FA_MODES.map(([k, l]) => `<button class="chip small${c.md === k ? ' on' : ''}" data-fam="${k}">${l}</button>`).join('')}</div>
      <div class="faRow"><span>Hình gốc nhìn</span><button class="chip small${c.nat < 0 ? ' on' : ''}" data-fan="-1">◀ Trái</button><button class="chip small${c.nat > 0 ? ' on' : ''}" data-fan="1">Phải ▶</button>${c.guess ? '<span class="hint">(đoán, sửa nếu sai)</span>' : ''}</div>
      <div class="faRow"><label>Đầu <select data-fak="hd">${partOpts(rid, c.hd, '— không có —')}</select></label><label>Cổ <select data-fak="nk">${partOpts(rid, c.nk, '— không lật từ cổ —')}</select></label></div>
      <div class="faRow"><label>Khi nhìn ngược <select data-fak="alt">${prodOption(-1, 'Lật hình đầu', c.alt)}${alts.map((a, k) => prodOption(k, 'Dùng hình ' + (k + 2) + (a.name ? ' · ' + a.name : ''), c.alt)).join('')}</select></label>
        <label>Nghiêng đầu tối đa <select data-fak="tl">${FA_TILTS.map(t => prodOption(t, t ? t + '°' : 'Không nghiêng', c.tl)).join('')}</select></label></div>
      <div class="faRow"><span>Trục lật</span><button class="chip small" data-fax="-1">−</button><b class="faAx">${Math.round(ax)} px</b><button class="chip small" data-fax="1">＋</button><button class="chip small" data-fax="0">↺</button></div>
      <canvas class="faPrev" width="240" height="150" aria-label="Xem trước khi lật"></canvas>
      ${err ? `<p class="faErr">⚠ ${escHtml(err)}</p>` : ''}
      <details class="faRoles"><summary>Gán xương… (vai trò từng mảnh)</summary>${lyrParts(rid).filter(p => p.id !== rid).map(p => `<label>${escHtml(p.name || 'Mảnh')} <select data-far="${p.id}">${Object.entries(PP_ROLES).map(([k, l]) => prodOption(k, l, roles[p.id] != null ? roles[p.id] : p.role || '')).join('')}</select></label>`).join('') || '<p class="hint">Layer này chỉ có 1 mảnh.</p>'}
        ${faPropsOf(rid)}</details></div>`;
  };
  let ov = null;
  const redraw = () => { const box = ov.querySelector('#faSides'); box.innerHTML = side(0) + side(1); ov.querySelectorAll('.faPrev').forEach((cv, s) => faPreview(cv, ids[s], cfgs[s], axes)); };
  return modal({
    title: '👀 Đối mặt',
    html: `<div id="faSides" class="faSides"></div>
      <div class="faRow"><label>Phạm vi <select id="faScope">${FA_SCOPES.map(([k, l]) => prodOption(k, l, scope)).join('')}</select></label></div>
      <p class="hint">Mỗi frame, hai vai quay về phía nhau theo chỗ đứng: chỉ đổi hướng khi đã vượt hẳn qua nhau (đứng trùng chỗ không lật đi lật lại), đầu nghiêng về phía đầu người kia trong giới hạn. Mỗi frame trong phạm vi thành keyframe của 2 layer, 1 lần hoàn tác gỡ hết.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Cho nhìn nhau', value: 'go', primary: true, action: () => { if (ids[0] === ids[1]) { toast('Chọn 2 nhân vật khác nhau'); return false; } } }],
    onOpen: o => {
      ov = o; redraw();
      ov.querySelector('#faScope').onchange = e => { scope = e.target.value; };
      ov.addEventListener('change', e => {
        const t = e.target, sd = t.closest('[data-fas]'); if (!sd) return; const s = +sd.dataset.fas, c = cfgs[s];
        if (t.dataset.far) { roles[t.dataset.far] = t.value; if (t.value === 'head' && !c.hd) c.hd = t.dataset.far; redraw(); return; }
        const k = t.dataset.fak; if (!k) return;
        if (k === 'rid') { ids[s] = t.value; cfgs[s] = faCfg(t.value); }
        else if (k === 'hd' || k === 'nk') c[k] = t.value;
        else c[k] = +t.value;
        redraw();
      });
      ov.addEventListener('click', e => {
        const b = e.target.closest('button'), sd = b && b.closest('[data-fas]'); if (!sd) return; const s = +sd.dataset.fas, c = cfgs[s];
        if (b.dataset.fam) c.md = b.dataset.fam;
        else if (b.dataset.fan) { c.nat = +b.dataset.fan; c.guess = false; }
        else if (b.dataset.fax != null) { const pc = ppPart(c.nk || c.hd); if (!pc) return; const now = axes[pc.id] != null ? axes[pc.id] : pc.fax || 0; axes[pc.id] = +b.dataset.fax ? now + (+b.dataset.fax) * Math.max(1, Math.round(pc.c ? pc.c.width / 100 : 1)) : 0; }
        else return;
        redraw();
      });
    }
  }).then(async v => {
    if (v !== 'go') return null;
    faLast = [...ids];
    const res = await faApply(ids, cfgs, scope, roles, axes);
    if (res.n) {
      const fl = ids.map((id, s) => res.flips[id] != null ? `${name(id)} đổi hướng ${res.flips[id]} lần` : null).filter(Boolean).join(', ');
      toast(`👀 Đã cho nhìn nhau trên ${res.n} frame${fl ? ': ' + fl : ''}.`, 4000);
    }
    return res;
  });
}
// props hung on this character (they follow the hand / body by 🎯 Gắn theo, so a head-only flip leaves them alone)
function faPropsOf(rid) {
  const mine = new Set(lyrParts(rid).map(p => p.id));
  const props = ppRoots().filter(r => r.tg && mine.has(r.tg.id));
  if (!props.length) return '<p class="hint">Đạo cụ: chưa có đạo cụ nào gắn vào nhân vật này.</p>';
  return '<p class="hint">Đạo cụ đi theo: ' + props.map(r => escHtml((r.lname || 'Đạo cụ') + ' → ' + ((ppPart(r.tg.id) || {}).name || 'mảnh'))).join(', ') + '. Chỉ đầu: đạo cụ giữ nguyên; Toàn thân: lật theo tay cầm.</p>';
}
// preview: the character now and flipped, with the flip axis and the neck joint
function faPreview(cv, rid, c, axes) {
  const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
  const f = curFrame(), r = ppPart(rid); if (!f || !r) return;
  const P = { ...(ppPoseFor0(f) || {}) }, pc = c.md === 'body' ? r : ppPart(c.nk || c.hd); if (!pc) return;
  const keep = pc.fax; if (axes[pc.id] != null) pc.fax = axes[pc.id];
  const Pf = { ...P, [pc.id]: { ...(P[pc.id] || {}), fl: !(P[pc.id] && P[pc.id].fl) } };
  const b = vwBox(f, rid); if (!b) { pc.fax = keep; return; }
  const sc = Math.min(cv.height * 0.9 / Math.max(1, b.h), cv.width * 0.45 / Math.max(1, b.h * 0.8));
  try {
    [P, Pf].forEach((pose, k) => {
      const c2 = makeCanvas(), x2 = c2.getContext('2d');
      ppOnlyRoot = rid; try { drawPuppet(x2, pose, f.lip); } finally { ppOnlyRoot = null; }
      const cx = cv.width * (k ? 0.75 : 0.25);
      x.save(); x.translate(cx, cv.height * 0.95); x.scale(sc, sc); x.translate(-b.x, -b.y); x.drawImage(c2, 0, 0);
      const M = ppMats(pose)[pc.id];
      if (M) {   // axis = the line x = px + fax of the piece, joint = its pivot
        const a0 = mApply(M, pc.px + (pc.fax || 0), pc.py - 2000), a1 = mApply(M, pc.px + (pc.fax || 0), pc.py + 2000), j = mApply(M, pc.px, pc.py);
        x.lineWidth = 1.5 / sc; x.strokeStyle = 'rgba(255,80,160,.9)'; x.setLineDash([6 / sc, 4 / sc]); x.beginPath(); x.moveTo(a0.x, a0.y); x.lineTo(a1.x, a1.y); x.stroke(); x.setLineDash([]);
        x.fillStyle = '#3cf'; x.beginPath(); x.arc(j.x, j.y, 4 / sc, 0, Math.PI * 2); x.fill();
      }
      x.restore(); c2.width = 0;
    });
  } finally { pc.fax = keep; }
  x.fillStyle = 'rgba(255,255,255,.8)'; x.font = '12px sans-serif'; x.fillText('Bây giờ', 6, 14); x.fillText('Khi lật', cv.width / 2 + 6, 14);
}
{ const fc = $('#fcBtn'); if (fc) { const b = document.createElement('button'); b.className = 'chip small'; b.id = 'faBtn'; b.textContent = '👀 Đối mặt…'; b.title = 'Hai nhân vật luôn nhìn về phía nhau'; b.addEventListener('click', () => { setTool('puppet'); faDialog(); }); fc.after(b); } }
