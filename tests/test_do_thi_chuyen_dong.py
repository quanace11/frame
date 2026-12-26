import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9892'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📈 Tự chỉnh tốc độ: f.ppEase / f.ppE may be a curve {c:[x1,y1,x2,y2]}; old names keep their meaning; the sheet edits
# the segment live, ✓ = one undo step, Huỷ = back; "Dùng cho mọi keyframe đã chọn"; kept after reload.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
R = "ppRoots()[0]"
DX = "(i=>(S.frames[i].pp[ppRoots()[0].id]||{}).dx||0)"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':1024,'height':1366}, has_touch=True)
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9892/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        # the math: old names unchanged, alias, bezier solver
        r = await pg.evaluate("""(()=>{const ts=[0,.1,.25,.5,.7,.9,1]; const same=(a,b)=>ts.every(t=>Math.abs(a(t)-b(t))<1e-9);
          const lin=easeFn({c:[1/3,1/3,2/3,2/3]}), io=easeFn({c:[.42,0,.58,1]}), flat=easeFn({c:[0,1,1,0]}), ov=easeFn({c:[.34,1.56,.64,1]});
          let mono=true, prev=-1; for(let k=0;k<=100;k++){const v=io(k/100); if(v<prev-1e-9) mono=false; prev=v;}
          return [same(easeFn('inout'),EASE.inout)&&same(easeFn('out'),EASE.out)&&same(easeFn('bounce'),EASE.bounce)&&same(easeFn(undefined),EASE.inout),
            same(easeFn('over'),EASE.back), ts.every(t=>Math.abs(lin(t)-t)<1e-3), Math.abs(io(.5)-.5)<1e-4 && mono,
            Number.isFinite(flat(.5)) && Math.abs(flat(.5)-.5)<1e-3 && flat(0)===0 && flat(1)===1, Math.max(...ts.map(ov))>1.05];})()""")
        ok(r[0], 'old ease names give exactly the same numbers'); ok(r[1], "'over' = 'back' (vượt rồi lùi)")
        ok(r[2], 'straight bezier = even speed'); ok(r[3], 'S-curve bezier: middle at 50 %, never goes back')
        ok(r[4], 'flat-tangent curve solved (Newton falls back to bisection)'); ok(r[5], 'overshoot curve goes past 100 %')
        # a character with keyframes at frames 1 and 7, 5 auto frames between
        await pg.evaluate("""(async()=>{setTool('puppet'); await kitAdd(); const f0=curFrame(); const add=[]; for(let i=0;i<6;i++) add.push(frameCopyOf(f0)); await insertFrames(1,add);
          for(let i=1;i<6;i++) S.frames[i].ppKey=false; S.frames[6].ppKey=true; ppQ(S.frames[6],ppRoots()[0].id).dx=(ppQ(f0,ppRoots()[0].id).dx||0)+300;
          ppRetween(); selectFrame(3); ppSel=ppRoots()[0].id; openTab('pp','pose'); ppSyncBar(); render();})()""")
        await pg.wait_for_timeout(500)
        d0 = await pg.evaluate(f"{DX}(0)")
        ok(abs(await pg.evaluate(f"{DX}(3)") - d0 - 150) < 0.5, 'old project: inout middle frame halfway, as before')
        await pg.click('#ecOpen'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='do_thi_chuyen_dong.png')
        ok(await pg.evaluate("document.querySelectorAll('#ecWrap [data-ec]').length===6"), 'sheet opens with 6 big presets')
        ok(await pg.evaluate("[...document.querySelectorAll('#ecWrap .ecH')].every(h=>h.getBoundingClientRect().width>=40)"), 'handles ≥ 40 px')
        ok(await pg.evaluate("[...document.querySelectorAll('#ecWrap .ecP')].every(h=>h.getBoundingClientRect().height>=44)"), 'preset buttons ≥ 44 px tall')
        await pg.click('#ecWrap [data-ec=out]'); await pg.wait_for_timeout(200)
        ok(abs(await pg.evaluate(f"{DX}(3)") - d0 - 300*0.75) < 0.5, 'preset Chậm dần changes the character live')
        # drag the first handle to the top-left: fast start
        box = await pg.evaluate("(()=>{const h=document.querySelector('#ecWrap .ecH[data-h=\"0\"]').getBoundingClientRect(), c=document.querySelector('#ecCv').getBoundingClientRect(); return [h.x+h.width/2,h.y+h.height/2,c.x,c.y,c.width,c.height]})()")
        await pg.evaluate("""([x0,y0,x1,y1])=>{const h=document.querySelector('#ecWrap .ecH[data-h="0"]'); const mk=(t,x,y)=>new PointerEvent(t,{pointerId:5,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true});
          h.dispatchEvent(mk('pointerdown',x0,y0)); for(let k=1;k<=8;k++) h.dispatchEvent(mk('pointermove',x0+(x1-x0)*k/8,y0+(y1-y0)*k/8)); h.dispatchEvent(mk('pointerup',x1,y1));}""",
            [box[0], box[1], box[2]+22+0.05*(box[4]-44), box[3]+22+(1.45-1.2)/1.9*(box[5]-44)])
        await pg.wait_for_timeout(300)
        c = await pg.evaluate("S.frames[0].ppEase")
        ok(isinstance(c, dict) and abs(c['c'][0]-0.05) < 0.03 and abs(c['c'][1]-1.2) < 0.05, 'dragging a handle makes a curve {c:[…]}')
        d3 = await pg.evaluate(f"{DX}(3)") - d0
        ok(d3 > 300*0.75, 'the character follows the curve while dragging (fast start)')
        n0 = await pg.evaluate("undoStack.length")
        await pg.click('#ecOk'); await pg.wait_for_timeout(900)
        ok(await pg.evaluate("!document.getElementById('ecWrap')"), '✓ Xong closes the sheet')
        ok(await pg.evaluate("undoStack.length") == n0 + 1, '✓ Xong = exactly one undo step')
        ok(await pg.evaluate("document.getElementById('ppEase').value==='curve'"), 'ease picker shows 📈 Tự chỉnh')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("S.frames[0].ppEase==null||S.frames[0].ppEase==='inout'") and abs(await pg.evaluate(f"{DX}(3)") - d0 - 150) < 0.5, 'undo: back to the old ease and poses')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        ok(abs(await pg.evaluate(f"{DX}(3)") - d0 - d3) < 0.5, 'redo: curve again')
        # Huỷ puts everything back
        await pg.click('#ecOpen'); await pg.wait_for_timeout(300); await pg.click('#ecWrap [data-ec=linear]'); await pg.wait_for_timeout(200)
        ok(abs(await pg.evaluate(f"{DX}(3)") - d0 - 150) < 0.5, 'Đều previewed')
        await pg.click('#ecCancel'); await pg.wait_for_timeout(300)
        ok(abs(await pg.evaluate(f"{DX}(3)") - d0 - d3) < 0.5 and await pg.evaluate("undoStack.length") == n0 + 1, 'Huỷ: curve kept, no undo step')
        # several keyframes at once (☑ chọn nhiều)
        await pg.evaluate("""(async()=>{const f=S.frames[6]; const add=[]; for(let i=0;i<4;i++) add.push(frameCopyOf(f)); await insertFrames(7,add); for(let i=7;i<10;i++) S.frames[i].ppKey=false; S.frames[10].ppKey=true; ppQ(S.frames[10],ppRoots()[0].id).dx=(ppQ(f,ppRoots()[0].id).dx||0)-200; ppRetween();
           msel.clear(); msel.add(S.frames[0].id); msel.add(S.frames[6].id); selectFrame(2); ppSyncBar();})()""")
        await pg.wait_for_timeout(400)
        await pg.click('#ecOpen'); await pg.wait_for_timeout(300); await pg.click('#ecWrap [data-ec=bounce]'); await pg.click('#ecAll'); await pg.wait_for_timeout(200); await pg.click('#ecOk'); await pg.wait_for_timeout(700)
        ok(await pg.evaluate("S.frames[0].ppEase==='bounce' && S.frames[6].ppEase==='bounce'"), 'Dùng cho mọi keyframe đã chọn: both keyframes get Nảy')
        await pg.evaluate("msel.clear(); undo()"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("S.frames[6].ppEase!=='bounce' && typeof S.frames[0].ppEase==='object'"), '…and one undo takes both back')
        # landscape: the layer timeline button opens it too
        await pg.set_viewport_size({'width':1366,'height':1024}); await pg.wait_for_timeout(300)
        await pg.evaluate("S.lgOpen=true; lgSync(true); selectFrame(3)"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.getElementById('lgEcOpen').click()"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("!!document.getElementById('ecWrap')"), '📈 on Dòng layer opens the sheet')
        await pg.screenshot(path='do_thi_chuyen_dong_ngang.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("!document.getElementById('ecWrap')"), 'Esc closes')
        # kept after reload
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(1200); await pg.reload()
        try: await pg.wait_for_function("window.S && S.frames && S.frames[0] && S.frames[0].ppEase && Array.isArray(S.frames[0].ppEase.c)", timeout=10000)
        except Exception: pass
        await pg.wait_for_timeout(500)
        ok(await pg.evaluate("S.frames[0].ppEase && Array.isArray(S.frames[0].ppEase.c)"), 'curve kept after reload')
        ok(abs(await pg.evaluate(f"{DX}(3)") - await pg.evaluate(f"{DX}(0)") - d3) < 0.5, 'same in-between pose after reload (playback = export = thumbnails)')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
