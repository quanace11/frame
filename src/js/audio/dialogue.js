/* ===== 🎭 Thoại + diễn xuất (Võ Lâm D1–D3) =====
   Dựa trên 💬 Phụ đề từng chữ (`S.audio.subs`: thời gian từng chữ trong file giọng) nên không cần nhận dạng giọng nói.
   👄 Nhép miệng theo âm tiếng Việt (`dlLip`): mỗi frame trong lúc nói lấy chữ đang nói, `dlVowel` tìm vần chính (bỏ dấu
   thanh, giữ â ă ê ô ơ ư; "qu"/"gi" là phụ âm đầu) → hình miệng `open` (a, ă) / `half` (â, ơ) / `o` (o, ô, u) / `e` (e, ê,
   i, y, ư); chữ bắt đầu bằng m/b/p/ph/v thì 22% đầu ngậm, kết thúc m/p thì 20% cuối ngậm; giữa 2 chữ < 0,12 s = hé, lặng =
   ngậm. Ghi vào `f.lip.m[id miệng]` = số (0/0,5/1 như 🗣 Tự nhép miệng) hoặc tên hình (`o`, `e`): `swLipV` (switch-ring.js)
   dùng hình cùng tên của bộ 👄 Điền đủ bộ miệng, không có thì `dlNum` đổi ra mức há. Frame dài hơn 140 ms trong lúc nói được
   chia thành các frame 0,1 s (`dlSplit`, `frameCopyOf(…, true)` giữ keyframe; camera/rung/chớp chỉ ở mảnh đầu, `tre` sang mảnh
   cuối) để miệng kịp đổi.
   😀 Tự đổi biểu cảm theo câu (`dlMood`): đọc chữ của từng câu (không dấu, `libNorm`) theo từ khoá + dấu "?!" → `DL_MOODS`
   Vui / Buồn / Tức / Ngạc nhiên / Bình thường; người dùng sửa từng câu trong hộp. Áp (`dlFaces`) = 😀 bộ biểu cảm của nhân vật
   (char-sets, tên bộ khớp `rx`) hoặc hình của lớp nhiều hình ✏️ Xưởng vẽ xương (`sw`); từ frame đầu câu tới hết câu + 0,3 s,
   frame sau câu về Bình thường (hoặc hình cũ).
   📄 Xuất phụ đề SRT (`dlSrt`): câu của 💬 Phụ đề theo thời gian phim; chưa có thì lấy các đoạn chữ trên phim (`txRun`).
   Nhép miệng + biểu cảm = 1 bước hoàn tác (`ppSnapStep`). Nút `#dlBtn` dòng Lồng tiếng (tab 🎵), Menu → Nhân vật / Xuất. */
const DL_SHAPES = { closed: 0, half: 0.5, open: 1, o: 0.6, e: 0.45 };
function dlNum(k) { return typeof k === 'string' ? (DL_SHAPES[k] ?? 0.5) : k; }
const DL_MOODS = {
  normal: ['😐 Bình thường', /binh thuong|normal|mac dinh|thuong/],
  happy: ['😀 Vui', /vui|cuoi|smile|happy|grin|hanh phuc/],
  sad: ['😭 Buồn', /buon|khoc|cry|sad/],
  angry: ['😠 Tức', /tuc|gian|angry|mad|cau/],
  wow: ['😲 Ngạc nhiên', /ngac nhien|wow|bat ngo|surprise|soc/],
  alert:['Chú ý',/^chu y$/], doubt:['Nghi ngờ',/^nghi ngo$/], breath:['Nín thở',/^nin tho$/],
  startled:['Giật mình',/^giat minh$/], scared:['Hoảng sợ',/^hoang so$/]
};
const DL_KW = {
  angry: ['tuc', 'gian', 'cut', 'cam mom', 'im di', 'im mom', 'do khon', 'dang chet', 'to chet', 'giet', 'bo may', 'cut di', 'dung lai', 'hon lao', 'lao xuoc'],
  sad: ['buon', 'khoc', 'tiec', 'xin loi', 'that vong', 'co don', 'huhu', 'hu hu', 'nho qua', 'dau qua', 'kho qua', 'tham', 'mat roi', 'chet roi'],
  happy: ['haha', 'ha ha', 'hihi', 'hehe', 'vui', 'tuyet', 'thich', 'yeu', 'cam on', 'hay qua', 'gioi qua', 'hoan ho', 'thang roi', 'dep qua', 'ngon'],
  wow: ['troi oi', 'that sao', 'sao co the', 'wow', 'oa', 'gi co', 'khong the nao', 'that a', 'cai gi', 'hay sao', 'ua']
};
// mood of one sentence from its words (key words first, then "?!" / "!?")
function dlMood(text) {
  const raw = String(text || ''), t = ' ' + libNorm(raw).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  for (const m of ['angry', 'sad', 'happy', 'wow']) if (DL_KW[m].some(k => t.includes(' ' + k + ' '))) return m;
  if (/\?!|!\?/.test(raw)) return 'wow';
  if (/!{2,}/.test(raw)) return 'angry';
  return 'normal';
}
// main vowel of a Vietnamese word → mouth picture, + whether it starts / ends with closed lips
function dlVowel(word) {
  const d = String(word || '').toLowerCase().normalize('NFD');
  const L = [];   // letters: base + quality mark (^ circumflex, ( breve, + horn); tone marks dropped
  for (const ch of d) {
    if (ch === '̂') { if (L.length) L[L.length - 1] += '^'; } else if (ch === '̆') { if (L.length) L[L.length - 1] += '('; } else if (ch === '̛') { if (L.length) L[L.length - 1] += '+'; } else if (/[a-zđ]/.test(ch)) L.push(ch);
  }
  if (!L.length) return { s: 'half', lab0: false, lab1: false };
  const isV = x => /^[aeiouy]/.test(x); let i = 0;
  if (L[0] === 'q' && L[1] === 'u') i = 2; else if (L[0] === 'g' && L[1] === 'i' && L[2] && isV(L[2])) i = 2;
  else while (i < L.length && !isV(L[i])) i++;
  const nuc = []; let j = i; while (j < L.length && isV(L[j])) nuc.push(L[j++]);
  const shp = { a: 'open', 'a(': 'open', 'a^': 'half', 'o+': 'half', o: 'o', 'o^': 'o', u: 'o', 'u+': 'e', e: 'e', 'e^': 'e', i: 'e', y: 'e' };
  const rank = { open: 3, half: 2, o: 1, e: 0 };
  // "ia", "ưa", "ua": the trailing a is a soft schwa, not a wide open mouth
  let s = null;
  nuc.forEach((v, k) => { let x = shp[v] || 'half'; if (v === 'a' && k > 0 && /^(i|u|u\+|y)$/.test(nuc[k - 1]) && k === nuc.length - 1 && j === L.length) x = 'half'; if (!s || rank[x] > rank[s]) s = x; });
  const on = L.slice(0, i).join(''), fin = L.slice(j).join('');
  return { s: s || 'half', lab0: /^(m|b|p|v|ph)/.test(on), lab1: /^(m|p)$/.test(fin) };
}
function dlShapeAt(w, u) { const v = dlVowel(w.t); if (u < 0.22 && v.lab0) return 'closed'; if (u > 0.8 && v.lab1) return 'closed'; return v.s; }
// the speaking clip with timed words, in film seconds
function dlWords(T) {
  const s = S.audio && S.audio.subs, c = s && subClip(s); if (!c || !s.w || !s.w.length) return null;
  T = T || frameStartTimes(); const st = clipStart(c, 'voice', T); if (st == null) return null; const off = clipOff(c);
  return { c, w: s.w.map(w => ({ ...w, A: st + w.a - off, B: st + w.b - off })) };
}
function dlSentences(W) {
  const out = []; let cur = [];
  W.forEach((w, i) => { cur.push(w); if (w.nl || i === W.length - 1) { out.push({ words: cur, A: cur[0].A, B: cur[cur.length - 1].B, text: cur.map(x => x.t).join(' ') }); cur = []; } });
  return out;
}
// mouth picture for film time tm (null = outside the speech, leave the frame alone)
function dlShapeTime(W, tm) {
  if (!W.length || tm < W[0].A - 0.05 || tm > W[W.length - 1].B + 0.15) return null;
  for (let k = 0; k < W.length; k++) { const w = W[k]; if (tm >= w.A && tm < w.B) return dlShapeAt(w, (tm - w.A) / Math.max(0.01, w.B - w.A)); }
  const nx = W.findIndex(w => w.A > tm), pv = nx < 0 ? W[W.length - 1] : W[nx - 1], nw = nx < 0 ? null : W[nx];
  if (pv && nw && tm - pv.B < 0.12 && nw.A - tm < 0.12 && !pv.nl) return 'half';
  return 'closed';
}
// split long frames inside [a, b] (film seconds) into ~0.1 s copies so the mouth can change; returns the new frames
async function dlSplit(a, b) {
  const added = []; let T = frameStartTimes();
  for (let i = 0; i < S.frames.length; i++) {
    const f = S.frames[i]; if (T[i + 1] <= a || T[i] >= b || f.dur <= 140) continue;
    const n = Math.min(40, Math.round(f.dur / 100)); if (n < 2) continue;
    await ensureLoaded(f); const d = f.dur / n, parts = [];
    for (let k = 1; k < n; k++) { const g = frameCopyOf(f, true); g.dur = d; g.cam = null; g.shake = 0; g.flash = false; parts.push(g); }
    if (f.tre) { parts[parts.length - 1].tre = f.tre; delete f.tre; }
    f.dur = d; S.frames.splice(i + 1, 0, ...parts); loaded.push(...parts); added.push(...parts);
    i += parts.length; T = frameStartTimes();
  }
  if (added.length) evictSoon();
  return added;
}
function dlLip(W, mouth) {
  const T = frameStartTimes(); let n = 0;
  S.frames.forEach((f, i) => {
    const sh = dlShapeTime(W, (T[i] + T[i + 1]) / 2); if (sh == null) return;
    const v = sh === 'closed' ? 0 : sh === 'half' ? 0.5 : sh === 'open' ? 1 : sh;
    f.lip = { ...(f.lip || {}), m: { ...((f.lip && f.lip.m) || {}), [mouth.id]: v } }; delete f.lip.pid; delete f.lip.lv; f.ver++; queueThumbFor(f); n++;
  });
  return n;
}
// how character rid can show each mood: 😀 face sets by name, or pictures of ✏️ multi-picture layers
function dlFaces(rid) {
  const root = ppPart(rid), out = {}; if (!root) return out;
  for (const [m, [, rx]] of Object.entries(DL_MOODS)) {
    const s = (root.sets || []).find(x => x.k === 'face' && rx.test(libNorm(x.name)));
    if (s) { out[m] = { set: s }; continue; }
    const sw = {}; for (const L of ((root.dv && root.dv.layers) || [])) { if (!L.vars || L.vars.length < 2) continue; const k = L.vars.findIndex(v => rx.test(libNorm(v.name))); if (k >= 0) sw[L.id] = k; }
    if (Object.keys(sw).length) out[m] = { sw };
  }
  return out;
}
function dlFaceOn(f, rid, fc, key) {
  if(f.pp?.[rid]?.elHold && !fc.manual)return;
  const root = ppPart(rid);
  if (fc.set) {
    const byKey = new Map(charParts(root).map(q => [charRid(q), q]));
    for (const [k, vi] of Object.entries(fc.set.v)) { const q = byKey.get(k); if (!q) continue; const ps = ppQ(f, q.id); if (vi > 0 && vi <= (q.alts || []).length) ps.v = vi; else delete ps.v; if (key) ppMarkKey(f, q.id); }
    if (fc.set.sw) { const ps = ppQ(f, rid); ps.sw = { ...(ps.sw || {}), ...fc.set.sw }; if (ps.swm) { ps.swm = { ...ps.swm }; for (const k of Object.keys(fc.set.sw)) delete ps.swm[k]; } if (key) ppMarkKey(f, rid); }
  }
  if (fc.sw) { const ps = ppQ(f, rid); ps.sw = { ...(ps.sw || {}), ...fc.sw }; if (ps.swm) { ps.swm = { ...ps.swm }; for (const k of Object.keys(fc.sw)) delete ps.swm[k]; } if (key) ppMarkKey(f, rid); }
  markEdited(f);
}
function dlMoodApply(sents, moods, rid) {
  const faces = dlFaces(rid), T = frameStartTimes(), nF = S.frames.length; let n = 0;
  const idxIn = (a, b) => { const r = []; for (let i = 0; i < nF; i++) if (T[i + 1] > a && T[i] < b) r.push(i); return r; };
  const used = new Set();
  sents.forEach((s, k) => {
    const fc = faces[moods[k]]; if (!fc) return;
    const nx = sents[k + 1], end = Math.min(s.B + 0.3, nx ? nx.A - 0.05 : Infinity);
    idxIn(s.A - 0.1, end).forEach((i, j) => { dlFaceOn(S.frames[i], rid, fc, j === 0); used.add(i); }); n++;
  });
  // back to normal right after the last sentence
  const back = faces.normal; if (back && sents.length) { const last = Math.max(-1, ...used); if (last >= 0 && last + 1 < nF && !used.has(last + 1)) dlFaceOn(S.frames[last + 1], rid, back, true); }
  return n;
}

/* --- 📄 SRT --- */
function dlSrtTime(s) { s = Math.max(0, s); const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sc = Math.floor(ms / 1000) % 60, r = ms % 1000; const p = (x, n = 2) => String(x).padStart(n, '0'); return `${p(h)}:${p(m)}:${p(sc)},${p(r, 3)}`; }
function dlCues() {
  const T = frameStartTimes(), D = dlWords(T);
  if (D) return dlSentences(D.w).map(s => ({ a: s.A, b: s.B + 0.3, text: s.text })).map((c, i, a) => ({ ...c, b: a[i + 1] ? Math.min(c.b, a[i + 1].a) : c.b }));
  const out = [], open = new Map();   // texts on the frames: one cue per run of frames with the same text id
  S.frames.forEach((f, i) => {
    const ids = new Set();
    for (const t of f.texts || []) { if (!t.str || !String(t.str).trim()) continue; ids.add(t.id); const o = open.get(t.id); if (o && o.last === i - 1 && o.text === t.str) { o.last = i; o.b = T[i + 1]; } else { if (o) out.push(o); open.set(t.id, { a: T[i], b: T[i + 1], last: i, text: String(t.str) }); } }
    for (const [id, o] of [...open]) if (!ids.has(id)) { out.push(o); open.delete(id); }
  });
  out.push(...open.values());
  return out.sort((x, y) => x.a - y.a).map(o => ({ a: o.a, b: o.b, text: o.text }));
}
function dlSrt() { return dlCues().map((c, i) => `${i + 1}\n${dlSrtTime(c.a)} --> ${dlSrtTime(c.b)}\n${String(c.text).replace(/\r/g, '').trim()}\n`).join('\n'); }
async function dlSrtExport() {
  const cues = dlCues(); if (!cues.length) { toast('Chưa có lời thoại: làm 💬 Phụ đề theo giọng hoặc thêm chữ lên frame trước', 3500); return false; }
  const name = (S.projName || 'phu-de').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'phu-de';
  await deliverFile(new Blob(['﻿' + dlSrt()], { type: 'application/x-subrip' }), `${name}.srt`);
  toast(`📄 Đã xuất ${cues.length} câu phụ đề (.srt)`, 2500); return true;
}

/* --- 🎭 hộp thoại --- */
async function dlDialog() {
  if (playing) stopPlay();
  const D = dlWords(), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (!D) {
    const v = await modal({ title: '🎭 Thoại + diễn xuất', html: `<p>Cần lời thoại có thời gian từng chữ trước: thêm giọng (＋ Thêm giọng / 🎙 Thu giọng) rồi làm <b>💬 Phụ đề theo giọng</b> (dán lời, app tự chia chữ).</p><p class="hint">Chỉ cần xuất phụ đề .srt từ chữ đã có trên phim thì bấm 📄.</p>`,
      buttons: [{ label: 'Đóng', value: null }, { label: '📄 Xuất SRT', value: 'srt' }, ...(voiceClips().length ? [{ label: '💬 Làm phụ đề', value: 'sub', primary: true }] : [])] });
    if (v === 'srt') return dlSrtExport();
    if (v === 'sub') { await subDialog(); if (dlWords()) return dlDialog(); }
    return null;
  }
  const mouth = voiceMouth(D.c), rid = mouth ? ppCharOf(mouth) : null, faces = rid ? dlFaces(rid) : {}, sents = dlSentences(D.w);
  const moods = sents.map(s => dlMood(s.text)), have = Object.keys(faces);
  const opts = v => Object.entries(DL_MOODS).map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}${faces[k] ? '' : ' disabled'}>${x[0]}${faces[k] ? '' : ' (chưa có)'}</option>`).join('');
  const rows = sents.map((s, k) => `<div class="dlRow"><span class="dlT">${dlSrtTime(s.A).slice(3, 8)}</span><span class="dlS">${esc(s.text)}</span><select data-dlm="${k}">${opts(moods[k])}</select></div>`).join('');
  let dialog;
  const v = await modal({
    title: '🎭 Thoại + diễn xuất',
    html: `<p class="hint">${sents.length} câu thoại · ${mouth ? 'nhân vật nói: <b>' + esc((ppPart(rid) && ppPart(rid).lname) || 'nhân vật có miệng') + '</b>' : '<b>chưa có mảnh Miệng</b> (Ghép → vai trò Miệng)'}</p>
      <p><label>Nguồn lời <select id="dlRole"><option value="speaker">Nhân vật nói</option><option value="narrator">Người kể</option><option value="radio">Bộ đàm ngoài hình</option></select></label>
      <label>Phản ứng <select id="dlListener"><option value="">Theo người nói</option>${ppRoots().map(r=>`<option value="${esc(r.id)}">${esc(lyrName(r))}</option>`).join('')}</select></label></p>
      <label class="chip small"><input type="checkbox" id="dlLipOn"${mouth ? ' checked' : ' disabled'}> 👄 Nhép miệng theo âm tiếng Việt (a há to, o tròn, i/e dẹt, m/b/p ngậm)</label>
      <label class="chip small"><input type="checkbox" id="dlSplitOn"${mouth ? ' checked' : ' disabled'}> Chia nhỏ frame lúc nói (0,1 s) để miệng kịp đổi</label>
      <label class="chip small"><input type="checkbox" id="dlMoodOn"${have.length ? ' checked' : ' disabled'}> 😀 Tự đổi biểu cảm theo câu</label>
      ${have.length ? '' : '<p class="hint">Nhân vật chưa có biểu cảm: 👕😀 Lưu thành bộ (đặt tên Vui, Buồn, Tức, Ngạc nhiên, Bình thường) hoặc 😀 Mặt biểu cảm trong ✏️ Xưởng vẽ xương.</p>'}
      <div class="dlRows">${rows}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '📄 Xuất SRT', value: 'srt' }, { label: '✓ Diễn theo lời', value: 'go', primary: true }],
    onOpen: ov => {
      dialog=ov;const role=ov.querySelector('#dlRole'),listener=ov.querySelector('#dlListener');
      role.value=D.c.elRole||'speaker';
      const refresh=()=>{
        const speak=role.value==='speaker';
        for(const id of ['dlLipOn','dlSplitOn'])ov.querySelector('#'+id).disabled=!speak||!mouth;
        const target=dlFaces(listener.value||(speak?rid:null));
        const mood=ov.querySelector('#dlMoodOn');mood.disabled=!Object.keys(target).length;
        ov.querySelectorAll('[data-dlm]').forEach(sel=>{for(const opt of sel.options){opt.disabled=!target[opt.value];opt.textContent=DL_MOODS[opt.value][0]}});
      };
      listener.onchange=role.onchange=refresh;refresh();
      ov.querySelectorAll('[data-dlm]').forEach(s => s.addEventListener('change', () => { moods[+s.dataset.dlm] = s.value; })) }
  });
  if (v === 'srt') return dlSrtExport();
  if (v !== 'go') return null;
  const field=id=>dialog.querySelector('#'+id), checked=id=>!field(id).disabled&&field(id).checked;
  return dlRun({lip:checked('dlLipOn'),split:checked('dlSplitOn'),mood:checked('dlMoodOn'),moods,
    role:field('dlRole').value,listener:field('dlListener').value});
}
// o = {lip, split, mood, moods[]} → one undo step; plays the spoken part afterwards
async function dlRun(o) {
  const D0 = dlWords(); if (!D0) return null;
  const role=o.role||D0.c.elRole||'speaker';
  const mouth=role==='speaker'?voiceMouth(D0.c):null, rid=o.listener||(mouth?ppCharOf(mouth):null); let nl = 0, nm = 0, na = 0;
  await ppSnapStep(async () => {
    if(o.role)D0.c.elRole=role;
    let added = [];
    if (o.lip && mouth && o.split) added = await dlSplit(D0.w[0].A - 0.05, D0.w[D0.w.length - 1].B + 0.15);
    const D = dlWords();   // frame times changed
    if (o.lip && mouth) nl = dlLip(D.w, mouth);
    if (o.mood && rid) { const s = dlSentences(D.w); nm = dlMoodApply(s, o.moods || s.map(x => dlMood(x.text)), rid); }
    na = added.length; return { addedFrames: added };
  });
  const T = frameStartTimes(), D = dlWords(T);
  if (D) { const a = T.findIndex(t => t > D.w[0].A) - 1, b = T.findIndex(t => t >= D.w[D.w.length - 1].B); playRangeOnce = [Math.max(0, a), b < 0 ? S.frames.length - 1 : Math.min(S.frames.length - 1, b)]; }
  toast(`🎭 ${nl ? `Nhép miệng ${nl} frame` : ''}${nl && nm ? ' · ' : ''}${nm ? `biểu cảm ${nm} câu` : ''}${na ? ` · thêm ${na} frame` : ''}${!nl && !nm ? 'Không có gì để đổi' : ''}. ↶ Hoàn tác nếu lỡ tay`, 3500);
  if ((nl || nm) && playRangeOnce) startPlay();
  return { nl, nm, na };
}
{ const b = document.getElementById('fxLip'); if (b) { const x = document.createElement('button'); x.className = 'chip small'; x.id = 'dlBtn'; x.textContent = '🎭 Diễn theo lời thoại…'; x.title = 'Nhép miệng theo âm tiếng Việt, tự đổi biểu cảm theo câu, xuất phụ đề .srt'; x.addEventListener('click', () => dlDialog()); b.after(x); } }
