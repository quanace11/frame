import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 📊 Đồ hoạ thông tin (ROADMAP 55, fx/infographics.js)
PORT = 9902
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
SA = "S.frames.map(f => { const g = (f.ig || []).find(q => q.k === 'score'); return g ? g.o.sa + '-' + g.o.sb : '' }).join(',')"
# draw frame i at tIn on a white base, return the pixel at (x, y)
PX = """(([i, t, x, y]) => { const c = makeCanvas(W, H), g = c.getContext('2d'), b = makeCanvas(W, H), bg = b.getContext('2d'); bg.fillStyle = '#fff'; bg.fillRect(0, 0, W, H);
  drawFrameFx0(g, i, b, frameStartTimes()[i] + t, t); return [...g.getImageData(Math.round(x), Math.round(y), 1, 1).data].slice(0, 3); })"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('.tabhide').forEach(e => e.classList.remove('tabhide')))")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        for k in range(3): await pg.evaluate("addFrame()"); await pg.wait_for_timeout(150)
        await pg.evaluate("S.frames.forEach(f => f.dur = 500); selectFrame(0); scheduleSave()"); await pg.wait_for_timeout(800)
        # the 📊 row in the Chữ tab
        await pg.evaluate("setTool('fx'); openTab('fx', 'text')"); await pg.wait_for_timeout(200)
        ok('row has 6 kinds', await pg.evaluate("document.querySelectorAll('#igRow [data-igk]').length") == 6)
        await pg.click('#igRow [data-igk=score]'); await pg.wait_for_timeout(200)
        ok('score on all 4 frames (one scene)', await pg.evaluate(SA) == '0-0,0-0,0-0,0-0')
        ok('selected', await pg.evaluate("!!IG.sel"))
        await pg.wait_for_timeout(800)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('undo removes it', await pg.evaluate(SA) == ',,,')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        ok('redo brings it back', await pg.evaluate(SA) == '0-0,0-0,0-0,0-0')
        sid = await pg.evaluate("S.frames[0].ig[0].id")
        # drawn in play/export: dark panel at the centre-left, under nothing else
        g = await pg.evaluate("S.frames[0].ig[0]")
        px = await pg.evaluate(PX + f"([0, 0, {g['x']}, {g['y'] - 40}])")
        ok('drawn in the film (dark panel)', max(px) < 60)
        # tap on frame 3 = edit box; "from this frame" changes frames 3–4 only (a goal at frame 3)
        await pg.evaluate("selectFrame(2)"); await pg.wait_for_timeout(200)
        await pg.evaluate("void igEdit(2, IG.sel)"); await pg.wait_for_selector('[data-igf=sa]')
        ok('edit box has team names', await pg.evaluate("document.querySelector('[data-igf=a]').value") == 'ĐỘI A')
        await pg.fill('[data-igf=sa]', '1'); await pg.fill('[data-igf=a]', 'Xanh')
        await pg.click('.dlg .btns >> text=Từ frame này'); await pg.wait_for_timeout(300)
        ok('score 1-0 from frame 3', await pg.evaluate(SA) == '0-0,0-0,1-0,1-0')
        ok('name changed from frame 3', await pg.evaluate("S.frames.map(f => f.ig[0].o.a).join()") == 'ĐỘI A,ĐỘI A,Xanh,Xanh')
        await pg.wait_for_timeout(800)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('edit = 1 undo step', await pg.evaluate(SA) == '0-0,0-0,0-0,0-0')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        # drag = whole run moves
        x0 = await pg.evaluate("S.frames.map(f => f.ig[0].x)")
        await pg.evaluate("""(() => { const g = curFrame().ig[0]; igStart({ x: g.x, y: g.y }, { id: 1, touch: false, t0: performance.now(), rect: view.getBoundingClientRect() });
          igMove({ x: g.x + 100, y: g.y + 60 }); igEnd(); })()"""); await pg.wait_for_timeout(200)
        x1 = await pg.evaluate("S.frames.map(f => f.ig[0].x)")
        ok('drag moves every frame of the run', all(b2 - a2 == 100 for a2, b2 in zip(x0, x1)))
        # a tap (no move) opens the edit box
        await pg.evaluate("""(() => { const g = curFrame().ig[0]; igStart({ x: g.x, y: g.y }, { id: 1, touch: false, t0: performance.now(), rect: view.getBoundingClientRect() }); igEnd(); })()""")
        await pg.wait_for_timeout(300)
        ok('tap opens the edit box', 'Bảng tỉ số' in (await pg.evaluate("(document.querySelector('.dlg h3') || {}).textContent || ''")))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # corner = size
        await pg.evaluate("""(() => { const g = curFrame().ig[0], [w, h] = igSize(g); igStart({ x: g.x + w / 2, y: g.y + h / 2 }, { id: 1, touch: false, t0: performance.now(), rect: view.getBoundingClientRect() });
          igMove({ x: g.x + w, y: g.y + h }); igEnd(); })()"""); await pg.wait_for_timeout(200)
        ok('corner makes it bigger on every frame', await pg.evaluate("S.frames.every(f => f.ig[0].s > 1.5)"))
        # clock + countdown + counter run on the film clock
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(100)
        await pg.evaluate("igAdd('num')"); await pg.wait_for_timeout(100)
        n = await pg.evaluate("S.frames[0].ig.find(g => g.k === 'num')")
        ok('counter on 4 frames', await pg.evaluate("S.frames.every(f => f.ig.some(g => g.k === 'num'))"))
        ok('number format 12.345', await pg.evaluate("igFmt(12345)") == '12.345')
        await pg.evaluate("igAdd('bar')"); await pg.wait_for_timeout(100)
        bar = await pg.evaluate("S.frames[0].ig.find(g => g.k === 'bar')")
        a = await pg.evaluate(PX + f"([0, 0.05, {bar['x'] + 100}, {bar['y']}])")
        z = await pg.evaluate(PX + f"([3, 0.45, {bar['x'] + 100}, {bar['y']}])")
        ok('progress bar fills as the film plays', a != z and z[0] > 200 and z[1] < 120)
        # saved with the project
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(1200); await pg.reload()
        try: await pg.wait_for_function("window.S && S.frames && S.frames.length === 4 && S.frames[3].ig && S.frames[3].ig.length === 3", timeout=10000)
        except Exception: pass
        ok('kept after reload', await pg.evaluate("S.frames.length === 4 && S.frames[3].ig && S.frames[3].ig.length === 3"))
        ok('score kept', await pg.evaluate(SA) == '0-0,0-0,1-0,1-0')
        # Kho (Hình tab), Gỡ hiệu ứng, Tìm tính năng
        ok('Kho Hình tab lists the graphics', await pg.evaluate("libList('asset').then(L => L.filter(x => x.id.startsWith('ig:')).length)") == 6)
        ok('Gỡ hiệu ứng knows it', await pg.evaluate("FXC_KINDS.some(k => k[0] === 'ig')"))
        ok('find entry', await pg.evaluate("FEATURES.some(x => x.id === 'infog')"))
        await pg.evaluate("menuRun('ig')"); await pg.wait_for_timeout(300)
        ok('Menu → Chèn opens the Chữ tab', await pg.is_visible('#igRow'))
        await pg.screenshot(path='do_hoa_thong_tin.png')
        await b.close()
    print('ERR', fails + errs)

asyncio.run(main())
