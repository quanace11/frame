import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9797'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# ✏️ Xưởng vẽ xương: draw a character in layers with vector lines (a real pen stroke on the canvas, closed filled shapes),
# 🧲 soft point drag, 🪣 fill, bones, 🤸 pose preview (the bent arm stays one piece: no tear), ✓ Xong → a layer that
# poses on the timeline with f.pp[id].b, saved through ppPartMeta, undo; reopen to edit keeps the layers
# shapes in frame coords (W=1080, H=1920): a body, an arm hanging from the shoulder (its own layer), a head
SHAPES = """(() => {
  const rect = (x0, y0, x1, y1) => { const p = []; for (let x = x0; x <= x1; x += 20) p.push({x, y: y0}); for (let y = y0; y <= y1; y += 20) p.push({x: x1, y}); for (let x = x1; x >= x0; x -= 20) p.push({x, y: y1}); for (let y = y1; y >= y0; y -= 20) p.push({x: x0, y}); return p; };
  DW.sel = DW.doc.layers[0].id; dwAddStroke(rect(440, 600, 640, 1100), {closed: true, fill: '#e84a4a', c: '#111', w: 8});
  dwAddLayer('Tay trái'); dwAddStroke(rect(380, 620, 430, 1040), {closed: true, fill: '#f1c27d', c: '#111', w: 8});
  dwAddLayer('Đầu'); const c = []; for (let a = 0; a < 6.28; a += 0.2) c.push({x: 540 + 110 * Math.cos(a), y: 470 + 110 * Math.sin(a)}); dwAddStroke(c, {closed: true, fill: '#f1c27d', c: '#111', w: 8});
  DW.bones = [{id:'spine', n:'Lưng', x:540, y:1080, ex:540, ey:620, par:null}, {id:'head', n:'Đầu', x:540, y:590, ex:540, ey:370, par:'spine'},
              {id:'armL', n:'Tay', x:405, y:640, ex:405, ey:840, par:'spine'}, {id:'foreL', n:'Cẳng tay', x:405, y:840, ex:405, ey:1030, par:'armL'}];
  dwSync(); dwDraw(); return DW.doc.layers.map(l => l.name + ':' + l.strokes.length); })()"""
# render the workshop drawing with angles → [opaque px, connected pieces, px whose alpha changed vs rest] (only layer `only` if given)
SHAPE = """(([ang, only]) => { const c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d');
  const doc = only ? {layers: DW.doc.layers.filter(l => l.name === only)} : DW.doc;
  const draw = a => { x.clearRect(0,0,W,H); dwDrawDoc(x, doc, DW.bones, a); return x.getImageData(0,0,W,H).data; };
  const a = draw(ang), r = draw(null), S2=3, gw=Math.ceil(W/S2), gh=Math.ceil(H/S2), m=new Uint8Array(gw*gh); let n=0, ch=0;
  for (let j=0;j<gh;j++) for (let i=0;i<gw;i++) { const k=((j*S2)*W+i*S2)*4; if (a[k+3]>100) { m[j*gw+i]=1; n++; } if (Math.abs(a[k+3]-r[k+3])>100) ch++; }
  let big=0; const seen=new Uint8Array(gw*gh), st=[];
  for (let s=0;s<m.length;s++) { if (!m[s]||seen[s]) continue; let sz=0; st.push(s); seen[s]=1; while(st.length){ const v=st.pop(); sz++; const X=v%gw, Y=(v-X)/gw; for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const XX=X+dx, YY=Y+dy; if (XX<0||YY<0||XX>=gw||YY>=gh) continue; const u=YY*gw+XX; if (m[u]&&!seen[u]) { seen[u]=1; st.push(u); } } } if (sz>10) big++; }
  return [n, big, ch]; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9797/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        await pg.click('#ppEmpty .dwOpen'); await pg.wait_for_timeout(500)
        if not await pg.evaluate("!!DW && !!document.getElementById('dwWrap')"): errs.append('✏️ Xưởng vẽ xương did not open')
        # a real pen stroke on the canvas (pointer events): a line in the first layer
        box = await pg.evaluate("(() => { const r = DW.cv.getBoundingClientRect(), v = DW.vw; return {l: r.left, t: r.top, k: v[0] / DPR, ox: v[4] / DPR, oy: v[5] / DPR}; })()")
        s2c = lambda x, y: (box['l'] + box['ox'] + x * box['k'], box['t'] + box['oy'] + y * box['k'])
        await pg.mouse.move(*s2c(200, 1500)); await pg.mouse.down()
        for i in range(1, 21): await pg.mouse.move(*s2c(200 + i * 30, 1500 + (i % 4) * 6))
        await pg.mouse.up(); await pg.wait_for_timeout(100)
        st = await pg.evaluate("(() => { const s = DW.doc.layers[0].strokes[0]; return s ? [s.pts.length, s.closed, Math.round(s.pts[0].x), Math.round(s.pts[s.pts.length-1].x)] : null; })()")
        print('pen stroke [points, closed, x0, x1]', st)
        if not st or st[0] < 10 or st[1] or abs(st[2] - 200) > 15 or abs(st[3] - 800) > 15: errs.append('pen stroke not drawn right: %s' % st)
        # 🧲 soft point drag: grab the middle point with the magnet → neighbours follow less and less
        mv = await pg.evaluate("""(() => { DW.tool = 'edit'; DW.mag = 120; dwSync(); const s = DW.doc.layers[0].strokes[0], i = Math.floor(s.pts.length / 2), q = s.pts[i], y0 = s.pts.map(p => p.y);
            const r = DW.cv.getBoundingClientRect(), V = DW.vw, sc = ([x, y]) => ({clientX: r.left + (V[0] * x + V[4]) / DPR, clientY: r.top + (V[3] * y + V[5]) / DPR, pointerId: 7, pointerType: 'pen', pressure: 0.5});
            dwDown(sc([q.x, q.y])); dwMove(sc([q.x, q.y + 100])); dwUp(sc([q.x, q.y + 100]));
            return s.pts.map((p, k) => Math.round(p.y - y0[k])); })()""")
        print('magnet moves', mv)
        mid = len(mv) // 2
        if not (95 <= mv[mid] <= 105 and 0 < mv[mid + 2] < mv[mid] and mv[0] == 0 and mv[-1] == 0): errs.append('magnet drag wrong: %s' % mv)
        await pg.evaluate("dwUndo(); dwUndo()")   # take the test line away (drag + stroke)
        if await pg.evaluate("DW.doc.layers[0].strokes.length") != 0: errs.append('workshop undo should take the line away')
        names = await pg.evaluate(SHAPES)
        print('layers', names)
        # 🪣 fill: tap inside the body with a new colour
        await pg.evaluate("""(() => { DW.tool = 'fill'; DW.fill = '#3fb950'; DW.sel = DW.doc.layers[0].id; const r = DW.cv.getBoundingClientRect(), V = DW.vw; const e = {clientX: r.left + (V[0] * 540 + V[4]) / DPR, clientY: r.top + (V[3] * 900 + V[5]) / DPR, pointerId: 8}; dwDown(e); dwUp(e); })()""")
        if not await pg.evaluate("DW.doc.layers[0].strokes.some(s => s.fill === '#3fb950' && !s.w)"): errs.append('🪣 did not fill the body')
        # 🤸 pose preview: the arm (own layer, upper + forearm in ONE shape) bends at the elbow and stays one piece
        rest = await pg.evaluate(SHAPE, [None, 'Tay trái'])
        bent = await pg.evaluate(SHAPE, [{'armL': 50, 'foreL': 70}, 'Tay trái'])
        body = await pg.evaluate(SHAPE, [{'armL': 50, 'foreL': 70}, 'Thân'])
        print('arm rest', rest, 'bent', bent, 'body while the arm moves', body)
        if bent[1] != 1: errs.append('the bent arm tore: %s' % bent)
        if bent[2] < 800: errs.append('the arm did not move: %s' % bent)
        if abs(bent[0] - rest[0]) > 0.15 * rest[0]: errs.append('the arm stretched / shrank too much: %s %s' % (rest, bent))
        if body[2] > 30: errs.append('the body moved with the arm: %s' % body)
        await pg.click('[data-dwm="pose"]'); await pg.evaluate("DW.pose = {armL: 50, foreL: 70, head: 15}; dwDraw()"); await pg.wait_for_timeout(150)
        await pg.screenshot(path='xuong_ve_thu.png')
        # IK in the workshop: drag the forearm's tip
        ik = await pg.evaluate("""(() => { DW.pose = {}; const w = dwBoneWorld(true).find(o => o.b.id === 'foreL'), T = {x: w.t.x + 150, y: w.t.y - 250};
            const r = DW.cv.getBoundingClientRect(), V = DW.vw, sc = q => ({clientX: r.left + (V[0] * q.x + V[4]) / DPR, clientY: r.top + (V[3] * q.y + V[5]) / DPR, pointerId: 9});
            dwDown(sc(w.t)); const ik = DW.act && DW.act.ik; dwMove(sc(T)); dwUp(sc(T)); const n = dwBoneWorld(true).find(o => o.b.id === 'foreL'); return [ik, Math.round(Math.hypot(n.t.x - T.x, n.t.y - T.y))]; })()""")
        print('IK [used, miss]', ik)
        if not ik[0] or ik[1] > 3: errs.append('workshop IK wrong: %s' % ik)
        # ✓ Xong → a layer in the project
        await pg.click('#dwDone'); await pg.wait_for_timeout(600)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        info = await pg.evaluate("(() => { const p = S.pp && S.pp.parts.find(q => q.dv); return p ? [p.lname, p.dv.layers.length, skBones(p).length, !!p.c, !!ppPartMeta(p).dv, !!DW] : null; })()")
        print('part', info)
        if not info or info[1] != 3 or info[2] != 4 or not info[3] or not info[4] or info[5]: errs.append('✓ Xong did not make the layer: %s' % info)
        # pose it on the timeline (f.pp[id].b) → the frame picture changes, the arm still one piece
        tl = await pg.evaluate("""(() => { const p = S.pp.parts.find(q => q.dv), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
            const g = P => { x.clearRect(0,0,W,H); drawPuppet(x, P, null); return x.getImageData(0,0,W,H).data; };
            const a = g({}), b = g({[p.id]: {b: {armL: 60, foreL: 40}}}); let n = 0; for (let i = 3; i < a.length; i += 16) if (Math.abs(a[i] - b[i]) > 100) n++; return n; })()""")
        print('timeline pose changes', tl)
        if tl < 300: errs.append('posing the layer on the timeline does nothing: %s' % tl)
        # 🦴 Xương mềm on the Ghép panel works on it (🤸 Kéo xương)
        await pg.evaluate("ppSel = S.pp.parts.find(q => q.dv).id; ppSyncBar(); skToggle('pose')")
        if await pg.evaluate("skMode") != 'pose': errs.append('🤸 Kéo xương should work on a drawn layer')
        await pg.evaluate("skToggle('pose')")
        await pg.evaluate("requestRender()"); await pg.wait_for_timeout(200); await pg.screenshot(path='xuong_ve_layer.png')
        # reopen to edit: same layers; a change goes back into the same part, undo brings the old drawing back
        await pg.evaluate("histFlush(); dwOpenAuto()"); await pg.wait_for_timeout(400)
        if await pg.evaluate("DW && DW.edit && DW.doc.layers.length") != 3: errs.append('reopen should edit the 3 layers')
        await pg.evaluate("DW.sel = DW.doc.layers[2].id; dwPush(); dwAddStroke([{x:500,y:450},{x:520,y:440},{x:560,y:440},{x:580,y:450}], {c:'#111', w:6})")
        await pg.click('#dwDone'); await pg.wait_for_timeout(500)
        n = await pg.evaluate("S.pp.parts.filter(q => q.dv).length + ':' + S.pp.parts.find(q => q.dv).dv.layers[2].strokes.length")
        if n != '1:2': errs.append('edit should update the same part: %s' % n)
        await pg.wait_for_timeout(600); await pg.evaluate("histFlush(); undo()"); await pg.wait_for_timeout(300)
        if await pg.evaluate("S.pp.parts.find(q => q.dv).dv.layers[2].strokes.length") != 1: errs.append('undo should bring the old drawing back')
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
