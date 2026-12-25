import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9812'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Frame VL B1 · "Lưu và phục hồi" (docs/2.5d-chia-viec.md): the 🏟 stage (stage.js, f.lip.stg) survives every way a
# project is stored or copied. Same pan scene as tests/test_do_truot_san.py (SETUP read from that file).
# State compared at every step (_snap): per frame the horizon hy, reference line ry, who stands on the floor (on),
# per-person shadow (ns), and per person on the floor X / Z / H + the foot anchor on screen, the far → near draw
# order (equal Z keeps the user's z order), and a small picture of the characters (shadow included).
#  1. undo / redo: stage off → undo = same state, redo = off again; a jump (H) undo / redo
#  2. ⧉ duplicate the scene: the copy has the same stage; changing the copy's stage leaves the original alone
#  3. save → reload the page → open the project: same state
#  4. 💾 ZIP out → ZIP in: same state
#  5. project ⧉ Nhân bản, change the copy, delete the copy (trash + purge): the original still opens with the same state
#  6. an old project without stage (no lip.stg): opening / ZIP keeps the old layout pixel for pixel, no stg appears
src = open(os.path.join(HERE, 'test_do_truot_san.py'), encoding='utf-8').read()
SETUP = re.search(r'SETUP = r"""(.*?)"""', src, re.S).group(1)

COMMON = r"""(() => {
  window._roots = f => { const P = ppPoseFor0(f), M = ppMats(P), o = stgOrder(ldOrder([...S.pp.parts].sort((a, b) => a.z - b.z), M), M), r = []; o.forEach(p => { const k = ppCharOf(p) || p.id; if (r[r.length - 1] !== k) r.push(k); }); return r; };
  window._feet = (rid, f) => { const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P); return stgFoot(rid, M, P); };
  window._moveFoot = (rid, x, y, f) => { const ft = _feet(rid, f), q = ppQ(f, rid); q.dx = (q.dx || 0) + x - ft.x; q.dy = (q.dy || 0) + y - ft.y; f.ver++; };
  // small grey picture of all characters (with the 🌑 shadows) at frame f, 320 × 180
  window._pic = f => { const c = makeCanvas(W, H), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); drawPuppet(x, ppPoseFor0(f), f.lip);
    const s = makeCanvas(320, 180), y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, 320, 180); const d = y.getImageData(0, 0, 320, 180).data, o = [];
    for (let i = 0; i < d.length; i += 4) o.push(Math.round((d[i] + d[i + 1] + d[i + 2]) / 3)); return o; };
  window._snap = async (from = 0, to = S.frames.length) => {
    const out = [];
    for (let i = from; i < to; i++) { const f = S.frames[i]; await ensureLoaded(f); const st = stgOf(f), row = { id: f.id, stg: null, ppl: {}, order: _roots(f), pic: _pic(f) };
      if (st) { row.stg = { hy: st.hy, ry: st.ry, on: Object.keys(st.on || {}).sort(), ns: Object.keys(st.ns || {}).sort(), sd: st.sd === 0 ? 0 : 1 };
        for (const rid of row.stg.on) { const v = stgXZH(f, rid), P = ppPoseFor0(f), M = ppMats(P), d = STG_ON.get(M), g = d && d.get(rid);
          row.ppl[rid] = v && { X: +v.X.toFixed(2), Z: +v.Z.toFixed(2), H: +(+v.H).toFixed(2), foot: g ? [+g.x.toFixed(2), +g.y.toFixed(2), +g.s.toFixed(4)] : null }; } }
      out.push(row); }
    return out;
  };
  window._parts = () => S.pp.parts.map(p => p.id).sort();
  window._waitSaved = async () => { histFlush(); clearTimeout(saveT); await saveProject(); for (let k = 0; k < 50 && saving; k++) await new Promise(r => setTimeout(r, 100)); };
  return true;
})()"""

def picd(x, y): return sum(1 for p, q in zip(x, y) if abs(p - q) > 6)   # pixels that changed

def diff(a, b, tol_pic=12):
    """list of differences between two _snap results (pictures: number of pixels that changed by > 6 grey levels)"""
    out = []
    if len(a) != len(b): return ['frame count %d vs %d' % (len(a), len(b))]
    for i, (x, y) in enumerate(zip(a, b)):
        for k in ('stg', 'ppl', 'order'):
            if x[k] != y[k]: out.append('frame %d %s: %s vs %s' % (i + 1, k, json.dumps(x[k])[:300], json.dumps(y[k])[:300]))
        d = picd(x['pic'], y['pic'])
        if d > tol_pic: out.append('frame %d picture differs by %.2f' % (i + 1, d))
    return out

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1366, 'height': 1024}, accept_downloads=True)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9812/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        info = await pg.evaluate(SETUP); print('scene', info)
        await pg.evaluate(COMMON)
        ids = await pg.evaluate("_T"); A, B = ids['A'], ids['B']

        # ---- 6a. an old project (no stage): remember the plain layout before anything is turned on
        old = await pg.evaluate("_snap()")
        if any(r['stg'] for r in old): errs.append('the new scene should start without a stage')
        old_pid = await pg.evaluate("(async () => { await _waitSaved(); return curProjId; })()")

        # ---- the staged project: A and B on the floor at the SAME depth (order = z), B without shadow, A jumps on frame 2
        await pg.evaluate("(async () => { await createProject(1280, 720, 'VL B1 sân khấu'); })()")
        await pg.evaluate(SETUP); await pg.evaluate(COMMON)
        ids = await pg.evaluate("_T"); A, B = ids['A'], ids['B']
        await pg.evaluate(f"""(async () => {{ for (const f of S.frames) {{ await ensureLoaded(f); const a = _feet('{A}', f); _moveFoot('{B}', a.x + W * 0.32, a.y, f); }}
          await stgSet({{ hy: Math.round(H * 0.4), ry: Math.round(H * 0.8), on: {{ '{A}': 1, '{B}': 1 }}, ns: {{ '{B}': 1 }} }});
          const f = S.frames[1]; await ppSnapStep(() => {{ ppQ(f, '{A}').gh = 90; f.ver++; }}); await selectFrame(0); }})()""")
        S0 = await pg.evaluate("_snap()")
        r0 = S0[0]
        print('stage', r0['stg'], 'order', r0['order'], 'people', r0['ppl'])
        if not r0['stg'] or r0['stg']['on'] != sorted([A, B]) or r0['stg']['ns'] != [B]: errs.append('stage not set as asked: %s' % r0['stg'])
        if abs(r0['ppl'][A]['Z'] - r0['ppl'][B]['Z']) > 0.5: errs.append('A and B should stand at the same depth: %s' % r0['ppl'])
        zA, zB = await pg.evaluate(f"[ppPart('{A}').z, ppPart('{B}').z]")
        if (r0['order'].index(A) < r0['order'].index(B)) != (zA < zB): errs.append('equal depth must keep the z order: %s z %s/%s' % (r0['order'], zA, zB))
        if S0[1]['ppl'][A]['H'] != 90: errs.append('A should jump H = 90 on frame 2: %s' % S0[1]['ppl'][A])
        if S0[1]['ppl'][A]['foot'][1] != S0[0]['ppl'][A]['foot'][1]: errs.append('the floor anchor (shadow spot) stays on the floor when A jumps: %s / %s' % (S0[0]['ppl'][A], S0[1]['ppl'][A]))
        if not diff(S0[1:2], S0[0:1]): errs.append('jumping should lift A in the picture')
        if not diff(S0, old): errs.append('the stage should change the picture (sanity)')
        # the picture check must see one person's shadow: B's shadow on (ns empty) vs off
        sh = await pg.evaluate("(() => { const f = S.frames[0], lip = { ...f.lip, stg: { ...f.lip.stg, ns: {} } }, g = { ...f, lip }; return _pic(g); })()")
        print('picture diff, B shadow on/off %d px' % picd(sh, r0['pic']))
        if picd(sh, r0['pic']) <= 12 * 4: errs.append('the picture compare is too weak to see a shadow: %d' % picd(sh, r0['pic']))

        # ---- 1. undo / redo
        await pg.evaluate("(async () => { await stgSet(null); histFlush(); })()")
        off = await pg.evaluate("_snap()")
        if any(r['stg'] for r in off): errs.append('stage off should clear every frame of the scene')
        await pg.evaluate("(async () => { await undo(); histFlush(); })()")
        d = diff(await pg.evaluate("_snap()"), S0)
        if d: errs.append('undo of stage off: %s' % d[:4])
        await pg.evaluate("(async () => { await redo(); histFlush(); })()")
        if any(r['stg'] for r in await pg.evaluate("_snap()")): errs.append('redo should turn the stage off again')
        await pg.evaluate("(async () => { await undo(); histFlush(); })()")
        # the jump step: undo → H 0, redo → 90
        await pg.evaluate(f"(async () => {{ const f = S.frames[1]; await ppSnapStep(() => {{ ppQ(f, '{A}').gh = 140; f.ver++; }}); histFlush(); }})()")
        h1 = (await pg.evaluate("_snap(1, 2)"))[0]['ppl'][A]['H']
        await pg.evaluate("(async () => { await undo(); histFlush(); })()")
        h0 = (await pg.evaluate("_snap(1, 2)"))[0]['ppl'][A]['H']
        await pg.evaluate("(async () => { await redo(); histFlush(); await undo(); histFlush(); })()")
        print('H edit / undo', h1, h0)
        if h1 != 140 or h0 != 90: errs.append('H undo: %s → %s' % (h1, h0))
        d = diff(await pg.evaluate("_snap()"), S0)
        if d: errs.append('after the undo / redo round trip: %s' % d[:4])

        # ---- 2. duplicate the scene (shotsDialog ⧉ path: select scene, mselDuplicate, new scene start)
        await pg.evaluate("""(async () => { const s = sceneList()[0]; sceneNames(); sceneSelect(s); await mselDuplicate(); const i0 = mselIdx()[0];
          S.frames[i0].scene = s.name + ' (2)'; mselEnd(); buildStrip(); histFlush(); })()""")
        n = await pg.evaluate("S.frames.length"); print('frames after scene copy', n)
        if n != 6: errs.append('duplicating the 3-frame scene should give 6 frames: %d' % n)
        dup = await pg.evaluate("_snap()")
        orig_ids = [r['id'] for r in S0]
        if [r['id'] for r in dup[:3]] != orig_ids or len({r['id'] for r in dup}) != 6: errs.append('the copy needs new frame ids')
        for i in range(3):
            for k in ('stg', 'ppl', 'order'):
                if dup[i + 3][k] != S0[i][k]: errs.append('copy frame %d %s differs from the original: %s vs %s' % (i + 1, k, dup[i + 3][k], S0[i][k]))
        same_obj = await pg.evaluate("S.frames[0].lip.stg === S.frames[3].lip.stg || S.frames[0].lip.stg.on === S.frames[3].lip.stg.on")
        if same_obj: errs.append('the copy must not share the stage object with the original')
        # edit the copy: other horizon, only A on the floor, A shadow off; and move B in the copy
        await pg.evaluate(f"""(async () => {{ await selectFrame(3); await stgSet({{ hy: Math.round(H * 0.3), ry: Math.round(H * 0.85), on: {{ '{A}': 1 }}, ns: {{ '{A}': 1 }} }});
          const f = S.frames[4]; await ppSnapStep(() => {{ ppQ(f, '{A}').gh = 30; f.ver++; }}); histFlush(); await selectFrame(0); }})()""")
        both = await pg.evaluate("_snap()")
        d = diff(both[:3], S0)
        if d: errs.append('editing the copy changed the original: %s' % d[:4])
        if both[3]['stg'] == S0[0]['stg'] or both[4]['ppl'][A]['H'] != 30: errs.append('the copy edit did not apply: %s / %s' % (both[3]['stg'], both[4]['ppl']))
        # back to the original scene only: undo the two copy edits and the duplicate (so the next checks use S0)
        S1 = both

        # ---- 3. save → reload page → open
        pid = await pg.evaluate("(async () => { await _waitSaved(); return curProjId; })()")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate(COMMON)
        cur = await pg.evaluate("curProjId"); print('reopened', cur == pid)
        if cur != pid: await pg.evaluate(f"openProject('{pid}')"); await pg.wait_for_timeout(800)
        await pg.evaluate("(async () => { for (const p of S.pp.parts) if (!p.c && typeof ensurePartCanvas === 'function') await ensurePartCanvas(p); })()")
        R = await pg.evaluate("_snap()")
        d = diff(R, S1)
        print('reload diffs', d[:4])
        if d: errs.append('after reload: %s' % d[:6])

        # ---- 4. ZIP out → in
        await pg.evaluate("()=>{ window._mz = makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
        for _ in range(60):
            if await pg.evaluate("!!window._zip"): break
            await pg.wait_for_timeout(250)
        await pg.evaluate("(async () => { const z = await window._zip; window._zipB = z instanceof Blob ? z : new Blob([z]); })()")
        await pg.wait_for_timeout(500)
        await pg.evaluate("(async () => { await importZip(new File([window._zipB], 'b1.zip')); })()"); await pg.wait_for_timeout(1500)
        await pg.evaluate(COMMON)
        zid = await pg.evaluate("curProjId")
        if zid == pid: errs.append('ZIP import should open as a new project')
        Z = await pg.evaluate("_snap()")
        d = diff(Z, S1)
        print('zip diffs', d[:4])
        if d: errs.append('after ZIP: %s' % d[:6])

        # ---- 5. project ⧉ Nhân bản → edit the copy → delete the copy → the original is intact
        cp = await pg.evaluate(f"""(async () => {{ const id = '{pid}', p = await idbGet('project:' + id), nid = newId(); p.name = (p.name || 'Dự án') + ' (bản sao)';
          await copyProjectBlobs(id, nid, p); await idbPut('project:' + nid, p); const L = await projIndex(); L.push({{ ...L.find(x => x.id === id), id: nid, name: p.name, updated: Date.now() }}); await idbPut('projects', L); return nid; }})()""")
        await pg.evaluate(f"openProject('{cp}')"); await pg.wait_for_timeout(1000); await pg.evaluate(COMMON)
        C = await pg.evaluate("_snap()")
        d = diff(C, S1)
        if d: errs.append('the project copy differs: %s' % d[:4])
        await pg.evaluate(f"""(async () => {{ await selectFrame(0); await stgSet({{ hy: Math.round(H * 0.2), ry: Math.round(H * 0.9), on: {{ '{B}': 1 }} }});
          const f = S.frames[0]; await ensureLoaded(f); const bg = bgOf(f); await ensureLoaded(bg); bg.canvas.getContext('2d').fillRect(0, 0, 50, 50); bg.ver++; f.ver++; scheduleSave(); await _waitSaved(); }})()""")
        await pg.evaluate(f"(async () => {{ await openProject('{pid}'); }})()"); await pg.wait_for_timeout(800); await pg.evaluate(COMMON)
        d = diff(await pg.evaluate("_snap()"), S1)
        if d: errs.append('editing the project copy changed the original: %s' % d[:4])
        await pg.evaluate(f"(async () => {{ await projTrash('{cp}'); await trashPurge('{cp}'); }})()")
        gone = await pg.evaluate(f"(async () => !(await idbGet('project:{cp}')))()")
        if not gone: errs.append('the purged copy should be gone')
        await pg.reload(); await pg.wait_for_timeout(1500); await pg.evaluate(COMMON)
        if await pg.evaluate("curProjId") != pid: await pg.evaluate(f"openProject('{pid}')"); await pg.wait_for_timeout(800)
        F = await pg.evaluate("_snap()")
        d = diff(F, S1)
        print('after deleting the copy', d[:4])
        if d: errs.append('deleting the copy lost something of the original: %s' % d[:6])
        bgok = await pg.evaluate("(async () => { for (const f of S.frames) { await ensureLoaded(f); const bg = bgOf(f); await ensureLoaded(bg); if (!bg.canvas) return false; const d = bg.canvas.getContext('2d').getImageData(0, 0, 40, 40).data; if (d[0] < 100) return 'copy edit leaked'; } return true; })()")
        if bgok is not True: errs.append('original background after deleting the copy: %s' % bgok)

        # ---- 6b. the old project (no stage) opens with the same layout, and stays without stage through ZIP
        await pg.evaluate(f"(async () => {{ await openProject('{old_pid}'); }})()"); await pg.wait_for_timeout(800); await pg.evaluate(COMMON)
        O = await pg.evaluate("_snap()")
        d = diff(O, old)
        if d: errs.append('old project layout changed: %s' % d[:4])
        await pg.evaluate("()=>{ window._zip = null; exportZip(); }")
        for _ in range(60):
            if await pg.evaluate("!!window._zip"): break
            await pg.wait_for_timeout(250)
        await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'old.zip')); })()"); await pg.wait_for_timeout(1500)
        await pg.evaluate(COMMON)
        O2 = await pg.evaluate("_snap()")
        d = diff(O2, old)
        if d: errs.append('old project through ZIP: %s' % d[:4])
        if any(r['stg'] for r in O2): errs.append('an old project must not get a stage')

        await pg.evaluate(f"(async () => {{ await openProject('{pid}'); await selectFrame(1); }})()"); await pg.wait_for_timeout(800)
        await pg.screenshot(path='vl_b1.png')
        print('ERR', errs)
        await b.close()

asyncio.run(main())
