import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9825'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Frame VL E6 · "Nền tranh nhiều lớp" (docs/2.5d-chia-viec.md), stage-paint.js (+ cam-follow pair, emitter faces):
#  - pictures for sky, mountains, far forest, ground, trunks (collision) and foreground → one layer each, depth per slot
#  - 3 s pan, horizontal and vertical: nearer layers move more; fog + colour change the drawing only
#  - hidden trunks leave a clean background; a blast breaks the trunk on its line at the hit height, the stump stays,
#    the trunk on another depth line does not break
#  - camera follows the pair and keeps both heads in the frame through a jump; leaves do not cover faces while speaking
#  - one picture only = one flat layer, labelled "nền phẳng"
SETUP = r"""(async ([w, h]) => {
  await createProject(w, h, 'VL E6 nền tranh'); S.ppSmooth = true; S.showPP = true;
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
  const r0 = await bpInsert(window._BP()); histFlush(); window._R = r0;
  const st = stgOf(curFrame()); await stgSet({ ...st, on: { ...st.on, [A]: 1, [B]: 1 } }); histFlush();
  // one trunk behind B on the same depth line, the other trunks hidden
  const T = r0.trunks[0], T2 = r0.trunks[1];
  const feet = (rid, f) => { const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P); return stgFoot(rid, M, P); };
  for (const f of S.frames) { const ft = feet(T, f), q = ppQ(f, T); q.dx = (q.dx || 0) + W * 0.8 - ft.x; q.dy = (q.dy || 0) + ry - ft.y; f.ver++; }
  histFlush();
  // trunk 2: on the blast's x range but on another depth line (its own spot)
  for (const f of S.frames) { const ft = feet(T2, f), q = ppQ(f, T2); q.dx = (q.dx || 0) + W * 0.68 - ft.x; f.ver++; }
  histFlush();
  window._T = { A, B, T, T2 };
  return { A, B, T, T2 };
})"""

IMGS = r"""(() => {
  const mk = (w, h, fn) => { const c = makeCanvas(w, h), x = c.getContext('2d'); fn(x, w, h); return c; };
  window._BP = () => ({
    slots: {
      sky: mk(400, 200, (x, w, h) => { x.fillStyle = '#3a6ee8'; x.fillRect(0, 0, w, h); }),
      mtn: mk(400, 120, (x, w, h) => { x.fillStyle = '#7d7d7d'; x.beginPath(); x.moveTo(0, h); x.lineTo(w * 0.3, 10); x.lineTo(w * 0.6, h * 0.5); x.lineTo(w * 0.8, 20); x.lineTo(w, h); x.fill(); }),
      far: mk(400, 160, (x, w, h) => { x.fillStyle = '#5a8a5a'; for (let i = 0; i < 20; i++) x.fillRect(i * 20 + 4, h * 0.2, 6, h * 0.8); }),
      ground: mk(400, 100, (x, w, h) => { x.fillStyle = '#9a6a3a'; x.fillRect(0, 0, w, h); }),
      front: mk(400, 220, (x, w, h) => { x.fillStyle = '#103010'; x.fillRect(0, 0, 30, h); x.fillRect(w - 30, 0, 30, h); }) },
    trunks: [0, 1].map(() => mk(60, 400, (x) => { x.fillStyle = '#00a000'; x.fillRect(20, 0, 20, 400); x.fillStyle = 'rgba(0,160,0,.5)'; x.fillRect(0, 30, 60, 10); })),
  });
  window._flat = () => mk(300, 300, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#88aaff'); g.addColorStop(1, '#aa8855'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  return true;
})()"""
COMMON = r"""(() => {
  window._scr = (rid, t) => { const { i, tIn } = zcIdx(t), cam = camAt(i, tIn), r = ppPart(rid), M = ppMats(ppPoseFor0(S.frames[i])), Z = zdMat(cam, r.zd); let p = mApply(M[rid], r.px, r.py); if (Z) p = mApply(Z, p.x, p.y); const b = camBox(cam); return { x: (p.x - (b.cx - b.hw)) * b.z, y: (p.y - (b.cy - b.hh)) * b.z }; };
  window._only = (rid, f) => { f = f || curFrame(); const c = makeCanvas(W, H), x = c.getContext('2d'); ppOnlyRoot = rid; try { drawPuppet(x, f.pp, f.lip); } finally { ppOnlyRoot = null; } return x.getImageData(0, 0, W, H).data; };
  window._all = f => { f = f || curFrame(); const c = makeCanvas(W, H), x = c.getContext('2d'); drawPuppet(x, f.pp, f.lip); return x.getImageData(0, 0, W, H).data; };
  return true;
})()"""

async def run(pg, w, h, errs, tag):
    await pg.evaluate("localStorage.removeItem('fs-sx'); SX.on = 1; SX.lite = 0; SX.nf = 0;")
    await pg.evaluate(IMGS)
    await pg.evaluate(SETUP + "(%s)" % json.dumps([w, h])); await pg.evaluate(COMMON)
    T = await pg.evaluate("_T"); A, B, TR, TR2 = T['A'], T['B'], T['T'], T['T2']
    # ---- layers: one per slot + one per trunk image, depth set, collision box from the picture
    st = await pg.evaluate("""(() => { const L = _R.ids.map(id => ppPart(id)); return { n: L.length, slots: L.map(p => [p.bp && p.bp.slot, p.zd || 0, !!p.ob]), names: L.map(p => lyrName(p)),
      hb: _R.trunks.map(id => { const p = ppPart(id); return [p.ob.hb, p.c.width, p.c.height]; }), frontTop: ppPart(_R.ids[_R.ids.length - 1]).z === Math.max(...S.pp.parts.map(q => q.z)), meta: !!ppPartMeta(ppPart(_R.ids[0])).bp }; })()""")
    print(tag, 'layers', st)
    want = [['sky', 2, False], ['mtn', 2, False], ['far', 1, False], ['ground', 0, False], ['trunk', 0, True], ['trunk', 0, True], ['front', -2, False]]
    if st['n'] != 7 or st['slots'] != want or not st['frontTop'] or not st['meta']: errs.append('%s: 5 slot layers + 2 trunks, depth per slot, foreground on top, saved: %s' % (tag, st))
    for hb, cw, ch in st['hb']:
        # trunk picture 60×400 scaled to 1.25 H: the solid stem is the middle third
        if not (abs(hb[0] - cw / 3) <= 2 and abs(hb[2] - cw * 2 / 3) <= 2 and hb[1] <= 2 and hb[3] >= ch - 2): errs.append('%s: trunk collision box = the stem: %s (%d×%d)' % (tag, hb, cw, ch))
    # ---- 3 s pan, horizontal and vertical: near layers move more than far ones
    for axis in ('x', 'y'):
        await pg.evaluate("""(ax => { const f = S.frames[0], a = { z: 1.5, x: W / 2, y: H / 2 }, b = { ...a }; a[ax] = (ax === 'x' ? W : H) * 0.36; b[ax] = (ax === 'x' ? W : H) * 0.64; f.cam = { ...b, tr: 'smooth', d: 3, s: a, e: 'linear' }; S.frames.slice(1).forEach(g => { delete g.cam; }); })""", axis)
        mv = await pg.evaluate("(ax => _R.ids.map(id => { const a = _scr(id, 0), b = _scr(id, 2.99); return Math.abs(b[ax] - a[ax]); }))", axis)
        print(tag, 'pan', axis, 'layer moves (sky, mtn, far, ground, trunk, trunk, front)', [round(v, 1) for v in mv])
        if not (mv[6] > mv[3] > mv[2] > mv[0] > 0 and abs(mv[0] - mv[1]) < 1e-6 and abs(mv[3] - mv[4]) < 1e-6): errs.append('%s: pan %s: near moves more than far: %s' % (tag, axis, mv))
    await pg.evaluate("S.frames.forEach(f => { delete f.cam; })")
    # ---- 🌫 fog + 🎨 colour: drawn differently, the picture itself untouched, one undo step
    fg = await pg.evaluate("""(async () => { const id = _R.ids[1], p = ppPart(id), d0 = _only(id), c0 = p.c.getContext('2d').getImageData(0, 0, p.c.width, p.c.height).data.join(','); histFlush(); await new Promise(r => setTimeout(r, 300)); const n0 = undoStack.length;
      bpSet(p, { fog: 0.8 }); const d1 = _only(id); bpSet(p, { fog: 0, tc: '#ff0000', ta: 0.6 }); const d2 = _only(id); await new Promise(r => setTimeout(r, 600)); histFlush();
      let a = 0, b = 0; for (let k = 0; k < d0.length; k += 4) { if (d0[k + 3] > 200) { a += Math.abs(d1[k] - d0[k]); b += d2[k] - d0[k]; } }
      const same = p.c.getContext('2d').getImageData(0, 0, p.c.width, p.c.height).data.join(',') === c0; bpSet(p, { fog: 0.3, ta: 0 }); await new Promise(r => setTimeout(r, 600)); histFlush();
      return { fog: a, red: b, same, steps: undoStack.length - n0 }; })()""")
    print(tag, 'fog / colour', fg)
    if not (fg['fog'] > 0 and fg['red'] > 0 and fg['same'] and fg['steps'] >= 1): errs.append('%s: fog + colour change the drawing, not the picture, undoable: %s' % (tag, fg))
    # ---- hide the trunks: clean background where they stood
    hd = await pg.evaluate("""(() => { const d = _all(), green = (dd) => { let n = 0; for (let k = 0; k < dd.length; k += 4) if (dd[k] < 10 && dd[k + 1] > 140 && dd[k + 2] < 10) n++; return n; }, g0 = green(d);
      _R.trunks.forEach(id => { ppPart(id).lh = 1; }); const e = _all(); _R.trunks.forEach(id => { delete ppPart(id).lh; }); let holes = 0; for (let k = 3; k < e.length; k += 4) if (e[k] < 250) holes++; return { shown: g0, hidden: green(e), holes }; })()""")
    print(tag, 'hide trunks', hd)
    if not hd['shown'] or hd['hidden'] or hd['holes']: errs.append('%s: hidden trunks leave a clean, full background: %s' % (tag, hd))
    # ---- 💥 blast: the trunk on the line breaks at the hit point, its stump stays; off-depth trunk does not break
    f0 = await pg.evaluate("S.frames[0].id")
    base = {'id': 'zc1', 'at': f0, 'ms': 400, 'ch': 0.4, 'side': 'R', 'tg': None, 'dir': 1, 'sp': w * 1.2, 'r': w * 0.03, 'col': '#7fd8ff', 're': {B: 'dodge'}, 'pierce': False, 'v': 0.8, 'seed': 3}
    await pg.evaluate("(async z => { await zcSet(_T.A, z); histFlush(); })", base)
    bk = await pg.evaluate("""(() => { const p = ppPart(_T.T), q = ppPart(_T.T2), ev = zcEvents().find(e => e.kind === 'break'), o0 = bfObjects(S.frames[0], 0).find(o => o.id === _T.T), o1 = bfObjects(S.frames[2], 2.9).find(o => o.id === _T.T), bl = emBlasts()[0];
      const at = ev ? bl.pts.reduce((m, s) => Math.abs(s.t - ev.t) < Math.abs(m.t - ev.t) ? s : m) : null; return { brk: !!p.brk, other: !!q.brk, ev: ev ? { id: ev.targetId, y: ev.point.y, x: ev.point.x } : null, blast: at ? { x: at.x, y: at.y } : null, top0: o0 && o0.hb[1], top1: o1 && o1.hb[1], bot: o1 && o1.hb[3] }; })()""")
    print(tag, 'break', bk)
    if not bk['brk'] or bk['other'] or not bk['ev'] or bk['ev']['id'] != TR: errs.append('%s: the trunk on the line breaks, the off-depth one does not: %s' % (tag, bk))
    elif abs(bk['ev']['y'] - bk['blast']['y']) > w * 0.04: errs.append('%s: breaks at the hit height: %s' % (tag, bk))
    if bk['top1'] is None or not (bk['top1'] > bk['top0'] + 5 and bk['top1'] < bk['bot']): errs.append('%s: the stump stays: %s' % (tag, bk))
    await pg.evaluate("(async () => { await zcRemove(_T.A, 'zc1'); histFlush(); })()")
    # ---- 🙂 leaves do not cover faces while someone speaks
    L = await pg.evaluate("(async () => { const c = makeCanvas(40, 40), x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 40, 40); const p = await emAdd(c, { n: 80, sz: 2.5, z: 1, seed: 4, wind: 0 }); histFlush(); return p.id; })()")
    lf = await pg.evaluate(f"""(() => {{ const t = 1.2, F = emFaces(t), hit = ps => ps.filter(s => s.a > 0.05 && F.some(([x0, y0, x1, y1]) => s.x + s.r > x0 && s.x - s.r < x1 && s.y + s.r > y0 && s.y - s.r < y1)).length;
      const off = hit(emParts(ppPart('{L}'), t)), o = subAt; subAt = tt => (tt >= 1 && tt < 2 ? {{ words: [{{ t: 'x' }}], k: 0 }} : null);
      try {{ const on = hit(emParts(ppPart('{L}'), t)); ppPart('{L}').em.fc = 0; const fc0 = hit(emParts(ppPart('{L}'), t)); delete ppPart('{L}').em.fc; const late = hit(emParts(ppPart('{L}'), 2.5)); return {{ faces: F.length, off, on, fc0, late }}; }} finally {{ subAt = o; }} }})()""")
    print(tag, 'leaves vs faces (silent, speaking, option off)', lf)
    if lf['faces'] != 2 or not lf['off'] or lf['on'] or lf['fc0'] != lf['off']: errs.append('%s: no leaf over a face while speaking: %s' % (tag, lf))
    # ---- 🎥 camera follows the pair; a jump keeps the head in the frame
    jp = await pg.evaluate("""(async () => { await selectFrame(0); const ft = kcFoot(curFrame(), _T.A); const r = await kcJump(_T.A, { x: ft.x + W * 0.05, y: ft.y, h: 1.1, n: 8 }); histFlush();
      const id = 'pair:' + _T.A + ',' + _T.B, tg = cfTargets().some(t => t.id === id), idx = S.frames.map((_, i) => i);
      // without following: a fixed 1.6× shot on the pair at frame 1 loses the head at the top of the jump
      const c0 = cfPlan([0], id, 'mid', 1.6)[0], b0 = camBox(c0); let lost = 0; idx.forEach(i => cfHeads(S.frames[i], id).forEach(hh => { if (hh.y0 < b0.cy - b0.hh) lost++; }));
      await cfApply(idx, id, 'mid', 1.6); let out = 0, worst = 1e9, zmin = 9;
      idx.forEach(i => { const b = camBox(camAt(i, 0)); zmin = Math.min(zmin, b.z); cfHeads(S.frames[i], id).forEach(hh => { const m = Math.min(hh.y0 - (b.cy - b.hh), (b.cy + b.hh) - hh.y1, hh.x0 - (b.cx - b.hw), (b.cx + b.hw) - hh.x1); worst = Math.min(worst, m); if (m < 0) out++; }); });
      return { tg, n: S.frames.length, lost, out, worst, zmin }; })()""")
    print(tag, 'pair follow + jump', jp)
    if not jp['tg'] or jp['out'] or jp['zmin'] <= 1.0: errs.append('%s: pair follow keeps both heads in the frame through the jump: %s' % (tag, jp))
    if not jp['lost']: errs.append('%s: test setup: the jump should leave a fixed shot: %s' % (tag, jp))
    # filmstrip: pan start / end with depth, the break
    await pg.evaluate(f"ppPart('{L}').lh = 1")   # test leaves off for the picture
    await pg.evaluate("""(() => { const s = 0.4, cw = Math.round(W * s), ch = Math.round(H * s), c = makeCanvas(cw * 3, ch), x = c.getContext('2d');
      [0, 3, 6].forEach((i, k) => { const f = S.frames[Math.min(i, S.frames.length - 1)], b = makeCanvas(W, H), bx = b.getContext('2d'), cam = camAt(S.frames.indexOf(f), 0), bb = camBox(cam); bx.fillStyle = '#fff'; bx.fillRect(0, 0, W, H);
        bx.setTransform(bb.z, 0, 0, bb.z, -(bb.cx - bb.hw) * bb.z, -(bb.cy - bb.hh) * bb.z); zdCam = cam; try { drawPuppet(bx, f.pp, f.lip); } finally { zdCam = null; } x.drawImage(b, k * cw, 0, cw, ch); });
      window._png = c.toDataURL(); })()""")
    open('vl_e6_%s.png' % tag.replace(':', 'x'), 'wb').write(base64.b64decode((await pg.evaluate("window._png")).split(',')[1]))
    # ---- 🖼 one picture only: works, labelled as a flat background
    fl = await pg.evaluate("""(async () => { await createProject(W, H, 'VL E6 nền phẳng'); const r = await bpInsert({ flat: _flat() }); histFlush(); const p = ppPart(r.flat);
      S.tool = 'puppet'; ppSel = p.id; const rows = propsFor(sdSel()).flatMap(g => g.rows).filter(x => x.k === 'bp').map(x => typeof x.text === 'function' ? x.text() : x.text);
      const d = _all(); let holes = 0; for (let k = 3; k < d.length; k += 4) if (d[k] < 250) holes++;
      return { n: r.ids.length, name: lyrName(p), slot: p.bp.slot, zd: p.zd || 0, cw: p.c.width, ch: p.c.height, rows, holes }; })()""")
    print(tag, 'flat', fl)
    if fl['n'] != 1 or 'phẳng' not in fl['name'] or fl['slot'] != 'flat' or fl['zd'] or fl['cw'] != w or fl['ch'] != h or not fl['rows'] or 'phẳng' not in fl['rows'][0] or fl['holes']: errs.append('%s: one picture = flat background, labelled: %s' % (tag, fl))

async def ui(pg, errs):
    await pg.evaluate("menuRun('paintbg')"); await pg.wait_for_timeout(300)
    t = await pg.evaluate("document.querySelector('.dlg') ? document.querySelector('.dlg').textContent : ''")
    await pg.check('#bpFlat'); await pg.wait_for_timeout(100)
    vis = await pg.evaluate("[getComputedStyle(document.querySelector('#bpOne')).display, getComputedStyle(document.querySelector('#bpMulti')).display]")
    print('ui', t[:80], vis)
    if 'Trời' not in t or 'Tiền cảnh' not in t or vis != ['block', 'none']: errs.append('ui: import dialog with slots + flat option: %s %s' % (t[:120], vis))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    await pg.evaluate("(async () => { await bpInsert({ slots: { sky: 'auto', mtn: 'auto', far: 'auto', ground: 'auto', front: 'auto' }, nAuto: 2 }); histFlush(); })()"); await pg.wait_for_timeout(300)
    await pg.evaluate("void bpTune()"); await pg.wait_for_timeout(400)
    nb = await pg.evaluate("[document.querySelectorAll('[data-bpf]').length, bpLayers().length, document.querySelectorAll('.dlg').length, [...document.querySelectorAll('.dlg')].map(d => d.textContent.slice(0, 120))]")
    print('ui tune open', nb)
    await pg.evaluate("(() => { const L = bpLayers(), i = L.findIndex(p => p.bp.slot === 'mtn'), el = document.querySelector('[data-bpr=\"' + L[i].id + '\"] [data-bpf]'); el.value = '0.9'; el.dispatchEvent(new Event('input', { bubbles: true })); })()"); await pg.wait_for_timeout(100)
    await pg.click('.dlg .btns >> text=Xong'); await pg.wait_for_timeout(200)
    fog = await pg.evaluate("bpLayers().map(p => [p.bp.slot, p.bp.fog])")
    print('ui tune', fog)
    if not any(s == 'mtn' and abs(f - 0.9) < 1e-6 for s, f in fog): errs.append('ui: tune dialog sets the fog: %s' % fog)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        for (w, h, tag) in [(1280, 720, '16:9'), (720, 1280, '9:16')]:
            pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
            await pg.goto('http://localhost:9825/index.html'); await pg.wait_for_timeout(1000)
            await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
            await run(pg, w, h, errs, tag)
            if tag == '16:9': await ui(pg, errs)
            await pg.close()
        print('ERR', errs)
        await b.close()

asyncio.run(main())
