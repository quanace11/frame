# 🌫 Làm mờ nền (roadmap 50): f.bb key ở frame, mờ dần giữa 2 key theo thời gian, cache 1 lần, Thuộc tính + Nền ▾, undo, Gỡ hiệu ứng.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9992'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9992/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("""(async()=>{ addFrame(); addFrame(); addFrame(); await selectFrame(0);
          S.frames.forEach(f=>f.dur=100); const bg=bgOf(S.frames[0]); await ensureLoaded(bg);
          const x=bg.canvas.getContext('2d'); for(let i=0;i<W;i+=24){ x.fillStyle=(i/24)%2?'#000':'#fff'; x.fillRect(i,0,12,H);} bg.ver++; requestRender(); })()""")
        await pg.wait_for_timeout(400)
        check('all frames share the striped background', await pg.evaluate("new Set(S.frames.map(f=>f.bgId)).size===1"))
        # sharpness = mean |difference| between neighbour pixels across a row of the composed frame
        await pg.evaluate("""void (window.sharp = i => { const c=makeCanvas(W,H), x=c.getContext('2d'); drawFrameBase(x, S.frames[i], bgOf(S.frames[i]), true);
          const d=x.getImageData(0, H>>1, W, 1).data; let s=0; for(let k=4;k<d.length;k+=4) s+=(d[k]-d[k-4])**2; return s/(W-1); })""")
        s0 = await pg.evaluate("sharp(0)")
        await pg.evaluate("(async()=>{await selectFrame(0); bbSet(0)})()"); await pg.wait_for_timeout(500)
        await pg.evaluate("(async()=>{await selectFrame(3)})()"); await pg.wait_for_timeout(200)
        await pg.evaluate("bbSet(100)"); await pg.wait_for_timeout(600)
        lv = await pg.evaluate("S.frames.map((f,i)=>bbAt(i))")
        check('levels ramp 0 → 100 between the 2 keys', lv[0] == 0 and lv[3] == 100 and lv[0] < lv[1] < lv[2] < lv[3], lv)
        sh = await pg.evaluate("[0,1,2,3].map(sharp)")
        check('frame without blur stays sharp', abs(sh[0] - s0) < 0.01 * s0, (s0, sh))
        check('blur grows: sharpness falls', sh[0] > sh[1] > sh[2] > sh[3] and sh[3] < sh[0] * 0.2, sh)
        mean = await pg.evaluate("(()=>{const c=makeCanvas(W,H), x=c.getContext('2d'); drawFrameBase(x,S.frames[3],bgOf(S.frames[3]),true); const d=x.getImageData(W>>2,H>>1,W>>1,1).data; let s=0; for(let k=0;k<d.length;k+=4) s+=d[k]; return s/(d.length/4);})()")
        check('blurred stripes = middle grey (no darkening)', 100 < mean < 160, mean)
        check('blur cached: same canvas twice', await pg.evaluate("(()=>{const bg=bgOf(S.frames[3]); return bbImg(3,bg.canvas)===bbImg(3,bg.canvas) && bbImg(0,bg.canvas)===bg.canvas;})()"))
        check('play cache key changes with the level', await pg.evaluate("lookKey(0)!==lookKey(3) && lookKey(3).includes('z100')"))
        await pg.evaluate("bgOf(S.frames[3]).ver++")
        check('new picture → blurred again', await pg.evaluate("(()=>{const n=BB_CACHE.size; bbImg(3,bgOf(S.frames[3]).canvas); return BB_CACHE.size===n+1})()"))
        check('cache stays small', await pg.evaluate("BB_CACHE.size<=BB_MAX"))
        # copy frame keeps the key
        check('frameCopyOf keeps bb', await pg.evaluate("frameCopyOf(S.frames[3]).bb.v===100"))
        # undo
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo removes the last key', await pg.evaluate("!S.frames[3].bb && bbAt(3)===0"), await pg.evaluate("S.frames.map((f,i)=>bbAt(i))"))
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        check('redo puts it back', await pg.evaluate("bbAt(3)===100"))
        # props panel row
        await pg.evaluate("sdOpen('props')"); await pg.wait_for_timeout(400)
        check('Thuộc tính → Frame has 🌫 Mờ nền with ◆', await pg.evaluate("!!document.querySelector('#lyrPanel .sdKey.on[data-k=\"bb\"]')"))
        await pg.evaluate("document.querySelector('#lyrPanel .sdKey[data-k=\"bb\"]').click()"); await pg.wait_for_timeout(500)
        check('◆ again = key removed', await pg.evaluate("!S.frames[3].bb"))
        # Nền ▾ slider
        await pg.evaluate("$('#bgMenuBtn').click()"); await pg.wait_for_timeout(300)
        check('Nền ▾ has the slider', await pg.evaluate("!!$('#bbRange')"))
        await pg.evaluate("(()=>{const r=$('#bbRange'); r.value=60; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change'));})()"); await pg.wait_for_timeout(500)
        check('slider sets a key', await pg.evaluate("S.frames[3].bb && S.frames[3].bb.v===60 && $('#bbKeyBtn').textContent==='◆'"))
        await pg.screenshot(path=os.path.join(OUT, 'mo_nen.png'))
        await pg.keyboard.press('Escape')
        # 🧹 Gỡ hiệu ứng knows it
        check('Gỡ hiệu ứng lists 🌫', await pg.evaluate("FXC_KINDS.some(k=>k[0]==='bb')"))
        # saved
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(800)
        rec = await pg.evaluate("(async()=>{const r=await idbGet('project:'+curProjId); return r.frames.map(f=>f.bb&&f.bb.v);})()")
        check('saved in the project', rec[0] == 0 and rec[3] == 60, rec)
        print('ERR', errs)
        await b.close()
        if errs: fails.append('page errors')
asyncio.run(main())
if fails: print('FAILED', fails); sys.exit(1)
