# Dòng thời gian (docs/ui-rules.md §5, Giao diện 5/5): nút phát chung ⏮ ◀ ▶ ▶ ⏭ 🔁 1× + "frame n/N" + thời gian ở đầu thanh frame
# (1 hàng ở mọi màn hình, nút việc frame cuộn ngang cùng hàng); Dòng layer xếp hàng từ trên xuống: 🎥 Camera · layer · Vẽ tay ·
# Nền · 🔤 Chữ · 🔊 Âm thanh, ◆ = keyframe. Chạm hàng Camera = mở tab Camera, chạm hàng Âm thanh = mở dòng 🎚.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9944'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
BOX = "(s=>{const r=document.querySelector(s).getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,r:r.right}})"
FIG = "(()=>{const c=makeCanvas(200,400),x=c.getContext('2d');x.fillStyle='#e53935';x.fillRect(20,20,160,360);return imgToLayer(c,null,'A')})()"
# colour of the Dòng layer canvas at a cell (row ri, frame i)
PIX = "(([ri,i,dy=0,fx=0.5])=>{const cv=$('#lgCv'),d=window.devicePixelRatio||1,x=cv.getContext('2d'),px=Math.round((i*LG.cw+LG.cw*fx)*d),py=Math.round((LG.hd+ri*LG.rh+LG.rh/2+dy)*d);return [...x.getImageData(px,py,1,1).data]})"
async def cell(pg, ri, i):
    r = await pg.evaluate(BOX, '#lgCv'); return r['x'] + (i + 0.5) * await pg.evaluate('LG.cw'), r['y'] + await pg.evaluate('LG.hd') + (ri + 0.5) * await pg.evaluate('LG.rh')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for nm, (w, h) in {'ngang': (1180, 820), 'doc': (820, 1180)}.items():
            pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:9944/index.html'); await pg.wait_for_timeout(1000)
            await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
            await pg.evaluate(FIG); await pg.wait_for_timeout(200)   # one layer (before there are 3 frames: no 'show on which frames?' box)
            # transport
            ids = await pg.evaluate("[...document.querySelectorAll('#tlTrans button')].map(b=>b.id)")
            check(f'{nm}: transport ⏮ ◀ ▶ ▶ ⏭ 🔁 1× in order', ids == ['tpFirst','tpPrev','playBtn','pcRecBtn','tpNext','tpLast','loopBtn','speedBtn','pqBtn'], ids)
            small = await pg.evaluate("[...document.querySelectorAll('#tlTrans button')].filter(b=>{const r=b.getBoundingClientRect();return r.height<42||r.width<40}).map(b=>b.id)")
            check(f'{nm}: transport buttons are finger size', small == [], small)
            check(f'{nm}: frame bar is one row', (await pg.evaluate(BOX, '#tlBar'))['h'] < 60)
            ab = await pg.evaluate(BOX, '#addBtn')
            check(f'{nm}: + Frame trống visible without scrolling', ab['r'] <= w - 4 and ab['w'] > 40, ab)
            # 3 frames of 0.5 s
            await pg.evaluate("(async()=>{await addFrame(); await addFrame(); S.frames.forEach(f=>f.dur=500); updateFrameUI()})()"); await pg.wait_for_timeout(250)
            check(f'{nm}: frame n/N', await pg.inner_text('#tpFrame') == '3/3', await pg.inner_text('#tpFrame'))
            check(f'{nm}: time now / length', await pg.inner_text('#totalLbl') == '0:01.0 / 0:01.5', await pg.inner_text('#totalLbl'))
            await pg.click('#tpFirst'); await pg.wait_for_timeout(200)
            check(f'{nm}: ⏮ = first frame', await pg.evaluate('S.cur') == 0 and await pg.inner_text('#tpFrame') == '1/3' and await pg.evaluate("$('#tpPrev').disabled && $('#tpFirst').disabled"))
            await pg.click('#tpNext'); await pg.wait_for_timeout(200)
            check(f'{nm}: ▶ next', await pg.evaluate('S.cur') == 1 and await pg.inner_text('#totalLbl') == '0:00.5 / 0:01.5')
            await pg.click('#tpLast'); await pg.wait_for_timeout(200)
            check(f'{nm}: ⏭ = last frame', await pg.evaluate('S.cur') == 2 and await pg.evaluate("$('#tpNext').disabled"))
            await pg.click('#tpPrev'); await pg.wait_for_timeout(200)
            check(f'{nm}: ◀ previous', await pg.evaluate('S.cur') == 1)
            # the numbers follow playback
            await pg.click('#tpFirst'); await pg.wait_for_timeout(100)
            await pg.click('#playBtn'); seen = set()
            for _ in range(14): seen.add(await pg.inner_text('#tpFrame')); await pg.wait_for_timeout(100)
            await pg.evaluate('stopPlay()'); await pg.wait_for_timeout(150)
            check(f'{nm}: frame number moves while playing', len(seen) >= 2, seen)
            # Dòng layer rows: camera, layer, Vẽ tay, Nền, Chữ, Âm thanh
            await pg.evaluate("S.frames[0].cam={z:1,x:0,y:0}; S.frames[2].cam={z:1.5,x:100,y:100}; S.frames[1].texts=[{id:'t1',str:'XIN CHAO',x:540,y:400,size:80,color:'#fff'}]; S.audio=S.audio||{}; S.audio.sfx=[{id:newId(),frameId:S.frames[1].id,kind:Object.keys(SFX)[0],vol:0.9}]; scheduleSave()")
            if not await pg.evaluate('S.lgOpen'): await pg.click('#lgBtn')
            await pg.wait_for_timeout(300); await pg.evaluate('lgSync(true)'); await pg.wait_for_timeout(100)
            names = await pg.evaluate("[...document.querySelectorAll('#lgNames .lgn')].map(e=>e.textContent)")
            check(f'{nm}: rows Camera · layer · Vẽ tay · Nền · Chữ · Âm thanh', len(names) == 6 and names[0] == '🎥 Camera' and '✏️ Vẽ tay' in names[2] and names[3] == '🖼 Nền' and names[4].startswith('🔤') and names[5] == '🔊 Âm thanh', names)
            c0 = await pg.evaluate(PIX, [0, 0]); c1 = await pg.evaluate(PIX, [0, 1])
            check(f'{nm}: ◆ on the camera key', c0[1] > 150 and c0[2] > 150 and c0[0] < 120, c0)
            check(f'{nm}: camera moves between the keys (band)', c1[1] > c1[0] + 20, c1)
            k0 = await pg.evaluate(PIX, [1, 0])
            check(f'{nm}: ◆ keyframe of the layer', k0[3] == 255 and k0[0] > 200 and k0[1] > 150, k0)
            au = await pg.evaluate(PIX, [5, 1, 8, 0.25]); au0 = await pg.evaluate(PIX, [5, 0, 8, 0.25])   # sound effects = bottom lane
            check(f'{nm}: 🔊 the sound shows on its frame only', au[3] > 150 and au[0] > au[2] + 60 and au0[3] < 60, [au, au0])
            x, y = await cell(pg, 0, 2); await pg.mouse.click(x, y); await pg.wait_for_timeout(300)
            check(f'{nm}: tap Camera row = that frame + Camera tab', await pg.evaluate("S.cur===2 && S.tool==='fx' && TABS.fx==='cam'"), await pg.evaluate("[S.cur,S.tool,TABS.fx]"))
            await pg.evaluate("$('#lgBody').scrollTop=1e4"); await pg.wait_for_timeout(100)
            x, y = await cell(pg, 5, 0); await pg.mouse.click(x, y); await pg.wait_for_timeout(300)
            check(f'{nm}: tap Âm thanh row = opens 🎚', await pg.evaluate('atlOpen()') and await pg.evaluate('S.cur') == 0)
            await pg.screenshot(path=f'dong_thoi_gian_{nm}.png')
            await pg.close()
        await b.close()
        print('ERR', errs + fails)
asyncio.run(main())
