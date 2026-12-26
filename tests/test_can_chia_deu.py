import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9924'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📐 Căn thẳng / chia đều layer (align.js)
# - căn trái / giữa / dưới: khung layer chạm đúng mép / tâm khung hình; frame thành keyframe của layer; 1 bước undo
# - chia đều 3 layer: khoảng trống giữa các khung bằng nhau, 2 layer ngoài cùng đứng yên
# - hàng 📐 ở Thuộc tính → Layer có mục chia đều khi ≥ 3 layer; 🔎 tìm được
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9924/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("""(async()=>{ const mk = async (col, w, h, name) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, w, h); await imgToLayer(c, null, name); return ppRoots()[ppRoots().length - 1].id; };
          window._L = []; for (const [c, w, h] of [['#e33', 120, 160], ['#3a3', 80, 220], ['#33e', 160, 100]]) { const before = new Set(ppRoots().map(r => r.id)); await mk(c, w, h, c); _L.push(ppRoots().find(r => !before.has(r.id)).id); }
          const f = curFrame(); _L.forEach((id, i) => { const q = ppQ(f, id); q.dx = (q.dx || 0) + [-260, 40, 90][i]; q.dy = (q.dy || 0) + [-300, 120, 380][i]; q.sx = q.sy = 0.4; });
          setTool('puppet'); ppSel = _L[0]; requestRender(); })()"""); await pg.wait_for_timeout(600)
        bx = lambda i: pg.evaluate("(() => { const b = agBox(curFrame(), _L[%d]); return [b.x0, b.y0, b.x1, b.y1].map(v => Math.round(v * 10) / 10); })()" % i)
        WH = await pg.evaluate("[W, H]")
        b0 = await bx(0); print('start', b0, WH)
        n0 = await pg.evaluate("undoStack.length")
        await pg.evaluate("agAlign(_L[0], 'l')"); b1 = await bx(0); print('left', b1)
        if abs(b1[0]) > 0.6 or abs(b1[1] - b0[1]) > 0.6: errs.append('align left: %s' % b1)
        await pg.evaluate("agAlign(_L[0], 'c')"); b2 = await bx(0); print('centre', b2)
        if abs((b2[0] + b2[2]) / 2 - WH[0] / 2) > 0.6: errs.append('align centre: %s' % b2)
        await pg.evaluate("agAlign(_L[0], 'b')"); b3 = await bx(0); print('bottom', b3)
        if abs(b3[3] - WH[1]) > 0.6: errs.append('align bottom: %s' % b3)
        n1 = await pg.evaluate("undoStack.length")
        if n1 - n0 != 3: errs.append('each align = 1 undo step: %s' % (n1 - n0))
        if not await pg.evaluate("ppLayerKey(curFrame(), _L[0])"): errs.append('frame should be a key of the layer')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300); bu = await bx(0)
        if abs(bu[0] - b2[0]) > 0.6 or abs(bu[1] - b2[1]) > 0.6: errs.append('undo should return to centred: %s vs %s' % (bu, b2))
        # chia đều ngang
        bs = [await bx(i) for i in range(3)]
        ok = await pg.evaluate("agDistribute('h')"); a = [await bx(i) for i in range(3)]; print('dist', a)
        s = sorted(a, key=lambda r: r[0] + r[2]); g1 = s[1][0] - s[0][2]; g2 = s[2][0] - s[1][2]
        if not ok or abs(g1 - g2) > 1: errs.append('distribute gaps %s %s' % (g1, g2))
        ends = sorted(bs, key=lambda r: r[0] + r[2])
        if abs(s[0][0] - ends[0][0]) > 0.6 or abs(s[2][2] - ends[2][2]) > 0.6: errs.append('outer layers should stay: %s %s' % (s, ends))
        if any(abs(a[i][1] - bs[i][1]) > 0.6 for i in range(3)): errs.append('horizontal distribute should not move vertically')
        # hàng ở Thuộc tính
        row = await pg.evaluate("""(() => { ppSel = _L[1]; const g = propsFor(sdSel()).find(g => g.id === 'layer'); const r = g && g.rows.find(r => r.k === 'ag'); if (!r) return null; r.set('t'); return r.opts.map(o => o[0]); })()""")
        print('row', row)
        if not row or 'dv' not in row: errs.append('📐 row with distribute: %s' % row)
        if abs((await bx(1))[1]) > 0.6: errs.append('row top align failed')
        await pg.evaluate("sdOpen('props'); sdPropsSync()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='can_chia_deu.png')
        if not await pg.evaluate("document.querySelector('#lyrPanel').textContent.includes('Căn trong khung')"): errs.append('panel should show 📐 row')
        if not await pg.evaluate("fdSearch('chia deu').some(x => x.id === 'align')"): errs.append('🔎 should find align')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
