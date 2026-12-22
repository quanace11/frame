import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','8803'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R2.5] 🤖 FrameStudioCalib: xem trước không đổi dự án và ra đúng số sẽ ghi; ghi cả nhóm hoặc không gì cả; đầu vào xấu bị từ chối;
# đo bằng chỗ đúng thật của nhân vật thử (không lấy lại số app tự đo); 2 nhân vật độc lập; ví dụ trong tài liệu chạy được.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur,S.frames.length,ppSel,S.pp.parts.map(p=>[p.tip||null,p.rc||null,p.rj||null]),S.frames.map(f=>[f.pp,f.ppK,f.lip,f.cam])]);})()"
RC = "g=>JSON.stringify(vwAll().find(x=>x[0].vw.g===g).map(r=>[r.id,r.rc||null]))"
ANG = [0, 45, 90, 135, 180]
near = lambda a, b, t: abs(a - b) <= t
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def api(fn, *a): return await ev("async([fn,a])=>JSON.parse(JSON.stringify(await FrameStudioCalib[fn](...a)))", [fn, list(a)])
        async def settle(): await ev("histFlush()"); await pg.wait_for_timeout(450)
        async def undo(n=1):
            for _ in range(n): await ev("undo()"); await pg.wait_for_timeout(200)
        await pg.goto('http://localhost:8803/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        ok(await api('listCharacters') == {'ok': True, 'characters': []} and (await api('getCalibration', 'x', 0))['error']['code'] == 'GROUP_NOT_FOUND', 'dự án chưa có nhân vật: danh sách rỗng, không lỗi')
        await ev("createProject(1280,720,'R25 api')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); await settle()
        A, B = await ev("[R25.A,R25.B]"); L = (await api('listCharacters'))['characters']; pics = await ev("R25.pics()")
        ok([[v['parts'] for v in c['views']] for c in L] == [[15, 15, 15, 14, 15]] * 2 and [v['angle'] for v in L[0]['views']] == ANG and not any(v['calibrated'] for c in L for v in c['views']), '2 nhân vật, mỗi nhân vật 5 góc 15/15/15/14/15 mảnh, chưa hiệu chuẩn')
        h = await api('help'); fns = {f['name'] for f in h['functions']}; ok(fns | {'version'} == set(await ev("Object.keys(FrameStudioCalib)")), 'help() liệt kê đúng mọi hàm')
        need = {'getCalibration', 'setReferenceView', 'previewCalibration', 'applyCalibration', 'setGroundAnchor', 'setHeightReference', 'getNormalizedSkeleton', 'getCalibrationReport', 'previewTurntable', 'renderViewPreview', 'resetCalibration'}; ok(need <= fns, 'đủ 11 hàm trong đề bài')
        md = open(os.path.join(ROOT, 'docs', 'rig-r25-api.md'), encoding='utf-8').read(); ok(set(re.findall(r'`([A-Z_]+)`', md.split('## Mã lỗi')[1].split('## Ví dụ')[0])) == set(h['errors']) and all(f'`{f}(' in md for f in fns), 'tài liệu ghi đủ hàm và mã lỗi')

        # ---- xem trước: dự án y nguyên, ra đúng số sẽ ghi
        s0 = await ev(STATE); P = await api('previewCalibration', A); t = await api('previewTurntable', A, {'images': True, 'calibration': {}, 'width': 160, 'height': 240}); sk = await api('getNormalizedSkeleton', A, 90, {'calibration': {}}); shot = await api('renderViewPreview', A, 135, {'mode': 'before', 'bones': True, 'anchors': True})
        ok(P['ok'] and not P['incomplete'] and all(v['after']['calibrated'] and not v['before']['calibrated'] and not v['problems'] for v in P['views']) and t['ok'] and sk['ok'] and shot['ok'], 'xem trước chạy được khi chưa ghi gì'); await pg.wait_for_timeout(500); ok(await ev(STATE) == s0, 'xem trước, xoay thử, xuất PNG: dự án, timeline, hoàn tác y nguyên')
        ok([q['angle'] for q in t['steps']] == [0, 45, 90, 135, 180, 225, 270, 315, 0] and t['missingAngles'] == [225, 270, 315] and set(t['images']) == {str(a) for a in ANG}, 'xoay 360°: đủ 8 hướng, hướng thiếu được nói rõ, không vẽ thay')
        png = base64.b64decode(shot['image']['dataUrl'].split(',')[1]); ok(png[:8] == b'\x89PNG\r\n\x1a\n' and int.from_bytes(png[16:20], 'big') == 480 and int.from_bytes(png[20:24], 'big') == 720, 'renderViewPreview: PNG thật 480×720')
        r = await api('applyCalibration', A); n1 = await ev("undoStack.length"); got = [(await api('getCalibration', A, a)) for a in ANG]; same = [{k: g[k] for k in v['after']} == v['after'] for g, v in zip(got, P['views'])]
        ok(r['changed'] and r['changedAngles'] == ANG and all(same) and n1 == json.loads(s0)[2] + 1, 'applyCalibration ghi đúng những số previewCalibration đã báo, 1 bước hoàn tác')
        rc1 = await ev(RC, A); r2 = await api('applyCalibration', A); ok(r2['ok'] and not r2['changed'] and await ev("undoStack.length") == n1 and await ev(RC, A) == rc1, 'áp dụng lại: không đổi, không thêm bước hoàn tác')
        await undo(); ok(await ev("S.pp.parts.every(p=>!p.rc)"), 'hoàn tác: hết dấu vết'); await ev("redo()"); await pg.wait_for_timeout(250); ok(await ev(RC, A) == rc1, 'làm lại: đúng số cũ'); ok(not any(v['calibrated'] for v in (await api('listCharacters'))['characters'][1]['views']), 'nhân vật kia không bị đụng'); await undo()

        # ---- ví dụ trong tài liệu
        js = md.split('## Ví dụ đầy đủ')[1].split('```js')[1].split('```')[0]; n0 = await ev("undoStack.length"); r = await ev("async()=>{" + js + "}")
        ok(r['applied']['ok'] and r['applied']['changed'] and r['missing'] == [225, 270, 315] and len(r['pictures']) == 5 and r['skeleton']['ok'] and r['report'] and await ev("undoStack.length") == n0 + 1, 'ví dụ trong tài liệu chạy được'); await undo()

        # ---- đủ mốc thật: chiều cao lệch ≤ 1%, chân lệch ≤ 2 px (720p), tâm khớp. So với chỗ đúng của nhân vật thử, không phải số app tự đo
        async def marks(nv, g, angs=ANG):
            v = await ev("([n,L])=>Object.fromEntries(L.map(a=>{const t=R25.truth(R25[n],a),r=R25[n].root[a]; return [a,{skullTop:{partId:R25.part(r,'head').id,...t.skullTop},ground:{partId:R25.part(r,'Bàn chân phải').id,...t.ground}}];}))", [nv, angs]); return await api('applyCalibration', g, {'reference': 45, 'auto': True, 'views': v})
        async def worst(nv, g):
            out = [0, 0, 0]; H0 = None
            for a in ANG[1:2] + ANG:
                t = await ev("([n,a])=>{const t=R25.truth(R25[n],a),r=R25[n].root[a]; return {head:R25.part(r,'head').id,foot:R25.part(r,'Bàn chân phải').id,...t}}", [nv, a]); q = [(await api('convertPoint', g, a, {'from': 'local', 'to': 'character', 'partId': i, 'point': c}))['point'] for i, c in ((t['head'], t['skullTop']), (t['foot'], t['ground']))]; hh = q[1]['y'] - q[0]['y']; H0 = H0 or hh
                out = [max(out[0], abs(hh / H0 - 1) * 100), max(out[1], abs(q[1]['y'])), max(out[2], abs(q[1]['x']))]
            return out
        r = await marks('a', A); w = await worst('a', A); ok(r['ok'] and w[0] <= 1 and w[1] <= 2 and w[2] <= 2, f'đủ mốc: cao lệch {w[0]:.3f}%, chân lệch {w[1]:.3f} px, tâm lệch {w[2]:.3f} px'); ok(await ev("R25.pics()") == pics, 'hình gốc của mọi mảnh không đổi 1 pixel')
        # vẽ thật: đáy bàn chân phải (chân trụ ở mọi góc) nằm trên vạch đất của ảnh PNG
        foot = await ev("""async g=>{const out=[]; for(const a of R25.angles){const r=FrameStudioCalib.renderViewPreview(g,a,{width:600,height:900}), im=new Image(); im.src=r.image.dataUrl; await im.decode(); const c=makeCanvas(600,900),x=c.getContext('2d'); x.drawImage(im,0,0); const d=x.getImageData(0,0,600,900).data; let y1=0;
          for(let y=0;y<900;y++) for(let u=0;u<600;u++){const i=(y*600+u)*4; if(Math.abs(d[i]-42)<14&&Math.abs(d[i+1]-42)<14&&Math.abs(d[i+2]-51)<14) y1=y;} out.push((y1+1-r.image.view.y)/r.image.view.scale);} return out;}""", A); ok(all(abs(y) < 3 for y in foot), f'ảnh PNG: đáy giày chạm vạch đất ở 5 góc {[round(y, 2) for y in foot]}')

        # ---- đổi toạ độ khứ hồi < 0,01 px, cả khi nhân vật đã dời, xoay, to lên, lật trên khung
        await ev("(async()=>{await selectFrame(2); const r=R25.a.root[0], q=ppQ(S.frames[2],r); Object.assign(q,{dx:70,dy:-30,r:25,sx:1.3,sy:1.3,fl:1}); scheduleSave();})()"); await settle(); F = await ev("S.frames.map(f=>f.id)"); bad = 0
        for a in ANG:
            i = await ev("a=>R25.part(R25.a.root[a],'foreL').id", a)
            for pt in ({'x': 100, 'y': 200}, {'x': 613.25, 'y': 77.5}):
                c = (await api('convertPoint', A, a, {'from': 'local', 'to': 'character', 'partId': i, 'point': pt}))['point']; w1 = (await api('convertPoint', A, a, {'from': 'character', 'to': 'world', 'frameId': F[2], 'point': c}))['point']; l = (await api('convertPoint', A, a, {'from': 'world', 'to': 'local', 'frameId': F[2], 'partId': i, 'point': w1}))['point']; bad = max(bad, abs(l['x'] - pt['x']), abs(l['y'] - pt['y']))
        ok(bad < 0.01, f'hình gốc → nhân vật → khung → hình gốc: lệch {bad:.2e} px')

        # ---- đổi góc chuẩn 100 lần, xoay 100 vòng: không trôi
        k0 = [v['scale'] for v in (await api('applyCalibration', A))['views']]
        r = await ev("async g=>{for(let i=0;i<100;i++) await FrameStudioCalib.setReferenceView(g,R25.angles[(i+2)%5]); await FrameStudioCalib.setReferenceView(g,45); return FrameStudioCalib.listCharacters().characters[0].views.map(v=>FrameStudioCalib.getCalibration(g,v.angle).scale)}", A); ok(max(abs(x / y - 1) for x, y in zip(r, k0)) < 1e-9, 'đổi góc chuẩn 100 lần: tỉ lệ giữa các góc giữ nguyên')
        r = await api('setReferenceView', A, 0); k1 = [v['scale'] for v in r['views']]; ok(near(k1[0], 1, 1e-9) and all(near(x / y, k1[0] / k0[0], 1e-9) for x, y in zip(k1, k0)) and r['reference']['angle'] == 0 and r['reference']['explicit'], 'góc chuẩn mới có hệ số 1, các góc khác theo cùng tỉ lệ'); w = await worst('a', A); ok(w[0] <= 1 and w[1] <= 2, 'vẫn khớp chiều cao và mặt đất'); await undo()
        s1 = await ev(STATE); r = await ev("g=>{const d=()=>JSON.stringify(R25.angles.map(a=>FrameStudioCalib.renderViewPreview(g,a,{width:120,height:180}).image.dataUrl)), a=d(); for(let i=0;i<5;i++) FrameStudioCalib.previewTurntable(g,{turns:20,direction:i%2?-1:1}); return a===d()}", A); ok(r and await ev(STATE) == s1, 'xoay 100 vòng: hình y nguyên, không có keyframe mới')

        # ---- góc xoay thừa 754,57°: báo, sửa tư thế nghỉ và keyframe mà hình y nguyên
        await ev("async g=>{const f=S.frames[1].id; await vwSwitch('rearR',R25.a.root[0],{frameIndex:1,scope:'frame'}); const m=FrameStudioRig.previewAutoMap(g,135); await FrameStudioRig.applyMapping(g,135,m.mapping); return FrameStudioRig.captureRestPose(g,135,f)}", A); await settle()
        fore = await ev("R25.part(R25.a.root[135],'foreL').id"); await ev("i=>{S.frames.forEach(f=>{f.pp={...f.pp,[i]:{...(f.pp[i]||{}),r:754.57}};}); const r=ppPart(R25.a.root[135]); r.rj={...r.rj,rest:{...r.rj.rest,pose:{...r.rj.rest.pose,[i]:{...(r.rj.rest.pose[i]||{}),r:754.57}}}}; scheduleSave();}", fore); await settle()
        SEE = "async i=>{const c=makeCanvas(W,H),x=c.getContext('2d'); await ensureLoaded(S.frames[i]); drawFrameBase(x,S.frames[i],bgOf(S.frames[i])); const d=x.getImageData(0,0,W,H).data; let h=0; for(let k=0;k<d.length;k++) h=(h*33+d[k])|0; return h;}"
        see = await ev(SEE, 1); q = (await api('getCalibration', A, 135))['rotationIssues']; ok({x['where'] for x in q if x['partId'] == fore} == {'rest', 'frames'} and all(near(x['base'], 34.57, 0.01) and x['turns'] == 2 for x in q if x['partId'] == fore), 'báo góc 754,57° = 34,57° + 2 vòng, cả ở tư thế nghỉ lẫn keyframe')
        m0 = (await api('getNormalizedSkeleton', A, 135))['joints']; r = [await api('fixRotations', A, 135, k) for k in ('rest', 'frames')]; m1 = (await api('getNormalizedSkeleton', A, 135))['joints']; ok(all(x['ok'] and [y['partId'] for y in x['fixed']] == [fore] for x in r) and near(await ev("i=>S.frames[1].pp[i].r", fore), 34.57, 0.01) and await ev(SEE, 1) == see and all(near(m0[j]['x'], m1[j]['x'], 0.01) and near(m0[j]['y'], m1[j]['y'], 0.01) for j in m0), 'bỏ vòng thừa: frame y hệt từng pixel, khớp đứng yên'); await undo(2); ok(await ev("i=>S.frames[1].pp[i].r", fore) == 754.57, 'hoàn tác lấy lại số cũ')

        # ---- mốc, chân, hướng, điểm cầm
        h45, h90, hB, a90 = await ev("[R25.part(R25.a.root[45],'head').id,R25.part(R25.a.root[90],'head').id,R25.part(R25.b.root[45],'head').id,R25.part(R25.a.root[90],'Bàn chân phải').id]"); t90 = await ev("R25.truth(R25.a,90)"); up = {'partId': h90, **t90['skullTop']}
        c0 = await api('getCalibration', A, 90); r = await api('setHeightReference', A, 90, {'skullTop': {**up, 'y': up['y'] + 0.1 * t90['height']}}); c1 = await api('getCalibration', A, 90); ok(r['recalculatedAngles'] == [90] and near(c1['scale'] / c0['scale'], 1 / 0.9, 0.01) and near(c1['normalized']['points']['ground']['y'], 0, 0.01), 'dời đỉnh sọ 1 góc: chỉ góc đó đổi cỡ, chân vẫn trên đất'); await undo()
        r = await api('setHeightReference', A, 45, {'height': 1000}); cs = [(await api('getCalibration', A, a))['normalized']['height'] for a in ANG]; ok(r['recalculatedAngles'] == ANG and all(near(x, 1000, 10) for x in cs), 'đặt chiều cao chuẩn 1000: mọi góc theo'); await undo()
        g0 = await ev("a=>rjOf(ppPart(R25.a.root[a])).anchors", 135); r = await api('setGroundAnchor', A, 135, 'R', {'partId': await ev("R25.part(R25.a.root[135],'Bàn chân phải').id"), 'x': 300, 'y': 640}); g1 = await ev("a=>rjOf(ppPart(R25.a.root[a])).anchors", 135); ok(r['ok'] and not r['mappingSaved'] and g1['groundR']['y'] == 640 and g1['groundR']['source'] == 'manual' and g1['groundL'] == g0['groundL'], 'điểm chạm đất R là điểm neo groundR của FrameStudioRig, không lưu bản thứ hai'); await undo()
        r = await api('applyCalibration', A, {'views': {'135': {'feet': {'L': 'lift', 'R': 'stand'}, 'standing': 'R', 'directions': {'elbowL': -1, 'footR': 370}, 'grips': {'R': {'direction': -450, 'wrist': 5}}}}}); c = await api('getCalibration', A, 135); ok(r['changedAngles'] == [135] and c['feet'] == {'L': 'lift', 'R': 'stand'} and c['standing'] == ['R'] and c['directions'] == {'elbowL': -1, 'footR': 10} and c['grips']['R']['direction'] == -90 and c['grips']['R']['wrist'] == 5 and c['grips']['R']['source'] == 'manual', 'chân, hướng gập, điểm cầm: ghi đúng, độ được đưa về một vòng')
        await ev("g=>FrameStudioRig.setJoint(g,135,'wristR',{type:'hidden'})", A); s = await api('getNormalizedSkeleton', A, 135); ok(s['ok'] and 'wristR' not in s['joints'] and s['bend']['elbowL'] == {'sign': -1, 'source': 'manual'}, 'cổ tay bị che: không bịa ra vị trí')

        # ---- đầu vào xấu: mã lỗi đúng, dự án y nguyên
        await settle(); Pt = {'partId': h45, 'x': 5, 'y': 5}
        cases = [('getCalibration', (A, 30), 'INVALID_ANGLE'), ('getCalibration', (A, '0'), 'INVALID_ANGLE'), ('getCalibration', (A, 225), 'VIEW_MISSING'), ('getCalibration', (None, 0), 'GROUP_NOT_FOUND'), ('getCalibration', ('__proto__', 0), 'GROUP_NOT_FOUND'), ('getNormalizedSkeleton', (B, 0), 'NOT_CALIBRATED'), ('renderViewPreview', (B, 0), 'NOT_CALIBRATED'), ('renderViewPreview', (A, 0, {'width': 9}), 'OUT_OF_RANGE'), ('renderViewPreview', (A, 0, {'mode': 'x'}), 'INVALID_ARGUMENT'), ('renderViewPreview', (A, 0, {'evil': 1}), 'INVALID_ARGUMENT'),
            ('previewTurntable', (A, {'turns': 1000}), 'OUT_OF_RANGE'), ('previewTurntable', (A, {'direction': 0}), 'INVALID_ARGUMENT'), ('previewTurntable', (A, {'turns': 1.5}), 'INVALID_ARGUMENT'), ('previewCalibration', (A, 'x'), 'INVALID_ARGUMENT'), ('previewCalibration', (A, {'views': {'225': {}}}), 'VIEW_MISSING'),
            ('convertPoint', (A, 0, {'from': 'local', 'to': 'character', 'partId': h45, 'point': {'x': 1, 'y': 1}}), 'PART_NOT_FOUND'), ('convertPoint', (A, 0, {'from': 'character', 'to': 'world', 'frameId': 'x', 'point': {'x': 1, 'y': 1}}), 'FRAME_NOT_FOUND'), ('convertPoint', (A, 0, {'from': 'character', 'to': 'world', 'frameId': F[0], 'point': {'x': '1', 'y': 1}}), 'INVALID_COORDINATE'), ('convertPoint', (A, 0), 'INVALID_ARGUMENT'),
            ('applyCalibration', (A, {'reference': 30}), 'INVALID_ANGLE'), ('applyCalibration', (A, {'height': 0}), 'OUT_OF_RANGE'), ('applyCalibration', (A, {'height': '5'}), 'INVALID_ARGUMENT'), ('applyCalibration', (A, {'auto': ['size']}), 'INVALID_ARGUMENT'), ('applyCalibration', (A, {'angles': []}), 'INVALID_ARGUMENT'), ('applyCalibration', (A, {'__proto': 1}), 'INVALID_ARGUMENT'), ('applyCalibration', (A, [1]), 'INVALID_ARGUMENT'), ('applyCalibration', (A, {'views': {'0': {'scale': 1.2}, '45': {'scale': 0}}}), 'OUT_OF_RANGE'), ('applyCalibration', (A, {'views': {'0': {'scale': 1.2}, '45': {'skullTop': {'partId': h90, 'x': 1, 'y': 1}}}}), 'PART_NOT_FOUND'), ('applyCalibration', (A, {'views': {'45': {'skullTop': {'partId': hB, 'x': 1, 'y': 1}}}}), 'PART_NOT_FOUND'),
            ('applyCalibration', (A, {'views': {'45': {'skullTop': {**Pt, 'x': 1e9}}}}), 'INVALID_COORDINATE'), ('applyCalibration', (A, {'views': {'45': {'skullTop': {**Pt, 'run': 'alert(1)'}}}}), 'INVALID_ARGUMENT'), ('applyCalibration', (A, {'views': {'45': {'feet': {'L': 'constructor'}}}}), 'INVALID_ARGUMENT'), ('applyCalibration', (A, {'views': {'45': {'directions': {'elbowL': 2}}}}), 'INVALID_ARGUMENT'), ('applyCalibration', (A, {'views': {'45': {'grips': {'X': {}}}}}), 'INVALID_ARGUMENT'), ('applyCalibration', (A, {'views': {'45': {'offset': {'x': 1e9}}}}), 'OUT_OF_RANGE'), ('applyCalibration', (A, {'views': {'45': None}}), 'INVALID_ARGUMENT'),
            ('setReferenceView', (A, 270), 'VIEW_MISSING'), ('setHeightReference', (A, 45, {}), 'INVALID_ARGUMENT'), ('setHeightReference', (A, 0, {'height': 500}), 'INVALID_ARGUMENT'), ('setHeightReference', (A, 45, {'skullTop': {'x': 1, 'y': 1}}), 'PART_NOT_FOUND'), ('setGroundAnchor', (A, 45, 'left', Pt), 'INVALID_ARGUMENT'), ('setGroundAnchor', (A, 45, 'L'), 'INVALID_ARGUMENT'), ('setGroundAnchor', (A, 45, 'L', {**Pt, 'partId': a90}), 'PART_NOT_FOUND'), ('fixRotations', (A, 45, 'all'), 'INVALID_ARGUMENT'), ('resetCalibration', (A, 315), 'VIEW_MISSING'), ('resetCalibration', ('nope',), 'GROUP_NOT_FOUND')]
        s0 = await ev(STATE); got = [((await api(fn, *a)).get('error') or {}) for fn, a, _ in cases]; bad = [(c[0], c[1][1:], c[2], g) for c, g in zip(cases, got) if g.get('code') != c[2] or not g.get('message')]; print(bad); ok(not bad and await ev(STATE) == s0, f'{len(cases)} đầu vào sai: đúng mã lỗi, dự án y nguyên (cả lô có 1 góc sai)')
        r = await ev("async g=>[await FrameStudioCalib.applyCalibration(g,{height:NaN}),await FrameStudioCalib.applyCalibration(g,{views:{0:{offset:{x:Infinity}}}}),await FrameStudioCalib.applyCalibration(g,{views:{0:{scale:()=>1}}})].map(q=>q.error.code)", A); ok(r == ['INVALID_ARGUMENT'] * 3 and await ev(STATE) == s0, 'NaN, Infinity, hàm trong đầu vào: bị từ chối')
        ok(await ev("g=>{const c=FrameStudioCalib.getCalibration(g,0); c.origin.x=9e9; c.offset.x=5; const s=FrameStudioCalib.getSchema(); s.angles.length=0; return FrameStudioCalib.getCalibration(g,0).origin.x<1e5&&FrameStudioCalib.getSchema().angles.length===8&&Object.isFrozen(FrameStudioCalib)}", A) and await ev(STATE) == s0, 'kết quả là bản sao: sửa nó không đụng dự án')

        # ---- thiếu mốc: nói thiếu gì, không bịa số
        r = await ev("""async g=>{const p=R25.part(R25.b.root[90],'head'), was=[p.role,p.name]; const m=FrameStudioRig.previewAutoMap(g,90).mapping; for(const k of ['head','neck']) delete m.joints[k]; for(const k of Object.keys(m.anchors)) if(/ground|head/.test(k)) delete m.anchors[k]; await FrameStudioRig.applyMapping(g,90,m); return [FrameStudioCalib.previewCalibration(g).incomplete,(await FrameStudioCalib.applyCalibration(g,{angles:[90]})).error.code]}""", B); ok([q['angle'] for q in r[0]] == [90] and {'skullTop', 'ground'} <= set(r[0][0]['missing']) and r[1] == 'MISSING_MARKS', f'góc không có đầu và chân: báo thiếu {r[0][0]["missing"]}')
        r = await api('applyCalibration', B); ok(r['ok'] and r['changedAngles'] == [0, 45, 135, 180] and [q['angle'] for q in r['incomplete']] == [90], 'tự căn: góc đủ mốc được ghi, góc thiếu giữ nguyên và được nói rõ'); rep = json.dumps((await api('getCalibrationReport', B))['report'], ensure_ascii=False); ok('NO_SKULL' in rep and 'NOT_CALIBRATED' in rep, 'báo cáo: góc đó là thiếu dữ liệu'); await undo(2)

        # ---- hàng đợi, sửa đầu vào sau khi gọi, bảng đang mở
        r = await ev("async([a,b])=>{const o={views:{0:{scale:2}}}, p=FrameStudioCalib.applyCalibration(b,o), q=FrameStudioRig.setAnchor(a,0,'talisman',{type:'pivot',partId:R25.part(R25.a.root[0],'head').id}), w=FrameStudioCalib.applyCalibration(b,{views:{0:{offset:{x:7}}}}); o.views[0].scale=9; return [await p,await q,await w,FrameStudioCalib.getCalibration(b,0)]}", [A, B]); ok(all(q['ok'] for q in r) and r[3]['scale'] == 2 and r[3]['offset']['x'] == 7, 'lệnh gọi liền nhau của 2 API chạy lần lượt; đầu vào được chép ngay')
        await ev("void rjDialog(R25.a.root[0])"); await pg.wait_for_selector('.rjDlg'); r = [await api('resetCalibration', B), await api('getCalibration', B, 0)]; ok(r[0]['error']['code'] == 'BUSY' and r[1]['ok'], 'đang mở bảng: ghi báo bận, đọc vẫn được'); await pg.keyboard.press('Escape'); await pg.wait_for_selector('.rjDlg', state='detached')

        # ---- hình lật ngang
        await ev("vwMeta(vwGroup(R25.a.root[0]),{mirror:true})"); r = [await api('getNormalizedSkeleton', A, a) for a in (90, 270)]; ok(r[1]['mirrored'] and all(near(r[0]['joints'][j]['x'], -r[1]['joints'][j]['x'], 1e-6) and r[0]['joints'][j]['y'] == r[1]['joints'][j]['y'] for j in r[0]['joints']) and (await api('applyCalibration', A, {'views': {'270': {'scale': 1}}}))['error']['code'] == 'VIEW_MIRRORED' and not (await api('previewTurntable', A))['missingAngles'], '270° lật ngang: soi gương qua tâm, cùng cỡ, không ghi được'); await undo()

        # ---- bỏ hiệu chuẩn: 1 góc, góc chuẩn, cả nhân vật; nhân vật kia không đổi
        await settle(); other = await ev(RC, B); k = {a: (await api('getCalibration', A, a))['scale'] for a in ANG}; rj = await ev("JSON.stringify(ppPart(R25.a.root[90]).rj||null)"); r = await api('resetCalibration', A, 90); ok(r['changedAngles'] == [90] and not (await api('getCalibration', A, 90))['calibrated'] and all([(await api('getCalibration', A, a))['scale'] == k[a] for a in (0, 45, 135, 180)]) and rj == await ev("JSON.stringify(ppPart(R25.a.root[90]).rj||null)"), 'bỏ 1 góc: góc khác và liên kết khớp giữ nguyên'); await undo()
        r = await api('resetCalibration', A, 45); ok(r['ok'] and r['reference']['angle'] != 45 and r['reference']['explicit'] and all([(await api('getCalibration', A, a))['scale'] == k[a] for a in (0, 90, 135, 180)]), 'bỏ góc chuẩn: góc khác nhận vai trò, cỡ không đổi'); await undo()
        r = await api('resetCalibration', A); ok(r['changedAngles'] == ANG and await ev("vwGroup(R25.a.root[0]).every(q=>!q.rc)") and await ev(RC, B) == other and not (await api('resetCalibration', A))['changed'], 'bỏ cả nhân vật: sạch, nhân vật kia không đổi'); await undo(); ok((await api('getCalibration', A, 45))['scale'] == k[45], 'hoàn tác 1 bước lấy lại cả nhóm')
        ok(await ev("R25.pics()") == pics, 'sau mọi lệnh: hình gốc vẫn y nguyên'); ok(not errs, f'không có lỗi JavaScript {errs}'); print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
