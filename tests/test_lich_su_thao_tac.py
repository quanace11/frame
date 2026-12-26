# 🕘 Lịch sử thao tác + 📝 ghi chú frame (roadmap 56): giữ ↶ = danh sách bước có tên + giờ, chạm 1 dòng = quay về lúc đó
# (nhiều lần hoàn tác / làm lại), ghi chú frame f.xn: chấm vàng, hàng Thuộc tính, Menu → Ghi chú frame.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9995'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9995/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        # 3 steps: add a frame, change its duration (auto snapshot), draw a line (pixel step)
        await pg.evaluate("(async()=>{ addFrame(); })()"); await pg.wait_for_timeout(700)
        await pg.evaluate("(async()=>{ setDur(500); })()"); await pg.wait_for_timeout(900)
        box = await pg.evaluate("(()=>{const r=view.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
        await pg.evaluate("S.color='#000000'")
        await pg.mouse.move(box[0]-60, box[1]); await pg.mouse.down()
        for k in range(12): await pg.mouse.move(box[0]-60+k*10, box[1]+k*3)
        await pg.mouse.up(); await pg.wait_for_timeout(600)
        labels = await pg.evaluate("undoStack.map(e=>e.lb)")
        check('steps have names', labels[-3:] == ['Thêm frame', 'Đổi thời lượng', 'Vẽ nét'], labels)
        check('steps have times', await pg.evaluate("undoStack.every(e=>e.at>0)"))
        n0 = await pg.evaluate("[S.frames.length, curFrame().dur, undoStack.length]")
        # hold ↶ opens the list (and does not undo)
        ub = await pg.query_selector('#undoBtn'); r = await ub.bounding_box()
        await pg.mouse.move(r['x']+r['width']/2, r['y']+r['height']/2); await pg.mouse.down(); await pg.wait_for_timeout(800); await pg.mouse.up(); await pg.wait_for_timeout(300)
        check('hold ↶ = history list', await pg.evaluate("!!document.querySelector('.pop.hlPop')"))
        check('hold did not undo', await pg.evaluate("undoStack.length") == n0[2])
        rows = await pg.evaluate("[...document.querySelectorAll('.hlPop .hlRow')].map(b=>b.querySelector('.hlLb').textContent)")
        check('newest on top', rows[:3] == ['Vẽ nét', 'Đổi thời lượng', 'Thêm frame'], rows)
        # tap "Thêm frame" = undo the 2 later steps
        await pg.click('.hlPop .hlRow >> text=Thêm frame'); await pg.wait_for_timeout(1200)
        st = await pg.evaluate("[S.frames.length, S.frames[1].dur, redoStack.length, undoStack[undoStack.length-1].lb]")
        check('jump back 2 steps', st[0] == 2 and st[1] != 500 and st[2] == 2 and st[3] == 'Thêm frame', st)
        check('later steps dimmed', await pg.evaluate("document.querySelectorAll('.hlPop .hlRow.fut').length") == 2)
        # tap the dimmed "Vẽ nét" = redo both
        await pg.click('.hlPop .hlRow.fut >> text=Vẽ nét'); await pg.wait_for_timeout(1200)
        st = await pg.evaluate("[S.frames.length, curFrame().dur, redoStack.length]")
        check('jump forward = redo both', st == [2, 500, 0], st)
        await pg.click('.hlPop .hlRow >> text=Lúc bắt đầu'); await pg.wait_for_timeout(1500)
        check('Lúc bắt đầu = undo everything', await pg.evaluate("[S.frames.length, undoStack.length]") == [1, 0])
        await pg.click('.hlPop .hlRow.fut >> text=Vẽ nét'); await pg.wait_for_timeout(1500)
        check('and back again', await pg.evaluate("[S.frames.length, redoStack.length]") == [2, 0])
        await pg.keyboard.press('Escape'); await pg.mouse.click(5, 400); await pg.wait_for_timeout(200)
        # a normal tap on ↶ still undoes once
        await pg.click('#undoBtn'); await pg.wait_for_timeout(500)
        check('tap ↶ = 1 undo', await pg.evaluate("redoStack.length") == 1)
        await pg.click('#redoBtn'); await pg.wait_for_timeout(500)
        # 📝 note on frame 2
        await pg.evaluate("void xnEdit(1)"); await pg.wait_for_timeout(300)
        await pg.fill('#xnIn', 'thêm tiếng bước chân'); await pg.click('.dlg .btns >> text=Xong'); await pg.wait_for_timeout(700)
        check('note saved in f.xn', await pg.evaluate("S.frames[1].xn") == 'thêm tiếng bước chân')
        check('yellow dot on the strip', await pg.evaluate("!!document.querySelectorAll('#strip .fr')[1].querySelector('.xnDot') && !document.querySelectorAll('#strip .fr')[0].querySelector('.xnDot')"))
        await pg.wait_for_timeout(600)
        check('note step in history', await pg.evaluate("undoStack[undoStack.length-1].lb") == 'Ghi chú frame')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        check('undo removes the note', await pg.evaluate("!S.frames[1].xn"))
        await pg.evaluate("redo()"); await pg.wait_for_timeout(500)
        # Props row
        await pg.evaluate("(async()=>{ await selectFrame(1); sdOpen('props'); })()"); await pg.wait_for_timeout(500)
        check('Thuộc tính row shows the note', await pg.evaluate("[...document.querySelectorAll('#lyrPanel button')].some(b=>b.textContent.includes('📝 thêm tiếng'))"))
        # Menu list + jump
        await pg.evaluate("(async()=>{ await selectFrame(0); void xnList(); })()"); await pg.wait_for_timeout(400)
        items = await pg.evaluate("[...document.querySelectorAll('.xnItem')].map(b=>b.textContent)")
        check('Menu list lists the note', len(items) == 1 and 'Frame 2' in items[0], items)
        await pg.click('.xnItem'); await pg.wait_for_timeout(600)
        check('tap = go to that frame', await pg.evaluate("S.cur") == 1 and await pg.evaluate("!document.querySelector('.ov')"))
        # saved with the project
        await pg.evaluate("(async()=>{ await saveProject(); })()"); await pg.wait_for_timeout(500)
        await pg.reload(); await pg.wait_for_timeout(1500)
        check('note kept after reload', await pg.evaluate("S.frames.length>1 && S.frames[1].xn") == 'thêm tiếng bước chân')
        check('menu has both items', await pg.evaluate("JSON.stringify(MENU_GROUPS).includes('hlist') && JSON.stringify(MENU_GROUPS).includes('xnotes')"))
        await b.close()
        print('fails', fails)
        print('ERR', errs)
asyncio.run(main())
