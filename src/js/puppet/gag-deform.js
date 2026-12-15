/* ===== 🤪 Biến dạng hài (xưởng: biến dạng hài, có giới hạn) =====
   Nút #dfBtn (tab Tạo frame, cạnh 😜) / Menu → Nhân vật / / Tìm → `dfDialog`: chọn kiểu `DF_KINDS` (💥 Bẹp dí, 🦘 Vươn dài,
   🎈 Đầu phình, 🐜 Teo nhỏ, 🥶 Run bần bật, 🫠 Chảy xệ), Mức `DF_LV`, 🔊 tiếng kèm. `dfApply(rid, o)` = 1 bước `ppSnapStep`:
   frame đang xem tách thành n frame ngắn (1/12 s; frame dài thì frame cuối giữ phần còn lại nên phim không ngắn đi), mỗi frame
   là keyframe của layer: `ppRootChange` co/giãn mảnh gốc quanh chân (chân đứng yên), mảnh đầu nhân `sx/sy` quanh cổ, run =
   dời dx; hệ số = 1 + (mẫu − 1) × mức, luôn kẹp trong `DF_MIN`…`DF_MAX` (giới hạn để nhân vật không vỡ hình); mảnh có
   🛡 Bảo vệ hình (`p.pg`) vẫn được `ppMats` giữ dáng. Tiếng ở frame đầu (`S.audio.sfx`, cùng bước undo). Rồi phát thử. */
const DF_STEP = 1000 / 12, DF_MIN = 0.45, DF_MAX = 1.8;
// mỗi kiểu: [tên, các bước [kx, ky, đầu, dx (× chiều cao khung)], tiếng]
const DF_KINDS = {
  squash: ['💥 Bẹp dí', [[1.5, 0.5], [1.35, 0.65], [0.85, 1.2], [1.1, 0.9], [0.97, 1.04], [1, 1]], 'splat'],
  stretch: ['🦘 Vươn dài', [[0.8, 1.3], [0.7, 1.45], [0.85, 1.2], [1.1, 0.92], [1, 1]], 'boing'],
  bighead: ['🎈 Đầu phình', [[1, 1, 1.3], [1, 1, 1.6], [1, 1, 1.7], [1, 1, 1.7], [1, 1, 1.7], [1, 1, 1.6], [1, 1, 1.4], [1, 1, 1.15], [1, 1, 1]], 'pop'],
  tiny: ['🐜 Teo nhỏ', [[0.9, 0.9], [0.75, 0.75], [0.62, 0.62], [0.6, 0.6], [0.6, 0.6], [0.6, 0.6], [0.6, 0.6], [0.62, 0.62], [0.75, 0.75], [0.9, 0.9], [1, 1]], 'fall'],
  shiver: ['🥶 Run bần bật', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => [1.02, 0.98, 1, (k % 2 ? -1 : 1) * 0.008 * (1 - k / 12)]).concat([[1, 1]]), 'zap'],
  melt: ['🫠 Chảy xệ', [[1.1, 0.9], [1.25, 0.75], [1.4, 0.6], [1.45, 0.55], [1.45, 0.55], [1.45, 0.55], [1.3, 0.7], [1.1, 0.9], [1, 1]], 'wahwah']
};
const DF_LV = { 0.5: 'Nhẹ', 1: 'Vừa', 1.4: 'Mạnh' };
let dfOpt = (() => { try { return { k: 'squash', a: 1, snd: true, ...JSON.parse(localStorage.getItem('fs-gagdf') || '{}') }; } catch (e) { return { k: 'squash', a: 1, snd: true }; } })();
const dfK = (v, a) => clamp(1 + (v - 1) * a, DF_MIN, DF_MAX);
const dfHead = rid => S.pp.parts.find(p => ppCharOf(p) === rid && p.role === 'head' && p.id !== rid);
async function dfApply(rid, o) {
  const r = ppPart(rid), K = DF_KINDS[o.k]; if (!r || r.parent || !K) return false;
  const seq = K[1], n = seq.length, at = S.cur, f0 = curFrame(), head = dfHead(rid), a = +o.a || 1;
  if (seq.some(s => s[2] && s[2] !== 1) && !head) { toast('Nhân vật này chưa có mảnh Đầu — chọn kiểu khác hoặc ✂ cắt đầu thành mảnh riêng', 3500); return false; }
  await ensureLoaded(f0);
  await ppSnapStep(async () => {
    const total = f0.dur, added = [];
    f0.dur = Math.round(DF_STEP);
    for (let k = 1; k < n; k++) { const f = frameCopyOf(f0); f.dur = Math.round(DF_STEP); added.push(f); }
    if (total > n * DF_STEP) (added[added.length - 1] || f0).dur = Math.round(total - (n - 1) * DF_STEP);
    S.frames.splice(at + 1, 0, ...added); loaded.push(...added);
    for (let k = 0; k < n; k++) {
      const f = S.frames[at + k], [kx, ky, hk = 1, dx = 0] = seq[k];
      f.pp = JSON.parse(JSON.stringify(f.pp || {}));
      ppRootChange(f, rid, dfK(kx, a), dfK(ky, a), 0, { x: dx * a * H, y: 0 });
      if (head && hk !== 1) { const q = ppQ(f, head.id), s = dfK(hk, a); q.sx = (q.sx == null ? 1 : q.sx) * s; q.sy = (q.sy == null ? 1 : q.sy) * s; }
      ppLayerSetKey(f, rid, true); f.ver++;
    }
    if (o.snd && K[2] && SFX[K[2]]) { S.audio = S.audio || {}; S.audio.sfx = [...(S.audio.sfx || []), { id: newId(), frameId: f0.id, kind: K[2], vol: 0.9 }]; }
    return { addedFrames: added };
  });
  dfOpt = { ...dfOpt, ...o }; try { localStorage.setItem('fs-gagdf', JSON.stringify(dfOpt)); } catch (e) { /* no storage */ }
  if (!o.quiet) { if (playing) stopPlay(); playRangeOnce = [at, at + n - 1]; startPlay(); }
  return true;
}
async function dfDialog() {
  const rid = S.pp && ppSelChar(); if (!rid) { toast('Chọn nhân vật (hoặc layer) cần biến dạng trước'); return; }
  const o = { ...dfOpt };
  const chips = () => Object.entries(DF_KINDS).map(([k, v]) => `<button class="chip small${k === o.k ? ' on' : ''}" data-dfk="${k}">${v[0]}</button>`).join('')
    + `<div class="mrow" style="gap:6px;margin-top:8px;align-items:center"><span class="lbl"><b>Mức</b></span>${Object.entries(DF_LV).map(([k, v]) => `<button class="chip small${+k === +o.a ? ' on' : ''}" data-dfa="${k}">${v}</button>`).join('')}`
    + `<label class="lbl" style="margin-left:8px"><input type="checkbox" id="dfSnd"${o.snd ? ' checked' : ''}> 🔊 Kèm tiếng</label></div>`;
  const v = await modal({ title: `🤪 Biến dạng hài: ${escHtml(lyrName(ppPart(rid)))}`,
    html: `<p class="lbl" style="margin-top:0">Frame ${S.cur + 1} được chia thành vài frame ngắn, nhân vật co giãn kiểu hoạt hình rồi trở lại như cũ. Chân đứng yên; co giãn có giới hạn để không vỡ hình (mảnh 🛡 Bảo vệ hình giữ dáng).</p><div id="dfBox" class="mrow" style="flex-wrap:wrap;gap:6px">${chips()}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Làm', primary: true, value: true }],
    onOpen: ov => {
      const box = ov.querySelector('#dfBox'), wire = () => {
        box.querySelectorAll('[data-dfk]').forEach(b => b.addEventListener('click', () => { o.k = b.dataset.dfk; box.innerHTML = chips(); wire(); }));
        box.querySelectorAll('[data-dfa]').forEach(b => b.addEventListener('click', () => { o.a = +b.dataset.dfa; box.innerHTML = chips(); wire(); }));
        box.querySelector('#dfSnd').addEventListener('change', e => { o.snd = e.target.checked; });
      };
      wire();
    } });
  if (v) await dfApply(rid, o);
}
$('#dfBtn').addEventListener('click', () => { void dfDialog(); });
