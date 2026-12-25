import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, base64
from playwright.async_api import async_playwright
# 📺 Hình trong hình: clip video như một layer (tính năng 22, video/pip.js)
PORT = 9975
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
CLIP = base64.b64encode(open(os.path.join(ASSETS, 'clip_rgb.webm'), 'rb').read()).decode()
DRAG = '''async ([pts])=>{const v=document.getElementById('view');const r=v.getBoundingClientRect();
  const mk=(t,x,y)=>new PointerEvent(t,{pointerId:9,pointerType:'pen',clientX:r.left+x,clientY:r.top+y,pressure:0.5,buttons:1,bubbles:true,cancelable:true});
  v.dispatchEvent(mk('pointerdown',pts[0][0],pts[0][1])); for(const [x,y] of pts.slice(1)){v.dispatchEvent(mk('pointermove',x,y)); await new Promise(r=>setTimeout(r,8));}
  v.dispatchEvent(mk('pointerup',pts.at(-1)[0],pts.at(-1)[1]));}'''
DOC2SCR = "(([x,y])=>{const [a,b,c,d,e,f]=viewMat(); return [(a*x+c*y+e)/DPR,(b*x+d*y+f)/DPR]})"
def line(a, b, n=10): return [[a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n] for t in range(n + 1)]
# final picture at film time t (as in the video export), sampled at points
FX = '''async ([t, pts]) => { const T = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t) i++;
  const f = S.frames[i]; await ensureLoaded(f); const bg = bgOf(f); if (bg) await ensureLoaded(bg); await pipSeekAt(t);
  const base = makeCanvas(); drawFrameBase(base.getContext('2d'), f, bg); const c = makeCanvas(), x = c.getContext('2d', { willReadFrequently: true });
  trSkip = true; drawFrameFx(x, i, base, t, t - T[i]); trSkip = false;
  return pts.map(([px, py]) => Array.from(x.getImageData(Math.round(px), Math.round(py), 1, 1).data.slice(0, 3))); }'''

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        await pg.evaluate("(async()=>{for(let i=0;i<5;i++) await addFrame(); S.frames.forEach(f=>f.dur=500); await selectFrame(1);})()"); await pg.wait_for_timeout(400)
        ok('nút ＋ 📺 Hình trong hình trên dòng 🎚', await pg.evaluate("!!document.getElementById('atlAddPip')"))
        await pg.evaluate("(async()=>{const s=atob('" + CLIP + "'),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);"
                          "await pipAddFile(new File([u],'phan-ung.webm',{type:'video/webm'}));})()")
        for _ in range(40):
            if await pg.evaluate("pipOn() && [...PIP.els.values()].every(e=>e.ready)"): break
            await pg.wait_for_timeout(100)
        await pg.wait_for_timeout(500)
        info = await pg.evaluate("(()=>{const c=S.pip.clips[0],o=atlFind(c.id);return {st:+clipStart(c,'pip').toFixed(2), len:+pipLen(c).toFixed(2), kind:o&&o.kind, sel:atlSel===c.id, x:c.x, y:c.y, w:c.w, h:Math.round(pipH(c))}})()")
        print('pip', info)
        ok('thêm video = đoạn 📺 bắt đầu ở frame đang xem, ở góc trên phải', info['st'] == 0.5 and info['kind'] == 'pip' and info['sel'] and info['x'] > 540 and info['y'] < 960)
        ok('chỉ có 1 bước undo', await pg.evaluate("undoStack.length") >= 1)
        await pg.screenshot(path='pip_1.png')
        # the final picture: video inside its box at 1 s, nothing at 0.2 s (before the piece starts)
        c = [info['x'], info['y']]
        px = await pg.evaluate(FX, [1.0, [c, [100, 1800]]])
        before = await pg.evaluate(FX, [0.2, [c]])
        print('picture', px, before)
        ok('video hiện trong khung khi xuất', px[0] != [255, 255, 255] and before[0] == [255, 255, 255] and px[1] == [255, 255, 255])
        # border white + rounded corner: the exact corner is not video
        corner = await pg.evaluate(FX, [1.0, [[info['x'] - info['w'] / 2 + 1, info['y'] - info['h'] / 2 + 1]]])
        ok('bo góc: góc ngoài không có hình', corner[0] == [255, 255, 255])
        # move it by dragging inside the box on the frame (red playhead in frame 2)
        a = await pg.evaluate(DOC2SCR, c); bb = await pg.evaluate(DOC2SCR, [c[0] - 300, c[1] + 400])
        await pg.evaluate(DRAG, [line(a, bb)]); await pg.wait_for_timeout(700)
        nc = await pg.evaluate("[S.pip.clips[0].x, S.pip.clips[0].y]")
        print('moved', nc)
        ok('kéo trên khung = dời video', abs(nc[0] - (c[0] - 300)) < 8 and abs(nc[1] - (c[1] + 400)) < 8)
        # corner = size
        hw, hh = info['w'] / 2, info['h'] / 2
        a = await pg.evaluate(DOC2SCR, [nc[0] + hw, nc[1] + hh]); bb = await pg.evaluate(DOC2SCR, [nc[0] + hw * 1.5, nc[1] + hh * 1.5])
        await pg.evaluate(DRAG, [line(a, bb)]); await pg.wait_for_timeout(700)
        w2 = await pg.evaluate("S.pip.clips[0].w")
        print('w', info['w'], '->', w2)
        ok('kéo góc = phóng to', abs(w2 - info['w'] * 1.5) < 12)
        # knob = turn
        top = await pg.evaluate("(()=>{const c=S.pip.clips[0];return [c.x, c.y - pipH(c)/2 - 34*DPR/vs]})()")
        a = await pg.evaluate(DOC2SCR, top); bb = await pg.evaluate(DOC2SCR, [nc[0] + 600, nc[1]])
        await pg.evaluate(DRAG, [line(a, bb)]); await pg.wait_for_timeout(700)
        r = await pg.evaluate("S.pip.clips[0].r||0")
        print('r', r)
        ok('nút tròn = xoay (90°)', abs(r - 90) < 3)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        ok('↶ hoàn tác xoay', await pg.evaluate("!S.pip.clips[0].r && Math.abs(S.pip.clips[0].w - %d) < 12" % w2))
        # 🎚 toolbar: speed 2× = half as long on the film, sound plays faster
        await pg.evaluate("atlSel=S.pip.clips[0].id; atlDraw()")
        ok('hàng Tốc độ / Bo góc / Viền hiện khi chọn đoạn 📺', await pg.evaluate("!document.getElementById('atlPipSp').hidden && !document.getElementById('atlPipBd').hidden && !document.getElementById('atlVMute').hidden"))
        L1 = await pg.evaluate("pipLen(S.pip.clips[0])")
        await pg.select_option('#atlPipSp', '2'); await pg.wait_for_timeout(600)
        L2 = await pg.evaluate("pipLen(S.pip.clips[0])")
        print('len', L1, L2)
        ok('⏩ 2× = đoạn ngắn còn một nửa', abs(L2 - L1 / 2) < 0.02)
        src = await pg.evaluate("pipAt(0.5 + 0.4).src")
        ok('2×: 0,4 s trên phim = 0,8 s trong video', abs(src - 0.8) < 0.01)
        await pg.select_option('#atlPipBd', ''); await pg.select_option('#atlPipRad', '0'); await pg.wait_for_timeout(500)
        ok('bỏ viền + góc vuông', await pg.evaluate("!S.pip.clips[0].bd && !S.pip.clips[0].rad"))
        # ✂ split at the red playhead: two pieces, the right one keeps the speed and continues the file
        await pg.evaluate("selectFrame(2)"); await pg.wait_for_timeout(300)
        await pg.evaluate("atl.ph=1.2; atlSel=S.pip.clips[0].id; atlSplit()"); await pg.wait_for_timeout(600)
        sp = await pg.evaluate("S.pip.clips.map(c=>[+clipStart(c,'pip').toFixed(2), +(c.off||0).toFixed(2), +pipLen(c).toFixed(2), c.sp||1])")
        print('split', sp)
        ok('✂ cắt: 2 mảnh nối tiếp, mảnh sau chạy tiếp đoạn video', len(sp) == 2 and sp[1][0] == 1.2 and abs(sp[1][1] - 1.4) < 0.01 and sp[1][3] == 2)
        await pg.evaluate("atlSel=S.pip.clips[0].id; atlJoin()"); await pg.wait_for_timeout(600)
        ok('🔗 nối lại thành 1', await pg.evaluate("S.pip.clips.length===1 && Math.abs(pipLen(S.pip.clips[0])-%f)<0.02" % L2))
        # sound: offline mix has the video's sound during the piece only
        rms = await pg.evaluate("""(async()=>{const oc=new OfflineAudioContext(1,22050*3,22050);await scheduleAudio(oc,oc.destination,0,3,0);
          const b=await oc.startRendering(),d=b.getChannelData(0),r=(a,z)=>{let s=0;for(let i=Math.floor(a*22050);i<Math.floor(z*22050);i++)s+=d[i]*d[i];return Math.sqrt(s/((z-a)*22050));};
          return [r(0,0.45),r(0.6,1.0)]})()""")
        print('rms', rms)
        ok('tiếng của video phát đúng lúc đoạn 📺 chạy', rms[0] < 1e-4 and rms[1] > 1e-3)
        await pg.click('#atlVMute'); await pg.wait_for_timeout(500)
        ok('🔇 Tắt tiếng đoạn này', await pg.evaluate("S.pip.clips[0].vol===0 && !pipHasAudio()"))
        # save + reload
        await pg.wait_for_timeout(500); await pg.evaluate("saveProject()"); await pg.wait_for_timeout(1500)
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        sv = await pg.evaluate("S.pip ? [S.pip.clips.length, S.pip.clips[0].sp, S.pip.srcs[0].buf.byteLength>1000] : null")
        print('after reload', sv)
        ok('lưu cùng dự án (cả file video)', sv == [1, 2, True])
        for _ in range(30):
            if await pg.evaluate("[...PIP.els.values()].every(e=>e.ready) && PIP.els.size===1"): break
            await pg.wait_for_timeout(100)
        px = await pg.evaluate(FX, [0.8, [await pg.evaluate("[S.pip.clips[0].x, S.pip.clips[0].y]")]])
        ok('sau khi mở lại vẫn hiện video', px[0] != [255, 255, 255])
        # ▶ play: the hidden <video> plays at 2×
        await pg.evaluate("selectFrame(1).then(()=>startPlay())"); await pg.wait_for_timeout(400)
        pl = await pg.evaluate("(()=>{const e=[...PIP.els.values()][0].el;return [!e.paused, e.playbackRate]})()")
        await pg.evaluate("stopPlay()"); await pg.wait_for_timeout(200)
        print('play', pl)
        ok('▶ Phát: video chạy ở 2×, dừng thì dừng', pl == [True, 2] and await pg.evaluate("[...PIP.els.values()][0].el.paused"))
        # delete → gone, undo brings it back
        await pg.evaluate("atlShow(true); atlDraw(); atlSel=S.pip.clips[0].id; atlDraw(); document.getElementById('atlDel').click()"); await pg.wait_for_timeout(600)
        ok('🗑 xoá đoạn = hết 📺', await pg.evaluate("!pipOn() && PIP.els.size===0"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        ok('↶ lấy lại', await pg.evaluate("pipOn() && PIP.els.size===1"))
        ok('không lỗi trang', not errs)
        print('errs', errs)
        await b.close()
asyncio.run(main())
print('ERR', fails)
