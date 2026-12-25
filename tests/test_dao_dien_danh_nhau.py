import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9640'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🤖 FrameStudioFightDirector: mỗi đường (classic, grounded, air, group) chạy thật với nhân vật thật: plan không đổi dự án và khớp API gốc,
# render dựng đúng số frame đã báo trong 1 bước hoàn tác; đầu vào sai trả {ok: false, error}, không ném lỗi.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true").replace("'Sư huynh',false", "'Sư huynh',true")
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,S.cur,((S.audio||{}).sfx||[]).length]);})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        call = lambda api, fn, *a: ev("async([api,fn,a])=>JSON.parse(JSON.stringify(await window[api][fn](...a)))", [api, fn, list(a)])
        d = lambda fn, *a: call('FrameStudioFightDirector', fn, *a)
        async def settle(): await ev("histFlush()"); await pg.wait_for_timeout(450)
        await pg.goto('http://localhost:9640/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'Dao dien')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev(SEED); await ev(MAP)
        A, B, C = await ev("(async()=>{const e=await vwLibSave(vwAll()[0][0].id,'Ba'); await selectFrame(0); await charLibAdd(e.id); histFlush(); return vwAll().map(g=>g[0].vw.g);})()")
        s = await ev("a=>r3Start(vwAll().find(g=>g[0].vw.g===a),0).s", A)
        for g, x, yaw in ((A, .3, 90), (B, .5, 270), (C, .72, 270)):
            r = await ev("async([g,x,yaw,s])=>FrameStudio3D.setKeys(g,[{frameId:S.frames[0].id,yaw,x:W*x,y:H*.9,size:s,end:true}])", [g, x, yaw, s]); ok(r['ok'], f'đặt chỗ đứng {x}')
        await settle(); f0 = await ev("S.frames[0].id"); n0 = await ev("S.frames.length"); two = {'fighterA': A, 'fighterB': B, 'frameId': f0}; beat = {'by': 'a', 'attack': 'cross', 'reaction': 'block'}

        q = await d('getSchema'); ok(q['ok'] and [r['id'] for r in q['routes']] == ['classic', 'grounded', 'air', 'group'] and q['ground']['attacks'] and q['ground']['grounded']['attacks'] and q['air']['finish'], 'getSchema: 4 đường, đủ mã đòn của từng kiểu')
        gb = {'by': 'a', 'attack': q['ground']['grounded']['attacks'][0]['id'], 'reaction': q['ground']['grounded']['reactions'][0]['id']}
        group = {'fighters': [A, B, C], 'frameId': f0, 'beats': [{'by': A, 'target': B, 'attack': 'cross', 'reaction': 'block'}, {'by': C, 'target': A, 'attack': 'round', 'reaction': 'hit'}]}
        # (đường, input gửi đạo diễn, API gốc, hàm xem trước, input gốc)
        CASES = [('classic', {**two, 'beats': [beat]}, 'FrameStudioFight3D', 'preview', {**two, 'beats': [beat]}),
                 ('classic', {**two, 'motion': 'classic', 'beats': [beat]}, 'FrameStudioFight3D', 'preview', {**two, 'beats': [beat]}),
                 ('grounded', {**two, 'motion': 'grounded', 'beats': [gb]}, 'FrameStudioFight3D', 'preview', {**two, 'motion': 'grounded', 'beats': [gb]}),
                 ('air', {**two, 'motion': 'air', 'finish': 'kick'}, 'FrameStudioAirFight', 'preview', {**two, 'finish': 'kick'}),
                 ('group', group, 'FrameStudioFight3D', 'previewGroupFight', group),
                 ('group', {**group, 'motion': 'classic'}, 'FrameStudioFight3D', 'previewGroupFight', group)]
        for route, o, api, fn, raw in CASES:
            t = f"{route} (motion: {o.get('motion', 'không có')})"; s0 = await ev(STATE); u0 = await ev("undoStack.length")
            v = await d('plan', o); ok(v['ok'], f"{t}: plan chạy được {v.get('error', '')}"); w = await call(api, fn, raw); await settle()
            ok(v == {**w, 'route': route} and v['frames'] > 10 and await ev(STATE) == s0, f"{t}: plan = {api}.{fn}, {v['frames']} frame, dự án không đổi")
            r = await d('render', o); await settle(); ok(r['ok'] and r['route'] == route, f"{t}: render chạy được {r.get('error', '')}")
            ok(len(r['addedFrameIds']) == v['frames'] and await ev("S.frames.length") == n0 + v['frames'] and r['contacts'] and await ev("undoStack.length") == u0 + 1, f"{t}: dựng đúng {v['frames']} frame đã báo, có điểm chạm, 1 bước hoàn tác")
            await ev("undo()"); await settle(); ok(await ev("S.frames.length") == n0, f'{t}: hoàn tác 1 lần là hết')

        # ---- đầu vào sai: báo lỗi rõ, không ném, không đổi dự án
        s0 = await ev(STATE)
        for o, code, word in ((None, 'INVALID_ARGUMENT', 'object'), ([], 'INVALID_ARGUMENT', 'object'), ('air', 'INVALID_ARGUMENT', 'object'), ({**two, 'motion': 'bay'}, 'INVALID_ARGUMENT', 'classic, grounded, air'), ({**two, 'motion': 'toString'}, 'INVALID_ARGUMENT', 'motion'),
                              ({**group, 'motion': 'air'}, 'INVALID_ARGUMENT', 'nhóm'), ({**group, 'motion': 'grounded'}, 'INVALID_ARGUMENT', 'nhóm'), ({**group, 'fighters': [A, B]}, 'INVALID_ARGUMENT', '3–6'), ({**group, 'fighters': 'x'}, 'INVALID_ARGUMENT', '3–6'),
                              ({**two, 'motion': 'air', 'la': 1}, 'INVALID_ARGUMENT', 'la'), ({**two, 'motion': 'air', 'fighterB': 'q'}, 'GROUP_NOT_FOUND', ''), ({**two, 'beats': []}, 'INVALID_ARGUMENT', 'beats')):
            for fn in ('plan', 'render'):
                r = await d(fn, o)
                if r['ok'] or r['error']['code'] != code or word not in r['error']['message']: ok(False, f'{fn} {o}: muốn {code} "{word}", được {r}')
        ok(await ev("(()=>{const a=FrameStudioFightDirector.plan(), b=FrameStudioFightDirector.render(); return !a.ok&&b instanceof Promise;})()"), 'không đưa input: plan báo lỗi, render luôn trả Promise')
        await settle(); ok(await ev(STATE) == s0, 'đầu vào sai: báo đúng mã lỗi, dự án y nguyên')
        print('ERR', errs); await b.close()
        if errs: raise SystemExit(1)
asyncio.run(main())
