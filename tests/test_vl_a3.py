import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, math
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9822'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🕊 Khinh công + 🥢 đạo cụ theo mốc (qinggong.js, Frame VL A3)
# - jump to a chosen landing point: the foot lands ≤ 2 px from it, a shadow on the floor while in the air, one 🦶 dust event
#   exactly at the landing frame; works with no staff at all; 1 undo step
# - staff: 🎒 on the back → ✋ draw into the right hand → 🕊 jump holding it → 🔁 swap to the left hand → 🎒 stow;
#   exactly one staff layer all along, it never jumps at the hand-over, it sits in the right hand (not the other one)
# - scrubbing across the marks twice gives the same picture; undo/redo of the 4 steps neither loses nor doubles the staff
POS = """(([rid, i]) => { const f = S.frames[i], P = ppPoseFor(f), M = ppMats(P), p = ppPart(rid);
  const m = p.prop ? p.prop.g : {x: 0.5, y: 0.5}, g = mApply(M[rid], p.ox + m.x * p.c.width, p.oy + m.y * p.c.height), c = mApply(M[rid], p.ox + p.c.width / 2, p.oy + p.c.height / 2);
  return { g, c }; })"""
TIP = """(([pid, i]) => { const f = S.frames[i], M = ppMats(ppPoseFor(f)), h = ppPart(pid), t = h.tip || ppTipOf(h); return mApply(M[pid], t.x, t.y); })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9822/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("kitAdd({})"); await pg.wait_for_timeout(300)
        ids = await pg.evaluate("""(()=>{ const ch = ppRoots()[0]; const of = role => S.pp.parts.find(p => p.role === role && ppCharOf(p) === ch.id).id;
            return { ch: ch.id, foreR: of('foreR'), foreL: of('foreL'), torso: of('torso') }; })()""")
        # ---- 🕊 jump with no staff, no stage yet
        await pg.evaluate("histFlush()")
        o = await pg.evaluate("""(async ids => { selectFrame(0); const f0 = kcFoot(curFrame(), ids.ch), to = { x: f0.x + W * 0.22, y: f0.y + H * 0.03 }, u0 = undoStack.length;
            const r = await kcJump(ids.ch, { x: to.x, y: to.y, h: 0.4, n: 6 }); histFlush();
            return { to, f0, n: S.frames.length, land: S.frames.indexOf(r.land), du: undoStack.length - u0, stage: !!stgOf(S.frames[0]) }; })""", ids)
        print('jump', o)
        if not o['stage']: errs.append('the jump should switch the stage on for the scene')
        if o['du'] != 1: errs.append('🕊 jump should be 1 undo step (%d)' % o['du'])
        if o['land'] != 2 + 6 + 1 or o['n'] != 1 + 2 + 6 + 1 + 2: errs.append('frames: crouch 2 + air 6 + land + rise 2: %s' % o)
        LAND = o['land']
        g = await pg.evaluate("""(([rid, i, to]) => { const out = []; for (let k = 0; k < S.frames.length; k++) { const M = ppMats(ppPoseFor(S.frames[k])), d = STG_ON.get(M), e = d && d.get(rid); out.push(e ? { x: e.x, y: e.y, h: e.h, s: e.s } : null); } return out; })""", [ids['ch'], LAND, o['to']])
        print('feet', [(round(e['x']), round(e['y']), round(e['h'], 1)) if e else None for e in g])
        e = g[LAND]; d = math.hypot(e['x'] - o['to']['x'], e['y'] - o['to']['y']) if e else 999
        print('landing error', round(d, 2), 'px')
        if d > 2: errs.append('landing must be ≤ 2 px from the target (%.2f)' % d)
        if e and e['h'] > 0.01: errs.append('on the floor at the landing frame (h=%s)' % e['h'])
        if not all(g[k] and g[k]['h'] > 2 for k in range(3, 3 + 6)): errs.append('every air frame is off the floor')
        top = max(g[k]['h'] for k in range(3, 9))
        if top < 20: errs.append('jump too low (%.1f)' % top)
        # shadow drawn on the floor under the feet while in the air
        sh = await pg.evaluate("""(([rid, i]) => { const f = S.frames[i], P = ppPoseFor(f), M = ppMats(P), c = makeCanvas(), cx = c.getContext('2d'); stgShadow(cx, rid, M, P, f.lip);
            const e = STG_ON.get(M).get(rid), d = cx.getImageData(Math.round(e.x) - 3, Math.round(e.y) - 3, 6, 6).data; let a = 0; for (let k = 3; k < d.length; k += 4) a = Math.max(a, d[k]); return a; })""", [ids['ch'], 5])
        print('shadow alpha under the feet (air frame)', sh)
        if sh < 10: errs.append('no shadow on the floor during the jump')
        land = await pg.evaluate("""(rid => { const ev = sxEvents().filter(e => e.k === 'land' && e.id === rid); return { ev: ev.map(e => e.t), T: frameStartTimes() }; })""", ids['ch'])
        print('land events', land['ev'], 'landing frame starts at', land['T'][LAND])
        if len(land['ev']) != 1 or abs(land['ev'][0] - land['T'][LAND]) > 1e-6: errs.append('one 🦶 dust event exactly at the landing frame: %s' % land['ev'])
        await pg.evaluate("i => selectFrame(i)", 6); await pg.wait_for_timeout(150); await pg.screenshot(path='vl_a3_jump.png')
        # ---- 🥢 staff
        await pg.evaluate("selectFrame(S.frames.length - 1)")
        await pg.evaluate("void assetToLayer('prop', 'staff')"); await pg.wait_for_timeout(600)
        for _ in range(2):
            if await pg.locator('.ov').count(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
        await pg.evaluate("S.frames.forEach(f => { if (f.lip && f.lip.off) { const o = { ...f.lip.off }; for (const k in o) delete o[k]; f.lip = { ...f.lip, off: o }; } })")
        ids['st'] = await pg.evaluate("ppRoots().find(r => r.prop && r.prop.k === 'staff').id")
        n0 = await pg.evaluate("S.frames.length"); last = n0 - 1
        u0 = await pg.evaluate("(histFlush(), undoStack.length)")
        await pg.evaluate("(ids => kcBack(ids.st, ids.ch))", ids); await pg.wait_for_timeout(200)
        hb = await pg.evaluate("(([rid, i]) => kcHolder(S.frames[i], rid))", [ids['st'], last])
        tc = await pg.evaluate("""(([tid, i]) => { const M = ppMats(ppPoseFor(S.frames[i])), t = ppPart(tid), c = tgCenter(t); return mApply(M[tid], c.x, c.y); })""", [ids['torso'], last])
        s0 = await pg.evaluate(POS, [ids['st'], last])
        print('back holder', hb and hb.get('id') == ids['torso'], hb and hb.get('bk'), 'staff centre ↔ torso', round(math.hypot(s0['c']['x'] - tc['x'], s0['c']['y'] - tc['y']), 1))
        if not hb or hb.get('id') != ids['torso'] or not hb.get('bk'): errs.append('🎒 the staff should be held by the torso, on the back: %s' % hb)
        if math.hypot(s0['c']['x'] - tc['x'], s0['c']['y'] - tc['y']) > 3: errs.append('🎒 staff not centred on the back')
        order = await pg.evaluate("""(([st, ch]) => { const f = curFrame(), P = ppPoseFor(f), M = ppMats(P); const o = kcBackOrder(stgOrder(ldOrder([...S.pp.parts].sort((a, b) => a.z - b.z), M), M), P); const k = p => ppCharOf(p) || p.id;
            return [o.findIndex(p => k(p) === st), o.findIndex(p => k(p) === ch)]; })""", [ids['st'], ids['ch']])
        if not (order[0] < order[1]): errs.append('🎒 a staff on the back draws behind its wearer: %s' % order)
        # ✋ draw into the right hand
        r = await pg.evaluate("(async ids => { selectFrame(S.frames.length - 1); const r = await kcPass(ids.st, 'draw', ids.foreR); return { grab: r.grab, n: S.frames.length }; })", ids)
        grab = r['grab']; end = grab + 4
        print('draw', r)
        a = await pg.evaluate(POS, [ids['st'], grab - 1]); bb = await pg.evaluate(POS, [ids['st'], grab])
        jump = math.hypot(a['c']['x'] - bb['c']['x'], a['c']['y'] - bb['c']['y'])
        print('staff move at the hand-over', round(jump, 2))
        if jump > 1: errs.append('✋ the staff jumps when the hand takes it (%.2f px)' % jump)
        tR = await pg.evaluate(TIP, [ids['foreR'], end]); tL = await pg.evaluate(TIP, [ids['foreL'], end]); sg = await pg.evaluate(POS, [ids['st'], end])
        dR = math.hypot(sg['g']['x'] - tR['x'], sg['g']['y'] - tR['y']); dL = math.hypot(sg['g']['x'] - tL['x'], sg['g']['y'] - tL['y'])
        print('after draw: grip ↔ right hand', round(dR, 1), 'left hand', round(dL, 1))
        if dR > 15: errs.append('✋ the staff should sit in the right hand (%.1f)' % dR)
        if dL < dR + 5: errs.append('✋ the staff is not in the RIGHT hand')
        # 🕊 jump holding it: the staff follows the hand in the air (stage projection carried along)
        o2 = await pg.evaluate("""(async ids => { selectFrame(S.frames.length - 1); const f0 = kcFoot(curFrame(), ids.ch); const r = await kcJump(ids.ch, { x: f0.x - W * 0.18, y: f0.y + H * 0.04, h: 0.3, n: 5 }); return { i0: S.frames.indexOf(r.land) - 6, land: S.frames.indexOf(r.land) }; })""", ids)
        for k in (o2['i0'] + 1, o2['i0'] + 3, o2['land']):
            t = await pg.evaluate(TIP, [ids['foreR'], k]); sg = await pg.evaluate(POS, [ids['st'], k]); h = await pg.evaluate("(([rid, i]) => STG_ON.get(ppMats(ppPoseFor(S.frames[i]))).get(rid).h)", [ids['ch'], k])
            dd = math.hypot(sg['g']['x'] - t['x'], sg['g']['y'] - t['y']); print('jump holding, frame', k, 'h', round(h, 1), 'grip ↔ hand', round(dd, 1))
            if dd > 15: errs.append('frame %d: staff left the hand during the jump (%.1f)' % (k, dd))
        await pg.evaluate("i => selectFrame(i)", o2['i0'] + 3); await pg.wait_for_timeout(150); await pg.screenshot(path='vl_a3_jump_staff.png')
        # 🔁 swap to the left hand, then 🎒 stow
        r2 = await pg.evaluate("(async ids => { selectFrame(S.frames.length - 1); const r = await kcPass(ids.st, 'swap', ids.foreL); return r.grab; })", ids)
        a = await pg.evaluate(POS, [ids['st'], r2 - 1]); bb = await pg.evaluate(POS, [ids['st'], r2])
        if math.hypot(a['c']['x'] - bb['c']['x'], a['c']['y'] - bb['c']['y']) > 1: errs.append('🔁 staff jumps at the swap')
        e2 = r2 + 4; tL = await pg.evaluate(TIP, [ids['foreL'], e2]); sg = await pg.evaluate(POS, [ids['st'], e2])
        dL = math.hypot(sg['g']['x'] - tL['x'], sg['g']['y'] - tL['y']); print('after swap: grip ↔ left hand', round(dL, 1))
        if dL > 15: errs.append('🔁 the staff should be in the left hand (%.1f)' % dL)
        r3 = await pg.evaluate("(async ids => { selectFrame(S.frames.length - 1); const r = await kcPass(ids.st, 'stow', null); return r.grab; })", ids)
        # the hand carries the staff while it reaches back, so compare the same frame with the old holder vs the new one
        jj = await pg.evaluate("""(([rid, i]) => { const f = S.frames[i], P = ppPoseFor(f), p = ppPart(rid), c = M => mApply(M[rid], p.ox + p.c.width / 2, p.oy + p.c.height / 2);
            const a = c(ppMats(P)), Q = stgTag({ ...P, [rid]: { ...P[rid], tgh: S.frames[i - 1].pp[rid].tgh } }, f.lip), b = c(ppMats(Q)); return Math.hypot(a.x - b.x, a.y - b.y); })""", [ids['st'], r3])
        print('stow: hand → back switch moves the staff by', round(jj, 3))
        if jj > 1: errs.append('🎒 staff jumps when put back (%.2f)' % jj)
        nl = await pg.evaluate("S.frames.length - 1")
        hs = await pg.evaluate("(([rid, i]) => kcHolder(S.frames[i], rid))", [ids['st'], nl])
        if not hs or hs.get('id') != ids['torso'] or not hs.get('bk'): errs.append('🎒 stowed staff should be on the back: %s' % hs)
        cnt = await pg.evaluate("ppRoots().filter(r => r.prop && r.prop.k === 'staff').length")
        if cnt != 1: errs.append('exactly one staff layer (%d)' % cnt)
        du = await pg.evaluate("(histFlush(), undoStack.length) - %d" % u0)
        print('undo steps for back/draw/jump/swap/stow', du)
        if du != 5: errs.append('each staff action / jump = 1 undo step (%d)' % du)
        # ---- scrub across the marks twice (frames + smooth play in between) → same positions
        async def snap():
            return await pg.evaluate("""(rid => { const out = []; for (let i = 0; i < S.frames.length; i++) { selectFrame(i); const P = ppPoseFor(curFrame()), M = ppMats(P), p = ppPart(rid); const c = mApply(M[rid], p.ox, p.oy);
                const Q = stgTag(ppPoseAt(i, (S.frames[i].dur || 100) * 0.0005), S.frames[i].lip), Mq = ppMats(Q), cq = mApply(Mq[rid], p.ox, p.oy); out.push([c.x, c.y, cq.x, cq.y]); } return out; })""", ids['st'])
        A1 = await snap(); A2 = await snap()
        md = max(max(abs(x - y) for x, y in zip(u, v)) for u, v in zip(A1, A2))
        print('scrub twice, max diff', md)
        if md > 1e-6: errs.append('scrubbing twice gives a different staff position (%.3g)' % md)
        sm = max(math.hypot(A1[i][2] - A1[i][0], A1[i][3] - A1[i][1]) for i in range(len(A1)) if i + 1 < len(A1) and math.hypot(A1[i+1][0] - A1[i][0], A1[i+1][1] - A1[i][1]) < 0.5)
        print('smooth-play drift on still frames', round(sm, 2))
        if sm > 1: errs.append('smooth play moves a still staff (%.2f)' % sm)
        # 🌊 smooth play between two frames stays between them (no flick at a hand-over)
        bad = []
        for i in range(len(A1) - 1):
            a, m, c = (A1[i][0], A1[i][1]), (A1[i][2], A1[i][3]), (A1[i+1][0], A1[i+1][1])
            if math.dist(a, m) + math.dist(m, c) > 1.5 * math.dist(a, c) + 3: bad.append((i, round(math.dist(a, m), 1), round(math.dist(m, c), 1), round(math.dist(a, c), 1)))
        print('smooth play off the path', bad)
        if bad: errs.append('smooth play: the staff leaves the path between frames %s' % bad)
        # ---- undo all 5 → no holder on the original frames; redo → same as before, still one staff
        for _ in range(5): await pg.evaluate("undo()"); await pg.wait_for_timeout(60)
        st = await pg.evaluate("(rid => ({ n: S.frames.length, cnt: ppRoots().filter(r => r.prop && r.prop.k === 'staff').length, held: S.frames.some(f => f.pp && f.pp[rid] && f.pp[rid].tgh) }))", ids['st'])
        print('after undo', st)
        if st['n'] != n0 or st['cnt'] != 1 or st['held']: errs.append('undo should bring back the frames and an unheld single staff: %s' % st)
        for _ in range(5): await pg.evaluate("redo()"); await pg.wait_for_timeout(60)
        B1 = await snap()
        md = max(max(abs(x - y) for x, y in zip(u, v)) for u, v in zip(A1, B1)) if len(A1) == len(B1) else 999
        cnt = await pg.evaluate("ppRoots().filter(r => r.prop && r.prop.k === 'staff').length")
        print('after redo: max diff', md, 'staff layers', cnt)
        if md > 1e-6 or cnt != 1: errs.append('redo must give back the same single staff (%.3g, %d)' % (md, cnt))
        # ---- saved through the pose: reload the project keeps the holder
        hk = await pg.evaluate("(async rid => { while (saving) await new Promise(r => setTimeout(r, 100)); await saveProject(); const rec = await idbGet('project:' + curProjId); const s = JSON.stringify(rec); return s.includes('tgh'); })", ids['st'])
        if not hk: errs.append('q.tgh is not saved with the project')
        # ---- dialog + menu + find
        await pg.evaluate("void kcDialog()"); await pg.wait_for_timeout(300)
        if not await pg.locator('#kcPrev').count(): errs.append('🕊 dialog did not open')
        if not await pg.locator('[data-kca="draw"]').count(): errs.append('🕊 dialog has no ✋ draw buttons')
        await pg.screenshot(path='vl_a3_dialog.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        if not await pg.evaluate("!!document.querySelector('#kcBtn') && FEATURES.some(f => f.id === 'qinggong')"): errs.append('#kcBtn / find entry missing')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
