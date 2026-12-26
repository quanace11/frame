# 🖌 Khoanh để tô + Miết màu + Làm mờ (roadmap 58): 3 loại bút mới trong Loại bút; khoanh = tô kín vào lớp Màu,
# miết = kéo màu theo bút, làm mờ = viền mềm ra; mỗi nét = 1 bước undo có bytes.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, math
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9997'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
PEN='''async ([pts])=>{const v=document.getElementById('view');const r=v.getBoundingClientRect();
  const mk=(ty,x,y,p)=>new PointerEvent(ty,{pointerId:7,pointerType:'pen',clientX:r.left+x,clientY:r.top+y,pressure:p,buttons:1,bubbles:true,cancelable:true});
  v.dispatchEvent(mk('pointerdown',pts[0][0],pts[0][1],0.7)); for(let i=1;i<pts.length;i++){v.dispatchEvent(mk('pointermove',pts[i][0],pts[i][1],0.7)); await new Promise(r=>setTimeout(r,4));}
  v.dispatchEvent(mk('pointerup',pts.at(-1)[0],pts.at(-1)[1],0));}'''
D2S = "(([x,y])=>{const m=viewMat();return [(m[0]*x+m[2]*y+m[4])/DPR,(m[1]*x+m[3]*y+m[5])/DPR]})"
PX = "(([k,x,y])=>{const f=curFrame(); const c=k==='col'?f.col:f.canvas; if(!c) return [0,0,0,0]; return [...c.getContext('2d').getImageData(x,y,1,1).data]})"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9997/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        async def s(x, y): return await pg.evaluate(D2S, [x, y])
        async def drag(pts): await pg.evaluate(PEN, [[await s(x, y) for x, y in pts]]); await pg.wait_for_timeout(250)
        # brush list shows the 3 new types
        await pg.evaluate("setTool('brush')"); await pg.click('#brushBtn'); await pg.wait_for_timeout(300)
        cards = await pg.evaluate("[...document.querySelectorAll('.pop [data-b]')].map(b=>b.dataset.b)")
        check('brush list has Khoanh / Miết / Làm mờ', all(k in cards for k in ['lfill', 'smudge', 'blur']), cards)
        await pg.click('.pop [data-b="lfill"]'); await pg.wait_for_timeout(200)
        check('picking sets the brush + name', await pg.evaluate("S.brush") == 'lfill' and 'Khoanh' in await pg.text_content('#brushName'))
        await pg.mouse.click(5, 500); await pg.wait_for_timeout(200)
        # ① lasso fill: loop around (540, 900) → colour layer filled inside, line layer untouched
        await pg.evaluate("setColor('#e03030'); S.brushOp={...S.brushOp,'x:lfill':1}")
        n0 = await pg.evaluate("undoStack.length")
        loop = [(540 + 180 * math.cos(t / 30 * 2 * math.pi), 900 + 140 * math.sin(t / 30 * 2 * math.pi)) for t in range(31)]
        await drag(loop)
        inside = await pg.evaluate(PX, ['col', 540, 900]); outside = await pg.evaluate(PX, ['col', 540, 1100]); line = await pg.evaluate(PX, ['line', 540, 900])
        check('loop filled in the Màu layer', inside[0] > 200 and inside[1] < 80 and inside[3] > 250, inside)
        check('outside the loop stays empty', outside[3] == 0, outside)
        check('lines layer untouched', line[3] == 0, line)
        check('1 undo step with bytes', await pg.evaluate("undoStack.length") == n0 + 1 and await pg.evaluate("undoStack[undoStack.length-1].bytes > 0"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo clears the fill', (await pg.evaluate(PX, ['col', 540, 900]))[3] == 0)
        # ② smudge: a red block on the line layer, drag from inside to the right → colour pulled into empty space
        await pg.evaluate("(()=>{ const c=curFrame().canvas.getContext('2d'); c.fillStyle='#d02020'; c.fillRect(300,400,200,200); curFrame().ver++; S.layer='char'; S.brush='smudge'; S.size=40; S.brushOp={...S.brushOp,'x:smudge':0.8}; requestRender(); })()")
        before = await pg.evaluate(PX, ['line', 560, 500])
        n0 = await pg.evaluate("undoStack.length")
        await drag([(420 + k * 6, 500) for k in range(40)])
        after = await pg.evaluate(PX, ['line', 560, 500])
        check('smudge drags colour outside the block', before[3] == 0 and after[3] > 40 and after[0] > after[2], [before, after])
        check('smudge = 1 undo step', await pg.evaluate("undoStack.length") == n0 + 1)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo restores (smudge)', (await pg.evaluate(PX, ['line', 560, 500]))[3] == 0)
        # ③ blur: black/white hard edge → grey in between after blurring along the edge
        await pg.evaluate("(()=>{ const c=curFrame().canvas.getContext('2d'); c.fillStyle='#ffffff'; c.fillRect(300,1300,400,200); c.fillStyle='#000000'; c.fillRect(300,1300,200,200); curFrame().ver++; S.brush='blur'; S.size=50; S.brushOp={...S.brushOp,'x:blur':1}; requestRender(); })()")
        e0 = await pg.evaluate(PX, ['line', 497, 1400]); e1 = await pg.evaluate(PX, ['line', 503, 1400])
        for _ in range(3): await drag([(500, 1330 + k * 4) for k in range(36)])
        g0 = await pg.evaluate(PX, ['line', 497, 1400]); g1 = await pg.evaluate(PX, ['line', 503, 1400])
        check('blur softens the edge', e0[0] < 10 and e1[0] > 245 and 15 < g0[0] < 240 and 15 < g1[0] < 240, [e0, e1, g0, g1])
        far = await pg.evaluate(PX, ['line', 320, 1400])
        check('blur stays under the brush', far[0] < 5, far)
        # works on the Màu layer too
        await pg.evaluate("(()=>{ S.layer='col'; const f=curFrame(); const c=colOf(f,true).getContext('2d'); c.fillStyle='#2050e0'; c.fillRect(600,300,100,100); f.colVer++; S.brush='smudge'; requestRender(); })()")
        await drag([(650 + k * 6, 350) for k in range(30)])
        cp = await pg.evaluate(PX, ['col', 760, 350])
        check('smudge on the Màu layer', cp[3] > 30 and cp[2] > cp[0], cp)
        await b.close()
        print('fails', fails)
        print('ERR', errs)
asyncio.run(main())
