import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, json, re, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9652'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# R16 · window.FrameStudioStageFX (docs/hieu-ung-san-khau-api.md): lỗi rõ và không đổi gì, tuỳ chọn nhớ theo máy + có tác dụng thật khi vẽ,
# sự kiện đúng frame / đúng người, đo có giới hạn frame, đoạn ví dụ trong docs chạy được. Sân khấu mẫu lấy từ test_vl_b5.
SETUP = re.search(r'SETUP = r"""(.*?)"""', open(os.path.join(HERE, 'test_vl_b5.py'), encoding='utf-8').read(), re.S).group(1)
EXAMPLE = re.search(r'## Ví dụ\n```js\n(.*?)```', open(os.path.join(ROOT, 'docs', 'hieu-ung-san-khau-api.md'), encoding='utf-8').read(), re.S).group(1)
errs = []
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: errs.append(m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = await b.new_page(viewport={'width': 1280, 'height': 800}); pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def api(fn, *a): return await ev("async ([fn, a]) => FrameStudioStageFX[fn](...a)", [fn, list(a)])
        code = lambda r: None if r['ok'] else r['error']['code']
        await pg.goto('http://localhost:9652/index.html'); await pg.wait_for_function("typeof FrameStudioStageFX !== 'undefined'"); await pg.wait_for_timeout(600)
        ok(code(await api('setOptions', {'lite': True})) == 'BUSY', 'đang mở hộp thoại: BUSY')
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        T = await ev(SETUP + "([1280, 720])"); B = T['B']
        # B bay ở frame 2, chạm sàn ở frame 3; A phóng chưởng trúng B
        await ev("(async () => { ppQ(S.frames[1], _T.B).gh = (bfRy(bfHy()) - bfHy()) * 0.35; S.frames[1].ver++; histFlush(); })()")
        F = await ev("S.frames.map(f => f.id)")
        h, s = await api('help'), await api('getSchema')
        ok(h['ok'] and {f['name'] for f in h['functions']} | {'version'} == set(await ev("Object.keys(FrameStudioStageFX)")), 'help liệt kê đủ hàm')
        ok(s['ok'] and set(s['options']) == {'enabled', 'lite', 'noFlash'} and set(s['events']) == {'land', 'break', 'hit', 'block'}, 'schema')
        # --- lỗi rõ, không đổi gì ---
        o0 = (await api('getOptions'))['options']; ok(o0 == {'enabled': True, 'lite': False, 'noFlash': False}, f'mặc định {o0}')
        keep = await ev("JSON.stringify([SX, Object.keys(SX)])")
        for bad in [{'enabled': 'yes'}, {'lite': True, 'foo': True}, {'toString': True}, {'lite': 1}, {}, [], None, 'x']:
            r = await api('setOptions', bad); ok(code(r) == 'INVALID_ARGUMENT' and r['error']['message'], f'từ chối {json.dumps(bad)}')
        ok(await ev("(async () => (await FrameStudioStageFX.setOptions({ lite: () => 1 })).error.code)()") == 'INVALID_ARGUMENT', 'từ chối hàm')
        for a, c in [({'rounds': 9}, 'OUT_OF_RANGE'), ({'maxFrames': 0}, 'OUT_OF_RANGE'), ({'rounds': 1.5}, 'INVALID_ARGUMENT'), ({'x': 1}, 'INVALID_ARGUMENT')]: ok(code(await api('measure', a)) == c, f'measure {a}: {c}')
        ok(code(await api('getEvents', {'fromFrameId': 'x'})) == 'FRAME_NOT_FOUND', 'frame lạ'); ok(code(await api('getEvents', {'fromFrameId': F[2], 'toFrameId': F[0]})) == 'INVALID_ARGUMENT', 'đoạn ngược')
        ok(await ev("JSON.stringify([SX, Object.keys(SX)])") == keep, 'lệnh lỗi không đổi tuỳ chọn')
        # --- sự kiện ---
        e = (await api('getEvents'))['events']; print(e)
        ok(len(e) == 1 and e[0]['kind'] == 'land' and e[0]['characterId'] == B and e[0]['layerId'] == B and e[0]['frameId'] == F[2] and e[0]['frameIndex'] == 2 and e[0]['timeMs'] == 2000 and 0 < e[0]['strength'] <= 1, 'B tiếp đất ở frame 3')
        ok((await api('getEvents', {'toFrameId': F[1]}))['events'] == [] and len((await api('getEvents', {'fromFrameId': F[2]}))['events']) == 1, 'lọc theo đoạn frame')
        z = {'id': 'zc1', 'at': F[0], 'ms': 400, 'ch': 0.4, 'side': 'R', 'tg': None, 'dir': 1, 'sp': 1500, 'r': 38, 'col': '#7fd8ff', 're': {B: 'dodge'}, 'pierce': False, 'v': 0.8, 'seed': 3}
        await ev("async z => { await zcSet(_T.A, z); histFlush(); }", z); e = (await api('getEvents'))['events']; br = [q for q in e if q['kind'] == 'break']
        ok(len(br) == 1 and br[0]['characterId'] is None and br[0]['layerId'] == T['T'] and [q['timeMs'] for q in e] == sorted(q['timeMs'] for q in e), f'trúc gãy, xếp theo thời gian: {[q["kind"] for q in e]}')
        await ev("async z => { await zcSet(_T.A, z); histFlush(); }", {**z, 're': {B: 'hit'}}); hit = [q for q in (await api('getEvents'))['events'] if q['kind'] == 'hit']; ok(len(hit) == 1 and hit[0]['characterId'] == B, 'trúng chưởng')
        # --- tuỳ chọn có tác dụng khi vẽ, nhớ theo máy, không thành bước hoàn tác ---
        n = "(() => { const c = makeCanvas(W, H).getContext('2d'); return sxDraw(c, 'back', 2.1) + sxDraw(c, 'front', 2.1); })()"; u = await ev("undoStack.length"); full = await ev(n)
        r = await api('setOptions', {'lite': True}); lite = await ev(n); ok(r['ok'] and r['changed'] and r['options'] == {'enabled': True, 'lite': True, 'noFlash': False} and 0 < lite < full, f'nhẹ: {full} → {lite} hạt')
        v = await ev("S.frames[0].ver"); r = await api('setOptions', {'lite': True}); ok(r['ok'] and not r['changed'] and await ev("S.frames[0].ver") == v, 'đặt lại y cũ: không vẽ lại')
        await api('setOptions', {'enabled': False, 'noFlash': True}); ok(await ev(n) == 0 and await ev("JSON.parse(localStorage.getItem('fs-sx'))") == {'on': 0, 'lite': 1, 'nf': 1}, 'tắt: không hạt, nhớ theo máy')
        # --- đo: có giới hạn frame, trả lại tuỳ chọn ---
        m = await api('measure', {'rounds': 2, 'maxFrames': 2}); ok(m['ok'] and m['sampledFrames'] == 2 and m['totalFrames'] == 3 and m['draws'] == 8 and (await api('getOptions'))['options']['enabled'] is False, f'đo {m}')
        await pg.wait_for_timeout(600); ok(await ev("undoStack.length") == u, 'không thêm bước hoàn tác')
        await api('setOptions', {'enabled': True, 'lite': False, 'noFlash': False})
        x = await ev("async () => {" + EXAMPLE + "}"); ok(x['set']['ok'] and x['cost']['ok'] and x['events'], 'đoạn ví dụ trong docs chạy được')
        await b.close()
    print('ERR', errs)
asyncio.run(main())
