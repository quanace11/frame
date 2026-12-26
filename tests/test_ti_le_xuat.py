import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 📐 Một dự án, nhiều tỉ lệ + hàng đợi xuất (tính năng 23, export/aspect.js)
PORT = 9976
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
# width × height of the video track of an MP4 blob (tkhd box), null for WebM
DIMS = '''async (blob) => { const d = new Uint8Array(await blob.arrayBuffer()); let best = null;
  for (let k = 4; k < d.length - 90; k++) if (d[k] === 0x74 && d[k + 1] === 0x6b && d[k + 2] === 0x68 && d[k + 3] === 0x64) {
    const u = o => (d[o] << 24 | d[o + 1] << 16 | d[o + 2] << 8 | d[o + 3]) >>> 16, w = u(k + 80), h = u(k + 84); if (w) best = [w, h]; }
  return best; }'''

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        await pg.click('#addBtn')
        # top third red, bottom third blue, a text near the top (outside every centred crop)
        await pg.evaluate("""(async()=>{ for (const f of S.frames) { await ensureLoaded(f); const x = f.canvas.getContext('2d'); x.fillStyle = '#e00000'; x.fillRect(0, 0, W, H / 3); x.fillStyle = '#0000e0'; x.fillRect(0, H * 2 / 3, W, H / 3); f.ver++; f.dur = 300; }
          S.frames[0].texts = [{ id: 't1', str: 'XIN CHÀO', x: W / 2, y: 150, size: 90, color: '#fff' }];
          buildStrip(); updateFrameUI(); window._got = []; deliverFile = async (blob, name) => { window._got.push([name, blob.size]); }; })()""")
        ok('project is 9:16 1080×1920', await pg.evaluate("W===1080 && H===1920"))
        # ---------- sizes + crop box ----------
        dims = await pg.evaluate("({ a: xrDims('11'), b: xrDims('169'), c: xrDims('45'), s: xrDims(null), k: xrKeys() })")
        print('dims', dims)
        ok('1:1 = 1080×1080, 16:9 = 1920×1080, 4:5 = 1080×1350, Gốc = 1080×1920', dims['a'] == [1080, 1080] and dims['b'] == [1920, 1080] and dims['c'] == [1080, 1350] and dims['s'] == [1080, 1920])
        ok('9:16 is not offered again on a 9:16 project', dims['k'] == ['src', '45', '11', '169'])
        r = await pg.evaluate("xrCropRect('169', {x: .5, y: .5})")
        ok('16:9 crop = full width, centred', abs(r['w'] - 1080) < 1 and abs(r['h'] - 607.5) < 1 and abs(r['y'] - (1920 - 607.5) / 2) < 1)
        r = await pg.evaluate("xrCropRect('11', {x: .5, y: 0})")
        ok('crop box stays inside the frame', r['y'] == 0 and r['x'] == 0)
        # compose: crop at the top = all red, blur = original in the middle, soft dark sides
        px = await pg.evaluate("""(()=>{ const full = makeCanvas(W, H), fx = full.getContext('2d'); fx.fillStyle = '#e00000'; fx.fillRect(0, 0, W, H / 3); fx.fillStyle = '#00c000'; fx.fillRect(0, H / 3, W, H / 3); fx.fillStyle = '#0000e0'; fx.fillRect(0, H * 2 / 3, W, H / 3);
          const pick = (k, pts) => { const [w, h] = xrDims(k), c = makeCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); xrCompose(x, full, k); return pts.map(([a, b]) => Array.from(x.getImageData(a, b, 1, 1).data.slice(0, 3))); };
          S.xfOpt = { ...S.xfOpt, arMode: 'crop', arPos: { 11: { x: .5, y: 0 } } };
          const crop = pick('11', [[540, 20], [540, 600], [540, 700]]);
          S.xfOpt = { ...S.xfOpt, arMode: 'blur' };
          const blur = pick('169', [[960, 540], [100, 540], [1820, 540]]);
          S.xfOpt = { ...S.xfOpt, arMode: 'crop', arPos: {} };
          return { crop, blur }; })()""")
        print('compose', px)
        ok('✂ crop at the top keeps the top of the frame', all(c[0] > 200 and c[1] < 40 for c in px['crop'][:2]) and px['crop'][2][1] > 170 and px['crop'][2][0] < 40)
        m, l, rr = px['blur']
        ok('🌫 blur: middle = the frame itself (green)', m[1] > 170 and m[0] < 40)
        ok('🌫 blur: sides = darker blurred copy, not empty', 40 < l[1] < 170 and 40 < rr[1] < 170)
        # ---------- the dialog ----------
        await pg.evaluate("void exportVideoAsk()"); await pg.wait_for_selector('#xrRow')
        ok('📐 row with Gốc + 3 other ratios, Gốc on', await pg.evaluate("document.querySelectorAll('[data-xra]').length===4 && document.querySelector('[data-xra=src]').classList.contains('on')"))
        ok('no previews while only Gốc', await pg.evaluate("document.querySelector('#xrMore').hidden"))
        await pg.click('[data-xra="11"]'); await pg.click('[data-xra="169"]'); await pg.wait_for_timeout(300)
        ok('ratios remembered in order', await pg.evaluate("JSON.stringify(S.xfOpt.ars)==='[\"src\",\"11\",\"169\"]'"))
        ok('main button: Xuất 3 video', await pg.evaluate("document.querySelector('.ov .btns .btn.primary').textContent.includes('3 video')"))
        await pg.wait_for_function("document.querySelectorAll('#xrPrevs canvas').length===2", timeout=5000)
        ok('2 previews shown', await pg.evaluate("!document.querySelector('#xrMore').hidden"))
        warn = await pg.evaluate("document.querySelector('#xrWarn').textContent"); print('warn', warn)
        ok('warning: text cut in 1:1 and 16:9 at frame 1', '1:1' in warn and '16:9' in warn and 'frame 1' in warn)
        # drag the crop box of 1:1 to the top → the text is inside, warning for 1:1 goes away
        cv = await pg.evaluate("(()=>{ const r = document.querySelector('[data-xrp=\"11\"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + 2, r.top + 20]; })()")
        await pg.mouse.move(cv[0], cv[2]); await pg.mouse.down(); await pg.mouse.move(cv[0], cv[1], steps=4); await pg.mouse.up(); await pg.wait_for_timeout(200)
        warn2 = await pg.evaluate("document.querySelector('#xrWarn').textContent"); print('warn after drag', warn2, await pg.evaluate("S.xfOpt.arPos"))
        ok('dragging the crop box moves it (1:1 warning gone, 16:9 left)', '1:1' not in warn2 and '16:9' in warn2)
        await pg.click('[data-xrm=blur]'); await pg.wait_for_timeout(200)
        ok('🌫 blur mode: no text warning', await pg.evaluate("S.xfOpt.arMode==='blur' && document.querySelector('#xrWarn').textContent===''"))
        await pg.click('[data-xff=gif]'); await pg.wait_for_timeout(150)
        ok('GIF hides the 📐 row', await pg.evaluate("getComputedStyle(document.querySelector('#xrRow')).display==='none' && document.querySelector('#xrMore').hidden"))
        await pg.click('[data-xff=mp4]'); await pg.wait_for_timeout(150)
        ok('MP4 shows it again', await pg.evaluate("getComputedStyle(document.querySelector('#xrRow')).display!=='none' && !document.querySelector('#xrMore').hidden"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # xfRun goes through the queue when another ratio is chosen
        await pg.evaluate("window._q = null; const q0 = xrQueue; xrQueue = k => { window._q = k; }; xfRun(); xrQueue = q0; 0")
        ok('xfRun → queue with the chosen ratios', await pg.evaluate("JSON.stringify(window._q)==='[\"src\",\"11\",\"169\"]'"))
        # ---------- the queue really exports ----------
        await pg.evaluate("S.xfOpt = { ...S.xfOpt, arMode: 'crop' }; window._res = 'run'; xrQueue(['11', '169']).then(r => window._res = r); 0")
        await pg.wait_for_selector('#xrProg .xrItem', timeout=5000)
        ok('progress window lists each file', await pg.evaluate("document.querySelectorAll('#xrProg .xrItem').length===2"))
        await pg.wait_for_selector('[data-xrs]', timeout=120000)
        rows = await pg.evaluate("[...document.querySelectorAll('.ov .xrItem')].map(e => e.textContent)"); print('done', rows)
        ok('done window: 2 files with their sizes', len(rows) == 2 and '1080×1080' in rows[0] and '1920×1080' in rows[1])
        for i in range(2): await pg.click(f'[data-xrs="{i}"]')
        await pg.wait_for_timeout(200)
        got = await pg.evaluate("window._got"); print('got', got)
        ok('💾 saves each with the ratio in its name', len(got) == 2 and '-1x1-' in got[0][0] and '-16x9-' in got[1][0] and all(g[1] > 1000 for g in got))
        await pg.click('.ov .btns >> text=Đóng'); await pg.wait_for_function("window._res !== 'run'")
        res = await pg.evaluate(f"(async () => {{ const d = {DIMS}; return Promise.all(window._res.map(r => r.ext === 'mp4' ? d(r.blob) : null)); }})()")
        print('video dims', res)
        ok('the videos really have those sizes', res[0] in ([1080, 1080], None) and res[1] in ([1920, 1080], None) and (res[0] or res[1]))
        ok('XR reset after the queue', await pg.evaluate("XR===null && !document.querySelector('.ov')"))
        # ---------- Huỷ ----------
        # press Huỷ in the same step that starts the queue: on a slow machine the first small file could be ready before a
        # separate click arrived, then the queue rightly offers that file ("1 video đã xong") and waits for the user
        ok('Huỷ is there as soon as the first file starts', await pg.evaluate("""(() => { window._res = 'run'; xrQueue(['11', '169']).then(r => window._res = r);
          const b = document.getElementById('xrStop'), on = !!document.querySelector('.xrItem.now'); if (b) b.click(); return !!b && on; })()"""))
        await pg.wait_for_function("window._res !== 'run'", timeout=60000)
        ok('Huỷ stops the queue, nothing left open', await pg.evaluate("window._res.length===0 && !document.querySelector('.ov') && XR===null"))
        await b.close()
        print('ERR', errs + fails)
asyncio.run(main())
