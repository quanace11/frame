/* ===== 🖱 Chế độ máy tính (desktop.js) =====
   Cho chuột + bàn phím trên laptop (ROADMAP 45); trên tablet không đổi gì (menu chỉ mở khi lần chạm cuối là chuột, `DK.pt`).
   - Chuột phải = menu ngữ cảnh đúng thứ đang trỏ (`dkMenuAt`): mảnh nhân vật (layer) · nét vector · frame (khung vẽ trống hoặc ảnh
     frame ở dòng frame) · đoạn âm thanh trên 🎚. Mỗi mục chỉ gọi hàm có sẵn (cùng lệnh với nút / chạm giữ trên tablet).
     Menu = `.dkMenu` dưới con trỏ, đóng khi chạm ra ngoài / Esc / chọn xong. Thêm mục: 1 dòng trong hàm `dkItems…` tương ứng.
   - Kéo file thả vào cửa sổ (`dkDrop`, gọi đầu bộ thả của mailbox.js): âm thanh → hỏi Nhạc / Giọng (qua ô file có sẵn),
     video → 🎬 Thêm video, ZIP có timing.json → mở dự án; ảnh → hộp 📮 Ảnh (thêm 👻 Ảnh đồ theo, `fscImageDialog` opt.drop).
   - Giữ Space + kéo chuột (hoặc kéo bằng nút giữa) = dời khung nhìn; Space nhả ra mà không kéo = Phát như cũ (`dkSpaceDown`
     từ toolbar.js, phát lúc nhả phím). Con lăn = zoom tại con trỏ (đã có trong input.js).
   - Rê chuột lên nút: `title` có thêm phím tắt (`DK_KEYS`). */
const DK = { sp: null, pan: null, menu: null, pt: 'mouse' };
// a long press with a finger/pen also fires contextmenu on Android: that stays the tablet's own gesture (chọn nhiều…)
document.addEventListener('pointerdown', e => { DK.pt = e.pointerType || 'mouse'; }, true);
// shortcut shown in the title of buttons that don't say it yet
const DK_KEYS = [['#undoBtn', 'Ctrl+Z'], ['#redoBtn', 'Ctrl+Y'], ['#onionBtn', 'O'], ['#mselBtn', 'S'], ['#lgBtn', 'U'], ['#atlBtn', 'A'], ['#fitBtn', '0']];
function dkTitles() {
  for (const [sel, k] of DK_KEYS) {
    const el = document.querySelector(sel); if (!el) continue;
    const t = el.getAttribute('title') || el.getAttribute('aria-label') || '';
    if (!t.includes('(' + k + ')')) el.setAttribute('title', (t + ' (' + k + ')').trim());
  }
}
dkTitles();

/* ---- context menu ---- */
function dkMenuClose() { if (DK.menu) { DK.menu.remove(); DK.menu = null; } }
// items: [icon, label, fn, key?, flag?]  flag 'd' = danger, null item = divider
function dkMenuShow(x, y, title, items) {
  dkMenuClose();
  const m = document.createElement('div'); m.className = 'dkMenu'; m.setAttribute('role', 'menu');
  const h = document.createElement('div'); h.className = 'dkHd'; h.textContent = title; m.append(h);
  for (const it of items) {
    if (!it) { const hr = document.createElement('div'); hr.className = 'dkHr'; m.append(hr); continue; }
    const b = document.createElement('button'); b.className = 'dkIt' + (it[4] === 'd' ? ' danger' : ''); b.setAttribute('role', 'menuitem');
    const ic = document.createElement('span'); ic.className = 'dkIc'; ic.textContent = it[0];
    const lb = document.createElement('span'); lb.className = 'dkLb'; lb.textContent = it[1];
    const kk = document.createElement('span'); kk.className = 'dkK'; kk.textContent = it[3] || '';
    b.append(ic, lb, kk);
    b.addEventListener('click', () => { dkMenuClose(); try { it[2](); } catch (e) { toast('Không làm được: ' + e.message); } });
    m.append(b);
  }
  document.body.append(m); DK.menu = m;
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 4)) + 'px';
  m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 4)) + 'px';
  return m;
}
document.addEventListener('pointerdown', e => { if (DK.menu && !DK.menu.contains(e.target)) dkMenuClose(); }, true);
document.addEventListener('keydown', e => { if (DK.menu && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dkMenuClose(); } }, true);
window.addEventListener('resize', dkMenuClose);

function dkItemsFrame(i) {
  const go = async fn => { if (i !== S.cur) await selectFrame(i); fn(); };
  return [['⧉', 'Nhân bản frame', () => go(dupFrame), 'D'], ['＋', 'Frame trống sau frame này', () => go(addFrame), 'N'],
    ['📝', 'Ghi chú frame…', () => xnEdit(i)], ['🏷', 'Mốc ở frame này…', () => mkEdit(i), 'M'],
    ['🎞', 'Bảng thời gian…', () => xpSheet()], ['⏱', 'Thời lượng / thuộc tính', () => { if (i !== S.cur) selectFrame(i); sdOpen('props'); }],
    null, ['🗑', 'Xoá frame', () => go(delFrame), 'Shift+Del', 'd']];
}
function dkItemsLayer(rid) {
  const nm = lyrName(ppPart(rid));
  return [nm, [['⬚', 'Chọn layer này', () => lyrSelect(rid)], ['🙈', 'Ẩn / hiện ở frame này', () => { lyrSelect(rid); ppOffToggle(rid); }, 'H'],
    ['⧉', 'Chép dáng', () => { lyrSelect(rid); lgCopy(); }], ['📋', 'Dán dáng', () => { lyrSelect(rid); lgPaste(); }],
    ['🗂', 'Bảng Layer', () => { lyrSelect(rid); sdOpen('layer'); }, 'Y'], ['⚙', 'Thuộc tính', () => { lyrSelect(rid); sdOpen('props'); }]]];
}
function dkItemsStroke(st) {
  const sel = () => { if (S.tool !== 'vedit') setTool('vedit'); vsel.clear(); vsel.add(st.id); updVecBar(); requestRender(); };
  return [['✋', 'Chọn nét này', sel, 'V'], ['⚙', 'Thuộc tính nét', () => { sel(); sdOpen('props'); }], null, ['🗑', 'Xoá nét', () => { sel(); vecDelete(); }, 'Del', 'd']];
}
// what is under the mouse on the drawing area → [title, items]
function dkViewMenu(e) {
  const rect = view.getBoundingClientRect(), mx = (e.clientX - rect.left) * DPR, my = (e.clientY - rect.top) * DPR, pt = scrToDoc(mx, my), f = curFrame();
  if (S.pp && S.pp.parts.length && S.showPP !== false) {
    const p = ppHit(pt, ppPoseFor(f), true); if (p) return dkItemsLayer(ppCharOf(p));
  }
  const st = f.vec && f.vec.length ? hitStroke(f.vec, pt, 10 * DPR / vs) : null;
  if (st) return ['Nét vector', dkItemsStroke(st)];
  return [`Frame ${S.cur + 1}`, dkItemsFrame(S.cur)];
}
function dkMenuAt(e) {
  const t = e.target;
  if (t === view) { const [ti, it] = dkViewMenu(e); return dkMenuShow(e.clientX, e.clientY, ti, it); }
  const fr = t.closest && t.closest('#strip .fr');
  if (fr) { const i = S.frames.findIndex(f => f.el === fr); if (i >= 0) return dkMenuShow(e.clientX, e.clientY, `Frame ${i + 1}`, dkItemsFrame(i)); }
  if (t.id === 'atlCv') {
    const r = t.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, hit = py > ATL_RUL ? atlHit(px, py) : null;
    if (!hit || hit.o.ghost) return null;
    atlSel = hit.o.c.id; atlSync(); atlDraw();
    const click = id => () => { const b = document.getElementById(id); if (b && !b.disabled) b.click(); };
    return dkMenuShow(e.clientX, e.clientY, hit.o.c.name || 'Đoạn âm thanh', [['✂', 'Cắt ở chỗ này', () => { atl.ph = atlT(px); atlSplit(); }],
      ['⧉', 'Nhân bản', click('atlDup')], ['📍', 'Dời tới vạch đỏ', click('atlHere')], ['🔊', 'Âm lượng', click('atlVol')], null, ['🗑', 'Xoá đoạn', click('atlDel'), 'Del', 'd']]);
  }
  return null;
}
document.addEventListener('contextmenu', e => {
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
  if (DK.pt !== 'mouse' || document.querySelector('.ov')) return;   // touch long-press / a dialog is open
  const m = dkMenuAt(e); if (m) e.preventDefault();
});

/* ---- Space + drag / middle button = move the view ---- */
function dkSpaceDown() { if (!DK.sp) DK.sp = { used: false }; view.style.cursor = 'grab'; }
document.addEventListener('keyup', e => {
  if (e.key !== ' ' || !DK.sp) return;
  const used = DK.sp.used; DK.sp = null; if (!DK.pan) view.style.cursor = '';
  if (!used && !typingIn(e)) startPlay();
});
window.addEventListener('blur', () => { DK.sp = null; DK.pan = null; view.style.cursor = ''; });
view.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || !(DK.sp && e.button === 0 || e.button === 1)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (DK.sp) DK.sp.used = true;
  DK.pan = { id: e.pointerId, x: e.clientX, y: e.clientY }; view.style.cursor = 'grabbing';
  try { view.setPointerCapture(e.pointerId); } catch (_) { softFail('desktop:113', _); }
}, true);
view.addEventListener('pointermove', e => {
  const P = DK.pan; if (!P || P.id !== e.pointerId) return;
  e.stopImmediatePropagation();
  vtx += (e.clientX - P.x) * DPR; vty += (e.clientY - P.y) * DPR; P.x = e.clientX; P.y = e.clientY; requestRender();
}, true);
const dkPanEnd = e => { if (!DK.pan || DK.pan.id !== e.pointerId) return; e.stopImmediatePropagation(); DK.pan = null; view.style.cursor = DK.sp ? 'grab' : ''; };
view.addEventListener('pointerup', dkPanEnd, true); view.addEventListener('pointercancel', dkPanEnd, true);

/* ---- drop files anywhere ---- */
const dkIsAudio = f => /^audio\//.test(f.type || '') || /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus)$/i.test(f.name);
const dkIsVideo = f => /^video\//.test(f.type || '') || /\.(mp4|webm|mov|m4v|mkv)$/i.test(f.name);
const dkIsZip = f => /\.zip$/i.test(f.name) || /zip/.test(f.type || '');
// feed a file to one of the app's own hidden file inputs (same path as picking it by hand)
function dkFeed(input, file) { const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files; input.dispatchEvent(new Event('change')); }
async function dkAudio(file) {
  const v = await modal({ title: '🎵 Thêm âm thanh', html: `<p class="lbl" style="margin-top:0">${escHtml(file.name.slice(0, 60))}</p><p class="hint">Thêm vào 🎚 Dòng âm thanh, bắt đầu ở frame ${S.cur + 1}.</p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '🗣 Giọng', value: 'voice' }, { label: '🎵 Nhạc', value: 'music', primary: true }] });
  if (v) dkFeed($(v === 'voice' ? '#voiceFile' : '#musicFile'), file);
  return true;
}
async function dkZipIsProject(file) { try { const z = await readZip(file); return !!z.get('timing.json'); } catch (e) { return false; } }
// true = handled here; false = let the old drop handler (📥 nhiều lớp, 📮 ảnh / nhân vật) take it
async function dkDrop(files) {
  if (files.length !== 1) return false;
  const f = files[0];
  if (dkIsAudio(f)) return dkAudio(f);
  if (dkIsVideo(f)) { if (playing) stopPlay(); await vidAddChoose(f); return true; }
  if (dkIsZip(f) && await dkZipIsProject(f)) { if (playing) stopPlay(); await importZip(f); return true; }
  return false;
}
