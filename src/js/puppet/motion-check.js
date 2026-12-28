/* ===== 🔎 Kiểm tra chuyển động (Frame VL J2): Menu → Nhân vật `mcheck`, 🔎 → `mcDialog`.
   `mcRun(o)` chạy `MC_RULES` (thêm luật = thêm 1 hàm `(cx) → [lỗi]`) trên mọi frame (hoặc frame ☑) của mọi nhân vật đang hiện:
   lỗi = {id, i (chỉ số frame), fid, rid, kind, sev: red|yel, msg, fix (chữ gợi ý), at: {x, y} trên khung, can (sửa tự động được)}.
   📐 `lim` góc khớp vượt 📐 Giới hạn góc (máy đang tự kẹp khi vẽ nên chuyển động bị khựng) · ⇄ `bend` gối / khuỷu gập ngược phía
   gập của đa số frame · 🦶 `slide` bàn chân đang đứng trên đất trượt giữa 2 frame liền nhau cùng cảnh · 🎯 `hit` mốc va chạm của
   🔊 Kho tiếng (clip `kx` có x, y) mà không bàn tay / bàn chân nào chạm tới · 🗡 `prop` đạo cụ đang trong tay ở frame trước, frame
   này rời xa mọi bàn tay mà không có 🥢 tháo ra · 🎥 `cam` nhân vật đang hiện mà ra hẳn ngoài khung camera.
   Cố ý: frame có 🤪 `jx` (tắt giới hạn) thì `lim`/`bend` là phóng đại cố ý, không báo lỗi; ✓ Cố ý = `f.pp[gốc].mok[kind] = 1`
   (trường của tư thế nên undo / lưu / ZIP tự mang, frame thành keyframe của layer để dáng không đổi).
   🔧 Sửa = `mcFixOne` (1 bước `ppSnapStep`), 🔧 Sửa tất cả = `mcFixAll` (1 bước) rồi kiểm tra lại: "Trước N → Sau M", ✓ Giữ / ↶ Huỷ.
   Tới = chọn frame + vòng đỏ `mcDraw` ở chỗ lỗi trên khung (renderPP, chỉ màn hình sửa). Tiền tố `mc`. ===== */
const MC = { list: null, mark: null, last: null };
let MC_OUT = null;   // kết quả lần kiểm tra cuối (cho test / báo cáo)
const MC_KINDS = { lim: '📐 Vượt giới hạn góc', bend: '⇄ Gập ngược', slide: '🦶 Trượt chân', gap: '🔗 Khớp rời', hit: '🎯 Đòn chưa chạm', prop: '🗡 Vũ khí rời tay', pierce: '⚔ Xuyên người', cam: '🎥 Ra khỏi khung' };
const MC_SLIDE = 0.015, MC_GROUND = 0.02, MC_REACH = 0.06, MC_GRIP = 0.08;
const mcRoleOf = (rid, r) => lyrParts(rid).find(p => p.role === r);
const mcW = (M, p, pt) => mApply(M[p.id], pt.x, pt.y);
function mcShown(P, rid) { const r = ppPart(rid); if (!r || r.lh) return false; const q = P && P[rid]; return !(q && q.h); }
function mcOk(f, rid, kind) { const q = f.pp && f.pp[rid]; return !!(q && q.mok && q.mok[kind]); }
function mcFree(f, rid) { const q = f.pp && f.pp[rid]; return !!(q && q.jx); }
function mcTall(f, rid) { try { return kcTall(f, rid) || H * 0.5; } catch (e) { softFail('motion-check:tall', e); return H * 0.5; } }
function mcCross(M, up, lo) { const a = mcW(M, up, { x: up.px, y: up.py }), b = mcW(M, lo, { x: lo.px, y: lo.py }), c = mcW(M, lo, ppTipOf(lo)); const v = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x), L = Math.hypot(c.x - a.x, c.y - a.y) || 1; return { v: v / (L * L), b, c }; }
function mcSceneStart(i) { return i === 0 || !!S.frames[i].scene; }
// cx = {idx: chỉ số frame được kiểm tra, P[i], M[i], roots}
const MC_RULES = [
  function mcLim(cx) {   // 📐
    const out = [];
    for (const i of cx.idx) { const f = S.frames[i], P = cx.P[i];
      for (const r of cx.roots) { if (!mcShown(P, r.id)) continue;
        for (const p of lyrParts(r.id)) { const g = jlRange(p), q = f.pp && f.pp[p.id]; if (!g || !q || q.ws || q.r == null) continue;
          const n = jlClampR(p, q.r), d = Math.abs(jlWrap(q.r - n)); if (d < 3) continue;
          const at = mcW(cx.M[i], p, { x: p.px, y: p.py });
          out.push({ i, rid: r.id, pid: p.id, kind: 'lim', sev: mcFree(f, r.id) ? 'ex' : 'red', msg: `${lyrName(r)}: ${(p.role && PP_ROLES[p.role]) || p.name || "mảnh"} quay ${Math.round(q.r)}°, giới hạn ${g[0]}…${g[1]}° (lệch ${Math.round(d)}°)`, fix: `kẹp về ${Math.round(n)}°`, at, can: 1 });
        } } }
    return out;
  },
  function mcBend(cx) {   // ⇄ phía gập của đa số frame
    const out = [];
    for (const r of cx.roots) for (const lr of ['foreL', 'foreR', 'shinL', 'shinR']) {
      const lo = mcRoleOf(r.id, lr), up = lo && ppPart(lo.parent); if (!lo || !up) continue;
      const vs = cx.idx.map(i => mcShown(cx.P[i], r.id) ? mcCross(cx.M[i], up, lo) : null);
      let pos = 0, neg = 0; for (const c of vs) if (c && Math.abs(c.v) > 0.05) { if (c.v > 0) pos++; else neg++; }
      if (pos + neg < 3 || Math.min(pos, neg) * 3 > pos + neg) continue;   // không rõ phía nào là chuẩn
      const want = pos > neg ? 1 : -1;
      cx.idx.forEach((i, k) => { const c = vs[k]; if (!c || Math.sign(c.v) === want || Math.abs(c.v) < 0.06) return;
        const f = S.frames[i];
        out.push({ i, rid: r.id, pid: lo.id, kind: 'bend', sev: mcFree(f, r.id) ? 'ex' : 'red', msg: `${lyrName(r)}: ${/^fore/.test(lr) ? 'khuỷu tay' : 'đầu gối'} ${/L$/.test(lr) ? 'trái' : 'phải'} gập ngược với các frame khác`, fix: 'gập sang phía kia, bàn tay / bàn chân giữ chỗ', at: c.b, can: 1 }); });
    }
    return out;
  },
  function mcSlide(cx) {   // 🦶
    const out = [];
    for (const r of cx.roots) for (const sd of ['L', 'R']) {
      const lo = mcRoleOf(r.id, 'shin' + sd), lo2 = mcRoleOf(r.id, 'shin' + (sd === 'L' ? 'R' : 'L')); if (!lo || !ppPart(lo.parent)) continue;
      for (const i of cx.idx) { if (mcSceneStart(i)) continue; const a = i - 1, f = S.frames[i];
        if (!cx.P[a] || !mcShown(cx.P[a], r.id) || !mcShown(cx.P[i], r.id)) continue;
        if (ckKey(a, r) || ckKey(i, r) || JSON.stringify(c3Of(S.frames[a])) !== JSON.stringify(c3Of(f))) continue;   // đế khoá 3D: đo ở ckSole; 🎥 máy 3D vừa dời: hình trôi theo máy, không phải trượt
        const hg = mcTall(f, r.id), feet = j => { const A = mcW(cx.M[j], lo, ppTipOf(lo)), B = lo2 ? mcW(cx.M[j], lo2, ppTipOf(lo2)) : A; return { A, gy: Math.max(A.y, B.y) }; };
        const F0 = feet(a), F1 = feet(i), tg = MC_GROUND * hg;
        if (F0.gy - F0.A.y > tg || F1.gy - F1.A.y > tg || Math.abs(F1.A.y - F0.A.y) > tg) continue;   // không đứng trên đất ở cả 2 frame
        const d = Math.abs(F1.A.x - F0.A.x); if (d <= Math.max(4, MC_SLIDE * hg) || (ckAir(a, r.id, hg) && ckAir(i, r.id, hg))) continue;
        if (lo2 && sd === 'R') { const o0 = mcW(cx.M[a], lo2, ppTipOf(lo2)), o1 = mcW(cx.M[i], lo2, ppTipOf(lo2)); if (Math.abs((o1.x - o0.x) - (F1.A.x - F0.A.x)) < 0.3 * d && F0.gy - o0.y <= tg && F1.gy - o1.y <= tg) continue; }   // cả 2 chân trượt cùng nhau: đã báo 1 lần ở chân trái
        const both = lo2 && sd === 'L' && (() => { const o0 = mcW(cx.M[a], lo2, ppTipOf(lo2)), o1 = mcW(cx.M[i], lo2, ppTipOf(lo2)); return Math.abs((o1.x - o0.x) - (F1.A.x - F0.A.x)) < 0.3 * d && F0.gy - o0.y <= tg && F1.gy - o1.y <= tg; })();
        if (both) { out.push({ i, rid: r.id, kind: 'slide', sev: 'red', msg: `${lyrName(r)}: cả người trượt ${Math.round(d)} px mà 2 bàn chân vẫn đứng trên đất (so với frame ${a + 1})`, fix: 'dời cả người về chỗ frame trước', at: F1.A, sh: { x: F0.A.x - F1.A.x, y: 0 }, can: 1 }); continue; }
        out.push({ i, rid: r.id, pid: lo.id, kind: 'slide', sev: 'red', msg: `${lyrName(r)}: bàn chân ${sd === 'L' ? 'trái' : 'phải'} đang đứng mà trượt ${Math.round(d)} px so với frame ${a + 1}`, fix: 'đặt bàn chân về chỗ frame trước (IK)', at: F1.A, to: { x: F0.A.x, y: F0.A.y }, can: 1 });
      }
    }
    return out;
  },
  function mcHit(cx) {   // 🎯 mốc va chạm của Kho tiếng
    const out = [], want = new Set(cx.idx);
    for (const c of (S.audio && S.audio.sfx) || []) {
      if (!c.kx || c.x == null || c.y == null || !/hit|block/.test(c.kx)) continue;
      const i = S.frames.findIndex(f => f.id === c.frameId); if (i < 0 || !want.has(i)) continue;
      let best = null;
      for (const r of cx.roots) { if (!mcShown(cx.P[i], r.id)) continue;
        for (const lr of ['foreL', 'foreR', 'shinL', 'shinR']) { const lo = mcRoleOf(r.id, lr); if (!lo) continue; const t = mcW(cx.M[i], lo, ppTipOf(lo)), d = Math.hypot(t.x - c.x, t.y - c.y); if (!best || d < best.d) best = { d, r, lo }; } }
      if (!best || best.d <= MC_REACH * H) continue;
      const up = ppPart(best.lo.parent), M = cx.M[i], sh = up && mcW(M, up, { x: up.px, y: up.py }), el = mcW(M, best.lo, { x: best.lo.px, y: best.lo.py }), tp = mcW(M, best.lo, ppTipOf(best.lo));
      const reach = !!sh && Math.hypot(c.x - sh.x, c.y - sh.y) <= 0.98 * (Math.hypot(el.x - sh.x, el.y - sh.y) + Math.hypot(tp.x - el.x, tp.y - el.y));
      out.push({ i, rid: best.r.id, pid: best.lo.id, kind: 'hit', sev: 'red', msg: `Mốc ${c.kx === 'block' ? 'đỡ' : 'trúng'} đòn ở frame ${i + 1}: tay / chân gần nhất (${lyrName(best.r)}) còn cách ${Math.round(best.d)} px`, fix: reach ? 'đưa tay / chân đó tới điểm chạm (IK)' : 'xa quá tầm tay: cho người đánh bước tới (🥋 ☑ Căn điểm chạm) hoặc dời mốc tiếng', at: { x: c.x, y: c.y }, to: { x: c.x, y: c.y }, can: reach ? 1 : 0 });
    }
    return out;
  },
  function mcProp(cx) {   // 🗡 đạo cụ rời tay
    const out = [], hands = i => { const o = []; for (const r of cx.roots) { if (!mcShown(cx.P[i], r.id)) continue; for (const lr of ['foreL', 'foreR']) { const lo = mcRoleOf(r.id, lr); if (lo) o.push(mcW(cx.M[i], lo, ppTipOf(lo))); } } return o; };
    for (const p of S.pp.parts) {
      const m = p.parent ? null : prOf(p); if (!m) continue;
      const grip = i => { const im = p.c && ppImg(p, cx.P[i] && cx.P[i][p.id]); return im ? mcW(cx.M[i], p, { x: im.x + m.g.x * im.c.width, y: im.y + m.g.y * im.c.height }) : null; };
      for (const i of cx.idx) { if (mcSceneStart(i) || !cx.P[i - 1] || !mcShown(cx.P[i], p.id) || !mcShown(cx.P[i - 1], p.id)) continue;
        const near = j => { const g = grip(j); if (!g) return Infinity; let d = Infinity; for (const h of hands(j)) d = Math.min(d, Math.hypot(h.x - g.x, h.y - g.y)); return d; };
        const lim = MC_GRIP * H, d1 = near(i);
        if (d1 <= lim || near(i - 1) > lim) continue;
        const q = S.frames[i].pp && S.frames[i].pp[p.id]; if (q && (q.tgo || q.tgh === null)) continue;   // 🥢 đã tháo / ⬇ thả ra = cố ý
        out.push({ i, rid: p.id, kind: 'prop', sev: 'yel', msg: `${lyrName(p)} đang trong tay ở frame ${i}, frame ${i + 1} cách bàn tay gần nhất ${Math.round(d1)} px`, fix: 'chọn người cầm → 🤲 Cầm lại (Thuộc tính → Layer), hoặc ✓ Cố ý nếu là ném / thả', at: grip(i), can: 0 });
      }
    }
    return out;
  },
  function mcCam(cx) {   // 🎥
    const out = [];
    for (const r of cx.roots) { if (r.prop) continue;
      let prev = true;
      for (const i of cx.idx) { const f = S.frames[i];
        if (!mcShown(cx.P[i], r.id)) { prev = true; continue; }
        const b = ppBoxOf(f, r.id); if (!b) continue;
        const cs = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(([x, y]) => mApply(b.M, x, y)), bx = { x0: Math.min(...cs.map(c => c.x)), x1: Math.max(...cs.map(c => c.x)), y0: Math.min(...cs.map(c => c.y)), y1: Math.max(...cs.map(c => c.y)) };
        const k = camBox(camAt(i, 0)), out1 = bx.x1 < k.cx - k.hw || bx.x0 > k.cx + k.hw || bx.y1 < k.cy - k.hh || bx.y0 > k.cy + k.hh;
        if (out1 && prev) out.push({ i, rid: r.id, kind: 'cam', sev: 'yel', msg: `${lyrName(r)} đang hiện mà nằm hẳn ngoài khung camera từ frame ${i + 1}`, fix: '🎯 Camera bám nhân vật (tab Camera), hoặc 🙈 ẩn ở các frame đó', at: { x: (bx.x0 + bx.x1) / 2, y: (bx.y0 + bx.y1) / 2 }, can: 0 });
        prev = !out1;
      } }
    return out;
  },
];
// danh sách lỗi; o.idx = chỉ số frame (mặc định frame ☑ hoặc cả phim)
async function mcRun(o = {}) {
  const idx = o.idx || (msel.size ? mselIdx() : S.frames.map((f, i) => i)), roots = ppRoots(), P = [], M = [];
  ckBegin(); const need = new Set(); for (const i of idx) { need.add(i); if (i > 0) need.add(i - 1); }
  for (const i of need) { const f = S.frames[i]; if (!f) continue; const o = ckPose(i); P[i] = o.P; M[i] = o.M; }
  MC.idx = idx; const cx = { idx, P, M, roots }, all = [];
  if (roots.length) for (const rule of MC_RULES) { try { all.push(...rule(cx)); } catch (e) { softFail('motion-check:' + rule.name, e); } }
  const list = all.filter(e => !mcOk(S.frames[e.i], e.rid, e.kind)).map((e, k) => ({ ...e, id: k + 1, fid: S.frames[e.i].id }));
  list.sort((a, b) => (a.i - b.i) || ((a.sev === 'red' ? 0 : a.sev === 'yel' ? 1 : 2) - (b.sev === 'red' ? 0 : b.sev === 'yel' ? 1 : 2)));
  const ok = all.length - list.length;
  MC_OUT = { list, n: list.filter(e => e.sev !== 'ex').length, ex: list.filter(e => e.sev === 'ex').length, marked: ok, frames: idx.length };
  MC.list = list; return MC_OUT;
}
// sửa 1 lỗi ngay trên frame (không đẩy undo; gọi trong ppSnapStep)
function mcApply(e) {
  const f = S.frames.find(x => x.id === e.fid); if (!f || !e.can) return false;
  const p = e.pid && ppPart(e.pid);
  if (e.kind === 'lim' && p) { const q = ppQ(f, p.id); q.r = jlClampR(p, q.r); }
  else if (e.kind === 'bend' && p) { const T = fcWorld(f, p, ppTipOf(p)); for (let k = 0; k < 4; k++) ppIKDrag(p, T, f, !k); }
  else if (e.kind === 'gap' && p) { const q = ppQ(f, p.id); q.dx = q.dy = 0; }
  else if (e.kind === 'slide' && e.sh) fcShift(f, e.rid, e.sh.x, e.sh.y);
  else if ((e.kind === 'slide' || e.kind === 'hit') && p && e.to) fcIK(f, p, e.to, 1);
  else return false;
  ppMarkKey(f, e.rid); f.ver++; return true;
}
async function mcFixOne(e) { let n = 0; await ppSnapStep(() => { n = mcApply(e) ? 1 : 0; }); return n; }
async function mcFixAll(list) {
  const todo = (list || MC.list || []).filter(e => e.can && e.sev !== 'ex'); let n = 0;
  if (!todo.length) return 0;
  await ppSnapStep(async () => {
    for (const e of todo) if (e.kind !== 'slide' && mcApply(e)) n++;
    // trượt chân: sửa frame sớm nhất của mỗi bàn chân rồi đo lại, vì frame sau phải so với chỗ MỚI của frame trước
    const tried = new Map(), was = e => [e.i, e.rid, e.pid].join('|');   // chân với không tới: thử 3 lần rồi thôi
    for (let g = 0; g < 200; g++) {
      ppRetween(); const o = await mcRun({ idx: MC.idx }), seen = new Set(), now = o.list.filter(e => e.kind === 'slide' && e.can && (tried.get(was(e)) || 0) < 3 && !seen.has(e.rid + (e.pid || '')) && seen.add(e.rid + (e.pid || '')));
      if (!now.length) break; let k = 0; for (const e of now) { const c = tried.get(was(e)) || 0; tried.set(was(e), c + 1); if (mcApply(e)) { k++; if (!c) n++; } } if (!k) break;
    }
  });
  return n;
}
async function mcMarkOk(e) {
  if (e.kb) { await window.kbMarkOk(e.kb, true); return; }   // ⚔ đánh dấu ở blade-contact.js
  await ppSnapStep(() => { const f = S.frames.find(x => x.id === e.fid); if (!f) return; const q = ppQ(f, e.rid); q.mok = { ...(q.mok || {}), [e.kind]: 1 }; ppMarkKey(f, e.rid); f.ver++; });
}
async function mcGo(e) {
  setTool('puppet'); const i = S.frames.findIndex(f => f.id === e.fid); if (i >= 0) await selectFrame(i);
  MC.mark = { fid: e.fid, x: e.at ? e.at.x : W / 2, y: e.at ? e.at.y : H / 2 }; requestRender();
  toast(`🔎 ${MC_KINDS[e.kind]}: ${e.msg}`, 4000);
}
function mcDraw(c, f, px) {
  const m = MC.mark; if (!m || m.fid !== f.id || playing) return;
  c.save(); c.lineWidth = 4 * px; c.strokeStyle = '#ff3b30'; c.setLineDash([8 * px, 6 * px]);
  c.beginPath(); c.arc(m.x, m.y, 34 * px, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
  c.lineWidth = 2 * px; c.strokeStyle = '#fff'; c.beginPath(); c.arc(m.x, m.y, 30 * px, 0, Math.PI * 2); c.stroke(); c.restore();
}
function mcRowsHtml(list) {
  if (!list.length) return '<p class="lbl">✅ Không thấy lỗi nào.</p>';
  return list.slice(0, 150).map(e => `<div class="mrow mcRow" data-mci="${e.id}" style="gap:6px;align-items:center;border-bottom:1px solid var(--line);padding:4px 0">
<span style="min-width:64px">${e.sev === 'red' ? '🔴' : e.sev === 'yel' ? '🟡' : '🤪'} F${e.i + 1}</span>
<span style="flex:1"><b>${escHtml(MC_KINDS[e.kind])}</b>${e.sev === 'ex' ? ' <i>(phóng đại cố ý: 🤪 đã tắt giới hạn)</i>' : ''}<br>${escHtml(e.msg)}<br><span class="lbl">Gợi ý: ${escHtml(e.fix)}</span></span>
<button class="chip small" data-mcgo="${e.id}">Tới</button>${e.can && e.sev !== 'ex' ? `<button class="chip small" data-mcfix="${e.id}">🔧 Sửa</button>` : ''}${e.kb ? `<button class="chip small" data-mckb="${e.id}">⚔ Chỉnh…</button>` : ''}${e.sev !== 'ex' ? `<button class="chip small" data-mcok="${e.id}">✓ Cố ý</button>` : ''}</div>`).join('') + (list.length > 150 ? `<p class="lbl">… và ${list.length - 150} chỗ nữa</p>` : '');
}
async function mcDialog() {
  if (!ppRoots().length) { toast('🔎 Chưa có nhân vật'); return; }
  const r0 = await mcRun(), scope = msel.size ? `${msel.size} frame ☑` : 'cả phim';
  let kept = null;   // {before, after} sau 🔧 Sửa tất cả, chờ ✓ Giữ / ↶ Huỷ
  const sum = o => `${scope}: <b>${o.n}</b> lỗi cần xem${o.ex ? `, ${o.ex} chỗ phóng đại cố ý (🤪)` : ''}${o.marked ? `, ${o.marked} chỗ đã đánh dấu ✓ Cố ý` : ''}.`;
  await modal({ title: '🔎 Kiểm tra chuyển động',
    html: `<p class="lbl" style="margin-top:0">Tìm khớp quá giới hạn, gối / khuỷu gập ngược, chân trượt, khớp rời, đòn chưa chạm, vũ khí rời tay, nhân vật ra khỏi khung camera.</p>
<div class="mrow"><button class="chip small" id="mcView">👁 Xem trên khung vẽ</button></div>
<div id="mcSum">${sum(r0)}</div><div id="mcCmp" class="lbl" style="min-height:1.2em"></div>
<div id="mcList" style="max-height:46vh;overflow:auto;margin-top:6px">${mcRowsHtml(r0.list)}</div>`,
    onOpen: ov => {
      const refresh = async () => { const o = await mcRun(); ov.querySelector('#mcSum').innerHTML = sum(o); ov.querySelector('#mcList').innerHTML = mcRowsHtml(o.list); return o; };
      ov.querySelector('#mcList').addEventListener('click', async ev => {
        const b = ev.target.closest('[data-mcgo],[data-mcfix],[data-mcok],[data-mckb]'); if (!b) return;
        if (b.dataset.mckb) { ov.querySelector('.btns button').click(); window.kbDialog(); return; }
        const e = (MC.list || []).find(x => String(x.id) === (b.dataset.mcgo || b.dataset.mcfix || b.dataset.mcok)); if (!e) return;
        if (b.dataset.mcgo) { ov.querySelector('.btns button').click(); await mcGo(e); return; }
        const n0 = MC_OUT.n;
        if (b.dataset.mcfix) await mcFixOne(e); else await mcMarkOk(e);
        const o = await refresh(); ov.querySelector('#mcCmp').textContent = `${b.dataset.mcfix ? '🔧 Đã sửa' : '✓ Đã đánh dấu cố ý'} (↶ để hoàn tác). Trước ${n0} → Sau ${o.n}`;
      });
      ov.querySelector('#mcView').addEventListener('click', () => { ov.querySelector('.btns button').click(); ckSet(true); });
      ov.querySelector('.mcFixAllB').addEventListener('click', async () => {
        if (kept) return; const before = MC_OUT.n, n = await mcFixAll(); if (!n) { ov.querySelector('#mcCmp').textContent = 'Không có lỗi nào sửa tự động được.'; return; }
        const o = await refresh(); kept = { before, after: o.n };
        ov.querySelector('#mcCmp').innerHTML = `🔧 Đã sửa ${n} chỗ. Trước <b>${before}</b> → Sau <b>${o.n}</b>. <button class="chip small" id="mcKeep">✓ Giữ</button> <button class="chip small" id="mcUndo">↶ Huỷ</button>`;
        ov.querySelector('#mcKeep').addEventListener('click', () => { kept = null; ov.querySelector('#mcCmp').textContent = `✓ Đã giữ. Còn ${o.n} lỗi.`; });
        ov.querySelector('#mcUndo').addEventListener('click', async () => { undo(); kept = null; const o2 = await refresh(); ov.querySelector('#mcCmp').textContent = `↶ Đã huỷ phần sửa. Còn ${o2.n} lỗi.`; });
      });
    },
    buttons: [{ label: 'Đóng', value: null }, { label: '🔧 Sửa tất cả', cls: 'mcFixAllB', action: () => false }] });
  MC.last = MC_OUT;
}

// Accumulated travel in scene pixels. Camera cuts do not reset a planted foot.
function elMeasure(rid) {
  const views={},active={},phases=[];
  S.frames.forEach((f,i)=>{
    const q=f.pp?.[rid]?.elFeet, M=q&&ppMats(f.pp);
    if(q&&!views[q.face])views[q.face]=mspCast(rid,-1,null,q.face).c?.body;
    const B=q&&views[q.face];
    for(const k of ['L','R']){
      if(!B||q?.[k]!=='flat'){delete active[k];continue}
      const p=B['sole'+k]||B['shin'+k], pt=mspAt(M,p,ppTipOf(p));
      if(!active[k]||active[k].face!==q.face){
        active[k]={k,face:q.face,start:i,end:i,travel:0,last:pt};
        phases.push(active[k]);
      }
      const a=active[k];a.travel+=mspFar(pt,a.last);a.last=pt;a.end=i;
    }
  });
  return phases;
}
function elLanding(x){
  const i=clipFrame(x,'sfx'), rid=x.elActor;
  if(i<1||!ppPart(rid)||ppOffAt(S.frames[i],rid))return false;
  const [a,b]=S.frames.slice(i-1,i+1);
  const body=mspCast(rid,-1,null,b.pp?.[rid]?.elFeet?.face||1).c?.body;
  return ['L','R'].some(k=>{
    if(a.pp?.[rid]?.elFeet?.[k]!=='swing'||b.pp?.[rid]?.elFeet?.[k]!=='flat')return false;
    const p=body?.['shin'+k]; if(!p)return false;
    const at=f=>mspAt(ppMats(f.pp),p,ppTipOf(p));
    return mspFar(at(a),at(b))>.00001;
  });
}
