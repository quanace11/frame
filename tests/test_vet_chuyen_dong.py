# 💨 Vệt chuyển động (đợt 6, tính năng 48): 3 kiểu vệt cho 1 mảnh / layer ở tab Thuộc tính, chỉ hiện khi đi nhanh so với frame trước,
# không qua đầu cảnh, có khi xuất (phát mượt), lưu qua ppPartMeta, hoàn tác.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9990'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
KEYS = "[...document.querySelectorAll('#sdProps .sdRow [data-k]')].map(e=>e.dataset.k).filter((k,i,a)=>a.indexOf(k)===i).join()"
async def choose(pg, k, v):
    await pg.evaluate("([k,v])=>{const e=document.querySelector(`#sdProps [data-k=${k}]`); e.value=v; e.dispatchEvent(new Event('change',{bubbles:true}))}", [k, v]); await pg.wait_for_timeout(300)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9990/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet'); addFrame(); selectFrame(0)})()"); await pg.wait_for_timeout(800)
        rid = await pg.evaluate("lyrOrder()[0].id")
        # frame 2: the character moved 260 px to the right (a keyframe of its own)
        await pg.evaluate(f"(()=>{{S.frames.forEach(f=>{{ if (f.lip && f.lip.off) {{ f.lip = {{...f.lip}}; delete f.lip.off; }} }}); const f=S.frames[1]; const q=ppQ(f,'{rid}'); q.dx=(q.dx||0)+260; ppLayerSetKey(f,'{rid}',true); S.frames[0].ppKey=true; ppLayerSetKey(S.frames[0],'{rid}',true); ppRetween(); f.ver++}})()")
        await pg.evaluate(f"lyrSelect('{rid}'); sdOpen('props'); sdPropsSync(true)"); await pg.wait_for_timeout(200)
        keys = (await pg.evaluate(KEYS)).split(',')
        check('layer has 💨 row', 'mt' in keys and 'mtl' not in keys, keys)
        # count opaque-ish pixels on the left of the character (where it came from) in frame 2
        CNT = f"((i)=>{{const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); const f=S.frames[i]; drawPuppet(g, f.pp, f.lip); const pose=f.lip&&f.lip.mv?ppApplyMv(f.pp,f.lip.mv):f.pp, M=ppMats(pose); const bx=nbBoxOf(pose,M); const d=g.getImageData(0,0,W,H).data; let n=0; for(let y=Math.max(0,Math.round(bx.y0));y<Math.min(H,bx.y1);y+=2) for(let x=Math.max(0,Math.round(bx.x0-240));x<bx.x0-4;x+=2) if(d[(y*W+x)*4+3]>8) n++; return n}})"
        await pg.evaluate(f"void (window.nbBoxOf=(pose,M)=>{{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const p of lyrParts('{rid}')){{ const im=ppImg(p,pose[p.id]); for(const [x,y] of [[im.x,im.y],[im.x+im.c.width,im.y+im.c.height],[im.x,im.y+im.c.height],[im.x+im.c.width,im.y]]){{const l=mApply(M[p.id],x,y); x0=Math.min(x0,l.x); y0=Math.min(y0,l.y); x1=Math.max(x1,l.x); y1=Math.max(y1,l.y);}} }} return {{x0,y0,x1,y1}}}})")
        n0 = await pg.evaluate(CNT + "(1)")
        res = {}
        for k in ['ghost', 'blur', 'lines']:
            await choose(pg, 'mt', k)
            res[k] = await pg.evaluate(CNT + "(1)")
        check('each kind draws behind the motion', n0 < 20 and all(v > n0 + 200 for v in res.values()), (n0, res))
        check('frame 1 (no frame before) has no trail', await pg.evaluate(CNT + "(0)") < 20)
        mt = await pg.evaluate(f"ppPart('{rid}').mt")
        check('stored on the part', mt and mt['k'] == 'lines' and mt['L'] == 1, mt)
        check('saved via ppPartMeta', await pg.evaluate(f"ppPartMeta(ppPart('{rid}')).mt.k") == 'lines')
        keys = (await pg.evaluate(KEYS)).split(',')
        check('length + when rows', 'mtl' in keys and 'mta' in keys, keys)
        # slow move: no trail unless "always"
        await pg.evaluate(f"(()=>{{const f=S.frames[1]; f.pp['{rid}'].dx -= 245; f.ver++; ppRetween()}})()")
        await choose(pg, 'mt', 'ghost'); await pg.evaluate(f"mtSet(ppPart('{rid}'), x=>{{x.L=3}})")
        TOT = "(()=>{const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); const f=S.frames[1]; drawPuppet(g, f.pp, f.lip); const d=g.getImageData(0,0,W,H).data; let n=0; for(let i=3;i<d.length;i+=8) if(d[i]>8) n++; return n})()"
        await pg.evaluate(f"(()=>{{const p=ppPart('{rid}'), o=p.mt; p.mt=null; window._t0={TOT}; p.mt=o}})()")
        slow = await pg.evaluate(TOT + "-_t0")
        await pg.click('#sdProps [data-k=mta]'); await pg.wait_for_timeout(300)
        always = await pg.evaluate(TOT + "-_t0")
        check('slow: none, "always": shows', slow < 20 and always > slow, (slow, always))
        await pg.click('#sdProps [data-k=mta]'); await pg.wait_for_timeout(300); await choose(pg, 'mt', 'lines'); await pg.evaluate(f"mtSet(ppPart('{rid}'), x=>{{x.L=1}})")
        await pg.evaluate(f"(()=>{{const f=S.frames[1]; f.pp['{rid}'].dx += 245; f.ver++; ppRetween()}})()")
        # scene start: no trail across a cut
        await pg.evaluate("S.frames[1].scene='Cảnh 2'"); cut = await pg.evaluate(CNT + "(1)"); await pg.evaluate("delete S.frames[1].scene")
        check('no trail across a scene cut', cut < 20, cut)
        # export / smooth play path
        ex = await pg.evaluate(f"(()=>{{const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); ppLiveOver(1, 0.01)(g); const pose=S.frames[1].pp, M=ppMats(pose), bx=nbBoxOf(pose,M); const d=g.getImageData(0,0,W,H).data; let n=0; for(let y=Math.round(bx.y0);y<bx.y1;y+=2) for(let x=Math.max(0,Math.round(bx.x0-240));x<bx.x0-4;x+=2) if(d[(y*W+x)*4+3]>8) n++; return n}})()")
        check('trail in export frame', ex > 200, ex)
        # length 200% makes it longer
        l1 = res['lines']
        await pg.wait_for_timeout(700)
        await pg.evaluate(f"mtSet(ppPart('{rid}'), x=>{{x.L=2}})"); await pg.wait_for_timeout(200)
        l2 = await pg.evaluate(CNT + "(1)")
        check('longer with Độ dài', l2 > l1, (l1, l2))
        # a single part (forearm) can have its own trail
        fid = await pg.evaluate(f"S.pp.parts.find(x=>x.role==='foreR'&&ppCharOf(x)==='{rid}').id")
        await pg.evaluate(f"ppSel='{fid}'; ppDrag='rotate'; sdPropsSync(true)"); await pg.wait_for_timeout(200)
        check('part group has 💨 row', 'mt' in (await pg.evaluate(KEYS)).split(','))
        # undo of a change
        await pg.wait_for_timeout(500); await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        check('undo restores length', await pg.evaluate(f"ppPart('{rid}').mt.L") == 1)
        await pg.evaluate("selectFrame(1); requestRender()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(OUT, 'vet_chuyen_dong.png'))
        print('ERR', errs)
        await b.close()
        if errs: fails.append('page errors')
asyncio.run(main())
if fails: print('FAILED', fails); sys.exit(1)
