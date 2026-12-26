import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9957'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🎥 Độ sâu layer (z-depth.js)
# - camera zoom/pan: far layer moves less on screen, near layer more; Giữa = as before
# - Thuộc tính row sets p.zd, undo, reload keeps it (and 😌 alive)
# - 👀 dialog: 5 columns, drag a card to another column, ◀ ▶ buttons
SHOT = """((lv) => { const A = ppPart(_A); if (lv) A.zd = lv; else delete A.zd; const f = curFrame(), base = document.createElement('canvas'); base.width = W; base.height = H;
  drawFrameBase(base.getContext('2d'), f, null, true); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  drawFrameFx0(x, S.cur, base, 0, 0, null, ppLiveOver(S.cur, 0, false)); const d = x.getImageData(0, 0, W, H).data; let n = 0, sx = 0, sy = 0;
  for (let k = 0, i = 0; k < d.length; k += 4, i++) if (d[k] < 230 || d[k + 1] < 230 || d[k + 2] < 230) { n++; sx += i % W; sy += Math.floor(i / W); }
  return n ? {n, x: sx / n, y: sy / n} : {n}; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9957/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("""(async()=>{ await kitAdd({}); const A = ppRoots()[0]; await kitAdd({}); const B = ppRoots().find(r => r.id !== A.id);
          window._A = A.id; window._B = B.id; setTool('puppet'); ppSel = A.id; requestRender(); })()"""); await pg.wait_for_timeout(600)
        # no camera = no change whatever the depth
        z = await pg.evaluate("""(() => { const m = zdMat({z: 1, x: W / 2, y: H / 2}, 2); return {mid: zdMat({z: 2, x: 0, y: 0}, 0), id: m.map(v => Math.round(v * 1000) / 1000)}; })()""")
        print('mat', z)
        if z['mid'] is not None or z['id'] != [1, 0, 0, 1, 0, 0]: errs.append('Giữa / no camera should not change anything: %s' % z)
        # camera: zoom 1.4 looking at the upper left → the character slides right/down on screen; far less, near more
        r = await pg.evaluate("""(() => { const f = curFrame(); ppPart(_B).lh = 1; const sh = %s;
          const none = sh(0); f.cam = {z: 1.4, x: W * 0.4, y: H * 0.42, tr: 'cut'}; const mid = sh(0), far = sh(2), near = sh(-1); delete ppPart(_A).zd; ppPart(_B).lh = null;
          const d = o => Math.hypot(o.x - none.x, o.y - none.y); return {none, mid, far, near, dm: d(mid), df: d(far), dn: d(near)}; })()""" % SHOT)
        print('shift', r['dm'], r['df'], r['dn'])
        if not (r['df'] < r['dm'] * 0.85 < r['dn'] * 0.85): errs.append('far should move less, near more: %s' % r)
        if not (r['far']['n'] < r['mid']['n'] < r['near']['n']): errs.append('far should look smaller, near bigger: %s' % r)
        # Thuộc tính row
        ok = await pg.evaluate("""(() => { ppSel = _A; const g = propsFor(sdSel()).find(g => g.id === 'layer'); const row = g && g.rows.find(r => r.k === 'zd'); if (!row) return 'no row'; row.set('1'); return ppPart(_A).zd; })()""")
        if ok != 1: errs.append('Thuộc tính row should set zd=1: %s' % ok)
        await pg.wait_for_timeout(700)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        if await pg.evaluate("ppPart(_A).zd"): errs.append('undo should clear zd')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(400)
        if await pg.evaluate("ppPart(_A).zd") != 1: errs.append('redo should bring zd back')
        # 👀 dialog
        await pg.evaluate("(zdDialog(), 0)"); await pg.wait_for_timeout(900)
        n = await pg.evaluate("[document.querySelectorAll('#zdCols .zdCol').length, document.querySelectorAll('#zdCols .zdCard').length]")
        if n != [5, 2]: errs.append('dialog should show 5 columns, 2 cards: %s' % n)
        await pg.screenshot(path='do_sau_layer.png')
        cb = await pg.locator('#zdCols [data-zdr="%s"] img' % await pg.evaluate("_B")).bounding_box()
        tb = await pg.locator('#zdCols [data-zdc="-2"]').bounding_box()
        await pg.mouse.move(cb['x'] + 20, cb['y'] + 20); await pg.mouse.down(); await pg.mouse.move(cb['x'] + 60, cb['y'] + 25, steps=4)
        await pg.mouse.move(tb['x'] + tb['width'] / 2, tb['y'] + 60, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(400)
        if await pg.evaluate("ppPart(_B).zd") != -2: errs.append('drag to Rất gần should set zd=-2: %s' % await pg.evaluate("ppPart(_B).zd"))
        await pg.click('#zdCols [data-zdr="%s"] [data-zdm="1"]' % await pg.evaluate("_A")); await pg.wait_for_timeout(300)
        if await pg.evaluate("ppPart(_A).zd") != 2: errs.append('▶ should move A one step further: %s' % await pg.evaluate("ppPart(_A).zd"))
        await pg.screenshot(path='do_sau_layer_2.png')
        await pg.click('.dlg .btns >> text=✓ Xong'); await pg.wait_for_timeout(300)
        # reload keeps depth (and 😌 alive, saved through ppPartMeta too)
        await pg.evaluate("alSet(ppPart(_A), {b: 0, br: 1, sw: 1, lv: 2, seed: 5, a: null, b2: null})"); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{ await saveNow(); await openProject(curProjId); })()"); await pg.wait_for_timeout(1500)
        rl = await pg.evaluate("[ppPart(_A) && ppPart(_A).zd, ppPart(_B) && ppPart(_B).zd, !!(ppPart(_A) && ppPart(_A).alive)]")
        print('reload', rl)
        if rl != [2, -2, True]: errs.append('reload lost depth/alive: %s' % rl)
        print('ERR', errs)
        await b.close()
asyncio.run(main())
