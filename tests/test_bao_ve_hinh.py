import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9890'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🛡 Bảo vệ hình: a protected piece (head) keeps its shape: no stretch from its own scale or a stretched body,
# limit in %, not bent by 🫠 (moved/turned rigidly), not painted over by ✎; one undo; travels into 🧍 Kho.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
ROOT_ = "ppRoots()[0]"
PART = "S.pp.parts.find(p=>ppCharOf(p)===ppRoots()[0].id&&p.role==='%s')"
SV = "ppPgSv(ppMats(ppPoseFor(curFrame()))[%s.id])"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9890/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{setTool('puppet'); await kitAdd();})()"); await pg.wait_for_timeout(900)
        H = PART % 'head'
        # the body stretched tall: unprotected head stretches with it
        await pg.evaluate(f"(()=>{{const q=ppQ(curFrame(),{ROOT_}.id); q.sy=1.6; window._hp=mApply(ppMats(ppPoseFor(curFrame()))[{H}.id],{H}.px,{H}.py); ppSel={ROOT_}.id; openTab('pp','parts'); ppSyncBar(); render();}})()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate(SV % H) > 1.5, 'unprotected: head stretches with the body')
        await pg.click('#pgBtn'); await pg.wait_for_timeout(500)
        await pg.click('.ov:last-child [data-pgq=face]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='bao_ve_hinh.png')
        await pg.click('.ov:last-child .btns >> text=✓ Lưu'); await pg.wait_for_timeout(700)
        ok(await pg.evaluate(f"(()=>{{const h={H}, t={PART % 'torso'}; return h.pg && h.pg.k===0 && h.pg.w && h.pg.d && !(t.pg)}})()"), '🛡 face preset: head 0%, not bent, not painted; body free')
        ok(await pg.evaluate(f"Math.abs({SV % H}-1)<1e-3"), 'protected head stays round on a stretched body')
        ok(await pg.evaluate(f"(()=>{{const a=mApply(ppMats(ppPoseFor(curFrame()))[{H}.id],{H}.px,{H}.py); return Math.hypot(a.x-window._hp.x,a.y-window._hp.y)<0.5}})()"), 'its neck joint stays where it was')
        ok(await pg.evaluate("document.getElementById('pgBtn').classList.contains('on')"), 'button lit when the character has protection')
        # 10 %: own scale 2× is held at 1.1×
        await pg.evaluate(f"(()=>{{pgApply([[{H}.id,0.1,true,true]]); const q=ppQ(curFrame(),{ROOT_}.id); delete q.sy; ppQ(curFrame(),{H}.id).sx=2;}})()"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate(f"(()=>{{const m=ppMats(ppPoseFor(curFrame()))[{H}.id]; return Math.abs(Math.hypot(m[0],m[1])-1.1)<1e-3}})()"), '10 %: head 2× wide is held at 1.1×')
        # root protected: even growth is free, the ratio is held
        await pg.evaluate(f"(()=>{{delete ppQ(curFrame(),{H}.id).sx; pgApply([[{ROOT_}.id,0,false,false]]); const q=ppQ(curFrame(),{ROOT_}.id); q.sx=2; q.sy=1;}})()"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate(f"(()=>{{const m=ppMats(ppPoseFor(curFrame()))[{ROOT_}.id]; return Math.abs(Math.hypot(m[0],m[1])-Math.SQRT2)<1e-3 && Math.abs(Math.hypot(m[2],m[3])-Math.SQRT2)<1e-3}})()"), 'protected root: size kept, no squash')
        # 🫠 rigid follow of a warp is a pure move + turn
        ok(await pg.evaluate(f"(()=>{{const R=ppPgRigidMat({H},ppMats(ppPoseFor(curFrame())),(x,y)=>({{x:2*x+5,y:1.5*y}})); return Math.abs(R[0]*R[3]-R[1]*R[2]-1)<1e-6}})()"), '🫠 protected head follows the warp without stretching')
        ok(await pg.evaluate("ppPgRigid(S.pp.parts.find(p=>p.parent && ppPart(p.parent).role==='head') || " + H + ")"), 'pieces on the head are rigid too')
        # a warped character still draws (rigid head path)
        await pg.evaluate(f"(()=>{{const f=curFrame(), r={ROOT_}; f.lip={{...(f.lip||{{}}),bw:{{[r.id]:{{p:[{{x:r.px,y:r.py-200,dx:60,dy:0}}],k:'still'}}}}}}; render();}})()"); await pg.wait_for_timeout(400)
        # ✎ cannot paint over it
        await pg.evaluate(f"(()=>{{ppSel={H}.id; ppPaint='brush'; window._c={H}.c; ppPaintStart({{x:{H}.px,y:{H}.py-30,p:0.5}},{{}},curFrame());}})()")
        ok(await pg.evaluate(f"(typeof action==='undefined'||!action||action.kind!=='pppaint') && {H}.c===window._c"), '✎ painting a protected piece is refused')
        await pg.evaluate("ppPaint=null")
        # undo the protection of the root, then all of it
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate(f"!{ROOT_}.pg"), 'undo removes the last change')
        # travels into 🧍 Kho
        ok(await pg.evaluate(f"(async()=>{{const e=await charLibStore(charParts({ROOT_}),'Đầu khoá'); const r=await idbGet('char:'+e.id); return r.parts.some(q=>q.role==='head'&&q.pg&&q.pg.w);}})()"), 'protection saved with the character in 🧍 Kho')
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(900); await pg.reload(); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate(f"!!{H}.pg"), 'kept after reload')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
