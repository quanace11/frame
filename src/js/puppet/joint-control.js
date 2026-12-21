/* ===== 🎛 Điều khiển khớp bằng lệnh (Frame VL J1) =====
   Menu → Nhân vật `jctl` / 🔎 → jcDialog. Mỗi dòng 1 lệnh chữ (tiếng Việt có/không dấu hoặc tiếng Anh), nên AI bên ngoài
   (ChatGPT, Gemini… người dùng tự hỏi) viết lệnh rồi dán vào; Frame chỉ đọc lệnh, KHÔNG gọi API AI. Lệnh:
     nâng|hạ <tay/chân/…> <độ>      xoay <bộ phận> <±độ>          hạ hông <px> (âm = nâng; 2 bàn chân giữ chỗ)
     khoá|giữ nguyên <tay/chân>     mở khoá <tay/chân>             với <tay/chân> tới <tên người|đối thủ> <vai|đầu|ngực|hông>
     sớm|muộn <n> (dời keyframe)    nghiêng <hệ số|%> (giảm nghiêng 50%)   lực <hệ số|%> (tăng lực 30%)   giữ <giây>
   Áp cho nhân vật đang chọn, ở frame ☑ (chọn nhiều) hoặc frame này; mỗi frame thành keyframe của layer đó.
   Khoá: đầu mút tay/chân bị khoá (và 📌 ghim `pin`) được IK trả về đúng chỗ cũ sau mỗi lệnh → sửa 1 phần không phá phần đã khoá.
   Góc bị kẹp theo 📐 giới hạn khớp (jlClampQ). Cả lô lệnh = 1 ppSnapStep (1 bước hoàn tác); lỗi đọc lệnh = không áp gì.
   jcRun(text, {rid, frames}) trả {ok, lines: [{t, ok, msg}]}; JC_OUT = lần chạy cuối (cho kiểm tra). */
let JC_OUT = null;
const JC_HELP = `Lệnh điều khiển khớp cho Frame (mỗi dòng 1 lệnh, số là độ / px / frame / giây):
nâng tay phải 15        (hạ tay trái 10; nâng chân phải 20)
xoay cẳng tay trái -30  (bộ phận: đầu, thân, cánh tay, cẳng tay, đùi, ống chân + trái/phải)
hạ hông 20              (âm = nâng hông; 2 bàn chân đứng yên)
khoá chân trái          (giữ nguyên đầu mút; mở khoá chân trái)
với tay phải tới đối thủ vai   (vai / đầu / ngực / hông; hoặc tên người thay cho "đối thủ")
sớm 3                   (dời keyframe này sớm hơn 3 frame; muộn 2 = trễ hơn)
giảm nghiêng 50%        (nghiêng 0.5 = còn nửa; nghiêng 1.3 = nghiêng thêm)
tăng lực 30%            (phóng to chuyển động so với frame trước)
giữ 0.5                 (giữ tư thế nửa giây)`;
// bộ phận / chuỗi tay chân
const JC_SIDE = { trai: 'L', left: 'L', l: 'L', phai: 'R', right: 'R', r: 'R' };
const JC_PART = [
  [/^(canh tay|bap tay|upper arm|arm[lr]?)$/, 'arm'], [/^(cang tay|khuyu tay|khuyu|forearm|fore[lr]?)$/, 'fore'],
  [/^(dui|thigh|leg[lr])$/, 'leg'], [/^(ong chan|cang chan|shin[lr]?)$/, 'shin'],
  [/^(tay|hand|ban tay)$/, 'ARM'], [/^(chan|leg|ban chan|foot)$/, 'LEG'],
  [/^(dau|head)$/, 'head'], [/^(than|nguoi|body|torso)$/, 'torso'], [/^(hong|goc|root|hip)$/, 'root'],
];
const JC_SPOT = { vai: 'shoulder', shoulder: 'shoulder', dau: 'head', head: 'head', nguc: 'chest', chest: 'chest', than: 'chest', hong: 'hip', hip: 'hip', bung: 'chest' };
// "tay phải" → {kind, sd}; role ids viết thẳng (armR, shinL…) cũng nhận
function jcPartOf(words) {
  let w = words.trim(), sd = '';
  const m = w.match(/^(.*?)\s*\b(trai|phai|left|right|l|r)$/); if (m) { w = m[1].trim(); sd = JC_SIDE[m[2]]; }
  const rr = w.match(/^(arm|fore|leg|shin)([lr])$/i); if (rr) return { kind: rr[1].toLowerCase(), sd: rr[2].toUpperCase() };
  for (const [re, k] of JC_PART) if (re.test(w)) return { kind: k, sd };
  return null;
}
// mảnh của nhân vật rid theo vai trò; chuỗi tay/chân = {up, lo}
const jcRole = (rid, role) => lyrParts(rid).find(p => p.role === role);
function jcChain(rid, pt) {
  if (!pt || !pt.sd) return null;
  if (pt.kind === 'ARM' || pt.kind === 'arm' || pt.kind === 'fore') { const up = jcRole(rid, 'arm' + pt.sd), lo = jcRole(rid, 'fore' + pt.sd); return lo && up ? { up, lo, key: 'arm' + pt.sd } : null; }
  if (pt.kind === 'LEG' || pt.kind === 'leg' || pt.kind === 'shin') { const up = jcRole(rid, 'leg' + pt.sd), lo = jcRole(rid, 'shin' + pt.sd); return lo && up ? { up, lo, key: 'leg' + pt.sd } : null; }
  return null;
}
function jcPiece(rid, pt) {
  if (!pt) return null;
  if (pt.kind === 'root') return ppPart(rid);
  if (pt.kind === 'head' || pt.kind === 'torso') return jcRole(rid, pt.kind) || (pt.kind === 'torso' ? ppPart(rid) : null);
  if (!pt.sd) return null;
  const role = { ARM: 'arm', LEG: 'leg' }[pt.kind] || pt.kind;
  return jcRole(rid, role + pt.sd);
}
const jcNum = s => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : null; };
// hệ số: "0.5", "x0.5", "50%" (giảm 50% → 0.5, tăng 30% → 1.3)
function jcFactor(s, dir) {
  const t = String(s).trim().replace(/^[x×*]/, ''); const v = jcNum(t); if (v == null) return null;
  if (/%$/.test(t)) return dir < 0 ? 1 - v / 100 : dir > 0 ? 1 + v / 100 : v / 100;
  return dir < 0 && v > 1 ? 1 / v : v;
}
// đọc 1 dòng → lệnh {op, ...} hoặc {err}
function jcParse(line, rid) {
  const raw = line.trim(); const t = libNorm(raw).replace(/\s+/g, ' ').replace(/[.:]+$/, '');
  if (!t) return null;
  let m;
  if ((m = t.match(/^(nang|ha|raise|lower) (.+?) (-?[\d.,]+)\s*(do|°|deg)?$/)) && !/^(hong|trong tam|hip)$/.test(m[2])) {
    const pt = jcPartOf(m[2]), p = jcPiece(rid, pt), a = jcNum(m[3]);
    if (!p || !p.parent) return { err: `không thấy "${m[2]}" (cần tay/chân có bên trái/phải)` };
    return { op: 'raise', p, a: /^(ha|lower)$/.test(m[1]) ? -a : a, ch: jcChain(rid, pt), raw };
  }
  if ((m = t.match(/^(xoay|rot|rotate) (.+?) ([+-]?[\d.,]+)\s*(do|°|deg)?$/))) {
    const p = jcPiece(rid, jcPartOf(m[2])); if (!p) return { err: `không thấy bộ phận "${m[2]}"` };
    return { op: 'rot', p, a: jcNum(m[3]), raw };
  }
  if ((m = t.match(/^(ha|nang) (hong|trong tam|hip) (-?[\d.,]+)\s*(px)?$/)) || (m = t.match(/^(hip) ()(-?[\d.,]+)/))) {
    const v = jcNum(m[3]); return { op: 'hip', dy: m[1] === 'nang' ? -v : v, raw };
  }
  if ((m = t.match(/^(mo khoa|unlock) (.+)$/))) { const c = jcChain(rid, jcPartOf(m[2])); return c ? { op: 'unlock', c, raw } : { err: `không thấy tay/chân "${m[2]}"` }; }
  if ((m = t.match(/^(khoa|giu nguyen|giu yen|lock|keep) (.+)$/))) { const c = jcChain(rid, jcPartOf(m[2])); return c ? { op: 'lock', c, raw } : { err: `không thấy tay/chân "${m[2]}"` }; }
  if ((m = t.match(/^(voi|dua|reach) (.+?) (toi|den|to) (.+) (vai|dau|nguc|than|hong|bung|shoulder|head|chest|hip)$/))) {
    const c = jcChain(rid, jcPartOf(m[2].replace(/^(ban) /, ''))); if (!c) return { err: `không thấy tay/chân "${m[2]}"` };
    const who = m[4].trim(), others = ppRoots().filter(r => r.id !== rid);
    let tg = /^(doi thu|opponent|enemy|nguoi kia)$/.test(who) ? null : others.find(r => libNorm(lyrName(r)).includes(who));
    if (!tg && !/^(doi thu|opponent|enemy|nguoi kia)$/.test(who)) return { err: `không thấy người "${m[4]}"` };
    return { op: 'reach', c, tg: tg ? tg.id : null, spot: JC_SPOT[m[5]], raw };
  }
  if ((m = t.match(/^(som|muon|earlier|later)( hon)? (\d+)( frame| hinh)?$/)) || (m = t.match(/^(?:doi )?(key) ()([+-]?\d+)/))) {
    const n = parseInt(m[3], 10); return { op: 'shift', n: /^(som|earlier)$/.test(m[1]) ? -n : n, raw };
  }
  if ((m = t.match(/^(giam |tang )?(nghieng|lean) (.+)$/))) { const k = jcFactor(m[3], m[1] === 'giam ' ? -1 : m[1] === 'tang ' ? 1 : 0); return k == null || k < 0 ? { err: 'hệ số nghiêng không hợp lệ' } : { op: 'lean', k, raw }; }
  if ((m = t.match(/^(giam |tang )?(luc|power|force) (.+)$/))) { const k = jcFactor(m[3], m[1] === 'giam ' ? -1 : m[1] === 'tang ' ? 1 : 0); return k == null || k <= 0 ? { err: 'hệ số lực không hợp lệ' } : { op: 'power', k, raw }; }
  if ((m = t.match(/^(giu|hold)( tu the| tu the thu| the thu)?( trong)? ([\d.,]+)\s*(s|giay|giây)?$/))) { const s = jcNum(m[4]); return s > 0 ? { op: 'hold', s, raw } : { err: 'số giây không hợp lệ' }; }
  return { err: 'không hiểu lệnh' };
}
// đầu mút (thế giới chưa chiếu) của mảnh p
const jcTip = (f, p) => fcNoStg(f, () => fcWorld(f, p, p.tip || ppTipOf(p)));
// điểm trên người tg: vai (khớp cánh tay gần nhất), đầu, ngực (giữa thân), hông (khớp gốc)
function jcSpotPt(f, tg, spot, from) {
  return fcNoStg(f, () => {
    if (spot === 'shoulder') {
      const arms = ['armL', 'armR'].map(r => jcRole(tg, r)).filter(Boolean).map(p => fcWorld(f, p, { x: p.px, y: p.py }));
      if (arms.length) return arms.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
    }
    const p = spot === 'head' ? jcRole(tg, 'head') : spot === 'chest' ? (jcRole(tg, 'torso') || ppPart(tg)) : ppPart(tg);
    if (!p) return null;
    if (spot === 'hip') return fcWorld(f, p, { x: p.px, y: p.py });
    const b = p.c ? { x: (p.ox || 0) + p.c.width / 2, y: (p.oy || 0) + p.c.height / 2 } : { x: p.px, y: p.py };
    return fcWorld(f, p, spot === 'chest' && p.tip ? { x: (p.px + p.tip.x) / 2, y: (p.py + p.tip.y) / 2 } : b);
  });
}
const jcFace = (f, rid) => { const o = ppRoots().filter(r => r.id !== rid); if (!o.length) return 1; const x = fcX(f, rid); const n = o.map(r => fcX(f, r.id)).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]; return n >= x ? 1 : -1; };
// chạy 1 lệnh trên frame f (locks = Map key → chuỗi); trả chuỗi cảnh báo (hoặc '')
function jcDo(f, i, rid, c, locks, prevPose) {
  const keep = new Map();   // đầu mút phải giữ: khoá + 📌 ghim
  for (const [k, ch] of locks) keep.set(k, { ch, at: jcTip(f, ch.lo) });
  for (const p of lyrParts(rid)) if (LOWER[p.role] && f.pp && f.pp[p.id] && f.pp[p.id].pin && !keep.has(LOWER[p.role])) { const up = ppPart(p.parent); if (up) keep.set(LOWER[p.role], { ch: { up, lo: p }, at: jcTip(f, p) }); }
  let note = '';
  const turn = (p, a) => { const q = ppQ(f, p.id); q.r = (q.r || 0) + a; if (jlClampQ(p, q)) note = `📐 ${p.name || p.role} chạm giới hạn khớp`; };
  if (c.op === 'raise') {
    const end = c.ch ? c.ch.lo : c.p, y0 = jcTip(f, end).y;
    turn(c.p, c.a); const y1 = jcTip(f, end).y; turn(c.p, -c.a);
    turn(c.p, (y1 < y0) === (c.a > 0) ? c.a : -c.a);   // dấu theo hướng làm đầu mút đi lên (nâng) / xuống (hạ)
  } else if (c.op === 'rot') {
    if (!c.p.parent) { const q = ppQ(f, c.p.id); q.r = (q.r || 0) + c.a; } else turn(c.p, c.a);
  } else if (c.op === 'hip') {
    for (const sd of ['L', 'R']) { const ch = jcChain(rid, { kind: 'leg', sd }); if (ch && !keep.has(ch.key)) keep.set(ch.key, { ch, at: jcTip(f, ch.lo) }); }
    const q = ppQ(f, rid); q.dy = (q.dy || 0) + c.dy;
  } else if (c.op === 'reach') {
    const from = jcTip(f, c.c.lo), tg = c.tg || ppRoots().filter(r => r.id !== rid).map(r => r.id).sort((a, b) => Math.abs(fcX(f, a) - fcX(f, rid)) - Math.abs(fcX(f, b) - fcX(f, rid)))[0];
    if (!tg) return '⚠ không có đối thủ';
    const T = jcSpotPt(f, tg, c.spot, from); if (!T) return '⚠ không thấy chỗ đó trên người kia';
    keep.delete(c.c.key);
    fcNoStg(f, () => fcIK(f, c.c.lo, T, jcFace(f, rid)));
    const e = Math.hypot(jcTip(f, c.c.lo).x - T.x, jcTip(f, c.c.lo).y - T.y); if (e > 3) note = `↔ còn cách ${Math.round(e)} px (xa quá tầm tay)`;
  } else if (c.op === 'lean') {
    for (const p of [ppPart(rid), jcRole(rid, 'torso')].filter((p, k, a) => p && a.indexOf(p) === k)) { const q = ppQ(f, p.id); q.r = (q.r || 0) * c.k; }
    for (const sd of ['L', 'R']) { const ch = jcChain(rid, { kind: 'leg', sd }); if (ch && !keep.has(ch.key)) keep.set(ch.key, { ch, at: jcTip(f, ch.lo) }); }
  } else if (c.op === 'power') {
    if (!prevPose) return '⚠ frame đầu: không có frame trước để so';
    for (const p of lyrParts(rid)) {
      const q = ppQ(f, p.id), b = prevPose[p.id] || {}; if ([...keep.values()].some(v => v.ch.lo === p || v.ch.up === p)) continue;
      q.r = (b.r || 0) + ((q.r || 0) - (b.r || 0)) * c.k; if (p.parent) jlClampQ(p, q);
      if (!p.parent) { q.dx = (b.dx || 0) + ((q.dx || 0) - (b.dx || 0)) * c.k; q.dy = (b.dy || 0) + ((q.dy || 0) - (b.dy || 0)) * c.k; }
    }
  }
  // trả đầu mút đã khoá về chỗ cũ
  for (const [, v] of keep) { fcNoStg(f, () => fcIK(f, v.ch.lo, v.at, jcFace(f, rid))); const e = Math.hypot(jcTip(f, v.ch.lo).x - v.at.x, jcTip(f, v.ch.lo).y - v.at.y); if (e > 2) note = `🔒 ${v.ch.lo.name || v.ch.lo.role} lệch ${Math.round(e)} px (với không tới)`; }
  ppLayerSetKey(f, rid, true); f.ver++; f.playKey = ''; markEdited(f);
  return note;
}
// chạy cả lô lệnh = 1 bước hoàn tác. o = {rid, frames: [chỉ số]}
async function jcRun(text, o = {}) {
  JC_OUT = null;
  const rid = o.rid || ppSelChar(); if (!rid || !ppPart(rid)) { const r = { ok: false, lines: [{ t: '', ok: false, msg: 'Chưa chọn nhân vật' }] }; JC_OUT = r; return r; }
  const src = String(text || '').split(/\n|;/), cmds = [], lines = [];
  for (const l of src) { const c = jcParse(l, rid); if (!c) continue; cmds.push(c); lines.push({ t: l.trim(), ok: !c.err, msg: c.err || '' }); }
  if (!cmds.length || cmds.some(c => c.err)) { const r = { ok: false, lines: cmds.length ? lines : [{ t: '', ok: false, msg: 'Chưa có lệnh' }] }; JC_OUT = r; return r; }
  let idx = (o.frames && o.frames.length ? o.frames : (msel.size ? mselIdx() : [S.cur])).slice().sort((a, b) => a - b);
  const locks = new Map(); let goTo = null;
  await ppSnapStep(async () => {
    const added = [];
    for (let n = 0; n < cmds.length; n++) {
      const c = cmds[n], L = lines[n];
      if (c.op === 'lock') { locks.set(c.c.key, c.c); L.msg = '🔒 khoá'; continue; }
      if (c.op === 'unlock') { locks.delete(c.c.key); L.msg = '🔓 mở khoá'; continue; }
      if (c.op === 'shift') {
        const ids = lyrParts(rid).map(p => p.id), out = [];
        idx = idx.map(i => {
          const j = i + c.n; if (j < 0 || j >= S.frames.length) { out.push(`frame ${i + 1}: ra ngoài phim`); return i; }
          const A = S.frames[i], B = S.frames[j]; if (ppLayerKey(B, rid) && j !== i) { out.push(`frame ${j + 1} đã là keyframe`); return i; }
          const pp = { ...(B.pp || {}) }; for (const id of ids) { if (A.pp && A.pp[id]) pp[id] = ppClone(A.pp[id]); else delete pp[id]; }
          B.pp = pp; ppLayerSetKey(B, rid, true); ppLayerSetKey(A, rid, false); A.ver++; B.ver++; markEdited(A); markEdited(B); return j;
        });
        ppRetween(); goTo = idx[0]; L.ok = !out.length; L.msg = out.length ? '⚠ ' + out.join(', ') : `↔ keyframe dời ${c.n < 0 ? 'sớm' : 'muộn'} ${Math.abs(c.n)} frame`; continue;
      }
      if (c.op === 'hold') {
        const i = idx[idx.length - 1], src0 = S.frames[i], k = Math.max(1, Math.round(c.s * 1000 / (src0.dur || 100)));
        const add = await kcInsert(i, k); add.forEach(g => { ppLayerSetKey(g, rid, true); }); added.push(...add);
        L.msg = `⏸ thêm ${k} frame giữ dáng (${(k * (src0.dur || 100) / 1000).toFixed(2)} s)`; continue;
      }
      const notes = [];
      for (const i of idx) {
        const f = S.frames[i], prev = i > 0 ? ppClone(ppPoseFor0(S.frames[i - 1])) : null;
        const w = jcDo(f, i, rid, c, locks, prev); if (w) notes.push(idx.length > 1 ? `frame ${i + 1}: ${w}` : w);
      }
      L.msg = notes.length ? notes.join('; ') : '✓'; if (notes.some(s => s.startsWith('⚠'))) L.ok = false;
      ppRetween();
    }
    return { addedFrames: added };
  });
  if (goTo != null && goTo !== S.cur) await selectFrame(goTo);
  const r = { ok: lines.every(l => l.ok), lines, frames: idx.map(i => S.frames[i].id) }; JC_OUT = r; return r;
}
// ảnh frame i vào canvas nhỏ
async function jcThumb(cv, i) {
  const f = S.frames[i]; if (!f) return; await ensureLoaded(f); await ensureLoaded(bgOf(f));
  const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
  x.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); drawFrameBase(x, f, bgOf(f)); x.setTransform(1, 0, 0, 1, 0, 0);
}
const JC_EX = [['Nâng tay', 'nâng tay phải 15'], ['Hạ hông', 'hạ hông 20'], ['Khoá chân', 'khoá chân trái'], ['Với tới vai', 'với tay phải tới đối thủ vai'],
  ['Sớm 3 frame', 'sớm 3'], ['Bớt nghiêng', 'giảm nghiêng 50%'], ['Tăng lực', 'tăng lực 30%'], ['Giữ 0,5 s', 'giữ 0.5']];
async function jcDialog() {
  const people = ppRoots(); if (!people.length) { toast('🎛 Chưa có nhân vật'); return; }
  const sel = ppSelChar(), rid0 = people.some(r => r.id === sel) ? sel : people[0].id;
  const sv = (() => { try { return localStorage.getItem('fs-jctl') || ''; } catch (e) { softFail('joint-control:load', e); return ''; } })();
  const scope = msel.size ? `${msel.size} frame ☑` : `frame ${S.cur + 1}`;
  const tw = 150, th = Math.round(tw * H / W);
  let previewed = false, keep = false;
  await modal({ title: '🎛 Điều khiển khớp bằng lệnh',
    html: `<p class="lbl" style="margin-top:0">Mỗi dòng 1 lệnh. Áp cho <b>${escHtml(scope)}</b>. Có thể nhờ AI bên ngoài viết lệnh rồi dán vào (Frame không gọi AI, chạy offline).</p>
<div class="mrow" style="gap:6px;flex-wrap:wrap"><select id="jcWho" style="min-height:44px">${people.map(r => `<option value="${r.id}"${r.id === rid0 ? ' selected' : ''}>${escHtml(lyrName(r))}</option>`).join('')}</select>
<button class="chip small" id="jcHelp">📋 Chép hướng dẫn cho AI</button></div>
<div class="mrow" style="gap:4px;flex-wrap:wrap;margin-top:6px">${JC_EX.map(([l, c]) => `<button class="chip small" data-jce="${escHtml(c)}">${escHtml(l)}</button>`).join('')}</div>
<textarea id="jcTxt" rows="5" style="width:100%;margin-top:6px;font-size:15px;box-sizing:border-box" placeholder="nâng tay phải 15">${escHtml(sv)}</textarea>
<div id="jcRep" class="lbl" style="white-space:pre-line;min-height:1.4em"></div>
<div class="mrow" style="gap:8px;align-items:flex-start"><div><div class="lbl">Trước</div><canvas id="jcBef" width="${tw}" height="${th}" style="border:1px solid var(--line)"></canvas></div>
<div><div class="lbl">Sau (xem trước)</div><canvas id="jcAft" width="${tw}" height="${th}" style="border:1px solid var(--line)"></canvas></div></div>`,
    onOpen: ov => {
      const tx = ov.querySelector('#jcTxt'), rep = ov.querySelector('#jcRep');
      void jcThumb(ov.querySelector('#jcBef'), S.cur);
      ov.querySelectorAll('[data-jce]').forEach(b => b.addEventListener('click', () => { tx.value = (tx.value.trim() ? tx.value.trim() + '\n' : '') + b.dataset.jce; }));
      ov.querySelector('#jcHelp').addEventListener('click', async () => { let ok = false; try { await navigator.clipboard.writeText(JC_HELP); ok = true; } catch (e) { softFail('joint-control:copy', e); } toast(ok ? '📋 Đã chép hướng dẫn: dán cho AI kèm việc muốn sửa' : 'Chưa chép được: xem hướng dẫn trong 🔎 Tìm → Điều khiển khớp', 3000); });
      const show = r => { rep.textContent = r.lines.map(l => `${l.ok ? '✓' : '⚠'} ${l.t}${l.msg && l.msg !== '✓' ? ' → ' + l.msg : ''}`).join('\n'); };
      ov.querySelector('.jcPrevB').addEventListener('click', async () => {
        if (previewed) { undo(); previewed = false; }
        const r = await jcRun(tx.value, { rid: ov.querySelector('#jcWho').value }); show(r);
        if (r.lines.some(l => l.ok) && r.frames) { previewed = true; await jcThumb(ov.querySelector('#jcAft'), S.frames.findIndex(f => f.id === r.frames[0])); }
      });
    },
    buttons: [{ label: 'Huỷ', value: null }, { label: '👁 Xem trước', cls: 'jcPrevB', action: () => false }, { label: '✓ Áp dụng', primary: true, action: async () => {
      const ov = [...document.querySelectorAll('.ov')].pop(), tx = ov.querySelector('#jcTxt');
      try { localStorage.setItem('fs-jctl', tx.value); } catch (e) { softFail('joint-control:save', e); }
      if (!previewed) { const r = await jcRun(tx.value, { rid: ov.querySelector('#jcWho').value }); if (!r.ok && !r.lines.some(l => l.ok && l.t)) { ov.querySelector('#jcRep').textContent = r.lines.map(l => `⚠ ${l.t} → ${l.msg}`).join('\n'); return false; } }
      keep = true;
    } }] });
  if (previewed && !keep) { undo(); toast('↶ Đã bỏ phần xem trước'); }
  else if (keep && JC_OUT) toast(JC_OUT.ok ? '🎛 Đã áp lệnh (↶ để hoàn tác)' : '🎛 Đã áp, có cảnh báo: xem lại tay chân', 2600);
}
