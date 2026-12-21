/* ===== ⚖ Trọng tâm và cân bằng (Frame VL F5) =====
   One pass over a layer's frames (☑ or the whole film), Menu → Nhân vật → ⚖ Cân bằng, the ⚖ button in Tạo frame, 🔎:
   - trọng tâm (bnCom) = the centre of every visible piece's pixels (rkPts, weighted by how much picture each piece has);
   - 🦵 đứng 1 chân (đá, co chân): the hips move (root dx) so the centre of mass comes over the standing foot, that foot stays
     where it was (2-bone IK ppIKDrag of the shin back to its own spot) → the kick has weight on the other leg;
   - 🛬 tiếp đất: the first frame on the ground after being in the air + the 2 next sink the hips (root dy) with both feet
     held → the knees bend instead of landing stiff;
   - 🏃 dừng lại: the frame where a moving body stops (+ the next) leans the body forward (root r), feet held → momentum;
   - 🦶 mất cân bằng: standing on one foot with the centre still far outside it after the shift → the next frame puts the
     lifted foot down under the centre of mass (a recovery step).
   Mức cường điệu BN_LV (Tắt / Nhẹ / Vừa / Mạnh) scales every amount; Tắt = back to the poses as they were.
   Each changed frame keeps what it changed on the root's pose `f.pp[rid].bn = {o: {partId: {r, dx, dy}}, e: [...]}`
   (pose data: undo, save, ZIP come for free; ppLerpPose drops unknown fields so tweens never copy it): a new run first
   puts those exact values back, so running again never adds up. One undo step (ppSnapStep); changed frames become keyframes
   of the layer. Tolerances are measured from the character's own height. ===== */
const BN_LV = [{ n: 'Tắt', k: 0 }, { n: 'Nhẹ', k: 0.5 }, { n: 'Vừa', k: 0.8 }, { n: 'Mạnh', k: 1.15 }];
const BN_KINDS = [['kick', '🦵 Đứng 1 chân: dồn trọng lượng sang chân trụ'], ['land', '🛬 Tiếp đất: gập gối giảm lực'], ['stop', '🏃 Dừng lại: người còn đà nghiêng tới'], ['step', '🦶 Mất cân bằng: bước chân đỡ']];
const BN = (() => { const d = { lv: 2, kick: 1, land: 1, stop: 1, step: 1 }; try { return { ...d, ...JSON.parse(localStorage.getItem('fs-bal') || '{}') }; } catch (e) { softFail('balance.js:20', e); return d; } })();
const bnSave = () => { try { localStorage.setItem('fs-bal', JSON.stringify(BN)); } catch (e) { softFail('balance.js:21', e); } };
function bnLegs(rid) {
  const by = {}; lyrParts(rid).forEach(p => { if (p.role && !by[p.role]) by[p.role] = p; });
  return ['L', 'R'].map(s => ({ s, up: by['leg' + s], lo: by['shin' + s] })).filter(l => l.up && l.lo && l.lo.parent === l.up.id);
}
function bnMass(rid) {
  return lyrParts(rid).map(p => { const pts = rkPts(p); if (!pts.length) return null; let x = 0, y = 0; for (const q of pts) { x += q.x; y += q.y; } return { p, m: pts.length, x: x / pts.length, y: y / pts.length }; }).filter(Boolean);
}
function bnCom(M, mass, P) {
  let x = 0, y = 0, m = 0;
  for (const e of mass) { const q = P && P[e.p.id]; if ((q && q.h) || !M[e.p.id]) continue; const w = mApply(M[e.p.id], e.x, e.y); x += w.x * e.m; y += w.y * e.m; m += e.m; }
  return m ? { x: x / m, y: y / m } : null;
}
const bnFootOf = (M, lo) => { const t = ppTipOf(lo); return mApply(M[lo.id], t.x, t.y); };
function bnShown(f, rid) { const q = f.pp && f.pp[rid]; return !(q && q.h) && !(f.lip && f.lip.off && f.lip.off[rid]); }
// the frame as it was before any ⚖ pass (exact stored values)
function bnRestore(f, rid) {
  const q = f.pp && f.pp[rid], b = q && q.bn; if (!b) return false;
  if (ppLayerKey(f, rid)) for (const id in b.o || {}) { const v = b.o[id]; if (!v) { if (id !== rid) delete f.pp[id]; else { const t = f.pp[id]; ['r', 'dx', 'dy'].forEach(k => delete t[k]); } continue; } const t = ppQ(f, id); for (const k of ['r', 'dx', 'dy']) { if (v[k] == null) delete t[k]; else t[k] = v[k]; } }
  delete f.pp[rid].bn; if (b.o && b.o[rid] === null && !Object.keys(f.pp[rid]).length) delete f.pp[rid];
  f.ver++; return true;
}
function bnState(f, rid, legs, mass) {
  const P = ppPoseFor0(f), M = ppMats(P), feet = legs.map(l => bnFootOf(M, l.lo)), com = bnCom(M, mass, P), rp = ppPart(rid);
  return { f, P, M, feet, com, hip: rp && M[rid] ? mApply(M[rid], rp.px, rp.py) : null, low: feet.length ? Math.max(...feet.map(p => p.y)) : null };
}
const bnIdx = () => (msel.size ? S.frames.map((f, i) => (msel.has(f.id) ? i : -1)).filter(i => i >= 0) : S.frames.map((f, i) => i));
// → { n: frames changed, ev: [{i, k}] } ; o = {lv, kick, land, stop, step}
function bnPlan(rid, o = BN) {
  const legs = bnLegs(rid), mass = bnMass(rid), box = cgBox(rid), idx = bnIdx().filter(i => bnShown(S.frames[i], rid)), ev = [];
  idx.forEach(i => bnRestore(S.frames[i], rid));
  const k = (BN_LV[o.lv] || BN_LV[0]).k; if (!k || !legs.length || !box || idx.length === 0) return { n: 0, ev, legs: legs.length };
  const rs = ppPart(rid), h = box.h * Math.abs(((S.frames[idx[0]].pp || {})[rid] || {}).sy || 1);
  const st = idx.map(i => bnState(S.frames[i], rid, legs, mass));
  const lows = st.map(s => s.low).sort((a, b) => a - b), G = lows[Math.floor(lows.length * 0.75)] || lows[lows.length - 1];
  const air = s => s.low < G - 0.08 * h, down = (s, j) => s.feet[j].y >= s.low - 0.05 * h;
  const adj = st.map(() => ({ dx: 0, dy: 0, r: 0, put: null }));
  const FT = frameStartTimes(), T = idx.map(i => FT[i] / 1000);
  for (let n = 0; n < st.length; n++) {
    const s = st[n]; if (!s.com) continue;
    const dn = s.feet.map((p, j) => down(s, j)), nd = dn.filter(Boolean).length;
    if (o.kick && legs.length === 2 && nd === 1 && !air(s) && !adj[n].put) {   // 🦵 one foot on the ground
      const sup = s.feet[dn.indexOf(true)], want = (sup.x - s.com.x) * k, dx = clamp(want, -0.15 * h, 0.15 * h);
      if (Math.abs(dx) > 0.5) { adj[n].dx += dx; ev.push({ i: idx[n], k: 'kick' }); }
      if (o.step && Math.abs(sup.x - s.com.x) > 0.22 * h && n + 1 < st.length && idx[n + 1] === idx[n] + 1) {   // 🦶 too far over to hold: the next frame steps under it
        const nx = st[n + 1], j = dn.indexOf(false);
        if (!air(nx) && !adj[n + 1].put) { adj[n + 1].put = { j, x: s.com.x + dx + 0.35 * (s.com.x + dx - sup.x), y: G }; ev.push({ i: idx[n + 1], k: 'step' }); }
      }
    }
    if (o.land && n > 0 && idx[n - 1] === idx[n] - 1 && air(st[n - 1]) && !air(s)) {   // 🛬 first frame on the ground
      [1, 0.55, 0.2].forEach((w, m) => { const z = n + m; if (z < st.length && !air(st[z]) && idx[z] === idx[n] + m) adj[z].dy += 0.06 * h * k * w; });
      ev.push({ i: idx[n], k: 'land' });
    }
    if (o.stop && n > 1 && idx[n - 2] === idx[n] - 2 && s.hip && st[n - 1].hip && st[n - 2].hip && !air(s)) {   // 🏃 the body moving, then still
      const v0 = (st[n - 1].hip.x - st[n - 2].hip.x) / Math.max(0.02, T[n - 1] - T[n - 2]), v1 = (s.hip.x - st[n - 1].hip.x) / Math.max(0.02, T[n] - T[n - 1]);
      if (Math.abs(v0) > 0.6 * h && Math.abs(v1) < 0.2 * Math.abs(v0)) {
        const dir = Math.sign(v0) * (rs && ((S.frames[idx[n]].pp || {})[rid] || {}).fl ? -1 : 1);
        [8, 3].forEach((a, m) => { const z = n + m; if (z < st.length && !air(st[z])) adj[z].r += dir * a * k; });
        ev.push({ i: idx[n], k: 'stop' });
      }
    }
  }
  let changed = 0;
  st.forEach((s, n) => {
    const a = adj[n]; if (!a.dx && !a.dy && !a.r && !a.put) return;
    const f = s.f, dn = s.feet.map((p, j) => down(s, j)), touch = new Set([rid]);
    legs.forEach((l, j) => { if (dn[j] || (a.put && a.put.j === j)) { touch.add(l.up.id); touch.add(l.lo.id); } });
    const o0 = {}; for (const id of touch) { const q = f.pp && f.pp[id]; o0[id] = q ? { r: q.r, dx: q.dx, dy: q.dy } : null; }
    const q = ppQ(f, rid); q.dx = (q.dx || 0) + a.dx; q.dy = (q.dy || 0) + a.dy; q.r = (q.r || 0) + a.r;
    for (let it = 0; it < 3; it++) {   // a straight standing leg cannot get longer: sink the hips until every held foot is reachable
      const M2 = ppMats(ppPoseFor0(f)); let need = 0;
      legs.forEach((l, j) => {
        const T0 = a.put && a.put.j === j ? a.put : dn[j] ? s.feet[j] : null; if (!T0) return;
        const S0 = mApply(M2[l.up.id], l.up.px, l.up.py), E0 = mApply(M2[l.lo.id], l.lo.px, l.lo.py), H0 = bnFootOf(M2, l.lo);
        const L = (Math.hypot(E0.x - S0.x, E0.y - S0.y) + Math.hypot(H0.x - E0.x, H0.y - E0.y)) * 0.995, ex = T0.x - S0.x;
        if (Math.hypot(ex, T0.y - S0.y) <= L || Math.abs(ex) >= L) return;
        need = Math.max(need, (T0.y - S0.y) - Math.sqrt(L * L - ex * ex));
      });
      if (need <= 0.01) break; q.dy += need + 0.2;
    }
    legs.forEach((l, j) => { if (a.put && a.put.j === j) ppIKDrag(l.lo, { x: a.put.x, y: a.put.y }, f); else if (dn[j]) ppIKDrag(l.lo, s.feet[j], f); });
    ppQ(f, rid).bn = { o: o0 }; ppMarkKey(f, rid); f.ver++; queueThumbFor(f); changed++;
  });
  return { n: changed, ev, legs: legs.length };
}
async function bnApply(rid, o = BN) {
  if (!rid || !ppPart(rid)) { toast('Chọn nhân vật trước'); return null; }
  if (!bnLegs(rid).length) { toast('Nhân vật chưa có đùi + ống chân: không tính được chân trụ'); return null; }
  const out = await ppSnapStep(() => bnPlan(rid, o));
  return out;
}
const bnSum = r => {
  if (!r) return '';
  const c = {}; r.ev.forEach(e => { c[e.k] = (c[e.k] || 0) + 1; });
  const t = { kick: '🦵 dồn chân trụ', land: '🛬 gập gối', stop: '🏃 còn đà', step: '🦶 bước đỡ' };
  return r.n ? `⚖ Đã sửa ${r.n} frame: ` + Object.keys(c).map(k => `${t[k]} ×${c[k]}`).join(', ') : '⚖ Không có chỗ cần cân bằng';
};
async function bnDialog() {
  const rid = ppSelChar(); if (!rid || lyrParts(rid).length < 2) { toast('Chọn nhân vật nhiều mảnh (có đùi + ống chân) trước'); return; }
  const html = `<p class="hint">Cho ${escHtml(lyrName(ppPart(rid)))} ${msel.size ? `ở ${msel.size} frame ☑` : 'ở cả phim'}. Bàn chân đang chạm đất giữ nguyên chỗ.</p>
    <div class="mrow"><span class="lbl">Mức</span>${BN_LV.map((l, i) => `<button class="chip small${BN.lv === i ? ' on' : ''}" data-bnl="${i}">${l.n}</button>`).join('')}</div>
    ${BN_KINDS.map(([k, n]) => `<label class="mrow"><input type="checkbox" data-bnk="${k}"${BN[k] ? ' checked' : ''}> ${n}</label>`).join('')}
    <p class="hint">Chạy lại không cộng dồn. Tắt = trả về dáng cũ. Hoàn tác được (↶).</p>`;
  const ok = await modal({ title: '⚖ Trọng tâm và cân bằng', html, buttons: [{ label: 'Huỷ', value: false }, { label: '✓ Áp dụng', value: true, primary: true }], onOpen: ov => {
    ov.querySelectorAll('[data-bnl]').forEach(b => b.onclick = () => { BN.lv = +b.dataset.bnl; ov.querySelectorAll('[data-bnl]').forEach(x => x.classList.toggle('on', x === b)); });
    ov.querySelectorAll('[data-bnk]').forEach(c => c.onchange = () => { BN[c.dataset.bnk] = c.checked ? 1 : 0; });
  } });
  bnSave(); if (!ok) return;
  const r = await bnApply(rid); if (r) toast(bnSum(r), 3500);
}
$('#bnBtn').addEventListener('click', bnDialog);
