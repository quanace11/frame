import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 💬 Phụ đề từng chữ: 💬 on the selected voice clip → paste words → split by the pauses of the sound → editor (drag edges,
# 👆 tap rhythm) → drawn on the film clock (play = export), follows the clip when it moves, undo, saved + reloaded, 3 styles
srv = subprocess.Popen([sys.executable,'-m','http.server','9896'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# a 2.4 s "voice": 3 bursts (words) at 0.2-0.6, 0.9-1.3, 1.6-2.0 s, silence between
WAV = '''(() => { const sr = 22050, n = Math.round(sr * 2.4), d = new Float32Array(n);
  for (const [a, b] of [[0.2, 0.6], [0.9, 1.3], [1.6, 2.0]]) for (let i = Math.round(a * sr); i < b * sr; i++) d[i] = 0.6 * Math.sin(i / sr * 2 * Math.PI * 220) * Math.sin((i / sr - a) / (b - a) * Math.PI);
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, s) => [...s].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return buf; })()'''
# yellow / white subtitle pixels in the final picture at film time t (bottom part of the frame)
PIX = '''async (t) => { const T = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t) i++; const c = makeCanvas(), base = makeCanvas();
  await renderFinalFrame(c.getContext('2d'), i, base, t - T[i], true); const d = c.getContext('2d').getImageData(0, Math.round(H * 0.55), W, Math.round(H * 0.4)).data; let y = 0, wt = 0;
  for (let k = 0; k < d.length; k += 4) { if (d[k] > 230 && d[k + 1] > 200 && d[k + 2] < 120) y++; else if (d[k] > 245 && d[k + 1] > 245 && d[k + 2] > 245) wt++; } return [y, wt]; }'''
# the same without subtitles, to subtract the background
PIX0 = '''async (t) => { const s = S.audio.subs; S.audio.subs = null; try { return await (''' + PIX + ''')(t); } finally { S.audio.subs = s; } }'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9896/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(5): await pg.click('#addBtn')
        await pg.evaluate("(async()=>{ const bg = bgOf(S.frames[0]); await ensureLoaded(bg); drawScene(bg.canvas.getContext('2d'), 'night', W, H); bg.ver++; S.frames.forEach(f=>{ f.dur = 500; f.bgId = bg.id; }); S.cur = 0; buildStrip(); updateFrameUI(); })()")
        await pg.evaluate(f"(()=>{{ voiceAdd({{ name: 'giong.wav', buf: {WAV}, frameId: S.frames[0].id }}); scheduleSave(); }})()")
        await pg.evaluate("atlShow(true)"); await pg.wait_for_timeout(500)
        check('💬 disabled with nothing selected', await pg.evaluate("document.querySelector('#atlSub').disabled"))
        await pg.evaluate("atlSel = voiceClips()[0].id; atlDraw(); atlSync()")
        check('💬 enabled on the voice clip', not await pg.evaluate("document.querySelector('#atlSub').disabled"))
        await pg.click('#atlSub'); await pg.wait_for_selector('#subIn')
        await pg.fill('#subIn', 'Ta không sợ'); await pg.click('[data-subst=kara]')
        await pg.click('.ov .btns >> text=Tự chia'); await pg.wait_for_selector('#subCv', timeout=10000)
        w = await pg.evaluate("window._subEd.s.w.map(w=>[w.t, w.a, w.b, w.nl||0])")
        print('auto words', w)
        check('3 words, one sentence', [x[0] for x in w] == ['Ta', 'không', 'sợ'] and w[2][3] == 1)
        check('each word starts at its burst of sound', all(abs(w[k][1] - s) < 0.15 for k, s in enumerate([0.2, 0.9, 1.6])))
        await pg.screenshot(path='phu_de_editor.png')
        # drag the start edge of word 2 later by 28 px (= 0.2 s)
        e = await pg.evaluate("(()=>{ const r = document.querySelector('#subCv').getBoundingClientRect(), s = window._subEd.s, t0 = Math.max(0, Math.min(0, s.w[0].a - 0.3)); return [r.left + (s.w[1].a - t0) * 140, r.top + 30, s.w[1].a, s.w[0].b]; })()")
        await pg.evaluate("""([x, y]) => { const c = document.querySelector('#subCv'), ev = (k, xx) => new PointerEvent(k, { pointerId: 5, pointerType: 'touch', clientX: xx, clientY: y, bubbles: true });
          c.dispatchEvent(ev('pointerdown', x)); for (let s = 1; s <= 4; s++) c.dispatchEvent(ev('pointermove', x + 7 * s)); c.dispatchEvent(ev('pointerup', x + 28)); }""", e)
        w2 = await pg.evaluate("window._subEd.s.w.map(w=>[w.a, w.b])")
        print('after drag', w2)
        check('drag edge moves the word start by 0.2 s', abs(w2[1][0] - (e[2] + 0.2)) < 0.03)
        await pg.click('.ov .btns >> text=Dùng phụ đề này'); await pg.wait_for_timeout(300)
        sb = await pg.evaluate("S.audio.subs")
        check('saved on the clip', sb and sb['cid'] == await pg.evaluate("voiceClips()[0].id") and sb['st'] == 'kara' and len(sb['w']) == 3)
        # shown on the film clock
        at = await pg.evaluate("[0.05, 0.4, 1.3, 1.8, 2.6].map(t => { const v = subAt(t); return v ? [v.words.length, v.k] : null; })")
        print('subAt', at)
        check('sentence shown while speaking, said word highlighted, gone after', at[0] is None and at[1] == [3, 0] and at[3] == [3, 2] and at[4] is None)
        y1 = await pg.evaluate(PIX, 1.8); b1 = await pg.evaluate(PIX0, 1.8); y0 = await pg.evaluate(PIX, 2.8); b0 = await pg.evaluate(PIX0, 2.8)
        print('pixels speaking / bg / after / bg', y1, b1, y0, b0)
        check('final picture (video) has the subtitle, highlighted word yellow', y1[0] - b1[0] > 300 and y1[1] - b1[1] > 300 and y0 == b0)
        # style word = one word at a time
        await pg.evaluate("S.audio.subs = { ...S.audio.subs, st: 'word' }")
        check('style Từng chữ = one word', await pg.evaluate("subAt(1.2).words.length===1 && subAt(1.2).words[0].t==='không'"))
        await pg.evaluate("S.audio.subs = { ...S.audio.subs, st: 'kara' }; scheduleSave()")
        # the clip moves on the timeline → the subtitles follow
        await pg.wait_for_timeout(600)
        await pg.evaluate("clipSetStart(voiceClips()[0], 'voice', 0.5); scheduleSave()")
        check('subtitles follow the moved voice clip', await pg.evaluate("subAt(0.6)===null && subAt(0.95).k===0"))
        await pg.wait_for_timeout(600); await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo moves it back', await pg.evaluate("subAt(0.45) && subAt(0.45).k===0"))
        # 👆 tap rhythm (real audio clock)
        await pg.evaluate("void subDialog()"); await pg.wait_for_selector('#subIn')
        await pg.click('.ov .btns >> text=Sửa thời gian'); await pg.wait_for_selector('#subCv')
        await pg.click('#subTap'); await pg.wait_for_timeout(100)
        moved = await pg.evaluate("window._subEd.now()")
        if moved is None:
            print('audio clock not running here: tap test skipped')
        else:
            for _ in range(3):
                await pg.wait_for_timeout(450); await pg.dispatch_event('#subTap', 'pointerdown')
            tw = await pg.evaluate("window._subEd.s.w.map(w=>[w.a, w.b])")
            print('tapped', tw)
            check('👆 taps set the word starts in order, ~0.45 s apart', tw[0][0] < tw[1][0] < tw[2][0] and abs((tw[2][0] - tw[1][0]) - 0.45) < 0.15 and abs(tw[0][1] - tw[1][0]) < 1e-6)
        await pg.click('.ov .btns >> text=Dùng phụ đề này'); await pg.wait_for_timeout(300)
        # removed + saved / reloaded
        await pg.evaluate("(async()=>{ await saveProject(); })()"); await pg.wait_for_timeout(1000)
        await pg.reload(); await pg.wait_for_timeout(1800)
        check('subtitles survive reload', await pg.evaluate("S.audio && S.audio.subs && S.audio.subs.w.length===3 && subClip() && subAt(S.audio.subs.w[1].a + 0.05).k===1"))
        await pg.evaluate("void subDialog()"); await pg.wait_for_selector('#subIn')
        check('dialog shows the old text', await pg.evaluate("document.querySelector('#subIn').value==='Ta không sợ'"))
        await pg.click('.ov .btns >> text=Bỏ phụ đề'); await pg.wait_for_timeout(200)
        check('🗑 Bỏ phụ đề', await pg.evaluate("!S.audio.subs && subAt(1)===null"))
        print('ERR', errs); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
