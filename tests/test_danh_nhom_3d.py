import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, math, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9705'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 👥 Đánh nhóm 3D (createGroupFight): xem trước không đổi gì, 1 bước hoàn tác, đòn chạm đúng; người đứng ngoài vẫn quay theo máy; người ngã nằm yên
# tới lượt mình rồi mới đứng dậy; nối lượt không giật; đi vòng qua người thứ ba; máy quay không bị người đứng ngoài che.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true").replace("'Sư huynh',false", "'Sư huynh',true")
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,S.cur,((S.audio||{}).sfx||[]).length]);})()"
# mỗi frame, mỗi người: keyframe 3D, góc hình đang hiện, góc hình gần hướng nhìn từ máy nhất, chỗ đứng trong không gian (theo chiều cao)
LOOK = """ids=>S.frames.map((f,i)=>{const c=c3Of(f), st=stgOf(f); return {cam:c?c.a:0, p:ids.map(g=>{const G=vwAll().find(q=>q[0].vw.g===g), r=vwShown(f,G), k=r3At(g,i); if(!k) return null; const want=(((k.yaw-(c?c.a:0))%360)+360)%360, off=a=>Math.abs(((a-want+540)%360)-180), have=G.flatMap(q=>{const a=vwAngleOf(q.vw.k); return a===90||a===270?[a,360-a]:[a];}), w=stgInv(st,k.x,k.y);
  return {X:w.X/k.s, Z:w.Z/k.s, yaw:k.yaw, lie:Math.abs(k.p.hipLean||0)>60, off:off(vwAngleOf(vwKindOn(f,r))), best:Math.min(...have.map(off))};})};})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        fight = lambda fn, *a: ev("async([fn,a])=>JSON.parse(JSON.stringify(await FrameStudioFight3D[fn](...a)))", [fn, list(a)])
        async def settle(): await ev("histFlush()"); await pg.wait_for_timeout(450)
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9705/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'Nhom')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev(SEED); await ev(MAP)
        # người thứ 3 = bản sao của A qua 🧍 Kho; 3 người đứng thẳng hàng, B ở giữa
        A, B, C = await ev("(async()=>{const e=await vwLibSave(vwAll()[0][0].id,'Ba'); await selectFrame(0); await charLibAdd(e.id); histFlush(); return vwAll().map(g=>g[0].vw.g);})()")
        s = await ev("a=>r3Start(vwAll().find(g=>g[0].vw.g===a),0).s", A)
        for g, x, yaw in ((A, .3, 90), (B, .5, 270), (C, .72, 270)):
            r = await ev("async([g,x,yaw,s])=>FrameStudio3D.setKeys(g,[{frameId:S.frames[0].id,yaw,x:W*x,y:H*.9,size:s,end:true}])", [g, x, yaw, s]); ok(r['ok'], f'đặt chỗ đứng {x}')
        await settle(); s0 = await ev(STATE); n0 = await ev("S.frames.length"); u0 = await ev("undoStack.length"); f0 = await ev("S.frames[0].id")
        beats = [{'by': A, 'target': B, 'attack': 'cross', 'reaction': 'fall'}, {'by': C, 'target': A, 'attack': 'round', 'reaction': 'block'}, {'by': B, 'target': C, 'attack': 'body', 'reaction': 'hit'}]
        F = {'fighters': [A, B, C], 'beats': beats, 'camera': 'cuts', 'backdrop': 'arena', 'frameId': f0}

        # ---- đầu vào sai
        for o, code in (({**F, 'fighters': [A, B]}, 'INVALID_ARGUMENT'), ({**F, 'fighters': [A, B, 'q']}, 'GROUP_NOT_FOUND'), ({**F, 'beats': [{**beats[0], 'target': A}]}, 'INVALID_ARGUMENT'), ({**F, 'beats': [{**beats[0], 'target': 'q'}]}, 'INVALID_ARGUMENT'), ({**F, 'beats': []}, 'INVALID_ARGUMENT'), ({**F, 'beats': [{**beats[0], 'attack': 'toString'}]}, 'INVALID_ARGUMENT'), ({**F, 'camera': 'x'}, 'INVALID_ARGUMENT')):
            for fn in ('previewGroupFight', 'createGroupFight'):
                r = await fight(fn, o)
                if r['ok'] or r['error']['code'] != code: ok(False, f'{fn}: {code} ≠ {r}')
        pv = await fight('previewGroupFight', F); await settle(); ok(pv['ok'] and len(pv['beats']) == 3 and all(q['reached'] for q in pv['beats']) and await ev(STATE) == s0, 'đầu vào sai + xem trước: dự án y nguyên, xem trước báo đủ 3 lượt đều với tới')

        # ---- dựng
        r = await fight('createGroupFight', F); await settle(); ok(r['ok'] and len(r['addedFrameIds']) == pv['frames'] and await ev("undoStack.length") == u0 + 1, f"dựng {pv['frames']} frame, đúng số xem trước, 1 bước hoàn tác")
        ok([(c['by'], c['target'], c['kind']) for c in r['contacts']] == [(A, B, 'hit'), (C, A, 'block'), (B, C, 'hit')] and max(c['error'] for c in r['contacts']) < .03, f"3 đòn đều chạm đúng mép hình (xa nhất {100 * max(c['error'] for c in r['contacts']):.2f}% chiều cao)")
        # timeline: từng lượt khớp với xem trước, frame chạm khớp với contacts, đo được trên hình
        def line(tl, prev, added):
            at = {q: n + 1 for n, q in enumerate(added)}
            return len(tl) == len(prev) and all(t['beat'] == n and all(t[k] == q[k] for k in ('by', 'target', 'attack', 'reaction', 'aim', 'zone', 'reached')) and abs(t['distance'] - q['distance']) < 1e-6 and [at[t[k]] for k in ('from', 'contactAt', 'to')] == [q[k] for k in ('from', 'contactAt', 'to')] and t['frameCount'] == len(t['frameIds']) and all(t[k] in t['frameIds'] for k in ('from', 'contactAt', 'to')) for n, (t, q) in enumerate(zip(tl, prev)))
        tl = r['timeline']; ok(line(tl, pv['beats'], r['addedFrameIds']) and [t['frameIds'] for t in tl] == [q['frameIds'] for q in r['segments']] and [t['contactAt'] for t in tl] == [c['frameId'] for c in r['contacts']] and all(t['touched'] is True for t in tl), f"timeline: 3 lượt khớp xem trước từng frame, đòn trúng + đỡ đều chạm {[(t['kind'], round(t['error'], 4), t['touched']) for t in tl]}")
        ids = await ev("S.frames.map(f=>f.id)"); seg = [(ids.index(q['frameIds'][0]) - 1, ids.index(q['frameIds'][-1])) for q in r['segments']]; ok(seg[0][0] == 0 and seg[0][1] == seg[1][0] and seg[1][1] == seg[2][0], f'các lượt nối liền nhau {seg}')
        L = (await ev(LOOK, [A, B, C]))[:seg[-1][1] + 1]; ok(all(q for f in L for q in f['p']), 'mọi frame: cả 3 người đều có dáng 3D, kể cả người đứng ngoài')
        worst = max(q['off'] - q['best'] for f in L for q in f['p']); ok(worst <= 13 and len({round(f['cam']) for f in L}) >= 3, f'máy đổi góc: hình của cả 3 người đều đổi góc theo (lệch hơn góc tốt nhất {worst:.1f}°)')
        gone = [i for i in range(seg[1][0], seg[1][1] + 1) if not L[i]['p'][1]['lie']]; ok(not gone and not L[seg[2][1]]['p'][1]['lie'], 'người ngã nằm yên suốt lượt của 2 người kia, tới lượt mình mới đứng dậy')
        jump = max(math.hypot(q['X'] - o['X'], q['Z'] - o['Z']) for x, y in zip(L, L[1:]) for o, q in zip(x['p'], y['p'])); spin = max(abs(q['yaw'] - o['yaw']) for x, y in zip(L, L[1:]) for o, q in zip(x['p'], y['p'])); ok(jump < .15 and spin < 75, f'nối lượt không giật: dời nhiều nhất {jump:.3f} chiều cao, quay nhiều nhất {spin:.0f}° mỗi frame')
        # đi vòng: lúc chạm, người đánh không đứng lồng vào người đang đứng ngoài
        near = min(math.hypot(L[i]['p'][a]['X'] - L[i]['p'][o]['X'], L[i]['p'][a]['Z'] - L[i]['p'][o]['Z']) for i, a, o in ((ids.index(r['contacts'][1]['frameId']), 2, 1), (ids.index(r['contacts'][2]['frameId']), 1, 0))); ok(near > .3, f'lúc ra đòn, người đánh cách người thứ ba {near:.2f} chiều cao')
        hide = await ev("([L,A])=>L.map(([i,a,b,c])=>f3Hide(c3Spots(i,[A[a],A[b]]),c3Spots(i,[A[c]]),c3At(i).a))", [[[ids.index(c['frameId']), x, y, z] for c, (x, y, z) in zip(r['contacts'], ((0, 1, 2), (2, 0, 1), (1, 2, 0)))], await ev("vwAll().map(g=>g[0].id)")]); ok(max(hide) < .5, f'lúc chạm, người đứng ngoài không che 2 người đang đánh {[round(x, 2) for x in hide]}')
        await ev("undo()"); await settle(); ok(await ev("S.frames.length") == n0 and await ev("((S.audio||{}).sfx||[]).length") == 0 and await ev("S.frames.every(f=>!f.c3)"), 'hoàn tác 1 lần: bỏ hết frame, tiếng, máy quay')

        # ---- né: không có gì để đo (null) nhưng vẫn với tới, giống xem trước
        D = {**F, 'camera': 'none', 'beats': [{**beats[0], 'reaction': 'dodge'}, beats[1]]}; pv = await fight('previewGroupFight', D); r = await fight('createGroupFight', D); await settle(); tl = r['timeline']
        ok(line(tl, pv['beats'], r['addedFrameIds']) and [(t['kind'], t['reached'], t['touched']) for t in tl] == [('dodge', True, None), ('block', True, True)] and tl[0]['error'] is None, 'timeline khi né: reached như xem trước, error + touched = null; lượt đỡ sau đó vẫn đo')
        await ev("undo()"); await settle()
        # ---- hụt: hình tay không tới được chỗ chạm (giả lập đo lệch 40 px) thì touched = false
        await ev("()=>{window.__t=f3TouchOne; f3TouchOne=(...a)=>{const R=__t(...a); return R&&{...R,err:40};};}"); r = await fight('createGroupFight', {**D, 'beats': beats[:1]}); await settle(); await ev("()=>{f3TouchOne=__t;}")
        ok(r['timeline'][0]['touched'] is False and r['timeline'][0]['error'] > .03, 'đòn lệch xa mép hình: touched = false'); await ev("undo()"); await settle()

        # ---- 🔄 Bay quanh: 1 vòng cung liền, cả nhóm trong khung; backdrop null như createFight
        r = await fight('createGroupFight', {**F, 'beats': beats[:2], 'camera': 'orbit', 'backdrop': None}); await settle(); ok(r['ok'], 'bay quanh: dựng được'); L = (await ev(LOOK, [A, B, C]))[:len(r['addedFrameIds']) + 1]; step = [y['cam'] - x['cam'] for x, y in zip(L, L[1:])]
        ok(min(step) > -.01 and max(step) < 6 and 70 < L[-1]['cam'] - L[0]['cam'] < 80, f'bay quanh: máy đi liền 1 chiều {L[0]["cam"]:.0f}° → {L[-1]["cam"]:.0f}°, không nhảy ở chỗ nối lượt')
        inside = await ev("([n,ids])=>{for(let i=0;i<=n;i++) for(const p of c3Spots(i,ids)){const v=c3View(stgOf(S.frames[i]),c3At(i),p.X,p.Z,0); if(v.near||v.x<0||v.x>W||v.y>H||v.y-p.s*v.s<0) return [i,v.x,v.y];} return null;}", [len(L) - 1, await ev("vwAll().map(g=>g[0].id)")]); ok(inside is None, f'bay quanh: cả 3 người luôn trong khung {inside or ""}')
        ok(not errs, f'không có lỗi JavaScript {errs}'); print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
