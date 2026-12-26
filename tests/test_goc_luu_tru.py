import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, base64, io, json, zipfile
from playwright.async_api import async_playwright
from PIL import Image, ImageChops
# R1 bước 6: nhân vật nhiều góc qua lưu + mở lại, ZIP thật (nút Xuất ZIP), nhân bản dự án / nhân vật, xoá 1 góc, ZIP và dự án cũ
PORT = 9969
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c, info=''):
    print(('OK  ' if c else 'FAIL') + ' ' + name + (f'  {info}' if info != '' and not c else ''))
    if not c: fails.append(name)

HELP = r"""
// everything that must survive: groups, trees, joints, limits, layer order, pictures, constraints + poses of every frame
window.viewState = () => ({
  groups: FrameStudioViews.list().map(g => ({ id: g.id, name: g.name, mirror: g.mirrorEnabled, v: g.views.map(v => [v.angle, v.type, v.rootId, v.parts]) })),
  parts: S.pp.parts.map(p => { const m = ppPartMeta(p); return { ...m, alts: (p.alts || []).length, w: p.c.width, h: p.c.height }; }).sort((a, b) => a.id < b.id ? -1 : 1),
  frames: S.frames.map(f => ({ id: f.id, dur: f.dur, pp: f.pp, off: (f.lip && f.lip.off) || null, ppK: f.ppK || null, cam: f.cam || null })) });
// real pixels of frame i, as the player / export draws it
window.shot = async i => { const f = S.frames[i]; await ensureLoaded(f); await ensureLoaded(bgOf(f)); const c = makeCanvas(); drawFrameBase(c.getContext('2d'), f, 1); return c.toDataURL('image/png'); };
// broken references inside / between characters
window.badRefs = () => { const ids = new Set(S.pp.parts.map(p => p.id)), bad = [];
  if (ids.size !== S.pp.parts.length) bad.push('duplicate id');
  for (const p of S.pp.parts) { if (p.parent && !ids.has(p.parent)) bad.push('parent ' + p.name); if (p.clipTo && ppCharOf(ppPart(p.clipTo)) !== ppCharOf(p)) bad.push('clipTo ' + p.name); if (p.tg && (!ppPart(p.tg.id) || (p.parent && ppCharOf(ppPart(p.tg.id)) !== ppCharOf(p)))) bad.push('tg ' + p.name); }
  return bad; };
window.shownOf = g => S.frames.map(f => ppRoots().filter(r => r.vw && r.vw.g === g && !ppOffAt(f, r.id)).map(r => r.vw.k));
"""
SETUP = r"""(async () => {
  for (let i = 0; i < 3; i++) { const f = newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f); }
  buildStrip(); updateFrameUI(); setTool('puppet'); await selectFrame(0);
  for (const body of ['#d02828', '#2850c8', '#208050', '#c08020', '#804080']) await kitAdd({ ...kitOpt, body });
  const R = ppRoots(), size = [15, 12, 10, 10, 10];
  for (let i = 0; i < 5; i++) {
    const r = R[i], arm = lyrParts(r.id).find(p => p.role === 'armL'), head = lyrParts(r.id).find(p => p.role === 'head');
    for (let k = 0; lyrParts(r.id).length < size[i]; k++) {   // each angle gets its own number of extra pieces, hung in its own way
      const par = i === 0 ? head : arm, c = makeCanvas(30, 30), x = c.getContext('2d'); x.fillStyle = ['#111', '#fc0', '#0cc', '#f0f', '#0a0'][k % 5]; x.fillRect(0, 0, 30, 30);
      const q = { id: newId(), name: 'Phụ kiện ' + k, role: '', parent: par.id, z: par.z + 0.01 * (k + 1), ox: par.px - 60 + k * 32, oy: par.py - 40, px: par.px - 45 + k * 32, py: par.py - 25, c, alts: [] };
      await encodePart(q); S.pp.parts.push(q);
    }
    ppRenormZ();
    arm.px += i * 5; arm.al = [-30 - i * 10, 60 + i * 5];
  }
  // references inside the front view: 🎯 one accessory follows the head, 👕😀 a set, 🎭 a mask
  const F = lyrParts(R[0].id), acc = F.filter(p => p.name.startsWith('Phụ kiện')), head = F.find(p => p.role === 'head');
  ppSel = acc[0].id; if (!tgLink(acc[0], head.id, 'both')) return { error: 'tgLink' };
  acc[1].clipTo = head.id;
  R[0].sets = [{ id: 'setA', name: 'Cười', k: 'face', v: { [charRid(head)]: 0 } }];
  for (const f of S.frames) for (const r of R) ppOffSet(f, r.id, 0);
  await vwSetGroup(R[0].id, { front: R[0].id, sideR: R[1].id, back: R[2].id }, 'Đệ tử');
  await vwSetGroup(R[3].id, { front: R[3].id, sideR: R[4].id }, 'Sư phụ');
  await ppSnapStep(() => { for (const f of S.frames) for (const [r, dx] of [[R[0], -260], [R[1], -200], [R[2], -230], [R[3], 260], [R[4], 260]]) ppQ(f, r.id).dx = dx; });
  const g = R[0].vw.g, g2 = R[3].vw.g, id = i => S.frames[i].id;
  // a stick held by the back view's hand (attached there first), a hat that follows its head, and a face picture per angle
  const mk = async (name, col, w, h, x, y) => { const c = makeCanvas(w, h), k = c.getContext('2d'); k.fillStyle = col; k.fillRect(0, 0, w, h); const q = { id: newId(), name, lname: name, role: '', parent: null, z: 0, ox: x, oy: y, px: x + w / 2, py: y + h / 2, c, alts: [] }; await encodePart(q); ppPushChar([q]); return q; };
  const stick = await mk('Gậy', '#7a3b00', 16, 260, 300, 250), hat = await mk('Nón', '#00a0a0', 120, 30, 340, 60), role = (r, k) => lyrParts(r.id).find(p => p.role === k);
  await selectFrame(3); for (const r of [R[0], R[1]]) ppOffSet(S.frames[3], r.id, 1); ppOffSet(S.frames[3], R[2].id, 0);
  if (!tgLink(stick, role(R[2], 'foreR').id, 'both') || !tgLink(hat, role(R[2], 'head').id, 'pos')) return { error: 'props' };
  for (const [r, col] of [[R[0], '#f00'], [R[1], '#0f0'], [R[2], '#00f']]) { const p = role(r, 'head'), c = makeCanvas(p.c.width, p.c.height), x = c.getContext('2d'); x.drawImage(p.c, 0, 0); x.fillStyle = col; x.fillRect(p.c.width / 2 - 20, p.c.height / 2, 40, 14); const alt = { c, dx: 0, dy: 0, name: 'Cười' }; await encodeHolder(alt); p.alts = [...(p.alts || []), alt]; for (const f of S.frames) ppQ(f, p.id).v = p.alts.length; }
  ppOffSet(S.frames[3], R[2].id, 1); ppOffSet(S.frames[3], R[0].id, 0); await selectFrame(0);
  const a = await FrameStudioViews.switchAt(g, 90, id(1), 'frame'), b = await FrameStudioViews.switchAt(g, 180, id(2), 'from');
  if (!a.ok || !b.ok) return { error: [a, b] };
  await ppSnapStep(() => { const f = S.frames[1], arm = lyrParts(R[1].id).find(p => p.role === 'armR'); ppQ(f, arm.id).r = 35; ppMarkKey(f, arm.id); });
  await selectFrame(0); ppSel = R[0].id; S.projName = 'Phim đa góc'; updateProjLabel(); ppSyncBar(); await saveNow();
  return { g, g2, roots: R.map(r => r.id), props: [stick.id, hat.id], counts: R.map(r => lyrParts(r.id).length) };
})()"""

def img(u): return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB')
def diff(a, b):   # share of pixels that changed visibly
    d = ImageChops.difference(img(a), img(b)).convert('L').point(lambda v: 255 if v > 24 else 0); return d.histogram()[255] / (d.width * d.height)
def norm(s): return json.dumps(s, sort_keys=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        async def boot():
            await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(900)
            if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
            await pg.evaluate(HELP)
        shots = lambda: pg.evaluate("(async () => { const o = []; for (let i = 0; i < S.frames.length; i++) o.push(await shot(i)); return o; })()")
        def same(name, A, B): d = [diff(x, y) for x, y in zip(A, B)]; ok(name, len(A) == len(B) and max(d) < 0.001, d)
        await boot()
        await pg.evaluate("createProject(1280, 720, 'Phim đa góc')")
        st = await pg.evaluate(SETUP); print(st)
        ok('3 angles with 15 / 12 / 10 pieces', not st.get('error') and st['counts'][:3] == [15, 12, 10]); g, g2, R = st['g'], st['g2'], st['roots']
        ok('one angle per frame', await pg.evaluate("g => shownOf(g)", g) == [['front'], ['sideR'], ['back'], ['back']])
        S0 = await pg.evaluate("viewState()"); P0 = await shots()
        ok('angles really look different (PNG)', diff(P0[0], P0[1]) > 0.01 and diff(P0[1], P0[2]) > 0.01)

        # 1. save, close the page, open again
        pid = await pg.evaluate("curProjId"); await boot(); await pg.wait_for_timeout(500)
        ok('reopened the same project', await pg.evaluate("curProjId") == pid)
        ok('reload keeps groups, joints, trees, poses', norm(await pg.evaluate("viewState()")) == norm(S0)); same('reload draws the same pictures', P0, await shots())

        # 2. the real ZIP button, then the real import
        async def export():
            await pg.evaluate("window.deliverFile = async blob => { window.__zip = blob; return true; }; void exportZip()")
            await pg.click('.ov:last-child .btns >> text=Lưu file ZIP', timeout=30000); await pg.wait_for_function("window.__zip")
            u = await pg.evaluate("new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(window.__zip); window.__zip = null; })")
            return base64.b64decode(u.split(',')[1])
        async def imp(data, name):
            old = await pg.evaluate("curProjId")
            await pg.evaluate("([d, n]) => importZip(new File([Uint8Array.from(atob(d), c => c.charCodeAt(0))], n))", [base64.b64encode(data).decode(), name])
            await pg.wait_for_timeout(300); return await pg.evaluate("curProjId") != old
        z1 = await export()
        ok('ZIP opens as a new project', await imp(z1, 'da-goc.zip'))
        ok('ZIP keeps every ID link, joint, pose', norm(await pg.evaluate("viewState()")) == norm(S0)); same('ZIP draws the same pictures', P0, await shots())
        ok('no broken reference after ZIP', await pg.evaluate("badRefs()") == [])
        r = await pg.evaluate("g => FrameStudioViews.switchAt(g, 0, S.frames[1].id, 'frame')", g)
        ok('angles still switch after ZIP', r.get('ok') and await pg.evaluate("g => shownOf(g)[1]", g) == ['front'])
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300); ok('undo after ZIP', await pg.evaluate("g => shownOf(g)[1]", g) == ['sideR'])

        # 3. duplicate the open project right after an edit that is not saved yet
        zid = await pg.evaluate("saveNow().then(() => curProjId)")
        await pg.evaluate("g => FrameStudioViews.rename(g, 'Đệ tử áo đỏ')", g)
        await pg.evaluate("void projectsDialog()"); await pg.click(f'.prow[data-id="{zid}"] [data-pa=dup]')
        cid = None
        for _ in range(50):
            cid = await pg.evaluate("projIndex().then(L => (L.find(p => p.name.endsWith('(bản sao)')) || {}).id || null)")
            if cid: break
            await pg.wait_for_timeout(100)
        SZ = await pg.evaluate("viewState()"); await pg.wait_for_timeout(300)
        await pg.click(f'.prow[data-id="{cid}"] [data-pa=open]'); await pg.wait_for_function("id => curProjId === id && !document.querySelector('.ov')", arg=cid)
        SC = await pg.evaluate("viewState()")
        ok('project copy has the unsaved last edit', SC['groups'][0]['name'] == 'Đệ tử áo đỏ' or SC['groups'][1]['name'] == 'Đệ tử áo đỏ'); ok('project copy is complete', norm(SC) == norm(SZ)); same('project copy draws the same pictures', P0, await shots())
        await pg.evaluate("async g => { await FrameStudioViews.unlink(g, 90); await saveNow(); }", g)
        await pg.evaluate("id => openProject(id)", zid)
        ok('editing the copy leaves the original alone', norm(await pg.evaluate("viewState()")) == norm(SZ))

        # 4. duplicate a character: whole group → 🧍 Kho → back into the same project
        n0 = await pg.evaluate("S.pp.parts.length"); keep = await pg.evaluate("viewState()")
        rec = await pg.evaluate("async r => { await selectFrame(0); const o = await vwLibSave(r, 'Đệ tử áo đỏ'), rec = await charRecOf(o.id); window.__kho = o.id; return { n: rec.parts.length, uniq: new Set(rec.parts.map(q => q.id)).size }; }", R[0])
        ok('kho record holds 37 pieces, unique IDs', rec == {'n': 37, 'uniq': 37}, rec)
        await pg.evaluate("charLibAdd(window.__kho)"); await pg.wait_for_timeout(400)
        G = await pg.evaluate("FrameStudioViews.list().map(g => ({ id: g.id, name: g.name, n: g.views.filter(v => v.type === 'independent').map(v => v.parts) }))"); new = [x for x in G if x['id'] not in (g, g2)]
        ok('copy = a new group with its own ID, same name', len(new) == 1 and new[0]['name'] == 'Đệ tử áo đỏ' and new[0]['n'] == [15, 12, 10], G)
        ok('copy links only to its own pieces', await pg.evaluate("badRefs()") == [], await pg.evaluate("badRefs()"))
        links = "g => { const r = ppRoots().find(q => q.vw && q.vw.g === g && q.vw.k === 'front'), P = lyrParts(r.id), h = P.find(p => p.role === 'head'); return { tg: P.filter(p => p.tg).map(p => p.tg.id === h.id), clip: P.filter(p => p.clipTo).map(p => p.clipTo === h.id), set: r.sets && Object.keys(r.sets[0].v).every(k => k === charRid(h)), al: P.find(p => p.role === 'armL').al }; }"
        g3 = new[0]['id'] if new else g
        ok('🎯 attach, 🎭 mask, 😀 set, 📐 limits follow the copy', await pg.evaluate(links, g3) == {'tg': [True], 'clip': [True], 'set': True, 'al': [-30, 60]}, await pg.evaluate(links, g3))
        after = await pg.evaluate("viewState()"); ids = {q['id'] for q in keep['parts']}
        strip = lambda s: norm([{k: v for k, v in q.items() if k not in ('z', 'cmp')} for q in s['parts'] if q['id'] in ids])
        ok('the original character is untouched', strip(after) == strip(keep) and len(after['parts']) == n0 + 37)
        # the same kho entry again, and its clone: every copy is its own group with its own pieces
        two = await pg.evaluate('''async () => {
          histFlush(); await charLibAdd(window.__kho); histFlush(); const c = await cmClone(window.__kho), e = (await charLib()).find(x => x.id === c.id); await charLibAdd(c.id);
          const L = FrameStudioViews.list(), ids = S.pp.parts.map(p => p.id);
          return { groups: L.length, gids: new Set(L.map(g => g.id)).size, dup: ids.length - new Set(ids).size, views: e.views, names: L.slice(-2).map(g => g.name).sort(), bad: badRefs(), cm: ppRoots().some(r => r.cm), shown: L.every(g => shownOf(g.id).every(k => k.length === 1)) };
        }''')
        ok('added twice + kho clone: separate groups, no shared piece', two == {'groups': 5, 'gids': 5, 'dup': 0, 'views': 3, 'names': ['Đệ tử áo đỏ', 'Đệ tử áo đỏ (bản sao)'], 'bad': [], 'cm': False, 'shown': True}, two); await pg.wait_for_timeout(600)
        await pg.evaluate("undo()"); await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('undo removes only the added copies', await pg.evaluate("FrameStudioViews.list().length") == 3, await pg.evaluate("FrameStudioViews.list().length"))
        # the copy becomes an angle of a group with the original it came from: same kho piece IDs twice, saved again
        rec2 = await pg.evaluate("""async ([g, g3]) => {
          const a = ppRoots().find(q => q.vw && q.vw.g === g && q.vw.k === 'front'), b = ppRoots().find(q => q.vw && q.vw.g === g3 && q.vw.k === 'front');
          await FrameStudioViews.unlink(g3, 0); await FrameStudioViews.link(g, 45, b.id);
          const o = await vwLibSave(a.id, 'Trùng'), rec = await charRecOf(o.id), ids = new Set(rec.parts.map(q => q.id)), m = new Map(rec.parts.map(q => [q.id, q]));
          const root = q => { while (q.parent) q = m.get(q.parent); return q.id; }, sizes = {}; for (const q of rec.parts) { const k = m.get(root(q)).vw.k; sizes[k] = (sizes[k] || 0) + 1; }
          const bad = rec.parts.filter(q => (q.tg && root(m.get(q.tg.id)) !== root(q)) || (q.sets && !Object.keys(q.sets[0].v).every(k => m.get(k) && root(m.get(k)) === q.id))).length;
          return { uniq: ids.size === rec.parts.length, sizes, bad };
        }""", [g, g3])
        ok('two angles made from one kho character do not mix', rec2 == {'uniq': True, 'sizes': {'front': 15, 'q34R': 15, 'sideR': 12, 'back': 10}, 'bad': 0}, rec2)

        # 5. delete one angle (🗑 cả nhân vật on that angle)
        await imp(z1, 'xoa-goc.zip'); await pg.evaluate("setTool('puppet')")
        await pg.evaluate("async r => { await selectFrame(2); ppSel = r; ppSyncBar(); void document.querySelector('#ppDel').click(); }", R[2]); await pg.wait_for_timeout(300)
        ok('the root piece of an angle cannot be pulled out alone', await pg.locator('.ov .danger').count() == 0 and await pg.evaluate("r => !!ppPart(r)", R[2]))
        feet = "([i, r]) => [vwBox, vwStand].map(fn => fn(S.frames[i], r))"; f0 = await pg.evaluate(feet, [2, R[2]])
        await pg.evaluate("void document.querySelector('#ppDelChar').click()"); await pg.click('.ov:last-child .btns .danger'); await pg.wait_for_timeout(700)
        D = await pg.evaluate("viewState()"); f1 = await pg.evaluate(feet, [2, R[0]])
        ok('deleted angle is gone, others whole', sorted(len([1 for q in D['parts'] if q['id'] == r]) for r in R) == [0, 1, 1, 1, 1] and len(D['parts']) == 49)
        dead = {q['id'] for q in S0['parts']} - {q['id'] for q in D['parts']}
        ok('no dead ID left in any frame', len(dead) == 10 and not [i for i in dead if i in json.dumps(D['frames'])] and not [q['name'] for q in D['parts'] if (q.get('tg') or {}).get('id') in dead])
        held = await pg.evaluate("ids => [2, 3].map(i => ids.map(id => { const q = ppPart(id), P = S.frames[i].pp, t = tgOn(q, P) && ppPart((P[id] || {}).viewTarget || tgOf(q, P).id); return t && ppRoots().find(r => lyrParts(r.id).includes(t)).id; }))", st['props'])
        ok('stick and hat move to the remaining angle', held == [[R[0], R[0]]] * 2, held)
        ok('no empty frame: another angle takes its place', await pg.evaluate("g => shownOf(g)", g) == [['front'], ['sideR'], ['front'], ['front']], await pg.evaluate("g => shownOf(g)", g))
        ok('standing on the same spot', any(abs(p['x'] - q['x']) < 2 and abs(p['y'] - q['y']) < 2 for p, q in zip(f0, f1)), [f0, f1])
        PD = await shots(); ok('frames of the other angles unchanged (PNG)', max(diff(P0[0], PD[0]), diff(P0[1], PD[1])) < 0.001 and diff(P0[2], PD[2]) > 0.01)
        ok('the other character is unchanged', await pg.evaluate("g => shownOf(g)", g2) == [['front']] * 4)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500); same('undo brings the angle back', P0, await shots()); ok('undo restores the links', norm(await pg.evaluate("viewState()")) == norm(S0))
        await pg.evaluate("redo()"); await pg.wait_for_timeout(500); same('redo deletes it again', PD, await shots())
        z2 = await export(); await imp(z2, 'sau-xoa.zip'); ok('ZIP after deleting an angle', norm(await pg.evaluate("viewState()")) == norm(D)); same('…draws the same', PD, await shots())

        # 6. files made before multi-angle: the same ZIP without vw, and with the first {g, k} form
        def old(edit):
            src = zipfile.ZipFile(io.BytesIO(z1)); out = io.BytesIO()
            with zipfile.ZipFile(out, 'w') as w:
                for n in src.namelist():
                    d = src.read(n)
                    if n == 'timing.json': t = json.loads(d); edit(t); d = json.dumps(t).encode()
                    w.writestr(n, d)
            return out.getvalue()
        def noviews(t):
            for q in t['puppet']['parts']:
                for k in ('vw', 'sets', 'smart'): q.pop(k, None)
        def legacy(t):
            for q in t['puppet']['parts']:
                if q.get('vw'): q['vw'] = {'g': q['vw']['g'], 'k': q['vw']['k']}
        ok('old ZIP without angles opens', await imp(old(noviews), 'cu.zip'))
        o = await pg.evaluate("({ groups: FrameStudioViews.list(), n: S.pp.parts.length, roots: ppRoots().length, off: S.frames.map(f => f.lip && f.lip.off) })")
        ok('…as plain characters, nothing lost', o['groups'] == [] and o['n'] == 59 and o['roots'] == 7 and o['off'] == [f['off'] for f in S0['frames']])
        same('…draws the same pictures', P0, await shots())
        ok('…and can get angles now', await pg.evaluate("async R => { await vwSetGroup(R[0], { front: R[0], sideR: R[1] }, 'Mới'); await saveNow(); return FrameStudioViews.list().length; }", R) == 1)
        ok('ZIP of the first angle format opens', await imp(old(legacy), 'goc-cu.zip'))
        L = await pg.evaluate("viewState()"); ok('…groups and pieces kept', [[x['id'], [v for v in x['v'] if v[1] == 'independent']] for x in L['groups']] == [[x['id'], [v for v in x['v'] if v[1] == 'independent']] for x in S0['groups']] and len(L['parts']) == 59 and all(x['mirror'] for x in L['groups']) and [270, 'mirrored'] in [v[:2] for v in L['groups'][0]['v']], [x['v'] for x in L['groups']])
        same('…draws the same pictures', P0, await shots())
        await pg.evaluate("saveNow()"); lid = await pg.evaluate("curProjId"); await boot(); await pg.wait_for_timeout(400)
        ok('old-format project reopens from the device', await pg.evaluate("curProjId") == lid and norm(await pg.evaluate("viewState()")) == norm(L))
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(300); await pg.screenshot(path='goc_luu_tru_nhan_vat.png')
        for i in range(3): img(P0[i]).save(f'goc_luu_tru_f{i + 1}.png'); img(PD[i]).save(f'goc_luu_tru_xoa_f{i + 1}.png')
        await b.close()
        print('ERR', errs)
        if fails: print('FAILED', fails)
        if fails or errs: sys.exit(1)
asyncio.run(main())
