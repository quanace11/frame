import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, math
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9952'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🎯 Gắn theo + nhìn theo (attach.js): 2 code-drawn players A and B.
# - pick: 🎯 Gắn vào… then a tap on A's hand links B (a layer) to it; nothing jumps when linked
# - 📍 Đi theo: turning A's arm carries B's joint with the hand; 👀 Xoay hướng về: A's head turns toward B when B moves
# - 🔗 Gắn chặt: B turns with the hand; ⏸ per frame (held until the next keyframe), undo, save / reload, Thuộc tính rows
W = "(id => { const p=ppPart(id), M=ppMats(ppPoseFor(curFrame())); return mApply(M[id], p.px, p.py); })"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9952/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{ await addFrame(); await selectFrame(0); kitAdd({}); })()"); await pg.wait_for_timeout(400)
        await pg.evaluate("kitAdd({})"); await pg.wait_for_timeout(400)
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        ids = await pg.evaluate("""(()=>{ const R = ppRoots(); const A = R[R.length-1].id, B = R[0].id, of = (rid, role) => S.pp.parts.find(p => p.role===role && ppCharOf(p)===rid).id;
            return {A, B, armA: of(A,'armR'), foreA: of(A,'foreR'), headA: of(A,'head')}; })()""")
        # put B beside A, smaller
        await pg.evaluate("(ids => { for (const f of S.frames) { const q=ppQ(f, ids.B); q.dx=(q.dx||0)+260; q.sx=q.sy=0.5; } })", ids)
        b0 = await pg.evaluate(W, ids['B'])
        # --- pick through the app's own pointer path
        await pg.evaluate("(id => tgStartPick(id))", ids['B'])
        hand = await pg.evaluate("(id => { const p=ppPart(id), M=ppMats(ppPoseFor(curFrame())), t=ppTipOf(p); const a=mApply(M[id], p.px, p.py), e=mApply(M[id], t.x, t.y); return {x:(a.x+e.x*3)/4, y:(a.y+e.y*3)/4}; })", ids['foreA'])
        hit = await pg.evaluate("(pt => ppHit(pt, ppPoseFor(curFrame()), true).id)", hand)
        await pg.evaluate("(pt => { ppStart(pt, {id: 1, touch: false, t0: performance.now()}); })", hand); await pg.wait_for_timeout(600)
        tg = await pg.evaluate("(id => ppPart(id).tg)", ids['B'])
        print('linked to', tg and tg['id'], 'kind', tg and tg['k'], 'hit', hit)
        if not tg or tg['id'] != hit: errs.append('🎯 pick did not link B to the touched piece')
        b1 = await pg.evaluate(W, ids['B'])
        if math.hypot(b1['x']-b0['x'], b1['y']-b0['y']) > 0.5: errs.append('linking moved B: %s -> %s' % (b0, b1))
        if tg and tg['k'] != 'pos': errs.append('a layer should start with 📍 Đi theo: %s' % tg['k'])
        await pg.evaluate("(ids => tgLink(ppPart(ids.B), ids.foreA, 'pos'))", ids)
        # --- 📍 follow: turn A's upper arm 40° → B's joint moves exactly like the point of the hand it was linked at
        anchor = await pg.evaluate("(ids => { const p=ppPart(ids.B), M=ppMats(ppPoseFor(curFrame())); return mApply(mInv(M[ids.foreA]), ...Object.values(mApply(M[ids.B], p.px, p.py))); })", ids)
        await pg.evaluate("(ids => { ppQ(curFrame(), ids.armA).r = (ppQ(curFrame(), ids.armA).r||0) + 40; curFrame().ver++; requestRender(); })", ids)
        want = await pg.evaluate("((a) => { const M=ppMats(ppPoseFor(curFrame())); return mApply(M[a.id], a.x, a.y); })", {'id': ids['foreA'], 'x': anchor['x'], 'y': anchor['y']})
        b2 = await pg.evaluate(W, ids['B'])
        d = math.hypot(b2['x']-want['x'], b2['y']-want['y']); moved = math.hypot(b2['x']-b0['x'], b2['y']-b0['y'])
        print('follow: error', round(d, 3), 'moved', round(moved, 1))
        if d > 0.5 or moved < 10: errs.append('📍 B did not follow the hand: err %.2f moved %.1f' % (d, moved))
        await pg.wait_for_timeout(100); await pg.screenshot(path='gan_theo_di_theo.png')
        # --- the B layer's whole body moved with it (its pieces too)
        hb = await pg.evaluate("(ids => { const h=S.pp.parts.find(p=>p.role==='head'&&ppCharOf(p)===ids.B); const M=ppMats(ppPoseFor(curFrame())); return mApply(M[h.id], h.px, h.py); })", ids)
        # --- ⏸ off on frame 2 (held): B back at its own place there, still following on frame 1
        await pg.evaluate("selectFrame(1)"); await pg.wait_for_timeout(200)
        await pg.evaluate("(ids => { ppQ(curFrame(), ids.armA).r = 40; })", ids)
        on2 = await pg.evaluate(W, ids['B'])
        await pg.evaluate("(id => tgToggleFrame(ppPart(id)))", ids['B']); await pg.wait_for_timeout(200)
        off2 = await pg.evaluate(W, ids['B'])
        own = await pg.evaluate("(id => { const p=ppPart(id), q=ppQ(curFrame(), id); return {x: p.px + q.dx, y: p.py + (q.dy||0)}; })", ids['B'])
        print('frame 2 on', on2, 'off', off2, 'own', own)
        if math.hypot(off2['x']-own['x'], off2['y']-own['y']) > 1: errs.append('⏸ should put B back at its own place')
        if not await pg.evaluate("(id => !!curFrame().pp[id].tgo)", ids['B']): errs.append('⏸ not stored in the pose')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        if await pg.evaluate("(id => !!(curFrame().pp[id]||{}).tgo)", ids['B']): errs.append('undo did not turn following back on')
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(200)
        # --- 👀 aim: A's head looks at B; move B → the head turns toward it
        await pg.evaluate("(ids => { ppPart(ids.B).tg = null; tgLink(ppPart(ids.headA), ids.B, 'aim'); })", ids)
        ang = "(ids => { const h=ppPart(ids.headA), b=ppPart(ids.B), M=ppMats(ppPoseFor(curFrame())), t=h.tip||ppTipOf(h); const W=mApply(M[h.id],h.px,h.py), E=mApply(M[h.id],t.x,t.y), c=tgCenter(b), G=mApply(M[b.id],c.x,c.y); return [Math.atan2(E.y-W.y,E.x-W.x), Math.atan2(G.y-W.y,G.x-W.x)]; })"
        a0 = await pg.evaluate(ang, ids)
        await pg.evaluate("(ids => { const q=ppQ(curFrame(), ids.B); q.dy=(q.dy||0)-300; })", ids)
        a1 = await pg.evaluate(ang, ids)
        off0 = a0[0]-a0[1]; off1 = a1[0]-a1[1]
        print('aim offsets', round(off0, 4), round(off1, 4), 'turned', round(a1[0]-a0[0], 3))
        if abs(math.remainder(off1 - off0, 2*math.pi)) > 0.01 or abs(a1[0]-a0[0]) < 0.05: errs.append('👀 the head did not keep looking at B')
        await pg.evaluate("(ids => { const q=ppQ(curFrame(), ids.B); q.dy=(q.dy||0)+300; })", ids)
        # --- 🔗 both: B turns with the hand
        await pg.evaluate("(ids => { ppPart(ids.headA).tg = null; tgLink(ppPart(ids.B), ids.foreA, 'both'); })", ids)
        rot = "(ids => { const M=ppMats(ppPoseFor(curFrame())); return [Math.atan2(M[ids.B][1], M[ids.B][0]), Math.atan2(M[ids.foreA][1], M[ids.foreA][0])]; })"
        r0 = await pg.evaluate(rot, ids)
        await pg.evaluate("(ids => { ppQ(curFrame(), ids.armA).r += 30; })", ids)
        r1 = await pg.evaluate(rot, ids)
        print('both: B turned', round(r1[0]-r0[0], 3), 'hand turned', round(r1[1]-r0[1], 3))
        if abs(math.remainder((r1[0]-r0[0]) - (r1[1]-r0[1]), 2*math.pi)) > 0.01: errs.append('🔗 B should turn with the hand')
        # --- no cycles, no linking to itself
        await pg.evaluate("(ids => { tgStartPick(ids.foreA); })", ids)
        bp = await pg.evaluate(W, ids['B'])
        await pg.evaluate("(pt => ppStart(pt, {id: 1, touch: false, t0: performance.now()}))", bp); await pg.wait_for_timeout(200)
        if await pg.evaluate("(ids => !!ppPart(ids.foreA).tg)", ids): errs.append('a cycle (hand ↔ B) was allowed')
        # --- Thuộc tính rows of B
        await pg.evaluate("(ids => { ppDrag='box'; ppSel = ids.B; ppSyncBar(); sdOpen('props'); })", ids); await pg.wait_for_timeout(300)
        keys = await pg.evaluate("propsFor(sdSel()).flatMap(g => g.rows.map(r => r.k)).join()")
        print('rows', keys)
        for k in ['tg', 'tgk', 'tgo', 'tgx']:
            if k not in keys.split(','): errs.append('Thuộc tính row missing: ' + k)
        await pg.screenshot(path='gan_theo_bang.png')
        # --- save / reload keeps the link
        await pg.evaluate("(async()=>{ await saveNow(); await openProject(curProjId); })()"); await pg.wait_for_timeout(1500)
        r = await pg.evaluate("(ids => ppPart(ids.B) && ppPart(ids.B).tg && ppPart(ids.B).tg.k)", ids)
        print('after reload', r)
        if r != 'both': errs.append('save/load lost the link: %s' % r)
        # --- ✕ remove + undo
        await pg.evaluate("(ids => tgRemove(ppPart(ids.B)))", ids); await pg.wait_for_timeout(700)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        if not await pg.evaluate("(ids => !!ppPart(ids.B).tg)", ids): errs.append('undo did not bring the link back')
        print('ERR', errs); await b.close()
asyncio.run(main())
