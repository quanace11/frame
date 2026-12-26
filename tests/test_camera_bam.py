# 🎯 Camera tự bám nhân vật (roadmap 57): vùng chết (cử động nhỏ không làm camera rung), camera chạy theo khi nhân vật đi,
# mỗi frame = 1 camera key thường (k: follow), 1 bước undo, bám đầu nhân vật, hộp thoại.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9996'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
XS = [0, 6, -5, 4, 70, 140, 210, 280, 350, 420]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9996/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{ await kitAdd(); setTool('puppet'); for (let k=0;k<9;k++) addFrame(); await selectFrame(0); })()"); await pg.wait_for_timeout(900)
        rid = await pg.evaluate("lyrOrder()[0].id")
        await pg.evaluate(f"""(()=>{{ const xs={XS}; S.frames.forEach((f,k)=>{{ const lip={{...(f.lip||{{}})}}; delete lip.off; lip.mv={{'{rid}':{{x:xs[k]-200,y:0}}}}; f.lip=lip; f.dur=100; f.ver++; }}); ppRetween(); buildStrip(); scheduleSave(); }})()""")
        await pg.wait_for_timeout(900)
        pts = await pg.evaluate(f"S.frames.map(f=>cfPoint(f,'{rid}'))")
        check('point follows the character', all(p is not None for p in pts) and abs((pts[9]['x']-pts[0]['x']) - 420) < 2, [round(p['x']) for p in pts])
        head = await pg.evaluate(f"(()=>{{ const h=lyrParts('{rid}').find(p=>p.role==='head'); return h && cfPoint(S.frames[0], h.id); }})()")
        check('head point is above the body centre', head and head['y'] < pts[0]['y'] - 40, head)
        n0 = await pg.evaluate("undoStack.length")
        await pg.evaluate(f"(async()=>{{ await cfApply(S.frames.map((f,i)=>i), '{rid}', 'mid', 2); }})()"); await pg.wait_for_timeout(600)
        cams = await pg.evaluate("S.frames.map((f,i)=>({k:f.cam&&f.cam.k, z:f.cam&&f.cam.z, x:camAt(i,0).x}))")
        xs = [c['x'] for c in cams]
        check('every frame got a follow key', all(c['k'] == 'follow' and c['z'] == 2 for c in cams), cams[:2])
        steps = [xs[k+1] - xs[k] for k in range(3)]
        check('dead zone: small moves do not shake the camera (no back and forth)', all(d >= -0.5 for d in steps) and max(xs[:4]) - min(xs[:4]) < 30, [round(d, 1) for d in steps])
        check('camera runs after the character', all(xs[k+1] >= xs[k] - 0.5 for k in range(3, 9)) and xs[9] - xs[3] > 250, [round(x) for x in xs])
        lag = max(abs(pts[k]['x'] - xs[k]) for k in range(10))
        check('character stays inside the dead zone + a little', lag < 1080 / 4 * 0.5, round(lag))
        mid = await pg.evaluate("[camAt(5,0).x, camAt(5,0.05).x, camAt(6,0).x]")
        check('playback glides between frames', mid[0] < mid[1] < mid[2], mid)
        check('one undo step', await pg.evaluate("undoStack.length") == n0 + 1)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        check('undo removes every key', await pg.evaluate("S.frames.every(f=>!f.cam)"))
        # tight follows closer than loose
        lagOf = lambda lv: pg.evaluate(f"(()=>{{ const P=cfPlan(S.frames.map((f,i)=>i), '{rid}', '{lv}', 2), Q=S.frames.map(f=>cfPoint(f,'{rid}')); return Math.max(...P.map((c,k)=>Math.abs(c.x-Q[k].x))); }})()")
        lt, ll = await lagOf('tight'), await lagOf('loose')
        check('Sát follows closer than Lỏng', lt < ll, [round(lt), round(ll)])
        # dialog from the Camera tab button, a 2-frame selection
        await pg.evaluate("(async()=>{ await selectFrame(4); msel.clear(); })()"); await pg.wait_for_timeout(300)
        await pg.evaluate("void cfDialog()"); await pg.wait_for_timeout(300)
        info = await pg.text_content('#cfInfo')
        check('dialog: from this frame to the end of the scene', 'Frame 5' in info and '10' in info, info)
        await pg.click('[data-cflv="tight"]'); await pg.click('[data-cfz="3"]')
        await pg.click('.dlg .btns >> text=Bám theo'); await pg.wait_for_timeout(1200)
        st = await pg.evaluate("S.frames.map(f=>f.cam?f.cam.z:0)")
        check('dialog applies from frame 5 on, zoom 3', st[:4] == [0, 0, 0, 0] and all(z == 3 for z in st[4:]), st)
        check('button is in the Camera tab', await pg.evaluate("!!document.querySelector('#cfBtn') && document.querySelector('#cfBtn').closest('[data-tab]').dataset.tab === 'cam'"))
        await pg.evaluate("stopPlay && stopPlay()")
        await b.close()
        print('fails', fails)
        print('ERR', errs)
asyncio.run(main())
