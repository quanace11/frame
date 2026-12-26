import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🧍 cả nhóm 🔄 góc nhìn = 1 nhân vật trong Kho (Võ Lâm A3b, puppet/char-views.js)
PORT = 9918
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{for(let k=0;k<2;k++){const f=newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f);} buildStrip(); updateFrameUI(); setTool('puppet'); selectFrame(0); await kitAdd(); await kitAdd({...kitOpt, body:'#2050d0'});})()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("(async()=>{const [a,b]=ppRoots(); for(const f of S.frames) for(const r of [a,b]) ppOffSet(f,r.id,0); await vwSetGroup(a.id,{front:a.id,q34R:b.id}); ppSel=a.id;})()"); await pg.wait_for_timeout(500)
        ok('group of 2 views', await pg.evaluate("vwGroup(ppRoots()[0].id).length") == 2)
        mirror = await pg.evaluate("FrameStudioViews.setMirroring(ppRoots()[0].vw.g,false)")
        ok('mirror preference disabled', mirror.get('ok') and not await pg.evaluate("FrameStudioViews.get(ppRoots()[0].vw.g).mirrorEnabled"))
        n0 = await pg.evaluate("S.pp.parts.length")
        # saving turns every piece into a PNG (canvas.toBlob), which Chrome does in idle time: a loaded CI machine can need several seconds
        async def kho_has(n):
            for _ in range(200):
                if await pg.evaluate("charLib().then(L => L.length)") >= n: return
                await pg.wait_for_timeout(300)
        # 💾 save: asks, save all
        await pg.evaluate("void charLibSave()"); await pg.wait_for_selector('#vwLibName')
        await pg.fill('#vwLibName', 'Kiếm khách'); await pg.click('.ov:last-child .btns >> text=Lưu cả 2 góc'); await kho_has(1)
        e = await pg.evaluate("charLib().then(L => L[0] && {name: L[0].name, views: L[0].views, n: L[0].n})"); print(e)
        ok('one kho entry with 2 views', e and e['name'] == 'Kiếm khách' and e['views'] == 2 and e['n'] == n0)
        rec = await pg.evaluate("charLib().then(L => idbGet('char:' + L[0].id)).then(r => r.parts.filter(q => !q.parent).map(q => ({k:q.vw&&q.vw.k,mirror:q.vw&&q.vw.mirror})).sort((a,b)=>a.k.localeCompare(b.k)))")
        ok('record keeps view kinds and mirror preference', rec == [{'k':'front','mirror':False},{'k':'q34R','mirror':False}])
        ok('project not linked to a hồ sơ', await pg.evaluate("ppRoots().every(r => !r.cm)"))
        # add it again from the kho: a new group, one view shows
        await pg.evaluate("selectFrame(1)")
        await pg.evaluate("charLib().then(L => charLibAdd(L[0].id))"); await pg.wait_for_timeout(800)
        roots = await pg.evaluate("ppRoots().slice(2).map(r => ({k: r.vw && r.vw.k, g: r.vw && r.vw.g, on1: !ppOffAt(S.frames[1], r.id), on2: !ppOffAt(S.frames[2], r.id)}))"); print(roots)
        ok('2 new roots in one new group', len(roots) == 2 and roots[0]['g'] and roots[0]['g'] == roots[1]['g'] and roots[0]['g'] != await pg.evaluate("ppRoots()[0].vw.g"))
        ok('library copy retains mirror preference', not await pg.evaluate("FrameStudioViews.get(ppRoots()[2].vw.g).mirrorEnabled") and await pg.evaluate("FrameStudioViews.get(ppRoots()[2].vw.g).mirroredAngles") == [])
        fr = [r for r in roots if r['k'] == 'front'][0]; q3 = [r for r in roots if r['k'] == 'q34R'][0]
        ok('front shows, 3/4 hidden', fr['on1'] and fr['on2'] and not q3['on1'] and not q3['on2'])
        ok('selected = the shown view', await pg.evaluate("ppPart(ppSel).vw && ppPart(ppSel).vw.k === 'front' && ppRoots().indexOf(ppPart(ppSel)) >= 2"))
        await pg.evaluate("openTab('pp','pose'); ppSyncBar()"); await pg.wait_for_timeout(300)
        ok('view row ready', await pg.evaluate("document.querySelectorAll('#vwRow [data-vw]').length") >= 2)
        await pg.click('#vwRow [data-vw=q34R]'); await pg.wait_for_timeout(600)
        ok('switch works', await pg.evaluate("ppRoots().slice(2).find(r => r.vw.k === 'q34R') && !ppOffAt(S.frames[1], ppRoots().slice(2).find(r => r.vw.k === 'q34R').id)"))
        # "only this view" still saves one character
        await pg.evaluate("ppSel = ppRoots()[0].id; void charLibSave()"); await pg.wait_for_selector('#vwLibName')
        await pg.click('.ov:last-child .btns >> text=Chỉ góc này'); await pg.wait_for_selector('#chName'); await pg.click('.ov:last-child .btns >> text=Lưu'); await kho_has(2)
        e2 = await pg.evaluate("charLib().then(L => ({n: L.length, views: L[0].views}))"); ok('one view saved alone', e2['n'] == 2 and not e2['views'])
        await pg.evaluate("void charLibDialog()"); await pg.wait_for_selector('#chList .ch-item'); await pg.wait_for_timeout(400)
        ok('kho shows 🔄 2 góc', '🔄 2 góc' in await pg.evaluate("document.getElementById('chList').textContent"))
        await pg.screenshot(path='kho_goc_nhin.png')
        await b.close()
        print('ERR', errs)
        if fails or errs: sys.exit(1)
asyncio.run(main())
