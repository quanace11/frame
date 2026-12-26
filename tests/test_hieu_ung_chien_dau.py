# ⚔ Hiệu ứng chiến đấu (Võ Lâm C1): nhóm Võ thuật trong Kho hình (hình động), đặt 1 hiệu ứng thì
# thêm frame, rung màn hình + chớp trắng + tiếng động, và 1 lần hoàn tác gỡ hết.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9909'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
KEYS = "[...document.querySelectorAll('#sdProps .sdRow [data-k]')].map(e=>e.dataset.k).filter((k,i,a)=>a.indexOf(k)===i).join()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9909/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        check('category registered', await pg.evaluate("!!(ANIM_CATS.martial && ASSET_CATS.martial.anim && Object.keys(ASSET_CATS.martial.items).length >= 8)"))
        # every item draws something on every frame of its loop (or blinks on purpose) without errors
        ink = await pg.evaluate("""(()=>{const out={}; for (const k in ASSET_CATS.martial.items){ const n=assetAnimN('martial',k); let s=0; for(let t=0;t<n;t++){ const c=assetRender('martial',k,0.5,{...assetOpt,t}); const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let a=0; for(let i=3;i<d.length;i+=16) if(d[i]>20) a++; if(a>0) s++; } out[k]=[s,n]; } return out;})()""")
        check('items draw', all(v[0] >= v[1] - 2 and v[0] > 0 for v in ink.values()), ink)
        check('in Kho list', await pg.evaluate("(async()=>{const L=await libList('asset'); return L.some(x=>/Chưởng/.test(x.name))})()"))
        await pg.evaluate("histRebase()")
        n0 = await pg.evaluate("S.frames.length")
        sf0 = await pg.evaluate("(S.audio&&S.audio.sfx||[]).length")
        await pg.evaluate("assetOpt.loops=1; assetOpt.sound=true; assetToFrameAnim('martial','palm')"); await pg.wait_for_timeout(300)
        check('floating anim', await pg.evaluate("!!(floating && floating.anim && floating.anim.key==='palm')"))
        await pg.evaluate("commitFloating()"); await pg.wait_for_timeout(1500)
        n1 = await pg.evaluate("S.frames.length")
        check('frames added', n1 == n0 + 6, (n0, n1))
        sh = await pg.evaluate("S.frames.map(f=>f.shake||0)")
        fl = await pg.evaluate("S.frames.map(f=>!!f.flash)")
        check('shake from hit frame', sh[:4] == [0, 0, 0, 0] and sh[4:7] == [30, 18, 9], sh)
        check('flash at hit', fl[4] and not fl[3] and not fl[5], fl)
        check('sound added', await pg.evaluate("(S.audio&&S.audio.sfx||[]).some(x=>x.kind==='boom')"))
        await pg.wait_for_timeout(600)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(1200)
        check('undo removes frames', await pg.evaluate("S.frames.length") == n0)
        check('undo removes shake', await pg.evaluate("S.frames.every(f=>!f.shake && !f.flash)"))
        await pg.evaluate("redo()"); await pg.wait_for_timeout(1200)
        check('redo brings back', await pg.evaluate("S.frames.length") == n1 and (await pg.evaluate("S.frames[4].shake")) == 30)
        check('no page errors', not errs, errs)
        await b.close()
asyncio.run(main())
print('ERR', fails)
