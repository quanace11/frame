# Thanh tuỳ chọn (docs/ui-rules.md, Giao diện 3/5): thanh trên = ↶ ↷ | tuỳ chọn của CÔNG CỤ ĐANG CHỌN (≤ 8, theo thứ tự
# kiểu → cỡ → độ đậm → màu → công tắc → Thêm…) | Dự án, lưu, ☁, Menu. Ghép không hiện cỡ bút (trừ khi ✎ Vẽ lại mảnh).
# Màn dọc: 1 hàng, phần tuỳ chọn cuộn ngang. iPad ngang + dọc, có cảm ứng.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','9942'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok):
    print(name, ok)
    if not ok: fails.append(name)
BOX = "(s=>{const r=document.querySelector(s).getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,r:r.right}})"
# điều khiển đang hiện trong phần tuỳ chọn (nhóm Màu / Lớp tính là 1, cả khi màn ngang trải chúng ra bằng display:contents)
VIS = """(()=>{const on=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  return [...document.querySelectorAll('#topOpts > *')].filter(e=>e.id!=='moreHold'&&(getComputedStyle(e).display==='contents'?[...e.children].some(on):on(e))).map(e=>e.id)})()"""
IDS = ['brushBtn','sizeIn','opIn','curColor','dropBtn','autoColBtn','gapBtn','favSw','favAddBtn','layerBg','layerCol','layerChar','layerPP','layerVec',
       'refGrp','bgMenuBtn','bgHold','shapeBtn','clipBtn','symBtn','snapBtn','pressBtn','wizBtn','aiFxBtn','aiCharBtn','assetBtn','projBtn','saveState','syncState','menuBtn','topHide']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for nm, (w, h) in {'ngang': (1180, 820), 'ngang1366': (1366, 1024), 'doc': (820, 1180)}.items():
            pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:9942/index.html'); await pg.wait_for_timeout(1000)
            await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
            check(f'{nm}: every old id still there', await pg.evaluate(f"{IDS}.every(i=>document.getElementById(i))"))
            want = {'brush': ['brushBtn', 'sizeGrp', 'opGrp', 'palette', 'layerGrp', 'shapeBtn', 'clipBtn', 'moreBtn'],
                    'eraser': ['brushBtn', 'sizeGrp', 'opGrp', 'layerGrp', 'moreBtn'],
                    'fill': ['palette', 'layerGrp', 'moreBtn'], 'pick': ['palette', 'layerGrp', 'moreBtn'],
                    'lasso': ['layerGrp', 'moreBtn'], 'vedit': ['sizeGrp', 'palette', 'layerGrp', 'moreBtn'],
                    'puppet': ['moreBtn'], 'fx': ['moreBtn']}
            for t, ids in want.items():
                await pg.evaluate(f"setTool('{t}')"); await pg.wait_for_timeout(120)
                vis = await pg.evaluate(VIS)
                check(f'{nm} {t}: only its own options {vis}', vis == ids)
                check(f'{nm} {t}: ≤ 8 controls', len(vis) <= 8)
                th = await pg.evaluate("document.getElementById('top').getBoundingClientRect().height")
                lim = 64 if nm == 'doc' else (64 if t in ('puppet', 'fx', 'lasso') else (112 if nm == 'ngang1366' else 150))
                check(f'{nm} {t}: top bar height {th:.0f} ≤ {lim}', th <= lim)
                check(f'{nm} {t}: app not pushed sideways', await pg.evaluate("document.getElementById('app').scrollLeft===0&&document.documentElement.scrollWidth<=innerWidth"))
                mb = await pg.evaluate(BOX, '#menuBtn'); pb = await pg.evaluate(BOX, '#projBtn'); ub = await pg.evaluate(BOX, '#undoBtn')
                check(f'{nm} {t}: ↶ first, Dự án + Menu at the right, on screen', ub['x'] < pb['x'] < mb['x'] and mb['r'] <= w and mb['r'] > w - 260 and mb['b'] <= th + 2 and ub['y'] < 60)
            # ✎ Vẽ lại mảnh uses the bar's size / opacity / colour
            await pg.evaluate("setTool('puppet'); ppPaint='brush'; ppSyncBar()"); await pg.wait_for_timeout(100)
            check(f'{nm}: Ghép + ✎ Vẽ lại mảnh shows size/opacity/colour', await pg.evaluate(VIS) == ['brushBtn', 'sizeGrp', 'opGrp', 'palette', 'moreBtn'])
            await pg.evaluate("ppPaint='fill'; ppSyncBar()")
            check(f'{nm}: ✎ đổ màu shows colour only', await pg.evaluate(VIS) == ['palette', 'moreBtn'])
            await pg.evaluate("ppPaint=null; ppSyncBar()")
            check(f'{nm}: Ghép alone: no size', 'sizeGrp' not in await pg.evaluate(VIS))
            if nm == 'doc':
                await pg.evaluate("setTool('brush')")
                check('doc: options scroll sideways in one row', await pg.evaluate("(()=>{const o=document.getElementById('topOpts'); return o.scrollWidth>o.clientWidth+20 && getComputedStyle(o).overflowX==='auto' && getComputedStyle(o).flexWrap==='nowrap'})()"))
            # Thêm…
            await pg.evaluate("setTool('brush')"); await pg.click('#moreBtn'); await pg.wait_for_timeout(200)
            ids = await pg.evaluate("[...document.querySelectorAll('.morePop .more-row > button')].map(b=>b.id)")
            check(f'{nm}: Thêm… for Bút {ids}', ids == ['symBtn', 'snapBtn', 'pressBtn', 'wizBtn', 'assetBtn'])
            pb2 = await pg.evaluate(BOX, '.morePop')
            check(f'{nm}: Thêm… on screen', pb2['x'] >= 0 and pb2['r'] <= w and pb2['b'] <= h)
            check(f'{nm}: every row has a name + a note', await pg.evaluate("[...document.querySelectorAll('.morePop .more-row')].every(r=>r.querySelector('button').innerText.trim().length>1&&r.querySelector('span').textContent.length>3)"))
            s0 = await pg.evaluate('S.sym|0'); await pg.click('.morePop #symBtn'); await pg.wait_for_timeout(100)
            check(f'{nm}: Đối xứng toggles, box stays open', await pg.evaluate('S.sym|0') != s0 and await pg.is_visible('.morePop'))
            await pg.evaluate("S.sym=0; syncShapeBtns()")
            await pg.evaluate("setTool('eraser')"); await pg.wait_for_timeout(100)
            check(f'{nm}: changing tool closes Thêm…, buttons go back', not await pg.is_visible('.morePop') and await pg.evaluate("document.getElementById('symBtn').parentElement.id==='moreHold'"))
            await pg.click('#moreBtn'); await pg.wait_for_timeout(150)
            check(f'{nm}: Thêm… for Tẩy (no Hút nét)', await pg.evaluate("[...document.querySelectorAll('.morePop .more-row > button')].map(b=>b.id)") == ['symBtn', 'pressBtn', 'wizBtn', 'assetBtn'])
            await pg.click('.morePop #wizBtn'); await pg.wait_for_timeout(300)
            check(f'{nm}: Làm nhanh opens from Thêm…', await pg.is_visible('#wizSteps') and not await pg.evaluate("!!document.querySelector('.morePop')"))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
            await pg.evaluate("setTool('brush')")
            await pg.screenshot(path=f'thanh_tuy_chon_{nm}.png')
            await pg.click('#moreBtn'); await pg.wait_for_timeout(150); await pg.screenshot(path=f'thanh_tuy_chon_{nm}_them.png')
            await pg.close()
        print('ERR', errs + fails); await b.close()
asyncio.run(main()); srv.kill()
