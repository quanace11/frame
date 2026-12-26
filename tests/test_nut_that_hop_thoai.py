import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9641'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Bấm nút THẬT trong hộp thoại (không gọi thẳng hàm bên trong): 🤺 "Dùng nhân vật này" phải dựng với đúng nhân vật đã chọn;
# 🥢 Ghép hai vai: nhấn trên hai hàng rồi thả tay ở ngoài thì hai hàng vẫn chạm được; bảng 🥢 đang mở thì 5 API ngoài báo BUSY.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = await b.new_page(viewport={'width': 1280, 'height': 800}); pg.set_default_timeout(15000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        await pg.goto('http://localhost:9641/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'Nut that')"); await pg.wait_for_function("W===1280&&S.frames.length===1")
        R = await ev("""async()=>{for(const fp of KIT_FIGHTERS) await kitAdd({...kitOpt,c:fp.c,fighter:true}); const R=bthChars().map(c=>c.group[0].id); await selectFrame(0); R.forEach((r,n)=>{ppQ(curFrame(),r).dx=(n?1:-1)*W*.1;}); curFrame().ver++; histFlush(); return R;}"""); ok(len(R) >= 2, f'có {len(R)} nhân vật')

        # --- 🤺 Bài thử kiếm và chưởng: chọn ngược với mặc định để biết nút mang đúng lựa chọn ---
        n0 = await ev("S.frames.length"); await ev("()=>{menuRun('msample');}"); await pg.wait_for_selector('#mspA'); d = await ev("[mspA.value,mspB.value]")
        await pg.select_option('#mspA', d[1]); await pg.select_option('#mspB', d[0]); await pg.get_by_role('button', name='Dùng nhân vật này').click()
        try: await pg.get_by_role('button', name='Phát thử').wait_for()
        except Exception: ok(False, 'bấm "Dùng nhân vật này" mà không dựng gì')
        r = await ev("[S.frames.length,MSP_OUT.sword.r,MSP_OUT.palm.r]"); ok(r == [n0 + 95, d[1], d[0]], f'"Dùng nhân vật này": thêm 95 frame, đúng hai vai đã chọn {r}')
        await pg.locator('.ov').get_by_role('button', name='Đóng').click(); await pg.wait_for_function("!document.querySelector('.ov')")

        # --- 🥢 Ghép hai vai: 2 cặp thật ---
        await ev("async()=>{await undo(); await selectFrame(0);}"); C = await ev("""async R=>{await fcApply({a:R[0],b:R[1],beats:[{by:'a',atk:'punch',re:'block'},{by:'b',atk:'kick',re:'dodge'}],dur:80,fx:true,lock:true}); histFlush(); return FC_OUT.events.filter(e=>/hit|block|dodge/.test(e.kind)).map(e=>S.frames.findIndex(f=>f.id===e.frameId));}""", R[:2])
        idle = lambda n=1: pg.wait_for_function("n=>GND&&!GND.busy&&GND.pairs.length===n", arg=n)
        for k, i in enumerate(C[:2]):
            await ev("i=>selectFrame(i)", i); await ev("()=>{menuRun('beatpair');}"); await pg.wait_for_selector('#gnAdd', state='attached'); await ev("()=>{const m=document.querySelector('#gnMan'); if(m) m.open=true;}"); await pg.click('#gnAdd'); await idle(k + 1)
            if k == 0: await pg.keyboard.press('Escape'); await pg.wait_for_function("!GND")
        box = await pg.locator('#gnTl').bounding_box(); tag = lambda n: pg.locator('.gnR0 .gnTag').nth(n)
        async def free(why):
            for n in (0, 1):
                await tag(n).click(); await pg.wait_for_timeout(150)
                ok(await ev("GND.pairs.indexOf(gnSel())") == n, f'{why}: vẫn chạm được cặp {n + 1}')
        await free('ban đầu')
        for why, n in (('nhấn thẻ chưa chọn rồi thả ở ngoài', 0), ('nhấn thẻ đang chọn rồi thả ở ngoài', 1), ('nhấn chỗ trống rồi thả ở ngoài', None)):
            if n is None: x, y = box['x'] + box['width'] - 6, box['y'] + 6
            else: t = await tag(n).bounding_box(); x, y = t['x'] + t['width'] / 2, t['y'] + t['height'] / 2
            await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x, box['y'] - 60, steps=4); await pg.mouse.up(); await pg.wait_for_timeout(150); await idle(2); await free(why)

        # --- bảng 🥢 đang mở: 5 API ngoài không được sửa ---
        for api, call in (('Rig', "removeJoint('x',0,'head')"), ('3D', "removeKeys('x',['x'])"), ('Poses', "clearFrames('x',['x'])"), ('Calib', "resetCalibration('x')"), ('Camera3D', "removeKeys(['x'])")):
            c = await ev(f"FrameStudio{api}.{call}.then(r=>r.error&&r.error.code)"); ok(c == 'BUSY', f'bảng 🥢 đang mở: FrameStudio{api} báo {c}')
        await pg.keyboard.press('Escape'); await pg.wait_for_function("!GND"); c = await ev("FrameStudio3D.removeKeys('x',['x']).then(r=>r.error&&r.error.code)"); ok(c and c != 'BUSY', f'đóng bảng: hết BUSY ({c})')
        print('ERR', errs); await b.close()
        assert not errs, errs
asyncio.run(main())
