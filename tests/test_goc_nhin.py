import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9889'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🔄 Góc nhìn: layers of one character grouped as views (front, 3/4…); one tap switches view from this frame on:
# same feet, same height, same arm/leg screen angles; a missing mirror view = the other side flipped; one undo step;
# views stay after reload, never travel into 🧍 Kho.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
A = "ppRoots()[0]"; B = "ppRoots()[1]"
ON = "(!ppOffAt(S.frames[%s],%s.id))"
ARM = "(vwMeasure(S.frames[%s],%s.id).abs.armR)"
FEET = "vwBox(S.frames[%s],%s.id)"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9889/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{for(let k=0;k<4;k++){const f=newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f);} buildStrip(); updateFrameUI(); setTool('puppet'); selectFrame(0); await kitAdd(); await kitAdd({...kitOpt, body:'#2050d0'});})()"); await pg.wait_for_timeout(1200)
        # B = the "3/4" view: half size, somewhere else; A raises its right arm on frame 2
        await pg.evaluate("""(()=>{const b=%s; for(const f of S.frames){const q=ppQ(f,b.id); q.sx=0.5; q.sy=0.5; q.dx=300;} const a=%s, arm=S.pp.parts.find(p=>ppCharOf(p)===a.id&&p.role==='armR'); const f=S.frames[2]; f.ppKey=true; ppQ(f,arm.id).r=-70; ppSel=a.id; openTab('pp','parts'); ppSyncBar(); scheduleSave();})()""" % (B, A)); await pg.wait_for_timeout(700)
        ok(await pg.evaluate("document.getElementById('vwRow').style.display==='none'"), 'no view row before views are set (panel stays short)')
        await pg.click('#vwSetBtn'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='goc_nhin_dat.png')
        await pg.click('.ov:last-child >> text=＋ Tạo nhóm góc'); await pg.wait_for_selector('#vwManagerRows')
        ok(await pg.evaluate(f"{A}.vw && {A}.vw.k==='front' && {A}.vw.mirror===false && !{B}.vw"), 'group starts with one view, mirroring off until allowed')
        await pg.click('[data-vk=q34R] [data-vwa=add]'); await pg.wait_for_selector('#vwPick')
        await pg.click('[data-vwp="%s"]' % await pg.evaluate(B + '.id')); await pg.wait_for_selector('#vwManagerRows')
        ok(await pg.evaluate("document.querySelector('[data-vw-status=q34L]').textContent.includes('Còn thiếu')"), 'mirrored view is not offered before the user allows it')
        await pg.check('#vwMirrorEnabled'); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("document.querySelector('[data-vw-status=q34L]').textContent.includes('lật')"), 'allowed: 315° uses the flipped 45° view')
        await pg.screenshot(path='goc_nhin_bang.png')
        await pg.click('.ov:last-child .btns >> text=Xong'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate(f"{A}.vw && {B}.vw && {A}.vw.g==={B}.vw.g && {A}.vw.k==='front' && {B}.vw.k==='q34R'"), 'group saved: front + 3/4')
        ok(await pg.evaluate(f"[0,1,2,3,4].every(i=>{ON % ('i',A)} && !{ON % ('i',B)})"), 'one view per frame: the 3/4 layer is hidden where the front shows')
        await pg.evaluate("openTab('pp','pose'); selectFrame(1); ppSyncBar()"); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("[...document.querySelectorAll('#vwRow [data-vw]')].map(b=>b.dataset.vw).join()==='front,q34R,q34L'"), 'row: front, 3/4 left (mirror), 3/4 right')
        f2 = await pg.evaluate(f"(()=>{{const b={FEET % (2,A)}; return [b.x,b.y,b.h,{ARM % (2,A)}];}})()")
        f1 = await pg.evaluate(f"(()=>{{const b={FEET % (1,A)}; return [b.x,b.y,b.h];}})()")
        await pg.click('#vwRow [data-vw=q34R]'); await pg.wait_for_timeout(700)
        ok(await pg.evaluate(f"{ON % (0,A)} && !{ON % (0,B)} && [1,2,3,4].every(i=>!{ON % ('i',A)} && {ON % ('i',B)})"), 'from frame 2 on the 3/4 view shows, the front one is hidden')
        g1 = await pg.evaluate(f"(()=>{{const b={FEET % (1,B)}; return [b.x,b.y,b.h];}})()")
        ok(all(abs(g1[i]-f1[i]) < 2 for i in range(3)), 'same feet + same height on the first frame %r %r' % (f1, g1))
        g2 = await pg.evaluate(f"(()=>{{const b={FEET % (2,B)}; return [b.x,b.y,b.h,{ARM % (2,B)}];}})()")
        ok(abs(g2[3]-f2[3]) < 0.02 and abs(g2[0]-f2[0]) < 3 and abs(g2[1]-f2[1]) < 3, 'raised arm keeps its screen angle, feet stay %r %r' % (f2, g2))
        ok(await pg.evaluate("ppSel===%s.id && document.querySelector('#vwRow [data-vw=q34R]').classList.contains('on')" % B), 'the new view is selected, its chip is lit')
        await pg.screenshot(path='goc_nhin_doi.png')
        # mirror: 3/4 left = the 3/4 layer flipped, from frame 4 on
        await pg.evaluate("selectFrame(3); ppSyncBar()"); await pg.wait_for_timeout(300)
        await pg.evaluate("(()=>{const b=%s, arm=S.pp.parts.find(p=>ppCharOf(p)===b.id&&p.role==='armR'), f=S.frames[3]; ppLayerSetKey(f,b.id,true); ppQ(f,arm.id).r=(ppQ(f,arm.id).r||0)-50; ppRetween();})()" % B)
        a3 = await pg.evaluate(ARM % (3,B))
        await pg.click('#vwRow [data-vw=q34L]'); await pg.wait_for_timeout(700)
        # hình lật ngang: tay phải của nhân vật giờ là mảnh vẽ tay kia, nên góc giơ nằm ở mảnh đó
        ok(abs(await pg.evaluate((ARM % (3,B)).replace('armR','armL')) - a3) < 0.02, 'flipped view: the same body arm keeps its screen angle')
        ok(await pg.evaluate(f"!(S.frames[2].pp[{B}.id]||{{}}).fl && S.frames[3].pp[{B}.id].fl && S.frames[4].pp[{B}.id].fl && {ON % (3,B)}"), '◀ 3/4 = the same layer flipped, from frame 4 on')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate(f"!(S.frames[3].pp[{B}.id]||{{}}).fl"), 'one undo removes the flip')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate(f"[0,1,2,3,4].every(i=>{ON % ('i',A)} && !{ON % ('i',B)})"), 'second undo = front view everywhere again')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate(f"[1,2,3,4].every(i=>{ON % ('i',B)})"), 'redo')
        # ☑ multi-select: only the chosen frames go back to the front view
        await pg.evaluate("(()=>{mselStart(); msel.add(S.frames[4].id);})()")
        await pg.evaluate(f"vwSwitch('front', {B}.id)"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate(f"{ON % (4,A)} && !{ON % (4,B)} && {ON % (3,B)}"), '☑ multi-selected frame only')
        await pg.evaluate("mselEnd()")
        # reload keeps the group; 🧍 Kho never takes the view link
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(900)
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate(f"{A}.vw && {B}.vw && {A}.vw.g==={B}.vw.g"), 'views kept after reload')
        ok(await pg.evaluate(f"(async()=>{{const e=await charLibStore(charParts({B}),'Tiểu Bạch 3/4'); const r=await idbGet('char:'+e.id); return r.parts.every(q=>!q.vw);}})()"), 'kho record has no view link')
        # an old project (no vw) opens, row stays hidden
        await pg.evaluate("(async()=>{const id=curProjId, p=await idbGet('project:'+id); for(const q of p.pp.parts) delete q.vw; await idbPut('project:'+id,p);})()"); await pg.wait_for_timeout(300)
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate(f"!!S.pp && !{A}.vw && (setTool('puppet'), ppSel={A}.id, ppSyncBar(), document.getElementById('vwRow').style.display==='none')"), 'old project without views opens')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
