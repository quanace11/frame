import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, base64, json
from playwright.async_api import async_playwright
# 🖱 Chế độ máy tính (ROADMAP 45, ui/desktop.js): chuột phải, kéo thả file, Space + kéo, phím tắt trên nút
PORT = 9904
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
# doc point → client point
SCR = """(([x, y]) => { const m = viewMat(), r = view.getBoundingClientRect(); return [r.left + (m[0] * x + m[2] * y + m[4]) / DPR, r.top + (m[1] * x + m[3] * y + m[5]) / DPR]; })"""
# copy a file from the test server into the page and drop it on the window
DROP = """(async ([b64, name, type]) => { const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const f = new File([u8], name, { type });
  const dt = new DataTransfer(); dt.items.add(f); window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, cancelable: true, bubbles: true })); return 1; })"""
B64 = lambda n: base64.b64encode(open(os.path.join(ASSETS, n), 'rb').read()).decode()
MENU = "[...document.querySelectorAll('.dkMenu .dkLb')].map(e => e.textContent)"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('.tabhide').forEach(e => e.classList.remove('tabhide')))")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        # titles show the shortcut
        ok('undo title has Ctrl+Z', '(Ctrl+Z)' in await pg.evaluate("$('#undoBtn').title"))
        ok('onion title has O', '(O)' in await pg.evaluate("$('#onionBtn').title"))
        # right-click on an empty spot of the canvas = frame menu
        cx, cy = await pg.evaluate(SCR + "([W * 0.1, H * 0.1])")
        await pg.mouse.click(cx, cy, button='right'); await pg.wait_for_timeout(200)
        items = await pg.evaluate(MENU)
        ok('frame menu', 'Nhân bản frame' in items and 'Xoá frame' in items)
        await pg.click('.dkMenu .dkIt >> text=Nhân bản frame'); await pg.wait_for_timeout(500)
        ok('duplicate from the menu', await pg.evaluate("S.frames.length") == 2)
        ok('menu closed', await pg.evaluate("!document.querySelector('.dkMenu')"))
        # right-click on a frame thumbnail
        await pg.click('#strip .fr >> nth=0', button='right'); await pg.wait_for_timeout(200)
        ok('thumbnail menu says frame 1', await pg.evaluate("document.querySelector('.dkMenu .dkHd').textContent") == 'Frame 1')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
        ok('Esc closes', await pg.evaluate("!document.querySelector('.dkMenu')"))
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(200)
        # a vector stroke under the mouse
        await pg.evaluate("curFrame().vec.push({ id: newId(), pts: [{x: W * 0.2, y: H * 0.5}, {x: W * 0.8, y: H * 0.5}], c: '#000000', w: 8 }); requestRender()")
        sx, sy = await pg.evaluate(SCR + "([W * 0.5, H * 0.5])")
        await pg.mouse.click(sx, sy, button='right'); await pg.wait_for_timeout(200)
        ok('stroke menu', 'Xoá nét' in await pg.evaluate(MENU))
        await pg.click('.dkMenu .dkIt >> text=Xoá nét'); await pg.wait_for_timeout(300)
        ok('stroke deleted', await pg.evaluate("curFrame().vec.length") == 0)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        ok('undo brings it back', await pg.evaluate("curFrame().vec.length") == 1)
        await pg.evaluate("curFrame().vec = []; setTool('brush'); requestRender()")
        # a character layer under the mouse
        await pg.evaluate("(async () => { await kitAdd(); })()"); await pg.wait_for_timeout(700)
        pt = await pg.evaluate("""(() => { const pose = ppPoseFor(curFrame()); for (let y = H * 0.3; y < H * 0.8; y += 20) for (let x = W * 0.3; x < W * 0.7; x += 20) { const p = ppHit({x, y}, pose, true); if (p && p.role === 'torso') return [x, y]; } return null; })()""")
        ok('found the torso', pt is not None)
        px, py = await pg.evaluate(SCR + f"([{pt[0]}, {pt[1]}])")
        await pg.mouse.click(px, py, button='right'); await pg.wait_for_timeout(200)
        items = await pg.evaluate(MENU)
        ok('layer menu', 'Chọn layer này' in items and 'Chép dáng' in items)
        await pg.click('.dkMenu .dkIt >> text=Ẩn / hiện ở frame này'); await pg.wait_for_timeout(300)
        rid = await pg.evaluate("ppRoots()[0].id")
        ok('hidden on this frame', await pg.evaluate(f"!!(curFrame().lip && curFrame().lip.off && curFrame().lip.off['{rid}'])"))
        ok('layer selected', await pg.evaluate(f"ppSel === '{rid}' && S.tool === 'puppet'"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        # touch long-press must NOT open the menu (tablet keeps its own gesture)
        await pg.evaluate("""(() => { view.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true, clientX: 5, clientY: 5 }));
          view.dispatchEvent(new PointerEvent('pointercancel', { pointerType: 'touch', bubbles: true })); view.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 50 })); })()""")
        await pg.wait_for_timeout(100)
        ok('no menu after touch', await pg.evaluate("!document.querySelector('.dkMenu')"))
        await pg.evaluate("setTool('brush')")
        # Space + drag = move the view, and does not play
        v0 = await pg.evaluate("[vtx, vty]")
        await pg.mouse.move(cx, cy)
        await pg.keyboard.down('Space'); await pg.wait_for_timeout(50)
        n0 = await pg.evaluate("S.frames.map(f => f.ver).join()")
        await pg.mouse.down(); await pg.mouse.move(cx + 80, cy + 40, steps=5); await pg.mouse.up()
        await pg.keyboard.up('Space'); await pg.wait_for_timeout(200)
        v1 = await pg.evaluate("[vtx, vty]")
        ok('view moved', abs(v1[0] - v0[0]) > 50 and abs(v1[1] - v0[1]) > 20)
        ok('nothing drawn', await pg.evaluate("S.frames.map(f => f.ver).join()") == n0)
        ok('did not play', not await pg.evaluate("playing"))
        # Space alone still plays
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(200)
        ok('Space plays', await pg.evaluate("playing")); await pg.evaluate("stopPlay()")
        # middle button drag
        v0 = await pg.evaluate("vtx")
        await pg.mouse.move(cx, cy); await pg.mouse.down(button='middle'); await pg.mouse.move(cx - 60, cy, steps=4); await pg.mouse.up(button='middle'); await pg.wait_for_timeout(100)
        ok('middle drag moves', abs(await pg.evaluate("vtx") - v0) > 50)
        # drop an audio file → ask Nhạc / Giọng
        await pg.evaluate(DROP + '(' + json.dumps([B64('music.wav'), 'nhac.wav', 'audio/wav']) + ')'); await pg.wait_for_timeout(400)
        ok('audio asks', await pg.evaluate("[...document.querySelectorAll('.dlg h3')].some(h => h.textContent.includes('Thêm âm thanh'))"))
        await pg.click('.dlg .btns >> text=🎵 Nhạc'); await pg.wait_for_timeout(1200)
        ok('music added', await pg.evaluate("!!(S.audio && S.audio.music)"))
        # right-click the clip on 🎚
        await pg.evaluate("atlShow(true)"); await pg.wait_for_timeout(400)
        hp = await pg.evaluate("""(() => { const cv = $('#atlCv'), r = cv.getBoundingClientRect(); for (let y = ATL_RUL + 2; y < r.height; y += 4) for (let x = 20; x < r.width; x += 10) { const h = atlHit(x, y); if (h && h.o.kind === 'music') return [r.left + x, r.top + y]; } return null; })()""")
        ok('clip found', hp is not None)
        await pg.mouse.click(hp[0], hp[1], button='right'); await pg.wait_for_timeout(200)
        ok('clip menu', 'Cắt ở chỗ này' in await pg.evaluate(MENU))
        await pg.click('.dkMenu .dkIt >> text=Cắt ở chỗ này'); await pg.wait_for_timeout(400)
        ok('clip split', await pg.evaluate("musicClips().length") == 2)
        # drop an image → 📮 Ảnh with 👻 Ảnh đồ theo
        await pg.evaluate(DROP + '(' + json.dumps([B64('cartoon.png'), 'hinh.png', 'image/png']) + ')'); await pg.wait_for_timeout(600)
        await pg.click('.dlg .btns >> text=👻 Ảnh đồ theo'); await pg.wait_for_timeout(600)
        ok('image → tracing picture', await pg.evaluate("!!REF.c"))
        # drop a video → 🎬 Thêm video
        await pg.evaluate(DROP + '(' + json.dumps([B64('clip_rgb.webm'), 'phim.webm', 'video/webm']) + ')'); await pg.wait_for_timeout(400)
        ok('video asks', await pg.evaluate("[...document.querySelectorAll('.dlg h3')].some(h => h.textContent.includes('Thêm video'))"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        ok('zip without timing.json is not a project', not await pg.evaluate("dkZipIsProject(new File([new Uint8Array([1, 2, 3])], 'x.zip'))"))
        ok('find entry', await pg.evaluate("fdSearch('chuot phai').some(f => f.id === 'desktop')"))
        await b.close()
    print('ERR', errs)
    if fails or errs: sys.exit(1)
asyncio.run(main())
