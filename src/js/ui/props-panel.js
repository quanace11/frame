/* ===== 🎛 Bảng thuộc tính theo thứ đang chọn (đợt 2, tính năng 8; như Properties của Animate) =====
   propsFor(sel) trả về các nhóm hàng { id, title, rows, note, more } cho thứ đang chọn; tab Thuộc tính của bảng bên
   (side-panel.js) vẽ từ danh sách đó. Bảng KHÔNG có logic sửa riêng: mỗi hàng gọi hàm sửa sẵn có của tính năng
   (tư thế ppQ + ppEntry, nét vxBegin/vecOp, chữ fxEdit, camera camKeySet, chuyển cảnh trSet, nhân vật ppCharZ…).
   Hàng: { k, label, type: num|color|select|text|btn, get(), … }
     num    : unit, step (mỗi px khi kéo), dec, begin() → ctx, live(ctx, v), commit(ctx), key?: { on, toggle() } (◆)
     color  : set(v)          select : opts [[giá trị, nhãn]], set(v)
     text   : run() (mở hộp sửa)    btn : run(), on? (đang bật)
   Thứ đang chọn (sdSel): mảnh/layer ở công cụ Ghép, nét ở Sửa nét, chữ ở Chữ & FX, không chọn gì = frame. */
function sdSel() {
  const f = curFrame(); if (!f) return { kind: 'none' };
  if (S.tool === 'puppet' && S.pp) {
    const p = ppPart(ppSel);
    if (p) { const rid = ppCharOf(p) || p.id; return rid === p.id ? { kind: 'layer', f, rid, p } : { kind: 'part', f, rid, p }; }
  }
  if (S.tool === 'vedit' && typeof vsel !== 'undefined' && vsel.size) { const sel = selStrokes(); if (sel.length) return { kind: 'vec', f, sel }; }
  if (S.tool === 'fx') { const t = (f.texts || []).find(x => x.id === fxSel); if (t) return { kind: 'text', f, t }; }
  return { kind: 'frame', f };
}
// mở lại bảng cũ của công cụ (nút "Thêm…" cuối mỗi nhóm); màn dọc thì đóng tấm trượt để thấy bảng đó
function sdMore(tool, group, tab) {
  if (S.tool !== tool) setTool(tool);
  panelHidden[tool] = false; showPanel(); if (group && tab) openTab(group, tab);
  if (innerHeight > innerWidth) { S.lyrOpen = false; saveSettings(); lyrSync(true); }
}
// một hàng số sửa tư thế của 1 mảnh (pid) ở frame f: đang kéo chỉ đổi tư thế, thả tay = 1 bước hoàn tác + keyframe của layer
function sdPoseNum(s, pid, k, label, unit, step, dec, get, put, key) {
  return {
    k, label, type: 'num', unit, step, dec, get: () => get((s.f.pp && s.f.pp[pid]) || {}), key,
    begin: () => ({ q0: { ...((s.f.pp && s.f.pp[pid]) || {}) }, b0: ppBoxOf(s.f, s.rid), before: ppState(s.f) }),
    live: (c, v) => { const q = ppQ(s.f, pid); for (const x of Object.keys(q)) delete q[x]; Object.assign(q, c.q0); put(q, v, c); s.f.ver++; requestRender(); },
    commit: c => { ppMarkKey(s.f, pid); pushEntry(ppEntry(s.f, c.before, ppState(s.f))); markEdited(s.f); ppRetween(); ppSyncBar(); updateFrameUI(); requestRender(); }
  };
}
const sd1 = v => (v == null ? 1 : v);
function propsFor(s) {
  const f = s.f, out = [];
  const keyOf = rid => ({ on: ppLayerKey(f, rid), toggle: () => lgSetKey(!ppLayerKey(f, rid)) });
  if (s.kind === 'layer' || s.kind === 'part') {
    const rid = s.rid, p = s.p, root = s.kind === 'layer', rows = [];
    // vị trí / cỡ / xoay: layer = mảnh gốc (cỡ giữ chân đứng yên, xoay quanh giữa hình như khung 8 chấm); mảnh con = quanh khớp của nó
    const keep = (q, c, A) => { const b = c.b0; if (!b) return; const m = xbKeep(b.M, ppMats(ppPoseFor(f))[rid], A(b)); q.dx = (q.dx || 0) + m.dx; q.dy = (q.dy || 0) + m.dy; };
    const feet = b => ({ x: (b.x0 + b.x1) / 2, y: b.y1 }), mid = b => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
    const pn = (...a) => sdPoseNum(s, p.id, ...a);
    if (root) {
      rows.push(pn('x', 'Ngang (X)', '', 2, 0, q => q.dx || 0, (q, v) => { q.dx = v; }, keyOf(rid)));
      rows.push(pn('y', 'Dọc (Y)', '', 2, 0, q => q.dy || 0, (q, v) => { q.dy = v; }, keyOf(rid)));
    }
    rows.push(pn('s', root ? 'Cỡ' : 'Co giãn', '%', 0.5, 0, q => sd1(q.sx) * 100, (q, v, c) => { const k = Math.max(1, v) / 100 / sd1(c.q0.sx); q.sx = sd1(c.q0.sx) * k; q.sy = sd1(c.q0.sy) * k; if (root) keep(q, c, feet); }, keyOf(rid)));
    rows.push(pn('r', 'Xoay', '°', 0.5, 0, q => q.r || 0, (q, v, c) => { q.r = v; if (root) keep(q, c, mid); }, keyOf(rid)));
    // hình thay thế (mắt nhắm, miệng há…): giữ tới lần đổi sau như bảng Ghép
    if (p.alts && p.alts.length) rows.push({ k: 'v', label: 'Hình', type: 'select', opts: [[0, 'Hình gốc'], ...p.alts.map((a, i) => [i + 1, a.name || `Hình ${i + 2}`])],
      get: () => ((f.pp && f.pp[p.id]) || {}).v || 0,
      set: v => { const before = ppState(f), q = ppQ(f, p.id); if (+v) q.v = +v; else delete q.v; ppMarkKey(f, p.id); pushEntry(ppEntry(f, before, ppState(f))); markEdited(f); ppRetween(); ppSyncBar(); requestRender(); } });
    rows.push(root
      ? { k: 'z', label: 'Trước / sau', type: 'btn2', btns: [['⏫ Lên trước', () => ppCharZ(true)], ['⏬ Ra sau', () => ppCharZ(false)]], get: () => p.z }
      : { k: 'z', label: 'Trước / sau', type: 'btn2', btns: [['⏫ Lên trên', () => $('#ppUp').click()], ['⏬ Xuống dưới', () => $('#ppDown').click()]], get: () => p.z });
    if (root) rows.push({ k: 'off', label: 'Ở frame này', type: 'btn', get: () => ppOffAt(f, rid), text: () => (ppOffAt(f, rid) ? '👁 Hiện lại' : '🙈 Ẩn'), run: () => ppOffToggle(rid) });
    if (root) rows.push(...agRows(s));   // 📐 Căn trong khung (align.js)
    if (root) rows.push(...ceRows(s, keyOf));
    if (root) rows.push(...nbRows(s));   // 🌑 bóng chân + ⬜ viền (stand-out.js)
    else rows.push(...jlRows(s));   // 📌 📐 (joint-limits.js)
    if (root) rows.push(...rkRows(s));   // 🩺 Kiểm tra bộ xương (rig-check.js)
    if (root) rows.push(...jlLayerRows(s));   // 🤪 bỏ giới hạn khớp ở frame này (joint-limits.js)
    if (root) rows.push(...prRows(s));   // 🤲 Cầm đạo cụ (props.js)
    rows.push(...tgRows(s));   // 🎯 (attach.js)
    if (root) rows.push(...alRows(s));   // 😌 (auto-alive.js)
    if (root) rows.push(...zdRows(s));   // 🎥 Gần ↔ Xa (z-depth.js)
    if (root) rows.push(...stgRows(s));   // 🏟 Sân khấu (stage.js)
    if (root) rows.push(...bfRows(s));   // 🎋 vật thể + vùng va chạm (stage-forest.js)
    if (root) rows.push(...bkRows(s));   // 💥 trúc gãy (stage-break.js)
    if (root) rows.push(...zcRows(s));   // 🔮 chưởng lực (stage-blast.js)
    if (root) rows.push(...blRows(s));   // 🔀 Hoà trộn (blend.js)
    if (root) rows.push(...csRows(s));   // 🎨 Màu nhân vật (char-styles.js)
    if (root) rows.push(...bpRows(s));   // 🖼 Nền tranh nhiều lớp (stage-paint.js)
    if (root) rows.push(...emRows(s));   // 🍂 Hạt từ hình (emitter.js)
    if (root) rows.push(...wtRows(s));   // ⚔ Vệt gậy / kiếm (weapon-trail.js)
    if (root) rows.push(...kbRows(s));   // 🗡 mốc chuôi / mũi, xoay quanh chuôi (blade-contact-ui.js)
    rows.push(...mtRows(s));   // 💨 Vệt (motion-trail.js)
    rows.push(...ldRows(s, keyOf));   // 🧊 Góc nhìn / Ra trước (limb-depth.js)
    rows.push(...folRows(s));   // 🎐 Lắc theo (secondary.js)
    rows.push(...lmRows(s));   // 🎭 Mặt nạ (layer-mask.js)   // 🎨 Màu theo bản thể (color-fx.js)
    const key = ppLayerKey(f, rid);
    out.push({ id: root ? 'layer' : 'part', title: (root ? 'Layer: ' : 'Mảnh: ') + (root ? lyrName(p) : p.name || (PP_ROLES[p.role] || p.role || 'mảnh')), rows,
      note: key ? '◆ Keyframe: đổi số ở đây là đặt dáng ở frame này' : '◇ Frame tự chuyển: đổi số ở đây thì frame này thành keyframe',
      more: ['Thêm… (bảng Ghép)', () => sdMore('puppet', 'pp', root ? 'pose' : 'parts')] });
  }
  if (s.kind === 'vec') {
    const sel = s.sel, a = sel[0];
    out.push({ id: 'vec', title: sel.length > 1 ? `${sel.length} nét đang chọn` : 'Nét vector', rows: [
      { k: 'c', label: 'Màu', type: 'color', get: () => a.c, set: v => vecOp((g, ss) => { for (const st of ss) st.c = v; }) },
      { k: 'w', label: 'Độ dày', type: 'num', unit: '', step: 0.2, dec: 1, min: 0.5, max: 200, get: () => a.w,
        begin: () => (vxBegin(), {}), live: (c, v) => { for (const st of selStrokes()) st.w = v; requestRender(); }, commit: () => vxEnd() },
      { k: 'a', label: 'Độ đậm', type: 'num', unit: '%', step: 0.5, dec: 0, min: 5, max: 100, get: () => sd1(a.a) * 100,
        begin: () => (vxBegin(), {}), live: (c, v) => { for (const st of selStrokes()) { if (v >= 100) delete st.a; else st.a = v / 100; } requestRender(); }, commit: () => vxEnd() },
      { k: 'fill', label: 'Tô trong', type: 'btn', get: () => 0, text: () => '🪣 Đổ màu vào trong', run: () => { setTool('fill'); toast('🪣 Chạm vào bên trong nét để tô (lớp Màu)', 2500); } }
    ], more: ['Thêm… (bảng Sửa nét)', () => sdMore('vedit')] });
  }
  if (s.kind === 'text') {
    const t = s.t;
    const txNum = (k, label, unit, step, get, put) => ({ k, label, type: 'num', unit, step, dec: 0, get: () => get(t),
      begin: () => ({ before: fxState(f) }), live: (c, v) => { put(t, v); f.ver++; requestRender(); },
      commit: c => { pushEntry({ t: targetOf(f), fxe: true, before: c.before, after: fxState(f), bytes: 400 }); queueThumbFor(f); scheduleSave(); fxSyncBar(); } });
    const anim = (k, label, L) => ({ k, label, type: 'select', opts: Object.entries(L), get: () => t[k] || '', set: v => txSetAnim(k, v) });
    out.push({ id: 'text', title: 'Chữ', rows: [
      { k: 'str', label: 'Nội dung', type: 'text', get: () => t.str, run: async () => { const v = await fxAskText(t.str); if (v) fxEdit(() => { t.str = v; }); } },
      txNum('size', 'Cỡ', '', 0.5, x => x.size || 90, (x, v) => { x.size = clamp(Math.round(v), 10, 600); }),
      txNum('rot', 'Xoay', '°', 0.5, x => x.rot || 0, (x, v) => { x.rot = v; }),
      { k: 'color', label: 'Màu', type: 'color', get: () => t.color || '#ffffff', set: v => fxEdit(() => { t.color = v; }) },
      anim('an', 'Hiện ra', TX_IN), anim('lp', 'Lặp', TX_LP), anim('ao', 'Biến mất', TX_OUT)
    ], more: ['Thêm… (bảng Chữ)', () => sdMore('fx', 'fx', 'text')] });
  }
  // frame: luôn có (khi chọn thứ khác thì nằm dưới, có thể gập)
  const cam = camAt(S.cur), camRow = { k: 'cz', label: '🎥 Camera', type: 'num', unit: '%', step: 0.5, dec: 0, min: 100, max: 800, get: () => Math.round(cam.z * 100),
    key: { on: !!f.cam, toggle: () => fxEdit(g => { if (g.cam) g.cam = null; else camKeySet(g, camAt(S.cur)); }) },
    begin: () => ({ before: fxState(f), c0: camAt(S.cur) }), live: (c, v) => { camKeySet(f, { ...c.c0, z: v / 100 }); f.ver++; requestRender(); },
    commit: c => { pushEntry({ t: targetOf(f), fxe: true, before: c.before, after: fxState(f), bytes: 400 }); queueThumbFor(f); scheduleSave(); fxSyncBar(); } };
  const rollRow = { k: 'cr', label: '🎥 Nghiêng', type: 'num', unit: '°', step: 0.5, dec: 0, min: -CAM_RMAX, max: CAM_RMAX, get: () => Math.round(cam.r || 0),
    key: camRow.key,
    begin: () => ({ before: fxState(f), c0: camAt(S.cur) }), live: (c, v) => { camKeySet(f, { ...c.c0, r: v }); f.ver++; requestRender(); },
    commit: camRow.commit };
  const trSel = (k, label, at) => ({ k, label, type: 'select', opts: [['', '— không —'], ...Object.entries(TR_KINDS).map(([id, K]) => [id, K.ic + ' ' + K.label])], get: () => (f[at === 'in' ? 'tr' : 'tre'] || {}).k || '',
    set: v => { const o = S.trOpt.at; S.trOpt.at = at; if (v) trSet(v); else { delete f[at === 'in' ? 'tr' : 'tre']; scheduleSave(); fxSyncBar(); requestRender(); } S.trOpt.at = o; } });
  out.push({ id: 'frame', title: `Frame ${S.cur + 1}/${S.frames.length}`, rows: [
    { k: 'dur', label: 'Thời lượng', type: 'num', unit: 's', step: 0.01, dec: 2, min: 0.02, max: 30, get: () => f.dur / 1000,
      begin: () => ({}), live: () => {}, commit: (c, v) => setDur(Math.round(v * 1000)) },
    camRow, rollRow,
    ...bbRows(),
    { k: 'flt', label: '🌈 Màu phim', type: 'select', opts: [['', '— không —'], ...Object.entries(FLT_KINDS).map(([id, K]) => [id, K[0] + ' ' + K[1]])], get: () => f.flt || '',
      set: v => { if (v) f.flt = v; else delete f.flt; f.ver++; f.playKey = ''; queueThumbFor(f); scheduleSave(); requestRender(); } },
    trSel('tr', '🎞 Chuyển cảnh vào', 'in'), trSel('tre', '🎞 Chuyển cảnh ra', 'out'),
    { k: 'mk', label: '🏷 Mốc', type: 'btn', get: () => (mkAt(S.cur) ? 1 : 0), text: () => (mkAt(S.cur) ? '🏷 ' + mkAt(S.cur).name : '＋ Thêm mốc'), run: () => mkEdit(S.cur) },
    { k: 'xn', label: '📝 Ghi chú', type: 'btn', get: () => (f.xn ? 1 : 0), text: () => (f.xn ? '📝 ' + (f.xn.length > 18 ? f.xn.slice(0, 18) + '…' : f.xn) : '＋ Thêm ghi chú'), run: () => xnEdit(S.cur) }
  ], note: s.kind === 'frame' ? sdHint() : '', more: ['Thêm… (Camera, hiệu ứng, chuyển cảnh)', () => sdMore('fx', 'fx', 'cam')] });
  return out;
}
function sdHint() {
  if (S.tool === 'puppet') return 'Chạm 1 nhân vật / ảnh để xem vị trí, cỡ, góc xoay; chạm 2 lần 1 mảnh để sửa riêng mảnh đó';
  if (S.tool === 'vedit') return 'Chạm 1 nét để đổi màu, độ dày';
  if (S.tool === 'fx') return 'Chạm 1 chữ trên khung để sửa nội dung, cỡ, màu, kiểu động';
  return 'Cầm Ghép / Sửa nét / Chữ & FX rồi chạm 1 thứ trên khung để xem thuộc tính của nó';
}
