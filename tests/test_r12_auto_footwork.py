import os, subprocess, time, atexit, asyncio, json
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); PORT = '9958'
srv = subprocess.Popen(['python3', '-m', 'http.server', PORT], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
atexit.register(srv.kill); time.sleep(1)
async def main():
    errors=[]
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
        page=await browser.new_page(); page.on('pageerror',lambda e:errors.append(str(e)))
        await page.goto(f'http://localhost:{PORT}/index.html')
        await page.wait_for_function("typeof fgLeadForYaw === 'function'")
        got=await page.evaluate("""() => ({
          right: fgLeadForYaw(90), left: fgLeadForYaw(270),
          wrappedRight: fgLeadForYaw(450), negativeLeft: fgLeadForYaw(-90),
          keepRightAtAxis: fgLeadForYaw(360, 'R'),
          keepLeftAtAxis: fgLeadForYaw(180, 'L'),
          invalidKeepsRight: fgLeadForYaw(NaN, 'R')
        })""")
        expected={'right':'R','left':'L','wrappedRight':'R','negativeLeft':'L','keepRightAtAxis':'R','keepLeftAtAxis':'L','invalidKeepsRight':'R'}
        if got != expected: errors.append({'expected':expected,'got':got})
        print('OK R12 yaw-normalized footwork' if got==expected else 'FAIL R12 yaw-normalized footwork',json.dumps(got))
        print('ERR',json.dumps(errors,ensure_ascii=False)); await browser.close()
asyncio.run(main())
