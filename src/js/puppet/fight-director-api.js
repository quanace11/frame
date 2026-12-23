/* ===== 🤖 window.FrameStudioFightDirector: 1 cửa cho mọi kiểu đánh nhau 3D, dành cho AI / công cụ ngoài (docs/danh-nhau-3d.md) =====
   Chỉ chọn đúng API rồi chuyển tiếp, không tự tính gì: fighters → đánh nhóm; motion 'air' → không chiến; 'grounded' / 'classic' (mặc định) → 2 người.
   plan(input) không đổi dự án; render(input) = 1 bước hoàn tác. Cùng quy ước {ok: true, …} | {ok: false, error: {code, message}}, thêm route = đường đã chọn. */
const FrameStudioFightDirector = (() => {
  const { err, read, one } = F3_API_KIT;
  const ROUTES = {
    classic: { api: FrameStudioFight3D, plan: 'preview', render: 'createFight', at: 'FrameStudioFight3D', when: 'fighterA + fighterB, không có motion hoặc motion: classic' },
    grounded: { api: FrameStudioFight3D, plan: 'preview', render: 'createFight', at: 'FrameStudioFight3D', when: 'fighterA + fighterB, motion: grounded' },
    air: { api: FrameStudioAirFight, plan: 'preview', render: 'create', at: 'FrameStudioAirFight', when: 'fighterA + fighterB, motion: air' },
    group: { api: FrameStudioFight3D, plan: 'previewGroupFight', render: 'createGroupFight', at: 'FrameStudioFight3D', when: 'fighters: 3–6 groupId (chỉ kiểu classic)' },
  };
  const MOTIONS = { classic: 1, grounded: 1, air: 1 };
  const pick = o => {
    if (!rjObj(o)) err('INVALID_ARGUMENT', 'input phải là object.');
    const { motion, ...rest } = o, m = one(motion, MOTIONS, 'motion', 'classic');
    if (o.fighters === undefined) return [m, m === 'grounded' ? o : rest];   // chỉ grounded cần giữ motion; API không chiến từ chối trường lạ
    if (m !== 'classic') err('INVALID_ARGUMENT', `Đánh nhóm (fighters) chưa có motion: ${m}.`);
    return ['group', rest];
  };
  const send = (o, step) => {
    let q; const c = read(() => { q = pick(o); })(); if (!c.ok) return c;
    const [route, input] = q, R = ROUTES[route], tag = r => (r.ok ? { ...r, route } : r), r = R.api[R[step]](input);
    return r instanceof Promise ? r.then(tag) : tag(r);
  };
  const schemaOf = api => { const { ok, ...s } = api.getSchema(); return ok ? s : err('INTERNAL'); };
  return Object.freeze({
    version: 1,
    getSchema: read(() => ({
      version: 1, functions: [{ name: 'getSchema', args: '()' }, { name: 'plan', args: '(input)' }, { name: 'render', args: '(input)' }], motions: Object.keys(MOTIONS),
      routes: Object.entries(ROUTES).map(([id, q]) => ({ id, when: q.when, plan: `${q.at}.${q.plan}`, render: `${q.at}.${q.render}` })),
      ground: schemaOf(FrameStudioFight3D), air: schemaOf(FrameStudioAirFight),
    })),
    plan: o => send(o, 'plan'),
    render: async o => send(o, 'render'),
  });
})();
window.FrameStudioFightDirector = FrameStudioFightDirector;
