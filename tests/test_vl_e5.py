import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9824'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Frame VL E5 · "Lá và bụi từ PNG" (docs/2.5d-chia-viec.md), emitter.js. Same stage as B4/B5 (A, B, one trunk):
#  - one picture → many particles on ONE layer; 13 then 30 leaves (the first 13 keep their place)
#  - count, size, speed, spin, wind, opacity, near/far layer each change the result; wind 0 still falls
#  - 🔮 a blast flying by pushes the leaves; interaction off = same as no blast at all
#  - same seed + time = same place when scrubbing, playing and exporting (frame start, play clock)
#  - 🦶 dust mode starts at the feet when someone lands, not before
#  - ⭐ save as preset and reuse it; adding = one undo step; dialog works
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
  window._leaf = (col) => { const c = makeCanvas(60, 30), x = c.getContext('2d'); x.fillStyle = col || '#2f9e44'; x.beginPath(); x.ellipse(30, 15, 28, 12, 0, 0, Math.PI * 2); x.fill(); return c; };
  window._ps = (id, t) => emParts(ppPart(id), t).map(q => [q.x, q.y, q.r, q.rot, q.a]);
  window._px = (id, t) => { const c = makeCanvas(W, H), x = c.getContext('2d'), { i, tIn } = zcIdx(t); ppOnlyRoot = id; alClock = { i, t }; try { drawPuppet(x, ppPoseAt(i, tIn, false), ppLipAt(i, tIn)); } finally { ppOnlyRoot = null; alClock = null; } return x.getImageData(0, 0, W, H).data; };
  window._hash = d => { let h = 0, n = 0; for (let k = 0; k < d.length; k += 4) { if (d[k + 3] > 10) n++; h = (h * 31 + d[k + 1] + d[k + 3]) | 0; } return [h, n]; };
  window._diff = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += Math.abs(a[k][0] - b[k][0]) + Math.abs(a[k][1] - b[k][1]); return s; };
  return true;
})()"""

async def run(pg, w, h, errs, tag):
    await pg.evaluate("localStorage.removeItem('fs-emit'); localStorage.removeItem('fs-sx'); SX.on = 1; SX.lite = 0; SX.nf = 0;")
    await pg.evaluate(SETUP + "(%s)" % json.dumps([w, h])); await pg.evaluate(COMMON)
    T = await pg.evaluate("_T"); A, B = T['A'], T['B']
    f0 = await pg.evaluate("S.frames[0].id")
    # ---- one layer from one picture, one undo step
    add = await pg.evaluate("""(async () => { histFlush(); const n0 = undoStack.length, r0 = lyrRoots().length; const p = await emAdd(_leaf(), { n: 13, wind: 0.3, seed: 5 }); histFlush();
      return { id: p.id, steps: undoStack.length - n0, layers: lyrRoots().length - r0, parts: S.pp.parts.filter(q => q.em).length, meta: !!(ppPartMeta(p).em), shown: S.frames.every(f => !(f.lip && f.lip.off && f.lip.off[p.id])) }; })()""")
    print(tag, 'add', add)
    L = add['id']
    if add['steps'] != 1 or add['layers'] != 1 or add['parts'] != 1 or not add['meta'] or not add['shown']: errs.append('%s: one picture = one layer, one undo step, saved, shown on every frame: %s' % (tag, add))
    n13 = await pg.evaluate(f"_ps('{L}', 1.0)")
    await pg.evaluate(f"emSet(ppPart('{L}'), {{ ...ppPart('{L}').em, n: 30 }})")
    n30 = await pg.evaluate(f"_ps('{L}', 1.0)")
    same = await pg.evaluate("([a, b]) => _diff(a, b.slice(0, a.length))", [n13, n30])
    print(tag, 'count 13 → 30', len(n13), len(n30), 'first 13 moved', same)
    if len(n13) != 13 or len(n30) != 30 or same > 1e-6: errs.append('%s: 13 then 30 leaves on the same layer, the first 13 keep their place: %d %d %s' % (tag, len(n13), len(n30), same))
    pix = await pg.evaluate(f"_hash(_px('{L}', 1.0))")
    if pix[1] < 200: errs.append('%s: leaves drawn: %s' % (tag, pix))
    # ---- each parameter changes the result
    par = await pg.evaluate(f"""(() => {{ const p = ppPart('{L}'), e0 = {{ ...p.em }}, base = _ps(p.id, 1.0), out = {{}};
      const tryk = (k, v, idx) => {{ emSet(p, {{ ...e0, [k]: v }}); const r = _ps(p.id, 1.0); emSet(p, e0); let s = 0; for (let j = 0; j < base.length; j++) s += Math.abs(r[j][idx] - base[j][idx]); return +(s / base.length).toFixed(3); }};
      out.size = tryk('sz', 2, 2); out.speed = tryk('sp', 2, 1); out.spin = tryk('rot', 3, 3); out.wind = tryk('wind', -0.8, 0); out.alpha = tryk('o', 0.3, 4); out.far = tryk('z', -1, 2); out.near = tryk('z', 1, 2);
      emSet(p, {{ ...e0, z: -1 }}); const rf = _ps(p.id, 1.0); emSet(p, {{ ...e0, z: 1 }}); const rn = _ps(p.id, 1.0); emSet(p, e0);
      out.farSmaller = rf.every((q, j) => q[2] < base[j][2]); out.nearBigger = rn.every((q, j) => q[2] > base[j][2]);
      emSet(p, {{ ...e0, wind: 0 }}); const a = _ps(p.id, 1.0), b = _ps(p.id, 1.1); emSet(p, e0);
      out.calmFalls = a.filter((q, j) => b[j][1] > q[1]).length; out.n = a.length; return out; }})()""")
    print(tag, 'params', par)
    for k in ('size', 'speed', 'spin', 'wind', 'alpha', 'far', 'near'):
        if not par[k] > 0: errs.append('%s: %s changes the leaves: %s' % (tag, k, par))
    if not par['farSmaller'] or not par['nearBigger']: errs.append('%s: far layer smaller, near layer bigger: %s' % (tag, par))
    if par['calmFalls'] < par['n'] - 2: errs.append('%s: wind 0 still falls: %s' % (tag, par))
    # near / far drawing order: far behind every layer, near in front
    order = await pg.evaluate(f"""(() => {{ const p = ppPart('{L}'), e0 = {{ ...p.em }}, ids = o => o.filter(q => !q.parent).map(q => q.id); emSet(p, {{ ...e0, z: -1 }}); const a = ids(emOrder(lyrApplyOrder ? S.pp.parts.slice().sort((x, y) => x.z - y.z) : S.pp.parts)); emSet(p, {{ ...e0, z: 1 }}); const b = ids(emOrder(S.pp.parts.slice().sort((x, y) => x.z - y.z))); emSet(p, e0); return [a.indexOf(p.id), b.indexOf(p.id), b.length]; }})()""")
    if order[0] != 0 or order[1] != order[2] - 1: errs.append('%s: far layer drawn first, near layer last: %s' % (tag, order))
    # ---- same place when scrubbing / playing / exporting
    det = await pg.evaluate(f"""(() => {{ const T = frameStartTimes(), a = _hash(_px('{L}', T[1])); _px('{L}', 2.3); _px('{L}', 0.2); const b = _hash(_px('{L}', T[1]));
      const f = S.frames[1], c = makeCanvas(W, H); ppOnlyRoot = '{L}'; try {{ drawPuppet(c.getContext('2d'), f.pp, f.lip); }} finally {{ ppOnlyRoot = null; }} const s = _hash(c.getContext('2d').getImageData(0, 0, W, H).data);
      return {{ a, b, still: s }}; }})()""")
    print(tag, 'scrub / play / still', det)
    if det['a'] != det['b'] or det['a'] != det['still']: errs.append('%s: same leaves when scrubbing, playing and on the still frame: %s' % (tag, det))
    # ---- 🔮 a blast pushes the leaves, interaction off = no push
    base = {'id': 'zc1', 'at': f0, 'ms': 400, 'ch': 0.4, 'side': 'R', 'tg': None, 'dir': 1, 'sp': w * 1.2, 'r': w * 0.03, 'col': '#7fd8ff', 're': {B: 'dodge'}, 'pierce': True, 'v': 0.8, 'seed': 3}
    calm = await pg.evaluate(f"[_ps('{L}', 1.3), _ps('{L}', 1.6)]")
    await pg.evaluate("(async z => { await zcSet(_T.A, z); histFlush(); })", base)
    bl = await pg.evaluate("emBlasts().map(b => ({ t0: b.t0, n: b.pts.length, a: b.pts[0], z: b.pts[b.pts.length - 1] }))")
    print(tag, 'blast', bl)
    if not bl: errs.append('%s: test setup: no blast path: %s' % (tag, bl))
    pushed = await pg.evaluate(f"[_ps('{L}', 1.3), _ps('{L}', 1.6)]")
    await pg.evaluate(f"emSet(ppPart('{L}'), {{ ...ppPart('{L}').em, zc: 0 }})")
    off = await pg.evaluate(f"[_ps('{L}', 1.3), _ps('{L}', 1.6)]")
    await pg.evaluate(f"emSet(ppPart('{L}'), {{ ...ppPart('{L}').em, zc: 1 }})")
    pre = await pg.evaluate(f"(() => {{ const t = emBlasts()[0].t0 - 0.05; const a = _ps('{L}', t); return a; }})()")
    await pg.evaluate("(async () => { await zcSet(_T.A, null); histFlush(); })()") if False else None
    r = await pg.evaluate("([c, p, o]) => ({ moved: [0, 1].map(k => p[k].filter((q, j) => Math.hypot(q[0] - c[k][j][0], q[1] - c[k][j][1]) > 3).length), off: _diff(c[0], o[0]) + _diff(c[1], o[1]) })", [calm, pushed, off])
    print(tag, 'blast push (leaves moved at +0.3 s, +0.6 s), interaction off diff', r)
    if not (r['moved'][0] >= 1 or r['moved'][1] >= 1): errs.append('%s: the blast pushes some leaves: %s' % (tag, r))
    if r['off'] > 1e-6: errs.append('%s: interaction off = no push: %s' % (tag, r))
    if r['moved'][0] + r['moved'][1] > 2 * len(calm[0]) * 0.8: errs.append('%s: only leaves near the blast move: %s' % (tag, r))
    # before the blast starts: same as calm
    pb = await pg.evaluate(f"(() => {{ const t = emBlasts()[0].t0 - 0.05; const a = _ps('{L}', t); const z = zcList(ppPart(_T.A)); const keep = ppPart(_T.A).zc; ppPart(_T.A).zc = null; EM_BL = null; const b = _ps('{L}', t); ppPart(_T.A).zc = keep; EM_BL = null; return _diff(a, b); }})()")
    if pb > 1e-6: errs.append('%s: no push before the blast: %s' % (tag, pb))
    # ---- 🦶 dust from the feet on landing
    await pg.evaluate("(() => { ppQ(S.frames[1], _T.B).gh = (bfRy(bfHy()) - bfHy()) * 0.35; S.frames[1].ver++; histFlush(); })()")
    D = (await pg.evaluate("(async () => { const p = await emAdd(_leaf('#b08a5a'), { k: 'land', n: 12, seed: 9 }); histFlush(); return p.id; })()"))
    land = await pg.evaluate(f"""(() => {{ const e = sxEvents().filter(e => e.k === 'land' && e.id === _T.B)[0], T2 = frameStartTimes()[2], fr = 1 / S.fps, P = zcPose(T2), ft = STG_ON.get(P.M).get(_T.B);
      const c = _ps('{D}', T2 + 0.15); const cx = c.reduce((s, q) => s + q[0], 0) / (c.length || 1), cy = c.reduce((s, q) => s + q[1], 0) / (c.length || 1);
      return {{ ev: e ? e.t : null, T2, before: _ps('{D}', T2 - fr).length + _ps('{D}', T2 - 0.001).length, at: _ps('{D}', T2).length, n: c.length, cx, cy, ft: {{ x: ft.x, y: ft.y }}, late: _ps('{D}', T2 + 2).length }}; }})()""")
    print(tag, 'dust', land)
    if land['ev'] is None or land['before'] or not land['at'] or land['n'] != 12 or abs(land['cx'] - land['ft']['x']) > w * 0.04 or abs(land['cy'] - land['ft']['y']) > w * 0.06 or land['late']: errs.append('%s: dust starts at the feet when B lands, not before, gone after: %s' % (tag, land))
    # ---- ⭐ preset: save, reuse
    pr = await pg.evaluate(f"""(async () => {{ const p = ppPart('{L}'), it = emSavePreset(p, 'Lá thử'); const n0 = lyrRoots().length; const q = await emFromPreset(it.id); histFlush();
      return {{ list: emPresets().map(x => x.name), more: lyrRoots().length - n0, same: JSON.stringify(q.em) === JSON.stringify(p.em), pos: _diff(_ps(p.id, 1.2), _ps(q.id, 1.2)) }}; }})()""")
    print(tag, 'preset', pr)
    if pr['list'] != ['Lá thử'] or pr['more'] != 1 or not pr['same'] or pr['pos'] > 1e-6: errs.append('%s: preset saved and reused (same settings): %s' % (tag, pr))
    # ---- undo of the last add
    un = await pg.evaluate("(async () => { histFlush(); const n = S.pp.parts.filter(q => q.em).length; await undo(); histFlush(); return [n, S.pp.parts.filter(q => q.em).length]; })()")
    if un[1] != un[0] - 1: errs.append('%s: undo removes the added particle layer: %s' % (tag, un))
    # filmstrip for the report
    await pg.evaluate(f"""(() => {{ const ts = [0.6, 1.4, frameStartTimes()[2] + 0.15], s = 0.4, cw = Math.round(W * s), ch = Math.round(H * s), c = makeCanvas(cw * 3, ch), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      ts.forEach((t, k) => {{ const b = makeCanvas(W, H), bx = b.getContext('2d'), {{ i, tIn }} = zcIdx(t); bx.fillStyle = '#fff'; bx.fillRect(0, 0, W, H); alClock = {{ i, t }}; try {{ drawPuppet(bx, ppPoseAt(i, tIn, false), ppLipAt(i, tIn)); }} finally {{ alClock = null; }} zcDrawAt(bx, t); x.drawImage(b, k * cw, 0, cw, ch); }});
      window._png = c.toDataURL(); }})()""")
    open('vl_e5_%s.png' % tag.replace(':', 'x'), 'wb').write(base64.b64decode((await pg.evaluate("window._png")).split(',')[1]))
    return L

async def ui(pg, errs, L):
    await pg.evaluate("menuRun('emit')"); await pg.wait_for_timeout(300)
    t = await pg.evaluate("document.querySelector('.dlg') ? document.querySelector('.dlg').textContent : ''")
    if 'Ảnh PNG' not in t or 'Lá thử' not in t: errs.append('ui: new dialog offers PNG + saved preset: %s' % t[:200])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    await pg.evaluate(f"void emDialog('{L}')"); await pg.wait_for_timeout(300)
    await pg.fill('#emN', '20'); await pg.click('[data-emz="1"]'); await pg.wait_for_timeout(100)
    await pg.click('.dlg .btns >> text=Xong'); await pg.wait_for_timeout(200)
    em = await pg.evaluate(f"ppPart('{L}').em")
    print('ui', em)
    if em['n'] != 20 or em['z'] != 1: errs.append('ui: dialog edits count + layer: %s' % em)
    row = await pg.evaluate(f"(() => {{ ppSel = '{L}'; const g = propsFor(sdSel()); return g.some(x => x.rows.some(r => r.k === 'em')); }})()")
    if not row: errs.append('ui: 🍂 row in Properties')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for (w, h, tag) in [(1280, 720, '16:9'), (720, 1280, '9:16')]:
            pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
            await pg.goto('http://localhost:9824/index.html'); await pg.wait_for_timeout(1000)
            await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
            L = await run(pg, w, h, errs, tag)
            if tag == '16:9': await ui(pg, errs, L)
            await pg.close()
        print('ERR', errs)
        await b.close()

asyncio.run(main())
