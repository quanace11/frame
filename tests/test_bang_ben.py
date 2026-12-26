# Bảng bên (docs/ui-rules.md, Giao diện 4/5): 3 tab Thuộc tính · Layer · Kho trong #lyrPanel (giữ id), nút "Bảng" (#lyrBtn) ở
# thanh trên chứ không ở thanh công cụ; màn ngang bên phải (bảng Ghép sang trái), màn dọc tấm trượt từ dưới, bảng công cụ nằm
# trên nó. Thuộc tính: số kéo ngang để đổi (1 bước hoàn tác), chạm 2 lần để gõ, ◆ = keyframe; nhóm gập nhớ trạng thái.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9943'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok):
    print(name, ok)
    if not ok: fails.append(name)
BOX = "(s=>{const r=document.querySelector(s).getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,r:r.right}})"
FIG = "(()=>{const c=makeCanvas(200,400),x=c.getContext('2d');x.fillStyle='#e53935';x.fillRect(20,20,160,360);return imgToLayer(c,null,'A')})()"
FEET = "(()=>{const f=curFrame(),rid=ppSel,b=ppBoxOf(f,rid),p=mApply(b.M,(b.x0+b.x1)/2,b.y1);return [p.x,p.y]})()"
async def drag(pg, sel, dx):
    r = await pg.evaluate(BOX, sel); x, y = r['x'] + r['w'] / 2, r['y'] + r['h'] / 2
    await pg.mouse.move(x, y); await pg.mouse.down()
    for i in range(1, 11): await pg.mouse.move(x + dx * i / 10, y); await pg.wait_for_timeout(16)
    await pg.mouse.up(); await pg.wait_for_timeout(150)
async def dbl_type(pg, sel, val):
    await pg.click(sel); await pg.wait_for_timeout(60); await pg.click(sel); await pg.wait_for_timeout(150)
    await pg.fill('.sdIn', str(val)); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for nm, (w, h) in {'ngang': (1180, 820), 'doc': (820, 1180)}.items():
            pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:9943/index.html'); await pg.wait_for_timeout(1000)
            await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
            check(f'{nm}: Bảng button on the top bar, not a tool', await pg.evaluate("!!document.getElementById('lyrBtn').closest('#topRight') && !document.querySelector('#rail #lyrBtn')"))
            check(f'{nm}: ≤ 10 tools on the rail', await pg.evaluate("[...document.querySelectorAll('#rail .tool')].filter(e=>e.offsetWidth&&e.id!=='railHide').length") <= 10)
            await pg.click('#lyrBtn'); await pg.wait_for_timeout(250)
            check(f'{nm}: Bảng opens', await pg.is_visible('#lyrPanel'))
            check(f'{nm}: 3 tabs in order', await pg.evaluate("[...document.querySelectorAll('#lyrPanel .sdTab')].map(b=>b.textContent).join('|')") == 'Thuộc tính|Layer|Kho')
            sr = await pg.evaluate(BOX, '#stage'); lp = await pg.evaluate(BOX, '#lyrPanel')
            if nm == 'ngang': check('ngang: panel docks on the right, full height', lp['x'] > sr['x'] + sr['w'] * 0.6 and lp['h'] > sr['h'] * 0.85)
            else: check('doc: panel is a sheet at the bottom, full width', lp['b'] >= sr['b'] - 2 and lp['w'] > sr['w'] * 0.9 and lp['h'] <= sr['h'] * 0.4)
            fx = await pg.evaluate('[vtx/DPR, (W*vs+vtx)/DPR, vty/DPR, (H*vs+vty)/DPR]')
            if nm == 'ngang': check('ngang: frame stays left of the panel', fx[1] <= lp['x'] - sr['x'] + 2)
            else: check('doc: frame stays above the sheet', fx[3] <= lp['y'] - sr['y'] + 2)
            # Kho
            await pg.click('.sdTab[data-sd=kho]'); await pg.wait_for_timeout(400)
            check(f'{nm}: Kho tab = 📚 Kho chung (6 tabs + search)', await pg.evaluate("document.querySelectorAll('#libTabs [data-libtab]').length") == 6 and await pg.is_visible('#libQ'))
            await pg.click('#libTabs [data-libtab=asset]'); await pg.wait_for_timeout(500)
            await pg.click('#assetBtn'); await pg.wait_for_timeout(400)
            check(f'{nm}: 🎨 Kho hình opens from the Kho tab', await pg.evaluate("!!document.querySelector('.ov')"))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
            await pg.click('#libTabs [data-libtab=char]'); await pg.wait_for_timeout(500)
            await pg.click('[data-kho=char]'); await pg.wait_for_timeout(500)
            check(f'{nm}: 🧍 Kho nhân vật opens', await pg.evaluate("!!document.querySelector('.ov')"))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
            # Thuộc tính: nothing chosen = the frame
            await pg.click('.sdTab[data-sd=props]'); await pg.wait_for_timeout(150)
            check(f'{nm}: no layer chosen = frame properties', await pg.evaluate("[...document.querySelectorAll('#sdProps .sdNum')].map(e=>e.dataset.k).join()") == 'dur,cz,cr,bb')   # + 🎥 Camera (tính năng 8)
            d0 = await pg.evaluate('curFrame().dur'); await drag(pg, '.sdNum[data-k=dur]', 50)
            check(f'{nm}: drag the duration sideways', abs(await pg.evaluate('curFrame().dur') - d0 - 500) < 30)
            # a layer
            await pg.evaluate(FIG); await pg.wait_for_timeout(500); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
            await pg.evaluate("sdOpen('props')"); await pg.wait_for_timeout(200)
            check(f'{nm}: layer chosen = its X, Y, size, turn', await pg.evaluate("[...document.querySelectorAll('#sdProps .sdNum')].map(e=>e.dataset.k).join()") == 'x,y,s,r,ca,cb,ck,dur,cz,cr,bb')   # + 🎨 Màu theo bản thể (tính năng 12)
            check(f'{nm}: ◆ beside each animatable number', await pg.evaluate("document.querySelectorAll('#sdProps .sdKey').length") == 10)   # x y s r + 🎨 độ rõ, độ sáng, mức nhuộm + camera zoom + nghiêng + 🌫 mờ nền
            x0 = await pg.evaluate('(curFrame().pp[ppSel]||{}).dx||0'); await drag(pg, '.sdNum[data-k=x]', 40)
            check(f'{nm}: drag X moves the layer', abs(await pg.evaluate('curFrame().pp[ppSel].dx') - x0 - 80) < 6)
            await pg.evaluate('undo()'); await pg.wait_for_timeout(200)
            check(f'{nm}: one undo puts it back', abs((await pg.evaluate('(curFrame().pp[ppSel]||{}).dx||0')) - x0) < 1)
            feet0 = await pg.evaluate(FEET)
            await dbl_type(pg, '.sdNum[data-k=s]', 50)
            check(f'{nm}: type 50% = half size', abs(await pg.evaluate('curFrame().pp[ppSel].sx') - 0.5) < 0.01)
            feet1 = await pg.evaluate(FEET)
            check(f'{nm}: size keeps the feet in place', abs(feet0[0] - feet1[0]) < 2 and abs(feet0[1] - feet1[1]) < 2)
            await dbl_type(pg, '.sdNum[data-k=r]', 30)
            check(f'{nm}: type a turn', abs(await pg.evaluate('curFrame().pp[ppSel].r') - 30) < 0.5)
            check(f'{nm}: number shows the new value', '30' in await pg.inner_text('.sdNum[data-k=r]'))
            # ◆ on a 2nd frame (auto) → keyframe
            await pg.evaluate("insertFrames(S.cur+1,[frameCopyOf(curFrame())]); selectFrame(S.cur+1); lgSetKey(false)"); await pg.wait_for_timeout(300)
            check(f'{nm}: ◇ on an auto frame', await pg.evaluate("!document.querySelector('#sdProps .sdKey').classList.contains('on')"))
            await pg.click('#sdProps .sdKey'); await pg.wait_for_timeout(250)
            check(f'{nm}: ◆ makes it a keyframe', await pg.evaluate("ppLayerKey(curFrame(), ppSel) && document.querySelector('#sdProps .sdKey').classList.contains('on')"))
            # groups fold and remember
            await pg.click('.sdGrp[data-g=layer] > summary'); await pg.wait_for_timeout(150)
            check(f'{nm}: group folds + remembered', await pg.evaluate("JSON.parse(localStorage.getItem('fs-sd-groups')||'{}').layer===false"))
            await pg.evaluate("sdPropsSync(true)")
            check(f'{nm}: folded after redraw', await pg.evaluate("!document.querySelector('.sdGrp[data-g=layer]').open"))
            await pg.click('.sdGrp[data-g=layer] > summary'); await pg.wait_for_timeout(150)
            # tool panel + sheet don't overlap in portrait
            if nm == 'doc':
                pb = await pg.evaluate(BOX, '#ppbar'); lp = await pg.evaluate(BOX, '#lyrPanel')
                check('doc: Ghép panel sits above the sheet', pb['b'] <= lp['y'] + 2)
            else:
                pb = await pg.evaluate(BOX, '#ppbar'); lp = await pg.evaluate(BOX, '#lyrPanel')
                check('ngang: Ghép panel on the left, Bảng on the right', pb['r'] < lp['x'])
            await pg.screenshot(path=f'bang_ben_{nm}.png')
            await pg.click('#lyrClose'); await pg.wait_for_timeout(150)
            check(f'{nm}: ✕ closes', not await pg.is_visible('#lyrPanel'))
            await pg.close()
        print('ERR', errs + fails); await b.close()
asyncio.run(main()); srv.kill()
