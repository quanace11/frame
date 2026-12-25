import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9940'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R3] window.FrameStudio3D: tài liệu tự mô tả, kiểm tra đầu vào, sai 1 chỗ thì không ghi gì, bản sao, lệnh gửi cùng lúc xếp hàng, BUSY.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true")
# liên kết khớp R2 cho mọi góc, như người dùng nhận đề xuất
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur]);})()"
async def run(b):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    async def api(fn, *a): return await ev("async([fn,a])=>JSON.parse(JSON.stringify(await FrameStudio3D[fn](...a)))", [fn, list(a)])
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:9940/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ'); r = await api('listCharacters'); ok(r['ok'] and r['characters'] == [], 'dự án trống: danh sách rỗng')
    await ev("createProject(1280,720,'R3 api')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev(SEED); await ev(MAP); await pg.wait_for_timeout(450)
    A, B, F = await ev("[T.A,T.B,S.frames.map(f=>f.id)]"); h = await api('help'); s = await api('getSchema')
    ok({q['name'] for q in h['functions']} == set(await ev("Object.keys(FrameStudio3D).filter(k=>typeof FrameStudio3D[k]==='function')")), 'help() kể đủ mọi hàm'); ok(len(s['dofs']) == 27 and {d['id'] for d in s['dofs'] if d['side'] == 'L'} == {d['id'][:-1] + 'L' for d in s['dofs'] if d['side'] == 'R'} and all(set(p['pose']) <= {d['id'] for d in s['dofs']} for p in s['poses']), 'getSchema: 27 góc khớp, trái / phải đủ cặp, dáng mẫu chỉ dùng tên có thật')
    for p in s['poses']: r = await api('preview', A, F[0], {'yaw': 90, 'pose': p['pose']}); ok(r['ok'] and r['view']['angle'] == 90 and all(j['drawn'] is None or abs(j['drawn']['x']) < 5000 for j in r['joints']), f'dáng mẫu {p["id"]} nằm trong giới hạn')
    s0 = await ev(STATE); K = {'frameId': F[0], 'yaw': 10}
    bad = [('INVALID_ARGUMENT', 'setKeys', A, []), ('INVALID_ARGUMENT', 'setKeys', A, 'x'), ('GROUP_NOT_FOUND', 'setKeys', 'zz', [K]), ('GROUP_NOT_FOUND', 'getPose', {'a': 1}), ('FRAME_NOT_FOUND', 'setKeys', A, [K, {'frameId': 'no', 'yaw': 1}]), ('FRAME_NOT_FOUND', 'setKeys', A, [{'yaw': 1}]), ('INVALID_ARGUMENT', 'setKeys', A, [K, K]), ('INVALID_ARGUMENT', 'setKeys', A, [{**K, 'code': 'alert(1)'}]),
           ('INVALID_ARGUMENT', 'setKeys', A, [K, {'frameId': F[1], 'yaw': '90'}]), ('INVALID_ARGUMENT', 'setKeys', A, [{'frameId': F[1], 'yaw': None}]), ('UNKNOWN_DOF', 'setKeys', A, [K, {'frameId': F[1], 'pose': {'tail': 1}}]), ('UNKNOWN_DOF', 'setKeys', A, [{'frameId': F[1], 'pose': {'constructor': 1}}]), ('OUT_OF_RANGE', 'setKeys', A, [K, {'frameId': F[1], 'pose': {'elbowL': 200}}]), ('OUT_OF_RANGE', 'setKeys', A, [{**K, 'size': 0}]), ('INVALID_ARGUMENT', 'setKeys', A, [{**K, 'ease': 'bounce'}]), ('INVALID_ARGUMENT', 'setKeys', A, [K], {'force': True}),
           ('KEY_NOT_FOUND', 'removeKeys', A, [F[0]]), ('UNKNOWN_BONE', 'setSkeleton', A, {'tail': .1}), ('OUT_OF_RANGE', 'setSkeleton', A, {'shin': 3}), ('OUT_OF_RANGE', 'spin', A, F[0], {'frames': 0}), ('INVALID_ARGUMENT', 'walk', A, F[0], {'steps': 2.5}), ('INVALID_ARGUMENT', 'solveIK', A, {'limb': 'tail', 'target': {'right': 0, 'up': 0, 'forward': 0}}), ('INVALID_ARGUMENT', 'solveIK', A, {'limb': 'wristL', 'target': {'right': 0}}), ('OUT_OF_RANGE', 'previewImage', A, F[0], {}, {'width': 99999})]
    for code, fn, *a in bad: r = await api(fn, *a); ok(not r['ok'] and r['error']['code'] == code and r['error']['message'], f'{fn} sai đầu vào → {code}' + ('' if not r['ok'] and r['error']['code'] == code else f' {r}'))
    r = await ev("(async()=>[await FrameStudio3D.setKeys(T.A,[{frameId:S.frames[0].id,yaw:NaN}]),await FrameStudio3D.setKeys(T.A,[{frameId:S.frames[0].id,yaw:Infinity}]),await FrameStudio3D.setKeys(T.A,[{frameId:S.frames[0].id,pose:()=>1}])].map(q=>q.error.code))()"); ok(r == ['INVALID_ARGUMENT'] * 3, 'NaN, Infinity, hàm: từ chối'); ok(await ev(STATE) == s0, 'mọi lệnh sai: dự án và lịch sử y nguyên')
    # đầu vào chép ngay lúc gọi; lệnh gửi cùng lúc chạy lần lượt; kết quả là bản sao
    r = await ev("(async()=>{const id=T.A,f=S.frames.map(f=>f.id),k=[{frameId:f[0],yaw:10,end:true}]; const u=undoStack.length, a=FrameStudio3D.setKeys(id,k); k[0].yaw=99; const b=FrameStudio3D.setKeys(id,[{frameId:f[2],yaw:90,end:true}]), c=FrameStudio3D.spin(id,f[3],{frames:4}); const R=await Promise.all([a,b,c]); const p=FrameStudio3D.getPose(id,f[0]); p.key.pose.lean=50; p.key.yaw=1; return [R.map(q=>q.ok),undoStack.length-u,FrameStudio3D.getPose(id,f[0]).key.yaw,S.frames.length];})()"); ok(r == [[True] * 3, 3, 10, 10], f'3 lệnh cùng lúc: 3 bước hoàn tác, đầu vào và kết quả là bản sao {r}')
    r = await api('previewImage', A, F[0], {'yaw': 90}, {'width': 320}); ok(r['ok'] and r['dataUrl'].startswith('data:image/png') and (r['width'], r['height']) == (320, 180) and r['view']['angle'] == 90, 'ảnh xem trước PNG')
    await ev("void r3Dialog(T.a0)"); await pg.wait_for_selector('.r3Dlg'); r = [(await api('setKeys', A, [K]))['error']['code'], (await ev("FrameStudioRig.removeJoint(T.A,0,'head')"))['error']['code'], (await api('getPose', A, F[0]))['ok']]; ok(r == ['BUSY', 'BUSY', True], 'bảng đang mở: ghi báo BUSY, đọc vẫn được'); await pg.click('.r3Dlg .btns >> text=Đóng'); await pg.wait_for_selector('.r3Dlg', state='detached')
    await ev("(()=>{const f=S.frames[1]; for(const r of vwAll()[0]) f.lip={...(f.lip||{}),off:{...((f.lip||{}).off||{}),[r.id]:1}};})()"); r = await api('setKeys', A, [{'frameId': F[1], 'yaw': 0}]); ok(r['error']['code'] == 'NOT_VISIBLE', 'nhân vật đang ẩn: báo NOT_VISIBLE'); ok(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b)); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()
