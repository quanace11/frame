import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9804'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
        # 🪣 pressure lines: the fill reaches under the thin parts (no white sliver) and stays inside; a tap right next to a line
        # (in the bridged band) keeps the bridge, so it does not run through the 6 px gap into the other half
        sl = await pg.evaluate("""(() => { const L = dwAddLayer(); DW.sel = L.id; DW.fillAll = false; DW.gap = 4; DW.snap = false;
            const pen = (pts, w) => L.strokes.push({ id: dwId(), pts: pts.map((q, i) => ({ x: q.x, y: q.y, p: 0.25 + 1.5 * (0.15 + 0.7 * Math.abs(Math.sin(i * 0.7))) })), c: '#111111', w, closed: false, fill: null, vw: 1 });
            const arc = (a0, a1) => Array.from({length: 21}, (_, i) => { const a = a0 + (a1 - a0) * i / 20; return { x: 500 + 250 * Math.cos(a), y: 1300 + 250 * Math.sin(a) }; });
            pen(arc(0.01, 2.08), 10); pen(arc(2.11, 4.17), 10); pen(arc(4.2, 6.27), 10); pen([{x: 256, y: 1360}, {x: 500, y: 1365}, {x: 738, y: 1360}], 8);
            DW.color = DW.fill = '#ff8800'; dwRegionFill({ x: 500, y: 1200 }); DW.color = DW.fill = '#3366ff'; dwRegionFill({ x: 500, y: 1371 });
            const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); for (const l of DW.doc.layers) if (l !== L) l.hide = true; dwDrawDoc(x, DW.doc, null, null); for (const l of DW.doc.layers) l.hide = false;
            const d = x.getImageData(0, 0, W, H).data; let white = 0, over = 0, orangeLow = 0;
            for (let y = 1040; y < 1560; y++) for (let X = 240; X < 760; X++) { const r = Math.hypot(X - 500, y - 1300), k = (y * W + X) * 4, wh = d[k] > 235 && d[k + 1] > 235 && d[k + 2] > 235;
              if (r < 248 && wh) white++; if (r > 254 && Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]) > 80) over++; if (y > 1380 && r < 230 && d[k] > 200 && d[k + 2] < 100) orangeLow++; }
            return [white, over, orangeLow, L.strokes.filter(s => !s.w).length]; })()""")
        print('pressure fill [white inside, outside, orange in the bottom half, fills]', sl)
        if sl[0] > 40 or sl[1] > 10 or sl[2] > 0 or sl[3] != 2: errs.append('🪣 fill with pressure lines wrong: %s' % sl)
        gp = await pg.evaluate("""(() => { const L = dwAddLayer(); DW.sel = L.id; DW.fillAll = false; DW.gap = 4;
            L.strokes.push({ id: dwId(), pts: [{x: 100, y: 100}, {x: 500, y: 100}, {x: 500, y: 400}, {x: 100, y: 400}], c: '#111111', w: 6, closed: true, fill: null, pk: true });
            L.strokes.push({ id: dwId(), pts: [{x: 100, y: 250}, {x: 488, y: 250}], c: '#111111', w: 6, closed: false, fill: null, pk: true });   // ends 6 px before the right wall
            DW.color = DW.fill = '#3366ff'; dwRegionFill({ x: 300, y: 256 }); const f = L.strokes.find(s => !s.w);
            return f ? [Math.round(Math.min(...f.pts.map(q => q.y))), Math.round(Math.max(...f.pts.map(q => q.y))), f.gap] : null; })()""")
        print('tap next to a line [top, bottom, bridge]', gp)
        if not gp or gp[0] < 240 or gp[1] < 390 or gp[2] != 4: errs.append('🪣 tap next to a line should fill only its side, keeping the bridge: %s' % gp)
        await pg.evaluate("DW.doc.layers.forEach((l, i) => l.hide = i !== DW.doc.layers.length - 2); dwDraw()"); await pg.screenshot(path='ve_kieu_moho_4.png'); await pg.evaluate("DW.doc.layers.forEach(l => l.hide = false)")
        print('ERR', errs)
        await b.close()
asyncio.run(main())
