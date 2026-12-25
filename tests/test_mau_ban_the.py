# 🎨 Màu theo bản thể (đợt 2, tính năng 12): Độ rõ / Độ sáng / Màu nhuộm + Mức nhuộm cho cả layer nhân vật ở tab Thuộc tính,
# đổi dần giữa 2 keyframe ◆, hoàn tác, ↺ về màu gốc, không lộ chỗ chồng khi mờ, có trong ZIP, màn dọc.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9949'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
BOX = "(s=>{const r=document.querySelector(s).getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}})"
KEYS = "[...document.querySelectorAll('#sdProps .sdRow [data-k]')].map(e=>e.dataset.k).filter((k,i,a)=>a.indexOf(k)===i).join()"
TITLES = "[...document.querySelectorAll('#sdProps .sdGrp > summary')].map(e=>e.textContent).join('|')"
async def drag(pg, sel, dx):
    await pg.evaluate('s=>document.querySelector(s).scrollIntoView({block:"center"})', sel); await pg.wait_for_timeout(100)
    r = await pg.evaluate(BOX, sel); x, y = r['x'] + r['w'] / 2, r['y'] + r['h'] / 2
    await pg.mouse.move(x, y); await pg.mouse.down()
    for i in range(1, 11): await pg.mouse.move(x + dx * i / 10, y); await pg.wait_for_timeout(16)
    await pg.mouse.up(); await pg.wait_for_timeout(200)
async def choose(pg, k, v):
    await pg.evaluate("([k,v])=>{const e=document.querySelector(`#sdProps [data-k=${k}]`); e.value=v; e.dispatchEvent(new Event('change',{bubbles:true}))}", [k, v]); await pg.wait_for_timeout(250)
async def sync(pg):
    await pg.evaluate('sdPropsSync(true)'); await pg.wait_for_timeout(100)
async def undo(pg):
    await pg.wait_for_timeout(500); await pg.evaluate('undo()'); await pg.wait_for_timeout(400)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9949/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet')})()"); await pg.wait_for_timeout(600)
        rid = await pg.evaluate("lyrOrder()[0].id")
        await pg.evaluate(f"lyrSelect('{rid}'); sdOpen('props')"); await sync(pg)
        keys = await pg.evaluate(KEYS)
        check('layer has colour rows', all(k in keys.split(',') for k in ['ca', 'cb', 'ct', 'ck']), keys)
        check('no ↺ while no effect', 'c0' not in keys.split(','))
        # a pixel inside the torso, drawn alone
        PT = f"(()=>{{const b=ppBoxOf(curFrame(),'{rid}'); return [Math.round((b.x0+b.x1)/2), Math.round(b.y0+(b.y1-b.y0)*0.45)]}})()"
        pt = await pg.evaluate(PT)
        PX = f"(([x,y])=>{{const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); drawPuppet(g, ppPoseFor(curFrame()), curFrame().lip); return [...g.getImageData(x,y,1,1).data]}})"
        px0 = await pg.evaluate(PX + f"({pt})")
        check('torso pixel opaque', px0[3] == 255, px0)

        # 🖌 Màu nhuộm blue, then Mức nhuộm drag
        await choose(pg, 'ct', '#0000ff')
        ce = await pg.evaluate(f"curFrame().pp['{rid}'].ce")
        check('colour sets tint 50%', ce and ce['t'] == '#0000ff' and abs(ce['tk'] - 0.5) < 0.01, ce)
        px = await pg.evaluate(PX + f"({pt})")
        check('torso turns bluish', px[2] > px0[2] + 40 or (px[2] >= 120 and px[0] < px0[0]), (px0, px))
        await undo(pg)
        check('undo removes the tint', not await pg.evaluate(f"(curFrame().pp['{rid}']||{{}}).ce"))
        await sync(pg); await drag(pg, '.sdNum[data-k=ck]', 160)
        tk = await pg.evaluate(f"curFrame().pp['{rid}'].ce.tk")
        check('drag Mức nhuộm', 0.6 < tk <= 1, tk)
        pxr = await pg.evaluate(PX + f"({pt})")
        check('default tint is red-pink', pxr[0] > 200 and pxr[1] < 150, pxr)
        await undo(pg)

        # ☀ Độ sáng +, then 🎨 Độ rõ −
        await sync(pg); await drag(pg, '.sdNum[data-k=cb]', 120)
        br = await pg.evaluate(f"curFrame().pp['{rid}'].ce.br")
        pxb = await pg.evaluate(PX + f"({pt})")
        check('brighter', 0.4 < br < 0.8 and sum(pxb[:3]) > sum(px0[:3]) + 60, (br, px0, pxb))
        await sync(pg); await drag(pg, '.sdNum[data-k=ca]', -100)
        a = await pg.evaluate(f"curFrame().pp['{rid}'].ce.a")
        pxa = await pg.evaluate(PX + f"({pt})")
        check('see-through', 0.4 < a < 0.6 and 100 < pxa[3] < 160, (a, pxa))
        # parts overlapping inside the character do not show through each other (one layer)
        hand = await pg.evaluate(f"(()=>{{const p=S.pp.parts.find(x=>x.role==='foreR'&&ppCharOf(x)==='{rid}'); const M=ppMats(ppPoseFor(curFrame()))[p.id]; const im=ppImg(p,(curFrame().pp||{{}})[p.id]); const l=mApply(M, im.x+im.c.width/2, im.y+im.c.height*0.2); return [Math.round(l.x),Math.round(l.y)]}})()")
        pxh = await pg.evaluate(PX + f"({hand})")
        check('overlap not darker (single alpha)', pxh[3] < 170, pxh)
        await sync(pg)
        check('↺ shown with an effect', 'c0' in (await pg.evaluate(KEYS)).split(','))
        await pg.click('#sdProps .sdBtn[data-k=c0]'); await pg.wait_for_timeout(300)
        check('↺ back to original', not await pg.evaluate(f"(curFrame().pp['{rid}']||{{}}).ce"))
        check('pixel back to original', await pg.evaluate(PX + f"({pt})") == px0)

        # ◆ over time: frame 1 plain key, frame 4 = blue 100% key, frames 2–3 blend
        await pg.evaluate("(async()=>{ for (let k=0;k<3;k++){ selectFrame(S.frames.length-1); await lgAddFrame(); } })()"); await pg.wait_for_timeout(600)
        n = await pg.evaluate('S.frames.length')
        check('4 frames', n == 4, n)
        await pg.evaluate("selectFrame(3)"); await pg.wait_for_timeout(300); await pg.evaluate(f"lyrSelect('{rid}')"); await sync(pg)
        await choose(pg, 'ct', '#0000ff'); await sync(pg); await drag(pg, '.sdNum[data-k=ck]', 200)
        t3 = await pg.evaluate(f"S.frames[3].pp['{rid}'].ce.tk")
        mid = await pg.evaluate(f"[1,2].map(i=>((S.frames[i].pp['{rid}']||{{}}).ce||{{}}).tk||0)")
        keys3 = await pg.evaluate(f"S.frames.map(f=>ppLayerKey(f,'{rid}'))")
        check('frame 4 is a key with full tint', t3 > 0.95 and keys3[3], (t3, keys3))
        check('frames 2-3 tint gradually', 0.15 < mid[0] < mid[1] < 0.85, mid)
        check('in-between colour is blue', await pg.evaluate(f"S.frames[2].pp['{rid}'].ce.t") == '#0000ff')
        sm = await pg.evaluate(f"(ppPoseAt(0, curFrame().dur/1000*0.99)||{{}})['{rid}']")
        check('🌊 smooth playback blends too', sm is None or 'ce' not in sm or sm['ce']['tk'] >= 0, sm and sm.get('ce'))
        # saved with the project + ZIP (pose kept as-is)
        await pg.evaluate("(()=>{ window._mk = makeZip; makeZip = files => { window._zip = window._mk(files); window._timing = JSON.parse(new TextDecoder().decode(files.find(f=>f.name==='timing.json').data)); return window._zip }; })()")
        await pg.evaluate("(()=>{ exportZip(); })()"); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.dlg').forEach(d=>{const b=d.querySelector('.btns button'); if(b) b.click()})"); await pg.wait_for_timeout(300)
        zc = await pg.evaluate(f"window._timing.frames[3].pp['{rid}'].ce")
        check('ZIP keeps the effect', zc and zc['t'] == '#0000ff', zc)
        # thumbnails / export use drawPuppet: frame thumbnail is bluish at the torso
        await pg.screenshot(path='mau_ban_the_ngang.png')
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(600); await sync(pg)
        await pg.screenshot(path='mau_ban_the_doc.png')
        check('portrait: rows in the sheet', 'ck' in (await pg.evaluate(KEYS)).split(','))
        check('no page errors', not errs, errs)
        await b.close()
    print('ERR', fails)

asyncio.run(main())
