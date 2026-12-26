import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, math, re, subprocess, time, zipfile
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9927'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R2] 🦴 Liên kết khớp: tự nhận diện, khớp ảo / che, điểm neo đi theo mảnh (so với phép biến hình tự tính trong Python, không tin ok:true),
# tư thế nghỉ, tính độc lập giữa góc và nhân vật, rồi mọi đường lưu trữ: undo, IndexedDB, ZIP thật, nhân bản dự án, Kho, hồ sơ, ZIP cũ.
# Cùng nhân vật mẫu với R1: 0° = 15 mảnh, 90° = 12, 180° = 10. Chạy ở 1280×720 và 720×1280.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur,ppSel,S.pp.parts.map(p=>p.tip||null)]);})()"
SEED = """(async()=>{for(let k=0;k<5;k++){const f=newFrameObj(S.bgs[0].id);S.frames.push(f);loaded.push(f);} S.frames.forEach(f=>{f.dur=200;}); buildStrip();updateFrameUI();setTool('puppet');await selectFrame(0);
  const x=W*0.3, y=W*0.72; T.a0=await T.make('front',T.hex('front'),x,'Đệ tử trước'); T.a90=await T.make('side',T.hex('side'),x+40,'Đệ tử nghiêng'); T.a180=await T.make('back',T.hex('back'),x-30,'Đệ tử lưng');
  T.b0=await T.make('front',T.hex('front2'),y,'Sư huynh trước',1.1); T.b90=await T.make('side',T.hex('side2'),y,'Sư huynh nghiêng',1.1);
  S.frames.forEach(f=>{f.ppK={}; for(const r of ppRoots()) ppLayerSetKey(f,r.id,true);});
  await vwSetGroup(T.a0,{front:T.a0,sideR:T.a90,back:T.a180},'Đệ tử',false); await vwSetGroup(T.b0,{front:T.b0,sideR:T.b90},'Sư huynh',false); T.A=ppPart(T.a0).vw.g; T.B=ppPart(T.b0).vw.g; histFlush(); })()"""
async def run(b, W, H, tag):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800} if W > H else {'width': 800, 'height': 1280}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    def good(c, m): ok(c, f'[{tag}] {m}')
    async def api(fn, *a): return await ev("async([fn,a])=>JSON.parse(JSON.stringify(await FrameStudioRig[fn](...a)))", [fn, list(a)])
    async def settle(): await ev("histFlush()"); await pg.wait_for_timeout(450)
    async def imp(path):
        old = await ev("curProjId"); await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'r2.zip',{type:'application/zip'}));}", base64.b64encode(open(path, 'rb').read()).decode()); await pg.wait_for_timeout(1000)
        return await ev("curProjId") != old
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:9927/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await ev(f"createProject({W},{H},'R2 {tag}')"); await pg.wait_for_function(f"W==={W}&&H==={H}"); await ev(FIX); await ev(SEED); await settle()
    A, B = await ev("[T.A,T.B]")
    async def names(ang, m=None):   # khớp → (tên mảnh, kiểu)
        m = m or (await api('getMapping', A, ang))['mapping']['joints']; nm = await ev("Object.fromEntries(S.pp.parts.map(p=>[p.id,p.name]))"); return {k: (nm.get(v.get('partId')), v['type']) for k, v in m.items()}

    # ---- 1–3: ba góc, số mảnh khác nhau, tự nhận diện theo vai trò; bên giải phẫu
    g = next(q for q in (await api('listGroups'))['groups'] if q['groupId'] == A); good([v['angle'] for v in g['views']] == [0, 90, 180] and [v['parts'] for v in g['views']] == [15, 12, 10], '3 góc 0° / 90° / 180° có 15 / 12 / 10 mảnh')
    s0 = await ev(STATE); pic = [await ev(f"T.png({i})") for i in (0, 3)]; P = {a: await api('previewAutoMap', A, a) for a in (0, 90, 180)}
    for fn, a in (('getSchema', ()), ('getMapping', (A, 90)), ('getAnchors', (A, 180)), ('validate', (A,)), ('compareViews', (A, 0, 90)), ('exportDescriptor', (A,))): good((await api(fn, *a))['ok'], f'{fn} chạy')
    good(await ev(STATE) == s0 and pic == [await ev(f"T.png({i})") for i in (0, 3)], 'đọc + xem trước: dự án, undo và ảnh PNG y hệt')
    n = await names(0, P[0]['mapping']['joints']); good(n['head'] == ('Đầu', 'pivot') and n['elbowR'] == ('Cẳng tay trái', 'pivot') and n['shoulderL'] == ('Tay phải', 'pivot') and n['kneeR'] == ('Ống chân trái', 'pivot') and n['ankleL'] == ('Ống chân phải', 'tip') and n['handR'][0] == 'Bàn tay trái', '0°: mảnh ghi "trái" theo màn hình = bên PHẢI của nhân vật')
    good(P[0]['side']['mode'] == 'swap' and P[0]['side']['sure'] and [q['jointId'] for q in P[0]['joints'] if q['action'] == 'none'] == ['neck', 'footL', 'toeL', 'footR', 'toeR'] and P[0]['errors'] == 0, '0°: nói rõ là đã đổi bên; đủ 19 khớp, chỉ thiếu cổ + bàn chân vì hình không có mảnh đó')
    n = await names(90, P[90]['mapping']['joints']); good(n['shoulderR'][0] == 'Tay gần' and n['shoulderL'][0] == 'Tay xa' and n['kneeR'][0] == 'Ống chân gần' and P[90]['side']['mode'] == 'same', '90°: tay gần người xem = tay phải')
    n = await names(180, P[180]['mapping']['joints']); good(n['shoulderR'][0] == 'Tay trái' and n['shoulderL'][0] == 'Tay phải' and P[180]['side']['mode'] == 'swap', '180°: tay phải của nhân vật nằm bên phải màn hình')
    # ---- 5, 6: 1 mảnh nhiều khớp, khớp ảo
    j = P[180]['mapping']['joints']; arm = await ev("T.part(T.a180,'armL').id"); good([k for k in j if j[k].get('partId') == arm and k.endswith('R')] == ['shoulderR', 'elbowR', 'wristR'] and j['elbowR']['type'] == 'virtual', '180°: tay 1 mảnh chứa vai, khuỷu ảo, cổ tay')
    j = P[0]['mapping']['joints']; good(len({j[k]['partId'] for k in ('pelvis', 'spine', 'chest')}) == 1 and all(j[k]['type'] == 'virtual' for k in ('pelvis', 'spine', 'chest')), 'Hông, cột sống, ngực nằm trên 1 mảnh Thân (khớp ảo)')
    un = await ev("undoStack.length")
    for a in (0, 90, 180): r = await api('applyMapping', A, a, P[a]['mapping']); good(r['ok'] and r['errors'] == 0 and r['changed'], f'áp dụng góc {a}° {r.get("error") or r.get("issues")}')
    good(await ev("undoStack.length") == un + 3 and pic == [await ev(f"T.png({i})") for i in (0, 3)], 'mỗi góc 1 bước hoàn tác, hình không đổi'); good(not (await api('applyMapping', A, 90, P[90]['mapping']))['changed'] and await ev("undoStack.length") == un + 3, 'áp dụng lại y hệt: không thêm bước hoàn tác')

    # ---- 4: vai trò và tên cãi nhau
    r = await ev("""(()=>{const p=T.part(T.b0,'armL'), was=p.name; p.name='Tay phải trên'; const R=rjAuto(ppPart(T.b0)); p.name=was; const it=R.items.find(q=>q.id==='shoulderR'), it2=R.items.find(q=>q.id==='shoulderL'), I=rjCheck(ppPart(T.b0),R.mapping); return {role:p.role, a:it, b:it2, note:R.notes.map(n=>n.code), codes:I.map(q=>q.code), st:rjStatus(R.mapping,I,'shoulderR')};})()""")
    good('ROLE_NAME_CONFLICT' in r['note'] and r['a']['conflict'] and r['a']['confidence'] < 0.7 and r['st'] == 'confirm' and 'ROLE_NAME_CONFLICT' in r['codes'] and r['role'] == 'armL', 'vai trò armL mà tên "Tay phải trên": cần xác nhận, không tự sửa vai trò')
    good(len(r['b']['candidates']) == 2 or len(r['a']['candidates']) == 2, 'đưa cả hai ứng viên')
    r = await ev("['Tay_Phai trên','ForeArmR','left-hand','CẲNG TAY TRÁI','ong chan phai','Mắt','Áo tay dài','Cờ','Đầu gối trái','head'].map(n=>{const q=rjNameSlot(n);return q?[q.slot,q.side].join():null})")
    good(r == ['arm,R', 'fore,R', 'hand,L', 'fore,L', 'shin,R', 'eyes,', None, None, 'shin,L', 'head,'], f'đọc tên Việt / Anh, có dấu / không dấu, bỏ qua đồ mặc {r}')
    # ---- 7, 8, 9: bị che, chưa thiết lập, đặt tay không bị ghi đè
    torso, far = await ev("[T.a90, T.part(T.a90,'foreL').id]")
    await api('setJoint', A, 90, 'elbowL', {'type': 'hidden', 'partId': far, 'x': 5, 'y': 6}); await api('setJoint', A, 90, 'handL', {'type': 'hidden'}); await api('removeJoint', A, 90, 'toeR') if (await api('getJoint', A, 90, 'toeR'))['status'] != 'unset' else None
    e, h, t, w = [await api('getJoint', A, 90, k) for k in ('elbowL', 'handL', 'toeR', 'wristL')]
    good([e['status'], h['status'], t['status']] == ['hidden', 'hidden', 'unset'] and e['local'] and h['local'] is None, 'bị che (có / không ước lượng) khác với chưa thiết lập')
    good((await api('getJointWorld', A, 90, 'elbowL'))['estimated'] and (await api('getJointWorld', A, 90, 'handL'))['error']['code'] == 'NO_POSITION' and (await api('getJointWorld', A, 90, 'toeR'))['error']['code'] == 'JOINT_NOT_MAPPED', 'vị trí khớp che là ước lượng; không có thì báo rõ')
    await api('setJoint', A, 90, 'head', {'type': 'point', 'partId': torso, 'x': 111, 'y': 222}); p2 = await api('previewAutoMap', A, 90); it = {q['jointId']: q for q in p2['joints']}
    r = await api('applyMapping', A, 90, P[90]['mapping']); hd = (await api('getJoint', A, 90, 'head'))['binding']
    good(it['head']['action'] == 'keep' and it['elbowL']['action'] == 'keep' and hd['x'] == 111 and hd['source'] == 'manual' and set(r['kept']) == {'head', 'elbowL'} and (await api('getJoint', A, 90, 'handL'))['status'] == 'hidden', 'nhận diện lại không ghi đè khớp đặt tay'); await api('setJoint', A, 90, 'head', {'type': 'pivot', 'partId': await ev("T.part(T.a90,'head').id")})

    # ---- 10–12: điểm neo theo mảnh khi dời, xoay, đổi cỡ, lật. Python tự nhân ma trận theo cây cha con
    fore = await ev("T.part(T.a0,'foreR').id"); await api('setAnchor', A, 0, 'blast', {'type': 'point', 'partId': fore, 'x': 700.25, 'y': 300.5, 'name': 'Điểm phóng chưởng'})
    lx, ly = 700.25, 300.5
    async def expect(fi):
        ch = await ev("([i,id])=>{const L=[]; let p=ppPart(id); while(p){const q=(S.frames[i].pp||{})[p.id]||{}; L.unshift({px:p.px,py:p.py,r:q.r||0,dx:q.dx||0,dy:q.dy||0,sx:q.sx==null?1:q.sx,sy:q.sy==null?1:q.sy,fl:!!q.fl}); p=p.parent&&ppPart(p.parent);} return L;}", [fi, fore])
        x, y = lx, ly
        for q in reversed(ch):   # từ mảnh con lên gốc: về khớp, co, xoay, trả khớp + dời
            u, v = (x - q['px']) * q['sx'] * (-1 if q['fl'] else 1), (y - q['py']) * q['sy']; a = math.radians(q['r']); x = q['px'] + q['dx'] + u * math.cos(a) - v * math.sin(a); y = q['py'] + q['dy'] + u * math.sin(a) + v * math.cos(a)
        return x, y
    F = await ev("S.frames.map(f=>f.id)"); worst = 0
    for i, code in ((0, ""), (1, "ppQ(f,T.part(r,'armR').id).r=-50; ppQ(f,id).r=35;"), (2, "Object.assign(ppQ(f,r),{dx:60,dy:-25,r:20});"), (3, "Object.assign(ppQ(f,r),{sx:0.6,sy:0.6}); ppQ(f,id).r=-70;"), (4, "Object.assign(ppQ(f,r),{fl:true,sx:1.4,sy:1.4,dx:-30});"), (5, "Object.assign(ppQ(f,r),{fl:true,r:-15,sx:0.8,sy:0.8}); ppQ(f,T.part(r,'armR').id).r=80; Object.assign(ppQ(f,id),{dx:4,dy:-6,sy:1.3,r:25});")):
        await ev("([i,id,c])=>{const f=S.frames[i], r=T.a0; ppLayerSetKey(f,r,true); f.pp={...f.pp}; new Function('f','r','id','ppQ','T',c)(f,r,id,ppQ,T); f.ver++; scheduleSave();}", [i, fore, code]); await settle()
        R = await api('getAnchorWorld', A, 0, 'blast', F[i]); ex = await expect(i); d = math.hypot(R['world']['x'] - ex[0], R['world']['y'] - ex[1]); worst = max(worst, d); good(d < 0.01 and R['local'] == {'x': 700.25, 'y': 300.5}, f'frame {i+1}: {["gốc","xoay 2 khớp","dời + nghiêng người","thu nhỏ","lật + phóng to","lật + nghiêng + dãn mảnh"][i]}, lệch {d:.4f} px')
    r = await api('getJointWorld', A, 0, 'elbowL', F[1]); w = await ev("(()=>{const f=S.frames[1],p=T.part(T.a0,'foreR'),M=ppMats(ppPoseFor0(f));const q=mApply(M[p.id],p.px,p.py);return [q.x,q.y]})()"); good(abs(r['world']['x'] - w[0]) < 0.01 and abs(r['world']['y'] - w[1]) < 0.01, 'khuỷu tay theo khớp xoay của mảnh')
    # khớp nằm đúng trên HÌNH đã vẽ: pixel ở cổ tay là màu da
    px = await ev("(async([x,y])=>{const f=S.frames[1],c=makeCanvas(W,H);await ensureLoaded(f);drawFrameBase(c.getContext('2d'),f,bgOf(f));return [...c.getContext('2d').getImageData(Math.round(x),Math.round(y),1,1).data].slice(0,3)})", [r['world']['x'] , r['world']['y']]); good(px in ([241, 194, 125], [220, 30, 30]), f'PIXEL tại khớp là hình cánh tay {px}')

    # ---- 13, 14: độc lập
    snap = lambda rid: ev(f"JSON.stringify(ppPart(T.{rid}).rj||null)")
    m0, m180, mb = await snap('a0'), await snap('a180'), await snap('b0'); good(mb == 'null', 'nhân vật kia chưa có liên kết nào')
    await api('setJoint', A, 90, 'neck', {'type': 'virtual', 'partId': torso, 'x': 300, 'y': 200}); await ev("(()=>{const p=T.part(T.a90,'armR'); p.px+=6; scheduleSave();})()"); await settle()
    good([m0, m180, mb] == [await snap('a0'), await snap('a180'), await snap('b0')], 'sửa 90° (liên kết + khớp mảnh): 0°, 180° và nhân vật kia không đổi')
    await api('applyMapping', B, 0, (await api('previewAutoMap', B, 0))['mapping']); ids = await ev("lyrParts(T.b0).map(p=>p.id)"); m = (await api('getMapping', B, 0))['mapping']; good(all(q.get('partId') in ids for box in ('joints', 'anchors', 'bones') for q in m[box].values()) and m0 == await snap('a0'), 'hai nhân vật cùng tên mảnh: mỗi bên dùng mảnh của mình')

    # ---- 15: tư thế nghỉ
    dr = await api('captureRestPose', A, 0, None); L = dr['rest']['bones']['upperArmL']; good(abs(L['length2D'] - math.hypot(18, 60) * 1.3) < 0.1 and abs(L['angle'] - math.degrees(math.atan2(60, 18))) < 0.1, f"hình gốc: bắp tay trái dài {L['length2D']} px, hướng {L['angle']}°")
    c1 = await api('captureRestPose', A, 0, F[1]); R = (await api('getRestPose', A, 0))['rest']; good(R['frameId'] == F[1] and not R['stale'] and abs(R['bones']['upperArmL']['length2D'] - L['length2D']) < 0.1 and abs(R['bones']['upperArmL']['angle'] - (L['angle'] - 50)) < 0.1 and R['parts'][fore]['rotation'] == 35, 'lấy dáng frame 2: dài không đổi, hướng xoay đúng −50°')
    c2 = await api('captureRestPose', A, 0, F[2]); good(abs(c2['rest']['bones']['upperArmL']['length2D'] - L['length2D']) < 0.1, 'người dời + nghiêng: chiều dài đo trong hệ nhân vật'); c3 = await api('captureRestPose', A, 0, F[3]); good(abs(c3['rest']['bones']['upperArmL']['length2D'] - L['length2D']) < 0.1, 'người thu nhỏ: chiều dài không đổi')
    good((await api('getRestPose', A, 90))['error']['code'] == 'REST_MISSING', 'đặt nghỉ cho 0° không tạo tư thế nghỉ cho 90°')
    await api('captureRestPose', A, 0, F[1]); feet = await ev("(b=>[b.x,b.y])(vwStand(S.frames[4],T.a0))"); others = await ev("JSON.stringify([0,1,2,3,5].map(i=>S.frames[i].pp))"); r = await api('applyRestPose', A, 0, F[4], 'frame'); await settle(); f2 = await ev("(b=>[b.x,b.y])(vwStand(S.frames[4],T.a0))")
    good(r['affectedFrameIds'] == [F[4]] and await ev("ppQ(S.frames[4],T.part(T.a0,'armR').id).r") == -50 and math.dist(feet, f2) < 1 and await ev("S.frames[4].pp[T.a0].fl===true") and others == await ev("JSON.stringify([0,1,2,3,5].map(i=>S.frames[i].pp))"), 'đưa frame 5 về tư thế nghỉ: đúng góc tay, giữ chỗ đứng và lật, frame khác không đổi')
    await ev("(()=>{const p=T.part(T.a0,'foreR'); p.tip={x:p.tip.x+20,y:p.tip.y}; scheduleSave();})()"); await settle(); v = await api('validate', A, 0); good(any(q['code'] == 'REST_STALE' for q in v['issues']) and (await api('getRestPose', A, 0))['rest']['stale'], 'dời đầu mút: báo tư thế nghỉ đã cũ, không tự sửa')
    await ev("undo()"); await pg.wait_for_timeout(300); good(not (await api('getRestPose', A, 0))['rest']['stale'], 'hoàn tác: hết cảnh báo')

    # ---- 18: undo / redo
    a = await snap('a0'); await api('setAnchor', A, 0, 'gripR', {'type': 'tip', 'partId': fore}); c = await snap('a0'); await ev("undo()"); await pg.wait_for_timeout(300); u = await snap('a0'); await ev("redo()"); await pg.wait_for_timeout(300); good(a != c and u == a and await snap('a0') == c, 'hoàn tác / làm lại liên kết')

    # ---- 16, 17: xoá mảnh đã liên kết; thay một góc
    bad = await ev("""(async()=>{const id=T.part(T.a180,'shinL').id; await ppSnapStep(()=>{S.pp.parts=S.pp.parts.filter(p=>p.id!==id); ppDropIds(new Set([id]));}); return id;})()"""); v = await api('validate', A, 180); q = [x for x in v['issues'] if x['code'] == 'PART_NOT_FOUND']
    good(q and not v['valid'] and (await api('getJoint', A, 180, 'kneeR'))['status'] == 'error' and (await api('getJoint', A, 180, 'kneeR'))['binding']['partId'] == bad, 'xoá mảnh: báo lỗi đúng khớp, liên kết còn để sửa'); await ev("undo()"); await pg.wait_for_timeout(350); good((await api('validate', A, 180))['valid'], 'hoàn tác xoá: hợp lệ lại')
    pre = await snap('a90'); await ev("vwUnlink(T.b90).then(()=>vwReplace(T.a90,T.b90))"); await pg.wait_for_timeout(400); m = await api('getMapping', A, 90); good(m['rootId'] == await ev("T.b90") and not m['mapped'] and pre == await snap('a90'), 'thay góc: layer mới không nhận liên kết cũ, layer cũ giữ liên kết của nó')
    await ev("undo()"); await pg.wait_for_timeout(300); await ev("undo()"); await pg.wait_for_timeout(300); good((await api('getMapping', A, 90))['rootId'] == await ev("T.a90") and pre == await snap('a90'), 'hoàn tác thay góc')
    d = await ev("""(()=>{const r=ppPart(T.a0),f=T.part(T.a0,'foreR').id,o=T.part(T.a90,'head').id,z=T.part(T.b0,'head').id,t=(j,x)=>rjCheck(r,{...rjEmpty('front'),joints:{root:{partId:r.id,type:'pivot',source:'manual'},...j},...x}).map(q=>q.code);
      return [t({head:{partId:'x',type:'pivot',source:'manual'}}),t({head:{partId:o,type:'pivot',source:'manual'}}),t({head:{partId:z,type:'pivot',source:'manual'}}),t({head:{partId:r.id,type:'point',x:NaN,y:1,source:'manual'}}),t({head:{partId:r.id,type:'point',x:Infinity,y:1,source:'manual'}}),t({shoulderL:{partId:f,type:'pivot',source:'manual'},elbowL:{partId:f,type:'pivot',source:'manual'}}),t({elbowL:{partId:f,type:'pivot',source:'manual'}}),
       t({shoulderL:{partId:f,type:'pivot',source:'manual'},elbowL:{partId:T.part(T.a0,'armR').id,type:'pivot',source:'manual'}}),t({shoulderL:{partId:T.part(T.a0,'armL').id,type:'pivot',source:'manual'},shoulderR:{partId:T.part(T.a0,'armR').id,type:'pivot',source:'manual'}}),t({},{anchors:{gripL:{partId:'x',type:'pivot',source:'manual'}}})];})()""")
    want = ['PART_NOT_FOUND', 'PART_OTHER_VIEW', 'PART_OTHER_CHARACTER', 'BAD_COORD', 'BAD_COORD', 'ZERO_BONE', 'REQUIRED_MISSING', 'BAD_HIERARCHY', 'SIDE_SWAPPED', 'ANCHOR_NO_PART']; good(all(w in x for w, x in zip(want, d)), f'kiểm tra lỗi: {want}')
    cyc = await ev("(()=>{const a=T.part(T.a0,'armR'),f=T.part(T.a0,'foreR'),was=a.parent; a.parent=f.id; const c=rjCheck(ppPart(T.a0)).map(q=>q.code); a.parent=was; return c;})()"); good('PART_CYCLE' in cyc, 'vòng lặp cha con: báo lỗi, không treo'); await settle()

    # ---- 19: IndexedDB; 20: ZIP thật; 21: nhân bản dự án
    full = "JSON.stringify([vwAll().map(g=>[g[0].vw.g,g.map(r=>[r.id,r.vw.k,r.rj])]),S.pp.parts.map(p=>[p.id,p.parent,p.px,p.py])])"
    d0 = await ev(full); pics = [await ev(f"T.png({i})") for i in (0, 4)]; keep = await ev("JSON.stringify(Object.fromEntries(Object.entries(T).filter(([k,v])=>typeof v==='string')))"); w0 = await api('getAnchorWorld', A, 0, 'blast', F[5])
    await ev("saveProject()"); await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_function("window.FrameStudioRig && S.pp && S.pp.parts.length>50"); await pg.wait_for_timeout(800); await ev(FIX); await ev(f"Object.assign(T,{keep})")
    good(d0 == await ev(full) and w0 == await api('getAnchorWorld', A, 0, 'blast', F[5]) and pics == [await ev(f"T.png({i})") for i in (0, 4)], 'lưu + mở lại từ IndexedDB: liên kết, toạ độ, ảnh y hệt')
    await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=30000)
    async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
    path = os.path.join(OUT, f'rig_r2_{tag}.zip'); await (await dl.value).save_as(path); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    good(await imp(path) and d0 == await ev(full) and w0['world'] == (await api('getAnchorWorld', A, 0, 'blast', F[5]))['world'] and pics == [await ev(f"T.png({i})") for i in (0, 4)], 'ZIP thật xuất → nhập: liên kết, toạ độ, ảnh y hệt')
    zf = zipfile.ZipFile(path); tj = json.loads(zf.read('timing.json')); rj = [p['rj'] for p in tj['puppet']['parts'] if p.get('rj')]; good(len(rj) == 4 and 'base64' not in json.dumps(rj) and len(json.dumps(rj)) < 60000, f'liên kết chỉ là số và chữ trong ZIP ({len(json.dumps(rj))//1024} KB cho 4 góc)')
    zid = await ev("saveNow().then(()=>curProjId)"); await ev("void projectsDialog()"); await pg.click(f'.prow[data-id="{zid}"] [data-pa=dup]'); cid = None
    for _ in range(60):
        cid = await ev("projIndex().then(L=>(L.find(p=>p.name.endsWith('(bản sao)'))||{}).id||null)")
        if cid: break
        await pg.wait_for_timeout(100)
    await pg.wait_for_timeout(300); await pg.click(f'.prow[data-id="{cid}"] [data-pa=open]'); await pg.wait_for_function("id=>curProjId===id&&!document.querySelector('.ov')", arg=cid)
    good(d0 == await ev(full), 'nhân bản dự án: đủ liên kết'); await api('removeJoint', A, 0, 'head'); await ev("saveNow()"); await ev("id=>openProject(id)", zid); await pg.wait_for_timeout(400); good(d0 == await ev(full), 'sửa bản sao không đụng bản gốc')

    # ---- 22, 23: Kho và nhân bản nhân vật: ID mới, không trỏ về nhân vật cũ
    REF = "rid=>{const r=ppPart(rid),own=new Set(lyrParts(rid).map(p=>p.id)),m=r.rj,L=[...Object.values(m.joints),...Object.values(m.bones),...Object.values(m.anchors)].filter(b=>'partId' in b); return {all:L.every(b=>own.has(b.partId)),n:L.length,rest:!m.rest||[...Object.keys(m.rest.parts),...Object.keys(m.rest.pose)].every(i=>own.has(i)),stale:rjRestDiff(r,rjOf(r)).length,codes:rjCheck(r).filter(q=>q.level==='error').map(q=>q.code)}}"
    old = await ev("[...new Set(S.pp.parts.map(p=>p.id))]"); w1 = await ev("ppMats({})[ppPart(T.a0).id]&&rjAt(ppPart(T.a0).rj.anchors.blast,ppMats({}))")
    await ev("ppSel=T.a0; void charLibSave()"); await pg.wait_for_selector('#vwLibName'); await pg.click('.ov:last-child .btns .primary'); await pg.wait_for_function("charLib().then(L=>L.length===1)"); await pg.wait_for_timeout(400)
    while await pg.query_selector('.ov'): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
    before = await ev("ppRoots().map(r=>r.id)"); src = await snap('a0'); await ev("charLib().then(L=>charLibAdd(L[0].id))"); await pg.wait_for_timeout(700); new = [i for i in await ev("ppRoots().map(r=>r.id)") if i not in before]
    R = {k: r for k, r in [(await ev("i=>ppPart(i).vw.k", i), await ev(REF, i)) for i in new]}
    good(len(new) == 3 and set(R) == {'front', 'sideR', 'back'} and all(q['all'] and q['rest'] and q['n'] > 20 and not q['codes'] for q in R.values()), 'Kho: 3 góc có liên kết riêng, chỉ dùng mảnh mới'); good(R['front']['stale'] == 0, 'tư thế nghỉ qua Kho vẫn khớp')
    nf = await ev("L=>L.find(i=>ppPart(i).vw.k==='front')", new)
    e = await ev("([a,b])=>{const M=ppMats({}),p=rjAt(ppPart(a).rj.anchors.blast,M),q=rjAt(ppPart(b).rj.anchors.blast,M),A=ppPart(a),B=ppPart(b);return [(p.x-A.px)-(q.x-B.px),(p.y-A.py)-(q.y-B.py),ppPart(b).rj.anchors.blast.name]}", [await ev("T.a0"), nf]); good(abs(e[0]) < 0.01 and abs(e[1]) < 0.01 and e[2] == 'Điểm phóng chưởng', 'điểm neo của bản nhân ở đúng chỗ trên người'); good(src == await snap('a0'), 'nhân vật gốc không đổi')
    NG = await ev("i=>ppPart(i).vw.g", nf); await api('setJoint', NG, 0, 'neck', {'type': 'hidden'}); good(src == await snap('a0') and NG != A, 'sửa bản nhân không đụng nhân vật gốc')
    # khung cỡ khác + 📤 file nhân vật / 📋 hồ sơ dùng chung charAddRec
    await ev(f"createProject({H},{W},'khung khac')"); await pg.wait_for_timeout(500); await ev("charLib().then(L=>charLibAdd(L[0].id))"); await pg.wait_for_timeout(700)
    r = await ev("(()=>{const r=ppRoots().find(q=>q.vw.k==='front'),b=r.rj.anchors.blast,p=ppPart(b.partId);return [b.x-p.px,b.y-p.py,rjRestDiff(r,rjOf(r)).length]})()")
    await ev("id=>openProject(id)", zid); await pg.wait_for_timeout(500); o = await ev("(()=>{const b=ppPart(T.a0).rj.anchors.blast,p=ppPart(b.partId);return [b.x-p.px,b.y-p.py]})()"); good(abs(r[0] - o[0]) < 0.01 and abs(r[1] - o[1]) < 0.01 and r[2] == 0, 'thêm vào dự án khung khác: điểm neo dời theo mảnh, tư thế nghỉ vẫn khớp')

    # ---- 24: ZIP cũ (không có rj) và ZIP có rj hỏng
    def rezip(name, edit):
        out = path.replace('.zip', name); zo = zipfile.ZipFile(out, 'w')
        for x in zf.namelist():
            data = zf.read(x)
            if x == 'timing.json': t = json.loads(data); [edit(p) for p in t['puppet']['parts']]; data = json.dumps(t).encode()
            zo.writestr(x, data)
        zo.close(); return out
    good(await imp(rezip('_cu.zip', lambda p: p.pop('rj', None))) and pics[0] == await ev("T.png(0)"), 'ZIP cũ: mở được, hình không đổi'); g = await api('listGroups'); good(g['ok'] and all(not v['mapped'] for q in g['groups'] for v in q['views']) and (await api('validate', A))['valid'], 'ZIP cũ: chưa liên kết, không báo lỗi'); r = await api('applyMapping', A, 0, (await api('previewAutoMap', A, 0))['mapping']); good(r['ok'] and r['errors'] == 0, 'ZIP cũ: tự nhận diện và áp dụng được')
    def broke(p):
        if p.get('rj'): p['rj'] = {'joints': {'head': {'type': 'constructor', 'partId': '__proto__'}, 'root': None, 'elbowR': {'type': 'point', 'partId': p['id'], 'x': 'a', 'y': None}}, 'anchors': {'gripL': 5}, 'rest': {}}
    good(await imp(rezip('_hong.zip', broke)) and pics[0] == await ev("T.png(0)"), 'ZIP có liên kết hỏng: vẫn mở, hình không đổi'); r = [await api(k, *a) for k, a in (('validate', (A, 0)), ('getMapping', (A, 0)), ('exportDescriptor', (A,)), ('compareViews', (A, 0, 90)), ('previewAutoMap', (A, 0)))]; good(all(q['ok'] for q in r) and not r[0]['valid'], 'liên kết hỏng: báo lỗi, API không sập')
    good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b, 1280, 720, '16x9'), run(b, 720, 1280, '9x16')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()
