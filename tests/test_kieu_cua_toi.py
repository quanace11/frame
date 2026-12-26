import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 💾 Kiểu của tôi: chữ, camera, hiệu ứng, chuyển cảnh (ROADMAP 61, fx/my-styles.js)
PORT = 9900
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
NOCLS = "document.querySelectorAll('.tabhide').forEach(e => e.classList.remove('tabhide'))"

async def save_dialog(pg, name):
    await pg.wait_for_selector('#msName'); await pg.fill('#msName', name)
    await pg.click('.dlg .btns >> text=💾 Lưu'); await pg.wait_for_timeout(250)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1180, 'height': 820}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(3): await pg.click('#addBtn')
        ok('4 rows, one per tab', await pg.evaluate("[...document.querySelectorAll('.msRow')].map(r => r.dataset.tab).join()") == 'text,cam,look,trans')
        ok('each row has ＋ Lưu kiểu này', await pg.evaluate("document.querySelectorAll('.msRow .msAdd').length") == 4)
        # ---------- text ----------
        await pg.evaluate("""(()=>{ S.cur = 0; const f = S.frames[0]; f.texts = [{ id: 'ta', str: 'WOW', x: 500, y: 500, size: 140, color: '#ff3b3b', style: 'shout', rot: 8, an: 'pop', lp: 'shake' }];
          for (let i = 1; i < 3; i++) S.frames[i].texts = [{ id: 'tb', str: 'Hi', x: 400, y: 900, size: 80, color: '#fff', style: 'caption', rot: 0 }]; fxSel = null; })()""")
        await pg.evaluate("void msAdd('text')"); await pg.wait_for_timeout(200)
        ok('nothing chosen: no dialog', not await pg.is_visible('#msName'))
        await pg.evaluate("fxSel = 'ta'; void msAdd('text')"); await save_dialog(pg, 'Hét đỏ')
        e = await pg.evaluate("msList('text')[0]")
        ok('text style saved without words / place', e['n'] == 'Hét đỏ' and e['d'].get('style') == 'shout' and e['d'].get('an') == 'pop' and 'str' not in e['d'] and 'x' not in e['d'] and 'id' not in e['d'])
        ok('tile shows', 'Hét đỏ' in (await pg.evaluate("[...document.querySelectorAll('.msRow[data-msg=text] .msTile')].map(b => b.textContent).join()")))
        # apply to the other text: its whole run (frames 1–2)
        await pg.evaluate("(async()=>{ await selectFrame(1); fxSel = 'tb'; })()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('.msRow[data-msg=text] .msTile').click()"); await pg.wait_for_timeout(700)
        r = await pg.evaluate("[1, 2].map(i => { const t = S.frames[i].texts[0]; return [t.str, t.style, t.color, t.size, t.an, t.x]; })")
        ok('applied to the run, words + place kept', r == [['Hi', 'shout', '#ff3b3b', 140, 'pop', 400]] * 2)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('undo text style', await pg.evaluate("S.frames[2].texts[0].style") == 'caption')
        # no text chosen → next new text
        await pg.evaluate("fxSel = null; msApply('text', msList('text')[0].id)")
        ok('next new text takes it', await pg.evaluate("msTextNext().style") == 'shout' and await pg.evaluate("Object.keys(msTextNext()).length") == 0)
        # ---------- camera ----------
        await pg.evaluate("(async()=>{ await selectFrame(0); const f = curFrame(); f.cam = { z: 2, x: 300, y: 600, tr: 'smooth', d: 1.5, e: 'crash', hit: 1 }; scheduleSave(); })()"); await pg.wait_for_timeout(600)
        await pg.evaluate("void msAdd('cam')"); await save_dialog(pg, 'Đẩy giật')
        d = await pg.evaluate("msList('cam')[0].d")
        ok('camera move saved (no place)', d == {'z': 2, 'tr': 'smooth', 'd': 1.5, 'e': 'crash', 'hit': 1})
        await pg.evaluate("(async()=>{ await selectFrame(2); })()"); await pg.wait_for_timeout(200)
        n0 = await pg.evaluate("undoStack.length")
        await pg.evaluate("msApply('cam', msList('cam')[0].id)"); await pg.wait_for_timeout(100)
        c = await pg.evaluate("S.frames[2].cam")
        ok('camera applied at frame 3', c['z'] == 2 and c['tr'] == 'smooth' and c['e'] == 'crash' and c['d'] == 1.5)
        ok('camera = 1 undo step', await pg.evaluate("undoStack.length") == n0 + 1)
        await pg.evaluate("undo()"); ok('undo camera', await pg.evaluate("!S.frames[2].cam"))
        # ---------- look ----------
        await pg.evaluate("(async()=>{ await selectFrame(0); const f = curFrame(); f.sl = { k: 'h', c: '#fff' }; f.flt = 'bw'; scheduleSave(); })()"); await pg.wait_for_timeout(600)
        await pg.evaluate("void msAdd('look')"); await save_dialog(pg, 'Hồi tưởng')
        ok('look saved', await pg.evaluate("Object.keys(msList('look')[0].d).sort().join()") == 'flt,sl')
        await pg.evaluate("(async()=>{ await selectFrame(1); S.lookOpt.n = 2; S.frames[1].ghost = { n: 2 }; })()"); await pg.wait_for_timeout(200)
        await pg.evaluate("msApply('look', msList('look')[0].id)")
        r = await pg.evaluate("S.frames.map(f => [f.flt || '', f.sl ? f.sl.k : '', f.ghost ? 1 : 0])")
        ok('look applied to 2 frames from here (other look keys cleared)', r == [['bw', 'h', 0], ['bw', 'h', 0], ['bw', 'h', 0], ['', '', 0]])
        # ---------- transition ----------
        await pg.evaluate("(async()=>{ await selectFrame(0); S.trOpt.at = 'out'; trSet('dip'); curFrame().tre.d = 1.2; })()"); await pg.wait_for_timeout(200)
        await pg.evaluate("void msAdd('trans')"); await save_dialog(pg, 'Mờ chậm')
        await pg.evaluate("(async()=>{ await selectFrame(2); })()"); await pg.wait_for_timeout(100)
        await pg.evaluate("msApply('trans', msList('trans')[0].id)")
        ok('transition applied at frame 3', await pg.evaluate("S.frames[2].tre && S.frames[2].tre.k === 'dip' && S.frames[2].tre.d === 1.2"))
        # ---------- rename / delete / kept on this device ----------
        await pg.evaluate("void msManage('look', msList('look')[0].id)"); await pg.wait_for_selector('#msName')
        await pg.fill('#msName', 'Hồi tưởng xưa'); await pg.click('.dlg .btns >> text=✓ Đổi tên'); await pg.wait_for_timeout(200)
        ok('rename', await pg.evaluate("msList('look')[0].n") == 'Hồi tưởng xưa')
        await pg.evaluate("void msManage('trans', msList('trans')[0].id)"); await pg.wait_for_selector('#msName')
        await pg.click('.dlg .btns >> text=🗑 Xoá'); await pg.wait_for_timeout(200)
        ok('delete', await pg.evaluate("msList('trans').length") == 0)
        await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.evaluate("MS.ready")
        ok('kept after reload (all projects)', await pg.evaluate("[msList('text').length, msList('cam').length, msList('look').length, msList('trans').length].join()") == '1,1,1,0')
        ok('tiles after reload', await pg.evaluate("document.querySelectorAll('.msRow .msTile').length") == 3)
        ok('find entry', await pg.evaluate("FEATURES.some(x => x.id === 'mystyle')"))
        await b.close()
    print('ERR', fails + errs)

asyncio.run(main())
