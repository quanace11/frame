/* ===== 🏷 Kênh của tôi (bộ nhận diện kênh: tên, 3 màu, kiểu chữ tiêu đề, logo, 1 Mở đầu + 1 Kết thúc dùng lại) =====
   Lưu THEO MÁY ở IndexedDB khoá `brand-kit` (không nằm trong dự án): `BR = {name, cols: [3 màu], ts: kiểu chữ (comic/bubble/shout/caption),
   intro, outro}`; mỗi đoạn = `{v (phiên bản = giờ lưu), w, h, frames: [{dur, img (dataURL JPEG của frame đã vẽ phẳng), texts, cam, tr, tre, flt, sl,
   shake, flash}]}`. Chữ giữ là chữ (không vẽ vào ảnh) để khi chèn lấy kiểu chữ kênh và thay `{kênh}` bằng tên kênh.
   Lấy đoạn từ frame ☑ chọn nhiều, không thì cảnh đang xem (`brSrcIdx`). Chèn (`brInsert`) = frame mới, mỗi frame 1 nền riêng chứa ảnh, frame có
   `f.brand = {k: intro|outro, v}` (H_FKEYS, lưu + ZIP), đầu đoạn có tên cảnh; 1 bước undo (`ppSnapStep`). Sửa bộ nhận diện KHÔNG đổi dự án cũ:
   `brStale()` so `v`, nút 🔄 Cập nhật trong dự án này bỏ frame `brand` cũ rồi chèn bản mới. Dự án mới: ô tích trong 📁 Dự án (`brNewRowHtml`).
   Logo = logo kênh có sẵn (`vxLogo`, logo.js). 📤 Xuất / 📥 Nhập 1 file `.fsbrand.json` (kèm logo) để mang sang máy khác;
   bật ☁ thì tự đi theo (machine-sync.js; logo kênh ở localStorage thì chưa). */
const BR_KEY = 'brand-kit', BR_MAX = 90;
const BR_STYLES = { comic: 'Truyện tranh', bubble: 'Bóng thoại', shout: 'Hét to', caption: 'Phụ đề' };
const BR_KIND = { intro: '🎬 Mở đầu', outro: '🏁 Kết thúc' };
let BR = { name: '', cols: ['#ffe14d', '#e0141e', '#111111'], ts: 'comic', intro: null, outro: null };
async function brLoad() { try { const o = await idbGet(BR_KEY); if (o && typeof o === 'object') BR = { ...BR, ...o }; } catch (e) { /* no IDB */ } return BR; }
async function brSave() { try { await idbPut(BR_KEY, BR); msyChanged(); return true; } catch (e) { toast('Không lưu được bộ nhận diện kênh: ' + e.message, 3000); return false; } }
setTimeout(brLoad, 0);   // after the whole script (idb helpers are further down)
const brEsc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// frames to save as a clip: ☑ selected frames, else the scene being viewed
function brSrcIdx() {
  if (msel && msel.size) { const ix = S.frames.map((f, i) => msel.has(f.id) ? i : -1).filter(i => i >= 0); if (ix.length) return { ix, label: `${ix.length} frame ☑ đã chọn` }; }
  const s = sceneList().find(c => S.cur >= c.a && S.cur <= c.b) || { a: 0, b: S.frames.length - 1, name: 'Cảnh 1' }, ix = [];
  for (let i = s.a; i <= s.b; i++) ix.push(i);
  return { ix, label: `cảnh "${s.name}" (${ix.length} frame)` };
}
const brJ = v => v == null ? null : JSON.parse(JSON.stringify(v));
async function brCapture(kind) {
  const { ix } = brSrcIdx(); if (!ix.length) return false;
  if (ix.length > BR_MAX) { toast(`Tối đa ${BR_MAX} frame cho 1 đoạn`, 3000); return false; }
  const pm = progress('Đang lưu đoạn…'); const c = makeCanvas(), x = c.getContext('2d'), frames = [];
  try {
    await panoReady();
    for (const i of ix) {
      const f = S.frames[i]; await ensureLoaded(f); const bg = bgOf(f); if (bg) await ensureLoaded(bg); await ghostLoad(f);
      drawFrameBase(x, f, bg, false); evictSoon();
      frames.push({ dur: f.dur, img: c.toDataURL('image/jpeg', 0.9), texts: brJ(f.texts || []), cam: brJ(f.cam), tr: brJ(f.tr), tre: brJ(f.tre), flt: brJ(f.flt), sl: brJ(f.sl), shake: f.shake || 0, flash: !!f.flash });
    }
  } finally { pm.close(); c.width = 0; }
  BR[kind] = { v: Date.now(), w: W, h: H, frames };
  return brSave();
}
const brImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('ảnh hỏng')); im.src = src; });
// text of the clip in this project: channel style + name, scaled when the project size differs
function brText(t, k, cl) {
  const o = { ...t, id: t.id || newId() };
  o.x = W / 2 + (t.x - cl.w / 2) * k; o.y = H / 2 + (t.y - cl.h / 2) * k; o.size = Math.round((t.size || 90) * k);
  if (BR.ts) o.style = BR.ts;
  if (o.str && BR.name) o.str = String(o.str).replace(/\{kênh\}/g, BR.name);
  return o;
}
async function brMakeFrames(kind) {
  const cl = BR[kind]; if (!cl || !cl.frames || !cl.frames.length) return [];
  const same = cl.w === W && cl.h === H, k = Math.min(W / cl.w, H / cl.h), out = [], ids = new Map();
  for (const q of cl.frames) {
    const b = newBgObj(), x = b.canvas.getContext('2d'), im = await brImg(q.img), s = Math.max(W / im.width, H / im.height);
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s); b.ver++;
    S.bgs.push(b);
    const f = newFrameObj(b.id); f.dur = q.dur || 100; f.brand = { k: kind, v: cl.v };
    // texts keep one id per clip run (animations play once over the run), a new id per insert
    f.texts = (q.texts || []).map(t => { const o = brText(t, k, cl); if (t.id) { if (!ids.has(t.id)) ids.set(t.id, newId()); o.id = ids.get(t.id); } return o; });
    if (same && q.cam) f.cam = brJ(q.cam);
    for (const key of ['tr', 'tre', 'flt', 'sl']) if (q[key]) f[key] = brJ(q[key]);
    if (q.shake) f.shake = q.shake; if (q.flash) f.flash = true;
    loaded.push(f); out.push(f);
  }
  out[0].scene = BR_KIND[kind].replace(/^\S+ /, '🏷 ');
  return out;
}
const brHas = kind => !!(BR[kind] && BR[kind].frames && BR[kind].frames.length);
const brIn = kind => S.frames.filter(f => f.brand && f.brand.k === kind);
const brStale = kind => brHas(kind) && brIn(kind).some(f => f.brand.v !== BR[kind].v);
// put the channel intro (at the start) / outro (at the end) into this project; an older copy is replaced. One undo step.
async function brInsert(kinds) {
  kinds = kinds.filter(brHas); if (!kinds.length) { toast('Chưa lưu Mở đầu / Kết thúc của kênh'); return 0; }
  const pm = progress('Đang chèn…'); let n = 0;
  try {
    await ppSnapStep(async () => {
      const added = [], cur = curFrame();
      for (const kind of kinds) {
        const old = brIn(kind);
        if (old.length) S.frames = S.frames.filter(f => !old.includes(f));
        const fr = await brMakeFrames(kind); added.push(...fr); n += fr.length;
        if (kind === 'intro') { if (S.frames[0] && !S.frames[0].scene) S.frames[0].scene = 'Cảnh 1'; S.frames.unshift(...fr); }
        else S.frames.push(...fr);
      }
      S.cur = Math.max(0, S.frames.indexOf(cur));
      return { addedFrames: added };
    });
  } finally { pm.close(); }
  await selectFrame(clamp(S.cur, 0, S.frames.length - 1)); evictSoon();
  return n;
}
// remove the channel frames (an empty project keeps one blank frame)
async function brRemove(kind) {
  const old = brIn(kind); if (!old.length) return;
  await ppSnapStep(async () => {
    const cur = curFrame(); S.frames = S.frames.filter(f => !old.includes(f));
    if (!S.frames.length) { const f = newFrameObj(S.bgs[0] ? S.bgs[0].id : (() => { const b = newBgObj(); S.bgs.push(b); return b.id; })()); loaded.push(f); S.frames = [f]; }
    S.cur = Math.max(0, S.frames.indexOf(cur));
  });
  await selectFrame(clamp(S.cur, 0, S.frames.length - 1));
}
// ＋ title text in the channel style at the frame being viewed (automatic undo)
function brAddTitle() {
  const cam = camEdit(S.cur), f = curFrame(), cap = BR.ts === 'caption';
  const t = { id: newId(), str: BR.name || 'Tên kênh', x: cam.x, y: cam.y - H / (cam.z * 4), size: cap ? 70 : 120, color: BR.cols[0] || '#ffe14d', style: BR.ts || 'comic', rot: BR.ts === 'comic' ? -4 : 0, an: 'pop' };
  f.texts = (f.texts || []).concat([t]); f.ver++; queueThumbFor(f); scheduleSave(); requestRender(); fxSyncBar();
  toast('Đã thêm chữ tên kênh ở frame này');
}
function brFav() {
  const l = favList().slice(), add = BR.cols.filter(c => !l.includes(c));
  favSet(add.concat(l), add.length ? `Đã đưa ${add.length} màu kênh lên đầu Màu hay dùng` : 'Màu kênh đã có trong Màu hay dùng');
}
// 📤 / 📥 one file for another device (kit + channel logo)
async function brExportFile() {
  const blob = new Blob([JSON.stringify({ fsbrand: 1, kit: BR, logo: vxLogo })], { type: 'application/json' });
  const nm = (BR.name || 'kenh').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\w-]+/g, '-').slice(0, 30) || 'kenh';
  return deliverFile(blob, `${nm}.fsbrand.json`);
}
async function brImportText(txt) {
  let o; try { o = JSON.parse(txt); } catch (e) { o = null; }
  if (!o || o.fsbrand !== 1 || !o.kit) { toast('File không phải bộ nhận diện kênh (.fsbrand.json)', 3000); return false; }
  const k = o.kit; BR = { name: String(k.name || '').slice(0, 60), cols: Array.isArray(k.cols) ? k.cols.slice(0, 3) : BR.cols, ts: BR_STYLES[k.ts] ? k.ts : 'comic', intro: k.intro || null, outro: k.outro || null };
  if (o.logo && typeof o.logo === 'object') { vxLogo = { ...vxLogo, ...o.logo }; logoSave(); await logoReady(); }
  await brSave(); requestRender(); return true;
}
function brPickFile() {
  return new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => { const f = inp.files && inp.files[0]; res(f ? await brImportText(await f.text()) : false); };
    inp.click();
  });
}
// 📁 Dự án: tick box for a new project
const brNewRowHtml = () => (brHas('intro') || brHas('outro')) ? `<label class="brNew"><input type="checkbox" id="brNew" checked> 🏷 Thêm mở đầu và kết thúc của kênh</label>` : '';
const brNewOn = ov => { const c = ov && ov.querySelector('#brNew'); return !!(c && c.checked); };
async function brAddToNew() { const n = await brInsert(['intro', 'outro']); if (n) { histReset(); scheduleSave(); } }
function brClipHtml(kind) {
  const cl = BR[kind], has = brHas(kind), inP = brIn(kind).length, stale = brStale(kind);
  const sec = has ? (cl.frames.reduce((s, q) => s + (q.dur || 0), 0) / 1000).toFixed(1) : 0;
  return `<div class="brClip" data-brk="${kind}"><div class="brThumb">${has ? `<img src="${cl.frames[0].img}" alt="">` : '<span>—</span>'}</div>
    <div class="brInfo"><b>${BR_KIND[kind]}</b><span class="lbl">${has ? `${cl.frames.length} frame · ${sec} giây · lưu ${new Date(cl.v).toLocaleDateString('vi-VN')}` : 'Chưa lưu'}</span>
    <span class="lbl brSt">${inP ? (stale ? '⚠ Dự án này đang dùng bản cũ' : '✓ Có trong dự án này') : ''}</span>
    <div class="brBtns"><button class="chip small" data-bra="save">💾 Lưu từ frame đang chọn</button>${has ? `<button class="chip small" data-bra="ins">${inP ? '🔄 Cập nhật trong dự án này' : '＋ Chèn vào dự án này'}</button>` : ''}${inP ? '<button class="chip small" data-bra="rm">✕ Bỏ khỏi dự án</button>' : ''}${has ? '<button class="chip small" data-bra="del" style="color:var(--danger)">🗑</button>' : ''}</div></div></div>`;
}
async function brDialog() {
  await brLoad();
  const src = brSrcIdx(), logo = vxLogo && vxLogo.src;
  const html = `<div class="brWrap">
    <label class="brRow"><span>Tên kênh</span><input id="brName" maxlength="60" value="${brEsc(BR.name)}" placeholder="Tên kênh của bạn"></label>
    <div class="brRow"><span>3 màu chính</span>${[0, 1, 2].map(k => `<input type="color" class="brCol" data-brc="${k}" value="${BR.cols[k] || '#000000'}">`).join('')}<button class="chip small" id="brFav">⭐ Đưa vào Màu hay dùng</button></div>
    <div class="brRow"><span>Kiểu chữ tiêu đề</span>${Object.entries(BR_STYLES).map(([k, n]) => `<button class="chip small${BR.ts === k ? ' on' : ''}" data-brs="${k}">${n}</button>`).join('')}</div>
    <div class="brRow"><span>Logo kênh</span>${logo ? `<img class="brLogo" src="${logo}" alt="">` : '<span class="lbl">Chưa có</span>'}<button class="chip small" id="brLogoBtn">🖼 ${logo ? 'Đổi logo' : 'Chọn logo'}</button><button class="chip small" id="brTitle">＋ Chữ tên kênh ở frame này</button></div>
    <p class="lbl">Lưu từ: ${brEsc(src.label)}. Chữ trong đoạn đổi theo kiểu chữ kênh, gõ <b>{kênh}</b> để chèn tên kênh.</p>
    ${brClipHtml('intro')}${brClipHtml('outro')}
    <p class="lbl">Sửa bộ nhận diện không tự đổi video cũ: mở dự án rồi bấm 🔄 Cập nhật.</p>
    <div class="brRow"><button class="chip small" id="brExp">📤 Xuất file</button><button class="chip small" id="brImp">📥 Nhập file</button></div></div>`;
  modal({ title: '🏷 Kênh của tôi', html, buttons: [{ label: 'Đóng', value: null }], onOpen: (ov, close) => {
    ov.querySelector('.dlg').classList.add('wide');
    const again = () => { close(); brDialog(); };
    const nm = ov.querySelector('#brName'); nm.addEventListener('change', () => { BR.name = nm.value.trim().slice(0, 60); brSave(); });
    ov.querySelectorAll('[data-brc]').forEach(inp => inp.addEventListener('change', () => { BR.cols = BR.cols.slice(); BR.cols[+inp.dataset.brc] = inp.value; brSave(); }));
    ov.querySelector('#brFav').addEventListener('click', brFav);
    ov.querySelectorAll('[data-brs]').forEach(b => b.addEventListener('click', () => { BR.ts = b.dataset.brs; brSave(); ov.querySelectorAll('[data-brs]').forEach(x => x.classList.toggle('on', x === b)); }));
    ov.querySelector('#brLogoBtn').addEventListener('click', () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.onchange = async () => { const f = inp.files && inp.files[0]; if (f && await logoSetFile(f)) { toast('Đã đặt logo kênh'); again(); } }; inp.click(); });
    ov.querySelector('#brTitle').addEventListener('click', () => { BR.name = nm.value.trim().slice(0, 60); brSave(); close(); brAddTitle(); });
    ov.querySelector('#brExp').addEventListener('click', brExportFile);
    ov.querySelector('#brImp').addEventListener('click', async () => { if (await brPickFile()) { toast('Đã nhập bộ nhận diện kênh'); again(); } });
    ov.querySelectorAll('[data-brk]').forEach(row => row.querySelectorAll('[data-bra]').forEach(b => b.addEventListener('click', async () => {
      const kind = row.dataset.brk, a = b.dataset.bra;
      if (a === 'save') { if (await brCapture(kind)) { toast(`Đã lưu ${BR_KIND[kind]} của kênh`); again(); } }
      else if (a === 'ins') { close(); const n = await brInsert([kind]); if (n) toast(`Đã chèn ${BR_KIND[kind]} (${n} frame) — ↶ để bỏ`, 3000); }
      else if (a === 'rm') { close(); await brRemove(kind); toast(`Đã bỏ ${BR_KIND[kind]} khỏi dự án — ↶ để lấy lại`); }
      else if (a === 'del') { BR[kind] = null; await brSave(); again(); }
    })));
  } });
}
