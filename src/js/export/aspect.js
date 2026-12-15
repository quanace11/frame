/* ===== 📐 Một dự án, nhiều tỉ lệ + hàng đợi xuất (tính năng 23) =====
   Dự án giữ nguyên W×H. Trong hộp 🎬 Xuất video (MP4) có hàng "📐 Tỉ lệ": Gốc · 9:16 · 4:5 · 1:1 · 16:9 (bỏ tỉ lệ trùng gốc), tích
   nhiều cái = xuất lần lượt (`xrQueue`, 1 cửa sổ tiến độ có từng file + Huỷ, xong thì mỗi file 1 nút 💾 Lưu).
   Tỉ lệ khác gốc: ✂ Cắt (khung cắt kéo được trên ảnh xem trước, chỗ cắt nhớ theo tỉ lệ `S.xfOpt.arPos[key] = {x, y}` 0..1) hoặc
   🌫 Nền mờ (cả khung vừa vào giữa, 2 bên là chính hình đó phóng to + làm mờ bằng thu nhỏ rồi phóng lại, vì `ctx.filter` không chạy
   trên iPad). Chỉ đổi phép vẽ ở bước ra khung xuất: `XR` = tỉ lệ đang xuất, `xrOut()` = cỡ file, `xrDraw(ctx, fn)` vẽ khung đầy đủ
   vào canvas tạm rồi `xrCompose` (dùng trong ⚡ Xuất nhanh và quay thường). Cạnh ngắn của file = cạnh ngắn của dự án.
   ✂ Cắt mà chữ (hoặc vùng an toàn) nằm ngoài khung cắt thì cảnh báo ngay dưới ảnh xem trước (`xrTextWarn`). ===== */
const XR_RATIOS = { src: null, 916: [9, 16, '9:16 Shorts'], 45: [4, 5, '4:5'], 11: [1, 1, '1:1'], 169: [16, 9, '16:9 YouTube'] };
const XR_MODES = { crop: '✂ Cắt bớt', blur: '🌫 Nền mờ 2 bên' };
let XR = null;
const xrOpt = () => {
  const o = S.xfOpt || {}, ks = xrKeys(), a = Array.isArray(o.ars) ? ks.filter(k => o.ars.includes(k)) : [];   // a ratio equal to this project's = Gốc
  return { ars: a.length ? a : ['src'], arMode: o.arMode || 'crop', arPos: o.arPos || {} };
};
const xrSame = k => { const r = XR_RATIOS[k]; return !r || Math.abs(r[0] / r[1] - W / H) < 0.01; };
// the ratio buttons for this project: Gốc + the others that differ from it
const xrKeys = () => ['src', '916', '45', '11', '169'].filter(k => k === 'src' || !xrSame(k));
const xrLabel = k => k === 'src' ? `Gốc ${W}×${H}` : XR_RATIOS[k][2];
function xrDims(k) {
  if (!k || xrSame(k)) return [W & ~1, H & ~1];
  const [a, b] = XR_RATIOS[k], s = Math.min(W, H), ar = a / b;
  return ar >= 1 ? [Math.round(s * ar) & ~1, s & ~1] : [s & ~1, Math.round(s / ar) & ~1];
}
const xrOut = () => xrDims(XR);
// the part of the full frame that is kept when cropping (largest box of that ratio, centred at the chosen spot)
function xrCropRect(k, pos) {
  const [a, b] = XR_RATIOS[k], ar = a / b; let w = W, h = W / ar; if (h > H) { h = H; w = H * ar; }
  const p = pos || xrOpt().arPos[k] || { x: 0.5, y: 0.5 };
  return { x: clamp(p.x * W - w / 2, 0, W - w), y: clamp(p.y * H - h / 2, 0, H - h), w, h };
}
let xrFull = null, xrTiny = null;
// draw one finished frame (full W×H picture `full`) into ctx at the size of ratio k
function xrCompose(ctx, full, k = XR) {
  const [w, h] = xrDims(k);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (!k || xrSame(k)) ctx.drawImage(full, 0, 0, w, h);
  else if (xrOpt().arMode === 'blur') {
    const tw = Math.max(8, Math.round(w / 24)), th = Math.max(8, Math.round(h / 24));
    if (!xrTiny || xrTiny.width !== tw || xrTiny.height !== th) xrTiny = makeCanvas(tw, th);
    const tx = xrTiny.getContext('2d'), kc = Math.max(tw / W, th / H);   // cover, very small → soft when scaled up again
    tx.drawImage(full, (tw - W * kc) / 2, (th - H * kc) / 2, W * kc, H * kc);
    ctx.drawImage(xrTiny, 0, 0, w, h); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, 0, w, h);
    const kf = Math.min(w / W, h / H); ctx.drawImage(full, (w - W * kf) / 2, (h - H * kf) / 2, W * kf, H * kf);
  } else { const r = xrCropRect(k); ctx.drawImage(full, r.x, r.y, r.w, r.h, 0, 0, w, h); }
  ctx.restore();
}
// exporters draw with this: same ratio = straight into ctx, otherwise through a full-size picture
function xrDraw(ctx, fn) {
  if (!XR || xrSame(XR)) { fn(ctx); return; }
  if (!xrFull || xrFull.width !== W || xrFull.height !== H) xrFull = makeCanvas(W, H);
  const fx = xrFull.getContext('2d'); fx.setTransform(1, 0, 0, 1, 0, 0); if (XA) fx.clearRect(0, 0, W, H); else { fx.fillStyle = '#fff'; fx.fillRect(0, 0, W, H); }
  fn(fx); xrCompose(ctx, xrFull, XR);
}
// frames whose text sticks out of the crop box (centre of the text when its drawn box is unknown)
function xrTextWarn(k) {
  if (!k || xrSame(k) || xrOpt().arMode !== 'crop') return [];
  const r = xrCropRect(k), out = [];
  S.frames.forEach((f, i) => {
    if ((f.texts || []).some(t => { const b = fxBoxes.get(t.id), hw = b ? b.w / 2 : 0, hh = b ? b.h / 2 : 0, x = b ? b.x : t.x, y = b ? b.y : t.y; return x - hw < r.x - 1 || x + hw > r.x + r.w + 1 || y - hh < r.y - 1 || y + hh > r.y + r.h + 1; })) out.push(i + 1);
  });
  return out;
}
/* --- the 📐 row + preview inside the export dialog (export-formats.js calls these) --- */
function xrRowHtml() {
  const o = xrOpt();
  return `<div class="mrow xrRow" id="xrRow"><span class="lbl"><b>📐 Tỉ lệ</b></span>${xrKeys().map(k => `<button class="chip small${o.ars.includes(k) ? ' on' : ''}" data-xra="${k}" aria-pressed="${o.ars.includes(k)}">${o.ars.includes(k) ? '☑' : '☐'} ${xrLabel(k)}</button>`).join('')}</div>
    <div id="xrMore" class="xrMore"><div class="mrow" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="lbl">Tỉ lệ khác gốc</span>${Object.entries(XR_MODES).map(([k, v]) => `<button class="chip small${o.arMode === k ? ' on' : ''}" data-xrm="${k}">${v}</button>`).join('')}</div>
    <div class="xrPrevs" id="xrPrevs"></div><p class="lbl" id="xrWarn" style="margin:0"></p></div>`;
}
// small previews of each chosen ratio (other than the original); crop mode: drag the bright box to choose what is kept
async function xrWire(ov) {
  const row = ov.querySelector('#xrRow'); if (!row) return;
  const big = makeCanvas(), base = makeCanvas();
  try { await fontsReady(); await renderFinalFrame(big.getContext('2d'), S.cur, base, 0, false); } catch (e) { console.warn(e); }
  base.width = 0;
  const set = (k, v) => { S.xfOpt = { ...S.xfOpt, [k]: v }; saveSettings(); };
  const draw = () => {
    const o = xrOpt(), others = o.ars.filter(k => !xrSame(k)), box = ov.querySelector('#xrPrevs'), more = ov.querySelector('#xrMore');
    more.hidden = !others.length || S.xfOpt.fmt !== 'mp4';
    box.innerHTML = others.map(k => `<figure class="xrFig"><canvas data-xrp="${k}"></canvas><figcaption class="lbl">${XR_RATIOS[k][2]} · ${xrDims(k).join('×')}</figcaption></figure>`).join('');
    const warn = [];
    for (const k of others) {
      const cv = box.querySelector(`[data-xrp="${k}"]`), [w, h] = xrDims(k), ph = 150, sc = ph / Math.max(h, w * 0.75);
      if (o.arMode === 'crop') {   // the whole frame, dimmed outside the box that is kept
        const s2 = ph / H; cv.width = Math.round(W * s2); cv.height = ph; const x = cv.getContext('2d'); x.drawImage(big, 0, 0, cv.width, cv.height);
        const r = xrCropRect(k); x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.rect(0, 0, cv.width, cv.height); x.rect(r.x * s2, r.y * s2, r.w * s2, r.h * s2); x.fill('evenodd');
        x.strokeStyle = '#ffb21e'; x.lineWidth = 2; x.strokeRect(r.x * s2 + 1, r.y * s2 + 1, r.w * s2 - 2, r.h * s2 - 2);
        cv.style.cursor = 'grab'; cv.style.touchAction = 'none';
        cv.onpointerdown = e => {
          cv.setPointerCapture(e.pointerId); const rc = cv.getBoundingClientRect();
          const mv = ev => { const p = { ...o.arPos }; p[k] = { x: clamp((ev.clientX - rc.left) / rc.width, 0, 1), y: clamp((ev.clientY - rc.top) / rc.height, 0, 1) }; set('arPos', p); draw(); };
          mv(e); cv.onpointermove = mv; cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = null; };
        };
        const tw = xrTextWarn(k); if (tw.length) warn.push(`⚠ ${XR_RATIOS[k][2]}: chữ bị cắt ở frame ${tw.slice(0, 6).join(', ')}${tw.length > 6 ? '…' : ''}`);
      } else { cv.width = Math.round(w * sc); cv.height = Math.round(h * sc); const t = makeCanvas(w, h); xrCompose(t.getContext('2d'), big, k); cv.getContext('2d').drawImage(t, 0, 0, cv.width, cv.height); t.width = 0; }
    }
    ov.querySelector('#xrWarn').textContent = warn.length ? warn.join(' · ') + ' (kéo khung vàng để dời chỗ cắt, hoặc chọn 🌫 Nền mờ)' : others.length > 0 && o.arMode === 'crop' ? 'Kéo khung vàng để chọn phần giữ lại.' : '';
    const pb = ov.querySelector('.btns .btn.primary'); if (pb && S.xfOpt.fmt === 'mp4') pb.textContent = o.ars.length > 1 ? `🎬 Xuất ${o.ars.length} video` : '🎬 Xuất video';
  };
  row.querySelectorAll('[data-xra]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.xra, o = xrOpt(); let a = o.ars.includes(k) ? o.ars.filter(x => x !== k) : [...o.ars, k]; if (!a.length) a = [k];
    a = xrKeys().filter(x => a.includes(x)); set('ars', a);
    row.querySelectorAll('[data-xra]').forEach(c => { const on = a.includes(c.dataset.xra); c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); c.textContent = (on ? '☑ ' : '☐ ') + xrLabel(c.dataset.xra); });
    draw();
  }));
  ov.querySelectorAll('[data-xrm]').forEach(b => b.addEventListener('click', () => { set('arMode', b.dataset.xrm); ov.querySelectorAll('[data-xrm]').forEach(c => c.classList.toggle('on', c === b)); draw(); }));
  ov.addEventListener('xf-fmt', draw);
  draw();
  new MutationObserver((m, ob) => { if (!ov.isConnected) { big.width = 0; ob.disconnect(); } }).observe(document.body, { childList: true });
}
/* --- the queue: the chosen ratios one after another --- */
async function xrQueue(keys) {
  const ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'xrProg';
  ov.innerHTML = `<div class="dlg" style="max-width:420px"><h3>Đang xuất ${keys.length} video…</h3><div class="body"><div class="xrList">${keys.map(k => `<div class="xrItem" data-xri="${k}"><span class="xrName">${xrLabel(k)}</span><span class="xrSt lbl">Chờ</span><div class="xrBar"><i></i></div></div>`).join('')}</div></div><div class="btns"><button class="btn" id="xrStop">Huỷ</button></div></div>`;
  document.body.append(ov);
  let stop = false; ov.querySelector('#xrStop').addEventListener('click', () => { stop = true; ov.querySelector('#xrStop').textContent = 'Đang dừng…'; });
  const done = [], total = frameStartTimes()[S.frames.length] || 1;
  try {
    for (const k of keys) {
      if (stop) break;
      const it = ov.querySelector(`[data-xri="${k}"]`), st = it.querySelector('.xrSt'), bar = it.querySelector('i');
      it.classList.add('now'); st.textContent = 'Đang xuất…';
      const msg = t => { st.textContent = t; const m = /([\d.]+)\s*\/\s*([\d.]+)/.exec(t); if (m) bar.style.width = Math.min(100, +m[1] / Math.max(0.01, +m[2]) * 100) + '%'; };
      XR = k === 'src' ? null : k;
      let r = null;
      try { r = await exportVideo({ msg, isCancelled: () => stop }); } catch (e) { console.error(e); st.textContent = '❌ Lỗi: ' + e.message; it.classList.remove('now'); continue; }
      finally { XR = null; }
      it.classList.remove('now');
      if (!r) { st.textContent = stop ? 'Đã huỷ' : '❌ Không xuất được'; continue; }
      bar.style.width = '100%'; st.textContent = `✓ ${(r.blob.size / 1048576).toFixed(1)} MB`; done.push({ k, ...r });
    }
  } finally { XR = null; ov.remove(); }
  if (!done.length) { toast(stop ? 'Đã huỷ xuất video' : 'Không xuất được video nào', 2500); return done; }
  const name = (S.projName || 'video').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'video', tag = k => k === 'src' ? '' : '-' + XR_RATIOS[k][2].split(' ')[0].replace(':', 'x');
  await modal({ title: `${done.length} video đã xong 🎉`, html: `<p class="lbl">${total.toFixed(1)} giây mỗi video. Bấm 💾 để lưu từng file.</p><div class="xrList">${done.map((d, n) => `<div class="xrItem"><span class="xrName">${xrLabel(d.k)}</span><span class="lbl">${xrDims(d.k === 'src' ? null : d.k).join('×')} · ${(d.blob.size / 1048576).toFixed(1)} MB · ${d.ext.toUpperCase()}</span><button class="chip small on" data-xrs="${n}">💾 Lưu</button></div>`).join('')}</div>`,
    onOpen: m => m.querySelectorAll('[data-xrs]').forEach(b => b.addEventListener('click', async () => { const d = done[+b.dataset.xrs]; await deliverFile(d.blob, `${name}${tag(d.k)}-${stamp()}.${d.ext}`); b.textContent = '✓ Đã lưu'; })),
    buttons: [{ label: 'Đóng', value: null, primary: true }] });
  return done;
}
