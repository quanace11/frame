import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9963'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🎨 Màu dùng chung của nhân vật: named colours on the root (p.cs); changing one recolours every piece in every
# frame without touching the piece pictures; one undo; colour versions; 💧 add from the preview; ✏️ vector
# characters map stroke colours; Thuộc tính row; travels into 🧍 Kho and survives a reload.
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
R = "ppRoots()[0]"
T = "S.pp.parts.find(p => ppCharOf(p) === ppRoots()[0].id && p.role === 'torso')"
# colour of the torso centre as drawn on screen (this character only) in frame i
TC = "(i => { const f = S.frames[i], t = " + T + ", M = ppMats(ppPoseFor(f))[t.id], im = ppImg(t, f.pp && f.pp[t.id]), pt = mApply(M, im.x + im.c.width / 2, im.y + im.c.height * 0.45); const c = makeCanvas(W, H), x = c.getContext('2d'), was = ppOnlyRoot; ppOnlyRoot = " + R + ".id; drawPuppet(x, ppPoseFor(f), f.lip); ppOnlyRoot = was; return [...x.getImageData(Math.round(pt.x), Math.round(pt.y), 1, 1).data]; })"
RAW = "(() => { const t = " + T + "; const d = t.c.getContext('2d').getImageData(Math.floor(t.c.width / 2), Math.floor(t.c.height * 0.45), 1, 1).data; return [...d]; })()"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9963/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{setTool('puppet'); await kitAdd(); insertFrames(1, [frameCopyOf(S.frames[0])]); selectFrame(0);})()"); await pg.wait_for_timeout(900)
        await pg.evaluate(f"(()=>{{ppSel={R}.id; openTab('pp','parts'); ppSyncBar(); render();}})()"); await pg.wait_for_timeout(400)
        c0 = await pg.evaluate(TC + "(1)"); raw0 = await pg.evaluate(RAW)
        check('🎨 button in Mảnh & hình', await pg.is_visible('#csBtn'))
        await pg.click('#csBtn'); await pg.wait_for_timeout(700)
        names = await pg.evaluate("[...document.querySelectorAll('.ov:last-child .cs-row [data-csn]')].map(i => i.value)")
        check('main colours found and named (Da among them)', len(names) >= 2 and 'Da' in names, names)
        check('preview of the character drawn', await pg.evaluate("(() => { const c = document.querySelector('#csPrev'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n > 500; })()"))
        # the shirt = the swatch whose original colour is the torso centre colour
        k = await pg.evaluate(f"(() => {{ const d = {RAW}; const w = {R}.cs.sw.find(w => kitSameCol(hexToRgb(w.f), d.slice(0, 3))); return w && w.k; }})()")
        check('shirt colour has a swatch', bool(k), raw0)
        await pg.evaluate("(() => { const r = document.querySelector(`.ov:last-child .cs-row[data-k='" + str(k) + "'] [data-csc]`); r.value = '#22aa44'; r.dispatchEvent(new Event('input', { bubbles: true })); })()")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='mau_nhan_vat.png')
        c1 = await pg.evaluate(TC + "(1)"); c1a = await pg.evaluate(TC + "(0)")
        check('shirt turns green in every frame', c1[1] > c1[0] + 40 and c1[1] > c1[2] + 40 and c1a[1] > c1a[0] + 40, (c0, c1, c1a))
        check('piece picture itself unchanged', await pg.evaluate(RAW) == raw0)
        await pg.click('.ov:last-child .btns >> text=✓ Xong'); await pg.wait_for_timeout(700)
        check('button lit when colours changed', await pg.evaluate("document.getElementById('csBtn').classList.contains('on')"))
        # Thuộc tính row
        check('Thuộc tính row', await pg.evaluate(f"csRows({{rid: {R}.id}}).some(r => r.k === 'cs' && /Đã đổi 1 màu/.test(r.text()))"))
        # one undo puts the old colour back
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        c2 = await pg.evaluate(TC + "(1)")
        check('undo gives the old shirt back', abs(c2[0] - c0[0]) < 6 and abs(c2[1] - c0[1]) < 6, (c0, c2))
        await pg.evaluate("redo()"); await pg.wait_for_timeout(500)
        # colour versions
        await pg.evaluate(f"(() => {{ const r = {R}; csSaveVer(r, 'Đội khách'); csSet(r, {{ ...r.cs, sw: r.cs.sw.map(w => ({{ ...w, c: w.f }})) }}); }})()"); await pg.wait_for_timeout(500)
        c3 = await pg.evaluate(TC + "(1)")
        check('all back to the original', abs(c3[0] - c0[0]) < 6 and abs(c3[1] - c0[1]) < 6, c3)
        vid = await pg.evaluate(f"{R}.cs.vs[0].id")
        await pg.evaluate(f"csApplyVer({R}, '{vid}')"); await pg.wait_for_timeout(300)
        c4 = await pg.evaluate(TC + "(1)")
        check('colour version "Đội khách" brings green back', c4[1] > c4[0] + 40, c4)
        # 💧 tap the preview: adds the colour under the finger (a new one)
        await pg.click('#csBtn'); await pg.wait_for_timeout(700)
        n0 = await pg.evaluate(f"{R}.cs.sw.length")
        bx = await pg.evaluate("(() => { const r = document.querySelector('#csPrev').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
        hit = await pg.evaluate(f"(() => {{ const s = csShot({R}.id, true), b = csBox(s), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, wh = (x, y) => {{ const i = (y * s.width + x) * 4; return d[i + 3] > 250 && d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240; }}; for (let y = b.y + 10; y < b.y + b.h - 10; y += 2) for (let x = b.x + 10; x < b.x + b.w - 10; x += 2) {{ let ok = true; for (let v = -8; v <= 8 && ok; v += 2) for (let u = -8; u <= 8 && ok; u += 2) ok = wh(x + u, y + v); if (ok) return [(x + 0.5 - b.x) / b.w, (y + 0.5 - b.y) / b.h]; }} return null; }})()")
        await pg.evaluate(f"(() => {{ const r = {R}; r.cs = {{ ...r.cs, sw: r.cs.sw.filter(w => !csNear(hexToRgb(w.f), [255, 255, 255])) }}; }})()")
        n0 = await pg.evaluate(f"{R}.cs.sw.length") + 1
        if hit:
            await pg.mouse.click(bx[0] + hit[0] * bx[2], bx[1] + hit[1] * bx[3]); await pg.wait_for_timeout(400)
        check('💧 tap on the preview adds the shirt colour again', bool(hit) and await pg.evaluate(f"{R}.cs.sw.length") == n0, (hit, n0))
        await pg.click('.ov:last-child .btns >> text=✓ Xong'); await pg.wait_for_timeout(500)
        # ✏️ vector character: stroke colours are mapped while that piece draws
        check('✏️ stroke colours mapped only inside the piece', await pg.evaluate("(() => { const p = { id: 'csT', dv: { layers: [] }, cs: { sw: [{ k: 'a', n: 'Áo', f: '#ff0000', c: '#00ff00' }] } }; S.pp.parts.push(p); let a; csDrawDv(p, () => { a = dwCol('#FF0000') + dwCol('#0000ff'); }); S.pp.parts.pop(); return a === '#00ff00#0000ff' && dwCol('#ff0000') === '#ff0000'; })()"))
        # 🧍 Kho + reload
        check('colours saved with the character in 🧍 Kho', await pg.evaluate(f"(async () => {{ const e = await charLibStore(charParts({R}), 'Áo xanh'); const r = await idbGet('char:' + e.id); return r.parts.some(q => q.cs && q.cs.vs && q.cs.vs.length === 1); }})()"))
        check('find: Màu nhân vật', await pg.evaluate("fdSearch('mau nhan vat').some(f => f.id === 'charstyles')"))
        await pg.evaluate(f"(() => {{ const r = {R}; csSetColor(r, r.cs.sw[0].k, '#22aa44'); }})()")
        await pg.wait_for_timeout(300); cp = await pg.evaluate(TC + "(1)"); sp = await pg.evaluate(f"JSON.stringify({R}.cs.sw)")
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(900); await pg.reload(); await pg.wait_for_timeout(1500)
        c5 = await pg.evaluate(TC + "(1)"); s5 = await pg.evaluate(f"JSON.stringify({R}.cs.sw)")
        check('kept after reload', s5 == sp and '#22aa44' in s5.lower() and all(abs(c5[i] - cp[i]) < 6 for i in range(3)), (cp, c5, sp, s5))
        print('FAILS', fails)
        print('ERR', errs if not fails else errs + fails); await b.close()
asyncio.run(main()); srv.kill()
