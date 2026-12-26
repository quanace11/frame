/* ========= Persistence (IndexedDB) ========= */
let dbp = null, saveT = null, saving = false, saveAgain = false, storageOk = true;
function idbOpen() {
  if (!dbp) dbp = new Promise((res, rej) => {
    try { const r = indexedDB.open('frame-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }
    catch (e) { rej(e); }
  });
  return dbp;
}
async function idbPut(k, v) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }); }
async function idbGet(k) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readonly'); const r = tx.objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); tx.onabort = () => rej(tx.error || new Error('abort')); }); }
function setSaveState(t) { const el = $('#saveState'); el.textContent = t || (storageOk ? '✓ Đã lưu' : '⚠ Chưa lưu được'); el.title = storageOk ? 'Bài được tự lưu trên máy này' : 'Chưa lưu được, app sẽ thử lại. Nên Xuất ZIP để giữ bài'; }
// Big data (frame PNGs, audio, background video) lives in its own keys "blob:<project>:<name>" and is only
// rewritten when it changed. The project record keeps { ref: key } in its place, so an autosave after a
// stroke writes one PNG + a small JSON record instead of the whole project.
let saveBeat = 0;   // lúc việc lưu đang chạy tiến thêm được một bước (saveNow chờ theo nhịp này)
let savedBlobs = new Map(), savedBlobsProj = null, saveFails = 0, saveRetryT = null, saveWarned = false;
// A blob key is never rewritten with other bytes: changed data gets a new key (name~n), so a 🕘 auto-save point that
// copied an older project record still finds its PNG / audio. blobKeyOf = the key a buffer was saved / loaded under.
const blobKeyOf = new WeakMap(); let blobSeq = 0;
const blobPrefix = id => 'blob:' + id + ':';
const blobRange = id => IDBKeyRange.bound(blobPrefix(id), blobPrefix(id) + '￿');
function scheduleSave() { histSoon(); ckSoon(); clearTimeout(saveT); $('#saveState').textContent = 'Chưa lưu…'; saveT = setTimeout(autoSave, 1500); }
function autoSave() { if (stroke || playing) { saveT = setTimeout(autoSave, 1500); return; } saveT = null; saveProject(); }
async function idbBlobPut(rec, recKey, blobs, pid, gc, summary) {
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readwrite'), st = tx.objectStore('kv');
    for (const [k, v] of blobs) st.put(v, k);
    st.put(rec, recKey);
    // Publish the index and the data in one transaction, including for a new project.
    if (summary) {
      const read = st.get('projects');
      read.onsuccess = () => {
        const list = read.result || [], old = list.find(x => x.id === pid);
        if (old) Object.assign(old, summary); else list.push(summary);
        st.put(list, 'projects');
      };
    }
    // blobs still used by a 🕘 auto-save point (history.js, key 'hist:<pid>') are kept too
    if (gc) { const h = st.get(histKey(pid)); h.onsuccess = () => { const keep = histKeptKeys(h.result); const r = st.getAllKeys(blobRange(pid)); r.onsuccess = () => { for (const k of r.result) if (!gc.has(k) && !keep.has(k)) { st.delete(k); savedBlobs.delete(k); } }; }; }
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('abort'));
  });
}
async function resolveRef(v) { if (v && typeof v === 'object' && typeof v.ref === 'string') { if (savedBlobs.has(v.ref)) return savedBlobs.get(v.ref); const b = await idbGet(v.ref); if (b) { savedBlobs.set(v.ref, b); blobKeyOf.set(b, v.ref); } return b || null; } return v; }
async function resolveProjectRefs(p, pid) {
  savedBlobs = new Map(); savedBlobsProj = pid;
  for (const b of p.bgs || []) b.png = await resolveRef(b.png);
  for (const f of p.frames || []) { f.png = await resolveRef(f.png); f.col = await resolveRef(f.col); }
  for (const P of p.panos || []) for (const L of P.layers || []) L.png = await resolveRef(L.png);
  if (p.audio) { for (const k of ['music', 'voice']) if (p.audio[k]) p.audio[k].buf = await resolveRef(p.audio[k].buf); for (const v of [...(p.audio.voices || []), ...(p.audio.musics || [])]) v.buf = await resolveRef(v.buf); for (const v of [p.audio.voice, ...(p.audio.voices || [])]) if (v && v.src0) v.src0 = await resolveRef(v.src0); if (p.audio.kit) { for (const f of p.audio.kit.files || []) f.buf = await resolveRef(f.buf); if (p.audio.kit.ref) p.audio.kit.ref.buf = await resolveRef(p.audio.kit.ref.buf); } }
  if (p.pip) for (const v of p.pip.srcs || []) v.buf = await resolveRef(v.buf);
  if (p.bgVideo) { p.bgVideo.buf = await resolveRef(p.bgVideo.buf); for (const v of p.bgVideo.srcs || []) v.buf = await resolveRef(v.buf); }
  return p;
}
async function copyProjectBlobs(fromId, toId, rec) {
  const db = await idbOpen();
  const keys = await new Promise((res, rej) => { const tx = db.transaction('kv', 'readonly'), r = tx.objectStore('kv').getAllKeys(blobRange(fromId)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); tx.onabort = () => rej(tx.error || new Error('abort')); });
  for (const k of keys) { const v = await idbGet(k); await idbPut(blobPrefix(toId) + k.slice(blobPrefix(fromId).length), v); }
  const fix = o => { if (!o || typeof o !== 'object') return; if (typeof o.ref === 'string' && o.ref.startsWith(blobPrefix(fromId))) o.ref = blobPrefix(toId) + o.ref.slice(blobPrefix(fromId).length); else for (const k in o) if (k !== 'buf' || !(o[k] instanceof ArrayBuffer)) fix(o[k]); };
  fix(rec); return rec;
}
async function deleteProjectBlobs(id) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(blobRange(id)); tx.objectStore('kv').delete(histRange(id)); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('abort')); }); }
async function saveProject() {
  if (saving) { saveAgain = true; return; }
  saving = true; saveBeat = Date.now(); clearTimeout(saveRetryT); $('#saveState').textContent = 'Đang lưu…';
  try {
    for (const o of [...S.bgs, ...S.frames]) { await ensurePng(o, true); saveBeat = Date.now(); }
    if (!curProjId) setCurProj(newId());
    const pid = curProjId;
    if (savedBlobsProj !== pid) { savedBlobs = new Map(); savedBlobsProj = pid; }
    const dirty = [], live = new Set();
    const ref = (name, buf) => {
      if (!buf) return null; let k = blobKeyOf.get(buf);
      if (!(k && k.startsWith(blobPrefix(pid)) && savedBlobs.get(k) === buf) && !(k && dirty.some(d => d[0] === k))) { k = blobPrefix(pid) + name + '~' + (++blobSeq).toString(36) + Date.now().toString(36); blobKeyOf.set(buf, k); dirty.push([k, buf]); }
      live.add(k); return { ref: k };
    };
    // pieces cut from the same file share one stored blob (named after the first clip that uses it)
    const A = S.audio, bufName = new Map(), aref = (name, buf) => { if (!buf) return null; if (!bufName.has(buf)) bufName.set(buf, name); return ref(bufName.get(buf), buf); };
    const slim = a => a ? { ...a, buf: aref('m:' + (a === A.music ? 'music' : 'voice'), a.buf), ...(a.src0 ? { src0: aref('m:voice0', a.src0) } : {}) } : null;
    const data = {
      v: 2, W, H, cur: S.cur,
      bgs: S.bgs.map(b => ({ id: b.id, png: ref('b:' + b.id, b.png) })),
      name: S.projName || 'Dự án', poses: S.poses || [], marks: S.marks || [], fvm: S.fvm || null, refs: S.refs || null, ser: S.ser || null,
      frames: S.frames.map(f => ({ id: f.id, dur: f.dur, bgId: f.bgId, png: ref('f:' + f.id, f.png), col: ref('c:' + f.id, f.colPng), vec: f.vec, pp: f.pp || {}, ppKey: f.ppKey, ppK: f.ppK || null, ppE: f.ppE || null, ppEase: f.ppEase, texts: f.texts || [], cam: f.cam || null, shake: f.shake || 0, flash: !!f.flash, lip: f.lip || null, scene: f.scene || null, tr: f.tr || null, tre: f.tre || null, ghost: f.ghost || null, bgs: f.bgs || null, sl: f.sl || null, flt: f.flt || null, gl: f.gl || null, pan: f.pan || null, fire: f.fire || null, pt: f.pt || null, sn: f.sn || null, brand: f.brand || null, xn: f.xn || null, bb: f.bb || null, ig: f.ig || null, cw: f.cw || null, act: f.act || null, shot: f.shot || null, cq: f.cq || null, cn: f.cn || null, fc: f.fc || null, r3: f.r3 || null, c3: f.c3 || null, fv: f.fv || null, ps: f.ps || null, kb: f.kb || null, dh: f.dh || null, nh: f.nh || null })),
      panos: (S.panos || []).map(P => ({ id: P.id, name: P.name, w: P.w, gd: P.gd, layers: P.layers.map(L => ({ id: L.id, name: L.name, k: L.k, png: ref('n:' + L.id, L.png) })) })),
      audio: A ? { ...A, music: slim(A.music), musics: (A.musics || []).map((v, k) => ({ ...v, buf: aref('m:mu' + (v.id || k), v.buf) })), voice: slim(A.voice), voices: (A.voices || []).map((v, k) => ({ ...v, buf: aref('m:v' + (v.id || k), v.buf), ...(v.src0 ? { src0: aref('m:v0' + (v.id || k), v.src0) } : {}) })), kit: A.kit ? { ...A.kit, files: (A.kit.files || []).map(f => ({ ...f, buf: aref('m:k' + f.id, f.buf) })), ref: A.kit.ref ? { ...A.kit.ref, buf: aref('m:kref', A.kit.ref.buf) } : null } : A.kit } : null,
      bgVideo: S.bgVideo ? { ...S.bgVideo, buf: ref('m:video', S.bgVideo.buf), srcs: S.bgVideo.srcs ? S.bgVideo.srcs.map(v => ({ ...v, buf: ref('m:vs' + v.id, v.buf) })) : undefined } : null,
      pip: S.pip ? { clips: S.pip.clips, srcs: S.pip.srcs.map(v => ({ ...v, buf: ref('m:pv' + v.id, v.buf) })) } : null,
      pp: S.pp ? { parts: S.pp.parts.map(p => ({ ...ppPartMeta(p), png: p.png, alts: (p.alts || []).map(a => ({ png: a.png, ...ppAltMeta(a) })) })) } : null,
      rig: S.rig || null,
      ref: REF.c && REF.png ? { png: REF.png, cx: REF.cx, cy: REF.cy, scale: REF.scale, rot: REF.rot, opacity: REF.opacity, show: REF.show } : null
    };
    saveBeat = Date.now(); await histMaybeSnap(pid); saveBeat = Date.now();   // 🕘 every 10 min: keep the record being replaced as an auto-save point (before its blobs can be collected)
    const thumb = S.frames[0]?.thumb?.toDataURL('image/jpeg', 0.7) || '';
    const summary = { id: pid, name: data.name, updated: Date.now(), frames: data.frames.length, thumb,
      series: data.ser?.name || '', season: data.ser?.season || 1, episode: data.ser?.ep || 0 };
    await idbBlobPut(data, 'project:' + pid, dirty, pid, live, summary);
    for (const [k, v] of dirty) savedBlobs.set(k, v);
    storageOk = true; saveFails = 0; saveWarned = false; setSaveState(); syncSoon(SYNC_AFTER_SAVE); stoCheckSoon();
  } catch (e) {
    // never give up for good: a full disk or a busy tab can recover, so retry with a growing delay
    console.error(e); storageOk = false; setSaveState();
    saveFails++; clearTimeout(saveRetryT); saveRetryT = setTimeout(saveProject, Math.min(60000, 3000 * 2 ** (saveFails - 1)));
    if (!saveWarned) { saveWarned = true; toast('⚠ Chưa lưu được vào máy (có thể máy hết dung lượng). App sẽ tự thử lại — nên Xuất ZIP để giữ bài.', 5000); }
  }
  saving = false;
  if (saveAgain) { saveAgain = false; saveProject(); }
}
// save right now and wait until it is really written (also a save that was already running + the one queued after it).
// maxMs = longest time WITHOUT PROGRESS: a slow machine that is still writing frame after frame is not a failed save
// (it used to be 8 s in total, so on a busy machine "new project" stopped with "Chưa lưu xong" while the save was going fine)
async function saveNow(maxMs = 8000) {
  const t0 = Date.now(), late = () => Date.now() >= Math.max(t0, saveBeat) + maxMs; let n = 0;
  do {
    clearTimeout(saveT); saveT = null;
    saveProject(); // also queues a fresh snapshot when an older write is in flight
    while (saving || saveAgain) {
      if (late()) return false;
      await new Promise(r => setTimeout(r, 25));
    }
    if (!storageOk) return false;
  } while (saveT && (++n < 4 || Date.now() < t0 + maxMs));   // edited again while saving: once more, but never for ever
  return !saveT;
}
async function saveBeforeLeaving(force = false) {
  if (!curProjId) return true;
  if (stroke) strokeEnd();
  if (floating) commitFloating();
  if (!force && !saveT && !saving && !saveAgain && !saveFails && storageOk) return true;
  if (await saveNow()) return true;
  saveFailureDialog(); return false;
}
function saveFailureDialog() {
  modal({ title: 'Chưa lưu xong', html: '<p>Vẫn giữ bài đang mở. Hãy sao lưu ZIP trước khi thử lại.</p>',
    buttons: [{ label: 'Ở lại' }, { label: 'Xuất ZIP', primary: true, value: true }]
  }).then(zip => { if (zip) exportZip(); });
}
function cancelProjectPreview() {
  if (playing) stopPlay(); else cancelPlayBuild();
  clearTimeout(thumbT); thumbQ.clear();
}
async function loadProjectData(p) {
  cancelProjectPreview();
  W = p.W; H = p.H; setupWorkCanvases();
  S.bgs = p.bgs.map(b => ({ kind: 'bg', id: b.id, ver: 0, png: b.png || null, pngVer: 0, canvas: null }));
  S.frames = p.frames.map(f => ({ kind: 'char', id: f.id, dur: f.dur, bgId: f.bgId, ver: 0, png: f.png || null, pngVer: 0, canvas: null, col: null, colPng: f.col || null, colVer: 0, colPngVer: 0, thumb: null, play: null, playKey: '', vec: f.vec || [], pp: f.pp || {}, ppKey: f.ppKey, ppK: f.ppK || null, ppE: f.ppE || null, ppEase: f.ppEase, texts: f.texts || [], cam: f.cam || null, shake: f.shake || 0, flash: !!f.flash, lip: f.lip || null, scene: f.scene || undefined, tr: f.tr || undefined, tre: f.tre || undefined, ghost: f.ghost || undefined, bgs: f.bgs || undefined, sl: f.sl || undefined, flt: f.flt || undefined, gl: f.gl || undefined, pan: f.pan || undefined, fire: f.fire || undefined, pt: f.pt || undefined, sn: f.sn || undefined, brand: f.brand || undefined, xn: f.xn || undefined, bb: f.bb || undefined, ig: f.ig || undefined, cw: f.cw || undefined, act: f.act || undefined, shot: f.shot || undefined, cq: f.cq || undefined, cn: f.cn || undefined, fc: f.fc || undefined, r3: f.r3 || undefined, ps: f.ps || undefined, kb: f.kb || undefined, dh: f.dh || undefined, nh: f.nh || undefined, c3: f.c3 || undefined, fv: f.fv || undefined }));
  S.panos = (p.panos || []).map(P => ({ ...P, layers: (P.layers || []).filter(L => L.png) })); PN_CV.clear(); await panoReady();
  S.audio = p.audio || null; kxCheck(); S.bgVideo = p.bgVideo || null; bgVideoSetup(); S.pip = p.pip && p.pip.clips && p.pip.clips.length ? p.pip : null; pipSetup();
  S.projName = p.name || S.projName || 'Dự án'; S.poses = p.poses || []; S.marks = Array.isArray(p.marks) ? p.marks : []; S.fvm = rjObj(p.fvm) ? p.fvm : null; S.ser = p.ser && typeof p.ser === 'object' ? p.ser : null; MK.loop = null; S.refs = p.refs && Array.isArray(p.refs.imgs) ? p.refs : null; if (typeof rbSync === 'function') rbSync();
  loaded.length = 0; loadedBg.length = 0; undoStack.length = 0; redoStack.length = 0; undoBytes = 0;
  if (S.bgs.length <= MAX_BG) for (const b of S.bgs) await ensureLoaded(b);   // more (e.g. video frames): loaded when shown
  for (const f of S.frames) if (!S.bgs.find(b => b.id === f.bgId)) { const b = newBgObj(); S.bgs.push(b); f.bgId = b.id; }
  S.cur = clamp(p.cur || 0, 0, S.frames.length - 1);
  S.rig = p.rig || null;
  S.pp = null; ppSetup = null; ppSel = null;
  if (p.pp && p.pp.parts) {
    const parts = [];
    const dec = async png => { const bmp = await decodePng(png); const c = makeCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0); bmp.close && bmp.close(); return c; };
    for (const q of p.pp.parts) { try { const c = await dec(q.png); const alts = []; for (const a of (q.alts || [])) { try { alts.push({ c: await dec(a.png), png: a.png, ...ppAltMeta(a) }); } catch (e) { softFail('persistence:125', e); } } parts.push({ ...q, c, alts }); } catch (e) { console.error(e); } }
    S.pp = { parts };
  }
  clearRef(true);
  if (p.ref && p.ref.png) {
    try {
      const bmp = await decodePng(p.ref.png); const c = makeCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0); bmp.close && bmp.close();
      Object.assign(REF, { c, png: p.ref.png, cx: p.ref.cx, cy: p.ref.cy, scale: p.ref.scale, rot: p.ref.rot, opacity: p.ref.opacity, show: p.ref.show !== false });
    } catch (e) { console.error(e); }
  }
  updateRefUI();
  resizeView();
  await ensureLoaded(curFrame());
  for (const f of S.frames) await drawThumb(f);
  buildStrip(); await selectFrame(S.cur); updUndoBtns(); histReset();
}
function newProject(w, h) {
  cancelProjectPreview();
  W = w; H = h; setupWorkCanvases();
  S.frames.forEach(freeFrame);
  S.bgs.forEach(b => { if (b.canvas) b.canvas.width = 0; });
  loaded.length = 0; undoStack.length = 0; redoStack.length = 0; undoBytes = 0;
  const b = newBgObj(); S.bgs = [b];
  const f = newFrameObj(b.id); S.frames = [f]; loaded.push(f);
  clearRef(true); updateRefUI(); S.rig = null; S.pp = null; ppSetup = null; ppSel = null; S.audio = null; S.bgVideo = null; bgVideoSetup(); S.pip = null; pipSetup();
  S.panos = []; PN_CV.clear(); S.marks = []; S.fvm = null; MK.loop = null; S.refs = null; S.ser = null; if (typeof rbSync === 'function') rbSync();
  S.cur = 0; setLayer(S.lineLayer === 'vec' ? 'vec' : 'char'); resizeView(); drawThumb(f); buildStrip(); updUndoBtns(); requestRender(); scheduleSave(); histReset();
}

