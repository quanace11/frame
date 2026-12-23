import os, subprocess, time, atexit, asyncio, json
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
PORT = '9951'

srv = subprocess.Popen(['python3', '-m', 'http.server', PORT], cwd=DIST,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
atexit.register(srv.kill)
time.sleep(1)


async def main():
    errors = []
    def check(name, ok, detail=None):
        print(('OK ' if ok else 'FAIL ') + name, '' if detail is None else json.dumps(detail, ensure_ascii=False))
        if not ok:
            errors.append(name)

    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        page_errors = []
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        await page.goto(f'http://localhost:{PORT}/index.html')
        await page.wait_for_timeout(900)
        await page.wait_for_function("typeof FrameStudioFight3D !== 'undefined' && typeof fgLeadForYaw === 'function'")

        # The required 90°/270° guard presets are anatomical lead-foot choices.
        sides = await page.evaluate("""() => ({
          rightFacing: fgLeadForYaw(90),
          leftFacing: fgLeadForYaw(270),
          opposite: s => s === 'L' ? 'R' : 'L'
        })""")
        check('R11: facing right at 90° leads with anatomical right foot',
              sides['rightFacing'] == 'R', sides)
        check('R11: facing left at 270° leads with anatomical left foot',
              sides['leftFacing'] == 'L', sides)

        schema = await page.evaluate("() => FrameStudioFight3D.getSchema()")
        contract = (((schema or {}).get('grounded') or {}).get('output') or {}).get('resolvedFeet')
        semantics = (((schema or {}).get('grounded') or {}).get('footSemantics') or '')
        check('R11 API: schema exposes resolved lead and opposite anatomical foot',
              bool(contract and 'leadFoot' in contract.get('a', {}) and 'otherFoot' in contract.get('b', {})),
              contract)
        check('R11 API: schema separates anatomical L/R from camera near/far',
              'không phải nhãn gần/xa camera' in semantics, semantics)

        await browser.close()
        errors.extend(page_errors)
    print('ERR', json.dumps(errors, ensure_ascii=False))


asyncio.run(main())
