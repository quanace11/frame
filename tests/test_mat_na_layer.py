import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9956'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🎭 Mặt nạ layer (layer-mask.js)
# - layer B (red stripes over the whole frame) only shows inside character A: red pixels ⊆ A's shape
# - 🎭 on the 🗂 Layer row = only inside the layer right behind; tap again = off; undo
# - part mask: forearm only inside the torso (pixels drop), Thuộc tính row, reload keeps clipTo
SHOT = """(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  drawPuppet(x, ppPoseFor(curFrame()), curFrame().lip); return x.getImageData(0, 0, W, H).data; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9956/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("""(async()=>{ await kitAdd({}); const A = ppRoots()[0];
          const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); for (let y = 0; y < H; y += 40) { x.fillStyle = '#e01010'; x.fillRect(0, y, W, 24); }
          await imgToLayer(c, null, 'Sọc đỏ'); const B = ppRoots().find(r => r.id !== A.id);
          const f = curFrame(); f.pp[B.id] = { ...(f.pp[B.id] || {}), dx: 0, dy: 0, sx: 1, sy: 1 };
          window._A = A.id; window._B = B.id; setTool('puppet'); ppSel = B.id; S.lyrOpen = true; S.sideTab = 'layer'; lyrSync(true); requestRender(); })()"""); await pg.wait_for_timeout(600)
        # A's own shape (B hidden)
        m = await pg.evaluate("""(() => { const B = ppPart(_B); B.lh = 1; const d = (() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); drawPuppet(x, ppPoseFor(curFrame()), curFrame().lip); return x.getImageData(0, 0, W, H).data; })(); B.lh = null;
          const red = d2 => { let n = 0; for (let k = 0; k < d2.length; k += 4) if (d2[k] > 180 && d2[k + 1] < 80 && d2[k + 2] < 80) n++; return n; };
          const inA = new Uint8Array(W * H); let na = 0; for (let k = 0, i = 0; k < d.length; k += 4, i++) if (d[k + 3] > 8) { inA[i] = 1; na++; }
          window._inA = inA; const d0 = %s; return {na, red0: red(d0)}; })()""" % SHOT)
        print('before', m)
        if m['red0'] < 100000: errs.append('red stripes should cover the frame: %s' % m)
        # 🎭 on B's row in the Layer panel
        await pg.click('#lyrList [data-lrm="%s"]' % (await pg.evaluate("_B"))); await pg.wait_for_timeout(500)
        ct = await pg.evaluate("ppPart(_B).clipTo === _A")
        if not ct: errs.append('🎭 on the row should mask B by A: %s' % await pg.evaluate("ppPart(_B).clipTo"))
        await pg.screenshot(path='mat_na_layer.png')
        r = await pg.evaluate("""(() => { const d = %s; let red = 0, out = 0; for (let k = 0, i = 0; k < d.length; k += 4, i++) if (d[k] > 180 && d[k + 1] < 80 && d[k + 2] < 80) { red++; if (!_inA[i]) out++; } return {red, out}; })()""" % SHOT)
        print('masked', r)
        if r['red'] < m['na'] * 0.25 or r['out'] > 200: errs.append('mask wrong: %s' % r)
        cls = await pg.evaluate("document.querySelector('#lyrList [data-lr=\"' + _B + '\"]').className")
        if 'clip' not in cls: errs.append('masked row should be indented: %s' % cls)
        # undo / redo
        await pg.wait_for_timeout(600)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        if await pg.evaluate("ppPart(_B).clipTo"): errs.append('undo should remove the mask')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(400)
        if not await pg.evaluate("ppPart(_B).clipTo === _A"): errs.append('redo should bring the mask back')
        # tap again = off
        await pg.click('#lyrList [data-lrm="%s"]' % (await pg.evaluate("_B"))); await pg.wait_for_timeout(400)
        if await pg.evaluate("ppPart(_B).clipTo"): errs.append('second tap should remove the mask')
        await pg.evaluate("lmSet(ppPart(_B), _A)"); await pg.wait_for_timeout(300)
        # part mask: right forearm only inside the torso
        pm = await pg.evaluate("""(() => { const B = ppPart(_B); B.lh = 1; const cnt = d => { let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 245 || d[k + 1] < 245 || d[k + 2] < 245) n++; return n; };
          const fo = S.pp.parts.find(p => p.role === 'foreR' && ppCharOf(p) === _A), to = S.pp.parts.find(p => p.role === 'torso' && (ppCharOf(p) || p.id) === _A);
          const f = curFrame(); const q = f.pp[fo.id] = { ...(f.pp[fo.id] || {}) }; q.r = 0;
          const n0 = cnt(%s); ppSel = fo.id; const g = propsFor(sdSel()).find(g => g.id === 'part'); const row = g && g.rows.find(r => r.k === 'lm');
          if (row) row.set(to.id); const n1 = cnt(%s); B.lh = null; window._fo = fo.id; return {n0, n1, row: !!row, clip: fo.clipTo === to.id}; })()""" % (SHOT, SHOT))
        print('part', pm)
        if not pm['row'] or not pm['clip'] or pm['n1'] >= pm['n0'] - 200: errs.append('part mask failed: %s' % pm)
        # reload
        await pg.evaluate("(async()=>{ await saveNow(); await openProject(curProjId); })()"); await pg.wait_for_timeout(1500)
        rl = await pg.evaluate("[ppPart(_B) && ppPart(_B).clipTo === _A, ppPart(_fo) && !!ppPart(_fo).clipTo]")
        print('reload', rl)
        if rl != [True, True]: errs.append('reload lost the mask: %s' % rl)
        print('ERR', errs)
        await b.close()
asyncio.run(main())
