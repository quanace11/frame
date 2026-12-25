import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9922'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 💾 ZIP backup keeps sound + video: music, voice (with its original src0), SFX, word subtitles, PiP video, background video track,
# frame ids (clips are pinned to them); the "Xuất xong" text no longer tells users to send the ZIP to Claude
# 🎥 camera roll (Dutch angle): key r in degrees, eased between keys like zoom, extra zoom so no empty corner shows,
# 🎥 Nghiêng row in Thuộc tính → Frame, the key keeps its tilt when re-framed, ZIP keeps it
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9922/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(2): await pg.click('#addBtn')
        await pg.evaluate("S.frames.forEach(f=>f.dur=1000); selectFrame(0)"); await pg.wait_for_timeout(200)
        await pg.evaluate("camKeySet(S.frames[0], {z:1, x:W/2, y:H/2}, 'cut'); camKeySet(S.frames[2], {z:1, x:W/2, y:H/2, r:20}, 'cut'); S.frames[2].cam.tr = undefined; delete S.frames[2].cam.tr")
        mid = await pg.evaluate("camAt(1, 0).r")
        print('roll at middle frame', mid)
        check('roll eases between keys (0 → 20)', 5 < mid < 15)
        check('roll at the key frame', abs(await pg.evaluate("camAt(2, 0).r") - 20) < 0.01)
        check('re-framing a key keeps its tilt', await pg.evaluate("(()=>{ camKeySet(S.frames[2], {z:1.5, x:W/2, y:H/2}); return S.frames[2].cam.r === 20 && S.frames[2].cam.z === 1.5 })()"))
        check('roll is limited to ±45°', await pg.evaluate("camClamp({z:1,x:W/2,y:H/2,r:80}).r") == 45)
        # the tilted picture covers the whole frame: paint the frame red, render frame 2 with a strong tilt, corners stay red
        corners = await pg.evaluate("""(async()=>{ const f = S.frames[2]; f.cam = { z: 1, x: W/2, y: H/2, r: 30 };
          const base = makeCanvas(), g = base.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, W, H);
          const out = makeCanvas(), o = out.getContext('2d'); o.fillStyle = '#00f'; o.fillRect(0, 0, W, H);
          drawFrameFx(o, 2, base, 2, 0);
          return [[2,2],[W-3,2],[2,H-3],[W-3,H-3]].map(([x,y]) => Array.from(o.getImageData(x, y, 1, 1).data).slice(0,3)); })()""")
        print('corners', corners)
        check('no empty corner when tilted (extra zoom)', all(c[0] > 200 and c[2] < 40 for c in corners))
        straight = await pg.evaluate("""(()=>{ const z = camRollZ(1, 30); return z > 1.3 && camRollZ(1, 0) === 1 })()""")
        check('a tilt adds just enough zoom, no tilt adds none', straight)
        # Thuộc tính → Frame has the 🎥 Nghiêng row
        await pg.evaluate("selectFrame(2); sdOpen('props')"); await pg.wait_for_timeout(300)
        keys = await pg.evaluate("propsFor(sdSel()).find(g=>g.id==='frame').rows.map(r=>r.k)")
        check('Nghiêng row next to the camera zoom', 'cr' in keys and keys.index('cr') == keys.index('cz') + 1)
        row = "propsFor(sdSel()).find(g=>g.id==='frame').rows.find(r=>r.k==='cr')"
        await pg.evaluate(f"(()=>{{ const r = {row}, c = r.begin(); r.live(c, -12); r.commit(c, -12); }})()"); await pg.wait_for_timeout(200)
        check('editing the row sets the key roll', await pg.evaluate("S.frames[2].cam.r") == -12)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        check('one undo step takes it back', await pg.evaluate("S.frames[2].cam.r") == 30)
        await pg.screenshot(path='xoay_camera.png')
        # Camera tab draws the tilted shot outline
        await pg.evaluate("setTool && setTool('fx')"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='xoay_camera_tab.png')
        print('ERR', errs)
        await b.close()
asyncio.run(main()); srv.kill()
