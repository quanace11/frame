import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9840'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL G3] 〰 Quỹ đạo chuyển động (docs/giai-doan-2-vo-thuat.md, G3).
#   - bật 〰 Quỹ đạo: đường đi của 2 bàn tay, 2 bàn chân, đầu và vũ khí đang cầm; 1 chấm mỗi frame, keyframe = chấm to
#   - màu theo tốc độ (chậm / vừa / nhanh khác nhau); tắt từng loại bằng chip
#   - kéo 1 chấm = sửa dáng frame đó (IK), frame thành keyframe của layer, 1 bước hoàn tác; kéo chấm vũ khí = tay cầm đi theo
#   - chỉ có trên khung sửa: ảnh xuất (drawFrameFx) giống hệt khi tắt
SETUP = r"""async () => {
  await createProject(1280, 720, 'G3');
  await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[0].c, fighter: true });
  const rid = ppRoots()[0].id;
  await assetToLayer('prop', 'sword'); const sw = ppRoots().find(p => p.prop).id; ppSel = rid;   // 1 frame: no "show where" question
  await pbApply('b:stand', { part: 'all', mir: 0, lock: [] }, rid);
  const f0 = curFrame(); f0.dur = 500;
  insertFrames(1, [frameCopyOf(f0), frameCopyOf(f0), frameCopyOf(f0)]);
  S.frames[1].dur = 500; S.frames[2].dur = 60; S.frames[3].dur = 1000;
  ppLayerSetKey(S.frames[1], rid, false);
  selectFrame(2); await pbApply('b:guard', { part: 'all', mir: 0, lock: [] }, rid);
  ppLayerSetKey(S.frames[3], rid, true);
  selectFrame(3); await pbApply('b:staff1', { part: 'all', mir: 0, lock: [] }, rid);
  ppRetween(); selectFrame(0); buildStrip();
  const fore = lyrParts(rid).find(p => p.role === 'foreR').id;
  await prHold(sw, fore); ppSel = rid; setTool('puppet'); ppSyncBar();
  window._tip = (i, role) => { const f = S.frames[i], p = lyrParts(rid).find(x => x.role === role), M = ppMats(ppPoseFor0(f)), t = ppTipOf(p); return mApply(M[p.id], t.x, t.y); };
  window._far = i => { const p = ppPart(sw), M = ppMats(ppPoseFor0(S.frames[i])), t = qdFar(p); return mApply(M[p.id], t.x, t.y); };
  window._sum = () => { const D = qdPoints(rid); return D.tr.map(o => ({ k: o.t.k, key: o.t.key, n: o.dots.length, keys: o.dots.filter(d => d.key).map(d => d.i), cols: [...new Set(o.line.slice(1).map(q => qdSpeedCol(q.v)))] })); };
  window._exp = i => { const f = S.frames[i], T = frameStartTimes(), base = makeCanvas(); drawFrameBase(base.getContext('2d'), f, bgOf(f));
    const out = makeCanvas(), x = out.getContext('2d', { willReadFrequently: true }); drawFrameFx(x, i, base, T[i] / 1000, 0); const d = x.getImageData(0, 0, W, H).data; let h = 0; for (let k = 0; k < d.length; k += 97) h = (h * 31 + d[k]) | 0; return h; };
  window._scr = () => { render(); const d = vctx.getImageData(0, 0, view.width, view.height).data; let h = 0; for (let k = 0; k < d.length; k += 53) h = (h * 31 + d[k]) | 0; return h; };
  return { rid, sw, n: S.frames.length };
}"""
def ok(c, m, d=''):
    print(('OK  ' if c else 'FAIL'), m, '' if c else d)
    if not c: FAILS.append(m)
FAILS = []
def dist(a, b): return ((a['x'] - b['x']) ** 2 + (a['y'] - b['y']) ** 2) ** 0.5
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9840/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        pg.on('console', lambda m: print('LOG', m.text)) if os.environ.get('DBG') else None
        r = await pg.evaluate(SETUP); rid = r['rid']
        await pg.wait_for_timeout(300)
        e0 = await pg.evaluate('_exp(1)'); s0 = await pg.evaluate('_scr()')
        await pg.click('#qdBtn'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate('QD.on') and await pg.locator('#qdRow').is_visible(), 'nút 〰 Quỹ đạo bật, hiện chip Tay/Chân/Đầu/Vũ khí')
        T = await pg.evaluate('_sum()'); kinds = sorted(t['k'] for t in T)
        ok(kinds == ['foot', 'foot', 'hand', 'hand', 'head', 'weapon'], 'đủ đường: 2 tay, 2 chân, đầu, vũ khí', kinds)
        ok(all(t['n'] == 4 for t in T), '1 chấm mỗi frame (4 frame)', [t['n'] for t in T])
        ok(all(t['keys'] == [0, 2, 3] for t in T), 'keyframe của layer = chấm to (frame 1, 3, 4)', [t['keys'] for t in T])
        hand = next(t for t in T if t['key'] == 'foreR')
        ok(len(hand['cols']) >= 2, f'màu theo tốc độ: tay phải có {hand["cols"]}', hand)
        s1 = await pg.evaluate('_scr()'); e1 = await pg.evaluate('_exp(1)')
        ok(s1 != s0, 'đường + chấm vẽ trên khung sửa')
        ok(e1 == e0, 'ảnh xuất (drawFrameFx) giống hệt khi tắt: không vào video')
        await pg.screenshot(path='vl-g3.png')
        # chips
        await pg.click('#qdRow [data-qdt="foot"]'); await pg.wait_for_timeout(100)
        ok(sorted(t['k'] for t in await pg.evaluate('_sum()')) == ['hand', 'hand', 'head', 'weapon'], 'chip 🦶 tắt đường chân')
        await pg.click('#qdRow [data-qdt="foot"]')
        # drag the right-hand dot of frame 2 (a tween frame) with the mouse
        u0 = await pg.evaluate('histFlush(), undoStack.length'); t0 = await pg.evaluate("_tip(1, 'foreR')")
        sh = await pg.evaluate("(() => { const f = S.frames[1], p = lyrParts(ppSel).find(x => x.role === 'armR'), M = ppMats(ppPoseFor0(f)); return mApply(M[p.id], p.px, p.py); })()")
        tgt = {'x': t0['x'] + (sh['x'] - t0['x']) * 0.3 + 12, 'y': t0['y'] + (sh['y'] - t0['y']) * 0.3}   # inside the arm's reach
        D2S = "(([x,y])=>{const m=viewMat(), b=view.getBoundingClientRect(); return [b.left+(m[0]*x+m[2]*y+m[4])/DPR, b.top+(m[1]*x+m[3]*y+m[5])/DPR]})"
        a = await pg.evaluate(D2S, [t0['x'], t0['y']]); b = await pg.evaluate(D2S, [tgt['x'], tgt['y']])
        await pg.mouse.move(a[0], a[1]); await pg.mouse.down()
        for k in range(1, 9): await pg.mouse.move(a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8); await pg.wait_for_timeout(16)
        await pg.mouse.up(); await pg.wait_for_timeout(300)
        t1 = await pg.evaluate("_tip(1, 'foreR')")
        ok(dist(t1, tgt) <= 4, f'kéo chấm: bàn tay frame 2 tới đúng chỗ thả (lệch {dist(t1, tgt):.1f} px)', (t0, t1, tgt))
        ok(await pg.evaluate(f"ppLayerKey(S.frames[1], '{rid}')"), 'frame vừa sửa thành keyframe của layer')
        ok(await pg.evaluate('S.cur') == 0, 'frame đang xem không đổi khi kéo chấm frame khác')
        ok(await pg.evaluate('histFlush(), undoStack.length') == u0 + 1, '1 bước hoàn tác')
        await pg.evaluate('undo()'); await pg.wait_for_timeout(200)
        ok(dist(await pg.evaluate("_tip(1, 'foreR')"), t0) <= 0.5 and not await pg.evaluate(f"ppLayerKey(S.frames[1], '{rid}')"), 'hoàn tác: về dáng cũ, lại là frame tự chuyển')
        # weapon: drag the blade tip of frame 4 → the hand follows
        w0 = await pg.evaluate('_far(3)'); h0 = await pg.evaluate("_tip(3, 'foreR')")
        await pg.evaluate("""(([x, y]) => { const h = qdHit({ x, y }); if (!h || h.o.t.k !== 'weapon') throw new Error('no weapon dot ' + JSON.stringify(h && h.o.t.k)); qdDown({ x, y }, { id: 1, kind: '' }); const a = action; qdMove(a, { x: x + 30, y: y + 20 }); qdEnd(a); action = null; })""", [w0['x'], w0['y']])
        w1 = await pg.evaluate('_far(3)'); h1 = await pg.evaluate("_tip(3, 'foreR')")
        ok(dist(h1, h0) > 1 and dist(w1, {'x': w0['x'] + 30, 'y': w0['y'] + 20}) < dist(w0, {'x': w0['x'] + 30, 'y': w0['y'] + 20}) * 0.4, f'kéo chấm vũ khí: tay cầm đi theo, mũi kiếm tới gần chỗ thả ({dist(w1, {"x": w0["x"] + 30, "y": w0["y"] + 20}):.1f} px)', (w0, w1, h0, h1))
        # tap a dot of another frame = go to that frame
        d3 = await pg.evaluate("_tip(2, 'foreL')"); a = await pg.evaluate(D2S, [d3['x'], d3['y']])
        await pg.mouse.click(a[0], a[1]); await pg.wait_for_timeout(300)
        ok(await pg.evaluate('S.cur') == 2, 'chạm 1 chấm = tới frame đó', await pg.evaluate('S.cur'))
        await pg.click('#qdBtn'); await pg.wait_for_timeout(200)
        ok(not await pg.evaluate('QD.on') and await pg.locator('#qdRow').is_hidden(), 'tắt 〰 Quỹ đạo')
        ok(await pg.evaluate("FEATURES.some(f => f.id === 'mpath')"), '🔎 tìm được 〰 Quỹ đạo')
        print('ERR', errs)
        await br.close()
        if FAILS or errs: sys.exit(1)
asyncio.run(main())
