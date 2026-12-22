/* ===== 📐 Bảng Hiệu chuẩn đa góc (R2.5, docs/rig-r25.md): mở từ 🔄 Góc nhân vật, Menu → Nhân vật hoặc 🔎 Tìm =====
   Sửa trên BẢN NHÁP (RCD.draft: rootId → cal của rig-calib.js), "✓ Áp dụng" mới ghi mọi góc đã sửa trong 1 bước hoàn tác (rcWrite).
   Hình, khớp, dáng trên timeline không bao giờ bị sửa ở đây (trừ nút bỏ vòng thừa, có hỏi trước).
   Hai khung hình (hoặc 1 khung xếp chồng) cùng vẽ trong hệ nhân vật chuẩn, cùng tỉ lệ: đường ngang nào cũng so được giữa 2 góc. ===== */
let RCD = null;   // bảng đang mở (API đọc biến này để báo BUSY)
const RC_TABS = [['fit', '📏 Cỡ, chỗ đứng'], ['feet', '👣 Bàn chân'], ['dir', '🦴 Hướng xương'], ['grip', '🗡 Điểm cầm'], ['check', '🩺 Kiểm tra']];
const RC_SIDE = { L: 'trái', R: 'phải' };
const RC_HOT = { skullTop: ['Đỉnh sọ', '#e0314b'], ground: ['Mặt đất', '#0b7285'], groundL: ['Trái', '#2f7bff'], groundR: ['Phải', '#d61f7f'], rootOrigin: ['Tâm', '#7a5b00'], gripL: ['Cầm trái', '#2f7bff'], gripR: ['Cầm phải', '#d61f7f'], aim: ['Hướng cầm', '#e8590c'], palm: ['Lòng bàn tay', '#19803f'] };
const rcR1 = v => Math.round(v * 10) / 10, rcDeg = v => rcR1(rcAngleNorm(v)) + '°';
const rcSigned = v => (v > 0 ? '+' : '') + Math.round(v) + '°', rcRoot = id => ppPart(id), rcGroupD = () => RCD.ids.map(rcRoot).filter(Boolean);
const rcViewName = r => { const a = vwAngleOf(r.vw.k); return (a == null ? '' : a + '° ') + VW_KINDS[r.vw.k]; };
const rcMapD = r => { const c = RCD.draft.get(r.id); if (c.map) return c.map; if (!RCD.maps.has(r.id)) RCD.maps.set(r.id, rcMap(r)); return RCD.maps.get(r.id); };
// bản nháp kèm mapping đã tính sẵn (đoán khớp 1 lần cho cả phiên), chỉ để đo và vẽ
const rcFull = r => ({ ...RCD.draft.get(r.id), map: rcMapD(r) });
const rcDrafts = () => new Map(rcGroupD().map(r => [r.id, rcFull(r)]));
// góc chưa hiệu chuẩn thì xếp như app đang làm (cả khung hình cao bằng nhau) để vẫn thấy hình mà so
function rcEff(r) {
  const c = rcFull(r); if (rcDone(c)) return c; const ref = rcRefRoot(rcGroupD(), RCD.draft), k = rcDone(RCD.draft.get(ref.id)) ? RCD.draft.get(ref.id).s : 1;
  return { ...c, s: vwRestH(ref.id) / Math.max(1, vwRestH(r.id)) * k, o: vwStand({ pp: {} }, r.id) || { x: r.px, y: r.py }, d: { x: 0, y: 0 } };
}
const rcKey = c => { if (!c) return 'null'; const m = c.map, q = { ...c }; delete q.map; return JSON.stringify([rcBlank(q) ? null : q, m || null]); };
const rcDirtyIds = () => RCD.ids.filter(id => rcRoot(id) && rcKey(RCD.draft.get(id)) !== RCD.base.get(id));
function rcKeep() { RCD.undo.push(new Map(RCD.draft)); if (RCD.undo.length > 60) RCD.undo.shift(); }
const rcPut = (id, fn, keep = true) => { if (keep) rcKeep(); const c = rjCopy(RCD.draft.get(id)); fn(c); RCD.draft.set(id, c); };
// sửa mapping R2 trong nháp: chép đủ mapping (cả phần app đoán) để không làm mất khớp nào
const rcPutMap = (r, fn, keep = true) => { const was = rcMapD(r); rcPut(r.id, c => { c.map = rjCopy(was); if (!c.map.k) c.map.k = r.vw.k; fn(c.map); }, keep); };
// chạy tự căn trên nháp; mapping chỉ mượn để đo thì không giữ lại
function rcRunAuto(opt) { const R = rcAuto(rcGroupD(), { ...opt, drafts: rcDrafts() }); rcKeep(); for (const [id, c] of R.drafts) { const n = { ...c }; if (!RCD.draft.get(id).map) delete n.map; RCD.draft.set(id, n); } return R; }

/* --- khung hình --- */
const rcRefH = () => { const R = rcRef(rcGroupD(), rcDrafts()); return (R && R.height) || (R ? vwRestH(R.root.id) * rcEff(R.root).s : 100); };
// lệch của từng mốc so với góc chuẩn, theo % chiều cao: [{id, dy, dx, pct, lv}]. Mốc thiếu ở 1 trong 2 góc → pct null
function rcDeviate(r) {
  const R = rcRefRoot(rcGroupD(), RCD.draft), H = rcRefH(), get = q => { const c = rcEff(q), m = rcMeasure(q, c), T = rcMat(q, c); return id => { const p = id === 'center' ? m.center : m[id]; return p && mApply(T, p.x, p.y); }; }, a = get(r), b = get(R);
  return [...Object.keys(RC_MARKS), 'center'].map(id => { const p = a(id), q = b(id); if (!p || !q) return { id, pct: null, lv: 'none' }; const pct = (id === 'center' ? p.x - q.x : id === 'ground' ? p.y : id === 'skullTop' ? p.y + H : p.y - q.y) / H * 100, hard = ['skullTop', 'ground', 'center'].includes(id), A = Math.abs(pct); return { id, pct, lv: A <= (hard ? 1 : 4) ? 'ok' : A <= 3 || !hard ? 'confirm' : 'error' }; });
}
// 1 góc vẽ ra canvas riêng rồi mới đặt lên, để độ mờ áp cho cả người
function rcPaintDoll(x, V, r, cal, alpha, fl, noWeapon) {
  const c = makeCanvas(x.canvas.width, x.canvas.height), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.setTransform(V.k * V.dpr, 0, 0, V.k * V.dpr, V.tx * V.dpr, V.ty * V.dpr);
  rcDrawView(g, r, cal, { fl, weapon: RCD.sword && RCD.tab === 'grip' && !noWeapon ? RCD.weapon : null, side: RCD.hand }); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = alpha; x.drawImage(c, 0, 0); x.restore();
}
function rcText(x, t, px, py, col, size = 12) { x.font = `600 ${size}px sans-serif`; x.textBaseline = 'middle'; x.lineWidth = 4; x.strokeStyle = '#fff'; x.strokeText(t, px, py); x.fillStyle = col; x.fillText(t, px, py); }
function rcHandles(r, cal, T) {
  const D = RCD, m = rcMeasure(r, cal), M = ppMats(rcPose(r, cal)), out = [], add = (id, p) => { if (p) out.push({ id, ...mApply(T, p.x, p.y) }); };
  if (D.tab === 'fit') { add('skullTop', m.skullTop); add('rootOrigin', m.center && { x: m.center.x, y: m.center.y }); }
  if (D.tab === 'fit' || D.tab === 'feet') { add('groundL', m.groundL); add('groundR', m.groundR); if (cal.marks.ground) add('ground', m.ground); }
  if (D.tab === 'grip') {
    const s = D.hand, G = rcWeaponMat(r, s, cal, M), L = 0.13 * rcRefH();
    if (G) add('grip' + s, { x: G.M[4], y: G.M[5] });
    if (G) for (const [id, Q] of [['aim', G.M], ['palm', G.palm]]) { const q = mMul(T, Q), n = Math.hypot(q[0], q[1]) || 1; out.push({ id, x: q[4] + q[0] / n * L * (id === 'aim' ? 1 : 0.7), y: q[5] + q[1] / n * L * (id === 'aim' ? 1 : 0.7), from: { x: q[4], y: q[5] } }); }
  }
  return out;
}
function rcPaint(cv, id, edit) {
  const D = RCD, r = rcRoot(id), { x, w, h } = r3Fit(cv); if (!r) return; const dpr = Math.min(2, window.devicePixelRatio || 1), H = rcRefH(), z = D.zoom, k = Math.min(h * 0.78 / H, w * 0.95 / (H * 0.62)) * z.k, V = { k, dpr, tx: w / 2 + z.x, ty: h * 0.93 + z.y };
  const cal = rcEff(r), fl = edit && D.fl, T = rcMat(r, cal, fl), R = rcRefRoot(rcGroupD(), D.draft), over = edit && D.mode === 'over' && D.cmp && D.cmp !== id;
  if (over) rcPaintDoll(x, V, rcRoot(D.cmp), rcEff(rcRoot(D.cmp)), 1, false, true);
  rcPaintDoll(x, V, r, cal, over ? D.op : D.bones ? 0.72 : 1, fl);
  const at = p => ({ x: p.x * k + V.tx, y: p.y * k + V.ty }), hline = (y, col, name, dash) => { const Y = y * k + V.ty; if (Y < -2 || Y > h + 2) return; x.setLineDash(dash ? [6, 5] : []); x.strokeStyle = col; x.lineWidth = dash ? 1.25 : 2; x.beginPath(); x.moveTo(0, Y); x.lineTo(w, Y); x.stroke(); x.setLineDash([]); rcText(x, name, 4, clamp(Y - 8, 8, h - 8), col, 11); };
  if (D.lines) {
    const mr = rcMeasure(R, rcEff(R)), Tr = rcMat(R, rcEff(R)); hline(0, '#0b7285', 'Mặt đất'); hline(-H, '#e0314b', 'Đỉnh sọ', true); if (mr.shoulder) hline(mApply(Tr, mr.shoulder.x, mr.shoulder.y).y, '#7048e8', 'Vai', true); if (mr.hip) hline(mApply(Tr, mr.hip.x, mr.hip.y).y, '#19803f', 'Hông', true);
    x.setLineDash([3, 5]); x.strokeStyle = '#7a5b00'; x.lineWidth = 1.25; x.beginPath(); x.moveTo(V.tx, 0); x.lineTo(V.tx, h); x.stroke(); x.setLineDash([]);
  }
  if (D.bones) {
    const sk = rcSkeleton(r, cal, fl), J = sk.joints; x.lineCap = 'round';
    for (const b of [...RJ_BONES, { from: 'chest', to: 'shoulderL', side: 'L' }, { from: 'chest', to: 'shoulderR', side: 'R' }, { from: 'pelvis', to: 'hipL', side: 'L' }, { from: 'pelvis', to: 'hipR', side: 'R' }]) { if (!J[b.from] || !J[b.to]) continue; const a = at(J[b.from]), c = at(J[b.to]); x.setLineDash(J[b.from].estimated || J[b.to].estimated ? [5, 5] : []); for (const [wd, col] of [[5, '#fff'], [2.5, r3Side(b.side)]]) { x.lineWidth = wd; x.strokeStyle = col; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(c.x, c.y); x.stroke(); } }
    x.setLineDash([]); for (const [n, q] of Object.entries(J)) { const p = at(q); x.beginPath(); x.arc(p.x, p.y, 4, 0, 7); x.fillStyle = r3Side(/[LR]$/.test(n) ? n.slice(-1) : null); x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke(); if (D.names) rcText(x, RJ_J.get(n).name, p.x + 7, p.y, '#111', 11); }
  }
  const marks = edit ? rcHandles(r, cal, T).map(q => ({ ...q, ...at(q), from: q.from && at(q.from) })) : []; if (edit) cv.rc = { V, T, cal, marks, id }; else return;
  for (const q of marks) {
    const [name, col] = RC_HOT[q.id], big = D.sel === q.id; if (q.from) { x.lineWidth = 5; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(q.from.x, q.from.y); x.lineTo(q.x, q.y); x.stroke(); x.lineWidth = 2.5; x.strokeStyle = col; x.stroke(); }
    const s = big ? 10 : 8; x.beginPath(); if (/^ground/.test(q.id)) { x.moveTo(q.x, q.y); x.lineTo(q.x + s, q.y + s * 1.5); x.lineTo(q.x - s, q.y + s * 1.5); x.closePath(); } else if (q.id === 'skullTop') { x.moveTo(q.x, q.y); x.lineTo(q.x + s, q.y - s * 1.5); x.lineTo(q.x - s, q.y - s * 1.5); x.closePath(); } else x.arc(q.x, q.y, s, 0, 7);
    x.fillStyle = col; x.fill(); x.lineWidth = big ? 3 : 2; x.strokeStyle = big ? '#111' : '#fff'; x.stroke(); const feet = marks.filter(v => /^ground[LR]/.test(v.id)), left = feet.length > 1 && feet.includes(q) && feet.every(v => v.x >= q.x);   // 2 chân sát nhau: chữ quay ra 2 phía
    rcText(x, name, left ? q.x - 13 - x.measureText(name).width : Math.min(w - 78, q.x + 13), q.y + (q.id === 'skullTop' ? -9 : /^ground/.test(q.id) ? 9 : 0), col, big ? 13 : 11);
  }
}
let rcRaf = 0;
function rcDraw(ov) { if (rcRaf) return; rcRaf = requestAnimationFrame(() => { rcRaf = 0; if (RCD && RCD.ov === ov) rcDrawNow(ov); }); }
function rcDrawNow(ov) { rcPaint(ov.querySelector('#rcEditCv'), RCD.edit, true); const c = ov.querySelector('#rcRefCv'); if (c.offsetParent && RCD.cmp) rcPaint(c, RCD.cmp, false); }

/* --- kéo trên hình --- */
// đặt mốc id vào điểm p (hệ nhân vật đang hiện) của góc đang sửa; g = trạng thái lúc bắt đầu kéo
function rcPlace(id, g, p, keep) {
  const r = rcRoot(g.id), map = rcMapD(r), M = ppMats(rcPose(r, g.cal)), loc = pid => { const I = rcInv(mMul(g.T, M[pid])); return I && mApply(I, p.x, p.y); };
  if (id === 'aim' || id === 'palm') {
    const G = rcGrip(r, RCD.hand, g.cal); if (!G) return; const I = rcInv(mMul(g.T, M[G.partId])), c = mApply(mMul(g.T, M[G.partId]), G.x, G.y), dx = p.x - c.x, dy = p.y - c.y; if (!I || Math.hypot(dx, dy) < 1e-6) return;
    const a = Math.atan2(I[1] * dx + I[3] * dy, I[0] * dx + I[2] * dy) / DEG; rcPut(r.id, q => { q.grip[RCD.hand] = { ...(q.grip[RCD.hand] || {}), ...(id === 'aim' ? { a: rcR1(rcAngleNorm(a - G.w - G.o)), p: G.p } : { p: rcR1(rcAngleNorm(a - G.w)) }) }; }, keep); return;
  }
  if (id === 'skullTop' || id === 'ground') {
    const old = g.cal.marks[id], h = rjHas(map.joints, 'head') && map.joints.head, s = rcMeasure(r, g.cal).standing[0], a = s && map.anchors['ground' + s], pid = (old && ppPart(old.partId) && old.partId) || (id === 'skullTop' ? h && h.partId : a && a.partId) || r.id, l = loc(pid); if (l) rcPut(r.id, q => { q.marks[id] = { partId: pid, x: l.x, y: l.y }; }, keep); return;
  }
  const s = id.slice(-1), old = rjHas(map.anchors, id) && map.anchors[id], j = /^ground/.test(id) ? ['foot', 'ankle', 'knee', 'hip'] : /^grip/.test(id) ? ['hand', 'wrist', 'elbow', 'shoulder'] : [], near = j.map(n => map.joints[n + s]).find(b => b && b.partId && ppPart(b.partId)), pid = (old && old.partId && ppPart(old.partId) && old.partId) || (near && near.partId) || r.id, l = loc(pid);
  if (l) rcPutMap(r, m => { m.anchors[id] = { partId: pid, type: 'point', ...rjPt(l), source: 'manual' }; }, keep);
}
function rcWirePane(ov, cv, edit) {
  const pts = new Map(), pos = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }; let act = null, pinch = null;
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = pos(e); pts.set(e.pointerId, p); const z = { ...RCD.zoom };
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z }; act = null; return; }
    const hit = edit && !RCD.put && cv.rc && cv.rc.marks.map(m => ({ m, d: Math.hypot(m.x - p.x, m.y - p.y) - (RCD.sel === m.id ? 6 : 0) })).filter(q => q.d < 26).sort((a, b) => a.d - b.d)[0]; act = { p, z, hit: hit && hit.m, g: cv.rc, moved: false };
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; const p = pos(e); pts.set(e.pointerId, p);
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], k = clamp(pinch.z.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, 0.5, 8), s = k / pinch.z.k; RCD.zoom = { k, x: pinch.z.x * s, y: pinch.z.y * s }; rcDraw(ov); return; }
    if (!act || (!act.moved && Math.hypot(p.x - act.p.x, p.y - act.p.y) < 6)) return; const first = !act.moved, dx = p.x - act.p.x, dy = p.y - act.p.y; act.moved = true;
    if (act.hit) { RCD.sel = act.hit.id; const V = act.g.V; rcPlace(act.hit.id, act.g, { x: (act.hit.x + dx - V.tx) / V.k, y: (act.hit.y + dy - V.ty) / V.k }, first); }
    else if (edit && RCD.move) { const V = act.g.V, c = act.g.cal; rcPut(act.g.id, q => { q.s = c.s; q.o = { ...c.o }; q.d = { x: c.d.x + dx / V.k * (RCD.fl ? -1 : 1), y: c.d.y + dy / V.k }; }, first); }
    else RCD.zoom = { k: act.z.k, x: act.z.x + dx, y: act.z.y + dy };
    rcDraw(ov);
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return; if (pinch) { if (!pts.size) pinch = null; return; } const a = act; act = null; if (!a) return;
    if (!a.moved && a.hit) RCD.sel = a.hit.id;
    else if (!a.moved && edit && RCD.put && a.g) { const V = a.g.V; rcPlace(RCD.put, a.g, { x: (a.p.x - V.tx) / V.k, y: (a.p.y - V.ty) / V.k }, true); RCD.sel = RCD.put; RCD.put = null; }
    rcSync(ov);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}

/* --- bảng bên --- */
const rcRow = (id, name, v, min, max, step, unit) => `<div class="rcuRow" data-rcn="${id}"><label for="rcn-${id}">${name}</label><input type="number" id="rcn-${id}" value="${v}" step="${step}" inputmode="decimal"><span>${unit}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${name}"></div>`;
const rcSel = (id, name, v, opts) => `<label>${name}<select data-rcs="${id}">${opts.map(([k, n]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
function rcDevHtml(r) {
  const D = rcDeviate(r); return `<table class="rjTb rcuDev"><tr><th>Mốc</th><th>Lệch so với góc chuẩn</th></tr>${D.map(q => `<tr data-rcd="${q.id}" data-lv="${q.lv}"><td>${rjIcon(q.lv)} ${q.id === 'center' ? 'Tâm (ngang)' : RC_MARKS[q.id]}</td><td>${q.pct === null ? 'thiếu dữ liệu' : `${q.pct > 0.05 ? '+' : ''}${rcR1(q.pct) || 0}%`}</td></tr>`).join('')}</table><small>% của chiều cao nhân vật. Vai, hông, gối lệch vài % là bình thường vì mỗi góc vẽ một kiểu; đỉnh sọ và mặt đất nên dưới 1%.</small>`;
}
function rcFitHtml(r, cal) {
  const D = RCD, e = rcEff(r), H = rcRefH(), R = rcRefRoot(rcGroupD(), D.draft), done = rcDone(cal), c0 = D.span.get(r.id) || e.s; D.span.set(r.id, c0);
  return `${done ? '' : '<div class="rjMsg" data-lv="warn">! Góc này chưa hiệu chuẩn: đang xếp tạm theo cả khung hình (tính cả tóc búi).</div>'}
<div class="rjBtns"><button class="btn primary" data-rca="all">🪄 Hiệu chuẩn tất cả góc</button></div>
<div class="rjBtns"><button class="btn" data-rca="height">Tự căn chiều cao</button><button class="btn" data-rca="ground">Tự căn mặt đất</button><button class="btn" data-rca="center">Tự căn tâm</button></div>
<div class="rjF">${rcSel('ref', 'Góc chuẩn (các góc khác theo góc này)', R.id, rcGroupD().map(q => [q.id, rcViewName(q)]))}</div>
${rcRow('h', 'Chiều cao tham chiếu', rcR1(H), rcR1(H * 0.5), rcR1(H * 2), 1, 'px')}
${rcRow('s', 'Cỡ của góc này', Math.round(e.s * 10000) / 10000, Math.round(c0 * 600) / 1000, Math.round(c0 * 1600) / 1000, 0.001, '×')}
${rcRow('x', 'Lệch ngang', rcR1(e.d.x), -Math.round(H / 4), Math.round(H / 4), 0.5, 'px')}${rcRow('y', 'Lệch dọc', rcR1(e.d.y), -Math.round(H / 4), Math.round(H / 4), 0.5, 'px')}
<p class="lbl">Kéo ▼ đỉnh sọ, ▲ bàn chân, ● tâm trên hình nếu app đoán lệch, rồi bấm nút tự căn. Đỉnh sọ không tính tóc búi, mũ.</p>
<div class="rjBtns">${cal.marks.skullTop ? '<button class="btn" data-rcz="skullTop">↺ Đỉnh sọ: để app đo</button>' : ''}<button class="btn" data-rca="reset">↺ Đặt lại góc này</button><button class="btn" data-rca="restore">⟲ Khôi phục dữ liệu ban đầu</button></div>${rcDevHtml(r)}`;
}
function rcFeetHtml(r, cal) {
  const m = rcMeasure(r, rcFull(r)), src = { manual: 'bạn đặt', auto: 'app đo', estimated: 'ước lượng' };
  return `<p class="lbl">Kéo mũi nhọn ▲ tới đúng chỗ bàn chân chạm đất. App không coi cả 2 chân luôn chạm đất.</p>${['L', 'R'].map(s => `<h4>Chân ${RC_SIDE[s]} (của nhân vật)</h4><div class="rjF">${rcSel('feet' + s, 'Trạng thái ở dáng nghỉ', cal.feet[s] || '', [['', `Để app xét (${RC_FEET[m.feet[s]].toLowerCase()})`], ...Object.entries(RC_FEET)])}</div><small>${m['ground' + s] ? `Điểm chạm đất: ${src[m.source['ground' + s]] || 'có'}` : '○ Chưa có điểm chạm đất'}</small><div class="rjBtns"><button class="btn${RCD.put === 'ground' + s ? ' primary' : ''}" data-rcput="ground${s}">${RCD.put === 'ground' + s ? 'Chạm vào hình…' : m['ground' + s] ? '📍 Đặt lại' : '📍 Đặt điểm ảo'}</button></div>`).join('')}
<h4>Mặt đất của góc này</h4><div class="rjF">${rcSel('stand', 'Chân trụ mặc định', cal.stand || '', [['', 'Để app xét'], ['L', 'Chân trái'], ['R', 'Chân phải'], ['both', 'Cả hai chân']])}</div>
<p>${m.standing.length ? `Đang tính mặt đất theo: <b>chân ${m.standing.map(s => RC_SIDE[s]).join(' và ')}</b>` : cal.marks.ground ? 'Đang dùng điểm mặt đất bạn đặt.' : '✕ Chưa chân nào chạm đất: đặt điểm mặt đất riêng.'}</p>
<div class="rjBtns"><button class="btn${RCD.put === 'ground' ? ' primary' : ''}" data-rcput="ground">${RCD.put === 'ground' ? 'Chạm vào hình…' : '📍 Điểm mặt đất riêng'}</button>${cal.marks.ground ? '<button class="btn" data-rcz="ground">✕ Bỏ điểm riêng</button>' : ''}<button class="btn primary" data-rca="ground">Tự căn mặt đất</button></div>`;
}
function rcDirHtml(r, cal) {
  const e = rcEff(r), sk = rcSkeleton(r, e, false), iss = rcAngleIssues(r, rcFull(r)), rest = rcMapD(r).rest, how = { manual: 'bạn chọn', measured: 'đo từ hình', view: 'theo hướng mặt', unknown: 'chưa rõ' }, H = rcRefH(), R = rcRefRoot(rcGroupD(), RCD.draft), SR = R === r ? null : rcSkeleton(R, rcEff(R), false).bones;
  const bend = (id, name, s) => rcSel('bend' + id, name, cal.dir[id] || '', [['', `Để app xét (${sk.bend[id] && sk.bend[id].sign ? (sk.bend[id].sign > 0 ? 'sang trái hình' : 'sang phải hình') + ', ' + how[sk.bend[id].source] : 'chưa rõ'})`], [1, `${s} gập sang trái hình`], [-1, `${s} gập sang phải hình`]]);
  return `<h4>Dáng nghỉ của góc này</h4><p>${rest ? `✓ Đang dùng ${rest.frameId ? 'dáng lấy từ frame' : 'hình gốc'}.` : 'Đang dùng hình gốc (mọi mảnh chưa xoay).'}</p><div class="rjBtns"><button class="btn" data-rcrest="draw">🖼 Hình gốc</button><button class="btn" data-rcrest="frame">📌 Dáng ở frame ${S.cur + 1}</button></div>
<h4>Góc xoay bất thường</h4>${iss.length ? iss.map(q => `<div class="rjMsg" data-lv="${q.spin ? 'info' : 'warn'}">${q.spin ? 'ℹ' : '!'} <b>${setEsc(q.name)}</b>: ${rcR1(q.deg)}° = ${rcR1(q.base)}° + ${q.turns} vòng · ${q.where === 'rest' ? 'dáng nghỉ' : `${q.frames.length} frame`}${q.spin ? ' (vòng xoay có chủ đích, giữ nguyên)' : ''}</div>`).join('') + (iss.some(q => q.fixable) ? '<div class="rjBtns"><button class="btn" id="rcFix">Xem và bỏ vòng thừa…</button></div>' : '') : '<p>✓ Không có góc nào vượt quá 1 vòng.</p>'}
<h4>Phía gập</h4><div class="rjF">${['L', 'R'].map(s => bend('elbow' + s, `Khuỷu tay ${RC_SIDE[s]}`, 'Bàn tay')).join('')}${['L', 'R'].map(s => bend('knee' + s, `Gối ${RC_SIDE[s]}`, 'Bàn chân')).join('')}</div>
<h4>Hướng mũi chân</h4>${['L', 'R'].map(s => rcRow('foot' + s, `Chân ${RC_SIDE[s]}`, sk.dir['foot' + s] ? rcR1(sk.dir['foot' + s].angle) : 0, -180, 180, 1, '°')).join('')}<small>0° = sang phải hình, 90° = xuống dưới.</small>
<h4>Xương lúc nghỉ</h4><table class="rjTb"><tr><th>Xương</th><th>Dài</th><th>Hướng</th><th>Giới hạn</th></tr>${RJ_BONES.filter(b => sk.bones[b.id]).map(b => { const q = sk.bones[b.id]; return `<tr><td>${b.name}</td><td>${rcR1(q.lengthChar / H * 100)}%</td><td>${rcDeg(q.angle)}${SR && SR[b.id] ? ` <small>(${rcSigned(rcAngleDiff(SR[b.id].angle, q.angle))})</small>` : ''}</td><td>${q.limits ? q.limits.map(v => Math.round(v) + '°').join(' … ') : '–'}</td></tr>`; }).join('') || '<tr><td colspan="4">Chưa có đủ khớp để đo</td></tr>'}</table><small>Dài = % chiều cao, trên hình của góc này. Số trong ngoặc = lệch so với góc chuẩn, theo đường ngắn nhất. Giới hạn góc đặt ở 🔧 Sửa khớp.</small>`;
}
function rcGripHtml(r) {
  const D = RCD, g = rcGrip(r, D.hand, rcFull(r)), on = v => (v ? ' on' : '');
  return `<div class="rjBtns">${['R', 'L'].map(s => `<button class="chip${on(D.hand === s)}" data-rch="${s}">Tay ${RC_SIDE[s]}</button>`).join('')}</div><h4>Vũ khí thử</h4><div class="rjBtns"><button class="chip${on(!D.sword)}" data-rcw="">Tắt</button>${Object.entries(RC_WEAPONS).map(([k, n]) => `<button class="chip${on(D.sword && D.weapon === k)}" data-rcw="${k}">${n}</button>`).join('')}</div>
${g ? `<p>${g.source === 'manual' ? '✓ Hướng cầm bạn đặt.' : '! App đang đoán hướng cầm (vuông góc cẳng tay).'} Trên mảnh <b>${setEsc(rjPartName(g.partId))}</b>.</p>${rcRow('ga', 'Hướng cầm', rcR1(g.a), -180, 180, 1, '°')}${rcRow('gp', 'Hướng lòng bàn tay', rcR1(g.p), -180, 180, 1, '°')}${rcRow('gw', 'Bù xoay cổ tay', rcR1(g.w), -90, 90, 1, '°')}${rcRow('go', 'Bù hướng vũ khí', rcR1(g.o), -180, 180, 1, '°')}<div class="rjBtns"><button class="btn" data-rcz="grip">↺ Để app đoán</button></div>` : `<div class="rjMsg" data-lv="warn">! Chưa có điểm cầm của tay ${RC_SIDE[D.hand]} ở góc này.</div>`}
<div class="rjBtns"><button class="btn${D.put === 'grip' + D.hand ? ' primary' : ''}" data-rcput="grip${D.hand}">${D.put === 'grip' + D.hand ? 'Chạm vào lòng bàn tay…' : '📍 Đặt điểm cầm'}</button></div><small>Kéo ● để dời điểm cầm, kéo đầu 2 mũi tên để xoay hướng. Vũ khí ở đây chỉ để thử, đạo cụ trên timeline không đổi.</small>`;
}
const rcIssuesOf = r => rcDeviate(r).filter(q => q.lv !== 'ok').length + (rcDone(RCD.draft.get(r.id)) ? 0 : 1);
function rcSync(ov) {
  const D = RCD, $o = q => ov.querySelector(q), r = rcRoot(D.edit), cal = D.draft.get(D.edit), ref = rcRefRoot(rcGroupD(), D.draft), body = $o('#rcBody'), y = body.scrollTop, W = $o('.rjWrap');
  $o('#rcViews').innerHTML = rcGroupD().map(q => { const dirty = rcKey(D.draft.get(q.id)) !== D.base.get(q.id); return `<button class="chip${q.id === D.edit ? ' on' : ''}" data-rcv="${q.id}">${rcDone(D.draft.get(q.id)) ? '✓' : '○'} ${rcViewName(q)}${q === ref ? ' · chuẩn' : ''}${dirty ? ' •' : ''}</button>`; }).join('');
  $o('#rcCmp').innerHTML = rcGroupD().filter(q => q.id !== D.edit).map(q => `<option value="${q.id}"${q.id === D.cmp ? ' selected' : ''}>${rcViewName(q)}${q === ref ? ' (chuẩn)' : ''}</option>`).join('') || '<option value="">Chỉ có 1 góc</option>';
  W.classList.toggle('one', D.mode === 'over' || !D.cmp); W.dataset.pane = D.pane; $o('#rcOpRow').hidden = D.mode !== 'over'; $o('#rcEditCap').textContent = 'Đang chỉnh: ' + rcViewName(r) + (D.fl ? ' (hình lật)' : '') + (rcDone(cal) ? '' : ' · chưa hiệu chuẩn'); $o('#rcRefCap').textContent = D.cmp ? 'So với: ' + rcViewName(rcRoot(D.cmp)) : '';
  for (const [q, v] of [['side', D.mode === 'side'], ['over', D.mode === 'over'], ['lines', D.lines], ['bones', D.bones], ['names', D.names], ['fl', D.fl], ['move', D.move]]) { const b = $o(`[data-rct="${q}"]`); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); }
  ov.querySelectorAll('[data-rcp]').forEach(b => b.classList.toggle('on', b.dataset.rcp === D.pane)); $o('[data-rct="undo"]').disabled = !D.undo.length;
  const bad = rcIssuesOf(r); $o('#rcTabs').innerHTML = RC_TABS.map(([k, n]) => `<button class="chip${k === D.tab ? ' on' : ''}" data-rctab="${k}">${n}${k === 'check' && bad ? ` (!${bad})` : ''}</button>`).join('');
  body.innerHTML = D.tab === 'fit' ? rcFitHtml(r, cal) : D.tab === 'feet' ? rcFeetHtml(r, cal) : D.tab === 'dir' ? rcDirHtml(r, cal) : D.tab === 'grip' ? rcGripHtml(r) : rcCheckHtml(r); body.scrollTop = y;
  const n = rcDirtyIds().length; $o('#rcState').textContent = D.put ? '👆 Chạm vào hình để đặt điểm' : D.move ? '✥ Kéo trên hình để dời góc đang chỉnh' : n ? `• ${n} góc có thay đổi chưa áp dụng` : 'Chưa có thay đổi nào';
  rcWireBody(ov, r); rcDraw(ov);
}
function rcCheckHtml(r) {
  const q = rcReport(rcGroupD(), { drafts: rcDrafts() }).rows.find(v => v.rootId === r.id && v.source === 'own'), st = q && RC_ST[q.status], lv = { error: 'error', missing: 'warn', check: 'warn', info: 'info' }, ic = { error: '✕', missing: '○', check: '!', info: 'ℹ' };
  return `<div class="rjBtns"><button class="btn primary" id="rcTurn">🔄 Xoay thử 360°</button><button class="btn" id="rcRep">📊 Báo cáo mọi hướng</button></div>
${q ? `<h4>Góc ${rcViewName(r)}</h4><p id="rcVerdict" data-st="${q.status}"><span class="rjSt" data-st="${st[2]}">${st[0]}</span> <b>${st[1]}</b></p>${q.issues.map(i => `<div class="rjMsg" data-lv="${lv[i.level]}">${ic[i.level]} ${setEsc(i.text)}</div>`).join('') || '<p>Không thấy vấn đề nào.</p>'}` : '<p>Góc này nằm ngoài 8 hướng chuẩn nên chỉ so mốc.</p>'}<h4>So từng mốc</h4>${rcDevHtml(r)}`;
}
// số trong ô → nháp
function rcSetNum(id, v, keep) {
  const D = RCD, r = rcRoot(D.edit); if (!rcNum(v)) return;
  if (id === 'h') { if (v < 10 || v > 20000) return; if (keep) rcKeep(); const F = rcDrafts(); rcSetHeight(rcGroupD(), F, v); for (const [k, c] of F) { const n = { ...c }; if (!D.draft.get(k).map) delete n.map; D.draft.set(k, n); } return; }
  if (id === 's' || id === 'x' || id === 'y') { const e = rcEff(r); if (id === 's' && !(v >= 0.02 && v <= 50)) return; rcPut(r.id, c => { c.s = id === 's' ? v : e.s; c.o = { ...e.o }; c.d = { ...e.d, ...(id === 's' ? {} : { [id]: v }) }; }, keep); return; }
  if (/^foot/.test(id)) { rcPut(r.id, c => { c.dir[id] = rcAngleNorm(v); }, keep); return; }
  const g = rcGrip(r, D.hand, rcFull(r)); if (g) rcPut(r.id, c => { c.grip[D.hand] = { a: g.a, p: g.p, w: g.w, o: g.o, [id.slice(-1)]: rcAngleNorm(v) }; }, keep);
}
function rcSayAuto(R) {
  const miss = R.items.filter(q => q.missing.length), guess = R.items.filter(q => q.method === 'body'), nm = q => rcViewName(rcRoot(q.rootId));
  toast(miss.length ? `⚠ ${miss.map(q => `${nm(q)} thiếu ${q.missing.map(k => (RC_MARKS[k] || { center: 'tâm', scale: 'cỡ' }[k] || k).toLowerCase()).join(', ')}`).join('; ')}` : guess.length ? `✓ Đã căn. ${guess.map(nm).join(', ')}: đỉnh sọ khó đo nên app căn theo vai + hông, hãy xem lại` : '✓ Đã căn trên bản nháp. Xem trước rồi bấm Áp dụng', 4000);
}
function rcWireBody(ov, r) {
  const D = RCD, body = ov.querySelector('#rcBody'), each = (q, fn) => body.querySelectorAll(q).forEach(fn), again = () => rcSync(ov);
  each('[data-rcn]', row => {
    const [num, rng] = row.querySelectorAll('input'); let live = false;
    rng.addEventListener('input', () => { rcSetNum(row.dataset.rcn, +rng.value, !live); live = true; num.value = rng.value; rcDraw(ov); }); rng.addEventListener('change', again);
    num.addEventListener('change', () => { if (num.value !== '') rcSetNum(row.dataset.rcn, +num.value, true); again(); });
  });
  each('[data-rcs]', s => s.addEventListener('change', () => {
    const k = s.dataset.rcs, v = s.value;
    if (k === 'ref') { rcKeep(); const F = rcDrafts(); rcSetRef(rcGroupD(), F, v); for (const [id, c] of F) { const n = { ...c }; if (!D.draft.get(id).map) delete n.map; D.draft.set(id, n); } D.span.clear(); if (v !== D.edit) D.cmp = v; }
    else rcPut(r.id, c => { if (k === 'stand') { if (v) c.stand = v; else delete c.stand; } else if (/^feet/.test(k)) { if (v) c.feet[k.slice(-1)] = v; else delete c.feet[k.slice(-1)]; } else { if (v) c.dir[k.slice(4)] = +v; else delete c.dir[k.slice(4)]; } });
    again();
  }));
  each('[data-rca]', b => b.addEventListener('click', async () => {
    const a = b.dataset.rca; if (a === 'all') { rcSayAuto(rcRunAuto({})); D.span.clear(); } else if (a === 'reset') { rcPut(r.id, c => { const ref = c.ref; for (const k of Object.keys(c)) delete c[k]; Object.assign(c, rcOf(null)); if (ref) c.ref = 1; }); toast('↺ Góc này trở về chưa hiệu chuẩn (bấm Áp dụng để ghi)'); }
    else if (a === 'restore') await rcRestoreAsk(); else { if (!rcDone(D.draft.get(rcRefRoot(rcGroupD(), D.draft).id)) && rcRefRoot(rcGroupD(), D.draft) !== r) rcRunAuto({ roots: [rcRefRoot(rcGroupD(), D.draft).id] }); rcSayAuto(rcRunAuto({ roots: [r.id], only: [a] })); }
    if (RCD) again();
  }));
  each('[data-rcz]', b => b.addEventListener('click', () => { const k = b.dataset.rcz; rcPut(r.id, c => { if (k === 'grip') delete c.grip[D.hand]; else delete c.marks[k]; }); again(); }));
  each('[data-rcput]', b => b.addEventListener('click', () => { D.put = D.put === b.dataset.rcput ? null : b.dataset.rcput; D.pane = 'edit'; again(); }));
  each('[data-rch]', b => b.addEventListener('click', () => { D.hand = b.dataset.rch; D.put = null; again(); })); each('[data-rcw]', b => b.addEventListener('click', () => { D.sword = !!b.dataset.rcw; if (D.sword) D.weapon = b.dataset.rcw; again(); }));
  each('[data-rcrest]', b => b.addEventListener('click', () => { const f = b.dataset.rcrest === 'frame' ? curFrame() : null, was = rcDone(D.draft.get(r.id)); rcPutMap(r, m => { m.rest = rjRestMake(r, m, f); m.rest = rcRestFixed(m).rest; }); if (was) { rcRunAuto({ roots: [r.id] }); D.undo.pop(); } again(); toast(f ? '📌 Dáng nghỉ lấy từ frame này (góc đã đưa về trong 1 vòng)' : '🖼 Dáng nghỉ là hình gốc', 2500); }));
  const fix = body.querySelector('#rcFix'); if (fix) fix.addEventListener('click', async () => { await rcFixAsk(r); if (RCD) again(); });
  const turn = body.querySelector('#rcTurn'); if (turn) turn.addEventListener('click', () => rcTurnOpen(D.gid, { drafts: rcDrafts(), angle: vwAngleOf(r.vw.k) || 0 }));
  const rep = body.querySelector('#rcRep'); if (rep) rep.addEventListener('click', () => rcReportDialog(D.gid, { drafts: rcDrafts() }));
}
// bỏ vòng thừa: xem số cũ → mới rồi mới làm
async function rcFixAsk(r) {
  const L = rcAngleIssues(r, rcFull(r)).filter(q => q.fixable), rest = L.filter(q => q.where === 'rest'), fr = L.filter(q => q.where === 'frames');
  const v = await modal({ title: 'Bỏ vòng xoay thừa?', html: `<table class="rjTb"><tr><th>Mảnh</th><th>Bây giờ</th><th>Sau khi sửa</th><th>Ở đâu</th></tr>${L.map(q => `<tr><td>${setEsc(q.name)}</td><td>${rcR1(q.deg)}°</td><td>${rcR1(q.base)}°</td><td>${q.where === 'rest' ? 'Dáng nghỉ' : q.frames.length + ' frame'}</td></tr>`).join('')}</table><p>Hình ở mọi frame giữ y nguyên, vì 360° là đúng 1 vòng. Cả mảnh trừ cùng số vòng nên chuyển động giữa các frame cũng không đổi. Chỗ xoay nhiều vòng có chủ đích không bị sửa.</p>${fr.length ? '<p><b>Phần trên frame được ghi ngay</b> (hoàn tác được bằng ↶ ở ngoài).</p>' : ''}`, buttons: [{ label: 'Để nguyên', value: null }, { label: '✓ Bỏ vòng thừa', primary: true, value: 1 }] }); if (!v) return;
  if (rest.length) rcPutMap(r, m => { m.rest = rcRestFixed(m).rest; }); if (fr.length) { const n = await rcFixFrames(r); toast(`✓ Đã bỏ vòng thừa của ${n} mảnh trên timeline`, 2500); }
}
async function rcRestoreAsk() {
  const v = await modal({ title: '⟲ Khôi phục dữ liệu ban đầu', html: '<p>Hình, khớp và timeline chưa bao giờ bị đổi. Bạn muốn trở về đâu?</p>', buttons: [{ label: 'Quay lại', value: null }, { label: 'Như lúc mở bảng', value: 'open' }, { label: 'Bỏ hiệu chuẩn của mọi góc', value: 'none', primary: true }] }); if (!v || !RCD) return;
  rcKeep(); for (const r of rcGroupD()) RCD.draft.set(r.id, v === 'open' ? rcOf(r) : rcOf(null)); RCD.span.clear(); toast(v === 'open' ? '⟲ Đã trở về như lúc mở bảng' : '⟲ Mọi góc trở về chưa hiệu chuẩn (bấm Áp dụng để ghi)', 2500);
}
// trước / sau của mọi góc đứng cạnh nhau, cùng đường đỉnh sọ và mặt đất
function rcuSheet(group, drafts, before, w = 1100, h = Math.round(clamp(innerHeight * 0.34, 220, 420))) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), c = makeCanvas(w * dpr, h * dpr), x = c.getContext('2d'), R = rcRef(group, drafts), H = (R && R.height) || vwRestH(R.root.id), n = group.length, k = Math.min(h * 0.62 / H, w / n / (H * 0.5)), gy = h * 0.88; x.scale(dpr, dpr); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high';
  group.forEach((r, i) => { const cal = rcCal(r, drafts); x.save(); x.translate(w * (i + 0.5) / n, gy); x.scale(k, k); const ok = rcDrawView(x, r, cal, before ? { mat: rcMatBefore(r, group, false, drafts) } : {}); x.restore(); x.textAlign = 'center'; rcText(x, rcViewName(r) + (ok ? '' : ': chưa hiệu chuẩn'), w * (i + 0.5) / n, h - 14, '#111', 13); x.textAlign = 'left'; });
  for (const [y, col, t] of [[gy, '#0b7285', 'Mặt đất'], [gy - H * k, '#e0314b', 'Đỉnh sọ']]) { x.strokeStyle = col; x.lineWidth = 1.5; x.setLineDash([6, 5]); x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); x.setLineDash([]); rcText(x, t, 6, y - 9, col, 12); } return c;
}
async function rcPreviewDialog() {
  const G = rcGroupD(), F = rcDrafts(), n = rcDirtyIds().length;
  return modal({ title: '👁 Xem trước (chưa ghi vào dự án)', html: `<figure class="rcuSheet"><figcaption>Trước: xếp theo cả khung hình</figcaption></figure><figure class="rcuSheet"><figcaption>Sau hiệu chuẩn</figcaption></figure><p class="lbl">${n ? `Áp dụng sẽ ghi ${n} góc trong 1 bước hoàn tác.` : 'Chưa có gì thay đổi để ghi.'} Hình gốc, khớp và timeline giữ nguyên.</p>`, buttons: [{ label: 'Quay lại', value: null }, ...(n ? [{ label: '✓ Áp dụng', primary: true, value: 'go' }] : [])],
    onOpen: ov => { ov.querySelector('.dlg').classList.add('rjDlg'); ov.querySelectorAll('.rcuSheet').forEach((f, i) => f.prepend(rcuSheet(G, F, !i))); } });
}
async function rcApplyDrafts() {
  const D = RCD, ids = rcDirtyIds(); if (!ids.length) { toast('Không có gì thay đổi'); return 0; }
  try { await rcWrite(ids.map(id => [rcRoot(id), D.draft.get(id)])); } catch (e) { toast('✕ Chưa ghi được: ' + e.message, 4000); return 0; }
  D.maps.clear(); for (const r of rcGroupD()) { D.draft.set(r.id, rcOf(r)); D.base.set(r.id, rcKey(rcOf(r))); } D.undo = []; toast(`✓ Đã áp dụng hiệu chuẩn cho ${ids.length} góc. ↶ Hoàn tác nếu lỡ tay`, 3000); return ids.length;
}
async function rcDialog(rid) {
  const mine = vwGroup(rid || ppSel).filter(r => r.vw), group = mine.length ? mine : vwAll()[0]; if (!group) { toast('Tạo nhân vật nhiều góc trước (🔄 Góc nhân vật), rồi mở 📐 Hiệu chuẩn đa góc', 3500); return vwSetupDialog(rid); }
  if (playing) stopPlay();
  const ids = group.slice().sort((a, b) => (vwAngleOf(a.vw.k) ?? 999) - (vwAngleOf(b.vw.k) ?? 999)).map(r => r.id), draft = new Map(ids.map(i => [i, rcOf(ppPart(i))])), ref = rcRefRoot(ids.map(rcRoot), draft).id, at = vwRootOf(rid || ppSel), edit = at && ids.includes(at.id) && at.id !== ref ? at.id : ids.find(i => i !== ref) || ref;
  RCD = { gid: group[0].vw.g, ids, edit, cmp: edit !== ref ? ref : null, draft, base: new Map(ids.map(i => [i, rcKey(draft.get(i))])), maps: new Map(), undo: [], span: new Map(), tab: 'fit', mode: 'side', op: 0.55, lines: true, bones: false, names: false, fl: false, move: false, put: null, sel: null, hand: 'R', sword: false, weapon: 'sword', pane: 'edit', zoom: { k: 1, x: 0, y: 0 } };
  const leave = async () => { if (!rcDirtyIds().length) return true; const v = await modal({ title: 'Có thay đổi chưa áp dụng', html: '<p>Huỷ thì các chỉnh sửa trong bảng này sẽ mất.</p>', buttons: [{ label: 'Quay lại', value: null }, { label: 'Bỏ thay đổi', value: 'drop' }, { label: '✓ Áp dụng rồi đóng', primary: true, value: 'go' }] }); if (v === 'go') return !!(await rcApplyDrafts()); return !!v; };
  let resize = null, esc = null; const T = (k, n) => `<button class="chip" data-rct="${k}">${n}</button>`;
  try {
    await modal({ title: `📐 Hiệu chuẩn đa góc: ${vwCharName(group)}`, dismissable: false,
      html: `<div class="rjTop"><div class="rjScroll" id="rcViews" role="group" aria-label="Góc đang chỉnh"></div><label>So với<select id="rcCmp"></select></label></div>
<div class="rjWrap"><div class="rjStage"><div class="rjPaneTabs rjBtns"><button class="chip" data-rcp="edit">✎ Góc đang chỉnh</button><button class="chip" data-rcp="ref">👁 Góc so sánh</button></div>
<div class="rjPanes rcuPanes"><figure class="rjPaneE"><canvas id="rcEditCv"></canvas><figcaption id="rcEditCap"></figcaption></figure><figure class="rjPaneR"><canvas id="rcRefCv"></canvas><figcaption id="rcRefCap"></figcaption></figure></div>
<div class="rcuTools"><div class="rjScroll">${T('side', '▯▯ Cạnh nhau')}${T('over', '◫ Xếp chồng')}${T('lines', '☰ Đường so')}${T('bones', '🦴 Xương')}${T('names', 'Aa Tên khớp')}${T('fl', '⇋ Xem lật')}${T('move', '✥ Dời hình')}<button class="chip" data-rct="undo">↶ Lùi 1 bước</button><button class="chip" data-rct="out" aria-label="Thu nhỏ">−</button><button class="chip" data-rct="in" aria-label="Phóng to">+</button><button class="chip" data-rct="fit">Vừa khung</button></div><label id="rcOpRow" class="rcuOp">Độ rõ của góc đang chỉnh<input type="range" id="rcOp" min="0" max="1" step="0.05" value="${RCD.op}"></label></div></div>
<div class="rjSide"><div class="rjScroll" id="rcTabs"></div><div id="rcBody"></div></div></div><div class="lbl" id="rcState" role="status"></div>`,
      buttons: [{ label: 'Huỷ', value: null, action: async () => (await leave() ? undefined : false) }, { label: '👁 Xem trước', value: 1, action: async () => { if (await rcPreviewDialog() === 'go') await rcApplyDrafts(); rcSync(RCD.ov); return false; } }, { label: '✓ Áp dụng', primary: true, value: 1, action: async () => { await rcApplyDrafts(); rcSync(RCD.ov); return false; } }],
      onOpen: (ov, close) => {
        const $o = q => ov.querySelector(q), D = RCD; D.ov = ov; $o('.dlg').classList.add('rjDlg', 'rcuDlg');
        $o('#rcViews').addEventListener('click', e => { const b = e.target.closest('[data-rcv]'); if (!b || b.dataset.rcv === D.edit) return; const was = D.edit, rf = rcRefRoot(rcGroupD(), D.draft).id; D.edit = b.dataset.rcv; D.put = null; D.sel = null; D.pane = 'edit'; if (D.cmp === D.edit || !D.cmp) D.cmp = D.edit !== rf ? rf : was; rcSync(ov); });
        $o('#rcCmp').addEventListener('change', e => { D.cmp = e.target.value || null; rcSync(ov); });
        $o('#rcTabs').addEventListener('click', e => { const b = e.target.closest('[data-rctab]'); if (!b) return; D.tab = b.dataset.rctab; D.put = null; if (D.tab === 'dir') D.bones = true; if (D.tab === 'grip') D.sword = true; $o('#rcBody').scrollTop = 0; rcSync(ov); });
        ov.querySelectorAll('[data-rcp]').forEach(b => b.addEventListener('click', () => { D.pane = b.dataset.rcp; rcSync(ov); }));
        const zoom = k => { const z = D.zoom, n = clamp(z.k * k, 0.5, 8); D.zoom = { k: n, x: z.x * n / z.k, y: z.y * n / z.k }; };
        ov.querySelectorAll('[data-rct]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.rct; if (k === 'side' || k === 'over') D.mode = k; else if (k === 'in') zoom(1.4); else if (k === 'out') zoom(1 / 1.4); else if (k === 'fit') D.zoom = { k: 1, x: 0, y: 0 }; else if (k === 'undo') { const u = D.undo.pop(); if (u) D.draft = u; } else { D[k] = !D[k]; if (k === 'names' && D.names) D.bones = true; } rcSync(ov); }));
        $o('#rcOp').addEventListener('input', e => { D.op = +e.target.value; rcDraw(ov); });
        rcWirePane(ov, $o('#rcEditCv'), true); rcWirePane(ov, $o('#rcRefCv'), false); resize = new ResizeObserver(() => rcDraw(ov)); resize.observe($o('.rjPanes'));
        esc = async e => { if ([...document.querySelectorAll('.ov')].pop() !== ov) return; if (e.key !== 'Escape') { if (!ov.contains(e.target)) e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation(); if (await leave()) close(null); }; document.addEventListener('keydown', esc, true); rcKeepKeys(ov); rcSync(ov);
      } });
  } finally { if (resize) resize.disconnect(); if (esc) document.removeEventListener('keydown', esc, true); RCD = null; }
}
