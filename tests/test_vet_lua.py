import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🔥 Vệt lửa: ⚽ Đường bay with 🔥 Lửa puts a flame trail behind the ball on every frame (one undo step), the trail lies behind
# the ball along the path with a hole on the ball, options change the whole run, 🎯 follows a layer (live), 👆 tap the ball per frame,
# saved + reloaded, 'fire' sound attached
srv = subprocess.Popen([sys.executable,'-m','http.server','9806'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
DRAG='''async ([pts])=>{const v=document.getElementById('view');const r=v.getBoundingClientRect();
  const mk=(t,x,y)=>new PointerEvent(t,{pointerId:9,pointerType:'pen',clientX:r.left+x,clientY:r.top+y,pressure:0.5,buttons:1,bubbles:true,cancelable:true});
  v.dispatchEvent(mk('pointerdown',pts[0][0],pts[0][1])); for(const [x,y] of pts.slice(1)){v.dispatchEvent(mk('pointermove',x,y)); await new Promise(r=>setTimeout(r,8));}
  v.dispatchEvent(mk('pointerup',pts.at(-1)[0],pts.at(-1)[1]));}'''
DOC2SCR = "(([x,y])=>{const [a,b,c,d,e,f]=viewMat(); return [(a*x+c*y+e)/DPR,(b*x+d*y+f)/DPR]})"
def line(a, b, n=12): return [[a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n] for t in range(n + 1)]
# the fire alone on frame i (drawn on a clear canvas): count of fire pixels in boxes [x0,y0,x1,y1]
FIRE = '''async ([i, t, boxes]) => { const c = makeCanvas(), x = c.getContext('2d', { willReadFrequently: true }); drawFireTop(x, S.frames[i], i, t, false);
  return boxes.map(([x0, y0, x1, y1]) => { const d = x.getImageData(Math.round(x0), Math.round(y0), Math.round(x1 - x0), Math.round(y1 - y0)).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 100) n++; return n; }); }'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':820,'height':1180}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        async def drag(docs):
            scr = [await pg.evaluate(DOC2SCR, d) for d in docs]; await pg.evaluate(DRAG, [scr]); await pg.wait_for_timeout(150)
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9806/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        W, H = await pg.evaluate("[W,H]")
        await pg.evaluate("(async()=>{ const bg = bgOf(S.frames[0]); await ensureLoaded(bg); drawScene(bg.canvas.getContext('2d'), 'pitch', W, H); bg.ver++; S.frames[0].dur = 120; setTool('fx'); openTab('fx','gag'); })()")
        await pg.wait_for_timeout(300)
        # ---------- ⚽ Đường bay + 🔥 Lửa ----------
        check('fire toggle in the ball row', await pg.evaluate("document.querySelector('#ballFire').offsetParent!==null && !S.ballOpt.fire"))
        await pg.click('#ballFire'); check('fire on', await pg.evaluate("S.ballOpt.fire===true"))
        await pg.fill('#ballN', '8'); await pg.dispatch_event('#ballN', 'change')
        await pg.click('#ballGo')
        a, z = [W * 0.15, H * 0.75], [W * 0.85, H * 0.3]
        await drag(line(a, z, 20)); await pg.wait_for_timeout(800)
        fr = await pg.evaluate("S.frames.map(f=>f.fire||null)")
        check('8 frames, every one has the fire of one run', len(fr) == 8 and all(f and f['id'] == fr[0]['id'] for f in fr))
        check('fire sits on the ball positions', abs(fr[0]['x'] - a[0]) < 3 and abs(fr[7]['x'] - z[0]) < 3 and fr[0]['r'] > 10)
        check('fire sound attached', await pg.evaluate("S.audio.sfx.some(s=>s.kind==='fire' && s.frameId===S.frames[0].id)"))
        # ---------- the trail lies behind the ball ----------
        await pg.evaluate("setTool('fx'); openTab('fx','look')"); await pg.wait_for_timeout(200)
        q = fr[5]; r = q['r']; dx, dy = (z[0] - a[0]), (z[1] - a[1]); L = (dx * dx + dy * dy) ** .5; ux, uy = dx / L, dy / L
        bx, by = q['x'] - ux * r * 3, q['y'] - uy * r * 3   # behind the ball
        fx_, fy_ = q['x'] + ux * r * 3, q['y'] + uy * r * 3   # ahead of it
        box = lambda x, y, s=r * 0.9: [x - s, y - s, x + s, y + s]
        n = await pg.evaluate(FIRE, [5, 0, [box(bx, by), box(fx_, fy_), box(q['x'], q['y'], r * 0.6)]])
        print('behind / ahead / on the ball', n)
        check('flames behind the ball, none ahead, a hole on the ball', n[0] > r * r * 0.8 and n[1] < n[0] * 0.05 and n[2] == 0)
        check('frame 0 has a short trail too (straight back)', (await pg.evaluate(FIRE, [0, 0, [box(fr[0]['x'] - ux * r * 2.2, fr[0]['y'] - uy * r * 2.2)]]))[0] > 0)
        # flicker: different picture at another time
        t1 = await pg.evaluate("(()=>{ const c = makeCanvas(), x = c.getContext('2d'); drawFireTop(x, S.frames[5], 5, 0, false); return c.toDataURL().length; })()")
        t2 = await pg.evaluate("(()=>{ const c = makeCanvas(), x = c.getContext('2d'); drawFireTop(x, S.frames[5], 5, 0.07, false); return c.toDataURL().length; })()")
        check('flames flicker in time', t1 != t2)
        # ---------- options: colour / length / size apply to the whole run ----------
        await pg.evaluate("selectFrame(3)"); await pg.wait_for_timeout(200)
        check('fire rows built', await pg.evaluate("document.querySelectorAll('[data-fic]').length===5 && document.querySelectorAll('[data-fil]').length===4 && document.querySelector('#fiLayer').offsetParent!==null"))
        long0 = (await pg.evaluate(FIRE, [7, 0, [[0, 0, W, H]]]))[0]
        await pg.click('[data-fic="blue"]'); await pg.click('[data-fil="16"]'); await pg.click('[data-fis="1.6"]')
        fr2 = await pg.evaluate("S.frames.map(f=>f.fire)")
        check('options on every frame of the run', all(f['c'] == 'blue' and f['len'] == 16 and f['sz'] == 1.6 for f in fr2))
        long1 = (await pg.evaluate(FIRE, [7, 0, [[0, 0, W, H]]]))[0]
        check('longer + bigger fire = more pixels', long1 > long0 * 1.3)
        col = await pg.evaluate("(()=>{ const c = makeCanvas(), x = c.getContext('2d', { willReadFrequently: true }); drawFireTop(x, S.frames[5], 5, 0, false); const d = x.getImageData(0,0,W,H).data; let bl = 0, rd = 0; for (let k = 0; k < d.length; k += 4) if (d[k+3] > 200) { if (d[k+2] > d[k] + 60) bl++; if (d[k] > d[k+2] + 60) rd++; } return [bl, rd]; })()")
        check('blue flames are blue', col[0] > col[1] * 3)
        await pg.screenshot(path='vet_lua_xanh.png')
        await pg.click('[data-fic="fire"]'); await pg.click('[data-fil="11"]'); await pg.click('[data-fis="1.15"]')
        # final video picture has the fire
        hasfx = await pg.evaluate("""(async()=>{ const i = 5, f = S.frames[i]; await ensureLoaded(f); const bg = bgOf(f); await ensureLoaded(bg);
          const base = makeCanvas(); drawFrameBase(base.getContext('2d'), f, bg); const c = makeCanvas(), x = c.getContext('2d', { willReadFrequently: true });
          trSkip = true; drawFrameFx(x, i, base, 0, 0); trSkip = false; const q = f.fire, d = x.getImageData(Math.round(q.x - (%f) * q.r * 2.5), Math.round(q.y - (%f) * q.r * 2.5), 1, 1).data; return Array.from(d.slice(0, 3)); })()""" % (ux, uy))
        print('video pixel behind ball', hasfx)
        check('video picture has fire behind the ball (not the grass)', hasfx[0] > 200 and hasfx[0] >= hasfx[1])
        # ---------- undo: the whole flight + fire is one step ----------
        await pg.evaluate("histFlush()"); await pg.wait_for_timeout(500)
        # 3 option clicks ×2 made light (auto) undo steps; undo them, then the flight
        steps = 0
        while steps < 12 and await pg.evaluate("S.frames.length") > 1:
            await pg.evaluate("undo()"); await pg.wait_for_timeout(250); steps += 1
        check('undo removes frames + fire', await pg.evaluate("S.frames.length===1 && !S.frames[0].fire"))
        while await pg.evaluate("redoStack.length") > 0:
            await pg.evaluate("redo()"); await pg.wait_for_timeout(250)
        check('redo brings fire back', await pg.evaluate("S.frames.length===8 && S.frames.every(f=>f.fire && f.fire.c==='fire')"))
        # ---------- 🎯 follow a layer ----------
        await pg.evaluate("(()=>{ S.cur = 0; const c = makeCanvas(120, 120), x = c.getContext('2d'); aBall(x, 60, 60, 56, 0.3); imgToLayer(c, null); })()")
        await pg.wait_for_timeout(600); await pg.click('.dlg .btns >> text=Mọi frame'); await pg.wait_for_timeout(300)
        await pg.evaluate("""(async()=>{
          const rid = ppRoots().at(-1).id; ppSel = rid;
          // the ball layer flies right over frames 0..7 (keyframes on every frame)
          S.frames.forEach((f, i) => { delete f.fire; f.pp = f.pp || {}; f.pp[rid] = { ...(f.pp[rid] || {}), dx: -W * 0.3 + i * W * 0.08, dy: -H * 0.1 }; f.ppKey = true; if (f.lip && f.lip.off) delete f.lip.off[rid]; });
          S.lookOpt.n = 8; await selectFrame(0); setTool('fx'); openTab('fx','look'); })()""")
        await pg.wait_for_timeout(400)
        await pg.click('#fiLayer'); await pg.wait_for_timeout(300)
        lf = await pg.evaluate("S.frames.map(f=>f.fire)")
        rid = await pg.evaluate("ppSel")
        check('layer fire on 8 frames, follows the layer', all(f and f.get('L') == rid for f in lf) and lf[7]['x'] - lf[0]['x'] > W * 0.5)
        an = await pg.evaluate("[fiAnchor(4, 0, false), (()=>{ const r = ppPart(ppSel); const b = ppBoxOf(S.frames[4], r.id); const c = mApply(b.M, (b.x0+b.x1)/2, (b.y0+b.y1)/2); return c; })()]")
        check('anchor = layer centre, radius ~ ball', abs(an[0]['x'] - an[1]['x']) < 2 and abs(an[0]['y'] - an[1]['y']) < 2 and 40 < an[0]['r'] < 75)
        # live: moving the layer moves the fire
        await pg.evaluate("S.frames[4].pp[ppSel].dy += 200")
        an2 = await pg.evaluate("fiAnchor(4, 0, false)")
        check('moving the layer moves the fire', abs(an2['y'] - an[0]['y'] - 200) < 2)
        await pg.evaluate("S.frames[4].pp[ppSel].dy -= 200")
        # smooth play: in-between anchor
        mid = await pg.evaluate("(()=>{ S.ppSmooth = true; const A = fiAnchor(3, S.frames[3].dur / 1000 * 0.9, true), B = fiAnchor(3, 0, true), C = fiAnchor(4, 0, true); return [A.x, B.x, C.x]; })()")
        check('smooth play follows the in-between pose', mid[1] < mid[0] < mid[2])
        hid = await pg.evaluate("(()=>{ S.frames[2].lip = { ...(S.frames[2].lip||{}), off: { [ppSel]: 1 } }; const a = fiAnchor(2, 0, false); delete S.frames[2].lip.off; return a; })()")
        check('hidden layer = no fire', hid is None)
        await pg.screenshot(path='vet_lua_layer.png')
        # ---------- 👆 tap the ball on each frame ----------
        await pg.evaluate("fiOff(); selectFrame(0)"); await pg.wait_for_timeout(300)
        check('fire off on the run', await pg.evaluate("S.frames.every(f=>!f.fire)"))
        await pg.click('#fiTap'); check('tap mode on', await pg.evaluate("!!fiTap"))
        await drag([[W * 0.2, H * 0.6], [W * 0.2 + 50, H * 0.6]]); await pg.wait_for_timeout(300)
        check('tap sets the ball + size, next frame comes up', await pg.evaluate("S.cur===1 && S.frames[0].fire && Math.abs(S.frames[0].fire.r-50)<2 && !S.frames[0].fire.L"))
        await drag([[W * 0.35, H * 0.55]]); await pg.wait_for_timeout(300)
        await drag([[W * 0.5, H * 0.5]]); await pg.wait_for_timeout(300)
        tp = await pg.evaluate("S.frames.slice(0,3).map(f=>f.fire)")
        check('tapped frames share one run, size carried on', tp[1]['id'] == tp[0]['id'] == tp[2]['id'] and tp[2]['r'] == 50 and await pg.evaluate("S.cur===3"))
        n3 = await pg.evaluate(FIRE, [2, 0, [box(W * 0.5 - 2.5 * 50 * 0.83, H * 0.5 + 2.5 * 50 * 0.55, 40)]])
        check('tapped trail goes back along the taps', n3[0] > 200)
        await pg.click('#fiTap'); check('tap mode off', await pg.evaluate("!fiTap"))
        # ---------- ✏️ draw the trail's direction by hand ----------
        # frame 2 has the tapped fire: draw straight UP from its ball → the whole run's trail goes up
        await pg.evaluate("selectFrame(2)"); await pg.wait_for_timeout(300)
        bx2, by2 = tp[2]['x'], tp[2]['y']
        await pg.click('#fiDraw'); check('draw mode on', await pg.evaluate("fiDrawOn===true"))
        await drag(line([bx2, by2], [bx2, by2 - 500], 15)); await pg.wait_for_timeout(300)
        dr = await pg.evaluate("S.frames.slice(0,3).map(f=>f.fire)")
        check('drawn line on every frame of the run, draw mode off', all(f.get('pts') and abs(f['pts'][-1][1] + 500) < 3 and abs(f['pts'][-1][0]) < 3 for f in dr) and not await pg.evaluate("fiDrawOn"))
        up = await pg.evaluate(FIRE, [2, 0.5, [box(bx2, by2 - 150, 40), box(bx2 - 150, by2 + 60, 40)]])
        print('drawn up: above / old direction', up)
        check('flames go the drawn way (up), not along the taps', up[0] > 300 and up[1] == 0)
        await pg.click('[data-fil="16"]')
        check('length chip scales the drawn trail', abs(await pg.evaluate("fiPtsLen(S.frames[2].fire)") - 500 * 16 / 11) < 20)
        await pg.click('[data-fil="11"]')
        check('↩ shown for a drawn trail', await pg.evaluate("$('#fiAuto').style.display!=='none'"))
        await pg.click('#fiAuto')
        check('↩ Theo đường bay forgets the drawn line', await pg.evaluate("S.frames.slice(0,3).every(f=>f.fire && !f.fire.pts)"))
        # a frame without fire: drawing makes a new fire there (N frames from here), ball where the drag started
        await pg.evaluate("S.lookOpt.n = 2; selectFrame(5)"); await pg.wait_for_timeout(300)
        await pg.click('#fiDraw'); await drag(line([W * 0.7, H * 0.4], [W * 0.3, H * 0.45], 15)); await pg.wait_for_timeout(300)
        nf = await pg.evaluate("[S.frames[5].fire, S.frames[6].fire, S.frames[7].fire||null]")
        check('new drawn fire on 2 frames', nf[0] and nf[1] and nf[0]['id'] == nf[1]['id'] and nf[2] is None and abs(nf[0]['x'] - W * 0.7) < 3 and nf[0]['pts'][-1][0] < -W * 0.35)
        n5 = await pg.evaluate(FIRE, [5, 0.5, [box(W * 0.55, H * 0.41, 30), box(W * 0.85, H * 0.4, 30)]])
        check('new drawn fire points left', n5[0] > 200 and n5[1] == 0)
        await pg.screenshot(path='vet_lua_ve_tay.png')
        # ---------- saved + reloaded ----------
        await pg.evaluate("(async()=>{ await saveProject(); })()"); await pg.wait_for_timeout(800)
        await pg.reload(); await pg.wait_for_timeout(1800)
        rl = await pg.evaluate("S.frames.slice(0,3).map(f=>f.fire && f.fire.id)")
        check('fire saved + reloaded', rl[0] and rl[0] == rl[1] == rl[2])
        check('fire is part of lookCopy (frame copies keep it)', await pg.evaluate("(()=>{ const g = {}; lookCopy(g, S.frames[0]); return !!g.fire && g.fire !== S.frames[0].fire; })()"))
        await b.close()
        print('ERR', errs)
asyncio.run(main())
