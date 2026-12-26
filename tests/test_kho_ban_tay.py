import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, re, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9779'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# ✋ Kho bàn tay: đọc tên tệp, nhập nhiều PNG, xem trước không đổi dự án, 1 bước hoàn tác; cầm kiếm thì tay cầm / tay phụ lấy đúng hình theo bên và góc,
# thiếu thì giữ hình cũ + báo, khoá từng đoạn; đo ĐỘC LẬP trên ma trận vẽ: cổ tay đúng khớp, chuôi đúng điểm nắm; ngón trước đè lên chuôi; lật, tua ngược, ZIP.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read(); READY = re.search(r'READY = """(.*?)"""', open(os.path.join(HERE, 'test_vo_thuat_r4r5.py'), encoding='utf-8').read(), re.S).group(1)
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.r3,f.lip,f.ps||null]),S.pp.parts.map(p=>[p.id,(p.alts||[]).map(a=>[a.name,a.ps||null,a.c&&a.c.width])]),undoStack.length,S.cur])"
# bàn tay thử 120×200 (cổ tay ở giữa mép trên): ngón = màu f, lòng bàn tay = màu m; part = chỉ vẽ ngón / chỉ vẽ lòng
PNG = """([m,f,part])=>{const c=makeCanvas(160,240),x=c.getContext('2d'); if(part!=='front'){x.fillStyle=m; x.fillRect(20,20,120,200);} if(part!=='back'){x.fillStyle=f; x.fillRect(20,120,120,50);} return c.toDataURL();}"""
# hình tay đang hiện ở frame i (theo bên giải phẫu) + lệch cổ tay, lệch chuôi so với điểm nắm (px khung)
HAND = """([g,i])=>{const f=S.frames[i],T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)),fl=!!(f.pp[T.id]&&f.pp[T.id].fl),P=ppPoseFor0(f),M=ppMats(P),J=r3Map(T,fl).map.joints,o={kind:vwKindOn(f,T),fl};
  for(const s of ['L','R']){const h=psHandPart(T,fl?psFlip(s):s),v=h&&(P[h.id]||{}).pv; if(!v){o[s]=null;continue;} const a=h.alts[v-1],at=(x,y)=>mApply(M[h.id],h.ox+a.dx+x,h.oy+a.dy+y),w=at(a.ps.ax,a.ps.ay),j=rjAt(J['wrist'+s],M); o[s]={name:a.name,sh:a.ps.sh,wrist:Math.hypot(w.x-j.x,w.y-j.y)};
    if(a.ps.gx!==undefined){const q=at(a.ps.gx,a.ps.gy); for(const p of S.pp.parts) if(p.prop&&tgOn(p,P)&&[h.parent,h.id].includes(tgOf(p,P).id)){const m=p.prop.g,e=mApply(M[p.id],p.ox+m.x*p.c.width,p.oy+m.y*p.c.height); o[s].hilt=Math.hypot(e.x-q.x,e.y-q.y);}}}
  return o;}"""
# đếm điểm ảnh màu css trong frame i (vẽ như xuất)
SHOT = """([i,cols])=>{const f=S.frames[i],c=makeCanvas(W,H),x=c.getContext('2d',{willReadFrequently:true}); drawPuppet(x,f.pp,f.lip); const d=x.getImageData(0,0,W,H).data,n=cols.map(()=>0); let s=0; for(let k=0;k<d.length;k+=4){ if(d[k+3]<200) continue; s=(s*31+d[k]*7+d[k+1]*3+d[k+2]+k)>>>0; cols.forEach((q,j)=>{if(Math.abs(d[k]-q[0])+Math.abs(d[k+1]-q[1])+Math.abs(d[k+2]-q[2])<30) n[j]++;});} return [n,s];}"""
M_, F_ = '#00c8ff', '#ff00c8'; PINK = [255, 0, 200]; CYAN = [0, 200, 255]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def png(name, m=M_, f=F_, part=None): return {'name': name, 'mimeType': 'image/png', 'buffer': base64.b64decode((await ev(PNG, [m, f, part])).split(',')[1])}
        await pg.goto('http://localhost:9779/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        # --- tên tệp ---
        P = lambda n: ev("n=>{const o=hnParse(n); return [o.side,o.view,o.face,o.sh,o.n,o.layer,o.rest];}", n)
        for n, want in {'tay_phai_nghieng_nam_kiem_01.png': ['R', 'side', None, 'grip', 1, None, ''], 'tay_trai_nghieng_kiem_chi_01.png': ['L', 'side', None, 'sword', 1, None, ''], 'Tay trái, quay phải, chéo sau, thủ thế (2).PNG': ['L', 'rear', 'R', 'guard', 2, None, ''],
                        'Bàn tay phải chính diện cầm kiếm.png': ['R', 'front', None, 'grip', None, None, ''], 'tay phai nghieng quay trai nam kiem 01 ngon truoc.png': ['R', 'side', 'L', 'grip', 1, 'front', ''], 'Tay Trái Góc 135 Xòe.webp': ['L', 'rear', 'R', 'open', None, None, ''],
                        'left_hand_back_fist_3.png': ['L', 'back', None, 'fist', 3, None, ''], 'tay_phai_nghieng_nem_dao_01.png': ['R', 'side', None, None, 1, None, 'nem dao'], 'IMG_2041.png': [None, None, None, None, None, None, 'img 2041'], 'tay_phai_long_ban_tay_sau_lung.png': ['R', 'back', None, 'palm', None, None, '']}.items():
            q = await P(n); ok(q == want, f'đọc tên “{n}”: {q}')
        ok(await ev("['front','sideR','q34L','rearR','back'].every(k=>['L','R'].every(s=>['grip','sword','guard'].every(sh=>{const o=hnParse(hnFile(k,s,sh)); return o.side===s&&o.sh===sh&&(k==='front'||k==='back'?o.view===k:o.view+o.face===k);})))"), 'tên tệp gợi ý đọc lại đúng')
        # --- nhân vật cầm kiếm ---
        await ev("createProject(1280,720,'kho tay')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 420); await pg.wait_for_timeout(450); await ev("histFlush()")
        SW = await ev("""async g=>{const ask=window.ppShowAsk; window.ppShowAsk=async()=>null; await prAdd('sword'); const w=ppRoots().filter(p=>p.prop).pop(), f=curFrame(), root=vwShown(f,vwAll().find(q=>q[0].vw.g===g)).id, sh=kcShaft(w), s=.6*kcTall(f,root)/Math.hypot(sh.b.x-sh.e.x,sh.b.y-sh.e.y); ppOffSet(f,w.id,0); ppQ(f,w.id).sx=s; ppQ(f,w.id).sy=s; await kcBack(w.id,root); await kcPass(w.id,'draw',fcRole(root,'foreR').id); window.ppShowAsk=ask; await selectFrame(S.frames.length-1); histFlush(); return w.id;}""", A)
        N = await ev("S.frames.length-1"); s0 = await ev(SIG); q = await ev(HAND, [A, N]); ok(q['kind'] == 'sideR' and not q['L'] and not q['R'], 'chưa có hình tay: cầm kiếm như trước, dự án cũ không đổi')
        # --- bảng: nhập nhiều PNG, xem trước, chưa lưu thì dự án y nguyên ---
        async def openp(): await ev("()=>{window._d=menuRun('handlib');}"); await pg.wait_for_selector('#hnCv')
        async def savep(): n = await ev("undoStack.length"); await pg.click('#hnGo'); await pg.wait_for_function("n=>!HND&&!document.querySelector('#hnCv')&&undoStack.length>n", arg=n); await pg.wait_for_timeout(450)
        async def load(files):
            async with pg.expect_file_chooser() as fc: await pg.click('#hnAdd')
            n = await ev("hnRows().length"); await (await fc.value).set_files(files); await pg.wait_for_function("n=>hnRows().length!==n", arg=n); await pg.wait_for_timeout(100)
        await openp(); await load([await png('tay_phai_nghieng_nam_kiem_01_long_sau.png', part='back'), await png('tay_phai_nghieng_nam_kiem_01_ngon_truoc.png', part='front'), await png('tay_trai_nghieng_kiem_chi_01.png', '#20c020', '#20c020'), await png('Tay phải chính diện nắm kiếm.png'), await png('hinh la.png')])
        R = await ev("hnRows().map(r=>[r.name,r.side,r.view&&r.view.kind,r.sh,Array.isArray(r.fr)?r.fr.length:r.fr,hnWhy(r)!==''])"); ok(len(R) == 4 and R[0][1:] == ['R', 'sideR', 'grip', 1, False] and R[1][1:4] == ['L', 'sideR', 'sword'] and R[2][1:4] == ['R', 'front', 'grip'] and R[3][5], f'nhập 5 tệp: 2 tệp ngón trước + lòng sau thành 1 hình, tên lạ thì chờ sửa {R}')
        ok(await ev(SIG) == s0, 'đang xem trước: dự án không đổi'); await pg.click('[data-hnp="0"]'); await pg.wait_for_timeout(80); await pg.screenshot(path='kho_ban_tay.png')
        px = lambda: ev("()=>{const c=document.querySelector('#hnCv'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let p=0,m=0; for(let k=0;k<d.length;k+=4){ if(Math.abs(d[k]-255)+d[k+1]+Math.abs(d[k+2]-200)<30)p++; if(d[k]+Math.abs(d[k+1]-200)+Math.abs(d[k+2]-255)<30)m++; } return [p,m];}")
        a = await px(); await pg.click('#hnTryB'); c = await px(); ok(a[0] > 200 and a[0] >= c[0] * .9 and a[1] < c[1] * .9, f'xem trước: chuôi kiếm nằm trên lòng bàn tay, dưới ngón trước {a} {c}'); await pg.click('#hnTryB')
        # kéo điểm nắm trên hình
        g0 = await ev("({...HND.sel.g})"); bx = await pg.locator('#hnCv').bounding_box(); o = await ev("HND.map.at(HND.sel.g)"); await pg.mouse.move(bx['x'] + o['x'], bx['y'] + o['y']); await pg.mouse.down(); await pg.mouse.move(bx['x'] + o['x'] + 6, bx['y'] + o['y'] + 10, steps=4); await pg.mouse.up(); g1 = await ev("({...HND.sel.g})"); ok(abs(g1['x'] - g0['x']) + abs(g1['y'] - g0['y']) > 1, 'kéo dấu NẮM trên hình')
        # tên lạ: tự đặt tên, chọn tay, góc, động tác
        await pg.click('[data-hnp="3"]'); await pg.fill('#hnName', 'Tay thủ của Tiểu hiệp'); await pg.select_option('#hnSide', 'L'); v = await ev("String(hnViews(HND.group).findIndex(v=>v.kind==='front'))"); await pg.select_option('#hnView', v); await pg.select_option('#hnSh', 'guard'); r = await ev("[HND.sel.name,HND.sel.side,HND.sel.view.kind,HND.sel.sh,hnWhy(HND.sel)]"); ok(r == ['Tay thủ của Tiểu hiệp', 'L', 'front', 'guard', ''], f'sửa thông tin sau khi nhập: {r}')
        u0 = await ev("undoStack.length"); await savep(); ok(await ev("undoStack.length") == u0 + 1, 'Lưu = 1 bước hoàn tác'); s1 = await ev(SIG)
        # --- cầm kiếm: đúng bên, đúng góc, cổ tay, chuôi ---
        q = await ev(HAND, [A, N]); ok(q['R'] and q['R']['sh'] == 'grip' and q['L'] and q['L']['sh'] == 'sword', f'tay phải cầm kiếm lấy hình nắm kiếm, tay trái kiếm chỉ'); ok(max(q['R']['wrist'], q['L']['wrist']) <= 1, f"cổ tay lệch {q['R']['wrist']:.2f} / {q['L']['wrist']:.2f} px"); ok(q['R']['hilt'] <= .5, f"chuôi lệch điểm nắm {q['R']['hilt']:.2f} px")
        ok(await ev("g=>S.frames.every((f,i)=>{const T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)),h=T&&hnHolds(f,T,!!(f.pp[T.id]||{}).fl); return !T||!!h===lyrParts(T.id).some(p=>f.pp[p.id]&&f.pp[p.id].pv);})", A), 'frame chưa rút kiếm: giữ tay gốc; từ lúc cầm mới đổi hình')
        n1 = (await ev(SHOT, [N, [PINK, CYAN]]))[0]; n2 = (await ev("([i,c,s])=>{const f=S.frames[i],o=f.pp; f.pp={...o,[s]:{...o[s],h:1}}; try{return (%s)([i,c]);}finally{f.pp=o;}}" % SHOT, [N, [PINK, CYAN], SW]))[0]; ok(n1[0] >= n2[0] * .9 and n1[1] < n2[1], f'trên khung: ngón trước đè lên chuôi, lòng bàn tay bị chuôi che {n1} {n2}')
        ok(await ev("g=>vwAll().find(q=>q[0].vw.g===g).every(r=>lyrParts(r.id).every(p=>!(p.alts||[]).length))", B), 'nhân vật kia không bị đụng tới')
        # --- thiếu hình ở góc khác: giữ hình cũ + báo ---
        async def yaw(y, i=N): await ev("async([g,i,y])=>{const k=r3KeyOf(S.frames[i],g)||r3KeyOf(S.frames[5],g); await r3Write(vwGroup(vwAll().find(q=>q[0].vw.g===g)[0].id),[[i,{...k,yaw:y}]]); histFlush();}", [A, i, y])
        await yaw(180); q = await ev(HAND, [A, N]); w = await ev("async([g,i])=>FrameStudioPoses.getFrame(g,S.frames[i].id)", [A, N]); ok(q['kind'] == 'back' and not q['R'] and not q['L'] and any(z['code'] == 'MISSING' and 'giữ hình tay hiện tại' in z['message'] for z in w['warnings']) and w['holding'], f"góc sau chưa có hình: giữ tay hiện tại, báo {w['warnings'][0]['message']}")
        need = await ev("g=>hnNeed(vwAll().find(q=>q[0].vw.g===g)).map(q=>[q.kind,q.side,q.sh,q.code])", A); ok(['back', 'R', 'grip', 'MISSING'] in need and ['back', 'L', 'sword', 'MISSING'] in need, f'danh sách còn thiếu: {need}')
        await yaw(0); q = await ev(HAND, [A, N]); ok(q['kind'] == 'front' and q['R']['name'] == 'Tay phải chính diện nắm kiếm' and q['L']['sh'] == 'guard' and q['R']['hilt'] <= .5 and q['R']['wrist'] <= 1, 'góc trước: dùng hình của góc trước, tay phụ dùng hình thủ')
        # --- lật ngang ---
        await yaw(270); ux = await ev("undoStack.length"); await ev("async([g,w,i])=>{await selectFrame(i); const T=vwShown(curFrame(),vwAll().find(q=>q[0].vw.g===g)); await prHold(w,psHandPart(T,'R').parent);}", [A, SW, N]); q = await ev(HAND, [A, N]); ok(q['fl'] and sorted([q['L']['sh'], q['R']['sh']]) == ['grip', 'sword'] and all(z['wrist'] <= 1 and z.get('hilt', 0) <= .5 for z in (q['L'], q['R'])), 'góc lật ngang: tay đang giữ kiếm vẫn nắm đúng chuôi, cổ tay đúng khớp')
        await ev("async([g,w,i])=>{await selectFrame(i); const T=vwShown(curFrame(),vwAll().find(q=>q[0].vw.g===g)); await prHold(w,psHandPart(T,'L').parent);}", [A, SW, N]); q = await ev(HAND, [A, N])
        w = await ev("async([g,i])=>FrameStudioPoses.getFrame(g,S.frames[i].id)", [A, N]); ok(q['fl'] and list(w['holding']) == ['R'] and not q['R'] and any(z['side'] == 'R' and z['shape'] == 'grip' and z['code'] == 'MISSING' for z in w['warnings']), f'góc lật, kiếm ở tay phải: chỗ đó là hình tay trái nên báo thiếu, không lấy nhầm')
        await openp(); await load([await png('tay_phai_nghieng_quay_trai_nam_kiem_01.png', '#c0a000', '#c0a000')]); r = await ev("[HND.sel.view.kind,HND.sel.view.fl,HND.sel.side,HND.sel.a.ps.side,HND.sel.a.ps.fv]"); ok(r == ['sideL', True, 'R', 'L', 1], f'khai hình riêng cho góc lật: {r}'); await savep()
        q = await ev(HAND, [A, N]); ok(q['fl'] and q['R'] and q['R']['sh'] == 'grip' and q['R']['wrist'] <= 1 and q['R']['hilt'] <= .5, f"góc lật có hình: cổ tay {q['R']['wrist']:.2f}, chuôi {q['R']['hilt']:.2f} px")
        await ev("async n=>{while(undoStack.length>n){undo(); await new Promise(z=>setTimeout(z,20));}}", ux)
        # --- khoá từng đoạn ---
        await yaw(90); await openp(); await load([await png('tay_phai_nghieng_nam_kiem_02.png', '#8040ff', '#8040ff')]); u2 = await ev("HND.sel.uid"); await pg.click('[data-hnt="time"]'); await pg.fill('#hnA', str(N + 1)); await pg.fill('#hnB', str(N + 1)); await pg.select_option('#hnLR', 'grip#' + u2); await pg.click('#hnSet'); await pg.wait_for_selector('[data-hnr]'); await pg.screenshot(path='kho_ban_tay_khoa.png'); await savep()
        q = await ev(HAND, [A, N]); q1 = await ev(HAND, [A, N - 1]); ok(q['R']['name'].endswith('02') and q1['R']['name'].endswith('01') and q['L']['sh'] == 'sword' and q['R']['hilt'] <= .5, 'khoá 1 đoạn: chỉ đoạn đó đổi hình, tay kia vẫn tự chọn')
        await ev("async i=>{await selectFrame(i); await ppSnapStep(()=>{});}", N); ok((await ev(HAND, [A, N]))['R']['name'].endswith('02'), 'việc khác không phá khoá')
        # --- tua xuôi, tua ngược, phát mượt ra cùng hình ---
        fw = [(await ev(SHOT, [i, []]))[1] for i in range(N + 1)]; bw = [(await ev(SHOT, [i, []]))[1] for i in range(N, -1, -1)][::-1]; ok(fw == bw, 'tua ngược giống hệt tua xuôi')
        z = await ev("async g=>{const o=[],t=[]; for(let i=6;i<S.frames.length;i++) for(let k=0;k<4;k++) t.push([i,S.frames[i].dur*k/4000]); const at=([i,u])=>{const P=ppPoseAt(i,u,false),M=ppMats(P); const w=S.pp.parts.find(p=>p.prop),m=w.prop.g,e=mApply(M[w.id],w.ox+m.x*w.c.width,w.oy+m.y*w.c.height); return [e.x,e.y];}; const a=t.map(at),b=[...t].reverse().map(at).reverse(); let jump=0; for(let k=1;k<a.length;k++) jump=Math.max(jump,Math.hypot(a[k][0]-a[k-1][0],a[k][1]-a[k-1][1])); return [JSON.stringify(a)===JSON.stringify(b),jump];}", A); ok(z[0], f'phát mượt theo 2 chiều: chuôi ở cùng chỗ (bước lớn nhất {z[1]:.0f} px)')
        # --- lưu, mở lại, ZIP ---
        KEEP = "g=>JSON.stringify([S.frames.map(f=>f.ps?Object.values(f.ps):0),S.frames.map(f=>{const T=vwShown(f,vwAll().find(q=>q[0].vw.k&&q[0].vw.g===g)||[]);return T&&lyrParts(T.id).map(p=>(f.pp[p.id]||{}).pv||0);}),S.pp.parts.map(p=>(p.alts||[]).map(a=>[a.name,a.ps,a.dx,a.dy,a.c.width,a.c.height]))])"
        k0 = await ev(KEEP, A); q0 = await ev(HAND, [A, N]); await ev("async()=>{histFlush(); await saveProject();}"); await pg.wait_for_function("!saving&&!saveAgain", timeout=30000); await pg.reload(); await pg.wait_for_timeout(1200)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_function("n=>S.frames.length===n", arg=N + 1, timeout=15000); await ev("async()=>{for(const f of S.frames) await ensureLoaded(f);}"); ok(await ev(KEEP, A) == k0 and [(await ev(SHOT, [i, []]))[1] for i in (0, N - 1, N)] == [fw[0], fw[N - 1], fw[N]], 'lưu, tải lại trang: dữ liệu và hình y hệt')
        await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=60000)
        async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
        await (await dl.value).save_as('kho_ban_tay.zip')
        old = await ev("curProjId"); await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'k.zip',{type:'application/zip'}));}", base64.b64encode(open('kho_ban_tay.zip', 'rb').read()).decode()); await pg.wait_for_function("o=>curProjId!==o&&S.frames.length>5", arg=old, timeout=30000); await ev("async()=>{for(const f of S.frames) await ensureLoaded(f);}")
        A2 = await ev("g=>(vwAll().find(q=>q[0].vw.g===g)||vwAll().find(q=>q.some(r=>lyrParts(r.id).some(p=>(p.alts||[]).length))))[0].vw.g", A); q = await ev(HAND, [A2, N]); ok(await ev(KEEP, A2) == k0 and q == q0, 'ZIP mở lại: hình tay, điểm, khoá y hệt'); ok([(await ev(SHOT, [i, []]))[1] for i in (N - 1, N)] == [fw[N - 1], fw[N]], 'ZIP mở lại: vẽ ra y hệt')
        # --- buông kiếm: tay về hình gốc; hoàn tác ---
        await ev("async w=>{await selectFrame(S.frames.length-2); window._w=S.pp.parts.find(p=>p.prop); await prDrop(_w.id,false);}", SW); q = await ev(HAND, [A2, N - 1]); ok(not q['R'] and not q['L'], 'buông kiếm: 2 tay về hình gốc'); await ev("undo()"); await pg.wait_for_timeout(100); ok((await ev(HAND, [A2, N - 1]))['R']['sh'] == 'grip', 'hoàn tác: tay nắm lại')
        # --- API + màn dọc ---
        img = await ev(PNG, [M_, F_, None]); r = await ev("async([g,im])=>{const a=await FrameStudioPoses.assign(g,{angle:180,kind:'hand',shape:'grip',side:'R',image:im,name:'Nắm sau lưng',anchorPoint:{x:80,y:24},gripPoint:{x:80,y:150},frontLayer:[[{x:20,y:120},{x:140,y:120},{x:140,y:170}]]}); return [a.ok,FrameStudioPoses.listPictures(g).pictures.find(p=>p.name==='Nắm sau lưng'),FrameStudioPoses.parseName('tay_phai_nghieng_nam_kiem_01.png').shape];}", [A2, img]); ok(r[0] and r[1]['gripPoint'] and len(r[1]['frontLayer']) == 1 and r[1]['pictureId'] and r[2] == 'grip', 'API: gán hình có tên, điểm nắm, lớp ngón trước')
        await pg.set_viewport_size({'width': 800, 'height': 1280}); await openp(); await pg.wait_for_timeout(300); q = await ev("()=>{const s=document.querySelector('#hnCv').getBoundingClientRect(); return [s.top>=0&&s.bottom<=innerHeight&&s.height>200,[...document.querySelectorAll('.dlg button,.dlg select')].filter(b=>b.offsetParent).every(b=>b.getBoundingClientRect().height>=40),document.querySelector('.dlg').scrollWidth<=document.querySelector('.dlg').clientWidth+1];}"); ok(all(q), f'màn dọc: thấy khung xem, nút đủ to, không tràn ngang {q}'); await pg.screenshot(path='kho_ban_tay_doc.png'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        ok(await ev("!HND"), 'Esc đóng bảng'); print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
