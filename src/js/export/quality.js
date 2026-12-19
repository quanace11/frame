/* ===== 🎞 Khung/giây + độ nét khi xuất, 🎬 xuất từng cảnh, xuất tiếp khi bị ngắt (Võ Lâm H) =====
   Hàng #vqRow trong hộp 🎬 Xuất video (MP4): Khung/giây `S.xfOpt.vfps` ∈ VQ_FPS (24/25/30/60, mặc định 30) và Độ nét
   `S.xfOpt.res` ∈ VQ_RES (Gốc / 2K ×1,333 / 4K ×2 so với cỡ file của tỉ lệ đang chọn; hình vẽ ở cỡ dự án rồi phóng mượt
   lên, nên nét nhất khi dự án đã vẽ ở cỡ lớn). Chỉ ⚡ Xuất nhanh (WebCodecs) dùng độ nét; quay thường dùng đúng
   khung/giây (captureStream). `vxFps()`/`vxResSize(w, h)` đọc ở video-fast.js, motion-blur.js, cover.js.
   🎬 Xuất từng cảnh (Menu → Xuất, vqScenes): mỗi cảnh (`sceneList`) 1 file, lần lượt qua `XS` (range.js) + `exportVideo(q)`.
   File xong được cất NGAY vào IDB `xq:<pid>:<idCảnh>` + danh sách `xq:<pid>` = {sig, done: [{id, name, size, ext}]}:
   app bị tắt / Huỷ giữa chừng thì lần sau hỏi "Xuất tiếp" (bỏ qua cảnh đã xong, sig = nội dung cảnh, tài nguyên và tuỳ chọn xuất)
   hay làm lại; hộp xong có 💾 từng file + 🗑 Xoá bản đã xuất (vqClear). ===== */
const VQ_FPS = { 24: '24', 25: '25', 30: '30', 60: '60' };
const VQ_RES = { 1: 'Gốc', 1.333: '2K', 2: '4K' };
function vxFps() { const v = +(S.xfOpt && S.xfOpt.vfps) || 30; return VQ_FPS[v] ? v : 30; }
function vxRes() { const v = +(S.xfOpt && S.xfOpt.res) || 1; return VQ_RES[v] ? v : 1; }
const vqEven = v => Math.max(2, Math.round(v / 2) * 2);
function vxResSize(w, h) { const k = vxRes(); return k === 1 ? [w, h] : [vqEven(w * k), vqEven(h * k)]; }
function vqRowHtml() {
  const o = S.xfOpt, ch = (attr, obj, cur) => Object.entries(obj).map(([k, v]) => `<button class="chip small${+k === +cur ? ' on' : ''}" data-${attr}="${k}">${v}</button>`).join('');
  const [w, h] = vxResSize(...xrOut());
  return `<div class="mrow" id="vqRow" style="display:${o.fmt === 'mp4' ? 'flex' : 'none'};gap:6px;flex-wrap:wrap;align-items:center"><span class="lbl"><b>Khung/giây</b></span>${ch('vqf', VQ_FPS, vxFps())}`
    + `<span class="lbl" style="margin-left:6px"><b>Độ nét</b></span>${ch('vqr', VQ_RES, vxRes())}<span class="lbl" id="vqSz">${w}×${h}</span></div>`;
}
function vqWire(ov) {
  const row = ov.querySelector('#vqRow'); if (!row) return;
  const upd = () => {
    row.querySelectorAll('[data-vqf]').forEach(b => b.classList.toggle('on', +b.dataset.vqf === vxFps()));
    row.querySelectorAll('[data-vqr]').forEach(b => b.classList.toggle('on', +b.dataset.vqr === vxRes()));
    const [w, h] = vxResSize(...xrOut()); row.querySelector('#vqSz').textContent = `${w}×${h}` + (vxRes() > 1 ? ' · phóng mượt từ cỡ dự án' : '');
    row.style.display = S.xfOpt.fmt === 'mp4' ? 'flex' : 'none';
  };
  const set = (k, v) => { S.xfOpt = { ...S.xfOpt, [k]: v }; saveSettings(); upd(); };
  row.querySelectorAll('[data-vqf]').forEach(b => b.addEventListener('click', () => set('vfps', +b.dataset.vqf)));
  row.querySelectorAll('[data-vqr]').forEach(b => b.addEventListener('click', () => set('res', +b.dataset.vqr)));
  ov.addEventListener('xf-fmt', upd); upd();
}

/* --- 🎬 xuất từng cảnh, nhớ cảnh đã xong --- */
const vqKey = pid => 'xq:' + pid;
// Export cache keys must survive a reload. Saved media already has an immutable
// IndexedDB key. For embedded images without one, memoize the checksum per buffer.
const vqBytes = new WeakMap();
function vqContent(value) {
  const json = JSON.stringify(value, (key, v) => {
    if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) {
      if (blobKeyOf.has(v)) return blobKeyOf.get(v);
      if (!vqBytes.has(v)) vqBytes.set(v, v.byteLength + ':' + crc32(vxU8(v)));
      return vqBytes.get(v);
    }
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) !== Object.prototype) return undefined;
    return v;
  });
  return json.length + ':' + crc32(strU8(json));
}
function vqScenesNow() {
  const T = frameStartTimes();
  const pieces = S.pp?.parts.map(p => [ppPartMeta(p), p.png, (p.alts || []).map(a => [ppAltMeta(a), a.png])]);
  // Match the defaults applied by saveProject/loadProjectData on reopening.
  const a = S.audio, audio = a && {...a,music:a.music||null,musics:a.musics||[],voice:a.voice||null,voices:a.voices||[]};
  // A camera key can influence later scenes. A crossfade uses both sides of the cut.
  const cameras = [], transitions = trList(T);
  const frames = S.frames.map((f,i) => {
    if (f.cam) cameras.push([i,T[i],f.cam]);
    const bg = bgOf(f);
    const meta = histFrameStr({...f,pp:f.pp||{},texts:f.texts||[],shake:f.shake||0,flash:!!f.flash});
    return vqContent([f.id,meta,f.vec,f.png,f.colPng,bg?.png,
      pngDirty(f) ? [f.ver,f.colVer] : null,bg && pngDirty(bg) ? bg.ver : null]);
  });
  const common = vqContent([APP_VERSION,W,H,vxFps(),vxRes(),XR,MB,S.fastVideo,S.showBg,S.showCol,S.showPP,
    S.ppSmooth,cameras,audio,S.bgVideo,S.pip,S.panos,pieces]);
  return sceneList().map(s => {
    const joins = transitions.filter(x => x.t0 < T[s.b+1] && x.t1 > T[s.a])
      .map(x => x.two ? [x,frames[x.c-1],frames[x.c]] : x);
    const sig = [common,T[s.a],vqContent(joins),...frames.slice(s.a,s.b+1)].join('|');
    return {id:S.frames[s.a].id,name:s.name,a:s.a,b:s.b,sig};
  });
}
async function vqState() { const pid = curProjId; if (!pid) return null; const st = await idbGet(vqKey(pid)); return st && Array.isArray(st.done) ? st : null; }
async function vqClear() {
  const pid = curProjId, st = pid && await vqState(); if (!st) return;
  for (const d of st.done) await idbDel(vqKey(pid) + ':' + d.id);
  await idbDel(vqKey(pid));
}
// Chỉ dùng lại cảnh chưa thay đổi.
function vqStillDone(st, list) { if (!st) return []; return st.done.filter(d => list.some(s => s.id === d.id && s.sig === d.sig)); }
async function vqScenes(opt = {}) {
  if (exportBusy) { toast('Đang xuất video khác'); return null; }
  if (!curProjId) { if (!await saveNow()) { saveFailureDialog(); return null; } }
  else if (!await saveBeforeLeaving()) return null;
  const list = vqScenesNow();
  if (list.length < 2) { toast('Phim mới có 1 cảnh. Đặt tên cảnh ở 🎬 Cảnh (Menu → Xem) để chia ra', 3200); return null; }
  let st = await vqState(), kept = vqStillDone(st, list);
  if (kept.length && kept.length < list.length && !opt.resume) {
    const ans = opt.fresh ? 'new' : await modal({ title: '🎬 Xuất từng cảnh', html: `<p>Lần trước xuất dở: đã xong <b>${kept.length}/${list.length}</b> cảnh (file vẫn còn trong máy).</p>`,
      buttons: [{ label: 'Huỷ', value: null }, { label: 'Làm lại từ đầu', value: 'new' }, { label: '▶ Xuất tiếp', value: 'go', primary: true }] });
    if (!ans) return null;
    if (ans === 'new') { await vqClear(); st = null; kept = []; }
  } else if (kept.length === list.length && !opt.resume) { return vqDone(list, kept); }
  if (!kept.length) { await vqClear(); }
  else if (st.done.length !== kept.length) {
    // Drop stale files before the next checkpoint loses their IDs.
    for (const d of st.done) if (!kept.includes(d)) await idbDel(vqKey(curProjId) + ':' + d.id);
    await idbPut(vqKey(curProjId), { done:kept });
  }
  const done = [...kept];
  const save = () => idbPut(vqKey(curProjId), { done });
  const todo = list.filter(s => !done.some(d => d.id === s.id));
  const ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'vqProg';
  ov.innerHTML = `<div class="dlg" style="max-width:440px"><h3>🎬 Đang xuất ${list.length} cảnh…</h3><div class="body"><div class="xrList">${list.map(s => `<div class="xrItem" data-vqi="${s.id}"><span class="xrName">${escHtml(s.name)}</span><span class="xrSt lbl">${done.some(d => d.id === s.id) ? '✓ Đã xong lần trước' : 'Chờ'}</span><div class="xrBar"><i style="width:${done.some(d => d.id === s.id) ? 100 : 0}%"></i></div></div>`).join('')}</div><p class="lbl">Tắt app giữa chừng cũng không mất cảnh đã xong: mở lại rồi bấm Xuất từng cảnh để xuất tiếp.</p></div><div class="btns"><button class="btn" id="vqStop">Huỷ</button></div></div>`;
  document.body.append(ov);
  let stop = false; ov.querySelector('#vqStop').addEventListener('click', () => { stop = true; ov.querySelector('#vqStop').textContent = 'Đang dừng…'; });
  try {
    await fontsReady();
    for (const s of todo) {
      if (stop) break;
      const it = ov.querySelector(`[data-vqi="${s.id}"]`), stx = it.querySelector('.xrSt'), bar = it.querySelector('i');
      it.classList.add('now'); stx.textContent = 'Đang xuất…';
      const msg = t => { stx.textContent = t; const m = /([\d.]+)\s*\/\s*([\d.]+)/.exec(t); if (m) bar.style.width = Math.min(100, +m[1] / Math.max(0.01, +m[2]) * 100) + '%'; };
      let r = null;
      XS = { a: s.a, b: s.b };
      try { r = await exportVideo({ msg, isCancelled: () => stop }); } catch (e) { console.error(e); stx.textContent = '❌ Lỗi: ' + e.message; }
      finally { XS = null; it.classList.remove('now'); }
      if (!r) { if (stop) stx.textContent = 'Đã dừng'; else if (!/Lỗi/.test(stx.textContent)) stx.textContent = '❌ Không xuất được'; continue; }
      await idbPut(vqKey(curProjId) + ':' + s.id, r.blob);
      done.push({ id: s.id, sig: s.sig, name: s.name, size: r.blob.size, ext: r.ext }); await save();
      bar.style.width = '100%'; stx.textContent = `✓ ${(r.blob.size / 1048576).toFixed(1)} MB`;
    }
  } finally { XS = null; ov.remove(); }
  if (done.length < list.length) { toast(`Đã xong ${done.length}/${list.length} cảnh. Bấm lại 🎬 Xuất từng cảnh để xuất tiếp`, 3500); if (!done.length) return done; }
  if (!opt.quiet) await vqDone(list, done);
  return done;
}
async function vqDone(list, done) {
  const pid = curProjId, name = (S.projName || 'video').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'video';
  const rows = list.map((s, n) => { const d = done.find(x => x.id === s.id); return `<div class="xrItem"><span class="xrName">${n + 1}. ${escHtml(s.name)}</span><span class="lbl">${d ? `${(d.size / 1048576).toFixed(1)} MB · ${d.ext.toUpperCase()}` : 'chưa xuất'}</span>${d ? `<button class="chip small on" data-vqs="${s.id}">💾 Lưu</button>` : ''}</div>`; }).join('');
  return modal({ title: `🎬 ${done.length}/${list.length} cảnh đã xuất`, html: `<p class="lbl">Bấm 💾 để lưu từng file. File nằm trong máy tới khi bấm 🗑. Cảnh thay đổi được kiểm tra lại khi xuất tiếp. Ghép cảnh cần thêm dung lượng bằng tổng các tệp.</p><div class="xrList">${rows}</div>`,
    buttons: [...(done.length === list.length ? [{label:'Ghép vào dự án mới',value:'join'}] : []), { label: '🗑 Xoá bản đã xuất', value: 'clear' }, { label: 'Đóng', value: null, primary: true }],
    onOpen: m => m.querySelectorAll('[data-vqs]').forEach(b => b.addEventListener('click', async () => {
      const i = list.findIndex(s => s.id === b.dataset.vqs), d = done.find(x => x.id === b.dataset.vqs), blob = await idbGet(vqKey(pid) + ':' + d.id);
      if (!blob) { toast('Không còn file này, xuất lại nhé'); return; }
      await deliverFile(blob, `${name}-canh-${i + 1}-${stamp()}.${d.ext}`); b.textContent = '✓ Đã lưu';
    })) }).then(async v => { if (v === 'join') await vqJoin(pid,list,done);
      if (v === 'clear') { await vqClear(); toast('Đã xoá các file đã xuất khỏi máy', 1800); } return done; });
}

// Reuse the existing video track so the final cut stays editable and can be exported offline.
async function vqJoin(pid, list, done) {
  if (pid !== curProjId || !await saveBeforeLeaving()) return false;
  const pm = progress('Đang ghép cảnh…');
  try {
    const srcs = [], clips = [], [w,h] = vxResSize(...xrOut());
    const T = frameStartTimes();
    for (const scene of list) {
      const d = done.find(x=>x.id === scene.id && x.sig === scene.sig);
      const blob = d && await idbGet(vqKey(pid)+':'+d.id);
      if (!blob) throw new Error('Cần xuất lại ' + scene.name);
      pm.set('Đang đọc '+scene.name);
      const url = URL.createObjectURL(blob);
      let video;
      try {
        video = await vfOpenVideo(url);
        const dur = video.duration;
        if (!Number.isFinite(dur) || dur<=0) throw new Error('Không đọc được độ dài '+scene.name);
        const id = newId();
        srcs.push({id, name:scene.name, type:blob.type, buf:await blob.arrayBuffer(), dur, w:video.videoWidth, h:video.videoHeight});
        // A recorder or codec may pad the end. Do not accumulate that delay between scenes.
        clips.push({id:newId(),s:id,off:0,len:Math.min(dur,T[scene.b+1]-T[scene.a]),fit:'contain'});
      } finally { video?.remove(); URL.revokeObjectURL(url); }
    }
    if (!await createProject(w,h,S.projName+' · Bản ghép')) return false;
    S.bgVideo = {track:1,name:S.projName,srcs,clips};
    vtAfterEdit(); histReset(); atlShow(true);
    if (!await saveBeforeLeaving(true)) return false;
    toast('Đã ghép '+clips.length+' cảnh vào dự án mới. Chọn Xuất video để lưu cả tập.',4500);
    return true;
  } catch (e) { toast('Chưa ghép được · '+e.message,4500); return false; }
  finally { pm.close(); }
}
