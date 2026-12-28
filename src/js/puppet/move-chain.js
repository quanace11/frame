/* ===== 🔗 Chuỗi động tác (Frame VL G4) =====
   Nút #cnBtn "🔗 Chuỗi…" (hàng Cử chỉ, tab Tạo frame), Menu → Nhân vật `chain`, 🔎 → cnDialog.
   A chain = a list of moves for ONE character, built after the frame on screen:
     { id, rid, sp: ms per frame, plant: 0|1, items: [{ m: 'g:<GESTURES id>' | 'b:<pose>' | 'm:<my pose>', tr, hold, mir }] }.
   - Every move starts from the RESULT of the move before (no return to standing): a gesture is run by ppGesture(raw) from
     the last pose, its first keyframe takes `tr` frames (Chuyển tiếp), its trailing `back` keys are dropped; a still pose
     (🧘 G1 library) is put on with pbPoseOn and reached in `tr` frames (smoothstep). `hold` frames keep the end pose.
   - Position, facing (fl), props (🥢 tgh) and the other characters come from the frame the chain starts after
     (frameCopyOf), so nothing jumps between two moves; mir is XOR the character's facing.
   - 🦶 Chân trụ (plant): the lower foot at the end of a move stays where it is in the next frames while it stays on the
     ground (root dx/dy shifted by the foot's drift); off the ground (> 8% of the height up) it lets go, and it is taken
     again where it lands. Moves that walk the body (`dx` keys) are not planted.
   - Frames of a chain carry `f.cn = {id, k: move index}`; the first one also `d` = a copy of the definition (H_FKEYS,
     3 save spots; frameCopyOf does not copy it). ✎ Sửa chuỗi (dialog opened on a chain frame) = cnApply(d, {rebuild}): the chain's
     frames are taken out and the chain is built again with the same id from the same frame, so changing one move in the
     middle never touches frames outside the chain. Build / rebuild / remove = ONE undo step (ppSnapStep). ===== */
const CN_OPT_KEY = 'fs-chain';
const CN_SPEEDS = [[60, 'Nhanh'], [80, 'Vừa'], [110, 'Chậm']];
const CN_TPL = [['g:stance', 3, 1], ['g:spring_jump', 3, 0], ['g:flykick', 2, 0], ['g:land', 2, 1], ['g:spin', 3, 0], ['g:draw', 3, 0], ['g:slash', 2, 0], ['b:stand', 4, 2]];
let CN_OUT = null;   // last build: { id, items: [{ k, a, b }] } (frame indices), for the dialog and the tests
function cnOpt() { try { return { sp: 80, plant: 1, ...JSON.parse(localStorage.getItem(CN_OPT_KEY) || '{}') }; } catch (e) { softFail('move-chain.js:cnOpt', e); return { sp: 80, plant: 1 }; } }
function cnOptSave(o) { try { localStorage.setItem(CN_OPT_KEY, JSON.stringify({ sp: o.sp, plant: o.plant })); } catch (e) { softFail('move-chain.js:cnOptSave', e); } }
// every move the chain can use: gestures (GESTURES, with the 🎬 library's martial moves) + 🧘 poses
function cnMoves() {
  const g = Object.entries(GESTURES).map(([id, v]) => ({ m: 'g:' + id, name: v[0], kind: 'g' }));
  const b = pbList().map(it => ({ m: it.id, name: '🧘 ' + it.name, kind: 'b' }));
  return [...g, ...b];
}
function cnClean(d) {
  const ok = new Set(cnMoves().map(v => v.m));
  return { id: d.id || null, rid: d.rid, sp: Math.max(30, Math.min(400, Math.round(+d.sp || 80))), plant: d.plant ? 1 : 0,
    items: (d.items || []).filter(it => it && ok.has(it.m)).map(it => ({ m: it.m, tr: Math.max(1, Math.min(24, Math.round(+it.tr || 1))), hold: Math.max(0, Math.min(48, Math.round(+it.hold || 0))), mir: it.mir ? 1 : 0 })) };
}
const cnH = rid => { const b = cgBox(rid); return b ? b.h : H * 0.5; };
function cnFeet(rid, f, P) {
  const M = ppMats(ppPoseFor0({ ...f, pp: P })), out = {};
  for (const r of ['shinL', 'shinR']) { const p = lyrParts(rid).find(x => x.role === r); if (!p || !M[p.id]) continue; const t = ppTipOf(p); out[r] = mApply(M[p.id], t.x, t.y); }
  return out;
}
// poses (this character's part entries only) of one move, starting from pose P0 on frame-like src
async function cnMovePoses(it, rid, src, P0) {
  const fr = { ...src, pp: P0 }, root = ppPart(rid), fl = !!(P0[rid] && P0[rid].fl), mir = !!it.mir !== fl, mine = lyrParts(rid).map(p => p.id);
  const only = P => Object.fromEntries(mine.filter(id => P[id]).map(id => [id, { ...P[id] }]));
  if (it.m.startsWith('g:')) {
    const G = GESTURES[it.m.slice(2)]; if (!G) return null;
    const keys = G[1].map(k => ({ ...k })); while (keys.length > 1 && keys[keys.length - 1].back) keys.pop();
    keys[0] = { ...keys[0], n: it.tr };
    const r = await ppGesture(null, { g: [G[0], keys], raw: 1, ch: rid, f0: fr, mir, dur: 0.1 }); if (!r || !r.poses.length) return null;
    return { poses: r.poses.map(only), walk: keys.some(k => k.dx) };
  }
  const st = pbGet(it.m); if (!st || !root) return null;
  const T = await pbPoseOn(fr, rid, st.st, { part: 'all', mir, lock: [] }); if (!T) return null;
  const A = only(P0), B = only(T), out = [];
  for (let j = 1; j <= it.tr; j++) { const t = j / it.tr, e = t * t * (3 - 2 * t); out.push(only(ppLerpPose(A, B, e))); }
  return { poses: out, walk: false };
}
// 🦶 keep the support foot where it is while it stays on the ground
function cnPlant(rid, src, P, st) {
  const ft = cnFeet(rid, src, P); if (!st.foot) return;
  const now = ft[st.foot]; if (!now) return;
  if (!st.pin) { if (now.y >= st.ground - 0.02 * st.h) st.pin = { x: now.x, y: now.y }; return; }   // landed again: plant at the new contact point
  if (now.y < st.pin.y - 0.08 * st.h) { st.pin = null; return; }   // off the ground (a jump, a kick of that leg)
  const q = P[rid] = { ...(P[rid] || {}) }; q.dx = (q.dx || 0) + st.pin.x - now.x; q.dy = (q.dy || 0) + st.pin.y - now.y;
}
function cnSupport(rid, src, P, st) {
  const ft = cnFeet(rid, src, P), ks = Object.keys(ft); if (!ks.length) { st.foot = null; return; }
  const low = ks.reduce((a, b) => (ft[b].y > ft[a].y ? b : a));
  if (st.foot !== low || !st.pin) { st.foot = low; st.pin = { x: ft[low].x, y: ft[low].y }; st.ground = ft[low].y; }
  else st.ground = st.pin.y;
}
// build the chain after frame i0 (inside the caller's undo step) → added frames
async function cnBuild(d, i0) {
  const rid = d.rid, src = S.frames[i0]; await ensureLoaded(src);
  const mine = lyrParts(rid).map(p => p.id), id = d.id || newId(), added = [], ranges = [];
  let P = Object.fromEntries(mine.filter(k => src.pp && src.pp[k]).map(k => [k, { ...src.pp[k] }]));
  const st = { foot: null, pin: null, ground: 0, h: cnH(rid) };
  for (let k = 0; k < d.items.length; k++) {
    const it = d.items[k], r = await cnMovePoses(it, rid, src, { ...(src.pp || {}), ...P }); if (!r || !r.poses.length) return [];
    if (d.plant) cnSupport(rid, src, P, st);
    const poses = [...r.poses]; for (let h = 0; h < it.hold; h++) poses.push(poses[poses.length - 1]);
    const a = added.length;
    for (const q of poses) {
      const Q = Object.fromEntries(Object.entries(q).map(([pid, v]) => [pid, { ...v }]));
      if (d.plant && !r.walk) cnPlant(rid, src, Q, st);
      else if (d.plant) { st.foot = null; st.pin = null; } // walking moves must establish a new ground contact
      const f = frameCopyOf(src, false); f.dur = d.sp; f.pp = { ...(f.pp || {}) };
      for (const pid of mine) { if (Q[pid]) f.pp[pid] = Q[pid]; else delete f.pp[pid]; }
      ppLayerSetKey(f, rid, true); f.cn = { id, k }; f.ver = (f.ver || 0) + 1; added.push(f); P = Q;
    }
    ranges.push({ k, a, b: a + poses.length - 1 });
  }
  if (!added.length) return [];
  ppLayerSetKey(src, rid, true);
  added[0].cn.d = { ...d, id };
  S.frames.splice(i0 + 1, 0, ...added); loaded.push(...added);
  CN_OUT = { id, items: ranges.map(x => ({ ...x, a: i0 + 1 + x.a, b: i0 + 1 + x.b })) };
  return added;
}
// frames of chain `id` → [index of the first, …]
const cnIdx = id => S.frames.map((f, i) => (f.cn && f.cn.id === id ? i : -1)).filter(i => i >= 0);
const cnDefOf = f => { if (!f || !f.cn) return null; const s = S.frames.find(g => g.cn && g.cn.id === f.cn.id && g.cn.d); return s ? s.cn.d : null; };
function cnSpan(id) {
  const idx = cnIdx(id);
  if (!idx.length || !idx[0] || !S.frames[idx[0]].cn.d || idx.some((i, k) => i !== idx[0] + k || S.frames[i].scene || (k && S.frames[i].cn.d))) {
    toast('Chuỗi đã bị chia hoặc mất frame gốc. Giữ nguyên để tránh mất dữ liệu.'); return null;
  }
  return idx;
}
function cnDrop(idx) {
  const gone = new Set(idx.map(i => S.frames[i].id)); S.frames = S.frames.filter(f => !gone.has(f.id));
  if (S.audio && S.audio.sfx) S.audio.sfx = S.audio.sfx.filter(c => !gone.has(c.frameId));
  return idx[0] - 1;
}
async function cnApply(d0, o = {}) {
  const d = cnClean(d0); if (!d.rid || lyrParts(d.rid).length < 2) { toast('Chọn nhân vật ghép (có vai trò tay/chân) trước'); return 0; }
  if (d.items.length !== (d0.items || []).length) { toast('Thiếu động tác trong thư viện, giữ nguyên chuỗi'); return 0; }
  const old = o.rebuild ? cnSpan(d.id) : null;
  if (o.rebuild && !old) return 0;
  if (!old) d.id = null;
  if (!d.items.length) { toast('Chuỗi chưa có động tác nào'); return 0; }
  if (playing) stopPlay();
  let n = 0;
  await ppSnapStep(async () => {
    const i0 = old ? old[0] - 1 : S.cur;
    const add = await cnBuild(d, i0); n = add.length;
    if (n && old) cnDrop(old.map(i => i + n));
    if (n) S.cur = i0;
    return { addedFrames: add };
  });
  buildStrip(); updateFrameUI();
  if (n) { toast(`🔗 Chuỗi ${d.items.length} động tác: ${n} frame${o.rebuild ? ' (đã dựng lại chuỗi, frame khác giữ nguyên)' : ''}`, 3000); if (!o.quiet) { playRangeOnce = [Math.max(0, CN_OUT.items[0].a - 1), CN_OUT.items[CN_OUT.items.length - 1].b]; startPlay(); } }
  return n;
}
async function cnRemove(id) {
  const idx = cnSpan(id); if (!idx) return;
  await ppSnapStep(async () => { const j = cnDrop(idx); if (j >= 0) S.cur = Math.max(0, Math.min(S.frames.length - 1, j)); return {}; });
  buildStrip(); updateFrameUI(); toast('🗑 Đã gỡ chuỗi động tác', 2000);
}
async function cnDialog() {
  const cur = curFrame(), edit = cnDefOf(cur), opt = cnOpt();
  const rid = edit ? edit.rid : ppSelChar(); if (!rid || lyrParts(rid).length < 2) { toast('Chọn nhân vật ghép (có vai trò tay/chân) trước'); return; }
  const D = edit ? cnClean(edit) : { rid, sp: opt.sp, plant: opt.plant, items: [] };
  if (edit && D.items.length !== edit.items.length) { toast('Thiếu động tác trong thư viện, giữ nguyên chuỗi'); return; }
  let ov = null;
  const sel = (m, attr) => `<select class="chip small" style="max-width:150px" ${attr}>${cnMoves().map(v => `<option value="${escHtml(v.m)}"${v.m === m ? ' selected' : ''}>${escHtml(v.name)}</option>`).join('')}</select>`;
  const row = (it, k) => `<div class="mrow cnRow" data-k="${k}" style="flex-wrap:wrap;gap:4px"><b style="min-width:22px">${k + 1}.</b>${sel(it.m, `data-cnm="${k}"`)}
    <span class="lbl" title="Số frame để chuyển từ dáng trước sang động tác này">⇢</span><button class="chip small" data-cnt="${k}:-1">−</button><b>${it.tr}</b><button class="chip small" data-cnt="${k}:1">+</button>
    <span class="lbl" title="Số frame giữ dáng cuối">⏸</span><button class="chip small" data-cnh="${k}:-1">−</button><b>${it.hold}</b><button class="chip small" data-cnh="${k}:1">+</button>
    <button class="chip small${it.mir ? ' on' : ''}" data-cnr="${k}" title="Làm bằng tay/chân bên kia">↔</button><button class="chip small" data-cnu="${k}">▲</button><button class="chip small" data-cnd="${k}">▼</button><button class="chip small" data-cnx="${k}">✕</button></div>`;
  const html = () => `<p class="hint">${escHtml(lyrName(ppPart(rid)))} · ${edit ? 'đang sửa chuỗi của frame này: chỉ các frame của chuỗi được dựng lại' : 'dựng sau frame đang xem'}. Mỗi động tác bắt đầu từ dáng cuối của động tác trước (không về đứng thẳng). ⇢ = số frame chuyển tiếp, ⏸ = số frame giữ dáng.</p>
    <div id="cnList">${D.items.map(row).join('') || '<p class="hint">Chưa có động tác. Thêm ở dưới hoặc dùng mẫu.</p>'}</div>
    <div class="mrow" style="flex-wrap:wrap">${sel(cnMoves()[0].m, 'id="cnAddSel"')}<button class="chip small on" id="cnAdd">＋ Thêm</button><button class="chip small" id="cnTpl" title="Thế thủ → Bật nhảy → Phi cước → Đáp đất → Chém xoay → Rút kiếm → Chém → Thu thế">📜 Mẫu chuỗi võ</button></div>
    <div class="mrow" style="flex-wrap:wrap"><span class="lbl">Tốc độ</span>${CN_SPEEDS.map(([v, n]) => `<button class="chip small${D.sp === v ? ' on' : ''}" data-cns="${v}">${n}</button>`).join('')}
      <label class="chip small"><input type="checkbox" id="cnPlant"${D.plant ? ' checked' : ''}> 🦶 Giữ chân trụ</label></div>`;
  const wire = () => {
    const at = s => s.split(':').map(Number);
    ov.querySelectorAll('[data-cnm]').forEach(e => e.onchange = () => { D.items[+e.dataset.cnm].m = e.value; });
    ov.querySelectorAll('[data-cnt]').forEach(b => b.onclick = () => { const [k, d] = at(b.dataset.cnt); D.items[k].tr = Math.max(1, Math.min(24, D.items[k].tr + d)); refresh(); });
    ov.querySelectorAll('[data-cnh]').forEach(b => b.onclick = () => { const [k, d] = at(b.dataset.cnh); D.items[k].hold = Math.max(0, Math.min(48, D.items[k].hold + d)); refresh(); });
    ov.querySelectorAll('[data-cnr]').forEach(b => b.onclick = () => { const k = +b.dataset.cnr; D.items[k].mir = D.items[k].mir ? 0 : 1; refresh(); });
    ov.querySelectorAll('[data-cnu]').forEach(b => b.onclick = () => { const k = +b.dataset.cnu; if (k > 0) { [D.items[k - 1], D.items[k]] = [D.items[k], D.items[k - 1]]; refresh(); } });
    ov.querySelectorAll('[data-cnd]').forEach(b => b.onclick = () => { const k = +b.dataset.cnd; if (k < D.items.length - 1) { [D.items[k + 1], D.items[k]] = [D.items[k], D.items[k + 1]]; refresh(); } });
    ov.querySelectorAll('[data-cnx]').forEach(b => b.onclick = () => { D.items.splice(+b.dataset.cnx, 1); refresh(); });
    ov.querySelector('#cnAdd').onclick = () => { D.items.push({ m: ov.querySelector('#cnAddSel').value, tr: 3, hold: 0, mir: 0 }); refresh(); };
    ov.querySelector('#cnTpl').onclick = () => { D.items = CN_TPL.map(([m, tr, hold]) => ({ m, tr, hold, mir: 0 })); refresh(); };
    ov.querySelectorAll('[data-cns]').forEach(b => b.onclick = () => { D.sp = +b.dataset.cns; refresh(); });
    ov.querySelector('#cnPlant').onchange = e => { D.plant = e.target.checked ? 1 : 0; };
  };
  const refresh = () => { if (!ov) return; ov.querySelector('.body').innerHTML = html(); wire(); };
  const buttons = [{ label: 'Đóng', value: null }];
  if (edit) buttons.push({ label: '🗑 Gỡ chuỗi', value: 'del' });
  buttons.push({ label: edit ? '✓ Cập nhật chuỗi' : '✓ Dựng chuỗi', value: 'go', primary: true });
  const v = await modal({ title: '🔗 Chuỗi động tác', html: html(), buttons, onOpen: o => { ov = o; wire(); } });
  if (v === 'del') return cnRemove(edit.id);
  if (v !== 'go') return;
  cnOptSave(D);
  return cnApply(D, { rebuild: !!edit });
}
{ const row = $('#ppGests'), after = $('#cqBtn') || $('#kcBtn') || $('#mxBtn'); if (row) { const b = document.createElement('button'); b.className = 'chip small'; b.id = 'cnBtn'; b.textContent = '🔗 Chuỗi…'; b.title = 'Ghép nhiều động tác thành 1 chuỗi liền: động tác sau bắt đầu từ dáng cuối động tác trước, chỉnh thời gian chuyển tiếp, giữ chân trụ; đứng ở frame của chuỗi thì sửa / thay 1 động tác giữa chuỗi'; b.addEventListener('click', () => cnDialog()); if (after && after.parentNode === row) after.after(b); else row.prepend(b); } }
