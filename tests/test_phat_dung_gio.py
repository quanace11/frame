import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9827'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# ▶ Phát đúng giờ: chuẩn bị (dựng hình, giải mã tiếng) tách khỏi thời gian phát; máy chậm thì bỏ bớt hình chứ phim không dài ra;
# hình theo tiếng đang nghe; vòng lặp không trôi; ⚡ Tự hạ dựng lại cache mà không đứng hình
ERR = []
# phát 1 lần, ghi: ms chuẩn bị, ms phát, các hình đã chiếu, lệch lớn nhất giữa hình / đồng hồ và tiếng / đồng hồ (giây)
PLAY = '''async (busy) => { S.loop = false; await selectFrame(0); freePlayCache(); PQ.down = 1; PQ.late = []; const c0 = performance.now(); await startPlay(); const t0 = performance.now(), T = frameStartTimes(), seen = [playIdx]; let snd = 0, nSnd = 0, end = 0;
  await new Promise(res => { const tick = () => { if (!playing) { end = performance.now(); return res(); }
    if (playIdx !== seen[seen.length - 1]) seen.push(playIdx);
    const p = playAudioPos(); if (p != null) { nSnd++; snd = Math.max(snd, Math.abs(p - (pNow() - playT0) / 1000)); }
    if (busy) { const b = performance.now(); while (performance.now() - b < busy); }
    setTimeout(tick, 4); }; tick(); });
  return { prep: t0 - c0, ms: end - t0, want: T[T.length - 1] * 1000, seen, snd, nSnd }; }'''
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await br.new_page(viewport={'width': 1100, 'height': 800})
        pg.on('pageerror', lambda e: ERR.append(str(e)))
        await pg.goto('http://localhost:9827/index.html'); await pg.wait_for_function('typeof startPlay === "function" && S.frames && S.frames.length', timeout=30000)
        await pg.add_style_tag(content='.ov{display:none}'); await pg.wait_for_timeout(400)
        # 60 hình × 1/30 s = 2 giây
        await pg.evaluate('''async () => { while (S.frames.length < 60) S.frames.push(newFrameObj(S.frames[0].bgId)); S.frames.forEach((f, i) => { f.dur = 1000 / 30; const x = f.canvas && f.canvas.getContext('2d'); if (x) { x.fillRect(i * 9, 200, 60, 60); f.ver++; } }); buildStrip(); await selectFrame(0); }''')

        r = await pg.evaluate(PLAY, 0); print('máy rảnh', {k: v if k != 'seen' else len(v) for k, v in r.items()})
        assert abs(r['ms'] - r['want']) < 200 and r['seen'] == sorted(set(r['seen'])), r
        # mỗi vòng máy bận 90 ms (gần 3 hình): vẫn hết phim đúng giờ, hình chỉ đi tới
        r = await pg.evaluate(PLAY, 90); print('máy bận', {k: v if k != 'seen' else len(v) for k, v in r.items()})
        assert abs(r['ms'] - r['want']) < 350 and r['seen'] == sorted(set(r['seen'])) and 8 < len(r['seen']) < 45 and r['seen'][-1] >= 52, r
        print('OK đúng giờ')

        # có tiếng, giải mã mất 700 ms: nằm trong phần chuẩn bị, hình không chạy trước tiếng
        await pg.evaluate('''() => { S.audio = S.audio || {}; S.audio.sfx = [{ id: 'a', kind: 'pop', frameId: S.frames[15].id, vol: 0.5 }]; const o = sfxBuffer; window.__slow = 700; sfxBuffer = async k => { await new Promise(r => setTimeout(r, window.__slow)); return o(k); }; }''')
        for busy in (0, 90):
            r = await pg.evaluate(PLAY, busy); print('có tiếng', busy, {k: v if k != 'seen' else len(v) for k, v in r.items()})
            assert r['prep'] >= 690 and abs(r['ms'] - r['want']) < 400 and r['nSnd'] > 5 and r['snd'] < 0.15, r
        # tiếng bị kéo lệch 0,3 s giữa chừng (loa khựng): hình chỉnh theo tiếng
        r = await pg.evaluate('''async () => { await selectFrame(0); await startPlay(); await new Promise(r => setTimeout(r, 300)); playSync.t0 += 0.3; await new Promise(r => setTimeout(r, 700)); const p = playAudioPos(), T = frameStartTimes(), i = playIdx; stopPlay(); return { p, lo: T[i], hi: T[i + 1] }; }''')
        assert r['lo'] - 0.1 < r['p'] < r['hi'] + 0.1, r
        # dừng lúc còn đang chuẩn bị: không phát, không có tiếng
        r = await pg.evaluate('''async () => { const q = startPlay(); await new Promise(r => setTimeout(r, 200)); const was = playPreparing; stopPlay(); await q; await new Promise(r => setTimeout(r, 900)); return [was, playing, playSync === null]; }''')
        assert r == [True, False, True], r
        # hoàn tác lúc còn đang chuẩn bị cũng vậy: trước đây hình không chạy mà tiếng vẫn kêu
        r = await pg.evaluate('''async () => { pushVecUndo(curFrame(), cloneVec(curFrame().vec)); const q = startPlay(); await new Promise(r => setTimeout(r, 200)); const was = playPreparing; await undo(); await q; await new Promise(r => setTimeout(r, 900)); return [was, playing, playSync === null]; }''')
        assert r == [True, False, True], r
        print('OK tiếng khớp hình')

        # lặp: 5 vòng của đoạn 10 hình không trôi khỏi đồng hồ
        r = await pg.evaluate('''async () => { S.audio.sfx = []; S.loop = true; msel = new Set(S.frames.slice(20, 30).map(f => f.id)); await startPlay(); const t0 = performance.now(); let laps = 0, last = playIdx, bad = 0, t = 0;
          while (laps < 5) { await new Promise(r => setTimeout(r, 3)); if (playIdx < 20 || playIdx > 29) bad++; if (playIdx < last) { laps++; t = performance.now() - t0; } last = playIdx; } stopPlay(); S.loop = false; msel = null; return { t, bad }; }''')
        print('lặp', r); assert r['bad'] == 0 and abs(r['t'] - 5000 / 3) < 150, r

        # ⚡ Tự hạ trong lúc phát: dựng lại cache chậm (25 ms mỗi hình) vẫn không đứng hình; cỡ dự án (= cỡ xuất) không đổi
        r = await pg.evaluate('''async () => { await selectFrame(0); PQ.auto = true; PQ.down = 1; PQ.late = []; await startPlay(); const w0 = S.frames[30].play.width, size = [W, H], o = drawCol; drawCol = (...a) => { const b = performance.now(); while (performance.now() - b < 25); return o(...a); };
          for (let i = 0; i < 8; i++) pqTick(300, 33); const down = PQ.down, busy = PQ.busy; let gap = 0, t = performance.now(); while (playing) { await new Promise(r => setTimeout(r, 0)); const n = performance.now(); gap = Math.max(gap, n - t); t = n; }
          drawCol = o; const w1 = S.frames[1].play.width; PQ.down = 1; return { down, busy, gap, w0, w1, same: size[0] === W && size[1] === H }; }''')
        print('tự hạ', r); assert r['down'] == 0.5 and r['busy'] and r['gap'] < 300 and r['w1'] < r['w0'] and r['same'], r
        print('OK lặp + tự hạ')
        await br.close()
asyncio.run(main())
print('ERR', ERR); assert not ERR, ERR
