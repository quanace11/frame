import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9799'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 😀 Mặt biểu cảm: in ✏️ Xưởng vẽ xương a ready face layer with 6 expressions (switch layer) sits on the head bone;
# ✥ move / ➕ scale the layer; 🔀 + ＋ make a layer with pictures; ✓ Xong → on the timeline the 😀 row picks the face per
# frame (one undo step), the face holds until the next keyframe, it follows the head bone, saved through ppPartMeta
FACE = """(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), p = S.pp.parts.find(q => q.dv);
  return i => { x.clearRect(0,0,W,H); drawPuppet(x, S.frames[i].pp, null); const d = x.getImageData(380, 300, 320, 340).data; let h = 0; for (let k = 0; k < d.length; k += 8) h = (h * 31 + d[k] + 3 * d[k+1] + 7 * d[k+2] + d[k+3]) % 1000003; return h; }; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9799/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        await pg.click('#ppEmpty .dwOpen'); await pg.wait_for_timeout(500)
        await pg.evaluate("""(() => { const c = []; for (let a = 0; a < 6.28; a += 0.2) c.push({x: 540 + 130 * Math.cos(a), y: 470 + 130 * Math.sin(a)});
            dwAddStroke(c, {closed: true, fill: '#f1c27d', c: '#111', w: 8}); const r = []; for (let y = 600; y <= 1100; y += 25) r.push({x: 640, y}); for (let y = 1100; y >= 600; y -= 25) r.push({x: 440, y}); dwAddStroke(r, {closed: true, fill: '#e84a4a', c: '#111', w: 8});
            DW.bones = [{id:'spine', n:'Lưng', x:540, y:1080, ex:540, ey:610, par:null}, {id:'head', n:'Đầu', x:540, y:600, ex:540, ey:340, par:'spine'}]; dwSync(); dwDraw(); })()""")
        await pg.click('#dwFace'); await pg.wait_for_timeout(200)
        f = await pg.evaluate("(() => { const L = DW.doc.layers.find(l => l.vars); return L ? [L.name, L.bind, L.vars.map(v => v.name), L.vars.map(v => v.strokes.length), L.strokes === L.vars[L.vi].strokes] : null; })()")
        print('face layer', f)
        if not f or f[1] != 'head' or len(f[2]) != 6 or min(f[3]) < 2 or not f[4]: errs.append('😀 Mặt biểu cảm layer wrong: %s' % f)
        # ✥ move and ➕ scale the face layer (every picture moves)
        mv = await pg.evaluate("""(() => { const L = dwLayer(), q = L.vars[3].strokes[0].pts[0], x0 = q.x; const r = DW.cv.getBoundingClientRect(), V = DW.vw, sc = (x, y) => ({clientX: r.left + (V[0] * x + V[4]) / DPR, clientY: r.top + (V[3] * y + V[5]) / DPR, pointerId: 3});
            DW.tool = 'move'; dwDown(sc(540, 470)); dwMove(sc(560, 470)); dwUp(sc(560, 470)); const x1 = q.x; dwScaleLayer(1.1); return [Math.round(x1 - x0), Math.round(L.vars[3].strokes[0].pts[0].x - x1)]; })()""")
        print('move / scale of a hidden picture', mv)
        if mv[0] != 20 or mv[1] == 0: errs.append('✥ / ➕ should move every picture of the layer: %s' % mv)
        # pick the cry picture in the workshop, undo keeps strokes pointing at the shown picture
        await pg.click('[data-dwv$=":2"]'); await pg.evaluate("dwUndo(); dwRedo()")
        if not await pg.evaluate("(() => { const L = DW.doc.layers.find(l => l.vars); return L.strokes === L.vars[L.vi || 0].strokes; })()"): errs.append('after undo the layer lost its picture link')
        await pg.evaluate("(() => { const L = DW.doc.layers.find(l => l.vars); L.vi = 0; dwNorm(DW.doc); dwSync(); dwDraw(); })()")
        await pg.screenshot(path='mat_bieu_cam_xuong.png')
        # 🔀 on the body layer makes 2 pictures, ＋ a third
        await pg.evaluate("DW.sel = DW.doc.layers[0].id; dwSync()")
        bid = await pg.evaluate("DW.doc.layers[0].id")
        await pg.click('[data-dwvs="%s"]' % bid); await pg.click('[data-dwva="%s"]' % bid)
        if await pg.evaluate("DW.doc.layers[0].vars && DW.doc.layers[0].vars.length") != 3: errs.append('🔀 + ＋ should give 3 pictures')
        await pg.evaluate("(() => { const L = DW.doc.layers[0]; delete L.vars; delete L.vi; dwSync(); })()")
        await pg.click('#dwDone'); await pg.wait_for_timeout(600); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        for _ in range(2): await pg.evaluate("addFrame()"); await pg.wait_for_timeout(250)
        await pg.evaluate("(() => { const id = S.pp.parts.find(q => q.dv).id; S.frames.forEach(f => { f.lip = null; }); selectFrame(0); setTool('puppet'); ppSel = id; ppSyncBar(); })()"); await pg.wait_for_timeout(300)
        if await pg.evaluate("getComputedStyle(document.getElementById('dwFaceRow')).display") == 'none': errs.append('the 😀 row should show for the drawn layer')
        chips = await pg.evaluate("[...document.querySelectorAll('#dwFaceRow [data-dwfs]')].map(b => b.textContent)")
        print('row', chips)
        if len(chips) != 6: errs.append('6 faces expected in the row: %s' % chips)
        await pg.evaluate("S.frames[1].ppKey = false; ppRetween()")
        n0 = await pg.evaluate("undoStack.length")
        await pg.click('#dwFaceRow [data-dwfs$=":1"]'); await pg.wait_for_timeout(150)   # frame 1: 😀 Cười
        await pg.evaluate("selectFrame(2)"); await pg.wait_for_timeout(200)
        await pg.click('#dwFaceRow [data-dwfs$=":2"]'); await pg.wait_for_timeout(150)   # frame 3: 😭 Khóc
        sw = await pg.evaluate("(() => { const id = S.pp.parts.find(q => q.dv).id; return S.frames.map(f => ((f.pp[id] || {}).sw || {})); })()")
        vals = [list(x.values())[0] if x else None for x in sw]
        print('faces per frame', vals, 'undo steps', await pg.evaluate("undoStack.length") - n0)
        if vals != [1, 1, 2]: errs.append('faces should be smile, smile (held), cry: %s' % vals)
        if await pg.evaluate("undoStack.length") - n0 != 2: errs.append('each tap = one undo step')
        h = await pg.evaluate("(() => { const g = " + FACE + "; return [g(0), g(1), g(2)]; })()")
        print('face picture hashes', h)
        if h[0] != h[1] or h[0] == h[2]: errs.append('frame pictures should be smile, smile, cry: %s' % h)
        # the face follows the head bone
        tilt = await pg.evaluate("""(() => { const p = S.pp.parts.find(q => q.dv), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
            const g = P => { x.clearRect(0,0,W,H); drawPuppet(x, P, null); return x.getImageData(0,0,W,H).data; }; const a = g({[p.id]: {}}), b = g({[p.id]: {b: {head: 30}}});
            let n = 0; for (let i = 3; i < a.length; i += 16) if (Math.abs(a[i] - b[i]) > 100) n++; return n; })()""")
        if tilt < 300: errs.append('the face should turn with the head: %s' % tilt)
        if not await pg.evaluate("(() => { const m = ppPartMeta(S.pp.parts.find(q => q.dv)); return m.dv.layers.some(L => L.vars && L.vars.length === 6); })()"): errs.append('faces not saved through ppPartMeta')
        await pg.evaluate("requestRender()"); await pg.wait_for_timeout(200); await pg.screenshot(path='mat_bieu_cam.png')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(150)
        if await pg.evaluate("(() => { const id = S.pp.parts.find(q => q.dv).id; return ((S.frames[2].pp[id] || {}).sw || {}); })()"): pass
        v2 = await pg.evaluate("(() => { const id = S.pp.parts.find(q => q.dv).id, s = (S.frames[2].pp[id] || {}).sw; return s ? Object.values(s)[0] : null; })()")
        if v2 == 2: errs.append('undo should take the cry face away')
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
