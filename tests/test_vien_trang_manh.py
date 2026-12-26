import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
srv = subprocess.Popen([sys.executable,'-m','http.server','9832'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🦴 Xưởng ghép xương: parts on white paper (soft anti-aliased edges, JPEG) must not keep a white/light rim once the paper
# is gone (rsCutPaper → rsDefringe): a part with no outline, one with a thick dark line, one with a thin coloured line.
# White eyes inside a part and a white part with a grey outline stay solid.
def sheet(path, fmt):
    S = 4; im = Image.new('RGB', (600 * S, 600 * S), 'white'); d = ImageDraw.Draw(im)
    d.ellipse((50*S, 50*S, 250*S, 250*S), fill=(255, 150, 60))                                                # no outline
    d.rounded_rectangle((320*S, 50*S, 520*S, 300*S), 20*S, fill=(40, 110, 230), outline=(30, 30, 40), width=4*S)
    d.ellipse((380*S, 120*S, 460*S, 200*S), fill=(255, 255, 255), outline=(30, 30, 40), width=3*S)            # white eye
    d.ellipse((60*S, 330*S, 260*S, 560*S), fill=(200, 40, 60), outline=(80, 20, 20), width=2*S)               # thin line
    d.rounded_rectangle((340*S, 360*S, 460*S, 560*S), 15*S, fill=(250, 250, 250), outline=(110, 110, 110), width=3*S)  # white sock
    im = im.resize((600, 600), Image.LANCZOS); im.save(path, quality=80) if fmt == 'jpg' else im.save(path)
EDGE = """(()=>RS.pcs.map(p=>{ const w=p.c.width,h=p.c.height,d=p.c.getContext('2d').getImageData(0,0,w,h).data; let fr=0,edge=0,eye=0,solid=0,n=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){ const i=y*w+x; if(d[i*4+3]<=24) continue; n++; if(d[i*4+3]>=250) solid++;
    if(d[i*4+3]>=250&&d[i*4]>235&&d[i*4+1]>235&&d[i*4+2]>235) eye++;
    let near=false; for(let dy=-3;dy<=3&&!near;dy++)for(let dx=-3;dx<=3;dx++){const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=w||Y>=h||d[(Y*w+X)*4+3]<=24){near=true;break;}}
    if(!near) continue; edge++; if(Math.min(d[i*4],d[i*4+1],d[i*4+2])*d[i*4+3]/255>110) fr++; }
  return {w, h, edge, fr, eye, solid, n}; }))()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9832/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("(()=>{document.getElementById('menuBtn').click(); document.querySelector('.ov [data-m=\"rigstudio\"]').click();})()"); await pg.wait_for_timeout(500)
        for fmt in ['png', 'jpg']:
            path = os.path.join(OUT, 'vien_trang.' + fmt); sheet(path, fmt)
            await pg.evaluate("RS.pcs=[]")
            await pg.set_input_files('#rsFile', path); await pg.wait_for_timeout(1500)
            r = await pg.evaluate(EDGE)
            print(fmt, r)
            if len(r) != 4: errs.append('%s: 4 pieces expected: %d' % (fmt, len(r))); continue
            sock = max(r, key=lambda q: q['eye'] / q['n'])          # the white part: almost all white, must stay solid
            parts = [q for q in r if q is not sock]
            for q in parts:
                if q['fr'] > q['edge'] * 0.03: errs.append('%s: light rim left on a piece (%d of %d edge pixels)' % (fmt, q['fr'], q['edge']))
            if sock['solid'] < sock['n'] * 0.9: errs.append('%s: the white part with a grey line lost its body: %s' % (fmt, sock))
            blue = [q for q in parts if q['eye'] > 2000]
            if not blue: errs.append('%s: the white eye inside a part should stay solid: %s' % (fmt, [q['eye'] for q in parts]))
        await pg.screenshot(path='vien_trang_manh.png')
        await b.close()
    print('ERR', errs)
asyncio.run(main())
