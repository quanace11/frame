# ◐ Trừ / Giao hình kín (lớp Nét → Sửa nét): ⊖ hình dưới bị hình trên khoét (giữ lỗ, tô evenodd, có thể thành nhiều hình),
# ⊗ phần chung, ⊕ Gộp giữ lỗ; dao cắt hình có lỗ cắt từng viền; chạm vào lỗ không trúng hình; 1 bước undo.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9916'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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

async def alpha(pg, pts):
    return await pg.evaluate("(P)=>{const c=makeCanvas(W,H), g=c.getContext('2d'); drawVec(g, curFrame().vec); return P.map(([x,y])=>g.getImageData(Math.round(x),Math.round(y),1,1).data[3])}", pts)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9916/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("setLayer('vec'); setTool('vedit'); S.vdm='move'"); await pg.wait_for_timeout(200)
        W = await pg.evaluate('W'); H = await pg.evaluate('H')
        R = lambda i, x0, y0, x1, y1, col='#4cc9f0': f"{{id: '{i}', c: '#222', w: 4, cl: 1, pk: 1, fill: '{col}', pts: [{{x: {W}*{x0}, y: {H}*{y0}}}, {{x: {W}*{x1}, y: {H}*{y0}}}, {{x: {W}*{x1}, y: {H}*{y1}}}, {{x: {W}*{x0}, y: {H}*{y1}}}]}}"
        async def two(a, b):
            await setvec(pg, "[" + a + "," + b + "]")
            await pg.evaluate("for (const s of curFrame().vec) vsel.add(s.id); updVecBar()"); await pg.wait_for_timeout(100)

        # ⊖ Trừ: lỗ giữa hình
        await two(R('a', 0.2, 0.2, 0.8, 0.6), R('b', 0.4, 0.3, 0.6, 0.5, '#f00'))
        check('◐ button shows with 2 shapes', await pg.is_visible('#vkBool'))
        await pg.click('#vkBool'); await pg.wait_for_timeout(200)
        await pg.click('.pop [data-vkb=sub]'); await pg.wait_for_timeout(300)
        v = await pg.evaluate("curFrame().vec.map(s=>({id:s.id, hs:s.hs||null, n:s.pts.length, fill:s.fill, cl:!!s.cl}))")
        check('subtract = 1 shape with 1 hole', len(v) == 1 and v[0]['hs'] and len(v[0]['hs']) == 1 and v[0]['id'] == 'a' and v[0]['fill'] == '#4cc9f0', v)
        al = await alpha(pg, [[W*0.5, H*0.4], [W*0.3, H*0.4], [W*0.5, H*0.25], [W*0.9, H*0.4]])
        check('hole is empty, ring is filled', al[0] == 0 and al[1] > 200 and al[2] > 200 and al[3] == 0, al)
        check('no line across the hole', (await alpha(pg, [[W*0.45, H*0.4], [W*0.55, H*0.45]])) == [0, 0])
        check('tap in hole does not hit the shape', await pg.evaluate(f"strokeDist(curFrame().vec[0], {{x:{W}*0.5, y:{H}*0.4}}) > 20"))
        check('copies keep the hole', await pg.evaluate("cloneVec(curFrame().vec)[0].hs.length") == 1)
        await undo(pg)
        check('undo brings both shapes back', await pg.evaluate("curFrame().vec.length") == 2)

        # ✂ dao cắt hình có lỗ: không có đường nối giữa 2 viền
        await pg.evaluate("vsel.clear(); for (const s of curFrame().vec) vsel.add(s.id); vkBool('sub')"); await pg.wait_for_timeout(200)
        await pg.evaluate(f"vsel.clear(); vkCut(curFrame(), {{x:{W}*0.1, y:{H}*0.4}}, {{x:{W}*0.9, y:{H}*0.4}})"); await pg.wait_for_timeout(150)
        v = await pg.evaluate("curFrame().vec.map(s=>({n:s.pts.length, hs:s.hs||null, fill:!!s.fill, ys:s.pts.map(q=>q.y)}))")
        check('knife splits each outline separately', len(v) >= 4 and all(not s['hs'] and not s['fill'] for s in v), [(s['n'], s['hs']) for s in v])

        # ⊖ cắt đôi = 2 hình
        await two(R('a', 0.2, 0.2, 0.8, 0.6), R('b', 0.45, 0.1, 0.55, 0.7, '#f00'))
        ok = await pg.evaluate("vkBool('sub')")
        v = await pg.evaluate(VEC)
        check('subtract through the middle = 2 shapes', ok and len(v) == 2 and all(s['cl'] for s in v), v)
        await undo(pg)
        # ⊗ Giao
        await two(R('a', 0.2, 0.2, 0.5, 0.5), R('b', 0.4, 0.4, 0.7, 0.7, '#f00'))
        ok = await pg.evaluate("vkBool('int')")
        v = await pg.evaluate(VEC)
        check('intersect = the shared square', ok and len(v) == 1 and abs(v[0]['x0'] - W*0.4) < 2 and abs(v[0]['x1'] - W*0.5) < 2 and abs(v[0]['y0'] - H*0.4) < 2 and abs(v[0]['y1'] - H*0.5) < 2, v)
        await two(R('a', 0.1, 0.1, 0.2, 0.2), R('b', 0.6, 0.6, 0.7, 0.7))
        check('intersect of apart shapes is refused', await pg.evaluate("vkBool('int')") is False and await pg.evaluate("curFrame().vec.length") == 2)
        await two(R('a', 0.4, 0.4, 0.5, 0.5), R('b', 0.2, 0.2, 0.7, 0.7))
        check('subtract that removes all is refused', await pg.evaluate("vkBool('sub')") is False)

        # ⊕ Gộp giữ lỗ của hình có lỗ
        await two(R('a', 0.2, 0.2, 0.8, 0.6), R('b', 0.4, 0.3, 0.6, 0.5, '#f00'))
        await pg.evaluate("vkBool('sub')"); await pg.wait_for_timeout(100)
        await pg.evaluate(f"curFrame().vec.push({R('c', 0.7, 0.5, 0.9, 0.7)}); vsel.clear(); for (const s of curFrame().vec) vsel.add(s.id); updVecBar()")
        ok = await pg.evaluate("vkUnion()")
        v = await pg.evaluate("curFrame().vec.map(s=>({hs:s.hs||null}))")
        check('union keeps the hole', ok and len(v) == 1 and v[0]['hs'] and len(v[0]['hs']) == 1, v)
        check('hole still empty after union', (await alpha(pg, [[W*0.5, H*0.4], [W*0.85, H*0.65]])) [0] == 0)
        # Sửa nét dời cả hình: lỗ đi theo (cùng mảng pts)
        await pg.evaluate("(()=>{const s=curFrame().vec[0]; s.pts=s.pts.map(q=>({x:q.x+50,y:q.y})); requestRender()})()")
        check('moved shape keeps the hole', (await alpha(pg, [[W*0.5 + 50, H*0.4]]))[0] == 0)
        check('🔎 finds subtract', 'vkbool' in await pg.evaluate("fdSearch('tru hinh').map(f=>f.id)"))
        await pg.screenshot(path='tru_giao_hinh.png')
        await b.close()
    check('no page errors', not errs, errs)

asyncio.run(main())
print('ERR', fails)
