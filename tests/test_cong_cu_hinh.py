# ⬛ Công cụ Hình + 🌈 tô chuyển màu (đợt 2, tính năng 11): công cụ Hình chung ô với Bút (giữ nút), kéo = hình vector trên lớp Nét
# (thẳng, chữ nhật, bo góc, tròn/elip, đa giác, sao), Shift / ◻ Giữ đều = vuông/tròn/45°, tô màu / chuyển màu thẳng-tròn,
# kéo 2 chấm = đổi hướng chuyển màu (hoàn tác được), Sửa nét / nhân bản frame / ZIP giữ góc nhọn + khép kín + màu tô, tẩy cắt hình
# thành nét thường, ngón tay vẽ được hình, màn dọc không lỗi.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9948'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

# doc point -> page point
D2S = "([x,y])=>{const m=viewMat(), r=view.getBoundingClientRect(); return {x:r.left+(m[0]*x+m[2]*y+m[4])/DPR, y:r.top+(m[1]*x+m[3]*y+m[5])/DPR}}"
VEC = "curFrame().vec"
LAST = "(()=>{const v=curFrame().vec; return v[v.length-1]})()"
# colour of the vector layer alone at a doc point
PIX = "([x,y])=>{const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); drawVec(g, curFrame().vec); return [...g.getImageData(Math.round(x),Math.round(y),1,1).data]}"

async def drag(pg, a, b, steps=10):
    A = await pg.evaluate(D2S, a); B = await pg.evaluate(D2S, b)
    await pg.mouse.move(A['x'], A['y']); await pg.mouse.down()
    for k in range(1, steps + 1): await pg.mouse.move(A['x'] + (B['x'] - A['x']) * k / steps, A['y'] + (B['y'] - A['y']) * k / steps); await pg.wait_for_timeout(16)
    await pg.mouse.up(); await pg.wait_for_timeout(250)
async def tap(pg, a):
    A = await pg.evaluate(D2S, a); await pg.mouse.click(A['x'], A['y']); await pg.wait_for_timeout(250)
async def undo(pg):
    await pg.wait_for_timeout(450); await pg.evaluate('undo()'); await pg.wait_for_timeout(350)
async def kind(pg, k):
    await pg.click('#shKindBtn'); await pg.wait_for_timeout(150); await pg.click(f'.pop [data-shk="{k}"]'); await pg.wait_for_timeout(150)
async def fill(pg, k):
    await pg.click('#shFillBtn'); await pg.wait_for_timeout(150); await pg.click(f'.pop [data-shf="{k}"]'); await pg.wait_for_timeout(200)
    await pg.keyboard.press('Escape'); await pg.evaluate('closePop()'); await pg.wait_for_timeout(100)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9948/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("localStorage.removeItem('fs-shape')")

        # the Hình tool shares the Bút slot: hold Bút = pick Hình
        check('Hình hidden in the Bút slot', await pg.evaluate("document.querySelector('.tool[data-tool=shape]').classList.contains('gHide')"))
        bb = await pg.locator('.tool[data-tool=brush]').bounding_box()
        await pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.mouse.down(); await pg.wait_for_timeout(700); await pg.mouse.up(); await pg.wait_for_timeout(200)
        opened = await pg.is_visible('.tgPop .tgI[data-t=shape]')
        if opened:
            await pg.click('.tgPop .tgI[data-t=shape]')
        else:
            await pg.evaluate("setTool('shape')")
        await pg.wait_for_timeout(250)
        check('hold Bút offers Hình', opened)
        check('tool = shape', await pg.evaluate('S.tool') == 'shape')
        check('options bar ctx shape', await pg.evaluate("document.getElementById('top').dataset.ctx") == 'shape')
        check('shape options visible, layer chips hidden', await pg.is_visible('#shKindBtn') and not await pg.is_visible('#layerGrp'))
        check('size + colour visible', await pg.is_visible('#sizeGrp') and await pg.is_visible('#curColor'))
        check('Hình now shows in the slot', await pg.is_visible('.tool[data-tool=shape]'))

        # ▭ rectangle (default), outline in the current colour
        await pg.evaluate("setColor('#2f7bff')")
        await drag(pg, [200, 300], [500, 600])
        st = await pg.evaluate(LAST)
        check('rect added', st and st.get('sh') == 'rect' and st.get('pk') == 1 and st.get('cl') == 1 and len(st['pts']) == 4, st)
        check('rect corners', st and round(st['pts'][0]['x']) == 200 and round(st['pts'][2]['y']) == 600, st and st['pts'])
        check('outline colour, no fill', st and st['c'] == '#2f7bff' and 'fill' not in st)
        px = await pg.evaluate(PIX, [200, 450])
        check('outline drawn on the left side', px[2] > 200 and px[3] > 200, px)
        check('inside empty', (await pg.evaluate(PIX, [350, 450]))[3] == 0)
        await undo(pg)
        check('undo removes the shape', await pg.evaluate(VEC + '.length') == 0)
        await pg.evaluate('redo()'); await pg.wait_for_timeout(300)
        check('redo brings it back', await pg.evaluate(VEC + '.length') == 1)

        # ◯ with Shift = circle
        await kind(pg, 'ellipse')
        await pg.keyboard.down('Shift'); await drag(pg, [600, 300], [900, 450]); await pg.keyboard.up('Shift')
        st = await pg.evaluate(LAST)
        xs = [q['x'] for q in st['pts']]; ys = [q['y'] for q in st['pts']]
        check('Shift = circle', st['sh'] == 'ellipse' and abs((max(xs) - min(xs)) - (max(ys) - min(ys))) < 1, (max(xs) - min(xs), max(ys) - min(ys)))
        check('circle is smooth + closed', not st.get('pk') and st.get('cl') == 1)
        check('just drawn = shape being edited', await pg.evaluate("SH.cur && SH.cur.id") == st['id'])

        # ■ Tô màu applies right away to the circle (1 undo step)
        await pg.evaluate("setColor('#1f9d55')")
        await fill(pg, 'solid')
        st = await pg.evaluate(LAST)
        check('solid fill on the circle', st.get('fill') == '#1f9d55', st.get('fill'))
        cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
        px = await pg.evaluate(PIX, [cx, cy])
        check('circle filled green', px[1] > 120 and px[0] < 80 and px[3] == 255, px)
        await undo(pg)
        check('undo removes the fill', 'fill' not in await pg.evaluate(LAST))
        await pg.evaluate('redo()'); await pg.wait_for_timeout(300)

        # 🌈 Chuyển màu: linear top→bottom yellow → red
        await fill(pg, 'grad')
        st = await pg.evaluate(LAST)
        check('gradient fill', isinstance(st.get('fill'), dict) and st['fill']['g'] == 'lin', st.get('fill'))
        top = await pg.evaluate(PIX, [cx, min(ys) + 12]); bot = await pg.evaluate(PIX, [cx, max(ys) - 12])
        check('top yellow, bottom red', top[1] > 170 and bot[1] < 110 and bot[0] > 200, (top, bot))
        check('gradient handles drawn', await pg.evaluate("shGradPts(shCurSt()).length") == 2)
        # drag the end handle to the right side: gradient now runs left → right
        G = await pg.evaluate("shGradPts(shCurSt()).map(q=>[q.x,q.y])")
        await drag(pg, G[1], [max(xs) - 5, cy])
        st = await pg.evaluate(LAST)
        check('handle drag changes direction', st['fill']['x1'] > 0.9 and abs(st['fill']['y1'] - 0.5) < 0.1, st['fill'])
        check('handle drag did not add a shape', await pg.evaluate(VEC + '.length') == 2)
        left = await pg.evaluate(PIX, [min(xs) + 14, cy]); right = await pg.evaluate(PIX, [max(xs) - 14, cy])
        check('now left/right differ', left[1] - right[1] > 60, (left, right))
        await undo(pg)
        check('undo the handle drag', (await pg.evaluate(LAST))['fill']['y1'] == 1)
        # radial + preset + 3 colours
        await pg.click('#shFillBtn'); await pg.wait_for_timeout(150)
        await pg.click('.pop [data-shg=rad]'); await pg.wait_for_timeout(150)
        await pg.click('.pop #shStop3'); await pg.wait_for_timeout(150)
        st = await pg.evaluate(LAST)
        check('radial with 3 colours', st['fill']['g'] == 'rad' and len(st['fill']['stops']) == 3, st['fill'])
        await pg.click('.pop [data-pre="1"]'); await pg.wait_for_timeout(150)
        check('preset applied', (await pg.evaluate(LAST))['fill']['stops'][-1][1] == '#2f7bff')
        await pg.evaluate('closePop()')

        # tap inside the rectangle picks it as the shape being edited
        rid = (await pg.evaluate(VEC))[0]['id']
        await tap(pg, [350, 450])
        check('tap picks the rectangle', await pg.evaluate("SH.cur && SH.cur.id") == rid)
        check('tap added nothing', await pg.evaluate(VEC + '.length') == 2)
        await fill(pg, 'solid')
        check('fill picked rectangle', (await pg.evaluate(VEC))[0].get('fill') == '#1f9d55')

        # ★ star with 6 points, ⬠ polygon, ╱ line Shift = 45°
        await kind(pg, 'star'); await pg.click('#shSides'); await pg.wait_for_timeout(100)
        check('sides 6', await pg.evaluate('shOpt.sides') == 6)
        await tap(pg, [1000, 1500])   # tap on empty space = no shape being edited
        check('tap on empty space clears the edited shape', await pg.evaluate('SH.cur') is None)
        await fill(pg, 'none')
        check('rectangle keeps its fill', (await pg.evaluate(VEC))[0].get('fill') == '#1f9d55')
        await drag(pg, [300, 900], [400, 900])
        st = await pg.evaluate(LAST)
        check('star = 12 points', st['sh'] == 'star' and len(st['pts']) == 12 and st.get('cl') == 1, len(st['pts']))
        await kind(pg, 'poly'); await drag(pg, [700, 900], [780, 900])
        check('polygon = 6 points', len((await pg.evaluate(LAST))['pts']) == 6)
        await kind(pg, 'round'); await drag(pg, [150, 1100], [450, 1300])
        check('rounded rect', (await pg.evaluate(LAST))['sh'] == 'round')
        await kind(pg, 'line')
        await pg.keyboard.down('Shift'); await drag(pg, [600, 1100], [900, 1160]); await pg.keyboard.up('Shift')
        st = await pg.evaluate(LAST)
        check('Shift line snaps flat', st['sh'] == 'line' and abs(st['pts'][1]['y'] - st['pts'][0]['y']) < 0.5 and 'cl' not in st, st['pts'])
        # ◻ Giữ đều toggle
        await pg.click('#shSq'); await kind(pg, 'rect')
        await drag(pg, [100, 1400], [300, 1450])
        st = await pg.evaluate(LAST); xs2 = [q['x'] for q in st['pts']]; ys2 = [q['y'] for q in st['pts']]
        check('◻ Giữ đều = square', abs((max(xs2) - min(xs2)) - (max(ys2) - min(ys2))) < 1)
        await pg.click('#shSq')
        n = await pg.evaluate(VEC + '.length')

        # Sửa nét / chép frame / inbetween keep pk/cl/fill
        check('cloneVec keeps the shape fields', await pg.evaluate("(()=>{const c=cloneVec(curFrame().vec); return c[1].cl===1 && c[1].fill.g==='rad' && c[0].pk===1 && c[1].fill!==curFrame().vec[1].fill})()"))
        dup = await pg.evaluate("(async()=>{ const f=curFrame(), g=frameCopyOf(f, false); return g.vec[1].fill && g.vec[1].fill.g })()")
        check('frame copy keeps the gradient', dup == 'rad', dup)
        # Sửa nét: move a point of the rectangle, it stays a filled sharp shape
        await pg.evaluate("setTool('vedit')"); await pg.wait_for_timeout(200)
        await pg.evaluate("(()=>{ S.vdm='point'; vsel.clear(); updVecBar(); })()")
        rid = (await pg.evaluate(VEC))[0]['id']
        # tap inside a filled shape in Sửa nét selects it
        await tap(pg, [330, 430])
        check('Sửa nét: tap inside filled shape selects it', await pg.evaluate(f"vsel.has('{rid}')"))
        await drag(pg, [500, 600], [560, 640])   # corner of the selection box = resize
        st = (await pg.evaluate(VEC))[0]
        check('Sửa nét resized the rectangle', any(abs(q['x'] - 550) < 15 and abs(q['y'] - 650) < 15 for q in st['pts']), st['pts'])
        check('still sharp, closed, filled', st.get('pk') == 1 and st.get('cl') == 1 and st.get('fill') == '#1f9d55')
        # move one inner point of the star
        sid = next(x['id'] for x in await pg.evaluate(VEC) if x.get('sh') == 'star')
        await tap(pg, [400, 900])
        check('star selected', await pg.evaluate(f"vsel.has('{sid}')"))
        P = next(x for x in await pg.evaluate(VEC) if x['id'] == sid)['pts'][1]
        await drag(pg, [P['x'], P['y']], [P['x'] + 30, P['y'] + 40])
        st2 = next(x for x in await pg.evaluate(VEC) if x['id'] == sid)
        check('Sửa nét moved one star point', abs(st2['pts'][1]['x'] - P['x'] - 30) < 3 and abs(st2['pts'][0]['x'] - 400) < 1, st2['pts'][:3])
        check('star still sharp + closed', st2.get('pk') == 1 and st2.get('cl') == 1)

        # eraser cuts a shape into plain lines
        await pg.evaluate("setLayer('vec'); setTool('eraser')"); await pg.wait_for_timeout(200)
        await drag(pg, [180, 450], [230, 450])
        v = await pg.evaluate(VEC)
        cut = [s for s in v if s['id'] == st['id'] or s.get('c') == st['c']]
        check('erased shape = plain lines', len(v) >= n and all('fill' not in s and 'cl' not in s for s in v if s.get('c') == '#1b1b1f' and len(s['pts']) <= 6), [(s.get('sh'), s.get('cl'), len(s['pts'])) for s in v][:4])
        print('after erase', [(s.get('sh'), s.get('fill'), len(s['pts'])) for s in v])
        await undo(pg)
        v = await pg.evaluate(VEC)
        check('undo the erase', v[0].get('fill') == '#1f9d55', [(s.get('sh'), s.get('fill')) for s in v])

        # ZIP round trip
        await pg.evaluate("(()=>{ window._mk = makeZip; makeZip = files => { window._zip = window._mk(files); window._timing = JSON.parse(new TextDecoder().decode(files.find(f=>f.name==='timing.json').data)); return window._zip }; })()")
        await pg.evaluate("(()=>{ exportZip(); })()"); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.dlg').forEach(d=>{const b=d.querySelector('.btns button'); if(b) b.click()})"); await pg.wait_for_timeout(300)
        tv = await pg.evaluate("window._timing.frames[0].vector[1]")
        check('ZIP keeps the gradient', tv and tv.get('cl') == 1 and tv['fill']['g'] == 'rad', tv)
        await pg.evaluate("(async()=>{ await importZip(new File([window._zip], 'a.zip')) })()"); await pg.wait_for_timeout(3000)
        v = await pg.evaluate(VEC)
        check('imported shapes keep fill', len(v) >= 2 and isinstance(v[1].get('fill'), dict) and v[0].get('pk') == 1, [(s.get('sh'), s.get('fill')) for s in v][:2])

        # a finger draws a shape in the Hình tool
        await pg.evaluate("setTool('shape')"); await pg.wait_for_timeout(200)
        n1 = await pg.evaluate(VEC + '.length')
        A = await pg.evaluate(D2S, [200, 200]); B = await pg.evaluate(D2S, [400, 260])
        cdp = await pg.context.new_cdp_session(pg)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': A['x'], 'y': A['y'], 'id': 1}]})
        for k in range(1, 9):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': A['x'] + (B['x'] - A['x']) * k / 8, 'y': A['y'] + (B['y'] - A['y']) * k / 8, 'id': 1}]}); await pg.wait_for_timeout(60)
        # a second finger after 350 ms keeps it square
        await pg.wait_for_timeout(400); C2 = await pg.evaluate(D2S, [900, 900])
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': B['x'], 'y': B['y'], 'id': 1}, {'x': C2['x'], 'y': C2['y'], 'id': 2}]}); await pg.wait_for_timeout(100)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': B['x'] + 2, 'y': B['y'], 'id': 1}, {'x': C2['x'], 'y': C2['y'], 'id': 2}]}); await pg.wait_for_timeout(100)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(300)
        v = await pg.evaluate(VEC)
        check('finger drew a shape', len(v) == n1 + 1, len(v) - n1)
        if len(v) == n1 + 1:
            xs3 = [q['x'] for q in v[-1]['pts']]; ys3 = [q['y'] for q in v[-1]['pts']]
            check('2nd finger = square', abs((max(xs3) - min(xs3)) - (max(ys3) - min(ys3))) < 2, (max(xs3) - min(xs3), max(ys3) - min(ys3)))
        await pg.screenshot(path='cong_cu_hinh_ngang.png')

        # portrait
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(600)
        await pg.click('#shFillBtn'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='cong_cu_hinh_doc.png')
        r = await pg.evaluate("(()=>{const r=document.querySelector('.pop').getBoundingClientRect(); return [r.left, r.right, innerWidth]})()")
        check('portrait popup on screen', r[0] >= 0 and r[1] <= r[2], r)
        await pg.evaluate('closePop()')
        check('no page errors', not errs, errs)
        await b.close()
    print('FAILS', fails)
    print('ERR', fails)

asyncio.run(main())
