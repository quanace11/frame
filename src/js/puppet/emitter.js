/* ===== 🍂 Hạt từ hình: lá, bụi từ PNG hoặc mảnh chọn (Frame VL E5) =====
   MỘT layer = cả đám hạt: mảnh gốc có `p.em = {on, k: fall|land, n, sz, sp, rot, wind, o, z: -1|0|1, zc, seed}` (qua
   ppPartMeta, object mới mỗi lần đổi qua `emSet` → undo tự động). Hình của layer (`ppImg`) là hình mỗi hạt; layer KHÔNG vẽ
   như ảnh và không bắt chạm (`ppHit` bỏ qua), chỉ vẽ hạt (`emDraw` trong drawOne). Hiện ở frame nào = 📍 Hiện ở… của layer.
   - `fall` 🍂 rơi khắp khung: hạt j = công thức đóng của (seed, j, chu kỳ c, giờ phim T): x đầu, tốc độ, lắc, xoay; gió = trôi
     ngang (gió 0 vẫn rơi). Thêm hạt không đổi chỗ các hạt đã có (13 → 30 lá: 13 lá đầu y nguyên).
   - `land` 🦶 bụi ở chân khi đáp: mỗi mốc `land` của sxEvents (người trên 🏟 sân khấu chạm sàn) = 1 chùm n hạt toả ra từ
     bàn chân, bay chậm dần, to dần, mờ dần trong `EM_LIFE` giây.
   - `zc` 🔮 phản ứng chưởng: quả chưởng (zcSolve, đường bay đã chiếu lên khung, lấy mẫu `EM_DT`) đi qua gần hạt thì hạt bị
     cuốn theo hướng bay + nhấc lên, tắt dần; tắt ô này = không cuốn. Tính lại từ đầu mỗi lần vẽ, không lưu trạng thái.
   - `z` lớp: −1 Xa (nhỏ, chậm, nhạt, vẽ sau mọi layer), 0 Giữa (theo thứ tự layer), 1 Gần (to, nhanh, vẽ trên cùng) (`emOrder`).
   Giờ phim = `bkTime` (phát mượt / xuất = đồng hồ thật, khung sửa = đầu frame) nên tua, phát, xuất cùng một chỗ.
   ⭐ Mẫu: localStorage `fs-emit` = [{id, name, png (≤ EM_SPR px), em}] dùng mọi dự án; `emFromPreset` = layer mới.
   Tạo: Menu → Chèn `emit` → `emDialog` (🖼 Ảnh PNG / 🧩 Mảnh đang chọn / ⭐ Mẫu), hàng `em` ở Thuộc tính → Layer. ===== */
const EM_LIFE = 1.2, EM_DT = 1 / 60, EM_SPR = 128, EM_MAX = 80;
const EM_Z = { '-1': { s: 0.6, v: 0.6, a: 0.7, name: 'Xa (sau)' }, 0: { s: 1, v: 1, a: 1, name: 'Giữa' }, 1: { s: 1.5, v: 1.4, a: 1, name: 'Gần (trước)' } };
const EM_DEF = { on: 1, k: 'fall', n: 13, sz: 1, sp: 1, rot: 1, wind: 0.3, o: 0.9, z: 0, zc: 1, seed: 1 };
const emOn = p => !!(p && !p.parent && p.em && p.em.on && p.c);
const emR = (sd, j, c) => ptRnd(sd, j, c);   // 0..1 tất định (particles.js)
// thứ tự vẽ: Xa trước mọi layer, Gần sau cùng (giữ thứ tự bên trong)
function emOrder(order) {
  if (!S.pp || !S.pp.parts.some(p => p.em)) return order;
  const zOf = p => { const r = p.parent ? ppPart(ppCharOf(p)) : p; return r && emOn(r) ? r.em.z | 0 : 0; };
  return [...order.filter(p => zOf(p) < 0), ...order.filter(p => !zOf(p)), ...order.filter(p => zOf(p) > 0)];
}
// quả chưởng trên khung: [{t0, pts: [{t, x, y, r}]}], nhớ theo zcSig
let EM_BL = null;
function emBlasts() {
  if (!S.pp || !S.pp.parts.some(p => p.zc)) return [];
  const sg = zcSig() + JSON.stringify(S.pp.parts.map(p => p.zc || 0)); if (EM_BL && EM_BL.sg === sg) return EM_BL.v;
  const out = [];
  for (const { rid, z } of zcAll()) {
    const t0 = zcT0(z), r = t0 == null ? null : zcSolve(rid, z); if (!r) continue;
    const P = r.path, end = r.stop ? r.stop.tau : P.dur, R = Math.max(4, z.r || W * 0.03), pts = [];
    for (let tau = 0; tau <= end + 1e-9; tau += EM_DT) { const a = zcAt(P, tau / P.dur), q = c3World(stgOf(S.frames[zcIdx(t0 + tau).i]) || P.st, a.X, a.Z, a.H); if (!q.near) pts.push({ t: t0 + tau, x: q.x, y: q.y, r: R * q.s }); }
    if (pts.length > 1) out.push({ t0, pts });
  }
  EM_BL = { sg, v: out }; return out;
}
// độ dời do chưởng của 1 hạt: base(t) = chỗ hạt lúc t khi không có chưởng (cùng chu kỳ), tMin = lúc hạt bắt đầu có
function emPush(base, T, tMin, k) {
  let dx = 0, dy = 0, spin = 0;
  for (const b of emBlasts()) {
    if (T < b.t0) continue;
    let best = Infinity, bk = -1;
    for (let i = 0; i < b.pts.length; i++) { const s = b.pts[i]; if (s.t > T) break; if (s.t < tMin) continue; const q = base(s.t), d = Math.hypot(q.x - s.x, q.y - s.y) - s.r; if (d < best) { best = d; bk = i; } }
    const reach = W * 0.12 * k; if (bk < 0 || best > reach) continue;
    const s = b.pts[bk], s2 = b.pts[Math.min(b.pts.length - 1, bk + 1)], s1 = b.pts[Math.max(0, bk - 1)], ux = s2.x - s1.x, uy = s2.y - s1.y, ul = Math.hypot(ux, uy) || 1;
    const A = W * 0.3 * k * (1 - Math.max(0, best) / reach), u = T - s.t, g = 1 - Math.exp(-u / 0.3);
    dx += ux / ul * A * g; dy += uy / ul * A * g - A * 0.6 * Math.exp(-u / 0.7) * g; spin += 6 * (1 - Math.max(0, best) / reach) * g;
  }
  return { dx, dy, spin };
}
// 🙂 mốc thoại (Frame VL E6): lúc có giọng / phụ đề thì hạt không che mặt nhân vật
function emTalking(T) {
  if (typeof subAt === 'function' && subAt(T)) return true;
  for (const c of voiceClips()) { const st = clipStart(c, 'voice'), L = clipLen(c, 'voice'); if (st != null && L != null && T >= st && T < st + L) return true; }
  return false;
}
let EM_FACE = null;
function emFaces(T) {
  const k = T.toFixed(4) + '|' + wtSig(); if (EM_FACE && EM_FACE.k === k) return EM_FACE.v;
  const v = [];
  if (S.pp) {
    const { P, i, M } = wtPoseAt(T, frameStartTimes());
    for (const r of lyrRoots()) {
      const hd = lyrParts(r.id).find(q => q.role === 'head'); if (!hd || !hd.c || !M[hd.id] || !wtShown(r, P, i)) continue;
      const q = P[hd.id]; if (q && q.h) continue; const im = ppImg(hd, q);
      const c = [[im.x, im.y], [im.x + im.c.width, im.y], [im.x, im.y + im.c.height], [im.x + im.c.width, im.y + im.c.height]].map(([u, w]) => mApply(M[hd.id], u, w));
      v.push([Math.min(...c.map(o => o.x)), Math.min(...c.map(o => o.y)), Math.max(...c.map(o => o.x)), Math.max(...c.map(o => o.y))]);
    }
  }
  EM_FACE = { k, v }; return v;
}
// hạt chạm hộp mặt lúc đang thoại = ẩn, xa thêm 1 cỡ hạt = hiện đủ
function emClearFaces(out, T) {
  if (!out.length || !emTalking(T)) return out;
  const F = emFaces(T); if (!F.length) return out;
  for (const s of out) for (const [x0, y0, x1, y1] of F) { const d = Math.max(x0 - s.x, s.x - x1, y0 - s.y, s.y - y1); s.a *= clamp((d - s.r) / Math.max(1, s.r), 0, 1); }
  return out;
}
// các hạt của layer p ở giờ phim T: [{x, y, r (nửa cao), rot, a}]
function emParts(p, T) {
  const out = emParts0(p, T); return p.em && p.em.fc === 0 ? out : emClearFaces(out, T);
}
function emParts0(p, T) {
  if (!emOn(p) || T == null) return [];
  const e = p.em, L = EM_Z[e.z | 0] || EM_Z[0], n = clamp(Math.round(e.n || 13), 1, EM_MAX), sd = (e.seed | 0) * 7919 + 13, out = [];
  const base0 = Math.max(4, W * 0.025) * clamp(e.sz || 1, 0.2, 4) * L.s, al = clamp(e.o == null ? 0.9 : e.o, 0, 1) * L.a, sp = clamp(e.sp || 1, 0.1, 4) * L.v;
  const wind = clamp(e.wind || 0, -1, 1) * W * 0.25 * sp, rot = clamp(e.rot == null ? 1 : e.rot, 0, 4), k = e.zc ? L.s : 0;
  if (e.k === 'land') {
    for (const ev of sxEvents()) {
      if (ev.k !== 'land') continue; const tau = T - ev.t; if (tau < 0 || tau > EM_LIFE) continue;
      const s0 = (ev.seed | 0) ^ sd, u = tau / EM_LIFE, ease = 1 - Math.pow(1 - u, 2.2);
      for (let j = 0; j < n; j++) {
        const r1 = emR(s0, j, 1), r2 = emR(s0, j, 2), r3 = emR(s0, j, 3), side = j % 2 ? 1 : -1;
        const dist = W * (0.05 + 0.1 * r1) * ev.s * sp, x = ev.x + side * dist * ease, y = ev.y - W * 0.035 * ev.s * (0.3 + r2) * Math.sin(Math.PI * Math.min(1, u * 1.3)) - base0 * 0.4;
        const pu = k ? emPush(() => ({ x, y }), T, ev.t, k) : null;
        out.push({ x: x + (pu ? pu.dx : 0), y: y + (pu ? pu.dy : 0), r: base0 * ev.s * (0.6 + 0.8 * r3) * (0.6 + 0.8 * ease), rot: (r2 - 0.5) * 2 * rot * tau + r1 * 6 + (pu ? pu.spin : 0), a: al * clamp((1 - u) * 1.6, 0, 1) });
      }
    }
    return out;
  }
  const floor = H * 1.08, top = -H * 0.08;
  for (let j = 0; j < n; j++) {
    const v = H * 0.22 * sp * (0.7 + 0.6 * emR(sd, j, 1)), Pj = (floor - top) / v, ph = emR(sd, j, 2) * Pj, c = Math.floor((T + ph) / Pj), t0 = c * Pj - ph;   // t0 = lúc hạt này (chu kỳ c) ở mép trên
    const x0 = (emR(sd + c * 101, j, 3) * 1.3 - 0.15) * W, sw = W * 0.02 * (0.5 + emR(sd, j, 4)), fq = 1.2 + 1.5 * emR(sd, j, 5), r0 = emR(sd, j, 6) * 6, sz = base0 * (0.6 + 0.7 * emR(sd, j, 7));
    const base = t => { const tt = t - t0; return { x: x0 + wind * tt + sw * Math.sin(fq * tt + r0), y: top + v * tt }; };
    const q = base(T), pu = k ? emPush(base, T, t0, k) : null, tt = T - t0;
    out.push({ x: q.x + (pu ? pu.dx : 0), y: q.y + (pu ? pu.dy : 0), r: sz, rot: r0 + rot * (emR(sd, j, 8) - 0.5) * 3 * tt + 0.4 * Math.sin(fq * tt + r0) + (pu ? pu.spin : 0), a: al * clamp(tt / 0.25, 0, 1) });
  }
  return out;
}
// vẽ (từ drawOne, thay cho hình của layer)
function emDraw(cx, p, q, pose0, lip) {
  const T = bkTime(pose0, lip), ps = emParts(p, T); if (!ps.length) return;
  const im = ppImg(p, q), w = im.c.width, h = im.c.height, k = 1 / Math.max(1, h);
  cx.save();
  for (const s of ps) { if (s.a <= 0.01) continue; cx.globalAlpha = s.a; cx.save(); cx.translate(s.x, s.y); cx.rotate(s.rot); const sc = s.r * 2 * k; cx.scale(sc, sc); cx.drawImage(im.c, -w / 2, -h / 2); cx.restore(); }
  cx.restore();
}
/* --- tạo / chỉnh --- */
function emSet(p, o) { p.em = o ? { ...o } : null; if (!p.em) delete p.em; S.frames.forEach(f => { f.ver++; f.playKey = ''; }); scheduleSave(); requestRender(); if (typeof sdPropsSync === 'function') sdPropsSync(true); }
// hình hạt: thu về ≤ EM_SPR px, cắt sát
function emSprite(src) {
  const w0 = src.width, h0 = src.height, d = src.getContext('2d').getImageData(0, 0, w0, h0).data; let x0 = w0, y0 = h0, x1 = -1, y1 = -1;
  for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) if (d[(y * w0 + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, s = Math.min(1, EM_SPR / Math.max(cw, ch)), c = makeCanvas(Math.max(1, Math.round(cw * s)), Math.max(1, Math.round(ch * s))), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(src, x0, y0, cw, ch, 0, 0, c.width, c.height); return c;
}
// 1 layer hạt mới (1 bước undo), hiện ở mọi frame
async function emAdd(src, em, name) {
  const c = emSprite(src); if (!c) { toast('Hình trống — không có gì để làm hạt'); return null; }
  const n = (S.pp ? S.pp.parts.filter(q => q.em).length : 0) + 1, nm = name || (em && em.k === 'land' ? '🦶 Bụi (hạt) ' : '🍂 Lá (hạt) ') + n;
  let p = null;
  await ppSnapStep(async () => {
    p = { id: newId(), name: nm, lname: nm, role: '', parent: null, z: 0, ox: Math.round(W / 2 - c.width / 2), oy: Math.round(H * 0.1), px: W / 2, py: H * 0.1 + c.height / 2, c, alts: [], em: { ...EM_DEF, seed: 1 + Math.floor(emR(Date.now() | 0, 1, 1) * 9999), ...(em || {}) } };
    await encodePart(p); ppPushChar([p]);
    S.frames.forEach(f => ppOffEdit(f, o => { delete o[p.id]; }));
  });
  ppShowAdded(); return p;
}
/* --- ⭐ mẫu --- */
const emPresets = () => { try { const v = JSON.parse(localStorage.getItem('fs-emit') || '[]'); return Array.isArray(v) ? v : []; } catch (e) { softFail('emitter.js:presets', e); return []; } };
function emSavePreset(p, name) {
  const c = emSprite(p.c); if (!c) return null;
  const it = { id: newId(), name: name || lyrName(p), png: c.toDataURL('image/png'), em: { ...p.em } }, L = emPresets().filter(x => x.name !== it.name);
  L.unshift(it); try { localStorage.setItem('fs-emit', JSON.stringify(L.slice(0, 24))); } catch (e) { softFail('emitter.js:save', e); toast('Không lưu được mẫu (bộ nhớ trình duyệt đầy)'); return null; }
  return it;
}
async function emFromPreset(id) {
  const it = emPresets().find(x => x.id === id); if (!it) return null;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = it.png; });
  const c = makeCanvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0);
  return emAdd(c, it.em, it.name);
}
const emPickFile = () => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return res(null); try { const b = await createImageBitmap(f), c = makeCanvas(b.width, b.height); c.getContext('2d').drawImage(b, 0, 0); res(c); } catch (e) { softFail('emitter.js:file', e); toast('Không đọc được ảnh'); res(null); } }; i.click(); });
// hộp thoại: tạo mới (không rid) hoặc chỉnh layer hạt rid
async function emDialog(rid) {
  const p = rid && ppPart(rid);
  if (!p) {
    const sel = ppSel && ppPart(ppSel), pre = emPresets();
    const v = await modal({ title: '🍂 Hạt từ hình (lá, bụi…)', html: `<div class="lbl">Một hình sinh ra nhiều hạt trên MỘT layer (không phải chỉnh từng lá).</div>
${pre.length ? `<div class="lbl" style="margin-top:8px">⭐ Mẫu đã lưu:</div><div class="grp" style="gap:6px;flex-wrap:wrap;margin-top:4px">${pre.map(x => `<button class="chip" data-emp="${escHtml(x.id)}"><img src="${escHtml(x.png)}" style="height:22px;vertical-align:middle"> ${escHtml(x.name)}</button>`).join('')}</div>` : ''}`,
      onOpen: (ov, close) => ov.querySelectorAll('[data-emp]').forEach(b => b.addEventListener('click', () => close('p:' + b.dataset.emp))),
      buttons: [{ label: 'Huỷ', value: null }, ...(sel && sel.c ? [{ label: '🧩 Mảnh đang chọn', value: 'part' }] : []), { label: '🖼 Ảnh PNG…', value: 'file', primary: true }] });
    let q = null;
    if (v === 'file') { const c = await emPickFile(); if (c) q = await emAdd(c); }
    else if (v === 'part') { const im = ppImg(sel, ppPoseFor0(curFrame())[sel.id]); q = await emAdd(im.c); }
    else if (v && v.startsWith('p:')) q = await emFromPreset(v.slice(2));
    if (q) emDialog(q.id);
    return q;
  }
  const D = { ...EM_DEF, ...(p.em || {}) };
  const sl = (id, label, min, max, step, val) => `<label class="lbl" style="display:flex;align-items:center;gap:8px;min-height:40px">${label}<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" style="flex:1"><b id="${id}V" style="width:38px;text-align:right">${val}</b></label>`;
  const chip = (attr, val, label, on) => `<button class="chip${on ? ' on' : ''}" data-${attr}="${val}">${label}</button>`;
  const v = await modal({ title: '🍂 ' + lyrName(p),
    html: `<div class="grp" style="gap:6px;margin-bottom:6px">${chip('emk', 'fall', '🍂 Rơi khắp khung', D.k === 'fall')}${chip('emk', 'land', '🦶 Bụi ở chân khi đáp', D.k === 'land')}</div>
${sl('emN', 'Số lượng', 1, EM_MAX, 1, D.n)}${sl('emSz', 'Cỡ', 0.3, 3, 0.1, D.sz)}${sl('emSp', 'Tốc độ', 0.2, 3, 0.1, D.sp)}${sl('emRot', 'Xoay', 0, 3, 0.1, D.rot)}${sl('emW', 'Gió', -1, 1, 0.05, D.wind)}${sl('emO', 'Độ rõ', 0.1, 1, 0.05, D.o)}
<div class="lbl">Lớp:</div><div class="grp" style="gap:6px;margin:4px 0 8px">${[-1, 0, 1].map(z => chip('emz', z, EM_Z[z].name, (D.z | 0) === z)).join('')}</div>
<label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="emZc" style="width:22px;height:22px"${D.zc ? ' checked' : ''}> 🔮 Chưởng bay qua thì cuốn hạt</label>
<label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="emFc" style="width:22px;height:22px"${D.fc !== 0 ? ' checked' : ''}> 🙂 Lúc thoại không che mặt</label>
<label class="lbl" style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="emOn" style="width:22px;height:22px"${D.on ? ' checked' : ''}> Bật</label>
<div class="lbl">Hạt giống: <b id="emSd">${D.seed}</b> <button class="chip" id="emRnd">🎲 Đổi</button></div>`,
    onOpen: ov => {
      const live = () => { emSet(p, { ...D }); };
      [['emN', 'n'], ['emSz', 'sz'], ['emSp', 'sp'], ['emRot', 'rot'], ['emW', 'wind'], ['emO', 'o']].forEach(([id, k]) => ov.querySelector('#' + id).addEventListener('input', e => { D[k] = +e.target.value; ov.querySelector('#' + id + 'V').textContent = e.target.value; live(); }));
      const grp = (attr, fn) => ov.querySelectorAll(`[data-${attr}]`).forEach(b => b.addEventListener('click', () => { fn(b.getAttribute('data-' + attr)); ov.querySelectorAll(`[data-${attr}]`).forEach(c => c.classList.toggle('on', c === b)); live(); }));
      grp('emk', x => { D.k = x; }); grp('emz', x => { D.z = +x; });
      ov.querySelector('#emZc').addEventListener('change', e => { D.zc = e.target.checked ? 1 : 0; live(); });
      ov.querySelector('#emFc').addEventListener('change', e => { D.fc = e.target.checked ? 1 : 0; live(); });
      ov.querySelector('#emOn').addEventListener('change', e => { D.on = e.target.checked ? 1 : 0; live(); });
      ov.querySelector('#emRnd').addEventListener('click', () => { D.seed = 1 + Math.floor(Math.random() * 9999); ov.querySelector('#emSd').textContent = D.seed; live(); });
    },
    buttons: [{ label: '🗑 Bỏ hạt', value: 'del' }, { label: '⭐ Lưu mẫu', value: 'save' }, { label: '✓ Xong', value: 'ok', primary: true }] });
  if (v === 'del') { emSet(p, null); toast('Layer này thôi là hạt (thành ảnh thường)', 2200); return null; }
  emSet(p, { ...D });
  if (v === 'save') { const it = emSavePreset(p); if (it) toast(`⭐ Đã lưu mẫu "${it.name}"`, 2000); }
  return p;
}
function emRows(s) {
  const p = s.p; if (p.parent || !p.c) return [];
  return [{ k: 'em', label: '🍂 Hạt', type: 'btn', get: () => (emOn(p) ? 1 : 0), on: emOn(p), text: () => (p.em ? `${p.em.k === 'land' ? '🦶 Bụi' : '🍂 Rơi'} · ${p.em.n} hạt · Chỉnh…` : 'Biến thành hạt…'), run: () => (p.em ? emDialog(p.id) : (emSet(p, { ...EM_DEF, seed: 1 + Math.floor(Math.random() * 9999) }), emDialog(p.id))) }];
}
