import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, io, subprocess, time
from PIL import Image, ImageChops
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9951'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🤖 FrameStudioViews (char-views-api.js): an outside tool drives multi-angle characters with JSON commands and stable IDs.
# Reading / plan / previewImage change nothing; previewImage = the real picture after the switch; every write = 1 undo step;
# bad input = {ok: false, error: {code}} and an untouched project; text is never run as code. Landscape and portrait.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
def pic(r, name=None):
    im = Image.open(io.BytesIO(base64.b64decode(r['image']['dataUrl'].split(',')[1]))).convert('RGB')
    if name: im.save(name)
    return im
def diff(a, b): return sum(1 for d in ImageChops.difference(a, b).convert('L').tobytes() if d > 24) / (a.width * a.height)
# everything the project holds that an edit could touch + the undo stack
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur,ppSel,S.pp.parts.map(p=>p.tip||null)]);})()"

async def run(p, W, H):
    b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    pg = await b.new_page(viewport={'width':1280,'height':800} if W > H else {'width':800,'height':1180}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    async def api(fn, *a): return await pg.evaluate("async([fn,a])=>JSON.parse(JSON.stringify(await FrameStudioViews[fn](...a)))", [fn, list(a)])
    async def code(fn, *a): r = await api(fn, *a); return 'ok' if r.get('ok') else r['error']['code'] if r['error']['message'] else 'no message'
    async def settle(): await pg.evaluate("histFlush()"); await pg.wait_for_timeout(500)
    async def state(): return await pg.evaluate(STATE)
    await pg.goto('http://localhost:9951/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
    await pg.evaluate("([w,h])=>createProject(w,h)", [W, H]); await pg.wait_for_function(f"W==={W}&&H==={H}")
    ok(await api('list') == [] and (await api('frames'))['frames'][0]['views'] == [], f'{W}x{H}: project without multi-angle characters: empty lists')
    await pg.evaluate("""(async()=>{for(let k=0;k<5;k++){const f=newFrameObj(S.bgs[0].id); S.frames.push(f); loaded.push(f);} buildStrip(); updateFrameUI(); setTool('puppet'); await selectFrame(0);
      for(const c of ['#d02020','#2050d0','#20a040','#e0b010','#8030c0']) await kitAdd({...kitOpt, body:c, pat:'plain'});
      const R=ppRoots(); R.forEach((r,i)=>{r.lname=['Đỏ','Xanh','Lục','Vàng','Tím'][i];});
      for(const f of S.frames) { for(const r of R.slice(3)) ppQ(f,r.id).dx=W*0.28; ppQ(f,R[2].id).dx=-W*0.28; } histFlush(); scheduleSave(); })()"""); await pg.wait_for_timeout(900); await settle()

    ch = await api('candidates'); ids = [c['rootId'] for c in ch]; red, blue, green, yellow, purple = ids
    ok(len(set(ids)) == 5 and [c['name'] for c in ch][:2] == ['Đỏ','Xanh'] and all(c['parts'] >= 10 for c in ch), 'candidates(): every free rigged character with a stable root ID')
    if H > W:   # the full example of docs/rig-r1-api.md runs as written; each of its 3 writes is one undo step
        md = open(os.path.join(ROOT, 'docs', 'rig-r1-api.md'), encoding='utf-8').read(); js = md.split('## Ví dụ đầy đủ')[1].split('```js')[1].split('```')[0]
        n0 = await pg.evaluate("undoStack.length"); r = await pg.evaluate("async()=>{" + js + "}")
        ok(r['done']['ok'] and r['now']['angle'] == 90 and len(r['missing']) == 6 and len(r['bones']) >= 10 and r['shot']['image']['width'] == 480 and r['plan']['affectedFrames'] == 5, 'the example in the docs works')
        ok(await pg.evaluate("undoStack.length") == n0 + 3, 'create, link, switch = 3 undo steps')
        for _ in range(3): await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok(await api('list') == [], 'three undos remove them'); await settle()
    # create
    cmd = {'command':'create','name':'Đệ tử','views':[{'angle':0,'rootId':red}]}
    s0 = await state(); pl = await api('plan', cmd)
    ok(pl['ok'] and pl['after'] == [{'angle':0,'kind':'front','rootId':red}] and await state() == s0, 'plan(create): says what will be, changes nothing')
    A = (await api('apply', cmd))['groupId']; B = (await api('createGroup', 'Sư phụ', [{'angle':0,'rootId':yellow},{'angle':180,'rootId':purple}]))['groupId']
    g = await api('get', A)
    ok(A != B and g['name'] == 'Đệ tử' and g['availableAngles'] == [0] and not g['mirrorEnabled'], 'a logical character can start with one angle; mirror is off until asked for')
    # link: plan, occupied, twice, other group
    ok((await api('plan', {'command':'link','groupId':A,'angle':90,'rootId':blue}))['remainingViews'] == 2 and (await api('get', A))['availableAngles'] == [0], 'plan(link) changes nothing')
    ok((await api('link', A, 90, blue))['ok'] and (await api('get', A))['availableAngles'] == [0, 90], 'link 90°')
    ok([await code('link', A, 90, green), await code('link', A, 180, blue), await code('link', A, 180, purple)] == ['ANGLE_OCCUPIED','ROOT_ALREADY_ASSIGNED','ROOT_LINKED'], 'link refuses a taken angle, a root used twice, a root of another character')
    # read
    g = await api('get', A); ok(g['missingAngles'] == [45,135,180,225,270,315] and next(v for v in g['views'] if v['angle'] == 270)['type'] == 'missing', 'missing angles; 270° is not faked while mirror is off')
    await api('setMirroring', A, True); g = await api('get', A); c = await api('check', A)
    ok(g['mirroredAngles'] == [270] and 270 in g['missingAngles'] and c['mirrorableAngles'] == [270] and not c['complete'], 'mirror on: 270° is marked mirrored, still missing as an own drawing')
    piv = await pg.evaluate("(id)=>{const p=lyrParts(id)[2]; p.px+=7; p.al=[-30,40]; return p.id;}", blue); await settle()
    before = await state(); s90 = await api('skeleton', A, 90); s0k = await api('skeleton', A, 0)
    part = next(q for q in s90['parts'] if q['id'] == piv); allid = {q['id'] for q in s90['parts']}
    ok(part['limits'] == [-30,40] and part['length'] > 0 and all(q['parentId'] is None or q['parentId'] in allid for q in s90['parts']) and not allid & {q['id'] for q in s0k['parts']}, 'skeleton(): own tree, pivots, limits per angle, no shared parts')
    await api('frames'); await api('help'); await api('check', B); await api('viewImage', A, 90)
    ok(await state() == before, 'reading leaves no trace (no edit, no undo step, no remembered tip)')
    await pg.evaluate("(id)=>{const p=ppPart(id); p.px-=7; delete p.al;}", piv); await settle()
    # rename changes only the label
    await api('rename', A, 'Đại đệ tử <b>x</b>'); ok((await api('get', A))['name'] == 'Đại đệ tử <b>x</b>' and [x['id'] for x in await api('list')] == [A, B], 'rename: same ID, the name is plain text')

    # switch: true picture first, then apply
    F = [f['id'] for f in (await api('frames'))['frames']]
    def shown(fr, gid): return [next(v['angle'] for v in f['views'] if v['groupId'] == gid) for f in fr['frames']]
    await settle(); before = await state(); sw = {'command':'switch','groupId':A,'angle':90,'frameId':F[2],'scope':'from'}
    t0 = await pg.evaluate("S.frames[2].thumb.toDataURL()")
    pv = await api('previewImage', A, 90, F[2], {'width':360}); ok((await api('plan', sw))['affectedFrameIds'] == F[2:], 'plan(switch, from): the frames that will change'); await pg.wait_for_timeout(700)
    ok(pv['ok'] and pv['fromAngle'] == 0 and await state() == before and shown(await api('frames'), A) == [0]*6, 'previewImage: project, undo stack and timeline untouched')
    ok(await pg.evaluate("S.frames[2].thumb.toDataURL()") == t0, 'previewImage does not leak into the frame thumbnail')
    SHOT = "async(i)=>{const c=makeCanvas(),b=makeCanvas(); await renderFinalFrame(c.getContext('2d'),i,b); const o=makeCanvas(360,Math.round(360*H/W)),x=o.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(c,0,0,o.width,o.height); return {image:{dataUrl:o.toDataURL('image/png')}};}"
    old = pic(await pg.evaluate(SHOT, 2), f'goc_api_truoc_{W}x{H}.png'); n0 = await pg.evaluate("undoStack.length")
    r = await api('apply', sw); await pg.wait_for_timeout(500)
    new = pic(await pg.evaluate(SHOT, 2), f'goc_api_sau_{W}x{H}.png'); want = pic(pv, f'goc_api_xem_truoc_{W}x{H}.png')
    ok(r['ok'] and diff(old, new) > 0.004 and diff(want, new) < 0.001, f'the preview picture is what apply gives ({diff(old,new):.3f} changed, {diff(want,new):.5f} off)')
    fr = await api('frames'); warn = (await api('check', A))['warnings'] + (await api('check', B))['warnings']
    ok(shown(fr, A) == [0,0,90,90,90,90] and shown(fr, B) == [0]*6 and not any(w['code'] == 'OVERLAP' for w in warn), 'from frame 3 on: 90°, one angle per frame, the other character untouched')
    ok(await pg.evaluate("undoStack.length") == n0 + 1, 'one undo step')
    await pg.evaluate("undo()"); await pg.wait_for_timeout(500); a = shown(await api('frames'), A); await pg.evaluate("redo()"); await pg.wait_for_timeout(500)
    ok(a == [0]*6 and shown(await api('frames'), A) == [0,0,90,90,90,90], 'undo and redo')
    # a later change stays: "from" stops where the user already set another angle
    r = await api('switchAt', A, 270, F[0], 'from')
    ok(r['affectedFrameIds'] == F[:2] and r['mirrored'] and r['warning'] and shown(await api('frames'), A) == [270,270,90,90,90,90], '"from" stops at the next change already on the timeline; mirrored angle gives a warning')
    await pg.evaluate("mselOn=true; msel.clear(); msel.add(S.frames[5].id)")
    r = await api('switchAt', A, 0, F[3]); await pg.evaluate("mselOn=false; msel.clear()")
    ok(r['affectedFrameIds'] == [F[3]] and shown(await api('frames'), A) == [270,270,90,0,90,90], 'one frame only, whatever is ticked in the app')
    n0 = await pg.evaluate("undoStack.length"); r = await api('switchAt', A, 0, F[3])
    ok(r['ok'] and r['unchanged'] and await pg.evaluate("undoStack.length") == n0, 'asking for the angle already shown: ok, nothing changes')
    # commands sent without waiting run one after the other
    r = await pg.evaluate("([A,B,f])=>Promise.all([FrameStudioViews.switchAt(A,90,f),FrameStudioViews.switchAt(B,180,f),FrameStudioViews.switchAt(A,0,f)])", [A, B, F[5]]); fr = await api('frames')
    ok(all(x['ok'] for x in r) and shown(fr, A)[5] == 0 and shown(fr, B) == [0,0,0,0,0,180], 'commands sent together are queued; two characters turn independently')

    # replace / unlink keep the source characters
    r = await api('replace', A, 90, green)
    ok(r['ok'] and r['detachedRootId'] == blue and next(v for v in (await api('get', A))['views'] if v['angle'] == 90)['rootId'] == green and any(c['rootId'] == blue for c in await api('candidates')), 'replace: new drawing for 90°, the old character stays in the project')
    ok(await code('unlink', A, 270) == 'VIEW_MISSING', 'a mirrored angle is not a link')
    await api('unlink', A, 90); g = await api('get', A); ok(g['ok'] and g['availableAngles'] == [0], 'unlink down to one angle keeps the character and its ID')
    r = await api('unlink', A, 0); ok(r['remainingViews'] == 0 and await code('get', A) == 'GROUP_NOT_FOUND' and {c['rootId'] for c in await api('candidates')} == {red, blue, green}, 'unlink the last one: the group ends, no character is deleted')
    await pg.evaluate("undo()"); await pg.wait_for_timeout(500); ok((await api('get', A))['availableAngles'] == [0], 'undo brings the group back with the same ID')

    # bad input
    await settle(); before = await state(); f = F[0]
    bad = [(['get','nope'],'GROUP_NOT_FOUND'),(['get',None],'GROUP_NOT_FOUND'),(['skeleton',B,45],'VIEW_MISSING'),(['skeleton',B,None],'INVALID_ANGLE'),(['skeleton',B,'0'],'INVALID_ANGLE'),(['skeleton',B,[]],'INVALID_ANGLE'),
        (['switchAt',B,44,f],'INVALID_ANGLE'),(['switchAt',B,180,'x'],'FRAME_NOT_FOUND'),(['switchAt',B,180,0],'FRAME_NOT_FOUND'),(['switchAt',B,180,f,'all'],'INVALID_SCOPE'),(['switchAt',B,90,f],'VIEW_MISSING'),
        (['link',B,90,'x'],'ROOT_NOT_FOUND'),(['link',B,90,part['id']],'ROOT_NOT_FOUND'),(['replace',B,90,green],'VIEW_MISSING'),(['rename',B,'  '],'INVALID_NAME'),(['rename',B,'x'*61],'INVALID_NAME'),(['setMirroring',B,'yes'],'INVALID_BOOLEAN'),
        (['createGroup','A',[]],'INVALID_ARGUMENT'),(['createGroup','A',[None]],'INVALID_ARGUMENT'),(['createGroup','A',[{'angle':0,'rootId':green},{'angle':0,'rootId':blue}]],'ANGLE_OCCUPIED'),(['createGroup','A',[{'angle':0,'rootId':green},{'angle':90,'rootId':green}]],'ROOT_ALREADY_ASSIGNED'),
        (['createGroup','A',[{'angle':0,'rootId':yellow}]],'ROOT_LINKED'),(['apply','window.HACK=1'],'INVALID_ARGUMENT'),(['apply',None],'INVALID_ARGUMENT'),(['apply',{'command':'constructor'}],'INVALID_COMMAND'),(['apply',{'command':'switch','groupId':B}],'INVALID_ARGUMENT'),
        (['apply',{'command':'unlink','groupId':B,'angle':0,'code':'window.HACK=1'}],'INVALID_ARGUMENT'),(['previewImage',B,180,f,{'pose':'x'}],'INVALID_POSE'),(['previewImage',B,180,f,{'width':'9'}],'INVALID_ARGUMENT'),(['viewImage',B,0,{'size':1e9}],'INVALID_ARGUMENT')]
    got = [await code(*a) for a, _ in bad]; ok(got == [w for _, w in bad], 'each bad input has its own error code: ' + str([(a, g, w) for (a, w), g in zip(bad, got) if g != w]))
    ok(await pg.evaluate("FrameStudioViews.apply({command:'rename',groupId:%r,name:()=>1}).then(r=>r.error.code)" % B) == 'INVALID_ARGUMENT', 'a function inside a command is refused')
    ok(await state() == before and await pg.evaluate("window.HACK===undefined"), 'refused commands change nothing and no text is run')
    await pg.evaluate("action={kind:'x'}"); r = await code('rename', B, 'Z'); await pg.evaluate("action=null"); ok(r == 'BUSY', 'BUSY while the user is dragging')
    # a hidden character: switch says so, show brings back one angle on that frame only
    await pg.evaluate("([a,b,f])=>{for(const r of [a,b]) ppOffSet(S.frames.find(x=>x.id===f),r,1); scheduleSave();}", [yellow, purple, F[1]]); await settle()
    c1 = await code('switchAt', B, 180, F[1]); n0 = await pg.evaluate("undoStack.length"); r = await api('show', B, 180, F[1], 'from')
    ok(c1 == 'NO_VISIBLE_VIEW' and r['affectedFrameIds'] == [F[1]] and shown(await api('frames'), B) == [0,180,0,0,0,180] and await pg.evaluate("undoStack.length") == n0 + 1 and await code('show', B, 0, F[1]) == 'ALREADY_VISIBLE', 'show: a hidden character comes back in the asked angle, one undo step')
    # broken rig → check() names the part
    await pg.evaluate("(id)=>{lyrParts(id).find(p=>p.role==='head').role='other';}", purple); c = await api('check', B)
    ok(any(i['angle'] == 180 and i['code'] == 'NO_HEAD' and i['rootId'] == purple for i in c['rigIssues']), 'check(): warns about incomplete data at the right angle')
    # pictures of single angles: the shirt colour tells which drawing it is; 270° = 90° flipped
    if W > H:
        await api('link', B, 90, blue); await api('setMirroring', B, True)
        v = pic(await api('viewImage', B, 90, {'size':200}), 'goc_api_goc_90.png'); m = await api('viewImage', B, 270, {'size':200}); mi = pic(m, 'goc_api_goc_270.png')
        ok(m['mirrored'] and diff(v.transpose(Image.FLIP_LEFT_RIGHT), mi) < 0.02, 'viewImage: the mirrored angle is the flipped drawing')
        a, z = pic(await api('viewImage', B, 0, {'size':200})), v
        def count(im, f): return sum(1 for q in zip(*[iter(im.tobytes())]*3) if f(*q))
        ok(count(a, lambda r,g,b: r > 180 and 140 < g < 210 and b < 80) > 300 and count(z, lambda r,g,b: b > 160 and r < 80 and g < 120) > 300, 'viewImage: 0° is the yellow drawing, 90° the blue one')
    # saved with the project, same IDs after reopening
    await settle(); g = await api('get', B); await pg.evaluate("saveProject()"); await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_function("window.FrameStudioViews&&S.pp&&S.pp.parts.length>40", timeout=15000)
    ok(await api('get', B) == g and [x['id'] for x in (await api('frames'))['frames']] == F, 'reload: same group, root and frame IDs')
    await b.close(); return errs

async def main():
    async with async_playwright() as p:
        errs = await run(p, 1280, 720) + await run(p, 720, 1280)
        print('ERR', errs)
        if errs: raise SystemExit(1)
asyncio.run(main())
