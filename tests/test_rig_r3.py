import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, math, zipfile, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9939'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R3] 🧊 Xương 3D trung gian: 1 dáng 3D + 1 hướng → đúng góc hình 2D, đúng hướng tay chân. Python tự tính động học thuận và phép chiếu
# (không dùng hàm của app), so với khớp THẬT trên hình 2D. Chọn góc, IK, quay người, bước đi không trượt chân, keyframe, giữ frame sửa
# tay, hoàn tác, IndexedDB, ZIP, dự án cũ / dữ liệu hỏng.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true")
# liên kết khớp R2 cho mọi góc, như người dùng nhận đề xuất
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur]);})()"
D = math.pi / 180
def fk(L, p):   # r = phải của nhân vật, u = lên, f = trước mặt
    g = lambda k: p.get(k, 0) * D
    def rx(v, a): r, u, f = v; return (r, u * math.cos(a) + f * math.sin(a), f * math.cos(a) - u * math.sin(a))   # +a: đang chúc xuống thì đưa ra trước
    def rz(v, a, s): r, u, f = v; a *= s; return (r * math.cos(a) - u * math.sin(a), r * math.sin(a) + u * math.cos(a), f)   # +a: đang chúc xuống thì sang bên s
    add = lambda a, b: tuple(x + y for x, y in zip(a, b)); mul = lambda a, k: tuple(x * k for x in a); body = lambda v: rx(v, -g('lean')); J = {'pelvis': (0, 0, 0)}
    J['chest'] = body((0, L['spine'] + L['chest'], 0))
    for s, k in (('L', -1), ('R', 1)):
        arm = lambda v: body(rx(rz(v, g('armOut' + s), k), g('armFwd' + s))); leg = lambda v: rx(rz(v, g('legOut' + s), k), g('legFwd' + s))
        J['shoulder' + s] = add(J['chest'], body((k * L['shoulder'], 0, 0))); J['elbow' + s] = add(J['shoulder' + s], arm((0, -L['upperArm'], 0))); J['wrist' + s] = add(J['elbow' + s], arm(rx((0, -L['foreArm'], 0), g('elbow' + s))))
        J['hip' + s] = (k * L['hip'], 0, 0); J['knee' + s] = add(J['hip' + s], leg((0, -L['thigh'], 0))); J['ankle' + s] = add(J['knee' + s], leg(rx((0, -L['shin'], 0), -g('knee' + s))))
    return J
def proj(v, yaw): r, u, f = v; a = yaw * D; return (f * math.sin(a) - r * math.cos(a), -u, f * math.cos(a) + r * math.sin(a))   # 0° nhìn người xem, tay phải ở bên trái màn hình; 90° mặt sang phải
BONES = [(a + s, b + s) for s in 'LR' for a, b in (('shoulder', 'elbow'), ('elbow', 'wrist'), ('hip', 'knee'), ('knee', 'ankle'))]
wrap = lambda a: (a + 180) % 360 - 180
POSES = {'thu_the': {'lean': 8, 'armFwdL': 62, 'elbowL': 95, 'armFwdR': 42, 'elbowR': 118, 'legFwdL': 34, 'kneeL': 38, 'legFwdR': -20, 'kneeR': 24}, 'dang_tay': {'armOutL': 70, 'armOutR': 40, 'elbowR': 60, 'legOutL': 25, 'legFwdR': 50, 'kneeR': 70}, 'da': {'armFwdL': -40, 'elbowL': 30, 'armFwdR': 130, 'legFwdR': 95, 'kneeR': 10, 'legFwdL': 5, 'kneeL': 12}}
async def run(b, W, H, tag):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800} if W > H else {'width': 800, 'height': 1280}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    def good(c, m): ok(c, f'[{tag}] {m}')
    async def api(fn, *a): return await ev("async([fn,a])=>JSON.parse(JSON.stringify(await FrameStudio3D[fn](...a)))", [fn, list(a)])
    async def settle(): await ev("histFlush()"); await pg.wait_for_timeout(450)
    async def drawn(i):   # khớp thật trên khung ở frame i, đo qua API R2 của góc đang hiện
        return await ev("i=>{const g=ppPart(T.a0).vw.g, f=S.frames[i], r=vwShown(f,vwAll().find(q=>q[0].vw.g===g)), a=vwAngleOf(vwKindOn(f,r)), J={}; for(const j of RJ_JOINTS){const q=FrameStudioRig.getJointWorld(g,a,j.id,f.id); if(q.ok) J[j.id]=[q.world.x,q.world.y];} return {angle:a, J, roots:vwAll().find(q=>q[0].vw.g===g).filter(x=>vwOn(f,x)).length};}", i)
    async def imp(path):
        old = await ev("curProjId"); await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'r3.zip',{type:'application/zip'}));}", base64.b64encode(open(path, 'rb').read()).decode()); await pg.wait_for_timeout(1000); return await ev("curProjId") != old
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:9939/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await ev(f"createProject({W},{H},'R3 {tag}')"); await pg.wait_for_function(f"W==={W}&&H==={H}"); await ev(FIX); await ev(SEED); await ev(MAP); await settle()
    A, B, F = await ev("[T.A,T.B,S.frames.map(f=>f.id)]"); L = (await api('getSkeleton', A))['lengths']

    # ---- độ dài xương 3D: số dài nhất đo được ở các góc, không phải của riêng 1 góc
    m = await ev("vwAll()[0].map(r=>{const h=vwRestH(r.id),J=rjMeasure(r,rjOf(r),{}).bones; return ['upperArmL','upperArmR'].map(k=>J[k]?J[k].length/h:0);})"); good(abs(L['upperArm'] - max(sum(m, []))) < 1e-6 and len({round(x, 3) for x in sum(m, [])}) > 1, f'độ dài bắp tay = dài nhất trong mọi góc {m}')

    # ---- 3 dáng × 12 hướng: hướng từng đoạn tay chân trên hình = phép chiếu Python tự tính
    s0 = await ev(STATE); pic = [await ev(f"T.png({i})") for i in (0, 3)]
    r = await api('preview', A, F[0], {'yaw': 90, 'pose': POSES['da']}); im = await api('previewImage', A, F[0], {'yaw': 90, 'pose': POSES['da']}, {'width': 200}); good(r['ok'] and im['ok'] and im['width'] == 200 and len(im['dataUrl']) > 1500 and await ev(STATE) == s0 and pic == [await ev(f"T.png({i})") for i in (0, 3)], 'xem trước số + ảnh: dự án, undo, ảnh PNG y nguyên')
    worst, n = (0, ''), 0
    for nm, p in POSES.items():
        J = fk(L, p)
        for yaw in range(0, 360, 30):
            r = await api('setKeys', A, [{'frameId': F[0], 'yaw': yaw, 'pose': p}]); good(r['ok'], f'{nm} {yaw}°') if not r['ok'] else None
            q = await drawn(0); near = min((0, 90, 180, 270), key=lambda a: abs(wrap(a - yaw)))
            if q['angle'] != near or q['roots'] != 1: good(False, f'{nm} {yaw}°: hiện góc {q["angle"]}, đúng ra {near}, {q["roots"]} góc cùng hiện')
            for a, c in BONES:
                if a not in q['J'] or c not in q['J']: continue
                # đoạn nối qua khớp ảo trên tay 1 mảnh (góc sau lưng): so cả tay vai → cổ tay
                if q['angle'] == 180 and a[:-1] in ('shoulder', 'elbow'):
                    if a[:-1] == 'elbow': continue
                    c = 'wrist' + a[-1]
                v = [y - x for x, y in zip(proj(J[a], yaw), proj(J[c], yaw))]; l = math.dist(J[a], J[c]); flat = math.hypot(v[0], v[1])
                if flat < 0.12 * l: continue   # chĩa thẳng về phía người xem: không có hướng trên màn hình
                d = [y - x for x, y in zip(q['J'][a], q['J'][c])]; e = abs(wrap((math.atan2(d[1], d[0]) - math.atan2(v[1], v[0])) / D)); n += 1
                if e > worst[0]: worst = (e, f'{nm} {yaw}° {a}→{c}')
    good(worst[0] < 1 and n > 200, f'{n} đoạn tay chân ở 36 dáng × hướng: lệch nhiều nhất {worst[0]:.2f}° ({worst[1]})')
    # cùng 1 dáng 3D nhưng góc xoay lưu ở 2 góc hình khác nhau: không phải chép góc xoay
    rot = []
    for yaw in (0, 90): await api('setKeys', A, [{'frameId': F[0], 'yaw': yaw, 'pose': POSES['thu_the']}]); rot.append(await ev("(()=>{const f=S.frames[0],r=vwShown(f,vwAll()[0]); return ['armL','armR','legL','legR'].map(k=>{const p=T.part(r.id,k); return Math.round(((f.pp[p.id]||{}).r||0));});})()"))
    good(max(abs(a - c) for a, c in zip(*rot)) > 10, f'góc xoay mảnh riêng cho từng góc hình {rot}')
    # tay chĩa về phía người xem: ngắn lại và ở trước thân; nhìn từ sau thì ngược dấu
    z = []
    for yaw in (0, 180): await api('setKeys', A, [{'frameId': F[0], 'yaw': yaw, 'pose': {'armFwdR': 80}}]); z.append(await ev("(()=>{const f=S.frames[0],r=vwShown(f,vwAll()[0]),j=rjOf(r).joints.shoulderR; return (f.pp[j.partId]||{}).pz||0;})()"))
    good(z[0] > 60 and z[1] < -60, f'tay đưa ra trước: nhìn trước = về phía mình, nhìn sau = ra xa {z}')
    # tên, vai trò, hình gốc không đổi
    good(await ev("S.pp.parts.every(p=>p.role!==undefined)") and (await api('validate', A))['valid'], 'bộ hình 2D và liên kết khớp còn nguyên')

    # ---- chỗ đứng + cỡ: quay 12 hướng, hông không trôi, chân luôn trên mặt đất, cao như nhau
    k0 = (await api('getPose', A, F[0]))['key']; px, sole, hs = [], [], []
    for yaw in range(0, 360, 30): await api('setKeys', A, [{'frameId': F[0], 'yaw': yaw, 'pose': {}}]); q = await drawn(0); px.append(q['J']['pelvis'][0]); bx = await ev("vwBox(S.frames[0],vwShown(S.frames[0],vwAll()[0]).id)"); sole.append(bx['y']); hs.append(bx['h'])
    good(max(px) - min(px) < 0.06 * k0['size'] and max(sole) - min(sole) < 3 and max(hs) / min(hs) < 1.03, f'xoay 1 vòng: hông lệch {max(px)-min(px):.1f}px, đế giày lệch {max(sole)-min(sole):.1f}px, cỡ {max(hs)/min(hs):.3f}')

    # ---- chọn góc có độ trễ: hướng rung quanh 45° không nhấp nháy
    r = await api('setKeys', A, [{'frameId': F[i], 'yaw': y, 'pose': {}, 'ease': 'linear'} for i, y in enumerate((40, 47, 43, 48, 44, 60))]); good([q['angle'] for q in r['frames']] == [0, 0, 0, 0, 0, 90], f'hướng rung quanh 45°: giữ nguyên góc tới khi lệch hẳn {[q["angle"] for q in r["frames"]]}')
    # ---- IK: tới đúng điểm, giữ độ dài, xa quá thì báo
    good_n = 0
    for limb, t in (('wristL', (-.12, .3, .2)), ('wristR', (.2, .1, .15)), ('ankleR', (.06, -.3, .15)), ('ankleL', (-.1, -.35, -.05)), ('wristR', (-.05, .25, .2))):
        r = await api('solveIK', A, {'pose': POSES['thu_the'] if limb[0] == 'w' else {}, 'limb': limb, 'target': dict(zip(('right', 'up', 'forward'), t))}); good_n += r['ok'] and r['reached'] and math.dist((r['position']['right'], r['position']['up'], r['position']['forward']), t) < .003
    r = await api('solveIK', A, {'limb': 'wristR', 'target': {'right': 0, 'up': 0, 'forward': 2}}); good(good_n == 5 and not r['reached'] and r['error'] > 1, 'IK 3D: 5 điểm tới đúng chỗ (< 0,3% chiều cao); điểm quá xa báo reached = false')

    # ---- nội suy, frame sửa tay, hoàn tác
    for _ in range(80):
        if not await ev("!!S.frames[0].r3"): break
        await ev("undo()"); await pg.wait_for_timeout(15)
    await settle(); s1 = await ev(STATE); f1 = await ev("JSON.stringify([...histSnap().fm.values()])"); u = await ev("undoStack.length")
    r = await api('setKeys', A, [{'frameId': F[0], 'yaw': 0, 'pose': {}, 'ease': 'linear'}, {'frameId': F[4], 'yaw': 90, 'pose': {'armFwdR': 80}, 'end': True}]); mid = await api('getPose', A, F[2]); good([q['frameIndex'] for q in r['frames']] == [0, 1, 2, 3, 4] and await ev("undoStack.length") == u + 1 and mid['source'] == 'between' and abs(mid['key']['yaw'] - 45) < .01 and abs(mid['key']['pose']['armFwdR'] - 40) < .01, '2 keyframe: 3 frame giữa tự dựng, 1 bước hoàn tác'); good((await api('getPose', A, F[5]))['source'] == 'none', 'end: frame sau không bị đụng')
    await ev("undo()"); await settle(); good(await ev("JSON.stringify([...histSnap().fm.values()])") == f1 and pic[0] == await ev("T.png(0)"), 'hoàn tác: mọi frame và ảnh như cũ'); await ev("redo()"); await settle(); good((await api('getPose', A, F[2]))['source'] == 'between', 'làm lại')
    await ev("(()=>{const f=S.frames[2],r=vwShown(f,vwAll()[0]),p=T.part(r.id,'legL')||lyrParts(r.id)[1]; f.pp={...f.pp,[p.id]:{...(f.pp[p.id]||{}),r:33}}; T.h=p.id; scheduleSave(); histFlush();})()")
    K4 = {'frameId': F[4], 'yaw': 90, 'pose': {'armFwdR': 120}, 'end': True}; r = await api('setKeys', A, [K4]); good(r['keptFrameIds'] == [F[2]] and await ev("S.frames[2].pp[T.h].r") == 33, 'frame đã sửa tay được giữ khi đổi keyframe'); r = await api('setKeys', A, [K4], {'overwriteManual': True}); good(r['keptFrameIds'] == [] and await ev("(S.frames[2].pp[T.h]||{}).r") != 33, 'overwriteManual: dựng lại cả frame đó')
    r = await api('removeKeys', A, [F[4]]); good(r['ok'] and (await api('getPose', A, F[2]))['source'] == 'none' and (await api('getPose', A, F[0]))['source'] == 'key', 'bỏ keyframe'); await ev("undo()"); await settle()

    # ---- quay người, bước đi
    n0 = await ev("S.frames.length"); o = await ev("i=>S.frames.slice(i).map(f=>f.id)", 5); u = await ev("undoStack.length"); r = await api('spin', A, F[4], {'degrees': 360, 'frames': 16, 'pose': POSES['thu_the']}); seq = [q['angle'] for q in r['frames']][-17:]
    good(r['ok'] and len(r['addedFrameIds']) == 16 and await ev("S.frames.length") == n0 + 16 and await ev("undoStack.length") == u + 1 and [k for i, k in enumerate(seq) if not i or k != seq[i - 1]] == [90, 180, 270, 0, 90] and await ev("i=>S.frames.slice(i).map(f=>f.id)", 21) == o, f'quay 1 vòng: 16 frame mới, đi qua đủ 4 hướng {seq}')
    good(await ev("S.frames.slice(4,21).every(f=>vwOn(f,ppPart(T.b0)))"), 'nhân vật khác vẫn hiện ở frame mới')
    await ev("undo()"); await settle(); good(await ev("S.frames.length") == n0, 'hoàn tác bỏ hết frame thêm')
    for run_, per in ((False, 6), (True, 4)):
        await api('setKeys', A, [{'frameId': F[5], 'yaw': 90, 'x': W * .3, 'pose': {}, 'end': True}]); r = await api('walk', A, F[5], {'steps': 4, 'framesPerStep': per, 'run': run_}); i0 = 5; Q = [await drawn(i0 + i) for i in range(4 * per + 1)]; slip, mv = 0, Q[-1]['J']['pelvis'][0] - Q[0]['J']['pelvis'][0]
        for st in range(4):   # bước st: 1 chân đứng yên suốt bước
            s = 'R' if st % 2 == 0 else 'L'; xs = [Q[i]['J']['ankle' + s] for i in range(st * per, (st + 1) * per + 1)]; e = {k: max(max(q[c] for q in v) - min(q[c] for q in v) for c in (0, 1)) for k, v in ((s, xs),)}; slip = max(slip, e[s])
        good(r['ok'] and len(r['addedFrameIds']) == 4 * per and mv > .5 * k0['size'] and slip < .015 * k0['size'], f'{"chạy" if run_ else "đi bộ"} 4 bước: đi {mv:.0f}px, chân trụ trượt nhiều nhất {slip:.1f}px'); await ev("undo()"); await settle()

    # ---- lưu trữ
    await api('setSkeleton', A, {'thigh': .3}); good(abs((await api('getSkeleton', A))['lengths']['thigh'] - .3) < 1e-9 and (await api('getSkeleton', A))['sources']['thigh'] == 'manual' and (await api('getSkeleton', B))['sources']['thigh'] != 'manual', 'độ dài xương đặt tay, riêng từng nhân vật')
    await api('setKeys', A, [{'frameId': F[1], 'yaw': 200, 'pose': POSES['da'], 'height': .2}]); await settle(); full = "JSON.stringify([S.frames.map(f=>[f.r3||null,f.pp,f.lip,f.ppK]),S.pp.parts.map(p=>p.s3||null)])"; d0 = await ev(full); p1 = [await ev(f"T.png({i})") for i in (1, 3)]; keep = await ev("JSON.stringify({a0:T.a0,b0:T.b0,A:T.A,B:T.B})")
    await ev("saveProject()"); await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_function("window.FrameStudio3D && S.pp && S.pp.parts.length>50"); await pg.wait_for_timeout(800); await ev(FIX); await ev(f"Object.assign(T,{keep})"); good(d0 == await ev(full) and p1 == [await ev(f"T.png({i})") for i in (1, 3)], 'IndexedDB: mở lại y hệt')
    await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=30000)
    async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
    path = os.path.join(OUT, f'rig_r3_{tag}.zip'); await (await dl.value).save_as(path); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); good(await imp(path) and d0 == await ev(full) and p1 == [await ev(f"T.png({i})") for i in (1, 3)], 'ZIP xuất → nhập: keyframe 3D, dáng, ảnh y hệt')
    def rezip(name, edit):
        out = path.replace('.zip', name); zi = zipfile.ZipFile(path); zo = zipfile.ZipFile(out, 'w')
        for x in zi.namelist():
            d = zi.read(x)
            if x == 'timing.json': j = json.loads(d); edit(j); d = json.dumps(j, ensure_ascii=False).encode()
            zo.writestr(x, d)
        zo.close(); return out
    def old(j):
        for f in j['frames']: f.pop('r3', None)
        for p in j['puppet']['parts']: p.pop('s3', None)
    good(await imp(rezip('_cu.zip', old)) and p1 == [await ev(f"T.png({i})") for i in (1, 3)] and await ev("S.frames.every(f=>!f.r3)") and (await api('listCharacters'))['characters'][0]['keyFrameIds'] == [], 'dự án cũ (không có dữ liệu 3D): mở được, hình không đổi'); good((await api('setKeys', A, [{'frameId': await ev("S.frames[0].id"), 'yaw': 45}]))['ok'], 'dự án cũ: dùng 3D được ngay')
    def broke(j):
        j['frames'][0]['r3'] = {A: {'yaw': 'x'}, 'zz': 5}; j['frames'][1]['r3'] = 7
        for p in j['puppet']['parts']:
            if p.get('vw'): p['s3'] = {'len': {'thigh': 'a', '__proto__': 1, 'shin': 99}}
    good(await imp(rezip('_hong.zip', broke)) and p1[1] == await ev("T.png(3)"), 'dữ liệu 3D hỏng: vẫn mở'); r = [await api(*q) for q in (('listCharacters',), ('getSkeleton', A), ('getPose', A, await ev("S.frames[0].id")), ('validate', A))]; good(all(q['ok'] for q in r) and r[2]['source'] == 'none' and r[1]['sources']['shin'] != 'manual', 'dữ liệu 3D hỏng: bỏ qua chỗ sai, API không sập')
    good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b, 1280, 720, '16x9'), run(b, 720, 1280, '9x16')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()
