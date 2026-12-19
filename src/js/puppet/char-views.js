/* ===== 🔄 Góc nhìn của nhân vật (part A3 of the Võ Lâm roadmap) =====
   One character can have several views (chính diện, 3/4, nghiêng, sau lưng), each a full rigged layer of its own (made in
   🦴 Xưởng, ✂ Cắt, 🧍 Kho…) with the same roles. The layers of one character share a group: root p.vw = {g, k}
   (g = group id, k = a key of VW_KINDS), saved through ppPartMeta. Only one view of a group shows on a frame (lip.off).
   A view facing the other way can be left out: 3/4 trái = 3/4 phải lật (root fl), nghiêng trái = nghiêng phải lật.
   🔄 Đổi góc (row #vwRow, tab Tạo dáng, only when the selected character has ≥ 2 views): from this frame until the old view
   stops showing (or on the ☑ multi-selected frames) the new view takes its place: same feet position, same height, same
   screen angles of arms/legs, same lean and head tilt, same 〰 path (lip.mv), keyframes where the old one had them (plus the
   first and last frame); the old view is hidden there. One undo step (ppSnapStep). */
const VW_KINDS = { front: '🧍 Chính diện', q34L: '◀ 3/4', q34R: '3/4 ▶', sideL: '◀ Nghiêng', sideR: 'Nghiêng ▶', back: '🔙 Sau lưng', rear: '¾ Sau', high: 'Từ trên', low: 'Từ dưới' };
const VW_LONG = { front: 'Chính diện', q34L: '3/4 quay trái', q34R: '3/4 quay phải', sideL: 'Nghiêng quay trái', sideR: 'Nghiêng quay phải', back: 'Sau lưng', rear: '3/4 sau', high: 'Nhìn từ trên', low: 'Nhìn từ dưới' };
const VW_MIRROR = { q34L: 'q34R', q34R: 'q34L', sideL: 'sideR', sideR: 'sideL' };
const VW_ROLES = ['armL', 'armR', 'legL', 'legR', 'foreL', 'foreR', 'shinL', 'shinR'];
function vwRootOf(rid) { const p = rid && ppPart(rid); return p ? ppPart(ppCharOf(p) || p.id) : null; }
function vwGroup(rid) { const r = vwRootOf(rid); if (!r || !r.vw) return r ? [r] : []; return ppRoots().filter(q => q.vw && q.vw.g === r.vw.g); }
// kind → {rid, fl}: a view that exists, or the mirror of one (shown flipped)
function vwAvail(group) {
  const out = {};
  for (const r of group) if (r.vw && !out[r.vw.k]) out[r.vw.k] = { rid: r.id, fl: false };
  for (const k of Object.keys(VW_MIRROR)) if (!out[k] && out[VW_MIRROR[k]] && !out[VW_MIRROR[k]].fl) out[k] = { rid: out[VW_MIRROR[k]].rid, fl: true };
  return out;
}
const vwOn = (f, r) => !r.lh && !ppOffAt(f, r.id);
// the view of the group that shows on frame f (the selected one first)
function vwShown(f, group) { const sel = vwRootOf(ppSel); if (sel && group.includes(sel) && vwOn(f, sel)) return sel; return group.find(r => vwOn(f, r)) || null; }
function vwKindOn(f, r) { const k = r.vw ? r.vw.k : 'front', fl = !!(f.pp && f.pp[r.id] && f.pp[r.id].fl); return fl && VW_MIRROR[k] ? VW_MIRROR[k] : k; }
// pose of frame f with the 〰 path but without the hiding (a hidden view must still be measured)
const vwPose = f => (f.lip && f.lip.mv ? ppApplyMv(f.pp || {}, f.lip.mv) : f.pp) || {};
// box of a character in world space: feet = bottom-middle, h = height
function vwBox(f, rid) {
  const P = vwPose(f), M = ppMats(P); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of lyrParts(rid)) {
    if (!p.c) continue; const im = ppImg(p, P[p.id]);
    for (const [x, y] of [[im.x, im.y], [im.x + im.c.width, im.y], [im.x, im.y + im.c.height], [im.x + im.c.width, im.y + im.c.height]]) {
      const w = mApply(M[p.id], x, y); x0 = Math.min(x0, w.x); y0 = Math.min(y0, w.y); x1 = Math.max(x1, w.x); y1 = Math.max(y1, w.y);
    }
  }
  return x0 === Infinity ? null : { x: (x0 + x1) / 2, y: y1, h: y1 - y0 };
}
const vwDet = m => m[0] * m[3] - m[1] * m[2] < 0 ? -1 : 1;
// screen angles of the arms/legs, lean (root r) and tilt of head/torso (relative turn × mirror sign of the parent)
function vwMeasure(f, rid) {
  const P = vwPose(f), M = ppMats(P), parts = lyrParts(rid), out = { abs: {}, rel: {} };
  for (const role of VW_ROLES) { const p = parts.find(q => q.role === role); if (!p) continue; const a = mApply(M[p.id], p.px, p.py), t = ppTipOf(p), b = mApply(M[p.id], t.x, t.y); out.abs[role] = Math.atan2(b.y - a.y, b.x - a.x); }
  for (const role of ['torso', 'head']) { const p = parts.find(q => q.role === role && q.parent); if (p && P[p.id] && P[p.id].r) out.rel[role] = P[p.id].r * vwDet(M[p.parent]); }
  const q = P[rid] || {}; out.r = q.r || 0; out.sx = ppSv(q.sx); out.sy = ppSv(q.sy);
  return out;
}
// put view T on frame g in the measured pose m; k = T's size / the old view's size (kept for the whole run)
function vwPut(g, T, m, fl, k, feet) {
  const parts = lyrParts(T.id), old = g.pp || {}; g.pp = { ...old };
  for (const p of parts) { const o = old[p.id] || {}, q = {}; if (o.v) q.v = o.v; if (o.sw) q.sw = { ...o.sw }; if (p.id !== T.id && o.h) q.h = o.h; if (Object.keys(q).length) g.pp[p.id] = q; else delete g.pp[p.id]; }
  const rq = ppQ(g, T.id); if (fl) rq.fl = true; if (m.r) rq.r = m.r;
  if (k) { if (Math.abs(m.sx * k - 1) > 1e-4) rq.sx = m.sx * k; if (Math.abs(m.sy * k - 1) > 1e-4) rq.sy = m.sy * k; }
  for (const role of ['torso', 'head']) { const p = parts.find(q => q.role === role && q.parent); if (p && m.rel[role]) ppQ(g, p.id).r = m.rel[role] * vwDet(ppMats(vwPose(g))[p.parent]); }
  for (const role of VW_ROLES) {   // parents first (VW_ROLES order), so a forearm is turned after its arm
    if (m.abs[role] == null) continue; const p = parts.find(q => q.role === role); if (!p) continue;
    const M = ppMats(vwPose(g)), a = mApply(M[p.id], p.px, p.py), t = ppTipOf(p), b = mApply(M[p.id], t.x, t.y);
    const dd = wrapRad(m.abs[role] - Math.atan2(b.y - a.y, b.x - a.x)); if (Math.abs(dd) < 1e-5) continue;
    const q = ppQ(g, p.id); q.r = (q.r || 0) + dd / DEG * vwDet(M[p.id]);   // mirrored: a local turn goes the other way on screen
  }
  if (!k && feet) {   // first frame: match the height
    const b = vwBox(g, T.id); if (b && b.h > 1 && feet.h > 1) { const kk = feet.h / b.h; rq.sx = ppSv(rq.sx) * kk; rq.sy = ppSv(rq.sy) * kk; }
  }
  const b = feet && vwBox(g, T.id); if (b) { rq.dx = (rq.dx || 0) + feet.x - b.x; rq.dy = (rq.dy || 0) + feet.y - b.y; }
  g.ver++; markEdited(g); queueThumbFor(g);
}
// frames the new view takes over: ☑ selection, or from frame i0 while the old view keeps showing
function vwRun(Sr, i0) {
  if (mselOn && msel.size) return S.frames.map((f, i) => msel.has(f.id) ? i : -1).filter(i => i >= 0 && vwOn(S.frames[i], Sr));
  const out = []; for (let i = i0; i < S.frames.length && vwOn(S.frames[i], Sr); i++) out.push(i); return out;
}
// Carry facial overlays and redirect attached props on the affected frames only.
function vwTransfer(f, source, target) {
  const from = lyrParts(source.id), to = lyrParts(target.id);
  for (const p of from) {
    if (!p.role) continue;
    const q = to.find(x => x.role === p.role); if (!q) continue;
    if (['eyes','mouth'].includes(p.role)) {
      const v = f.pp[p.id]?.v || 0, alt = p.alts?.[v-1];
      const ix = (q.alts || []).findIndex(a => (alt?.ak && alt.ak === a.ak) || (alt?.name && a.name === alt.name));
      if (!v || ix >= 0 || q.alts?.length >= v) ppQ(f,q.id).v = ix >= 0 ? ix+1 : v;
      const k = p.role === 'eyes' ? 'eb' : 'm';
      const map = { ...f.lip?.[k] }; delete map[q.id];
      if (map[p.id] != null) map[q.id] = map[p.id];
      if (f.lip?.[k]) f.lip = { ...f.lip, [k]:map };
      if (f.lip?.pid === p.id) f.lip.pid = q.id;
    }
    for (const prop of S.pp.parts) if (prop.tg && (f.pp[prop.id]?.viewTarget || prop.tg.id) === p.id && !tgUnder(q.id, prop.id)) {
      ppQ(f,prop.id).viewTarget = q.id;
    }
  }
}
async function vwSwitch(kind, rid) {
  const group = vwGroup(rid || ppSel), f0 = curFrame(), Sr = group.length > 1 && vwShown(f0, group);
  if (!Sr) { toast('Nhân vật chưa có góc nhìn khác hiện ở frame này: 🧩 Mảnh & hình → 🔄 Góc nhìn', 4000); return false; }
  const A = vwAvail(group)[kind]; if (!A) { toast('Chưa có góc này: thêm ở 🔄 Góc nhìn', 3000); return false; }
  const T = ppPart(A.rid);
  if (T === Sr && vwKindOn(f0, Sr) === kind) { toast('Đang ở góc này rồi'); return false; }
  if (playing) stopPlay();
  const fr = vwRun(Sr, S.cur); if (!fr.length) return false;
  let k = null;
  await ppSnapStep(() => {
    fr.forEach((i, n) => {
      const g = S.frames[i], m = vwMeasure(g, Sr.id), feet = vwBox(g, Sr.id), key = ppLayerKey(g, Sr.id);
      if (T !== Sr) {
        const l = g.lip; if (l && l.mv && l.mv[Sr.id]) g.lip = { ...l, mv: { ...l.mv, [T.id]: { ...l.mv[Sr.id] } } }; else if (l && l.mv && l.mv[T.id]) { const mv = { ...l.mv }; delete mv[T.id]; g.lip = { ...l, mv }; }
        if (g.ppE && g.ppE[Sr.id] !== undefined) g.ppE = { ...g.ppE, [T.id]: g.ppE[Sr.id] };
      }
      vwPut(g, T, m, A.fl, k, feet);
      if (T !== Sr) vwTransfer(g, Sr, T);
      if (k == null) k = ppSv((g.pp[T.id] || {}).sx) / m.sx;
      ppLayerSetKey(g, T.id, key || n === 0 || n === fr.length - 1);
      if (T !== Sr) { ppOffSet(g, T.id, 0); ppOffSet(g, Sr.id, 1); }
    });
  });
  ppSel = T.id; ppSyncBar(); lyrSync(); requestRender();
  toast(`🔄 ${VW_LONG[kind]}: ${fr.length === 1 ? 'frame ' + (fr[0] + 1) : `frame ${fr[0] + 1}–${fr[fr.length - 1] + 1}`}. Tay chân giữ dáng, đứng đúng chỗ cũ. ↶ Hoàn tác nếu lỡ tay`, 3000);
  return true;
}
function vwSync() {
  const row = document.getElementById('vwRow'); if (!row) return;
  const r = S.tool === 'puppet' ? vwRootOf(ppSel) : null, group = r ? vwGroup(r.id) : [];
  if (group.length < 2) { row.style.display = 'none'; row.innerHTML = ''; return; }
  const av = vwAvail(group), f = curFrame(), sh = vwShown(f, group), cur = sh && vwKindOn(f, sh);
  row.style.display = '';
  row.innerHTML = '<span class="lbl"><b>🔄 Góc</b></span>' + Object.keys(VW_KINDS).filter(k => av[k]).map(k => `<button class="chip small${k === cur ? ' on' : ''}" data-vw="${k}" title="${VW_LONG[k]}${av[k].fl ? ' (lật từ góc bên kia)' : ''}: từ frame này tới chỗ góc này thôi hiện (☑ Chọn nhiều = chỉ frame đã chọn)">${VW_KINDS[k]}</button>`).join('')
    + '<button class="chip small" id="vwEdit" title="Chọn layer cho từng góc nhìn">⚙</button>';
  row.querySelectorAll('[data-vw]').forEach(b => b.addEventListener('click', () => vwSwitch(b.dataset.vw, r.id)));
  row.querySelector('#vwEdit').addEventListener('click', () => vwSetupDialog(r.id));
}
// set the group: kind → layer; ok = {kind: rootId|''}. Newly joined views are hidden wherever another view of the group shows.
async function vwSetGroup(rid, ok) {
  const r = vwRootOf(rid); if (!r) return false;
  const g = (r.vw && r.vw.g) || newId(), used = new Set(Object.values(ok).filter(Boolean));
  const was = new Set(vwGroup(r.id).filter(q => q.vw).map(q => q.id));
  await ppSnapStep(() => {
    for (const q of ppRoots()) if (q.vw && q.vw.g === g && !used.has(q.id)) q.vw = null;
    for (const [k, id] of Object.entries(ok)) { const q = id && ppPart(id); if (q) { q.vw = { g, k }; if (q.lh) q.lh = null; } }
    const mem = ppRoots().filter(q => q.vw && q.vw.g === g), keep = mem.find(q => was.has(q.id)) || ppPart(ok.front) || mem[0];
    for (const f of S.frames) {   // one view per frame: the one already shown there stays
      const on = mem.filter(q => vwOn(f, q)); if (on.length < 2) continue;
      const stay = on.includes(keep) ? keep : on[0]; for (const q of on) if (q !== stay) ppOffSet(f, q.id, 1);
    }
  });
  ppSyncBar(); lyrSync(); return true;
}
async function vwSetupDialog(rid) {
  const r = vwRootOf(rid || ppSel); if (!r) { toast('Chạm chọn nhân vật trước'); return; }
  const group = vwGroup(r.id), roots = ppRoots().filter(q => !q.vw || group.includes(q)), cur = {};
  for (const q of group) if (q.vw) cur[q.vw.k] = q.id;
  if (!Object.values(cur).includes(r.id)) cur.front = cur.front || r.id;
  const opt = k => `<option value="">—${VW_MIRROR[k] ? ' (lật từ góc bên kia)' : ''}</option>` + roots.map(q => `<option value="${q.id}"${cur[k] === q.id ? ' selected' : ''}>${setEsc(lyrName(q))}</option>`).join('');
  let out = null;
  await modal({ title: `🔄 Góc nhìn của "${setEsc(lyrName(r))}"`,
    html: `<p class="lbl" style="margin-top:0">Mỗi góc nhìn là 1 layer nhân vật riêng (làm ở 🦴 Xưởng hoặc ✂ Cắt), cùng vai trò Đầu, Thân, Tay, Chân. Chọn layer cho từng góc. Góc quay trái/phải chỉ cần 1 bên: bên kia tự lật. Sau đó ở tab Tạo dáng chạm 🔄 Góc để đổi: nhân vật đứng đúng chỗ, cao bằng, tay chân giữ dáng.</p>
<div style="display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center">${Object.keys(VW_KINDS).map(k => `<span>${VW_LONG[k]}</span><select data-vk="${k}" style="min-height:42px">${opt(k)}</select>`).join('')}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Lưu', primary: true, action: () => {
      const ov = document.querySelector('.ov:last-child'), o = {}, seen = new Set();
      for (const s of ov.querySelectorAll('[data-vk]')) { if (s.value && seen.has(s.value)) { toast('Mỗi layer chỉ làm 1 góc'); return false; } if (s.value) seen.add(s.value); o[s.dataset.vk] = s.value; }
      if (seen.size < 2) { toast('Chọn ít nhất 2 layer (vd. Chính diện + 3/4)', 3000); return false; }
      out = o;
    } }] });
  if (!out) return;
  await vwSetGroup(r.id, out);
  toast('🔄 Đã lưu góc nhìn. Tab Tạo dáng → hàng 🔄 Góc để đổi', 3000);
}
$('#vwSetBtn').addEventListener('click', () => vwSetupDialog());

/* --- 🧍 cả nhóm góc nhìn = 1 nhân vật trong Kho (A3b) ---
   💾 Lưu nhân vật đang chọn mà nó có ≥ 2 góc: hỏi lưu cả nhóm hay chỉ góc này. Cả nhóm = 1 bản ghi `char:<id>` chứa mảnh của
   mọi góc, mảnh gốc giữ `vw = {k}` (không có g); mục kho có `views` = số góc (không nối 📋 hồ sơ: 🔄 cập nhật chỉ cho 1 góc).
   Thêm vào dự án (`charAddRec` → `vwAfterAdd`): nhóm mới (g mới), chỉ góc Chính diện (hoặc góc đầu) hiện từ frame này,
   góc khác ẩn (`lip.off`) để 🔄 Góc đổi sang. */
async function vwLibAsk(rid) {
  const group = vwGroup(rid), r = vwRootOf(rid); let name = charBaseName(lyrName(r)), all = true;
  const inp = 'width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px';
  const v = await modal({ title: '💾 Lưu vào Kho nhân vật', html: `<p>Nhân vật này có <b>${group.length} góc nhìn</b> (${group.map(q => VW_LONG[q.vw.k] || '').filter(Boolean).join(', ')}). Lưu cả nhóm thì thêm vào dự án khác là đổi 🔄 Góc được ngay.</p>
<label class="lbl">Tên nhân vật<br><input id="vwLibName" maxlength="40" value="${escHtml(name)}" style="${inp}"></label>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: 'Chỉ góc này', value: 'one', action: () => { all = false; } }, { label: `🔄 Lưu cả ${group.length} góc`, primary: true, value: 'all', action: () => { name = $('#vwLibName').value.trim() || 'Nhân vật'; } }] });
  return v ? { all, name } : null;
}
// thumbnail: the views side by side
function vwThumb(group, size = 160) {
  const c = makeCanvas(size, size), x = c.getContext('2d'), n = group.length, w = size / n;
  group.forEach((r, i) => { const t = charThumb(charParts(r), size); x.drawImage(t, (size - w) / 2, 0, w, size, i * w, 0, w, size); });
  return c;
}
async function vwLibSave(rid, name) {
  const group = vwGroup(rid).filter(q => q.vw); if (group.length < 2) return null;
  const parts = group.flatMap(r => charParts(r));
  return charLibStore(parts, name, { views: group.length, link: false, thumb: vwThumb(group) });
}
// after a kho record was added: its views become one new group, one view shows. Returns the shown root (null = not a group).
function vwAfterAdd(parts) {
  const roots = parts.filter(q => !q.parent && q.vw && q.vw.k);
  if (roots.length < 2) { for (const q of roots) q.vw = null; return null; }
  const g = newId(); for (const q of roots) q.vw = { g, k: q.vw.k };
  const show = roots.find(q => q.vw.k === 'front') || roots[0];
  for (let i = S.cur; i < S.frames.length; i++) for (const q of roots) if (q !== show) ppOffSet(S.frames[i], q.id, 1);
  return show;
}
