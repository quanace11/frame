import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, math, subprocess, time, zipfile
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','8804'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R2.5] hiệu chuẩn đi theo mọi đường lưu: IndexedDB, ZIP thật, nhân bản dự án, 🧍 Kho, .fschar.png, ZIP nhiều nhân vật, 📋 hồ sơ, 🦴 Xưởng,
# thay / gỡ / xoá góc; dự án cũ và dữ liệu hỏng vẫn mở được. Chạy ở 1280×720 và 720×1280.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
ANG = [0, 45, 90, 135, 180]
FULL = "JSON.stringify([vwAll().map(g=>[g[0].vw.g,g.map(r=>[r.id,r.vw.k,r.rc,r.rj])]),S.pp.parts.map(p=>[p.id,p.parent,p.px,p.py])])"
# bộ xương chuẩn hoá của cả nhóm chứa mảnh gốc rid: bản nhân giống hệt bản gốc thì số này phải bằng nhau
SK = "rid=>Object.fromEntries(vwGroup(rid).map(r=>{const s=rcSkeleton(r); return [r.vw.k,s&&{j:Object.fromEntries(Object.entries(s.joints).map(([k,q])=>[k,[q.x,q.y]])),g:s.grips}];}))"
OWN = "rid=>vwGroup(rid).every(r=>{const own=new Set(lyrParts(r.id).map(p=>p.id)); return r.rc&&Object.values(r.rc.marks).every(b=>own.has(b.partId))&&!rcCheck(r,rcOf(r)).length;})"
def far(a, b):   # chỗ lệch lớn nhất giữa 2 bộ xương chuẩn hoá
    if set(a) != set(b): return math.inf
    out = 0
    for k in a:
        if not a[k] or not b[k] or set(a[k]['j']) != set(b[k]['j']): return math.inf
        out = max([out] + [math.dist(a[k]['j'][j], b[k]['j'][j]) for j in a[k]['j']] + [abs(a[k]['g'][s][v] - b[k]['g'][s][v]) for s in a[k]['g'] for v in ('x', 'y', 'angle')])
    return out
async def run(b, W, H, tag):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800} if W > H else {'width': 800, 'height': 1280}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    def good(c, m): ok(c, f'[{tag}] {m}')
    async def api(fn, *a): return await ev("async([fn,a])=>JSON.parse(JSON.stringify(await FrameStudioCalib[fn](...a)))", [fn, list(a)])
    async def settle(): await ev("histFlush()"); await pg.wait_for_timeout(450)
    async def shut():
        while await pg.query_selector('.ov'): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(120)
    async def imp(path):
        old = await ev("curProjId"); await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'r25.zip',{type:'application/zip'}));}", base64.b64encode(open(path, 'rb').read()).decode()); await pg.wait_for_timeout(1000); return await ev("curProjId") != old
    async def add(call, arg=None):   # chạy call, trả mảnh gốc góc 0 của nhân vật vừa thêm
        was = await ev("ppRoots().map(r=>r.id)"); await ev(call, arg); await pg.wait_for_timeout(700); await shut(); new = [i for i in await ev("ppRoots().map(r=>r.id)") if i not in was]
        return new, await ev("L=>(L.find(i=>ppPart(i).vw&&ppPart(i).vw.k==='front')||null)", new)
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:8804/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await ev(f"createProject({W},{H},'R25 {tag}')"); await pg.wait_for_function(f"W==={W}&&H==={H}"); await ev(FIX); await ev("R25.seed()"); A, B = await ev("[R25.A,R25.B]")
    m = await ev("Object.fromEntries(R25.angles.map(a=>{const t=R25.truth(R25.a,a),r=R25.a.root[a]; return [a,{skullTop:{partId:R25.part(r,'head').id,...t.skullTop},ground:{partId:R25.part(r,'Bàn chân phải').id,...t.ground},feet:{R:'stand'},grips:{R:{direction:-80,weapon:12}}}];}))")
    for g, o in ((A, {'reference': 45, 'auto': True, 'views': m}), (B, {'reference': 0})): r = await api('applyCalibration', g, o); good(r['ok'] and r['changedAngles'] == ANG, 'hiệu chuẩn 5 góc')
    await settle(); d0 = await ev(FULL); a0 = await ev("R25.a.root[0]"); sk = await ev(SK, a0); pics = await ev("R25.pics()"); keep = await ev("JSON.stringify({a:R25.a,b:R25.b,A:R25.A,B:R25.B})")

    # ---- IndexedDB, ZIP thật, nhân bản dự án
    await ev("saveProject()"); await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_function("window.FrameStudioCalib && S.pp && S.pp.parts.length>140"); await pg.wait_for_timeout(800); await ev(FIX); await ev(f"Object.assign(R25,{keep})")
    good(await ev(FULL) == d0 and await ev("R25.pics()") == pics and far(sk, await ev(SK, a0)) == 0, 'lưu + mở lại từ IndexedDB: hiệu chuẩn, khớp, ảnh y hệt')
    await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=30000)
    async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
    path = os.path.join(OUT, f'rig_r25_{tag}.zip'); await (await dl.value).save_as(path); await shut(); good(await imp(path) and await ev(FULL) == d0 and await ev("R25.pics()") == pics, 'ZIP thật xuất → nhập: y hệt')
    zf = zipfile.ZipFile(path); tj = json.loads(zf.read('timing.json')); rc = [p['rc'] for p in tj['puppet']['parts'] if p.get('rc')]; n_png = len([x for x in zf.namelist() if 'puppet' in x and x.endswith('.png')]); good(len(rc) == 10 and len(json.dumps(rc)) < 12000 and 'data:' not in json.dumps(rc) and n_png == 148, f'trong ZIP chỉ thêm số ({len(json.dumps(rc))} byte cho 10 góc), {n_png} mảnh = {n_png} ảnh, không nhân đôi')
    zid = await ev("saveNow().then(()=>curProjId)"); await ev("void projectsDialog()"); await pg.click(f'.prow[data-id="{zid}"] [data-pa=dup]'); cid = None
    for _ in range(80):
        cid = await ev("projIndex().then(L=>(L.find(p=>p.name.endsWith('(bản sao)'))||{}).id||null)")
        if cid: break
        await pg.wait_for_timeout(100)
    await pg.wait_for_timeout(300); await pg.click(f'.prow[data-id="{cid}"] [data-pa=open]'); await pg.wait_for_function("id=>curProjId===id&&!document.querySelector('.ov')", arg=cid); good(await ev(FULL) == d0, 'nhân bản dự án: đủ hiệu chuẩn')
    await api('resetCalibration', A); await ev("saveNow()"); await ev("id=>openProject(id)", zid); await pg.wait_for_timeout(400); good(await ev(FULL) == d0, 'sửa dự án bản sao không đụng bản gốc')

    # ---- 🧍 Kho cả 5 góc, thêm lại = nhân vật độc lập
    await ev("i=>{ppSel=i; void charLibSave();}", a0); await pg.wait_for_selector('#vwLibName'); await pg.click('.ov:last-child .btns .primary'); await pg.wait_for_function("charLib().then(L=>L.length===1)"); await pg.wait_for_timeout(400); await shut()
    new, c0 = await add("async()=>charLibAdd((await charLib())[0].id)"); d = far(sk, await ev(SK, c0)); good(len(new) == 5 and d < 0.01 and await ev(OWN, c0), f'Kho: 5 góc, hiệu chuẩn chỉ trỏ vào mảnh mới, bộ xương chuẩn hoá lệch {d:.1e} px')
    C = await ev("i=>ppPart(i).vw.g", c0); s1 = await ev("g=>JSON.stringify(vwAll().find(x=>x[0].vw.g===g).map(r=>[r.id,r.rc]))", A); r = await api('applyCalibration', C, {'views': {'0': {'scale': 3, 'offset': {'x': 9}}}}); r2 = await api('setReferenceView', C, 90); good(C != A and r['ok'] and r2['ok'] and s1 == await ev("g=>JSON.stringify(vwAll().find(x=>x[0].vw.g===g).map(r=>[r.id,r.rc]))", A), 'hiệu chuẩn bản nhân: nhân vật gốc không đổi')
    # ---- .fschar.png và ZIP nhiều nhân vật từ Kho
    new, c1 = await add("async()=>{const e=(await charLib())[0], j=await fscRead(await fscPackRec(e,await charRecOf(e.id))), u=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0)); await charAddRec({...j,parts:j.parts.map(q=>({...q,png:u(q.png),alts:[]}))});}"); good(len(new) == 5 and far(sk, await ev(SK, c1)) < 0.01 and await ev(OWN, c1), '.fschar.png gửi → nhận: đủ hiệu chuẩn 5 góc')
    n = await ev("async()=>{const e=(await charLib())[0], rec=await charRecOf(e.id), two=await Promise.all([0,1].map(i=>fscPackRec({...e,name:'Bản '+i,t:1000+i},rec))), z=new Uint8Array(await makeZip(two.map((d,i)=>({name:`b${i}.fschar.png`,data:d}))).arrayBuffer()); await fscReceiveZip(z); return (await charLib()).length;}"); await shut(); good(n == 3, 'ZIP 2 file .fschar.png: cả hai vào Kho')
    new, c2 = await add("async()=>charLibAdd((await charLib()).find(e=>/Bản 1/.test(e.name)).id)"); good(len(new) == 5 and far(sk, await ev(SK, c2)) < 0.01 and await ev(OWN, c2), 'thêm nhân vật từ ZIP đó: đủ hiệu chuẩn')
    one = await ev("async i=>{const j=await fscRead((await fscPack(ppPart(i),'Một góc')).u8); return j.parts.filter(p=>p.rc).length}", a0); good(one == 1, '📤 Gửi 1 góc: mang theo hiệu chuẩn của góc đó')
    # ---- khung cỡ khác
    await ev(f"createProject({H},{W},'khung khac')"); await pg.wait_for_function(f"W==={H}"); _, c3 = await add("async()=>charLibAdd((await charLib()).find(e=>!/Bản/.test(e.name)).id)"); good(far(sk, await ev(SK, c3)) < 0.01 and await ev(OWN, c3), 'thêm vào dự án khung khác cỡ: số đo chuẩn hoá y nguyên')
    await ev("id=>openProject(id)", zid); await pg.wait_for_function("id=>curProjId===id", arg=zid); await pg.wait_for_timeout(500); good(json.loads(await ev(FULL))[0][0] == json.loads(d0)[0][0], 'mở lại dự án gốc: còn nguyên')

    # ---- 📋 hồ sơ, 🦴 Xưởng
    r = await ev("""async i=>{const was=JSON.stringify(rcOf(ppPart(i))); await charLibStore(lyrParts(i),'Hồ sơ'); const e=(await charLib()).find(x=>x.name==='Hồ sơ'), rec=await idbGet('char:'+e.id), root=rec.parts.find(p=>!p.parent), own=new Set(rec.parts.map(p=>p.id)); await cmApplyRec(i,rec,null); return [was===JSON.stringify(rcOf(ppPart(i))),Object.values(root.rc.marks).every(b=>own.has(b.partId))]}""", a0); await settle(); good(r == [True, True] and await ev(OWN, a0), '📋 cập nhật theo hồ sơ: hiệu chuẩn giữ nguyên, bản lưu tự đủ mảnh')
    # (đầu mút bàn tay / bàn chân do Xưởng tự đo lại từ hình như trước giờ, nên chỉ so các khớp)
    pre = await ev("i=>rcSkeleton(ppPart(i)).joints", a0); top = (await api('getCalibration', A, 0))['normalized']
    await ev("async i=>{await rsOpen(i); rsPush(); for(const p of RS.pcs){p.x+=30; p.y-=20;} rsChanged(); await rsFinish();}", a0); await pg.wait_for_timeout(500); await shut(); post = await ev("i=>rcSkeleton(ppPart(i)).joints", a0); t2 = (await api('getCalibration', A, 0))['normalized']; d = max(math.hypot(post[j]['x'] - pre[j]['x'], post[j]['y'] - pre[j]['y']) for j in pre if not j.startswith(('hand', 'foot'))); good(d < 0.05 and abs(t2['height'] - top['height']) < 0.05, f'🦴 Xưởng dời cả người: vẫn đứng đúng chỗ trong hệ nhân vật (lệch {d:.3f} px)')

    # ---- đổi nhóm góc: gỡ, thay, xoá góc chuẩn
    ks = lambda: ev("g=>Object.fromEntries((vwAll().find(x=>x[0].vw.g===g)||[]).map(r=>[vwAngleOf(r.vw.k),rcOf(r).s]))", A); hs = lambda: ev("g=>{const G=vwAll().find(x=>x[0].vw.g===g); return [vwAngleOf(rcRefRoot(G).vw.k),rcRef(G).height,G.filter(r=>r.rc&&r.rc.ref).length];}", A)
    await settle(); k0, h0 = await ks(), await hs(); a45, a90 = await ev("[R25.a.root[45],R25.a.root[90]]"); await ev("i=>vwUnlink(i)", a45); k1, h1 = await ks(), await hs(); good('45' not in k1 and all(k1[a] == k0[a] for a in k1) and h1[0] != 45 and abs(h1[1] - h0[1]) < 1e-6 and h1[2] == 1, 'gỡ góc chuẩn: góc khác nhận vai trò, cỡ và chiều cao chung không đổi'); await ev("undo()"); await pg.wait_for_timeout(300); good(await ks() == k0 and await hs() == h0, 'hoàn tác')
    b90 = await ev("R25.b.root[90]"); await ev("i=>vwUnlink(i)", b90); await ev("([o,n])=>vwReplace(o,n)", [a90, b90]); q = await ev("i=>[ppPart(i).vw.g,rcDone(rcOf(ppPart(i)))]", b90); k1 = await ks(); good(q == [A, False] and all(k1[a] == k0[a] for a in k1 if a != '90'), 'thay góc 90° bằng hình khác: góc mới chờ căn lại, góc khác giữ nguyên'); r = await api('applyCalibration', A, {'angles': [90]}); good(r['changedAngles'] == [90], 'căn riêng góc vừa thay')
    for _ in range(3): await ev("undo()"); await pg.wait_for_timeout(300)
    good(await ks() == k0, 'hoàn tác về đủ 5 góc cũ')
    await ev("i=>{const ids=new Set(lyrParts(i).map(p=>p.id)); return ppSnapStep(()=>{vwFillGap([i]); S.pp.parts=S.pp.parts.filter(p=>!ids.has(p.id)); ppDropIds(ids);});}", a45); k1, h1 = await ks(), await hs(); good('45' not in k1 and all(k1[a] == k0[a] for a in k1) and abs(h1[1] - h0[1]) < 1e-6 and h1[2] == 1 and (await api('getCalibrationReport', A))['ok'], 'xoá hẳn layer góc chuẩn: các góc còn lại không đổi cỡ'); await ev("undo()"); await pg.wait_for_timeout(300); good(await ks() == k0, 'hoàn tác lấy lại góc đã xoá')
    await ev("i=>ppSnapStep(()=>{const h=R25.part(i,'Tóc').id, r=ppPart(i); r.rc={...r.rc,marks:{...r.rc.marks,skullTop:{partId:h,x:1,y:1}}}; S.pp.parts=S.pp.parts.filter(p=>p.id!==h);})", a90); r = await api('applyCalibration', A, {'angles': [90]}); good(r['ok'], 'xoá mảnh đang giữ mốc: góc đó vẫn ghi được, mốc cũ tự bỏ')

    # ---- dự án cũ và dữ liệu hỏng
    def rezip(name, edit):
        out = path.replace('.zip', name); zo = zipfile.ZipFile(out, 'w')
        for x in zf.namelist():
            data = zf.read(x)
            if x == 'timing.json': t = json.loads(data); [edit(p) for p in t['puppet']['parts']]; data = json.dumps(t).encode()
            zo.writestr(x, data)
        zo.close(); return out
    good(await imp(rezip('_cu.zip', lambda p: p.pop('rc', None))) and await ev("R25.pics()") == pics and not any(v['calibrated'] for c in (await api('listCharacters'))['characters'] for v in c['views']), 'ZIP cũ không có hiệu chuẩn: mở được, hình không đổi'); r = await api('applyCalibration', A); good(r['ok'] and r['changedAngles'] == ANG, 'dự án cũ: hiệu chuẩn được ngay')
    def broke(p):
        if p.get('rc'): p['rc'] = {'s': 'x', 'o': {'x': None}, 'd': 5, 'marks': {'skullTop': {'partId': '__proto__', 'x': 1, 'y': 1}, 'evil': 3}, 'feet': {'L': 'constructor'}, 'grip': [], 'dir': {'elbowL': 'a'}, 'ref': 1, 'h': -4}
    good(await imp(rezip('_hong.zip', broke)) and await ev("R25.pics()") == pics, 'ZIP có hiệu chuẩn hỏng: vẫn mở, hình không đổi'); r = [await api(k, *a) for k, a in (('listCharacters', ()), ('getCalibration', (A, 0)), ('previewCalibration', (A,)), ('getCalibrationReport', (A,)), ('previewTurntable', (A,)), ('applyCalibration', (A,)))]; good(all(q['ok'] for q in r) and not r[1]['calibrated'] and r[5]['changedAngles'] == ANG, 'dữ liệu hỏng: coi như chưa hiệu chuẩn, căn lại được')
    good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b, 1280, 720, '16x9'), run(b, 720, 1280, '9x16')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()
