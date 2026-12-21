/* ===== 🧪 Bài kiểm tra K1: đánh nhau trên nền trắng (Frame VL K1) =====
   Dựng cảnh nghiệm thu 10 giây · 24 hình/giây · 240 hình theo docs/giai-doan-2-vo-thuat.md (K1) trong MỘT DỰ ÁN MỚI (dự án đang mở
   không đổi), bằng đúng các công cụ người dùng có: 🥋 Biên đạo chiến đấu (Căn điểm chạm A1/A2, 🥁 Nhịp E3 + lực H1, 🎯 nhắm H2,
   💢 phản ứng theo chỗ trúng H3). Nền trắng, camera cố định, không tiếng, không rung / chớp / tàn ảnh / ánh sáng, không cắt cảnh.
   Kịch bản (K1_BEATS): vào thế 1 s → A bước lên tung quyền, B gạt tay → B phản đòn, A nghiêng người né → A xoay hông đá ngang, B đỡ
   → B lao tới đấm, A chặn → A đẩy chưởng vào ngực, B bật lùi, mất thăng bằng rồi lấy lại thế → hai người về thế thủ (giữ tới 10 s).
   3 bộ xương khác tỷ lệ (K1_RIGS). k1Check() đo các tiêu chí tự đo được (tách khớp, bẻ ngược gối, trượt chân trụ, xuyên người,
   dịch chuyển tức thời, ra ngoài khung, xem chậm 0,25×, độ rõ chiêu, lực, nền / camera / tiếng / hiệu ứng); "người dùng duyệt"
   thì phải xem thật. Menu → Nhân vật → 🧪 Bài kiểm tra K1 (k1Dialog). */
const K1_FPS = 24, K1_N = 240, K1_PIERCE = 0.05;   // xuyên người: đầu tay / chân lút quá 5% chiều cao người kia
const K1_BEATS = [
  { by: 'a', atk: 'punch', re: 'block', tg: 'head', f: 'mid' },              // 1–2 s: A bước lên tung quyền, B gạt tay
  { by: 'b', atk: 'punch', re: 'dodge', tg: 'head', ld: '1', f: 'mid' },     // 2–4 s: B phản đòn, A nghiêng người né
  { by: 'a', atk: 'kick', re: 'block', f: 'heavy' },                         // 4–6 s: A xoay hông đá ngang, B đỡ
  { by: 'b', atk: 'punch', re: 'block', tg: 'torso', f: 'mid' },             // 6–7 s: B lao tới, A chặn
  { by: 'a', atk: 'palm', re: 'hit', hz: 'chest', lv: 'heavy', out: 'back' }, // 7–9 s: A đẩy bật B, B mất thăng bằng rồi lấy lại thế
];
// tỷ lệ bộ xương: [A, B] = {s: cỡ cả người, arm: dài tay, leg: dài chân}
const K1_RIGS = [
  { n: 'Chuẩn', A: {}, B: {} },
  { n: 'A nhỏ tay dài · B to', A: { s: 0.85, arm: 1.3 }, B: { s: 1.15 } },
  { n: 'Chân dài · thân ngắn', A: { leg: 1.25, torso: 0.85 }, B: { leg: 1.2, arm: 1.15 } },
];
async function k1Build(o = {}) {
  const rig = K1_RIGS[o.rig | 0] || K1_RIGS[0], d = Math.round(1000 / K1_FPS);
  await createProject(1280, 720, 'K1 · Đánh nhau nền trắng · ' + rig.n);
  S.fps = K1_FPS;
  for (const fp of KIT_FIGHTERS.slice(0, 2)) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id); f.dur = d;
  for (const id of [a, b]) ppOffSet(f, id, 0);
  const shape = (rid, r) => {
    if (r.s) { const q = ppQ(f, rid); q.sx = (q.sx ?? 1) * r.s; q.sy = (q.sy ?? 1) * r.s; }
    for (const p of lyrParts(rid)) {
      const k = /^(arm|fore)[LR]$/.test(p.role) ? r.arm : /^(leg|shin)[LR]$/.test(p.role) ? r.leg : p.role === 'torso' && p.parent ? r.torso : 0;
      if (k) ppQ(f, p.id).sy = (ppQ(f, p.id).sy ?? 1) * k;
    }
    if (r.torso && !lyrParts(rid).some(p => p.role === 'torso' && p.parent)) { const q = ppQ(f, rid); q.sy = (q.sy ?? 1) * r.torso; }
  };
  shape(a, rig.A); shape(b, rig.B);
  // người cao nhất ≤ 70% chiều cao khung (chân dài, người to vẫn thấy toàn thân cả lúc bị hất lên)
  const tallOf = rid => { const bx = ppBoxOf(f, rid); return bx ? Math.abs(mApply(bx.M, 0, bx.y1).y - mApply(bx.M, 0, bx.y0).y) : 0; }, kk = Math.min(1, H * 0.7 / Math.max(tallOf(a), tallOf(b), 1));
  if (kk < 1) for (const rid of [a, b]) { const q = ppQ(f, rid); q.sx = (q.sx ?? 1) * kk; q.sy = (q.sy ?? 1) * kk; }
  // đứng trên cùng một mặt sàn (88% cao khung), cách nhau vừa tầm tay
  const floor = H * 0.88, put = (rid, x) => { const F = Object.values(fcFeet(f, rid)), y = Math.max(...F.map(p => p.y)), cx = F.reduce((s, p) => s + p.x, 0) / F.length; fcShift(f, rid, x - cx, floor - y); };
  put(a, W * 0.41); put(b, W * 0.59);
  // 0–1 s: vào thế (24 hình giữ thế thủ)
  await ensureLoaded(f);
  for (let k = 1; k < K1_FPS; k++) { const g = frameCopyOf(f); g.dur = d; S.frames.splice(k, 0, g); }
  S.cur = K1_FPS - 1; histRebase();
  const n = await fcApply({ a, b, beats: K1_BEATS.map(x => ({ ...x })), dur: d, fx: false, duo: false, multi: false, lock: true, reach: 'step', hitMs: 0, rh: { on: true, pre: 1, wind: 1, rel: 1, fol: 1, rec: 1, stop: 1 }, hr: true, raw: 1 });
  const out = FC_OUT;
  // còn lại tới 10 s: hai người giữ thế thủ (dừng hình lúc trúng được tính bằng thời gian, không thêm hình)
  const last = S.frames[S.frames.length - 1]; await ensureLoaded(last);
  while (S.frames.length < K1_N) { const g = frameCopyOf(last, true); g.dur = d; S.frames.push(g); }
  // dừng hình lúc trúng làm dài thêm vài trăm ms: bớt ở các hình giữ thế cuối để cả cảnh đúng 10 giây
  let over = S.frames.reduce((t, g) => t + g.dur, 0) - K1_N * 1000 / K1_FPS;
  for (let i = S.frames.length - 1; i > S.frames.length - 1 - (K1_N - n - K1_FPS) && over > 0; i--) { const g = S.frames[i], c = Math.min(over, g.dur - 8); if (c > 0) { g.dur -= c; over -= c; } }
  for (const g of S.frames) { g.cam = null; g.shake = 0; g.flash = false; g.ghost = undefined; }
  S.cur = 0; histRebase();
  if (typeof buildStrip === 'function') buildStrip();
  render();
  window.K1_OUT = out;
  return { a, b, n, frames: S.frames.length, rig: rig.n };
}
// đo tiêu chí trên dự án K1 đang mở (2 nhân vật đầu tiên). slow = số mẫu mỗi hình khi xem chậm (4 = 0,25×)
function k1Check(o = {}) {
  const [a, b] = ppRoots().map(p => p.id), fr = S.frames, slow = o.slow || 4, ev = (window.K1_OUT || FC_OUT || {}).events || [];
  const ix = id => fr.findIndex(g => g.id === id), contact = new Set();
  for (const e of ev) if (/^(hit|block)$/.test(e.kind)) { const i = ix(e.frameId); for (let k = -3; k <= 3; k++) contact.add(i + k); }
  // pha dư lực (đòn còn ép vào người / tay đỡ sau lúc chạm) cũng là lúc chạm
  for (const x of ((window.K1_OUT || FC_OUT || {}).phases || [])) if (x.re === 'hit' || x.re === 'block') for (const id of (x.ph && x.ph.fol) || []) contact.add(ix(id));
  const tall = rid => { const bx = ppBoxOf(fr[0], rid); return bx ? Math.abs(mApply(bx.M, 0, bx.y1).y - mApply(bx.M, 0, bx.y0).y) : H * 0.5; };
  const hh = { [a]: tall(a), [b]: tall(b) }, cx = (f, rid) => fcX(f, rid);
  const r = { frames: fr.length, secs: +(fr.reduce((s, f) => s + f.dur, 0) / 1000).toFixed(2), gap: 0, slowGap: 0, knee: 0, kneeAt: [], slip: 0, slipAt: [], pierce: 0, pierceAt: [], jump: 0, jumpAt: [], slowJump: 0, out: 0, turn: 0 };
  const W0 = (M, p, pt) => mApply(M[p.id], pt.x, pt.y);
  const gapOf = P => { const M = ppMats(P); let g = 0; for (const rid of [a, b]) for (const p of lyrParts(rid)) if (p.parent && M[p.id] && M[p.parent]) { const u = W0(M, p, { x: p.px, y: p.py }), v = W0(M, ppPart(p.parent), { x: p.px, y: p.py }); g = Math.max(g, Math.hypot(u.x - v.x, u.y - v.y)); } return g; };
  const rootAt = (P, rid) => { const p = ppPart(rid); return W0(ppMats(P), p, { x: p.px, y: p.py }); };
  const floorY = {}; for (const rid of [a, b]) floorY[rid] = Math.max(...Object.values(fcFeet(fr[0], rid)).map(p => p.y));
  let prev = null, prevS = null, prevFeet = null;
  for (let i = 0; i < fr.length; i++) {
    const f = fr[i], P = ppPoseFor0(f), M = ppMats(P);
    r.gap = Math.max(r.gap, gapOf(P));
    const feet = {}, roots = {};
    for (const rid of [a, b]) {
      const other = rid === a ? b : a, face = Math.sign(cx(f, other) - cx(f, rid)) || 1;
      // bẻ ngược gối: gối phải nhô về phía mặt (hoặc thẳng)
      for (const sd of ['L', 'R']) {
        const up = fcRole(rid, 'leg' + sd), lo = fcRole(rid, 'shin' + sd); if (!up || !lo || !M[up.id] || !M[lo.id]) continue;
        const A = W0(M, up, { x: up.px, y: up.py }), K = W0(M, lo, { x: lo.px, y: lo.py }), T = W0(M, lo, ppTipOf(lo)), L2 = (T.x - A.x) ** 2 + (T.y - A.y) ** 2;
        // gối nhô về phía mặt: tích chéo (hông→gối) × (gối→bàn chân) cùng dấu với hướng mặt (đúng cả khi chân đá chéo lên)
        const off = ((K.x - A.x) * (T.y - K.y) - (K.y - A.y) * (T.x - K.x)) / Math.max(1, Math.sqrt(L2)) * face;
        if (off < -0.02 * hh[rid]) { r.knee++; if (r.kneeAt.length < 5) r.kneeAt.push([i, rid === a ? 'A' : 'B', sd, +off.toFixed(1)]); }
        feet[rid + sd] = T;
      }
      roots[rid] = rootAt(P, rid);
      // ra ngoài khung
      const bx = ppBoxOf(f, rid); if (bx) { const ps = [[bx.x0, bx.y0], [bx.x1, bx.y0], [bx.x0, bx.y1], [bx.x1, bx.y1]].map(([x, y]) => mApply(bx.M, x, y)); const m = 8; if (ps.some(p => p.x < -m || p.x > W + m || p.y < -m || p.y > H + m)) r.out++; }   // khung xoay rộng hơn hình thật vài px
      // xuyên người: đầu tay / chân lọt vào thân / đầu người kia ngoài lúc chạm
      if (!contact.has(i)) for (const role of ['foreL', 'foreR', 'shinL', 'shinR']) {
        const p = fcRole(rid, role); if (!p || !M[p.id]) continue;
        const tp = W0(M, p, ppTipOf(p)), z = fcZone(f, other, tp, null, 0);
        if (!z || !/^(torso|head)$/.test(z.role || 'torso')) continue;
        // sâu bao nhiêu trong hình người kia (đi ngang về phía người đánh tới mép): chạm mép / đè nhẹ trong ảnh 2D không tính
        const e = M[z.id] && mApply(M[z.id], ...(q => [q.x, q.y])(fcSurface(f, z, mApply(mInv(M[z.id]), tp.x, tp.y), cx(f, rid)))), dep = e ? Math.abs(e.x - tp.x) : 0;
        r.pierceMax = Math.max(r.pierceMax || 0, dep / hh[other]);
        if (dep > K1_PIERCE * hh[other]) { r.pierce++; if (r.pierceAt.length < 5) r.pierceAt.push([i, rid === a ? 'A' : 'B', role, z.role, +(dep / hh[other]).toFixed(3)]); break; }
      }
    }
    // trượt chân trụ: bàn chân chạm sàn ở 2 hình liền nhau thì không dời ngang
    if (prevFeet) for (const k in feet) { const p0 = prevFeet[k], p1 = feet[k], rid = k.slice(0, -1); if (p0 && Math.abs(p0.y - floorY[rid]) < 1.5 && Math.abs(p1.y - floorY[rid]) < 1.5) { const dx = Math.abs(p1.x - p0.x); if (dx > r.slip) r.slip = dx; if (dx > 1.5 && r.slipAt.length < 5) r.slipAt.push([i, k === a + k.slice(-1) ? 'A' + k.slice(-1) : 'B' + k.slice(-1), +dx.toFixed(1)]); } }
    // dịch chuyển tức thời: gốc người đi quá 12% chiều cao trong 1 hình
    if (prev) for (const rid of [a, b]) { const d = Math.hypot(roots[rid].x - prev[rid].x, roots[rid].y - prev[rid].y) / hh[rid]; if (d > r.jump) r.jump = d; if (d > 0.12 && r.jumpAt.length < 5) r.jumpAt.push([i, rid === a ? 'A' : 'B', +d.toFixed(2)]); }
    // quay ngoắt: 2 người đổi bên (một người nhảy qua người kia)
    if (prev && Math.sign(roots[b].x - roots[a].x) !== Math.sign(prev[b].x - prev[a].x)) r.turn++;
    // xem chậm 0,25×: các mẫu giữa hình
    for (let k = 0; k < slow; k++) {
      const Ps = ppPoseAt(i, f.dur * k / slow / 1000); r.slowGap = Math.max(r.slowGap, gapOf(Ps));
      const rs = { [a]: rootAt(Ps, a), [b]: rootAt(Ps, b) };
      if (prevS) for (const rid of [a, b]) r.slowJump = Math.max(r.slowJump, Math.hypot(rs[rid].x - prevS[rid].x, rs[rid].y - prevS[rid].y) / hh[rid]);
      prevS = rs;
    }
    prev = roots; prevFeet = feet;
  }
  const ph = (window.K1_OUT || FC_OUT || {}).phases || [];
  r.reads = ph.map(x => x.read ? x.read.swing : 0); r.who = ph.map(x => (x.actorId === a ? 'A' : 'B') + '→' + (x.targetId === a ? 'A' : 'B'));
  r.hits = ev.filter(e => /^(hit|block)$/.test(e.kind)).map(e => +(e.strength || 0).toFixed(2)); r.miss = ev.filter(e => e.kind === 'miss').length;
  r.reacts = ((window.K1_OUT || FC_OUT || {}).reacts || []).map(x => x.zone + '/' + x.out);
  r.clean = { cam: fr.every(f => !f.cam), fx: fr.every(f => !f.shake && !f.flash && !f.ghost && !f.sl && !f.flt && !f.gl && !f.fire), sound: !((S.audio && S.audio.sfx) || []).length && !(S.audio && (S.audio.music || S.audio.voice)), scene: fr.filter(f => f.scene).length <= 1, bg: fr.every(f => { const g = bgOf(f); return !g || (!g.png && !g.canvas) || g.blank !== false; }) };
  for (const k of ['gap', 'slowGap', 'slip', 'jump', 'slowJump']) r[k] = +r[k].toFixed(3);
  // tiêu chí (true = đạt) — K1 trong docs/giai-doan-2-vo-thuat.md
  r.pass = {
    ro: r.reads.length === K1_BEATS.length && r.reads.every(v => v >= FR_READ_MIN),
    who: r.who.length === K1_BEATS.length,
    luc: r.hits.length >= 4 && r.hits.every(v => v >= 0.5) && r.miss === 0,
    khop: r.gap < 0.5,
    goi: r.knee === 0,
    tru: r.slip <= 1.5,
    xuyen: r.pierce === 0,
    nhay: r.jump <= 0.12 && r.turn === 0,
    lien: r.jump <= 0.12 && r.slowJump <= 0.06,
    cham: r.slowGap < 0.5 && r.slowJump <= 0.06,
    khung: r.out === 0,
    sach: Object.values(r.clean).every(Boolean) && r.frames === K1_N,
  };
  return r;
}
const K1_CRIT = [['ro', 'Nhìn rõ từng động tác (mỗi chiêu đổi ≥ 30°)'], ['who', 'Biết ai tấn công, ai phòng thủ'], ['luc', 'Đòn đánh có lực, không đòn nào hụt'], ['khop', 'Tay chân không tách rời'], ['goi', 'Không bẻ ngược khớp gối'], ['tru', 'Không trượt chân trụ'], ['xuyen', 'Không xuyên người vô lý'], ['nhay', 'Không dịch chuyển tức thời'], ['lien', 'Các đòn liên kết liền mạch'], ['cham', 'Xem chậm 0,25× vẫn liền khớp, không giật'], ['khung', 'Thấy toàn thân hai người'], ['sach', 'Nền trắng, camera cố định, không tiếng / hiệu ứng / cắt cảnh, 240 hình']];
function k1Dialog() {
  if (playing) stopPlay();
  return modal({
    title: '🧪 Bài kiểm tra K1 · Đánh nhau trên nền trắng',
    html: `<p class="hint">Dựng cảnh 10 giây (24 hình/giây) trong một dự án MỚI rồi tự đo các tiêu chí. Dự án đang mở không đổi.</p>
      <div class="fcTpl">${K1_RIGS.map((x, i) => `<button class="chip small" data-k1r="${i}">${i + 1}. ${x.n}</button>`).join('')}</div>
      <p class="hint">Xong thì bấm ▶ Phát (hoặc tua chậm) để tự xem và duyệt chất lượng chuyển động.</p>`,
    buttons: [{ label: 'Đóng', value: null }],
    onOpen: (ov, close) => ov.addEventListener('click', async e => {
      const t = e.target.closest('[data-k1r]'); if (!t) return;
      close(null);
      const pr = progress('Đang dựng cảnh K1…');
      try { await k1Build({ rig: +t.dataset.k1r }); } finally { pr.close(); }
      k1Report(k1Check());
    }),
  });
}
function k1Report(r) {
  const row = ([k, n]) => `<tr><td>${r.pass[k] ? '✅' : '❌'}</td><td>${n}</td></tr>`;
  const det = `Khớp hở ${r.gap} px · xem chậm ${r.slowGap} px · gối ngược ${r.knee} · trượt chân ${r.slip} px · xuyên ${r.pierce} · nhảy ${(r.jump * 100).toFixed(1)}% chiều cao · ra khung ${r.out} · chiêu ${r.who.join(', ')} · độ rõ ${r.reads.join('°, ')}° · phản ứng ${r.reacts.join(', ') || '–'}`;
  return modal({ title: `🧪 K1: đạt ${Object.values(r.pass).filter(Boolean).length}/${K1_CRIT.length} tiêu chí tự đo`, html: `<table class="k1Tab">${K1_CRIT.map(row).join('')}<tr><td>👀</td><td>Người dùng xem và duyệt chất lượng chuyển động (bấm ▶ Phát)</td></tr></table><p class="hint">${det}</p>` });
}
