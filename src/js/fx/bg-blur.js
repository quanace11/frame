/* ===== 🌫 Làm mờ nền (roadmap 50): background out of focus so the character stands out =====
   f.bb = {v} = a blur key on this frame (v 0..100). Between two keys the level changes gradually over film time (◆ like camera keys);
   after the last key it holds; before the first key = sharp. Only the frame's Nền layer picture is blurred (not 🌄 Nền dài, not video).
   Blur = shrink then grow back in steps (no ctx.filter: iPad Safari), done ONCE per (background picture, version, level, size) and kept
   in a small LRU cache (BB_CACHE), so playback / export never blur again per frame. The level is part of lookKey → the play cache rebuilds.
   In H_FKEYS (automatic undo), lookCopy, the 3 save places. UI: row 🌫 Mờ nền in Thuộc tính → Frame (◆ = key) and in Nền ▾.
   tests/test_mo_nen.py ===== */
const BB_MAX = 6, BB_CACHE = new Map();   // key → canvas
const bbLv = v => Math.max(0, Math.min(100, Math.round((v || 0) / 2) * 2));   // 2 % steps: a slow ramp does not make 100 canvases
function bbAt(i) {   // blur level 0..100 at the start of frame i
  const f = S.frames[i]; if (!f) return 0; if (f.bb) return bbLv(f.bb.v);
  let p = -1, n = -1;
  for (let j = i - 1; j >= 0; j--) if (S.frames[j].bb) { p = j; break; }
  if (p < 0) return 0;
  for (let j = i + 1; j < S.frames.length; j++) if (S.frames[j].bb) { n = j; break; }
  const a = S.frames[p].bb.v || 0; if (n < 0) return bbLv(a);
  const T = frameStartTimes(), span = T[n] - T[p], u = span > 0 ? (T[i] - T[p]) / span : 1, e = u * u * (3 - 2 * u);
  return bbLv(a + ((S.frames[n].bb.v || 0) - a) * e);
}
const bbKey = i => { const v = S.frames[i] && S.frames.some(f => f.bb) ? bbAt(i) : 0; return v ? 'z' + v : ''; };
function bbBlur(img, v, ver) {
  const w = img.width, h = img.height, key = (img._bbId || (img._bbId = newId())) + ':' + ver + ':' + w + 'x' + h + ':' + v;
  let c = BB_CACHE.get(key); if (c) { BB_CACHE.delete(key); BB_CACHE.set(key, c); return c; }
  const k = 1 / (1 + v * 0.13);   // v = 100 → 1/14 of the size
  let cur = img, cw = w, ch = h;
  const step = (nw, nh) => { const t = makeCanvas(Math.max(1, Math.round(nw)), Math.max(1, Math.round(nh))), x = t.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, t.width, t.height); cur = t; cw = t.width; ch = t.height; return x; };
  while (cw * 0.5 > w * k) step(cw * 0.5, ch * 0.5);
  const x = step(w * k, h * k);
  // a small 3-tap smear at the low size hides the grid of the up-scaling (each copy over the picture, so the edges keep their colour)
  const base = makeCanvas(cw, ch); base.getContext('2d').drawImage(cur, 0, 0);
  x.globalAlpha = 0.5; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) x.drawImage(base, dx, dy); x.globalAlpha = 1;
  while (cw * 2 < w) step(cw * 2, ch * 2);
  step(w, h); c = cur;
  BB_CACHE.set(key, c); while (BB_CACHE.size > BB_MAX) BB_CACHE.delete(BB_CACHE.keys().next().value);
  return c;
}
function bbImg(i, img) {   // the picture drawBgImg should use on frame i
  if (!img || !S.frames.some(f => f.bb)) return img;
  const v = bbAt(i); if (!v) return img;
  const f = S.frames[i], bg = f && bgOf(f);
  return bbBlur(img, v, bg && bg.canvas === img ? bg.ver : 0);
}
function bbSet(v, keep) {   // set / change the key on the current frame (keep: the key stays even at 0)
  const f = curFrame(); if (!f) return;
  const before = S.frames.map((g, i) => bbAt(i));
  if (v == null) delete f.bb; else f.bb = { v: bbLv(v) };
  S.frames.forEach((g, i) => { if (bbAt(i) !== before[i]) { g.ver++; queueThumbFor(g); } });
  scheduleSave(); requestRender(); if (typeof sdPropsSync === 'function') sdPropsSync();
  if (!keep) bbMenuSync();
}
function bbToggleKey() {
  const f = curFrame(); if (!f) return;
  if (f.bb) { bbSet(null); toast('🌫 Đã bỏ điểm mờ nền ở frame này'); }
  else { bbSet(bbAt(S.cur)); toast('◆ Đặt điểm mờ nền ở frame này: đổi mức mờ ở frame khác thì nền mờ dần giữa 2 điểm'); }
}
function bbRows() {
  const f = curFrame(); if (!f) return [];
  return [{ k: 'bb', label: '🌫 Mờ nền', type: 'num', unit: '%', step: 1, dec: 0, min: 0, max: 100, get: () => bbAt(S.cur),
    key: { on: !!f.bb, toggle: bbToggleKey },
    begin: () => ({}), live: (c, v) => { f.bb = { v: bbLv(v) }; f.ver++; requestRender(); }, commit: (c, v) => bbSet(v) }];
}
// row inside Nền ▾ (pickers.js bgMenuPop)
function bbMenuRow(d) {
  const r = document.createElement('div'); r.className = 'bgm-row bbRow';
  r.innerHTML = `<b>🌫 Mờ nền</b><input type="range" id="bbRange" min="0" max="100" step="2" aria-label="Mờ nền"><span id="bbVal"></span>
    <button class="chip small" id="bbKeyBtn" title="Điểm mờ nền ở frame này: giữa 2 điểm nền mờ dần theo thời gian">◇</button>`;
  d.appendChild(r);
  const rg = r.querySelector('#bbRange'), f = curFrame();
  rg.addEventListener('input', () => { if (!f) return; f.bb = { v: bbLv(+rg.value) }; f.ver++; bbMenuSync(true); requestRender(); });
  rg.addEventListener('change', () => bbSet(+rg.value, true));
  r.querySelector('#bbKeyBtn').addEventListener('click', () => { bbToggleKey(); bbMenuSync(); });
  bbMenuSync();
}
function bbMenuSync(live) {
  const rg = $('#bbRange'); if (!rg) return;
  const v = bbAt(S.cur), f = curFrame(); if (!live) rg.value = v;
  $('#bbVal').textContent = (live ? rg.value : v) + '%';
  const k = $('#bbKeyBtn'); k.textContent = f && f.bb ? '◆' : '◇'; k.classList.toggle('on', !!(f && f.bb));
}
