/* ===== 🔁 Vòng lặp hoàn hảo (roadmap 39) =====
   Shorts tự phát lại từ đầu: nếu frame cuối nối mượt vào frame đầu thì người xem coi lâu hơn.
   lpDialog (Menu → Xuất → 🔁 Vòng lặp hoàn hảo): lpDiff() đo chỗ lệch giữa cuối và đầu phim (nhân vật: dời / xoay; camera),
   ảnh xem trước = frame cuối (như sau khi khớp) đè mờ frame đầu, nút 🔁 Xem nối vòng = pfPhone({seam}) (preflight.js),
   ✓ Làm khớp = lpMatch(o) trong 1 bước undo (ppSnapStep): tư thế + chỗ đứng (lip.mv) của mọi nhân vật ở frame đầu chép vào
   frame cuối (keyframe của layer, các frame giữa tự chuyển về), camera frame cuối = camera đầu phim,
   🥁 kết thúc đúng nhịp: frame cuối dài thêm / bớt cho phim dừng ở nhịp nhạc gần nhất (ưu tiên đầu ô nhịp 4 phách: lpBeat). */
const LP_SECS = [0.5, 1, 2];
const lpOpt = () => (S.lpOpt = { sec: 1, pose: true, cam: true, beat: true, ...(S.lpOpt || {}) });
// the pose (with path offset) a character really has on frame f
const lpPose = f => ppPoseFor0(f) || {};
function lpDiff() {
  const n = S.frames.length, out = []; if (n < 2) return out;
  const a = S.frames[0], b = S.frames[n - 1], A = lpPose(a), B = lpPose(b);
  for (const r of ppRoots()) {
    if (r.lh) continue;
    const ids = S.pp.parts.filter(p => (ppCharOf(p) || p.id) === r.id).map(p => p.id);
    const qa = A[r.id] || {}, qb = B[r.id] || {};
    const pa = ppRootPos(a, r.id), pb = ppRootPos(b, r.id), d = Math.hypot(pa.x - pb.x, pa.y - pb.y);
    let rot = 0; for (const id of ids) { const x = (A[id] || {}).r || 0, y = (B[id] || {}).r || 0; let e = Math.abs(x - y) % 360; if (e > 180) e = 360 - e; rot = Math.max(rot, e); }
    const sc = Math.abs((qa.sx ?? 1) - (qb.sx ?? 1)) + Math.abs((qa.sy ?? 1) - (qb.sy ?? 1));
    const hid = !!(qa.h) !== !!(qb.h) || !!(a.lip && a.lip.off && a.lip.off[r.id]) !== !!(b.lip && b.lip.off && b.lip.off[r.id]);
    out.push({ k: 'pp', id: r.id, name: r.lname || ppCharLabel(r), d, rot, sc, hid, ok: d < 6 && rot < 4 && sc < 0.03 && !hid });
  }
  const ca = camAt(0, 0), cb = camAt(n - 1, Math.max(0, (b.dur || 100) / 1000 - 0.001));
  const cd = Math.hypot(ca.x - cb.x, ca.y - cb.y), cz = Math.abs(ca.z - cb.z);
  if (S.frames.some(f => f.cam) || cd > 1 || cz > 0.01) out.push({ k: 'cam', name: 'Camera', d: cd, z0: ca.z, z1: cb.z, ok: cd < 6 && cz < 0.02 });
  return out;
}
const ppCharLabel = r => { const i = ppRoots().indexOf(r); return 'Nhân vật ' + (i + 1); };
// 🥁 where the film should end: the beat nearest to the end now (a bar start = every 4 beats, if one is within 1 beat)
function lpBeat() {
  const bt = S.audio && S.audio.music ? musicBeats() : null, n = S.frames.length; if (!bt || n < 1) return null;
  const T = frameStartTimes(), end = T[n], min = T[n - 1] + 0.04;
  const g = beatGrid(bt, false, end + 2).filter(t => t >= min); if (!g.length) return null;
  const near = arr => arr.reduce((m, t) => Math.abs(t - end) < Math.abs(m - end) ? t : m, arr[0]);
  const t0 = bt.times[0] || 0, bars = g.filter(t => Math.abs(((t - t0) / bt.period) % 4) < 0.05 || Math.abs(((t - t0) / bt.period) % 4 - 4) < 0.05);
  const b1 = near(g), b4 = bars.length ? near(bars) : null;
  const t = b4 != null && Math.abs(b4 - end) <= bt.period + 1e-3 ? b4 : b1;
  return { t, bar: t === b4, bpm: bt.bpm, end, dur: Math.max(40, Math.round((t - T[n - 1]) * 1000)), ok: Math.abs(t - end) < 0.02 };
}
// what ✓ Làm khớp changes on the LAST frame (no retween, no undo: lpMatch wraps it)
function lpApplyLast(o) {
  const n = S.frames.length, a = S.frames[0], b = S.frames[n - 1];
  if (o.pose && S.pp) {
    for (const r of ppRoots()) {
      ppSetCharPose(b, r.id, a.pp || {});
      const mv = a.lip && a.lip.mv && a.lip.mv[r.id], had = b.lip && b.lip.mv && b.lip.mv[r.id];
      if (mv || had) { b.lip = { ...(b.lip || {}) }; const m = { ...(b.lip.mv || {}) }; if (mv) m[r.id] = { ...mv }; else delete m[r.id]; b.lip.mv = m; }
    }
  }
  if (o.cam && S.frames.some(f => f.cam)) { const c = camAt(0, 0); b.cam = { z: c.z, x: c.x, y: c.y }; }
  if (o.beat) { const B = lpBeat(); if (B && !B.ok) b.dur = B.dur; }
  b.ver++;
}
async function lpMatch(o = lpOpt()) {
  if (S.frames.length < 2) return;
  await ppSnapStep(() => { lpApplyLast(o); });
  updateFrameUI(); requestRender();
}
// preview: last frame (as after ✓ Làm khớp when `after`) with the first frame on top at 40 %
async function lpPreview(cv, after, o) {
  const n = S.frames.length; if (n < 2) return;
  const b = S.frames[n - 1], keep = { pp: b.pp, ppK: b.ppK, ppKey: b.ppKey, lip: b.lip, cam: b.cam, dur: b.dur, ver: b.ver };
  const base = document.createElement('canvas'); base.width = W; base.height = H;
  const big = document.createElement('canvas'); big.width = W; big.height = H; const x = big.getContext('2d');
  const one = document.createElement('canvas'); one.width = W; one.height = H;
  try {
    if (after) lpApplyLast({ ...o, beat: false });
    await renderFinalFrame(x, n - 1, base, Math.max(0, (b.dur || 100) / 1000 - 0.001));
  } finally { Object.assign(b, keep); if (!keep.ppK) delete b.ppK; if (keep.cam === undefined) delete b.cam; }
  await renderFinalFrame(one.getContext('2d'), 0, base, 0);
  x.globalAlpha = 0.4; x.drawImage(one, 0, 0); x.globalAlpha = 1;
  const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(big, 0, 0, cv.width, cv.height);
}
function lpRowsHtml(list, B) {
  const row = (ok, text) => `<div class="lpR ${ok ? 'ok' : 'bad'}">${ok ? '✓' : '•'} ${text}</div>`;
  const rows = list.map(d => d.k === 'cam'
    ? row(d.ok, d.ok ? 'Camera: cuối giống đầu' : `Camera: cuối ${pfSec(+d.z1.toFixed(1)).replace(' giây', '')}× / đầu ${pfSec(+d.z0.toFixed(1)).replace(' giây', '')}×${d.d >= 6 ? `, lệch ${Math.round(d.d)} px` : ''}`)
    : row(d.ok, d.ok ? `${escHtml(d.name)}: cuối giống đầu` : `${escHtml(d.name)}: ${[d.d >= 6 ? `lệch ${Math.round(d.d)} px` : '', d.rot >= 4 ? `xoay khác ${Math.round(d.rot)}°` : '', d.sc >= 0.03 ? 'cỡ khác' : '', d.hid ? 'ẩn/hiện khác' : ''].filter(Boolean).join(', ')}`));
  if (B) rows.push(row(B.ok, B.ok ? `Phim dừng đúng nhịp nhạc (${pfSec(+B.end.toFixed(2))})` : `Nhạc ${Math.round(B.bpm)} nhịp/phút: phim dài ${pfSec(+B.end.toFixed(2))}, nên dừng ở ${pfSec(+B.t.toFixed(2))}${B.bar ? ' (đầu ô nhịp)' : ''}`));
  if (!rows.length) rows.push('<div class="lpR ok">✓ Không có nhân vật hay camera để khớp. Xem nối vòng để kiểm tra hình vẽ.</div>');
  return rows.join('');
}
async function lpDialog() {
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating();
  if (S.frames.length < 2) { toast('Cần ít nhất 2 frame để nối vòng', 2000); return; }
  await fontsReady();
  const o = lpOpt(), list = lpDiff(), B = lpBeat(), hasPP = list.some(d => d.k === 'pp'), hasCam = list.some(d => d.k === 'cam');
  const ch = (k, on, label, dis) => `<label class="chk lpChk"${dis ? ' hidden' : ''}><input type="checkbox" data-lpo="${k}"${on ? ' checked' : ''}> ${label}</label>`;
  const pw = 150, phh = Math.round(pw * H / W);
  const v = await modal({ title: '🔁 Vòng lặp hoàn hảo', html: `<p class="lbl">Shorts tự phát lại từ đầu. Cuối phim nối mượt vào đầu phim thì người xem coi lâu hơn.</p>
<div class="lpWrap"><div class="lpPrev"><canvas id="lpCv" width="${pw}" height="${phh}"></canvas><div class="mrow"><button class="chip small" data-lpv="0">Bây giờ</button><button class="chip small on" data-lpv="1">Sau khi khớp</button></div><div class="lbl lpCap">Frame cuối, đè mờ frame đầu</div></div>
<div class="lpSide"><div id="lpRows">${lpRowsHtml(list, B)}</div>
${ch('pose', o.pose, 'Chép tư thế + chỗ đứng nhân vật', !hasPP)}${ch('cam', o.cam, 'Camera cuối = camera đầu', !(hasCam && S.frames.some(f => f.cam)))}${ch('beat', o.beat, '🥁 Kết thúc đúng nhịp nhạc', !B || B.ok)}
<div class="mrow"><span class="lbl">Xem nối</span>${LP_SECS.map(s => `<button class="chip small${o.sec === s ? ' on' : ''}" data-lps="${s}">${pfSec(s)}</button>`).join('')}</div>
<button class="btn" id="lpSeam">🔁 Xem nối vòng</button></div></div>
<p class="lbl" style="font-size:12px">✓ Làm khớp sửa frame cuối (các frame trước đó tự chuyển dần về dáng đầu). Hoàn tác 1 lần là về như cũ.</p>`,
    buttons: [{ label: 'Đóng', value: null }, { label: '✓ Làm khớp', value: 'go', primary: true }],
    onOpen: ov => {
      const cv = ov.querySelector('#lpCv'); let after = true;
      const draw = () => lpPreview(cv, after, o).catch(e => console.warn(e));
      ov.querySelectorAll('[data-lpv]').forEach(x => x.addEventListener('click', () => { after = x.dataset.lpv === '1'; ov.querySelectorAll('[data-lpv]').forEach(y => y.classList.toggle('on', y === x)); draw(); }));
      ov.querySelectorAll('[data-lpo]').forEach(x => x.addEventListener('change', () => { o[x.dataset.lpo] = x.checked; saveSettings(); draw(); }));
      ov.querySelectorAll('[data-lps]').forEach(x => x.addEventListener('click', () => { o.sec = +x.dataset.lps; saveSettings(); ov.querySelectorAll('[data-lps]').forEach(y => y.classList.toggle('on', y === x)); }));
      ov.querySelector('#lpSeam').addEventListener('click', () => pfPhone({ seam: o.sec }));
      draw();
    } });
  if (v === 'go') { await lpMatch(o); toast('🔁 Đã khớp cuối phim với đầu phim. Bấm 🔁 Xem nối vòng để xem', 2600); }
}
SETTINGS_KEYS.push('lpOpt');
