import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🔊 Gợi ý tiếng động theo chuyển động (roadmap 41, audio/sfx-suggest.js)
PORT = 9981
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
KINDS = "SG.list.map(g => g.kind)"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        # a footballer walks to the right edge
        await pg.evaluate("(async()=>{ setTool('puppet'); await kitAdd(); ppSel = ppRoots()[0].id; await ppWalk(1); })()")
        await pg.wait_for_timeout(800)
        n = await pg.evaluate("S.frames.length"); print('frames', n)
        steps = await pg.evaluate("sgSteps().map(s => s.i)"); print('steps', steps)
        ok('walk: footsteps found (≥ 2, on different frames)', len(steps) >= 2 and len(set(steps)) == len(steps))
        # standing still: no steps
        still = await pg.evaluate("(()=>{ const keep = S.frames; S.frames = [keep[0], frameCopyOf(keep[0]), frameCopyOf(keep[0])]; const r = sgSteps().length; S.frames = keep; return r; })()")
        ok('standing still: no footsteps', still == 0)
        # text pop, a transition, a shake, a fire ball run
        await pg.evaluate("""(()=>{ const F = S.frames; F[1].texts = [{ id: 'tx', str: 'BÙM', x: 500, y: 300, size: 100, style: 'comic', an: 'pop' }]; F[2].texts = [{ ...F[1].texts[0] }];
          F[3].tr = { k: 'fade', d: 0.3 }; F[4].shake = 6; F[5].shake = 6;
          [6, 7, 8].forEach((i, k) => { if (F[i]) F[i].fire = { id: 'b1', x: 300 + k * 100, y: [500, 700, 400][k], r: 30 }; });
          scheduleSave(); })()""")
        sc = await pg.evaluate("sgScan().map(g => [S.frames.findIndex(f => f.id === g.frameId), g.kind])"); print('scan', sc)
        kinds = set(k for _, k in sc)
        ok('scan finds step, pop, whoosh, bang, kick, bonk', {'step', 'pop', 'whoosh', 'bang', 'kick', 'bonk'} <= kinds)
        ok('text pop once (not on frame 2 of its run)', [i for i, k in sc if k == 'pop'] == [1])
        ok('shake once', [i for i, k in sc if k == 'bang'] == [4])
        ok('kick at the first ball frame, bounce where it rises again', (6, 'kick') in [tuple(x) for x in sc] and (7, 'bonk') in [tuple(x) for x in sc])
        # ---------- UI: 🎚 → 🔊 Gợi ý tiếng động ----------
        await pg.evaluate("atlShow(true); 0"); await pg.wait_for_timeout(300)
        await pg.click('#atlSuggest'); await pg.wait_for_timeout(400)
        nsg = await pg.evaluate("SG.list.length"); print('suggestions', nsg)
        ok('suggestions shown as ghost clips, nothing added yet', nsg == len(sc) and await pg.evaluate("!(S.audio && S.audio.sfx && S.audio.sfx.length)") and await pg.evaluate("atlLay.clips.filter(o => o.ghost).length") == nsg)
        ok('#sgBar visible', await pg.evaluate("!document.getElementById('sgBar').hidden"))
        ok('preflight ignores suggestions', await pg.evaluate("pfAudible().length") == 0)
        await pg.screenshot(path='sfx_suggest.png')
        # tap one = listen + select
        pos = await pg.evaluate("""(()=>{ const o = atlLay.clips.find(o => o.ghost && o.c.kind === 'pop'), r = document.getElementById('atlCv').getBoundingClientRect();
          return { x: r.left + atlX(o.st) + 4, y: r.top + o.y + ATL_LANE / 2, id: o.c.id }; })()""")
        await pg.evaluate("window._pv = []; const _o = sfxPreview; sfxPreview = k => { _pv.push(k); }; 0")
        await pg.mouse.click(pos['x'], pos['y']); await pg.wait_for_timeout(200)
        ok('tap = preview + select', await pg.evaluate("_pv[0] === 'pop' && SG.sel") == pos['id'] and 'Chữ bật ra' in await pg.evaluate("document.getElementById('sgInfo').textContent"))
        # swipe the shake suggestion away
        pos2 = await pg.evaluate("""(()=>{ const o = atlLay.clips.find(o => o.ghost && o.c.kind === 'bang'), r = document.getElementById('atlCv').getBoundingClientRect();
          return { x: r.left + atlX(o.st) + 4, y: r.top + o.y + ATL_LANE / 2 }; })()""")
        await pg.mouse.move(pos2['x'], pos2['y']); await pg.mouse.down(); await pg.mouse.move(pos2['x'], pos2['y'] - 30, steps=4); await pg.mouse.up(); await pg.wait_for_timeout(200)
        ok('swipe = drop that suggestion', 'bang' not in await pg.evaluate(KINDS) and await pg.evaluate("SG.list.length") == nsg - 1)
        # ✓ Giữ the selected one, then ✓ Nhận tất cả
        await pg.click('#sgKeep'); await pg.wait_for_timeout(200)
        ok('✓ Giữ: 1 real clip', await pg.evaluate("S.audio.sfx.length") == 1 and await pg.evaluate("S.audio.sfx[0].kind") == 'pop')
        await pg.click('#sgAll'); await pg.wait_for_timeout(300)
        tot = await pg.evaluate("S.audio.sfx.length")
        ok('✓ Nhận tất cả: all become clips, bar hidden', tot == nsg - 1 and await pg.evaluate("SG.list.length") == 0 and await pg.evaluate("document.getElementById('sgBar').hidden"))
        st = await pg.evaluate("(()=>{ const T = frameStartTimes(), c = S.audio.sfx.find(c => c.kind === 'whoosh'); return [clipStart(c, 'sfx', T), T[3]]; })()")
        ok('whoosh sits just before the cut', st[0] < st[1] and st[1] - st[0] <= 0.26)
        await pg.evaluate("undo(); 0"); await pg.wait_for_timeout(300)
        ok('undo removes the accepted batch (one step)', await pg.evaluate("S.audio.sfx.length") == 1)
        await pg.evaluate("redo(); 0"); await pg.wait_for_timeout(300)
        ok('scan again: nothing new near existing sounds', await pg.evaluate("sgScan().length") == 1)   # only the dropped 'bang' comes back
        ok('🦶 Bước chân is a sound effect', await pg.evaluate("SFX.step && sfxBuffer('step').then(b => b.duration > 0.1)"))
        print('ERR', errs)
        await b.close()
    if fails: print('FAILED:', fails); sys.exit(1)
asyncio.run(main())
