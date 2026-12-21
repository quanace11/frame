/* ===== 🥁 Nhịp chiến đấu (Frame VL E3) =====
   Chia lượt của người ra đòn (ppGesture raw trong fcApply) thành 6 pha rồi dựng lại theo độ dài người dùng chọn:
   chuẩn bị (từ dáng đầu tới dáng kéo về xa nhất) · tích lực (giữ dáng kéo về) · phát lực (tới dáng trúng) · va chạm (dáng trúng,
   + dừng hình 0–3 hình CHỈ khi trúng / đỡ, do fcApply cộng vào dur) · dư lực (vượt quá dáng trúng một chút rồi về) · thu thế (về dáng
   cuối). Dáng kéo về = frame trước dáng trúng xa dáng trúng nhất (frDist). Phát lực theo chuỗi từ gốc ra ngọn: mảnh càng xa mảnh gốc
   (hông) càng bắt đầu muộn (FR_LAG theo tầng: hông → vai / đùi → cẳng tay / ống chân → bàn tay) nhưng mọi mảnh tới dáng trúng CÙNG
   frame, nên điểm chạm và khoá chân (fcPlant / fcReach chạy sau) không đổi. Chỉ đổi tư thế (khớp vẫn dính vì ppMats), field rời
   (fl, v, pin 📌…) theo ppLerpPose. Pha được ghi vào FC_OUT.phases (cùng FC_OUT.steps = pha bước, tách riêng) để kiểm tra / cho D. */
const FR_PH = [['pre', 'Chuẩn bị'], ['wind', 'Tích lực'], ['rel', 'Phát lực'], ['fol', 'Dư lực'], ['rec', 'Thu thế']];
const FR_K = [0.5, 1, 1.5, 2];                 // hệ số độ dài mỗi pha
const FR_LAG = [0, 0.18, 0.36, 0.5];           // phát lực: tầng 0 (gốc) bắt đầu ngay, tầng 3+ bắt đầu ở 50% pha
const FR_REL0 = 4;                             // phát lực ít nhất 4 hình (×1) để thấy hông → vai → tay
const FR_OVER = { hit: 0.04, block: 0.03, fall: 0.06, dodge: 0.14, miss: 0.14 };   // dư lực = vượt dáng trúng bao nhiêu (theo đoạn phát lực)
// H1 lực của từng lượt (bt.f): nhịp khác nhau giữa đòn nhẹ / vừa / mạnh. Hệ số nhân với hệ số chung của 🥁 Nhịp,
// stop = cộng vào số hình dừng, ov = nhân độ vượt của dư lực, pow = nhân sức va chạm gửi cho D (tiếng, rung, tia lửa)
const FR_STR = {
  light: { n: '🪶 Nhẹ', pre: 0.6, wind: 0.5, rel: 0.75, fol: 0.6, rec: 0.6, stop: -1, ov: 0.6, pow: 0.7 },
  mid: { n: '✊ Vừa', pre: 1, wind: 1, rel: 1, fol: 1, rec: 1, stop: 0, ov: 1, pow: 1 },
  heavy: { n: '💥 Mạnh', pre: 1.4, wind: 2, rel: 1.25, fol: 1.6, rec: 1.4, stop: 1, ov: 1.7, pow: 1.25 },
};
const frStr = bt => FR_STR[bt && bt.f] || FR_STR.mid;
// H1: độ rõ của chiêu khi tắt mọi hiệu ứng = góc đổi nhiều nhất của 1 mảnh (độ) + dời gốc (theo % cao) giữa dáng tích lực và dáng trúng
function frRead(A, B, parts, h) {
  let sw = 0, mv = 0;
  for (const p of parts) { const a = A[p.id] || {}, b = B[p.id] || {}; if (p.parent) sw = Math.max(sw, Math.abs(((((a.r || 0) - (b.r || 0)) % 360) + 540) % 360 - 180)); else mv = Math.hypot((a.dx || 0) - (b.dx || 0), (a.dy || 0) - (b.dy || 0)) / Math.max(1, h); }
  return { swing: Math.round(sw), move: Math.round(mv * 100) / 100, ok: sw >= FR_READ_MIN || mv >= 0.05 };
}
const FR_READ_MIN = 30;   // dưới 30° mà thân không dời: khó nhận ra chiêu khi tắt hiệu ứng
const frDef = () => ({ on: true, pre: 1, wind: 1, rel: 1, fol: 1, rec: 1, stop: 1 });
function frClean(o) {
  const d = frDef(); if (!o || typeof o !== 'object') return d;
  for (const [k] of FR_PH) d[k] = FR_K.includes(+o[k]) ? +o[k] : 1;
  d.stop = clamp(Math.round(+o.stop || 0), 0, 3); d.on = o.on !== false; return d;
}
// tầng của mảnh trong chuỗi (0 = gốc)
function frDepth(p) { let n = 0, q = p; while (q && q.parent && n < 8) { q = ppPart(q.parent); n++; } return n; }
const frLagOf = p => FR_LAG[Math.min(FR_LAG.length - 1, frDepth(p))];
// khác nhau giữa 2 tư thế của 1 nhân vật: góc (độ) + dời (px / 2)
function frDist(A, B, parts) {
  let s = 0;
  for (const p of parts) { const a = A[p.id] || {}, b = B[p.id] || {}; const dr = ((((a.r || 0) - (b.r || 0)) % 360) + 540) % 360 - 180; s += Math.abs(dr) + (Math.abs((a.dx || 0) - (b.dx || 0)) + Math.abs((a.dy || 0) - (b.dy || 0))) / 2; }
  return s;
}
const frSame = (A, B, parts) => frDist(A, B, parts) < 0.05;
// 1 nhân vật: P(t) dọc theo dãy tư thế seq, t ∈ [0, 1], mỗi mảnh có thể lấy t riêng (tOf)
function frAt(seq, parts, tOf) {
  const out = {};
  for (const p of parts) {
    const t = clamp(tOf(p), 0, 1) * (seq.length - 1), i = Math.min(seq.length - 2, Math.floor(t));
    if (seq.length < 2) { if (seq[0][p.id]) out[p.id] = { ...seq[0][p.id] }; continue; }
    const a = seq[i][p.id], b = seq[i + 1][p.id]; if (!a && !b) continue;
    out[p.id] = ppLerpPose({ x: a || b }, { x: b || a }, t - i).x;
  }
  return out;
}
const frSmooth = u => u * u * (3 - 2 * u);
// K2: người đang cầm vũ khí (gậy dài, kiếm) thì chuẩn bị / thu thế không xoay khớp nào quá FR_DEG độ mỗi hình (mũi vũ khí không
// quét nửa vòng trong 1 hình): thêm hình theo góc lớn nhất giữa 2 dáng liền nhau
const FR_DEG = 40;
function frDegN(seq, parts) {
  let m = 0;
  for (let i = 1; i < seq.length; i++) for (const p of parts) { const a = seq[i - 1][p.id], b = seq[i][p.id]; if (a && b) m = Math.max(m, Math.abs((b.r || 0) - (a.r || 0))); }
  return Math.ceil(m * (seq.length - 1) / FR_DEG);
}
const frN = (n0, k) => n0 <= 0 ? 0 : Math.max(1, Math.round(n0 * k));
// g = {poses, isKey} (ppGesture raw), s = chỉ số dáng trúng, start = tư thế trước lượt, re = phản ứng ('hit'…, 'miss' khi biết trước)
// → {g: {poses, isKey}, s, ph: {pre: [a, b), wind, rel, hit, fol, rec}} (chỉ số trong g.poses mới)
function frRetime(g, s, rid, o, start, re, bt) {
  const R0 = frClean(o), K = frStr(bt), R = { ...R0 }, parts = lyrParts(rid), P = g.poses;
  for (const [k] of FR_PH) R[k] = R0[k] * K[k];   // H1: lực của lượt nhân với hệ số chung
  R.stop = clamp(R0.stop + K.stop, 0, 4);
  if (!R.on || !P.length || s <= 0 || s >= P.length) return null;
  const seq0 = [start || P[0], ...P];   // chỉ số k trong P = k + 1 trong seq0
  // dáng kéo về = frame MUỘN NHẤT trước dáng trúng mà còn xa dáng trúng ≥ 85% chỗ xa nhất (thế thủ trước cú đấm, không phải dáng đứng)
  const ds = P.slice(0, s).map(q => frDist(q, P[s], parts)), best = Math.max(...ds);
  let w = 0; for (let k = 0; k < s; k++) if (ds[k] >= best * 0.85) w = k;
  let wEnd = w; while (wEnd + 1 < s && frSame(P[wEnd + 1], P[w], parts)) wEnd++;
  const out = [], ph = {}, mark = (k, f) => { const a = out.length; f(); ph[k] = [a, out.length]; };
  // chuẩn bị: dáng đầu → dáng kéo về (giữ đường đi của chiêu gốc)
  const pre = seq0.slice(0, w + 2);
  mark('pre', () => { const n = Math.max(frN(w + 1, R.pre), bt && bt.wp ? frDegN(pre, parts) : 0); for (let k = 1; k <= n; k++) out.push(frAt(pre, parts, () => k / n)); });
  mark('wind', () => { const n = frN(wEnd - w + 1, R.wind); for (let k = 0; k < n; k++) out.push(frAt([P[w]], parts, () => 0)); });
  // phát lực: gốc trước, ngọn sau, tới dáng trúng cùng lúc
  const rel = P.slice(wEnd, s + 1);
  mark('rel', () => { const n = frN(Math.max(FR_REL0, s - wEnd), R.rel); for (let k = 1; k <= n; k++) { const t = k / n; out.push(frAt(rel, parts, p => { const l = frLagOf(p); return frSmooth(clamp((t - l) / (1 - l), 0, 1)); })); } });
  const sNew = out.length - 1; ph.hit = [sNew, sNew + 1];
  // dư lực: vượt dáng trúng theo hướng phát lực rồi lùi về
  const amt = (FR_OVER[re] ?? 0.05) * K.ov, over = {};
  for (const p of parts) { const a = P[wEnd][p.id], b = P[s][p.id]; if (a && b) over[p.id] = ppLerpPose({ x: a }, { x: b }, 1 + amt).x; else if (b) over[p.id] = { ...b };
    if (over[p.id] && !over[p.id].ws) over[p.id].r = jlClampR(p, over[p.id].r || 0); }   // 📐 giới hạn góc: dư lực không vượt khớp khoá
  const nf = frN(2, R.fol);
  mark('fol', () => { for (let k = 1; k <= nf; k++) out.push(frAt([P[s], over], parts, () => Math.sin(Math.PI / 2 * k / nf))); });
  // thu thế: từ chỗ dư lực về dáng cuối của chiêu
  const tail = [over, ...P.slice(s + 1)];
  mark('rec', () => { const n = bt && bt.nx ? 0 : Math.max(frN(tail.length - 1, R.rec), bt && bt.wp ? frDegN(tail, parts) : 0);   // H1 ↪ nối thẳng: bỏ thu thế, lượt sau bắt đầu từ dư lực
    for (let k = 1; k <= n; k++) out.push(frAt(tail, parts, () => k / n)); });
  // khoá: frame phân pha là keyframe (fcApply đặt mọi frame thành keyframe của 2 layer, isKey chỉ để căn lượt)
  const isKey = out.map((_, i) => i === ph.pre[1] - 1 || i === sNew || i === out.length - 1);
  const tor = parts.find(p => p.role === 'torso') || parts[0], hh = tor && tor.c ? tor.c.height * 2.2 : H * 0.5;
  return { g: { ...g, poses: out, isKey }, s: sNew, ph, w, wEnd, stop: R.stop, pow: K.pow, read: frRead(P[w], P[s], parts, hh) };
}
// hàng tuỳ chọn trong 🥋 hộp thoại (st.rh)
function frRowHtml(rh) {
  const R = frClean(rh), ch = (k, v) => FR_K.map(x => `<option value="${x}"${x === v ? ' selected' : ''}>×${String(x).replace('.', ',')}</option>`).join('');
  return `<div class="fcTpl frRow"><label title="Chia đòn thành chuẩn bị, tích lực, phát lực (hông → vai → tay), va chạm, dư lực, thu thế"><input id="frOn" type="checkbox"${R.on ? ' checked' : ''} aria-label="Nhịp chiến đấu"> 🥁 Nhịp</label>
    ${FR_PH.map(([k, l]) => `<label>${l} <select data-frk="${k}" aria-label="${l}">${ch(k, R[k])}</select></label>`).join('')}
    <label title="Hình đứng yên lúc trúng / đỡ (đánh hụt, né thì không dừng)">Dừng hình <select data-frk="stop" aria-label="Dừng hình">${[0, 1, 2, 3].map(x => `<option value="${x}"${x === R.stop ? ' selected' : ''}>${x}</option>`).join('')}</select></label></div>`;
}
function frRowRead(ov) {
  const o = { on: !!(ov.querySelector('#frOn') || {}).checked };
  ov.querySelectorAll('[data-frk]').forEach(s => { o[s.dataset.frk] = +s.value; });
  return frClean(o);
}
// sau khi với tới (fcReach / fcIK) và khoá chân (fcPlant), dựng lại pha phát lực theo chuỗi: từ dáng cuối tích lực tới dáng
// trúng ĐÃ căn (không đổi 2 đầu), mảnh gốc và chân trụ giữ nguyên (khoá chân của A1), mảnh khác bắt đầu trễ theo tầng
function frChain(block, base, rt, rid, kick) {
  if (!rt || !rt.ph.rel[1]) return null;
  const [a, b] = rt.ph.rel, f0 = block[base + a - 1], f1 = block[base + b - 1]; if (!f0 || !f1) return null;
  const keep = p => /^(leg|shin)[LR]$/.test(p.role || '') && p.role.slice(-1) !== kick;   // chân trụ: fcPlant đặt lại sau
  const parts = lyrParts(rid).filter(p => !keep(p) && f0.pp[p.id] && f1.pp[p.id]);
  for (let j = a; j < b - 1; j++) {
    const f = block[base + j], t = (j - a + 1) / (b - a);
    for (const p of parts) {
      const l = frLagOf(p), u = frSmooth(clamp((t - l) / (1 - l), 0, 1)), q = ppLerpPose({ x: f0.pp[p.id] }, { x: f1.pp[p.id] }, u).x, o = f.pp[p.id] || {};
      f.pp[p.id] = p.parent ? { ...q, ...(o.pin ? { pin: o.pin } : {}) } : { ...o, r: q.r };   // gốc: chỉ góc (chỗ đứng do khoá chân giữ)
    }
  }
  return block.slice(base + a, base + b - 1);   // các frame đã dựng lại (fcApply khoá chân trụ lại trên chúng)
}
