import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9887'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)   # never leave the server behind when the test crashes (a later run would test a stale build)
time.sleep(1)
# 👕 Bộ đồ + 😀 Bộ biểu cảm: save the pictures of several pieces as a named set, one tap shows them together
# (face = this frame, outfit = from here on), one undo step, sets travel with the character through 🧍 Kho.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
PART = "S.pp.parts.find(p=>ppCharOf(p)===ppRoots()[0].id&&p.role==='%s')"
V = "((S.frames[%s].pp[" + PART + ".id]||{}).v||0)"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9887/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{for(let k=0;k<4;k++){const f=newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f);} buildStrip(); updateFrameUI(); setTool('puppet'); selectFrame(0); await kitAdd();})()"); await pg.wait_for_timeout(900)
        # the head gets 2 extra faces (red, green): new alts like ＋ Nhập hình
        await pg.evaluate("""(()=>{const h=%s; const mk=c=>{const k=makeCanvas(h.c.width,h.c.height),x=k.getContext('2d'); x.fillStyle=c; x.fillRect(0,0,k.width,k.height); return {c:k,dx:0,dy:0};}; h.alts=[...(h.alts||[]),mk('#ff0000'),mk('#00ff00')]; window._hv=h.alts.length-1; ppQ(S.frames[0],h.id).v=window._hv; ppSel=ppRoots()[0].id; openTab('pp','parts'); ppSyncBar(); scheduleSave();})()""" % (PART % 'head')); await pg.wait_for_timeout(900)
        ok(await pg.evaluate("document.getElementById('setRow').style.display==='none'"), 'no set row before any set (panel stays short)')
        await pg.click('#setSaveBtn'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='bo_do_luu.png')
        ok(await pg.evaluate("(()=>{const ov=document.querySelector('.ov:last-child'); const h=%s, t=%s; return ov.querySelector('[data-sk=face]').classList.contains('on') && ov.querySelector('[data-sp=\"'+h.id+'\"]').checked && !ov.querySelector('[data-sp=\"'+t.id+'\"]').checked})()" % (PART % 'head', PART % 'torso')), 'dialog: 😀 face picked, head ticked, shirt not')
        await pg.fill('#setName', 'Mặt đỏ'); await pg.click('.ov:last-child .btns >> text=💾 Lưu bộ'); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("(()=>{const s=ppRoots()[0].sets; const h=%s; return s.length===1 && s[0].k==='face' && s[0].name==='Mặt đỏ' && s[0].v[charRid(h)]===window._hv})()" % (PART % 'head')), 'face set saved with the red head')
        # outfit: shirt in its 3/4 picture
        await pg.evaluate("(()=>{const t=%s; ppQ(S.frames[0],t.id).v=1; const r=ppRoots()[0].id; setCapture(r,'Áo 3/4','outfit',[t.id]); ppQ(S.frames[0],t.id).v=0; delete ppQ(S.frames[0],%s.id).v; openTab('pp','pose'); ppSyncBar();})()" % (PART % 'torso', PART % 'head')); await pg.wait_for_timeout(900)
        ok(await pg.evaluate("document.getElementById('setRow').style.display!=='none' && document.querySelectorAll('#setRow [data-set]').length===2"), 'set row shows both sets in tab Tạo dáng')
        await pg.evaluate("selectFrame(1)"); await pg.wait_for_timeout(300)
        await pg.click('#setRow [data-set] >> text=Mặt đỏ'); await pg.wait_for_timeout(600)
        ok(await pg.evaluate(f"[1,2,3,4].every(i=>{V % ('i','head')}===window._hv) && {V % (0,'head')}===0"), '😀 face set = from this frame on (holds like a switch layer)')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate(f"[1,2,3,4].every(i=>{V % ('i','head')}===0)"), 'one undo removes it')
        # a later frame that already shows another face stops the run
        await pg.evaluate("(()=>{const h=%s; ppQ(S.frames[3],h.id).v=1; ppMarkKey(S.frames[3],h.id); ppRetween(); scheduleSave();})()" % (PART % 'head')); await pg.wait_for_timeout(700)
        await pg.click('#setRow [data-set] >> text=Mặt đỏ'); await pg.wait_for_timeout(600)
        ok(await pg.evaluate(f"{V % (1,'head')}===window._hv && {V % (2,'head')}===window._hv && {V % (3,'head')}===1 && {V % (4,'head')}!==window._hv"), 'stops where the face already changes')
        await pg.click('#setRow [data-set] >> text=Áo 3/4'); await pg.wait_for_timeout(600)
        ok(await pg.evaluate(f"{V % (0,'torso')}===0 && [1,2,3,4].every(i=>{V % ('i','torso')}===1)"), '👕 outfit = from this frame on')
        # multi-select wins: frames 3 and 4 only
        await pg.evaluate("(()=>{mselStart(); msel.add(S.frames[3].id); msel.add(S.frames[4].id);})()")
        await pg.evaluate("setApply(ppRoots()[0].id, ppRoots()[0].sets[0].id)"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate(f"{V % (3,'head')}===window._hv && {V % (4,'head')}===window._hv && {V % (0,'head')}===0"), '☑ multi-selected frames')
        await pg.evaluate("mselEnd()")
        # sets travel through 🧍 Kho: a new project gets the character, the set still fits its new piece ids
        await pg.evaluate("(async()=>{window._id=(await charLibStore(charParts(ppRoots()[0]),'Mạc Tiểu Bạch')).id;})()"); await pg.wait_for_timeout(600)
        await pg.evaluate("(async()=>{newProject(W,H); const f=newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f); buildStrip(); updateFrameUI(); setTool('puppet'); await charLibAdd(window._id);})()"); await pg.wait_for_timeout(1500)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("ppRoots()[0].sets && ppRoots()[0].sets.length===2"), 'sets came with the character')
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(200)
        await pg.evaluate("setApply(ppRoots()[0].id, ppRoots()[0].sets[0].id)"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate(f"{V % (0,'head')}===window._hv"), 'set works on the new piece ids')
        # ✎ manage: rename + delete
        await pg.evaluate("ppSyncBar()"); await pg.click('#setEdit'); await pg.wait_for_timeout(400)
        await pg.fill('[data-sn="0"]', 'Cười gian'); await pg.click('[data-sd="1"]'); await pg.click('.ov:last-child .btns >> text=✓ Xong'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("ppRoots()[0].sets.length===1 && ppRoots()[0].sets[0].name==='Cười gian'"), 'rename + delete')
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(900); await pg.reload(); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("ppRoots()[0].sets && ppRoots()[0].sets[0].name==='Cười gian'"), 'kept after reload')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
