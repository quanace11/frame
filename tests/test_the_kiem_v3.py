import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, copy
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','9710'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# ⚔ Thế kiếm V3 (stance-lib.js). TEST DATA ONLY: assets/the-kiem-v3-GIA.json holds made-up numbers in the V3 layout, NOT the real 20 stances,
# and TEST_RIG below is a made-up transform, NOT the one in NguyetDau-V3.html. So this test checks reading, writing, replacing, undo and storage;
# it says nothing about whether the pictures match V3 at 2.36 / 5 / 13.48 s.
FAKE = json.load(open(os.path.join(ASSETS, 'the-kiem-v3-GIA.json'), encoding='utf8'))
TEST_RIG = """TK_RIG = { id: 'TEST-ONLY',
  mix: (a, b, u) => { const n = (x, y) => x + (y - x) * u, v = {}; for (const k of TK_IDS) v[k] = n(a.vals[k] || 0, b.vals[k] || 0); return { t: n(a.t, b.t), d: n(a.d, b.d), h: n(a.h, b.h), spin: n(a.spin, b.spin), vals: v }; },
  solve: (s, role, C) => { const v = s.vals, k = C.cast.sc, side = role === 'blue' ? -1 : 1, x = C.cx + side * (180 + s.d), face = -side, leg = (C.size.thigh + C.size.shin) * k, y = C.y - leg * 0.93 + (v.sink || 0) * k - s.h, m = a => (face > 0 ? a : 180 - a), arm = a => m(90 - a);
    return { face, hip: { x, y }, feet: { L: { x: x + face * (v.front || 0) * k, y: C.y - s.h }, R: { x: x + face * (v.back || 0) * k, y: C.y - s.h - (v.lift || 0) * k } }, lean: face * (v.lean || 0), arms: { [C.cast.hand]: [arm(v.arm || 0), arm(v.elbow || 0)], [C.cast.hand === 'R' ? 'L' : 'R']: [arm(v.off || 0), arm(v.guard || 0)] }, blade: m(-(v.blade || 0)), spin: s.spin, pivot: { x, y } }; } }; 1"""
# everything about one role that ends up in the picture, per frame
SNAP = """(role => { const c = S.tk.cast[role], ids = [...lyrParts(c.r).map(p => p.id), c.w]; return S.frames.map(f => JSON.stringify([ids.map(i => f.pp[i]), ppLayerKey(f, c.r)])); })"""
PIX = """(async i => { await selectFrame(i); const c = makeCanvas(); drawFrameBase(c.getContext('2d'), S.frames[i]); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let k = 0; k < d.length; k++) h = (h * 31 + d[k]) | 0; return h; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1024,'height':768}, has_touch=True); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9710/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("k2Cast('Thử thế kiếm', 25)"); await pg.wait_for_timeout(300)
        await pg.evaluate("(async () => { for (let i = 0; i < 2; i++) await assetToLayer('prop', 'sword'); })()"); await pg.wait_for_timeout(500)
        def ok(c, m):
            if not c: errs.append(m)
        # ---- 1. read only
        sig = "JSON.stringify([S.frames.map(f => [f.id, f.dur, f.pp]), S.pp.parts.map(p => p.id), S.tk || null, undoStack.length])"
        await pg.evaluate("histFlush()"); s0 = await pg.evaluate(sig)
        R = await pg.evaluate("j => FrameStudioStances.inspect(j)", json.dumps(FAKE)); print('inspect', {k: R.get(k) for k in ('ok','forms','marks','seconds','fps','warnings')} if not R.get('ok') else (len(R['forms']), len(R['timeline']), R['fps'], R['warnings']))
        ok(R['ok'] and len(R['forms']) == 20 and len(R['timeline']) == 39, 'inspect should see 20 forms and 39 milestones')
        ok(R['fps']['fps'] == 25 and R['fps']['err'] < 1e-9, '25 fps puts every test milestone on a frame')
        def bad(fn): q = copy.deepcopy(FAKE); fn(q); return q
        for name, q, code in [('version', bad(lambda q: q.update(version=4)), 'UNSUPPORTED_VERSION'), ('dup id', bad(lambda q: q['forms'][1].update(id=1)), 'BAD_DATA'), ('text number', bad(lambda q: q['forms'][3].update(arm='12')), 'BAD_DATA'),
                              ('unknown form', bad(lambda q: q['timeline'][2].update(red=99)), 'BAD_DATA'), ('time order', bad(lambda q: q['timeline'][5].update(t=0)), 'BAD_DATA'), ('no timeline', bad(lambda q: q.pop('timeline')), 'NOT_STANCES')]:
            r = await pg.evaluate("j => FrameStudioStances.inspect(j)", q); ok(not r['ok'] and r['error']['code'] == code, f'{name}: expected {code}, got {r}')
        r = await pg.evaluate("j => FrameStudioStances.inspect(j)", '{oops'); ok(r['error']['code'] == 'NOT_JSON', 'broken JSON')
        r = await pg.evaluate("j => FrameStudioStances.inspect(j)", bad(lambda q: q['forms'][0].pop('trail'))); ok(r['ok'] and any('Thế 1 không ghi: trail' in w for w in r['warnings']) and 'trail' not in r['forms'][0]['p'], 'a missing number is reported, never filled in')
        # ---- 2. the panel, before the real transform exists: report is shown, Apply is refused with the reason
        await pg.evaluate("void menuRun('stances')"); await pg.wait_for_selector('#tkFile', state='attached')
        await pg.set_input_files('#tkFile', os.path.join(ASSETS, 'the-kiem-v3-GIA.json')); await pg.wait_for_selector('#tkSum')
        t = await pg.inner_text('#tkSum'); ok('20 thế' in t and '39 mốc' in t, 'summary: ' + t)
        ok(await pg.evaluate("TK_RIG === null"), 'the app must not ship a guessed transform'); ok(await pg.is_disabled('#tkGo'), 'Apply disabled without the transform'); ok('NguyetDau-V3.html' in await pg.inner_text('#tkCast'), 'the reason is shown')
        small = await pg.evaluate("[...document.querySelectorAll('.dlg select, .dlg .tkFile, .dlg .btns button')].filter(e => e.getBoundingClientRect().height < 43.5).map(e => e.outerHTML.slice(0, 80))"); ok(not small, 'touch targets under 44 px: %s' % small)
        await pg.screenshot(path='the_kiem_doc_thu.png'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        roots = await pg.evaluate("ppRoots().map(p => [p.id, !!p.prop])"); ch = [i for i, w in roots if not w]; sw = [i for i, w in roots if w]; cast = {'blue': {'rootId': ch[0], 'swordId': sw[0]}, 'red': {'rootId': ch[1], 'swordId': sw[1]}}
        r = await pg.evaluate("a => FrameStudioStances.apply(...a)", [FAKE, cast]); ok(r['error']['code'] == 'NO_TRANSFORM', 'apply refused: %s' % r)
        r = await pg.evaluate("a => FrameStudioStances.preview(...a)", [ch[0], FAKE['forms'][0] and {'arm': 1}]); ok(r['error']['code'] == 'NO_TRANSFORM', 'preview refused: %s' % r)
        await pg.evaluate("histFlush()"); ok(await pg.evaluate(sig) == s0, 'reading and refused calls must leave the project untouched')
        # left / right follow the BODY (joint map), also when the roles are named by screen side; without a full map the roles decide
        t = await pg.evaluate("""(rid => { const r = ppPart(rid), old = r.rj, A = lyrParts(rid), by = k => A.find(p => p.role === k), seen = q => ['armL', 'foreL', 'legL', 'shinL', 'armR', 'foreR', 'legR', 'shinR'].map(k => q[k] && q[k].id).join(), out = {};
          const map = sw => { const m = structuredClone(rjAuto(r, rjOf(r)).mapping), o = s => (sw ? (s === 'L' ? 'R' : 'L') : s); for (const s of ['L', 'R']) for (const [b, k] of [['upperArm', 'arm'], ['foreArm', 'fore'], ['thigh', 'leg'], ['shin', 'shin']]) m.bones[b + s] = { ...(m.bones[b + s] || {}), partId: by(k + o(s)).id }; return m; };
          r.rj = map(false); out.same = tkBody(rid).foreR === by('foreR') && tkBody(rid).shinL === by('shinL'); r.rj = map(true); out.swap = tkBody(rid).foreR === by('foreL') && tkBody(rid).shinL === by('shinR'); out.two = new Set(seen(tkBody(rid)).split(',')).size;
          if (old === undefined) delete r.rj; else r.rj = old; const t0 = performance.now(); for (let i = 0; i < 50; i++) tkBody(rid); out.ms = (performance.now() - t0) / 50; return out; })""", ch[0]); print('body', t); ok(t['same'] and t['swap'] and t['two'] == 8, 'limbs by body side: %s' % t)
        await pg.evaluate("histFlush()"); ok(await pg.evaluate(sig) == s0, 'the check above put the character back')
        # ---- 3. apply with the TEST transform
        await pg.evaluate(TEST_RIG)
        n0 = await pg.evaluate("S.frames.length"); r = await pg.evaluate("a => FrameStudioStances.apply(...a)", [bad(lambda q: q.update(version='V2')), cast]); ok(r['error']['code'] == 'UNSUPPORTED_VERSION' and await pg.evaluate(sig) == s0, 'wrong version leaves the scene as it is')
        art = "JSON.stringify(S.pp.parts.map(p => [p.id, p.px, p.py, p.ox, p.oy, p.c.toDataURL().length]))"; a0 = await pg.evaluate(art); u0 = await pg.evaluate("undoStack.length")
        r = await pg.evaluate("a => FrameStudioStances.apply(...a)", [FAKE, cast]); print('apply', r); ok(r['ok'] and r['timeError'] < 1e-9, 'apply: %s' % r)
        await pg.evaluate("histFlush()"); ok(await pg.evaluate("undoStack.length") == u0 + 1, 'apply = 1 undo step'); ok(await pg.evaluate(art) == a0, 'source art and joints unchanged')
        st = await pg.evaluate("FrameStudioStances.getState()"); T = await pg.evaluate("frameStartTimes()")
        ok(len(st['marks']) == 39 and st['forms'] == R['forms'], '39 milestones, form numbers exactly as in the file')
        ok(all(abs(T[m['frameIndex']] - T[r['from']] - q['t']) < 1e-6 for m, q in zip(st['marks'], FAKE['timeline'])), 'every milestone on its own second')
        # bones keep their length, the blade points where asked, 360 stays 360
        chk = await pg.evaluate("""(() => { const out = { bone: 0, blade: 0, grip: 0, hip: 0, spin: [] }, S0 = {}; for (const role of TK_ROLES) { const c = S.tk.cast[role], C = tkC(S.tk, role), B = tkBody(c.r), hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
          for (const { m, i } of tkList()) { const M = ppMats(S.frames[i].pp), G = TK_RIG.solve(tkState(S.tk, m, role), role, C), pv = r => { const p = B[r]; return mApply(M[p.id], p.px, p.py); }, tip = r => { const p = B[r], t = ppTipOf(p); return mApply(M[p.id], t.x, t.y); };
            for (const s of ['L', 'R']) { const L = [hyp(pv('leg' + s), pv('shin' + s)), hyp(pv('shin' + s), tip('shin' + s)), hyp(pv('arm' + s), pv('fore' + s)), hyp(pv('fore' + s), tip('fore' + s))], k = role + s; S0[k] = S0[k] || L; L.forEach((v, j) => { out.bone = Math.max(out.bone, Math.abs(v - S0[k][j])); }); }
            const w = ppPart(c.w), sh = kcShaft(w), g = mApply(M[w.id], sh.g.x, sh.g.y), e = mApply(M[w.id], sh.b.x, sh.b.y); out.grip = Math.max(out.grip, hyp(g, tip('fore' + c.hand))); out.blade = Math.max(out.blade, Math.abs(wrapRad(Math.atan2(e.y - g.y, e.x - g.x) - (G.blade + G.spin) * DEG)) / DEG);
            const a = pv('legL'), b = pv('legR'); out.hip = Math.max(out.hip, hyp({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, G.hip)); if (role === 'blue' && m.spin) out.spin.push([m.spin, S.frames[i].pp[c.r].r]); } } return out; })()"""); print('geometry', chk)
        ok(chk['bone'] < 0.01 and chk['grip'] < 0.01 and chk['blade'] < 0.01 and chk['hip'] < 0.01, 'geometry off: %s' % chk); ok(any(s == 360 and abs(q) >= 180 for s, q in chk['spin']), 'the 360° milestone must stay a full turn: %s' % chk['spin'])
        # ---- 4. stance 7 on one milestone of blue, then undo
        F = [st['marks'][k]['frameIndex'] for k in (0, 9, 20, 38)]; pix = [await pg.evaluate(PIX, i) for i in F]
        blue, red = await pg.evaluate(SNAP, 'blue'), await pg.evaluate(SNAP, 'red'); k = 12; M = st['marks']; ok(M[k]['blue'] != 7, 'test milestone must not already be stance 7'); await pg.evaluate("histFlush()"); u1 = await pg.evaluate("undoStack.length")
        # through the panel, with a tap
        await pg.evaluate("void menuRun('stances')"); await pg.wait_for_selector('#tkRows .tkRow'); ok(await pg.locator('#tkRows .tkRow').count() == 39, '39 rows'); await pg.screenshot(path='the_kiem_moc.png')
        await pg.select_option(f'[data-tks="{M[k]["id"]}"][data-role="blue"]', '7'); await pg.wait_for_timeout(500); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); await pg.evaluate("histFlush()")
        ok(await pg.evaluate("undoStack.length") == u1 + 1, 'replace = 1 undo step'); blue1, red1 = await pg.evaluate(SNAP, 'blue'), await pg.evaluate(SNAP, 'red'); ch_ = [i for i in range(len(blue)) if blue[i] != blue1[i]]
        print('stance 7 changed blue frames', ch_[:1], '…', ch_[-1:], 'neighbours', M[k-1]['frameIndex'], M[k+1]['frameIndex'])
        ok(red1 == red, 'red must not change'); ok(M[k]['frameIndex'] in ch_ and min(ch_) > M[k-1]['frameIndex'] and max(ch_) < M[k+1]['frameIndex'], 'only between the neighbouring milestones'); st1 = await pg.evaluate("FrameStudioStances.getState()"); ok(st1['marks'][k]['blue'] == 7 and [m for i, m in enumerate(st1['marks']) if i != k] == [m for i, m in enumerate(M) if i != k] and st1['forms'] == st['forms'], 'only that milestone changes in the data')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300); ok(await pg.evaluate(SNAP, 'blue') == blue and await pg.evaluate(SNAP, 'red') == red and (await pg.evaluate("FrameStudioStances.getState()"))['marks'] == M, 'undo brings everything back')
        # one-time numbers vs the shared form
        r = await pg.evaluate("a => FrameStudioStances.setOwnValues(...a)", [M[k]['id'], 'red', {'arm': 100}]); v = await pg.evaluate("a => FrameStudioStances.values(...a)", [M[k]['id'], 'red']); ok(r['ok'] and v['values']['arm'] == 100 and (await pg.evaluate("FrameStudioStances.getState()"))['forms'] == st['forms'], 'own numbers leave the shared form alone'); ok(await pg.evaluate(SNAP, 'blue') == blue, 'blue unchanged by red numbers'); await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        r = await pg.evaluate("a => FrameStudioStances.setSharedValues(...a)", [M[k]['blue'], {'lean': 25}]); blue2 = await pg.evaluate(SNAP, 'blue'); ok(r['ok'] and all(blue2[m['frameIndex']] != blue[m['frameIndex']] for m in M if m['blue'] == M[k]['blue']) and all(blue2[m['frameIndex']] == blue[m['frameIndex']] for m in M if m['blue'] != M[k]['blue']), 'shared numbers reach every milestone of that form, no other'); await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        r = await pg.evaluate("a => FrameStudioStances.preview(...a)", [ch[0], {k: v for k, v in FAKE['forms'][6].items() if k in R['forms'][0]['p']}]); ok(r['ok'], 'preview: %s' % r); ok(await pg.evaluate(SNAP, 'blue') == blue, 'preview writes nothing')
        # ---- 5. save + reopen, ZIP
        await pg.evaluate("(async () => { histFlush(); await saveProject(); })()");
        zipn = await pg.evaluate("tkZipOut().marks.map(m => m.frame)"); ok(zipn == [m['frameIndex'] + 1 for m in M], 'ZIP keeps milestones by frame number')
        z = await pg.evaluate("(() => { const o = JSON.parse(JSON.stringify(tkZipOut())), q = tkZipIn(o, S.frames); return JSON.stringify(q.marks.map(m => [m.id, m.at])) === JSON.stringify(S.tk.marks.map(m => [m.id, m.at])); })()"); ok(z, 'ZIP data comes back the same')
        await pg.reload(); await pg.wait_for_timeout(1800); await pg.evaluate("document.querySelectorAll('.ov').forEach(e => e.remove())"); ok(await pg.evaluate("TK_RIG === null"), 'test transform is gone after reload')
        st2 = await pg.evaluate("FrameStudioStances.getState()"); ok(st2['marks'] == M and st2['forms'] == st['forms'], 'milestones after reopening'); ok(await pg.evaluate(SNAP, 'red') == red and await pg.evaluate(SNAP, 'blue') == blue, 'poses after reopening'); pix2 = [await pg.evaluate(PIX, i) for i in F]; print('pictures', pix, pix2); ok(pix == pix2 and len(set(pix)) == len(pix), 'same pictures after reopening')
        # a real ZIP: export, forget the stances, open the ZIP
        await pg.evaluate("window._zip = null; { const mk = makeZip; makeZip = files => (window._zip = mk(files)); } void exportZip();"); await pg.wait_for_function("!!window._zip", timeout=60000)
        await pg.evaluate("document.querySelectorAll('.ov').forEach(e => e.remove())"); await pg.evaluate("S.tk = null"); await pg.evaluate("(async () => { await importZip(new File([window._zip], 'a.zip')); })()"); await pg.wait_for_timeout(1500); await pg.evaluate("document.querySelectorAll('.ov').forEach(e => e.remove())")
        st3 = await pg.evaluate("FrameStudioStances.getState()"); ok([(m['t'], m['blue'], m['red'], m['frameIndex']) for m in st3['marks']] == [(m['t'], m['blue'], m['red'], m['frameIndex']) for m in M] and st3['forms'] == st['forms'], 'milestones after the ZIP'); pix3 = [await pg.evaluate(PIX, i) for i in F]; print('ZIP pictures', pix3); ok(pix3 == pix, 'same pictures after the ZIP')
        ok(await pg.evaluate("tkClean({ v: 9 }) === null && tkClean('x') === null"), 'damaged data is ignored')
        await pg.evaluate("i => selectFrame(i)", F[1]); await pg.wait_for_timeout(200); await pg.screenshot(path='the_kiem_du_lieu_gia.png')
        print('ERR', errs); await b.close()
asyncio.run(main())
