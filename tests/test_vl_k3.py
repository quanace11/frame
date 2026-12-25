import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9863'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL K3] 🧪 Bài kiểm tra phim hoàn chỉnh 30 giây · 24 hình/giây · 720 hình · 3 cảnh: biểu cảm (bộ 😀 mắt + miệng), 4 câu
# thoại theo vai (nhép miệng người nói, bong bóng bám miệng, người kia ngậm), rút vũ khí + đấu gậy với kiếm, camera (đối đáp,
# bám đôi, đẩy vào, mờ vào / ra), âm thanh (giọng, tiếng va chạm, nền rừng + gió), rừng trúc nhiều lớp, hiệu ứng võ công (vệt
# vũ khí, kiếm chạm kiếm, va chạm, khí công, rung) + mọi tiêu chí chuyển động / vũ khí của K2. Dự án đang mở trước đó không đổi.
ERR = []
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900})
        pg.on('pageerror', lambda e: ERR.append(str(e)))
        await pg.goto('http://localhost:9863/index.html'); await pg.wait_for_function('typeof k3Build === "function" && S.frames && S.frames.length', timeout=30000)
        await pg.wait_for_timeout(500)
        pid0 = await pg.evaluate('curProjId')
        res = await pg.evaluate('(async () => { const b = await k3Build(); const c = k3Check(); const mv = c.mv, bb = mv.base; delete c.mv; delete mv.base; return { b, c, mv, bb }; })()')
        b, c, mv, bb = res['b'], res['c'], res['mv'], res['bb']
        print('build', b, 'secs', c['secs'])
        print('  faces', c['faces'], 'lines', c['lines'])
        print('  cam', c['cam'], 'camZ', c['camZ'], 'snd', c['snd'], 'forest', c['forest'], 'trail', c['trail'], 'stamps', c['stamps'], 'shake', c['shake'])
        print('  weapon grip', mv['grip'], mv['gripAt'], 'tip', mv['tip'], mv['tipAt'], 'tipSlow', mv['tipSlow'], 'touch', mv['touch'], 'flow', mv['flow'])
        print('  base slip', bb['slip'], bb['slipAt'], 'knee', bb['knee'], 'pierce', bb['pierce'], bb['pierceAt'], 'jump', bb['jump'], bb['jumpAt'], 'out', bb['out'])
        bad = [k for k, v in c['pass'].items() if not v]
        print('  pass', 'ALL' if not bad else 'FAIL ' + ','.join(bad))
        # ảnh từng lúc như khi xuất video (camera, chữ, hiệu ứng), ghép thành 1 tờ
        shot = await pg.evaluate('''(async () => { const T = frameStartTimes(), ts = [1.5, 4.5, 8.5, 10.5, 12.5, 16, 24, 27.5], s = 0.25, out = makeCanvas(W * s * 4, H * s * 2), ox = out.getContext('2d');
          for (const [k, t] of ts.entries()) { const i = k3At(t, T), f = S.frames[i], bg = bgOf(f); await ensureLoaded(f); await ensureLoaded(bg); const c = makeCanvas(W, H), x = c.getContext('2d'); drawFrameBase(x, f, bg, false); const d = makeCanvas(W, H), y = d.getContext('2d'); drawFrameFx(y, i, c, t, t - T[i], null, null); ox.drawImage(d, (k % 4) * W * s, Math.floor(k / 4) * H * s, W * s, H * s); }
          return out.toDataURL('image/jpeg', 0.85); })()''')
        import base64
        open('vl_k3.jpg', 'wb').write(base64.b64decode(shot.split(',')[1]))
        assert not bad, bad
        ids = await pg.evaluate('(async () => (await projIndex()).map(x => x.id))()')
        assert pid0 in ids, 'du an ban dau mat'
        print('OK du an ban dau van con')
        await pg.evaluate('(() => { k3Dialog(); return 0; })()'); await pg.wait_for_selector('.modal button, .ov button', timeout=5000)
        await pg.keyboard.press('Escape')
        await br.close()
asyncio.run(main())
print('ERR', ERR)
