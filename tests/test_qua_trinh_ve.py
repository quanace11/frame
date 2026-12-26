import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# ⏩ Video quá trình vẽ / time-lapse (ROADMAP 63, export/timelapse.js)
PORT = 9901
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
# one pixel step on the line layer: a filled square of colour c at (x, y)
STEP = """(async ([x, y, c]) => { const f = curFrame(); await ensureLoaded(f); const g = f.canvas.getContext('2d'), r = [x, y, 120, 120];
  const before = g.getImageData(...r); g.fillStyle = c; g.fillRect(...r); const after = g.getImageData(...r);
  pushEntry(pixEntry(f, r, before, after, false)); f.ver++; requestRender(); })"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        ok('off by default', await pg.evaluate("!S.tlRec"))
        await pg.evaluate(STEP + "([100, 100, '#e01010'])"); await pg.wait_for_timeout(1500)
        ok('off: nothing recorded', await pg.evaluate("tlIndex(curProjId).then(ix => ix.list.length)") == 0)
        # the switch in the dialog
        await pg.evaluate("void menuRun('tlapse')"); await pg.wait_for_selector('#tlOn')
        ok('dialog: no pictures yet text', 'Chưa ghi' in await pg.evaluate("document.getElementById('tlInfo').textContent"))
        await pg.click('#tlOn'); ok('switch turns recording on', await pg.evaluate("S.tlRec === true"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # 4 steps, slow enough → several pictures
        for k, c in enumerate(['#e01010', '#10a010', '#1040e0', '#e0a010']):
            await pg.evaluate(STEP + f"([{100 + k * 150}, {300 + k * 100}, '{c}'])"); await pg.wait_for_timeout(1400)
        n = await pg.evaluate("tlIndex(curProjId).then(ix => ix.list.length)"); print('pictures', n)
        ok('pictures recorded while drawing', n >= 3)
        # quick strokes → throttled, not one picture per step
        for k in range(10): await pg.evaluate(STEP + f"([{50 + k * 20}, 1200, '#333333'])")
        await pg.wait_for_timeout(1600)
        n2 = await pg.evaluate("tlIndex(curProjId).then(ix => ix.list.length)")
        ok('fast steps: 1 picture, not 10', n2 - n == 1)
        # the last picture shows the 4 squares (small JPEG)
        r = await pg.evaluate("""(async()=>{ const ix = await tlIndex(curProjId), img = await tlImg(curProjId, ix.list[ix.list.length - 1]); const c = makeCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0);
          const k = img.width / W, px = (x, y) => [...g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data].slice(0, 3); return [img.width, px(160, 160), px(610, 660)]; })()""")
        print(r)
        ok('picture is small (360 wide)', r[0] == 360)
        ok('picture shows the drawing', r[1][0] > 180 and r[1][1] < 80 and r[2][0] > 180 and r[2][1] > 120 and r[2][2] < 80)
        # thinning keeps first + last
        r = await pg.evaluate("""(async()=>{ const pid = curProjId, ix = await tlIndex(pid), first = ix.list[0];
            for (let k = 0; k < 905; k++) { ix.seq++; ix.list.push(ix.seq); ix.bytes[ix.seq] = 10; } await idbPut(tlKey(pid), ix); await tlCapture();
            const j = await tlIndex(pid); return [j.list.length, j.list[0] === first, j.list[j.list.length - 1] === j.seq]; })()""")
        ok('over the limit: every 2nd dropped, first + last kept', r[0] <= 460 and r[1] and r[2])
        # export (WebCodecs) — 15 s + 2 s hold at 30 fps
        await pg.evaluate("window._got = []; deliverFile = async (blob, name) => { window._got.push([name, blob.size, blob.type]); window._blob = blob; }; 0;")
        await pg.evaluate("void menuRun('tlapse')"); await pg.wait_for_selector('#tlOn')
        ok('dialog shows count + size', 'ảnh' in await pg.evaluate("document.getElementById('tlInfo').textContent"))
        await pg.click('[data-tls="15"]')
        await pg.click('.dlg .btns >> text=⬇ Xuất video')
        await pg.wait_for_function("window._got.length > 0", timeout=60000)
        got = await pg.evaluate("window._got[0]"); print(got)
        ok('video file delivered', got[0].startswith('qua-trinh-ve.') and got[1] > 2000)
        if got[0].endswith('.mp4'):
            dur = await pg.evaluate("""(async()=>{ const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(window._blob); await new Promise(r => { v.onloadedmetadata = r; v.onerror = r; }); return v.duration; })()""")
            print('duration', dur)
            ok('length = 15 s (incl. 2 s hold)', abs(dur - 15) < 0.3)
        # 🗑 clear
        await pg.evaluate("void menuRun('tlapse')"); await pg.wait_for_selector('#tlDel')
        await pg.click('#tlDel'); await pg.click('.dlg .btns >> text=🗑 Xoá'); await pg.wait_for_timeout(500)
        ok('cleared', await pg.evaluate("tlIndex(curProjId).then(ix => ix.list.length)") == 0)
        await pg.keyboard.press('Escape')
        await pg.click('#menuBtn'); await pg.wait_for_selector('#sTlRec', state='attached')
        ok('settings switch shows state', await pg.evaluate("document.getElementById('sTlRec').checked === true"))
        await pg.keyboard.press('Escape')
        ok('find entry', await pg.evaluate("FEATURES.some(x => x.id === 'tlapse')"))
        await b.close()
    print('ERR', fails + errs)

asyncio.run(main())
