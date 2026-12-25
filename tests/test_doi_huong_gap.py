import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9833'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# ⇄ Đổi hướng gập: a bent knee of the code-drawn player flips to the other side of the hip→foot line, the foot stays put,
# one undo step brings the old bend back; a straight arm gets a bend first; nothing selected = a hint, no error.
JS = """(() => { const f=curFrame(), sh=ppByRole('shinL'), th=ppByRole('legL'), M=ppMats(ppPoseFor(f)), tip=ppTipOf(sh);
  const H=mApply(M[sh.id], tip.x, tip.y), S0=mApply(M[th.id], th.px, th.py), E=mApply(M[sh.id], sh.px, sh.py);
  return {H, cross: (E.x-S0.x)*(H.y-E.y)-(E.y-S0.y)*(H.x-E.x)}; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9833/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("kitAdd({})"); await pg.wait_for_timeout(500)
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        # nothing selected → hint only
        await pg.evaluate("ppSel = null; document.getElementById('ppBendFlip').click()")
        # bend the left knee a little, then flip it
        await pg.evaluate("(()=>{ const f=curFrame(), sh=ppByRole('shinL'); ppQ(f, sh.id).r = 35; ppSel = sh.id; })()")
        a = await pg.evaluate(JS)
        await pg.evaluate("document.getElementById('ppBendFlip').click()"); await pg.wait_for_timeout(200)
        c = await pg.evaluate(JS)
        print('before', a, 'after', c)
        if a['cross'] * c['cross'] >= 0: errs.append('the knee did not flip side: %s -> %s' % (a['cross'], c['cross']))
        if abs(a['H']['x'] - c['H']['x']) > 2 or abs(a['H']['y'] - c['H']['y']) > 2: errs.append('the foot moved: %s -> %s' % (a['H'], c['H']))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        u = await pg.evaluate(JS)
        if u['cross'] * a['cross'] <= 0: errs.append('undo did not bring the old bend back')
        # straight arm (selected by its upper piece) gets a bend
        r = await pg.evaluate("""(()=>{ const f=curFrame(), fo=ppByRole('foreR'), ar=ppByRole('armR'); ppQ(f, fo.id).r = 0; ppQ(f, ar.id).r = 0; ppSel = ar.id; const r0 = ppQ(f, fo.id).r || 0;
            document.getElementById('ppBendFlip').click(); return [r0, ppQ(f, fo.id).r || 0]; })()""")
        print('straight arm', r)
        if abs(r[1] - r[0]) < 3: errs.append('a straight arm should get a bend: %s' % r)
        await pg.screenshot(path='doi_huong_gap.png')
        print('ERR', errs); await b.close()
asyncio.run(main())
