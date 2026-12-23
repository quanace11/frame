/* ===== 🥋 Bảng chọn thế: giao diện (dữ liệu: stance-panel.js). Menu → Nhân vật, nút ở tab Tạo dáng, 🔎 Tìm =====
   Trái (màn dọc: dính ở trên): nhân vật thật ở frame đang xem với thế đang chọn, nhìn theo đúng hướng + góc máy hiện tại. Phải: chọn vai, rồi 2 tab
   Chọn thế (lọc, ghim, chạm = XEM THỬ, chỉ nút "✓ Áp vào frame N" mới ghi) · Mẫu dùng chung (lưu / cập nhật / xếp nhóm / xoá mẫu, không đụng frame). */
let BTD = null;
const BTH_TABS = [['pick', 'Chọn thế'], ['tpl', 'Mẫu dùng chung']], BTH_THUMB = 176;
const bthPrefs = () => { try { const o = JSON.parse(localStorage.getItem('fs-stances-ui') || 'null'); return rjObj(o) ? o : {}; } catch (e) { softFail('stance-panel-ui.js:prefs', e); return {}; } };
const bthPrefSave = () => { try { localStorage.setItem('fs-stances-ui', JSON.stringify({ cat: BTD.cat, full: BTD.full })); } catch (e) { softFail('stance-panel-ui.js:save', e); } };
const bthSel = () => BTD.list.find(q => q.id === BTD.sel) || null;
const bthSeen = () => { const D = BTD, pins = new Set(D.pins), L = D.list.filter(q => (D.cat === 'all' ? true : D.cat === 'pin' ? pins.has(q.id) : q.cat === D.cat)); return [...L.filter(q => pins.has(q.id)), ...L.filter(q => !pins.has(q.id))]; };

/* --- vẽ --- */
// khung bao mọi mảnh của các layer rids (có cả bàn tay, bàn chân) trên khung
function bthBox(f, rids) {
  const P = vwPose(f), M = ppMats(P); let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const p of rids.flatMap(id => lyrParts(id))) { const q = P[p.id] || {}; if (!p.c || q.h || !M[p.id]) continue; const m = ppImg(p, q); for (const [x, y] of [[m.x, m.y], [m.x + m.c.width, m.y], [m.x, m.y + m.c.height], [m.x + m.c.width, m.y + m.c.height]]) { const w = mApply(M[p.id], x, y); a = Math.min(a, w.x); b = Math.min(b, w.y); c = Math.max(c, w.x); d = Math.max(d, w.y); } }
  return a === Infinity ? null : { x: a, y: b, w: c - a, h: d - b };
}
// vẽ sát người: chỉ nhân vật (+ đồ đang cầm), bỏ phép chiếu sân khấu, cả người nằm gọn trong w × h. Trả phép đổi khung → ảnh
function bthClose(x, w, h, d, props, ground) {
  const f = { ...d.f, lip: { ...(d.f.lip || {}) } }, hung = props ? [...new Set(vwHung(f, d.T.id).map(q => (ppCharOf(q) ? ppCharOf(q) : q.id)))] : [], show = new Set([d.T.id, ...hung]), off = {}; for (const r of ppRoots()) if (!show.has(r.id)) off[r.id] = 1; f.lip.off = off; delete f.lip.stg; delete f.lip.bw; delete f.lip.jg;
  const B = bthBox(f, [...show]); if (!B) return null; const gy = Number.isFinite(ground) ? Math.max(ground, B.y + B.h) : B.y + B.h, H1 = gy - B.y, pad = Math.max(6, h * 0.05), k = Math.min((w - 2 * pad) / B.w, (h - 2 * pad) / H1), X = w / 2 - (B.x + B.w / 2) * k, Y = h - pad - gy * k;
  if (Number.isFinite(ground)) { x.strokeStyle = '#b9bdc9'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, Y + ground * k); x.lineTo(w, Y + ground * k); x.stroke(); }
  x.save(); x.translate(X, Y); x.scale(k, k); drawPuppet(x, ppPoseFor0(f), f.lip); x.restore(); return { k, X, Y, box: B };
}
async function bthPaint(ov) {
  const D = BTD, run = ++D.run, cv = ov.querySelector('#bthCv'), msg = ov.querySelector('#bthMsg'), it = bthSel(), i = S.cur, f = S.frames[i], r = bthShown(D.ch, f); let d = null;
  try { d = it ? await bthDraft(D.ch, i, it, D.mir) : r ? { f: vwDraft(f), T: r } : { why: bthBlock(D.ch, i) }; if (D.full && d.f) { await ensureLoaded(f); const b = bgOf(f); if (b) await ensureLoaded(b); } } catch (e) { softFail('stance-panel-ui.js:draft', e); d = { why: 'Chưa vẽ được thế này' }; }
  if (BTD !== D || run !== D.run) return; cv.parentNode.style.setProperty('--ar', D.full ? W / H : 1); const { x, w, h } = r3Fit(cv); D.map = null; D.why = d.why || '';
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  if (d.f && D.full) { x.save(); x.scale(w / W, h / H); drawFrameBase(x, f, bgOf(f), true); drawPuppet(x, ppPoseFor0(d.f), d.f.lip); x.restore(); }
  else if (d.f) { const k3 = D.ch.three && r3Start(D.ch.group, i), gy = k3 ? k3.y : pbLowest(r.id, ppPoseFor0(f)); D.map = bthClose(x, w, h, d, true, gy); }
  const L = []; if (d.why) L.push(['warn', d.why]);
  if (it) L.unshift(['', `${it.name} · ${BTH_CAT[it.cat].replace(/^\S+ /, '')}${it.src === 'mine' ? ' · mẫu của tôi' : it.src === 'v3' ? ' · V3' : ''}`]); else L.push(['', 'Đang là dáng hiện tại. Chạm một thế để xem thử.']);
  const own = D.ch.three && r3KeyOf(f, D.ch.group[0].vw.g); if (it && !d.why && D.tab === 'pick') { if (own && (own.g || own.sg)) L.push(['warn', 'Frame này thuộc một đoạn đánh đã dựng. Áp thế sẽ bỏ khoá bàn chân và điểm chạm ở riêng frame này.']); else if (it.src === 'v3' && !bthTkMark(i)) L.push(['warn', `Frame ${i + 1} không phải mốc nào của trận V3`]); else if (it.src !== 'v3' && D.ch.role && bthTkMark(i)) L.push(['warn', 'Đây là mốc của trận V3. Thế này không thuộc bộ V3 nên sẽ bị ghi đè khi trận V3 được dựng lại.']); }
  msg.innerHTML = L.map(([lv, t]) => `<div class="${lv ? 'rjMsg' : 'lbl'}"${lv ? ` data-lv="${lv}"` : ''}>${setEsc(t)}</div>`).join(''); bthFoot(ov);
}
function bthFoot(ov) {
  const D = BTD, go = ov.querySelector('#bthGo'), it = bthSel(); go.hidden = D.tab !== 'pick'; go.disabled = !it || !!D.why || D.busy; go.textContent = `✓ Áp vào frame ${S.cur + 1}`;
  ov.querySelector('#bthAt').textContent = `Frame ${S.cur + 1}/${S.frames.length}`; ov.querySelector('#bthPrev').disabled = S.cur <= 0; ov.querySelector('#bthNext').disabled = S.cur >= S.frames.length - 1;
  const u = ov.querySelector('#bthUndo'); u.disabled = !D.did.length || undoStack[undoStack.length - 1] !== D.did[D.did.length - 1];   // chỉ hoàn tác việc vừa áp trong bảng này
  const m = ov.querySelector('#bthMir'); m.hidden = !!it && it.src === 'v3'; m.classList.toggle('on', D.mir); m.setAttribute('aria-pressed', D.mir); ov.querySelectorAll('[data-bthf]').forEach(b => { const on = (b.dataset.bthf === '1') === D.full; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
// ảnh nhỏ: chính nhân vật đang chọn ở frame này. Vẽ dần từng thẻ, thẻ đang nhìn thấy trước; nhớ theo hướng nên lọc / ghim không vẽ lại
async function bthThumbs(ov) {
  const D = BTD, run = ++D.trun, i = S.cur, f = S.frames[i], r = bthShown(D.ch, f), cards = [...ov.querySelectorAll('[data-bth]')]; if (!r) return;
  const k0 = D.ch.three ? r3Start(D.ch.group, i) : null, sig = [r.id, vwKindOn(f, r), k0 ? Math.round((k0.vy ?? k0.yaw) - c3A(f)) + '|' + (k0.g ? k0.g.lead : '') : JSON.stringify((f.pp || {})[r.id] || 0), D.mir ? 1 : 0, vwHung(f, r.id).map(q => q.id).join()].join('/'), box = ov.querySelector('#bthBody').getBoundingClientRect(), see = c => { const b = c.getBoundingClientRect(); return b.bottom > box.top && b.top < Math.max(box.bottom, innerHeight) ? 0 : 1; };
  for (const c of cards.map(q => [see(q), q]).sort((a, b) => a[0] - b[0]).map(q => q[1])) {
    const it = D.list.find(q => q.id === c.dataset.bth), key = sig + '/' + it.id + '/' + (it.st ? JSON.stringify(it.st) : ''), cv = c.querySelector('canvas'), x = cv.getContext('2d'); let pic = D.pics.get(key);
    if (!pic) { pic = makeCanvas(BTH_THUMB, BTH_THUMB); try { const d = await bthDraft(D.ch, i, it, D.mir), y = pic.getContext('2d'); if (d.f) bthClose(y, BTH_THUMB, BTH_THUMB, d, false); else { y.fillStyle = '#5a6070'; y.font = '600 44px sans-serif'; y.textAlign = 'center'; y.fillText('?', BTH_THUMB / 2, BTH_THUMB * 0.58); } } catch (e) { softFail('stance-panel-ui.js:thumb', e); } if (D.pics.size > 240) D.pics.clear(); D.pics.set(key, pic); await new Promise(z => setTimeout(z)); if (BTD !== D || D.trun !== run) return; }
    x.clearRect(0, 0, cv.width, cv.height); x.drawImage(pic, 0, 0); c.dataset.ok = '1';
  }
}

/* --- bảng bên --- */
const bthCards = L => `<div class="bthGrid">${L.map(q => `<div class="bthCell"><button class="psPic${q.id === BTD.sel ? ' on' : ''}" data-bth="${setEsc(q.id)}" aria-pressed="${q.id === BTD.sel}"><canvas width="${BTH_THUMB}" height="${BTH_THUMB}" aria-hidden="true"></canvas><small>${setEsc(q.name)}</small></button>${BTD.tab === 'pick' ? `<button class="bthPin${BTD.pins.includes(q.id) ? ' on' : ''}" data-bthpin="${setEsc(q.id)}" aria-pressed="${BTD.pins.includes(q.id)}" aria-label="${BTD.pins.includes(q.id) ? 'Bỏ ghim' : 'Ghim'} ${setEsc(q.name)}">${BTD.pins.includes(q.id) ? '★' : '☆'}</button>` : ''}</div>`).join('')}</div>`;
function bthBody(ov, top) {
  const D = BTD, body = ov.querySelector('#bthBody'), y = body.scrollTop, chip = (on, attr, name) => `<button class="chip${on ? ' on' : ''}" ${attr} aria-pressed="${on}">${name}</button>`; const o = bthRead(); D.pins = o.pins; D.list = bthList(D.ch); if (D.sel && !bthSel()) D.sel = null;
  let h = `<div class="rjBtns bthWho" role="group" aria-label="Chọn vai">${D.chars.map(c => chip(c === D.ch, `data-bthc="${setEsc(c.id)}"`, setEsc(c.name))).join('')}</div><div class="rjBtns" role="tablist">${BTH_TABS.map(([k, n]) => `<button class="chip${D.tab === k ? ' on' : ''}" role="tab" aria-selected="${D.tab === k}" data-bths="${k}">${n}</button>`).join('')}</div>`;
  if (D.tab === 'pick') {
    const n = c => D.list.filter(q => (c === 'pin' ? D.pins.includes(q.id) : q.cat === c)).length, L = bthSeen();
    h += `<div class="rjBtns" role="group" aria-label="Lọc thế">${chip(D.cat === 'all', 'data-bthk="all"', 'Tất cả')}${chip(D.cat === 'pin', 'data-bthk="pin"', `★ Đã ghim ${n('pin')}`)}${BTH_CATS.filter(([k]) => n(k) || k !== 'etc').map(([k, t]) => chip(D.cat === k, `data-bthk="${k}"`, `${t} ${n(k)}`)).join('')}</div>${L.length ? bthCards(L) : `<div class="lbl">${D.cat === 'pin' ? 'Chưa ghim thế nào. Chạm ☆ ở góc một thế để ghim.' : 'Nhóm này chưa có thế nào cho nhân vật này. Có thể lưu dáng của bạn ở tab Mẫu dùng chung.'}</div>`}`;
  } else h += bthTplHtml(D);
  body.innerHTML = h; body.scrollTop = top ? 0 : y; bthWire(ov, body); bthFoot(ov); bthThumbs(ov);
}
function bthTplHtml(D) {
  const it = bthSel(), mine = D.list.filter(q => q.src === 'mine'), i = S.cur, G = bthGrab(D.ch, i), sel = (id, v) => f3Sel(`id="${id}"`, BTH_CAT, v, 'Nhóm'), inp = (id, v, ph) => `<label>Tên<input class="rjIn" id="${id}" maxlength="40" value="${setEsc(v)}" placeholder="${ph}"></label>`, off = G.why ? ' disabled' : '';
  let h = `<div class="rjMsg"><b>Chỉ đổi mẫu, không đổi frame nào.</b> Mẫu của tôi lưu trên máy này, dùng được ở mọi dự án.</div>${G.why ? `<div class="rjMsg" data-lv="warn">${setEsc(G.why)}</div>` : ''}
<h4>Lưu dáng ở frame ${i + 1} thành mẫu mới</h4><div class="rjF">${inp('bthNew', '', 'Ví dụ: Thủ kiếm thấp')}${sel('bthNewCat', D.cat !== 'all' && D.cat !== 'pin' ? D.cat : 'def')}</div><button class="btn" id="bthAdd"${off}>＋ Lưu mẫu mới</button><h4>Mẫu của tôi</h4>${mine.length ? bthCards(mine) : '<div class="lbl">Chưa có mẫu nào.</div>'}`;
  if (it) {
    const n = D.ch.three ? bthUsed(it.id) : 0, used = n ? `<div class="lbl">${n} frame trong dự án đã áp thế này. Các frame đó giữ nguyên khi mẫu đổi.</div>` : '';
    h += `<h4>Đang chọn: ${setEsc(it.name)}</h4>${used}`;
    if (it.src === 'mine') h += `<div class="rjF">${inp('bthName', it.name, '')}${sel('bthCat', it.cat)}</div><div class="rjBtns"><button class="btn" id="bthRen">Lưu tên và nhóm</button><button class="btn" id="bthUpd"${off}>Cập nhật mẫu theo dáng ở frame ${i + 1}</button><button class="btn danger" id="bthDel">${D.del === it.id ? 'Chạm lần nữa để xoá mẫu' : 'Xoá mẫu'}</button></div>`;
    else { const m = it.src === 'v3' && bthTkMark(i), fix = m && m[D.ch.role] === it.form.id && m.own && m.own[D.ch.role]; h += `<div class="lbl">${it.src === 'v3' ? 'Thế gốc V3: bảng này không tự sửa số.' : 'Thế có sẵn trong app nên không sửa được. Muốn chỉnh thì áp vào một frame, sửa ở đó rồi lưu thành mẫu mới.'}</div><div class="rjF">${sel('bthCat', it.cat)}</div><div class="rjBtns"><button class="btn" id="bthRen">Lưu nhóm</button></div>${fix ? '<div class="rjMsg" data-lv="warn">Mốc này có phần chỉnh riêng. Đưa vào thế V3 dùng chung thì MỌI mốc của cả 2 vai đang dùng thế này đổi theo (hoàn tác được).</div><button class="btn" id="bthV3">Đưa vào thế V3 dùng chung</button>' : ''}`; }
  }
  return h;
}
function bthWire(ov, body) {
  const D = BTD, all = (a, fn) => body.querySelectorAll(`[data-${a}]`).forEach(b => b.addEventListener('click', () => fn(b.dataset[a], b))), on = (q, fn) => { const b = body.querySelector(q); if (b) b.addEventListener('click', fn); }, val = q => body.querySelector(q).value, again = () => { bthBody(ov); bthPaint(ov); };
  all('bthc', id => { D.ch = D.chars.find(c => c.id === id); const r = bthShown(D.ch, curFrame()) || D.ch.group[0]; ppSel = r.id; requestRender(); D.del = null; again(); });
  all('bths', k => { D.tab = k; D.del = null; bthBody(ov, true); bthPaint(ov); }); all('bthk', k => { D.cat = k; bthPrefSave(); bthBody(ov); });
  all('bth', id => { D.sel = id; D.del = null; if (D.tab === 'tpl') bthBody(ov); else body.querySelectorAll('[data-bth]').forEach(b => { const v = b.dataset.bth === id; b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); }); bthPaint(ov); });
  all('bthpin', id => { bthPin(id); bthBody(ov); });
  on('#bthAdd', () => { const G = bthGrab(D.ch, S.cur); if (G.why) { toast(G.why); return; } const id = bthSaveNew(D.ch, val('#bthNew'), val('#bthNewCat'), G.st); if (id) { D.sel = id; toast('Đã lưu mẫu mới'); } again(); });
  on('#bthRen', () => { const it = bthSel(), c = val('#bthCat'); if (it.src === 'mine') bthRename(D.ch, it, val('#bthName')); if (bthSetCat(it, c)) toast('Đã lưu'); again(); });
  on('#bthUpd', () => { const it = bthSel(), G = bthGrab(D.ch, S.cur); if (G.why) { toast(G.why); return; } if (bthUpdate(D.ch, it, G.st)) toast(`Đã cập nhật mẫu “${it.name}”. Không frame nào thay đổi`, 2600); again(); });
  on('#bthDel', () => { const it = bthSel(); if (D.del !== it.id) { D.del = it.id; bthBody(ov); return; } bthRemove(D.ch, it); D.del = D.sel = null; toast('Đã xoá mẫu. Các frame đã áp giữ nguyên'); again(); });
  on('#bthV3', () => D.job(async () => { const it = bthSel(), m = bthTkMark(S.cur); if (!it || !m || !m.own) return; const R = await BTH_TK.shared(it.form.id, { ...m.own[D.ch.role] }); if (!R || !R.ok) { toast((R && R.error && R.error.message) || BTH_NO_TK, 3200); return; } D.did.push(undoStack[undoStack.length - 1]); toast(`Đã đổi thế V3 dùng chung, dựng lại ${R.frames} frame`); }));
}

async function bthDialog(rid) {
  const chars = bthChars(); if (!chars.length) { await modal({ title: 'Bảng chọn thế', html: '<p>Chưa có nhân vật ghép nào. Lấy một nhân vật từ Kho trước.</p>', buttons: [{ label: 'Đã hiểu', value: 1, primary: true }] }); return; }
  if (playing) stopPlay(); if (stroke) strokeEnd(); commitFloating(); const root = vwRootOf(rid), P = bthPrefs(), D = BTD = { chars, ch: chars.find(c => root && c.group.includes(root)) || chars[0], tab: 'pick', cat: P.cat === 'all' || P.cat === 'pin' || rjHas(BTH_CAT, P.cat) ? P.cat : 'all', full: !!P.full, sel: null, mir: false, list: [], pins: [], pics: new Map(), run: 0, trun: 0, did: [], del: null, busy: false, why: '', map: null };
  try {
    await modal({ title: 'Bảng chọn thế', html: `<div class="rjWrap c3Wrap bthWrap"><div class="rjStage"><div class="r3Stick"><div class="c3View" style="--ar:1"><canvas id="bthCv" aria-label="Xem thử thế trên nhân vật"></canvas></div><div class="rjBtns bthBar"><button class="chip" id="bthPrev" aria-label="Frame trước">◀</button><span class="lbl" id="bthAt"></span><button class="chip" id="bthNext" aria-label="Frame sau">▶</button><button class="chip" data-bthf="0">Sát người</button><button class="chip" data-bthf="1">Cả khung</button><button class="chip" id="bthMir">⇄ Đổi trái ↔ phải</button><button class="chip" id="bthUndo">↶ Hoàn tác</button></div><div id="bthMsg" role="status"></div></div></div><div class="rjSide"><div id="bthBody"></div></div></div>`, buttons: [{ label: 'Đóng', value: null }, { label: '✓ Áp', primary: true, cls: 'bthGo', action: () => { D.apply(); return false; } }]   /* nút áp KHÔNG đóng bảng */,
      onOpen: ov => {
        ov.querySelector('.dlg').classList.add('rjDlg', 'r3Dlg'); ov.querySelector('.bthGo').id = 'bthGo';
        const $o = q => ov.querySelector(q), again = () => { bthBody(ov); bthPaint(ov); }, job = async fn => { if (D.busy) return; D.busy = true; bthFoot(ov); try { await fn(); } finally { D.busy = false; if (BTD === D) again(); } };
        D.job = job; D.apply = () => job(async () => { const it = bthSel(); if (!it) return; const R = await bthApply(D.ch, S.cur, it, D.mir); if (R.why) { toast(R.why, 3200); return; } D.did.push(undoStack[undoStack.length - 1]); toast(`Đã áp “${it.name}” cho ${D.ch.name} ở frame ${S.cur + 1}${R.redo > 0 ? `, nối mượt lại ${R.redo} frame quanh đó` : ''}`, 2600); });
        $o('#bthUndo').addEventListener('click', () => job(async () => { D.did.pop(); await undo(); }));
        for (const [q, d] of [['#bthPrev', -1], ['#bthNext', 1]]) $o(q).addEventListener('click', () => job(() => selectFrame(S.cur + d)));
        $o('#bthMir').addEventListener('click', () => { D.mir = !D.mir; bthThumbs(ov); bthPaint(ov); }); ov.querySelectorAll('[data-bthf]').forEach(b => b.addEventListener('click', () => { D.full = b.dataset.bthf === '1'; bthPrefSave(); bthPaint(ov); }));
        ov.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); again(); requestAnimationFrame(() => BTD === D && bthPaint(ov));
      } });
  } finally { BTD = null; }
}
$('#bthBtn').addEventListener('click', () => bthDialog(ppSel));
