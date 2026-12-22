/* ===== 💢 Phản ứng trúng đòn theo chỗ trúng và hướng lực (Frame VL H3) =====
   Thay dáng "giật mình" chung cho mọi cú trúng bằng phản ứng dựng theo:
   - chỗ trúng (HR_ZONES): mặt (đầu bật trước, thân theo sau), dưới cằm (ngửa + bị hất lên), ngực (bật thân ra sau), bụng (gập
     người, thân trước đầu sau), vai (xoay thân, tay bên trúng văng), chân (khuỵu), lưng (chúi về trước). Tự chọn = đoán từ mảnh
     trúng + chỗ chạm trên mảnh + hướng đòn (đánh từ sau lưng = lưng);
   - lực (HR_LV): nhẹ / vừa / mạnh / cực mạnh / hài (bẹp người, giữ lâu): biên độ, độ dài giữ, độ dài hồi;
   - kết quả (HR_OUT): đứng lại / lùi lại (bước lùi từng chân, chân trụ không trượt) / bay ra (rời đất theo đường cong rồi đáp).
   Mọi phản ứng chạy theo hướng lực s = từ người đánh sang người trúng và kết thúc ở dáng thủ ban đầu (tư thế hồi phục), chỗ đứng
   mới = chỗ bị đẩy tới. Dáng gốc của mỗi frame = dáng người trúng ngay trước lúc chạm (không phản ứng trước lúc chạm). Bàn chân
   bước theo (hrFeetAt) rồi khoá lại (hrPlant: IK như fcPlant, hông hạ khi chân không với tới); lúc bay thì để nguyên.
   fcApply gọi (o.hr, chỉ với Trúng đòn): hrLen trước khi dựng đoạn (đủ frame cho phản ứng), hrApply sau khi có điểm chạm. */
const HR_LV = { light: ['🪶 Nhẹ', 0.5, 0, 3], mid: ['✊ Vừa', 1, 0, 4], heavy: ['💥 Mạnh', 1.6, 1, 5], extreme: ['🌋 Cực mạnh', 2.2, 2, 6], comic: ['🤪 Hài', 2.6, 3, 6] };   // [tên, biên độ, hình giữ, hình hồi]
const HR_OUT = { auto: ['Tự chọn'], stay: ['🧍 Đứng lại'], back: ['↩ Lùi lại'], fly: ['🕊 Bay ra'] };
// góc (độ, ở biên độ 1, dương = đầu mảnh đi theo hướng lực), up = hông lên (−) / xuống (+) theo chiều cao, push = bị đẩy theo
// chiều cao, lead = mảnh tới đỉnh trước ('h' đầu trước, 't' thân trước), arm = tay nào văng ('hit' = tay bên trúng, 'both')
const HR_ZONES = {
  auto: { n: '💢 Tự chọn' },
  face: { n: '😵 Mặt', t: 8, h: 30, a: 16, up: 0, push: 0.03, lead: 'h', arm: 'both' },
  chin: { n: '🙃 Dưới cằm', t: 14, h: 38, a: -28, up: -0.05, push: 0.02, lead: 'h', arm: 'both' },
  chest: { n: '🫁 Ngực', t: 17, h: -7, a: 12, up: 0, push: 0.07, lead: 't', arm: 'both' },
  belly: { n: '🤢 Bụng', t: -26, h: -14, a: -32, up: 0.045, push: 0.03, lead: 't', arm: 'both' },
  shoulder: { n: '🤕 Vai', t: 11, h: 5, a: 38, up: 0, push: 0.04, lead: 't', arm: 'hit' },
  leg: { n: '🦵 Chân', t: -9, h: -5, a: 8, up: 0.09, push: 0.01, lead: 't', arm: 'both' },
  back: { n: '🔙 Lưng', t: 19, h: 11, a: -16, up: 0, push: 0.06, lead: 't', arm: 'both' },
};
// lực phản ứng mặc định theo lực của lượt (H1), kết quả mặc định theo lực phản ứng
const hrLvOf = bt => (HR_LV[bt && bt.lv] ? bt.lv : ({ light: 'light', heavy: 'heavy' }[bt && bt.f] || 'mid'));
const hrOutOf = (bt, lv) => (HR_OUT[bt && bt.out] && bt.out !== 'auto' ? bt.out : { light: 'stay', mid: 'stay', heavy: 'back', extreme: 'fly', comic: 'fly' }[lv]);
// số hình sau frame chạm (không kể frame chạm) phản ứng cần
function hrLen(bt) { const L = HR_LV[hrLvOf(bt)]; return 2 + L[2] + L[3] + (hrOutOf(bt, hrLvOf(bt)) === 'fly' ? 2 : 0); }
const hrSm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
// đoán chỗ trúng từ mảnh trúng (zone), điểm chạm (pt, màn hình), hướng đòn (dir) và hướng mặt người trúng
function hrGuess(f, def, zone, pt, dir, back) {
  const role = (zone && zone.role) || 'torso';
  if (back && !/^(leg|shin)/.test(role)) return 'back';
  if (role === 'head') { const c = fcWorld(f, zone, tgCenter(zone)); return pt && pt.y > c.y + 2 && dir.y < -0.25 ? 'chin' : 'face'; }
  if (/^(arm|fore)[LR]$/.test(role)) return 'shoulder';
  if (/^(leg|shin)[LR]$/.test(role)) return 'leg';
  // thân: theo chỗ chạm trên trục hông → cổ (trên 55% = ngực)
  const tor = fcRole(def, 'torso') || zone, head = fcRole(def, 'head');
  const hip = fcWorld(f, tor, { x: tor.px, y: tor.py }), neck = head ? fcWorld(f, head, { x: head.px, y: head.py }) : fcWorld(f, tor, ppTipOf(tor));
  const ax = neck.x - hip.x, ay = neck.y - hip.y, t = pt ? ((pt.x - hip.x) * ax + (pt.y - hip.y) * ay) / Math.max(1e-6, ax * ax + ay * ay) : 0.6;
  return t > 0.55 ? 'chest' : 'belly';
}
// đặt bàn chân của rid ở frame f vào T (màn hình, theo sân khấu), hông hạ nếu chân không với tới (tối đa 1/3 chân)
function hrPlant(f, rid, T, face) {
  const legs = ['L', 'R'].map(sd => ({ sd, lo: fcRole(rid, 'shin' + sd), up: fcRole(rid, 'leg' + sd) })).filter(q => q.lo && q.up && T[q.sd]);
  if (!legs.length) return;
  const pre = fcPre(f, rid, T).T;
  fcNoStg(f, () => {
    let drop = 0;
    for (const q of legs) { const hp = fcWorld(f, q.up, { x: q.up.px, y: q.up.py }), L = fcLegLen(f, rid, q.sd), P = pre[q.sd], dx = P.x - hp.x; if (Math.hypot(dx, P.y - hp.y) > L + 0.5) drop = Math.max(drop, (P.y - hp.y) - Math.sqrt(Math.max(0, L * L - dx * dx)) + 0.5); }
    if (drop > 0) { const q = ppQ(f, rid); q.dy = (q.dy || 0) + Math.min(drop, fcLegLen(f, rid, legs[0].sd) / 3); }
    for (let k = 0; k < 2; k++) for (const q of legs) fcIK(f, q.lo, pre[q.sd], face);
  });
}
// bị đẩy thì BƯỚC lùi, không trượt: chân sau (phía hướng lực) nhấc lên đi trước, chân trước theo sau; mỗi lúc chỉ 1 bàn chân
// rời sàn, chân kia đứng yên (chân trụ không trượt). Đẩy ≤ 2 px thì đứng nguyên chỗ (hông tự bù). Bay ra: đáp cả 2 chân ở chỗ mới.
function hrFeetAt(feet0, j, s, push, end, rec, hh, fly) {
  const ks = Object.keys(feet0); if (Math.abs(push) <= 2 || !ks.length) return feet0;
  if (fly) return Object.fromEntries(ks.map(sd => [sd, { x: feet0[sd].x + push, y: feet0[sd].y }]));
  const rear = ks.reduce((a, b) => (feet0[b].x * s > feet0[a].x * s ? b : a)), m1 = Math.max(2, Math.ceil((end + rec) / 3)), m2 = Math.max(2, Math.ceil((end + rec) / 3));
  const lift = Math.min(0.06 * hh, Math.abs(push) * 0.5), at = (sd, u) => ({ x: feet0[sd].x + push * hrSm(u), y: feet0[sd].y - lift * Math.sin(Math.PI * clamp(u, 0, 1)) });
  return Object.fromEntries(ks.map(sd => [sd, sd === rear ? at(sd, j / m1) : at(sd, (j - m1) / m2)]));
}
// dựng phản ứng: block = frame của lượt, hit = chỉ số frame chạm trong block, def / att = gốc 2 người, P = điểm chạm (fcPoints,
// có zone), bt = lượt, mir. Ghi tư thế người trúng từ frame chạm tới hết đoạn. Trả mô tả phản ứng (cho FC_OUT.reacts / D).
function hrApply(block, hit, def, att, P, bt, mir) {
  const f0 = block[Math.max(0, hit - 1)], base = ppClone(f0.pp || {}), root = ppPart(def), parts = lyrParts(def);
  const cx = id => { const b = ppBoxOf(f0, id); return b ? mApply(b.M, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2) : { x: W / 2, y: H / 2 }; };
  const bx = ppBoxOf(f0, def), hh = bx ? Math.abs(mApply(bx.M, 0, bx.y1).y - mApply(bx.M, 0, bx.y0).y) || H * 0.5 : H * 0.5;
  const s = Math.sign(cx(def).x - cx(att).x) || 1, face = mir[def] ? -1 : 1;
  // hướng đòn: đầu tay / chân người đánh đi từ 2 hình trước tới lúc chạm
  let dir = { x: s, y: 0 };
  if (P && P.pa) { const a0 = fcWorld(block[Math.max(0, hit - 2)], P.pa, P.ptA), a1 = fcWorld(block[hit], P.pa, P.ptA), d = Math.hypot(a1.x - a0.x, a1.y - a0.y); if (d > 0.5) dir = { x: (a1.x - a0.x) / d, y: (a1.y - a0.y) / d }; }
  const zk = HR_ZONES[bt.hz] && bt.hz !== 'auto' ? bt.hz : hrGuess(block[hit], def, P && P.zone, P && P.a, dir, face === s);
  const Z = HR_ZONES[zk], lv = hrLvOf(bt), LV = HR_LV[lv], amp = LV[1], hold = LV[2], rec = LV[3], out = hrOutOf(bt, lv), comic = lv === 'comic';
  const pk = { h: Z.lead === 'h' ? 1 : 2, t: Z.lead === 'h' ? 2 : 1 }, air = out === 'fly' ? 2 : 0, end = Math.max(pk.h, pk.t) + hold + air;
  const env = (j, p) => (j <= p ? hrSm(j / p) : j <= p + hold + air ? 1 : 1 - hrSm((j - p - hold - air) / rec));
  // bị đẩy: lùi lại / bay ra đi xa hơn; quãng đẩy xong giữa pha hồi, rồi đứng ở chỗ mới
  const push = s * hh * amp * (Z.push + (out === 'back' ? 0.1 : out === 'fly' ? 0.28 : 0)), tp = Math.max(1, end + Math.ceil(rec / 2)), pushAt = j => push * hrSm(j / tp);   // đẩy kéo dài qua nửa pha hồi: không dời chỗ tức thời (K1)
  const hitSide = P && P.zone && /[LR]$/.test(P.zone.role || '') ? P.zone.role.slice(-1) : null;
  const tor = fcRole(def, 'torso') || root, head = fcRole(def, 'head'), feet0 = fcFeet(f0, def);
  const n = Math.min(block.length - hit, 1 + end + rec), info = { frameId: block[hit].id, actorId: def, by: att, zone: zk, lv, out, s, dir, amp, frames: [] };
  for (let j = 0; j < n; j++) {
    const f = block[hit + j]; f.pp = { ...(f.pp || {}) };
    for (const p of parts) { if (base[p.id]) f.pp[p.id] = { ...base[p.id] }; else delete f.pp[p.id]; }
    const eh = env(j, pk.h), et = env(j, pk.t), q = id => ppQ(f, id), add = (p, d) => { if (p) { const r = q(p.id); r.r = (r.r || 0) + d * ppTurnSg(p, ppMats(f.pp), r); } };
    add(tor, s * Z.t * amp * et);
    if (head) add(head, s * Z.h * amp * eh);
    for (const sd of ['L', 'R']) if (Z.arm === 'both' || sd === hitSide || (!hitSide && sd === (face > 0 ? 'L' : 'R'))) add(fcRole(def, 'arm' + sd), s * Z.a * amp * Math.max(eh, et));
    // tay bên trúng văng mạnh hơn ở vai, tay kia theo nhẹ
    const lift = out === 'fly' ? -0.22 * hh * amp * Math.sin(Math.PI * clamp((j - 1) / (end), 0, 1)) : 0;
    // nhấc lên (âm): trên 🏟 sân khấu ghi độ cao H (q.gh) để người không bị co nhỏ như đi ra xa; hạ hông (dương) = dời gốc, chân khoá lại
    const upv = Z.up * hh * amp * et + lift, st = stgHas(f, def) && stgOk(stgOf(f)) ? stgOf(f) : null;
    if (st && upv < 0) { fcShift(f, def, pushAt(j), 0); const v = stgXZH(f, def), k = stgInv(st, v.ft.x, v.ft.y).s || 1; q(def).gh = -upv / k; }
    else fcShift(f, def, pushAt(j), upv);
    if (comic) { const r = q(def), k = j <= 1 ? hrSm(j) : Math.max(0, 1 - (j - 1) / (hold + 2)), w = j <= hold + 1 ? 1 : -0.4; r.sx = (r.sx ?? 1) * (1 + 0.16 * k * w); r.sy = (r.sy ?? 1) * (1 - 0.2 * k * w); }
    // bàn chân: bước theo quãng đẩy; bị hất lên / đang bay (hông nhấc cao) thì để chân rời đất
    if (upv > -0.02 * hh) hrPlant(f, def, hrFeetAt(feet0, j, s, push, end, rec, hh, out === 'fly'), face);   // hất lên / đang bay: bàn chân rời đất theo người
    ppLayerSetKey(f, def, true); f.ver = (f.ver || 0) + 1;
    info.frames.push(f.id);
  }
  // các frame còn lại của đoạn (đoạn dài hơn phản ứng): giữ dáng hồi phục ở chỗ mới
  for (let j = n; hit + j < block.length; j++) { const f = block[hit + j]; f.pp = { ...(f.pp || {}) }; for (const p of parts) { const g = block[hit + n - 1].pp[p.id]; if (g) f.pp[p.id] = { ...g }; } ppLayerSetKey(f, def, true); }
  info.push = push; info.pk = pk;
  return info;
}
