/* Nhân vật thử của R2.5: 5 góc (0, 45, 90, 135, 180°) tự vẽ bằng code, KHÔNG phải nhân vật thật của ai. Dùng chung cho mọi test hiệu chuẩn.
   Mỗi góc cố ý khác nhau như ảnh người dùng hay đưa vào:
   - cỡ vẽ khác nhau (R25.K), số mảnh 15, 15, 15, 14, 15; góc 135° không có mảnh bàn tay phải (tay phải bị che), chân trái đang bước
   - tóc búi cao: góc 0 và 90° liền trong hình đầu, các góc khác là mảnh Tóc riêng
   - góc 0 cầm gậy dài quá đầu và quá chân, góc 45° cầm kiếm quá đầu: hộp bao hình KHÔNG phải chiều cao người
   - góc 135° ở mọi frame: cẳng tay trái xoay 754,57°, bàn tay trái −170,23°
   Cơ thể thật ở mọi góc như nhau: chân ở y = 0, đỉnh sọ y = −400, hông y = −200, giữa người x = 0 (đơn vị riêng, × k ra pixel).
   await R25.seed()          → 6 frame 200 ms, 2 nhân vật R25.A, R25.B (groupId), hiện góc 0 ở mọi frame
   await R25.make(cx, k, màu, tên) → {root: {0: rootId, …}, k: {góc: hệ số}, by}
   R25.part(rootId, tên) → mảnh · R25.truth(nv, góc) → {skullTop, ground, pelvis, height} (pixel hình gốc) · R25.pics() → mã băm mọi hình mảnh */
(() => {
  const KIND = { 0: 'front', 45: 'q34R', 90: 'sideR', 135: 'rearR', 180: 'back' }, K = { 0: 1, 45: 2.1, 90: 1.7, 135: 2, 180: 1.02 }, SKIN = '#f1c27d', HAIR = '#1d1a22', LEG = '#4a5068', SHOE = '#2a2a33', WOOD = '#9a6a35';
  // hình = [['l', x0, y0, x1, y1, bề dày, màu] nét tròn đầu | ['e', x, y, rx, ry, màu] elip]
  function spec(a, col) {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), out = [], w = 0.45 + 0.55 * Math.abs(c), far = v => -v * s;
    const add = (role, name, par, x, y, tx, ty, z, ...art) => out.push({ role, name, par, x, y, tx, ty, z, art });
    add('torso', 'Thân', null, 0, -200, 0, -310, 0, ['l', 0, -212, 0, -292, 78 * w, col]);
    const bun = [['e', -6 * s, -418, 11, 34, HAIR]], face = [['e', 0, -360, 35, 40, c < -0.3 ? HAIR : SKIN]], inHead = a === 0 || a === 90; if (c > -0.3) face.push(['e', 14 * s - 9 * c, -362, 4, 5, '#101010'], ['e', 14 * s + 9 * c, -362, 4, 5, '#101010']);
    add('head', 'Đầu', 'Thân', 0, -318, 0, -398, 6, ...(inHead ? bun : []), ...face); add('', 'Tóc', 'Đầu', 0, -372, 0, -440, 7, ...(inHead ? [['l', -22, -386, 22, -386, 10, HAIR]] : [...bun, ['l', -22, -384, 22, -384, 12, HAIR]]));
    for (const [L, vi, q] of [['L', 'trái', 1], ['R', 'phải', -1]]) {   // bên giải phẫu: góc 0 thì bên phải nằm bên trái màn hình
      const X = q * c, z = far(q) > 0.3 ? 1 : far(q) < -0.3 ? -1 : 0.4, sx = 42 * X, ex = 58 * X - 6 * s, wx = 62 * X + 10 * s;
      add('arm' + L, `Tay ${vi} trên`, 'Thân', sx, -300, ex, -240, 5 * z, ['l', sx, -300, ex, -240, 24, col]); add('fore' + L, `Cẳng tay ${vi}`, `Tay ${vi} trên`, ex, -240, wx, -182, 5 * z + 0.1, ['l', ex, -240, wx, -182, 19, SKIN]);
      const hold = L === 'R' && a === 0 ? [['l', wx, 34, wx, -470, 9, WOOD]] : L === 'R' && a === 45 ? [['l', wx + 4, -150, wx + 60, -500, 10, '#b9c2cc']] : [];
      if (!(a === 135 && L === 'R')) add('', `Bàn tay ${vi}`, `Cẳng tay ${vi}`, wx, -182, wx + 2 * s, -160, 5 * z + 0.2, ...hold, ['e', wx + s, -168, 11, 13, SKIN]);
      const up = a === 135 && L === 'L' ? 34 : 0, hx = 19 * X, kx = 22 * X + 5 * s, ax = 23 * X, fx = ax + 20 * s, z2 = 2.4 * z - 3;
      add('leg' + L, `Đùi ${vi}`, 'Thân', hx, -200, kx, -106 - up / 2, z2, ['l', hx, -200, kx, -106 - up / 2, 32, LEG]); add('shin' + L, `Ống chân ${vi}`, `Đùi ${vi}`, kx, -106 - up / 2, ax, -16 - up, z2 + 0.1, ['l', kx, -106 - up / 2, ax, -20 - up, 25, LEG]);
      add('', `Bàn chân ${vi}`, `Ống chân ${vi}`, ax, -16 - up, fx, -7 - up, z2 + 0.2, ['e', (ax + fx) / 2, -9 - up, 14 + 9 * Math.abs(s), 9, SHOE]);
    }
    return out;
  }
  async function view(a, cx, by, k, col, name) {
    const ids = {}, out = [];
    for (const q of spec(a, col)) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const grow = (x, y, r, r2 = r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r2); y1 = Math.max(y1, y + r2); };
      for (const g of q.art) if (g[0] === 'l') { grow(g[1], g[2], g[5] / 2); grow(g[3], g[4], g[5] / 2); } else grow(g[1], g[2], g[3], g[4]);
      const ox = Math.floor(cx + x0 * k) - 2, oy = Math.floor(by + y0 * k) - 2, c = makeCanvas(Math.ceil(cx + x1 * k) + 2 - ox, Math.ceil(by + y1 * k) + 2 - oy), t = c.getContext('2d'); t.setTransform(k, 0, 0, k, cx - ox, by - oy); t.lineCap = 'round';
      for (const g of q.art) { t.beginPath(); if (g[0] === 'l') { t.lineWidth = g[5]; t.strokeStyle = g[6]; t.moveTo(g[1], g[2]); t.lineTo(g[3], g[4]); t.stroke(); } else { t.fillStyle = g[5]; t.ellipse(g[1], g[2], g[3], g[4], 0, 0, 7); t.fill(); } }
      const png = await (await toBlob(c)).arrayBuffer(); ids[q.name] = newId(); out.push({ id: ids[q.name], role: q.role, name: q.name, parent: q.par ? ids[q.par] : null, z: q.z, ox, oy, px: cx + q.x * k, py: by + q.y * k, tip: { x: cx + q.tx * k, y: by + q.ty * k }, c, png, alts: [], hard: 1 });
    }
    out[0].lname = name; ppPushChar(out); return out[0].id;
  }
  const R25 = window.R25 = {
    KIND, K, angles: [0, 45, 90, 135, 180],
    async make(cx, k = 1, col = '#c8372d', name = 'Tiểu hiệp') {
      const U = 0.85 * H / 400 / 2.1 * k, by = H * 0.93, nv = { root: {}, k: {}, cx, by }; for (const a of R25.angles) { nv.k[a] = U * K[a]; nv.root[a] = await view(a, cx, by, nv.k[a], col, `${name} ${a}°`); } return nv;
    },
    part: (rid, name) => lyrParts(rid).find(p => p.name === name || p.role === name),
    truth: (nv, a) => ({ skullTop: { x: nv.cx, y: nv.by - 400 * nv.k[a] }, ground: { x: nv.cx, y: nv.by }, pelvis: { x: nv.cx, y: nv.by - 200 * nv.k[a] }, height: 400 * nv.k[a] }),
    pics() { let h = 5381; for (const p of S.pp.parts) for (const q of [p, ...(p.alts || [])]) { const d = q.c.getContext('2d').getImageData(0, 0, q.c.width, q.c.height).data; h = (h * 33 + q.c.width * 7 + q.c.height) | 0; for (let i = 0; i < d.length; i++) h = (h * 33 + d[i]) | 0; } return h; },
    async seed() {
      for (let i = 0; i < 5; i++) { const f = newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f); } S.frames.forEach(f => { f.dur = 200; }); buildStrip(); updateFrameUI(); setTool('puppet'); await selectFrame(0);
      R25.a = await R25.make(W * 0.3, 1, '#c8372d', 'Tiểu hiệp'); R25.b = await R25.make(W * 0.7, 0.8, '#2d62c8', 'Sư tỷ');
      for (const nv of [R25.a, R25.b]) for (const f of S.frames) { f.pp = { ...(f.pp || {}) }; for (const [n, r] of [['Cẳng tay trái', 754.57], ['Bàn tay trái', -170.23]]) f.pp[R25.part(nv.root[135], n).id] = { r }; }
      S.frames.forEach(f => { f.ppK = {}; for (const r of ppRoots()) ppLayerSetKey(f, r.id, true); });
      for (const [nv, name, id] of [[R25.a, 'Tiểu hiệp', 'A'], [R25.b, 'Sư tỷ', 'B']]) { await vwSetGroup(nv.root[0], Object.fromEntries(R25.angles.map(a => [KIND[a], nv.root[a]])), name, false); R25[id] = ppPart(nv.root[0]).vw.g; }
      histFlush();
    },
  };
})();
