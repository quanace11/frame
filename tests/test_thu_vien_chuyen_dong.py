import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9906'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🎬 Thư viện chuyển động (motion-lib.js, Võ Lâm B1): 1 hộp, 7 nhóm + ⭐ Của tôi + 🎭 Của nhân vật; chạm = xem thử hình que,
# ✓ Dùng = frame mới từ dáng frame này (1 bước undo); chiêu võ hiệp theo vai trò nên dùng được cho mọi nhân vật đã cắt
fails = []
def check(name, ok, extra=''):
    print(('OK  ' if ok else 'FAIL') + ' ' + name, extra if not ok else '')
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9906/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{setTool('puppet'); await kitAdd(); })()"); await pg.wait_for_timeout(900)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("(()=>{ const r = ppRoots()[0]; ppSel = r.id; ppSyncBar(); return 0; })()")
        check('every group card exists in GESTURES / presets', await pg.evaluate("MX_GROUPS.every(g => !g[2] || g[2].every(id => !!mxItem(id)))"))
        check('wuxia set present', await pg.evaluate("['kick','block','dodge','draw','slash','thrust','leap','land','fall','startle','tremble','punch'].every(k => GESTURES[k])"))
        check('Cử chỉ row stays short (new moves not added there)', await pg.evaluate("![...document.querySelectorAll('#ppGests button')].some(b => b.textContent.includes('Phi cước'))"))
        check('🎬 button in the Cử chỉ row', await pg.evaluate("!!document.querySelector('#ppGests #mxBtn')"))
        # open, switch to Võ thuật, preview kick
        await pg.evaluate("$('#mxBtn').click()"); await pg.wait_for_timeout(400)
        check('dialog opens with 13 tabs (10 nhóm I1 + cảm xúc + ⭐ + 🎭)', await pg.evaluate("document.querySelectorAll('[data-mxg]').length === 13"))
        names = []
        for g in ['leg', 'def', 'hit']:
            await pg.click(f'[data-mxg="{g}"]'); await pg.wait_for_timeout(150)
            names += await pg.evaluate("[...document.querySelectorAll('.mxCard span')].map(s => s.textContent)")
        check('martial groups list Đá / Đỡ đòn / Né / Té ngửa', all(n in names for n in ['Đá', 'Đỡ đòn', 'Né', 'Té ngửa']), names)
        await pg.click('[data-mxg="leg"]'); await pg.wait_for_timeout(150)
        await pg.click('[data-mxid="g:kick"]'); await pg.wait_for_timeout(900)
        moved = await pg.evaluate("(() => { const L = mxStates('g:kick', false); return L.length > 6 && L.some(s => s.a.legR < 30); })()")
        check('kick preview has a raised leg', moved)
        ink = await pg.evaluate("(() => { const c = $('#mxPrev'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 200) n++; return n; })()")
        check('stick figure drawn', ink > 200, ink)
        # search across groups (no accents)
        await pg.fill('#mxQ', 'chem'); await pg.wait_for_timeout(200)
        names = await pg.evaluate("[...document.querySelectorAll('.mxCard span')].map(s => s.textContent)")
        check('search "chem" finds Chém + Chém xoay', 'Chém' in names and 'Chém xoay' in names, names)
        await pg.screenshot(path='thu_vien_chuyen_dong.png')
        await pg.fill('#mxQ', ''); await pg.click('[data-mxg="leg"]'); await pg.click('[data-mxid="g:kick"]')
        await pg.click('[data-mxs="fast"]')
        n0 = await pg.evaluate("S.frames.length")
        legR = await pg.evaluate("ppCurAbs(curFrame(), ppSelChar()).legR")
        await pg.click('.dlg .btns >> text=✓ Dùng'); await pg.wait_for_timeout(1500)
        await pg.evaluate("playing && stopPlay()"); await pg.wait_for_timeout(200)
        n1 = await pg.evaluate("S.frames.length")
        check('kick adds frames', n1 > n0 + 5, (n0, n1))
        check('fast speed = 60 ms frames', await pg.evaluate("S.frames[2].dur === 60"), await pg.evaluate("S.frames[2].dur"))
        mins = await pg.evaluate("Math.min(...S.frames.map(f => ppCurAbs(f, ppSelChar()).legR))")
        check('the right leg kicks out (angle goes toward 0)', mins < legR - 40, (legR, mins))
        check('ends back in the starting pose', await pg.evaluate("Math.abs(ppCurAbs(S.frames[S.frames.length - 1], ppSelChar()).legR - %f) < 4" % legR))
        sfx = await pg.evaluate("(S.audio && S.audio.sfx || []).map(s => s.kind)")
        check('whoosh sound added', 'whoosh' in sfx, sfx)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(600)
        check('one undo removes it', await pg.evaluate("S.frames.length") == n0 and not await pg.evaluate("(S.audio && S.audio.sfx || []).length"))
        # dx: dodge moves the body sideways; mirror flips the side
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(200)
        r = await pg.evaluate("""(async () => { const ch = ppSelChar(), tor = S.pp.parts.find(p => ppCharOf(p) === ch && p.role === 'torso');
          const dx0 = (S.frames[0].pp[tor.id] || {}).dx || 0; MX.mir = false; await mxUse('g:dodge'); stopPlay();
          const dx1 = (S.frames[2].pp[tor.id] || {}).dx || 0; undo(); await new Promise(r => setTimeout(r, 300));
          MX.mir = true; await mxUse('g:dodge'); stopPlay(); const dx2 = (S.frames[2].pp[tor.id] || {}).dx || 0; undo(); MX.mir = false; gestMirror = false;
          return [dx0, dx1, dx2]; })()""")
        check('dodge leans away to the left, mirrored to the right', r[1] < r[0] - 5 and r[2] > r[0] + 5, r)
        # ⭐ Của tôi + 🎭 Của nhân vật are in the same box
        await pg.evaluate("localStorage.setItem('fs-motions', JSON.stringify([{id: 'mm1', name: 'Chiêu riêng', frames: [{a: {}, head: 0, torso: 0, dy: 0, dur: 100}, {a: {armR: -40}, head: 5, torso: 0, dy: 0, dur: 100}]}])); 0")
        await pg.evaluate("$('#mxBtn').click()"); await pg.wait_for_timeout(300)
        await pg.click('[data-mxg="mine"]'); await pg.wait_for_timeout(200)
        names = await pg.evaluate("[...document.querySelectorAll('.mxCard span')].map(s => s.textContent)")
        check('⭐ tab lists my motions + a save card', 'Chiêu riêng' in names and any('Lưu' in n for n in names), names)
        await pg.click('[data-mxg="char"]'); await pg.wait_for_timeout(200)
        check('🎭 tab has a save card for the character', await pg.evaluate("!!document.querySelector('[data-mxadd=\"char\"]')"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # Kho → Chuyển động lists the built-ins
        check('Kho → Chuyển động has the built-ins', await pg.evaluate("(async () => { const L = await libList('motion'); return L.some(it => it.id === 'mx:g:slash') && L.some(it => it.id === 'motion:mm1'); })()"))
        check('🔎 Tìm tính năng knows it', await pg.evaluate("fdSearch('vo thuat').some(f => f.id === 'motionlib')"))
        print('ERR', errs)
        await b.close()
        if errs: fails.append('page errors')
asyncio.run(main())
if fails: print('FAILED', fails); sys.exit(1)
