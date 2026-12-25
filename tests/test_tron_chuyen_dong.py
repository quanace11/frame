import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9907'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🔀 Trộn chuyển động (motion-lib.js, Võ Lâm B2): chồng 1 chuyển động lên 1 phần cơ thể của các frame có sẵn
# (vd. vẫy tay trong lúc đi bộ): chân giữ nguyên, tay đổi, thời lượng frame giữ, thiếu frame thì thêm; 1 bước undo
fails = []
def check(name, ok, extra=''):
    print(('OK  ' if ok else 'FAIL') + ' ' + name, extra if not ok else '')
    if not ok: fails.append(name)
ABS = "(i => ppCurAbs(S.frames[i], ppSelChar()))"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9907/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{setTool('puppet'); await kitAdd(); })()"); await pg.wait_for_timeout(900)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("(()=>{ const r = ppRoots()[0]; ppSel = r.id; ppSyncBar(); return 0; })()")
        # a walk first
        await pg.evaluate("(async()=>{ MX.part = 'all'; await mxUse('p:walk'); stopPlay(); })()"); await pg.wait_for_timeout(800)
        n0 = await pg.evaluate("S.frames.length"); check('walk made frames', n0 >= 8, n0)
        legs0 = await pg.evaluate("S.frames.map((f, i) => %s(i).legL)" % ABS)
        arms0 = await pg.evaluate("S.frames.map((f, i) => %s(i).foreR)" % ABS)
        durs0 = await pg.evaluate("S.frames.map(f => f.dur)")
        # dialog has the 🔀 row
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(200)
        await pg.evaluate("$('#mxBtn').click()"); await pg.wait_for_timeout(300)
        check('🔀 Trộn row with 5 choices', await pg.evaluate("document.querySelectorAll('[data-mxp]').length === 5"))
        await pg.click('[data-mxg="base"]'); await pg.click('[data-mxid="g:hello"]'); await pg.click('[data-mxp="arms"]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='tron_chuyen_dong.png')
        await pg.click('.dlg .btns >> text=✓ Dùng'); await pg.wait_for_timeout(1500)
        await pg.evaluate("playing && stopPlay()"); await pg.wait_for_timeout(300)
        n1 = await pg.evaluate("S.frames.length")
        hello = await pg.evaluate("GESTURES.hello[1].reduce((s, k) => s + (k.n || 0) + (k.hold || 0), 0)")
        check('only the missing frames were added', n1 == max(n0, 1 + hello), (n0, n1, hello))
        legs1 = await pg.evaluate("S.frames.map((f, i) => %s(i).legL)" % ABS)
        check('legs keep walking', all(abs(a - b) < 1 for a, b in zip(legs0[:n0], legs1[:n0])), (legs0, legs1))
        arms1 = await pg.evaluate("S.frames.map((f, i) => %s(i).foreR)" % ABS)
        check('arms wave (right forearm goes up)', min(arms1[1:n0]) < min(arms0) - 60, (arms0, arms1))
        check("frame timing kept", (await pg.evaluate("S.frames.map(f => f.dur)"))[:n0] == durs0)
        check('layer is a keyframe on the mixed frames', await pg.evaluate("S.frames.slice(1, %d).every(f => ppLayerKey(f, ppSelChar()))" % n0))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(600)
        check('one undo restores', await pg.evaluate("S.frames.length") == n0 and await pg.evaluate("S.frames.map((f, i) => %s(i).foreR)" % ABS) == arms0)
        # Cả người still inserts new frames
        await pg.evaluate("(async()=>{ selectFrame(0); MX.part = 'all'; await mxUse('g:nodyes'); stopPlay(); })()"); await pg.wait_for_timeout(800)
        check('Cả người inserts frames', await pg.evaluate("S.frames.length") > n0)
        print('ERR', errs)
        await b.close()
        if errs: fails.append('page errors')
asyncio.run(main())
if fails: print('FAILED', fails); sys.exit(1)
