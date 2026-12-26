import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9925'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📐 new project with a custom frame size: 📁 Dự án → 📐 Cỡ khác… (presets 4:5, 1:1, 21:9… or typed W × H),
# sides clamped and made even, the size survives a reload, 🔎 finds it
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9925/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        await pg.evaluate("projectsDialog(); 0"); await pg.wait_for_timeout(400)
        check('📐 Cỡ khác… button in the projects dialog', await pg.locator('[data-pn=size]').count() == 1)
        await pg.click('[data-pn=size]'); await pg.wait_for_timeout(400)
        check('presets listed', await pg.locator('[data-psz]').count() == 6)
        await pg.click('[data-psz="11"]'); await pg.wait_for_timeout(100)
        check('preset fills the boxes', await pg.evaluate("[$('#pszW').value, $('#pszH').value].join()") == '1080,1080')
        check('preset lights up', await pg.locator('[data-psz="11"].on').count() == 1)
        check('ratio shown', '1:1' in await pg.inner_text('#pszInfo'))
        await pg.click('.dlg .btns >> text=Tạo dự án'); await pg.wait_for_timeout(800)
        check('square project made', await pg.evaluate("[W, H].join()") == '1080,1080')
        pid = await pg.evaluate("curProjId")
        # typed odd / too big sizes
        await pg.evaluate("pszDialog(); 0"); await pg.wait_for_timeout(400)
        await pg.fill('#pszW', '1001'); await pg.fill('#pszH', '9999'); await pg.wait_for_timeout(100)
        check('info shows clamped size', '1000×4096' in await pg.inner_text('#pszInfo'))
        await pg.click('.dlg .btns >> text=Tạo dự án'); await pg.wait_for_timeout(800)
        check('typed size made even and clamped', await pg.evaluate("[W, H].join()") == '1000,4096')
        await pg.evaluate("pszDialog(); 0"); await pg.wait_for_timeout(400)
        await pg.click('.dlg .btns >> text=Huỷ'); await pg.wait_for_timeout(300)
        check('Huỷ keeps the current project', await pg.evaluate("[W, H].join()") == '1000,4096')
        # draw something and reopen the square project after reload
        await pg.evaluate(f"(async()=>{{ await openProject('{pid}') }})()"); await pg.wait_for_timeout(800)
        check('reopen keeps 1:1', await pg.evaluate("[W, H].join()") == '1080,1080')
        await pg.evaluate("(async()=>{ await saveProject() })()"); await pg.wait_for_timeout(500)
        await pg.reload(); await pg.wait_for_timeout(1500)
        check('after reload still 1:1', await pg.evaluate("[W, H, curProjId].join()") == f'1080,1080,{pid}')
        check('🔎 finds it', await pg.evaluate("fdSearch('co khung').some(f=>f.id==='projsize')"))
        print('ERR', errs)
        await b.close()
asyncio.run(main())
