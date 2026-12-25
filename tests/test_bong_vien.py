# 🌑 Bóng dưới chân + ⬜ Viền quanh nhân vật (đợt 5, tính năng 47): bật ở tab Thuộc tính → Layer, áp cho cả cảnh,
# bóng nhỏ + nhạt khi nhảy lên, kéo vạch đất ⇕, viền làm dày hình bóng, hoàn tác, 🧹 Gỡ hiệu ứng, có khi xuất.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9989'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
KEYS = "[...document.querySelectorAll('#sdProps .sdRow [data-k]')].map(e=>e.dataset.k).filter((k,i,a)=>a.indexOf(k)===i).join()"
async def sync(pg):
    await pg.evaluate('sdPropsSync(true)'); await pg.wait_for_timeout(100)
async def click(pg, k):
    await pg.click(f'#sdProps [data-k={k}]'); await pg.wait_for_timeout(500)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9989/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet'); addFrame(); addFrame(); selectFrame(0)})()"); await pg.wait_for_timeout(800)
        await pg.evaluate("S.frames.forEach(f=>{ if (f.lip && f.lip.off) { f.lip = {...f.lip}; delete f.lip.off; } }); requestRender()")
        rid = await pg.evaluate("lyrOrder()[0].id")
        await pg.evaluate(f"lyrSelect('{rid}'); sdOpen('props')"); await sync(pg)
        keys = (await pg.evaluate(KEYS)).split(',')
        check('rows present', 'nbs' in keys and 'nbl' in keys and 'nbo' not in keys, keys)
        BOX = f"(()=>{{const pose=ppPoseFor(curFrame()), M=ppMats(pose); return nbBox(lyrParts('{rid}').map(p=>p.id), pose, M)}})()"
        bx = await pg.evaluate(BOX)
        # pixel under the feet (shadow) drawn alone
        PX = "(([x,y])=>{const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); drawPuppet(g, ppPoseFor(curFrame()), curFrame().lip); return [...g.getImageData(x,y,1,1).data]})"
        sx = round(bx['x1'] * 0.5 + bx['x0'] * 0.5 + (bx['x1'] - bx['x0']) * 0.25); sy = round(bx['y1']) + 3
        a0 = (await pg.evaluate(PX + f"([{sx},{sy}])"))[3]
        await click(pg, 'nbs')
        n = await pg.evaluate(f"S.frames.map(f=>!!(f.lip&&f.lip.nb&&f.lip.nb['{rid}']&&f.lip.nb['{rid}'].sd))")
        check('shadow on for every frame of the scene', all(n) and len(n) == 3, n)
        gy = await pg.evaluate(f"curFrame().lip.nb['{rid}'].sd.gy")
        check('ground line at the feet', abs(gy - bx['y1']) <= 1, (gy, bx['y1']))
        a1 = (await pg.evaluate(PX + f"([{sx},{sy}])"))[3]
        check('shadow pixel below the feet', a0 == 0 and a1 > 15, (a0, a1))
        # jump up: shadow smaller / fainter
        await pg.evaluate(f"(()=>{{const q=ppQ(curFrame(),'{rid}'); q.dy=(q.dy||0)-300; curFrame().ver++}})()")
        a2 = (await pg.evaluate(PX + f"([{sx},{sy}])"))[3]
        cx = round((bx['x0'] + bx['x1']) / 2)
        ac = (await pg.evaluate(PX + f"([{cx},{sy}])"))[3]
        check('shadow fades + shrinks when jumping', a2 < a1 and ac > 0, (a1, a2, ac))
        await pg.evaluate(f"(()=>{{const q=ppQ(curFrame(),'{rid}'); q.dy=(q.dy||0)+300; curFrame().ver++}})()")
        await sync(pg)
        keys = (await pg.evaluate(KEYS)).split(',')
        check('Đậm/Rộng rows after on', 'nbo' in keys and 'nbw' in keys, keys)
        # undo
        await pg.wait_for_timeout(400); await pg.evaluate('undo()'); await pg.wait_for_timeout(400)
        check('undo turns it off', not await pg.evaluate(f"S.frames.some(f=>f.lip&&f.lip.nb)"))
        await pg.evaluate('redo()'); await pg.wait_for_timeout(400)
        check('redo back', await pg.evaluate(f"S.frames.every(f=>f.lip&&f.lip.nb&&f.lip.nb['{rid}'])"))
        # ⇕ drag the ground line on canvas (box mode)
        await pg.evaluate("ppDrag='box'; requestRender()"); await pg.wait_for_timeout(200)
        g = await pg.evaluate("nbGround(curFrame())")
        scr = await pg.evaluate(f"(()=>{{const m=viewMat(), r=$('#view').getBoundingClientRect(); return [r.left+(m[0]*{g['xb']}+m[2]*{g['gy']}+m[4])/DPR, r.top+(m[1]*{g['xb']}+m[3]*{g['gy']}+m[5])/DPR]}})()")
        await pg.mouse.move(scr[0], scr[1]); await pg.mouse.down()
        for i in range(1, 9): await pg.mouse.move(scr[0], scr[1] + 5 * i); await pg.wait_for_timeout(16)
        await pg.mouse.up(); await pg.wait_for_timeout(500)
        gy2 = await pg.evaluate(f"S.frames.map(f=>f.lip.nb['{rid}'].sd.gy)")
        check('drag ground moves it down for the scene', all(v > gy + 10 for v in gy2) and len(set(gy2)) == 1, (gy, gy2))
        moved = await pg.evaluate(f"(()=>{{const q=(curFrame().pp||{{}})['{rid}']||{{}}; return q.dy||0}})()")
        check('character did not move', abs(moved) < 0.5, moved)
        # ⬜ outline
        await sync(pg); await click(pg, 'nbl')
        ol = await pg.evaluate(f"curFrame().lip.nb['{rid}'].ol")
        check('outline on, white 8px', ol and ol['c'] == '#ffffff' and ol['w'] == 8, ol)
        # pixel just left of the character's widest point: white
        PXR = f"(()=>{{const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); drawPuppet(g, ppPoseFor(curFrame()), curFrame().lip); const d=g.getImageData(0,0,W,H).data; const y=Math.round({bx['y0']}+({bx['y1']}-{bx['y0']})*0.3); let x0=-1; for(let x=0;x<W;x++){{ if(d[(y*W+x)*4+3]>200){{x0=x;break}} }} return [x0, [...d.slice((y*W+x0)*4,(y*W+x0)*4+4)], [...d.slice((y*W+x0+12)*4,(y*W+x0+12)*4+4)]]}})()"
        r = await pg.evaluate(PXR)
        check('outline white at the edge', r[0] >= 0 and min(r[1][:3]) > 240, r)
        await sync(pg)
        await pg.evaluate("(()=>{const e=document.querySelector('#sdProps [data-k=nbc]'); e.value='#ff0000'; e.dispatchEvent(new Event('change',{bubbles:true})); e.dispatchEvent(new Event('input',{bubbles:true}))})()"); await pg.wait_for_timeout(500)
        c = await pg.evaluate(f"S.frames.map(f=>f.lip.nb['{rid}'].ol.c)")
        check('colour → red for scene', all(x == '#ff0000' for x in c), c)
        r = await pg.evaluate(PXR)
        check('edge red', r[1][0] > 200 and r[1][1] < 60, r)
        # cache: drawing twice is the same
        n1 = await pg.evaluate("NB_CACHE.size"); await pg.evaluate(PXR); n2 = await pg.evaluate("NB_CACHE.size")
        check('cached by pose', n1 == n2 and n1 > 0, (n1, n2))
        # export draw path (drawFrameFx) has it
        exp = await pg.evaluate(f"(()=>{{const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); ppLiveOver(0, 0)(g); const d=g.getImageData(0,0,W,H).data; let red=0; for(let i=0;i<d.length;i+=4) if(d[i]>220&&d[i+1]<40&&d[i+2]<40) red++; return red}})()")
        check('outline in export frame', exp > 500, exp)
        # copy frame keeps it
        await pg.evaluate("(async()=>{const s=curFrame(); await ensureLoaded(s); const f=frameCopyOf(s); insertFrames(1,[f])})()"); await pg.wait_for_timeout(500)
        check('frame copy keeps', await pg.evaluate(f"!!S.frames[1].lip.nb['{rid}'].ol"))
        # 🧹 Gỡ hiệu ứng knows it
        has = await pg.evaluate("FXC_KINDS.some(k=>k[0]==='nb' && k[2](S.frames[0]))")
        check('fx-clear lists it', has)
        # props off
        await sync(pg); await click(pg, 'nbl'); await sync(pg); await click(pg, 'nbs')
        check('both off → lip.nb gone', not await pg.evaluate("S.frames.some(f=>f.lip&&f.lip.nb)"))
        # portrait
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(500)
        await pg.evaluate("sdOpen('props')"); await sync(pg)
        check('portrait rows', 'nbs' in (await pg.evaluate(KEYS)).split(','))
        await pg.screenshot(path=os.path.join(OUT, 'bong_vien.png'))
        print('ERR', errs)
        await b.close()
        if errs: fails.append('page errors')
asyncio.run(main())
if fails: print('FAILED', fails); sys.exit(1)
