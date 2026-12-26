import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 📤 Xuất thêm định dạng: the 🎬 Xuất video dialog has a Định dạng row (MP4 · GIF · Chuỗi PNG); GIF has size + fps and a size
# estimate; the GIF has the right number of pictures and total time; still pictures are merged; Huỷ stops without hanging;
# the main button follows the format and delivers a GIF / a ZIP of PNGs
srv = subprocess.Popen([sys.executable,'-m','http.server','9894'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# parse a GIF blob (window._gif): [width, height, pictures, total delay cs]
PARSE = '''async () => { const d = new Uint8Array(await window._gif.arrayBuffer()); const w = d[6] | d[7] << 8, h = d[8] | d[9] << 8; let n = 0, cs = 0;
  for (let k = 13; k < d.length - 7; k++) if (d[k] === 0x21 && d[k + 1] === 0xF9 && d[k + 2] === 4) { n++; cs += d[k + 4] | d[k + 5] << 8; k += 7; }
  return [w, h, n, cs, String.fromCharCode(...d.slice(0, 6))]; }'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9894/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(3): await pg.click('#addBtn')
        # 4 frames of 0.5 s, each a different dot; snow on frames 3-4 (moves every picture)
        await pg.evaluate("""(async()=>{ for (let i = 0; i < 4; i++) { const f = S.frames[i]; await ensureLoaded(f); const x = f.canvas.getContext('2d'); x.fillStyle = '#e33'; x.beginPath(); x.arc(200 + i * 150, 600, 80, 0, 7); x.fill(); f.ver++; f.dur = 500; }
          S.frames[2].pt = S.frames[3].pt = { k: 'snow', n: 120, sp: 1, wind: 0, seed: 5 }; S.cur = 0; buildStrip(); updateFrameUI();
          window._got = []; deliverFile = async (blob, name) => { window._got.push([name, blob.size]); window._gif = blob; }; })()""")
        # ---------- the dialog ----------
        await pg.evaluate("void exportVideoAsk()"); await pg.wait_for_timeout(300)
        check('format row in the export dialog', await pg.evaluate("document.querySelectorAll('[data-xff]').length===7 && document.querySelector('[data-xff=mp4]').classList.contains('on')"))
        check('GIF options hidden for MP4', await pg.evaluate("getComputedStyle(document.querySelector('#xfGifRow')).display==='none'"))
        await pg.click('[data-xff=gif]'); await pg.wait_for_timeout(100)
        check('GIF options show + button says Xuất GIF', await pg.evaluate("getComputedStyle(document.querySelector('#xfGifRow')).display!=='none' && document.querySelector('.ov .btns .btn.primary').textContent.includes('GIF')"))
        await pg.wait_for_function("/[KM]B/.test((document.querySelector('#xfEst')||{}).textContent||'')", timeout=8000)
        e12 = await pg.evaluate("document.querySelector('#xfEst').textContent")
        await pg.click('[data-xfw="720"]'); await pg.wait_for_timeout(100)
        await pg.wait_for_function(f"(document.querySelector('#xfEst')||{{}}).textContent && document.querySelector('#xfEst').textContent !== {e12!r} && /[KM]B/.test(document.querySelector('#xfEst').textContent)", timeout=8000)
        e720 = await pg.evaluate("document.querySelector('#xfEst').textContent")
        print('estimates', e12, '|', e720)
        check('estimate shows size and picture count (2 s × 12 = 24)', '24 ảnh' in e12 and '2.0 giây' in e12)
        def mb(t):
            v, u = t.split('≈ ')[1].split(' ')[:2]; return float(v) * (1000 if u == 'MB' else 1)
        check('720 estimate bigger than 480', mb(e720) > mb(e12))
        await pg.click('[data-xfw="480"]'); await pg.click('[data-xfr="10"]'); await pg.wait_for_timeout(100)
        check('options remembered', await pg.evaluate("S.xfOpt.fmt==='gif' && S.xfOpt.gw===480 && S.xfOpt.fps===10"))
        # main button → GIF delivered
        await pg.click('.ov .btns .btn.primary'); await pg.wait_for_function("window._got.length===1", timeout=30000)
        g = await pg.evaluate(PARSE); print('gif 10fps', g, await pg.evaluate("window._got"))
        check('GIF file, 480 wide', g[4] == 'GIF89a' and g[0] == 480 and g[1] == round(480 * 1920 / 1080) // 2 * 2 or g[0] == 480)
        check('total time = film time (2 s)', abs(g[3] - 200) <= 2)
        # frames 1-2 still (5 pictures each merged into 1), frames 3-4 snow moves (10 pictures)
        check('still frames merged, snow frames every picture', g[2] == 12)
        check('file name .gif', await pg.evaluate("window._got[0][0].endsWith('.gif')"))
        # fixed fps 15 and "Theo frame"
        await pg.evaluate("(async()=>{ window._gif = await xfGif(480, 15, false); })()"); await pg.wait_for_timeout(100)
        await pg.wait_for_function("window._gif && !exportBusy", timeout=30000)
        g15 = await pg.evaluate(PARSE); print('gif 15', g15)
        check('15 fps: 2 still + 15 snow pictures, 2 s', g15[2] == 17 and abs(g15[3] - 200) <= 2)
        await pg.evaluate("S.frames.forEach(f=>delete f.pt); window._gif=null; xfGif(320, 0, false).then(b=>window._gif=b)"); await pg.wait_for_function("window._gif && !exportBusy", timeout=30000)
        g0 = await pg.evaluate(PARSE); print('gif per frame', g0)
        check('Theo frame: 1 picture per frame, 0.5 s each', g0[2] == 4 and g0[3] == 200 and g0[0] == 320)
        check('old 🖼 Xuất GIF goes through the same encoder', await pg.evaluate("exportGif.toString().includes('xfGif')"))
        # ---------- Huỷ ----------
        await pg.evaluate("for (let i = 0; i < 4; i++) S.frames[i].pt = { k: 'rain', n: 160, sp: 1, wind: 0, seed: 9 }; window._r = 'run'; void xfGif(720, 30, false).then(b => window._r = b)")
        # tap Huỷ as soon as it shows: on a busy machine a short GIF could finish (and close the dialog) before a later tap
        await pg.wait_for_selector('#xfStop', timeout=5000)
        await pg.evaluate("document.getElementById('xfStop') && document.getElementById('xfStop').click()"); await pg.wait_for_function("window._r !== 'run'", timeout=15000)
        check('Huỷ returns nothing, closes the dialog, app free', await pg.evaluate("window._r === null && !document.querySelector('#xfProg') && !exportBusy && !document.querySelector('.ov')"))
        # ---------- PNG through the dialog ----------
        await pg.evaluate("window._got = []; void exportVideoAsk()"); await pg.wait_for_timeout(300)
        await pg.click('[data-xff=png]'); await pg.wait_for_timeout(100)
        check('PNG note + button', await pg.evaluate("document.querySelector('#xfNote').textContent.includes('PNG') && document.querySelector('.ov .btns .btn.primary').textContent.includes('PNG')"))
        await pg.click('.ov .btns .btn.primary'); await pg.wait_for_function("window._got.length===1", timeout=30000)
        check('ZIP of PNGs delivered', await pg.evaluate("window._got[0][0].endsWith('.zip') && window._got[0][1] > 1000"))
        # MP4 stays the default path
        await pg.evaluate("S.xfOpt = { ...S.xfOpt, fmt: 'mp4' }; window._vid = 0; exportVideo = () => { window._vid++; }; xfRun()")
        check('MP4 = normal video export', await pg.evaluate("window._vid===1"))
        print('ERR', errs); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
