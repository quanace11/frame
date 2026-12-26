import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🔁 Vòng lặp hoàn hảo (roadmap 39, export/loop.js)
PORT = 9979
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
DIFF = "lpDiff().map(d => [d.k, d.ok, Math.round(d.d || 0), Math.round(d.rot || 0)])"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        # 6 frames of 0.5 s, a character; on the last frame it stands 200 px to the right with the arm raised; camera zoomed in at the start
        await pg.evaluate("""(async()=>{ for (let k = 0; k < 5; k++) { const f = newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f); }
          S.frames.forEach(f => f.dur = 500); buildStrip(); updateFrameUI(); setTool('puppet'); selectFrame(0); await kitAdd(); })()""")
        await pg.wait_for_timeout(600)
        await pg.evaluate("""(()=>{ const r = ppRoots()[0], arm = S.pp.parts.find(p => p.role === 'armR'), L = S.frames[5];
          S.frames.forEach(f => { f.ppKey = false; }); S.frames[0].ppKey = true; L.ppKey = true;
          L.pp = ppClone(S.frames[0].pp); L.pp[r.id] = { ...(L.pp[r.id] || {}), dx: ((L.pp[r.id] || {}).dx || 0) + 200 }; L.pp[arm.id] = { ...(L.pp[arm.id] || {}), r: ((L.pp[arm.id] || {}).r || 0) + 60 };
          ppRetween(); S.frames[0].cam = { z: 1.5, x: 540, y: 800 }; S.frames[3].cam = { z: 1, x: 540, y: 960 }; window._rid = r.id; window._arm = arm.id; requestRender(); })()""")
        d = await pg.evaluate(DIFF); print('diff', d)
        ok('character: 200 px apart, arm 60° → not matched', d[0][0] == 'pp' and not d[0][1] and abs(d[0][2] - 200) <= 2 and abs(d[0][3] - 60) <= 1)
        ok('camera differs', d[1][0] == 'cam' and not d[1][1])
        # ---------- the dialog ----------
        await pg.evaluate("menuRun('loop'); 0"); await pg.wait_for_selector('#lpCv'); await pg.wait_for_timeout(900)
        rows = await pg.evaluate("[...document.querySelectorAll('.lpR')].map(r => r.className + '|' + r.textContent)"); print('rows', rows)
        ok('rows: character + camera, both off', len(rows) == 2 and all('bad' in r for r in rows) and 'lệch 200 px' in rows[0] and 'xoay khác 60°' in rows[0] and 'Camera' in rows[1])
        ok('🥁 option hidden without music', await pg.evaluate("document.querySelector('[data-lpo=beat]').closest('label').hidden"))
        px = await pg.evaluate("(()=>{ const c = document.getElementById('lpCv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n / (c.width * c.height); })()")
        ok('preview is drawn', px > 0.9)
        await pg.screenshot(path='loop_dialog.png')
        # 🔁 seam preview: last 0.5 s, then first 0.5 s
        await pg.click('[data-lps="0.5"]'); await pg.click('#lpSeam'); await pg.wait_for_selector('#pfPh canvas', timeout=8000)
        ts = []
        for _ in range(12): ts.append(await pg.evaluate("PH.t")); await pg.wait_for_timeout(110)
        info = await pg.evaluate("({ L: PH.L, jumps: PH.jumps || 0, lab: document.querySelector('.pfSeamL') && document.querySelector('.pfSeamL').textContent })"); print('seam', [round(t, 2) for t in ts], info)
        ok('seam plays only the end + the start of the film', all(t >= 2.5 - 0.01 or t <= 0.5 + 0.01 for t in ts) and any(t >= 2.5 for t in ts) and any(t <= 0.5 for t in ts))
        ok('seam jumps end → start, label shown', info['jumps'] >= 1 and info['L'] == 0.5 and '0,5 giây cuối' in info['lab'])
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        ok('Esc closes the phone, dialog still open', await pg.evaluate("!document.getElementById('pfPh') && !!document.getElementById('lpCv')"))
        # ✓ Làm khớp
        await pg.click('.dlg .btns >> text=✓ Làm khớp'); await pg.wait_for_timeout(700)
        d = await pg.evaluate(DIFF); print('after', d)
        ok('after ✓ Làm khớp: end = start', all(x[1] for x in d))
        mid = await pg.evaluate("[(S.frames[4].pp[_rid] || {}).dx || 0, (S.frames[5].pp[_rid] || {}).dx || 0, (S.frames[0].pp[_rid] || {}).dx || 0, ppLayerKey(S.frames[5], _rid)]"); print('mid', mid)
        ok('last frame is a keyframe; frames before still tween', mid[3] and abs(mid[1] - mid[2]) < 0.5)
        cam = await pg.evaluate("[camAt(5, 0.49), camAt(0, 0)].map(c => [+c.z.toFixed(2), Math.round(c.y)])"); print('cam', cam)
        ok('camera at the end = camera at the start', cam[0] == cam[1])
        await pg.evaluate("undo(); 0"); await pg.wait_for_timeout(500)
        d = await pg.evaluate(DIFF); print('undo', d)
        ok('one undo brings it all back', not d[0][1] and abs(d[0][2] - 200) <= 2 and not d[1][1])
        # ---------- 🥁 end on the beat (fake 120 bpm music) ----------
        b4 = await pg.evaluate("""(()=>{ window._mb = musicBeats; S.audio = { ...(S.audio || {}), music: { fake: 1 } }; musicBeats = () => ({ bpm: 120, period: 0.5, times: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] });
          S.frames[5].dur = 1300; const B = lpBeat(); return [B.t, B.bar, B.dur, B.ok]; })()""")
        print('beat', b4)
        ok('film ends at 3,8 s → nearest bar start 4 s (last frame 1,5 s)', b4 == [4, True, 1500, False])
        await pg.evaluate("lpMatch({ pose: false, cam: false, beat: true }); 0"); await pg.wait_for_timeout(500)
        ok('🥁 ends exactly on the beat', await pg.evaluate("S.frames[5].dur === 1500 && lpBeat().ok"))
        await pg.evaluate("musicBeats = window._mb; S.audio = { ...S.audio }; delete S.audio.music; 0")
        # Menu + find
        ok('Menu → Xuất has the item, find knows it', await pg.evaluate("!!MENU_GROUPS.find(g => g[0] === 'Xuất')[1].find(x => x[0] === 'loop') && fdSearch('vong lap').some(f => f.id === 'loop')"))
        # one frame → no dialog
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o => o.remove()); 0")
        await b.close()
        print('ERR', errs + fails)

asyncio.run(main())
