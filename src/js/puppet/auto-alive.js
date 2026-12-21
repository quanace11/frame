/* ===== 😌 Tự sống động: chớp mắt, thở, đung đưa nhẹ cho nhân vật đứng yên =====
   Mảnh gốc có p.alive = {b, br, sw, lv, seed, a, b2} (qua ppPartMeta, object mới mỗi lần đổi → undo tự động):
   b = chớp mắt, br = thở, sw = đung đưa, ws = ⚖ dồn trọng lượng giữa 2 chân (G5, bàn chân đứng yên), lv = 1 Ít / 2 Vừa / 3 Nhiều, a/b2 = id frame đầu/cuối (null = cả phim).
   KHÔNG ghi keyframe: drawPuppet cộng thêm lúc vẽ theo thời gian phim (alPose), chỉ khi phát/xuất (🌊 ppLiveOver đặt alClock),
   nên khung đang sửa đứng yên đúng dáng, tắt là hết. Chớp mắt ngẫu nhiên 2–5 giây nhưng cố định theo seed. */
var alClock = null;   // {i, t}: frame index + film time (s) of the drawing being made live; var: drawPuppet may run before this file
const AL_LV = [[1, 'Ít', 0.6], [2, 'Vừa', 1], [3, 'Nhiều', 1.6]];
function alHash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
// 0 = mở, 1 = nhắm hẳn; mỗi lần chớp ~0,16 s (nhắm nhanh, mở chậm hơn một chút)
function alBlink(t, seed) {
  if (t < 0) return 0;
  let tb = 0.8 + alHash(seed) * 1.5, k = 1;
  while (tb + 0.2 < t && k < 5000) { tb += 2 + alHash(seed + k * 7.31) * 3; k++; }
  const d = t - tb; if (d < 0 || d > 0.17) return 0;
  return d < 0.06 ? d / 0.06 : d < 0.09 ? 1 : 1 - (d - 0.09) / 0.08;
}
const alOn = a => !!(a && (a.b || a.br || a.sw || a.ws));
function alInRange(a, i) {
  const ix = id => (id ? S.frames.findIndex(f => f.id === id) : -1);
  const i0 = a.a ? ix(a.a) : 0, i1 = a.b2 ? ix(a.b2) : S.frames.length - 1;
  return (a.a && i0 < 0) || (a.b2 && i1 < 0) ? false : i >= i0 && i <= i1;
}
// the pose with the life layer added (only for drawings made live: play / export)
function alPose(pose) {
  if (!alClock || !S.pp) return pose;
  const { i, t } = alClock; let out = pose;
  for (const r of S.pp.parts) {
    const a = r.alive; if (r.parent || !alOn(a) || !alInRange(a, i)) continue;
    const A = (AL_LV.find(x => x[0] === a.lv) || AL_LV[1])[2], sd = a.seed || 1, mine = charParts(r);
    const put = (p, fn) => { if (out === pose) out = { ...(pose || {}) }; const q = out[p.id] = { ...(out[p.id] || {}) }; fn(q); };
    if (a.b) {   // chớp mắt: mắt từ 👀 Kho hình có hình Nhắm / Lim dim thì đổi hình, không thì bóp dẹt mảnh mắt
      const c = alBlink(t, sd);
      if (c > 0) for (const p of mine) if (p.role === 'eyes') put(p, q => {
        const ks = p.asset && p.asset.cat === 'eyes' && p.asset.keys, ci = ks ? ks.indexOf('closed') : -1, hi = ks ? ks.indexOf('half') : -1;
        if (ci >= 0 && c > 0.6) { if (ci) q.v = ci; else delete q.v; } else if (hi >= 0 && ci >= 0) { if (c > 0.25) { if (hi) q.v = hi; else delete q.v; } } else q.sy = (q.sy == null ? 1 : q.sy) * (1 - 0.92 * c);
      });
    }
    if (a.br) {   // thở: thân phồng nhẹ theo chiều dọc quanh hông (đầu, tay đi lên theo)
      const s = Math.sin(2 * Math.PI * t / 3.6 + sd), body = mine.find(p => p.role === 'torso') || r;
      put(body, q => { q.sy = (q.sy == null ? 1 : q.sy) * (1 + 0.014 * A * s); q.sx = (q.sx == null ? 1 : q.sx) * (1 + 0.004 * A * s); });
    }
    if (a.ws) {   // G5 ⚖ dồn trọng lượng: hông dời qua lại chậm (chu kỳ 6,4 s), đùi xoay bù nên bàn chân đứng yên trên sàn
      const dx = 0.011 * A * alTall(r, out) * Math.sin(2 * Math.PI * t / 6.4 + sd * 2.3);
      if (Math.abs(dx) > 0.05 && alLegs(mine).length) out = alShift(r, mine, out === pose ? { ...(pose || {}) } : out, dx);
    }
    if (a.sw) {   // đung đưa: cả người nghiêng nhẹ quanh chân, đầu trễ nhịp
      const ph = 2 * Math.PI * t / 5.2 + sd * 1.7;
      const sway = 1.1 * A * Math.sin(ph);
      put(r, q => { q.r = (q.r || 0) + sway; });
      // Keep the planted legs upright when the torso sways with weight shift.
      if (a.ws) for (const [thigh] of alLegs(mine)) {
        put(thigh, q => { q.r = (q.r || 0) - sway; });
      }
      const hd = mine.find(p => p.role === 'head' && p !== r); if (hd) put(hd, q => { q.r = (q.r || 0) + 1.6 * A * Math.sin(ph - 0.9); });
    }
    if ((a.br || a.ws) && out !== pose) {
      const legs = alLegs(mine);
      if (legs.length) {
        const before = ppMats(pose || {}), after = ppMats(out);
        let dy = 0;
        for (const [, shin] of legs) {
          const tip = ppTipOf(shin);
          dy += mApply(before[shin.id], tip.x, tip.y).y - mApply(after[shin.id], tip.x, tip.y).y;
        }
        if (Math.abs(dy / legs.length) > 0.01) put(r, q => { q.dy = (q.dy || 0) + dy / legs.length; });
      }
    }
  }
  return out;
}
// đùi + ống chân 2 bên (ống chân treo vào đùi)
const alLegs = mine => ['L', 'R'].map(sd => [mine.find(p => p.role === 'leg' + sd), mine.find(p => p.role === 'shin' + sd)]).filter(([u, l]) => u && l && l.parent === u.id);
// chiều cao nhân vật trên màn hình (hông → bàn chân × 2, đủ dùng cho biên độ)
function alTall(r, pose) { const b = ppBoxOf({ pp: pose || {} }, r.id); return b ? Math.abs(mApply(b.M, 0, b.y1).y - mApply(b.M, 0, b.y0).y) : H * 0.5; }
// dời gốc dx px theo chiều ngang, mỗi đùi xoay góc làm đầu ống chân (bàn chân) về đúng chỗ cũ (thử 2 chiều, lấy chiều ít lệch)
function alShift(r, mine, pose, dx) {
  const legs = alLegs(mine);
  if (!legs.length) return pose;
  const foot = (P, l) => mApply(ppMats(P)[l.id], ...(q => [q.x, q.y])(ppTipOf(l))), F0 = legs.map(([, l]) => foot(pose, l));
  const q0 = pose[r.id] = { ...(pose[r.id] || {}) }; q0.dx = (q0.dx || 0) + dx;
  legs.forEach(([u, l], k) => {
    const M = ppMats(pose), hp = mApply(M[u.id], u.px, u.py), L = Math.hypot(F0[k].x - hp.x, F0[k].y - hp.y) || 1;
    const fi = Math.asin(clamp(dx / L, -0.5, 0.5)) / DEG, qu = pose[u.id] = { ...(pose[u.id] || {}) }, r0 = qu.r || 0;
    let best = null;
    for (const sg of [1, -1]) { qu.r = r0 + sg * fi; const f1 = foot(pose, l), e = Math.abs(f1.x - F0[k].x) + Math.abs(f1.y - F0[k].y); if (!best || e < best.e) best = { e, r: qu.r }; }
    qu.r = best.r;
  });
  return pose;
}
const alRoot = () => (typeof setRoot === 'function' ? setRoot() : null);
function alSet(r, a) { r.alive = alOn(a) ? { ...a } : null; scheduleSave(); requestRender(); if (typeof sdPropsSync === 'function') sdPropsSync(); alSync(); }
function alRangeName(a) {
  if (!a || (!a.a && !a.b2)) return 'cả phim';
  const ix = id => S.frames.findIndex(f => f.id === id) + 1;
  return `frame ${a.a ? ix(a.a) : 1}–${a.b2 ? ix(a.b2) : S.frames.length}`;
}
function alPreview(r) {
  const a = r && r.alive; if (!alOn(a)) return;
  if (!S.ppSmooth) toast('Bật 🌊 Phát mượt để thấy sống động khi phát');
  let i0 = a.a ? S.frames.findIndex(f => f.id === a.a) : 0, i1 = a.b2 ? S.frames.findIndex(f => f.id === a.b2) : S.frames.length - 1;
  if (S.cur >= i0 && S.cur <= i1) i0 = S.cur;
  if (playing) stopPlay(); playRangeOnce = [Math.max(0, i0), Math.max(0, i1)]; startPlay();
}
async function alDialog() {
  const r = alRoot(); if (!r) { toast('Chạm chọn nhân vật trước'); return; }
  const a0 = r.alive || { b: 1, br: 1, sw: 1, lv: 2 }, eyes = charParts(r).some(p => p.role === 'eyes'), legs = charParts(r).some(p => /^shin[LR]$/.test(p.role));
  const ms = mselOn && msel.size ? mselIdx() : null, sc = sceneList().find(s => S.cur >= s.a && S.cur <= s.b);
  const scopes = [['all', 'Cả phim']];
  if (ms && ms.length) scopes.push(['msel', `Frame đã chọn (${ms[0] + 1}–${ms[ms.length - 1] + 1})`]);
  if (sc && sceneList().length > 1) scopes.push(['scene', `Cảnh này: ${sc.name}`]);
  const ck = (k, lbl, dis) => `<label class="chip" style="min-height:44px"><input type="checkbox" data-alk="${k}"${a0[k] && !dis ? ' checked' : ''}${dis ? ' disabled' : ''}> ${lbl}</label>`;
  let out = null;
  await modal({ title: `😌 Tự sống động: ${lyrName(r)}`,
    html: `<p class="lbl" style="margin-top:0">Nhân vật đứng yên vẫn chớp mắt, thở, đung đưa nhẹ, dồn trọng lượng qua lại 2 chân khi phát và khi xuất video. Không thêm keyframe nào, tắt là hết.</p>
<div class="mrow" style="gap:6px;flex-wrap:wrap">${ck('b', '😉 Chớp mắt', !eyes)}${ck('br', '🫁 Thở')}${ck('sw', '🍃 Đung đưa nhẹ')}${ck('ws', '⚖ Dồn trọng lượng', !legs)}</div>
${eyes ? '' : '<p class="lbl">Chớp mắt cần mảnh Mắt riêng (vd. từ 🎨 Kho hình → Mắt).</p>'}
<div class="mrow" style="gap:6px">Mức: ${AL_LV.map(([v, l]) => `<button class="chip small${(a0.lv || 2) === v ? ' on' : ''}" data-allv="${v}">${l}</button>`).join('')}</div>
<div class="mrow" style="gap:6px">Áp cho: <select id="alScope" style="min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px;padding:6px">${scopes.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>`,
    onOpen: ov => ov.querySelectorAll('[data-allv]').forEach(b => b.addEventListener('click', () => { ov.querySelectorAll('[data-allv]').forEach(x => x.classList.toggle('on', x === b)); })),
    buttons: [{ label: 'Huỷ', value: null }, { label: '🚫 Tắt', value: null, action: () => { out = { off: 1 }; } }, { label: '✓ Áp + xem thử', primary: true, action: () => {
      const ov = [...document.querySelectorAll('.ov')].pop(), v = k => (ov.querySelector(`[data-alk="${k}"]`).checked ? 1 : 0);
      const lv = +((ov.querySelector('[data-allv].on') || {}).dataset || {}).allv || 2;
      out = { b: v('b'), br: v('br'), sw: v('sw'), ws: v('ws'), lv, scope: ov.querySelector('#alScope').value };
    } }] });
  if (!out) return;
  if (out.off) { alSet(r, null); toast('😌 Đã tắt tự sống động'); return; }
  const a = { b: out.b, br: out.br, sw: out.sw, ws: out.ws, lv: out.lv, seed: (r.alive && r.alive.seed) || 1 + Math.floor(Math.random() * 997), a: null, b2: null };
  if (out.scope === 'msel' && ms && ms.length) { a.a = S.frames[ms[0]].id; a.b2 = S.frames[ms[ms.length - 1]].id; }
  if (out.scope === 'scene' && sc) { a.a = S.frames[sc.a].id; a.b2 = S.frames[sc.b].id; }
  alSet(r, a);
  if (!alOn(a)) { toast('😌 Chưa bật mục nào'); return; }
  toast(`😌 Sống động: ${alRangeName(a)}`); alPreview(r);
}
// Thuộc tính: 1 hàng cho layer đang chọn
function alRows(s) {
  const r = s.p; if (!r || r.parent) return [];
  return [{ k: 'al', label: '😌 Sống động', type: 'btn', get: () => JSON.stringify(r.alive || 0),
    text: () => (alOn(r.alive) ? [r.alive.b && '😉', r.alive.br && '🫁', r.alive.sw && '🍃', r.alive.ws && '⚖'].filter(Boolean).join('') + ' ' + alRangeName(r.alive) + ' (sửa…)' : 'Tắt (bật…)'), run: () => alDialog() }];
}
function alSync() { const b = $('#alBtn'), r = alRoot(); if (b) b.classList.toggle('on', !!(r && alOn(r.alive))); }
{ const b = $('#alBtn'); if (b) b.addEventListener('click', () => alDialog()); }
// film time (s) where frame i starts
function alStartT(i) { let t = 0; for (let k = 0; k < i && k < S.frames.length; k++) t += S.frames[k].dur / 1000; return t; }
