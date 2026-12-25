import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9814'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Frame VL B3 · "Trúc gãy theo va chạm" (docs/2.5d-chia-viec.md), stage-break.js:
#  - a sample flight path through a trunk at 2 heights = 2 different cut points; one undo step; event in D's schema
#  - the stump stays still, the top turns around the cut then lies on the floor and stays there
#  - before the break time the trunk is whole (scrub back = whole tree)
#  - a trunk breaks only once (the stump stops a second shot)
#  - a path that misses (too high, or another depth Z) breaks nothing
#  - 2 trunks on one line: a normal hit breaks only the first, a piercing hit breaks both
#  - the break survives ZIP; undo / redo; the collision box of a broken trunk is the stump
SETUP = r"""(async ([w, h]) => {
  await createProject(w, h, 'VL B3 trúc gãy'); S.ppSmooth = true; S.showPP = true;
  const f0 = curFrame(); f0.dur = 1000; for (let k = 0; k < 2; k++) { const g = frameCopyOf(f0, false); g.dur = 1000; S.frames.push(g); loaded.push(g); }
  buildStrip(); await selectFrame(0);
  await bfInsert({ n: 5 }); histFlush();
  return true;
})"""
COMMON = r"""(() => {
  window._tr = () => S.pp.parts.filter(p => p.ob).map(p => p.id);
  // picture of layer rid at film time t (like smooth playback / export), alpha only
  window._pic = (rid, t) => { const c = makeCanvas(W, H), x = c.getContext('2d'); const T = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t + 1e-9) i++;
    const f = S.frames[i]; alClock = t == null ? null : { i, t }; ppOnlyRoot = rid; try { drawPuppet(x, ppPoseFor0(f), f.lip); } finally { ppOnlyRoot = null; alClock = null; } return x.getImageData(0, 0, W, H).data; };
  window._box = d => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 40) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
  window._lost = (a, b, ya, yb) => { let n = 0; for (let y = ya; y < yb; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; if (a[k + 3] > 200 && b[k + 3] < 100) n++; } return n; };
  window._diff = (a, b, ya, yb) => { let n = 0; for (let y = ya; y < yb; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; if (Math.abs(a[k + 3] - b[k + 3]) > 40) n++; } return n; };
  window._ob = id => bfObjects(S.frames[0], 0).find(o => o.id === id);
  return true;
})()"""

async def run(pg, w, h, errs, tag):
    await pg.evaluate(SETUP + "(%s)" % json.dumps([w, h])); await pg.evaluate(COMMON)
    tids = await pg.evaluate("_tr().sort((a, b) => _ob(a).foot.x - _ob(b).foot.x)")
    if len(tids) != 5: errs.append('%s: 5 trunks expected: %s' % (tag, tids)); return
    t1, t2 = tids[0], tids[-1]
    # ---- shoot trunk 1 (leftmost, flying →) at 40 % height, 200 ms into frame 1
    st0 = await pg.evaluate("undoStack.length")
    r = await pg.evaluate(f"(async () => {{ const r = await bkShootApply(bkTestPath('{t1}', 0.4, 1), {{ at: 0, ms: 200, dur: 0.5, actorId: 'A', partId: 'p', anchor: 'hand', seed: 5 }}); histFlush(); return r.hits; }})()")
    st1 = await pg.evaluate("undoStack.length")
    print(tag, 'hits', r)
    if len(r) != 1 or r[0]['targetId'] != t1: errs.append('%s: the path should break trunk 1 only: %s' % (tag, r))
    keys = ['version', 'sceneId', 'id', 'frameId', 'offsetMs', 'actorId', 'partId', 'anchor', 'kind', 'targetId', 'strength', 'seed']
    if r and (any(k not in r[0] for k in keys) or r[0]['kind'] != 'break' or r[0]['version'] != 1 or not (0 <= r[0]['strength'] <= 1) or r[0]['seed'] != 5): errs.append('%s: event schema: %s' % (tag, r))
    if st1 != st0 + 1: errs.append('%s: one undo step (%d → %d)' % (tag, st0, st1))
    b1 = await pg.evaluate(f"ppPart('{t1}').brk")
    tb = await pg.evaluate(f"bkStart(ppPart('{t1}'))")
    print(tag, 'brk', b1, 'starts', tb)
    if not b1 or abs(tb - (0 + (b1['ms'] / 1000))) > 1e-6: errs.append('%s: break time = frame start + ms: %s %s' % (tag, b1, tb))
    # ---- pictures: whole before, stump still, top turns then lies on the floor
    g = await pg.evaluate(f"""(() => {{ const id = '{t1}', p = ppPart(id), whole = _pic(id, null), bef = _pic(id, {tb} - 0.05), mid = _pic(id, {tb} + 0.25), end = _pic(id, {tb} + 2.5), end2 = _pic(id, {tb} + 3.5);
      const M = ppMats(ppPoseFor0(S.frames[0])), cut = mApply(M[id], p.ox + p.c.width / 2, p.oy + p.brk.y).y, foot = _ob(id).foot.y, top = _box(whole)[1];
      const G = bkGeo(p), zz = G.sw * 0.25 * Math.abs(M[id][3]) + 2;
      return {{ before: _diff(whole, bef, 0, H), stump: _lost(whole, end, Math.round(cut + zz), H), upMid: _diff(whole, mid, top, Math.round(cut - zz)),
        rest: _diff(end, end2, 0, H), box0: _box(whole), boxE: _box(end), cut, foot, top }}; }})()""")
    print(tag, 'pictures', g)
    if g['before']: errs.append('%s: before the break the trunk is whole: %s' % (tag, g))
    if g['stump'] > 20: errs.append('%s: the stump below the cut stays still: %s' % (tag, g))
    if g['upMid'] < 200: errs.append('%s: the top should be turning 0.25 s after the hit: %s' % (tag, g))
    if g['rest'] > 20: errs.append('%s: after falling the top lies still: %s' % (tag, g))
    wE, w0 = g['boxE'][2] - g['boxE'][0], g['box0'][2] - g['box0'][0]
    if wE < 4 * w0 or g['boxE'][0] < g['box0'][0] - 4: errs.append('%s: the top lies on the floor on the far side (→): %s' % (tag, g))
    if abs(g['boxE'][3] - g['box0'][3]) > max(6, 0.01 * h): errs.append('%s: the lying top rests on the floor line, not below / above it: %s' % (tag, g))
    if g['boxE'][1] < g['cut'] - (g['foot'] - g['cut']) * 0.6 - 0.05 * h: errs.append('%s: nothing left standing above the stump: %s' % (tag, g))
    # scrubbing (no smooth clock): frame 1 (t = 0 < 0.2 s) whole, frame 2 broken
    sc = await pg.evaluate(f"""(() => {{ const d = i => {{ const c = makeCanvas(W, H), x = c.getContext('2d'); ppOnlyRoot = '{t1}'; try {{ drawPuppet(x, ppPoseFor0(S.frames[i]), S.frames[i].lip); }} finally {{ ppOnlyRoot = null; }} return x.getImageData(0, 0, W, H).data; }};
      const whole = _pic('{t1}', null); return [_diff(whole, d(0), 0, H), _diff(whole, d(1), 0, H)]; }})()""")
    if sc[0] or sc[1] < 200: errs.append('%s: scrub frame 1 = whole, frame 2 = broken: %s' % (tag, sc))
    # collision box after the break = the stump
    hb = await pg.evaluate(f"[bfObjects(S.frames[0], 0).find(o => o.id === '{t1}').hb, bfObjects(S.frames[2]).find(o => o.id === '{t1}').hb]")
    if not (hb[1][1] > hb[0][1] + 10 and abs(hb[1][1] - g['cut']) < 6): errs.append('%s: collision box of a broken trunk = stump: %s' % (tag, hb))
    # (stump = every pixel of the whole tree below the cut is still drawn; the lying top may lie over it)
    # ---- once only: a second shot at trunk 1 (later) breaks nothing, the stump stops it
    r2 = await pg.evaluate(f"(async () => {{ const p0 = ppPart('{t1}').brk; const r = await bkShootApply(bkTestPath('{t1}', 0.15, 1), {{ at: 2, ms: 0, dur: 0.5 }}); histFlush(); return [r.hits.length, ppPart('{t1}').brk === p0]; }})()")
    if r2 != [0, True]: errs.append('%s: a trunk breaks only once: %s' % (tag, r2))
    # ---- 2 heights: trunk 5 at 65 % = higher cut than trunk 1 at 40 %
    await pg.evaluate(f"(async () => {{ await bkShootApply(bkTestPath('{t2}', 0.65, -1), {{ at: 0, ms: 0, dur: 0.5 }}); histFlush(); }})()")
    fr = await pg.evaluate(f"[ '{t1}', '{t2}' ].map(id => {{ const p = ppPart(id); if (!p.brk) return null; const M = ppMats(ppPoseFor0(S.frames[0])), o = _ob(id), y = mApply(M[id], p.ox + p.c.width / 2, p.oy + p.brk.y).y, top = Math.max(0, mApply(M[id], 0, p.oy + p.ob.hb[1]).y); return (o.foot.y - y) / (o.foot.y - top); }})")
    print(tag, 'cut heights', fr)
    if fr[1] is None or abs(fr[0] - 0.4) > 0.08 or abs(fr[1] - 0.65) > 0.08: errs.append('%s: 2 heights = 2 cut points: %s' % (tag, fr))
    d2 = await pg.evaluate(f"ppPart('{t2}').brk.dir")
    if d2 != -1: errs.append('%s: flying ← falls ←: %s' % (tag, d2))
    # ---- misses: too high, another depth
    mid3 = tids[2]
    ms = await pg.evaluate(f"""(() => {{ const D = stgD(), hi = bkShoot(bkTestPath('{mid3}', 1.3, 1), {{ at: 0, dur: 0.5 }}).hits.length,
      st = stgOf(S.frames[0]), o = _ob('{mid3}'), Z = stgInv(st, o.foot.x, o.foot.y).Z, far = bkShoot(bkTestPath('{mid3}', 0.4, 1, bkZTol(D, Z) * 2.5), {{ at: 0, dur: 0.5 }}).hits.filter(e => e.targetId === '{mid3}').length,
      hit = bkShoot(bkTestPath('{mid3}', 0.4, 1), {{ at: 0, dur: 0.5, pierce: true }}).hits.filter(e => e.targetId === '{mid3}').length; return [hi, far, hit]; }})()""")
    print(tag, 'miss high / other Z / hit', ms)
    if ms != [0, 0, 1]: errs.append('%s: a path above the tree or at another depth misses: %s' % (tag, ms))
    # ---- 2 trunks on one line: normal = first only, pierce = both
    a, b = tids[1], tids[2]
    line = await pg.evaluate(f"""(() => {{ const st = stgOf(S.frames[0]), P = id => {{ const o = _ob(id); return stgInv(st, o.foot.x, o.foot.y); }}, A = P('{a}'), B = P('{b}'), dX = B.X - A.X, dZ = B.Z - A.Z, H = bkTestPath('{a}', 0.3, 1).from.H;
      const path = {{ from: {{ X: A.X - dX * 0.6, Z: A.Z - dZ * 0.6, H }}, to: {{ X: B.X + dX * 0.6, Z: B.Z + dZ * 0.6, H }} }};
      const one = bkShoot(path, {{ at: 0, dur: 0.8 }}).hits.map(e => e.targetId), both = bkShoot(path, {{ at: 0, dur: 0.8, pierce: true }}).hits.map(e => e.targetId); return {{ one, both }}; }})()""")
    print(tag, 'line', line, 'first', a)
    if line['one'] != [a] or sorted(line['both']) != sorted([a, b]): errs.append('%s: 2 trunks on one line: normal = first only, pierce = both: %s' % (tag, line))
    # ---- Thuộc tính rows
    rows = await pg.evaluate(f"bkRows({{ p: ppPart('{t1}') }}).map(r => r.k)")
    if rows != ['bk', 'bk0']: errs.append('%s: Thuộc tính rows: %s' % (tag, rows))
    # ---- undo / redo
    await pg.evaluate("(async () => { await undo(); histFlush(); })()")
    u = await pg.evaluate(f"[!!ppPart('{t1}').brk, !!ppPart('{t2}').brk]")
    await pg.evaluate("(async () => { await redo(); histFlush(); })()")
    rd = await pg.evaluate(f"[!!ppPart('{t1}').brk, !!ppPart('{t2}').brk]")
    if u != [True, False] or rd != [True, True]: errs.append('%s: undo / redo the last break: %s %s' % (tag, u, rd))
    # ---- ZIP keeps the breaks
    ev0 = await pg.evaluate("bkEvents().map(e => [e.frameId, e.offsetMs, e.cut, e.dir, e.lost])")
    await pg.evaluate("()=>{ window._zip = null; if (!window._mz) window._mz = makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
    for _ in range(80):
        if await pg.evaluate("!!window._zip"): break
        await pg.wait_for_timeout(250)
    await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'b3.zip')); })()"); await pg.wait_for_timeout(1500)
    await pg.evaluate(COMMON)
    ev1 = await pg.evaluate("bkEvents().map(e => [e.frameId, e.offsetMs, e.cut, e.dir, e.lost])")
    print(tag, 'events', ev0, 'after ZIP', ev1)
    if sorted(ev0) != sorted(ev1) or len(ev0) != 2: errs.append('%s: breaks after ZIP: %s vs %s' % (tag, ev1, ev0))
    # filmstrip for the report: whole, 0.15 s, 0.4 s, lying
    await pg.evaluate(f"""(() => {{ const ts = [null, {tb} + 0.15, {tb} + 0.4, {tb} + 2.5], s = 0.4, c = makeCanvas(Math.round(W * s) * 4, Math.round(H * s)), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      ts.forEach((t, k) => {{ const T = frameStartTimes(); let i = 0; while (t != null && i < S.frames.length - 1 && T[i + 1] <= t) i++; const f = S.frames[i], b = makeCanvas(W, H), bx = b.getContext('2d'); alClock = t == null ? null : {{ i, t }}; try {{ drawPuppet(bx, ppPoseFor0(f), f.lip); }} finally {{ alClock = null; }} x.drawImage(b, k * Math.round(W * s), 0, Math.round(W * s), Math.round(H * s)); }});
      window._png = c.toDataURL(); }})()""")
    open('vl_b3_%s.png' % tag.replace(':', 'x'), 'wb').write(base64.b64decode((await pg.evaluate("window._png")).split(',')[1]))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for (w, h, tag) in [(1280, 720, '16:9'), (720, 1280, '9:16')]:
            pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
            await pg.goto('http://localhost:9814/index.html'); await pg.wait_for_timeout(1000)
            await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
            await run(pg, w, h, errs, tag)
            await pg.close()
        print('ERR', errs)
        await b.close()

asyncio.run(main())
