/* ===== ⌨ Phím tắt: bảng phím tắt (?) + phím cho các thao tác hay dùng =====
 *  SC_LIST = mọi phím tắt (cả phím cũ ở toolbar.js / animate-tools.js), chỉ để hiện trong bảng scDialog.
 *  Phím mới xử lý ở scKey bên dưới; phím cũ vẫn nằm ở chỗ cũ. Thêm phím mới: thêm 1 dòng vào SC_LIST + 1 nhánh trong scKey. */
const SC_LIST = [
  ['🎞 Frame & phát', [
    [', ←', 'Frame trước'], ['. →', 'Frame sau'], ['Home / End', 'Frame đầu / frame cuối'],
    ['Shift+← / Shift+→', 'Keyframe trước / sau (của layer đang chọn)'],
    ['Space / Enter', 'Phát / dừng'], ['D (F6)', 'Nhân bản frame'], ['N (F7)', '+ Frame trống'],
    ['Shift+Delete', 'Xoá frame đang xem'], ['F5 / Shift+F5', 'Giữ thêm / bớt 1 khung'],
    ['S', '☑ Chọn nhiều frame (bật / tắt)'], ['O', 'Onion skin (bật / tắt)'],
    ['M', '🏷 Thêm / sửa mốc ở frame này'], ['Shift+M', 'Nhảy tới mốc sau']]],
  ['✏️ Vẽ', [
    ['B', 'Bút'], ['E', 'Tẩy'], ['G', 'Đổ màu'], ['I', '💧 Dò màu'], ['L', 'Chọn vùng'], ['V', 'Sửa nét'],
    ['[ / ]', 'Cỡ bút / cỡ tẩy nhỏ hơn / to hơn'],
    ['1 2 3 4', 'Lớp Nét / Nhân vật / Màu / Nền'],
    ['Ctrl+C / Ctrl+V', 'Chép / dán hình đang nổi'], ['Enter / Esc', 'Xong / huỷ hình đang nổi'],
    ['Delete', 'Xoá nét vector đang chọn']]],
  ['🧍 Nhân vật ghép (layer)', [
    ['P', 'Công cụ Ghép'], ['X', '⬚ Cả nhóm (dời, phóng to, xoay cả nhân vật)'], ['J', '🦴 Tạo dáng (xoay quanh khớp)'],
    ['K', '🔑 Keyframe / tự chuyển ở frame này'], ['Q', '⇄ Gập: gối / khuỷu tay gập sang phía kia'],
    ['W', '🎯 Kéo tới chỗ mới (đi bộ / chạy tới)'], ['H', '🙈 Ẩn / hiện nhân vật đang chọn ở frame này'],
    ['Y', '🗂 Bảng Layer'], ['U', '🗂 Dòng layer (timeline layer × frame)'], ['A', '🎚 Dòng âm thanh']]],
  ['🔍 Màn hình', [
    ['+ / −', 'Phóng to / thu nhỏ'], ['0', 'Vừa khung'], ['Space + kéo chuột', 'Dời khung nhìn (hoặc kéo nút giữa)'], ['Con lăn', 'Phóng to tại con trỏ'], ['Chuột phải', 'Menu lệnh cho thứ đang trỏ'], ['R', 'Xoay khung 90°'], ['F', 'Chế độ tập trung'],
    ['Z', 'Vùng an toàn Shorts'], ['T', 'Chữ & FX'], ['Ctrl+S', 'Lưu ngay'], ['Ctrl+Z / Ctrl+Y', 'Hoàn tác / làm lại'], ['?', 'Bảng phím tắt này'], ['/', 'Tìm tính năng']]],
  ['🦴 Trong Xưởng ghép xương', [
    ['1 2 3 4', '✋ Ghép / 🦴 Xương / ✎ Vẽ / 🤸 Thử'], ['A', '🧍 Tự ghép thành người'], ['B', '🪄 Tự gắn xương'],
    ['Delete', 'Xoá mảnh đang chọn'], ['Esc', 'Đóng xưởng']]],
  ['👆 Cử chỉ trên tablet', [
    ['Chạm 2 ngón', 'Hoàn tác'], ['Chạm 3 ngón', 'Làm lại'], ['Chạm 4 ngón', 'Phát / dừng'],
    ['Chụm / xoay 2 ngón', 'Phóng to, dời, xoay khung'], ['Giữ 1 frame', 'Chọn nhiều frame'], ['Giữ nút Onion', 'Số frame onion, màu']]]];

function scDialog() {
  if (playing) stopPlay();
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const html = `<div class="sc-grid">${SC_LIST.map(([g, rows]) => `<div class="sc-grp"><b>${g}</b>${rows.map(([k, d]) =>
    `<div class="sc-row"><span class="sc-k">${k.split(' / ').map(x => `<kbd>${esc(x)}</kbd>`).join(' / ')}</span><span>${esc(d)}</span></div>`).join('')}</div>`).join('')}</div>
<p class="lbl">Bàn phím rời / bao da có phím cho tablet cũng dùng được. Không có bàn phím thì dùng cử chỉ ở mục 👆.</p>`;
  return modal({ title: '⌨ Phím tắt & cử chỉ', html, buttons: [{ label: 'Đóng', value: null, primary: true }], onOpen: ov => ov.querySelector('.dlg').classList.add('sc-dlg') });
}

const scHasPP = () => { if (S.pp && S.pp.parts.length) return true; toast('Chưa có nhân vật ghép'); return false; };
// keyframe before / after frame i of the selected layer (whole frame when there is no character)
function scKeyFrame(dir) {
  const rid = S.pp && S.pp.parts.length ? ppSelChar() : null;
  for (let i = S.cur + dir; i >= 0 && i < S.frames.length; i += dir) {
    const f = S.frames[i]; if (rid ? ppLayerKey(f, rid) : ppIsKey(f)) return i;
  }
  return -1;
}
function scSize(dir) {
  const v = curSize(), d = Math.max(1, Math.round(v * 0.15));
  setSize(v + dir * d); toast(`${isErasing() ? 'Cỡ tẩy' : 'Cỡ bút'}: ${curSize()}`, 900);
}
function scPpDrag(m) {
  if (!scHasPP()) return;
  if (S.tool !== 'puppet') setTool('puppet');
  const b = document.querySelector(`[data-ppd="${m}"]`); if (b) b.click();
}

function scKey(e) {
  if (typingIn(e) || e.altKey || document.querySelector('.ov') || RS || DW) return;
  const k = e.key, lk = k.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod) {
    if (lk === 's') { e.preventDefault(); clearTimeout(saveT); autoSave(); toast('Đã lưu', 900); }
    else if (lk === 'c' && floating) { e.preventDefault(); copyFloating(); }
    else if (lk === 'v' && selClip) { e.preventDefault(); pasteHere(); }
    return;
  }
  const stopP = () => { if (playing) stopPlay(); };
  if (k === '?') { e.preventDefault(); scDialog(); }
  else if (k === '[' || k === ']') { e.preventDefault(); scSize(k === ']' ? 1 : -1); }
  else if (k === 'Home') { e.preventDefault(); stopP(); selectFrame(0); }
  else if (k === 'End') { e.preventDefault(); stopP(); selectFrame(S.frames.length - 1); }
  else if (e.shiftKey && (k === 'ArrowLeft' || k === 'ArrowRight')) {
    e.preventDefault(); stopP(); const i = scKeyFrame(k === 'ArrowLeft' ? -1 : 1);
    if (i >= 0) selectFrame(i); else toast(k === 'ArrowLeft' ? 'Không còn keyframe phía trước' : 'Không còn keyframe phía sau', 1200);
  }
  else if (e.shiftKey && (k === 'Delete' || k === 'Backspace')) { e.preventDefault(); stopP(); delFrame(); }
  else if (e.shiftKey && lk === 'm') { stopP(); const L = mkList(), i = mkNear(1) >= 0 ? mkNear(1) : L.length ? L[0].i : -1; if (i >= 0) selectFrame(i); else toast('Chưa có mốc: giữ ngón tay trên thước tua để thêm', 1600); }
  else if (e.shiftKey) return;   // Shift+letter: the old toolbar keys treat it as the plain letter
  else if (k >= '1' && k <= '4') { setLayer(['vec', 'char', 'col', 'bg'][+k - 1]); toast(['Lớp Nét', 'Lớp Nhân vật', 'Lớp Màu', 'Lớp Nền'][+k - 1], 800); }
  else if (k === '=' || k === '+') { e.preventDefault(); zoomStep(1.25); }
  else if (k === '-' || k === '_') { e.preventDefault(); zoomStep(0.8); }
  else if (k === '0') { e.preventDefault(); fitView(true); }
  else if (lk === 'd') { stopP(); dupFrame(); }
  else if (lk === 'n') { stopP(); addFrame(); }
  else if (lk === 's') $('#mselBtn').click();
  else if (lk === 'm') { stopP(); mkEdit(S.cur); }
  else if (lk === 'x') scPpDrag('box');
  else if (lk === 'j') scPpDrag('bone');
  else if (lk === 'k') { if (scHasPP()) $('#ppKeyBtn').click(); }
  else if (lk === 'q') { if (scHasPP()) ppBendFlip(); }
  else if (lk === 'w') $('#walkTo').click();
  else if (lk === 'h') { if (scHasPP()) ppOffToggle(); }
  else if (lk === 'y') $('#lyrBtn').click();
  else if (lk === 'u') $('#lgBtn').click();
  else if (lk === 'a') $('#atlBtn').click();
}
document.addEventListener('keydown', scKey);

// 🦴 Xưởng ghép xương: 1–4 = chế độ, A = 🧍 Tự ghép, B = 🪄 Tự gắn xương (rsKey chặn phím của app khi xưởng đang mở)
document.addEventListener('keydown', e => {
  if (!RS || document.querySelector('.ov') || typingIn(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k >= '1' && k <= '4') rsMode(RS_MODES[+k - 1][0]);
  else if (k === 'a') rsAct('build');
  else if (k === 'b') rsAct('auto');
  else if (k === '?' || k === '/') scDialog();
}, true);
