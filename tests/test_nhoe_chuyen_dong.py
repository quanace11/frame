import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9953'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 💨 Nhoè chuyển động khi xuất (motion-blur.js)
# - a player moving fast between 2 keyframes (🌊 smooth on): the blurred frame differs from the sharp one, the still corner does not
# - nothing moves: blur = sharp
# - 🎬 Xuất video dialog: row + level chips + 👁 Xem thử, options kept in localStorage, row hidden for GIF
# - ⚡ Xuất nhanh goes through mbDrawFx when on (n draws per video frame)
DIFF = """(i => { f = S.frames[i], bg = bgOf(f), T = frameStartTimes(), live = ppSmoothOn();
  const base = makeCanvas(), bx = base.getContext('2d'); drawFrameBase(bx, f, bg, live);
  const tIn = (T[i + 1] - T[i]) - 0.02, a = makeCanvas(W, H), b = makeCanvas(W, H);
  drawFrameFx(a.getContext('2d'), i, base, T[i] + tIn, tIn, null, live ? ppLiveOver(i, tIn, false) : null);
  mbDrawFx(b.getContext('2d'), i, base, T[i] + tIn, tIn, T, live);
  const A = a.getContext('2d').getImageData(0, 0, W, H).data, B = b.getContext('2d').getImageData(0, 0, W, H).data;
  let n = 0, corner = 0; for (let k = 0; k < A.length; k += 4) { const d = Math.abs(A[k]-B[k]) + Math.abs(A[k+1]-B[k+1]) + Math.abs(A[k+2]-B[k+2]); if (d > 12) { n++; const p = k / 4, x = p % W, y = (p / W) | 0; if (x < 40 && y < 40) corner++; } }
  return {n, corner}; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9953/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{ await addFrame(); await addFrame(); await addFrame(); await selectFrame(0); kitAdd({}); S.ppSmooth = true; })()"); await pg.wait_for_timeout(500)
        # still: both frames the same pose → blur = sharp
        st = await pg.evaluate(DIFF, 1)
        print('still', st)
        if st['n'] > 50: errs.append('nothing moves but blur changed %d px' % st['n'])
        # the player walks 150 px right every frame (all keyframes, smooth move in between, like 🚶 Đi)
        await pg.evaluate("(()=>{ const rid = ppRoots()[0].id; S.frames.forEach((f, k) => { f.ppKey = true; const q = ppQ(f, rid); q.dx = (q.dx||0) + 150 * k; f.dur = 200; f.ver++; }); })()")
        mv = await pg.evaluate(DIFF, 1)
        print('moving', mv)
        if mv['n'] < 500: errs.append('fast move was not blurred: %s' % mv)
        if mv['corner'] > 0: errs.append('still corner got blurred: %s' % mv)
        # dialog
        await pg.evaluate("localStorage.removeItem('fs-mblur'); MB.on = false; MB.lv = 2; S.xfOpt = {...S.xfOpt, fmt: 'mp4'}")
        await pg.evaluate("void exportVideoAsk()"); await pg.wait_for_timeout(500)
        if not await pg.is_visible('#mbRow'): errs.append('no 💨 row in 🎬 Xuất video')
        if await pg.is_visible('#mbOpts'): errs.append('level chips shown while off')
        await pg.check('#mbOn'); await pg.wait_for_timeout(150)
        await pg.click('[data-mblv="3"]'); await pg.wait_for_timeout(150)
        ls = await pg.evaluate("JSON.parse(localStorage.getItem('fs-mblur')||'{}')")
        print('saved', ls)
        if not (ls.get('on') and ls.get('lv') == 3): errs.append('options not saved: %s' % ls)
        bx = await pg.eval_on_selector('#mbOn', 'e => { const r = e.closest("label").getBoundingClientRect(); return r.height; }')
        if bx < 42: errs.append('checkbox row too small %s' % bx)
        await pg.screenshot(path='nhoe_dialog.png')
        await pg.click('#mbPrev'); await pg.wait_for_timeout(900)
        shots = await pg.evaluate("document.querySelectorAll('#mbShots img').length")
        if shots != 2: errs.append('👁 Xem thử should show 2 pictures: %s' % shots)
        await pg.screenshot(path='nhoe_xem_thu.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('[data-xff="gif"]'); await pg.wait_for_timeout(300)
        if await pg.is_visible('#mbRow'): errs.append('💨 row should hide for GIF')
        await pg.click('[data-xff="mp4"]'); await pg.wait_for_timeout(300)
        if not await pg.is_visible('#mbRow'): errs.append('💨 row should come back for MP4')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # ⚡ export path
        r = await pg.evaluate("""(async()=>{ if (!window.VideoEncoder || !(await fastVideoCfg(W & ~1, H & ~1))) return {skip: true};
            let n = 0; const o = mbDrawFx; mbDrawFx = function(...a) { n++; return o.apply(this, a); };
            const out = await exportVideoFast(() => {}, () => false); mbDrawFx = o; return {n, ok: !!out}; })()""")
        print('fast export', r)
        if not r.get('skip') and (not r.get('ok') or r.get('n', 0) < 10): errs.append('⚡ export did not blur: %s' % r)
        print('ERR', errs)
        await b.close()
asyncio.run(main())
