/* ===== 🧩 Bảng bộ phận của các góc + 🔄 Xem từng hình quanh lúc quay người =====
   Chỉ đọc, trừ 🔗 Ghép nhiều layer (gọi vwSetGroup = 1 bước hoàn tác).
   - vwBodyMap(group) → {views: [{rid, kind, angle, sure}], rows: [{id, label, cells: [{state, partId, name}]}], missing}
     state: ok · unsure (góc nghiêng, app đoán tay nào gần; xác nhận ở 🦴) · joined (bàn tay liền cẳng tay…) · away (mặt không thấy từ sau) · missing.
     Bộ phận lấy từ vwBody (🦴 liên kết khớp), L/R = trái / phải của nhân vật.
   - vwTurns(group) → [{at, from, to}]: at = frame đầu tiên của góc mới.
   - vwTurnFrames(group, at, n) → từng hình quanh lúc quay: góc, tay cầm đồ, chân dời, cao, cảnh báo (vwTurnWarn). Không sửa gì.
   - vwGuessKind(r): đoán góc của 1 layer theo tên, không có thì theo chỗ đứng 2 vai; không chắc thì '' để người dùng chọn.
   docs/goc-quay-nguoi.md, tests/test_quay_nguoi.py */
const VW_ROWS = [['head', 'Đầu'], ['eyes', 'Mắt'], ['mouth', 'Miệng'], ['torso', 'Thân'], ...[['upperArm', 'Bắp tay'], ['foreArm', 'Cẳng tay'], ['palm', 'Bàn tay'], ['thigh', 'Đùi'], ['shin', 'Ống chân'], ['sole', 'Bàn chân']].flatMap(([k, t]) => [[k + 'R', t + ' phải'], [k + 'L', t + ' trái']])];
const VW_STATE = { ok: ['✓', 'có'], unsure: ['?', 'cần xác nhận bên trái / phải'], joined: ['∪', 'liền với đoạn trên, chưa cắt riêng'], away: ['–', 'không thấy từ góc này'], missing: ['✕', 'thiếu'] };
const VW_SIDE = { L: 'tay trái', R: 'tay phải' };

function vwBodyMap(group) {
  const views = group.filter(r => r.vw).sort((a, b) => (vwAngleOf(a.vw.k) ?? 999) - (vwAngleOf(b.vw.k) ?? 999)).map(r => {
    const { guessed } = r3Map(r), side = guessed ? rjAuto(r, rjOf(r)).side : null;
    return { rid: r.id, kind: r.vw.k, angle: vwAngleOf(r.vw.k), sure: !side || side.sure, part: vwBody(r, false).part };
  });
  const cell = (v, id) => {
    const p = v.part[id], m = VW_TWIN.exec(id), o = p ? { partId: p.id, name: p.name || '' } : { partId: null, name: '' };
    if (p) return { ...o, state: m && !v.sure ? 'unsure' : 'ok' };
    if ((id === 'eyes' || id === 'mouth') && v.angle > 90 && v.angle < 270) return { ...o, state: 'away' };
    return { ...o, state: m && ((m[1] === 'palm' && v.part['foreArm' + m[2]]) || (m[1] === 'sole' && v.part['shin' + m[2]])) ? 'joined' : 'missing' };
  };
  const rows = VW_ROWS.map(([id, label]) => ({ id, label, cells: views.map(v => cell(v, id)) }));
  const missing = rows.flatMap(r => r.cells.flatMap((c, i) => (c.state === 'missing' ? [{ part: r.id, label: r.label, kind: views[i].kind, angle: views[i].angle, rid: views[i].rid }] : [])));
  return { views: views.map(({ part: _p, ...v }) => v), rows, missing };
}
function vwBodyDialog(group) {
  const m = vwBodyMap(group), unsure = m.views.filter(v => !v.sure);
  const head = m.views.map(v => `<th scope="col">${v.angle == null ? '' : v.angle + '°<br>'}${VW_KINDS[v.kind]}</th>`).join('');
  const body = m.rows.map(r => `<tr data-vbr="${r.id}"><th scope="row">${r.label}</th>${r.cells.map(c => `<td class="vb-${c.state}" title="${escHtml(`${r.label}: ${c.name || VW_STATE[c.state][1]}${c.state === 'unsure' ? ' (' + VW_STATE.unsure[1] + ')' : ''}`)}">${VW_STATE[c.state][0]}</td>`).join('')}</tr>`).join('');
  const miss = m.views.map(v => [v, m.missing.filter(q => q.rid === v.rid)]).filter(q => q[1].length);
  return modal({ title: `🧩 Bộ phận của "${setEsc(vwCharName(group))}"`, html: `<p class="lbl">Trái / phải là tay chân <b>của nhân vật</b>, không phải bên màn hình.</p>
<div class="vbWrap"><table class="vbTab"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table></div>
<p class="lbl">${Object.values(VW_STATE).map(([s, t]) => `${s} ${t}`).join(' · ')}</p>
${miss.length ? `<div class="vwWarn" id="vbMiss">${miss.map(([v, l]) => `<div>⚠ ${VW_LONG[v.kind]}: thiếu ${l.map(q => q.label.toLowerCase()).join(', ')}</div>`).join('')}</div>` : '<p class="lbl" id="vbMiss">Các góc có đủ bộ phận chính.</p>'}
${unsure.length ? `<div class="vwWarn">ℹ ${unsure.map(v => VW_LONG[v.kind]).join(', ')}: app đoán tay nào gần người xem. Mở 🦴 Liên kết khớp để xác nhận.</div>` : ''}`,
    buttons: [{ label: 'Đóng', value: null }, { label: '🦴 Liên kết khớp…', value: 'rig' }], onOpen: ov => ov.querySelector('.dlg').classList.add('vwDlg') });
}

/* --- 🔗 ghép nhiều layer thành các góc trong 1 lần --- */
const vwShoulders = r => { const ps = lyrParts(r.id), L = ps.find(p => p.role === 'armL'), R = ps.find(p => p.role === 'armR'); return L && R ? (L.px - R.px) / vwRestH(r.id) : 0; };
function vwGuessKind(r) {
  const t = ' ' + libNorm(lyrName(r)).replace(/[^a-z0-9/]+/g, ' ') + ' ', has = re => re.test(t), left = has(/ trai | left /), right = has(/ phai | right /), side = k => (left ? k + 'L' : right ? k + 'R' : '');
  const back = has(/ (sau|lung|back|rear) /), q34 = has(/ (3\/4|cheo|chech|q34) /), deg = / (0|45|90|135|180|225|270|315)( do)? /.exec(t);
  if (deg) return VW_ANGLES[deg[1]]; if (back && (q34 || left || right)) return side('rear'); if (back) return 'back'; if (q34) return side('q34'); if (has(/ (nghieng|side|profile) /)) return side('side'); if (has(/ (truoc|chinh dien|front) /)) return 'front';
  // tên không nói: 2 vai cách xa nhau và nhãn trái / phải là tay thật → thẳng mặt hoặc thẳng lưng
  const d = vwShoulders(r);
  return Math.abs(d) < 0.16 ? '' : d > 0 ? 'front' : 'back';
}
async function vwLinkMany(r) {
  const group = r.vw ? vwGroup(r.id) : [], taken = vwMapOf(group), list = [...(r.vw ? [] : [r]), ...vwLoose().filter(q => q !== r)], used = new Set(Object.keys(taken)); if (!list.length) { toast('Không còn nhân vật ghép nào chưa có góc', 3000); return null; }
  const pick = new Map([...list].sort((a, b) => Math.abs(vwShoulders(b)) - Math.abs(vwShoulders(a))).map(q => { const k = vwGuessKind(q), ok = k && !used.has(k); if (ok) used.add(k); return [q.id, ok ? k : '']; }));
  const v = await modal({ title: '🔗 Ghép nhiều layer thành các góc', html: `<p class="lbl">Chọn hướng nhìn của từng hình. Layer để "Không ghép" thì giữ nguyên. Ghép xong chỉ 1 góc hiện ở mỗi frame.</p><p class="lbl vwConv">${VW_CONV}</p><div class="vwGrid">${list.map(q => `<div class="vwCard" data-vlk="${q.id}"><b class="vwNm">${setEsc(lyrName(q))}</b><select aria-label="Góc của ${escHtml(lyrName(q))}"><option value="">Không ghép</option>${Object.entries(VW_ANGLES).map(([a, k]) => `<option value="${k}"${taken[k] ? ' disabled' : ''}${pick.get(q.id) === k ? ' selected' : ''}>${a}° ${VW_KINDS[k]}</option>`).join('')}</select></div>`).join('')}</div><p class="vwWarn" id="vlMsg" hidden></p>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Ghép', primary: true, value: 1 }], onOpen: (ov, close) => {
      ov.querySelector('.dlg').classList.add('vwDlg'); const go = [...ov.querySelectorAll('.btns .btn')].pop(), msg = ov.querySelector('#vlMsg');
      const read = () => [...ov.querySelectorAll('[data-vlk]')].map(d => [d.dataset.vlk, d.querySelector('select').value]).filter(q => q[1]);
      const sync = () => { const m = read(), two = m.find((q, i) => m.findIndex(x => x[1] === q[1]) !== i); msg.hidden = !two; msg.textContent = two ? `⚠ ${VW_LONG[two[1]]} đang chọn cho 2 layer` : ''; go.disabled = !m.length || !!two; };
      ov.querySelectorAll('[data-vlk]').forEach(d => { d.prepend(vwRestShot(ppPart(d.dataset.vlk), 192)); d.querySelector('select').addEventListener('change', sync); }); sync();
      go.addEventListener('click', e => { e.stopImmediatePropagation(); close({ map: Object.fromEntries(read().map(([id, k]) => [k, id])) }); }, true);
    } });
  if (!v || !v.map) return null;
  const all = { ...taken, ...v.map }, first = group[0] ? group[0].id : all.front || Object.values(all)[0];
  await vwSetGroup(first, all, r.vw ? undefined : charBaseName(lyrName(ppPart(first)))); return first;
}

/* --- 🔄 từng hình quanh lúc quay --- */
function vwTurns(group) {
  const out = []; let was = null;
  S.frames.forEach((f, i) => { const r = vwShown(f, group), k = r && vwKindOn(f, r); if (k && was && k !== was) out.push({ at: i, from: was, to: k }); was = k; });
  return out;
}
// đồ đang nằm trong tay góc r ở frame f: [{id, side}]
function vwHeldBy(f, r) {
  const { map } = r3Map(r, !!(f.pp && f.pp[r.id] && f.pp[r.id].fl));
  return vwHung(f, r.id).map(p => { const h = kcHolder(f, p.id); return h && !h.bk ? { id: p.id, name: lyrName(p), side: vwSideIn(map, h.id) } : null; }).filter(q => q && q.side);
}
function vwTurnWarn(a, b) {
  const w = []; if (!a.kind || !b.kind) return w;
  for (const h of a.held) { const n = b.held.find(q => q.id === h.id); if (n && n.side !== h.side) w.push({ code: 'HAND_CHANGED', text: `${h.name} chuyển từ ${VW_SIDE[h.side]} sang ${VW_SIDE[n.side]}` }); else if (!n && b.turned) w.push({ code: 'PROP_LEFT', text: `${h.name} không còn trong tay` }); }
  if (b.turned && b.foot > 0.03) w.push({ code: 'FOOT_JUMP', text: `Chỗ đứng nhảy ${Math.round(b.foot * 100)}% chiều cao người` });
  if (b.turned && Math.abs(b.tall / a.tall - 1) > 0.08) w.push({ code: 'SIZE_JUMP', text: `Cỡ người đổi ${Math.round((b.tall / a.tall - 1) * 100)}%` });
  return w;
}
function vwTurnFrames(group, at, n = 3) {
  const out = [];
  for (let i = Math.max(0, at - n - 1); i <= Math.min(S.frames.length - 1, at + n); i++) {
    const f = S.frames[i], r = vwShown(f, group), q = { i, id: f.id, kind: r ? vwKindOn(f, r) : null, rid: r ? r.id : null, held: r ? vwHeldBy(f, r) : [], turned: false, foot: 0, warn: [] };
    if (r) { const s = vwStand(f, r.id), p = f.pp[r.id] || {}; q.at = s ? { x: s.x, y: s.y } : null; q.tall = Math.abs(ppSv(p.sy)) * vwRestH(r.id); }
    const a = out[out.length - 1]; if (a) { q.turned = !!(q.kind && a.kind && q.kind !== a.kind); if (q.at && a.at) q.foot = Math.hypot(q.at.x - a.at.x, q.at.y - a.at.y) / Math.max(1, q.tall); q.warn = vwTurnWarn(a, q); }
    out.push(q);
  }
  return out[0].i < at - n ? out.slice(1) : out;   // hình thừa ở đầu chỉ để so
}
// ảnh các hình, cùng 1 khung cắt quanh nhân vật và đồ đang cầm nên so được chỗ đứng
async function vwTurnShots(list) {
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const q of list) { const f = S.frames[q.i]; for (const id of [q.rid, ...q.held.map(h => h.id)]) { const b = id && vwBox(f, id); if (b) { x0 = Math.min(x0, b.x - b.w / 2); x1 = Math.max(x1, b.x + b.w / 2); y0 = Math.min(y0, b.y - b.h); y1 = Math.max(y1, b.y); } } }
  if (x1 <= x0) { x0 = 0; y0 = 0; x1 = W; y1 = H; } const pad = 0.06 * (y1 - y0); x0 -= pad; y0 -= pad; x1 += pad; y1 += pad; const s = Math.min(1, 900 / (y1 - y0)), out = [], full = makeCanvas(W, H), x = full.getContext('2d');
  for (const q of list) {
    const f = S.frames[q.i]; await ensureLoaded(f); await ensureLoaded(bgOf(f)); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); drawFrameBase(x, f, bgOf(f));
    const c = makeCanvas(Math.max(1, Math.round((x1 - x0) * s)), Math.max(1, Math.round((y1 - y0) * s))), y = c.getContext('2d'); y.fillStyle = '#fff'; y.fillRect(0, 0, c.width, c.height); y.imageSmoothingQuality = 'high'; y.drawImage(full, -x0 * s, -y0 * s, W * s, H * s); out.push(c);
  }
  return out;
}
async function vwTurnDialog(rid) {
  const r = vwRootOf(rid || ppSel), group = r && r.vw ? vwGroup(r.id) : vwAll()[0]; if (!group) { toast('Chưa có nhân vật nhiều góc: tạo ở 🔄 Góc nhân vật trước', 3500); return; }
  const turns = vwTurns(group); if (!turns.length) { toast(`"${vwCharName(group)}" chưa quay người ở frame nào`, 3500); return; }
  if (playing) stopPlay();
  const gap = t => Math.abs(t.at - S.cur); let tn = turns.reduce((b, t, i) => (gap(t) < gap(turns[b]) ? i : b), 0), list = [], pics = [], cur = 0, timer = 0, job = 0;
  await modal({ title: `🔄 Quay người: ${setEsc(vwCharName(group))}`, html: `<div class="vwTurnTop"><label class="lbl">Lần quay<select id="vtPick">${turns.map((t, i) => `<option value="${i}"${i === tn ? ' selected' : ''}>Frame ${t.at + 1}: ${VW_KINDS[t.from]} → ${VW_KINDS[t.to]}</option>`).join('')}</select></label></div>
<div class="vwTurnBig"><canvas id="vtBig"></canvas></div><p class="lbl" id="vtInfo" aria-live="polite"></p><div class="vwTurnStrip" id="vtStrip"></div>
<div class="vwOpts"><button class="btn" id="vtPrev" aria-label="Hình trước">◀ Trước</button><button class="btn" id="vtPlay">▶ Chạy chậm</button><button class="btn" id="vtNext" aria-label="Hình sau">Sau ▶</button></div>`,
    buttons: [{ label: 'Đóng', value: null }, { label: '📍 Tới frame này', primary: true, value: 1, action: () => selectFrame(list[cur].i) }], onOpen: ov => {
      const $o = q => ov.querySelector(q); $o('.dlg').classList.add('vwDlg');
      const stop = () => { clearTimeout(timer); timer = 0; $o('#vtPlay').textContent = '▶ Chạy chậm'; };
      const show = i => {
        cur = (i + list.length) % list.length; const q = list[cur], c = pics[cur], b = $o('#vtBig'); b.width = c.width; b.height = c.height; b.getContext('2d').drawImage(c, 0, 0);
        const held = q.held.map(h => `${setEsc(h.name)}: <b>${VW_SIDE[h.side]}</b>`).join(', ');
        $o('#vtInfo').innerHTML = `Frame ${q.i + 1} · <b>${q.kind ? VW_LONG[q.kind] : 'đang ẩn'}</b>${held ? ' · ' + held : ''}${q.warn.map(w => `<br>⚠ ${setEsc(w.text)}`).join('') || (q.turned ? '<br>✓ Chỗ đứng, cỡ và tay cầm giữ nguyên' : '')}`;
        ov.querySelectorAll('[data-vti]').forEach((e, n) => { e.classList.toggle('on', n === cur); e.setAttribute('aria-pressed', n === cur); });
      };
      const open = async () => {
        const mine = ++job; stop(); const l = vwTurnFrames(group, turns[tn].at), p = await vwTurnShots(l); if (mine !== job || !ov.isConnected) return; list = l; pics = p;
        $o('#vtStrip').innerHTML = list.map((q, i) => `<button class="vwCard" data-vti="${i}"><b>${q.i + 1}</b><small>${q.kind ? VW_KINDS[q.kind] : 'ẩn'}${q.turned ? ' 🔄' : ''}${q.warn.length ? ' ⚠' : ''}</small></button>`).join('');
        ov.querySelectorAll('[data-vti]').forEach(e => { const c = pics[+e.dataset.vti], t = makeCanvas(Math.max(1, Math.round(c.width * 150 / c.height)), 150), x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, t.width, t.height); e.prepend(t); e.addEventListener('click', () => { stop(); show(+e.dataset.vti); }); });
        show(Math.max(0, list.findIndex(q => q.i === turns[tn].at)));
      };
      const tick = () => { if (!ov.isConnected) return; show(cur + 1); timer = setTimeout(tick, Math.max(120, S.frames[list[cur].i].dur * 4)); };
      $o('#vtPick').addEventListener('change', e => { tn = +e.target.value; open(); });
      $o('#vtPrev').addEventListener('click', () => { if (!list.length) return; stop(); show(cur - 1); }); $o('#vtNext').addEventListener('click', () => { if (!list.length) return; stop(); show(cur + 1); });
      $o('#vtPlay').addEventListener('click', () => { if (timer) return stop(); if (!list.length) return; $o('#vtPlay').textContent = '⏸ Dừng'; tick(); }); open();
    } });
  clearTimeout(timer); job++;
}
