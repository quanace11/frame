import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','9804'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Drawing like Moho, part 4 (user feedback): one colour for pen + fill + pick, 🪣 fills a small area (inside a big fill too),
# ✚ points close together stay one line (done = double tap), 〰 curvature slider for the selected points
EV = """(() => { const r = DW.cv.getBoundingClientRect(), V = DW.vw; window.__ev = (x, y, id) => ({clientX: r.left + (V[0] * x + V[4]) / DPR, clientY: r.top + (V[3] * y + V[5]) / DPR, pointerId: id || 5}); window.__tap = (x, y) => { dwDown(__ev(x, y)); dwUp(__ev(x, y)); }; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true})")
        await pg.goto('http://localhost:9804/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        await pg.click('#ppEmpty .dwOpen'); await pg.wait_for_timeout(600)
        await pg.evaluate(EV)
        # one colour: a palette chip sets both, no second row, 💧 sets both
        col = await pg.evaluate("""(() => { DW.tool = 'pen'; dwSync(); const rows = document.querySelectorAll('[data-dwf]').length; document.querySelector('[data-dwc="' + DW_COLS[3] + '"]').click();
            return [rows, DW.color === DW_COLS[3], DW.fill === DW_COLS[3]]; })()""")
        print('one colour [fill rows, color, fill]', col)
        if col[0] or not col[1] or not col[2]: errs.append('one colour wrong: %s' % col)
        # 🪣 a big circle filled, then a small closed eye drawn on top: tapping inside the eye fills the eye (not recolour the face)
        fl = await pg.evaluate("""(() => { DW.snap = false; const L = DW.doc.layers[0] || dwAddLayer(); const circ = (cx, cy, r, n) => Array.from({length: n}, (_, i) => ({x: cx + r * Math.cos(i / n * 6.283), y: cy + r * Math.sin(i / n * 6.283)}));
            dwAddStroke(circ(500, 500, 300, 24), {closed: true, c: '#111', w: 6}); DW.tool = 'fill'; DW.color = DW.fill = '#ffcc99'; dwSync(); __tap(500, 300);
            dwAddStroke(circ(600, 500, 14, 10), {closed: true, c: '#111', w: 4}); DW.color = DW.fill = '#3366ff'; __tap(600, 500);
            const fills = L.strokes.filter(s => !s.w && s.fill); return [fills.length, fills.map(f => f.fill)]; })()""")
        print('small fill [fills, colours]', fl)
        if fl[0] != 2 or fl[1][0] != '#ffcc99' or fl[1][1] != '#3366ff': errs.append('🪣 small area wrong: %s' % fl)
        # ✚ points close together (6 px apart, taps slower than a double tap) stay in one line; double tap the last = done
        nd = await pg.evaluate("""(async () => { DW.tool = 'node'; dwSync(); const L = DW.doc.layers[0], n0 = L.strokes.length, w = ms => new Promise(r => setTimeout(r, ms));
            for (let i = 0; i < 6; i++) { __tap(150 + i * 6, 900); await w(450); }
            const st = L.strokes[L.strokes.length - 1], k1 = st.pts.length, open1 = !!DW.node; __tap(180, 900); __tap(180, 900);
            return [L.strokes.length - n0, k1, open1, !!DW.node, st.pts.length]; })()""")
        print('node [new strokes, points, still drawing, after double tap, points]', nd)
        if nd[0] != 1 or nd[1] != 6 or not nd[2] or nd[3] or nd[4] != 6: errs.append('✚ close points wrong: %s' % nd)
        # 〰 curvature slider on selected points
        cv = await pg.evaluate("""(() => { DW.tool = 'edit'; DW.mag = 0; dwSync(); const st = DW.doc.layers[0].strokes.find(s => s.w > 0); DW.psel = new Set(st.pts.slice(0, 5)); dwSync();
            const r = document.querySelector('#dwCurv'); if (!r) return ['no slider']; r.value = 0; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change'));
            const sharp = st.pts.slice(0, 5).every(q => q.k); r.value = 2; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change'));
            const round = st.pts.slice(0, 5).every(q => !q.k && q.c === 2); dwUndo(); const s2 = DW.doc.layers[0].strokes.find(s => s.w > 0); return [sharp, round, s2.pts.slice(0, 5).every(q => q.k)]; })()""")
        print('curvature [sharp, round, undo]', cv)
        if cv != [True, True, True]: errs.append('〰 curvature wrong: %s' % cv)
        await pg.evaluate("dwDraw()"); await pg.screenshot(path='ve_kieu_moho_4.png')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
