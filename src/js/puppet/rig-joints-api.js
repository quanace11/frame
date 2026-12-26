/* ===== 🤖 window.FrameStudioRig: API liên kết khớp, tư thế nghỉ, điểm neo cho AI / công cụ ngoài (R2, docs/rig-r2-api.md) =====
   Lớp ngoài của rig-joints.js, KHÔNG giữ dữ liệu riêng. Cùng quy ước với FrameStudioViews: id ổn định (groupId = vw.g, angle = số góc,
   jointId / anchorId trong getSchema, partId, frameId), kết quả luôn là bản sao {ok: true, …} | {ok: false, error: {code, message}}.
   - Đọc (chạy ngay, không đổi gì): help getSchema listGroups getMapping getJoint getJointWorld getAnchors getAnchorWorld getRestPose
     previewAutoMap validate compareViews getDebug exportDescriptor
   - Ghi (Promise, xếp hàng chung vwApiTurn): applyMapping setJoint removeJoint setAnchor removeAnchor captureRestPose applyRestPose.
     Kiểm tra hết đầu vào rồi mới ghi, 1 lệnh = 1 bước hoàn tác, sai 1 chỗ thì không ghi chỗ nào.
   Góc lật ngang: đọc được (theo bộ xương gốc), không ghi được. tests/test_rig_r2_api.py */
const FrameStudioRig = (() => {
  const ERRORS = {
    INVALID_ARGUMENT: 'Thiếu trường, thừa trường hoặc sai kiểu dữ liệu.', INVALID_ANGLE: "angle phải là số 0, 45, 90, 135, 180, 225, 270, 315 (hoặc tên góc cũ 'rear', 'high', 'low').",
    GROUP_NOT_FOUND: 'Không tìm thấy nhân vật theo groupId.', VIEW_MISSING: 'Nhân vật chưa có góc này.', VIEW_MIRRORED: 'Góc này là hình lật ngang, không có bộ xương riêng: hãy sửa ở góc gốc.', FRAME_NOT_FOUND: 'Không tìm thấy frame theo frameId.',
    VIEW_NOT_VISIBLE: 'Góc này không hiện ở frame đó.', UNKNOWN_JOINT: 'jointId không có trong danh mục (xem getSchema).', INVALID_ANCHOR_ID: 'anchorId phải bắt đầu bằng chữ cái, chỉ gồm chữ không dấu, số, _ và -, tối đa 40 ký tự.',
    JOINT_NOT_MAPPED: 'Khớp này chưa được liên kết ở góc này.', ANCHOR_NOT_FOUND: 'Góc này không có điểm neo đó.', NO_POSITION: 'Liên kết này không có vị trí (bị che mà chưa ước lượng, không áp dụng, hoặc mảnh không còn).',
    INVALID_TYPE: 'type không hợp lệ (xem getSchema).', INVALID_COORDINATE: 'x và y phải là số hữu hạn, trong khoảng ±100000.', PART_NOT_FOUND: 'Không tìm thấy mảnh theo partId.', PART_OTHER_VIEW: 'Mảnh thuộc góc khác của nhân vật này.', PART_OTHER_CHARACTER: 'Mảnh thuộc nhân vật khác.',
    REST_MISSING: 'Góc này chưa đặt tư thế nghỉ.', BUSY: 'App đang bận (đang vẽ, kéo, cắt nhân vật hoặc đang mở bảng Liên kết khớp / Xương 3D); thử lại sau.', INTERNAL: 'Lỗi trong app.',
  };
  const err = (code, more) => { const e = new Error(ERRORS[code] + (more ? ' ' + more : '')); e.rjCode = code; throw e; };
  const bad = e => { if (!e.rjCode) console.error(e); return { ok: false, error: { code: e.rjCode || 'INTERNAL', message: String(e.message || e) } }; };
  const read = fn => (...a) => { try { return rjCopy({ ok: true, ...fn(...a) }); } catch (e) { return bad(e); } };
  // chép đầu vào ngay lúc gọi; bận hay không thì xét lúc tới lượt
  const write = fn => (...a) => {
    let k; try { k = structuredClone(a); } catch (e) { return Promise.resolve({ ok: false, error: { code: 'INVALID_ARGUMENT', message: 'Chỉ được truyền dữ liệu JSON.' } }); }
    return vwApiTurn(async () => { try { if (action || ppSetup || RJD || R3D || C3D || F3D || FGD || AFD || RCD || PSD || HND || BTD || NTD || GND) err('BUSY'); return rjCopy({ ok: true, ...await fn(...k) }); } catch (e) { return bad(e); } });
  };
  const obj = (o, what, keys) => { if (!o || typeof o !== 'object' || Array.isArray(o)) err('INVALID_ARGUMENT', `${what} phải là object.`); const x = Object.keys(o).filter(k => !keys.includes(k)); if (x.length) err('INVALID_ARGUMENT', `${what} không có trường: ${x.join(', ')}.`); return o; };
  const groupOf = id => (typeof id === 'string' && id && S.pp && vwAll().find(g => g[0].vw.g === id)) || err('GROUP_NOT_FOUND');
  const kindOf = a => (typeof a === 'string' ? (rjHas(VW_KINDS, a) && vwAngleOf(a) == null ? a : null) : vwKindForAngle(a)) || err('INVALID_ANGLE');
  const angOf = kind => vwAngleOf(kind) ?? kind;   // góc cũ không có số thì trả tên
  const viewOf = (id, angle) => { const g = groupOf(id), kind = kindOf(angle), A = vwAvail(g)[kind] || err('VIEW_MISSING'), root = ppPart(A.rid), own = rjOf(root); return { g, kind, root, fl: !!A.fl, own, map: rjMirrored(own, A.fl), head: { groupId: id, angle, rootId: root.id, mirrored: !!A.fl } }; };
  const ownOf = (id, angle) => { const V = viewOf(id, angle); if (V.fl) err('VIEW_MIRRORED'); return V; };
  const frameOf = id => { const i = id === undefined ? S.cur : S.frames.findIndex(f => f.id === id); return i >= 0 ? i : err('FRAME_NOT_FOUND'); };
  const plain = m => ({ ...(m.side ? { side: m.side } : {}), ...(m.mirrorSwap ? { mirrorSwap: true } : {}), joints: m.joints, bones: m.bones, anchors: m.anchors });   // dạng applyMapping nhận lại được
  const issuesOf = V => rjCheck(V.root, V.own).map(q => (V.fl && V.own.mirrorSwap ? { ...q, ...Object.fromEntries(['jointId', 'boneId', 'anchorId'].filter(k => q[k]).map(k => [k, rjFlipId(q[k])])) } : q));

  /* --- đầu vào của lệnh ghi --- */
  function partOf(V, id) {
    const p = typeof id === 'string' && ppPart(id); if (!p) err('PART_NOT_FOUND', `(${String(id).slice(0, 60)})`); if (lyrParts(V.root.id).includes(p)) return p;
    return err(V.g.some(r => lyrParts(r.id).includes(p)) ? 'PART_OTHER_VIEW' : 'PART_OTHER_CHARACTER', `(${p.id})`);
  }
  function binding(V, b, what, anchor, custom) {
    obj(b, what, ['partId', 'type', 'x', 'y', 'source', 'confidence', 'method', 'conflict', ...(custom ? ['name'] : [])]);
    if (typeof b.type !== 'string' || !rjHas(RJ_TYPES, b.type) || (anchor && !['pivot', 'tip', 'point'].includes(b.type))) err('INVALID_TYPE', `(${what})`);
    if (b.source !== undefined && b.source !== 'manual' && b.source !== 'auto') err('INVALID_ARGUMENT', `${what}: source là 'manual' hoặc 'auto'.`);
    if (b.type === 'none') { if (b.partId || b.x !== undefined || b.y !== undefined) err('INVALID_ARGUMENT', `${what}: type 'none' không có partId, x, y.`); return { type: 'none', source: b.source || 'manual' }; }
    const out = { type: b.type }, xy = b.x !== undefined || b.y !== undefined, free = b.type !== 'pivot' && b.type !== 'tip';
    if (b.type !== 'hidden' || b.partId !== undefined || xy) out.partId = partOf(V, b.partId).id;
    if (!free && xy) err('INVALID_ARGUMENT', `${what}: type '${b.type}' lấy điểm của mảnh nên không nhận x, y.`);
    if (free && (xy || b.type !== 'hidden')) { for (const k of ['x', 'y']) if (typeof b[k] !== 'number' || !Number.isFinite(b[k]) || Math.abs(b[k]) > 1e5) err('INVALID_COORDINATE', `(${what}.${k})`); Object.assign(out, rjPt(b)); }
    if (custom) { if (b.name !== undefined && (typeof b.name !== 'string' || !b.name.trim() || b.name.trim().length > 40)) err('INVALID_ARGUMENT', `${what}: name từ 1 đến 40 ký tự.`); if (b.name) out.name = b.name.trim(); }
    out.source = b.source || 'manual'; if (out.source === 'manual') return out;
    if (b.confidence !== undefined) { if (typeof b.confidence !== 'number' || !(b.confidence >= 0 && b.confidence <= 1)) err('INVALID_ARGUMENT', `${what}: confidence từ 0 đến 1.`); out.confidence = b.confidence; }
    if (b.method !== undefined) { if (!rjHas(RJ_METHODS, b.method)) err('INVALID_ARGUMENT', `${what}: method lạ.`); out.method = b.method; }
    if (b.conflict !== undefined) { if (typeof b.conflict !== 'string' || b.conflict.length > 300) err('INVALID_ARGUMENT', `${what}: conflict là chuỗi tối đa 300 ký tự.`); out.conflict = b.conflict; }
    return out;
  }
  const anchorId = id => (typeof id === 'string' && RJ_ID.test(id) && !(id in Object.prototype) ? id : err('INVALID_ANCHOR_ID'));
  // m = {joints, bones, anchors, side, mirrorSwap, replace}: gộp vào mapping đang có; null = bỏ. Trả {map, kept: khớp đặt tay không bị bản auto ghi đè}
  function merged(V, m) {
    obj(m, 'mapping', ['joints', 'bones', 'anchors', 'side', 'mirrorSwap', 'replace']); const out = rjCopy(V.own), kept = []; if (m.replace !== undefined && typeof m.replace !== 'boolean') err('INVALID_ARGUMENT', 'replace là true hoặc false.');
    if (m.side !== undefined) { if (m.side !== null && m.side !== 'same' && m.side !== 'swap') err('INVALID_ARGUMENT', "side là 'same', 'swap' hoặc null."); if (m.side) out.side = m.side; else delete out.side; }
    if (m.mirrorSwap !== undefined) { if (typeof m.mirrorSwap !== 'boolean') err('INVALID_ARGUMENT', 'mirrorSwap là true hoặc false.'); if (m.mirrorSwap) out.mirrorSwap = true; else delete out.mirrorSwap; }
    for (const box of ['joints', 'bones', 'anchors']) {
      const src = m[box] === undefined ? {} : m[box]; if (!src || typeof src !== 'object' || Array.isArray(src)) err('INVALID_ARGUMENT', `${box} phải là object {id: liên kết}.`);
      if (m.replace) out[box] = Object.fromEntries(Object.entries(out[box]).filter(([id, b]) => b.source === 'manual' && rjHas(src, id) && src[id] && src[id].source === 'auto'));
      for (const [id, b] of Object.entries(src)) {
        if (box === 'joints' ? !RJ_J.has(id) : box === 'bones' ? !RJ_B.has(id) : false) err('UNKNOWN_JOINT', `(${id.slice(0, 40)})`); if (box === 'anchors') anchorId(id);
        if (b === null) { delete out[box][id]; continue; }
        const n = box === 'bones' ? (obj(b, id, ['partId', 'source']), { partId: partOf(V, b.partId).id, source: b.source === 'auto' ? 'auto' : 'manual' }) : binding(V, b, id, box === 'anchors', box === 'anchors' && !RJ_A.has(id));
        if (n.source === 'auto' && rjHas(out[box], id) && out[box][id].source === 'manual') { if (JSON.stringify(out[box][id]) !== JSON.stringify(n)) kept.push(id); continue; }
        out[box][id] = n;
      }
    }
    out.k = V.root.vw.k; return { map: out, kept };
  }
  const report = (V, map) => { const issues = rjCheck(V.root, map); return { issues, errors: issues.filter(q => q.level === 'error').length, warnings: issues.filter(q => q.level === 'warn').length }; };
  const put = async (V, m, x) => { const { map, kept } = merged(V, m), changed = await rjWrite([[V.root, map]]); return { ...V.head, changed, ...(kept.length ? { kept } : {}), ...x, ...report(V, map) }; };

  /* --- đọc --- */
  const oneOf = (V, id, anchor) => {
    const def = anchor ? RJ_A.get(id) : RJ_J.get(id), box = anchor ? V.map.anchors : V.map.joints, b = rjHas(box, id) ? box[id] : null, st = rjStatus(V.map, issuesOf(V), id, anchor), l = rjLocal(b);
    return { [anchor ? 'anchorId' : 'jointId']: id, name: anchor ? rjAnchorName(id, b) : def.name, side: def ? def.side : null, ...(anchor ? { custom: !def } : { kind: 'joint', parentId: def.parent }), status: st, binding: b, local: l ? { partId: l.p.id, ...rjPt(l) } : null };
  };
  const boneOf = (V, id) => { const d = RJ_B.get(id), b = rjHas(V.map.bones, id) ? V.map.bones[id] : null, m = rjMeasure(V.root, V.map, (V.map.rest && V.map.rest.pose) || {}).bones[id] || null, p = b && ppPart(b.partId); return { jointId: id, kind: 'bone', name: d.name, side: d.side, from: d.from, to: d.to, status: b ? (p ? 'ok' : 'error') : 'unset', binding: b, length2D: m ? m.length : null, angle: m ? m.angle : null }; };
  const jointId = id => (typeof id === 'string' && (RJ_J.has(id) || RJ_B.has(id)) ? id : err('UNKNOWN_JOINT', `(${String(id).slice(0, 40)})`));
  // vị trí trên khung ở 1 frame: đã có dời, xoay, lật, cỡ, đường đi, gắn theo, sân khấu; chưa có camera
  const worldOf = (V, b, frameId, none) => {
    const i = frameOf(frameId), f = S.frames[i]; if (!b) err(none); const l = rjLocal(b), pose = ppPoseFor0(f) || {}, w = l && rjAt(b, rjFrameMats(f)); if (!w) err('NO_POSITION');
    const on = vwOn(f, V.root); return { frameId: f.id, partId: l.p.id, local: rjPt(l), world: rjPt(w), space: 'frame', estimated: b.type === 'hidden', visible: on && !(pose[l.p.id] && pose[l.p.id].h), shownAngle: on ? angOf(vwKindOn(f, V.root)) : null, matchesAngle: on && vwKindOn(f, V.root) === V.kind };
  };
  const restOut = V => { const R = V.map.rest; if (!R) return null; const d = rjRestDiff(V.root, V.own); return { frameId: R.frameId || null, space: 'character', joints: R.joints, bones: Object.fromEntries(Object.entries(R.bones).map(([k, b]) => [k, { length2D: b.length, angle: b.angle }])), parts: R.parts, pose: R.pose, size: R.size, stale: d.length > 0, staleReasons: d }; };
  const viewsOf = g => Object.entries(vwAvail(g)).map(([kind, A]) => ({ kind, angle: angOf(kind), rootId: A.rid, mirrored: !!A.fl })).sort((a, b) => (vwAngleOf(a.kind) ?? 999) - (vwAngleOf(b.kind) ?? 999));
  const describe = g => ({ groupId: g[0].vw.g, name: vwCharName(g), views: viewsOf(g).map(v => { const r = ppPart(v.rootId), m = rjOf(r), q = report({ root: r }, m); return { angle: v.angle, kind: v.kind, label: VW_LONG[v.kind], rootId: v.rootId, mirrored: v.mirrored, parts: lyrParts(r.id).length, mapped: !rjBlank(r.rj), joints: Object.keys(m.joints).length, anchors: Object.keys(m.anchors).length, hasRest: !!m.rest, errors: q.errors, warnings: q.warnings }; }) });
  const mapOut = V => ({ ...V.head, mapped: !rjBlank(V.own), mapping: plain(V.map), joints: RJ_JOINTS.map(j => oneOf(V, j.id)), bones: RJ_BONES.map(b => boneOf(V, b.id)), hasRest: !!V.own.rest });
  const anchorsOf = V => [...new Set([...RJ_ANCHORS.map(a => a.id), ...Object.keys(V.map.anchors)])].map(id => oneOf(V, id, true));
  const CONV = {
    angle: VW_CONV, side: 'L / R là trái / phải của chính nhân vật (giải phẫu), không theo màn hình và không đổi khi quay góc. Ở 0° tay phải (R) nằm bên trái màn hình.',
    local: 'x, y của liên kết: pixel trong hệ hình gốc của góc đó (cùng hệ với pivot / tip của mảnh), y xuống dưới.', character: 'Tư thế nghỉ: gốc ở khớp mảnh gốc, chưa tính dời, xoay, cỡ, lật của cả nhân vật.', frame: 'world: pixel trên khung hình W×H, chưa có camera.', length: 'length2D là chiều dài trên hình của riêng góc đó, không phải chiều dài thật 3D.',
  };
  const SIGN = {
    help: '()', getSchema: '()', listGroups: '()', getMapping: '(groupId, angle)', getJoint: '(groupId, angle, jointId)', getJointWorld: '(groupId, angle, jointId, frameId?)', getAnchors: '(groupId, angle)', getAnchorWorld: '(groupId, angle, anchorId, frameId?)', previewAutoMap: "(groupId, angle, {side: 'same' | 'swap'}?)",
    applyMapping: '(groupId, angle, {joints, bones, anchors, side, mirrorSwap, replace})', setJoint: '(groupId, angle, jointId, binding)', removeJoint: '(groupId, angle, jointId)', setAnchor: '(groupId, angle, anchorId, binding)', removeAnchor: '(groupId, angle, anchorId)',
    captureRestPose: '(groupId, angle, frameId | null)', getRestPose: '(groupId, angle)', applyRestPose: "(groupId, angle, frameId, 'frame' | 'from')", validate: '(groupId, angle?, mapping?)', compareViews: '(groupId, angleA, angleB)', getDebug: '(groupId, angle, frameId?)', exportDescriptor: '(groupId)',
  };
  const schema = () => ({ version: 1, conventions: CONV, angles: Object.entries(VW_ANGLES).map(([a, k]) => ({ angle: +a, kind: k, label: VW_LONG[k] })), joints: RJ_JOINTS.map(({ id, name, parent, side }) => ({ id, name, parentId: parent, side })), bones: RJ_BONES.map(b => ({ ...b })), anchors: RJ_ANCHORS.map(a => ({ ...a })),
    types: Object.entries(RJ_TYPES).map(([id, name]) => ({ id, name, needsPart: id !== 'none' && id !== 'hidden', needsPoint: id === 'point' || id === 'virtual', anchors: ['pivot', 'tip', 'point'].includes(id) })), statuses: ['ok', 'confirm', 'error', 'hidden', 'none', 'unset'], methods: { ...RJ_METHODS } });

  return Object.freeze({
    version: 1,
    help: read(() => ({ version: 1, functions: Object.entries(SIGN).map(([name, args]) => ({ name, args })), conventions: CONV, errors: ERRORS })),
    getSchema: read(schema),
    listGroups: read(() => ({ groups: S.pp ? vwAll().map(describe) : [] })),
    getMapping: read((g, a) => mapOut(viewOf(g, a))),
    getJoint: read((g, a, id) => { const V = viewOf(g, a); jointId(id); return { ...V.head, ...(RJ_J.has(id) ? oneOf(V, id) : boneOf(V, id)) }; }),
    getJointWorld: read((g, a, id, frameId) => { const V = viewOf(g, a); if (!RJ_J.has(jointId(id))) err('UNKNOWN_JOINT', `(${id} là xương: đọc 2 khớp ${RJ_B.get(id).from} và ${RJ_B.get(id).to})`); return { ...V.head, jointId: id, ...worldOf(V, rjHas(V.map.joints, id) ? V.map.joints[id] : null, frameId, 'JOINT_NOT_MAPPED') }; }),
    getAnchors: read((g, a) => { const V = viewOf(g, a); return { ...V.head, anchors: anchorsOf(V) }; }),
    getAnchorWorld: read((g, a, id, frameId) => { const V = viewOf(g, a); anchorId(id); return { ...V.head, anchorId: id, ...worldOf(V, rjHas(V.map.anchors, id) ? V.map.anchors[id] : null, frameId, 'ANCHOR_NOT_FOUND') }; }),
    // đề xuất, không ghi. mapping đưa thẳng cho applyMapping được
    previewAutoMap: read((g, a, o) => { const V = ownOf(g, a), { side } = o === undefined ? {} : obj(o, 'options', ['side']); if (side !== undefined && side !== 'same' && side !== 'swap') err('INVALID_ARGUMENT', "side là 'same' hoặc 'swap'."); const R = rjAuto(V.root, V.own, { side }), c = k => R.items.filter(q => q.action === k).length;
      return { ...V.head, side: R.side, joints: R.items.map(({ id, ...q }) => ({ jointId: id, ...q })), anchors: R.anchors.map(({ id, ...q }) => ({ anchorId: id, ...q })), notes: R.notes, mapping: plain(R.mapping), summary: { add: c('add'), change: c('change'), same: c('same'), keep: c('keep'), none: c('none') }, ...report(V, R.mapping) }; }),
    applyMapping: write((g, a, m) => put(ownOf(g, a), m)),
    setJoint: write((g, a, id, b) => { const V = ownOf(g, a); jointId(id); obj(b, 'binding', Object.keys(b || {})); return put(V, { [RJ_J.has(id) ? 'joints' : 'bones']: { [id]: { ...b, source: 'manual' } } }, { jointId: id }); }),
    removeJoint: write((g, a, id) => { const V = ownOf(g, a), box = RJ_J.has(jointId(id)) ? 'joints' : 'bones'; if (!rjHas(V.own[box], id)) err('JOINT_NOT_MAPPED'); return put(V, { [box]: { [id]: null } }, { jointId: id }); }),
    setAnchor: write((g, a, id, b) => { const V = ownOf(g, a); anchorId(id); obj(b, 'binding', Object.keys(b || {})); const was = rjHas(V.own.anchors, id) && V.own.anchors[id]; return put(V, { anchors: { [id]: { ...(!RJ_A.has(id) && was && was.name ? { name: was.name } : {}), ...b, source: 'manual' } } }, { anchorId: id }); }),
    removeAnchor: write((g, a, id) => { const V = ownOf(g, a); if (!rjHas(V.own.anchors, anchorId(id))) err('ANCHOR_NOT_FOUND'); return put(V, { anchors: { [id]: null } }, { anchorId: id }); }),
    // frameId = null: lấy hình gốc (mọi mảnh chưa xoay) làm tư thế nghỉ
    captureRestPose: write(async (g, a, frameId) => { const V = ownOf(g, a); if (frameId === undefined) err('FRAME_NOT_FOUND', 'Dùng null để lấy hình gốc.'); const f = frameId === null ? null : S.frames[frameOf(frameId)]; if (f && !vwOn(f, V.root)) err('VIEW_NOT_VISIBLE'); V.own.rest = rjRestMake(V.root, V.own, f); if (!V.own.k) V.own.k = V.root.vw.k; const changed = await rjWrite([[V.root, V.own]]); return { ...V.head, changed, rest: restOut({ ...V, map: V.own }) }; }),
    getRestPose: read((g, a) => { const V = viewOf(g, a); return { ...V.head, rest: restOut(V) || err('REST_MISSING') }; }),
    applyRestPose: write(async (g, a, frameId, scope = 'frame') => { const V = ownOf(g, a); if (!V.own.rest) err('REST_MISSING'); if (scope !== 'frame' && scope !== 'from') err('INVALID_ARGUMENT', "scope là 'frame' hoặc 'from'."); const i = frameOf(frameId), fr = S.frames.map((f, j) => j).filter(j => (scope === 'from' ? j >= i : j === i) && vwOn(S.frames[j], V.root)); if (!fr.length) err('VIEW_NOT_VISIBLE'); await rjRestApply(V.root, V.own.rest, fr); return { ...V.head, affectedFrameIds: fr.map(j => S.frames[j].id) }; }),
    // không có angle: mọi góc có bộ xương riêng; có mapping: thử trước như applyMapping mà không ghi
    validate: read((g, a, m) => { if (a === undefined) { const G = groupOf(g), views = G.map(r => ({ angle: angOf(r.vw.k), rootId: r.id, ...report({ root: r }, rjOf(r)) })); return { groupId: g, valid: views.every(v => !v.errors), views }; } const V = m === undefined ? viewOf(g, a) : ownOf(g, a), R = m === undefined ? { map: V.own, kept: [] } : merged(V, m), q = report(V, R.map); return { ...V.head, valid: !q.errors, ...(R.kept.length ? { kept: R.kept } : {}), ...q }; }),
    compareViews: read((g, a, b) => {
      const V = [viewOf(g, a), viewOf(g, b)], I = V.map(issuesOf), ms = V.map(v => rjMeasure(v.root, v.map, (v.map.rest && v.map.rest.pose) || {}));
      const side = (n, id) => { const v = V[n], q = rjHas(v.map.joints, id) ? v.map.joints[id] : null; return { status: rjStatus(v.map, I[n], id), type: q ? q.type : null, partId: (q && q.partId) || null, position: ms[n].joints[id] || null }; };
      const joints = RJ_JOINTS.map(j => { const A = side(0, j.id), B = side(1, j.id); return { jointId: j.id, name: j.name, side: j.side, a: A, b: B, comparable: !!(A.position && B.position && A.type !== 'hidden' && B.type !== 'hidden') }; }), ids = fn => joints.filter(fn).map(j => j.jointId);
      return { groupId: g, angleA: a, angleB: b, rootA: V[0].root.id, rootB: V[1].root.id, joints, bones: RJ_BONES.map(d => { const f = m => (m.bones[d.id] ? { length2D: m.bones[d.id].length, angle: m.bones[d.id].angle } : null); return { boneId: d.id, name: d.name, a: f(ms[0]), b: f(ms[1]) }; }),
        summary: { comparable: ids(j => j.comparable), onlyA: ids(j => j.a.position && !j.b.position), onlyB: ids(j => !j.a.position && j.b.position), needsConfirm: ids(j => j.a.status === 'confirm' || j.b.status === 'confirm') }, note: CONV.length };
    }),
    // bên giải phẫu, gần / xa, thứ tự lớp từng mảnh; có frameId (null = hình gốc) thì thêm chân dẫn, chân trụ của frame đó
    getDebug: read((g, a, frameId) => { const V = viewOf(g, a), i = frameId === null ? null : frameOf(frameId); return { ...V.head, frameId: i === null ? null : S.frames[i].id, visible: i !== null && vwOn(S.frames[i], V.root), ...rjDebug(V.root, V.own, i, V.fl) }; }),
    // cả nhân vật cho AI bên ngoài: chỉ số và chữ, không có ảnh
    exportDescriptor: read(g => {
      const G = groupOf(g), sc = schema();
      return { format: 'frame-studio-rig', version: 1, groupId: g, name: vwCharName(G), canvas: { width: W, height: H }, conventions: sc.conventions, schema: { joints: sc.joints, bones: sc.bones, anchors: sc.anchors, types: sc.types }, mirrorEnabled: vwMirrorOn(G),
        views: viewsOf(G).map(v => { const V = viewOf(g, v.angle); if (V.fl) return { angle: v.angle, kind: v.kind, mirrored: true, rootId: v.rootId, sourceAngle: angOf(V.root.vw.k), swapsSides: !!V.own.mirrorSwap }; const M = mapOut(V);
          return { angle: v.angle, kind: v.kind, mirrored: false, rootId: v.rootId, parts: lyrParts(V.root.id).sort((p, q) => p.z - q.z).map(p => { const t = rjTip(p); return { id: p.id, parentId: p.parent || null, name: p.name || '', role: p.role || '', pivot: rjPt({ x: p.px, y: p.py }), tip: rjPt(t), limits: Array.isArray(p.al) ? p.al : null, z: p.z, box: p.c ? { x: p.ox, y: p.oy, width: p.c.width, height: p.c.height } : null }; }),
            joints: M.joints.filter(j => j.binding), bones: M.bones.filter(b => b.binding || b.length2D !== null), anchors: anchorsOf(V).filter(q => q.binding), rest: restOut(V), issues: rjCheck(V.root, V.own) }; }) };
    }),
  });
})();
window.FrameStudioRig = FrameStudioRig;
