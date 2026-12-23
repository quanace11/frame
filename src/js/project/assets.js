/* ===== 📦 Tài nguyên dự án (Võ Lâm G: quản lý dự án/asset, sao lưu) =====
   Menu → Tệp → Tài nguyên dự án (asDialog): liệt kê thứ dự án đang chứa, mỗi thứ dùng ở bao nhiêu frame:
   🧍 layer / nhân vật (asLayers: số mảnh, số hình thay thế, số frame hiện = không `lh`, không 🙈 lip.off), 🖼 nền
   (asBgs: frame nào dùng `bgId`), 🌄 nền dài (asPanos: `f.pan.id`), 🎵 âm thanh (nhạc / giọng / tiếng động), 🎞 video,
   ⭐ font riêng chữ đang dùng. Thứ không frame nào dùng có 🗑 riêng; 🧹 Dọn thứ không dùng = asClean() = 1 bước undo
   (`ppSnapStep`: S.bgs / S.panos / S.pp.parts đều nằm trong histSnap). Không xoá nền đang xem, không xoá layer có
   🎯 gắn theo từ layer khác. 🕘 Sao lưu ngay = `histMaybeSnap(pid, true)` (history.js, tự động mỗi 10 phút) +
   ✅ Kiểm tra trước khi xuất (`pfCheck`, preflight.js) tóm tắt ở đầu hộp. ===== */
function asShown(f, rid) { const r = ppPart(rid); return !!r && !r.lh && !ppOffAt(f, rid); }
function asLayers() {
  if (!S.pp) return [];
  return ppRoots().map(r => {
    const parts = lyrParts(r.id), n = S.frames.filter(f => asShown(f, r.id)).length;
    const alts = parts.reduce((s, p) => s + ((p.alts && p.alts.length) || 0), 0);
    const px = parts.reduce((s, p) => s + (p.c ? p.c.width * p.c.height : 0) + (p.alts || []).reduce((t, a) => t + (a.c ? a.c.width * a.c.height : 0), 0), 0);
    const linked = S.pp.parts.some(q => q.tg && ppCharOf(q) !== r.id && parts.some(p => p.id === q.tg.id));
    return { id: r.id, name: lyrName(r), parts: parts.length, alts, frames: n, px, linked };
  });
}
// 🧾 phim này sửa riêng được những gì: nhân vật (nhiều góc tính 1), đạo cụ, mốc tư thế, âm thanh. flat = mỗi hình là 1 ảnh kín khung ghép sẵn (nền riêng từng frame, hoặc lớp vẽ đặc cả 4 góc), không có khớp
function asFilm() {
  const roots = S.pp ? ppRoots() : [], chars = roots.filter(r => !r.prop && lyrParts(r.id).length > 1), props = roots.filter(r => r.prop), A = asAudio();
  const names = new Set(chars.map(r => (r.vw && r.vw.g) || r.id)), keys = S.frames.filter(f => chars.some(r => asShown(f, r.id) && ppLayerKey(f, r.id))).length, sounds = A.music + A.voice + A.sfx;
  const c = curFrame().canvas, x = c && c.getContext('2d'), solid = !!x && [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]].every(([a, b]) => x.getImageData(a, b, 1, 1).data[3] > 250);
  const full = solid || new Set(S.frames.map(f => f.bgId)).size > S.frames.length / 2;
  return { chars: names.size, views: chars.length, props: props.length, keys, sounds, marks: (S.marks || []).length, flat: !chars.length && full && S.frames.length > 1 };
}
function asFilmText(q = asFilm()) {
  if (q.flat) return `Phim này là ảnh ghép phẳng${q.sounds ? ` + ${q.sounds} âm thanh` : ''}: không có khớp nên không đổi riêng tư thế được`;
  return [q.chars && `${q.chars} nhân vật${q.views > q.chars ? ` (${q.views} góc)` : ''}`, q.props && `${q.props} đạo cụ`, q.keys && `${q.keys} mốc tư thế`, q.sounds && `${q.sounds} âm thanh`].filter(Boolean).join(' · ');
}
function asBgs() { return S.bgs.map((b, i) => ({ id: b.id, name: 'Nền ' + (i + 1), frames: S.frames.filter(f => f.bgId === b.id).length, has: !!(b.png || (b.canvas && b.ver)) })); }
function asPanos() { return (S.panos || []).map(P => ({ id: P.id, name: P.name || 'Nền dài', layers: P.layers.length, frames: S.frames.filter(f => f.pan && f.pan.id === P.id).length })); }
function asAudio() {
  const A = S.audio || {}, len = c => { try { return clipLen(c); } catch (_) { return 0; } };
  const mus = typeof musicClips === 'function' ? musicClips() : [], voi = typeof voiceClips === 'function' ? voiceClips() : [];
  return { music: mus.length, voice: voi.length, sfx: (A.sfx || []).length, sec: [...mus, ...voi].reduce((s, c) => s + (len(c) || 0), 0) };
}
function asVideo() { const v = S.bgVideo, pv = S.pip; return { track: v && v.srcs ? v.srcs.length : v ? 1 : 0, pip: pv && pv.srcs ? pv.srcs.length : 0 }; }
function asFonts() { const s = new Set(); for (const f of S.frames) for (const t of f.texts || []) if (t.font) s.add(t.font); return [...s]; }
// thứ không dùng: nền không frame nào dùng, nền dài không frame nào dùng, layer không hiện ở frame nào (và không là đích 🎯)
function asUnused() {
  const cur = curFrame();
  return {
    bgs: asBgs().filter(b => !b.frames && b.id !== (cur && cur.bgId)).map(b => b.id),
    panos: asPanos().filter(p => !p.frames).map(p => p.id),
    layers: asLayers().filter(l => !l.frames && !l.linked).map(l => l.id)
  };
}
function asRemoveLayers(rids) {
  const ids = new Set(); for (const r of rids) for (const p of lyrParts(r)) ids.add(p.id);
  if (!ids.size) return;
  vwFillGap(rids);   // 🔄 góc còn lại của nhóm hiện thay
  S.pp.parts = S.pp.parts.filter(p => !ids.has(p.id)); if (!S.pp.parts.length) S.pp = null;
  if (ids.has(ppSel)) ppSel = null;
  ppDropIds(ids); S.frames.forEach(fr => { fr.ver++; queueThumbFor(fr); });
}
// 1 bước undo; what = {bgs, panos, layers} (thiếu = mọi thứ không dùng)
async function asClean(what) {
  const u = what || asUnused(), n = u.bgs.length + u.panos.length + u.layers.length;
  if (!n) { toast('Không có gì thừa để dọn', 1600); return 0; }
  await ppSnapStep(() => {
    if (u.bgs.length) { const s = new Set(u.bgs); S.bgs = S.bgs.filter(b => !s.has(b.id)); }
    if (u.panos.length) { const s = new Set(u.panos); S.panos = (S.panos || []).filter(p => !s.has(p.id)); }
    if (u.layers.length) asRemoveLayers(u.layers);
  });
  ppSyncBar(); lyrSync(true); scheduleSave(); requestRender();
  toast(`🧹 Đã dọn ${n} thứ không dùng. Lỡ tay thì ↶ Hoàn tác`, 2600);
  return n;
}
async function asBackupNow() {
  if (saveT) clearTimeout(saveT);
  for (let k = 0; saving && k < 100; k++) await new Promise(r => setTimeout(r, 100));   // a save already running: wait, then save again
  await saveProject();
  const ok = await histMaybeSnap(curProjId, true);
  toast(ok ? '🕘 Đã giữ 1 bản sao lưu. Xem ở 📁 Dự án → 🕘 Bản trước' : 'Chưa sao lưu được (dự án chưa lưu lần nào?)', 2600);
  return ok;
}
function asGoLayer(rid) { const i = S.frames.findIndex(f => asShown(f, rid)); if (i >= 0) selectFrame(i); ppSel = rid; if (S.tool !== 'puppet') setTool('puppet'); ppSyncBar(); requestRender(); }
async function asDialog() {
  if (playing) stopPlay();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const L = asLayers(), B = asBgs(), P = asPanos(), A = asAudio(), V = asVideo(), F = asFonts(), U = asUnused();
  let pf = null; try { pf = typeof pfCheck === 'function' ? await pfCheck() : null; } catch (_) { pf = null; }
  const red = pf ? pf.filter(x => x.lv === 'red').length : 0, yel = pf ? pf.filter(x => x.lv === 'yel').length : 0;
  const mp = px => (px / 1e6).toFixed(px > 1e7 ? 0 : 1) + ' MP';
  const row = (ic, name, sub, btns) => `<div class="asRow"><span class="asIc">${ic}</span><span class="asNm"><b>${esc(name)}</b><small>${sub}</small></span>${btns || ''}</div>`;
  const lrows = L.map(l => row(l.parts > 1 ? '🧍' : '🖼', l.name, `${l.parts} mảnh${l.alts ? ` · ${l.alts} hình thay` : ''} · ${mp(l.px)} · ${l.frames ? `hiện ở ${l.frames}/${S.frames.length} frame` : '<i class="asOff">không hiện ở frame nào</i>'}`,
    `<button class="chip small" data-asgo="${l.id}">📍 Tới</button>${!l.frames && !l.linked ? `<button class="chip small" data-asdl="${l.id}">🗑</button>` : ''}`)).join('');
  const brows = B.map(b => row('🖼', b.name, b.frames ? `${b.frames} frame dùng` : '<i class="asOff">không frame nào dùng</i>', U.bgs.includes(b.id) ? `<button class="chip small" data-asdb="${b.id}">🗑</button>` : '')).join('');
  const prows = P.map(p => row('🌄', p.name, `${p.layers} lớp · ${p.frames ? `${p.frames} frame dùng` : '<i class="asOff">không frame nào dùng</i>'}`, p.frames ? '' : `<button class="chip small" data-asdp="${p.id}">🗑</button>`)).join('');
  const nU = U.bgs.length + U.panos.length + U.layers.length;
  const film = asFilm(), ft = asFilmText(film);
  const html = (ft ? `<p class="lbl" id="asFilm">${film.flat ? '⚠ ' : '🧾 Sửa riêng được: '}${ft}</p>` : '') + `<div class="asTop"><span>${S.frames.length} frame · ${L.length} layer · ${B.length} nền${P.length ? ` · ${P.length} nền dài` : ''}</span>`
    + `<span class="${red ? 'asRed' : yel ? 'asYel' : 'asOk'}">${pf ? (red ? `🔴 ${red} lỗi cần sửa trước khi xuất` : yel ? `🟡 ${yel} điều nên xem trước khi xuất` : '✅ Sẵn sàng xuất') : ''}</span></div>`
    + `<div class="menu-grid"><button class="btn" id="asClean"${nU ? '' : ' disabled'}>🧹 Dọn thứ không dùng${nU ? ` (${nU})` : ''}</button><button class="btn" id="asBackup">🕘 Sao lưu ngay</button><button class="btn" id="asHist">🕘 Bản trước…</button>${pf ? '<button class="btn" id="asPf">✅ Kiểm tra trước khi xuất</button>' : ''}</div>`
    + `<h4 class="asH">🧍 Layer / nhân vật</h4><div class="asList">${lrows || '<p class="lbl">Chưa có layer</p>'}</div>`
    + `<h4 class="asH">🖼 Nền</h4><div class="asList">${brows}</div>`
    + (prows ? `<h4 class="asH">🌄 Nền dài</h4><div class="asList">${prows}</div>` : '')
    + `<h4 class="asH">🎵 Âm thanh · 🎞 Video · ⭐ Font</h4><p class="lbl">${A.music} nhạc · ${A.voice} giọng · ${A.sfx} tiếng động${A.sec ? ` (${Math.round(A.sec)} giây)` : ''} · ${V.track} video nền · ${V.pip} hình trong hình · font riêng: ${F.length ? F.map(esc).join(', ') : 'không'}</p>`
    + `<p class="lbl">App tự giữ 1 bản sao lưu mỗi 10 phút có sửa và nhắc 💾 Xuất ZIP sau 7 ngày.</p>`;
  return modal({ title: '📦 Tài nguyên dự án', html, buttons: [{ label: 'Đóng', value: null }], onOpen: (ov, close) => {
    ov.querySelector('.dlg').classList.add('wide');
    const again = async fn => { close(); await fn(); asDialog(); };
    ov.querySelector('#asClean').addEventListener('click', () => again(() => asClean()));
    ov.querySelector('#asBackup').addEventListener('click', () => asBackupNow());
    ov.querySelector('#asHist').addEventListener('click', () => { close(); histDialog(curProjId); });
    const pfb = ov.querySelector('#asPf'); if (pfb) pfb.addEventListener('click', () => { close(); exportVideoAsk(); });
    ov.querySelectorAll('[data-asgo]').forEach(b => b.addEventListener('click', () => { close(); asGoLayer(b.dataset.asgo); }));
    ov.querySelectorAll('[data-asdl]').forEach(b => b.addEventListener('click', () => again(() => asClean({ bgs: [], panos: [], layers: [b.dataset.asdl] }))));
    ov.querySelectorAll('[data-asdb]').forEach(b => b.addEventListener('click', () => again(() => asClean({ bgs: [b.dataset.asdb], panos: [], layers: [] }))));
    ov.querySelectorAll('[data-asdp]').forEach(b => b.addEventListener('click', () => again(() => asClean({ bgs: [], panos: [b.dataset.asdp], layers: [] }))));
  } });
}
