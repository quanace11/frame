/* ===== 🍃 Lá, bụi và ánh sáng 2.5D (Frame VL B5, docs/2.5d-chia-viec.md) =====
   Hạt tự sinh từ sự kiện của sân khấu, KHÔNG lưu hạt nào: `sxEvents()` (nhớ theo `zcSig`) =
   - 🦶 land: người trên 🏟 sân khấu đang ở trên không (`gh` > 0) ở frame trước, chạm sàn ở frame này → bụi ở bàn chân;
   - 🎋 break: thân trúc gãy (`p.brk`, B3/B4) → lá bung ra ở vết cắt, rơi xuống sàn của cây rồi mờ dần;
   - 🔮 hit/block (`zcEvents`, B4) → ánh viền quanh người bị trúng / đỡ, mạnh theo `strength`.
   Mỗi hạt = công thức đóng theo (seed, giây kể từ sự kiện) (`sxRnd`), nên tua tới đâu cũng đúng chỗ đó, phát / xuất giống nhau.
   Vẽ trong `drawPuppet` (theo thời gian phim `bkTime`): lớp SAU trước mọi nhân vật, lớp TRƯỚC + ánh viền sau cùng; chỉ trong khung
   W×H, chừa dải phụ đề đang hiện (`sxSubBand`), và chỉ cho sự kiện cùng cảnh (`sceneList`) nên không tràn sang cảnh khác.
   Tuỳ chọn THEO MÁY `SX` (localStorage `fs-sx`): bật/tắt, 🪶 nhẹ (nửa số hạt), 🚫 tắt chớp (không ánh viền, chỗ lóe của
   chưởng không loá; đòn, sóng, tia lửa và tiếng vẫn giữ). `sxCost()` đo thời gian vẽ khi bật / tắt; Menu → Xem → `sxDialog`. */
const SX = (() => { try { return { on: 1, lite: 0, nf: 0, ...JSON.parse(localStorage.getItem('fs-sx') || '{}') }; } catch (e) { softFail('stage-fx:13', e); return { on: 1, lite: 0, nf: 0 }; } })();
const sxSave = () => { try { localStorage.setItem('fs-sx', JSON.stringify(SX)); } catch (e) { softFail('stage-fx:14', e); } };
const SX_LIFE = { land: 0.8, break: 2.6, hit: 0.35, block: 0.35 };
// số ngẫu nhiên cố định theo (seed, k)
function sxRnd(seed, k) { let t = (seed * 2654435761 + k * 40503 + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const sxHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const sxSceneOf = i => { const s = sceneList().find(x => x.a <= i && i <= x.b); return s ? s.a : 0; };
// mọi sự kiện sinh hạt / ánh sáng: {k, t, x, y, s, seed, scene, ...}
let SX_MEMO = null;
// độ cao trên sàn: gh của nhân vật 2D, hoặc h của keyframe 3D có khoá chân (🕊 Không chiến)
const sxKey = (f, p) => { const k = p.vw && r3KeyOf(f, p.vw.g); return k && k.g ? k : null; };
function sxUp(f, p) { const q = f.pp && f.pp[p.id], k = q && q.gh ? null : sxKey(f, p); return k ? k.h * k.s : (q && q.gh) || 0; }
// nhân vật 3D: đỉnh của cú bay vừa xong, theo chiều cao người; bước lướt sát đất thì không tung bụi
function sxHop(i, p) { let top = 0; for (let j = i - 1; j >= 0; j--) { const k = sxKey(S.frames[j], p); if (!k || k.h <= 0) break; top = Math.max(top, k.h); } return top; }
function sxEvents() {
  if (!S.pp || !S.pp.parts.length) return [];
  const sg = zcSig() + '|' + S.frames.map(f => f.scene || '').join(',') + '|' + S.pp.parts.map(p => (p.brk ? p.id + ':' + JSON.stringify(p.brk) : '') + (p.zc ? JSON.stringify(p.zc) : '')).join('');
  if (SX_MEMO && SX_MEMO.sg === sg) return SX_MEMO.ev;
  const T = frameStartTimes(), out = [];
  // 🦶 chạm sàn
  for (let i = 1; i < S.frames.length; i++) {
    const a = S.frames[i - 1], b = S.frames[i], st = stgOf(b); if (!st || !st.on) continue;
    for (const rid in st.on) {
      const p = ppPart(rid); if (!p || p.ob || p.parent || p.lh) continue;
      const h0 = sxUp(a, p), h1 = sxUp(b, p); if (!(h0 > 2 && h1 <= 0.5)) continue;
      const k3 = sxKey(b, p), hop = k3 ? sxHop(i, p) : 0; if (k3 && hop < 0.15) continue;
      const P = zcPose(T[i]), g = STG_ON.get(P.M), ft = g && g.get(rid); if (!ft) continue;
      out.push({ k: 'land', t: T[i], x: ft.x, y: ft.y, s: k3 ? ft.s * k3.s / (W * 0.75) : ft.s, seed: sxHash(rid + b.id), scene: sxSceneOf(i), id: rid, v: k3 ? clamp(hop * 1.6, 0.4, 1) : clamp(h0 / Math.max(1, st.ry - st.hy) * 3, 0.4, 1) });
    }
  }
  // 🎋 gãy trúc
  for (const p of S.pp.parts) {
    if (!p.brk || !p.ob || p.lh) continue; const t0 = bkStart(p); if (t0 == null) continue;
    const P = zcPose(t0), M = P.M[p.id], st = stgOf(P.f), g = STG_ON.get(P.M), ft = g && g.get(p.id); if (!M || !st || !ft) continue;
    const G = bkGeo(p), c = mApply(M, p.ox + G.cu, p.oy + p.brk.y);
    out.push({ k: 'break', t: t0, x: c.x, y: c.y, floor: ft.y, s: ft.s, dir: p.brk.dir || 1, seed: sxHash(p.id + (p.brk.ev || '')), scene: sxSceneOf(P.i), id: p.id, v: p.brk.v == null ? 0.7 : p.brk.v });
  }
  // 🔮 trúng / đỡ
  for (const e of zcEvents()) if (e.kind === 'hit' || e.kind === 'block') { const z = zcAll().find(o => o.z.id === e.blast), t0 = z && zcT0(z.z); if (t0 == null) continue; const t = t0 + e.tau;
    out.push({ k: e.kind, t, x: e.point.x, y: e.point.y, s: 1, seed: sxHash(e.id), scene: sxSceneOf(zcIdx(t).i), id: e.targetId, v: e.strength }); }
  SX_MEMO = { sg, ev: out }; return out;
}
// dải phụ đề đang hiện ở giây t: 4 góc trong toạ độ khung (đã trừ camera, vì phụ đề vẽ ngoài camera), null = không có
const SX_CC = makeCanvas(1, 1).getContext('2d');
function sxSubBand(t) {
  if (!S.audio || !S.audio.subs || !subAt(t)) return null;
  const r = safeRect(), size = Math.min(W, H) * (S.audio.subs.st === 'word' ? 0.1 : 0.062), yMid = r.y + r.h * (r.tall ? 0.8 : 0.86), hh = size * 1.18 * 2.2;
  const { i, tIn } = zcIdx(t), cam = camAt(i, tIn); SX_CC.setTransform(1, 0, 0, 1, 0, 0); camApply(SX_CC, cam, 0, t, i);
  const C = SX_CC.getTransform().inverse(), P = (x, y) => { const q = C.transformPoint(new DOMPoint(x, y)); return { x: q.x, y: q.y }; };
  return { y0: yMid - hh, y1: yMid + hh, q: [P(0, yMid - hh), P(W, yMid - hh), P(W, yMid + hh), P(0, yMid + hh)] };
}
// các hạt của 1 sự kiện ở τ giây sau nó: [{x, y, r, a, c, f (lớp trước), rot, leaf}]
function sxParts(e, tau) {
  const n0 = e.k === 'land' ? 16 : 12, n = SX.lite ? Math.ceil(n0 / 2) : n0, out = [], R = W * 0.01 * e.s;
  for (let k = 0; k < n; k++) {
    const r1 = sxRnd(e.seed, k * 4), r2 = sxRnd(e.seed, k * 4 + 1), r3 = sxRnd(e.seed, k * 4 + 2), r4 = sxRnd(e.seed, k * 4 + 3);
    if (e.k === 'land') {
      const side = k % 2 ? 1 : -1, sp = W * (0.08 + 0.18 * r1) * e.s * e.v, dr = 3.2, u = (1 - Math.exp(-dr * tau)) / dr, life = SX_LIFE.land * (0.7 + 0.3 * r2);
      if (tau > life) continue;
      out.push({ x: e.x + side * sp * u * (0.5 + r3), y: e.y - W * 0.05 * e.s * u * (0.3 + r4), r: R * (0.8 + 1.6 * r2) * (1 + 2.5 * tau / life), a: 0.55 * (1 - tau / life), c: '#c9ab7c', f: k % 4 < 2 });
    } else {
      const ang = -Math.PI / 2 + (r1 - 0.5) * 2.6 + e.dir * 0.35, sp = W * (0.12 + 0.22 * r2) * e.s * (0.6 + 0.6 * e.v), dr = 2.4, u = (1 - Math.exp(-dr * tau)) / dr;
      const fall = (e.floor - e.y + W * 0.06 * e.s) * Math.max(0, tau - 0.15) / (0.9 + 0.7 * r3), sway = Math.sin(tau * (4 + 3 * r4) + r1 * 6) * W * 0.012 * e.s;
      const y = e.y + Math.sin(ang) * sp * u + fall, fade = clamp((SX_LIFE.break - tau) / 0.8, 0, 1); if (fade <= 0) continue;
      const r = R * (1.1 + 0.8 * r3), down = y >= e.floor, rot = down ? 0 : tau * (2 + 4 * r2) + r1 * 6;   // nằm trên sàn: lá nằm ngang
      const ext = r * Math.hypot(1.6 * Math.sin(rot), 0.55 * Math.cos(rot));   // nửa chiều cao của lá đang xoay: mép dưới chạm sàn là dừng, không lún qua sàn
      out.push({ x: e.x + Math.cos(ang) * sp * u + (down ? 0 : sway), y: Math.min(y, e.floor - ext), r, a: fade, c: r4 < 0.5 ? '#5f9a3c' : '#86b84f', f: k % 2 === 0, rot, leaf: 1 });
    }
  }
  return out;
}
// vẽ 1 lớp ('back' / 'front') ở thời gian phim t; trả số hạt đã vẽ
function sxDraw(ctx, layer, t) {
  if (!SX.on || t == null) return 0;
  const evs = sxEvents(); if (!evs.length) return 0;
  const sc = sxSceneOf(zcIdx(t).i), band = sxSubBand(t); let n = 0;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); if (band) { ctx.moveTo(band.q[0].x, band.q[0].y); for (const v of band.q.slice(1)) ctx.lineTo(v.x, v.y); ctx.closePath(); } ctx.clip('evenodd');
  for (const e of evs) {
    if (e.k !== 'land' && e.k !== 'break') continue;
    const tau = t - e.t; if (tau < 0 || tau > SX_LIFE[e.k] || e.scene !== sc) continue;
    for (const q of sxParts(e, tau)) {
      if (q.f !== (layer === 'front')) continue; n++;
      ctx.globalAlpha = q.a; ctx.fillStyle = q.c; ctx.beginPath();
      if (q.leaf) { ctx.ellipse(q.x, q.y, q.r * 1.6, q.r * 0.55, q.rot, 0, Math.PI * 2); } else ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore(); return n;
}
// ánh viền quanh người bị trúng / đỡ (sau khi đã vẽ hết nhân vật); drawRid(cx, rid) vẽ người đó vào canvas tạm
function sxRim(ctx, t, drawRid) {
  if (!SX.on || SX.nf || t == null) return 0;
  const evs = sxEvents().filter(e => (e.k === 'hit' || e.k === 'block') && t >= e.t && t - e.t <= SX_LIFE[e.k] && e.scene === sxSceneOf(zcIdx(t).i)); if (!evs.length) return 0;
  const cw = ctx.canvas.width, ch = ctx.canvas.height, M = ctx.getTransform(); let n = 0;
  for (const e of evs) {
    const u = (t - e.t) / SX_LIFE[e.k], a = clamp(e.v, 0, 1) * (1 - u), w = Math.max(1, W * 0.004 * (0.6 + e.v)) * Math.hypot(M.a, M.b);
    const sil = makeCanvas(cw, ch), sx = sil.getContext('2d'); sx.setTransform(M); drawRid(sx, e.id); sx.setTransform(1, 0, 0, 1, 0, 0);
    sx.globalCompositeOperation = 'source-in'; sx.fillStyle = e.k === 'block' ? '#ffe08a' : '#9be4ff'; sx.fillRect(0, 0, cw, ch);
    const rim = makeCanvas(cw, ch), rx = rim.getContext('2d');
    for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4; rx.drawImage(sil, Math.cos(an) * w, Math.sin(an) * w); }
    rx.globalCompositeOperation = 'destination-out'; rx.drawImage(sil, 0, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(rim, 0, 0); ctx.restore(); n++;
  }
  return n;
}
// thời gian vẽ cả phim (ms) khi bật / tắt hạt
function sxCost(rounds = 2) {
  const c = makeCanvas(W, H), x = c.getContext('2d'), T = frameStartTimes(), keep = SX.on, run = on => { SX.on = on; const t0 = performance.now();
    for (let r = 0; r < rounds; r++) for (let i = 0; i < S.frames.length; i++) for (const d of [0, 0.5]) { const t = T[i] + S.frames[i].dur / 1000 * d; alClock = { i, t }; try { x.clearRect(0, 0, W, H); drawPuppet(x, zcPose(t).pose, ppLipAt(i, t - T[i])); } finally { alClock = null; } }
    return performance.now() - t0; };
  try { run(1); const on = run(1), off = run(0); return { on: Math.round(on), off: Math.round(off), frames: S.frames.length * 2 * rounds }; } finally { SX.on = keep; }
}
async function sxDialog() {
  const chk = (id, label, on) => `<label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="${id}" style="width:22px;height:22px" aria-label="${label}"${on ? ' checked' : ''}> ${label}</label>`;
  const evs = sxEvents(), cnt = k => evs.filter(e => e.k === k).length;
  await modal({ title: '🍃 Lá, bụi và ánh sáng 2.5D', html: `<div class="lbl" style="margin-bottom:6px">Tự sinh từ sân khấu: 🦶 bụi khi chạm sàn (${cnt('land')}), 🎋 lá khi trúc gãy (${cnt('break')}), ✨ ánh viền khi trúng / đỡ chưởng (${cnt('hit') + cnt('block')}). Không che phụ đề, không tràn sang cảnh khác.</div>
${chk('sxOn', 'Bật lá, bụi, ánh sáng', SX.on)}${chk('sxLite', '🪶 Chế độ nhẹ (ít hạt, máy yếu)', SX.lite)}${chk('sxNf', '🚫 Tắt chớp (không loá; đòn và tiếng vẫn giữ)', SX.nf)}
<button class="chip" id="sxCostBtn" aria-label="Đo thời gian vẽ khi bật và tắt" style="margin-top:6px">⏱ Đo thời gian vẽ</button><div class="lbl" id="sxCostOut" style="margin-top:4px"></div>`,
    onOpen: ov => {
      const wire = (id, k) => ov.querySelector('#' + id).addEventListener('change', e => { SX[k] = e.target.checked ? 1 : 0; sxSave(); S.frames.forEach(f => { f.ver++; f.playKey = ''; }); requestRender(); });
      wire('sxOn', 'on'); wire('sxLite', 'lite'); wire('sxNf', 'nf');
      ov.querySelector('#sxCostBtn').addEventListener('click', () => { const r = sxCost(); ov.querySelector('#sxCostOut').textContent = `${r.frames} lần vẽ: bật ${r.on} ms · tắt ${r.off} ms (thêm ${Math.max(0, r.on - r.off)} ms)`; });
    },
    buttons: [{ label: 'Xong', value: 'ok', primary: true }] });
}


// ===== API cho AI / công cụ dựng: cấu hình FX cục bộ, không phát sinh dịch vụ ngoài =====
window.FrameStudioStageFX = Object.freeze({
  version: 1,
  getSchema() {
    return { version: 1, options: {
      enabled: 'boolean — bật/tắt hiệu ứng sân khấu',
      lite: 'boolean — giảm mật độ hạt',
      noFlash: 'boolean — tắt ánh viền/chớp sáng'
    }, events: ['land', 'break', 'hit', 'block'], methods: ['getOptions', 'setOptions', 'getEvents', 'measure'] };
  },
  getOptions() { return { enabled: !!SX.on, lite: !!SX.lite, noFlash: !!SX.nf }; },
  setOptions(options) {
    if (!options || typeof options !== 'object' || Array.isArray(options)) return { ok: false, error: 'options phải là object.' };
    const keys = { enabled: 'on', lite: 'lite', noFlash: 'nf' };
    for (const k of Object.keys(options)) if (!(k in keys) || typeof options[k] !== 'boolean') return { ok: false, error: 'Chỉ nhận enabled, lite, noFlash dạng boolean.' };
    for (const [k, v] of Object.entries(options)) SX[keys[k]] = v ? 1 : 0;
    sxSave(); S.frames.forEach(f => { f.ver++; f.playKey = ''; }); requestRender();
    return { ok: true, options: this.getOptions() };
  },
  getEvents() { return sxEvents().map(e => ({ kind: e.k, time: e.t, x: e.x, y: e.y, scene: e.scene, sourceId: e.id, strength: e.v })); },
  measure(rounds = 2) {
    if (!Number.isInteger(rounds) || rounds < 1 || rounds > 5) return { ok: false, error: 'rounds phải từ 1 đến 5.' };
    return { ok: true, ...sxCost(rounds) };
  }
});
