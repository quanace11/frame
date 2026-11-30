import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','9801'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Drawing like Moho in ✏️ Xưởng vẽ xương: the pen keeps the hand's line (few points, no re-drawn wobble), 🧲 ends weld onto
# lines already there, ✚ Chấm điểm builds a curve point by point (closed = filled), 🪣 Tô vùng fills the area 3 separate
# lines close (with a hole for what is inside), refuses an open area, ⬚ several points move together, a sharp corner per
# point, 💧 picks from the drawing and from the frame's background behind
EV = """(() => { const r = DW.cv.getBoundingClientRect(), V = DW.vw; window.__ev = (x, y, id) => ({clientX: r.left + (V[0] * x + V[4]) / DPR, clientY: r.top + (V[3] * y + V[5]) / DPR, pointerId: id || 5}); window.__tap = (x, y) => { dwDown(__ev(x, y)); dwUp(__ev(x, y)); }; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9801/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        # a blue background on the frame (to pick from inside the workshop)
        await pg.evaluate("""(async () => { const bg = bgOf(curFrame()); await ensureLoaded(bg); if (!bg.canvas) { bg.canvas = makeCanvas(W, H); } const x = bg.canvas.getContext('2d'); x.fillStyle = '#123456'; x.fillRect(0, 0, W, H); setTool('puppet'); })()""")
        await pg.wait_for_timeout(300)
        await pg.click('#ppEmpty .dwOpen'); await pg.wait_for_timeout(600)
        await pg.evaluate(EV)
        # pen fidelity: a wavy hand line of 120 points → far fewer points, every input point stays within 1.5 screen px of the drawn curve
        f = await pg.evaluate("""(() => { const raw = []; for (let i = 0; i <= 120; i++) raw.push({x: 150 + i * 6, y: 300 + 60 * Math.sin(i / 12)}); dwPush(); const st = dwAddStroke(raw, {simplify: true}); dwSync();
            const d = dwDense(st.pts, st.closed, st.pk, 2), px = DPR / DW.vw[0]; let worst = 0; for (const q of raw) { let m = Infinity; for (const r of d) m = Math.min(m, Math.hypot(r.x - q.x, r.y - q.y)); worst = Math.max(worst, m); } return [st.pts.length, worst / px, st.closed]; })()""")
        print('pen [points, worst error in screen px, closed]', [f[0], round(f[1], 2), f[2]])
        if f[0] > 40 or f[1] > 1.5 or f[2]: errs.append('pen line not kept: %s' % f)
        # 🧲 a triangle drawn as 3 lines whose ends miss each other by a few px → welded; 🪣 fills it, with a hole for a circle inside
        tri = await pg.evaluate("""(() => { DW.sel = DW.doc.layers[0].id; const L = (a, b) => { const p = []; for (let t = 0; t <= 1.0001; t += 0.05) p.push({x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t}); dwPush(); return dwAddStroke(p, {simplify: true}); };
            const s1 = L([200, 700], [700, 700]), s2 = L([706, 704], [450, 1150]), s3 = L([447, 1156], [196, 705]);
            const c = []; for (let a = 0; a < 6.28; a += 0.2) c.push({x: 450 + 60 * Math.cos(a), y: 850 + 60 * Math.sin(a)}); dwPush(); dwAddStroke(c, {closed: true, c: '#111', w: 6});
            const z = s => [s.pts[0], s.pts[s.pts.length - 1]]; const [a1, b1] = z(s1), [a2, b2] = z(s2), [a3, b3] = z(s3);
            return [Math.hypot(b1.x - a2.x, b1.y - a2.y), Math.hypot(b2.x - a3.x, b2.y - a3.y), Math.hypot(b3.x - a1.x, b3.y - a1.y)]; })()""")
        print('weld gaps', [round(v, 2) for v in tri])
        if max(tri) > 0.01: errs.append('🧲 ends not welded: %s' % tri)
        n0 = await pg.evaluate("DW.doc.layers[0].strokes.length")
        await pg.evaluate("DW.tool = 'fill'; DW.fill = '#ffd23f'; DW.gap = 4; dwSync(); __tap(450, 1000)")
        fill = await pg.evaluate("(() => { const s = DW.doc.layers[0].strokes.find(s => s.fill === '#ffd23f'); return s ? [s.w, (s.holes || []).length, DW.doc.layers[0].strokes.indexOf(s)] : null; })()")
        print('region fill [line width, holes, index]', fill)
        if not fill or fill[0] != 0 or fill[1] != 1 or fill[2] != 0: errs.append('🪣 region fill wrong: %s' % fill)
        px = await pg.evaluate("""(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); dwDrawDoc(x, DW.doc, null, null); const a = (X, Y) => [...x.getImageData(X, Y, 1, 1).data]; return [a(450, 1000), a(450, 850), a(800, 1000)]; })()""")
        print('inside / in the hole / outside', px)
        if px[0][:3] != [255, 210, 63] or px[1][3] != 0 or px[2][3] != 0: errs.append('fill pixels wrong: %s' % px)
        # tapping the same area again with another colour recolours that fill (no second fill)
        await pg.evaluate("DW.fill = '#8e44ad'; __tap(450, 1000)")
        rc = await pg.evaluate("[DW.doc.layers[0].strokes.filter(s => !s.w && s.fill).length, DW.doc.layers[0].strokes[0].fill]")
        if rc != [1, '#8e44ad']: errs.append('🪣 on a fill should recolour it: %s' % rc)
        await pg.evaluate("DW.fill = '#ffd23f'; __tap(450, 1000)")
        # an open V: no fill, the page is not flooded
        await pg.evaluate("""(() => { dwPush(); const a = []; for (let t = 0; t <= 1; t += 0.05) a.push({x: 800 + 100 * t, y: 1300 + 300 * t}); dwAddStroke(a, {simplify: true}); const b = []; for (let t = 0; t <= 1; t += 0.05) b.push({x: 900 + 100 * t, y: 1600 - 300 * t}); dwAddStroke(b, {simplify: true}); })()""")
        n1 = await pg.evaluate("DW.doc.layers[0].strokes.length")
        await pg.evaluate("DW.fill = '#ff6fa8'; __tap(900, 1450)")
        if await pg.evaluate("DW.doc.layers[0].strokes.some(s => s.fill === '#ff6fa8')"): errs.append('an open area must not be filled')
        # ✚ Chấm điểm: 4 taps + tap the first = closed filled shape
        nd = await pg.evaluate("""(() => { DW.sel = DW.doc.layers[0].id; DW.tool = 'node'; DW.geoFill = true; DW.fill = '#3fb950'; dwSync(); for (const [x, y] of [[100, 1400], [300, 1380], [320, 1600], [120, 1620]]) __tap(x, y); const st = DW.node && DW.node.st; const n = st ? st.pts.length : 0; __tap(100, 1400);
            return [n, !!(st && st.closed), st && st.fill, DW.node === null]; })()""")
        print('node tool [points, closed, fill, finished]', nd)
        if nd != [4, True, '#3fb950', True]: errs.append('✚ Chấm điểm wrong: %s' % nd)
        # sharp corner on one point: the drawn curve passes through that corner
        await pg.evaluate("DW.tool = 'pts'; DW.ptm = 'peak'; dwSync(); __tap(300, 1380)")
        k = await pg.evaluate("(() => { const st = DW.doc.layers[0].strokes[DW.doc.layers[0].strokes.length - 1]; return st.pts.map(q => q.k ? 1 : 0); })()")
        if k != [0, 1, 0, 0]: errs.append('◣ should make only that point sharp: %s' % k)
        # ⬚ round up the node shape's points and move them together
        mv = await pg.evaluate("""(() => { DW.tool = 'edit'; DW.mag = 0; dwSync(); const st = DW.doc.layers[0].strokes[DW.doc.layers[0].strokes.length - 1], y0 = st.pts.map(q => q.y);
            const box = [[60, 1340], [380, 1340], [380, 1680], [60, 1680]]; dwDown(__ev(...box[0])); for (const b of box.slice(1)) dwMove(__ev(...b)); dwUp(__ev(...box[3])); const n = DW.psel ? DW.psel.size : 0;
            dwDown(__ev(100, 1400)); dwMove(__ev(100, 1450)); dwUp(__ev(100, 1450)); return [n, st.pts.map((q, i) => Math.round(q.y - y0[i]))]; })()""")
        print('lasso [selected, moved]', mv)
        if mv[0] != 4 or mv[1] != [50, 50, 50, 50]: errs.append('⬚ several points should move together: %s' % mv)
        # 💧 from the drawing (the yellow fill) and from the frame's blue background
        pk = await pg.evaluate("""(() => { DW.tool = 'pick'; DW.pickTo = 'fill'; dwSync(); __tap(450, 1000); const a = DW.fill; DW.pickTo = 'line'; __tap(1000, 200); return [a, DW.color, !!DW.frame]; })()""")
        print('pick', pk)
        if pk != ['#ffd23f', '#123456', True]: errs.append('💧 pick wrong: %s' % pk)
        await pg.evaluate("DW.tool = 'pen'; dwSync(); dwDraw()"); await pg.screenshot(path='ve_kieu_moho.png')
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
