# Menu chia nhóm (docs/ui-rules.md mục 6): Tệp · Sửa · Xem · Chèn · Nhân vật · Xuất · Trợ giúp, mỗi mục 1 icon SVG + tên ngắn
# + phím tắt, mục xoá nhiều dữ liệu ở cuối nhóm sau 1 vạch, Cài đặt gập lại và nhớ trạng thái, ngang + dọc iPad.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9931'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, cond):
    print(('PASS ' if cond else 'FAIL ') + name)
    if not cond: fails.append(name)
GROUPS = ['Tệp', 'Sửa', 'Xem', 'Chèn', 'Nhân vật', 'Xuất', 'Trợ giúp']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for nm, (w, h) in {'ngang': (1180, 820), 'doc': (820, 1180)}.items():
            pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:9931/index.html'); await pg.wait_for_timeout(1000)
            await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
            await pg.click('#menuBtn'); await pg.wait_for_timeout(200)
            info = await pg.evaluate("""(()=>{
              const gs=[...document.querySelectorAll('.ov .mnG')];
              return {groups: gs.map(g=>g.querySelector('h3').textContent),
                items: [...document.querySelectorAll('.ov .mnI')].map(b=>({m:b.dataset.m, svg:!!b.querySelector('svg.uiIco path'),
                  t:b.querySelector('.mnT').textContent, h:b.getBoundingClientRect().height, d:b.classList.contains('dng'),
                  last:b===b.parentElement.lastElementChild, afterSep:!!(b.previousElementSibling&&b.previousElementSibling.matches('hr.mnSep'))})),
                setClosed: !document.querySelector('.ov .mnSet').open}})()""")
            ok(f'{nm}: 7 nhóm đúng thứ tự', info['groups'] == GROUPS)
            ok(f'{nm}: mọi mục có icon SVG', all(i['svg'] for i in info['items']))
            ok(f'{nm}: tên mục ngắn (≤ 26 ký tự)', all(len(i['t']) <= 26 for i in info['items']))
            ok(f'{nm}: mục cao ≥ 42 px', all(i['h'] >= 42 for i in info['items']))
            ok(f'{nm}: không trùng mục', len({i['m'] for i in info['items']}) == len(info['items']))
            dl = [i for i in info['items'] if i['m'] == 'delall'][0]
            ok(f'{nm}: Xoá hết frame = cảnh báo, cuối nhóm, sau vạch', dl['d'] and dl['last'] and dl['afterSep'])
            if nm == 'ngang': ok('Cài đặt gập sẵn', info['setClosed'])
            # mục cũ vẫn còn (test khác bấm theo data-m)
            for m in ['export', 'sync', 'install', 'help', 'fxclear', 'tovec', 'scene', 'keys', 'video', 'gif', 'rigstudio', 'tpl', 'board']:
                ok(f'{nm}: còn mục {m}', any(i['m'] == m for i in info['items']))
            # mở Cài đặt → nhớ cho lần sau
            await pg.click('.ov .mnSet summary'); await pg.wait_for_timeout(150)
            ok(f'{nm}: Cài đặt có công tắc ngón tay', await pg.is_visible('.ov #sFinger'))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
            await pg.click('#menuBtn'); await pg.wait_for_timeout(200)
            ok(f'{nm}: Cài đặt nhớ đang mở', await pg.evaluate("document.querySelector('.ov .mnSet').open"))
            await pg.click('.ov .mnSet summary'); await pg.wait_for_timeout(150)
            # Xem → Onion / Vùng an toàn bật tắt như nút trên thanh
            o0 = await pg.evaluate("S.onion")
            await pg.click('.ov [data-m=onion]'); await pg.wait_for_timeout(150)
            ok(f'{nm}: Onion đổi qua Menu', await pg.evaluate("S.onion") != o0 and await pg.evaluate("document.getElementById('onionBtn').classList.contains('on')") == (not o0))
            s0 = await pg.evaluate("S.safe||0")
            await pg.click('#menuBtn'); await pg.wait_for_timeout(150); await pg.click('.ov [data-m=safe]'); await pg.wait_for_timeout(150)
            ok(f'{nm}: Vùng an toàn đổi qua Menu', (await pg.evaluate("S.safe||0")) != s0)
            # Sửa → Hoàn tác / Làm lại
            n0 = await pg.evaluate("S.frames.length")
            await pg.evaluate("addFrame()"); await pg.wait_for_timeout(500)
            await pg.click('#menuBtn'); await pg.wait_for_timeout(150); await pg.click('.ov [data-m=undo]'); await pg.wait_for_timeout(300)
            ok(f'{nm}: Hoàn tác qua Menu', await pg.evaluate("S.frames.length") == n0)
            await pg.click('#menuBtn'); await pg.wait_for_timeout(150); await pg.click('.ov [data-m=redo]'); await pg.wait_for_timeout(300)
            ok(f'{nm}: Làm lại qua Menu', await pg.evaluate("S.frames.length") == n0 + 1)
            # menu nằm gọn trong màn hình (cuộn được), không tràn ngang
            await pg.click('#menuBtn'); await pg.wait_for_timeout(150)
            r = await pg.evaluate("(()=>{const d=document.querySelector('.ov .dlg').getBoundingClientRect(); return [d.left,d.right,d.bottom]})()")
            ok(f'{nm}: hộp Menu trong màn hình', r[0] >= 0 and r[1] <= w and r[2] <= h + 1)
            await pg.screenshot(path=f'menu_nhom_{nm}.png')
            await pg.close()
        await b.close()
        ok('không lỗi trang', not errs)
        print('ERR', errs)
asyncio.run(main())
sys.exit(1 if fails else 0)
