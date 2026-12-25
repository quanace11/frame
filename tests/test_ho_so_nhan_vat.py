import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9884'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)   # never leave the server behind when the test crashes (a later run would test a stale build)
time.sleep(1)
# 📋 Hồ sơ gốc nhân vật (Character Master): kho entries are hồ sơ with versions; characters in a project remember their hồ sơ,
# 🔄 update to a newer version keeps poses on every frame (1 undo step), ⧉ clone leaves the original alone, ↩ old version back,
# and a kho / project made before this feature (no v, vers, cm, cmp) still opens and works.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
HEADPX = "(()=>{const r=%s, h=S.pp.parts.find(p=>ppCharOf(p)===r&&p.role==='head'); const d=h.c.getContext('2d').getImageData(h.c.width>>1,h.c.height>>1,1,1).data; return d[0]===255&&d[1]===0&&d[2]===0;})()"
POSES = "JSON.stringify(S.frames.map(f=>Object.fromEntries(S.pp.parts.filter(p=>ppCharOf(p)===%s).map(p=>[p.id,f.pp[p.id]||null]))))"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9884/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        # --- an old kho entry (made before hồ sơ: no v / vers) still works
        await pg.evaluate("(async()=>{for(let k=0;k<2;k++){const f=newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f);} buildStrip(); updateFrameUI(); setTool('puppet'); await kitAdd();})()"); await pg.wait_for_timeout(800)
        await pg.evaluate("(async()=>{const r=ppRoots()[0]; const out=await charLibStore(charParts(r),'Cũ',{link:false}); const L=await charLib(); delete L[0].v; delete L[0].vers; await idbPut(CHAR_LIB_KEY,L); window._old=out.id;})()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("charLib().then(L=>L.length===1 && charVer(L[0])===1 && charVers(L[0]).length===1 && !ppRoots()[0].cm)"), 'old kho entry reads as v1, link:false leaves the project alone')
        await pg.evaluate("(async()=>{const L=await charLib(); const r=ppRoots()[0]; await charLibStore(charParts(r),'Cũ',{into:L[0].id, note:'lần 2'});})()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("(async()=>{const L=await charLib(), e=L[0]; return e.v===2 && e.vers.length===2 && e.vers[0].note==='lần 2' && !!(await idbGet('char:'+e.id+'@1')) && !!(await idbGet('char:'+e.id))})()"), 'old entry gets version 2, version 1 kept')
        # --- the real flow: a character saved as hồ sơ "Tiểu Bạch" is linked to it
        await pg.evaluate("(async()=>{const r=ppRoots()[0]; window._tb=(await charLibStore(charParts(r),'Tiểu Bạch')).id;})()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("(()=>{const r=ppRoots()[0]; return r.cm && r.cm.id===window._tb && r.cm.v===1 && charParts(r).every(q=>q.cmp===q.id)})()"), 'saved character is linked to its hồ sơ (cm, cmp)')
        # change the head picture (new canvas, like ✎ Vẽ lại mảnh) and save it as version 2 through the save dialog
        await pg.evaluate("(()=>{const r=ppRoots()[0].id, h=S.pp.parts.find(p=>ppCharOf(p)===r&&p.role==='head'); const c=makeCanvas(h.c.width,h.c.height), x=c.getContext('2d'); x.fillStyle='#ff0000'; x.fillRect(0,0,c.width,c.height); h.c=c; h.png=null; h.alpha=null; ppSel=h.id;})()")
        await pg.evaluate("charLibSave(); 0"); await pg.wait_for_timeout(500)
        ok(await pg.locator('.cmSaveMine').count() == 1, 'save dialog offers a new version of the hồ sơ')
        await pg.fill('#chNote', 'đầu đỏ'); await pg.click('.dlg .btns >> text=Phiên bản mới v2'); await pg.wait_for_timeout(700)
        ok(await pg.evaluate("(async()=>{const L=await charLib(), e=L.find(x=>x.id===window._tb); return L.length===2 && e.v===2 && e.vers[0].note==='đầu đỏ' && ppRoots()[0].cm.v===2})()"), 'version 2 saved, project character now on v2')
        # --- episode 50: a new project adds v1, poses it, then updates to v2: poses stay, head becomes the new one
        await pg.evaluate("(async()=>{newProject(W,H); for(let k=0;k<3;k++){const f=newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f);} S.cur=0; buildStrip(); updateFrameUI(); setTool('puppet'); ppSyncBar();})()"); await pg.wait_for_timeout(300)
        await pg.evaluate("charLibAdd(window._tb,1)"); await pg.wait_for_timeout(1200)
        R = "ppRoots()[0].id"
        ok(await pg.evaluate(f"(()=>{{const r=ppRoots()[0]; return r.cm.id===window._tb && r.cm.v===1 && !{HEADPX % R}}})()"), 'v1 added (head not red), linked as v1')
        ok(await pg.evaluate("charLib().then(L=>cmOutdated(L.find(x=>x.id===window._tb)))"), 'kho knows the project has an older version')
        await pg.evaluate("(()=>{const r=ppRoots()[0].id, a=S.pp.parts.find(p=>ppCharOf(p)===r&&p.role==='armL'); for(let i=0;i<4;i++){const q=ppQ(S.frames[i],a.id); q.r=10*i+5; ppQ(S.frames[i],r).dx=30*i;} ppSel=r; scheduleSave();})()"); await pg.wait_for_timeout(900)
        poses0 = await pg.evaluate(POSES % R); ids0 = await pg.evaluate("S.pp.parts.map(p=>p.id).join()")
        # through the UI: 🧍 Kho → 📋 → 🔄 Cập nhật lên v2
        await pg.evaluate("charLibDialog(); 0"); await pg.wait_for_timeout(600)
        ok(await pg.locator('.ch-item [data-a=upd]').count() == 1, 'kho shows 🔄 Cập nhật on the outdated hồ sơ')
        await pg.click('.ch-item[data-id=%s] [data-a=prof]' % (await pg.evaluate('window._tb'))); await pg.wait_for_timeout(600)
        await pg.screenshot(path='ho_so_nhan_vat.png')
        ok(await pg.locator('.cmVer').count() == 2 and await pg.locator('[data-up]').count() == 1, 'hồ sơ lists 2 versions and the update button')
        await pg.fill('#cmNote', 'Đệ tử ẩn sĩ, khoác lác'); await pg.fill('#cmVoice', 'nam trẻ, nói nhanh')
        await pg.click('[data-up]'); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("charLib().then(L=>{const e=L.find(x=>x.id===window._tb); return e.profNote==='Đệ tử ẩn sĩ, khoác lác' && e.voice==='nam trẻ, nói nhanh'})"), 'profile info saved')
        ok(await pg.evaluate(HEADPX % R), 'updated: head is the v2 picture')
        ok(await pg.evaluate(POSES % R) == poses0 and await pg.evaluate("S.pp.parts.map(p=>p.id).join()") == ids0, 'poses on every frame and piece ids kept')
        ok(await pg.evaluate("ppRoots()[0].cm.v===2 && !document.querySelector('.ov')"), 'now on v2, dialogs closed')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate(f"!{HEADPX % R} && ppRoots()[0].cm.v===1"), 'one undo brings v1 back')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate(f"{HEADPX % R} && ppRoots()[0].cm.v===2"), 'redo')
        # --- ⧉ clone: separate hồ sơ; ↩ old version back as v3
        await pg.evaluate("(async()=>{window._cl=(await cmClone(window._tb)).id;})()"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate("charLib().then(async L=>{const c=L.find(x=>x.id===window._cl), o=L.find(x=>x.id===window._tb); return c.name==='Tiểu Bạch (bản sao)' && c.from===window._tb && c.v===1 && o.v===2 && c.voice==='nam trẻ, nói nhanh' && !!(await idbGet('char:'+c.id))})"), 'clone is its own hồ sơ, original untouched')
        await pg.evaluate("cmPromote(window._tb,1)"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate("charLib().then(L=>{const e=L.find(x=>x.id===window._tb); return e.v===3 && e.vers.length===3 && e.vers[0].note==='Lấy lại từ v1'})"), 'old version promoted to v3, nothing deleted')
        await pg.evaluate("charLibDialog(); 0"); await pg.wait_for_timeout(600)
        await pg.click('.ch-item[data-id=%s] [data-a=upd]' % (await pg.evaluate('window._tb'))); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate(f"!{HEADPX % R} && ppRoots()[0].cm.v===3"), 'update to v3 = the v1 head again')
        # --- link survives save + reload; a project saved before hồ sơ (no cm/cmp) still opens
        tb = await pg.evaluate("window._tb")
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(900)
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("!!S.pp && ppRoots()[0].cm && ppRoots()[0].cm.v===3 && S.pp.parts.every(p=>p.cmp)"), 'link kept after reload')
        await pg.evaluate("(async()=>{const id=curProjId, p=await idbGet('project:'+id); for(const q of p.pp.parts){delete q.cm; delete q.cmp;} await idbPut('project:'+id,p);})()"); await pg.wait_for_timeout(300)
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("!!S.pp && S.pp.parts.length>5 && !ppRoots()[0].cm"), 'old project (no hồ sơ fields) opens')
        # an unlinked character can still be updated from a hồ sơ (pieces matched by role) and becomes linked
        await pg.evaluate("cmApply(ppRoots()[0].id, %r, 2)" % tb); await pg.wait_for_timeout(1200)
        ok(await pg.evaluate(f"{HEADPX % R} && ppRoots()[0].cm.v===2"), 'unlinked character matched by role and linked')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
