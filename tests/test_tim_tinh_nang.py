import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🔎 Tìm tính năng + 🎓 Bài học (tính năng 19, ui/find.js)
PORT = 9972
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
PEN = '''async ([pts])=>{const v=document.getElementById('view');const r=v.getBoundingClientRect();
  const mk=(t,x,y)=>new PointerEvent(t,{pointerId:7,pointerType:'pen',clientX:r.left+x,clientY:r.top+y,pressure:0.6,buttons:1,bubbles:true,cancelable:true});
  v.dispatchEvent(mk('pointerdown',pts[0][0],pts[0][1])); for(const [x,y] of pts.slice(1)){v.dispatchEvent(mk('pointermove',x,y)); await new Promise(r=>setTimeout(r,4));}
  v.dispatchEvent(mk('pointerup',pts.at(-1)[0],pts.at(-1)[1]));}'''
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
CLR = "document.querySelectorAll('.ov').forEach(o=>o.remove())"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for nm, (w, h) in {'ngang': (1366, 1024), 'doc': (820, 1180)}.items():
            pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1200)
            await pg.evaluate(CLR)
            # search finds without accents, best name match first
            ok(f'{nm}: "di bo" → Cho nhân vật đi', (await pg.evaluate("fdSearch('di bo')[0].id")) == 'walk')
            ok(f'{nm}: "tách nền" → Nhập ảnh', (await pg.evaluate("fdSearch('tách nền')[0].id")) == 'import')
            ok(f'{nm}: "chu" có Chữ', 'text' in await pg.evaluate("fdSearch('chu').slice(0,3).map(f=>f.id)"))
            ok(f'{nm}: mục Menu cũng tìm được', 'm:storage' in await pg.evaluate("fdSearch('dung luong').map(f=>f.id)"))
            ok(f'{nm}: mọi tính năng có tên + mô tả', await pg.evaluate("fdAll().every(f=>f.name&&f.desc&&typeof f.run==='function')"))
            ok(f'{nm}: không khớp = rỗng', await pg.evaluate("fdSearch('zzqqxx').length") == 0)
            # / opens the dialog, type + Enter opens the tool and its tab
            await pg.keyboard.press('/'); await pg.wait_for_timeout(300)
            ok(f'{nm}: phím / mở Tìm tính năng', await pg.is_visible('#fdQ') and await pg.evaluate("document.activeElement.id") == 'fdQ')
            ok(f'{nm}: hiện 5 bài học', await pg.evaluate("document.querySelectorAll('[data-lsn]').length") == 5)
            await pg.keyboard.type('di bo'); await pg.wait_for_timeout(200)
            ok(f'{nm}: danh sách lọc theo chữ gõ', 'đi' in (await pg.text_content('#fdList .fdRow.on')).lower())
            await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
            ok(f'{nm}: Enter = mở Ghép, tab Tạo frame', await pg.evaluate("S.tool==='puppet' && TABS.pp==='frames' && !document.querySelector('.ov')"))
            ok(f"{nm}: chưa có nhân vật: ô Chưa có nhân vật nhấp nháy", await pg.evaluate("!!document.querySelector('#ppEmpty.fdFlash')"))
            # tap a row
            await pg.keyboard.press('/'); await pg.wait_for_timeout(300); await pg.keyboard.type('chu'); await pg.wait_for_timeout(200)
            await pg.click('#fdList .fdRow >> nth=0'); await pg.wait_for_timeout(400)
            ok(f'{nm}: chạm dòng Chữ = công cụ Chữ & FX, tab Chữ', await pg.evaluate("S.tool==='fx' && TABS.fx==='text'"))
            # Menu: search box + Help items
            await pg.click('#menuBtn'); await pg.wait_for_timeout(300)
            ok(f'{nm}: Menu có ô tìm + Tìm tính năng + Bài học', await pg.is_visible('.ov #mnFind') and await pg.is_visible('.ov [data-m=find]') and await pg.is_visible('.ov [data-m=learn]'))
            await pg.fill('.ov #mnFind', 'nhac'); await pg.wait_for_timeout(400)
            ok(f'{nm}: gõ ở Menu → hộp tìm có chữ đó', await pg.evaluate("document.getElementById('fdQ')&&document.getElementById('fdQ').value") == 'nhac' and await pg.evaluate("document.querySelectorAll('.ov').length") == 1)
            await pg.keyboard.type(' nen'); await pg.wait_for_timeout(200)
            ok(f'{nm}: gõ tiếp không mất chữ', await pg.evaluate("document.getElementById('fdQ').value") == 'nhac nen' and 'music' == await pg.evaluate("fdSearch('nhac nen')[0].id"))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
            # lesson 1: draw first frame — steps advance by themselves
            await pg.evaluate("setTool('fill')")
            await pg.keyboard.press('/'); await pg.wait_for_timeout(300); await pg.click('[data-lsn=draw]'); await pg.wait_for_timeout(400)
            ok(f'{nm}: bài học: thẻ + vùng sáng hiện', await pg.is_visible('#lsnCard') and await pg.evaluate("!document.getElementById('lsnHole').classList.contains('nohole')"))
            ok(f'{nm}: bước 1 = chọn Bút', 'Bút' in await pg.text_content('#lsnCard .lsnTx'))
            hb = await pg.evaluate("(()=>{const h=document.getElementById('lsnHole').getBoundingClientRect();return [h.left,h.top,h.width,h.height]})()")
            ok(f'{nm}: vùng sáng nằm trên thanh công cụ', hb[2] > 30 and hb[2] < 200)
            await pg.screenshot(path=f'tim_tinh_nang_bai_hoc_{nm}.png')
            await pg.evaluate("setTool('brush')"); await pg.wait_for_timeout(500)
            ok(f'{nm}: chọn Bút → tự sang bước 2', 'bước 2/5' in await pg.text_content('#lsnCard .lsnHd'))
            box = await pg.evaluate("(()=>{const r=document.getElementById('view').getBoundingClientRect();return [r.width,r.height]})()"); cx, cy = box[0] / 2, box[1] / 2
            await pg.evaluate(PEN, [[[cx - 60, cy - 60], [cx, cy - 20], [cx + 60, cy]]]); await pg.wait_for_timeout(600)
            ok(f'{nm}: vẽ → bước 3 (+ Frame)', 'bước 3/5' in await pg.text_content('#lsnCard .lsnHd'))
            await pg.click('#addBtn'); await pg.wait_for_timeout(600)
            box = await pg.evaluate("(()=>{const r=document.getElementById('view').getBoundingClientRect();return [r.width,r.height]})()"); cx, cy = box[0] / 2, box[1] / 2
            await pg.evaluate(PEN, [[[cx - 50, cy - 40], [cx, cy], [cx + 70, cy + 10]]]); await pg.wait_for_timeout(600)
            ok(f'{nm}: bước 5 = Phát', 'bước 5/5' in await pg.text_content('#lsnCard .lsnHd'))
            await pg.click('#playBtn'); await pg.wait_for_timeout(600)
            ok(f'{nm}: phát → xong bài, nhớ đã học', not await pg.evaluate("!!document.getElementById('lsnCard')") and 'draw' in await pg.evaluate("lsnDone()"))
            await pg.evaluate("if(playing) stopPlay()")
            # skip
            await pg.evaluate("lsnStart('textmusic')"); await pg.wait_for_timeout(300)
            await pg.click('#lsnSkip'); await pg.wait_for_timeout(200)
            ok(f'{nm}: Bỏ qua bài = tắt lớp tối', not await pg.evaluate("!!document.getElementById('lsnHole')"))
            # every lesson starts without errors
            for L in ['draw', 'char', 'walk', 'textmusic', 'export']:
                await pg.evaluate(f"lsnStart('{L}')"); await pg.wait_for_timeout(300)
                ok(f'{nm}: bài {L} chạy', await pg.is_visible('#lsnCard'))
                await pg.evaluate("lsnStop(true)")
            await pg.close()
        await b.close()
        print('FAILS', fails)
        print('ERR', errs + fails)

asyncio.run(main())
