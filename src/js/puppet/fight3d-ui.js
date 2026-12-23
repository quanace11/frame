/* ===== 🥋 Bảng Đánh nhau 3D: chọn 2 người, xếp các lượt, xem thử bằng xương 3D (chưa ghi), rồi dựng =====
   F3D = trạng thái bảng đang mở; lựa chọn nhớ ở localStorage fs-fight3d. Dựng = f3Apply, 1 bước hoàn tác. */
let F3D = null;
const F3_BKS = { keep: 'Giữ nền đang có', none: 'Bỏ phông 3D', ...C3_BK };
function f3Memo() { let o = null; try { o = JSON.parse(localStorage.getItem('fs-fight3d') || 'null'); } catch (e) { softFail('fight3d-ui.js:memo', e); } o = rjObj(o) ? o : {}; const beats = (Array.isArray(o.beats) ? o.beats : []).map(f3Clean).filter(Boolean).slice(0, 30); return { beats: beats.length ? beats : F3_TPL.duel[1].map(f3Row), speed: rjHas(F3_SPD, o.speed) ? o.speed : 'normal', cam: rjHas(F3_CAM, o.cam) ? o.cam : 'cuts', bk: rjHas(F3_BKS, o.bk) ? o.bk : 'keep', fx: o.fx !== false }; }
const f3Row = q => f3Clean({ by: q[0], atk: q[1], re: q[2], aim: q[3] });
const f3Save = () => { const { beats, speed, cam, bk, fx } = F3D; try { localStorage.setItem('fs-fight3d', JSON.stringify({ beats, speed, cam, bk, fx })); } catch (e) { softFail('fight3d-ui.js:save', e); } };
const f3Sel = (id, obj, v, label, pick = q => q) => `<label>${label}<select ${id}>${Object.entries(obj).map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${setEsc(pick(n))}</option>`).join('')}</select></label>`;
// tính lại cả trận cho khung xem thử (không đụng dự án)
function f3Re(ov) {
  const D = F3D, i = S.cur, st = c3StageOf(i), A = f3Man(D.a, i, st), B = f3Man(D.b, i, st), msg = ov.querySelector('#f3Msg'); D.plan = null; if (!A || !B || !D.beats.length) { msg.textContent = !D.beats.length ? 'Thêm ít nhất 1 lượt' : 'Một người đang ẩn ở frame này'; ov.querySelector('#f3Go').disabled = true; return; }
  const P = f3Plan(A, B, D.beats); delete st.c; D.plan = P; D.men = { a: A, b: B }; D.st = st; D.t = 0; const all = [...P.keys.a, ...P.keys.b], x = all.map(k => k.a.X), z = all.map(k => k.a.Z), mid = v => (Math.min(...v) + Math.max(...v)) / 2, tall = Math.max(A.s, B.s), c = { ...c3Base(mid(x), mid(z)), o: 0, d: stgD(), h: 1 }; D.span = Math.max(Math.max(...x) - Math.min(...x), Math.max(...z) - Math.min(...z)) + 1.5 * tall; D.tall = tall; D.c = c;
  const n = P.n, sec = n * F3_SPD[D.speed][1] / 1000; msg.textContent = `Thêm ${n} frame (khoảng ${sec.toFixed(1).replace('.', ',')} giây) sau frame ${i + 1}${P.notes.length ? `. ! Lượt ${P.notes.map(q => q + 1).join(', ')}: với chưa tới, thử đổi chỗ nhắm` : ''}`; ov.querySelector('#f3Go').disabled = false;
}
function f3Paint(ov) {
  const D = F3D, { x, w, h } = r3Fit(ov.querySelector('#f3Cv')), P = D && D.plan; if (!P) return; const a = D.ang * DEG, k = Math.min(w / D.span, h / (1.5 * D.tall)), at = p => { const dx = p.X - D.c.x, dz = p.Z - D.c.z, u = dx * Math.cos(a) + dz * Math.sin(a), v = dz * Math.cos(a) - dx * Math.sin(a); return { x: w / 2 + u * k, y: h * 0.86 - (p.H + v * 0.28) * k, z: -v }; };
  x.strokeStyle = '#d5dae4'; x.lineWidth = 1; for (let n = -6; n <= 6; n++) for (const q of [[[n, -6], [n, 6]], [[-6, n], [6, n]]]) { const [A, B] = q.map(([X, Z]) => at({ X: D.c.x + X * D.tall / 3, Z: D.c.z + Z * D.tall / 3, H: 0 })); x.beginPath(); x.moveTo(A.x, A.y); x.lineTo(B.x, B.y); x.stroke(); }
  const t = Math.min(P.n, Math.floor(D.t)), two = ['a', 'b'].map(n => { const K = P.keys[n][t], F = r3Fk(D.men[n].L, K.p), m = { ...K.a, L: D.men[n].L }; return { n, F, J: Object.fromEntries(Object.entries(F.J).map(([id, v]) => [id, at(f3Out(m, v, K.hh))])), R: Math.max(m.L.head * 0.95, 0.06) * m.s * k, nose: at(f3Out(m, r3Add(F.J.head, r3Ap(F.D, r3V(0, 0, 1)), m.L.head), K.hh)) }; }).sort((p, q) => p.J.pelvis.z - q.J.pelvis.z);
  x.lineCap = 'round'; for (const { n, J, R, nose } of two) { const col = n === 'a' ? '#1f6fe0' : '#d6336c'; for (const [p, q] of [...RJ_BONES.map(b => [b.from, b.to]), ['pelvis', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['shoulderL', 'shoulderR'], ['hipL', 'hipR']]) { if (!J[p] || !J[q]) continue; x.beginPath(); x.moveTo(J[p].x, J[p].y); x.lineTo(J[q].x, J[q].y); x.strokeStyle = '#fff'; x.lineWidth = 9; x.stroke(); x.strokeStyle = col; x.lineWidth = 5; x.stroke(); } x.beginPath(); x.arc(J.head.x, J.head.y, R, 0, 7); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = col; x.lineWidth = 3; x.stroke(); x.beginPath(); x.arc(nose.x, nose.y, 4, 0, 7); x.fillStyle = col; x.fill(); }
  const ev = P.events.find(e => e.t === t && e.kind !== 'swing'); if (ev) { x.font = '700 16px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#111'; x.fillText(F3_RE[ev.fall ? 'fall' : ev.kind] || '', w / 2, 22); } const m = P.marks.find(q => t >= q.from && t <= q.to), s = ov.querySelector('#f3T'); s.max = P.n; s.value = t; ov.querySelectorAll('[data-f3r]').forEach((e, n) => e.classList.toggle('on', !!m && m.beat === n));
}
function f3Tick(ov) { const D = F3D; if (!D) return; const now = performance.now(), d = now - (D.last || now); D.last = now; if (D.play && D.plan) { D.t += d / F3_SPD[D.speed][1]; if (D.t > D.plan.n) D.t = 0; const t = Math.floor(D.t); if (t !== D.shown) { D.shown = t; f3Paint(ov); } } D.raf = requestAnimationFrame(() => f3Tick(ov)); }
function f3Body(ov) {
  const D = F3D, body = ov.querySelector('#f3Body'), y = body.scrollTop, names = Object.fromEntries(D.groups.map(g => [g[0].vw.g, vwCharName(g)])), who = { a: '🔵 ' + names[D.a[0].vw.g], b: '🔴 ' + names[D.b[0].vw.g] };
  body.innerHTML = `<div class="rjF">${f3Sel('id="f3A"', names, D.a[0].vw.g, '🔵 Người A')}${f3Sel('id="f3B"', names, D.b[0].vw.g, '🔴 Người B')}</div><h4>Mẫu</h4><div class="rjBtns">${Object.entries(F3_TPL).map(([k, q]) => `<button class="chip" data-f3p="${k}">${q[0]}</button>`).join('')}</div>
<h4>Các lượt</h4>${D.beats.map((b, n) => `<div class="f3Beat" data-f3r="${n}"><b>${n + 1}</b><div class="rjF">${f3Sel(`data-f3="by" data-n="${n}"`, who, b.by, 'Ai đánh')}${f3Sel(`data-f3="atk" data-n="${n}"`, F3_ATK, b.atk, 'Đòn', q => q.name)}${f3Sel(`data-f3="re" data-n="${n}"`, F3_RE, b.re, 'Người kia')}${f3Sel(`data-f3="aim" data-n="${n}"`, F3_AIM, b.aim, 'Nhắm vào')}</div><button class="chip" data-f3up="${n}" aria-label="Đưa lượt ${n + 1} lên trước"${n ? '' : ' disabled'}>▲</button><button class="chip" data-f3x="${n}" aria-label="Bỏ lượt ${n + 1}">🗑</button></div>`).join('')}<button class="btn" id="f3Add"${D.beats.length >= 30 ? ' disabled' : ''}>＋ Thêm lượt</button>
<h4>Quay phim</h4><div class="rjF">${f3Sel('id="f3Sp"', F3_SPD, D.speed, 'Tốc độ', q => q[0])}${f3Sel('id="f3Cam"', F3_CAM, D.cam, '🎥 Camera 3D')}${f3Sel('id="f3Bk"', F3_BKS, D.bk, 'Phông 3D')}</div><label class="vwChk"><input type="checkbox" id="f3Fx"${D.fx ? ' checked' : ''}> Thêm tiếng, rung và chớp lúc chạm</label>${D.cam !== 'none' && D.bk === 'keep' && c3Flat(S.cur) ? '<div class="rjMsg" data-lv="warn">! Nền đang dùng là tranh phẳng, không xoay theo máy. Nên chọn một phông 3D.</div>' : ''}
${[D.a, D.b].flatMap(g => r3Issues(g).filter(q => q.level === 'warn').map(q => `<div class="rjMsg" data-lv="warn">! ${setEsc(vwCharName(g))}: ${setEsc(q.text)}</div>`)).join('')}`;
  body.scrollTop = y; const again = () => { f3Save(); f3Re(ov); f3Body(ov); f3Paint(ov); }, ch = (q, fn) => body.querySelector(q).addEventListener('change', e => { fn(e.target); again(); }), pick = id => D.groups.find(g => g[0].vw.g === id);
  ch('#f3A', e => { const g = pick(e.value); if (g === D.b) D.b = D.a; D.a = g; }); ch('#f3B', e => { const g = pick(e.value); if (g === D.a) D.a = D.b; D.b = g; }); ch('#f3Sp', e => { D.speed = e.value; }); ch('#f3Cam', e => { D.cam = e.value; }); ch('#f3Bk', e => { D.bk = e.value; }); ch('#f3Fx', e => { D.fx = e.checked; });
  body.querySelectorAll('[data-f3]').forEach(e => e.addEventListener('change', () => { const n = +e.dataset.n; D.beats[n] = f3Clean({ ...D.beats[n], [e.dataset.f3]: e.value, ...(e.dataset.f3 === 'atk' ? { aim: 'auto' } : {}) }); again(); if (D.plan) { D.t = Math.max(0, D.plan.marks[n].from - 1); f3Paint(ov); } }));
  const tap = (a, fn) => body.querySelectorAll(`[data-${a}]`).forEach(b => b.addEventListener('click', () => { fn(b.dataset[a]); again(); })); tap('f3p', k => { D.beats = F3_TPL[k][1].map(f3Row); }); tap('f3up', n => { D.beats.splice(+n - 1, 0, D.beats.splice(+n, 1)[0]); }); tap('f3x', n => { D.beats.splice(+n, 1); });
  body.querySelector('#f3Add').addEventListener('click', () => { const l = D.beats[D.beats.length - 1]; D.beats.push(f3Clean({ by: l && l.by === 'a' ? 'b' : 'a', atk: 'jab', re: 'hit' })); again(); });
}
async function f3Dialog(rid) {
  const groups = f3Groups().filter(g => vwShown(curFrame(), g)); if (groups.length < 2) { await modal({ title: '🥋 Đánh nhau 3D', html: '<p>Cần <b>2 nhân vật nhiều góc</b> đang hiện ở frame này, liên kết khớp không có lỗi.</p><p>Tạo ở 🔄 Góc nhân vật, rồi xem lại 🦴 Liên kết khớp. Nhân vật chỉ có 1 góc thì dùng 🥋 Biên đạo chiến đấu.</p>', buttons: [{ label: 'Đã hiểu', value: 1, primary: true }] }); return null; }
  if (playing) stopPlay(); const mine = groups.find(g => g.some(r => r.id === rid)) || groups[0]; F3D = { ...f3Memo(), groups, a: mine, b: groups.find(g => g !== mine), ang: 0, t: 0, play: true }; const D = F3D; let run = null;
  try {
    run = await modal({ title: '🥋 Đánh nhau 3D', html: `<div class="rjWrap c3Wrap"><div class="rjStage"><div class="r3Stick"><div class="c3View" style="--ar:1.35"><canvas id="f3Cv" aria-label="Xem thử bằng xương 3D"></canvas></div><div class="r3Yaw"><button class="chip" id="f3Play" aria-label="Phát hoặc dừng">⏸</button><input type="range" id="f3T" min="0" max="10" value="0" aria-label="Tua"></div></div><small class="lbl">Kéo ngang trên hình để xoay góc xem. Đây là xương; bấm Dựng mới ra hình 2D.</small><div class="lbl" id="f3Msg" role="status"></div></div><div class="rjSide"><div id="f3Body"></div></div></div>`,
      buttons: [{ label: 'Đóng', value: null }, { label: '👥 Đánh nhóm', value: 2 }, { label: '✓ Dựng', primary: true, value: 1, cls: 'f3Go' }],
      onOpen: ov => {
        const $o = q => ov.querySelector(q), cv = $o('#f3Cv'); $o('.dlg').classList.add('rjDlg', 'r3Dlg'); $o('.f3Go').id = 'f3Go'; ov.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); let x0 = null;
        cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); x0 = [e.clientX, D.ang]; }); cv.addEventListener('pointermove', e => { if (x0) { D.ang = x0[1] - (e.clientX - x0[0]) * 0.5; f3Paint(ov); } }); cv.addEventListener('pointerup', () => { x0 = null; }); cv.addEventListener('pointercancel', () => { x0 = null; });
        const pl = on => { D.play = on; $o('#f3Play').textContent = on ? '⏸' : '▶'; }; $o('#f3Play').addEventListener('click', () => pl(!D.play)); $o('#f3T').addEventListener('input', e => { pl(false); D.t = +e.target.value; f3Paint(ov); });
        f3Re(ov); f3Body(ov); f3Paint(ov); f3Tick(ov);
      } });
  } finally { cancelAnimationFrame(D.raf); F3D = null; }
  if (run === 2) return await f3GroupDialog(rid, [D.a[0].vw.g, D.b[0].vw.g]); if (!run) return null; const i = S.cur, n = D.beats.length, wait = progress('Đang dựng trận đấu…'); let R; await new Promise(r => setTimeout(r, 30));
  try { R = await f3Apply(D.a, D.b, D.beats, { speed: D.speed, cam: D.cam, fx: D.fx, ...(D.bk === 'keep' ? {} : { bk: D.bk === 'none' ? null : D.bk }) }); } finally { wait.close(); }
  toast(`✓ Đã thêm ${R.frames.length} frame, ${n} lượt đánh. ↶ là bỏ hết`, 3200); await selectFrame(i); playRangeOnce = [i, i + R.frames.length]; startPlay(); return R;
}

/* Đánh nhóm 3–6 người: mỗi lượt chọn người đánh và mục tiêu; lượt chạy nối tiếp trong một undo. */
async function f3GroupDialog(rid, preferred = []) {
  const groups = f3Groups().filter(g => vwShown(curFrame(), g));
  if (groups.length < 3) { await modal({ title: '👥 Đánh nhóm 3D', html: '<p>Cần ít nhất <b>3 nhân vật nhiều góc</b> đang hiện ở frame này.</p>', buttons: [{ label: 'Đã hiểu', value: 1, primary: true }] }); return null; }
  const names = Object.fromEntries(groups.map(g => [g[0].vw.g, vwCharName(g)])), mine = groups.find(g => g.some(r => r.id === rid)) || groups[0], first = mine[0].vw.g, fighters = [...new Set([...preferred.filter(id => names[id]), first, ...groups.map(g => g[0].vw.g)])].slice(0, 3);
  const groupBks = { keep: 'Giữ nền đang có', ...C3_BK };
  const D = { groups, fighters, beats: [{ by: fighters[0], target: fighters[1], atk: 'cross', re: 'block', aim: 'auto' }, { by: fighters[2], target: fighters[0], atk: 'round', re: 'dodge', aim: 'auto' }], speed: 'normal', cam: 'cuts', bk: 'keep', fx: true };
  const attacks = Object.fromEntries(Object.entries(F3_ATK).filter(([, q]) => !q.solo));
  const run = await modal({ title: '👥 Đánh nhóm 3D', html: '<div class="rjWrap"><div id="f3gBody"></div></div>',
    buttons: [{ label: 'Đóng', value: null }, { label: '✓ Dựng trận nhóm', primary: true, value: 1, cls: 'f3Go' }],
    onOpen: ov => {
      const body = ov.querySelector('#f3gBody'), $ = q => ov.querySelector(q); $('.dlg').classList.add('rjDlg', 'r3Dlg'); $('.f3Go').id = 'f3gGo';
      const render = () => {
        const who = Object.fromEntries(D.fighters.map(id => [id, names[id]]));
        for (const b of D.beats) { if (!D.fighters.includes(b.by)) b.by = D.fighters[0] || ''; if (!D.fighters.includes(b.target) || b.target === b.by) b.target = D.fighters.find(id => id !== b.by) || ''; }
        const valid = D.fighters.length >= 3 && D.fighters.length <= 6 && D.beats.length > 0 && D.beats.every(b => b.by && b.target && b.by !== b.target && who[b.by] && who[b.target]);
        body.innerHTML = `<p>Chọn 3–6 người. Mỗi lượt có một người đánh và một mục tiêu; người không tham gia lượt giữ dáng hiện tại.</p>
          <h4>Người tham gia (${D.fighters.length}/6)</h4><div class="rjF">${groups.map(g => { const id = g[0].vw.g; return `<label class="vwChk"><input type="checkbox" data-gfighter="${id}"${D.fighters.includes(id) ? ' checked' : ''}>${setEsc(names[id])}</label>`; }).join('')}</div>
          <h4>Các lượt nối tiếp</h4>${D.beats.map((b,n)=>`<div class="f3Beat"><b>${n+1}</b><div class="rjF">${f3Sel(`data-g="by" data-n="${n}"`,who,b.by,'Ai đánh')}${f3Sel(`data-g="target" data-n="${n}"`,who,b.target,'Mục tiêu')}${f3Sel(`data-g="atk" data-n="${n}"`,attacks,b.atk,'Đòn',q=>q.name)}${f3Sel(`data-g="re" data-n="${n}"`,F3_RE,b.re,'Phản ứng')}${f3Sel(`data-g="aim" data-n="${n}"`,F3_AIM,b.aim,'Nhắm vào')}</div><button class="chip" data-gx="${n}" aria-label="Bỏ lượt ${n+1}">🗑</button></div>`).join('')}
          <button class="btn" id="f3gAdd"${D.beats.length>=60?' disabled':''}>＋ Thêm lượt</button>
          <h4>Quay phim</h4><div class="rjF">${f3Sel('id="f3gSp"',F3_SPD,D.speed,'Tốc độ',q=>q[0])}${f3Sel('id="f3gCam"',F3_CAM,D.cam,'🎥 Camera 3D')}${f3Sel('id="f3gBk"',groupBks,D.bk,'Phông 3D')}</div><label class="vwChk"><input type="checkbox" id="f3gFx"${D.fx?' checked':''}> Thêm tiếng, rung và chớp lúc chạm</label>
          <div class="lbl" id="f3gMsg" role="status">${valid ? 'Sẵn sàng dựng trận.' : 'Chọn ít nhất 3 người và bảo đảm mỗi lượt có hai người khác nhau.'}</div>`;
        $('#f3gGo').disabled = !valid;
        body.querySelectorAll('[data-gfighter]').forEach(e=>e.addEventListener('change',()=>{const id=e.dataset.gfighter;if(e.checked){if(D.fighters.length<6&&!D.fighters.includes(id))D.fighters.push(id);}else D.fighters=D.fighters.filter(x=>x!==id);render();}));
        body.querySelectorAll('[data-g]').forEach(e=>e.addEventListener('change',()=>{const n=+e.dataset.n;D.beats[n][e.dataset.g]=e.value;render();}));
        body.querySelectorAll('[data-gx]').forEach(e=>e.addEventListener('click',()=>{D.beats.splice(+e.dataset.gx,1);render();}));
        $('#f3gAdd').addEventListener('click',()=>{const by=D.fighters[D.beats.length%D.fighters.length]||D.fighters[0],target=D.fighters.find(id=>id!==by)||'';D.beats.push({by,target,atk:'cross',re:'block',aim:'auto'});render();});
        $('#f3gSp').addEventListener('change',e=>{D.speed=e.target.value;});
        $('#f3gCam').addEventListener('change',e=>{D.cam=e.target.value;});
        $('#f3gBk').addEventListener('change',e=>{D.bk=e.target.value;});
        $('#f3gFx').addEventListener('change',e=>{D.fx=e.target.checked;});
      };
      render();
    } });
  if (!run) return null;
  const i = S.cur, wait = progress('Đang dựng trận nhóm…'); let R;
  try {
    R = await FrameStudioFight3D.createGroupFight({ fighters: D.fighters, frameId: curFrame().id, beats: D.beats.map(b => ({ by: b.by, target: b.target, attack: b.atk, reaction: b.re, aim: b.aim })), speed: D.speed, camera: D.cam, ...(D.bk === 'keep' ? {} : { backdrop: D.bk }), effects: D.fx });
  } finally { wait.close(); }
  if (!R.ok) { toast('Không dựng được trận nhóm: ' + (R.error?.message || R.error?.code || 'lỗi')); return R; }
  toast(`✓ Đã thêm ${R.addedFrameIds.length} frame, ${R.segments.length} lượt nhóm. ↶ là bỏ hết`, 3200); await selectFrame(i); playRangeOnce = [i, i + R.addedFrameIds.length]; startPlay(); return R;
}
