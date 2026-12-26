import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, re, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9810'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 2.5D · PR 1B "Một nhân vật" (docs/2.5d.md): 🏟 Sân khấu (stage.js).
# The SAME pan scene and measuring function as tests/test_do_truot_san.py (SETUP / MEASURE / SHOT are read from that
# file), with ONE change in _at: the pose gets the stage tag (stgTag) before ppMats, exactly like drawPuppet does.
#  - stage off: the numbers are the old ones (A Gần / B Xa drift tens of px)
#  - stage on for A + B (horizon = the floor's horizon, reference line = A's feet): every ankle stays ≤ 2 px on the floor
#    point under it over the 3 s pan, forwards and backwards; the support ankle is still on its red stake;
#    the drawn boot sits where the ankle is measured (same function for drawing and measuring)
#  - far = smaller (B shrinks by (yB − hy)/(ry − hy)), H lifts the body, ppHit uses the staged picture
#  - Thuộc tính rows X / Z / H, undo / redo, frame copy, save + reopen, the dialog (2 drags), turning it off again
src = open(os.path.join(HERE, 'test_do_truot_san.py'), encoding='utf-8').read()
grab = lambda name: re.search(name + r' = r"""(.*?)"""', src, re.S).group(1)
SETUP, MEASURE, SHOT = grab('SETUP'), grab('MEASURE'), grab('SHOT')
assert 'const M = ppMats(pose);' in MEASURE
MEASURE = MEASURE.replace('const M = ppMats(pose);', 'stgTag(pose, lip); const M = ppMats(pose);')

def r2(v): return round(v, 2)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9810/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        info = await pg.evaluate(SETUP); print('scene', info)
        await pg.evaluate(MEASURE); await pg.wait_for_timeout(300)
        await pg.evaluate("_setZd(true)")
        dmax = lambda run: {k: r2(max(q['d'] for s in run for q in s['feet'] if q['who'] == k)) for k in 'AB'}
        before = await pg.evaluate("_run(false)"); off0 = dmax(before)
        print('stage OFF max drift px', off0)
        if not (off0['A'] > 10 and off0['B'] > 10): errs.append('the old drift should show without the stage: %s' % off0)
        # stage on: horizon of the floor grid (0.42 H), reference line = A's feet (A keeps its size)
        st = await pg.evaluate("""(async () => { const HY = Math.round(H * 0.42), ry = Math.round(Math.max(..._T.feet.filter(q => q.who === 'A').map(q => q.anchor.y)));
          const f = curFrame(), P0 = ppPoseFor0(f), M0 = ppMats(P0), sB0 = Math.hypot(M0[_T.B][0], M0[_T.B][1]), sA0 = Math.hypot(M0[_T.A][0], M0[_T.A][1]);
          await stgSet({ hy: HY, ry, on: { [_T.A]: 1, [_T.B]: 1 } });
          const P = ppPoseFor(f), M = ppMats(P), yB = Math.max(..._T.feet.filter(q => q.who === 'B').map(q => q.anchor.y));
          const sB = Math.hypot(M[_T.B][0], M[_T.B][1]) / sB0, sA = Math.hypot(M[_T.A][0], M[_T.A][1]) / sA0;
          // the floor point under each ankle, with the stage on (B is smaller now, so its other ankle moved in)
          _T.stakes = _T.feet.map(q => ({ ...q.anchor })); _T.feet.forEach(q => { const p = ppPart(q.id); q.anchor = mApply(M[p.id], p.tip.x, p.tip.y); });
          return { hy: HY, ry, sA, sB, want: (yB - HY) / (ry - HY), frames: S.frames.map(g => !!(g.lip && g.lip.stg)), stakeMove: _T.feet.map((q, k) => Math.hypot(q.anchor.x - _T.stakes[k].x, q.anchor.y - _T.stakes[k].y)) };
        })()""")
        print('stage', st)
        if st['frames'] != [True] * 3: errs.append('the stage should be on every frame of the scene: %s' % st['frames'])
        if abs(st['sA'] - 1) > 0.02: errs.append('A stands on the reference line: same size %s' % st['sA'])
        if abs(st['sB'] - st['want']) > 0.02 or st['sB'] > 0.7: errs.append('far B should be smaller by (yB−hy)/(ry−hy): %s vs %s' % (st['sB'], st['want']))
        if min(st['stakeMove'][0:2]) > 2 or min(st['stakeMove'][2:4]) > 2: errs.append('the support ankle of each player should stay on its stake: %s' % st['stakeMove'])
        fw = await pg.evaluate("_run(false)"); bw = await pg.evaluate("_run(true)")
        on = dmax(fw); print('stage ON max drift px over 3 s', on, '(target ≤ 2)')
        for name, s in (('start', fw[0]), ('middle', fw[36]), ('end', fw[-1])): print('  ', name, {f"{q['who']}{q['side']}": r2(q['d']) for q in s['feet']})
        if max(on.values()) > 2: errs.append('with the stage on every ankle should stay ≤ 2 px on the floor: %s' % on)
        diff = max(abs(qa['d'] - qb['d']) for a, b_ in zip(fw, bw) for qa, qb in zip(a['feet'], b_['feet']))
        if diff > 1e-6: errs.append('scrubbing backwards should land on the same numbers: %g' % diff)
        sup = await pg.evaluate("""(() => { let m = 0; for (let k = 0; k <= 72; k++) { const s = _at(k / 24), cx = document.createElement('canvas').getContext('2d');
          const i = s.i, cam = camAt(i, s.tIn); camApply(cx, cam, 0, 0, 0); const D = cx.getTransform(), C = [D.a, D.b, D.c, D.d, D.e, D.f];
          for (const w of 'AB') { const fs = s.feet.map((q, j) => ({ q, j })).filter(o => o.q.who === w), lo = fs.reduce((a, o) => (o.q.ky > a.q.ky ? o : a)); const a = mApply(C, _T.stakes[lo.j].x, _T.stakes[lo.j].y); m = Math.max(m, Math.hypot(lo.q.kx - a.x, lo.q.ky - a.y)); } }
          return m; })()""")
        print('support ankle vs original red stake, max px', r2(sup))
        if sup > 2: errs.append('the support ankle should stay on its red stake: %.2f px' % sup)
        await pg.evaluate('(async () => { freePlayCache(); await buildPlayCache(null); })()')
        sh = await pg.evaluate(SHOT, [0, 1.5, 3])
        off = [c for c in sh['chk'] if c['a'] < 200]
        if len(sh['chk']) < 8 or off: errs.append('measured ankle should sit on the drawn foot (stage on): %s' % sh['chk'])
        open('san_khau.png', 'wb').write(base64.b64decode(sh['url'].split(',', 1)[1]))
        # H lifts the body (and nothing else), ppHit sees the staged picture
        hh = await pg.evaluate("""(() => { const f = curFrame(), id = _T.A, p = S.pp.parts.find(x => /^shin/.test(x.role) && ppCharOf(x) === id);
          const ank = () => { const M = ppMats(ppPoseFor(f)); return mApply(M[p.id], p.tip.x, p.tip.y); }, y0 = ank().y;
          ppQ(f, id).gh = 100; const y1 = ank().y; delete f.pp[id].gh;
          const P = ppPoseFor(f), M = ppMats(P), tb = S.pp.parts.find(x => x.role === 'torso' && ppCharOf(x) === _T.B);
          const mid = mApply(M[tb.id], tb.ox + tb.c.width / 2, tb.oy + tb.c.height / 2); STG_TAG.delete(P); const M0 = ppMats(P), hd = S.pp.parts.find(x => x.role === 'head' && ppCharOf(x) === _T.B);
          const top = mApply(M0[hd.id], hd.ox + hd.c.width / 2, hd.oy + hd.c.height * 0.3);
          const hitMid = ppHit(mid, ppPoseFor(f)), hitTop = ppHit(top, ppPoseFor(f));
          return { lift: y0 - y1, mid: !!hitMid && ppCharOf(hitMid) === _T.B, top: !!hitTop && (ppCharOf(hitTop) || hitTop.id) === _T.B }; })()""")
        print('H + hit', hh)
        if abs(hh['lift'] - 100) > 1: errs.append('H = 100 at the reference line should lift the ankle 100 px: %s' % hh['lift'])
        if not hh['mid'] or hh['top']: errs.append('ppHit should use the staged (smaller) B: %s' % hh)
        # Thuộc tính: rows X / Z / H, Z moves along the floor and keeps X; one undo step
        pr = await pg.evaluate("""(() => { const f = curFrame(), s = { kind: 'layer', f, rid: _T.B, p: ppPart(_T.B) }, rows = stgRows(s), by = k => rows.find(r => r.k === k);
          const v0 = stgXZH(f, _T.B), z = by('stgz'), c = z.begin(); z.live(c, v0.Z + 400); z.commit(c); const v1 = stgXZH(f, _T.B);
          const n0 = undoStack.length; undo(); const v2 = stgXZH(f, _T.B);
          return { keys: rows.map(r => r.k), v0, v1, v2, n0 }; })()""")
        print('props', {k: pr[k] for k in ('keys', 'v0', 'v1', 'v2')})
        if pr['keys'][:4] != ['stg', 'stgx', 'stgz', 'stgh']: errs.append('Thuộc tính rows: %s' % pr['keys'])
        if abs(pr['v1']['Z'] - pr['v0']['Z'] - 400) > 3 or abs(pr['v1']['X'] - pr['v0']['X']) > 3: errs.append('Z row should move along the floor keeping X: %s → %s' % (pr['v0'], pr['v1']))
        if abs(pr['v2']['Z'] - pr['v0']['Z']) > 0.5: errs.append('undo should bring Z back: %s' % pr['v2'])
        if not any(r['k'] == 'stg' for g in await pg.evaluate("propsFor({ kind: 'layer', f: curFrame(), rid: _T.A, p: ppPart(_T.A) }).map(g => ({ rows: g.rows.map(r => ({ k: r.k })) }))") for r in g['rows']): errs.append('🏟 row should be in Thuộc tính → Layer')
        # undo / redo of turning the stage on, frame copy, save + reopen
        pe = await pg.evaluate("""(async () => { const f = curFrame(), out = {};
          histFlush(); undo(); await new Promise(r => setTimeout(r, 300)); out.undone = S.frames.map(g => !!(g.lip && g.lip.stg));
          redo(); await new Promise(r => setTimeout(r, 300)); out.redone = S.frames.map(g => !!(g.lip && g.lip.stg));
          out.copy = !!(frameCopyOf(f, false).lip || {}).stg;
          out.poseClean = !JSON.stringify(S.frames.map(g => g.pp)).includes('stg');
          const pid = curProjId; await saveProject(); await createProject(640, 360, 'khác'); await openProject(pid); await new Promise(r => setTimeout(r, 800));
          out.reopened = S.frames.map(g => g.lip && g.lip.stg ? Object.keys(g.lip.stg.on).length : 0); out.hy = S.frames[0].lip && S.frames[0].lip.stg && S.frames[0].lip.stg.hy;
          return out; })()""")
        print('persist', pe)
        if pe['undone'] != [False] * 3 or pe['redone'] != [True] * 3: errs.append('undo / redo of the stage: %s' % pe)
        if not pe['copy'] or not pe['poseClean']: errs.append('frame copy keeps the stage, poses never carry it: %s' % pe)
        if pe['reopened'] != [2] * 3 or pe['hy'] != st['hy']: errs.append('the stage should survive save + reopen: %s' % pe)
        # the dialog: turn it off, then two drags = horizon + reference line, ✓
        await pg.evaluate("(async () => { await stgSet(null); ppSel = null; })()")
        await pg.evaluate("stgDialog(), 0"); await pg.wait_for_selector('#stgPrev')
        bb = await pg.eval_on_selector('#stgPrev', 'e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }')
        async def drag(y0, y1):
            x = bb['x'] + bb['w'] * 0.5
            await pg.mouse.move(x, bb['y'] + bb['h'] * y0); await pg.mouse.down(); await pg.mouse.move(x, bb['y'] + bb['h'] * y1, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(100)
        await drag(0.3, 0.4); hint2 = await pg.inner_text('#stgHint'); await drag(0.8, 0.85)
        await pg.screenshot(path='san_khau_hop.png')
        await pg.click('.dlg .btns >> text=✓ Dùng cho cảnh này'); await pg.wait_for_timeout(500)
        await pg.evaluate('setTool("puppet"); render()'); await pg.wait_for_timeout(300); await pg.screenshot(path='san_khau_khung.png')
        dl = await pg.evaluate("(() => { const st = curFrame().lip && curFrame().lip.stg; return st ? { hy: st.hy / H, ry: st.ry / H, n: Object.keys(st.on).length, legs: Object.keys(st.on).every(id => S.pp.parts.some(p => /^shin/.test(p.role) && ppCharOf(p) === id)) } : null; })()")
        print('dialog', dl, hint2)
        if not dl or abs(dl['hy'] - 0.4) > 0.02 or abs(dl['ry'] - 0.85) > 0.02 or dl['n'] < 1 or not dl['legs']: errs.append('dialog: 2 drags = horizon + reference line: %s' % dl)
        if 'đường chuẩn' not in hint2: errs.append('after the first drag the hint should ask for the reference line: %s' % hint2)
        # off again: the old picture (the numbers before the stage was ever turned on)
        await pg.evaluate("(async () => { await stgSet(null); _T.feet.forEach((q, k) => { q.anchor = _T.stakes[k]; }); })()")
        aft = await pg.evaluate("_run(false)")
        same = max(abs(qa['d'] - qb['d']) for a, b_ in zip(before, aft) for qa, qb in zip(a['feet'], b_['feet']))
        print('stage off again, max difference from before px', r2(same))
        if same > 1e-6: errs.append('turning the stage off should give the old picture back: %g' % same)
        json.dump({'off': off0, 'on': on, 'support_vs_stake': r2(sup), 'stage': st}, open('san_khau.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        await b.close()
        print('ERR', errs)

asyncio.run(main())
