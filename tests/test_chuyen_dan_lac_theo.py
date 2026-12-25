import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9805'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 〰 Chuyển dần: frames between 2 face keyframes morph the picture (when the layer has 〰 on); 🌀 Lắc theo: a bone with dy
# swings behind the motion (film time, not stored); 🎭 Hành động: a character keeps named motions (saved with it) and plays one
FACE = """(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  return i => { x.clearRect(0,0,W,H); drawPuppet(x, S.frames[i].pp, null); const d = x.getImageData(380, 300, 320, 340).data; let h = 0; for (let k = 0; k < d.length; k += 8) h = (h * 31 + d[k] + 3 * d[k+1] + 7 * d[k+2] + d[k+3]) % 1000003; return h; }; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9805/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        await pg.click('#ppEmpty .dwOpen'); await pg.wait_for_timeout(500)
        await pg.evaluate("""(() => { const c = []; for (let a = 0; a < 6.28; a += 0.2) c.push({x: 540 + 130 * Math.cos(a), y: 470 + 130 * Math.sin(a)});
            dwAddStroke(c, {closed: true, fill: '#f1c27d', c: '#111', w: 8}); const r = []; for (let y = 600; y <= 1100; y += 25) r.push({x: 640, y}); for (let y = 1100; y >= 600; y -= 25) r.push({x: 440, y}); dwAddStroke(r, {closed: true, fill: '#e84a4a', c: '#111', w: 8});
            DW.bones = [{id:'spine', n:'Lưng', x:540, y:1080, ex:540, ey:610, par:null}, {id:'head', n:'Đầu', x:540, y:600, ex:540, ey:340, par:'spine'}, {id:'hair', n:'Tóc', x:660, y:420, ex:670, ey:600, par:'head'}];
            const L = dwAddLayer(); L.name = 'Tóc'; L.bind = 'hair'; dwAddStroke([{x:660,y:420},{x:668,y:510},{x:670,y:600}], {c: '#552200', w: 16}); dwSync(); dwDraw(); })()""")
        await pg.click('#dwFace'); await pg.wait_for_timeout(200)
        # 🌀 on the hair bone
        await pg.evaluate("DW.mode = 'bone'; DW.btool = 'move'; DW.selB = 'hair'; dwSync()")
        await pg.click('[data-dwdy="1"]')
        dy = await pg.evaluate("DW.bones.find(b => b.id === 'hair').dy")
        if dy != 1: errs.append('🌀 Nhiều should set dy = 1: %s' % dy)
        await pg.click('#dwDone'); await pg.wait_for_timeout(600); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        for _ in range(3): await pg.evaluate("addFrame()"); await pg.wait_for_timeout(250)
        await pg.evaluate("(() => { const id = S.pp.parts.find(q => q.dv).id; S.frames.forEach(f => { f.lip = null; f.dur = 200; }); S.frames[1].ppKey = false; S.frames[2].ppKey = false; ppRetween(); selectFrame(0); setTool('puppet'); ppSel = id; ppSyncBar(); })()"); await pg.wait_for_timeout(300)
        await pg.click('#dwFaceRow [data-dwfs$=":1"]'); await pg.wait_for_timeout(150)
        await pg.evaluate("selectFrame(3)"); await pg.wait_for_timeout(200)
        await pg.click('#dwFaceRow [data-dwfs$=":2"]'); await pg.wait_for_timeout(150)
        h0 = await pg.evaluate("(() => { const g = " + FACE + "; return [0,1,2,3].map(g); })()")
        print('faces, 〰 off', h0)
        if not (h0[0] == h0[1] == h0[2] != h0[3]): errs.append('without 〰 the face holds until the key: %s' % h0)
        n0 = await pg.evaluate("undoStack.length")
        await pg.click('#dwFaceRow [data-dwmo]'); await pg.wait_for_timeout(700)
        h1 = await pg.evaluate("(() => { const g = " + FACE + "; return [0,1,2,3].map(g); })()")
        swm = await pg.evaluate("(() => { const id = S.pp.parts.find(q => q.dv).id; return S.frames.map(f => !!(f.pp[id] || {}).swm); })()")
        print('faces, 〰 on', h1, 'swm', swm)
        if len(set(h1)) != 4 or swm != [False, True, True, False]: errs.append('〰 frames between keys should morph: %s %s' % (h1, swm))
        await pg.evaluate("requestRender()"); await pg.screenshot(path='chuyen_dan.png')
        if await pg.evaluate("undoStack.length") - n0 != 1: errs.append('〰 toggle should be one undo step')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        if await pg.evaluate("(() => { const g = " + FACE + "; return g(1); })()") != h0[1]: errs.append('undo should turn 〰 off')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        # 🌀 the character jumps right between frame 1 and 2 and stops: the hair swings after, still at the start
        dyn = await pg.evaluate("""(() => { const p = S.pp.parts.find(q => q.dv), id = p.id; for (const i of [2, 3]) S.frames[i].pp[id] = { ...(S.frames[i].pp[id] || {}), dx: 300 }; S.frames[2].ppKey = true;
            const at = (i, t) => { const o = dynOffsets(p, {i, tIn: t}, S.frames[i].pp[id]); return o ? Math.round(o.hair * 10) / 10 : 0; };
            return [at(0, 0), at(1, 0.1), at(2, 0.02), at(2, 0.1), at(3, 0.15)]; })()""")
        print('hair swing [start, before the move, just after, later, settling]', dyn)
        if dyn[0] != 0 or dyn[1] != 0 or max(abs(dyn[2]), abs(dyn[3])) < 3: errs.append('🌀 hair should swing only after the move: %s' % dyn)
        pix = await pg.evaluate("""(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = () => { x.clearRect(0,0,W,H); drawPuppet(x, S.frames[2].pp, null); return x.getImageData(0,0,W,H).data; };
            const a = g(), p = S.pp.parts.find(q => q.dv), keep = p.sk; p.sk = { b: keep.b.map(b => ({ ...b, dy: 0 })) }; const b = g(); p.sk = keep; let n = 0; for (let i = 3; i < a.length; i += 16) if (Math.abs(a[i] - b[i]) > 100) n++; return n; })()""")
        print('pixels moved by the swing on frame 3', pix)
        if pix < 30: errs.append('🌀 the drawing should show the swing: %s' % pix)
        # 🎭 save frames 1–4 as an action, play it from frame 4
        ac = await pg.evaluate("""(async () => { const id = S.pp.parts.find(q => q.dv).id; actSave(id, 0, 3, 'Cười rồi khóc'); ppSyncBar(); const chips = [...document.querySelectorAll('#actRow [data-act]')].map(b => b.textContent);
            selectFrame(3); await new Promise(r => setTimeout(r, 200)); document.querySelector('#actRow [data-act]').click(); await new Promise(r => setTimeout(r, 900)); stopPlay();
            const m = ppPartMeta(ppPart(id)); const sw = f => { const s = (f.pp[id] || {}).sw; return s ? Object.values(s)[0] : null; };
            return [chips, S.frames.length, sw(S.frames[3]), sw(S.frames[6]), !!(m.acts && m.acts.length === 1)]; })()""")
        print('action [chips, frames, face at 4, face at 7, saved]', ac)
        if ac[0] != ['Cười rồi khóc'] or ac[1] != 7 or ac[2] != 1 or ac[3] != 2 or not ac[4]: errs.append('🎭 action wrong: %s' % ac)
        print('ERR', errs)
        await b.close()
asyncio.run(main())
