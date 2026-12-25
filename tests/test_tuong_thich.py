import os, sys, glob, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9874'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 📦 Tương thích (docs/tuong-thich.md): the small sample project (2 fighters, 3 stances, 2 hand shapes, 2 swords, 1 clash sound, locks)
# survives: open OFFLINE → save as a copy → export ZIP → import again. Every tests/assets/tuong_thich_v*.zip (files written by older
# versions of the app) still opens with the same picture. A project without the newer fields still opens. No saved field is left out of the ZIP.
# TT_WRITE=<path.zip> python3 tests/test_tuong_thich.py  → writes a new sample file (never overwrite an old v<N>: add the next one).
SMALL = 60   # pixels per frame that may differ (edge smoothing of another Chrome version)
LISTED = ['size', 'durs', 'layers', 'locks', 'sounds', 'clash']   # written next to each kept file
def same(a, b, skip=()):   # names of what changed between two TT.snap()
    return [k for k in a if k not in skip and json.dumps(a[k], sort_keys=True) != json.dumps(b.get(k), sort_keys=True)]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':1180,'height':820}, accept_downloads=True); pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok, more=''):
            print(name, ok, more if not ok else '')
            if not ok: errs.append('FAIL ' + name)
        async def helpers():
            for f in ('r25_fixture', 'tuong_thich'): await pg.evaluate(open(os.path.join(ASSETS, f + '.js'), encoding='utf-8').read())
        async def save_zip(path):
            await pg.evaluate("(()=>{ exportZip(); })()"); await pg.wait_for_selector('.dlg >> text=Lưu file ZIP', timeout=60000)
            async with pg.expect_download() as d: await pg.click('.dlg .btns >> text=Lưu file ZIP')
            await (await d.value).save_as(path); await pg.wait_for_timeout(200)
        async def open_zip(path):   # the real file field of Menu → Tệp → Mở từ ZIP
            old = await pg.evaluate("curProjId"); await pg.set_input_files('#zipFile', path); await pg.click('.dlg .btns .primary')
            await pg.wait_for_function("old => curProjId !== old && !document.querySelector('.ov .dlg')", arg=old, timeout=60000); await pg.wait_for_timeout(300)
        await pg.goto('http://localhost:9874/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await helpers()

        # 1. the sample scene itself
        await pg.evaluate("TT.build()"); s0 = await pg.evaluate("TT.snap()"); await pg.evaluate("TT.keep('built')")
        check('sample: 2 fighters + 2 swords', [n for n, _ in s0['layers']] and sorted(n for n, _ in s0['layers']) == sorted(['Vai xanh', 'Vai đỏ', 'Kiếm xanh', 'Kiếm đỏ']), s0['layers'])
        check('sample: 3 stances', sorted(q['name'] for q in s0['poses']) == sorted(['Thủ', 'Đâm', 'Đỡ']))
        check('sample: 2 hand pictures locked by id on every frame (sword hand + free hand)', all(len(h) == 2 and all(sorted(v[k].split('#')[0] for k in 'LR') == ['grip', 'sword'] and '#' in v['L'] and '#' in v['R'] for v in h.values()) for h in s0['locks']['hands']))
        check('sample: hand pictures have a name, a grip point and front fingers', sorted(a['name'] for L in s0['hands'] for a in L) == ['Tay kiếm do', 'Tay kiếm xanh', 'Tay phụ do', 'Tay phụ xanh'] and all('gx' in a['ps'] and a['ps']['fr'] for L in s0['hands'] for a in L if a['ps']['sh'] == 'grip'))
        hits = [c for c in s0['contacts'] if c[0] == 'block']
        check('sample: 1 clash sound, placed by the app where the two blades meet', len(s0['sounds']) == len(hits) == 1 and s0['sounds'][0][0] == 'kxclang' and abs(s0['sounds'][0][1] - hits[0][2]) < 0.002 and s0['clash'][0] and await pg.evaluate("TT.crossed(2)") and not await pg.evaluate("TT.crossed(0)"), [s0['sounds'], s0['contacts']])
        check('sample: sword marks, a turn by hand and a contact choice are in the data', await pg.evaluate("S.pp.parts.filter(p => p.prop && p.prop.t).length === 2 && S.frames[7].pp[TT.swordRed].tgh.tw === 8 && !!S.frames[4].kb.ok"))
        check('sample: locks (layers, elbow and knee limits, pinned foot)', len(s0['locks']['layers']) == 2 and len(s0['locks']['limits']) == 2 and all(len(x) == 1 for x in s0['locks']['pins']))
        check('sample: the picture really changes', await pg.evaluate("TT.spread('built')") > 2000)
        # the parts of a project that used to be left out of the ZIP: own poses (above), tracing picture, vector rig + stroke ids
        fresh = os.path.join(OUT, 'tuong_thich.zip'); await save_zip(fresh)
        if os.environ.get('TT_WRITE'):
            import shutil; to = os.environ['TT_WRITE']; shutil.copy(fresh, to)
            json.dump({**{k: s0[k] for k in LISTED}, 'stances': [q['name'] for q in s0['poses']]}, open(to[:-4] + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print('wrote', to)
        check('sample file is small (< 3 MB)', os.path.getsize(fresh) < 3e6, os.path.getsize(fresh))

        # 2. offline: the server is gone, the installed app opens from its own cache
        await pg.evaluate("navigator.serviceWorker.ready.then(()=>1)"); await pg.reload(); await pg.wait_for_timeout(1200)
        srv.kill(); srv.wait(); await pg.reload(); await pg.wait_for_function("typeof S !== 'undefined' && S.frames.length > 0", timeout=20000); await pg.wait_for_timeout(1200)
        gone = await pg.evaluate("fetch('./khong-co-' + Date.now()).then(()=>false, ()=>true)")
        check('offline: the server is really gone and the app is open', gone); await helpers()

        files = [fresh] + sorted(glob.glob(os.path.join(ASSETS, 'tuong_thich_v*.zip')))
        check('at least one file from an older version is kept in tests/assets', len(files) > 1)
        for path in files:
            nm = 'fresh' if path == fresh else os.path.basename(path)
            await open_zip(path); s1 = await pg.evaluate("TT.snap()"); await pg.evaluate("TT.keep('open')")
            await pg.evaluate("async b64 => { const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); await TT.keepZip('inzip', new Blob([u])) }", __import__('base64').b64encode(open(path, 'rb').read()).decode())
            n = await pg.evaluate("TT.diff('inzip', 'open')"); check(f'{nm}: opens offline, every frame looks as when it was exported', 0 <= n <= SMALL, n)
            if path == fresh: check('fresh: nothing lost (layers, order, poses, hands, locks, sound, frame data)', not same(s0, s1), same(s0, s1))
            else:
                want = json.load(open(path[:-4] + '.json', encoding='utf-8')); got = {k: [q['name'] for q in s1['poses']] if k == 'stances' else s1[k] for k in want}
                check(f'{nm}: layers, sound, stances and locks as listed next to the file', got == want, got)
            # save as another project (📁 Dự án → Nhân bản), open the copy
            id1 = await pg.evaluate("(async()=>{ await saveBeforeLeaving(true); return curProjId })()")
            await pg.evaluate("(()=>{ projectsDialog(); })()"); await pg.click(f'.prow[data-id="{id1}"] [data-pa="dup"]'); await pg.wait_for_timeout(700)
            id2 = await pg.evaluate("(async()=>{ const L = await projIndex(); return L[L.length - 1].id })()"); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
            check(f'{nm}: the copy is another project', id2 != id1); await pg.evaluate("id => openProject(id).then(()=>1)", id2)
            s2 = await pg.evaluate("TT.snap()"); await pg.evaluate("TT.keep('copy')"); check(f'{nm}: copy = original', not same(s1, s2) and await pg.evaluate("TT.diff('open', 'copy')") == 0, same(s1, s2))
            # export the copy, import it again
            z2 = os.path.join(OUT, 'tuong_thich_2.zip'); await save_zip(z2); await open_zip(z2); s3 = await pg.evaluate("TT.snap()"); await pg.evaluate("TT.keep('again')")
            check(f'{nm}: exported + imported again = same data and pictures', not same(s1, s3) and await pg.evaluate("TT.diff('open', 'again')") == 0, same(s1, s3))
        await pg.screenshot(path='tuong_thich.png')

        # 3. the ZIP is a full backup: tracing picture, vector rig, stroke ids
        await pg.evaluate("""(async()=>{ await createProject(540, 960, 'Nét'); const f = curFrame(); f.vec.push({ id: 'st1', c: '#111', w: 6, pts: [{x:100,y:100},{x:200,y:300}] }); f.ver++; S.rig = { J: { hip: {x:1,y:2} }, face: { eyes: ['st1'], mouth: [], brows: [] } };
          const c = makeCanvas(60, 40); c.getContext('2d').fillRect(5, 5, 30, 20); await setRef(c); REF.cx = 123; REF.opacity = 0.6; })()""")
        z3 = os.path.join(OUT, 'tuong_thich_3.zip'); await save_zip(z3); await open_zip(z3)
        r = await pg.evaluate("({ st: S.frames[0].vec.map(s=>s.id), rig: S.rig, ref: REF.c && [REF.c.width, REF.cx, REF.opacity] })")
        check('ZIP keeps the tracing picture, the vector rig and the stroke ids it points to', r['st'] == ['st1'] and r['rig']['face']['eyes'] == ['st1'] and r['ref'] == [60, 123, 0.6], r)

        # 4. every field the app saves is also in the ZIP and read back (this is what breaks when a new field is added in one place only)
        miss = await pg.evaluate("""(async()=>{
          await saveBeforeLeaving(true); const rec = await idbGet('project:' + curProjId), z = await new Promise(r => { const mk = makeZip; makeZip = fs => { makeZip = mk; r(fs); return mk(fs); }; exportZip(); });
          const t = JSON.parse(new TextDecoder().decode(z.find(f => f.name === 'timing.json').data)), fr = t.frames[0], out = [];
          const as = { dur: 'duration_ms', bgId: 'bg_layer', cam: 'cam_key', col: 'color_layer', png: 'char_layer', vec: 'vector' }, top = { v: 'version', W: 'width', H: 'height', bgs: 'backgrounds', name: 'projectName', pp: 'puppet', audio: 'media', bgVideo: 'media', pip: 'media' };
          const has = (fn, k) => new RegExp('[{,\\\\s]' + k + '\\\\s*[:,}]').test(String(fn));
          for (const k of new Set([...H_FKEYS, ...Object.keys(rec.frames[0])])) { if (!(k in rec.frames[0])) out.push('lưu:' + k); if (rec.frames[0][k] !== undefined && !((as[k] || k) in fr)) out.push('xuất ZIP:' + k); if (!has(importZip, k)) out.push('nhập ZIP:' + k); if (!has(loadProjectData, k)) out.push('mở dự án:' + k); }
          for (const k in rec) if (k !== 'cur' && !((top[k] || k) in t)) out.push('xuất ZIP (dự án):' + k);
          return out; })()""")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        check('no saved field is missing in the ZIP or when opening', miss == [], miss)

        # 5. old projects: drop newer fields one by one, then all at once
        await pg.evaluate("async b64 => { window._z = await readZip(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])) }", __import__('base64').b64encode(open(fresh, 'rb').read()).decode())
        res = await pg.evaluate("""(async()=>{
          const dec = new TextDecoder(), enc = new TextEncoder(), src = dec.decode(_z.get('timing.json')), t0 = JSON.parse(src), bad = [], realToast = toast; let said = ''; toast = m => { said = String(m); };
          const keep = { frame: ['index', 'file', 'char_layer', 'bg_layer', 'duration_ms', 'pp'], part: ['id', 'name', 'role', 'parent', 'z', 'ox', 'oy', 'px', 'py', 'file', 'alts'], alt: ['file', 'dx', 'dy'], top: ['app', 'projectName', 'version', 'width', 'height', 'frames', 'backgrounds', 'puppet'] };
          const open = async (t, name) => { said = ''; const files = [..._z].filter(([n]) => n !== 'timing.json').map(([n, data]) => ({ name: n, data })); files.push({ name: 'timing.json', data: enc.encode(JSON.stringify(t)) }); let e = '';
            try { await importZip(new File([makeZip(files)], 'cu.zip')); if (!said.startsWith('Đã mở')) e = said; else if (S.frames.length !== 8 || S.pp.parts.length !== t.puppet.parts.length) e = 'thiếu hình'; else { await TT.shots(); const c = makeCanvas(), x = c.getContext('2d'); for (let i = 0; i < 8; i += 3) { const cv = makeCanvas(); drawFrameBase(cv.getContext('2d'), S.frames[i], bgOf(S.frames[i])); drawFrameFx(x, i, cv, 0.05, 0.05); }; } } catch (er) { e = String(er); } if (e) bad.push(name + ': ' + e); };
          const strip = (t, where, ks) => { const L = where === 'top' ? [t] : where === 'frame' ? t.frames : where === 'part' ? t.puppet.parts : t.puppet.parts.flatMap(p => p.alts); for (const o of L) for (const k of ks || Object.keys(o).filter(k => !keep[where].includes(k))) delete o[k]; return t; };
          const alt0 = t0.puppet.parts.find(p => p.alts.length).alts[0], used = { top: t0, frame: t0.frames[3], part: Object.assign({}, ...t0.puppet.parts.map(p => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null)))), alt: alt0 }; let n = 0;
          for (const w in used) for (const k in used[w]) if (!keep[w].includes(k) && used[w][k] !== null) { await open(strip(JSON.parse(src), w, [k]), w + '.' + k); n++; }
          const t = JSON.parse(src); for (const w in keep) strip(t, w); await open(t, 'bản cũ nhất'); await TT.keep('old'); await saveBeforeLeaving(true);
          const id = curProjId, same = await (async () => { await createProject(540, 960, 'x'); await openProject(id); await TT.keep('old2'); return TT.diff('old', 'old2'); })();
          // the same old project as a record of the device (no ZIP)
          const rec = await idbGet('project:' + id); for (const f of rec.frames) for (const k in f) if (!['id', 'dur', 'bgId', 'png', 'vec', 'pp'].includes(k)) delete f[k]; for (const k in rec) if (!['v', 'W', 'H', 'cur', 'bgs', 'name', 'frames', 'pp'].includes(k)) delete rec[k]; for (const p of rec.pp.parts) for (const k in p) if (![...keep.part, 'png'].includes(k)) delete p[k];
          await createProject(540, 960, 'y'); await idbPut('project:' + id, rec); const ok = await openProject(id); await TT.keep('old3'); const d3 = TT.diff('old', 'old3'); await saveBeforeLeaving(true);
          // fields from a NEWER version of the app do not stop it from opening
          const f2 = JSON.parse(src); f2.tuongLai = { a: 1 }; f2.frames.forEach(f => { f.moi = [1]; }); f2.puppet.parts.forEach(p => { p.moi = { x: 1 }; }); await open(f2, 'bản mới hơn'); toast = realToast;
          return { bad, n, same, ok, d3, spread: TT.spread('old') }; })()""")
        print('fields dropped one by one:', res['n'])
        check('old file without a newer field opens (each field, then all of them; also a file from a newer version)', res['bad'] == [] and res['n'] > 15, res)
        check('old project saved + reopened looks the same', res['same'] == 0, res['same'])
        check('old project record on the device opens and looks the same', res['ok'] and res['d3'] == 0, res['d3'])
        print('ERR', errs)
        await b.close()
asyncio.run(main()); srv.kill()
