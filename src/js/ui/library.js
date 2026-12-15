/* ===== 📚 Kho chung (tính năng 9, như Library của Animate) =====
   Tab Kho của bảng bên: MỘT chỗ cho mọi kho cũ, có ô tìm theo tên, hàng 🕘 Dùng gần đây và ⭐ yêu thích.
   Chỉ là lớp vỏ: mỗi tab đọc danh sách của kho cũ (libList) và dùng đúng hàm của kho cũ (charLibAdd, plApply, assetToPart /
   assetToLayer, applyScene, myMoApply, symApply). Chạm thẻ = dùng như chạm trong kho cũ; kéo thẻ thả vào khung = đặt ở chỗ thả
   (nhân vật, hình), hoặc thả lên một nhân vật = gắn cho nhân vật đó (bộ phận, hình mắt/miệng, chuyển động, symbol).
   "Gần đây" và ⭐ lưu ở IndexedDB 'lib-meta' theo máy, KHÔNG lưu trong dự án. Nút "Mở … đầy đủ" ở cuối = hộp thoại cũ
   (lưu, đổi tên, xoá, tuỳ chọn). Thêm 1 loại kho = 1 dòng LIB_TABS + 1 nhánh libList. */
var LIB_TABS = [['char', '🧍', 'Nhân vật'], ['part', '🧩', 'Bộ phận'], ['asset', '🎨', 'Hình'], ['scene', '🏞', 'Nền'], ['motion', '⭐', 'Chuyển động'], ['sym', '🎬', 'Symbol']];
var LIB = { tab: 'char', q: '', fav: false, meta: null, thumbs: new Map(), urls: new WeakMap(), keep: false, drag: null, seq: 0 };
const LIB_META_KEY = 'lib-meta', LIB_RECENT_MAX = 12;
async function libMeta() {
  if (!LIB.meta) { let m = null; try { m = await idbGet(LIB_META_KEY); } catch (e) { m = null; } LIB.meta = { recent: [], fav: [], ...(m || {}) }; }
  return LIB.meta;
}
async function libMetaPut() { try { await idbPut(LIB_META_KEY, LIB.meta); } catch (e) { /* bộ nhớ đầy: bỏ qua, chỉ là tiện ích */ } }
// tìm không dấu: "nhay" khớp "Nhảy", "do" khớp "Đỏ"
function libNorm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd'); }
// mọi thứ của 1 tab: {id, tab, name, sub, thumb()/icon, use(pt)}
async function libList(tab) {
  if (tab === 'char') return (await charLib()).map(e => ({ id: 'char:' + e.id, tab, name: e.name, sub: e.n + ' mảnh', thumb: () => libBlobUrl(e.thumb), use: pt => libUseChar(e, pt) }));
  if (tab === 'part') return (await plList()).map(e => ({ id: 'part:' + e.id, tab, name: e.name, sub: (PL_GROUPS.find(G => G.g === e.g) || {}).name || '', thumb: () => plUrl(e), use: pt => libUsePart(e, pt) }));
  if (tab === 'asset') {
    const L = [];
    for (const [cat, C] of Object.entries(ASSET_CATS)) for (const [key, it] of Object.entries(C.items)) {
      const id = `asset:${cat}:${key}`;
      L.push({ id, tab, name: it[0], sub: C.name, thumb: () => libCanvasUrl(id, () => assetRender(cat, key, 144 / Math.max(C.w, C.h), { ...assetOpt, flip: false, t: 0 })), use: pt => libUseAsset(cat, key, pt) });
    }
    L.push(...igLibItems(tab));   // 📊 Đồ hoạ thông tin (infographics.js)
    return L;
  }
  if (tab === 'scene') return Object.keys(SCENES).map(k => {
    const id = 'scene:' + k;
    return { id, tab, name: SCENES[k][0], sub: 'Nền vẽ sẵn', wide: true, thumb: () => libCanvasUrl(id, () => { const c = makeCanvas(160, Math.round(160 * H / W)); drawScene(c.getContext('2d'), k, c.width, c.height); return c; }), use: () => libUseScene(k) };
  });
  if (tab === 'motion') return [...myMoLoad().map(m => ({ id: 'motion:' + m.id, tab, name: m.name, sub: m.frames.length + ' frame', icon: '⭐', use: pt => libUseMotion(m, pt) })),
    ...mxLibItems(tab)];   // 🎬 Thư viện chuyển động (motion-lib.js)
  if (tab === 'sym') return symLoad().map(m => ({ id: 'sym:' + m.id, tab, name: m.name, sub: m.n + ' frame', icon: '🎬', use: pt => libUseSym(m, pt) }));
  return [];
}
function libBlobUrl(b) { if (!b) return ''; let u = LIB.urls.get(b); if (!u) { u = URL.createObjectURL(b); LIB.urls.set(b, u); } return u; }
function libCanvasUrl(id, make) { let u = LIB.thumbs.get(id); if (!u) { const c = make(); u = c.toDataURL(); c.width = 0; LIB.thumbs.set(id, u); } return u; }
async function libAll() { const out = []; for (const [t] of LIB_TABS) out.push(...await libList(t)); return out; }

/* --- dùng 1 thứ: giống chạm trong kho cũ; pt = chỗ thả trên khung (toạ độ khung) hoặc null khi chạm --- */
function libCharAt(pt) {
  if (!pt || !S.pp || !S.pp.parts.length) return null;
  const hit = ppHit(pt, ppPoseFor(curFrame()), true); return hit ? { hit, rid: ppCharOf(hit) || hit.id } : null;
}
function libSelRoot() { const s = S.pp && ppPart(ppSel); return s ? (ppCharOf(s) || s.id) : null; }
// dời cả layer cho giữa khung của nó tới pt, ở mọi frame (để layer mới không nhảy chỗ ở frame sau)
function libMoveTo(rid, pt) {
  const f = curFrame(), b = rid && ppBoxOf(f, rid); if (!b || !pt) return;
  const c = mApply(b.M, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), dx = pt.x - c.x, dy = pt.y - c.y;
  for (const g of S.frames) { const q = ppQ(g, rid); q.dx = (q.dx || 0) + dx; q.dy = (q.dy || 0) + dy; }
  ppRetween(); scheduleSave(); requestRender();
}
async function libUseChar(e, pt) {
  if (ppSetup) { toast('Đang cắt nhân vật — xong bước cắt rồi mở kho'); return false; }
  if (!await charLibAdd(e.id)) return false;
  const rid = libSelRoot(); if (pt) libMoveTo(rid, pt);
  await ppAskNew(rid); return true;
}
async function libUsePart(e, pt) {
  const at = libCharAt(pt); if (at) ppSel = at.rid;
  if (!S.pp || !ppPart(ppSel)) { toast('Chạm chọn nhân vật trước (hoặc kéo thẻ thả lên nhân vật)'); return false; }
  await plApply(e.id, 'one'); return true;
}
async function libUseAsset(cat, key, pt) {
  const C = ASSET_CATS[cat];
  if (C.anim) { assetToFrameAnim(cat, key); return true; }
  if (cat === 'prop') return prLibUse(key, pt);   // 🗡 thả lên nhân vật = cầm (props.js)
  const at = libCharAt(pt);
  if (at) { ppSel = at.hit.id; await assetToPart(cat, [key]); return true; }
  if (!pt && S.tool === 'puppet' && S.pp && ppPart(ppSel)) { await assetToPart(cat, [key]); return true; }   // như kho cũ: có mảnh đang chọn thì gắn vào mảnh
  return !!await assetToLayer(cat, key, pt);
}
async function libUseScene(k) { await applyScene(k, false); return true; }
async function libUseMotion(m, pt) {
  const at = libCharAt(pt); if (at) ppSel = at.rid;
  if (!S.pp || !S.pp.parts.length) { toast('Cần nhân vật ghép trước'); return false; }
  myMoSync(); $('#myMoSel').value = m.id; await myMoApply(); return true;
}
async function libUseSym(m, pt) {
  const at = libCharAt(pt); if (at) ppSel = at.rid;
  const rid = lgSelRoot(); if (!rid || !S.pp) { toast('Chạm chọn 1 layer nhân vật/ảnh trước (hoặc kéo thẻ thả lên nó)'); return false; }
  symApply(m, rid, S.cur); return true;
}
async function libUse(it, pt) {
  if (playing) stopPlay();
  LIB.keep = true; let ok = false;
  try { ok = await it.use(pt); } finally { LIB.keep = false; }
  if (!ok) return false;
  const M = await libMeta(); M.recent = [it.id, ...M.recent.filter(x => x !== it.id)].slice(0, LIB_RECENT_MAX); await libMetaPut();
  if (S.lyrOpen && S.sideTab === 'kho') libSync();
  return true;
}
async function libFavToggle(id) {
  const M = await libMeta(); M.fav = M.fav.includes(id) ? M.fav.filter(x => x !== id) : [id, ...M.fav]; await libMetaPut(); libSync();
}

/* --- vẽ tab Kho --- */
function libCard(it, M, row) {
  const th = it.thumb ? it.thumb() : '', fav = M.fav.includes(it.id), tabIc = (LIB_TABS.find(t => t[0] === it.tab) || [])[1] || '';
  return `<div class="libCard${it.wide ? ' wide' : ''}${row ? ' small' : ''}" data-id="${sdEsc(it.id)}">` +
    `<button class="libUse" title="${sdEsc(it.name)} — chạm: dùng · kéo thả vào khung: đặt đúng chỗ">${th ? `<img alt="" draggable="false" src="${sdEsc(th)}">` : `<b>${it.icon || tabIc}</b>`}</button>` +
    `<span class="libName">${LIB.q || LIB.fav || row ? tabIc + ' ' : ''}${sdEsc(it.name)}${it.sub && !row ? `<small>${sdEsc(it.sub)}</small>` : ''}</span>` +
    (row ? '' : `<button class="libFav${fav ? ' on' : ''}" data-fav="${sdEsc(it.id)}" title="${fav ? 'Bỏ yêu thích' : 'Thêm vào ⭐ yêu thích'}" aria-label="Yêu thích">${fav ? '★' : '☆'}</button>`) + '</div>';
}
async function libSync() {
  const seq = ++LIB.seq, M = await libMeta(), q = libNorm(LIB.q.trim());
  const all = q || LIB.fav || M.recent.length ? await libAll() : null;
  const list = q || LIB.fav ? all.filter(it => (!q || libNorm(it.name + ' ' + it.sub).includes(q)) && (!LIB.fav || M.fav.includes(it.id))) : await libList(LIB.tab);
  if (seq !== LIB.seq) return;   // đã có lần vẽ mới hơn
  LIB.items = new Map((all || list).map(it => [it.id, it])); list.forEach(it => LIB.items.set(it.id, it));
  $('#libTabs').innerHTML = LIB_TABS.map(([t, ic, name]) => `<button class="chip small${t === LIB.tab && !q && !LIB.fav ? ' on' : ''}" data-libtab="${t}" role="tab">${ic} ${name}</button>`).join('');
  const fb = $('#libFavOnly'); fb.classList.toggle('on', LIB.fav); fb.textContent = LIB.fav ? '★' : '☆';
  const rec = !q && !LIB.fav ? M.recent.map(id => all.find(it => it.id === id)).filter(Boolean).slice(0, 8) : [];
  $('#libRecent').hidden = !rec.length; $('#libRecentRow').innerHTML = rec.map(it => libCard(it, M, true)).join('');
  const T = LIB_TABS.find(t => t[0] === LIB.tab);
  $('#libHead').textContent = q ? `🔍 ${list.length} kết quả cho "${LIB.q.trim()}"` : LIB.fav ? `⭐ Yêu thích (${list.length})` : `${T[1]} ${T[2]} (${list.length})`;
  $('#libGrid').innerHTML = list.length ? list.map(it => libCard(it, M)).join('') : `<p class="libEmpty">${q ? 'Không thấy. Thử từ khác, gõ không dấu cũng được.' : LIB.fav ? 'Chưa có gì. Chạm ☆ trên một thẻ để thêm vào yêu thích.' : LIB_EMPTY[LIB.tab]}</p>`;
  document.querySelectorAll('#sdKho [data-libt]').forEach(b => { b.hidden = !!(q || LIB.fav) || b.dataset.libt !== LIB.tab; });
}
var LIB_EMPTY = {
  char: 'Chưa có nhân vật nào. Chọn một nhân vật ghép rồi mở Kho nhân vật đầy đủ → 💾 Lưu.',
  part: 'Chưa có bộ phận nào. Mở Kho bộ phận đầy đủ → ＋ Ảnh, hoặc 💾 Lưu mảnh đang chọn.',
  asset: '', scene: '',
  motion: 'Chưa có chuyển động nào. Làm các frame cho nhân vật rồi bấm ＋ Lưu ở hàng ⭐ Chuyển động của tôi (bảng Ghép).',
  sym: 'Chưa có symbol nào. Làm chuyển động cho 1 layer rồi bấm ⭐ Lưu symbol trên Dòng layer.'
};

/* --- chạm / kéo thả thẻ --- */
function libDropPoint(cx, cy) {
  const el = document.elementFromPoint(cx, cy); if (!el || el !== view) return null;
  const r = view.getBoundingClientRect(), p = scrToDoc((cx - r.left) * DPR, (cy - r.top) * DPR);
  return { x: clamp(p.x, 0, W), y: clamp(p.y, 0, H) };
}
function libDragEnd(e, cancel) {
  const d = LIB.drag; if (!d) return; LIB.drag = null;
  if (d.ghost) d.ghost.remove(); document.body.classList.remove('libDragging');
  if (cancel) return;
  const it = LIB.items.get(d.id); if (!it) return;
  if (!d.moved) { libUse(it, null); return; }
  const pt = libDropPoint(e.clientX, e.clientY);
  if (pt) libUse(it, pt); else toast('Thả vào khung vẽ để đặt');
}
function libWire() {
  const pane = $('#sdKho');
  $('#libQ').addEventListener('input', e => { LIB.q = e.target.value; libSync(); });
  $('#libFavOnly').addEventListener('click', () => { LIB.fav = !LIB.fav; libSync(); });
  $('#libTabs').addEventListener('click', e => { const b = e.target.closest('[data-libtab]'); if (!b) return; LIB.tab = b.dataset.libtab; LIB.fav = false; LIB.q = ''; $('#libQ').value = ''; libSync(); });
  pane.addEventListener('click', e => {
    const b = e.target.closest('[data-fav]'); if (b) { libFavToggle(b.dataset.fav); return; }
    const u = e.target.closest('.libUse'); if (u && e.detail === 0) { const it = LIB.items.get(u.closest('.libCard').dataset.id); if (it) libUse(it, null); }   // bàn phím (Enter/Space)
  });
  pane.addEventListener('pointerdown', e => {
    const b = e.target.closest('.libUse'); if (!b || e.button > 0) return;
    const card = b.closest('.libCard'); LIB.drag = { id: card.dataset.id, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, pid: e.pointerId, src: b };
  });
  window.addEventListener('pointermove', e => {
    const d = LIB.drag; if (!d || e.pointerId !== d.pid) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) return;
      d.moved = true; const g = d.src.cloneNode(true); g.className = 'libGhost'; g.removeAttribute('title'); document.body.append(g); d.ghost = g;
      document.body.classList.add('libDragging');
    }
    d.ghost.style.transform = `translate(${e.clientX - 40}px,${e.clientY - 40}px)`;
  });
  window.addEventListener('pointerup', e => { if (LIB.drag && e.pointerId === LIB.drag.pid) libDragEnd(e); });
  window.addEventListener('pointercancel', e => { if (LIB.drag && e.pointerId === LIB.drag.pid) libDragEnd(e, true); });
  pane.addEventListener('dragstart', e => e.preventDefault());
}
libWire();
