import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# ✂ Xuất một đoạn + 🧩 Sprite sheet (tính năng 38, export/range.js + export/sprite.js)
PORT = 9978
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
COLS = ['#ff0000', '#00c000', '#0000ff', '#ffff00', '#ff00ff', '#00ffff']
# files of a stored ZIP blob: [[name, offset, size]]
UNZIP = '''async b => { const d = new Uint8Array(await b.arrayBuffer()), v = new DataView(d.buffer), out = []; let o = 0;
  while (o < d.length - 4 && v.getUint32(o, true) === 0x04034b50) { const sz = v.getUint32(o + 18, true), nl = v.getUint16(o + 26, true), el = v.getUint16(o + 28, true);
    out.push([new TextDecoder().decode(d.slice(o + 30, o + 30 + nl)), o + 30 + nl + el, sz]); o += 30 + nl + el + sz; } return out; }'''
PARSE_GIF = '''async (b) => { const d = new Uint8Array(await b.arrayBuffer()); let n = 0, cs = 0;
  for (let k = 13; k < d.length - 7; k++) if (d[k] === 0x21 && d[k + 1] === 0xF9 && d[k + 2] === 4) { n++; cs += d[k + 4] | d[k + 5] << 8; k += 7; } return [n, cs]; }'''

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(5): await pg.click('#addBtn')
        # 6 frames of 0.5 s, each filled with its own colour; scene 2 starts at frame 3; marks at frames 2 and 5
        await pg.evaluate(f"""(async()=>{{ const C = {COLS}; for (let i = 0; i < 6; i++) {{ const f = S.frames[i]; await ensureLoaded(f); const x = f.canvas.getContext('2d'); x.fillStyle = C[i]; x.fillRect(0, 0, W, H); f.ver++; f.dur = 500; }}
          S.frames[2].scene = 'Cảnh 2'; S.marks = [{{ id: 'm1', at: S.frames[1].id, name: 'Vào', col: '#f00' }}, {{ id: 'm2', at: S.frames[4].id, name: 'Ra', col: '#0f0' }}];
          S.cur = 0; buildStrip(); updateFrameUI(); window._got = []; deliverFile = async (blob, name) => {{ window._got.push([name, blob.size]); window._blob = blob; }}; }})()""")
        # ---------- the ✂ row ----------
        await pg.evaluate("void exportVideoAsk()"); await pg.wait_for_selector('#xsRow [data-xsr]')
        ch = await pg.evaluate("[...document.querySelectorAll('[data-xsr]')].map(b => b.dataset.xsr + '=' + b.textContent)"); print('choices', ch)
        ok('choices: whole film, this scene, marks (no selection / loop yet)', [c.split('=')[0] for c in ch] == ['all', 'scene', 'mk'] and 'Cảnh 1' in ch[1])
        ok('whole film info', await pg.evaluate("document.querySelector('#xsInfo').textContent") == 'frame 1–6 · 3 giây')
        await pg.click('[data-xsr=scene]')
        ok('scene 1 = frames 1–2', await pg.evaluate("document.querySelector('#xsInfo').textContent") == 'frame 1–2 · 1 giây' and await pg.evaluate("S.xfOpt.rg==='scene'"))
        await pg.click('[data-xsr=mk]'); await pg.wait_for_selector('#xsA')
        await pg.select_option('#xsA', 'm1'); await pg.select_option('#xsB', 'm2')
        ok('from mark Vào to mark Ra = frames 2–4', await pg.evaluate("document.querySelector('#xsInfo').textContent") == 'frame 2–4 · 1,5 giây')
        await pg.select_option('#xsA', 'm2'); await pg.select_option('#xsB', 'm1')
        ok('marks the wrong way round: warning, Xuất disabled', await pg.evaluate("document.querySelector('#xsInfo').classList.contains('warn') && document.querySelector('.ov .btns .btn.primary').disabled"))
        await pg.select_option('#xsA', 'm1'); await pg.select_option('#xsB', 'm2')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # scene follows the frame being shown; a ☑ selection and the 🔁 loop add their own chips
        await pg.evaluate("S.cur = 3; msel = new Set([S.frames[3].id, S.frames[5].id]); MK.loop = { a: S.frames[0].id, b: S.frames[2].id }; 0")
        c2 = await pg.evaluate("Object.fromEntries(Object.entries(xsChoices()).map(([k, v]) => [k, v.slice(1)]))"); print('choices2', c2)
        ok('scene 2 = frames 3–6, selection 4–6, loop 1–3', c2['scene'] == [2, 5] and c2['sel'] == [3, 5] and c2['loop'] == [0, 2])
        await pg.evaluate("msel = null; MK.loop = null; S.cur = 0; S.xfOpt = { ...S.xfOpt, rg: 'mk' }; 0")
        # ---------- MP4 of frames 2–4 ----------
        await pg.evaluate("window._r = 'run'; xsRun(() => exportVideo({ msg: () => {}, isCancelled: () => false })).then(r => window._r = r); 0")
        await pg.wait_for_function("window._r !== 'run'", timeout=90000)
        info = await pg.evaluate("""(async()=>{ const r = window._r; if (!r) return null; const d = new Uint8Array(await r.blob.arrayBuffer()), v = new DataView(d.buffer); let dur = null;
          for (let k = 0; k < d.length - 24; k++) if (d[k] === 0x6d && d[k + 1] === 0x76 && d[k + 2] === 0x68 && d[k + 3] === 0x64) { dur = v.getUint32(k + 20) / v.getUint32(k + 16); break; }
          const vid = document.createElement('video'); vid.muted = true; vid.src = URL.createObjectURL(r.blob); await new Promise(z => { vid.onloadeddata = z; vid.onerror = z; setTimeout(z, 5000); });
          const px = async t => { vid.currentTime = t; await new Promise(z => { vid.onseeked = z; setTimeout(z, 3000); }); const c = makeCanvas(32, 32), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(vid, 0, 0, 32, 32); return [...x.getImageData(16, 16, 1, 1).data.slice(0, 3)]; };
          return { ext: r.ext, total: r.total, dur, a: vid.videoWidth ? await px(0.1) : null, z: vid.videoWidth ? await px(1.35) : null }; })()""")
        print('mp4', info)
        ok('MP4 is 1.5 s long (frames 2–4 only)', info and abs(info['total'] - 1.5) < 0.01 and (info['dur'] is None or abs(info['dur'] - 1.5) < 0.1))
        ok('MP4 starts with frame 2 (green) and ends with frame 4 (yellow)', info and (info['a'] is None or (info['a'][1] > 150 and info['a'][0] < 80 and info['z'][0] > 180 and info['z'][1] > 180 and info['z'][2] < 80)))
        ok('XS cleared after export', await pg.evaluate("XS === null"))
        # ---------- GIF + PNG of the same part ----------
        await pg.evaluate("window._g = 'run'; xsRun(() => xfGif(320, 0, false)).then(r => window._g = r); 0")
        await pg.wait_for_function("window._g !== 'run'", timeout=30000)
        g = await pg.evaluate(f"({PARSE_GIF})(window._g)"); print('gif', g)
        ok('GIF: 3 pictures, 1.5 s', g == [3, 150])
        await pg.evaluate("window._got = []; window._p = 'run'; xsRun(() => exportPngSeq()).then(() => window._p = 1); 0")
        await pg.wait_for_function("window._p === 1", timeout=30000)
        names = await pg.evaluate(f"({UNZIP})(window._blob).then(l => l.map(x => x[0]))"); print('png zip', names)
        ok('PNG ZIP: frames 2–4 + timing list', names == ['frame_0002.png', 'frame_0003.png', 'frame_0004.png', 'thoi-luong.txt'])
        # ---------- 🧩 sprite sheet ----------
        # transparent frames: only a red dot that moves right (x = 300 + 100·i), nothing else
        await pg.evaluate("""(async()=>{ for (let i = 0; i < 6; i++) { const f = S.frames[i]; await ensureLoaded(f); const x = f.canvas.getContext('2d'); x.clearRect(0, 0, W, H); x.fillStyle = '#e00000'; x.beginPath(); x.arc(300 + 100 * i, 1000, 50, 0, 7); x.fill(); f.ver++; } S.xfOpt = { ...S.xfOpt, rg: 'all', spH: 0, spBg: false, spTrim: true }; })()""")
        sp = await pg.evaluate("spExport(false).then(r => { window._sp = r; return r.json; })")
        print('sprite meta', sp['meta'], list(sp['frames'].items())[:2])
        cr = sp['meta']['crop']
        ok('sprite: 6 cells, crop = union of the dots (600×100)', len(sp['frames']) == 6 and abs(cr['w'] - 600) <= 4 and abs(cr['h'] - 100) <= 4 and abs(cr['x'] - 250) <= 3)
        f2 = sp['frames']['frame_0002']
        ok('cell size + duration + order in the JSON', f2['frame']['w'] == sp['frames']['frame_0001']['frame']['w'] and f2['duration'] == 500 and sp['animations']['film'][0] == 'frame_0001' and f2['frame']['y'] == 100 and sp['meta']['size']['h'] >= 6 * f2['frame']['h'])
        px = await pg.evaluate(f"""(async()=>{{ const l = await ({UNZIP})(window._sp.blob), [n, o, s] = l[0], img = await createImageBitmap(window._sp.blob.slice(o, o + s, 'image/png'));
          const c = makeCanvas(img.width, img.height), x = c.getContext('2d', {{ willReadFrequently: true }}); x.drawImage(img, 0, 0); const J = window._sp.json.frames;
          const at = (fn, dx, dy) => {{ const r = J[fn].frame; return [...x.getImageData(r.x + dx, r.y + dy, 1, 1).data]; }};
          return {{ names: l.map(z => z[0]), c1: at('frame_0001', 50, 50), c1far: at('frame_0001', 550, 50), c3: at('frame_0003', 250, 50) }}; }})()""")
        print('sprite px', px)
        ok('ZIP = sheet PNG + JSON', len(px['names']) == 2 and px['names'][0].endswith('.png') and px['names'][1].endswith('.json'))
        ok('frame 1 dot at the left of its cell, transparent elsewhere', px['c1'][0] > 200 and px['c1'][3] > 200 and px['c1far'][3] == 0)
        ok('frame 3 dot moved right in its cell', px['c3'][0] > 200 and px['c3'][3] > 200)
        # small cells: 128 high
        await pg.evaluate("S.xfOpt = { ...S.xfOpt, spH: 64 }; 0")
        sp2 = await pg.evaluate("spExport(false).then(r => r.json.frames.frame_0001.frame)")
        ok('cell height option', sp2['h'] == 64)
        # through the dialog
        await pg.evaluate("window._got = []; void exportVideoAsk()"); await pg.wait_for_selector('[data-xff=sprite]')
        await pg.click('[data-xff=sprite]'); await pg.wait_for_timeout(100)
        ok('sprite options + note + button', await pg.evaluate("getComputedStyle(document.querySelector('#spRow')).display!=='none' && document.querySelector('#xfNote').textContent.includes('JSON') && document.querySelector('.ov .btns .btn.primary').textContent.includes('sprite') && getComputedStyle(document.querySelector('#xrRow')).display==='none'"))
        await pg.click('[data-sph="128"]'); await pg.click('[data-xsr=scene]')
        await pg.click('.ov .btns .btn.primary'); await pg.wait_for_function("window._got.length===1", timeout=30000)
        got = await pg.evaluate("window._got"); print('dialog sprite', got)
        ok('dialog: scene 1 only → ZIP delivered with 2 cells', got[0][0].endswith('.zip') and await pg.evaluate(f"({UNZIP})(window._blob).then(async l => {{ const [n, o, s] = l[1]; const j = JSON.parse(await window._blob.slice(o, o + s).text()); return Object.keys(j.frames).length === 2 && j.frames.frame_0001.frame.h === 100; }})"))
        await pg.evaluate("S.xfOpt = { ...S.xfOpt, fmt: 'mp4', rg: 'all' }; 0")
        await b.close()
        print('ERR', errs + fails)
asyncio.run(main())
