/* ===== 🤖 window.FrameStudioCalib: API hiệu chuẩn nhân vật đa góc cho AI / công cụ ngoài (R2.5, docs/rig-r25-api.md) =====
   Lớp ngoài của rig-calib.js (dữ liệu p.rc) + rig-cal-turn.js + rig-cal-report.js, KHÔNG giữ dữ liệu riêng. Cùng quy ước với
   FrameStudioViews / FrameStudioRig: groupId = vw.g, angle = số góc, kết quả là bản sao {ok: true, …} | {ok: false, error: {code, message}}.
   - Đọc + xem trước (chạy ngay, không đổi gì): help getSchema listCharacters getCalibration previewCalibration getNormalizedSkeleton
     convertPoint getCalibrationReport previewTurntable renderViewPreview
   - Ghi (Promise, xếp hàng chung vwApiTurn): applyCalibration setReferenceView setHeightReference setGroundAnchor fixRotations resetCalibration.
     Mọi lệnh ghi dựng Map nháp (drafts) cho cả nhóm, kiểm tra hết rồi mới rcWrite 1 lần: 1 lệnh = 1 bước hoàn tác, sai 1 chỗ thì không ghi chỗ nào.
   previewCalibration và applyCalibration dùng chung 1 hàm draft() nên xem trước ra đúng số sẽ ghi. tests/test_rig_r25_api.py */
const FrameStudioCalib = (() => {
  const ERRORS = {
    INVALID_ARGUMENT: 'Thiếu trường, thừa trường hoặc sai kiểu dữ liệu.', INVALID_ANGLE: 'angle phải là số 0, 45, 90, 135, 180, 225, 270, 315 (hoặc tên góc cũ như trong FrameStudioRig).', INVALID_COORDINATE: 'x và y phải là số hữu hạn, trong khoảng ±100000.', OUT_OF_RANGE: 'Số nằm ngoài giới hạn.',
    GROUP_NOT_FOUND: 'Không tìm thấy nhân vật theo groupId.', VIEW_MISSING: 'Nhân vật chưa có góc này.', VIEW_MIRRORED: 'Góc này là hình lật ngang, không có dữ liệu riêng: hãy sửa ở góc gốc.', FRAME_NOT_FOUND: 'Không tìm thấy frame theo frameId.', PART_NOT_FOUND: 'partId không phải mảnh của góc này.',
    NOT_CALIBRATED: 'Góc này chưa hiệu chuẩn.', MISSING_MARKS: 'Thiếu mốc nên không tính được; đặt mốc trước rồi thử lại.', NO_POSITION: 'Không tính được vị trí.',
    BUSY: 'App đang bận (đang vẽ, kéo, cắt nhân vật hoặc đang mở bảng Hiệu chuẩn / Liên kết khớp / Xương 3D); thử lại sau.', INTERNAL: 'Lỗi trong app.',
  };
  const err = (code, more) => { const e = new Error(ERRORS[code] + (more ? ' ' + more : '')); e.rcCode = code; throw e; };
  const bad = e => { if (!e.rcCode) console.error(e); return { ok: false, error: { code: e.rcCode || 'INTERNAL', message: String(e.message || e) } }; };
  const read = fn => (...a) => { try { return rjCopy({ ok: true, ...fn(...a) }); } catch (e) { return bad(e); } };
  const write = fn => (...a) => {   // chép đầu vào ngay lúc gọi; bận hay không thì xét lúc tới lượt
    let k; try { k = structuredClone(a); } catch (e) { return Promise.resolve({ ok: false, error: { code: 'INVALID_ARGUMENT', message: 'Chỉ được truyền dữ liệu JSON.' } }); }
    return vwApiTurn(async () => { try { if (action || ppSetup || RJD || R3D || (typeof RCD !== 'undefined' && RCD)) err('BUSY'); return rjCopy({ ok: true, ...await fn(...k) }); } catch (e) { return bad(e); } });   // eslint-disable-line no-undef
  };

  /* --- kiểm tra đầu vào --- */
  const obj = (o, what, keys) => { if (!rjObj(o)) err('INVALID_ARGUMENT', `${what} phải là object.`); const x = Object.keys(o).filter(k => !keys.includes(k)); if (x.length) err('INVALID_ARGUMENT', `${what} không có trường: ${x.join(', ').slice(0, 80)}.`); return o; };
  const num = (v, what, a, b) => { if (!rcNum(v)) err('INVALID_ARGUMENT', `${what} phải là số.`); if (v < a || v > b) err('OUT_OF_RANGE', `(${what}: ${a} đến ${b})`); return v; };
  const flag = (v, what) => (v === undefined || typeof v === 'boolean' ? !!v : err('INVALID_ARGUMENT', `${what} là true hoặc false.`));
  const pick = (v, what, list) => (list.includes(v) ? v : err('INVALID_ARGUMENT', `${what}: ${list.join(', ')}.`));
  const xy = (o, what) => { for (const k of ['x', 'y']) if (!rcNum(o[k]) || Math.abs(o[k]) > 1e5) err('INVALID_COORDINATE', `(${what}.${k})`); return { x: o.x, y: o.y }; };
  const groupOf = id => (typeof id === 'string' && id && S.pp && vwAll().find(g => g[0].vw.g === id)) || err('GROUP_NOT_FOUND');
  const kindOf = a => (typeof a === 'string' ? (rjHas(VW_KINDS, a) && vwAngleOf(a) == null ? a : null) : vwKindForAngle(a)) || err('INVALID_ANGLE');
  const angOf = r => vwAngleOf(r.vw.k) ?? r.vw.k;
  const viewOf = (g, angle) => { const A = vwAvail(g)[kindOf(angle)] || err('VIEW_MISSING', `(${angle})`); return { root: ppPart(A.rid), fl: !!A.fl, head: { groupId: g[0].vw.g, angle, rootId: A.rid, mirrored: !!A.fl } }; };
  const ownOf = (g, angle) => { const V = viewOf(g, angle); if (V.fl) err('VIEW_MIRRORED', `(${angle})`); return V; };
  const frameOf = id => S.frames.find(f => f.id === id) || err('FRAME_NOT_FOUND');
  // điểm trên hình của 1 góc: {partId, x, y}, hệ hình gốc như FrameStudioRig
  const pointOf = (root, p, what) => { obj(p, what, ['partId', 'x', 'y']); if (typeof p.partId !== 'string' || !lyrParts(root.id).some(q => q.id === p.partId)) err('PART_NOT_FOUND', `(${what})`); return { partId: p.partId, ...xy(p, what) }; };

  /* --- bản nháp cho cả nhóm --- */
  // hiệu chuẩn đang có để sửa tiếp; mốc nằm trên mảnh đã xoá thì bỏ, nếu không thì góc đó không ghi được nữa
  const calOf = (root, D) => { if (D.has(root.id)) return D.get(root.id); const c = rcOf(root), ids = new Set(lyrParts(root.id).map(p => p.id)); for (const k of Object.keys(c.marks)) if (!ids.has(c.marks[k].partId)) delete c.marks[k]; return c; };
  const base = g => new Map(g.map(r => [r.id, calOf(r, new Map())]));
  const setMark = (root, c, k, p, what) => { if (p === undefined) return; if (p === null) delete c.marks[k]; else c.marks[k] = pointOf(root, p, what); };
  const DIRS = ['elbowL', 'elbowR', 'kneeL', 'kneeR', 'footL', 'footR'], GRIP = { direction: 'a', palm: 'p', wrist: 'w', weapon: 'o' };
  const VIEW = ['scale', 'offset', 'skullTop', 'ground', 'feet', 'standing', 'directions', 'grips', 'fixRestRotation'], OPT = ['reference', 'height', 'auto', 'angles', 'views'], STEPS = ['height', 'ground', 'center'];
  function viewIn(root, c, o, what) {   // mốc, chân, hướng, điểm cầm: thứ tự trước khi tự căn
    setMark(root, c, 'skullTop', o.skullTop, what + '.skullTop'); setMark(root, c, 'ground', o.ground, what + '.ground');
    if (o.feet !== undefined) for (const [s, v] of Object.entries(obj(o.feet, what + '.feet', ['L', 'R']))) if (v === null) delete c.feet[s]; else c.feet[s] = pick(v, `${what}.feet.${s}`, Object.keys(RC_FEET));
    if (o.standing !== undefined) { if (o.standing === null) delete c.stand; else c.stand = pick(o.standing, what + '.standing', ['L', 'R', 'both']); }
    if (o.directions !== undefined) for (const [k, v] of Object.entries(obj(o.directions, what + '.directions', DIRS))) if (v === null) delete c.dir[k]; else c.dir[k] = k.startsWith('foot') ? rcAngleNorm(num(v, `${what}.directions.${k}`, -3600, 3600)) : pick(v, `${what}.directions.${k}`, [-1, 0, 1]);
    if (o.grips !== undefined) for (const [s, v] of Object.entries(obj(o.grips, what + '.grips', ['L', 'R']))) {
      if (v === null) { delete c.grip[s]; continue; } const n = { ...(c.grip[s] || {}) };
      for (const [k, d] of Object.entries(obj(v, `${what}.grips.${s}`, Object.keys(GRIP)))) if (d === null) delete n[GRIP[k]]; else n[GRIP[k]] = rcAngleNorm(num(d, `${what}.grips.${s}.${k}`, -3600, 3600));
      if (Object.keys(n).length) c.grip[s] = n; else delete c.grip[s];
    }
    if (flag(o.fixRestRotation, what + '.fixRestRotation') && root.rj && root.rj.rest) c.map = rcRestFixed(c.map || rjOf(root));
  }
  /* options = {reference: góc, height: số | null, auto: true | false | ['height', 'ground', 'center'], angles: [góc được tự căn], views: {góc: {…}}}
     → {D: Map(rootId → cal), items: kết quả tự căn, touched: Set(rootId)}. Không ghi gì. auto thiếu: có views thì false, không thì true */
  function draft(g, options = {}) {
    const o = obj(options, 'options', OPT), D = base(g), views = [];
    if (o.views !== undefined) {
      if (!rjObj(o.views)) err('INVALID_ARGUMENT', 'views phải là object {góc: thiết lập}.');
      for (const [k, v] of Object.entries(o.views)) { const { root } = ownOf(g, /^\d+$/.test(k) ? +k : k), what = `views.${k}`; if (views.some(q => q[0] === root)) err('INVALID_ARGUMENT', `${what} có 2 lần.`); viewIn(root, D.get(root.id), obj(v, what, VIEW), what); views.push([root, v, what]); }
    }
    const auto = o.auto === undefined ? !views.length : o.auto, only = auto === true ? STEPS : auto === false ? null : Array.isArray(auto) && auto.length ? auto.map(k => pick(k, 'auto', STEPS)) : err('INVALID_ARGUMENT', "auto là true, false hoặc mảng gồm 'height', 'ground', 'center'.");
    const ref = o.reference === undefined ? rcRefRoot(g, D) : ownOf(g, o.reference).root; if (o.angles !== undefined && (!Array.isArray(o.angles) || !o.angles.length)) err('INVALID_ARGUMENT', 'angles là mảng góc, không rỗng.');
    const asked = o.angles ? o.angles.map(a => ownOf(g, a).root.id) : null;
    if (o.reference !== undefined) moveRef(g, D, ref);
    if (o.height !== undefined) { const c = D.get(ref.id), was = rcRef(g, D).height; for (const r of g) if (r !== ref) { delete D.get(r.id).ref; delete D.get(r.id).h; } c.ref = 1; if (o.height === null) delete c.h; else c.h = num(o.height, 'height', 10, 20000); const now = rcRef(g, D).height; if (was && now && was !== now) scaleAll(g, D, now / was); }
    let items = [], out = D; const step = (list, k) => { const R = rcAuto(g, { drafts: out, ref: ref.id, only: k, ...(list ? { roots: list } : {}) }); out = R.drafts; return R.items; };
    if (only) { items = step(asked, only); const miss = asked && items.find(q => q.missing.length); if (miss) err('MISSING_MARKS', `(góc ${angOf(ppPart(miss.rootId))}: ${miss.missing.join(', ')})`); }
    for (const [root, v, what] of views) {   // số đặt tay thắng số tự căn
      if (v.scale === undefined && v.offset === undefined) continue; let c = out.get(root.id);
      if (!rcDone(c)) { const q = step([root.id], STEPS)[0]; c = out.get(root.id); if (!rcDone(c)) { if (v.scale === undefined || !rcMeasure(root, c).ground) err('MISSING_MARKS', `(${what}: ${q.missing.join(', ')})`); const m = rcMeasure(root, c); c = { ...c, s: 1, o: { x: (m.center || m.ground).x, y: m.ground.y } }; } }
      c = { ...c }; if (v.scale !== undefined) c.s = num(v.scale, what + '.scale', 0.02, 50); if (v.offset !== undefined) c.d = { ...c.d, ...Object.fromEntries(Object.entries(obj(v.offset, what + '.offset', ['x', 'y'])).map(([k, n]) => [k, num(n, `${what}.offset.${k}`, -1e5, 1e5)])) };
      out.set(root.id, c);
    }
    return { D: out, items };
  }
  // cả nhóm đổi đơn vị: tỉ lệ giữa các góc và phần chỉnh tay giữ nguyên
  const scaleAll = (g, D, k) => { for (const r of g) { const c = D.get(r.id); if (rcDone(c)) D.set(r.id, { ...c, s: c.s * k, d: { x: c.d.x * k, y: c.d.y * k } }); } };
  // đổi góc chuẩn: đơn vị mới = pixel của góc chuẩn mới. Góc chuẩn mới chưa hiệu chuẩn thì chỉ đánh dấu
  function moveRef(g, D, ref) {
    const was = rcRefRoot(g, D), c = D.get(ref.id); for (const r of g) { const q = { ...D.get(r.id) }; if (r !== ref) { delete q.ref; delete q.h; } D.set(r.id, q); }
    D.set(ref.id, { ...c, ref: 1 }); if (was !== ref && rcDone(c)) scaleAll(g, D, 1 / c.s);
  }
  // ghi mọi bản nháp trong 1 bước. Trả danh sách góc thật sự đổi
  async function put(g, D) {
    for (const r of g) { const q = rcCheck(r, D.get(r.id))[0]; if (q) err('OUT_OF_RANGE', `(góc ${angOf(r)}: ${q.text})`); }
    const sig = r => JSON.stringify([r.rc || null, r.rj || null]), was = new Map(g.map(r => [r.id, sig(r)])), changed = await rcWrite(g.map(r => [r, D.get(r.id)])); return { changed, changedAngles: g.filter(r => sig(r) !== was.get(r.id)).map(angOf) };
  }

  /* --- kết quả --- */
  const pt = p => (p ? rjPt(p) : null), deg = v => (rcNum(v) ? rjR(v) : null);
  const MARK = ['skullTop', 'headCenter', 'neck', 'shoulder', 'hip', 'knee', 'ankle', 'groundL', 'groundR', 'ground', 'center', 'pelvis', 'root'];
  function calOut(root, c, fl) {
    const m = rcMeasure(root, c), T = rcMat(root, c, fl), grip = s => { const q = rcGrip(root, s, c); return q ? { partId: q.partId, x: rjR(q.x), y: rjR(q.y), direction: deg(q.a), palm: deg(q.p), wrist: deg(q.w), weapon: deg(q.o), source: q.source } : null; };
    return { calibrated: rcDone(c), reference: !!c.ref, scale: c.s, origin: pt(c.o), offset: { ...c.d }, height: c.h || null, skullTop: c.marks.skullTop || null, ground: c.marks.ground || null, feet: m.feet, standing: m.standing, directions: { ...c.dir }, grips: { L: grip('L'), R: grip('R') },
      measured: { space: 'rest', height: deg(m.height), points: Object.fromEntries(MARK.map(k => [k, pt(m[k])])), source: m.source, hairTrimmed: !!m.bun }, normalized: T ? { space: 'character', height: deg(m.height && m.height * c.s), points: Object.fromEntries(MARK.map(k => [k, m[k] ? pt(mApply(T, m[k].x, m[k].y)) : null])), matrix: T } : null,
      mappingGuessed: rcGuessed(root, c), rotationIssues: rcAngleIssues(root, c).map(({ frames, deg: d, base: b, ...q }) => ({ ...q, degrees: rjR(d), base: rjR(b), ...(frames ? { frameIds: frames.map(i => S.frames[i].id) } : {}) })) };
  }
  const refOut = (g, D) => { const r = rcRef(g, D); return { angle: angOf(r.root), rootId: r.root.id, height: deg(r.height), manualHeight: r.manual, explicit: r.set }; };
  const viewsOf = g => Object.entries(vwAvail(g)).map(([k, A]) => ({ angle: vwAngleOf(k) ?? k, kind: k, rootId: A.rid, mirrored: !!A.fl })).sort((a, b) => (rcNum(a.angle) ? a.angle : 999) - (rcNum(b.angle) ? b.angle : 999));
  const short = c => ({ calibrated: rcDone(c), scale: c.s, origin: c.o, offset: c.d });
  const itemsOut = items => items.map(q => ({ angle: angOf(ppPart(q.rootId)), rootId: q.rootId, scale: q.s, method: q.method, gap: q.gap, missing: q.missing }));
  const wrote = async (g, D, x) => ({ groupId: g[0].vw.g, ...await put(g, D), ...x, reference: refOut(g), views: g.map(r => ({ angle: angOf(r), rootId: r.id, ...short(rcOf(r)) })) });
  const draftsFor = (g, o) => (o === undefined ? undefined : draft(g, o).D);
  // đặt mốc xong: góc đã hiệu chuẩn thì tính lại; góc chuẩn đổi chiều cao thì mọi góc đã hiệu chuẩn tính lại theo
  function again(g, D, root, only) { if (!rcDone(D.get(root.id))) return { D, recalculated: [] }; const roots = rcRefRoot(g, D) === root ? g.filter(r => rcDone(D.get(r.id))) : [root], R = rcAuto(g, { drafts: D, only, roots: roots.map(r => r.id) }); return { D: R.drafts, recalculated: roots.map(angOf) }; }
  // ảnh 1 hướng. view: điểm ảnh (u, v) = điểm ((u − view.x) / view.scale, (v − view.y) / view.scale) trong hệ nhân vật
  function shoot(g, angle, shot, drafts) { const w = shot.width || 480, h = shot.height || 720, fit = rcTurnFit(g, w, h, drafts), c = rcTurnShot(g, angle, { ...shot, width: w, height: h, drafts, fit }); return { width: c.width, height: c.height, view: { scale: fit.k, x: fit.x, y: fit.y }, dataUrl: c.toDataURL('image/png') }; }
  const SHOT = ['mode', 'bones', 'anchors', 'width', 'height', 'calibration'];
  const shotOf = o => { const px = (v, what) => (v === undefined ? {} : { [what]: Math.round(num(v, what, 64, 2160)) }); return { mode: o.mode === undefined ? 'after' : pick(o.mode, 'mode', ['before', 'after']), bones: flag(o.bones, 'bones'), anchors: flag(o.anchors, 'anchors'), ...px(o.width, 'width'), ...px(o.height, 'height') }; };

  const CONV = {
    angle: VW_CONV, side: 'L / R là trái / phải của chính nhân vật (giải phẫu).', local: 'Điểm {partId, x, y}: pixel trong hệ hình gốc của góc đó, cùng hệ với FrameStudioRig, y xuống dưới.', rest: 'rest: hình gốc sau tư thế nghỉ của góc đó.',
    character: 'character: hệ chung của mọi góc. Gốc = tâm nhân vật trên mặt đất, x sang phải hình, y xuống dưới (đỉnh đầu có y âm), đơn vị = pixel của góc chuẩn.', world: 'world: pixel trên khung W×H ở 1 frame, chưa có camera.', rotation: 'Góc tính theo độ, tăng theo chiều kim đồng hồ trên màn hình.',
    data: 'Hiệu chuẩn chỉ thêm số cạnh hình: không sửa ảnh, khớp, dáng hay keyframe.',
  };
  const SIGN = {
    help: '()', getSchema: '()', listCharacters: '()', getCalibration: '(groupId, angle)', previewCalibration: '(groupId, options?)', getNormalizedSkeleton: '(groupId, angle, {calibration}?)', convertPoint: '(groupId, angle, {from, to, point, partId?, frameId?, calibration?})', getCalibrationReport: '(groupId, {calibration}?)',
    previewTurntable: '(groupId, {from, direction, turns, images, mode, bones, anchors, width, height, calibration}?)', renderViewPreview: '(groupId, angle, {mode, bones, anchors, width, height, calibration}?)',
    applyCalibration: '(groupId, options?)', setReferenceView: '(groupId, angle)', setHeightReference: '(groupId, angle, {skullTop, ground, height})', setGroundAnchor: "(groupId, angle, 'L' | 'R' | 'center', point | null)", fixRotations: "(groupId, angle, 'rest' | 'frames')", resetCalibration: '(groupId, angle?)',
  };
  const SPACES = ['local', 'character', 'world'];
  return Object.freeze({
    version: 1,
    help: read(() => ({ version: 1, functions: Object.entries(SIGN).map(([name, args]) => ({ name, args })), conventions: CONV, errors: ERRORS })),
    getSchema: read(() => ({ version: 1, conventions: CONV, angles: Object.entries(VW_ANGLES).map(([a, k]) => ({ angle: +a, kind: k, label: VW_LONG[k] })), options: OPT, viewOptions: VIEW, autoSteps: STEPS, footStates: Object.entries(RC_FEET).map(([id, name]) => ({ id, name })), standing: ['L', 'R', 'both'], directions: DIRS, grip: Object.keys(GRIP), marks: { ...RC_MARKS }, spaces: SPACES, limits: { scale: [0.02, 50], height: [10, 20000], imageSize: [64, 2160] } })),
    listCharacters: read(() => ({ characters: S.pp ? vwAll().map(g => ({ groupId: g[0].vw.g, name: vwCharName(g), reference: refOut(g), complete: g.every(r => rcDone(rcOf(r))), views: viewsOf(g).map(v => ({ ...v, parts: lyrParts(v.rootId).length, calibrated: rcDone(rcOf(ppPart(v.rootId))) })) })) : [] })),
    getCalibration: read((id, a) => { const g = groupOf(id), V = viewOf(g, a); return { ...V.head, ...calOut(V.root, rcOf(V.root), V.fl), groupReference: refOut(g) }; }),
    // thử trước: đúng những số applyCalibration sẽ ghi, kèm báo cáo; dự án không đổi
    previewCalibration: read((id, o) => { const g = groupOf(id), { D, items } = draft(g, o); return { groupId: id, reference: refOut(g, D), auto: itemsOut(items), incomplete: itemsOut(items).filter(q => q.missing.length).map(q => ({ angle: q.angle, missing: q.missing })), views: g.map(r => ({ angle: angOf(r), rootId: r.id, before: short(rcOf(r)), after: calOut(r, D.get(r.id)), problems: rcCheck(r, D.get(r.id)) })), report: rcReport(g, { drafts: D }) }; }),
    getNormalizedSkeleton: read((id, a, o = {}) => { const g = groupOf(id), V = viewOf(g, a), D = draftsFor(g, obj(o, 'options', ['calibration']).calibration), s = rcSkeleton(V.root, rcCal(V.root, D), V.fl) || err('NOT_CALIBRATED'); return { ...V.head, space: 'character', ...s, reference: refOut(g, D) }; }),
    // đổi 1 điểm giữa hệ hình gốc, hệ nhân vật và khung hình
    convertPoint: read((id, a, o) => {
      const g = groupOf(id), V = viewOf(g, a), c = rcCal(V.root, draftsFor(g, obj(o, 'options', ['from', 'to', 'point', 'partId', 'frameId', 'calibration']).calibration)); pick(o.from, 'from', SPACES); pick(o.to, 'to', SPACES); const p = xy(obj(o.point, 'point', ['x', 'y']), 'point'); if (!rcDone(c)) err('NOT_CALIBRATED');
      const has = k => o.from === k || o.to === k, f = has('world') ? frameOf(o.frameId) : null; if (has('local') && !lyrParts(V.root.id).some(q => q.id === o.partId)) err('PART_NOT_FOUND');
      const mid = o.from === 'local' ? rcLocalToChar(V.root, o.partId, p, c, V.fl) : o.from === 'world' ? rcWorldToChar(V.root, p, f, c, V.fl) : p, q = mid && (o.to === 'local' ? rcCharToLocal(V.root, o.partId, mid, c, V.fl) : o.to === 'world' ? rcCharToWorld(V.root, mid, f, c, V.fl) : mid);
      return { ...V.head, from: o.from, to: o.to, point: q || err('NO_POSITION') };
    }),
    getCalibrationReport: read((id, o = {}) => { const g = groupOf(id); return { groupId: id, report: rcReport(g, { drafts: draftsFor(g, obj(o, 'options', ['calibration']).calibration) }) }; }),
    // bàn xoay: thứ tự các hướng, hướng nào thiếu hình; images: kèm PNG từng hướng. Không tạo keyframe
    previewTurntable: read((id, o = {}) => {
      const g = groupOf(id); obj(o, 'options', ['from', 'direction', 'turns', 'images', ...SHOT]); const from = o.from === undefined ? 0 : vwAngleOf(kindOf(o.from)) ?? err('INVALID_ANGLE'), direction = o.direction === undefined ? 1 : pick(o.direction, 'direction', [1, -1]), turns = o.turns === undefined ? 1 : num(o.turns, 'turns', 1, 20); if (!Number.isInteger(turns)) err('INVALID_ARGUMENT', 'turns là số nguyên.');
      const shot = shotOf(o), drafts = draftsFor(g, o.calibration), steps = rcTurnFrames(g, { from, direction, turns }), pics = {}; if (flag(o.images, 'images')) for (const q of steps) if (q.status !== 'missing' && !pics[q.angle]) pics[q.angle] = shoot(g, q.angle, shot, drafts);
      return { groupId: id, mode: shot.mode, steps, missingAngles: [...new Set(steps.filter(q => q.status === 'missing').map(q => q.angle))], ...(o.images ? { images: pics } : {}) };
    }),
    renderViewPreview: read((id, a, o = {}) => { const g = groupOf(id), V = viewOf(g, a); obj(o, 'options', SHOT); const shot = shotOf(o), drafts = draftsFor(g, o.calibration); if (shot.mode === 'after' && !rcDone(rcCal(V.root, drafts))) err('NOT_CALIBRATED', "Dùng mode 'before' hoặc truyền calibration."); return { ...V.head, mode: shot.mode, image: shoot(g, vwAngleOf(kindOf(a)) ?? err('INVALID_ANGLE'), shot, drafts) }; }),

    applyCalibration: write(async (id, o) => { const g = groupOf(id), { D, items } = draft(g, o); return wrote(g, D, { auto: itemsOut(items), incomplete: itemsOut(items).filter(q => q.missing.length).map(q => ({ angle: q.angle, missing: q.missing })) }); }),
    // tỉ lệ giữa các góc giữ nguyên, chỉ đổi đơn vị chung sang pixel của góc chuẩn mới
    setReferenceView: write(async (id, a) => { const g = groupOf(id), D = base(g); moveRef(g, D, ownOf(g, a).root); return wrote(g, D); }),
    setHeightReference: write(async (id, a, p) => {
      const g = groupOf(id), { root } = ownOf(g, a), D = base(g); obj(p, 'points', ['skullTop', 'ground', 'height']); if (!Object.keys(p).length) err('INVALID_ARGUMENT', 'points cần skullTop, ground hoặc height.'); const c = D.get(root.id); setMark(root, c, 'skullTop', p.skullTop, 'skullTop'); setMark(root, c, 'ground', p.ground, 'ground');
      if (p.height !== undefined) { if (rcRefRoot(g, D) !== root) err('INVALID_ARGUMENT', 'height chỉ đặt ở góc chuẩn (setReferenceView).'); c.ref = 1; if (p.height === null) delete c.h; else c.h = num(p.height, 'height', 10, 20000); }
      const R = again(g, D, root, ['height', 'ground']); return wrote(g, R.D, { recalculatedAngles: R.recalculated });
    }),
    // L / R = điểm neo groundL / groundR của FrameStudioRig (dùng chung, không lưu 2 lần); center = mốc mặt đất đặt tay. null = bỏ
    setGroundAnchor: write(async (id, a, foot, p) => {
      const g = groupOf(id), { root } = ownOf(g, a), D = base(g), c = D.get(root.id); pick(foot, 'foot', ['L', 'R', 'center']); if (p === undefined) err('INVALID_ARGUMENT', 'Thiếu point (null = bỏ).');
      if (foot === 'center') setMark(root, c, 'ground', p, 'point'); else { const m = rjCopy(rcMap(root, c)), k = 'ground' + foot; if (p === null) delete m.anchors[k]; else m.anchors[k] = { type: 'point', ...pointOf(root, p, 'point'), source: 'manual' }; c.map = m; }
      const guessed = rcGuessed(root, null), R = again(g, D, root, ['height', 'ground']); return wrote(g, R.D, { foot, recalculatedAngles: R.recalculated, mappingSaved: foot !== 'center' && guessed });
    }),
    // bỏ vòng thừa (754,57° → 34,57°): hình y nguyên, vòng xoay có chủ đích giữ lại. 'rest' = tư thế nghỉ, 'frames' = keyframe của góc này
    fixRotations: write(async (id, a, where) => { const g = groupOf(id), V = ownOf(g, a); pick(where, 'where', ['rest', 'frames']); const n = rcAngleIssues(V.root).filter(q => q.where === where && q.fixable); if (n.length) { if (where === 'frames') await rcFixFrames(V.root); else await rcWrite([[V.root, { ...calOf(V.root, new Map()), map: rcRestFixed(rjOf(V.root)) }]]); } return { ...V.head, where, fixed: n.map(q => ({ partId: q.partId, name: q.name, degrees: rjR(q.deg), base: rjR(q.base), turns: q.turns })), kept: rcAngleIssues(V.root).filter(q => q.where === where).map(q => ({ partId: q.partId, name: q.name, degrees: rjR(q.deg), intentional: !!q.spin })) }; }),
    // bỏ hiệu chuẩn của 1 góc (không có angle = cả nhân vật). Liên kết khớp, tư thế nghỉ, điểm neo của R2 không đổi
    resetCalibration: write(async (id, a) => { const g = groupOf(id), gone = a === undefined ? g : [ownOf(g, a).root], D = new Map(g.map(r => [r.id, r.rc ? calOf(r, new Map()) : null])), heir = rcHeir(g, gone); if (heir) D.set(...heir); for (const r of gone) D.set(r.id, null); const was = g.filter(r => r.rc).map(r => [r, JSON.stringify(r.rc)]), changed = await rcWrite(g.map(r => [r, D.get(r.id)])); return { groupId: id, changed, changedAngles: was.filter(([r, j]) => JSON.stringify(r.rc || null) !== j).map(([r]) => angOf(r)), reference: refOut(g) }; }),
  });
})();
window.FrameStudioCalib = FrameStudioCalib;
