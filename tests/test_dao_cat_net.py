import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9962'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# ✂ Dao cắt · 🔗 Nối · ⊕ Gộp hình · 〰 Bớt điểm (vec-knife.js) ở Sửa nét của lớp Nét
D2S = "([x,y])=>{const m=viewMat(), r=view.getBoundingClientRect(); return {x:r.left+(m[0]*x+m[2]*y+m[4])/DPR, y:r.top+(m[1]*x+m[3]*y+m[5])/DPR}}"
LAST = "(()=>{const v=curFrame().vec; return v[v.length-1]})()"
# số pixel có mực trên cột x của lớp Nét (độ dày nét ngang ở x)
VCOL = "(x => { const c = makeCanvas(W, H), g = c.getContext('2d'); drawVec(g, curFrame().vec); const d = g.getImageData(Math.round(x), 0, 1, H).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; })"
PCOL = "(x => { const d = curFrame().canvas.getContext('2d').getImageData(Math.round(x), 0, 1, H).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; })"
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
async def drag(pg, a, b, steps=12, shot=None):
    A = await pg.evaluate(D2S, a); B = await pg.evaluate(D2S, b)
    await pg.mouse.move(A['x'], A['y']); await pg.mouse.down()
    for k in range(1, steps + 1): await pg.mouse.move(A['x'] + (B['x'] - A['x']) * k / steps, A['y'] + (B['y'] - A['y']) * k / steps); await pg.wait_for_timeout(16)
    if shot: await pg.wait_for_timeout(100); await pg.screenshot(path=shot)
    await pg.mouse.up(); await pg.wait_for_timeout(250)
async def undo(pg):
    await pg.wait_for_timeout(450); await pg.evaluate('undo()'); await pg.wait_for_timeout(300)
VEC = "curFrame().vec.map(s => ({id: s.id, n: s.pts.length, cl: !!s.cl, fill: !!s.fill, wp: s.wp ? s.wp.length : 0, x0: Math.min(...s.pts.map(q => q.x)), x1: Math.max(...s.pts.map(q => q.x)), y0: Math.min(...s.pts.map(q => q.y)), y1: Math.max(...s.pts.map(q => q.y))}))"
async def setvec(pg, js):
    await pg.evaluate("(() => { const f = curFrame(); f.vec = " + js + "; vsel.clear(); updVecBar(); requestRender(); })()"); await pg.wait_for_timeout(150)
async def mode(pg, m):
    await pg.click(f'[data-vdm="{m}"]'); await pg.wait_for_timeout(150)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9962/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("setLayer('vec'); setTool('vedit')"); await pg.wait_for_timeout(200)
        W = await pg.evaluate('W'); H = await pg.evaluate('H')
        for m in ['knife', 'join']: check(f'{m} button in Sửa nét', await pg.is_visible(f'[data-vdm="{m}"]'))
        check('Bớt điểm button', await pg.is_visible('#vkReduce'))

        # ✂ Cắt: nét ngang có độ dày thay đổi
        await setvec(pg, f"[{{id: 'h1', c: '#222', w: 12, wp: [0.2, 1, 1, 1, 1, 1, 1, 1, 0.2], pts: [0.2, 0.35, 0.5, 0.65, 0.8].map(t => ({{x: {W} * t, y: {H} * 0.3}}))}}]")
        await mode(pg, 'knife')
        await drag(pg, [W * 0.55, H * 0.25], [W * 0.55, H * 0.35], shot='dao_cat_keo.png')
        v = await pg.evaluate(VEC)
        check('knife splits the stroke in 2', len(v) == 2, v)
        if len(v) == 2:
            check('first piece keeps the id, cut at the line', v[0]['id'] == 'h1' and abs(v[0]['x1'] - W * 0.55) < 1 and abs(v[1]['x0'] - W * 0.55) < 1, v)
            check('widths sliced for each piece', v[0]['wp'] >= 9 and v[1]['wp'] >= 9)
            wps = await pg.evaluate("curFrame().vec.map(s => [s.wp[0], s.wp[s.wp.length - 1]])")
            check('thin ends stay at the outer ends', wps[0][0] < 0.3 and wps[1][1] < 0.3 and wps[0][1] > 0.9 and wps[1][0] > 0.9, wps)
        await undo(pg); check('one undo joins it back', len(await pg.evaluate(VEC)) == 1)
        await drag(pg, [W * 0.1, H * 0.6], [W * 0.9, H * 0.62])
        check('a cut that misses changes nothing', len(await pg.evaluate(VEC)) == 1)
        # hình kín: cắt qua giữa → 2 nét hở, bỏ tô
        await setvec(pg, f"[{{id: 'c1', c: '#222', w: 6, cl: 1, fill: '#ffcc00', pts: Array.from({{length: 16}}, (_, i) => ({{x: {W} * 0.5 + Math.cos(i / 16 * 6.283) * {W} * 0.15, y: {H} * 0.5 + Math.sin(i / 16 * 6.283) * {W} * 0.15}}))}}]")
        await drag(pg, [W * 0.3, H * 0.5 - 3], [W * 0.7, H * 0.5 + 3])
        v = await pg.evaluate(VEC)
        check('closed shape cut twice = 2 open pieces, no fill', len(v) == 2 and not any(s['cl'] or s['fill'] for s in v), v)

        # 🔗 Nối
        await setvec(pg, f"[{{id: 'a', c: '#222', w: 8, pts: [{{x: {W}*0.2, y: {H}*0.5}}, {{x: {W}*0.3, y: {H}*0.48}}, {{x: {W}*0.4, y: {H}*0.5}}]}}, {{id: 'b', c: '#e11', w: 8, pts: [{{x: {W}*0.45, y: {H}*0.5}}, {{x: {W}*0.6, y: {H}*0.52}}, {{x: {W}*0.7, y: {H}*0.5}}]}}]")
        await mode(pg, 'join')
        await drag(pg, [W * 0.4, H * 0.5], [W * 0.452, H * 0.501], shot='dao_cat_noi.png')
        v = await pg.evaluate(VEC)
        check('join: two strokes become one', len(v) == 1 and v[0]['id'] == 'a' and v[0]['n'] == 6 and abs(v[0]['x1'] - W * 0.7) < 1, v)
        await undo(pg); check('undo splits them again', len(await pg.evaluate(VEC)) == 2)
        # nối ngược đầu: đầu của b vào đầu của a
        await drag(pg, [W * 0.7, H * 0.5], [W * 0.2, H * 0.5])
        v = await pg.evaluate(VEC); check('joining start ends flips one stroke', len(v) == 1 and abs(v[0]['x0'] - W * 0.2) < 1 and abs(v[0]['x1'] - W * 0.7) < 1, v)
        # khép kín: 2 đầu của cùng 1 nét
        await setvec(pg, f"[{{id: 'u', c: '#222', w: 8, pts: [{{x: {W}*0.3, y: {H}*0.3}}, {{x: {W}*0.3, y: {H}*0.5}}, {{x: {W}*0.7, y: {H}*0.5}}, {{x: {W}*0.7, y: {H}*0.3}}]}}]")
        await drag(pg, [W * 0.7, H * 0.3], [W * 0.3, H * 0.3])
        v = await pg.evaluate(VEC); check('both ends of one stroke = closed', len(v) == 1 and v[0]['cl'], v)
        await drag(pg, [W * 0.5, H * 0.8], [W * 0.6, H * 0.8])
        check('drag from empty space does nothing', len(await pg.evaluate(VEC)) == 1)

        # ⊕ Gộp hình
        R = lambda i, x0, y0, x1, y1: f"{{id: '{i}', c: '#222', w: 4, cl: 1, pk: 1, fill: '#4cc9f0', pts: [{{x: {W}*{x0}, y: {H}*{y0}}}, {{x: {W}*{x1}, y: {H}*{y0}}}, {{x: {W}*{x1}, y: {H}*{y1}}}, {{x: {W}*{x0}, y: {H}*{y1}}}]}}"
        await setvec(pg, "[" + R('r1', 0.2, 0.3, 0.5, 0.5) + "," + R('r2', 0.4, 0.4, 0.7, 0.6) + "]")
        await pg.evaluate("S.vdm = 'move'; vsel.add('r1'); vsel.add('r2'); updVecBar()")
        check('Gộp hình enabled with 2 shapes', await pg.evaluate("!$('#vkUnion').hidden"))
        await pg.click('#vkUnion'); await pg.wait_for_timeout(300)
        v = await pg.evaluate(VEC)
        check('union = 1 closed shape over both', len(v) == 1 and v[0]['cl'] and v[0]['fill'] and abs(v[0]['x0'] - W*0.2) < 2 and abs(v[0]['x1'] - W*0.7) < 2 and abs(v[0]['y0'] - H*0.3) < 2 and abs(v[0]['y1'] - H*0.6) < 2, v)
        if len(v) == 1: check('L-shaped outline keeps its corners (≈ 8 points)', 6 <= v[0]['n'] <= 14, v[0]['n'])
        inside = await pg.evaluate(f"(() => {{ const c = makeCanvas(W, H), g = c.getContext('2d'); drawVec(g, curFrame().vec); const a = (x, y) => g.getImageData(Math.round(x), Math.round(y), 1, 1).data[3]; return [a(W*0.25, H*0.35), a(W*0.65, H*0.55), a(W*0.65, H*0.33), a(W*0.25, H*0.57)]; }})()")
        check('filled where either shape was, empty in the notches', inside[0] > 200 and inside[1] > 200 and inside[2] == 0 and inside[3] == 0, inside)
        await undo(pg); check('undo brings both shapes back', len(await pg.evaluate(VEC)) == 2)
        await setvec(pg, "[" + R('r1', 0.1, 0.1, 0.2, 0.2) + "," + R('r2', 0.6, 0.6, 0.7, 0.7) + "]")
        await pg.evaluate("vsel.add('r1'); vsel.add('r2'); updVecBar()")
        ok = await pg.evaluate("vkUnion()")
        check('shapes that do not touch are refused', ok is False and len(await pg.evaluate(VEC)) == 2)

        # 〰 Bớt điểm
        await setvec(pg, f"[{{id: 's', c: '#222', w: 6, pts: Array.from({{length: 200}}, (_, i) => ({{x: {W} * (0.15 + 0.7 * i / 199), y: {H} * 0.5 + Math.sin(i / 199 * 9) * {H} * 0.08}}))}}]")
        await pg.evaluate("vsel.add('s'); updVecBar()")
        await pg.click('#vkReduce'); await pg.wait_for_timeout(250)
        await pg.evaluate("(() => { const r = $('#vkRed'); r.value = 55; r.dispatchEvent(new Event('input')); })()"); await pg.wait_for_timeout(200)
        n1 = (await pg.evaluate(VEC))[0]['n']; info = await pg.evaluate("document.querySelector('.vkInfo').textContent")
        check('slider reduces points live', 4 < n1 < 80, (n1, info))
        await pg.screenshot(path='dao_cat_bot_diem.png')
        await pg.evaluate("(() => { const r = $('#vkRed'); r.value = 0; r.dispatchEvent(new Event('input')); })()")
        check('back to 0 = all points again', (await pg.evaluate(VEC))[0]['n'] == 200)
        await pg.evaluate("(() => { const r = $('#vkRed'); r.value = 55; r.dispatchEvent(new Event('input')); })()")
        await pg.click('#vkRedOk'); await pg.wait_for_timeout(200)
        check('✓ Xong keeps it', (await pg.evaluate(VEC))[0]['n'] == n1)
        await undo(pg); check('one undo restores every point', (await pg.evaluate(VEC))[0]['n'] == 200)
        check('find: "cắt nét"', await pg.evaluate("fdSearch('cắt nét').some(f => f.id === 'vecknife')"))
        await pg.evaluate("S.vdm = 'point'; saveSettings()")

        if fails: errs.append('fails: ' + ', '.join(fails))
        print('ERR', errs)
        await b.close()
asyncio.run(main())
