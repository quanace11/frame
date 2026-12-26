import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9711'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🥋 Bảng chọn thế: ảnh nhỏ bằng chính nhân vật, lọc, chọn vai, xem thử theo hướng hiện tại, ghim; áp 1 lần (1 frame, 1 vai, 1 bước) tách khỏi sửa mẫu
# dùng chung (không đổi frame nào); màn dọc vẫn thấy tay và chân. Nhân vật thử vẽ bằng code (assets/r25_fixture.js), dự án thử riêng.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
READY = """async()=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g;
  await r3Write(vwGroup(R25.a.root[0]),[[1,{v:1,yaw:90,x:440,y:640,h:0,s:330,p:{},e:'inout'}],[5,{v:1,yaw:90,x:520,y:640,h:0,s:330,p:{armFwdR:60},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[1,{v:1,yaw:270,x:840,y:640,h:0,s:264,p:{},e:'inout'}],[5,{v:1,yaw:270,x:840,y:640,h:0,s:264,p:{armFwdL:40},e:'inout'}]]); await selectFrame(3); histFlush(); return [R25.A,R25.B];}"""
# mọi thứ của dự án
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.r3,f.lip]),S.pp.parts.map(p=>[p.id,p.st||null,p.vw||null]),undoStack.length])"
# phần của 1 nhân vật: dáng, keyframe, lớp phủ của mọi góc trong nhóm, ở mọi frame
ONE = "g=>{const ids=vwAll().find(q=>q[0].vw.g===g).flatMap(r=>lyrParts(r.id).map(p=>p.id)); return JSON.stringify(S.frames.map(f=>[ids.map(i=>f.pp[i]||0),(f.r3||{})[g]||0,ids.map(i=>[((f.lip||{}).off||{})[i]||0,((f.lip||{}).mv||{})[i]||0])]));}"
KEYS = "g=>S.frames.map(f=>JSON.stringify((f.r3||{})[g]||0))"
# đầu bàn tay, bàn chân + đỉnh khung trên ẢNH xem thử, đổi ra điểm trên màn hình; phải nằm trong ảnh và ảnh nằm trong màn hình
LIMBS = """async()=>{const D=BTD, d=await bthDraft(D.ch,S.cur,bthSel(),D.mir), r=document.querySelector('#bthCv').getBoundingClientRect(), foot=document.querySelector('.r3Dlg>.btns').getBoundingClientRect(), M=ppMats(ppPoseFor0(d.f)), {map}=r3Map(d.T,vwKindOn(d.f,d.T)!==d.T.vw.k), out={}, m=D.map;
  for(const j of ['handL','handR','wristL','wristR','ankleL','ankleR','footL','footR']) if(rjHas(map.joints,j)){const q=rjAt(map.joints[j],M); if(q) out[j]=[r.left+m.X+q.x*m.k,r.top+m.Y+q.y*m.k];}
  const box={x0:r.left+m.X+m.box.x*m.k,y0:r.top+m.Y+m.box.y*m.k,x1:r.left+m.X+(m.box.x+m.box.w)*m.k,y1:r.top+m.Y+(m.box.y+m.box.h)*m.k}; const at=Object.values(out);
  return {n:at.length, seen:at.every(([x,y])=>{const e=document.elementFromPoint(x,y); return x>=0&&x<=innerWidth&&y>=0&&y<=Math.min(innerHeight,foot.top)&&e&&e.id==='bthCv';}), box:box.x0>=r.left-1&&box.x1<=r.right+1&&box.y0>=r.top-1&&box.y1<=r.bottom+1, tall:box.y1-box.y0};}"""
SMALL = "()=>[...document.querySelectorAll('.r3Dlg button,.r3Dlg select,.r3Dlg input')].filter(e=>e.offsetHeight&&(e.offsetHeight<44||e.offsetWidth<44)).map(e=>e.id||e.textContent)"
IDLE = "BTD&&!BTD.busy"
PICS = "document.querySelectorAll('[data-bth]').length>0&&[...document.querySelectorAll('[data-bth]')].every(c=>c.dataset.ok)"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, has_touch=True, accept_downloads=True, device_scale_factor=2); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def boot():
            await pg.goto('http://localhost:9711/index.html'); await pg.wait_for_timeout(700)
            if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        async def pick(i): await ev("i=>document.querySelector(`[data-bth=\"${i}\"]`).scrollIntoView({block:'center'})", i); await pg.tap(f'[data-bth="{i}"]'); await pg.wait_for_function("i=>BTD.sel===i&&!document.querySelector('#bthGo').disabled", arg=i); await pg.wait_for_timeout(80)
        async def put(): n = await ev("undoStack.length"); await pg.tap('#bthGo'); await pg.wait_for_function(f"undoStack.length==={n}+1&&{IDLE}"); await pg.wait_for_timeout(500); return await ev("undoStack.length") - n
        await boot(); await ev("localStorage.setItem('fs-stances','{\"mine\":[1,{\"id\":\"q\"},{\"id\":\"z\",\"p\":{\"kneeL\":\"x\",\"la\":4}}],\"pins\":{},\"cats\":[1]}')")
        ok(await ev("()=>{const o=bthRead(); return o.mine.length===1&&!Object.keys(o.mine[0].p).length&&!o.pins.length&&!Object.keys(o.cats).length;}"), 'dữ liệu máy bị hỏng: đọc an toàn'); await ev("localStorage.removeItem('fs-stances')")
        await ev("createProject(1280,720,'bang the')"); await pg.wait_for_function("W===1280&&H===720"); await ev("()=>{window._d=menuRun('stancepick');}"); await pg.wait_for_selector('text=Chưa có nhân vật ghép nào'); await pg.click('text=Đã hiểu')
        await ev(FIX); await ev("R25.seed()"); A, B = await ev(READY); await pg.wait_for_timeout(500); await ev("histFlush()"); s0 = await ev(SIG)
        # mở, lọc, chọn vai, xem thử, ghim: dự án không đổi gì
        await ev("()=>{window._d=menuRun('stancepick');}"); await pg.wait_for_selector('#bthCv'); await pg.wait_for_function(PICS, timeout=30000)
        n = await ev("()=>Object.fromEntries(BTH_CATS.map(([k])=>[k,BTD.list.filter(q=>q.cat===k).length]))"); ok(all(n[k] >= 3 for k in ('def', 'atk', 'dodge', 'air', 'land')), f'có đủ nhóm: {n}')
        ok(await ev("new Set([...document.querySelectorAll('[data-bth] canvas')].map(c=>c.toDataURL())).size===BTD.list.length"), 'mỗi thế 1 ảnh nhỏ khác nhau')
        for k, _ in list(n.items())[:5]:
            await pg.tap(f'[data-bthk="{k}"]'); ok(await ev("k=>{const L=[...document.querySelectorAll('[data-bth]')].map(c=>BTD.list.find(q=>q.id===c.dataset.bth).cat); return L.length>0&&L.every(c=>c===k);}", k), f'lọc nhóm {k}')
        await pg.tap('[data-bthk="all"]'); await pg.wait_for_function(PICS); red = await ev("document.querySelector('[data-bth=\"b3:guard\"] canvas').toDataURL()")
        await pg.tap(f'[data-bthc="{B}"]'); await pg.wait_for_function(PICS, timeout=30000); ok(await ev("document.querySelector('[data-bth=\"b3:guard\"] canvas').toDataURL()") != red and await ev("g=>vwRootOf(ppSel).vw.g===g", B), 'đổi vai: ảnh nhỏ vẽ bằng nhân vật vừa chọn'); await pg.tap(f'[data-bthc="{A}"]')
        q = await ev("async()=>{const o=[]; for(const c of BTD.chars) for(const it of bthList(c)){const d=await bthDraft(c,S.cur,it,0), k=bthKey(c,S.cur,it,0), k0=r3At(c.id,S.cur); o.push([!d.why,d.view.kind,k.yaw===k0.yaw&&k.x===k0.x&&k.y===k0.y&&k.s===k0.s,c.id]);} return o;}")
        ok(all(v[0] and v[2] for v in q) and {v[1] for v in q if v[3] == A} == {'sideR'} and {v[1] for v in q if v[3] == B} == {'sideL'}, f'{len(q)} thế xem thử đều giữ hướng, chỗ đứng, cỡ hiện tại của từng vai')
        for i in ('b3:kick', 'b3:rise', 'b3:landlow'): await pick(i)
        for x in ('[data-bthf="1"]', '#bthMir', '#bthMir', '[data-bthf="0"]'): await pg.tap(x); await pg.wait_for_timeout(120)
        await pg.tap('[data-bthpin="b3:horse"]'); ok(await ev("document.querySelector('[data-bth]').dataset.bth") == 'b3:horse', 'thế đã ghim đứng đầu'); await pg.tap('[data-bthk="pin"]'); ok(await ev("document.querySelectorAll('[data-bth]').length") == 1, 'lọc Đã ghim'); await pg.tap('[data-bthk="all"]')
        ok(await ev(SIG) == s0, 'mở, lọc, đổi vai, xem thử, đổi trái phải, ghim: dự án không đổi gì')
        ok((await ev("FrameStudio3D.removeKeys('x',[1]).then(r=>r.error&&r.error.code)")) == 'BUSY', 'bảng đang mở: API ngoài báo BUSY')
        # màn ngang + dọc: tay, chân luôn nhìn thấy, kể cả khi cuộn danh sách tới cuối
        for w, h in ((1280, 800), (800, 1280), (768, 1024), (1024, 768)):
            await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(200); bad = []
            for i in await ev("BTD.list.map(q=>q.id)"):
                await pick(i); m = await ev(LIMBS)
                if not (m['n'] >= 6 and m['seen'] and m['box'] and m['tall'] > 120): bad.append((i, m))
            ok(not bad, f'{w}×{h}: mọi thế đều thấy đủ bàn tay, bàn chân trong ảnh xem thử {bad[:2]}')
            await ev("()=>{for(const q of ['#bthBody','.r3Dlg']) {const e=document.querySelector(q); e.scrollTop=e.scrollHeight;}}"); await pg.wait_for_timeout(100); m = await ev(LIMBS); go = await ev("()=>{const r=document.querySelector('#bthGo').getBoundingClientRect(); return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2).id==='bthGo';}")
            ok(m['seen'] and m['box'] and go and not await ev(SMALL), f'{w}×{h}: cuộn tới cuối vẫn thấy tay, chân, nút Áp; nút ≥ 44 px {await ev(SMALL)}'); ok(await ev("document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.r3Dlg').scrollWidth<=document.querySelector('.r3Dlg').clientWidth"), f'{w}×{h}: không tràn ngang')
            await ev("()=>{document.querySelector('.r3Dlg').scrollTop=0; document.querySelector('#bthBody').scrollTop=0;}"); await pick('b3:kick'); await pg.wait_for_function(PICS); await pg.screenshot(path=f'bang_chon_the_{w}x{h}.png')
        ok(await ev(SIG) == s0, 'xem thử mọi thế ở 4 cỡ màn hình: dự án không đổi gì')
        # áp 1 lần giữa đoạn đã có keyframe: chỉ vai đang chọn
        await pg.set_viewport_size({'width': 800, 'height': 1280}); a0, b0, k0 = await ev(ONE, A), await ev(ONE, B), await ev(KEYS, A); pp0 = await ev("[1,5].map(i=>JSON.stringify([S.frames[i].pp,S.frames[i].lip]))"); y0 = await ev("g=>{const k=r3At(g,3); return [k.yaw,k.x,k.y,k.s];}", A)
        await pick('b3:palm'); ok(await put() == 1, 'áp: 1 bước hoàn tác, bảng vẫn mở'); k1 = await ev(KEYS, A); ok([i for i in range(6) if k1[i] != k0[i]] == [3] and await ev(ONE, B) == b0, 'chỉ keyframe ở frame 4 của vai đang chọn đổi, vai kia y nguyên')
        ok(await ev("g=>{const k=r3KeyOf(S.frames[3],g); return [k.yaw,k.x,k.y,k.s];}", A) == [round(v, 2) for v in y0] and await ev("g=>r3KeyOf(S.frames[3],g).sid", A) == 'b3:palm', 'giữ hướng mặt, chỗ đứng, cỡ')
        ok(await ev("[1,5].map(i=>JSON.stringify([S.frames[i].pp,S.frames[i].lip]))") == pp0, 'hình ở 2 mốc còn lại (frame 2, 6) còn nguyên')
        await pg.tap('#bthUndo'); await pg.wait_for_function(IDLE); await pg.wait_for_timeout(200); ok(await ev(ONE, A) == a0 and await ev(ONE, B) == b0 and await ev("document.querySelector('#bthUndo').disabled"), 'hoàn tác 1 lần: về y như cũ')
        # frame chưa thuộc đoạn 3D nào (trước keyframe đầu / sau keyframe cuối): chỉ đúng frame đó
        await ev("async()=>{const f=frameCopyOf(S.frames[5],true); await insertFrames(6,[f]); await insertFrames(7,[frameCopyOf(f,true)]);}"); await pg.wait_for_timeout(500)
        for i in (0, 7):
            await ev("i=>selectFrame(i)", i); o0 = await ev("g=>S.frames.map(f=>{const r=vwShown(f,vwAll().find(q=>q[0].vw.g===g)); return JSON.stringify(lyrParts(r.id).map(p=>f.pp[p.id]||0));})", A); await ev("()=>document.querySelector('#bthPrev').disabled!=null"); await pick('b3:horse'); await put(); o1 = await ev("g=>S.frames.map(f=>{const r=vwShown(f,vwAll().find(q=>q[0].vw.g===g)); return JSON.stringify(lyrParts(r.id).map(p=>f.pp[p.id]||0));})", A)
            ok([j for j in range(8) if o0[j] != o1[j]] == [i], f'áp ở frame {i + 1} ngoài đoạn 3D: chỉ frame đó đổi')
        # cầm vũ khí: ra đòn bằng đúng tay cầm, tay cầm không đổi
        for s in ('L', 'R'):
            q = await ev("s=>{const c=BTD.ch, was=fgWeaponOf; fgWeaponOf=()=>({side:s}); try{return ['punch','palm','finger'].map(id=>{const k=bthKey(c,S.cur,BTD.list.find(q=>q.id==='b3:'+id),0); return k.p['elbow'+s]<20&&(k.p['elbow'+fgOther(s)]||0)>40;});}finally{fgWeaponOf=was;}}", s); ok(all(q), f'cầm vũ khí tay {s}: đấm, chưởng, chỉ ra bằng tay {s}')
        # mẫu dùng chung: lưu, cập nhật, đổi tên, xoá đều không đổi frame nào
        await ev("()=>selectFrame(3)"); await pick('b3:kick'); await put(); await pg.wait_for_timeout(200); s1 = await ev(SIG)
        await pg.tap('[data-bths="tpl"]'); ok(await ev("document.querySelector('#bthGo').hidden") and await pg.locator('text=Chỉ đổi mẫu, không đổi frame nào').count() == 1, 'tab Mẫu dùng chung: không có nút Áp'); ok(await pg.locator('#bthUpd').count() == 0, 'thế có sẵn không sửa được')
        await pg.fill('#bthNew', 'Đá của <b>tôi</b>'); await pg.select_option('#bthNewCat', 'atk'); await pg.tap('#bthAdd'); await pg.wait_for_selector('#bthUpd'); mid = await ev("BTD.sel"); m0 = await ev("JSON.stringify(bthRead().mine)"); ok(mid.startswith('m3:') and await ev("BTD.list.find(q=>q.id===BTD.sel).cat") == 'atk' and await ev("g=>JSON.stringify(bthRead().mine[0].p)===JSON.stringify(r3KeyOf(S.frames[3],g).p)", A), 'lưu dáng ở frame thành mẫu mới')
        await pg.screenshot(path='bang_chon_the_mau.png'); ok(not await ev(SMALL), 'tab Mẫu dùng chung: nút, ô nhập ≥ 44 px'); ok(await ev(SIG) == s1, 'lưu mẫu: không frame nào đổi')
        await pg.tap('[data-bths="pick"]'); await ev("()=>selectFrame(2)"); await pick(mid); await put(); s2 = await ev(SIG); p2 = await ev("g=>JSON.stringify(r3KeyOf(S.frames[2],g).p)", A)
        await ev("()=>selectFrame(5)"); await pg.tap('[data-bths="tpl"]'); ok(await pg.locator('text=1 frame trong dự án đã áp thế này').count() == 1, 'báo mẫu đang dùng ở mấy frame'); await pg.tap('#bthUpd'); await pg.wait_for_timeout(150); ok(await ev("JSON.stringify(bthRead().mine)") != m0 and await ev("g=>JSON.stringify(bthRead().mine[0].p)===JSON.stringify(r3KeyOf(S.frames[5],g).p)", A), 'cập nhật mẫu theo frame khác')
        await pg.fill('#bthName', 'Đá mới'); await pg.select_option('#bthCat', 'land'); await pg.tap('#bthRen'); await pg.wait_for_timeout(100); ok(await ev("bthRead().mine.map(m=>[m.name,m.cat]).join()") == 'Đá mới,land', 'đổi tên và nhóm')
        ok(await ev(SIG) == s2 and await ev("g=>JSON.stringify(r3KeyOf(S.frames[2],g).p)", A) == p2, 'cập nhật mẫu: frame đã áp giữ nguyên, không thêm bước hoàn tác')
        await pg.tap('[data-bths="pick"]'); await pick('b3:salute'); await pg.tap('[data-bths="tpl"]'); await pg.select_option('#bthCat', 'def'); await pg.tap('#bthRen'); ok(await ev("BTD.list.find(q=>q.id==='b3:salute').cat") == 'def', 'xếp lại nhóm cho thế có sẵn')
        # frame sửa tay ngoài xương 3D, nhân vật ẩn: báo lý do
        await pg.tap('[data-bths="pick"]'); await ev("async g=>{await selectFrame(5); const r=vwShown(curFrame(),vwAll().find(q=>q[0].vw.g===g)), p=lyrParts(r.id).find(q=>q.id!==r.id); await ppSnapStep(()=>{ppQ(curFrame(),p.id).r=33;});}", A); await pg.tap('[data-bths="tpl"]'); ok(await ev("document.querySelector('#bthAdd').disabled") and await pg.locator('text=đã được sửa tay').count() == 1, 'frame sửa tay: không lấy làm mẫu, nói rõ lý do'); await ev("undo()")
        await ev("async g=>{const r=vwShown(curFrame(),vwAll().find(q=>q[0].vw.g===g)); window._off=r.id; await ppSnapStep(()=>{const f=curFrame(); f.lip={...f.lip,off:{...f.lip.off,[r.id]:1}};});}", A); await pg.tap('[data-bths="pick"]'); await pg.wait_for_timeout(150); ok(await ev("document.querySelector('#bthGo').disabled") and await pg.locator('#bthMsg >> text=đang ẩn ở frame 6').count() == 1, 'nhân vật ẩn: nút Áp khoá, nói rõ lý do'); await ev("undo()")
        await pg.click('.r3Dlg >> text=Đóng'); await pg.wait_for_function("BTD===null")
        # lưu, tải lại, ZIP: keyframe, ghim, mẫu còn nguyên
        r0 = await ev("JSON.stringify(S.frames.map(f=>f.r3||0))"); await ev("async()=>{histFlush(); await saveProject();}"); await pg.wait_for_function("!saving&&!saveAgain", timeout=30000); await boot(); await pg.wait_for_function("S.frames.length===8", timeout=15000)
        ok(await ev("JSON.stringify(S.frames.map(f=>f.r3||0))") == r0 and await ev("()=>{const o=bthRead(); return o.pins.join()==='b3:horse'&&o.mine.length===1;}"), 'tải lại trang: keyframe, thế đã ghim, mẫu còn nguyên')
        await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=60000)
        async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
        path = os.path.join(OUT, 'bang_chon_the.zip'); await (await dl.value).save_as(path); await ev("document.querySelectorAll('.ov').forEach(o=>o.remove())"); old = await ev("curProjId")
        await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'t.zip',{type:'application/zip'}));}", base64.b64encode(open(path, 'rb').read()).decode()); await pg.wait_for_timeout(800); ok(await ev("curProjId") != old and await ev("S.frames.flatMap(f=>Object.values(f.r3||{})).filter(k=>k.sid).length") >= 4, 'ZIP mở lại: giữ keyframe và tên thế đã áp')
        # xoá mẫu cần chạm 2 lần
        await ev("()=>{window._d=menuRun('stancepick');}"); await pg.wait_for_selector('[data-bths="tpl"]'); await pg.tap('[data-bths="tpl"]'); await pg.tap('[data-bth^="m3:"]'); await pg.tap('#bthDel'); ok(await ev("bthRead().mine.length") == 1, 'chạm Xoá 1 lần: hỏi lại'); await pg.tap('#bthDel'); await pg.wait_for_timeout(100); ok(await ev("bthRead().mine.length") == 0, 'chạm lần 2 mới xoá'); await pg.click('.r3Dlg >> text=Đóng')
        # nhân vật 1 góc (2D): cùng bảng, dùng tư thế 2D
        await ev("createProject(720,1280,'2d')"); await pg.wait_for_function("W===720"); await ev("async()=>{await addFrame(); await kitAdd({...kitOpt}); setTool('puppet');}"); await pg.wait_for_timeout(600); await ev("()=>{document.querySelectorAll('.ov').forEach(o=>o.remove()); histFlush();}"); await ev("()=>{window._d=bthDialog(ppSel);}"); await pg.wait_for_function(PICS, timeout=30000); s3 = await ev("JSON.stringify(S.frames.map(f=>f.pp))")
        n2 = await ev("()=>Object.fromEntries(BTH_CATS.map(([k])=>[k,BTD.list.filter(q=>q.cat===k).length]))"); ok(all(n2[k] >= 2 for k in ('def', 'atk', 'dodge', 'air', 'land')) and not await ev("BTD.ch.three"), f'nhân vật 1 góc: {n2}'); await pg.screenshot(path='bang_chon_the_2d.png')
        i0 = await ev("S.cur"); await pick('x:kick'); ok(await ev("JSON.stringify(S.frames.map(f=>f.pp))") == s3, '2D: xem thử không đổi dự án'); foot = "()=>{const M=ppMats(ppPoseFor0(curFrame())), r=BTD.ch.group[0].id, a=lyrParts(r).filter(p=>/^shin/.test(p.role)).map(p=>{const t=ppTipOf(p); return mApply(M[p.id],t.x,t.y).x;}), h=lyrParts(r).find(p=>p.role==='torso'); return Math.max(...a.map(x=>Math.abs(x-mApply(M[h.id],h.px,h.py).x)))*Math.sign(a.map(x=>x-mApply(M[h.id],h.px,h.py).x).sort((p,q)=>Math.abs(q)-Math.abs(p))[0]);}"
        await put(); d1 = await ev(foot); c = await ev("a=>S.frames.map((f,i)=>JSON.stringify(f.pp)!==JSON.stringify(JSON.parse(a)[i])?i:-1).filter(i=>i>=0)", s3); ok(c == [i0] and abs(d1) > 60, f'2D: chỉ frame đang xem đổi, chân đá ra {d1:.0f} px'); await pg.tap('#bthMir'); await pg.wait_for_timeout(150); await put(); ok(await ev(foot) * d1 < 0, '2D: nút Đổi trái ↔ phải đá sang bên kia'); await pg.tap('#bthUndo'); await pg.wait_for_function(IDLE); await pg.wait_for_timeout(150); await pg.tap('#bthUndo'); await pg.wait_for_function(IDLE); await pg.wait_for_timeout(200); ok(await ev("JSON.stringify(S.frames.map(f=>f.pp))") == s3, '2D: hoàn tác 2 lần về như cũ')
        await pg.tap('[data-bths="tpl"]'); await pg.fill('#bthNew', 'Thế 2D'); await pg.select_option('#bthNewCat', 'dodge'); await pg.tap('#bthAdd'); await pg.wait_for_selector('#bthUpd'); ok(await ev("BTD.sel.startsWith('m:')&&bthSel().cat==='dodge'&&pbMine().length===1") and await ev("JSON.stringify(S.frames.map(f=>f.pp))") == s3, '2D: mẫu nằm chung kho với 🧘 Thư viện tư thế, frame không đổi')
        await pg.click('.r3Dlg >> text=Đóng')
        # 📥 thế V3 (S.tk của stance-lib.js): thay BTH_TK bằng bản GIẢ chỉ để thử chỗ nối, không phải phép dựng hình thật
        q = await ev("""async()=>{const r=ppRoots()[0].id, calls=[], real={...BTH_TK}; S.tk={v:1,name:'thu',forms:[{id:1,name:'Thủ kiếm',p:{front:1}},{id:7,name:'Đâm',p:{front:7}}],cast:{red:{r,w:null,hand:'R',nat:1}},marks:[{id:'mk1',at:S.frames[S.cur].id,t:0,d:0,h:0,spin:0,blue:1,red:1}]}; const c=bthChars()[0], L=bthList(c).filter(q=>q.src==='v3');
          BTH_TK.draft=()=>null; BTH_TK.form=async()=>({ok:false,error:{code:'NO_TRANSFORM',message:'thiếu phép dựng'}}); const no=[(await bthDraft(c,S.cur,L[1],0)).why,(await bthApply(c,S.cur,L[1],0)).why]; let got=null; BTH_TK.draft=(...a)=>{got=[a[0].r===r,a[1].front,a[2]]; return {pp:ppClone(curFrame().pp),short:0};}; BTH_TK.form=async(...a)=>{calls.push(a); return {ok:true,frames:1};};
          const d=!(await bthDraft(c,S.cur,L[1],0)).why, yes=(await bthApply(c,S.cur,L[1],0)).ok, mk=S.tk.marks; S.tk.marks=[]; const off=(await bthApply(c,S.cur,L[1],0)).why; S.tk.marks=mk; const keep=JSON.stringify(S.tk.forms); bthSetCat(L[1],'atk'); const cat=bthList(c).find(q=>q.id==='v3:7').cat, same=JSON.stringify(S.tk.forms)===keep; Object.assign(BTH_TK,real); S.tk=null; return {n:L.length,name:c.name,no,d,got,yes,off,calls,cat,same,none:bthList(bthChars()[0]).some(q=>q.src==='v3')};}""")
        ok(q['n'] == 2 and not q['none'] and q['name'].startswith('Vai đỏ') and 'NguyetDau-V3' in q['no'][0] and q['no'][1] == 'thiếu phép dựng', 'thế V3: hiện khi đã nhập; chưa có cách đổi ra dáng thì từ chối, không tự bịa'); ok(q['d'] and q['got'] == [True, 7, 'red'] and q['yes'] == 1 and q['calls'] == [['mk1', 'red', 7]] and 'không phải mốc' in q['off'] and q['cat'] == 'atk' and q['same'], 'thế V3: thay đúng 1 mốc của vai đỏ, xếp nhóm không sửa số gốc')
        ok(await ev("fdSearch('bang chon the')[0].id") == 'stancepick', '🔎 tìm thấy Bảng chọn thế')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
