/* ===== 🦴 Bảng Liên kết khớp (R2): mở từ 🔄 Góc nhân vật hoặc 🔎 Tìm =====
   Sửa trên BẢN NHÁP của từng góc (RJD.draft), đổi góc qua lại không mất; ✓ Áp dụng ghi mọi góc đã sửa trong 1 bước hoàn tác
   (rjWrite). Khung hình: chạm chấm = chọn, kéo chấm = đặt điểm (hệ hình gốc của mảnh), kéo chỗ trống = dời, chụm = phóng.
   Trạng thái luôn có ký hiệu + chữ, không chỉ màu. ===== */
const RJ_ST = { ok: ['✓', 'Đã liên kết'], confirm: ['!', 'Cần xác nhận'], error: ['✕', 'Sai hoặc thiếu'], hidden: ['◌', 'Bị che'], none: ['–', 'Không áp dụng'], unset: ['○', 'Chưa thiết lập'] };
const RJ_COL = { ok: '#19a55a', confirm: '#e8a200', error: '#e0314b', hidden: '#8a8d99', none: '#8a8d99', unset: '#8a8d99' };
const RJ_TABS = [['joints', '🦴 Khớp'], ['anchors', '📍 Điểm neo'], ['rest', '🧍 Tư thế nghỉ'], ['check', '🩺 Kiểm tra']];
const RJ_GROUPS = [['Thân', j => !j.side], ['Tay trái (của nhân vật)', j => j.side === 'L' && /^(sh|el|wr|ha)/.test(j.id)], ['Tay phải (của nhân vật)', j => j.side === 'R' && /^(sh|el|wr|ha)/.test(j.id)], ['Chân trái (của nhân vật)', j => j.side === 'L' && !/^(sh|el|wr|ha)/.test(j.id)], ['Chân phải (của nhân vật)', j => j.side === 'R' && !/^(sh|el|wr|ha)/.test(j.id)]];
let RJD = null;   // bảng đang mở
const rjRootD = id => ppPart(id), rjShownMap = id => (RJD.auto && RJD.auto.id === id ? RJD.auto.res.mapping : RJD.draft.get(id));
const rjDirty = id => JSON.stringify(rjBlank(RJD.draft.get(id)) ? null : RJD.draft.get(id)) !== RJD.base.get(id);
const rjDirtyIds = () => [...RJD.draft.keys()].filter(rjDirty);
const rjBaseOf = r => JSON.stringify(rjBlank(r.rj) ? null : rjOf(r));
// sửa nháp của góc đang chỉnh; đang xem đề xuất thì nhận đề xuất trước
function rjEdit(fn) { const id = RJD.edit; if (RJD.auto) { RJD.draft.set(id, RJD.auto.res.mapping); RJD.auto = null; } const m = rjCopy(RJD.draft.get(id)); fn(m); if (!m.k) m.k = rjRootD(id).vw.k; RJD.draft.set(id, m); }
const rjPoseD = (id, map) => (RJD.pose === 'frame' ? { ...(ppPoseFor0(curFrame()) || {}) } : RJD.pose === 'rest' && map.rest ? map.rest.pose : {});
const rjPartName = id => { const p = id && ppPart(id); return p ? rkName(p) : '(mảnh đã mất)'; };
const rjBindText = b => (!b ? 'chưa thiết lập' : b.type === 'none' ? 'nhân vật không có' : b.type === 'hidden' ? 'bị che' + (rjLocal(b) ? `, ước lượng trên ${rjPartName(b.partId)}` : '') : `${rjPartName(b.partId)} · ${RJ_TYPES[b.type].toLowerCase()}`);

/* --- khung hình --- */
// 🏷 nhãn: id khớp + số lớp của mảnh (bảng dưới hình ghi mảnh nào), chân dẫn / trụ. Không phụ thuộc nút 🦴 Xương; nhãn nào đè nhãn khác thì đổi chỗ
function rjPaintLabels(x, w, h, root, map, at, marks) {
  const dbg = rjDebug(root, map, RJD.pose === 'frame' ? S.cur : null), no = new Map(dbg.parts.map(p => [p.partId, p.order])), F = dbg.feet, busy = marks.map(m => [m.x - 7, m.y - 7, m.x + 7, m.y + 7]), nm = k => (dbg.swapped ? rjFlipId(k) : k);
  const foot = s => (F && s ? (q => [F.lead === q ? 'dẫn' : '', F.support.includes(q) ? 'trụ' : ''].filter(Boolean))(s) : []);
  const list = RJ_JOINTS.map(j => ({ id: nm(j.id), side: RJ_J.get(nm(j.id)).side, b: map.joints[j.id], ft: /^ankle/.test(j.id) ? foot(RJ_J.get(nm(j.id)).side) : [] })).concat(marks.filter(m => m.a).map(m => ({ id: nm(m.id), side: null, b: map.anchors[m.id], ft: [] })));
  x.save(); x.setLineDash([]); x.font = '600 11px sans-serif'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  for (const q of list) {
    const p = at(q.b); if (!p || p.x < 0 || p.y < 0 || p.x > w || p.y > h) continue; const n = no.get(q.b.partId), t = [q.id + (n ? ' #' + n : ''), ...q.ft].join(' · '), tw = x.measureText(t).width; let best = null;
    for (const r of [12, 26, 42, 60]) for (const [sx, sy] of [[1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1]]) {
      const lx = clamp(sx > 0 ? p.x + r : p.x - r - tw, 3, Math.max(3, w - tw - 3)), ly = clamp(p.y + sy * r * 0.8, 8, h - 8), B = [lx - 2, ly - 7, lx + tw + 2, ly + 7], hit = busy.filter(o => B[0] < o[2] && B[2] > o[0] && B[1] < o[3] && B[3] > o[1]).length; if (!best || hit < best.hit) best = { lx, ly, B, hit };
    }
    const col = q.side === 'L' ? '#1459bd' : q.side === 'R' ? '#b3141d' : '#5a4300', ex = clamp(p.x, best.lx, best.lx + tw); busy.push(best.B);
    x.strokeStyle = col; x.lineWidth = 1; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(ex, best.ly); x.stroke();
    if (q.ft.includes('trụ')) { x.strokeStyle = '#0b8f4d'; x.lineWidth = 3; x.beginPath(); x.arc(p.x, p.y, 11, 0, 7); x.stroke(); }
    x.lineWidth = 4; x.strokeStyle = '#fff'; x.strokeText(t, best.lx, best.ly); x.fillStyle = col; x.fillText(t, best.lx, best.ly);
  }
  x.restore();
}
// bảng mảnh của góc đang chỉnh, lớp trước nhất ở trên
function rjDebugHtml() {
  const on = RJD.pose === 'frame', D = rjDebug(rjRootD(RJD.edit), rjShownMap(RJD.edit), on ? S.cur : null), F = D.feet, sd = { L: 'Trái', R: 'Phải', both: 'Cả hai' }, foot = s => (s === 'L' ? 'trái' : 'phải');
  return `<p>${F ? `Chân dẫn: <b>${F.lead ? foot(F.lead) : 'chưa rõ'}</b> · Chân trụ: <b>${F.support.length ? F.support.map(foot).join(' + ') : 'không (đang rời đất)'}</b>` : on ? 'Góc này ở frame này không có dữ liệu bàn chân (chỉ có trong đoạn dựng bằng 🦶 Võ thuật có trọng lượng).' : 'Bấm “Frame” để xem chân dẫn, chân trụ của frame đang mở.'}</p>
<table class="rjTb"><tr><th>Lớp</th><th>Mảnh</th><th>Bên</th><th>Người xem</th><th>ID</th></tr>${D.parts.slice().reverse().map(p => `<tr><td>#${p.order}</td><td>${setEsc(p.name)}</td><td>${sd[p.side] || '–'}${p.sideMismatch ? ' <b>✕ lẫn bên</b>' : ''}</td><td>${p.depth === 'near' ? 'Gần' : p.depth === 'far' ? 'Xa' : '–'}</td><td><code>${setEsc(p.partId)}</code></td></tr>`).join('')}</table><small>Xương trái màu xanh, phải màu đỏ. Số # lớn hơn thì nằm trước.${D.swapped ? ' Frame này đang dùng hình lật ngang nên tên bên trái, phải đổi cho nhau.' : ''}</small>`;
}
function rjPaint(cv, id, map, o = {}) {
  const r = rjRootD(id), css = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(40, css.width), h = Math.max(40, css.height); if (!r) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const x = cv.getContext('2d'), pose = rjPoseD(id, map), M = ppMats(pose), parts = ldOrder(lyrParts(id).filter(p => p.c && !(pose[p.id] && pose[p.id].h && RJD.pose !== 'frame')).sort((a, b) => a.z - b.z), M);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of parts) { const im = ppImg(p, pose[p.id]); for (const [a, b] of [[im.x, im.y], [im.x + im.c.width, im.y], [im.x, im.y + im.c.height], [im.x + im.c.width, im.y + im.c.height]]) { const q = mApply(M[p.id], a, b); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); } }
  if (x0 === Infinity) { x0 = r.px - 50; x1 = r.px + 50; y0 = r.py - 50; y1 = r.py + 50; }
  const V = RJD.zoom.get(id) || { k: 1, x: 0, y: 0 }, k = Math.min(w / (x1 - x0), h / (y1 - y0)) * 0.88 * V.k, tx = w / 2 - (x0 + x1) / 2 * k + V.x, ty = h / 2 - (y0 + y1) / 2 * k + V.y;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.imageSmoothingQuality = 'high';
  x.globalAlpha = RJD.bones || RJD.anch ? 0.62 : 1;
  for (const p of parts) { const im = ppImg(p, pose[p.id]), m = M[p.id]; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.translate(tx, ty); x.scale(k, k); x.transform(m[0], m[1], m[2], m[3], m[4], m[5]); x.drawImage(im.c, im.x, im.y); }
  x.globalAlpha = 1; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const at = b => { const q = b && rjAt(b, M); return q && { x: q.x * k + tx, y: q.y * k + ty }; }, issues = o.issues || rjCheck(r, map), marks = [], line = (a, b, col, wd, dash) => { x.setLineDash(dash ? [5, 5] : []); x.strokeStyle = col; x.lineWidth = wd; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); };
  x.lineCap = 'round';
  const swap = RJD.labels && RJD.pose === 'frame' && map.mirrorSwap && rjFlipped(r, curFrame());   // 🏷 hình đang lật ở frame này: tên bên đổi cho nhau
  if (RJD.bones) {
    for (const b of [...RJ_BONES, { from: 'chest', to: 'shoulderL', side: 'L' }, { from: 'chest', to: 'shoulderR', side: 'R' }, { from: 'pelvis', to: 'hipL', side: 'L' }, { from: 'pelvis', to: 'hipR', side: 'R' }, { from: 'chest', to: rjHas(map.joints, 'neck') ? 'neck' : 'head', side: null }]) {
      const A = map.joints[b.from], B = map.joints[b.to], a = at(A), c = at(B); if (!a || !c) continue; const dash = A.type === 'hidden' || B.type === 'hidden';
      line(a, c, '#fff', 6, false); line(a, c, !b.side ? '#7a5b00' : (b.side === 'L') !== !!swap ? '#2f7bff' : RJD.labels ? '#e0202a' : '#d61f7f', 3, dash);
    }
    for (const j of RJ_JOINTS) { const p = at(map.joints[j.id]); if (p) marks.push({ id: j.id, a: false, ...p, st: rjStatus(map, issues, j.id), side: j.side }); }
  }
  if (RJD.anch) for (const a of Object.keys(map.anchors)) { const p = at(map.anchors[a]); if (p) marks.push({ id: a, a: true, ...p, st: rjStatus(map, issues, a, true), side: null }); }
  const sel = q => RJD.sel && RJD.sel.id === q.id && RJD.sel.a === q.a;
  if (RJD.labels) rjPaintLabels(x, w, h, rjRootD(id), map, at, marks);
  for (const q of marks.filter(m => !sel(m)).concat(marks.filter(sel))) {
    const big = sel(q), R = big ? 9 : 6; x.setLineDash([]); x.beginPath(); if (q.a) { x.moveTo(q.x, q.y - R - 1); x.lineTo(q.x + R + 1, q.y); x.lineTo(q.x, q.y + R + 1); x.lineTo(q.x - R - 1, q.y); x.closePath(); } else x.arc(q.x, q.y, R, 0, 7);
    x.fillStyle = RJ_COL[q.st]; x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke(); if (big) { x.beginPath(); x.arc(q.x, q.y, R + 5, 0, 7); x.lineWidth = 2.5; x.strokeStyle = '#111'; x.stroke(); }
    if (big || q.st === 'confirm' || q.st === 'error') { const t = big ? (q.a ? rjAnchorName(q.id, map.anchors[q.id]) : RJ_J.get(q.id).name) : RJ_ST[q.st][0]; x.font = `600 ${big ? 13 : 11}px sans-serif`; x.textBaseline = 'middle'; const tw = x.measureText(t).width, lx = Math.min(w - tw - 4, q.x + R + 7), ly = Math.max(9, q.y - (big ? 14 : 0)); if (big) { x.lineWidth = 4; x.strokeStyle = '#fff'; x.strokeText(t, lx, ly); x.fillStyle = '#111'; x.fillText(t, lx, ly); } else { x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(t, q.x, q.y + 0.5); x.textAlign = 'left'; } }
  }
  cv.rj = { M, k, tx, ty, marks, pose };
}
const rjToWorld = (g, x, y) => ({ x: (x - g.tx) / g.k, y: (y - g.ty) / g.k });
// mảnh trên cùng có hình ở điểm trên khung w
function rjPartAt(id, g, w) {
  for (const p of lyrParts(id).filter(q => q.c).sort((a, b) => b.z - a.z)) { const l = rjToLocal(p, g.M, w), im = ppImg(p, g.pose[p.id]), u = Math.floor(l.x - im.x), v = Math.floor(l.y - im.y); if (u >= 0 && v >= 0 && u < im.c.width && v < im.c.height && ppAlphaH(im.holder)[v * im.c.width + u] > 40) return p; }
  return null;
}
// đặt điểm của khớp / điểm neo đang chọn vào chỗ w trên khung
function rjPlace(sel, g, w) {
  const id = RJD.edit, box = sel.a ? 'anchors' : 'joints', old = rjShownMap(id)[box][sel.id], p = (old && old.partId && ppPart(old.partId)) || rjPartAt(id, g, w) || rjRootD(id), l = rjPt(rjToLocal(p, g.M, w));
  rjEdit(m => { const b = m[box][sel.id] || {}; m[box][sel.id] = { ...(b.name ? { name: b.name } : {}), partId: p.id, type: b.type === 'virtual' || b.type === 'hidden' ? b.type : 'point', x: l.x, y: l.y, source: 'manual' }; });
}
function rjWirePane(ov, cv, edit) {
  const pts = new Map(); let act = null, pinch = null;
  const pos = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }, idOf = () => (edit ? RJD.edit : RJD.ref), view = () => RJD.zoom.get(idOf()) || { k: 1, x: 0, y: 0 };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = pos(e); pts.set(e.pointerId, p); if (!cv.rj) return;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, v: view() }; act = null; return; }
    const an = RJD.tab === 'anchors', hit = cv.rj.marks.map(m => ({ m, d: Math.hypot(m.x - p.x, m.y - p.y) + (m.a === an ? 0 : 9) - (RJD.sel && RJD.sel.id === m.id && RJD.sel.a === m.a ? 8 : 0) })).filter(q => q.d < 24).sort((a, b) => a.d - b.d)[0];
    act = { p, v: view(), hit: hit && hit.m, moved: false };
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; const p = pos(e); pts.set(e.pointerId, p);
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], k = clamp(pinch.v.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, 0.5, 8), s = k / pinch.v.k; RJD.zoom.set(idOf(), { k, x: pinch.v.x * s, y: pinch.v.y * s }); rjDraw(ov); return; }
    if (!act || (!act.moved && Math.hypot(p.x - act.p.x, p.y - act.p.y) < 6)) return;
    if (!act.moved && act.hit) { RJD.sel = { id: act.hit.id, a: act.hit.a }; act.g = cv.rj; }   // khung đứng yên trong lúc kéo
    act.moved = true;
    if (act.hit && edit) rjPlace(RJD.sel, act.g, rjToWorld(act.g, act.hit.x + p.x - act.p.x, act.hit.y + p.y - act.p.y)); else RJD.zoom.set(idOf(), { k: act.v.k, x: act.v.x + p.x - act.p.x, y: act.v.y + p.y - act.p.y });
    rjDraw(ov);
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return; if (pinch) { if (!pts.size) pinch = null; return; } const a = act; act = null; if (!a || e.type === 'pointercancel') { rjSync(ov); return; }
    if (!a.moved) {
      if (a.hit) { RJD.sel = { id: a.hit.id, a: a.hit.a }; RJD.tab = a.hit.a ? 'anchors' : 'joints'; }
      else if (edit && RJD.sel && !cv.rj.marks.some(m => m.id === RJD.sel.id && m.a === RJD.sel.a)) rjPlace(RJD.sel, cv.rj, rjToWorld(cv.rj, a.p.x, a.p.y));   // khớp chưa có chỗ: chạm hình = đặt
    } else if (a.hit) RJD.tab = a.hit.a ? 'anchors' : 'joints';
    rjSync(ov, true);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
function rjDraw(ov) { for (const [q, id] of [['#rjEditCv', RJD.edit], ['#rjRefCv', RJD.ref]]) { const cv = ov.querySelector(q); if (cv && id && cv.offsetParent) rjPaint(cv, id, rjShownMap(id)); } }

/* --- bảng bên --- */
const rjIcon = st => `<span class="rjSt" data-st="${st}" title="${RJ_ST[st][1]}" aria-label="${RJ_ST[st][1]}">${RJ_ST[st][0]}</span>`;
function rjRowHtml(id, a, map, issues, refMap, refIssues) {
  const b = (a ? map.anchors : map.joints)[id], st = rjStatus(map, issues, id, a), on = RJD.sel && RJD.sel.id === id && RJD.sel.a === a, nm = a ? rjAnchorName(id, b) : RJ_J.get(id).name, it = RJD.auto && (a ? RJD.auto.res.anchors : RJD.auto.res.items).find(q => q.id === id), tag = it && (it.action === 'add' ? 'mới' : it.action === 'change' ? 'đổi' : it.action === 'keep' ? 'giữ' : '');
  const row = `<button class="rjRow${on ? ' on' : ''}" data-rj="${id}" data-rja="${a ? 1 : 0}">${rjIcon(st)}<span class="rjNm"><b>${setEsc(nm)}</b>${tag ? ` <i class="rjTag">${tag}</i>` : ''}<small>${setEsc(rjBindText(b))}</small></span>${refMap ? `<span class="rjRef">${rjIcon(rjStatus(refMap, refIssues, id, a))}</span>` : ''}</button>`;
  return on ? row + rjEditorHtml(id, a, b, st, issues, it) : row;
}
function rjEditorHtml(id, a, b, st, issues, it) {
  const parts = lyrParts(RJD.edit).sort((p, q) => q.z - p.z), t = b ? b.type : '', mine = issues.filter(q => q[a ? 'anchorId' : 'jointId'] === id), types = Object.entries(RJ_TYPES).filter(([k]) => !a || k === 'pivot' || k === 'tip' || k === 'point');
  const cand = it && it.candidates.length > 1 ? it.candidates : [];
  return `<div class="rjEd">${mine.map(q => `<div class="rjMsg" data-lv="${q.level}">${q.level === 'error' ? '✕' : '!'} ${setEsc(q.text)}</div>`).join('')}
${b && b.source === 'auto' && b.method ? `<small>App đoán theo ${RJ_METHODS[b.method] || b.method}, độ tin ${Math.round((b.confidence || 0) * 100)}%</small>` : ''}
<div class="rjF"><label>Kiểu<select data-rjf="type"><option value=""${t ? '' : ' selected'}>Chưa thiết lập</option>${types.map(([k, n]) => `<option value="${k}"${k === t ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
${t && t !== 'none' ? `<label>Trên mảnh<select data-rjf="part">${b.partId && ppPart(b.partId) ? '' : '<option value="" selected>(chọn mảnh)</option>'}${parts.map(p => `<option value="${p.id}"${p.id === b.partId ? ' selected' : ''}>${setEsc(rkName(p))}</option>`).join('')}</select></label>` : ''}</div>
${cand.length ? `<div class="rjBtns">${cand.map((c, i) => `<button class="chip" data-rjc="${i}">${setEsc(rjPartName(c.partId))} · ${Math.round(c.confidence * 100)}%</button>`).join('')}</div>` : ''}
<div class="rjBtns">${st === 'confirm' ? '<button class="btn primary" data-rjok="1">✓ Đúng rồi</button>' : ''}${a && b && !RJ_A.has(id) ? '<button class="btn" data-rjren="1">✎ Đổi tên</button><button class="btn" data-rjdel="1">🗑 Xoá</button>' : ''}</div>
<small>${rjLocal(b) ? 'Kéo chấm trên hình để đặt chỗ khác.' : 'Chạm vào hình để đặt điểm.'}</small></div>`;
}
function rjAutoHtml() {
  const R = RJD.auto && RJD.auto.res; if (!R) return ''; const n = k => R.items.filter(q => q.action === k).length, weak = R.items.filter(q => (q.action === 'add' || q.action === 'change' || q.action === 'same') && q.binding && q.binding.source === 'auto' && rjWeak(q.binding)).length, forced = rjShownMap(RJD.edit).side || '';
  return `<div class="rjAuto" id="rjAuto"><b>🪄 Đề xuất (chưa ghi)</b><div>${n('add')} khớp mới · ${n('change')} khớp đổi · giữ ${n('keep')} khớp bạn đã đặt${weak ? ` · <b>${weak} cần xác nhận</b>` : ''}</div>
${R.notes.map(q => `<div class="rjMsg" data-lv="${/CONFLICT|UNSURE/.test(q.code) ? 'warn' : 'info'}">${/CONFLICT|UNSURE/.test(q.code) ? '!' : 'ℹ'} ${setEsc(q.text)}</div>`).join('')}
<label>Nhãn trái / phải trên mảnh<select id="rjSide"><option value="">Để app tự xét (${R.side.mode === 'swap' ? 'đang ngược bên' : 'đúng bên'})</option><option value="same"${forced === 'same' ? ' selected' : ''}>Đúng bên của nhân vật</option><option value="swap"${forced === 'swap' ? ' selected' : ''}>Ngược bên (ghi theo màn hình)</option></select></label>
<div class="rjBtns"><button class="btn primary" id="rjTake">✓ Nhận đề xuất</button><button class="btn" id="rjDrop">✕ Bỏ</button></div></div>`;
}
function rjRestHtml(map, root) {
  const R = map.rest, d = rjRestDiff(root, map), cur = R ? R : rjRestMake(root, map, null), i = R && R.frameId ? S.frames.findIndex(f => f.id === R.frameId) : -1;
  return `<p>${R ? `✓ Đã đặt tư thế nghỉ${i >= 0 ? ` (lấy từ frame ${i + 1})` : R.frameId === null ? ' (hình gốc)' : ''}.` : '○ Chưa đặt. Đang tạm coi hình gốc (lúc mọi mảnh chưa xoay) là tư thế nghỉ.'}</p>
${d.length ? `<div class="rjMsg" data-lv="warn">! Bộ xương đã đổi sau khi đặt:<br>${d.slice(0, 5).map(q => setEsc(q.text)).join('<br>')}${d.length > 5 ? `<br>… và ${d.length - 5} chỗ khác` : ''}</div>` : ''}
<div class="rjBtns"><button class="btn primary" id="rjRestSet">📌 Lấy dáng frame ${S.cur + 1} làm nghỉ</button><button class="btn" id="rjRestDraw">🖼 Lấy hình gốc làm nghỉ</button>${R ? `<button class="btn" id="rjRestSee">👁 Xem tư thế nghỉ</button><button class="btn" id="rjRestAgain">↻ Hiệu chuẩn lại</button><button class="btn" id="rjRestGo">↩ Đưa nhân vật về tư thế nghỉ…</button><button class="btn" id="rjRestDel">✕ Bỏ</button>` : ''}</div>
<small>Mỗi góc có tư thế nghỉ riêng. Chiều dài dưới đây là chiều dài trên hình của góc này, không phải chiều dài thật 3D.</small>
<table class="rjTb"><tr><th>Xương</th><th>Dài (px)</th><th>Hướng</th></tr>${RJ_BONES.filter(b => cur.bones[b.id]).map(b => `<tr><td>${b.name}</td><td>${Math.round(cur.bones[b.id].length)}</td><td>${Math.round(cur.bones[b.id].angle)}°</td></tr>`).join('') || '<tr><td colspan="3">Chưa có đủ khớp để đo</td></tr>'}</table>`;
}
function rjSync(ov, scroll) {
  const D = RJD, root = rjRootD(D.edit), map = rjShownMap(D.edit), issues = rjCheck(root, map), $o = q => ov.querySelector(q), refMap = D.ref && rjShownMap(D.ref), refIssues = D.ref ? rjCheck(rjRootD(D.ref), refMap) : [], body = $o('#rjBody'), keepY = body.scrollTop;
  const bad = issues.filter(q => q.level === 'error').length, warn = issues.filter(q => q.level === 'warn').length, deg = id => { const k = rjRootD(id).vw.k, a = vwAngleOf(k); return (a == null ? '' : a + '° ') + VW_KINDS[k]; };
  $o('#rjViews').innerHTML = D.ids.map(id => { const m = rjShownMap(id), n = Object.keys(m.joints).length; return `<button class="chip${id === D.edit ? ' on' : ''}" data-rjv="${id}">${deg(id)} · ${n ? n + ' khớp' : 'chưa có'}${rjDirty(id) ? ' •' : ''}</button>`; }).join('');
  $o('#rjRefSel').innerHTML = `<option value="">Không so sánh</option>` + D.ids.filter(id => id !== D.edit).map(id => `<option value="${id}"${id === D.ref ? ' selected' : ''}>${deg(id)}</option>`).join('');
  $o('#rjSwapView').disabled = !D.ref; ov.querySelector('.rjWrap').dataset.pane = D.pane; ov.querySelector('.rjWrap').classList.toggle('one', !D.ref);
  $o('#rjEditCap').textContent = 'Đang chỉnh: ' + deg(D.edit); $o('#rjRefCap').textContent = D.ref ? 'Tham chiếu: ' + deg(D.ref) : '';
  ov.querySelectorAll('[data-rjp]').forEach(b => b.classList.toggle('on', b.dataset.rjp === D.pane)); ov.querySelectorAll('[data-rjpose]').forEach(b => b.classList.toggle('on', b.dataset.rjpose === D.pose));
  $o('#rjBones').classList.toggle('on', D.bones); $o('#rjAnch').classList.toggle('on', D.anch); $o('#rjLabels').classList.toggle('on', D.labels); $o('#rjDbg').hidden = !D.labels; $o('#rjDbg').innerHTML = D.labels ? rjDebugHtml() : '';
  $o('#rjTabs').innerHTML = RJ_TABS.map(([k, n]) => `<button class="chip${k === D.tab ? ' on' : ''}" data-rjt="${k}">${n}${k === 'check' && bad + warn ? ` (${bad ? '✕' + bad : ''}${bad && warn ? ' ' : ''}${warn ? '!' + warn : ''})` : ''}</button>`).join('');
  const row = (id, a) => rjRowHtml(id, a, map, issues, refMap, refIssues);
  const guess = Object.entries(D.tab === 'anchors' ? map.anchors : map.joints).filter(([, b]) => b.source === 'auto' && rjWeak(b) && !b.conflict).length;   // vàng chỉ vì đoán chưa chắc, không tính tên / vai trò cãi nhau
  const all = guess > 1 ? `<div class="rjBtns"><button class="btn" id="rjOkAll">✓ Đã xem, đúng hết ${guess} chỗ app đoán</button></div>` : '';
  if (D.tab === 'joints') body.innerHTML = rjAutoHtml() + all + RJ_GROUPS.map(([n, f]) => `<h4>${n}</h4>` + RJ_JOINTS.filter(f).map(j => row(j.id, false)).join('')).join('')
    + `<div class="rjBtns"><button class="btn" id="rjFlipSides">⇄ Đổi trái ↔ phải cả góc này</button></div><label class="vwChk"><input type="checkbox" id="rjMirror"${map.mirrorSwap ? ' checked' : ''}> Khi dùng hình lật ngang của góc này: đổi tên bên trái ↔ phải</label><small>Hình lật đảo cả đồ cầm một tay, sẹo, tóc lệch. Để tắt nếu muốn tay cầm kiếm vẫn là tay phải.</small>`;
  else if (D.tab === 'anchors') body.innerHTML = rjAutoHtml() + all + [...RJ_ANCHORS.map(a => a.id), ...Object.keys(map.anchors).filter(k => !RJ_A.has(k))].map(id => row(id, true)).join('') + '<div class="rjBtns"><button class="btn" id="rjAdd">＋ Điểm neo khác…</button></div>';
  else if (D.tab === 'rest') body.innerHTML = rjRestHtml(map, root);
  else body.innerHTML = issues.length ? issues.map((q, i) => `<button class="rjRow" data-rjq="${i}"><span class="rjSt" data-st="${q.level === 'error' ? 'error' : q.level === 'warn' ? 'confirm' : 'none'}">${q.level === 'error' ? '✕' : q.level === 'warn' ? '!' : 'ℹ'}</span><span class="rjNm">${setEsc(q.text)}</span></button>`).join('') : '<p>✓ Không thấy lỗi nào ở góc này.</p>';
  body.scrollTop = keepY; if (scroll) { const on = body.querySelector('.rjRow.on'); if (on) on.scrollIntoView({ block: 'nearest' }); }
  $o('#rjState').textContent = rjDirtyIds().length || D.auto ? '• Có thay đổi chưa áp dụng' : 'Đã lưu hết';
  rjWireBody(ov, map, issues); rjDraw(ov);
}
const rjSet = (sel, b) => rjEdit(m => { const o = m[sel.a ? 'anchors' : 'joints'], was = o[sel.id]; if (b) o[sel.id] = { ...(was && was.name ? { name: was.name } : {}), ...b, source: 'manual' }; else delete o[sel.id]; });
// đổi kiểu mà giữ chỗ: điểm mới bắt đầu ở chỗ cũ, không thì giữa mảnh
function rjRetype(b, type, partId) {
  const l = rjLocal(b), p = (partId && ppPart(partId)) || (l && l.p) || (b && b.partId && ppPart(b.partId)) || rjRootD(RJD.edit); if (type === 'none') return { type }; if (type === 'pivot' || type === 'tip') return { partId: p.id, type };
  if (type === 'hidden' && !l) return { type };
  const q = l && l.p === p ? l : l && !partId ? l : tgCenter(p); return { partId: p.id, type, ...rjPt(q) };
}
function rjWireBody(ov, map) {
  const $o = q => ov.querySelector(q), on = (q, fn) => { const e = $o(q); if (e) e.addEventListener('click', fn); }, D = RJD, sel = D.sel, again = () => rjSync(ov), cur = sel && (sel.a ? map.anchors : map.joints)[sel.id];
  ov.querySelectorAll('#rjBody [data-rj]').forEach(b => b.addEventListener('click', () => { const s = { id: b.dataset.rj, a: b.dataset.rja === '1' }; D.sel = sel && sel.id === s.id && sel.a === s.a ? null : s; if (s.a) D.anch = true; else D.bones = true; again(); }));
  ov.querySelectorAll('#rjBody [data-rjq]').forEach(b => b.addEventListener('click', () => { const q = rjCheck(rjRootD(D.edit), map)[+b.dataset.rjq]; if (!q) return; if (q.jointId && RJ_J.has(q.jointId)) { D.sel = { id: q.jointId, a: false }; D.tab = 'joints'; } else if (q.anchorId) { D.sel = { id: q.anchorId, a: true }; D.tab = 'anchors'; D.anch = true; } else if (/^REST/.test(q.code)) D.tab = 'rest'; else D.tab = 'joints'; rjSync(ov, true); }));
  const ft = $o('[data-rjf="type"]'), fp = $o('[data-rjf="part"]');
  if (ft) ft.addEventListener('change', () => { rjSet(sel, ft.value ? rjRetype(cur, ft.value) : null); again(); });
  if (fp) fp.addEventListener('change', () => { if (fp.value) rjSet(sel, rjRetype(cur, cur.type, fp.value)); again(); });
  ov.querySelectorAll('[data-rjc]').forEach(b => b.addEventListener('click', () => { const it = (sel.a ? D.auto.res.anchors : D.auto.res.items).find(q => q.id === sel.id), c = it.candidates[+b.dataset.rjc]; rjSet(sel, { ...c.binding }); again(); }));
  on('#rjOkAll', () => { const box = D.tab === 'anchors' ? 'anchors' : 'joints'; rjEdit(m => { for (const [id, b] of Object.entries(m[box])) if (b.source === 'auto' && rjWeak(b) && !b.conflict) { const n = { ...b, source: 'manual' }; delete n.confidence; delete n.method; m[box][id] = n; } }); again(); });
  on('[data-rjok]', () => { const b = { ...cur }; for (const k of ['conflict', 'confidence', 'method', 'name']) delete b[k]; rjSet(sel, b); again(); });
  on('[data-rjdel]', () => { rjSet(sel, null); D.sel = null; again(); });
  on('[data-rjren]', async () => { const n = await rjAskName(cur.name || ''); if (n) { rjEdit(m => { m.anchors[sel.id] = { ...m.anchors[sel.id], name: n }; }); again(); } });
  on('#rjAdd', async () => { const n = await rjAskName(''); if (!n) return; const id = 'a' + newId(), p = rjRootD(D.edit), c = tgCenter(p); rjEdit(m => { m.anchors[id] = { partId: p.id, type: 'point', ...rjPt(c), name: n, source: 'manual' }; }); D.sel = { id, a: true }; D.anch = true; rjSync(ov, true); });
  on('#rjTake', () => { D.draft.set(D.edit, D.auto.res.mapping); D.auto = null; again(); }); on('#rjDrop', () => { D.auto = null; again(); });
  const sd = $o('#rjSide'); if (sd) sd.addEventListener('change', () => { const m = rjCopy(D.draft.get(D.edit)); delete m.side; if (sd.value) m.side = sd.value; D.auto = { id: D.edit, res: rjAuto(rjRootD(D.edit), m) }; again(); });
  on('#rjFlipSides', () => { rjEdit(() => {}); D.draft.set(D.edit, rjSwapSides(D.draft.get(D.edit))); again(); toast('⇄ Đã đổi trái ↔ phải của mọi khớp và điểm neo góc này (chưa áp dụng)', 2500); });
  const mi = $o('#rjMirror'); if (mi) mi.addEventListener('change', () => { rjEdit(m => { if (mi.checked) m.mirrorSwap = true; else delete m.mirrorSwap; }); again(); });
  const rest = fn => () => { rjEdit(m => { m.rest = fn(m); }); again(); }, r = rjRootD(D.edit);
  on('#rjRestSet', () => { D.pose = 'rest'; rest(m => rjRestMake(r, m, curFrame()))(); }); on('#rjRestDraw', () => { D.pose = 'rest'; rest(m => rjRestMake(r, m, null))(); }); on('#rjRestAgain', rest(m => rjRestAgain(r, m))); on('#rjRestDel', rest(() => null));
  on('#rjRestSee', () => { D.pose = 'rest'; D.pane = 'edit'; again(); }); on('#rjRestGo', async () => { await rjRestGoDialog(r, map.rest); if (RJD) { D.pose = 'frame'; again(); } });
}
async function rjAskName(v) {
  let out = null; const ideas = ['Điểm phóng chưởng', 'Điểm gắn kiếm', 'Điểm đeo bao kiếm', 'Điểm gắn pháp bảo', 'Điểm buộc tóc'];
  await modal({ title: '📍 Tên điểm neo', html: `<input id="rjName" maxlength="40" value="${escHtml(v)}" placeholder="vd. Điểm phóng chưởng" class="rjIn"><div class="rjBtns">${ideas.map(t => `<button class="chip" data-rjidea>${t}</button>`).join('')}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Xong', primary: true, value: 1, action: () => { out = $('#rjName').value.trim(); } }],
    onOpen: ov => ov.querySelectorAll('[data-rjidea]').forEach(b => b.addEventListener('click', () => { ov.querySelector('#rjName').value = b.textContent; })) });
  return out;
}
// ↩ đưa về tư thế nghỉ: hỏi phạm vi trước
async function rjRestGoDialog(root, rest) {
  const on = i => vwOn(S.frames[i], root), all = S.frames.map((f, i) => i).filter(on), from = all.filter(i => i >= S.cur), sel = mselOn && msel.size ? all.filter(i => msel.has(S.frames[i].id)) : [];
  if (!all.length) { toast('Góc này chưa hiện ở frame nào'); return 0; }
  const v = await modal({ title: '↩ Đưa về tư thế nghỉ ở đâu?', html: `<p>Tay chân của góc <b>${VW_LONG[root.vw.k]}</b> trở về tư thế nghỉ ở các frame được chọn. Chỗ đứng, cỡ, biểu cảm và các frame khác giữ nguyên. Hoàn tác được.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, ...(sel.length ? [{ label: `☑ ${sel.length} frame đã chọn`, value: 'sel' }] : []), { label: `Mọi frame có góc này (${all.length})`, value: 'all' }, ...(from.length > 1 ? [{ label: `Từ frame ${S.cur + 1} (${from.length})`, value: 'from' }] : []), ...(on(S.cur) ? [{ label: `Chỉ frame ${S.cur + 1}`, value: 'one', primary: true }] : [])] });
  const fr = v === 'one' ? [S.cur] : v === 'from' ? from : v === 'all' ? all : v === 'sel' ? sel : []; if (!fr.length) return 0;
  const n = await rjRestApply(root, rest, fr); toast(`↩ Đã đưa về tư thế nghỉ ở ${n} frame. ↶ Hoàn tác nếu lỡ tay`, 3000); return n;
}
// khác nhau giữa mapping đã lưu và nháp: {add, change, remove} tên khớp / điểm neo, rest
function rjChanges(before, after) {
  const out = { add: [], change: [], remove: [], rest: JSON.stringify(before.rest || null) !== JSON.stringify(after.rest || null) }, core = b => JSON.stringify([b.partId || null, b.type, b.x === undefined ? null : b.x, b.y === undefined ? null : b.y, b.name || null, b.source]);
  for (const k of ['joints', 'anchors']) for (const id of new Set([...Object.keys(before[k]), ...Object.keys(after[k])])) { const a = before[k][id], b = after[k][id], nm = k === 'joints' ? (RJ_J.get(id) || { name: id }).name : '📍 ' + rjAnchorName(id, b || a); if (!a) out.add.push(nm); else if (!b) out.remove.push(nm); else if (core(a) !== core(b)) out.change.push(nm); }
  return out;
}
async function rjPreviewDialog() {
  const ids = [...new Set([...rjDirtyIds(), ...(RJD.auto ? [RJD.auto.id] : [])])], list = ids.length ? ids : [RJD.edit], keep = { pose: RJD.pose, bones: RJD.bones, anch: RJD.anch, sel: RJD.sel, zoom: RJD.zoom };
  const txt = id => { const c = rjChanges(rjOf(rjRootD(id)), rjShownMap(id)), li = (n, L) => (L.length ? `<li><b>${n} ${L.length}</b>: ${setEsc(L.join(', '))}</li>` : ''); return `<ul>${li('Thêm', c.add)}${li('Đổi', c.change)}${li('Bỏ', c.remove)}${c.rest ? '<li><b>Tư thế nghỉ</b> thay đổi</li>' : ''}${c.add.length + c.change.length + c.remove.length || c.rest ? '' : '<li>Không có gì đổi</li>'}</ul>`; };
  return modal({ title: '👁 Xem trước (chưa ghi vào dự án)', html: `<div class="rjPrev">${list.map(id => `<figure><canvas data-rjpv="${id}"></canvas><figcaption>${VW_LONG[rjRootD(id).vw.k]}</figcaption>${txt(id)}</figure>`).join('')}</div><p class="lbl">Áp dụng chỉ ghi dữ liệu liên kết, không đổi hình và dáng ở frame nào.</p>`,
    buttons: [{ label: 'Quay lại', value: null }, { label: '✓ Áp dụng', primary: true, value: 'go' }],
    onOpen: ov => { ov.querySelector('.dlg').classList.add('vwDlg'); Object.assign(RJD, { pose: 'draw', bones: true, anch: true, sel: null, zoom: new Map() }); try { ov.querySelectorAll('[data-rjpv]').forEach(c => rjPaint(c, c.dataset.rjpv, rjShownMap(c.dataset.rjpv))); } finally { Object.assign(RJD, keep); } } });
}
async function rjApplyDrafts() {
  const D = RJD; if (D.auto) { D.draft.set(D.auto.id, D.auto.res.mapping); D.auto = null; }
  const ids = rjDirtyIds(); if (!ids.length) { toast('Không có gì thay đổi'); return 0; }
  for (const id of ids) { const m = D.draft.get(id), k = rjRootD(id).vw.k; if (Object.keys(m.joints).length) m.k = k; }
  await rjWrite(ids.map(id => [rjRootD(id), D.draft.get(id)])); for (const id of ids) { D.draft.set(id, rjOf(rjRootD(id))); D.base.set(id, rjBaseOf(rjRootD(id))); }
  toast(`✓ Đã áp dụng liên kết khớp cho ${ids.length} góc. ↶ Hoàn tác nếu lỡ tay`, 2800); return ids.length;
}
async function rjDialog(rid) {
  const group = vwGroup(rid || ppSel).filter(r => r.vw), use = group.length ? group : vwAll()[0]; if (!use) { toast('Tạo nhân vật nhiều góc trước (🔄 Góc nhân vật), rồi mở 🦴 Liên kết khớp', 3500); return vwSetupDialog(rid); }
  if (playing) stopPlay();
  const ids = use.slice().sort((a, b) => (vwAngleOf(a.vw.k) ?? 999) - (vwAngleOf(b.vw.k) ?? 999)).map(r => r.id), start = vwRootOf(rid || ppSel), edit = start && ids.includes(start.id) ? start.id : ids[0];
  RJD = { ids, edit, ref: ids.find(i => i !== edit) || null, draft: new Map(ids.map(i => [i, rjOf(ppPart(i))])), base: new Map(ids.map(i => [i, rjBaseOf(ppPart(i))])), tab: 'joints', sel: null, pose: 'draw', bones: true, anch: false, labels: false, pane: 'edit', zoom: new Map(), auto: null };
  const zoom = (ov, k) => { const id = RJD.pane === 'ref' && matchMedia('(max-width:899px)').matches && RJD.ref ? RJD.ref : RJD.edit, v = RJD.zoom.get(id) || { k: 1, x: 0, y: 0 }, n = k ? clamp(v.k * k, 0.5, 8) : 1; RJD.zoom.set(id, k ? { k: n, x: v.x * n / v.k, y: v.y * n / v.k } : { k: 1, x: 0, y: 0 }); rjDraw(ov); };
  // bỏ các nháp chưa áp dụng thì hỏi
  const leave = async () => { if (!rjDirtyIds().length && !RJD.auto) return true; const v = await modal({ title: 'Có thay đổi chưa áp dụng', html: '<p>Đóng bảng thì các liên kết vừa sửa sẽ mất.</p>', buttons: [{ label: 'Quay lại', value: null }, { label: 'Bỏ thay đổi', value: 'drop' }, { label: '✓ Áp dụng rồi đóng', primary: true, value: 'go' }] }); if (v === 'go') await rjApplyDrafts(); return !!v; };
  let resize = null, esc = null;
  try {
    await modal({ title: `🦴 Liên kết khớp: ${vwCharName(use)}`, dismissable: false,
      html: `<div class="rjTop"><div class="rjScroll" id="rjViews" role="group" aria-label="Góc đang chỉnh"></div><label>So với<select id="rjRefSel"></select></label><button class="btn" id="rjSwapView" title="Đổi chỗ góc đang chỉnh và góc tham chiếu">⇆ Đổi góc</button></div>
<div class="rjWrap"><div class="rjStage"><div class="rjPaneTabs rjBtns"><button class="chip" data-rjp="edit">✎ Góc đang chỉnh</button><button class="chip" data-rjp="ref">👁 Góc tham chiếu</button></div>
<div class="rjPanes"><figure class="rjPaneE"><canvas id="rjEditCv"></canvas><figcaption id="rjEditCap"></figcaption></figure><figure class="rjPaneR"><canvas id="rjRefCv"></canvas><figcaption id="rjRefCap"></figcaption></figure></div>
<div class="rjBtns"><button class="chip" id="rjBones">🦴 Xương</button><button class="chip" id="rjAnch">📍 Điểm neo</button><button class="chip" id="rjLabels">🏷 Nhãn khớp / lớp</button><button class="chip" data-rjpose="draw">Hình gốc</button><button class="chip" data-rjpose="rest">Tư thế nghỉ</button><button class="chip" data-rjpose="frame">Frame ${S.cur + 1}</button><button class="chip" id="rjOut" aria-label="Thu nhỏ">−</button><button class="chip" id="rjIn" aria-label="Phóng to">+</button><button class="chip" id="rjFit">Vừa khung</button></div>
<div class="rjLegend">${Object.entries(RJ_ST).map(([k, v]) => `<span>${rjIcon(k)} ${v[1]}</span>`).join('')}</div><div id="rjDbg" hidden></div></div>
<div class="rjSide"><div class="rjScroll" id="rjTabs"></div><div class="rjBtns"><button class="btn" id="rjGo">🪄 Tự nhận diện khớp</button></div><div id="rjBody"></div></div></div><div class="lbl" id="rjState" role="status"></div>`,
      buttons: [{ label: 'Đóng', value: null, action: async () => (await leave() ? undefined : false) }, { label: '👁 Xem trước', value: 1, action: async () => { if (await rjPreviewDialog() === 'go') await rjApplyDrafts(); rjSync(RJD.ov); return false; } }, { label: '✓ Áp dụng', primary: true, value: 1, action: async () => { await rjApplyDrafts(); rjSync(RJD.ov); return false; } }],
      onOpen: (ov, close) => {
        const $o = q => ov.querySelector(q), D = RJD; D.ov = ov; $o('.dlg').classList.add('rjDlg');
        const turn = id => { if (id === D.edit) return; if (D.auto) { D.draft.set(D.edit, D.auto.res.mapping); D.auto = null; } if (D.ref === id) D.ref = D.edit; D.edit = id; D.pane = 'edit'; };
        $o('#rjViews').addEventListener('click', e => { const b = e.target.closest('[data-rjv]'); if (b) { turn(b.dataset.rjv); rjSync(ov); } });
        $o('#rjRefSel').addEventListener('change', e => { D.ref = e.target.value || null; if (!D.ref) D.pane = 'edit'; rjSync(ov); });
        $o('#rjSwapView').addEventListener('click', () => { if (D.ref) turn(D.ref); rjSync(ov); });
        $o('#rjTabs').addEventListener('click', e => { const b = e.target.closest('[data-rjt]'); if (b) { D.tab = b.dataset.rjt; if (D.tab === 'anchors') D.anch = true; $o('#rjBody').scrollTop = 0; rjSync(ov); } });
        ov.querySelectorAll('[data-rjp]').forEach(b => b.addEventListener('click', () => { D.pane = b.dataset.rjp; if (D.pane === 'ref' && !D.ref) D.ref = D.ids.find(i => i !== D.edit) || null; if (!D.ref) { D.pane = 'edit'; toast('Nhân vật mới có 1 góc'); } rjSync(ov); }));
        ov.querySelectorAll('[data-rjpose]').forEach(b => b.addEventListener('click', () => { D.pose = b.dataset.rjpose; if (D.pose === 'rest' && !rjShownMap(D.edit).rest) toast('Góc này chưa đặt tư thế nghỉ: đang hiện hình gốc'); rjSync(ov); }));
        $o('#rjBones').addEventListener('click', () => { D.bones = !D.bones; rjSync(ov); }); $o('#rjAnch').addEventListener('click', () => { D.anch = !D.anch; rjSync(ov); }); $o('#rjLabels').addEventListener('click', () => { D.labels = !D.labels; rjSync(ov); });
        $o('#rjIn').addEventListener('click', () => zoom(ov, 1.4)); $o('#rjOut').addEventListener('click', () => zoom(ov, 1 / 1.4)); $o('#rjFit').addEventListener('click', () => zoom(ov, 0));
        $o('#rjGo').addEventListener('click', () => { D.auto = null; D.auto = { id: D.edit, res: rjAuto(rjRootD(D.edit), D.draft.get(D.edit)) }; if (D.tab !== 'anchors') D.tab = 'joints'; D.sel = null; $o('#rjBody').scrollTop = 0; rjSync(ov); });
        rjWirePane(ov, $o('#rjEditCv'), true); rjWirePane(ov, $o('#rjRefCv'), false);
        resize = new ResizeObserver(() => rjDraw(ov)); resize.observe($o('.rjPanes'));
        esc = async e => { if (e.key !== 'Escape' || [...document.querySelectorAll('.ov')].pop() !== ov) return; e.preventDefault(); e.stopPropagation(); if (await leave()) close(null); }; document.addEventListener('keydown', esc, true);
        rjSync(ov);
      } });
  } finally { if (resize) resize.disconnect(); if (esc) document.removeEventListener('keydown', esc, true); RJD = null; }
}
