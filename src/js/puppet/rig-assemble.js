/* ===== 🧍 Tự ghép thành người (🦴 Xưởng ghép xương) =====
   For a sheet of body parts drawn apart and upright (head, body, upper arm, forearm + hand, thigh, shin + shoe; often a small
   picture of the whole character next to them): every piece gets its role from its shape and colours, the small whole
   picture is set aside, a missing arm / leg is copied (mirrored) for the other side, and the pieces are put together standing,
   with joints at the shoulder, elbow, hip, knee and neck, the legs behind the body. Everything stays editable (drag a joint
   dot in 🦴 Xương, drag a piece in ✋ Ghép) and it is one workshop undo step. --- */
function raSkin(r, g, b) { return r > 195 && g > 140 && b > 110 && r - g < 70 && r - b > 12 && r - b < 110 && r >= g && g >= b - 6; }
// what a piece looks like: opaque rows, its main colour, skin / odd colours at the bottom (hand / shoe)
function raInfo(p) {
  const c = p.c, w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Int32Array(h).fill(-1), R = new Int32Array(h).fill(-1); let top = -1, bot = -1, n = 0, sk = 0;
  const hist = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (d[i + 3] < 128) continue;
    n++; if (L[y] < 0) L[y] = x; R[y] = x; if (top < 0) top = y; bot = y;
    const r = d[i], g = d[i + 1], b = d[i + 2]; if (raSkin(r, g, b)) sk++;
    if (0.3 * r + 0.59 * g + 0.11 * b < 45) continue;   // outlines
    const k = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5), e = hist.get(k) || [0, 0, 0, 0]; e[0]++; e[1] += r; e[2] += g; e[3] += b; hist.set(k, e);
  }
  const best = [...hist.values()].sort((a, b) => b[0] - a[0])[0] || [1, 128, 128, 128], dom = [best[1] / best[0], best[2] / best[0], best[3] / best[0]];
  const hh = Math.max(1, bot - top + 1), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // bottom 22 %: skin (a hand) or colours far from the main one (a shoe)
  let bs = 0, bo = 0, bn = 0;
  for (let y = Math.round(bot - 0.22 * hh); y <= bot; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (y < 0 || d[i + 3] < 128) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2]; if (0.3 * r + 0.59 * g + 0.11 * b < 45) continue;
    bn++; if (raSkin(r, g, b)) bs++; else if (dist([r, g, b], dom) > 70) bo++;
  }
  const mids = []; for (let y = Math.round(top + 0.3 * hh); y <= bot - 0.3 * hh; y++) if (L[y] >= 0) mids.push(R[y] - L[y] + 1);
  mids.sort((a, b) => a - b);
  const mw = mids.length ? mids[mids.length >> 1] : w;
  return { p, w, h, d, L, R, top, bot, hh, n, dom, skin: sk / Math.max(1, n), bSkin: bs / Math.max(1, bn), bOdd: bo / Math.max(1, bn), mw, has: (col, tol) => { let k = 0, m = 0; for (let i = 0; i < d.length; i += 16) { if (d[i + 3] < 128 || 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2] < 45) continue; m++; if (dist([d[i], d[i + 1], d[i + 2]], col) < tol) k++; } return k / Math.max(1, m); } };
}
// x middle of the opaque pixels in rows y0..y1 of a piece
function raMidX(I, y0, y1) { let s = 0, k = 0; for (let y = Math.max(I.top, Math.round(y0)); y <= Math.min(I.bot, Math.round(y1)); y++) if (I.L[y] >= 0) { s += (I.L[y] + I.R[y]) / 2; k++; } return k ? s / k : I.w / 2; }
// where the joints of a limb piece are (its own pixels): top = the round end's middle, bottom = the same at the other end
function raEnds(I) {
  const r = I.mw / 2, top = { x: raMidX(I, I.top, I.top + 1.2 * r), y: I.top + 0.85 * r }, bot = { x: raMidX(I, I.bot - 1.2 * r, I.bot), y: I.bot - 0.85 * r };
  return { top, bot };
}
// put piece p so its pixel (u, v) lands on the frame point (X, Y); upright, size s
function raPlace(p, u, v, X, Y, s, fl) { p.r = 0; p.s = s; p.fl = !!fl; p.x = X - (fl ? -1 : 1) * s * (u - p.ax); p.y = Y - s * (v - p.ay); }
function raCopy(p, name) {
  const c = makeCanvas(p.c.width, p.c.height); c.getContext('2d').drawImage(p.c, 0, 0);
  const q = { ...p, id: newId(), name, c, parent: null, src: null, alts: null, ao: { x: 0, y: 0 } }; RS.pcs.push(q); return q;
}
function rsAssemble() {
  if (!RS || RS.edit) { toast('Tự ghép chỉ dùng cho nhân vật mới'); return false; }
  const all = RS.pcs.filter(p => !p.fw).map(raInfo).filter(I => I.n > 50);
  if (all.length < 4) { toast('Cần ít nhất đầu, thân, tay, chân (mỗi bộ phận 1 mảnh rời)', 3500); return false; }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // the small picture of the whole character: tall, and has the main colours of most other pieces
  const groups = []; for (const I of all) if (!groups.some(g => dist(g, I.dom) < 30)) groups.push(I.dom);
  let ref = null, refK = Math.max(3, groups.length) - 1;
  for (const I of all) {
    if (I.hh < 2 * I.mw) continue;
    const k = groups.filter(g => I.has(g, 30) > 0.05).length;
    if (k > refK) { refK = k; ref = I; }
  }
  let rest = all.filter(I => I !== ref);
  rest.sort((a, b) => b.n - a.n);
  const two = rest.slice(0, 2).sort((a, b) => b.skin - a.skin), head = two[0], body = two[1];
  rest = rest.slice(2).filter(I => I.hh > 1.3 * I.mw);
  const hand = rest.filter(I => I.bSkin > 0.1), shoe = rest.filter(I => !hand.includes(I) && I.bOdd > 0.22), upper = rest.filter(I => !hand.includes(I) && !shoe.includes(I));
  const armCol = hand.length ? hand[0].dom : body.dom, legCol = shoe.length ? shoe[0].dom : null;
  const upArm = [], upLeg = [];
  for (const I of upper) (legCol && dist(I.dom, legCol) < dist(I.dom, armCol) ? upLeg : upArm).push(I);
  if (!legCol && upArm.length > 2) { upArm.sort((a, b) => b.hh - a.hh); upLeg.push(...upArm.splice(0, 2)); }
  rsPush(); const keep = rsTwinKeep();
  if (ref) RS.pcs = RS.pcs.filter(p => p !== ref.p);
  // the body: shoulders = first row (from the top) at least 80 % of the widest; hips at the bottom
  const B = body, s = B.p.s; let wmax = 0; for (let y = B.top; y <= B.bot; y++) if (B.L[y] >= 0) wmax = Math.max(wmax, B.R[y] - B.L[y]);
  let ysh = B.top; while (ysh < B.bot && !(B.L[ysh] >= 0 && B.R[ysh] - B.L[ysh] >= 0.8 * wmax)) ysh++;
  B.p.r = 0; B.p.fl = false; B.p.parent = null; B.p.role = 'torso'; B.p.name = PP_ROLES.torso;
  const T = (u, v) => mApply(rsA(B.p), u, v), nx = raMidX(B, B.top, B.top + 0.06 * B.hh), bl = B.L[B.bot - 2] >= 0 ? B.L[B.bot - 2] : B.L[B.bot], br = B.R[B.bot - 2] >= 0 ? B.R[B.bot - 2] : B.R[B.bot];
  const link = (q, par, u, v) => { q.parent = par.id; q.jx = u; q.jy = v; };
  // head: chin over the top of the neck
  const H = head, hx = raMidX(H, H.bot - 0.12 * H.hh, H.bot), neck = T(nx, B.top + 0.07 * B.hh);
  raPlace(H.p, hx, H.bot, neck.x, neck.y, s); link(H.p, B.p, hx, H.bot - 0.06 * H.hh); H.p.role = 'head'; H.p.name = PP_ROLES.head;
  // arms + legs: one chain per side; one side missing = a mirrored copy of the other
  const chain = (ups, los, kind) => {
    const by = a => a.sort((x, y) => x.p.x - y.p.x), U = by(ups.slice()), Lo = by(los.slice()), out = { L: null, R: null };
    if (U.length >= 2) { out.L = [U[0], Lo.length >= 2 ? Lo[0] : Lo[0] || null]; out.R = [U[1], Lo.length >= 2 ? Lo[1] : null]; }
    else if (U.length === 1) out.R = [U[0], Lo[0] || null];
    else if (Lo.length) out.R = [null, Lo[0]];
    if (!out.L && out.R) out.L = 'copy';
    return out;
  };
  const putSide = (kind, side, pair, mirror) => {
    const up = pair[0], lo = pair[1], arm = kind === 'arm', roleU = (arm ? 'arm' : 'leg') + side, roleL = (arm ? 'fore' : 'shin') + side, sx = side === 'L' ? -1 : 1;
    const aw = (up || lo).mw;
    let par = B.p, tip = arm ? T(side === 'L' ? B.L[ysh] - 0.05 * aw : B.R[ysh] + 0.05 * aw, ysh + 0.4 * aw)
      : T((side === 'L' ? bl : br) - sx * 0.24 * (br - bl), B.bot - 0.08 * B.hh);
    const place = (I, role) => {
      const p = mirror ? raCopy(I.p, PP_ROLES[role]) : I.p, e = raEnds(I);
      raPlace(p, e.top.x, e.top.y, tip.x, tip.y, s, mirror); link(p, par, e.top.x, e.top.y); p.role = role; p.name = PP_ROLES[role];
      par = p; tip = mApply(rsA(p), e.bot.x, e.bot.y); return p;
    };
    // arms in front of the body, legs behind it; the far side (the mirrored copy, or screen-left) further back;
    // the lower piece under the upper one (elbow, knee)
    const base = (arm ? 200 : -200) + (side === 'L' ? -20 : 0);
    if (up) place(up, roleU).z = base + 2;
    if (lo) place(lo, roleL).z = base + 1;
  };
  const arms = chain(upArm, hand, 'arm'), legs = chain(upLeg, shoe, 'leg');
  for (const [kind, ch] of [['leg', legs], ['arm', arms]]) {
    if (ch.R && ch.R !== 'copy') putSide(kind, 'R', ch.R, false);
    if (ch.L === 'copy') putSide(kind, 'L', ch.R, true);
    else if (ch.L) putSide(kind, 'L', ch.L, false);
  }
  B.p.z = 0; H.p.z = 50; keep();
  [...RS.pcs].sort((a, b) => a.z - b.z).forEach((q, k) => { q.z = k; });
  RS.sel = B.p.id; rsChanged();
  const miss = [!upArm.length && !hand.length && 'tay', !upLeg.length && !shoe.length && 'chân'].filter(Boolean);
  toast(`Đã ghép ${RS.pcs.length} mảnh${ref ? ', bỏ hình mẫu nhỏ' : ''}${arms.L === 'copy' || legs.L === 'copy' ? ', nhân đôi tay/chân còn thiếu' : ''}.${miss.length ? ' Không thấy ' + miss.join(', ') + '.' : ''} Kiểm tra khớp ở 🦴 Xương, thử gập ở 🤸 Thử`, 5500);
  return true;
}

/* --- 🔗 Khớp nhanh theo tên: pieces named with 🏷 Tên nhanh (or given a role) go onto the body by name, each at its own size:
   head on the neck, upper arm at the shoulder → forearm at the elbow → hand at the wrist, thigh at the hip → shin at the knee →
   foot at the ankle ("trái" = screen left, like 🧍 Tự ghép). A missing middle piece is skipped (a hand with no forearm goes on
   the upper arm, or on the shoulder). Pieces with other names stay where they are. One workshop undo step. --- */
const RA_SLOTS = { torso: ['Thân'], head: ['Đầu'], armL: ['Tay trái (trên)', 'Tay trái'], foreL: ['Cẳng tay trái'], handL: ['Bàn tay trái'],
  armR: ['Tay phải (trên)', 'Tay phải'], foreR: ['Cẳng tay phải'], handR: ['Bàn tay phải'], legL: ['Đùi trái', 'Chân trái (đùi)'], shinL: ['Ống chân trái'], footL: ['Bàn chân trái'],
  legR: ['Đùi phải', 'Chân phải (đùi)'], shinR: ['Ống chân phải'], footR: ['Bàn chân phải'] };
function raSlotsOf(pcs) {   // slot → piece: the name first, then the role
  const norm = t => (t || '').trim().toLowerCase(), out = {};
  for (const [k, names] of Object.entries(RA_SLOTS)) {
    const ns = names.map(norm), p = pcs.find(q => ns.includes(norm(q.name))) || (PP_ROLES[k] && pcs.find(q => q.role === k && !Object.values(out).includes(q)));
    if (p && !Object.values(out).includes(p)) out[k] = p;
  }
  return out;
}
function rsQuickJoin() {
  if (!RS) return false;
  const sl = raSlotsOf(RS.pcs);
  if (!sl.torso) { toast('Chưa có mảnh tên "Thân". Chọn mảnh thân rồi chạm 🏷 Thân ở Tên nhanh', 3500); return false; }
  if (RS.edit && sl.torso.id !== RS.edit) { toast('Nhân vật đang sửa: "Thân" phải là mảnh gốc (★)', 3500); return false; }
  if (Object.keys(sl).length < 2) { toast('Đặt tên cho tay, chân, đầu bằng 🏷 Tên nhanh trước', 3500); return false; }
  rsPush(); const keep = rsTwinKeep();
  const B = raInfo(sl.torso), bp = sl.torso; let wmax = 0;
  for (let y = B.top; y <= B.bot; y++) if (B.L[y] >= 0) wmax = Math.max(wmax, B.R[y] - B.L[y]);
  let ysh = B.top; while (ysh < B.bot && !(B.L[ysh] >= 0 && B.R[ysh] - B.L[ysh] >= 0.8 * wmax)) ysh++;
  bp.r = 0; bp.fl = false; bp.parent = RS.edit && bp.id !== RS.edit ? RS.edit : null; bp.role = 'torso';
  const T = (u, v) => mApply(rsA(bp), u, v), link = (q, par, u, v) => { q.parent = par.id; q.jx = u; q.jy = v; };
  const bl = B.L[B.bot - 2] >= 0 ? B.L[B.bot - 2] : B.L[B.bot], br = B.R[B.bot - 2] >= 0 ? B.R[B.bot - 2] : B.R[B.bot];
  // a hand / foot: joint in the middle of its top rows
  const capEnd = I => ({ x: raMidX(I, I.top, I.top + 0.18 * I.hh), y: I.top + 0.1 * I.hh });
  let n = 1;
  if (sl.head) {
    const H = raInfo(sl.head), hx = raMidX(H, H.bot - 0.12 * H.hh, H.bot), neck = T(raMidX(B, B.top, B.top + 0.06 * B.hh), B.top + 0.07 * B.hh);
    raPlace(sl.head, hx, H.bot, neck.x, neck.y, sl.head.s); link(sl.head, bp, hx, H.bot - 0.06 * H.hh); sl.head.role = 'head'; sl.head.z = 50; n++;
  }
  for (const [kind, side] of [['leg', 'L'], ['leg', 'R'], ['arm', 'L'], ['arm', 'R']]) {
    const arm = kind === 'arm', keys = arm ? ['arm' + side, 'fore' + side, 'hand' + side] : ['leg' + side, 'shin' + side, 'foot' + side];
    const chain = keys.map(k => [k, sl[k]]).filter(x => x[1]); if (!chain.length) continue;
    const first = raInfo(chain[0][1]), aw = first.mw, sx = side === 'L' ? -1 : 1;
    let par = bp, tip = arm ? T(side === 'L' ? B.L[ysh] - 0.05 * aw : B.R[ysh] + 0.05 * aw, ysh + 0.4 * aw)
      : T((side === 'L' ? bl : br) - sx * 0.24 * (br - bl), B.bot - 0.08 * B.hh);
    const base = (arm ? 200 : -200) + (side === 'L' ? -20 : 0);
    chain.forEach(([k, p], j) => {
      const I = j ? raInfo(p) : first, end = /^(hand|foot)/.test(k), e = end ? { top: capEnd(I), bot: capEnd(I) } : raEnds(I);
      raPlace(p, e.top.x, e.top.y, tip.x, tip.y, p.s); link(p, par, e.top.x, e.top.y);
      if (PP_ROLES[k] && !RS.pcs.some(o => o !== p && o.role === k)) p.role = k;
      p.z = base + (end ? 3 : j ? 1 : 2); par = p; tip = mApply(rsA(p), e.bot.x, e.bot.y); n++;
    });
  }
  bp.z = 0; keep();
  [...RS.pcs].sort((a, b) => a.z - b.z).forEach((q, k) => { q.z = k; });
  RS.sel = bp.id; rsChanged();
  const left = RS.pcs.filter(p => !p.fw && !Object.values(sl).includes(p)).length;
  toast(`Đã khớp ${n} mảnh vào thân.${left ? ` ${left} mảnh chưa có tên nên để nguyên.` : ''} Kéo chấm khớp ở 🦴 Xương nếu lệch, thử gập ở 🤸 Thử`, 5000);
  return true;
}
