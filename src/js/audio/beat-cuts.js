/* ===== 🥁 Cắt cảnh theo nhịp nhạc =====
   `bcPlan(o)`: điểm cắt = đầu mỗi cảnh (`sceneList`, từ cảnh 2) + hết phim (`o.end`). Đi từ đầu phim: mỗi cảnh giữ chỗ bắt đầu MỚI (đã dời
   theo cảnh trước), điểm cắt cuối cảnh rơi vào nhịp gần nhất (`beatGrid` của `musicBeats`, `o.half` = cả nửa nhịp) mà cảnh chỉ dài/ngắn đi
   tối đa `o.max` (vd. 20%), không có nhịp nào trong khoảng đó thì cảnh giữ nguyên. Chỉ đổi `dur` các frame trong cảnh, cùng tỉ lệ (frame cuối
   bù phần làm tròn, ≥ 20 ms); không thêm/xoá frame. Hộp `bcDialog` (nút `#beatCuts` tab 🎵 Âm thanh, Menu → Sửa): bảng cảnh cũ → mới, mức tối đa,
   ✓ Xếp = `bcApply` (1 bước undo `ppSnapStep`) rồi phát thử. Kéo trên 🎚 mà mép hút vào nhịp thì vạch nhịp đó sáng lên (`atl.beatHit`). */
const BC_MAX = [[0.1, '±10%'], [0.2, '±20%'], [0.3, '±30%']];
let bcOpt = { max: 0.2, half: false, end: true };
function bcPlan(o = bcOpt) {
  const bt = musicBeats(); if (!bt) return null;
  const T = frameStartTimes(), sc = sceneList(), rows = [];
  const g = beatGrid(bt, !!o.half, T[T.length - 1] * (1 + o.max) + 2);
  let st = 0;   // new start of the scene
  sc.forEach((s, k) => {
    const L = T[s.b + 1] - T[s.a], last = k === sc.length - 1, want = !last || o.end;
    let nl = L, hit = false;
    if (want && L > 0.04) {
      let best = null; for (const b of g) { const nlb = b - st; if (nlb < L * (1 - o.max) - 1e-6 || nlb > L * (1 + o.max) + 1e-6 || nlb < 0.04) continue; if (best == null || Math.abs(nlb - L) < Math.abs(best - L)) best = nlb; }
      if (best != null) { nl = best; hit = true; }
    }
    rows.push({ k, name: s.name, a: s.a, b: s.b, old: L, nl, hit, want, st0: T[s.a], st });
    st += nl;
  });
  return { rows, bpm: bt.bpm };
}
// durations of the frames of one scene so it lasts nl seconds (same proportions, the end lands on the exact millisecond)
function bcDurs(r) {
  const out = [], T = frameStartTimes(), endMs = Math.round((r.st + r.nl) * 1000);
  let acc = Math.round(r.st * 1000);
  for (let i = r.a; i <= r.b; i++) {
    const share = (T[i + 1] - T[i]) / Math.max(1e-6, r.old);
    const d = i === r.b ? endMs - acc : Math.max(20, Math.round(share * r.nl * 1000));
    out.push(Math.max(20, d)); acc += out[out.length - 1];
  }
  return out;
}
async function bcApply(o = bcOpt) {
  const P = bcPlan(o); if (!P) return 0;
  const todo = P.rows.filter(r => r.hit && Math.abs(r.nl - r.old) > 0.0005);
  // all durations first (each scene uses the new start of the one before), then write
  const durs = P.rows.map(r => r.hit ? bcDurs(r) : null);
  await ppSnapStep(async () => { P.rows.forEach((r, k) => { const d = durs[k]; if (d) d.forEach((v, j) => { S.frames[r.a + j].dur = v; }); }); });
  updateFrameUI(); requestRender();
  return todo.length;
}
const bcFmt = s => s.toFixed(2).replace('.', ',') + ' s';
function bcRowsHtml(P) {
  return P.rows.map(r => { const pc = Math.round((r.nl / Math.max(1e-6, r.old) - 1) * 100);
    return `<div class="bcR ${r.hit ? 'ok' : ''}"><b>${escHtml(r.name)}</b><span>${bcFmt(r.old)} → ${bcFmt(r.nl)}</span><span class="lbl">${!r.want ? 'giữ nguyên (hết phim)' : r.hit ? (pc ? `${pc > 0 ? '+' : ''}${pc}% · 🥁 cắt đúng nhịp` : '🥁 đã đúng nhịp') : 'không có nhịp đủ gần, giữ nguyên'}</span></div>`; }).join('');
}
async function bcDialog() {
  const P0 = bcPlan(); if (!P0) { toast(S.audio && S.audio.music ? 'Đang nghe nhạc tìm nhịp… thử lại sau 1 giây' : 'Thêm nhạc nền trước (🎚 ＋ Nhạc)', 3000); return; }
  const v = await modal({ title: '🥁 Xếp cảnh theo nhịp nhạc', html: `<p class="lbl">Nhạc ${Math.round(P0.bpm)} nhịp/phút. Mỗi chỗ chuyển cảnh rơi đúng nhịp gần nhất: chỉ kéo dài/rút ngắn frame trong cảnh, không thêm hay xoá frame.</p>
    <div class="mrow"><span class="lbl">Đổi tối đa</span>${BC_MAX.map(([k, n]) => `<button class="chip small${bcOpt.max === k ? ' on' : ''}" data-bcm="${k}">${n}</button>`).join('')}</div>
    <label class="mrow"><input type="checkbox" id="bcHalf"${bcOpt.half ? ' checked' : ''}> Cả nửa nhịp</label><label class="mrow"><input type="checkbox" id="bcEnd"${bcOpt.end ? ' checked' : ''}> Hết phim cũng đúng nhịp</label>
    <div id="bcRows" class="bcRows">${bcRowsHtml(P0)}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '🥁 Xếp', value: 'go', primary: true }],
    onOpen: ov => {
      const redo = () => { const P = bcPlan(); if (P) ov.querySelector('#bcRows').innerHTML = bcRowsHtml(P); };
      ov.querySelectorAll('[data-bcm]').forEach(b => b.addEventListener('click', () => { bcOpt.max = +b.dataset.bcm; ov.querySelectorAll('[data-bcm]').forEach(x => x.classList.toggle('on', x === b)); redo(); }));
      ov.querySelector('#bcHalf').addEventListener('change', e => { bcOpt.half = e.target.checked; redo(); });
      ov.querySelector('#bcEnd').addEventListener('change', e => { bcOpt.end = e.target.checked; redo(); });
    } });
  if (v !== 'go') return;
  const n = await bcApply();
  toast(n ? `🥁 ${n} chỗ cắt đã vào đúng nhịp — ↶ để bỏ` : 'Các chỗ cắt đã đúng nhịp (hoặc không có nhịp đủ gần)', 3000);
  if (n) { await selectFrame(0); playRangeOnce = [0, S.frames.length - 1]; startPlay(); }
}
// 🎚: the beat line a dragged edge snapped to lights up
function bcBeatHitDraw(x, X, h) {
  if (atl.beatHit == null || !(atlDrag && atlDrag.moved)) return;
  const px = X(atl.beatHit); x.save(); x.fillStyle = 'rgba(255,210,63,.35)'; x.fillRect(px - 4, 0, 8, h); x.fillStyle = '#ffd23f'; x.fillRect(px - 1, 0, 2, h); x.restore();
}
$('#beatCuts').addEventListener('click', () => bcDialog());
