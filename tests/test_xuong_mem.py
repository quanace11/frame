import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9791'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🦴 Xương mềm trên 1 ảnh: an imported picture (one piece) gets 11 bones from 🪄 Tự đặt xương người; turning the arm bends the
# picture WITHOUT tearing (still one connected shape), the hand moves; IK drags the forearm's tip to a point; one undo step;
# tween + smooth playback blend the bone angles; ✚ Thêm xương adds a bone (automatic undo); the bones are saved (ppPartMeta)
FIG = """(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 820; const x = c.getContext('2d'); x.lineCap = 'round';
  const limb = (a, b, w, col) => { x.strokeStyle = '#111'; x.lineWidth = w + 10; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); };
  limb([200, 450], [165, 770], 44, '#3b6fd6'); limb([200, 450], [235, 770], 44, '#3b6fd6');
  x.fillStyle = '#111'; x.fillRect(125, 145, 150, 320); x.fillStyle = '#e84a4a'; x.fillRect(130, 150, 140, 310);
  limb([140, 170], [100, 440], 34, '#f1c27d'); limb([260, 170], [300, 440], 34, '#f1c27d');
  x.fillStyle = '#111'; x.beginPath(); x.arc(200, 85, 66, 0, 7); x.fill(); x.fillStyle = '#f1c27d'; x.beginPath(); x.arc(200, 85, 60, 0, 7); x.fill();
  return c; })()"""
# draw only the layer (frame 0, given pose) → [opaque pixel count, connected pieces of the shape, opaque pixels whose alpha changed vs rest]
SHAPE = """((pose) => { const c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d'), f=curFrame(), id=S.pp.parts[0].id;
  const draw = P => { x.clearRect(0,0,W,H); drawPuppet(x, P, null); return x.getImageData(0,0,W,H).data; };
  const P = JSON.parse(JSON.stringify(f.pp||{})); P[id] = {...(P[id]||{}), b: pose}; const a = draw(P), r = draw({...P, [id]: {...P[id], b: {}}});
  const S2=2, gw=Math.ceil(W/S2), gh=Math.ceil(H/S2), m=new Uint8Array(gw*gh); let n=0, ch=0;
  for (let j=0;j<gh;j++) for (let i=0;i<gw;i++) { const k=((j*S2)*W+i*S2)*4; if (a[k+3]>100) { m[j*gw+i]=1; n++; } if (Math.abs(a[k+3]-r[k+3])>100) ch++; }
  let comps=0, big=0; const seen=new Uint8Array(gw*gh), st=[];
  for (let s=0;s<m.length;s++) { if (!m[s]||seen[s]) continue; comps++; let sz=0; st.push(s); seen[s]=1; while(st.length){ const v=st.pop(); sz++; const X=v%gw, Y=(v-X)/gw; for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const XX=X+dx, YY=Y+dy; if (XX<0||YY<0||XX>=gw||YY>=gh) continue; const u=YY*gw+XX; if (m[u]&&!seen[u]) { seen[u]=1; st.push(u); } } } if (sz>20) big++; }
  return [n, big, ch]; })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9791/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("imgToLayer(%s)" % FIG); await pg.wait_for_timeout(600)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        for _ in range(2): await pg.evaluate("addFrame()"); await pg.wait_for_timeout(150)
        await pg.evaluate("selectFrame(0); setTool('puppet'); ppSel = S.pp.parts[0].id; ppSyncBar()"); await pg.wait_for_timeout(300)
        # 🪄 Tự đặt xương người
        if await pg.evaluate("getComputedStyle(document.getElementById('skRow')).display") != 'none': errs.append('the full 🦴 row should wait until it is used')
        await pg.click('#skOpen'); await pg.wait_for_timeout(200)
        if await pg.evaluate("skMode") != 'edit': errs.append('🦴 Xương mềm on a layer without bones should open ✎ Đặt xương')
        await pg.click('#skAuto'); await pg.wait_for_timeout(400)
        names = await pg.evaluate("skBones(S.pp.parts[0]).map(b => b.id)")
        print('bones', names)
        if len(names) != 11: errs.append('11 bones expected: %s' % names)
        if await pg.evaluate("skMode") != 'edit': errs.append('auto bones should open ✎ Đặt xương')
        ins = await pg.evaluate("""(() => { const p=S.pp.parts[0], a=ppAlphaH(p), w=p.c.width; let n=0, t=0; for (const b of skBones(p)) for (let s=0;s<=20;s++) { const x=Math.round(b.x+(b.ex-b.x)*s/20-p.ox), y=Math.round(b.y+(b.ey-b.y)*s/20-p.oy); t++; if (x>=0&&y>=0&&x<w&&y<p.c.height&&a[y*w+x]>40) n++; } return n/t; })()""")
        print('auto bones inside the drawing', round(ins, 2))
        if ins < 0.85: errs.append('auto bones lie outside the drawing: %s' % ins)
        await pg.evaluate("requestRender()"); await pg.wait_for_timeout(200); await pg.screenshot(path='xuong_mem_dat.png')
        # bones placed by hand on the joints (what you get after nudging the 🪄 dots), in the figure's own pixels → layer coords
        await pg.evaluate("""(() => { const fig = %s, x = fig.getContext('2d'), d = x.getImageData(0, 0, fig.width, fig.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1;
            for (let y = 0; y < fig.height; y++) for (let X = 0; X < fig.width; X++) if (d[(y * fig.width + X) * 4 + 3] > 8) { x0 = Math.min(x0, X); y0 = Math.min(y0, y); x1 = Math.max(x1, X); }
            const p = S.pp.parts[0], k = p.c.width / (x1 - x0 + 1), T = (X, Y) => [p.ox + (X - x0) * k, p.oy + (Y - y0) * k];
            const B = (id, a, b, par) => { const [x, y] = T(...a), [ex, ey] = T(...b); return { id, n: id, x, y, ex, ey, par }; };
            skSetBones(p, [B('hip', [200, 420], [200, 470], null), B('spine', [200, 420], [200, 160], 'hip'), B('legL', [182, 465], [173, 615], 'hip'), B('shinL', [173, 615], [165, 770], 'legL'),
              B('legR', [218, 465], [227, 615], 'hip'), B('shinR', [227, 615], [235, 770], 'legR'), B('head', [200, 150], [200, 25], 'spine'),
              B('armL', [140, 175], [122, 300], 'spine'), B('foreL', [122, 300], [100, 440], 'armL'), B('armR', [260, 175], [278, 300], 'spine'), B('foreR', [278, 300], [300, 440], 'armR')]); histFlush(); })()""" % FIG)
        # 🤸 turn the left upper arm 70° round the shoulder by dragging the middle of its bone
        await pg.click('#skPoseBtn'); await pg.wait_for_timeout(200)
        if await pg.evaluate("skMode") != 'pose': errs.append('🤸 Kéo xương did not start')
        n0 = await pg.evaluate("undoStack.length")
        dr = await pg.evaluate("""(() => { const f=curFrame(), p=S.pp.parts[0], w=skWorld(f,p,false).find(o=>o.b.id==='armL'), h=w.h, m={x:(w.h.x+w.t.x)/2, y:(w.h.y+w.t.y)/2};
            const r=Math.hypot(m.x-h.x,m.y-h.y), a0=Math.atan2(m.y-h.y,m.x-h.x); skStart(m, {}, f);
            const A=action; for (let k=1;k<=10;k++) { const a=a0+k*7*DEG; skMove(A, {x:h.x+r*Math.cos(a), y:h.y+r*Math.sin(a)}); } skEnd(A); action=null; return [A.bid, A.ik]; })()""")
        print('dragged', dr)
        ang = await pg.evaluate("((curFrame().pp[S.pp.parts[0].id]||{}).b||{}).armL")
        print('armL angle', ang)
        if ang is None or abs(abs(ang) - 70) > 2: errs.append('arm should turn 70°: %s' % ang)
        if await pg.evaluate("undoStack.length") != n0 + 1: errs.append('one drag = one undo step')
        rest = await pg.evaluate(SHAPE, {})
        bent = await pg.evaluate(SHAPE, {'armL': 70, 'foreL': 40, 'legR': -30, 'shinR': 50, 'head': 20})
        print('rest [opaque, pieces, changed]', rest, 'bent', bent)
        if rest[1] != 1: errs.append('figure should be one shape at rest: %s' % rest)
        if bent[1] != 1: errs.append('bent figure tore into pieces: %s' % bent)
        if bent[2] < 1500: errs.append('the limbs did not move: %s' % bent)
        if abs(bent[0] - rest[0]) > 0.12 * rest[0]: errs.append('area changed too much (stretched / holes): %s %s' % (rest, bent))
        await pg.evaluate("requestRender()"); await pg.wait_for_timeout(200); await pg.screenshot(path='xuong_mem_gap.png')
        # IK: drag the left forearm's tip (the hand) up beside the head
        tgt = await pg.evaluate("""(() => { const f=curFrame(), p=S.pp.parts[0], ws=skWorld(f,p,false), fo=ws.find(o=>o.b.id==='foreL'), hd=ws.find(o=>o.b.id==='head');
            const T={x:hd.t.x-60, y:hd.t.y+30}; skStart(fo.t, {}, f); const a=action; for (let k=1;k<=8;k++) skMove(a, {x:fo.t.x+(T.x-fo.t.x)*k/8, y:fo.t.y+(T.y-fo.t.y)*k/8}); skEnd(a); action=null;
            const n=skWorld(f,p,false).find(o=>o.b.id==='foreL'); return [a.ik, Math.hypot(n.t.x-T.x, n.t.y-T.y)]; })()""")
        print('IK [used, miss px]', tgt)
        if not tgt[0] or tgt[1] > 4: errs.append('IK did not bring the hand to the point: %s' % tgt)
        await pg.evaluate("requestRender()"); await pg.wait_for_timeout(200); await pg.screenshot(path='xuong_mem_ik.png')
        await pg.evaluate("undo()"); await pg.evaluate("undo()"); await pg.wait_for_timeout(150)
        if await pg.evaluate("Object.keys(((curFrame().pp[S.pp.parts[0].id])||{}).b||{}).some(k => Math.abs(curFrame().pp[S.pp.parts[0].id].b[k])>0.01)"): errs.append('undo should bring the rest pose back')
        # tween: frame 3 key armL 90, frame 2 tween → 45; smooth playback blends inside frame 1→2
        await pg.evaluate("""(() => { const id=S.pp.parts[0].id; S.frames[1].ppKey=false; S.frames[2].ppKey=true; ppQ(S.frames[2], id).b={armL:90}; ppRetween(); })()""")
        tw = await pg.evaluate("((S.frames[1].pp[S.pp.parts[0].id]||{}).b||{}).armL")
        pa = await pg.evaluate("((ppPoseAt(1, S.frames[1].dur/1000 - 0.04, false)[S.pp.parts[0].id]||{}).b||{}).armL")
        print('tween armL', tw, 'smooth', pa)
        if tw is None or abs(tw - 45) > 1: errs.append('tween frame should be halfway: %s' % tw)
        if pa is None or not (45 < pa < 90): errs.append('smooth playback should blend bones: %s' % pa)
        if not await pg.evaluate("(() => { const f=frameCopyOf(S.frames[2]); return !!(f.pp[S.pp.parts[0].id].b && f.pp[S.pp.parts[0].id].b.armL===90) })()"): errs.append('frameCopyOf lost bone angles')
        # ✚ Thêm xương (automatic undo) + saved through ppPartMeta
        await pg.evaluate("histFlush(); skToggle('edit'); skTool='add'; skSync()")
        await pg.evaluate("""(() => { const f=curFrame(), p=S.pp.parts[0], w=skWorld(f,p,true).find(o=>o.b.id==='head'); skStart(w.t, {}, f); skMove(action, {x:w.t.x+40, y:w.t.y-50}); skEnd(action); action=null; })()""")
        nb = await pg.evaluate("[skBones(S.pp.parts[0]).length, skBones(S.pp.parts[0]).slice(-1)[0].par, ppPartMeta(S.pp.parts[0]).sk.b.length]")
        print('after add', nb)
        if nb != [12, 'head', 12]: errs.append('new bone should hang on the head and be saved: %s' % nb)
        await pg.wait_for_timeout(600); await pg.evaluate("histFlush(); undo()"); await pg.wait_for_timeout(200)
        if await pg.evaluate("skBones(S.pp.parts[0]).length") != 11: errs.append('undo should remove the added bone')
        await pg.evaluate("skToggle('edit')")
        if await pg.evaluate("skMode") is not None: errs.append('✓ Xong should end the mode')
        print('ERR', errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
