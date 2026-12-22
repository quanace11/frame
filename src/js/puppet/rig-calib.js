/* ===== 📐 Hiệu chuẩn nhân vật đa góc (R2.5, docs/rig-r25.md): dữ liệu, hệ toạ độ nhân vật chuẩn, đo mốc giải phẫu, góc xoay, điểm cầm =====
   Mỗi góc của 1 nhân vật (mảnh gốc có p.vw) có ảnh, cỡ, khớp, dáng nghỉ riêng. R2.5 KHÔNG sửa những thứ đó: chỉ thêm trên mảnh gốc
     p.rc = { v: 1, ref?: 1 (góc này là góc chuẩn của nhóm), h?: chiều cao tham chiếu đặt tay (px, chỉ ở góc chuẩn),
              s: hệ số cỡ (1 số, đều 2 chiều) | null, o: {x, y} điểm của hình trùng gốc toạ độ nhân vật | null, d: {x, y} lệch thêm đặt tay,
              marks: { skullTop?: {partId, x, y}, ground?: {partId, x, y} },   // mốc đặt tay, hệ hình gốc của mảnh như p.rj
              feet: { L?, R? } ∈ RC_FEET, stand?: 'L' | 'R' | 'both',
              dir: { elbowL…, kneeL… : -1 | 0 | 1, footL… : độ },
              grip: { L?, R?: { a hướng cầm, p hướng lòng bàn tay, w bù cổ tay, o bù hướng vũ khí } } }   // độ, hệ hình gốc của mảnh tay
   Object mới mỗi lần đổi (undo tự động giữ bản cũ). Điểm chạm đất, cầm, tâm hông… dùng lại điểm neo R2 (p.rj.anchors), không lưu 2 lần.
   3 hệ toạ độ:
   - HÌNH GỐC (local): pixel của góc đó, cùng hệ px / py / tip của mảnh, lúc mảnh chưa xoay.
   - NGHỈ (rest): hình gốc sau tư thế nghỉ R2 (rcPose). Chưa đặt tư thế nghỉ thì trùng hình gốc.
   - NHÂN VẬT (char): gốc = tâm nhân vật trên mặt đất, x sang phải hình, y xuống dưới (đầu có y âm), đơn vị = pixel của góc chuẩn.
     rcMat = T(d)·S(s)·T(−o): 1 phép tính lại từ số đã lưu, không nhân dồn nên không tích luỹ sai số.
   Hình lật ngang (fl): đổi dấu x trong hệ nhân vật.
   cal = bản nháp chưa ghi của 1 góc; cal.map = mapping R2 nháp đi kèm (rcWrite ghi cả hai trong 1 bước). drafts = Map(rootId → cal).
   rig-calib-ui.js = bảng 📐 · rig-cal-turn.js = 🔄 xoay 360° · rig-cal-report.js = báo cáo · rig-calib-api.js = API. */
const RC_FEET = { stand: 'Đang trụ', step: 'Đang bước', lift: 'Đang nhấc', hidden: 'Bị che', none: 'Không có mảnh riêng' };
const RC_WEAPONS = { bar: '▬ Thanh thẳng', sword: '🗡 Kiếm', saber: '🔪 Đao', staff: '🥢 Gậy', fan: '🪭 Quạt' };
const rcNum = v => typeof v === 'number' && Number.isFinite(v);
const rcXY = o => (rjObj(o) && rcNum(o.x) && rcNum(o.y) ? { x: o.x, y: o.y } : null);

/* --- góc xoay --- */
// về (−180, 180]: 754.57 → 34.57
function rcAngleNorm(d) { if (!rcNum(d)) return 0; let v = d % 360; if (v > 180) v -= 360; else if (v <= -180) v += 360; return v === 0 ? 0 : v; }
// đường ngắn nhất từ a tới b, trong (−180, 180]
const rcAngleDiff = (a, b) => rcAngleNorm(rcAngleNorm(b) - rcAngleNorm(a));
// tách hướng cơ sở và số vòng: deg = base + 360 · turns
function rcAngleSplit(deg) { const base = rcAngleNorm(deg); return { deg, base, turns: Math.round((deg - base) / 360) }; }
const rcFrameR = (i, id) => { const q = S.frames[i].pp && S.frames[i].pp[id]; return rcNum(q && q.r) ? q.r : 0; };
// góc bất thường của 1 góc hình: [{partId, name, where: 'rest' | 'frames', deg, base, turns, frames?: [chỉ số], fixable}]. Vòng xoay có chủ đích
// (góc của mảnh thật sự quay ≥ 300° qua các frame: đá xoay, lộn người, xoay kiếm) không bị coi là bất thường, chỉ ghi spin: true
function rcAngleIssues(root, cal) {
  const out = [], rest = rcMap(root, cal).rest, P = (rest && rest.pose) || {}, all = S.frames.map((f, i) => i);
  for (const p of lyrParts(root.id)) {
    const r = P[p.id] && P[p.id].r; if (rcNum(r) && Math.abs(r) > 360) out.push({ partId: p.id, name: rkName(p), where: 'rest', ...rcAngleSplit(r), fixable: true });
    const on = all.filter(i => vwOn(S.frames[i], root) || rcFrameR(i, p.id));   // góc đang ẩn mà còn dáng cất trong frame (vd. vừa thêm từ Kho) cũng tính
    const v = on.map(i => rcFrameR(i, p.id)), big = on.filter((_, j) => Math.abs(v[j]) > 360); if (!big.length) continue;
    const spin = v.reduce((m, a) => Math.max(m, a), -Infinity) - v.reduce((m, a) => Math.min(m, a), Infinity) >= 300, a = v[on.indexOf(big[0])], s = rcAngleSplit(a), n = Math.trunc(a / 360);
    out.push({ partId: p.id, name: rkName(p), where: 'frames', ...s, frames: big, ...(spin ? { spin: true } : {}), fixable: !spin && n !== 0 && v.every(x => Math.abs(x - 360 * s.turns) <= 360) });
  }
  return out;
}
// tư thế nghỉ với góc đã đưa về hướng cơ sở (hình y nguyên). Trả mapping mới; keyframe trên timeline không đụng tới
function rcRestFixed(map) {
  if (!map.rest) return map; const m = rjCopy(map); for (const q of Object.values(m.rest.pose || {})) if (rcNum(q.r) && Math.abs(q.r) > 360) q.r = rjR(rcAngleNorm(q.r));
  for (const q of Object.values(m.rest.parts || {})) if (rcNum(q.rotation) && Math.abs(q.rotation) > 360) q.rotation = rjR(rcAngleNorm(q.rotation)); return m;
}
// bỏ vòng thừa ở MỌI frame có góc này, cùng một số vòng cho 1 mảnh nên hình từng frame và chuyển động ở giữa y nguyên. Chỉ chạy khi người dùng bấm. 1 bước undo
async function rcFixFrames(root) {
  const todo = rcAngleIssues(root).filter(q => q.where === 'frames' && q.fixable); if (!todo.length) return 0;
  await ppSnapStep(() => {
    for (const f of S.frames) {
      if (!f.pp) continue; const vis = vwOn(f, root), now = todo.filter(q => vis || ((f.pp[q.partId] || {}).r)); if (!now.length) continue; const rq = f.pp[root.id], own = rq && rq.vm && rq.vm === vwSig(f, root.id), pp = { ...f.pp };
      for (const q of now) pp[q.partId] = { ...(pp[q.partId] || {}), r: rjR(((pp[q.partId] || {}).r || 0) - 360 * q.turns) };
      f.pp = pp; if (own) f.pp[root.id] = { ...f.pp[root.id], vm: vwSig(f, root.id) }; f.ver++; markEdited(f);
    }
  });
  return todo.length;
}

/* --- đọc --- */
// hiệu chuẩn đã lưu của 1 góc, luôn đủ các ngăn, là bản sao. Số hỏng thành null (coi như chưa hiệu chuẩn), không làm sập app
function rcOf(root) {
  const e = { v: 1, s: null, o: null, d: { x: 0, y: 0 }, marks: {}, feet: {}, dir: {}, grip: {} }, c = root && rjCopy(root.rc); if (!rjObj(c)) return e;
  const mark = b => (rjObj(b) && rcXY(b) ? { partId: b.partId || null, x: b.x, y: b.y } : null), out = { ...e, s: rcNum(c.s) && c.s > 1e-4 && c.s < 1e4 ? c.s : null, o: rcXY(c.o), d: rcXY(c.d) || e.d };
  if (c.ref) out.ref = 1; if (rcNum(c.h) && c.h > 1) out.h = c.h;
  for (const k of ['skullTop', 'ground']) { const b = rjObj(c.marks) && mark(c.marks[k]); if (b && b.partId && ppPart(b.partId)) out.marks[k] = b; }   // mốc trên mảnh đã xoá: bỏ, app đo lại
  for (const s of ['L', 'R']) { const f = rjObj(c.feet) && c.feet[s]; if (typeof f === 'string' && rjHas(RC_FEET, f)) out.feet[s] = f; const g = rjObj(c.grip) && c.grip[s]; if (rjObj(g)) out.grip[s] = Object.fromEntries(['a', 'p', 'w', 'o'].filter(k => rcNum(g[k])).map(k => [k, g[k]])); }
  if (['L', 'R', 'both'].includes(c.stand)) out.stand = c.stand;
  if (rjObj(c.dir)) for (const [k, v] of Object.entries(c.dir)) if (/^(elbow|knee|foot)[LR]$/.test(k) && rcNum(v)) out.dir[k] = v;
  return out;
}
const rcCal = (root, drafts) => (drafts && drafts.get(root.id)) || rcOf(root);
const rcDone = cal => !!(cal && rcNum(cal.s) && cal.s > 0 && cal.o);
const rcBlank = c => !c || (!rcDone(c) && !c.ref && !c.h && !c.stand && ![c.marks, c.feet, c.dir, c.grip].some(o => o && Object.keys(o).length) && !(c.d && (c.d.x || c.d.y)));
// mapping R2 dùng để đo: nháp → đã lưu → đề xuất tự nhận diện (không ghi)
function rcMap(root, cal) { return (cal && cal.map) || r3Map(root, false).map; }
const rcGuessed = (root, cal) => rjBlank((cal && cal.map) || rjOf(root));
const rcPose = (root, cal) => { const R = rcMap(root, cal).rest; return (R && R.pose) || {}; };
// góc chuẩn: đánh dấu ref; thiếu (dự án cũ, góc chuẩn bị gỡ) thì chếch trước → chính diện → góc đầu tiên
function rcRefRoot(group, drafts) {
  const by = k => group.find(r => r.vw && r.vw.k === k); return group.find(r => rcCal(r, drafts).ref) || by('q34R') || by('q34L') || by('front') || group[0] || null;
}
function rcRef(group, drafts) {
  const root = rcRefRoot(group, drafts); if (!root) return null; const cal = rcCal(root, drafts), m = rcMeasure(root, cal);
  return { root, height: cal.h || m.height, manual: !!cal.h, measured: m.height, set: !!cal.ref };
}

// đổi đơn vị của hệ nhân vật: nhân cỡ + độ lệch của MỌI góc cùng 1 số nên các góc vẫn khớp nhau
function rcRescale(group, D, k) { if (!(rcNum(k) && k > 0) || k === 1) return; for (const r of group) { const c = rcCal(r, D); if (rcDone(c)) D.set(r.id, { ...c, s: c.s * k, d: { x: c.d.x * k, y: c.d.y * k } }); } }
// chọn góc chuẩn khác trong bản nháp D: đơn vị thành pixel của góc mới
function rcSetRef(group, D, id) {
  const old = rcRefRoot(group, D), to = group.find(r => r.id === id); if (!to) return; const c = rcCal(to, D);
  for (const r of group) { const q = { ...rcCal(r, D) }; if (r === to) q.ref = 1; else delete q.ref; if (old !== to) delete q.h; if (r === to || JSON.stringify(q) !== JSON.stringify(rcCal(r, D))) D.set(r.id, q); }
  if (old !== to && rcDone(c)) rcRescale(group, D, 1 / c.s);
}
// đặt chiều cao tham chiếu (null = theo số đo)
function rcSetHeight(group, D, h) { const R = rcRef(group, D); if (!R) return; const to = h || R.measured, c = { ...rcCal(R.root, D), ref: 1 }; if (h) c.h = h; else delete c.h; D.set(R.root.id, c); if (R.height && to) rcRescale(group, D, to / R.height); }

/* --- đo mốc giải phẫu, trong hệ NGHỈ --- */
const RC_SKULL = new WeakMap();
// đỉnh sọ trên hình của mảnh đầu: tóc búi, mũ nhọn, trâm nhô lên trên hộp sọ không được tính. Hộp sọ coi như elip: từ hàng rộng nhất đi lên, bề
// ngang giảm theo sqrt(1 − (y/b)²), nên mỗi hàng gần chỗ rộng cho 1 số b. Phần hình cao hơn b mà hẹp = tóc búi. {x, y, trimmed} theo hình gốc
// đỉnh của elip khớp nhất với bề ngang các hàng y0…y1 (bình phương tối thiểu trên w² = A + B·y + C·y²), bỏ dần hàng lệch nhiều (lọn tóc, dây buộc). null = không giống elip
function rcOvalTop(w, y0, y1) {
  let R = []; for (let y = y0; y <= y1; y++) R.push([(y - y0) / Math.max(1, y1 - y0), w[y] * w[y]]); let c = null;
  for (let pass = 0; pass < 4 && R.length > 5; pass++) {
    const s = [0, 0, 0, 0, 0], t = [0, 0, 0]; for (const [x, v] of R) { let q = 1; for (let i = 0; i < 5; i++) { s[i] += q; if (i < 3) t[i] += q * v; q *= x; } }
    const det = (a, b, d) => a[0] * (b[1] * d[2] - b[2] * d[1]) - b[0] * (a[1] * d[2] - a[2] * d[1]) + d[0] * (a[1] * b[2] - a[2] * b[1]), a = [s[0], s[1], s[2]], b = [s[1], s[2], s[3]], d = [s[2], s[3], s[4]], D = det(a, b, d); if (Math.abs(D) < 1e-9) return null;
    c = [det(t, b, d) / D, det(a, t, d) / D, det(a, b, t) / D]; const f = c, off = q => Math.abs(f[0] + f[1] * q[0] + f[2] * q[0] * q[0] - q[1]), lim = R.map(off).sort((m, n) => m - n)[Math.floor(R.length * 0.75)] * 1.5 + 1e-6; R = R.filter(q => off(q) <= lim);
  }
  if (!c || c[2] >= 0) return null; const k = c[1] * c[1] - 4 * c[2] * c[0]; return k <= 0 ? null : y0 + (-c[1] + Math.sqrt(k)) / (2 * c[2]) * Math.max(1, y1 - y0);
}
function rcSkullTop(p) {
  if (!p || !p.c || !p.c.width) return null; const hit = RC_SKULL.get(p.c); if (hit && hit.ox === p.ox && hit.oy === p.oy && hit.py === p.py) return hit.v;
  const a = ppAlphaH(p), w = p.c.width, h = p.c.height, W1 = [], C = []; for (let y = 0; y < h; y++) { let n = 0, x0 = w, x1 = -1; for (let x = 0; x < w; x++) if (a[y * w + x] > 60) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; } W1.push(n); C.push((x0 + x1) / 2); }
  let v = null; const top = W1.findIndex(n => n > 0), low = clamp(Math.round(p.py - p.oy), top + 2, h - 1);
  if (top >= 0) {
    // hàng rộng nhất ở nửa trên cổ (tóc dài xoã dưới cằm không tính); lấy hàng cao nhất trong các hàng rộng gần bằng nhau
    let best = 0; for (let y = top; y <= low; y++) best = Math.max(best, W1[y]); let at = top; while (at < low && W1[at] < 0.985 * best) at++;
    const bs = [], bs2 = []; for (let y = at - 1; y > top; y--) { const k = W1[y] / best; if (k < 0.6) break; if (k <= 0.96) { bs.push((at - y) / Math.sqrt(1 - k * k)); bs2.push((at - y) / (Math.sqrt(1 - k * k) - 0.1726)); } }
    bs.sort((m, n) => m - n); const b = bs.length > 2 ? bs[bs.length >> 1] : at - top, dist = at - top, TC = 0.1726,   // hàng đầu tiên rộng 98,5% nằm trên tâm elip 0,1726·b: tính lại b từ tâm thật để đầu tròn không búi không bị cắt nhầm
      ds = bs.length > 2 ? bs2.sort((m, n) => m - n)[bs2.length >> 1] : 0, cut = ds > 0 && ds < 0.88 * (dist + TC * ds) && W1.slice(top, Math.max(top + 1, Math.round(at - b))).every(n => n < 0.72 * best);
    let y0 = at - b; if (cut) { let up = at; while (up > top && W1[up - 1] >= 0.6 * best) up--; let dn = at; while (dn < low && W1[dn + 1] >= 0.985 * best) dn++; const e = rcOvalTop(W1, up, dn); if (e !== null && Math.abs(e - (at - ds * (1 - TC))) < 0.3 * ds && e >= top) y0 = e; }
    v = { x: p.ox + C[at], y: p.oy + (cut ? y0 : top), trimmed: cut };
  }
  RC_SKULL.set(p.c, { ox: p.ox, oy: p.oy, py: p.py, v }); return v;
}
const rcMid = (a, b) => (a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a || b || null);
/* các mốc của 1 góc (hệ nghỉ), null = thiếu dữ liệu, không đoán bừa:
   {skullTop, headCenter, neck, shoulder, hip, knee, ankle, groundL, groundR, ground, center, pelvis, root, height, feet: {L, R}, source: {mốc: manual | auto | estimated}} */
function rcMeasure(root, cal) {
  cal = cal || rcOf(root); const map = rcMap(root, cal), M = ppMats((map.rest && map.rest.pose) || {}), src = {}, out = { source: src };
  const at = (b, key) => { const q = b && rjAt(b, M); if (q && key) src[key] = b.type === 'hidden' ? 'estimated' : b.source === 'manual' ? 'manual' : 'auto'; return q; };
  const J = id => (rjHas(map.joints, id) ? map.joints[id] : null), A = id => (rjHas(map.anchors, id) ? map.anchors[id] : null);
  const pair = id => { const q = rcMid(at(J(id + 'L'), id), at(J(id + 'R'), id)), both = [J(id + 'L'), J(id + 'R')].filter(Boolean); if (q && both.some(b => b.source !== 'manual')) src[id] = both.some(b => b.type === 'hidden') ? 'estimated' : 'auto'; return q; };
  const mark = k => { const b = cal.marks && cal.marks[k], p = b && ppPart(b.partId); return p && M[p.id] ? mApply(M[p.id], b.x, b.y) : null; };
  out.headCenter = at(A('headCenter'), 'headCenter') || at(J('head'), 'headCenter'); out.neck = at(J('neck'), 'neck') || at(J('head'), 'neck'); out.shoulder = pair('shoulder') || at(J('chest'), 'shoulder'); out.hip = pair('hip') || at(J('pelvis'), 'hip'); out.knee = pair('knee'); out.ankle = pair('ankle');
  out.pelvis = at(A('pelvisCenter'), 'pelvis') || at(J('pelvis'), 'pelvis') || out.hip; out.root = at(A('rootOrigin'), 'root') || at(J('root'), 'root');
  out.skullTop = mark('skullTop'); if (out.skullTop) src.skullTop = 'manual';
  else { const hb = J('head') || A('headCenter'), p = hb && ppPart(hb.partId), t = p && (ppCharOf(p) || p.id) === root.id && p !== root && rcSkullTop(p); if (t) { out.skullTop = mApply(M[p.id], t.x, t.y); src.skullTop = 'auto'; out.bun = t.trimmed; } }
  // bàn chân: điểm neo chạm đất + trạng thái. Chưa chọn thì suy ra từ hình: không có khớp / mảnh → không có; bị che → bị che; cao hơn chân kia → đang bước
  const feet = {}; for (const s of ['L', 'R']) out['ground' + s] = at(A('ground' + s), 'ground' + s);
  const lowY = Math.max(...['L', 'R'].map(s => (out['ground' + s] ? out['ground' + s].y : -Infinity))), top = out.skullTop || out.neck, tall = top && lowY > -Infinity ? lowY - top.y : 0;
  for (const s of ['L', 'R']) { const g = out['ground' + s], j = J('foot' + s) || J('ankle' + s); feet[s] = cal.feet[s] || (!g ? (j && j.type === 'hidden' ? 'hidden' : 'none') : j && j.type === 'hidden' ? 'hidden' : lowY - g.y > 0.06 * tall ? 'step' : 'stand'); }
  out.feet = feet; let on = ['L', 'R'].filter(s => out['ground' + s] && (cal.stand && cal.stand !== 'both' ? cal.stand === s : feet[s] === 'stand'));
  if (!on.length) on = ['L', 'R'].filter(s => out['ground' + s] && feet[s] === 'step');   // không chân nào trụ hẳn: chân đang bước. Đang nhấc / bị che thì không tính
  const g = on.map(s => out['ground' + s]), hand = mark('ground'); out.standing = on;
  out.ground = hand || (g.length ? { x: g.reduce((n, q) => n + q.x, 0) / g.length, y: Math.max(...g.map(q => q.y)) } : null); if (out.ground) src.ground = hand ? 'manual' : on.every(s => src['ground' + s] === 'manual') ? 'manual' : 'auto';
  out.center = src.root === 'manual' && A('rootOrigin') && A('rootOrigin').source === 'manual' ? out.root : out.pelvis || out.ground;
  out.height = out.skullTop && out.ground && out.ground.y - out.skullTop.y > 1 ? out.ground.y - out.skullTop.y : null;
  return out;
}
const RC_MARKS = { skullTop: 'Đỉnh đầu (sọ)', headCenter: 'Tâm đầu', neck: 'Cổ', shoulder: 'Vai', hip: 'Hông', knee: 'Đầu gối', ankle: 'Mắt cá chân', ground: 'Mặt đất' };

/* --- phép biến đổi --- */
// hệ nghỉ → hệ nhân vật; null = góc này chưa hiệu chuẩn. fl = nhìn qua hình lật ngang
function rcMat(root, cal, fl) { cal = cal || rcOf(root); if (!rcDone(cal)) return null; const M = mMul(mMul(mT(cal.d.x, cal.d.y), mS(cal.s, cal.s)), mT(-cal.o.x, -cal.o.y)); return fl ? mMul(mS(-1, 1), M) : M; }
// nghịch đảo có kiểm tra: ma trận suy biến hoặc có số hỏng → null (mInv của app trả số vô nghĩa)
function rcInv(M) { if (!M || !M.every(rcNum)) return null; const d = M[0] * M[3] - M[1] * M[2]; return Math.abs(d) < 1e-9 ? null : mInv(M); }
// chỗ app đang đặt góc này khi đổi góc (R1: cùng chiều cao CẢ KHUNG HÌNH, giữa 2 bàn chân trên đáy khung): hình "trước khi hiệu chuẩn"
function rcMatBefore(root, group, fl, drafts) {
  const ref = rcRefRoot(group, drafts), b = vwStand({ pp: {} }, root.id) || { x: root.px, y: root.py }, s = vwRestH(ref.id) / Math.max(1, vwRestH(root.id)), M = mMul(mS(s, s), mT(-b.x, -b.y));
  return fl ? mMul(mS(-1, 1), M) : M;
}
const rcRestMats = (root, cal) => ppMats(rcPose(root, cal));
// điểm trong hệ hình gốc của 1 mảnh ↔ hệ nhân vật
function rcLocalToChar(root, partId, pt, cal, fl) { const T = rcMat(root, cal, fl), m = T && rcRestMats(root, cal)[partId]; return m ? mApply(mMul(T, m), pt.x, pt.y) : null; }
function rcCharToLocal(root, partId, pt, cal, fl) { const T = rcMat(root, cal, fl), m = T && rcRestMats(root, cal)[partId], I = m && rcInv(mMul(T, m)); return I ? mApply(I, pt.x, pt.y) : null; }
// hệ nhân vật → khung hình W×H ở frame f: theo dời, xoay, cỡ, lật, đường đi, sân khấu của cả người (chưa có camera)
function rcWorldMat(root, f, cal, fl) { const T = rcInv(rcMat(root, cal, fl)), A = T && rcInv(rcRestMats(root, cal)[root.id]), F = rjFrameMats(f)[root.id], M = A && F ? mMul(mMul(F, A), T) : null; return rcInv(M) ? M : null; }
function rcCharToWorld(root, pt, f, cal, fl) { const M = rcWorldMat(root, f, cal, fl); return M ? mApply(M, pt.x, pt.y) : null; }
function rcWorldToChar(root, pt, f, cal, fl) { const M = rcWorldMat(root, f, cal, fl); return M ? mApply(mInv(M), pt.x, pt.y) : null; }

/* --- tự căn: chỉ tính, không ghi --- */
// hệ số cỡ của góc có mốc m để bằng góc chuẩn R (cao đích H). Ưu tiên đỉnh sọ → mặt đất; nếu lệch hẳn so với vai / hông → đất mà cả 2 đỉnh sọ đều do app đoán thì tin thân người
function rcScaleFor(m, R, H) {
  if (!m.ground || !R.ground || !H) return null; const kr = R.height ? H / R.height : 1, span = q => ['shoulder', 'hip'].filter(k => m[k] && R[k] && m.ground.y - m[k].y > 4 && R.ground.y - R[k].y > 4).map(k => (R.ground.y - R[k].y) / (m.ground.y - m[k].y) * kr * q), B = span(1), body = B.length ? B.reduce((a, b) => a + b, 0) / B.length : null, skull = m.height && R.height ? H / m.height : null;
  const gap = skull && body ? skull / body - 1 : null, sure = m.source.skullTop === 'manual' || R.source.skullTop === 'manual';
  if (skull && (sure || gap === null || Math.abs(gap) <= 0.05)) return { s: skull, method: 'skull', gap };
  return body ? { s: body, method: 'body', gap } : skull ? { s: skull, method: 'skull', gap } : null;
}
/* đề xuất cho cả nhóm. opt: {drafts, ref: rootId góc chuẩn, only: ['height', 'ground', 'center'], roots: [rootId]}.
   Trả {drafts: Map mới, ref, height, items: [{rootId, kind, s, method, gap, missing: [mốc thiếu]}]}. Góc thiếu mốc thì giữ như cũ và ghi vào missing */
function rcAuto(group, opt = {}) {
  const D = new Map(opt.drafts || []), only = opt.only || ['height', 'ground', 'center'], items = [], get = r => ({ ...rcCal(r, D) });
  if (opt.ref) rcSetRef(group, D, opt.ref);
  const ref = rcRef(group, D), RM = rcMeasure(ref.root, get(ref.root)), H = ref.height;
  for (const r of group) {
    if (opt.roots && !opt.roots.includes(r.id)) continue; const c = get(r), m = rcMeasure(r, c), missing = [], sc = r === ref.root ? (H && RM.height ? { s: H / RM.height, method: 'reference', gap: 0 } : RM.ground ? { s: 1, method: 'reference', gap: null } : null) : rcScaleFor(m, RM, H || (RM.ground && RM.shoulder ? 1 : null));
    if (!m.skullTop) missing.push('skullTop'); if (!m.ground) missing.push('ground'); if (!m.center) missing.push('center');
    const s0 = only.includes('height') || !c.s ? sc && sc.s : c.s, o = { ...(c.o || {}) }; if (m.ground && (only.includes('ground') || !rcNum(o.y))) o.y = m.ground.y; if (m.center && (only.includes('center') || !rcNum(o.x))) o.x = m.center.x;
    if (!s0) missing.push('scale'); items.push({ rootId: r.id, kind: r.vw.k, s: s0 || null, method: sc ? sc.method : null, gap: sc ? sc.gap : null, missing });
    if (!s0 || !rcNum(o.x) || !rcNum(o.y)) continue;
    c.s = s0; c.o = { x: o.x, y: o.y }; c.d = { x: only.includes('center') ? 0 : c.d.x, y: only.includes('ground') ? 0 : c.d.y }; if (r === ref.root) c.ref = 1; D.set(r.id, c);
  }
  return { drafts: D, ref: ref.root.id, height: H, items };
}

/* --- hướng xương lúc nghỉ, phía gập, điểm cầm --- */
const RC_LIMB = [['elbow', 'shoulder', 'wrist'], ['knee', 'hip', 'ankle']];
// khớp + xương của góc trong hệ nhân vật; chưa hiệu chuẩn → null. bones: {length (px hình), lengthChar, angle (độ, hệ nghỉ), limits}; bend: −1 / 1 = dấu của (đoạn trên × đoạn dưới), 0 = chưa rõ
function rcSkeleton(root, cal, fl) {
  cal = cal || rcOf(root); const T = rcMat(root, cal, fl); if (!T) return null; const raw = rcMap(root, cal), map = rjMirrored(raw, fl), M = rcRestMats(root, cal), rest = {}, joints = {}, bones = {}, anchors = {}, bend = {}, dir = {};
  for (const j of RJ_JOINTS) { const b = rjHas(map.joints, j.id) && map.joints[j.id], w = b && rjAt(b, M); if (w) { rest[j.id] = w; joints[j.id] = { ...mApply(T, w.x, w.y), partId: b.partId, estimated: b.type === 'hidden' }; } }
  for (const [id, b] of Object.entries(map.anchors)) { const w = rjAt(b, M); if (w) anchors[id] = mApply(T, w.x, w.y); }
  for (const b of RJ_BONES) { const a = rest[b.from], c = rest[b.to]; if (!a || !c) continue; const l = Math.hypot(c.x - a.x, c.y - a.y), A = joints[b.from], C = joints[b.to], p = map.bones[b.id] && ppPart(map.bones[b.id].partId); bones[b.id] = { length: l, lengthChar: l * cal.s, angle: Math.atan2(C.y - A.y, C.x - A.x) / DEG, limits: p && Array.isArray(p.al) ? [...p.al] : null }; }
  const own = (id, src) => cal.dir[fl && raw.mirrorSwap ? rjFlipId(src) : src], sign = fl ? -1 : 1, face = Math.sin((vwAngleOf(root.vw && root.vw.k) || 0) * DEG) * sign;
  for (const [mid, up, low] of RC_LIMB) for (const s of ['L', 'R']) {
    const id = mid + s, h = own(id, id), a = joints[up + s], b = joints[id], c = joints[low + s]; if (rcNum(h)) { bend[id] = { sign: Math.sign(h) * sign || 0, source: 'manual' }; continue; } if (!b) continue;
    const x = a && c ? ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)) / Math.max(1e-6, Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y)) : 0;
    bend[id] = Math.abs(x) > 0.08 ? { sign: Math.sign(x), source: 'measured' } : Math.abs(face) > 0.3 ? { sign: Math.sign(face) * (mid === 'elbow' ? -1 : 1), source: 'view' } : { sign: 0, source: 'unknown' };   // gần thẳng: theo hướng mặt (khuỷu gập ra trước, gối gập ra sau)
  }
  for (const s of ['L', 'R']) { const h = own('foot' + s, 'foot' + s), a = joints['ankle' + s], b = joints['foot' + s]; dir['foot' + s] = rcNum(h) ? { angle: rcAngleNorm(fl ? 180 - h : h), source: 'manual' } : a && b && Math.hypot(b.x - a.x, b.y - a.y) > 1 ? { angle: Math.atan2(b.y - a.y, b.x - a.x) / DEG, source: 'measured' } : null; }
  const grips = {}; for (const s of ['L', 'R']) { const src = fl && raw.mirrorSwap ? rjFlipId('grip' + s).slice(-1) : s, W1 = rcWeaponMat(root, src, cal, M); if (!W1) continue; const G = mMul(T, W1.M), P = mMul(T, W1.palm); grips[s] = { x: G[4], y: G[5], angle: Math.atan2(G[1], G[0]) / DEG, palmAngle: Math.atan2(P[1], P[0]) / DEG, source: W1.source }; }
  return { joints, bones, anchors, bend, dir, grips };
}
// thiết lập cầm của 1 tay, luôn đủ số: chưa đặt thì cán vuông góc cẳng tay về phía trên (như 🤲 Cầm), lòng bàn tay vuông góc cán. Góc đo trong hệ hình gốc của mảnh tay
function rcGrip(root, side, cal) {
  cal = cal || rcOf(root); const map = rcMap(root, cal), b = rjHas(map.anchors, 'grip' + side) && map.anchors['grip' + side], l = b && rjLocal(b); if (!l) return null;
  const w = rjHas(map.joints, 'wrist' + side) && map.joints['wrist' + side], e = rjHas(map.joints, 'elbow' + side) && map.joints['elbow' + side], M = rcRestMats(root, cal), pw = w && rjAt(w, M), pe = e && rjAt(e, M), g = cal.grip[side] || {}; let a = -90;
  if (pw && pe && Math.hypot(pw.x - pe.x, pw.y - pe.y) > 1) { const f = Math.atan2(pw.y - pe.y, pw.x - pe.x), c = Math.sin(f - Math.PI / 2) < Math.sin(f + Math.PI / 2) ? f - Math.PI / 2 : f + Math.PI / 2, m = M[l.p.id], I = mInv(m); a = Math.atan2(I[1] * Math.cos(c) + I[3] * Math.sin(c), I[0] * Math.cos(c) + I[2] * Math.sin(c)) / DEG; }
  const A = rcNum(g.a) ? g.a : a;
  // chỗ cầm do app đoán là giữa hình bàn tay: tay vẽ liền vũ khí thì giữa hình ở tận lưỡi kiếm. Xa cổ tay quá nửa cẳng tay → lấy ngay dưới cổ tay
  let at = { x: l.x, y: l.y }; if (b.source === 'auto' && pw && pe) { const q = mApply(M[l.p.id], l.x, l.y), n = Math.hypot(pw.x - pe.x, pw.y - pe.y); if (n > 1 && Math.hypot(q.x - pw.x, q.y - pw.y) > 0.5 * n) at = mApply(mInv(M[l.p.id]), pw.x + (pw.x - pe.x) * 0.2, pw.y + (pw.y - pe.y) * 0.2); }
  return { partId: l.p.id, x: at.x, y: at.y, a: A, p: rcNum(g.p) ? g.p : rcAngleNorm(A + 90), w: g.w || 0, o: g.o || 0, source: rcNum(g.a) ? 'manual' : 'auto', anchorSource: b.source };
}
// ma trận đặt vũ khí ở tư thế có ma trận M: gốc = chỗ cầm, +x = hướng lưỡi. Đi theo mảnh tay nên xoay, lật, đổi cỡ đều đúng chỗ. palm = hướng lòng bàn tay
function rcWeaponMat(root, side, cal, M) {
  const g = rcGrip(root, side, cal), m = g && M[g.partId]; if (!m) return null; const B = mMul(m, mT(g.x, g.y));
  return { M: mMul(B, mR((g.a + g.w + g.o) * DEG)), palm: mMul(B, mR((g.p + g.w) * DEG)), source: g.source };
}
// vẽ vũ khí thử: gốc toạ độ = chỗ cầm, +x = hướng lưỡi, len = dài cả cây
function rcDrawWeapon(x, kind, len) {
  const m = PR_META[kind], it = PR_ITEMS[kind];
  if (m && it) { const k = len / 285; x.save(); x.scale(k, k); x.rotate(-m.a * DEG); x.translate(-m.g[0], -m.g[1]); it[1](x); x.restore(); return; }
  x.save(); x.lineCap = 'butt'; x.fillStyle = '#e8590c'; x.strokeStyle = '#fff'; x.lineWidth = len * 0.012; x.beginPath(); x.rect(-len * 0.15, -len * 0.014, len * 0.85, len * 0.028); x.moveTo(len * 0.7, -len * 0.04); x.lineTo(len * 0.85, 0); x.lineTo(len * 0.7, len * 0.04); x.closePath(); x.fill(); x.stroke(); x.restore();
}
// vẽ 1 góc ở tư thế nghỉ vào hệ nhân vật của ctx. opt: {fl, mat (thay rcMat, vd. rcMatBefore), weapon, side}. Không đọc / ghi frame nào. false = chưa hiệu chuẩn
function rcDrawView(ctx, root, cal, opt = {}) {
  const T = opt.mat || rcMat(root, cal, opt.fl); if (!T) return false; const pose = rcPose(root, cal), was = ppOnlyRoot, lh = root.lh;
  ctx.save(); ctx.transform(...T); ppOnlyRoot = root.id; if (lh) root.lh = null;
  try { drawPuppet(ctx, pose, null); } finally { ppOnlyRoot = was; if (lh) root.lh = lh; }
  if (opt.weapon) { const g = rcWeaponMat(root, opt.side || 'R', cal, ppMats(pose)); if (g) { ctx.transform(...g.M); rcDrawWeapon(ctx, opt.weapon, vwRestH(root.id) * (opt.weapon === 'staff' ? 0.85 : opt.weapon === 'fan' ? 0.3 : 0.55)); } }
  ctx.restore(); return true;
}

/* --- kiểm tra + ghi --- */
// vì sao cal không ghi được: [] = tốt
function rcCheck(root, cal) {
  const bad = [], mine = new Set(lyrParts(root.id).map(p => p.id)); if (!rjObj(cal)) return [{ code: 'BAD_DATA', text: 'Dữ liệu hiệu chuẩn không hợp lệ' }];
  if (cal.s !== null && !(rcNum(cal.s) && cal.s >= 0.02 && cal.s <= 50)) bad.push({ code: 'BAD_SCALE', text: 'Hệ số cỡ phải từ 0,02 đến 50' });
  if (cal.o !== null && !rcXY(cal.o)) bad.push({ code: 'BAD_COORD', text: 'Gốc toạ độ hỏng' }); if ((cal.s === null) !== (cal.o === null)) bad.push({ code: 'BAD_DATA', text: 'Thiếu cỡ hoặc gốc toạ độ' });
  if (!rcXY(cal.d)) bad.push({ code: 'BAD_COORD', text: 'Độ lệch X / Y hỏng' }); if (cal.h !== undefined && !(rcNum(cal.h) && cal.h >= 10 && cal.h <= 20000)) bad.push({ code: 'BAD_HEIGHT', text: 'Chiều cao tham chiếu phải từ 10 đến 20000' });
  for (const [k, b] of Object.entries(cal.marks || {})) if (!['skullTop', 'ground'].includes(k) || !rcXY(b) || !mine.has(b.partId)) bad.push({ code: 'BAD_MARK', text: `Mốc ${RC_MARKS[k] || k} không nằm trên mảnh nào của góc này` });
  for (const v of Object.values(cal.feet || {})) if (!rjHas(RC_FEET, v)) bad.push({ code: 'BAD_FOOT', text: 'Trạng thái bàn chân lạ' });
  for (const g of Object.values(cal.grip || {})) if (!rjObj(g) || Object.values(g).some(v => !rcNum(v))) bad.push({ code: 'BAD_GRIP', text: 'Hướng cầm hỏng' });
  return bad;
}
// ghi nhiều góc: list = [[mảnh gốc, cal | null (bỏ hiệu chuẩn)]], tất cả trong 1 bước hoàn tác; 1 góc sai thì không ghi góc nào (throw). false = không có gì đổi
async function rcWrite(list) {
  const todo = []; for (const [r, cal] of list) {
    if (cal && rcCheck(r, cal).length) throw new Error(rcCheck(r, cal)[0].text); const c = cal && !rcBlank(cal) ? rjCopy(cal) : null, map = cal && cal.map; if (c) delete c.map;
    const a = JSON.stringify(r.rc || null) !== JSON.stringify(c), b = !!map && JSON.stringify(rjBlank(r.rj) ? null : r.rj) !== JSON.stringify(rjBlank(map) ? null : map); if (a || b) todo.push([r, a, c, b, map && !rjBlank(map) ? rjCopy(map) : null]);
  }
  if (!todo.length) return false;
  await ppSnapStep(() => { for (const [r, a, c, b, m] of todo) { if (a) r.rc = c; if (b) r.rj = m; } }); return true;
}
// id mảnh đổi (🧍 Kho, nhân bản, 📮, 📋): mốc trên mảnh không đi theo thì bỏ. dx, dy = nhân vật mới đặt lệch so với bản ghi
function rcRemap(rc, map, dx = 0, dy = 0) {
  if (!rjObj(rc)) return null; const c = rjCopy(rc); delete c.map; if (rcXY(c.o)) c.o = { x: c.o.x + dx, y: c.o.y + dy };
  if (rjObj(c.marks)) c.marks = Object.fromEntries(Object.entries(c.marks).filter(([, b]) => rjObj(b) && map(b.partId)).map(([k, b]) => [k, { ...b, partId: map(b.partId), x: b.x + dx, y: b.y + dy }])); return c;
}
// 🦴 Xưởng vẽ lại hình mảnh: mốc đi theo hình; gốc toạ độ đi theo mảnh gốc. moves: Map(partId → ma trận hình gốc cũ → mới)
function rcMovePoints(root, moves) {
  const c = root && root.rc; if (!rjObj(c)) return; const n = rjCopy(c), A = moves.get(root.id);
  if (rjObj(n.marks)) for (const [k, b] of Object.entries(n.marks)) { const m = moves.get(b.partId); if (m && rcXY(b)) n.marks[k] = { ...b, ...rjPt(mApply(m, b.x, b.y)) }; }
  if (A && rcXY(n.o)) { n.o = mApply(A, n.o.x, n.o.y); if (rcNum(n.s)) n.s /= Math.sqrt(Math.abs(A[0] * A[3] - A[1] * A[2])) || 1; } root.rc = n;
}
