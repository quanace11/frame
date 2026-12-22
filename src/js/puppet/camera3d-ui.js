/* ===== 🎥 Bảng Camera 3D: mở từ Menu → Xem, 🔎 Tìm hoặc 🧊 Xương 3D =====
   Trái: khung hình thật nhìn qua máy (frame nháp c3Shot, chưa ghi). Kéo ngang = bay quanh, kéo dọc = lên cao / xuống thấp, chụm 2 ngón hoặc
   lăn chuột = gần / xa. Phải: thanh trượt, phông 3D, keyframe, động tác máy. Mỗi nút ghi = 1 bước hoàn tác. C3D = trạng thái bảng đang mở. */
let C3D = null;
const C3_EASE = [['inout', 'Êm 2 đầu'], ['linear', 'Đều'], ['out', 'Chậm dần'], ['in', 'Nhanh dần'], ['hold', 'Giữ rồi nhảy (cắt cảnh)']];
const C3_SL = [['a', 'Bay quanh', -180, 180, '°', c => c.a, (c, v) => { c.a = v; }], ['zoom', 'Gần / xa', 25, 400, '%', c => stgD() / c.d * 100, (c, v) => { const ty = c3Foot(c); c.d = stgD() * 100 / v; c3Hold(c, ty); }], ['h', 'Độ cao máy', 10, 300, '%', c => c.h * 100, (c, v) => { const ty = c3Foot(c); c.h = v / 100; c3Hold(c, ty); }], ['o', 'Hình sang trái / phải', -50, 50, '%', c => c.o * stgD() / c.d / W * 100, (c, v) => { c.o = v / 100 * W * c.d / stgD(); }], ['v', 'Hình lên / xuống', -100, 100, '%', c => c.v / H * 100, (c, v) => { c.v = v / 100 * H; }]];
// giữ chỗ chân của điểm nhìn đứng yên trên khung khi đổi khoảng cách / độ cao
const c3Foot = c => c3View(C3D.st, c, c.x, c.z, 0).y, c3Hold = (c, y) => { c.v += y - c3Foot(c); };
const c3Lay = () => lyrRoots().filter(r => !(r.vw && vwAngleOf(r.vw.k) != null) && r.c && !(r.ob || r.bp || r.em || r.pinr));   // layer 1 góc: đứng trên sàn hay không là do người dùng chọn
// frame có tranh ở lớp Nền (không phải giấy trắng) mà không có phông 3D / nền dài
function c3Flat(i) {
  const f = S.frames[i], b = bgOf(f); if (c3BackOf(f) || f.pan || !b || !b.canvas) return false; const c = makeCanvas(24, 24), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b.canvas, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data;
  for (let n = 0; n < d.length; n += 4) if (d[n + 3] > 12 && Math.min(d[n], d[n + 1], d[n + 2]) < 245) return true; return false;
}
function c3Load(i) {
  const D = C3D, k = c3At(i); D.i = i; D.st = c3StageOf(i); D.bk = D.st.bk || ''; D.ids = Object.keys(D.st.on).filter(id => c3Lay().some(r => r.id === id)); D.who = 'all'; D.c = k ? { ...k } : c3Fit(i, D.people(), 0) || c3Base(0, 0); D.e = (c3KeyOf(S.frames[i]) || {}).e || 'inout'; D.base = c3Sig();
}
const c3Sig = () => JSON.stringify([c3Norm(C3D.c).c, C3D.bk, [...C3D.ids].sort()]);
function c3Paint(ov) {
  const D = C3D; if (!D) return; const cv = ov.querySelector('#c3Cv'), i = D.play ? D.play.i : D.i, c = D.play ? c3At(i) || D.c : D.c; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  c3Shot(i, c, { bk: D.bk || null, ids: D.ids, cv }); ov.querySelector('#c3At').textContent = `Frame ${i + 1}/${S.frames.length}`;
  if (!D.play) ov.querySelector('#c3State').textContent = c3Sig() !== D.base || !c3Keys(D.i).length ? '• Góc này chưa ghi' : c3KeyOf(S.frames[D.i]) ? '◆ Frame này là keyframe camera' : '〰 Máy đang chạy giữa 2 keyframe';
}
const c3Soon = ov => { if (C3D && !C3D.raf) C3D.raf = requestAnimationFrame(() => { if (!C3D) return; C3D.raf = 0; c3Paint(ov); }); };
function c3Vals(ov) { for (const [id, , lo, hi, u, get] of C3_SL) { const e = ov.querySelector(`#c3s-${id}`); if (!e) continue; let v = get(C3D.c); if (id === 'a') v = wrapRad(v * DEG) / DEG; e.value = clamp(Math.round(v), lo, hi); e.closest('.r3Row').querySelector('output').textContent = Math.round(v) + u; } }
function c3Body(ov) {
  const D = C3D, body = ov.querySelector('#c3Body'), y = body.scrollTop, K = c3Keys(D.i), lay = c3Lay(), all = D.people(), no3 = vwAll().filter(g => { const r = vwShown(S.frames[D.i], g); return r && !r3At(g[0].vw.g, D.i); });
  ov.querySelector('#c3Prev').disabled = D.i < 1; ov.querySelector('#c3Next').disabled = D.i >= S.frames.length - 1; ov.querySelector('#c3Play').disabled = K.length < 2; ov.querySelector('#c3Tabs').innerHTML = [['cam', '🎥 Góc máy'], ['move', `◆ Chuyển động (${K.length})`]].map(([k, n]) => `<button class="chip${D.tab === k ? ' on' : ''}" data-c3t="${k}">${n}</button>`).join('');
  const warn = [...no3.map(g => `<div class="rjMsg" data-lv="warn">! ${setEsc(vwCharName(g))} chưa có keyframe 3D nên máy xoay mà hình không đổi góc. <button class="chip" data-c3on="${g[0].vw.g}">🧊 Cho đứng yên bằng 3D cả cảnh</button></div>`), c3Flat(D.i) && !D.bk ? '<div class="rjMsg" data-lv="warn">! Nền đang dùng là tranh phẳng nên không xoay theo máy. Chọn một phông 3D bên dưới, hoặc dùng 🌄 Nền dài.</div>' : ''].join('');
  if (D.tab === 'cam') body.innerHTML = `${warn}<h4>Nhìn vào</h4><div class="rjBtns"><button class="chip${D.who === 'all' ? ' on' : ''}" data-c3w="all">👥 Mọi người, vừa khung</button>${all.length > 1 ? all.map(id => `<button class="chip${D.who === id ? ' on' : ''}" data-c3w="${id}">${setEsc(c3Name(id))}</button>`).join('') : ''}</div>
<h4>Vị trí máy</h4>${C3_SL.map(([id, n, a, b, u]) => r3Slide(id, n, a, b, 0, u).replaceAll('r3s-', 'c3s-')).join('')}
<h4>Phông 3D (xoay theo máy)</h4><div class="rjBtns"><button class="chip${D.bk ? '' : ' on'}" data-c3b="">Không</button>${Object.entries(C3_BK).map(([k, n]) => `<button class="chip${D.bk === k ? ' on' : ''}" data-c3b="${k}">${n}</button>`).join('')}</div><p class="lbl">Phông và sân khấu áp cho cả cảnh khi bạn đặt keyframe.</p>
${lay.length ? `<h4>Layer 1 góc đứng trên sàn</h4><p class="lbl">Layer được chọn to nhỏ và dời chỗ theo máy, luôn quay mặt về phía người xem.</p>${lay.map(r => `<label class="vwChk"><input type="checkbox" data-c3l="${r.id}"${D.ids.includes(r.id) ? ' checked' : ''}> ${setEsc(r.lname || r.name || 'Layer')}</label>`).join('')}` : ''}`;
  else body.innerHTML = `${warn}<p class="lbl">Bắt đầu từ frame ${D.i + 1} với góc máy đang xem.</p><h4>🎬 Động tác máy</h4><div class="rjF"><label>Kiểu<select id="c3Mv">${[['orbit', '🔄 Bay quanh'], ['push', '🔍 Đẩy vào gần'], ['pull', '🔭 Lùi ra xa'], ['crane', '🏗 Nâng máy lên cao']].map(([k, n]) => `<option value="${k}"${k === D.mv ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label id="c3DegL"${D.mv === 'orbit' ? '' : ' hidden'}>Góc bay (độ)<input type="number" class="rjIn" id="c3Deg" min="-720" max="720" value="${D.deg}"></label><label>Số frame<input type="number" class="rjIn" id="c3N" min="1" max="600" value="${D.n}"></label></div><p class="lbl">Cảnh ngắn hơn thì app thêm frame ở cuối cảnh.</p><button class="btn" id="c3Go">🎬 Tạo chuyển động máy</button>
<h4>◆ Keyframe camera của cảnh</h4>${K.map(i => { const k = c3KeyOf(S.frames[i]); return `<div class="r3Key"><button class="rjRow${i === D.i ? ' on' : ''}" data-c3k="${i}"><span class="rjNm"><b>Frame ${i + 1}</b><small>${Math.round(k.c.a)}° · ${Math.round(stgD() / k.c.d * 100)}% · ${C3_EASE.find(q => q[0] === k.e)?.[1] || ''}</small></span></button><button class="chip" data-c3del="${i}" aria-label="Bỏ keyframe camera ở frame ${i + 1}">🗑</button></div>`; }).join('') || '<p class="lbl">Chưa có. Chỉnh góc rồi bấm ◆ Đặt keyframe.</p>'}
<div class="rjF"><label>Từ frame này tới keyframe sau<select id="c3E">${C3_EASE.map(([k, n]) => `<option value="${k}"${k === D.e ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>${K.length ? '<button class="btn" id="c3Off">✕ Tắt camera 3D của cảnh này</button>' : ''}`;
  body.scrollTop = y; c3Vals(ov); const on = (q, fn) => { const e = body.querySelector(q); if (e) e.addEventListener('click', fn); }, each = (a, fn) => body.querySelectorAll(`[data-${a}]`).forEach(b => b.addEventListener('click', () => fn(b.dataset[a], b))), again = () => { c3Body(ov); c3Paint(ov); };
  each('c3w', v => { c3Halt(ov); D.who = v; const c = c3Fit(D.i, v === 'all' ? all : [v], D.c.a, v === 'all' ? 1 : 1.1); if (c) D.c = c; again(); }); each('c3b', v => { D.bk = v; again(); });
  body.querySelectorAll('[data-c3l]').forEach(e => e.addEventListener('change', () => { D.ids = e.checked ? [...D.ids, e.dataset.c3l] : D.ids.filter(q => q !== e.dataset.c3l); again(); }));
  each('c3on', async g => { const grp = vwAll().find(q => q[0].vw.g === g), [a, b] = c3Scene(D.i), k = grp && r3Start(grp, D.i); if (!k) return; if (!await modal({ title: '🧊 Dùng xương 3D cả cảnh?', html: `<p>${setEsc(vwCharName(grp))} sẽ đứng thẳng, yên một chỗ từ frame ${a + 1} tới ${b + 1}. Dáng bạn đã tạo ở các frame đó được thay (↶ hoàn tác được).</p>`, buttons: [{ label: 'Thôi', value: false }, { label: 'Đồng ý', value: true, primary: true }] })) return; await c3Do(ov, () => r3Write(grp, a === b ? [[a, { ...k, end: 1 }]] : [[a, { ...k, e: 'linear', end: 0 }], [b, { ...k, end: 1 }]], { force: true }), true); });
  body.querySelectorAll('.r3Row').forEach(row => { const q = C3_SL.find(x => x[0] === row.dataset.r3row); row.querySelector('input').addEventListener('input', e => { c3Halt(ov); q[6](D.c, +e.target.value); c3Vals(ov); c3Soon(ov); }); row.querySelector('[data-r3z]').addEventListener('click', () => { q[6](D.c, { a: 0, zoom: 100, h: 100, o: 0, v: 0 }[q[0]]); c3Vals(ov); c3Paint(ov); }); });
  const num = (q, a, b) => { const v = Math.round(+body.querySelector(q).value); return clamp(Number.isFinite(v) ? v : a, a, b); }, mv = body.querySelector('#c3Mv'); if (mv) mv.addEventListener('change', () => { D.mv = mv.value; D.n = num('#c3N', 1, 600); c3Body(ov); });
  on('#c3Go', () => { D.n = num('#c3N', 1, 600); D.deg = num('#c3Deg', -720, 720); c3Do(ov, async () => { const n = D.n, list = c3Move(D.i, D.c, D.mv, { n, deg: D.deg, ids: D.who === 'all' ? D.people() : null }), [, b] = c3Scene(D.i), more = D.i + n - b; await c3Write(D.i, list, { ...c3Opt(), clear: false, add: more > 0 ? { at: b + 1, n: more } : null }); toast(`✓ Máy chạy từ frame ${D.i + 1} tới ${D.i + n + 1}. Bấm ▶ để xem`, 2600); }); });
  each('c3k', async v => { if (await c3Leave(ov)) { c3Halt(ov); c3Load(+v); again(); } }); each('c3del', v => c3Do(ov, () => c3Write(D.i, [[+v, null]])));
  const e = body.querySelector('#c3E'); if (e) e.addEventListener('change', () => { D.e = e.value; if (c3KeyOf(S.frames[D.i])) c3Do(ov, () => c3Write(D.i, [[D.i, c3Norm(D.c, D.e)]], c3Opt())); });
  on('#c3Off', () => c3Do(ov, () => c3Write(D.i, [], { clear: true, bk: null })));
}
const c3Name = id => { const r = ppPart(id); return r ? (r.vw ? vwCharName(vwGroup(id)) : r.lname || r.name) || 'Layer' : ''; };
const c3Opt = () => ({ bk: C3D.bk || null, ids: C3D.ids, off: c3Lay().map(r => r.id).filter(id => !C3D.ids.includes(id)) });
// 🔄 Bay quanh: máy lùi (và nâng / hạ hình) vừa đủ để không ai ra khỏi khung ở mọi góc của vòng bay, mọi frame trong đoạn
function c3Clear(i, c0, ids, n, turn) {
  const st = c3StageOf(i, ids), P = [], y = c3View(st, c0, c0.x, c0.z, 0).y, N = Math.max(8, Math.ceil(Math.abs(turn) / 10)); for (let j = i; j <= Math.min(i + n, c3Scene(i)[1]); j++) P.push(...c3Spots(j, ids));
  for (let d = c0.d; P.length && d < stgD() * 8; d *= 1.03) {
    const c = { ...c0, d }; c.v += y - c3View(st, c, c.x, c.z, 0).y; let top = Infinity, bot = -Infinity, fit = true;
    for (let k = 0; fit && k <= N; k++) { const q = { ...c, a: c.a + turn * k / N }; fit = P.every(p => { const v = c3View(st, q, p.X, p.Z, 0); top = Math.min(top, v.y - p.s * v.s); bot = Math.max(bot, v.y + p.low * v.s); return !v.near && Math.abs(v.x - W / 2) + p.w * p.s * v.s < W * 0.44 && p.s * v.s < H * 0.7; }); }
    if (fit && bot - top < H * 0.88) { c.v += Math.max(0, H * 0.06 - top) - Math.max(0, bot - H * 0.94); return c; }
  }
  return c0;
}
// động tác máy từ frame i: [[frame, key], …]
function c3Move(i, c, kind, o) {
  if (kind === 'orbit' && o.ids && o.ids.length) c = c3Clear(i, c, o.ids, o.n, o.deg === undefined ? 90 : o.deg);
  const to = { ...c }, st = c3StageOf(i), y = c3View(st, c, c.x, c.z, 0).y; if (kind === 'orbit') to.a = c.a + (o.deg === undefined ? 90 : o.deg); if (kind === 'push') to.d = c.d / 1.7; if (kind === 'pull') to.d = c.d * 1.7; if (kind === 'crane') to.h = c.h * 2.2; to.v += y - c3View(st, to, to.x, to.z, 0).y;
  return [[i, c3Norm(c, kind === 'orbit' && Math.abs(o.deg) >= 360 ? 'linear' : 'inout')], [i + o.n, c3Norm(to, 'inout')]];
}
async function c3Do(ov, fn, keep) { const D = C3D; if (!D || D.busy) return; c3Halt(ov); D.busy = true; const { c, bk, ids } = D; try { await fn(); if (C3D !== D) return; c3Load(Math.min(D.i, S.frames.length - 1)); if (keep) Object.assign(D, { c, bk, ids }); } finally { D.busy = false; } if (C3D === D) { c3Body(ov); c3Paint(ov); } }
const c3Commit = ov => c3Do(ov, async () => { const D = C3D, i = D.i; await c3Write(i, [[i, c3Norm(D.c, D.e)]], c3Opt()); if (S.cur !== i) await selectFrame(i); toast(`◆ Đã đặt keyframe camera ở frame ${i + 1}`, 2200); });
async function c3Leave(ov) { if (c3Sig() === C3D.base) return true; const v = await modal({ title: 'Góc máy này chưa ghi', html: `<p>Đặt thành keyframe camera ở frame ${C3D.i + 1} trước khi đi tiếp?</p>`, buttons: [{ label: 'Quay lại', value: null }, { label: 'Bỏ góc này', value: 'drop' }, { label: '◆ Đặt keyframe', primary: true, value: 'go' }] }); if (v === 'go') await c3Commit(ov); return !!v; }
function c3Halt(ov) { const D = C3D; if (!D || !D.play) return; clearTimeout(D.play.t); D.play = null; ov.querySelector('#c3Play').textContent = '▶ Xem cảnh'; c3Paint(ov); }
function c3PlayIn(ov) {
  const D = C3D; if (D.play) return c3Halt(ov); const [a, b] = c3Scene(D.i); D.play = { i: a, t: 0 }; ov.querySelector('#c3Play').textContent = '⏹ Dừng';
  const step = () => { if (C3D !== D || !D.play) return; const t0 = performance.now(); c3Paint(ov); D.play.t = setTimeout(() => { if (!D.play) return; D.play.i = D.play.i >= b ? a : D.play.i + 1; step(); }, Math.max(0, clamp(S.frames[D.play.i].dur, 30, 2000) - (performance.now() - t0))); }; step();
}
function c3DragOn(ov, cv) {
  const P = new Map(); let ref = null; const start = () => { const q = [...P.values()]; ref = { c: { ...C3D.c }, y: c3Foot(C3D.c), n: q.length, x0: q.reduce((s, p) => s + p.x, 0) / (q.length || 1), y0: q.reduce((s, p) => s + p.y, 0) / (q.length || 1), g: q.length > 1 ? Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y) : 0 }; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); c3Halt(ov); cv.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); start(); });
  cv.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId) || !ref) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); const q = [...P.values()], c = C3D.c, w = cv.getBoundingClientRect().width, dx = q.reduce((s, p) => s + p.x, 0) / q.length - ref.x0, dy = q.reduce((s, p) => s + p.y, 0) / q.length - ref.y0; Object.assign(c, ref.c);
    if (q.length > 1) { c.d = clamp(ref.c.d * ref.g / Math.max(10, Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y)), stgD() / 4, stgD() * 4); c.o += dx / w * W * c.d / stgD(); c3Hold(c, ref.y + dy / w * W); } else { c.a = Math.round((ref.c.a - dx / w * 180) * 10) / 10; c.h = clamp(ref.c.h + dy / w * 2, 0.1, 3); c3Hold(c, ref.y); }
    c3Vals(ov); c3Soon(ov);
  });
  const up = e => { P.delete(e.pointerId); if (P.size) start(); else ref = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); c3Halt(ov); const c = C3D.c, y = c3Foot(c); c.d = clamp(c.d * Math.exp(e.deltaY * 0.0012), stgD() / 4, stgD() * 4); c3Hold(c, y); c3Vals(ov); c3Soon(ov); }, { passive: false });
}
async function c3Dialog() {
  if (!vwAll().length && !lyrRoots().length) { toast('Thêm nhân vật trước, rồi mở 🎥 Camera 3D', 3000); return; } if (playing) stopPlay();
  for (const f of S.frames.slice(...(([a, b]) => [a, b + 1])(c3Scene(S.cur)))) if (c3Keys().length) await ensureLoaded(f); await ensureLoaded(curFrame()); const b0 = bgOf(curFrame()); if (b0) await ensureLoaded(b0);
  C3D = { tab: 'cam', mv: 'orbit', deg: 90, n: 24, people: () => { const f = S.frames[C3D.i], v = vwAll().map(g => vwShown(f, g)).filter(Boolean).map(r => r.id), o = C3D.ids.filter(id => ppPart(id)); return v.length || o.length ? [...v, ...o] : c3Lay().slice(0, 1).map(r => r.id); } }; const D = C3D; D.i = S.cur; D.ids = []; c3Load(S.cur);
  if (!Object.keys(D.st.on).length) { D.ids = c3Lay().map(r => r.id); D.c = c3Fit(D.i, D.ids, 0) || D.c; }
  let esc = null, next = null;
  try {
    await modal({ title: '🎥 Camera 3D', dismissable: false,
      html: `<div class="rjWrap c3Wrap"><div class="rjStage"><div class="r3Stick"><div class="c3View" style="--ar:${W / H}"><canvas id="c3Cv" aria-label="Khung hình nhìn qua máy quay"></canvas></div><small class="lbl">Kéo ngang: bay quanh · kéo dọc: lên cao, xuống thấp · chụm 2 ngón: gần, xa</small></div>
<div class="rjBtns r3Dirs">${[-90, -45, 0, 45, 90, 180].map(a => `<button class="chip" data-c3a="${a}">${a}°</button>`).join('')}</div>
<div class="rjBtns"><button class="chip" id="c3Prev" aria-label="Frame trước">◀</button><b id="c3At"></b><button class="chip" id="c3Next" aria-label="Frame sau">▶</button><button class="chip" id="c3Play">▶ Xem cảnh</button></div><div class="lbl" id="c3State" role="status"></div></div>
<div class="rjSide"><div class="rjScroll" id="c3Tabs"></div><div id="c3Body"></div></div></div>`,
      buttons: [{ label: 'Đóng', value: null, action: async () => (await c3Leave(D.ov) ? undefined : false) }, { label: '🥋 Đánh nhau 3D', value: 1, action: async () => { if (!await c3Leave(D.ov)) return false; next = f3Dialog; } }, { label: '◆ Đặt keyframe', primary: true, value: 1, action: async () => { await c3Commit(D.ov); return false; } }],
      onOpen: (ov, close) => {
        const $o = q => ov.querySelector(q); D.ov = ov; $o('.dlg').classList.add('rjDlg', 'r3Dlg'); ov.addEventListener('keydown', e => e.stopPropagation()); c3DragOn(ov, $o('#c3Cv'));
        ov.querySelectorAll('[data-c3a]').forEach(b => b.addEventListener('click', () => { c3Halt(ov); const a = +b.dataset.c3a, c = c3Fit(D.i, D.who === 'all' ? D.people() : [D.who], a, D.who === 'all' ? 1 : 1.1); if (c) D.c = c; else D.c.a = a; c3Vals(ov); c3Paint(ov); }));
        for (const [q, d] of [['#c3Prev', -1], ['#c3Next', 1]]) $o(q).addEventListener('click', async () => { if (await c3Leave(ov)) { c3Halt(ov); const i = clamp(D.i + d, 0, S.frames.length - 1); await ensureLoaded(S.frames[i]); const b = bgOf(S.frames[i]); if (b) await ensureLoaded(b); c3Load(i); c3Body(ov); c3Paint(ov); } });
        $o('#c3Play').addEventListener('click', () => c3PlayIn(ov)); $o('#c3Tabs').addEventListener('click', e => { const b = e.target.closest('[data-c3t]'); if (b) { D.tab = b.dataset.c3t; c3Body(ov); } });
        esc = async e => { if (e.key !== 'Escape' || [...document.querySelectorAll('.ov')].pop() !== ov) return; e.preventDefault(); e.stopPropagation(); if (await c3Leave(ov)) close(null); }; document.addEventListener('keydown', esc, true); c3Body(ov); c3Paint(ov);
      } });
  } finally { if (D.play) clearTimeout(D.play.t); if (D.raf) cancelAnimationFrame(D.raf); if (esc) document.removeEventListener('keydown', esc, true); C3D = null; }
  if (next) return next();
}
