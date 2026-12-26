import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9872'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🦴 Xưởng ghép xương → ✎ Vẽ: a dot on every joint (tap = pick, ⟳ knob = bend, preview only), a stroke in the bent pose lands
# where the pen is and only on the selected piece, the other pieces clear / faint / hidden, 🪣 on lift, 💧 from any piece.
SETUP = """async ()=>{ await rsOpen(); RS.pcs=[]; rsPaintSet({others:'clear',top:true,dots:true});
  const mk=(name,role,w,h,col,x,y)=>{ const c=makeCanvas(w,h), g=c.getContext('2d'); g.fillStyle=col; g.fillRect(0,0,w,h); const p=rsNewPiece(c,{name,role,x,y}); RS.pcs.push(p); return p; };
  const t=mk('Thân','torso',240,500,'#2060e0',540,700), a=mk('Tay','armL',70,260,'#20a040',300,680), f=mk('Cẳng tay','foreL',70,260,'#e0a020',300,920);
  a.parent=t.id; a.jx=35; a.jy=20; f.parent=a.id; f.jx=35; f.jy=20; RS.sel=f.id; rsMode('paint'); rsChanged(); return {t:t.id,a:a.id,f:f.id}; }"""
AT = "([x,y])=>{ const c=RS.cv.getBoundingClientRect(), r=mApply(RS.vw,x,y), d=RS.cv.getContext('2d').getImageData(Math.round(r.x),Math.round(r.y),1,1).data; return [d[0],d[1],d[2]]; }"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9872/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        ids = await pg.evaluate(SETUP); await pg.wait_for_timeout(300)
        async def stroke(pts, kind='pen'):   # frame points
            await pg.evaluate("""async ([pts,kind])=>{ const cv=RS.cv, r=cv.getBoundingClientRect(), S2=pts.map(([x,y])=>{ const q=mApply(RS.vw,x,y); return [r.left+q.x/DPR,r.top+q.y/DPR]; });
              const mk=(t,x,y)=>new PointerEvent(t,{pointerId:3,pointerType:kind,clientX:x,clientY:y,pressure:0.5,buttons:1,bubbles:true,cancelable:true});
              cv.dispatchEvent(mk('pointerdown',...S2[0])); for(let i=1;i<S2.length;i++) for(let k=1;k<=10;k++){ cv.dispatchEvent(mk('pointermove',S2[i-1][0]+(S2[i][0]-S2[i-1][0])*k/10,S2[i-1][1]+(S2[i][1]-S2[i-1][1])*k/10)); await new Promise(r=>setTimeout(r,4)); }
              cv.dispatchEvent(mk('pointerup',...S2.at(-1))); }""", [pts, kind]); await pg.wait_for_timeout(80)
        J = await pg.evaluate("id=>rsJD(rsPc(id))", ids['f']); K = "id=>{ const k=rsBendKnob(rsPc(id)); return [k.x,k.y]; }"
        # 1. tap the elbow dot = picked, nothing painted, the painted piece stays selected
        u0 = await pg.evaluate("RS.undo.length")
        await pg.evaluate("id=>{ RS.sel=id; rsSync(); }", ids['a'])
        await stroke([[J['x'], J['y']]], 'touch')
        r = await pg.evaluate("[RS.bj, RS.sel, RS.undo.length]")
        if r != [ids['f'], ids['a'], u0]: errs.append('tap on a dot should only pick the joint: %s' % r)
        # 2. drag the knob a quarter turn = the forearm bends, no undo step, the piece itself is untouched
        k = await pg.evaluate(K, ids['f']); d = k[1] - J['y']
        await stroke([[k[0], k[1]], [J['x'] + d * .7, J['y'] + d * .7], [J['x'] + d, J['y']]])
        r = await pg.evaluate("id=>[RS.bend[id], RS.undo.length, rsPc(id).r]", ids['f']); print('bend', r)
        if abs(r[0] + 90) > 3 or r[1] != u0 or r[2] != 0: errs.append('the knob should bend the forearm 90° as a preview: %s' % r)
        await pg.screenshot(path='ve_khop_0_gap.png')
        # 3. a red stroke along the bent forearm goes to the forearm only, under the pen
        await pg.evaluate("id=>{ RS.sel=id; RS.tool='brush'; RS.size=14; setColor('#ff0000'); rsSync(); window.__c=RS.pcs.map(p=>p.c); }", ids['f'])
        await stroke([[J["x"] + 60, J["y"]], [J["x"] + 150, J['y']]])
        c = await pg.evaluate(AT, [J["x"] + 75, J["y"]])
        r = await pg.evaluate("""id=>{ const p=rsPc(id), c=p.c, d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0,sx=0,sy=0; for(let i=0;i<d.length;i+=4) if(d[i]>220&&d[i+1]<40&&d[i+2]<40&&d[i+3]>200){ n++; sx+=(i/4)%c.width; sy+=(i/4/c.width)|0; }
          return {n, x:sx/n-p.jx, y:sy/n-p.jy, same:RS.pcs.map((q,i)=>q.c===window.__c[i])}; }""", ids['f']); print('stroke', c, r)
        if not (c[0] > 220 and c[1] < 40 and c[2] < 40): errs.append('the stroke should show where the pen was: %s' % c)
        if r['n'] < 200 or abs(r['x']) > 8 or abs(r['y'] - 105) > 15: errs.append('the stroke should lie along the forearm in its own pixels: %s' % r)
        if r['same'] != [True, True, False]: errs.append('only the selected piece may change: %s' % r['same'])
        # 4. a stroke that starts on a dot is a normal stroke
        u1 = await pg.evaluate("RS.undo.length")
        await stroke([[J['x'], J['y']], [J['x'], J['y'] + 60]])
        r = await pg.evaluate("[RS.undo.length, RS.bj]")
        if r != [u1 + 1, ids['f']]: errs.append('a stroke from the dot should paint: %s' % r)
        # 5. others: clear / faint / hidden, real order
        T = [600, 650]
        c = await pg.evaluate(AT, T)
        if c != [32, 96, 224]: errs.append('Rõ should show the body in its full colour: %s' % c)
        await pg.click('[data-rso="faint"]'); c = await pg.evaluate(AT, T)
        if not (120 < c[0] < 220): errs.append('Mờ: %s' % c)
        await pg.click('[data-rso="hide"]'); c = await pg.evaluate(AT, T)
        if min(c) < 230: errs.append('Ẩn: %s' % c)
        await pg.click('[data-rso="clear"]')
        await pg.evaluate("ids=>{ RS.sel=ids.t; const a=rsPc(ids.a); a.x+=130; a.jx=35; rsSync(); rsDraw(); }", ids)
        c1 = await pg.evaluate(AT, [440, 640]); await pg.click('#rsPTop'); c2 = await pg.evaluate(AT, [440, 640])
        if c1 != [32, 96, 224] or c2 != [32, 160, 64]: errs.append('mảnh đang vẽ lên trên on / off: %s %s' % (c1, c2))
        await pg.click('#rsPTop')
        # 6. 💧 takes the colour of another piece that is shown; 🪣 fills the selected one; a 2-finger zoom fills / paints nothing
        await pg.click('[data-rst="pick"]'); a = await pg.evaluate("id=>rsPc(id).x", ids['a'])
        await stroke([[a - 20, 720]])
        r = await pg.evaluate("[S.color, RS.tool]")
        if r != ['#20a040', 'brush']: errs.append('💧 should take the arm colour: %s' % r)
        await pg.click('[data-rst="fill"]')
        async def pinch():
            await pg.evaluate("""()=>{ const cv=RS.cv, r=cv.getBoundingClientRect(), q=mApply(RS.vw,600,820), X=r.left+q.x/DPR, Y=r.top+q.y/DPR; RS.pens=false;
              const mk=(t,id,x,y)=>cv.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,pressure:0.5,buttons:1,bubbles:true,cancelable:true}));
              mk('pointerdown',5,X,Y); mk('pointermove',5,X+4,Y); mk('pointerdown',6,X+80,Y); mk('pointermove',6,X+140,Y); mk('pointerup',6,X+140,Y); mk('pointerup',5,X+4,Y); }""")
        await pg.evaluate("window.__c=RS.pcs.map(p=>p.c)"); u = await pg.evaluate("RS.undo.length")
        await pinch(); await pg.evaluate("RS.tool='brush'"); await pinch()
        r = await pg.evaluate("[RS.undo.length, RS.pcs.every((p,i)=>p.c===window.__c[i])]")
        if r != [u, True]: errs.append('a 2-finger zoom should leave no paint: %s' % r)
        await pg.evaluate("RS.tool='fill'; rsFit(); rsDraw()"); await stroke([[600, 820]])
        r = await pg.evaluate("id=>[...rsPc(id).c.getContext('2d').getImageData(120,300,1,1).data]", ids['t'])
        if r != [32, 160, 64, 255]: errs.append('🪣 should fill the body: %s' % r)
        # 7. ↺ back to rest; the dots can be hidden; settings are remembered
        await pg.click('[data-rsa="unbend"]')
        if await pg.evaluate("Object.keys(RS.bend).length || RS.bj"): errs.append('↺ should straighten every joint')
        await pg.click('#rsPDots')
        r = await pg.evaluate("id=>[rsBendHit(rsJD(rsPc(id))), JSON.parse(localStorage.getItem('fs-rspaint')).dots]", ids['f'])
        if r != [None, False]: errs.append('dots off: %s' % r)
        await pg.click('#rsPDots')
        # 8. portrait iPad: the row fits, buttons ≥ 42 px
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(300)
        r = await pg.evaluate("[document.documentElement.scrollWidth<=innerWidth+1, Math.min(...[...document.querySelectorAll('#rsTools .chip')].map(b=>b.getBoundingClientRect().height)), RS.cv.getBoundingClientRect().height]")
        if not r[0] or r[1] < 42 or r[2] < 400: errs.append('portrait: %s' % r)
        await pg.screenshot(path='ve_khop_1_doc.png')
        await b.close()
    print('ERR', errs)
asyncio.run(main())
