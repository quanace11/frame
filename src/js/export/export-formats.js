/* ===== 📤 Xuất thêm định dạng: MP4 · GIF · Chuỗi PNG trong hộp 🎬 Xuất video =====
   Hàng "Định dạng" ở đầu hộp thoại `exportVideoAsk` (logo.js gọi `xfRowHtml`/`xfWire`, rồi `xfRun` khi bấm nút chính).
   GIF: cỡ chiều ngang 480/720, fps 10/12/15 hoặc "Theo frame" (thời lượng thật của từng frame, như 🖼 Xuất GIF cũ),
   ước tính dung lượng = mã hoá thử frame đang xem ở cỡ đã chọn × số ảnh. Lấy mẫu phim đều theo 1/fps giây và vẽ bằng
   đúng hàm của xuất video (`renderFinalFrame` → `drawFrameFx`: chữ động, camera, hạt, logo…); ảnh giống hệt ảnh trước
   được gộp thành 1 ảnh dài hơn. Bộ mã hoá = `gifEncoder` (bảng 256 màu + LZW, transitions.js). Chuỗi PNG = `exportPngSeq`.
   Mọi bước dài dùng `xfProgress` có nút Huỷ: huỷ thì dừng ở ảnh kế tiếp, không giao file, app không treo.
   🫥 WebM nền trong suốt = định dạng `webma` (alpha-video.js, MediaRecorder; máy làm mất alpha thì báo).
   🎞 Lottie .json = định dạng `lottie` (lottie.js, nét vector thành layer hình theo thời gian frame). */
const XF_FMTS = { mp4: '🎬 MP4', gif: '🎞 GIF', png: '🗂 Chuỗi PNG' };
const XF_FPS = { 10: '10', 12: '12', 15: '15', 0: 'Theo frame' };
SETTINGS_KEYS.push('xfOpt'); S.xfOpt = { fmt: 'mp4', gw: 480, fps: 12 };
// progress dialog with a Huỷ button: .stopped turns true when tapped
function xfProgress(text) {
  const ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'xfProg';
  ov.innerHTML = '<div class="dlg" style="max-width:360px;text-align:center"><h3>Đang xử lý…</h3><div class="body"></div><div class="btns"><button class="btn" id="xfStop">Huỷ</button></div></div>';
  const b = ov.querySelector('.body'), st = { stopped: false };
  b.textContent = text; document.body.append(ov);
  ov.querySelector('#xfStop').addEventListener('click', () => { st.stopped = true; b.textContent = 'Đang dừng…'; });
  return Object.assign(st, { set: t => { if (!st.stopped) b.textContent = t; }, close: () => ov.remove() });
}
// the film times (seconds) of the GIF pictures and their frame index
function xfTimes(fps) { const [a, b] = xsIdx(), T = frameStartTimes(); return xfTimesAll(fps).filter(x => x.i >= a && x.i <= b && x.t >= T[a] - 1e-6); }   // ✂ range.js
function xfTimesAll(fps) {
  const T = frameStartTimes(), n = S.frames.length, end = T[n], out = [];
  if (!fps) {   // the frames' own timing; inside a transition / moving text / camera move a frame is split into small steps
    const wins = [...trList(T), ...txWins(T), ...camWins(T)];
    for (let i = 0; i < n; i++) {
      const a = T[i], b = T[i + 1], pts = new Set([a]);
      for (const x of wins) { const u0 = Math.max(a, x.t0), u1 = Math.min(b, x.t1); if (u1 <= u0) continue; for (let u = u0; u < u1 - 1e-4; u += x.step || 0.05) pts.add(+u.toFixed(4)); if (u1 < b - 1e-4) pts.add(+u1.toFixed(4)); }
      const arr = [...pts].sort((p, q) => p - q).filter((u, k, l) => k === 0 || u - l[k - 1] > 0.009);
      arr.forEach((u, k) => out.push({ i, t: u, d: (k + 1 < arr.length ? arr[k + 1] : b) - u }));
    }
    return out;
  }
  const step = 1 / fps; let i = 0;
  for (let k = 0; k * step < end - 1e-6; k++) {
    const t = k * step; while (i < n - 1 && T[i + 1] <= t + 1e-6) i++;
    out.push({ i, t, d: Math.min(step, end - t) });
  }
  return out;
}
const xfSize = gw => { const k = Math.min(1, gw / W); return [Math.round(W * k) & ~1, Math.round(H * k) & ~1]; };
function xfEstText(bytes, count, secs) {
  const mb = bytes / 1e6;
  return `≈ ${mb < 1 ? Math.max(1, Math.round(bytes / 1e3)) + ' KB' : (mb < 10 ? mb.toFixed(1) : Math.round(mb)) + ' MB'} · ${count} ảnh · ${secs.toFixed(1)} giây` + (mb > 15 ? ' · hơi nặng, thử cỡ 480 hoặc fps thấp hơn' : '');
}
// estimate: encode the current frame once at the chosen size, × pictures (pictures that repeat cost almost nothing)
let xfEstSeq = 0;
async function xfEstimate(o) {
  const my = ++xfEstSeq, [w, h] = xfSize(o.gw), times = xfTimes(o.fps), [s0, s1] = xsSpan(), secs = s1 - s0;
  const big = makeCanvas(), base = makeCanvas(), small = makeCanvas(w, h), sx = small.getContext('2d', { willReadFrequently: true });
  try {
    await fontsReady(); await renderFinalFrame(big.getContext('2d'), S.cur, base, 0, false);
    if (my !== xfEstSeq) return null;
    sx.imageSmoothingQuality = 'high'; sx.drawImage(big, 0, 0, w, h);
    const enc = gifEncoder(w, h); enc.add(sx.getImageData(0, 0, w, h).data, 10); const one = enc.finish().size;
    // a still frame shown for several pictures is merged: count distinct frames, at least the frame count of the film
    const distinct = new Set(times.map(x => x.i)).size, moving = S.frames.some(f => f.pt || f.cam || (f.texts || []).some(t => t.an || t.lp || t.ao) || f.shake || f.tr || f.tre);
    const count = moving ? times.length : Math.max(distinct, Math.min(times.length, distinct * 2));
    return xfEstText(one * count * 0.95, times.length, secs);
  } finally { big.width = base.width = small.width = 0; }
}
function xfRowHtml() {
  const o = S.xfOpt, ch = (attr, obj, cur) => Object.entries(obj).map(([k, v]) => `<button class="chip small${String(k) === String(cur) ? ' on' : ''}" data-${attr}="${k}">${v}</button>`).join('');
  return `<div class="mrow" id="xfRow" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="lbl"><b>Định dạng</b></span>${ch('xff', XF_FMTS, o.fmt)}</div>
    <div class="mrow" id="xfGifRow" style="display:${o.fmt === 'gif' ? 'flex' : 'none'};gap:6px;flex-wrap:wrap;align-items:center"><span class="lbl">Cỡ ngang</span>${ch('xfw', { 480: '480', 720: '720' }, o.gw)}<span class="lbl" style="margin-left:6px">Khung/giây</span>${ch('xfr', XF_FPS, o.fps)}</div>
    ${spRowHtml()}${svRowHtml()}${lotRowHtml()}<p class="lbl" id="xfNote" style="margin:0">${xfNote(o.fmt)}</p>${xsRowHtml()}${xrRowHtml()}${vqRowHtml()}`;
}
function xfNote(fmt) {
  if (fmt === 'sprite') return spNote();   // 🧩 sprite.js
  if (fmt === 'webma') return xaNote();   // 🫥 alpha-video.js
  if (fmt === 'svg') return svNote();   // 🔷 svg-export.js
  if (fmt === 'lottie') return lotNote();   // 🎞 lottie.js
  return fmt === 'gif' ? '<span id="xfEst">Đang ước tính dung lượng…</span> · GIF không có tiếng, lặp mãi.'
    : fmt === 'png' ? `Mỗi frame 1 ảnh PNG ${W}×${H}, gói trong ZIP, kèm thoi-luong.txt. Không có tiếng.` : 'Video MP4 có tiếng, đăng Shorts được ngay.';
}
const XF_BTN = { mp4: '🎬 Xuất video', gif: '🎞 Xuất GIF', png: '🗂 Xuất PNG' };
// wire the row inside the export dialog (ov = the dialog)
function xfWire(ov) {
  const row = ov.querySelector('#xfRow'); if (!row) return;
  const upd = () => {
    const o = S.xfOpt;
    ov.querySelectorAll('[data-xff]').forEach(b => b.classList.toggle('on', b.dataset.xff === o.fmt));
    ov.querySelectorAll('[data-xfw]').forEach(b => b.classList.toggle('on', +b.dataset.xfw === o.gw));
    ov.querySelectorAll('[data-xfr]').forEach(b => b.classList.toggle('on', +b.dataset.xfr === o.fps));
    ov.querySelector('#xfGifRow').style.display = o.fmt === 'gif' ? 'flex' : 'none';
    const sp = ov.querySelector('#spRow'); if (sp) sp.style.display = o.fmt === 'sprite' ? 'flex' : 'none';
    ov.querySelector('#xfNote').innerHTML = xfNote(o.fmt);
    const pb = ov.querySelector('.btns .btn.primary'); if (pb) pb.textContent = XF_BTN[o.fmt];
    const xr = ov.querySelector('#xrRow'); if (xr) xr.style.display = o.fmt === 'mp4' ? 'flex' : 'none';   // 📐 aspect.js
    ov.dispatchEvent(new Event('xf-fmt'));
    if (o.fmt === 'gif') xfEstimate(o).then(t => { const e = ov.querySelector('#xfEst'); if (t && e) e.textContent = t; }).catch(e => console.warn(e));
  };
  const set = (k, v) => { S.xfOpt = { ...S.xfOpt, [k]: v }; saveSettings(); upd(); };
  ov.querySelectorAll('[data-xff]').forEach(b => b.addEventListener('click', () => set('fmt', b.dataset.xff)));
  ov.querySelectorAll('[data-xfw]').forEach(b => b.addEventListener('click', () => set('gw', +b.dataset.xfw)));
  ov.querySelectorAll('[data-xfr]').forEach(b => b.addEventListener('click', () => set('fps', +b.dataset.xfr)));
  upd(); xrWire(ov); xsWire(ov); spWire(ov); svWire(ov); lotWire(ov); vqWire(ov);
}
// the main button of the export dialog was tapped
async function xfRun() { return xsRun(xfRun0); }   // ✂ the chosen part only (range.js)
async function xfRun0() {
  const o = S.xfOpt;
  if (o.fmt === 'sprite') return spExport();   // 🧩 sprite.js
  if (o.fmt === 'webma') return xaExport();   // 🫥 alpha-video.js
  if (o.fmt === 'svg') return svExport();   // 🔷 svg-export.js
  if (o.fmt === 'lottie') return lotExport();   // 🎞 lottie.js
  if (o.fmt === 'gif') { await fontsReady(); return xfGif(o.gw, o.fps); }
  if (o.fmt === 'png') { await fontsReady(); return exportPngSeq(); }
  const ars = xrOpt().ars; if (ars.length > 1 || ars[0] !== 'src') return xrQueue(ars);   // 📐 several ratios / another ratio
  return exportVideo();
}
// GIF at a fixed fps (or the frames' own timing when fps = 0); returns the blob (also delivered), null when stopped
async function xfGif(gw, fps, deliver = true) {
  if (exportBusy) return null; exportBusy = true;
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating();
  const [w, h] = xfSize(gw), times = xfTimes(fps), big = makeCanvas(), bctx = big.getContext('2d'), base = makeCanvas();
  const small = makeCanvas(w, h), sx = small.getContext('2d', { willReadFrequently: true }), enc = gifEncoder(w, h);
  const pm = xfProgress('Đang tạo GIF…'), T = frameStartTimes(), withTr = S.frames.some(f => f.tr || f.tre), ts = trSrcCache(false);
  let pend = null, pendD = 0, pics = 0;
  const same = (a, b) => { if (a.length !== b.length) return false; for (let k = 0; k < a.length; k += 4) if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]) return false; return true; };
  try {
    for (let k = 0; k < times.length; k++) {
      if (pm.stopped) { toast('Đã huỷ tạo GIF', 1800); return null; }
      const { i, t, d } = times[k];
      if (k % 2 === 0) { pm.set(`Đang tạo GIF ${k + 1}/${times.length}…`); await new Promise(r => setTimeout(r, 0)); }
      if (withTr) await ts.prep(t, T);
      await renderFinalFrame(bctx, i, base, t - T[i], true);   // true: not trSkip (that also freezes moving text)
      sx.imageSmoothingQuality = 'high'; sx.drawImage(big, 0, 0, w, h);
      const data = sx.getImageData(0, 0, w, h).data;
      if (pend && same(pend, data)) pendD += d;   // nothing moved: show the last picture longer
      else { if (pend) { enc.add(pend, pendD * 100); pics++; } pend = data; pendD = d; }
      if (k + 1 < times.length && times[k + 1].i !== i) evictSoon();
    }
    if (pend) { enc.add(pend, pendD * 100); pics++; }
    if (pm.stopped) { toast('Đã huỷ tạo GIF', 1800); return null; }
    const blob = enc.finish(); pm.close();
    if (deliver) await deliverFile(blob, `frame-studio-${stamp()}.gif`);
    toast(`GIF ${w}×${h} · ${pics} ảnh · ${(blob.size / 1e6).toFixed(1)} MB`, 3000);
    return blob;
  } catch (e) { console.error(e); toast('Không tạo được GIF: ' + e.message, 4000); return null; }
  finally { pm.close(); ts.done(); big.width = base.width = small.width = 0; exportBusy = false; }
}
