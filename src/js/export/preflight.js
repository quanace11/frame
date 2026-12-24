/* ===== ✅ Kiểm tra trước khi xuất + 📱 Xem như trên điện thoại (tính năng 37) =====
   Hộp 🎬 Xuất video có ô "✅ Kiểm tra" (`pfBoxHtml`/`pfWire`): danh sách lỗi dễ thấy, mỗi dòng có nút "Tới chỗ đó" (`pfGo`).
   Mỗi luật = 1 hàm trong `PF_RULES` nhận ngữ cảnh `cx = {T, total, aud}` và trả về `[{lv: 'red'|'yel', text, i}]` (i = số thứ tự
   frame, có thể thiếu); thêm luật = thêm 1 hàm. 🔴 = chữ ra ngoài vùng an toàn (bị nút của Shorts che). 🟡 = dài hơn
   `PF_SHORTS_MAX`, âm thanh dài hơn / ngắn hơn hình, im lặng dài, frame đầu trống, chữ hiện quá ngắn để đọc (`PF_WORD_S`/từ).
   Bấm Xuất: không có 🔴 thì xuất luôn; có 🔴 thì hỏi Sửa lại / Vẫn xuất (`pfGate`, gọi trong logo.js).
   📱 `pfPhone()`: phát cả phim trong khung điện thoại toàn màn hình, nút Shorts giả đè lên (hình + tiếng như ▶ Phát,
   dùng cache phát `buildPlayCache`), chạm = dừng/tiếp, lặp lại khi hết. ===== */
const PF_SHORTS_MAX = 180;   // giây: giới hạn Shorts đang dùng (YouTube Shorts 3 phút từ 10/2024) — đổi ở đây nếu nền tảng đổi
const PF_SILENCE = 4;        // giây im lặng liền (khi phim có âm thanh) thì nhắc
const PF_WORD_S = 0.3;       // giây đọc cho mỗi từ; chữ ít nhất 0,8 giây
// box of a text (frame coordinates, rotation included) — same measures as drawTexts
let pfMeasureCv = null;
function pfTextBox(t) {
  if (!pfMeasureCv) pfMeasureCv = makeCanvas(8, 8);
  const x = pfMeasureCv.getContext('2d'), s = t.size || 90, lines = fxLines(t), txt = t.style === 'caption' ? lines : lines.map(l => l.toUpperCase());
  x.font = fxFont(t.style, t.font).replace('{s}', s);
  let w = Math.max(...txt.map(l => x.measureText(l).width), 10) + s * 0.2, h = s * 1.05 * txt.length + s * 0.12;
  if (t.style === 'bubble') { w += s * 1.2; h += s * 0.9; } else if (t.style === 'shout') { w += s * 1.4; h += s * 1.4; }
  const a = (t.rot || 0) * DEG, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a)), bw = w * c + h * sn, bh = w * sn + h * c;
  return { x: t.x - bw / 2, y: t.y - bh / 2, w: bw, h: bh };
}
// each text once (its first frame), when a part of it is outside the safe zone
function pfRuleSafe() {
  const r = safeRect(), seen = new Set(), out = [];
  S.frames.forEach((f, i) => (f.texts || []).forEach(t => {
    if (!t.str || !String(t.str).trim() || seen.has(t.id)) return;
    const b = pfTextBox(t), m = 4;
    if (b.x < r.x - m || b.y < r.y - m || b.x + b.w > r.x + r.w + m || b.y + b.h > r.y + r.h + m) {
      seen.add(t.id);
      const side = b.y + b.h > r.y + r.h + m ? 'dưới (tên kênh, mô tả che)' : b.y < r.y - m ? 'trên (thanh tìm kiếm che)' : b.x + b.w > r.x + r.w + m ? 'phải (nút thích, bình luận che)' : 'trái';
      out.push({ lv: 'red', text: `Chữ "${String(t.str).split('\n')[0].slice(0, 24)}" lòi ra mép ${side}`, i });
    }
  }));
  return out;
}
function pfRuleLength(cx) {
  return safeRect().tall && cx.total > PF_SHORTS_MAX + 0.05 ? [{ lv: 'yel', text: `Phim dài ${pfSec(cx.total)}, Shorts chỉ nhận tối đa ${pfSec(PF_SHORTS_MAX)}`, i: S.frames.length - 1 }] : [];
}
function pfRuleAudioLen(cx) {
  if (!cx.aud.length) return [];
  const end = Math.max(...cx.aud.map(a => a.st + a.len)), out = [];
  if (end > cx.total + 0.5) { const o = cx.aud.reduce((p, a) => a.st + a.len > p.st + p.len ? a : p); out.push({ lv: 'yel', text: `Âm thanh dài hơn hình ${pfSec(end - cx.total)} (${o.name} bị cắt ở cuối)`, i: S.frames.length - 1 }); }
  else if (cx.total > end + 2) out.push({ lv: 'yel', text: `Hình dài hơn âm thanh ${pfSec(cx.total - end)}: cuối phim im lặng`, i: pfFrameAt(cx.T, end) });
  return out;
}
function pfRuleSilence(cx) {
  if (!cx.aud.length) return [];
  const sp = cx.aud.map(a => [Math.max(0, a.st), Math.min(cx.total, a.st + a.len)]).filter(s => s[1] > s[0]).sort((a, b) => a[0] - b[0]), out = [];
  let at = 0;
  const end = Math.min(cx.total, Math.max(0, ...sp.map(s => s[1])));   // the silent end is the rule above
  for (const [a, b] of sp) { if (a - at >= PF_SILENCE) out.push({ lv: 'yel', text: `Im lặng ${pfSec(a - at)} (từ ${pfSec(at)})`, i: pfFrameAt(cx.T, at) }); at = Math.max(at, b); if (at >= end) break; }
  return out.slice(0, 3);
}
function pfRuleTextShort(cx) {
  const seen = new Set(), out = [];
  S.frames.forEach((f, i) => (f.texts || []).forEach(t => {
    if (!t.str || seen.has(t.id)) return; seen.add(t.id);
    const [a, b] = txRun(i, t.id), d = cx.T[b + 1] - cx.T[a], words = String(t.str).trim().split(/\s+/).filter(Boolean).length, need = Math.max(0.8, words * PF_WORD_S);
    if (d + 1e-3 < need) out.push({ lv: 'yel', text: `Chữ "${String(t.str).split('\n')[0].slice(0, 24)}" chỉ hiện ${pfSec(d)}, cần khoảng ${pfSec(need)} để đọc kịp`, i: a });
  }));
  return out;
}
// the first frame is (almost) one colour: render it small and look at the spread of the pixels
async function pfRuleFirstEmpty() {
  if (!S.frames.length) return [];
  const big = makeCanvas(), base = makeCanvas();
  try {
    await renderFinalFrame(big.getContext('2d'), 0, base, 0, false);
    const sw = 36, sh = Math.max(8, Math.round(36 * H / W)), sm = makeCanvas(sw, sh), x = sm.getContext('2d', { willReadFrequently: true });
    x.drawImage(big, 0, 0, sw, sh); const d = x.getImageData(0, 0, sw, sh).data;
    let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - d[0]) + Math.abs(d[k + 1] - d[1]) + Math.abs(d[k + 2] - d[2]) > 24) n++;
    sm.width = 0;
    return n < sw * sh * 0.004 ? [{ lv: 'yel', text: 'Frame đầu trống: người xem lướt qua thấy màn hình trơn', i: 0 }] : [];
  } finally { big.width = base.width = 0; }
}
// 🦶 chân trụ trượt, 🔗 khớp rời: mỗi loại 1 dòng kèm số frame; "Tới chỗ đó" bật 👁 lớp xem kiểm tra (motion-overlay.js)
function pfRuleMotion() {
  const by = new Map(); for (const e of ckFind()) { if (!by.has(e.kind)) by.set(e.kind, new Set()); by.get(e.kind).add(e.i); }
  return [...by].map(([k, set]) => { const L = [...set], more = L.length > 6 ? '…' : ''; return { lv: 'yel', text: `${MC_KINDS[k]} ở ${L.length} frame: ${L.slice(0, 6).map(i => i + 1).join(', ')}${more}`, i: L[0], ck: 1 }; });
}
const PF_RULES = [pfRuleSafe, pfRuleLength, pfRuleAudioLen, pfRuleSilence, pfRuleFirstEmpty, pfRuleTextShort, pfRuleMotion, pfRuleKinh];
const pfSec = s => (Math.round(s * 10) / 10).toString().replace('.', ',') + ' giây';
const pfFrameAt = (T, t) => { let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t + 1e-6) i++; return i; };
// everything that makes a sound in the film (music, voices, effects, videos that are not muted)
function pfAudible() {
  const { clips } = atlClips();
  return clips.filter(o => o.st != null && !o.ghost && (o.kind === 'music' || o.kind === 'voice' || o.kind === 'sfx' || ((o.kind === 'video' || o.kind === 'pip') && (o.c.vol ?? 1) > 0.001 && o.src && o.src.buf)))
    .map(o => ({ st: o.st, len: o.load && o.kind !== 'sfx' ? (clipSrcDur(o.c, o.kind) ?? o.len) - (o.off || 0) : o.len, name: o.name }));
}
async function pfCheck() {
  const T = frameStartTimes(), cx = { T, total: T[S.frames.length] || 0, aud: pfAudible() }, out = [];
  for (const r of PF_RULES) { try { out.push(...await r(cx)); } catch (e) { console.warn('pf', r.name, e); } }
  return out.sort((a, b) => (a.lv === 'red' ? 0 : 1) - (b.lv === 'red' ? 0 : 1));
}
/* --- the ✅ box inside the export dialog --- */
const pfBoxHtml = () => `<div class="pfBox" id="pfBox"><div class="pfHead"><b>✅ Kiểm tra</b><span class="lbl" id="pfSum">Đang kiểm tra…</span><button class="chip small" id="pfPhoneBtn">📱 Xem như trên điện thoại</button></div><div class="pfList" id="pfList"></div></div>`;
function pfRows(list) {
  return list.map((p, n) => `<div class="pfRow ${p.lv}"><span class="pfDot">${p.lv === 'red' ? '🔴' : '🟡'}</span><span class="pfTxt">${escHtml(p.text)}${p.i != null && !p.ck ? ` <span class="lbl">· frame ${p.i + 1}</span>` : ''}</span>${p.i != null ? `<button class="chip small" data-pfgo="${n}">Tới chỗ đó</button>` : ''}</div>`).join('');
}
async function pfWire(ov) {
  const box = ov.querySelector('#pfBox'); if (!box) return;
  ov.querySelector('#pfPhoneBtn').addEventListener('click', () => { pfClose(ov); pfPhone(); });
  const list = await pfCheck(); if (!ov.isConnected) return;
  const red = list.filter(p => p.lv === 'red').length;
  box.querySelector('#pfSum').textContent = !list.length ? 'Không thấy lỗi nào 👍' : `${red ? red + ' lỗi đỏ' : ''}${red && list.length > red ? ' · ' : ''}${list.length > red ? list.length - red + ' lưu ý' : ''}`;
  box.classList.toggle('bad', red > 0);
  const l = box.querySelector('#pfList'); l.innerHTML = pfRows(list);
  l.querySelectorAll('[data-pfgo]').forEach(b => b.addEventListener('click', () => { pfClose(ov); pfGo(list[+b.dataset.pfgo]); }));
}
// close a modal() dialog the way its Huỷ / first button does
function pfClose(ov) { const b = ov.querySelector('.btns button:not(.primary)') || ov.querySelector('.btns button'); if (b) b.click(); else ov.remove(); }
async function pfGo(p) {
  if (!p) return;
  if (p.i != null) await selectFrame(Math.max(0, Math.min(S.frames.length - 1, p.i)));
  if (/^Chữ .*lòi ra/.test(p.text) && !S.safe) { S.safe = 1; updateToggles(); saveSettings(); requestRender(); }   // show the safe zone
  if (p.ck) ckSet(true);
  toast((p.lv === 'red' ? '🔴 ' : '🟡 ') + p.text, 3500);
}
// called when the main button of the export dialog is tapped: true = go on exporting
async function pfGate() {
  const red = (await pfCheck()).filter(p => p.lv === 'red'); if (!red.length) return true;
  const v = await modal({ title: `🔴 Còn ${red.length} lỗi trước khi xuất`, html: `<div class="pfList">${pfRows(red)}</div>${red.some(p => !p.vh) ? '<p class="lbl">Chữ nằm ngoài vùng an toàn sẽ bị nút và tên kênh của Shorts che mất.</p>' : ''}`,
    onOpen: m => m.querySelectorAll('[data-pfgo]').forEach(b => b.addEventListener('click', () => { pfClose(m); pfGo(red[+b.dataset.pfgo]); })),
    buttons: [{ label: 'Sửa lại', value: null }, { label: 'Vẫn xuất', value: 1, primary: true }] });
  return !!v;
}
/* --- 📱 Xem như trên điện thoại --- */
let PH = null;
async function pfPhone(o = {}) {   // o.seam = L seconds: 🔁 play the last L s, then jump to the first L s, again and again (loop.js)
  if (PH) return; if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating();
  $('#saveState').textContent = 'Đang chuẩn bị phát…';
  try { await fontsReady(); await buildPlayCache(); } finally { setSaveState(); }
  const T = frameStartTimes(), total = T[S.frames.length] || 0.1, L = o.seam ? Math.min(o.seam, total / 2) : 0;
  // seam mode: clock u runs 0 … 2L; film time t = the end part first, then the start part
  const tOf = u => !L ? u : u < L ? total - L + u : u - L, span = L ? 2 * L : total;
  const ov = document.createElement('div'); ov.id = 'pfPh'; if (L) ov.classList.add('pfSeam');
  const name = escHtml((S.projName || 'Video của tôi').slice(0, 60));
  ov.innerHTML = `<div class="pfPhone"><canvas></canvas><div class="pfUi">
      <div class="pfTop"><span>🔍</span><span>📷</span><span>⋮</span></div>
      <div class="pfSide"><span><b>👍</b>12 N</span><span><b>👎</b>Không thích</span><span><b>💬</b>345</span><span><b>↗</b>Chia sẻ</span><span><b>🔁</b>Phối lại</span><span class="pfDisc"></span></div>
      <div class="pfBot"><div class="pfChan"><span class="pfAva"></span><b>@kenh_cua_ban</b><span class="pfSub">Đăng ký</span></div><div class="pfCap">${name}</div><div class="pfMus">🎵 Âm thanh gốc</div></div>
      <div class="pfBar"><i></i></div><div class="pfPause" hidden>▶</div></div></div>
    <div class="pfCtl">${L ? `<span class="pfSeamL">🔁 ${pfSec(L)} cuối → ${pfSec(L)} đầu</span>` : ''}<button class="chip" id="pfPhUi">🙈 Ẩn nút Shorts</button><button class="chip" id="pfPhPlay">⏸ Dừng</button><button class="chip on" id="pfPhClose">✕ Đóng</button></div>`;
  document.body.append(ov);
  const cv = ov.querySelector('canvas'), ui = ov.querySelector('.pfUi'), ph = ov.querySelector('.pfPhone');
  const fit = () => {
    const hMax = innerHeight - 76, wMax = innerWidth - 24, ar = W / H;
    let h = Math.min(hMax, wMax / ar), w = h * ar; h = Math.round(h); w = Math.round(w);
    ph.style.width = w + 'px'; ph.style.height = h + 'px'; ph.style.setProperty('--pw', w + 'px');
    cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
  };
  fit(); addEventListener('resize', fit);
  PH = { ov, t: tOf(0), u: 0, t0: performance.now(), run: true, ac: null, stopA: () => {}, raf: 0, fit, L };
  trSrc = playTrSrc;
  const live = ppSmoothOn(), x = cv.getContext('2d');
  const startAudio = async (t, to = L && t < L ? L : total) => {
    PH.stopA(); PH.stopA = () => {};
    if (!hasAudio()) return;
    try { if (!PH.ac) PH.ac = new (window.AudioContext || window.webkitAudioContext)(); const ac = PH.ac, stop = await scheduleAudio(ac, ac.destination, t, to); if (PH && PH.run) PH.stopA = stop; else stop(); } catch (e) { console.warn(e); }
  };
  const draw = () => {
    if (!PH) return;
    let u = PH.run ? (performance.now() - PH.t0) / 1000 : PH.u;
    if (u >= span) { u = 0; PH.t0 = performance.now(); if (PH.run) { startAudio(tOf(0)); if (vtOn()) vtSeekAt(tOf(0)); } }
    else if (L && PH.run && PH.u < L && u >= L) { startAudio(0); if (vtOn()) vtSeekAt(0); PH.jumps = (PH.jumps || 0) + 1; }   // the seam: end → start
    const t = tOf(u); PH.u = u; PH.t = t;
    const i = pfFrameAt(T, t), f = S.frames[i], k = cv.width / W;
    if (f && f.play) {
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height);
      x.setTransform(k, 0, 0, k, 0, 0); x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip();
      if (PH.run) { if (vtOn()) vtPlayTick(t); pipPlayTick(t); }
      try { drawFrameFx(x, i, f.play, t, t - T[i], null, live ? ppLiveOver(i, t - T[i], true) : null); } catch (e) { console.warn(e); }
      x.restore();
    }
    ov.querySelector('.pfBar i').style.width = (t / total * 100) + '%';
    PH.raf = requestAnimationFrame(draw);
  };
  const setRun = on => {
    if (!PH || PH.run === on) return; PH.run = on;
    if (on) { PH.t0 = performance.now() - PH.u * 1000; startAudio(PH.t); } else { PH.stopA(); PH.stopA = () => {}; pipPauseAll(); if (vtOn()) vtPauseAll(); }
    ov.querySelector('.pfPause').hidden = on; ov.querySelector('#pfPhPlay').textContent = on ? '⏸ Dừng' : '▶ Phát';
  };
  PH.setRun = setRun;
  cv.addEventListener('pointerup', () => setRun(!PH.run)); ui.addEventListener('pointerup', e => { if (!e.target.closest('.pfSide span, .pfSub')) setRun(!PH.run); });
  ov.querySelector('#pfPhPlay').addEventListener('click', () => setRun(!PH.run));
  ov.querySelector('#pfPhUi').addEventListener('click', e => { const h = ui.classList.toggle('off'); e.currentTarget.textContent = h ? '👁 Hiện nút Shorts' : '🙈 Ẩn nút Shorts'; });
  ov.querySelector('#pfPhClose').addEventListener('click', pfPhoneClose);
  window.addEventListener('keydown', pfPhoneKey, true);   // window: before a dialog's own Esc (🔁 opens this from a dialog)
  if (vtOn()) await vtSeekAt(tOf(0));
  startAudio(tOf(0)); draw();
}
function pfPhoneKey(e) {
  if (!PH) return;
  e.stopPropagation();   // the app's shortcuts (Space = ▶ Phát…) must not run behind
  if (e.key === 'Escape') { e.preventDefault(); pfPhoneClose(); } else if (e.key === ' ') { e.preventDefault(); PH.setRun(!PH.run); }
}
function pfPhoneClose() {
  if (!PH) return; const p = PH; PH = null;
  cancelAnimationFrame(p.raf); p.stopA(); if (p.ac) { try { p.ac.close(); } catch (e) { softFail('preflight:194', e); } }
  removeEventListener('resize', p.fit); window.removeEventListener('keydown', pfPhoneKey, true);
  trSrc = null; pipPauseAll(); if (vtOn()) { vtPauseAll(); setTimeout(() => bgVideoSync(true), 0); }
  p.ov.remove(); requestRender();
}
