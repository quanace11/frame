import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9955'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 😌 Tự sống động (auto-alive.js)
# - edit view: nothing moves (alPose only while playing / exporting)
# - live drawing: eyes blink at seeded times (closed picture from 👀 Kho hình), body breathes, sways; frames outside the range stay still
# - pixels differ between two live times when on, identical when off
# - dialog ✓ sets p.alive + plays; undo; Thuộc tính row; reload keeps it
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9955/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("""(async()=>{ for (let k = 0; k < 5; k++) await addFrame(); await selectFrame(0); await kitAdd({}); S.frames.forEach(f => f.dur = 500); setTool('puppet');
          const rid = ppRoots()[0].id; ppSel = S.pp.parts.find(p => p.role === 'head' && ppCharOf(p) === rid).id; await assetToPart('eyes', ['open', 'half', 'closed']); ppSel = rid; ppSyncBar(); })()"""); await pg.wait_for_timeout(500)
        eyes = await pg.evaluate("(S.pp.parts.find(p => p.role === 'eyes') || {}).id")
        if not eyes: errs.append('no eyes part from the kho')
        # dialog
        await pg.evaluate("void alDialog()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='tu_song_dong_hop.png')
        await pg.click('.dlg .btns >> text=✓ Áp + xem thử'); await pg.wait_for_timeout(400)
        a = await pg.evaluate("ppRoots()[0].alive")
        print('alive', a)
        if not a or not (a['b'] and a['br'] and a['sw']) or a['lv'] != 2: errs.append('dialog did not set alive: %s' % a)
        if not await pg.evaluate("playing"): errs.append('✓ should play a preview')
        await pg.evaluate("stopPlay()")
        # edit view untouched
        same = await pg.evaluate("(() => { const ps = ppPoseFor(curFrame()); return alPose(ps) === ps; })()")
        if not same: errs.append('edit view should not move')
        # blink time from the seed
        r = await pg.evaluate("""(() => { const r = ppRoots()[0], sd = r.alive.seed; let tb = -1; for (let t = 0; t < 8; t += 0.01) if (alBlink(t, sd) > 0.9) { tb = t; break; }
          const at = (i, t) => { alClock = {i, t}; try { return alPose(ppPoseFor(S.frames[i])); } finally { alClock = null; } };
          const eid = S.pp.parts.find(p => p.role === 'eyes').id, tid = (S.pp.parts.find(p => p.role === 'torso') || r).id;
          const pb = at(0, tb), p0 = at(0, 0.02), p1 = at(0, 0.9);
          return {tb, vBlink: (pb[eid] || {}).v, vOpen: (p0[eid] || {}).v || 0, sy0: (p0[tid] || {}).sy, sy1: (p1[tid] || {}).sy, r0: (p0[r.id] || {}).r, r1: (p1[r.id] || {}).r}; })()""")
        print('times', r)
        if r['tb'] < 0 or r['vBlink'] != 2 or r['vOpen'] != 0: errs.append('blink should switch to the closed eyes: %s' % r)
        if r['sy0'] == r['sy1'] or not r['sy1']: errs.append('breathing does not change the body: %s' % r)
        if r['r0'] == r['r1']: errs.append('sway does not change the angle: %s' % r)
        # pixels: two live times differ; off = identical
        px = await pg.evaluate("""(() => { const shot = t => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); ppLiveOver(1, t, false)(x); return x.getImageData(0, 0, W, H).data; };
          const diff = (A, B) => { let n = 0; for (let k = 0; k < A.length; k += 4) if (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) > 30) n++; return n; };
          const on = diff(shot(0.05), shot(0.4)); const r = ppRoots()[0], keep = r.alive; r.alive = null; const off = diff(shot(0.05), shot(0.4)); r.alive = keep; return {on, off}; })()""")
        print('pixels', px)
        if px['on'] < 200 or px['off'] != 0: errs.append('live drawing: %s' % px)
        # demo strip: open eyes / blink / sway the other way, zoomed on the upper body
        url = await pg.evaluate("""(() => { const r = ppRoots()[0], sd = r.alive.seed; let tb = 0; for (let t = 0; t < 8; t += 0.01) if (alBlink(t, sd) > 0.9) { tb = t; break; }
          const T0 = alStartT(1), ts = [0.3, tb, 2.6].map(t => t - T0); const out = document.createElement('canvas'); out.width = 3 * W / 2; out.height = H / 2; const o = out.getContext('2d');
          ts.forEach((t, k) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); ppLiveOver(1, t, false)(x); o.drawImage(c, W * 0.25, H * 0.25, W * 0.5, H * 0.5, k * W / 2, 0, W / 2, H / 2); });
          return out.toDataURL('image/png'); })()""")
        import base64; open('tu_song_dong_3_luc.png', 'wb').write(base64.b64decode(url.split(',')[1]))
        # range: only frames 3–4
        rg = await pg.evaluate("""(() => { const r = ppRoots()[0]; r.alive = {...r.alive, a: S.frames[2].id, b2: S.frames[3].id};
          const at = i => { alClock = {i, t: 0.9}; try { const ps = ppPoseFor(S.frames[i]); return alPose(ps) !== ps; } finally { alClock = null; } };
          const out = [0,1,2,3,4,5].map(at); r.alive = {...r.alive, a: null, b2: null}; return out; })()""")
        print('range', rg)
        if rg != [False, False, True, True, False, False]: errs.append('range wrong: %s' % rg)
        # Thuộc tính row
        row = await pg.evaluate("(() => { const g = propsFor(sdSel()).find(g => g.id === 'layer'); const r = g && g.rows.find(r => r.k === 'al'); return r && r.text(); })()")
        print('row', row)
        if not row or '😉' not in row: errs.append('Thuộc tính row missing: %s' % row)
        if not await pg.evaluate("$('#alBtn').classList.contains('on')"): errs.append('#alBtn should light up')
        # undo the switch-off
        await pg.wait_for_timeout(600)
        await pg.evaluate("alSet(ppRoots()[0], null)"); await pg.wait_for_timeout(700)
        if await pg.evaluate("ppRoots()[0].alive"): errs.append('off did not clear')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        if not await pg.evaluate("!!ppRoots()[0].alive"): errs.append('undo did not bring it back')
        # reload
        await pg.evaluate("(async()=>{ await saveNow(); await openProject(curProjId); })()"); await pg.wait_for_timeout(1500)
        rl = await pg.evaluate("ppRoots()[0].alive")
        print('reload', rl)
        if not rl or not rl.get('seed'): errs.append('reload lost alive: %s' % rl)
        print('ERR', errs)
        await b.close()
asyncio.run(main())
