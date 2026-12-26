import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🎬 Xuất video đúng hình: mỗi hình trong MP4 lấy đúng frame của dòng thời gian, kể cả hình rơi đúng vào chỗ cắt cảnh
PORT = 10021
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
# ghi lại (giờ, số frame) mà bản xuất vẽ ở từng hình
RUN = """async span => { const log = [], d = drawFrameFx; drawFrameFx = function (x, i, b, t, ...r) { log.push([t, i]); return d.call(this, x, i, b, t, ...r); }; XS = span;
  try { const b = await exportVideoFast(() => {}, () => false); return { ok: !!b, log }; } finally { drawFrameFx = d; XS = null; } }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(29): await pg.evaluate("addFrame()")
        await pg.evaluate("() => { S.xfOpt = { ...(S.xfOpt || {}), vfps: 30 }; S.frames.forEach(f => { f.dur = 100; }); updateFrameUI(); }")
        ok('frame starts are exact (0.3, 1.4, 2.7 s)', await pg.evaluate("(() => { const T = frameStartTimes(); return T.every((v, k) => v === k / 10); })()"))
        # cả phim: 30 frame x 0,1 s ở 30 hình/giây = mỗi frame đúng 3 hình
        r = await pg.evaluate(RUN, None); ok('exported', r['ok'] and len(r['log']) == 90)
        bad = [(n, i) for n, (t, i) in enumerate(r['log']) if i != n // 3]; print('wrong pictures', bad); ok('every picture shows its own frame', not bad)
        ok('never before the start of its frame', all(t >= i / 10 for t, i in r['log']))
        # một đoạn, bắt đầu ở giây lẻ
        r = await pg.evaluate(RUN, {'a': 3, 'b': 19}); bad = [(n, i) for n, (t, i) in enumerate(r['log']) if i != 3 + n // 3]; print('wrong pictures in a range', bad, len(r['log'])); ok('a range too', r['ok'] and not bad and len(r['log']) == 51)
        print('ERR', errs + fails); await b.close()
        sys.exit(1 if errs or fails else 0)
asyncio.run(main())
