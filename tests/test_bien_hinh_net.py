import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🔀 Biến hình nét: Sửa nét → choose 1 stroke → 🔀 Biến thành… → app goes to the next frame → tap the target stroke → number of
# in-betweens → Tạo: frames inserted before the target frame (one undo), the stroke changes shape/place/width/colour step by step,
# closed loops line up their start point, open strokes drawn the other way round do not collapse; 1 ↔ 1 only
srv = subprocess.Popen([sys.executable,'-m','http.server','9897'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
TAP = '''async ([x, y]) => { const v = document.getElementById('view'), r = v.getBoundingClientRect(), [a, b, c, d, e, f] = viewMat(), sx = (a * x + c * y + e) / DPR, sy = (b * x + d * y + f) / DPR;
  const mk = t => new PointerEvent(t, { pointerId: 9, pointerType: 'pen', clientX: r.left + sx, clientY: r.top + sy, pressure: 0.5, buttons: 1, bubbles: true, cancelable: true });
  v.dispatchEvent(mk('pointerdown')); await new Promise(r => setTimeout(r, 20)); v.dispatchEvent(mk('pointerup')); }'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9897/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        await pg.click('#addBtn'); await pg.wait_for_timeout(200)
        W, H = await pg.evaluate("[W, H]")
        # frame 1: small red circle (left, thin) + an open line; frame 2: big blue square (right, thick, drawn from another corner) + the line reversed
        await pg.evaluate("""(()=>{ const circ = (cx, cy, r) => { const p = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * 2 * Math.PI; p.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }); } return p; };
          const sq = (cx, cy, r) => { const c = [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]], p = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 10; k++) { const t = k / 10; p.push({ x: cx + r * (c[i][0] + (c[i + 1][0] - c[i][0]) * t), y: cy + r * (c[i][1] + (c[i + 1][1] - c[i][1]) * t) }); } p.push({ ...p[0] }); return p; };
          S.frames[0].vec = [{ id: 'circ', c: '#ff0000', w: 6, pts: circ(W * 0.3, H * 0.35, 120) }, { id: 'ln', c: '#000000', w: 8, pts: [{ x: W * 0.2, y: H * 0.7 }, { x: W * 0.5, y: H * 0.72 }, { x: W * 0.8, y: H * 0.7 }] }];
          S.frames[1].vec = [{ id: 'sq', c: '#0000ff', w: 20, pts: sq(W * 0.7, H * 0.4, 200) }, { id: 'ln2', c: '#000000', w: 8, pts: [{ x: W * 0.8, y: H * 0.75 }, { x: W * 0.5, y: H * 0.8 }, { x: W * 0.2, y: H * 0.75 }] }];
          S.frames.forEach(f => { f.ver++; f.dur = 200; }); selectFrame(0); setTool('vedit'); S.vdm = 'point'; vsel.clear(); updVecBar(); render(); })()""")
        await pg.wait_for_timeout(300)
        check('🔀 disabled until 1 stroke is chosen', await pg.evaluate("document.querySelector('#vecMorph').disabled"))
        await pg.evaluate("vsel.add('circ'); vsel.add('ln'); updVecBar()")
        check('2 strokes chosen = still disabled', await pg.evaluate("document.querySelector('#vecMorph').disabled"))
        await pg.evaluate("vsel.clear(); vsel.add('circ'); updVecBar()")
        check('1 stroke = enabled', not await pg.evaluate("document.querySelector('#vecMorph').disabled"))
        await pg.click('#vecMorph'); await pg.wait_for_timeout(300)
        check('went to the next frame + hint bar', await pg.evaluate("S.cur===1 && !!document.querySelector('#mfBar') && MF && MF.sid==='circ'"))
        # tap the empty paper: not a stroke → stays in picking
        await pg.evaluate(TAP, [W * 0.1, H * 0.1]); await pg.wait_for_timeout(200)
        check('tap beside the stroke keeps picking', await pg.evaluate("!!MF && !document.querySelector('#mfCv')"))
        await pg.evaluate(TAP, [W * 0.7 + 200, H * 0.4]); await pg.wait_for_selector('#mfCv', timeout=3000)
        check('tap on the target stroke opens the dialog, bar gone', await pg.evaluate("!MF && !document.querySelector('#mfBar')"))
        await pg.click('[data-mfn="4"]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='bien_hinh_dialog.png')
        n0 = await pg.evaluate("undoStack.length")
        await pg.click('.ov .btns >> text=Tạo'); await pg.wait_for_timeout(600)
        r = await pg.evaluate("""S.frames.map(f => { const s = (f.vec || []).find(s => s.id === 'circ' || s.id === 'sq'); if (!s) return null; let x = 0, y = 0; for (const q of s.pts) { x += q.x; y += q.y; }
          return { id: s.id, cx: x / s.pts.length, cy: y / s.pts.length, w: s.w, c: s.c, n: s.pts.length }; })""")
        print('frames', r)
        check('4 frames inserted between (6 frames)', len(r) == 6 and r[5]['id'] == 'sq' and all(x['id'] == 'circ' for x in r[:5]))
        cxs = [x['cx'] for x in r]
        check('the stroke travels step by step from A to B', all(cxs[i] < cxs[i + 1] for i in range(5)) and abs((cxs[3] - cxs[2]) - (cxs[2] - cxs[1])) < 15)
        check('width grows 6 → 20', all(r[i]['w'] < r[i + 1]['w'] for i in range(5)) and abs(r[3]['w'] - (6 + 14 * 3 / 5)) < 0.01)
        check('colour goes red → blue', r[1]['c'] != r[0]['c'] and r[4]['c'] != r[5]['c'])
        check('other strokes of the copied frame kept', await pg.evaluate("S.frames[2].vec.some(s=>s.id==='ln')"))
        check('one undo step', await pg.evaluate(f"undoStack.length==={n0}+1"))
        # closed loop: the in-between keeps its size (no twisting into a knot): radius about halfway between circle (120) and square (~230)
        rad = await pg.evaluate("(()=>{ const s = S.frames[3].vec.find(s=>s.id==='circ'); let x = 0, y = 0; for (const q of s.pts) { x += q.x; y += q.y; } x /= s.pts.length; y /= s.pts.length; return s.pts.reduce((a, q) => a + Math.hypot(q.x - x, q.y - y), 0) / s.pts.length; })()")
        print('mid radius', rad)
        check('closed loop lines up (no knot)', 140 < rad < 230)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo removes the 4 frames', await pg.evaluate("S.frames.length===2"))
        # open line drawn the other way round: the middle shape keeps its length
        L = await pg.evaluate("(()=>{ const M = mfMatch(S.frames[0].vec[1], S.frames[1].vec[1]), s = mfMorph(S.frames[0].vec[1], S.frames[1].vec[1], 0.5, M); let L = 0; for (let k = 1; k < s.pts.length; k++) L += Math.hypot(s.pts[k].x - s.pts[k - 1].x, s.pts[k].y - s.pts[k - 1].y); return L; })()")
        print('open mid length', L, 'of', W * 0.6)
        check('reversed open stroke does not collapse', L > W * 0.5)
        # target on an earlier frame refused
        await pg.evaluate("selectFrame(1); vsel.clear(); vsel.add('sq'); updVecBar()"); await pg.wait_for_timeout(200)
        await pg.click('#vecMorph'); await pg.wait_for_timeout(200)
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(200)
        await pg.evaluate(TAP, [W * 0.3 + 120, H * 0.35]); await pg.wait_for_timeout(200)
        check('target before the source frame refused, still picking', await pg.evaluate("!!MF && !document.querySelector('#mfCv')"))
        await pg.click('#mfCancel')
        check('Huỷ ends picking', await pg.evaluate("!MF && !document.querySelector('#mfBar')"))
        print('ERR', errs); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
