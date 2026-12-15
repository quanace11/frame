/* ===== 💾 Kiểu của tôi: lưu thiết lập chữ / camera / hiệu ứng / chuyển cảnh để dùng lại (ROADMAP 61) =====
   One shared mechanism: MS_GROUPS[g] = {tab, name, grab() → data | null (+ why), apply(data) → message | null}.
   msSave(g, name, data) / msList(g) / msRemove(g, id) / msRename(g, id, name); stored per device in IndexedDB `my-styles`
   = {text: [{id, n, d, t}], cam: [...], look: [...], trans: [...]} (dùng chung mọi dự án, đi theo ☁ qua machine-sync.js — như ⭐ Font riêng).
   UI: one row `.msRow[data-msg=g]` in each tab of Chữ & FX (index.html): tiles of saved styles + ＋ Lưu kiểu này.
   Tap = apply, hold / right-click = đổi tên / xoá (msManage). Applying goes through the normal edit paths:
   chữ = the selected text's whole run (txRun) or the next new text (msTextNext in fxAddText); camera = fxEdit (1 undo step);
   hiệu ứng = the look keys on lkIdx() frames; chuyển cảnh = f[trKey()]; the last two = undo tự động (scheduleSave).
   tests/test_kieu_cua_toi.py ===== */
const MS_KEY = 'my-styles', MS = { data: { text: [], cam: [], look: [], trans: [] }, ready: null, next: null };
const MS_TXT_SKIP = new Set(['id', 'str', 'x', 'y', 'gag', 'sub', 'ta', 'tp', 'w', 'h']);
const MS_LOOK = ['sl', 'flt', 'bgs', 'ghost', 'pt'];
const msTextSel = () => (curFrame().texts || []).find(x => x.id === fxSel) || null;
const MS_GROUPS = {
  text: { tab: 'text', name: 'Chữ', ic: '🔤',
    grab: () => { const t = msTextSel(); if (!t) return { why: 'Chọn 1 chữ trên khung trước (chạm vào chữ)' }; const d = {}; for (const [k, v] of Object.entries(t)) if (!MS_TXT_SKIP.has(k) && v != null) d[k] = jcopy(v); return { d }; },
    label: d => d.style || 'chữ',
    apply: d => {
      const t = msTextSel();
      if (!t) { MS.next = jcopy(d); return 'Chữ thêm sau sẽ dùng kiểu này'; }
      const [a, b] = txRun(S.cur, t.id);
      for (let k = a; k <= b; k++) { const g = S.frames[k]; g.texts = (g.texts || []).map(x => x.id === t.id ? { ...x, ...jcopy(d) } : x); g.ver++; g.playKey = ''; }
      scheduleSave(); return b > a ? `Đã áp cho chữ ở ${b - a + 1} frame` : 'Đã áp cho chữ đang chọn';
    } },
  cam: { tab: 'cam', name: 'Camera', ic: '🎥',
    grab: () => { const c = curFrame().cam; if (!c) return { why: 'Frame này chưa có key camera: đặt camera trước rồi lưu' }; const d = { z: c.z || 1, tr: c.tr || 'cut' }; for (const k of ['d', 'e', 'hit', 'hh', 'k']) if (c[k] != null) d[k] = jcopy(c[k]); if (c.s) d.sz = c.s.z || 1; return { d }; },
    label: d => `${(d.z || 1).toFixed(1)}×${d.tr === 'smooth' ? ' 〰' : ''}`,
    apply: d => {
      const now = camEdit(S.cur);
      fxEdit(f => {
        const c = { ...camClamp({ z: d.z, x: now.x, y: now.y }), tr: d.tr };
        for (const k of ['d', 'e', 'hit', 'hh', 'k']) if (d[k] != null) c[k] = jcopy(d[k]);
        if (d.sz && d.tr === 'smooth') c.s = camClamp({ z: d.sz, x: now.x, y: now.y });
        f.cam = c;
      });
      return 'Đã đặt camera ở frame ' + (S.cur + 1) + ' (giữ chỗ đang nhìn)';
    } },
  look: { tab: 'look', name: 'Hiệu ứng', ic: '🌈',
    grab: () => { const f = curFrame(), d = {}; for (const k of MS_LOOK) if (f[k] != null) d[k] = jcopy(f[k]); return Object.keys(d).length ? { d } : { why: 'Frame này chưa có hiệu ứng (đường tốc độ, màu phim, nền chạy, bóng mờ, hạt)' }; },
    label: d => Object.keys(d).map(k => ({ sl: '💨', flt: '🎨', bgs: '🏃', ghost: '👻', pt: '🌧' }[k])).join(''),
    apply: d => {
      const idx = lkIdx();
      for (const i of idx) { const f = S.frames[i]; for (const k of MS_LOOK) { if (d[k] != null) f[k] = jcopy(d[k]); else delete f[k]; } f.ver++; f.playKey = ''; queueThumbFor(f); }
      S.frames.forEach(f => { f.playKey = ''; });
      scheduleSave(); return `Đã áp cho ${idx.length} frame`;
    } },
  trans: { tab: 'trans', name: 'Chuyển cảnh', ic: '🎞',
    grab: () => { const x = curFrame()[trKey()]; return x && TR_KINDS[x.k] ? { d: jcopy(x) } : { why: 'Chỗ nối này chưa có chuyển cảnh' }; },
    label: d => (TR_KINDS[d.k] || {}).ic || '🎞',
    apply: d => { if (!TR_KINDS[d.k]) return null; curFrame()[trKey()] = jcopy(d); scheduleSave(); return 'Đã đặt chuyển cảnh ' + TR_KINDS[d.k].label; } }
};
async function msLoad() {
  try { const v = await idbGet(MS_KEY); if (v && typeof v === 'object') for (const g of Object.keys(MS_GROUPS)) MS.data[g] = Array.isArray(v[g]) ? v[g] : []; } catch (e) { /* first run */ }
  msSyncAll();
}
const msList = g => MS.data[g] || [];
async function msStore() { try { await idbPut(MS_KEY, jcopy(MS.data)); msyChanged(); } catch (e) { toast('Không lưu được kiểu (bộ nhớ máy đầy?)', 2500); } }
async function msSave(g, name, d) { const e = { id: newId(), n: String(name || '').slice(0, 30) || MS_GROUPS[g].name, d: jcopy(d), t: Date.now() }; MS.data[g] = [...msList(g), e]; await msStore(); msSync(g); return e; }
async function msRemove(g, id) { MS.data[g] = msList(g).filter(e => e.id !== id); await msStore(); msSync(g); }
async function msRename(g, id, name) { MS.data[g] = msList(g).map(e => e.id === id ? { ...e, n: String(name).slice(0, 30) || e.n } : e); await msStore(); msSync(g); }
function msApply(g, id) {
  const e = msList(g).find(x => x.id === id); if (!e) return null;
  const msg = MS_GROUPS[g].apply(e.d); fxSyncBar(); requestRender(); if (msg) toast('💾 ' + e.n + ': ' + msg, 2000); return msg;
}
// the next new text takes the chosen "Kiểu của tôi" once (fxAddText)
function msTextNext() { const d = MS.next; MS.next = null; return d || {}; }
async function msAdd(g) {
  const G = MS_GROUPS[g], r = G.grab(); if (!r || !r.d) { toast('⚠ ' + (r && r.why || 'Chưa có gì để lưu'), 2600); return; }
  let name = `${G.name} ${msList(g).length + 1}`;
  const v = await modal({ title: `💾 Lưu kiểu ${G.name.toLowerCase()}`, html: `<p class="lbl">Đặt tên để lần sau chạm là dùng lại (mọi dự án trên máy này).</p><input id="msName" class="rpIn" style="width:100%;min-height:42px;padding:6px 10px;border-radius:10px" value="${escHtml(name)}">`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '💾 Lưu', value: 'ok', primary: true, action: () => { name = document.getElementById('msName').value.trim() || name; } }],
    onOpen: ov => { const i = ov.querySelector('#msName'); setTimeout(() => { i.focus(); i.select(); }, 50); i.addEventListener('keydown', e => { if (e.key === 'Enter') ov.querySelector('.btns .primary, .btns button:last-child').click(); }); } });
  if (v !== 'ok') return;
  await msSave(g, name, r.d); toast(`💾 Đã lưu "${name}"`, 1600);
}
async function msManage(g, id) {
  const e = msList(g).find(x => x.id === id); if (!e) return;
  let name = e.n;
  const v = await modal({ title: '💾 ' + e.n, html: `<p class="lbl">Đổi tên hoặc xoá kiểu này.</p><input id="msName" style="width:100%;min-height:42px;padding:6px 10px;border-radius:10px" value="${escHtml(e.n)}">`,
    buttons: [{ label: '🗑 Xoá', value: 'del' }, { label: 'Huỷ', value: null }, { label: '✓ Đổi tên', value: 'ren', primary: true, action: () => { name = document.getElementById('msName').value.trim() || e.n; } }] });
  if (v === 'del') { await msRemove(g, id); toast('Đã xoá kiểu ' + e.n, 1600); } else if (v === 'ren') await msRename(g, id, name);
}
function msSync(g) {
  document.querySelectorAll(`.msRow[data-msg="${g}"]`).forEach(row => {
    const G = MS_GROUPS[g], list = msList(g);
    row.innerHTML = `<span class="lbl" title="Thiết lập đã lưu, dùng chung mọi dự án trên máy này. Chạm = áp · giữ = đổi tên / xoá"><b>💾 Kiểu của tôi:</b></span>` +
      list.map(e => `<button class="chip small msTile" data-msid="${e.id}" title="Chạm = áp · giữ = đổi tên / xoá">${escHtml(G.label(e.d) || '')} ${escHtml(e.n)}</button>`).join('') +
      `<button class="chip small msAdd" title="Lưu thiết lập ${G.name.toLowerCase()} đang dùng thành 1 ô">＋ Lưu kiểu này</button>`;
    row.querySelector('.msAdd').addEventListener('click', () => { void msAdd(g); });
    row.querySelectorAll('[data-msid]').forEach(b => {
      let tm = 0, held = false; const id = b.dataset.msid;
      b.addEventListener('pointerdown', () => { held = false; clearTimeout(tm); tm = setTimeout(() => { held = true; void msManage(g, id); }, 600); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => clearTimeout(tm)));
      b.addEventListener('contextmenu', ev => { ev.preventDefault(); clearTimeout(tm); held = true; void msManage(g, id); });
      b.addEventListener('click', () => { if (held) { held = false; return; } msApply(g, id); });
    });
  });
}
function msSyncAll() { for (const g of Object.keys(MS_GROUPS)) msSync(g); }
MS.ready = Promise.resolve().then(msLoad);   // after the whole script has loaded (persistence.js comes later)
