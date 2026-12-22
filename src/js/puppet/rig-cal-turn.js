/* ===== 🔄 Xoay thử 360° (R2.5 mục IX, docs/rig-r25.md): xem lần lượt 8 hướng của 1 nhân vật nhiều góc =====
   Chỉ ĐỌC: vẽ từng góc ở tư thế nghỉ của chính nó lên canvas riêng của bảng. Không đụng frame, camera, keyframe hay undo.
   Mọi góc dùng CHUNG một khung nhìn (rcTurnFit): cùng mặt đất, cùng trục giữa, cùng tỉ lệ, nên lệch cỡ / lệch chân là thấy ngay.
     mode 'after'  = đặt góc bằng phép hiệu chuẩn (rcMat, rig-calib.js)
     mode 'before' = đặt góc như app đang làm khi chưa hiệu chuẩn (rcMatBefore)
   Hướng thứ n tính thẳng từ số thứ tự bước (rcTurnAngle), không cộng dồn góc hay ma trận: quay bao nhiêu vòng hình vẫn y nguyên.
   Góc thiếu: dùng hình lật nếu nhân vật cho phép lật (vwAvail), không thì ghi rõ "chưa có hình", không vẽ thay bằng góc khác.
   rcTurnFrames / rcTurnShot dùng chung cho API; drafts = Map(rootId → hiệu chuẩn chưa lưu) để xem trước khi áp dụng. */
const RC_STEP = 45, RC_ANG = Object.freeze([0, 45, 90, 135, 180, 225, 270, 315]);
const RC_SRC = { own: 'Hình riêng', mirrored: 'Hình lật ngang', missing: 'Chưa có hình' };
const RC_SPEEDS = { min: 1, max: 16, def: 5 };   // giây mỗi vòng
// hướng ở bước n (n âm = quay ngược); luôn ra đúng 1 trong 8 số
const rcTurnAngle = n => (((n % 8) + 8) % 8) * RC_STEP;
// hình nào hiện ở 1 hướng: {angle, kind, status, rootId, fl}
function rcTurnView(group, angle) {
  const kind = vwKindForAngle(angle), a = kind && vwAvail(group)[kind];
  return { angle, kind, status: !a ? 'missing' : a.fl ? 'mirrored' : 'own', rootId: a ? a.rid : null, fl: !!(a && a.fl) };
}
// các bước của vòng quay: from (góc đầu), direction 1 / -1, turns (số vòng). Bước cuối trở về góc đầu
function rcTurnFrames(group, o = {}) {
  const from = Math.max(0, RC_ANG.indexOf(o.from || 0)), dir = o.direction === -1 ? -1 : 1, turns = clamp(Math.round(o.turns || 1), 1, 100), out = [];
  for (let i = 0; i <= turns * 8; i++) out.push({ step: i, ...rcTurnView(group, rcTurnAngle(from + dir * i)) });
  return out;
}
const rcTurnMat = (root, group, mode, drafts, fl) => (mode === 'before' ? rcMatBefore(root, group, fl, drafts) : rcMat(root, rcCal(root, drafts), fl));
// hộp hình thật (bỏ phần trong suốt) của 1 góc sau phép đặt, trong hệ nhân vật
function rcTurnBox(root, group, mode, drafts) {
  const m = rcTurnMat(root, group, mode, drafts); if (!m) return null;
  const pose = rcPose(root, rcCal(root, drafts)), M = ppMats(pose), b = { x: 0, top: 0, bottom: 0 };
  for (const p of lyrParts(root.id)) {
    const q = rkBox(p), T = mMul(m, M[p.id]); if (!q || (pose[p.id] && pose[p.id].h)) continue;
    for (const [x, y] of [[q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]]) { const w = mApply(T, x, y); b.x = Math.max(b.x, Math.abs(w.x)); b.top = Math.min(b.top, w.y); b.bottom = Math.max(b.bottom, w.y); }
  }
  return b;
}
// khung nhìn chung cho mọi góc, cả trước lẫn sau hiệu chuẩn: đổi qua lại thì khung đứng yên. Trả {k, x, y} = tỉ lệ, chỗ của gốc đất
function rcTurnFit(group, w, h, drafts) {
  const b = { x: 1, top: -1, bottom: 0 };
  for (const r of group) for (const mode of ['before', 'after']) { const q = rcTurnBox(r, group, mode, drafts); if (q) { b.x = Math.max(b.x, q.x); b.top = Math.min(b.top, q.top); b.bottom = Math.max(b.bottom, q.bottom); } }
  const ref = rcRef(group, drafts); if (ref && ref.height) b.top = Math.min(b.top, -ref.height);
  const pad = Math.min(30, h * 0.07), k = Math.min(w * 0.94 / (2 * b.x), (h - 2 * pad) / (b.bottom - b.top));
  return { k, x: w / 2, y: (h - (b.bottom - b.top) * k) / 2 - b.top * k };
}
const rcSideCol = s => (s === 'L' ? '#2f7bff' : s === 'R' ? '#d61f7f' : '#7a5b00');
// xương và điểm neo của 1 góc, trên khung nhìn F
function rcTurnMarks(x, map, pose, T, o) {
  const M = ppMats(pose), at = b => { const q = b && rjAt(b, M); return q && mApply(T, q.x, q.y); }, J = map.joints;
  if (o.bones) {
    x.lineCap = 'round';
    for (const b of [...RJ_BONES, { from: 'chest', to: 'shoulderL', side: 'L' }, { from: 'chest', to: 'shoulderR', side: 'R' }, { from: 'pelvis', to: 'hipL', side: 'L' }, { from: 'pelvis', to: 'hipR', side: 'R' }, { from: 'chest', to: rjHas(J, 'neck') ? 'neck' : 'head', side: null }]) {
      const a = at(J[b.from]), c = at(J[b.to]); if (!a || !c) continue;
      for (const [col, lw] of [['#fff', 5], [rcSideCol(b.side), 2.5]]) { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(c.x, c.y); x.stroke(); }
    }
    for (const j of RJ_JOINTS) { const p = at(J[j.id]); if (!p) continue; x.beginPath(); x.arc(p.x, p.y, 4, 0, 7); x.fillStyle = rcSideCol(j.side); x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke(); }
  }
  if (o.anchors) for (const b of Object.values(map.anchors)) {
    const p = at(b); if (!p) continue; x.beginPath(); x.moveTo(p.x, p.y - 7); x.lineTo(p.x + 7, p.y); x.lineTo(p.x, p.y + 7); x.lineTo(p.x - 7, p.y); x.closePath(); x.fillStyle = '#e8a200'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke();
  }
}
/* 1 hướng → canvas. o: {mode: 'before' | 'after', bones, anchors, guides (mặc định có), label, background (mặc định trắng, null = trong suốt),
   width, height (đơn vị khung), scale (điểm ảnh mỗi đơn vị), drafts, fit} */
function rcTurnShot(group, angle, o = {}) {
  const w = o.width || 480, h = o.height || 720, s = o.scale || 1, c = makeCanvas(Math.round(w * s), Math.round(h * s)), x = c.getContext('2d'), v = rcTurnView(group, angle), mode = o.mode === 'before' ? 'before' : 'after', F = o.fit || rcTurnFit(group, w, h, o.drafts), ref = rcRef(group, o.drafts);
  x.imageSmoothingQuality = 'high'; x.scale(s, s); if (o.background !== null) { x.fillStyle = o.background || '#fff'; x.fillRect(0, 0, w, h); }
  const line = (x0, y0, x1, y1, col, dash) => { x.setLineDash(dash || []); x.strokeStyle = col; x.lineWidth = 1.5; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.setLineDash([]); };
  const text = (t, px, py, col, size, align) => { x.font = `600 ${size}px sans-serif`; x.textAlign = align; x.textBaseline = 'middle'; x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.strokeText(t, px, py); x.fillStyle = col; x.fillText(t, px, py); };
  const root = v.rootId && ppPart(v.rootId), m = root && rcTurnMat(root, group, mode, o.drafts, v.fl);   // hình lật: soi gương quanh trục giữa
  if (o.guides !== false) line(F.x, 0, F.x, h, '#c9ccd6', [4, 5]);
  if (m) { x.save(); x.translate(F.x, F.y); x.scale(F.k, F.k); rcDrawView(x, root, rcCal(root, o.drafts), { mat: m }); x.restore(); }
  if (o.guides !== false) {   // vẽ trên hình: thấy rõ đầu và chân có chạm vạch không
    line(0, F.y, w, F.y, '#19803f'); if (ref && ref.height) line(0, F.y - ref.height * F.k, w, F.y - ref.height * F.k, '#c72840', [7, 5]);
  }
  if (m && (o.bones || o.anchors)) { const cal = rcCal(root, o.drafts); rcTurnMarks(x, rjMirrored(rcMap(root, cal), v.fl), rcPose(root, cal), mMul([F.k, 0, 0, F.k, F.x, F.y], m), o); }
  if (!root) { text(RC_SRC.missing, w / 2, h * 0.46, '#5b5f6d', Math.min(22, w / 14), 'center'); text(`góc ${angle}°`, w / 2, h * 0.46 + Math.min(28, w / 11), '#5b5f6d', Math.min(18, w / 18), 'center'); }
  else if (!m) text('Góc này chưa hiệu chuẩn', w / 2, h * 0.46, '#c72840', Math.min(18, w / 18), 'center');
  if (o.label) text(`${angle}°${v.fl ? ' ⇋ lật' : ''}`, 8, 16, '#1b1d27', 15, 'left');
  return c;
}
// bảng ảnh 8 hướng (để xem một lượt hoặc lưu)
function rcTurnSheet(group, o = {}) {
  const w = o.width || 240, h = o.height || 360, s = o.scale || 1, c = makeCanvas(Math.round(4 * w * s), Math.round(2 * h * s)), x = c.getContext('2d'), fit = rcTurnFit(group, w, h, o.drafts);
  RC_ANG.forEach((a, i) => x.drawImage(rcTurnShot(group, a, { ...o, width: w, height: h, scale: s, label: true, fit }), Math.round((i % 4) * w * s), Math.round((i > 3 ? 1 : 0) * h * s)));
  return c;
}

/* --- bảng 🔄 Xoay thử 360° --- */
let RCT = null;   // {group, drafts, n (bước), mode, dir, sec, bones, anchors, t (hẹn giờ), shots, report}
const RCT_PREF = { mode: 'both', sec: RC_SPEEDS.def, bones: false, anchors: false };   // nhớ trong phiên
function rcTurnStop(ov) { if (!RCT) return; clearTimeout(RCT.t); RCT.t = null; const b = ov && ov.querySelector('#rcPlay'); if (b) { b.textContent = '▶ Quay'; b.classList.add('primary'); } }
function rcTurnPlay(ov) {
  const D = RCT; if (D.t) { rcTurnStop(ov); return; }
  const b = ov.querySelector('#rcPlay'); b.textContent = '⏸ Dừng'; b.classList.remove('primary');
  const tick = () => { D.t = setTimeout(() => { if (RCT !== D) return; D.n += D.dir; rcTurnDraw(ov); tick(); }, RCT_PREF.sec * 1000 / 8); }; tick();
}
function rcTurnDraw(ov) {
  const D = RCT, a = rcTurnAngle(D.n), v = rcTurnView(D.group, a), P = RCT_PREF, modes = P.mode === 'both' ? ['before', 'after'] : [P.mode], dpr = Math.min(2, window.devicePixelRatio || 1);
  ov.querySelector('#rcPanes').classList.toggle('one', modes.length === 1);
  for (const mode of ['before', 'after']) { const f = ov.querySelector(`[data-rcpane=${mode}]`); f.hidden = !modes.includes(mode); }
  for (const mode of modes) {
    const cv = ov.querySelector(`[data-rcpane=${mode}] canvas`), r = cv.getBoundingClientRect(), w = Math.max(40, Math.round(r.width)), h = Math.max(40, Math.round(r.height)), size = `${w}x${h}@${dpr}`;
    if (!D.fits.has(size)) D.fits.set(size, rcTurnFit(D.group, w, h, D.drafts));
    const key = [size, mode, a, P.bones, P.anchors].join(); let c = D.shots.get(key);
    if (!c) { if (D.shots.size > 40) D.shots.clear(); c = rcTurnShot(D.group, a, { mode, width: w, height: h, scale: dpr, bones: P.bones, anchors: P.anchors, drafts: D.drafts, fit: D.fits.get(size) }); D.shots.set(key, c); }
    if (cv.width !== c.width || cv.height !== c.height) { cv.width = c.width; cv.height = c.height; }
    cv.getContext('2d').drawImage(c, 0, 0);
  }
  const s = ov.querySelector('#rcAng'); s.value = a === 0 && D.dir > 0 && +s.value >= 315 ? 360 : a; s.setAttribute('aria-valuetext', a + '°'); ov.querySelector('#rcAngV').textContent = a + '°';
  ov.querySelectorAll('[data-rca]').forEach(b => { const on = +b.dataset.rca === a; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const row = D.report.rows.find(q => q.angle === a), st = RC_ST[row.status];
  ov.querySelector('#rcNow').innerHTML = `<b>${VW_LONG[v.kind]}</b><span>${v.status === 'mirrored' ? `⇋ Hình lật của góc ${row.mirroredFrom}°` : RC_SRC[v.status]}</span><span class="rjSt" data-st="${st[2]}" aria-hidden="true">${st[0]}</span><span>${st[1]}</span>`;
}
function rcTurnSync(ov) {
  const P = RCT_PREF; ov.querySelectorAll('[data-rcm]').forEach(b => { const on = b.dataset.rcm === P.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  for (const [id, on] of [['#rcBones', P.bones], ['#rcAnch', P.anchors]]) { const b = ov.querySelector(id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  ov.querySelector('#rcDir').textContent = RCT.dir > 0 ? '↻ Quay sang phải' : '↺ Quay sang trái'; ov.querySelector('#rcSecV').textContent = P.sec + ' giây/vòng';
  rcTurnDraw(ov);
}
// phím mũi tên trong bảng (thanh trượt) không được đổi frame phía sau; chạm vào chỗ trống của bảng thì bảng vẫn giữ phím
function rcKeepKeys(ov) { const d = ov.querySelector('.dlg'); d.tabIndex = -1; d.style.outline = 'none'; d.focus({ preventScroll: true }); ov.addEventListener('keydown', e => e.stopPropagation()); }
async function rcTurnOpen(gid, o = {}) {
  const group = vwAll().find(g => g[0].vw.g === gid); if (!group) { toast('Nhân vật này chưa có góc nhìn'); return null; }
  const drafts = o.drafts || null, av = i => rcTurnView(group, i); if (playing) stopPlay();
  const D = RCT = { group, drafts, n: Math.max(0, RC_ANG.indexOf(o.angle || 0)), dir: 1, t: null, shots: new Map(), fits: new Map(), report: rcReport(group, { drafts }) };
  let onSize = null;
  const v = await modal({ title: `🔄 Xoay thử 360°: ${vwCharName(group)}`,
    html: `<div class="rjBtns" role="group" aria-label="Xem hình trước hay sau hiệu chuẩn"><button class="chip" data-rcm="before">Trước</button><button class="chip" data-rcm="after">Sau</button><button class="chip" data-rcm="both">Trước và sau</button><button class="chip" id="rcBones">🦴 Xương</button><button class="chip" id="rcAnch">📍 Điểm neo</button></div>
<div class="rcPanes" id="rcPanes"><figure data-rcpane="before"><canvas></canvas><figcaption>Trước hiệu chuẩn</figcaption></figure><figure data-rcpane="after"><canvas></canvas><figcaption>Sau hiệu chuẩn${drafts ? ' (bản nháp)' : ''}</figcaption></figure></div>
<div class="rcNow" id="rcNow" aria-live="off"></div>
<div class="r3Yaw"><input type="range" id="rcAng" min="0" max="360" step="45" value="0" aria-label="Góc quay của nhân vật"><output id="rcAngV"></output></div>
<div class="rcDirs">${RC_ANG.map(a => { const q = av(a); return `<button class="chip${q.status === 'missing' ? ' none' : ''}" data-rca="${a}" title="${VW_LONG[q.kind]}: ${RC_SRC[q.status]}">${a}°${q.status === 'mirrored' ? ' ⇋' : q.status === 'missing' ? ' ?' : ''}</button>`; }).join('')}</div>
<div class="rjBtns rcPlayRow"><button class="btn" id="rcPrev" title="Lùi 1 góc">−45°</button><button class="btn primary" id="rcPlay">▶ Quay</button><button class="btn" id="rcNext" title="Tới 1 góc">+45°</button><button class="btn" id="rcDir" title="Đảo chiều quay"></button><label class="rcSec">Tốc độ<input type="range" id="rcSec" min="${RC_SPEEDS.min}" max="${RC_SPEEDS.max}" step="1" value="${RC_SPEEDS.min + RC_SPEEDS.max - RCT_PREF.sec}"><output id="rcSecV"></output></label></div>
<p class="lbl"><span class="rcKey" style="color:#2fae63">━</span> mặt đất · <span class="rcKey" style="color:#ff6b7f">┅</span> chiều cao chuẩn · chỉ để xem, dự án không đổi</p>`,
    buttons: [{ label: '📊 Báo cáo', value: 'report' }, { label: '💾 Lưu ảnh 8 hướng', action: async () => { const c = rcTurnSheet(group, { mode: RCT_PREF.mode === 'before' ? 'before' : 'after', scale: 2, bones: RCT_PREF.bones, anchors: RCT_PREF.anchors, drafts }); await deliverFile(await toBlob(c), mboxSlug(vwCharName(group)) + '-8-huong.png'); return false; } }, { label: 'Đóng', value: null, primary: true }],
    onOpen: ov => {
      const $o = q => ov.querySelector(q), on = (q, fn) => $o(q).addEventListener('click', fn), go = n => { rcTurnStop(ov); D.n = n; rcTurnDraw(ov); }; $o('.dlg').classList.add('rjDlg', 'rcDlg'); rcKeepKeys(ov);
      ov.querySelectorAll('[data-rcm]').forEach(b => b.addEventListener('click', () => { RCT_PREF.mode = b.dataset.rcm; rcTurnSync(ov); }));
      ov.querySelectorAll('[data-rca]').forEach(b => b.addEventListener('click', () => go(RC_ANG.indexOf(+b.dataset.rca))));
      on('#rcBones', () => { RCT_PREF.bones = !RCT_PREF.bones; rcTurnSync(ov); }); on('#rcAnch', () => { RCT_PREF.anchors = !RCT_PREF.anchors; rcTurnSync(ov); });
      on('#rcPrev', () => go(D.n - 1)); on('#rcNext', () => go(D.n + 1)); on('#rcPlay', () => rcTurnPlay(ov)); on('#rcDir', () => { D.dir = -D.dir; rcTurnSync(ov); });
      $o('#rcAng').addEventListener('input', e => { rcTurnStop(ov); D.n = +e.target.value / RC_STEP; rcTurnDraw(ov); });
      $o('#rcSec').addEventListener('input', e => { RCT_PREF.sec = RC_SPEEDS.min + RC_SPEEDS.max - +e.target.value; $o('#rcSecV').textContent = RCT_PREF.sec + ' giây/vòng'; });   // kéo sang phải = nhanh hơn
      onSize = () => rcTurnDraw(ov); window.addEventListener('resize', onSize); rcTurnSync(ov);
    } });
  clearTimeout(D.t); window.removeEventListener('resize', onSize); RCT = null;
  if (v === 'report') { await rcReportDialog(gid, { drafts }); return rcTurnOpen(gid, { ...o, angle: rcTurnAngle(D.n) }); }
  return null;
}
