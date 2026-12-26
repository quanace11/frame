import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9988'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
def ok(c, m):
    print(('OK  ' if c else 'FAIL'), m)
    if not c: sys.exit(1)
RECT = "(sel=>{const r=document.querySelector(sel).getBoundingClientRect();return [r.left,r.right]})"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':1366,'height':1024})
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9988/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        rail0 = await pg.evaluate(RECT + "('#rail')"); st0 = await pg.evaluate(RECT + "('#stage')")
        ok(rail0[0] < st0[0], 'mặc định: công cụ bên trái')
        # open through Menu → Cài đặt
        await pg.click('#menuBtn'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('.mnSet').open=true"); await pg.click('#sMe'); await pg.wait_for_timeout(400)
        ok(await pg.locator('[data-pzh]').count() == 2, 'hộp 🖐 Cá nhân hoá mở từ Cài đặt')
        await pg.click('[data-pzh="l"]'); await pg.wait_for_timeout(300)
        rail = await pg.evaluate(RECT + "('#rail')"); st = await pg.evaluate(RECT + "('#stage')")
        ok(await pg.evaluate("document.body.classList.contains('lefty')") and rail[0] >= st[1] - 1, f'tay trái: công cụ sang phải {rail} {st}')
        await pg.click('[data-pzt="light"]'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("getComputedStyle(document.body).getPropertyValue('--panel').trim()") == '#ffffff', 'giao diện sáng đổi biến màu')
        # pressure curve
        await pg.click('[data-pzc="2"]'); await pg.wait_for_timeout(100)
        hard = await pg.evaluate("pzPress(0.5)")
        ok(hard < 0.4, f'Cứng: ấn vừa ra lực nhỏ ({hard:.2f})')
        doc = await pg.evaluate("(()=>{const v=$('#view'),r=v.getBoundingClientRect();return toDoc({pointerType:'pen',pressure:0.5,clientX:r.left+50,clientY:r.top+50},r).p})()")
        ok(abs(doc - hard) < 1e-6, 'bút vẽ dùng đường cong (toDoc)')
        await pg.click('[data-pzc="0"]'); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("pzPress(0.3)") > 0.45, 'Mềm: ấn nhẹ cũng đậm')
        # drag a handle on the curve editor
        before = await pg.evaluate("PZ.pc.slice()")
        bx = await pg.evaluate("(()=>{const r=$('#pzCurve').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        hx = bx[0] + 14 + before[0] * (bx[2] - 28); hy = bx[1] + bx[3] - 14 - before[1] * (bx[3] - 28)
        await pg.mouse.move(hx, hy); await pg.mouse.down(); await pg.mouse.move(hx + 60, hy + 60, steps=5); await pg.mouse.up()
        after = await pg.evaluate("PZ.pc.slice()")
        ok(after[0] > before[0] + 0.1 and after[1] < before[1] - 0.1, f'kéo chấm cam đổi đường cong {before[:2]} → {after[:2]}')
        # test pad draws
        pb = await pg.evaluate("(()=>{const r=$('#pzPad').getBoundingClientRect();return [r.left,r.top]})()")
        await pg.mouse.move(pb[0] + 20, pb[1] + 40); await pg.mouse.down(); await pg.mouse.move(pb[0] + 160, pb[1] + 80, steps=8); await pg.mouse.up()
        drawn = await pg.evaluate("(()=>{const c=$('#pzPad'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n})()")
        ok(drawn > 100, 'vùng vẽ thử có nét')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # remembered after reload
        await pg.reload(); await pg.wait_for_timeout(1200)
        st = await pg.evaluate("[document.body.classList.contains('lefty'), document.body.classList.contains('light'), PZ.pc.join(',') === %r]" % ','.join(str(x) for x in after))
        ok(st[0] and st[1], f'nhớ sau khi mở lại {st}')
        # 'Theo máy' follows prefers-color-scheme
        await pg.evaluate("pzSet('theme','auto')")
        await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(200)
        ok(not await pg.evaluate("document.body.classList.contains('light')"), 'Theo máy: máy tối → tối')
        await pg.emulate_media(color_scheme='light'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("document.body.classList.contains('light')"), 'Theo máy: máy sáng → sáng')
        # portrait still lays out with tools on the right
        await pg.set_viewport_size({'width':820,'height':1180}); await pg.wait_for_timeout(400)
        rail = await pg.evaluate(RECT + "('#rail')"); st = await pg.evaluate(RECT + "('#stage')")
        ok(rail[0] >= st[1] - 1, 'màn dọc: công cụ vẫn bên phải')
        await pg.evaluate("pzSet('hand','r'); pzSet('theme','dark')"); await pg.wait_for_timeout(200)
        rail = await pg.evaluate(RECT + "('#rail')"); st = await pg.evaluate(RECT + "('#stage')")
        ok(rail[0] < st[0], 'về tay phải: công cụ bên trái')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
