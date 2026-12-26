import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9959'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# ⏱ Thời gian keyframe (key-time.js): ↔ Giãn/Co (chip + kéo vạch), ⇄ Đảo ngược, 🔁 Lặp (+ Nối tiếp chỗ đứng), 🪜 Lệch nhịp,
# 2 keyframe trùng 1 frame → giữ cái sau; mỗi lệnh = 1 bước undo, layer khác không đổi
SIG = "JSON.stringify(S.frames.map(f => [f.id, f.pp, f.ppK || null, f.ppE || null, f.ppKey]))"
KEYS = "(rid => S.frames.map((f, i) => ppLayerKey(f, rid) ? [i, Math.round(((f.pp[rid] || {}).dx || 0))] : null).filter(Boolean))"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9959/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("""(async()=>{ await kitAdd({}); await kitAdd({}); const f0 = curFrame(); f0.dur = 100; const add = []; for (let k = 0; k < 5; k++) { const f = frameCopyOf(f0); f.dur = 100; add.push(f); }
          await insertFrames(1, add); const [A, B] = lyrOrder().map(r => r.id); window.A = A; window.B = B;
          S.frames.forEach((f, i) => { f.ppKey = i % 2 === 0; delete f.ppK; delete f.ppE; if (i % 2 === 0) { f.pp = { ...f.pp, [A]: { ...(f.pp[A] || {}), dx: i * 15 } }; } });
          S.frames[0].ppE = { [A]: 'in' }; ppRetween(); await selectFrame(0); setTool('puppet'); ppSel = A; ppSyncBar(); if (!S.lgOpen) $('#lgBtn').click(); requestRender(); })()""")
        await pg.wait_for_timeout(800)
        sig0 = await pg.evaluate(SIG); kb0 = await pg.evaluate(KEYS + "(B)")
        print('keys A', await pg.evaluate(KEYS + "(A)"))
        async def back(what):
            await pg.evaluate("playing && stopPlay()"); await pg.wait_for_timeout(300)
            await pg.evaluate("undo()"); await pg.wait_for_timeout(600)
            if await pg.evaluate(SIG) != sig0: errs.append('one undo should restore everything after ' + what)
        # ↔ ×2 through the dialog
        await pg.click('#lgKt'); await pg.wait_for_timeout(500)
        if not await pg.evaluate("!!document.querySelector('#ktStrip')"): errs.append('⏱ dialog should open')
        await pg.click('[data-kts="2"]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='thoi_gian_keyframe_hop.png')
        await pg.click('.dlg .btns >> text=✓ Áp dụng'); await pg.wait_for_timeout(1200)
        ka = await pg.evaluate(KEYS + "(A)"); n = await pg.evaluate("S.frames.length")
        print('stretch', ka, n)
        if ka != [[0, 0], [4, 30], [8, 60]]: errs.append('×2 should put keys at 0,4,8: %s' % ka)
        if n < 9: errs.append('×2 should add frames: %s' % n)
        if await pg.evaluate(KEYS + "(B)") != kb0: errs.append('other layer must not change')
        if await pg.evaluate("ppLayerEase(S.frames[0], A)") != 'in': errs.append('ease of the first key should stay')
        await back('stretch')
        # ⇄ reverse: poses mirrored, ease in → out on the (new) last segment
        await pg.evaluate("ktApply({ ...KT, op: 'reverse', all: false })"); await pg.wait_for_timeout(900)
        ka = await pg.evaluate(KEYS + "(A)"); e2 = await pg.evaluate("ppLayerEase(S.frames[2], A)")
        print('reverse', ka, e2)
        if ka != [[0, 60], [2, 30], [4, 0]]: errs.append('reverse should mirror the keys: %s' % ka)
        if e2 != 'out': errs.append('ease in should become out after reverse: %s' % e2)
        await back('reverse')
        # 🔁 ×3 with "Nối tiếp chỗ đứng": limbs at start = end (only the root moved) → seamless, period 4, dx keeps going
        await pg.evaluate("ktApply({ ...KT, op: 'loop', n: 3, cont: true, all: false })"); await pg.wait_for_timeout(900)
        ka = await pg.evaluate(KEYS + "(A)")
        print('loop', ka)
        if [k[0] for k in ka] != [0, 2, 4, 6, 8, 10, 12] or ka[-1][1] != 180: errs.append('loop ×3 keys wrong: %s' % ka)
        await back('loop')
        # 🔁 ×2 without it: start ≠ end → hold one frame then jump back (period 5)
        await pg.evaluate("ktApply({ ...KT, op: 'loop', n: 2, cont: false, all: false })"); await pg.wait_for_timeout(900)
        ka = await pg.evaluate(KEYS + "(A)")
        print('loop2', ka)
        if ka != [[0, 0], [2, 30], [4, 60], [5, 0], [7, 30], [9, 60]]: errs.append('loop ×2 keys wrong: %s' % ka)
        await back('loop2')
        # 🪜 stagger 2 frames: second layer starts 2 frames later
        await pg.evaluate("KT.skip = {}; ktApply({ ...KT, op: 'stagger', d: 2 })"); await pg.wait_for_timeout(900)
        ka = await pg.evaluate(KEYS + "(A)"); kb = await pg.evaluate(KEYS + "(B)")
        print('stagger', ka, kb)
        if ka != [[0, 0], [2, 30], [4, 60]]: errs.append('first layer should stay: %s' % ka)
        if [k[0] for k in kb] != [k[0] + 2 for k in kb0]: errs.append('second layer should be 2 frames late: %s' % kb)
        await back('stagger')
        # clash: squeeze to 1 frame → two keys on one frame, later one kept + toast
        await pg.evaluate("ktApply({ ...KT, op: 'stretch', nl: 1, all: false })"); await pg.wait_for_timeout(900)
        ka = await pg.evaluate(KEYS + "(A)"); t = await pg.evaluate("[...document.querySelectorAll('.toast,#toast')].map(e => e.textContent).join(' ')")
        print('clash', ka, t)
        if ka[:2] != [[0, 0], [1, 60]]: errs.append('clash should keep the later key: %s' % ka)
        if 'trùng' not in t: errs.append('clash should toast: %s' % t)
        await back('clash')
        # drag the orange grip in the strip
        await pg.click('#lgKt'); await pg.wait_for_timeout(500)
        await pg.click('[data-ktop="stretch"]'); await pg.wait_for_timeout(200)
        g = await pg.evaluate("""(() => { const cv = $('#ktStrip'), r = cv.getBoundingClientRect(); const gr = ktDrawStrip(cv, A, KT), pl = ktPlans(A, KT).plans[0]; gr.shift = pl.shift; return [r.left + gr.x, r.top + r.height / 2, gr.cw, gr.L + gr.shift]; })()""")
        await pg.mouse.move(g[0], g[1]); await pg.mouse.down(); await pg.mouse.move(g[0] - g[2] * 2, g[1], steps=6); await pg.mouse.up()
        nl = await pg.evaluate("KT.nl")
        print('drag nl', nl)
        if nl != g[3] - 2: errs.append('dragging the grip 2 cells left should shorten by 2: %s / %s' % (nl, g[3]))
        await pg.keyboard.press('Escape')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
