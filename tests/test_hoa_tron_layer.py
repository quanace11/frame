import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9923'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🔀 Kiểu hoà trộn của layer (blend.js)
# - layer B (xám giữa) trước nhân vật A: Bình thường = xám; Sáng lên trên giấy trắng = trắng; Nhân trên chỗ tối của A = tối hơn xám
# - hàng 🔀 Hoà trộn ở Thuộc tính → Layer đặt p.bl; hoàn tác / làm lại; lưu rồi mở lại vẫn còn; 🔎 Tìm tính năng có mục
DRAW = """((only) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  ppOnlyRoot = only || null; try { drawPuppet(x, ppPoseFor(curFrame()), curFrame().lip); } finally { ppOnlyRoot = null; } return x.getImageData(0, 0, W, H).data; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9923/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("""(async()=>{ await kitAdd({}); const A = ppRoots()[0];
          const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, W, H);
          await imgToLayer(c, null, 'Xám'); const B = ppRoots().find(r => r.id !== A.id);
          const f = curFrame(); f.pp[B.id] = { ...(f.pp[B.id] || {}), dx: 0, dy: 0, sx: 1, sy: 1 };
          window._A = A.id; window._B = B.id; setTool('puppet'); ppSel = B.id; requestRender(); })()"""); await pg.wait_for_timeout(600)
        # chọn 2 điểm: chỉ có B (dưới là giấy trắng) và có B trên chỗ tối của A
        pts = await pg.evaluate("""(() => { const dA = (%s)(_A), dB = (%s)(_B); let w = -1, k = -1, kv = 999;
          for (let i = 0; i < W * H; i += 7) { const a = dA[i * 4], bb = dB[i * 4]; if (bb > 120 && bb < 136) { if (a > 250 && dA[i*4+1] > 250 && w < 0) w = i; const s = dA[i*4] + dA[i*4+1] + dA[i*4+2]; if (s < kv) { kv = s; k = i; } } }
          window._pw = w; window._pk = k; return {w, k, kv}; })()""" % (DRAW, DRAW))
        print('points', pts)
        if pts['w'] < 0 or pts['k'] < 0 or pts['kv'] > 300: errs.append('no test points: %s' % pts)
        px = lambda: pg.evaluate("""(() => { const d = (%s)(); return [d[_pw * 4], d[_pk * 4]]; })()""" % DRAW)
        n0 = await px(); print('normal', n0)
        if not (120 <= n0[0] <= 136 and 120 <= n0[1] <= 136): errs.append('normal: grey over both: %s' % n0)
        # hàng ở Thuộc tính → Layer
        row = await pg.evaluate("""(() => { ppSel = _B; const g = propsFor(sdSel()).find(g => g.id === 'layer'); const r = g && g.rows.find(r => r.k === 'bl'); if (!r) return null; r.set('screen'); return r.opts.length; })()""")
        print('row opts', row)
        if not row or row < 10: errs.append('🔀 row missing: %s' % row)
        await pg.wait_for_timeout(600)
        s1 = await px(); print('screen', s1)
        if s1[0] < 250: errs.append('screen over white should be white: %s' % s1)
        await pg.evaluate("blSet(ppPart(_B), 'multiply')"); await pg.wait_for_timeout(600)
        m1 = await px(); print('multiply', m1)
        if not (120 <= m1[0] <= 136) or m1[1] > 100: errs.append('multiply: grey over white, darker over A: %s' % m1)
        # bảng Thuộc tính hiện hàng
        await pg.evaluate("sdOpen('props'); sdPropsSync()"); await pg.wait_for_timeout(300)
        has = await pg.evaluate("!!document.querySelector('#lyrPanel [data-k=\"bl\"], #lyrPanel select') && document.querySelector('#lyrPanel').textContent.includes('Hoà trộn')")
        if not has: errs.append('Thuộc tính should show 🔀 Hoà trộn')
        await pg.screenshot(path='hoa_tron_layer.png')
        # undo / redo
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        u = await pg.evaluate("ppPart(_B).bl || ''")
        if u != 'screen': errs.append('undo should go back to screen: %s' % u)
        await pg.evaluate("redo()"); await pg.wait_for_timeout(400)
        if await pg.evaluate("ppPart(_B).bl") != 'multiply': errs.append('redo should bring multiply back')
        # lưu + mở lại
        await pg.evaluate("(async()=>{ await saveNow(); await openProject(curProjId); })()"); await pg.wait_for_timeout(1500)
        rl = await pg.evaluate("ppPart(_B) && ppPart(_B).bl")
        print('reload', rl)
        if rl != 'multiply': errs.append('reload lost blend mode: %s' % rl)
        # Bình thường = bỏ field
        await pg.evaluate("blSet(ppPart(_B), '')"); await pg.wait_for_timeout(300)
        if await pg.evaluate("'bl' in ppPart(_B)"): errs.append('normal should remove bl')
        fd = await pg.evaluate("fdSearch('hoa tron').some(x => x.id === 'blend')")
        if not fd: errs.append('🔎 should find blend')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
