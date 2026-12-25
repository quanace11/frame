import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, math
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9823'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# ⚔ Vệt gậy và kiếm (weapon-trail.js, Frame VL A5)
# - 2 ends picked on the weapon (default = the real tip of the picture ≤ 2 px), colour, length, opacity, off
# - a staff spinning around a FIXED centre still leaves a trail; the head of the trail is ≤ 2 px from the tip, older
#   samples lie on the circle the tip draws (the sweep follows the weapon ends, not the layer centre)
# - a scene cut, a change of hand (🥢 tgh), a hidden frame stop the trail: it never reaches across them
# - scrubbing forward / backward / smooth play give the same samples; undo removes the trail; it is saved
SAMP = """(([rid, T]) => { WT_MEMO.clear(); const fst = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T >= fst[i + 1] - 1e-9) i++;
  const tIn = T - fst[i], f = S.frames[i]; let P = ppPoseAt(i, tIn, false) || {}; const lp = ppLipAt(i, tIn); if (lp && lp.mv) P = ppApplyMv(P, lp.mv);
  if (f.lip && f.lip.off) P = ppApplyOff(P, f.lip.off); P = stgTag(P === f.pp ? { ...P } : P, f.lip); const M = ppMats(P);
  const s = wtSamples(ppPart(rid), T, M, P, i); return s ? s.map(q => ({ a: q.a, b: q.b, t: q.t })) : null; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9823/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("kitAdd({})"); await pg.wait_for_timeout(300)
        await pg.evaluate("void assetToLayer('prop', 'staff')"); await pg.wait_for_timeout(600)
        for _ in range(2):
            if await pg.locator('.ov').count(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
        ids = await pg.evaluate("""(()=>{ const ch = ppRoots().find(r => !r.prop), st = ppRoots().find(r => r.prop && r.prop.k === 'staff'); const of = role => S.pp.parts.find(p => p.role === role && ppCharOf(p) === ch.id).id;
            return { ch: ch.id, st: st.id, foreR: of('foreR'), foreL: of('foreL') }; })()""")
        # 12 frames of 1/12 s: the free staff spins 30° a frame around its own pivot (a fixed centre)
        await pg.evaluate("""(async ids => { const f0 = S.frames[0]; const add = []; for (let k = 1; k < 12; k++) add.push(frameCopyOf(f0, false)); await insertFrames(1, add);
            S.frames.forEach((f, k) => { f.dur = 83; const q = ppQ(f, ids.st); q.r = (q.r || 0) + 30 * k; ppLayerSetKey(f, ids.st, true); }); histFlush(); })""", ids)
        # default ends: the tip end is the real far end of the picture (full-resolution search)
        g = await pg.evaluate("""(rid => { const p = ppPart(rid), o = wtGuess(p), m = prOf(p), w = p.c.width, h = p.c.height, ax = (m.a ?? -90) * DEG, ux = Math.cos(ax), uy = Math.sin(ax);
            const gx = m.g.x * w, gy = m.g.y * h, d = p.c.getContext('2d').getImageData(0, 0, w, h).data; let best = -1e9, tip = null;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (d[(y * w + x) * 4 + 3] < 40) continue; const s = (x - gx) * ux + (y - gy) * uy; if (s > best) { best = s; tip = { x, y }; } }
            const gb = { x: o.b[0] * w, y: o.b[1] * h }; return { o, off: Math.hypot(gb.x - tip.x, gb.y - tip.y), along: best - ((gb.x - gx) * ux + (gb.y - gy) * uy) }; })""", ids['st'])
        print('default tip vs real far end px', round(g['off'], 2), 'along axis', round(g['along'], 2))
        if g['along'] > 2: errs.append('default tip should be ≤ 2 px from the far end of the weapon (%.2f)' % g['along'])
        u0 = await pg.evaluate("(histFlush(), undoStack.length)"); await pg.wait_for_timeout(300)
        await pg.evaluate("(([rid, o]) => { wtSet(ppPart(rid), { ...o, c: '#ff00ff', L: 0.16, o: 0.8, on: 1 }); })", [ids['st'], g['o']])
        await pg.wait_for_timeout(600); u1 = await pg.evaluate("(histFlush(), undoStack.length)")
        if u1 - u0 != 1: errs.append('setting the trail should be 1 undo step (%d)' % (u1 - u0))
        # ---- spinning around a fixed centre: trail head on the tip, older samples on the tip's circle
        T = await pg.evaluate("frameStartTimes()")
        t6 = T[6]
        s = await pg.evaluate(SAMP, [ids['st'], t6])
        tip = await pg.evaluate("""(([rid, i]) => { const p = ppPart(rid), M = ppMats(ppPoseFor(S.frames[i])), L = wtLocal(p, p.wt.b), c = mApply(M[rid], p.px, p.py); return { tip: mApply(M[rid], L.x, L.y), c }; })""", [ids['st'], 6])
        head = math.hypot(s[0]['b']['x'] - tip['tip']['x'], s[0]['b']['y'] - tip['tip']['y'])
        R = math.hypot(tip['tip']['x'] - tip['c']['x'], tip['tip']['y'] - tip['c']['y'])
        rad = max(abs(math.hypot(q['b']['x'] - tip['c']['x'], q['b']['y'] - tip['c']['y']) - R) for q in s)
        sweep = math.hypot(s[-1]['b']['x'] - s[0]['b']['x'], s[-1]['b']['y'] - s[0]['b']['y'])
        cmove = 0
        print('samples', len(s), 'head↔tip px', round(head, 3), 'radius', round(R, 1), 'off-circle max px', round(rad, 2), 'sweep px', round(sweep, 1))
        if len(s) < 6: errs.append('a spinning staff should leave a trail (%d samples)' % len(s))
        if head > 2: errs.append('trail head must be ≤ 2 px from the tip (%.2f)' % head)
        if rad > 2.5: errs.append('a spin around a fixed centre: trail samples should lie on the tip circle (%.2f)' % rad)
        if sweep < R * 0.3: errs.append('the trail should sweep along the arc (%.1f px)' % sweep)
        # pixels: the trail colour shows behind the staff on the frame, and nothing with the trail off
        px = await pg.evaluate("""(async ([rid, i]) => { selectFrame(i); const cnt = () => { const c = makeCanvas(), cx = c.getContext('2d'); drawPuppet(cx, S.frames[i].pp, S.frames[i].lip); const d = cx.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 20 && d[k] > 150 && d[k + 1] < 90 && d[k + 2] > 150) n++; return n; };
            const p = ppPart(rid), on = cnt(), o = p.wt; p.wt = { ...o, on: 0 }; const off = cnt(); p.wt = { ...o, o: 0.25 }; const faint = (() => { const c = makeCanvas(), cx = c.getContext('2d'); drawPuppet(cx, S.frames[i].pp, S.frames[i].lip); const d = cx.getImageData(0, 0, c.width, c.height).data; let a = 0, n = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 5 && d[k] > 150 && d[k + 1] < 90 && d[k + 2] > 150) { a += d[k + 3]; n++; } return n ? a / n : 0; })();
            p.wt = { ...o, L: 0.3 }; WT_MEMO.clear(); const T = frameStartTimes()[i], Mx = ppMats(ppPoseFor0(S.frames[i])), long = wtSamples(p, T, Mx, ppPoseFor0(S.frames[i]), i).length; p.wt = o; WT_MEMO.clear(); const short = wtSamples(p, T, Mx, ppPoseFor0(S.frames[i]), i).length;
            const full = (() => { const c = makeCanvas(), cx = c.getContext('2d'); drawPuppet(cx, S.frames[i].pp, S.frames[i].lip); const d = cx.getImageData(0, 0, c.width, c.height).data; let a = 0, n = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 5 && d[k] > 150 && d[k + 1] < 90 && d[k + 2] > 150) { a += d[k + 3]; n++; } return n ? a / n : 0; })();
            return { on, off, faint, full, long, short }; })""", [ids['st'], 6])
        print('trail pixels on/off', px['on'], px['off'], 'alpha faint/full', round(px['faint']), round(px['full']), 'samples long/short', px['long'], px['short'])
        if px['on'] < 300 or px['off'] > 10: errs.append('trail pixels: on %d, off %d' % (px['on'], px['off']))
        if not px['faint'] < px['full'] - 20: errs.append('opacity should change the trail: %s' % px)
        if not px['long'] > px['short'] + 3: errs.append('length should change the trail: %s' % px)
        await pg.screenshot(path='vl_a5_spin.png')
        # ---- scrub forward / backward / smooth play give the same samples
        times = [T[k] + d for k in range(2, 10) for d in (0, 0.03)]
        fw = [await pg.evaluate(SAMP, [ids['st'], t]) for t in times]
        bw = [await pg.evaluate(SAMP, [ids['st'], t]) for t in reversed(times)][::-1]
        diff = max(abs(a['b'][k] - c['b'][k]) for x, y in zip(fw, bw) for a, c in zip(x, y) for k in 'xy')
        sm = await pg.evaluate("""(async ([rid, t]) => { const fst = frameStartTimes(); let i = 0; while (t >= fst[i + 1]) i++; const f = S.frames[i], c = makeCanvas(), cx = c.getContext('2d'); let got = null; const old = wtSamples;
            alClock = { i, t }; try { const P = ppPoseAt(i, t - fst[i], false); const pose = stgTag(P === f.pp ? { ...P } : P, f.lip); const M = ppMats(pose); WT_MEMO.clear(); got = wtSamples(ppPart(rid), t, M, pose, i); } finally { alClock = null; } return got.map(q => ({ b: q.b })); })""", [ids['st'], times[5]])
        dsm = max(abs(a['b'][k] - c['b'][k]) for a, c in zip(sm, fw[5]) for k in 'xy')
        print('scrub fw/bw max diff', diff, 'smooth-play vs scrub', round(dsm, 4))
        if diff > 1e-6 or len(fw) != len(bw): errs.append('scrubbing back and forth should give the same trail (%g)' % diff)
        if dsm > 1e-6: errs.append('smooth play / export should give the same trail as scrubbing (%g)' % dsm)
        # ---- scene cut at frame 6: the trail at its start does not reach into frame 5
        await pg.evaluate("S.frames[6].scene = 'Cảnh 2'")
        sc = await pg.evaluate(SAMP, [ids['st'], t6]); sc2 = await pg.evaluate(SAMP, [ids['st'], T[7]])
        print('scene cut: samples at cut', len(sc), 'one frame later', len(sc2), 'oldest t', round(min(q['t'] for q in sc2), 4), 'cut at', round(t6, 4))
        if len(sc) != 1: errs.append('at a scene cut the trail must not reach into the previous scene (%d samples)' % len(sc))
        if min(q['t'] for q in sc2) < t6 - 1e-9: errs.append('trail after a cut crosses the cut')
        await pg.evaluate("delete S.frames[6].scene")
        # ---- hidden at frame 3: the trail at frame 4 starts after it
        await pg.evaluate("(rid => { const f = S.frames[3]; f.lip = { ...(f.lip || {}), off: { ...((f.lip || {}).off || {}), [rid]: 1 } }; })", ids['st'])
        hd = await pg.evaluate(SAMP, [ids['st'], T[4]])
        print('hidden frame 3 → oldest sample at frame 4', round(min(q['t'] for q in hd), 4), 'frame 4 starts', round(T[4], 4))
        if min(q['t'] for q in hd) < T[4] - 1e-9: errs.append('trail must not reach across a frame where the weapon is hidden')
        await pg.evaluate("(rid => { const f = S.frames[3]; const o = { ...f.lip.off }; delete o[rid]; f.lip = { ...f.lip, off: o }; })", ids['st'])
        # ---- change of hand: held in the right hand, then the left from frame 8 (🥢 tgh); the trail at 8 does not reach 7
        await pg.evaluate("""(ids => { const p = ppPart(ids.st); S.frames.forEach((f, k) => { const q = ppQ(f, ids.st); q.tgh = { id: k < 8 ? ids.foreR : ids.foreL, rel: [1, 0, 0, 1, 0, 0] }; }); })""", ids)
        hh = await pg.evaluate(SAMP, [ids['st'], T[8]]); h9 = await pg.evaluate(SAMP, [ids['st'], T[9]]); h7 = await pg.evaluate(SAMP, [ids['st'], T[7]])
        print('hand change: samples at 8', len(hh), 'at 9', len(h9), 'at 7 (same hand)', len(h7))
        if len(hh) != 1: errs.append('a change of hand must cut the trail (%d samples at the hand-over)' % len(hh))
        if min(q['t'] for q in h9) < T[8] - 1e-9: errs.append('trail after a hand-over crosses it')
        if len(h7) < 4: errs.append('held in one hand the trail should still show (%d)' % len(h7))
        # tip of a held weapon: head still on the tip
        ht = await pg.evaluate("""(([rid, i]) => { const p = ppPart(rid), M = ppMats(ppPoseFor0(S.frames[i])), L = wtLocal(p, p.wt.b); return mApply(M[rid], L.x, L.y); })""", [ids['st'], 7])
        dh = math.hypot(h7[0]['b']['x'] - ht['x'], h7[0]['b']['y'] - ht['y'])
        print('held: head↔tip px', round(dh, 3))
        if dh > 2: errs.append('held weapon: trail head ≤ 2 px from the tip (%.2f)' % dh)
        await pg.evaluate("(ids => S.frames.forEach(f => { delete ppQ(f, ids.st).tgh; }))", ids)
        # ---- save + undo
        sv = await pg.evaluate("(rid => !!ppPartMeta(ppPart(rid)).wt)", ids['st'])
        if not sv: errs.append('p.wt must be saved (ppPartMeta)')
        await pg.evaluate("histFlush()"); un = await pg.evaluate("(async rid => { undo(); await new Promise(r => setTimeout(r, 200)); const a = !!ppPart(rid).wt; redo(); await new Promise(r => setTimeout(r, 200)); return [a, !!(ppPart(rid).wt && ppPart(rid).wt.on)]; })", ids['st'])
        print('undo/redo wt', un)
        if un != [False, True]: errs.append('undo / redo of the trail: %s' % un)
        # ---- dialog + Thuộc tính row
        await pg.evaluate("(rid => { void wtDialog(rid); })", ids['st']); await pg.wait_for_timeout(300)
        dl = await pg.evaluate("!!document.querySelector('#wtCv') && !!document.querySelector('#wtL')")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        row = await pg.evaluate("(rid => wtRows({ p: ppPart(rid) }).map(r => r.k))", ids['st'])
        print('dialog', dl, 'row', row)
        if not dl: errs.append('⚔ dialog should open with the picker + length')
        if row != ['wt']: errs.append('Thuộc tính row wt missing: %s' % row)
        await b.close()
        print('ERR', errs[:6])
asyncio.run(main())
