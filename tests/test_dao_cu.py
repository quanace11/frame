import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, math
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9914'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🗡 Đạo cụ + cầm / thả (props.js, Võ Lâm E1–E2)
# - every prop draws; a prop layer remembers its grip (p.prop), saved through ppPartMeta
# - 🤲 Cầm: the grip lands at the forearm tip on this frame and follows the hand on later frames; earlier frames do not follow
# - ✋ Buông: from this frame the prop stays where it was; ⬇ Thả rơi: it falls and lands on the ground; each is 1 undo step
# - Thuộc tính rows, Kho drop on a character = held, Menu → Chèn → Đạo cụ
GRIP = "(id => { const p=ppPart(id), M=ppMats(ppPoseFor(curFrame())); return mApply(M[id], p.ox + p.prop.g.x*p.c.width, p.oy + p.prop.g.y*p.c.height); })"
TIP = "(id => { const h=ppPart(id), M=ppMats(ppPoseFor(curFrame())), t=h.tip||ppTipOf(h); return mApply(M[id], t.x, t.y); })"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9914/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        n = await pg.evaluate("(() => { let n=0; for (const k of Object.keys(ASSET_CATS.prop.items)) { const c=assetRender('prop', k, 0.5, {...assetOpt, flip:false}); const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let a=0; for (let i=3;i<d.length;i+=4) if (d[i]>8) a++; if (a > 200) n++; } return [n, Object.keys(ASSET_CATS.prop.items).length]; })()")
        print('props drawn', n)
        if n[0] != n[1] or n[1] < 10: errs.append('some props are empty: %s' % n)
        # a character on 6 frames, then a sword layer (1 frame first, so no "where does it show" question)
        await pg.evaluate("kitAdd({})"); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{ await assetToLayer('prop', 'sword'); })()"); await pg.wait_for_timeout(500)
        ids = await pg.evaluate("""(()=>{ const R=ppRoots(), sw=R.find(r=>r.prop), ch=R.find(r=>!r.prop); const of=role=>S.pp.parts.find(p=>p.role===role&&ppCharOf(p)===ch.id).id;
            return {sw: sw.id, ch: ch.id, fore: of('foreR'), arm: of('armR')}; })()""")
        prop = await pg.evaluate("(id => ppPart(id).prop)", ids['sw'])
        print('prop', prop)
        if not prop or prop.get('k') != 'sword' or not (0 < prop['g']['y'] < 1): errs.append('sword layer has no grip: %s' % prop)
        if not await pg.evaluate("(id => !!ppPartMeta(ppPart(id)).prop)", ids['sw']): errs.append('prop not in ppPartMeta')
        for _ in range(5): await pg.evaluate("(async()=>{ await addFrame(); })()")
        await pg.evaluate("S.frames.forEach(f => { if (f.lip) delete f.lip.off; })"); await pg.wait_for_timeout(200)
        await pg.evaluate("(ids => { S.frames.forEach((f,i) => { ppQ(f, ids.arm).r = -20 + i*12; ppLayerSetKey(f, ids.ch, true); }); })", ids)
        await pg.evaluate("selectFrame(1)"); await pg.wait_for_timeout(200)
        hands = await pg.evaluate("(id => prHands(id))", ids['sw'])
        print('hands', hands)
        if len(hands) != 2: errs.append('expected 2 hands: %s' % hands)
        u0 = await pg.evaluate("undoStack.length")
        await pg.evaluate("(ids => prHold(ids.sw, ids.fore))", ids); await pg.wait_for_timeout(300)
        if await pg.evaluate("undoStack.length") != u0 + 1: errs.append('🤲 Cầm should be 1 undo step')
        for i in (1, 3, 5):
            await pg.evaluate("i => selectFrame(i)", i); await pg.wait_for_timeout(80)
            g = await pg.evaluate(GRIP, ids['sw']); t = await pg.evaluate(TIP, ids['fore'])
            d = math.hypot(g['x']-t['x'], g['y']-t['y']); print('frame', i, 'grip↔hand', round(d, 1))
            if d > 15: errs.append('frame %d: sword not in the hand (%.1f px)' % (i, d))
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(80)
        if not await pg.evaluate("(id => !!curFrame().pp[id].tgo)", ids['sw']): errs.append('frame before the hold should not follow')
        # blade points up-ish while held
        up = await pg.evaluate("(id => { selectFrame(1); const p=ppPart(id), M=ppMats(ppPoseFor(curFrame())); const a=mApply(M[id], p.ox+p.c.width/2, p.oy), b=mApply(M[id], p.ox+p.c.width/2, p.oy+p.c.height); return a.y < b.y; })", ids['sw'])
        if not up: errs.append('blade should point upwards')
        await pg.wait_for_timeout(100); await pg.screenshot(path='dao_cu_cam.png')
        # Thuộc tính rows
        rows = await pg.evaluate("(id => { ppSel=id; const s=sdSel(); return propsFor(s).flatMap(g=>g.rows.map(r=>r.k)); })", ids['sw'])
        if 'prh' not in rows or 'prd' not in rows: errs.append('Thuộc tính rows missing: %s' % rows)
        # ✋ Buông at frame 3: stays put afterwards while the arm keeps moving
        await pg.evaluate("selectFrame(3)"); await pg.wait_for_timeout(80)
        g3 = await pg.evaluate(GRIP, ids['sw'])
        await pg.evaluate("(ids => prDrop(ids.sw, false))", ids); await pg.wait_for_timeout(300)
        g3b = await pg.evaluate(GRIP, ids['sw'])
        await pg.evaluate("selectFrame(5)"); await pg.wait_for_timeout(80)
        g5 = await pg.evaluate(GRIP, ids['sw'])
        print('drop', g3, g3b, g5)
        if math.hypot(g3['x']-g3b['x'], g3['y']-g3b['y']) > 1 or math.hypot(g3['x']-g5['x'], g3['y']-g5['y']) > 1: errs.append('✋ dropped sword should stay where it was')
        await pg.evaluate("selectFrame(1)"); await pg.wait_for_timeout(80)
        g1 = await pg.evaluate(GRIP, ids['sw']); t1 = await pg.evaluate(TIP, ids['fore'])
        if math.hypot(g1['x']-t1['x'], g1['y']-t1['y']) > 15: errs.append('frames before the drop should still be held')
        # undo → held again at frame 5
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        await pg.evaluate("selectFrame(5)"); await pg.wait_for_timeout(80)
        g = await pg.evaluate(GRIP, ids['sw']); t = await pg.evaluate(TIP, ids['fore'])
        if math.hypot(g['x']-t['x'], g['y']-t['y']) > 15: errs.append('undo of the drop did not bring the sword back to the hand')
        # ⬇ Thả rơi at frame 2: falls and lands at the character's feet
        await pg.evaluate("(()=>{ S.frames.forEach(f => f.dur = 150); selectFrame(2); })()"); await pg.wait_for_timeout(80)
        y2 = (await pg.evaluate(GRIP, ids['sw']))['y']
        await pg.evaluate("(ids => prDrop(ids.sw, true))", ids); await pg.wait_for_timeout(300)
        ys = []
        for i in range(2, 6):
            await pg.evaluate("i => selectFrame(i)", i); await pg.wait_for_timeout(60)
            ys.append(await pg.evaluate("(id => { const p=ppPart(id), M=ppMats(ppPoseFor(curFrame())); return Math.max(...[[0,0],[1,0],[0,1],[1,1]].map(([a,b])=>mApply(M[id], p.ox+a*p.c.width, p.oy+b*p.c.height).y)); })", ids['sw']))
        ground = await pg.evaluate("(id => prBottom(S.frames[5], id))", ids['ch'])
        print('fall bottoms', [round(v) for v in ys], 'ground', round(ground))
        if not all(ys[i+1] >= ys[i]-0.5 for i in range(len(ys)-1)) or ys[-1] - ys[0] < 30: errs.append('⬇ the sword did not fall: %s' % ys)
        if abs(ys[-1] - ground) > 2: errs.append('⬇ should land on the ground: %.1f vs %.1f' % (ys[-1], ground))
        await pg.screenshot(path='dao_cu_roi.png')
        # save / reload keeps the prop + link
        await pg.evaluate("(async()=>{ await saveProject(); })()"); await pg.wait_for_timeout(400)
        await pg.reload(); await pg.wait_for_timeout(1500)
        back = await pg.evaluate("(id => { const p=ppPart(id); return p && p.prop && p.tg ? p.prop.k + ':' + p.tg.k : null; })", ids['sw'])
        print('after reload', back)
        if back != 'sword:both': errs.append('prop / hold lost after reload: %s' % back)
        # Kho: drop a fan on the character = held by the nearest hand
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(100)
        t = await pg.evaluate(TIP, ids['fore'])
        await pg.evaluate("(pt => { const _a = ppAskNew; ppAskNew = async () => {}; return prLibUse('fan', pt).finally(() => { ppAskNew = _a; }); })", t); await pg.wait_for_timeout(500)
        fan = await pg.evaluate("(()=>{ const r=ppRoots().find(r=>r.prop&&r.prop.k==='fan'); return r ? {id: r.id, tg: r.tg && r.tg.id} : null; })()")
        print('fan', fan)
        if not fan or fan['tg'] != ids['fore']: errs.append('Kho drop on the character should put the fan in that hand: %s' % fan)
        # Menu → Chèn → Đạo cụ opens the Kho filtered
        await pg.evaluate("menuRun('prop')"); await pg.wait_for_timeout(400)
        q = await pg.evaluate("[S.sideTab, LIB.tab, document.querySelector('#libQ').value]")
        print('menu', q)
        if q[0] != 'kho' or q[1] != 'asset': errs.append('Menu → Đạo cụ should open Kho: %s' % q)
        await b.close()
        print('ERR', errs)
asyncio.run(main())
