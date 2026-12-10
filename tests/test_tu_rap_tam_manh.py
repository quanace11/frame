import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
srv = subprocess.Popen(['python3','-m','http.server','9735'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🦴 Xưởng ghép xương, 🧩 Tự ráp: a parts sheet (AI "puppet parts sheet") with every part drawn apart (head, body, upper
# arms, forearms, thighs, shins with shoes, 2 eyes). 🪄/🧩 used to make the head the body and chain limbs at random (it
# only looked at overlap / nearest piece). Now the sheet is recognised (rsSheetLike) and rsAssemble puts head on the
# body's neck, arms on the shoulders, forearms under the upper arms, legs on the hips, shins under the thighs, with roles.
def sheet(path):
    im = Image.new('RGB', (900, 1000), 'white'); d = ImageDraw.Draw(im); ink = (30, 30, 40); skin = (255, 214, 170)
    d.ellipse((340, 30, 540, 230), fill=skin, outline=ink, width=6)                               # head
    d.ellipse((370, 280, 410, 330), fill=ink); d.ellipse((460, 280, 500, 330), fill=ink)          # eyes (loose)
    d.rounded_rectangle((350, 380, 530, 680), 24, fill=(240, 120, 30), outline=ink, width=6)      # body
    d.rounded_rectangle((60, 380, 130, 560), 25, fill=(240, 120, 30), outline=ink, width=6)       # upper arm L
    d.rounded_rectangle((65, 600, 125, 790), 25, fill=skin, outline=ink, width=6)                 # forearm L
    d.rounded_rectangle((760, 380, 830, 560), 25, fill=(240, 120, 30), outline=ink, width=6)      # upper arm R
    d.rounded_rectangle((765, 600, 825, 790), 25, fill=skin, outline=ink, width=6)                # forearm R
    d.rounded_rectangle((220, 700, 300, 820), 20, fill=(40, 60, 140), outline=ink, width=6)       # thigh L
    d.rounded_rectangle((580, 700, 660, 820), 20, fill=(40, 60, 140), outline=ink, width=6)       # thigh R
    for x in (200, 560):                                                                          # shins with a shoe
        d.rounded_rectangle((x + 25, 880, x + 85, 960), 20, fill=skin, outline=ink, width=6)
        d.rounded_rectangle((x, 940, x + 120, 995), 18, fill=(30, 30, 30), outline=ink, width=6)
    im.save(path)
async def main():
    sheet(os.path.join(OUT, 'tu_rap_parts.png'))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9735/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("(()=>{document.getElementById('menuBtn').click(); document.querySelector('.ov [data-m=\"rigstudio\"]').click();})()"); await pg.wait_for_timeout(500)
        await pg.set_input_files('#rsFile', os.path.join(OUT, 'tu_rap_parts.png')); await pg.wait_for_timeout(1500)
        n = await pg.evaluate("RS.pcs.length")
        print('pieces', n)
        if n < 12: errs.append('the sheet should give at least 12 pieces: %s' % n)
        if not await pg.evaluate("rsSheetLike()"): errs.append('the parts sheet was not recognised')
        if await pg.locator('[data-rsa="auto"] >> text=Tự ráp').count() < 1: errs.append('no 🧩 Tự ráp button')
        await pg.locator('[data-rsa="auto"] >> text=Tự ráp').first.click(); await pg.wait_for_timeout(400)
        r = await pg.evaluate("""(()=>{ const o={}; for(const p of RS.pcs){ if(!p.role) continue; const q=p.parent?RS.pcs.find(z=>z.id===p.parent):null;
            const m=mApply(rsA(p), p.c.width/2, p.c.height/2); o[p.role]={par:q?q.role||'?':null, x:m.x, y:m.y, z:p.z}; } return {o, loose:RS.pcs.filter(p=>!p.parent&&!p.role).length}; })()""")
        o = r['o']; print(o, 'loose', r['loose'])
        want = {'torso': None, 'head': 'torso', 'armL': 'torso', 'armR': 'torso', 'foreL': 'armL', 'foreR': 'armR',
                'legL': 'torso', 'legR': 'torso', 'shinL': 'legL', 'shinR': 'legR'}
        for k, v in want.items():
            if k not in o: errs.append('no %s' % k); continue
            if o[k]['par'] != v: errs.append('%s hangs on %s, not %s' % (k, o[k]['par'], v))
        if len(errs) == 0:
            T = o['torso']
            if not (o['head']['y'] < T['y']): errs.append('head not above the body')
            if not (o['legL']['y'] > T['y'] and o['legR']['y'] > T['y']): errs.append('legs not below the body')
            if not (o['armL']['x'] < o['armR']['x'] and o['legL']['x'] < o['legR']['x']): errs.append('left/right swapped')
            if not (o['head']['z'] > T['z'] > o['foreL']['z']): errs.append('draw order wrong: %s' % o)
        if r['loose'] != 2: errs.append('the 2 eyes should stay loose: %s' % r['loose'])
        await pg.screenshot(path='tu_rap_1.png')
        # 🤸 pose: bend an elbow and a knee (no page errors)
        await pg.click('[data-rsm="pose"]'); await pg.wait_for_timeout(200)
        await pg.evaluate("""(()=>{ const f=r=>RS.pcs.find(p=>p.role===r); RS.pose[f('foreL').id]=60; RS.pose[f('shinR').id]=-40; rsDraw(); })()""")
        await pg.screenshot(path='tu_rap_2.png')
        # undo in the workshop takes the assembly back
        await pg.evaluate("rsUndo()"); await pg.wait_for_timeout(200)
        back = await pg.evaluate("RS.pcs.filter(p=>p.parent).length")
        if back != 0: errs.append('undo did not take the assembly back: %s linked' % back)
        await b.close()
    print('ERR', errs)
asyncio.run(main())
