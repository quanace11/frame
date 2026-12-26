import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9707'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🦶 R11: preview / createFight (motion: 'grounded') trả resolvedFeet = chân dẫn theo bên giải phẫu của nhân vật,
# khớp với chân thật sự đứng phía đối thủ trong keyframe: tự chọn, chọn tay, đòn swap đổi chân, đánh tiếp đoạn trước, máy quay ra phía sau.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
READY = """async()=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); const A=ppPart(R25.a.root[0]).vw.g, B=ppPart(R25.b.root[0]).vw.g;
  await selectFrame(5); await r3Write(vwGroup(R25.a.root[0]),[[5,{v:1,yaw:90,x:475,y:640,h:0,s:330,p:{},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[5,{v:1,yaw:270,x:805,y:640,h:0,s:264,p:{},e:'inout'}]]); histFlush(); return [A,B,S.frames[5].id];}"""
# chân đứng gần đối thủ hơn trong keyframe của frame id, đo từ vị trí 2 bàn chân (không đọc nhãn lead)
FRONT = """([id,A,B])=>{const f=S.frames.find(q=>q.id===id), k=[A,B].map(g=>r3KeyOf(f,g)), mid=q=>({X:(q.g.L.X+q.g.R.X)/2,Z:(q.g.L.Z+q.g.R.Z)/2}); return k.map((q,n)=>{const o=mid(k[1-n]), d=s=>Math.hypot(q.g[s].X-o.X,q.g[s].Z-o.Z); return d('L')<d('R')?'L':'R';});}"""
def feet(lead, end=None): return {'leadFoot': lead, 'otherFoot': 'R' if lead == 'L' else 'L', 'endLeadFoot': end or lead}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = await b.new_page(viewport={'width': 1280, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def api(fn, *a): return await ev("async([n,a])=>JSON.parse(JSON.stringify(await FrameStudioFight3D[n](...a)))", [fn, list(a)])
        await pg.goto('http://localhost:9707/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'chan dan')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY); await pg.wait_for_timeout(450); await ev("histFlush()")
        g = (await api('getSchema'))['grounded']; ok(set(g['output']['resolvedFeet']) == {'a', 'b'} and all(set(q) == set(feet('L')) for q in g['output']['resolvedFeet'].values()) and 'giải phẫu' in g['footSemantics'] and 'gần / xa máy' in g['footSemantics'], 'getSchema mô tả resolvedFeet và nghĩa của L / R')
        miss = {'by': 'b', 'attack': 'finger', 'reaction': 'miss'}; base = {'motion': 'grounded', 'fighterA': A, 'fighterB': B, 'frameId': F0, 'start': 'guard', 'beats': [miss]}
        async def case(name, o, a, b_, undo=True):
            o = {**base, **o}; v = await api('preview', o); r = await api('createFight', o); want = {'a': a, 'b': b_}
            ok(v['ok'] and r['ok'], f'{name}: dựng được {v.get("error") or r.get("error") or ""}'); ok(v['resolvedFeet'] == want and r['resolvedFeet'] == want, f"{name}: xem trước và dựng trả cùng kết quả {r['resolvedFeet']}")
            first, last = [await ev(FRONT, [r['addedFrameIds'][n], A, B]) for n in (0, -1)]
            ok(first == [a['leadFoot'], b_['leadFoot']] and last == [a['endLeadFoot'], b_['endLeadFoot']], f'{name}: đúng chân đứng phía đối thủ, đầu đoạn {first}, cuối đoạn {last}')
            if undo: await ev("undo()")
            return r
        await case('tự chọn, nhìn phải 90° / nhìn trái 270°', {}, feet('R'), feet('L'))
        await case('chọn tay ngược lại', {'a': {'lead': 'L'}, 'b': {'lead': 'R'}}, feet('L'), feet('R'))
        r = await case('swap đổi chân của A', {'beats': [{'by': 'a', 'attack': 'swap'}, miss]}, feet('R', 'L'), feet('L'), undo=False)
        await case('đánh tiếp đoạn vừa đổi chân', {'frameId': r['addedFrameIds'][-1]}, feet('L'), feet('L')); await ev("undo()")
        await ev("async id=>{const i=S.frames.findIndex(f=>f.id===id), c=c3Fit(i,vwAll().map(g=>vwShown(S.frames[i],g).id),180,1,0,i); await ppSnapStep(()=>{c3Stage(i); S.frames[i].c3=c3Norm(c,'hold'); c3Bake(i,{force:true});});}", F0)
        await case('máy ở phía sau 180°', {}, feet('L'), feet('R'))
        await b.close(); print('ERR', errs)
        if errs: raise SystemExit(1)
asyncio.run(main())
