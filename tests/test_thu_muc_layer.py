import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9926'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📁 Thư mục layer + 🔦 Chỉ mình tôi (layer-folders.js)
# - 3 layer: A, B vào thư mục "Nhóm" (đứng liền nhau, dòng thư mục + 2 dòng thụt), gập/mở; 👁 thư mục ẩn cả 2
# - 🔦 1 layer: khung sửa chỉ vẽ layer đó, chạm layer khác không trúng; ảnh frame/xuất vẫn đủ; 🔦 thư mục
# - hoàn tác đưa layer ra khỏi thư mục; lưu rồi mở lại vẫn còn fd; 🔎 Tìm có mục
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9926/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("""(async()=>{ const mk = async (col, x) => { const c = document.createElement('canvas'); c.width = 200; c.height = 300; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 200, 300); await imgToLayer(c, null, col); };
          await mk('#ff0000'); await mk('#00ff00'); await mk('#0000ff');
          const R = ppRoots(); window._L = R.map(r => r.id); setTool('puppet'); S.lyrOpen = true; sdOpen('layer'); requestRender(); })()"""); await pg.wait_for_timeout(700)
        ids = await pg.evaluate("_L")
        check('3 layers', len(ids) == 3)
        # put the first and third into a folder via the 📁 dialog
        for k in (0, 2):
            await pg.evaluate("lyrSelect(_L[%d])" % k); await pg.wait_for_timeout(150)
            await pg.click('#lyrFd'); await pg.wait_for_timeout(300)
            if k == 0: await pg.fill('#lfNew', 'Nhóm')
            else: await pg.click('[data-lfp="Nhóm"]')
            await pg.click('.dlg .btns >> text=Cho vào'); await pg.wait_for_timeout(600)
        check('fd saved on both', await pg.evaluate("[ppPart(_L[0]).fd, ppPart(_L[1]).fd, ppPart(_L[2]).fd].join()") == 'Nhóm,,Nhóm')
        order = await pg.evaluate("lyrOrder().map(r => r.id)")
        i0, i2 = order.index(ids[0]), order.index(ids[2])
        check('folder layers stand together', abs(i0 - i2) == 1)
        check('folder row + 2 indented rows', await pg.locator('#lyrList .lyr.fold').count() == 1 and await pg.locator('#lyrList .lyr.infd').count() == 2)
        await pg.click('#lyrList .lfTog'); await pg.wait_for_timeout(200)
        check('folded hides member rows', await pg.locator('#lyrList .lyr.infd').count() == 0 and await pg.locator('#lyrList .lyr.pp').count() == 1)
        await pg.click('#lyrList .lfTog'); await pg.wait_for_timeout(200)
        await pg.click('[data-lfe="Nhóm"]'); await pg.wait_for_timeout(300)
        check('folder 👁 hides both', await pg.evaluate("!!ppPart(_L[0]).lh && !!ppPart(_L[2]).lh && !ppPart(_L[1]).lh"))
        await pg.click('[data-lfe="Nhóm"]'); await pg.wait_for_timeout(300)
        check('folder 👁 shows both', await pg.evaluate("!ppPart(_L[0]).lh && !ppPart(_L[2]).lh"))
        # 🔦 solo the middle layer: editing canvas draws only it; picking others misses; the frame picture keeps all
        await pg.click('[data-lrs="%s"]' % ids[1]); await pg.wait_for_timeout(300)
        drawn = await pg.evaluate("""(() => { const P = ppPoseFor(curFrame()), M = ppMats(P); return _L.map(id => { const p = ppPart(id), im = ppImg(p, P[id]); const pt = mApply(M[id], im.x + im.c.width / 2, im.y + im.c.height / 2); const h = ppHit(pt, P); return h ? h.id : null; }); })()""")
        print('hits with solo', drawn)
        check('only the solo layer can be picked', drawn[1] == ids[1] and drawn[0] != ids[0] and drawn[2] != ids[2])
        shown = await pg.evaluate("""(() => { const x = document.createElement('canvas'); x.width = W; x.height = H; const g = x.getContext('2d');
          const count = () => { const d = g.getImageData(0, 0, W, H).data; let r = 0, gg = 0, bl = 0; for (let i = 0; i < d.length; i += 16) { if (d[i] > 200 && d[i+1] < 60) r++; if (d[i+1] > 200 && d[i] < 60) gg++; if (d[i+2] > 200 && d[i] < 60) bl++; } return [r > 0, gg > 0, bl > 0]; };
          lfSoloNow = lfSoloView(); drawPuppet(g, ppPoseFor(curFrame()), curFrame().lip); lfSoloNow = null; const a = count();
          g.clearRect(0, 0, W, H); drawPuppet(g, ppPoseFor(curFrame()), curFrame().lip); return [a, count()]; })()""")
        print('solo draw / export draw', shown)
        check('solo view draws only green', shown[0] == [False, True, False])
        check('export draw keeps all', shown[1] == [True, True, True])
        check('solo row lit', await pg.locator('[data-lrs="%s"].on' % ids[1]).count() == 1)
        await pg.click('[data-lfs="Nhóm"]'); await pg.wait_for_timeout(300)
        check('folder solo = both members', await pg.evaluate("[...LF.solo].sort().join()") == ','.join(sorted([ids[0], ids[2]])))
        await pg.click('[data-lfs="Nhóm"]'); await pg.wait_for_timeout(300)
        check('solo off', await pg.evaluate("LF.solo === null"))
        # undo the last folder step: third layer out of the folder
        await pg.wait_for_timeout(500)
        await pg.evaluate("undo(); undo(); undo()"); await pg.wait_for_timeout(500)
        check('undo takes the layer back out', await pg.evaluate("!ppPart(_L[2]).fd"))
        await pg.evaluate("redo(); redo(); redo()"); await pg.wait_for_timeout(500)
        check('redo puts it back', await pg.evaluate("ppPart(_L[2]).fd") == 'Nhóm')
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(800)
        await pg.reload(); await pg.wait_for_timeout(1500)
        check('fd survives a reload', await pg.evaluate("ppRoots().filter(r => r.fd === 'Nhóm').length") == 2)
        check('🔎 finds it', 'lfolder' in await pg.evaluate("fdSearch('thu muc layer').map(f => f.id).join()"))
        await b.close()
    print('ERR', errs)
asyncio.run(main())
