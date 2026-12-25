import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9613'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# ⏱ Khoảng chuyển giữa hai thế: bóng mờ trước / sau, chạy lặp 1× 0,5× 0,25×, khoá riêng lấy đà / chạm / thu thế, đổi lấy đà giữ mốc chạm đã khoá,
# hai khoá vướng nhau thì chỉ đúng hai mốc. Chỉ thời lượng frame đổi, dáng và xương không đổi. Nhân vật thử vẽ bằng code, dự án thử riêng.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
READY = """async()=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g; await selectFrame(5);
  const R=await FrameStudioFight3D.createFight({motion:'grounded',fighterA:R25.A,fighterB:R25.B,fps:24,beats:[{by:'a',attack:'palm',reaction:'block'},{by:'b',attack:'finger',reaction:'dodge'}]}); return [R.ok,'g'+R25.A,'g'+R25.B];}"""
POSE = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.pp,f.ppK,f.r3,f.lip,f.ps,f.kb]),S.pp.parts.map(p=>[p.id,p.rj,p.al,p.st])])"
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.nh,f.pp,f.r3]),S.audio,undoStack.length])"
SMALL = "()=>[...document.querySelectorAll('.r3Dlg button,.r3Dlg select,.r3Dlg input,#ntBar')].filter(e=>e.offsetHeight&&(e.offsetHeight<44||e.offsetWidth<44)).map(e=>e.id||e.textContent)"
MARKS = "()=>Object.fromEntries(Object.entries(ntMarks()).map(([k,q])=>[k,[q.i,q.t,q.m.lk??null]]))"
near = lambda a, b, e=1e-6: abs(a - b) <= e
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, has_touch=True, accept_downloads=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def boot():
            await pg.goto('http://localhost:9613/index.html'); await pg.wait_for_timeout(700)
            if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        async def opened(): await ev("()=>{window._d=menuRun('stancegap');}"); await pg.wait_for_selector('#ntCv'); await pg.wait_for_function("NTD&&NTD.pics&&NTD.baseAt!==null")
        async def shut(): await pg.tap('.r3Dlg>.btns .btn'); await pg.wait_for_function("!NTD")
        async def do(sel):
            n = await ev("undoStack.length"); await pg.tap(sel); await pg.wait_for_function(f"undoStack.length==={n}+1&&!NTD.busy"); return await ev(MARKS)
        async def setlen(k, v): await pg.fill(f'#ntL{k}', v); await pg.dispatch_event(f'#ntL{k}', 'change'); await pg.wait_for_function("!NTD.busy"); await pg.wait_for_timeout(60)
        async def undo1(): await pg.tap('#ntUndo'); await pg.wait_for_function("!NTD.busy"); await pg.wait_for_timeout(60)
        await boot(); await ev("createProject(1280,720,'khoang chuyen')"); await pg.wait_for_function("W===1280&&H===720"); await ev("()=>{window._d=menuRun('stancegap');}"); await pg.wait_for_selector('text=Chưa có nhân vật ghép nào'); await pg.click('text=Đã hiểu')
        await ev(FIX); await ev("R25.seed()"); r, A, B = await ev(READY); ok(r, 'dựng đoạn đánh thử 2 lượt'); await pg.wait_for_timeout(500); await ev("histFlush()")
        # mốc đọc ra từ đoạn đánh 3D, chưa ghi gì
        L = await ev("nhList().map(q=>[q.m.b,q.m.c,q.m.k,q.m.a,q.i,q.src])"); beats = await ev("nhBeats().map(q=>[q.b,q.i,Object.keys(q.who).length])")
        ok(len(beats) == 2 and all(q[2] == 2 for q in beats) and len(L) == 12 and all(q[5] == 'r3' for q in L) and {q[3] for q in L} == {'atk', 'block', 'dodge'} and not await ev("S.frames.some(f=>f.nh)"), f'tự nhận 2 lượt, mỗi vai đủ 3 mốc, dự án chưa có gì mới {beats}')
        ok(await ev("()=>{const f=S.frames.find(f=>Object.values(f.r3||{}).some(k=>k.ev)),g=Object.keys(f.r3).find(g=>f.r3[g].ev),e=f.r3[g].ev,k=e.kind; e.kind='miss'; const a=nhDerived().filter(q=>q.m.b===e.id).map(q=>q.m.a); e.kind=k; return a.length>0&&a.every(v=>v==='miss');}"), 'đánh hụt: không vai nào bị ghi là trúng đòn')
        # xem: chạy lặp, tốc độ, bóng mờ. Không đổi dự án
        s0 = await ev(SIG); await opened(); m = await ev(MARKS); ok(set(m) == {'ant', 'hit', 'rec'} and await ev("NTD.a") == m['ant'][0] and await ev("NTD.z") == m['rec'][0], 'mở bảng: chọn lượt gần nhất, đoạn chạy = lấy đà tới thu thế')
        ok(await ev("[...document.querySelectorAll('[data-ntsp]')].map(b=>b.textContent).join()") == '1×,0,5×,0,25×', 'đủ 3 tốc độ'); ok(await ev("NTD.play"), 'mở ra là chạy lặp ngay')
        for sp in ('1', '0.5', '0.25'):
            await pg.tap(f'[data-ntsp="{sp}"]'); v = await ev("()=>new Promise(res=>{const D=NTD; D.t=D.t0; D.loops=0; const a=performance.now(); let sum=0,last=D.t; const go=()=>{const d=D.t-last; if(d>0) sum+=d; last=D.t; if(performance.now()-a<900) requestAnimationFrame(go); else res([sum/(performance.now()-a)*1000,D.t>=D.t0&&D.t<D.t1]);}; requestAnimationFrame(go);})")
            ok(abs(v[0] / float(sp) - 1) < 0.3 and v[1], f'tốc độ {sp}×: đúng nhịp ({v[0]:.2f} s phim mỗi giây)')
        ok(await ev("()=>new Promise(res=>{const D=NTD; D.sp=1; D.loops=0; D.t=D.t1-0.05; setTimeout(()=>res(D.loops>=1&&D.play&&D.t<D.t1-0.05),400);})"), 'hết đoạn thì quay lại đầu đoạn')
        await pg.tap('#ntPlay'); await ev("ntSeek(document.querySelector('#ntCv').closest('.ov'),ntMarks().hit.t)"); pic = "()=>document.querySelector('#ntCv').toDataURL()"
        both = await ev(pic); await pg.tap('#ntGa'); one = await ev(pic); await pg.tap('#ntGz'); none = await ev(pic); await pg.tap('#ntGa'); two = await ev(pic); await pg.tap('#ntGz'); ok(len({both, one, none, two}) == 4 and await ev(pic) == both, 'bật tắt riêng bóng trước, bóng sau')
        g = await ev("()=>{const c=k=>{const p=NTD.pics[k],d=p.getContext('2d').getImageData(0,0,p.width,p.height).data;let n=0,r=0,b=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>200){n++;r+=d[i];b+=d[i+2];}return [n,r/n,b/n];};return [c('a'),c('z')];}"); ok(g[0][0] > 500 and g[1][0] > 500 and g[0][2] > g[0][1] and g[1][1] > g[1][2], f'bóng trước màu xanh, bóng sau màu cam, đều có hình {[round(x[0]) for x in g]}')
        ok(await ev("()=>{const D=NTD,r=bthShown(D.ch,S.frames[ntAt(D.t)]);return !!r;}") and await ev("()=>{const a=document.querySelector('#ntCv').getBoundingClientRect();return a.width>300&&a.height>200;}"), 'người đang chạy vẫn hiện')
        await pg.tap('#ntFull'); ok(await ev("NTD.full") and await ev(pic) != both, 'xem cả khung'); await pg.tap('#ntFull')
        box = await pg.locator('#ntBar').bounding_box(); await pg.touchscreen.tap(box['x'] + 14 + 1, box['y'] + 30); ok(await ev("ntAt(NTD.t)===NTD.a"), 'chạm thanh giờ để tua'); await pg.tap('#ntNext'); ok(await ev("ntAt(NTD.t)===NTD.a+1"), 'nút tới 1 frame')
        await pg.tap('[data-nts="ant"]'); ok(await ev("[NTD.a,NTD.z]") == [m['ant'][0], m['hit'][0]], 'chỉ xem chặng lấy đà → chạm'); await pg.tap('[data-nts="all"]')
        ok(await ev(SIG) == s0, 'xem, tua, đổi tốc độ, bật tắt bóng: dự án không đổi gì'); ok((await ev("FrameStudio3D.removeKeys('x',[1]).then(r=>r.error&&r.error.code)")) == 'BUSY', 'bảng đang mở: API ngoài báo BUSY')
        # khoá riêng từng mốc, đổi lấy đà giữ mốc chạm
        pose = await ev(POSE); await ev("()=>{S.audio={...(S.audio||{}),sfx:[...((S.audio||{}).sfx||[]),{id:'zz1',kind:'whoosh',frameId:S.frames[ntMarks().hit.i-3].id,dt:0.02,vol:1},{id:'zz2',kind:'whoosh',frameId:S.frames[ntMarks().hit.i].id,dt:0.01,vol:1}]}; histRebase();}")
        dts = "()=>S.audio.sfx.filter(c=>/^zz/.test(c.id)).map(c=>[c.dt,S.frames.find(f=>f.id===c.frameId).dur])"; d0 = await ev(dts); film = await ev("frameStartTimes().at(-1)"); foe0 = await ev("c=>nhList(c).map(q=>[q.m.b,q.m.k,q.t])", B)
        v = await do('[data-ntlock="hit"]'); ok(near(v['hit'][2], v['hit'][1]) and v['ant'][2] is None and v['rec'][2] is None and await ev("S.frames.flatMap(f=>f.nh||[]).length") == 1, 'khoá riêng mốc chạm, chỉ mốc đó được ghi')
        for w in ('1,2', '0,5', '0,9'):
            await setlen('ant', w); q = await ev(MARKS); ok(near(q['hit'][1], v['hit'][1]) and near(q['hit'][1] - q['ant'][1], float(w.replace(',', '.'))) and near(q['rec'][1], v['rec'][1]) and near(await ev("frameStartTimes().at(-1)"), film), f'lấy đà {w} s: mốc chạm đã khoá đứng đúng {q["hit"][1]:.4f} s, phim không dài ra')
        ok(await ev(POSE) == pose, 'chỉ thời lượng frame đổi: dáng, xương, góc khớp, chiều dài y nguyên'); ok(await ev("S.frames.every(f=>f.dur>=10)"), 'không frame nào quá ngắn')
        d1 = await ev(dts); ok(near(d1[0][0] / d1[0][1], d0[0][0] / d0[0][1], 1e-4) and near(d1[1][0], d0[1][0]), 'tiếng động đi cùng hình của nó'); ok(near([x for x in await ev("c=>nhList(c).map(q=>[q.m.b,q.m.k,q.t])", B) if x[1] == 'hit'][0][2], [x for x in foe0 if x[1] == 'hit'][0][2]), 'mốc đỡ của vai kia vẫn trùng lúc chạm')
        for _ in range(3): await undo1()
        ok(near((await ev(MARKS))['ant'][1], v['ant'][1]) and await ev(dts) == d0, 'mỗi lần đổi là 1 bước, hoàn tác về y như cũ')
        # hai khoá vướng nhau: không đổi gì, chỉ đúng hai mốc, chọn mốc nào được dời
        v = await do('[data-ntlock="ant"]'); s1 = await ev(SIG); await setlen('ant', '1,2'); ok(await ev(SIG) == s1, 'hai khoá vướng nhau: chưa đổi gì')
        t = await pg.inner_text('.ntClash'); li = await ev("[...document.querySelectorAll('.ntClash li span')].map(e=>e.textContent)"); ok(len(li) == 2 and 'Lấy đà' in li[0] and 'Chạm' in li[1] and str(v['ant'][0] + 1) in li[0] and str(v['hit'][0] + 1) in li[1] and 'Tiểu hiệp' in li[0], f'chỉ đúng hai mốc: {li}')
        ok(await ev("[...document.querySelectorAll('[data-ntfree]')].map(e=>e.textContent)") == ['Mở khoá Lấy đà rồi đổi', 'Mở khoá Chạm rồi đổi'], 'cho chọn mở khoá mốc nào'); await pg.locator('.r3Dlg').screenshot(path='khoang_chuyen_vuong.png')
        await pg.tap('[data-ntcgo="0"]'); ok(await ev("ntAt(NTD.t)") == v['ant'][0], 'Xem: nhảy tới mốc vướng'); await pg.tap('#ntNo'); ok(await ev(SIG) == s1 and not await pg.locator('.ntClash').count(), 'giữ nguyên: đóng cảnh báo')
        await setlen('ant', '1,2'); q = await do('[data-ntfree]:nth-of-type(2)'); ok(q['hit'][2] is None and near(q['ant'][1], v['ant'][1]) and near(q['hit'][1], v['ant'][1] + 1.2) and near(q['ant'][2], v['ant'][2]), 'mở khoá Chạm: lấy đà đứng yên, lúc chạm dời, 1 bước'); await undo1(); ok(await ev(MARKS) == v, 'hoàn tác 1 lần: cả khoá lẫn giờ trở lại')
        await setlen('ant', '1,2'); q = await do('[data-ntfree]:nth-of-type(1)'); ok(near(q['hit'][1], v['hit'][1]) and near(q['ant'][1], v['hit'][1] - 1.2) and q['ant'][2] is None and q['hit'][2] is not None, 'mở khoá Lấy đà: lúc chạm đứng yên, lấy đà sớm hơn'); await undo1()
        await setlen('ant', '60'); ok(await pg.locator('.ntClash').count() == 1, 'dài quá phim: báo vướng'); await pg.tap('#ntNo')
        # thu thế: khoá riêng, chạm đứng yên
        await setlen('rec', '1'); q = await ev(MARKS); ok(near(q['hit'][1], v['hit'][1]) and near(q['rec'][1], v['hit'][1] + 1) and near(q['ant'][1], v['ant'][1]), 'đổi thu thế: lấy đà, chạm đứng yên'); await undo1()
        await do('[data-ntlock="rec"]'); await setlen('rec', '1'); li = await ev("[...document.querySelectorAll('.ntClash li span')].map(e=>e.textContent)"); ok('Chạm' in li[0] and 'Thu thế' in li[1], 'khoá chạm + thu thế: chỉ hai mốc đó'); await pg.tap('#ntNo')
        # công cụ khác làm mốc lệch: báo và đưa về được
        await shut(); await ev("async()=>{await ppSnapStep(()=>{for(const f of S.frames.slice(0,20)) f.dur+=10;});}"); await opened(); q = await ev(MARKS); ok(near(q['hit'][1] - q['hit'][2], 0.2) and await pg.locator('[data-ntback]').count() == 3, 'công cụ khác làm lệch: hiện chỗ đã khoá và chỗ hiện tại')
        for k in ('ant', 'hit', 'rec'): await pg.tap(f'[data-ntkeep="{k}"]'); await pg.wait_for_function("!NTD.busy"); await pg.wait_for_timeout(50)
        ok(not await pg.locator('[data-ntback]').count(), 'khoá ở chỗ mới'); await shut()
        # lưu, mở lại, ZIP
        await ev("async()=>{await ppSnapStep(()=>{S.cur=0; S.frames.splice(160); S.frames.splice(0,110);}); await selectFrame(0);}")   # phim ngắn lại cho lưu / ZIP nhanh
        nh = await ev("S.frames.map(f=>[f.nh||0,f.dur])"); await ev("async()=>{histFlush(); await saveProject();}"); await pg.wait_for_function("!saving&&!saveAgain", timeout=15000); await boot(); await pg.wait_for_function(f"S.frames.length==={len(nh)}", timeout=15000); ok(await ev("S.frames.map(f=>[f.nh||0,f.dur])") == nh, 'lưu + mở lại: mốc, khoá, thời lượng còn nguyên')
        # frame chưa có mốc: tự đặt 3 mốc; nhãn lạ vẫn giữ; dữ liệu hỏng không làm lỗi
        await ev("async()=>{await ppSnapStep(()=>{for(const f of S.frames){f.nh=undefined;} S.frames[2].nh=[null,{id:1},{id:'q',c:'x',k:'zzz',b:'b'},{id:'w',c:'gone',k:'hit',b:'b9',a:'dac-biet'}];});}"); ok(await ev("nhList('gone').map(q=>q.m.a)") == ['dac-biet'], 'dữ liệu hỏng bị bỏ qua, nhãn lạ giữ nguyên')
        await opened(); await pg.select_option('#ntB', '+'); await pg.fill('#ntA', '2'); await pg.dispatch_event('#ntA', 'change'); await pg.fill('#ntZ', '6'); await pg.dispatch_event('#ntZ', 'change'); ok(await ev("[NTD.a,NTD.z]") == [1, 5], 'chọn hai thế bất kỳ theo số frame')
        ov = "document.querySelector('#ntCv').closest('.ov')"
        for k, i in (('ant', 1), ('hit', 3), ('rec', 5)): await ev(f"ntSeek({ov},NTD.T[{i}])"); q = await do(f'[data-ntput="{k}"]')
        ok([q[k][0] for k in ('ant', 'hit', 'rec')] == [1, 3, 5], 'tự đặt đủ 3 mốc'); await ev(f"ntSeek({ov},NTD.T[4])"); n = await ev("undoStack.length"); await pg.tap('[data-ntput="ant"]'); await pg.wait_for_timeout(100); ok(await ev("undoStack.length") == n, 'mốc sai thứ tự: không nhận')
        await do('[data-ntlock="hit"]'); t0 = (await ev(MARKS))['hit'][1]; await setlen('ant', '0,1'); q = await ev(MARKS); ok(near(q['hit'][1], t0) and near(q['hit'][1] - q['ant'][1], 0.1), 'mốc tự đặt: đổi lấy đà vẫn giữ lúc chạm')
        # 4 cỡ màn hình
        for w, h in ((1280, 800), (800, 1280), (768, 1024), (1024, 768)):
            await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(250); ok(not await ev(SMALL) and await ev("document.documentElement.scrollWidth<=innerWidth&&(()=>{const d=document.querySelector('.r3Dlg');return d.scrollWidth<=d.clientWidth+1;})()"), f'{w}×{h}: nút ≥ 44 px, không tràn ngang {await ev(SMALL)}')
            await ev("()=>{for(const q of ['#ntBody','.r3Dlg']){const e=document.querySelector(q);e.scrollTop=e.scrollHeight;}}"); await pg.wait_for_timeout(100); ok(await ev("()=>{const r=document.querySelector('#ntCv').getBoundingClientRect(),b=document.querySelector('#ntBar').getBoundingClientRect();return r.top>=-2&&b.bottom<=innerHeight&&r.height>150;}"), f'{w}×{h}: cuộn tới cuối vẫn thấy hình và thanh giờ'); await ev("()=>{document.querySelector('.r3Dlg').scrollTop=0;document.querySelector('#ntBody').scrollTop=0;}"); await pg.screenshot(path=f'khoang_chuyen_{w}x{h}.png')
        await shut(); z = await ev("JSON.stringify(S.frames.map(f=>[f.nh||0,f.dur]))")
        old = await ev("curProjId"); await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=90000)
        async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
        path = await (await dl.value).path(); await pg.wait_for_timeout(300)
        await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'t.zip',{type:'application/zip'}));}", base64.b64encode(open(path, 'rb').read()).decode()); await pg.wait_for_function("o=>curProjId!==o&&S.frames.length>20", arg=old, timeout=90000); ok(await ev("JSON.stringify(S.frames.map(f=>[f.nh||0,f.dur]))") == z, 'ZIP: mốc và khoá đi theo')
        print('ERR', errs); await b.close()
        if errs: raise SystemExit(1)
asyncio.run(main())
