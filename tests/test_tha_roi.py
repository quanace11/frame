import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9960'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# ⚙ Thả rơi (physics.js): chọn layer → ⚙ → mũi tên ném + vạch đất + chất (Bóng/Nặng/Lá) → ✓ Tạo
# = mỗi frame 1 keyframe của layer, rơi tới đất, nảy, bẹp lúc chạm; 1 bước undo; Esc = thôi
SIG = "JSON.stringify(S.frames.map(f => [f.id, f.pp, f.ppK || null, f.ppE || null]))"
SCR = """(q => { const m = viewMat(), r = view.getBoundingClientRect(); return [r.left + (m[0]*q.x + m[2]*q.y + m[4]) / DPR, r.top + (m[1]*q.x + m[3]*q.y + m[5]) / DPR]; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9960/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("""(() => { const c = makeCanvas(W, H), x = c.getContext('2d'); x.fillStyle = '#e5484d'; x.beginPath(); x.arc(W * 0.3, H * 0.2, H * 0.05, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = '#222'; x.stroke();
          window.__p = imgToLayer(c, null, 'Bóng', { x: W * 0.3, y: H * 0.2 }); return 0; })()""")
        await pg.wait_for_timeout(700); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.evaluate("(async () => { const p = await window.__p; ppSel = p.id; window.R = p.id; curFrame().dur = Math.round(fpsMs()); ppSyncBar(); requestRender(); })()"); await pg.wait_for_timeout(400)
        sig0 = await pg.evaluate(SIG); n0 = await pg.evaluate("S.frames.length")
        await pg.evaluate("ppTab && ppTab('frames')") if await pg.evaluate("typeof ppTab === 'function'") else None
        await pg.evaluate("$('#phBtn').click()"); await pg.wait_for_timeout(400)
        if not await pg.evaluate("!!PHY && !$('#phBar').hidden"): errs.append('⚙ should start the drop mode with the bar')
        c = await pg.evaluate("PHY.me.c"); 
        x, y = await pg.evaluate(SCR + "(PHY.me.c)")
        # throw: drag from the centre to the right and up
        await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 90, y - 50, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(300)
        v = await pg.evaluate("PHY.v")
        if not (v['x'] > 0 and v['y'] < 0): errs.append('arrow should set a throw right + up: %s' % v)
        stat = "(() => { const P = PHY.path; return {n: P.length, hits: P.filter(s => s.hit).length, maxX: Math.max(...P.map(s => s.x)), last: P[P.length-1]}; })()"
        ball = await pg.evaluate(stat)
        await pg.click('[data-phm="heavy"]'); await pg.wait_for_timeout(200); heavy = await pg.evaluate(stat)
        await pg.click('[data-phm="leaf"]'); await pg.wait_for_timeout(200); leaf = await pg.evaluate(stat)
        print('ball', ball['n'], ball['hits'], 'heavy', heavy['n'], heavy['hits'], 'leaf', leaf['n'], leaf['hits'])
        if ball['hits'] < 2: errs.append('ball should bounce more than once: %s' % ball)
        if heavy['hits'] > ball['hits']: errs.append('heavy should bounce less than the ball')
        if leaf['hits'] > 1: errs.append('leaf should not bounce: %s' % leaf)
        g0 = await pg.evaluate("PHY.ground"); gx, gy = await pg.evaluate(SCR + "(phGrip())")
        await pg.mouse.move(gx, gy); await pg.mouse.down(); await pg.mouse.move(gx, gy - 40, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(200)
        g1 = await pg.evaluate("PHY.ground")
        if not g1 < g0 - 10: errs.append('dragging ⇕ up should raise the ground: %s → %s' % (g0, g1))
        if await pg.evaluate("Math.abs(PHY.v.y - %f) > 1" % v['y']): errs.append('ground drag must not change the arrow')
        await pg.click('[data-phm="ball"]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='tha_roi_che_do.png')
        last = await pg.evaluate("PHY.path[PHY.path.length - 1]"); hh = await pg.evaluate("PHY.me.hh")
        if abs(last['y'] + hh - g1) > 3: errs.append('it should come to rest on the ground: %s' % last)
        await pg.click('#phGo'); await pg.wait_for_timeout(1500)
        await pg.evaluate("playing && stopPlay()"); await pg.wait_for_timeout(300)
        if await pg.evaluate("!!PHY"): errs.append('✓ Tạo should leave the mode')
        r = await pg.evaluate("""(() => { const out = []; S.frames.forEach((f, i) => { const m = phMeasure(f, R); out.push({ k: ppLayerKey(f, R), x: Math.round(m.c.x), y: Math.round(m.c.y), sy: +((f.pp[R] || {}).sy || 1).toFixed(2) }); }); return out; })()""")
        n = len(r); print('frames', n, r[:4], r[-2:])
        if n <= n0 + 5: errs.append('should add frames for the flight: %s' % n)
        if not all(o['k'] for o in r): errs.append('every frame should be a keyframe of the layer')
        if not min(o['sy'] for o in r) < 0.95: errs.append('should squash on landing')
        if abs(r[-1]['y'] + hh - g1) > 4: errs.append('last frame should sit on the ground: %s' % r[-1])
        if not r[3]['x'] > r[0]['x']: errs.append('should move right: %s' % r[:4])
        await pg.evaluate("undo()"); await pg.wait_for_timeout(700)
        if await pg.evaluate(SIG) != sig0: errs.append('one undo should restore everything')
        # Esc leaves the mode without changes
        await pg.evaluate("$('#phBtn').click()"); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        if await pg.evaluate("!!PHY || !$('#phBar').hidden"): errs.append('Esc should leave the mode')
        if await pg.evaluate(SIG) != sig0: errs.append('Esc must change nothing')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
