import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9798'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🎬 Chuyển động mẫu cho xương: on a picture layer with 🪄 bones, 👋 Vẫy tay splits the viewed frame into d·fps frames
# (background/text kept by frameCopyOf), the right arm is up and waves over time, the frames add up to d seconds,
# a pose already on the frame is kept under the move, one undo step brings back the single frame
FIG = """(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 820; const x = c.getContext('2d'); x.lineCap = 'round';
  const limb = (a, b, w, col) => { x.strokeStyle = '#111'; x.lineWidth = w + 10; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); };
  limb([200, 450], [165, 770], 44, '#3b6fd6'); limb([200, 450], [235, 770], 44, '#3b6fd6');
  x.fillStyle = '#111'; x.fillRect(125, 145, 150, 320); x.fillStyle = '#e84a4a'; x.fillRect(130, 150, 140, 310);
  limb([140, 170], [100, 440], 34, '#f1c27d'); limb([260, 170], [300, 440], 34, '#f1c27d');
  x.fillStyle = '#111'; x.beginPath(); x.arc(200, 85, 66, 0, 7); x.fill(); x.fillStyle = '#f1c27d'; x.beginPath(); x.arc(200, 85, 60, 0, 7); x.fill();
  return c; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9798/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("imgToLayer(%s)" % FIG); await pg.wait_for_timeout(600)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("curFrame().texts = [{id:'t1', s:'XIN CHÀO', x:540, y:300, size:80, c:'#fff'}]; curFrame().dur = 2000"); await pg.evaluate("addFrame()"); await pg.wait_for_timeout(300)
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(200); await pg.evaluate("setTool('puppet'); ppSel = S.pp.parts[0].id; ppSyncBar()")
        await pg.wait_for_timeout(300)
        await pg.click('#skOpen'); await pg.click('#skAuto'); await pg.wait_for_timeout(300); await pg.evaluate("skToggle('edit')")
        # a pose already set on the frame (head tilted 10°) stays under the move
        await pg.evaluate("(() => { const q = ppQ(curFrame(), S.pp.parts[0].id); q.b = {head: 10}; })()")
        n0 = await pg.evaluate("[S.frames.length, undoStack.length]")
        await pg.click('#bmBtn'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='chuyen_dong_xuong_hop_thoai.png')
        await pg.click('[data-bmk="wave"]'); await pg.fill('#bmD', '2'); await pg.fill('#bmF', '12')
        await pg.click('.dlg .btns >> text=🎬 Tạo chuyển động'); await pg.wait_for_timeout(800)
        await pg.evaluate("if (playing) stopPlay()")
        r = await pg.evaluate("""(() => { const id = S.pp.parts[0].id, fr = S.frames.slice(0, 24);
            return { n: S.frames.length, dur: fr.reduce((s, f) => s + f.dur, 0), arm: fr.map(f => Math.round(((f.pp[id] || {}).b || {}).armR || 0)), fore: fr.map(f => Math.round(((f.pp[id] || {}).b || {}).foreR || 0)),
              head: Math.round(((fr[5].pp[id] || {}).b || {}).head), text: fr.every(f => f.texts && f.texts.length === 1), keys: fr.every(f => ppLayerKey(f, id)), undo: undoStack.length }; })()""")
        print('frames', r['n'], 'dur', r['dur'], 'armR', r['arm'][:6], 'foreR', r['fore'][:8], 'head', r['head'], 'text kept', r['text'], 'keys', r['keys'])
        if r['n'] != n0[0] + 23: errs.append('frame 1 should become 24 frames: %s' % r['n'])
        if abs(r['dur'] - 2000) > 30: errs.append('the clip should last 2 s: %s' % r['dur'])
        if not all(a < -130 for a in r['arm']): errs.append('the right arm should be up: %s' % r['arm'])
        if max(r['fore']) - min(r['fore']) < 30: errs.append('the hand should wave: %s' % r['fore'])
        if not (13 <= r['head'] <= 20): errs.append('the head tilt set before should stay under the move: %s' % r['head'])
        if not r['text']: errs.append('the text on the frame should be on every piece')
        if r['undo'] != n0[1] + 1: errs.append('should be one undo step')
        # the picture moves between two pieces
        d = await pg.evaluate("""(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = i => { x.clearRect(0,0,W,H); drawPuppet(x, S.frames[i].pp, null); return x.getImageData(0,0,W,H).data; };
            const a = g(0), b = g(3); let n = 0; for (let i = 3; i < a.length; i += 16) if (Math.abs(a[i] - b[i]) > 100) n++; return n; })()""")
        print('pixels changed frame 1 → 4', d)
        if d < 100: errs.append('the picture does not move: %s' % d)
        await pg.evaluate("selectFrame(3); requestRender()"); await pg.wait_for_timeout(200); await pg.screenshot(path='chuyen_dong_xuong.png')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        u = await pg.evaluate("[S.frames.length, S.frames[0].dur]")
        if u != [n0[0], 2000]: errs.append('undo should bring back the single 2 s frame: %s' % u)
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
