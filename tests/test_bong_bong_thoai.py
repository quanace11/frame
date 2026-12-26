import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9964'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 💬 Bong bóng thoại: 4 kinds, pop by default, tail handle dragged onto a character = follows it (every frame of the
# text, through the camera when exporting), undo; old bubbles still draw; 🏷 stickers in the asset library.
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
D2S = "([x,y])=>{const m=viewMat(), r=view.getBoundingClientRect(); return {x:r.left+(m[0]*x+m[2]*y+m[4])/DPR, y:r.top+(m[1]*x+m[3]*y+m[5])/DPR}}"
TX = "curFrame().texts.find(t => t.id === fxSel)"
HEAD = "S.pp.parts.find(p => p.role === 'head')"
# hash of a bubble drawn alone
SHOT = "(k => { const f = curFrame(), t = { ...(" + TX + "), bk: k, an: null }, c = makeCanvas(W, H), x = c.getContext('2d'); drawTexts(x, { ...f, texts: [t] }, null); const d = x.getImageData(0, 0, W, H).data; let h = 0, n = 0; for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 100) { n++; h = (h * 31 + d[i - 1] + i) % 1000003; } return [n, h]; })"

async def drag(pg, a, b, steps=16):
    A = await pg.evaluate(D2S, a); B = await pg.evaluate(D2S, b)
    await pg.mouse.move(A['x'], A['y']); await pg.mouse.down()
    for k in range(1, steps + 1): await pg.mouse.move(A['x'] + (B['x'] - A['x']) * k / steps, A['y'] + (B['y'] - A['y']) * k / steps); await pg.wait_for_timeout(16)
    await pg.mouse.up(); await pg.wait_for_timeout(300)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9964/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.evaluate("(async()=>{setTool('puppet'); await kitAdd(); })()"); await pg.wait_for_timeout(900)
        await pg.evaluate("(()=>{ setTool('fx'); openTab('fx','text'); })()"); await pg.wait_for_timeout(300)
        await pg.click('[data-fxs="bubble"]'); await pg.wait_for_timeout(200)
        check('kind row shows for Bóng thoại', await pg.is_visible('#bbRow'))
        await pg.evaluate("(fxAskText = async () => 'XIN CHÀO\\nĐẠI HIỆP', fxAddText(), 0)"); await pg.wait_for_timeout(500)
        t0 = await pg.evaluate(TX)
        check('new bubble: Nói + pops in', t0 and t0.get('bk') == 'say' and t0.get('an') == 'pop', t0)
        shots = {k: await pg.evaluate(SHOT + f"('{k}')") for k in ['say', 'think', 'yell', 'whisper']}
        check('4 kinds draw differently', len({tuple(v) for v in shots.values()}) == 4 and all(v[0] > 300 for v in shots.values()), shots)
        await pg.click('[data-bbk="think"]'); await pg.wait_for_timeout(200)
        check('chip sets the kind', await pg.evaluate(TX + ".bk") == 'think')
        # a 2nd frame holding the same text (Giữ cho)
        await pg.evaluate("(()=>{ const id = fxSel; insertFrames(1, [frameCopyOf(S.frames[0])]); selectFrame(0); fxSel = id; fxSyncBar(); render(); })()"); await pg.wait_for_timeout(400)
        await pg.evaluate('(() => { fxSel = curFrame().texts[0].id; fxSyncBar(); render(); })()'); await pg.wait_for_timeout(200)
        # drag the tail tip onto the head
        tip = await pg.evaluate("(() => { const q = bbEditTip(" + TX + ", curFrame()); return [q.x, q.y]; })()")
        hd = await pg.evaluate("(() => { const h = " + HEAD + ", f = curFrame(), m = ppMats(ppPoseFor0(f))[h.id], im = ppImg(h, f.pp && f.pp[h.id]), q = mApply(m, im.x + im.c.width / 2, im.y + im.c.height * 0.75); return [q.x, q.y]; })()")
        await drag(pg, tip, hd)
        ta = await pg.evaluate(TX + ".ta")
        check('tail dropped on the character follows it', bool(ta) and await pg.evaluate(f"ppCharOf(ppPart('{ta['id'] if ta else ''}')) === ppRoots()[0].id || ppPart('{ta['id'] if ta else ''}') === ppRoots()[0]"), ta)
        check('every frame of the text gets it', await pg.evaluate("!!S.frames[1].texts[0].ta"))
        q0 = await pg.evaluate(f"bbTip({TX}, curFrame())")
        check('tip sits where it was dropped', abs(q0['x'] - hd[0]) < 3 and abs(q0['y'] - hd[1]) < 3, (q0, hd))
        await pg.evaluate("(() => { const f = S.frames[1], r = ppRoots()[0]; f.pp = { ...f.pp, [r.id]: { ...(f.pp[r.id] || {}), dx: ((f.pp[r.id] || {}).dx || 0) + 200 } }; })()")
        q1 = await pg.evaluate("bbTip(S.frames[1].texts[0], S.frames[1])")
        check('character moves 200 → tail tip moves with it', abs(q1['x'] - q0['x'] - 200) < 3, (q0, q1))
        # export: through the camera of the frame
        qc = await pg.evaluate("(() => { const f = S.frames[1]; f.cam = { z: 2, x: W / 2, y: H / 2 }; const q = bbTip(f.texts[0], f, 1, 0); delete f.cam; return q; })()")
        check('exported tip goes through the camera zoom', abs((qc['x'] - await pg.evaluate('W/2')) - 2 * (q1['x'] - await pg.evaluate('W/2'))) < 3, (q1, qc))
        await pg.screenshot(path='bong_bong_thoai_keo.png')
        # undo puts the tail back
        await pg.wait_for_timeout(600); await pg.evaluate("undo()"); await pg.wait_for_timeout(500); await pg.evaluate('(() => { fxSel = curFrame().texts[0].id; fxSyncBar(); render(); })()')
        check('undo removes the follow', not await pg.evaluate(TX + ".ta"))
        # follow off: drop = stays
        await pg.evaluate("BB.follow = false"); tip = await pg.evaluate("(() => { const q = bbEditTip(" + TX + ", curFrame()); return [q.x, q.y]; })()")
        await drag(pg, tip, hd)
        check('🎯 off: tail only moves, no follow', not await pg.evaluate(TX + ".ta") and await pg.evaluate(TX + ".tp") is not None)
        await pg.evaluate("BB.follow = true")
        # old bubble (no kind, old tail offsets) still draws
        n_old = await pg.evaluate("(() => { const c = makeCanvas(W, H), x = c.getContext('2d'); drawTexts(x, { texts: [{ id: 'o', str: 'HI', x: W / 2, y: H / 2, size: 90, style: 'bubble', tx: 30, ty: 10 }] }, null); const d = x.getImageData(0, 0, W, H).data; let n = 0; for (let i = 3; i < d.length; i += 28) if (d[i] > 100) n++; return n; })()")
        check('old project bubble still draws', n_old > 300, n_old)
        # 🏷 stickers
        st = await pg.evaluate("(() => { const C = ASSET_CATS.stick, keys = Object.keys(C.items); const ok = keys.every(k => { const c = assetRender('stick', k, 1), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let w = 0, ink = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200 && d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) w++; if (d[i + 3] > 200 && d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60) ink++; } return w > 200 && ink > 100; }); return [keys.length, ok]; })()")
        check('🏷 10+ stickers, each with a white sticker border + ink', st[0] >= 10 and st[1], st)
        check('stickers listed in the shared Kho', await pg.evaluate("(async () => (await libList('asset')).some(c => /Nhãn dán|Gân giận/.test(c.name + ' ' + (c.sub || ''))))()"))
        check('find: bong bóng + nhãn dán', await pg.evaluate("fdSearch('bong bong').some(f => f.id === 'bubbles') && fdSearch('nhan dan').some(f => f.id === 'stickers')"))
        # screenshot: 4 kinds side by side + stickers stamped
        await pg.evaluate("""(() => { const f = curFrame(); const mk = (k, x, y, s) => ({ id: newId(), str: s, x, y, size: 70, color: '#ffe14d', style: 'bubble', rot: 0, bk: k, tp: { x: x - 60, y: y + 230 } });
          f.texts = [mk('say', W * 0.3, H * 0.16, 'XIN CHÀO'), mk('think', W * 0.72, H * 0.16, 'HỪM…'), mk('yell', W * 0.3, H * 0.4, 'CHẠY!'), mk('whisper', W * 0.72, H * 0.4, 'suỵt')];
          const x = f.canvas.getContext('2d'); ['excl', 'anger', 'sweat', 'sparkle'].forEach((k, i) => { const c = assetRender('stick', k, 0.9); x.drawImage(c, 40 + i * 250, H * 0.86); }); f.ver++; fxSel = null; fxSyncBar(); render(); })()""")
        await pg.wait_for_timeout(400); await pg.screenshot(path='bong_bong_thoai.png')
        print('FAILS', fails)
        print('ERR', errs if not fails else errs + fails); await b.close()
asyncio.run(main()); srv.kill()
