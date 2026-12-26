/* ===== 🤖 window.FrameStudio3D: API xương 3D cho AI / công cụ ngoài (R3, docs/rig-r3-api.md) =====
   Cùng quy ước với FrameStudioViews / FrameStudioRig: groupId = vw.g, frameId, kết quả là bản sao {ok: true, …} | {ok: false, error: {code, message}}.
   - Đọc (không đổi gì): help getSchema listCharacters getSkeleton getPose preview solveIK validate; previewImage trả Promise ảnh PNG
   - Ghi (Promise, xếp hàng chung vwApiTurn): setSkeleton setKeys removeKeys spin walk. Kiểm tra hết đầu vào rồi mới ghi, 1 lệnh = 1 bước
     hoàn tác, sai 1 chỗ thì không ghi chỗ nào. tests/test_rig_r3_api.py */
const FrameStudio3D = (() => {
  const ERRORS = {
    INVALID_ARGUMENT: 'Thiếu trường, thừa trường hoặc sai kiểu dữ liệu.', GROUP_NOT_FOUND: 'Không tìm thấy nhân vật theo groupId.', FRAME_NOT_FOUND: 'Không tìm thấy frame theo frameId.', NO_VIEW: 'Nhân vật chưa có góc hình nào trong 8 hướng.', NOT_VISIBLE: 'Nhân vật đang ẩn ở frame đó.',
    UNKNOWN_DOF: 'Tên góc khớp không có trong getSchema().dofs.', OUT_OF_RANGE: 'Số nằm ngoài giới hạn.', UNKNOWN_BONE: 'Tên xương không có trong getSchema().lengths.', KEY_NOT_FOUND: 'Frame đó không có keyframe 3D.', MAPPING_ERROR: 'Liên kết khớp của nhân vật đang có lỗi (FrameStudioRig.validate).',
    BUSY: 'App đang bận (đang vẽ, kéo, cắt nhân vật hoặc đang mở bảng Xương 3D / Liên kết khớp); thử lại sau.', INTERNAL: 'Lỗi trong app.',
  };
  const err = (code, more) => { const e = new Error(ERRORS[code] + (more ? ' ' + more : '')); e.r3Code = code; throw e; };
  const bad = e => { if (!e.r3Code) console.error(e); return { ok: false, error: { code: e.r3Code || 'INTERNAL', message: String(e.message || e) } }; };
  const read = fn => (...a) => { try { return rjCopy({ ok: true, ...fn(...a) }); } catch (e) { return bad(e); } };
  const later = (fn, busy) => (...a) => {   // chép đầu vào ngay lúc gọi; bận hay không thì xét lúc tới lượt
    let k; try { k = structuredClone(a); } catch (e) { return Promise.resolve({ ok: false, error: { code: 'INVALID_ARGUMENT', message: 'Chỉ được truyền dữ liệu JSON.' } }); }
    return vwApiTurn(async () => { try { if (busy && (action || ppSetup || RJD || R3D || C3D || F3D || FGD || AFD || RCD || PSD || HND || BTD || NTD || GND)) err('BUSY'); return rjCopy({ ok: true, ...await fn(...k) }); } catch (e) { return bad(e); } });
  };
  const obj = (o, what, keys) => { if (!rjObj(o)) err('INVALID_ARGUMENT', `${what} phải là object.`); const x = Object.keys(o).filter(k => keys && !keys.includes(k)); if (x.length) err('INVALID_ARGUMENT', `${what} không có trường: ${x.join(', ').slice(0, 80)}.`); return o; };
  const num = (v, what, a, b, int) => { if (typeof v !== 'number' || !Number.isFinite(v) || (int && !Number.isInteger(v))) err('INVALID_ARGUMENT', `${what} phải là số${int ? ' nguyên' : ''}.`); if (v < a || v > b) err('OUT_OF_RANGE', `(${what}: ${a} đến ${b})`); return v; };
  const flag = (v, what) => (v === undefined || typeof v === 'boolean' ? !!v : err('INVALID_ARGUMENT', `${what} là true hoặc false.`));
  const groupOf = id => { const g = (typeof id === 'string' && id && S.pp && vwAll().find(q => q[0].vw.g === id)) || err('GROUP_NOT_FOUND'); if (r3Issues(g).some(q => q.code === 'NO_VIEW')) err('NO_VIEW'); return g; };
  const frameOf = id => { const i = id === undefined ? S.cur : S.frames.findIndex(f => f.id === id); return i >= 0 ? i : err('FRAME_NOT_FOUND'); };
  const ready = g => { const q = r3Issues(g).find(x => x.code === 'MAPPING_ERROR'); if (q) err('MAPPING_ERROR', q.text); return g; };
  const poseIn = (p, what) => { obj(p, what); for (const k of Object.keys(p)) { const d = R3_D.get(k) || err('UNKNOWN_DOF', `(${k.slice(0, 40)})`); num(p[k], `${what}.${k}`, d.min, d.max); } return r3Clean(p); };
  const vec = (v, what) => { obj(v, what, ['right', 'up', 'forward']); return r3V(num(v.right, what + '.right', -5, 5), num(v.up, what + '.up', -5, 5), num(v.forward, what + '.forward', -5, 5)); };
  const vOut = v => ({ right: v.r, up: v.u, forward: v.f });
  const KEY = ['yaw', 'x', 'y', 'height', 'size', 'pose', 'ease', 'end'], EASES = ['hold', 'linear', 'in', 'out', 'inout'];
  // trường thiếu = lấy từ dáng 3D đang có ở frame, chưa có thì từ chỗ nhân vật đang đứng
  function keyIn(g, i, o, what) {
    const k = r3Start(g, i) || err('NOT_VISIBLE', `(frame ${i + 1})`), end = o.end === undefined ? !!k.end : flag(o.end, what + '.end');
    if (o.yaw !== undefined) k.yaw = num(o.yaw, what + '.yaw', -3600, 3600); if (o.x !== undefined) k.x = num(o.x, what + '.x', -1e5, 1e5); if (o.y !== undefined) k.y = num(o.y, what + '.y', -1e5, 1e5); if (o.height !== undefined) k.h = num(o.height, what + '.height', 0, 10); if (o.size !== undefined) k.s = num(o.size, what + '.size', 8, 20000);
    if (o.pose !== undefined) { k.p = poseIn(o.pose, what + '.pose'); delete k.c; } if (o.ease !== undefined) k.e = EASES.includes(o.ease) ? o.ease : err('INVALID_ARGUMENT', `${what}.ease: ${EASES.join(', ')}.`); if (end) k.end = 1; else delete k.end; return k;
  }
  const keyOut = (i, k) => ({ frameId: S.frames[i].id, frameIndex: i, yaw: k.yaw, x: k.x, y: k.y, height: k.h, size: k.s, pose: k.p, ease: k.e, end: !!k.end });
  const view = V => ({ kind: V.kind, angle: vwAngleOf(V.kind), rootId: V.rid, mirrored: !!V.fl, offBy: V.off });
  const skel = g => { const q = r3Skel(g); return { unit: 'chiều cao nhân vật = 1', lengths: q.len, sources: q.from }; };
  const issues = g => ({ issues: r3Issues(g), valid: !r3Issues(g).some(q => q.level === 'error') });
  function look(g, i, key) {
    const D = r3Draft(g, i, key) || err('NOT_VISIBLE'), F = r3Fk(r3Skel(g).len, key.p), M = ppMats(vwPose(D.f)), { map } = r3Map(D.T, D.view.fl), low = r3Low(F.J);
    return { D, out: { key: keyOut(i, key), view: view(D.view), joints: Object.keys(F.J).map(id => { const s = r3Proj(F.J[id], key.yaw), q = rjHas(map.joints, id) && rjAt(map.joints[id], M); return { jointId: id, position: vOut(F.J[id]), screen: { x: key.x + s.x * key.s, y: key.y + (s.y + low - key.h) * key.s, depth: s.z * key.s }, drawn: q ? { x: q.x, y: q.y } : null }; }) } };
  }
  const wrote = (g, R, x) => ({ groupId: g[0].vw.g, ...x, frames: R.frames.map(q => ({ frameId: S.frames[q.i].id, frameIndex: q.i, angle: vwAngleOf(q.kind), offBy: q.off })), keptFrameIds: R.kept.map(i => S.frames[i].id) });
  const motion = async (g, i, m) => { const R = await r3Write(g, m.keys.map(([d, k]) => [i + d, k]), { add: { at: i + 1, n: m.n } }); return wrote(g, R, { addedFrameIds: S.frames.slice(i + 1, i + 1 + m.n).map(f => f.id) }); };
  const CONV = {
    yaw: 'Hướng mặt, độ: ' + VW_CONV + ' Được vượt 360 để quay nhiều vòng.', axes: 'position: right = bên phải của nhân vật, up = lên, forward = trước mặt; gốc ở giữa hông; đơn vị = chiều cao nhân vật.', side: 'L / R là trái / phải của chính nhân vật.',
    screen: 'screen: pixel trên khung W×H, y xuống, depth dương = gần người xem. drawn = khớp thật trên hình 2D.', key: 'x = hông theo chiều ngang, y = mặt đất, height = nhấc khỏi đất (1 = cao bằng nhân vật), size = chiều cao lúc đứng thẳng (px). ease chạy tới keyframe sau; end = không tự chuyển tiếp.', camera: 'Tay chân chiếu vuông góc. Có camera 3D (FrameStudioCamera3D) thì yaw, x, y vẫn ghi theo khung gốc, app tự đổi góc hình theo máy.',
  };
  const SIGN = {
    help: '()', getSchema: '()', listCharacters: '()', getSkeleton: '(groupId)', setSkeleton: '(groupId, {tên xương: độ dài} | null)', getPose: '(groupId, frameId?)', preview: '(groupId, frameId, key)', previewImage: '(groupId, frameId, key, {width}?)', solveIK: '(groupId, {pose, limb, target, pole?})', validate: '(groupId)',
    setKeys: '(groupId, [{frameId, yaw, x, y, height, size, pose, ease, end}], {overwriteManual}?)', removeKeys: '(groupId, [frameId])', spin: '(groupId, frameId, {degrees, frames, pose?})', walk: '(groupId, frameId, {steps, framesPerStep, run, yaw})',
  };
  return Object.freeze({
    version: 1,
    help: read(() => ({ version: 1, functions: Object.entries(SIGN).map(([name, args]) => ({ name, args })), conventions: CONV, errors: ERRORS })),
    getSchema: read(() => ({ version: 1, conventions: CONV, dofs: R3_DOF.map(d => ({ ...d })), lengths: Object.keys(R3_LEN).map(id => ({ id, name: R3_LEN_NAMES[id], default: R3_LEN[id] })), poses: R3_POSES.map(([id, name, pose]) => ({ id, name, pose })), eases: EASES, limbs: ['wristL', 'wristR', 'ankleL', 'ankleR'] })),
    listCharacters: read(() => ({ characters: S.pp ? vwAll().map(g => ({ groupId: g[0].vw.g, name: vwCharName(g), angles: Object.keys(vwAvail(g)).map(vwAngleOf).filter(a => a != null).sort((a, b) => a - b), keyFrameIds: r3Keys(g[0].vw.g).map(i => S.frames[i].id), ...issues(g) })) : [] })),
    getSkeleton: read(id => ({ groupId: id, ...skel(groupOf(id)) })),
    setSkeleton: later(async (id, len) => { const g = groupOf(id); if (len !== null) { obj(len, 'lengths'); for (const k of Object.keys(len)) { if (!rjHas(R3_LEN, k)) err('UNKNOWN_BONE', `(${k.slice(0, 40)})`); num(len[k], k, 0.005, 1); } } await r3SetLen(g, len); return { groupId: id, ...skel(g) }; }, true),
    getPose: read((id, frameId) => { const g = groupOf(id), i = frameOf(frameId), own = r3KeyOf(S.frames[i], id), k = r3At(id, i); return { groupId: id, source: own ? 'key' : k ? 'between' : 'none', key: k ? keyOut(i, k) : null, view: k ? view(r3Pick(g, c3See(S.frames[i], k).yaw, null)) : null }; }),
    preview: read((id, frameId, o = {}) => { const g = ready(groupOf(id)), i = frameOf(frameId); return { groupId: id, ...look(g, i, keyIn(g, i, obj(o, 'key', KEY), 'key')).out }; }),
    previewImage: later(async (id, frameId, o = {}, opt = {}) => {
      const g = ready(groupOf(id)), i = frameOf(frameId), w = obj(opt, 'options', ['width']).width === undefined ? 540 : num(opt.width, 'width', 32, 2160), { D, out } = look(g, i, keyIn(g, i, obj(o, 'key', KEY), 'key')), f = S.frames[i], b = bgOf(f); await ensureLoaded(f); if (b) await ensureLoaded(b);
      const full = makeCanvas(W, H), x = full.getContext('2d'); drawFrameBase(x, f, b, true); drawPuppet(x, D.f.pp, D.f.lip); const c = makeCanvas(Math.round(w), Math.max(1, Math.round(H * w / W))), y = c.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(full, 0, 0, c.width, c.height); return { groupId: id, view: out.view, width: c.width, height: c.height, dataUrl: c.toDataURL('image/png') };
    }, false),
    solveIK: read((id, o) => { const g = groupOf(id); obj(o, 'options', ['pose', 'limb', 'target', 'pole']); if (!['wristL', 'wristR', 'ankleL', 'ankleR'].includes(o.limb)) err('INVALID_ARGUMENT', 'limb: wristL, wristR, ankleL, ankleR.'); const L = r3Skel(g).len, R = r3Ik(L, o.pose === undefined ? {} : poseIn(o.pose, 'pose'), o.limb, vec(o.target, 'target'), o.pole === undefined ? undefined : vec(o.pole, 'pole')); return { groupId: id, pose: R.pose, reached: R.reached, error: R.error, position: vOut(r3Fk(L, R.pose).J[o.limb]) }; }),
    validate: read(id => ({ groupId: id, ...issues(groupOf(id)) })),
    setKeys: later(async (id, list, opt = {}) => {
      const g = ready(groupOf(id)), force = flag(obj(opt, 'options', ['overwriteManual']).overwriteManual, 'overwriteManual'); if (!Array.isArray(list) || !list.length || list.length > 2000) err('INVALID_ARGUMENT', 'Cần mảng từ 1 đến 2000 keyframe.'); const seen = new Set();
      const L = list.map((o, n) => { const w = `keys[${n}]`; obj(o, w, ['frameId', ...KEY]); if (o.frameId === undefined) err('FRAME_NOT_FOUND', `(${w})`); const i = frameOf(o.frameId); if (seen.has(i)) err('INVALID_ARGUMENT', `${w}: frame bị lặp.`); seen.add(i); return [i, keyIn(g, i, o, w)]; });
      return wrote(g, await r3Write(g, L.sort((a, b) => a[0] - b[0]), { force }));
    }, true),
    removeKeys: later(async (id, list) => { const g = groupOf(id); if (!Array.isArray(list) || !list.length) err('INVALID_ARGUMENT', 'Cần mảng frameId.'); const idx = [...new Set(list.map(q => frameOf(q === undefined ? null : q)))]; if (idx.some(i => !r3KeyOf(S.frames[i], id))) err('KEY_NOT_FOUND'); return wrote(g, await r3Drop(g, idx)); }, true),
    spin: later(async (id, frameId, o = {}) => { const g = ready(groupOf(id)), i = frameOf(frameId); obj(o, 'options', ['degrees', 'frames', 'pose']); const d = o.degrees === undefined ? 360 : num(o.degrees, 'degrees', -3600, 3600), n = o.frames === undefined ? 24 : num(o.frames, 'frames', 1, 600, true); return motion(g, i, r3Spin(keyIn(g, i, o.pose === undefined ? {} : { pose: o.pose }, 'key'), d, n)); }, true),
    walk: later(async (id, frameId, o = {}) => { const g = ready(groupOf(id)), i = frameOf(frameId); obj(o, 'options', ['steps', 'framesPerStep', 'run', 'yaw']); const m = { steps: o.steps === undefined ? 4 : num(o.steps, 'steps', 1, 100, true), per: o.framesPerStep === undefined ? 6 : num(o.framesPerStep, 'framesPerStep', 3, 60, true), run: flag(o.run, 'run'), st: c3Of(S.frames[i]) && stgOf(S.frames[i]) }; return motion(g, i, r3Walk(r3Skel(g).len, keyIn(g, i, o.yaw === undefined ? {} : { yaw: o.yaw }, 'key'), m)); }, true),
  });
})();
window.FrameStudio3D = FrameStudio3D;
