import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9815'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Frame VL B4 · "Chưởng lực" (docs/2.5d-chia-viec.md), stage-blast.js. Two players A, B and one bamboo trunk on one line:
#  - charge glows at A's hand before the launch; after the launch the ball no longer follows the hand
#  - B hit = wave, B blocks = sparks; the flash sits on the crossing of the path and B's picture (≤ 2 px)
#  - B dodges = no flash on B, the ball flies on and breaks the trunk behind
#  - moving the launch time / changing the speed never makes a second hit (one break per blast, one event per target)
#  - one undo step; ZIP keeps the blast; events in D's schema
SETUP = r"""(async ([w, h]) => {
  await createProject(w, h, 'VL B4 chưởng'); S.ppSmooth = true; S.showPP = true;
  const f0 = curFrame(); f0.dur = 1000; for (let k = 0; k < 2; k++) { const g = frameCopyOf(f0, false); g.dur = 1000; S.frames.push(g); loaded.push(g); }
  buildStrip(); await selectFrame(0);
  const place = (parts, x, y, tall) => { const root = parts.find(p => !p.parent); for (const f of S.frames) { f.pp = f.pp || {}; f.pp[root.id] = { r: 0, dx: 0, dy: 0, sx: 1, sy: 1 }; }
    const f = curFrame(), M = ppMats(f.pp); let y0 = 1e9, y1 = -1e9; parts.forEach(p => { [[p.ox, p.oy], [p.ox + p.c.width, p.oy + p.c.height]].forEach(([u, v]) => { const q = mApply(M[p.id], u, v); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); });
    const s = tall / (y1 - y0); for (const g of S.frames) { g.pp[root.id].sx = s; g.pp[root.id].sy = s; }
    const M2 = ppMats(f.pp), sh = parts.filter(p => /^shin/.test(p.role)).map(p => mApply(M2[p.id], p.tip.x, p.tip.y));
    for (const g of S.frames) { g.pp[root.id].dx = x - (sh[0].x + sh[1].x) / 2; g.pp[root.id].dy = y - Math.max(sh[0].y, sh[1].y); }
    return root.id; };
  const hy = bfHy(), ry = bfRy(hy), tall = (ry - hy) * 0.9;
  const A = place(await kitAdd({ ...kitOpt, num: 7 }), W * 0.28, ry, tall), B = place(await kitAdd({ ...kitOpt, num: 8 }), W * 0.58, ry, tall);
  await bfInsert({ n: 3 }); histFlush();
  const st = stgOf(curFrame()); await stgSet({ ...st, on: { ...st.on, [A]: 1, [B]: 1 } }); histFlush();
  // one trunk behind B on the same depth line, the other trunks hidden
  const tr = S.pp.parts.filter(p => p.ob).map(p => p.id), T = tr[0]; tr.slice(1).forEach(id => { ppPart(id).lh = 1; });
  const feet = (rid, f) => { const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P); return stgFoot(rid, M, P); };
  for (const f of S.frames) { const ft = feet(T, f), q = ppQ(f, T); q.dx = (q.dx || 0) + W * 0.8 - ft.x; q.dy = (q.dy || 0) + ry - ft.y; f.ver++; }
  histFlush();
  window._T = { A, B, T };
  return { A, B, T };
})"""
COMMON = r"""(() => {
  window._fx = t => { const c = makeCanvas(W, H), x = c.getContext('2d'); zcDrawAt(x, t); return x.getImageData(0, 0, W, H).data; };
  window._cen = (d, cx, cy, R) => { let sx = 0, sy = 0, n = 0; for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(H, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(W, cx + R); x++) { const a = d[(y * W + x) * 4 + 3]; if (a > 20) { sx += x * a; sy += y * a; n += a; } } return n ? { x: sx / n, y: sy / n, n: n / 255 } : null; };
  window._mask = (rid, t) => { const { i, tIn } = zcIdx(t), c = makeCanvas(W, H), x = c.getContext('2d'); ppOnlyRoot = rid; try { drawPuppet(x, ppPoseAt(i, tIn, false), ppLipAt(i, tIn)); } finally { ppOnlyRoot = null; } return x.getImageData(0, 0, W, H).data; };
  window._z = () => zcList(ppPart(_T.A))[0];
  return true;
})()"""

async def run(pg, w, h, errs, tag):
    await pg.evaluate(SETUP + "(%s)" % json.dumps([w, h])); await pg.evaluate(COMMON)
    T = await pg.evaluate("_T"); A, B, TR = T['A'], T['B'], T['T']
    async def blast(z):
        return await pg.evaluate("(async z => { const r = await zcSet(_T.A, z); histFlush(); return r ? { ev: r.ev, stop: r.stop, t0: r.path.t0, dur: r.path.dur } : null; })", z)
    base = {'id': 'zc1', 'at': await pg.evaluate("S.frames[0].id"), 'ms': 400, 'ch': 0.4, 'side': 'R', 'tg': None, 'dir': 1, 'sp': w * 1.2, 'r': w * 0.03, 'col': '#7fd8ff', 're': {B: 'hit'}, 'pierce': False, 'v': 0.8, 'seed': 3}
    st0 = await pg.evaluate("undoStack.length")
    r = await blast(base)
    st1 = await pg.evaluate("undoStack.length")
    print(tag, 'hit', r['ev'], r['stop'])
    if st1 != st0 + 1: errs.append('%s: one undo step for a blast (%d → %d)' % (tag, st0, st1))
    kinds = [(e['kind'], e['targetId']) for e in r['ev']]
    if kinds != [('hit', B)]: errs.append('%s: blast should hit B only: %s' % (tag, kinds))
    keys = ['version', 'sceneId', 'id', 'frameId', 'offsetMs', 'actorId', 'partId', 'anchor', 'kind', 'targetId', 'strength', 'seed', 'point']
    if r['ev'] and any(k not in r['ev'][0] for k in keys): errs.append('%s: event schema: %s' % (tag, r['ev'][0]))
    if await pg.evaluate(f"!!ppPart('{TR}').brk"): errs.append('%s: a hit on B stops the ball, the trunk stays whole' % tag)
    t0 = r['t0']
    # ---- charge glow at the hand, before the launch
    ch = await pg.evaluate(f"(() => {{ const t = {t0} - 0.15, h = zcHand(_T.A, 'R', t), c = _cen(_fx(t), h.x, h.y, W * 0.12); return {{ h: [h.x, h.y], c }}; }})()")
    print(tag, 'charge', ch)
    if not ch['c'] or abs(ch['c']['x'] - ch['h'][0]) > 3 or abs(ch['c']['y'] - ch['h'][1]) > 3: errs.append('%s: charge glows on the hand: %s' % (tag, ch))
    # ---- flash point = crossing of the path and B's picture (independent search), ≤ 2 px; drawn flash centred there
    st = r['stop']
    x = await pg.evaluate(f"""(() => {{ const z = _z(), r = zcSolve(_T.A, z), P = r.path, tau = r.stop.tau, m = _mask(_T.B, P.t0 + tau); let hit = null;
      for (let u = Math.max(0, tau - 0.06) / P.dur; u <= (tau + 0.02) / P.dur; u += 0.00002) {{ const a = zcAt(P, u), q = stgProj(P.st, a.X, a.Z, a.H), xx = Math.round(q.x), yy = Math.round(q.y); if (xx >= 0 && yy >= 0 && xx < W && yy < H && m[(yy * W + xx) * 4 + 3] > 100) {{ hit = {{ x: q.x, y: q.y }}; break; }} }}
      const d = _fx(P.t0 + tau + 0.1), c = _cen(d, r.stop.point.x, r.stop.point.y, W * 0.2); return {{ hit, pt: r.stop.point, c }}; }})()""")
    print(tag, 'crossing', x)
    if not x['hit'] or abs(x['hit']['x'] - x['pt']['x']) > 2 or abs(x['hit']['y'] - x['pt']['y']) > 2: errs.append('%s: flash point ≠ crossing (> 2 px): %s' % (tag, x))
    if not x['c'] or abs(x['c']['x'] - x['pt']['x']) > 2 or abs(x['c']['y'] - x['pt']['y']) > 2: errs.append('%s: drawn wave not centred on the crossing: %s' % (tag, x))
    # ---- the ball no longer follows the hand: raise A's arm after the launch → same flight
    b0 = await pg.evaluate(f"(() => {{ const z = _z(), P = zcSolve(_T.A, z).path, a = zcAt(P, 0.12 / P.dur); return stgProj(P.st, a.X, a.Z, a.H); }})()")
    await pg.evaluate("""(() => { const hp = zcHandPart(_T.A, 'R'), arm = S.pp.parts.find(p => p.id === hp.parent); for (const f of S.frames.slice(1)) { ppQ(f, arm.id).r = (ppQ(f, arm.id).r || 0) - 70; f.ver++; } histFlush(); })()""")
    b1 = await pg.evaluate(f"(() => {{ const z = _z(), P = zcSolve(_T.A, z).path, a = zcAt(P, 0.12 / P.dur); return stgProj(P.st, a.X, a.Z, a.H); }})()")
    hd = await pg.evaluate(f"(() => {{ const t = {t0} + 0.9, h = zcHand(_T.A, 'R', t); return [h.x, h.y]; }})()")
    print(tag, 'ball after launch', b0, b1, 'hand later', hd)
    if abs(b0['x'] - b1['x']) > 0.01 or abs(b0['y'] - b1['y']) > 0.01: errs.append('%s: after the launch the ball must not follow the hand: %s %s' % (tag, b0, b1))
    # ---- block = sparks centred on the crossing
    rb = await blast({**base, 're': {B: 'block'}})
    if [(e['kind'], e['targetId']) for e in rb['ev']] != [('block', B)]: errs.append('%s: block event: %s' % (tag, rb['ev']))
    cb = await pg.evaluate(f"(() => {{ const r = zcSolve(_T.A, _z()), d = _fx(r.path.t0 + r.stop.tau + 0.08); return {{ c: _cen(d, r.stop.point.x, r.stop.point.y, W * 0.2), pt: r.stop.point }}; }})()")
    print(tag, 'block sparks', cb)
    if not cb['c'] or abs(cb['c']['x'] - cb['pt']['x']) > 2 or abs(cb['c']['y'] - cb['pt']['y']) > 2: errs.append('%s: sparks not centred on the crossing: %s' % (tag, cb))
    # ---- dodge: no flash on B, the trunk behind breaks
    rd = await blast({**base, 're': {B: 'dodge'}})
    print(tag, 'dodge', [(e['kind'], e['targetId'], e['offsetMs']) for e in rd['ev']], rd['stop'])
    if [(e['kind'], e['targetId']) for e in rd['ev']] != [('dodge', B), ('break', TR)]: errs.append('%s: dodge then break the trunk behind: %s' % (tag, rd['ev']))
    nf = await pg.evaluate(f"""(() => {{ const r = zcSolve(_T.A, _z()), e = r.ev.find(e => e.kind === 'dodge'), P = r.path, at = tt => {{ const a = zcAt(P, tt / P.dur); return stgProj(P.st, a.X, a.Z, a.H); }};
      let dt = 0.01; while (dt < 1 && Math.hypot(at(e.tau + dt - 0.1).x - e.point.x, at(e.tau + dt - 0.1).y - e.point.y) < W * 0.12) dt += 0.01;   // the ball and its short trail have left B
      const t = P.t0 + e.tau + dt, q = at(e.tau + dt);
      const d = _fx(t), R = W * 0.05; let n = 0; for (let y = Math.max(0, Math.floor(e.point.y - R)); y < e.point.y + R; y++) for (let x = Math.max(0, Math.floor(e.point.x - R)); x < e.point.x + R; x++) if (d[(y * W + x) * 4 + 3] > 20) n++;
      return {{ n, ballAway: Math.hypot(q.x - e.point.x, q.y - e.point.y) }}; }})()""")
    print(tag, 'no flash on B', nf)
    if nf['n'] > 0 or nf['ballAway'] < w * 0.1: errs.append('%s: a dodge leaves no flash on B: %s' % (tag, nf))
    brk = await pg.evaluate(f"ppPart('{TR}').brk")
    if not brk or brk.get('src') != 'zc1': errs.append('%s: the trunk behind breaks from this blast: %s' % (tag, brk))
    # ---- move the launch / change the speed: never a second hit
    for chg in ({'ms': 650}, {'sp': w * 2}, {'ms': 100, 'sp': w * 0.7}):
        rc = await blast({**base, 're': {B: 'dodge'}, **chg})
        n = await pg.evaluate("[S.pp.parts.filter(p => p.brk && p.brk.src === 'zc1').length, zcEvents().length, zcList(ppPart(_T.A)).length]")
        kinds = [(e['kind'], e['targetId']) for e in rc['ev']]
        print(tag, 'change', chg, kinds, n)
        if n != [1, 2, 1] or kinds != [('dodge', B), ('break', TR)]: errs.append('%s: changing %s made a second hit: %s %s' % (tag, chg, kinds, n))
        bk = await pg.evaluate("(() => { const p = S.pp.parts.find(p => p.brk && p.brk.src === 'zc1'), z = _z(), e = zcSolve(_T.A, z).ev.find(e => e.kind === 'break'); return p && e ? [p.brk.ms, Math.round((z.ms || 0) + e.tau * 1000)] : null; })()")
        if not bk or bk[0] != bk[1]: errs.append('%s: break time follows the blast: %s' % (tag, bk))
    # filmstrip for the report (dodge → trunk breaks): charge, flying past B, hitting the trunk, trunk falling
    await pg.evaluate("""(() => { const r = zcSolve(_T.A, _z()), t0 = r.path.t0, br = r.ev.find(e => e.kind === 'break'), ts = [t0 - 0.1, t0 + r.ev[0].tau + 0.05, t0 + br.tau + 0.08, t0 + br.tau + 0.6], s = 0.4, c = makeCanvas(Math.round(W * s) * 4, Math.round(H * s)), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      ts.forEach((t, k) => { const { i } = zcIdx(t), f = S.frames[i], b = makeCanvas(W, H), bx = b.getContext('2d'); alClock = { i, t }; try { drawPuppet(bx, zcPose(t).pose, ppLipAt(i, t - frameStartTimes()[i])); } finally { alClock = null; } zcDrawAt(bx, t); x.drawImage(b, k * Math.round(W * s), 0, Math.round(W * s), Math.round(H * s)); });
      window._png = c.toDataURL(); })()""")
    open('vl_b4_%s.png' % tag.replace(':', 'x'), 'wb').write(base64.b64decode((await pg.evaluate("window._png")).split(',')[1]))
    # ---- undo / ZIP
    await pg.evaluate("(async () => { await undo(); histFlush(); })()")
    u = await pg.evaluate("[zcList(ppPart(_T.A))[0].ms, ppPart(_T.T).brk && ppPart(_T.T).brk.ms]")
    await pg.evaluate("(async () => { await redo(); histFlush(); })()")
    print(tag, 'undo →', u)
    if u[0] != base['ms'] or u[1] is None: errs.append('%s: undo goes back to the blast before (ms 400) with its own break: %s' % (tag, u))
    zs0 = await pg.evaluate("JSON.stringify(zcList(ppPart(_T.A))) + '|' + JSON.stringify(ppPart(_T.T).brk)")
    await pg.evaluate("()=>{ window._zip = null; if (!window._mz) window._mz = makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
    for _ in range(80):
        if await pg.evaluate("!!window._zip"): break
        await pg.wait_for_timeout(250)
    await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'b4.zip')); })()"); await pg.wait_for_timeout(1500)
    await pg.evaluate(COMMON)
    zs1 = await pg.evaluate("(() => { const r = S.pp.parts.find(p => p.zc), t = S.pp.parts.find(p => p.ob && p.brk); return JSON.stringify(r ? r.zc : null) + '|' + JSON.stringify(t ? t.brk : null); })()")
    if zs0 != zs1: errs.append('%s: blast after ZIP: %s vs %s' % (tag, zs1, zs0))
    ev = await pg.evaluate("zcEvents().map(e => [e.kind, e.offsetMs])")
    print(tag, 'events after ZIP', ev)
    if len(ev) != 2: errs.append('%s: events after ZIP: %s' % (tag, ev))
    return u

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for (w, h, tag) in [(1280, 720, '16:9'), (720, 1280, '9:16')]:
            pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
            await pg.goto('http://localhost:9815/index.html'); await pg.wait_for_timeout(1000)
            await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
            await run(pg, w, h, errs, tag)
            await pg.close()
        print('ERR', errs)
        await b.close()

asyncio.run(main())
