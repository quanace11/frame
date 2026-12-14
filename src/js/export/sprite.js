/* ===== 🧩 Sprite sheet cho người làm game (tính năng 38) =====
   Định dạng thứ 4 trong hộp 🎬 Xuất video. Mỗi frame của đoạn đang chọn (`xsIdx`, range.js) = 1 ô trong 1 ảnh PNG lưới,
   + file JSON kiểu TexturePacker "hash" (`frames[tên] = {frame: {x, y, w, h}, sourceSize, spriteSourceSize, duration}`,
   `meta = {app, image, size, scale, fps, crop}`, `animations.film` = thứ tự tên), gói chung 1 ZIP (`makeZip`).
   Tuỳ chọn ở `S.xfOpt`: `spH` = chiều cao ô (128 / 256 / 512 / 0 = cỡ gốc), `spBg` = giữ nền (mặc định tắt = nền trong suốt:
   chỉ lớp Màu + Nhân vật + nhân vật ghép + nét, không camera/chữ), `spTrim` = cắt sát phần có hình chung cho mọi ô.
   Ảnh lớn hơn `SP_MAX` cạnh thì tự thu nhỏ ô. ===== */
const SP_SIZES = { 128: '128', 256: '256', 512: '512', 0: 'Gốc' };
const SP_MAX = 8192;
const spOpt = () => { const o = S.xfOpt || {}; return { h: o.spH ?? 256, bg: !!o.spBg, trim: o.spTrim !== false }; };
function spRowHtml() {
  const o = spOpt(), ch = Object.entries(SP_SIZES).map(([k, v]) => `<button class="chip small${String(o.h) === k ? ' on' : ''}" data-sph="${k}">${v}</button>`).join('');
  return `<div class="mrow" id="spRow" style="display:none;gap:6px;flex-wrap:wrap;align-items:center"><span class="lbl">Cao mỗi ô</span>${ch}
    <label class="lbl" style="display:flex;gap:6px;align-items:center;min-height:42px"><input type="checkbox" id="spBg"${o.bg ? ' checked' : ''}> Giữ nền + chữ</label>
    <label class="lbl" style="display:flex;gap:6px;align-items:center;min-height:42px"><input type="checkbox" id="spTrim"${o.trim ? ' checked' : ''}> Cắt sát hình</label></div>`;
}
function spWire(ov) {
  const row = ov.querySelector('#spRow'); if (!row) return;
  const set = (k, v) => { S.xfOpt = { ...S.xfOpt, [k]: v }; saveSettings(); row.querySelectorAll('[data-sph]').forEach(b => b.classList.toggle('on', b.dataset.sph === String(spOpt().h))); };
  row.querySelectorAll('[data-sph]').forEach(b => b.addEventListener('click', () => set('spH', +b.dataset.sph)));
  row.querySelector('#spBg').addEventListener('change', e => set('spBg', e.target.checked));
  row.querySelector('#spTrim').addEventListener('change', e => set('spTrim', e.target.checked));
}
const spNote = () => 'Mỗi frame 1 ô trong 1 ảnh PNG (nền trong suốt) + file JSON ghi chỗ từng ô và thời lượng, gói trong ZIP. Dùng cho game (Phaser, Godot, Unity…).';
// one frame: transparent = only what is drawn (colour + lines + cut-out characters + vector lines)
async function spDrawFrame(ctx, i, base, bg) {
  const f = S.frames[i]; await ensureLoaded(f);
  if (bg) { await renderFinalFrame(ctx, i, base); return; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  drawCol(ctx, f); if (f.canvas && S.showChar) ctx.drawImage(f.canvas, 0, 0);
  if (S.pp && S.showPP) drawPuppet(ctx, f.pp, f.lip);
  if (S.showVec) drawVec(ctx, f.vec);
}
// bounding box of the non-transparent pixels (null = empty)
function spAlphaBox(c) {
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, w = c.width;
  let x0 = w, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
// returns {blob, json} (and delivers the ZIP unless deliver = false); null when stopped / busy
async function spExport(deliver = true) {
  if (exportBusy) return null; exportBusy = true;
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating();
  const o = spOpt(), [ia, ib] = xsIdx(), n = ib - ia + 1, pm = xfProgress('Đang tạo sprite sheet…');
  const big = makeCanvas(), bx = big.getContext('2d', { willReadFrequently: true }), base = makeCanvas();
  const step = async (i, what) => { if (pm.stopped) throw new Error('stop'); pm.set(`${what} frame ${i - ia + 1}/${n}…`); await new Promise(r => setTimeout(r, 0)); await spDrawFrame(bx, i, base, o.bg); evictSoon(); };
  try {
    await fontsReady();
    // 1) common box of what is drawn (only when cropping a transparent sheet; every frame is drawn twice, nothing is kept in memory)
    let box = null;
    if (o.trim && !o.bg) for (let i = ia; i <= ib; i++) {
      await step(i, 'Đang đo');
      const b = spAlphaBox(big); if (b) box = box ? { x: Math.min(box.x, b.x), y: Math.min(box.y, b.y), w: Math.max(box.x + box.w, b.x + b.w) - Math.min(box.x, b.x), h: Math.max(box.y + box.h, b.y + b.h) - Math.min(box.y, b.y) } : b;
    }
    const crop = box || { x: 0, y: 0, w: W, h: H };
    let k = o.h ? Math.min(1, o.h / crop.h) : 1;
    const cols = Math.max(1, Math.ceil(Math.sqrt(n * crop.h / crop.w))), rows = Math.ceil(n / cols);
    k = Math.min(k, SP_MAX / (cols * crop.w), SP_MAX / (rows * crop.h));
    const cw = Math.max(1, Math.round(crop.w * k)), chh = Math.max(1, Math.round(crop.h * k));
    const sheet = makeCanvas(cols * cw, rows * chh), sx = sheet.getContext('2d'); sx.imageSmoothingQuality = 'high';
    const name = (S.projName || 'sprite').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'sprite', img = `${name}.png`;
    const json = { frames: {}, animations: { film: [] }, meta: { app: 'Frame Studio', version: '1', image: img, format: 'RGBA8888', size: { w: sheet.width, h: sheet.height }, scale: +k.toFixed(4), fps: S.fps || 12, crop } };
    // 2) draw again and put each frame in its cell
    for (let i = ia; i <= ib; i++) {
      await step(i, 'Đang xếp');
      const j = i - ia, x = (j % cols) * cw, y = Math.floor(j / cols) * chh, fn = `frame_${String(i + 1).padStart(4, '0')}`;
      sx.drawImage(big, crop.x, crop.y, crop.w, crop.h, x, y, cw, chh);
      json.frames[fn] = { frame: { x, y, w: cw, h: chh }, rotated: false, trimmed: crop.w < W || crop.h < H, spriteSourceSize: { x: 0, y: 0, w: cw, h: chh }, sourceSize: { w: cw, h: chh }, duration: S.frames[i].dur };
      json.animations.film.push(fn);
    }
    if (pm.stopped) { toast('Đã huỷ', 1500); return null; }
    pm.set('Đang đóng gói…');
    const png = new Uint8Array(await (await toBlob(sheet)).arrayBuffer()); sheet.width = 0;
    const blob = makeZip([{ name: img, data: png }, { name: `${name}.json`, data: new TextEncoder().encode(JSON.stringify(json, null, 1)) }]);
    pm.close();
    if (deliver) await deliverFile(blob, `${name}-sprite-${stamp()}.zip`);
    toast(`🧩 Sprite sheet ${json.meta.size.w}×${json.meta.size.h} · ${n} ô ${cw}×${chh}`, 3000);
    return { blob, json };
  } catch (e) { if (e.message === 'stop') { toast('Đã huỷ', 1500); return null; } console.error(e); toast('Không tạo được sprite sheet: ' + e.message, 4000); return null; }
  finally { pm.close(); big.width = base.width = 0; exportBusy = false; }
}
XF_FMTS.sprite = '🧩 Sprite sheet'; XF_BTN.sprite = '🧩 Xuất sprite sheet';
