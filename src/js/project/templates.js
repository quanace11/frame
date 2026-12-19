/* ===== 🧩 Dự án mẫu + 🗂 Bảng phân cảnh =====
   Mẫu (TPL): mỗi mẫu là 1 hàm dựng dự án bằng code: nền vẽ sẵn (`drawScene`), cầu thủ mẫu vẽ bằng code (`kitAdd`), chữ động,
   camera, 🌧 hạt, combo ⚽ (`GAGS`), tên cảnh. Không có asset bản quyền. `tplCreate(id)` = dự án MỚI (dự án cũ giữ nguyên),
   xoá lịch sử hoàn tác của lúc dựng, lưu, rồi vào frame 1 sẵn sàng ▶ Phát. Mở từ 📁 Dự án, Menu và hộp Chào mừng.
   Phân cảnh: lưới thẻ cảnh (`sceneList`), mỗi thẻ = ảnh frame đầu + tên + số giây + ghi chú 1 dòng. Ghi chú = field frame
   `f.sn` trên frame ĐẦU cảnh (cùng chỗ với `f.scene`, nên dời cảnh thì ghi chú đi theo); trong H_FKEYS, lưu + ZIP.
   Kéo thẻ thả lên thẻ khác = dời cả cảnh tới chỗ đó (`sbMove`, 1 bước undo `ford`). Chạm ghi chú = sửa; chạm ảnh = tới cảnh. */
const TPL = {
  intro: { name: 'Mở đầu 3 giây', ic: '✨', bg: 'focus', sec: 3, hint: 'Tên kênh nảy ra, confetti, camera đẩy vào' },
  qa: { name: 'Hỏi – đáp', ic: '❓', bg: 'street', sec: 6, hint: '2 nhân vật, 2 cảnh: một người hỏi, một người đáp' },
  ball: { name: 'Pha bóng hài', ic: '⚽', bg: 'pitch', sec: 4, hint: 'Cầu thủ đứng chờ… bóng bay thẳng vào mặt' }
};
// small preview of a template (drawn by code)
function tplThumb(id, w = 90, h = 160) {
  const t = TPL[id], c = makeCanvas(w, h), x = c.getContext('2d');
  drawScene(x, t.bg, w, h);
  x.font = `${Math.round(w * 0.42)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t.ic, w / 2, h * 0.55);
  return c.toDataURL('image/png');
}
// frames: make the project n frames long (copies of frame 0), each dur ms
async function tplFrames(n, dur) {
  const f0 = S.frames[0]; await ensureLoaded(f0);
  const add = []; for (let i = 1; i < n; i++) add.push(frameCopyOf(f0));
  if (add.length) { await insertFrames(1, add); loaded.push(...add); }
  S.frames.forEach(f => { f.dur = dur; });
}
async function tplBg(key) { const bg = bgOf(S.frames[0]); await ensureLoaded(bg); drawScene(bg.canvas.getContext('2d'), key, W, H); bg.ver++; S.frames.forEach(f => { f.bgId = bg.id; }); }
const tplText = (o) => ({ id: newId(), x: W / 2, y: H * 0.2, size: 120, color: '#ffe14d', style: 'comic', rot: 0, ...o });
// put the text on frames a..b (same id = one run, so the in/out animation plays once over the run)
function tplTextOn(a, b, t) { for (let i = a; i <= b; i++) { const f = S.frames[i]; f.texts = (f.texts || []).concat([{ ...t }]); } }
const tplRoot = () => ppRoots()[ppRoots().length - 1];
function tplPlace(rid, dx, a = 0, b = S.frames.length - 1) { for (let i = a; i <= b; i++) { const q = ppQ(S.frames[i], rid); q.dx = (q.dx || 0) + dx; } }
// move character rid so the middle of its picture is at x on every frame (measured with only that character drawn)
async function tplPlaceAt(rid, x) {
  ppOnlyRoot = rid; let sub; try { sub = await camSubject(S.frames[0]); } finally { ppOnlyRoot = null; }
  if (sub) tplPlace(rid, x - (sub.x0 + sub.x1) / 2);
}
const TPL_BUILD = {
  async intro() {
    await tplBg('focus'); await tplFrames(12, 250);
    await kitAdd({ ...kitOpt, c: 0, num: 7 }); ppRetween();
    tplTextOn(0, 11, tplText({ str: 'TÊN KÊNH', y: H * 0.17, size: 150, style: 'shout', an: 'pop', lp: 'pulse' }));
    tplTextOn(3, 11, tplText({ str: 'Tập 1', y: H * 0.27, size: 80, color: '#ffffff', style: 'caption', an: 'up' }));
    S.frames[0].cam = { z: 1, x: W / 2, y: H / 2, tr: 'smooth', d: 2.5, e: 'out' };
    S.frames[11].cam = { z: 1.35, x: W / 2, y: H * 0.45, tr: 'cut' };
    const pt = { k: 'confetti', n: 110, sp: 1, wind: 0, seed: 4242 }; S.frames.forEach(f => { f.pt = { ...pt }; });
    S.frames[0].scene = 'Mở đầu'; S.frames[0].sn = 'Đổi chữ TÊN KÊNH thành tên kênh của bạn';
  },
  async qa() {
    await tplBg('street'); await tplFrames(16, 375);
    await kitAdd({ ...kitOpt, c: 1, num: 3 }); const a = tplRoot();
    await kitAdd({ ...kitOpt, c: 7, num: 9, hair: 'spiky' }); const b = tplRoot();
    ppRetween(); await tplPlaceAt(a.id, W * 0.28); await tplPlaceAt(b.id, W * 0.72);
    tplTextOn(0, 7, tplText({ str: 'Bạn có biết…?', x: W * 0.36, y: H * 0.3, size: 90, color: '#ffffff', style: 'comic', rot: -4, an: 'type' }));
    tplTextOn(8, 15, tplText({ str: 'Câu trả lời!', x: W * 0.64, y: H * 0.3, size: 100, style: 'comic', rot: 4, an: 'pop', lp: 'wiggle' }));
    S.frames[0].cam = { z: 1.25, x: W * 0.4, y: H * 0.5 };
    S.frames[8].cam = { z: 1.25, x: W * 0.6, y: H * 0.5 };
    S.frames[0].scene = 'Hỏi'; S.frames[0].sn = 'Người áo xanh đặt câu hỏi';
    S.frames[8].scene = 'Đáp'; S.frames[8].sn = 'Người áo cam trả lời';
  },
  async ball() {
    await tplBg('pitch'); await tplFrames(5, 250);
    await kitAdd({ ...kitOpt, c: 3, num: 10 }); ppRetween();
    tplTextOn(0, 3, tplText({ str: 'Sẵn sàng!', y: H * 0.18, size: 100, color: '#ffffff', style: 'comic', an: 'drop' }));
    S.frames[0].scene = 'Chờ bóng'; S.frames[0].sn = 'Cầu thủ tự tin chờ bóng';
    const sub = await camSubject(S.frames[4]);
    const hx = sub ? sub.hx : W / 2, hy = sub ? sub.y0 + (sub.y1 - sub.y0) * 0.12 : H * 0.4;
    S.cur = 4; await GAGS.ballface.run({ x: hx, y: hy });
    S.frames[4].scene = 'Bóng vào mặt'; S.frames[4].sn = 'Bóng bay vào mặt, choáng';
  }
};
async function tplCreate(id, w = 1080, h = 1920) {
  const t = TPL[id]; if (!t) return;
  if (playing) stopPlay(); commitFloating();
  const pm = progress(`Đang dựng mẫu "${t.name}"…`);
  try {
    if (!await createProject(w, h, `${t.ic} ${t.name}`)) { pm.close(); return; } updateProjLabel();
    await TPL_BUILD[id]();
    S.cur = 0; S.frames.forEach(f => { f.ver++; f.playKey = ''; });
    undoStack.length = 0; redoStack.length = 0; undoBytes = 0; histReset();   // the template is the starting point, not steps to undo
    for (const f of S.frames) await drawThumb(f);
    buildStrip(); await selectFrame(0); updUndoBtns(); requestRender(); await saveProject();
    pm.close(); toast(`${t.ic} Đã tạo "${t.name}" — bấm ▶ Phát để xem, rồi sửa chữ, nhân vật theo ý bạn`, 3200);
  } catch (e) { pm.close(); console.error(e); toast('Không dựng được mẫu: ' + e.message, 4000); }
}
async function tplDialog() {
  const cards = Object.entries(TPL).map(([k, t]) => `<button class="tplCard" data-tpl="${k}"><img src="${tplThumb(k)}" alt=""><b>${t.ic} ${t.name}</b><span class="lbl">${t.sec} giây · ${t.hint}</span></button>`).join('');
  let pick = null;
  await modal({ title: '🧩 Dự án mới từ mẫu', html: `<p class="lbl">Chọn một mẫu: app dựng sẵn nền, nhân vật, chữ, camera. Bấm ▶ Phát là chạy ngay, rồi sửa theo ý bạn. Dự án đang mở vẫn được giữ.</p><div class="tplGrid">${cards}</div>`,
    buttons: [{ label: 'Huỷ', value: null }],
    onOpen: (ov, close) => ov.querySelectorAll('[data-tpl]').forEach(b => b.addEventListener('click', () => { pick = b.dataset.tpl; close(null); })) });
  if (pick) await tplCreate(pick);
}

/* ---------- 🗂 Bảng phân cảnh ---------- */
// move scene k to position j as ONE undo step
function sbMove(k, j) {
  const L = sceneList(); if (k === j || k < 0 || j < 0 || k >= L.length || j >= L.length) return;
  sceneNames(); const before = S.frames.map(f => f.id), blocks = L.map(s => S.frames.slice(s.a, s.b + 1)), cur = S.frames[S.cur];
  const [m] = blocks.splice(k, 1); blocks.splice(j, 0, m); S.frames = blocks.flat();
  if (!S.frames[0].scene) S.frames[0].scene = 'Cảnh 1';
  pushEntry({ ford: { before, after: S.frames.map(f => f.id) }, bytes: 0 });
  S.cur = S.frames.indexOf(cur); tintCache.clear(); ppRetween(); buildStrip(); selectFrame(S.cur); scheduleSave(); updUndoBtns();
}
async function sbThumb(f) { await ensureLoaded(f); const bg = bgOf(f); if (bg) await ensureLoaded(bg); await drawThumb(f); return f.thumb ? f.thumb.toDataURL('image/jpeg', 0.8) : ''; }
async function storyboardDialog() {
  if (playing) stopPlay(); commitFloating();
  const L = sceneList(), esc = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const pics = []; for (const s of L) pics.push(await sbThumb(S.frames[s.a]));
  const cards = L.map((s, k) => `<div class="sbCard${S.cur >= s.a && S.cur <= s.b ? ' on' : ''}" data-k="${k}"><div class="sbNum">${k + 1}</div><img src="${pics[k]}" data-sbgo="${k}" alt="" draggable="false"><b>${esc(s.name)}</b><span class="lbl">${s.sec.toFixed(1)}s · ${s.b - s.a + 1} frame</span><button class="sbNote" data-sbn="${k}">${S.frames[s.a].sn ? '📝 ' + esc(S.frames[s.a].sn) : '＋ Ghi chú'}</button></div>`).join('');
  let act = null;
  await modal({ title: '🗂 Phân cảnh', html: `<p class="lbl">Kéo một thẻ thả lên thẻ khác để đổi thứ tự cảnh. Chạm ảnh để tới cảnh, chạm dòng ghi chú để sửa.</p><div class="sbGrid">${cards}</div>`,
    buttons: [{ label: '🎬 Danh sách cảnh', value: null, action: () => { act = { k: 'list' }; } }, { label: 'Xong', value: null, primary: true }],
    onOpen: (ov, close) => {
      ov.querySelectorAll('[data-sbn]').forEach(b => b.addEventListener('click', () => { act = { k: 'note', i: +b.dataset.sbn }; close(null); }));
      // drag a card onto another (pointer events: finger, pen, mouse); a short tap on the picture = go to the scene
      ov.querySelectorAll('.sbCard').forEach(c => c.addEventListener('pointerdown', e => {
        if (e.target.closest('[data-sbn]')) return;
        const k = +c.dataset.k, x0 = e.clientX, y0 = e.clientY; let moved = false, ghost = null, over = null;
        try { c.setPointerCapture(e.pointerId); } catch (er) { softFail('templates:120', er); }
        const mv = ev => {
          if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 10) return;
          if (!moved) { moved = true; ghost = c.cloneNode(true); ghost.classList.add('sbGhost'); document.body.append(ghost); c.classList.add('sbDrag'); }
          ghost.style.left = ev.clientX - 50 + 'px'; ghost.style.top = ev.clientY - 60 + 'px';
          const t = document.elementsFromPoint(ev.clientX, ev.clientY).find(el => el.classList && el.classList.contains('sbCard') && el !== c && !el.classList.contains('sbGhost'));
          if (over && over !== t) over.classList.remove('sbOver'); over = t || null; if (over) over.classList.add('sbOver');
        };
        const up = () => {
          c.removeEventListener('pointermove', mv); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up);
          if (ghost) ghost.remove(); c.classList.remove('sbDrag');
          if (moved && over) { act = { k: 'move', i: k, j: +over.dataset.k }; close(null); }
          else if (!moved) { act = { k: 'go', i: k }; close(null); }
        };
        c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      }));
    } });
  if (!act) return;
  if (act.k === 'list') return shotsDialog();
  if (act.k === 'go') { await selectFrame(L[act.i].a); return; }
  if (act.k === 'move') { sbMove(act.i, act.j); toast(`Đã dời cảnh "${L[act.i].name}" tới vị trí ${act.j + 1}`, 1800); return storyboardDialog(); }
  if (act.k === 'note') {
    const f = S.frames[L[act.i].a], v = await sbAskNote(f.sn || '');
    if (v != null) { if (v) f.sn = v; else delete f.sn; scheduleSave(); }
    return storyboardDialog();
  }
}
async function sbAskNote(init) {
  let v = null;
  await modal({ title: '📝 Ghi chú cảnh (1 dòng)', html: `<input id="sbNoteIn" maxlength="80" placeholder="Vd. Tiểu Bạch bị đá xuống núi" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:17px" value="${String(init).replace(/"/g, '&quot;')}">`,
    buttons: [{ label: 'Huỷ', value: null }, { label: 'Xong', primary: true, action: () => { v = document.getElementById('sbNoteIn').value.trim().slice(0, 80); } }],
    onOpen: ov => setTimeout(() => { const i = ov.querySelector('#sbNoteIn'); i.focus(); i.select(); }, 50) });
  return v;
}
