# 🪞 Lật khung nhìn + 📌 Ảnh tham khảo (roadmap 59): lật chỉ đổi cách nhìn (bút vẫn vẽ đúng chỗ chạm, bài vẽ không đổi),
# nhãn "Đang lật"; thẻ ảnh tham khảo 1–4 ảnh, kéo dời / đổi cỡ, lưu theo dự án.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9998'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
PEN='''async ([pts])=>{const v=document.getElementById('view');const r=v.getBoundingClientRect();
  const mk=(ty,x,y,p)=>new PointerEvent(ty,{pointerId:7,pointerType:'pen',clientX:r.left+x,clientY:r.top+y,pressure:p,buttons:1,bubbles:true,cancelable:true});
  v.dispatchEvent(mk('pointerdown',pts[0][0],pts[0][1],0.7)); for(let i=1;i<pts.length;i++){v.dispatchEvent(mk('pointermove',pts[i][0],pts[i][1],0.7)); await new Promise(r=>setTimeout(r,4));}
  v.dispatchEvent(mk('pointerup',pts.at(-1)[0],pts.at(-1)[1],0));}'''
D2S = "(([x,y])=>{const m=viewMat();return [(m[0]*x+m[2]*y+m[4])/DPR,(m[1]*x+m[3]*y+m[5])/DPR]})"
A = "(([x,y])=>{const c=curFrame().canvas; return c.getContext('2d').getImageData(x,y,1,1).data[3]})"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9998/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        check('flip button in the view cluster', await pg.evaluate("!!document.getElementById('flipBtn').closest('#zoomBox')"))
        s0 = await pg.evaluate(D2S, [200, 600])
        await pg.click('#flipBtn'); await pg.wait_for_timeout(300)
        st = await pg.evaluate("[vf, viewMat()[0] < 0, !document.getElementById('flipBadge').hidden, document.getElementById('flipBtn').classList.contains('on')]")
        check('flipped: mirrored view + badge + button on', st == [-1, True, True, True], st)
        s1 = await pg.evaluate(D2S, [200, 600])
        check('the point moved to the other side of the screen', abs(s1[0] - s0[0]) > 100, [s0, s1])
        rt = await pg.evaluate("(()=>{const m=viewMat(), x=300, y=700, px=m[0]*x+m[2]*y+m[4], py=m[1]*x+m[3]*y+m[5]; return scrToDoc(px, py)})()")
        check('screen → frame point round trip', abs(rt['x'] - 300) < 0.01 and abs(rt['y'] - 700) < 0.01, rt)
        # the pen draws where it touches
        await pg.evaluate("setTool('brush'); S.brush='pen'; S.size=12; setColor('#000000')")
        pts = [await pg.evaluate(D2S, [180 + k * 4, 600]) for k in range(12)]
        await pg.evaluate(PEN, [pts]); await pg.wait_for_timeout(300)
        check('pen lands on the touched frame point', await pg.evaluate(A, [200, 600]) > 200 and await pg.evaluate(A, [1080 - 200, 600]) == 0)
        await pg.click('#flipBadge'); await pg.wait_for_timeout(300)
        check('tap the badge = back to normal, drawing kept', await pg.evaluate("vf") == 1 and await pg.evaluate("document.getElementById('flipBadge').hidden") and await pg.evaluate(A, [200, 600]) > 200)
        # 📌 reference board
        await pg.evaluate("rbToggle(true)"); await pg.wait_for_timeout(200)
        check('card shows (empty hint)', await pg.evaluate("!document.getElementById('rbCard').hidden && !document.querySelector('#rbCard .rbEmpty').hidden"))
        n = await pg.evaluate("""(async()=>{ const mk=async(col)=>{ const c=document.createElement('canvas'); c.width=300; c.height=400; const g=c.getContext('2d'); g.fillStyle=col; g.fillRect(0,0,300,400); const bl=await new Promise(r=>c.toBlob(r,'image/png')); return new File([bl], col+'.png', {type:'image/png'}); };
          return await rbAdd([await mk('#ff0000'), await mk('#00a0ff')]); })()""")
        await pg.wait_for_timeout(500)
        check('2 pictures added', n == 2 and await pg.evaluate("S.refs.imgs.length") == 2 and await pg.text_content('#rbCard .rbN') == '1/2')
        px = await pg.evaluate("(()=>{const c=document.querySelector('#rbCard canvas'); const d=c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data; return [...d]})()")
        check('the picture is drawn on the card', px[0] > 200 and px[2] < 50, px)
        await pg.click('#rbCard [data-rb=next]'); await pg.wait_for_timeout(300)
        px = await pg.evaluate("(()=>{const c=document.querySelector('#rbCard canvas'); const d=c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data; return [...d]})()")
        check('▶ shows the other picture', px[2] > 200 and px[0] < 50 and await pg.text_content('#rbCard .rbN') == '2/2', px)
        g = await (await pg.query_selector('#rbCard .rbGrip')).bounding_box()
        x0 = await pg.evaluate("S.refs.x")
        await pg.mouse.move(g['x'] + 10, g['y'] + 10); await pg.mouse.down(); await pg.mouse.move(g['x'] + 130, g['y'] + 60, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(200)
        check('drag the top bar = move the card', abs(await pg.evaluate("S.refs.x") - x0 - 120) < 3)
        sz = await (await pg.query_selector('#rbCard .rbSize')).bounding_box(); w0 = await pg.evaluate("document.getElementById('rbCard').offsetWidth")
        await pg.mouse.move(sz['x'] + 10, sz['y'] + 10); await pg.mouse.down(); await pg.mouse.move(sz['x'] + 90, sz['y'] + 10, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(200)
        check('⇲ = bigger card', await pg.evaluate("document.getElementById('rbCard').offsetWidth") > w0 + 60)
        await pg.evaluate("(async()=>{ await saveProject(); })()"); await pg.wait_for_timeout(500)
        await pg.reload(); await pg.wait_for_timeout(1500)
        st = await pg.evaluate("[!!S.refs && S.refs.imgs.length, !document.getElementById('rbCard').hidden]")
        check('kept with the project after reload', st == [2, True], st)
        await pg.click('#rbCard [data-rb=close]'); await pg.wait_for_timeout(200)
        check('✕ hides the card', await pg.evaluate("document.getElementById('rbCard').hidden && S.refs.open === false"))
        check('menu entries', await pg.evaluate("JSON.stringify(MENU_GROUPS).includes('vflip') && JSON.stringify(MENU_GROUPS).includes('refs')"))
        await b.close()
        print('fails', fails)
        print('ERR', errs)
asyncio.run(main())
