import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🗑 Thùng rác + 🕘 Bản trước + nhắc Xuất ZIP (tính năng 17, project/history.js)
PORT = 9970
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
PEN = '''async ([pts])=>{const v=document.getElementById('view');const r=v.getBoundingClientRect();
  const mk=(t,x,y)=>new PointerEvent(t,{pointerId:7,pointerType:'pen',clientX:r.left+x,clientY:r.top+y,pressure:0.6,buttons:1,bubbles:true,cancelable:true});
  v.dispatchEvent(mk('pointerdown',pts[0][0],pts[0][1])); for(const [x,y] of pts.slice(1)){v.dispatchEvent(mk('pointermove',x,y)); await new Promise(r=>setTimeout(r,4));}
  v.dispatchEvent(mk('pointerup',pts.at(-1)[0],pts.at(-1)[1]));}'''
PIX = "(async()=>{let n=0; for(const f of S.frames){await ensureLoaded(f); const d=f.canvas.getContext('2d').getImageData(0,0,W,H).data; for(let i=3;i<d.length;i+=16) if(d[i]) n++;} return n})()"
KEYS = '''async(pre)=>{const db=await idbOpen();return await new Promise(r=>{const q=db.transaction('kv').objectStore('kv').getAllKeys();q.onsuccess=()=>r(q.result.filter(k=>k.startsWith(pre)))})}'''
STATE = "(async()=>({frames:S.frames.length, voice:!!(S.audio&&S.audio.voice&&S.audio.voice.buf&&(S.audio.voice.buf.byteLength||S.audio.voice.buf.size)), name:S.projName, pid:curProjId}))()"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1200)
        btn = await pg.query_selector('.dlg .btns >> text=Bắt đầu vẽ')
        if btn: await btn.click()
        box = await pg.evaluate("(()=>{const r=document.getElementById('view').getBoundingClientRect();return [r.width,r.height]})()"); cx, cy = box[0] / 2, box[1] / 2
        # project A: 2 drawn frames + a voice clip
        await pg.evaluate(PEN, [[[cx - 60, cy - 60], [cx, cy - 20], [cx + 60, cy]]]); await pg.wait_for_timeout(300)
        await pg.click('#addBtn'); await pg.wait_for_timeout(300)
        await pg.evaluate(PEN, [[[cx - 40, cy + 80], [cx + 20, cy + 100], [cx + 80, cy + 60]]]); await pg.wait_for_timeout(300)
        await pg.set_input_files('#voiceFile', os.path.join(ASSETS, 'voice.wav')); await pg.wait_for_timeout(1500)
        box = await pg.evaluate("(()=>{const r=document.getElementById('view').getBoundingClientRect();return [r.width,r.height]})()"); cx, cy = box[0] / 2, box[1] / 2
        await pg.evaluate("S.projName='Bai A'; updateProjLabel(); saveNow()"); await pg.wait_for_timeout(500)
        a0 = await pg.evaluate(STATE); px0 = await pg.evaluate(PIX); pidA = a0['pid']
        print('project A', a0['frames'] == 2, a0['voice'], px0 > 50)
        # keys never get other bytes: a changed frame is saved under a new key
        k1 = await pg.evaluate("idbGet('project:'+curProjId).then(p=>p.frames[1].png.ref)"); 
        await pg.wait_for_timeout(500); await pg.evaluate(PEN, [[[cx - 50, cy + 30], [cx, cy + 50], [cx + 50, cy + 30]]]); await pg.wait_for_timeout(500); await pg.evaluate("saveNow()"); await pg.wait_for_timeout(300)
        k2 = await pg.evaluate("idbGet('project:'+curProjId).then(p=>p.frames[1].png.ref)")
        print('new key for changed frame', k1 != k2 and '~' in k2)

        # 🕘 auto-save point every 10 min: the record being replaced is kept, with its blobs
        await pg.evaluate("histLast.set(curProjId, Date.now()-11*60e3)")
        await pg.evaluate(PEN, [[[cx - 90, cy - 150], [cx + 90, cy - 150]]]); await pg.evaluate("saveNow()"); await pg.wait_for_timeout(300)
        ix = await pg.evaluate("histIndex(curProjId)")
        print('point made', len(ix['list']) == 1 and ix['list'][0]['frames'] == 2)
        no_again = await pg.evaluate("(async()=>{ await histMaybeSnap(curProjId); return (await histIndex(curProjId)).list.length })()")
        print('not again within 10 min', no_again == 1)
        # wreck the project: delete frame 2 and save -> the point's frame blob must survive the clean-up
        held = ix['list'][0]['keys']
        await pg.evaluate("selectFrame(1)"); await pg.wait_for_timeout(200); await pg.evaluate("delFrame(); 0"); await pg.wait_for_timeout(200)
        await pg.evaluate("saveNow()"); await pg.wait_for_timeout(300)
        ks = await pg.evaluate(KEYS, 'blob:' + pidA)
        print('held blobs kept after gc', all(k in ks for k in held), 'frames now', await pg.evaluate("S.frames.length") == 1)
        # restore the point -> a NEW project with 2 frames + voice, the current one untouched
        sid = ix['list'][0]['id']
        nid = await pg.evaluate(f"histRestore('{pidA}','{sid}')")
        await pg.evaluate(f"openProject('{nid}')"); await pg.wait_for_timeout(600)
        r = await pg.evaluate(STATE); pxr = await pg.evaluate(PIX)
        print('point restored as new project', r['pid'] == nid and r['frames'] == 2 and r['voice'] and pxr > 50, '(bản' in r['name'])
        print('old project kept', await pg.evaluate(f"projIndex().then(L=>L.some(x=>x.id==='{pidA}'))"))
        # 🕘 dialog lists the point
        await pg.evaluate(f"histDialog('{pidA}'); 0"); await pg.wait_for_timeout(300)
        print('hist dialog rows', await pg.evaluate("document.querySelectorAll('.ov [data-ha=get]').length") == 1)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # at most 10 points
        n10 = await pg.evaluate(f"(async()=>{{ for(let i=0;i<12;i++) await histMaybeSnap('{pidA}', true); const ks=(await (async()=>{{const db=await idbOpen();return await new Promise(r=>{{const q=db.transaction('kv').objectStore('kv').getAllKeys();q.onsuccess=()=>r(q.result)}})}})()).filter(k=>k.startsWith('hist:{pidA}:')); return [(await histIndex('{pidA}')).list.length, ks.length] }})()")
        print('max 10 points', n10 == [10, 10])

        # 🗑 delete project A from the 📁 dialog (no "are you sure?") -> trash, data kept
        await pg.evaluate(f"openProject('{pidA}')"); await pg.wait_for_timeout(500)
        await pg.evaluate("projectsDialog()"); await pg.wait_for_timeout(400)
        await pg.click(f'.prow[data-id="{pidA}"] [data-pa="del"]'); await pg.wait_for_timeout(1200)
        tl = await pg.evaluate("trashList()"); pl = await pg.evaluate("projIndex()")
        print('moved to trash', any(x['id'] == pidA and x['del'] for x in tl), not any(x['id'] == pidA for x in pl), await pg.evaluate("curProjId") != pidA)
        print('data still there', await pg.evaluate(f"idbGet('project:{pidA}').then(p=>!!p)"), len(await pg.evaluate(KEYS, 'blob:' + pidA)) > 0)
        await pg.wait_for_timeout(2500)   # a late autosave must not bring it back
        print('not re-added', not any(x['id'] == pidA for x in await pg.evaluate("projIndex()")))
        # trash dialog: button with count, rows, Lấy lại (the 📁 list is shown again after a delete)
        print('trash button', 'Thùng rác (1)' in await pg.inner_text('#trashBtn'))
        await pg.click('#trashBtn'); await pg.wait_for_timeout(400)
        print('trash dialog', await pg.evaluate("[...document.querySelectorAll('.ov h3')].pop().textContent") == '🗑 Thùng rác', await pg.evaluate("document.querySelectorAll('.ov [data-ta=get]').length") == 1)
        await pg.screenshot(path='thung_rac.png')
        await pg.click('.ov [data-ta=get]'); await pg.wait_for_timeout(1500)
        r = await pg.evaluate(STATE); pxr = await pg.evaluate(PIX)
        print('restored from trash', r['pid'] != pidA and r['name'] == 'Bai A' and r['frames'] == 1 and r['voice'] and pxr > 30)
        print('trash empty + old data gone', await pg.evaluate("trashList().then(T=>T.length)") == 0, len(await pg.evaluate(KEYS, 'blob:' + pidA)) == 0, len(await pg.evaluate(KEYS, 'hist:' + pidA)) == 0)
        print('points came along', await pg.evaluate("histIndex(curProjId).then(ix=>ix.list.length)") == 10)
        pidB = r['pid']
        hp, hpn = await pg.evaluate("histIndex(curProjId).then(ix=>[ix.list[ix.list.length-1].id, ix.list[ix.list.length-1].frames])")
        nid2 = await pg.evaluate(f"histRestore('{pidB}','{hp}')"); await pg.evaluate(f"openProject('{nid2}')"); await pg.wait_for_timeout(600)
        r2 = await pg.evaluate(STATE); print('moved point still restores', r2['frames'] == hpn and r2['voice'] and await pg.evaluate(PIX) > 30)

        # trash older than 30 days is cleaned when the app opens
        await pg.evaluate("(async()=>{ const id=newId(); window._old=id; await idbPut('project:'+id,{v:2,frames:[]}); await idbPut(blobPrefix(id)+'f:x~1','x'); const T=await trashList(); T.push({id,name:'cu',del:Date.now()-31*864e5}); await idbPut('trash',T); })()")
        n = await pg.evaluate("trashClean()")
        print('30-day clean', n == 1, await pg.evaluate("idbGet('project:'+_old).then(p=>!p)"), len(await pg.evaluate(KEYS, 'blob:' + await pg.evaluate("_old"))) == 0)

        # ☁ pull (syncWriteLocal) keeps the blobs of auto-save points
        held = await pg.evaluate(f"histIndex('{pidB}').then(ix=>ix.list[0].keys)")
        await pg.evaluate(f"(async()=>{{ const rec=await idbGet('project:{pidB}'); await syncWriteLocal('{pidB}', rec, [], {{name:'Bai A', updated:Date.now(), frames:1}}); }})()")
        ks = await pg.evaluate(KEYS, 'blob:' + pidB)
        print('sync pull keeps held blobs', all(k in ks for k in held))

        # 💾 reminder after 7 days without Xuất ZIP
        await pg.evaluate("localStorage.setItem('fs-zip-at', String(Date.now()-8*864e5)); localStorage.removeItem('fs-zip-nag')")
        print('nag shown', await pg.evaluate("zipNagCheck()"), await pg.evaluate("!document.getElementById('zipNag').hidden"), 'once a day', not await pg.evaluate("zipNagCheck()"))
        await pg.evaluate("projectsDialog()"); await pg.wait_for_timeout(400)
        print('reminder in projects dialog', await pg.evaluate("!!document.getElementById('zipRemind')"))
        await pg.keyboard.press('Escape')
        await pg.evaluate("zipNoteDone()")
        print('done hides it', await pg.evaluate("document.getElementById('zipNag').hidden && !zipDue()"))
        print('ERR', errs); await b.close()

asyncio.run(main()); srv.kill()
