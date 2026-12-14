/* ===== 📐 Một dự án, nhiều tỉ lệ + hàng đợi xuất. In the 🎬 Xuất video box (logo.js → arRowHtml/arWire), MP4 only: tick 9:16 · 1:1 ·
   16:9 (several = a queue, one file after another, each with its progress + Huỷ, then one box to 💾 save each file).
   The project's W/H never change: the film is drawn at W×H as always (drawFrameFx into a full-size canvas), then arCompose puts it
   into the output picture: a crop window of the new ratio (as big as fits, its centre S.arOpt.cx/cy dragged on the preview) or, with
   "Lấp 2 bên bằng nền mờ", the whole frame fitted in the middle over a blurred, darker copy of itself (blur = shrink + grow, no
   ctx.filter for iPad). The 🏷 logo is drawn on the output picture (not the full one) so it stays in its corner. Output size: the
   short side = the project's short side (1080). Texts (fxBoxes) that stick out of the crop window → warning with the frame numbers. ===== */
const AR_KINDS = { '9:16': [9, 16], '1:1': [1, 1], '16:9': [16, 9] };
SETTINGS_KEYS.push('arOpt'); S.arOpt = { sel: [], cx: 0.5, cy: 0.5, blur: false };
const AR = { cur: null, tiny: null, cols: { '9:16': '#ffb21e', '1:1': '#5be37d', '16:9': '#4aa3ff' } };
const arIsNative = k => { const r = AR_KINDS[k]; return !r || Math.abs(r[0] / r[1] - W / H) < 0.01; };
const arNative = () => Object.keys(AR_KINDS).find(arIsNative) || null;
// the ratios to export: the ticked ones, or the project's own
function arSel() { const s = (S.arOpt.sel || []).filter(k => AR_KINDS[k]); return s.length ? s : [arNative() || 'gốc']; }
const arQueueNeeded = () => { const s = arSel(); return s.length > 1 || !arIsNative(s[0]); };
function arOutSize(k) {
  if (arIsNative(k)) return [W & ~1, H & ~1];
  const [a, b] = AR_KINDS[k], s = Math.min(W, H);
  return a >= b ? [Math.round(s * a / b) & ~1, s & ~1] : [s & ~1, Math.round(s * b / a) & ~1];
}
// the crop window (frame units) of ratio k: as big as fits, centred on the dragged point
function arCrop(k) {
  const [a, b] = AR_KINDS[k], r = a / b; let cw = W, ch = W / r; if (ch > H) { ch = H; cw = H * r; }
  return { x: clamp(S.arOpt.cx * W - cw / 2, 0, W - cw), y: clamp(S.arOpt.cy * H - ch / 2, 0, H - ch), w: cw, h: ch };
}
// full film picture (W×H) → the output picture of AR.cur (w×h)
function arCompose(ox, full, w, h) {
  ox.save(); ox.setTransform(1, 0, 0, 1, 0, 0); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high';
  if (S.arOpt.blur) {
    const kc = Math.max(w / W, h / H), tw = Math.max(8, Math.round(w / 32)), th = Math.max(8, Math.round(h / 32));
    if (!AR.tiny || AR.tiny.width !== tw || AR.tiny.height !== th) AR.tiny = makeCanvas(tw, th);
    const tx = AR.tiny.getContext('2d'), s = tw / w; tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = 'high';
    tx.drawImage(full, (w - W * kc) / 2 * s, (h - H * kc) / 2 * s, W * kc * s, H * kc * s);
    ox.drawImage(AR.tiny, 0, 0, w, h); ox.fillStyle = 'rgba(0,0,0,.28)'; ox.fillRect(0, 0, w, h);
    const k = Math.min(w / W, h / H); ox.drawImage(full, (w - W * k) / 2, (h - H * k) / 2, W * k, H * k);
  } else { const c = arCrop(AR.cur); ox.drawImage(full, c.x, c.y, c.w, c.h, 0, 0, w, h); }
  ox.restore();
  if (vxLogo.on) { const W0 = W, H0 = H; W = w; H = h; try { drawLogo(ox); } finally { W = W0; H = H0; } }   // logo in the output's corner
}
// texts that stick out of the crop window of k (frame numbers, 1-based)
function arTextsCut(k) {
  if (S.arOpt.blur || arIsNative(k)) return [];
  const c = arCrop(k), sc = makeCanvas(2, 2).getContext('2d'), out = [];
  S.frames.forEach((f, i) => {
    if (!f.texts || !f.texts.length) return; drawTexts(sc, f, null);
    if (f.texts.some(t => { const b = fxBoxes.get(t.id); return b && (b.x - b.w / 2 < c.x - 4 || b.x + b.w / 2 > c.x + c.w + 4 || b.y - b.h / 2 < c.y - 4 || b.y + b.h / 2 > c.y + c.h + 4); })) out.push(i + 1);
  });
  return out;
}
function arRowHtml() {
  const o = S.arOpt, sel = new Set(o.sel && o.sel.length ? o.sel : [arNative()]);
  return `<div id="arBox" style="display:${S.xfOpt.fmt === 'mp4' ? 'flex' : 'none'};flex-direction:column;gap:6px;width:100%">
    <div class="mrow" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="lbl"><b>📐 Tỉ lệ</b></span>${Object.keys(AR_KINDS).map(k => `<button class="chip small${sel.has(k) ? ' on' : ''}" data-ark="${k}">${k}${arIsNative(k) ? ' (gốc)' : ''}</button>`).join('')}</div>
    <div id="arMore" style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap">
      <canvas id="arPv" width="10" height="10" style="border-radius:8px;touch-action:none;cursor:move;background:#000"></canvas>
      <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:160px">
        <label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:42px"><input type="checkbox" id="arBlur"${o.blur ? ' checked' : ''}> Lấp 2 bên bằng nền mờ (không cắt hình)</label>
        <p class="lbl" id="arNote" style="margin:0;font-size:12px"></p></div></div></div>`;
}
function arWire(ov) {
  const box = ov.querySelector('#arBox'); if (!box) return;
  const pv = box.querySelector('#arPv'), more = box.querySelector('#arMore'), note = box.querySelector('#arNote'); let pic = null;
  const ks = () => S.arOpt.sel && S.arOpt.sel.length ? S.arOpt.sel : [arNative()];
  const draw = () => {
    const other = ks().filter(k => !arIsNative(k)); more.style.display = other.length ? 'flex' : 'none'; if (!other.length) return;
    const ph = 220, pw = Math.round(ph * W / H), k = pw / W; pv.width = pw * 2; pv.height = ph * 2; pv.style.width = pw + 'px'; pv.style.height = ph + 'px';
    const x = pv.getContext('2d'); x.setTransform(2, 0, 0, 2, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, pw, ph); if (pic) x.drawImage(pic, 0, 0, pw, ph);
    if (!S.arOpt.blur) {
      x.fillStyle = 'rgba(0,0,0,.45)'; const c0 = arCrop(other[0]); x.beginPath(); x.rect(0, 0, pw, ph); x.rect(c0.x * k, c0.y * k, c0.w * k, c0.h * k); x.fill('evenodd');
      other.forEach((kk, n) => { const c = arCrop(kk); x.lineWidth = 2; x.strokeStyle = AR.cols[kk]; x.strokeRect(c.x * k + 1, c.y * k + 1, c.w * k - 2, c.h * k - 2); x.fillStyle = AR.cols[kk]; x.font = 'bold 11px system-ui'; x.fillText(kk, c.x * k + 4, n ? (c.y + c.h) * k - 5 : c.y * k + 13); });   // 2nd label at the bottom so they don't overlap
    }
    const cut = other.map(kk => [kk, arTextsCut(kk)]).filter(([, l]) => l.length);
    note.innerHTML = (S.arOpt.blur ? 'Cả khung hình nằm giữa, 2 bên là nền mờ.' : 'Kéo trên hình để chọn chỗ giữ lại.') + (other.length + (ks().length - other.length) > 1 ? ` Xuất lần lượt ${ks().length} file.` : '')
      + cut.map(([kk, l]) => `<br><b style="color:#ffb21e">⚠ ${kk}: chữ bị cắt ở frame ${l.slice(0, 8).join(', ')}${l.length > 8 ? '…' : ''}</b>`).join('');
  };
  (async () => { const c = makeCanvas(), base = makeCanvas(); try { await renderFinalFrame(c.getContext('2d'), S.cur, base, 0); pic = c; } catch (e) { console.warn(e); } base.width = 0; draw(); })();
  box.querySelectorAll('[data-ark]').forEach(b => b.addEventListener('click', () => {
    const s = new Set(ks()); if (s.has(b.dataset.ark)) s.delete(b.dataset.ark); else s.add(b.dataset.ark); if (!s.size) s.add(b.dataset.ark);
    S.arOpt = { ...S.arOpt, sel: Object.keys(AR_KINDS).filter(k => s.has(k)) }; saveSettings();
    box.querySelectorAll('[data-ark]').forEach(x => x.classList.toggle('on', s.has(x.dataset.ark))); draw();
  }));
  box.querySelector('#arBlur').addEventListener('change', e => { S.arOpt = { ...S.arOpt, blur: e.target.checked }; saveSettings(); draw(); });
  const at = e => { const r = pv.getBoundingClientRect(); S.arOpt = { ...S.arOpt, cx: clamp((e.clientX - r.left) / r.width, 0, 1), cy: clamp((e.clientY - r.top) / r.height, 0, 1) }; draw(); };
  pv.addEventListener('pointerdown', e => { if (S.arOpt.blur) return; pv.setPointerCapture(e.pointerId); pv._d = true; at(e); });
  pv.addEventListener('pointermove', e => { if (pv._d) at(e); });
  pv.addEventListener('pointerup', () => { if (pv._d) { pv._d = false; saveSettings(); } });
  ov.querySelectorAll('[data-xff]').forEach(b => b.addEventListener('click', () => { box.style.display = S.xfOpt.fmt === 'mp4' ? 'flex' : 'none'; }));
  draw();
}
// export every ticked ratio one after another, then one box to save each file
async function arQueue() {
  const list = arSel(), outs = [];
  for (let n = 0; n < list.length; n++) {
    const k = list[n], opt = { ret: true, label: `(${n + 1}/${list.length}) ${k} · ` };
    AR.cur = arIsNative(k) ? null : k;
    try { await exportVideo(opt); } finally { AR.cur = null; }
    if (!opt.out) break; outs.push({ k, ...opt.out });
  }
  AR.tiny = null; if (!outs.length) return outs;
  S.exported = true;
  const name = k => `${(S.projName || 'video').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'video'}-${k.replace(':', 'x')}-${stamp()}.${outs.find(o => o.k === k).ext}`;
  await modal({ title: outs.length < list.length ? `Đã xuất ${outs.length}/${list.length} file (đã huỷ phần còn lại)` : 'Xuất xong 🎉',
    html: outs.map((o, i) => `<div class="set-row"><span>📐 ${o.k} · ${arOutSize(o.k).join('×')} · ${(o.blob.size / 1048576).toFixed(1)} MB</span><button class="btn primary" data-ars="${i}">💾 Lưu</button></div>`).join(''),
    onOpen: d => d.querySelectorAll('[data-ars]').forEach(b => b.addEventListener('click', async () => { const o = outs[+b.dataset.ars]; await deliverFile(o.blob, name(o.k)); b.textContent = '✓ Đã lưu'; })),
    buttons: [{ label: 'Xong', value: null, primary: true }] });
  return outs;
}
