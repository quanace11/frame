import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🔢 Đếm số: the number in a text runs up from 0 to itself over the run of frames holding the text (goal tally),
# keeps the thousands separator, is at rest while editing, set from the #txCnt select on the whole run, undoable
srv = subprocess.Popen(['python3', '-m', 'http.server', '9811'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 820, 'height': 1180}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9811/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(3): await pg.click('#addBtn')
        await pg.evaluate("""S.frames.forEach((f, i) => { f.dur = 500; f.texts = [{ id: 'g', str: '1.000 GOALS', x: 540, y: 900, size: 120, color: '#ffe14d', style: 'comic', rot: 0 }]; });
          S.cur = 0; buildStrip(); updateFrameUI(); setTool('fx'); openTab('fx', 'text'); fxSel = 'g'; fxSyncBar();""")
        await pg.evaluate("scheduleSave()"); await pg.wait_for_timeout(600); await pg.evaluate("histFlush()")
        check('select filled + enabled', await pg.evaluate("$('#txCnt').options.length > 3 && !$('#txCnt').disabled"))
        await pg.select_option('#txCnt', '1'); await pg.wait_for_timeout(600)
        check('set on the whole run', await pg.evaluate("S.frames.every(f => f.texts[0].cnt === 1)"))
        r = await pg.evaluate("""[0, 0.3, 0.6, 1.2, 1.9].map(t => { const T = frameStartTimes(); const i = T.findIndex((v, k) => t < T[k + 1]); const A = txAnim(S.frames[i].texts[0], i, t - T[i]); return [A.num, txNumStr(S.frames[i].texts[0], A.num)]; })""")
        print(r)
        check('starts at 0', r[0][0] == 0 and r[0][1] == '0 GOALS')
        check('runs up', 0 < r[1][0] < r[2][0] < 1000)
        check('ends on the number with separator', r[3][1] == '1.000 GOALS' and r[4][1] == '1.000 GOALS')
        check('mid value keeps separator', '.' in r[2][1] or r[2][0] < 1000)
        # the picture actually changes (start shows a short "0", end the full "1.000")
        w = await pg.evaluate("""[0.01, 1.5].map(t => { const T = frameStartTimes(); const i = T.findIndex((v, k) => t < T[k + 1]); const c = makeCanvas(), x = c.getContext('2d', { willReadFrequently: true });
            fxBoxes.clear(); drawTexts(x, S.frames[i], null, i, t - T[i]); return fxBoxes.get('g').w; })""")
        check('box grows as the number grows', w[0] < w[1])
        check('editing view at rest', await pg.evaluate("txAnim({ id: 'g', str: '5 GOALS' }, 0, 0).num === undefined"))
        await pg.evaluate("histFlush()"); await pg.wait_for_timeout(500)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo removes the count', await pg.evaluate("S.frames.every(f => f.texts[0] && !f.texts[0].cnt)"))
        await pg.evaluate("S.frames.forEach(f => f.texts[0].str = 'GOAL!'); fxSyncBar()")
        check('no number = disabled', await pg.evaluate("$('#txCnt').disabled"))
        print('ERR', errs); await b.close()
asyncio.run(main())
