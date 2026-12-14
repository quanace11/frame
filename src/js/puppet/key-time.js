/* ===== ⏱ Công cụ thời gian cho keyframe (roadmap 28) =====
   Nút ⏱ Thời gian trên Dòng layer mở hộp làm việc trên keyframe ◆ của layer đang chọn (hoặc mọi layer):
   ↔ Giãn/Co (kéo tay nắm cuối dải xem trước, hoặc chọn ×0,5…×2), ⇄ Đảo ngược, 🔁 Lặp ×N (Nối tiếp chỗ đứng = đi tiếp,
   không quay về), 🪜 Lệch nhịp (mỗi layer trễ hơn layer trước d frame). Vùng = các frame ☑ chọn nhiều, không thì
   từ keyframe đầu tới keyframe cuối của layer. Chỉ đổi dữ liệu keyframe (tư thế + ease của layer), keyframe sau vùng
   dời theo, thiếu frame thì thêm (frameCopyOf). Mỗi lệnh = 1 bước undo (ppSnapStep). Co lại làm 2 keyframe trùng
   1 frame thì giữ cái sau + toast. Chưa dời 〰 đường đi (lip.mv) theo. */
const KT = { op: 'stretch', s: 2, nl: null, n: 2, d: 1, all: false, cont: false, skip: {} };
const KT_OPS = [['stretch', '↔ Giãn/Co'], ['reverse', '⇄ Đảo ngược'], ['loop', '🔁 Lặp'], ['stagger', '🪜 Lệch nhịp']];
const KT_SC = [0.5, 0.75, 1.5, 2];
function ktKeysOf(rid, a, b) {
  const ids = lyrParts(rid).map(p => p.id), out = [];
  for (let i = Math.max(0, a); i <= b && i < S.frames.length; i++) {
    const f = S.frames[i]; if (!ppLayerKey(f, rid)) continue;
    const P = {}; for (const id of ids) if (f.pp && f.pp[id]) P[id] = ppClone(f.pp[id]);
    out.push({ i, P, e: ppLayerEase(f, rid) });
  }
  return out;
}
// the frames to work on: ☑ selected frames, else the selected layer's first … last keyframe
function ktRange(rid) {
  if (mselOn && msel.size >= 2) { const idx = mselIdx(); return [idx[0], idx[idx.length - 1]]; }
  const k = ktKeysOf(rid, 0, S.frames.length - 1);
  return k.length >= 2 ? [k[0].i, k[k.length - 1].i] : null;
}
function ktEaseRev(e) {
  if (easeCurve(e)) { const [x1, y1, x2, y2] = e.c; return { ...e, c: [1 - x2, 1 - y2, 1 - x1, 1 - y1] }; }
  return e === 'in' ? 'out' : e === 'out' ? 'in' : e;
}
function ktPoseSame(A, B, rid, noRoot) {
  const strip = P => { const o = ppClone(P); if (noRoot && o[rid]) { delete o[rid].dx; delete o[rid].dy; } return JSON.stringify(o); };
  return strip(A) === strip(B);
}
// plan for one layer: { rid, from, keys: [{i, P, e}] } = every keyframe of that layer from `from` on, after the change
function ktPlan(rid, a, b, o, j) {
  const end = S.frames.length - 1;
  if (o.op === 'stagger') {
    const keys = ktKeysOf(rid, a, end); if (!keys.length) return null;
    const sh = j * o.d; return { rid, from: keys[0].i, keys: keys.map(k => ({ ...k, i: k.i + sh })), clash: 0, lo: keys[0].i, hi: keys[keys.length - 1].i, sh };
  }
  const keys = ktKeysOf(rid, a, b); if (keys.length < 2) return null;
  const after = ktKeysOf(rid, keys[keys.length - 1].i + 1, end), lo = keys[0].i, hi = keys[keys.length - 1].i, L = hi - lo, n = keys.length;
  let out = [], shift = 0;
  if (o.op === 'stretch') {
    const nl = Math.max(1, o.nl != null ? o.nl : Math.round(L * o.s));
    out = keys.map(k => ({ ...k, i: lo + Math.round((k.i - lo) * nl / L) })); shift = nl - L;
  } else if (o.op === 'reverse') {
    out = keys.map((k, idx) => ({ i: lo + hi - k.i, P: k.P, e: idx === 0 ? keys[n - 1].e : ktEaseRev(keys[idx - 1].e) }));
    out.sort((x, y) => x.i - y.i);
  } else if (o.op === 'loop') {
    const same = ktPoseSame(keys[0].P, keys[n - 1].P, rid, o.cont), per = L + (same ? 0 : 1);
    const r0 = keys[0].P[rid] || {}, r1 = keys[n - 1].P[rid] || {}, Dx = (r1.dx || 0) - (r0.dx || 0), Dy = (r1.dy || 0) - (r0.dy || 0);
    out = keys.map(k => ({ ...k }));
    for (let c = 1; c < o.n; c++) keys.forEach((k, idx) => {
      if (same && idx === 0) return;
      const P = ppClone(k.P);
      if (o.cont) { const q = P[rid] = { ...(P[rid] || {}) }; q.dx = (q.dx || 0) + c * Dx; q.dy = (q.dy || 0) + c * Dy; }
      out.push({ i: k.i + c * per, P, e: k.e });
    });
    shift = (o.n - 1) * per;
    if (o.cont && after.length) after.forEach(k => { const q = k.P[rid] = { ...(k.P[rid] || {}) }; q.dx = (q.dx || 0) + (o.n - 1) * Dx; q.dy = (q.dy || 0) + (o.n - 1) * Dy; });
  }
  const all = out.concat(after.map(k => ({ ...k, i: k.i + shift })));
  const byI = new Map(); let clash = 0;
  for (const k of all) { if (byI.has(k.i)) clash++; byI.set(k.i, k); }   // later key wins
  return { rid, from: lo, keys: [...byI.values()].sort((x, y) => x.i - y.i), clash, lo, hi, L, shift };
}
function ktLayers(rid, o) {
  if (o.op === 'stagger') return lyrOrder().filter(r => !r.lh && !KT.skip[r.id]).map(r => r.id);
  return o.all ? lyrRoots().map(r => r.id) : [rid];
}
function ktPlans(rid, o) {
  const rg = ktRange(rid); if (!rg) return null;
  const [a, b] = rg; let j = 0; const plans = [];
  for (const id of ktLayers(rid, o)) { const p = ktPlan(id, a, b, o, j); if (p) { plans.push(p); j++; } }
  return plans.length ? { a, b, plans } : null;
}
async function ktApply(o) {
  const rid = lgSelRoot(); if (!rid || !S.pp) { toast('Chạm chọn 1 layer trước'); return false; }
  const pl = ktPlans(rid, o); if (!pl) { toast('Layer cần ít nhất 2 keyframe ◆ (hoặc chọn nhiều frame ☑)'); return false; }
  let need = S.frames.length, clash = 0;
  for (const p of pl.plans) { clash += p.clash; for (const k of p.keys) need = Math.max(need, k.i + 1); }
  const n0 = S.frames.length;
  await ppSnapStep(async () => {
    const addedFrames = [];
    if (need > n0) {
      const src = S.frames[n0 - 1]; await ensureLoaded(src);
      for (let k = n0; k < need; k++) { const f = frameCopyOf(src, true); f.ppKey = false; delete f.ppK; delete f.ppE; addedFrames.push(f); }
      S.frames.push(...addedFrames); loaded.push(...addedFrames);
    }
    for (const p of pl.plans) {
      for (let i = p.from; i < S.frames.length; i++) if (ppLayerKey(S.frames[i], p.rid)) { ppLayerSetKey(S.frames[i], p.rid, false); markEdited(S.frames[i]); }
      for (const k of p.keys) { const f = S.frames[k.i]; ppSetCharPose(f, p.rid, k.P, false); ppLayerSetEase(f, p.rid, k.e); markEdited(f); }
    }
    return { addedFrames };
  });
  lgSync(true);
  const name = KT_OPS.find(x => x[0] === o.op)[1];
  const ends = pl.plans.map(p => p.keys[p.keys.length - 1].i);
  playRangeOnce = [Math.min(...pl.plans.map(p => p.from)), Math.max(...ends)]; await startPlay();
  toast(`⏱ ${name}: xong${need > n0 ? ` (thêm ${need - n0} frame)` : ''}${clash ? ` · ${clash} keyframe trùng frame, giữ cái sau` : ''}`, 3500);
  return true;
}
// preview strip: frames on the x axis, ◆ before (grey, top row) and after (accent, bottom row) for each layer
function ktDrawStrip(cv, rid, o, hiLock) {
  const ctx = cv.getContext('2d'), dpr = devicePixelRatio || 1, W = cv.clientWidth || 300, pl = ktPlans(rid, o);
  const rows = pl ? pl.plans.length : 1, H = Math.min(150, 26 + rows * 30); cv.style.height = H + 'px';
  cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  if (!pl) { ctx.fillStyle = '#999'; ctx.font = '13px sans-serif'; ctx.fillText('Layer cần ít nhất 2 keyframe ◆', 8, 20); return null; }
  let lo = Infinity, hi = 0; for (const p of pl.plans) { lo = Math.min(lo, p.from); for (const k of p.keys) hi = Math.max(hi, k.i); hi = Math.max(hi, p.hi); }
  lo = Math.max(0, lo - 1); hi = Math.max(hi + 1, lo + 4, hiLock || 0); const n = hi - lo + 1, cw = (W - 16) / n, X = i => 8 + (i - lo + 0.5) * cw;
  ctx.fillStyle = 'rgba(128,128,128,.13)'; for (let i = lo; i <= hi; i++) if (i % 2) ctx.fillRect(X(i) - cw / 2, 18, cw, H - 18);
  ctx.fillStyle = '#888'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
  const step = Math.max(1, Math.ceil(24 / cw)); for (let i = lo; i <= hi; i++) if ((i + 1) % step === 0 || i === lo) ctx.fillText(String(i + 1), X(i), 12);
  if (S.frames.length - 1 < hi) { ctx.fillStyle = 'rgba(255,190,60,.18)'; ctx.fillRect(X(S.frames.length) - cw / 2, 18, X(hi) - X(S.frames.length) + cw, H - 18); }
  const dia = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.fill(); };
  pl.plans.forEach((p, r) => {
    const y = 24 + r * 30, old = ktKeysOf(p.rid, 0, S.frames.length - 1).filter(k => k.i >= p.from);
    old.forEach(k => dia(X(k.i), y + 6, 5, 'rgba(150,150,150,.75)'));
    p.keys.forEach(k => dia(X(k.i), y + 18, 6, '#ff9d2e'));
    if (rows > 1) { ctx.fillStyle = '#aaa'; ctx.textAlign = 'left'; ctx.fillText(lyrName(ppPart(p.rid)).slice(0, 14), 10, y + 2); ctx.textAlign = 'center'; }
  });
  let grip = null;
  if (o.op === 'stretch') { const p = pl.plans[0], e = p.lo + p.L + p.shift; grip = { x: X(e), lo: p.lo, L: p.L, slo: lo, hi, cw }; ctx.fillStyle = '#ff9d2e'; ctx.fillRect(X(e) - 3, 18, 6, H - 18); ctx.fillStyle = '#fff'; ctx.fillRect(X(e) - 1, 24, 2, H - 30); }
  return grip;
}
function ktDialog() {
  const rid = lgSelRoot(); if (!rid || !S.pp) { toast('Chạm chọn 1 layer nhân vật/ảnh trước (trên khung hoặc Dòng layer)'); return; }
  if (!ktRange(rid)) { toast('Layer này cần ít nhất 2 keyframe ◆ (hoặc chọn nhiều frame ☑)'); return; }
  KT.nl = null;
  const nm = s => String(s).replace(/[<>&"]/g, '');
  const html = `<p class="lbl" id="ktWhat"></p>
<div class="grp" id="ktOps">${KT_OPS.map(([k, t]) => `<button class="chip" data-ktop="${k}">${t}</button>`).join('')}</div>
<canvas id="ktStrip" style="width:100%;height:60px;display:block;margin:8px 0;touch-action:none;border-radius:8px;background:var(--panel2)"></canvas>
<div id="ktOpt"></div>`;
  modal({ title: '⏱ Thời gian keyframe', html, buttons: [{ label: 'Đóng', value: null }, { label: '✓ Áp dụng', primary: true, cls: 'ktGo', action: async () => { const ok = await ktApply({ ...KT }); return ok ? undefined : false; } }],
    onOpen: ov => {
      const cv = ov.querySelector('#ktStrip'), opt = ov.querySelector('#ktOpt'); let grip = null, drag = false;
      const optHtml = () => {
        const all = `<label class="set-row"><span>Cả các layer khác</span><input type="checkbox" id="ktAll" ${KT.all ? 'checked' : ''}></label>`;
        if (KT.op === 'stretch') return `<div class="set-row"><span>Dài ×</span><span class="grp">${KT_SC.map(s => `<button class="chip small${KT.nl == null && KT.s === s ? ' on' : ''}" data-kts="${s}">×${String(s).replace('.', ',')}</button>`).join('')}</span></div><p class="lbl">Hoặc kéo vạch cam ở cuối dải để đặt độ dài.</p>${all}`;
        if (KT.op === 'reverse') return `<p class="lbl">Keyframe chạy ngược lại: dáng cuối thành dáng đầu. Ease đổi chiều (Nhanh dần ↔ Chậm dần).</p>${all}`;
        if (KT.op === 'loop') return `<div class="set-row"><span>Số lần</span><span class="grp">${[2, 3, 4, 6].map(n => `<button class="chip small${KT.n === n ? ' on' : ''}" data-ktn="${n}">×${n}</button>`).join('')}</span></div><label class="set-row"><span>Nối tiếp chỗ đứng (đi tiếp, không quay về)</span><input type="checkbox" id="ktCont" ${KT.cont ? 'checked' : ''}></label>${all}`;
        return `<div class="set-row"><span>Mỗi layer trễ hơn</span><span class="grp">${[1, 2, 3].map(d => `<button class="chip small${KT.d === d ? ' on' : ''}" data-ktd="${d}">${d} frame</button>`).join('')}</span></div><p class="lbl">Thứ tự theo bảng Layer (trên trước). Bỏ tích layer không muốn lệch:</p>${lyrOrder().filter(r => !r.lh).map(r => `<label class="set-row"><span>${nm(lyrName(r))}</span><input type="checkbox" data-ktl="${r.id}" ${KT.skip[r.id] ? '' : 'checked'}></label>`).join('')}`;
      };
      const sync = () => {
        ov.querySelectorAll('[data-ktop]').forEach(b => b.classList.toggle('on', b.dataset.ktop === KT.op));
        const rg = ktRange(rid);
        ov.querySelector('#ktWhat').innerHTML = rg ? `<b>${nm(lyrName(ppPart(rid)))}</b> · frame ${rg[0] + 1} → ${rg[1] + 1}${mselOn && msel.size >= 2 ? ' (frame ☑ đã chọn)' : ' (keyframe đầu → cuối)'}` : '';
        grip = ktDrawStrip(cv, rid, KT);
      };
      const full = () => { opt.innerHTML = optHtml(); sync(); };
      ov.addEventListener('click', e => {
        const t = e.target.closest('[data-ktop],[data-kts],[data-ktn],[data-ktd]'); if (!t) return;
        if (t.dataset.ktop) KT.op = t.dataset.ktop;
        if (t.dataset.kts) { KT.s = +t.dataset.kts; KT.nl = null; }
        if (t.dataset.ktn) KT.n = +t.dataset.ktn;
        if (t.dataset.ktd) KT.d = +t.dataset.ktd;
        full();
      });
      ov.addEventListener('change', e => {
        const t = e.target;
        if (t.id === 'ktAll') KT.all = t.checked; else if (t.id === 'ktCont') KT.cont = t.checked; else if (t.dataset.ktl) { if (t.checked) delete KT.skip[t.dataset.ktl]; else KT.skip[t.dataset.ktl] = 1; }
        sync();
      });
      const pt = e => { const r = cv.getBoundingClientRect(); return e.clientX - r.left; };
      cv.addEventListener('pointerdown', e => { if (KT.op !== 'stretch' || !grip) return; if (Math.abs(pt(e) - grip.x) > Math.max(22, grip.cw)) return; drag = grip.hi; cv.setPointerCapture(e.pointerId); e.preventDefault(); });
      cv.addEventListener('pointermove', e => {
        if (!drag || !grip) return;
        const idx = grip.slo + Math.round((pt(e) - 8) / grip.cw - 0.5);
        const nl = clamp(idx - grip.lo, 1, Math.max(grip.L * 4, grip.L + 40));
        if (nl !== KT.nl) { KT.nl = nl; KT.s = nl / grip.L; opt.querySelectorAll('[data-kts]').forEach(b => b.classList.remove('on')); grip = ktDrawStrip(cv, rid, KT, drag); }
      });
      const up = () => { if (drag) { drag = false; grip = ktDrawStrip(cv, rid, KT); } };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      requestAnimationFrame(full);
    } });
}
$('#lgKt').addEventListener('click', ktDialog);
