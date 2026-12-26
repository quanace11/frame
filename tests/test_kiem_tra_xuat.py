import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# ✅ Kiểm tra trước khi xuất + 📱 Xem như trên điện thoại (tính năng 37, export/preflight.js)
PORT = 9977
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
KINDS = "(async()=>{ const l = await pfCheck(); return l.map(p => p.lv + ':' + p.text + ':' + p.i); })()"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(3): await pg.click('#addBtn')
        await pg.evaluate("""(async()=>{ for (const f of S.frames) { await ensureLoaded(f); const x = f.canvas.getContext('2d'); x.fillStyle = '#2a6'; x.beginPath(); x.arc(540, 900, 200, 0, 7); x.fill(); f.ver++; f.dur = 1000; }
          buildStrip(); updateFrameUI(); })()""")
        l = await pg.evaluate(KINDS); print('clean', l)
        ok('a good film has no warning', l == [])
        # ---------- each rule ----------
        # text at the bottom (under the channel name) on frames 2-3, and a long sentence shown 1 s on frame 1
        await pg.evaluate("""S.frames[1].texts = [{ id: 'tb', str: 'Bấm theo dõi', x: 540, y: 1820, size: 90 }]; S.frames[2].texts = [{ id: 'tb', str: 'Bấm theo dõi', x: 540, y: 1820, size: 90 }];
          S.frames[0].texts = [{ id: 'tl', str: 'Đây là một câu\\nkhá dài mà người\\nxem không kịp\\nđọc hết', x: 540, y: 900, size: 36, style: 'caption' }]; 0""")
        l = await pg.evaluate(KINDS); print('texts', l)
        ok('🔴 text under the Shorts UI, once, at its first frame', len([x for x in l if x.startswith('red:')]) == 1 and 'lòi ra mép dưới' in l[0] and l[0].endswith(':1'))
        ok('🔴 comes first', l[0].startswith('red:'))
        ok('🟡 long text shown too short (13 words in 1 s)', any(x.startswith('yel:Chữ "Đây là') and 'cần khoảng 3,9 giây' in x and x.endswith(':0') for x in l))
        ok('short text shown long enough → no warning', not any('Bấm theo dõi" chỉ hiện' in x for x in l))
        # length over the Shorts limit
        await pg.evaluate("S.frames[3].dur = 200000; 0")
        l = await pg.evaluate(KINDS)
        ok('🟡 longer than the Shorts limit', any(x.startswith('yel:Phim dài') and 'tối đa 180 giây' in x for x in l))
        await pg.evaluate("S.frames[3].dur = 1000; S.frames[0].texts = []; S.frames[1].texts = []; S.frames[2].texts = []; 0")
        # audio: a 1 s sound effect at frame 1, then a 1 s voice at 9.5 s (film = 4 s) → silence + audio longer than the film
        await pg.evaluate("""(async()=>{ const sr = 8000, mk = s => { const n = sr * s, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, t) => [...t].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
            w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
            for (let k = 0; k < n; k++) v.setInt16(44 + k * 2, Math.sin(k / 6) * 8000, true); return b; };
          S.audio = S.audio || {}; S.audio.voice = { buf: mk(1), name: 'Giọng A', frameId: S.frames[3].id, dt: 0.6 };
          await audioPeaks(S.audio.voice.buf); })()""")
        await pg.wait_for_timeout(300)
        l = await pg.evaluate(KINDS); print('audio', l)
        ok('🟡 audio longer than the picture', any(x.startswith('yel:Âm thanh dài hơn hình 0,6 giây') and 'Giọng A' in x for x in l))
        await pg.evaluate("S.frames[3].dur = 2000; S.audio.voice.dt = 1.2; 0")
        l = await pg.evaluate(KINDS); print('silence', l)
        ok('🟡 long silence before the voice (4,2 s), no 0,2 s overrun warning', l == ['yel:Im lặng 4,2 giây (từ 0 giây):0'])
        await pg.evaluate("S.frames[3].dur = 1000; 0")
        await pg.evaluate("S.audio.voice.dt = 0; S.audio.voice.frameId = S.frames[0].id; 0")
        l = await pg.evaluate(KINDS); print('audio2', l)
        ok('🟡 picture longer than the sound (silent end)', any(x.startswith('yel:Hình dài hơn âm thanh 3 giây') and x.endswith(':1') for x in l))
        await pg.evaluate("delete S.audio.voice; 0")
        # empty first frame
        await pg.evaluate("(async()=>{ const f = S.frames[0]; await ensureLoaded(f); f.canvas.getContext('2d').clearRect(0, 0, W, H); f.ver++; })()")
        l = await pg.evaluate(KINDS); print('empty', l)
        ok('🟡 empty first frame', l == ['yel:Frame đầu trống: người xem lướt qua thấy màn hình trơn:0'])
        # ---------- the ✅ box in the export dialog + Tới chỗ đó ----------
        await pg.evaluate("S.frames[2].texts = [{ id: 'tb', str: 'Bấm theo dõi', x: 540, y: 1820, size: 90 }]; S.safe = 0; 0")
        await pg.evaluate("void exportVideoAsk()"); await pg.wait_for_selector('#pfBox .pfRow', timeout=8000)
        rows = await pg.evaluate("[...document.querySelectorAll('#pfBox .pfRow')].map(r => r.className + '|' + r.textContent)"); print('rows', rows)
        ok('box lists 🔴 then 🟡, summary says so', len(rows) == 2 and 'red' in rows[0] and 'yel' in rows[1] and await pg.evaluate("document.querySelector('#pfSum').textContent==='1 lỗi đỏ · 1 lưu ý' && document.querySelector('#pfBox').classList.contains('bad')"))
        await pg.click('#pfBox [data-pfgo="0"]'); await pg.wait_for_timeout(400)
        ok('Tới chỗ đó: dialog closed, frame 3 shown, safe zone on', await pg.evaluate("!document.querySelector('.ov') && S.cur===2 && S.safe===1"))
        # main button with a red error → asks; Sửa lại = no export; Vẫn xuất = export
        await pg.evaluate("window._n = 0; xfRun = () => { window._n++; }; void exportVideoAsk()"); await pg.wait_for_selector('#pfBox .pfRow', timeout=8000)
        await pg.click('.ov .btns .btn.primary'); await pg.wait_for_selector('.ov h3 >> text=Còn 1 lỗi', timeout=5000)
        await pg.click('.ov .btns >> text=Sửa lại'); await pg.wait_for_timeout(300)
        ok('Sửa lại: nothing exported', await pg.evaluate("window._n===0 && !document.querySelector('.ov')"))
        await pg.evaluate("void exportVideoAsk()"); await pg.wait_for_selector('#pfBox .pfRow', timeout=8000)
        await pg.click('.ov .btns .btn.primary'); await pg.wait_for_selector('.ov h3 >> text=Còn 1 lỗi', timeout=5000)
        await pg.click('.ov .btns >> text=Vẫn xuất'); await pg.wait_for_timeout(300)
        ok('Vẫn xuất: exports', await pg.evaluate("window._n===1"))
        # only 🟡 → exports straight away
        await pg.evaluate("S.frames[2].texts = []; void exportVideoAsk()"); await pg.wait_for_function("document.querySelector('#pfSum') && document.querySelector('#pfSum').textContent.includes('lưu ý')", timeout=8000)
        await pg.click('.ov .btns .btn.primary'); await pg.wait_for_timeout(500)
        ok('only 🟡: no extra question, exports', await pg.evaluate("window._n===2 && !document.querySelector('.ov')"))
        # ---------- 📱 phone preview ----------
        await pg.evaluate("(async()=>{ const f = S.frames[0]; await ensureLoaded(f); const x = f.canvas.getContext('2d'); x.fillStyle = '#e00000'; x.fillRect(0, 0, W, H); f.ver++; })()")
        await pg.evaluate("void exportVideoAsk()"); await pg.wait_for_selector('#pfPhoneBtn')
        await pg.click('#pfPhoneBtn'); await pg.wait_for_selector('#pfPh canvas', timeout=8000); await pg.wait_for_timeout(500)
        ph = await pg.evaluate("""(()=>{ const c = document.querySelector('#pfPh canvas'), r = c.getBoundingClientRect(), x = c.getContext('2d'), d = x.getImageData(c.width / 2 | 0, c.height / 2 | 0, 1, 1).data;
          return { ar: r.width / r.height, h: r.height, px: [...d.slice(0, 3)], side: !!document.querySelector('#pfPh .pfSide'), dlg: !!document.querySelector('.ov'), t: PH.t }; })()""")
        print('phone', ph)
        ok('📱 opens a 9:16 phone over the app (export dialog closed)', abs(ph['ar'] - 9 / 16) < 0.01 and ph['h'] > 600 and not ph['dlg'] and ph['side'])
        ok('📱 shows the film (frame 1 red)', ph['px'][0] > 200 and ph['px'][1] < 40)
        await pg.wait_for_timeout(1500)
        t1 = await pg.evaluate("PH.t"); print('t after 1.5 s', t1)
        ok('📱 it plays on the film clock (now in frame 2)', 1.0 < t1 < 3.5)
        px2 = await pg.evaluate("(()=>{ const c = document.querySelector('#pfPh canvas'), d = c.getContext('2d').getImageData(c.width / 2 | 0, c.height / 2 | 0, 1, 1).data; return [...d.slice(0, 3)]; })()")
        ok('📱 frame 2 is drawn (green dot in the middle)', px2[1] > 120 and px2[0] < 100)
        await pg.click('#pfPhPlay'); await pg.wait_for_timeout(100); ta = await pg.evaluate("PH.t"); await pg.wait_for_timeout(500); tb = await pg.evaluate("PH.t")
        ok('⏸ pauses', ta == tb and await pg.evaluate("!document.querySelector('.pfPause').hidden"))
        await pg.click('#pfPhUi')
        ok('🙈 hides the fake buttons', await pg.evaluate("getComputedStyle(document.querySelector('.pfSide')).display==='none'"))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(300)
        ok('Space resumes here, not the app player', await pg.evaluate("PH.run && !playing"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        ok('Esc closes, app free', await pg.evaluate("!document.querySelector('#pfPh') && PH===null && trSrc===null"))
        await pg.evaluate("pfPhone()"); await pg.wait_for_selector('#pfPh canvas', timeout=8000)
        await pg.click('#pfPhClose'); await pg.wait_for_timeout(200)
        ok('✕ Đóng closes', await pg.evaluate("!document.querySelector('#pfPh')"))
        # portrait iPad
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.evaluate("pfPhone()"); await pg.wait_for_selector('#pfPh canvas', timeout=8000)
        fit = await pg.evaluate("(()=>{ const r = document.querySelector('#pfPh .pfPhone').getBoundingClientRect(), c = document.querySelector('.pfCtl').getBoundingClientRect(); return [r.top >= 0, r.bottom <= c.top + 1, c.bottom <= innerHeight, r.width <= innerWidth]; })()")
        ok('📱 fits the portrait screen with its buttons', all(fit))
        await pg.keyboard.press('Escape')
        await b.close()
        print('ERR', errs + fails)
asyncio.run(main())
