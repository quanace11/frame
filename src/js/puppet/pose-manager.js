/* ===== 🦴 Bảng dáng (như Bone & Pose Manager + Actions của Moho) =====
   Floating panel #pmPanel (nút 🦴 Dáng ở thanh công cụ trái, S.pmOpen). Kho dáng dùng chung mọi dự án + mọi nhân vật:
   localStorage `fs-posebank` = [{id, name, groups, abs, rel, sy, own, pp}].
   - groups ⊂ PM_GROUPS ids: phần cơ thể dáng này có (lưu với vài phần = "hành động" cho 1 bộ phận, như Actions của Moho).
   - abs = góc màn hình của tay/chân theo vai trò (ppCurAbs), rel = góc r của đầu / thân → áp được cho nhân vật khác.
   - own + pp = tư thế đúng từng mảnh của nhân vật đã lưu (r, sx, sy, v = hình thay thế) → áp lại y hệt cho chính nhân vật đó.
   Áp (pmApply): chỉ các phần đang bật (Bật/Tắt bên trái / phải), ↔ Lật (đổi tay trái ↔ phải), Mức % = trộn từ dáng hiện tại
   tới dáng đã lưu (pose blending), cho frame này hoặc các frame ☑ chọn nhiều; mỗi frame thành keyframe của layer đó;
   cả lần áp = 1 bước undo (ppSnapStep). */
SETTINGS_KEYS.push('pmOpen'); S.pmOpen = false;
const PM_KEY = 'fs-posebank';
const PM_GROUPS = [['armL', 'Tay trái', ['armL', 'foreL']], ['armR', 'Tay phải', ['armR', 'foreR']], ['legL', 'Chân trái', ['legL', 'shinL']], ['legR', 'Chân phải', ['legR', 'shinR']], ['body', 'Đầu + thân', ['head', 'torso']]];
const PM_ALL = PM_GROUPS.map(g => g[0]);
const PM_ROLE_G = {}; PM_GROUPS.forEach(([g, , roles]) => roles.forEach(r => { PM_ROLE_G[r] = g; }));
const PM_LIMBS = ['armL', 'armR', 'legL', 'legR', 'foreL', 'foreR', 'shinL', 'shinR'];
// built-in poses (screen degrees: 0 = right, 90 = down; L = left side of the screen), original designs
const PM_BUILTIN = [
  ['walk', 'Bước đi', { armL: 75, foreL: 62, armR: 108, foreR: 112, legL: 108, shinL: 98, legR: 72, shinR: 98 }, { head: 2 }],
  ['run', 'Bước chạy', { armL: 55, foreL: -20, armR: 125, foreR: 200, legL: 125, shinL: 98, legR: 62, shinR: 120 }, { torso: -6, head: 3 }],
  ['pocket', 'Bỏ tay vào túi', { armL: 108, foreL: 58, armR: 72, foreR: 122 }, {}],
  ['glasses', 'Chỉnh kính tay trái', { armL: 108, foreL: -72, armR: 82, foreR: 90 }, { head: -4 }],
  ['chin', 'Tay chống cằm suy tư', { armR: 70, foreR: -110, armL: 110, foreL: 15 }, { head: 8 }],
  ['scratch', 'Vò đầu bứt tóc', { armR: -75, foreR: -150, armL: 255, foreL: -30 }, { head: 6 }],
  ['wave', 'Phất tay chào', { armR: -50, foreR: -95, armL: 100, foreL: 95 }, { head: -4 }],
  ['wide', 'Đứng dạng chân', { legL: 112, shinL: 100, legR: 68, shinR: 80 }, {}]
];
const pmBuiltins = () => [
  ...PM_BUILTIN.map(([k, name, abs, rel]) => ({ id: 'b:' + k, name, abs, rel, builtin: 1 })),
  ...Object.entries(BUILTIN_POSES).filter(([k]) => !PM_BUILTIN.some(b => b[0] === k)).map(([k, v]) => ({ id: 'b:' + k, name: v.name, abs: v.abs, rel: {}, builtin: 1 }))
].map(p => ({ ...p, groups: pmGroupsOf(p) }));
function pmGroupsOf(p) { const g = new Set(); for (const r of [...Object.keys(p.abs || {}), ...Object.keys(p.rel || {})]) if (PM_ROLE_G[r]) g.add(PM_ROLE_G[r]); return PM_ALL.filter(x => g.has(x)); }
function pmLoad() { try { const a = JSON.parse(localStorage.getItem(PM_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function pmStore(a) { try { localStorage.setItem(PM_KEY, JSON.stringify(a)); return true; } catch (e) { toast('Không lưu được kho dáng (bộ nhớ trình duyệt đầy?)'); return false; } }
const pmAllPoses = () => [...pmLoad(), ...pmBuiltins()];
const PM = { on: new Set(PM_ALL), mir: false, amt: 100, cat: 'all', q: '', sel: null };
// which body group a piece moves with: the nearest piece up its chain that has a limb / head / torso role; the root = body
function pmPartGroup(p) { let g = p, n = 0; while (g && n++ < 30) { if (PM_ROLE_G[g.role]) return PM_ROLE_G[g.role]; if (!g.parent) return 'body'; g = ppPart(g.parent); } return 'body'; }
const pmMirRole = r => r.replace(/L$/, '#').replace(/R$/, 'L').replace(/#$/, 'R');
const pmMirGroup = g => g === 'body' ? g : pmMirRole(g);
const pmCharParts = ch => S.pp.parts.filter(p => ppCharOf(p) === ch);

// read the selected character's pose on the current frame for the groups that are on
function pmCapture(name) {
  const f = curFrame(), ch = ppSelChar(); if (!ch) return null;
  const parts = pmCharParts(ch), P = ppPoseFor(f), roles = new Set(parts.map(p => p.role));
  const groups = PM_ALL.filter(g => PM.on.has(g) && PM_GROUPS.find(x => x[0] === g)[2].some(r => roles.has(r) || (g === 'body')));
  if (!groups.length) return null;
  const abs = {}, cur = ppCurAbs(f, ch); for (const [r, a] of Object.entries(cur)) if (groups.includes(PM_ROLE_G[r])) abs[r] = Math.round(a * 10) / 10;
  const rel = {}, sy = {}, pp = {};
  for (const p of parts) {
    const q = P[p.id] || {}, g = pmPartGroup(p); if (!groups.includes(g)) continue;
    if ((p.role === 'head' || p.role === 'torso') && q.r) rel[p.role] = Math.round(q.r * 10) / 10;
    if (PM_LIMBS.includes(p.role) && q.sy != null && q.sy !== 1) sy[p.role] = q.sy;
    const o = { ...q }; delete o.dx; delete o.dy; delete o.fl; delete o.h; if (!p.parent && !groups.includes('body')) continue; pp[p.id] = o;
  }
  return { id: newId(), name: String(name).slice(0, 40), groups, abs, rel, sy, own: ch, pp, t: Date.now() };
}
async function pmSave() {
  if (!S.pp || !S.pp.parts.length) { toast('Chưa có nhân vật ghép'); return; }
  if (!ppSelChar()) { toast('Chạm chọn nhân vật trước'); return; }
  if (!PM.on.size) { toast('Bật ít nhất 1 phần cơ thể để lưu'); return; }
  const part = PM.on.size === PM_ALL.length ? 'cả người' : PM_GROUPS.filter(g => PM.on.has(g[0])).map(g => g[1].toLowerCase()).join(', ');
  let name = null;
  await modal({ title: '＋ Lưu dáng này', html: `<p class="lbl" style="margin:0 0 8px">Lưu dáng của <b>${part}</b> ở frame này vào kho dáng (dùng chung mọi dự án, áp được cho nhân vật khác có tay/chân/đầu).</p><input id="pmNameIn" placeholder="vd. Bước đi, Chống cằm" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text)">`,
    buttons: [{ label: 'Huỷ', value: null }, { label: 'Lưu', primary: true, action: () => { name = document.getElementById('pmNameIn').value.trim(); } }] });
  if (!name) return;
  const pose = pmCapture(name); if (!pose) { toast('Không đọc được dáng của nhân vật này'); return; }
  const a = pmLoad(); a.unshift(pose); if (pmStore(a)) { PM.sel = pose.id; pmRender(); toast(`Đã lưu dáng "${pose.name}"`); }
}
// apply a pose to frame f for character ch; groups = the pose's groups that are on (in the pose's own L/R)
function pmApplyTo(f, ch, pose, groups, mir, amt) {
  const parts = pmCharParts(ch), byRole = r => parts.find(p => p.role === r), t = amt / 100;
  f.pp = ppClone(f.pp || {});
  const exact = !mir && pose.own === ch && pose.pp && Object.keys(pose.pp).some(id => parts.some(p => p.id === id));
  if (exact) {
    for (const p of parts) {
      const src = pose.pp[p.id]; if (!src || !groups.includes(pmPartGroup(p))) continue;
      const q = ppQ(f, p.id);
      q.r = angLerp(q.r || 0, src.r || 0, t);
      for (const k of ['sx', 'sy']) { const a = q[k] == null ? 1 : q[k], b = src[k] == null ? 1 : src[k]; if (a !== b || q[k] != null) q[k] = a + (b - a) * t; }
      if (t >= 0.5) { if (src.v != null) q.v = src.v; else delete q.v; }
      if (src.b) { const b0 = q.b || {}, b = {}; for (const [k, v] of Object.entries(src.b)) b[k] = angLerp(b0[k] || 0, v, t); q.b = { ...b0, ...b }; }
    }
  } else {
    const gOk = r => groups.includes(PM_ROLE_G[r]);
    const R = r => mir ? pmMirRole(r) : r, A = a => mir ? 180 - a : a, sg = mir ? -1 : 1;
    for (const role of ['torso', 'head']) {
      if (!gOk(role) || !pose.rel) continue; const p = byRole(role); if (!p) continue;
      const q = ppQ(f, p.id); q.r = angLerp(q.r || 0, sg * (pose.rel[role] || 0), t);
    }
    const cur = ppCurAbs(f, ch), abs = {};
    for (const [r, a] of Object.entries(pose.abs || {})) { if (!gOk(r)) continue; const rr = R(r); if (cur[rr] == null) continue; abs[rr] = angLerp(cur[rr], A(a), t); }
    for (const [r, v] of Object.entries(pose.sy || {})) { if (!gOk(r)) continue; const p = byRole(R(r)); if (!p) continue; const q = ppQ(f, p.id), a = q.sy == null ? 1 : q.sy; q.sy = a + (v - a) * t; }
    ppApplyAbs(f, abs, ch);
  }
  ppMarkKey(f, ch); f.ver++; queueThumbFor(f);
}
async function pmApply(id) {
  if (!S.pp || !S.pp.parts.length) { toast('Chưa có nhân vật ghép: thêm nhân vật trước (🧍 Kho nhân vật, ⚽ Cầu thủ mẫu, ✂ Cắt từng bộ phận…)', 4000); return; }
  const ch = ppSelChar(); if (!ch) { toast('Chạm chọn nhân vật trước'); return; }
  const pose = pmAllPoses().find(p => p.id === id); if (!pose) return;
  // the panel's switches are in screen L/R: with ↔ Lật the pose's left arm lands on the right side, so read the switch of the side it lands on
  const groups = (pose.groups || pmGroupsOf(pose)).filter(g => PM.on.has(PM.mir ? pmMirGroup(g) : g));
  if (!groups.length) { toast('Các phần của dáng này đang tắt (Bật/Tắt bên trái / phải)'); return; }
  const roles = new Set(pmCharParts(ch).map(p => p.role));
  if (!(pose.own === ch) && !PM_LIMBS.concat(['head', 'torso']).some(r => roles.has(r))) { toast('Nhân vật chưa có vai trò tay/chân/đầu: dùng ✂ Cắt từng bộ phận hoặc đặt Vai trò cho mảnh', 4000); return; }
  const idx = msel && msel.size > 1 ? S.frames.map((g, i) => msel.has(g.id) ? i : -1).filter(i => i >= 0) : [S.cur];
  PM.sel = id;
  await ppSnapStep(async () => { for (const i of idx) pmApplyTo(S.frames[i], ch, pose, groups, PM.mir, PM.amt); });
  pmRender();
  toast(`🦴 "${pose.name}"${PM.amt < 100 ? ` ${PM.amt}%` : ''}${PM.mir ? ' (lật)' : ''} → ${idx.length > 1 ? idx.length + ' frame đã chọn' : 'frame ' + (S.cur + 1)} (thành keyframe)`);
}
async function pmRename() {
  const a = pmLoad(), p = a.find(x => x.id === PM.sel); if (!p) { toast('Chọn 1 dáng bạn đã lưu (dáng có sẵn không đổi tên được)'); return; }
  let name = null;
  await modal({ title: '✎ Đổi tên dáng', html: `<input id="pmNameIn" value="${escHtml(p.name)}" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text)">`,
    buttons: [{ label: 'Huỷ', value: null }, { label: 'Đổi tên', primary: true, action: () => { name = document.getElementById('pmNameIn').value.trim(); } }] });
  if (!name) return; p.name = name.slice(0, 40); pmStore(a); pmRender();
}
async function pmDelete() {
  const a = pmLoad(), p = a.find(x => x.id === PM.sel); if (!p) { toast('Chọn 1 dáng bạn đã lưu (dáng có sẵn không xoá được)'); return; }
  const r = await modal({ title: '🗑 Xoá dáng', html: `Xoá dáng "<b>${escHtml(p.name)}</b>" khỏi kho? (Các frame đã áp vẫn giữ dáng.)`, buttons: [{ label: 'Huỷ', value: 0 }, { label: 'Xoá', primary: true, value: 1 }] });
  if (!r) return; pmStore(a.filter(x => x.id !== p.id)); PM.sel = null; pmRender();
}
function pmSideToggle(s) {   // Bật/Tắt L / R: all groups of that side on, or off when they are all on already
  const gs = PM_ALL.filter(g => g.endsWith(s)), allOn = gs.every(g => PM.on.has(g));
  gs.forEach(g => allOn ? PM.on.delete(g) : PM.on.add(g)); pmRender();
}
function pmRender() {
  const pan = $('#pmPanel'), btn = $('#pmBtn'); if (!pan) return;
  if (btn) btn.classList.toggle('on', !!S.pmOpen);
  pan.hidden = !S.pmOpen; if (!S.pmOpen) return;
  $('#pmGroups').innerHTML = PM_GROUPS.map(([g, n]) => `<button class="chip small${PM.on.has(g) ? ' on' : ''}" data-pmg="${g}">${n}</button>`).join('');
  $('#pmMir').classList.toggle('on', PM.mir);
  $('#pmAmtV').textContent = PM.amt + '%'; $('#pmAmt').value = PM.amt;
  pan.querySelectorAll('[data-pmc]').forEach(b => b.classList.toggle('on', b.dataset.pmc === PM.cat));
  const q = PM.q.trim().toLowerCase(), mine = new Set(pmLoad().map(p => p.id)), ch = S.pp && ppSelChar();
  const list = pmAllPoses().filter(p => {
    const g = p.groups || pmGroupsOf(p);
    if (PM.cat === 'body' && g.length < 3) return false;
    if (PM.cat === 'arm' && !g.some(x => x.startsWith('arm'))) return false;
    if (PM.cat === 'leg' && !g.some(x => x.startsWith('leg'))) return false;
    if (PM.cat === 'head' && !g.includes('body')) return false;
    return !q || p.name.toLowerCase().includes(q);
  });
  const tag = p => { const g = p.groups || pmGroupsOf(p); return g.length === PM_ALL.length ? '' : g.map(x => PM_GROUPS.find(y => y[0] === x)[1]).join(' + '); };
  $('#pmList').innerHTML = list.length ? list.map(p => `<button class="pmItem${p.id === PM.sel ? ' on' : ''}" data-pmid="${p.id}" title="Chạm = áp dáng này">${mine.has(p.id) ? '' : '⭐ '}${escHtml(p.name)}${p.own && p.own === ch ? ' <i>• nhân vật này</i>' : ''}${tag(p) ? `<small>${tag(p)}</small>` : ''}</button>`).join('')
    : '<div class="lbl" style="padding:10px">Chưa có dáng nào ở mục này. Đặt dáng cho nhân vật rồi bấm ＋ Lưu.</div>';
  const n = msel && msel.size > 1 ? msel.size : 0;
  $('#pmWhere').textContent = n ? `Áp cho ${n} frame đã chọn` : `Áp cho frame ${S.cur + 1}`;
  const own = mine.has(PM.sel); $('#pmRen').disabled = !own; $('#pmDel').disabled = !own;
}
function pmToggle(on) { S.pmOpen = on == null ? !S.pmOpen : !!on; saveSettings(); pmRender(); }
{
  $('#pmBtn').addEventListener('click', () => pmToggle());
  $('#pmClose').addEventListener('click', () => pmToggle(false));
  const pan = $('#pmPanel');
  pan.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pmg) { const g = b.dataset.pmg; PM.on.has(g) ? PM.on.delete(g) : PM.on.add(g); pmRender(); }
    else if (b.dataset.pmid) pmApply(b.dataset.pmid);
    else if (b.dataset.pmc) { PM.cat = b.dataset.pmc; pmRender(); }
    else if (b.dataset.pms) pmSideToggle(b.dataset.pms);
  });
  $('#pmMir').addEventListener('click', () => { PM.mir = !PM.mir; pmRender(); });
  $('#pmAmt').addEventListener('input', e => { PM.amt = clamp(Math.round(+e.target.value || 0), 5, 100); $('#pmAmtV').textContent = PM.amt + '%'; });
  $('#pmFind').addEventListener('input', e => { PM.q = e.target.value; pmRender(); });
  $('#pmSave').addEventListener('click', pmSave);
  $('#pmRen').addEventListener('click', pmRename);
  $('#pmDel').addEventListener('click', pmDelete);
  // drag the window by its title bar (like Moho's floating windows)
  const hd = pan.querySelector('.pmHead'); let drag = null;
  hd.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = pan.getBoundingClientRect(), pr = pan.offsetParent.getBoundingClientRect(); drag = { x: e.clientX - r.left, y: e.clientY - r.top, pr }; hd.setPointerCapture(e.pointerId); e.preventDefault(); });
  hd.addEventListener('pointermove', e => { if (!drag) return; const { pr } = drag; pan.style.left = clamp(e.clientX - drag.x - pr.left, 0, pr.width - 60) + 'px'; pan.style.top = clamp(e.clientY - drag.y - pr.top, 0, pr.height - 40) + 'px'; pan.style.right = 'auto'; });
  hd.addEventListener('pointerup', () => { drag = null; });
}
