import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9808'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🧹 Gỡ hiệu ứng: list the effects of this frame / the ☑ selected frames / from here on / the whole film and take one kind
# or all of them off, as one undo step
COUNT = "S.frames.map(f => [!!(f.lip&&f.lip.jg), !!f.ghost, !!f.cam].map(Number).join(''))"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9808/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("kitAdd()"); await pg.wait_for_timeout(500)
        for _ in range(4): await pg.evaluate("dupFrame()"); await pg.wait_for_timeout(150)
        await pg.evaluate("selectFrame(0); setTool('puppet')"); await pg.wait_for_timeout(300)
        # 🫨 on every frame, 👻 on every frame, 🎥 on frame 1
        await pg.evaluate("""(()=>{ const t=S.pp.parts.find(q=>q.role==='torso');
            jgApply({p:t.id, x:t.ox+t.c.width/2, y:t.oy+t.c.height*0.3, rx:30, ry:20}, {k:'pulse', a:0.5, s:3, o:0, fade:false, from:0, to:4});
            if (playing) stopPlay(); S.frames.forEach(f => f.ghost = {n:3}); S.frames[0].cam = {z:1.5, x:0, y:0}; scheduleSave(); })()""")
        await pg.wait_for_timeout(600); await pg.evaluate("if (playing) stopPlay()")
        c0 = await pg.evaluate(COUNT); print('start', c0)
        if c0 != ['111', '110', '110', '110', '110']: errs.append('setup wrong %s' % c0)
        # frame 2: the Ghép panel button → dialog, scope "Frame này", 🗑 Gỡ 🫨 only
        await pg.evaluate("selectFrame(1)"); await pg.wait_for_timeout(300)
        await pg.click('#fxcBtn'); await pg.wait_for_timeout(300)
        rows = await pg.evaluate("[...document.querySelectorAll('#fxcBody [data-fxc]')].map(b=>b.dataset.fxc)")
        print('rows on frame 2', rows)
        if rows != ['jg', 'ghost', '*']: errs.append('frame 2 should list 🫨 + 👻 only: %s' % rows)
        await pg.screenshot(path='go_hieu_ung.png')
        await pg.click('#fxcBody [data-fxc="jg"]'); await pg.wait_for_timeout(400)
        c1 = await pg.evaluate(COUNT); print('after removing 🫨 on frame 2', c1)
        if c1 != ['111', '010', '110', '110', '110']: errs.append('🫨 should go from frame 2 only: %s' % c1)
        await pg.click('.dlg .btns >> text=Xong'); await pg.wait_for_timeout(200)
        # ☑ frames 3 + 4 selected → the dialog starts on them; 🧹 Gỡ hết
        await pg.evaluate("msel.clear(); msel.add(S.frames[2].id); msel.add(S.frames[3].id); mselOn=true; mselSync()")
        await pg.click('#fxcBtn'); await pg.wait_for_timeout(300)
        on = await pg.evaluate("document.querySelector('#fxcBody [data-fxcs].on').dataset.fxcs")
        if on != 'sel': errs.append('with frames selected the scope should start on them: %s' % on)
        await pg.click('#fxcBody [data-fxc="*"]'); await pg.wait_for_timeout(400)
        c2 = await pg.evaluate(COUNT); print('after 🧹 Gỡ hết on frames 3-4', c2)
        if c2 != ['111', '010', '000', '000', '110']: errs.append('Gỡ hết on the selection wrong: %s' % c2)
        # "Cả phim" → 🎥 only
        await pg.click('#fxcBody [data-fxcs="all"]'); await pg.wait_for_timeout(200)
        await pg.click('#fxcBody [data-fxc="cam"]'); await pg.wait_for_timeout(400)
        c3 = await pg.evaluate(COUNT); print('after removing 🎥 everywhere', c3)
        if c3 != ['110', '010', '000', '000', '110']: errs.append('camera everywhere wrong: %s' % c3)
        await pg.click('.dlg .btns >> text=Xong'); await pg.wait_for_timeout(200)
        # each removal = one undo step
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        u1 = await pg.evaluate(COUNT)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        u2 = await pg.evaluate(COUNT)
        print('undo', u1, u2)
        if u1 != c2 or u2 != c1: errs.append('undo should step back one removal at a time: %s %s' % (u1, u2))
        # the Menu entry opens it too
        await pg.click('#menuBtn'); await pg.wait_for_timeout(200); await pg.click('[data-m="fxclear"]'); await pg.wait_for_timeout(300)
        if not await pg.evaluate("!!document.querySelector('#fxcBody')"): errs.append('Menu → 🧹 did not open the dialog')
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
