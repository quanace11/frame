# ✒ Bút Bézier có tay cầm: chạm = điểm góc, kéo = điểm cong, khép / Enter / chạm điểm cuối = xong (1 bước undo),
# sửa điểm neo + tay cầm, bzSync giữ tay cầm khi cả nét bị dời/co, Esc / ⌫, chọn nét, màn dọc.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9911'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
        await pg.goto('http://localhost:9911/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("localStorage.removeItem('fs-shape'); setTool('shape')"); await pg.wait_for_timeout(250)
        await kind(pg, 'pen')
        check('pen kind chosen', await pg.evaluate("shOpt.kind") == 'pen')
        check('kind button says Bézier', 'Bézier' in await pg.inner_text('#shKindBtn'))

        # 3 điểm: góc, cong (kéo), góc → chạm điểm đầu = khép kín
        await tap(pg, (200, 300))
        check('drawing started, ✓ Xong shown', await pg.evaluate("!!BZ && BZ.nodes.length===1") and await pg.is_visible('#bzDone'))
        await drag(pg, (600, 300), (700, 480))
        await tap(pg, (400, 800))
        n = await pg.evaluate("BZ.nodes.length")
        check('3 nodes, nothing saved yet', n == 3 and await pg.evaluate(VEC + '.length') == 0, n)
        q1 = await pg.evaluate("BZ.nodes[1]")
        check('dragged node is curved with mirrored handles', not q1.get('c') and abs(q1['ox'] - 700) < 3 and abs(q1['ix'] - 500) < 3 and abs(q1['iy'] - 120) < 3, q1)
        check('corner node has no handles', await pg.evaluate("!!BZ.nodes[0].c && !!BZ.nodes[2].c"))
        await tap(pg, (205, 305))
        st = await pg.evaluate(LAST)
        check('closing makes one closed Bézier stroke', st and st.get('cl') and st.get('pk') and st.get('sh') == 'pen' and len(st['bz']) == 3, st and {k: st[k] for k in st if k != 'pts'})
        check('curve is sampled densely', len(st['pts']) > 20, len(st['pts']))
        check('drawing ended', await pg.evaluate("!BZ") and not await pg.is_visible('#bzDone'))
        # the curve bulges past the straight segment: some point right of x=600 near y≈300..480
        far = max(q['x'] for q in st['pts'])
        check('curve bulges toward the handle', far > 620, far)
        mid = st['pts'][len(st['pts']) // 4]
        px = await pg.evaluate(PIX, [mid['x'], mid['y']])
        check('curve is drawn', px[3] > 0, px)
        check('selected after finishing', await pg.evaluate("SH.cur && SH.cur.id") == st['id'])

        await undo(pg)
        check('undo removes it in one step', await pg.evaluate(VEC + '.length') == 0)
        await pg.evaluate('redo()'); await pg.wait_for_timeout(300)
        check('redo brings it back with handles', await pg.evaluate(LAST + '.bz.length') == 3)
        await pg.evaluate("SH.cur={f:curFrame(), id:curFrame().vec[0].id}; requestRender()"); await pg.wait_for_timeout(150)

        # sửa: kéo tay cầm ra của điểm cong → tay kia xoay theo, giữ độ dài
        await drag(pg, (700, 480), (800, 300))
        q = await pg.evaluate(LAST + '.bz[1]')
        L0 = ((600 - 500) ** 2 + (300 - 120) ** 2) ** 0.5
        L1 = ((600 - q['ix']) ** 2 + (300 - q['iy']) ** 2) ** 0.5
        check('handle moved', abs(q['ox'] - 800) < 3 and abs(q['oy'] - 300) < 3, q)
        check('other handle mirrored, same length', abs(q['iy'] - 300) < 3 and q['ix'] < 600 and abs(L1 - L0) < 3, (q, L0, L1))
        far2 = max(p['x'] for p in await pg.evaluate(LAST + '.pts'))
        check('curve follows the handle', far2 > far + 10, (far, far2))
        await undo(pg)
        check('undo handle drag', abs(await pg.evaluate(LAST + '.bz[1].ox') - 700) < 3)
        # kéo điểm neo: 2 tay cầm đi theo
        await pg.evaluate("SH.cur={f:curFrame(), id:curFrame().vec[0].id}"); await pg.wait_for_timeout(100)
        await drag(pg, (400, 800), (460, 860))
        q2 = await pg.evaluate(LAST + '.bz[2]')
        check('anchor moved', abs(q2['x'] - 460) < 3 and abs(q2['y'] - 860) < 3, q2)
        await drag(pg, (600, 300), (640, 340))
        q3 = await pg.evaluate(LAST + '.bz[1]')
        check('anchor drag carries handles', abs(q3['x'] - 640) < 3 and abs(q3['ox'] - 740) < 3 and abs(q3['iy'] - 160) < 3, q3)

        # dời / co cả nét bằng công cụ khác → bzSync giữ tay cầm
        ok = await pg.evaluate("""(()=>{const st=curFrame().vec[0]; const b0=st.bz.map(q=>({...q}));
          st.pts=st.pts.map(q=>({x:q.x*1.5+30, y:q.y*1.5-20})); const ok=bzSync(st);
          return ok && Math.abs(st.bz[1].x-(b0[1].x*1.5+30))<0.01 && Math.abs(st.bz[1].oy-(b0[1].oy*1.5-20))<0.01})()""")
        check('scaled + moved stroke keeps its handles (affine)', ok)
        broke = await pg.evaluate("(()=>{const st=curFrame().vec[0]; st.pts[5]={x:st.pts[5].x+40,y:st.pts[5].y}; const r=bzSync(st); return [r, 'bz' in st]})()")
        check('point edited by hand → plain stroke', broke == [False, False], broke)

        # nét hở: Enter = xong; ⌫ bỏ điểm; Esc huỷ
        c0 = await pg.evaluate(VEC + '.length')
        await tap(pg, (200, 1200)); await drag(pg, (500, 1300), (600, 1200)); await tap(pg, (800, 1500)); await tap(pg, (900, 1600))
        await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(100)
        check('backspace removes the last node', await pg.evaluate("BZ.nodes.length") == 3)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        st2 = await pg.evaluate(LAST)
        check('Enter finishes an open path', await pg.evaluate(VEC + '.length') == c0 + 1 and not st2.get('cl') and len(st2['bz']) == 3)
        await tap(pg, (200, 1700)); await tap(pg, (500, 1750))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        check('Esc cancels', await pg.evaluate("!BZ") and await pg.evaluate(VEC + '.length') == c0 + 1)
        # tap last node = finish
        await tap(pg, (200, 1700)); await tap(pg, (500, 1750)); await tap(pg, (502, 1752))
        check('tap last node finishes', await pg.evaluate(VEC + '.length') == c0 + 2)
        # chạm nét Bézier = chọn
        await pg.evaluate("SH.cur=null")
        pt = st2['bz'][2]
        await tap(pg, (pt['x'], pt['y']))
        check('tap a Bézier stroke selects it', await pg.evaluate("SH.cur && SH.cur.id") == st2['id'] and await pg.evaluate("!BZ"))
        check('copies keep bz', await pg.evaluate("cloneVec(curFrame().vec).some(s=>s.bz && s.bz.length===3)"))
        check('🔎 finds the pen', 'bezpen' in await pg.evaluate("fdSearch('bezier').map(f=>f.id)"))
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(300)
        await tap(pg, (300, 500)); await tap(pg, (500, 600)); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        check('portrait works', await pg.evaluate(VEC + '.length') == c0 + 3)
        await b.close()
    check('no page errors', not errs, errs)

asyncio.run(main())
print('ERR', fails)
