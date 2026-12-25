import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9807'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🫨 Rung 1 chỗ rồi sửa tư thế ở frame khác: the preview after ✓ Rung used to loop forever (Lặp is on by default), so picking
# another frame and changing the pose showed nothing. Now a preview plays once, picking a frame / pressing a Ghép button stops
# playback, and the pose edit on another frame shows on the canvas while the spot keeps jiggling.
POS = """(role => { const h=S.pp.parts.find(q=>q.role===role), M=ppMats(ppPoseFor(curFrame()))[h.id];
  const c=mApply(M, h.ox+h.c.width/2, h.oy+h.c.height*0.4), m=viewMat(), r=document.getElementById('stage').getBoundingClientRect();
  return [r.left+m[0]*c.x+m[2]*c.y+m[4], r.top+m[1]*c.x+m[3]*c.y+m[5]] })"""
SHOT = "(()=>{ const c=document.querySelector('#stage canvas'); const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h=0; for (let i=0;i<d.length;i+=97) h=(h*31+d[i])|0; return h })()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9807/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("kitAdd()"); await pg.wait_for_timeout(500)
        for _ in range(3): await pg.evaluate("dupFrame()"); await pg.wait_for_timeout(150)
        await pg.evaluate("selectFrame(0); setTool('puppet'); ppDrag='box'"); await pg.wait_for_timeout(300)
        if not await pg.evaluate("S.loop"): errs.append('Lặp should be on by default for this test')
        box = await pg.evaluate("""(()=>{ const t=S.pp.parts.find(q=>q.role==='torso'), M=ppMats(ppPoseFor(curFrame()))[t.id];
            const c=mApply(M, t.ox+t.c.width/2, t.oy+t.c.height*0.3), r=t.c.width*0.3; return [c.x-r, c.y-r*0.7, c.x+r, c.y+r*0.7] })()""")
        await pg.click('#jgBtn'); await pg.wait_for_timeout(100)
        await pg.evaluate("""(b => { const cx=(b[0]+b[2])/2, cy=(b[1]+b[3])/2, rx=(b[2]-b[0])/2, ry=(b[3]-b[1])/2, poly=[];
            for (let k=0;k<24;k++) poly.push({x:cx+rx*Math.cos(k/24*6.283), y:cy+ry*Math.sin(k/24*6.283)}); jgLassoDone(poly); })""", box)
        await pg.wait_for_timeout(300)
        await pg.click('[data-jgk="pulse"]'); await pg.fill('#jgFrom', '1'); await pg.fill('#jgTo', '4')
        await pg.click('.dlg .btns >> text=✓ Rung'); await pg.wait_for_timeout(400)
        await pg.wait_for_timeout(2000)   # 4 frames × 0.1 s
        pl = await pg.evaluate("playing")
        print('still playing after the preview', pl)
        if pl: errs.append('the 🫨 preview kept looping')
        # a preview running, then tap frame 3 in the strip → playback stops, frame 3 is the one on screen
        await pg.evaluate("if (playing) stopPlay(); playRangeOnce=[0,3]; startPlay()"); await pg.wait_for_timeout(300)
        if not await pg.evaluate("playing"): errs.append('preview did not start')
        await pg.evaluate("S.frames[2].el.click()"); await pg.wait_for_timeout(400)
        st = await pg.evaluate("[playing, S.cur]")
        print('after picking frame 3', st)
        if st != [False, 2]: errs.append('picking a frame should stop playback and show it: %s' % st)
        # drag the character on frame 3 → its pose and the canvas change; the other frames keep theirs; the spot still jiggles
        others = await pg.evaluate("[0,1,3].map(i=>JSON.stringify(S.frames[i].pp))")
        h0 = await pg.evaluate(SHOT); pp0 = await pg.evaluate("JSON.stringify(curFrame().pp)")
        sp = await pg.evaluate(POS, 'torso')
        await pg.mouse.move(sp[0], sp[1]); await pg.mouse.down(); await pg.mouse.move(sp[0]+70, sp[1]-30, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(400)
        h1 = await pg.evaluate(SHOT); pp1 = await pg.evaluate("JSON.stringify(curFrame().pp)")
        print('frame 3 pose changed', pp0 != pp1, 'canvas changed', h0 != h1)
        if pp0 == pp1: errs.append('dragging did not change the pose on frame 3')
        if h0 == h1: errs.append('the canvas did not show the new pose')
        if await pg.evaluate("[0,1,3].map(i=>JSON.stringify(S.frames[i].pp))") != others: errs.append('other frames changed')
        if await pg.evaluate("S.frames.filter(f=>f.lip&&f.lip.jg).length") != 4: errs.append('the jiggle spot was lost')
        await pg.screenshot(path='rung_sua_dang.png')
        # a Ghép panel button while a preview plays stops it first, then applies to the frame on screen
        await pg.evaluate("selectFrame(1)"); await pg.wait_for_timeout(200)
        await pg.evaluate("S.loop=true; startPlay()"); await pg.wait_for_timeout(300)   # plain ▶ Phát loops
        if not await pg.evaluate("playing"): errs.append('▶ Phát did not start')
        btn = pg.locator('#ppbar [data-ppkey], #ppbar button:has-text("Vẫy chào")').first
        await btn.dispatch_event('pointerdown'); await pg.wait_for_timeout(100)
        if await pg.evaluate("playing"): errs.append('a Ghép button did not stop playback')
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
