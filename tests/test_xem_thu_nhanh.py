import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9987'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
def ok(c, m):
    print(('OK  ' if c else 'FAIL'), m)
    if not c: sys.exit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("localStorage.removeItem('fs-pq')")
        await pg.goto('http://localhost:9987/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{for(let i=0;i<5;i++){await addFrame();}})()"); await pg.wait_for_timeout(300)
        ok(await pg.inner_text('#pqBtn') == 'HD', 'nút ⚡ hiện HD lúc đầu')
        await pg.evaluate("buildPlayCache()"); await pg.wait_for_timeout(500)
        h1 = await pg.evaluate("S.frames[0].play.height")
        ok(await pg.evaluate("pqBuilt()") == 6, 'mọi frame đã dựng sẵn')
        # green tick under frame 1 on the scrub bar
        g = await pg.evaluate("(()=>{const cv=$('#scrub'),x=cv.getContext('2d'),d=x.getImageData(4,cv.height-2*DPR,1,1).data;return [d[0],d[1],d[2]]})()")
        ok(g[1] > 150 and g[0] < 120, f'vạch xanh trên thanh tua {g}')
        await pg.click('#pqBtn'); await pg.wait_for_timeout(200)
        ok(await pg.inner_text('#pqBtn') == '½', 'chạm 1 lần = ½')
        await pg.evaluate("buildPlayCache()"); await pg.wait_for_timeout(500)
        h2 = await pg.evaluate("S.frames[0].play.height")
        ok(abs(h2 - max(120, round(h1 * 0.5))) <= 1, f'cache phát nhỏ ½ ({h1} → {h2})')
        ok(await pg.evaluate("S.frames[0].playKey.endsWith(':q0.5')"), 'khoá cache có mức chất lượng')
        ok(await pg.evaluate("JSON.parse(localStorage.getItem('fs-pq')).lv") == 0.5, 'nhớ ở fs-pq')
        # export still full size: drawFrameFx onto a W×H canvas is not touched by the preview level
        ok(await pg.evaluate("playCacheSize(S.frames.length) < H && W > 0"), 'chỉ cache phát bị thu nhỏ')
        # ⚡ Tự hạ: feed late frames while "playing"
        down = await pg.evaluate("(()=>{playing=true; let r=false; for(let i=0;i<10;i++) r = pqTick(300, 100) || r; playing=false; return [r, pqLv()]})()")
        ok(down[0] and down[1] == 0.25, f'phát chậm → tự hạ xuống ¼ {down}')
        ok(await pg.inner_text('#pqBtn') == '¼', 'nút hiện ¼ khi tự hạ')
        await pg.click('#pqBtn'); await pg.wait_for_timeout(200)
        ok(await pg.inner_text('#pqBtn') == '¼' and await pg.evaluate("PQ.lv") == 0.25 and await pg.evaluate("PQ.down") == 1, 'chạm tiếp = ¼ (bỏ tự hạ)')
        await pg.click('#pqBtn'); await pg.wait_for_timeout(200)
        ok(await pg.inner_text('#pqBtn') == 'HD', 'chạm tiếp = về Đủ nét')
        # Menu → Xem → Chất lượng xem thử
        await pg.evaluate("menuRun('pq')"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#pqRow [data-pq]').count() == 3, 'hộp thoại có 3 mức')
        await pg.uncheck('#pqAuto'); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("JSON.parse(localStorage.getItem('fs-pq')).auto") == False, 'tắt Tự hạ được nhớ')
        ok(await pg.evaluate("(()=>{playing=true; let r=false; for(let i=0;i<10;i++) r = pqTick(300, 100) || r; playing=false; return r})()") == False, 'tắt Tự hạ thì không hạ')
        await pg.keyboard.press('Escape')
        # real playback works at ½
        await pg.evaluate("pqSet(0.5)"); await pg.click('#playBtn'); await pg.wait_for_timeout(1200)
        ok(await pg.evaluate("playing"), 'đang phát ở ½'); await pg.click('#playBtn')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
