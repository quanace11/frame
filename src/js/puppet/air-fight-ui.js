/* ===== 🕊 Bảng Không chiến 3D: chọn 2 người, thế thủ, đòn, mục tiêu, 5 mốc thời gian, xem thử bằng HÌNH THẬT (chưa ghi), rồi dựng =====
   AFD = trạng thái bảng đang mở; lựa chọn nhớ ở localStorage fs-airfight. Dựng = afApply, 1 bước hoàn tác.
   Đang đứng trong một đoạn không chiến đã dựng thì sửa lại đúng đoạn đó (công thức ở key.sg.d của frame đầu đoạn). */
let AFD = null;
const AF_CAMS = { fit: 'Máy cố định, vừa khung 2 người', none: 'Giữ khung hình đang có' }, AF_WHO = { a: '🔵 Người A', b: '🔴 Người B' };
const afOpts = o => ({ o: afClean(o.o), cam: o.cam === 'none' ? 'none' : 'fit', fx: o.fx === true, start: o.start === 'guard' ? 'guard' : 'step' });
function afMemory() { let o = null; try { o = JSON.parse(localStorage.getItem('fs-airfight') || 'null'); } catch (e) { softFail('air-fight-ui.js:memo', e); } if (rjObj(o) && !o.v && rjObj(o.o)) for (const k of ['a', 'b']) if (rjObj(o.o[k])) delete o.o[k].lead;   // bản cũ luôn nhớ mặc định cứng chân trái
  return afOpts(rjObj(o) ? o : {}); }
const afSave = () => { const { o, cam, fx, start } = AFD; try { localStorage.setItem('fs-airfight', JSON.stringify({ v: 2, o, cam, fx, start })); } catch (e) { softFail('air-fight-ui.js:save', e); } };
const afFrom = D => (D.edit ? Math.max(0, fgSegFrames(D.edit)[0] - 1) : S.cur), afSec = v => `${fgNum(v)} giây`;

// tính lại cả đoạn (không ghi)
function afRe(ov) {
  const D = AFD, i = afFrom(D), st = c3StageOf(i), msg = ov.querySelector('#afMsg'), go = ov.querySelector('#afGo'); D.plan = null; go.disabled = true; delete st.c;
  const A = fgMan(D.a, i, st, D.o.a), B = fgMan(D.b, i, st, D.o.b); if (!A || !B) { msg.textContent = 'Một người đang ẩn ở frame này'; return; }
  const P = afPlan(A, B, { ...D.o, start: D.start }), all = [...P.keys.a, ...P.keys.b], x = all.map(k => k.a.X), z = all.map(k => k.a.Z), mid = v => (Math.min(...v) + Math.max(...v)) / 2; Object.assign(D, { plan: P, i, tall: Math.max(A.s, B.s) });
  D.span = Math.max(Math.max(...x) - Math.min(...x), Math.max(...z) - Math.min(...z)) + 1.3 * D.tall; D.high = Math.max(...all.map(k => (k.h || 0) * k.a.s)) + 1.2 * D.tall; D.c = { ...c3Base(mid(x), mid(z)), o: 0, d: stgD(), h: 1 }; D.t = clamp(D.t, 0, P.n); D.shown = -1; go.disabled = false;
  msg.innerHTML = setEsc(`${D.edit ? 'Dựng lại' : 'Thêm'} ${P.n} frame (${fgNum(P.n / P.fps)} giây) sau frame ${i + 1}`) + P.notes.map(q => `<div class="rjMsg" data-lv="warn">! ${setEsc(q.text)}</div>`).join('');
}
function afPaint(ov) {
  const D = AFD, P = D && D.plan; if (!P) return; const { x, w, h } = r3Fit(ov.querySelector('#afCv')), n = clamp(Math.floor(D.t), 0, P.n), dr = fgDraft(D.i, [D.a, D.b], P, n, { ...D.c, a: D.ang }), at = p => c3View(dr.st, dr.st.c, p.X, p.Z, p.H || 0), o = at({ X: D.c.x, Z: D.c.z }), k = Math.min(w / D.span, h * 0.84 / D.high), scr = p => { const v = at(p); return { x: w / 2 + (v.x - o.x) * k, y: h * 0.88 + (v.y - o.y) * k }; }, warn = new Set();
  if (D.swap) for (const q of dr.show) { const R = psApply(dr.f, q.T.vw.g, q.T, q.key); for (const m of (R && R.warn) || []) warn.add(`${vwCharName(q.k === 'a' ? D.a : D.b)}: ${m.text}`); }
  for (const m of ['a', 'b']) { const K = P.keys[m][n], c = scr({ X: K.a.X, Z: K.a.Z }), r = K.a.s * k * 0.2 * (1 - Math.min(0.5, (K.h || 0) * 0.6)); x.beginPath(); x.ellipse(c.x, c.y, r, r * 0.22, 0, 0, 7); x.fillStyle = 'rgba(0,0,0,.2)'; x.fill(); }   // bóng luôn nằm trên sàn
  x.save(); x.translate(w / 2, h * 0.88); x.scale(k, k); x.translate(-o.x, -o.y); drawPuppet(x, dr.f.pp, dr.f.lip); x.restore();
  if (D.dots) for (const m of ['a', 'b']) { const K = P.keys[m][n]; for (const s of ['L', 'R']) { const F = K.g[s], p = scr(F); x.beginPath(); x.arc(p.x, p.y, 5, 0, 7); x.fillStyle = F.m === 'lock' ? '#1f9d55' : F.m === 'pivot' ? '#e0a100' : F.m === 'air' ? '#1f6fe0' : '#e0314b'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); } }
  const ct = P.contacts.find(q => q.t === n); if (ct) { const p = scr(ct); x.beginPath(); x.moveTo(p.x - 9, p.y - 9); x.lineTo(p.x + 9, p.y + 9); x.moveTo(p.x + 9, p.y - 9); x.lineTo(p.x - 9, p.y + 9); x.strokeStyle = '#e0314b'; x.lineWidth = 3; x.stroke(); }
  const mk = [...P.marks].reverse().find(q => n >= q.from) || P.marks[0]; x.font = '600 14px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#333'; x.fillText(`${mk.beat + 1}. ${mk.name}`, w / 2, 20);
  const s = ov.querySelector('#afT'); s.max = P.n; s.value = n; ov.querySelector('#afN').textContent = `${n}/${P.n}`; ov.querySelectorAll('[data-afr]').forEach((e, j) => e.classList.toggle('on', j === mk.beat)); ov.querySelector('#afSeen').innerHTML = D.play ? '' : [...warn].map(t => `<div class="rjMsg" data-lv="warn">! ${setEsc(t)}</div>`).join('');
}
function afTick(ov) { const D = AFD; if (!D) return; const now = performance.now(), d = now - (D.last || now); D.last = now; if (D.play && D.plan) { D.t += d * D.plan.fps / 1000; if (D.t > D.plan.n) D.t = 0; const t = Math.floor(D.t); if (t !== D.shown) { D.shown = t; afPaint(ov); } } D.raf = requestAnimationFrame(() => afTick(ov)); }

function afForm(ov) {
  const D = AFD, body = ov.querySelector('#afBody'), y = body.scrollTop, o = D.o, names = Object.fromEntries(D.groups.map(g => [g[0].vw.g, vwCharName(g)])), at = fgSegOf(S.cur), here = afRecipe(at) ? at : null, basic = Object.fromEntries(AF_ST.map(k => [k, FG_STANCES[k]])), nm = q => q.name;
  const side = k => `<div class="rjF">${f3Sel(`data-afs="${k}.stance"`, basic, o[k].stance, 'Thế đứng', nm)}${f3Sel(`data-afs="${k}.guard"`, FG_GUARDS, o[k].guard, 'Tay thủ', nm)}${f3Sel(`data-afs="${k}.lead"`, FG_LEADS, o[k].lead, 'Chân trước')}</div>`, beat = (n, h) => `<div class="afBeat" data-afr="${n}"><b>${n + 1}. ${AF_BEATS[n]}</b>${h ? `<div class="rjF">${h}</div>` : ''}${fgRange(`data-aft="${n}"`, 'Thời gian', ...AF_TIME, 0.05, o.sec[n], afSec(o.sec[n]))}</div>`;
  body.innerHTML = `${here || D.edit ? `<div class="rjBtns"><button class="chip${D.edit ? '' : ' on'}" id="afNew">＋ Chèn đoạn mới</button><button class="chip${D.edit ? ' on' : ''}" id="afEdit">✎ Sửa đoạn đang đứng</button></div>` : ''}
<div class="rjF">${f3Sel('id="afA"', names, D.a[0].vw.g, AF_WHO.a)}${f3Sel('id="afB"', names, D.b[0].vw.g, AF_WHO.b)}</div><h4>🔵 Người A thủ thế</h4>${side('a')}<h4>🔴 Người B thủ thế</h4>${side('b')}
<h4>Diễn biến</h4><div class="rjF">${f3Sel('data-af="by"', AF_WHO, o.by, 'Ai ra đòn quyết định')}</div>
${beat(0)}${beat(1, f3Sel('data-af="open"', AF_OPEN, o.open, 'Đòn dưới đất (bị đỡ)', nm))}${beat(2, f3Sel('data-af="mid"', AF_MID, o.mid, 'Trao đòn trên không', nm))}${beat(3, f3Sel('data-af="fin"', AF_FIN, o.fin, 'Đòn quyết định', nm) + f3Sel('data-af="re"', AF_RE, o.re, 'Người kia') + f3Sel('data-af="aim"', AF_AIM, o.aim, 'Nhắm vào'))}${beat(4)}
${fgRange('id="afHigh"', 'Nhảy cao', ...AF_HIGH, 0.01, o.high, fgNum(o.high))}
<h4>Máy quay</h4><div class="rjF">${f3Sel('id="afCam"', AF_CAMS, D.cam, '🎥 Máy quay')}</div><label class="vwChk"><input type="checkbox" id="afSt"${D.start === 'guard' ? ' checked' : ''}> Đứng sẵn thế thủ từ hình đầu</label><label class="vwChk"><input type="checkbox" id="afFx"${D.fx ? ' checked' : ''}> Thêm tiếng, rung và chớp lúc chạm</label>`;
  body.scrollTop = y; const $b = q => body.querySelector(q), again = () => { afSave(); afRe(ov); afForm(ov); afPaint(ov); }, ch = (q, fn) => $b(q).addEventListener('change', e => { fn(e.target); again(); }), pick = id => D.groups.find(g => g[0].vw.g === id), tap = (q, fn) => { const e = $b(q); if (e) e.addEventListener('click', () => { fn(); again(); }); }, put = v => { D.o = afClean({ ...D.o, ...v }); };
  tap('#afNew', () => { D.edit = null; }); tap('#afEdit', () => { afLoad(D, here || D.edit); });
  ch('#afA', e => { const g = pick(e.value); if (g === D.b) D.b = D.a; D.a = g; }); ch('#afB', e => { const g = pick(e.value); if (g === D.a) D.a = D.b; D.b = g; }); ch('#afCam', e => { D.cam = e.value; }); ch('#afSt', e => { D.start = e.checked ? 'guard' : 'step'; }); ch('#afFx', e => { D.fx = e.checked; });
  const seek = n => { if (D.plan) { D.t = D.plan.marks[n].from; afPaint(ov); } };
  body.querySelectorAll('[data-af]').forEach(e => e.addEventListener('change', () => { const k = e.dataset.af; put({ [k]: e.value }); again(); seek(k === 'open' ? 1 : k === 'mid' ? 2 : k === 'by' ? 0 : 3); }));
  body.querySelectorAll('[data-afs]').forEach(e => e.addEventListener('change', () => { const [k, f] = e.dataset.afs.split('.'); put({ [k]: { ...D.o[k], [f]: e.value } }); again(); }));
  // thanh trượt: kéo là xem ngay, không vẽ lại bảng để ngón tay không bị rời
  const slide = (e, fn, out) => e.addEventListener('input', () => { fn(+e.value); e.parentNode.querySelector('output').textContent = out(+e.value); afSave(); afRe(ov); afPaint(ov); });
  body.querySelectorAll('[data-aft]').forEach(e => slide(e, v => put({ sec: D.o.sec.map((q, n) => (n === +e.dataset.aft ? v : q)) }), afSec)); slide($b('#afHigh'), v => put({ high: v }), fgNum);
}
function afLoad(D, id) { const d = afRecipe(id); if (!d) { toast('Đoạn này không còn đủ dữ liệu để sửa'); return false; } const a = D.groups.find(g => g[0].vw.g === d.a), b = D.groups.find(g => g[0].vw.g === d.b); if (!a || !b) { toast('Nhân vật của đoạn này không còn trong dự án'); return false; } Object.assign(D, afOpts(d), { a, b, edit: id, t: 0 }); return true; }
async function afDialog(rid) {
  const seg = fgSegOf(S.cur), groups = f3Groups().filter(g => vwShown(curFrame(), g)); if (groups.length < 2) { await modal({ title: '🕊 Không chiến 3D', html: '<p>Cần <b>2 nhân vật nhiều góc</b> đang hiện ở frame này, liên kết khớp không có lỗi.</p><p>Thêm cùng một nhân vật từ 🧍 Kho 2 lần cũng được: mỗi lần là một người riêng. Kiểm tra ở 🔄 Góc nhân vật và 🦴 Liên kết khớp.</p>', buttons: [{ label: 'Đã hiểu', value: 1, primary: true }] }); return null; }
  if (playing) stopPlay(); const mine = groups.find(g => g.some(r => r.id === rid)) || groups[0]; AFD = { ...afMemory(), groups, a: mine, b: groups.find(g => g !== mine), ang: 0, t: 0, play: true, dots: true, swap: true, edit: null }; const D = AFD; if (afRecipe(seg)) afLoad(D, seg); let run = null;
  try {
    run = await modal({ title: '🕊 Không chiến 3D', html: `<div class="rjWrap c3Wrap"><div class="rjStage"><div class="r3Stick"><div class="c3View" style="--ar:1.45"><canvas id="afCv" aria-label="Xem thử bằng hình thật"></canvas></div><div class="r3Yaw"><button class="chip" id="afPlay" aria-label="Phát hoặc dừng">⏸</button><button class="chip" id="afPrev" aria-label="Lùi 1 hình">◀</button><button class="chip" id="afNext" aria-label="Tới 1 hình">▶</button><input type="range" id="afT" min="0" max="10" value="0" aria-label="Tua"><output id="afN"></output></div><div class="rjBtns">${FG_VIEWS.map(([a, n]) => `<button class="chip" data-afv="${a}">${n}</button>`).join('')}<button class="chip on" id="afDots">Dấu chân</button><button class="chip on" id="afSwap">Hình thay</button></div></div><small class="lbl">Chấm xanh lá = chân đang khoá, vàng = nhấc gót, đỏ = đang bước, xanh dương = đang bay. Dừng lại để xem hình nào còn thiếu. Kéo ngang trên hình để xoay góc xem.</small><div class="lbl" id="afMsg" role="status"></div><div id="afSeen"></div></div><div class="rjSide"><div id="afBody"></div></div></div>`,
      buttons: [{ label: 'Đóng', value: null }, { label: '✓ Dựng', primary: true, value: 1, cls: 'afGo' }],
      onOpen: ov => {
        const $o = q => ov.querySelector(q), cv = $o('#afCv'); $o('.dlg').classList.add('rjDlg', 'r3Dlg'); $o('.afGo').id = 'afGo'; ov.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); let x0 = null;
        const ang = a => { D.ang = a; ov.querySelectorAll('[data-afv]').forEach(b => b.classList.toggle('on', Math.abs(+b.dataset.afv - a) < 0.5)); afPaint(ov); }, pl = on => { D.play = on; $o('#afPlay').textContent = on ? '⏸' : '▶'; if (!on) afPaint(ov); }, go = d => { pl(false); D.t = clamp(Math.floor(D.t) + d, 0, D.plan ? D.plan.n : 0); afPaint(ov); };
        cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); x0 = [e.clientX, D.ang]; }); cv.addEventListener('pointermove', e => { if (x0) ang(x0[1] - (e.clientX - x0[0]) * 0.5); }); cv.addEventListener('pointerup', () => { x0 = null; }); cv.addEventListener('pointercancel', () => { x0 = null; });
        $o('#afPlay').addEventListener('click', () => pl(!D.play)); $o('#afPrev').addEventListener('click', () => go(-1)); $o('#afNext').addEventListener('click', () => go(1)); $o('#afT').addEventListener('input', e => { const v = +e.target.value; pl(false); D.t = v; afPaint(ov); }); ov.querySelectorAll('[data-afv]').forEach(b => b.addEventListener('click', () => ang(+b.dataset.afv)));
        for (const [id, k] of [['#afDots', 'dots'], ['#afSwap', 'swap']]) $o(id).addEventListener('click', e => { D[k] = !D[k]; e.currentTarget.classList.toggle('on', D[k]); afPaint(ov); });
        afRe(ov); afForm(ov); ang(0); afTick(ov);
      } });
  } finally { cancelAnimationFrame(D.raf); AFD = null; }
  if (!run) return null; const old = D.edit ? fgSegFrames(D.edit).length : 0, inside = !D.edit && afWhere(S.cur);
  if (old || inside) { const ok = await modal({ title: old ? 'Dựng lại đoạn này?' : 'Chèn vào giữa đoạn đã dựng?', html: old ? `<p>${old} frame của đoạn cũ được thay bằng đoạn mới. Phần bạn đã sửa tay trong ${old} frame đó sẽ mất. ↶ là lấy lại.</p>` : `<p>Frame ${S.cur + 1} nằm giữa một đoạn đã dựng. Đoạn mới sẽ chen vào giữa, 2 người có thể nhảy chỗ ở chỗ nối.</p>`, buttons: [{ label: 'Thôi', value: null }, { label: old ? 'Dựng lại' : 'Vẫn chèn', value: 1, primary: true }] }); if (!ok) return null; }
  const wait = progress('Đang dựng…'); let R; await new Promise(r => setTimeout(r, 30));
  try { R = await afApply(D.a, D.b, { ...D.o, cam: D.cam, fx: D.fx, start: D.start, ...(D.edit ? { replace: D.edit } : {}) }); } finally { wait.close(); }
  toast(`✓ Đã ${old ? 'dựng lại' : 'thêm'} ${R.frames.length} frame không chiến. ↶ là bỏ hết`, 3200); await selectFrame(R.from - 1); playRangeOnce = [R.from - 1, R.to]; startPlay(); return R;
}
