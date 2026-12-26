/* ===== ⚡ Chất lượng xem thử + thanh "đã dựng sẵn" (roadmap 35) =====
   #pqBtn in the transport (next to 1×): tap = Đủ nét → Nhanh ½ → Rất nhanh ¼. Only the PLAY CACHE gets smaller (playCacheSize × pqLv());
   export always draws full size (drawFrameFx on its own canvases). The cache key has the level (pw + 'q'), so changing it rebuilds.
   ⚡ Tự hạ (PQ.auto, Menu → Xem → Chất lượng xem thử): when playback keeps running late (pqTick from step), drop one level for this
   session (PQ.down) and rebuild the cache in the background. Green ticks on #scrub = frames already in the play cache (pqScrubDraw).
   Saved per device in localStorage fs-pq {lv, auto}. */
var PQ = { lv: 1, cap: 0, auto: true, down: 1, late: [], busy: false };
const PQ_LV = [[1, 'Đủ nét', 'HD'], [0.5, 'Nhanh (½)', '½'], [0.25, 'Rất nhanh (¼)', '¼']];
try { const o = JSON.parse(localStorage.getItem('fs-pq') || '{}'); if (PQ_LV.some(x => x[0] === o.lv)) PQ.lv = o.lv; if ([360, 540, 720].includes(o.cap)) PQ.cap = o.cap; if (o.auto === false) PQ.auto = false; } catch (e) { softFail('preview-quality:9', e); }
function pqSave() { try { localStorage.setItem('fs-pq', JSON.stringify({ lv: PQ.lv, cap: PQ.cap, auto: PQ.auto })); } catch (e) { softFail('preview-quality:10', e); } }
// the level the play cache uses now (the chosen one, or lower when ⚡ Tự hạ stepped in)
function pqLv() { return Math.min(PQ.lv, PQ.down); }
function pqName(lv) { const r = PQ_LV.find(x => x[0] === lv); return r ? r[1] : ''; }
function pqSync() {
  const b = document.getElementById('pqBtn'); if (!b) return; const lv = pqLv(), r = PQ_LV.find(x => x[0] === lv) || PQ_LV[0];
  b.textContent = r[2]; b.classList.toggle('on', lv !== 1); b.title = `Chất lượng xem thử: ${r[1]}${PQ.down < PQ.lv ? ' (tự hạ vì phát bị chậm)' : ''}. Chạm để đổi; video xuất ra luôn đủ nét`;
}
async function pqSet(lv) {
  const was = playing; if (was) stopPlay();
  PQ.lv = lv; PQ.down = 1; PQ.late = []; pqSave(); pqSync(); scrubDraw();
  if (was) startPlay(); else toast(`Xem thử: ${pqName(lv)}${lv < 1 ? ' — phát mượt hơn trên máy yếu, video xuất ra vẫn đủ nét' : ''}`, 2000);
}
function pqCycle() { const i = PQ_LV.findIndex(x => x[0] === PQ.lv); pqSet(PQ_LV[(i + 1) % PQ_LV.length][0]); }
// called by step() before each frame: real ms since the previous step vs the ms it was asked to wait
function pqTick(real, want) {
  if (!PQ.auto || !playing || pqLv() <= 0.25 || !(want >= 0) || PQ.busy) return false;   // PQ.busy: đang dựng lại, chậm lúc này chưa tính
  PQ.late.push(real > want * 1.5 + 20 ? 1 : 0); if (PQ.late.length > 12) PQ.late.shift();
  if (PQ.late.length < 8 || PQ.late.reduce((a, b) => a + b, 0) < 4) return false;
  PQ.down = pqLv() / 2; PQ.late = []; pqSync();
  toast(`Phát bị chậm: tự hạ xem thử xuống ${pqName(PQ.down)} (video xuất ra vẫn đủ nét)`, 2600);
  PQ.busy = true; buildPlayCache().then(() => requestRender()).catch(e => softFail('preview-quality:build', e)).finally(() => { PQ.busy = false; PQ.late = []; });
  return true;
}
// thin green tick under each frame whose picture is already in the play cache
function pqScrubDraw(x, w, h, T, tot) {
  x.fillStyle = '#35d07f';
  S.frames.forEach((f, i) => { if (!f.play || !f.playKey) return; const a = T[i] / tot * w, b = T[i + 1] / tot * w; x.fillRect(a, h - 3, Math.max(1, b - a - (b - a > 3 ? 1 : 0)), 2); });
}
const pqBuilt = () => S.frames.filter(f => f.play && f.playKey).length;
function pqDialog() {
  const row = lv => `<button class="chip${PQ.lv === lv[0] ? ' on' : ''}" data-pq="${lv[0]}">${lv[1]}</button>`;
  return modal({ title: '⚡ Chất lượng xem thử', buttons: [{ label: 'Xong', value: true, primary: true }],
    html: `<p class="hint">Chỉ đổi độ nét lúc ▶ Phát trong app. Video, GIF, PNG xuất ra luôn đủ nét. Vạch xanh dưới thanh tua = frame đã dựng sẵn (bây giờ: ${pqBuilt()}/${S.frames.length}).</p>
      <div class="mrow" id="pqRow">${PQ_LV.map(row).join('')}</div>
      <label class="mrow">Giới hạn cạnh ngắn <select id="pqCap"><option value="0">Theo màn hình</option><option>360</option><option>540</option><option>720</option></select> px</label>
      <label class="mrow"><input type="checkbox" id="pqAuto"${PQ.auto ? ' checked' : ''}> Tự hạ chất lượng khi phát bị chậm</label>`,
    onOpen: ov => {
      ov.querySelectorAll('[data-pq]').forEach(b => b.addEventListener('click', () => { pqSet(+b.dataset.pq); ov.querySelectorAll('[data-pq]').forEach(c => c.classList.toggle('on', c === b)); }));
      const cap = ov.querySelector('#pqCap'); cap.value = PQ.cap;
      cap.onchange = () => { PQ.cap = +cap.value; pqSet(PQ.lv); };
      ov.querySelector('#pqAuto').addEventListener('change', e => { PQ.auto = e.target.checked; PQ.down = 1; PQ.late = []; pqSave(); pqSync(); });
    } });
}
{ const b = document.getElementById('pqBtn'); if (b) b.addEventListener('click', pqCycle); pqSync(); }
