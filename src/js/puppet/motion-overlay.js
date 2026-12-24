/* ===== 👁 Lớp xem kiểm tra (trước khi xuất) =====
   Menu → Xem `ckview`, 🔎, 👁 trong 🔎 Kiểm tra chuyển động và ô ✅ Kiểm tra của 🎬 Xuất video → `ckSet(true)`: thanh `#ckBar` trên
   khung + các dấu vẽ CHỈ trên màn hình (`ckDraw` ở cuối `render`, `ckDrawPlay` lúc ▶ Phát, áp cùng camera); mọi đường xuất đi
   qua drawFrameBase / drawFrameFx nên không bao giờ có lớp này. Mỗi frame quét 1 lần (`ckScan`, chia nhỏ để không đứng máy):
   🦶 bàn chân đang chạm đất + frame tiếp đất · ✋ vệt 2 cổ tay · 🗡 vệt mũi đạo cụ đang cầm · 🔴 frame có lỗi.
   Lỗi = các luật `CK_KINDS` của 🔎 (motion-check.js), thêm ở đây: 🦶 `ckSole` đế đang khoá mà lệch (nhân vật 🦶 võ thuật, đo
   bằng `fgMeasure`) 🔗 `ckGap` mảnh rời khỏi khớp và
   🗡 `ckPierce` đạo cụ xuyên người (đọc `kbThrough` của blade-contact.js).
   Dấu đỏ ở dòng frame (`ckBadges`) và thanh tua (`ckScrubDraw`), ◀ ▶ trên
   thanh nhảy giữa các frame lỗi. `ckFind()` = danh sách lỗi cho ✅ preflight. Không lưu vào dự án, không vào undo; chỉ nhớ
   bật / tắt từng loại theo máy (localStorage `fs-ck`). Tư thế + ma trận mỗi frame nhớ ở `CK.mem` theo nội dung. Tiền tố `ck`. ===== */
const CK_NEAR = 0.07, CK_KINDS = ['slide', 'gap', 'pierce'], CK_SPANS = [[0.5, '±0,5 giây'], [1, '±1 giây'], [999, 'Cả cảnh']], CK_COL = { L: '#ffb21e', R: '#00c7be', tip: '#ff3b9a', err: '#ff3b30' };
const CK = { on: false, foot: 1, wrist: 1, tip: 1, span: 0.5, mem: new WeakMap(), sig: '', data: null, run: 0, t: 0 };
try { const o = JSON.parse(localStorage.getItem('fs-ck') || '{}'); for (const k of ['foot', 'wrist', 'tip']) if (o[k] === 0 || o[k] === 1) CK[k] = o[k]; if (CK_SPANS.some(q => q[0] === o.span)) CK.span = o.span; } catch (e) { softFail('motion-overlay:opt', e); }
const ckKeep = () => { try { localStorage.setItem('fs-ck', JSON.stringify({ foot: CK.foot, wrist: CK.wrist, tip: CK.tip, span: CK.span })); } catch (e) { softFail('motion-overlay:keep', e); } };

/* --- tư thế từng frame, tính lại chỉ khi dáng hoặc mảnh đổi --- */
const ckBegin = () => { CK.sig = JSON.stringify(S.pp ? S.pp.parts : 0, (k, v) => (v && typeof v === 'object' && (typeof v.getContext === 'function' || ArrayBuffer.isView(v)) ? [v.width | 0, v.height | 0] : k === 'dv' || k === 'png' ? 0 : v)); };
function ckPose(i) {
  const f = S.frames[i], sig = JSON.stringify([f.pp, f.lip]) + CK.sig.length, was = CK.mem.get(f); if (was && was.sig === sig && was.all === CK.sig) return was;
  const P = ppPoseFor0(f), o = { sig, all: CK.sig, P, M: ppMats(P) }; CK.mem.set(f, o); return o;
}
const ckTip = (M, p) => mcW(M, p, ppTipOf(p));
// bàn chân thấp nhất của layer ở frame i (null = ẩn / không có chân)
function ckLow(i, rid) { const { P, M } = ckPose(i); if (!mcShown(P, rid)) return null; const L = ['shinL', 'shinR'].map(r => mcRoleOf(rid, r)).filter(Boolean); return L.length ? Math.max(...L.map(p => ckTip(M, p).y)) : null; }
// cả người đang ở trên không: nhảy trên 🏟 sân khấu, hoặc 2 bàn chân đều cao hơn hẳn chỗ đứng trong nửa giây quanh đó
function ckAir(i, rid, tall) {
  const q = S.frames[i].pp && S.frames[i].pp[rid]; if (q && q.gh > 0.02 * tall) return true;
  const T = frameStartTimes(), y = ckLow(i, rid); if (y === null) return true; let g = y;
  for (const d of [-1, 1]) for (let j = i; ;) { if (d < 0 && mcSceneStart(j)) break; j += d; if (!S.frames[j] || (d > 0 && mcSceneStart(j)) || Math.abs(T[j] - T[i]) > 0.5) break; const v = ckLow(j, rid); if (v === null) break; g = Math.max(g, v); }
  return g - y > 0.04 * tall;
}
const ckKey = (i, r) => { const k = r.vw && r.vw.g && r3KeyOf(S.frames[i], r.vw.g); return k && fgGOk(k.g) ? k : null; };   // keyframe 3D có đế khoá

/* --- luật thêm cho 🔎 --- */
function ckSole(cx) {   // 🦶 đế đang khoá / xoay tại chỗ mà hình bàn chân lệch khỏi chỗ đặt
  if (!cx.idx.some(i => S.frames[i].r3)) return []; const want = new Set(cx.idx), log = [], out = []; fgMeasure(0, S.frames.length - 1, { mats: i => ckPose(i).M, push: q => log.push(q) });
  for (const q of log) {
    const r = ppPart(q.rid), d = Math.hypot(q.ex, q.ey), t = d > 4 && ckTip(ckPose(q.i).M, ppPart(q.pid)); if (!want.has(q.i) || !t || d <= Math.max(4, MC_SLIDE * mcTall(S.frames[q.i], q.rid))) continue;
    out.push({ i: q.i, rid: q.rid, pid: q.pid, kind: 'slide', sev: 'red', msg: `${lyrName(r)}: bàn chân trụ ${q.foot === 'L' ? 'trái' : 'phải'} lệch ${Math.round(d)} px khỏi chỗ đã đặt ở frame ${q.from + 1}`, fix: 'đặt bàn chân về chỗ đã đặt (IK)', at: { x: q.x, y: q.y }, was: { x: q.x - q.ex, y: q.y - q.ey }, to: { x: t.x - q.ex, y: t.y - q.ey }, can: /^shin/.test(ppPart(q.pid).role || '') ? 1 : 0 });
  }
  return out;
}
// điểm (x, y) trên khung có nằm trong hình đang hiện của mảnh u không
function ckOn(u, q, M, x, y) { const im = ppImg(u, q), l = mApply(mInv(M[u.id]), x, y), a = Math.floor(l.x - im.x), b = Math.floor(l.y - im.y); return a >= 0 && b >= 0 && a < im.c.width && b < im.c.height && ppAlphaH(im.holder)[b * im.c.width + a] > 30; }
function ckGap(cx) {   // 🔗 đầu mảnh rời khỏi khớp của mảnh cha, xa hơn phần đầu tròn còn che được. Dời ít (≤ 3% chiều cao, vai ≤ `CK_NEAR` vì 🥋 tự vặn vai để với tới) mà 2 hình vẫn đè lên nhau ở chỗ khớp = nhìn vẫn dính, không báo
  const out = [];
  for (const r of cx.roots) {
    const L = lyrParts(r.id).filter(p => { const u = p.parent && ppPart(p.parent); return u && p.c && u.c && !u.pinr && !p.psh && !p.fw && !p.tg && p.role !== 'eyes' && p.role !== 'mouth' && !ppJEInside(p); }); if (!L.length) continue;
    for (const i of cx.idx) {
      const P = cx.P[i], M = cx.M[i]; if (!mcShown(P, r.id)) continue; const tall = mcTall(S.frames[i], r.id), k = ckKey(i, r), arm = k ? FG_SHOULDER * k.s + 1 : 0;   // 🦶 vặn thân 1 mảnh = app cố ý dời khớp vai tới mức này
      for (const p of L) {
        const q = (P && P[p.id]) || {}, u = ppPart(p.parent), uq = (P && P[u.id]) || {}; if (q.h || q.ph || q.tgh || uq.h || uq.ph) continue;
        const j = ppAltJoint(u, P, p.role) || { x: 0, y: 0 }, at = mcW(M, p, { x: p.px, y: p.py }), was = mApply(M[u.id], p.px + j.x, p.py + j.y), d = Math.hypot(at.x - was.x, at.y - was.y);
        if (d <= Math.max(4, 0.01 * tall) || d <= 0.6 * ppJECapR(p) * Math.hypot(M[p.id][0], M[p.id][1]) || (d <= arm && /^arm/.test(p.role || '')) || (d <= (/^arm/.test(p.role || '') ? CK_NEAR : 0.03) * tall && (ckOn(u, uq, M, at.x, at.y) || ckOn(p, q, M, was.x, was.y)))) continue;
        out.push({ i, rid: r.id, pid: p.id, kind: 'gap', sev: 'red', msg: `${lyrName(r)}: ${cgJointName(p)} rời ${Math.round(d)} px`, fix: 'đưa mảnh về đúng khớp', at, was, can: q.dx || q.dy ? 1 : 0 });
      }
    }
  }
  return out;
}
// 🗡 đạo cụ đi qua đầu / thân: phép đo nằm ở blade-contact.js (`kbThrough`); chưa có file đó thì bỏ qua
function ckPierce(cx) {
  if (typeof window.kbThrough !== 'function') return [];
  return window.kbThrough(cx.idx).filter(w => !w.ok).map(w => ({ i: w.i, rid: w.targetRootId, pid: w.targetPartId, kind: 'pierce', sev: w.own ? 'yel' : 'red', msg: w.msg, fix: 'mở Kiếm và va chạm để chỉnh tay, hoặc ✓ Cố ý', at: { x: w.x, y: w.y }, can: 0, kb: w }));
}
MC_RULES.push(ckSole, ckGap, ckPierce);

/* --- quét phim --- */
const ckRules = () => MC_RULES.filter(r => /^(mcSlide|ckSole|ckGap|ckPierce)$/.test(r.name));
function ckErrs(cx) {
  const all = []; for (const r of ckRules()) { try { all.push(...r(cx)); } catch (e) { softFail('motion-overlay:' + r.name, e); } }
  return all.filter(e => CK_KINDS.includes(e.kind) && e.sev !== 'ex' && !mcOk(S.frames[e.i], e.rid, e.kind)).sort((a, b) => a.i - b.i);
}
const ckCx = () => { const idx = S.frames.map((f, i) => i), P = [], M = []; for (const i of idx) { const o = ckPose(i); P[i] = o.P; M[i] = o.M; } return { idx, P, M, roots: ppRoots() }; };
// mọi lỗi của cả phim, tính ngay (✅ trước khi xuất)
function ckFind() { if (!S.pp || !ppRoots().length) return []; ckBegin(); return ckErrs(ckCx()); }
// các người trong phim: mỗi nhóm 🔄 góc là 1 người
function ckCast() { const m = new Map(); for (const r of ppRoots()) { if (r.prop || !lyrParts(r.id).some(p => /^(fore|shin)[LR]$/.test(p.role || ''))) continue; const k = (r.vw && r.vw.g) || r.id; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return [...m.values()]; }
function ckPoints(i, cast) {
  const f = S.frames[i], { P, M } = ckPose(i), st = stgOf(f);
  const men = cast.map(g => {
    const r = g.find(q => mcShown(P, q.id)); if (!r) return null; const o = { rid: r.id, foot: {}, wrist: {} }, k = ckKey(i, r), tall = mcTall(f, r.id), map = r.vw && r.vw.g && r.rj ? fgMapOf(r, !!((f.pp || {})[r.id] || {}).fl) : null, low = k ? 0 : ckLow(i, r.id), air = !k && ckAir(i, r.id, tall);
    for (const s of ['L', 'R']) {
      const w = map && rjHas(map.joints, 'wrist' + s) && rjAt(map.joints['wrist' + s], M), fo = mcRoleOf(r.id, 'fore' + s); if (w || fo) o.wrist[s] = w || ckTip(M, fo);
      if (k && map && st) { const q = fgSoleOf(r, map, s), v = q && mApply(M[q.p.id], q.x, q.y); if (v) o.foot[s] = { x: v.x, y: v.y, on: /^(lock|pivot)$/.test(k.g[s].m) }; continue; }
      const sh = mcRoleOf(r.id, 'shin' + s), v = sh && ckTip(M, sh); if (v) o.foot[s] = { x: v.x, y: v.y, on: !air && low - v.y <= MC_GROUND * tall };
    }
    return o;
  });
  const props = {}; for (const p of ppRoots()) { if (!p.prop || !p.c || !mcShown(P, p.id)) continue; const h = kcHolder(f, p.id); if (h && !h.bk && ppPart(h.id)) props[p.id] = mcW(M, p, kcShaft(p).b); }
  return { men, props };
}
async function ckScan() {
  const run = ++CK.run; clearTimeout(CK.t); if (!S.pp || !S.frames.length) { CK.data = null; ckSync(); return; }
  ckBegin(); const cast = ckCast(), fr = [...S.frames], pts = []; let t0 = performance.now();
  const rest = async () => { if (performance.now() - t0 < 14) return true; await new Promise(r => setTimeout(r, 0)); t0 = performance.now(); return run === CK.run && CK.on && fr.length === S.frames.length && fr.every((f, i) => f === S.frames[i]); };
  for (let i = 0; i < fr.length; i++) { ckPose(i); if (!(await rest())) return; }   // có lượt quét mới hơn (đang sửa tiếp): bỏ lượt này
  for (let i = 0; i < fr.length; i++) { pts.push(ckPoints(i, cast)); if (!(await rest())) return; }
  const errs = ckErrs(ckCx()), by = new Map(); for (const e of errs) { const id = fr[e.i].id; if (!by.has(id)) by.set(id, []); by.get(id).push(e); }
  CK.data = { fr, pts, errs, by }; ckSync();
}
function ckSoon() { if (!CK.on) return; clearTimeout(CK.t); CK.t = setTimeout(() => { if (action || stroke) ckSoon(); else ckScan(); }, 300); }

/* --- vẽ (chỉ trên màn hình) --- */
function ckText(c, t, x, y, px, col) { c.font = `bold ${13 * px}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4 * px; c.strokeStyle = '#111'; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
function ckPaint(c, i, px) {
  const D = CK.data; if (!D || D.fr[i] !== S.frames[i]) return;
  const T = frameStartTimes(), n = Math.min(D.fr.length, S.frames.length); let a = i, b = i;
  while (a > 0 && !mcSceneStart(a) && T[i] - T[a - 1] <= CK.span + 1e-6) a--; while (b + 1 < n && !mcSceneStart(b + 1) && T[b + 1] - T[i] <= CK.span + 1e-6) b++;
  const trail = (get, col, w) => {   // đã qua = nét liền, sắp tới = nét đứt; mỗi chấm = 1 frame
    let was = null; c.strokeStyle = c.fillStyle = col;
    for (let j = a; j <= b; j++) {
      const p = get(j); if (p && was) { c.globalAlpha = j <= i ? 0.95 : 0.55; c.setLineDash(j <= i ? [] : [5 * px, 5 * px]); c.lineWidth = w * px; c.beginPath(); c.moveTo(was.x, was.y); c.lineTo(p.x, p.y); c.stroke(); }
      if (p) { c.beginPath(); c.arc(p.x, p.y, (j === i ? 6 : 2.6) * px, 0, Math.PI * 2); c.fill(); if (j === i) { c.save(); c.setLineDash([]); c.lineWidth = 2 * px; c.strokeStyle = '#fff'; c.stroke(); c.restore(); } } was = p;
    }
    c.setLineDash([]); c.globalAlpha = 1;
  };
  c.save(); c.lineCap = 'round';
  D.pts[i].men.forEach((m, k) => {
    for (const s of ['L', 'R']) {
      if (CK.foot) for (let j = a; j <= b; j++) {   // mỗi lần đặt chân = 1 vệt ở chỗ tiếp đất
        const at = q => { const v = D.pts[q].men[k]; return v && v.foot[s] && v.foot[s].on ? v.foot[s] : null; }, p = at(j); if (!p || (j > a && at(j - 1))) continue;
        let e = j; while (e + 1 <= b && at(e + 1)) e++; const now = i >= j && i <= e, land = j > 0 && !mcSceneStart(j) && !at(j - 1), v = now ? at(i) : p;
        c.globalAlpha = now ? 1 : 0.45; c.fillStyle = CK_COL[s]; c.strokeStyle = now ? '#fff' : CK_COL[s]; c.lineWidth = 2 * px; c.beginPath(); c.ellipse(v.x, v.y, 17 * px, 5.5 * px, 0, 0, Math.PI * 2); if (now) c.fill(); c.stroke();
        const oth = D.pts[j].men[k].foot.L, low = s === 'R' && oth && Math.abs(oth.x - p.x) < 46 * px ? 15 * px : 0;   // 2 bàn chân sát nhau: số của chân phải xuống 1 dòng
        if (land) ckText(c, `▼ ${j + 1}`, p.x, p.y + 16 * px + low, px, CK_COL[s]);
      }
      c.globalAlpha = 1; if (CK.wrist) trail(j => { const v = D.pts[j].men[k]; return v && v.wrist[s]; }, CK_COL[s], 2.5);
    }
  });
  if (CK.tip) for (const id of new Set(D.pts.slice(a, b + 1).flatMap(q => Object.keys(q.props)))) trail(j => D.pts[j].props[id], CK_COL.tip, 3.5);
  for (const e of D.by.get(S.frames[i].id) || []) {
    c.strokeStyle = CK_COL.err; c.lineWidth = 3.5 * px; c.beginPath(); c.arc(e.at.x, e.at.y, 20 * px, 0, Math.PI * 2); c.stroke();
    const w = e.was || e.to; if (w && Math.hypot(w.x - e.at.x, w.y - e.at.y) > 2) { c.setLineDash([6 * px, 5 * px]); c.beginPath(); c.moveTo(w.x, w.y); c.lineTo(e.at.x, e.at.y); c.stroke(); c.setLineDash([]); c.fillStyle = '#fff'; c.beginPath(); c.arc(w.x, w.y, 5 * px, 0, Math.PI * 2); c.fill(); c.stroke(); }
    ckText(c, MC_KINDS[e.kind], e.at.x, e.at.y - 32 * px, px, '#ff8a80');
  }
  c.restore();
}
function ckDraw(c, px) { if (CK.on && !HC && !ppSetup && !skMode) ckPaint(c, S.cur, px); }
function ckDrawPlay(c, i, tIn, tsec, px) {
  if (!CK.on) return; const m = camAt(i, tIn), k = camFx(i, tIn); c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
  camApply(c, { z: m.z, x: m.x + k.ox, y: m.y + k.oy, r: m.r }, (S.frames[i].shake || 0) + k.sh, tsec, i); ckPaint(c, i, px / Math.max(1, m.z || 1)); c.restore();
}

/* --- dấu ở dòng frame, thanh tua, thanh #ckBar --- */
function ckBadges() {
  const by = CK.on && CK.data ? CK.data.by : null;
  for (const f of S.frames) { if (!f.el) continue; const L = by && by.get(f.id); let d = f.el.querySelector('.ckb'); if (!L) { if (d) d.remove(); continue; } if (!d) { d = document.createElement('span'); d.className = 'ckb'; f.el.append(d); } d.textContent = [...new Set(L.map(e => MC_KINDS[e.kind].split(' ')[0]))].join(''); d.title = L.map(e => e.msg).join('\n'); }
}
function ckStrip() { if (CK.on) { ckBadges(); ckSoon(); } }
function ckScrubDraw(x, w, h, T, tot) {
  if (!CK.on || !CK.data) return; x.fillStyle = CK_COL.err;
  S.frames.forEach((f, i) => { if (CK.data.by.has(f.id)) x.fillRect(T[i] / tot * w, h - 5, Math.max(2, (T[i + 1] - T[i]) / tot * w), 5); });
}
const ckBar = document.createElement('div'); ckBar.id = 'ckBar'; ckBar.hidden = true;
ckBar.innerHTML = `<button class="chip small" data-ck="foot">▼ Tiếp đất</button><button class="chip small" data-ck="wrist">〰 Cổ tay</button><button class="chip small" data-ck="tip">🗡 Mũi vũ khí</button><button class="chip small" data-ck="span"></button>
<button class="chip small" data-ck="prev" aria-label="Frame lỗi trước">◀</button><button class="chip small" data-ck="list" id="ckSum"></button><button class="chip small" data-ck="next" aria-label="Frame lỗi sau">▶</button><button class="chip small" data-ck="off" aria-label="Tắt lớp xem kiểm tra">✕</button>`;
document.getElementById('stage').append(ckBar);
function ckPlace() {   // giữa phần khung còn trống: không che bảng Ghép / bảng bên, nằm dưới thanh nét / vùng chọn
  if (ckBar.hidden) return; const b = freeBand(), r = stage.getBoundingClientRect(); let top = 8;
  for (const id of CK_TOPS) { const e = document.getElementById(id); if (!e || e.hidden || !e.offsetParent) continue; const q = e.getBoundingClientRect(); if (q.height && q.top - r.top < 60) top = Math.max(top, q.bottom - r.top + 6); }
  ckBar.style.left = `${(b.x + b.w / 2) / DPR}px`; ckBar.style.maxWidth = `${b.w / DPR - 16}px`; ckBar.style.top = `${top}px`; refitSoon();
}
const CK_TOPS = ['vecbar', 'selbar', 'lassobar', 'refbar'];
{ const ro = new ResizeObserver(ckPlace), mo = new MutationObserver(ckPlace); for (const id of ['stage', 'ppbar', 'lyrPanel', ...CK_TOPS]) { const e = document.getElementById(id); if (!e) continue; ro.observe(e); mo.observe(e, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] }); } }
function ckSync() {
  ckBar.hidden = !CK.on; const n = CK.data ? CK.data.by.size : 0, b = k => ckBar.querySelector(`[data-ck="${k}"]`);
  for (const k of ['foot', 'wrist', 'tip']) b(k).classList.toggle('on', !!CK[k]); b('span').textContent = CK_SPANS.find(q => q[0] === CK.span)[1];
  b('list').textContent = !CK.data ? 'Đang kiểm tra…' : n ? `🔴 ${n} frame lỗi` : '✅ Không có lỗi'; b('list').classList.toggle('bad', n > 0); b('prev').disabled = b('next').disabled = !n;
  ckBadges(); scrubDraw(); requestRender(); if (ckBar.hidden) refitSoon(); else ckPlace();
}
function ckGo(dir) {
  const D = CK.data; if (!D) return; const L = S.frames.map((f, i) => (D.by.has(f.id) ? i : -1)).filter(i => i >= 0); if (!L.length) return;
  const i = dir > 0 ? L.find(q => q > S.cur) ?? L[0] : L.filter(q => q < S.cur).pop() ?? L[L.length - 1]; if (playing) stopPlay();
  selectFrame(i); const e = D.by.get(S.frames[i].id)[0]; toast(`Frame ${i + 1} · ${MC_KINDS[e.kind]}: ${e.msg}`, 3500);
}
function ckSet(on) {
  CK.on = !!on; if (on && !(S.pp && ppRoots().length)) { CK.on = false; toast('Chưa có nhân vật ghép để kiểm tra'); }
  if (!CK.on) { CK.run++; clearTimeout(CK.t); CK.data = null; } ckSync(); return CK.on ? ckScan() : Promise.resolve();
}
ckBar.addEventListener('click', e => {
  const k = (e.target.closest('[data-ck]') || { dataset: {} }).dataset.ck; if (!k) return;
  if (k === 'off') ckSet(false); else if (k === 'prev' || k === 'next') ckGo(k === 'next' ? 1 : -1); else if (k === 'list') { if (playing) stopPlay(); mcDialog(); }
  else { if (k === 'span') CK.span = CK_SPANS[(CK_SPANS.findIndex(q => q[0] === CK.span) + 1) % CK_SPANS.length][0]; else CK[k] = CK[k] ? 0 : 1; ckKeep(); ckSync(); }
});
