import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🎙 Làm sạch giọng: noise gate, level, trim silence (speech stays at the same time), original kept, undo, Đổi giọng → Gốc
srv = subprocess.Popen([sys.executable,'-m','http.server','9985'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 1 s quiet noise, 1.5 s soft "speech" (tone + noise), 1 s quiet noise
MKWAV = """() => { const sr = 22050, n = Math.round(3.5 * sr), d = new Float32Array(n); let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  for (let i = 0; i < n; i++) { const t = i / sr, sp = t >= 1 && t < 2.5; d[i] = 0.02 * rnd() + (sp ? 0.05 * Math.sin(2 * Math.PI * 180 * t) : 0); }
  return vcWav(d, sr); }"""
RMS = """async (ab, a, b) => { const { x, sr } = await vcDecode(ab); let s = 0, c = 0; for (let i = Math.floor(a * sr); i < Math.min(x.length, Math.floor(b * sr)); i++) { s += x[i] * x[i]; c++; } return Math.sqrt(s / Math.max(1, c)); }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9985/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        await pg.evaluate("(async()=>{ const buf = (%s)(); voiceAdd({name:'giọng', buf, vol:1, frameId:S.frames[0].id}); atlShow(true); scheduleSave(); })()" % MKWAV)
        await pg.wait_for_timeout(900)
        check('button off with nothing selected', await pg.evaluate("document.getElementById('atlVoiceClean').disabled"))
        await pg.evaluate("atlSel=voiceClips()[0].id; atlDraw()"); await pg.wait_for_timeout(200)
        check('button on for a voice clip', not await pg.evaluate("document.getElementById('atlVoiceClean').disabled"))
        n0 = await pg.evaluate("(async()=>(%s)(voiceClips()[0].buf, 0.1, 0.9))()" % RMS)
        s0 = await pg.evaluate("(async()=>(%s)(voiceClips()[0].buf, 1.2, 2.3))()" % RMS)
        st0 = await pg.evaluate("clipStart(voiceClips()[0], 'voice', frameStartTimes())")
        await pg.click('#atlVoiceClean'); await pg.wait_for_timeout(800)
        check('dialog with 3 options', await pg.evaluate("document.querySelectorAll('[data-vclo]').length") == 3)
        await pg.screenshot(path='lam_sach_giong.png')
        await pg.click('.dlg .btns >> text=Dùng'); await pg.wait_for_timeout(1500)
        c = await pg.evaluate("(()=>{const c=voiceClips()[0]; return {vcl: c.vcl, src: !!c.src0, off: clipOff(c), len: c.len, st: clipStart(c,'voice',frameStartTimes())}})()"); print('clip', c)
        check('clip cleaned, original kept', c['vcl'] and c['vcl']['n'] and c['src'])
        n1 = await pg.evaluate("(async()=>(%s)(voiceClips()[0].buf, 0.1, 0.9))()" % RMS)
        s1 = await pg.evaluate("(async()=>(%s)(voiceClips()[0].buf, 1.2, 2.3))()" % RMS)
        print('noise', n0, n1, 'speech', s0, s1)
        check('noise between words is much quieter', n1 / s1 < (n0 / s0) * 0.4)
        check('speech level raised to about -20 dB', 0.07 < s1 < 0.14 and s1 > s0 * 1.5)
        check('silence trimmed at the start and end', 0.8 < c['off'] < 1.0 and 1.5 < c['len'] < 1.8)
        check('speech stays at the same time', abs((c['st'] - c['off']) - (st0 - 0)) < 0.01)
        check('button shows on', await pg.evaluate("document.getElementById('atlVoiceClean').classList.contains('on')"))
        await pg.wait_for_timeout(600); await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        check('undo: back to the original clip', await pg.evaluate("(()=>{const c=voiceClips()[0]; return !c.vcl && !c.src0 && !c.len && !clipOff(c)})()"))
        await pg.evaluate("redo()"); await pg.wait_for_timeout(400)
        check('redo', await pg.evaluate("!!voiceClips()[0].vcl"))
        # 🎤 Đổi giọng → Gốc goes back to the first recording and drops the cleaning flag
        await pg.evaluate("(async()=>{ await vcApply(voiceClips()[0], '', 0); })()"); await pg.wait_for_timeout(600)
        n2 = await pg.evaluate("(async()=>(%s)(voiceClips()[0].buf, 0.1, 0.9))()" % RMS)
        check('Gốc restores the original', await pg.evaluate("!voiceClips()[0].vcl && !voiceClips()[0].src0") and abs(n2 - n0) < 0.002)
        # nothing to trim when there is no silence: only the level changes
        r = await pg.evaluate("(()=>{ const sr=22050, x=new Float32Array(sr); for(let i=0;i<sr;i++) x[i]=0.3*Math.sin(2*Math.PI*200*i/sr); return vclTrim(x, sr, 0, 1); })()")
        check('no silence → no trim', r == [0, 0])
        check('find entry', await pg.evaluate("FEATURES.some(f=>f.id==='voiceclean')"))
        await b.close()
        print('ERR', errs)
asyncio.run(main())
