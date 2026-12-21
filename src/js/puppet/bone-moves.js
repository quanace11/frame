/* ===== 🎬 Chuyển động mẫu cho xương (one tap: breathe, talk, wave, cheer, sway, dance) =====
   For a layer with bones (🦴 Xương mềm on a picture, or a ✏️ Xưởng vẽ xương drawing) whose bones have the standard ids of
   skHumanBones (hip, spine, head, armL/R, foreL/R, legL/R, shinL/R — 🪄 Tự đặt xương gives them). The frame being viewed is
   split into N frames (frameCopyOf, so the background, texts and other characters stay) lasting `d` seconds at `fps`, and the
   character's bone angles on each = its own pose on that frame + the move at that moment (so a posed character keeps its pose
   and moves around it). The moves are periodic, so a long clip loops cleanly. One undo step (ppSnapStep).
   Angles in degrees on screen (+ = clockwise): an arm hanging down turns outward with + on the left (L) and − on the right. */
const BM_MOVES = {
  breathe: ['🫁 Thở, đứng tự nhiên', 0.35, t => { const s = Math.sin(2 * Math.PI * t); return { spine: 1.5 * s, head: -1.5 * Math.sin(2 * Math.PI * t - 0.8), armL: 3 * s, armR: -3 * s, foreL: -2 * s, foreR: 2 * s }; }],
  talk: ['🗣 Nói chuyện (tay khua)', 0.7, t => { const a = 2 * Math.PI * t, s = Math.sin(a), s2 = Math.sin(2 * a + 1); return { head: 4 * s2, spine: 2 * s, armL: 18 + 10 * s, foreL: -55 + 25 * Math.sin(a + 0.6), armR: -6 - 4 * s2, foreR: 6 }; }],
  wave: ['👋 Vẫy tay chào', 1.6, t => { const s = Math.sin(2 * Math.PI * t); return { armR: -150 + 6 * s, foreR: -10 + 28 * s, head: 6 + 2 * s, spine: -2, armL: 4 }; }],
  cheer: ['🙌 Cổ vũ, giơ 2 tay', 1.4, t => { const s = Math.sin(2 * Math.PI * t), c = Math.cos(2 * Math.PI * t); return { armL: 155 + 15 * s, armR: -155 + 15 * s, foreL: 15 * c, foreR: 15 * c, spine: 3 * s, head: -4 * s, legL: 3 * s, legR: 3 * s }; }],
  sway: ['😄 Cười lắc lư', 1, t => { const s = Math.sin(2 * Math.PI * t); return { spine: 5 * s, head: -7 * Math.sin(2 * Math.PI * t - 0.6), armL: 8 + 6 * s, armR: -8 + 6 * s, foreL: -10, foreR: 10 }; }],
  dance: ['💃 Nhảy lắc hông', 1, t => { const a = 2 * Math.PI * t, s = Math.sin(a); return { hip: 5 * s, spine: -11 * s, head: 6 * s, armL: 45 + 25 * Math.sin(a + 0.5), armR: -45 + 25 * Math.sin(a + 0.5), foreL: -40, foreR: 40, legL: -4 * s, legR: -4 * s, shinL: 6 + 6 * s, shinR: 6 - 6 * s }; }],
  nod: ['🙇 Cúi chào', 1.8, t => { const s = Math.sin(Math.PI * t); return { spine: 18 * s, head: -12 * s, armL: -8 * s, armR: 8 * s }; }],
  squat: ['🧎 Ngồi xổm', 1.2, t => { const s = Math.sin(Math.PI * t); return { hip: -8 * s, spine: 5 * s, legL: 48 * s, legR: -48 * s, shinL: -82 * s, shinR: 82 * s, armL: 12 * s, armR: -12 * s }; }],
  jump: ['🦘 Nhảy tại chỗ', 1.1, t => { const s = Math.sin(2 * Math.PI * t); const lift = Math.max(0, Math.sin(Math.PI * t)); return { spine: -5 * s, armL: 35 + 25 * lift, armR: -35 - 25 * lift, legL: -24 * lift, legR: 24 * lift, shinL: 32 * lift, shinR: -32 * lift }; }],
  run: ['🏃 Chạy tại chỗ', 0.8, t => { const a = 2 * Math.PI * t, s = Math.sin(a); return { spine: -5 + 3 * s, armL: 42 * s, armR: -42 * s, foreL: -25 - 18 * s, foreR: 25 + 18 * s, legL: -32 * s, legR: 32 * s, shinL: 38 * Math.max(0, s), shinR: -38 * Math.max(0, -s) }; }],
  guard: ['🥋 Thủ thế', 1.3, t => { const s = Math.sin(2 * Math.PI * t); return { spine: -3 + 1.5 * s, head: -3, armL: 58 + 3 * s, armR: -72 - 3 * s, foreL: -78, foreR: 88, legL: -18, legR: 18, shinL: 22, shinR: -22 }; }],
  punch: ['👊 Đấm thẳng', 0.65, t => { const a = Math.sin(Math.PI * t), hit = Math.max(0, Math.sin(Math.PI * t)); return { spine: -9 * a, armR: -18 - 72 * hit, foreR: 25 + 45 * hit, armL: 28, foreL: -48, hip: -4 * a }; }],
  kick: ['🦵 Đá trước', 0.9, t => { const lift = Math.max(0, Math.sin(Math.PI * t)); return { spine: -7 * lift, armL: 35, armR: -35, legR: -18 - 62 * lift, shinR: 35 + 45 * lift, legL: 8 * lift }; }],
  sidestep: ['↔️ Né sang bên', 0.75, t => { const s = Math.sin(2 * Math.PI * t); return { spine: 9 * s, head: -5 * s, armL: 25 + 12 * s, armR: -25 - 12 * s, legL: 20 * s, legR: -20 * s, shinL: -18 * s, shinR: 18 * s }; }],
  idle: ['🧍 Đứng chờ', 2.4, t => { const s = Math.sin(2 * Math.PI * t); return { spine: 1.2 * s, head: 1.8 * Math.sin(2 * Math.PI * t - 0.7), armL: 1.5 * s, armR: -1.5 * s, legL: 0.5 * s, legR: -0.5 * s }; }],
  laugh: ['😂 Cười vui', 1.1, t => { const s = Math.max(0, Math.sin(2 * Math.PI * t)); return { spine: -7 * s, head: 9 * s, armL: 22 + 12 * s, armR: -22 - 12 * s, foreL: -32 * s, foreR: 32 * s }; }],
  point: ['👉 Chỉ tay', 1.2, t => { const s = Math.sin(Math.PI * t); return { spine: -3 * s, head: -5 * s, armR: -105 * s - 20, foreR: 12 * s, armL: 8 * s }; }],
  shrug: ['🤷 Nhún vai', 1.3, t => { const s = Math.sin(Math.PI * t); return { spine: 3 * s, head: -4 * s, armL: 75 * s, armR: -75 * s, foreL: -45 * s, foreR: 45 * s }; }],
  clap: ['👏 Vỗ tay', 0.9, t => { const s = Math.abs(Math.sin(2 * Math.PI * t)); return { armL: 105 + 18 * s, armR: -105 - 18 * s, foreL: -65 - 12 * s, foreR: 65 + 12 * s, spine: 2 * s }; }],
  sneak: ['🤫 Đi rón rén', 1.4, t => { const a = 2 * Math.PI * t, s = Math.sin(a), lift = Math.max(0, Math.sin(a)); return { spine: 12 + 3 * s, head: -8, armL: 32 * s, armR: -32 * s, foreL: -45, foreR: 45, legL: -18 * s, legR: 18 * s, shinL: 25 * lift, shinR: -25 * Math.max(0, -s) }; }],
  stumble: ['😵 Loạng choạng', 1.05, t => { const s = Math.sin(2 * Math.PI * t), kick = Math.max(0, Math.sin(4 * Math.PI * t)); return { spine: 15 * s, head: -12 * s, armL: 85 * s, armR: -85 * s, foreL: -35 * s, foreR: 35 * s, legL: 18 * s, legR: -18 * s, shinL: 28 * kick, shinR: -28 * kick }; }],
  sit: ['🪑 Ngồi xuống', 1.5, t => { const s = Math.sin(Math.PI * t); return { hip: -5 * s, spine: -3 * s, legL: 55 * s, legR: -55 * s, shinL: -75 * s, shinR: 75 * s, armL: 12 * s, armR: -12 * s }; }],
  stretch: ['🙆 Vươn vai', 1.8, t => { const s = Math.sin(Math.PI * t); return { spine: -8 * s, head: 4 * s, armL: 155 * s, armR: -155 * s, foreL: 20 * s, foreR: -20 * s }; }],
  sneakpeek: ['👀 Ngó nghiêng', 1.3, t => { const s = Math.sin(2 * Math.PI * t); return { head: 18 * s, spine: -4 * s, armL: 8 * s, armR: -8 * s }; }],
  recoil: ['💫 Giật lùi', 0.8, t => { const s = Math.max(0, Math.sin(Math.PI * t)); return { spine: 20 * s, head: -15 * s, armL: 95 * s, armR: -95 * s, foreL: -55 * s, foreR: 55 * s, legL: -18 * s, legR: 18 * s }; }],
  salute: ['🫡 Chào kiểu nghiêm', 1.1, t => { const s = Math.sin(Math.PI * t); return { spine: -2 * s, head: -4 * s, armR: -125 * s, foreR: 35 * s, armL: 3 * s, legL: 1 * s, legR: -1 * s }; }],
  celebrate: ['🎉 Ăn mừng', 1.6, t => { const a = 2 * Math.PI * t, s = Math.sin(a), lift = Math.max(0, s); return { spine: -5 * s, head: 5 * s, armL: 145 + 12 * s, armR: -145 - 12 * s, foreL: 18 * s, foreR: -18 * s, legL: -10 * lift, legR: 10 * lift, shinL: 18 * lift, shinR: -18 * lift }; }],
  ready: ['🥋 Vào thế chuẩn bị', 1.4, t => { const s = Math.sin(Math.PI * t); return { spine: -4 * s, armL: 38 + 8 * s, armR: -48 - 8 * s, foreL: -58, foreR: 68, legL: -12, legR: 12 }; }],
  blockhigh: ['🛡️ Đỡ cao', 0.8, t => { const s = Math.sin(Math.PI * t); return { spine: -4 * s, armL: 125 * s, armR: -35, foreL: -35 * s, foreR: 35, head: -5 * s }; }],
  blocklow: ['🛡️ Đỡ thấp', 0.9, t => { const s = Math.sin(Math.PI * t); return { spine: 12 * s, armL: 25, armR: -95 * s, foreL: -35, foreR: 65 * s, legL: 18 * s, legR: -18 * s }; }],
  parry: ['🤚 Gạt đòn', 0.65, t => { const s = Math.sin(Math.PI * t); return { spine: -5 * s, armR: -65 * s, foreR: 75 * s, armL: 25 * s, foreL: -30 * s }; }],
  hook: ['🥊 Đấm móc', 0.7, t => { const s = Math.sin(Math.PI * t); return { hip: -18 * s, spine: -22 * s, armR: -105 * s, foreR: 78 * s, armL: 32, foreL: -42 }; }],
  uppercut: ['👊 Đấm móc lên', 0.75, t => { const s = Math.sin(Math.PI * t); return { hip: 12 * s, spine: 14 * s, armR: -72 * s, foreR: 105 * s, legL: -8 * s, legR: 8 * s }; }],
  backfist: ['💥 Đấm quét ngang', 0.6, t => { const s = Math.sin(Math.PI * t); return { hip: -12 * s, spine: -16 * s, armR: -145 * s, foreR: 18 * s, head: 4 * s }; }],
  palmstrike: ['🖐️ Chưởng thẳng', 0.7, t => { const s = Math.sin(Math.PI * t); return { hip: -8 * s, spine: -12 * s, armR: -95 * s, foreR: 12 * s, armL: 22, foreL: -35 }; }],
  roundkick: ['🦵 Đá vòng', 1.05, t => { const s = Math.sin(Math.PI * t); return { hip: -18 * s, spine: -10 * s, legR: -92 * s, shinR: 38 * s, legL: 14 * s, armL: 48, armR: -48 }; }],
  knee: ['🦿 Lên gối', 0.8, t => { const s = Math.sin(Math.PI * t); return { spine: -12 * s, legR: -78 * s, shinR: 92 * s, legL: 12 * s, armL: 42, armR: -42 }; }],
  sweep: ['🦶 Quét chân', 1.1, t => { const s = Math.sin(Math.PI * t); return { spine: 15 * s, hip: -8 * s, legR: -68 * s, shinR: -28 * s, legL: 22 * s, armL: 58, armR: -58 }; }],
  backstep: ['↩️ Lùi một bước', 0.9, t => { const s = Math.sin(Math.PI * t); return { spine: 8 * s, legL: -28 * s, legR: 28 * s, shinL: 22 * s, shinR: -22 * s, armL: 25, armR: -25 }; }],
  lunge: ['➡️ Tấn tới', 0.9, t => { const s = Math.sin(Math.PI * t); return { spine: -16 * s, legL: -35 * s, legR: 42 * s, shinL: 18 * s, shinR: -55 * s, armR: -65 * s, foreR: 35 * s }; }],
  spin: ['🌀 Xoay người', 1.2, t => { const s = Math.sin(2 * Math.PI * t); return { hip: 24 * s, spine: 32 * s, head: -12 * s, armL: 75 * s, armR: -75 * s, legL: -12 * s, legR: 12 * s }; }],
  fall: ['🫨 Ngã ra sau', 1.4, t => { const s = Math.sin(Math.PI * t); return { spine: 42 * s, head: -18 * s, armL: 115 * s, armR: -115 * s, foreL: -35 * s, foreR: 35 * s, legL: 24 * s, legR: -24 * s, shinL: 22 * s, shinR: -22 * s }; }]
};
let bmOpt = { k: 'talk', d: 2, fps: 12, a: 1, sp: 1 };
try { const o = JSON.parse(localStorage.getItem('fs-bonemoves') || 'null'); if (o && typeof o === 'object') bmOpt = { ...bmOpt, ...o }; } catch (e) { /* no storage */ }
// angles of the move at time t (seconds), only for the bones this layer has; null = none of the standard bones
function bmAngles(k, bones, t, a, sp) {
  const mv = BM_MOVES[k];
  if (!mv || !Array.isArray(bones) || !Number.isFinite(Number(t))) return null;
  const intensity = a == null ? 1 : Number(a), speed = sp == null ? 1 : Number(sp);
  if (!Number.isFinite(intensity) || !Number.isFinite(speed)) return null;
  const raw = mv[2](Number(t) * mv[1] * clamp(speed, 0.1, 4)), ids = new Set(bones.filter(b => b && typeof b.id === 'string').map(b => b.id)), out = {}; let n = 0;
  for (const id in raw) if (ids.has(id)) { if (Number.isFinite(raw[id])) { out[id] = raw[id] * clamp(intensity, 0, 3); n++; } }
  return n ? out : null;
}
// split the viewed frame into the clip and pose the character on every piece (one undo step)
async function bmApply(rid, o) {
  o = o && typeof o === 'object' ? o : {};
  const p = ppPart(rid), bones = skBones(p); if (!p || !bones.length) { toast('Layer này chưa có xương'); return false; }
  const k = BM_MOVES[o.k] ? o.k : 'talk';
  const d = Number(o.d), fps0 = Number(o.fps), a0 = Number(o.a), sp0 = Number(o.sp);
  o = { k, d: clamp(Number.isFinite(d) ? d : 2, 0.5, 30), fps: clamp(Number.isFinite(fps0) ? fps0 : 12, 4, 30), a: clamp(Number.isFinite(a0) ? a0 : 1, 0.3, 2), sp: clamp(Number.isFinite(sp0) ? sp0 : 1, 0.4, 2.5) };
  if (!bmAngles(o.k, bones, 0.1, 1, 1)) { toast('Mẫu cần xương đặt bằng 🪄 Tự đặt xương (hông, lưng, đầu, tay, chân)', 4500); return false; }
  const fps = clamp(o.fps || 12, 4, 30), step = Math.round(1000 / fps), n = clamp(Math.round((o.d || 2) * fps), 2, 600), at = S.cur, f0 = curFrame();
  await ensureLoaded(f0);
  const base = { ...((f0.pp && f0.pp[rid] && f0.pp[rid].b) || {}) };
  await ppSnapStep(async () => {
    f0.dur = step; const added = [];
    for (let k = 1; k < n; k++) { const f = frameCopyOf(f0); f.dur = step; added.push(f); }
    S.frames.splice(at + 1, 0, ...added); loaded.push(...added);
    for (let k = 0; k < n; k++) {
      const f = S.frames[at + k], P = { ...((f.pp) || {}) }, q = { ...(P[rid] || {}) }, mv = bmAngles(o.k, bones, k / fps, o.a, o.sp) || {}, b = { ...base };
      for (const id in mv) b[id] = (base[id] || 0) + mv[id];
      q.b = b; P[rid] = q; ppSetCharPose(f, rid, P, true);
    }
    return { addedFrames: added };
  });
  bmOpt = { ...bmOpt, ...o }; try { localStorage.setItem('fs-bonemoves', JSON.stringify(bmOpt)); } catch (e) { /* no storage */ }
  if (playing) stopPlay(); playRangeOnce = [at, at + n - 1]; startPlay();
  return true;
}
async function bmDialog() {
  const p = typeof skTarget === 'function' ? skTarget() : null; if (!p) return;
  if (!skBones(p).length) { toast('Layer này chưa có xương: bấm 🦴 Xương mềm → 🪄 Tự đặt xương trước', 4500); return; }
  const f0 = curFrame(), o = { ...bmOpt, d: f0.dur >= 1000 ? Math.round(f0.dur / 500) / 2 : bmOpt.d };
  const inp = 'style="width:72px;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--panel2);color:inherit"';
  let out = null;
  const v = await modal({ title: '🎬 Chuyển động mẫu cho xương',
    html: `<p>Frame ${S.cur + 1} được chia thành nhiều frame ngắn (giữ nền, chữ, nhân vật khác), nhân vật này chuyển động quanh dáng đang có. Lặp mượt nếu để dài.</p>
      <div class="mrow" style="gap:6px;flex-wrap:wrap">${Object.entries(BM_MOVES).map(([k, m]) => `<button class="chip small${k === o.k ? ' on' : ''}" data-bmk="${k}">${m[0]}</button>`).join('')}</div>
      <div class="mrow" style="gap:8px;align-items:center;margin-top:8px"><span class="lbl">Dài</span><input id="bmD" type="number" min="0.5" max="30" step="0.5" value="${o.d}" ${inp}><span class="lbl">giây</span><span class="lbl">·</span><input id="bmF" type="number" min="4" max="30" value="${o.fps}" ${inp}><span class="lbl">khung/giây</span></div>
      <div class="mrow" style="gap:8px;align-items:center"><span class="lbl">Mạnh</span><input id="bmA" type="range" min="0.3" max="2" step="0.1" value="${o.a}" style="flex:1"><span class="lbl" id="bmAV"></span></div>
      <div class="mrow" style="gap:8px;align-items:center"><span class="lbl">Nhanh</span><input id="bmS" type="range" min="0.4" max="2.5" step="0.1" value="${o.sp}" style="flex:1"><span class="lbl" id="bmSV"></span></div>`,
    onOpen: ov => {
      const lab = () => { ov.querySelector('#bmAV').textContent = Math.round(+ov.querySelector('#bmA').value * 100) + '%'; ov.querySelector('#bmSV').textContent = (+ov.querySelector('#bmS').value).toFixed(1) + '×'; };
      ov.querySelectorAll('[data-bmk]').forEach(b => b.addEventListener('click', () => ov.querySelectorAll('[data-bmk]').forEach(x => x.classList.toggle('on', x === b))));
      ov.querySelector('#bmA').addEventListener('input', lab); ov.querySelector('#bmS').addEventListener('input', lab); lab();
    },
    buttons: [{ label: 'Huỷ', value: null }, { label: '🎬 Tạo chuyển động', value: 1, primary: true, action: () => {
      const q = s => document.querySelector(s), kb = q('[data-bmk].on');
      out = { k: kb ? kb.dataset.bmk : 'talk', d: clamp(+q('#bmD').value || 2, 0.5, 30), fps: clamp(+q('#bmF').value || 12, 4, 30), a: +q('#bmA').value, sp: +q('#bmS').value };
    } }],
  });
  if (!v || !out) return;
  if (skMode) skToggle(skMode);
  if (await bmApply(p.id, out)) toast(`🎬 Đã tạo ${Math.round(out.d * out.fps)} frame chuyển động. Đang phát thử…`, 3000);
}
{ const b = document.getElementById('bmBtn'); if (b) b.addEventListener('click', bmDialog); }
