import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9966'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🧠 Xương thông minh in ✏️ Xưởng vẽ xương (Moho smart bone actions): pick a control bone, turn it, drag the drawing's points
# at that angle → a key; between 0 and the key the change blends, the 🪣 fill follows the outline, workshop undo, ✓ Xong keeps
# it in p.dv.smart, the timeline pose (f.pp[id].b) uses it, ppPartMeta carries it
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
EV = """(([x, y]) => { const r = DW.cv.getBoundingClientRect(), V = DW.vw; return {clientX: r.left + (V[0] * x + V[4]) / DPR, clientY: r.top + (V[3] * y + V[5]) / DPR, pointerId: 11, pointerType: 'pen', pressure: 0.5}; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9966/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        await pg.click('#ppEmpty .dwOpen'); await pg.wait_for_timeout(500)
        await pg.evaluate(SHAPES)
        await pg.evaluate("window.EV = " + EV + "; 0")
        # 🪣 fill inside the arm (its own layer) → a fill shape that should follow the outline
        await pg.evaluate("""(() => { DW.tool = 'fill'; DW.fill = '#3fb950'; DW.sel = DW.doc.layers[1].id; const e = EV([405, 900]); dwDown(e); dwUp(e); })()""")
        fillId = await pg.evaluate("(DW.doc.layers[1].strokes.find(s => !dwLineOf(s)) || {}).id || null")
        if not fillId: errs.append('🪣 did not fill the arm')
        await pg.click('[data-dwm="smart"]'); await pg.wait_for_timeout(150)
        if await pg.evaluate("DW.mode") != 'smart': errs.append('🧠 Thông minh mode did not open')
        # turn the forearm bone by dragging it: from straight down (405, 960) around its head (405, 840) to the left → +90°
        rot = await pg.evaluate("""(() => { dwDown(EV([405, 960])); dwMove(EV([340, 900])); dwMove(EV([285, 840])); dwUp(EV([285, 840]));
            const c = dwSmCur(); return [c && c.bone, Math.round(DW.pose.foreL || 0), DW.doc.smart.length]; })()""")
        print('control bone [bone, angle, actions]', rot)
        if rot[0] != 'foreL' or abs(abs(rot[1]) - 90) > 3 or rot[2] != 1: errs.append('turning the bone should make it the control bone at ±90: %s' % rot)
        await pg.evaluate("DW.pose = {foreL: 90}; dwSync(); dwDraw()")
        # drag a forearm point (rest y ≈ 1000) 60 px
        nu = await pg.evaluate("DW.undo.length")
        drag = await pg.evaluate("""(() => { const q = dwSmPoints().filter(o => o.L === DW.doc.layers[1] && o.ry > 980).sort((a, b) => a.rx - b.rx)[0];
            DW.mag = 60; dwDown(EV([q.x, q.y])); dwMove(EV([q.x + 30, q.y])); dwMove(EV([q.x + 60, q.y + 10])); dwUp(EV([q.x + 60, q.y + 10]));
            const n = dwSmPoints().find(o => o.st === q.st && o.i === q.i), c = dwSmCur();
            return [Math.round(n.x - q.x), Math.round(n.y - q.y), c.keys.map(k => k.a), Object.keys(c.keys[0] ? c.keys[0].d : {}).length]; })()""")
        print('drag [dx, dy, key angles, strokes moved]', drag)
        if abs(drag[0] - 60) > 4 or abs(drag[1] - 10) > 4: errs.append('the point should show where it was dragged: %s' % drag)
        if drag[2] != [90]: errs.append('a key at 90° expected: %s' % drag)
        if await pg.evaluate("DW.undo.length") != nu + 1: errs.append('one drag = one workshop undo step')
        # fill follows: its offsets at 90° exist
        if fillId and not await pg.evaluate("!!dwSmCur().keys[0].d[%r]" % fillId): errs.append('the 🪣 fill should follow the moved outline')
        # the drawing at 90° differs with vs without the smart action; at 45° the offsets are half
        diff = await pg.evaluate("""(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
            const g = (d, a) => { x.clearRect(0,0,W,H); dwDrawDoc(x, d, DW.bones, a); return x.getImageData(0,0,W,H).data; };
            const no = {layers: DW.doc.layers}, A = g(DW.doc, {foreL: 90}), B = g(no, {foreL: 90}); let n = 0; for (let i = 3; i < A.length; i += 16) if (Math.abs(A[i] - B[i]) > 100) n++;
            const id = Object.keys(dwSmCur().keys[0].d).find(k => DW.doc.layers[1].strokes.some(s => s.id === k && dwLineOf(s))), full = dwSmDelta(DW.doc, {foreL: 90})[id], half = dwSmDelta(DW.doc, {foreL: 45})[id];
            let e = 0, m = 0; full.forEach((v, i) => { e = Math.max(e, Math.abs(v / 2 - half[i])); m = Math.max(m, Math.abs(v)); });
            return [n, Math.round(m), Math.round(e * 10) / 10, dwSmDelta(DW.doc, {foreL: 0}), dwSmDelta(DW.doc, {armL: 90})]; })()""")
        print('render diff / max offset / half error / at 0 / other bone', diff)
        if diff[0] < 30: errs.append('the smart action should change the drawing at 90°: %s' % diff)
        if diff[1] < 40 or diff[2] > 0.2: errs.append('at 45° the change should be half: %s' % diff)
        if diff[3] is not None or diff[4] is not None: errs.append('at 0° / another bone nothing should change: %s' % diff)
        await pg.screenshot(path='xuong_thong_minh_ve.png')
        # workshop undo takes the key away, redo brings it back
        u = await pg.evaluate("dwUndo(); const a = dwSmCur() ? dwSmCur().keys.length : -1; dwRedo(); [a, dwSmCur() ? dwSmCur().keys.length : -1]")
        print('undo/redo keys', u)
        if u != [0, 1]: errs.append('workshop undo/redo of the key wrong: %s' % u)
        # a tap without moving changes nothing
        tap = await pg.evaluate("""(() => { const s = JSON.stringify(DW.doc.smart), n = DW.undo.length; DW.pose = {foreL: 60}; const q = dwSmPoints().find(o => o.L === DW.doc.layers[1]);
            dwDown(EV([q.x, q.y])); dwUp(EV([q.x, q.y])); return [JSON.stringify(DW.doc.smart) === s, DW.undo.length === n]; })()""")
        if tap != [True, True]: errs.append('a tap on a point should not add a key: %s' % tap)
        # ✓ Xong → p.dv.smart; the timeline pose uses it
        await pg.evaluate("DW.pose = {}; dwMode('draw')")
        await pg.click('#dwDone'); await pg.wait_for_timeout(600)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        info = await pg.evaluate("(() => { const p = S.pp.parts.find(q => q.dv); return p ? [!!(p.dv.smart && p.dv.smart.length), !!(ppPartMeta(p).dv.smart)] : null; })()")
        print('saved', info)
        if info != [True, True]: errs.append('✓ Xong should keep the smart action in p.dv: %s' % info)
        tl = await pg.evaluate("""(() => { const p = S.pp.parts.find(q => q.dv), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
            const g = () => { x.clearRect(0,0,W,H); drawPuppet(x, {[p.id]: {b: {foreL: 90}}}, null); return x.getImageData(0,0,W,H).data; };
            const a = g(), sm = p.dv.smart; p.dv = {...p.dv, smart: undefined}; const b2 = g(); p.dv = {...p.dv, smart: sm};
            let n = 0; for (let i = 3; i < a.length; i += 16) if (Math.abs(a[i] - b2[i]) > 100) n++; return n; })()""")
        print('timeline diff', tl)
        if tl < 30: errs.append('the timeline pose should use the smart action: %s' % tl)
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
