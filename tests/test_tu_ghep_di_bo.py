import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
srv = subprocess.Popen([sys.executable,'-m','http.server','9831'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🧍 Tự ghép thành người: a sheet of loose body parts (head, jacket body, ONE upper arm + ONE forearm with a hand, two thighs,
# two shins with shoes) → the workshop puts them together into a person (missing arm mirrored), ✓ Xong → a character with
# legL/shinL/legR/shinR. Then 🚶 walk with planted feet: 🎯 Kéo tới chỗ mới (drag A → B on the canvas) makes even frames,
# the character ends at B, and the foot on the ground does not slide while it is down.
def sheet(path):
    im = Image.new('RGB', (900, 1000), 'white'); d = ImageDraw.Draw(im); ink = (30, 30, 40)
    skin, jack, jean, shoe = (250, 214, 186), (70, 50, 50), (50, 80, 130), (150, 100, 50)
    d.ellipse((40, 30, 300, 300), fill=skin, outline=ink, width=5); d.chord((40, 20, 300, 200), 180, 360, fill=(40, 35, 35))   # head + hair
    d.rounded_rectangle((360, 40, 620, 380), 30, fill=jack, outline=ink, width=5)                                            # body
    d.rounded_rectangle((700, 40, 780, 260), 25, fill=jack, outline=ink, width=5)                                            # upper arm
    d.rounded_rectangle((700, 300, 780, 480), 25, fill=jack, outline=ink, width=5); d.ellipse((705, 450, 775, 540), fill=skin, outline=ink, width=5)  # forearm + hand
    for x in (60, 200):
        d.rounded_rectangle((x, 420, x + 90, 660), 25, fill=jean, outline=ink, width=5)                                      # thigh
        d.rounded_rectangle((x + 450, 600, x + 530, 840), 25, fill=jean, outline=ink, width=5); d.rounded_rectangle((x + 440, 820, x + 550, 900), 20, fill=shoe, outline=ink, width=5)  # shin + shoe
    im.save(path)
async def main():
    sheet(os.path.join(OUT, 'tu_ghep_parts.png'))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9831/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("createProject(1920,1080)"); await pg.wait_for_timeout(800)
        await pg.evaluate("rsOpen()"); await pg.wait_for_timeout(500)
        await pg.set_input_files('#rsFile', os.path.join(OUT, 'tu_ghep_parts.png')); await pg.wait_for_timeout(1500)
        n0 = await pg.evaluate("RS.pcs.length"); print("pieces", n0, await pg.evaluate("RS.pcs.map(p=>[p.c.width,p.c.height])"))
        if n0 != 8: errs.append('the sheet should give 8 pieces: %s' % n0)
        await pg.click('[data-rsa="build"]'); await pg.wait_for_timeout(400)
        r = await pg.evaluate("""(()=>{ const by={}; for (const p of RS.pcs) by[p.role]=p; const par=r=>by[r]&&by[r].parent&&(RS.pcs.find(q=>q.id===by[r].parent)||{}).role;
           return {n: RS.pcs.length, roles: RS.pcs.map(p=>p.role).sort(), par: {head: par('head'), armL: par('armL'), foreL: par('foreL'), armR: par('armR'), foreR: par('foreR'), legL: par('legL'), shinL: par('shinL'), legR: par('legR'), shinR: par('shinR')}}; })()""")
        print('built', r)
        want = {'head': 'torso', 'armL': 'torso', 'armR': 'torso', 'foreL': 'armL', 'foreR': 'armR', 'legL': 'torso', 'legR': 'torso', 'shinL': 'legL', 'shinR': 'legR'}
        if r['n'] != 10: errs.append('a person = 10 pieces (missing arm mirrored): %s' % r['n'])
        if r['par'] != want: errs.append('wrong bones: %s' % r['par'])
        await pg.screenshot(path='tu_ghep_0.png')
        # ✓ Xong → a character in the project
        await pg.click('#rsDone'); await pg.wait_for_timeout(400)
        await pg.click('.ov .btns >> text=✓ Tạo nhân vật'); await pg.wait_for_function('ppRoots().length > 0', timeout=20000); await pg.wait_for_timeout(600)   # slow CI runners: wait for the character, not a fixed time
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        ok = await pg.evaluate("setTool('puppet'), ppSel = ppRoots()[0].id, !!gaitLegs()")
        if not ok: errs.append('the character has no two-piece legs for the walk')
        await pg.evaluate("""(()=>{ const f=curFrame(), root=ppRoots()[0], q=ppQ(f, root.id); q.sx=q.sy=0.5; const b=ppCharBox(f); q.dx=(q.dx||0)+(W*0.1-b.x0); q.dy=(q.dy||0)+(H*0.95-b.y1); ppSyncBar(); })()"""); await pg.wait_for_timeout(200)
        # 🎯 Kéo tới chỗ mới: drag on the canvas from the character to a spot on the right
        await pg.evaluate("document.getElementById('walkTo').click()"); await pg.wait_for_timeout(200)
        a = await pg.evaluate("""(()=>{ const f=curFrame(), b=ppCharBox(f), M=viewMat(), r=view.getBoundingClientRect();
          const s=(x,y)=>[r.left + (M[0]*x+M[2]*y+M[4])/DPR, r.top + (M[1]*x+M[3]*y+M[5])/DPR], y=(b.y0+b.y1)/2;
          return {p0: s((b.x0+b.x1)/2, y), p1: s((b.x0+b.x1)/2 + W*0.5, y)}; })()""")
        await pg.mouse.move(*a['p0']); await pg.mouse.down()
        for i in range(1, 11): await pg.mouse.move(a['p0'][0] + (a['p1'][0]-a['p0'][0])*i/10, a['p0'][1]); await pg.wait_for_timeout(20)
        await pg.mouse.up(); await pg.wait_for_timeout(800)
        w = await pg.evaluate("""(()=>{ const id=ppRoots()[0].id, G=gaitLegs(); const mv=S.frames.map(f=>((f.lip&&f.lip.mv&&f.lip.mv[id])||{x:0}).x);
          // world sole of each leg per frame (pose FK incl. mv) → the planted foot must not slide
          const soles=S.frames.map(f=>{ const M=ppMats(ppPoseFor(f)); const o={}; for (const s of ['L','R']){ const m=M[G[s].sh.id], p=G[s].foot; o[s]=[m[0]*p.x+m[2]*p.y+m[4], m[1]*p.x+m[3]*p.y+m[5]]; } return o; });
          return {n: S.frames.length, mv, soles, durs: S.frames.map(f=>f.dur)}; })()""")
        print('frames', w['n'], 'mv end', round(w['mv'][-1]))
        if w['n'] < 10: errs.append('🎯 Kéo tới chỗ mới should make a walk: %s frames' % w['n'])
        d = [w['mv'][i+1]-w['mv'][i] for i in range(w['n']-2)]
        if d and (max(d) - min(d) > 1): errs.append('steps are not even: %s' % d[:6])
        span = 1920*0.5
        if abs(w['mv'][-1] - span) > span*0.12: errs.append('did not end near B: %s vs %s' % (w['mv'][-1], span))
        # sliding: consecutive frames where a sole stays on the ground (lowest) must keep its x
        slide = 0
        for i in range(w['n']-2):
            for s in 'LR':
                a0, a1 = w['soles'][i][s], w['soles'][i+1][s]
                o = 'R' if s == 'L' else 'L'
                if a0[1] >= w['soles'][i][o][1] - 2 and a1[1] >= w['soles'][i+1][o][1] - 2 and abs(a1[1]-a0[1]) < 2: slide = max(slide, abs(a1[0]-a0[0]))
        print('max slide of a planted sole (px)', round(slide, 1))
        if slide > 6: errs.append('the planted foot slides %.1f px' % slide)
        await pg.screenshot(path='tu_ghep_1_di.png')
        print('ERR', errs); await b.close()
asyncio.run(main())
