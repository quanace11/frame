import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🎙 Thu giọng ngay trong app (tính năng 20, audio/record.js) — micro giả của Chrome (tiếng bíp)
PORT = 9973
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 1366, 'height': 1024})
        await ctx.grant_permissions(['microphone'], origin=f'http://localhost:{PORT}')
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='.tabhide{display:flex!important}';document.head.append(s)})")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        # 4 frames of 0.5 s, record from frame 2
        await pg.evaluate("(async()=>{for(let i=0;i<3;i++) await addFrame(); S.frames.forEach(f=>f.dur=500); selectFrame(1);})()"); await pg.wait_for_timeout(500)
        await pg.evaluate("REC.count=1")
        ok('nút 🎙 Thu trên dòng Giọng + tab Âm thanh', await pg.evaluate("!!document.getElementById('atlRec') && !!document.getElementById('fxVoiceRec')"))
        await pg.evaluate("document.getElementById('fxVoiceRec').click()"); await pg.wait_for_timeout(800)
        ok('mở hộp thu, micro đã mở', await pg.is_visible('#recGo') and await pg.evaluate("!!REC.stream"))
        ok('hộp thu nằm dưới, không che khung', await pg.evaluate("(()=>{const r=document.querySelector('.recDlg').getBoundingClientRect();return r.top>innerHeight*0.45})()"))
        await pg.click('#recGo'); await pg.wait_for_timeout(300)
        ok('đếm ngược hiện số', await pg.evaluate("!!document.querySelector('.recCd')"))
        await pg.wait_for_timeout(1500)
        ok('đang thu: phim phát từ frame 2', await pg.evaluate("REC.on && playing") and '⏹' in await pg.text_content('#recGo'))
        await pg.wait_for_timeout(900)
        ok('sóng âm chạy trực tiếp', await pg.evaluate("REC.peaks.length>5 && REC.peaks.some(x=>x>0.01)"))
        await pg.screenshot(path='thu_giong.png')
        await pg.click('#recGo'); await pg.wait_for_timeout(500)
        ok('dừng: có Nghe lại / Thu lại / Dùng, phim dừng', await pg.is_visible('#recPlay') and await pg.is_visible('#recAgain') and await pg.is_visible('#recUse') and not await pg.evaluate("playing"))
        dur = await pg.evaluate("REC.chunks.reduce((a,c)=>a+c.length,0)/REC.sr")
        ok(f'thu được ~0,9 s ({dur:.2f})', 0.5 < dur < 2.0)
        await pg.click('#recPlay'); await pg.wait_for_timeout(300)
        # retake then use
        await pg.click('#recAgain'); await pg.wait_for_timeout(1300)
        ok('Thu lại: đếm rồi thu tiếp', await pg.evaluate("REC.on"))
        await pg.wait_for_timeout(700); await pg.click('#recGo'); await pg.wait_for_timeout(400)
        n0 = await pg.evaluate("voiceClips().length")
        await pg.click('#recUse'); await pg.wait_for_timeout(800)
        info = await pg.evaluate("(()=>{const c=voiceClips().at(-1);const v=new DataView(c.buf);return {n:voiceClips().length, fid:c.frameId===S.frames[1].id, riff:String.fromCharCode(v.getUint8(0),v.getUint8(1),v.getUint8(2),v.getUint8(3)), name:c.name, st:voiceStart(c)}})()")
        ok('Dùng = thêm 1 giọng', info['n'] == n0 + 1 and info['riff'] == 'RIFF' and '🎙' in info['name'])
        ok('giọng bắt đầu đúng frame lúc thu', info['fid'] and info['st'] == 1)
        ok('đóng hộp thì nhả micro', await pg.evaluate("!REC.stream && !document.querySelector('.recOv')"))
        ok('dòng 🎚 mở, có đoạn giọng', await pg.evaluate("atlOpen()"))
        dec = await pg.evaluate("(async()=>{const c=voiceClips().at(-1);const ac=new OfflineAudioContext(1,44100,44100);const ab=await ac.decodeAudioData(c.buf.slice(0));return ab.duration})()")
        ok('WAV giải mã được', dec > 0.3)
        # undo removes it
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        ok('hoàn tác bỏ giọng vừa thu', await pg.evaluate("voiceClips().length") == n0)
        # survives save + reload
        await pg.evaluate("redo()"); await pg.wait_for_timeout(500); await pg.evaluate("saveNow()"); await pg.wait_for_timeout(800)
        await pg.reload(); await pg.wait_for_timeout(1800)
        ok('lưu + mở lại còn giọng thu', await pg.evaluate("voiceClips().some(c=>c.name.includes('🎙'))"))
        # Close during recording lets the mic go
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove()); REC.count=1")
        await pg.evaluate("recDialog(); 0"); await pg.wait_for_timeout(700); await pg.click('#recGo'); await pg.wait_for_timeout(1500)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        ok('Esc khi đang thu: dừng phim, nhả micro', await pg.evaluate("!playing && !REC.stream && !REC.on"))
        # denied
        await pg.evaluate("navigator.mediaDevices.getUserMedia=async()=>{const e=new Error('no');e.name='NotAllowedError';throw e}; 0")
        await pg.evaluate("recDialog(); 0"); await pg.wait_for_timeout(500)
        t = await pg.evaluate("[...document.querySelectorAll('.ov h3')].map(h=>h.textContent).join('|')")
        ok('bị chặn micro: giải thích bằng hộp thoại', 'Chưa dùng được micro' in t and not await pg.evaluate("!!document.querySelector('.recOv')"))
        await b.close()
        print('FAILS', fails)
        print('ERR', errs + fails)

asyncio.run(main())
