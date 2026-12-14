import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 📐 Một dự án, nhiều tỉ lệ + hàng đợi xuất (aspect-export.js): in the 🎬 Xuất video box tick 9:16 · 1:1 · 16:9, drag the crop window on the
# preview, "Lấp 2 bên bằng nền mờ", warning for a text that gets cut, the queue exports one MP4 per ratio (real sizes read back with a
# <video>), Huỷ stops the queue, W/H of the project never change.
PORT = 9976
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# compose a full picture (top half red, bottom half blue) into ratio k; returns the size + the colour at the given output points
COMP = '''([k, cy, blur, pts]) => { const full = makeCanvas(), fx = full.getContext('2d'); fx.fillStyle = '#f00'; fx.fillRect(0, 0, W, H / 2); fx.fillStyle = '#00f'; fx.fillRect(0, H / 2, W, H / 2);
  S.arOpt = { ...S.arOpt, cy, cx: 0.5, blur }; AR.cur = k; const [w, h] = arOutSize(k), o = makeCanvas(w, h), ox = o.getContext('2d', { willReadFrequently: true });
  try { arCompose(ox, full, w, h); } finally { AR.cur = null; }
  return { w, h, c: pts.map(([x, y]) => Array.from(ox.getImageData(Math.round(w * x), Math.round(h * y), 1, 1).data.slice(0, 3))) }; }'''
SIZE = '''async (i) => { const o = window.__arOuts[i], v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(o.blob);
  await new Promise((r, j) => { v.onloadedmetadata = r; v.onerror = () => j(new Error('bad video')); setTimeout(r, 8000); }); return [v.videoWidth, v.videoHeight, o.k, +v.duration.toFixed(2)]; }'''
def near(c, ref, tol=60): return all(abs(a - b) <= tol for a, b in zip(c, ref))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev = pg.evaluate
        def ok(c, name):
            print('OK  ' if c else 'FAIL', name)
            if not c: errs.append('FAIL ' + name)
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        ok(await ev("W === 1080 && H === 1920 && arNative() === '9:16'"), 'project 1080×1920 = 9:16')
        ok(await ev("JSON.stringify([arOutSize('9:16'), arOutSize('1:1'), arOutSize('16:9')]) === '[[1080,1920],[1080,1080],[1920,1080]]'"), 'output sizes: short side stays 1080')
        # ---------- compose ----------
        r = await ev(COMP, ['16:9', 0.1, False, [[0.5, 0.5]]]); ok(near(r['c'][0], [255, 0, 0]), '16:9 crop near the top = red')
        r = await ev(COMP, ['16:9', 0.9, False, [[0.5, 0.5]]]); ok(near(r['c'][0], [0, 0, 255]), '16:9 crop near the bottom = blue')
        r = await ev(COMP, ['1:1', 0.5, False, [[0.5, 0.25], [0.5, 0.75]]]); ok(near(r['c'][0], [255, 0, 0]) and near(r['c'][1], [0, 0, 255]), '1:1 crop in the middle: red above, blue below')
        r = await ev(COMP, ['16:9', 0.5, True, [[0.5, 0.25], [0.5, 0.75], [0.03, 0.25], [0.97, 0.75]]]); print('blur', r['c'])
        ok(near(r['c'][0], [255, 0, 0]) and near(r['c'][1], [0, 0, 255]), 'blur fill: the whole frame in the middle')
        ok(r['c'][2][0] > 90 and r['c'][2][0] < 230 and r['c'][2][2] < 80 and r['c'][3][2] > 90 and r['c'][3][2] < 230, 'blur fill: the sides = darker blurred copy (not white, not cut)')
        ok(await ev("W === 1080 && H === 1920 && AR.cur === null"), 'project size unchanged')
        # a drawing + a text near the top for the export
        await ev("""(()=>{ const f = curFrame(), x = f.canvas.getContext('2d'); x.fillStyle = '#f00'; x.fillRect(0, 0, W, H / 2); x.fillStyle = '#00f'; x.fillRect(0, H / 2, W, H / 2); f.ver++;
          f.texts = [{ id: 'tTop', str: 'TIÊU ĐỀ', x: W / 2, y: 120, size: 110, color: '#fff', style: 'shout', rot: 0 }]; f.dur = 1000; requestRender(); })()""")
        S0 = {'sel': [], 'cx': 0.5, 'cy': 0.5, 'blur': False}
        await ev(f"S.arOpt = {S0}".replace("'", '"').replace('False', 'false'))
        # ---------- the export box ----------
        await ev("exportVideoAsk(); 0"); await pg.wait_for_selector('#arBox')
        ok(await ev("getComputedStyle(document.querySelector('#arMore')).display === 'none'"), 'only 9:16 (gốc): no crop preview')
        await pg.click('[data-ark="16:9"]'); await pg.click('[data-ark="1:1"]'); await pg.wait_for_timeout(800)
        ok(await ev("JSON.stringify(S.arOpt.sel) === JSON.stringify(['9:16','1:1','16:9']) && arQueueNeeded()"), 'tick 3 ratios = a queue of 3')
        ok(await ev("getComputedStyle(document.querySelector('#arMore')).display !== 'none' && document.querySelector('#arPv').width > 100"), 'crop preview shown')
        note = await ev("document.querySelector('#arNote').textContent"); print(note)
        ok('chữ bị cắt ở frame 1' in note and '16:9' in note, 'warning: the title is cut in 16:9')
        box = await pg.locator('#arPv').bounding_box()
        await pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); await pg.mouse.down(); await pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + 6, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(300)
        ok(await ev("S.arOpt.cy < 0.1 && arTextsCut('16:9').length === 0"), 'drag the window to the top: the title fits, warning gone')
        ok('chữ bị cắt' not in await ev("document.querySelector('#arNote').textContent"), 'warning text updated')
        await pg.screenshot(path='nhieu_ti_le_hop.png')
        await pg.click('#arBlur'); await pg.wait_for_timeout(200)
        ok(await ev("S.arOpt.blur === true"), 'blur fill can be ticked'); await pg.click('#arBlur')
        # ---------- run the queue: catch the files instead of the save box ----------
        await ev("window.__arOuts = null; const q0 = arQueue; arQueue = async () => { const o = await q0(); window.__arOuts = o; return o; }; 0")
        await pg.click('.dlg .btns >> text=🎬 Xuất video')
        await pg.wait_for_function("document.querySelector('#vxMsg')", timeout=10000)
        lab = await ev("document.querySelector('#vxMsg').textContent"); print('progress', lab)
        ok(lab.startswith('(1/3) 9:16'), 'progress says which file of the queue')
        await pg.wait_for_function("window.__arOuts !== null || document.querySelectorAll('[data-ars]').length === 3", timeout=120000)
        ok(await ev("document.querySelectorAll('[data-ars]').length === 3"), 'one box with 3 files to save')
        await pg.screenshot(path='nhieu_ti_le_xong.png')
        await pg.click('.dlg .btns >> text=Xong'); await pg.wait_for_function("window.__arOuts", timeout=5000)
        sizes = [await ev(SIZE, i) for i in range(3)]; print('sizes', sizes)
        ok([s[:3] for s in sizes] == [[1080, 1920, '9:16'], [1080, 1080, '1:1'], [1920, 1080, '16:9']], 'real MP4 sizes 1080×1920, 1080×1080, 1920×1080')
        ok(all(abs(s[3] - 1.0) < 0.2 for s in sizes), 'each file as long as the film')
        ok(await ev("W === 1080 && H === 1920 && AR.cur === null && !AR.tiny"), 'after the queue the project is unchanged')
        # ---------- Huỷ stops the queue ----------
        await ev("window.__arOuts = null; S.arOpt = { ...S.arOpt, sel: ['1:1', '16:9'] }; S.frames[0].dur = 4000; xfRun(); 0")
        await pg.wait_for_selector('#vxCancel'); await pg.click('#vxCancel')
        await pg.wait_for_function("window.__arOuts !== null", timeout=60000)
        ok(await ev("window.__arOuts.length === 0 && !document.querySelector('[data-ars]') && !document.querySelector('#vxMsg')"), 'Huỷ: nothing exported, no save box, the queue stops')
        # ---------- settings remembered ----------
        await ev("saveSettings()")
        ok(await ev("JSON.parse(localStorage.getItem('fs-settings') || localStorage.getItem('frame-settings') || '{}').arOpt !== undefined || SETTINGS_KEYS.includes('arOpt')"), 'ratio choice is a saved setting')
        await b.close()
        print('ERR', errs)
asyncio.run(main())
