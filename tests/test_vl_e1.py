import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9817'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL E1] 👀 Đối mặt (docs/2.5d-chia-viec.md, mục 01).
# Cảnh: 2 võ sĩ mẫu, 1280×720, 16 frame. A đứng yên bên trái, B đi từ phải sang trái qua mặt A, có 3 frame đứng gần trùng X
# với A (lệch ±3 px, rung qua lại) và 1 cú bật nhảy cao khi đã vượt qua.
#   - mỗi vai nhìn đúng phía ở mọi frame ngoài vùng chết, mỗi vai đổi hướng đúng 1 lần (không lật liên tục khi trùng X)
#   - Chỉ đầu: thân, tay, chân giữ nguyên ma trận; điểm cổ của hình đầu lệch ≤ 2 px; nghiêng đầu ≤ giới hạn và nghiêng
#     theo cú nhảy; trục lật sửa (fax) vẫn giữ điểm cổ ≤ 2 px; đầu dùng hình có sẵn khi nhìn ngược (alt)
#   - Toàn thân: khớp gốc đứng yên, gốc lật đúng hướng; Khoá hướng: không đổi hướng
#   - hoàn tác 1 bước / làm lại; ZIP mở lại giữ cấu hình; thiếu mảnh Đầu → báo đúng vai, không sửa dáng vai đó
#   - giao diện: nút 👀 Đối mặt… mở hộp, có 2 vai + ảnh xem trước, ✓ áp dụng
SETUP = r"""async () => {
  await createProject(1280, 720, 'E1');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const [a, b] = ppRoots().map(p => p.id); window._ab = [a, b];
  for (let i = 1; i < 16; i++) { const f = frameCopyOf(S.frames[0]); S.frames.push(f); loaded.push(f); }
  const xs = [980, 900, 800, 700, 600, 503, 497, 503, 420, 330, 260, 220, 200, 200, 200, 200], jump = [0,0,0,0,0,0,0,0,0,-60,-160,-200,-120,0,0,0];
  const rootX = (f, id) => { const r = ppPart(id), P = ppPoseFor0(f); return mApply(ppMats(P)[id], r.px, r.py); };
  S.frames.forEach((f, i) => {
    for (const id of [a, b]) ppOffSet(f, id, 0);
    f.pp = JSON.parse(JSON.stringify(f.pp || {}));
    for (const id of [a, b]) { const q = f.pp[id] = f.pp[id] || {}; delete q.fl; }
    const pa = rootX(f, a), pb = rootX(f, b);
    f.pp[a].dx = (f.pp[a].dx || 0) + 500 - pa.x; f.pp[b].dx = (f.pp[b].dx || 0) + xs[i] - pb.x; f.pp[b].dy = (f.pp[b].dy || 0) + jump[i];
    f.ppKey = true; delete f.ppK; f.ver++;
  });
  S.cur = 0; histRebase(); render();
  return [a, b];
}"""
COMMON = r"""() => {
  window._ab = window._ab || ppRoots().map(p => p.id);
  window._world = (i) => { const f = S.frames[i], M = ppMats(ppPoseFor0(f)); const o = {}; for (const p of S.pp.parts) o[p.id] = M[p.id].map(v => +v.toFixed(3)); return o; };
  window._looks = () => { const [a, b] = window._ab; return S.frames.map(f => { const P = ppPoseFor0(f); return [faLook(P, a, faCfg(a)), faLook(P, b, faCfg(b))]; }); };
  window._rootX = (i, id) => { const r = ppPart(id), M = ppMats(ppPoseFor0(S.frames[i])); return mApply(M[id], r.px, r.py); };
  window._neck = (i, id) => { const c = faCfg(id), pc = ppPart(c.nk || c.hd), M = ppMats(ppPoseFor0(S.frames[i])); return mApply(M[pc.id], pc.px + (pc.fax || 0), pc.py); };
}"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9817/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        a, bb = await pg.evaluate(SETUP); await pg.evaluate(COMMON)
        before = await pg.evaluate("S.frames.map((_, i) => _world(i))")
        neck0 = await pg.evaluate("S.frames.map((_, i) => window._ab.map(id => _neck(i, id)))")
        roots0 = await pg.evaluate("S.frames.map((_, i) => window._ab.map(id => _rootX(i, id)))")
        nat = await pg.evaluate("window._ab.map(id => faCfg(id).nat)")
        print('natural look A/B', nat)

        # ---- 1. Chỉ đầu, cả phim
        cfg = "(md, tl, extra) => window._ab.map(id => ({ ...faCfg(id), md, tl, ...(extra || {}) }))"
        res = await pg.evaluate(f"(async () => {{ const c = ({cfg})('head', 15); return faApply(window._ab, c, 'all'); }})()")
        print('result', res)
        looks = await pg.evaluate("_looks()")
        xa = [r[0]['x'] for r in roots0]; xb = [r[1]['x'] for r in roots0]
        dead = await pg.evaluate("FA_DEAD()")
        for i, (la, lb) in enumerate(looks):
            d = xb[i] - xa[i]
            if abs(d) >= dead:
                ok(la == (1 if d > 0 else -1) and lb == -la, f'frame {i}: A looks {la}, B looks {lb} (B−A = {d:.0f} px)')
        fa = sum(1 for i in range(1, 16) if looks[i][0] != looks[i - 1][0]); fb = sum(1 for i in range(1, 16) if looks[i][1] != looks[i - 1][1])
        ok(fa == 1 and fb == 1 and res['flips'][a] == 1 and res['flips'][bb] == 1, f'each turns exactly once (A {fa}, B {fb}) even with 3 frames at the same X')
        after = await pg.evaluate("S.frames.map((_, i) => _world(i))")
        heads = set(await pg.evaluate("window._ab.flatMap(id => { const h = faCfg(id).hd; return S.pp.parts.filter(p => { let g = p, n = 0; while (g && n++ < 20) { if (g.id === h) return true; g = ppPart(g.parent); } return false; }).map(p => p.id); })"))
        moved = [pid for i in range(16) for pid in before[i] if pid not in heads and max(abs(x - y) for x, y in zip(before[i][pid], after[i][pid])) > 1e-3]
        ok(not moved, f'head only: body, arms, legs keep their matrices ({len(moved)} changed)')
        neck1 = await pg.evaluate("S.frames.map((_, i) => window._ab.map(id => _neck(i, id)))")
        nd = max(((neck0[i][s]['x'] - neck1[i][s]['x']) ** 2 + (neck0[i][s]['y'] - neck1[i][s]['y']) ** 2) ** 0.5 for i in range(16) for s in range(2))
        ok(nd <= 2, f'neck point of the head drawing stays ≤ 2 px ({nd:.3f})')
        tilts = await pg.evaluate("S.frames.map(f => window._ab.map(id => (f.pp[faCfg(id).hd] || {}).fat || 0))")
        ok(max(abs(t) for r in tilts for t in r) <= 15.01, f'head tilt within ±15° (max {max(abs(t) for r in tilts for t in r)})')
        ok(any(abs(r[0]) > 3 for r in tilts[9:13]), f'A tilts its head following B\'s jump {[r[0] for r in tilts[8:14]]}')
        # chạy lại không cộng dồn
        await pg.evaluate(f"(async () => {{ await faApply(window._ab, ({cfg})('head', 15), 'all'); }})()")
        tilts2 = await pg.evaluate("S.frames.map(f => window._ab.map(id => (f.pp[faCfg(id).hd] || {}).r || 0))")
        rr = await pg.evaluate("window._r1 = null")
        looks2 = await pg.evaluate("_looks()")
        ok(looks2 == looks, 'running it again gives the same looks (no double flip)')
        # ---- undo / redo = 1 step each (2 runs = 2 steps)
        await pg.evaluate("undo(); undo()")
        looks0 = await pg.evaluate("_looks()")
        after0 = await pg.evaluate("S.frames.map((_, i) => _world(i))")
        ok(after0 == before, 'two undos give back the untouched scene')
        await pg.evaluate("redo()")
        ok(await pg.evaluate("_looks()") == looks, 'redo brings the facing back')

        # ---- 2. trục lật sửa: điểm cổ của hình vẫn đứng yên
        await pg.evaluate("undo()")
        hdA = await pg.evaluate("faCfg(window._ab[0]).hd")
        await pg.evaluate(f"(async () => {{ await faApply(window._ab, ({cfg})('head', 0), 'all', null, {{ '{hdA}': 6 }}); }})()")
        neck2 = await pg.evaluate("S.frames.map((_, i) => _neck(i, window._ab[0]))")
        await pg.evaluate("undo()")
        await pg.evaluate("ppPart(faCfg(window._ab[0]).hd).fax = 6")
        neck2b = await pg.evaluate("S.frames.map((_, i) => _neck(i, window._ab[0]))")
        await pg.evaluate("delete ppPart(faCfg(window._ab[0]).hd).fax")
        nd2 = max(((neck2[i]['x'] - neck2b[i]['x']) ** 2 + (neck2[i]['y'] - neck2b[i]['y']) ** 2) ** 0.5 for i in range(16))
        ok(nd2 <= 2, f'moved flip axis (6 px): neck point of the drawing still ≤ 2 px ({nd2:.3f})')

        # ---- 3. Toàn thân
        await pg.evaluate(f"(async () => {{ await faApply(window._ab, ({cfg})('body', 0), 'all'); }})()")
        looks3 = await pg.evaluate("_looks()")
        ok(looks3 == looks, 'whole body: same look on every frame as head only')
        roots3 = await pg.evaluate("S.frames.map((_, i) => window._ab.map(id => _rootX(i, id)))")
        rd = max(abs(roots0[i][s]['x'] - roots3[i][s]['x']) + abs(roots0[i][s]['y'] - roots3[i][s]['y']) for i in range(16) for s in range(2))
        ok(rd <= 0.01, f'whole body: root joints do not move ({rd:.4f})')
        flr = await pg.evaluate("S.frames.map(f => window._ab.map(id => !!(f.pp[id] || {}).fl))")
        ok(any(r[0] for r in flr) and not all(r[0] for r in flr), 'whole body: the root flip changes once')
        await pg.evaluate("undo()")

        # ---- 4. Khoá hướng cho A: A không đổi hướng, B vẫn quay
        await pg.evaluate(f"(async () => {{ const c = ({cfg})('head', 0); c[0].md = 'lock'; await faApply(window._ab, c, 'all'); }})()")
        l4 = await pg.evaluate("_looks()")
        ok(len(set(r[0] for r in l4)) == 1 and len(set(r[1] for r in l4)) == 2, f'lock: A keeps one look, B still turns')
        await pg.evaluate("undo()")

        # ---- 5. đầu dùng hình có sẵn khi nhìn ngược (alt)
        await pg.evaluate("(() => { const h = ppPart(faCfg(window._ab[1]).hd), c = makeCanvas(h.c.width, h.c.height); c.getContext('2d').drawImage(h.c, 0, 0); h.alts = [...(h.alts || []), { c, x: 0, y: 0, name: 'Nghiêng' }]; window._altK = h.alts.length - 1; })()")
        await pg.evaluate(f"(async () => {{ const c = ({cfg})('head', 0); c[1].alt = window._altK; await faApply(window._ab, c, 'all'); }})()")
        vs = await pg.evaluate("S.frames.map(f => { const h = faCfg(window._ab[1]).hd, q = f.pp[h] || {}; return [q.v || 0, !!q.fl]; })")
        l5 = await pg.evaluate("_looks()")
        altk = await pg.evaluate("window._altK")
        ok(any(v[0] == altk + 1 for v in vs) and not any(v[1] for v in vs) and l5 == looks, f'missing angle: B uses its own picture {altk + 2} instead of flipping, looks still right')
        await pg.evaluate("undo()")

        # ---- 6. ZIP giữ cấu hình
        await pg.evaluate(f"(async () => {{ const c = ({cfg})('head', 10); c[0].nat = -c[0].nat; c[0].nat = -c[0].nat; await faApply(window._ab, c, 'all', null, {{ '{hdA}': 4 }}); }})()")
        fc0 = await pg.evaluate("window._ab.map(id => ppPart(id).fc)")
        l6 = await pg.evaluate("_looks()")
        await pg.evaluate("()=>{ window._zip = null; window._mz = window._mz || makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
        for _ in range(60):
            if await pg.evaluate("!!window._zip"): break
            await pg.wait_for_timeout(250)
        await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'e1.zip')); })()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("window._ab = ppRoots().map(p => p.id)"); await pg.evaluate(COMMON)
        fc1 = await pg.evaluate("window._ab.map(id => ppPart(id).fc)")
        ax1 = await pg.evaluate("ppPart(faCfg(window._ab[0]).hd).fax")
        ok(fc1 == fc0 and ax1 == 4 and await pg.evaluate("_looks()") == l6, f'ZIP keeps setup, flip axis and looks ({fc1[0]})')

        # ---- 7. thiếu mảnh Đầu: báo đúng vai, không sửa dáng vai đó
        a, bb = await pg.evaluate(SETUP); await pg.evaluate(COMMON)
        await pg.evaluate("(() => { const h = faHeadOf(window._ab[1]); h.role = ''; h.name = 'Mảnh X'; ppPart(window._ab[1]).lname = 'Lão'; })()")
        bB = await pg.evaluate("S.frames.map(f => JSON.stringify(lyrParts(window._ab[1]).map(p => f.pp[p.id] || null)))")
        r7 = await pg.evaluate("(async () => { const c = window._ab.map(id => ({ ...faCfg(id), md: 'head' })); c[1].hd = ''; c[1].nk = ''; return faApply(window._ab, c, 'all'); })()")
        aB = await pg.evaluate("S.frames.map(f => JSON.stringify(lyrParts(window._ab[1]).map(p => f.pp[p.id] || null)))")
        print('missing head:', r7['skip'])
        ok(len(r7['skip']) == 1 and 'Lão' in r7['skip'][0] and 'vai B' in r7['skip'][0] and 'Đầu' in r7['skip'][0], 'missing head: message names Lão (role B) and the Head')
        ok(aB == bB, 'missing head: B\'s poses untouched')
        ok(r7['flips'].get(a) == 1, 'missing head: A still faces B')
        await pg.evaluate("undo()")

        # ---- 8. giao diện
        await pg.evaluate("(() => { const h = lyrParts(window._ab[1]).find(p => p.name === 'Mảnh X'); h.role = 'head'; })()")
        await pg.evaluate("setTool('puppet'); S.cur = 0; render()")
        await pg.evaluate("document.querySelector('#ppbar [data-tab=\"anim\"], #ppbar .tab[data-t=\"anim\"]')?.click()")
        btn = pg.locator('#faBtn')
        ok(await btn.count() == 1, 'button 👀 Đối mặt… exists in the gestures row')
        await pg.evaluate("void faDialog()"); await pg.wait_for_timeout(400)
        ok(await pg.locator('.faSide').count() == 2, 'dialog shows roles A and B')
        inked = await pg.evaluate("[...document.querySelectorAll('.faPrev')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n; })")
        ok(all(n > 500 for n in inked), f'previews draw the characters {inked}')
        await pg.screenshot(path='vl_e1_dialog.png')
        await pg.click('.faSide[data-fas="0"] [data-fam="body"]')
        await pg.click('.faSide[data-fas="0"] [data-fax="1"]')
        await pg.click('text=✓ Cho nhìn nhau'); await pg.wait_for_timeout(600)
        lu = await pg.evaluate("_looks()")
        ok(lu[0][0] == -1 and lu[0][1] == 1 or lu[0][0] == 1 and lu[0][1] == -1, f'UI apply: they face each other on frame 1 {lu[0]}')
        ok(await pg.evaluate("ppPart(window._ab[0]).fc.md") == 'body', 'UI: chosen mode is saved on the root')
        await pg.evaluate("S.cur = 11; render()"); await pg.wait_for_timeout(200)
        await pg.screenshot(path='vl_e1_after.png')
        print('ERR', errs)
        await b.close()
        if errs: raise SystemExit(1)
asyncio.run(main())
