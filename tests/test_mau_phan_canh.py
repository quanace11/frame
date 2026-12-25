import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🧩 Dự án mẫu: 3 templates built by code (new project, old one kept, no undo steps, plays right away);
# 🗂 Phân cảnh: scene cards, drag a card onto another = move the scene (one undo step), 1-line note f.sn saved + reloaded
srv = subprocess.Popen([sys.executable,'-m','http.server','9895'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9895/index.html'); await pg.wait_for_timeout(1000)
        check('welcome offers 🧩 Từ mẫu', await pg.locator('.dlg .btns >> text=Từ mẫu').count() == 1)
        await pg.click('.dlg .btns >> text=Từ mẫu'); await pg.wait_for_timeout(400)
        check('3 template cards with pictures', await pg.evaluate("document.querySelectorAll('[data-tpl]').length===3 && [...document.querySelectorAll('.tplCard img')].every(i=>i.src.startsWith('data:image/png'))"))
        old = await pg.evaluate("curProjId")
        await pg.click('[data-tpl=intro]')
        await pg.wait_for_function("S.projName.includes('Mở đầu') && S.frames.length===12 && !document.querySelector('.ov')", timeout=20000)
        r = await pg.evaluate("""(async()=>({ n: S.frames.length, txt: S.frames.every(f=>(f.texts||[]).some(t=>t.str==='TÊN KÊNH' && t.an==='pop')), pt: S.frames.every(f=>f.pt && f.pt.k==='confetti'),
          chars: ppRoots().length, undo: undoStack.length, cam: !!S.frames[0].cam, scene: S.frames[0].scene, list: (await projIndex()).length, dur: frameStartTimes()[S.frames.length] }))()""")
        print('intro', r)
        check('intro: 12 frames, 3 s, text pops, confetti, 1 character, camera', r['n'] == 12 and abs(r['dur'] - 3) < 1e-6 and r['txt'] and r['pt'] and r['chars'] == 1 and r['cam'])
        check('new project, old one kept, nothing to undo', r['undo'] == 0 and r['list'] >= 2 and await pg.evaluate(f"curProjId !== {old!r}"))
        await pg.evaluate("startPlay()"); await pg.wait_for_timeout(1200)
        check('▶ plays right away', await pg.evaluate("playing && playIdx > 0")); await pg.evaluate("stopPlay()")
        # ---------- Hỏi – đáp ----------
        await pg.evaluate("tplCreate('qa')"); await pg.wait_for_function("S.projName.includes('Hỏi') && S.frames.length===16 && !document.querySelector('.ov')", timeout=20000)
        r = await pg.evaluate("({ chars: ppRoots().length, sc: sceneList().map(s=>[s.name, s.a, S.frames[s.a].sn]), xs: ppRoots().map(r=>ppQ(S.frames[0], r.id).dx||0) })")
        print('qa', r)
        check('Hỏi – đáp: 2 characters apart, 2 scenes with notes', r['chars'] == 2 and abs(r['xs'][0] - r['xs'][1]) > 300 and [s[0] for s in r['sc']] == ['Hỏi', 'Đáp'] and all(s[2] for s in r['sc']))
        await pg.screenshot(path='mau_hoi_dap.png')
        # ---------- Pha bóng hài ----------
        await pg.evaluate("tplCreate('ball')"); await pg.wait_for_function("S.projName.includes('bóng') && !document.querySelector('.ov')", timeout=20000)
        await pg.wait_for_timeout(300)
        r = await pg.evaluate("({ n: S.frames.length, sc: sceneList().map(s=>s.name), undo: undoStack.length, flash: S.frames.some(f=>f.flash), sfx: (S.audio.sfx||[]).length })")
        print('ball', r)
        check('Pha bóng hài: 16 frames, ball gag (flash + sounds), 2 scenes, nothing to undo', r['n'] == 16 and r['flash'] and r['sfx'] >= 2 and r['sc'] == ['Chờ bóng', 'Bóng vào mặt'] and r['undo'] == 0)
        # ---------- 🗂 Phân cảnh on the Hỏi – đáp project ----------
        await pg.evaluate("tplCreate('qa')"); await pg.wait_for_function("S.projName.includes('Hỏi') && S.frames.length===16 && !document.querySelector('.ov')", timeout=20000)
        await pg.evaluate("void storyboardDialog()"); await pg.wait_for_selector('.sbCard')
        check('2 scene cards with picture + note', await pg.evaluate("document.querySelectorAll('.sbCard').length===2 && document.querySelector('.sbCard img').src.startsWith('data:image') && document.querySelector('[data-sbn=\"0\"]').textContent.includes('hỏi')"))
        await pg.screenshot(path='phan_canh.png')
        # drag card 2 onto card 1 (touch pointer events)
        a = await pg.evaluate("(()=>{const r=document.querySelectorAll('.sbCard')[1].querySelector('img').getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2]})()")
        t = await pg.evaluate("(()=>{const r=document.querySelectorAll('.sbCard')[0].querySelector('img').getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2]})()")
        await pg.evaluate("""([a, t]) => { const c = document.querySelectorAll('.sbCard')[1]; const ev = (k, x, y) => new PointerEvent(k, { pointerId: 3, pointerType: 'touch', clientX: x, clientY: y, bubbles: true });
          c.dispatchEvent(ev('pointerdown', a[0], a[1])); for (let s = 1; s <= 8; s++) c.dispatchEvent(ev('pointermove', a[0] + (t[0] - a[0]) * s / 8, a[1] + (t[1] - a[1]) * s / 8)); c.dispatchEvent(ev('pointerup', t[0], t[1])); }""", [a, t])
        await pg.wait_for_timeout(600)
        check('drag = scene Đáp moved first', await pg.evaluate("sceneList().map(s=>s.name).join()==='Đáp,Hỏi' && S.frames[0].sn.includes('trả lời')"))
        check('board reopens after the move', await pg.evaluate("document.querySelectorAll('.sbCard').length===2"))
        await pg.click('.ov .btns >> text=Xong'); await pg.wait_for_timeout(200)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('one undo puts the order back', await pg.evaluate("sceneList().map(s=>s.name).join()==='Hỏi,Đáp'"))
        # tap the note → edit
        await pg.evaluate("void storyboardDialog()"); await pg.wait_for_selector('.sbCard')
        await pg.click('[data-sbn="1"]'); await pg.wait_for_selector('#sbNoteIn')
        await pg.fill('#sbNoteIn', 'Cười lớn rồi bỏ chạy'); await pg.click('.ov .btns >> text=Xong'); await pg.wait_for_timeout(500)
        check('note saved on the scene start', await pg.evaluate("S.frames[sceneList()[1].a].sn==='Cười lớn rồi bỏ chạy' && document.querySelector('[data-sbn=\"1\"]').textContent.includes('Cười lớn')"))
        await pg.click('.ov .btns >> text=Xong'); await pg.wait_for_timeout(200)
        # tap a picture = go to that scene
        await pg.evaluate("void storyboardDialog()"); await pg.wait_for_selector('.sbCard')
        await pg.evaluate("""(()=>{ const c = document.querySelectorAll('.sbCard')[1], r = c.querySelector('img').getBoundingClientRect(), ev = k => new PointerEvent(k, { pointerId: 4, pointerType: 'touch', clientX: r.x + 20, clientY: r.y + 20, bubbles: true }); c.dispatchEvent(ev('pointerdown')); c.dispatchEvent(ev('pointerup')); })()""")
        await pg.wait_for_timeout(400)
        check('tap picture = go to the scene', await pg.evaluate("S.cur===8 && !document.querySelector('.ov')"))
        await pg.evaluate("(async()=>{ await saveProject(); })()"); await pg.wait_for_timeout(1000)
        await pg.reload(); await pg.wait_for_timeout(1800)
        check('notes survive reload', await pg.evaluate("S.frames[0].sn && S.frames[8].sn==='Cười lớn rồi bỏ chạy'"))
        print('ERR', errs); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
