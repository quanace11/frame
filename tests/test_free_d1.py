import os, subprocess, time, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist')
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9718'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
        await pg.goto('http://localhost:9718/index.html'); await pg.wait_for_timeout(900)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(250)

        # Existing kitParts shape remains the compatibility baseline for the old footballer preset.
        baseline = await pg.evaluate("""(() => {
          const ps = kitParts({ ...kitOpt, c: 0 });
          return { n: ps.length, roles: ps.map(p => p.role).sort(), unique: new Set(ps.map(p => p.id)).size === ps.length,
            joints: ps.every(p => p.role === 'torso' || p.parent) };
        })()""")
        wanted = sorted(['armL','armR','foreL','foreR','head','legL','legR','shinL','shinR','torso'])
        check('legacy footballer roles and joints', baseline['n'] == 10 and baseline['roles'] == wanted and baseline['unique'] and baseline['joints'])
        pg.set_default_timeout(7000)
        for i, color in enumerate(['red', 'blue']):
            await pg.evaluate('kitDialog()')
            await pg.wait_for_selector('[data-kf="player"].on')
            await pg.click('[data-kf="blue"]')
            await pg.click('[data-kc="0"]')
            await pg.wait_for_selector('[data-kf="red"].on')
            await pg.click(f'[data-kf="{color}"]')
            await pg.wait_for_selector(f'[data-kc="{i}"].on')
            await pg.locator('#kitPrev').screenshot(path=f'fighter-{color}.png')
            await pg.click('.dlg .btns >> text=Thêm võ sĩ')
            await pg.wait_for_function('n => S.pp?.parts.length === n', arg=10*(i+1))
        meta = """()=>{
          const parts=S.pp.parts, roots=parts.filter(p=>!p.parent), M=ppMats(ppPoseFor(curFrame()));
          return {ids:parts.map(p=>p.id).sort(),roles:roots.map(r=>lyrParts(r.id).map(p=>p.role).sort()),
            colors:roots.map(r=>r.kit.o.fighter && r.kit.o.c),
            ready:parts.every(p=>p.c && M[p.id]?.length===6 && M[p.id].every(Number.isFinite))};
        }"""
        before=await pg.evaluate(meta)
        check('two distinct rigs and valid transforms',before['roles']==[wanted,wanted] and
              len(set(before['ids']))==20 and before['ready'] and before['colors']==[0,1])
        check('punch and kick use independent rigs', await pg.evaluate("""async()=>{
          const [a,b]=ppRoots();
          const n=await fcApply({a:a.id,b:b.id,beats:[{atk:'punch',re:'block'},{by:'b',atk:'kick',re:'hit'}],fx:true});
          return n>0 && S.audio.sfx.length===2 && [a,b].every(r=>S.frames.slice(1).some(f=>
            lyrParts(r.id).some(p=>Math.abs(f.pp?.[p.id]?.r||0)>1)));
        }"""))
        await pg.evaluate('undo()')
        await pg.evaluate("""()=>{
          const make=makeZip;
          makeZip=files=>(window._zipD1=make(files));
          window._old=curProjId;
          void exportZip();
        }""")
        await pg.wait_for_selector('.dlg:has-text("Xuất xong")',timeout=20000)
        await pg.click('.dlg .btns >> text=Đóng')
        await pg.evaluate('importZip(window._zipD1)')
        check('new project from ZIP, same IDs, colors, roles and transforms',
              await pg.evaluate('curProjId!==window._old') and await pg.evaluate(meta)==before)
        print('ERR',errs)
        await b.close()
        if errs: raise AssertionError('; '.join(errs))
asyncio.run(main())
