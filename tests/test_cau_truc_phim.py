import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright


# 🗂 Cấu trúc phim (Võ Lâm F1–F3): Phim/Tập (S.ser) → Hồi (f.act) → Cảnh (f.scene) → Shot (f.shot); tree, auto shots at camera
# cuts, strip badges, export range choices, undo, save + reload
srv = subprocess.Popen([sys.executable,'-m','http.server','9913'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9913/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        await pg.evaluate("(async()=>{ for (let k = 0; k < 9; k++) await addFrame(); S.frames.forEach(f => f.dur = 500); buildStrip(); })()")
        await pg.wait_for_timeout(600)
        await pg.evaluate("(()=>{ const F = S.frames; F[0].act = 'Mở đầu'; F[5].act = 'Cao trào'; F[3].scene = 'Gặp nhau'; F[7].scene = 'Đánh'; F[1].shot = 'Cận mặt'; F[8].shot = 'Toàn cảnh'; buildStrip(); scheduleSave(); })()")
        t = await pg.evaluate("stTree().map(A => [A.name, A.a, A.b, A.scenes.map(C => [C.name, C.a, C.b, C.shots.map(P => [P.name, P.a, P.b])])])")
        print(json.dumps(t, ensure_ascii=False))
        check('acts', [x[:3] for x in t] == [['Mở đầu', 0, 4], ['Cao trào', 5, 9]])
        check('scene cut by act', [c[:3] for c in t[1][3]] == [['Gặp nhau', 5, 6], ['Đánh', 7, 9]])
        check('shots inside scene', t[0][3][0][3] == [['Shot 1', 0, 0], ['Cận mặt', 1, 2]] and t[1][3][1][3] == [['Shot 1', 7, 7], ['Toàn cảnh', 8, 9]])
        check('strip badges', await pg.evaluate("document.querySelectorAll('#strip .stAct').length === 1 && document.querySelectorAll('#strip .stShot').length === 2"))
        await pg.evaluate("selectFrame(6)"); await pg.wait_for_timeout(200)
        ch = await pg.evaluate("Object.fromEntries(Object.entries(xsChoices()).map(([k, v]) => [k, v.slice(1)]))")
        print(ch)
        check('export range: this act / this shot', ch.get('act') == [5, 9] and 'shot' in ch)
        # auto shots at camera cuts
        await pg.wait_for_timeout(600)
        await pg.evaluate("(()=>{ S.frames[2].cam = { z: 2, x: W / 2, y: H / 3, tr: 'cut' }; S.frames[4].cam = { z: 1, x: W / 2, y: H / 2, tr: 'cut' }; })()")
        n = await pg.evaluate("stShotsFromCam()")
        check('🎥 2 shots from camera cuts', n == 2 and await pg.evaluate("!!S.frames[2].shot && !!S.frames[4].shot"))
        await pg.wait_for_timeout(700); await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo removes them', await pg.evaluate("!S.frames[2].shot && !S.frames[4].shot && S.frames[1].shot === 'Cận mặt'"))
        # dialog: series + episode, rows, tap = go
        await pg.evaluate("stDialog(); 0"); await pg.wait_for_timeout(300)
        rows = await pg.evaluate("document.querySelectorAll('.stTree .stRow').length")
        print('rows', rows)
        check('dialog rows (2 acts + scenes + shots)', rows >= 8)
        await pg.fill('#stSer', 'Võ Lâm Truyện'); await pg.fill('#stEp', '3'); await pg.dispatch_event('#stEp', 'change')
        await pg.click('.stTree .stRow[data-sta="7"] .stN'); await pg.wait_for_timeout(200)
        check('tap row = go to frame', await pg.evaluate("S.cur === 7"))
        await pg.screenshot(path='cau_truc_phim.png')
        await pg.click('.ov .btns >> text=Xong'); await pg.wait_for_timeout(200)
        check('series + episode', await pg.evaluate("S.ser && S.ser.name === 'Võ Lâm Truyện' && S.ser.ep === 3"))
        check('menu entry', await pg.evaluate("menuHtml().includes('data-m=\"struct\"')"))
        await pg.evaluate("(async()=>{ await saveProject(); })()"); await pg.wait_for_timeout(800)
        await pg.reload(); await pg.wait_for_timeout(1800)
        check('survives reload', await pg.evaluate("S.frames[5].act === 'Cao trào' && S.frames[8].shot === 'Toàn cảnh' && S.ser && S.ser.ep === 3"))
        print('ERR', errs); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
