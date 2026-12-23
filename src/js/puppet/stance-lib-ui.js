/* ===== ⚔ Bảng Thế kiếm V3 (stance-lib.js): đọc thử tệp, chọn 2 vai, áp dụng; đã áp thì thay thế ở từng mốc =====
   Menu → Nhân vật → Thế kiếm V3, 🔎 "thế kiếm". Mở tệp chỉ đọc: dự án chỉ đổi khi bấm ✓ Áp dụng. window.FrameStudioStances = cùng việc cho AI ngoài. */
const tkOpt = (list, v, none) => (none ? `<option value="">${none}</option>` : '') + list.map(([id, n]) => `<option value="${setEsc(id)}"${id === v ? ' selected' : ''}>${setEsc(n)}</option>`).join('');
const tkMsg = (lv, t) => `<div class="rjMsg" data-lv="${lv}">${setEsc(t)}</div>`;
function tkReportHtml(R) {
  if (!R.ok) return tkMsg('error', R.error.message) + (R.details || []).slice(0, 12).map(t => tkMsg('error', t)).join('') + (R.details && R.details.length > 12 ? tkMsg('error', `… còn ${R.details.length - 12} chỗ nữa`) : '');
  const r = R.report, p = tkFps(R.lib.marks); return `<div class="tkSum" id="tkSum"><b>${r.forms}</b> thế · <b>${r.marks}</b> mốc · <b>2</b> vai (xanh, đỏ) · ${String(r.seconds).replace('.', ',')} giây</div>${r.marks ? tkMsg('info', `${p.fps} hình/giây khớp các mốc${p.err > 1e-4 ? `, lệch nhiều nhất ${Math.round(p.err * 1000)} ms` : ' đúng từng hình'}`) : ''}` +
    r.warnings.slice(0, 8).map(t => tkMsg('warn', t)).join('') + (r.warnings.length > 8 ? tkMsg('warn', `… còn ${r.warnings.length - 8} ghi chú nữa`) : '') + `<details><summary>Danh sách thế</summary><div class="tkForms">${R.lib.forms.map(f => `<span>${f.id}. ${setEsc(f.name)}</span>`).join('')}</div></details>`;
}
async function tkDialog() {
  if (playing) stopPlay(); if (S.tk && tkList().length) return tkMarksDialog();
  const chars = ppRoots().filter(r => tkPart(r.id, 'legL') || tkPart(r.id, 'armL') || tkPart(r.id, 'torso')), props = ppRoots().filter(r => r.prop || lyrParts(r.id).length === 1 && !chars.includes(r)), pre = ppRoots().map(r => [r.id, lyrName(r)]);
  const cast = { blue: chars[0] ? tkCast(chars[0].id) : null, red: chars[1] ? tkCast(chars[1].id) : null }; let R = null, seq = 0;
  const name = id => (pre.find(q => q[0] === id) || [])[1], opts = L => L.map(p => [p.id, name(p.id)]);
  const run = await modal({
    title: '⚔ Thế kiếm V3', html: `<p class="hint">Chọn tệp TuThe-V3.json. App chỉ đọc thử, dự án chưa đổi cho tới khi bấm Áp dụng.</p><div class="rjBtns"><label class="chip tkFile">📂 Chọn tệp JSON<input type="file" id="tkFile" accept=".json,application/json" hidden></label></div><div id="tkRep"></div><div id="tkCast"></div>`,
    buttons: [{ label: 'Đóng', value: null }, { label: '✓ Áp dụng', primary: true, value: 1, cls: 'tkGo' }],
    onOpen: ov => {
      const go = ov.querySelector('.tkGo'), rep = ov.querySelector('#tkRep'), box = ov.querySelector('#tkCast'); go.id = 'tkGo'; ov.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
      const draw = () => {
        rep.innerHTML = R ? tkReportHtml(R) : ''; const no = R && R.ok ? tkBlock(cast) : null; go.disabled = !(R && R.ok) || !!no;
        box.innerHTML = !(R && R.ok) ? '' : TK_ROLES.map(k => { const c = cast[k], miss = tkMissing(c); return `<h4>${TK_ROLE_NAMES[k]}</h4><div class="rjF"><label>Nhân vật<select data-tkr="${k}">${tkOpt(opts(chars), c && c.r, 'Chọn…')}</select></label><label>Kiếm<select data-tkw="${k}"${c ? '' : ' disabled'}>${tkOpt(opts(props), c && c.w, 'Không có')}</select></label><label>Tay cầm kiếm<select data-tkh="${k}"${c ? '' : ' disabled'}>${tkOpt([['R', 'Tay phải'], ['L', 'Tay trái']], c && c.hand)}</select></label><label>Hình gốc nhìn về<select data-tkn="${k}"${c ? '' : ' disabled'}>${tkOpt([['-1', 'Bên trái'], ['1', 'Bên phải']], c && String(c.nat))}</select></label></div>${c ? (miss.length ? tkMsg(miss.some(q => q.need) ? 'error' : 'warn', 'Thiếu: ' + miss.map(q => q.text).join(', ')) : tkMsg('info', 'Đủ bộ phận')) : ''}`; }).join('') + (no ? tkMsg('error', no.error.message) : tkMsg('info', `Thêm frame mới sau frame ${S.cur + 1}. Frame và hình đang có giữ nguyên, ↶ là bỏ hết.`));
        box.querySelectorAll('select').forEach(e => e.addEventListener('change', () => { const d = e.dataset, k = d.tkr || d.tkw || d.tkh || d.tkn; if (d.tkr) cast[k] = e.value ? tkCast(e.value) : null; else if (d.tkw) cast[k] = { ...tkCast(cast[k].r, e.value || null), hand: cast[k].hand, nat: cast[k].nat }; else if (d.tkh) cast[k] = { ...cast[k], hand: e.value }; else cast[k] = { ...cast[k], nat: +e.value }; draw(); }));
      };
      ov.querySelector('#tkFile').addEventListener('change', async e => { const f = e.target.files[0], n = ++seq; e.target.value = ''; if (!f) return; const q = f.size > 5e6 ? tkErr('TOO_BIG', 'Tệp lớn hơn 5 MB, không phải tệp thế kiếm.') : tkParse(await f.text()); if (n === seq) { R = q; draw(); } }); draw();
    } });
  if (!run || !R || !R.ok) return null; const pm = progress('Đang dựng các thế…'); let out; await new Promise(r => setTimeout(r, 30)); try { out = await tkApply(R.lib, cast); } finally { pm.close(); }
  if (!out.ok) { toast(out.error.message, 4000); return out; } await selectFrame(out.from); toast(`✓ Đã thêm ${out.frames} frame, ${R.lib.marks.length} mốc${out.short > 0.5 ? `. Có chỗ chân thiếu tầm ${Math.round(out.short)} px` : ''}. ↶ là bỏ hết`, 3600); return out;
}
// các mốc đã áp: chạm số giây = tới mốc, ô chọn = thay thế của đúng vai đó
async function tkMarksDialog() {
  const forms = () => S.tk.forms.map(f => [String(f.id), `${f.id}. ${f.name}`]), rows = () => tkList().map(({ m, i }) => `<div class="tkRow${i === S.cur ? ' on' : ''}"><button class="chip" data-tkgo="${i}">${String(m.t).replace('.', ',')} s</button>${TK_ROLES.map(r => `<select data-tks="${m.id}" data-role="${r}" aria-label="${TK_ROLE_NAMES[r]}">${tkOpt(forms(), String(m[r]))}</select>`).join('')}</div>`).join('');
  return modal({ title: '⚔ Thế kiếm V3 · các mốc', html: `<p class="hint">Đổi thế ở 1 mốc chỉ dựng lại đúng vai đó, tới mốc liền trước và liền sau. Chỗ bạn đã sửa tay trong khoảng ấy bị dựng lại.</p><div class="tkRow tkHead"><span>Mốc</span><b>${TK_ROLE_NAMES.blue}</b><b>${TK_ROLE_NAMES.red}</b></div><div id="tkRows">${rows()}</div>`, buttons: [{ label: 'Đóng', value: null, primary: true }],
    onOpen: ov => { ov.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); const L = ov.querySelector('#tkRows'), on = () => { L.querySelectorAll('[data-tkgo]').forEach(b => b.addEventListener('click', async () => { await selectFrame(+b.dataset.tkgo); redraw(); })); L.querySelectorAll('[data-tks]').forEach(e => e.addEventListener('change', async () => { L.inert = true; const r = await tkSetForm(e.dataset.tks, e.dataset.role, +e.value); L.inert = false; toast(r.ok ? `✓ ${TK_ROLE_NAMES[e.dataset.role]}: đổi 1 mốc, dựng lại ${r.frames} frame` : r.error.message, 2600); redraw(); })); }, redraw = () => { const y = L.scrollTop; L.innerHTML = rows(); L.scrollTop = y; on(); }; on(); } });
}
const FrameStudioStances = (() => {
  const turn = fn => (...a) => { let k; try { k = structuredClone(a); } catch (e) { return Promise.resolve(tkErr('BAD_DATA', 'Chỉ nhận dữ liệu JSON.')); } return vwApiTurn(async () => { if (action || ppSetup || document.querySelector('.ov')) return tkErr('BUSY', 'App đang bận hoặc đang mở một bảng.'); try { return await fn(...k); } catch (e) { console.error(e); return tkErr('INTERNAL', String(e.message || e)); } }); };
  const who = o => { const c = {}; for (const r of TK_ROLES) { const q = rjObj(o) && o[r], root = rjObj(q) && ppPart(q.rootId); if (!root || root.parent) return null; if (q.swordId && (!ppPart(q.swordId) || ppPart(q.swordId).parent)) return null; c[r] = tkCast(q.rootId, q.swordId === undefined ? undefined : q.swordId || null); if (q.hand === 'L' || q.hand === 'R') c[r].hand = q.hand; if (q.facing === 'left' || q.facing === 'right') c[r].nat = q.facing === 'left' ? -1 : 1; } return c; };
  return Object.freeze({
    version: 1, canApply: () => !!TK_RIG, fields: () => TK_FIELDS.map(([id, name, unit]) => ({ id, name, unit })),
    inspect: json => { const R = tkParse(json); return structuredClone(R.ok ? { ok: true, ...R.report, fps: tkFps(R.lib.marks), forms: R.lib.forms, timeline: R.lib.marks } : R); },
    listCharacters: () => ppRoots().map(r => ({ rootId: r.id, name: lyrName(r), missing: tkMissing(tkCast(r.id)).map(q => q.role) })),
    getState: () => (S.tk ? { ok: true, ...structuredClone(S.tk), marks: tkList().map(({ m, i }) => ({ ...structuredClone(m), frameIndex: i })) } : { ok: true, marks: [], forms: [] }),
    apply: turn(async (json, cast, opt = {}) => { const R = tkParse(json); if (!R.ok) return R; const c = who(cast); if (!c) return tkErr('BAD_CAST', 'cast = {blue: {rootId, swordId?, hand?, facing?}, red: {…}}.'); if (opt && opt.fps !== undefined && !(Number.isInteger(opt.fps) && opt.fps >= 6 && opt.fps <= 60)) return tkErr('BAD_DATA', 'fps là số nguyên 6 đến 60.'); return tkApply(R.lib, c, opt || {}); }),
    // 12 số thật sự dùng ở mốc này (mẫu + số thay riêng); frame nháp của 1 thế, không ghi gì
    values: (markId, role) => { const m = S.tk && TK_ROLES.includes(role) && S.tk.marks.find(q => q.id === markId); return m ? { ok: true, form: m[role], values: structuredClone(tkVals(m, role)) } : tkErr('MARK_NOT_FOUND', 'Không tìm thấy mốc.'); },
    preview: (rootId, values) => { const p = ppPart(rootId), d = p && !p.parent && tkNums(values) ? tkDraft(tkCast(rootId), values) : undefined; return d ? { ok: true, pose: structuredClone(d.pp), short: d.short } : d === null ? tkBlock(null) || tkErr('MISSING_PARTS', 'Nhân vật thiếu bộ phận.') : tkErr('BAD_DATA', 'preview(rootId, 12 số của thế).'); },
    setForm: turn(tkSetForm), setOwnValues: turn(tkSetOwn), setSharedValues: turn(tkSetShared),
  });
})();
window.FrameStudioStances = FrameStudioStances;
