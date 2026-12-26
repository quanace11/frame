# 🎛 Bảng thuộc tính theo thứ đang chọn (đợt 2, tính năng 8): tab Thuộc tính của bảng bên vẽ từ propsFor(thứ đang chọn):
# frame (thời lượng, camera ◆, màu phim, chuyển cảnh), layer/mảnh nhân vật (cỡ, xoay, hình, trước/sau), nét vector (màu, độ dày,
# độ đậm), chữ (nội dung, cỡ, xoay, màu, kiểu động). Mọi chỉnh sửa hoàn tác được; "Thêm…" mở bảng cũ của công cụ.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9945'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
BOX = "(s=>{const r=document.querySelector(s).getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}})"
KEYS = "[...document.querySelectorAll('#sdProps .sdRow [data-k]')].map(e=>e.dataset.k).filter((k,i,a)=>a.indexOf(k)===i).join()"
TITLES = "[...document.querySelectorAll('#sdProps .sdGrp > summary')].map(e=>e.textContent).join('|')"
async def drag(pg, sel, dx):
    r = await pg.evaluate(BOX, sel); x, y = r['x'] + r['w'] / 2, r['y'] + r['h'] / 2
    await pg.mouse.move(x, y); await pg.mouse.down()
    for i in range(1, 11): await pg.mouse.move(x + dx * i / 10, y); await pg.wait_for_timeout(16)
    await pg.mouse.up(); await pg.wait_for_timeout(200)
async def choose(pg, k, v):
    await pg.evaluate("([k,v])=>{const e=document.querySelector(`#sdProps [data-k=${k}]`); e.value=v; e.dispatchEvent(new Event('change',{bubbles:true}))}", [k, v]); await pg.wait_for_timeout(250)
async def sync(pg):
    await pg.evaluate('sdPropsSync(true)'); await pg.wait_for_timeout(100)
async def undo(pg):
    await pg.wait_for_timeout(500); await pg.evaluate('undo()'); await pg.wait_for_timeout(400)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9945/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await addFrame(); await selectFrame(0); sdOpen('props')})()"); await pg.wait_for_timeout(300)
        # 1. frame
        check('frame: rows', await pg.evaluate(KEYS) == 'dur,cz,cr,bb,flt,tr,tre,mk,xn', await pg.evaluate(KEYS))
        await choose(pg, 'flt', 'night')
        check('frame: 🌈 màu phim set', await pg.evaluate('curFrame().flt') == 'night')
        await undo(pg)
        check('frame: màu phim undo', not await pg.evaluate('curFrame().flt'))
        await choose(pg, 'tre', 'dip')
        check('frame: 🎞 chuyển cảnh ra', await pg.evaluate("curFrame().tre && curFrame().tre.k") == 'dip')
        await pg.click('#sdProps .sdKey[data-k=cz]'); await pg.wait_for_timeout(250)
        check('frame: ◆ camera key', await pg.evaluate('!!curFrame().cam'))
        await sync(pg); await drag(pg, '.sdNum[data-k=cz]', 100)
        z = await pg.evaluate('curFrame().cam.z')
        check('frame: drag camera zoom', 1.3 < z < 1.7, z)
        await undo(pg)
        check('frame: zoom undo', abs(await pg.evaluate('curFrame().cam.z') - 1) < 0.01)
        # 2. character: layer, then a child part
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet')})()"); await pg.wait_for_timeout(500)
        rid = await pg.evaluate("lyrOrder()[0].id")
        await pg.evaluate(f"lyrSelect('{rid}')"); await sync(pg)
        check('layer: group title', (await pg.evaluate(TITLES)).startswith('Layer:'), await pg.evaluate(TITLES))
        check('layer: rows', (lambda k: k.startswith('x,y,s,r,') and 'z,off' in k)(await pg.evaluate(KEYS)), await pg.evaluate(KEYS))
        arm = await pg.evaluate(f"S.pp.parts.find(p=>p.role==='armR' && ppCharOf(p)==='{rid}').id")
        await pg.evaluate(f"ppSel='{arm}'; ppSyncBar()"); await sync(pg)
        check('part: group title', (await pg.evaluate(TITLES)).startswith('Mảnh: '), await pg.evaluate(TITLES))
        check('part: rows (no X/Y)', (await pg.evaluate(KEYS)).startswith('s,r,'), await pg.evaluate(KEYS))
        await drag(pg, '.sdNum[data-k=r]', 80)
        r1 = await pg.evaluate(f"(curFrame().pp['{arm}']||{{}}).r||0")
        check('part: drag turns only that part', 30 < r1 < 50 and not await pg.evaluate(f"(curFrame().pp['{rid}']||{{}}).r"), r1)
        await undo(pg)
        check('part: undo', not await pg.evaluate(f"(curFrame().pp['{arm}']||{{}}).r"))
        z0 = await pg.evaluate(f"ppPart('{arm}').z"); await pg.click('#sdProps .sdBtn[data-k=z][data-i="0"]'); await pg.wait_for_timeout(250)
        check('part: ⏫ lên trên', await pg.evaluate(f"ppPart('{arm}').z") > z0)
        torso = await pg.evaluate(f"S.pp.parts.find(p=>p.role==='torso' && ppCharOf(p)==='{rid}')")
        if torso and await pg.evaluate(f"(ppPart('{torso['id']}').alts||[]).length"):
            await pg.evaluate(f"ppSel='{torso['id']}'"); await sync(pg); await choose(pg, 'v', '1')
            check('part: hình thay thế', await pg.evaluate(f"curFrame().pp['{torso['id']}'].v") == 1)
        await pg.click('#sdProps .sdMore'); await pg.wait_for_timeout(300)
        check('part: Thêm… opens the Ghép panel', await pg.is_visible('#ppbar'))
        # 3. vector stroke
        await pg.evaluate("(()=>{const f=curFrame(); f.vec=f.vec||[]; f.vec.push({id:'vs1',c:'#000000',w:8,pts:[{x:200,y:300},{x:500,y:320},{x:800,y:300}]}); setTool('vedit'); vsel.clear(); vsel.add('vs1'); updVecBar(); sdOpen('props')})()"); await sync(pg)
        check('vec: rows', await pg.evaluate(KEYS) == 'c,w,a,fill,dur,cz,cr,bb,flt,tr,tre,mk,xn', await pg.evaluate(KEYS))
        await choose(pg, 'c', '#ff0000')
        check('vec: colour', await pg.evaluate("curFrame().vec[0].c") == '#ff0000')
        await pg.evaluate('undo()'); await pg.wait_for_timeout(300)
        check('vec: colour undo', await pg.evaluate("curFrame().vec[0].c") == '#000000')
        await sync(pg); check('vec: still selected after undo', await pg.evaluate('vsel.size') == 1)
        await drag(pg, '.sdNum[data-k=w]', 60)
        w = await pg.evaluate("curFrame().vec[0].w")
        check('vec: drag width', 15 < w < 25, w)
        await pg.evaluate('undo()'); await pg.wait_for_timeout(300)
        check('vec: width undo', await pg.evaluate("curFrame().vec[0].w") == 8)
        # 4. text
        await pg.evaluate("(()=>{const f=curFrame(); f.texts=[{id:'t1',str:'XIN CHAO',x:540,y:500,size:100,color:'#ffe14d',style:'comic',rot:0}]; setTool('fx'); fxSel='t1'; fxSyncBar(); sdOpen('props')})()"); await sync(pg)
        check('text: rows', (await pg.evaluate(KEYS)).startswith('str,size,rot,color,an,lp,ao'), await pg.evaluate(KEYS))
        await drag(pg, '.sdNum[data-k=size]', 80)
        sz = await pg.evaluate("curFrame().texts[0].size")
        check('text: drag size', 130 < sz < 150, sz)
        await pg.evaluate('undo()'); await pg.wait_for_timeout(300)
        check('text: size undo', await pg.evaluate("curFrame().texts[0].size") == 100)
        await sync(pg); await choose(pg, 'an', 'pop')
        check('text: kiểu hiện ra', await pg.evaluate("curFrame().texts[0].an") == 'pop')
        await choose(pg, 'color', '#00ff00')
        check('text: colour', await pg.evaluate("curFrame().texts[0].color") == '#00ff00')
        await pg.screenshot(path='bang_thuoc_tinh_chu.png')
        await pg.click('#sdProps .sdMore[data-g=text]'); await pg.wait_for_timeout(300)
        check('text: Thêm… opens Chữ tab', await pg.evaluate("TABS.fx==='text'") and await pg.is_visible('#fxbar'))
        # portrait: same rows in the bottom sheet
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(400)
        await pg.evaluate("sdOpen('props')"); await sync(pg)
        check('portrait: rows in the sheet', (await pg.evaluate(KEYS)).startswith('str,size'))
        check('portrait: old Chữ panel hidden under the sheet', not await pg.is_visible('#fxbar'))
        await pg.screenshot(path='bang_thuoc_tinh_doc.png')
        await pg.click('#sdProps .sdMore[data-g=text]'); await pg.wait_for_timeout(400)
        check('portrait: Thêm… brings the Chữ panel back', await pg.is_visible('#fxbar') and await pg.evaluate('!S.lyrOpen'))
        await b.close()
        print('ERR', errs + fails)
asyncio.run(main())
