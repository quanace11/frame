import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, zipfile
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9965'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📥 Nhập nhiều lớp: several PNG layers (same canvas, like a Procreate export) or a ZIP → one rigged character
# (roles guessed from file names, joints where layers overlap) or one layer each; SVG → strokes on the Nét layer
# (arcs, curves, transforms, gradients, <style> classes), unsupported tags counted, scripts never run; PSD → help.
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

DIR = os.path.join(OUT, 'nhap_nhieu_lop'); os.makedirs(DIR, exist_ok=True)
def layer(name, draw):
    im = Image.new('RGBA', (400, 600), (0, 0, 0, 0)); d = ImageDraw.Draw(im); draw(d); p = os.path.join(DIR, name); im.save(p); return p
LAYERS = [
    layer('01 chan_L.png', lambda d: d.rectangle([150, 380, 190, 560], fill=(40, 60, 160, 255), outline=(0, 0, 0, 255), width=3)),
    layer('02 chan_R.png', lambda d: d.rectangle([210, 380, 250, 560], fill=(40, 60, 160, 255), outline=(0, 0, 0, 255), width=3)),
    layer('03 than.png', lambda d: d.rectangle([140, 200, 260, 400], fill=(220, 40, 40, 255), outline=(0, 0, 0, 255), width=3)),
    layer('04 tay-trai.png', lambda d: d.rectangle([90, 210, 150, 370], fill=(240, 200, 150, 255), outline=(0, 0, 0, 255), width=3)),
    layer('05 tay-phai.png', lambda d: d.rectangle([250, 210, 310, 370], fill=(240, 200, 150, 255), outline=(0, 0, 0, 255), width=3)),
    layer('06 dau.png', lambda d: d.ellipse([140, 60, 260, 220], fill=(240, 200, 150, 255), outline=(0, 0, 0, 255), width=3)),
]
ZIP = os.path.join(DIR, 'nhan-vat.zip')
with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in LAYERS: z.write(p, 'lop/' + os.path.basename(p))
    z.writestr('__MACOSX/._x.png', b'junk')
SVG = os.path.join(DIR, 'hinh.svg')
open(SVG, 'w').write('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300">
<style>.do{fill:#ff0000}.vien{stroke:#0000ff;stroke-width:4;fill:none}</style>
<defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#00ff00"/><stop offset="1" stop-color="#ffff00"/></linearGradient></defs>
<circle class="do" cx="100" cy="60" r="40"/>
<g transform="translate(20 120)"><rect x="0" y="0" width="160" height="60" rx="10" fill="url(#g1)"/></g>
<path class="vien" d="M20 220c30-40 130-40 160 0a40 20 0 01-160 0z"/>
<polyline points="20,290 100,260 180,290" stroke="#000" stroke-width="3" fill="none"/>
<text x="10" y="10">chu</text><image href="x.png"/>
<script>window.__svgx = 1</script>
</svg>''')
EVIL = os.path.join(DIR, 'xau.svg')
open(EVIL, 'w').write('<svg xmlns="http://www.w3.org/2000/svg"><script>window.__evil=1</script><image href="nope" onerror="window.__evil2=1"/><rect width="10" height="10" onload="window.__evil3=1"/></svg>')
PSD = os.path.join(DIR, 've.psd'); open(PSD, 'wb').write(b'8BPS fake')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9965/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        # role guess from names
        g = await pg.evaluate("['dau.png','Head','than','tay-trai','arm_L','tay phải trên','cẳng tay trái','forearm_R','chan_L','ống chân phải','mieng','mắt','mặt','random'].map(mlGuessRole)")
        check('roles guessed from file names', g == ['head', 'head', 'torso', 'armL', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'shinR', 'mouth', 'eyes', 'head', ''], g)
        # several PNGs through 🖼 Nhập ảnh
        await pg.set_input_files('#imgFile', LAYERS); await pg.wait_for_timeout(1500)
        n = await pg.evaluate("document.querySelectorAll('.ov:last-child .ml-row').length")
        check('dialog lists every layer', n == 6, n)
        roles = await pg.evaluate("ML.list.map(L => L.role)")
        check('front-to-back order, roles filled', roles == ['head', 'armR', 'armL', 'torso', 'legR', 'legL'], roles)
        check('character mode chosen by default', await pg.evaluate("ML.mode === 'char' && document.querySelector('[data-mlm=char]').classList.contains('on')"))
        await pg.screenshot(path='nhap_nhieu_lop.png')
        # ▼ moves a layer back, ⇅ flips the order
        await pg.click('.ov:last-child [data-mli="0"] [data-mld]'); await pg.wait_for_timeout(200)
        check('▼ moves a layer back', await pg.evaluate("ML.list[1].role === 'head'"))
        await pg.click('.ov:last-child [data-mli="1"] [data-mlu]'); await pg.wait_for_timeout(200)
        await pg.click('.ov:last-child .btns >> text=✓ Thêm vào frame'); await pg.wait_for_timeout(1200)
        info = await pg.evaluate("""(() => { const ps = S.pp.parts, by = r => ps.find(p => p.role === r), t = by('torso'), h = by('head'), a = by('armL'), l = by('legR');
          return { n: ps.length, root: !t.parent, hp: h.parent === t.id, ap: a.parent === t.id, lp: l.parent === t.id, hz: h.z > t.z, lz: l.z < t.z,
            hy: h.py, ty: t.oy, hard: ps.every(p => p.hard), ax: a.px, ay: a.py, aox: a.ox, tox: t.ox, lname: t.lname, sel: ppSel === t.id }; })()""")
        check('one character, torso is the root', info['n'] == 6 and info['root'] and info['hp'] and info['ap'] and info['lp'], info)
        check('front/back order kept', info['hz'] and info['lz'], info)
        check('head joint at the neck (where head and body overlap)', abs(info['hy'] - info['ty']) < 40, info)
        check('arm joint near the shoulder', info['ay'] < info['hy'] + 120 and info['aox'] < info['tox'], info)
        check('pieces are rigid, layer named, selected', info['hard'] and info['lname'] and info['sel'], info)
        # rotate the arm: it turns around its joint
        moved = await pg.evaluate("""(() => { const f = curFrame(), a = S.pp.parts.find(p => p.role === 'armL'); const M0 = ppMats(ppPoseFor(f))[a.id], j0 = mApply(M0, a.px, a.py);
          f.pp[a.id] = { ...(f.pp[a.id] || {}), r: 60 }; const M1 = ppMats(ppPoseFor(f))[a.id], j1 = mApply(M1, a.px, a.py), t1 = mApply(M1, a.tip.x, a.tip.y), t0 = mApply(M0, a.tip.x, a.tip.y); delete f.pp[a.id].r; return [Math.hypot(j1.x - j0.x, j1.y - j0.y), Math.hypot(t1.x - t0.x, t1.y - t0.y)]; })()""")
        check('arm turns around its own joint', moved[0] < 1 and moved[1] > 20, moved)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(600)
        check('one undo removes the character', await pg.evaluate("!S.pp || !S.pp.parts.length"))
        # ZIP, one layer each
        await pg.set_input_files('#imgFile', ZIP); await pg.wait_for_timeout(1500)
        check('ZIP opens the same dialog (junk skipped)', await pg.evaluate("document.querySelectorAll('.ov:last-child .ml-row').length") == 6)
        await pg.click('.ov:last-child [data-mlm="layers"]'); await pg.wait_for_timeout(200)
        await pg.evaluate("(() => { document.querySelector('.ov:last-child [data-mli=\"5\"] [data-mlon]').click(); })()"); await pg.wait_for_timeout(200)
        await pg.click('.ov:last-child .btns >> text=✓ Thêm vào frame'); await pg.wait_for_timeout(1200)
        ly = await pg.evaluate("(() => { const rs = ppRoots(); return [rs.length, rs.every(r => !r.parent && r.lname), S.pp.parts.length]; })()")
        check('layers mode: one layer per file, unticked one left out', ly == [5, True, 5], ly)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(600)
        # SVG → Nét
        v0 = await pg.evaluate("(curFrame().vec || []).length")
        await pg.set_input_files('#imgFile', SVG); await pg.wait_for_timeout(1000)
        sv = await pg.evaluate("""(() => { const v = curFrame().vec; return { n: v.length, grad: v.some(s => s.fill && typeof s.fill === 'object' && s.fill.g === 'lin' && s.fill.stops.length === 2),
          red: v.some(s => s.fill === '#ff0000' && s.cl), blue: v.some(s => s.c === '#0000ff' && s.w > 2 && !s.fill), line: v.some(s => s.c === '#000000' && !s.cl && s.w > 0),
          layer: S.layer, toast: document.getElementById('toast').textContent }; })()""")
        check('SVG shapes become strokes on the Nét layer', sv['n'] - v0 == 4 and sv['layer'] == 'vec', sv)
        check('fill colour, outline, gradient and polyline kept', sv['red'] and sv['blue'] and sv['grad'] and sv['line'], sv)
        check('unsupported things counted in the message', 'text' in sv['toast'] and 'image' in sv['toast'], sv['toast'])
        check('SVG <script> never runs', await pg.evaluate("window.__svgx === undefined"))
        px = await pg.evaluate("(() => { const c = makeCanvas(W, H), x = c.getContext('2d'); drawVec(x, curFrame().vec); const s = Math.min(W * 0.9 / 200, H * 0.9 / 300), ox = (W - 200 * s) / 2, oy = (H - 300 * s) / 2; return [...x.getImageData(Math.round(ox + 100 * s), Math.round(oy + 60 * s), 1, 1).data]; })()")
        check('circle drawn red where the SVG puts it', px[0] > 200 and px[1] < 40 and px[3] > 200, px)
        await pg.screenshot(path='nhap_nhieu_lop_svg.png')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        check('one undo removes the SVG strokes', await pg.evaluate("(curFrame().vec || []).length") == v0)
        # path details: compact arc flags, relative commands, implicit lineto
        ar = await pg.evaluate("(() => { const s = svgPathSubs('M0 0a5 5 0 015 5l5 0 5 5M50 50h10v10z'); return [s.length, s[0].pts[s[0].pts.length - 1], s[1].cl, s[1].pts.length]; })()")
        check('path reader: arcs with packed flags, relative, implicit lines, close', ar[0] == 2 and abs(ar[1][0] - 15) < 1e-6 and abs(ar[1][1] - 10) < 1e-6 and ar[2] and ar[3] == 3, ar)
        hole = await pg.evaluate("svgParse('<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 10 10\"><path d=\"M0 0H10V10H0Z M3 3H7V7H3Z\"/></svg>').holes")
        check('holes in a shape are counted', hole == 1, hole)
        # a hostile SVG: nothing runs
        await pg.set_input_files('#imgFile', EVIL); await pg.wait_for_timeout(800)
        check('hostile SVG: no script or handler runs', await pg.evaluate("window.__evil === undefined && window.__evil2 === undefined && window.__evil3 === undefined"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        # PSD → help
        await pg.set_input_files('#imgFile', PSD); await pg.wait_for_timeout(600)
        check('PSD explains how to export PNG layers', await pg.evaluate("/PNG/.test(document.querySelector('.ov:last-child')?.textContent || '')"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # one picture alone still opens the normal import dialog
        check('a single picture keeps the old import path', await pg.evaluate("!mlWants([{ name: 'a.png', type: 'image/png' }]) && mlWants([{ name: 'a.svg', type: '' }]) && mlWants([{ name: 'a.png' }, { name: 'b.png' }])"))
        check('menu item + find entry', await pg.evaluate("MENU_GROUPS.some(g => g[1].some(i => i[0] === 'layers')) && fdSearch('nhieu lop').some(f => f.id === 'multilayer')"))
        print('FAILS', fails)
        print('ERR', errs if not fails else errs + fails); await b.close()
asyncio.run(main()); srv.kill()
