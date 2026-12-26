import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, re, subprocess, zipfile
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9708'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🎭 Hình thay theo động tác (R6): bàn tay, cả tay, cả dáng theo góc + động tác + pha + bên; điểm neo đúng khớp, thứ tự layer giữ nguyên, không nội suy
# hình, thiếu hình thì báo rõ, lật ngang chỉ khi được phép, 2 nhân vật không dính nhau, 1 bước hoàn tác, khung mẫu, ZIP, bảng 🎭 trên màn hình.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read(); READY = re.search(r'READY = """(.*?)"""', open(os.path.join(HERE, 'test_vo_thuat_r4r5.py'), encoding='utf-8').read(), re.S).group(1)
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.r3,f.lip,f.ps||null]),S.pp.parts.map(p=>[p.id,(p.alts||[]).map(a=>[a.name,a.ps||null,a.c&&a.c.width])]),undoStack.length,S.cur])"
# hình cả dáng đang hiện ở frame i: điểm neo của hình trên khung, và khớp của bộ xương mà nó phải nằm lên
POSE = """([g,i])=>{const f=S.frames[i],T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)),fl=!!(f.pp[T.id]&&f.pp[T.id].fl),h=lyrParts(T.id).find(p=>p.psh==='pose'),q=h&&f.pp[h.id]; if(!q||!q.pv) return null; const ps=h.alts[q.pv-1].ps,M=ppMats(vwPose(f)),{map}=r3Map(T,fl),a=mApply(M[h.id],h.ox+ps.ax,h.oy+ps.ay),J=ps.at==='foot'?psFoot(map,M,fl?psFlip(ps.fs):ps.fs):rjAt(map.joints[ps.at],M),k=r3At(g,i);
  return {sh:ps.sh,side:ps.side,off:Math.hypot(a.x-J.x,a.y-J.y),hit:!!(k&&(k.c||k.t)),left:lyrParts(T.id).filter(p=>p.id!==h.id&&!(f.pp[p.id]||{}).ph).length};}"""
# 1 người vẽ riêng ở frame i → chữ ký ảnh
ONE = """async([g,i,w])=>{await selectFrame(i); const f=S.frames[i],T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)),c=makeCanvas(W/2,H/2),x=c.getContext('2d',{willReadFrequently:true}); x.scale(.5,.5); const o=ppOnlyRoot; ppOnlyRoot=T.id; drawPuppet(x,f.pp,f.lip); ppOnlyRoot=o; const d=x.getImageData(0,0,c.width,c.height).data; let k=5381,n=0; for(let j=0;j<d.length;j++){k=(k*33+d[j])|0; if(j%4===3&&d[j]>99) n++;} return {k,n};}"""
# ảnh thử: 1 ô màu riêng trên nền trong suốt
PNG = "([w,h,col])=>{const c=makeCanvas(w,h),x=c.getContext('2d'); x.fillStyle=col; x.fillRect(0,0,w,h); return c.toDataURL();}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, accept_downloads=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def ps(fn, *a): return await ev("async([n,a])=>JSON.parse(JSON.stringify(await FrameStudioPoses[n](...a)))", [fn, list(a)])
        async def back(): await ev("undo()"); await pg.wait_for_timeout(30)
        fid = lambda i: ev("i=>S.frames[i].id", i)
        await pg.goto('http://localhost:9708/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'hinh thay')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 420); await pg.wait_for_timeout(450); await ev("histFlush()")
        # --- chưa có hình: vẫn chạy bằng bộ xương, danh sách ghi rõ thiếu gì ---
        s0 = await ev(SIG); full = await ps('listMissing', A, {'all': True}); miss = full['missing']; hands = [m for m in miss if m['kind'] == 'hand']; poses = [m for m in miss if m['kind'] == 'pose']
        ok({m['shape'] for m in hands} == {'fist', 'open', 'palm', 'point', 'sword', 'seal'} and {m['shape'] for m in poses} == {'tuck', 'airhit', 'arch', 'lowland', 'twin'} and len({m['angle'] for m in poses}) == 5, f"danh sách thiếu: {len(hands)} bàn tay, {len(poses)} dáng, đủ 5 góc")
        ok(all(m['hint'] and m['anchor'] and m['fileName'].endswith('.png') and 'side' in m for m in miss) and len({m['fileName'] for m in miss}) == len(miss), 'mỗi hình thiếu có góc, bên, điểm neo, cách vẽ, tên file riêng')
        t = await ps('template', A, {'angle': 90, 'kind': 'pose', 'shape': 'tuck', 'side': 'R'}); ok(t['ok'] and t['height'] >= 500 and t['image'].startswith('data:image/png'), f"khung mẫu {t['width']}×{t['height']}: {t['fileName']}")
        ok(await ev(SIG) == s0, 'xem danh sách, khung mẫu: dự án không đổi gì')
        # --- 6 kiểu tay ---
        plain = await ev(ONE, [A, 5, 0]); u0 = await ev("undoStack.length"); r = await ps('addHands', A); ok(r['ok'] and r['added'] == len(hands) and await ev("undoStack.length") == u0 + 1, f"thêm {r['added']} hình bàn tay = 1 bước hoàn tác"); ok((await ps('listPictures', B))['pictures'] == [], 'nhân vật kia không bị thêm hình')
        F = [await fid(i) for i in range(6)]; seen = {}
        for h in ('fist', 'open', 'palm', 'point', 'sword', 'seal'):
            r = await ps('setFrames', A, [F[5]], {'action': 'guard', 'rightHand': h, 'leftHand': '-'}, {'overwrite': True}); q = await ps('getFrame', A, F[5]); ok(r['ok'] and [(s['shape'], s['kind']) for s in q['shown']] == [(h, 'hand')], f'đổi bàn tay phải: {h}'); seen[h] = (await ev(ONE, [A, 5, 0]))['k']
        ok(len(set(seen.values())) == 6 and plain['k'] not in seen.values(), '6 kiểu tay cho 6 hình khác nhau')
        w = await ev("([g])=>{const f=S.frames[5],T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)),fl=!!(f.pp[T.id]&&f.pp[T.id].fl),h=psHandPart(T,fl?'L':'R'),a=h.alts[f.pp[h.id].pv-1],M=ppMats(vwPose(f)),p=mApply(M[h.id],h.ox+a.dx+a.ps.ax,h.oy+a.dy+a.ps.ay),J=rjAt(r3Map(T,fl).map.joints.wristR,M); return Math.hypot(p.x-J.x,p.y-J.y)}", [A, 0]); ok(w <= 1, f'cổ tay của hình nằm trên cổ tay bộ xương: lệch {w:.2f} px')
        r = await ps('setFrames', A, [F[5]], {'action': 'palm', 'phase': 'strike', 'side': 'R'}); ok(not r['ok'] and r['error']['code'] == 'WOULD_OVERWRITE', 'đặt đè frame đã đặt: báo, không tự ghi')
        await ps('setFrames', A, [F[5]], {'action': 'palm', 'phase': 'strike', 'side': 'R'}, {'overwrite': True}); q = await ps('getFrame', A, F[5]); ok({(s['side'] == 'R') != q['mirrored']: s['shape'] for s in q['shown']} == {True: 'palm', False: 'fist'}, 'bảng mặc định: chưởng phải thì tay phải đẩy lòng bàn tay, tay trái nắm')
        ok((await ps('clearFrames', A, [F[5]]))['ok'] and (await ev(ONE, [A, 5, 0]))['k'] == plain['k'], 'bỏ nhãn: hình về đúng như ban đầu')
        # --- cả tay: neo 2 đầu ---
        img = await ev(PNG, [40, 120, '#00a0ff']); r = await ps('assign', A, {'angle': 90, 'kind': 'limb', 'shape': 'tay-dai', 'part': 'armR', 'image': img, 'anchorPoint': {'x': 20, 'y': 4}, 'contactPoint': {'x': 20, 'y': 116}, 'actions': ['palm'], 'phases': ['strike']}); ok(r['ok'], 'gán hình cả tay phải')
        n0 = await ev("undoStack.length"); r = await ps('setFrames', A, [F[5]], {'action': 'palm', 'phase': 'strike', 'side': 'R'}); q = await ps('getFrame', A, F[5]); ok('limb' in [s['kind'] for s in q['shown']] and len(q['hiddenPartIds']) >= 2, f"hiện cả tay, giấu {len(q['hiddenPartIds'])} mảnh tay cũ")
        w = await ev("g=>{const f=S.frames[5],T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)),fl=!!(f.pp[T.id]&&f.pp[T.id].fl),h=lyrParts(T.id).find(p=>/^arm/.test(p.psh||'')&&f.pp[p.id]&&f.pp[p.id].pv),ps=h.alts[f.pp[h.id].pv-1].ps,M=ppMats(vwPose(f)),m=r3Map(T,fl).map,d=(x,y,j)=>{const a=mApply(M[h.id],h.ox+x,h.oy+y),b=rjAt(m.joints[j],M);return Math.hypot(a.x-b.x,a.y-b.y)}; return Math.max(d(ps.ax,ps.ay,'shoulderR'),d(ps.hx,ps.hy,m.joints.handR?'handR':'wristR'));}", A); ok(w <= 1, f'2 đầu hình nằm trên vai và bàn tay: lệch {w:.2f} px')
        q = await ps('getFrame', A, F[5]); await ps('setFrames', A, [F[5]], {'action': 'palm', 'phase': 'guard', 'side': 'R'}, {'overwrite': True}); ok('limb' not in [s['kind'] for s in (await ps('getFrame', A, F[5]))['shown']], 'sang pha khác: hình cả tay tự tắt')
        await ps('clearFrames', A, [F[5]]); await ps('remove', A, {'angle': 90, 'kind': 'limb', 'shape': 'tay-dai', 'part': 'armR'})
        # --- cả dáng trong cảnh không chiến ---
        for g in (A, B): r = await ps('addTemporaryPoses', g); ok(r['ok'] and r['added'] >= 40, f"dựng {r['added']} dáng tạm từ xương")
        await ps('addHands', B); r = await ev("async a=>JSON.parse(JSON.stringify(await FrameStudioAirFight.create(a)))", {'fighterA': A, 'fighterB': B, 'frameId': F0, 'camera': 'none'}); ok(r['ok'], 'dựng cảnh không chiến trên 2 nhân vật có hình thay')
        z = await ev("g=>vwAll().find(q=>q[0].vw.g===g).map(r=>lyrOrder().indexOf(r))", A); used = {}
        for g in (A, B):
            L = [await ev(POSE, [g, i]) for i in range(6, 156)]; worst = max((q['off'], i + 6) for i, q in enumerate(L) if q and not (q['hit'] and q['sh'] in ('airhit', 'twin'))); used[g] = {q['sh'] for q in L if q}
            ok(worst[0] <= 2, f"{'A' if g == A else 'B'}: neo của hình cả dáng lệch bộ xương nhiều nhất {worst[0]:.2f} px (frame {worst[1]}), dùng {sorted(used[g])}"); ok(all(q['left'] == 0 for q in L if q), 'lúc hiện cả dáng thì mọi mảnh cũ đều giấu')
        ok({'tuck', 'airhit'} <= used[A] and {'tuck', 'arch'} <= used[B], 'co chân, đánh trên không, ngửa người đều được dùng'); m = await ev("async()=>JSON.parse(JSON.stringify(await FrameStudioAirFight.measure()))"); ok(m['soleLock']['max'] <= 2 and m['contact']['max'] <= 5, f"có hình thay: đế khoá lệch {m['soleLock']['max']:.2f} px, điểm chạm lệch {m['contact']['max']:.2f} px")
        ok(await ev("g=>vwAll().find(q=>q[0].vw.g===g).map(r=>lyrOrder().indexOf(r))", A) == z, 'thứ tự layer không đổi')
        # phát mượt không nội suy số thứ tự hình: giữa 2 frame luôn đúng hình của frame trước hoặc sau
        r = await ev("()=>{let n=0,bad=0; for(let i=6;i<155;i++) for(const t of [.3,.7]){const P=ppPoseAt(i,S.frames[i].dur/1000*t); for(const p of S.pp.parts){const v=P[p.id]&&P[p.id].pv; if(v===undefined) continue; n++; const a=(S.frames[i].pp[p.id]||{}).pv,b=(S.frames[i+1].pp[p.id]||{}).pv; if(v!==a&&v!==b||!Number.isInteger(v)) bad++;}} return [n,bad]}"); ok(r[0] > 200 and r[1] == 0, f'phát mượt: {r[0]} lần có hình thay, không lần nào ra hình lẻ')
        # đổi hình trước / sau: thân không nhảy chỗ quá mức chuyển động thật của hông
        r = await ev("gs=>gs.map(g=>{const G=vwAll().find(q=>q[0].vw.g===g),st=i=>{const f=S.frames[i],T=vwShown(f,G),b=vwBox(f,T.id),h=lyrParts(T.id).find(p=>p.psh==='pose'),k=r3At(g,i); return {v:h&&f.pp[h.id]&&f.pp[h.id].pv||0,b,k,T:T.id}}; const o=[]; for(let i=7;i<156;i++){const a=st(i-1),b=st(i); if(a.v!==b.v||a.T!==b.T) o.push(i);} return o})", [A, B]); ok(all(len(q) >= 4 for q in r), f'đổi hình ở frame A {r[0]} · B {r[1]}')
        warn = await ps('getFrame', A, await fid(r[0][0])); ok(any(w['code'] == 'TEMPORARY' for w in warn['warnings']) or warn['shown'], 'dáng tạm luôn kèm cảnh báo')
        need = (await ps('listMissing', A))['missing']; ok(need and all(m['frameIds'] for m in need) and all(m['reason'] == 'TEMPORARY' for m in need if m['kind'] == 'pose'), f'phim này cần vẽ thật {len(need)} hình, ghi rõ frame dùng')
        # --- hình vẽ thật thay dáng tạm; cấm lật ---
        hold = [i for i in range(6, 156) if (await ev(POSE, [A, i]) or {}).get('sh') == 'tuck'][0]; q = await ps('getFrame', A, await fid(hold)); s = next(x for x in q['shown'] if x['kind'] == 'pose'); key = {'angle': s['angle'], 'kind': 'pose', 'shape': 'tuck', 'side': s['side']}
        t = await ps('template', A, key); u0 = await ev("undoStack.length"); r = await ps('assign', A, {**key, 'image': t['image'], 'fromTemplate': True}); s2 = next(x for x in (await ps('getFrame', A, await fid(hold)))['shown'] if x['kind'] == 'pose'); ok(r['ok'] and not s2['temporary'] and await ev("undoStack.length") == u0 + 1, 'nạp hình theo khung mẫu: thay dáng tạm, hết cảnh báo, 1 bước hoàn tác'); ok((await ev(POSE, [A, hold]))['off'] <= 2 and abs(s2['height'] - s['height']) < 0.45 * s['height'], 'hình nạp theo khung mẫu nằm đúng điểm neo, đúng cỡ'); await back()
        bi = [i for i in range(6, 156) if (await ev(POSE, [B, i]) or {}).get('sh') == 'arch'][0]; n1 = (await ev(ONE, [B, bi, 0]))['n']; ang = (await ps('getFrame', B, await fid(bi)))['angle']; q = await ps('getFrame', B, await fid(bi)); s = next(x for x in q['shown'] if x['kind'] == 'pose')
        L = await ev("async([g,i])=>{const f=S.frames[i],T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)),t={a:'hit',k:'knock'},h=lyrParts(T.id).find(p=>p.psh==='pose'),a=h.alts.find(z=>z.ps.sh==='arch'),was=a.ps; a.ps={...was,mir:0}; const x=psResolve(T,true,t),y=psResolve(T,false,t); a.ps=was; const z=psResolve(T,true,t); return [!!x.pose,x.warn.map(w=>w.code),!!y.pose,!!z.pose];}", [B, bi]); ok(L[0] is False and 'FLIP_NOT_ALLOWED' in L[1] and L[2] and L[3], 'cấm lật: đang lật ngang thì không dùng hình, báo rõ, quay về bộ xương; không lật thì vẫn dùng')
        # thiếu đúng 1 dáng ở đúng góc: dùng bộ xương đúng góc, không mượn góc khác
        r = await ps('remove', B, {'angle': s['angle'], 'kind': 'pose', 'shape': 'arch', 'side': None}); q = await ps('getFrame', B, await fid(bi)); ok(r['ok'] and all(x['kind'] != 'pose' for x in q['shown']) and any(w['code'] == 'MISSING' and w['shape'] == 'arch' for w in q['warnings']) and q['angle'] == ang, 'thiếu hình đúng góc: báo rõ, dùng bộ xương của đúng góc đó'); n2 = (await ev(ONE, [B, bi, 0]))['n']; ok(0.75 < n2 / n1 < 1.33, f'nhân vật vẫn hiện đủ bằng bộ xương ({n2} so với {n1} điểm ảnh)'); bf = await fid(bi); ok(any(w['frameId'] == bf for w in r['warnings']), 'lệnh gỡ hình trả luôn danh sách frame bị thiếu'); await back(); ok((await ev(POSE, [B, bi]))['sh'] == 'arch', 'hoàn tác: hình trở lại')
        # xem trước bằng API không đổi dự án
        s1 = await ev(SIG); v = await ps('previewImage', A, await fid(hold), {'pose': 'twin'}, {'width': 320}); ok(v['ok'] and v['width'] == 320 and await ev(SIG) == s1, 'xem trước bằng API: dự án không đổi gì')
        for bad, code in (((A, {'angle': 90, 'kind': 'pose', 'shape': 'tuck', 'side': 'R', 'image': 'x'}), 'INVALID_ARGUMENT'), ((A, {'angle': 17, 'kind': 'pose', 'shape': 'tuck', 'side': 'R', 'image': img}), 'VIEW_NOT_FOUND'), (('x', {}), 'CHARACTER_NOT_FOUND'), ((A, {'angle': 90, 'kind': 'hand', 'shape': 'fist', 'image': img}), 'INVALID_ARGUMENT'), ((A, {'angle': 90, 'kind': 'pose', 'shape': 'tuck', 'side': 'R', 'image': 'data:image/png;base64,AAAA'}), 'BAD_IMAGE')):
            r = await ps('assign', *bad); ok(not r['ok'] and r['error']['code'] == code, f'assign sai → {code}')
        ok(await ev(SIG) == s1, 'lệnh sai không đổi gì')
        # --- ZIP ---
        look = [(await ev(ONE, [g, i, 0]))['k'] for g in (A, B) for i in (hold, bi, 90, 150)]; await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=30000)
        async with pg.expect_download() as d: await pg.click('text=Lưu file ZIP')
        zp = os.path.join(OUT, 'hinh_thay.zip'); await (await d.value).save_as(zp); await pg.keyboard.press('Escape'); pics = (await ps('listPictures', A))['pictures']; old = await ev("curProjId")
        await ev("async b=>{const u=Uint8Array.from(atob(b),c=>c.charCodeAt(0)); await importZip(new File([u],'k.zip',{type:'application/zip'}));}", base64.b64encode(open(zp, 'rb').read()).decode()); await pg.wait_for_function("o=>curProjId!==o&&S.frames.length>150", arg=old); await pg.wait_for_timeout(800)
        ok((await ps('listPictures', A))['pictures'] == pics, f'mở lại ZIP: đủ {len(pics)} hình, đúng luật và điểm neo'); ok([(await ev(ONE, [g, i, 0]))['k'] for g in (A, B) for i in (hold, bi, 90, 150)] == look, 'mở lại ZIP: hình vẽ y như trước')
        # --- bảng trên màn hình ---
        await pg.evaluate("document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))"); await ev("i=>selectFrame(i)", 2); await pg.wait_for_timeout(500); await ev("histFlush()"); s2 = await ev(SIG)
        await ev("void psDialog(vwShown(curFrame(),vwAll()[0]).id)"); await pg.wait_for_selector('#psBody .psPic'); sm = await ev("[...document.querySelectorAll('.rjDlg button')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).filter(r=>r.height<43.5||r.width<43.5).length"); ok(sm == 0, 'nút trong bảng đủ to cho ngón tay')
        await pg.click('[data-psk="pose"]'); await pg.wait_for_selector('#psTemp'); await pg.screenshot(path='hinh_thay_bang.png')
        await pg.click('[data-pst="time"]'); await pg.fill('#psA', '1'); await pg.fill('#psB', '3'); await pg.select_option('[data-psg="R"]', 'sword'); await pg.click('#psSet'); ok('chưa áp dụng' in await pg.inner_text('#psState'), 'bảng: có thay đổi chưa áp dụng'); ok(await ev(SIG) == s2, 'bảng: chỉnh và xem trước, dự án không đổi gì')
        await pg.click('#psSet'); ok('đã đặt tay' in await pg.inner_text('#psOver'), 'bảng: đặt đè thì hỏi trước')
        await pg.click('[data-pst="miss"]'); await pg.wait_for_timeout(300); ok('Neo' in await pg.inner_text('#psBody'), 'bảng: tab Còn thiếu ghi điểm neo và cách vẽ'); await pg.click('[data-psw="1"]')
        async with pg.expect_download(timeout=60000) as d: await pg.click('#psZip')
        zp = os.path.join(OUT, 'hinh_can_ve.zip'); await (await d.value).save_as(zp); N = zipfile.ZipFile(zp).namelist(); ok(any(n.endswith('danh-sach.txt') for n in N) and sum(n.endswith('.png') for n in N) > 30, f'tải khung mẫu: {len(N)} file kèm danh sách')
        u0 = await ev("undoStack.length"); await pg.click('#psGo'); await pg.wait_for_function("u=>undoStack.length===u+1", arg=u0); q = await ps('getFrame', await ev("vwAll()[0][0].vw.g"), await fid(1)); ok('sword' in [s['shape'] for s in q['shown']], 'bảng: Áp dụng = 1 bước hoàn tác, frame 1–3 dùng kiếm chỉ')
        await back(); await pg.wait_for_timeout(100); a, b2 = json.loads(await ev(SIG)), json.loads(s2); ok(a[0] == b2[0] and a[1] == b2[1], 'hoàn tác 1 lần: về đúng như trước')
        await pg.set_viewport_size({'width': 800, 'height': 1280}); await ev("void psDialog()"); await pg.wait_for_selector('#psBody'); await pg.wait_for_timeout(300); ok(await ev("document.querySelector('.rjDlg').scrollWidth<=document.querySelector('.rjDlg').clientWidth+1"), 'màn dọc: bảng không tràn ngang'); await pg.screenshot(path='hinh_thay_doc.png'); await pg.keyboard.press('Escape')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
