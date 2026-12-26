import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9709'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🦶 R13: thế đứng riêng theo góc. Phần chung y như cũ (dự án v1 không đổi), góc riêng chỉ có tác dụng khi nhân vật vào thế ở góc đó
# (đo khoảng cách 2 đế trong keyframe, cả 🦶 và 🕊), lưu / mở lại / ZIP / hoàn tác giữ đủ, view sai thì không ghi gì.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
READY = """async()=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); const A=ppPart(R25.a.root[0]).vw.g, B=ppPart(R25.b.root[0]).vw.g;
  await selectFrame(5); await r3Write(vwGroup(R25.a.root[0]),[[5,{v:1,yaw:90,x:475,y:640,h:0,s:330,p:{},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[5,{v:1,yaw:270,x:805,y:640,h:0,s:264,p:{},e:'inout'}]]); histFlush(); return [A,B,S.frames[5].id];}"""
ST = "()=>JSON.stringify(S.pp.parts.filter(p=>p.st).map(p=>p.st))"
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.pp,f.r3,f.lip]),S.pp.parts.map(p=>[p.id,p.st||null]),undoStack.length])"
# khoảng cách 2 đế (phần chiều cao) và góc hình đang hiện của mỗi người ở frame thế thủ
FEET = "([id,L])=>{const f=S.frames.find(q=>q.id===id); return L.map(g=>{const k=r3KeyOf(f,g), T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)); return [Math.hypot(k.g.L.X-k.g.R.X,k.g.L.Z-k.g.R.Z)/k.s, vwAngleOf(vwKindOn(f,T))];});}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = await b.new_page(viewport={'width': 1280, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def api(fn, *a): return await ev("async([n,a])=>JSON.parse(JSON.stringify(await FrameStudioFight3D[n](...a)))", [fn, list(a)])
        async def length(g, *view): r = await api('getStance', g, *view); s = r['stances'][0]; return s['values']['length'], s['own']
        await pg.goto('http://localhost:9709/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'the dung')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY); await pg.wait_for_timeout(450); await ev("histFlush()")
        base = {'motion': 'grounded', 'fighterA': A, 'fighterB': B, 'frameId': F0, 'start': 'guard', 'beats': [{'by': 'b', 'attack': 'finger', 'reaction': 'miss'}]}
        async def feet():
            r = await api('createFight', base); ok(r['ok'], f"dựng được {r.get('error') or ''}"); q = await ev(FEET, [r['addedFrameIds'][0], [A, B]]); await ev("undo()"); return q
        d0 = await length(A); f0 = await feet(); ok([q[1] for q in f0] == [90, 270], f'góc đang hiện {[q[1] for q in f0]}')
        # dự án cũ v1: đọc đúng, không bị ghi lại; sửa phần chung vẫn ra v1
        await ev("g=>{vwAll().find(q=>q[0].vw.g===g).forEach(r=>{r.st={v:1,stagger:{length:.38}};}); scheduleSave(); histFlush();}", A); v1 = await ev(ST)
        ok(await length(A) == (.38, True) and await length(A, 90) == (.38, False) and await ev(ST) == v1, 'dự án cũ v1: mọi góc dùng phần chung, dữ liệu không đổi')
        f1 = await feet(); ok(f1[0][0] > f0[0][0] + .02 and abs(f1[1][0] - f0[1][0]) < 1e-6, f'thế chung v1 vẫn có tác dụng khi dựng ({f0[0][0]:.3f} → {f1[0][0]:.3f})')
        await api('setStance', A, 'stagger', {'drop': .06}); q = await ev("g=>vwAll().find(q=>q[0].vw.g===g)[0].st", A); ok(q == {'v': 1, 'stagger': {'length': .38, 'drop': .06}}, f'sửa phần chung: vẫn ghi dạng cũ {q}')
        # góc khác góc đang hiện: không đổi gì; đúng góc: đổi
        r = await api('setStance', A, 'stagger', {'length': .55}, 0); ok(r['ok'] and r['view'] == 0 and r['own'] and await length(A) == (.38, True), 'sửa riêng góc 0°, phần chung giữ nguyên'); f2 = await feet(); ok(abs(f2[0][0] - f1[0][0]) < 1e-6, f'góc 0° không hiện nên thế ở 90° không đổi ({f2[0][0]:.3f})')
        u = await ev("undoStack.length"); r = await api('setStance', A, 'stagger', {'length': .5}, 90); ok(r['ok'] and await ev("undoStack.length") == u + 1, 'sửa riêng góc 90° = 1 bước hoàn tác'); f3 = await feet(); ok(f3[0][0] > f2[0][0] + .04, f'góc 90° đang hiện: 2 chân rộng ra ({f2[0][0]:.3f} → {f3[0][0]:.3f})')
        q = await ev("g=>vwAll().find(q=>q[0].vw.g===g).map(r=>r.st)", A); ok(all(x == {'v': 2, 'stagger': {'length': .38, 'drop': .06}, 'views': {'0': {'stagger': {'length': .55}}, '90': {'stagger': {'length': .5}}}} for x in q), f'chỉ lưu số khác phần chung {q[0]}')
        # máy quay 90°: cùng nhân vật nhưng hình đang hiện là góc 0° → dùng số của góc 0°
        await ev("async id=>{const i=S.frames.findIndex(f=>f.id===id), c=c3Fit(i,vwAll().map(g=>vwShown(S.frames[i],g).id),90,1,0,i); await ppSnapStep(()=>{c3Stage(i); S.frames[i].c3=c3Norm(c,'hold'); c3Bake(i,{force:true});});}", F0); f4 = await feet(); ok(f4[0][1] == 0 and f4[0][0] > f3[0][0] + .01, f'máy ở 90°: hiện góc {f4[0][1]}°, dùng số của góc đó ({f4[0][0]:.3f})'); await ev("undo()")
        # phần chung đổi: góc riêng chỉ giữ số của nó; ghi về đúng thế gốc của app vẫn là số riêng
        await api('setStance', A, 'stagger', {'drop': .1}); r = await api('getStance', A, 90); q = r['stances'][0]['values']; ok(q['drop'] == .1 and q['length'] == .5 and r['ownViews'] == [0, 90], 'phần chung đổi thì góc riêng theo, trừ số đã chỉnh')
        await api('setStance', A, 'stagger', {'length': d0[0]}, 90); ok(await length(A, 90) == (d0[0], True) and await length(A) == (.38, True), 'góc riêng đặt lại bằng thế gốc của app dù phần chung khác'); await ev("undo()"); ok((await length(A, 90))[0] == .5, 'hoàn tác')
        # tên góc và số dạng chữ = cùng một góc
        ok(await length(A, 'sideR') == await length(A, '90') == await length(A, 90), "90, '90' và 'sideR' là một góc")
        # 🕊 không chiến dùng cùng bộ số
        q = await ev("([a,b,i])=>{const st=c3StageOf(i), G=g=>vwAll().find(q=>q[0].vw.g===g), go=v=>{const M=fgMan(G(a),i,st,{}); if(!v) M.views={}; const k=afPlan(M,fgMan(G(b),i,st,{}),{start:'guard'}).keys.a[0]; return Math.hypot(k.g.L.X-k.g.R.X,k.g.L.Z-k.g.R.Z)/M.s;}; return [go(false),go(true)];}", [A, B, 5]); ok(q[1] > q[0] + .04, f'🕊 không chiến cũng theo góc ({q[0]:.3f} → {q[1]:.3f})')
        # sai đầu vào: báo, không ghi
        s0 = await ev(SIG); bad = [await api('setStance', A, 'stagger', {'length': .3}, v) for v in (30, 360, -45, '', 'xxx', '__proto__', True, {}, [90])] + [await api('getStance', A, 33)]; ok(all(not x['ok'] and x['error']['code'] == 'INVALID_ARGUMENT' for x in bad) and await ev(SIG) == s0, 'góc không có trong 8 góc: báo lỗi, không ghi gì')
        # lưu, mở lại, ZIP
        want = await ev(ST); await ev("saveNow()"); await pg.reload(); await pg.wait_for_function("typeof S!=='undefined'&&S.pp&&S.pp.parts.some(p=>p.st)", timeout=20000); await pg.wait_for_timeout(600); ok(await ev(ST) == want and (await length(A, 90)) == (.5, True), 'lưu rồi mở lại app: còn đủ')
        await ev("()=>{document.querySelectorAll('.ov').forEach(o=>o.remove()); window.deliverFile=async b=>{window.__zip=b; return true;}; void exportZip();}"); await pg.click('.ov:last-child .btns >> text=Lưu file ZIP', timeout=30000); await pg.wait_for_function("window.__zip");
        await ev("async()=>{const z=window.__zip; window.__pid=curProjId; await importZip(new File([z],'the-dung.zip')); }"); await pg.wait_for_function("curProjId!==window.__pid&&S.pp&&S.pp.parts.some(p=>p.st)", timeout=30000); await pg.wait_for_timeout(500); ok(await ev(ST) == want, 'xuất ZIP rồi mở: còn đủ')
        # bỏ góc riêng: về phần chung, dữ liệu về dạng v1
        g = await ev("()=>vwAll().find(q=>q[0].st)[0].vw.g"); [await api('setStance', g, 'stagger', None, a) for a in (0, 90)]; q = await ev("g=>vwAll().find(q=>q[0].vw.g===g)[0].st", g); ok(q['v'] == 1 and 'views' not in q and await length(g, 90) == (.38, False), f'bỏ hết góc riêng: về phần chung {q}')
        await b.close(); print('ERR', errs)
        if errs: raise SystemExit(1)
asyncio.run(main())
