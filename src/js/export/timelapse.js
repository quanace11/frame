/* ===== ⏩ Video quá trình vẽ / time-lapse (ROADMAP 63) =====
   Off by default (S.tlRec, Menu → Cài đặt + the dialog). While on, every edit (pushEntry → tlNote) schedules ONE small
   JPEG of the frame being edited (drawFrameBase, TL_W wide) ~TL_WAIT ms after the last step, at most one per TL_GAP ms.
   Stored per project in IndexedDB: `tl:<pid>` = {seq, list: [n…], bytes: {n: size}, w, h}, pictures `tl:<pid>:<n>`.
   Over TL_MAX pictures → every 2nd one (not the first / last) is dropped, so a long session still covers start → end.
   Menu → Xuất → ⏩ Quá trình vẽ (tlDialog): toggle, pictures + size used, 🗑 Xoá, length 15 / 30 / 60 s, hold the
   finished picture 2 s at the end (whole frame at full size, drawFrameBase), ▶ Xem nhanh, ⬇ Xuất MP4 (tlExport: WebCodecs
   + mp4Mux of video-fast.js, 30 fps; no WebCodecs → a WebM through MediaRecorder in real time). Project deleted for good
   (trashPurge) → tlClear. tests/test_qua_trinh_ve.py ===== */
SETTINGS_KEYS.push('tlRec');
const TL_W = 360, TL_MAX = 900, TL_WAIT = 600, TL_GAP = 1200, TL = { tm: 0, last: 0, busy: false, cv: null };
const tlKey = pid => 'tl:' + pid;
async function tlIndex(pid) { try { const v = await idbGet(tlKey(pid)); if (v && Array.isArray(v.list)) return v; } catch (e) { /* none */ } return { seq: 0, list: [], bytes: {}, w: TL_W, h: Math.round(TL_W * H / W) }; }
const tlBytes = ix => ix.list.reduce((a, n) => a + (ix.bytes[n] || 0), 0);
// pushEntry calls this after every edit
function tlNote() {
  if (!S.tlRec || !curProjId || TL.tm) return;
  TL.tm = setTimeout(() => { TL.tm = 0; void tlCapture(); }, Math.max(TL_WAIT, TL_GAP - (Date.now() - TL.last)));
}
async function tlShot(f, w, h) {
  if (!TL.cv || TL.cv.width !== W || TL.cv.height !== H) TL.cv = makeCanvas(W, H);
  const g = TL.cv.getContext('2d'); g.clearRect(0, 0, W, H);
  await ensureLoaded(f); const bg = bgOf(f); if (bg) await ensureLoaded(bg);
  drawFrameBase(g, f, bg, false);
  const s = makeCanvas(w, h), x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(TL.cv, 0, 0, w, h);
  return s;
}
async function tlCapture() {
  if (TL.busy || !S.tlRec || !curProjId || !S.frames.length) return; TL.busy = true;
  const pid = curProjId;
  try {
    const ix = await tlIndex(pid), w = TL_W, h = Math.round(TL_W * H / W);
    if (ix.w !== w || ix.h !== h) { ix.w = w; ix.h = h; }
    const s = await tlShot(curFrame(), w, h), blob = await new Promise(r => s.toBlob(r, 'image/jpeg', 0.72)); if (!blob) return;
    const n = ++ix.seq; await idbPut(`${tlKey(pid)}:${n}`, blob); ix.list.push(n); ix.bytes[n] = blob.size;
    if (ix.list.length > TL_MAX) {
      const keep = [], drop = [];
      ix.list.forEach((k, i) => (i === 0 || i === ix.list.length - 1 || i % 2 === 0 ? keep : drop).push(k));
      for (const k of drop) { delete ix.bytes[k]; try { await idbDel(`${tlKey(pid)}:${k}`); } catch (e) { /* gone */ } }
      ix.list = keep;
    }
    await idbPut(tlKey(pid), ix); TL.last = Date.now();
  } catch (e) { console.error(e); } finally { TL.busy = false; }
}
async function tlClear(pid) {
  const ix = await tlIndex(pid);
  for (const k of ix.list) { try { await idbDel(`${tlKey(pid)}:${k}`); } catch (e) { /* gone */ } }
  try { await idbDel(tlKey(pid)); } catch (e) { /* none */ }
}
async function tlImg(pid, n) { const b = await idbGet(`${tlKey(pid)}:${n}`); return b ? await createImageBitmap(b) : null; }
// which picture is shown at video time t (the last `hold` seconds = the finished frame)
function tlPlan(count, secs, hold) {
  const run = Math.max(0.5, secs - hold), fr = Math.max(1, Math.round(run * VX_FPS));
  return { run, fr, total: run + hold, at: k => Math.min(count - 1, Math.floor(k * count / fr)) };
}
// draw picture `img` (small) into the output frame, letterboxed on dark
function tlFit(x, img, w, h) { x.fillStyle = '#111'; x.fillRect(0, 0, w, h); if (!img) return; const k = Math.min(w / img.width, h / img.height), dw = img.width * k, dh = img.height * k; x.imageSmoothingQuality = 'high'; x.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh); }
async function tlExport(o, msg, isCancelled) {
  const pid = curProjId, ix = await tlIndex(pid); if (!ix.list.length) return null;
  const plan = tlPlan(ix.list.length, o.secs, o.hold ? 2 : 0), w = 720, h = Math.round(720 * H / W) & ~1;
  const fin = o.hold ? await tlShot(curFrame(), w, h) : null, out = makeCanvas(w, h), ox = out.getContext('2d');
  const vcfg = await fastVideoCfg(w, h);
  let cur = -1, img = null;
  const frameAt = async k => {
    if (k >= plan.fr) { tlFit(ox, fin, w, h); return; }
    const p = plan.at(k); if (p !== cur) { if (img && img.close) img.close(); img = await tlImg(pid, ix.list[p]); cur = p; }
    tlFit(ox, img, w, h);
  };
  const N = Math.round(plan.total * VX_FPS);
  if (vcfg) {
    let err = null, vDesc = null; const vSamples = [];
    const enc = new VideoEncoder({ output: (c, meta) => { if (meta && meta.decoderConfig && meta.decoderConfig.description) vDesc = new Uint8Array(vxU8(meta.decoderConfig.description)); const d = new Uint8Array(c.byteLength); c.copyTo(d); vSamples.push({ data: d, key: c.type === 'key' }); }, error: e => { err = e; } });
    enc.configure(vcfg);
    try {
      for (let k = 0; k < N; k++) {
        if (isCancelled()) throw new Error('cancel'); if (err) throw err;
        await frameAt(k);
        const vf = new VideoFrame(out, { timestamp: Math.round(k * 1e6 / VX_FPS), duration: Math.round(1e6 / VX_FPS) });
        enc.encode(vf, { keyFrame: k % (VX_FPS * 2) === 0 }); vf.close();
        while (enc.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 1));
        if (k % 10 === 0) { msg(`⏩ Đang dựng: ${(k / VX_FPS).toFixed(1)} / ${plan.total.toFixed(1)} giây`); await new Promise(r => setTimeout(r, 0)); }
      }
      await enc.flush(); if (err) throw err;
    } finally { try { enc.close(); } catch (e) { /* closed */ } if (img && img.close) img.close(); }
    if (!vDesc || !vSamples.length) return null;
    return { blob: mp4Mux({ w, h, fps: VX_FPS, vDesc, vSamples, audio: null }), ext: 'mp4' };
  }
  // no WebCodecs: record the canvas in real time
  if (typeof MediaRecorder === 'undefined' || !out.captureStream) return null;
  const st = out.captureStream(VX_FPS), rec = new MediaRecorder(st, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' }), parts = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  const done = new Promise(r => { rec.onstop = r; }); rec.start(500); const t0 = performance.now();
  for (let k = 0; k < N; k++) {
    if (isCancelled()) break;
    await frameAt(k); const wait = t0 + (k + 1) * 1000 / VX_FPS - performance.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (k % 10 === 0) msg(`⏩ Đang quay: ${(k / VX_FPS).toFixed(1)} / ${plan.total.toFixed(1)} giây`);
  }
  rec.stop(); await done; st.getTracks().forEach(t => t.stop()); if (img && img.close) img.close();
  return isCancelled() ? null : { blob: new Blob(parts, { type: 'video/webm' }), ext: 'webm' };
}
// progress box with Huỷ (modal.js progress() has none)
function tlBusy(onCancel) {
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = '<div class="dlg" style="max-width:340px;text-align:center"><h3>⏩ Đang dựng video…</h3><div class="body"></div><div class="btns"><button class="btn">Huỷ</button></div></div>';
  const b = ov.querySelector('.body'); ov.querySelector('.btn').addEventListener('click', onCancel); document.body.append(ov);
  return { set: t => { b.textContent = t; }, close: () => ov.remove() };
}
const tlSize = b => b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
async function tlDialog() {
  const pid = curProjId; let ix = await tlIndex(pid), stop = false, secs = S.tlSecs || 30, hold = S.tlHold !== false;
  const info = () => ix.list.length ? `Đã ghi ${ix.list.length} ảnh · ${tlSize(tlBytes(ix))} trên máy` : (S.tlRec ? 'Chưa có ảnh nào: vẽ vài nét rồi mở lại.' : 'Chưa ghi. Bật công tắc rồi vẽ như bình thường.');
  const v = await modal({ title: '⏩ Video quá trình vẽ', html: `<div class="tlDlg">
      <div class="set-row"><span>🔴 Ghi lại quá trình vẽ (dự án này, tốn dung lượng máy)</span><input type="checkbox" class="switch" id="tlOn" ${S.tlRec ? 'checked' : ''}></div>
      <canvas id="tlPrev" width="180" height="${Math.round(180 * H / W)}"></canvas>
      <p class="lbl" id="tlInfo">${info()}</p>
      <div class="mrow"><span class="lbl">Dài</span>${[15, 30, 60].map(s => `<button class="chip small${s === secs ? ' on' : ''}" data-tls="${s}">${s} giây</button>`).join('')}</div>
      <label class="lbl"><input type="checkbox" id="tlHold"${hold ? ' checked' : ''}> Giữ 2 giây hình hoàn chỉnh ở cuối</label>
      <div class="mrow"><button class="chip small" id="tlPlay">▶ Xem nhanh</button><button class="chip small" id="tlDel">🗑 Xoá ảnh đã ghi</button></div></div>`,
    buttons: [{ label: 'Đóng', value: null }, { label: '⬇ Xuất video', value: 'go', primary: true, action: () => { if (!ix.list.length) { toast('Chưa có ảnh nào được ghi', 2000); return false; } } }],
    onOpen: ov => {
      const $$ = s => ov.querySelector(s), pc = $$('#tlPrev'), px = pc.getContext('2d');
      const showAt = async p => { const img = ix.list.length ? await tlImg(pid, ix.list[Math.min(p, ix.list.length - 1)]) : null; tlFit(px, img, pc.width, pc.height); if (img && img.close) img.close(); };
      void showAt(1e9);
      $$('#tlOn').addEventListener('change', e => { S.tlRec = e.target.checked; saveSettings(); $$('#tlInfo').textContent = info(); if (S.tlRec) toast('🔴 Đang ghi quá trình vẽ dự án này', 1800); });
      ov.querySelectorAll('[data-tls]').forEach(b => b.addEventListener('click', () => { secs = +b.dataset.tls; S.tlSecs = secs; ov.querySelectorAll('[data-tls]').forEach(x => x.classList.toggle('on', x === b)); }));
      $$('#tlHold').addEventListener('change', e => { hold = e.target.checked; S.tlHold = hold; });
      $$('#tlPlay').addEventListener('click', async () => { stop = false; const n = ix.list.length; for (let p = 0; p < n && !stop && pc.isConnected; p += Math.max(1, Math.ceil(n / 90))) { await showAt(p); await new Promise(r => setTimeout(r, 33)); } await showAt(1e9); });
      $$('#tlDel').addEventListener('click', async () => {
        const ok = await modal({ title: '🗑 Xoá ảnh quá trình vẽ?', html: `<p>Xoá ${ix.list.length} ảnh (${tlSize(tlBytes(ix))}) của dự án này. Hình vẽ không bị đổi.</p>`, buttons: [{ label: 'Huỷ', value: false }, { label: '🗑 Xoá', value: true, primary: true }] });
        if (!ok) return; stop = true; await tlClear(pid); ix = await tlIndex(pid); $$('#tlInfo').textContent = info(); void showAt(0); toast('Đã xoá ảnh quá trình vẽ', 1600);
      });
    } });
  stop = true;
  if (v !== 'go') return;
  let cancel = false; const pb = tlBusy(() => { cancel = true; });
  let r = null;
  try { r = await tlExport({ secs, hold }, t => pb.set(t), () => cancel); } catch (e) { if (e.message !== 'cancel') { console.error(e); toast('Không dựng được video: ' + e.message, 3000); } } finally { pb.close(); }
  if (!r) { if (!cancel) toast('Máy này không dựng được video', 2500); return; }
  await deliverFile(r.blob, `qua-trinh-ve.${r.ext}`);
}
