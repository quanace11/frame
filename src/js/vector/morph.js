/* ===== 🔀 Biến hình nét (1 nét ở frame A chuyển mượt thành 1 nét ở frame B) =====
   Sửa nét: chọn đúng 1 nét → 🔀 Biến thành… (`mfBegin`) → app sang frame sau, thanh `#mfBar` nhắc chạm nét đích ở frame sau
   frame A (vecStart gọi `mfTap` trước mọi việc khác) → hộp thoại: số frame giữa 2–12, xem thử chạy lặp, Tạo.
   `mfMorph(sa, sb, t)`: lấy mẫu lại 2 nét về cùng N điểm theo độ dài (`ibResample`), nét kín (đầu ≈ cuối) thì xoay điểm bắt đầu
   + chọn chiều cho khớp nhất, nét hở thì đảo chiều nếu 2 đầu chéo nhau; nội suy vị trí, độ dày, độ đậm và màu (`ibLerpCol`).
   Tạo (`mfMake`): N frame mới chèn ngay TRƯỚC frame B, mỗi frame = `frameCopyOf(frame ngay trước B)` với nét A thay bằng nét
   biến hình (giữ id nét A để ✨ Vẽ giữa sau này vẫn ghép được), `insertFrames` = 1 bước undo. Bản 1: 1 nét ↔ 1 nét. */
let MF = null;   // { fid: source frame id, sid: stroke id }
function mfBegin() {
  const sel = selStrokes();
  if (sel.length !== 1) { toast(sel.length ? 'Bản này biến 1 nét thành 1 nét: chỉ chọn 1 nét thôi' : 'Chọn 1 nét trước (chạm vào nét)', 2600); return; }
  const f = curFrame(); MF = { fid: f.id, sid: sel[0].id };
  mfBarShow();
  if (S.cur + 1 < S.frames.length) selectFrame(S.cur + 1);
  else toast('Chưa có frame sau: thêm 1 frame, vẽ nét đích rồi chạm vào nó', 3200);
}
function mfCancel() { MF = null; const b = $('#mfBar'); if (b) b.remove(); }
function mfBarShow() {
  let b = $('#mfBar'); if (b) b.remove();
  b = document.createElement('div'); b.id = 'mfBar';
  b.innerHTML = '<span>🔀 Sang frame đích (sau frame có nét gốc) rồi <b>chạm nét đích</b></span><button class="chip small" id="mfCancel">Huỷ</button>';
  document.body.append(b); b.querySelector('#mfCancel').addEventListener('click', mfCancel);
}
// called first in vecStart: while picking, a tap on a stroke of a later frame = the target
function mfTap(p, f) {
  if (!MF) return false;
  const ia = S.frames.findIndex(g => g.id === MF.fid), ib = S.cur;
  if (ia < 0) { mfCancel(); return false; }
  const sa = (S.frames[ia].vec || []).find(s => s.id === MF.sid); if (!sa) { toast('Nét gốc không còn nữa'); mfCancel(); return true; }
  if (ib <= ia) { toast(`Frame đích phải nằm sau frame ${ia + 1} (frame có nét gốc)`, 2600); return true; }
  const hit = hitStroke(f.vec, p, 16 * DPR / vs);
  if (!hit) { toast('Chạm đúng vào nét đích (lớp Nét)', 2000); return true; }
  mfCancel(); mfDialog(ia, sa, ib, hit);
  return true;
}
/* ---------- the shape in between ---------- */
const mfClosed = pts => pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < Math.max(4, 0.02 * Math.hypot(W, H));
// point pairs of 2 strokes: { A, B } with the same number of points, matched start + direction
function mfMatch(sa, sb) {
  const ca = mfClosed(sa.pts), cb = mfClosed(sb.pts), n = Math.max(sa.pts.length, sb.pts.length, ca || cb ? 64 : 24);
  const A = ibResample(sa.pts, n); let B = ibResample(sb.pts, n);
  const cost = Q => { let s = 0; for (let k = 0; k < n; k++) s += Math.hypot(A[k].x - Q[k].x, A[k].y - Q[k].y); return s; };
  if (ca && cb) {
    // compare the shapes centred, so a far away target still picks the right start point
    const cen = P => { let x = 0, y = 0; for (const q of P) { x += q.x; y += q.y; } return { x: x / P.length, y: y / P.length }; }, a0 = cen(A), b0 = cen(B);
    const L = B.slice(0, n - 1); let best = null;
    for (const dir of [1, -1]) for (let o = 0; o < n - 1; o++) {
      let s = 0; for (let k = 0; k < n - 1; k += 2) { const q = L[((dir > 0 ? k : n - 1 - k) + o + (n - 1)) % (n - 1)]; s += Math.hypot(A[k].x - a0.x - (q.x - b0.x), A[k].y - a0.y - (q.y - b0.y)); }
      if (!best || s < best.s) best = { s, dir, o };
    }
    const Q = []; for (let k = 0; k < n - 1; k++) Q.push(L[((best.dir > 0 ? k : n - 1 - k) + best.o + (n - 1)) % (n - 1)]);
    Q.push(Q[0]); B = Q;
  } else { const R = B.slice().reverse(); if (cost(R) < cost(B)) B = R; }
  return { A, B };
}
function mfMorph(sa, sb, t, M) {
  M = M || mfMatch(sa, sb); const { A, B } = M;
  const st = { id: sa.id, c: ibLerpCol(sa.c, sb.c, t), w: sa.w + (sb.w - sa.w) * t, pts: A.map((q, k) => ({ x: q.x + (B[k].x - q.x) * t, y: q.y + (B[k].y - q.y) * t })) };
  if (sa.a != null || sb.a != null) st.a = (sa.a ?? 1) + ((sb.a ?? 1) - (sa.a ?? 1)) * t;
  return st;
}
/* ---------- dialog + make ---------- */
let mfN = 6;
async function mfDialog(ia, sa, ib, sb) {
  const A = S.frames[ia], base = S.frames[ib - 1]; await ensureLoaded(A); await ensureLoaded(base);
  const M = mfMatch(sa, sb), k = 300 / Math.max(W, H), cw = Math.round(W * k), ch = Math.round(H * k);
  let raf = 0, ok = false;
  await modal({ title: '🔀 Biến hình nét', html: `<p class="lbl">Nét ở frame ${ia + 1} biến dần thành nét ở frame ${ib + 1}. Các frame giữa được chèn ngay trước frame ${ib + 1}.</p>
<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><canvas id="mfCv" width="${cw}" height="${ch}" style="border-radius:10px;background:#fff;width:${cw}px;height:${ch}px"></canvas>
<div style="display:flex;flex-direction:column;gap:8px"><span class="lbl">Số frame giữa</span><div style="display:flex;gap:4px;flex-wrap:wrap;max-width:260px">${[2, 3, 4, 6, 8, 10, 12].map(v => `<button class="chip small${v === mfN ? ' on' : ''}" data-mfn="${v}">${v}</button>`).join('')}</div><span class="lbl" id="mfInfo"></span></div></div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '🔀 Tạo', primary: true, action: () => { ok = true; } }],
    onOpen: ov => {
      const cv = ov.querySelector('#mfCv'), x = cv.getContext('2d'), t0 = performance.now();
      const info = () => { ov.querySelector('#mfInfo').textContent = `${mfN} frame mới · ${((mfN + 1) * base.dur / 1000).toFixed(2)} giây từ nét gốc tới nét đích`; };
      ov.querySelectorAll('[data-mfn]').forEach(b => b.addEventListener('click', () => { mfN = +b.dataset.mfn; ov.querySelectorAll('[data-mfn]').forEach(q => q.classList.toggle('on', q === b)); info(); }));
      info();
      const tick = now => {
        if (!cv.isConnected) return;
        // ping-pong preview through the real steps (n + 1 steps from A to B), each step shown for one frame's time
        const steps = mfN + 1, per = Math.max(60, base.dur), ph = Math.floor((now - t0) / per) % (steps * 2), j = ph <= steps ? ph : steps * 2 - ph, t = j / steps;
        x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch); x.setTransform(k, 0, 0, k, 0, 0);
        x.globalAlpha = 0.18; drawVec(x, [sa, sb]); x.globalAlpha = 1;
        drawVec(x, [mfMorph(sa, sb, t, M)]);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    } });
  cancelAnimationFrame(raf);
  if (ok) return mfMake(ia, sa, ib, sb, mfN);
}
async function mfMake(ia, sa, ib, sb, n) {
  if (playing) stopPlay(); commitFloating();
  n = clamp(Math.round(n), 1, 24);
  const base = S.frames[ib - 1]; await ensureLoaded(base);
  const M = mfMatch(sa, sb), added = [];
  for (let j = 1; j <= n; j++) {
    const f = frameCopyOf(base), t = j / (n + 1);
    f.vec = (f.vec || []).filter(s => s.id !== sa.id).concat([mfMorph(sa, sb, t, M)]);
    added.push(f);
  }
  await insertFrames(ib, added); loaded.push(...added);
  buildStrip(); await selectFrame(ib); scheduleSave(); updUndoBtns(); evictSoon();
  toast(`🔀 Đã chèn ${n} frame biến hình (frame ${ib + 1}–${ib + n}) — bấm ▶ Phát để xem`, 2600);
  return added;
}
document.getElementById('vecMorph').addEventListener('click', mfBegin);
document.addEventListener('keydown', e => { if (MF && e.key === 'Escape') mfCancel(); });
