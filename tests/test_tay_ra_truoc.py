# 🧊 Tay chân ra trước / ra sau: q.pz (độ) làm mảnh ngắn lại theo xương + to lên theo phối cảnh, khớp vẫn dính;
# 🧊 Ra trước (kéo bàn tay lại gần vai) ở góc Chính diện = tay chĩa về phía mình; Nghiêng 90° = gập khuỷu trong hình.
# Hàng Thuộc tính, ppPartMeta (v3), tween, hoàn tác.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','8768'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
def scr(pg, d):   # doc point → client point
    return pg.evaluate("""(d => { const r=view.getBoundingClientRect(), m=viewMat(), k=r.width/view.width;
      return {x: r.left + (m[0]*d.x + m[2]*d.y + m[4])*k, y: r.top + (m[1]*d.x + m[3]*d.y + m[5])*k}; })""", d)
KEYS = "[...document.querySelectorAll('#sdProps .sdRow [data-k]')].map(e=>e.dataset.k).filter((k,i,a)=>a.indexOf(k)===i).join()"
# world geometry of the right arm: shoulder, elbow (as the upper arm ends / as the forearm starts), hand, sizes
GEO = """(() => { const f=curFrame(), M=ppMats(ppPoseFor(f)), ar=ppByRole('armR'), fo=ppByRole('foreR'), t=ppTipOf(fo), at=fo.px, s=m=>Math.sqrt(Math.abs(m[0]*m[3]-m[1]*m[2]));
  const sh=mApply(M[ar.id],ar.px,ar.py), e1=mApply(M[ar.id],fo.px,fo.py), e2=mApply(M[fo.id],fo.px,fo.py), h=mApply(M[fo.id],t.x,t.y);
  const bx=t.x-fo.px, by=t.y-fo.py, bl=Math.hypot(bx,by)||1, m=M[fo.id], al=Math.hypot(m[0]*bx/bl+m[2]*by/bl, m[1]*bx/bl+m[3]*by/bl);
  return {sh, e1, e2, h, len: Math.hypot(h.x-sh.x,h.y-sh.y), sA: s(M[ar.id]), sF: Math.abs(m[0]*m[3]-m[1]*m[2])/al}; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8768/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet'); addFrame(); selectFrame(0)})()"); await pg.wait_for_timeout(800)
        rid = await pg.evaluate("lyrOrder()[0].id")
        ids = await pg.evaluate("({ar: ppByRole('armR').id, fo: ppByRole('foreR').id})")
        await pg.evaluate(f"""(()=>{{ S.frames.forEach(f=>{{ if (f.lip && f.lip.off) {{ f.lip={{...f.lip}}; delete f.lip.off; }} f.ver++; }}); }})()""")
        g0 = await pg.evaluate(GEO)
        # 1) pz by hand: forearm towards the camera = shorter on screen + bigger, elbow stays attached
        await pg.evaluate(f"ppQ(curFrame(),'{ids['fo']}').pz = 50; curFrame().ver++")
        g1 = await pg.evaluate(GEO)
        check('forearm grows (perspective)', g1['sF'] > g0['sF'] * 1.02, (g0['sF'], g1['sF']))
        check('forearm shorter on screen', g1['len'] < g0['len'] * 0.97, (g0['len'], g1['len']))
        check('elbow attached', abs(g1['e1']['x']-g1['e2']['x']) < 0.5 and abs(g1['e1']['y']-g1['e2']['y']) < 0.5, (g1['e1'], g1['e2']))
        # 2) the upper arm forward: the whole forearm (deeper) grows too, joint still attached
        await pg.evaluate(f"(()=>{{const f=curFrame(); delete ppQ(f,'{ids['fo']}').pz; ppQ(f,'{ids['ar']}').pz=60; f.ver++}})()")
        g2 = await pg.evaluate(GEO)
        check('child of a forward arm grows', g2['sF'] > g0['sF'] * 1.02, (g0['sF'], g2['sF']))
        check('elbow attached (parent forward)', abs(g2['e1']['x']-g2['e2']['x']) < 0.5 and abs(g2['e1']['y']-g2['e2']['y']) < 0.5)
        check('shoulder does not move', abs(g2['sh']['x']-g0['sh']['x']) < 0.5 and abs(g2['sh']['y']-g0['sh']['y']) < 0.5)
        # away from the camera = smaller
        await pg.evaluate(f"(()=>{{const f=curFrame(); ppQ(f,'{ids['ar']}').pz=-60; f.ver++}})()")
        g3 = await pg.evaluate(GEO)
        check('away = smaller', g3['sF'] < g0['sF'] * 0.98, (g0['sF'], g3['sF']))
        await pg.evaluate(f"(()=>{{const f=curFrame(); delete ppQ(f,'{ids['ar']}').pz; f.ver++}})()")
        # 3) tween: frame 2 has pz, an in-between gets half
        await pg.evaluate(f"(()=>{{const P=ppLerpPose({{}}, {{'{ids['fo']}': {{pz: 40}}}}, 0.5); window.__lp=P['{ids['fo']}'].pz}})()")
        check('ppLerpPose halves pz', abs(await pg.evaluate("window.__lp") - 20) < 0.01)
        # 4) the 🧊 Ra trước drag in the UI (front view)
        await pg.click('[data-ppd="d3"]'); await pg.wait_for_timeout(150)
        check('↩ Ra sau shows in 🧊 mode', await pg.evaluate("!$('#ldBack').hidden"))
        await pg.evaluate("histRebase()")
        nU = await pg.evaluate("undoStack.length")
        g = await pg.evaluate(GEO)
        a = await scr(pg, g['h']); tgt = {'x': g['sh']['x'] + (g['h']['x']-g['sh']['x'])*0.5, 'y': g['sh']['y'] + (g['h']['y']-g['sh']['y'])*0.5}; bpt = await scr(pg, tgt)
        await pg.mouse.move(a['x'], a['y']); await pg.mouse.down()
        for k in range(1, 11): await pg.mouse.move(a['x'] + (bpt['x']-a['x'])*k/10, a['y'] + (bpt['y']-a['y'])*k/10); await pg.wait_for_timeout(20)
        await pg.mouse.up(); await pg.wait_for_timeout(300)
        pz = await pg.evaluate(f"[ppQ(curFrame(),'{ids['ar']}').pz||0, ppQ(curFrame(),'{ids['fo']}').pz||0]")
        g4 = await pg.evaluate(GEO)
        check('drag in = arm towards the camera', pz[0] > 30 and pz[1] > 30, pz)
        check('hand lands near the finger', abs(g4['len'] - g['len']*0.5) < g['len']*0.08, (g4['len'], g['len']*0.5))
        check('forward hand is bigger', g4['sF'] > g['sF'] * 1.03, (g['sF'], g4['sF']))
        check('one undo step', await pg.evaluate("undoStack.length") == nU + 1)
        await pg.screenshot(path='tay_ra_truoc.png')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        check('undo removes depth', await pg.evaluate(f"!ppQ(curFrame(),'{ids['fo']}').pz && !ppQ(curFrame(),'{ids['ar']}').pz"))
        # ↩ Ra sau = negative
        await pg.click('#ldBack'); await pg.wait_for_timeout(100)
        await pg.evaluate(f"(()=>{{const f=curFrame(), part=ppPart('{ids['fo']}'), G={g}; ldDrag(part, {{x: G.sh.x+(G.h.x-G.sh.x)*0.6, y: G.sh.y+(G.h.y-G.sh.y)*0.6}}, f)}})()".replace('{g}', str(g).replace("'", '"')))
        check('Ra sau = negative depth', await pg.evaluate(f"(ppQ(curFrame(),'{ids['fo']}').pz||0) < -20"))
        await pg.click('#ldBack')
        await pg.evaluate(f"(()=>{{const f=curFrame(); delete ppQ(f,'{ids['fo']}').pz; delete ppQ(f,'{ids['ar']}').pz; f.ver++}})()")
        # 5) Thuộc tính rows + side view
        await pg.evaluate(f"lyrSelect('{rid}'); sdOpen('props'); sdPropsSync(true)"); await pg.wait_for_timeout(200)
        keys = (await pg.evaluate(KEYS)).split(',')
        check('layer has 🧊 view rows', 'v3' in keys and 'v3d' in keys, keys)
        check('default view = front', await pg.evaluate("document.querySelector('#sdProps [data-k=v3]').value") == 'front')
        await pg.evaluate("(()=>{const e=document.querySelector('#sdProps [data-k=v3]'); e.value='side'; e.dispatchEvent(new Event('change',{bubbles:true}))})()"); await pg.wait_for_timeout(600)
        check('side saved via ppPartMeta', await pg.evaluate(f"ppPartMeta(ppPart('{rid}')).v3.k") == 'side')
        g = await pg.evaluate(GEO)
        await pg.evaluate(f"(()=>{{const G={g}; ldDrag(ppPart('{ids['fo']}'), {{x: G.sh.x+(G.h.x-G.sh.x)*0.6, y: G.sh.y+(G.h.y-G.sh.y)*0.6}}, curFrame())}})()".replace('{g}', str(g).replace("'", '"')))
        check('side view: no depth, elbow bends in the picture', await pg.evaluate(f"!ppQ(curFrame(),'{ids['fo']}').pz && !ppQ(curFrame(),'{ids['ar']}').pz"))
        await pg.evaluate(f"ppSel='{ids['fo']}'; sdPropsSync(true)"); await pg.wait_for_timeout(200)
        keys = (await pg.evaluate(KEYS)).split(',')
        check('piece has 🧊 depth row', 'pz' in keys, keys)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        await b.close()
        check('no page errors', not errs, errs)
asyncio.run(main())
print('FAILS', fails)
print('ERR', fails)
