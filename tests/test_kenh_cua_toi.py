import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
# 🏷 Kênh của tôi (roadmap 40, export/brand.js)
PORT = 9980
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
BRANDS = "S.frames.map(f => f.brand ? f.brand.k[0] : '-').join('')"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        # project A: 4 frames, red background on 0-1 (scene "Chào"), blue on 2-3 (scene "Tạm biệt"), a text with {kênh}
        await pg.evaluate("""(async()=>{ for (let k = 0; k < 3; k++) { const f = newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f); }
          const b2 = newBgObj(); S.bgs.push(b2); S.frames[2].bgId = b2.id; S.frames[3].bgId = b2.id;
          const x1 = S.bgs[0].canvas.getContext('2d'); x1.fillStyle = '#ff0000'; x1.fillRect(0, 0, W, H); S.bgs[0].ver++;
          const x2 = b2.canvas.getContext('2d'); x2.fillStyle = '#0000ff'; x2.fillRect(0, 0, W, H); b2.ver++;
          S.frames.forEach(f => f.dur = 250); S.frames[0].scene = 'Chào'; S.frames[2].scene = 'Tạm biệt';
          S.frames[0].texts = [{ id: 'tA', str: 'Kênh {kênh}', x: 540, y: 400, size: 100, color: '#ffffff', style: 'caption', rot: 0 }];
          S.frames[1].texts = [{ id: 'tA', str: 'Kênh {kênh}', x: 540, y: 400, size: 100, color: '#ffffff', style: 'caption', rot: 0 }];
          buildStrip(); updateFrameUI(); await selectFrame(0); })()""")
        await pg.wait_for_timeout(300)
        await pg.evaluate("menuRun('brand'); 0"); await pg.wait_for_selector('#brName')
        ok('dialog: name, 3 colours, 4 text styles, 2 clips', await pg.evaluate("document.querySelectorAll('.brCol').length === 3 && document.querySelectorAll('[data-brs]').length === 4 && document.querySelectorAll('.brClip').length === 2"))
        await pg.fill('#brName', 'Mèo Hài'); await pg.dispatch_event('#brName', 'change')
        await pg.click('[data-brs="shout"]')
        await pg.click('[data-brk="intro"] [data-bra="save"]'); await pg.wait_for_timeout(800)
        await pg.screenshot(path='brand_dialog.png')
        k = await pg.evaluate("({ n: BR.name, ts: BR.ts, i: BR.intro && BR.intro.frames.length, o: !!BR.outro })"); print('kit', k)
        ok('intro saved from the scene being viewed (2 frames), name + style kept', k == {'n': 'Mèo Hài', 'ts': 'shout', 'i': 2, 'o': False})
        # outro from the scene "Tạm biệt"
        await pg.evaluate("(async()=>{ closeModals && closeModals(); })().catch(()=>{}); document.querySelectorAll('.ov').forEach(o => o.remove()); 0")
        await pg.evaluate("selectFrame(3); 0"); await pg.wait_for_timeout(200)
        await pg.evaluate("menuRun('brand'); 0"); await pg.wait_for_selector('#brName')
        await pg.click('[data-brk="outro"] [data-bra="save"]'); await pg.wait_for_timeout(800)
        ok('outro saved (2 frames)', await pg.evaluate("BR.outro && BR.outro.frames.length === 2"))
        stored = await pg.evaluate("idbGet('brand-kit').then(o => !!(o && o.intro && o.outro && o.name === 'Mèo Hài'))")
        ok('kit stored in IndexedDB, not in the project', stored and await pg.evaluate("idbGet('project:' + curProjId).then(p => !JSON.stringify(p).includes('brand-kit'))"))
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o => o.remove()); 0")
        # ---------- new project with the tick box ----------
        await pg.evaluate("projectsDialog(); 0"); await pg.wait_for_selector('#brNew')
        ok('📁 Dự án: tick box shown, on by default', await pg.evaluate("document.getElementById('brNew').checked"))
        await pg.click('[data-pn="916"]'); await pg.wait_for_timeout(1500)
        r = await pg.evaluate(f"({{ b: {BRANDS}, n: S.frames.length, sc: S.frames.map(f => f.scene || '').join('|') }})"); print('new', r)
        ok('new project = intro (2) + blank frame + outro (2)', r['b'] == 'ii-oo' and r['n'] == 5)
        ok('scene names on intro / outro', r['sc'].startswith('🏷 Mở đầu|') and '🏷 Kết thúc' in r['sc'])
        t = await pg.evaluate("S.frames[0].texts.map(t => [t.str, t.style, t.id === S.frames[1].texts[0].id])"); print('text', t)
        ok('text uses the channel style + name, one id over the run', t == [['Kênh Mèo Hài', 'shout', True]])
        await pg.evaluate("(async()=>{ await ensureLoaded(bgOf(S.frames[0])); await ensureLoaded(bgOf(S.frames[4])); })()")
        px = await pg.evaluate("[bgOf(S.frames[0]), bgOf(S.frames[4])].map(b => [...b.canvas.getContext('2d').getImageData(500, 1500, 1, 1).data].slice(0, 3))"); print('px', px)
        ok('intro picture red, outro picture blue', px[0][0] > 200 and px[0][2] < 60 and px[1][2] > 200 and px[1][0] < 60)
        # survives save + reload
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(300)
        pid = await pg.evaluate("curProjId")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate(f"document.querySelectorAll('.ov').forEach(o => o.remove()); (async()=>{{ if (curProjId !== '{pid}') await openProject('{pid}'); }})()"); await pg.wait_for_timeout(800)
        ok('f.brand kept after reload', await pg.evaluate(BRANDS) == 'ii-oo')
        # ---------- kit changes: project is NOT changed until 🔄 Cập nhật ----------
        await pg.evaluate("(async()=>{ await brLoad(); BR.intro = { ...BR.intro, v: BR.intro.v + 1, frames: [BR.intro.frames[0]] }; await brSave(); })()"); await pg.wait_for_timeout(200)
        ok('editing the kit does not change the project', await pg.evaluate(BRANDS) == 'ii-oo' and await pg.evaluate("brStale('intro') && !brStale('outro')"))
        await pg.evaluate("menuRun('brand'); 0"); await pg.wait_for_selector('#brName')
        ok('dialog says the project uses an old copy', '⚠' in await pg.evaluate("document.querySelector('[data-brk=intro] .brSt').textContent"))
        await pg.click('[data-brk="intro"] [data-bra="ins"]'); await pg.wait_for_timeout(1000)
        ok('🔄 Cập nhật: intro replaced (now 1 frame)', await pg.evaluate(BRANDS) == 'i-oo' and not await pg.evaluate("brStale('intro')"))
        await pg.evaluate("undo(); 0"); await pg.wait_for_timeout(600)
        ok('undo brings the old intro back', await pg.evaluate(BRANDS) == 'ii-oo')
        await pg.evaluate("redo(); 0"); await pg.wait_for_timeout(600)
        # ✕ Bỏ khỏi dự án
        await pg.evaluate("menuRun('brand'); 0"); await pg.wait_for_selector('#brName')
        await pg.click('[data-brk="outro"] [data-bra="rm"]'); await pg.wait_for_timeout(800)
        ok('✕ removes the outro frames', await pg.evaluate(BRANDS) == 'i-')
        # ---------- 📤 export / 📥 import file ----------
        txt = await pg.evaluate("JSON.stringify({ fsbrand: 1, kit: BR, logo: vxLogo })")
        await pg.evaluate("(async()=>{ BR = { name: '', cols: ['#000000', '#000000', '#000000'], ts: 'comic', intro: null, outro: null }; await brSave(); })()")
        okimp = await pg.evaluate("t => brImportText(t)", txt)
        ok('📥 import restores the kit', okimp and await pg.evaluate("BR.name === 'Mèo Hài' && BR.ts === 'shout' && !!BR.outro"))
        bad = await pg.evaluate("brImportText('{\"x\":1}')")
        ok('a wrong file is refused', bad is False)
        # ＋ Chữ tên kênh
        await pg.evaluate("selectFrame(S.frames.length - 1); BR.cols = ['#12ab34', '#000000', '#ffffff']; brAddTitle(); 0")
        tt = await pg.evaluate("curFrame().texts.slice(-1)[0]")
        ok('＋ Chữ tên kênh: name, colour 1, style', tt['str'] == 'Mèo Hài' and tt['color'] == '#12ab34' and tt['style'] == 'shout')
        ok('⭐ colours go to Màu hay dùng', await pg.evaluate("brFav(), favList()[0] === '#12ab34'"))
        ok('🔎 find', await pg.evaluate("fdSearch('kenh cua toi').some(f => f.id === 'brand')"))
        print('ERR', errs)
        await b.close()
    if fails: print('FAILED:', fails); sys.exit(1)
asyncio.run(main())
