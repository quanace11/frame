/* ===== 🥢 Ghép hai vai theo nhịp: bảng (dữ liệu: beat-pair.js, docs/ghep-hai-vai.md) =====
   Trên: hình thật của phim ở vạch thời gian. Giữa: hai hàng song song theo giây phim, mỗi cặp mốc là 2 thẻ thẳng hàng nối bằng 1 vạch.
   Chạm một thẻ = chọn cặp + tua thẳng tới lúc chạm. Kéo thẻ của cặp đang chọn = dời cả cặp (nhPlan / nhApply của milestones.js: chỉ đổi thời
   lượng frame, nên tiếng và tia lửa gắn theo frame đi cùng). Vướng mốc khoá thì nêu đúng 2 mốc, không tự bỏ khoá. */
let GND = null;
const gnSec = t => t.toFixed(2).replace('.', ',') + ' s', gnNum = s => Number(String(s).trim().replace(',', '.'));
const gnName = c => (GND.chars.find(q => q.c === c) || { name: '?' }).name, gnSel = () => GND.pairs.find(q => q.b === GND.sel) || null;
const gnMark = q => (q ? `${NH_KINDS[q.m.k]} của ${gnName(q.m.c)} ở ${gnSec(q.t)}${q.m.lk !== undefined ? ' (đang khoá)' : ''}` : 'Đầu phim');
function gnRead() { const D = GND; D.chars = gnChars(); D.pairs = gnPairs(D.A, D.B); D.T = frameStartTimes(); if (!gnSel()) D.sel = null; }

/* --- hình + phát --- */
// Toàn cảnh bật / tắt: nhớ theo máy
function gnPref(v) { try { if (v !== undefined) localStorage.setItem('fs-ghep', v ? '1' : ''); return !!localStorage.getItem('fs-ghep'); } catch (e) { softFail('beat-pair-ui.js:pref', e); return !!v; } }
async function gnPaint(ov) {
  const D = GND, run = ++D.run, i = S.cur, f = S.frames[i]; if (D.play) return; await ghostLoad(f); await ensureLoaded(f); const b = bgOf(f); if (b) await ensureLoaded(b);
  if (GND !== D || run !== D.run || D.play) return; gnView(ov, [i]); gnShot(ov, i, 0); gnHead(ov, D.T[i]);
}
// khung nhìn: sát hai vai đang chọn + vũ khí (đứng yên = frame đang xem, phát = cả đoạn phát để hình không giật), hoặc Toàn cảnh = cả khung phim
function gnView(ov, at) { const D = GND, q = D.full ? null : ntBox(D.chars.filter(c => c.c === D.A || c.c === D.B).map(c => c.ch), at); D.box = q || { x: 0, y: 0, w: W, h: H }; ov.querySelector('#gnCv').parentNode.style.setProperty('--ar', q ? clamp(q.w / q.h, 0.7, 2.2) : W / H); }
function gnShot(ov, i, tIn) {
  const D = GND, cv = ov.querySelector('#gnCv'), f = S.frames[i], pp = S.showPP && S.pp && S.pp.parts.length; if (!D.box) gnView(ov, [i]); const { x, w, h } = r3Fit(cv), q = D.box, k = Math.min(w / q.w, h / q.h); if (!D.base) D.base = makeCanvas();
  if (D.baseOf !== f) { drawFrameBase(D.base.getContext('2d'), f, bgOf(f), !!pp); D.baseOf = D.play ? f : null; }
  // nhân vật luôn vẽ thẳng ở cỡ đang nhìn (không phóng to ảnh đã vẽ sẵn) nên nét. Hình đứng yên bỏ chớp trắng + rung: đúng frame chạm chúng phủ mờ cả hình; lúc phát vẫn có. Nhìn sát thì bỏ zoom máy quay
  FV_VIEW = { fl: !D.play, sh: !D.play, zm: !D.full }; x.save(); x.fillStyle = '#dfe2ea'; x.fillRect(0, 0, w, h); x.translate((w - q.w * k) / 2 - q.x * k, (h - q.h * k) / 2 - q.y * k); x.scale(k, k); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); trSkip = true;
  try { drawFrameFx(x, i, D.base, D.T[i] + tIn, tIn, null, pp ? ppLiveOver(i, S.ppSmooth ? tIn : 0, false) : null); } catch (e) { softFail('beat-pair-ui.js:shot', e); } finally { trSkip = false; FV_VIEW = null; } x.restore();
}
function gnHead(ov, t) {
  const D = GND, h = ov.querySelector('#gnHead'); if (h) h.style.left = gnX(t) + 'px'; let i = 0; while (i < S.frames.length - 1 && D.T[i + 1] <= t + 1e-6) i++; ov.querySelector('#gnAt').textContent = `${gnSec(t)} · frame ${i + 1}/${S.frames.length}`;
}
function gnStop(ov) { const D = GND; if (!D || !D.play) return; cancelAnimationFrame(D.play.raf); D.play.stop(); D.play = null; D.baseOf = null; if (ov) { gnFoot2(ov); gnPaint(ov); } }
// phát quanh cặp đang chọn (0,9 s trước → 1,1 s sau lúc chạm), có tiếng; k = tốc độ
async function gnPlay(ov, k) {
  const D = GND; if (D.play) { gnStop(ov); return; } const P = gnSel(), total = D.T[S.frames.length], a = P ? Math.max(0, P.t - 0.9) : D.T[S.cur], b = P ? Math.min(total, Math.max(P.t + 1.1, rxPlayEnd(P))) : total, me = D.play = { raf: 0, stop: () => {} }; D.baseOf = null; gnFoot2(ov);
  for (let i = 0; i < S.frames.length; i++) if (D.T[i + 1] > a && D.T[i] < b) { await ghostLoad(S.frames[i]); await ensureLoaded(S.frames[i]); const g = bgOf(S.frames[i]); if (g) await ensureLoaded(g); if (D.play !== me) return; }
  if (k === 1 && hasAudio()) try { D.ac = D.ac || new (window.AudioContext || window.webkitAudioContext)(); const s = await scheduleAudio(D.ac, D.ac.destination, a, b); if (D.play !== me) { s(); return; } me.stop = s; } catch (e) { softFail('beat-pair-ui.js:audio', e); }
  gnView(ov, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => { const t = a + (b - a) * n / 8 - 1e-4; let i = 0; while (i < S.frames.length - 1 && D.T[i + 1] <= t) i++; return i; }));
  const t0 = performance.now(), step = () => { if (GND !== D || D.play !== me) return; const t = a + (performance.now() - t0) / 1000 * k; if (t >= b) { gnStop(ov); return; } let i = 0; while (i < S.frames.length - 1 && D.T[i + 1] <= t) i++; gnShot(ov, i, t - D.T[i]); gnHead(ov, t); me.raf = requestAnimationFrame(step); }; step();
}

/* --- hai hàng --- */
const GN_PAD = 60, gnX = t => GN_PAD + t * GND.pps;
function gnRows(ov) {
  const D = GND, box = ov.querySelector('#gnTl'), total = D.T[S.frames.length]; let gap = 9; D.pairs.forEach((p, n) => { if (n) gap = Math.min(gap, Math.max(0.05, p.t - D.pairs[n - 1].t)); });
  D.pps = clamp(100 / gap, (Math.max(320, box.clientWidth) - GN_PAD * 2) / Math.max(1, total), 420); if (D.pps < 60) D.pps = 60;
  const w = Math.ceil(total * D.pps + GN_PAD * 2), stp = [0.1, 0.2, 0.5, 1, 2, 5].find(s => s * D.pps >= 56) || 10, tick = []; for (let n = 0; n * stp <= total + 1e-6; n++) tick.push(`<i style="left:${gnX(n * stp)}px">${String(Math.round(n * stp * 10) / 10).replace('.', ',')}</i>`);
  const row = (c, n) => `<div class="gnRow gnR${n}"><b class="gnWho">${setEsc(gnName(c))}</b>${D.pairs.map(p => { const M = p.marks.filter(q => q.m.c === c), a = M[0], z = M[M.length - 1], k = p.tag[c], on = p.b === D.sel, lk = M.some(q => q.m.lk !== undefined); return `<span class="gnSpan" data-gns="${setEsc(p.b)}" style="left:${gnX(a ? a.t : p.t)}px;width:${a ? Math.max(3, (z.t - a.t) * D.pps) : 0}px"></span><button class="gnTag${on ? ' on' : ''}" data-gnp="${setEsc(p.b)}" data-k="${k}" style="left:${gnX(p.t)}px" aria-pressed="${on}" aria-label="${GN_TAG[k]}, ${setEsc(gnName(c))}, ${gnSec(p.t)}">${GN_TAG[k]}${lk ? `<small>khoá</small>` : ''}</button>`; }).join('')}</div>`;
  box.innerHTML = `<div class="gnIn" style="width:${w}px"><div class="gnRuler">${tick.join('')}</div>${row(D.A, 0)}${row(D.B, 1)}${D.pairs.map(p => `<span class="gnLink${p.b === D.sel ? ' on' : ''}" data-gns="${setEsc(p.b)}" style="left:${gnX(p.t)}px"></span>`).join('')}<span id="gnHead"></span></div>`;
  gnHead(ov, D.T[S.cur]);
}
function gnShow(ov, t) { const b = ov.querySelector('#gnTl'), x = gnX(t); if (x < b.scrollLeft + 70 || x > b.scrollLeft + b.clientWidth - 70) b.scrollLeft = Math.max(0, x - b.clientWidth / 2); }

/* --- bảng điều khiển của cặp --- */
function gnBody(ov) {
  const D = GND, P = gnSel(), n = P ? D.pairs.indexOf(P) : -1, chip = (on, attr, t, dis) => `<button class="chip${on ? ' on' : ''}" ${attr} aria-pressed="${on}"${dis ? ' disabled' : ''}>${t}</button>`, opt = Object.fromEntries(D.chars.map(q => [q.c, q.name])), found = gnFind(D.A, D.B);
  let h = `<div class="rjF">${f3Sel('id="gnA"', opt, D.A, 'Hàng trên')}${f3Sel('id="gnB"', opt, D.B, 'Hàng dưới')}</div>`;
  if (D.clash) h += `<div class="rjMsg" data-lv="warn" id="gnClash"><b>${setEsc(D.clash.why)}.</b> ${D.clash.L.length > 1 ? 'Hai mốc vướng nhau:' : 'Mốc vướng:'}<div class="rjBtns">${D.clash.L.map((q, m) => (q ? `<button class="chip" data-gnq="${m}">${setEsc(gnMark(q))}</button>` : '<span class="lbl">Đầu phim</span>')).join('')}</div>${D.clash.free.length ? '<button class="btn" id="gnFree">Mở khoá rồi dời</button>' : '<div class="lbl">Dời cặp kia trước, hoặc chọn chỗ khác.</div>'}</div>`;
  if (D.warn) h += `<div class="rjMsg" data-lv="warn" id="gnWarn">${setEsc(D.warn)}</div>`;
  if (P) {
    h += `<h4>Cặp ${n + 1}: ${setEsc(gnName(P.att))} ${P.def ? '→ ' + setEsc(gnName(P.def)) : 'và ' + setEsc(gnName(P.att === D.A ? D.B : D.A)) + ' cùng ra đòn'}</h4>`;
    if (P.def && rxCur(P)) h += rxBody(P); else if (P.def) h += `<div class="lbl">Phản ứng của ${setEsc(gnName(P.def))}. Động tác của ${setEsc(gnName(P.att))} giữ nguyên.</div><div class="rjBtns" role="group" aria-label="Phản ứng">${Object.entries(GN_RE).map(([k, t]) => chip(P.re === k, `data-gnre="${k}"`, k === 'miss' ? 'Hụt' : t, D.busy)).join('')}</div>${rxBody(P)}`;
    if (P.def && P.re !== 'miss') h += `<div class="lbl">Nhãn của ${setEsc(gnName(P.att))}</div><div class="rjBtns" role="group" aria-label="Nhãn đòn">${['atk', 'counter'].map(k => chip(P.tag[P.att] === k, `data-gnat="${k}"`, GN_TAG[k], D.busy)).join('')}</div>`;
    h += `<div class="lbl">Dời cả cặp: kéo thẻ trên hai hàng, hoặc đặt giây chạm</div><div class="rjBtns gnMv"><button class="chip" data-gnmv="-1"${D.busy ? ' disabled' : ''} aria-label="Sớm hơn 0,05 giây">−0,05</button><input class="rjIn" id="gnT" inputmode="decimal" value="${P.t.toFixed(2).replace('.', ',')}" aria-label="Giây chạm"><button class="chip" data-gnmv="1"${D.busy ? ' disabled' : ''} aria-label="Muộn hơn 0,05 giây">+0,05</button><button class="btn" id="gnSet"${D.busy ? ' disabled' : ''}>Đặt</button></div>`;
    if (P.kind === 'flat') h += `<button class="btn danger" id="gnDel"${D.busy ? ' disabled' : ''}>Bỏ ghép cặp này</button>`;
  } else h += `<div class="lbl">${D.pairs.length ? 'Chạm một thẻ trên hai hàng để chọn cặp và tua tới đó.' : 'Hai người này chưa có cặp mốc nào. Đoạn đánh 3D tự có mốc; đoạn khác thì ghép ở dưới.'}</div>`;
  h += `<details id="gnMan"${D.man || !D.pairs.length ? ' open' : ''}><summary>Ghép thêm cặp</summary>${found.length ? `<button class="btn" id="gnFound"${D.busy ? ' disabled' : ''}>Lấy ${found.length} chỗ kiếm chạm nhau trong phim</button>` : ''}<div class="lbl">Nên ghép cả lượt trước và lượt sau, để khi đổi phản ứng app không lấn sang chúng.</div><div class="lbl">Cặp mới ở frame đang xem (${gnSec(D.T[S.cur])})</div><div class="rjF">${f3Sel('id="gnBy"', { a: gnName(D.A), b: gnName(D.B) }, D.by, 'Ra đòn')}${f3Sel('id="gnNew"', GN_RE, D.nre, 'Người kia')}</div><button class="btn" id="gnAdd"${D.busy ? ' disabled' : ''}>＋ Ghép ở frame ${S.cur + 1}</button></details>`;
  const body = ov.querySelector('#gnBody'); body.innerHTML = h; gnWire(ov, body); gnFoot2(ov);
}
function gnFoot2(ov) { const D = GND, n = D.pairs.findIndex(p => p.b === D.sel), on = (q, v) => { ov.querySelector(q).disabled = v; }; on('#gnPrev', !D.pairs.length || n === 0 || D.busy); on('#gnNext', !D.pairs.length || n === D.pairs.length - 1 || D.busy); on('#gnUndo', D.busy || !D.did.length || undoStack[undoStack.length - 1] !== D.did[D.did.length - 1]); ov.querySelector('#gnPlay').textContent = D.play ? 'Dừng' : gnSel() ? 'Phát cặp này' : 'Phát'; ov.querySelector('#gnSlow').disabled = !!D.play; }
function gnAll(ov) { gnRead(); gnRows(ov); gnBody(ov); gnPaint(ov); }
// một việc sửa: khoá nút, xong thì đọc lại; ghi nhớ bước hoàn tác của bảng này
async function gnJob(ov, fn) {
  const D = GND; if (D.busy) return; gnStop(); D.busy = true; D.clash = null; D.warn = ''; gnBody(ov); const top = undoStack[undoStack.length - 1];
  try { await fn(); } catch (e) { softFail('beat-pair-ui.js:job', e); toast('Chưa làm được việc này, phim giữ nguyên'); } finally { D.busy = false; if (GND === D) { const now = undoStack[undoStack.length - 1]; if (now && now !== top && !D.undoing) D.did.push(now); D.undoing = false; gnAll(ov); } }
}
async function gnGo(ov, b) { const D = GND, P = D.pairs.find(q => q.b === b); if (!P) return; gnStop(); D.sel = b; D.clash = null; D.warn = ''; await selectFrame(P.i); if (GND !== D) return; gnRows(ov); gnBody(ov); gnShow(ov, P.t); await gnPaint(ov); }
// dời cặp P tới giây t; unlock = id các mốc được mở khoá cùng lúc
function gnMoveTo(ov, P, t, unlock) {
  return gnJob(ov, async () => {
    const D = GND, R = gnMovePlan(P, Math.max(0, t), unlock);
    if (!R.ok) { const L = R.clash[0] && R.clash[1] && R.clash[0].m.id === R.clash[1].m.id ? [R.clash[0]] : R.clash; D.clash = { why: R.why, L, to: t, free: [...new Set([...(unlock || []), ...L.filter(q => q && q.m.lk !== undefined).map(q => q.m.id)])] }; if (D.clash.free.length === (unlock || []).length) D.clash.free = []; return; }
    if (!await nhApply(R, { unlock })) return; await selectFrame(P.i); const more = [...new Set(R.shifted.filter(s => s.q.m.b !== P.b).map(s => s.q.m.b))].length; toast(`Chạm lúc ${gnSec(frameStartTimes()[P.i])}. Tiếng và tia lửa đi cùng${more ? `, ${more} lượt khác cũng xê dịch` : ''}${Math.abs(R.film) > 0.005 ? `, phim ${R.film > 0 ? 'dài thêm' : 'ngắn đi'} ${gnSec(Math.abs(R.film))}` : ''}`, 3200);
  }).then(() => { if (GND) gnShow(ov, GND.T[P.i]); });
}
function gnWire(ov, body) {
  const D = GND, all = (a, fn) => body.querySelectorAll(`[data-${a}]`).forEach(b => b.addEventListener('click', () => fn(b.dataset[a]))), on = (q, fn, ev = 'click') => { const b = body.querySelector(q); if (b) b.addEventListener(ev, fn); }, P = gnSel(), clash = D.clash;
  for (const [q, k, o] of [['#gnA', 'A', 'B'], ['#gnB', 'B', 'A']]) on(q, e => { const v = e.target.value; if (v === D[o]) D[o] = D[k]; D[k] = v; D.sel = null; D.clash = null; D.warn = ''; gnAll(ov); }, 'change');
  all('gnre', re => { if (P && P.re !== re) gnJob(ov, async () => { const R = await gnReact(P, re); if (R.why) { D.warn = R.why; return; } D.warn = R.warn || ''; toast(`${gnName(P.def)}: ${re === 'miss' ? 'ngoài tầm, đòn hụt' : GN_RE[re].toLowerCase()}. Hoàn tác được`, 2200); }); });
  all('gnat', a => { if (P && P.tag[P.att] !== a) gnJob(ov, () => nhSet(P.marks.filter(q => q.m.c === P.att).map(q => ({ ...q.m, i: q.i, a })))); });
  all('gnmv', d => gnMoveTo(ov, P, P.t + 0.05 * d)); const typed = () => { const t = gnNum(body.querySelector('#gnT').value); if (Number.isFinite(t) && t >= 0) gnMoveTo(ov, P, t); else toast('Gõ số giây, ví dụ 3,15'); }; on('#gnSet', typed); on('#gnT', e => { if (e.key === 'Enter') typed(); }, 'keydown');
  all('gnq', m => gnJob(ov, () => selectFrame(clash.L[+m].i))); on('#gnFree', () => gnMoveTo(ov, P, clash.to, clash.free));
  on('#gnDel', () => gnJob(ov, () => (P.def && rxCur(P) ? rxDropPair(P) : nhRemove(P.marks.map(q => q.m.id))))); rxWire(ov, body, P); on('#gnMan', e => { D.man = e.target.open; }, 'toggle'); on('#gnBy', e => { D.by = e.target.value; }, 'change'); on('#gnNew', e => { D.nre = e.target.value; }, 'change');
  on('#gnAdd', () => gnJob(ov, async () => { if (D.pairs.some(p => p.i === S.cur)) { D.warn = 'Frame này đã có một cặp. Chuyển tới frame khác'; return; } const a = D.by === 'b' ? D.B : D.A; D.sel = await gnAdd(S.cur, a, a === D.A ? D.B : D.A, D.nre); }));
  on('#gnFound', () => gnJob(ov, async () => { const L = gnFind(D.A, D.B); await gnFindAdd(L); toast(`Đã ghép ${L.length} cặp`); }));
}
// chạm / kéo trên hai hàng: thẻ của cặp đang chọn kéo được, thẻ khác = chọn, chỗ trống = tua
function gnDrag(ov) {
  const box = ov.querySelector('#gnTl'); let d = null;
  const place = (P, t) => box.querySelectorAll('[data-gnp],[data-gns]').forEach(e => { if ((e.dataset.gnp || e.dataset.gns) === P.b) e.style.transform = t === null ? '' : `translateX(${(t - P.t) * GND.pps}px)${e.dataset.gnp ? ' translate(-50%,-50%)' : ''}`; }), end = ok => { const q = d; d = null; if (!q || !GND) return; if (!q.tag) { if (ok && !q.far) { const t = clamp((q.x - box.getBoundingClientRect().left + box.scrollLeft - GN_PAD) / GND.pps, 0, GND.T[S.frames.length] - 1e-4), i = GND.T.findIndex((v, n) => n < S.frames.length && GND.T[n + 1] > t); gnStop(); GND.sel = null; selectFrame(Math.max(0, i)).then(() => GND && gnAll(ov)); } return; } if (!q.moved) { if (ok) gnGo(ov, q.P.b); return; } place(q.P, null); box.classList.remove('bad'); if (ok) gnMoveTo(ov, q.P, q.t); else gnRows(ov); };
  box.addEventListener('pointerdown', e => { if (GND.busy || d) return; const b = e.target.closest('[data-gnp]'), P = b && GND.pairs.find(q => q.b === b.dataset.gnp); d = { id: e.pointerId, x: e.clientX, y: e.clientY, P, tag: !!P, can: !!P && P.b === GND.sel, moved: false, far: false, sl: box.scrollLeft }; box.setPointerCapture(e.pointerId); if (d.can) gnStop(); });
  box.addEventListener('pointermove', e => {
    if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x; if (Math.hypot(dx, e.clientY - d.y) > 8) d.far = true; if (!d.can || (!d.moved && Math.abs(dx) < 6)) return; d.moved = true; e.preventDefault();
    const r = box.getBoundingClientRect(); if (e.clientX > r.right - 30) box.scrollLeft += 10; else if (e.clientX < r.left + 30) box.scrollLeft -= 10;
    d.t = Math.max(0, Math.round((d.P.t + (dx + box.scrollLeft - d.sl) / GND.pps) * 100) / 100); const R = gnMovePlan(d.P, d.t); place(d.P, d.t); box.classList.toggle('bad', !R.ok); ov.querySelector('#gnAt').textContent = R.ok ? `${gnSec(d.P.t)} → ${gnSec(d.t)}` : R.why;
  });
  box.addEventListener('pointerup', e => { if (d && d.id === e.pointerId) end(d.moved || !d.far); }); box.addEventListener('pointercancel', e => { if (d && d.id === e.pointerId) end(false); });
  box.addEventListener('click', e => { const b = e.detail === 0 && e.target.closest('[data-gnp]'); if (b) gnGo(ov, b.dataset.gnp); });   // bàn phím
}

async function gnDialog(b) {
  const chars = gnChars(); if (chars.length < 2) { await modal({ title: 'Ghép hai vai theo nhịp', html: '<p>Cần 2 nhân vật ghép trong dự án. Lấy nhân vật từ Kho trước.</p>', buttons: [{ label: 'Đã hiểu', value: 1, primary: true }] }); return; }
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating(); const [A, B] = gnMain(chars), D = GND = { chars, A, B, pairs: [], T: [], sel: b || null, pps: 100, run: 0, play: null, busy: false, did: [], clash: null, warn: '', by: 'a', nre: 'block', man: false, base: null, baseOf: null, ac: null, box: null, full: gnPref() };
  try {
    await modal({ title: 'Ghép hai vai theo nhịp', html: `<div class="gnWrap"><div class="gnView"><div class="c3View"><canvas id="gnCv" aria-label="Hình ở vạch thời gian"></canvas></div><div class="rjBtns gnBar"><button class="chip" id="gnPrev">◀ Cặp trước</button><span class="lbl" id="gnAt" role="status"></span><button class="chip" id="gnNext">Cặp sau ▶</button><button class="chip" id="gnPlay">Phát</button><button class="chip" id="gnSlow">Phát chậm</button><button class="chip" id="gnFull">Toàn cảnh</button><button class="chip" id="gnUndo">↶ Hoàn tác</button></div><div id="gnTl"></div></div><div class="gnSide"><div id="gnBody"></div></div></div>`, buttons: [{ label: 'Đóng', value: null, primary: true }],
      onOpen: ov => {
        ov.querySelector('.dlg').classList.add('rjDlg', 'r3Dlg'); const $o = q => ov.querySelector(q), near = d => { const t = D.T[S.cur], n = D.pairs.findIndex(p => p.b === D.sel), P = n >= 0 ? D.pairs[n + d] : d > 0 ? D.pairs.find(p => p.t > t + 1e-6) || D.pairs[D.pairs.length - 1] : [...D.pairs].reverse().find(p => p.t < t - 1e-6) || D.pairs[0]; if (P) gnGo(ov, P.b); };
        $o('#gnPrev').addEventListener('click', () => near(-1)); $o('#gnNext').addEventListener('click', () => near(1)); $o('#gnPlay').addEventListener('click', () => gnPlay(ov, 1)); $o('#gnSlow').addEventListener('click', () => gnPlay(ov, 0.3));
        const full = () => { $o('#gnFull').classList.toggle('on', D.full); $o('#gnFull').setAttribute('aria-pressed', D.full); }; full(); $o('#gnFull').addEventListener('click', () => { gnStop(ov); D.full = !D.full; gnPref(D.full); full(); gnPaint(ov); });
        $o('#gnUndo').addEventListener('click', () => gnJob(ov, async () => { D.undoing = true; D.did.pop(); await undo(); const P = gnPairs(D.A, D.B).find(q => q.b === D.sel); if (P) await selectFrame(P.i); }));
        ov.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); gnDrag(ov); gnRead(); const at = D.pairs.find(p => p.b === D.sel) || D.pairs.find(p => p.i === S.cur) || D.pairs.find(p => p.def && rxCovers(p, S.cur)); if (at) gnGo(ov, at.b); else gnAll(ov); requestAnimationFrame(() => GND === D && gnAll(ov));
      } });
  } finally { RXU.pick = false; gnStop(); if (D.ac) D.ac.close(); if (D.base) D.base.width = 0; GND = null; }
}
