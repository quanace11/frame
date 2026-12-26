import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, struct
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9920'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📥 PSD: psdRead reads every layer of an 8-bit RGB PSD (raw + RLE channels, unicode names, opacity, hidden flag,
# groups skipped, layers at their offset) into the 📥 Nhập nhiều lớp dialog; flattened PSD → one picture; PSB/bad → help.
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

W, H = 300, 400
def packbits(row):
    out = bytearray(); i = 0; n = len(row)
    while i < n:
        j = i
        while j < n and j - i < 128 and row[j] == row[i]: j += 1
        if j - i >= 3: out += bytes([257 - (j - i), row[i]]); i = j; continue
        j = i
        while j < n and j - i < 128 and not (j + 2 < n and row[j] == row[j + 1] == row[j + 2]): j += 1
        if j == i: j = i + 1
        out += bytes([j - i - 1]) + bytes(row[i:j]); i = j
    return bytes(out)
def chan(plane, w, h, rle):
    if not rle or w == 0: return struct.pack('>H', 0) + bytes(plane)
    rows = [packbits(plane[r * w:(r + 1) * w]) for r in range(h)]
    return struct.pack('>H', 1) + b''.join(struct.pack('>H', len(r)) for r in rows) + b''.join(rows)
def pascal(s):
    b = s.encode('latin-1', 'replace'); b = bytes([len(b)]) + b
    return b + b'\0' * ((4 - len(b) % 4) % 4)
def block(key, data):
    if len(data) % 2: data += b'\0'
    return b'8BIM' + key + struct.pack('>I', len(data)) + data
def luni(s):
    return block(b'luni', struct.pack('>I', len(s)) + s.encode('utf-16-be'))
def layer(name, box, rgba, op=255, hidden=False, rle=True, lsct=None):
    t, l, b, r = box; w, h = r - l, b - t
    planes = {0: [], 1: [], 2: [], -1: []}
    for y in range(h):
        for x in range(w):
            px = rgba(x, y)
            for k, ci in ((0, 0), (1, 1), (2, 2), (-1, 3)): planes[k].append(px[ci])
    datas = [(cid, chan(planes[cid], w, h, rle)) for cid in (-1, 0, 1, 2)]
    extra = struct.pack('>I', 0) + struct.pack('>I', 0) + pascal(name) + luni(name)
    if lsct is not None: extra += block(b'lsct', struct.pack('>I', lsct))
    rec = struct.pack('>iiii', t, l, b, r) + struct.pack('>H', 4)
    for cid, d in datas: rec += struct.pack('>hI', cid, len(d))
    rec += b'8BIMnorm' + bytes([op, 0, 2 if hidden else 0, 0]) + struct.pack('>I', len(extra)) + extra
    return rec, b''.join(d for _, d in datas)
def psd(layers, merged=None, ver=1):
    out = b'8BPS' + struct.pack('>H', ver) + b'\0' * 6 + struct.pack('>HIIHH', 4, H, W, 8, 3) + struct.pack('>I', 0) + struct.pack('>I', 0)
    if layers:
        recs = b''.join(r for r, _ in layers); data = b''.join(d for _, d in layers)
        li = struct.pack('>h', -len(layers)) + recs + data
        if len(li) % 2: li += b'\0'
        lm = struct.pack('>I', len(li)) + li + struct.pack('>I', 0)
    else: lm = b''
    out += struct.pack('>I', len(lm)) + lm
    plane = merged or (lambda c, x, y: 0)
    out += struct.pack('>H', 0) + b''.join(bytes(plane(c, x, y) for y in range(H) for x in range(W)) for c in range(4))
    return out
def solid(col, a=255): return lambda x, y: (*col, a if (x > 2 and y > 2) else 0)
DIR = os.path.join(OUT, 'nhap_psd'); os.makedirs(DIR, exist_ok=True)
L = [  # file order = bottom → top
    layer('chân', (260, 110, 390, 190), solid((40, 60, 160)), rle=False),
    layer('Thân', (120, 90, 280, 210), solid((220, 40, 40))),
    layer('', (0, 0, 0, 0), None, lsct=3),            # end of group (divider)
    layer('Đầu', (20, 100, 140, 200), solid((240, 200, 150)), op=128),
    layer('Nhóm đầu', (0, 0, 0, 0), None, lsct=1),     # group folder
    layer('Ghi chú', (10, 10, 40, 60), solid((0, 0, 0)), hidden=True),
]
GOOD = os.path.join(DIR, 'nhan-vat.psd'); open(GOOD, 'wb').write(psd(L))
FLAT = psd([], merged=lambda c, x, y: [10, 200, 30, 255][c] if 50 <= x < 150 else 0)
PSB = os.path.join(DIR, 'lon.psd'); open(PSB, 'wb').write(psd([], ver=2))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9920/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.set_input_files('#imgFile', GOOD); await pg.wait_for_timeout(1500)
        info = await pg.evaluate("ML.list.map(L => [L.name, L.on, L.role, L.box.x, L.box.y, L.c.width, L.c.height])")
        check('layers listed front → back with unicode names, groups skipped', [i[0] for i in info] == ['Ghi chú', 'Đầu', 'Thân', 'chân'], info)
        check('hidden layer unticked, others ticked', [i[1] for i in info] == [False, True, True, True], info)
        check('roles guessed from layer names', [i[2] for i in info] == ['', 'head', 'torso', 'legL'], info)
        check('layers keep their place on the full canvas', info[2][3:] == [93, 123, W, H] and info[3][3:] == [113, 263, W, H], info)
        px = await pg.evaluate("[...ML.list[1].c.getContext('2d').getImageData(150, 60, 1, 1).data, ...ML.list[2].c.getContext('2d').getImageData(150, 200, 1, 1).data, ...ML.list[3].c.getContext('2d').getImageData(150, 330, 1, 1).data]")
        check('RLE + raw pixels decoded, layer opacity applied', abs(px[3] - 128) < 3 and px[4:8] == [220, 40, 40, 255] and px[8:12] == [40, 60, 160, 255], px)
        check('character mode chosen', await pg.evaluate("ML.mode === 'char' && ML.name === 'nhan-vat'"))
        await pg.screenshot(path='nhap_psd.png')
        await pg.click('.ov:last-child .btns >> text=✓ Thêm vào frame'); await pg.wait_for_timeout(1200)
        ch = await pg.evaluate("""(() => { const ps = S.pp.parts, by = r => ps.find(p => p.role === r), t = by('torso'), h = by('head');
          return [ps.length, !t.parent, h.parent === t.id, h.z > t.z]; })()""")
        check('PSD becomes one rigged character (hidden layer left out)', ch == [3, True, True, True], ch)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(600)
        check('one undo removes it', await pg.evaluate("!S.pp || !S.pp.parts.length"))
        flat = await pg.evaluate("(a => { const r = psdRead(new Uint8Array(a).buffer); return [r.w, r.h, r.layers.length, r.layers[0].name, [...r.layers[0].c.getContext('2d').getImageData(60, 10, 1, 1).data], r.layers[0].c.getContext('2d').getImageData(10, 10, 1, 1).data[3]]; })(%s)" % list(FLAT))
        check('flattened PSD read as one picture', flat == [W, H, 1, 'Ảnh', [10, 200, 30, 255], 0], flat)
        bad = await pg.evaluate("[(() => { try { psdRead(new Uint8Array([56,66,80,83]).buffer); } catch (e) { return e.message; } })(), (() => { try { psdRead(new Uint8Array(30).buffer); } catch (e) { return e.message; } })()]")
        check('broken files give a clear reason', 'cụt' in bad[0] or 'PSD' in bad[0], bad)
        await pg.set_input_files('#imgFile', PSB); await pg.wait_for_timeout(800)
        check('PSB → help that names the reason and PNG export', await pg.evaluate("(t => /PSB/.test(t) && /PNG/.test(t))(document.querySelector('.ov:last-child')?.textContent || '')"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        check('find entry mentions PSD', await pg.evaluate("fdSearch('psd').some(f => f.id === 'multilayer')"))
        print('FAILS', fails)
        print('ERR', errs if not fails else errs + fails); await b.close()
asyncio.run(main()); srv.kill()
