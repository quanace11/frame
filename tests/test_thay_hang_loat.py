import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🔁 Thay hàng loạt: màu, chữ, font + cỡ (ROADMAP 60, ui/replace-all.js)
PORT = 9999
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
PX = "(async (i, k, x, y) => { const f = S.frames[i]; await ensureLoaded(f); const cv = k === 'col' ? f.col : k === 'bg' ? (await ensureLoaded(bgOf(f)), bgOf(f).canvas) : f.canvas; return [...cv.getContext('2d').getImageData(x, y, 1, 1).data]; })"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(2): await pg.click('#addBtn')
        # 3 frames: red square on the line layer (frames 0, 1), red on the colour layer (frame 2), a red + a black vector stroke, texts
        await pg.evaluate("""(async()=>{ for (let i = 0; i < 3; i++) { const f = S.frames[i]; await ensureLoaded(f);
            const x = (i < 2 ? f.canvas : colOf(f, true)).getContext('2d'); x.fillStyle = '#e01010'; x.fillRect(100, 100, 50, 50); x.fillStyle = '#101010'; x.fillRect(300, 100, 20, 20);
            if (i === 2) f.colVer = (f.colVer || 0) + 1; f.ver++;
            f.vec = [{ id: 'a' + i, c: '#e01010', w: 8, pts: [{x:10,y:10},{x:90,y:90}] }, { id: 'b' + i, c: '#000000', w: 8, pts: [{x:10,y:50},{x:90,y:50}] }];
            f.texts = [{ id: 't' + i, str: 'GOAL goal Goal', x: 500, y: 500, size: 100, style: 'comic', col: '#fff' }, { id: 'u' + i, str: 'Hello', x: 500, y: 800, size: 80, style: 'bubble', col: '#000' }]; }
          S.cur = 0; buildStrip(); updateFrameUI(); scheduleSave(); })()"""); await pg.wait_for_timeout(700)
        # ---------- menu + dialog ----------
        await pg.evaluate("void menuRun('rplall')"); await pg.wait_for_selector('#rpA')
        ok('dialog opens from Menu → Sửa', await pg.is_visible('#rpA'))
        ok('3 tabs', await pg.evaluate("document.querySelectorAll('[data-rpt]').length") == 3)
        ok('only the colour pane shows', await pg.evaluate("[...document.querySelectorAll('[data-rpp]')].map(p => p.hidden).join()") == 'false,true,true')
        await pg.click('[data-rpt=txt]'); ok('Chữ tab pane', await pg.is_visible('#rpFind'))
        await pg.click('[data-rpt=col]')
        # tap the red square on the small picture
        r = await pg.evaluate("(()=>{ const cv = document.getElementById('rpA'), b = cv.getBoundingClientRect(), k = Math.min(cv.width / W, cv.height / H), ox = (cv.width - W * k) / 2, oy = (cv.height - H * k) / 2; return [b.left + (ox + 125 * k) * b.width / cv.width, b.top + (oy + 125 * k) * b.height / cv.height]; })()")
        await pg.mouse.click(r[0], r[1]); await pg.wait_for_timeout(150)
        ok('tap picks the colour', await pg.evaluate("RPL.src") == '#e01010')
        await pg.evaluate("document.getElementById('rpDst').value = '#1040e0'; document.getElementById('rpDst').dispatchEvent(new Event('input'))")
        await pg.click('.dlg .btns >> text=🔍 Đếm'); await pg.wait_for_function("/Sẽ đổi/.test(document.getElementById('rpInfo').textContent)", timeout=8000)
        info = await pg.evaluate("document.getElementById('rpInfo').textContent"); print(info)
        ok('count: 3 frames', '3 frame' in info)
        await pg.evaluate("histFlush()"); n0 = await pg.evaluate("undoStack.length")
        await pg.click('.dlg .btns >> text=✓ Thay'); await pg.wait_for_function("!document.getElementById('rpA')", timeout=8000); await pg.wait_for_timeout(300)
        ok('line layer frame 0 → blue', (await pg.evaluate(PX + "(0, 'char', 120, 120)"))[:3] == [16, 64, 224])
        ok('line layer frame 1 → blue', (await pg.evaluate(PX + "(1, 'char', 120, 120)"))[:3] == [16, 64, 224])
        ok('colour layer frame 2 → blue', (await pg.evaluate(PX + "(2, 'col', 120, 120)"))[:3] == [16, 64, 224])
        ok('black stays', (await pg.evaluate(PX + "(0, 'char', 305, 105)"))[:3] == [16, 16, 16])
        ok('vector red → blue, black kept', await pg.evaluate("S.frames.map(f => f.vec.map(s => s.c).join('/')).join()") == '#1040e0/#000000,' * 2 + '#1040e0/#000000')
        n1 = await pg.evaluate("[undoStack.length, undoStack.slice(-2).map(e => Object.keys(e).join(':'))]"); print(n0, n1); ok('one undo step', n1[0] == n0 + 1)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('undo: line layer red again', (await pg.evaluate(PX + "(1, 'char', 120, 120)"))[:3] == [224, 16, 16])
        ok('undo: colour layer red again', (await pg.evaluate(PX + "(2, 'col', 120, 120)"))[:3] == [224, 16, 16])
        ok('undo: vectors red again', await pg.evaluate("S.frames.every(f => f.vec[0].c === '#e01010')"))
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        ok('redo', (await pg.evaluate(PX + "(1, 'char', 120, 120)"))[:3] == [16, 64, 224])
        # scope = this frame only
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        r = await pg.evaluate("(async()=>{ const o = { ...RPL, sc: 'frame', src: '#e01010', dst: '#00a000', tol: 5 }; const c = await rpScanCol(o, false); const a = await rpScanCol(o, true); return [c.m, a.m]; })()")
        ok('scope frame: only 1 frame', r == [1, 1])
        ok('frame 1 untouched', (await pg.evaluate(PX + "(1, 'char', 120, 120)"))[:3] == [224, 16, 16])
        # ---------- text find / replace ----------
        await pg.evaluate("void menuRun('rplall')"); await pg.wait_for_selector('#rpA')
        await pg.click('[data-rpt=txt]'); await pg.click('[data-rps=all]')
        await pg.fill('#rpFind', 'goal'); await pg.fill('#rpRep', 'VÀO')
        await pg.click('.dlg .btns >> text=🔍 Đếm'); await pg.wait_for_timeout(200)
        info = await pg.evaluate("document.getElementById('rpInfo').textContent"); print(info)
        ok('text count: 9 matches (no match case)', 'Sẽ đổi 9 chỗ ở 3 frame' in info)
        n0 = await pg.evaluate("undoStack.length")
        await pg.click('.dlg .btns >> text=✓ Thay'); await pg.wait_for_timeout(300)
        ok('texts replaced', await pg.evaluate("S.frames.map(f => f.texts[0].str).join('|')") == '|'.join(['VÀO VÀO VÀO'] * 3))
        ok('other text kept', await pg.evaluate("S.frames.every(f => f.texts[1].str === 'Hello')"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('undo text', await pg.evaluate("S.frames[2].texts[0].str") == 'GOAL goal Goal')
        r = await pg.evaluate("rpTextPlan({ sc: 'all', find: 'Goal', rep: 'X', mc: true }, 'txt').n")
        ok('match case: 3', r == 3)
        # ---------- font + size ----------
        r = await pg.evaluate("(async()=>{ const p = rpTextPlan({ sc: 'all', fs: 'bubble', ns: 'comic', nf: '', sz: 'x1.25' }, 'font'); await p.run(); return [p.n, S.frames.map(f => f.texts[1].style + f.texts[1].size + '/' + f.texts[0].size).join()]; })()")
        ok('only bubble texts: style + size', r == [3, 'comic100/100,comic100/100,comic100/100'])
        r = await pg.evaluate("rpTextPlan({ sc: 'frame', fs: '', ns: '', nf: '', sz: '64' }, 'font').n")
        ok('size exact, this frame: 2 texts', r == 2)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('undo font', await pg.evaluate("S.frames[0].texts[1].style + S.frames[0].texts[1].size") == 'bubble80')
        ok('find entry', await pg.evaluate("FEATURES.some(x => x.id === 'rplall')"))
        await b.close()
    print('ERR', fails + errs)

asyncio.run(main())
