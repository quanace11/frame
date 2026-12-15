/* ===== 📺 Hình trong hình: clip video như một layer (tính năng 22) =====
   Khác 🎞 dòng Video (video làm NỀN, các đoạn nối liền từ 0 s): đây là video nằm TRÊN hình vẽ, ở góc nào cũng được (vd. video phản
   ứng ở góc, nhân vật hoạt hình bình luận). `S.pip = {srcs: [{id, name, type, buf, dur, w, h}], clips: [{id, s, frameId, dt, off, len,
   sp, vol, x, y, w, r, rad, bd}]}`: chỗ trên dòng thời gian giống đoạn âm thanh (ghim vào frame `frameId` + `dt`, `clipStart`), `off`/
   `len` = giây trong file, `sp` = tốc độ (0,5 / 1 / 2: đoạn dài len/sp giây trên phim), `x/y` = tâm trong khung, `w` = bề ngang (cao
   theo tỉ lệ file), `r` = độ xoay, `rad` = bo góc (tỉ lệ cạnh ngắn), `bd` = viền ('' / 'w' trắng / 'k' đen). Bản 1: mỗi lúc chỉ HIỆN
   1 đoạn (đoạn đầu tiên đang chạy, `pipAt`), để tablet không phải giải mã 2 video cùng lúc.
   Sửa trên dòng 📺 của 🎚 (kéo giữa = dời, kéo mép = cắt, ✂ 🔗 ⧉ 🗑, Tốc độ, Tắt tiếng, Bo góc, Viền) và trên khung: đoạn đang chọn
   ở 🎚 có khung 4 chấm + nút xoay (`pipHit`/`pipStart`/`pipMove`/`pipEnd`, action `pipmove`/`pipsize`/`piprot`). Mọi thay đổi chỉ sửa
   `S.pip` rồi `scheduleSave()` → undo tự động (`pipCopy` trong `histSnap`). Vẽ: `pipDraw` trong `drawFrameFx0` (ngoài camera, dưới
   chữ: ▶ Phát, ⚡ Xuất nhanh `pipSeekAt`, quay thường `pipPlayTick`) và trên khung sửa (`pipDrawEdit`). Tiếng: `scheduleAudio` (đổi
   tốc độ bằng `playbackRate`). Lưu: blob `m:pv<id>`. ===== */
const PIP_SPEEDS = [0.5, 1, 2], PIP_MAX_MB = 200;
const PIP_RADS = [[0, '▭ Góc vuông'], [0.08, '▢ Bo góc'], [0.5, '◯ Tròn']];
const PIP_BDS = [['', 'Không viền'], ['w', '⬜ Viền trắng'], ['k', '⬛ Viền đen']];
const PIP = { els: new Map(), play: null };
const pipOn = () => !!(S.pip && S.pip.clips && S.pip.clips.length);
const pipSrc = id => S.pip && (S.pip.srcs || []).find(s => s.id === id);
function pipCopy(P) { return P ? { srcs: P.srcs.map(s => ({ ...s })), clips: P.clips.map(c => ({ ...c })) } : null; }
const pipSp = c => c.sp || 1;
// seconds of the file this piece plays, and how long it lasts on the film
function pipFileLen(c) { const s = pipSrc(c.s), sd = s && s.dur ? s.dur : Infinity; return Math.max(0.05, Math.min(c.len ?? sd, sd - (c.off || 0))); }
const pipLen = c => pipFileLen(c) / pipSp(c);
function pipList(T) { if (!pipOn()) return []; T = T || frameStartTimes(); return S.pip.clips.map(c => ({ c, st: clipStart(c, 'pip', T), len: pipLen(c) })).filter(o => o.st != null); }
// the piece shown at film time t (only one at a time) + where its file is
function pipAt(t, T) { for (const o of pipList(T)) if (t >= o.st - 1e-6 && t < o.st + o.len - 1e-6) return { ...o, src: (o.c.off || 0) + (t - o.st) * pipSp(o.c) }; return null; }
const pipHasAudio = () => pipOn() && S.pip.clips.some(c => (c.vol ?? 1) > 0.001);
function pipH(c) { const s = pipSrc(c.s); return c.w * (s && s.w && s.h ? s.h / s.w : 9 / 16); }
/* --- hidden <video> per file, always muted (the sound is scheduled by scheduleAudio) --- */
function pipSetup() {
  const want = new Map((pipOn() ? S.pip.srcs : []).filter(s => s.buf).map(s => [s.id, s]));
  for (const [id, e] of PIP.els) if (!want.has(id) || want.get(id).buf !== e.buf) { e.el.pause(); e.el.remove(); URL.revokeObjectURL(e.url); PIP.els.delete(id); }
  for (const [id, s] of want) if (!PIP.els.has(id)) {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    v.style.cssText = 'position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0';
    const e = { el: v, url: URL.createObjectURL(new Blob([s.buf], { type: s.type || 'video/mp4' })), ready: false, buf: s.buf };
    v.addEventListener('loadeddata', () => { e.ready = true; if (!s.dur && isFinite(v.duration)) s.dur = v.duration; if (!s.w) { s.w = v.videoWidth; s.h = v.videoHeight; } requestRender(); });
    v.addEventListener('seeked', () => requestRender());
    v.addEventListener('loadedmetadata', () => { if (v.readyState < 2) v.play().then(() => v.pause()).catch(() => {}); }, { once: true });
    v.src = e.url; document.body.append(v); PIP.els.set(id, e);
  }
}
function pipElAt(at) { const e = at && PIP.els.get(at.c.s); return e && e.ready ? e.el : null; }
// editing: show the picture at the red playhead (seek once, the 'seeked' event redraws)
function pipShowAt(t) {
  const at = pipAt(t), v = pipElAt(at); if (!v) return at;
  if (!v.paused) v.pause();
  if (!v.seeking && Math.abs(v.currentTime - at.src) > 0.03) { try { v.currentTime = at.src; } catch (e) { softFail('pip:48', e); } }
  return at;
}
function pipPlayTick(t, rate = 1) {
  const at = pipAt(t), v = pipElAt(at);
  if (PIP.play && PIP.play !== v) PIP.play.pause();
  PIP.play = v; if (!v) return;
  const r = rate * pipSp(at.c);
  if (Math.abs(v.currentTime - at.src) > 0.3) { try { v.currentTime = at.src; } catch (e) { softFail('pip:56', e); } }
  if (v.playbackRate !== r) v.playbackRate = r;
  if (v.paused) v.play().catch(() => {});
}
function pipPauseAll() { for (const e of PIP.els.values()) { try { e.el.pause(); e.el.playbackRate = 1; } catch (err) { softFail('pip:60', err); } } PIP.play = null; }
// exact picture for export
async function pipSeekAt(t) {
  const at = pipAt(t), v = pipElAt(at); if (!v) return;
  if (!v.paused) v.pause();
  if (Math.abs(v.currentTime - at.src) > 0.004) await vfSeek(v, at.src);
}
/* --- drawing --- */
function pipPath(ctx, w, h, rad) {
  const r = Math.min(w, h) * Math.min(0.5, rad || 0);
  ctx.beginPath(); if (r > 0.5 && ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, r); else ctx.rect(-w / 2, -h / 2, w, h);
}
function pipDrawClip(ctx, c, v) {
  const w = c.w, h = pipH(c);
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate((c.r || 0) * DEG);
  ctx.save(); pipPath(ctx, w, h, c.rad); ctx.clip();
  if (v && v.videoWidth) { const k = Math.max(w / v.videoWidth, h / v.videoHeight); ctx.drawImage(v, -v.videoWidth * k / 2, -v.videoHeight * k / 2, v.videoWidth * k, v.videoHeight * k); }
  else { ctx.fillStyle = '#2a2d36'; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = '#9aa0b4'; ctx.font = `${Math.round(Math.min(w, h) * 0.25)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🎬', 0, 0); }
  ctx.restore();
  if (c.bd) { pipPath(ctx, w, h, c.rad); ctx.lineWidth = Math.max(4, Math.min(w, h) * 0.025); ctx.strokeStyle = c.bd === 'k' ? '#111' : '#fff'; ctx.stroke(); }
  ctx.restore();
}
// films (▶ Phát, export): the piece at film time tsec
function pipDraw(ctx, tsec) { if (!pipOn() || tsec == null) return; const at = pipAt(tsec); if (at) pipDrawClip(ctx, at.c, pipElAt(at)); }
const pipSel = () => { const c = atlSel && pipOn() && S.pip.clips.find(x => x.id === atlSel); return c || null; };
// editing screen: the piece at the red playhead; the selected one gets its box (4 corners = size, knob = turn)
function pipDrawEdit(ctx, px) {
  if (!pipOn()) return; const at = pipShowAt(atlPh());
  if (at) pipDrawClip(ctx, at.c, pipElAt(at));
  const c = pipSel(); if (!c || !at || at.c !== c) return;
  const w = c.w, h = pipH(c);
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate((c.r || 0) * DEG);
  ctx.setLineDash([8 * px, 6 * px]); ctx.lineWidth = 2 * px; ctx.strokeStyle = '#7d6bff'; ctx.strokeRect(-w / 2, -h / 2, w, h); ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(0, -h / 2 - 34 * px); ctx.stroke();
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillStyle = '#fff'; ctx.fillRect(sx * w / 2 - 7 * px, sy * h / 2 - 7 * px, 14 * px, 14 * px); ctx.strokeRect(sx * w / 2 - 7 * px, sy * h / 2 - 7 * px, 14 * px, 14 * px); }
  ctx.beginPath(); ctx.arc(0, -h / 2 - 34 * px, 9 * px, 0, Math.PI * 2); ctx.fillStyle = '#7d6bff'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.restore();
}
/* --- dragging on the frame (only the piece selected on 🎚, at the red playhead) --- */
function pipLocal(c, p) { const a = -(c.r || 0) * DEG, dx = p.x - c.x, dy = p.y - c.y; return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) }; }
function pipHit(p) {
  const c = pipSel(); if (!c) return null; const at = pipAt(atlPh()); if (!at || at.c !== c) return null;
  const q = pipLocal(c, p), w = c.w, h = pipH(c), tol = 26 * DPR / vs;
  if (Math.hypot(q.x, q.y + h / 2 + 34 * DPR / vs) <= tol) return 'rot';
  if ([[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([sx, sy]) => Math.hypot(q.x - sx * w / 2, q.y - sy * h / 2) <= tol)) return 'size';
  if (Math.abs(q.x) <= w / 2 && Math.abs(q.y) <= h / 2) return 'move';
  return null;
}
function pipStart(p, base) {
  const k = pipHit(p); if (!k) return false; const c = pipSel();
  action = { ...base, kind: 'pip' + k, c, p0: p, c0: { x: c.x, y: c.y, w: c.w, r: c.r || 0 } }; return true;
}
function pipMove(p) {
  const a = action, c = a.c, c0 = a.c0;
  if (a.kind === 'pipmove') { c.x = Math.round(c0.x + p.x - a.p0.x); c.y = Math.round(c0.y + p.y - a.p0.y); }
  else if (a.kind === 'pipsize') { const d0 = Math.max(1, Math.hypot(a.p0.x - c0.x, a.p0.y - c0.y)), d = Math.hypot(p.x - c0.x, p.y - c0.y); c.w = Math.round(clamp(c0.w * d / d0, 60, W * 2)); }
  else { let r = Math.atan2(p.y - c0.y, p.x - c0.x) / DEG + 90; r = ((r + 180) % 360 + 360) % 360 - 180; if (Math.abs(r) < 4) r = 0; c.r = Math.round(r); if (!c.r) delete c.r; }
  requestRender();
}
function pipEnd() { action = null; scheduleSave(); atlDraw(); }
/* --- adding a video file --- */
async function pipAddFile(file) {
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating(); histFlush();
  if (file.size > PIP_MAX_MB * 1e6) { toast(`Video quá lớn (tối đa ${PIP_MAX_MB} MB): hãy cắt ngắn hoặc giảm chất lượng`, 4000); return; }
  const pm = progress('Đang nạp video…'); let buf, v, url;
  try { buf = await file.arrayBuffer(); url = URL.createObjectURL(new Blob([buf], { type: file.type || 'video/mp4' })); v = await vfOpenVideo(url); }
  catch (e) { pm.close(); if (url) URL.revokeObjectURL(url); toast('Không mở được video này (thử file MP4)', 4000); return; }
  const dur = v.duration || 0, vw = v.videoWidth || 16, vh = v.videoHeight || 9; v.remove(); URL.revokeObjectURL(url); pm.close();
  if (!(dur > 0)) { toast('Video không có độ dài: thử file khác', 4000); return; }
  S.pip = S.pip || { srcs: [], clips: [] };
  const src = { id: newId(), name: file.name.slice(0, 60), type: file.type || 'video/mp4', buf, dur, w: vw, h: vh };
  const w = Math.round(W * 0.45), h = w * vh / vw;
  const c = { id: newId(), s: src.id, off: 0, len: Math.round(dur * 1000) / 1000, vol: 1, x: Math.round(W - w / 2 - W * 0.05), y: Math.round(h / 2 + H * 0.12), w, rad: 0.08, bd: 'w' };
  clipSetStart(c, 'pip', atlPh());
  S.pip.srcs.push(src); S.pip.clips.push(c); pipSetup();
  atlSel = c.id; if (!atlOpen()) atlShow(true); else atlDraw();
  scheduleSave(); requestRender();
  toast('📺 Đã thêm video ở góc khung. Kéo khung để dời, kéo góc để to nhỏ, nút tròn để xoay. Trên dòng 📺: kéo mép = cắt, chọn tốc độ', 6000);
}
function pipPick() { const i = document.createElement('input'); i.type = 'file'; i.accept = 'video/*'; i.onchange = () => { if (i.files[0]) pipAddFile(i.files[0]); }; i.click(); }
// after an edit on 🎚: drop files nothing uses, update the players
function pipAfterEdit() {
  if (!S.pip) return;
  if (!S.pip.clips.length) S.pip = null; else { const used = new Set(S.pip.clips.map(c => c.s)); S.pip.srcs = S.pip.srcs.filter(s => used.has(s.id)); }
  pipSetup(); requestRender();
}
/* --- 🎚 row: trim with the speed, split, join --- */
function pipDragMove(g, c, dt) {
  const sp = pipSp(c), T = atlLay.T;
  if (g.mode === 'm') { let t = Math.max(0, g.st0 + dt); const s1 = atlSnapT(t, c); if (s1.d < Infinity) t = s1.t; clipSetStart(c, 'pip', Math.max(0, t), T); }
  else if (g.mode === 'l') {
    let ns = g.st0 + dt; const s = atlSnapT(ns, c); if (s.d < Infinity) ns = s.t;
    ns = clamp(ns, Math.max(0, g.st0 - g.off0 / sp), g.st0 + g.len0 - 0.1); const k = ns - g.st0;
    c.off = Math.round((g.off0 + k * sp) * 1000) / 1000; c.len = Math.round((g.len0 - k) * sp * 1000) / 1000; clipSetStart(c, 'pip', ns, T);
  } else {
    const s = atlSnapT(g.st0 + g.len0 + dt, c); let ne = s.d < Infinity ? s.t : g.st0 + g.len0 + dt;
    const maxLen = g.sd != null ? (g.sd - g.off0) / sp : Infinity; ne = clamp(ne, g.st0 + 0.1, g.st0 + maxLen);
    c.len = Math.round((ne - g.st0) * sp * 1000) / 1000;
  }
}
function pipSplit(o, ph, T) {
  const k = ph - o.st, sp = pipSp(o.c), b = { ...o.c, id: newId() };
  b.off = Math.round(((o.c.off || 0) + k * sp) * 1000) / 1000; b.len = Math.round((o.len - k) * sp * 1000) / 1000;
  o.c.len = Math.round(k * sp * 1000) / 1000; clipSetStart(b, 'pip', ph, T); S.pip.clips.push(b); return b;
}
function pipJoin(o, nx) {
  const sp = pipSp(o.c);
  if (nx.c.s === o.c.s && pipSp(nx.c) === sp && Math.abs(nx.st - (o.st + o.len)) < 0.03 && Math.abs((nx.c.off || 0) - ((o.c.off || 0) + pipFileLen(o.c))) < 0.05) {
    o.c.len = Math.round((pipFileLen(o.c) + pipFileLen(nx.c)) * 1000) / 1000; S.pip.clips = S.pip.clips.filter(x => x !== nx.c); return true;
  }
  return false;
}
// toolbar of 🎚 when a 📺 piece is selected: speed, rounded corners, border
function pipBarSync(o) {
  const on = !!(o && o.kind === 'pip');
  if (on !== PIP.selOn || (on && o.c.id !== PIP.selId)) { PIP.selOn = on; PIP.selId = on ? o.c.id : null; requestRender(); }   // the box on the frame
  for (const id of ['atlPipSp', 'atlPipRad', 'atlPipBd']) { const el = document.getElementById(id); if (el) el.hidden = !on; }
  if (!on) return;
  document.getElementById('atlPipSp').value = String(pipSp(o.c));
  document.getElementById('atlPipRad').value = String(o.c.rad || 0);
  document.getElementById('atlPipBd').value = o.c.bd || '';
}
{
  const fill = (id, list, fmt) => { const s = document.getElementById(id); s.innerHTML = list.map(([v, n]) => `<option value="${v}">${fmt ? fmt(v, n) : n}</option>`).join(''); return s; };
  const set = (id, fn, msg) => document.getElementById(id).addEventListener('change', e => { const o = atlSel && atlFind(atlSel); if (!o || o.kind !== 'pip') return; fn(o, e.target.value); atlChanged(msg); requestRender(); });
  fill('atlPipSp', PIP_SPEEDS.map(v => [v, v + '×']), (v, n) => '⏩ Tốc độ ' + n);
  fill('atlPipRad', PIP_RADS); fill('atlPipBd', PIP_BDS);
  set('atlPipSp', (o, v) => {   // the piece keeps its start; it plays the same part of the file, faster or slower
    const fl = pipFileLen(o.c); o.c.sp = +v; if (o.c.sp === 1) delete o.c.sp; if (o.c.len == null) o.c.len = Math.round(fl * 1000) / 1000;
  }, '');
  set('atlPipRad', (o, v) => { o.c.rad = +v; if (!o.c.rad) delete o.c.rad; }, '');
  set('atlPipBd', (o, v) => { if (v) o.c.bd = v; else delete o.c.bd; }, '');
  document.getElementById('atlAddPip').addEventListener('click', pipPick);
}
