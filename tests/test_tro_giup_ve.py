# 📏 Trợ giúp vẽ (roadmap 51): trục đối xứng dời/xoay được, lưới, thước nét hút vào, phối cảnh 1 điểm, ✋ kéo trên khung.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9993'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
A = "(([x,y])=>curFrame().canvas.getContext('2d').getImageData(x,y,1,1).data[3])"
CLR = "(()=>{curFrame().canvas.getContext('2d').clearRect(0,0,W,H); S.size=10; S.smooth=0; S.shapeMode=''})()"
LINE = "(([a,b,n])=>{strokeBegin({x:a[0],y:a[1],p:.6},0); for(let i=1;i<=n;i++) strokePoint({x:a[0]+(b[0]-a[0])*i/n,y:a[1]+(b[1]-a[1])*i/n,p:.6},i*16); strokeEnd();})"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9993/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("setTool('brush'); S.layer='char'"); await pg.wait_for_timeout(100)
        # the button lives in "Thêm…" of the brush
        check('aidBtn listed in Thêm… for brush + eraser', await pg.evaluate("OPT_MORE.draw.includes('aidBtn') && OPT_MORE.erase.includes('aidBtn')"))
        await pg.evaluate("optMorePop()"); await pg.wait_for_timeout(200)
        check('aidBtn shown in Thêm…', await pg.evaluate("!!document.querySelector('.morePop #aidBtn') && !!document.getElementById('aidBtn').offsetParent"))
        await pg.click('#aidBtn'); await pg.wait_for_timeout(300)
        check('popover opens', await pg.evaluate("!!document.querySelector('.pop.aidPop')"))
        # old symmetry still works: default axis = middle, upright
        await pg.evaluate(CLR); await pg.click('.aidPop [data-aid=sym][data-v="1"]'); await pg.wait_for_timeout(100)
        check('sym on via popover', await pg.evaluate("S.sym===1 && document.getElementById('symBtn').classList.contains('on')"))
        await pg.evaluate(LINE + "([[200,300],[300,300],10])")
        W = await pg.evaluate("W")
        check('default axis mirrors left↔right like before', await pg.evaluate(A + f"([{W}-250,300])") > 0 and await pg.evaluate(A + "([250,300])") > 0)
        await pg.evaluate("undo()")
        check('one undo removes both halves', await pg.evaluate(A + f"([{W}-250,300])") == 0 and await pg.evaluate(A + "([250,300])") == 0)
        # move + turn the axis: 45° through (400, 600) → point (400+d, 600) mirrors to (400, 600+d)
        await pg.evaluate(CLR); await pg.evaluate("S.aidAx={x:400,y:600,a:Math.PI/4}")
        mp = await pg.evaluate("aidSym({x:500,y:600})")
        check('turned axis mirror math', abs(mp['x'] - 400) < 1e-6 and abs(mp['y'] - 700) < 1e-6, mp)
        await pg.evaluate(LINE + "([[620,600],[660,600],6])")
        mm = await pg.evaluate(f"[{A}([400,840]), {A}([640,600]), {A}([{W}-640,600])]"); check('stroke mirrored across the turned axis', mm[0] > 0 and mm[1] > 0 and mm[2] == 0, mm)
        # sym 2 (square line) and 3 (point)
        await pg.evaluate("S.sym=2"); q2 = await pg.evaluate("aidSym({x:500,y:600})")
        check('sym 2 mirrors across the square line', abs(q2['x'] - 400) < 1e-6 and abs(q2['y'] - 500) < 1e-6, q2)
        await pg.evaluate("S.sym=3"); q3 = await pg.evaluate("aidSym({x:500,y:600})")
        check('sym 3 = point mirror', abs(q3['x'] - 300) < 1e-6 and abs(q3['y'] - 600) < 1e-6, q3)
        await pg.click('.aidPop [data-aid=axr]'); await pg.click('.aidPop [data-aid=sym][data-v="0"]'); await pg.wait_for_timeout(100)
        check('axis reset + sym off', await pg.evaluate("S.aidAx===null && S.sym===0"))
        # guide: a stroke starting near it runs exactly along it
        await pg.evaluate(CLR); await pg.click('.aidPop [data-aid=gd][data-v=h]'); await pg.wait_for_timeout(100)
        gy = await pg.evaluate("S.aidGuides[0].v")
        check('horizontal guide added at the middle', await pg.evaluate("S.aidGuides.length===1 && S.aidGuides[0].k==='h'"), gy)
        await pg.evaluate(LINE.replace("y:a[1]+(b[1]-a[1])*i/n", "y:a[1]+(b[1]-a[1])*i/n+Math.sin(i)*25") + f"([[200,{gy}+4],[700,{gy}+4],30])")
        on = await pg.evaluate(f"[300,400,500,600].map(x=>{A}([x,{gy}]))")
        off = await pg.evaluate(f"[300,400,500,600].map(x=>{A}([x,{gy}+20])+{A}([x,{gy}-20]))")
        check('wobbly stroke snapped onto the guide', all(v > 0 for v in on) and all(v == 0 for v in off), (on, off))
        await pg.evaluate(CLR)
        await pg.evaluate(LINE + f"([[200,{gy}+200],[700,{gy}+260],10])")
        check('stroke far from the guide is free', await pg.evaluate(A + f"([700,{gy}+260])") > 0)
        # grid + guides drawn only on screen, never in the frame image / video
        await pg.click('.aidPop [data-aid=grid][data-v="2"]'); await pg.evaluate(CLR); await pg.wait_for_timeout(200)
        clean = await pg.evaluate("""(()=>{const c=makeCanvas(W,H), x=c.getContext('2d'); drawFrameBase(x, curFrame(), bgOf(curFrame()), true);
          const d=x.getImageData(0,0,W,H).data; let n=0; for(let k=0;k<d.length;k+=4){ if(d[k]<240||d[k+1]<240||d[k+2]<240) n++; } return n; })()""")
        check('grid/guides not in the frame image', clean == 0, clean)
        drawn = await pg.evaluate("(()=>{let n=0; const c={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){n++},setLineDash(){},arc(){},fill(){},fillText(){}}; aidDraw(c,1); return n;})()")
        check('overlay draws grid + guide', drawn >= 2, drawn)
        # perspective: a stroke heading roughly at the vanishing point becomes a straight line to it
        await pg.click('.aidPop [data-aid=grid][data-v="0"]'); await pg.click('.aidPop [data-aid=gd][data-v=x]')
        await pg.click('.aidPop [data-aid=pv][data-v="1"]'); await pg.evaluate(CLR); await pg.wait_for_timeout(100)
        await pg.evaluate("S.aidVp={x:540,y:400}")
        # start (140, 1200) → VP direction (400,-800)/|..|; pen goes a bit off that line
        await pg.evaluate(LINE + "([[140,1200],[360,700],20])")
        ok = await pg.evaluate("""(()=>{ const a={x:140,y:1200}, d=Math.hypot(400,800), ux=400/d, uy=-800/d;
          // projection of (360,700) on the VP line
          const t=(360-140)*ux+(700-1200)*uy, e={x:140+ux*t,y:1200+uy*t}, m={x:(a.x+e.x)/2,y:(a.y+e.y)/2}; return [e.x,e.y,m.x,m.y]; })()""")
        check('perspective stroke lies on the line to the VP', await pg.evaluate(A + f"([{round(ok[2])},{round(ok[3])}])") > 0 and await pg.evaluate(A + "([360,700])") == 0, ok)
        await pg.evaluate(CLR)
        await pg.evaluate(LINE + "([[100,1500],[700,1520],20])")
        check('mostly sideways stroke becomes horizontal', await pg.evaluate(A + "([600,1500])") > 0 and await pg.evaluate(A + "([600,1517])") == 0)
        await pg.evaluate("S.layer='vec'"); check('perspective off on the vector layer', await pg.evaluate("aidPerspOn(false)===false")); await pg.evaluate("S.layer='char'")
        # ✋ edit: real mouse drags on the view move the vanishing point and the axis; drawing is blocked
        await pg.evaluate("S.sym=1; S.aidAx={x:540,y:960,a:0}"); await pg.click('.aidPop [data-aid=edit]'); await pg.wait_for_timeout(100)
        check('edit on', await pg.evaluate("AID.edit===true"))
        await pg.evaluate("closePop()")
        await pg.evaluate("""void (window.d2c = (x,y) => { const r=view.getBoundingClientRect(), c=Math.cos(vr)*vs, s=Math.sin(vr)*vs;
          return [r.left+(vtx+c*x-s*y)/DPR, r.top+(vty+s*x+c*y)/DPR]; })""")
        async def drag(a, b):
            p0 = await pg.evaluate(f"d2c({a[0]},{a[1]})"); p1 = await pg.evaluate(f"d2c({b[0]},{b[1]})")
            await pg.mouse.move(*p0); await pg.mouse.down()
            for k in range(1, 9): await pg.mouse.move(p0[0] + (p1[0] - p0[0]) * k / 8, p0[1] + (p1[1] - p0[1]) * k / 8)
            await pg.mouse.up(); await pg.wait_for_timeout(100)
        await pg.evaluate(CLR)
        await drag((540, 400), (700, 300))
        vp = await pg.evaluate("S.aidVp")
        check('drag moves the vanishing point', abs(vp['x'] - 700) < 6 and abs(vp['y'] - 300) < 6, vp)
        await drag((540, 960), (600, 1000))
        ax = await pg.evaluate("S.aidAx")
        check('drag moves the axis centre', abs(ax['x'] - 600) < 6 and abs(ax['y'] - 1000) < 6, ax)
        k = await pg.evaluate("aidKnob()")
        await drag((k['x'], k['y']), (600 + 300, 1000 - 300))
        ax = await pg.evaluate("S.aidAx")
        check('⟳ knob turns the axis (45°)', abs(abs(ax['a']) - 3.14159 / 4) < 0.06, ax)
        await drag((300, 1200), (400, 1250))
        check('no paint while ✋ is on', await pg.evaluate(A + "([350,1225])") == 0)
        # pull a guide from the frame edge, then drag it off to remove it
        await drag((3, 800), (200, 800))
        gs = await pg.evaluate("S.aidGuides")
        check('drag from the edge = new vertical guide', len(gs) == 1 and gs[0]['k'] == 'v' and abs(gs[0]['v'] - 200) < 6, gs)
        await drag((200, 800), (-80, 800))
        check('drag a guide off the frame removes it', await pg.evaluate("S.aidGuides.length") == 0)
        # settings persist after reload
        await pg.evaluate("AID.edit=false; S.aidGrid=3; S.aidGuides=[{k:'h',v:321}]; saveSettings()")
        await pg.reload(); await pg.wait_for_timeout(1200)
        st = await pg.evaluate("[S.aidGrid, S.aidGuides, S.aidPersp, S.aidVp, S.sym, S.aidAx && Math.round(S.aidAx.x)]")
        check('settings remembered', st[0] == 3 and st[1] == [{'k': 'h', 'v': 321}] and st[2] is True and st[4] == 1 and st[5] == 600, st)
        check('find entry', await pg.evaluate("FEATURES.some(f=>f.id==='aid')"))
        check('no page errors', not errs, errs)
        await b.close()
asyncio.run(main())
print('FAILS', fails)
print('ERR', fails)
