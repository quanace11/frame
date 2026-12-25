import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
# 🎭 Thoại + diễn xuất (Võ Lâm D1–D3): Vietnamese vowel → mouth picture, mood per sentence, frames split while speaking,
# one undo step, .srt export (from 💬 subtitles, or from the texts on the film), dialog + Menu entries
srv = subprocess.Popen([sys.executable,'-m','http.server','9912'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
WAV = '''(() => { const sr = 22050, n = Math.round(sr * 2.4), buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, s) => [...s].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(8000 * Math.sin(i / sr * 2 * Math.PI * 220)), true);
  return buf; })()'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9912/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        # vowels
        v = await pg.evaluate("['ba','không','mẹ','ơi','quá','gì','mía','cơm','ư','tức'].map(w => { const x = dlVowel(w); return x.s + (x.lab0 ? '<' : '') + (x.lab1 ? '>' : ''); })")
        print('vowels', v)
        check('a/ă open, o/ô/u round, i/e flat, â/ơ half, m/b/p closed lips', v == ['open<', 'o', 'e<', 'half', 'open', 'e', 'half<', 'half>', 'e', 'e'])
        m = await pg.evaluate("['haha vui quá', 'Trời ơi thật sao?!', 'Câm mồm!', 'Xin lỗi nhé', 'Chào bạn'].map(dlMood)")
        print('moods', m)
        check('mood from words', m == ['happy', 'wow', 'angry', 'sad', 'normal'])
        # a character with the full mouth set, 4 frames of 600 ms, a voice with timed words
        await pg.evaluate("(async()=>{ await addFrame(); await addFrame(); await addFrame(); await selectFrame(0); await kitAdd({}); S.frames.forEach(f => { f.dur = 600; f.ppKey = true; }); ppRetween(); setTool('puppet'); ppSel = ppRoots()[0].id; ppSyncBar(); await swFill(); buildStrip(); })()"); await pg.wait_for_timeout(400)
        await pg.evaluate(f"(()=>{{ voiceAdd({{ name: 'giong.wav', buf: {WAV}, frameId: S.frames[0].id }}); const c = voiceClips()[0]; c.mouth = ppByRole('mouth').id; S.audio.subs = {{ cid: c.id, st: 'kara', w: [{{a:0.2,b:0.6,t:'Ba'}},{{a:0.65,b:1.0,t:'không',nl:1}},{{a:1.3,b:1.7,t:'haha'}},{{a:1.75,b:2.1,t:'vui',nl:1}}] }}; scheduleSave(); }})()")
        mid = await pg.evaluate("ppByRole('mouth').id")
        # face sets on the character: Vui / Bình thường (on the mouth piece: v 6 = smile)
        await pg.evaluate("""(()=>{ const r = ppPart(ppCharOf(ppByRole('mouth'))), k = charRid(ppByRole('mouth')); r.sets = [{ id: 'sv', name: 'Vui', k: 'face', v: { [k]: swIdx(ppByRole('mouth'), 'smile') } }, { id: 'sn', name: 'Bình thường', k: 'face', v: { [k]: 0 } }]; })()""")
        fc = await pg.evaluate("Object.keys(dlFaces(ppCharOf(ppByRole('mouth'))))")
        check('faces found by set name', sorted(fc) == ['happy', 'normal'])
        n0 = await pg.evaluate("S.frames.length")
        await pg.wait_for_timeout(700)
        r = await pg.evaluate("(async()=>{ const r = await dlRun({ lip: true, split: true, mood: true, moods: ['normal', 'happy'] }); stopPlay(); return r; })()")
        print('run', r)
        n1 = await pg.evaluate("S.frames.length")
        check('long frames split into ~0.1 s while speaking', n1 > n0 + 10 and r['na'] == n1 - n0)
        check('total length unchanged', await pg.evaluate("Math.abs(frameStartTimes()[S.frames.length] - 2.4) < 0.01"))
        sh = await pg.evaluate("(()=>{ const T = frameStartTimes(); return [0.45, 0.85, 1.15, 1.55, 1.95, 2.35].map(t => { let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t) i++; const l = S.frames[i].lip; return l && l.m ? l.m[ppByRole('mouth').id] : null; }); })()")
        print('mouth at 0.45 0.85 1.15 1.5 1.9 2.35', sh)
        check('Ba = open, không = round o, pause = closed, vui = round', sh[0] == 1 and sh[1] == 'o' and sh[2] == 0 and sh[4] == 'o')
        pic = await pg.evaluate("[swLipV(ppByRole('mouth'), 'o') === swIdx(ppByRole('mouth'), 'o'), swIdx(ppByRole('mouth'), 'o') > 0, swLipV({ alts: [] }, 'e') === 0]")
        check('mouth picture by name', all(pic))
        mood = await pg.evaluate(f"(()=>{{ const T = frameStartTimes(), at = t => {{ let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t) i++; return i; }}; const v = i => (S.frames[i].pp['{mid}'] || {{}}).v || 0; return [v(at(0.4)), v(at(1.5)), v(at(2.0))]; }})()")
        smile = await pg.evaluate("swIdx(ppByRole('mouth'), 'smile')")
        print('mouth v (face set) in sentence 1 / 2', mood, smile)
        check('sentence 2 shows the Vui set, sentence 1 normal', mood[0] == 0 and mood[1] == smile and mood[2] == smile)
        await pg.evaluate("render()")
        await pg.wait_for_timeout(300); await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        check('one undo removes the split frames + lip', await pg.evaluate(f"S.frames.length === {n0} && !S.frames.some(f => f.lip && f.lip.m && f.lip.m['{mid}'] != null)"))
        # SRT from the subtitles
        srt = await pg.evaluate("dlSrt()")
        print(srt)
        check('srt from subtitles: 2 cues with times', srt.startswith('1\n00:00:00,200 --> 00:00:01,') and '\n2\n00:00:01,300 --> ' in srt and 'Ba không' in srt and 'haha vui' in srt)
        # SRT from texts on the film when there are no subtitles
        await pg.evaluate("S.audio.subs = null; S.frames.forEach((f, i) => { f.texts = i < 2 ? [{ id: 'tA', str: 'Xin chào', x: 100, y: 100, size: 60, color: '#fff', style: 'caption' }] : i === 3 ? [{ id: 'tB', str: 'Tạm biệt', x: 100, y: 100, size: 60, color: '#fff', style: 'caption' }] : []; })")
        srt2 = await pg.evaluate("dlSrt()")
        print(srt2)
        check('srt from texts: runs of frames', srt2 == '1\n00:00:00,000 --> 00:00:01,200\nXin chào\n\n2\n00:00:01,800 --> 00:00:02,400\nTạm biệt\n')
        # UI: button in tab 🎵, Menu entries, dialog without subtitles offers 💬
        check('#dlBtn next to 🗣', await pg.evaluate("!!document.querySelector('#fxLip + #dlBtn')"))
        check('menu entries', await pg.evaluate("menuHtml().includes('data-m=\"dialog\"') && menuHtml().includes('data-m=\"srt\"')"))
        await pg.evaluate("dlDialog(); 0"); await pg.wait_for_timeout(300)
        check('dialog without subtitles asks for 💬', await pg.evaluate("[...document.querySelectorAll('.ov .btns button')].some(b => b.textContent.includes('Làm phụ đề'))"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.evaluate("(()=>{ const c = voiceClips()[0]; S.audio.subs = { cid: c.id, st: 'kara', w: [{a:0.2,b:0.6,t:'Câm'},{a:0.65,b:1.0,t:'mồm!',nl:1},{a:1.3,b:1.7,t:'haha'},{a:1.75,b:2.1,t:'vui',nl:1}] }; })()")
        await pg.evaluate("dlDialog(); 0"); await pg.wait_for_timeout(300)
        rows = await pg.evaluate("[...document.querySelectorAll('.dlRow select')].map(s => s.value)")
        print('dialog rows', rows)
        check('dialog lists sentences with guessed mood', rows == ['angry', 'happy'])
        await pg.screenshot(path='thoai_dien_xuat.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        print('ERR', errs); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
