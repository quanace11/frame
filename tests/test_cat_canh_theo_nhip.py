import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, io, wave, struct, math, base64
from playwright.async_api import async_playwright
# 🥁 Xếp cảnh theo nhịp: each scene cut lands on the nearest beat (within ±max), only frame durations change, 1 undo step
srv = subprocess.Popen([sys.executable,'-m','http.server','9982'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
def click_track(bpm=120, off=0.25, secs=8, sr=22050):
    n = int(secs * sr); d = [0.0] * n; per = 60 / bpm; t = off
    while t < secs - 0.1:
        s0 = int(t * sr)
        for j in range(int(0.04 * sr)):
            if s0 + j < n: d[s0 + j] += 0.8 * math.exp(-j / (0.006 * sr)) * math.sin(2 * math.pi * 1000 * j / sr) + 0.5 * math.exp(-j / (0.01 * sr)) * math.sin(2 * math.pi * 80 * j / sr)
        t += per
    bio = io.BytesIO(); w = wave.open(bio, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes(b''.join(struct.pack('<h', max(-32767, min(32767, int(v * 32767)))) for v in d)); w.close()
    return base64.b64encode(bio.getvalue()).decode()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9982/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(5): await pg.click('#addBtn')
        await pg.evaluate("S.frames.forEach(f=>f.dur=400); S.frames[2].scene='Cảnh 2'; S.frames[4].scene='Cảnh 3'; S.cur=0; buildStrip(); updateFrameUI(); setTool('fx'); openTab('fx','audio')")
        await pg.wait_for_timeout(700)
        # no music yet → toast, nothing changes
        await pg.click('#beatCuts'); await pg.wait_for_timeout(300)
        check('no music: no dialog', await pg.evaluate("!document.querySelector('.bcRows')"))
        await pg.evaluate("""(b64)=>{const s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); S.audio=S.audio||{}; S.audio.music={name:'click.wav', buf:u.buffer, vol:0.6, frameId:S.frames[0].id}; waveKey=''; updateWaves(); fxSyncBar();}""", click_track())
        for _ in range(40):
            await pg.wait_for_timeout(250)
            if await pg.evaluate("!!musicBeats()"): break
        bt = await pg.evaluate("musicBeats()"); print('bpm', bt and bt['bpm'], bt and bt['times'][:4])
        check('beats found', bool(bt) and abs(bt['bpm'] - 120) < 3)
        plan = await pg.evaluate("bcPlan({max:0.2, half:false, end:true}).rows.map(r=>[r.old, r.nl, r.hit])"); print('plan', plan)
        check('scene 1 → 0.75 s (beat)', plan[0][2] and abs(plan[0][1] - 0.75) < 0.03)
        check('scene 2 no beat within 20% → kept', not plan[1][2] and abs(plan[1][1] - 0.8) < 1e-6)
        check('scene 3 ends on beat 2.25 s', plan[2][2] and abs(plan[2][1] - 0.7) < 0.03)
        # dialog: rows, change max → plan redraws
        await pg.click('#beatCuts'); await pg.wait_for_timeout(400)
        check('dialog rows', await pg.evaluate("document.querySelectorAll('.bcR').length") == 3)
        check('2 rows on beat', await pg.evaluate("document.querySelectorAll('.bcR.ok').length") == 2)
        await pg.click('[data-bcm="0.3"]'); await pg.wait_for_timeout(200)
        check('±30%: all 3 scenes on beat', await pg.evaluate("document.querySelectorAll('.bcR.ok').length") == 3)
        await pg.screenshot(path='cat_canh_nhip.png')
        await pg.click('[data-bcm="0.2"]'); await pg.wait_for_timeout(200)
        await pg.click('.dlg .btns >> text=Xếp'); await pg.wait_for_timeout(800)
        await pg.evaluate("stopPlay()")
        durs = await pg.evaluate("S.frames.map(f=>f.dur)"); print('durs', durs)
        T = await pg.evaluate("frameStartTimes()"); print('T', T)
        beats = bt['times']
        near = lambda t: min(abs(t - x) for x in beats)
        check('cut 1 on a beat', near(T[2]) < 0.03)
        check('end on a beat', near(T[6]) < 0.03)
        check('scene 2 length kept', abs((T[4] - T[2]) - 0.8) < 0.002)
        check('frames in a scene keep proportions', abs(durs[0] - durs[1]) <= 1 and abs(durs[4] - durs[5]) <= 1)
        check('frame count same', len(durs) == 6)
        await pg.wait_for_timeout(600)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo: 1 step back to 400 ms', await pg.evaluate("S.frames.every(f=>f.dur===400)"))
        # 🎚 beat line lights up while dragging onto it
        await pg.evaluate("atlDrag={moved:true}; atl.beatHit=null; atlSnapT(%f, null); atlDraw()" % (beats[2] + 0.001))
        check('snapping to a beat marks it', await pg.evaluate("atl.beatHit") is not None or not await pg.evaluate("atlOpen()"))
        await pg.evaluate("atlDrag=null")
        # menu + find entries
        check('menu entry', await pg.evaluate("MENU_GROUPS.some(g=>g[1].some(m=>m[0]==='beatcuts'))"))
        check('find entry', await pg.evaluate("FEATURES.some(f=>f.id==='beatcuts')"))
        await b.close()
        print('ERR', errs)
asyncio.run(main())
