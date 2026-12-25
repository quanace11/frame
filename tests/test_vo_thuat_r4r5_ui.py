import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9704'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🦶 Võ thuật có trọng lượng (R4 + R5): bảng tiếng Việt (ngang + dọc), xem trước không đổi dự án, áp dụng = 1 bước, sửa lại đoạn đã dựng,
# lưu + mở lại, ZIP xuất / nhập, video MP4 xuất từ app khớp timeline (đế chân đo trong chính video). Nhân vật thử vẽ bằng code (assets/r25_fixture.js).
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
# đứng cách nhau gap px, mặt nhìn nhau, bật Tự lật góc đối diện
READY = """async gap=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g;
  await selectFrame(5); await r3Write(vwGroup(R25.a.root[0]),[[5,{v:1,yaw:90,x:640-gap/2,y:640,h:0,s:330,p:{},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[5,{v:1,yaw:270,x:640+gap/2,y:640,h:0,s:264,p:{},e:'inout'}]]); histFlush(); return [R25.A,R25.B,S.frames[5].id];}"""
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.r3,f.lip,f.shake,f.flash]),S.pp.parts.map(p=>[p.id,p.st||null]),undoStack.length,S.cur])"

MEAS = "()=>JSON.parse(JSON.stringify(FrameStudioFight3D.measure()))"
R3 = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.r3]),S.pp.parts.filter(p=>p.st).map(p=>p.st)])"
# video xuất ra: hộp màu giày của từng chân (quanh điểm khoá) trong ảnh của VIDEO so với timeline, và so với đầu pha khoá
VIDEO = """async ([g,L])=>{const v=document.createElement('video'); v.muted=true; v.src=URL.createObjectURL(window._r.blob); await new Promise(z=>{v.onloadeddata=z; v.onerror=z; setTimeout(z,8000);}); const T=frameStartTimes(), c=makeCanvas(W,H), x=c.getContext('2d',{willReadFrequently:true}), q=makeCanvas(W,H), y=q.getContext('2d',{willReadFrequently:true}), out=[];
  const box=(x,P)=>{const X=Math.round(P.x)-22,Y=Math.round(P.y)-26,d=x.getImageData(X,Y,44,40).data; let a=99,b=-1,m=-1; for(let p=0;p<d.length;p+=4) if(d[p]<90&&d[p+1]<90&&d[p+2]<100){const u=(p/4)%44; a=Math.min(a,u); b=Math.max(b,u); m=Math.max(m,(p/4/44)|0);} return [X+a,X+b,Y+m];};
  for(const i of L){const f=S.frames[i], k=r3KeyOf(f,g), st=stgOf(f); v.currentTime=(T[i]+T[i+1])/2; await new Promise(z=>{v.onseeked=z; setTimeout(z,3000);}); x.drawImage(v,0,0,W,H); await ensureLoaded(f); y.setTransform(1,0,0,1,0,0); y.fillStyle='#fff'; y.fillRect(0,0,W,H); const bs=makeCanvas(W,H); drawFrameBase(bs.getContext('2d'),f); drawFrameFx(y,i,bs,T[i],0);
    const A=x.getImageData(0,0,W,H).data,B=y.getImageData(0,0,W,H).data; let e=0; for(let p=0;p<A.length;p+=4) e+=Math.abs(A[p]-B[p]); const s=k.g.lead, P=stgProj(st,k.g[s].X,k.g[s].Z,0); out.push({i,e:e/(W*H),v:box(x,P),t:box(y,P),m:k.g[s].m,w:[v.videoWidth,v.videoHeight,v.duration]});} return out;}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, accept_downloads=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        await pg.goto('http://localhost:9704/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'vo thuat')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 330); await pg.wait_for_timeout(450); await ev("histFlush()")
        # bảng: mở từ Menu, kéo thời gian, đổi lựa chọn, 2 cỡ màn hình; dự án không đổi
        s0 = await ev(SIG); await ev("()=>{localStorage.setItem('fs-fightground',JSON.stringify({oa:{lead:'L'},ob:{lead:'R'}})); window._d=menuRun('fightg');}"); await pg.wait_for_selector('#fgCv'); await pg.wait_for_timeout(500); ok(await ev("FGD.oa.lead==='auto'&&FGD.ob.lead==='auto'"), 'bảng mặc định tự chọn chân dẫn theo hướng nhìn, kể cả máy còn nhớ mặc định cũ')
        beats = [[0, 'atk', 'palm'], [0, 're', 'block'], [1, 'by', 'b'], [1, 'atk', 'finger'], [1, 're', 'dodge']]
        while await ev("FGD.beats.length") < 2: await pg.click('#fgAdd')
        for n, k, x in beats: await pg.select_option(f'[data-fg="{k}"][data-n="{n}"]', x)
        ok(await ev("FGD.beats.map(b=>[b.by,b.atk,b.re].join()).join('|')") == 'a,palm,block|b,finger,dodge' and await ev("fgA.value+fgB.value") == A + B, 'chọn người, đòn, phản ứng trong bảng')
        img = "()=>{const c=document.querySelector('#fgCv'); return c.toDataURL().length+c.toDataURL().slice(-4000);}"; i0 = await ev(img); await ev("()=>{const e=document.querySelector('#fgT'); e.value=FGD.plan.marks[0].at; e.dispatchEvent(new Event('input'));}"); await pg.wait_for_timeout(120); i1 = await ev(img); await pg.click('[data-fgv="45"]'); await pg.wait_for_timeout(120); i2 = await ev(img); ok(i0 != i1 != i2, 'kéo thời gian và đổi góc nhìn: hình xem trước đổi')
        small = "()=>[...document.querySelectorAll('.r3Dlg button,.r3Dlg select,.r3Dlg summary')].filter(e=>e.offsetHeight&&e.offsetHeight<42).map(e=>e.id||e.textContent)"
        for w, h in ((1280, 800), (800, 1180)):
            await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(250); q = await ev("()=>{const r=document.querySelector('#fgCv').getBoundingClientRect(), g=document.querySelector('#fgGo').getBoundingClientRect(); return [r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,g.top>=0&&g.bottom<=innerHeight];}"); ok(q == [True, True] and not await ev(small), f'{w}×{h}: thấy đủ hình xem trước và nút Dựng, nút đủ to')
            await pg.screenshot(path=f'vo_thuat_{w}.png')
        await pg.set_viewport_size({'width': 1280, 'height': 800}); ok(await ev(SIG) == s0, 'mở bảng, xem trước: dự án không đổi gì')
        u0 = await ev("undoStack.length"); await pg.click("#fgGo"); await pg.wait_for_function("!FGD&&S.frames.length>100", timeout=60000); await pg.wait_for_timeout(400); await ev("stopPlay()"); n = await ev("S.frames.length"); ok(n > 100 and await ev("undoStack.length") == u0 + 1, f'áp dụng: {n} frame, 1 bước hoàn tác'); m0 = await ev(MEAS); ok(m0['ok'] and m0['soleLock']['max'] <= 2 and m0['contact']['max'] <= 5, f"đế {m0['soleLock']['max']:.3f} px, chạm {m0['contact']['max']:.3f} px")
        # mở lại đoạn đã dựng, đổi rồi hỏi trước khi thay
        await ev("async()=>{await selectFrame(30); window._d=menuRun('fightg');}"); await pg.wait_for_selector('#fgEdit'); ok(await ev("FGD.edit&&FGD.beats.length===2"), 'đứng trong đoạn: mở lại đúng 2 lượt'); await pg.click('[data-fgx="1"]'); await pg.click('#fgGo'); await pg.wait_for_selector('text=Dựng lại >> nth=-1'); ok(await ev("S.frames.length") == n, 'hỏi trước khi thay đoạn có sẵn'); await pg.click('text=Dựng lại >> nth=-1'); await pg.wait_for_function(f"!FGD&&S.frames.length!=={n}", timeout=60000); await pg.wait_for_timeout(400); await ev("stopPlay()"); n2 = await ev("S.frames.length"); await ev("undo()"); ok(n2 < n and await ev("S.frames.length") == n, f'thay đoạn {n} → {n2} frame, hoàn tác 1 lần về như cũ')
        # lưu, mở lại, ZIP
        r0 = await ev(R3); await ev("async()=>{histFlush(); await saveProject();}"); await pg.wait_for_function("!saving&&!saveAgain", timeout=30000); await pg.reload(); await pg.wait_for_timeout(1200)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_function(f"S.frames.length==={n}", timeout=15000); ok(await ev(R3) == r0 and await ev(MEAS) == m0, 'tải lại trang: đoạn đánh và số đo y hệt')
        await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=60000)
        async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
        path = os.path.join(OUT, 'vo_thuat_r4r5.zip'); await (await dl.value).save_as(path); await ev("document.querySelectorAll('.ov').forEach(o=>o.remove())"); old = await ev("curProjId")
        await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'vt.zip',{type:'application/zip'}));}", base64.b64encode(open(path, 'rb').read()).decode()); await pg.wait_for_timeout(800); m1 = await ev(MEAS)
        ok(await ev("curProjId") != old and await ev("S.frames.length") == n and m1['ok'] and abs(m1['soleLock']['max'] - m0['soleLock']['max']) < .01 and abs(m1['contact']['max'] - m0['contact']['max']) < .01, f"ZIP mở lại: {n} frame, đế {m1['soleLock']['max']:.3f} px, chạm {m1['contact']['max']:.3f} px")
        # video
        await ev("()=>{S.xfOpt={...S.xfOpt,vfps:30}; window._r='run'; exportVideo({msg:()=>{},isCancelled:()=>false}).then(r=>window._r=r);}"); await pg.wait_for_function("window._r!=='run'", timeout=100000)
        C = next(e['contactFrame'] for e in await ev("()=>[{contactFrame:S.frames.findIndex(f=>Object.values(f.r3||{}).some(k=>k.ev&&k.ev.kind==='block'))}]")); g = await ev("()=>vwAll()[0][0].vw.g"); L = [C - 6, C - 3, C, C + 2, C + 8, C + 25]; q = await ev(VIDEO, [g, L])
        T0 = await ev("frameStartTimes().at(-1)"); ok(q[0]['w'][:2] == [1280, 720] and abs(q[0]['w'][2] - T0) < .1, f"video {q[0]['w'][0]}×{q[0]['w'][1]}, {q[0]['w'][2]:.2f} s (timeline {T0:.2f} s)")
        ok(all(o['e'] < 4 for o in q) and all(max(abs(a - c) for a, c in zip(o['v'], o['t'])) <= 2 for o in q), f"video khớp timeline: lệch màu nhiều nhất {max(o['e'] for o in q):.2f}/255, giày lệch ≤ 2 px")
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
