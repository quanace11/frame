/* ===== 🫥 Video nền trong suốt (WebM có kênh alpha) =====
   Định dạng `webma` của hộp 🎬 Xuất video (XF_FMTS). Quay như xuất video thường (MediaRecorder, theo thời gian thật, có tiếng)
   nhưng khi `XA` bật thì KHÔNG vẽ nền: `drawFrameBase` bỏ màu trắng, 🖼 lớp Nền, 🌄 nền dài, 🏃 đường tốc độ; `drawFrameFx0`
   bỏ nền video + 🎨 màu phim; `exportVideo` dùng ảnh PNG (giữ alpha), xoá khung mỗi lần vẽ và chỉ chọn WebM VP9/VP8.
   Chrome trên máy tính giữ được alpha; một số máy (iPad, vài máy Android) làm mất: `xaHasAlpha` giải mã lại file vừa quay,
   không còn chỗ trong suốt thì báo + gợi ý 🗂 Chuỗi PNG (luôn trong suốt) thay vì giao file sai. */
let XA = false;
// does this blob still have see-through pixels? (decode one moment of it)
async function xaHasAlpha(blob, at = 0.05) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(blob);
  try {
    await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(new Error('không mở được video')); setTimeout(r, 4000); });
    try { v.currentTime = at; await new Promise(r => { v.onseeked = r; setTimeout(r, 1500); }); } catch (e) { softFail('alpha-video:seek', e); }
    const w = 96, h = Math.max(1, Math.round(96 * (v.videoHeight || H) / (v.videoWidth || W))), c = makeCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(v, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; let t = 0;
    for (let k = 3; k < d.length; k += 4) if (d[k] < 128) t++;
    return t > 0;
  } finally { URL.revokeObjectURL(v.src); v.removeAttribute('src'); }
}
// returns {blob, alpha} (delivered when deliver); null when stopped / busy / not supported
async function xaExport(deliver = true) {
  if (exportBusy) return null;
  if (typeof MediaRecorder === 'undefined' || !['video/webm;codecs=vp9', 'video/webm;codecs=vp8'].some(t => MediaRecorder.isTypeSupported(t))) {
    await modal({ title: '🫥 Máy này chưa quay được video trong suốt', html: '<p>Trình duyệt này không có WebM. Dùng <b>🗂 Chuỗi PNG</b> (mỗi frame 1 ảnh nền trong suốt), hoặc mở Frame bằng Chrome trên máy tính.</p>', buttons: [{ label: 'Đóng', value: null }] });
    return null;
  }
  const pm = xfProgress('Chuẩn bị…');
  XA = true; let r = null;
  try { r = await exportVideo({ msg: t => pm.set(t), isCancelled: () => pm.stopped }); }
  catch (e) { console.error(e); toast('Lỗi xuất video: ' + e.message, 4000); }
  finally { XA = false; pm.close(); }
  if (!r || !r.blob) { if (pm.stopped) toast('Đã huỷ xuất video'); return null; }
  const alpha = await xaHasAlpha(r.blob).catch(e => { softFail('alpha-video:check', e); return false; });
  if (!alpha) {
    await modal({ title: '🫥 Máy này làm mất nền trong suốt', html: '<p>Trình duyệt đã quay video nhưng tô kín nền, nên video không trong suốt. Dùng <b>🗂 Chuỗi PNG</b> (luôn trong suốt) hoặc xuất bằng Chrome trên máy tính.</p>', buttons: [{ label: 'Đóng', value: null }] });
    return { blob: r.blob, alpha: false };
  }
  const name = `${(S.projName || 'video').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'video'}-trong-suot-${stamp()}.webm`;
  if (deliver) {
    S.exported = true;
    await modal({ title: 'Video trong suốt đã xong 🎉', html: `<p>${r.total.toFixed(1)} giây · ${(r.blob.size / 1048576).toFixed(1)} MB · WebM</p><p class="lbl" style="font-size:12px">Thả lên trên video khác trong CapCut, Premiere, DaVinci… phần nền sẽ nhìn xuyên qua.</p>`,
      buttons: [{ label: 'Đóng', value: null }, { label: 'Lưu video', primary: true, action: async () => { await deliverFile(r.blob, name); } }] });
  }
  return { blob: r.blob, alpha: true, name };
}
const xaNote = () => 'Video WebM có tiếng, KHÔNG có nền (lớp Nền, nền dài, nền video, màu phim bị bỏ): thả lên trên video khác là thấy xuyên qua. Quay theo thời gian thật. Chrome trên máy tính giữ được nền trong suốt.';
XF_FMTS.webma = '🫥 Video trong suốt'; XF_BTN.webma = '🫥 Xuất video trong suốt';
