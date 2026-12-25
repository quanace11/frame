import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🎤 Đổi giọng: pitch shift keeps the length, 6 kinds, new clip keeps the original file (src0), Gốc goes back, undo, saved
srv = subprocess.Popen([sys.executable,'-m','http.server','9984'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
MKWAV = """(sec, hz) => { const sr = 22050, n = Math.round(sec * sr), d = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = 0.5 * Math.sin(2 * Math.PI * hz * t) * Math.min(1, t * 20, (sec - t) * 20); }
  return vcWav(d, sr); }"""
# dominant frequency by zero crossings in the middle of a buffer
ZC = """async (ab) => { const { x, sr } = await vcDecode(ab); const a = Math.floor(x.length * 0.3), b = Math.floor(x.length * 0.7); let z = 0; for (let i = a + 1; i < b; i++) if ((x[i - 1] < 0) !== (x[i] < 0)) z++; return [z / 2 / ((b - a) / sr), x.length / sr]; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9984/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        # pure functions: length kept, pitch moves
        r = await pg.evaluate("""(()=>{ const sr=22050, n=sr*2, x=new Float32Array(n); for(let i=0;i<n;i++) x[i]=Math.sin(2*Math.PI*220*i/sr)*0.5;
          const zc=y=>{let z=0; for(let i=sr*0.5;i<sr*1.5;i++) if((y[i-1]<0)!==(y[i]<0)) z++; return z/2;};
          const out={}; for (const k of ['kid','old','chip','robot','cave']) { const y=vcRender(x,sr,k,0.8); out[k]=[y.length, zc(y), vcPeak(y)]; } out.orig=[n, zc(x), vcPeak(x)]; return out; })()""")
        print('render', r)
        check('every kind keeps the length', all(v[0] == r['orig'][0] for v in r.values()))
        check('kid is higher', r['kid'][1] > r['orig'][1] * 1.25)
        check('chipmunk is much higher', r['chip'][1] > r['orig'][1] * 1.6)
        check('old man is lower', r['old'][1] < r['orig'][1] * 0.92)
        check('peaks kept near the original', all(abs(v[2] - 0.5) < 0.12 for v in r.values()))
        # a voice clip on the timeline
        await pg.evaluate("(async(mk)=>{ const buf = (%s)(2, 200); voiceAdd({name:'giọng', buf, vol:1, frameId:S.frames[0].id}); atlShow(true); scheduleSave(); })()" % MKWAV)
        await pg.wait_for_timeout(900)
        check('button off with nothing selected', await pg.evaluate("document.getElementById('atlVoiceFx').disabled"))
        await pg.evaluate("atlSel=voiceClips()[0].id; atlDraw()"); await pg.wait_for_timeout(200)
        check('button on for a voice clip', not await pg.evaluate("document.getElementById('atlVoiceFx').disabled"))
        f0 = await pg.evaluate("(async()=>(%s)(voiceClips()[0].buf))()" % ZC)
        await pg.click('#atlVoiceFx'); await pg.wait_for_timeout(800)
        check('dialog with 6 kinds', await pg.evaluate("document.querySelectorAll('[data-vck]').length") == 6)
        await pg.click('[data-vck="chip"]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='doi_giong.png')
        await pg.click('.dlg .btns >> text=Dùng'); await pg.wait_for_timeout(1500)
        c = await pg.evaluate("(()=>{const c=voiceClips()[0]; return {k: c.vfx&&c.vfx.k, src: !!c.src0, same: c.buf===c.src0}})()"); print('clip', c)
        check('clip changed, original kept', c['k'] == 'chip' and c['src'] and not c['same'])
        f1 = await pg.evaluate("(async()=>(%s)(voiceClips()[0].buf))()" % ZC); print('freq', f0, f1)
        check('new clip higher, same length', f1[0] > f0[0] * 1.5 and abs(f1[1] - f0[1]) < 0.02)
        check('button shows on', await pg.evaluate("document.getElementById('atlVoiceFx').classList.contains('on')"))
        # undo → original
        await pg.wait_for_timeout(600); await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        check('undo: back to the original voice', await pg.evaluate("!voiceClips()[0].vfx && !voiceClips()[0].src0"))
        await pg.evaluate("redo()"); await pg.wait_for_timeout(400)
        check('redo', await pg.evaluate("!!voiceClips()[0].vfx"))
        # robot from the changed clip uses the ORIGINAL file, not the chipmunk one
        await pg.evaluate("(async()=>{ await vcApply(voiceClips()[0], 'robot', 0.6); })()"); await pg.wait_for_timeout(800)
        same0 = await pg.evaluate("(async()=>{ const c=voiceClips()[0]; return c.vfx.k==='robot' && !!c.src0 })()")
        check('robot made from the original', same0)
        # save + reload keeps both files
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(1200)
        await pg.reload(); await pg.wait_for_timeout(2000)
        d = await pg.query_selector('.dlg .btns >> text=Bắt đầu vẽ')
        if d: await d.click(); await pg.wait_for_timeout(300)
        st = await pg.evaluate("(()=>{const c=voiceClips()[0]; return c ? [c.vfx&&c.vfx.k, c.src0 instanceof ArrayBuffer, c.buf instanceof ArrayBuffer, c.src0&&c.src0.byteLength] : null})()"); print('reload', st)
        check('after reload: changed voice + original file', st and st[0] == 'robot' and st[1] and st[2])
        # Gốc = back to the original file
        await pg.evaluate("(async()=>{ await vcApply(voiceClips()[0], '', 0); })()"); await pg.wait_for_timeout(600)
        f2 = await pg.evaluate("(async()=>(%s)(voiceClips()[0].buf))()" % ZC)
        check('Gốc restores the original', await pg.evaluate("!voiceClips()[0].src0 && !voiceClips()[0].vfx") and abs(f2[0] - f0[0]) < 5)
        check('find entry', await pg.evaluate("FEATURES.some(f=>f.id==='voicefx')"))
        await b.close()
        print('ERR', errs)
asyncio.run(main())
