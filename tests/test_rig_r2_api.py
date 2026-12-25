import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, json, math, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9928'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R2] 🤖 FrameStudioRig: đầu vào xấu bị từ chối và dự án y nguyên, ghi theo lô là tất cả hoặc không gì cả, góc lật ngang, hàng đợi,
# ví dụ trong tài liệu chạy được; 📋 hồ sơ, 📤 file nhân vật và 🦴 Xưởng ghép xương giữ đúng liên kết.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1)
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur,ppSel,S.pp.parts.map(p=>p.tip||null)]);})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def api(fn, *a): return await ev("async([fn,a])=>JSON.parse(JSON.stringify(await FrameStudioRig[fn](...a)))", [fn, list(a)])
        async def settle(): await ev("histFlush()"); await pg.wait_for_timeout(450)
        await pg.goto('http://localhost:9928/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        ok(await api('listGroups') == {'ok': True, 'groups': []} and (await api('getMapping', 'x', 0))['error']['code'] == 'GROUP_NOT_FOUND', 'dự án chưa có nhân vật: danh sách rỗng, không lỗi')
        await ev("createProject(1280,720,'R2 api')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev(SEED); await settle()
        A, B = await ev("[T.A,T.B]"); s = await api('getSchema'); fns = {f['name'] for f in (await api('help'))['functions']}
        ok(fns | {'version'} == set(await ev("Object.keys(FrameStudioRig)")) and {'shoulderL', 'toeR', 'root'} <= {j['id'] for j in s['joints']} and len(s['anchors']) == 14, 'help() liệt kê đúng mọi hàm; danh mục khớp + 14 điểm neo')
        md = open(os.path.join(ROOT, 'docs', 'rig-r2-api.md'), encoding='utf-8').read(); js = md.split('## Ví dụ đầy đủ')[1].split('```js')[1].split('```')[0]; codes = set(re.findall(r'`([A-Z_]+)`', md.split('## Mã lỗi')[1].split('Mã trong')[0]))
        ok(codes == set((await api('help'))['errors']), 'tài liệu ghi đủ mã lỗi')
        n0 = await ev("undoStack.length"); r = await ev("async()=>{" + js + "}"); nv = len(r['applied'])
        ok(all(q['errors'] == 0 for q in r['applied']) and r['blast']['ok'] and r['check']['valid'] and r['compare']['summary']['comparable'] and await ev("undoStack.length") == n0 + nv + 3, f'ví dụ trong tài liệu chạy được, {nv}+3 lệnh = {nv}+3 bước hoàn tác')
        t = json.dumps(r['json']); ok('data:' not in t and 'base64' not in t and len(t) < 200000 and [v['angle'] for v in r['json']['views']][:2] == [0, 90] and r['json']['views'][0]['rest'] and r['json']['views'][0]['parts'][0]['box'], f'descriptor: đủ góc, khớp, tư thế nghỉ, không có ảnh ({len(t)//1024} KB)')
        for _ in range(nv + 3): await ev("undo()"); await pg.wait_for_timeout(150)
        ok(await ev("S.pp.parts.every(p=>!p.rj)"), 'hoàn tác hết: không còn dấu vết')
        for a in (0, 90, 180): await api('applyMapping', A, a, (await api('previewAutoMap', A, a))['mapping'])
        await settle(); T0, F0, HS, HB, F = await ev("[T.a0,T.part(T.a0,'foreR').id,T.part(T.a90,'head').id,T.part(T.b0,'head').id,S.frames.map(f=>f.id)]")
        good = {'type': 'pivot', 'partId': F0}
        # ---- 25: đầu vào xấu; mỗi lệnh: mã lỗi đúng, dự án y nguyên
        cases = [('setJoint', (A, 0, 'elbowL', {'type': 'pivot', 'partId': 'x'}), 'PART_NOT_FOUND'), ('setJoint', (A, 0, 'elbowL', {'type': 'pivot'}), 'PART_NOT_FOUND'), ('setJoint', (A, 0, 'elbowL', {'type': 'pivot', 'partId': HS}), 'PART_OTHER_VIEW'), ('setJoint', (A, 0, 'elbowL', {'type': 'pivot', 'partId': HB}), 'PART_OTHER_CHARACTER'),
            ('setJoint', (A, 0, 'tail', good), 'UNKNOWN_JOINT'), ('setJoint', (A, 0, '__proto__', good), 'UNKNOWN_JOINT'), ('setJoint', (A, 0, 'elbowL', {'type': 'constructor', 'partId': F0}), 'INVALID_TYPE'), ('setJoint', (A, 0, 'elbowL', None), 'INVALID_ARGUMENT'), ('setJoint', (A, 0, 'elbowL', 'alert(1)'), 'INVALID_ARGUMENT'), ('setJoint', (A, 0, 'elbowL', [good]), 'INVALID_ARGUMENT'),
            ('setJoint', (A, 0, 'elbowL', {**good, 'run': 'alert(1)'}), 'INVALID_ARGUMENT'), ('setJoint', (A, 0, 'elbowL', {**good, 'x': 3}), 'INVALID_ARGUMENT'), ('setJoint', (A, 0, 'elbowL', {'type': 'point', 'partId': F0}), 'INVALID_COORDINATE'), ('setJoint', (A, 0, 'elbowL', {'type': 'point', 'partId': F0, 'x': '5', 'y': 1}), 'INVALID_COORDINATE'), ('setJoint', (A, 0, 'elbowL', {'type': 'point', 'partId': F0, 'x': 1e9, 'y': 1}), 'INVALID_COORDINATE'), ('setJoint', (A, 0, 'elbowL', {'type': 'none', 'partId': F0}), 'INVALID_ARGUMENT'),
            ('setJoint', (A, 45, 'elbowL', good), 'VIEW_MISSING'), ('setJoint', (A, 30, 'elbowL', good), 'INVALID_ANGLE'), ('setJoint', (A, '0', 'elbowL', good), 'INVALID_ANGLE'), ('setJoint', ('nope', 0, 'elbowL', good), 'GROUP_NOT_FOUND'), ('removeJoint', (A, 0, 'toeL'), 'JOINT_NOT_MAPPED'), ('getJoint', (A, 0, 'x'), 'UNKNOWN_JOINT'),
            ('setAnchor', (A, 0, '1 bad id', good), 'INVALID_ANCHOR_ID'), ('setAnchor', (A, 0, 'constructor', good), 'INVALID_ANCHOR_ID'), ('setAnchor', (A, 0, 'a' * 41, good), 'INVALID_ANCHOR_ID'), ('setAnchor', (A, 0, 'gripL', {**good, 'name': 'x'}), 'INVALID_ARGUMENT'), ('setAnchor', (A, 0, 'talisman', {**good, 'name': ' '}), 'INVALID_ARGUMENT'), ('setAnchor', (A, 0, 'talisman', {'type': 'virtual', 'partId': F0, 'x': 1, 'y': 1}), 'INVALID_TYPE'), ('removeAnchor', (A, 0, 'talisman'), 'ANCHOR_NOT_FOUND'), ('getAnchorWorld', (A, 0, 'talisman', F[0]), 'ANCHOR_NOT_FOUND'),
            ('applyMapping', (A, 0, {'joints': {'elbowL': good, 'kneeL': {'type': 'pivot', 'partId': HB}}}), 'PART_OTHER_CHARACTER'), ('applyMapping', (A, 0, {'joints': [good]}), 'INVALID_ARGUMENT'), ('applyMapping', (A, 0, {'rest': {}}), 'INVALID_ARGUMENT'), ('applyMapping', (A, 0, {'side': 'left'}), 'INVALID_ARGUMENT'), ('applyMapping', (A, 0, {'joints': {'elbowL': {**good, 'source': 'auto', 'confidence': 7}}}), 'INVALID_ARGUMENT'), ('applyMapping', (A, 0, {'bones': {'elbowL': good}}), 'UNKNOWN_JOINT'),
            ('captureRestPose', (A, 0, 'x'), 'FRAME_NOT_FOUND'), ('captureRestPose', (A, 0), 'FRAME_NOT_FOUND'), ('captureRestPose', (A, 90, F[0]), 'VIEW_NOT_VISIBLE'), ('getRestPose', (A, 0), 'REST_MISSING'), ('applyRestPose', (A, 0, F[0], 'frame'), 'REST_MISSING'), ('getJointWorld', (A, 0, 'elbowL', 'x'), 'FRAME_NOT_FOUND'), ('getJointWorld', (A, 0, 'shinL', F[0]), 'UNKNOWN_JOINT'), ('previewAutoMap', (A, 0, {'side': 'x'}), 'INVALID_ARGUMENT'), ('compareViews', (A, 0, 45), 'VIEW_MISSING')]
        s0 = await ev(STATE); got = [((await api(fn, *a)).get('error') or {}) for fn, a, _ in cases]; bad = [(c[0], c[1][2:], c[2], g) for c, g in zip(cases, got) if g.get('code') != c[2] or not g.get('message')]; print(bad)
        ok(not bad and await ev(STATE) == s0, f'{len(cases)} đầu vào sai: đúng mã lỗi, dự án y nguyên (cả lô có 1 mục sai)')
        r = await ev("async([g,f])=>[await FrameStudioRig.setJoint(g,0,'elbowL',{type:'point',partId:f,x:NaN,y:1}),await FrameStudioRig.setJoint(g,0,'elbowL',{type:'point',partId:f,x:Infinity,y:1}),await FrameStudioRig.setJoint(g,0,'elbowL',{type:'pivot',partId:()=>1})].map(q=>q.error.code)", [A, F0]); ok(r == ['INVALID_COORDINATE', 'INVALID_COORDINATE', 'INVALID_ARGUMENT'] and await ev(STATE) == s0, 'NaN, Infinity, hàm trong đầu vào: bị từ chối')
        r = await api('validate', A, 0, {'joints': {'elbowL': None}}); ok(not r['valid'] and any(q['code'] == 'REQUIRED_MISSING' and q['jointId'] == 'elbowL' for q in r['issues']) and await ev(STATE) == s0, 'validate(mapping) thử trước mà không ghi')
        ok(await ev("(g=>{const m=FrameStudioRig.getMapping(g,0); m.mapping.joints.head.partId='x'; m.joints.length=0; const s=FrameStudioRig.getSchema(); s.joints.length=0; return FrameStudioRig.getMapping(g,0).mapping.joints.head.partId!=='x' && FrameStudioRig.getSchema().joints.length===24 && Object.isFrozen(FrameStudioRig);})", A) and await ev(STATE) == s0, 'kết quả là bản sao: sửa nó không đụng dự án')
        # ---- ghi: hàng đợi, sửa đầu vào sau khi gọi, tên là chữ thường
        r = await ev("async([g,f])=>{const o={type:'pivot',partId:f}, p=FrameStudioRig.setAnchor(g,0,'talisman',{...o,name:'<img src=x onerror=window.__x=1>'}), q=FrameStudioRig.setAnchor(g,0,'talisman',o), w=FrameStudioViews.rename(g,'Tên mới'); o.partId='x'; return [await p,await q,await w];}", [A, F0]); a = next(q for q in (await api('getAnchors', A, 0))['anchors'] if q['anchorId'] == 'talisman')
        ok(all(q['ok'] for q in r) and not r[1]['changed'] and a['custom'] and a['name'].startswith('<img') and a['binding']['partId'] == F0, 'lệnh gọi liền nhau chạy lần lượt; đầu vào được chép ngay; tên điểm neo giữ nguyên chữ')
        r = await api('setJoint', A, 0, 'upperArmL', {'partId': F0}); b1 = await api('getJoint', A, 0, 'upperArmL'); ok(r['ok'] and b1['kind'] == 'bone' and b1['binding'] == {'partId': F0, 'source': 'manual'} and b1['length2D'] > 0, 'xương: chọn được mảnh hình cho đoạn xương')
        m = (await api('getMapping', A, 0))['mapping']; r = await api('applyMapping', A, 0, {**m, 'replace': True}); ok(not r['changed'], 'getMapping → applyMapping(replace): khứ hồi không đổi gì')
        r = await api('applyMapping', A, 0, {'replace': True, 'joints': {'root': {'type': 'pivot', 'partId': T0}}}); g = await api('getMapping', A, 0); ok(list(g['mapping']['joints']) == ['root'] and g['mapping']['anchors'] == {}, 'replace: chỉ còn mục được gửi'); await ev("undo()"); await pg.wait_for_timeout(250); ok((await api('getMapping', A, 0))['mapping'] == m, '1 bước hoàn tác lấy lại hết')
        await ev("void rjDialog(T.a0)"); await pg.wait_for_selector('.rjDlg'); r = await api('removeAnchor', A, 0, 'talisman'); ok(r['error']['code'] == 'BUSY', 'đang mở bảng: API báo bận'); await pg.keyboard.press('Escape'); await pg.wait_for_selector('.rjDlg', state='detached')
        ok(await ev("window.__x===undefined"), 'tên có thẻ HTML không chạy trong bảng')
        # tư thế nghỉ theo phạm vi
        await api('captureRestPose', A, 0, None); await ev("(()=>{for(const i of [1,2,3]){const f=S.frames[i]; f.pp={...f.pp}; ppLayerSetKey(f,T.a0,true); ppQ(f,T.part(T.a0,'armR').id).r=-60;} ppRetween(); scheduleSave();})()"); await settle(); rs = "[1,2,3].map(i=>S.frames[i].pp[T.part(T.a0,'armR').id]?.r||0)"
        r = await api('applyRestPose', A, 0, F[2], 'from'); ok(r['affectedFrameIds'] == F[2:] and await ev(rs) == [-60, 0, 0], 'về tư thế nghỉ từ frame 3: frame 2 giữ dáng'); await ev("undo()"); await pg.wait_for_timeout(300); ok(await ev(rs) == [-60, -60, -60], 'hoàn tác')
        # ---- góc lật ngang
        await ev("vwMeta(vwGroup(T.a0),{mirror:true})"); m9, m27 = [await api('getMapping', A, a) for a in (90, 270)]; ok(m27['mirrored'] and m27['rootId'] == m9['rootId'] and m27['mapping'] == m9['mapping'] and (await api('setJoint', A, 270, 'head', {'type': 'none'}))['error']['code'] == 'VIEW_MIRRORED', '270° lật ngang: đọc theo góc 90°, không ghi được')
        await ev("vwSwitch('sideL',T.a0,{frameIndex:4,scope:'frame'})"); await settle(); w = [await api('getJointWorld', A, a, 'wristR', F[4]) for a in (90, 270)]; e = await ev("(()=>{const p=T.part(T.a90,'foreR'),q=mApply(ppMats(ppPoseFor0(S.frames[4]))[p.id],p.tip.x,p.tip.y);return [q.x,q.y]})()")
        ok(w[0]['world'] == w[1]['world'] and math.dist(e, (w[1]['world']['x'], w[1]['world']['y'])) < 0.01 and w[1]['matchesAngle'] and not w[0]['matchesAngle'] and w[0]['shownAngle'] == 270, 'vị trí trên khung ở frame lật ngang: đúng chỗ, nói rõ đang hiện góc nào')
        raw = await ev("JSON.stringify(ppPart(T.a90).rj.joints)"); await api('applyMapping', A, 90, {'mirrorSwap': True}); x9, x27 = [(await api('getMapping', A, a))['mapping']['joints'] for a in (90, 270)]; ok(x27['wristR'] == x9['wristL'] and x27['head'] == x9['head'] and raw == await ev("JSON.stringify(ppPart(T.a90).rj.joints)"), 'mirrorSwap: chỉ đổi tên trái / phải khi đọc, dữ liệu gốc y nguyên')
        # ---- 🦴 Xưởng ghép xương: dời, xoay, đổi cỡ mảnh thì điểm tự đặt đi theo hình
        await api('setAnchor', A, 0, 'blast', {'type': 'point', 'partId': F0, 'x': 500, 'y': 400}); await settle(); p0 = await ev("(p=>[p.px,p.py])(ppPart(T.part(T.a0,'foreR').id))"); pre = await ev("(a=>[a.x,a.y])(ppPart(T.a0).rj.anchors.blast)")
        await ev("(async()=>{await rsOpen(T.a0); rsPush(); const p=RS.pcs.find(q=>q.id===T.part(T.a0,'foreR').id); p.x+=40; p.y-=25; p.r+=30; p.s*=1.5; rsChanged(); await rsFinish(); })()"); await pg.wait_for_timeout(500)
        while await pg.query_selector('.ov'): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
        q0 = await ev("(p=>[p.px,p.py])(ppPart(T.part(T.a0,'foreR').id))"); q1 = await ev("(a=>[a.x,a.y])(ppPart(T.a0).rj.anchors.blast)"); v0 = (pre[0]-p0[0], pre[1]-p0[1]); c, sn = math.cos(math.radians(30)), math.sin(math.radians(30)); want = (q0[0] + 1.5*(v0[0]*c - v0[1]*sn), q0[1] + 1.5*(v0[0]*sn + v0[1]*c)); ok(math.dist(want, q1) < 0.6 and math.dist(p0, q0) > 20, f'Xưởng: điểm neo dời, xoay, to theo mảnh (lệch {math.dist(want, q1):.3f} px)')
        # ---- 📤 file nhân vật .fschar.png và 📋 hồ sơ
        r = await ev("""(async()=>{const pk=await fscPack(ppPart(T.a0),'Gửi đi'), rec=await fscRead(pk.u8), u=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0)), had=new Set(ppRoots().map(r=>r.id));
          await charAddRec({...rec,parts:rec.parts.map(q=>({...q,png:u(q.png),alts:[]}))}); const r=ppRoots().find(q=>!had.has(q.id)), own=new Set(lyrParts(r.id).map(p=>p.id)), L=[...Object.values(r.rj.joints),...Object.values(r.rj.anchors)];
          return {n:L.length, own:L.every(b=>own.has(b.partId)), was:Object.keys(ppPart(T.a0).rj.joints).length+Object.keys(ppPart(T.a0).rj.anchors).length}})()"""); ok(r['own'] and r['n'] == r['was'], f'📤 file nhân vật .fschar.png gửi → nhận: đủ liên kết, chỉ dùng mảnh mới {r}')
        r = await ev("""(async()=>{const was=JSON.stringify(ppPart(T.a0).rj); await charLibStore(lyrParts(T.a0),'Hồ sơ'); const e=(await charLib()).find(x=>x.name==='Hồ sơ'), rec=await idbGet('char:'+e.id); await cmApplyRec(T.a0,rec,null); const own=new Set(lyrParts(T.a0).map(p=>p.id)), m=ppPart(T.a0).rj; return {same:was===JSON.stringify(m), own:[...Object.values(m.joints),...Object.values(m.anchors)].every(b=>!b.partId||own.has(b.partId)), rec:(k=>Object.values(rec.parts.find(p=>!p.parent).rj.joints).every(b=>!b.partId||k.has(b.partId)))(new Set(rec.parts.map(p=>p.id)))}})()"""); ok(r['same'] and r['own'] and r['rec'], f'📋 cập nhật theo hồ sơ: liên kết của dự án giữ nguyên, bản lưu tự đủ mảnh {r}')
        ok(not errs, f'không có lỗi JavaScript {errs}'); print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
