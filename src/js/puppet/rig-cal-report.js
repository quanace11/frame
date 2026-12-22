/* ===== 📊 Báo cáo hiệu chuẩn (R2.5 mục X, docs/rig-r25.md): mỗi hướng Đạt / Cần kiểm tra / Thiếu dữ liệu / Lỗi, kèm số đo =====
   Chỉ ĐỌC. rcReport(group, {drafts}) → JSON thuần (dùng chung cho bảng, API, file .txt).
   Số đo KHÔNG lấy lại số mà nút Tự căn đã tính: đo mốc trên hình (rcMeasure), cho đi qua phép đặt đang dùng (rcMat) rồi so với góc chuẩn. Có
   thêm 2 phép đo độc lập với chỗ căn: vai / hông / gối cao bằng góc chuẩn không, và đáy HÌNH bàn chân có chạm vạch đất không.
   Thiếu mốc thì số đó là null và hướng đó là "Thiếu dữ liệu", không bao giờ "Đạt".
   px = điểm ảnh của góc chuẩn · px720 = quy về khung hình có cạnh ngắn 720. */
const RC_ST = { ok: ['✓', 'Đạt', 'ok'], check: ['!', 'Cần kiểm tra', 'confirm'], missing: ['○', 'Thiếu dữ liệu', 'unset'], error: ['✕', 'Lỗi', 'error'] };   // ký hiệu, chữ, màu dùng chung với 🦴
const RC_LIMITS = Object.freeze({ groundPx720: 2, heightPct: 1, centerPct: 1, bodyPct: 5, solePct: 2 });   // bodyPct, solePct, centerPct: % chiều cao chuẩn
const RC_NEED = ['root', 'pelvis', 'chest', 'head', ...['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'].flatMap(j => [j + 'L', j + 'R'])];
const RC_LOST = new Set(['PART_NOT_FOUND', 'ANCHOR_NO_PART', 'PART_OTHER_VIEW', 'PART_OTHER_CHARACTER', 'PART_CYCLE']);
const rcRank = s => ['ok', 'check', 'missing', 'error'].indexOf(s);
const rcR2 = v => (rcNum(v) ? Math.round(v * 100) / 100 + 0 : null);
const rcTo720 = v => (rcNum(v) ? v * 720 / Math.min(W, H) : null);
// đáy hình của các bàn chân đang chạm đất, trong hệ nhân vật (y > 0 = thấp hơn vạch đất); null = không có mảnh để đo
function rcSoleY(root, cal, m, T) {
  const map = rcMap(root, cal), M = rcRestMats(root, cal); let y = -Infinity;
  for (const s of m.standing || []) for (const b of [map.anchors['ground' + s], map.joints['foot' + s], map.joints['ankle' + s]]) {
    const p = b && ppPart(b.partId), A = p && M[p.id]; if (A) for (const q of rkPts(p)) y = Math.max(y, mApply(mMul(T, A), q.x, q.y).y);
  }
  return y > -Infinity ? y : null;
}
// số đo + vấn đề của 1 góc có hình riêng
function rcReportView(root, group, ref, RM, drafts) {
  const cal = rcCal(root, drafts), map = rcMap(root, cal), m = rcMeasure(root, cal), T = rcMat(root, cal), B = rcMatBefore(root, group, false, drafts), issues = [], add = (level, code, text, x) => issues.push({ level, code, text, ...x });
  const HT = ref.height, y = (M, q) => (M && q ? mApply(M, q.x, q.y).y : null), x = (M, q) => (M && q ? mApply(M, q.x, q.y).x : null), tall = M => (M && m.skullTop && m.ground ? y(M, m.ground) - y(M, m.skullTop) : null), pct = h => (rcNum(h) && HT ? (h / HT - 1) * 100 : null);
  const after = tall(T), before = tall(B), gy = y(T, m.ground), cx = x(T, m.center);
  const row = {
    height: { reference: rcR2(HT), before: rcR2(before), after: rcR2(after), errorPct: rcR2(pct(after)), beforeErrorPct: rcR2(pct(before)), source: m.source.skullTop || null }, scale: T ? Math.round(cal.s * 1e4) / 1e4 : null,
    ground: { errorPx: rcR2(gy), errorPx720: rcR2(rcTo720(gy)), beforePx: rcR2(y(B, m.ground)), solePx: null, source: m.source.ground || null, feet: { ...m.feet } }, center: { errorPx: rcR2(cx), errorPx720: rcR2(rcTo720(cx)), beforePx: rcR2(x(B, m.center)) },
    body: {}, missingJoints: [], hiddenJoints: [], missingAnchors: [], abnormalRotations: rcAngleIssues(root, cal), lostLinks: [],
  };
  // --- thiếu dữ liệu
  if (!T) add('missing', 'NOT_CALIBRATED', 'Góc này chưa hiệu chuẩn'); if (!HT) add('missing', 'NO_REFERENCE', 'Góc chuẩn chưa đo được chiều cao nên chưa so được');
  if (!m.skullTop) add('missing', 'NO_SKULL', 'Chưa có đỉnh đầu'); if (!m.ground) add('missing', 'NO_GROUND', 'Chưa có điểm chân chạm đất'); if (!m.center) add('missing', 'NO_CENTER', 'Chưa có tâm hông');
  for (const id of RC_NEED) { const b = rjHas(map.joints, id) ? map.joints[id] : null; if (!b) row.missingJoints.push(id); else if (b.type === 'hidden') row.hiddenJoints.push(id); }
  if (row.missingJoints.length) add('missing', 'MISSING_JOINT', `Thiếu khớp: ${row.missingJoints.map(id => RJ_J.get(id).name).join(', ')}. Khớp không thấy ở góc này thì đánh dấu Bị che`, { joints: row.missingJoints });
  const off = id => { const b = map.joints[id]; return b && (b.type === 'hidden' || b.type === 'none'); };
  for (const s of ['L', 'R']) { if (!map.anchors['ground' + s] && !['hidden', 'none'].includes(cal.feet[s]) && !off('ankle' + s)) row.missingAnchors.push('ground' + s); if (!map.anchors['grip' + s] && !off('wrist' + s)) row.missingAnchors.push('grip' + s); }
  if (row.missingAnchors.length) add('missing', 'MISSING_ANCHOR', `Thiếu điểm neo: ${row.missingAnchors.map(id => rjAnchorName(id)).join(', ')}`, { anchors: row.missingAnchors });
  // --- lỗi
  for (const q of rcCheck(root, cal)) add('error', q.code, q.text); if (T && !rcInv(T)) add('error', 'NOT_INVERTIBLE', 'Phép đổi toạ độ không tính ngược được');
  const rj = rjCheck(root, map); for (const q of rj) if (RC_LOST.has(q.code)) row.lostLinks.push({ code: q.code, text: q.text, jointId: q.jointId || null, anchorId: q.anchorId || null, partId: q.partId || null }); else if (q.level === 'error' && q.code !== 'REQUIRED_MISSING') add('error', q.code, q.text);
  for (const [k, b] of Object.entries(cal.marks)) { const p = ppPart(b.partId); if (!p || (ppCharOf(p) || p.id) !== root.id) row.lostLinks.push({ code: 'MARK_NO_PART', text: `Mốc ${RC_MARKS[k]}: mảnh không còn`, jointId: null, anchorId: null, partId: b.partId }); }
  if (row.lostLinks.length) add('error', 'LOST_LINK', `${row.lostLinks.length} liên kết trỏ tới mảnh không còn hoặc của góc khác: ${row.lostLinks.slice(0, 3).map(q => q.text).join('; ')}`);
  // --- cần kiểm tra
  if (rcNum(gy) && Math.abs(rcTo720(gy)) > RC_LIMITS.groundPx720) add('check', 'GROUND_OFF', `Chân ${gy > 0 ? 'thấp' : 'cao'} hơn mặt đất ${rcFmt(Math.abs(rcTo720(gy)))} px`);
  if (rcNum(after) && HT && Math.abs(pct(after)) > RC_LIMITS.heightPct) add('check', 'HEIGHT_OFF', `Cao ${pct(after) > 0 ? 'hơn' : 'kém'} góc chuẩn ${rcFmt(Math.abs(pct(after)))}%`);
  if (rcNum(cx) && HT && Math.abs(cx) / HT * 100 > RC_LIMITS.centerPct) add('check', 'CENTER_OFF', `Tâm lệch sang ${cx > 0 ? 'phải' : 'trái'} ${rcFmt(Math.abs(rcTo720(cx)))} px`);
  const RT = rcMat(ref.root, rcCal(ref.root, drafts)); if (T && RT && HT) for (const k of ['shoulder', 'hip', 'knee']) if (m[k] && RM[k]) {
    const d = (mApply(RT, RM[k].x, RM[k].y).y - y(T, m[k])) / HT * 100; row.body[k] = rcR2(d); if (Math.abs(d) > RC_LIMITS.bodyPct) add('check', 'BODY_OFF', `${RC_MARKS[k]} ${d > 0 ? 'cao' : 'thấp'} hơn góc chuẩn ${rcFmt(Math.abs(d))}% chiều cao`, { mark: k });
  }
  const sole = T && rcSoleY(root, cal, m, T); if (rcNum(sole)) { row.ground.solePx = rcR2(sole); if (HT && Math.abs(sole) / HT * 100 > RC_LIMITS.solePct) add('check', 'SOLE_OFF', `Đáy hình bàn chân ${sole > 0 ? 'thấp' : 'cao'} hơn mặt đất ${rcFmt(Math.abs(rcTo720(sole)))} px`); }
  if (rcGuessed(root, cal)) add('check', 'GUESSED', 'Khớp do app tự đoán, chưa ai xác nhận: mở 🦴 Liên kết khớp'); else { const n = rj.filter(q => q.code === 'NEEDS_CONFIRM' || q.code === 'ROLE_NAME_CONFLICT').length; if (n) add('check', 'NEEDS_CONFIRM', `${n} khớp app đoán chưa chắc, cần bạn xác nhận`); }
  for (const q of rj) if (q.code === 'REST_STALE' || q.code === 'SIDE_SWAPPED' || q.code === 'ANGLE_CHANGED') add('check', q.code, q.text);
  for (const q of row.abnormalRotations) add(q.spin ? 'info' : 'check', q.spin ? 'SPIN' : 'ABNORMAL_ROTATION', `${q.name}: góc ${rcFmt(q.deg)}° ${q.where === 'rest' ? 'trong tư thế nghỉ' : `ở ${q.frames.length} frame`}, hướng thật là ${rcFmt(q.base)}°${q.spin ? '. Động tác xoay có chủ đích, giữ nguyên' : ''}`, { partId: q.partId });
  // --- cho biết thêm
  if (m.bun) add('info', 'BUN', 'Tóc búi / mũ nhô trên hộp sọ không tính vào chiều cao'); if (row.hiddenJoints.length) add('info', 'HIDDEN_JOINT', `Bị che ở góc này: ${row.hiddenJoints.map(id => RJ_J.get(id).name).join(', ')}`);
  return { ...row, issues };
}
function rcReport(group, o = {}) {
  const drafts = o.drafts || null, ref = rcRef(group, drafts), RM = rcMeasure(ref.root, rcCal(ref.root, drafts)), memo = new Map();
  const rows = RC_ANG.map(angle => {
    const v = rcTurnView(group, angle), head = { angle, kind: v.kind, name: VW_LONG[v.kind], source: v.status, rootId: v.rootId, mirroredFrom: v.fl ? vwAngleOf(ppPart(v.rootId).vw.k) : null, reference: v.rootId === ref.root.id && !v.fl };
    if (!v.rootId) return { ...head, status: 'missing', issues: [{ level: 'missing', code: 'NO_VIEW', text: 'Chưa có hình cho hướng này' + (Object.values(VW_MIRROR).includes(v.kind) && group.some(r => r.vw.k === VW_MIRROR[v.kind]) ? '. Có thể bật Cho phép lật ngang ở 🔄 Góc nhân vật' : '') }] };
    if (!memo.has(v.rootId)) memo.set(v.rootId, rcReportView(ppPart(v.rootId), group, ref, RM, drafts));
    const d = rjCopy(memo.get(v.rootId)); if (v.fl) { for (const k of ['errorPx', 'errorPx720', 'beforePx']) if (d.center[k]) d.center[k] = -d.center[k]; d.issues = d.issues.map(q => (q.code === 'CENTER_OFF' ? { ...q, text: `Tâm lệch sang ${d.center.errorPx > 0 ? 'phải' : 'trái'} ${rcFmt(Math.abs(d.center.errorPx720))} px` } : q)); d.issues.push({ level: 'info', code: 'MIRRORED', text: `Đang dùng hình lật ngang của góc ${head.mirroredFrom}°` }); }
    return { ...head, status: d.issues.reduce((s, q) => (rcRank(q.level) > rcRank(s) ? q.level : s), 'ok'), ...d };
  });
  const counts = Object.fromEntries(Object.keys(RC_ST).map(k => [k, rows.filter(r => r.status === k).length]));
  return { groupId: group[0].vw.g, name: vwCharName(group), status: rows.reduce((s, r) => (rcRank(r.status) > rcRank(s) ? r.status : s), 'ok'), counts, draft: !!drafts, limits: { ...RC_LIMITS }, reference: { angle: vwAngleOf(ref.root.vw.k), rootId: ref.root.id, height: rcR2(ref.height), manual: ref.manual, chosen: ref.set }, rows };
}

/* --- hiện báo cáo --- */
const rcFmt = v => (rcNum(v) ? (Math.round(v * 10) / 10 + 0).toLocaleString('vi-VN') : 'chưa đo được');
const rcUnit = (v, u) => (rcNum(v) ? rcFmt(v) + u : 'chưa đo được');
const rcTimes = v => (rcNum(v) ? '×' + v.toLocaleString('vi-VN', { maximumFractionDigits: 3 }) : 'chưa có');
// các dòng số của 1 hướng: [[tên, giá trị]]
function rcReportLines(r) {
  if (!r.height) return []; const nm = (L, f) => (L.length ? L.map(f).join(', ') : 'không');
  return [['Chiều cao tham chiếu', rcUnit(r.height.reference, ' px')], ['Chiều cao sau hiệu chuẩn', rcNum(r.height.after) ? `${rcFmt(r.height.after)} px (lệch ${rcFmt(r.height.errorPct)}%, trước: ${rcFmt(r.height.beforeErrorPct)}%)` : 'chưa đo được'], ['Hệ số cỡ', rcTimes(r.scale)],
    ['Sai lệch mặt đất', rcUnit(r.ground.errorPx720, ' px')], ['Sai lệch tâm', rcUnit(r.center.errorPx720, ' px')], ['Vai / hông / gối so với góc chuẩn', ['shoulder', 'hip', 'knee'].map(k => (rcNum(r.body[k]) ? rcFmt(r.body[k]) + '%' : '–')).join(' / ')],
    ['Khớp còn thiếu', nm(r.missingJoints, id => RJ_J.get(id).name)], ['Điểm neo còn thiếu', nm(r.missingAnchors, id => rjAnchorName(id))], ['Góc xoay bất thường', nm(r.abnormalRotations.filter(q => !q.spin), q => `${q.name} ${rcFmt(q.deg)}°`)], ['Mảnh mất liên kết', r.lostLinks.length ? r.lostLinks.length + ' chỗ' : 'không'], ['Hình', r.source === 'mirrored' ? `lật ngang từ góc ${r.mirroredFrom}°` : 'riêng']];
}
const rcCountText = R => Object.keys(RC_ST).filter(k => R.counts[k]).map(k => `${RC_ST[k][0]} ${R.counts[k]} ${RC_ST[k][1].toLowerCase()}`).join(' · ');
function rcReportText(R) {
  return [`BÁO CÁO HIỆU CHUẨN: ${R.name}`, `Góc chuẩn ${R.reference.angle ?? '?'}°, cao ${rcUnit(R.reference.height, ' px')}${R.reference.manual ? ' (đặt tay)' : ''}`, rcCountText(R), ''].concat(R.rows.flatMap(r => [`${r.name}: ${RC_ST[r.status][1].toUpperCase()}`, ...rcReportLines(r).map(([k, v]) => `  ${k}: ${v}`), ...r.issues.map(q => `  - ${q.text}`), ''])).join('\n');
}
function rcReportHtml(R) {
  const icon = s => `<span class="rjSt" data-st="${RC_ST[s][2]}" aria-hidden="true">${RC_ST[s][0]}</span>`, first = R.rows.findIndex(r => r.status !== 'ok' && r.height);
  return `<p>${rcCountText(R)}</p><p class="lbl">Góc chuẩn ${R.reference.angle ?? '?'}°, cao ${rcUnit(R.reference.height, ' px')}. Sai lệch px tính trên khung hình 720p. Đạt khi lệch đất ≤ ${RC_LIMITS.groundPx720} px, lệch cao ≤ ${RC_LIMITS.heightPct}% và đủ mốc.</p>
${R.rows.map((r, i) => `<details class="rcRow" data-rcr="${r.angle}" data-status="${r.status}"${i === first ? ' open' : ''}><summary>${icon(r.status)}<b>${r.name}</b><span class="rcStT">${RC_ST[r.status][1]}</span><small>${r.height ? `cao lệch ${rcUnit(r.height.errorPct, '%')} · đất ${rcUnit(r.ground.errorPx720, ' px')} · tâm ${rcUnit(r.center.errorPx720, ' px')}` : setEsc(r.issues[0].text)}</small></summary>
${r.issues.map(q => `<div class="rjMsg" data-lv="${q.level === 'error' ? 'error' : q.level === 'info' ? 'info' : 'warn'}">${setEsc(q.text)}</div>`).join('')}${r.height ? `<table class="rjTb">${rcReportLines(r).map(([k, v]) => `<tr><th scope="row">${k}</th><td>${setEsc(v)}</td></tr>`).join('')}</table>` : ''}</details>`).join('')}`;
}
async function rcReportDialog(gid, o = {}) {
  const group = vwAll().find(g => g[0].vw.g === gid); if (!group) { toast('Nhân vật này chưa có góc nhìn'); return null; } const R = rcReport(group, o);
  await modal({ title: `📊 Báo cáo hiệu chuẩn: ${R.name}${R.draft ? ' (bản nháp)' : ''}`, html: `<div class="rcReport">${rcReportHtml(R)}</div>`,
    buttons: [{ label: '💾 Lưu báo cáo', action: async () => { await deliverFile(new Blob([rcReportText(R)], { type: 'text/plain;charset=utf-8' }), mboxSlug(R.name) + '-bao-cao-hieu-chuan.txt'); return false; } }, { label: 'Đóng', value: null, primary: true }], onOpen: ov => { ov.querySelector('.dlg').classList.add('vwDlg', 'rcRpDlg'); rcKeepKeys(ov); } });
  return R;
}
