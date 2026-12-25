import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 📷 Chụp hình vẽ trên giấy: find the sheet, straighten it (perspective), whiten the paper (shadow gone), then the usual Nhập ảnh
srv = subprocess.Popen([sys.executable,'-m','http.server','9986'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# a 900×700 photo: dark table, tilted A4-ish sheet (400×560 in sheet units), shadow on the left half, black square at sheet (100..200, 100..200)
MKPHOTO = """() => { const c = makeCanvas(900, 700), x = c.getContext('2d'); x.fillStyle = '#4a3b30'; x.fillRect(0, 0, 900, 700);
  const Q = [{x: 260, y: 90}, {x: 640, y: 120}, {x: 690, y: 640}, {x: 200, y: 610}], H = paperHomo(Q, 400, 560);
  const P = (u, v) => { const z = H[6] * u + H[7] * v + 1; return [(H[0] * u + H[1] * v + H[2]) / z, (H[3] * u + H[4] * v + H[5]) / z]; };
  const poly = pts => { x.beginPath(); pts.forEach(([u, v], i) => { const [a, b] = P(u, v); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); };
  poly([[0, 0], [400, 0], [400, 560], [0, 560]]); x.fillStyle = '#f2efe6'; x.fill();
  poly([[100, 100], [200, 100], [200, 200], [100, 200]]); x.fillStyle = '#111'; x.fill();
  x.save(); poly([[0, 0], [400, 0], [400, 560], [0, 560]]); x.clip(); const g = x.createLinearGradient(200, 0, 480, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 900, 700); x.restore(); window._Q = Q; return c; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9986/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        await pg.evaluate("window._ph = (%s)()" % MKPHOTO)
        d = await pg.evaluate("(()=>{ const q = paperDetect(_ph); return q.map((p,i)=>Math.hypot(p.x-_Q[i].x, p.y-_Q[i].y)); })()"); print('corner error px', d)
        check('the 4 corners of the sheet are found', max(d) < 14)
        r = await pg.evaluate("""(()=>{ const out = paperResult(_ph, _Q, 60), x = out.getContext('2d'), w = out.width, h = out.height;
          const L = (u, v) => { const d = x.getImageData(Math.round(u * w), Math.round(v * h), 1, 1).data; return (d[0] + d[1] + d[2]) / 3; };
          const raw = paperResult(_ph, _Q, 0), xr = raw.getContext('2d'); const Lr = (u, v) => { const d = xr.getImageData(Math.round(u * w), Math.round(v * h), 1, 1).data; return (d[0] + d[1] + d[2]) / 3; };
          return { w, h, ink: L(0.375, 0.268), shadow: L(0.1, 0.7), light: L(0.9, 0.7), rawShadow: Lr(0.1, 0.7), out1: L(0.2, 0.15), out2: L(0.55, 0.15) }; })()""")
        print('result', r)
        check('straightened to the sheet shape', abs(r["w"] / r["h"] - 400 / 560) < 0.15)
        check('ink lands in the right place', r['ink'] < 60 and r['out1'] > 200 and r['out2'] > 200)
        check('shadow was there before cleaning', r['rawShadow'] < 200)
        check('paper is white after cleaning, also in the shadow', r['shadow'] > 240 and r['light'] > 240)
        # the dialog: drag a corner, preview, continue into Nhập ảnh
        await pg.evaluate("void paperDialog(_ph)"); await pg.wait_for_timeout(500)
        cv = await pg.query_selector('#paCv'); bb = await cv.bounding_box()
        q0 = await pg.evaluate("_Q[0]"); sc = bb['width'] / 900
        await pg.mouse.move(bb['x'] + 260 * sc, bb['y'] + 90 * sc); await pg.mouse.down(); await pg.mouse.move(bb['x'] + 250 * sc, bb['y'] + 80 * sc, steps=4)
        await pg.screenshot(path='chup_giay_keo.png')
        await pg.mouse.up(); await pg.wait_for_timeout(100)
        await pg.click('[data-pav="out"]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='chup_giay.png')
        check('preview shows the straightened sheet', await pg.evaluate("document.getElementById('paCv').width < document.getElementById('paCv').height"))
        await pg.click('.dlg .btns >> text=Tiếp tục'); await pg.wait_for_timeout(1500)
        check('goes on into Nhập ảnh', await pg.evaluate("!!document.querySelector('.imp-tabs')"))
        # from Nhập ảnh: 📷 button opens the paper dialog with the same image
        await pg.click('#impPaper'); await pg.wait_for_timeout(600)
        check('Nhập ảnh button opens the paper dialog', await pg.evaluate("!!document.getElementById('paCv') && !document.querySelector('.imp-tabs')"))
        await pg.click('.dlg .btns >> text=Huỷ'); await pg.wait_for_timeout(200)
        check('menu + find entries', await pg.evaluate("FEATURES.some(f=>f.id==='paper') && MENU_GROUPS.some(g=>g[1].some(m=>m[0]==='paper'))"))
        # the menu entry opens a camera file picker
        async with pg.expect_file_chooser() as fc: await pg.evaluate("paperPick()")
        ch = await fc.value
        check('file picker asks for the camera', await pg.evaluate("document.getElementById('paperFile').getAttribute('capture')") == 'environment')
        await ch.set_files(os.path.join(OUT, 'chup_giay_keo.png')); await pg.wait_for_timeout(1200)
        check('picked photo opens the paper dialog', await pg.evaluate("!!document.getElementById('paCv')"))
        await b.close()
        print('ERR', errs)
asyncio.run(main())
