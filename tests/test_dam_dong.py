import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9905'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🏟 Đám đông (crowd.js): chọn 1 nhân vật có chuyển động → 🏟 → kéo vùng → hộp thoại → ✓ Xong
# = f.cw trên các frame từ frame này tới hết cảnh, vẽ nhiều người lệch nhịp trong vùng; 1 bước undo; lưu
fails = []
def check(name, ok, extra=''):
    print(('OK  ' if ok else 'FAIL') + ' ' + name, extra if not ok else '')
    if not ok: fails.append(name)
SCR = """(q => { const m = viewMat(), r = view.getBoundingClientRect(); return [r.left + (m[0]*q.x + m[2]*q.y + m[4]) / DPR, r.top + (m[1]*q.x + m[3]*q.y + m[5]) / DPR]; })"""
# count non-white pixels of frame i (drawFrameBase) inside a doc rect
INK = """((i, r) => { const c = makeCanvas(W, H), x = c.getContext('2d'), f = S.frames[i]; drawFrameBase(x, f, bgOf(f));
  const d = x.getImageData(r.x, r.y, r.w, r.h).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 235 || d[k+1] < 235 || d[k+2] < 235) n++; return n; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9905/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        # a simple figure as a layer, 4 frames where it bobs up and down
        await pg.evaluate("""(() => { const c = makeCanvas(W, H), x = c.getContext('2d'); x.fillStyle = '#3a7bd5'; x.fillRect(W * 0.45, H * 0.3, W * 0.1, H * 0.15);
          x.fillStyle = '#f0c090'; x.beginPath(); x.arc(W * 0.5, H * 0.26, W * 0.05, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#222'; x.stroke();
          window.__p = imgToLayer(c, null, 'Fan', { x: W * 0.5, y: H * 0.3 }); return 0; })()""")
        await pg.wait_for_timeout(700); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.evaluate("""(async () => { const p = await window.__p; window.R = p.id; ppSel = p.id;
          const s0 = curFrame(), add = []; for (let k = 1; k < 4; k++) { const f = frameCopyOf(s0); f.pp = JSON.parse(JSON.stringify(s0.pp || {})); f.pp[R] = { ...(f.pp[R] || {}), dy: (f.pp[R] && f.pp[R].dy || 0) - 30 * (k % 2) }; f.ppKey = true; add.push(f); }
          await insertFrames(1, add); S.cur = 0; selectFrame(0); ppSyncBar(); requestRender(); })()""")
        await pg.wait_for_timeout(600)
        n = await pg.evaluate("S.frames.length"); check('4 frames', n == 4, n)
        sig0 = await pg.evaluate("JSON.stringify(S.frames.map(f => f.cw || null)) + ppPart(R).lh")
        await pg.evaluate("$('#cwBtn').click()"); await pg.wait_for_timeout(300)
        check('🏟 starts picking', await pg.evaluate("!!CW.pick && CW.pick.rid === R && $('#cwBtn').classList.contains('on')"))
        RECT = {'x': 0.05, 'y': 0.62, 'w': 0.9, 'h': 0.3}
        a = await pg.evaluate(SCR + "({x: W * %f, y: H * %f})" % (RECT['x'], RECT['y']))
        z = await pg.evaluate(SCR + "({x: W * %f, y: H * %f})" % (RECT['x'] + RECT['w'], RECT['y'] + RECT['h']))
        await pg.mouse.move(*a); await pg.mouse.down(); await pg.mouse.move(*z, steps=10); await pg.mouse.up(); await pg.wait_for_timeout(600)
        check('dialog opens', await pg.evaluate("!!$('#cwPrev') && !CW.pick"))
        await pg.wait_for_timeout(400)
        prev = await pg.evaluate("(() => { const c = $('#cwPrev'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 60 || d[k+2] > 80) n++; return n; })()")
        check('live preview draws people', prev > 500, prev)
        await pg.evaluate("(() => { const r = document.querySelector('[data-cwk=\"per\"]'); r.value = 6; r.dispatchEvent(new Event('input')); })()")
        await pg.screenshot(path='dam_dong_hop.png')
        await pg.click('.dlg .btns >> text=✓ Xong'); await pg.wait_for_timeout(800)
        cw = await pg.evaluate("S.frames.map(f => f.cw ? f.cw.length : 0)")
        check('crowd on every frame of the scene', cw == [1, 1, 1, 1], cw)
        c0 = await pg.evaluate("S.frames[0].cw[0]")
        check('settings kept', c0['per'] == 6 and c0['rid'] == await pg.evaluate("R"), c0)
        check('template hidden', await pg.evaluate("ppPart(R).lh === 1"))
        r = await pg.evaluate("({x: Math.round(W * %f), y: Math.round(H * %f), w: Math.round(W * %f), h: Math.round(H * %f)})" % (RECT['x'], RECT['y'], RECT['w'], RECT['h']))
        ink = await pg.evaluate(INK + "(0, %s)" % str(r).replace("'", '"'))
        check('crowd drawn in the box', ink > r['w'] * r['h'] * 0.05, ink)
        ink2 = await pg.evaluate(INK + "(0, %s)" % str(r).replace("'", '"'))
        check('same picture twice (deterministic)', ink == ink2, (ink, ink2))
        top = await pg.evaluate(INK + "(0, {x: 0, y: 0, w: W, h: Math.round(H * 0.45)})")
        check('hidden template not drawn at its own place', top < 50, top)
        await pg.evaluate("selectFrame(1)"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='dam_dong.png')
        check('lookKey has the crowd', await pg.evaluate("lookKey(0).includes('cw')"))
        check('🧹 knows the crowd', await pg.evaluate("FXC_KINDS.some(k => k[0] === 'cw')"))
        # 🏟 again = edit the same crowd
        await pg.evaluate("$('#cwBtn').click()"); await pg.wait_for_timeout(400)
        check('🏟 again opens the editor', await pg.evaluate("!!$('#cwPrev') && !CW.pick"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # saved
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(900)
        rec = await pg.evaluate("(async () => { const r = await idbGet('project:' + curProjId); return r.frames.map(f => f.cw ? f.cw.length : 0); })()")
        check('saved in the project', rec == [1, 1, 1, 1], rec)
        # one undo removes it all
        await pg.evaluate("undo()"); await pg.wait_for_timeout(700)
        sig1 = await pg.evaluate("JSON.stringify(S.frames.map(f => f.cw || null)) + ppPart(R).lh")
        check('one undo restores', sig1 == sig0, (sig0, sig1))
        print('ERR', errs)
        await b.close()
        if errs: fails.append('page errors')
asyncio.run(main())
if fails: print('FAILED', fails); sys.exit(1)
