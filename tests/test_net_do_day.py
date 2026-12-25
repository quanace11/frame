import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9961'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🖌 Nét có độ dày thay đổi (stroke-width.js): 6 kiểu đầu nét trong bảng bút, nét vector có st.wp theo điểm,
# Sửa nét → 📏 Độ dày (kéo ra/vào theo chiều ngang nét), Kiểu nét… cho nét đang chọn, nét pixel thon đầu, 💾 Bút của tôi
D2S = "([x,y])=>{const m=viewMat(), r=view.getBoundingClientRect(); return {x:r.left+(m[0]*x+m[2]*y+m[4])/DPR, y:r.top+(m[1]*x+m[3]*y+m[5])/DPR}}"
LAST = "(()=>{const v=curFrame().vec; return v[v.length-1]})()"
# số pixel có mực trên cột x của lớp Nét (độ dày nét ngang ở x)
VCOL = "(x => { const c = makeCanvas(W, H), g = c.getContext('2d'); drawVec(g, curFrame().vec); const d = g.getImageData(Math.round(x), 0, 1, H).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; })"
PCOL = "(x => { const d = curFrame().canvas.getContext('2d').getImageData(Math.round(x), 0, 1, H).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; })"
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
async def drag(pg, a, b, steps=24):
    A = await pg.evaluate(D2S, a); B = await pg.evaluate(D2S, b)
    await pg.mouse.move(A['x'], A['y']); await pg.mouse.down()
    for k in range(1, steps + 1): await pg.mouse.move(A['x'] + (B['x'] - A['x']) * k / steps, A['y'] + (B['y'] - A['y']) * k / steps); await pg.wait_for_timeout(16)
    await pg.mouse.up(); await pg.wait_for_timeout(250)
async def prof(pg, k):
    await pg.click('#brushBtn'); await pg.wait_for_timeout(250)
    await pg.click(f'.pop [data-wdp="{k}"]'); await pg.wait_for_timeout(150)
    await pg.evaluate('closePop()'); await pg.wait_for_timeout(100)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9961/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("localStorage.removeItem('fs-mybrush'); setLayer('vec'); setTool('brush'); S.brush = 'pen'; setSize(16); S.smooth = 0")
        W = await pg.evaluate('W'); H = await pg.evaluate('H'); y0 = round(H * 0.3)

        # bảng bút: 6 kiểu đầu nét có hình xem trước
        await pg.click('#brushBtn'); await pg.wait_for_timeout(300)
        n = await pg.evaluate("document.querySelectorAll('.pop [data-wdp]').length")
        check('6 stroke profiles in the brush panel', n == 6, n)
        inked = await pg.evaluate("[...document.querySelectorAll('.pop [data-wdp] canvas')].every(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 120) return true; return false; })")
        check('every profile has a preview', inked)
        await pg.click('.pop [data-wdp="both"]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='net_do_day_bang_but.png')
        await pg.evaluate('closePop()')
        check('Nhọn 2 đầu chosen', await pg.evaluate("S.wprof") == 'both')

        # nét vector Nhọn 2 đầu
        xa, xb = W * 0.15, W * 0.85
        await drag(pg, [xa, y0], [xb, y0])
        st = await pg.evaluate(LAST)
        wp = st.get('wp') or []
        check('vector stroke has a width profile along its length', len(wp) >= 9, len(wp))
        if wp: check('both ends thin, middle full', wp[0] < 0.3 and wp[-1] < 0.3 and max(wp) > 0.9, (wp[0], max(wp), wp[-1]))
        mid = await pg.evaluate(VCOL + f"({W * 0.5})"); near = await pg.evaluate(VCOL + f"({xa + 6})")
        check('drawn thick in the middle, thin at the start', mid > near * 2 and mid >= 12, (mid, near))
        await pg.wait_for_timeout(450); await pg.evaluate('undo()'); await pg.wait_for_timeout(300)
        check('one undo removes it', await pg.evaluate("curFrame().vec.length") == 0)

        # Đều = như cũ (không có wp)
        await prof(pg, 'even'); await drag(pg, [xa, y0], [xb, y0])
        check('Đều keeps the old even stroke', 'wp' not in await pg.evaluate(LAST))
        await pg.evaluate("curFrame().vec = []")
        # Nhọn cuối
        await prof(pg, 'end'); await drag(pg, [xa, y0], [xb, y0]); wp = (await pg.evaluate(LAST)).get('wp') or [0]
        check('Nhọn cuối: thick start, thin end', wp[0] > 0.6 and wp[-1] < 0.2, (wp[0], wp[-1]))
        # Bút dạ vát: ngang đậm hơn chéo theo hướng ngòi
        await pg.evaluate("curFrame().vec = []"); await prof(pg, 'chisel')
        await drag(pg, [xa, y0], [xb, y0]); wh = (await pg.evaluate(LAST)).get('wp') or [0]
        await drag(pg, [W * 0.2, H * 0.6], [W * 0.5, H * 0.6 - W * 0.3]); wd = (await pg.evaluate(LAST)).get('wp') or [0]
        avg = lambda a: sum(a) / len(a)
        check('chisel: direction changes width', abs(avg(wh) - avg(wd)) > 0.25, (avg(wh), avg(wd)))

        # Sửa nét → 📏 Độ dày: kéo ra xa đường giữa = dày ở đó
        await pg.evaluate("curFrame().vec = []"); await prof(pg, 'even')
        await drag(pg, [xa, y0], [xb, y0]); sid = (await pg.evaluate(LAST))['id']
        w0 = await pg.evaluate(VCOL + f"({W * 0.5})")
        await pg.evaluate("setTool('vedit')"); await pg.wait_for_timeout(200)
        await pg.click('[data-vdm="wid"]'); await pg.wait_for_timeout(200)
        check('width mode shows the profile picker', await pg.evaluate("!$('#wdProf').hidden"))
        await drag(pg, [W * 0.5, y0 + 2], [W * 0.5, y0 + 26], steps=12)
        st = await pg.evaluate(LAST); w1 = await pg.evaluate(VCOL + f"({W * 0.5})"); wfar = await pg.evaluate(VCOL + f"({xa + W * 0.08})")
        print('vs', await pg.evaluate('vs'), st.get('wp', [])[::8])
        check('drag outward by 24 thickens there (8 + 24 = half 32)', abs(w1 - 64) <= 4, (w0, w1))
        check('far part keeps its width', abs(wfar - w0) <= 2, (w0, wfar))
        check('same stroke, selected', st['id'] == sid and await pg.evaluate(f"vsel.has('{sid}')"))
        A = await pg.evaluate(D2S, [W * 0.5, y0 + 2]); B = await pg.evaluate(D2S, [W * 0.5, y0 - 28]); await pg.mouse.move(A['x'], A['y']); await pg.mouse.down()
        for k in range(1, 7): await pg.mouse.move(A['x'], A['y'] + (B['y'] - A['y']) * k / 6); await pg.wait_for_timeout(16)
        await pg.screenshot(path='net_do_day_sua.png'); await pg.mouse.up(); await pg.wait_for_timeout(250)
        w2 = await pg.evaluate(VCOL + f"({W * 0.5})")
        check('drag inward by 30 thins it (half 2)', w2 <= 8, (w1, w2))
        await pg.wait_for_timeout(450); await pg.evaluate('undo()'); await pg.wait_for_timeout(300)
        check('undo restores the previous width', abs(await pg.evaluate(VCOL + f"({W * 0.5})") - w1) <= 2)
        # Kiểu nét… cho nét đang chọn
        await pg.select_option('#wdProf', 'belly'); await pg.wait_for_timeout(300)
        wp = (await pg.evaluate(LAST)).get('wp') or [1]
        check('Kiểu nét… applies Phồng giữa to the selection', wp[0] < 0.4 and max(wp) > 0.9, (wp[0], max(wp)))
        # chép frame / lưu ZIP giữ wp
        cp = await pg.evaluate("(() => { const c = frameCopyOf(curFrame()); return c.vec[c.vec.length - 1].wp; })()")
        check('frame copy keeps the widths', cp == wp)
        check('vecXtra keeps wp (save, ZIP, inbetween)', await pg.evaluate("!!vecXtra({ wp: [1, 2] }).wp"))
        # nét cũ không có wp vẫn vẽ như trước; wp lệch số điểm (chèn điểm) vẫn vẽ được
        ok = await pg.evaluate("(() => { const st = curFrame().vec[0]; st.pts.splice(1, 0, { x: st.pts[0].x + 3, y: st.pts[0].y }); requestRender(); const c = makeCanvas(W, H); drawVec(c.getContext('2d'), curFrame().vec); return true; })()")
        check('wp survives inserted points', ok)
        await pg.evaluate("S.vdm = 'point'; saveSettings(); updVecBar()")

        # lớp Nhân vật (pixel): Nhọn 2 đầu = đầu nét thon
        await pg.evaluate("setLayer('char'); setTool('brush'); setSize(20)"); await prof(pg, 'both')
        await drag(pg, [xa, H * 0.7], [xb, H * 0.7])
        ps = await pg.evaluate(PCOL + f"({xa + 3})"); pm = await pg.evaluate(PCOL + f"({W * 0.5})")
        check('pixel brush tapers the start', pm > ps * 1.6 and pm > 8, (ps, pm))

        # 💾 Bút của tôi
        await pg.evaluate("S.brush = 'ink'; setSize(9); S.smooth = 0.3; saveSettings()")
        await pg.click('#brushBtn'); await pg.wait_for_timeout(250)
        await pg.click('.pop [data-mybsave]'); await pg.wait_for_timeout(300)
        await pg.fill('#mybName', 'Viền'); await pg.click('.dlg .btn.primary'); await pg.wait_for_timeout(300)
        await pg.evaluate('closePop()'); await pg.click('#brushBtn'); await pg.wait_for_timeout(250)
        lst = await pg.evaluate("JSON.parse(localStorage.getItem('fs-mybrush') || '[]')")
        check('my brush saved', len(lst) == 1 and lst[0]['name'] == 'Viền' and lst[0]['brush'] == 'ink' and lst[0]['prof'] == 'both' and lst[0]['size'] == 9, lst)
        check('chip shown in the panel', await pg.evaluate("document.querySelectorAll('.pop [data-myb]').length") == 1)
        await pg.evaluate("closePop(); S.brush = 'pencil'; S.wprof = 'even'; setSize(40); S.smooth = 0; saveSettings()")
        await pg.click('#brushBtn'); await pg.wait_for_timeout(250)
        await pg.click('.pop [data-myb]'); await pg.wait_for_timeout(200)
        got = await pg.evaluate("[S.brush, S.wprof, S.size, S.smooth]")
        check('tap = brush comes back', got == ['ink', 'both', 9, 0.3], got)
        check('panel marks the profile', await pg.evaluate("document.querySelector('.pop [data-wdp=both]').classList.contains('on')"))
        await pg.click('.pop [data-mybdel]'); await pg.wait_for_timeout(200)
        check('✕ deletes', await pg.evaluate("JSON.parse(localStorage.getItem('fs-mybrush')).length") == 0)
        await pg.click('.pop [data-mybback]'); await pg.wait_for_timeout(200)
        check('↶ Lấy lại brings it back', await pg.evaluate("JSON.parse(localStorage.getItem('fs-mybrush')).length") == 1)
        await pg.evaluate('closePop()')
        # 🔎 tìm tính năng
        check('find: "độ dày nét"', await pg.evaluate("fdSearch('độ dày nét').some(f => f.id === 'strokewidth')"))

        # ảnh mẫu: 6 kiểu đầu nét ở lớp Nét
        await pg.evaluate("setLayer('vec'); setTool('brush'); curFrame().vec = []; curFrame().canvas.getContext('2d').clearRect(0, 0, W, H); setSize(30); fitView(); requestRender()")
        for i, k in enumerate(['even', 'both', 'end', 'belly', 'ink', 'chisel']):
            await prof(pg, k); yy = H * (0.18 + 0.12 * i)
            A = await pg.evaluate(D2S, [W * 0.12, yy]); await pg.mouse.move(A['x'], A['y']); await pg.mouse.down()
            for j in range(1, 31):
                t = j / 30; B = await pg.evaluate(D2S, [W * (0.12 + 0.76 * t), yy - H * 0.035 * __import__('math').sin(t * 6.283)])
                await pg.mouse.move(B['x'], B['y']); await pg.wait_for_timeout(12)
            await pg.mouse.up(); await pg.wait_for_timeout(200)
        await pg.evaluate("zoomStep(1); zoomStep(1); requestRender()"); await pg.wait_for_timeout(400)
        await pg.screenshot(path='net_do_day_mau.png')
        if fails: errs.append('fails: ' + ', '.join(fails))
        print('ERR', errs)
        await b.close()
asyncio.run(main())
