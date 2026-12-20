/* ===== 🎭 Thoại theo vai (Frame VL E2) =====
   Mỗi đoạn giọng (voiceClips) = 1 câu thoại có: c.rid = nhân vật nói (layer gốc, miệng = mảnh vai trò Miệng của layer đó),
   c.say = lời (ghi chú), c.fs = bộ 😀 đặt ở đầu câu (char-sets.js, tuỳ chọn), c.lk = ✋ sửa miệng bằng tay (app không ghi đè).
   rlRun = 1 ppSnapStep: chỉ đoạn giọng ĐÃ gán vai mới kích miệng, và chỉ miệng của chính vai đó (nhạc, tiếng động, giọng chưa gán
   vai, giọng của người khác không làm miệng động). Mỗi miệng lấy hình từ các câu của chính nó (vlAnalyze/vlShapes/vlFrames của
   voice-lip.js, câu chồng nhau của 2 vai = 2 miệng riêng). Frame được app ghi có dấu f.lip.ma[id miệng] = id đoạn giọng;
   frame ngay sau khi hết câu = ngậm (nghỉ trong 1 hình). Đổi biểu cảm giữa câu không ảnh hưởng: miệng là lớp riêng (lip.m).
   Dời / xoá câu: rlPrune (gọi từ histCheck trước khi chụp undo tự động) trả mọi frame có dấu mà đoạn giọng không còn phủ về ngậm,
   nên không còn mốc mồ côi; bấm ✓ lần nữa để nhép lại chỗ mới. */
function rlMouth(c) {
  if (!S.pp || !c) return null;
  if (c.rid) { if (!ppPart(c.rid)) return null; return lyrParts(c.rid).find(p => p.role === 'mouth') || null; }
  return null;
}
const rlRole = c => (c && c.rid && ppPart(c.rid)) ? c.rid : null;
// [start, end] in seconds of a voice clip, or null when its length is not known yet
function rlSpan(c, T) { const st = clipStart(c, 'voice', T); const len = clipLen(c, 'voice'); return st == null || len == null ? null : [st, st + len]; }
const rlOver = (T, i, s) => T[i + 1] > s[0] + 1e-6 && T[i] < s[1] - 1e-6;
// a line moved / deleted: frames the app lip-synced for a clip that no longer covers them go back to closed
function rlPrune() {
  if (!S.pp || !S.frames.some(f => f.lip && f.lip.ma)) return 0;
  const T = frameStartTimes(), clips = new Map(voiceClips().map(c => [c.id, c])); let n = 0;
  S.frames.forEach((f, i) => {
    const ma = f.lip && f.lip.ma; if (!ma) return;
    let lip = null;
    for (const [mid, cid] of Object.entries(ma)) {
      const c = clips.get(cid), s = c && rlSpan(c, T);
      if (c && !s) continue;   // length unknown (not decoded yet): leave it
      const m = c && rlMouth(c);
      if (c && s && m && m.id === mid && rlOver(T, i, s)) continue;
      lip = lip || { ...f.lip, m: { ...(f.lip.m || {}) }, ma: { ...ma } };
      lip.m[mid] = 0; delete lip.ma[mid];
    }
    if (lip) { if (!Object.keys(lip.ma).length) delete lip.ma; f.lip = lip; f.ver++; queueThumbFor(f); n++; }
  });
  return n;
}
// main: o = {split} → {n, mouths, skipped: [clip names without a role / mouth]}
// o.rows = [{c, rid, say, fs, lk}] from the dialog: written into the clips INSIDE the undo step (role choice undoes with the lip-sync)
function rlSetRow(row) { const c = row.c; if (row.rid) c.rid = row.rid; else delete c.rid; const m = rlMouth(c); if (m) c.mouth = m.id; if (row.say) c.say = row.say; else delete c.say; if (row.fs) c.fs = row.fs; else delete c.fs; if (row.lk) c.lk = 1; else delete c.lk; }
async function rlRun(o = {}) {
  const ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 44100, 44100), D = [], skipped = [];
  const rowOf = new Map((o.rows || []).map(r => [r.c, r]));
  for (const c of voiceClips()) {
    const w = rowOf.get(c), rid = w ? (w.rid && ppPart(w.rid) ? w.rid : null) : rlRole(c), m = rid ? lyrParts(rid).find(p => p.role === 'mouth') || null : null;
    if (!rid || !m) { skipped.push((c.name || 'Giọng') + (rid ? ' (nhân vật chưa có mảnh Miệng)' : ' (chưa chọn vai)')); continue; }
    if (!S.frames.some(f => f.id === c.frameId)) c.frameId = S.frames[S.cur].id;
    let b; try { b = await decodeAB(ac, c.buf); } catch (e) { softFail('role-lines:decode', e); skipped.push(c.name || 'Giọng'); continue; }
    srcDurCache.set(c.buf, b.duration); const A = vlAnalyze(b.getChannelData(0), b.sampleRate);
    D.push({ c, m, rid, dur: b.duration, A, sh: vlShapes(A) });
  }
  if (!D.length && !rowOf.size) return { n: 0, mouths: 0, skipped };
  let n = 0;
  await ppSnapStep(async () => {
    for (const r of rowOf.values()) rlSetRow(r);
    if (!D.length) return {};
    let added = [], T = frameStartTimes();
    const end = Math.max(...D.map(d => clipStart(d.c, 'voice', T) + clipLen(d.c, 'voice', d.dur)));
    if (end - T[S.frames.length] > 0.05) { const k = Math.ceil((end - T[S.frames.length]) / 0.1); added = await ppAddFramesTo(S.frames.length + k, () => 100); added.forEach(f => { f.ppKey = false; }); }
    if (o.split) { T = frameStartTimes(); for (const d of D) { const st = clipStart(d.c, 'voice', T); added.push(...await dlSplit(st, st + clipLen(d.c, 'voice', d.dur))); T = frameStartTimes(); } }
    T = frameStartTimes();
    const mouths = new Map();   // mouth id → {out[], en[], cid[], lock[], span: [[a, b]]}
    for (const d of D) {
      const st = clipStart(d.c, 'voice', T), len = clipLen(d.c, 'voice', d.dur), r = vlFrames(d.A, d.sh, T, st, clipOff(d.c), len);
      const M = mouths.get(d.m.id) || { out: [], en: [], cid: [], lock: [], ends: [] }; mouths.set(d.m.id, M);
      r.out.forEach((s, i) => {
        if (s == null || !rlOver(T, i, [st, st + len])) return;   // same overlap rule as rlPrune (no mark it would remove at once)
        if (d.c.lk) { M.lock[i] = true; return; }
        if (M.out[i] == null || r.en[i] > M.en[i]) { M.out[i] = s; M.en[i] = r.en[i]; M.cid[i] = d.c.id; }
      });
      M.ends.push(st + len);
    }
    S.frames.forEach((f, i) => {
      let lip = null; const L = () => (lip = lip || { ...(f.lip || {}), m: { ...((f.lip && f.lip.m) || {}) }, ma: { ...((f.lip && f.lip.ma) || {}) } });
      for (const [mid, M] of mouths) {
        if (M.lock[i]) continue;   // ✋ manual line: what the user set stays
        if (M.out[i] != null) { const v = vlVal(M.out[i]); L(); lip.m[mid] = v; lip.ma[mid] = M.cid[i]; continue; }
        // not speaking here: an earlier auto mark, or the first frame after a line → rest (closed)
        const was = f.lip && f.lip.ma && f.lip.ma[mid], after = i > 0 && M.out[i - 1] != null;
        if (was || after) { L(); lip.m[mid] = 0; delete lip.ma[mid]; }
      }
      if (!lip) return;
      if (!Object.keys(lip.ma).length) delete lip.ma;
      delete lip.pid; delete lip.lv; f.lip = lip; f.ver++; queueThumbFor(f); n++;
    });
    // 😀 the face set chosen for a line starts at its first frame
    const keep = S.cur;
    for (const d of D) {
      const root = ppPart(d.rid), s = d.c.fs && root && (root.sets || []).find(x => x.id === d.c.fs); if (!s) continue;
      const st = clipStart(d.c, 'voice', T); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= st + 1e-6) i++;
      S.cur = i; if (typeof window.setPut === 'function') window.setPut(root, s, i);   // char-sets.js (Frame VL A4)
    }
    S.cur = keep;
    return { addedFrames: added };
  });
  return { n, mouths: new Set(D.map(d => d.m.id)).size, skipped };
}
function rlDialog() {
  const clips = voiceClips();
  if (!clips.length) { toast('Chưa có giọng: bấm ＋ Thêm giọng hoặc 🎙 Thu giọng trước', 3500); return Promise.resolve(null); }
  const roots = S.pp ? lyrOrder().filter(p => !p.pinr) : [], name = id => fcName(id, roots.findIndex(r => r.id === id));
  // a draft: nothing changes until ✓
  const rows = clips.map(c => ({ c, rid: rlRole(c) || (c.mouth && ppPart(c.mouth) ? ppCharOf(ppPart(c.mouth)) : '') || '', say: c.say || '', fs: c.fs || '', lk: !!c.lk }));
  const T = frameStartTimes();
  const rowHtml = (r, k) => {
    const root = r.rid && ppPart(r.rid), sets = root ? (root.sets || []).filter(s => s.k === 'face') : [], m = root && lyrParts(r.rid).find(p => p.role === 'mouth');
    const st = clipStart(r.c, 'voice', T);
    return `<div class="rlRow" data-rl="${k}"><div class="rlHd"><b>${k + 1}. ${escHtml(r.c.name || 'Giọng')}</b><span class="lbl">${st == null ? '' : st.toFixed(2) + ' s'}</span></div>
      <div class="rlLine"><label>Vai <select data-rlk="rid">${prodOption('', '— chưa chọn (không nhép) —', r.rid)}${roots.map(p => prodOption(p.id, name(p.id), r.rid)).join('')}</select></label>
      <label>Biểu cảm đầu câu <select data-rlk="fs">${prodOption('', 'Giữ nguyên', r.fs)}${sets.map(s => prodOption(s.id, s.name, r.fs)).join('')}</select></label>
      <label class="chip small"><input type="checkbox" data-rlk="lk"${r.lk ? ' checked' : ''}> ✋ Sửa miệng bằng tay</label></div>
      <input class="rlSay" data-rlk="say" placeholder="Lời thoại (tuỳ chọn)" maxlength="200" value="${escHtml(r.say)}">
      ${r.rid && !m ? '<p class="faErr">⚠ Nhân vật này chưa có mảnh Miệng: chọn đầu → 👄 Điền đủ bộ miệng</p>' : ''}</div>`;
  };
  let split = VL.split !== false;
  return modal({
    title: '🎭 Thoại theo vai',
    html: `<p class="lbl" style="margin-top:0">Mỗi đoạn giọng là 1 câu. Chỉ câu đã chọn vai mới làm miệng của vai đó động; nhạc, tiếng động và giọng chưa chọn vai không kích miệng. Hết câu, miệng về ngậm.</p>
      <div id="rlRows" class="rlRows"></div>
      <label class="mrow"><input type="checkbox" id="rlSplit"${split ? ' checked' : ''}> Chia frame dài thành 0,1 s khi đang nói</label>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Nhép miệng theo vai', primary: true, value: 'go' }],
    onOpen: ov => {
      const box = ov.querySelector('#rlRows'), draw = () => { box.innerHTML = rows.map(rowHtml).join(''); }; draw();
      box.addEventListener('change', e => { const t = e.target, r = t.closest('[data-rl]'), k = t.dataset.rlk; if (!r || !k) return; const row = rows[+r.dataset.rl]; if (k === 'lk') row.lk = t.checked; else row[k] = t.value; if (k === 'rid') { row.fs = ''; draw(); } });
      box.addEventListener('input', e => { const t = e.target, r = t.closest('[data-rl]'); if (r && t.dataset.rlk === 'say') rows[+r.dataset.rl].say = t.value; });
      ov.querySelector('#rlSplit').addEventListener('change', e => { split = e.target.checked; });
      rlDialog.ov = ov; rlDialog.rows = rows;
    }
  }).then(async v => {
    if (v !== 'go') return null;
    // the role choices are part of the clips (undo with the lip-sync step)
    const pm = progress('Đang nghe giọng…'); let r;
    try {
      r = await rlRun({ split, rows });
    } finally { pm.close(); }
    if (typeof fxSyncBar === 'function') fxSyncBar();
    toast(`🎭 Nhép miệng ${r.n} frame cho ${r.mouths} vai${r.skipped.length ? ' · bỏ qua: ' + r.skipped.join(', ') : ''}. ↶ Hoàn tác nếu lỡ tay`, r.skipped.length ? 5000 : 3000);
    return r;
  });
}
{ const b = document.getElementById('dlBtn') || document.getElementById('fxLip'); if (b) { const x = document.createElement('button'); x.className = 'chip small'; x.id = 'rlBtn'; x.textContent = '🎭 Thoại theo vai…'; x.title = 'Gán mỗi đoạn giọng cho 1 nhân vật, nhép đúng miệng người nói'; x.addEventListener('click', () => rlDialog()); b.after(x); } }
