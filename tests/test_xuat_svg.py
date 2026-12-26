import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9930'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🔷 Xuất SVG: vector strokes become real <path>s through a recording fake canvas (svRec + drawVec): curves, closed fills,
# holes (evenodd), gradients, opacity, variable width; optional PNG of the rest; 1 frame = .svg, several = ZIP; the SVG
# renders like the frame (pixel compare).
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9930/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        # strokes: smooth open line, closed shape with gradient, square with a hole, half-opaque, variable width
        await pg.evaluate("""(() => { const f = curFrame();
          f.vec = [
            { id: newId(), c: '#ff0000', w: 8, pts: [{x: 50, y: 100}, {x: 150, y: 60}, {x: 250, y: 140}, {x: 350, y: 90}] },
            { id: newId(), c: '#000000', w: 3, cl: 1, fill: { g: 'lin', stops: [[0, '#00ff00'], [1, '#0000ff']], x0: 0, y0: 0, x1: 1, y1: 0 }, pts: [{x: 60, y: 250}, {x: 300, y: 230}, {x: 320, y: 420}, {x: 80, y: 440}] },
            { id: newId(), c: '#000000', w: 0, cl: 1, pk: 1, fill: '#ff8800', hs: [4], pts: [{x: 100, y: 500}, {x: 400, y: 500}, {x: 400, y: 800}, {x: 100, y: 800}, {x: 200, y: 600}, {x: 300, y: 600}, {x: 300, y: 700}, {x: 200, y: 700}] },
            { id: newId(), c: '#0000ff', w: 20, a: 0.5, pts: [{x: 450, y: 100}, {x: 500, y: 700}] },
            { id: newId(), c: '#880088', w: 16, wp: [0.2, 1, 0.2], pts: [{x: 450, y: 900}, {x: 550, y: 950}, {x: 650, y: 900}] },
          ]; render(); })()""")
        svg = await pg.evaluate("svFrame(S.cur, { bg: 'none' })")
        open(os.path.join(OUT, 'xuat_svg.svg'), 'w').write(svg)
        check('one path per stroke part (fills + outlines)', svg.count('<path ') == 6, svg.count('<path '))
        check('curves are Bézier commands, not points', 'C' in svg.split('<path d="')[1].split('"')[0])
        check('gradient kept as a linearGradient', '<linearGradient' in svg and 'url(#g1)' in svg and '#00ff00' in svg)
        check('hole kept with evenodd', 'fill-rule="evenodd"' in svg and svg.count('Z') >= 2)
        check('stroke opacity kept', 'opacity="0.5"' in svg)
        check('no picture when only vector', '<image' not in svg)
        # the SVG drawn by the browser matches drawVec on a canvas
        diff = await pg.evaluate("""(async s => { const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); await img.decode();
          const a = makeCanvas(W, H), b = makeCanvas(W, H); a.getContext('2d').drawImage(img, 0, 0); drawVec(b.getContext('2d'), curFrame().vec);
          const da = a.getContext('2d').getImageData(0, 0, W, H).data, db = b.getContext('2d').getImageData(0, 0, W, H).data; let bad = 0, ink = 0;
          for (let i = 0; i < da.length; i += 4) { if (db[i + 3] > 30) ink++; if (Math.abs(da[i + 3] - db[i + 3]) > 90 || (db[i + 3] > 200 && Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 120)) bad++; }
          return [bad, ink]; })(%r)""" % svg)
        check('SVG looks like the frame (pixel compare)', diff[1] > 5000 and diff[0] < diff[1] * 0.03, diff)
        # with the rest of the frame as a picture
        await pg.evaluate("(() => { const f = curFrame(); const x = f.canvas.getContext('2d'); x.fillStyle = '#123456'; x.fillRect(600, 50, 100, 100); })()")
        svg2 = await pg.evaluate("svFrame(S.cur, { bg: 'img' })")
        check('🖼 Kèm hình vẽ embeds a PNG under the strokes', '<image' in svg2 and 'data:image/png' in svg2 and svg2.index('<image') < svg2.index('<path'))
        # export dialog: format chip, option row, one frame = .svg, two frames = ZIP
        await pg.evaluate("exportVideoAsk(); 0"); await pg.wait_for_timeout(800)
        await pg.click('[data-xff=svg]'); await pg.wait_for_timeout(200)
        check('SVG chip + option row + button label', await pg.evaluate("document.querySelector('#svRow').style.display === 'flex' && /SVG/.test(document.querySelector('.ov:last-child .btns .btn.primary').textContent)"))
        await pg.click('[data-svbg=none]'); await pg.click('[data-xff=mp4]'); await pg.wait_for_timeout(100)
        check('option row hidden for MP4', await pg.evaluate("document.querySelector('#svRow').style.display === 'none' && S.xfOpt.svBg === 'none'"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("window.__got = []; deliverFile = async (b, n) => { window.__got.push([n, b.size, b.type]); }; 0")
        r1 = await pg.evaluate("(async () => { const r = await svExport(); return [window.__got[0], r.files.length]; })()")
        check('one frame → one .svg file', r1[0][0].endswith('.svg') and r1[0][2] == 'image/svg+xml' and r1[1] == 1, r1)
        await pg.evaluate("addFrame()"); await pg.wait_for_timeout(300)
        r2 = await pg.evaluate("(async () => { window.__got = []; const r = await svExport(); return [window.__got[0][0], r.files.map(f => f.name)]; })()")
        check('two frames → ZIP of frame_000N.svg', r2[0].endswith('.zip') and r2[1] == ['frame_0001.svg', 'frame_0002.svg'], r2)
        check('find entry', await pg.evaluate("fdSearch('svg').some(f => f.id === 'svgout')"))
        print('FAILS', fails)
        print('ERR', errs if not fails else errs + fails); await b.close()
asyncio.run(main()); srv.kill()
