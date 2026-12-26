import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9950'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📐 Giới hạn góc khớp + 📌 ghim tay/chân (joint-limits.js):
# - a forearm with a limit stops there when turned by hand (🦴 drag) and when IK pulls the hand (the elbow never bends backwards)
# - 🔧 Sửa khớp: 📐 sets a range, the arc handles change it, the range is saved with the character (ppPartMeta) and undoable
# - 📌 a pinned foot stays put on screen while the hips are dragged down (⬚ Cả nhóm and 🦴), the pin is in the frame's pose (undo)
# - Thuộc tính rows of a forearm / shin
TIP = """(id => { const f=curFrame(), p=ppPart(id), M=ppMats(ppPoseFor(f)), t=ppTipOf(p); return mApply(M[p.id], t.x, t.y); })"""
def scr(pg, d):   # doc point → client point
    return pg.evaluate("""(d => { const r=view.getBoundingClientRect(), m=viewMat(), k=r.width/view.width;
      return {x: r.left + (m[0]*d.x + m[2]*d.y + m[4])*k, y: r.top + (m[1]*d.x + m[3]*d.y + m[5])*k}; })""", d)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9950/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("kitAdd({})"); await pg.wait_for_timeout(500)
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        ids = await pg.evaluate("(()=>({fo: ppByRole('foreL').id, ar: ppByRole('armL').id, sh: ppByRole('shinL').id, lg: ppByRole('legL').id, root: ppCharOf(ppByRole('foreL'))}))()")
        # --- 📐 in 🔧 Sửa khớp: select the forearm's joint, 📐 = a range, 📐 Tự đặt = whole character
        await pg.evaluate("(id => { ppJEGo(); ppSel = id; ppSyncBar(); })", ids['fo'])
        await pg.click('#jlBtn'); await pg.wait_for_timeout(200)
        al = await pg.evaluate("(id => ppPart(id).al)", ids['fo'])
        print('guessed range', al)
        if not al or len(al) != 2 or al[0] >= al[1]: errs.append('📐 did not set a range: %s' % al)
        txt = await pg.text_content('#jlBtn')
        if '°' not in txt: errs.append('button does not show the range: %s' % txt)
        # drag the second handle of the arc to the rest direction (0°)
        h = await pg.evaluate("(id => { const p=ppPart(id), h=jlHandles(curFrame(), p); return {a: h.a, b: h.b, w: h.A.w, th0: h.A.th0, R: h.R}; })", ids['fo'])
        await pg.evaluate("ppPart('%s').al = [-5, 150]; scheduleSave()" % ids['fo']); await pg.wait_for_timeout(700)
        h = await pg.evaluate("(id => { const p=ppPart(id), h=jlHandles(curFrame(), p); return {a: h.a, b: h.b, w: h.A.w, th0: h.A.th0, R: h.R, sg: h.A.sg}; })", ids['fo'])
        import math
        tgt = {'x': h['w']['x'] + math.cos(h['th0'] + h['sg'] * 90 * math.pi / 180) * h['R'], 'y': h['w']['y'] + math.sin(h['th0'] + h['sg'] * 90 * math.pi / 180) * h['R']}
        # drag through the app's own pointer path (ppStart → ppMove → ppEnd)
        live = await pg.evaluate("""((a) => { ppStart(a.b, {id: 1, touch: false, t0: performance.now()}); if (!action || action.kind !== 'jlarc') return 'no-drag';
            for (let k = 1; k <= 8; k++) ppMove({x: a.b.x + (a.t.x - a.b.x) * k / 8, y: a.b.y + (a.t.y - a.b.y) * k / 8});
            requestRender(); return ppPrev[a.id]; })""", {'b': h['b'], 't': tgt, 'id': ids['fo']})
        await pg.wait_for_timeout(100); await pg.screenshot(path='gioi_han_goc_cung.png')
        await pg.evaluate("ppEnd(); action = null"); await pg.wait_for_timeout(600)
        al = await pg.evaluate("(id => ppPart(id).al)", ids['fo'])
        print('after handle drag', al, 'live preview', live)
        if al != [-5, 90]: errs.append('dragging the arc handle should give [-5, 90]: %s' % al)
        if live != 90: errs.append('the piece should turn to the limit while dragging: %s' % live)
        if await pg.evaluate("(id => ppPrev[id] != null)", ids['fo']): errs.append('preview turn left after the drag')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        al = await pg.evaluate("(id => ppPart(id).al)", ids['fo'])
        if al != [-5, 150]: errs.append('undo should bring back [-5, 150]: %s' % al)
        # 📐 Tự đặt cả người: head + both elbows + both knees
        await pg.click('#jlAuto'); await pg.wait_for_timeout(200)
        n = await pg.evaluate("S.pp.parts.filter(p => p.al).map(p => p.role).sort().join()")
        print('auto', n)
        for r in ['head', 'foreL', 'foreR', 'shinL', 'shinR']:
            if r not in n.split(','): errs.append('📐 Tự đặt missed ' + r)
        await pg.click('#ppJEDone'); await pg.wait_for_timeout(100)
        # --- turning by hand stops at the limit
        await pg.evaluate("(id => { ppPart(id).al = [-5, 90]; ppDrag = 'bone'; ppSel = id; ppSyncBar(); requestRender(); })", ids['fo'])
        r = await pg.evaluate("""(id => { const f=curFrame(), p=ppPart(id), M=ppMats(ppPoseFor(f)), wp=mApply(M[id], p.px, p.py), t=ppTipOf(p), e=mApply(M[id], t.x, t.y);
            ppQ(f, id).r = 0; action = {id: 1, kind: 'pprot', before: ppState(f), part: p, last: e, a0: Math.atan2(e.y-wp.y, e.x-wp.x), r0: 0, wp};
            const out = [];
            for (const deg of [60, 120, 200, -40]) { const a = Math.atan2(e.y-wp.y, e.x-wp.x) + deg * Math.PI / 180 * (M[id][0]*M[id][3]-M[id][1]*M[id][2] < 0 ? -1 : 1), L = Math.hypot(e.x-wp.x, e.y-wp.y);
              ppMove({x: wp.x + Math.cos(a)*L, y: wp.y + Math.sin(a)*L}); out.push(Math.round(ppQ(f, id).r)); }
            ppEnd(); action = null; return out; })""", ids['fo'])
        print('hand turn', r)
        if r != [60, 90, 90, -5]: errs.append('hand turn should stop at the limits: %s' % r)
        # --- IK: pulling the hand to a place that needs a backwards elbow keeps the elbow inside the range
        r = await pg.evaluate("""(ids => { const f=curFrame(), fo=ppPart(ids.fo), ar=ppPart(ids.ar), out=[];
            ppQ(f, ids.fo).r = 30; ppQ(f, ids.ar).r = 0;
            const M=ppMats(ppPoseFor(f)), S0=mApply(M[ar.id], ar.px, ar.py), t=ppTipOf(fo), H=mApply(M[fo.id], t.x, t.y);
            for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, d = Math.hypot(H.x-S0.x, H.y-S0.y) * 0.95;
              ppIKDrag(fo, {x: S0.x + Math.cos(a)*d, y: S0.y + Math.sin(a)*d}, f); out.push(ppQ(f, ids.fo).r); }
            return out; })""", ids)
        bad = [x for x in r if x < -5.01 or x > 90.01]
        print('IK elbow range', round(min(r)), round(max(r)))
        if bad: errs.append('IK bent the elbow outside its range: %s' % bad[:4])
        r2 = await pg.evaluate("""(ids => { const f=curFrame(), fo=ppPart(ids.fo), ar=ppPart(ids.ar);
            ppQ(f, ids.fo).r = -60; ppQ(f, ids.ar).r = 0;   // bent the wrong way (set by hand, outside the range)
            const M=ppMats(ppPoseFor(f)), S0=mApply(M[ar.id], ar.px, ar.py), t=ppTipOf(fo), H=mApply(M[fo.id], t.x, t.y);
            const T = {x: S0.x + (H.x-S0.x)*0.9, y: S0.y + (H.y-S0.y)*0.9}; ppIKDrag(fo, T, f);
            const M2=ppMats(ppPoseFor(f)), H2=mApply(M2[fo.id], t.x, t.y), S2=mApply(M2[ar.id], ar.px, ar.py);
            const ang = Math.abs(Math.atan2(H2.y-S2.y, H2.x-S2.x) - Math.atan2(T.y-S2.y, T.x-S2.x));
            return [ppQ(f, ids.fo).r, Math.min(ang, Math.PI*2-ang)]; })""", ids)
        print('IK from a backwards elbow', r2)
        if r2[0] < 5 or r2[0] > 90.01: errs.append('IK should bend the elbow the allowed way: %s' % r2)
        if r2[1] > 0.02: errs.append('the hand should still point at the finger: %s' % r2)
        # --- 📌 pin the left foot (knob in 🦴), drag the hips down: the foot stays
        await pg.evaluate("(()=>{ const f=curFrame(); for (const p of S.pp.parts) { const q=ppQ(f, p.id); q.r = 0; } })()")
        await pg.evaluate("(id => { ppSel = id; ppDrag = 'bone'; ppSyncBar(); requestRender(); })", ids['sh'])
        k = await pg.evaluate("(id => jlKnobs(curFrame()).find(k => k.p.id === id))", ids['sh'])
        if not k: errs.append('no 📌 knob on the foot')
        else:
            s = await scr(pg, k); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(200)
        pin = await pg.evaluate("(id => !!(curFrame().pp[id] || {}).pin)", ids['sh'])
        if not pin: errs.append('tapping 📌 did not pin the foot')
        await pg.screenshot(path='gioi_han_goc_ghim.png')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        if await pg.evaluate("(id => !!(curFrame().pp[id] || {}).pin)", ids['sh']): errs.append('undo did not unpin')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(200)
        foot0 = await pg.evaluate(TIP, ids['sh']); other0 = await pg.evaluate(TIP, await pg.evaluate("ppByRole('shinR').id"))
        # 🦴 drag the root (hips) down 30 px
        r = await pg.evaluate("""(rid => { const f=curFrame(), p=ppPart(rid), M=ppMats(ppPoseFor(f)), wp=mApply(M[rid], p.px, p.py);
            action = {id: 1, kind: 'ppmove', before: ppState(f), part: p, last: wp, a0: 0, r0: 0, wp};
            for (let k = 1; k <= 6; k++) ppMove({x: wp.x, y: wp.y + 5*k}); ppEnd(); action = null; return true; })""", ids['root'])
        foot1 = await pg.evaluate(TIP, ids['sh']); other1 = await pg.evaluate(TIP, await pg.evaluate("ppByRole('shinR').id"))
        d = math.hypot(foot1['x']-foot0['x'], foot1['y']-foot0['y']); d2 = math.hypot(other1['x']-other0['x'], other1['y']-other0['y'])
        print('pinned foot moved', round(d, 2), 'free foot moved', round(d2, 2))
        if d > 1.5: errs.append('the pinned foot slid %.1f px' % d)
        if d2 < 20: errs.append('the free foot should move with the body: %.1f' % d2)
        await pg.screenshot(path='gioi_han_goc_ha_hong.png')
        # ⬚ Cả nhóm: move the whole character right — pinned foot stays
        await pg.evaluate("(rid => { ppDrag = 'box'; ppSel = rid; ppSyncBar(); })", ids['root'])
        foot0 = await pg.evaluate(TIP, ids['sh'])
        await pg.evaluate("""(rid => { const f=curFrame(), b=ppBoxOf(f, rid), p0={x:(b.x0+b.x1)/2, y:(b.y0+b.y1)/2};
            action = {id: 1, kind: 'ppbox', k: 'in', p0, b, root: rid, q0: {...f.pp[rid]}, before: ppState(f), moved: false};
            for (let k = 1; k <= 5; k++) ppMove({x: p0.x + 4*k, y: p0.y}); ppEnd(); action = null; })""", ids['root'])
        foot1 = await pg.evaluate(TIP, ids['sh'])
        d = math.hypot(foot1['x']-foot0['x'], foot1['y']-foot0['y'])
        print('box move: pinned foot moved', round(d, 2))
        if d > 1.5: errs.append('⬚ move: the pinned foot slid %.1f px' % d)
        # --- Thuộc tính rows of the shin
        await pg.evaluate("(id => { ppDrag = 'bone'; ppSel = id; ppSyncBar(); sdOpen('props'); })", ids['sh'])
        await pg.wait_for_timeout(300)
        keys = await pg.evaluate("propsFor(sdSel()).flatMap(g => g.rows.map(r => r.k)).join()")
        print('rows', keys)
        if 'pin' not in keys.split(',') or 'al' not in keys.split(','): errs.append('Thuộc tính rows missing: %s' % keys)
        # --- saved with the character: ppPartMeta + save / load
        m = await pg.evaluate("(id => ppPartMeta(ppPart(id)).al)", ids['fo'])
        if m != [-5, 90]: errs.append('ppPartMeta lost the range: %s' % m)
        await pg.evaluate("(async()=>{ await saveNow(); await openProject(curProjId); })()"); await pg.wait_for_timeout(1500)
        r = await pg.evaluate("(ids => [ppPart(ids.fo).al, !!(S.frames[S.cur].pp[ids.sh] || {}).pin])", ids)
        print('after reload', r)
        if r[0] != [-5, 90] or not r[1]: errs.append('save/load lost the range or the pin: %s' % r)
        print('ERR', errs); await b.close()
asyncio.run(main())
