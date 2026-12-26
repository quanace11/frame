# 🏷 Mốc trên dòng thời gian + 🔁 vùng lặp (đợt 2, tính năng 10): giữ ngón tay trên thước tua / phím M / Menu = thêm mốc
# (tên + màu), mốc gắn theo id frame (chèn/xoá frame khác không lệch), cờ trên thước + ảnh frame + Dòng layer + 🎚, chạm cờ = nhảy tới,
# hoàn tác được, lưu trong dự án + ZIP. Bật 🔁 thì kéo 2 tay nắm xanh trên thước = đoạn lặp, ▶ Phát chỉ phát trong đoạn đó.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9662'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

# screen x of the start (edge=0) / end (edge=1) of frame i on the scrub bar, and its y
SX = "([i,edge])=>{const cv=document.getElementById('scrub'), r=cv.getBoundingClientRect(), T=frameStartTimes(), tot=T[T.length-1]; return {x:r.left+T[i+edge]/tot*r.width, y:r.top+r.height/2, mid:r.left+(T[i]+T[i+1])/2/tot*r.width}}"
MARKS = "mkList().map(o=>[o.i,o.m.name])"
async def undo(pg):
    await pg.wait_for_timeout(500); await pg.evaluate('undo()'); await pg.wait_for_timeout(400)
async def drag(pg, x0, y, x1, hold=0):
    await pg.mouse.move(x0, y); await pg.mouse.down(); await pg.wait_for_timeout(hold)
    for k in range(1, 11): await pg.mouse.move(x0 + (x1 - x0) * k / 10, y); await pg.wait_for_timeout(16)
    await pg.mouse.up(); await pg.wait_for_timeout(250)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9662/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{for(let k=0;k<7;k++) await addFrame(); await selectFrame(2)})()"); await pg.wait_for_timeout(500)
        check('8 frames', await pg.evaluate('S.frames.length') == 8)

        # M = 🏷 Thêm mốc ở frame này
        await pg.keyboard.press('m'); await pg.wait_for_timeout(300)
        check('M opens the mark dialog', await pg.is_visible('#mkName'))
        await pg.fill('#mkName', 'Bắt đầu đánh'); await pg.click('.dlg .btns >> text=🏷 Thêm mốc'); await pg.wait_for_timeout(400)
        check('mark on frame 3', await pg.evaluate(MARKS) == [[2, 'Bắt đầu đánh']], await pg.evaluate(MARKS))
        check('mark keeps the frame id', await pg.evaluate("S.marks[0].at === S.frames[2].id"))
        check('flag on the frame strip', await pg.evaluate("S.frames[2].el.classList.contains('mk') && S.frames[2].el.querySelector('.mkb').textContent.includes('Bắt đầu đánh')"))
        # undo removes it, redo brings it back
        await undo(pg)
        check('undo removes the mark', await pg.evaluate('mkList().length') == 0 and await pg.evaluate("!S.frames[2].el.querySelector('.mkb')"))
        await pg.evaluate('redo()'); await pg.wait_for_timeout(400)
        check('redo brings it back', await pg.evaluate(MARKS) == [[2, 'Bắt đầu đánh']])

        # hold a finger on the scrub bar over frame 6 = 🏷 Thêm mốc there, with a colour
        c = await pg.evaluate(SX, [5, 0])
        await pg.mouse.move(c['mid'], c['y']); await pg.mouse.down(); await pg.wait_for_timeout(800)
        check('hold on the scrub bar opens the dialog for frame 6', await pg.is_visible('#mkName') and 'frame 6' in await pg.inner_text('.dlg'))
        await pg.mouse.up()
        await pg.fill('#mkName', 'Cao trào'); await pg.click('.mkCol[data-c="#2f7bff"]'); await pg.click('.dlg .btns >> text=🏷 Thêm mốc'); await pg.wait_for_timeout(400)
        check('2 marks in film order', await pg.evaluate(MARKS) == [[2, 'Bắt đầu đánh'], [5, 'Cao trào']], await pg.evaluate(MARKS))
        check('colour kept', await pg.evaluate("S.marks.find(m=>m.name==='Cao trào').col") == '#2f7bff')
        # empty name = "Mốc 3"
        await pg.evaluate('selectFrame(7)'); await pg.wait_for_timeout(200)
        await pg.evaluate("menuRun('mark')"); await pg.wait_for_timeout(300)
        await pg.click('.dlg .btns >> text=🏷 Thêm mốc'); await pg.wait_for_timeout(400)
        check('Menu → Chèn → Mốc, empty name = Mốc 3', await pg.evaluate("mkAt(7) && mkAt(7).name") == 'Mốc 3')

        # tap close to a flag on the scrub bar = go exactly to that frame
        await pg.evaluate('selectFrame(0)'); await pg.wait_for_timeout(200)
        c = await pg.evaluate(SX, [5, 0])
        await pg.mouse.click(c['x'] - 6, c['y']); await pg.wait_for_timeout(400)
        check('tap next to a flag jumps to its frame', await pg.evaluate('S.cur') == 5, await pg.evaluate('S.cur'))
        # Shift+M = next mark
        await pg.evaluate('selectFrame(0)'); await pg.wait_for_timeout(200)
        await pg.keyboard.press('Shift+M'); await pg.wait_for_timeout(300)
        check('Shift+M jumps to the next mark', await pg.evaluate('S.cur') == 2, await pg.evaluate("[S.cur, mkNear(1), !!document.querySelector('.ov'), document.activeElement && document.activeElement.tagName]"))

        # edit: rename, then remove (undoable)
        await pg.evaluate('selectFrame(7)'); await pg.wait_for_timeout(200)
        await pg.keyboard.press('m'); await pg.wait_for_timeout(300)
        check('M on a marked frame = Sửa mốc', 'Sửa mốc' in await pg.inner_text('.dlg h3') and await pg.input_value('#mkName') == 'Mốc 3')
        await pg.fill('#mkName', 'Kết'); await pg.click('.dlg .btns >> text=✓ Lưu'); await pg.wait_for_timeout(400)
        check('renamed', await pg.evaluate("mkAt(7).name") == 'Kết' and await pg.evaluate('S.marks.length') == 3)
        await pg.keyboard.press('m'); await pg.wait_for_timeout(300)
        await pg.click('.dlg .btns >> text=🗑 Bỏ mốc'); await pg.wait_for_timeout(400)
        check('removed', await pg.evaluate('S.marks.length') == 2)
        await undo(pg)
        check('undo brings the removed mark back', await pg.evaluate("mkAt(7) && mkAt(7).name") == 'Kết')

        # marks follow their frame: insert a frame before them, delete a marked frame (mark hides), undo
        await pg.evaluate("(async()=>{await selectFrame(0); await addFrame()})()"); await pg.wait_for_timeout(500)
        check('insert a frame: marks move with their frames', await pg.evaluate(MARKS) == [[3, 'Bắt đầu đánh'], [6, 'Cao trào'], [8, 'Kết']], await pg.evaluate(MARKS))
        await pg.evaluate("(async()=>{await selectFrame(6); await delFrame()})()"); await pg.wait_for_timeout(600)
        check('delete a marked frame: its mark hides', await pg.evaluate(MARKS) == [[3, 'Bắt đầu đánh'], [7, 'Kết']], await pg.evaluate(MARKS))
        await undo(pg)
        check('undo the delete: mark back', await pg.evaluate(MARKS) == [[3, 'Bắt đầu đánh'], [6, 'Cao trào'], [8, 'Kết']], await pg.evaluate(MARKS))

        # properties panel row
        await pg.evaluate("(async()=>{await selectFrame(3); sdOpen('props')})()"); await pg.wait_for_timeout(400)
        check('Thuộc tính: 🏷 Mốc row shows the name', 'Bắt đầu đánh' in await pg.inner_text('#lyrPanel .sdBtn[data-k=mk]'))
        await pg.evaluate("(async()=>{await selectFrame(4); sdPropsSync(true)})()"); await pg.wait_for_timeout(300)
        check('Thuộc tính: ＋ Thêm mốc on a frame without one', 'Thêm mốc' in await pg.inner_text('#lyrPanel .sdBtn[data-k=mk]'))
        await pg.click('#lyrPanel .sdBtn[data-k=mk]'); await pg.wait_for_timeout(300)
        check('…and it opens the dialog', await pg.is_visible('#mkName'))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        check('Esc = no new mark', await pg.evaluate('S.marks.length') == 3)

        # 🗂 Dòng layer + 🎚 Dòng âm thanh draw the flags without errors
        await pg.evaluate("$('#lgBtn').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("$('#atlBtn').click()"); await pg.wait_for_timeout(400)
        await pg.screenshot(path='moc_vung_lap_dong.png')

        # 🔁 loop range: no grips while 🔁 is off; on → drag the 2 grips to frames 3..6
        await pg.evaluate("if (S.loop) $('#loopBtn').click()"); await pg.wait_for_timeout(200)
        check('no loop range while 🔁 is off', await pg.evaluate('mkLoopRange()') is None)
        await pg.evaluate("$('#loopBtn').click()"); await pg.wait_for_timeout(300)
        check('🔁 on', await pg.evaluate('S.loop') is True)
        a = await pg.evaluate(SX, [0, 0]); t = await pg.evaluate(SX, [2, 0])
        await drag(pg, a['x'] + 2, a['y'], t['x'] + 3)
        check('quick drag from the start of the bar still scrubs (no range yet)', await pg.evaluate('mkLoopRange()') is None and await pg.evaluate('S.cur') == 2, await pg.evaluate('S.cur'))
        await drag(pg, a['x'] + 2, a['y'], t['x'] + 3, 450)
        e = await pg.evaluate(SX, [8, 1]); t = await pg.evaluate(SX, [5, 1])
        await pg.evaluate('selectFrame(4)'); await pg.wait_for_timeout(200)
        await drag(pg, e['x'] - 2, e['y'], t['x'] - 3)
        check('grips set the loop range 3–6', await pg.evaluate('mkLoopRange()') == [2, 5], await pg.evaluate('mkLoopRange()'))
        check('dragging a grip does not scrub', await pg.evaluate('S.cur') == 4)
        check('▶ Phát uses the loop range', await pg.evaluate('playRangeGet()') == [2, 5])
        await pg.screenshot(path='moc_vung_lap_ngang.png')
        await pg.evaluate("S.frames.forEach(f=>f.dur=120); buildStrip(); startPlay()"); await pg.wait_for_timeout(300)
        seen = set()
        for k in range(14):
            seen.add(await pg.evaluate('playing ? playIdx : -1')); await pg.wait_for_timeout(110)
        await pg.evaluate('stopPlay()')
        check('playing stays inside frames 3–6 and loops', seen <= {2, 3, 4, 5} and {2, 5} <= seen, sorted(seen))
        # 🔁 off = whole film again; grips back to the ends = whole film
        await pg.evaluate("$('#loopBtn').click()"); await pg.wait_for_timeout(200)
        check('🔁 off: whole film', await pg.evaluate('playRangeGet()') is None)
        await pg.evaluate("$('#loopBtn').click()"); await pg.wait_for_timeout(200)
        s = await pg.evaluate(SX, [2, 0]); a = await pg.evaluate(SX, [0, 0])
        await drag(pg, s['x'] + 1, s['y'], a['x'] - 20)
        s = await pg.evaluate(SX, [5, 1]); e = await pg.evaluate(SX, [8, 1])
        await drag(pg, s['x'] - 1, s['y'], e['x'] + 20)
        check('grips at both ends = whole film', await pg.evaluate('mkLoopRange()') is None)
        # multi-select still wins over the loop range
        await pg.evaluate("$('#loopBtn').click()"); await pg.wait_for_timeout(200)

        # saved with the project, and in ZIP (frame ids change on import: marks follow by frame number)
        rec = await pg.evaluate("(async()=>{await saveNow(); const p=await idbGet('project:'+curProjId); return p.marks.map(m=>m.name)})()")
        check('saved in the project', rec == ['Bắt đầu đánh', 'Cao trào', 'Kết'], rec)
        await pg.evaluate("(()=>{ window._mk = makeZip; makeZip = files => { window._zip = window._mk(files); window._timing = JSON.parse(new TextDecoder().decode(files.find(f=>f.name==='timing.json').data)); return window._zip }; })()")
        await pg.evaluate("(()=>{ exportZip(); })()"); await pg.wait_for_timeout(2500)
        check('timing.json has marks by frame number', await pg.evaluate("window._timing && window._timing.marks.map(m=>m.frame)") == [4, 7, 9])
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{ await importZip(new File([window._zip], 'a.zip')) })()"); await pg.wait_for_timeout(3000)
        check('ZIP import keeps the marks', await pg.evaluate(MARKS) == [[3, 'Bắt đầu đánh'], [6, 'Cao trào'], [8, 'Kết']], await pg.evaluate(MARKS))
        await pg.reload(); await pg.wait_for_timeout(1500)
        check('reload: marks still there', len(await pg.evaluate(MARKS)) == 3, await pg.evaluate(MARKS))

        # portrait
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(600)
        await pg.evaluate("if (!S.loop) $('#loopBtn').click(); mkLoopSet(1, 4); scrubDraw()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='moc_vung_lap_doc.png')
        h = await pg.evaluate("document.getElementById('scrub').getBoundingClientRect().height")
        check('scrub bar visible in portrait', h >= 14, h)

        check('no page errors', not errs, errs)
        await b.close()
    print('FAILS', fails)
    print('ERR', errs if fails == [] else fails)

asyncio.run(main())
