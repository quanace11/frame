/* Frame 2.5D · D5 local-only scene bridge.
 * This module never executes generated code and never sends project data to a service.
 */
(() => {
  'use strict';
  const VERSION = 1;
  const AI_HOST = 'generativelanguage.googleapis.com';
  const MAX_TEXT = 200;
  const ALLOWED_KINDS = new Set(['swing', 'hit', 'block', 'dodge', 'launch', 'land', 'break']);
  const ALLOWED_ANCHORS = new Set(['root', 'head', 'hand', 'tip', 'target']);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const cleanText = (v, max = MAX_TEXT) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
  const isId = v => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/.test(v);

  // Hard local-only policy: block every browser request to Gemini, including key checks,
  // retries, image generation and script splitting. Other app networking is untouched.
  if (!window.__frameAiGuardInstalled) {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = function frameLocalOnlyFetch(input, init) {
      let url = '';
      try { url = input instanceof Request ? input.url : String(input); } catch (e) { return Promise.reject(e); }
      const host = new URL(url, document.baseURI).hostname.replace(/\.$/, '');
      if (host === AI_HOST || host.endsWith('.' + AI_HOST)) {
        const err = new Error('Frame đang ở chế độ cục bộ: yêu cầu Gemini bị chặn. Không có dữ liệu nào được gửi.');
        err.code = 'FRAME_AI_DISABLED';
        if (typeof window.toast === 'function') window.toast('AI ngoài đã bị chặn · Frame đang chạy cục bộ', 3000);
        return Promise.reject(err);
      }
      return nativeFetch(input, init);
    };
    window.__frameAiGuardInstalled = true;
  }

  function projectSummary() {
    const app = typeof S !== 'undefined' ? S : null;
    const frames = Array.isArray(app && app.frames) ? app.frames : [];
    const parts = Array.isArray(app && app.pp && app.pp.parts) ? app.pp.parts : [];
    const actorOf = p => {
      try { return typeof ppCharOf === 'function' ? ppCharOf(p) || (!p.parent ? p.id : null) : (!p.parent ? p.id : null); }
      catch (_) { return !p.parent ? p.id : null; }
    };
    const scene = sceneList().find(sc => S.cur >= sc.a && S.cur <= sc.b);
    const roots = parts.filter(p => !p.parent);
    const actorIds = [...new Set(parts.map(actorOf).filter(isId))];
    return {
      version: VERSION,
      sceneId: scene ? frames[scene.a].id : null,
      width: typeof W !== 'undefined' ? Number(W) || null : null,
      height: typeof H !== 'undefined' ? Number(H) || null : null,
      fps: Number(app && (app.fps || app.xfOpt && app.xfOpt.vfps)) || null,
      frames: (scene ? frames.slice(scene.a, scene.b+1) : []).map((f, i) => ({
        id: isId(f && f.id) ? f.id : 'frame-' + (i + 1),
        index: scene.a+i,
        durationMs: Math.max(1, Math.round(Number(f.dur) || 100)),
        camera: !!f.cam
      })),
      actors: actorIds.map(id => ({ id, views: Object.keys(vwAvail(vwGroup(id))), locked: !!ppPart(id)?.lk })),
      joints: parts.filter(p => isId(p && p.id)).map(p => ({ id: p.id, actorId: actorOf(p), role: cleanText(p.role, 48), limits: p.al ? [...p.al] : null, parentId: isId(p.parent) ? p.parent : null })),
      objects: roots.filter(p => !p.role || p.prop).map(p => ({id:p.id, depth:p.z})),
      props: parts.filter(p => p.prop).map(p => ({ id: p.id, actorId: actorOf(p), role: cleanText(p.prop.k, 48) })),
      effects: ['swing', 'hit', 'block', 'dodge', 'launch', 'land', 'break']
    };
  }

  function validateEvent(raw, summary = projectSummary()) {
    const errors = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, errors: [{ field: '$', message: 'Lệnh phải là một object JSON.' }], value: null };
    const allowed = new Set(['version', 'sceneId', 'id', 'frameId', 'offsetMs', 'actorId', 'partId', 'anchor', 'kind', 'targetId', 'strength', 'seed']);
    for (const k of Object.keys(raw)) if (!allowed.has(k)) errors.push({ field: k, message: 'Trường không được hỗ trợ.' });
    const required = ['version', 'sceneId', 'id', 'frameId', 'offsetMs', 'actorId', 'partId', 'anchor', 'kind', 'strength', 'seed'];
    for (const k of required) if (!own(raw, k)) errors.push({ field: k, message: 'Thiếu trường bắt buộc.' });
    if (raw.version !== VERSION) errors.push({ field: 'version', message: 'Chỉ hỗ trợ version 1.' });
    if (raw.sceneId !== summary.sceneId) errors.push({ field: 'sceneId', message: 'Không khớp dự án đang mở.' });
    for (const k of ['id', 'frameId', 'actorId', 'partId']) if (own(raw, k) && !isId(raw[k])) errors.push({ field: k, message: 'ID không hợp lệ.' });
    const frame = summary.frames.find(f => f.id === raw.frameId);
    if (own(raw, 'frameId') && !frame) errors.push({ field: 'frameId', message: 'Frame không tồn tại trong cảnh.' });
    if (!summary.actors.some(a => a.id === raw.actorId)) errors.push({ field: 'actorId', message: 'Vai không tồn tại trong cảnh.' });
    if (!summary.joints.some(j => j.id === raw.partId && j.actorId === raw.actorId)) errors.push({ field: 'partId', message: 'Khớp không thuộc vai đã chọn hoặc không tồn tại.' });
    if (!Number.isInteger(raw.offsetMs) || raw.offsetMs < 0 || (frame && raw.offsetMs >= frame.durationMs)) errors.push({ field: 'offsetMs', message: 'Mốc thời gian phải nằm trong frame.' });
    if (!ALLOWED_ANCHORS.has(raw.anchor)) errors.push({ field: 'anchor', message: 'Điểm neo không được hỗ trợ.' });
    if (!ALLOWED_KINDS.has(raw.kind)) errors.push({ field: 'kind', message: 'Loại sự kiện không được hỗ trợ.' });
    if (typeof raw.strength !== 'number' || !Number.isFinite(raw.strength) || raw.strength < 0 || raw.strength > 1) errors.push({ field: 'strength', message: 'Cường độ phải từ 0 đến 1.' });
    if (!Number.isInteger(raw.seed) || raw.seed < 0 || raw.seed > 2147483647) errors.push({ field: 'seed', message: 'Seed phải là số nguyên không âm.' });
    if (own(raw, 'targetId') && raw.targetId != null && !isId(raw.targetId)) errors.push({ field: 'targetId', message: 'ID mục tiêu không hợp lệ.' });
    if (raw.targetId && !summary.actors.some(a => a.id === raw.targetId)) errors.push({ field: 'targetId', message: 'Vai mục tiêu không tồn tại trong cảnh.' });
    const value = errors.length ? null : {
      version: VERSION, sceneId: raw.sceneId, id: raw.id, frameId: raw.frameId, offsetMs: raw.offsetMs,
      actorId: raw.actorId, partId: raw.partId, anchor: raw.anchor, kind: raw.kind,
      ...(raw.targetId ? { targetId: raw.targetId } : {}), strength: raw.strength, seed: raw.seed
    };
    return { ok: errors.length === 0, errors, value };
  }

  function preview(input) {
    const items = Array.isArray(input) ? input : [input];
    if (!items.length) return {ok:false, errors:[{field:'$', message:'Thiếu lệnh.'}], changes:[]};
    if (items.length > 500) return { ok: false, errors: [{ field: '$', message: 'Tối đa 500 lệnh mỗi lần.' }], changes: [] };
    const summary = projectSummary(), seen = new Set(), errors = [], changes = [];
    items.forEach((item, index) => {
      const v = validateEvent(item, summary);
      v.errors.forEach(e => errors.push({ index, ...e }));
      if (v.value) {
        if (seen.has(v.value.id)) errors.push({ index, field: 'id', message: 'ID sự kiện bị trùng trong lô.' });
        seen.add(v.value.id);
        changes.push({ action: 'add-event', event: v.value });
      }
    });
    return { ok: errors.length === 0, errors, changes: errors.length ? [] : changes, summary };
  }

  function exportDescriptor() {
    const summary = projectSummary();
    return { schema: 'frame.scene.v1', exportedAt: new Date().toISOString(), project: summary,
      instructions: { localOnly: true, executableCode: false, eventKinds: [...ALLOWED_KINDS] } };
  }

  function showPanel() {
    const data = exportDescriptor();
    const html = '<p>Frame đang chạy <b>cục bộ</b>. Không gọi Gemini/API AI. Dữ liệu chỉ được tạo khi bạn bấm Xuất hoặc chọn nhập JSON.</p>' +
      '<p class="lbl">Mô tả cảnh tối thiểu · version 1</p><textarea id="frameSceneJson" rows="10" spellcheck="false" style="width:100%;box-sizing:border-box;font:12px monospace"></textarea>' +
      '<div class="set-row"><button class="btn" id="frameSceneExport">Xuất mô tả cảnh</button><button class="btn" id="frameSceneImport">Kiểm tra tệp</button><button class="btn" id="frameScenePaste">Kiểm tra ô JSON</button><input id="frameSceneFile" type="file" accept=".json,application/json" hidden></div>' +
      '<div id="frameSceneResult" role="status" class="lbl" style="white-space:pre-wrap;margin-top:8px"></div>';
    if (typeof window.modal !== 'function') { window.toast('Không mở được bảng điều khiển cảnh'); return; }
    window.modal({ title: 'Điều khiển cục bộ', html, buttons: [{ label: 'Đóng', value: null }], onOpen: ov => {
      const q = s => ov.querySelector(s), out = q('#frameSceneJson'), result = q('#frameSceneResult');
      out.value = JSON.stringify(data, null, 2);
      q('#frameSceneExport').addEventListener('click', () => {
        out.value = JSON.stringify(exportDescriptor(), null, 2); result.textContent = 'Đã tạo mô tả cảnh trên thiết bị này. Chưa có dữ liệu nào được gửi đi.';
      });
      q('#frameScenePaste').onclick = () => {
        try {
          const raw = JSON.parse(out.value);
          const check = preview(raw?.events && Object.keys(raw).length === 1 ? raw.events : raw);
          result.textContent = check.ok ? JSON.stringify(check.changes, null, 2) : check.errors.map(e=>e.field+' · '+e.message).join('\n');
        } catch (err) { result.textContent = 'JSON lỗi · ' + err.message; }
      };
      q('#frameSceneImport').addEventListener('click', () => q('#frameSceneFile').click());
      q('#frameSceneFile').addEventListener('change', async e => {
        const file = e.target.files && e.target.files[0]; if (!file) return;
        if (file.size > 1024 * 1024) { result.textContent = 'Tệp quá lớn (giới hạn 1 MB).'; return; }
        try {
          const parsed = JSON.parse(await file.text());
          const p = preview(parsed?.events && Object.keys(parsed).length === 1 ? parsed.events : parsed);
          result.textContent = p.ok ? 'JSON hợp lệ. ' + p.changes.length + ' lệnh đã được xem trước; chưa áp dụng vào dự án.' :
            p.errors.map(x => (x.index == null ? '' : '[' + x.index + '] ') + x.field + ': ' + x.message).join('\n');
          out.value = JSON.stringify(parsed, null, 2);
        } catch (err) { result.textContent = 'JSON không hợp lệ: ' + cleanText(err.message); }
      });
    }});
  }

  window.FrameLocalScene = Object.freeze({ version: VERSION, summary: projectSummary, exportDescriptor, validateEvent, preview, open: showPanel });
  window.addEventListener('DOMContentLoaded', () => {
    const host = document.querySelector('#moreHold');
    if (host && !document.querySelector('#frameLocalSceneBtn')) {
      const b = document.createElement('button'); b.type = 'button'; b.id = 'frameLocalSceneBtn'; b.className = 'chip small';
      b.textContent = 'Điều khiển cục bộ'; b.title = 'Xuất mô tả cảnh hoặc kiểm tra lệnh JSON, không gọi AI ngoài';
      b.addEventListener('click',()=>{closePop();showPanel();}); host.appendChild(b); (OPT_MORE.pp ||= []).push(b.id);
    }
  });
})();
