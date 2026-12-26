import os, sys, json, base64
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9764'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📜 Hồ sơ võ học (docs/ho-so-vo-hoc.md): sect, learned arts, story act, weapon and place are 5 separate fields; Tiểu Bạch releasing
# force in Hồi I is reported; save + reopen, ZIP, 🧍 Kho, undo, a real video export, and an old project without any of these fields.
DATA = """(() => { const by = Object.fromEntries(fvPeople().map(P => [P.name, vhOf(P)])); return { hoi: vhHoi(), dh: S.frames.map(f => f.dh || ''), by }; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':1180,'height':820}, accept_downloads=True); pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok, more=''):
            print(name, ok, more if not ok else '')
            if not ok: errs.append('FAIL ' + name)
        ev = pg.evaluate
        async def open_zip(path):
            old = await ev("curProjId"); await pg.set_input_files('#zipFile', path); await pg.click('.dlg .btns .primary')
            await pg.wait_for_function("old => curProjId !== old && !document.querySelector('.ov .dlg')", arg=old, timeout=60000); await pg.wait_for_timeout(300)
        async def save_dlg(): await pg.click('.dlg .btns >> text=✓ Lưu'); await pg.wait_for_timeout(700)
        async def open_dlg(): await ev("(()=>{ vhDialog(); })()"); await pg.wait_for_selector('#vhBody #vhHoi')
        await pg.goto('http://localhost:9764/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        for f in ('r25_fixture', 'tuong_thich'): await ev(open(os.path.join(ASSETS, f + '.js'), encoding='utf-8').read())

        # 1. fill it in through the dialog
        await ev("(async()=>{ const t = await TT.build(); window._t = t; ppPart(t.blue).lname = 'Tiểu Bạch'; ppPart(t.red).lname = 'Mạc Thiên Hành'; S.frames[4].scene = 'Bến'; buildStrip(); scheduleSave(); })()"); await pg.wait_for_timeout(700)
        await ev("menuRun('vohoc')"); await pg.wait_for_selector('#vhBody #vhHoi')
        check('Tiểu Bạch is recognised by the layer name', await ev("document.querySelector('#vhTB').checked"))
        await pg.fill('#vhDia', 'Cầu hẹp'); await pg.select_option('#vhHoi', '1')
        check('the place typed before changing the act is kept', await pg.input_value('#vhDia') == 'Cầu hẹp')
        await pg.fill('#vhPhai', 'Cái Bang'); await pg.fill('#vhVk', 'Kiếm')
        for n, h in (('Tam Bộ Dư', '0'), ('Vô Tướng Tâm Pháp', '3')):
            await pg.fill('#vhNew', n); await pg.select_option('#vhNewH', h); await pg.click('#vhAdd')
        check('an art learned later is marked as not known yet', 'chưa biết ở hồi này' in await pg.inner_text('#vhBody .stRow:nth-child(2)') and 'chưa biết' not in await pg.inner_text('#vhBody .stRow:nth-child(1)'))
        await pg.select_option('#vhWho', label='Mạc Thiên Hành'); check('another character starts empty', await pg.input_value('#vhPhai') == '' and not await ev("document.querySelector('#vhTB').checked"))
        await pg.fill('#vhNew', 'Hồi Triều Bát Chưởng'); check('a new art is learned in the current act unless changed', await pg.input_value('#vhNewH') == '1'); await pg.select_option('#vhNewH', '0'); await pg.click('#vhAdd'); await pg.fill('#vhVk', 'Tay không')
        small = await ev("[...document.querySelectorAll('#vhBody button,#vhBody select')].filter(e => e.getBoundingClientRect().height < 42).length"); check('buttons are big enough for a finger', small == 0, small)
        same = await ev("(p => [...document.querySelectorAll('#vhBody select')].filter(e => getComputedStyle(e).backgroundColor !== p).length)(getComputedStyle(document.querySelector('#vhPhai')).backgroundColor)"); check('dropdowns are dark like the text boxes, so their text can be read', same == 0, same)
        await pg.screenshot(path='ho_so_vo_hoc.png'); await save_dlg()
        want = {'hoi': 1, 'dh': ['Cầu hẹp'] + [''] * 7, 'by': {'Tiểu Bạch': {'phai': 'Cái Bang', 'vk': 'Kiếm', 'hoc': [{'n': 'Tam Bộ Dư', 'h': 0}, {'n': 'Vô Tướng Tâm Pháp', 'h': 3}]}, 'Mạc Thiên Hành': {'vk': 'Tay không', 'hoc': [{'n': 'Hồi Triều Bát Chưởng', 'h': 0}]}}}
        got = await ev(DATA); check('5 fields are stored apart', got == want, got)
        check('the story act is not the 📚 Hồi of the film structure', await ev("S.frames.every(f => !f.act)"))
        await ev("undo()"); await pg.wait_for_timeout(300); g = await ev(DATA); check('undo takes the character and place data back in one step', g['by'] == {'Tiểu Bạch': {}, 'Mạc Thiên Hành': {}} and not any(g['dh']), g)
        await ev("redo()"); await pg.wait_for_timeout(700); g = await ev(DATA); check('redo', g == want, g)

        # 2. the warning
        kinh = "vhWarnings().map(w => [w.lv, w.i])"
        check('no force, no warning', await ev(kinh) == [])
        await ev("fvWrite([{ i: 1, e: fvNorm({ k: 'dust', g: _t.blue, j: 'footL' }) }, { i: 2, e: fvNorm({ k: 'aura', g: _t.red }) }], [], false)")
        check('foot dust, and force from somebody else: no warning', await ev(kinh) == [])
        await ev("fvWrite([{ i: 3, e: fvNorm({ id: 'kk', k: 'beam', g: _t.blue, to: _t.red }) }], [], false)")
        check('force effect by Tiểu Bạch: red, at the right frame', await ev(kinh) == [['red', 3]], await ev(kinh))
        await ev("fvWrite([], ['kk'], false)")
        await ev("(async()=>{ const f = S.frames[5]; f.fv = undefined; await zcSet(_t.blue, { id: 'z1', at: f.id, ms: 0, ch: 0.2, side: 'R', tg: null, dir: 1, sp: W, r: 20, col: '#7fd8ff', re: {}, v: 0.8, seed: 1 }); })()"); await pg.wait_for_timeout(600)
        check('🔮 blast by Tiểu Bạch: red, at the right frame', await ev(kinh) == [['red', 5]], await ev(kinh))
        check('the message right after placing it', 'Tiểu Bạch phát kình ở Hồi I' in await ev("vhNote()"))
        res = await ev("(async()=>{ const o = []; for (const h of [undefined, 2, 5, 1]) { S.ser = h ? { hoi: h } : null; o.push(vhWarnings().map(w => w.lv)); } return o; })()")
        check('act not chosen: yellow reminder · acts II, V: nothing · act I: red', res == [['yel'], [], [], ['red']], res)
        check('✅ the check before export lists it', await ev("pfCheck().then(L => L.filter(q => q.vh).length)") == 1)
        await ev("(()=>{ window._g = 'wait'; pfGate().then(v => { window._g = v; }); })()"); await pg.wait_for_selector('.dlg .pfRow.red'); t = await pg.inner_text('.dlg')
        check('export asks first', 'phát kình ở Hồi I' in t and 'Vẫn xuất' in t, t); await pg.screenshot(path='ho_so_vo_hoc_canh_bao.png')
        await pg.click('.dlg [data-pfgo]'); await pg.wait_for_function("_g !== 'wait'"); check('Tới chỗ đó: goes to the frame, export stops', await ev("S.cur") == 5 and not await ev("_g"))
        await open_dlg(); check('the dialog shows it too', 'phát kình' in await pg.inner_text('#vhWarn')); await pg.uncheck('#vhTB'); check('not Tiểu Bạch (own choice beats the name): no warning', await pg.inner_text('#vhWarn') == '')
        await pg.click('.dlg .btns >> text=Huỷ'); check('Huỷ changes nothing', await ev(DATA) == want)

        # 3. save + reopen, copy of the scene, ZIP, Kho
        pics = await ev("TT.keep('a')"); await ev("saveBeforeLeaving(true)"); pid = await ev("curProjId"); await pg.reload(); await pg.wait_for_function("typeof S !== 'undefined' && S.frames.length === 8", timeout=20000); await pg.wait_for_timeout(800)
        check('reload: same data, same warning', await ev("curProjId") == pid and await ev(DATA) == want and await ev(kinh) == [['red', 5]], await ev(DATA))
        for f in ('r25_fixture', 'tuong_thich'): await ev(open(os.path.join(ASSETS, f + '.js'), encoding='utf-8').read())
        await ev("TT.keep('b')"); await ev("(()=>{ exportZip(); })()"); await pg.wait_for_selector('.dlg >> text=Lưu file ZIP', timeout=60000)
        async with pg.expect_download() as d: await pg.click('.dlg .btns >> text=Lưu file ZIP')
        z = os.path.join(OUT, 'ho_so_vo_hoc.zip'); await (await d.value).save_as(z); await pg.wait_for_timeout(300); await open_zip(z); await ev("TT.keep('c')")
        check('ZIP: same data, same warning, same pictures', await ev(DATA) == want and await ev(kinh) == [['red', 5]] and await ev("TT.diff('b', 'c')") == 0, await ev(DATA))
        kho = await ev("""(async()=>{ const P = fvPeople().find(q => q.name === 'Tiểu Bạch'), id = P.root.id; await charLibStore(charParts(P.root), 'TB', { link: false }); const L = (await idbGet('char-lib')) || [], had = new Set(ppRoots().map(p => p.id)); await charLibAdd(L[L.length - 1].id || L[0].id); const n = ppRoots().find(p => !had.has(p.id)); return n && vhNorm(n.vh); })()""")
        check('🧍 Kho carries sect, weapon and arts', kho == want['by']['Tiểu Bạch'], kho)
        await ev("undo()"); await pg.wait_for_timeout(500)

        # 4. a real export of the reopened project (the user says "Vẫn xuất")
        await ev("(()=>{ window._r = 'run'; exportVideo({ msg: () => {}, isCancelled: () => false }).then(r => { window._r = r; }, e => { window._r = String(e); }); })()"); await pg.wait_for_function("_r !== 'run'", timeout=120000)
        v = await ev("(async()=>{ if (!_r || !_r.blob) return _r; const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(_r.blob); await new Promise(z => { v.onloadeddata = z; v.onerror = z; setTimeout(z, 8000); }); return { size: _r.blob.size, w: v.videoWidth, h: v.videoHeight, ext: _r.ext, film: frameStartTimes()[S.frames.length] }; })()")
        print('video', v); check('the exported video opens at the project size', isinstance(v, dict) and v['w'] == 960 and v['h'] == 540 and v['size'] > 5000, v)

        # 5. a project written by an older version of the app
        await open_zip(os.path.join(ASSETS, 'tuong_thich_v1.zip')); g = await ev(DATA)
        check('old project: opens, every new field empty, no warning', g['hoi'] == 0 and not any(g['dh']) and len(g['by']) == 2 and all(x == {} for x in g['by'].values()) and await ev("vhWarnings().length") == 0, g)
        await ev("TT.keep('o')"); await open_dlg(); await save_dlg(); check('opening the dialog and saving nothing writes nothing', await ev("!S.ser && S.frames.every(f => !f.dh) && S.pp.parts.every(p => !p.vh)"))
        await open_dlg(); await pg.select_option('#vhHoi', '1'); await pg.fill('#vhPhai', 'Đường Môn'); await save_dlg(); await ev("TT.keep('o2')")
        check('old project can take the new data, pictures do not change', await ev("vhHoi()") == 1 and await ev("TT.diff('o', 'o2')") == 0)
        bad = await ev("[null, 3, 'x', [], { hoc: 'a', phai: 5, tb: 'yes' }, { hoc: [null, { n: '' }, { n: 'A', h: 99 }] }].map(v => vhNorm(v))")
        check('damaged data is dropped, not an error', bad == [{}, {}, {}, {}, {}, {'hoc': [{'n': 'A', 'h': 0}]}], bad)
        await ev("(()=>{ S.ser = { name: 'Phim', ep: 1, hoi: 2 }; stDialog(); })()"); await pg.fill('#stSer', ''); await pg.fill('#stEp', ''); await pg.click('.dlg .btns .primary'); check('clearing the film name keeps the story act', await ev("vhHoi()") == 2)
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await open_dlg(); w = await ev("(()=>{ const d = document.querySelector('.dlg').getBoundingClientRect(), b = document.querySelector('#vhBody'); return d.left >= 0 && d.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1; })()"); check('fits a portrait tablet', w)
        await pg.screenshot(path='ho_so_vo_hoc_doc.png'); print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
