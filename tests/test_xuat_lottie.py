import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9967'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🎞 Xuất Lottie: vector strokes become Lottie shape layers through a recording fake canvas (lotRec + drawVec): Bézier paths,
# fills, holes (evenodd), gradients, opacity, variable width; each frame = 1 layer with ip/op from the frame times, frames
# with the same lines are merged; optional PNG picture layer under the lines; the JSON drawn by a small Lottie renderer
# looks like the frame (pixel compare); export dialog chip + option row; lotExport gives a .json file.
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
# a tiny Lottie renderer for shape layers (sh / fl / st / gf / gs) at frame t → canvas
RENDER = """((doc, t) => { const c = makeCanvas(doc.w, doc.h), x = c.getContext('2d');
  const path = items => { const P = new Path2D(); for (const it of items) { if (it.ty !== 'sh') continue; const s = it.ks.k, v = s.v, I = s.i, O = s.o; if (!v.length) continue;
      P.moveTo(v[0][0], v[0][1]); const seg = (a, b) => P.bezierCurveTo(v[a][0] + O[a][0], v[a][1] + O[a][1], v[b][0] + I[b][0], v[b][1] + I[b][1], v[b][0], v[b][1]);
      for (let k = 1; k < v.length; k++) seg(k - 1, k); if (s.c) { seg(v.length - 1, 0); P.closePath(); } } return P; };
  const col = k => `rgb(${k[0] * 255},${k[1] * 255},${k[2] * 255})`;
  const grad = g => { const s = g.s.k, e = g.e.k, gr = g.t === 2 ? x.createRadialGradient(s[0], s[1], 0, s[0], s[1], Math.hypot(e[0] - s[0], e[1] - s[1])) : x.createLinearGradient(s[0], s[1], e[0], e[1]);
      const k = g.g.k.k; for (let j = 0; j < g.g.p; j++) gr.addColorStop(k[4 * j], col(k.slice(4 * j + 1, 4 * j + 4))); return gr; };
  for (const L of doc.layers.slice().reverse()) { if (L.ty !== 4 || t < L.ip || t >= L.op) continue;
    for (const g of L.shapes.slice().reverse()) { const P = path(g.it);
      for (const it of g.it) { x.globalAlpha = (it.o ? it.o.k : 100) / 100;
        if (it.ty === 'fl') { x.fillStyle = col(it.c.k); x.fill(P, it.r === 2 ? 'evenodd' : 'nonzero'); }
        if (it.ty === 'gf') { x.fillStyle = grad(it); x.fill(P, it.r === 2 ? 'evenodd' : 'nonzero'); }
        if (it.ty === 'st' || it.ty === 'gs') { x.strokeStyle = it.ty === 'st' ? col(it.c.k) : grad(it); x.lineWidth = it.w.k; x.lineCap = ['', 'butt', 'round', 'square'][it.lc]; x.lineJoin = ['', 'miter', 'round', 'bevel'][it.lj]; x.stroke(P); } } } }
  x.globalAlpha = 1; return c; })"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9967/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.evaluate("window.LR = " + RENDER + "; 0")
        await pg.evaluate("""(() => { const f = curFrame();
          f.vec = [
            { id: newId(), c: '#ff0000', w: 8, pts: [{x: 50, y: 100}, {x: 150, y: 60}, {x: 250, y: 140}, {x: 350, y: 90}] },
            { id: newId(), c: '#000000', w: 3, cl: 1, fill: { g: 'lin', stops: [[0, '#00ff00'], [1, '#0000ff']], x0: 0, y0: 0, x1: 1, y1: 0 }, pts: [{x: 60, y: 250}, {x: 300, y: 230}, {x: 320, y: 420}, {x: 80, y: 440}] },
            { id: newId(), c: '#000000', w: 0, cl: 1, pk: 1, fill: '#ff8800', hs: [4], pts: [{x: 100, y: 500}, {x: 400, y: 500}, {x: 400, y: 800}, {x: 100, y: 800}, {x: 200, y: 600}, {x: 300, y: 600}, {x: 300, y: 700}, {x: 200, y: 700}] },
            { id: newId(), c: '#0000ff', w: 20, a: 0.5, pts: [{x: 450, y: 100}, {x: 500, y: 700}] },
            { id: newId(), c: '#880088', w: 16, wp: [0.2, 1, 0.2], pts: [{x: 450, y: 900}, {x: 550, y: 950}, {x: 650, y: 900}] },
            { id: newId(), c: '#008800', w: 6, cl: 1, fill: { g: 'rad', stops: [[0, '#ffff00'], [1, '#ff0000']], x0: 0.5, y0: 0.5, x1: 1, y1: 0.5 }, pts: [{x: 700, y: 300}, {x: 900, y: 300}, {x: 900, y: 500}, {x: 700, y: 500}] },
          ]; f.dur = 500; render(); })()""")
        r = await pg.evaluate("(async () => { const r = await lotBuild(S.cur, S.cur, { bg: 'none' }); return r; })()")
        doc = r['doc']; open(os.path.join(OUT, 'xuat_lottie.json'), 'w').write(json.dumps(doc))
        check('top-level Lottie fields', all(k in doc for k in ('v', 'fr', 'ip', 'op', 'w', 'h', 'layers', 'assets')) and doc['fr'] == 30 and doc['op'] == 15, {k: doc.get(k) for k in ('fr', 'ip', 'op', 'w', 'h')})
        L = doc['layers']
        check('one shape layer for one frame', len(L) == 1 and L[0]['ty'] == 4 and L[0]['ip'] == 0 and L[0]['op'] == 15, [(x['ty'], x['ip'], x['op']) for x in L])
        items = [it for g in L[0]['shapes'] for it in g['it']]
        kinds = [it['ty'] for it in items]
        check('fills, strokes and gradient fills are there', kinds.count('fl') >= 2 and kinds.count('st') >= 3 and kinds.count('gf') == 2, sorted(set(kinds)))
        shs = [it['ks']['k'] for it in items if it['ty'] == 'sh']
        check('every path has same-length v / i / o', shs and all(len(s['v']) == len(s['i']) == len(s['o']) for s in shs))
        check('curves have Bézier handles', any(any(abs(q[0]) + abs(q[1]) > 0.5 for q in s['o']) for s in shs))
        check('hole uses evenodd (r 2)', any(it['ty'] == 'fl' and it['r'] == 2 for it in items))
        check('half-opaque stroke keeps opacity 50', any(it['ty'] == 'st' and abs(it['o']['k'] - 50) < 0.5 for it in items))
        check('radial gradient t 2', any(it['ty'] == 'gf' and it['t'] == 2 for it in items))
        # drawn with a Lottie renderer = like drawVec
        diff = await pg.evaluate("""(doc => { const a = LR(doc, 0), b = makeCanvas(W, H); drawVec(b.getContext('2d'), curFrame().vec);
          const da = a.getContext('2d').getImageData(0, 0, W, H).data, db = b.getContext('2d').getImageData(0, 0, W, H).data; let bad = 0, ink = 0;
          for (let i = 0; i < da.length; i += 4) { if (db[i + 3] > 30) ink++; if (Math.abs(da[i + 3] - db[i + 3]) > 90 || (db[i + 3] > 200 && Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 120)) bad++; }
          return [bad, ink]; })""", doc)
        check('Lottie looks like the frame (pixel compare)', diff[1] > 5000 and diff[0] < diff[1] * 0.03, diff)
        # 3 frames: frame 2 = same lines (merged into one longer layer), frame 3 = other lines
        await pg.evaluate("""(async () => { const a = curFrame(); await addFrame(); const f2 = curFrame(); f2.vec = JSON.parse(JSON.stringify(a.vec)); f2.dur = 500;
          await addFrame(); const f3 = curFrame(); f3.vec = [{ id: newId(), c: '#000', w: 10, pts: [{x: 100, y: 1500}, {x: 900, y: 1600}] }]; f3.dur = 1000; render(); })()""")
        r3 = await pg.evaluate("(async () => (await lotBuild(0, 2, { bg: 'none' })).doc)()")
        lay = [(x['nm'], x['ip'], x['op']) for x in r3['layers']]
        check('same lines merged; times from frame durations', r3['op'] == 60 and len(lay) == 2 and lay[0][1:] == (0, 30) and lay[1][1:] == (30, 60) and lay[0][0] == 'Frame 1', lay)
        # 🖼 picture under the lines
        await pg.evaluate("(() => { selectFrame(0); const x = curFrame().canvas.getContext('2d'); x.fillStyle = '#123456'; x.fillRect(600, 50, 100, 100); })()")
        r4 = await pg.evaluate("(async () => (await lotBuild(0, 0, { bg: 'img' })).doc)()")
        tys = [x['ty'] for x in r4['layers']]
        check('🖼 Kèm hình vẽ = image asset + picture layer under the lines', tys == [4, 2] and r4['assets'] and r4['assets'][0]['p'].startswith('data:image/png') and r4['layers'][1]['refId'] == r4['assets'][0]['id'], tys)
        # export dialog
        await pg.evaluate("exportVideoAsk(); 0"); await pg.wait_for_timeout(800)
        await pg.click('[data-xff=lottie]'); await pg.wait_for_timeout(200)
        check('Lottie chip + option row + button label', await pg.evaluate("document.querySelector('#ltRow').style.display === 'flex' && /Lottie/.test(document.querySelector('.ov:last-child .btns .btn.primary').textContent)"))
        await pg.click('[data-ltbg=none]'); await pg.click('[data-xff=mp4]'); await pg.wait_for_timeout(100)
        check('option row hidden for MP4', await pg.evaluate("document.querySelector('#ltRow').style.display === 'none' && S.xfOpt.ltBg === 'none'"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("window.__got = []; deliverFile = async (b, n) => { window.__got.push([n, b.size, b.type, await b.text()]); }; 0")
        g = await pg.evaluate("(async () => { await lotExport(); return window.__got[0]; })()")
        ok = False
        try: ok = g[0].endswith('.json') and json.loads(g[3])['layers'] and g[2] == 'application/json'
        except Exception as e: print(e)
        check('lotExport delivers a .json Lottie file', ok, g and g[:3])
        check('🔎 Tìm finds it', await pg.evaluate("fdSearch('lottie').some(x => x.id === 'lottie')"))
        print('fails', fails)
        print('ERR', errs + fails)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
