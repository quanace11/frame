import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9126'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🗡 Kiếm và va chạm (blade-contact.js): mốc chuôi + mũi, hai lưỡi giao nhau GIỮA 2 hình, đỡ / trúng / hụt / khác lớp sâu, tia lửa + tiếng kim loại
# chỉ ở chỗ chạm thật, cảnh báo xuyên đầu / thân, sửa tay (cố ý, xoay quanh chuôi), hoàn tác, lưu, ZIP. Lưỡi được đặt đúng từng đoạn thẳng cho trước.
ERR = []
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
# 2 cầu thủ mẫu, mỗi người 1 kiếm, 6 frame 1/6 s. T.put(frame, 'A'|'B', [chuôi x, y, mũi x, y]) đặt lưỡi mà không đụng tay
SETUP = """async()=>{ await kitAdd(); await kitAdd(); const R=ppRoots().map(p=>p.id); for(let k=0;k<5;k++) addFrame(); await selectFrame(0); S.frames.forEach(f=>{f.dur=160;});
  const ask=window.ppShowAsk; window.ppShowAsk=async()=>null; const W0=[]; for(let k=0;k<2;k++){ await prAdd('sword'); W0.push(ppRoots().filter(p=>p.prop).map(p=>p.id).find(id=>!W0.includes(id))); } window.ppShowAsk=ask;
  const hand=r=>lyrParts(r).find(p=>p.role==='foreR').id;
  window.T={A:W0[0],B:W0[1],ra:R[0],rb:R[1],hands:{A:hand(R[0]),B:hand(R[1])},
    put(i,k,[x0,y0,x1,y1]){ const f=S.frames[i], p=ppPart(T[k]), s=kcShaft(p), h=T.hands[k], M=ppMats(ppPoseFor0(f)), z=Math.hypot(x1-x0,y1-y0)/Math.hypot(s.b.x-s.g.x,s.b.y-s.g.y), a=Math.atan2(y1-y0,x1-x0)-Math.atan2(s.b.y-s.g.y,s.b.x-s.g.x);
      ppQ(f,p.id).tgh={id:h,rel:mMul(mInv(M[h]),mMul(mMul(mT(x0,y0),mR(a)),mMul(mS(z,z),mT(-s.g.x,-s.g.y))))}; delete ppQ(f,p.id).h; f.ver++; },
    all(L){ L.forEach(([a,b],i)=>{T.put(i,'A',a);T.put(i,'B',b); ppLayerSetKey(S.frames[i],T.A,true); ppLayerSetKey(S.frames[i],T.B,true);}); histFlush(); },
    ev(){ return kbScan().events.map(e=>({k:e.kind,i:e.i,dt:e.dt,x:e.x,y:e.y,a:e.a,b:e.b,id:e.id})); } };
  S.frames.forEach(f=>{ for(const r of R) ppOffSet(f,r,0); for(const w of W0) ppOffSet(f,w,0); ppQ(f,R[0]).dx=-W*2; ppQ(f,R[1]).dx=W*.62; ppLayerSetKey(f,R[0],true); ppLayerSetKey(f,R[1],true); f.ver++; }); histFlush(); setTool('puppet'); return [W,H,T.A,T.B]; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 900}); await ctx.add_init_script("setInterval(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')),200)")
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: ERR.append(str(e))); ev = pg.evaluate
        for _ in range(40):
            try: await pg.goto('http://localhost:9126/index.html'); break
            except Exception: await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(700)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        W, H, A, B = await ev(SETUP); cx, cy = W / 2, H * .5; u = W / 10
        ok(A and B and A != B, '2 người, 2 kiếm')
        # hai người đứng ngoài khung: chỉ xét 2 lưỡi. A quét từ trên xuống dưới, B nằm ngang đứng yên
        hi, lo, fl = [cx - 3 * u, cy - 2 * u, cx + u, cy - 2 * u], [cx - 3 * u, cy + 2 * u, cx + u, cy + 2 * u], [cx + 3 * u, cy + .3 * u, cx - u, cy + .3 * u]
        far = [cx + 3 * u, cy - 4 * u, cx + 3 * u, cy - 8 * u]
        await ev("L=>T.all(L)", [[hi, fl]] * 3 + [[lo, fl]] * 3); E = await ev("T.ev()")
        ok(await ev("[2,3].every(i=>{const M=ppMats(ppPoseFor0(S.frames[i]));return kbNear(kbBlade(ppPart(T.A),M),kbBlade(ppPart(T.B),M)).d>100;})"), 'ở cả 2 hình, hai lưỡi cách xa nhau')
        ok([e['k'] for e in E] == ['block'] and E[0]['i'] == 2 and 0 < E[0]['dt'] < .16, f"chạm GIỮA 2 hình: 1 lần đỡ, trong frame 3, giây thứ {E[0]['dt']}")
        ok(abs(E[0]['y'] - (cy + .3 * u)) < .3 * u and cx - 1.2 * u < E[0]['x'] < cx + 1.2 * u, 'điểm chạm nằm trên lưỡi đang đứng yên')
        # kiểm tra phép giao với cách dò dày (độc lập)
        n = await ev("""()=>{let r=7,bad=0,hit=0; const rnd=()=>(r=(r*16807)%2147483647)/2147483647*100, seg=()=>({a:{x:rnd(),y:rnd()},b:{x:rnd(),y:rnd()}}); for(let k=0;k<400;k++){const [a,b,c,d]=[seg(),seg(),seg(),seg()], u=kbCross(a,b,c,d); let v=null; for(let j=0;j<=4000;j++) if(kbNear(kbSegMix(a,b,j/4000),kbSegMix(c,d,j/4000)).d===0){v=j/4000;break;} if(v!==null)hit++; if(v===null? false : u===null||u>v+1e-6||v-u>5e-4) bad++; if(v===null&&u!==null){const z=kbNear(kbSegMix(a,b,u),kbSegMix(c,d,u)).d; if(z>.02)bad++;}} return [bad,hit];}"""); ok(n[0] == 0 and n[1] > 100, f'công thức giao 2 đoạn khớp cách dò 4000 bước ({n[1]} lần chạm)')
        # ✨ tia lửa + tiếng
        q = await ev("kbSync()"); C = await ev("S.audio.sfx.filter(c=>c.kb).map(c=>({f:S.frames.findIndex(f=>f.id===c.frameId),dt:c.dt,k:c.kind,live:!!kbLive(c,frameStartTimes())}))"); ok(q['added'] == 1 and C == [{'f': 2, 'dt': E[0]['dt'], 'k': 'kxclang', 'live': True}], 'đặt 1 tiếng kim loại đúng lúc chạm')
        q = await ev("kbSync()"); ok(q['added'] == 0 and q['kept'] == 1 and await ev("S.audio.sfx.length") == 1, 'bấm lại: không thêm trùng')
        PX = "([i,t,x,y])=>{const c=makeCanvas(W,H),k=c.getContext('2d',{willReadFrequently:true}); kbDraw(k,i,t); const d=k.getImageData(0,0,W,H).data; let n=0,sx=0,sy=0; for(let j=3;j<d.length;j+=4) if(d[j]>20){n++; const q=(j-3)/4; sx+=q%W; sy+=Math.floor(q/W);} return [n, n?Math.hypot(sx/n-x,sy/n-y):0];}"
        at = [E[0]['x'], E[0]['y']]; o = await ev(PX, [2, E[0]['dt'] + .01, *at]); z = [await ev(PX, [2, E[0]['dt'] - .02, *at]), await ev(PX, [5, .1, *at])]; ok(o[0] > 50 and o[1] < W * .03 and z[0][0] == 0 and z[1][0] == 0, f'tia lửa nở đúng điểm chạm (lệch {o[1]:.1f} px), trước và sau đó không có')
        SND = "async()=>{const sr=16000,ac=new OfflineAudioContext(1,sr*2,sr); await scheduleAudio(ac,ac.destination,0,2,0); const b=(await ac.startRendering()).getChannelData(0); let k=0; while(k<b.length&&Math.abs(b[k])<.005)k++; return k<b.length?k/sr:-1;}"
        t = .32 + E[0]['dt']; v = await ev(SND); ok(abs(v - t) < .03, f'nghe thật: tiếng bắt đầu ở {v:.3f} s, chạm ở {t:.3f} s')
        # B rút kiếm ra xa: tiếng + tia lửa cũ im ngay, không cần bấm gì
        await ev("L=>T.all(L)", [[hi, far]] * 3 + [[lo, far]] * 3); await pg.wait_for_timeout(450)
        ok(await ev("T.ev().filter(e=>e.k==='block').length") == 0 and (await ev(PX, [2, E[0]['dt'] + .01, *at]))[0] == 0 and not await ev("!!kbLive(S.audio.sfx[0],frameStartTimes())") and await ev(SND) == -1, 'hai lưỡi không còn chạm: hết tia lửa, tiếng im')
        q = await ev("kbSync()"); ok(q['removed'] == 1 and await ev("S.audio.sfx.length") == 0, 'đặt lại: bỏ tiếng thừa'); await ev("undo()"); ok(await ev("S.audio.sfx.length") == 1, 'hoàn tác 1 bước'); await ev("kbSync()")
        # khác lớp sâu
        await ev("L=>T.all(L)", [[hi, fl]] * 3 + [[lo, fl]] * 3); await ev("()=>{ppPart(T.rb).zd=1; KB.memo=null;}"); E = await ev("T.ev()"); ok([e['k'] for e in E] == ['pass'], 'khác nấc Gần–Xa: lướt qua, không phải đỡ'); ok((await ev("kbSync()"))['added'] == 0, 'lướt qua thì không có tiếng kim loại')
        await ev("()=>{delete ppPart(T.rb).zd; histFlush();}")
        # người dùng đổi loại
        await ev("async()=>{const e=kbScan().events[0]; await kbSetKind(e,'off');}"); ok(await ev("T.ev()[0].k") == 'off' and (await ev("kbSync()"))['added'] == 0, 'tự đổi thành Không tính: không tia lửa, không tiếng'); await ev("undo()"); ok(await ev("T.ev()[0].k") == 'block', 'hoàn tác đổi loại')
        # trúng, hụt, xuyên người: đưa B vào giữa khung
        await ev("()=>{S.frames.forEach(f=>{ppQ(f,T.rb).dx=W*.15;f.ver++;}); histFlush();}")
        bx = await ev("(()=>{const f=S.frames[0],M=ppMats(ppPoseFor0(f)),o={}; for(const r of ['head','torso']){const p=lyrParts(T.rb).find(p=>p.role===r),q=mApply(M[p.id],p.ox+p.c.width/2,p.oy+p.c.height/2),l=mApply(M[p.id],p.ox,p.oy); o[r]=[q.x,q.y,Math.abs(q.x-l.x)];} return o;})()")
        RB = await ev("T.rb"); tx, ty, tw = bx['torso']; hx, hy, hw = bx['head']; L = 4 * u; away = [W + 3 * u, H - 2 * u, W + 3 * u, H - 6 * u]
        up = [tx - tw - L, ty - 2.5 * u, tx - tw - .6 * L, ty - 2.5 * u - .9 * L]; stab = [tx - tw - .55 * L, ty, tx - tw + .5 * tw, ty]
        await ev("L=>T.all(L)", [[up, away]] * 3 + [[stab, away]] + [[up, away]] * 2); E = await ev("T.ev()"); ok('hit' in [e['k'] for e in E] and 'miss' not in [e['k'] for e in E], f"chém tới thân: trúng {[e['k'] for e in E]}"); ok(await ev("kbThrough().length") == 0, 'mũi dừng trong thân lúc chém: không báo xuyên')
        short = [tx - tw - 1.35 * L, ty, tx - tw - .2 * L, ty]; await ev("L=>T.all(L)", [[up, away]] * 3 + [[short, away]] + [[up, away]] * 2); E = await ev("T.ev()"); ok([e['k'] for e in E] == ['miss'], f"vung mà chưa tới: hụt {[e['k'] for e in E]}")
        for z, (x, y, w) in (('head', (hx, hy, hw)), ('torso', (tx, ty, tw))):
            thru = [x - w - 2 * u, y, x + w + 1.5 * u, y]; back = [thru[0] - 2 * w - 4 * u, y, thru[2] - 2 * w - 4 * u, y]; await ev("L=>T.all(L)", [[back, away]] * 2 + [[thru, away]] * 3 + [[back, away]]); w = await ev("kbThrough().map(w=>({i:w.i,k:w.kind,p:w.propId,r:w.targetRootId,ok:w.ok,x:w.x,m:w.msg}))"); I = [q['i'] for q in w]
            ok(w and all(q['k'] == z and q['p'] == A and q['r'] == RB and not q['ok'] for q in w) and {2, 3, 4} <= set(I), f"xuyên {z}: báo đủ các frame {I} ({w[0]['m']})")
        ok(await ev("kbThrough([0]).length") == 0 and await ev("kbThrough([3]).length") == 1, 'lọc theo frame')
        # sửa tay: tay không đổi, chỉ kiếm xoay
        HAND = "()=>JSON.stringify(S.frames.map(f=>Object.entries(f.pp).filter(([k])=>k!==T.A&&k!==T.B)))"; h0 = await ev(HAND); g0 = await ev("(()=>{const M=ppMats(ppPoseFor0(S.frames[3]));return kbBlade(ppPart(T.A),M);})()"); u0 = await ev("undoStack.length")
        await ev("async()=>{const w=kbGroups(kbThrough())[0]; await kbTurn(ppPart(w.propId),w.from,w.to,-75);}"); g1 = await ev("(()=>{const M=ppMats(ppPoseFor0(S.frames[3]));return kbBlade(ppPart(T.A),M);})()")
        ok(await ev(HAND) == h0 and abs(g0['a']['x'] - g1['a']['x']) + abs(g0['a']['y'] - g1['a']['y']) < .01 and await ev("undoStack.length") == u0 + 1 and await ev("kbThrough().length") == 0, 'xoay kiếm −75°: chuôi và mọi tay chân đứng yên, hết xuyên, 1 bước hoàn tác'); await ev("undo()"); ok(await ev("kbThrough().length") >= 3, 'hoàn tác: báo lại')
        # bảng
        await ev("()=>{menuRun('blades');}"); await pg.wait_for_selector('#kbBody'); await pg.screenshot(path='kiem_va_cham.png'); ok(await pg.locator('[data-kbw]').count() == 1, 'bảng: gộp thành 1 dòng cảnh báo'); ok(await ev("[...document.querySelectorAll('#kbBody button,#kbBody select')].every(b=>b.getBoundingClientRect().height>=42)"), 'nút cao từ 42 px')
        await pg.click('[data-kba="turn"]'); await pg.wait_for_selector('#kbTv'); await ev("()=>{const r=document.querySelector('#kbDeg'); r.value=-60; r.dispatchEvent(new Event('input'));}"); await pg.wait_for_timeout(150); await pg.screenshot(path='kiem_xoay.png'); await pg.click('.ov .btns >> text=Huỷ'); await pg.wait_for_selector('[data-kba="ok"]'); await pg.click('[data-kba="ok"]'); await pg.wait_for_selector('[data-kba="un"]'); ok(await ev("kbThrough().every(w=>w.ok)"), 'đánh dấu cố ý ngay trong bảng')
        # hai mốc: kéo chấm mũi
        await pg.click('[data-kbmark="%s"]' % A); await pg.wait_for_selector('#kbCv'); await pg.screenshot(path='kiem_moc.png'); t0 = await ev("kbMarks(ppPart(T.A))"); r = await pg.locator('#kbCv').bounding_box(); s = await ev("(()=>{const p=ppPart(T.A),m=kbMarks(p),k=Math.min(280/p.c.width,300/p.c.height);return [24+(m.b.x-p.ox)*k,24+(m.b.y-p.oy)*k,k];})()")
        await pg.mouse.move(r['x'] + s[0], r['y'] + s[1]); await pg.mouse.down(); await pg.mouse.move(r['x'] + s[0], r['y'] + s[1] + 60, steps=4); await pg.mouse.up(); await pg.click('.ov .btns >> text=Xong'); await pg.wait_for_selector('#kbBody'); t1 = await ev("kbMarks(ppPart(T.A))")
        ok(abs(t1['b']['y'] - t0['b']['y'] - 60 / s[2]) < 3 / s[2] and abs(t1['a']['y'] - t0['a']['y']) < 1, 'kéo chấm mũi: mốc mũi dời, chuôi đứng yên'); ok(await ev("kcShaft(ppPart(T.A)).b.y===kbMarks(ppPart(T.A)).b.y"), 'vệt sáng, đòn đánh, va chạm cùng đọc 1 mốc'); await pg.click('.ov .btns >> text=Đóng'); await ev("undo()")
        # đổi chuôi: vũ khí trượt trong tay cho chuôi mới nằm đúng chỗ cũ
        g = await ev("""async()=>{const p=ppPart(T.A), w=()=>{const M=ppMats(ppPoseFor0(S.frames[1])), s=kcShaft(p); return mApply(M[p.id],s.g.x,s.g.y);}, a=w(), m=p.prop.g; await kbSetMarks(p,{h:[m.x,m.y-.1],t:[.5,0]}); const b=w(); undo(); return Math.hypot(a.x-b.x,a.y-b.y);}"""); ok(g < .01, 'đổi mốc chuôi: chuôi mới vào đúng chỗ tay nắm')
        # cẳng tay ngắn lại theo phối cảnh (chỗ cầm bị xiên): giữa 2 hình vũ khí vẫn nằm trong tay
        g = await ev("""()=>{const A=mMul(mR(.4),[.9,.1,-.8,.7,30,40]), B=mMul(mR(.6),[1,.05,-.7,.75,36,44]), g={x:70,y:300}, d=u=>{const M=kcRelLerp(A,B,u,g), p=mApply(M,g.x,g.y), a=mApply(A,g.x,g.y), b=mApply(B,g.x,g.y); return Math.hypot(p.x-lerp(a.x,b.x,u),p.y-lerp(a.y,b.y,u));}; return [Math.max(...kcRelLerp(A,B,0,g).map((v,k)=>Math.abs(v-A[k]))),Math.max(...kcRelLerp(A,B,1,g).map((v,k)=>Math.abs(v-B[k]))),Math.max(d(.2),d(.5),d(.8))];}"""); ok(max(g) < 1e-6, 'chỗ cầm xiên: 2 đầu đúng y, chuôi không trôi khỏi tay')
        # lưu, mở lại, ZIP
        await ev("()=>{S.frames.forEach(f=>{ppQ(f,T.rb).dx=W*.62;f.ver++;}); histFlush();}"); await ev("L=>T.all(L)", [[hi, fl]] * 3 + [[lo, fl]] * 3); await ev("async()=>{await kbSetMarks(ppPart(T.A),{h:[ppPart(T.A).prop.g.x,ppPart(T.A).prop.g.y],t:[.5,.02]}); await kbSync(); histFlush();}")
        SIG = "()=>JSON.stringify([S.frames.map(f=>f.kb||0),S.pp.parts.filter(p=>p.prop).map(p=>[p.prop.g,p.prop.t,p.prop.a]),S.audio.sfx.map(c=>[S.frames.findIndex(f=>f.id===c.frameId),c.dt,c.kb]),kbScan().events.map(e=>[e.kind,e.i,Math.round(e.dt*100)])])"; s0 = await ev(SIG); ok('"ok"' in s0 and '"block"' in s0, 'có dữ liệu để so')
        await ev("async()=>{histFlush(); await saveProject();}"); await pg.wait_for_function("!saving&&!saveAgain", timeout=30000); await pg.reload(); await pg.wait_for_function("typeof kbScan==='function'&&S.pp&&S.pp.parts.length>4", timeout=20000); await pg.wait_for_timeout(500); s1 = await ev(SIG); print(s0[:900], s1[:900], sep='\n') if s1 != s0 else None; ok(s1 == s0, 'lưu và mở lại: y hệt')
        await ev("()=>{const m=makeZip; window.__d=null; makeZip=f=>{makeZip=m; return window.__d=m(f);}; exportZip();}"); await pg.wait_for_function("!!window.__d", timeout=20000); await pg.wait_for_timeout(400); await pg.keyboard.press('Escape'); await ev("async()=>{await importZip(new File([window.__d],'a.zip'));}"); await pg.wait_for_timeout(1500); s1 = await ev(SIG); ok(s1 == s0, 'ZIP ra rồi vào: y hệt')
        r = await ev("FrameStudioBlades.scan()"); ok(r['ok'] and r['events'][0]['kind'] == 'block', 'API đọc được'); r = await ev("FrameStudioBlades.setKind('x','block')"); ok(r['error']['code'] == 'NOT_FOUND', 'API báo lỗi rõ')
        await b.close()
asyncio.run(main()); srv.kill()
print('ERR', ERR)
if ERR: sys.exit(1)
