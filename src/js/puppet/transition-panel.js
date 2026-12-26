/* ===== ⏱ Khoảng chuyển giữa hai thế (docs/khoang-chuyen.md). Menu → Nhân vật, nút ở tab Tạo dáng, 🔎 Tìm =====
   Trái (màn dọc: dính ở trên): đoạn ngắn chạy lặp 1× / 0,5× / 0,25× với bóng mờ hình trước (xanh) và hình sau (cam) của vai đang chọn, thanh giờ có 3 mốc.
   Phải: chọn vai, chọn lượt, khoá / đặt từng mốc Lấy đà · Chạm · Thu thế, đổi độ dài từng chặng. Hai khoá vướng nhau thì hiện đúng hai mốc đó để chọn mở mốc nào.
   Dữ liệu + phép tính: timeline/milestones.js (f.nh). Xem, tua, chạy lặp không đổi gì trong dự án; bóng mờ chỉ vẽ trong bảng, không vào video. */
let NTD = null;
const NT_SPEEDS = [[1, '1×'], [0.5, '0,5×'], [0.25, '0,25×']], NT_SEGS = [['all', 'Cả lượt'], ['ant', 'Lấy đà → Chạm'], ['rec', 'Chạm → Thu thế']], NT_COL = { a: '#1f6fe0', z: '#e8590c' }, NT_NEW = '+';
const ntNum = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ','), ntSec = v => ntNum(v) + ' s';
const ntPrefs = () => { try { const o = JSON.parse(localStorage.getItem('fs-chuyen') || 'null'); return rjObj(o) ? o : {}; } catch (e) { softFail('transition-panel.js:prefs', e); return {}; } };
const ntPrefSave = () => { try { const { sp, full, ga, gz } = NTD; localStorage.setItem('fs-chuyen', JSON.stringify({ sp, full, ga, gz })); } catch (e) { softFail('transition-panel.js:save', e); } };
const ntWho = ch => kbWho(ch.group[0].id), ntNameOf = c => { const ch = NTD.chars.find(q => ntWho(q) === c); return ch ? ch.name : 'Nhân vật đã xoá'; };
// 3 mốc của vai đang chọn trong lượt đang chọn: {ant?, hit?, rec?}
const ntMarks = () => { const D = NTD, B = D.b !== NT_NEW && D.beats.find(q => q.b === D.b); return (B && B.who[ntWho(D.ch)]) || {}; };
const ntMarkName = q => (q ? `${ntNameOf(q.m.c)}: ${NH_KINDS[q.m.k]}, frame ${q.i + 1} (${ntSec(q.t)})` : 'Đầu phim');

/* --- đoạn đang xem --- */
function ntRead() { const D = NTD; D.T = frameStartTimes(); D.beats = nhBeats(ntWho(D.ch)); if (D.b !== NT_NEW && !D.beats.some(q => q.b === D.b)) D.b = NT_NEW; }
// hai keyframe của layer quanh frame i (chưa có mốc nào): thế trước và thế sau
function ntAround(ch, i) { const r = bthShown(ch, S.frames[i]) || ch.group[0], key = j => (ch.three && r3KeyOf(S.frames[j], ch.id)) || ppLayerKey(S.frames[j], r.id); let a = i, z = i + 1; while (a > 0 && !key(a)) a--; while (z < S.frames.length - 1 && !key(z)) z++; return z < S.frames.length ? [a, z] : [Math.max(0, i - 1), i]; }
function ntRange() {
  const D = NTD, M = ntMarks(), n = S.frames.length - 1; let a, z;
  if (D.seg === 'own') [a, z] = [D.a, D.z]; else { const p = D.seg === 'rec' ? M.hit : M.ant || M.hit, q = D.seg === 'ant' ? M.hit : M.rec || M.hit; [a, z] = p && q && q.i > p.i ? [p.i, q.i] : ntAround(D.ch, p ? p.i : clamp(ntAt(D.t), 0, n)); }
  D.a = clamp(a, 0, Math.max(0, n - 1)); D.z = clamp(z, Math.min(n, D.a + 1), n); D.t0 = D.T[D.a]; D.t1 = D.T[D.z] + Math.min(S.frames[D.z].dur / 1000, 0.25); if (D.t < D.t0 || D.t >= D.t1) D.t = D.t0; D.pics = null;
}
const ntAt = t => { const T = NTD.T; let a = 0, b = S.frames.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (T[m] <= t + 1e-7) a = m; else b = m - 1; } return a; };

/* --- vẽ --- */
// chỉ các layer rids của frame f (đúng chỗ, đúng góc máy của frame đó)
const ntOnly = (f, rids) => { const d = vwDraft(f), off = {}; for (const r of ppRoots()) if (!rids.has(r.id)) off[r.id] = 1; d.lip = { ...(d.lip || {}), off: { ...(d.lip && d.lip.off), ...off } }; return d; };
function ntRoots(ch, f) { const r = bthShown(ch, f); return r ? new Set([r.id, ...vwHung(f, r.id).map(q => ppCharOf(q) || q.id)]) : new Set(); }
function ntGhost(i, w, h, col) {
  const D = NTD, f = S.frames[i], ids = ntRoots(D.ch, f), c = makeCanvas(w, h), x = c.getContext('2d'); if (!ids.size) return null; const d = ntOnly(f, ids); d.lip.nb = undefined;
  x.save(); x.setTransform(...D.view); drawPuppet(x, ppPoseFor0(d), d.lip); x.restore(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.8; x.fillStyle = col; x.fillRect(0, 0, w, h); return c;
}
// khung nhìn sát: bao mọi chỗ các vai chs (và đồ đang cầm) đứng ở các frame at, đo trên hình đã vẽ. Dùng chung với 🥢 beat-pair-ui.js
function ntBox(chs, at) {
  const k = Math.min(1, 200 / Math.max(W, H)), w = Math.ceil(W * k), h = Math.ceil(H * k), c = makeCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.scale(k, k);
  for (const i of new Set(at)) { const f = S.frames[i], ids = new Set(chs.flatMap(q => [...ntRoots(q, f)])); if (ids.size) { const d = ntOnly(f, ids); d.lip.nb = undefined; drawPuppet(x, ppPoseFor0(d), d.lip); } }
  const d = x.getImageData(0, 0, w, h).data; let a = w, b = h, e = -1, g = -1; for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4 + 3] > 30) { a = Math.min(a, xx); e = Math.max(e, xx); b = Math.min(b, yy); g = Math.max(g, yy); }
  if (e < 0) return { x: 0, y: 0, w: W, h: H }; const m = Math.max(e - a, g - b) * 0.06 / k; const X = Math.max(0, a / k - m), Y = Math.max(0, b / k - m); return { x: X, y: Y, w: Math.min(W, (e + 1) / k + m) - X, h: Math.min(H, (g + 1) / k + m) - Y };
}
function ntCrop() { const D = NTD, B = D.beats.find(q => q.b === D.b); return ntBox(D.chars.filter(q => q === D.ch || (B && nhList(ntWho(q)).some(m => m.m.b === B.b))), [0, 0.25, 0.5, 0.75, 1].map(u => Math.round(D.a + (D.z - D.a) * u))); }
function ntPaint(ov) {
  const D = NTD, cv = ov.querySelector('#ntCv'), i = ntAt(D.t), f = S.frames[i], b = bgOf(f); if (!D.pics) { D.box = D.full ? { x: 0, y: 0, w: W, h: H } : ntCrop(); cv.parentNode.style.setProperty('--ar', clamp(D.box.w / D.box.h, 0.7, 1.8)); } const { x, w, h } = r3Fit(cv);
  for (const o of [f, b]) if (o && !o.canvas && !D.wait.has(o)) { D.wait.add(o); ensureLoaded(o).then(() => { D.wait.delete(o); if (NTD === D) { D.baseAt = null; ntPaint(ov); } }).catch(e => softFail('transition-panel.js:load', e)); }
  if (!D.pics || D.pics.w !== cv.width || D.pics.h !== cv.height) {
    const q = D.box, k = Math.min(cv.width / q.w, cv.height / q.h); D.view = [k, 0, 0, k, (cv.width - q.w * k) / 2 - q.x * k, (cv.height - q.h * k) / 2 - q.y * k];
    D.pics = { w: cv.width, h: cv.height, a: ntGhost(D.a, cv.width, cv.height, NT_COL.a), z: ntGhost(D.z, cv.width, cv.height, NT_COL.z), base: makeCanvas(cv.width, cv.height), mix: makeCanvas(cv.width, cv.height) }; D.baseAt = null;
  }
  const P = D.pics; if (D.baseAt !== i) { const y = P.base.getContext('2d'); y.setTransform(1, 0, 0, 1, 0, 0); y.fillStyle = '#dfe2ea'; y.fillRect(0, 0, w * 3, h * 3); y.setTransform(...D.view); y.beginPath(); y.rect(0, 0, W, H); y.save(); y.clip(); drawFrameBase(y, f, b, true); y.restore(); D.baseAt = i; }
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(P.base, 0, 0); const live = ppLiveOver(i, Math.max(0, D.t - D.T[i]), false);
  x.setTransform(...D.view); x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip(); live(x); x.restore();
  // bóng mờ nằm trên cảnh nhưng khoét chỗ người đang chạy, nên không che hình thật
  if ((D.ga && P.a) || (D.gz && P.z)) {
    const y = P.mix.getContext('2d'), r = bthShown(D.ch, f); y.setTransform(1, 0, 0, 1, 0, 0); y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, P.w, P.h); if (D.ga && P.a) y.drawImage(P.a, 0, 0); if (D.gz && P.z) y.drawImage(P.z, 0, 0);
    if (r) { const c = P.cut = P.cut || makeCanvas(P.w, P.h), q = c.getContext('2d'), v = S.showVec; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, P.w, P.h); q.setTransform(...D.view); ppOnlyRoot = r.id; S.showVec = false; try { live(q); } finally { ppOnlyRoot = null; S.showVec = v; } y.globalCompositeOperation = 'destination-out'; y.drawImage(c, 0, 0); }
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 0.45; x.drawImage(P.mix, 0, 0); x.globalAlpha = 1;
  }
  x.restore(); ov.querySelector('#ntAt').textContent = `Frame ${i + 1} · ${ntSec(D.T[i])}`; ntStrip(ov);
}
// thanh giờ của đoạn: vạch frame, 3 mốc (có ổ khoá), kim chạy. Kéo = tua
function ntStrip(ov) {
  const D = NTD, { x, w, h } = r3Fit(ov.querySelector('#ntBar')), css = getComputedStyle(ov.querySelector('.dlg')), ink = css.color, pad = 14, k = (w - 2 * pad) / (D.t1 - D.t0), X = t => pad + (t - D.t0) * k; D.bar = { pad, k };
  x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(127,132,150,.28)'; x.fillRect(pad, 22, w - 2 * pad, 20); x.fillStyle = 'rgba(127,132,150,.8)'; const step = Math.max(1, Math.ceil(5 / Math.max(0.01, (w - 2 * pad) / (D.z - D.a + 1)))); for (let i = D.a; i <= D.z; i += step) x.fillRect(X(D.T[i]), 32, 1, 10);
  x.font = '600 12px system-ui,sans-serif'; let last = -1e9; const M = ntMarks();
  for (const n of NH_ORDER) { const q = M[n]; if (!q || q.i < D.a || q.i > D.z) continue; const px = X(q.t), on = q.m.lk !== undefined, t = NH_KINDS[n], tw = x.measureText(t).width + (on ? 14 : 0); x.fillStyle = ink; x.fillRect(px - 1.5, 18, 3, 28); let tx = clamp(px - tw / 2, 2, w - tw - 2); const low = tx < last + 8; if (!low) last = tx + tw; const ty = low ? 58 : 12; if (on) { x.fillRect(tx, ty - 7, 9, 7); x.strokeStyle = ink; x.lineWidth = 1.6; x.beginPath(); x.arc(tx + 4.5, ty - 7, 3, Math.PI, 0); x.stroke(); tx += 14; } x.fillText(t, tx, ty); }
  const px = X(D.t); x.fillStyle = '#e03131'; x.fillRect(px - 1.5, 16, 3, 32); x.beginPath(); x.arc(px, 32, 7, 0, 7); x.fill();
}
function ntTick(ov) {
  const D = NTD; if (!D) return; const now = performance.now(), dt = Math.min(0.1, (now - D.clock) / 1000); D.clock = now;
  if (D.play && !D.busy && !D.drag && ov.isConnected) { const L = D.t1 - D.t0; D.t = D.t0 + (D.t - D.t0 + dt * D.sp) % L; if (D.t - D.t0 < dt * D.sp) D.loops++; ntPaint(ov); } requestAnimationFrame(() => NTD === D && ntTick(ov));
}
function ntSeek(ov, t) { const D = NTD; D.play = false; D.t = clamp(t, D.t0, Math.max(D.t0, D.t1 - 1e-4)); ntPaint(ov); ntBar(ov); ntHere(ov); }
function ntBar(ov) {
  const D = NTD, p = ov.querySelector('#ntPlay'), set = (q, on) => { const b = ov.querySelector(q); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }; p.textContent = D.play ? '⏸ Dừng' : '▶ Chạy lặp'; p.setAttribute('aria-pressed', D.play); for (const [v] of NT_SPEEDS) set(`[data-ntsp="${v}"]`, D.sp === v); set('#ntGa', D.ga); set('#ntGz', D.gz); set('#ntFull', D.full);
  ov.querySelector('#ntUndo').disabled = D.busy || !D.did.length || undoStack[undoStack.length - 1] !== D.did[D.did.length - 1];
}
// nút "Đặt ở frame đang xem" đổi chữ theo kim, không dựng lại cả bảng
const ntHere = ov => ov.querySelectorAll('[data-ntput]').forEach(b => { b.textContent = `Đặt ở frame ${ntAt(NTD.t) + 1}`; });

/* --- bảng bên --- */
function ntBody(ov) {
  const D = NTD, body = ov.querySelector('#ntBody'), y = body.scrollTop, M = ntMarks(), chip = (on, attr, name) => `<button class="chip${on ? ' on' : ''}" ${attr} aria-pressed="${on}">${name}</button>`, dis = D.busy ? ' disabled' : '';
  let h = `<div class="rjBtns bthWho" role="group" aria-label="Chọn vai">${D.chars.map(c => chip(c === D.ch, `data-ntc="${setEsc(c.id)}"`, setEsc(c.name))).join('')}</div>`;
  h += `<div class="rjF"><label>Lượt<select id="ntB">${D.beats.map((q, n) => { const m = Object.values(q.who[ntWho(D.ch)])[0].m; return `<option value="${setEsc(q.b)}"${q.b === D.b ? ' selected' : ''}>${n + 1}. ${rjHas(NH_ACTS, m.a) ? NH_ACTS[m.a] : 'Đoạn tự đặt'} · ${ntSec(q.t)}</option>`; }).join('')}<option value="${NT_NEW}"${D.b === NT_NEW ? ' selected' : ''}>Đoạn chưa có mốc</option></select></label></div>`;
  if (Object.keys(M).length > 1) h += `<div class="rjBtns" role="group" aria-label="Đoạn chạy lặp">${NT_SEGS.filter(([k]) => k === 'all' || (M.hit && M[k])).map(([k, n]) => chip(D.seg === k, `data-nts="${k}"`, n)).join('')}</div>`;
  h += `<div class="rjF"><label>Hình trước (frame)<input class="rjIn" id="ntA" type="number" inputmode="numeric" min="1" max="${S.frames.length - 1}" value="${D.a + 1}"></label><label>Hình sau (frame)<input class="rjIn" id="ntZ" type="number" inputmode="numeric" min="2" max="${S.frames.length}" value="${D.z + 1}"></label></div>`;
  if (D.clash) h += ntClashHtml(D.clash);
  h += '<h4>Ba mốc</h4>'; if (D.b === NT_NEW) h += '<div class="lbl">Tua tới đúng hình rồi bấm Đặt. Ba mốc phải theo thứ tự lấy đà, chạm, thu thế.</div>';
  for (const k of NH_ORDER) {
    const q = M[k], on = q && q.m.lk !== undefined, dr = q ? nhDrift(q) : 0;
    h += `<div class="ntRow" data-k="${k}"><div class="ntTop"><b>${NH_KINDS[k]}</b><span>${q ? `frame ${q.i + 1} · ${ntSec(q.t)}` : 'chưa đặt'}</span></div><div class="rjBtns">${q ? `<button class="chip${on ? ' on' : ''}" data-ntlock="${k}" aria-pressed="${!!on}"${dis}>${on ? '🔒 Đang khoá' : '🔓 Khoá'}</button><button class="chip" data-ntgo="${k}">Xem hình này</button>` : ''}<button class="chip" data-ntput="${k}"${on || D.busy ? ' disabled' : ''}>Đặt</button></div>${dr ? `<div class="rjMsg" data-lv="warn">Đã khoá ở ${ntSec(q.m.lk)} nhưng một công cụ khác làm mốc dời tới ${ntSec(q.t)}.</div><div class="rjBtns"><button class="chip" data-ntback="${k}"${dis}>Đưa về ${ntSec(q.m.lk)}</button><button class="chip" data-ntkeep="${k}"${dis}>Khoá ở chỗ mới</button></div>` : ''}</div>`;
  }
  const len = (k, p, q, n) => (p && q ? `<div class="ntLen"><label for="ntL${k}">${n}</label><button class="chip" data-ntd="${k},-1" aria-label="${n}: ngắn hơn 0,05 giây"${dis}>−</button><input class="rjIn" id="ntL${k}" data-ntl="${k}" inputmode="decimal" value="${ntNum(q.t - p.t)}"${dis}><button class="chip" data-ntd="${k},1" aria-label="${n}: dài hơn 0,05 giây"${dis}>+</button></div>` : '');
  const L = len('ant', M.ant, M.hit, 'Lấy đà → Chạm') + len('rec', M.hit, M.rec, 'Chạm → Thu thế'); if (L) h += `<h4>Độ dài (giây)</h4>${L}<div class="lbl">${M.hit && M.hit.m.lk !== undefined ? 'Mốc chạm đang khoá: đổi thời gian lấy đà thì lấy đà bắt đầu sớm hoặc muộn hơn, lúc chạm giữ nguyên.' : 'Mốc chạm chưa khoá: đổi thời gian lấy đà thì lúc chạm dời theo.'} Chỉ đổi thời lượng frame, không đổi dáng.</div>`;
  if (D.note) h += `<div class="rjMsg" role="status" id="ntNote">${setEsc(D.note)}</div>`; if (Object.values(M).some(q => q.src === 'own')) h += `<button class="chip" id="ntDrop"${dis}>Bỏ các mốc đã đặt của lượt này</button>`;
  body.innerHTML = h; body.scrollTop = y; ntWire(ov, body); ntHere(ov); ntBar(ov);
}
function ntClashHtml(C) {
  const names = C.plan.clash.map(ntMarkName);
  return `<div class="rjMsg ntClash" data-lv="error" role="alert" tabindex="-1"><b>Chưa đổi gì: hai mốc vướng nhau</b><ol>${names.map((n, j) => `<li><span>${setEsc(n)}</span>${C.plan.clash[j] ? `<button class="chip" data-ntcgo="${j}">Xem</button>` : ''}</li>`).join('')}</ol><div>${setEsc(C.plan.why)}. ${C.locks.length ? 'Chọn mốc được phép dời:' : 'Hãy chọn độ dài khác.'}</div><div class="rjBtns">${C.locks.map(q => `<button class="btn" data-ntfree="${setEsc(q.m.id)}">Mở khoá ${NH_KINDS[q.m.k]}${q.m.c === ntWho(NTD.ch) ? '' : ' của ' + setEsc(ntNameOf(q.m.c))} rồi đổi</button>`).join('')}<button class="btn" id="ntNo">Giữ nguyên</button></div></div>`;
}
/* đổi thời gian: make(free) → kết quả nhPlan. Vướng thì giữ make lại để chạy lại sau khi người dùng chọn mở khoá nào */
async function ntTry(ov, make, free = []) {
  const D = NTD, plan = make(free); D.note = '';
  if (!plan.ok) { const own = Object.values(ntMarks()), M = [...plan.clash.filter(Boolean), ...own].filter((q, j, L) => q.m.lk !== undefined && !free.includes(q.m.id) && L.findIndex(z => z.m.id === q.m.id) === j), use = M.filter(q => { const again = make([...free, q.m.id]); return again.ok || again.clash.some((z, j) => (z && z.m.id) !== (plan.clash[j] && plan.clash[j].m.id)); }); D.clash = { plan, make, free, locks: use }; D.play = false; ntBody(ov); const e = ov.querySelector('.ntClash'); e.scrollIntoView({ block: 'nearest' }); e.focus({ preventScroll: true }); return false; }
  D.clash = null; if (!plan.durs.length && !free.length) { ntBody(ov); return true; }
  const n = plan.shifted.length, film = Math.abs(plan.film) > 5e-4 ? ` Phim ${plan.film > 0 ? 'dài thêm' : 'ngắn đi'} ${ntSec(Math.abs(plan.film))}.` : '';
  return D.job(async () => { if (!await nhApply(plan, { unlock: free })) { toast('Phim vừa thay đổi, hãy thử lại'); return; } D.did.push(undoStack[undoStack.length - 1]); D.note = `Đã đổi.${n ? ` ${n} mốc không khoá dời theo.` : ' Các mốc khác giữ nguyên giờ.'}${film}`; });
}
async function ntPut(ov, k) {
  const D = NTD, i = ntAt(D.t), M = ntMarks(), n = NH_ORDER.indexOf(k), bad = NH_ORDER.find((z, j) => M[z] && z !== k && (j < n ? M[z].i >= i : M[z].i <= i)); if (bad) { toast(`Mốc ${NH_KINDS[k]} phải nằm ${NH_ORDER.indexOf(bad) < n ? 'sau' : 'trước'} mốc ${NH_KINDS[bad]} (frame ${M[bad].i + 1})`, 3000); return; }
  const old = M[k], any = Object.values(M)[0], b = D.b === NT_NEW ? newId() : D.b; await D.job(async () => { await nhSet([{ ...(old ? old.m : { c: ntWho(D.ch), k, b, a: any && any.m.a }), i }]); D.did.push(undoStack[undoStack.length - 1]); if (D.b === NT_NEW) { D.seg = 'own'; D.b = b; } D.note = `Đã đặt mốc ${NH_KINDS[k]} ở frame ${i + 1}.`; });
}
function ntWire(ov, body) {
  const D = NTD, all = (a, fn) => body.querySelectorAll(`[data-${a}]`).forEach(b => b.addEventListener('click', () => fn(b.dataset[a]))), on = (q, ev, fn) => { const b = body.querySelector(q); if (b) b.addEventListener(ev, () => fn(b)); }, again = () => { ntRange(); ntBody(ov); ntPaint(ov); }, M = ntMarks(), len = (k, sec) => ntTry(ov, free => nhLen(D.b, ntWho(D.ch), k, sec, { free })), cur = k => (k === 'ant' ? M.hit.t - M.ant.t : M.rec.t - M.hit.t);
  all('ntc', id => { const t = D.t; D.ch = D.chars.find(c => c.id === id); D.clash = null; D.note = ''; const keep = D.b; ntRead(); if (D.b !== keep || D.b === NT_NEW) ntPick(t); again(); });
  on('#ntB', 'change', b => { D.b = b.value; D.seg = b.value === NT_NEW ? 'own' : 'all'; if (b.value === NT_NEW) [D.a, D.z] = ntAround(D.ch, ntAt(D.t)); D.clash = null; D.note = ''; const B = D.beats.find(q => q.b === D.b); if (B) D.t = B.t; ntRange(); D.t = D.t0; again(); });
  all('nts', k => { D.seg = k; ntRange(); D.t = D.t0; again(); });
  for (const [q, z] of [['#ntA', 0], ['#ntZ', 1]]) on(q, 'change', b => { const v = Math.round(+b.value) - 1, n = S.frames.length - 1; if (Number.isFinite(v)) { if (z) { D.z = clamp(v, 1, n); D.a = Math.min(D.a, D.z - 1); } else { D.a = clamp(v, 0, n - 1); D.z = Math.max(D.z, D.a + 1); } D.seg = 'own'; } again(); });
  all('ntgo', k => ntSeek(ov, M[k].t)); all('ntput', k => ntPut(ov, k));
  all('ntlock', k => D.job(async () => { const q = M[k], lock = q.m.lk === undefined; await nhLock(q.m.id, lock); D.did.push(undoStack[undoStack.length - 1]); D.clash = null; D.note = lock ? `Đã khoá mốc ${NH_KINDS[k]} ở ${ntSec(q.t)}.` : `Đã mở khoá mốc ${NH_KINDS[k]}.`; }));
  all('ntback', k => ntTry(ov, free => { const q = M[k]; return nhPlan([{ id: q.m.id, t: q.m.lk }], { free: [...free, q.m.id] }); })); all('ntkeep', k => D.job(async () => { await nhLock(M[k].m.id, true); D.did.push(undoStack[undoStack.length - 1]); D.note = ''; }));
  all('ntd', v => { const [k, s] = v.split(','); len(k, Math.max(0.02, Math.round((cur(k) + s * 0.05) * 1000) / 1000)); });
  body.querySelectorAll('[data-ntl]').forEach(b => b.addEventListener('change', () => { const v = parseFloat(b.value.replace(',', '.')); if (v > 0 && v < 600) len(b.dataset.ntl, v); else { toast('Nhập số giây lớn hơn 0'); ntBody(ov); } }));
  all('ntfree', id => ntTry(ov, D.clash.make, [...D.clash.free, id])); on('#ntNo', 'click', () => { D.clash = null; ntBody(ov); });
  all('ntcgo', j => { const q = D.clash.plan.clash[j]; if (q.t < D.t0 || q.t >= D.t1) { D.seg = 'own'; D.a = Math.min(D.a, q.i); D.z = Math.max(D.z, q.i); ntRange(); } ntSeek(ov, q.t); });
  on('#ntDrop', 'click', () => D.job(async () => { await nhRemove(Object.values(M).filter(q => q.src === 'own').map(q => q.m.id)); D.did.push(undoStack[undoStack.length - 1]); D.note = 'Đã bỏ các mốc đã đặt.'; }));
}
// lượt gần giây t nhất của vai đang chọn; không có lượt nào thì hai keyframe quanh đó
function ntPick(t) { const D = NTD, L = D.beats; if (!L.length) { D.b = NT_NEW; D.seg = 'own'; [D.a, D.z] = ntAround(D.ch, ntAt(t)); return; } const far = B => { const q = Object.values(B.who[ntWho(D.ch)]).map(m => m.t); return Math.max(0, Math.min(...q) - t, t - Math.max(...q)); }; D.b = [...L].sort((a, b) => far(a) - far(b))[0].b; D.seg = 'all'; }

async function ntDialog(rid) {
  const chars = bthChars(), stop = html => modal({ title: 'Khoảng chuyển giữa hai thế', html: `<p>${html}</p>`, buttons: [{ label: 'Đã hiểu', value: 1, primary: true }] });
  if (!chars.length) { await stop('Chưa có nhân vật ghép nào. Lấy một nhân vật từ Kho trước.'); return; } if (S.frames.length < 2) { await stop('Cần ít nhất 2 frame: một frame thế trước và một frame thế sau.'); return; }
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating(); histFlush(); const root = vwRootOf(rid), P = ntPrefs();
  const D = NTD = { chars, ch: chars.find(c => root && c.group.includes(root)) || chars[0], b: NT_NEW, seg: 'all', a: 0, z: 1, t: frameStartTimes()[S.cur], sp: NT_SPEEDS.some(([v]) => v === P.sp) ? P.sp : 1, play: true, ga: P.ga !== false, gz: P.gz !== false, full: !!P.full, did: [], busy: false, clash: null, note: '', wait: new Set(), pics: null, loops: 0, clock: performance.now() }; ntRead(); ntPick(D.t); ntRange(); D.t = D.t0;
  const chip = (id, t, a = '') => `<button class="chip" id="${id}" ${a}>${t}</button>`;
  try {
    await modal({ title: 'Khoảng chuyển giữa hai thế', html: `<div class="rjWrap c3Wrap bthWrap ntWrap"><div class="rjStage"><div class="r3Stick"><div class="c3View" style="--ar:1.2"><canvas id="ntCv" aria-label="Đoạn chuyển chạy lặp, có bóng mờ hình trước và hình sau"></canvas></div><canvas id="ntBar" aria-hidden="true"></canvas><div class="rjBtns bthBar">${chip('ntPrev', '◀', 'aria-label="Frame trước"')}${chip('ntPlay', '')}${chip('ntNext', '▶', 'aria-label="Frame sau"')}${NT_SPEEDS.map(([v, n]) => `<button class="chip" data-ntsp="${v}" aria-label="Tốc độ ${n}">${n}</button>`).join('')}<span class="lbl" id="ntAt"></span></div><div class="rjBtns bthBar">${chip('ntGa', `<i style="background:${NT_COL.a}"></i>Bóng trước`)}${chip('ntGz', `<i style="background:${NT_COL.z}"></i>Bóng sau`)}${chip('ntFull', 'Cả khung')}${chip('ntUndo', '↶ Hoàn tác')}</div></div></div><div class="rjSide"><div id="ntBody"></div></div></div>`, buttons: [{ label: 'Đóng', value: null }],
      onOpen: ov => {
        ov.querySelector('.dlg').classList.add('rjDlg', 'r3Dlg'); const $o = q => ov.querySelector(q), redo = () => { ntRead(); ntRange(); ntBody(ov); ntPaint(ov); }, step = d => { const i = clamp(ntAt(D.t) + d, D.a, D.z); ntSeek(ov, D.T[i]); }, play = () => { D.play = !D.play; ntBar(ov); ntHere(ov); };
        // 1 việc ghi vào dự án: khoá nút trong lúc chạy, giữ nguyên frame đang xem dù giờ của nó đổi
        D.job = async fn => { if (D.busy) return false; D.busy = true; const id = S.frames[ntAt(D.t)].id; ntBody(ov); try { await fn(); } finally { D.busy = false; if (NTD === D) { D.T = frameStartTimes(); D.t = D.T[Math.max(0, S.frames.findIndex(f => f.id === id))]; redo(); } } return true; };
        $o('#ntPrev').addEventListener('click', () => step(-1)); $o('#ntNext').addEventListener('click', () => step(1)); $o('#ntPlay').addEventListener('click', play);
        ov.querySelectorAll('[data-ntsp]').forEach(b => b.addEventListener('click', () => { D.sp = +b.dataset.ntsp; D.play = true; ntPrefSave(); ntBar(ov); }));
        for (const [q, k] of [['#ntGa', 'ga'], ['#ntGz', 'gz'], ['#ntFull', 'full']]) $o(q).addEventListener('click', () => { D[k] = !D[k]; if (k === 'full') D.pics = null; ntPrefSave(); ntBar(ov); ntPaint(ov); });
        $o('#ntUndo').addEventListener('click', () => D.job(async () => { D.did.pop(); D.clash = null; D.note = ''; await undo(); }));
        const bar = $o('#ntBar'), at = e => { const r = bar.getBoundingClientRect(); ntSeek(ov, D.t0 + (e.clientX - r.left - D.bar.pad) / D.bar.k); };
        bar.addEventListener('pointerdown', e => { D.drag = true; bar.setPointerCapture(e.pointerId); at(e); }); bar.addEventListener('pointermove', e => { if (D.drag) at(e); }); for (const n of ['pointerup', 'pointercancel']) bar.addEventListener(n, () => { D.drag = false; });
        ov.addEventListener('keydown', e => { if (e.key === 'Escape') return; e.stopPropagation(); if (e.target.closest('input,select')) return; if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); play(); } else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); });
        ntBody(ov); requestAnimationFrame(() => { if (NTD !== D) return; D.pics = null; ntPaint(ov); ntTick(ov); });
      } });
  } finally { NTD = null; }
}
$('#ntBtn').addEventListener('click', () => ntDialog(ppSel));
