import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9915'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📦 Tài nguyên dự án (project/assets.js, Võ Lâm G)
# - counts: layers (frames shown), backgrounds (frames using them)
# - unused = a background no frame uses + a layer hidden everywhere; 🧹 Dọn = 1 undo step, ↶ brings them back
# - a layer that another layer 🎯 follows is not "unused"; 🕘 Sao lưu ngay writes a history point; Menu → Tệp opens the dialog
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9915/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("kitAdd({})"); await pg.wait_for_timeout(300)
        await pg.evaluate("kitAdd({})"); await pg.wait_for_timeout(300)
        for _ in range(3): await pg.evaluate("(async()=>{ await addFrame(); })()")
        await pg.evaluate("S.frames.forEach(f => { if (f.lip) delete f.lip.off; })")
        R = await pg.evaluate("ppRoots().map(r => r.id)")
        # layer B hidden everywhere, an extra background nobody uses
        await pg.evaluate("(id => { ppPart(id).lh = 1; S.bgs.push(newBgObj()); histFlush(); })", R[1]); await pg.wait_for_timeout(500)
        L = await pg.evaluate("asLayers().map(l => [l.frames, l.parts])")
        print('layers', L)
        if L[0][0] != 4 or L[1][0] != 0 or L[0][1] < 5: errs.append('layer counts wrong: %s' % L)
        U = await pg.evaluate("asUnused()")
        print('unused', U)
        if len(U['bgs']) != 1 or U['layers'] != [R[1]]: errs.append('unused list wrong: %s' % U)
        # 🎯 a part of A follows B → B not unused
        await pg.evaluate("(R => { const a = S.pp.parts.find(p => ppCharOf(p) === R[0] && p.role === 'head'); a.tg = { id: R[1], k: 'pos', rel: [1,0,0,1,0,0] }; })", R)
        if (await pg.evaluate("asUnused().layers")): errs.append('a followed layer counted as unused')
        await pg.evaluate("(R => { S.pp.parts.find(p => ppCharOf(p) === R[0] && p.role === 'head').tg = null; histFlush(); })", R); await pg.wait_for_timeout(500)
        n0 = await pg.evaluate("[S.bgs.length, S.pp.parts.length, undoStack.length]")
        k = await pg.evaluate("asClean()"); await pg.wait_for_timeout(300)
        n1 = await pg.evaluate("[S.bgs.length, S.pp.parts.length, undoStack.length]")
        print('clean', k, n0, n1)
        if k != 2 or n1[0] != n0[0]-1 or n1[1] >= n0[1] or n1[2] != n0[2]+1: errs.append('🧹 Dọn wrong: %s %s %s' % (k, n0, n1))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        n2 = await pg.evaluate("[S.bgs.length, S.pp.parts.length]")
        if n2 != n0[:2]: errs.append('undo did not bring them back: %s vs %s' % (n2, n0))
        # dialog from the Menu
        e = await pg.evaluate("(()=>{ try { menuRun('assets').catch(e => window.__asErr = String(e && e.stack || e)); return null; } catch (e) { return String(e.stack); } })()"); await pg.wait_for_timeout(600)
        e = e or await pg.evaluate("window.__asErr || null")
        if e: errs.append('dialog error: ' + e)
        t = await pg.evaluate("document.querySelector('.dlg h3, .dlg .title, .dlg')?.innerText || ''")

        rows = await pg.evaluate("document.querySelectorAll('.asRow').length")
        print('dialog rows', rows)
        if '📦 Tài nguyên dự án' not in t or rows < 4: errs.append('dialog not shown right: %d rows' % rows)
        await pg.screenshot(path='tai_nguyen.png')
        # 🕘 Sao lưu ngay
        await pg.click('#asBackup')
        h = 0
        # saving first turns every new frame into a PNG (canvas.toBlob): Chrome does that in idle time, so 1 s per frame when the
        # page is busy and up to ~7 s for one frame when it stalls half-way. 9 s in all was too short on a loaded CI machine.
        for _ in range(200):
            await pg.wait_for_timeout(300)
            h = await pg.evaluate("(async()=> curProjId ? (await histIndex(curProjId)).list.length : 0)()")
            if h: break
        print('history points', h)
        if h < 1: errs.append('🕘 Sao lưu ngay wrote nothing: %s' % await pg.evaluate("[saving, saveAgain, saveFails, $('#saveState').textContent]"))
        await b.close()
        print('ERR', errs)
asyncio.run(main())
