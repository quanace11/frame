import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, json, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9703'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🎥 Võ thuật có trọng lượng khi máy quay xoay: 45 / 90 / 135° hai chiều, vừa đánh vừa xoay thêm 30°. Đế chân so với điểm neo chiếu lại,
# tay chạm đúng chỗ ở mọi góc, điểm chân trong cảnh không bao giờ tự dời, gợi ý góc rõ hơn khi 2 bàn chân che nhau.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
# đứng cách nhau gap px, mặt nhìn nhau, bật Tự lật góc đối diện
READY = """async gap=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g;
  await selectFrame(5); await r3Write(vwGroup(R25.a.root[0]),[[5,{v:1,yaw:90,x:640-gap/2,y:640,h:0,s:330,p:{},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[5,{v:1,yaw:270,x:640+gap/2,y:640,h:0,s:264,p:{},e:'inout'}]]); histFlush(); return [R25.A,R25.B,S.frames[5].id];}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def fight(fn, *a): return await ev("async([n,a])=>JSON.parse(JSON.stringify(await FrameStudioFight3D[n](...a)))", [fn, list(a)])
        async def back(n=1):
            for _ in range(n): await ev("undo()")
        def near(m, t, sole=2, touch=5):
            ok(m['ok'] and not m['errors'] and m['soleLock']['max'] <= sole and m['lockedPhases'] > 1, f"{t}: đế khoá lệch nhiều nhất {m['soleLock']['max']:.3f} px (frame {m['soleLock'].get('frame')}), mép đế {m['soleEdge']['max']:.2f} px, {m['lockedPhases']} pha khoá / {m['frames']} frame")
            ok(m['contact']['max'] <= touch, f"{t}: điểm chạm lệch nhiều nhất {m['contact']['max']:.3f} px (frame {m['contact'].get('frame')}, {m['contact']['n']} frame chạm)")
        await pg.goto('http://localhost:9703/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'vo thuat')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 330); await pg.wait_for_timeout(450); await ev("histFlush()")
        base = {'motion': 'grounded', 'fighterA': A, 'fighterB': B, 'frameId': F0, 'fps': 20, 'speed': 1.5, 'start': 'guard', 'leadFrames': 0, 'tailFrames': 4}
        T = [{'by': 'a', 'attack': 'palm', 'reaction': 'block'}, {'by': 'b', 'attack': 'finger', 'reaction': 'hit'}]
        r = await fight('createFight', {**base, 'beats': T}); ok(r['ok'], 'dựng 2 lượt'); C = r['contacts']
        # máy quay xoay: bàn chân chỉ đổi theo phép chiếu, không tự dời
        ground = "g=>JSON.stringify(S.frames.map(f=>{const k=r3KeyOf(f,g); return k&&k.g?[k.g.L.X,k.g.L.Z,k.g.R.X,k.g.R.Z]:0;}))"; w0 = [await ev(ground, g) for g in (A, B)]; last = r['addedFrameIds'][-1]
        for deg in (45, 90, 135, -45, -90, -135):
            q = await ev("async([a,b,d])=>JSON.parse(JSON.stringify(await FrameStudioCamera3D.setKeys([{frameId:a,camera:{fit:{angle:d}},ease:'linear'},{frameId:b,camera:{fit:{angle:d+30}},ease:'linear'}])))", [F0, last, deg]); ok(q['ok'], f'máy quay {deg}° → {deg + 30}°'); m = await fight('measure'); near(m, f'máy xoay từ {deg}°'); ok([await ev(ground, g) for g in (A, B)] == w0, f'{deg}°: điểm chân trong cảnh không đổi'); await back()
        seen = await ev("([g,id])=>{const i=S.frames.findIndex(f=>f.id===id), k=r3KeyOf(S.frames[i],g), L=[]; for(let a=0;a<360;a+=15) L.push(fgSeen(k,a)); return [L.filter(q=>q.hidden).length,L.filter(q=>q.hidden).every(q=>q.bestGap>q.gap)];}", [A, last]); ok(0 < seen[0] < 12 and seen[1], f'nhận ra góc 2 bàn chân che nhau ({seen[0]}/24 góc) và gợi ý góc rõ hơn')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
