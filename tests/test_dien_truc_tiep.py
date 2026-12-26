import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9958'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🎬 Diễn trực tiếp (perf-capture.js)
# - ⏺ shows next to ▶ only with a character selected in Ghép
# - 3-2-1 → drag the right hand while the film runs → ⏹ → dialog (preview + smoothing) → ✓ Giữ
# - the forearm/upper arm angles change over the frames, other parts untouched, fewer keyframes than frames
# - ONE undo brings everything back; take past the film end adds frames; Thu lại / Bỏ
HAND = """(() => { const fo = S.pp.parts.find(p => p.role === 'foreR'); const P = pcOn() ? ppPoseFor0(PC.ff) : ppPoseFor0(curFrame()); const M = ppMats(P), t = ppTipOf(fo), q = mApply(M[fo.id], t.x, t.y);
  const m = viewMat(), r = view.getBoundingClientRect(); return [r.left + (m[0]*q.x + m[2]*q.y + m[4]) / DPR, r.top + (m[1]*q.x + m[3]*q.y + m[5]) / DPR]; })()"""
SIG = "JSON.stringify(S.frames.map(f => [f.id, f.pp, f.ppK || null, f.ppE || null]))"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9958/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        if not await pg.evaluate("$('#pcRecBtn').hidden"): errs.append('⏺ should be hidden without a character')
        await pg.evaluate("""(async()=>{ await kitAdd({}); const f0 = curFrame(); f0.dur = 100; const add = []; for (let k = 0; k < 11; k++) { const f = frameCopyOf(f0); f.dur = 100; add.push(f); }
          await insertFrames(1, add); await selectFrame(0); setTool('puppet'); ppSel = ppRoots()[0].id; ppSyncBar(); requestRender(); })()"""); await pg.wait_for_timeout(800)
        if await pg.evaluate("$('#pcRecBtn').hidden"): errs.append('⏺ should show with a character selected')
        sig0 = await pg.evaluate(SIG); n0 = await pg.evaluate("S.frames.length")
        # take 1: drag the right hand up in a wave, longer than the film (1.2 s) → frames get added
        await pg.click('#pcRecBtn'); await pg.wait_for_timeout(400)
        cnt = await pg.evaluate("$('#pcOv') && $('#pcOv').textContent")
        if cnt not in ('3', '2'): errs.append('countdown should show: %s' % cnt)
        await pg.wait_for_timeout(1800)
        if not await pg.evaluate("pcOn()"): errs.append('recording should be running after 3-2-1')
        x, y = await pg.evaluate(HAND)
        await pg.mouse.move(x, y); await pg.mouse.down()
        import math
        for k in range(16):
            await pg.mouse.move(x + 60 * math.sin(k / 5), y - 4 * k, steps=1); await pg.wait_for_timeout(50)
        await pg.mouse.up()
        await pg.wait_for_timeout(200)
        cur = await pg.evaluate("S.cur")
        if cur < 5: errs.append('the film should move on while recording: frame %s' % cur)
        await pg.screenshot(path='dien_truc_tiep_thu.png')
        await pg.click('#pcStop'); await pg.wait_for_timeout(700)
        dl = await pg.evaluate("!!document.querySelector('#pcPrev')")
        if not dl: errs.append('review dialog should open')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path='dien_truc_tiep_hop.png')
        k1 = await pg.evaluate("document.querySelector('#pcInfo').textContent")
        await pg.fill('#pcSm', '3'); await pg.dispatch_event('#pcSm', 'input'); await pg.wait_for_timeout(200)
        k3 = await pg.evaluate("document.querySelector('#pcInfo').textContent")
        print('info', k1, '|', k3)
        import re
        kk = lambda s: int(re.search(r'giữ (\d+) keyframe', s).group(1))
        if not kk(k3) <= kk(k1): errs.append('more smoothing should keep fewer keyframes: %s / %s' % (k1, k3))
        await pg.fill('#pcSm', '1'); await pg.dispatch_event('#pcSm', 'input')
        await pg.click('.dlg .btns >> text=✓ Giữ'); await pg.wait_for_timeout(1500)
        await pg.evaluate("stopPlay && playing && stopPlay()")
        r = await pg.evaluate("""(() => { const fo = S.pp.parts.find(p => p.role === 'foreR'), ar = S.pp.parts.find(p => p.role === 'armR'), hd = S.pp.parts.find(p => p.role === 'head'), rid = ppRoots()[0].id;
          const rs = S.frames.map(f => Math.round(((f.pp[fo.id] || {}).r || 0) * 10) / 10), ra = S.frames.map(f => Math.round(((f.pp[ar.id] || {}).r || 0) * 10) / 10), hs = S.frames.map(f => (f.pp[hd.id] || {}).r || 0);
          return {n: S.frames.length, rs, ra, head: Math.max(...hs.map(Math.abs)), keys: S.frames.filter(f => ppLayerKey(f, rid)).length}; })()""")
        print('result', r)
        if r['n'] <= n0: errs.append('take longer than the film should add frames: %s' % r['n'])
        if len(set(r['rs'] + r['ra'])) < 4: errs.append('arm angles should change over the frames: %s' % r)
        if r['head'] > 0.01: errs.append('head was not touched and must not move: %s' % r['head'])
        if r['keys'] >= r['n']: errs.append('RDP should keep fewer keyframes than frames: %s' % r)
        # one undo = everything back
        await pg.wait_for_timeout(500)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(600)
        if await pg.evaluate(SIG) != sig0: errs.append('one undo should restore the frames and poses exactly')
        # 🗑 Bỏ: nothing changes
        await pg.click('#pcRecBtn'); await pg.wait_for_timeout(2300)
        x, y = await pg.evaluate(HAND); await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 50, y - 50, steps=6); await pg.mouse.up()
        await pg.evaluate("(pcStop(), 0)"); await pg.wait_for_timeout(700)
        await pg.click('.dlg .btns >> text=🗑 Bỏ'); await pg.wait_for_timeout(400)
        if await pg.evaluate(SIG) != sig0: errs.append('🗑 Bỏ should change nothing')
        # Esc during countdown cancels
        await pg.click('#pcRecBtn'); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(2200)
        if await pg.evaluate("!!PC"): errs.append('Esc during the countdown should cancel')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
