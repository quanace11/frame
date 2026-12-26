import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 5 xưởng hài: 🤡 âm thanh hài, 😜 biểu cảm hài, 🤪 biến dạng hài, 🎬 đạo diễn (gag-sound.js, gag-face.js, gag-deform.js, director.js)
PORT = 9660
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{for(let k=0;k<5;k++){const f=newFrameObj(S.bgs[0].id); f.dur=250; S.frames.push(f); loaded.push(f);} S.frames[0].dur=250; buildStrip(); updateFrameUI(); setTool('puppet'); selectFrame(0); await kitAdd(); await kitAdd({...kitOpt, body:'#2050d0'}); const [a,b]=ppRoots(); for(const f of S.frames){ for(const r of [a,b]) ppOffSet(f,r.id,0); ppQ(f,a.id).dx=-260; ppQ(f,b.id).dx=260; } ppSel=a.id; scheduleSave();})()"); await pg.wait_for_timeout(1200)
        # 🤡 sounds
        n = await pg.evaluate("Object.values(SFX).filter(v => v.gag).length"); ok('10 comedy sounds', n == 10)
        ok('comedy chips not in the 🔊 row, one 🤡 button', await pg.evaluate("![...document.querySelectorAll('#fxSfx button')].some(b => b.textContent.includes('Ba dum')) && !!document.getElementById('gsBtn')"))
        lens = await pg.evaluate("(async () => { const out = {}; for (const k of Object.keys(SFX).filter(k => SFX[k].gag)) { const b = await sfxBuffer(k); let m = 0; const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); out[k] = m; } return out; })()")
        print(lens); ok('every comedy sound makes sound', all(v > 0.02 for v in lens.values()))
        await pg.evaluate("void gsDialog()"); await pg.wait_for_selector('[data-gsa=rimshot]')
        await pg.click('[data-gsa=rimshot]'); await pg.wait_for_timeout(200)
        ok('＋ adds the sound to this frame', await pg.evaluate("S.audio.sfx.some(x => x.kind === 'rimshot' && x.frameId === curFrame().id)"))
        await pg.click('.ov:last-child .btns >> text=Đóng'); await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('undo removes it', await pg.evaluate("!S.audio.sfx.some(x => x.kind === 'rimshot')"))
        # 😜 face: one layer, follows the head, shown only 1 s
        nl = await pg.evaluate("ppRoots().length")
        await pg.evaluate("void gfDialog()"); await pg.wait_for_selector('[data-gfk=angry]'); await pg.click('[data-gfk=angry]'); await pg.click('[data-gfs="0.5"]')
        await pg.click('.ov:last-child .btns >> text=✓ Thêm'); await pg.wait_for_timeout(900)
        info = await pg.evaluate("""(() => { const r = ppRoots().find(q => q.lname === '💢 Tức'); if (!r) return null; const head = S.pp.parts.find(p => ppCharOf(p) === ppRoots()[0].id && p.role === 'head');
          return {tg: r.tg && r.tg.id === head.id && r.tg.k, on: S.frames.map(f => !ppOffAt(f, r.id)), snd: S.audio.sfx.some(x => x.kind === 'roar' && x.frameId === S.frames[0].id)}; })()""")
        print(info); ok('one new layer', await pg.evaluate("ppRoots().length") == nl + 1)
        ok('glued to the head', info and info['tg'] == 'both')
        ok('shown 0.5 s = frames 1-2 only', info and info['on'] == [True, True, False, False, False, False])
        ok('sound added', info and info['snd'])
        # head moves → overlay moves with it
        d = await pg.evaluate("""(() => { const r = ppRoots().find(q => q.lname === '💢 Tức'), a = ppRoots()[0], f = S.frames[1], M0 = ppMats(ppPoseFor(f))[r.id];
          ppQ(f, a.id).dx = (ppQ(f, a.id).dx || 0) + 100; const M1 = ppMats(ppPoseFor(f))[r.id]; return M1[4] - M0[4]; })()""")
        ok('follows the character', abs(d - 100) < 1)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        ok('one undo removes the face layer', await pg.evaluate("ppRoots().length") == nl)
        # 🤪 deform: squash, feet stay, limits
        await pg.evaluate("ppSel = ppRoots()[0].id; selectFrame(2)"); n0 = await pg.evaluate("S.frames.length")
        foot0 = await pg.evaluate("(() => { const f = S.frames[2], b = prBottom(f, ppRoots()[0].id); return b; })()")
        ok_ = await pg.evaluate("dfApply(ppRoots()[0].id, {k: 'squash', a: 1.4, snd: true, quiet: true})"); ok('deform applied', ok_)
        res = await pg.evaluate("""(() => { const a = ppRoots()[0]; return {n: S.frames.length, s: S.frames.slice(2, 8).map(f => [ppQ(f, a.id).sx || 1, ppQ(f, a.id).sy || 1]), foot: prBottom(S.frames[2], a.id), dur: S.frames.slice(2, 8).reduce((t, f) => t + f.dur, 0), snd: S.audio.sfx.some(x => x.kind === 'splat')}; })()""")
        print(res)
        ok('frame split into 6', res['n'] == n0 + 5)
        ok('squash within limits', all(0.45 - 1e-6 <= v <= 1.8 + 1e-6 for s in res['s'] for v in s) and res['s'][0][1] < 0.6 and abs(res['s'][-1][0] - 1) < 1e-3)
        ok('feet stay', abs(res['foot'] - foot0) < 2)
        ok('film length kept (250 ms frame → 6 × 1/12 s ≥)', res['dur'] >= 250)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        ok('undo = one step', await pg.evaluate("S.frames.length") == n0)
        ok('big head needs a head part', await pg.evaluate("dfApply(ppRoots()[0].id, {k: 'bighead', a: 1, quiet: true}).then(r => r && S.pp.parts.some(p => p.role === 'head' && (ppQ(S.frames[3], p.id).sx || 1) > 1.5))"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        # 🎬 director: 2 scenes, talk + est
        await pg.evaluate("S.frames[3].scene = 'Cảnh 2'; [0, 1, 2].forEach(i => S.frames[i].dur = 500); buildStrip(); selectFrame(0)")
        await pg.evaluate("drApply({k: 'talk', all: false, beat: 0.5, quiet: true})"); await pg.wait_for_timeout(300)
        cams = await pg.evaluate("S.frames.map(f => f.cam ? [+f.cam.z.toFixed(2), Math.round(f.cam.x)] : null)"); print(cams)
        ok('talk: two-shot then close A / close B', cams[0] and cams[1] and cams[2] and cams[1][0] > cams[0][0] and (cams[1][1] < 540) != (cams[2][1] < 540))
        ok('next scene reset to wide', cams[3] == [1.0, 540] or (cams[3] and cams[3][0] == 1))
        await pg.evaluate("selectFrame(4); drApply({k: 'push', all: false, quiet: true})"); await pg.wait_for_timeout(300)
        c = await pg.evaluate("S.frames[3].cam"); print(c)
        ok('push: one smooth key from wide to close', c and c['tr'] == 'smooth' and c['s']['z'] == 1 and c['z'] > 1.5)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('undo push', await pg.evaluate("S.frames[3].cam && S.frames[3].cam.tr === 'cut' && S.frames[3].cam.z === 1"))
        await pg.evaluate("drApply({k: 'none', all: true, quiet: true})")
        ok('✕ removes all keys', await pg.evaluate("S.frames.every(f => !f.cam)"))
        # dialogs open from buttons / menu / find
        await pg.evaluate("openTab('fx','cam')"); await pg.evaluate("document.getElementById('drBtn').click()"); await pg.wait_for_selector('[data-drk=third]'); await pg.click('[data-drk=third]')
        ok('director dialog tip', 'một phần ba' in (await pg.evaluate("document.getElementById('drTip').textContent")).lower() or '1/3' in await pg.evaluate("document.getElementById('drTip').textContent"))
        await pg.click('.ov:last-child .btns >> text=Huỷ')
        await pg.evaluate("document.getElementById('dfBtn').click()"); await pg.wait_for_selector('[data-dfk=melt]'); await pg.click('.ov:last-child .btns >> text=Huỷ')
        await pg.evaluate("void menuRun('gagface')"); await pg.wait_for_selector('[data-gfk=love]'); await pg.screenshot(path='xuong_hai.png'); await pg.click('.ov:last-child .btns >> text=Huỷ')
        ok('find knows all 4', await pg.evaluate("['director','gagsnd','gagface','gagdf'].every(id => FEATURES.some(x => x.id === id))"))
        await b.close()
        print('ERR', errs)
        if fails or errs: sys.exit(1)
asyncio.run(main())
