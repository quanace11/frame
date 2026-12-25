import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9937'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🫥 Video trong suốt: format `webma` records a WebM (MediaRecorder VP9/VP8) without the background layer, white paper or
# film colour; the decoded file is see-through where only the background was and opaque on the drawing.
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

DECODE = """async (pts) => { const r = window.__xa; const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(r.blob);
  await new Promise(res => { v.onloadeddata = res; setTimeout(res, 4000); }); v.currentTime = 0.2; await new Promise(res => { v.onseeked = res; setTimeout(res, 2000); });
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const x = c.getContext('2d'); x.drawImage(v, 0, 0);
  const sx = v.videoWidth / W, sy = v.videoHeight / H;
  return { w: v.videoWidth, h: v.videoHeight, px: pts.map(([a, b]) => Array.from(x.getImageData(Math.round(a * sx), Math.round(b * sy), 1, 1).data)) }; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9937/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        # red background layer + film colour, a thick black vector stroke in the middle, 0.6 s film
        await pg.evaluate("""(async () => { const f = curFrame(); f.dur = 600; const bg = bgOf(f); await ensureLoaded(bg);
          const bx = bg.canvas.getContext('2d'); bx.fillStyle = '#ff0000'; bx.fillRect(0, 0, W, H); bg.ver = (bg.ver || 0) + 1;
          f.vec = [{ id: newId(), c: '#000000', w: 120, pts: [{ x: W * 0.3, y: H / 2 }, { x: W * 0.7, y: H / 2 }] }]; render(); })()""")
        # the format is offered in the export dialog with its note
        await pg.evaluate("exportVideoAsk(); 0"); await pg.wait_for_timeout(500)
        check('format chip in the export dialog', await pg.evaluate("!!document.querySelector('[data-xff=webma]')"))
        await pg.click('[data-xff=webma]'); await pg.wait_for_timeout(200)
        check('note says no background', await pg.evaluate("document.body.textContent.includes('KHÔNG có nền')"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        check('find entry', await pg.evaluate("fdSearch('video trong suot').some(e => e.id === 'webma')"))
        await pg.evaluate("(async () => { window.__xa = await xaExport(false); })(); 0")
        for _ in range(60):
            await pg.wait_for_timeout(500)
            if await pg.evaluate("!!window.__xa"): break
        r = await pg.evaluate("window.__xa && { alpha: window.__xa.alpha, size: window.__xa.blob.size, type: window.__xa.blob.type, XA }")
        print('result', r)
        check('webm recorded with alpha, flag reset', bool(r) and r['alpha'] and r['size'] > 1000 and 'webm' in r['type'] and r['XA'] is False)
        if r:
            W, H = await pg.evaluate("[W, H]")
            d = await pg.evaluate(DECODE, [[20, 20], [W / 2, H / 2], [W - 20, H - 20]])
            print('decoded', d)
            px = d['px']
            check('corners see-through (no red background, no white paper)', px[0][3] < 40 and px[2][3] < 40)
            check('drawing opaque and dark', px[1][3] > 200 and max(px[1][:3]) < 80)
        # normal MP4/WebM export still paints the background (XA off): drawFrameBase gives red at the corner
        rgb = await pg.evaluate("""(() => { const c = makeCanvas(), x = c.getContext('2d'); const f = curFrame(); drawFrameBase(x, f, bgOf(f), false); return Array.from(x.getImageData(5, 5, 1, 1).data); })()""")
        check('normal frame keeps the background', rgb[0] > 200 and rgb[1] < 40 and rgb[3] == 255, rgb)
        # a device that loses alpha gets a warning instead of a wrong file
        await pg.evaluate("window.__xa = null; xaHasAlpha = async () => false; (async () => { window.__xa = await xaExport(false); })(); 0")
        for _ in range(60):
            await pg.wait_for_timeout(500)
            if await pg.evaluate("document.body.textContent.includes('làm mất nền trong suốt')"): break
        check('warns when alpha is lost', await pg.evaluate("document.body.textContent.includes('làm mất nền trong suốt')"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        print('ERR', errs if not fails else errs + fails); await b.close()

asyncio.run(main())
