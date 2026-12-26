import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9813'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Frame VL B2 · "Rừng trúc nhiều lớp" (docs/2.5d-chia-viec.md), stage-forest.js. For 16:9 and 9:16:
#  - one insert (Menu → Chèn → 🎋 Rừng trúc 2.5D) = clean sky, far forest, floor, N separate trunks with an object id
#    + collision box, front bamboo; one undo step; trunks stand on the 🏟 stage
#  - hiding the trunks shows the clean layers behind (no tree printed on the background), no white fringe on trunks,
#    front bamboo leaves the middle of the frame free, no bamboo covers a face at the first pose
#  - 3 s camera pan: nearer layers move further on screen than farther ones
#  - picking where pictures overlap: trunk over the far forest, a person in front of a trunk, a trunk in front of a person
#  - the collision box can be changed (Thuộc tính rows), undo, and survives ZIP; bfObjects() gives it for D
SETUP = r"""(async ([w, h]) => {
  await createProject(w, h, 'VL B2 rừng trúc'); S.ppSmooth = true; S.showPP = true;
  const f0 = curFrame(); f0.dur = 1000; for (let k = 0; k < 2; k++) { const g = frameCopyOf(f0, false); g.dur = 1000; S.frames.push(g); loaded.push(g); }
  buildStrip(); await selectFrame(0);
  // two players standing on the floor first (the forest goes behind them)
  const place = (parts, x, y, tall) => { const root = parts.find(p => !p.parent); for (const f of S.frames) { f.pp = f.pp || {}; f.pp[root.id] = { r: 0, dx: 0, dy: 0, sx: 1, sy: 1 }; }
    const f = curFrame(), M = ppMats(f.pp); let y0 = 1e9, y1 = -1e9; parts.forEach(p => { [[p.ox, p.oy], [p.ox + p.c.width, p.oy + p.c.height]].forEach(([u, v]) => { const q = mApply(M[p.id], u, v); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); });
    const s = tall / (y1 - y0); for (const g of S.frames) { g.pp[root.id].sx = s; g.pp[root.id].sy = s; }
    const M2 = ppMats(f.pp), sh = parts.filter(p => /^shin/.test(p.role)).map(p => mApply(M2[p.id], p.tip.x, p.tip.y));
    for (const g of S.frames) { g.pp[root.id].dx = x - (sh[0].x + sh[1].x) / 2; g.pp[root.id].dy = y - Math.max(sh[0].y, sh[1].y); }
    return root.id; };
  const hy = bfHy(), ry = bfRy(hy), tall = (ry - hy) * 1.05;
  const A = place(await kitAdd({ ...kitOpt, num: 7 }), W * 0.33, ry, tall), B = place(await kitAdd({ ...kitOpt, num: 8 }), W * 0.67, ry, tall);
  histFlush();
  window._T = { A, B, hy, ry };
  return { W, H, hy, ry };
})"""
COMMON = r"""(() => {
  window._f = () => curFrame();
  window._render = (only, f = _f(), hide) => { const c = makeCanvas(W, H), x = c.getContext('2d'); const keep = (hide || []).map(id => [ppPart(id), ppPart(id).lh]); keep.forEach(([p]) => { p.lh = 1; });
    try { for (const o of [].concat(only == null ? [null] : only)) { ppOnlyRoot = o; drawPuppet(x, ppPoseFor0(f), f.lip); } } finally { ppOnlyRoot = null; keep.forEach(([p, v]) => { if (v) p.lh = v; else delete p.lh; }); } return x.getImageData(0, 0, W, H).data; };
  window._roots = (f = _f()) => { const P = ppPoseFor0(f), M = ppMats(P), o = stgOrder(ldOrder([...S.pp.parts].sort((a, b) => a.z - b.z), M), M), r = []; o.forEach(p => { const k = ppCharOf(p) || p.id; if (r[r.length - 1] !== k) r.push(k); }); return r; };
  window._feet = (rid, f = _f()) => { const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P); return stgFoot(rid, M, P); };
  window._moveFoot = (rid, x, y) => { for (const f of S.frames) { const ft = _feet(rid, f), q = ppQ(f, rid); q.dx = (q.dx || 0) + x - ft.x; q.dy = (q.dy || 0) + y - ft.y; f.ver++; } };
  // screen position (after camera + 🎥 depth + 🏟 stage) of a point of layer rid at film time t
  window._at = (t, ids) => { const T = frameStartTimes(), n = S.frames.length; let i = 0; while (i < n - 1 && T[i + 1] <= t + 1e-9) i++; const tIn = t - T[i];
    const cam = camAt(i, tIn), cx = makeCanvas(4, 4).getContext('2d'); camApply(cx, cam, 0, 0, 0); const D = cx.getTransform(), C = [D.a, D.b, D.c, D.d, D.e, D.f];
    let pose = ppPoseAt(i, tIn, false); const lip = ppLipAt(i, tIn); if (lip && lip.mv) pose = ppApplyMv(pose, lip.mv); pose = stgTag(pose, S.frames[i].lip);
    const M = ppMats(pose), on = STG_ON.get(M) || new Map();
    // the same point of the frame (middle) seen through each layer's camera: staged layers = the floor's camera
    const o = {}; for (const id of ids) { const r = ppPart(id), Z = on.has(id) ? null : zdMat({ z: cam.z, x: cam.x, y: cam.y }, r.zd), q = Z ? mApply(Z, W / 2, H / 2) : { x: W / 2, y: H / 2 }; o[id] = mApply(C, q.x, q.y); } return o; };
  return true;
})()"""

async def run(pg, w, h, errs, tag):
    info = await pg.evaluate(SETUP + "(%s)" % json.dumps([w, h])); await pg.evaluate(COMMON)
    T = await pg.evaluate("_T"); A, B = T['A'], T['B']
    n0 = await pg.evaluate("[S.pp.parts.length, undoStack.length]")
    # ---- insert through the menu like a user (Menu → Chèn → 🎋 Rừng trúc 2.5D → 5 → ✓)
    await pg.evaluate("menuRun('forest')"); await pg.wait_for_timeout(300)
    await pg.click('[data-bfn="5"]'); await pg.click('.dlg .btns >> text=✓ Chèn rừng trúc'); await pg.wait_for_timeout(1500)
    L = await pg.evaluate("""(() => S.pp.parts.filter(p => !p.parent && (p.ob || /Trời|Rừng trúc xa|Sàn đất|Trúc tiền cảnh/.test(p.lname || ''))).map(p => ({ id: p.id, name: p.lname, zd: p.zd || 0, ob: p.ob || null, z: p.z, lk: !!p.lk })))()""")
    n1 = await pg.evaluate("[S.pp.parts.length, undoStack.length]")
    by = {x['name']: x for x in L}; trunks = [x for x in L if x['ob']]
    print(tag, 'layers', [(x['name'], x['zd'], x['ob'] and x['ob']['n']) for x in L], 'steps', n0, '→', n1)
    for nm in ('🏔 Trời + núi', '🎋 Rừng trúc xa', '🟫 Sàn đất', '🌿 Trúc tiền cảnh'):
        if nm not in by: errs.append('%s: missing layer %s' % (tag, nm))
    if len(trunks) != 5 or sorted(t['ob']['n'] for t in trunks) != ['truc-%d' % k for k in range(1, 6)]: errs.append('%s: 5 trunks truc-1…5 expected: %s' % (tag, trunks))
    if n1[1] != n0[1] + 1: errs.append('%s: the insert should be ONE undo step (%s → %s)' % (tag, n0, n1))
    sky, far, floor, front = by['🏔 Trời + núi']['id'], by['🎋 Rừng trúc xa']['id'], by['🟫 Sàn đất']['id'], by['🌿 Trúc tiền cảnh']['id']
    tids = [t['id'] for t in trunks]
    if not (by['🏔 Trời + núi']['zd'] > by['🎋 Rừng trúc xa']['zd'] > by['🟫 Sàn đất']['zd'] > by['🌿 Trúc tiền cảnh']['zd']): errs.append('%s: depth levels far → near: %s' % (tag, L))
    st = await pg.evaluate("stgOf(_f())")
    if not st or any(t not in st['on'] for t in tids): errs.append('%s: trunks should stand on the stage: %s' % (tag, st))
    # people on the floor too
    await pg.evaluate(f"(async () => {{ const st = stgOf(_f()); await stgSet({{ ...st, on: {{ ...st.on, '{A}': 1, '{B}': 1 }} }}); histFlush(); }})()")
    order = await pg.evaluate("_roots()")
    if not (order.index(sky) < order.index(far) < order.index(floor) < min(order.index(t) for t in tids)) or order[-1] != front: errs.append('%s: draw order sky < forest < floor < trunks … front on top: %s' % (tag, order))
    if max(order.index(t) for t in tids) > min(order.index(A), order.index(B)): errs.append('%s: trunks (further back) should be drawn before the players at the first pose: %s' % (tag, order))
    # ---- clean background: trunks hidden = only the 3 background layers, no tree printed on them
    cl = await pg.evaluate(f"""(() => {{ const a = _render(null, _f(), {json.dumps(tids + [front, A, B])}), b = _render(['{sky}', '{far}', '{floor}']); let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 2) n++;
      // where trunk 1 stands, the background is not bamboo green
      const o = bfObjects(_f()), t = o[0], cx = Math.round((t.hb[0] + t.hb[2]) / 2), cy = Math.round((t.hb[1] * 0.3 + t.hb[3] * 0.7)), k = (cy * W + cx) * 4, tr = _render('{tids[0]}');
      return {{ diff: n, bg: [a[k], a[k + 1], a[k + 2]], trunk: [tr[k], tr[k + 1], tr[k + 2], tr[k + 3]] }}; }})()""")
    print(tag, 'clean background', cl)
    if cl['diff'] > 0: errs.append('%s: hidden trunks must leave the clean background: %s' % (tag, cl))
    if cl['trunk'][3] < 250 or abs(cl['bg'][1] - cl['trunk'][1]) + abs(cl['bg'][0] - cl['trunk'][0]) < 40: errs.append('%s: the background at a trunk should not look like the trunk: %s' % (tag, cl))
    # ---- no white fringe on trunks, front bamboo leaves the middle free, no bamboo over a face
    fr = await pg.evaluate(f"""(() => {{ let white = 0, soft = 0; for (const id of {json.dumps(tids)}) {{ const c = ppPart(id).c, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && d[i + 3] < 250) {{ soft++; if (Math.max(d[i], d[i + 1], d[i + 2]) > 225) white++; }} }}
      const fc = ppPart('{front}'), fd = fc.c.getContext('2d').getImageData(0, 0, fc.c.width, fc.c.height).data; let mid = 0;
      for (let y = 0; y < fc.c.height; y++) for (let x = Math.round(fc.c.width * 0.2); x < fc.c.width * 0.8; x++) if (fd[(y * fc.c.width + x) * 4 + 3] > 10) mid++;
      const all = _render(), face = {{}}; for (const r of ['{A}', '{B}']) {{ const P = ppPoseFor0(_f()), M = ppMats(P), hd = S.pp.parts.find(p => ppCharOf(p) === r && p.role === 'head'), me = _render(r);
        const c = [[hd.ox, hd.oy], [hd.ox + hd.c.width, hd.oy + hd.c.height]].map(([u, v]) => mApply(M[hd.id], u, v)); let n = 0, bad = 0;
        for (let y = Math.max(0, Math.round(Math.min(c[0].y, c[1].y))); y < Math.min(H, Math.max(c[0].y, c[1].y)); y++) for (let x = Math.max(0, Math.round(Math.min(c[0].x, c[1].x))); x < Math.min(W, Math.max(c[0].x, c[1].x)); x++) {{ const k = (y * W + x) * 4; if (me[k + 3] < 255) continue; n++; if (Math.abs(all[k] - me[k]) + Math.abs(all[k + 1] - me[k + 1]) + Math.abs(all[k + 2] - me[k + 2]) > 6) bad++; }}
        face[r] = [n, bad]; }}
      return {{ soft, white, mid, face }}; }})()""")
    print(tag, 'edges / middle / faces', fr)
    if fr['white'] > fr['soft'] * 0.01: errs.append('%s: white fringe on trunks: %s' % (tag, fr))
    if fr['mid'] > 0: errs.append('%s: front bamboo must leave the middle 60%% of the frame free: %s' % (tag, fr))
    for r, (n, bad) in fr['face'].items():
        if n < 100 or bad > n * 0.002: errs.append('%s: bamboo covers a face at the first pose: %s' % (tag, fr['face']))
    # ---- 3 s pan: near layers move further than far ones
    await pg.evaluate("(() => { const f = S.frames[0]; f.cam = { z: 1.36, x: W * 0.62, y: H * 0.55, tr: 'smooth', d: 3, e: 'linear', s: { z: 1.2, x: W * 0.38, y: H * 0.55 } }; f.ver++; histFlush(); })()")
    ids = [sky, far, floor, tids[0], A, front]
    p0, p1 = await pg.evaluate(f"[_at(0, {json.dumps(ids)}), _at(2.999, {json.dumps(ids)})]")
    mv = {k: abs(p1[k]['x'] - p0[k]['x']) for k in ids}
    names = {sky: 'sky', far: 'forest', floor: 'floor', tids[0]: 'trunk', A: 'A', front: 'front'}
    print(tag, 'pan px', {names[k]: round(v) for k, v in mv.items()})
    if not (mv[front] > mv[floor] > mv[far] > mv[sky] > 0): errs.append('%s: parallax near > far: %s' % (tag, {names[k]: round(v) for k, v in mv.items()}))
    if abs(mv[tids[0]] - mv[floor]) > 0.5 or abs(mv[A] - mv[floor]) > 0.5: errs.append('%s: trunks and people move with the floor while panning: %s' % (tag, mv))
    # far layers are wider than the frame: no empty edge during the pan
    edge = await pg.evaluate("""(async () => { let worst = 0; const c = makeCanvas(W, H), x = c.getContext('2d'); for (const t of [0, 1.5, 2.99]) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); const T = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t) i++;
        drawFrameFx0(x, i, makeCanvas(W, H), t, t - T[i], null, ppLiveOver(i, t - T[i], false)); const d = x.getImageData(0, 0, W, H).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] < 250) n++; worst = Math.max(worst, n); } return worst; })()""")
    print(tag, 'transparent px during the pan', edge)
    if edge > w * h * 0.001: errs.append('%s: the layers should cover the whole frame while panning: %d px empty' % (tag, edge))
    await pg.evaluate("(() => { delete S.frames[0].cam; S.frames[0].ver++; histFlush(); })()")
    # ---- picking where pictures overlap
    hit = await pg.evaluate(f"""(() => {{ const o = bfObjects(_f()).find(q => q.id === '{tids[0]}'), x = Math.round((o.hb[0] + o.hb[2]) / 2), y = Math.round(o.hb[1] + (o.hb[3] - o.hb[1]) * 0.6), p = ppHit({{ x, y }}, ppPoseFor(_f()));
      return p ? (ppCharOf(p) || p.id) : null; }})()""")
    if hit != tids[0]: errs.append('%s: tapping a trunk over the forest should pick the trunk: %s' % (tag, hit))
    async def overlap(near):
        return await pg.evaluate(f"""(() => {{ const a = _render('{A}'), t = _render('{tids[0]}'); let pt = null, n = 0; for (let i = 0; i < W * H; i += 2) {{ const k = i * 4; if (a[k + 3] > 250 && t[k + 3] > 250) {{ n++; if (!pt) pt = {{ x: i % W, y: Math.floor(i / W) }}; }} }}
          const p = pt && ppHit(pt, ppPoseFor(_f())), all = _render(), k = pt ? (pt.y * W + pt.x) * 4 : 0, src = {near!r} === 'A' ? a : t;
          return {{ n, hit: p ? (ppCharOf(p) || p.id) : null, top: pt ? Math.abs(all[k] - src[k]) + Math.abs(all[k + 1] - src[k + 1]) + Math.abs(all[k + 2] - src[k + 2]) : -1 }}; }})()""")
    o0 = await pg.evaluate(f"bfObjects(_f()).find(q => q.id === '{tids[0]}')")
    await pg.evaluate(f"_moveFoot('{A}', {o0['foot']['x']}, {o0['foot']['y']} + (_T.ry - stgOf(_f()).hy) * 0.08)")
    ov = await overlap('A'); print(tag, 'A in front of trunk 1', ov)
    if ov['n'] < 50 or ov['hit'] != A or ov['top'] > 6: errs.append('%s: a person in front of a trunk is drawn and picked first: %s' % (tag, ov))
    await pg.evaluate(f"_moveFoot('{A}', {o0['foot']['x']} + W * 0.01, {o0['foot']['y']} - (_T.ry - stgOf(_f()).hy) * 0.05)")
    ov = await overlap('t'); print(tag, 'A behind trunk 1', ov)
    if ov['n'] < 50 or ov['hit'] != tids[0] or ov['top'] > 6: errs.append('%s: a trunk in front of a person is drawn and picked first: %s' % (tag, ov))
    # ---- collision box: Thuộc tính rows, undo, ZIP, bfObjects
    hb0 = await pg.evaluate(f"ppPart('{tids[1]}').ob.hb.slice()")
    rows = await pg.evaluate(f"(() => {{ ppSel = '{tids[1]}'; const r = bfRows({{ p: ppPart('{tids[1]}'), f: _f() }}); return r.map(x => x.k); }})()")
    if rows != ['bfo', 'bfw', 'bft', 'bfb']: errs.append('%s: Thuộc tính rows: %s' % (tag, rows))
    await pg.evaluate(f"""(() => {{ const r = bfRows({{ p: ppPart('{tids[1]}'), f: _f() }}).find(x => x.k === 'bfw'), c = r.begin(); r.live(c, 60); r.commit(c, 60); histFlush(); }})()""")
    hb1 = await pg.evaluate(f"ppPart('{tids[1]}').ob.hb.slice()")
    w1 = await pg.evaluate(f"ppPart('{tids[1]}').c.width")
    print(tag, 'collision box', hb0, '→', hb1)
    if abs((hb1[2] - hb1[0]) - 0.6 * w1) > 2 or abs((hb1[0] + hb1[2]) - (hb0[0] + hb0[2])) > 2: errs.append('%s: collision width 60%% around the trunk: %s' % (tag, hb1))
    await pg.evaluate("(async () => { await undo(); histFlush(); })()")
    if await pg.evaluate(f"ppPart('{tids[1]}').ob.hb") != hb0: errs.append('%s: undo the collision box' % tag)
    await pg.evaluate("(async () => { await redo(); histFlush(); })()")
    # undo the whole insert in one step
    await pg.evaluate("(async () => { for (let k = 0; k < 20 && S.pp.parts.some(p => p.ob); k++) { await undo(); histFlush(); } })()")
    left = await pg.evaluate("S.pp.parts.filter(p => p.ob || /Trời|Rừng trúc xa|Sàn đất|Trúc tiền cảnh/.test(p.lname || '')).length")
    if left: errs.append('%s: undo should remove every forest layer: %d left' % (tag, left))
    await pg.evaluate("(async () => { for (let k = 0; k < 20 && !S.pp.parts.some(p => p.ob); k++) { await redo(); histFlush(); } })()")
    back = await pg.evaluate("S.pp.parts.filter(p => p.ob || /Trời|Rừng trúc xa|Sàn đất|Trúc tiền cảnh/.test(p.lname || '')).length")
    if back != 9: errs.append('%s: redo should bring the 9 forest layers back: %d' % (tag, back))
    await pg.evaluate("(async () => { for (let k = 0; k < 20 && undoStack.length && redoStack.length; k++) { await redo(); histFlush(); } })()")
    objs = await pg.evaluate("bfObjects(_f()).map(o => ({ n: o.n, hb: o.hb.map(v => Math.round(v)), Z: o.Z && Math.round(o.Z) }))")
    await pg.evaluate("()=>{ window._zip = null; if (!window._mz) window._mz = makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
    for _ in range(80):
        if await pg.evaluate("!!window._zip"): break
        await pg.wait_for_timeout(250)
    await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'b2.zip')); })()"); await pg.wait_for_timeout(1500)
    await pg.evaluate(COMMON)
    objs2 = await pg.evaluate("bfObjects(_f()).map(o => ({ n: o.n, hb: o.hb.map(v => Math.round(v)), Z: o.Z && Math.round(o.Z) }))")
    if objs2 != objs: errs.append('%s: objects after ZIP: %s vs %s' % (tag, objs2, objs))
    # hidden trunk = no object (and the clean background shows)
    await pg.evaluate(f"(() => {{ ppPart('{tids[2]}').lh = 1; }})()")
    if any(o['n'] == 'truc-3' for o in await pg.evaluate("bfObjects(_f())")): errs.append('%s: a hidden trunk is no object' % tag)
    await pg.evaluate(f"(() => {{ delete ppPart('{tids[2]}').lh; }})()")
    return objs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for (w, h, tag) in [(1280, 720, '16:9'), (720, 1280, '9:16')]:
            pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
            await pg.goto('http://localhost:9813/index.html'); await pg.wait_for_timeout(1000)
            await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
            objs = await run(pg, w, h, errs, tag)
            print(tag, 'objects for D', objs)
            await pg.evaluate("(async () => { const c = makeCanvas(W, H), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); drawPuppet(x, ppPoseFor0(curFrame()), curFrame().lip); window._png = c.toDataURL(); })()")
            import base64
            open('vl_b2_%s.png' % tag.replace(':', 'x'), 'wb').write(base64.b64decode((await pg.evaluate("window._png")).split(',')[1]))
            await pg.close()
        print('ERR', errs)
        await b.close()

asyncio.run(main())
