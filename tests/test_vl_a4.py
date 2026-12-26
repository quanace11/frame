import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9818'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL A4] 😀 Bộ biểu cảm cố định riêng từng vai (docs/2.5d-chia-viec.md, mục 02).
# 2 võ sĩ mẫu cùng tên "Lão", mỗi vai 1 bộ biểu cảm khác nhau nhập qua 📥 (A: ảnh đúng cỡ đầu gốc → đặt đúng chỗ; B: ảnh to
# gấp đôi trên giấy trắng → cắt sát, cao bằng đầu, đáy trùng cổ). A có thêm mảnh Râu treo dưới đầu, nằm trên đầu.
#   - chọn biểu cảm ở mốc frame 1 và frame 6, giữ tới mốc sau; vai kia không đổi; ↺ Mặc định
#   - lật đầu + nghiêng + phóng to: sai neo ≤ 2 px (A 0 px), râu không bị che
#   - 2 bộ cùng tên ở 1 vai, 2 vai cùng tên, cùng tên bộ ở 2 vai: không lẫn
#   - hoàn tác / làm lại; ZIP mở lại; 🧍 Kho → dự án khác: đúng mặt
#   - mất ảnh: giữ đầu gốc + báo đúng mảnh thiếu; xoá bộ đang dùng: báo mốc, thay bằng Mặc định, hoàn tác được
#   - giao diện: 📥 Nhập biểu cảm, chip có ảnh nhỏ
SETUP = r"""async () => {
  await createProject(1280, 720, 'A4');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const [a, b] = ppRoots().map(p => p.id); window._ab = [a, b];
  for (let i = 1; i < 10; i++) { const f = frameCopyOf(S.frames[0]); S.frames.push(f); loaded.push(f); }
  S.frames.forEach(f => { for (const id of [a, b]) ppOffSet(f, id, 0); });
  for (const id of [a, b]) ppPart(id).lname = 'Lão';
  const head = id => lyrParts(id).find(p => p.role === 'head');
  // 🧔 a beard hung under A's head, drawn above it
  const hA = head(a), bc = makeCanvas(40, 24); { const x = bc.getContext('2d'); x.fillStyle = '#00ff00'; x.fillRect(0, 0, 40, 24); }
  const bx = hA.ox + hA.c.width / 2 - 20, by = hA.oy + hA.c.height * 0.72;
  const beard = { id: newId(), name: 'Râu', role: 'other', parent: hA.id, z: hA.z + 0.05, ox: bx, oy: by, px: bx + 20, py: by, c: bc, alts: [] };
  await encodePart(beard); S.pp.parts.push(beard); window._beard = beard.id;
  // expression pictures: A = same size as its head (a coloured band on a copy), B = twice the size on white paper
  const mk = (h, col, scale, paper) => { const c = makeCanvas(Math.round(h.c.width * scale), Math.round(h.c.height * scale)), x = c.getContext('2d');
    if (paper) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
    x.drawImage(h.c, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-atop'; x.fillStyle = col; x.fillRect(0, c.height * 0.3, c.width, c.height * 0.2); return c; };
  const hB = head(b);
  window._A = await setImport(a, [{ name: 'Đắc ý', c: mk(hA, '#ff0000', 1) }, { name: 'Cáu', c: mk(hA, '#0000ff', 1) }, { name: 'Sửng sốt', c: mk(hA, '#ffff00', 1) }, { name: 'Sửng sốt', c: mk(hA, '#ff00ff', 1) }]);
  window._B = await setImport(b, [{ name: 'Nghi ngờ', c: mk(hB, '#00ffff', 2, true) }, { name: 'Cáu', c: mk(hB, '#ff8800', 2, true) }]);
  S.cur = 0; histRebase(); render();
  return [a, b];
}"""
COMMON = r"""() => {
  window._ab = window._ab || ppRoots().map(p => p.id);
  window._hd = id => lyrParts(id).find(p => p.role === 'head');
  window._vs = id => { const h = _hd(id); return S.frames.map(f => (f.pp && f.pp[h.id] && f.pp[h.id].v) || 0); };
  window._sid = (id, name, k) => ppPart(id).sets.filter(s => s.name === name)[k || 0].id;
}"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9818/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        a, bb = await pg.evaluate(SETUP); await pg.evaluate(COMMON)
        sets = await pg.evaluate("window._ab.map(id => ppPart(id).sets.map(s => [s.name, !!s.def]))")
        print('sets', sets)
        ok(len(sets[0]) == 5 and len(sets[1]) == 3 and sets[0][0] == ['Bình thường', True], 'import: A 4 sets + default, B 2 sets + default')
        ok(await pg.evaluate("window._A[2].id !== window._A[3].id && window._A[2].v[Object.keys(window._A[2].v)[0]] !== window._A[3].v[Object.keys(window._A[3].v)[0]]"), 'two sets named "Sửng sốt" keep their own picture')
        offs = await pg.evaluate("window._ab.map(id => { const h = _hd(id); return h.alts.slice(-2).map(a => [a.dx, a.dy, a.c.width, a.c.height, h.c.width, h.c.height]); })")
        print('alts', offs)
        ok(all(o[0] == 0 and o[1] == 0 and o[2] == o[4] for o in offs[0]), 'A: same-size pictures sit exactly on the head')
        ok(all(abs(o[3] - o[5]) <= 1 for o in offs[1]), 'B: big pictures on paper are cut and scaled to the head height')

        # ---- mốc: frame 1 Đắc ý, frame 6 Cáu
        await pg.evaluate("(async () => { S.cur = 0; await setApply(window._ab[0], _sid(window._ab[0], 'Đắc ý')); S.cur = 5; await setApply(window._ab[0], _sid(window._ab[0], 'Cáu')); })()")
        vA = await pg.evaluate("_vs(window._ab[0])"); vB = await pg.evaluate("_vs(window._ab[1])")
        nA = await pg.evaluate("_hd(window._ab[0]).alts.length")
        print('A v', vA, 'B v', vB)
        ok(vA[:5] == [nA - 3] * 5 and vA[5:] == [nA - 2] * 5, 'marks: Đắc ý holds frames 1–5, Cáu from frame 6')
        ok(vB == [0] * 10, 'the other role keeps its face')
        ok(await pg.evaluate("[S.frames[0], S.frames[5]].map(f => f.pp[window._ab[0]].fs).join() === [_sid(window._ab[0], 'Đắc ý'), _sid(window._ab[0], 'Cáu')].join()"), 'marks remember which set starts there')
        # same set name on the other role
        await pg.evaluate("(async () => { S.cur = 2; await setApply(window._ab[1], _sid(window._ab[1], 'Cáu')); })()")
        vB2 = await pg.evaluate("_vs(window._ab[1])"); vA2 = await pg.evaluate("_vs(window._ab[0])")
        ok(vA2 == vA and vB2[:2] == [0, 0] and vB2[2] == await pg.evaluate("_hd(window._ab[1]).alts.length"), '"Cáu" of B does not touch A (same role name, same set name)')

        # ---- neo + râu khi lật đầu, nghiêng, phóng to
        res = await pg.evaluate(r"""(() => {
          const out = {}; S.frames.forEach(f => { for (const id of window._ab) { const h = _hd(id), q = ppQ(f, h.id); q.fl = true; q.r = 12; const r = ppQ(f, id); r.sx = 1.4; r.sy = 1.4; } });
          for (const id of window._ab) {
            const h = _hd(id), f = S.frames[6], P = ppPoseFor0(f), M = ppMats(P)[h.id], im = ppImg(h, P[h.id]), o0 = ppImg(h, {});
            const bc = (im2) => mApply(M, im2.x + im2.c.width / 2, im2.y + im2.c.height);
            const tl = (im2) => mApply(M, im2.x, im2.y);
            const A1 = bc(im), A0 = bc(o0), T1 = tl(im), T0 = tl(o0);
            out[id] = { bottom: Math.hypot(A1.x - A0.x, A1.y - A0.y), corner: Math.hypot(T1.x - T0.x, T1.y - T0.y), v: P[h.id].v };
          }
          // the beard stays above the face: draw A alone, sample the beard centre
          const f = S.frames[6], c = makeCanvas(), x = c.getContext('2d'); ppOnlyRoot = window._ab[0]; try { drawPuppet(x, ppPoseFor0(f), f.lip); } finally { ppOnlyRoot = null; }
          const bd = ppPart(window._beard), M = ppMats(ppPoseFor0(f))[bd.id], pt = mApply(M, bd.ox + 20, bd.oy + 12), d = x.getImageData(Math.round(pt.x), Math.round(pt.y), 1, 1).data;
          out.beard = [d[0], d[1], d[2], d[3]]; return out;
        })()""")
        print('anchor', res)
        ok(res[a]['corner'] <= 0.01, f'A flipped + tilted + zoomed: picture corner on the original (≤ 2 px: {res[a]["corner"]:.3f})')
        ok(res[bb]['bottom'] <= 2, f'B: neck (bottom middle) of the fitted picture ≤ 2 px ({res[bb]["bottom"]:.3f})')
        ok(res['beard'][1] > 200 and res['beard'][0] < 60 and res['beard'][3] > 200, f'beard still drawn on top of the face {res["beard"]}')

        # ---- hoàn tác / làm lại (bỏ phần lật vừa sửa tay bằng cách dựng lại cảnh)
        a, bb = await pg.evaluate(SETUP); await pg.evaluate(COMMON)
        await pg.evaluate("(async () => { S.cur = 0; await setApply(window._ab[0], _sid(window._ab[0], 'Đắc ý')); S.cur = 5; await setApply(window._ab[0], _sid(window._ab[0], 'Cáu')); })()")
        v1 = await pg.evaluate("_vs(window._ab[0])")
        await pg.evaluate("undo()"); v0 = await pg.evaluate("_vs(window._ab[0])")
        ok(v0 == [v1[0]] * 10, f'undo takes back only the second mark {v0}')
        await pg.evaluate("redo()"); ok(await pg.evaluate("_vs(window._ab[0])") == v1, 'redo puts it back')
        # ↺ Mặc định
        await pg.evaluate("(async () => { S.cur = 8; await setResetFace(window._ab[0]); })()")
        ok(await pg.evaluate("_vs(window._ab[0])") == v1[:8] + [0, 0], 'reset to default from frame 9')
        await pg.evaluate("undo()")

        # ---- ZIP
        await pg.evaluate("()=>{ window._zip = null; window._mz = window._mz || makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
        for _ in range(60):
            if await pg.evaluate("!!window._zip"): break
            await pg.wait_for_timeout(250)
        sig0 = await pg.evaluate("window._ab.map(id => ppPart(id).sets.map(s => s.id + s.name).join())")
        await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'a4.zip')); })()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("window._ab = ppRoots().map(p => p.id)"); await pg.evaluate(COMMON)
        ok(await pg.evaluate("window._ab.map(id => ppPart(id).sets.map(s => s.id + s.name).join())") == sig0 and await pg.evaluate("_vs(window._ab[0])") == v1, 'ZIP: sets (ids, names) and the faces on every frame come back')
        ok(await pg.evaluate("_hd(window._ab[0]).alts.slice(-4).every(a => a.c && a.name)"), 'ZIP: expression pictures and their names come back')

        # ---- 🧍 Kho → dự án khác
        await pg.evaluate("(async()=>{ window._kid = (await charLibStore(charParts(ppPart(window._ab[0])), 'Lão')).id; })()"); await pg.wait_for_timeout(500)
        await pg.evaluate("(async()=>{ newProject(W,H); const f=newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f); buildStrip(); updateFrameUI(); setTool('puppet'); await charLibAdd(window._kid); })()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("window._ab = ppRoots().map(p => p.id); S.cur = 0")
        kn = await pg.evaluate("ppPart(window._ab[0]).sets.map(s => s.name)")
        await pg.evaluate("(async () => { await setApply(window._ab[0], _sid(window._ab[0], 'Sửng sốt', 1)); })()")
        kv = await pg.evaluate("(() => { const h = _hd(window._ab[0]), f = S.frames[0]; return [f.pp[h.id].v, h.alts.length, h.alts[f.pp[h.id].v - 1].name]; })()")
        print('kho', kn, kv)
        ok(len(kn) == 5 and kv[0] == kv[1] and kv[2] == 'Sửng sốt', 'from 🧍 Kho in another project: the second "Sửng sốt" shows its own picture')

        # ---- mất ảnh + xoá bộ đang dùng
        a, bb = await pg.evaluate(SETUP); await pg.evaluate(COMMON)
        await pg.evaluate("(() => { const h = _hd(window._ab[0]); h.alts[h.alts.length - 4].c = null; })()")
        lost = await pg.evaluate("(async () => { S.cur = 0; await setApply(window._ab[0], _sid(window._ab[0], 'Đắc ý')); return setApply.lost; })()")
        ok(await pg.evaluate("_vs(window._ab[0])[0]") == 0 and len(lost) == 1 and lost[0].startswith('Đầu'), f'missing picture: original head kept, missing piece named {lost}')
        await pg.evaluate("(async () => { S.cur = 3; await setApply(window._ab[0], _sid(window._ab[0], 'Cáu')); })()")
        uses = await pg.evaluate("setUses(window._ab[0], _sid(window._ab[0], 'Cáu'))")
        ok(uses == [3], f'set in use found at its mark {uses}')
        await pg.evaluate("(async () => { const id = _sid(window._ab[0], 'Cáu'); await setDeleteUse(window._ab[0], id, ''); })()")
        ok(await pg.evaluate("_vs(window._ab[0])") == [0] * 10 and await pg.evaluate("!ppPart(window._ab[0]).sets.some(s => s.name === 'Cáu')"), 'delete in use: marks get the default face, set removed')
        await pg.evaluate("undo()")
        ok(await pg.evaluate("ppPart(window._ab[0]).sets.some(s => s.name === 'Cáu') && _vs(window._ab[0])[3] > 0"), 'undo brings the set and its mark back')

        # ---- giao diện
        await pg.evaluate("setTool('puppet'); ppSel = window._ab[0]; ppSyncBar()")
        ok(await pg.locator('#setImpBtn').count() == 1, 'button 📥 Nhập biểu cảm exists')
        await pg.evaluate("void setImportDialog(window._ab[1])"); await pg.wait_for_timeout(300)
        await pg.evaluate("(() => { const h = _hd(window._ab[1]), c = makeCanvas(h.c.width, h.c.height); c.getContext('2d').drawImage(h.c, 0, 0); setImportDialog.add('Hoảng', c); })()")
        await pg.screenshot(path='vl_a4_import.png')
        await pg.click('text=✓ Nhập'); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("ppPart(window._ab[1]).sets.some(s => s.name === 'Hoảng')"), 'UI import adds the set')
        await pg.evaluate("ppSel = window._ab[0]; ppSyncBar(); document.querySelectorAll('#ppbar [data-tab]').forEach(e => e.classList.remove('tabhide'))")
        thumbs = await pg.evaluate("[...document.querySelectorAll('#setRow .setTh')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n; })")
        ok(len(thumbs) == 5 and all(n > 50 for n in thumbs), f'chips show thumbnails {thumbs}')
        print('ERR', errs)
        await b.close()
        if errs: raise SystemExit(1)
asyncio.run(main())
