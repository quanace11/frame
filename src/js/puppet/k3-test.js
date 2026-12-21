/* ===== 🧪 Bài kiểm tra K3: phim hoàn chỉnh 30 giây (Frame VL K3) =====
   Dựng 1 phim ngắn 30 giây · 24 hình/giây · 720 hình theo docs/giai-doan-2-vo-thuat.md (K3) trong MỘT DỰ ÁN MỚI, gộp mọi phần
   đã làm, bằng đúng công cụ người dùng có:
   🎬 3 cảnh (Gặp mặt · Giao đấu · Kết) · 😀 biểu cảm = 👀 mắt + 👄 bộ miệng từ Kho hình (assetToPart, swFill) và bộ 😀 (char-sets)
   · 🎭 4 câu thoại theo vai (role-lines rlRun: nhép miệng theo giọng, đổi biểu cảm đầu câu) + 💬 bong bóng thoại bám đầu người nói
   · 🥋 rút vũ khí + giao đấu gậy với kiếm (K2: fcApply, kcPass) · 🎥 camera (🎬 Đạo diễn đối đáp / đẩy vào, 🎯 bám đôi) và
   🎞 mờ qua đen đầu + cuối phim · 🔊 Kho tiếng (nền rừng, gió, tiếng va chạm kxFight) + giọng · 🎋 rừng trúc 2.5D (bfInsert)
   · ⚔ hiệu ứng võ công (vệt gậy / kiếm wtSet, ⚔ Kho hình: kiếm chạm kiếm, va chạm mạnh, khí công đóng dấu như người dùng bấm ✓).
   Giọng nói là GIỌNG GIẢ LẬP tự tổng hợp (k3Voice: chuỗi âm tiết có nguyên âm theo chữ), chỉ để kiểm tra nhép miệng / phối âm;
   phim thật thì thu giọng (🎙) rồi bấm 🎭 Thoại theo vai như bình thường.
   k3Check() = mọi tiêu chí chuyển động + vũ khí của K2 (k2Check) + có đủ từng phần của phim (K3_CRIT). Menu → Nhân vật →
   🧪 Kiểm tra K3: phim 30 giây (k3Dialog). */
const K3_FPS = 24, K3_N = 720, K3_SEC = 30;
const K3_SCENES = ['Gặp mặt', 'Giao đấu', 'Kết'];
// bộ 😀: tên (khớp DL_MOODS) · hình mắt · hình miệng
const K3_FACES = { normal: ['Bình thường', 'open', 'closed'], angry: ['Tức', 'angry', 'frown'], happy: ['Vui', 'happy', 'smile'], wow: ['Ngạc nhiên', 'big', 'o'] };
const K3_EYES = ['open', 'angry', 'happy', 'big'];
// câu thoại: ai nói, cảnh (0 = Gặp mặt, 2 = Kết), giây trong cảnh, lời, biểu cảm đầu câu, dáng bong bóng
const K3_LINES = [
  { by: 'a', sc: 0, t: 0.6, say: 'Giao bí kíp ra đây, tên kia!', fs: 'angry', bk: 'yell' },
  { by: 'b', sc: 0, t: 3.4, say: 'Muốn lấy thì bước qua ta trước đã!', fs: 'angry', bk: 'say' },
  { by: 'b', sc: 2, t: 0.5, say: 'Trời ơi, gậy pháp thật đáng sợ!', fs: 'wow', bk: 'say' },
  { by: 'a', sc: 2, t: 3.4, say: 'Haha, hẹn ngày tái đấu!', fs: 'happy', bk: 'say' },
];
const K3_SYL = 0.24, K3_GAP = 0.05;   // giây mỗi âm tiết của giọng giả lập
// giọng giả lập: mỗi chữ = 1 âm tiết (xung thanh môn f0 qua 2 cộng hưởng theo nguyên âm của chữ), dấu phẩy = nghỉ → WAV 16 bit
const K3_FORMANT = { open: [750, 1250], half: [560, 1450], o: [480, 850], e: [420, 2150], closed: [300, 900] };
function k3Voice(text, f0) {
  const sr = 22050, words = String(text).split(/\s+/).filter(Boolean), seg = [];
  let t = 0.05;
  for (const w of words) { const v = dlVowel(w.replace(/[^\p{L}]/gu, '')), F = K3_FORMANT[v.s] || K3_FORMANT.half; seg.push({ a: t, b: t + K3_SYL, F, lab: v.lab0 }); t += K3_SYL + K3_GAP + (/[,.!?]$/.test(w) ? 0.18 : 0); }
  const n = Math.round(sr * (t + 0.1)), x = new Float32Array(n);
  let ph = 0;
  for (const s of seg) {
    const i0 = Math.round(s.a * sr), i1 = Math.round(s.b * sr), y = new Float32Array(i1 - i0);
    const rs = s.F.map(F => ({ r: Math.exp(-Math.PI * 90 / sr), c: 2 * Math.cos(2 * Math.PI * F / sr), y1: 0, y2: 0 }));
    for (let i = 0; i < y.length; i++) {
      const u = i / y.length, f = f0 * (1.08 - 0.16 * u);   // giọng hạ dần cuối âm tiết
      ph += f / sr; const src = ph % 1 < 0.08 ? 1 : 0;      // xung thanh môn
      let out = 0;
      for (const R of rs) { const v = src + R.r * R.c * R.y1 - R.r * R.r * R.y2; R.y2 = R.y1; R.y1 = v; out += v; }
      const env = Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.2) * (s.lab && u < 0.2 ? u / 0.2 : 1);
      y[i] = out * env;
    }
    let m = 1e-6; for (const v of y) m = Math.max(m, Math.abs(v));
    for (let i = 0; i < y.length; i++) x[i0 + i] = y[i] / m * 0.6;
  }
  const buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf), wr = (o, s) => [...s].forEach((c, k) => dv.setUint8(o + k, c.charCodeAt(0)));
  wr(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); wr(8, 'WAVE'); wr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); wr(36, 'data'); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.round(clamp(x[i], -1, 1) * 30000), true);
  return { buf, sec: t + 0.1 };
}
// 👀 mắt + 👄 bộ miệng trên Đầu của 1 người, rồi các bộ 😀 (Bình thường, Tức, Vui, Ngạc nhiên)
async function k3Face(rid) {
  const mine = () => S.pp.parts.filter(p => (ppCharOf(p) || p.id) === rid), head = mine().find(p => p.role === 'head');
  ppSel = head.id; await assetToPart('eyes', K3_EYES);
  const eyes = S.pp.parts[S.pp.parts.length - 1];
  ppSel = head.id; const mouth = await swFill();
  const root = ppPart(rid), ke = charRid(eyes), km = charRid(mouth);
  root.sets = Object.entries(K3_FACES).map(([k, [name, e, m]]) => ({ id: 'k3' + k, name, k: 'face', v: { [ke]: Math.max(0, K3_EYES.indexOf(e)), [km]: swIdx(mouth, m) }, ...(k === 'normal' ? { def: 1 } : {}) }));
  return { eyes: eyes.id, mouth: mouth.id };
}
// thêm n hình giữ dáng của hình cuối
async function k3Hold(n, d) { const l = S.frames[S.frames.length - 1]; await ensureLoaded(l); for (let k = 0; k < n; k++) { const g = frameCopyOf(l, true); g.dur = d; S.frames.push(g); } S.cur = S.frames.length - 1; }
const k3At = (t, T) => { let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t + 1e-9) i++; return i; };
// ⚔ đóng dấu 1 hiệu ứng của Kho hình ở frame i, tâm (x, y), cỡ = phần bề ngang khung (như người dùng đặt rồi bấm ✓)
async function k3Stamp(key, i, x, y, size) {
  S.cur = i; await ensureLoaded(S.frames[i]); setLayer('char');
  const o0 = assetOpt.sound; assetOpt.sound = true; assetToFrameAnim('martial', key); assetOpt.sound = o0;
  if (!floating) return 0;
  const n = assetAnimN('martial', key) * floating.anim.loops;
  floating.cx = x; floating.cy = y; floating.scale *= size / 0.42;
  commitFloating(); setTool('puppet');
  await new Promise(r => setTimeout(r, 0));
  return n;
}
async function k3Build() {
  const faces = {};
  const C = await k2Cast('K3 · Phim võ hiệp 30 giây', K3_FPS, { face: async (a, b) => { faces[a] = await k3Face(a); faces[b] = await k3Face(b); } });
  const { a, b, wp, d } = C, who = { a, b }, end = () => { S.cur = S.frames.length - 1; };
  kxSet(n => { n.g.amb = { ...kxG('amb'), on: true }; n.g.wind = { ...kxG('wind'), on: true }; });   // 🔊 bộ tiếng: nền rừng + gió, va chạm theo điểm chạm
  // 🎬 cảnh 1 (Gặp mặt): đứng thế tới hết câu thứ 2, rồi rút vũ khí
  const v = K3_LINES.map(l => ({ ...l, ...k3Voice(l.say, l.by === 'a' ? 118 : 165) }));
  const sc1 = Math.ceil((Math.max(...v.filter(l => l.sc === 0).map(l => l.t + l.sec)) + 0.5) * K3_FPS);
  await k2DrawIn(C, sc1);
  const i2 = sc1;   // cảnh 2 bắt đầu lúc rút vũ khí
  const nb = await fcApply({ a, b, beats: K2_BEATS.map(x => ({ ...x })), dur: d, fx: true, duo: false, multi: false, lock: true, reach: 'step', hitMs: 0, rh: { on: true, pre: 1, wind: 1, rel: 1, fol: 1, rec: 1, stop: 1 }, hr: true, raw: 1 });
  const out = FC_OUT;
  await k3Hold(12, d);
  // 🎬 cảnh 3 (Kết): 2 câu thoại rồi cất vũ khí
  const i3 = S.frames.length;
  const sc3 = Math.ceil((Math.max(...v.filter(l => l.sc === 2).map(l => l.t + l.sec)) + 0.3) * K3_FPS);
  await k3Hold(sc3, d);
  for (const rid of [a, b]) { end(); const h = kcHolder(curFrame(), wp[rid]); if (h && ppPart(h.id) && /^fore/.test(ppPart(h.id).role)) await kcPass(wp[rid], 'stow'); }
  for (const g of S.frames) g.dur = d;
  if (S.frames.length < K3_N) await k3Hold(K3_N - S.frames.length, d);
  let over = S.frames.reduce((t, g) => t + g.dur, 0) - K3_N * 1000 / K3_FPS;
  for (let i = S.frames.length - 1; i > 0 && over > 0; i--) { const g = S.frames[i], c = Math.min(over, g.dur - 8); if (c > 0) { g.dur -= c; over -= c; } }
  for (const g of S.frames) { g.cam = null; g.ghost = undefined; delete g.scene; }
  const iA = [0, i2, i3];
  iA.forEach((i, k) => { S.frames[i].scene = K3_SCENES[k]; });
  histRebase();
  // 🎋 rừng trúc 2.5D cho cả phim (chèn khi chưa chia cảnh: nbScene = cả phim)
  const sc = S.frames.map(f => f.scene); S.frames.forEach(f => { delete f.scene; });
  S.cur = 0; const bf = await bfInsert({ n: 3 });
  S.frames.forEach((f, i) => { if (sc[i]) f.scene = sc[i]; });
  // 🎭 thoại theo vai: giọng + vai + biểu cảm đầu câu, rồi nhép miệng 1 lần cho cả 4 câu
  let T = frameStartTimes(); const clips = [];
  for (const l of v) {
    const st = T[iA[l.sc]] + l.t, at = k3At(st, T), c = { id: newId(), name: 'Giọng giả lập ' + (clips.length + 1) + '.wav', buf: l.buf, frameId: S.frames[at].id, dt: +(st - T[at]).toFixed(3) };
    voiceAdd(c); c.rid = who[l.by]; c.mouth = faces[c.rid].mouth; c.say = l.say; c.fs = 'k3' + l.fs; clips.push({ c, l, st });
  }
  const rl = await rlRun({});
  // 💬 bong bóng thoại suốt câu, đuôi bám miệng người nói (ngoài camera: góc trên bên phía người nói)
  T = frameStartTimes();
  for (const { c, l, st } of clips) {
    const mp = ppPart(c.mouth), ia = k3At(st, T), ib = k3At(st + l.sec + 0.25, T), id = newId(), left = l.by === 'a';
    for (let i = ia; i <= ib; i++) { const f = S.frames[i]; f.texts = [...(f.texts || []), { id, str: l.say, x: W * (left ? 0.27 : 0.73), y: H * 0.16, size: 44, color: '#1b1b1b', style: 'bubble', bk: l.bk, an: 'pop', rot: 0, ta: { id: mp.id, x: mp.px, y: mp.py } }]; f.ver++; }
  }
  // 😠 vào trận: cả hai mặt Tức suốt cảnh Giao đấu; hết trận về Bình thường (trước câu của mỗi người ở cảnh Kết)
  const face = (rid, k, i) => setPut(ppPart(rid), ppPart(rid).sets.find(s => s.id === 'k3' + k), i);
  for (const rid of [a, b]) face(rid, 'angry', i2);
  for (const rid of [a, b]) face(rid, 'normal', i3);
  for (const { c, l, st } of clips) if (l.sc === 2) face(c.rid, l.fs, k3At(st, T));
  { const l3 = clips.find(x => x.l.sc === 2 && x.l.by === 'b'); if (l3) face(b, 'normal', k3At(l3.st + l3.l.sec + 0.4, T)); }
  // ⚔ vệt gậy + vệt kiếm
  for (const rid of [a, b]) { const w = ppPart(wp[rid]); wtSet(w, { ...wtGuess(w), c: rid === a ? '#ffd27a' : '#bfe6ff', L: WT_LENS[1][0], o: 0.75, on: 1 }); }
  // ⚔ hiệu ứng võ công ở các mốc chạm: kiếm chạm kiếm khi đỡ bằng vũ khí, va chạm mạnh khi trúng; 🌀 khí công trước đòn cuối
  const stamps = [];
  const evs = (out.events || []).filter(e => /^(hit|block)$/.test(e.kind) && e.x != null);
  for (const e of evs) {
    const i = S.frames.findIndex(f => f.id === e.frameId); if (i < 0) continue;
    const key = e.kind === 'hit' ? 'impact' : 'clash', n = await k3Stamp(key, i, e.x, e.y, e.kind === 'hit' ? 0.3 : 0.2); if (n) stamps.push({ key, i, n });
  }
  const last = evs.filter(e => e.kind === 'hit').pop();
  if (last) {
    const ih = S.frames.findIndex(f => f.id === last.frameId), ph = (out.phases || []).find(p => p.ph && p.ph.hit && p.ph.hit.includes(last.frameId)), wid = ph && ph.ph.wind && ph.ph.wind[0];
    const iw = wid ? S.frames.findIndex(f => f.id === wid) : ih - 10, M = ppMats(ppPoseFor0(S.frames[iw])), tp = ppPart(a), cc = M[tp.id] ? mApply(M[tp.id], tgCenter(tp).x, tgCenter(tp).y) : { x: W * 0.4, y: H * 0.6 };
    const n = await k3Stamp('aura', Math.max(i2, iw - 6), cc.x, cc.y, 0.36); if (n) stamps.push({ key: 'aura', i: iw - 6, n });
  }
  histRebase();
  // 🎥 camera: cảnh 1 đối đáp, cảnh 2 bám cả đôi, cảnh 3 đẩy vào; 🎞 mờ qua đen đầu + cuối phim
  ppSel = a;
  S.cur = 0; await drApply({ k: 'talk', all: false, beat: 1.5, quiet: true });
  const idx2 = []; for (let i = i2; i < i3; i++) idx2.push(i);
  await cfApply(idx2, 'pair:' + a + ',' + b, 'mid', 1.3);
  S.cur = i3; await drApply({ k: 'push', all: false, quiet: true });
  S.frames[0].tr = { k: 'dip', d: 0.8 }; S.frames[S.frames.length - 1].tre = { k: 'dip', d: 1 };
  S.cur = 0; histRebase();
  if (typeof buildStrip === 'function') buildStrip();
  render(); scheduleSave();
  window.K3_OUT = { ...out, wp, a, b, faces, stamps, forest: bf, lines: clips.map(x => x.c.id), rl, scenes: iA.map(i => S.frames[i].id), n: nb };
  return { a, b, frames: S.frames.length, n: nb };
}
// đo tiêu chí trên dự án K3 đang mở
function k3Check(o = {}) {
  const K = window.K3_OUT || {}, a = K.a, b = K.b, fr = S.frames, T = frameStartTimes(), secs = T[fr.length];
  const mv = k2Check({ out: K, slow: o.slow });
  const r = { mv, secs: +secs.toFixed(3) };
  // 😀 biểu cảm: số bộ 😀 khác nhau mỗi người, hình mắt đổi theo
  r.faces = {};
  for (const rid of [a, b]) { const seen = new Set(); fr.forEach(f => { const q = f.pp && f.pp[rid]; if (q && q.fs) seen.add(q.fs); }); const e = K.faces && K.faces[rid], ev = new Set(fr.map(f => (f.pp && f.pp[e && e.eyes] && f.pp[e.eyes].v) || 0)); r.faces[rid === a ? 'A' : 'B'] = { sets: seen.size, eyes: ev.size }; }
  // 🎭 thoại: mỗi câu có vai, miệng của chính người nói mở / đóng (≥ 2 hình, đổi ≥ 3 lần trong câu), bong bóng hiện suốt câu, người kia ngậm miệng
  r.lines = (K.lines || []).map(id => {
    const c = voiceClips().find(x => x.id === id); if (!c) return { ok: false };
    const st = clipStart(c, 'voice', T), len = clipLen(c, 'voice'), m = rlMouth(c), other = (K.faces[c.rid === a ? b : a] || {}).mouth, shapes = new Set();
    let bub = 0, n = 0, quiet = true, chg = 0, last = null;
    fr.forEach((f, i) => { if (!(T[i + 1] > st + 0.05 && T[i] < st + len - 0.15)) return; n++; const l = f.lip && f.lip.m, sv = l && m && l[m.id] != null ? String(l[m.id]) : null; if (sv != null) { shapes.add(sv); if (last != null && sv !== last) chg++; last = sv; } if ((f.texts || []).some(t => t.style === 'bubble' && t.ta && t.ta.id === (m && m.id))) bub++; if (l && other && l[other] && l[other] !== 0) quiet = false; });
    return { ok: !!(m && c.rid), shapes: shapes.size, chg, bubble: n ? bub / n : 0, quiet };
  });
  // 🎥 camera: key trong từng cảnh, cỡ cảnh khác nhau
  const sc = (K.scenes || []).map(id => fr.findIndex(f => f.id === id)).concat([fr.length]);
  r.cam = sc.slice(0, -1).map((s, k) => fr.slice(s, sc[k + 1]).filter(f => f.cam).length);
  r.camZ = new Set(fr.filter(f => f.cam).map(f => (+f.cam.z || 1).toFixed(1))).size;
  // 🔊 âm thanh: giọng, tiếng va chạm, nền
  const A = S.audio || {}, kit = A.kit || {};
  r.snd = { voices: voiceClips().length, sfx: (A.sfx || []).length, beds: ['amb', 'wind'].filter(k => kit.g && kit.g[k] && kit.g[k].on).length };
  // 🎋 bối cảnh: các lớp rừng trúc hiện ở mọi hình
  const ids = (K.forest && K.forest.ids) || [];
  r.forest = ids.length && fr.every(f => ids.every(id => !ppPart(id).lh && !(f.lip && f.lip.off && f.lip.off[id]))) ? ids.length : 0;
  // ⚔ hiệu ứng võ công: vệt vũ khí, hiệu ứng đóng dấu, rung
  r.trail = Object.values(K.wp || {}).filter(id => ppPart(id) && ppPart(id).wt && ppPart(id).wt.on).length;
  r.stamps = (K.stamps || []).map(s => s.key);
  r.shake = fr.filter(f => f.shake).length;
  const lp = mv.pass;
  r.pass = {
    ...Object.fromEntries(Object.entries(lp).filter(([k]) => k !== 'du')),
    bieucam: Object.values(r.faces).every(x => x.sets >= 3 && x.eyes >= 3),
    thoai: r.lines.length === 4 && r.lines.every(x => x.ok && x.shapes >= 2 && x.chg >= 3 && x.bubble >= 0.95 && x.quiet),
    camera: r.cam.length === 3 && r.cam.every(n => n > 0) && r.camZ >= 3,
    amthanh: r.snd.voices === 4 && r.snd.sfx >= 5 && r.snd.beds === 2,
    boicanh: r.forest >= 5,
    vocong: r.trail === 2 && r.stamps.includes('impact') && r.stamps.includes('clash') && r.stamps.includes('aura') && r.shake > 0,
    phim: fr.length === K3_N && Math.abs(secs - K3_SEC) < 0.05 && sc.length === 4 && !!(fr[0].tr && fr[fr.length - 1].tre),
  };
  return r;
}
const K3_CRIT = [['bieucam', 'Biểu cảm đổi theo câu thoại và trận đấu'], ['thoai', 'Lời thoại: miệng người nói nhép, bong bóng thoại, người kia ngậm'],
  ['vocong', 'Hiệu ứng võ công: vệt vũ khí, chạm kiếm, va chạm, khí công, rung'], ['camera', 'Camera: đối đáp, bám trận đấu, đẩy vào'],
  ['amthanh', 'Âm thanh: giọng, tiếng va chạm, nền rừng + gió'], ['boicanh', 'Bối cảnh rừng trúc nhiều lớp suốt phim'], ['phim', '30 giây, 3 cảnh, mờ vào / mờ ra'],
  ...K2_CRIT.filter(([k]) => k !== 'du')];
function k3Dialog() {
  if (playing) stopPlay();
  return modal({
    title: '🧪 Bài kiểm tra K3 · Phim hoàn chỉnh 30 giây',
    html: `<p class="hint">Dựng phim 30 giây (24 hình/giây, 3 cảnh) gộp biểu cảm, lời thoại, động tác, camera, âm thanh, rừng trúc và hiệu ứng võ công, trong một dự án MỚI, rồi tự đo. Giọng nói là giọng giả lập để thử nhép miệng: phim thật thì thu giọng rồi bấm 🎭 Thoại theo vai. Dự án đang mở không đổi.</p>`,
    buttons: [{ label: '🧪 Dựng và kiểm tra', value: 'go' }, { label: 'Đóng', value: null }],
  }).then(async v => {
    if (v !== 'go') return;
    const pr = progress('Đang dựng phim K3…');
    try { await k3Build(); } finally { pr.close(); }
    return k3Report(k3Check());
  });
}
function k3Report(r) {
  const row = ([k, n]) => `<tr><td>${r.pass[k] ? '✅' : '❌'}</td><td>${n}</td></tr>`;
  const det = `${r.lines.length} câu thoại · camera ${r.cam.join(' / ')} key · ${r.snd.sfx} tiếng động · hiệu ứng ${r.stamps.join(', ') || '–'} · ${r.secs.toFixed(2)} giây`;
  return modal({ title: `🧪 K3: đạt ${Object.values(r.pass).filter(Boolean).length}/${K3_CRIT.length} tiêu chí tự đo`, html: `<table class="k1Tab">${K3_CRIT.map(row).join('')}<tr><td>👀</td><td>Người dùng xem và duyệt (bấm ▶ Phát)</td></tr></table><p class="hint">${det}</p>` });
}
