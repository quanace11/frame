# ⌨ Phím tắt: bảng phím tắt (?), phím mới cho frame / cỡ bút / lớp / zoom / nhân vật ghép, chạm 4 ngón = phát, phím trong 🦴 Xưởng
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9871'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, cond):
    print(('PASS ' if cond else 'FAIL ') + name)
    if not cond: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9871/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        ev = pg.evaluate; kb = pg.keyboard
        # ? opens the cheat sheet, Esc closes it
        await kb.press('?'); await pg.wait_for_timeout(200)
        ok('? opens cheat sheet', await ev("!!document.querySelector('.sc-dlg') && document.querySelectorAll('.sc-row').length > 30"))
        await pg.screenshot(path='phim_tat_bang.png')
        await kb.press('Escape'); await pg.wait_for_timeout(150)
        ok('Esc closes it', await ev("!document.querySelector('.ov')"))
        # frames: N = blank, D = duplicate, Home / End, Shift+Delete
        n0 = await ev('S.frames.length')
        await kb.press('n'); await pg.wait_for_timeout(300); await kb.press('d'); await pg.wait_for_timeout(300)
        ok('N + D add 2 frames', await ev('S.frames.length') == n0 + 2)
        await kb.press('Home'); await pg.wait_for_timeout(150); ok('Home = first', await ev('S.cur') == 0)
        await kb.press('End'); await pg.wait_for_timeout(150); ok('End = last', await ev('S.cur') == n0 + 1)
        async def until(js):
            try: await pg.wait_for_function(js, timeout=8000); return True
            except Exception: return False
        await kb.press('Shift+Delete'); ok('Shift+Delete removes frame', await until(f'S.frames.length == {n0 + 1}'))
        await pg.wait_for_timeout(300)
        await kb.press('Control+z'); ok('undo brings it back', await until(f'S.frames.length == {n0 + 2}')); await pg.wait_for_timeout(300)
        # brush size [ ]
        await kb.press('b'); s0 = await ev('curSize()')
        await kb.press(']'); s1 = await ev('curSize()'); await kb.press('['); await kb.press('['); s2 = await ev('curSize()')
        ok('] bigger, [ smaller', s1 > s0 and s2 < s1)
        # layers 1-4
        res = []
        for k, l in [('1','vec'),('2','char'),('3','col'),('4','bg')]:
            await kb.press(k); res.append(await ev('S.layer') == l)
        ok('1-4 pick layers', all(res)); await kb.press('2')
        # zoom
        v0 = await ev('vs'); await kb.press('='); v1 = await ev('vs'); await kb.press('0'); v2 = await ev('vs')
        ok('= zooms in, 0 fits', v1 > v0 * 1.1 and abs(v2 - v0) < 1e-6)
        # puppet keys
        await ev("kitAdd()"); await pg.wait_for_timeout(600)
        await kb.press('x'); ok('X = puppet + Cả nhóm', await ev("S.tool === 'puppet' && ppDrag === 'box'"))
        await kb.press('j'); ok('J = Tạo dáng', await ev("ppDrag === 'bone'"))
        k0 = await ev('ppIsKey(curFrame())'); await kb.press('k'); await pg.wait_for_timeout(150)
        ok('K toggles keyframe', await ev('ppIsKey(curFrame())') != k0); await kb.press('k'); await pg.wait_for_timeout(150)
        await kb.press('w'); ok('W = Kéo tới chỗ mới', await ev('ppWalkPick')); await kb.press('w')
        rid = await ev('ppSelChar()')
        await kb.press('h'); await pg.wait_for_timeout(150); ok('H hides character here', await ev(f"!!ppOffAt(curFrame(), '{rid}')"))
        await kb.press('h'); await pg.wait_for_timeout(150)
        # keyframes: frames 0 and 2 are keys, 1 auto → Shift+→ from 0 lands on 2
        await ev("S.frames.forEach((f,i)=>{ f.ppKey = i !== 1; if (f.ppK) delete f.ppK; }); selectFrame(0)"); await pg.wait_for_timeout(200)
        await kb.press('Shift+ArrowRight'); await pg.wait_for_timeout(200); ok('Shift+→ = next keyframe', await ev('S.cur') == 2)
        await kb.press('Shift+ArrowLeft'); await pg.wait_for_timeout(200); ok('Shift+← = previous keyframe', await ev('S.cur') == 0)
        lyr0 = await ev('!!S.lyrOpen'); await kb.press('y'); await pg.wait_for_timeout(150); ok('Y toggles Layer panel', await ev('!!S.lyrOpen') != lyr0); await kb.press('y')
        await kb.press('s'); ok('S toggles Chọn nhiều', await ev('!!mselOn')); await kb.press('s')
        # 4-finger tap = play
        await ev('''(()=>{const v=document.getElementById('view'),r=v.getBoundingClientRect();
          const mk=(t,id)=>new PointerEvent(t,{pointerId:40+id,pointerType:'touch',clientX:r.left+200+id*40,clientY:r.top+300,bubbles:true,cancelable:true});
          for(let i=0;i<4;i++) v.dispatchEvent(mk('pointerdown',i)); for(let i=0;i<4;i++) v.dispatchEvent(mk('pointerup',i));})()''')
        await pg.wait_for_timeout(800); ok('4-finger tap plays', await ev('playing')); await ev('stopPlay()')
        # 🦴 Xưởng: 2 = Xương, A = Tự ghép (no pieces → just no error)
        await ev('rsOpen()'); await pg.wait_for_timeout(500)
        await kb.press('2'); ok('studio 2 = bone mode', await ev("RS && RS.mode === 'bone'"))
        ok('studio keys do not change app layer', await ev("S.layer === 'char'"))
        await kb.press('a'); await pg.wait_for_timeout(200)
        await kb.press('Escape'); await pg.wait_for_timeout(400)
        # Menu has the entry
        await pg.click('#menuBtn'); await pg.click('[data-m=keys]'); await pg.wait_for_timeout(200)
        ok('Menu → ⌨ opens sheet', await ev("!!document.querySelector('.sc-dlg')")); await kb.press('Escape')
        await b.close()
        print('ERR', errs + fails)
asyncio.run(main())
