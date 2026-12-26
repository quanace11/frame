import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
# 🗣 Nhép miệng theo âm thanh giọng (voice-lip.js): made-up vowels (pulse train through formant filters) → 5 mouth shapes,
# silence / short dip = closed, hiss = e, child voice still right, frames split while speaking, one undo step, dialog + old mode
srv = subprocess.Popen([sys.executable,'-m','http.server','9968'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# segments [kind, seconds, F1, F2]; f0 = pitch, fk = formant scale (child voice)
SYN = '''((segs, f0, fk) => { const sr = 22050; let n = 0; segs.forEach(s => n += Math.round(s[1] * sr)); const x = new Float32Array(n);
  let p = 0, ph = 0, seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  for (const [k, d, F1, F2] of segs) {
    const m = Math.round(d * sr), fs = [[F1 * fk, 80], [F2 * fk, 100], [2600 * fk, 140]].map(([F, B]) => { const r = Math.exp(-Math.PI * B / sr), c = 2 * r * Math.cos(2 * Math.PI * F / sr); return { a1: c, a2: -r * r, g: 1 - r, y1: 0, y2: 0 }; });
    for (let i = 0; i < m; i++, p++) {
      let v = 0;
      if (k === 'v') { ph += f0 / sr; if (ph >= 1) { ph -= 1; v = 1; } let s = v; for (const q of fs) { const y = q.g * s + q.a1 * q.y1 + q.a2 * q.y2; q.y2 = q.y1; q.y1 = y; s = y; } v = s; }
      else if (k === 's') v = rnd() - rnd();
      else if (k === 'm') v = 0;
      x[p] = v;
    }
    let e = 0; for (let i = p - m; i < p; i++) e += x[i] * x[i]; e = Math.sqrt(e / Math.max(1, m)); const g = e ? (k === 's' ? 0.04 : 0.15) / e : 0;
    for (let i = p - m; i < p; i++) x[i] = Math.max(-0.95, Math.min(0.95, x[i] * g));
  }
  return { x, sr }; })'''
SEGS = [['m', 0.3, 0, 0], ['v', 0.4, 800, 1250], ['m', 0.06, 0, 0], ['v', 0.4, 290, 2300], ['m', 0.3, 0, 0], ['v', 0.4, 330, 800], ['m', 0.3, 0, 0], ['v', 0.4, 520, 1450], ['m', 0.3, 0, 0], ['s', 0.3, 0, 0], ['m', 0.3, 0, 0]]
# expected shape at the middle of each sound
MIDS = [[0.15, 'closed'], [0.5, 'open'], [0.73, 'closed'], [0.96, 'e'], [1.31, 'closed'], [1.66, 'o'], [2.01, 'closed'], [2.36, 'half'], [2.71, 'closed'], [3.01, 'e'], [3.31, 'closed']]
WAVJS = '''(({ x, sr }) => { const n = x.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, s) => [...s].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(32000 * x[i]), true); return buf; })'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok, extra=''):
            print(name, ok, extra)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9968/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        # shapes straight from the samples: adult voice, then a child voice (higher pitch + formants)
        for name, f0, fk in [['adult', 120, 1.0], ['child', 260, 1.22]]:
            got = await pg.evaluate(f"(() => {{ const s = {SYN}({json.dumps(SEGS)}, {f0}, {fk}), A = vlAnalyze(s.x, s.sr), sh = vlShapes(A); return {json.dumps(MIDS)}.map(([t]) => sh[A.findIndex(r => r.t >= t)]); }})()")
            want = [m[1] for m in MIDS]
            check(f'{name}: a open, dip closed, i e, u o, ơ half, s e, silence closed', got == want, str(got))
        # a character with the full mouth set, 3 frames of 1.2 s, the adult voice as a clip
        await pg.evaluate("(async()=>{ await addFrame(); await addFrame(); await selectFrame(0); await kitAdd({}); S.frames.forEach(f => { f.dur = 1200; f.ppKey = true; }); ppRetween(); setTool('puppet'); ppSel = ppRoots()[0].id; ppSyncBar(); await swFill(); buildStrip(); })()"); await pg.wait_for_timeout(400)
        await pg.evaluate(f"(() => {{ voiceAdd({{ name: 'giong.wav', buf: {WAVJS}({SYN}({json.dumps(SEGS + [['m', 0.6, 0, 0]])}, 120, 1)), frameId: S.frames[0].id }}); voiceClips()[0].mouth = ppByRole('mouth').id; scheduleSave(); }})()")
        mid = await pg.evaluate("ppByRole('mouth').id")
        await pg.wait_for_timeout(700)
        n0 = await pg.evaluate("S.frames.length")
        r = await pg.evaluate("vlRun({ split: true })")
        print('run', r)
        n1 = await pg.evaluate("S.frames.length")
        check('long frames split to ~0.1 s while speaking', n1 > 30 and r['na'] == n1 - n0 and r['n'] > 10, f'{n0} -> {n1}')
        tl = await pg.evaluate("[frameStartTimes()[S.frames.length], clipLen(voiceClips()[0], 'voice')]")
        check('voice longer than the film: frames added to cover it', tl[0] >= tl[1] > 3.7, str(tl))
        at = await pg.evaluate(f"(() => {{ const T = frameStartTimes(); return {json.dumps(MIDS)}.map(([t]) => {{ let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t) i++; const l = S.frames[i].lip; return l && l.m ? l.m['{mid}'] : null; }}); }})()")
        print('mouth per sound', at)
        check('frames: open 1, m dip 0, i e, u o, ơ 0.5, hiss e, pauses 0', at[1] == 1 and at[2] == 0 and at[3] == 'e' and at[5] == 'o' and at[7] == 0.5 and at[9] == 'e' and at[4] == 0 and at[6] == 0 and at[0] == 0)
        check('o / e pictures are used', await pg.evaluate(f"swLipV(ppByRole('mouth'), 'o') === swIdx(ppByRole('mouth'), 'o') && swIdx(ppByRole('mouth'), 'e') > 0"))
        flick = await pg.evaluate(f"(() => {{ const v = S.frames.map(f => f.lip && f.lip.m ? f.lip.m['{mid}'] : null); let bad = 0; for (let i = 1; i < v.length - 1; i++) if (v[i] !== 0 && v[i - 1] === v[i + 1] && v[i] !== v[i - 1]) bad++; return bad; }})()")
        check('no one-frame flicker', flick == 0, str(flick))
        await pg.evaluate("render()"); await pg.screenshot(path='nhep_mieng_giong.png')
        await pg.wait_for_timeout(300); await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        check('one undo removes the added frames + lip', await pg.evaluate(f"S.frames.length === {n0} && !S.frames.some(f => f.lip && f.lip.m && f.lip.m['{mid}'] != null)"))
        # dialog: 🗣 opens the choice; 5 hình runs; old 3 mức still asks to add frames
        await pg.click('[data-tool=fx]'); await pg.wait_for_timeout(200)
        await pg.evaluate("(() => { const t = document.querySelector('[data-tab=audio]'); document.querySelectorAll('.tabhide').forEach(e => e.classList.remove('tabhide')); })()")
        await pg.evaluate("document.getElementById('fxLip').click()"); await pg.wait_for_selector('#vlKinds', timeout=5000)
        check('dialog has 2 kinds + split box', await pg.evaluate("document.querySelectorAll('[data-vlk]').length === 2 && !!document.getElementById('vlSplit')"))
        await pg.click('[data-vlk=shape]'); await pg.click('.dlg .btns >> text=✓ Nhép miệng'); await pg.wait_for_timeout(2500)
        check('dialog run adds lip shapes', await pg.evaluate(f"S.frames.some(f => f.lip && f.lip.m && f.lip.m['{mid}'] === 'o')"))
        check('choice remembered', await pg.evaluate("JSON.parse(localStorage.getItem('fs-vlip')).k === 'shape'"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.getElementById('fxLip').click()"); await pg.wait_for_selector('#vlKinds', timeout=5000)
        await pg.click('[data-vlk=lvl]'); await pg.click('.dlg .btns >> text=✓ Nhép miệng')
        await pg.wait_for_selector('text=Thêm frame', timeout=10000); await pg.click('.dlg .btns >> text=Thêm frame'); await pg.wait_for_timeout(2000)
        lv = await pg.evaluate(f"[...new Set(S.frames.map(f => f.lip && f.lip.m ? f.lip.m['{mid}'] : null))].sort()")
        check('3 mức still gives only 0 / 0.5 / 1', all(v in (0, 0.5, 1) for v in lv if v is not None) and 1 in lv, str(lv))
        print('ERR', errs)
        await b.close()
asyncio.run(main())
