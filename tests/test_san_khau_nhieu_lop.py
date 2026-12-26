import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, re, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9811'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 2.5D · PR 1C "Nhiều lớp" (docs/2.5d.md): 🏟 Sân khấu with several characters (stage.js stgOrder / stgShadow).
# Same pan scene as tests/test_do_truot_san.py (SETUP read from that file), stage on for both players.
#  - far → near: B walks in front of A (feet lower on screen) → B is drawn over A where they overlap (pixels), and
#    ppHit picks B there; equal depth keeps the order the user set (z); the parts inside each character keep their
#    order; the bamboo (not on the floor) stays on top; stage off = the old order
#  - 🌑 shadow: an ellipse on the floor under the feet, narrower + fainter when jumping (H), off with the checkbox
#  - texts are pinned to the screen: they do not move while the camera pans
src = open(os.path.join(HERE, 'test_do_truot_san.py'), encoding='utf-8').read()
SETUP = re.search(r'SETUP = r"""(.*?)"""', src, re.S).group(1)

COMMON = r"""(() => {
  window._f = () => curFrame();
  window._roots = () => { const M = ppMats(ppPoseFor(_f())), o = stgOrder(ldOrder([...S.pp.parts].sort((a, b) => a.z - b.z), M), M), r = []; o.forEach(p => { const k = ppCharOf(p) || p.id; if (r[r.length - 1] !== k) r.push(k); }); return r; };
  window._partsOf = rid => { const M = ppMats(ppPoseFor(_f())); return stgOrder(ldOrder([...S.pp.parts].sort((a, b) => a.z - b.z), M), M).filter(p => (ppCharOf(p) || p.id) === rid).map(p => p.id); };
  window._img = only => { const c = makeCanvas(W, H), x = c.getContext('2d'); const f = _f(); ppOnlyRoot = only || null; try { drawPuppet(x, ppPoseFor0(f), f.lip); } finally { ppOnlyRoot = null; } return x.getImageData(0, 0, W, H).data; };
  window._feet = (rid, f = _f()) => { const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P); return stgFoot(rid, M, P); };
  window._moveFoot = (rid, x, y, f = _f()) => { const ft = _feet(rid, f), q = ppQ(f, rid); q.dx = (q.dx || 0) + x - ft.x; q.dy = (q.dy || 0) + y - ft.y; f.ver++; };
  return true;
})()"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9811/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        info = await pg.evaluate(SETUP); print('scene', info)
        await pg.evaluate(COMMON)
        ids = await pg.evaluate("_T")
        A, B, BAM = ids['A'], ids['B'], ids['bam']
        r0 = await pg.evaluate("_roots()"); print('order, stage off', r0)
        partsA0 = await pg.evaluate(f"_partsOf('{A}')")
        # B walks to the front, overlapping A, then the stage goes on (horizon of the floor, reference line = A's feet)
        await pg.evaluate(f"""(async () => {{ const a = _feet('{A}'); _moveFoot('{B}', a.x + 60, a.y + 40);
          await stgSet({{ hy: Math.round(H * 0.42), ry: Math.round(a.y), on: {{ '{A}': 1, '{B}': 1 }} }}); }})()""")
        r1 = await pg.evaluate("_roots()"); print('order, B nearer', r1)
        if r1.index(B) < r1.index(A): errs.append('B (nearer) should be drawn after A: %s' % r1)
        if r1[-1] != BAM or r0[-1] != BAM: errs.append('the bamboo (not on the floor) should stay on top: %s / %s' % (r0, r1))
        if r1.index(A) > r0.index(A) and r0.index(A) > r0.index(B): errs.append('A was already in front before: %s' % r0)
        pa1 = await pg.evaluate(f"_partsOf('{A}')")
        if pa1 != partsA0: errs.append('the parts inside A keep their order: %s vs %s' % (pa1, partsA0))
        # pixels: where both are drawn and differ, the picture is B's
        px = await pg.evaluate(f"""(() => {{ const all = _img(), a = _img('{A}'), b = _img('{B}'); let n = 0, ok = 0, pt = null;
          for (let i = 0; i < W * H; i += 3) {{ const k = i * 4; if (a[k + 3] < 250 || b[k + 3] < 250) continue; const dab = Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); if (dab < 60) continue;
            n++; const db = Math.abs(all[k] - b[k]) + Math.abs(all[k + 1] - b[k + 1]) + Math.abs(all[k + 2] - b[k + 2]); if (db < 12) {{ ok++; if (!pt) pt = {{ x: i % W, y: Math.floor(i / W) }}; }} }}
          const hit = pt && ppHit(pt, ppPoseFor(_f())); return {{ n, ok, hit: hit ? (ppCharOf(hit) || hit.id) : null }}; }})()""")
        print('overlap pixels', px)
        if px['n'] < 50 or px['ok'] < px['n'] * 0.98: errs.append('where A and B overlap the picture should be B: %s' % px)
        if px['hit'] != B: errs.append('ppHit should pick the nearer B at the overlap: %s' % px)
        # equal depth: the user's order (z) decides; then B goes back far → A in front again
        r2 = await pg.evaluate(f"""(() => {{ const a = _feet('{A}'); _moveFoot('{B}', a.x + 60, a.y); return _roots(); }})()""")
        zA, zB = await pg.evaluate(f"[ppPart('{A}').z, ppPart('{B}').z]")
        print('order, same depth', r2, 'z', zA, zB)
        if (r2.index(A) < r2.index(B)) != (zA < zB): errs.append('same depth should keep the user order (z): %s' % r2)
        r3 = await pg.evaluate(f"""(() => {{ const a = _feet('{A}'); _moveFoot('{B}', a.x + 60, a.y - 120); return _roots(); }})()""")
        if r3.index(B) > r3.index(A): errs.append('B far again should be drawn before A: %s' % r3)
        # 🌑 shadow under A: on the floor, smaller + fainter with H, off with sd: 0
        sd = await pg.evaluate(f"""(async () => {{ const f = _f(), only = '{A}';
          const measure = () => {{ const on = _img(only), st = f.lip.stg; f.lip.stg = {{ ...st, sd: 0 }}; const off = _img(only); f.lip.stg = st;
            let sum = 0, x0 = W, x1 = -1, y0 = H, y1 = -1; for (let i = 0; i < W * H; i++) {{ const d = on[i * 4 + 3] - off[i * 4 + 3]; if (d > 3) {{ sum += d; const x = i % W, y = Math.floor(i / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }} }}
            return {{ sum, w: x1 - x0, h: y1 - y0, cy: (y0 + y1) / 2 }}; }};
          const ft = _feet(only), g0 = measure(); ppQ(f, only).gh = 150; f.ver++; const g1 = measure(); delete f.pp[only].gh;
          const st = f.lip.stg; await stgSet({{ ...st, sd: 0 }}); const off = _img(only); let left = 0; await stgSet(st); const on2 = _img(only); for (let i = 3; i < off.length; i += 4) left += Math.abs(on2[i] - off[i]) > 3 ? 1 : 0;
          return {{ ft, g0, g1, offSaved: S.frames.every(g => g.lip.stg.sd == null), diffWhenOff: left }}; }})()""")
        print('shadow', sd)
        g0, g1 = sd['g0'], sd['g1']
        if g0['sum'] < 2000 or not (g0['w'] > 3 * g0['h'] > 0) or abs(g0['cy'] - sd['ft']['y']) > max(6, g0['h']): errs.append('a flat shadow should lie on the floor under the feet: %s' % sd)
        if not (g1['sum'] < g0['sum'] * 0.8 and g1['w'] < g0['w']): errs.append('jumping should make the shadow smaller and fainter: %s → %s' % (g0, g1))
        if abs(g1['cy'] - g0['cy']) > 3: errs.append('the shadow stays on the floor while jumping: %s → %s' % (g0['cy'], g1['cy']))
        if sd['diffWhenOff'] < 500: errs.append('turning the shadow off should remove it: %s' % sd)
        # 🌑 off for A only: A has no shadow, B keeps its own
        pp = await pg.evaluate(f"""(async () => {{ const f = _f(), st = f.lip.stg, sh = only => {{ const on = _img(only), s0 = f.lip.stg; f.lip.stg = {{ ...s0, sd: 0 }}; const off = _img(only); f.lip.stg = s0; let n = 0; for (let i = 3; i < on.length; i += 4) n += on[i] - off[i] > 3 ? 1 : 0; return n; }};
          await stgSet({{ ...st, ns: {{ '{A}': 1 }} }}); const r = {{ A: sh('{A}'), B: sh('{B}'), saved: S.frames.every(g => g.lip.stg.ns && g.lip.stg.ns['{A}']) }}; await stgSet(st); return r; }})()""")
        print('shadow per person', pp)
        if pp['A'] != 0 or pp['B'] < 100 or not pp['saved']: errs.append('🌑 off for one person only: %s' % pp)
        # two people swap places while the camera pans: B walks from far behind A to in front of A over the 3 s;
        # forwards and backwards give the same drawing order at every 1/24 s, it flips once, A's ankle stays on the floor
        sw = await pg.evaluate(f"""(async () => {{ const a = _feet('{A}', S.frames[0]);
          await ppSnapStep(() => {{ [[0, -120], [1, -20], [2, 40]].forEach(([k, dy]) => {{ const g = S.frames[k]; g.ppKey = true; _moveFoot('{B}', a.x + 60, a.y + dy, g); }}); }});
          const T = frameStartTimes(), n = S.frames.length, cx = document.createElement('canvas').getContext('2d'), pA = S.pp.parts.filter(p => /^shin/.test(p.role) && ppCharOf(p) === '{A}');
          const anchor = pA.map(p => {{ const P = ppPoseFor0(S.frames[0]), M = ppMats(P); return mApply(M[p.id], p.tip.x, p.tip.y); }});
          const at = t => {{ let i = 0; while (i < n - 1 && T[i + 1] <= t + 1e-9) i++; const tIn = t - T[i], lip = ppLipAt(i, tIn); let P = ppPoseAt(i, tIn, false); if (lip && lip.mv) P = ppApplyMv(P, lip.mv); stgTag(P, lip);
            const M = ppMats(P), o = stgOrder(ldOrder([...S.pp.parts].sort((x, y) => x.z - y.z), M), M), r = []; o.forEach(p => {{ const k = ppCharOf(p) || p.id; if (k !== r[r.length - 1]) r.push(k); }});
            const cam = camAt(i, tIn); cx.resetTransform(); camApply(cx, cam, 0, 0, 0); const D = cx.getTransform(), C = [D.a, D.b, D.c, D.d, D.e, D.f];
            const drift = Math.max(...pA.map((p, j) => {{ const w = mApply(M[p.id], p.tip.x, p.tip.y), u = mApply(C, w.x, w.y), v = mApply(C, anchor[j].x, anchor[j].y); return Math.hypot(u.x - v.x, u.y - v.y); }}));
            return {{ ab: r.indexOf('{B}') > r.indexOf('{A}') ? 1 : 0, drift }}; }};
          const fw = [], bw = []; for (let k = 0; k <= 72; k++) fw.push(at(k / 24)); for (let k = 72; k >= 0; k--) bw.unshift(at(k / 24));
          let flips = 0; for (let k = 1; k < fw.length; k++) if (fw[k].ab !== fw[k - 1].ab) flips++;
          return {{ same: fw.every((x, k) => x.ab === bw[k].ab && x.drift === bw[k].drift), flips, first: fw[0].ab, last: fw[72].ab, drift: Math.max(...fw.map(x => x.drift)) }}; }})()""")
        print('swap + scrub', sw)
        if not sw['same'] or sw['flips'] != 1 or sw['first'] != 0 or sw['last'] != 1: errs.append('B walking in front of A: one flip, same both ways: %s' % sw)
        if sw['drift'] > 2: errs.append("A's ankle should stay ≤ 2 px on the floor while the camera pans: %s" % sw)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        # stage off: the old order comes back
        await pg.evaluate("stgSet(null)"); await pg.wait_for_timeout(200)
        r4 = await pg.evaluate("_roots()")
        print('order, stage off again', r4)
        if r4 != r0: errs.append('stage off should give the old order: %s vs %s' % (r4, r0))
        # texts pinned to the screen during the 3 s pan
        tx = await pg.evaluate("""(async () => { const f = S.frames[0]; await stgSet({ hy: Math.round(H * 0.42), ry: Math.round(H * 0.9), on: { [_T.A]: 1, [_T.B]: 1 } });
          freePlayCache(); await buildPlayCache(null); const T = frameStartTimes();
          const box = (t, withText) => { let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t + 1e-9) i++; const g = S.frames[i], keep = g.texts; if (!withText) g.texts = []; else g.texts = [{ id: 'tx1', str: 'VÕ LÂM', x: W * 0.5, y: H * 0.15, size: 90, color: '#ffffff', style: 'outline' }];
            const c = makeCanvas(W, H), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); drawFrameFx(x, i, g.play, t, t - T[i], null, ppLiveOver(i, t - T[i], false)); g.texts = keep; return x.getImageData(0, 0, W, H).data; };
          const bb = t => { const a = box(t, true), b = box(t, false); let x0 = W, x1 = -1, y0 = H, y1 = -1; for (let i = 0; i < W * H; i++) { const k = i * 4; if (Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]) > 30) { const x = i % W, y = Math.floor(i / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } return [x0, y0, x1, y1]; };
          return { t0: bb(0), t3: bb(2.99) }; })()""")
        print('text box', tx)
        if tx['t0'][2] < 0 or max(abs(u - v) for u, v in zip(tx['t0'], tx['t3'])) > 2: errs.append('texts should stay pinned to the screen during the pan: %s' % tx)
        # picture for the PR: B in front of A, shadows
        shot = await pg.evaluate(f"""(() => {{ const a = _feet('{A}'); _moveFoot('{B}', a.x + 60, a.y + 40); const c = makeCanvas(W, H), x = c.getContext('2d'), f = _f(); drawFrameBase(x, f, bgOf(f), false); return c.toDataURL('image/png'); }})()""")
        open('san_khau_nhieu_lop.png', 'wb').write(base64.b64decode(shot.split(',', 1)[1]))
        # the dialog has the shadow checkbox
        await pg.evaluate("stgDialog(), 0"); await pg.wait_for_selector('[data-stgs]')
        boxes = await pg.eval_on_selector_all('[data-stgs]', 'es => es.map(e => e.checked)')
        if not boxes or not all(boxes): errs.append('🌑 shadow should be on by default for every person: %s' % boxes)
        await pg.click(f'[data-stgs="{B}"]'); await pg.click('.dlg .btns >> text=✓ Dùng cho cảnh này'); await pg.wait_for_timeout(400)
        ns = await pg.evaluate("(curFrame().lip.stg.ns) || null")
        if ns != {B: 1}: errs.append('unticking 🌑 for B in the dialog should turn off only B: %s' % ns)
        await b.close()
        print('ERR', errs)

asyncio.run(main())
