import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, atexit, hashlib, http.client, json, shutil, subprocess, tempfile, threading, time
from pathlib import Path
from playwright.async_api import async_playwright
# 🏠 Kho trên máy, bước 1 (tools/kho/server.py + project/store.js): tải bản Frame, đọc / ghi có số bản, 2 Chrome cùng một kho.
# Test này cũng chạy trên Windows (Action Tests, nhóm kho-windows).
PORT = 9632   # cổng máy chủ kho
SITE_PORT = 9633   # "GitHub Pages" giả
sys.stdout.reconfigure(encoding='utf-8')
TMP = Path(tempfile.mkdtemp(prefix='kho-')); SITE = TMP / 'site'; KHO = TMP / 'FrameKho'
shutil.copytree(DIST, SITE)
site = subprocess.Popen([sys.executable, '-m', 'http.server', str(SITE_PORT), '--bind', '127.0.0.1'], cwd=SITE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
ENV = {**os.environ, 'FRAME_KHO': str(KHO), 'FRAME_KHO_PORT': str(PORT), 'FRAME_KHO_SITE': f'http://127.0.0.1:{SITE_PORT}', 'NO_PROXY': '127.0.0.1', 'no_proxy': '127.0.0.1'}
SERVER = [sys.executable, os.path.join(ROOT, 'tools', 'kho', 'server.py'), '--no-open']
LOCAL = f'http://127.0.0.1:{PORT}'
procs = [site]
def start():
    p = subprocess.Popen(SERVER, env=ENV, stdout=open('kho_server.log', 'ab'), stderr=subprocess.STDOUT); procs.append(p); return p
def stop(p): p.kill(); p.wait()
def cleanup():
    for p in procs: p.kill()
    for p in procs: p.wait()
    shutil.rmtree(TMP, ignore_errors=True)
atexit.register(cleanup)
def call(method, path, body=None, **head):
    c = http.client.HTTPConnection('127.0.0.1', PORT, timeout=60); h = {'Origin': LOCAL, **{k.replace('_', '-'): v for k, v in head.items()}}
    if h['Origin'] is None: del h['Origin']
    try: c.request(method, path, body, {k: v for k, v in h.items()}); r = c.getresponse(); return r.status, r.read(), r.headers
    finally: c.close()
def wait_up():
    for _ in range(240):
        try:
            if call('GET', '/kho/trang-thai')[0] == 200: return True
        except OSError: pass
        time.sleep(0.25)
    return False
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
sha = lambda b: hashlib.sha256(b).hexdigest()

def server_part():
    s, b, _ = call('GET', '/kho/trang-thai'); I = json.loads(b); ver = json.loads((SITE / 'ban-dung.json').read_text('utf-8'))['version']
    ok('tải đúng bản Frame và mở được', I['app'] == ver and call('GET', '/')[0] == 200 and sha(call('GET', '/')[1]) == sha((SITE / 'index.html').read_bytes()))
    ok('kiểu tệp đúng', call('GET', '/sw.js')[2]['Content-Type'] == 'text/javascript' and call('GET', '/ort-wasm-simd-threaded.wasm')[2]['Content-Type'] == 'application/wasm')
    sys.path.insert(0, str(Path(ROOT) / 'tools' / 'kho')); os.environ['FRAME_KHO'] = str(TMP / 'giong-thu'); import server as sv
    g = TMP / 'giong-thu' / 'giong'; g.mkdir(parents=True); v0 = sv.voice_name(); (g / 'giong.txt').write_text('\ufeffTrúc Ly\n', 'utf-8'); v1 = sv.voice_name(); (g / 'ref.wav').write_bytes(b'x')
    ok('giọng: không có tệp / giọng có sẵn / ref.wav được ưu tiên', [v0, v1, sv.voice_name(), sv.voice_ref()] == ['', 'Trúc Ly', '', g / 'ref.wav'])
    ok('thiếu giọng NH12: kho vẫn chạy, giọng báo 503', I['voice'] is False and call('POST', '/nh12', b'{"text":"a"}', Content_Type='application/json')[0] == 503)
    # số bản
    D = '/kho/tep/phim/phim-a/tap-1.json'
    s1, b1, _ = call('PUT', D, b'{"a":1}', If_None_Match='*'); r1 = json.loads(b1)['rev']
    ok('tệp mới', s1 == 200 and call('GET', D)[1] == b'{"a":1}' and call('GET', D)[2]['ETag'] == f'"{r1}"')
    ok('ghi mà không nói đang sửa bản nào thì bị từ chối', call('PUT', D, b'x')[0] == 428)
    s2, b2, _ = call('PUT', D, b'{"a":2}', If_Match=f'"{r1}"'); ok('ghi đúng bản', s2 == 200)
    s3, b3, _ = call('PUT', D, b'{"b":2}', If_Match=f'"{r1}"'); ok('bản cũ không đè được bản mới', s3 == 412 and json.loads(b3)['rev'] == json.loads(b2)['rev'] and call('GET', D)[1] == b'{"a":2}')
    ok('"tệp mới" không đè tệp đã có', call('PUT', D, b'{}', If_None_Match='*')[0] == 412)
    # 12 cửa sổ cùng thêm 1 mục vào một danh sách: không mất mục nào
    L = '/kho/tep/chung/danh-sach.json'; call('PUT', L, b'[]', If_None_Match='*')
    def add(n):
        while True:
            _, b, h = call('GET', L)
            if call('PUT', L, json.dumps(json.loads(b) + [n]).encode(), If_Match=h['ETag'])[0] == 200: return
    T = [threading.Thread(target=add, args=(n,)) for n in range(12)]; [t.start() for t in T]; [t.join() for t in T]
    ok('12 nơi ghi cùng lúc giữ đủ 12 mục', sorted(json.loads(call('GET', L)[1])) == list(range(12)))
    ds = json.loads(call('GET', '/kho/ds/phim/phim-a')[1])['items']; ok('liệt kê thư mục', [x['name'] for x in ds] == ['tap-1.json'] and json.loads(call('GET', '/kho/ds/phim')[1])['items'] == [{'name': 'phim-a', 'dir': True}])
    # dữ liệu nặng
    big = os.urandom(5 << 20); B = '/kho/b/' + sha(big)
    ok('dữ liệu nặng: ghi, đọc lại y hệt, ghi lại lần 2 vẫn 1 tệp', call('PUT', B, big)[0] == 200 and call('PUT', B, big)[0] == 200 and call('GET', B)[1] == big and len(list((KHO / 'b').rglob('*'))) == 2)
    ok('sai mã nội dung thì không nhận', call('PUT', '/kho/b/' + '0' * 64, b'abc')[0] == 400 and call('GET', '/kho/b/' + '0' * 64)[0] == 404)
    # chặn
    bad = ['/kho/tep/../kho.json', '/kho/tep/phim/../../x.json', '/kho/tep/phim/%2e%2e/%2e%2e/x', '/kho/tep/phim/a%5cb', '/kho/tep/phim/c:x', '/kho/tep/phim/con.json', '/kho/tep/phim/A.json', '/kho/tep/phim/a.', '/kho/tep/ung-dung/ban.json', '/kho/tep/phim']
    ok('đường dẫn lạ bị từ chối', all(call('PUT', p, b'x', If_None_Match='*')[0] == 400 for p in bad) and call('GET', '/../kho.json')[0] == 404)
    ok('trang web khác không đọc, không ghi được', call('GET', D, Origin='https://quanace11.github.io')[0] == 403 and call('GET', D, Origin=None, Sec_Fetch_Site='cross-site')[0] == 403 and call('PUT', D, b'x', Origin='https://evil.example', If_None_Match='*')[0] == 403
       and call('PUT', D, b'x', Origin=None, If_None_Match='*')[0] == 403 and call('GET', D, Host='evil.example')[0] == 403 and call('OPTIONS', D, Origin='https://quanace11.github.io')[0] == 403)
    ok('không còn tệp tạm', not list(KHO.rglob('.tam-*')))
    r = subprocess.run(SERVER, env=ENV, capture_output=True, timeout=60); ok('mở lần 2: không chạy thêm máy chủ', r.returncode == 0 and 'mở sẵn' in r.stdout.decode('utf-8'))
    return D

async def try_dialog(pg):
    await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove()); menuRun('khomay')")
    await pg.wait_for_function("document.querySelector('#khoLast') && document.querySelector('#khoLast').textContent && !document.querySelector('#khoTry').disabled")
    return await pg.evaluate("document.querySelector('#khoLast').textContent")
async def press(pg):
    await pg.click('#khoTry'); await pg.wait_for_function("!document.querySelector('#khoTry').disabled"); return await pg.evaluate("document.querySelector('#khoLast').textContent")

async def main():
    srv = start(); ok('máy chủ chạy', wait_up()); D = server_part()
    async with async_playwright() as p:
        errs = []; A, B = [await p.chromium.launch_persistent_context(str(TMP / f'chrome-{k}'), executable_path=CHROME, args=['--no-sandbox'], viewport={'width': 1366, 'height': 1024}) for k in 'ab']
        pages = []
        for c in (A, B):
            pg = await c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); await pg.goto(LOCAL); await pg.wait_for_function('navigator.serviceWorker.controller')   # máy chậm: tải lại trước khi service worker chạy thì trang không bao giờ có nó
            await pg.reload(); await pg.wait_for_function('navigator.serviceWorker.controller'); await pg.wait_for_timeout(800); pages.append(pg)   # có service worker: kho không được lấy từ cache
        a, b = pages
        ok('2 hồ sơ Chrome: lúc đầu chưa ghi thử', 'Chưa ghi' in await try_dialog(a) and 'Chưa ghi' in await try_dialog(b))
        ok('Chrome A ghi thử', 'Đã ghi. Lần 1,' in await press(a))
        ok('Chrome B đang giữ bản cũ: không đè, đọc lại', 'Chrome khác đã ghi trước' in (t := await press(b)) and 'Lần 1,' in t)
        ok('Chrome B ghi tiếp, Chrome A mở lại thấy ngay', 'Đã ghi. Lần 2,' in await press(b) and (await try_dialog(a)).startswith('Lần 2,'))
        ok('hiện đúng thư mục kho', await a.evaluate("document.querySelector('#khoDir').textContent") == str(KHO))
        await a.screenshot(path='kho_dialog.png')
        # tắt máy chủ: app nói rõ, không giả vờ đã ghi
        stop(srv); ok('tắt máy chủ: báo không nối được', 'Không nối được kho' in await press(a))
        # bản mới hỏng giữa chừng → giữ bản cũ; mất mạng → vẫn mở; bản đúng → đổi
        man = json.loads((SITE / 'ban-dung.json').read_text('utf-8')); old = man['version']
        new = (SITE / 'index.html').read_bytes() + b'<!-- moi -->'; man['version'] = '2999.01.01-0000'; man['files']['index.html'] = sha(new); (SITE / 'ban-dung.json').write_text(json.dumps(man), 'utf-8')
        app = lambda: json.loads(call('GET', '/kho/trang-thai')[1])['app']
        srv = start(); ok('bản tải sai mã: giữ bản đang có', wait_up() and app() == old and call('GET', '/')[0] == 200); stop(srv)
        stop(site); srv = start(); ok('mất mạng: vẫn mở bản đang có, dữ liệu còn', wait_up() and app() == old and call('GET', D)[1] == b'{"a":2}'); stop(srv)
        (SITE / 'index.html').write_bytes(new); procs.append(subprocess.Popen([sys.executable, '-m', 'http.server', str(SITE_PORT), '--bind', '127.0.0.1'], cwd=SITE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)); time.sleep(1.5)
        srv = start(); ok('có bản mới đúng: đổi sang bản mới, giữ bản cũ để dự phòng', wait_up() and app() == '2999.01.01-0000' and call('GET', '/')[1] == new and sorted(x.name for x in (KHO / 'ung-dung').iterdir()) == sorted([old, '2999.01.01-0000', 'ban.json']))
        ok('nối lại được sau khi mở lại máy chủ', 'Đã ghi. Lần 3,' in await press(a))
        # Windows: chạy đúng gói người dùng tải về, thư mục có dấu cách
        if os.name == 'nt':
            stop(srv); shutil.unpack_archive(SITE / 'frame-kho.zip', TMP / 'Goi moi')
            srv = subprocess.Popen(['cmd', '/c', 'Mo-Frame.cmd', '--no-open'], cwd=TMP / 'Goi moi' / 'Mo-Frame', env=ENV, stdin=subprocess.DEVNULL, stdout=open('kho_cmd.log', 'wb'), stderr=subprocess.STDOUT)
            ok('Mo-Frame.cmd từ gói ZIP chạy được', wait_up() and call('GET', D)[1] == b'{"a":2}' and 'Lần 4,' in await press(a)); subprocess.run(['taskkill', '/F', '/T', '/PID', str(srv.pid)], capture_output=True)
        # trang thường (không phải máy chủ kho): hướng dẫn cài
        c = await A.new_page(); c.on('pageerror', lambda e: errs.append(str(e))); await c.goto(f'http://localhost:{SITE_PORT}/index.html'); await c.wait_for_timeout(1000)
        await c.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove()); menuRun('khomay')"); await c.wait_for_selector('.dlg a[download]')
        async with c.expect_download() as d: await c.click('.dlg a[download]')
        ok('địa chỉ cũ: có link tải Mo-Frame', (await d.value).suggested_filename == 'frame-kho.zip')
        await c.screenshot(path='kho_cai.png')
        await A.close(); await B.close()
        ok('không lỗi trang ' + '; '.join(errs)[:300], not errs)
    print('ERR', fails)
    sys.exit(1 if fails else 0)
asyncio.run(main())
