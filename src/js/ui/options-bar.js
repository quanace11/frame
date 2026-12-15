/* ===== Thanh tuỳ chọn (giao diện 3/5): chỉ hiện tuỳ chọn của công cụ đang chọn, phần còn lại trong "Thêm…" ===== */
// #top[data-ctx] chọn nhóm nút hiện (CSS cuối app.css). Ngữ cảnh lấy từ công cụ + ✎ Vẽ lại mảnh (bút/tẩy/đổ màu của mảnh ghép
// dùng chung Cỡ / Độ đậm / Màu của thanh này). Hàm chỉ đọc S + DOM nên gọi lúc nạp cũng được.
function optCtx() {
  const t = S.tool;
  if (t === 'puppet') {
    let pp = null; try { pp = ppPaint; } catch (e) { pp = null; }   // part-paint.js chưa nạp
    return pp === 'brush' || pp === 'erase' ? 'ppd' : pp === 'fill' || pp === 'pick' ? 'ppf' : 'pp';
  }
  return t === 'shape' ? 'shape' : t === 'brush' ? 'draw' : t === 'eraser' ? 'erase' : t === 'fill' || t === 'pick' ? 'fill'
    : t === 'lasso' || t === 'vedit' || t === 'fx' ? t : 'other';
}
// nút trong "Thêm…" theo ngữ cảnh (nút thật được dời vào hộp rồi trả về #moreHold khi đóng, như 🖼 Nền ▾)
const OPT_MORE = { draw: ['symBtn', 'aidBtn', 'snapBtn', 'pressBtn'], erase: ['symBtn', 'aidBtn', 'pressBtn'], vedit: ['pressBtn'], ppd: ['pressBtn'] };
const OPT_ALWAYS = ['wizBtn'];
function optSync() {
  const top = document.getElementById('top'); if (!top) return;
  const c = optCtx(); if (top.dataset.ctx !== c) { top.dataset.ctx = c; if (popEl && popEl.classList.contains('morePop')) closePop(); }
}
function optMoreIds() { return [...(OPT_MORE[optCtx()] || []), ...OPT_ALWAYS]; }
// chữ giải thích bên cạnh nút: phần sau dấu ':' của title (phần trước thường lặp lại tên nút)
function optDesc(b) { const t = b.title || '', k = t.indexOf(':'); const d = (k > 0 ? t.slice(k + 1) : t).trim(); return d.charAt(0).toUpperCase() + d.slice(1); }
function optMorePop() {
  const btn = $('#moreBtn');
  if (popEl && popEl._anchor === btn) { closePop(); return; }
  const hold = $('#moreHold'), ids = optMoreIds();
  const rows = ids.map(id => { const b = $('#' + id); return `<div class="more-row" data-k="${id}"><span>${optDesc(b)}</span></div>`; }).join('');
  const d = openPop(btn, `<div class="more-h">Thêm tuỳ chọn</div>${rows}`, 'morePop');
  d.querySelectorAll('.more-row').forEach(r => r.prepend($('#' + r.dataset.k)));
  d._onClose = () => d.querySelectorAll('.more-row > button').forEach(b => hold.append(b));
  // bật/tắt (Đối xứng, Hút nét, Lực nhấn) để hộp mở cho thấy trạng thái mới; mở hộp khác (Làm nhanh) thì đóng
  d.addEventListener('click', e => { const b = e.target.closest('.more-row > button'); if (b && OPT_ALWAYS.includes(b.id)) setTimeout(closePop, 0); });
}
$('#moreBtn').addEventListener('click', optMorePop);
optSync();
