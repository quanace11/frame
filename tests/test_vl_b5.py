import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9816'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Frame VL B5 · "Lá, bụi và ánh sáng" (docs/2.5d-chia-viec.md), stage-fx.js. Same set as B4 (A, B, one trunk behind B):
#  - dust at B's feet when B lands (gh > 0 → 0), not before the landing frame, at most one frame late
#  - leaves at the cut point of the broken trunk, falling to its floor; rim light on the hit person, stronger for a stronger hit
#  - same seed = same particles when scrubbing; front + back layers; light mode = fewer particles
#  - flash off: no rim, no glow at the hit, but the hit, its wave and the events stay
#  - no particle on the subtitle band, none outside the frame, none in the next scene; drawing cost on / off recorded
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


COMMON5 = r"""(() => {
  window._px = (fn) => { const c = makeCanvas(W, H), x = c.getContext('2d'); const n = fn(x); return { n, d: x.getImageData(0, 0, W, H).data }; };
  window._sx = (layer, t) => _px(x => sxDraw(x, layer, t));
  window._both = t => { const c = makeCanvas(W, H), x = c.getContext('2d'); const n = sxDraw(x, 'back', t) + sxDraw(x, 'front', t); return { n, d: x.getImageData(0, 0, W, H).data }; };
  window._cnt = (d, f) => { let n = 0, sx = 0, sy = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = d[(y * W + x) * 4 + 3]; if (a > 10 && (!f || f(x, y))) { n++; sx += x; sy += y; } } return n ? { n, x: sx / n, y: sy / n } : { n: 0 }; };
  window._hash = d => { let h = 0; for (let k = 0; k < d.length; k += 7) h = (h * 31 + d[k]) | 0; return h; };
  window._frame = t => { const { i, tIn } = zcIdx(t), c = makeCanvas(W, H), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); alClock = { i, t }; try { drawPuppet(x, zcPose(t).pose, ppLipAt(i, tIn)); } finally { alClock = null; } return x; };
  return true;
})()"""

async def run(pg, w, h, errs, tag):
    await pg.evaluate("localStorage.removeItem('fs-sx'); SX.on = 1; SX.lite = 0; SX.nf = 0;")
    await pg.evaluate(SETUP + "(%s)" % json.dumps([w, h])); await pg.evaluate(COMMON5)
    T = await pg.evaluate("_T"); A, B, TR = T['A'], T['B'], T['T']
    f0 = await pg.evaluate("S.frames[0].id")
    # ---- 🦶 landing: B in the air on frame 2, on the floor on frame 3
    await pg.evaluate("(() => { ppQ(S.frames[1], _T.B).gh = (bfRy(bfHy()) - bfHy()) * 0.35; S.frames[1].ver++; histFlush(); })()")
    land = await pg.evaluate("(() => { const e = sxEvents().filter(e => e.k === 'land'); const P = zcPose(frameStartTimes()[2]), ft = STG_ON.get(P.M).get(_T.B); return { e: e.map(e => ({ t: e.t, x: e.x, y: e.y, id: e.id })), ft: { x: ft.x, y: ft.y }, T2: frameStartTimes()[2] }; })()")
    print(tag, 'land', land)
    if len(land['e']) != 1 or land['e'][0]['id'] != B or abs(land['e'][0]['t'] - land['T2']) > 1e-6: errs.append('%s: one landing event for B at frame 3: %s' % (tag, land))
    fr = await pg.evaluate("1 / S.fps")
    T2 = land['T2']
    tim = await pg.evaluate(f"[_both({T2} - {fr}).n, _both({T2} - 0.001).n, _both({T2}).n, _both({T2} + {fr}).n]")
    print(tag, 'dust count around the landing (−1 frame, −1 ms, at, +1 frame)', tim)
    if tim[0] or tim[1] or not tim[2] or not tim[3]: errs.append('%s: dust starts exactly at the landing frame (≤ 1 frame late): %s' % (tag, tim))
    cd = await pg.evaluate(f"(() => {{ const r = _both({T2} + 0.12); return _cnt(r.d); }})()")
    ft = land['ft']
    print(tag, 'dust centroid', cd, 'foot', ft)
    if not cd['n'] or abs(cd['x'] - ft['x']) > w * 0.04 or not (ft['y'] - w * 0.05 < cd['y'] < ft['y'] + w * 0.01): errs.append('%s: dust sits at the feet: %s vs %s' % (tag, cd, ft))
    lay = await pg.evaluate(f"[_sx('back', {T2} + 0.1).n, _sx('front', {T2} + 0.1).n]")
    print(tag, 'back / front', lay)
    if not lay[0] or not lay[1]: errs.append('%s: dust on both layers: %s' % (tag, lay))
    # the cached frame (no smooth play) at the landing frame start shows the dust too: drawPuppet with no clock
    cache = await pg.evaluate("(() => { let n = 0; const o = sxDraw; sxDraw = (c, l, t) => { const k = o(c, l, t); n += k; return k; }; try { const f = S.frames[2], c = makeCanvas(W, H); drawPuppet(c.getContext('2d'), f.pp, f.lip); } finally { sxDraw = o; } return n; })()")
    if not cache: errs.append('%s: the frame drawn at its start (cache / still) has dust: %s' % (tag, cache))
    # ---- same seed when scrubbing: draw at t, elsewhere, back at t → same pixels
    sd = await pg.evaluate(f"(() => {{ const a = _hash(_both({T2} + 0.2).d); _both(0.3); _both({T2} + 0.5); const b = _hash(_both({T2} + 0.2).d); return [a, b]; }})()")
    if sd[0] != sd[1]: errs.append('%s: same particles when scrubbing back: %s' % (tag, sd))
    # ---- 🪶 light mode
    lite = await pg.evaluate(f"(() => {{ const a = _both({T2} + 0.1).n; SX.lite = 1; const b = _both({T2} + 0.1).n; SX.lite = 0; return [a, b]; }})()")
    print(tag, 'lite', lite)
    if not (0 < lite[1] <= lite[0] / 2 + 1): errs.append('%s: light mode halves the particles: %s' % (tag, lite))
    # ---- subtitle band: nothing drawn there
    sb = await pg.evaluate(f"""(() => {{ const t = {T2} + 0.12, before = _cnt(_both(t).d), o = subAt; S.audio = S.audio || {{}}; const old = S.audio.subs; S.audio.subs = {{ cid: 'x', st: 'line', w: [{{ a: 0, b: 9, t: 'x' }}] }}; subAt = () => ({{ words: [{{ t: 'x' }}], k: 0 }});
      try {{ const b = sxSubBand(t), r = _both(t), inBand = _cnt(r.d, (x, y) => y >= b.y0 && y <= b.y1), withoutBand = _cnt(_px(x => {{ subAt = () => null; const n = sxDraw(x, 'back', t) + sxDraw(x, 'front', t); return n; }}).d, (x, y) => y >= b.y0 && y <= b.y1); return {{ band: [b.y0, b.y1], inBand: inBand.n, overlapWithoutBand: withoutBand.n, all: before.n }}; }}
      finally {{ subAt = o; S.audio.subs = old; }} }})()""")
    print(tag, 'subtitle band', sb)
    if sb['inBand']: errs.append('%s: particles on the subtitle band: %s' % (tag, sb))
    if tag == '16:9' and not sb['overlapWithoutBand']: errs.append('%s: test setup: dust should reach the band without subtitles: %s' % (tag, sb))
    # ---- outside the frame: draw into a bigger canvas shifted, nothing outside W×H
    ob = await pg.evaluate(f"(() => {{ const c = makeCanvas(W * 2, H * 2), x = c.getContext('2d'); x.translate(W / 2, H / 2); const t = {T2} + 0.3; sxDraw(x, 'back', t); sxDraw(x, 'front', t); const d = x.getImageData(0, 0, W * 2, H * 2).data; let n = 0; for (let y = 0; y < H * 2; y++) for (let xx = 0; xx < W * 2; xx++) if ((xx < W / 2 || xx >= W * 1.5 || y < H / 2 || y >= H * 1.5) && d[(y * W * 2 + xx) * 4 + 3] > 0) n++; return n; }})()")
    if ob: errs.append('%s: particles spill outside the frame: %d px' % (tag, ob))
    # ---- 🎋 leaves at the cut of the trunk (dodge → break) + rim light on B (hit)
    base = {'id': 'zc1', 'at': f0, 'ms': 400, 'ch': 0.4, 'side': 'R', 'tg': None, 'dir': 1, 'sp': w * 1.2, 'r': w * 0.03, 'col': '#7fd8ff', 're': {B: 'dodge'}, 'pierce': False, 'v': 0.8, 'seed': 3}
    await pg.evaluate("(async z => { await zcSet(_T.A, z); histFlush(); })", base)
    br = await pg.evaluate("(() => { const e = sxEvents().find(e => e.k === 'break'); return e ? { t: e.t, x: e.x, y: e.y, floor: e.floor, t0: bkStart(ppPart(_T.T)) } : null; })()")
    print(tag, 'break', br)
    if not br or abs(br['t'] - br['t0']) > 1e-6: errs.append('%s: leaves start when the trunk breaks: %s' % (tag, br))
    if br:
        # below-the-floor check counts only the leaves: the 🦶 landing dust of the other actor (random ids → random seed) may spread lower
        lv = await pg.evaluate(f"(() => {{ const a = _cnt(_both({br['t']} + 0.04).d), b = (() => {{ const ev0 = sxEvents; sxEvents = () => ev0().filter(e => e.k === 'break'); try {{ return _both({br['t']} + 2.2); }} finally {{ sxEvents = ev0; }} }})(), pre = _both({br['t']} - 0.02).n; let below = 0; const d = b.d; for (let y = Math.ceil({br['floor']} + W * 0.02); y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 10) below++; return {{ a, late: _cnt(d), below, pre }}; }})()")
        print(tag, 'leaves', lv)
        # every seed, every moment: no part of a leaf goes below the floor (ids are random, so one run only sees one seed)
        low = await pg.evaluate("(() => { const e = sxEvents().find(e => e.k === 'break'); let m = -1e9; for (let s = 0; s < 400; s++) for (let t = 0; t < 2.6; t += 0.04) for (const q of sxParts({ ...e, seed: sxHash('leaf' + s) }, t)) m = Math.max(m, q.y + q.r * Math.hypot(1.6 * Math.sin(q.rot), 0.55 * Math.cos(q.rot)) - e.floor); return m; })()")
        print(tag, 'lowest leaf point below the floor (px)', low)
        if low > 0.5: errs.append('%s: a leaf sinks below the floor: %s px' % (tag, low))
        if lv['pre']: errs.append('%s: no leaves before the break: %s' % (tag, lv))
        if not lv['a']['n'] or abs(lv['a']['x'] - br['x']) > w * 0.03 or abs(lv['a']['y'] - br['y']) > w * 0.03: errs.append('%s: leaves burst at the cut: %s vs %s' % (tag, lv, br))
        if lv['below'] or not lv['late']['n'] or lv['late']['y'] < br['floor'] - w * 0.08: errs.append('%s: leaves fall to the floor and stay on it: %s floor %s' % (tag, lv, br['floor']))
    # rim on B for a hit, stronger for a stronger hit
    rims = []
    for v in (0.9, 0.35):
        await pg.evaluate("(async z => { await zcSet(_T.A, z); histFlush(); })", {**base, 're': {B: 'hit'}, 'v': v})
        rims.append(await pg.evaluate("""(() => { const e = sxEvents().find(e => e.k === 'hit'); const t = e.t + 0.03, a = _frame(t).getImageData(0, 0, W, H).data; SX.nf = 1; const b = _frame(t).getImageData(0, 0, W, H).data; SX.nf = 0;
          let s = 0; for (let k = 0; k < a.length; k += 4) s += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); const late = _frame(e.t + 0.5).getImageData(0, 0, W, H).data; SX.nf = 1; const late2 = _frame(e.t + 0.5).getImageData(0, 0, W, H).data; SX.nf = 0; let s2 = 0; for (let k = 0; k < late.length; k += 4) s2 += Math.abs(late[k] - late2[k]); return { s, after: s2, v: e.v }; })()"""))
    print(tag, 'rim (strong, weak)', rims)
    if not (rims[0]['s'] > rims[1]['s'] * 1.5 > 0): errs.append('%s: rim light follows the strength: %s' % (tag, rims))
    if rims[0]['after'] or rims[1]['after']: errs.append('%s: rim light is gone after its life: %s' % (tag, rims))
    # ---- 🚫 flash off: same events, the wave stays, the glow goes
    nf = await pg.evaluate("""(() => { const e = zcEvents().find(e => e.kind === 'hit'), z = zcList(ppPart(_T.A))[0], t = zcT0(z) + e.tau + 0.08, R = W * 0.12, cnt = d => { let n = 0, s = 0; for (let y = Math.max(0, Math.floor(e.point.y - R)); y < Math.min(H, e.point.y + R); y++) for (let x = Math.max(0, Math.floor(e.point.x - R)); x < Math.min(W, e.point.x + R); x++) { const a = d[(y * W + x) * 4 + 3]; if (a > 20) n++; s += a; } return [n, s]; };
      const ev0 = JSON.stringify(zcEvents()), on = cnt(_px(x => zcDrawAt(x, t)).d); SX.nf = 1; const off = cnt(_px(x => zcDrawAt(x, t)).d), ev1 = JSON.stringify(zcEvents()), rim = sxRim(makeCanvas(W, H).getContext('2d'), zcT0(z) + e.tau + 0.02, () => 0); SX.nf = 0;
      return { on, off, same: ev0 === ev1, rim, n: zcEvents().length }; })()""")
    print(tag, 'flash off', nf)
    if not nf['same'] or not nf['n'] or nf['rim'] or not nf['off'][0] or not (nf['off'][1] < nf['on'][1]): errs.append('%s: flash off keeps the hit + wave, removes glow / rim: %s' % (tag, nf))
    # filmstrip for the report: landing dust, leaves at the cut, leaves on the floor, rim on B
    await pg.evaluate("(async z => { await zcSet(_T.A, z); histFlush(); })", {**base, 're': {B: 'dodge'}})
    await pg.evaluate(f"""(() => {{ const br = sxEvents().find(e => e.k === 'break'), ts = [{T2} + 0.12, br.t + 0.12, br.t + 1.6], s = 0.4, c = makeCanvas(Math.round(W * s) * 4, Math.round(H * s)), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      ts.forEach((t, k) => {{ const b = _frame(t); zcDrawAt(b, t); x.drawImage(b.canvas, k * Math.round(W * s), 0, Math.round(W * s), Math.round(H * s)); }});
      window._png0 = c; }})()""")
    await pg.evaluate("(async z => { await zcSet(_T.A, z); histFlush(); })", {**base, 're': {B: 'hit'}})
    await pg.evaluate("""(() => { const e = sxEvents().find(e => e.k === 'hit'), t = e.t + 0.05, s = 0.4, c = window._png0, x = c.getContext('2d'), b = _frame(t); zcDrawAt(b, t); x.drawImage(b.canvas, 3 * Math.round(W * s), 0, Math.round(W * s), Math.round(H * s)); window._png = c.toDataURL(); })()""")
    open('vl_b5_%s.png' % tag.replace(':', 'x'), 'wb').write(base64.b64decode((await pg.evaluate("window._png")).split(',')[1]))
    # ---- next scene: frame 3 starts a scene → no leaves from the break (frame 1–2) on it
    await pg.evaluate("(async z => { await zcSet(_T.A, z); histFlush(); })", {**base, 're': {B: 'dodge'}})
    sc = await pg.evaluate(f"""(() => {{ ppQ(S.frames[1], _T.B).gh = 0; S.frames[1].ver++; const br = sxEvents().find(e => e.k === 'break'), T = frameStartTimes(); const k = T.findIndex(x => x > br.t + 0.2);
      if (k < 0 || k >= S.frames.length || T[k] > br.t + 2) return {{ skip: true }}; const t = T[k] + 0.05, before = _both(t).n; S.frames[k].scene = 'Cảnh 2'; SX_MEMO = null; const after = _both(t).n, prev = _both(T[k] - 0.05).n; delete S.frames[k].scene; SX_MEMO = null; return {{ k, before, after, prev }}; }})()""")
    print(tag, 'next scene', sc)
    if not sc.get('skip') and (not sc['before'] or sc['after'] or not sc['prev']): errs.append('%s: leaves stop at the scene cut: %s' % (tag, sc))
    # ---- ⏱ cost on / off
    cost = await pg.evaluate("sxCost(1)")
    print(tag, 'cost', cost)
    if not cost['frames'] or cost['on'] is None or cost['off'] is None: errs.append('%s: cost on / off: %s' % (tag, cost))
    return cost

async def ui(pg, errs):
    await pg.evaluate("menuRun('sxfx')"); await pg.wait_for_timeout(300)
    await pg.get_by_label('🪶 Chế độ nhẹ (ít hạt, máy yếu)').check()
    await pg.get_by_label('Đo thời gian vẽ khi bật và tắt').click(); await pg.wait_for_timeout(300)
    out = await pg.evaluate("[document.querySelector('#sxCostOut').textContent, localStorage.getItem('fs-sx'), SX.lite]")
    print('ui', out)
    if not out[0] or out[2] != 1 or '"lite":1' not in (out[1] or ''): errs.append('ui: dialog sets light mode and shows the cost: %s' % out)
    await pg.get_by_label('🪶 Chế độ nhẹ (ít hạt, máy yếu)').uncheck()
    await pg.click('.dlg .btns >> text=Xong')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for (w, h, tag) in [(1280, 720, '16:9'), (720, 1280, '9:16')]:
            pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
            await pg.goto('http://localhost:9816/index.html'); await pg.wait_for_timeout(1000)
            await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
            await run(pg, w, h, errs, tag)
            if tag == '16:9': await ui(pg, errs)
            await pg.close()
        print('ERR', errs)
        await b.close()

asyncio.run(main())
