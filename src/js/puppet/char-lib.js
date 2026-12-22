/* ===== 🧍 character library: save a cut-out character once (pieces, pivots, roles, mouth/eye pictures), drop it into any project =====
   IndexedDB: "char-lib" = [{id, name, t, n, thumb: Blob, rx?, v?, vers?, note?, voice?, from?}] (newest first), "char:<id>" = {w, h, parts: [{…part, png, alts: [{png, dx, dy}]}], pose?, thumb?}
   (rx = nhận qua 📮 / 📥: khoá chống lưu trùng; pose = dáng lúc gửi, theo id mảnh cũ)
   📋 Hồ sơ gốc (Character Master, char-master.js): mỗi mục kho là 1 hồ sơ có phiên bản. "char:<id>" = bản đang dùng (v),
   bản cũ ở "char:<id>@<v>"; vers = [{v, t, n, note}] mới trước. Kho cũ (không có v/vers) = v1, đọc được như trước.
   Nhân vật thêm vào dự án nhớ hồ sơ của nó: mảnh gốc cm = {id, v}, mỗi mảnh cmp = id mảnh trong hồ sơ (lưu qua ppPartMeta). */
const CHAR_LIB_KEY = 'char-lib', CHAR_LIB_MAX = 60, CHAR_VER_MAX = 30;
const charVer = e => (e && e.v) || 1;
const charVers = e => e.vers && e.vers.length ? e.vers : [{ v: charVer(e), t: e.t, n: e.n }];
// the record of one version of a kho entry (current version when v is left out)
async function charRecOf(id, v) {
  const e = (await charLib()).find(x => x.id === id); if (!e) return null;
  try { return (await idbGet(!v || v === charVer(e) ? 'char:' + id : `char:${id}@${v}`)) || null; } catch (err) { return null; }
}
// delete every record of a kho entry (current + older versions)
async function charDelRecs(e) {
  try { await idbDel('char:' + e.id); } catch (err) { softFail('char-lib:17', err); }
  for (const x of charVers(e)) if (x.v !== charVer(e)) { try { await idbDel(`char:${e.id}@${x.v}`); } catch (err) { softFail('char-lib:18', err); } }
}
async function charLib() { try { return (await idbGet(CHAR_LIB_KEY)) || []; } catch (e) { return []; } }
const charBaseName = n => String(n || '').replace(/ \((NV\d+|kho)\)$/, '');
// the pieces of the character that holds part p, parents before children
function charParts(p) { const ch = ppCharOf(p); return S.pp.parts.filter(q => ppCharOf(q) === ch).sort((a, b) => a.z - b.z); }
function charThumb(parts, size = 160) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of parts) { x0 = Math.min(x0, q.ox); y0 = Math.min(y0, q.oy); x1 = Math.max(x1, q.ox + q.c.width); y1 = Math.max(y1, q.oy + q.c.height); }
  const k = Math.min(size / Math.max(1, x1 - x0), size / Math.max(1, y1 - y0)), c = makeCanvas(size, size), x = c.getContext('2d');
  x.translate((size - (x1 - x0) * k) / 2, (size - (y1 - y0) * k) / 2); x.scale(k, k); x.translate(-x0, -y0);
  for (const q of parts) x.drawImage(q.c, q.ox, q.oy);
  return c;
}
async function charLibSave() {
  const sel = ppPart(ppSel); if (!sel) { toast('Chạm chọn một mảnh của nhân vật cần lưu'); return; }
  const parts = charParts(sel), root = parts.find(q => !q.parent) || parts[0];
  if (vwGroup(root.id).length >= 2) { const a = await vwLibAsk(root.id); if (!a) return; if (a.all) { await vwLibSave(root.id, a.name); return; } }   // 🔄 char-views.js
  const L0 = await charLib(), mine = root.cm && L0.find(e => e.id === root.cm.id);
  let name = mine ? mine.name : charBaseName(root.name); if (/^(Thân|Đầu|Hình \d+|Cả ảnh)?$/.test(name)) name = '';
  let note = '';
  const inp = 'width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px';
  const verBtn = mine ? [{ label: `💾 Phiên bản mới v${charVer(mine) + 1}`, primary: true, value: 'ver', action: () => { note = $('#chNote').value.trim(); } }] : [];
  const v = await modal({ title: '💾 Lưu vào Kho nhân vật', html: `<p>Lưu <b>${parts.length} mảnh</b> (khớp, vai trò, hình mắt/miệng) để thêm vào dự án khác chỉ bằng 1 chạm.</p>
${mine ? `<p class="cmSaveMine">Nhân vật này thuộc hồ sơ <b>${escHtml(mine.name)}</b> (đang là v${charVer(mine)}). <b>Phiên bản mới</b> giữ lại các bản cũ trong 📋 Hồ sơ; <b>Nhân vật mới</b> tạo hồ sơ riêng.</p>
<label class="lbl">Ghi chú phiên bản (tuỳ chọn)<br><input id="chNote" maxlength="80" placeholder="vd. áo mới, sửa mắt" style="${inp}"></label><br>` : ''}
<label class="lbl">Tên nhân vật${mine ? ' (khi lưu thành nhân vật mới)' : ''}<br><input id="chName" maxlength="40" value="${escHtml(name || 'Nhân vật ' + (L0.length + 1))}" style="${inp}"></label>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: mine ? '🧍 Nhân vật mới' : '💾 Lưu', primary: !mine, action: () => { name = $('#chName').value.trim() || 'Nhân vật'; }, value: true }, ...verBtn] });
  if (!v) return;
  if (v === 'ver') await charLibStore(parts, mine.name, { into: mine.id, note });
  else await charLibStore(parts, name);
}
// the id a piece has inside its 📋 hồ sơ (pieces added from the kho keep the kho's id in cmp)
const charRid = q => q.cmp || q.id;
// save the pieces of one character into the kho under this name; opt.into = add a new version to that hồ sơ.
// The character in the project is linked to the hồ sơ (cm/cmp) unless opt.link === false. Returns {id, v} (null = failed).
async function charLibStore(parts, name, opt = {}) {
  const ids = charRecIds(parts), at = id => ids.get(id) || null;   // id trong bản ghi, không trùng (char-view-links.js)
  for (const q of parts) { if (!q.png) await encodePart(q); for (const a of (q.alts || [])) if (!a.png) await encodeHolder(a); }
  const thumb = await toBlob(opt.thumb || charThumb(parts));
  const rec = { w: W, h: H, thumb, parts: parts.map(q => ({ ...ppPartMeta(q), ...charKeyRemap(q, parts, ids), id: at(q.id), name: charBaseName(q.name), parent: at(q.parent), clipTo: at(q.clipTo), fc: faRemap(q.fc, at), tg: tgRemap(q.tg, at), rj: rjRemap(q.rj, at), rc: rcRemap(q.rc, at), cm: null, cmp: null, vw: opt.views && q.vw && !q.parent ? { ...q.vw, g: undefined, name } : null, png: q.png, alts: (q.alts || []).map(a => ({ png: a.png, ...ppAltMeta(a) })) })) };
  const out = await charPutRec(rec, { name, n: parts.length, thumb, into: opt.into, note: opt.note, extra: opt.views ? { views: opt.views } : null });
  if (!out) return null;
  if (opt.link !== false) charLink(parts, out.id, out.v);
  if (opt.views) toast(`Đã lưu "${name}" (${opt.views} góc nhìn) vào 🧍 Kho nhân vật — thêm vào dự án khác là có sẵn 🔄 Góc`, 4000); else toast(opt.into ? `Đã lưu phiên bản v${out.v} của "${name}" — bản cũ vẫn ở 📋 Hồ sơ` : `Đã lưu "${name}" vào 🧍 Kho nhân vật — mở dự án khác rồi bấm 🧍 Kho nhân vật để thêm`, 4000);
  return out;
}
// write a record into the kho: a new hồ sơ, or (o.into) the next version of one (the version it replaces is kept as char:<id>@<v>)
async function charPutRec(rec, o) {
  const t = Date.now(), L = await charLib();
  try {
    const e = o.into && L.find(x => x.id === o.into);
    if (e) {
      const v0 = charVer(e), v = Math.max(v0, ...charVers(e).map(x => x.v)) + 1, cur = await idbGet('char:' + e.id);
      if (cur) await idbPut(`char:${e.id}@${v0}`, cur);
      await idbPut('char:' + e.id, rec);
      const vers = [{ v, t, n: o.n, ...(o.note ? { note: o.note } : {}) }, ...charVers(e)];
      for (const x of vers.splice(CHAR_VER_MAX)) { try { await idbDel(`char:${e.id}@${x.v}`); } catch (err) { softFail('char-lib:75', err); } }
      Object.assign(e, { v, vers, t, n: o.n, thumb: o.thumb || e.thumb });
      L.splice(L.indexOf(e), 1); L.unshift(e);
      await idbPut(CHAR_LIB_KEY, L);
      return { id: e.id, v };
    }
    const id = 'ch' + t.toString(36) + Math.random().toString(36).slice(2, 5);
    await idbPut('char:' + id, rec);
    L.unshift({ id, name: o.name, t, n: o.n, thumb: o.thumb, v: 1, vers: [{ v: 1, t, n: o.n, ...(o.note ? { note: o.note } : {}) }], ...(o.extra || {}) });
    for (const old of L.splice(CHAR_LIB_MAX)) await charDelRecs(old);
    await idbPut(CHAR_LIB_KEY, L);
    return { id, v: 1 };
  } catch (e) { console.error(e); toast('Chưa lưu được vào kho (bộ nhớ máy đầy?)'); return null; }
}
// remember which hồ sơ (and version) a character in the project comes from. Not an undo step of its own.
function charLink(parts, id, v) {
  histFlush();
  const ids = new Set(parts.map(q => q.id));
  for (const q of parts) { q.cmp = charRid(q); if (!q.parent || !ids.has(q.parent)) q.cm = { id, v }; else delete q.cm; }
  histRebase(); scheduleSave();
}
async function charLibAdd(id, v) {
  const L = await charLib(), e = L.find(x => x.id === id), rec = await charRecOf(id, v);
  return await charAddRec(rec && e ? { ...rec, name: e.name } : rec, e && !e.views ? { id, v: v || charVer(e) } : null);
}
// add a saved character record ({w, h, parts}) to this project as a new layer; returns {old part id → new id} (null = failed)
async function charAddRec(rec, link) {
  if (!rec || !rec.parts || !rec.parts.length) { toast('Không đọc được nhân vật này'); return null; }
  if (playing) stopPlay();
  let idMap = null;
  const pm = progress('Đang thêm nhân vật…');
  try {
    const dec = async png => { const bmp = await decodePng(png); const c = makeCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0); bmp.close && bmp.close(); return c; };
    // a project of another size: keep the character's size, place it at the same spot relative to the frame
    const sx = rec.w && rec.w !== W ? (W - rec.w) / 2 : 0, sy = rec.h && rec.h !== H ? (H - rec.h) : 0;
    idMap = {}; rec.parts.forEach(q => idMap[q.id] = newId());
    const others = S.pp ? S.pp.parts.filter(q => !q.parent).length : 0, suf = others ? ` (NV${others + 1})` : '';
    const zb = S.pp && S.pp.parts.length ? Math.max(...S.pp.parts.map(q => q.z)) + 1 : 0, parts = [];
    for (const q of rec.parts) {
      const c = await dec(q.png), alts = [];
      for (const a of (q.alts || [])) { try { alts.push({ c: await dec(a.png), png: a.png, ...ppAltMeta(a) }); } catch (e) { softFail('char-lib:115', e); } }
      parts.push({ ...q, id: idMap[q.id], parent: q.parent ? idMap[q.parent] || null : null, clipTo: q.clipTo ? idMap[q.clipTo] || null : null, fc: faRemap(q.fc, id => idMap[id] || null), tg: tgRemap(q.tg, id => idMap[id] || null), rj: rjRemap(q.rj, id => idMap[id] || null, sx, sy), rc: rcRemap(q.rc, id => idMap[id] || null, sx, sy), name: q.name + suf, z: zb + q.z * 0.01, ox: q.ox + sx, oy: q.oy + sy, px: q.px + sx, py: q.py + sy, tip: q.tip ? { x: q.tip.x + sx, y: q.tip.y + sy } : null, asset: q.asset ? JSON.parse(JSON.stringify(q.asset)) : null, c, png: q.png, alts });
    }
    // cmp = the piece's id in the record (hồ sơ links, 👕😀 sets); cm = the hồ sơ, only for a kho add
    for (const q of parts) { q.cmp = Object.keys(idMap).find(k => idMap[k] === q.id); if (link && !q.parent) q.cm = { ...link }; else delete q.cm; }
    if (rec.name) for (const q of parts) if (!q.parent && !q.lname && !(q.vw && q.vw.k)) q.lname = rec.name;   // layer mang tên trong kho, không thành "Nhân vật N"
    ppPushChar(parts);   // like a freshly cut character: it appears from the frame being edited on
    // a character sent from another device (📮) keeps the pose it was sent in, on the frames where it shows
    if (rec.pose) for (let i = S.cur; i < S.frames.length; i++) {
      const f = S.frames[i]; f.pp = f.pp || {};
      for (const q of rec.parts) if (rec.pose[q.id]) f.pp[idMap[q.id]] = { ...rec.pose[q.id] };
    }
    if (sx || sy) charFit(parts.filter(q => !q.parent));
    const shown = vwAfterAdd(parts, rec.name);   // 🔄 a record with several views (char-views.js)
    ppSel = (shown || parts.find(q => !q.parent) || parts[0]).id;
  } finally { pm.close(); }
  ppShowAdded();
  toast('Đã thêm nhân vật — kéo để dời, chạm mảnh để tạo dáng. Lỡ tay thì ↶ Hoàn tác', 4000);
  return idMap;
}
// nhân vật làm ở khung cỡ khác: cao quá khung này thì thu nhỏ cho vừa (mọi góc cùng tỉ lệ), rồi giữ cả đầu lẫn chân trong khung.
// Chỉ đổi cỡ + chỗ trong tư thế của mảnh gốc, hình và khớp giữ nguyên
function charFit(roots) {
  const k = Math.min(1, ...roots.map(r => { const h = vwRestH(r.id); return h > H ? 0.92 * H / h : 1; }));
  for (const f of S.frames) for (const r of roots) {
    const b = vwBox(f, r.id); if (!b) continue;
    const low = Math.max(b.y, Math.min(H * 0.97, b.h * k + H * 0.02)), y = k < 1 || low > H ? Math.min(low, H * 0.97) : low; if (k === 1 && y === b.y) continue;
    f.pp = { ...f.pp, [r.id]: { ...((f.pp && f.pp[r.id]) || {}) } }; const q = f.pp[r.id];
    q.sx = ppSv(q.sx) * k; q.sy = ppSv(q.sy) * k;
    const c = vwBox(f, r.id); q.dx = (q.dx || 0) + b.x - c.x; q.dy = (q.dy || 0) + y - c.y;
  }
}
async function charLibDialog(onAdd) {
  if (ppSetup) { toast('Đang cắt nhân vật — xong bước cắt rồi mở kho'); return; }
  const urls = [];
  const sel = S.pp && ppPart(ppSel);
  modal({ title: '🧍 Kho nhân vật của tôi', html: `<p style="margin-top:0">Chạm một nhân vật để thêm vào dự án này (xuất hiện từ frame đang chọn). Nhân vật lưu trên máy này, dùng được ở mọi dự án. 📋 = hồ sơ gốc: thông tin, phiên bản, nhân bản.</p>
<div class="mrow">${sel ? '<button class="btn primary" id="chSave" title="Lưu nhân vật chứa mảnh đang chọn">💾 Lưu nhân vật đang chọn</button>' : ''}<button class="btn" id="chExport" title="Xuất nhân vật thành file (1 hoặc nhiều) để gửi sang máy khác: chia sẻ, lưu file hoặc 📮 Hộp thư">📤 Xuất sang máy khác…</button><button class="btn" id="chImport" title="Nhận file nhân vật (.fschar.png hoặc ZIP nhiều nhân vật) từ máy khác vào kho">📥 Nhập file nhân vật</button></div>
<div id="chList" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px"></div>`, buttons: [{ label: 'Đóng', value: null }], onOpen: (ov, close) => {
    ov.querySelector('.dlg').classList.add('wide');
    const q = s => ov.querySelector(s);
    const show = async () => {
      const L = await charLib(), el = q('#chList'); el.innerHTML = '';
      if (!L.length) { el.innerHTML = '<span class="lbl" style="font-size:14px">Chưa có nhân vật nào. Cắt một nhân vật ghép, chọn một mảnh của nó rồi bấm 💾 Lưu.</span>'; return; }
      for (const e of L) {
        const d = document.createElement('div'); d.className = 'ch-item'; d.dataset.id = e.id;
        d.style.cssText = 'display:flex;flex-direction:column;gap:4px;align-items:center;width:144px';
        const u = e.thumb ? URL.createObjectURL(e.thumb) : ''; if (u) urls.push(u);
        d.innerHTML = `<button class="btn" data-a="add" title="Thêm vào dự án này" style="padding:4px;width:144px;height:132px;background:#fff;border-radius:10px"><img alt="" src="${u}" style="width:100%;height:100%;object-fit:contain"></button><div class="lbl" style="font-size:13px;text-align:center;word-break:break-word">${escHtml(e.name)} · ${e.views ? `🔄 ${e.views} góc · ` : ''}${e.n} mảnh · v${charVer(e)}</div>${cmOutdated(e) ? `<button class="btn primary cmNew" data-a="upd" title="Nhân vật trong dự án đang dùng bản cũ: đổi sang bản mới nhất, giữ dáng ở mọi frame" style="font-size:13px;width:144px">🔄 Cập nhật lên v${charVer(e)}</button>` : ''}<div class="ch-acts" style="display:grid;grid-template-columns:1fr 1fr;gap:4px;width:144px"><button class="btn" data-a="send" title="📤 Xuất nhân vật này thành file / gửi sang máy khác" style="min-width:44px">📤</button><button class="btn" data-a="prof" title="📋 Hồ sơ: thông tin, phiên bản, nhân bản" style="min-width:44px">📋</button><button class="btn" data-a="ren" title="Đổi tên" style="min-width:44px">✏️</button><button class="btn" data-a="del" title="Xoá khỏi kho" style="min-width:44px;color:var(--danger)">🗑</button></div>`;
        d.querySelector('[data-a=add]').addEventListener('click', async () => { close(null); const added = await charLibAdd(e.id); if (added) { if (typeof onAdd === 'function') await onAdd(added, e); else await ppAskNew(ppCharOf(ppPart(ppSel))); } });
        d.querySelector('[data-a=upd]') && d.querySelector('[data-a=upd]').addEventListener('click', async () => { close(null); for (const r of cmLinked(e.id)) if ((r.cm.v || 1) < charVer(e)) await cmApply(r.id, e.id); });
        d.querySelector('[data-a=send]').addEventListener('click', () => { close(null); fscExportDialog([e.id]); });
        d.querySelector('[data-a=prof]').addEventListener('click', async () => { ov.style.display = 'none'; const k = await cmProfileDialog(e.id); if (k) { close(null); return; } ov.style.display = ''; if (ov.isConnected) show(); });
        d.querySelector('[data-a=ren]').addEventListener('click', async () => {
          const L2 = await charLib(), it = L2.find(x => x.id === e.id); if (!it) return;
          ov.style.display = 'none'; let nn = null;
          await modal({ title: 'Đổi tên nhân vật', html: `<input id="chRen" maxlength="40" value="${escHtml(it.name)}" style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px">`, buttons: [{ label: 'Huỷ', value: null }, { label: 'Lưu', primary: true, value: true, action: () => { nn = $('#chRen').value.trim(); } }] });
          ov.style.display = '';
          if (nn) { it.name = nn; await idbPut(CHAR_LIB_KEY, L2); show(); }
        });
        d.querySelector('[data-a=del]').addEventListener('click', async () => {
          ov.style.display = 'none';
          const ok = await modal({ title: `Xoá "${e.name}" khỏi kho?`, html: '<p>Chỉ xoá trong kho. Nhân vật đã thêm vào các dự án vẫn còn nguyên.</p>', buttons: [{ label: 'Huỷ', value: false }, { label: 'Xoá', value: true, cls: 'danger' }] });
          ov.style.display = '';
          if (!ok) return;
          const L2 = (await charLib()).filter(x => x.id !== e.id); await idbPut(CHAR_LIB_KEY, L2); await charDelRecs(e); show();
        });
        el.append(d);
      }
    };
    show();
    q('#chExport').addEventListener('click', () => { close(null); fscExportDialog(); });
    q('#chImport').addEventListener('click', () => { close(null); fscPickFiles(); });
    q('#chSave') && q('#chSave').addEventListener('click', async () => { ov.style.display = 'none'; await charLibSave(); ov.style.display = ''; show(); });
    const mo = new MutationObserver(() => { if (!ov.isConnected) { mo.disconnect(); urls.forEach(u => URL.revokeObjectURL(u)); } });
    mo.observe(document.body, { childList: true });
  } });
}
$('#ppLibBtn').addEventListener('click', charLibDialog);
$('#ppLibBtn0').addEventListener('click', charLibDialog);
