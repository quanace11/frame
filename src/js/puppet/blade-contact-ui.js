/* ===== 🗡 Kiếm và va chạm: bảng, hàng Thuộc tính, API (phần tính: blade-contact.js, docs/kiem-va-cham.md) =====
   kbDialog = Menu → Nhân vật `blades` / 🔎: vũ khí + 2 mốc · ✨ tia lửa + tiếng · 🔴 chỗ xuyên người (Tới, Xoay kiếm…, Cố ý) · danh
   sách va chạm (đổi loại được). Mỗi nút = 1 bước hoàn tác. API cho AI ngoài: window.FrameStudioBlades. ===== */
// tên vũ khí kèm người đang cầm (2 kiếm cùng tên vẫn phân biệt được)
const kbWp = id => { const p = ppPart(id), f = curFrame(), h = p && kcHolder(f, id), r = h && ppPart(kbRootOf(ppPart(h.id))); return p ? lyrName(p) + (r ? ` (${lyrName(r)})` : '') : '?'; };
const kbF = i => 'F' + (i + 1), kbName = id => { const p = ppPart(id); return p ? lyrName(ppPart(kbRootOf(p)) || p) : '?'; };
const kbGroups = L => { const m = new Map(); for (const w of L) { const k = w.key + '@' + w.from; if (!m.has(k)) m.set(k, { ...w, fr: [] }); m.get(k).fr.push(w); } return [...m.values()].map(g => ({ ...g, ok: g.fr.every(w => w.ok), id: g.key + '@' + g.from })); };
async function kbGo(i, x, y, msg) { setTool('puppet'); await selectFrame(i); MC.mark = { fid: S.frames[i].id, x, y }; requestRender(); if (msg) toast('🗡 ' + msg, 3500); }
/* --- hai mốc --- */
async function kbMarkDialog(rid) {
  const p = ppPart(rid); if (!p || p.parent || !p.c) { toast('Chọn 1 layer kiếm / gậy trước', 2500); return false; }
  const had = kbIsWeapon(p), g0 = had ? p.prop.g : { x: 0.5, y: 0.9 }, m0 = had && kbMarks(p), wd = p.c.width, ht = p.c.height;
  const D = { a: [g0.x, g0.y], b: m0 ? [clamp((m0.b.x - p.ox) / wd, 0, 1), clamp((m0.b.y - p.oy) / ht, 0, 1)] : [0.5, 0.05] };
  const k = Math.min(280 / wd, 300 / ht), cw = Math.max(1, Math.round(wd * k)), ch = Math.max(1, Math.round(ht * k)), pad = 24, vw = cw + pad * 2, vh = ch + pad * 2;   // lề để kéo được chấm nằm sát mép hình
  const v = await modal({ title: '🗡 Mốc chuôi và mũi: ' + escHtml(lyrName(p)),
    html: `<p class="lbl">Kéo 2 chấm: <b>1 Chuôi</b> (chỗ bàn tay nắm) và <b>2 Mũi</b> (đầu lưỡi).</p>
<canvas id="kbCv" width="${vw * 2}" height="${vh * 2}" style="width:${vw}px;height:${vh}px;display:block;margin:8px auto;touch-action:none"></canvas>
${had ? '<label class="lbl"><input type="checkbox" id="kbSeat" checked> Đang cầm: đưa chuôi mới vào đúng chỗ tay đang nắm</label>' : ''}`,
    onOpen: ov => {
      const cv = ov.querySelector('#kbCv'), cx = cv.getContext('2d'); let drag = null;
      const draw = () => {
        cx.setTransform(2, 0, 0, 2, 0, 0); cx.fillStyle = '#e9edf2'; cx.fillRect(0, 0, vw, vh); cx.drawImage(p.c, pad, pad, cw, ch);
        const P = [D.a, D.b].map(u => [pad + u[0] * cw, pad + u[1] * ch]); cx.strokeStyle = '#1e88e5'; cx.lineWidth = 2; cx.setLineDash([6, 4]); cx.beginPath(); cx.moveTo(...P[0]); cx.lineTo(...P[1]); cx.stroke(); cx.setLineDash([]);
        P.forEach(([x, y], n) => { cx.fillStyle = n ? '#e53935' : '#1e88e5'; cx.beginPath(); cx.arc(x, y, 10, 0, 7); cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.stroke(); cx.fillStyle = '#fff'; cx.font = '700 12px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(n + 1, x, y + 0.5); });
      };
      const at = e => { const r = cv.getBoundingClientRect(); return [clamp(((e.clientX - r.left) / r.width * vw - pad) / cw, 0, 1), clamp(((e.clientY - r.top) / r.height * vh - pad) / ch, 0, 1)]; };
      cv.addEventListener('pointerdown', e => { const u = at(e), d = q => Math.hypot((u[0] - q[0]) * cw, (u[1] - q[1]) * ch); drag = d(D.a) < d(D.b) ? 'a' : 'b'; D[drag] = u; cv.setPointerCapture(e.pointerId); draw(); });
      cv.addEventListener('pointermove', e => { if (drag) { D[drag] = at(e); draw(); } });
      for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; });
      const seat = ov.querySelector('#kbSeat'); if (seat) seat.addEventListener('change', () => { D.free = !seat.checked; });
      draw();
    },
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Xong', value: 'ok', primary: true }] });
  if (v !== 'ok') return false;
  if (!await kbSetMarks(p, { h: D.a, t: D.b }, !D.free)) { toast('Chuôi và mũi đang trùng nhau: kéo 2 chấm ra xa hơn', 3000); return false; }
  toast('✓ Đã đặt mốc chuôi và mũi', 1800); return true;
}
/* --- xoay kiếm quanh chuôi: người dùng tự chọn góc, xem trước rồi mới ghi. Tay giữ nguyên --- */
async function kbTurnDialog(w) {
  const p = ppPart(w.propId), mid = w.fr ? w.fr[Math.floor(w.fr.length / 2)] : w, f = S.frames[mid.i], b = bgOf(f), h = kcHolder(f, p.id); if (!h || h.bk) { toast('Ở frame này không ai cầm vũ khí', 2500); return false; }
  await ensureLoaded(f); if (b) await ensureLoaded(b); let deg = 0;
  const back = makeCanvas(W, H); drawFrameBase(back.getContext('2d'), f, b, true);
  const v = await modal({ title: `🗡 Xoay kiếm quanh chuôi (${kbF(w.from)}${w.to > w.from ? '–' + kbF(w.to) : ''})`,
    html: `<p class="lbl">Bàn tay giữ nguyên, chỉ vũ khí xoay. Hai frame kề bên xoay một nửa cho khỏi giật.</p>
<canvas id="kbTv" style="display:block;max-width:100%;max-height:44vh;margin:8px auto"></canvas>
<div style="display:flex;gap:8px;align-items:center;justify-content:center"><button class="chip" data-kbd="-5" style="min-width:44px;min-height:44px">− 5°</button><input type="range" id="kbDeg" min="-120" max="120" step="1" value="0" aria-label="Góc xoay" style="flex:1;min-height:44px"><button class="chip" data-kbd="5" style="min-width:44px;min-height:44px">+ 5°</button></div>
<p id="kbDegT" style="text-align:center;margin:4px 0">0°</p>`,
    onOpen: ov => {
      const cv = ov.querySelector('#kbTv'), y = cv.getContext('2d'), rg = ov.querySelector('#kbDeg'), full = makeCanvas(W, H), x = full.getContext('2d'), tall = kbTall({ i: mid.i, tall: {} }, w.targetRootId), s = Math.min(Math.max(W, H), tall * 2), sw = Math.min(W, s), sh = Math.min(H, s), sx = clamp(mid.x - sw / 2, 0, W - sw), sy = clamp(mid.y - sh / 2, 0, H - sh), k = 560 / Math.max(sw, sh);
      cv.width = Math.round(sw * k); cv.height = Math.round(sh * k);
      const draw = () => {
        const q = f.pp[p.id] || {}, pose = { ...f.pp, [p.id]: { ...q, tgh: kbTwist(p, kbTghOf(p, q), deg) } };
        x.clearRect(0, 0, W, H); x.drawImage(back, 0, 0); drawPuppet(x, pose, f.lip); y.imageSmoothingQuality = 'high'; y.drawImage(full, sx, sy, sw, sh, 0, 0, cv.width, cv.height); ov.querySelector('#kbDegT').textContent = `${deg > 0 ? '+' : ''}${deg}°`;
      };
      const set = d => { deg = clamp(Math.round(d), -120, 120); rg.value = deg; draw(); };
      rg.addEventListener('input', () => set(+rg.value)); ov.querySelectorAll('[data-kbd]').forEach(q => q.addEventListener('click', () => set(deg + +q.dataset.kbd))); draw();
    },
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Xoay', value: 'ok', primary: true }] });
  if (v !== 'ok' || !deg) return false; await kbTurn(p, w.from, w.to, deg); return true;
}
/* --- bảng chính --- */
const KB_BTN = 'class="chip small" style="min-height:42px"';
function kbHtml(r, G) {
  const ws = kbWeapons(), T = frameStartTimes(), n = k => r.events.filter(e => e.kind === k).length, blocks = kbHits(r), clips = ((S.audio && S.audio.sfx) || []).filter(c => c.kb), live = clips.filter(c => kbLive(c, T)).length, row = 'style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-bottom:1px solid var(--line);padding:4px 0"', bad = G.filter(g => !g.ok);
  return `<div class="lbl">Vũ khí${ws.length ? '' : ': chưa có. Thêm kiếm / gậy từ Kho → Hình → Đạo cụ'}</div>${ws.map(p => `<div ${row}><span style="flex:1;min-width:120px">${escHtml(kbWp(p.id))}</span><button ${KB_BTN} data-kbmark="${p.id}">Mốc chuôi + mũi…</button></div>`).join('')}
<div class="lbl" style="margin-top:12px">Tia lửa và tiếng kim loại</div><div ${row}><span style="flex:1;min-width:160px" id="kbFx">${blocks.length ? `${blocks.length} chỗ hai lưỡi chạm thật, ${live} chỗ đã có` : 'Chưa có chỗ nào hai lưỡi chạm nhau'}${clips.length > live ? `, ${clips.length - live} tiếng cũ không còn chạm (đang im)` : ''}</span>${blocks.length || clips.length ? `<button ${KB_BTN} data-kbsync="1">✨ Đặt đúng chỗ chạm</button>` : ''}</div>
${mvtHtml(KB_BTN, row)}
<div class="lbl" style="margin-top:12px">Kiếm xuyên người: ${bad.length ? `<b>${bad.length} chỗ cần xem</b>` : 'không có'}</div>${G.map(g => `<div ${row} data-kbw="${escHtml(g.id)}"><span style="flex:1;min-width:160px">${g.ok ? '✓' : g.own ? '🟡' : '🔴'} ${kbF(g.from)}${g.to > g.from ? '–' + kbF(g.to) : ''} · ${escHtml(g.msg)}${g.ok ? ' <i>(cố ý)</i>' : ''}</span><button ${KB_BTN} data-kba="go">Tới</button>${g.ok ? `<button ${KB_BTN} data-kba="un">Bỏ dấu cố ý</button>` : `<button ${KB_BTN} data-kba="turn">Xoay kiếm…</button><button ${KB_BTN} data-kba="ok">✓ Cố ý</button>`}</div>`).join('')}
<div class="lbl" style="margin-top:12px">Va chạm: ${Object.entries(KB_KINDS).map(([k, [e, t]]) => `${e} ${t} ${n(k)}`).join(' · ')}</div>${r.events.map((e, j) => { const ks = e.b && kbIsWeapon(ppPart(e.b)) ? ['block', 'pass'] : ['hit', 'miss', 'pass']; return `<div ${row} data-kbe="${j}"><span style="flex:1;min-width:160px">${kbF(e.i)} · ${escHtml(kbWp(e.a))} → ${escHtml(e.b && kbIsWeapon(ppPart(e.b)) ? kbWp(e.b) : kbName(e.to))}</span><button ${KB_BTN} data-kba="ev">Tới</button><select data-kbk="${j}" aria-label="Loại va chạm" class="chip small" style="min-height:42px;background:var(--panel);color:var(--text)">${ks.map(k => `<option value="${k}"${e.kind === k ? ' selected' : ''}>${KB_KINDS[k].join(' ')}</option>`).join('')}<option value="off"${e.kind === 'off' ? ' selected' : ''}>Không tính</option></select></div>`; }).join('')}`;
}
// layer 1 mảnh đang chọn có thể dùng làm vũ khí
const kbMarkable = id => { const p = id && ppPart(id), r = p && ppPart(kbRootOf(p)); return r && r.c && !r.prop && lyrParts(r.id).length === 1 ? r : null; };
async function kbDialog() {
  if (!kbWeapons().length && !(ppSel && kbMarkable(ppSel)) && mvtScan().foot.length) { /* chưa có vũ khí: bảng vẫn mở để đặt tiếng bước chân */ } else if (!kbWeapons().length) {
    const r = kbMarkable(ppSel), can = !!r;
    const v = await modal({ title: '🗡 Kiếm và va chạm', html: `<p>Chưa có vũ khí nào. Thêm kiếm / gậy từ <b>Kho → Hình → Đạo cụ</b> rồi cho nhân vật cầm.</p>${can ? `<p>Hoặc dùng layer đang chọn (<b>${escHtml(lyrName(r))}</b>) làm vũ khí: đặt mốc chuôi và mũi cho nó.</p>` : '<p class="lbl">Kiếm tự vẽ: chọn layer của nó rồi mở lại bảng này.</p>'}`, buttons: [{ label: 'Đóng', value: null }, ...(can ? [{ label: 'Đặt mốc…', value: 'ok', primary: true }] : [])] });
    if (v !== 'ok' || !await kbMarkDialog(r.id)) return;
  }
  for (;;) {   // hộp con (mốc, xoay) đóng xong thì mở lại bảng này
    let next = null, r = kbScan(), G = kbGroups(kbThrough());
    await modal({ title: '🗡 Kiếm và va chạm', html: `<div id="kbBody" style="max-height:60vh;overflow:auto">${kbHtml(r, G)}</div>`,
      onOpen: ov => {
        const body = ov.querySelector('#kbBody'), close = fn => { next = fn; ov.querySelector('.btns button').click(); }, again = () => { r = kbScan(); G = kbGroups(kbThrough()); body.innerHTML = kbHtml(r, G); };
        body.addEventListener('click', async ev => {
          const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
          if (d.kbmark) return close(async () => { await kbMarkDialog(d.kbmark); return true; });
          if (d.kbsync) { const o = await kbSync(); again(); toast(`✨ Thêm ${o.added}, bỏ ${o.removed} (hoàn tác được)`, 2500); return; }
          if (d.mvts) { const o = await mvtSync([d.mvts]); again(); toast(o.added || o.removed || o.moved ? `Thêm ${o.added}, bỏ ${o.removed}, dời ${o.moved} tiếng (hoàn tác được)` : 'Tiếng đã ở đúng chỗ', 2500); return; }
          if (d.mvtg) { const e = mvtScan().foot[+d.mvtg]; return close(() => kbGo(e.i, e.x, e.y, MVT_KINDS.foot.name)); }
          if (d.mvto) { const e = mvtScan().foot[+d.mvto]; await mvtCount(e, e.off); again(); body.querySelector('#mvtFeet').open = true; return; }
          const R = b.closest('[data-kbw]'), E = b.closest('[data-kbe]');
          if (E) { const e = r.events[+E.dataset.kbe]; return close(() => kbGo(e.i, e.x, e.y, e.kind === 'off' ? '' : KB_KINDS[e.kind][1])); }
          const g = R && G.find(q => q.id === R.dataset.kbw); if (!g) return; const m = g.fr[Math.floor(g.fr.length / 2)];
          if (d.kba === 'go') return close(() => kbGo(m.i, m.x, m.y, g.msg));
          if (d.kba === 'turn') return close(async () => { await kbTurnDialog(g); return true; });
          await kbMarkOk(g, d.kba === 'ok'); again();
        });
        body.addEventListener('change', async ev => { const s = ev.target.closest('[data-kbk]'); if (s) { await kbSetKind(r.events[+s.dataset.kbk], s.value); again(); } });
      },
      buttons: [{ label: 'Đóng', value: null }] });
    if (!next || !await next()) return;
  }
}
/* --- bảng Thuộc tính --- */
function kbRows(s) {
  const p = s.p; if (p.parent || !p.c || !(p.prop || lyrParts(p.id).length === 1) || (p.prop && p.prop.up) || p.ob || p.bp || p.em) return [];
  const out = p.prop ? [{ k: 'kbm', label: '🗡 Chuôi + mũi', type: 'btn', get: () => 1, text: () => 'Đặt mốc…', run: () => kbMarkDialog(p.id) }] : [], h = p.prop && kcHolder(s.f, p.id);
  if (h && !h.bk) out.push(sdPoseNum(s, p.id, 'kbt', '🗡 Xoay quanh chuôi', '°', 1, 0, q => (q.tgh && q.tgh.tw) || 0, (q, v, c) => { const t = kbTghOf(p, c.q0); if (t) q.tgh = kbTwist(p, t, v - (t.tw || 0)); }));
  return out;
}
/* --- API cho AI ngoài --- */
{
  const bad = (code, message) => ({ ok: false, error: { code, message } }), weapon = id => { const p = ppPart(id); return p && kbIsWeapon(p) ? p : null; };
  const out = o => JSON.parse(JSON.stringify({ ok: true, ...o })), busy = () => !!document.querySelector('.ov'), num = v => typeof v === 'number' && Number.isFinite(v), uv = v => Array.isArray(v) && v.length === 2 && v.every(num);
  const run = async fn => { if (busy()) return bad('BUSY', 'Đang mở một hộp thoại, hãy đóng nó trước'); try { return await fn(); } catch (e) { softFail('blade-contact-ui.js:api', e); return bad('INTERNAL', String(e && e.message || e)); } };
  window.FrameStudioBlades = Object.freeze({
    getSchema: () => out({ version: 1, kinds: ['block', 'hit', 'miss', 'pass', 'off'], marks: 'hilt, tip = [u, v] 0..1 theo hình vũ khí', turn: 'degrees quanh chuôi, tay không đổi' }),
    list: () => out({ weapons: kbWeapons().map(p => { const f = curFrame(), h = kcHolder(f, p.id), m = kbMarks(p), u = q => [(q.x - p.ox) / p.c.width, (q.y - p.oy) / p.c.height]; return { id: p.id, name: lyrName(p), hilt: u(m.a), tip: u(m.b), heldBy: h && !h.bk ? h.id : null }; }) }),
    scan: () => { const r = kbScan(); return out({ events: r.events.map(e => ({ id: e.id, kind: e.kind, detected: e.auto, frameIndex: e.i, frameId: e.fid, offset: e.dt, weaponId: e.a, actorId: e.by, otherId: e.b, targetId: e.to, x: e.x, y: e.y })), through: kbGroups(kbThrough()).map(g => ({ id: g.id, kind: g.kind, own: g.own, from: g.from, to: g.to, weaponId: g.propId, targetId: g.targetRootId, partId: g.targetPartId, message: g.msg, intended: g.ok })) }); },
    setMarks: (id, m) => run(async () => { const p = ppPart(id); if (!p || p.parent || !p.c || (p.prop && p.prop.up) || (!p.prop && lyrParts(id).length > 1)) return bad('NOT_WEAPON', 'Layer này không dùng làm vũ khí được'); if (!m || !uv(m.hilt) || !uv(m.tip)) return bad('INVALID', 'Cần hilt và tip = [u, v]'); return await kbSetMarks(p, { h: m.hilt, t: m.tip }, m.seat !== false) ? out({}) : bad('INVALID', 'Chuôi và mũi trùng nhau'); }),
    syncEffects: () => run(async () => out(await kbSync())),
    setKind: (id, kind) => run(async () => { const e = kbScan().events.find(q => q.id === id); if (!e) return bad('NOT_FOUND', 'Không có va chạm này'); const two = !!weapon(e.b); if (!(two ? ['block', 'pass', 'off'] : ['hit', 'miss', 'pass', 'off']).includes(kind)) return bad('INVALID', 'Loại không hợp với va chạm này'); await kbSetKind(e, kind); return out({}); }),
    markIntended: (id, on = true) => run(async () => { const g = kbGroups(kbThrough()).find(q => q.id === id); if (!g) return bad('NOT_FOUND', 'Không có chỗ này'); await kbMarkOk(g, !!on); return out({}); }),
    turn: o => run(async () => { const p = o && weapon(o.weaponId), n = S.frames.length; if (!p) return bad('NOT_WEAPON', 'Không có vũ khí này'); if (![o.from, o.to].every(i => Number.isInteger(i) && i >= 0 && i < n) || o.from > o.to || !num(o.degrees) || Math.abs(o.degrees) > 180) return bad('INVALID', 'Cần from ≤ to và degrees trong ±180'); await kbTurn(p, o.from, o.to, o.degrees); return out({}); })
  });
}
