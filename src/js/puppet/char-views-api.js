/* ===== 🤖 window.FrameStudioViews: API góc nhân vật cho AI / công cụ ngoài (R1 bước 5, docs/rig-r1-api.md) =====
   Lớp ngoài của 🔄 Góc nhân vật (char-views.js), KHÔNG giữ dữ liệu riêng: đọc p.vw / lip.off, ghi qua vwSetGroup, vwReplace,
   vwUnlink, vwMeta, vwSwitch nên mỗi lệnh ghi = 1 bước hoàn tác, lưu / ZIP như thao tác tay.
   Chỉ nhận dữ liệu (id, số góc, chuỗi tên), không chạy mã. Id nhân vật = vw.g, id góc = id mảnh gốc, id frame = f.id: không đổi khi
   đổi tên hay đổi thứ tự. Kết quả luôn là object mới: {ok: true, …} hoặc {ok: false, error: {code, message}}, không ném lỗi.
   - Đọc: help list candidates get current frames skeleton check viewImage
   - Thử trước, dự án không đổi: plan({command, …}) cho mọi lệnh ghi; preview / previewImage cho đổi góc
   - Ghi (Promise, chạy lần lượt theo vwApiTurn): apply({command, …}) = switchAt show create createGroup link replace unlink rename setMirroring
   Thêm lệnh = 1 mục COMMANDS {need, opt, desc, plan(c) → {out, run}}: plan kiểm tra hết đầu vào và chỉ đọc, run mới ghi.
   tests/test_goc_api.py */
// lệnh ghi của FrameStudioViews và FrameStudioRig xếp chung 1 hàng: 2 lệnh gọi liền nhau không giẫm lên nhau
const vwApiTurn = (() => { let queue = Promise.resolve(); return fn => (queue = queue.then(fn)); })();
// MỘT chỗ kiểm tra "app đang bận" cho lệnh ghi của mọi API. Mọi hộp thoại / hộp tiến độ đều là .ov nên bảng mới không phải khai báo gì thêm.
// Hộp tiến độ do chính lệnh API mở thì không tính: progress(chữ, true)
const API_BUSY = 'App đang bận (đang vẽ, kéo, cắt nhân vật hoặc đang mở một hộp thoại); thử lại sau.';
function apiBusy() { return !!(action || ppSetup || document.querySelector('.ov:not([data-api])')); }
const FrameStudioViews = (() => {
  const ERRORS = {
    INVALID_ARGUMENT: 'Thiếu trường, thừa trường hoặc sai kiểu dữ liệu.', INVALID_COMMAND: 'command không có trong danh sách.',
    INVALID_ANGLE: 'angle phải là số: 0, 45, 90, 135, 180, 225, 270 hoặc 315.', INVALID_NAME: 'Tên phải có từ 1 đến 60 ký tự.', INVALID_BOOLEAN: 'Giá trị phải là true hoặc false.',
    INVALID_SCOPE: "scope chỉ nhận 'frame' (chỉ frame này) hoặc 'from' (từ frame này tới lần đổi góc sau).",
    INVALID_POSE: "pose chỉ nhận 'auto' (giữ dáng riêng nếu có) hoặc 'match' (luôn theo dáng đang hiện).",
    GROUP_NOT_FOUND: 'Không tìm thấy nhân vật theo groupId.', FRAME_NOT_FOUND: 'Không tìm thấy frame theo frameId.', ROOT_NOT_FOUND: 'rootId không phải id mảnh gốc của một nhân vật ghép.',
    VIEW_MISSING: 'Nhân vật chưa có góc này.', NO_VISIBLE_VIEW: 'Ở frame này nhân vật đang ẩn, không có góc nào để đổi; dùng show trước.', ALREADY_VISIBLE: 'Ở frame này nhân vật đang hiện rồi; dùng switch để đổi góc.', ANGLE_OCCUPIED: 'Góc này đã có layer; dùng replace để thay.',
    ROOT_ALREADY_ASSIGNED: 'Layer này đã là một góc của nhân vật; gỡ góc cũ trước khi đặt sang góc khác.', ROOT_LINKED: 'Layer này đang thuộc nhân vật khác; gỡ liên kết ở đó trước.',
    BUSY: API_BUSY, SWITCH_FAILED: 'Không đổi được góc.', INTERNAL: 'Lỗi trong app.',
  };
  const err = (code, more) => { const e = new Error(ERRORS[code] + (more ? ' ' + more : '')); e.vwCode = code; throw e; };
  const bad = e => { if (!e.vwCode) console.error(e); return { ok: false, error: { code: e.vwCode || 'INTERNAL', message: String(e.message || e) } }; };
  // đọc không để lại dấu: ppTipOf nhớ đầu mút tìm được vào mảnh, undo tự động sẽ tưởng là một lần sửa
  const tips = () => { const had = (S.pp ? S.pp.parts : []).map(p => [p, 'tip' in p, p.tip]); return () => { for (const [p, was, tip] of had) if (was) p.tip = tip; else delete p.tip; }; };
  const read = fn => (...a) => { const back = tips(); try { return fn(...a); } catch (e) { return bad(e); } finally { back(); } };
  const write = fn => (...a) => vwApiTurn(async () => { try { return await fn(...a); } catch (e) { return bad(e); } });

  const groupOf = id => (typeof id === 'string' && id && S.pp && vwAll().find(g => g[0].vw.g === id)) || err('GROUP_NOT_FOUND');
  const kindOf = angle => vwKindForAngle(angle) || err('INVALID_ANGLE');
  const frameOf = id => { const i = S.frames.findIndex(f => f.id === id); return i >= 0 ? i : err('FRAME_NOT_FOUND'); };
  const rootOf = id => { const r = typeof id === 'string' && S.pp ? ppPart(id) : null; return r && !r.parent ? r : err('ROOT_NOT_FOUND'); };
  const looseOf = (id, group) => { const r = rootOf(id); if (group && group.includes(r)) err('ROOT_ALREADY_ASSIGNED'); if (r.vw) err('ROOT_LINKED'); return r; };
  const nameOf = v => (typeof v === 'string' && v.trim() && v.trim().length <= 60 ? v.trim() : err('INVALID_NAME'));
  const boolOf = (v, key) => (typeof v === 'boolean' ? v : err('INVALID_BOOLEAN', `(${key})`));
  const viewOf = (group, angle) => { const kind = kindOf(angle); return vwAvail(group)[kind] || err('VIEW_MISSING'); };
  const linkedAt = (group, kind) => group.find(r => r.vw.k === kind) || err('VIEW_MISSING', 'Góc lật ngang không có bộ xương riêng nên không thay / gỡ được.');
  const sizeOf = (v, def) => (v === undefined ? def : typeof v === 'number' && v >= 64 && v <= 2048 ? Math.round(v) : err('INVALID_ARGUMENT', 'Cỡ ảnh từ 64 đến 2048.'));
  const png = c => ({ width: c.width, height: c.height, dataUrl: c.toDataURL('image/png') });
  // vẽ đủ cỡ rồi mới thu nhỏ: thu nhỏ từng mảnh lúc vẽ thì nét bị răng cưa
  const shrink = (c, w) => { if (w >= c.width) return c; const o = makeCanvas(w, Math.round(w * c.height / c.width)), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o; };
  const links = map => Object.entries(map).map(([kind, rootId]) => ({ angle: vwAngleOf(kind), kind, rootId }));
  const describe = group => {
    const av = vwAvail(group);
    const views = Object.entries(VW_ANGLES).map(([a, kind]) => { const v = av[kind], r = v && ppPart(v.rid); return { angle: +a, kind, label: VW_LONG[kind], type: !v ? 'missing' : v.fl ? 'mirrored' : 'independent', mirrored: !!(v && v.fl), rootId: r ? r.id : null, name: r ? lyrName(r) : null, parts: r ? lyrParts(r.id).length : 0 }; });
    const pick = fn => views.filter(fn).map(v => v.angle);
    return { ok: true, id: group[0].vw.g, name: vwCharName(group), mirrorEnabled: vwMirrorOn(group), views, availableAngles: pick(v => v.rootId), missingAngles: pick(v => v.type !== 'independent'), mirroredAngles: pick(v => v.mirrored),
      legacyViews: group.filter(r => vwAngleOf(r.vw.k) == null).map(r => ({ kind: r.vw.k, rootId: r.id, name: lyrName(r), parts: lyrParts(r.id).length })), warnings: vwCheck(group) };
  };
  const currentOf = (g, f) => { const r = vwShown(f, g), k = r && vwKindOn(f, r); return { groupId: g[0].vw.g, visible: !!r, rootId: r ? r.id : null, kind: k || null, angle: k ? vwAngleOf(k) : null, mirrored: !!r && k !== r.vw.k }; };
  // thêm / thay / gỡ góc: danh sách góc trước và sau
  const relink = (group, kind, rid) => { const before = vwMapOf(group), after = { ...before }; if (rid) after[kind] = rid; else delete after[kind]; return { before: links(before), after: links(after), remainingViews: Object.keys(after).length }; };

  const COMMANDS = {
    switch: { need: ['groupId', 'angle', 'frameId'], opt: ['scope', 'pose'], desc: "Đổi góc hiện ở frame. scope 'frame' (mặc định) | 'from'; pose 'auto' (mặc định) | 'match'.", plan: c => {
      const group = groupOf(c.groupId), kind = kindOf(c.angle), i = frameOf(c.frameId), { scope = 'frame', pose = 'auto' } = c;
      if (scope !== 'frame' && scope !== 'from') err('INVALID_SCOPE'); if (pose !== 'auto' && pose !== 'match') err('INVALID_POSE');
      const A = viewOf(group, c.angle), Sr = vwShown(S.frames[i], group) || err('NO_VISIBLE_VIEW'), T = ppPart(A.rid), now = vwKindOn(S.frames[i], Sr), same = T === Sr && now === kind;
      let fr = same ? [] : vwFrames(Sr, i, { scope }); const stop = fr.findIndex(j => vwKindOn(S.frames[j], Sr) !== now); if (stop > 0) fr = fr.slice(0, stop);   // hình thật ↔ hình lật của cùng layer cũng là 1 lần đổi góc
      const has = new Set(lyrParts(T.id).map(p => p.role)), own = T === Sr || pose === 'match' ? [] : fr.filter(j => vwOwn(S.frames[j], T)), ids = fr.map(j => S.frames[j].id);
      return { group, kind, i, out: { groupId: c.groupId, frameId: c.frameId, scope, pose, angle: c.angle, mirrored: A.fl, unchanged: same, fromRootId: Sr.id, fromAngle: vwAngleOf(now), toRootId: T.id, affectedFrameIds: ids, affectedFrames: ids.length, keepsOwnPoseFrameIds: own.map(j => S.frames[j].id),
        unmappedRoles: T === Sr ? [] : [...new Set(lyrParts(Sr.id).map(p => p.role))].filter(q => q && q !== 'other' && !has.has(q)), sourcePartCount: lyrParts(Sr.id).length, targetPartCount: lyrParts(T.id).length, warning: A.fl ? 'Góc này dùng hình lật ngang: kiểm tra chữ, chi tiết bất đối xứng và tay cầm đồ.' : null },
        run: async () => { if (!same && !await vwSwitch(kind, Sr.id, { frameIndex: i, frameIds: ids, pose })) err('SWITCH_FAILED'); } };
    } },
    show: { need: ['groupId', 'angle', 'frameId'], opt: ['scope'], desc: "Hiện nhân vật ở frame nó đang ẩn. scope 'frame' (mặc định) | 'from' = tới frame nhân vật hiện lại.", plan: c => {
      const g = groupOf(c.groupId), r = linkedAt(g, kindOf(c.angle)), i = frameOf(c.frameId), { scope = 'frame' } = c; if (scope !== 'frame' && scope !== 'from') err('INVALID_SCOPE');
      const none = f => !g.some(q => vwOn(f, q)); if (!none(S.frames[i])) err('ALREADY_VISIBLE');
      let end = i + 1; if (scope === 'from') while (end < S.frames.length && none(S.frames[end])) end++;
      const list = S.frames.slice(i, end), ids = list.map(f => f.id);
      return { out: { groupId: c.groupId, angle: c.angle, frameId: c.frameId, scope, rootId: r.id, affectedFrameIds: ids, affectedFrames: ids.length }, run: () => ppSnapStep(() => {
        if (r.lh) { r.lh = null; for (const f of S.frames) if (!list.includes(f)) ppOffSet(f, r.id, 1); }   // layer đang tắt 👁 cả phim: chỉ hiện ở các frame được yêu cầu
        for (const f of list) { ppOffSet(f, r.id, 0); if (vwKindOn(f, r) !== r.vw.k) { f.pp = { ...f.pp, [r.id]: { ...f.pp[r.id] } }; delete f.pp[r.id].fl; ppLayerSetKey(f, r.id, true); } }
      }) };
    } },
    create: { need: ['name', 'views'], opt: ['mirror'], desc: 'Tạo nhân vật logic. views: [{angle, rootId}], ít nhất 1 góc; mirror: cho dùng hình lật ngang (mặc định false).', plan: c => {
      const name = nameOf(c.name), mirror = c.mirror === undefined ? false : boolOf(c.mirror, 'mirror'), map = {};
      if (!Array.isArray(c.views) || !c.views.length) err('INVALID_ARGUMENT', 'views phải là mảng [{angle, rootId}] có ít nhất 1 góc.');
      for (const v of c.views) { if (!v || typeof v !== 'object') err('INVALID_ARGUMENT', 'Mỗi phần tử của views là {angle, rootId}.'); const k = kindOf(v.angle), r = looseOf(v.rootId, Object.values(map).map(ppPart)); if (map[k]) err('ANGLE_OCCUPIED', `(${v.angle}° có 2 lần)`); map[k] = r.id; }
      const first = Object.values(map)[0];
      return { out: { name, mirrorEnabled: mirror, before: [], after: links(map) }, run: async () => { await vwSetGroup(first, map, name, mirror); const d = describe(vwGroup(first)); return { ...d, groupId: d.id }; } };
    } },
    link: { need: ['groupId', 'angle', 'rootId'], opt: [], desc: 'Gắn một nhân vật ghép vào góc còn trống.', plan: c => {
      const g = groupOf(c.groupId), k = kindOf(c.angle), r = looseOf(c.rootId, g); if (g.some(q => q.vw.k === k)) err('ANGLE_OCCUPIED');
      return { out: { groupId: c.groupId, angle: c.angle, rootId: r.id, ...relink(g, k, r.id) }, run: () => vwAssign(g, k, r.id) };
    } },
    replace: { need: ['groupId', 'angle', 'rootId'], opt: [], desc: 'Thay layer của một góc; layer cũ được gỡ ra và ẩn, không bị xoá.', plan: c => {
      const g = groupOf(c.groupId), k = kindOf(c.angle), o = linkedAt(g, k), r = looseOf(c.rootId, g);
      return { out: { groupId: c.groupId, angle: c.angle, rootId: r.id, detachedRootId: o.id, ...relink(g, k, r.id) }, run: () => vwReplace(o.id, r.id) };
    } },
    unlink: { need: ['groupId', 'angle'], opt: [], desc: 'Gỡ một góc; layer của nó còn nguyên trong dự án. Gỡ góc cuối cùng thì nhân vật logic hết.', plan: c => {
      const g = groupOf(c.groupId), k = kindOf(c.angle), o = linkedAt(g, k);
      return { out: { groupId: c.groupId, unlinkedAngle: c.angle, detachedRootId: o.id, ...relink(g, k, null) }, run: () => vwUnlink(o.id) };
    } },
    rename: { need: ['groupId', 'name'], opt: [], desc: 'Đổi tên nhân vật logic (1–60 ký tự); id giữ nguyên.', plan: c => {
      const g = groupOf(c.groupId), name = nameOf(c.name); return { out: { groupId: c.groupId, name, previousName: vwCharName(g) }, run: () => vwMeta(g, { name }) };
    } },
    mirror: { need: ['groupId', 'enabled'], opt: [], desc: 'Cho / không cho dùng hình lật ngang ở hướng đối diện còn thiếu.', plan: c => {
      const g = groupOf(c.groupId), mirror = boolOf(c.enabled, 'enabled'); return { out: { groupId: c.groupId, mirrorEnabled: mirror }, run: () => vwMeta(g, { mirror }) };
    } },
  };
  const planOf = c => {
    if (!c || typeof c !== 'object' || Array.isArray(c)) err('INVALID_ARGUMENT', 'Lệnh phải là object {command, …}.');
    const spec = typeof c.command === 'string' && Object.prototype.hasOwnProperty.call(COMMANDS, c.command) ? COMMANDS[c.command] : err('INVALID_COMMAND', 'Có: ' + Object.keys(COMMANDS).join(', ') + '.');
    const miss = spec.need.filter(k => c[k] === undefined), extra = Object.keys(c).filter(k => k !== 'command' && !spec.need.includes(k) && !spec.opt.includes(k));
    if (miss.length) err('INVALID_ARGUMENT', 'Thiếu: ' + miss.join(', ') + '.'); if (extra.length) err('INVALID_ARGUMENT', 'Không có trường: ' + extra.join(', ') + '.');
    const p = spec.plan(c); p.out = { ok: true, command: c.command, ...p.out }; return p;
  };
  const queued = write(async c => { if (apiBusy()) err('BUSY'); const p = planOf(c), r = await p.run(); return { ...p.out, ...(r && typeof r === 'object' ? r : {}) }; });
  // chép ngay lúc gọi: người gọi sửa object trong lúc lệnh chờ tới lượt thì lệnh không đổi
  const apply = c => { let k; try { k = structuredClone(c); } catch (e) { return Promise.resolve({ ok: false, error: { code: 'INVALID_ARGUMENT', message: 'Lệnh chỉ được chứa dữ liệu JSON.' } }); } return queued(k); };
  const turn = (groupId, angle, frameId, scope = 'frame', pose = 'auto') => ({ command: 'switch', groupId, angle, frameId, scope, pose });

  return Object.freeze({
    version: 1, convention: VW_CONV,
    help: () => ({ ok: true, version: 1, convention: VW_CONV, angles: Object.entries(VW_ANGLES).map(([a, k]) => ({ angle: +a, kind: k, label: VW_LONG[k] })), commands: Object.entries(COMMANDS).map(([command, s]) => ({ command, required: s.need.slice(), optional: s.opt.slice(), description: s.desc })), errors: { ...ERRORS } }),
    list: read(() => (S.pp ? vwAll().map(describe) : [])),
    // nhân vật ghép chưa thuộc nhân vật logic nào: dùng cho create / link / replace
    candidates: read(() => (S.pp ? vwLoose().map(r => ({ rootId: r.id, name: lyrName(r), parts: lyrParts(r.id).length, visibleFrames: S.frames.filter(f => vwOn(f, r)).length })) : [])),
    get: read(id => describe(groupOf(id))),
    current: read((id, frameId) => { const g = groupOf(id); return { ok: true, frameId, ...currentOf(g, S.frames[frameOf(frameId)]) }; }),
    // cả dòng thời gian: id từng frame + góc đang hiện của mọi nhân vật logic (hoặc chỉ 1)
    frames: read(id => { const gs = id === undefined ? (S.pp ? vwAll() : []) : [groupOf(id)]; return { ok: true, currentFrameId: S.frames[S.cur].id, frames: S.frames.map((f, i) => ({ id: f.id, number: i + 1, durationMs: f.dur, views: gs.map(g => currentOf(g, f)) })) }; }),
    skeleton: read((id, angle) => {
      const A = viewOf(groupOf(id), angle);
      return { ok: true, groupId: id, angle, rootId: A.rid, mirrored: A.fl, parts: lyrParts(A.rid).sort((a, b) => a.z - b.z).map(p => { const t = ppTipOf(p); return { id: p.id, parentId: p.parent || null, name: p.name || '', role: p.role || '', pivot: { x: p.px, y: p.py }, tip: { x: t.x, y: t.y }, length: Math.hypot(t.x - p.px, t.y - p.py), limits: Array.isArray(p.al) ? p.al.slice() : null, z: p.z, image: p.c ? { x: p.ox, y: p.oy, w: p.c.width, h: p.c.height } : null, alternates: (p.alts || []).map((a, i) => ({ index: i + 1, name: a.name || '' })),
        ...(p.sk && Array.isArray(p.sk.b) ? { softBones: p.sk.b.map(b => ({ id: b.id, parentId: b.par || null, name: b.n || '', from: { x: b.x, y: b.y }, to: { x: b.ex, y: b.ey } })) } : {}) }; }) };
    }),
    // warnings = của nhân vật logic (vwCheck); rigIssues = 🩺 kiểm tra xương từng góc (rkCheck)
    check: read(id => {
      const g = groupOf(id), d = describe(g), own = new Set(g.map(r => r.vw.k));
      return { ok: true, groupId: id, complete: !d.missingAngles.length, missingAngles: d.missingAngles, mirroredAngles: d.mirroredAngles, mirrorableAngles: d.missingAngles.filter(a => own.has(VW_MIRROR[VW_ANGLES[a]])), warnings: d.warnings,
        rigIssues: g.flatMap(r => rkCheck(r.id).issues.filter(q => !q.ok).map(q => ({ angle: vwAngleOf(r.vw.k), rootId: r.id, partId: q.pid, level: q.lv === 'red' ? 'error' : 'warn', code: q.code, text: q.msg }))) };
    }),
    // 🧩 bộ phận nào có ở góc nào (L/R của nhân vật); missing = còn thiếu
    bodyMap: read(id => ({ ok: true, groupId: id, ...vwBodyMap(groupOf(id)) })),
    // 🔄 các lần đổi góc trên dòng thời gian, kèm từng hình quanh lúc quay (around = số hình mỗi bên, 1–12)
    turns: read((id, around = 3) => {
      const g = groupOf(id); if (!Number.isInteger(around) || around < 1 || around > 12) err('INVALID_ARGUMENT', 'around từ 1 đến 12.');
      return { ok: true, groupId: id, turns: vwTurns(g).map(t => ({ frameId: S.frames[t.at].id, frameNumber: t.at + 1, fromAngle: vwAngleOf(t.from), toAngle: vwAngleOf(t.to),
        frames: vwTurnFrames(g, t.at, around).map(q => ({ frameId: q.id, number: q.i + 1, angle: q.kind ? vwAngleOf(q.kind) : null, turned: q.turned, held: q.held.map(h => ({ rootId: h.id, hand: h.side })), warnings: q.warn })) })) };
    }),
    // ảnh PNG lúc nghỉ của 1 góc; bones: vẽ thêm khớp và xương
    viewImage: read((id, angle, o) => { const A = viewOf(groupOf(id), angle), { size, bones } = o || {}; return { ok: true, groupId: id, angle, rootId: A.rid, mirrored: A.fl, image: png(vwRestShot(ppPart(A.rid), sizeOf(size, 480), bones === true, A.fl)) }; }),
    plan: read(c => planOf(c).out),
    preview: read((...a) => planOf(turn(...a)).out),
    // ảnh PNG của frame như sau khi đổi góc (chưa có camera, chữ, chuyển cảnh); dự án không đổi
    previewImage: write(async (id, angle, frameId, o) => {
      const { pose, width } = o || {}, w = sizeOf(width, 720), back = tips();
      try { const p = planOf(turn(id, angle, frameId, 'frame', pose)); return { ...p.out, image: png(shrink(await vwFrameShot(p.group, p.out.unchanged ? null : p.kind, p.i, p.out.pose, W), w)) }; } finally { back(); }
    }),
    apply,
    switchAt: (...a) => apply(turn(...a)),
    show: (groupId, angle, frameId, scope = 'frame') => apply({ command: 'show', groupId, angle, frameId, scope }),
    create: (name, angle, rootId) => apply({ command: 'create', name, views: [{ angle, rootId }] }),
    createGroup: (name, views, mirror) => apply({ command: 'create', name, views, ...(mirror === undefined ? {} : { mirror }) }),
    link: (groupId, angle, rootId) => apply({ command: 'link', groupId, angle, rootId }),
    replace: (groupId, angle, rootId) => apply({ command: 'replace', groupId, angle, rootId }),
    unlink: (groupId, angle) => apply({ command: 'unlink', groupId, angle }),
    rename: (groupId, name) => apply({ command: 'rename', groupId, name }),
    setMirroring: (groupId, enabled) => apply({ command: 'mirror', groupId, enabled }),
  });
})();
window.FrameStudioViews = FrameStudioViews;
