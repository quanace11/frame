/* ===== 💨 Nhoè chuyển động khi xuất (motion blur) =====
   Only for ⚡ Xuất nhanh MP4 (frame by frame) and the 👁 Xem thử button: each video frame = the average of n draws at small
   time offsets inside the shutter window (MB_LV: Nhẹ / Vừa / Mạnh = 3 / 4 / 5 draws over 40 / 65 / 90 % of 1/30 s), so what
   moves fast (🌊 smooth puppet poses, camera moves, moving text) smears, what stands still stays sharp. The offsets stay
   inside the frame being drawn (pixel drawings do not change inside a frame). Never used while drawing or playing.
   Options in localStorage `fs-mblur` ({on, lv}), shared by every project. Export takes about n× as long. ===== */
const MB_LV = { 1: { n: 3, sh: 0.4, name: 'Nhẹ' }, 2: { n: 4, sh: 0.65, name: 'Vừa' }, 3: { n: 5, sh: 0.9, name: 'Mạnh' } };
var MB = (() => { try { return { on: false, lv: 2, ...JSON.parse(localStorage.getItem('fs-mblur') || '{}') }; } catch (e) { return { on: false, lv: 2 }; } })();
function mbSave() { try { localStorage.setItem('fs-mblur', JSON.stringify(MB)); } catch (e) { /* private mode */ } }
function mbOn() { return !!MB.on && !!MB_LV[MB.lv]; }
let mbBuf = null;
// draw frame i at film time t (tIn into the frame) blurred into ctx; T = frameStartTimes(), live = 🌊 smooth poses
function mbDrawFx(ctx, i, base, t, tIn, T, live, vid) {
  const L = MB_LV[MB.lv] || MB_LV[2], cv = ctx.canvas, dur = Math.max(1e-3, (T[i + 1] != null ? T[i + 1] : T[i] + 0.1) - T[i]);
  if (!mbBuf || mbBuf.width !== cv.width || mbBuf.height !== cv.height) mbBuf = makeCanvas(cv.width, cv.height);
  const bx = mbBuf.getContext('2d'), win = L.sh / vxFps();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let k = 0; k < L.n; k++) {
    const ti = clamp(tIn + (k / (L.n - 1) - 0.5) * win, 0, dur - 1e-4), ts = T[i] + ti;
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, mbBuf.width, mbBuf.height);
    drawFrameFx(bx, i, base, ts, ti, vid || null, live ? ppLiveOver(i, ti, false) : null);
    ctx.globalAlpha = 1 / (k + 1); ctx.drawImage(mbBuf, 0, 0);   // running average: every draw gets the same weight
  }
  ctx.restore();
}
function mbRowHtml() {
  const ch = Object.entries(MB_LV).map(([k, v]) => `<button class="chip small${+k === MB.lv ? ' on' : ''}" data-mblv="${k}">${v.name}</button>`).join('');
  return `<div class="mrow" id="mbRow" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
    <label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:42px"><input type="checkbox" id="mbOn"${MB.on ? ' checked' : ''}> 💨 Nhoè khi chuyển động nhanh</label>
    <span id="mbOpts" style="display:${MB.on ? 'flex' : 'none'};gap:6px;align-items:center;flex-wrap:wrap">${ch}<button class="chip small" id="mbPrev" title="Xem frame đang mở có nhoè">👁 Xem thử</button></span></div>
    <p class="lbl" id="mbNote" style="margin:0;display:${MB.on ? 'block' : 'none'}">${mbNote()}</p>`;
}
function mbNote() {
  const L = MB_LV[MB.lv] || MB_LV[2];
  return `Chỉ cho video MP4 (⚡ Xuất nhanh). Xuất lâu hơn khoảng ×${L.n}. Chỗ đứng yên vẫn nét; nhân vật ghép cần bật 🌊 Phát mượt để thấy nhoè.`;
}
function mbWire(ov) {
  const on = ov.querySelector('#mbOn'); if (!on) return;
  const upd = () => {
    ov.querySelector('#mbOpts').style.display = MB.on ? 'flex' : 'none';
    const n = ov.querySelector('#mbNote'); n.style.display = MB.on ? 'block' : 'none'; n.textContent = mbNote();
    ov.querySelectorAll('[data-mblv]').forEach(b => b.classList.toggle('on', +b.dataset.mblv === MB.lv));
  };
  on.addEventListener('change', () => { MB.on = on.checked; mbSave(); upd(); });
  // only MP4 export blurs: hide the row while GIF / PNG is chosen (📤 export-formats.js)
  const fmt = () => { const m = !S.xfOpt || !S.xfOpt.fmt || S.xfOpt.fmt === 'mp4', r = ov.querySelector('#mbRow'); r.style.display = m ? 'flex' : 'none'; ov.querySelector('#mbNote').style.display = m && MB.on ? 'block' : 'none'; };
  ov.querySelectorAll('[data-xff]').forEach(b => b.addEventListener('click', () => setTimeout(fmt, 0)));
  fmt();
  ov.querySelectorAll('[data-mblv]').forEach(b => b.addEventListener('click', () => { MB.lv = +b.dataset.mblv; mbSave(); upd(); }));
  ov.querySelector('#mbPrev').addEventListener('click', () => mbPreview());
}
// 👁 the frame being edited, at the middle of its time, with and without blur side by side
async function mbPreview() {
  const i = S.cur, f = S.frames[i]; if (!f) return null;
  await fontsReady(); await ghostLoad(f); await ensureLoaded(f); const bg = bgOf(f); if (bg) await ensureLoaded(bg);
  const T = frameStartTimes(), live = ppSmoothOn(), base = makeCanvas(), bctx = base.getContext('2d');
  drawFrameBase(bctx, f, bg, live);
  const dur = (T[i + 1] != null ? T[i + 1] : T[i] + 0.1) - T[i], tIn = Math.max(0, dur - 0.08);   // late in the frame: the pose is on its way to the next one
  const k = Math.min(1, 480 / W), w = Math.round(W * k), h = Math.round(H * k);
  const full = makeCanvas(W, H), fx = full.getContext('2d');
  const shot = blur => { fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, W, H); if (blur) mbDrawFx(fx, i, base, T[i] + tIn, tIn, T, live); else drawFrameFx(fx, i, base, T[i] + tIn, tIn, null, live ? ppLiveOver(i, tIn, false) : null); const c = makeCanvas(w, h); c.getContext('2d').drawImage(full, 0, 0, w, h); return c.toDataURL('image/jpeg', 0.85); };
  const a = shot(false), b = shot(true); full.width = base.width = 0;
  const img = (src, t) => `<figure style="margin:0;flex:1;min-width:0;text-align:center"><img src="${src}" style="max-width:100%;max-height:52vh;border-radius:8px;background:#fff"><figcaption class="lbl">${t}</figcaption></figure>`;
  modal({ title: '💨 Xem thử nhoè – frame ' + (i + 1), html: `<div id="mbShots" style="display:flex;gap:10px;width:100%">${img(a, 'Không nhoè')}${img(b, '💨 ' + (MB_LV[MB.lv] || MB_LV[2]).name)}</div>`, buttons: [{ label: 'Đóng', value: 1, primary: true }] });
  return { a, b };
}
