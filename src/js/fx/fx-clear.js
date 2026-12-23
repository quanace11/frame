/* ===== 🧹 Gỡ hiệu ứng: see which effects the frames have and take them off quickly =====
   Scope = this frame / the ☑ selected frames / from this frame on / the whole film. Each kind can go on its own, or all at once,
   as ONE undo step (ppSnapStep: everything here lives in the frame keys of the automatic undo, H_FKEYS). */
const FXC_KINDS = [
  ['jg', '🫨 Rung 1 chỗ', f => !!(f.lip && f.lip.jg), f => fxcLip(f, 'jg')],
  ['bw', '🫠 Uốn mềm cả người', f => !!(f.lip && f.lip.bw), f => fxcLip(f, 'bw')],
  ['cam', '🎥 Camera (zoom, lia)', f => !!f.cam, f => { f.cam = null; }],
  ['shake', '📳 Rung màn hình', f => !!f.shake, f => { f.shake = 0; }],
  ['fv', '🐉 Nội lực (rồng, khí, nổ, bụi)', f => !!f.fv, f => { const ids = f.fv.map(e => e.id); delete f.fv; if (S.audio && S.audio.sfx) S.audio.sfx = S.audio.sfx.filter(x => !ids.includes(x.fv)); }],
  ['flash', '⚡ Chớp sáng', f => !!f.flash, f => { f.flash = false; }],
  ['tr', '🎞 Chuyển cảnh', f => !!(f.tr || f.tre), f => { delete f.tr; delete f.tre; }],
  ['ghost', '👻 Bóng mờ lướt', f => !!f.ghost, f => { delete f.ghost; }],
  ['bgs', '🏃 Nền chạy', f => !!f.bgs, f => { delete f.bgs; }],
  ['sl', '💨 Đường tốc độ / tia tập trung', f => !!f.sl, f => { delete f.sl; }],
  ['flt', '🎨 Màu phim', f => !!f.flt, f => { delete f.flt; }],
  ['gl', '✨ Lóe sáng', f => !!f.gl, f => { delete f.gl; }],
  ['fire', '🔥 Vệt lửa', f => !!f.fire, f => { delete f.fire; }],
  ['pt', '🌧 Hạt', f => !!f.pt, f => { delete f.pt; }],
  ['bb', '🌫 Mờ nền', f => !!f.bb, f => { delete f.bb; }],
  ['cw', '🏟 Đám đông', f => !!(f.cw && f.cw.length), f => { delete f.cw; }],
  ['ig', '📊 Đồ hoạ thông tin', f => !!(f.ig && f.ig.length), f => { delete f.ig; }],
  ['pan', '🌄 Nền dài', f => !!f.pan, f => { delete f.pan; }],
  ['ce', '🎨 Màu nhân vật (nhuộm, mờ, sáng)', f => Object.values(f.pp || {}).some(q => q && q.ce), f => { for (const id in f.pp || {}) if (f.pp[id] && f.pp[id].ce) { const q = { ...f.pp[id] }; delete q.ce; f.pp[id] = q; } }],
  ['nb', '🌑 Bóng dưới chân + ⬜ viền nhân vật', f => !!(f.lip && f.lip.nb), f => fxcLip(f, 'nb')],
  ['txa', '🔤 Chữ động (chữ vẫn giữ, chỉ đứng yên)', f => (f.texts || []).some(t => t.an || t.lp || t.ao), f => { f.texts = (f.texts || []).map(t => { const n = { ...t }; delete n.an; delete n.lp; delete n.ao; return n; }); }],
];
function fxcLip(f, k) { const l = { ...(f.lip || {}) }; delete l[k]; f.lip = Object.keys(l).length ? l : null; }
// the frames of a scope: 'one' | 'sel' | 'after' | 'all'
function fxcFrames(sc) {
  if (sc === 'all') return S.frames.slice();
  if (sc === 'after') return S.frames.slice(S.cur);
  if (sc === 'sel') return S.frames.filter(f => msel.has(f.id));
  return [curFrame()];
}
const fxcFound = fr => FXC_KINDS.map(([id, label, has]) => [id, label, fr.filter(has).length]).filter(r => r[2] > 0);
// take kinds (ids, null = every kind) off the frames of scope sc as one undo step; returns how many frames changed
async function fxcClear(sc, ids) {
  const fr = fxcFrames(sc), kinds = FXC_KINDS.filter(k => !ids || ids.includes(k[0])); let n = 0;
  await ppSnapStep(() => {
    for (const f of fr) { let ch = false; for (const [, , has, off] of kinds) if (has(f)) { off(f); ch = true; } if (ch) { n++; f.ver++; queueThumbFor(f); } }
  });
  scheduleSave(); jgSync(); bwSync(); fxSyncBar(); requestRender();
  return n;
}
function fxcDialog() {
  if (playing) stopPlay();
  const nSel = S.frames.filter(f => msel.has(f.id)).length;
  let sc = nSel ? 'sel' : 'one';
  const scopes = [['one', `Frame này (${S.cur + 1})`], ...(nSel ? [['sel', `${nSel} frame đã chọn`]] : []), ['after', 'Từ frame này trở đi'], ['all', 'Cả phim']];
  const body = () => {
    const found = fxcFound(fxcFrames(sc));
    const rows = found.length ? found.map(([id, label, c]) => `<div class="mrow" style="gap:8px;align-items:center"><span style="flex:1">${label} <span class="lbl">(${c} frame)</span></span><button class="chip small" data-fxc="${id}">🗑 Gỡ</button></div>`).join('')
      : '<p class="lbl">Không có hiệu ứng nào ở đây.</p>';
    return `<div class="mrow" style="gap:6px;flex-wrap:wrap">${scopes.map(([k, l]) => `<button class="chip small${k === sc ? ' on' : ''}" data-fxcs="${k}">${l}</button>`).join('')}</div>
      <div style="margin-top:8px">${rows}</div>
      ${found.length > 1 ? '<div class="mrow" style="margin-top:8px"><button class="btn primary" data-fxc="*">🧹 Gỡ hết các hiệu ứng trên</button></div>' : ''}
      <p class="lbl" style="margin-top:8px">Gỡ nhầm thì bấm ↶ Hoàn tác (hoặc chạm 2 ngón).</p>`;
  };
  return modal({ title: '🧹 Gỡ hiệu ứng', html: '<div id="fxcBody"></div>', buttons: [{ label: 'Xong', value: null, primary: true }], onOpen: ov => {
    const box = ov.querySelector('#fxcBody'), draw = () => {
      box.innerHTML = body();
      box.querySelectorAll('[data-fxcs]').forEach(b => b.addEventListener('click', () => { sc = b.dataset.fxcs; draw(); }));
      box.querySelectorAll('[data-fxc]').forEach(b => b.addEventListener('click', async () => {
        const id = b.dataset.fxc, k = FXC_KINDS.find(x => x[0] === id), n = await fxcClear(sc, id === '*' ? null : [id]);
        toast(n ? `Đã gỡ ${id === '*' ? 'các hiệu ứng' : k[1]} ở ${n} frame` : 'Không có gì để gỡ', 2200); draw();
      }));
    };
    draw();
  } });
}
document.querySelectorAll('.fxcOpen').forEach(b => b.addEventListener('click', fxcDialog));
