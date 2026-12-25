import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
# 🎭 Thoại theo vai (role-lines.js, Frame VL E2): 2 nhân vật, mỗi câu gán 1 vai → chỉ miệng người nói động, câu chồng nhau,
# giọng chưa gán vai không kích miệng, hết câu về ngậm, dời / xoá câu không để mốc mồ côi, ✋ khoá tay, 1 bước undo, hộp thoại
srv = subprocess.Popen([sys.executable,'-m','http.server','9819'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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

V = lambda d: [['m', 0.05, 0, 0], ['v', d / 2 - 0.05, 800, 1250], ['m', 0.05, 0, 0], ['v', d / 2 - 0.05, 520, 1450]]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok, extra=''):
            print(name, ok, extra)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9819/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        # two characters, each with its own mouth set; 6 frames of 1 s
        await pg.evaluate("""(async()=>{ for (let k = 0; k < 5; k++) await addFrame(); await selectFrame(0); await kitAdd({}); await kitAdd({});
          S.frames.forEach(f => { f.dur = 1000; f.ppKey = true; }); ppRetween(); setTool('puppet');
          for (const r of ppRoots()) { ppSel = r.id; ppSyncBar(); await swFill(); } buildStrip(); })()""")
        await pg.wait_for_timeout(400)
        ids = await pg.evaluate("ppRoots().map(r => [r.id, lyrParts(r.id).find(p => p.role === 'mouth').id])")
        (ra, ma), (rb, mb) = ids
        check('both characters have their own mouth', ma != mb, str(ids))
        # lines: A 0.3–1.5 s, B 1.1–2.3 s (overlap), unassigned voice 3.2–4.2 s
        def add(name, d, t):
            return f"(() => {{ const c = {{ name: '{name}', buf: {WAVJS}({SYN}({json.dumps(V(d))}, 120, 1)), frameId: S.frames[0].id }}; voiceAdd(c); clipSetStart(c, 'voice', {t}); return c.id; }})()"
        ca = await pg.evaluate(add('a.wav', 1.2, 0.3)); cb = await pg.evaluate(add('b.wav', 1.2, 1.1)); cn = await pg.evaluate(add('khach.wav', 1.0, 3.2))
        await pg.evaluate("scheduleSave()"); await pg.wait_for_timeout(700)
        undo0 = await pg.evaluate("undoStack.length")
        r = await pg.evaluate(f"rlRun({{ split: true, rows: voiceClips().map(c => ({{ c, rid: c.id === '{ca}' ? '{ra}' : c.id === '{cb}' ? '{rb}' : '' }})) }})")
        print('run', r)
        check('2 roles lip-synced, unassigned voice reported', r['mouths'] == 2 and r['n'] > 10 and len(r['skipped']) == 1 and 'khach' in r['skipped'][0], str(r))
        MV = f"""((mid, a, b) => {{ const T = frameStartTimes(); const out = []; S.frames.forEach((f, i) => {{ const c = (T[i] + T[i + 1]) / 2; if (c < a || c > b) return; const l = f.lip; out.push(l && l.m && l.m[mid] != null ? l.m[mid] : null); }}); return out; }})"""
        def mv(mid, a, b): return pg.evaluate(f"{MV}('{mid}', {a}, {b})")
        a_alone = await mv(ma, 0.4, 1.05); b_alone_a = await mv(mb, 0.4, 1.05)
        check('A speaks alone: A mouth moves', any(v not in (None, 0, 'closed') for v in a_alone), str(a_alone))
        check('A speaks alone: B mouth stays still', all(v in (None, 0) for v in b_alone_a), str(b_alone_a))
        ov_a = await mv(ma, 1.15, 1.45); ov_b = await mv(mb, 1.15, 1.45)
        check('overlap: both mouths move, each its own', any(v not in (None, 0) for v in ov_a) and any(v not in (None, 0) for v in ov_b), f'{ov_a} {ov_b}')
        b_alone = await mv(mb, 1.55, 2.25); a_after = await mv(ma, 1.55, 2.25)
        check('B speaks alone after A: B moves, A closed', any(v not in (None, 0) for v in b_alone) and all(v in (None, 0) for v in a_after), f'{b_alone} {a_after}')
        rest = await pg.evaluate(f"""(() => {{ const T = frameStartTimes(); const i = S.frames.findIndex((f, i) => T[i] >= 2.3 - 1e-6); return [S.frames[i].lip.m['{mb}'], S.frames[i].lip.m['{ma}']]; }})()""")
        check('first frame after the last line = closed (rest)', rest[0] == 0 and rest[1] in (0, None), str(rest))
        guest = await mv(ma, 3.25, 4.15) + await mv(mb, 3.25, 4.15)
        check('unassigned voice moves no mouth', all(v in (None, 0) for v in guest), str(guest))
        info = await pg.evaluate(f"[undoStack.length, voiceClips().map(c => c.rid || '')]")
        check('one undo step; roles stored on the clips', info[0] == undo0 + 1 and info[1] == [ra, rb, ''], str(info))
        # move B's line later: old frames go back to closed in the same automatic step, no orphan marks
        await pg.evaluate(f"(() => {{ const c = voiceClips().find(c => c.id === '{cb}'); clipSetStart(c, 'voice', 4.3); scheduleSave(); }})()")
        await pg.wait_for_timeout(900)
        moved = await mv(mb, 1.55, 2.25)
        orphan = await pg.evaluate(f"""(() => {{ const T = frameStartTimes(), c = voiceClips().find(c => c.id === '{cb}'), s = rlSpan(c, T); return S.frames.filter((f, i) => f.lip && f.lip.ma && f.lip.ma['{mb}'] && !rlOver(T, i, s)).length; }})()""")
        check('moved line: old frames closed, no orphan marks', all(v in (None, 0) for v in moved) and orphan == 0, f'{moved} {orphan}')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        back = await mv(mb, 1.55, 2.25)
        check('undo the move: line + mouth back together', any(v not in (None, 0) for v in back), str(back))
        # rerun after moving → B talks at the new place
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        await pg.evaluate("rlRun({ split: true })")
        later = await mv(mb, 4.35, 5.4)
        check('rerun: B lip-syncs at the new place', any(v not in (None, 0) for v in later), str(later))
        # ✋ manual lock: values the user set stay
        await pg.evaluate(f"""(() => {{ const c = voiceClips().find(c => c.id === '{ca}'); c.lk = 1; const T = frameStartTimes(); S.frames.forEach((f, i) => {{ if (rlOver(T, i, rlSpan(c, T)) && T[i] < 1.05) {{ f.lip = {{ ...f.lip, m: {{ ...f.lip.m, '{ma}': 'o' }} }}; }} }}); }})()""")
        await pg.evaluate("rlRun({ split: true })")
        locked = await mv(ma, 0.4, 1.0)
        check('✋ locked line: manual mouth kept', locked and all(v == 'o' for v in locked), str(locked))
        # delete A's line: its auto marks are cleared on the next check (locked frames have no marks → untouched)
        await pg.evaluate(f"(() => {{ const c = voiceClips().find(c => c.id === '{ca}'); delete c.lk; }})()")
        await pg.evaluate("rlRun({ split: true })")
        await pg.evaluate(f"(() => {{ voiceDel(voiceClips().findIndex(c => c.id === '{ca}')); scheduleSave(); }})()"); await pg.wait_for_timeout(900)
        gone = await mv(ma, 0.4, 1.45)
        marks = await pg.evaluate(f"S.frames.filter(f => f.lip && f.lip.ma && f.lip.ma['{ma}']).length")
        check('deleted line: A mouth closed, no marks left', all(v in (None, 0) for v in gone) and marks == 0, f'{gone} {marks}')
        # ZIP / save keep roles: clip fields survive the project copy
        rid = await pg.evaluate(f"audioCopy(S.audio) && voiceClips().find(c => c.id === '{cb}').rid")
        check('clip keeps its role', rid == rb, str(rid))
        # dialog: one row per voice clip, choose a role, ✓
        u0 = await pg.evaluate("undoStack.length")
        await pg.evaluate("void rlDialog()"); await pg.wait_for_timeout(300)
        rows = await pg.evaluate("document.querySelectorAll('.rlRow').length")
        check('dialog: one row per line', rows == 2, str(rows))
        await pg.screenshot(path='vl_e2_dialog.png')
        await pg.select_option('.rlRow[data-rl="1"] select[data-rlk="rid"]', ra)
        await pg.fill('.rlRow[data-rl="1"] .rlSay', 'Ngươi là ai?')
        await pg.click('.dlg .btns >> text=✓ Nhép miệng theo vai'); await pg.wait_for_timeout(1500)
        g = await pg.evaluate(f"(() => {{ const c = voiceClips().find(c => c.id === '{cn}'); return [c.rid, c.say]; }})()")
        guest2 = await mv(ma, 3.25, 4.15)
        check('dialog: guest line now A, A talks there', g == [ra, 'Ngươi là ai?'] and any(v not in (None, 0) for v in guest2), f'{g} {guest2}')
        n = await pg.evaluate("undoStack.length"); print('steps', u0, n, await pg.evaluate("undoStack.slice(-3).map(e => e.lb || Object.keys(e).join())")); await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        g2 = await pg.evaluate(f"voiceClips().find(c => c.id === '{cn}').rid || ''")
        check('undo the dialog: role choice undone with the lip-sync', g2 == '' and n > 0, str(g2))
        check('button in the audio tab', await pg.evaluate("!!document.getElementById('rlBtn')"))
        await b.close()
        print('ERR', errs)
asyncio.run(main())
