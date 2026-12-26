import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 📊 Dung lượng máy (tính năng 18, project/storage.js)
PORT = 9971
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

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("window.__est={usage:40e6, quota:100e6}; Object.defineProperty(navigator,'storage',{value:{estimate:async()=>window.__est, persist:async()=>true, persisted:async()=>false}})")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1200)
        btn = await pg.query_selector('.dlg .btns >> text=Bắt đầu vẽ')
        if btn: await btn.click()
        box = await pg.evaluate("(()=>{const r=document.getElementById('view').getBoundingClientRect();return [r.width,r.height]})()"); cx, cy = box[0] / 2, box[1] / 2
        await pg.evaluate(PEN, [[[cx - 60, cy - 60], [cx, cy - 20], [cx + 60, cy]]]); await pg.wait_for_timeout(300)
        await pg.evaluate("S.projName='Bai lon'; updateProjLabel(); saveNow()"); await pg.wait_for_timeout(400)
        pidA = await pg.evaluate("curProjId")
        # a second, smaller project, then put it in the trash
        await pg.evaluate("createProject(1080,1920).then(()=>{S.projName='Bai nho'; updateProjLabel(); return saveNow()})"); await pg.wait_for_timeout(600)
        pidB = await pg.evaluate("curProjId")
        await pg.evaluate(f"projTrash('{pidB}')"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        ok('dự án lớn đang mở lại', await pg.evaluate("curProjId") == pidA)
        # sizes per project, from one IndexedDB pass
        R = await pg.evaluate("stoRows().then(r=>({ids:r.rows.map(x=>x.id), sz:r.rows.map(x=>x.size), tr:r.rows.map(x=>!!x.trash), trash:r.trash}))")
        ok('đo được mọi dự án (cả thùng rác)', pidA in R['ids'] and pidB in R['ids'] and R['trash'] == 1)
        ok('xếp theo dung lượng, lớn trước', R['sz'] == sorted(R['sz'], reverse=True) and R['sz'][R['ids'].index(pidA)] > R['sz'][R['ids'].index(pidB)])
        ok('dự án trong thùng rác có nhãn', R['tr'][R['ids'].index(pidB)])
        # Menu → Tệp: bar + items
        await pg.click('#menuBtn'); await pg.wait_for_timeout(400)
        ok('Menu có thanh dung lượng', '40 MB' in (await pg.text_content('#stoMenu')) and '100 MB' in (await pg.text_content('#stoMenu')))
        ok('Menu → Tệp có Thùng rác + Dung lượng máy', await pg.is_visible('.ov [data-m=trash]') and await pg.is_visible('.ov [data-m=storage]'))
        await pg.click('#stoMenu'); await pg.wait_for_timeout(800)
        ok('chạm thanh = mở 📊 Dung lượng máy, Menu đóng', await pg.is_visible('#stoList') and await pg.evaluate("document.querySelectorAll('.ov').length") == 1)
        ok('danh sách có 2 dự án + cỡ', await pg.evaluate("document.querySelectorAll('#stoList .prow').length") == 2 and await pg.evaluate("[...document.querySelectorAll('#stoList .stoSz')].every(e=>/KB|MB/.test(e.textContent))"))
        ok('nút Dọn thùng rác bật', not await pg.evaluate("document.getElementById('stoTrash').disabled"))
        await pg.screenshot(path='dung_luong.png')
        await pg.click('#stoTrash'); await pg.wait_for_timeout(1200)
        ok('dọn thùng rác xong mở lại, còn 1 dự án', await pg.evaluate("document.querySelectorAll('#stoList .prow').length") == 1 and await pg.evaluate("document.getElementById('stoTrash').disabled"))
        keysB = await pg.evaluate(f"(async()=>{{const db=await idbOpen();return await new Promise(r=>{{const q=db.transaction('kv').objectStore('kv').getAllKeys();q.onsuccess=()=>r(q.result.filter(k=>k.includes('{pidB}')))}})}})()")
        ok('dữ liệu dự án trong thùng rác bị xoá hẳn', keysB == [])
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        # nearly full → warning after a save, once a day
        ok('còn nhiều chỗ: không cảnh báo', await pg.evaluate("stoCheck()") is False)
        await pg.evaluate("window.__est={usage:95e6, quota:100e6}; localStorage.removeItem('fs-sto-warn'); stoLastCheck=0")
        await pg.evaluate(PEN, [[[cx - 40, cy + 80], [cx + 20, cy + 100], [cx + 80, cy + 60]]]); await pg.wait_for_timeout(300)
        await pg.evaluate("saveNow()"); await pg.wait_for_timeout(800)
        txt = await pg.evaluate("[...document.querySelectorAll('.ov h3')].map(h=>h.textContent).join('|')")
        ok('sắp đầy: lưu xong thì cảnh báo', 'sắp hết chỗ' in txt)
        ok('cảnh báo có nút Xuất ZIP', await pg.evaluate("[...document.querySelectorAll('.ov .btns .btn')].some(b=>b.textContent.includes('Xuất ZIP'))"))
        ok('thanh đỏ (low)', await pg.evaluate("!!document.querySelector('.ov .stoBar.low')"))
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        ok('chỉ 1 lần mỗi ngày', await pg.evaluate("stoCheck()") is False)
        ok('Menu thanh đỏ khi sắp đầy', await pg.evaluate("(()=>{document.getElementById('menuBtn').click(); return new Promise(r=>setTimeout(()=>r(!!document.querySelector('#stoMenu .stoBar.low')),300))})()"))
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        # Menu → Thùng rác opens the trash dialog
        await pg.click('#menuBtn'); await pg.wait_for_timeout(300); await pg.click('.ov [data-m=trash]'); await pg.wait_for_timeout(500)
        ok('Menu → Thùng rác mở hộp thoại', 'Thùng rác' in await pg.evaluate("[...document.querySelectorAll('.ov h3')].map(h=>h.textContent).join('|')"))
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        # browser that cannot tell
        await pg.evaluate("window.__est=null")
        ok('không biết dung lượng: không lỗi', await pg.evaluate("stoEstimate()") is None and await pg.evaluate("stoCheck()") is False)
        await b.close()
        print('FAILS', fails)
        print('ERR', errs + fails)

asyncio.run(main())
