/* ===== 🧪 Bài kiểm tra K2: đấu gậy với kiếm (Frame VL K2) =====
   Dựng cảnh nghiệm thu 15 giây · 24 hình/giây · 360 hình theo docs/giai-doan-2-vo-thuat.md (K2) trong MỘT DỰ ÁN MỚI (dự án đang mở
   không đổi), bằng đúng các công cụ người dùng có: 🗡 Đạo cụ + 🎒 đeo lưng / ✋ rút / cất (A3 kcBack, kcPass), 🥋 Biên đạo chiến đấu
   (Căn điểm chạm, đỡ bằng vũ khí H2, 🥁 Nhịp + lực H1, 💢 phản ứng H3), 🥢 Quét gậy (E8).
   Kịch bản (K2_BEATS): hai người đứng, vũ khí sau lưng → lão ăn mày rút gậy, kiếm khách rút kiếm → A quét gậy, B bật né → B chém,
   A chặn bằng gậy → A đâm gậy, B gạt bằng kiếm → B đâm, A né → A quét gậy phản công trúng B → thu thế, cất vũ khí lên lưng.
   Nhân vật và vũ khí đều vẽ bằng code (cầu thủ mẫu ⚽ đổi màu, 🗡 Kho đạo cụ), không lấy nhân vật có sẵn của truyện nào.
   k2Check() = các tiêu chí của K1 (k1Check, tay chân, gối, chân trụ, xuyên người, nhảy chỗ, xem chậm) + 3 phần riêng của K2:
   ✋ điểm nắm (chỗ cầm luôn nằm trong bàn tay đang cầm, lúc đeo thì nằm trên thân), 〰 quỹ đạo vũ khí (mũi vũ khí không nhảy chỗ,
   kể cả lúc rút / cất và xem chậm 0,25×), ⚔ tiếp xúc vũ khí (lúc đỡ, hai vũ khí chạm nhau đúng chỗ va chạm; lúc trúng, vũ khí
   chạm người). Menu → Nhân vật → 🧪 Bài kiểm tra K2 (k2Dialog). */
const K2_FPS = 24, K2_N = 360, K2_GRIP = 0.05, K2_TIP = 0.6, K2_TIP_SLOW = 0.25, K2_TOUCH = 0.04;
const K2_BEATS = [
  { by: 'a', atk: 'sweep', re: 'dodge', tg: 'torso', f: 'mid' },               // A quét gậy, B né
  { by: 'b', atk: 'slash', re: 'block', f: 'heavy' },                          // B chém, A chặn bằng gậy
  { by: 'a', atk: 'thrust', re: 'block', f: 'mid' },                           // A đâm gậy, B gạt bằng kiếm
  { by: 'b', atk: 'thrust', re: 'dodge', tg: 'torso', ld: '1', f: 'mid' },     // B đâm, A né
  { by: 'a', atk: 'sweep', re: 'hit', hz: 'chest', lv: 'heavy', out: 'back' }, // A phản công: quét gậy trúng B
];
const K2_LOOK = [{ n: 'Lão ăn mày', w: 'staff', len: 1.05 }, { n: 'Kiếm khách', w: 'sword', len: 0.6 }];
// tay phía trước (về phía người kia): A đứng trái quay phải = tay phải, B đứng phải quay trái = tay trái trên màn hình
const k2Hand = (rid, front) => fcRole(rid, 'fore' + front) || fcRole(rid, 'foreR') || fcRole(rid, 'foreL');
// 2 võ sĩ + vũ khí đeo lưng trong dự án mới (dùng chung cho K2, K3): {a, b, wp, f, d}
async function k2Cast(title, fps, o = {}) {
  const d = Math.round(1000 / fps);
  await createProject(1280, 720, title);
  S.fps = fps;
  for (const fp of KIT_FIGHTERS.slice(0, 2)) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id); f.dur = d;
  ppPart(a).lname = K2_LOOK[0].n; ppPart(b).lname = K2_LOOK[1].n;
  for (const id of [a, b]) ppOffSet(f, id, 0);
  // cao ≤ 62% khung (gậy dài giơ lên vẫn trong khung), đứng cùng mặt sàn, cách nhau vừa tầm gậy
  const tallOf = rid => kcTall(f, rid), kk = Math.min(1, H * 0.62 / Math.max(tallOf(a), tallOf(b), 1));
  if (kk < 1) for (const rid of [a, b]) { const q = ppQ(f, rid); q.sx = (q.sx ?? 1) * kk; q.sy = (q.sy ?? 1) * kk; }
  const floor = H * 0.9, put = (rid, x) => { const F = Object.values(fcFeet(f, rid)), y = Math.max(...F.map(p => p.y)), cx = F.reduce((s, p) => s + p.x, 0) / F.length; fcShift(f, rid, x - cx, floor - y); };
  put(a, W * 0.38); put(b, W * 0.62);
  // vũ khí (🗡 Kho đạo cụ) đeo sau lưng chủ của nó
  const wp = {};
  for (const [k, rid] of [a, b].entries()) {
    await prAdd(K2_LOOK[k].w); const w = ppRoots().find(p => p.prop && p.prop.k === K2_LOOK[k].w && !Object.values(wp).includes(p.id));
    // cỡ thật: gậy ≈ cao bằng người, kiếm ≈ 0,6 người
    const sh = kcShaft(w), len = Math.hypot(sh.b.x - sh.e.x, sh.b.y - sh.e.y), ks = K2_LOOK[k].len * kcTall(f, rid) / Math.max(1, len);
    wp[rid] = w.id; ppOffSet(f, w.id, 0); ppQ(f, w.id).sx = ks; ppQ(f, w.id).sy = ks;
    await kcBack(w.id, rid);
  }
  await ensureLoaded(f);
  if (o.face) await o.face(a, b);
  return { a, b, wp, f, d };
}
// đứng thế n hình, rút vũ khí (tay phía trước của mỗi người), vào thế có vũ khí 6 hình
async function k2DrawIn({ a, b, wp, f, d }, n) {
  for (let k = 1; k < n; k++) { const g = frameCopyOf(f); g.dur = d; S.frames.splice(k, 0, g); }
  const end = () => { S.cur = S.frames.length - 1; };
  // rút gậy (tay phía trước của A), rồi rút kiếm (tay phía trước của B)
  end(); await kcPass(wp[a], 'draw', k2Hand(a, 'R').id);
  end(); await kcPass(wp[b], 'draw', k2Hand(b, 'L').id);
  for (const g of S.frames) g.dur = d;
  end(); const g0 = curFrame(); await ensureLoaded(g0);
  for (let k = 0; k < 6; k++) { const g = frameCopyOf(g0, true); g.dur = d; S.frames.push(g); }   // vào thế có vũ khí
  end(); histRebase();
}
async function k2Build() {
  const C = await k2Cast('K2 · Đấu gậy với kiếm', K2_FPS), { a, b, wp, d } = C, end = () => { S.cur = S.frames.length - 1; };
  await k2DrawIn(C, 18);   // 0–0,75 s: đứng thế, vũ khí sau lưng
  const nb = await fcApply({ a, b, beats: K2_BEATS.map(x => ({ ...x })), dur: d, fx: true, duo: false, multi: false, lock: true, reach: 'step', hitMs: 0, rh: { on: true, pre: 1, wind: 1, rel: 1, fol: 1, rec: 1, stop: 1 }, hr: true, raw: 1 });
  const out = FC_OUT;
  // thu thế: giữ thế thủ rồi cất vũ khí lên lưng
  end(); const l0 = curFrame(); await ensureLoaded(l0);
  for (let k = 0; k < 10; k++) { const g = frameCopyOf(l0, true); g.dur = d; S.frames.push(g); }
  for (const rid of [a, b]) { end(); const h = kcHolder(curFrame(), wp[rid]); if (h && ppPart(h.id) && /^fore/.test(ppPart(h.id).role)) await kcPass(wp[rid], 'stow'); }
  for (const g of S.frames) g.dur = d;
  const last = S.frames[S.frames.length - 1]; await ensureLoaded(last);
  while (S.frames.length < K2_N) { const g = frameCopyOf(last, true); g.dur = d; S.frames.push(g); }
  // dừng hình lúc trúng / đỡ làm dài thêm: bớt ở các hình giữ thế cuối để cả cảnh đúng 15 giây
  let over = S.frames.reduce((t, g) => t + g.dur, 0) - K2_N * 1000 / K2_FPS;
  for (let i = S.frames.length - 1; i > 0 && over > 0; i--) { const g = S.frames[i], c = Math.min(over, g.dur - 8); if (c > 0) { g.dur -= c; over -= c; } }
  for (const g of S.frames) { g.cam = null; g.ghost = undefined; }
  S.cur = 0; histRebase();
  if (typeof buildStrip === 'function') buildStrip();
  render();
  window.K2_OUT = { ...out, wp, a, b };
  return { a, b, wp, n: nb, frames: S.frames.length };
}
const k2Seg = w => kcShaft(w);
const k2SegD = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / Math.max(1e-9, dx * dx + dy * dy), 0, 1); return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y); };
function k2SegSeg(a, b, c, d) {   // khoảng cách 2 đoạn (0 = cắt nhau)
  const cr = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  if (Math.sign(cr(a, b, c)) !== Math.sign(cr(a, b, d)) && Math.sign(cr(c, d, a)) !== Math.sign(cr(c, d, b))) return 0;
  return Math.min(k2SegD(c, a, b), k2SegD(d, a, b), k2SegD(a, c, d), k2SegD(b, c, d));
}
// đo tiêu chí trên dự án K2 đang mở
function k2Check(o = {}) {
  const K = o.out || window.K2_OUT || {}, a = K.a, b = K.b, wp = K.wp || {}, fr = S.frames, slow = o.slow || 4;
  const base = k1Check({ ids: [a, b], out: K, slow });
  const tall = { [a]: kcTall(fr[0], a), [b]: kcTall(fr[0], b) }, ix = id => fr.findIndex(g => g.id === id);
  const W0 = (M, p, pt) => mApply(M[p.id], pt.x, pt.y);
  const r = { since: {}, grip: 0, gripAt: [], back: 0, tip: 0, tipAt: [], tipSlow: 0, hold: {}, touch: [], touchMax: 0, hitTouch: [] };
  let prevT = null, prevS = null;
  for (let i = 0; i < fr.length; i++) {
    const f = fr[i], P = ppPoseFor0(f), M = ppMats(P), tips = {};
    for (const rid of [a, b]) {
      const w = ppPart(wp[rid]); if (!w || !M[w.id]) continue;
      const h = kcHolder(f, w.id), hp = h && ppPart(h.id), sg = k2Seg(w), G = W0(M, w, sg.g);
      const kind = !hp ? 'free' : /^fore/.test(hp.role) ? 'hand' : 'back';
      (r.hold[rid] = r.hold[rid] || []).push(kind);
      const hk = hp ? hp.id : '', since = (r.since[rid] && r.since[rid].h === hk) ? r.since[rid].n + 1 : 0; r.since[rid] = { h: hk, n: since };
      if (kind === 'hand') {   // bàn tay luôn nắm trên thân vũ khí; trượt xong (sau KC.m hình) thì nắm đúng chỗ cầm. Lệch ≤ K2_GRIP chiều cao người
        const t = W0(M, hp, hp.tip || ppTipOf(hp)), e = (since > KC.m ? Math.hypot(G.x - t.x, G.y - t.y) : k2SegD(t, W0(M, w, sg.e), W0(M, w, sg.b))) / tall[rid];
        if (e > r.grip) r.grip = e; if (e > K2_GRIP && r.gripAt.length < 5) r.gripAt.push([i, rid === a ? 'A' : 'B', +e.toFixed(3)]);
      } else if (kind === 'back' && since > KC.m) {   // đeo lưng: giữa vũ khí nằm trên thân người đeo
        const c = W0(M, w, { x: (sg.b.x + sg.e.x) / 2, y: (sg.b.y + sg.e.y) / 2 }), T = W0(M, hp, tgCenter(hp)), e = Math.hypot(c.x - T.x, c.y - T.y) / tall[rid];
        if (e > r.back) r.back = e;
      }
      tips[rid] = W0(M, w, sg.b);
    }
    // quỹ đạo: mũi vũ khí không nhảy chỗ giữa 2 hình (đòn nhanh: ≤ K2_TIP chiều cao người mỗi hình)
    if (prevT) for (const rid in tips) if (prevT[rid]) { const e = Math.hypot(tips[rid].x - prevT[rid].x, tips[rid].y - prevT[rid].y) / tall[rid]; if (e > r.tip) r.tip = e; if (e > K2_TIP && r.tipAt.length < 5) r.tipAt.push([i, rid === a ? 'A' : 'B', +e.toFixed(2)]); }
    prevT = tips;
    for (let k = 0; k < slow; k++) {
      const Ps = ppPoseAt(i, f.dur * k / slow / 1000), Ms = ppMats(Ps), ts = {};
      for (const rid of [a, b]) { const w = ppPart(wp[rid]); if (w && Ms[w.id]) ts[rid] = W0(Ms, w, k2Seg(w).b); }
      if (prevS) for (const rid in ts) if (prevS[rid]) r.tipSlow = Math.max(r.tipSlow, Math.hypot(ts[rid].x - prevS[rid].x, ts[rid].y - prevS[rid].y) / tall[rid]);
      prevS = ts;
    }
  }
  // tiếp xúc: đỡ bằng vũ khí = 2 vũ khí chạm nhau ở chỗ va chạm; trúng = vũ khí chạm người
  for (const e of (K.events || [])) {
    if (!/^(hit|block)$/.test(e.kind)) continue;
    const i = ix(e.frameId); if (i < 0) continue;
    const f = fr[i], M = ppMats(ppPoseFor0(f)), wa = ppPart(wp[e.actorId]), wb = ppPart(wp[e.targetId]);
    if (!wa || !M[wa.id]) continue;
    const sa = k2Seg(wa), A1 = W0(M, wa, sa.e), A2 = W0(M, wa, sa.b), th = tall[e.targetId];
    if (e.kind === 'block' && e.targetPartId === (wb && wb.id)) {
      const sb = k2Seg(wb), B1 = W0(M, wb, sb.e), B2 = W0(M, wb, sb.b), dd = k2SegSeg(A1, A2, B1, B2) / th;
      const at = e.x != null ? Math.max(k2SegD({ x: e.x, y: e.y }, A1, A2), k2SegD({ x: e.x, y: e.y }, B1, B2)) / th : 0;
      r.touch.push([i, +dd.toFixed(3), +at.toFixed(3)]); r.touchMax = Math.max(r.touchMax, dd, at);
    } else if (e.kind === 'hit') {
      const z = e.x != null ? k2SegD({ x: e.x, y: e.y }, A1, A2) / th : 1; r.hitTouch.push([i, +z.toFixed(3)]); r.touchMax = Math.max(r.touchMax, z);
    }
  }
  const seq = k => k.filter((x, j) => j === 0 || x !== k[j - 1]);
  r.flow = Object.fromEntries(Object.entries(r.hold).map(([rid, v]) => [rid === a ? 'A' : 'B', seq(v).join('→')]));
  r.wblock = r.touch.length; r.base = base; delete r.since;
  for (const k of ['grip', 'back', 'tip', 'tipSlow', 'touchMax']) r[k] = +r[k].toFixed(3);
  r.pass = {
    ...Object.fromEntries(Object.entries(base.pass).filter(([k]) => k !== 'sach')),
    luc: base.hits.length >= 3 && base.hits.every(v => v >= 0.5) && base.miss === 0,   // K2: 2 lần đỡ + 1 đòn trúng
    rut: Object.values(r.flow).every(s => s === 'back→hand→back'),
    nam: r.grip <= K2_GRIP && r.back <= 0.25,
    quydao: r.tip <= K2_TIP && r.tipSlow <= K2_TIP_SLOW,
    vk: r.wblock >= 2 && r.touchMax <= K2_TOUCH && r.hitTouch.length >= 1,
    du: fr.length === K2_N && Math.abs(base.secs - 15) < 0.05,
  };
  return r;
}
const K2_CRIT = [['rut', 'Rút vũ khí từ lưng ra tay, cuối cảnh cất lại'], ['nam', 'Điểm nắm: chỗ cầm luôn trong bàn tay (đeo thì trên lưng)'], ['quydao', 'Quỹ đạo vũ khí liền, không nhảy chỗ (cả xem chậm 0,25×)'], ['vk', 'Gậy chạm kiếm đúng chỗ lúc đỡ, đòn trúng chạm người'],
  ['ro', 'Nhìn rõ từng chiêu'], ['who', 'Biết ai tấn công, ai phòng thủ'], ['luc', 'Đòn có lực, không đòn nào hụt'], ['khop', 'Tay chân không tách rời'], ['goi', 'Không bẻ ngược khớp gối'], ['tru', 'Không trượt chân trụ'], ['xuyen', 'Không xuyên người vô lý'], ['nhay', 'Không dịch chuyển tức thời'], ['lien', 'Các chiêu liên kết liền mạch'], ['cham', 'Xem chậm 0,25× vẫn liền khớp'], ['khung', 'Thấy toàn thân hai người'], ['du', '15 giây, 24 hình/giây (360 hình)']];
function k2Dialog() {
  if (playing) stopPlay();
  return modal({
    title: '🧪 Bài kiểm tra K2 · Đấu gậy với kiếm',
    html: `<p class="hint">Dựng cảnh 15 giây (24 hình/giây): rút vũ khí, quét gậy, chặn kiếm, né, phản công, thu thế. Cảnh dựng trong một dự án MỚI rồi tự đo điểm nắm, quỹ đạo vũ khí và chỗ hai vũ khí chạm nhau. Dự án đang mở không đổi.</p>`,
    buttons: [{ label: '🧪 Dựng và kiểm tra', value: 'go' }, { label: 'Đóng', value: null }],
  }).then(async v => {
    if (v !== 'go') return;
    const pr = progress('Đang dựng cảnh K2…');
    try { await k2Build(); } finally { pr.close(); }
    return k2Report(k2Check());
  });
}
function k2Report(r) {
  const row = ([k, n]) => `<tr><td>${r.pass[k] ? '✅' : '❌'}</td><td>${n}</td></tr>`;
  const det = `Lệch chỗ cầm ${(r.grip * 100).toFixed(1)}% · mũi vũ khí nhanh nhất ${(r.tip * 100).toFixed(0)}% chiều cao / hình · xem chậm ${(r.tipSlow * 100).toFixed(0)}% · chạm vũ khí ${r.touch.map(x => 'hình ' + (x[0] + 1)).join(', ') || '–'} · ${Object.entries(r.flow).map(([k, v]) => k + ': ' + v).join(' · ')}`;
  return modal({ title: `🧪 K2: đạt ${Object.values(r.pass).filter(Boolean).length}/${K2_CRIT.length} tiêu chí tự đo`, html: `<table class="k1Tab">${K2_CRIT.map(row).join('')}<tr><td>👀</td><td>Người dùng xem và duyệt (bấm ▶ Phát)</td></tr></table><p class="hint">${det}</p>` });
}
