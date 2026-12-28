/* ===== 🎬 Đạo diễn (xưởng: đạo diễn, cỡ cảnh + bố cục) =====
   Nút #drBtn (tab 🎥 Camera, hàng 🧍 Cỡ cảnh) / Menu → Xem / / Tìm → `drDialog`: chọn cách quay `DR_PATTERNS` cho cảnh
   đang xem hoặc mọi cảnh (`sceneList`), nhân vật chính (layer). `drApply(o)` = 1 bước `ppSnapStep`: xoá key camera trong cảnh
   rồi đặt lại theo mẫu; khung lấy bằng `drShot` = cùng công thức `CAM_SHOTS` như 🧍 Cỡ cảnh (camSubject, chỉ layer đó qua
   `ppOnlyRoot`): 🎬 Mở màn (toàn → trung → cận, cắt), 🔍 Hé lộ (cận lùi ra toàn, mượt), 🎥 Đẩy vào mặt (toàn → cận, mượt),
   💬 Đối đáp (2 nhân vật: hai người → cận A ↔ cận B mỗi `o.beat` giây, cắt), ▦ Một phần ba (trung cảnh, đầu nhân vật ở
   đường 1/3 phía còn trống), ✕ Bỏ camera. Frame đầu cảnh sau chưa có key mà cảnh này kết thúc đang zoom thì thêm key toàn
   cảnh ở đó để camera không "lây" sang cảnh sau. */
const DR_PATTERNS = {
  est: ['🎬 Mở màn', 'Toàn cảnh → Trung cảnh → Cận cảnh, cắt thẳng (giới thiệu nơi chốn rồi tới nhân vật)'],
  reveal: ['🔍 Hé lộ', 'Bắt đầu cận mặt rồi lùi ra toàn cảnh (để lộ chuyện đang xảy ra)'],
  push: ['🎥 Đẩy vào mặt', 'Từ toàn cảnh đẩy chậm vào cận mặt (căng thẳng, xúc động)'],
  talk: ['💬 Đối đáp', 'Hai nhân vật nói chuyện: cảnh hai người rồi cận người này / người kia xen kẽ'],
  third: ['▦ Một phần ba', 'Trung cảnh, đặt nhân vật ở đường 1/3 (bố cục đẹp, chừa chỗ phía trước mặt)'],
  none: ['✕ Bỏ camera', 'Xoá mọi key camera trong cảnh (về toàn cảnh)']
};
let drOpt = (() => { try { return { k: 'est', all: false, beat: 1.5, ...JSON.parse(localStorage.getItem('fs-director') || '{}') }; } catch (e) { return { k: 'est', all: false, beat: 1.5 }; } })();
const DR_WIDE = () => ({ z: 1, x: W / 2, y: H / 2 });
// khung camera của cỡ cảnh `kind` quanh layer rid (null = mọi thứ trên frame); third = −1 / 1: đầu ở đường 1/3 trái / phải
async function drShot(f, kind, rid, third) {
  if (kind === 'wide') return DR_WIDE();
  ppOnlyRoot = rid || null; let b; try { b = await camSubject(f); } finally { ppOnlyRoot = null; }
  if (!b) return null;
  const K = CAM_SHOTS[kind], bh = b.y1 - b.y0, ya = b.y0 + bh * K.a, yb = b.y0 + bh * K.b;
  if (kind === 'full') return camClamp(camFromRect(b.x0 - (b.x1 - b.x0) * 0.08, ya, b.x1 + (b.x1 - b.x0) * 0.08, yb));
  const wd = (yb - ya) * W / H, cx = b.hx - (third || 0) * wd / 6;
  return camClamp(camFromRect(cx - wd / 2, ya, cx + wd / 2, yb));
}
// layer chính của cảnh: layer đang chọn nếu hiện ở frame đầu, không thì layer to nhất đang hiện
function drSubjects(f) {
  const on = ppRoots().filter(r => !r.lh && !ppOffAt(f, r.id) && !r.tg), sel = ppPart(ppSel) && ppCharOf(ppPart(ppSel));
  const area = r => { const b = ppBoxOf(f, r.id); return b ? (b.x1 - b.x0) * (b.y1 - b.y0) * Math.abs((f.pp && f.pp[r.id] && f.pp[r.id].sx) || 1) : 0; };
  on.sort((a, b) => (b.id === sel) - (a.id === sel) || area(b) - area(a));
  return on;
}
const drKey = (c, extra) => ({ ...camClamp(c), tr: 'cut', k: 'dr', ...(extra || {}) });
async function drScene(s, o, T) {
  const fa = S.frames[s.a], sec = T[s.b + 1] - T[s.a], subs = S.pp ? drSubjects(fa) : [], main = subs[0] ? subs[0].id : null;
  const protectedKey = i => !o.overwrite && S.frames[i].cam && S.frames[i].cam.k !== 'dr';
  for (let i = s.a; i <= s.b; i++) if (!protectedKey(i)) delete S.frames[i].cam;
  const at = t => { let i = s.a; while (i < s.b && T[i + 1] <= T[s.a] + t + 1e-6) i++; return i; };
  const put = (i, c, extra) => { if (c && !protectedKey(i)) S.frames[i].cam = drKey(c, extra); };
  if (o.k === 'none') return 'wide';
  if (o.k === 'est') {
    const parts = s.b - s.a >= 2 ? [[0, 'wide'], [sec / 3, 'med'], [sec * 2 / 3, 'close']] : [[0, 'wide'], [sec / 2, 'close']];
    let last = null; for (const [t, kd] of parts) { const i = at(t); if (i === last) continue; last = i; put(i, await drShot(S.frames[i], kd, main)); }
    return 'close';
  }
  if (o.k === 'reveal' || o.k === 'push') {
    const close = await drShot(fa, 'close', main), wide = DR_WIDE(); if (!close) return 'wide';
    const [from, to] = o.k === 'reveal' ? [close, wide] : [wide, close];
    put(s.a, to, { tr: 'smooth', s: camClamp(from), d: Math.max(0.5, +(sec * 0.85).toFixed(2)), e: 'inout' });
    return o.k === 'reveal' ? 'wide' : 'close';
  }
  if (o.k === 'third') {
    ppOnlyRoot = main; let b; try { b = await camSubject(fa); } finally { ppOnlyRoot = null; }
    const side = b && (b.x0 + b.x1) / 2 > W / 2 ? 1 : -1;
    put(s.a, await drShot(fa, 'med', main, side));
    return 'med';
  }
  if (o.k === 'talk') {
    if (subs.length < 2) { put(s.a, await drShot(fa, 'med', main)); return 'med'; }
    const A = subs[0].id, B = subs[1].id, beat = Math.max(0.5, +o.beat || 1.5);
    put(s.a, await drShot(fa, 'full', null));
    let k = 0, last = s.a;
    for (let t = beat; t < sec - 0.1; t += beat, k++) { const i = at(t); if (i === last) continue; last = i; put(i, await drShot(S.frames[i], 'close', k % 2 ? B : A)); }
    return 'close';
  }
  return 'wide';
}
async function drApply(o) {
  const list = sceneList(), T = frameStartTimes(), cur = list.filter(s => s.a <= S.cur && S.cur <= s.b), todo = o.all ? list : cur;
  if (!todo.length) return false;
  for (const s of todo) for (let i = s.a; i <= s.b; i++) await ensureLoaded(S.frames[i]);
  await ppSnapStep(async () => {
    for (const s of todo) {
      const end = await drScene(s, o, T), nx = S.frames[s.b + 1];
      if (nx && !nx.cam && end !== 'wide' && !todo.some(t => t.a === s.b + 1)) nx.cam = drKey(DR_WIDE());
      for (let i = s.a; i <= Math.min(S.frames.length - 1, s.b + 1); i++) S.frames[i].ver++;
    }
  });
  drOpt = { ...drOpt, ...o, overwrite: false }; try { localStorage.setItem('fs-director', JSON.stringify(drOpt)); } catch (e) { /* no storage */ }
  fxSyncBar(); requestRender();
  if (!o.quiet) { if (playing) stopPlay(); const s = todo[0]; playRangeOnce = [s.a, todo[todo.length - 1].b]; startPlay(); }
  return true;
}
async function drDialog() {
  const o = { ...drOpt }, nSc = sceneList().length;
  const body = () => Object.entries(DR_PATTERNS).map(([k, v]) => `<button class="chip small${k === o.k ? ' on' : ''}" data-drk="${k}" title="${v[1]}">${v[0]}</button>`).join('')
    + `<p class="lbl" id="drTip" style="margin:6px 0">${DR_PATTERNS[o.k][1]}</p>`
    + `<div class="mrow" style="gap:6px;align-items:center"><span class="lbl"><b>Áp cho</b></span><button class="chip small${o.all ? '' : ' on'}" data-dra="0">Cảnh đang xem</button><button class="chip small${o.all ? ' on' : ''}" data-dra="1">Mọi cảnh (${nSc})</button></div>`
    + (o.k === 'talk' ? `<div class="mrow" style="gap:6px;align-items:center;margin-top:6px"><span class="lbl"><b>Đổi người mỗi</b></span>${[1, 1.5, 2, 3].map(b => `<button class="chip small${b === +o.beat ? ' on' : ''}" data-drb="${b}">${String(b).replace('.', ',')} giây</button>`).join('')}</div>` : '');
  const v = await modal({ title: '🎬 Đạo diễn: cách quay cảnh',
    html: `<p class="lbl" style="margin-top:0">App đặt key camera (cỡ cảnh, bố cục) theo nhân vật trong cảnh. Nhân vật chính = layer đang chọn (hoặc layer to nhất). Key camera chỉnh tay được giữ mặc định; chỉ key do Đạo diễn tạo được thay. Sửa tay tiếp ở tab 🎥 Camera.</p><label class="chip small"><input type="checkbox" id="drOverwrite"${o.overwrite ? ' checked' : ''}> Ghi đè cả camera đã chỉnh</label><div id="drBox">${body()}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Đặt camera', primary: true, value: true }],
    onOpen: ov => {
      ov.querySelector('#drOverwrite').addEventListener('change', e => { o.overwrite = e.target.checked; });
      const box = ov.querySelector('#drBox'), wire = () => {
        box.querySelectorAll('[data-drk]').forEach(b => b.addEventListener('click', () => { o.k = b.dataset.drk; box.innerHTML = body(); wire(); }));
        box.querySelectorAll('[data-dra]').forEach(b => b.addEventListener('click', () => { o.all = b.dataset.dra === '1'; box.innerHTML = body(); wire(); }));
        box.querySelectorAll('[data-drb]').forEach(b => b.addEventListener('click', () => { o.beat = +b.dataset.drb; box.innerHTML = body(); wire(); }));
      };
      wire();
    } });
  if (v) await drApply(o);
}
$('#drBtn').addEventListener('click', () => { void drDialog(); });
