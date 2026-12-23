import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, math, zipfile, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','9888'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🎥 Camera 3D + 🥋 Đánh nhau 3D, phần tính + API + lưu trữ (giao diện: test_camera_danh_nhau_3d_ui.py). Python tự chiếu điểm 3D → khung
# bằng mô hình máy ảnh riêng, so với API và với khớp THẬT trên hình; máy ở khung gốc = ảnh y hệt; góc hình đổi theo máy; hoàn tác,
# IndexedDB, ZIP, dữ liệu hỏng, dự án cũ; đòn chạm đúng mép hình, bàn chân trụ không trượt, người né thì không chạm.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true").replace("'Sư huynh',false", "'Sư huynh',true")
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur]);})()"
FULL = "JSON.stringify([S.frames.map(f=>[f.c3||null,f.r3||null,f.pp,f.lip,f.ppK]),S.pp.parts.map(p=>[p.id,p.role])])"
D2 = math.pi / 180
# khung bao các pixel của nhân vật ở frame i, vẽ trên canvas rộng gấp đôi nên thấy cả phần lọt ra ngoài khung
BOX = "i=>{const f=S.frames[i], k=.25, c=makeCanvas(W*2*k,H*2*k), x=c.getContext('2d'); x.setTransform(k,0,0,k,W*k/2,H*k/2); drawPuppet(x,ppPoseFor0(f),f.lip); const d=x.getImageData(0,0,c.width,c.height).data; let a=1e9,b=1e9,e=-1e9,g=-1e9; for(let q=0;q<d.length;q+=4) if(d[q+3]>200){const u=q/4%c.width,v=Math.floor(q/4/c.width); a=Math.min(a,u); b=Math.min(b,v); e=Math.max(e,u); g=Math.max(g,v);} return [a/k-W/2,b/k-H/2,(e+1)/k-W/2,(g+1)/k-H/2];}"
async def run(b, W, H, tag):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800} if W >= H else {'width': 800, 'height': 1280}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    def good(c, m): ok(c, f'[{tag}] {m}')
    async def call(ns, fn, *a): return await ev("async([n,fn,a])=>JSON.parse(JSON.stringify(await window[n][fn](...a)))", [ns, fn, list(a)])
    cam = lambda fn, *a: call('FrameStudioCamera3D', fn, *a)
    fight = lambda fn, *a: call('FrameStudioFight3D', fn, *a)
    r3 = lambda fn, *a: call('FrameStudio3D', fn, *a)
    async def settle(): await ev("histFlush()"); await pg.wait_for_timeout(450)
    async def back(to):   # hoàn tác tới khi còn `to` bước
        for _ in range(200):
            if await ev("undoStack.length") <= to: break
            await ev("undo()"); await pg.wait_for_timeout(15)
        await settle()
    async def drawn(i, g):   # góc đang hiện + khớp thật trên khung
        return await ev("([i,g])=>{const f=S.frames[i], r=vwShown(f,vwAll().find(q=>q[0].vw.g===g)), a=vwAngleOf(vwKindOn(f,r)), J={}; for(const j of RJ_JOINTS){const q=FrameStudioRig.getJointWorld(g,a,j.id,f.id); if(q.ok) J[j.id]=[q.world.x,q.world.y];} return {angle:a, J, fl:!!(f.pp[r.id]||{}).fl};}", [i, g])
    async def imp(path):
        old = await ev("curProjId"); await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'c3.zip',{type:'application/zip'}));}", base64.b64encode(open(path, 'rb').read()).decode()); await pg.wait_for_timeout(1000); return await ev("curProjId") != old
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:9888/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await ev(f"createProject({W},{H},'C3 {tag}')"); await pg.wait_for_function(f"W==={W}&&H==={H}"); await ev(FIX); await ev(SEED); await ev(MAP); await settle()
    A, B, F = await ev("[T.A,T.B,S.frames.map(f=>f.id)]"); n0 = len(F); png = lambda i: ev(f"T.png({i})")
    # Phép chiếu / nghịch chiếu cho đường chưởng và va chạm trúc phải khớp khi máy quay đủ 8 hướng.
    roundtrip = await ev("""()=>[0,45,90,135,180,225,270,315].map(a=>{const st={hy:180,ry:900,c:{a,x:20,z:30,o:10,d:W+900,h:1.1,v:7}}, p=c3View(st,st.c,125,240,85), q=c3WorldAtScreenZ(st,p.x,p.y,240); return q&&[Math.abs(q.X-125),Math.abs(q.H-85),Math.abs(q.Z-240)];})""")
    good(roundtrip.every(q=>q&&q[0]<1e-6&&q[1]<1e-6&&q[2]<1e-9), f'camera-aware world projection round-trip 8 hướng: {roundtrip}')

    # ---- xem trước không đổi gì; đầu vào sai thì không ghi gì
    s0 = await ev(STATE); p0 = [await png(i) for i in (0, 3)]
    q = [await cam('getCamera', F[0]), await cam('project', F[0], [{'x': 0, 'z': 0}], {'angle': 30}), await cam('previewImage', F[0], {'angle': 90}, {'width': 200, 'backdrop': 'arena'}), await fight('preview', {'fighterA': A, 'fighterB': B, 'template': 'duel'}), await fight('listFighters')]
    good(all(x['ok'] for x in q) and not q[0]['active'] and q[2]['width'] == 200 and len(q[2]['dataUrl']) > 2000 and [x['ready'] for x in q[4]['fighters']] == [True, True] and await ev(STATE) == s0 and p0 == [await png(i) for i in (0, 3)], 'đọc + xem trước: dự án, undo, ảnh y nguyên')
    bad = [('cam', 'setKeys', [[{'frameId': F[0], 'camera': {'angle': '9'}}]], 'INVALID_ARGUMENT'), ('cam', 'setKeys', [[{'frameId': 'zz', 'camera': {}}]], 'FRAME_NOT_FOUND'), ('cam', 'setKeys', [[{'frameId': F[0], 'camera': {'distance': 0}}]], 'OUT_OF_RANGE'), ('cam', 'setKeys', [[{'frameId': F[0], 'camera': {'angle': 5}}, {'frameId': F[1], 'camera': {'tilt': 5}}]], 'INVALID_ARGUMENT'), ('cam', 'setKeys', [[{'frameId': F[0]}], {'backdrop': 'constructor'}], 'INVALID_ARGUMENT'), ('cam', 'setKeys', [[{'frameId': F[0]}], {'layerIds': ['x']}], 'LAYER_NOT_FOUND'), ('cam', 'removeKeys', [[F[0]]], 'KEY_NOT_FOUND'), ('cam', 'turnOff', [], 'NO_CAMERA'),
           ('fight', 'createFight', [{'fighterA': A, 'fighterB': A, 'template': 'duel'}], 'INVALID_ARGUMENT'), ('fight', 'createFight', [{'fighterA': A, 'fighterB': 'q', 'template': 'duel'}], 'GROUP_NOT_FOUND'), ('fight', 'createFight', [{'fighterA': A, 'fighterB': B}], 'INVALID_ARGUMENT'), ('fight', 'createFight', [{'fighterA': A, 'fighterB': B, 'beats': [{'by': 'a', 'attack': 'toString', 'reaction': 'hit'}]}], 'INVALID_ARGUMENT'), ('fight', 'createFight', [{'fighterA': A, 'fighterB': B, 'beats': [{'by': 'a', 'attack': 'jab'}]}], 'INVALID_ARGUMENT')]
    for ns, fn, a, code in bad:
        r = await (cam if ns == 'cam' else fight)(fn, *a)
        if r['ok'] or r['error']['code'] != code: good(False, f'{fn} {a}: {r}')
    good(await ev(STATE) == s0, f'{len(bad)} đầu vào sai: báo đúng mã lỗi, không ghi gì')
    await ev("void f3Dialog()"); await pg.wait_for_timeout(200); r = [await cam('setKeys', [{'frameId': F[0]}]), await fight('createFight', {'fighterA': A, 'fighterB': B, 'template': 'duel'})]; good([x['error']['code'] for x in r] == ['BUSY'] * 2, 'đang mở bảng 3D: API báo BUSY'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await settle(); good(await ev(STATE) == s0, 'mở rồi đóng bảng: không đổi gì')

    # nhân vật chưa có dáng 3D, 1 người đứng gần hơn hẳn: máy bay ra phía sau thì người ở xa thành ở gần, chân dễ lọt xuống dưới mép khung
    uz = await ev("undoStack.length"); z0 = await ev("JSON.stringify([...histSnap().fm.values()])")
    for dz in (-.1, .1):
        await ev("([k,b])=>{for(const f of S.frames) for(const r of vwAll().find(g=>g[0].vw.g===b)){const q=f.pp[r.id]=f.pp[r.id]||{r:0,dx:0,dy:0,sx:1,sy:1}; q.dy=(q.dy||0)-H*k;} scheduleSave(); histFlush();}", [dz, B]); await settle(); u1 = await ev("undoStack.length")
        r = await cam('move', F[0], {'kind': 'orbit', 'frames': 24, 'degrees': 360}); q = [await ev(BOX, i) for i in range(25)]; m = min(min(x[0] / W, x[1] / H, 1 - x[2] / W, 1 - x[3] / H) for x in q); good(r['ok'] and u1 == uz + 1 and m > .02, f'1 người lệch sâu {dz}: cả vòng bay vẫn cách mép khung, chỗ sát nhất {m * 100:.1f}%'); await back(uz)
    good(await ev("JSON.stringify([...histSnap().fm.values()])") == z0, 'hoàn tác: dự án y như trước')

    # ---- máy ở khung gốc: hình y hệt lúc chưa có camera
    for g, x in ((A, .3), (B, .66)): await r3('setKeys', g, [{'frameId': F[0], 'yaw': 20, 'x': W * x, 'pose': {'armFwdR': 70, 'elbowR': 40}, 'ease': 'linear'}, {'frameId': F[-1], 'yaw': 20, 'x': W * x, 'pose': {'armFwdR': 70, 'elbowR': 40}, 'end': True}])
    await settle(); u0 = await ev("undoStack.length"); full0 = await ev("JSON.stringify([...histSnap().fm.values()])"); s1 = await ev("S.frames.map(f=>JSON.stringify(f.pp))"); J0 = [await drawn(i, g) for i in (0, 4) for g in (A, B)]
    base = {'angle': 0, 'targetX': 0, 'targetZ': 0, 'offsetX': 0, 'distance': W, 'height': 1, 'shiftY': 0}
    r = await cam('setKeys', [{'frameId': F[0], 'camera': base}]); good(r['ok'] and await ev("undoStack.length") == u0 + 1, 'đặt 1 keyframe camera = 1 bước hoàn tác')
    # đường chuẩn = chân người đứng thấp nhất, ai đứng ở đó giữ đúng cỡ; máy ở khung gốc thì chỗ các khớp không đổi
    J1 = [await drawn(i, g) for i in (0, 4) for g in (A, B)]; gap = max(math.dist(a['J'][k], c['J'][k]) for a, c in zip(J0, J1) for k in a['J'] if k in c['J']); st = await ev("({hy:S.frames[0].lip.stg.hy,ry:S.frames[0].lip.stg.ry})")
    # người đứng xa hơn được sân khấu thu nhỏ quanh chân (luật 🏟 có sẵn): so với cùng sân khấu nhưng không có camera
    J2 = await ev("(()=>{const o=[]; for(const i of [0,4]) for(const g of vwAll()){const f=S.frames[i],r=vwShown(f,g),st=f.lip.stg,h=vwDraft(f); h.lip={...f.lip,stg:{...st}}; delete h.lip.stg.c; const A=ppMats(ppPoseFor0(f)),B=ppMats(ppPoseFor0(h)); o.push(Math.max(...lyrParts(r.id).map(p=>Math.hypot(A[p.id][4]-B[p.id][4],A[p.id][5]-B[p.id][5],100*(A[p.id][0]-B[p.id][0]))))); } return Math.max(...o);})()"); good(J2 < .02, f'máy ở khung gốc = hệt như không có camera (lệch {J2:.4f}px)')

    # ---- phép chiếu: máy ảnh lỗ kim tự viết, tiêu cự W, luôn cầm ngang
    C, foc = st['ry'] - st['hy'], W
    def pin(c, X, Z, h):   # trả (x, độ hạ xuống dưới chân trời, cỡ)
        a = c['angle'] * D2; dx, dz = X - c['targetX'], Z - c['targetZ']; right = math.cos(a) * dx + math.sin(a) * dz + c['offsetX']; deep = c['distance'] + math.cos(a) * dz - math.sin(a) * dx; return W / 2 + foc * right / deep, foc * (C * c['height'] - h) / deep, foc / deep
    worst = 0; cams = [{**base, 'angle': a, 'targetX': x, 'targetZ': z, 'distance': W * d, 'height': h, 'shiftY': v, 'offsetX': o} for a, x, z, d, h, v, o in ((0, 0, 0, 1, 1, 0, 0), (35, .1 * W, .2 * W, 1.3, .8, 30, 0), (-80, -.1 * W, 0, .9, 1.4, -20, 25), (180, 0, .1 * W, 1.6, .5, 0, 0), (505, 0, 0, 1.2, 2.2, 0, -40))]
    pts = [(X * W, Z * W, h * H) for X in (-.3, 0, .25) for Z in (-.2, 0, .4) for h in (0, .2, .5)]
    for c in cams:
        r = await cam('project', F[0], [{'x': x, 'z': z, 'height': h} for x, z, h in pts] + [{'x': 0, 'z': 0, 'height': C * c['height']}], c); hor = r['points'][-1]['y']   # điểm cao bằng máy nằm đúng đường chân trời
        for p, q in zip(pts, r['points']):
            x, y, s = pin(c, *p)
            if q['visible']: worst = max(worst, abs(q['x'] - x), abs(q['y'] - hor - y), 1000 * abs(q['scale'] - s))
    good(worst < .01, f'phép chiếu {len(cams)} máy × {len(pts)} điểm khớp máy ảnh lỗ kim tự tính (lệch {worst:.5f})')
    def world(k): s = (k['y'] - st['hy']) / C; return (k['x'] - W / 2) / s, W / s - W   # chỗ đứng ghi theo khung gốc → X, Z

    # ---- nhân vật thật trên hình: hông đúng chỗ, góc hình = hướng nhân vật − góc máy, hướng tay chân đúng
    keys = {g: (await r3('getPose', g, F[0]))['key'] for g in (A, B)}; has = dict(zip((A, B), await ev("vwAll().map(g=>{const a=g.map(r=>vwAngleOf(r.vw.k)); return [...new Set([...a,...a.filter(x=>x===90||x===270).map(x=>360-x)])];})")));   # góc có hình (nghiêng lật gương được)
    good(180 in has[A] and 180 not in has[B], f'nhân vật mẫu: người A có hình sau lưng, người B thì không {list(has.values())}'); worst, bone, seen = 0, 0, set()
    far = {'distance': 1.7 * W, 'height': .9}
    for a in range(-180, 181, 30):
        c = {**base, 'angle': a, **far}; await cam('setKeys', [{'frameId': F[0], 'camera': c}])
        for g in (A, B):
            q = await drawn(0, g); X, Z = world(keys[g]); x, _, s = pin(c, X, Z, 0); worst = max(worst, abs(q['J']['pelvis'][0] - x)); want = (20 - a) % 360; near = min(has[g], key=lambda v: abs((v - want + 180) % 360 - 180)); seen.add(q['angle'])
            if q['angle'] != near: good(False, f'máy {a}°: hiện góc {q["angle"]}, đúng ra {near}')
            # bắp tay phải đưa ra trước 70°: chiếu của hướng (trước, xuống) theo hướng nhìn thấy
            v = (math.sin(want * D2) * math.sin(70 * D2), math.cos(70 * D2)); d = [q['J']['elbowR'][n] - q['J']['shoulderR'][n] for n in (0, 1)] if 'elbowR' in q['J'] and q['angle'] != 180 else None
            if d: bone = max(bone, abs((math.degrees(math.atan2(d[0], d[1]) - math.atan2(v[0], v[1])) + 180) % 360 - 180))
    good(worst < 1.5 and seen == {0, 90, 180, 270}, f'13 góc máy: nhân vật đứng đúng chỗ (lệch {worst:.2f}px), hiện đủ 4 góc hình đúng hướng'); good(bone < 1, f'tay vẫn chĩa đúng hướng qua mọi góc máy (lệch {bone:.2f}°)')
    # vào gần thì to đúng tỉ lệ
    hs = []
    for d in (1.2, 2.4): await cam('setKeys', [{'frameId': F[0], 'camera': {**base, 'distance': d * W}}]); q = await drawn(0, A); X, Z = world(keys[A]); hs.append((math.dist(q['J']['neck'], q['J']['pelvis']) if 'neck' in q['J'] else math.dist(q['J']['head'], q['J']['pelvis'])) / pin({**base, 'distance': d * W}, X, Z, 0)[2])
    good(abs(hs[0] / hs[1] - 1) < .01, f'máy lại gần: nhân vật to đúng theo phối cảnh ({hs[0]/hs[1]:.4f})')

    # ---- [lỗi cũ] góc hình lật gương trên thân nghiêng: người cúi tới trước phải nghiêng về phía mặt
    lean = []
    for a in (70, -110): await cam('setKeys', [{'frameId': F[0], 'camera': {**base, **far, 'angle': -a + 20}}]); await r3('setKeys', A, [{'frameId': F[0], 'yaw': 20, 'x': keys[A]['x'], 'pose': {'lean': 30}, 'ease': 'linear'}]); q = await drawn(0, A); top = q['J'].get('neck') or q['J']['head']; lean.append((top[0] - q['J']['pelvis'][0]) * math.sin(a * D2))
    good(min(lean) > 10, f'cúi 30° ở góc nghiêng thường và lật gương: ngả về phía mặt {[round(x) for x in lean]}')
    # ---- [lỗi cũ] bàn tay / bàn chân dính vào tay chân khi chĩa về phía người xem trên sân khấu
    await cam('setKeys', [{'frameId': F[0], 'camera': {**base, **far}}]); await r3('setKeys', A, [{'frameId': F[0], 'yaw': 0, 'x': keys[A]['x'], 'pose': {'armFwdR': 75}, 'ease': 'linear'}])
    r = await ev("(()=>{const f=S.frames[0],r=vwShown(f,vwAll()[0]),M=ppMats(ppPoseFor0(f)),st=STG_ON.get(M),mm=LD_INFO.get(M); const E=Object.entries(mm.end); return {on:!!st, n:E.length, gap:Math.max(...E.map(([id,e])=>{const c=mApply(mInv(e.M),e.x,e.y), q=mApply(M[id],c.x,c.y); return Math.hypot(q.x-e.x,q.y-e.y);}))};})()"); good(r['on'] and r['n'] > 0 and r['gap'] < .01, f'trên sân khấu, bàn tay chĩa về phía mình vẫn dính cổ tay {r}')
    await back(u0); good(await ev("JSON.stringify([...histSnap().fm.values()])") == full0 and await ev("S.frames.every(f=>!f.c3)"), 'hoàn tác hết: dự án y như trước khi có camera')

    # ---- chuyển động máy: nội suy, thêm frame, phông, tắt
    r = await cam('setKeys', [{'frameId': F[0], 'camera': {**base, 'distance': W}, 'ease': 'linear'}, {'frameId': F[4], 'camera': {**base, 'angle': 80, 'distance': 4 * W}}], {'backdrop': 'arena'}); m = await cam('getCamera', F[2]); e = await cam('getCamera', F[5]); good(len(r['keys']) == 2 and abs(m['camera']['angle'] - 40) < .01 and abs(m['camera']['distance'] - 2 * W) < .5 and not m['isKey'] and m['backdrop'] == 'arena' and e['camera']['angle'] == 80, 'giữa 2 keyframe: góc đi đều, khoảng cách đi theo tỉ lệ; sau keyframe cuối đứng yên')
    await ev("undo()"); await settle(); good(await ev("S.frames.every(f=>!f.c3&&!(f.lip.stg&&f.lip.stg.c))"), 'hoàn tác 1 lần'); await ev("redo()"); await settle(); good((await cam('getCamera', F[2]))['active'], 'làm lại'); await back(u0)
    r = await cam('move', F[0], {'kind': 'orbit', 'frames': 16, 'degrees': 360}, {'backdrop': 'field'}); good(r['ok'] and len(r['addedFrameIds']) == 16 - n0 + 1 and await ev("undoStack.length") == u0 + 1, 'bay quanh 1 vòng: tự thêm đủ frame, 1 bước hoàn tác')
    q = [await ev("i=>vwAll().map(g=>vwBox(S.frames[i],vwShown(S.frames[i],g).id))", i) for i in range(17)]; good(all(x is not None for f in q for x in f), 'mọi frame có đủ 2 nhân vật')
    q = [await drawn(i, g) for i in range(17) for g in (A, B)]; inside = all(0 < p[0] < W and 0 < p[1] < H for x in q for p in x['J'].values()); good(inside and {x['angle'] for x in q} == {0, 90, 180, 270}, 'cả vòng bay: mọi khớp của 2 người luôn trong khung, qua đủ 4 góc')
    q = [await ev(BOX, i) for i in range(17)]; m = min(min(x[0] / W, x[1] / H, 1 - x[2] / W, 1 - x[3] / H) for x in q); good(m > .02, f'cả vòng bay: hình vẽ (cả bàn chân) luôn cách mép khung, chỗ sát nhất {m * 100:.1f}%')
    a0, a1 = await png(0), await png(16); good(await ev("async([a,b])=>{const r=async u=>{const i=new Image(); i.src=u; await i.decode(); const c=makeCanvas(120,120),x=c.getContext('2d'); x.drawImage(i,0,0,120,120); return x.getImageData(0,0,120,120).data;}; const A=await r(a),B=await r(b); let m=0; for(let k=0;k<A.length;k++) m+=Math.abs(A[k]-B[k]); return m/A.length<1;}", [a0, a1]), 'bay đúng 1 vòng 360°: frame cuối giống frame đầu')
    r = await cam('turnOff', F[0]); good(r['ok'] and r['keys'] == [] and await ev("S.frames.every(f=>!f.c3&&!(f.lip.stg&&(f.lip.stg.c||f.lip.stg.bk)))"), 'tắt camera 3D: gỡ sạch keyframe và phông'); await back(u0)
    # cảnh khác không bị đụng
    await ev("(()=>{S.frames[3].scene='Cảnh 2'; scheduleSave(); histFlush();})()"); before = await ev("JSON.stringify(S.frames.slice(3).map(f=>[f.pp,f.lip]))"); await cam('setKeys', [{'frameId': F[0], 'camera': {**base, 'angle': 60}}]); r = await cam('setKeys', [{'frameId': F[0]}, {'frameId': F[4]}]); good(await ev("JSON.stringify(S.frames.slice(3).map(f=>[f.pp,f.lip]))") == before and not (await cam('getCamera', F[4]))['active'] and r['error']['code'] == 'INVALID_ARGUMENT', 'camera chỉ chạy trong cảnh của nó'); await back(u0)

    # ---- đánh nhau: mọi đòn × phản ứng
    ATK = ['jab', 'cross', 'body', 'palm', 'front', 'round', 'low']; res = []
    for by, cm in (('a', 'none'), ('b', 'cuts')):
        beats = [{'by': by, 'attack': k, 'reaction': x} for k, x in zip(ATK, ('hit', 'block', 'hit', 'hit', 'dodge', 'block', 'hit'))] + [{'by': by, 'attack': 'cross', 'reaction': 'fall'}]
        pv = await fight('preview', {'fighterA': A, 'fighterB': B, 'beats': beats}); r = await fight('createFight', {'fighterA': A, 'fighterB': B, 'beats': beats, 'camera': cm, 'backdrop': 'arena'}); good(r['ok'] and len(r['addedFrameIds']) == pv['frames'] and await ev("undoStack.length") == u0 + 1, f'{cm}: 8 lượt = {len(r["addedFrameIds"])} frame, đúng số xem trước, 1 bước hoàn tác')
        hit = [c for c in r['contacts'] if c['kind'] in ('hit', 'block')]; miss = [c for c in r['contacts'] if c['kind'] == 'dodge']; far_ = max(c['error'] for c in hit); res.append(far_); good(len(hit) == 7 and len(miss) == 1 and miss[0]['error'] is None and far_ < .03, f'{cm}: 7 đòn chạm đúng mép hình (xa nhất {100*far_:.2f}% chiều cao), 1 đòn né không tính chạm')
        # đo lại độc lập: đầu đòn cách tâm chỗ chạm không quá cỡ đầu / thân
        ids = await ev("S.frames.map(f=>f.id)"); size = keys[A]['size']; ga, gb = (A, B) if by == 'a' else (B, A); gone = 0
        for c in hit:
            i = ids.index(c['frameId']); p, q = await drawn(i, ga), await drawn(i, gb); limb = 'ankle' if beats[c['beat']]['attack'] in ('front', 'round', 'low') else 'wrist'; tips = [p['J'][limb + s] for s in 'LR' if limb + s in p['J']]; body = list(q['J'].values()); gone = max(gone, min(math.dist(t, k) for t in tips for k in body) / size)
        good(gone < .22, f'{cm}: đo lại từ khớp thật: tay / chân đánh luôn ở sát người kia ({gone:.3f} chiều cao)')
        if cm == 'none':   # máy đứng yên: bàn chân trụ không trượt; không khớp nào nhảy chỗ
            slip, jump, prev, ft = 0, 0, {}, {}
            for i in range(1, pv['frames'] + 1):
                for g in (A, B):
                    q = await drawn(i, g); o = prev.get(g); prev[g] = q
                    if not o or o['angle'] != q['angle']: continue
                    # bàn chân đổi chỗ thì phải nhấc lên; dời ngang mà độ cao y nguyên = trượt trên sàn (trừ lúc té ngã ở lượt cuối)
                    for k in ('ankleL', 'ankleR'): i < pv['beats'][-1]['contactAt'] and k in q['J'] and k in o['J'] and ft.setdefault((g, k), []).append((i, *o['J'][k], *q['J'][k]))
                    jump = max(jump, math.dist(o['J']['pelvis'], q['J']['pelvis']) / size)
            for v in ft.values():
                for i, x0, y0, x1, y1 in v:
                    if abs(y1 - y0) < .004 * size and y1 > max(z[4] for z in v if abs(z[0] - i) < 7) - .03 * size: slip = max(slip, abs(x1 - x0) / size)   # chân đá đang ở trên cao thì không tính
            good(len(ft) == 4 and slip < .02 and jump < .25, f'chân trụ trượt nhiều nhất {100*slip:.2f}% chiều cao mỗi frame, hông dời nhiều nhất {100*jump:.0f}%')
        fx = await ev("[((S.audio||{}).sfx||[]).length, S.frames.filter(f=>f.shake).length]"); good(fx[0] >= 8 and fx[1] >= 7, f'có tiếng và rung {fx}')
        if cm == 'none': await back(u0); good(await ev("S.frames.length") == n0 and await ev("((S.audio||{}).sfx||[]).length") == 0 and await ev("JSON.stringify([...histSnap().fm.values()])") == full0, 'hoàn tác 1 lần: bỏ hết frame, tiếng, dáng')
    # đổi góc máy sau khi dựng trận: đòn vẫn chạm (tính lại theo góc mới)
    i = ids.index(hit[0]['frameId']); await cam('setKeys', [{'frameId': hit[0]['frameId'], 'camera': {'fit': {'angle': -35}}, 'ease': 'hold'}]); p, q = await drawn(i, B), await drawn(i, A); good(min(math.dist(p['J'][k], v) for k in ('wristL', 'wristR') if k in p['J'] for v in q['J'].values()) / keys[A]['size'] < .25, 'đổi góc máy sau khi dựng: đòn vẫn chạm')

    # ---- lưu trữ
    await settle(); d0 = await ev(FULL); L = [0, i, len(ids) - 1]; p1 = [await png(k) for k in L]; keep = await ev("JSON.stringify({a0:T.a0,b0:T.b0,A:T.A,B:T.B})")
    await ev("saveProject()"); await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_function("window.FrameStudioFight3D && S.pp && S.pp.parts.length>50"); await pg.wait_for_timeout(800); await ev(FIX); await ev(f"Object.assign(T,{keep})"); good(d0 == await ev(FULL) and p1 == [await png(k) for k in L], 'IndexedDB: mở lại y hệt')
    await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=60000)
    async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
    path = os.path.join(OUT, f'cam3d_{tag}.zip'); await (await dl.value).save_as(path); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); good(await imp(path) and d0 == await ev(FULL) and p1 == [await png(k) for k in L], 'ZIP xuất → nhập: camera, trận đánh, ảnh y hệt')
    def rezip(name, edit):
        out = path.replace('.zip', name); zi = zipfile.ZipFile(path); zo = zipfile.ZipFile(out, 'w')
        for x in zi.namelist():
            d = zi.read(x)
            if x == 'timing.json': j = json.loads(d); edit(j); d = json.dumps(j, ensure_ascii=False).encode()
            zo.writestr(x, d)
        zo.close(); return out
    def broke(j):
        fr = j['frames']; fr[0]['c3'] = 'x'; fr[1]['c3'] = {'v': 1, 'c': {'a': 'q'}}; fr[2]['c3'] = {'c': None}
        for f, c in zip(fr[:4], ('x', {'a': 1}, {'a': 0, 'x': 0, 'z': 0, 'o': 0, 'd': 0, 'h': 1, 'v': 0}, 7)): f['lip']['stg']['c'] = c; f['lip']['stg']['an'] = {'zz': 3}; f['lip']['stg']['bk'] = 'constructor'
        for f in fr[3:8]:
            for k in (f.get('r3') or {}).values(): k['c'] = {'l': '__proto__', 'g': 5, 'j': 1, 'r': 'a'}
    good(await imp(rezip('_hong.zip', broke)) and all([(await cam('getCamera', x))['ok'] for x in (await ev("S.frames.slice(0,5).map(f=>f.id)"))]) and len(await png(0)) > 1000 and (await cam('setKeys', [{'frameId': await ev("S.frames[0].id"), 'camera': {'angle': 10}}]))['ok'], 'dữ liệu camera hỏng: vẫn mở, vẽ và đặt lại được')
    good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b, 1280, 720, '16x9'), run(b, 720, 1280, '9x16')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()
