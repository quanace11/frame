import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9109'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🦶 Chân dẫn tự chọn (R12): góc âm / vượt 360°, và máy nhích vài độ quanh hướng thẳng mặt / quay lưng không làm đổi chân
# khi dựng đoạn mới sau khi đã dời nhân vật (cả 🦶 đánh trên đất và 🕊 không chiến).
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
READY = """async gap=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g;
  await selectFrame(5); await r3Write(vwGroup(R25.a.root[0]),[[5,{v:1,yaw:90,x:640-gap/2,y:640,h:0,s:330,p:{},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[5,{v:1,yaw:270,x:640+gap/2,y:640,h:0,s:264,p:{},e:'inout'}]]); histFlush(); return [R25.A,R25.B,S.frames[5].id];}"""
# chân dẫn của A khi A nhìn lệch rel độ so với máy ở frame i; prev=false: như chưa từng đánh
PLAN = """([A,B,i,rel,air,prev])=>{const g=n=>vwAll().find(q=>q[0].vw.g===n), st=stgOf(S.frames[i]), a=fgMan(g(A),i,st,{}), b=fgMan(g(B),i,st,{}), cam=f3Face(a,b)-rel; for(const m of [a,b]){m.cam=cam; if(!prev) m.prev=null;}
  const P=air?afPlan(a,b,{...afClean({}),fps:30,uid:'t'}):fgPlan(a,b,[{by:'a',atk:'palm',re:'block'}],{fps:30,uid:'t'}); return {lead:P.lead.a, kept:a.lead, prev:a.prev};}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = await b.new_page(viewport={'width': 1280, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        await pg.goto('http://localhost:9109/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        q = await ev("()=>[90,270,450,-90,0,180,360,3,-3,NaN].map(y=>fgLeadForYaw(y)).join('')"); ok(q == 'RLRLLLLRLL', f'chưa có chân cũ: quay phải → R, quay trái → L, thẳng trục → L ({q})')
        q = await ev("()=>[0,360,180,5,-5,175,NaN,12,-12,90,270].map(y=>['L','R'].map(s=>fgLeadForYaw(y,s)).join('')).join(' ')"); ok(q == 'LR LR LR LR LR LR LR RR LL RR LL', f'gần trục thì giữ chân cũ, quay hẳn sang bên thì đổi ({q})')
        await ev("createProject(1280,720,'chan dan')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 330); await pg.wait_for_timeout(450); await ev("histFlush()")
        r = await ev("async o=>JSON.parse(JSON.stringify(await FrameStudioFight3D.createFight(o)))", {'motion': 'grounded', 'fighterA': A, 'fighterB': B, 'frameId': F0, 'fps': 30, 'beats': [{'by': 'a', 'attack': 'palm', 'reaction': 'block'}]}); ok(r['ok'], 'dựng đoạn đầu')
        i = await ev("S.frames.length-1"); q = await ev(PLAN, [A, B, i, -90, False, True]); ok(q['kept'] == 'R' and q['lead'] == 'R', 'đánh tiếp ngay: giữ chân đang dẫn dù máy đã quay')
        await ev("async ([A,i])=>{const k=r3KeyOf(S.frames[i],A); await r3Write(vwAll().find(q=>q[0].vw.g===A),[[i,{...k,x:k.x-40}]]);}", [A, i])
        for air, t in ((False, 'đánh trên đất'), (True, 'không chiến')):
            q = {(n, v): await ev(PLAN, [A, B, i, n, air, v]) for n in (4, -4, 30, -30) for v in (True, False)}
            ok(q[4, True]['kept'] is None and q[4, True]['prev'] == 'R', f'{t}: đã dời người nên không nối đoạn, còn nhớ chân cũ')
            ok([q[n, True]['lead'] for n in (4, -4)] == ['R', 'R'] and [q[n, False]['lead'] for n in (4, -4)] == ['R', 'L'], f'{t}: máy nhích qua trục 4 độ không đổi chân')
            ok([q[n, True]['lead'] for n in (30, -30)] == ['R', 'L'], f'{t}: quay hẳn sang trái thì đổi chân')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
