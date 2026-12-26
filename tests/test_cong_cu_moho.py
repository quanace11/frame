import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9800'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Moho-style tools in ✏️ Xưởng vẽ xương: ⬭ Vẽ hình (rect / oval / star / arrow / line), ➕ Điểm (add / delete / smooth /
# sharp corner), 🖌 Đổi nét, ✂ mask layer (pupil only inside the eye white) also on the timeline and when bent
EV = """(() => { const r = DW.cv.getBoundingClientRect(), V = DW.vw; window.__ev = (x, y) => ({clientX: r.left + (V[0] * x + V[4]) / DPR, clientY: r.top + (V[3] * y + V[5]) / DPR, pointerId: 5}); })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9800/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        await pg.click('#ppEmpty .dwOpen'); await pg.wait_for_timeout(500)
        await pg.evaluate(EV)
        await pg.click('[data-dwt="geo"]'); await pg.wait_for_timeout(100)
        shapes = []
        for k, a, bb in [('rect', (200, 200), (500, 400)), ('oval', (600, 200), (900, 400)), ('star', (200, 500), (500, 800)), ('arrow', (600, 600), (950, 600)), ('line', (200, 1000), (900, 1100))]:
            await pg.click('[data-dwgeo="%s"]' % k)
            r = await pg.evaluate("""([a, b]) => { dwDown(__ev(...a)); dwMove(__ev(...b)); dwUp(__ev(...b)); const L = dwLayer(), st = L.strokes[L.strokes.length - 1]; return [st.closed, !!st.fill, st.pts.every(q => q.k), st.pts.length]; }""", [a, bb])
            shapes.append((k, r))
        print('shapes', shapes)
        want = {'rect': [True, True, True, 4], 'oval': [True, True, False, 8], 'star': [True, True, True, 10], 'arrow': [True, True, True, 7], 'line': [False, False, False, 2]}
        for k, r in shapes:
            if r != want[k]: errs.append('%s shape wrong (Moho-like: few points, sharp corners): %s' % (k, r))
        await pg.screenshot(path='cong_cu_moho_hinh.png')
        # ➕ Điểm on the rect (stroke 0): add on its top edge, delete it again, smooth, sharp corner, 🖌 style
        await pg.click('[data-dwt="pts"]'); await pg.wait_for_timeout(100)
        pt = await pg.evaluate("""(() => { const st = dwLayer().strokes[0], n0 = st.pts.length; DW.ptm = 'add'; dwDown(__ev(347, 200)); dwUp(__ev(347, 200)); const n1 = st.pts.length;
            const q = st.pts.find(q => Math.abs(q.x - 347) < 2 && Math.abs(q.y - 200) < 2); DW.ptm = 'del'; dwDown(__ev(347, 200)); dwUp(__ev(347, 200)); const n2 = st.pts.length;
            DW.ptm = 'smooth'; const c0 = {...st.pts[0]}; dwDown(__ev(200, 300)); dwUp(__ev(200, 300)); const moved = Math.hypot(st.pts[0].x - c0.x, st.pts[0].y - c0.y), pk1 = !!st.pk;
            DW.ptm = 'peak'; const q0 = st.pts.reduce((a, q) => Math.hypot(q.x - 200, q.y - 300) < Math.hypot(a.x - 200, a.y - 300) ? q : a); dwDown(__ev(q0.x, q0.y)); dwUp(__ev(q0.x, q0.y)); const pk2 = !!q0.k;
            DW.tool = 'style'; DW.color = '#2f7bff'; DW.width = 14; dwDown(__ev(350, 300)); dwUp(__ev(350, 300));
            return [n0, n1, !!q, n2, Math.round(moved), pk1, pk2, st.c, st.w]; })()""")
        print('points [n0, +1, at tap, -1, corner moved by smooth, pk after smooth, pk after toggle, colour, width]', pt)
        if pt[1] != pt[0] + 1 or not pt[2] or pt[3] != pt[0] or pt[4] < 3 or not pt[6] or pt[7] != '#2f7bff' or pt[8] != 14: errs.append('point tools wrong: %s' % pt)
        # ✂ mask: eye white (layer below) + pupil (mask layer) half outside
        await pg.evaluate("""(() => { dwAddLayer('Mắt trắng'); const c = []; for (let a = 0; a < 6.28; a += 0.15) c.push({x: 540 + 80 * Math.cos(a), y: 1400 + 80 * Math.sin(a)}); dwAddStroke(c, {closed: true, fill: '#ffffff', c: '#111', w: 6});
            dwAddLayer('Con ngươi'); const d = []; for (let a = 0; a < 6.28; a += 0.15) d.push({x: 610 + 50 * Math.cos(a), y: 1400 + 50 * Math.sin(a)}); dwAddStroke(d, {closed: true, fill: '#000000', c: '#000', w: 0}); dwSync(); })()""")
        cid = await pg.evaluate("dwLayer().id")
        PIX = """(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); dwDrawDoc(x, DW.doc, DW.bones, null); const a = (X, Y) => x.getImageData(X, Y, 1, 1).data; return [a(640, 1400)[3], a(650, 1400)[0], a(645, 1400)[0], a(655, 1400)[3]]; })()"""
        before = await pg.evaluate(PIX.replace('a(650, 1400)[0], a(645, 1400)[0], ', ''))
        await pg.click('[data-dwlc="%s"]' % cid); await pg.wait_for_timeout(100)
        on = await pg.evaluate("!!dwLayer().clip")
        # inside the white (590..620) = black; outside the white (x 640) = pupil cut away (only the white's outline / nothing)
        m = await pg.evaluate("""(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#f00'; x.fillRect(0,0,W,H); dwDrawDoc(x, DW.doc, DW.bones, null); const a = (X, Y) => [...x.getImageData(X, Y, 1, 1).data]; return [a(600, 1400), a(650, 1400)]; })()""")
        print('mask on', on, 'inside the white', m[0], 'outside the white', m[1], 'no mask alpha outside', before)
        if not on or m[0][:3] != [0, 0, 0] or m[1][:3] != [255, 0, 0]: errs.append('✂ mask wrong: %s' % m)
        await pg.screenshot(path='cong_cu_moho_mask.png')
        # into the timeline: the mask still works on the layer drawn by drawPuppet
        await pg.click('#dwDone'); await pg.wait_for_timeout(600); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        t = await pg.evaluate("""(() => { const p = S.pp.parts.find(q => q.dv), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#f00'; x.fillRect(0,0,W,H); drawPuppet(x, {}, null); const a = (X, Y) => [...x.getImageData(X, Y, 1, 1).data].slice(0, 3); return [a(600, 1400), a(650, 1400), p.dv.layers.some(L => L.clip)]; })()""")
        print('timeline', t)
        if t[0] != [0, 0, 0] or t[1] != [255, 0, 0] or not t[2]: errs.append('mask lost on the timeline: %s' % t)
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
