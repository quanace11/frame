import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9861'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL K2] 🧪 Bài kiểm tra đấu gậy với kiếm: dựng cảnh 15 giây · 24 hình/giây · 360 hình (rút vũ khí từ lưng, quét gậy,
# chặn kiếm, gạt, né, phản công, thu thế + cất vũ khí) rồi k2Check() đo: điểm nắm (chỗ cầm trong bàn tay / trên lưng), quỹ đạo
# vũ khí (mũi không nhảy chỗ, cả xem chậm 0,25×), tiếp xúc (2 vũ khí chạm nhau đúng chỗ va chạm lúc đỡ, đòn trúng chạm người)
# + các tiêu chí K1 (khớp, gối, chân trụ, xuyên người, nhảy chỗ, khung). Dự án đang mở trước đó không đổi.
ERR = []
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900})
        pg.on('pageerror', lambda e: ERR.append(str(e)))
        await pg.goto('http://localhost:9861/index.html'); await pg.wait_for_function('typeof k2Build === "function" && S.frames && S.frames.length', timeout=30000)
        await pg.wait_for_timeout(500)
        pid0 = await pg.evaluate('curProjId')
        res = await pg.evaluate('(async () => { const b = await k2Build(); const c = k2Check(); const bb = c.base; delete c.base; return { b, c, bb }; })()')
        b, c, bb = res['b'], res['c'], res['bb']
        print('build', b['n'], 'beats', 'frames', b['frames'], 'secs', bb['secs'])
        print('  flow', c['flow'], 'grip', c['grip'], c['gripAt'], 'back', c['back'])
        print('  tip', c['tip'], c['tipAt'], 'tipSlow', c['tipSlow'])
        print('  touch', c['touch'], 'hitTouch', c['hitTouch'], 'max', c['touchMax'])
        print('  base gap', bb['gap'], 'slowGap', bb['slowGap'], 'knee', bb['knee'], bb['kneeAt'], 'slip', bb['slip'], bb['slipAt'])
        print('  pierce', bb['pierce'], bb['pierceAt'], 'jump', bb['jump'], bb['jumpAt'], 'slowJump', bb['slowJump'], 'out', bb['out'], 'turn', bb['turn'])
        print('  reads', bb['reads'], 'who', bb['who'], 'hits', bb['hits'], 'miss', bb['miss'], 'reacts', bb['reacts'])
        bad = [k for k, v in c['pass'].items() if not v]
        print('  pass', 'ALL' if not bad else 'FAIL ' + ','.join(bad))
        await pg.screenshot(path='vl_k2.png')
        assert not bad, bad
        ids = await pg.evaluate('(async () => (await projIndex()).map(x => x.id))()')
        assert pid0 in ids, 'du an ban dau mat'
        print('OK du an ban dau van con')
        await pg.evaluate('(() => { k2Dialog(); return 0; })()'); await pg.wait_for_selector('.modal button, .ov button', timeout=5000)
        await pg.keyboard.press('Escape')
        await br.close()
asyncio.run(main())
print('ERR', ERR)
