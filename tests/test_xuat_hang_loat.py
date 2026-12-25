import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🎞 Khung/giây + độ nét khi xuất, 🎬 xuất từng cảnh + xuất tiếp (Võ Lâm H, export/quality.js)
PORT = 9917
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
# read mdhd timescale of the first (video) track and tkhd width/height from an mp4 blob
MP4INFO = """(async b => { const d = new DataView(await b.arrayBuffer()), u8 = new Uint8Array(d.buffer); const find = (name, from = 0) => {
  for (let i = from; i < u8.length - 4; i++) if (String.fromCharCode(u8[i], u8[i + 1], u8[i + 2], u8[i + 3]) === name) return i; return -1; };
  const tk = find('tkhd'), md = find('mdhd'); return { w: d.getUint32(tk + 4 + 76) >>> 16, h: d.getUint32(tk + 4 + 80) >>> 16, ts: d.getUint32(md + 4 + 12), size: b.size }; })"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("""(async () => { for (let k = 0; k < 3; k++) addFrame(); await new Promise(r => setTimeout(r, 200));
          S.frames.forEach((f, i) => f.dur = 250); S.frames[0].scene = 'Mở đầu'; S.frames[2].scene = 'Đánh nhau'; buildStrip(); await saveProject(); })()""")
        ok('4 frames, 2 scenes', await pg.evaluate("S.frames.length === 4 && sceneList().length === 2"))
        # the row in the export dialog
        await pg.evaluate("S.xfOpt = {...S.xfOpt, fmt: 'mp4'}; void exportVideoAsk()"); await pg.wait_for_selector('#vqRow', timeout=5000)
        ok('row shown for MP4', await pg.evaluate("getComputedStyle(document.getElementById('vqRow')).display !== 'none'"))
        await pg.click('[data-vqr="2"]'); sz = await pg.evaluate("document.getElementById('vqSz').textContent"); print('4K label', sz)
        ok('4K size = 2× project', sz.startswith(await pg.evaluate("`${xrOut()[0] * 2}×${xrOut()[1] * 2}`")))
        await pg.click('[data-vqf="24"]'); await pg.click('[data-vqr="1.333"]')
        ok('settings kept', await pg.evaluate("vxFps() === 24 && vxRes() === 1.333"))
        await pg.click('[data-xff="gif"]'); ok('row hidden for GIF', await pg.evaluate("getComputedStyle(document.getElementById('vqRow')).display === 'none'"))
        await pg.click('[data-xff="mp4"]'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # one fast export: 24 fps, 2K
        info = await pg.evaluate("(async () => { const r = await exportVideo({msg: () => {}, isCancelled: () => false}); return r && r.fast ? (" + MP4INFO + ")(r.blob) : null; })()")
        print('mp4', info)
        if info:
            ok('fps 24 in the file', info['ts'] == 24000)
            ok('2K size in the file', await pg.evaluate(f"{info['w']} === vqEven(xrOut()[0] * 1.333) && {info['h']} === vqEven(xrOut()[1] * 1.333)"))
        else: print('(no WebCodecs: fast export skipped)')
        await pg.evaluate("S.xfOpt = {...S.xfOpt, vfps: 30, res: 1}")
        # batch per scene, stopped after the first scene
        await pg.evaluate("""window.__n = 0; const ev0 = exportVideo; window.exportVideo = async q => { const r = await ev0(q); window.__n++;
          if (window.__n === 1) document.getElementById('vqStop').click(); return r; }; window.__vq = vqScenes({quiet: true}); 0""")
        done = await pg.evaluate("window.__vq.then(d => d && d.length)"); ok('stopped: 1 scene done', done == 1)
        st = await pg.evaluate("vqState().then(s => s && s.done.map(d => d.name))"); ok('kept in IDB', st == ['Mở đầu'])
        blob = await pg.evaluate("vqState().then(s => idbGet(vqKey(curProjId) + ':' + s.done[0].id)).then(b => b && b.size)"); ok('file stored', (blob or 0) > 1000)
        # resume: asks, then only the second scene is exported
        await pg.evaluate("window.__n = 0; window.__vq = vqScenes({quiet: true}); 0"); await pg.wait_for_selector('.dlg >> text=Xuất tiếp', timeout=5000)
        ok('asks to resume', '1/2' in await pg.evaluate("document.querySelector('.ov:last-child .dlg').textContent"))
        await pg.click('.dlg .btns >> text=Xuất tiếp')
        done = await pg.evaluate("window.__vq.then(d => d && d.map(x => x.name))"); print('done', done)
        ok('resumed: both scenes', done == ['Mở đầu', 'Đánh nhau'] and await pg.evaluate("window.__n") == 1)
        # changing a scene makes it export again
        await pg.evaluate("S.frames[3].dur = 400; 0")
        ok('changed scene not counted', await pg.evaluate("vqState().then(s => vqStillDone(s, vqScenesNow()).map(d => d.name))") == ['Mở đầu'])
        # menu + find + done dialog with save buttons
        await pg.evaluate("S.frames[3].dur = 250; void menuRun('xscenes')"); await pg.wait_for_selector('[data-vqs]', timeout=5000)
        ok('done dialog lists 2 files', await pg.evaluate("document.querySelectorAll('[data-vqs]').length") == 2)
        await pg.click('.dlg .btns >> text=Xoá bản đã xuất'); await pg.wait_for_timeout(500)
        ok('cleared', await pg.evaluate("vqState()") is None)
        ok('find knows it', await pg.evaluate("fdSearch('xuat tung canh').some(x => x.id === 'xscenes')"))
        await pg.screenshot(path='xuat_hang_loat.png')
        await b.close()
        print('ERR', errs)
        if fails or errs: sys.exit(1)
asyncio.run(main())
