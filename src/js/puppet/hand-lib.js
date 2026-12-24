/* ===== ✋ Kho bàn tay theo tên (docs/kho-ban-tay.md): hình bàn tay có tên riêng, tay cầm kiếm tự lấy đúng hình =====
   Dùng chung dữ liệu của 🎭 Hình thay (pose-swap.js): hình = 1 mục trong p.alts của mảnh Bàn tay, a.ps = {k: 'hand', sh, side, ax, ay, hx, hy, …} thêm:
   - (gx, gy): điểm nắm, px trong hình = chỗ chuôi đạo cụ nằm · uid: mã riêng để khoá đúng 1 hình (nhiều hình cùng động tác được) ·
   - fr: phần vẽ TRƯỚC đạo cụ: 'all' = cả bàn tay, hoặc [[x0, y0, x1, y1, …], …] = các vòng quanh ngón trước (phần còn lại = lòng bàn tay, nằm sau) ·
   - fv: 1 = hình được khai cho góc lật ngang (vd. "quay phải" trong khi nhân vật chỉ vẽ góc quay trái): đã lật sẵn khi cất, side là bên của góc gốc.
   Đang cầm gì KHÔNG lưu ở đây: hnHolds đọc người cầm đạo cụ (🥢 q.tgh / 🎯 p.tg) và khớp giải phẫu R2 của góc đang hiện.
   Khoá từng đoạn = nhãn f.ps[nhân vật].L / .R = 'động tác#uid' (hoặc '-' = hình gốc), nằm sẵn trong hoàn tác, lưu, ZIP.
   Mọi thứ tính lại được từ (tư thế, ma trận) của 1 thời điểm nên tua ngược, phát mượt, xuất đều ra cùng hình. */
const HN_SHAPES = { grip: 'Nắm kiếm', guard: 'Thủ' };   // thêm vào các kiểu PS_HANDS
const HN_ACTS = () => ({ grip: HN_SHAPES.grip, sword: PS_HANDS.sword, guard: HN_SHAPES.guard, ...PS_HANDS });
const HN_ARMS = { sword: 1, saber: 1, staff: 1 };
// đạo cụ có chuôi để nắm: vũ khí có sẵn, hoặc hình riêng đã đánh dấu chuôi (không tính đồ cầm đứng: chén, đèn)
const hnArm = p => !!(p && !p.parent && p.c && p.prop && p.prop.g && !p.prop.up && (HN_ARMS[p.prop.k] || !PR_META[p.prop.k]));
const hnGrips = ps => !!(rjObj(ps) && ps.k === 'hand' && Number.isFinite(ps.gx) && Number.isFinite(ps.gy));
// nhân vật đã có hình tay cho vũ khí chưa: chưa có thì mọi thứ chạy y như trước
const hnOn = group => group.some(r => psPics(r).some(q => q.ps.k === 'hand' && (hnGrips(q.ps) || HN_SHAPES[q.ps.sh])));

/* --- ai đang cầm gì --- */
// bên của HÌNH VẼ mà mảnh id (bàn tay, hoặc cẳng tay / tay trên mang nó) thuộc về. null = không phải tay của góc root
function hnDrawnSide(root, id) {
  const map = fgMap0(root, false), on = ['L', 'R'].filter(s => { const h = psHandPart(root, s, map); return h && (h.id === id || tgUnder(h.id, id)); }); if (on.length === 1) return on[0];
  const p = ppPart(id); return !on.length && p && /^(fore|arm)[LR]$/.test(p.role || '') && lyrParts(root.id).includes(p) ? ['L', 'R'].find(s => ['shoulder', 'elbow', 'wrist'].some(j => { const b = map.joints[j + s]; return b && b.partId === id; })) || null : null;
}
// {L: id đạo cụ, R: id đạo cụ} theo bên GIẢI PHẪU ở frame f; null = tay không
function hnHolds(f, root, fl) {
  let out = null; for (const p of S.pp.parts) { if (!hnArm(p) || p.lh || ppOffAt(f, p.id) || !tgOn(p, f.pp)) continue; const h = kcHolder(f, p.id); if (!h || h.bk) continue; const s = hnDrawnSide(root, h.id); if (s) (out = out || {})[fl ? psFlip(s) : s] = p.id; } return out;
}
// nhãn động tác + tay đang cầm vũ khí. auto = frame không có động tác nào: chỉ đổi tay khi có hình cho vũ khí, không đoán kiểu tay khác
function hnTag(f, T, id, key) {
  const t = psTag(f, id, key), hold = S.pp && S.pp.parts.some(hnArm) && hnOn(psGroupOf(T.id) || [T]) ? hnHolds(f, T, !!(f.pp && f.pp[T.id] && f.pp[T.id].fl)) : null; return hold ? { ...(t || {}), hold } : t;
}

/* --- chọn hình khi có vũ khí. Trả {q} | {warn} | null (= để bảng mặc định của 🎭 chọn) --- */
const HN_READY = /^(guard|step|brace|settle|recover)$/, HN_OUT = /^(coil|drive|strike|contact|hold|recoil)$/;
function hnPick(list, tag, s, ok) {
  const mine = tag.hold[s], other = tag.hold[psFlip(s)]; if (!mine && !other) return null; let want;
  if (mine) want = ['grip'];
  else { const hit = tag.s ? tag.s === s : false; if (/^(knock|fall)$/.test(tag.k || '') || (HN_OUT.test(tag.k || '') && (/^(twin|airtwin|palm2|charge)$/.test(tag.a || '') || (hit && /^(palm|airpalm|finger|fist)$/.test(tag.a || ''))))) return null; want = tag.a === 'guard' || HN_READY.test(tag.k || '') ? ['guard', 'sword'] : ['sword', 'guard']; }
  const n = q => { const r = psRule(q.ps, tag), i = want.indexOf(q.ps.sh), fit = i >= 0 || (mine ? hnGrips(q.ps) && (q.ps.sh !== 'claw' || r > 0) : r > 0); return !fit || r === 0 ? 0 : (r ? 10 + r : 0) + (i >= 0 ? 3 - i : 1); };
  const L = list.map(q => ({ q, n: n(q) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n || (a.q.ps.uid ? 0 : 1) - (b.q.ps.uid ? 0 : 1)), good = L.find(x => ok(x.q)); if (good) return { q: good.q };
  return { warn: { code: L.length ? 'FLIP_NOT_ALLOWED' : 'MISSING', shape: want[0], name: mine ? '“Nắm kiếm”' : '“Kiếm chỉ” hoặc “Thủ”' } };
}
// sau mỗi việc có ghi (ppSnapStep): rút, đổi tay, buông kiếm, thêm frame… thì tay ở frame đó đổi hình theo. Chỉ đụng frame có hình sai
function hnAfter() {
  if (!S.pp || !S.pp.parts.some(p => (p.alts || []).some(a => a.ps && a.ps.k === 'hand'))) return;
  const seen = new Set(); for (const r0 of ppRoots()) {
    if (seen.has(r0.id)) continue; const group = psGroupOf(r0.id) || [r0]; group.forEach(r => seen.add(r.id)); if (!hnOn(group)) continue; const id = psId(group[0]);
    S.frames.forEach((f, i) => {
      const T = vwShown(f, group); if (!T) return; const key = group[0].vw && f.pp ? r3At(id, i) : null, tag = hnTag(f, T, id, key), fl = !!(f.pp && f.pp[T.id] && f.pp[T.id].fl), R = tag && psResolve(T, fl, tag); if (R && (R.pose || Object.keys(R.limb).length)) return;
      const bad = ['L', 'R'].some(s => { const h = psHandPart(T, s, fgMap0(T, false)), q = R && R.hand[fl ? psFlip(s) : s]; return h && ((f.pp && f.pp[h.id] && f.pp[h.id].pv) || 0) !== (q ? q.vi : 0); }); if (!bad) return;
      psApply(f, id, T, key); f.ver++; f.playKey = ''; markEdited(f); queueThumbFor(f);
    });
  }
}

/* --- chuôi nằm ở điểm nắm --- */
// hình bàn tay đang hiện ở mảnh p: {a, ps} khi là hình có điểm nắm
const hnShownPic = (p, pose) => { const v = pose && pose[p.id] && pose[p.id].pv, a = v && p.alts && p.alts[v - 1]; return a && hnGrips(a.ps) ? a : null; };
// mảnh bàn tay (đang hiện hình có điểm nắm) của mảnh tay tid đang cầm đồ
function hnHandOf(tid, pose) { for (const p of S.pp.parts) if ((p.id === tid || p.parent === tid) && p.alts && p.alts.length && hnShownPic(p, pose)) return p; return null; }
const hnHandShown = (f, T) => lyrParts(T.id).some(p => p.alts && hnShownPic(p, f.pp));
// ✎ Vẽ lại mảnh đổi lề của hình: mọi điểm trong hình dời theo
function hnShift(ps, x, y) { const o = { ...ps }; for (const [k, d] of [['ax', x], ['hx', x], ['gx', x], ['ay', y], ['hy', y], ['gy', y]]) if (Number.isFinite(o[k])) o[k] = psR(o[k] + d); if (Array.isArray(o.fr)) o.fr = o.fr.map(L => L.map((v, i) => psR(v + (i % 2 ? y : x)))); return o; }
const hnPt = (p, a, M, x, y) => mApply(M[p.id], p.ox + (a.dx || 0) + x, p.oy + (a.dy || 0) + y);
// điểm nắm trên khung của bàn tay đang cầm đạo cụ prop; null = tay đang dùng hình thường
function hnGripAt(prop, pose, M) { const tg = tgOf(prop, pose), h = tg && tgOn(prop, pose) && hnHandOf(tg.id, pose), a = h && M[h.id] && hnShownPic(h, pose); return a ? hnPt(h, a, M, a.ps.gx, a.ps.gy) : null; }
// tgApply gọi: đạo cụ 🔗 gắn vào tay tid sắp nằm ở ma trận want → dời thêm bao nhiêu để chuôi trùng điểm nắm. Chỉ dời, không xoay, không đổi cỡ.
// Chuôi còn ở xa (đang với tay rút kiếm, tay trượt dọc gậy) thì dời dần theo khoảng cách nên đạo cụ không giật
function hnSeat(prop, tid, want, M, pose) {
  if (!hnArm(prop) || (pose && pose[prop.id] && pose[prop.id].tgh && pose[prop.id].tgh.bk)) return null; const h = hnHandOf(tid, pose), a = h && M[h.id] && hnShownPic(h, pose); if (!a) return null;
  const g = hnPt(h, a, M, a.ps.gx, a.ps.gy), w = hnPt(h, a, M, a.ps.ax, a.ps.ay), l = kcShaft(prop).g, c = mApply(want, l.x, l.y), m = M[h.id], size = Math.max(Math.hypot(g.x - w.x, g.y - w.y), 0.6 * a.c.height * Math.hypot(m[2], m[3])), u = Math.hypot(g.x - c.x, g.y - c.y) / Math.max(1, size);
  const k = 1 - clamp((u - 1.5) / 1.5, 0, 1), e = k * k * (3 - 2 * k); return e > 0 ? { x: (g.x - c.x) * e, y: (g.y - c.y) * e } : null;
}

/* --- ngón trước / lòng bàn tay sau --- */
const HN_FRONT = new WeakMap(); let hnFrontNow = null;
// phần nằm trước đạo cụ của hình c (cùng cỡ, chỗ khác trong suốt)
function hnFrontC(c, fr) {
  if (fr === 'all') return c; const sig = JSON.stringify(fr), had = HN_FRONT.get(c); if (had && had.sig === sig) return had.c;
  const o = makeCanvas(c.width, c.height), x = o.getContext('2d'); x.beginPath(); for (const L of fr) { for (let i = 0; i + 1 < L.length; i += 2) if (i) x.lineTo(L[i], L[i + 1]); else x.moveTo(L[0], L[1]); x.closePath(); } x.clip('evenodd'); x.drawImage(c, 0, 0); HN_FRONT.set(c, { sig, c: o }); return o;
}
// drawPuppet: sau khi vẽ mảnh nào thì vẽ thêm phần trước của bàn tay nào: Map(id mảnh cuối của đạo cụ → [mảnh bàn tay])
function hnFronts(order, pose) {
  let out = null; for (const p of S.pp.parts) {
    if (!hnArm(p) || !tgOn(p, pose)) continue; const tg = tgOf(p, pose), h = tg.k === 'both' && !(pose && pose[p.id] && pose[p.id].tgh && pose[p.id].tgh.bk) && hnHandOf(tg.id, pose), a = h && hnShownPic(h, pose); if (!a || !a.ps.fr) continue;
    let last = -1, at = -1; order.forEach((q, i) => { if (q === h) at = i; if (tgUnder(q.id, p.id)) last = i; }); if (at < 0 || last < at) continue; const id = order[last].id; (out = out || new Map()).set(id, [...(out.get(id) || []), h]);   // đạo cụ nằm sau bàn tay: cả bàn tay đã che chuôi
  } return out;
}

/* --- tên tệp → thông tin. Chỉ là gợi ý, người dùng sửa được hết ---
   tay_phai_nghieng_nam_kiem_01.png → {side: 'R', view: 'side', sh: 'grip', n: 1}; phần không nhận ra nằm trong rest */
const HN_WORDS = {
  layer: [['front', 'ngon truoc|lop truoc|phan truoc|front layer'], ['back', 'long ban tay sau(?! lung)|long tay sau(?! lung)|long sau(?! lung)|lop sau|phan sau|back layer']],
  face: [['R', '(?:quay|huong|nhin|mat) (?:sang )?phai|facing right|sang phai'], ['L', '(?:quay|huong|nhin|mat) (?:sang )?trai|facing left|sang trai']],
  side: [['R', '(?:ban )?tay phai|phai|right|r'], ['L', '(?:ban )?tay trai|trai|left|l']],
  sh: [['grip', '(?:nam|cam) (?:chuoi )?(?:kiem|dao|guom|gay|con|thuong|vu khi|chuoi)|grip'], ['sword', 'kiem chi|sword finger'], ['seal', 'ket an|bat an|seal'], ['palm', 'long ban tay|chuong|palm'], ['point', 'chi mot ngon|chi tay|chi 1 ngon|point'], ['claw', 'trao|mong vuot|vuot|claw'], ['open', 'xoe|mo tay|ban tay mo|tay mo|mo|open'], ['guard', 'thu the|the thu|thu|guard'], ['fist', 'nam dam|nam tay|nam chat|nam|fist']],
  view: [['rear', 'cheo sau|chech sau|3 4 sau|ba phan tu sau|rear'], ['q34', '(?:cheo|chech|3 4|ba phan tu)(?: truoc)?|q34'], ['front', 'chinh dien|mat truoc|truoc|thang|front'], ['back', 'sau lung|phia sau|sau|back'], ['side', 'nghieng|ngang|mot ben|side|profile']],
};
const HN_DEG = { 0: ['front'], 45: ['q34', 'R'], 90: ['side', 'R'], 135: ['rear', 'R'], 180: ['back'], 225: ['rear', 'L'], 270: ['side', 'L'], 315: ['q34', 'L'] };
function hnParse(file) {
  const raw = String(file || '').split(/[\\/]/).pop().replace(/\.[a-z0-9]{2,5}$/i, ''), o = { side: null, view: null, face: null, sh: null, n: null, layer: null, rest: '', name: raw.replace(/[_\s]+/g, ' ').trim().slice(0, 60) || 'Bàn tay' }, tpl = psParse(raw + '_');
  if (tpl && tpl.k === 'hand') return { ...o, side: tpl.side, kind: tpl.kind, sh: tpl.sh };   // khung mẫu của 🎭
  let t = ` ${libNorm(raw).replace(/([a-z])(\d)/g, '$1 $2').replace(/[^a-z0-9]+/g, ' ').trim()} `; t = t.replace(/ q (34) /, ' q34 ');
  const deg = / (?:goc )?(0|45|90|135|180|225|270|315)(?: do)? /.exec(t); if (deg && (/goc|do /.test(deg[0]) || +deg[1] >= 45)) { [o.view, o.face = null] = HN_DEG[deg[1]]; t = t.replace(deg[0], ' '); }
  for (const k of ['layer', 'face', 'sh', 'side', 'view']) { if (o[k]) continue; for (const [v, re] of HN_WORDS[k]) { const m = new RegExp(` (?:${re}) `).exec(t); if (m) { o[k] = v; t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); break; } } }
  const n = / (\d{1,3}) *$/.exec(t); if (n) { o.n = +n[1]; t = t.slice(0, n.index) + ' '; } o.rest = t.replace(/ (?:goc|ban|tay|hand|cua) /g, ' ').replace(/\s+/g, ' ').trim(); return o;
}
// góc của nhân vật khớp với tên: {kind, root, fl} (fl = khai cho góc lật ngang). sure = false: có 2 góc đều hợp, nên hỏi lại
function hnViews(group) { if (!group[0].vw) return [{ kind: '', root: group[0], fl: false }]; const A = vwAvail(group); return Object.keys(VW_LONG).filter(k => A[k]).map(k => ({ kind: k, root: ppPart(A[k].rid), fl: A[k].fl })); }
function hnViewFor(group, o) {
  const V = hnViews(group); if (!group[0].vw) return { v: V[0], sure: true }; if (o.kind) return { v: V.find(v => v.kind === o.kind) || null, sure: true }; if (!o.view) return { v: null, sure: false };
  if (o.view === 'front' || o.view === 'back') return { v: V.find(v => v.kind === o.view) || null, sure: true };
  const L = V.filter(v => v.kind.startsWith(o.view) && (!o.face || v.kind.endsWith(o.face))), own = L.filter(v => !v.fl), f = curFrame(), T = f && vwShown(f, group); return { v: own.find(v => v.root === T) || own[0] || L[0] || null, sure: !!o.face || own.length < 2 };
}

/* --- ảnh gốc + thông số → hình trong kho ---
   row = {raw: {c, box}, s, r, w, g, h (điểm cổ tay / nắm / chạm, px ảnh gốc), fr ('all' | null | [[x, y, …]] px ảnh gốc), name, sh, side, view: {root, fl}, mir, acts, phs, uid} */
function hnMap(row) { const b = row.raw.box, t = row.r * DEG, cs = Math.cos(t), sn = Math.sin(t), w = b.w * row.s, h = b.h * row.s, W2 = Math.max(2, Math.ceil(Math.abs(w * cs) + Math.abs(h * sn))), H2 = Math.max(2, Math.ceil(Math.abs(w * sn) + Math.abs(h * cs))), fl = row.view.fl; return { W: W2, H: H2,
  to: (x, y) => { const u = (x - b.x) * row.s - w / 2, v = (y - b.y) * row.s - h / 2, X = W2 / 2 + u * cs - v * sn; return [psR(fl ? W2 - X : X), psR(H2 / 2 + u * sn + v * cs)]; },
  from: (X, Y) => { const p = (fl ? W2 - X : X) - W2 / 2, q = Y - H2 / 2; return { x: (p * cs + q * sn + w / 2) / row.s + b.x, y: (-p * sn + q * cs + h / 2) / row.s + b.y }; } }; }
function hnMirror(c) { const o = makeCanvas(c.width, c.height), x = o.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return o; }
// mảnh Bàn tay nhận hình; null = góc này vẽ liền bàn tay với cẳng tay
const hnPartOf = row => (row.view && row.side ? psHandPart(row.view.root, row.view.fl ? psFlip(row.side) : row.side) : null);
function hnBuild(row) {
  const p = hnPartOf(row); if (!p) return null; const m = hnMap(row), pic = [row.s, row.r, row.view.fl].join(); let c = row.pic === pic && row.c; if (!c) { c = psFitTo(row.raw.c, row.raw.box, row.s, row.r); if (row.view.fl) c = hnMirror(c); row.pic = pic; row.c = c; }
  const ps = { k: 'hand', sh: row.sh, side: row.view.fl ? psFlip(row.side) : row.side, at: 'wrist', uid: row.uid, mir: row.mir === 0 ? 0 : 1, ...(row.view.fl ? { fv: 1 } : {}), ...(row.acts && row.acts.length ? { acts: row.acts } : {}), ...(row.phs && row.phs.length ? { phs: row.phs } : {}) };
  [ps.ax, ps.ay] = m.to(row.w.x, row.w.y); if (row.h) [ps.hx, ps.hy] = m.to(row.h.x, row.h.y); if (row.g) { [ps.gx, ps.gy] = m.to(row.g.x, row.g.y); if (row.fr) ps.fr = row.fr === 'all' ? 'all' : row.fr.map(L => { const o = []; for (let i = 0; i + 1 < L.length; i += 2) o.push(...m.to(L[i], L[i + 1])); return o; }); }
  const a = { c, name: row.name, ps }; psPin(p, a); return a;
}
// cỡ + 3 điểm đoán ban đầu cho ảnh mới, so với bàn tay đang có của góc đó (nắm: so với nắm đấm)
function hnGuess(row) {
  const b = row.raw.box, d = row.view && row.side && hnPartOf(row) && psHandMake(row.view.root, row.view.fl ? psFlip(row.side) : row.side, PS_HANDS[row.sh] ? row.sh : row.sh === 'guard' ? 'open' : 'fist'), at = (u, v) => ({ x: b.x + b.w * u, y: b.y + b.h * v }); if (!d) { row.w = row.w || at(0.5, 0.08); row.h = row.h || at(0.5, 0.95); if (row.sh === 'grip') row.g = row.g || at(0.5, 0.6); return row; }
  const fl = row.view.fl, U = x => (fl ? 1 - x / d.c.width : x / d.c.width), P = d.ps; row.s = Math.min(d.c.height / b.h, 1.6 * d.c.width / b.w); row.w = at(U(P.ax), P.ay / d.c.height); row.h = at(U(P.hx), P.hy / d.c.height); if (row.sh === 'grip') row.g = { x: lerp(row.w.x, row.h.x, 0.66), y: lerp(row.w.y, row.h.y, 0.66) }; return row;
}
// hình có sẵn trong bản nháp → row để sửa
function hnRowOf(group, q) {
  const root = vwRootOf(q.p.id), ps = q.ps, fl = !!ps.fv && !!root.vw, W2 = q.a.c.width, X = x => (fl ? W2 - x : x), pt = (x, y) => (Number.isFinite(x) ? { x: X(x), y } : null), kind = root.vw ? (fl ? VW_MIRROR[root.vw.k] : root.vw.k) : '';
  return { file: '', name: q.a.name || psName('hand', ps.sh), sh: ps.sh, side: fl ? psFlip(ps.side) : ps.side, view: { kind, root, fl }, raw: { c: fl ? hnMirror(q.a.c) : q.a.c, box: { x: 0, y: 0, w: W2, h: q.a.c.height } }, s: 1, r: 0, c: q.a.c, pic: [1, 0, fl].join(), w: pt(ps.ax, ps.ay), g: pt(ps.gx, ps.gy), h: pt(ps.hx, ps.hy), old: 1, s0: 1, ask: {}, fr: Array.isArray(ps.fr) ? ps.fr.map(L => L.map((v, i) => (i % 2 ? v : X(v)))) : ps.fr || null, mir: ps.mir, acts: ps.acts || [], phs: ps.phs || [], uid: ps.uid || newId(), a: q.a, p: q.p };
}
const hnNew = (img, file, info) => { const raw = psCut(img); return raw && { file, name: info.name, sh: info.sh || 'grip', side: info.side, view: null, raw, s: 1, r: 0, w: null, g: null, h: null, fr: 'all', mir: 1, acts: [], phs: [], uid: newId(), a: null, p: null, info, ask: {} }; };
// 2 tệp ngón trước + lòng bàn tay sau (cùng cỡ ảnh) → 1 hình + vòng quanh phần trước
function hnPair(back, front) {
  if (back.width !== front.width || back.height !== front.height) return null; const c = makeCanvas(back.width, back.height), x = c.getContext('2d'); x.drawImage(back, 0, 0); x.drawImage(front, 0, 0);
  const k = Math.min(1, 320 / Math.max(back.width, back.height)), w = Math.max(1, Math.round(back.width * k)), h = Math.max(1, Math.round(back.height * k)), m = makeCanvas(w, h), y = m.getContext('2d', { willReadFrequently: true }); y.drawImage(front, 0, 0, w, h); const d = y.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h); for (let i = 0; i < on.length; i++) on[i] = d[i * 4 + 3] > 90 ? 1 : 0;
  const fr = dwContours(on, w, h).filter(L => L.length > 8).map(L => dwSimplify(L, 0.6).flatMap(q => [q.x * back.width / w, q.y * back.height / h])).filter(L => L.length >= 6); return fr.length ? { c, fr } : null;
}
// đặt row vào bản nháp D (thay chỗ cũ nếu còn cùng mảnh để số thứ tự hình ở các frame giữ nguyên). false = thiếu thông tin / không có mảnh bàn tay
function hnPut(D, row) {
  const p = hnPartOf(row), old = row.a, L0 = row.p && psList(D, row.p), i = old ? L0.indexOf(old) : -1; if (!p) { if (i >= 0) L0.splice(i, 1); row.a = row.p = null; return false; }
  const a = hnBuild(row); if (old && D.from.has(old)) D.from.set(a, D.from.get(old)); if (i >= 0 && row.p === p) L0[i] = a; else { if (i >= 0) L0.splice(i, 1); psList(D, p).push(a); } row.a = a; row.p = p; return true;
}
const hnDrop = (D, row) => { if (row.a) { const L = psList(D, row.p), i = L.indexOf(row.a); if (i >= 0) L.splice(i, 1); } row.a = row.p = null; };

/* --- còn thiếu --- */
// theo phim: các frame đang cầm vũ khí, hoặc người dùng đã khoá kiểu tay, mà thiếu hình → [{kind, side, sh, name, code, frames}]
function hnNeed(group) {
  const id = psId(group[0]), out = new Map(); S.frames.forEach((f, i) => {
    const T = vwShown(f, group); if (!T || !f.pp) return; const fl = !!(f.pp[T.id] && f.pp[T.id].fl), hold = hnHolds(f, T, fl), said = psTag(f, id, T.vw && r3At(id, i)) || {}, ask = s => said[s] && said[s] !== '-'; if (!hold && !ask('L') && !ask('R')) return; const tag = { ...said, ...(hold ? { hold } : {}) }, kind = T.vw ? vwKindOn(f, T) : '', put = (side, sh, code, text) => { const k = [kind, side, sh, code].join(); if (!out.has(k)) out.set(k, { kind, side, sh, code, text, frames: [] }); out.get(k).frames.push(i); };
    for (const s of ['L', 'R']) if (!psHandPart(T, fl ? psFlip(s) : s, fgMap0(T, false)) && (ask(s) || (hold && (hold[s] || hold[psFlip(s)])))) put(s, ask(s) ? said[s].split('#')[0] : hold[s] ? 'grip' : 'sword', 'NO_HAND_PART', 'bàn tay vẽ liền cẳng tay'); for (const w of psResolve(T, fl, tag).warn) if (w.kind === 'hand' && (w.hold || ask(w.side))) put(w.side, w.shape, w.code, w.text);
  }); return [...out.values()];
}
const HN_VI = { front: 'chinh_dien', back: 'sau_lung', side: 'nghieng', q34: 'cheo', rear: 'cheo_sau' }, HN_SH_VI = { grip: 'nam_kiem', sword: 'kiem_chi', guard: 'thu', fist: 'nam_dam', open: 'xoe', palm: 'long_ban_tay', point: 'chi_tay', seal: 'ket_an', claw: 'trao' };
// tên tệp gợi ý, đọc lại được bằng hnParse
const hnFile = (kind, side, sh, n = 1) => ['tay', side === 'L' ? 'trai' : 'phai', kind && HN_VI[kind.replace(/[LR]$/, '')], /[LR]$/.test(kind || '') ? (kind.endsWith('L') ? 'quay_trai' : 'quay_phai') : null, HN_SH_VI[sh] || sh, String(n).padStart(2, '0')].filter(Boolean).join('_') + '.png';
