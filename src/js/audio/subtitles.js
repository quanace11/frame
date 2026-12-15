/* ===== 💬 Phụ đề từng chữ (theo giọng nói) =====
   S.audio.subs = { cid, st, w: [{ a, b, t, nl }] }: cid = id clip giọng, st = kiểu (SUB_STYLES: word = từng chữ, line = từng câu,
   kara = cả câu, chữ đang nói đổi màu), w = các chữ: a/b = giây TRONG FILE giọng (nên cắt bớt đầu clip hay dời clip trên
   🎚 thì phụ đề đi theo), t = chữ, nl = chữ cuối câu (mỗi dòng dán vào = 1 câu). Thời gian trên phim = clipStart + a − off.
   Bản 1 không nhận dạng giọng nói: chia chữ theo các đoạn có tiếng (`voiceSegments`, năng lượng âm thanh) tỉ lệ số chữ cái,
   ranh giới gần khoảng lặng thì bám vào đó (`timeLines`). Người dùng sửa: 👆 Chạm theo nhịp (vừa nghe vừa chạm mỗi chữ),
   hoặc kéo mép ô chữ trên dòng thời gian của hộp thoại. Vẽ `drawSubs` ở cuối `drawFrameFx` (sau chuyển cảnh, trước logo) theo
   thời gian phim, nên phát, ⚡ xuất MP4, GIF đều giống nhau; font chữ của hệ thống chữ (caption), trong vùng an toàn Shorts.
   Không sửa tại chỗ: mỗi lần lưu là object mới (undo tự động qua `audioCopy`). Nút 💬 Phụ đề trên 🎚 (clip giọng đang chọn)
   và ở tab Chữ. */
const SUB_STYLES = { word: '🔤 Từng chữ', line: '💬 Từng câu', kara: '🌈 Chữ đang nói đổi màu' };
const SUB_HI = '#ffe14d';
function subClip(s) { s = s || (S.audio && S.audio.subs); return s ? voiceClips().find(c => c.id === s.cid) || null : null; }
// what to show at film time t: { words, k (index of the word being said, -1 = none) }
function subAt(t) {
  const s = S.audio && S.audio.subs; if (!s || !s.w || !s.w.length) return null;
  const c = subClip(s); if (!c) return null;
  const st = clipStart(c, 'voice'); if (st == null) return null;
  const a = t - st + clipOff(c), W0 = s.w, n = W0.length;
  let k = -1; for (let i = 0; i < n; i++) if (a >= W0[i].a && a < W0[i].b) { k = i; break; }
  if (s.st === 'word') {
    if (k < 0) for (let i = 0; i < n; i++) { const nx = W0[i + 1]; if (a >= W0[i].b && (!nx || a < nx.a) && a - W0[i].b < 0.35 && !W0[i].nl) { k = i; break; } }
    return k < 0 ? null : { words: [W0[k]], k: 0 };
  }
  // the sentence whose span holds a (from its first word's start to its last word's end + a short hold)
  let s0 = 0;
  for (let i = 0; i < n; i++) {
    if (W0[i].nl || i === n - 1) {
      const nx = W0[i + 1], end = Math.min(W0[i].b + 0.4, nx ? nx.a : Infinity);
      if (a >= W0[s0].a && a < end) return { words: W0.slice(s0, i + 1), k: k >= s0 && k <= i ? k - s0 : -1 };
      s0 = i + 1;
    }
  }
  return null;
}
// lay the words out in rows inside the safe zone, centred; returns rows of [{w, x, width}]
function subLayout(ctx, words, size, maxW) {
  const sp = ctx.measureText(' ').width + size * 0.14, rows = []; let row = [], rw = 0;   // a bit wider than a space: the said word grows
  for (const w of words) { const ww = ctx.measureText(w.t).width; if (row.length && rw + sp + ww > maxW) { rows.push({ row, rw }); row = []; rw = 0; } row.push({ w, ww }); rw += (row.length > 1 ? sp : 0) + ww; }
  if (row.length) rows.push({ row, rw });
  return { rows, sp };
}
function drawSubs(ctx, tsec) {
  if (tsec == null) return;
  const v = subAt(tsec); if (!v) return;
  const s = S.audio.subs, r = safeRect(), big = s.st === 'word', size = Math.round(Math.min(W, H) * (big ? 0.1 : 0.062));
  ctx.save();
  ctx.font = fxFont('caption').replace('{s}', size); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const { rows, sp } = subLayout(ctx, v.words, size, r.w * 0.94), lh = size * 1.18, yMid = r.y + r.h * (r.tall ? 0.8 : 0.86), y0 = yMid - (rows.length - 1) * lh / 2;
  let wi = 0;
  rows.forEach((R, ri) => {
    let x = r.x + (r.w - R.rw) / 2; const y = y0 + ri * lh;
    for (const it of R.row) {
      const hi = s.st === 'kara' && wi === v.k, txt = it.w.t;
      ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#111'; ctx.strokeText(txt, x, y);
      ctx.fillStyle = big ? SUB_HI : hi ? SUB_HI : '#ffffff';
      if (hi) { ctx.save(); const k = 1.08, cx = x + it.ww / 2; ctx.translate(cx, y); ctx.scale(k, k); ctx.translate(-cx, -y); ctx.strokeText(txt, x, y); ctx.fillText(txt, x, y); ctx.restore(); }
      else ctx.fillText(txt, x, y);
      x += it.ww + sp; wi++;
    }
  });
  ctx.restore();
}
/* ---------- timing ---------- */
const subBufCache = new WeakMap();
async function subDecode(ab) {
  let b = subBufCache.get(ab); if (b) return b;
  const ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 44100, 44100); b = await ac.decodeAudioData(ab.slice(0)); subBufCache.set(ab, b); return b;
}
// words of the pasted text (each line = a sentence), timed over the speech of the clip's played part
async function subAutoTime(c, text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean), words = [];
  lines.forEach(l => { const ws = l.split(/\s+/).filter(Boolean); ws.forEach((t, i) => words.push({ t, nl: i === ws.length - 1 ? 1 : 0 })); });
  if (!words.length) return [];
  const { segs, dur } = await voiceSegments(c.buf), o0 = clipOff(c), o1 = o0 + (clipLen(c, 'voice', dur) ?? dur - o0);
  let sg = segs.map(g => [Math.max(g[0], o0), Math.min(g[1], o1)]).filter(g => g[1] - g[0] > 0.05);
  if (!sg.length) sg = [[o0, o1]];   // no clear speech: spread over the whole clip
  return subSpread(words, sg);
}
// share the speech time between the words by letter count; a cut that falls near a pause moves into it, so the word
// before ends where the sound stops and the next one starts where the sound starts again
function subSpread(words, sg) {
  const tot = sg.reduce((a, g) => a + g[1] - g[0], 0), wt = words.map(w => Math.max(2, w.t.replace(/[^\p{L}\p{N}]/gu, '').length + 1)), W0 = wt.reduce((a, b) => a + b, 0);
  const at = sp => { for (const g of sg) { const L = g[1] - g[0]; if (sp <= L + 1e-9) return g[0] + sp; sp -= L; } return sg[sg.length - 1][1]; };
  const out = words.map(w => ({ ...w })), used = new Set(); let acc = 0;
  out[0].a = sg[0][0];
  for (let i = 0; i < out.length - 1; i++) {
    acc += wt[i] / W0 * tot; const t = at(acc);
    let gk = -1, bd = 0.45;   // the nearest unused pause
    for (let k = 0; k < sg.length - 1; k++) { if (used.has(k)) continue; const d = t < sg[k][1] ? sg[k][1] - t : t > sg[k + 1][0] ? t - sg[k + 1][0] : 0; if (d < bd) { bd = d; gk = k; } }
    if (gk >= 0 && sg[gk][1] > out[i].a + 0.05) { used.add(gk); out[i].b = sg[gk][1]; out[i + 1].a = sg[gk + 1][0]; }
    else { const c = Math.max(t, out[i].a + 0.08); out[i].b = c; out[i + 1].a = c; }
  }
  out[out.length - 1].b = Math.max(out[out.length - 1].a + 0.15, sg[sg.length - 1][1] + 0.15);
  return out.map(w => ({ ...w, a: +w.a.toFixed(3), b: +w.b.toFixed(3) }));
}
const subText = s => { let out = ''; (s && s.w || []).forEach(w => { out += w.t + (w.nl ? '\n' : ' '); }); return out.trim(); };
/* ---------- dialogs ---------- */
async function subDialog(c) {
  c = c || (atlSel && voiceClips().find(v => v.id === atlSel)) || voiceClips()[0];
  if (!c) { toast('Thêm giọng nói trước (＋ Giọng ở 🎚 hoặc tab Âm thanh)', 2600); return; }
  if (!c.id) { c.id = newId(); scheduleSave(); }
  const old = S.audio.subs && S.audio.subs.cid === c.id ? S.audio.subs : null;
  let txt = null, st = (old && old.st) || 'kara';
  const v = await modal({ title: '💬 Phụ đề theo giọng', html: `<p class="lbl"><b>Bước 1:</b> dán lời thoại của câu giọng này, mỗi dòng là một câu. <b>Bước 2:</b> app tự chia chữ theo các khoảng lặng. <b>Bước 3:</b> nghe lại và sửa: chạm theo nhịp hoặc kéo mép ô chữ.</p>
<textarea id="subIn" rows="6" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:17px" placeholder="Ta không sợ ngươi&#10;ta chỉ đang suy nghĩ xem có đáng để đánh hay không"></textarea>
<div class="mrow" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px"><span class="lbl">Kiểu</span>${Object.entries(SUB_STYLES).map(([k, n]) => `<button class="chip small${k === st ? ' on' : ''}" data-subst="${k}">${n}</button>`).join('')}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, ...(old ? [{ label: '🗑 Bỏ phụ đề', value: 'del' }, { label: '✎ Sửa thời gian', value: 'edit' }] : []), { label: '✨ Tự chia theo giọng', value: 'auto', primary: true, action: () => { txt = document.getElementById('subIn').value; } }],
    onOpen: ov => {
      const ta = ov.querySelector('#subIn'); ta.value = old ? subText(old) : ''; ta.addEventListener('keydown', e => e.stopPropagation()); setTimeout(() => ta.focus(), 50);
      ov.querySelectorAll('[data-subst]').forEach(b => b.addEventListener('click', () => { st = b.dataset.subst; ov.querySelectorAll('[data-subst]').forEach(x => x.classList.toggle('on', x === b)); }));
    } });
  if (!v) return;
  if (v === 'del') { S.audio.subs = null; scheduleSave(); requestRender(); toast('Đã bỏ phụ đề'); return; }
  if (v === 'edit') return subEditor(c, { ...old, st, w: old.w.map(w => ({ ...w })) });
  if (!txt || !txt.trim()) { toast('Chưa có lời thoại'); return; }
  const pm = progress('Đang nghe giọng và chia chữ…'); let w;
  try { w = await subAutoTime(c, txt); } catch (e) { console.error(e); pm.close(); toast('Không đọc được file giọng: ' + e.message, 3500); return; }
  pm.close(); if (!w.length) return;
  return subEditor(c, { cid: c.id, st, w });
}
function subSave(s) { S.audio = S.audio || {}; S.audio.subs = { cid: s.cid, st: s.st, w: s.w.map(w => ({ a: w.a, b: w.b, t: w.t, ...(w.nl ? { nl: 1 } : {}) })) }; scheduleSave(); requestRender(); }
// step 3: the word boxes on a timeline with the waveform; drag edges, tap a box = listen from there, 👆 tap the rhythm
async function subEditor(c, s) {
  const buf = await subDecode(c.buf), peaks = peaksOf(buf), o0 = clipOff(c), o1 = o0 + (clipLen(c, 'voice', buf.duration) ?? buf.duration - o0);
  const PPS = 140, HGT = 150, t0 = Math.max(0, Math.min(o0, s.w[0].a - 0.3)), t1 = Math.max(o1, s.w[s.w.length - 1].b + 0.3), cw = Math.ceil((t1 - t0) * PPS);
  let ac = null, src = null, playA = 0, playT = 0, raf = 0, tap = -1, drag = null, ov0 = null;
  const X = t => (t - t0) * PPS, Tm = x => t0 + x / PPS;
  const now = () => src ? playA + (ac.currentTime - playT) : null;
  const stop = () => { if (src) { try { src.stop(); } catch (e) { softFail('subtitles:130', e); } src = null; } cancelAnimationFrame(raf); raf = 0; draw(); };
  const play = a => {
    stop(); ac = ac || new (window.AudioContext || window.webkitAudioContext)(); src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination);
    playA = Math.max(0, a); playT = ac.currentTime + 0.03; src.start(playT, playA); src.onended = () => { if (src) { src = null; draw(); onEnd(); } };
    const tick = () => { draw(); const n = now(); if (n != null && n > t1) stop(); else raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick);
  };
  const onEnd = () => { if (tap >= 0) tapDone(); };
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = HGT; cv.id = 'subCv'; cv.style.cssText = `width:${cw}px;height:${HGT}px;touch-action:none;display:block`;
  function draw() {
    const x = cv.getContext('2d'); x.fillStyle = '#1b1d24'; x.fillRect(0, 0, cw, HGT);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, X(o0), HGT); x.fillRect(X(o1), 0, cw - X(o1), HGT);   // parts of the file the clip does not play
    x.fillStyle = '#4a7bd8'; const mid = HGT * 0.72;
    for (let px = 0; px < cw; px++) { const i = Math.floor(Tm(px) * PEAK_HZ), p = peaks[i] || 0; x.fillRect(px, mid - p * 30, 1, p * 60 + 1); }
    x.font = '15px sans-serif'; x.textBaseline = 'middle';
    s.w.forEach((w, i) => {
      const a = X(w.a), b = X(w.b), cur = now(), on = cur != null && cur >= w.a && cur < w.b, next = tap === i;
      x.fillStyle = next ? '#ff9f1c' : on ? '#ffe14d' : w.nl ? '#3ec1d3' : '#7bd389'; x.globalAlpha = 0.9; x.fillRect(a + 1, 10, Math.max(2, b - a - 2), 46); x.globalAlpha = 1;
      x.fillStyle = '#111'; x.save(); x.beginPath(); x.rect(a + 2, 10, Math.max(0, b - a - 4), 46); x.clip(); x.fillText(w.t, a + 5, 33); x.restore();
      x.fillStyle = '#fff'; x.fillRect(a, 6, 2, 54); x.fillRect(b - 2, 6, 2, 54);
    });
    const n = now(); if (n != null) { x.fillStyle = '#ff3b3b'; x.fillRect(X(n) - 1, 0, 3, HGT); }
    const sc = cv.parentElement; if (n != null && sc) { const px = X(n); if (px < sc.scrollLeft + 40 || px > sc.scrollLeft + sc.clientWidth - 40) sc.scrollLeft = px - sc.clientWidth / 3; }
  }
  // edge under x (within 14 px): {i, side: 'a'|'b'}
  const edgeAt = px => { let best = null, bd = 14; s.w.forEach((w, i) => { for (const side of ['a', 'b']) { const d = Math.abs(X(w[side]) - px); if (d < bd) { bd = d; best = { i, side }; } } }); return best; };
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, ed = py < 70 ? edgeAt(px) : null;
    try { cv.setPointerCapture(e.pointerId); } catch (er) { softFail('subtitles:157', er); }
    if (ed) { stop(); const w = s.w[ed.i], pv = s.w[ed.i - 1], nx = s.w[ed.i + 1], link = ed.side === 'a' ? pv && Math.abs(pv.b - w.a) < 0.03 && pv : nx && Math.abs(nx.a - w.b) < 0.03 && nx; drag = { ...ed, link }; return; }
    const i = s.w.findIndex(w => Tm(px) >= w.a && Tm(px) < w.b); play(i >= 0 ? s.w[i].a : Tm(px));
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return; const r = cv.getBoundingClientRect(), t = Tm(e.clientX - r.left), w = s.w[drag.i], pv = s.w[drag.i - 1], nx = s.w[drag.i + 1];
    if (drag.side === 'a') { const lo = pv ? (drag.link ? pv.a + 0.05 : pv.b) : t0, v = clamp(t, lo, w.b - 0.05); w.a = +v.toFixed(3); if (drag.link) pv.b = w.a; }
    else { const hi = nx ? (drag.link ? nx.b - 0.05 : nx.a) : t1, v = clamp(t, w.a + 0.05, hi); w.b = +v.toFixed(3); if (drag.link) nx.a = w.b; }
    draw();
  });
  const endDrag = () => { drag = null; }; cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  // 👆 tap the rhythm: plays from just before the first word; each tap = the next word starts now (the word before ends now)
  const tapBtn = () => ov0 && ov0.querySelector('#subTap');
  const tapStart = () => { tap = 0; play(Math.max(o0, s.w[0].a - 0.8)); const b = tapBtn(); b.classList.add('on'); b.textContent = `👆 Chạm khi nghe: "${s.w[0].t}"`; };
  const tapHit = () => {
    if (tap < 0) return tapStart(); const n = now(); if (n == null) return;
    const w = s.w[tap], pv = s.w[tap - 1], d = w.b - w.a; w.a = +n.toFixed(3); w.b = +(n + Math.max(0.12, Math.min(d, 1.2))).toFixed(3);
    if (pv && (pv.b > w.a || !pv.nl)) pv.b = w.a;
    tap++; if (tap >= s.w.length) return tapDone();
    tapBtn().textContent = `👆 Chạm khi nghe: "${s.w[tap].t}" (${tap + 1}/${s.w.length})`; draw();
  };
  function tapDone() { tap = -1; const b = tapBtn(); if (b) { b.classList.remove('on'); b.textContent = '👆 Chạm theo nhịp'; } stop(); toast('Xong! Bấm ▶ Nghe lại để kiểm tra', 2000); }
  const keyTap = e => { if (e.key === ' ' && tap >= 0) { e.preventDefault(); e.stopPropagation(); tapHit(); } };
  document.addEventListener('keydown', keyTap, true);
  const st0 = s.st;
  const v = await modal({ title: '💬 Sửa thời gian phụ đề', html: `<p class="lbl">Chạm 1 ô chữ để nghe từ đó. Kéo mép trắng của ô để sửa lúc chữ bắt đầu / kết thúc. Hoặc bấm 👆 Chạm theo nhịp rồi chạm mỗi lần nghe thấy chữ tiếp theo (bàn phím: Space).</p>
<div id="subScroll" style="overflow-x:auto;overflow-y:hidden;border-radius:10px;border:1px solid var(--line);max-width:100%"></div>
<div class="mrow" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px"><button class="chip small" id="subPlay">▶ Nghe lại</button><button class="chip small" id="subStop">⏹ Dừng</button><button class="chip small" id="subTap" style="min-width:200px">👆 Chạm theo nhịp</button></div>
<div class="mrow" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px"><span class="lbl">Kiểu</span>${Object.entries(SUB_STYLES).map(([k, n]) => `<button class="chip small${k === s.st ? ' on' : ''}" data-subst2="${k}">${n}</button>`).join('')}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Dùng phụ đề này', value: 'ok', primary: true }],
    onOpen: ov => {
      ov0 = ov; ov.querySelector('.dlg').style.maxWidth = 'min(96vw, 900px)'; ov.querySelector('#subScroll').append(cv); draw();
      ov.querySelector('#subPlay').addEventListener('click', () => { tap = -1; play(Math.max(o0, s.w[0].a - 0.3)); });
      ov.querySelector('#subStop').addEventListener('click', () => { if (tap >= 0) tapDone(); else stop(); });
      ov.querySelector('#subTap').addEventListener('pointerdown', e => { e.preventDefault(); tapHit(); });
      ov.querySelectorAll('[data-subst2]').forEach(b => b.addEventListener('click', () => { s.st = b.dataset.subst2; ov.querySelectorAll('[data-subst2]').forEach(x => x.classList.toggle('on', x === b)); }));
      window._subEd = { s, tapHit, play, stop, now };   // for tests
    } });
  document.removeEventListener('keydown', keyTap, true); tap = -1; stop(); if (ac) ac.close(); window._subEd = null;
  if (v !== 'ok') { s.st = st0; return; }
  subSave(s); toast(`💬 Phụ đề ${s.w.length} chữ — bấm ▶ Phát để xem`, 2200);
}
document.getElementById('atlSub').addEventListener('click', () => subDialog());
document.getElementById('fxSubW').addEventListener('click', () => subDialog());
