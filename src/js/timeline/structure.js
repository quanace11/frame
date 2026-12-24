/* ===== 🗂 Cấu trúc phim (Võ Lâm F1–F3): Phim → Tập → Hồi → Cảnh → Shot =====
   Phim + Tập = `S.ser = {name, ep}` của dự án (mỗi tập là 1 dự án; lưu dự án + ZIP `timing.ser`, không vào undo).
   Hồi = `f.act`, Shot = `f.shot` = tên ở frame ĐẦU (như 🎬 `f.scene`; frame 1 luôn là đầu hồi 1 / cảnh 1 / shot 1), trong
   H_FKEYS (undo tự động), lưu + ZIP; `frameCopyOf` không chép (thuộc chỗ nối giữa frame). `stTree()` = cây hồi › cảnh › shot
   với frame a…b + giây (cảnh từ `sceneList`, hồi/cảnh/shot đều cắt nhau ở mốc của cấp trên). Hộp `stDialog` (Menu → Xem →
   Cấu trúc phim, `/` Tìm): tên phim + số tập, ＋ Hồi / ＋ Cảnh / ＋ Shot ở frame đang xem, 🎥 Tự chia shot theo chỗ camera
   cắt (`stShotsFromCam`: key camera đổi ngay `tr: 'cut'` hoặc key cũ không có `tr`), chạm 1 dòng = tới frame đó, ✎ đổi tên,
   ✕ bỏ mốc, ☑ chọn cả đoạn (xoá/nhân bản/xuất). Huy hiệu 📚/📷 trên dòng frame (`stBadges`, gọi từ `buildStrip`).
   ✂ Xuất một đoạn có thêm "Hồi này" / "Shot này" (`xsChoices`). `tests/test_cau_truc_phim.py`. */
function stSpans(key, def) {
  const out = []; S.frames.forEach((f, i) => { if (i === 0 || f[key]) out.push({ a: i, name: f[key] || def }); });
  const T = frameStartTimes(); out.forEach((s, k) => { s.b = (k + 1 < out.length ? out[k + 1].a : S.frames.length) - 1; s.sec = T[s.b + 1] - T[s.a]; });
  return out;
}
const stActs = () => stSpans('act', 'Hồi 1');
// shots restart at every scene start (a scene start is also a shot start)
function stShots() {
  const out = [], sc = new Set(sceneList().map(s => s.a)), act = new Set(stActs().map(s => s.a)); let n = 0;
  S.frames.forEach((f, i) => { if (sc.has(i) || act.has(i)) n = 0; if (i === 0 || f.shot || sc.has(i) || act.has(i)) { n++; out.push({ a: i, name: f.shot || 'Shot ' + n }); } });
  const T = frameStartTimes(); out.forEach((s, k) => { s.b = (k + 1 < out.length ? out[k + 1].a : S.frames.length) - 1; s.sec = T[s.b + 1] - T[s.a]; });
  return out;
}
function stTree() {
  const acts = stActs(), scenes = sceneList(), shots = stShots(), T = frameStartTimes();
  const cut = (L, a, b) => { const r = []; for (const s of L) { const x = Math.max(a, s.a), y = Math.min(b, s.b); if (x <= y) r.push({ ...s, a: x, b: y, sec: T[y + 1] - T[x] }); } return r; };
  return acts.map(A => ({ ...A, scenes: cut(scenes, A.a, A.b).map(C => ({ ...C, shots: cut(shots, C.a, C.b) })) }));
}
function stAt(L, i) { return L.find(s => i >= s.a && i <= s.b) || null; }
// shot starts where the camera cuts
function stShotsFromCam() {
  let n = 0; const sc = new Set(sceneList().map(s => s.a));
  S.frames.forEach((f, i) => { if (!i || sc.has(i) || f.shot) return; const c = f.cam; if (c && (c.tr === 'cut' || !c.tr)) { const p = S.frames[i - 1] && camAt(i - 1); if (p && (Math.abs(p.z - c.z) > 0.02 || Math.hypot(p.x - c.x, p.y - c.y) > 4)) { f.shot = 'Shot (camera) ' + (i + 1); n++; } } });
  if (n) { buildStrip(); scheduleSave(); }
  return n;
}
function stBadges(el, f, i) {
  if (!i) return;
  if (f.act) { el.classList.add('scst'); const b = document.createElement('span'); b.className = 'scb stAct'; b.textContent = '📚 ' + f.act; b.title = 'Đầu hồi — Menu → Xem → Cấu trúc phim'; el.append(b); }
  if (f.shot && !f.scene && !f.act) { const b = document.createElement('span'); b.className = 'scb stShot'; b.textContent = '📷'; b.title = 'Đầu shot: ' + f.shot; el.append(b); }
}
async function stDialog() {
  if (playing) stopPlay(); commitFloating();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ser = S.ser || {}, tree = stTree(), cur = S.cur;
  const row = (lv, ic, s, key, k) => `<div class="stRow stL${lv}${cur >= s.a && cur <= s.b ? ' on' : ''}" data-sta="${s.a}"><span class="stN">${ic} ${esc(s.name)}</span><span class="stI">frame ${s.a + 1}–${s.b + 1} · ${s.sec.toFixed(1)}s</span>
    <button class="chip small" data-stk="sel" data-a="${s.a}" data-b="${s.b}" title="Chọn cả đoạn (☑)">☑</button><button class="chip small" data-stk="ren" data-key="${key}" data-a="${s.a}" title="Đổi tên">✎</button>${s.a ? `<button class="chip small" data-stk="rm" data-key="${key}" data-a="${s.a}" title="Bỏ mốc, gộp vào đoạn trước">✕</button>` : ''}</div>`;
  const html = tree.map(A => row(0, '📚', A, 'act') + A.scenes.map(C => (C.a === A.a && !S.frames[C.a].scene && C.a ? '' : row(1, '🎬', C, 'scene')) + (C.shots.length > 1 ? C.shots.map(P => row(2, '📷', P, 'shot')).join('') : '')).join('')).join('');
  let act = null;
  await modal({
    title: '🗂 Cấu trúc phim',
    html: `<div class="stHead"><label>Phim <input id="stSer" maxlength="40" value="${esc(ser.name || '')}" placeholder="Tên phim / series"></label><label>Tập <input id="stEp" type="number" min="1" max="999" value="${ser.ep || ''}" placeholder="1"></label></div>
      <p class="hint">Phim → Tập (mỗi tập 1 dự án) → 📚 Hồi → 🎬 Cảnh → 📷 Shot. Chạm 1 dòng để tới đó.</p>
      <div class="stTools"><button class="chip small" data-stk="new" data-key="act">＋ Hồi ở frame ${cur + 1}</button><button class="chip small" data-stk="new" data-key="scene">＋ Cảnh ở frame ${cur + 1}</button><button class="chip small" data-stk="new" data-key="shot">＋ Shot ở frame ${cur + 1}</button><button class="chip small" data-stk="cam">🎥 Tự chia shot theo camera</button></div>
      <div class="stTree">${html}</div>`,
    buttons: [{ label: 'Xong', value: null, primary: true }],
    onOpen: (ov, close) => {
      const keep = () => { const n = ov.querySelector('#stSer').value.trim().slice(0, 40), e = Math.max(0, Math.min(999, ov.querySelector('#stEp').value | 0)); const v = n || e || S.ser?.studio || S.ser?.season || S.ser?.hoi ? { ...(S.ser || {}), name: n, ep: e || null } : null; if (JSON.stringify(v) !== JSON.stringify(S.ser || null)) { S.ser = v; scheduleSave(); } };
      ov.querySelector('#stSer').addEventListener('change', keep); ov.querySelector('#stEp').addEventListener('change', keep);
      ov.addEventListener('click', e => {
        const b = e.target.closest('[data-stk]'); if (b) { keep(); act = { ...b.dataset }; close(null); return; }
        const r = e.target.closest('[data-sta]'); if (r) { keep(); selectFrame(+r.dataset.sta); ov.querySelectorAll('.stRow').forEach(x => x.classList.toggle('on', x === r)); }
      });
    }
  });
  if (!act) return;
  const lab = { act: 'hồi', scene: 'cảnh', shot: 'shot' }, a = +act.a;
  if (act.stk === 'sel') { mselStart(); msel.clear(); for (let i = a; i <= +act.b; i++) msel.add(S.frames[i].id); mselLast = +act.b; mselSync(); selectFrame(a); return; }
  if (act.stk === 'cam') { const n = stShotsFromCam(); toast(n ? `📷 Thêm ${n} shot ở chỗ camera cắt` : 'Không thấy chỗ camera cắt mới', 2500); return stDialog(); }
  if (act.stk === 'new') {
    const k = act.key, i = S.cur; if (i === 0 || S.frames[i][k]) { toast(i === 0 ? 'Frame 1 luôn là đầu ' + lab[k] + ' 1' : 'Frame này đã là đầu ' + lab[k]); return stDialog(); }
    const L = k === 'act' ? stActs() : k === 'scene' ? sceneList() : stShots(), n = await sceneAsk(`Tên ${lab[k]} mới`, `${k === 'act' ? 'Hồi' : k === 'scene' ? 'Cảnh' : 'Shot'} ${L.filter(s => s.a < i).length + 1}`);
    if (n) { S.frames[i][k] = n; buildStrip(); scheduleSave(); }
    return stDialog();
  }
  if (act.stk === 'ren') { const k = act.key, L = k === 'act' ? stActs() : k === 'scene' ? sceneList() : stShots(), s = L.find(x => x.a === a); const n = await sceneAsk('Đổi tên ' + lab[k], s ? s.name : ''); if (n) { S.frames[a][k] = n; buildStrip(); scheduleSave(); } return stDialog(); }
  if (act.stk === 'rm') { delete S.frames[a][act.key]; buildStrip(); scheduleSave(); return stDialog(); }
}
