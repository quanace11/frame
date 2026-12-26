import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
# 📤 Xuất nhân vật từ 🧍 Kho sang máy khác: máy A có 2 nhân vật trong kho → Menu → Xuất nhân vật, chọn cả 2 = 1 file ZIP,
# 📤 trên 1 nhân vật trong kho = 1 file .fschar.png. Máy B (trình duyệt khác, kho trống): 📥 Nhập file ZIP = cả 2 vào kho
# (giữ dáng, số mảnh), thêm vào dự án còn xương; nhập lại file lẻ của cùng phiên bản không lưu trùng; kéo thả ZIP cũng vào kho.
import asyncio, subprocess, time, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9471'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)

async def start(pg):
    await pg.goto('http://localhost:9471/index.html'); await pg.wait_for_timeout(900)
    await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
async def wait(pg, js, ms=8000):
    t = time.time()
    while time.time() - t < ms / 1000:
        if await pg.evaluate(js): return True
        await pg.wait_for_timeout(150)
    return False

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        ax = await b.new_context(viewport={'width': 1366, 'height': 900}, accept_downloads=True)
        a = await ax.new_page(); a.on('pageerror', lambda e: errs.append('A: ' + str(e)))
        await start(a)

        # máy A: 2 nhân vật trong 🧍 Kho, nhân vật A có tay giơ lên trong dáng lưu
        await a.evaluate("""(async()=>{
          kitAdd(kitOpt); await new Promise(r=>setTimeout(r,300));
          const r1=S.pp.parts.find(q=>!q.parent); await charLibStore(charParts(r1),'Cầu thủ A');
          kitAdd({...kitOpt, num: 9}); await new Promise(r=>setTimeout(r,300));
          const r2=S.pp.parts.filter(q=>!q.parent).find(q=>q.id!==r1.id); await charLibStore(charParts(r2),'Cầu thủ B');
        })()""")
        print('A: kho has 2', await a.evaluate('(async()=>(await charLib()).length)()') == 2)
        items = await a.evaluate("(()=>{document.getElementById('menuBtn').click(); const m=[...document.querySelectorAll('.ov [data-m]')].map(e=>e.dataset.m); document.querySelector('.ov').remove(); return m})()")
        print('menu has Xuất nhân vật', 'fscout' in items and 'fscout2' in items)

        # Menu → Xuất nhân vật: chọn hết → 1 ZIP
        await a.evaluate("(()=>{document.getElementById('menuBtn').click(); document.querySelector('.ov [data-m=\"fscout\"]').click();})()")
        await a.wait_for_selector('.dlg [data-fx]')
        print('dialog lists 2 kho characters', await a.locator('.dlg [data-fx]').count() == 2)
        print('also offers the selected character', await a.locator('#fscxCur').count() == 1)
        await a.click('#fscxAll')
        print('Chọn hết ticks both', await a.evaluate("document.querySelectorAll('.dlg [data-fx].on').length") == 2)
        await a.screenshot(path='xuat_nv_1_chon.png')
        async with a.expect_download() as dl:
            await a.click('.dlg .btns >> text=📤 Chia sẻ / lưu file')
        d = await dl.value; zp = os.path.join(OUT, 'xuat_nv.fschar.zip'); await d.save_as(zp)
        print('ZIP file', d.suggested_filename == 'nhan-vat-2.fschar.zip', d.suggested_filename, open(zp, 'rb').read(2) == b'PK')

        # 📤 trên 1 nhân vật trong kho → 1 file .fschar.png
        await a.evaluate('charLibDialog()'); await a.wait_for_selector('#chList [data-a=send]')
        print('kho has 📤 Xuất + 📥 Nhập buttons', await a.locator('#chExport').count() == 1 and await a.locator('#chImport').count() == 1)
        await a.click('#chList .ch-item:has-text("Cầu thủ A") [data-a=send]')
        await a.wait_for_selector('.dlg [data-fx].on')
        on = await a.evaluate("[...document.querySelectorAll('.dlg [data-fx].on')].map(b=>b.textContent.trim())")
        print('only Cầu thủ A selected', len(on) == 1 and 'Cầu thủ A' in on[0], on)
        async with a.expect_download() as dl:
            await a.click('.dlg .btns >> text=📤 Chia sẻ / lưu file')
        d = await dl.value; one = os.path.join(OUT, 'xuat_nv_a.fschar.png'); await d.save_as(one)
        print('single file', d.suggested_filename == 'Cầu-thủ-A.fschar.png', d.suggested_filename, open(one, 'rb').read(4) == b'\x89PNG')
        nA = await a.evaluate("(async()=>{const L=await charLib(); const r=await charRecOf(L.find(e=>e.name==='Cầu thủ A').id); return r.parts.length})()")

        # máy B: kho trống, nhập ZIP
        bx = await b.new_context(viewport={'width': 1366, 'height': 900})
        bp = await bx.new_page(); bp.on('pageerror', lambda e: errs.append('B: ' + str(e)))
        await start(bp)
        print('B: kho empty', await bp.evaluate('(async()=>(await charLib()).length)()') == 0)
        async with bp.expect_file_chooser() as fc:
            await bp.evaluate("(()=>{document.getElementById('menuBtn').click(); document.querySelector('.ov [data-m=\"fscin\"]').click();})()")
        await (await fc.value).set_files(zp)
        print('ZIP → both in kho', await wait(bp, "(async()=>(await charLib()).length===2)()"))
        print('kho opens after', await wait(bp, "!!document.querySelector('#chList .ch-item')"))
        nB = await bp.evaluate("(async()=>{const L=await charLib(); const r=await charRecOf(L.find(e=>e.name==='Cầu thủ A').id); return r.parts.length})()")
        print('pieces kept', nA == nB and nB >= 8, nA, nB)
        await bp.screenshot(path='xuat_nv_2_kho_may_b.png')
        await bp.click('.ov:last-child #chList .ch-item:has-text("Cầu thủ A") [data-a=add]'); await bp.wait_for_timeout(1200)
        await bp.keyboard.press('Escape'); await bp.wait_for_timeout(300)
        print('added to project with bones', await bp.evaluate("!!S.pp && S.pp.parts.length>=8 && S.pp.parts.some(q=>q.role==='armL') && S.pp.parts.some(q=>q.parent)"))
        # the same version again (single file): kept once
        async with bp.expect_file_chooser() as fc:
            await bp.evaluate('fscPickFiles()')
        await (await fc.value).set_files(one)
        await bp.wait_for_selector('.dlg >> text=🧍 Thêm vào frame')
        await bp.click('.dlg .btns >> text=Đóng'); await bp.wait_for_timeout(400)
        print('same file again not saved twice', await bp.evaluate('(async()=>(await charLib()).length)()') == 2)

        # kéo thả ZIP vào cửa sổ (máy C)
        cx = await b.new_context(viewport={'width': 1366, 'height': 900})
        cp = await cx.new_page(); cp.on('pageerror', lambda e: errs.append('C: ' + str(e)))
        await start(cp)
        b64 = base64.b64encode(open(zp, 'rb').read()).decode()
        await cp.evaluate("""(b64)=>{const s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i);
          const dt=new DataTransfer(); dt.items.add(new File([u],'nhan-vat-2.fschar.zip',{type:'application/zip'}));
          window.dispatchEvent(new DragEvent('drop',{dataTransfer:dt, bubbles:true, cancelable:true}));}""", b64)
        print('drop ZIP → kho', await wait(cp, "(async()=>(await charLib()).length===2)()"))
        print('project untouched by drop', await cp.evaluate('!S.pp || S.pp.parts.length===0'))
        print('ERR', errs)
        await b.close()
asyncio.run(main())
