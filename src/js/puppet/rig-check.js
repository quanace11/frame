/* ===== 🩺 Kiểm tra bộ xương (Frame VL F1) =====
   Checks a character's bones in the dự án (not only inside 🦴 Xưởng, see rsValidateRig) on its REST pose (the drawing as it was
   cut: every piece's ox/oy/px/py/tip are in that space) and lists what is wrong, naming the piece:
   🔴 empty piece, joint outside the picture, lower limb hung on the wrong piece / other side;
   🟡 duplicate role, missing Thân / Đầu / half a limb, arm/leg not hung on the body, elbow/knee too close to the shoulder/hip,
   left/right seemingly swapped (Trái = left of the screen, like 🦴 Xưởng and ⚽ cầu thủ mẫu).
   It NEVER changes anything by itself: each row has 👁 Chỉ chỗ (select the piece), 🔧 Sửa khớp (the existing joint editor on
   that piece), 🔄 Thử xoay (only that joint swings in 🔧) and, for 2 kinds, a fix that runs only after a confirm
   (🔗 Gắn đúng = parent → the upper piece, ⇄ Đổi trái ↔ phải = swap the roles of the 2 arms/legs), one automatic undo step.
   "Bỏ qua" keeps a row out of the automatic notice: root `p.rk = {ok: [code:role|name]}` (ppPartMeta; a new object each time),
   keyed by role/name so it still matches after 🧍 Kho gives new ids.
   A new character (ppPushChar: cut, 12-layer import, 🧍 Kho, 📮…) is checked once a moment later: only a toast + the 🩺 row
   in Thuộc tính → Layer, nothing blocks the screen. ===== */
const RK_LIMBS = [['armL', 'foreL', 'tay trái'], ['armR', 'foreR', 'tay phải'], ['legL', 'shinL', 'chân trái'], ['legR', 'shinR', 'chân phải']];
const RK_FACE = { eyes: 1, mouth: 1 };
const rkName = p => p.name || PP_ROLES[p.role] || 'Mảnh';
const rkKey = (code, p) => code + ':' + (p ? p.role || p.name || '' : '');
// opaque pixels of a piece, sampled on a grid (≤ ~96 per side): [{x, y}] in rest (doc) coordinates
const RK_PTS = new WeakMap();
function rkPts(p) {
  if (!p.c || !p.c.width || !p.c.height) return [];
  let pts = RK_PTS.get(p.c); if (pts && pts.ox === p.ox && pts.oy === p.oy) return pts.a;
  const a = ppAlphaH(p), w = p.c.width, h = p.c.height, st = Math.max(1, Math.ceil(Math.max(w, h) / 96)), out = [];
  for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) if (a[y * w + x] > 60) out.push({ x: p.ox + x, y: p.oy + y });
  RK_PTS.set(p.c, { ox: p.ox, oy: p.oy, a: out }); return out;
}
function rkBox(p) {
  const pts = rkPts(p); if (!pts.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of pts) { if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y; }
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function rkDist(p, x, y) { let d = Infinity; for (const q of rkPts(p)) { const e = Math.hypot(q.x - x, q.y - y); if (e < d) d = e; } return d; }
// → { rid, name, issues: [{lv, code, msg, pid, fix, key, ok}], n, single }
function rkCheck(rid) {
  const root = ppPart(rid); if (!root) return null;
  const parts = lyrParts(rid), out = [], okSet = new Set((root.rk && Array.isArray(root.rk.ok)) ? root.rk.ok : []);
  const res = { rid, name: lyrName(root), issues: out, n: parts.length, single: parts.length < 2 };
  if (res.single) return res;   // 1 ảnh = 1 layer: không có xương để kiểm
  const add = (lv, code, msg, p, fix) => { const key = rkKey(code, p); out.push({ lv, code, msg, pid: p ? p.id : rid, fix: fix || null, key, ok: okSet.has(key) }); };
  const by = {}; for (const p of parts) if (p.role) (by[p.role] = by[p.role] || []).push(p);
  const one = r => (by[r] || [])[0], ids = new Set(parts.map(p => p.id));
  for (const p of parts) {
    if (!p.c || !rkPts(p).length) add('red', 'EMPTY', `“${rkName(p)}” không có hình (trong suốt hết): vẽ lại hoặc xoá mảnh này.`, p);
    if (p.parent && !ids.has(p.parent)) add('red', 'PARENT', `“${rkName(p)}” gắn vào một mảnh không còn nữa.`, p);
  }
  for (const [r, g] of Object.entries(by)) if (g.length > 1 && PP_ROLES[r]) g.slice(1).forEach(p => add('yel', 'DUP', `Vai trò “${PP_ROLES[r]}” có ${g.length} mảnh (${g.map(rkName).join(', ')}): cử chỉ chỉ điều khiển 1 mảnh.`, p));
  const torso = one('torso'), head = one('head');
  if (!torso) add('yel', 'NO_TORSO', 'Chưa có mảnh Thân: cử chỉ, đánh nhau, bước đi cần vai trò Thân.', root);
  if (!head) add('yel', 'NO_HEAD', 'Chưa có mảnh Đầu: 👀 Đối mặt, 😀 biểu cảm, 🎥 cận mặt cần vai trò Đầu.', root);
  const onBody = p => { let g = p.parent && ppPart(p.parent), n = 0; while (g && n++ < 30) { if (g.role === 'torso' || g.id === rid) return true; g = g.parent && ppPart(g.parent); } return false; };
  if (head && head.id !== rid && torso && !onBody(head)) add('yel', 'HEAD_LINK', `Đầu đang gắn vào “${rkName(ppPart(head.parent) || root)}” chứ không vào Thân.`, head);
  for (const [up, lo, label] of RK_LIMBS) {
    const U = one(up), L = one(lo);
    if (!!U !== !!L) add('yel', 'LIMB_HALF', `Thiếu ${U ? PP_ROLES[lo] : PP_ROLES[up]}: ${label} chỉ có 1 đoạn nên không gập được ở ${/^arm/.test(up) ? 'khuỷu tay' : 'đầu gối'}.`, U || L);
    if (U && torso && U.id !== rid && !onBody(U)) add('yel', 'UP_LINK', `${PP_ROLES[up]} gắn vào “${rkName(ppPart(U.parent) || root)}”, không vào Thân.`, U);
    if (!U || !L) continue;
    if (L.parent !== U.id) {
      const par = ppPart(L.parent), other = par && RK_LIMBS.find(q => q[0] === par.role);
      add('red', 'LIMB_LINK', other ? `${PP_ROLES[lo]} đang gắn nhầm vào ${PP_ROLES[par.role]} (${other[2]}).` : `${PP_ROLES[lo]} chưa gắn vào ${PP_ROLES[up]}: kéo tay trên thì cẳng không đi theo.`, L, { k: 'link', pid: L.id, to: U.id });
      continue;
    }
    // elbow / knee along the upper piece: shoulder S → its far end T, the lower joint E should lie in the outer half
    const S0 = { x: U.px, y: U.py }, T = ppTipOf(U), E = { x: L.px, y: L.py }, len = Math.hypot(T.x - S0.x, T.y - S0.y);
    if (len > 4) {
      const t = ((E.x - S0.x) * (T.x - S0.x) + (E.y - S0.y) * (T.y - S0.y)) / (len * len);
      if (t < 0.45) add('yel', 'ORDER', `${/^fore/.test(lo) ? 'Khuỷu tay' : 'Đầu gối'} (${label}) nằm quá gần ${/^fore/.test(lo) ? 'vai' : 'hông'} (${Math.round(Math.max(0, t) * 100)}% ${PP_ROLES[up]}): dời khớp xuống cuối ${PP_ROLES[up]}.`, L);
    }
  }
  // left / right swapped: the "left" piece clearly on the right of the screen (as cut)
  const tw = torso && rkBox(torso) ? rkBox(torso).w : 40;
  // (🔄 góc của nhân vật nhiều góc: nhãn có thể theo giải phẫu, 🦴 Liên kết khớp tự xét bên nên không báo ở đây)
  const top = ppPart(rid);
  if (!(top && top.vw)) for (const [a, b, label] of [['armL', 'armR', 'tay'], ['legL', 'legR', 'chân']]) {
    const A = one(a), B = one(b), ba = A && rkBox(A), bb = B && rkBox(B);
    if (ba && bb && ba.cx > bb.cx + 0.15 * tw) add('yel', 'SIDE', `${label === 'tay' ? 'Tay' : 'Chân'} trái đang nằm bên PHẢI màn hình: có thể đặt nhầm tên trái ↔ phải (Trái = bên trái màn hình).`, A,
      { k: 'swap', a: [a, label === 'tay' ? 'foreL' : 'shinL'], b: [b, label === 'tay' ? 'foreR' : 'shinR'] });
  }
  // joints: on (or next to) the picture of the piece or of its parent
  for (const p of parts) {
    if (!p.c || !rkPts(p).length) continue;
    const bx = rkBox(p), tol = Math.max(6, 0.12 * Math.min(bx.w, bx.h)), dc = rkDist(p, p.px, p.py);
    if (!p.parent) { if (dc > tol * 2 && parts.some(q => q.parent === p.id)) add('yel', 'ROOT_OUT', `Điểm xoay cả người (chấm vàng) nằm ngoài hình “${rkName(p)}” (cách ${Math.round(dc)} px).`, p); continue; }
    if (RK_FACE[p.role]) continue;   // mắt / miệng: khớp ở giữa hình, không xoay
    const par = ppPart(p.parent), dp = par && par.c ? rkDist(par, p.px, p.py) : Infinity;
    if (Math.min(dc, dp) > tol) add('red', 'JOINT_OUT', `Khớp của “${rkName(p)}” nằm ngoài cả hình nó lẫn hình “${par ? rkName(par) : '?'}” (cách ${Math.round(Math.min(dc, dp))} px): xoay sẽ bay ra chỗ khác.`, p);
    else if (dc > tol) add('yel', 'JOINT_EDGE', `Khớp của “${rkName(p)}” nằm ngoài hình chính nó (cách ${Math.round(dc)} px): xoay sẽ hở ở khớp.`, p);
  }
  out.sort((x, y) => (x.lv === y.lv ? 0 : x.lv === 'red' ? -1 : 1));
  return res;
}
// every character (more than 1 piece) → [res]
function rkAll() { return lyrRoots().map(r => rkCheck(r.id)).filter(r => r && !r.single); }
const rkCount = res => { const live = res ? res.issues.filter(i => !i.ok) : []; return { red: live.filter(i => i.lv === 'red').length, yel: live.filter(i => i.lv === 'yel').length }; };
function rkSummary(res) { const c = rkCount(res); return !c.red && !c.yel ? '✅ Ổn' : [c.red ? `🔴 ${c.red} lỗi` : '', c.yel ? `🟡 ${c.yel} cảnh báo` : ''].filter(Boolean).join(' · '); }
/* --- fixes (only after a confirm) --- */
function rkFixText(fx) {
  if (fx.k === 'link') return `“${rkName(ppPart(fx.pid))}” sẽ gắn vào “${rkName(ppPart(fx.to))}”. Khớp giữ nguyên chỗ, hình không đổi.`;
  return `Đổi vai trò: ${fx.a.map(r => PP_ROLES[r]).join(' + ')} ↔ ${fx.b.map(r => PP_ROLES[r]).join(' + ')}. Hình, khớp và dáng các frame giữ nguyên.`;
}
function rkApplyFix(rid, fx) {
  const parts = lyrParts(rid);
  if (fx.k === 'link') { const p = ppPart(fx.pid); if (!p || !ppPart(fx.to) || fx.to === p.id) return false; p.parent = fx.to; }
  else {
    const swap = { [fx.a[0]]: fx.b[0], [fx.b[0]]: fx.a[0], [fx.a[1]]: fx.b[1], [fx.b[1]]: fx.a[1] };
    for (const p of parts) if (swap[p.role]) { const was = PP_ROLES[p.role]; p.role = swap[p.role]; if (p.name === was) p.name = PP_ROLES[p.role]; }
  }
  S.frames.forEach(f => { f.ver++; queueThumbFor(f); }); scheduleSave(); ppSyncBar(); requestRender(); return true;
}
function rkSetOk(rid, key, on) {
  const r = ppPart(rid); if (!r) return;
  const cur = new Set((r.rk && r.rk.ok) || []); if (on) cur.add(key); else cur.delete(key);
  r.rk = cur.size ? { ok: [...cur] } : null; scheduleSave(); if (typeof sdPropsSync === 'function') sdPropsSync();
}
/* --- dialog --- */
let RKD = null;   // { rid }
function rkRowsHtml(res) {
  if (!res.issues.length) return '<p class="hint">✅ Không thấy vấn đề. Vẫn nên 🔄 Thử cử động để nhìn chỗ khớp bằng mắt.</p>';
  return res.issues.map((it, i) => `<div class="rkRow${it.ok ? ' rkOk' : ''}" data-rk="${i}" data-code="${it.code}" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--line,#333)${it.ok ? ';opacity:.55' : ''}">
    <span style="flex:1 1 220px">${it.lv === 'red' ? '🔴' : '🟡'} ${escHtml(it.msg)}</span>
    <button class="chip small" data-rka="show">👁 Chỉ chỗ</button><button class="chip small" data-rka="fix">🔧 Sửa khớp</button>${ppPart(it.pid) && ppPart(it.pid).parent ? '<button class="chip small" data-rka="wig">🔄 Thử xoay</button>' : ''}
    ${it.fix ? `<button class="chip small" data-rka="auto">${it.fix.k === 'link' ? '🔗 Gắn đúng' : '⇄ Đổi trái ↔ phải'}</button>` : ''}<button class="chip small" data-rka="ok">${it.ok ? '↩ Báo lại' : 'Bỏ qua'}</button></div>`).join('');
}
async function rkDialog(rid) {
  const all = rkAll(); if (!all.length) { toast('Chưa có nhân vật nhiều mảnh để kiểm tra xương'); return; }
  rid = rid && all.some(r => r.rid === rid) ? rid : (all.find(r => r.rid === ppSelChar()) || all[0]).rid;
  RKD = { rid };
  const body = () => { const res = rkCheck(RKD.rid); return `<div class="mrow" style="flex-wrap:wrap;gap:6px">${all.length > 1 ? `<select id="rkWho" class="chip small">${all.map(r => `<option value="${r.rid}"${r.rid === RKD.rid ? ' selected' : ''}>${escHtml(r.name)}</option>`).join('')}</select>` : `<b>${escHtml(res.name)}</b>`}
    <span id="rkSum">${rkSummary(res)}</span><span style="flex:1"></span><button class="chip small" id="rkWigAll">🔄 Thử cử động cả người</button><button class="chip small" id="rkGap">🧪 Thử 4 dáng khó</button></div>
    <p class="hint">Chỉ báo, không tự sửa. Kiểm tra trên dáng gốc (lúc cắt). Trái = bên trái màn hình.</p><div id="rkList">${rkRowsHtml(res)}</div>`; };
  let ov = null;
  const go = act => { RKD.go = act; const b = ov && ov.querySelector('.btns button'); if (b) b.click(); };
  const wire = () => {
    const sel = ov.querySelector('#rkWho'); if (sel) sel.onchange = () => { RKD.rid = sel.value; ov.querySelector('.body').innerHTML = body(); wire(); };
    ov.querySelector('#rkWigAll').onclick = () => go({ k: 'wig', pid: null });
    ov.querySelector('#rkGap').onclick = () => go({ k: 'gap' });
    ov.querySelectorAll('.rkRow [data-rka]').forEach(btn => btn.onclick = async () => {
      const res = rkCheck(RKD.rid), it = res.issues[+btn.closest('.rkRow').dataset.rk], k = btn.dataset.rka; if (!it) return;
      if (k === 'ok') { rkSetOk(RKD.rid, it.key, !it.ok); ov.querySelector('.body').innerHTML = body(); wire(); return; }
      if (k === 'auto') { go({ k: 'auto', fix: it.fix }); return; }
      go({ k, pid: it.pid });
    });
  };
  await modal({ title: '🩺 Kiểm tra bộ xương', html: body(), buttons: [{ label: 'Đóng', value: true, primary: true }], onOpen: o => { ov = o; wire(); } });
  const act = RKD.go; RKD.go = null; if (!act) return;
  if (act.k === 'gap') return cgDialog(RKD.rid);
  if (act.k === 'auto') {
    const yes = await modal({ title: '🩺 Sửa theo gợi ý?', html: `<p>${escHtml(rkFixText(act.fix))}</p><p class="hint">Hoàn tác được (↶).</p>`, buttons: [{ label: 'Huỷ', value: false }, { label: '✓ Sửa', value: true, primary: true }] });
    if (yes && rkApplyFix(RKD.rid, act.fix)) toast('Đã sửa. Kiểm tra lại…');
    return rkDialog(RKD.rid);
  }
  setTool('puppet');
  if (act.pid) ppSel = act.pid;
  if (act.k === 'show') { ppSyncBar(); requestRender(); toast(`Đang chọn “${rkName(ppPart(act.pid) || {})}”`, 2200); return; }
  if (!ppJE) ppJEGo();
  if (act.k === 'wig') { ppJE.wig = true; ppJE.only = act.pid || null; ppJE.t0 = performance.now(); ppJE.ph = 0; requestAnimationFrame(ppJETick); }
  else { ppJE.wig = false; ppJE.only = null; }
  ppSyncBar(); requestRender();
}
/* --- notice after a new character is added --- */
let rkSoonT = 0;
function rkSoon(rid) {
  clearTimeout(rkSoonT);
  rkSoonT = setTimeout(() => {
    const res = rkCheck(rid); if (!res || res.single) return;
    const c = rkCount(res); if (!c.red && !c.yel) return;
    toast(`🩺 ${res.name}: ${rkSummary(res)} ở bộ xương. Xem ở Thuộc tính → Layer → 🩺 hoặc Menu → Nhân vật → Kiểm tra xương`, 5000);
  }, 700);
}
// Thuộc tính → Layer
function rkRows(s) {
  if (!s || s.kind !== 'layer' || lyrParts(s.rid).length < 2) return [];
  return [{ k: 'rk', label: '🩺 Bộ xương', type: 'btn', get: () => rkSummary(rkCheck(s.rid)), text: () => rkSummary(rkCheck(s.rid)) + ' (xem)', run: () => rkDialog(s.rid) }];
}
$('#rkBtn').addEventListener('click', () => rkDialog(ppSel && ppPart(ppSel) ? ppCharOf(ppPart(ppSel)) : null));
