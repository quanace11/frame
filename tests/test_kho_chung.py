# 📚 Kho chung (đợt 2, tính năng 9): tab Kho của bảng bên gom mọi kho (nhân vật, bộ phận, hình, nền, chuyển động, symbol),
# tìm theo tên không dấu, 🕘 Gần đây + ⭐ yêu thích (IndexedDB theo máy), chạm = dùng như kho cũ, kéo thẻ thả vào khung = đặt ở chỗ thả
# hoặc gắn cho nhân vật bị thả lên. Nút "Mở … đầy đủ" vẫn mở hộp thoại cũ.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9946'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

CARD = "(id=>{const e=document.querySelector(`#sdKho .libCard[data-id=\"${id}\"] .libUse`); if(!e) return null; e.scrollIntoView({block:'nearest',inline:'nearest'}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}})"
IDS = "[...document.querySelectorAll('#libGrid .libCard')].map(e=>e.dataset.id)"
ROOTS = "lyrRoots().length"
async def sync(pg):
    await pg.evaluate('libSync()'); await pg.wait_for_timeout(250)
async def tap(pg, id):
    c = await pg.evaluate(CARD, id); assert c, id
    await pg.mouse.click(c['x'], c['y']); await pg.wait_for_timeout(700)
async def drop(pg, id, doc):
    c = await pg.evaluate(CARD, id); assert c, id
    t = await pg.evaluate("([x,y])=>{const r=view.getBoundingClientRect(),c=Math.cos(vr)*vs,s=Math.sin(vr)*vs; return {x:r.left+(c*x-s*y+vtx)/DPR, y:r.top+(s*x+c*y+vty)/DPR}}", [doc[0], doc[1]])
    await pg.mouse.move(c['x'], c['y']); await pg.mouse.down()
    for i in range(1, 16): await pg.mouse.move(c['x'] + (t['x'] - c['x']) * i / 15, c['y'] + (t['y'] - c['y']) * i / 15); await pg.wait_for_timeout(16)
    ghost = await pg.evaluate("!!document.querySelector('.libGhost')")
    await pg.mouse.up(); await pg.wait_for_timeout(800)
    return ghost
CENTER = "(rid=>{const b=ppBoxOf(curFrame(),rid), c=mApply(b.M,(b.x0+b.x1)/2,(b.y0+b.y1)/2); return [c.x,c.y]})"
async def undo(pg):
    await pg.wait_for_timeout(500); await pg.evaluate('undo()'); await pg.wait_for_timeout(400)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9946/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        # menu entry opens the Kho tab
        await pg.evaluate("menuRun('kho')"); await pg.wait_for_timeout(400)
        check('menu: 📚 Kho opens the side panel Kho tab', await pg.evaluate("S.lyrOpen && S.sideTab==='kho'") and await pg.is_visible('#libQ'))
        check('6 tabs', await pg.evaluate("document.querySelectorAll('#libTabs [data-libtab]').length") == 6)
        check('char tab empty hint', 'Chưa có nhân vật' in await pg.inner_text('#libGrid'))
        check('full Kho nhân vật button only', await pg.evaluate("[...document.querySelectorAll('#sdKho [data-libt]')].filter(b=>!b.hidden).map(b=>b.dataset.libt).join()") == 'char')
        # search without accents, across every kho
        await pg.fill('#libQ', 'u dau'); await pg.wait_for_timeout(400)
        ids = await pg.evaluate(IDS)
        check('search "u dau" finds U đầu', 'asset:fight:bump' in ids, ids)
        await pg.fill('#libQ', 'chim'); await pg.wait_for_timeout(400)
        check('search "chim" finds Chim bay vòng', 'asset:dizzy:birds' in await pg.evaluate(IDS))
        await pg.fill('#libQ', ''); await pg.wait_for_timeout(300)
        # Hình tab: tap = new layer (no character selected), undo removes it
        await pg.click('#libTabs [data-libtab=asset]'); await pg.wait_for_timeout(500)
        check('asset tab lists pictures', len(await pg.evaluate(IDS)) > 40)
        check('full Kho hình button (#assetBtn) shown', await pg.is_visible('#assetBtn'))
        await tap(pg, 'asset:fx:heart')
        await pg.wait_for_function(ROOTS + ' >= 1', timeout=15000)   # slow CI runners: wait for the layer, not a fixed time
        check('tap Tim = new layer', await pg.evaluate(ROOTS) == 1 and await pg.evaluate("lyrRoots()[0].lname") == 'Tim')
        check('stays on the Kho tab', await pg.evaluate("S.sideTab") == 'kho')
        await undo(pg)
        check('undo removes it', await pg.evaluate(ROOTS) == 0)
        # drag a card onto the frame = layer centred where it was dropped
        ghost = await drop(pg, 'asset:fx:heart', (560, 1300))
        check('drag shows a ghost card', ghost)
        rid = await pg.evaluate("lyrRoots()[0] && lyrRoots()[0].id")
        c = await pg.evaluate(CENTER, rid) if rid else None
        check('drop = layer at the drop point', c and abs(c[0] - 560) < 25 and abs(c[1] - 1300) < 25, c)
        # recent + favourite (kept on this device, not in the project)
        await sync(pg)
        check('🕘 Gần đây shows it', await pg.evaluate("[...document.querySelectorAll('#libRecentRow .libCard')].map(e=>e.dataset.id)") == ['asset:fx:heart'])
        await pg.click('#libGrid .libCard[data-id="asset:eyes:big"] .libFav'); await pg.wait_for_timeout(400)
        await pg.click('#libFavOnly'); await pg.wait_for_timeout(400)
        check('⭐ only shows favourites', await pg.evaluate(IDS) == ['asset:eyes:big'])
        await pg.click('#libFavOnly'); await pg.wait_for_timeout(300)
        meta = await pg.evaluate("idbGet('lib-meta')")
        check('meta saved in IndexedDB', meta and meta['fav'] == ['asset:eyes:big'] and meta['recent'][0] == 'asset:fx:heart', meta)
        check('meta not in the project', 'lib-meta' not in await pg.evaluate("JSON.stringify(Object.keys(S))"))
        # drop an eyes picture on the heart layer = attached to it as a part
        await pg.wait_for_timeout(300)
        n0 = await pg.evaluate("S.pp.parts.length")
        await drop(pg, 'asset:eyes:big', (560, 1300))
        try: await pg.wait_for_function('S.pp.parts.length > %d' % n0, timeout=5000)   # encoding the new part can take a moment on a busy machine
        except Exception: pass
        check('drop on a layer = attached to it', await pg.evaluate("S.pp.parts.length") == n0 + 1 and await pg.evaluate(ROOTS) == 1, await pg.evaluate("[S.pp.parts.length, lyrRoots().length]"))
        # Nhân vật tab: a saved character, dropped where you want it
        await pg.evaluate("(async()=>{await kitAdd(); const r=lyrRoots().find(r=>r.role==='torso'||S.pp.parts.some(q=>q.parent===r.id&&q.role)); const rid=ppCharOf(ppPart(ppSel))||ppSel; await charLibStore(S.pp.parts.filter(q=>(ppCharOf(q)||q.id)===rid),'Bé Ba')})()"); await pg.wait_for_timeout(800)
        await pg.click('#libTabs [data-libtab=char]'); await pg.wait_for_timeout(500)
        cid = (await pg.evaluate(IDS))[0]
        check('char tab lists the saved character', cid and cid.startswith('char:'), cid)
        r0 = await pg.evaluate(ROOTS)
        await drop(pg, cid, (700, 1100))
        check('drop character = added', await pg.evaluate(ROOTS) == r0 + 1)
        rid = await pg.evaluate("ppCharOf(ppPart(ppSel))||ppSel")
        c = await pg.evaluate(CENTER, rid)
        check('character centred at the drop point', abs(c[0] - 700) < 30 and abs(c[1] - 1100) < 30, c)
        # Nền tab: tap = background
        await pg.click('#libTabs [data-libtab=scene]'); await pg.wait_for_timeout(600)
        sid = (await pg.evaluate(IDS))[0]
        await tap(pg, sid)
        check('scene tap paints the background', await pg.evaluate("(()=>{const d=bgOf(curFrame()).canvas.getContext('2d').getImageData(W/2,H/4,1,1).data; return d[3]>0 && !(d[0]===255&&d[1]===255&&d[2]===255)})()"))
        # Chuyển động tab: a saved motion played on the character it is dropped on
        await pg.evaluate("(async()=>{const ch=ppSelChar(); const f0=curFrame(); await addFrame(); const f1=curFrame(); const arm=S.pp.parts.find(p=>p.role==='armR'&&ppCharOf(p)===ch); ppQ(f1,arm.id).r=60; await selectFrame(0); const ref=myMoCapture(f0,ch); myMoStore([{id:'mo1',name:'Giơ tay',frames:[myMoCapture(f0,ch,ref),myMoCapture(f1,ch,ref)]}]); myMoSync()})()"); await pg.wait_for_timeout(400)
        await pg.click('#libTabs [data-libtab=motion]'); await pg.wait_for_timeout(500)
        check('motion tab lists it first', (await pg.evaluate(IDS))[:1] == ['motion:mo1'])
        n0 = await pg.evaluate("S.frames.length")
        await tap(pg, 'motion:mo1')
        check('tap motion = frames made', await pg.evaluate("S.frames.length") > n0, await pg.evaluate("S.frames.length"))
        # old way in still works
        await pg.click('#libTabs [data-libtab=sym]'); await pg.wait_for_timeout(400)
        check('symbol empty hint', 'Chưa có symbol' in await pg.inner_text('#libGrid'))
        await pg.click('#libTabs [data-libtab=asset]'); await pg.wait_for_timeout(400)
        await pg.click('#assetBtn'); await pg.wait_for_timeout(400)
        check('Mở Kho hình đầy đủ = old dialog', '🎨 Kho hình' in await pg.inner_text('.dlg'))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='kho_chung_ngang.png')
        # portrait: one horizontally scrolling grid in the bottom sheet (drag up = into the frame)
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(500)
        await pg.evaluate("sdOpen('kho')"); await sync(pg)
        st = await pg.evaluate("(()=>{const g=getComputedStyle(document.querySelector('#libGrid')); return g.gridAutoFlow+' '+g.overflowX})()")
        check('portrait: grid scrolls sideways', st.startswith('column') and 'auto' in st, st)
        await pg.screenshot(path='kho_chung_doc_truoc.png')
        r = await pg.evaluate(ROOTS)
        await drop(pg, 'asset:fx:excl', (540, 600))
        check('portrait: drag up onto the frame adds a layer', await pg.evaluate(ROOTS) == r + 1)
        await pg.screenshot(path='kho_chung_doc.png')
        await b.close()
        print('ERR', fails + errs)
asyncio.run(main())
