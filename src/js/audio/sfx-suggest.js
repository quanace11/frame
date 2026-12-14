/* ===== 🔊 Gợi ý tiếng động theo chuyển động =====
   Nút `#atlSuggest` trên 🎚: quét phim, mỗi nguồn sự kiện là 1 hàm trong `SG_SRC` trả về `[{i (frame), dt (giây trong frame), kind (SFX), why}]`
   (thêm nguồn = thêm 1 hàm): 🦶 bàn chân chạm đất (`sgSteps`: đầu mút ống chân của mỗi nhân vật đi xuống tới mặt đất = chân thấp nhất,
   frame trước còn nhấc lên), ⚽ bóng sút/nảy (`sgBall`: đoạn 🔥 `f.fire`, đầu đoạn = sút, bóng đang rơi rồi bật lên = nảy), 🎞 chuyển cảnh
   không có tiếng riêng (`sgTrans`), ✨ chữ bật ra (`sgText`), 💥 camera rung / cú zoom có `hit` (`sgShake`). Gợi ý = ô mờ nét đứt trên dòng
   🔊 Tiếng động (`SG.list`, chỉ trong bộ nhớ, KHÔNG phát, KHÔNG lưu): `atlClips` thêm chúng (`sgClips`, `ghost: 1`), `atlDraw` vẽ bằng
   `sgDrawOne`, chạm = nghe thử + chọn (thanh `#sgBar`: ✓ Giữ / ✕ Bỏ), vuốt lên/xuống = bỏ. ✓ Nhận tất cả (`sgAccept`) = clip SFX thường
   `{frameId, dt, kind, vol}` trong 1 bước undo (`sfxadd`). Không tự thêm gì khi chưa bấm nhận; chỗ đã có tiếng động gần đó (0,15 s) thì không gợi ý, 2 gợi ý cùng loại sát nhau chỉ giữ 1. */
const SG = { list: [], sel: null, drag: null };
const SG_SRC = [sgSteps, sgBall, sgTrans, sgText, sgShake];
const SG_WHY = { step: '🦶 Bước chân', kick: '⚽ Sút bóng', bonk: '⚽ Bóng nảy', whoosh: '🎞 Chuyển cảnh', pop: '✨ Chữ bật ra', boing: '✨ Chữ rơi nảy', bang: '💥 Camera rung' };
// 🦶 a foot touches the ground: the lower end of a shin comes down to the lowest foot of that character, after being lifted
function sgSteps() {
  if (!S.pp || !S.pp.parts.length) return [];
  const out = [];
  for (const r of ppRoots()) {
    const shins = S.pp.parts.filter(p => (p.role === 'shinL' || p.role === 'shinR') && ppCharOf(p) === r.id);
    if (!shins.length) continue;
    const thigh = id => S.pp.parts.find(p => p.id === id);
    const legLen = shins.reduce((m, s) => { const t = ppTipOf(s), up = s.parent && thigh(s.parent); return Math.max(m, Math.hypot(t.x - s.px, t.y - s.py) + (up ? Math.hypot(s.px - up.px, s.py - up.py) : 0)); }, 1);
    const ys = S.frames.map(f => { const P = ppPoseFor0(f); if (!P || (P[r.id] && P[r.id].h) || (f.lip && f.lip.off && f.lip.off[r.id]) || r.lh) return null; const M = ppMats(P); return shins.map(s => { const t = ppTipOf(s); return M[s.id] ? mApply(M[s.id], t.x, t.y) : null; }); });
    const lift = legLen * 0.02, near = legLen * 0.01;
    for (let i = 1; i < ys.length; i++) {
      const a = ys[i - 1], b = ys[i]; if (!a || !b) continue;
      const g0 = Math.max(...a.filter(Boolean).map(q => q.y)), g1 = Math.max(...b.filter(Boolean).map(q => q.y));
      b.forEach((q, k) => { const p = a[k]; if (!q || !p) return; if (g0 - p.y > lift && g1 - q.y < near && q.y - p.y > lift * 0.5) out.push({ i, dt: 0, kind: 'step' }); });
    }
  }
  return out;
}
// ⚽ 🔥 ball runs: the first frame = a kick, falling then rising = a bounce
function sgBall() {
  const out = [];
  S.frames.forEach((f, i) => {
    const g = f.fire; if (!g) return;
    const p = i > 0 && S.frames[i - 1].fire && S.frames[i - 1].fire.id === g.id ? S.frames[i - 1].fire : null;
    if (!p) { out.push({ i, dt: 0, kind: 'kick' }); return; }
    const n = S.frames[i + 1] && S.frames[i + 1].fire && S.frames[i + 1].fire.id === g.id ? S.frames[i + 1].fire : null;
    if (n && g.y - p.y > 2 && n.y - g.y < -2) out.push({ i, dt: 0, kind: 'bonk' });
  });
  return out;
}
// 🎞 transitions without a sound of their own: a whoosh a little before the cut
function sgTrans() {
  const out = [];
  S.frames.forEach((f, i) => {
    if (f.tr && !f.tr.snd && i > 0) out.push({ i, dt: -Math.min(0.25, (S.frames[i - 1].dur || 100) / 1000), kind: 'whoosh' });
    if (f.tre && !f.tre.snd && i < S.frames.length - 1) out.push({ i: i + 1, dt: -Math.min(0.25, (f.dur || 100) / 1000), kind: 'whoosh' });
  });
  return out;
}
// ✨ a text that pops / drops in, at the start of its run
function sgText() {
  const out = [];
  S.frames.forEach((f, i) => (f.texts || []).forEach(t => {
    if (!t.an || !['pop', 'drop', 'zoom', 'spin'].includes(t.an)) return;
    const prev = i > 0 && (S.frames[i - 1].texts || []).some(x => x.id === t.id); if (prev) return;
    out.push({ i, dt: t.an === 'drop' ? 0.25 : 0, kind: t.an === 'drop' ? 'boing' : 'pop' });
  }));
  return out;
}
// 💥 the camera starts shaking / a zoom lands with a hit
function sgShake() {
  const out = [];
  S.frames.forEach((f, i) => {
    if ((f.shake || 0) > 0 && !(i > 0 && (S.frames[i - 1].shake || 0) > 0)) out.push({ i, dt: 0, kind: 'bang' });
    else if (f.cam && f.cam.hit) out.push({ i, dt: 0, kind: 'bang' });
  });
  return out;
}
// scan the film: suggestions in time order, none close to a sound that is already there or to another suggestion
function sgScan() {
  const T = frameStartTimes(), have = (S.audio && S.audio.sfx || []).map(c => clipStart(c, 'sfx', T)).filter(t => t != null), out = [];
  for (const fn of SG_SRC) {
    let L = []; try { L = fn() || []; } catch (e) { console.error(e); }
    for (const s of L) {
      const f = S.frames[s.i]; if (!f || !SFX[s.kind]) continue;
      const t = Math.max(0, T[s.i] + (s.dt || 0));
      if (have.some(h => Math.abs(h - t) < 0.15) || out.some(o => o.kind === s.kind && Math.abs(o.t - t) < 0.08)) continue;
      out.push({ id: newId(), frameId: f.id, dt: s.dt || 0, kind: s.kind, vol: s.kind === 'step' ? 0.5 : 0.9, t, why: SG_WHY[s.kind] || SFX[s.kind].label });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
function sgClips(out) { SG.list = SG.list.filter(g => S.frames.some(f => f.id === g.frameId)); for (const g of SG.list) out.push({ c: g, kind: 'sfx', ghost: 1, name: g.why, col: '#9aa6c4' }); }
function sgDrawOne(x, o, a, b, y, hh) {
  const sel = SG.sel === o.c.id;
  x.save(); x.globalAlpha = sel ? 0.95 : 0.6;
  x.fillStyle = sel ? '#9aa6c455' : '#9aa6c422'; x.beginPath(); x.roundRect ? x.roundRect(a, y, Math.max(3, b - a), hh, 6) : x.rect(a, y, b - a, hh); x.fill();
  x.setLineDash([4, 3]); x.lineWidth = sel ? 2 : 1; x.strokeStyle = sel ? '#fff' : '#9aa6c4'; x.stroke(); x.setLineDash([]);
  x.fillStyle = '#e6e9f2'; x.font = '10px system-ui,sans-serif'; x.textBaseline = 'top'; x.fillText('💡 ' + o.name, Math.max(a, 0) + 4, y + 3);
  x.restore();
}
function sgSync() {
  const bar = document.getElementById('sgBar'); if (!bar) return;
  bar.hidden = !SG.list.length;
  const g = SG.list.find(q => q.id === SG.sel);
  document.getElementById('sgInfo').textContent = g ? `${g.why} · frame ${S.frames.findIndex(f => f.id === g.frameId) + 1}` : `💡 ${SG.list.length} gợi ý: chạm để nghe thử, vuốt lên/xuống để bỏ`;
  document.getElementById('sgKeep').hidden = !g; document.getElementById('sgDrop').hidden = !g;
}
async function sgRun() {
  if (!atlOpen()) atlShow(true);
  SG.list = sgScan(); SG.sel = null; atlDraw(); sgSync();
  toast(SG.list.length ? `💡 ${SG.list.length} gợi ý tiếng động (ô mờ trên dòng 🔊). Chạm để nghe thử, ✓ Nhận tất cả để giữ` : 'Không tìm thấy chỗ nào cần thêm tiếng động', 3500);
}
function sgDropOne(id) { SG.list = SG.list.filter(g => g.id !== id); if (SG.sel === id) SG.sel = null; atlDraw(); sgSync(); }
// keep: the suggestions become ordinary sound clips (one undo step)
function sgAccept(ids) {
  const keep = SG.list.filter(g => !ids || ids.includes(g.id)); if (!keep.length) return 0;
  const add = keep.map(g => ({ id: newId(), frameId: g.frameId, dt: g.dt || undefined, kind: g.kind, vol: g.vol }));
  add.forEach(c => { if (!c.dt) delete c.dt; });
  S.audio = S.audio || {}; S.audio.sfx = S.audio.sfx || []; S.audio.sfx.push(...add);
  pushEntry({ t: targetOf(curFrame()), sfxadd: add, bytes: 200 });
  SG.list = SG.list.filter(g => !keep.includes(g)); SG.sel = null;
  fxSyncBar(); updateWaves(); scheduleSave(); atlDraw(); sgSync();
  return add.length;
}
// pointer on a suggestion (from the 🎚 canvas): tap = listen + select, swipe up/down = drop
function sgDown(e, o) { SG.drag = { id: o.c.id, x0: e.clientX, y0: e.clientY, pid: e.pointerId }; }
function sgUp(e) {
  const g = SG.drag; SG.drag = null; if (!g) return;
  const dy = e.clientY - g.y0, dx = e.clientX - g.x0;
  if (Math.abs(dy) > 18 && Math.abs(dy) > Math.abs(dx)) { sgDropOne(g.id); toast('Đã bỏ gợi ý'); return; }
  const s = SG.list.find(q => q.id === g.id); if (!s) return;
  SG.sel = s.id; sfxPreview(s.kind); atlDraw(); sgSync();
}
$('#atlSuggest').addEventListener('click', () => sgRun());
$('#sgAll').addEventListener('click', () => { const n = sgAccept(); if (n) toast(`Đã thêm ${n} tiếng động — ↶ để bỏ`, 2500); });
$('#sgNone').addEventListener('click', () => { SG.list = []; SG.sel = null; atlDraw(); sgSync(); });
$('#sgKeep').addEventListener('click', () => { if (SG.sel && sgAccept([SG.sel])) toast('Đã giữ tiếng động này'); });
$('#sgDrop').addEventListener('click', () => { if (SG.sel) sgDropOne(SG.sel); });
