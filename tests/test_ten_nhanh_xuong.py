import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
srv = subprocess.Popen([sys.executable,'-m','http.server','9622'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🦴 Xưởng ghép xương › 🏷 Tên nhanh: 4 loose pieces; tapping a common name names the selected piece (+ role) and jumps to
# the next unnamed piece; a used name moves to the end of the list (or hides), comes back when freed; workshop undo.
def sheet(path):
    im = Image.new('RGB', (800, 400), 'white'); d = ImageDraw.Draw(im); ink = (30, 30, 40)
    for k in range(4): d.ellipse((20 + k * 200, 120, 160 + k * 200, 260), fill=(200, 60 + k * 40, 60), outline=ink, width=6)
    im.save(path)
async def main():
    sheet(os.path.join(OUT, 'qn_parts.png'))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("localStorage.removeItem('fs-rsqn')")
        await pg.goto('http://localhost:9622/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("rsOpen()"); await pg.wait_for_timeout(500)
        await pg.set_input_files('#rsFile', os.path.join(OUT, 'qn_parts.png')); await pg.wait_for_timeout(1200)
        n = await pg.evaluate("RS.pcs.length")
        if n != 4: errs.append('expected 4 pieces: %s' % n)
        await pg.evaluate("RS.sel=[...RS.pcs].sort((a,b)=>b.z-a.z)[0].id; rsSync()")
        chips = await pg.evaluate("[...document.querySelectorAll('#rsProps [data-rsqn]')].map(b=>b.dataset.rsqn)")
        if len(chips) != 14 or chips[0] != 'Đầu' or 'Bàn chân phải' not in chips: errs.append('14 names expected: %s' % chips)
        first = await pg.evaluate("RS.sel")
        await pg.click('#rsProps [data-rsqn="Bàn tay trái"]'); await pg.wait_for_timeout(150)
        r = await pg.evaluate("(id=>({name:rsPc(id).name, sel:RS.sel}))('%s')" % first)
        if r['name'] != 'Bàn tay trái': errs.append('name not set: %s' % r)
        if r['sel'] == first: errs.append('did not move on to the next piece')
        chips = await pg.evaluate("[...document.querySelectorAll('#rsProps [data-rsqn]')].map(b=>[b.dataset.rsqn,b.classList.contains('used')])")
        if chips[-1] != ['Bàn tay trái', True]: errs.append('used name should move to the end: %s' % chips[-3:])
        await pg.click('#rsProps [data-rsqn="Đầu"]'); await pg.wait_for_timeout(150)
        roles = await pg.evaluate("RS.pcs.map(p=>[p.name,p.role])")
        print('roles', roles)
        if ['Đầu', 'head'] not in roles: errs.append('Đầu should set role head: %s' % roles)
        # hide mode
        await pg.select_option('#rsQnUsed', 'hide'); await pg.wait_for_timeout(100)
        chips = await pg.evaluate("[...document.querySelectorAll('#rsProps [data-rsqn]')].map(b=>b.dataset.rsqn)")
        if len(chips) != 12 or 'Đầu' in chips or 'Bàn tay trái' in chips: errs.append('hide mode should drop used names: %s' % chips)
        if await pg.evaluate("JSON.parse(localStorage.getItem('fs-rsqn')).used") != 'hide': errs.append('mode not saved')
        await pg.screenshot(path='ten_nhanh_xuong.png')
        # undo brings the name back
        await pg.evaluate("rsUndo()"); await pg.wait_for_timeout(100)
        if await pg.evaluate("RS.pcs.some(p=>p.name==='Đầu')"): errs.append('undo should remove the name Đầu')
        chips = await pg.evaluate("[...document.querySelectorAll('#rsProps [data-rsqn]')].map(b=>b.dataset.rsqn)")
        if 'Đầu' not in chips: errs.append('Đầu should be back in the list after undo: %s' % chips)
        await b.close()
        print('ERR', errs)
asyncio.run(main())
