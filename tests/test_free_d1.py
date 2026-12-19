import os, subprocess, time, json, base64
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist')
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3', '-m', 'http.server', '9931'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)

# D1 · Võ sĩ mẫu: quick red/blue choices, full cut-out rig, independent IDs and ZIP round-trip.
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, bool(ok))
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9931/index.html'); await pg.wait_for_timeout(900)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(250)

        # Existing kitParts shape remains the compatibility baseline for the old footballer preset.
        baseline = await pg.evaluate("""(() => {
          const ps = kitParts({ ...kitOpt, c: 0 });
          return { n: ps.length, roles: ps.map(p => p.role).sort(), unique: new Set(ps.map(p => p.id)).size === ps.length,
            joints: ps.every(p => p.role === 'torso' || p.parent) };
        })()""")
        wanted = ['armL','armR','foreL','foreR','head','legL','legR','shinL','shinR','torso'].sort()
        check('legacy footballer preset keeps all 10 articulated pieces', baseline.n === 10 && JSON.stringify(baseline.roles) === JSON.stringify(wanted))
        check('legacy preset has unique part IDs and connected child joints', baseline.unique && baseline.joints)

        await pg.evaluate('kitDialog()')
        await pg.wait_for_selector('.dlg [data-kf="blue"]')
        await pg.click('.dlg [data-kf="blue"]')
        check('blue fighter is selectable in the sample-character dialog', await pg.locator('.dlg [data-kf="blue"].on').count() === 1)
        await pg.click('.dlg [data-kf="red"]')
        check('red fighter is selectable in the same dialog', await pg.locator('.dlg [data-kf="red"].on').count() === 1)
        await pg.click('.dlg .btns >> text=Huỷ')

        await pg.evaluate("""(async () => {
          await kitAdd({ ...kitOpt, c: 0, body: undefined, trim: undefined, collar: undefined, num: 10 });
          await kitAdd({ ...kitOpt, c: 1, body: undefined, trim: undefined, collar: undefined, num: 9 });
        })()""")
        added = await pg.evaluate("""(() => {
          const ps = S.pp.parts, roots = ps.filter(p => !p.parent), ids = ps.map(p => p.id);
          const roles = roots.map(root => ps.filter(p => ppCharOf(p) === root.id).map(p => p.role).sort());
          const colors = roots.map(root => (ps.find(p => p.id === root.id) || {}).kit?.o?.c);
          const matrices = ppMats(ppPoseFor(curFrame()));
          return { count: ps.length, roots: roots.length, unique: new Set(ids).size === ids.length,
            roles, colors, allMatrices: ps.every(p => matrices[p.id] && matrices[p.id].length === 6) };
        })()""")
        check('two fighters added as separate characters', added.count === 20 && added.roots === 2 && added.unique && JSON.stringify(added.colors) === JSON.stringify([0, 1]))
        check('each fighter has head, torso, both arms/forearms and both legs/shins',
              added.roles.length === 2 && added.roles.every(r => JSON.stringify(r) === JSON.stringify(wanted)))
        check('all pieces receive valid puppet transforms for posing', added.allMatrices)

        # Capture the real ZIP blob produced by the app, then import it back into a clean page state.
        await pg.evaluate("""(() => {
          window._makeZip = makeZip;
          makeZip = files => {
            window._zipD1 = window._makeZip(files);
            window._timingD1 = JSON.parse(new TextDecoder().decode(files.find(f => f.name === 'timing.json').data));
            return window._zipD1;
          };
          exportZip();
        })()""")
        await pg.wait_for_selector('.dlg:has-text("Xuất xong")', timeout=20000)
        zipMeta = await pg.evaluate("""(() => ({
          count: window._timingD1.puppet.parts.length,
          ids: window._timingD1.puppet.parts.map(p => p.id),
          roles: window._timingD1.puppet.parts.map(p => p.role).sort()
        }))()""")
        check('ZIP contains all puppet pieces and metadata', zipMeta.count === 20 && zipMeta.ids.length === 20)
        await pg.click('.dlg .btns >> text=Đóng'); await pg.wait_for_timeout(150)
        await pg.evaluate("""(async () => {
          await importZip(new File([window._zipD1], 'd1.zip', { type: 'application/zip' }));
        })()""")
        await pg.wait_for_timeout(1800)
        restored = await pg.evaluate("""(() => {
          const ps = S.pp.parts, roots = ps.filter(p => !p.parent);
          return { count: ps.length, roots: roots.length, unique: new Set(ps.map(p => p.id)).size === ps.length,
            roles: roots.map(root => ps.filter(p => ppCharOf(p) === root.id).map(p => p.role).sort()) };
        })()""")
        check('ZIP reopen restores both complete fighters and their separate IDs',
              restored.count === 20 && restored.roots === 2 && restored.unique &&
              restored.roles.length === 2 && restored.roles.every(r => JSON.stringify(r) === JSON.stringify(wanted)))
        print('ERR', errs)
        await b.close()
        if errs: raise AssertionError('; '.join(errs))
asyncio.run(main())
srv.kill()
