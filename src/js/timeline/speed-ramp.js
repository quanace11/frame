/* ===== 🐢 Quay chậm / tua nhanh một đoạn (đợt 6, tính năng 49) =====
   Tốc độ THẬT trong video (khác 1× của nút phát = chỉ xem thử). Chọn nhiều frame (☑) → 🐢 Tốc độ trên thanh Chọn nhiều
   (hoặc Menu → Sửa): 0,25× · 0,5× · 2× · 4×, hoặc 〰 Chậm ở giữa (nhanh → chậm dần → nhanh lại, như cú sút quay chậm).
   `sloPlan(idx, o)` = hệ số độ dài m = 1/tốc độ cho từng frame; `sloApply`: chậm (m > 1) mà có nhân vật ghép và bật "Thêm frame
   giữa" thì mỗi frame tách thành round(m) frame (`frameCopyOf`, các bản thêm là frame TỰ CHUYỂN của mọi layer nên ppRetween
   nội suy tư thế, `lip.mv` 〰 đường đi nội suy theo frame sau) → mượt; frame vẽ tay chỉ giữ hình lâu hơn (nói rõ trong hộp).
   Nhanh = chia `dur`. Âm thanh: "Đổi theo" = đoạn gắn vào frame trong vùng kéo dài / co lại theo (`dt × m`), "Giữ nguyên" = mọi
   đoạn giữ đúng giây cũ (`clipSetStart`). 1 bước undo (`ppSnapStep`), rồi phát thử đoạn đó. */
const SLO_SP = [[0.25, '🐢 0,25×'], [0.5, '🐢 0,5×'], [2, '🐇 2×'], [4, '🐇 4×']];
let sloOpt = { sp: 0.5, ramp: false, mid: true, au: 'follow' };
try { const o = JSON.parse(localStorage.getItem('fs-slo') || 'null'); if (o && typeof o === 'object') sloOpt = { ...sloOpt, ...o }; } catch (e) { /* no storage */ }
// các frame đang ☑ chọn (theo thứ tự), không chọn thì cảnh đang xem
function sloIdx() {
  const sel = S.frames.map((f, i) => (msel.has(f.id) ? i : -1)).filter(i => i >= 0);
  if (sel.length) return sel;
  const s = sceneList().find(x => S.cur >= x.a && S.cur <= x.b) || { a: 0, b: S.frames.length - 1 };
  return Array.from({ length: s.b - s.a + 1 }, (_, k) => s.a + k);
}
// hệ số độ dài của từng frame (1 = như cũ)
function sloPlan(n, o) {
  const out = [];
  for (let j = 0; j < n; j++) {
    let sp = o.sp;
    if (o.ramp) { const u = (j + 0.5) / n, w = Math.sin(Math.PI * u) ** 2; sp = 1 + (Math.min(1, o.sp) - 1) * w; }   // 1 → chậm nhất ở giữa → 1
    out.push(1 / sp);
  }
  return out;
}
const sloHasPP = () => !!(S.pp && S.pp.parts && S.pp.parts.length);
function sloInfo(idx, o) {
  const T = frameStartTimes(), m = sloPlan(idx.length, o), old = idx.reduce((a, i) => a + S.frames[i].dur, 0) / 1000;
  const nu = idx.reduce((a, i, j) => a + S.frames[i].dur * m[j], 0) / 1000;
  let add = 0; if (o.mid && sloHasPP()) m.forEach(v => { if (v > 1.01) add += Math.max(1, Math.round(v)) - 1; });
  return { a: T[idx[0]], old, nu, add };
}
async function sloApply(idx, o) {
  idx = [...idx].sort((a, b) => a - b); if (!idx.length) return null;
  const m = sloPlan(idx.length, o), ids = new Set(idx.map(i => S.frames[i].id)), mid = o.mid && sloHasPP(), mOf = new Map(idx.map((i, j) => [S.frames[i].id, m[j]]));
  for (const i of idx) await ensureLoaded(S.frames[i]);
  const T0 = frameStartTimes(), keep = [];
  if (o.au === 'keep') for (const x of atlClips().clips) { if (x.kind === 'video' || x.ghost) continue; const t = clipStart(x.c, x.kind, T0); if (t != null) keep.push([x, t]); }
  const roots = sloHasPP() ? ppRoots().map(p => p.id) : [];
  let first = null, last = null;
  const out = await ppSnapStep(async () => {
    const added = [];
    // từ cuối lên để chỉ số phía trước không đổi khi chèn
    for (let j = idx.length - 1; j >= 0; j--) {
      const i = idx[j], f = S.frames[i], k = m[j], nx = S.frames[i + 1];
      if (mid && k > 1.01) {
        const n = Math.max(1, Math.round(k)), d = Math.max(10, Math.round(f.dur * k / n)), cps = [];
        for (let c = 1; c < n; c++) {
          const g = frameCopyOf(f); g.dur = d; g.ppKey = false; g.ppK = {}; for (const r of roots) g.ppK[r] = false;
          const a = f.lip && f.lip.mv, b = nx && nx.lip && nx.lip.mv;   // 〰 đường đi: chỗ giữa 2 frame
          if (a) { const u = c / n, mv = {}; for (const r in a) { const p = a[r], q = (b && b[r]) || p; mv[r] = { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u }; } g.lip = { ...g.lip, mv }; }
          delete g.scene; cps.push(g);
        }
        f.dur = d; S.frames.splice(i + 1, 0, ...cps); loaded.push(...cps); added.push(...cps);
      } else f.dur = Math.max(10, Math.round(f.dur * k));
    }
    // ✂ đoạn âm thanh gắn vào frame trong vùng: kéo dài / co lại cùng tỉ lệ
    if (o.au !== 'keep') {
      for (const x of atlClips().clips) {
        if (x.kind === 'video' || x.ghost || !x.c) continue;
        const f = S.frames[clipFrame(x.c, x.kind)]; if (!f || !ids.has(f.id) || !x.c.dt) continue;
        x.c.dt *= mOf.get(f.id) || 1;
      }
    } else { const T = frameStartTimes(); for (const [x, t] of keep) clipSetStart(x.c, x.kind, t, T); }
    first = S.frames.findIndex(f => ids.has(f.id));
    last = first; S.frames.forEach((f, i) => { if (ids.has(f.id) || added.includes(f)) last = Math.max(last, i); });
    return { addedFrames: added };
  });
  sloOpt = { ...sloOpt, ...o }; try { localStorage.setItem('fs-slo', JSON.stringify(sloOpt)); } catch (e) { /* no storage */ }
  return { first, last, added: (out && out.addedFrames || []).length };
}
async function sloDialog() {
  const idx = sloIdx(); if (!idx.length) return;
  const o = { ...sloOpt }, pp = sloHasPP(), selN = msel.size;
  const body = () => {
    const inf = sloInfo(idx, o);
    return `<div class="lbl">${selN ? `${idx.length} frame đã chọn` : `Cảnh đang xem (${idx.length} frame) — chọn nhiều frame (☑) để đổi 1 đoạn`}</div>
    <div class="row" id="sloSp">${SLO_SP.map(([v, l]) => `<button class="chip${o.sp === v ? ' on' : ''}" data-slo="${v}">${l}</button>`).join('')}</div>
    <label class="row"><input type="checkbox" id="sloRamp"${o.ramp ? ' checked' : ''}${o.sp > 1 ? ' disabled' : ''}> 〰 Chậm ở giữa: nhanh → chậm dần → nhanh lại</label>
    ${pp ? `<label class="row"><input type="checkbox" id="sloMid"${o.mid ? ' checked' : ''}> 🎞 Thêm frame giữa cho nhân vật ghép (chậm mà không giật)</label>` : ''}
    <div class="row">🔊 Âm thanh trong đoạn: <button class="chip${o.au !== 'keep' ? ' on' : ''}" data-slau="follow">Đổi theo</button><button class="chip${o.au === 'keep' ? ' on' : ''}" data-slau="keep">Giữ nguyên giây</button></div>
    <div class="lbl" id="sloInfo">⏱ ${inf.old.toFixed(2)} s → <b>${inf.nu.toFixed(2)} s</b>${inf.add ? ` · thêm ${inf.add} frame giữa` : ''}</div>
    <div class="lbl">Frame vẽ tay không nội suy được: quay chậm chỉ giữ mỗi hình lâu hơn. Tiếng không bị kéo méo.</div>`;
  };
  const v = await modal({ title: '🐢 Tốc độ đoạn này', html: `<div id="sloBody">${body()}</div>`,
    buttons: [{ label: 'Huỷ', value: false }, { label: '✓ Đổi tốc độ', value: true, primary: true }],
    onOpen: ov => {
      const box = ov.querySelector('#sloBody'), re = () => { box.innerHTML = body(); };
      box.addEventListener('click', e => {
        const s = e.target.closest('[data-slo]'); if (s) { o.sp = +s.dataset.slo; if (o.sp > 1) o.ramp = false; re(); return; }
        const a = e.target.closest('[data-slau]'); if (a) { o.au = a.dataset.slau; re(); }
      });
      box.addEventListener('change', e => { if (e.target.id === 'sloRamp') o.ramp = e.target.checked; if (e.target.id === 'sloMid') o.mid = e.target.checked; re(); });
    } });
  if (!v) return;
  const r = await sloApply(idx, o); if (!r) return;
  if (selN) { msel.clear(); for (let i = r.first; i <= r.last; i++) msel.add(S.frames[i].id); mselSync(); }
  toast(`🐢 Đã đổi tốc độ${r.added ? ` (thêm ${r.added} frame giữa)` : ''}`, 1800);
  if (playing) stopPlay(); await selectFrame(r.first); playRangeOnce = [r.first, r.last]; startPlay();
}
$('#mselBar').addEventListener('click', e => { if (e.target.closest('#sloBtn')) sloDialog(); });
