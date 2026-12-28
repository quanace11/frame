/* ========= Export / import ========= */
let downloadsApi = null;
(async () => { try { if (window.claude && window.claude.use) downloadsApi = await window.claude.use('downloads'); } catch (e) { downloadsApi = null; } })();
async function deliverFile(blob, filename) {
  if (downloadsApi) {
    try { await downloadsApi.save({ filename, data: blob }); toast('Đã lưu ' + filename); return true; }
    catch (err) {
      const code = err && err.code;
      if (code === 'declined') { toast('Đã huỷ lưu'); return false; }
      if (code === 'rate_limited') { toast('Đang có hộp thoại lưu khác — thử lại sau'); return false; }
      if (code === 'too_large') { toast('File quá lớn để lưu tại đây'); return false; }
    }
  }
  try {
    const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPad|iPhone|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) {
      await navigator.share({ files: [file], title: filename }); return true;
    }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
    return true;
  } catch (e) { toast('Trình duyệt này chặn tải file'); return false; }
}
function stamp() { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; }
// 🔊 sound + video in the ZIP backup: S.audio (music, voices, SFX, subtitles), S.bgVideo, S.pip go into timing.media as JSON;
// every audio/video buffer becomes its own file media/mN (the same buffer shared by several clips = 1 file) and is
// written as {$z: name}. Live objects (AudioBuffer, <video>) are left out: the app rebuilds them after loading.
function zipMediaOut(files) {
  const names = new Map(); let n = 0;
  const rep = (k, v) => {
    if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) {
      if (!names.has(v)) { const name = `media/m${++n}.bin`; names.set(v, name); files.push({ name, data: v instanceof ArrayBuffer ? new Uint8Array(v) : new Uint8Array(v.buffer, v.byteOffset, v.byteLength) }); }
      return { $z: names.get(v) };
    }
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) !== Object.prototype) return undefined;
    return v;
  };
  return JSON.parse(JSON.stringify({ audio: S.audio || null, bgVideo: S.bgVideo || null, pip: S.pip || null }, rep));
}
function zipMediaIn(m, zbuf) {
  if (!m) return { audio: null, bgVideo: null, pip: null };
  const walk = o => {
    if (Array.isArray(o)) return o.map(walk);
    if (!o || typeof o !== 'object') return o;
    if (typeof o.$z === 'string') return zbuf(o.$z);
    const r = {}; for (const k in o) r[k] = walk(o[k]); return r;
  };
  return { audio: walk(m.audio || null), bgVideo: walk(m.bgVideo || null), pip: walk(m.pip || null) };
}
async function exportZip(options) {
  const compact=options?.compact===true;
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating();
  const pm = progress('Đang chuẩn bị…');
  try {
    const files = [];
    const blankBuf = new Uint8Array(await (await toBlob(makeCanvas())).arrayBuffer());
    const bgOrder = [];
    S.frames.forEach(f => { if (!bgOrder.includes(f.bgId)) bgOrder.push(f.bgId); });
    const bgFile = new Map();
    for (let i = 0; i < bgOrder.length; i++) {
      const b = S.bgs.find(x => x.id === bgOrder[i]); await ensureLoaded(b); await ensurePng(b);
      const name = `layers/bg_${String(i + 1).padStart(2, '0')}.png`; bgFile.set(b.id, name);
      files.push({ name, data: b.png ? new Uint8Array(b.png) : blankBuf });
    }
    await panoReady(); const comp = makeCanvas(), cx = comp.getContext('2d');
    const meta = [];
    for (let i = 0; i < S.frames.length; i++) {
      pm.set(`Frame ${i + 1}/${S.frames.length}`);
      const f = S.frames[i], b = bgOf(f), n = String(i + 1).padStart(3, '0');
      await ensureLoaded(f); await ensurePng(f);
      if(!compact){
        cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H);
        drawPano(cx, f);
        if (b && b.canvas) cx.drawImage(b.canvas, 0, 0);
        if (f.col) cx.drawImage(f.col, 0, 0);
        if (f.canvas) cx.drawImage(f.canvas, 0, 0);
        if (S.pp && S.showPP) drawPuppet(cx, f.pp, f.lip);
        drawVec(cx, f.vec); if (f.texts && f.texts.length) drawTexts(cx, f, null);
        const compBuf = new Uint8Array(await (await toBlob(comp)).arrayBuffer());
        files.push({ name: `frames/frame_${n}.png`, data: compBuf });
      }
      files.push({ name: `layers/char_${n}.png`, data: f.png ? new Uint8Array(f.png) : blankBuf });
      let colorName = null;
      if (f.colPng) { colorName = `layers/color_${n}.png`; files.push({ name: colorName, data: new Uint8Array(f.colPng) }); }
      let linesName = null;
      if (f.vec.length) {
        cx.clearRect(0, 0, W, H); drawVec(cx, f.vec);
        linesName = `layers/lines_${n}.png`;
        files.push({ name: linesName, data: new Uint8Array(await (await toBlob(comp)).arrayBuffer()) });
      }
      meta.push({ index: i + 1, id: f.id, file: compact?undefined:`frames/frame_${n}.png`, char_layer: `layers/char_${n}.png`, color_layer: colorName, lines_layer: linesName, bg_layer: bgFile.get(f.bgId), duration_ms: f.dur,
        pp: f.pp || {}, ppKey: f.ppKey, ppK: f.ppK || null, ppE: f.ppE || null, ppEase: f.ppEase, texts: f.texts || [], camera: camAt(i), cam_key: f.cam || null, shake: f.shake || 0, flash: !!f.flash, lip: f.lip || null, scene: f.scene || null, tr: f.tr || null, tre: f.tre || null, ghost: f.ghost || null, bgs: f.bgs || null, sl: f.sl || null, flt: f.flt || null, gl: f.gl || null, pan: f.pan || null, fire: f.fire || null, pt: f.pt || null, sn: f.sn || null, brand: f.brand || null, xn: f.xn || null, bb: f.bb || null, ig: f.ig || null, cw: f.cw || null, act: f.act || null, shot: f.shot || null, cq: f.cq || null, cn: f.cn || null, fc: f.fc || null, r3: f.r3 || null, c3: f.c3 || null, fv: f.fv || null, ps: f.ps || null, kb: f.kb || null, dh: f.dh || null, nh: f.nh || null,
        vector: f.vec.map(st => ({ id: st.id, c: st.c, w: +(+st.w || 0).toFixed(2), a: st.a, ...vecXtra(st), pts: st.pts.map(q => [+q.x.toFixed(1), +q.y.toFixed(1)]) })) });
    }
    comp.width = 0;
    const total = S.frames.reduce((a, f) => a + f.dur, 0);
    let ppMeta = null;
    if (S.pp && S.pp.parts.length) {
      ppMeta = { parts: [] };
      for (const pt of S.pp.parts) {
        const name = `puppet/part_${pt.id}.png`; files.push({ name, data: new Uint8Array(pt.png) });
        const alts = (pt.alts || []).map((a, k) => { const an = `puppet/part_${pt.id}_v${k + 1}.png`; files.push({ name: an, data: new Uint8Array(a.png) }); return { file: an, ...ppAltMeta(a) }; });
        ppMeta.parts.push({ ...ppPartMeta(pt), file: name, alts });
      }
    }
    const panos = (S.panos || []).map(P => ({ id: P.id, name: P.name, w: P.w, gd: P.gd, layers: P.layers.map(L => { const file = `pano/${P.id}_${L.id}.png`; files.push({ name: file, data: new Uint8Array(L.png) }); return { id: L.id, name: L.name, k: L.k, file }; }) }));
    const fonts = await ufZipOut(files);   // ⭐ font riêng đang dùng (fonts.js)
    const media = zipMediaOut(files);   // 🔊 nhạc, giọng, tiếng động, phụ đề, nền video, hình trong hình
    let ref = null;   // ảnh mờ đồ theo
    if (REF.c && REF.png) { files.push({ name: 'ref/ref.png', data: new Uint8Array(REF.png) }); ref = { file: 'ref/ref.png', cx: REF.cx, cy: REF.cy, scale: REF.scale, rot: REF.rot, opacity: REF.opacity, show: REF.show }; }
    const timing = { fonts, media, poses: S.poses || [], rig: S.rig || null, ref, app: 'frame-studio', projectName: S.projName, version: 1, width: W, height: H, total_ms: total, frames: meta, backgrounds: bgOrder.map(id => bgFile.get(id)), puppet: ppMeta, panos, refs: S.refs || null, ser: S.ser || null, fvm: S.fvm || null, marks: mkList().map(({ m, i }) => ({ frame: i + 1, name: m.name, col: m.col })) };
    const enc = new TextEncoder();
    files.unshift({ name: 'timing.json', data: enc.encode(JSON.stringify(timing, null, 2)) });
    files.push({ name: 'README.txt', data: enc.encode(
`Frame Studio – bản sao lưu dự án
Mở lại: Frame Studio > Menu > Tệp > Mở từ ZIP. Mọi thứ quay về như lúc xuất (hình, nhân vật, chữ, camera, hiệu ứng, âm thanh, video).
${compact?'Bản gọn không kèm ảnh xem nhanh đã ghép.':`frames/   : ảnh xem nhanh từng frame đã ghép, ${W}x${H} (chỉ để xem, không cần khi mở lại)`}
layers/   : lớp nền (bg_XX), lớp nhân vật (char_XXX), lớp màu (color_XXX), lớp nét vector đã vẽ ra (lines_XXX)
puppet/   : hình các mảnh nhân vật ghép
pano/     : các lớp nền dài
fonts/    : font riêng đang dùng
ref/      : ảnh mờ đồ theo
media/    : nhạc, giọng, tiếng động, nền video, video hình trong hình
timing.json : thứ tự frame, thời lượng (duration_ms) và mọi thông tin còn lại của dự án
Muốn ra video: mở dự án rồi bấm 🎬 Xuất video ngay trong app.
`) });
    pm.set('Đang đóng gói ZIP…');
    const blob = makeZip(files);
    pm.close();
    const mb = (blob.size / 1048576).toFixed(1);
    await modal({ title: 'Xuất xong', html: `<p>${S.frames.length} frame · ${(total / 1000).toFixed(1)} giây · ${mb} MB</p><p>File ZIP này là bản sao lưu đầy đủ (cả âm thanh và video). Mở lại bằng Menu → Tệp → Mở từ ZIP.</p>`,
      buttons: [{ label: 'Đóng', value: null }, { label: 'Lưu file ZIP', primary: true, action: async () => { await deliverFile(blob, `frame-studio-${stamp()}.zip`); zipNoteDone(); } }] });
  } catch (e) { pm.close(); console.error(e); toast('Lỗi khi xuất: ' + e.message, 3500); }
}
async function importZip(file) {
  const pm = progress('Đang đọc ZIP…');
  try {
    const z = await readZip(file);
    const tj = z.get('timing.json'); if (!tj) throw new Error('ZIP không có timing.json của Frame Studio');
    const t = JSON.parse(new TextDecoder().decode(tj));
    if (t.app !== 'frame-studio') throw new Error('ZIP không phải dự án Frame Studio');
    const bgs = [], bgIdByFile = new Map();
    for (const name of t.backgrounds) { const id = newId(); bgIdByFile.set(name, id); const d = z.get(name); bgs.push({ id, png: d ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : null }); }
    const seenId = new Set();   // keep frame ids: sound clips, marks, PiP clips are pinned to them
    const frames = t.frames.map(fr => {
      const d = z.get(fr.char_layer);
      let bgId = bgIdByFile.get(fr.bg_layer);
      if (!bgId) { bgId = newId(); bgs.push({ id: bgId, png: null }); }
      const vecIds = new Set();   // giữ id nét: ✨ Vẽ giữa ghép nét theo id, 🦴 rig nhớ nét mắt/miệng theo id
      const vec = (fr.vector || []).map(st => ({ id: st.id && !vecIds.has(st.id) ? (vecIds.add(st.id), st.id) : newId(), c: st.c, w: st.w, a: st.a, ...vecXtra(st), pts: st.pts.map(([x, y]) => ({ x, y })) }));
      const dc = fr.color_layer && z.get(fr.color_layer);
      return { id: fr.id && !seenId.has(fr.id) ? (seenId.add(fr.id), fr.id) : newId(), dur: fr.duration_ms || 100, bgId, vec, col: dc ? dc.buffer.slice(dc.byteOffset, dc.byteOffset + dc.byteLength) : null, pp: fr.pp || {}, ppKey: fr.ppKey, ppK: fr.ppK || undefined, ppE: fr.ppE || undefined, ppEase: fr.ppEase, texts: fr.texts || [], cam: fr.cam_key || null, shake: fr.shake || 0, flash: !!fr.flash, lip: fr.lip || null, scene: fr.scene || undefined, tr: fr.tr || undefined, tre: fr.tre || undefined, ghost: fr.ghost || undefined, bgs: fr.bgs || undefined, sl: fr.sl || undefined, flt: fr.flt || undefined, gl: fr.gl || undefined, pan: fr.pan || undefined, fire: fr.fire || undefined, pt: fr.pt || undefined, sn: fr.sn || undefined, brand: fr.brand || undefined, xn: fr.xn || undefined, bb: fr.bb || undefined, ig: fr.ig || undefined, cw: fr.cw || undefined, act: fr.act || undefined, shot: fr.shot || undefined, cq: fr.cq || undefined, cn: fr.cn || undefined, fc: fr.fc || undefined, r3: fr.r3 || undefined, c3: fr.c3 || undefined, fv: fr.fv || undefined, ps: fr.ps || undefined, kb: fr.kb || undefined, dh: fr.dh || undefined, nh: fr.nh || undefined, png: d ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : null };
    });
    if (!frames.length) throw new Error('ZIP không có frame nào');
    pm.set('Đang mở…');
    let ppData = null;
    const zbuf = f2 => { const d = z.get(f2); return d ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : null; };
    if (t.puppet && t.puppet.parts) ppData = { parts: t.puppet.parts.map(q => ({ ...q, png: zbuf(q.file), alts: (q.alts || []).map(a => ({ png: zbuf(a.file), ...ppAltMeta(a) })).filter(a => a.png) })).filter(q => q.png) };
    const panos = (t.panos || []).map(P => ({ id: P.id, name: P.name, w: P.w, gd: P.gd, layers: (P.layers || []).map(L => ({ id: L.id, name: L.name, k: L.k, png: zbuf(L.file) })).filter(L => L.png) }));
    const marks = (t.marks || []).filter(m => frames[(m.frame | 0) - 1]).map(m => ({ id: newId(), at: frames[(m.frame | 0) - 1].id, name: String(m.name || ''), col: m.col || '#ffb21e' }));
    await ufZipIn(t.fonts, zbuf);
    const media = zipMediaIn(t.media, zbuf);
    if (!await saveBeforeLeaving()) { pm.close(); return; }
    setCurProj(newId());
    S.projName = t.projectName || file.name?.replace(/\.zip$/i, '') || 'Dự án từ ZIP';
    await loadProjectData({ ...media, W: t.width, H: t.height, cur: 0, bgs, frames, poses: Array.isArray(t.poses) ? t.poses : [], rig: t.rig || null, ref: t.ref ? { ...t.ref, png: zbuf(t.ref.file) } : null, pp: ppData, panos, marks, refs: t.refs || null, ser: t.ser || null, fvm: t.fvm || null });
    S.frames.forEach(f => f.pngVer = 0); S.bgs.forEach(b => b.pngVer = 0);
    pm.close(); { const q = asFilm(), t = asFilmText(q); toast('Đã mở dự án' + (t ? (q.flat ? '. ⚠ ' : ': ') + t : ''), t ? 4500 : undefined); } scheduleSave();
  } catch (e) { pm.close(); console.error(e); toast('Không mở được: ' + e.message, 3500); }
}
$('#imgFile').addEventListener('change', async e => {
  const fs0 = [...e.target.files]; e.target.value = ''; if (!fs0.length) return;
  const fs = await fscTakeChars(fs0), f = fs[0]; if (!f) return;   // 📮 file nhân vật (.fschar.png) → nhận như Hộp thư
  if (await mlRoute(fs)) return;   // 📥 nhiều lớp / ZIP / SVG (layer-import.js)
  let bmp;
  try { bmp = await createImageBitmap(f); } catch (err) { toast('Không đọc được ảnh'); return; }
  openImport(bmp);
});
$('#importBtn').addEventListener('click', () => { if (playing) stopPlay(); $('#imgFile').click(); });

