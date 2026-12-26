import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
srv = subprocess.Popen([sys.executable,'-m','http.server','9623'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🦴 Xưởng ghép xương › 🔗 Khớp nhanh theo tên: 14 loose pieces named with 🏷 Tên nhanh go onto the body by name:
# head on the neck, arm → forearm → hand, thigh → shin → foot, each child's joint on its parent's end; one workshop undo.
SKIN, SHIRT, PANTS, SHOE, INK = (255, 214, 170), (40, 110, 230), (30, 30, 60), (200, 40, 40), (30, 30, 40)
PIECES = {   # name: box, colour  (laid out far apart on a 1400×900 sheet)
  'Thân': ((620, 300, 780, 560), SHIRT), 'Đầu': ((610, 40, 790, 220), SKIN),
  'Tay trái (trên)': ((40, 60, 100, 260), SHIRT), 'Cẳng tay trái': ((140, 60, 200, 260), SKIN), 'Bàn tay trái': ((240, 60, 310, 140), SKIN),
  'Tay phải (trên)': ((1100, 60, 1160, 260), SHIRT), 'Cẳng tay phải': ((1200, 60, 1260, 260), SKIN), 'Bàn tay phải': ((1300, 60, 1370, 140), SKIN),
  'Đùi trái': ((40, 500, 110, 760), PANTS), 'Ống chân trái': ((160, 500, 230, 760), PANTS), 'Bàn chân trái': ((270, 680, 390, 740), SHOE),
  'Đùi phải': ((1000, 500, 1070, 760), PANTS), 'Ống chân phải': ((1120, 500, 1190, 760), PANTS), 'Bàn chân phải': ((1240, 680, 1360, 740), SHOE),
}
def sheet(path):
    im = Image.new('RGB', (1400, 900), 'white'); d = ImageDraw.Draw(im)
    for n, (b, c) in PIECES.items():
        if n == 'Đầu': d.ellipse(b, fill=c, outline=INK, width=6)
        else: d.rounded_rectangle(b, 18, fill=c, outline=INK, width=6)
    im.save(path)
async def main():
    sheet(os.path.join(OUT, 'kn_parts.png'))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9623/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("rsOpen()"); await pg.wait_for_timeout(500)
        await pg.set_input_files('#rsFile', os.path.join(OUT, 'kn_parts.png')); await pg.wait_for_timeout(1500)
        n = await pg.evaluate("RS.pcs.length")
        if n != 14: errs.append('expected 14 pieces: %s' % n)
        # name each piece by where it was on the sheet (sheet → frame: the order of piece centres matches the sheet)
        cents = {k: ((v[0][0] + v[0][2]) / 2, (v[0][1] + v[0][3]) / 2) for k, v in PIECES.items()}
        await pg.evaluate("""(c)=>{ const xs=RS.pcs.map(p=>p.x), ys=RS.pcs.map(p=>p.y), X0=Math.min(...xs), X1=Math.max(...xs), Y0=Math.min(...ys), Y1=Math.max(...ys);
          const cx=Object.values(c).map(v=>v[0]), cy=Object.values(c).map(v=>v[1]), a0=Math.min(...cx), a1=Math.max(...cx), b0=Math.min(...cy), b1=Math.max(...cy);
          for (const [name,[x,y]] of Object.entries(c)) { const tx=X0+(x-a0)/(a1-a0)*(X1-X0), ty=Y0+(y-b0)/(b1-b0)*(Y1-Y0);
            const p=RS.pcs.reduce((m,q)=>Math.hypot(q.x-tx,q.y-ty)<Math.hypot(m.x-tx,m.y-ty)?q:m); rsQnSet(p.id,name); } }""", cents)
        names = await pg.evaluate("RS.pcs.map(p=>p.name).sort()")
        if sorted(PIECES) != names: errs.append('naming went wrong: %s' % names)
        u0 = await pg.evaluate("RS.undo.length")
        await pg.click('#rsTools [data-rsa="qjoin"]'); await pg.wait_for_timeout(300)
        r = await pg.evaluate("""(()=>{ const by=n=>RS.pcs.find(p=>p.name===n), o={};
          for (const p of RS.pcs) { const par=p.parent&&rsPc(p.parent); o[p.name]={par:par?par.name:null, j:rsJD(p), c:mApply(rsA(p),p.c.width/2,p.c.height/2)}; }
          return {o, undo:RS.undo.length}; })()""")
        o = r['o']
        want = {'Đầu': 'Thân', 'Tay trái (trên)': 'Thân', 'Cẳng tay trái': 'Tay trái (trên)', 'Bàn tay trái': 'Cẳng tay trái', 'Tay phải (trên)': 'Thân', 'Cẳng tay phải': 'Tay phải (trên)', 'Bàn tay phải': 'Cẳng tay phải',
                'Đùi trái': 'Thân', 'Ống chân trái': 'Đùi trái', 'Bàn chân trái': 'Ống chân trái', 'Đùi phải': 'Thân', 'Ống chân phải': 'Đùi phải', 'Bàn chân phải': 'Ống chân phải', 'Thân': None}
        for k, v in want.items():
            if o[k]['par'] != v: errs.append('%s should hang on %s, not %s' % (k, v, o[k]['par']))
        if r['undo'] != u0 + 1: errs.append('should be one undo step: %s → %s' % (u0, r['undo']))
        t = o['Thân']['c']
        if not (o['Đầu']['c']['y'] < t['y'] and o['Đùi trái']['c']['y'] > t['y']): errs.append('head should be above, legs below the body')
        if not (o['Tay trái (trên)']['c']['x'] < t['x'] < o['Tay phải (trên)']['c']['x']): errs.append('left arm screen-left, right arm screen-right')
        if not (o['Bàn chân phải']['c']['y'] > o['Ống chân phải']['c']['y'] > o['Đùi phải']['c']['y']): errs.append('leg chain should go down')
        if not (o['Bàn tay trái']['c']['y'] > o['Cẳng tay trái']['c']['y'] > o['Tay trái (trên)']['c']['y']): errs.append('arm chain should go down')
        # a joint sits on its parent piece (inside the parent's drawn box)
        inside = await pg.evaluate("""RS.pcs.filter(p=>p.parent).map(p=>{ const par=rsPc(p.parent), l=mApply(mInv(rsA(par)),rsJD(p).x,rsJD(p).y); return [p.name, l.x>-8&&l.y>-8&&l.x<par.c.width+8&&l.y<par.c.height+8]; })""")
        bad = [n for n, ok in inside if not ok]
        if bad: errs.append('joints off their parent piece: %s' % bad)
        await pg.screenshot(path='khop_nhanh_xuong.png')
        await pg.evaluate("rsUndo()"); await pg.wait_for_timeout(100)
        if await pg.evaluate("RS.pcs.some(p=>p.parent)"): errs.append('undo should take the joining back')
        await b.close()
        print('ERR', errs)
asyncio.run(main())
