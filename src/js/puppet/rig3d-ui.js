/* ===== 🧊 Bảng Xương 3D (R3): mở từ 🔄 Góc nhân vật, Menu → Nhân vật hoặc 🔎 Tìm =====
   Trái: bộ xương 3D (kéo bàn tay / bàn chân = IK, kéo hông = nhún, 2 bàn chân đứng yên; kéo chỗ trống = xoay hướng). Phải: hình 2D thật của
   góc app sẽ chọn, dựng trên frame nháp nên chưa đổi dự án. "◆ Đặt keyframe 3D" mới ghi (1 bước hoàn tác). R3D = trạng thái bảng đang mở. */
let R3D = null;
const R3_TABS = [['pose', '🤸 Dáng'], ['move', '🎬 Chuyển động'], ['body', '📏 Bộ xương']];
const R3_SETS = [['body', 'Thân', d => !d.side], ['armL', 'Tay trái', d => /^(arm|elbow|hand).*L$/.test(d.id)], ['armR', 'Tay phải', d => /^(arm|elbow|hand).*R$/.test(d.id)], ['legL', 'Chân trái', d => /^(leg|knee|foot).*L$/.test(d.id)], ['legR', 'Chân phải', d => /^(leg|knee|foot).*R$/.test(d.id)]];
const R3_DRAG = ['wristL', 'wristR', 'ankleL', 'ankleR', 'pelvis'];
const r3Turn = a => ((a % 360) + 360) % 360, r3Side = s => (s === 'L' ? '#2f7bff' : s === 'R' ? '#d61f7f' : '#7a5b00');
const r3Dirty = () => JSON.stringify(r3Norm(R3D.key)) !== R3D.base;
// chuyển khung của bảng tới frame i (không đổi frame đang xem của app cho tới khi ghi)
function r3Load(i) { const k = r3Start(R3D.group, i); R3D.i = i; if (k) { R3D.key = r3Norm(k); R3D.key.yaw = k.yaw; } R3D.hidden = !k; R3D.base = JSON.stringify(r3Norm(R3D.key)); R3D.undo = []; }
const r3Keep = () => { R3D.undo.push(JSON.stringify(R3D.key)); if (R3D.undo.length > 60) R3D.undo.shift(); };

/* --- 2 khung hình --- */
function r3Fit(cv) { const b = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(40, b.width), h = Math.max(40, b.height); if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); } const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.setTransform(dpr, 0, 0, dpr, 0, 0); return { x, w, h }; }
function r3PaintBones(cv, key, L) {
  const { x, w, h } = r3Fit(cv), F = r3Fk(L, key.p), k = Math.min(w / 1.25, h / 1.32), low = r3Low(F.J), gy = h * 0.93, at = v => { const q = r3Proj(v, key.yaw); return { x: w / 2 + q.x * k, y: gy + (q.y + low - key.h) * k, z: q.z }; };
  // mặt đất: vòng tròn hướng, mũi tên = phía trước mặt
  x.strokeStyle = '#b9bdc9'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(w / 2, gy, 0.42 * k, 0.1 * k, 0, 0, 7); x.stroke();
  const f = r3Proj(r3V(0, 0, 1), key.yaw), ax = w / 2 + f.x * 0.42 * k, ay = gy + f.z * 0.1 * k; x.strokeStyle = x.fillStyle = '#e8590c'; x.lineWidth = 3; x.beginPath(); x.moveTo(w / 2, gy); x.lineTo(ax, ay); x.stroke(); x.beginPath(); x.arc(ax, ay, 6, 0, 7); x.fill();
  const J = Object.fromEntries(Object.entries(F.J).map(([n, v]) => [n, at(v)])), bones = [...RJ_BONES.filter(b => J[b.from] && J[b.to]).map(b => [b.from, b.to, b.side]), ['pelvis', 'spine', null], ['spine', 'chest', null], ['chest', 'neck', null], ['neck', 'head', null], ['chest', 'shoulderL', 'L'], ['chest', 'shoulderR', 'R'], ['pelvis', 'hipL', 'L'], ['pelvis', 'hipR', 'R']];
  x.lineCap = 'round'; const seen = new Set();
  for (const [a, b, s] of bones.sort((p, q) => J[p[0]].z + J[p[1]].z - J[q[0]].z - J[q[1]].z)) { if (seen.has(a + b)) continue; seen.add(a + b); const near = clamp(1 + (J[a].z + J[b].z) * 0.9, 0.55, 1.6); x.lineWidth = 9 * near; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(J[a].x, J[a].y); x.lineTo(J[b].x, J[b].y); x.stroke(); x.lineWidth = 5.5 * near; x.strokeStyle = r3Side(s); x.stroke(); }
  // đầu: vòng tròn + mũi chỉ hướng mặt
  const R = Math.max(L.head * 0.95, 0.06), n = at(r3Add(F.J.head, r3Ap(F.D, r3V(0, 0, 1)), R)); x.lineWidth = 3; x.strokeStyle = '#7a5b00'; x.fillStyle = '#fff6da'; x.beginPath(); x.arc(J.head.x, J.head.y, R * k, 0, 7); x.fill(); x.stroke(); if (n.z > J.head.z - 0.02) { x.fillStyle = '#e8590c'; x.beginPath(); x.arc(n.x, n.y, 5, 0, 7); x.fill(); }
  const marks = R3_DRAG.map(id => ({ id, ...J[id] })); x.font = '600 12px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const m of marks) { const s = /[LR]$/.test(m.id) ? m.id.slice(-1) : null, on = R3D.hot === m.id; x.beginPath(); x.arc(m.x, m.y, on ? 13 : 10, 0, 7); x.fillStyle = on ? '#111' : r3Side(s); x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#fff'; x.fillText(s === 'L' ? 'T' : s === 'R' ? 'P' : '⇕', m.x, m.y + 0.5); }
  cv.r3 = { k, marks };
}
function r3PaintDoll(cv, f, key) {
  const { x, w, h } = r3Fit(cv), k = Math.min(w / (1.25 * key.s), h / (1.32 * key.s)); if (!f) return; x.translate(w / 2, h * 0.93); x.scale(k, k); x.translate(-key.x, -key.y); x.strokeStyle = '#b9bdc9'; x.lineWidth = 1.5 / k; x.beginPath(); x.moveTo(key.x - key.s, key.y); x.lineTo(key.x + key.s, key.y); x.stroke(); drawPuppet(x, f.pp, { ...(f.lip || {}), stg: undefined });
}
function r3Redraw(ov) {
  const D = R3D, cap = ov.querySelector('#r3PvCap'); if (!D) return; let key = D.key, f = null, view = null, off = 0;
  if (D.play) { const i = D.play.i; f = S.frames[i]; key = c3See(f, r3At(D.g, i) || key); const r = vwShown(f, D.group); view = r && vwKindOn(f, r); if (view) off = r3Gap(vwAngleOf(view), key.yaw); }
  else if (!D.hidden) { const R = r3Draft(D.group, D.i, key, true); if (R) { f = R.f; view = R.view.kind; off = R.view.off; } }
  r3PaintBones(ov.querySelector('#r3Cv'), key, D.L); r3PaintDoll(ov.querySelector('#r3Pv'), f, key);
  cap.textContent = !view ? 'Nhân vật đang ẩn ở frame này' : `Hình 2D: ${VW_LONG[view]}${off > 23 ? ` · lệch ${Math.round(off)}° vì chưa có góc gần hơn` : ''}`; cap.classList.toggle('warn', !view || off > 23);
  const y = Math.round(r3Turn(key.yaw)) % 360, s = ov.querySelector('#r3Yaw'); if (+s.value !== y) s.value = y; ov.querySelector('#r3YawV').textContent = y + '°'; ov.querySelectorAll('[data-r3y]').forEach(b => b.classList.toggle('on', +b.dataset.r3y === y));
  if (!D.play) ov.querySelector('#r3State').textContent = D.hidden ? '' : r3Dirty() ? '• Dáng này chưa ghi' : r3KeyOf(S.frames[D.i], D.g) ? '◆ Frame này là keyframe 3D' : r3At(D.g, D.i) ? '〰 Frame này tự chuyển giữa 2 keyframe 3D' : 'Frame này chưa có keyframe 3D';
}
// đổi hướng theo đường ngắn nhất từ hướng đang có (yaw cộng dồn được quá 360°)
const r3SetYaw = a => { const k = R3D.key; k.yaw += wrapRad((a - k.yaw) * DEG) / DEG; k.yaw = Math.round(k.yaw * 100) / 100; };
function r3Drag(ov, cv) {
  let act = null; const pos = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); if (act || !cv.r3 || R3D.hidden) return; r3Halt(ov); cv.setPointerCapture(e.pointerId); const p = pos(e), hit = cv.r3.marks.map(m => ({ m, d: Math.hypot(m.x - p.x, m.y - p.y) })).filter(q => q.d < 26).sort((a, b) => a.d - b.d)[0];
    act = { id: e.pointerId, p, hit: hit && hit.m.id, k: cv.r3.k, key: JSON.parse(JSON.stringify(R3D.key)), kept: false }; R3D.hot = act.hit; if (act.hit) r3Redraw(ov);
  });
  cv.addEventListener('pointermove', e => {
    if (!act || e.pointerId !== act.id) return; const p = pos(e), dx = p.x - act.p.x, dy = p.y - act.p.y, D = R3D; if (!act.kept) { if (Math.hypot(dx, dy) < 4) return; act.kept = true; r3Keep(); }
    if (!act.hit) { D.key.yaw = Math.round((act.key.yaw + dx * 0.6) * 100) / 100; r3Redraw(ov); return; }
    const J = r3Fk(D.L, act.key.p).J, mv = r3Unproj({ x: dx / act.k, y: dy / act.k, z: 0 }, act.key.yaw); let q = act.key.p;
    if (act.hit === 'pelvis') { for (const n of ['ankleL', 'ankleR']) q = r3Ik(D.L, q, n, r3Add(J[n], mv, -1)).pose; D.key.x = act.key.x + dx / act.k * D.key.s; }   // hông dời, 2 bàn chân đứng yên
    else q = r3Ik(D.L, q, act.hit, r3Add(J[act.hit], mv)).pose;
    D.key.p = q; r3Redraw(ov);
  });
  const up = e => { if (!act || e.pointerId !== act.id) return; act = null; R3D.hot = null; r3Body(ov); r3Redraw(ov); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}

/* --- phát thử trong bảng --- */
function r3Halt(ov) { const D = R3D; if (!D || !D.play) return; clearTimeout(D.play.t); D.play = null; const b = ov.querySelector('#r3Play'); if (b) b.textContent = '▶ Xem đoạn 3D'; r3Redraw(ov); }
function r3PlayIn(ov) {
  const D = R3D, K = r3Keys(D.g); if (D.play) return r3Halt(ov); if (K.length < 2) { toast('Cần ít nhất 2 keyframe 3D để xem chuyển động'); return; }
  const a = K[0], b = K[K.length - 1]; D.play = { i: a, t: 0 }; ov.querySelector('#r3Play').textContent = '⏹ Dừng';
  const step = () => { if (R3D !== D || !D.play) return; r3Redraw(ov); D.play.t = setTimeout(() => { if (!D.play) return; D.play.i = D.play.i >= b ? a : D.play.i + 1; step(); }, clamp(S.frames[D.play.i].dur, 30, 2000)); }; step();
}

/* --- bảng bên --- */
const r3Slide = (id, name, min, max, v, unit = '°', step = 1) => `<div class="r3Row" data-r3row="${id}"><label for="r3s-${id}">${name}</label><output>${v}${unit}</output><input type="range" id="r3s-${id}" min="${min}" max="${max}" step="${step}" value="${v}"><button class="chip" data-r3z="${id}" aria-label="${name}: về mặc định">↺</button></div>`;
function r3ManualBetween(group, a, b) { const g = group[0].vw.g; let n = 0; for (let i = a; i <= b; i++) { const f = S.frames[i], r = vwShown(f, group); if (r && !r3KeyOf(f, g) && !r3At(g, i) && vwOwn(f, r)) n++; } return n; }
function r3Body(ov) {
  const D = R3D, body = ov.querySelector('#r3Body'), $o = q => body.querySelector(q), y = body.scrollTop, K = r3Keys(D.g), prev = K.filter(i => i < D.i).pop();
  ov.querySelector('#r3Tabs').innerHTML = R3_TABS.map(([k, n]) => `<button class="chip${k === D.tab ? ' on' : ''}" data-r3t="${k}">${n}</button>`).join('');
  ov.querySelector('#r3At').textContent = `Frame ${D.i + 1}/${S.frames.length}`; ov.querySelector('#r3Prev').disabled = D.i < 1; ov.querySelector('#r3Next').disabled = D.i >= S.frames.length - 1; ov.querySelector('#r3Undo').disabled = !D.undo.length;
  if (D.tab === 'pose') {
    const set = R3_SETS.find(q => q[0] === D.set), man = prev === undefined ? 0 : r3ManualBetween(D.group, prev + 1, D.i - 1);
    body.innerHTML = `<h4>Dáng mẫu</h4><div class="rjBtns">${R3_POSES.map(([id, n]) => `<button class="chip" data-r3p="${id}">${n}</button>`).join('')}<button class="chip" id="r3Mirror">⇄ Đổi trái ↔ phải</button></div>
<h4>Chỉnh từng khớp</h4><div class="rjBtns">${R3_SETS.map(([k, n]) => `<button class="chip${k === D.set ? ' on' : ''}" data-r3g="${k}">${n}</button>`).join('')}</div>${R3_DOF.filter(set[2]).map(d => r3Slide(d.id, d.name, d.min, d.max, Math.round(D.key.p[d.id] || 0))).join('')}
<h4>Chỗ đứng</h4>${r3Slide('_h', 'Nhấc khỏi đất', 0, 150, Math.round(D.key.h * 100), '%')}
${prev === undefined ? '' : `<label class="vwChk"><input type="checkbox" id="r3Join"${D.join ? ' checked' : ''}> Tự chuyển từ keyframe 3D ở frame ${prev + 1} tới đây</label>${D.join && man ? `<div class="rjMsg" data-lv="warn">! ${man} frame ở giữa đang có dáng tạo tay sẽ được thay (↶ hoàn tác được)</div>` : ''}`}`;
  } else if (D.tab === 'move') {
    body.innerHTML = `<p class="lbl">Bắt đầu từ frame ${D.i + 1} với dáng và hướng đang xem. App thêm frame mới ngay sau frame này; 1 lần ↶ là bỏ hết.</p>
<h4>🔄 Quay người</h4><div class="rjF"><label>Quay<select id="r3Deg">${[[90, '¼ vòng sang phải'], [-90, '¼ vòng sang trái'], [180, 'Quay ra sau'], [360, 'Trọn 1 vòng'], [-360, '1 vòng ngược lại']].map(([v, n]) => `<option value="${v}"${v === D.deg ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label>Số frame<input type="number" class="rjIn" id="r3SpinN" min="2" max="120" value="${D.spinN}"></label></div><button class="btn" id="r3Spin">🔄 Tạo cảnh quay người</button>
<h4>🚶 Đi theo hướng mặt</h4><div class="rjF"><label>Kiểu<select id="r3Gait"><option value="walk">Đi bộ</option><option value="run"${D.run ? ' selected' : ''}>Chạy</option></select></label><label>Số bước<input type="number" class="rjIn" id="r3Steps" min="1" max="40" value="${D.steps}"></label><label>Frame mỗi bước<input type="number" class="rjIn" id="r3Per" min="3" max="24" value="${D.per}"></label></div><button class="btn" id="r3Walk">🚶 Tạo bước đi</button>
<h4>◆ Keyframe 3D (${K.length})</h4>${K.map(i => { const k = r3KeyOf(S.frames[i], D.g); return `<div class="r3Key"><button class="rjRow${i === D.i ? ' on' : ''}" data-r3k="${i}"><span class="rjNm"><b>Frame ${i + 1}</b><small>Hướng ${Math.round(r3Turn(k.yaw))}°${k.end ? ' · hết đoạn' : ''}</small></span></button><button class="chip" data-r3del="${i}" aria-label="Bỏ keyframe 3D ở frame ${i + 1}">🗑</button></div>`; }).join('') || '<p class="lbl">Chưa có. Chỉnh dáng rồi bấm ◆ Đặt keyframe 3D.</p>'}`;
  } else {
    const Q = r3Issues(D.group), src = { manual: 'bạn đặt', measured: 'đo từ hình', default: 'tạm theo tỉ lệ thường' };
    body.innerHTML = `${Q.map(q => `<div class="rjMsg" data-lv="${q.level}">${q.level === 'error' ? '✕' : q.level === 'warn' ? '!' : 'ℹ'} ${setEsc(q.text)}</div>`).join('') || '<p>✓ Mọi góc đã sẵn sàng.</p>'}<div class="rjBtns"><button class="btn" id="r3Rig">🦴 Mở Liên kết khớp</button></div>
<h4>Độ dài xương (% chiều cao)</h4><p class="lbl">App lấy số dài nhất đo được ở mọi góc, vì xương chĩa về phía người xem trông ngắn hơn thật.</p>${Object.keys(R3_LEN).map(k => r3Slide('len-' + k, `${R3_LEN_NAMES[k]}<small> · ${src[D.skel.from[k]]}</small>`, 1, 50, Math.round(D.L[k] * 1000) / 10, '%', 0.5)).join('')}<div class="rjBtns"><button class="btn primary" id="r3LenOk">✓ Lưu độ dài</button><button class="btn" id="r3LenAuto">↺ Đo lại từ hình</button></div>`;
  }
  body.scrollTop = y; const on = (q, fn) => { const e = $o(q); if (e) e.addEventListener('click', fn); }, num = (q, a, b) => { const e = $o(q); return clamp(Math.round(+e.value) || a, a, b); };
  body.querySelectorAll('[data-r3p]').forEach(b => b.addEventListener('click', () => { r3Halt(ov); r3Keep(); const P = R3_POSES.find(q => q[0] === b.dataset.r3p); D.key.p = r3Clean(P[2]); D.key.h = P[0] === 'jump' ? 0.3 : 0; r3Body(ov); r3Redraw(ov); }));
  on('#r3Mirror', () => { r3Keep(); D.key.p = r3Clean(r3Mirror(D.key.p)); r3Body(ov); r3Redraw(ov); }); body.querySelectorAll('[data-r3g]').forEach(b => b.addEventListener('click', () => { D.set = b.dataset.r3g; r3Body(ov); }));
  const j = $o('#r3Join'); if (j) j.addEventListener('change', () => { D.join = j.checked; r3Body(ov); });
  const setV = (id, v) => { if (id === '_h') D.key.h = v / 100; else if (id.startsWith('len-')) { D.L = { ...D.L, [id.slice(4)]: v / 100 }; D.lenEdit = { ...D.lenEdit, [id.slice(4)]: v / 100 }; } else { D.key.p = { ...D.key.p, [id]: v }; if (!v) delete D.key.p[id]; } };
  body.querySelectorAll('.r3Row').forEach(row => {
    const id = row.dataset.r3row, inp = row.querySelector('input'), out = row.querySelector('output'), unit = id === '_h' || id.startsWith('len-') ? '%' : '°'; let live = false;
    inp.addEventListener('input', () => { if (!live) { r3Halt(ov); if (!id.startsWith('len-')) r3Keep(); live = true; } setV(id, +inp.value); out.textContent = inp.value + unit; r3Redraw(ov); }); inp.addEventListener('change', () => { live = false; ov.querySelector('#r3Undo').disabled = !D.undo.length; });
    row.querySelector('[data-r3z]').addEventListener('click', () => { r3Halt(ov); if (id.startsWith('len-')) { const k = id.slice(4), base = r3Skel(D.group.map(r => ({ ...r, s3: null }))).len[k]; D.L = { ...D.L, [k]: base }; D.lenEdit = { ...D.lenEdit, [k]: null }; } else { r3Keep(); setV(id, 0); } r3Body(ov); r3Redraw(ov); });
  });
  body.querySelectorAll('[data-r3k]').forEach(b => b.addEventListener('click', async () => { if (await r3Leave()) { r3Halt(ov); r3Load(+b.dataset.r3k); r3Body(ov); r3Redraw(ov); } }));
  body.querySelectorAll('[data-r3del]').forEach(b => b.addEventListener('click', () => r3Do(ov, async () => { await r3Drop(D.group, [+b.dataset.r3del]); toast('Đã bỏ keyframe 3D. Hình 2D ở frame đó vẫn giữ nguyên', 2600); return D.i; })));
  on('#r3Spin', () => { D.deg = +$o('#r3Deg').value; D.spinN = num('#r3SpinN', 2, 120); r3Do(ov, () => r3Motion(r3Spin(D.key, D.deg, D.spinN))); });
  on('#r3Walk', () => { D.run = $o('#r3Gait').value === 'run'; D.steps = num('#r3Steps', 1, 40); D.per = num('#r3Per', 3, 24); r3Do(ov, () => r3Motion(r3Walk(D.L, D.key, { steps: D.steps, per: D.per, run: D.run, st: c3Of(S.frames[D.i]) && stgOf(S.frames[D.i]) }))); });
  on('#r3Rig', async () => { const id = D.group[0].id; if (await r3Leave()) { D.next = () => rjDialog(id); D.close(null); } });
  on('#r3LenOk', () => r3Do(ov, async () => { const L = { ...r3Over(D.group) }; for (const k in D.lenEdit) { if (D.lenEdit[k] == null) delete L[k]; else L[k] = D.lenEdit[k]; } await r3SetLen(D.group, L); toast('✓ Đã lưu độ dài xương. Keyframe đặt từ giờ dùng số này', 2600); return D.i; }, true));
  on('#r3LenAuto', () => r3Do(ov, async () => { await r3SetLen(D.group, null); return D.i; }, true));
}
// chạy 1 lệnh ghi (chặn bấm 2 lần), rồi nạp lại bảng ở frame trả về. keep = giữ dáng đang chỉnh dở
async function r3Do(ov, fn, keep) {
  const D = R3D; if (!D || D.busy) return; if (D.hidden && !keep) { toast('Nhân vật đang ẩn ở frame này'); return; } r3Halt(ov); D.busy = true;
  try { const i = await fn(); if (R3D !== D) return; D.skel = r3Skel(D.group); D.L = D.skel.len; D.lenEdit = {}; const key = D.key, un = D.undo, base = D.base; r3Load(clamp(i, 0, S.frames.length - 1)); if (keep) Object.assign(D, { key, undo: un, base }); } finally { D.busy = false; }
  if (R3D === D) { r3Body(ov); r3Redraw(ov); }
}
const r3Said = R => { const far = R.frames.filter(q => q.off > 23).length; return far ? `. ${far} frame phải dùng góc hình lệch hơn 23°` : ''; };
async function r3Motion(m) {
  const D = R3D, i = D.i, list = m.keys.map(([d, k]) => [i + d, k]), R = await r3Write(D.group, list, { add: { at: i + 1, n: m.n } }); toast(`✓ Đã thêm ${m.n} frame${r3Said(R)}. ↶ Hoàn tác nếu lỡ tay`, 3000); await selectFrame(i + m.n); return i + m.n;
}
async function r3Commit(ov) {
  await r3Do(ov, async () => {
    const D = R3D, i = D.i; if (r3Dirty()) delete D.key.c;   // 🥋 sửa dáng tay thì thôi bám điểm chạm
    const prev = r3Keys(D.g).filter(j => j < i).pop(), pk = prev === undefined ? null : r3KeyOf(S.frames[prev], D.g), list = [[i, D.key]]; if (pk && !!pk.end === D.join) list.unshift([prev, { ...pk, end: D.join ? 0 : 1 }]);
    const R = await r3Write(D.group, list); if (S.cur !== i) await selectFrame(i); toast(`◆ Đã đặt keyframe 3D ở frame ${i + 1}${R.frames.length > 1 ? `, dựng lại ${R.frames.length} frame` : ''}${R.kept.length ? `, giữ ${R.kept.length} frame bạn đã sửa tay` : ''}${r3Said(R)}`, 3000); return i;
  });
}
async function r3Leave() {
  if (R3D.hidden || !r3Dirty()) return true; const v = await modal({ title: 'Dáng 3D này chưa ghi', html: `<p>Đặt thành keyframe 3D ở frame ${R3D.i + 1} trước khi đi tiếp?</p>`, buttons: [{ label: 'Quay lại', value: null }, { label: 'Bỏ dáng này', value: 'drop' }, { label: '◆ Đặt keyframe', primary: true, value: 'go' }] }); if (v === 'go') await r3Commit(R3D.ov); return !!v;
}
async function r3Dialog(rid) {
  const mine = vwGroup(rid || ppSel).filter(r => r.vw), group = mine.length ? mine : vwAll()[0]; if (!group) { toast('Tạo nhân vật nhiều góc trước (🔄 Góc nhân vật), rồi mở 🧊 Xương 3D', 3500); return vwSetupDialog(rid); }
  const bad = r3Issues(group).find(q => q.code === 'NO_VIEW'); if (bad) { toast(bad.text, 3500); return vwSetupDialog(group[0].id); }
  if (playing) stopPlay(); const skel = r3Skel(group);
  R3D = { group, g: group[0].vw.g, skel, L: skel.len, lenEdit: {}, tab: 'pose', set: 'body', join: true, key: { v: 1, yaw: 0, x: W / 2, y: H * 0.9, h: 0, s: H / 2, p: {}, e: 'inout' }, undo: [], deg: 360, spinN: 24, steps: 4, per: 6, run: false }; r3Load(S.cur); const D = R3D;
  let resize = null, esc = null; const angs = Object.keys(VW_ANGLES).map(Number).sort((a, b) => a - b), av = vwAvail(group);
  try {
    await modal({ title: `🧊 Xương 3D: ${vwCharName(group)}`, dismissable: false,
      html: `<div class="rjWrap r3Wrap"><div class="rjStage"><div class="r3Stick"><div class="rjPanes r3Panes"><figure><canvas id="r3Cv" aria-label="Bộ xương 3D"></canvas><figcaption>Kéo T / P / ⇕, hoặc kéo chỗ trống để xoay</figcaption></figure><figure><canvas id="r3Pv" aria-label="Hình 2D theo dáng 3D"></canvas><figcaption id="r3PvCap" role="status"></figcaption></figure></div>
<div class="r3Yaw"><label for="r3Yaw">Hướng mặt</label><input type="range" id="r3Yaw" min="0" max="359" step="1"><output id="r3YawV"></output></div></div>
<div class="rjBtns r3Dirs">${angs.map(a => `<button class="chip" data-r3y="${a}" title="${VW_LONG[VW_ANGLES[a]]}">${a}°${av[VW_ANGLES[a]] ? '' : ' ○'}</button>`).join('')}</div><small class="lbl">○ = chưa có hình riêng, app dùng góc gần nhất. T / P = trái / phải của nhân vật.</small>
<div class="rjBtns"><button class="chip" id="r3Prev" aria-label="Frame trước">◀</button><b id="r3At"></b><button class="chip" id="r3Next" aria-label="Frame sau">▶</button><button class="chip" id="r3Undo">↶ Lùi 1 bước chỉnh</button><button class="chip" id="r3Play">▶ Xem đoạn 3D</button></div><div class="lbl" id="r3State" role="status"></div></div>
<div class="rjSide"><div class="rjScroll" id="r3Tabs"></div><div id="r3Body"></div></div></div>`,
      buttons: [{ label: 'Đóng', value: null, action: async () => (await r3Leave() ? undefined : false) }, { label: '◆ Đặt keyframe 3D', primary: true, value: 1, action: async () => { await r3Commit(D.ov); return false; } }],
      onOpen: (ov, close) => {
        const $o = q => ov.querySelector(q); D.ov = ov; D.close = close; ov.addEventListener('keydown', e => e.stopPropagation());   // phím mũi tên trên thanh trượt không được đổi frame của app
         $o('.dlg').classList.add('rjDlg', 'r3Dlg');
        let turning = false; $o('#r3Yaw').addEventListener('input', e => { if (!turning) { const v = +e.target.value; r3Halt(ov); r3Keep(); turning = true; e.target.value = v; } r3SetYaw(+e.target.value); r3Redraw(ov); }); $o('#r3Yaw').addEventListener('change', () => { turning = false; r3Body(ov); });
        ov.querySelectorAll('[data-r3y]').forEach(b => b.addEventListener('click', () => { r3Halt(ov); r3Keep(); r3SetYaw(+b.dataset.r3y); r3Body(ov); r3Redraw(ov); }));
        for (const [q, d] of [['#r3Prev', -1], ['#r3Next', 1]]) $o(q).addEventListener('click', async () => { if (await r3Leave()) { r3Halt(ov); r3Load(clamp(D.i + d, 0, S.frames.length - 1)); r3Body(ov); r3Redraw(ov); } });
        $o('#r3Undo').addEventListener('click', () => { const u = D.undo.pop(); if (u) { r3Halt(ov); D.key = JSON.parse(u); r3Body(ov); r3Redraw(ov); } }); $o('#r3Play').addEventListener('click', () => r3PlayIn(ov));
        $o('#r3Tabs').addEventListener('click', e => { const b = e.target.closest('[data-r3t]'); if (b) { D.tab = b.dataset.r3t; $o('#r3Body').scrollTop = 0; r3Body(ov); } });
        r3Drag(ov, $o('#r3Cv')); resize = new ResizeObserver(() => r3Redraw(ov)); resize.observe($o('.r3Panes'));
        esc = async e => { if (e.key !== 'Escape' || [...document.querySelectorAll('.ov')].pop() !== ov) return; e.preventDefault(); e.stopPropagation(); if (await r3Leave()) close(null); }; document.addEventListener('keydown', esc, true);
        r3Body(ov); r3Redraw(ov);
      } });
  } finally { if (D.play) clearTimeout(D.play.t); if (resize) resize.disconnect(); if (esc) document.removeEventListener('keydown', esc, true); R3D = null; }
  if (D.next) return D.next();
}
