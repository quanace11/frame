import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🌧 Hạt: tap a kind = particles on the "Áp cho" frames (one run, one seed), the picture depends only on film time (same pixels
# twice, moves over time), sliders change the whole run, undo, frame copy keeps it, 🧹 Gỡ hiệu ứng lists it, saved + reloaded, Tắt
srv = subprocess.Popen([sys.executable,'-m','http.server','9893'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# the particles alone of frame i at time tIn, as a hash + count of drawn pixels
PT = '''([i, tIn]) => { const c = makeCanvas(), x = c.getContext('2d', { willReadFrequently: true }); drawParticles(x, S.frames[i], i, tIn);
  const d = x.getImageData(0, 0, W, H).data; let n = 0, h = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 20) { n++; h = (h * 31 + k + d[k - 1]) | 0; } return [n, h]; }'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':820,'height':1180}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9893/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(7): await pg.click('#addBtn')
        await pg.evaluate("S.frames.forEach(f=>{ f.dur = 200; }); S.cur = 0; buildStrip(); updateFrameUI(); setTool('fx'); openTab('fx','look')")
        await pg.wait_for_timeout(300)
        check('5 tiles in the 🌈 tab', await pg.evaluate("document.querySelectorAll('#ptTiles [data-ptk]').length===5 && document.querySelector('#ptTiles').offsetParent!==null"))
        await pg.fill('#lkN', '6'); await pg.dispatch_event('#lkN', 'change')
        await pg.wait_for_timeout(600)
        await pg.click('[data-ptk="snow"]'); await pg.wait_for_timeout(200)
        check('snow on frames 1-6, one seed', await pg.evaluate("S.frames.slice(0,6).every(f=>f.pt && f.pt.k==='snow' && f.pt.seed===S.frames[0].pt.seed) && !S.frames[6].pt && !S.frames[7].pt"))
        check('tile marked on + status', await pg.evaluate("document.querySelector('[data-ptk=snow]').classList.contains('on') && /1–6/.test(document.querySelector('#ptStat').textContent)"))
        check('badge on the frame strip', await pg.evaluate("S.frames[0].el.querySelector('.ptb')!==null && !S.frames[7].el.querySelector('.ptb')"))
        a = await pg.evaluate(PT, [2, 0.05]); a2 = await pg.evaluate(PT, [2, 0.05]); c = await pg.evaluate(PT, [3, 0.05])
        print('pt', a, a2, c)
        check('particles are drawn', a[0] > 500)
        check('same time = same picture (seek = play = export)', a == a2)
        check('later frame = particles moved', a[1] != c[1])
        # the final frame picture has them (drawFrameFx path)
        n0 = await pg.evaluate("""(async()=>{ const f = S.frames[1]; await ensureLoaded(f); const bg = bgOf(f); if (bg) await ensureLoaded(bg); const base = makeCanvas(); drawFrameBase(base.getContext('2d'), f, bg);
          const c = makeCanvas(), x = c.getContext('2d', { willReadFrequently: true }); trSkip = true; drawFrameFx(x, 1, base, 0.2, 0); trSkip = false;
          const d = x.getImageData(0, 0, W, H).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 200 && d[k+1] > 200 && d[k+2] > 200) n++; return n; })()""")
        check('final picture (video) has the snow', n0 > 1000)
        # sliders change the whole run
        await pg.evaluate("document.querySelector('#ptN').value = '2'; document.querySelector('#ptN').dispatchEvent(new Event('input'))")
        await pg.evaluate("document.querySelector('#ptWind').value = '0.5'; document.querySelector('#ptWind').dispatchEvent(new Event('input'))")
        check('Nhiều / Gió change every frame of the run', await pg.evaluate("S.frames.slice(0,6).every(f=>f.pt.n===240 && f.pt.wind===0.5)"))
        await pg.wait_for_timeout(600)
        # change kind keeps the run, new seed; undo goes back to snow
        await pg.click('[data-ptk="rain"]'); await pg.wait_for_timeout(600)
        check('rain replaces snow', await pg.evaluate("S.frames.slice(0,6).every(f=>f.pt.k==='rain')"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo brings the snow back', await pg.evaluate("S.frames.slice(0,6).every(f=>f.pt && f.pt.k==='snow')"))
        # frame copy, 🧹 list
        check('frame copy keeps the particles', await pg.evaluate("(async()=>{ await ensureLoaded(S.frames[2]); return frameCopyOf(S.frames[2]).pt.seed===S.frames[2].pt.seed })()"))
        check('🧹 Gỡ hiệu ứng knows 🌧', await pg.evaluate("FXC_KINDS.some(k=>k[0]==='pt' && k[2](S.frames[0]))"))
        # save / reload
        await pg.evaluate("(async()=>{ await saveProject(); })()"); await pg.wait_for_timeout(1200)
        await pg.reload(); await pg.wait_for_timeout(1800)
        check('saved + reloaded', await pg.evaluate("S.frames.length===8 && S.frames.slice(0,6).every(f=>f.pt && f.pt.k==='snow' && f.pt.n===240) && !S.frames[6].pt"))
        b2 = await pg.evaluate(PT, [2, 0.05])
        check('same picture after reload (except the count change)', b2[0] > 500)
        await pg.evaluate("S.cur=2; updateFrameUI(); setTool('fx'); openTab('fx','look')"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='hat_edit.png')
        await pg.click('#ptOff'); await pg.wait_for_timeout(200)
        check('Tắt removes the whole run', await pg.evaluate("S.frames.every(f=>!f.pt)"))
        # 🎬 Cả cảnh
        await pg.click('#ptScene'); await pg.wait_for_timeout(200)
        check('🎬 Cả cảnh = every frame of the scene', await pg.evaluate("S.frames.every(f=>f.pt && f.pt.k===S.frames[0].pt.k && f.pt.seed===S.frames[0].pt.seed)"))
        print('ERR', errs); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
