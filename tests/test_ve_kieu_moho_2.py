import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9802'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Drawing like Moho, part 2: ✍ pressure line (thick where pressed hard), 📏 width per point, ✂ cut a line / open a loop,
# ⬚ resize + turn the selected points with the box handles, ⧉ duplicate + ↔ flip a layer
EV = """(() => { const r = DW.cv.getBoundingClientRect(), V = DW.vw; window.__ev = (x, y, id) => ({clientX: r.left + (V[0] * x + V[4]) / DPR, clientY: r.top + (V[3] * y + V[5]) / DPR, pointerId: id || 5}); window.__tap = (x, y) => { dwDown(__ev(x, y)); dwUp(__ev(x, y)); }; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9802/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        await pg.click('#ppEmpty .dwOpen'); await pg.wait_for_timeout(600)
        await pg.evaluate(EV)
        # ✍ a pen line: light at the start, hard at the end
        pr = await pg.evaluate("""(() => { DW.tool = 'pen'; DW.width = 10; DW.snap = false; dwSync(); const pen = (x, y, pr) => ({ ...__ev(x, y), pointerType: 'pen', pressure: pr });
            dwDown(pen(150, 300, 0.1)); for (let i = 1; i <= 30; i++) dwMove(pen(150 + i * 20, 300 + (i % 3), 0.1 + i * 0.03)); dwUp(pen(750, 300, 1));
            const st = DW.doc.layers[0].strokes[0]; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); dwDrawDoc(x, DW.doc, null, null);
            const thick = X => { let n = 0; for (let y = 250; y < 350; y++) if (x.getImageData(X, y, 1, 1).data[3] > 100) n++; return n; };
            return [!!st.vw, st.pts[0].p, st.pts[st.pts.length - 1].p, thick(200), thick(700)]; })()""")
        print('pressure [variable, p start, p end, px thick at start, at end]', pr)
        if not pr[0] or not (pr[1] < pr[2]) or not (pr[3] + 4 < pr[4]): errs.append('✍ pressure line wrong: %s' % pr)
        # 📏 drag a point up = thicker there
        wd = await pg.evaluate("""(() => { DW.tool = 'pts'; DW.ptm = 'wid'; dwSync(); const st = DW.doc.layers[0].strokes[0], q = st.pts[Math.floor(st.pts.length / 2)], p0 = q.p;
            dwDown(__ev(q.x, q.y)); dwMove(__ev(q.x, q.y - 200)); dwUp(__ev(q.x, q.y - 200)); return [p0, q.p]; })()""")
        print('width point before / after', wd)
        if not wd[1] > wd[0] * 1.5: errs.append('📏 width drag should thicken: %s' % wd)
        # ✂ cut the line in two, cut a closed rect open
        ct = await pg.evaluate("""(() => { DW.ptm = 'cut'; const L = DW.doc.layers[0], n0 = L.strokes.length; __tap(450, 301); const n1 = L.strokes.length;
            dwAddStroke([{x:200,y:600},{x:600,y:600},{x:600,y:900},{x:200,y:900}], {closed: true, c: '#111', w: 6, fill: '#fff'}); const r = L.strokes[L.strokes.length - 1]; __tap(400, 600);
            return [n0, n1, r.closed, r.fill, Math.round(r.pts[0].x), Math.round(r.pts[r.pts.length - 1].x)]; })()""")
        print('cut [before, after, rect closed, fill, first x, last x]', ct)
        if ct[1] != ct[0] + 1 or ct[2] or ct[3] or abs(ct[4] - 400) > 15 or ct[4] != ct[5]: errs.append('✂ cut wrong: %s' % ct)
        # ⬚ select the rect's points, resize ×2 with the corner, turn 90° with the knob
        tf = await pg.evaluate("""(() => { DW.tool = 'edit'; DW.mag = 0; dwSync(); const r = DW.doc.layers[0].strokes[DW.doc.layers[0].strokes.length - 1];
            const box = [[150, 550], [650, 550], [650, 950], [150, 950]]; dwDown(__ev(...box[0])); for (const q of box.slice(1)) dwMove(__ev(...q)); dwUp(__ev(...box[3]));
            const n = DW.psel.size, hb = dwSelBox(); const w0 = Math.max(...r.pts.map(q => q.x)) - Math.min(...r.pts.map(q => q.x));
            dwDown(__ev(hb.sx, hb.sy)); dwMove(__ev(hb.c.x + (hb.sx - hb.c.x) * 2, hb.c.y + (hb.sy - hb.c.y) * 2)); dwUp(__ev(0, 0));
            const w1 = Math.max(...r.pts.map(q => q.x)) - Math.min(...r.pts.map(q => q.x)), h1 = Math.max(...r.pts.map(q => q.y)) - Math.min(...r.pts.map(q => q.y));
            const hb2 = dwSelBox(), c = hb2.c, R = Math.hypot(hb2.rx - c.x, hb2.ry - c.y); dwDown(__ev(hb2.rx, hb2.ry)); dwMove(__ev(c.x + R, c.y)); dwUp(__ev(0, 0));
            const w2 = Math.max(...r.pts.map(q => q.x)) - Math.min(...r.pts.map(q => q.x)); return [n, Math.round(w1 / w0 * 100) / 100, Math.round(w2), Math.round(h1)]; })()""")
        print('transform [points, scale, width after turn, height before turn]', tf)
        if tf[0] < 5 or abs(tf[1] - 2) > 0.05 or abs(tf[2] - tf[3]) > 3: errs.append('⬚ resize / turn wrong: %s' % tf)
        # ⧉ duplicate + ↔ flip
        dl = await pg.evaluate("""(() => { const L = DW.doc.layers[0], id = L.id; document.querySelector('[data-dwldup="' + id + '"]').click(); const c = DW.doc.layers[1];
            const xs = st => st.pts.map(q => q.x), a = xs(L.strokes[0]); document.querySelector('[data-dwlfl="' + c.id + '"]').click(); const bx = xs(DW.doc.layers[1].strokes[0]);
            return [DW.doc.layers.length, c.name, c.strokes.length === L.strokes.length, Math.round(a[0]), Math.round(bx[0]), DW.doc.layers[1].strokes[0].id !== L.strokes[0].id]; })()""")
        print('duplicate / flip', dl)
        if dl[0] != 2 or not dl[2] or dl[3] == dl[4] or not dl[5]: errs.append('⧉ / ↔ wrong: %s' % dl)
        await pg.evaluate("dwDraw()"); await pg.screenshot(path='ve_kieu_moho_2.png')
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
