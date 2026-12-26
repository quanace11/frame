import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9803'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Drawing like Moho, part 3: shapes with few points, a 🪣 fill follows its lines when they are edited, a tap on a point
# selects it, 〰 curvature by dragging, ✂ Xoá đoạn, 🧽 erases only the part rubbed (inside a fill = the fill), 🔻 fewer points
EV = """(() => { const r = DW.cv.getBoundingClientRect(), V = DW.vw; window.__ev = (x, y, id) => ({clientX: r.left + (V[0] * x + V[4]) / DPR, clientY: r.top + (V[3] * y + V[5]) / DPR, pointerId: id || 5}); window.__tap = (x, y) => { dwDown(__ev(x, y)); dwUp(__ev(x, y)); }; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9803/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        await pg.click('#ppEmpty .dwOpen'); await pg.wait_for_timeout(600)
        await pg.evaluate(EV)
        # a square line (no fill) with ⬭, then 🪣 inside it
        await pg.evaluate("""(() => { DW.tool = 'geo'; DW.geo = 'rect'; DW.geoFill = false; DW.width = 8; dwSync(); dwDown(__ev(200, 300)); dwMove(__ev(600, 700)); dwUp(__ev(600, 700));
            DW.tool = 'fill'; DW.fill = '#ffd23f'; dwSync(); __tap(400, 500); })()""")
        f0 = await pg.evaluate("(() => { const s = DW.doc.layers[0].strokes.find(s => !s.w); return s ? [!!s.seed, Math.round(Math.max(...s.pts.map(q => q.x)))] : null; })()")
        # drag the right-bottom corner far right with ✋ (no magnet): the fill follows
        await pg.evaluate("""(() => { DW.tool = 'edit'; DW.mag = 0; DW.snap = false; dwSync(); dwDown(__ev(600, 700)); dwMove(__ev(700, 700)); dwMove(__ev(800, 700)); dwUp(__ev(800, 700)); })()""")
        await pg.wait_for_timeout(100)
        f1 = await pg.evaluate("(() => { const s = DW.doc.layers[0].strokes.find(s => !s.w); return Math.round(Math.max(...s.pts.map(q => q.x))); })()")
        print('fill [has seed, right edge] before', f0, 'after moving the corner', f1)
        if not f0 or not f0[0] or not (f1 > f0[1] + 150): errs.append('🪣 fill should follow its lines: %s → %s' % (f0, f1))
        # fill points are not shown / grabbed: a tap on a line point selects it (orange), tap again unselects
        sel = await pg.evaluate("""(() => { __tap(200, 300); const a = DW.psel ? DW.psel.size : 0; __tap(200, 300); return [a, DW.psel ? DW.psel.size : 0]; })()""")
        print('tap select', sel)
        if sel != [1, 0]: errs.append('a tap on a point should select / unselect it: %s' % sel)
        # 〰 curvature: drag right on a corner makes it round (c > 0, k gone)
        cv = await pg.evaluate("""(() => { DW.tool = 'pts'; DW.ptm = 'curve'; dwSync(); const st = DW.doc.layers[0].strokes.find(s => s.w), q = st.pts[0]; dwDown(__ev(q.x, q.y)); dwMove(__ev(q.x + 150, q.y)); dwUp(__ev(q.x + 150, q.y)); return [!!q.k, q.c]; })()""")
        print('curvature', cv)
        if cv[0] or not cv[1] or cv[1] < 0.5: errs.append('〰 curvature drag wrong: %s' % cv)
        # ✂ Xoá đoạn: the closed square opens (the top edge goes)
        de = await pg.evaluate("""(() => { DW.ptm = 'dele'; const st = DW.doc.layers[0].strokes.find(s => s.w); const n = st.pts.length; __tap(400, 300); return [st.closed, st.pts.length === n]; })()""")
        print('delete edge [closed, same points]', de)
        if de[0] or not de[1]: errs.append('✂ Xoá đoạn should open the square: %s' % de)
        # 🧽 rub across the middle of a straight line → 2 lines; a tap inside the fill (away from lines) removes the fill
        er = await pg.evaluate("""(() => { dwPush(); dwAddStroke([{x: 150, y: 1100}, {x: 950, y: 1100}], {c: '#111', w: 6}); DW.tool = 'erase'; dwSync(); const L = DW.doc.layers[0], n0 = L.strokes.length;
            dwDown(__ev(550, 1060)); dwMove(__ev(550, 1100)); dwMove(__ev(550, 1140)); dwUp(__ev(550, 1140)); const lines = L.strokes.filter(s => s.w && Math.abs(s.pts[0].y - 1100) < 1);
            const nf = L.strokes.filter(s => !s.w).length; __tap(450, 500); return [n0, lines.length, lines.every(s => s.pts.length === 2), nf, L.strokes.filter(s => !s.w).length]; })()""")
        print('eraser [strokes before, line pieces, 2 points each, fills before, fills after tap]', er)
        if er[1] != 2 or not er[2] or er[3] != 1 or er[4] != 0: errs.append('🧽 eraser wrong: %s' % er)
        # 🔻 a hand line with many points → fewer
        rd = await pg.evaluate("""(() => { const raw = []; for (let i = 0; i <= 200; i++) raw.push({x: 150 + i * 4, y: 1500 + 40 * Math.sin(i / 20)}); dwPush(); dwAddStroke(raw, {c: '#111', w: 6}); const st = DW.doc.layers[0].strokes[DW.doc.layers[0].strokes.length - 1], n0 = st.pts.length; dwReduce(); return [n0, st.pts.length]; })()""")
        print('reduce', rd)
        if not rd[1] < rd[0] / 4: errs.append('🔻 should drop most points: %s' % rd)
        await pg.evaluate("DW.tool = 'edit'; dwSync(); dwDraw()"); await pg.screenshot(path='ve_kieu_moho_3.png')
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
