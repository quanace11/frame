import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','9970'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
URL = 'http://localhost:9970/index.html'
# 🗑 Thùng rác + 🕘 Bản trước (trash-backup.js): xoá dự án = vào thùng rác, lấy lại đủ frame + âm thanh;
# mốc tự lưu chép blob theo nội dung (không nhân đôi), lấy lại thành dự án mới; dọn sau 30 ngày; nhắc Xuất ZIP.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
PIX = """(async(fi)=>{const f=S.frames[fi]; await ensureLoaded(f); const d=f.canvas.getContext('2d').getImageData(100,100,1,1).data; return [d[0],d[1],d[2],d[3]];})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1024,'height':1366}, has_touch=True, device_scale_factor=1); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        ev = pg.evaluate
        # project A: 3 frames with pixels + music
        A = await ev("""(async()=>{ S.projName='Dự án A'; updateProjLabel();
            for (let i=0;i<2;i++) await addFrame();
            for (let i=0;i<3;i++){ const f=S.frames[i]; await ensureLoaded(f); const c=f.canvas.getContext('2d'); c.fillStyle=['#000000','#00ff00','#0000ff'][i]; c.fillRect(50,50,200,200); f.ver++; }
            const u=new Uint8Array(4000); for(let i=0;i<u.length;i++) u[i]=i%251; S.audio={music:{name:'m.wav',buf:u.buffer,vol:0.6,frameId:S.frames[0].id}};
            await saveNow(); return curProjId; })()""")
        ok(await ev("(async()=>(await projIndex()).length)()") == 1, 'project A saved')
        await ev("(async()=>{ await createProject(1080,1920,'Dự án B'); await saveNow(); })()")
        # delete A from 📁 Dự án: no "are you sure?", goes to the trash
        await ev("projectsDialog()"); await pg.wait_for_timeout(400)
        ok(await pg.locator('[data-bkt="t"]').count() == 1, 'tab 🗑 Thùng rác in 📁 Dự án')
        await pg.locator(f'.prow[data-id="{A}"] [data-pa="del"]').click(); await pg.wait_for_timeout(600)
        r = await ev(f"""(async()=>[ (await projIndex()).map(x=>x.id), (await trashList()).map(x=>x.id), !!(await idbGet('project:{A}')) ])()""")
        ok(A not in r[0] and A in r[1] and r[2], 'deleted project leaves the list, sits in the trash, data kept')
        ok(await pg.locator('.ov').count() == 1 and '(1)' in await pg.locator('[data-bkt="t"]').inner_text(), 'list reopened, trash tab shows 1')
        await pg.screenshot(path='thung_rac_du_an.png')
        await pg.locator('[data-bkt="t"]').click(); await pg.wait_for_timeout(400)
        ok(await pg.locator(f'.prow[data-id="{A}"] [data-ta="back"]').count() == 1, 'trash dialog lists the project with ↩ Lấy lại')
        await pg.screenshot(path='thung_rac.png')
        await pg.locator(f'.prow[data-id="{A}"] [data-ta="back"]').click(); await pg.wait_for_timeout(500)
        ok(await ev(f"(async()=>[(await projIndex()).some(x=>x.id==='{A}'), (await trashList()).length])()") == [True, 0], 'restored: back in projects, trash empty')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await ev(f"openProject('{A}')"); await pg.wait_for_timeout(800)
        r = await ev("[S.frames.length, S.projName, S.audio && S.audio.music && S.audio.music.buf.byteLength, S.audio && new Uint8Array(S.audio.music.buf)[300]]")
        ok(r == [3, 'Dự án A', 4000, 300 % 251], 'restored project has all frames and its music')
        ok(await ev(PIX + "(1)") == [0, 255, 0, 255], 'restored frame pixels intact')
        # 🕘 mốc tự lưu
        await ev("BK.every=0; BK.keep=10")
        await ev("(async()=>{ await bkTick(); })()")
        n1 = await ev(f"(async()=>[(await bkList('{A}')).length, (await bkKeys('bkb:{A}:')).length])()")
        ok(n1[0] == 1 and n1[1] >= 4, 'first mốc: frames + music copied by content (%d blobs)' % n1[1])
        await ev("(async()=>{ const f=S.frames[0]; await ensureLoaded(f); const c=f.canvas.getContext('2d'); c.fillStyle='#ff0000'; c.fillRect(50,50,200,200); f.ver++; scheduleSave(); await saveNow(); await new Promise(r=>setTimeout(r,20)); await bkTick(); })()")
        n2 = await ev(f"(async()=>[(await bkList('{A}')).length, (await bkKeys('bkb:{A}:')).length])()")
        ok(n2[0] == 2 and n2[1] - n1[1] <= 2, 'second mốc only stores what changed (%d → %d blobs)' % (n1[1], n2[1]))
        await ev("(async()=>{ await bkTick(); })()")
        ok(await ev(f"(async()=>(await bkList('{A}')).length)()") == 2, 'no change → no new mốc')
        await ev("(async()=>{ scheduleSave(); await saveNow(); })()")
        ok(await ev(f"(async()=>(await bkKeys('bkb:{A}:')).length)()") == n2[1], 'autosave blob cleanup leaves mốc blobs alone')
        # restore the oldest mốc from the dialog → a NEW project, the current one untouched
        await ev("bkDialog()"); await pg.wait_for_timeout(400)
        ok(await pg.locator('.ov [data-ba="get"]').count() == 2, '🕘 Bản trước lists 2 mốc')
        await pg.screenshot(path='ban_truoc.png')
        await pg.locator('.ov .prow').last.locator('[data-ba="get"]').click(); await pg.wait_for_timeout(1500)
        r = await ev("[curProjId, S.projName, S.frames.length, S.audio && S.audio.music && S.audio.music.buf.byteLength]")
        ok(r[0] != A and '(bản ' in r[1] and r[2] == 3 and r[3] == 4000, 'mốc opened as a new project with frames + music: ' + r[1])
        ok(await ev(PIX + "(0)") == [0, 0, 0, 255], 'mốc has the old pixels (black, not red)')
        await ev(f"openProject('{A}')"); await pg.wait_for_timeout(800)
        ok(await ev(PIX + "(0)") == [255, 0, 0, 255], 'original project still has the newest pixels')
        # keep only BK.keep mốc; dropped ones free their blobs
        await ev("(async()=>{ BK.keep=1; const f=S.frames[2]; await ensureLoaded(f); const c=f.canvas.getContext('2d'); c.fillStyle='#ffff00'; c.fillRect(50,50,200,200); f.ver++; scheduleSave(); await saveNow(); await new Promise(r=>setTimeout(r,20)); await bkTick(); })()")
        r = await ev(f"""(async()=>{{ const L=await bkList('{A}'), rec=await idbGet('bkr:{A}:'+L[0].t), used=new Set(); await bkWalk(rec, async v=>{{used.add(v.ref); return v;}}); const keys=await bkKeys('bkb:{A}:'); return [L.length, keys.length, keys.every(k=>used.has(k)), (await bkKeys('bkr:{A}:')).length]; }})()""")
        ok(r[0] == 1 and r[2] and r[3] == 1, 'old mốc pruned, unused blobs removed (%d left)' % r[1])
        # trash older than 30 days is emptied on start, with its mốc
        B = await ev("(async()=>(await projIndex()).find(x=>x.name==='Dự án B').id)()")
        await ev(f"(async()=>{{ await trashProject('{A}'); const T=await trashList(); T.find(x=>x.id==='{A}').del=Date.now()-31*864e5; await idbPut('trash',T); await trashClean(); }})()")
        r = await ev(f"(async()=>[!!(await idbGet('project:{A}')), (await trashList()).length, (await bkKeys('bkr:{A}:')).length, (await bkKeys('bkb:{A}:')).length, !!(await idbGet('bkl:{A}')), (await projIndex()).some(x=>x.id==='{B}')])()")
        ok(r == [False, 0, 0, 0, False, True], 'trash item older than 30 days removed for good with its mốc')
        # 💾 reminder after 7 days without Xuất ZIP
        await ev("(async()=>{ curProjId=null; await openProject('%s'); })()" % B); await pg.wait_for_timeout(600)
        await ev(f"(()=>{{ localStorage.setItem('fs-zip-at', JSON.stringify({{'{B}': Date.now()-8*864e5}})); BK.zipShown=false; bkZipCheck(); }})()")
        ok(await pg.locator('#bkZipBan').is_visible(), 'reminder shown after 7 days without ZIP')
        await pg.screenshot(path='nhac_zip.png')
        await pg.click('#bkZipLater'); ok(not await pg.locator('#bkZipBan').is_visible(), 'Để sau hides it')
        await ev("bkZipDone()"); ok(await ev(f"Date.now()-JSON.parse(localStorage.getItem('fs-zip-at'))['{B}'] < 5000"), 'Xuất ZIP resets the clock')
        # menu entries
        await ev("menuRun('trashbin')"); await pg.wait_for_timeout(300)
        ok(await pg.locator('.ov h3', has_text='Thùng rác').count() == 1, 'Menu → Thùng rác opens')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
