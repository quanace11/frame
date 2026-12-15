/* ===== ✂ Xuất một đoạn (tính năng 38) =====
   Hàng "✂ Xuất" trong hộp 🎬 Xuất video (mọi định dạng): Cả video · 🎬 Cảnh này · ☑ Frame đã chọn · 🔁 Vùng lặp · 🏷 Từ mốc… đến mốc…
   (chỉ hiện lựa chọn dùng được; nhớ ở `S.xfOpt.rg` + `mkA`/`mkB` = id mốc, '' = đầu/hết phim). Khi bấm Xuất, `xfRun` đặt
   `XS = {a, b}` (frame đầu/cuối, gồm cả 2) rồi trả về null khi xong. Các hàm xuất chỉ đọc qua `xsIdx()` / `xsSpan()`:
   ⚡ Xuất nhanh + quay thường (thời gian phim từ T[a] tới T[b+1], tiếng `scheduleAudio(…, t0, t1)`), GIF (`xfTimes`), chuỗi PNG,
   🧩 Sprite sheet, cả hàng đợi 📐. Phim xuất bắt đầu ở 0 giây. Mốc B = frame có mốc B không nằm trong đoạn. ===== */
let XS = null;
function xsIdx() { const n = S.frames.length; return XS ? [clamp(XS.a, 0, n - 1), clamp(Math.max(XS.a, XS.b), 0, n - 1)] : [0, n - 1]; }
function xsSpan(T) { T = T || frameStartTimes(); const [a, b] = xsIdx(); return [T[a], T[b + 1]]; }
// the choices that make sense now: {k: [label, a, b] | null}
function xsChoices() {
  const n = S.frames.length, out = { all: ['Cả video', 0, n - 1] };
  const sc = sceneList(); if (sc.length > 1) { const s = sc.find(x => S.cur >= x.a && S.cur <= x.b) || sc[0]; out.scene = [`🎬 ${s.name}`, s.a, s.b]; }
  const ac = stActs(); if (ac.length > 1) { const s = stAt(ac, S.cur) || ac[0]; out.act = [`📚 ${s.name}`, s.a, s.b]; }
  const sh = stShots(), ss = stAt(sh, S.cur); if (ss && sh.length > sceneList().length) out.shot = [`📷 ${ss.name}`, ss.a, ss.b];
  if (msel && msel.size >= 2) { const ix = S.frames.map((f, i) => msel.has(f.id) ? i : -1).filter(i => i >= 0); if (ix.length >= 2) out.sel = ['☑ Frame đã chọn', ix[0], ix[ix.length - 1]]; }
  if (MK && MK.loop) { const [a, b] = mkLoopIdx(); if (a > 0 || b < n - 1) out.loop = ['🔁 Vùng lặp', a, b]; }
  if (mkList().length) out.mk = ['🏷 Từ mốc… đến mốc…', ...xsMkIdx()];
  return out;
}
// from mark A (its frame) to just before mark B; '' = start / end of the film
function xsMkIdx() {
  const o = S.xfOpt || {}, L = mkList(), fa = L.find(x => x.m.id === o.mkA), fb = L.find(x => x.m.id === o.mkB);
  return [fa ? fa.i : 0, fb ? fb.i - 1 : S.frames.length - 1];
}
const xsKey = () => { const c = xsChoices(), k = (S.xfOpt || {}).rg; return c[k] ? k : 'all'; };
// the range to export with the current choice (null = whole film)
function xsResolve() { const k = xsKey(); if (k === 'all') return null; const [, a, b] = xsChoices()[k]; return { a, b }; }
function xsRowHtml() {
  return `<div class="mrow xsRow" id="xsRow"><span class="lbl"><b>✂ Xuất</b></span><span id="xsChips" class="xsChips"></span>
    <span id="xsMk" class="xsMk"></span><span class="lbl" id="xsInfo"></span></div>`;
}
function xsWire(ov) {
  const row = ov.querySelector('#xsRow'); if (!row) return;
  const set = (k, v) => { S.xfOpt = { ...S.xfOpt, [k]: v }; saveSettings(); draw(); ov.dispatchEvent(new Event('xs-range')); };
  const draw = () => {
    const c = xsChoices(), k = xsKey();
    row.querySelector('#xsChips').innerHTML = Object.entries(c).map(([key, v]) => `<button class="chip small${key === k ? ' on' : ''}" data-xsr="${key}">${escHtml(v[0])}</button>`).join('');
    row.querySelectorAll('[data-xsr]').forEach(b => b.addEventListener('click', () => set('rg', b.dataset.xsr)));
    const mk = row.querySelector('#xsMk'), L = mkList();
    if (k === 'mk') {
      const o = S.xfOpt, opt = (cur, first) => [first, ...L.map(x => [x.m.id, `${x.m.name || 'Mốc'} (frame ${x.i + 1})`])].map(([id, t]) => `<option value="${escHtml(id)}"${id === (cur || '') ? ' selected' : ''}>${escHtml(t)}</option>`).join('');
      mk.innerHTML = `<label class="lbl">Từ <select id="xsA">${opt(o.mkA, ['', 'Đầu phim'])}</select></label><label class="lbl">đến <select id="xsB">${opt(o.mkB, ['', 'Hết phim'])}</select></label>`;
      mk.querySelector('#xsA').addEventListener('change', e => set('mkA', e.target.value));
      mk.querySelector('#xsB').addEventListener('change', e => set('mkB', e.target.value));
    } else mk.innerHTML = '';
    const [, a, b] = c[k], T = frameStartTimes(), info = row.querySelector('#xsInfo'), bad = b < a;
    info.textContent = bad ? '⚠ Mốc sau phải nằm sau mốc trước' : `frame ${a + 1}–${b + 1} · ${pfSec(T[b + 1] - T[a])}`;
    info.classList.toggle('warn', bad);
    const pb = ov.querySelector('.btns .btn.primary'); if (pb) pb.disabled = bad;
  };
  draw();
}
// export with the chosen range; fn = the exporter (awaited); XS is cleared afterwards
async function xsRun(fn) {
  const r = xsResolve(); if (r && r.b < r.a) { toast('Mốc sau phải nằm sau mốc trước', 2500); return null; }
  XS = r;
  try { return await fn(); } finally { XS = null; }
}
