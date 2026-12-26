import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9845'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL K1] 🧪 Bài kiểm tra đánh nhau trên nền trắng: dựng cảnh 10 giây · 24 hình/giây · 240 hình bằng 🥋 Biên đạo chiến đấu
# cho 3 bộ xương khác tỷ lệ, rồi k1Check() đo mọi tiêu chí tự đo được: khớp không tách (cả khi xem chậm 0,25×), gối không bẻ ngược,
# chân trụ không trượt, không xuyên người, không nhảy chỗ, thấy toàn thân, mỗi chiêu đủ rõ, đòn có lực, nền trắng / camera cố định /
# không tiếng / không hiệu ứng / không cắt cảnh. Dự án đang mở trước đó không đổi (cảnh dựng trong dự án mới).
ERR = []
RIGS = [int(x) for x in os.environ.get('K1_RIGS', '0,1,2').split(',')]
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900})
        pg.on('pageerror', lambda e: ERR.append(str(e)))
        await pg.goto('http://localhost:9845/index.html'); await pg.wait_for_function('typeof k1Build === "function" && S.frames && S.frames.length', timeout=30000)
        await pg.wait_for_timeout(500)
        pid0 = await pg.evaluate('curProjId')
        n0 = await pg.evaluate('(async () => (await projIndex()).length)()')
        for rig in RIGS:
            res = await pg.evaluate('(async (r) => { const b = await k1Build({ rig: r }); const c = k1Check(); return { b, c }; })', rig)
            b, c = res['b'], res['c']
            print('rig', rig, b['rig'], 'beats', b['n'], 'frames', b['frames'], 'secs', c['secs'])
            print('  gap', c['gap'], 'slowGap', c['slowGap'], 'knee', c['knee'], c['kneeAt'], 'slip', c['slip'], c['slipAt'])
            print('  pierce', c['pierce'], c['pierceAt'], 'jump', c['jump'], c['jumpAt'], 'slowJump', c['slowJump'], 'pmax', c.get('pierceMax'), 'out', c['out'], 'turn', c['turn'])
            print('  reads', c['reads'], 'who', c['who'], 'hits', c['hits'], 'miss', c['miss'], 'reacts', c['reacts'], 'clean', c['clean'])
            bad = [k for k, v in c['pass'].items() if not v]
            print('  pass', 'ALL' if not bad else 'FAIL ' + ','.join(bad))
            assert not bad, (rig, bad)
            if rig == RIGS[0]:
                await pg.screenshot(path='vl_k1_%d.png' % rig)
        # dự án K1 là dự án mới: dự án ban đầu vẫn còn
        ids = await pg.evaluate('(async () => (await projIndex()).map(x => x.id))()')
        print('projects', len(ids), 'was', n0, 'first kept', pid0 in ids)
        assert pid0 in ids and len(ids) >= n0 + len(RIGS), 'du an ban dau mat'
        # hộp thoại mở được
        await pg.evaluate('(() => { k1Dialog(); return 0; })()'); await pg.wait_for_selector('[data-k1r]', timeout=5000)
        await pg.keyboard.press('Escape')
        await br.close()
asyncio.run(main())
print('ERR', ERR)
