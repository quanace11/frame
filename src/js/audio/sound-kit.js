/* ===== 🔊 Kho tiếng (Frame VL E4) =====
   Bộ tiếng của dự án `S.audio.kit = {id, name, sync, ap, dk, g: {nhóm: {f, vol, pan, dt, mute, on}}, files: [{id, name, buf}], ref}`
   (object MỚI mỗi lần đổi → undo tự động qua `audioCopy`; ZIP mang theo vì nằm trong `S.audio`; lưu dự án: buffer → blob `m:k<id>`).
   - Nhóm `KX_G`: âm nền + gió = nền chạy suốt phim (`on`, lặp, tự hạ dưới thoại `dk`), thoại = âm lượng / tắt của mọi đoạn giọng,
     còn lại = tiếng theo mốc va chạm. Mỗi nhóm: tệp nhập (`f` = id trong `files`) hoặc tiếng tự tổng hợp có sẵn (`syn`),
     âm lượng, hướng trái–phải (`pan`, + hướng theo điểm chạm khi `ap`), lệch thời điểm (`dt` ms, chỉ tiếng), tắt (`mute`).
   - Clip tiếng của bộ = clip SFX thường có `kx` (nhóm) + `ev` (id sự kiện): MỘT clip mỗi va chạm, nên tiếng, rung (`vlImpact` →
     `FrameFightDirector.windows`) và tia lửa / chớp (`sp`, `fl` tại điểm chạm `x, y`, `kxDraw`) đều đọc từ cùng `frameId + dt`:
     dời mốc là cả 3 cùng dời. Né / hụt = chỉ tiếng lướt, không rung. Đồng bộ lại không tạo clip trùng (`ev`).
   - `kxFight(events)` gọi từ `fcApply` khi bộ tiếng bật đồng bộ; `kxSyncStage()` lấy mốc 🔮 chưởng / 🎋 trúc gãy / 🦶 chạm sàn.
   - Bản phối dán sẵn `ref` chỉ để ▶ So sánh, không bao giờ vào video. Thiếu tệp → `kxCheck` báo tên, dùng tiếng có sẵn thay.
   - 💾 Bộ tiếng theo máy: IDB `snd-kits` (danh sách) + `snd-kit:<id>`. */
const KX_G = {
  amb: { n: 'Âm nền', ic: '🌲', syn: 'kxamb', bed: 1, vol: 0.25 },
  dlg: { n: 'Thoại', ic: '🗣', dlg: 1, vol: 1 },
  wind: { n: 'Gió', ic: '🌬', syn: 'kxwind', bed: 1, vol: 0.3 },
  cloth: { n: 'Áo phất', ic: '👘', syn: 'kxcloth', vol: 0.6 },
  weapon: { n: 'Vũ khí', ic: '🗡', syn: 'kxclang', vol: 0.7 },
  charge: { n: 'Tụ khí', ic: '🌀', syn: 'kxcharge', vol: 0.7 },
  launch: { n: 'Phóng', ic: '🔮', syn: 'kxlaunch', vol: 0.8 },
  block: { n: 'Đỡ', ic: '🛡', syn: 'kxblock', vol: 0.9 },
  hit: { n: 'Trúng', ic: '💥', syn: 'punch', vol: 0.9 },
  brk: { n: 'Vỡ / gãy', ic: '🎋', syn: 'kxcrack', vol: 0.9 },
  land: { n: 'Tiếp đất', ic: '🦶', syn: 'kxland', vol: 0.8 },
  whoosh: { n: 'Lướt', ic: '💨', syn: 'whoosh', vol: 0.8 }
};
const KX_BED_LEN = 6;   // giây của nền tự tổng hợp (lặp liền, LFO tròn chu kỳ)
Object.assign(SFX, {
  kxamb: { label: 'Nền rừng', dur: KX_BED_LEN, gag: 1 }, kxwind: { label: 'Gió', dur: KX_BED_LEN, gag: 1 }, kxcloth: { label: 'Áo phất', dur: 0.35, gag: 1 },
  kxclang: { label: 'Kim loại chạm', dur: 0.9, gag: 1 }, kxcharge: { label: 'Tụ khí', dur: 1.0, gag: 1 }, kxlaunch: { label: 'Phóng chưởng', dur: 0.6, gag: 1 },
  kxblock: { label: 'Đỡ đòn', dur: 0.3, gag: 1 }, kxcrack: { label: 'Trúc gãy', dur: 0.7, gag: 1 }, kxland: { label: 'Tiếp đất', dur: 0.4, gag: 1 }
});
Object.assign(GS_SYN, {
  kxamb: ({ oc, out, d, noise }) => { const n = noise(d), lp = oc.createBiquadFilter(), g = oc.createGain(); lp.type = 'lowpass'; lp.frequency.value = 520; g.gain.value = 0.5; n.connect(lp).connect(g).connect(out); n.start(); },
  kxwind: ({ oc, out, d, noise }) => {
    const n = noise(d), bp = oc.createBiquadFilter(), g = oc.createGain(), lfo = oc.createOscillator(), lg = oc.createGain(), lf2 = oc.createOscillator(), l2 = oc.createGain();
    bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.value = 700; lfo.frequency.value = 1 / 3; lg.gain.value = 300; lfo.connect(lg).connect(bp.frequency);
    g.gain.value = 0.55; lf2.frequency.value = 0.5; l2.gain.value = 0.25; lf2.connect(l2).connect(g.gain);
    n.connect(bp).connect(g).connect(out); n.start(); lfo.start(); lf2.start();
  },
  kxcloth: ({ hiss }) => { for (let k = 0; k < 3; k++) hiss(k * 0.07, 0.12, 'bandpass', 1400 - k * 250, 0.5 - k * 0.12, 0.01); },
  kxclang: ({ oc, out, envAt, hiss }) => { for (const [fq, p] of [[1630, 0.4], [2410, 0.3], [3720, 0.2], [5100, 0.12]]) { const o = oc.createOscillator(), g = oc.createGain(); o.frequency.value = fq; envAt(g, 0, 0.001, p, 0.85); o.connect(g).connect(out); o.start(); } hiss(0, 0.05, 'highpass', 3500, 0.6, 0.001); },
  kxcharge: ({ oc, out, d, osc, noise }) => { const o = osc('sawtooth', 90, 420, d), lp = oc.createBiquadFilter(), g = oc.createGain(); lp.type = 'lowpass'; lp.frequency.value = 1200; g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(0.35, d * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, d); o.connect(lp).connect(g).connect(out); o.start(); const n = noise(d), bp = oc.createBiquadFilter(), g2 = oc.createGain(); bp.type = 'bandpass'; bp.frequency.value = 2500; g2.gain.setValueAtTime(0.0001, 0); g2.gain.exponentialRampToValueAtTime(0.2, d * 0.9); g2.gain.exponentialRampToValueAtTime(0.0001, d); n.connect(bp).connect(g2).connect(out); n.start(); },
  kxlaunch: ({ thump, hiss }) => { thump(0, 260, 60, 0.7, 0.3); hiss(0, 0.55, 'bandpass', 1800, 0.6, 0.01); },
  kxblock: ({ thump, hiss }) => { thump(0, 520, 260, 0.6, 0.08); thump(0, 180, 90, 0.5, 0.12); hiss(0, 0.05, 'highpass', 2500, 0.5, 0.001); },
  kxcrack: ({ thump, hiss }) => { hiss(0, 0.03, 'highpass', 3000, 0.9, 0.001); hiss(0.04, 0.02, 'highpass', 2200, 0.7, 0.001); thump(0, 420, 120, 0.5, 0.15); hiss(0.06, 0.6, 'bandpass', 1200, 0.25, 0.02); },
  kxland: ({ thump, hiss }) => { thump(0, 110, 40, 0.8, 0.25); hiss(0, 0.3, 'lowpass', 900, 0.35, 0.005); }
});
const KX = { dec: new WeakMap(), bad: new Set(), warned: new Set() };
const kxKit = () => (S.audio && S.audio.kit) || null;
const kxOn = () => !!kxKit();
const kxSyncOn = () => { const k = kxKit(); return !!(k && k.sync !== false); };
function kxNew(name) {
  const g = {}; for (const k in KX_G) g[k] = { f: '', vol: KX_G[k].vol, pan: 0, dt: 0, mute: false, on: false };
  return { id: newId(), name: name || 'Bộ tiếng', sync: true, ap: true, dk: 0.35, g, files: [], ref: null };
}
// the group settings (missing groups of an older kit get their defaults)
function kxG(k) { const kit = kxKit(); const d = { f: '', vol: (KX_G[k] || {}).vol ?? 0.9, pan: 0, dt: 0, mute: false, on: false }; return kit && kit.g && kit.g[k] ? { ...d, ...kit.g[k] } : d; }
// every change = a NEW kit object (undo snapshot keeps the old one)
function kxSet(fn) { S.audio = S.audio || {}; const k = kxKit() || kxNew(); const n = { ...k, g: { ...k.g }, files: [...(k.files || [])] }; fn(n); S.audio.kit = n; scheduleSave(); if (typeof atlDraw === 'function') atlDraw(); return n; }
function kxSetG(k, patch) { return kxSet(n => { n.g[k] = { ...kxG(k), ...patch }; }); }
const kxFile = id => { const k = kxKit(); return id && k ? (k.files || []).find(f => f.id === id) : null; };
// the decoded file of a group (null = use the built-in sound); a missing / broken file is reported once by name
async function kxGroupBuf(ac, k) {
  const f = kxFile(kxG(k).f); if (!f) return null;
  if (!f.buf) { kxWarn(f.name); return null; }
  if (KX.dec.has(f.buf)) return KX.dec.get(f.buf);
  try { const b = await ac.decodeAudioData(f.buf.slice(0)); KX.dec.set(f.buf, b); return b; } catch (e) { softFail('sound-kit:decode', e); KX.bad.add(f.name); kxWarn(f.name); return null; }
}
function kxWarn(name) { if (KX.warned.has(name)) return; KX.warned.add(name); toast(`🔊 Thiếu hoặc hỏng tệp tiếng "${name}" — dùng tiếng có sẵn thay. Mở 🔊 Kho tiếng để nhập lại.`, 5000); }
// after opening a project / ZIP: name every file whose bytes are gone (the scene still opens)
function kxCheck() {
  const k = kxKit(); if (!k) return [];
  const miss = [...(k.files || []).filter(f => !f.buf).map(f => f.name), ...(k.ref && !k.ref.buf ? [k.ref.name] : [])];
  if (miss.length) setTimeout(() => toast(`🔊 Thiếu tệp tiếng: ${miss.join(', ')} — cảnh vẫn mở, nhóm đó dùng tiếng có sẵn.`, 6000), 0);
  return miss;
}
const kxSynOf = k => (KX_G[k] || {}).syn || 'pop';
// pan of a clip: group direction + (optional) where on screen the contact is
const kxPan = (c, gs) => clamp((gs.pan || 0) + (kxKit().ap !== false && c.x != null ? (c.x / W - 0.5) * 1.2 : 0), -1, 1);
// speech spans of the voices (always, also when 🔉 Tự hạ nhạc is off): beds go down under the dialogue
function kxSpeech(T, dec) {
  const out = [];
  for (const c of voiceClips()) {
    const st = clipStart(c, 'voice', T); if (st == null) continue;
    const sp = auSpeech(c.buf, dec && dec.get(c.buf)); if (!sp) continue;
    const off = clipOff(c), len = clipLen(c, 'voice'); if (len == null) continue;
    for (const [a, b] of sp) { const s = Math.max(a, off), e = Math.min(b, off + len); if (e > s) out.push([st + s - off, st + e - off]); }
  }
  return out.sort((p, q) => p[0] - q[0]);
}
/* scheduleAudio (text-camera.js) asks here. Returns the extra settings for one sfx clip of the kit, or null = skip it. */
async function kxClip(ac, c) {
  const gs = kxG(c.kx); if (gs.mute || !KX_G[c.kx]) return null;
  const b = await kxGroupBuf(ac, c.kx) || await sfxBuffer(SFX[c.kind] ? c.kind : kxSynOf(c.kx));
  return { b, vol: (c.vol ?? 0.9) * gs.vol / ((KX_G[c.kx] || {}).vol || 0.9), pan: kxPan(c, gs), sh: (gs.dt || 0) / 1000 };
}
const kxDlgVol = () => { if (!kxOn()) return 1; const g = kxG('dlg'); return g.mute ? 0 : g.vol; };
// the two beds: looped over the whole film, ducked under speech (jobs format of scheduleAudio)
async function kxBeds(ac, jobs, T, offsetSec, totalSec, dec) {
  const kit = kxKit(); if (!kit) return;
  const end = T[T.length - 1], sp = kit.dk < 1 && voiceClips().length && kxDlgVol() > 0 ? kxSpeech(T, dec) : [];
  for (const k of ['amb', 'wind']) {
    const gs = kxG(k); if (!gs.on || gs.mute || gs.vol <= 0.001) continue;
    const b = await kxGroupBuf(ac, k) || await sfxBuffer(KX_G[k].syn), len = Math.min(end, totalSec) - offsetSec; if (len <= 0.01) continue;
    // duck points in seconds from the job start (offsetSec): 0.15 s down, 0.3 s back up
    const lv = clamp(kit.dk ?? 0.35, 0, 1), pts = [[0, 1]];
    for (const [a, z] of sp) { const A = a - offsetSec, Z = z - offsetSec; if (Z < -0.3 || A > len) continue; pts.push([A - 0.15, 1], [A, lv], [Z, lv], [Z + 0.3, 1]); }
    pts.push([len, 1]);
    const P = pts.filter(p => p[0] >= 0 && p[0] <= len).sort((p, q) => p[0] - q[0]);
    if (P[0][0] > 0) P.unshift([0, sp.some(([a, z]) => a - offsetSec <= 0 && z - offsetSec >= 0) ? lv : 1]);
    jobs.push([b, 0, offsetSec % b.duration, gs.vol, len, P.length > 2 ? P : null, 0, 1, gs.pan || 0, true]);
  }
}
// with a kit: a gentle limiter before the speakers / file so stacked hits never clip
function kxOut(ac, dest) {
  if (!kxOn() || !ac.createDynamicsCompressor) return dest;
  const c = ac.createDynamicsCompressor(), g = ac.createGain();
  c.threshold.value = -6; c.knee.value = 3; c.ratio.value = 20; c.attack.value = 0.001; c.release.value = 0.12; g.gain.value = 0.92;
  c.connect(g).connect(dest); return c;
}
const kxHasBed = () => kxOn() && ['amb', 'wind'].some(k => { const g = kxG(k); return g.on && !g.mute && g.vol > 0.001; });
/* ---- cues: one clip = sound + shake + sparks / flash at the contact point ---- */
const kxClipsOf = () => (S.audio && S.audio.sfx || []).filter(c => c.kx);
function kxMk(e, k, extra) { return { id: newId(), frameId: e.frameId, dt: Math.max(0, (e.offsetMs || 0) / 1000), kind: kxSynOf(k), vol: 0.9, kx: k, ev: e.id, ...extra }; }
// no contact point (☐ Căn điểm chạm off): middle of the target's upper body at that frame
function kxGuessPt(e) {
  const f = S.frames.find(q => q.id === e.frameId), b = f && e.targetId && typeof ppBoxOf === 'function' ? ppBoxOf(f, e.targetId) : null;
  return b ? { x: Math.round(b.x + b.w / 2), y: Math.round(b.y + b.h * 0.3) } : {};
}
// 🥋 the fight events of fcApply (inside its snapshot step). false = no kit sync → fcApply keeps its old shake + sounds
function kxFight(events) {
  if (!kxSyncOn()) return false;
  S.audio = S.audio || {}; const ids = new Set(events.map(e => e.id)), add = [];
  for (const e of events) {
    if (!S.frames.some(f => f.id === e.frameId)) continue;
    const pt = e.x != null ? { x: e.x, y: e.y } : kxGuessPt(e);
    if (e.kind === 'hit') add.push(kxMk(e, 'hit', { vlImpact: e.strength ?? 0.8, sp: 1, fl: 1, ...pt }));
    else if (e.kind === 'block') add.push(kxMk(e, 'block', { vlImpact: (e.strength ?? 0.6) * 0.8, sp: 1, ...pt }));
    else if (e.kind === 'dodge' || e.kind === 'miss') { add.push(kxMk(e, 'whoosh', {})); continue; }   // né / hụt: chỉ tiếng lướt
    else continue;
    if (e.blade) add.push({ ...kxMk(e, 'weapon', pt), ev: e.id + ':w' });
  }
  S.audio.sfx = [...(S.audio.sfx || []).filter(c => !(c.ev && ids.has(String(c.ev).split(':w')[0]))), ...add];
  return true;
}
// film time → {frame, seconds in it}
function kxAt(t, T) { T = T || frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t + 1e-9) i++; return { f: S.frames[i], dt: Math.max(0, t - T[i]) }; }
// 🏟 the stage events (🔮 chưởng, 🎋 trúc gãy, 🦶 chạm sàn) → kit clips; re-running updates them (same ev), lost ones are removed
function kxStageEvents() {
  const T = frameStartTimes(), out = [], at = (t, id, k, extra) => { const p = kxAt(t, T); out.push({ id, frameId: p.f.id, offsetMs: Math.round(p.dt * 1000), k, extra }); };
  if (typeof zcAll === 'function' && S.pp) {
    for (const { z } of zcAll()) {
      const t0 = zcT0(z); if (t0 == null) continue;
      at(Math.max(0, t0 - (z.ch ?? 0.5)), z.id + ':charge', 'charge', {});
      at(t0, z.id + ':launch', 'launch', { vlImpact: 0.3 });
    }
    for (const e of zcEvents()) {
      if (e.kind === 'break') continue;   // gãy: 1 tiếng từ bkEvents
      out.push({ id: e.id, frameId: e.frameId, offsetMs: e.offsetMs, k: e.kind === 'dodge' ? 'whoosh' : e.kind, extra: e.kind === 'dodge' ? {} : { vlImpact: e.strength ?? 0.8, x: e.point.x, y: e.point.y } });
    }
  }
  if (typeof bkEvents === 'function') for (const e of bkEvents()) if (!e.lost) out.push({ id: e.id || 'brk:' + e.targetId, frameId: e.frameId, offsetMs: e.offsetMs || 0, k: 'brk', extra: { vlImpact: (e.strength ?? 0.7) * 0.7 } });
  if (typeof sxEvents === 'function') for (const e of sxEvents()) if (e.k === 'land') { at(e.t, 'land:' + e.id + ':' + Math.round(e.t * 1000), 'land', { x: e.x, y: e.y }); at(e.t, 'land:' + e.id + ':' + Math.round(e.t * 1000) + ':c', 'cloth', {}); }
  return out;
}
function kxSyncStage() {
  if (!kxOn()) kxSet(() => {});
  const evs = kxStageEvents(), have = new Map(kxClipsOf().filter(c => c.src === 'stage').map(c => [c.ev, c])), keep = new Set();
  let added = 0, moved = 0;
  const sfx = (S.audio.sfx || []).filter(c => c.src !== 'stage');
  for (const e of evs) {
    keep.add(e.id); const old = have.get(e.id), dt = e.offsetMs / 1000;
    if (old) { if (old.frameId !== e.frameId || Math.abs((old.dt || 0) - dt) > 1e-4) moved++; sfx.push({ ...old, frameId: e.frameId, dt, ...e.extra }); }
    else { added++; sfx.push({ ...kxMk(e, e.k, e.extra), src: 'stage' }); }
  }
  const lost = [...have.keys()].filter(id => !keep.has(id)).length;
  S.audio.sfx = sfx; scheduleSave(); if (typeof atlDraw === 'function') atlDraw();
  return { added, moved, lost };
}
// shake / sparks / flash of one clip on the film clock (same start as its sound, without the group's sound nudge)
function kxCues(T) {
  T = T || frameStartTimes(); const out = [];
  for (const c of kxClipsOf()) { if (!(c.sp || c.fl)) continue; const t0 = clipStart(c, 'sfx', T); if (t0 != null) out.push({ c, t0 }); }
  return out;
}
const kxHash = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
// power of the sparks of clips at film time tau (for tests and drawing): 0..1
window.kxSparkAt = kxSparkAt;   // tests: spark power at a film time
function kxSparkAt(tau, T) { let p = 0; for (const { c, t0 } of kxCues(T)) if (c.sp && tau >= t0 - 1e-6 && tau < t0 + 0.25) p = Math.max(p, (c.vlImpact || 0.6) * (1 - (tau - t0) / 0.25)); return p; }
// inside the camera: sparks at the contact point (doc coords)
function kxDraw(ctx, i, tIn) {
  if (!kxOn()) return; const T = frameStartTimes(), tau = T[i] + (tIn || 0);
  for (const { c, t0 } of kxCues(T)) {
    if (!c.sp || c.x == null || tau < t0 - 1e-6 || tau >= t0 + 0.25) continue;
    const q = (tau - t0) / 0.25, pw = Math.min(1, c.vlImpact || 0.6), R = H * (0.04 + 0.08 * q) * (0.6 + pw), h = kxHash(c.ev || c.id);
    ctx.save(); ctx.translate(c.x, c.y); ctx.globalAlpha = (1 - q) * (0.5 + 0.5 * pw); ctx.lineCap = 'round';
    ctx.strokeStyle = c.kx === 'block' ? '#bfe6ff' : '#ffd25a'; ctx.lineWidth = Math.max(1.5, H / 240);
    for (let j = 0; j < 9; j++) { const a = ((h >>> (j * 3)) % 360) * Math.PI / 180, r0 = R * 0.35, r1 = R * (0.8 + ((h >>> j) % 5) / 10); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R * 0.18 * (1 - q), 0, 6.283); ctx.fill(); ctx.restore();
  }
}
// outside the camera: a short white flash on clean hits
function kxFlash(ctx, i, tIn) {
  if (!kxOn()) return; const T = frameStartTimes(), tau = T[i] + (tIn || 0); let a = 0;
  for (const { c, t0 } of kxCues(T)) if (c.fl && tau >= t0 - 1e-6 && tau < t0 + 0.12) a = Math.max(a, 0.75 * (1 - (tau - t0) / 0.12));
  if (a > 0.01) { ctx.save(); ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
}
/* ---- nghe thử ---- */
let kxAC = null, kxStop = null;
async function kxPreview(k) {
  try {
    if (kxStop) kxStop(); kxAC = kxAC || new (window.AudioContext || window.webkitAudioContext)();
    const gs = kxG(k), b = await kxGroupBuf(kxAC, k) || (KX_G[k].syn ? await sfxBuffer(KX_G[k].syn) : null); if (!b) return;
    const s = kxAC.createBufferSource(), g = kxAC.createGain(), p = kxAC.createStereoPanner(); s.buffer = b; g.gain.value = gs.vol; p.pan.value = gs.pan || 0;
    s.connect(g).connect(p).connect(kxAC.destination); s.start(0, 0, Math.min(b.duration, 3)); kxStop = () => { try { s.stop(); } catch (e) { softFail('sound-kit:stop', e); } kxStop = null; };
  } catch (e) { softFail('sound-kit:preview', e); }
}
// ▶ So sánh: the pasted reference mix alone, from the frame on screen (never mixed into playback / export)
async function kxRefPlay() {
  const k = kxKit(); if (!k || !k.ref || !k.ref.buf) { toast('Chưa có bản phối mẫu để so sánh'); return; }
  try {
    if (kxStop) kxStop(); kxAC = kxAC || new (window.AudioContext || window.webkitAudioContext)();
    const b = await kxAC.decodeAudioData(k.ref.buf.slice(0)), s = kxAC.createBufferSource(), t = frameStartTimes()[S.cur]; s.buffer = b; s.connect(kxAC.destination); s.start(0, Math.min(t, b.duration));
    kxStop = () => { try { s.stop(); } catch (e) { softFail('sound-kit:refstop', e); } kxStop = null; };
  } catch (e) { softFail('sound-kit:ref', e); toast(`Không đọc được bản phối "${k.ref.name}"`, 3000); }
}
// import: the bytes stay as they are; checked by decoding once (a broken file is refused with its name)
async function kxImport(file) {
  const buf = await file.arrayBuffer(); kxAC = kxAC || new (window.AudioContext || window.webkitAudioContext)();
  try { KX.dec.set(buf, await kxAC.decodeAudioData(buf.slice(0))); } catch (e) { toast(`Không đọc được tệp "${file.name}"`, 3500); return null; }
  return { id: newId(), name: file.name || 'tiếng', buf };
}
/* ---- 💾 bộ tiếng theo máy ---- */
async function kxLibList() { try { return (await idbGet('snd-kits')) || []; } catch (e) { softFail('sound-kit:list', e); return []; } }
async function kxLibSave(name) {
  const k = kxKit(); if (!k) return null; const id = newId(), rec = { ...k, id, name: name || k.name };
  await idbPut('snd-kit:' + id, rec); const L = await kxLibList(); L.unshift({ id, name: rec.name, t: Date.now() }); await idbPut('snd-kits', L); return id;
}
async function kxLibLoad(id) { const rec = await idbGet('snd-kit:' + id); if (!rec) return false; kxSet(n => { Object.assign(n, rec, { g: { ...rec.g }, files: [...(rec.files || [])] }); }); return true; }
async function kxLibRemove(id) { const L = (await kxLibList()).filter(x => x.id !== id); await idbPut('snd-kits', L); try { await idbDel('snd-kit:' + id); } catch (e) { softFail('sound-kit:del', e); } }
/* ---- hộp thoại ---- */
function kxRowHtml(k) {
  const G = KX_G[k], gs = kxG(k), files = (kxKit() && kxKit().files) || [];
  const src = G.dlg ? '<span class="lbl">các đoạn giọng</span>' : `<select data-kxk="f" aria-label="Tiếng ${G.n}">${prodOption('', 'Có sẵn: ' + SFX[G.syn].label, gs.f)}${files.map(f => prodOption(f.id, (f.buf ? '' : '⚠ ') + f.name, gs.f)).join('')}</select><button class="chip small" data-kxa="imp" title="Nhập tệp cho nhóm ${G.n}">＋</button><button class="chip small" data-kxa="play" title="Nghe thử">▶</button>`;
  return `<div class="kxRow${gs.mute ? ' off' : ''}" data-kx="${k}"><b>${G.ic} ${G.n}</b>${src}
    <label>Âm lượng <input type="number" data-kxk="vol" min="0" max="2" step="0.05" value="${gs.vol}"></label>
    ${G.dlg ? '' : `<label>Hướng <input type="number" data-kxk="pan" min="-1" max="1" step="0.1" value="${gs.pan}" title="−1 trái · 0 giữa · 1 phải"></label>`}
    ${G.dlg || G.bed ? '' : `<label>Lệch (ms) <input type="number" data-kxk="dt" min="-300" max="300" step="10" value="${gs.dt}"></label>`}
    ${G.bed ? `<label class="chip small"><input type="checkbox" data-kxk="on"${gs.on ? ' checked' : ''}> Bật nền</label>` : ''}
    <label class="chip small"><input type="checkbox" data-kxk="mute"${gs.mute ? ' checked' : ''}> Tắt</label></div>`;
}
function kxDialog() {
  if (!kxOn()) kxSet(() => {});
  const head = () => { const k = kxKit(); return `<div class="kxHead"><label>Tên bộ <input id="kxName" maxlength="40" value="${escHtml(k.name || '')}"></label>
    <label class="chip small"><input type="checkbox" id="kxSync"${k.sync !== false ? ' checked' : ''}> 🔗 Tiếng, rung, tia lửa theo điểm chạm</label>
    <label class="chip small"><input type="checkbox" id="kxAp"${k.ap !== false ? ' checked' : ''}> ↔ Hướng theo chỗ chạm</label>
    <label>Hạ nền khi có thoại <input type="number" id="kxDk" min="0" max="1" step="0.05" value="${k.dk ?? 0.35}"></label></div>`; };
  const foot = () => { const k = kxKit(); return `<div class="kxFoot"><span>📎 Bản phối mẫu (chỉ để so sánh, không xuất): <b>${k.ref ? escHtml(k.ref.name) + (k.ref.buf ? '' : ' ⚠ thiếu') : 'chưa có'}</b></span>
    <button class="chip small" data-kxa="refimp">＋ Dán bản phối</button><button class="chip small" data-kxa="refplay"${k.ref ? '' : ' disabled'}>▶ So sánh</button>
    <button class="chip small" data-kxa="stage">🏟 Gắn tiếng theo mốc sân khấu</button>
    <button class="chip small" data-kxa="save">💾 Lưu bộ tiếng</button><button class="chip small" data-kxa="open">📂 Mở bộ đã lưu</button></div>`; };
  const pick = () => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'audio/*,.wav,.mp3,.ogg,.m4a,.webm'; i.onchange = () => res(i.files && i.files[0] || null); i.click(); });
  return modal({
    title: '🔊 Kho tiếng',
    html: `<div id="kxBox"></div><p class="lbl">Mỗi va chạm có 1 tiếng. Đổi tiếng 1 nhóm không đổi nhóm khác. Dời mốc trên 🎚 là tiếng, rung và tia lửa cùng dời. Né chỉ có tiếng lướt.</p><div id="kxSt" class="lbl" role="status"></div>`,
    buttons: [{ label: 'Đóng', value: null, primary: true }],
    onOpen: ov => {
      const box = ov.querySelector('#kxBox'), st = ov.querySelector('#kxSt'), draw = () => { box.innerHTML = head() + `<div class="kxRows">${Object.keys(KX_G).map(kxRowHtml).join('')}</div>` + foot(); };
      draw(); kxDialog.ov = ov;
      box.addEventListener('change', e => {
        const t = e.target, row = t.closest('[data-kx]');
        if (t.id === 'kxName') kxSet(n => { n.name = t.value.slice(0, 40); });
        else if (t.id === 'kxSync') kxSet(n => { n.sync = t.checked; });
        else if (t.id === 'kxAp') kxSet(n => { n.ap = t.checked; });
        else if (t.id === 'kxDk') kxSet(n => { n.dk = clamp(+t.value || 0, 0, 1); });
        else if (row && t.dataset.kxk) { const k = t.dataset.kxk, v = t.type === 'checkbox' ? t.checked : k === 'f' ? t.value : clamp(+t.value || 0, k === 'vol' ? 0 : k === 'pan' ? -1 : -300, k === 'vol' ? 2 : k === 'pan' ? 1 : 300); kxSetG(row.dataset.kx, { [k]: v }); if (k === 'mute') draw(); }
      });
      box.addEventListener('click', async e => {
        const b = e.target.closest('[data-kxa]'); if (!b) return; const a = b.dataset.kxa, row = b.closest('[data-kx]'), g = row && row.dataset.kx;
        if (a === 'play') kxPreview(g);
        else if (a === 'imp') { const f = await pick(); if (!f) return; const r = await kxImport(f); if (!r) return; kxSet(n => { n.files.push(r); n.g[g] = { ...kxG(g), f: r.id }; }); draw(); kxPreview(g); st.textContent = `Đã nhập "${r.name}" cho ${KX_G[g].n}`; }
        else if (a === 'refimp') { const f = await pick(); if (!f) return; const buf = await f.arrayBuffer(); kxSet(n => { n.ref = { name: f.name, buf }; }); draw(); }
        else if (a === 'refplay') kxRefPlay();
        else if (a === 'stage') { const r = kxSyncStage(); st.textContent = `🏟 ${r.added} tiếng mới, ${r.moved} tiếng dời theo mốc${r.lost ? `, ${r.lost} mốc không còn nên đã bỏ tiếng` : ''}`; }
        else if (a === 'save') { const id = await kxLibSave(); st.textContent = id ? `💾 Đã lưu "${kxKit().name}" vào máy này` : ''; }
        else if (a === 'open') {
          const L = await kxLibList(); if (!L.length) { st.textContent = 'Máy này chưa lưu bộ tiếng nào'; return; }
          st.innerHTML = L.map(x => `<button class="chip small" data-kxl="${escHtml(x.id)}">📂 ${escHtml(x.name)}</button><button class="chip small" data-kxdel="${escHtml(x.id)}" title="Xoá bộ này khỏi máy">🗑</button>`).join(' ');
        }
      });
      st.addEventListener('click', async e => {
        const l = e.target.closest('[data-kxl]'), d = e.target.closest('[data-kxdel]');
        if (l) { await kxLibLoad(l.dataset.kxl); draw(); st.textContent = `📂 Đã dùng bộ "${kxKit().name}"`; }
        if (d) { await kxLibRemove(d.dataset.kxdel); d.previousElementSibling.remove(); d.remove(); }
      });
    }
  });
}
{ const b = document.getElementById('rlBtn') || document.getElementById('fxLip'); if (b) { const x = document.createElement('button'); x.className = 'chip small'; x.id = 'kxBtn'; x.textContent = '🔊 Kho tiếng…'; x.title = 'Bộ tiếng: âm nền, gió, đỡ, trúng, vỡ… theo điểm chạm'; x.addEventListener('click', () => kxDialog()); b.after(x); } }
