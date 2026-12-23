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
        print(('OK ' if ok else 'FAIL ') + name,
              '' if detail is None else json.dumps(detail, ensure_ascii=False))
        if not ok:
            errors.append(name)

    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        page_errors = []
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        await page.goto(f'http://localhost:{PORT}/index.html')
        await page.wait_for_timeout(900)
        await page.wait_for_function(
            "typeof FrameStudioFight3D !== 'undefined' && typeof fgLeadForYaw === 'function'")

        # Required guard presets use anatomical L/R, not camera near/far.
        sides = await page.evaluate("""() => ({
          rightFacing: fgLeadForYaw(90),
          leftFacing: fgLeadForYaw(270)
        })""")
        check('R11: facing right at 90° leads with anatomical right foot',
              sides['rightFacing'] == 'R', sides)
        check('R11: facing left at 270° leads with anatomical left foot',
              sides['leftFacing'] == 'L', sides)

        schema = await page.evaluate("() => FrameStudioFight3D.getSchema()")
        contract = (((schema or {}).get('grounded') or {}).get('output') or {}).get('resolvedFeet')
        semantics = (((schema or {}).get('grounded') or {}).get('footSemantics') or '')
        check('R11 API: schema documents both feet for both fighters',
              bool(contract and all(
                  'leadFoot' in contract.get(k, {}) and 'otherFoot' in contract.get(k, {})
                  for k in ('a', 'b'))), contract)
        check('R11 API: schema separates anatomical L/R from camera near/far',
              'không phải nhãn gần/xa camera' in semantics, semantics)

        # Exercise the real grounded preview response, not only the schema.
        fixture = await page.evaluate("""async () => {
          await createProject(1280, 720, 'R11 lead-foot API');
          await kitAdd({ ...kitOpt, c: 0, fighter: true });
          await kitAdd({ ...kitOpt, c: 1, fighter: true });
          const ids = ppRoots().map(p => p.id);
          const result = FrameStudioFight3D.preview({
            motion: 'grounded',
            fighterA: ids[0], fighterB: ids[1], frameId: S.frames[0].id,
            beats: [{ by: 'a', attack: 'punch', reaction: 'hit' }],
            a: { lead: 'L' }, b: { lead: 'R' }
          });
          return { ids, result };
        }""")
        feet = (fixture.get('result') or {}).get('resolvedFeet')
        check('R11 API: grounded preview returns resolved anatomical feet',
              bool(feet and feet.get('a') == {'leadFoot': 'L', 'otherFoot': 'R'}
                   and feet.get('b') == {'leadFoot': 'R', 'otherFoot': 'L'}),
              {'ids': fixture.get('ids'), 'resolvedFeet': feet,
               'resultKeys': list((fixture.get('result') or {}).keys())})

        await browser.close()
        errors.extend(page_errors)
    print('ERR', json.dumps(errors, ensure_ascii=False))


asyncio.run(main())
