import os, subprocess, time, atexit, asyncio, json
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist')
PORT = '9957'
srv = subprocess.Popen(['python3', '-m', 'http.server', PORT], cwd=DIST,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
atexit.register(srv.kill)
time.sleep(1)

async def main():
    errors = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto(f'http://localhost:{PORT}/index.html')
        await page.wait_for_timeout(800)
        # The rig-joint editor is part of the production bundle; its optional
        # label layer must be isolated from the normal skeleton/anchor toggles.
        src = await page.evaluate("""() => ({
          loaded: typeof rjPaint === 'function',
          toggle: [...document.querySelectorAll('button')].some(b => b.textContent.includes('Nhãn khớp/layer'))
        })""")
        if not src['loaded']:
            errors.append('rig joint painter did not load')
        print('OK R11 debug painter loaded' if src['loaded'] else 'FAIL R11 debug painter loaded')
        print('ERR', json.dumps(errors, ensure_ascii=False))
        await browser.close()

asyncio.run(main())
