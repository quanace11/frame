import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9777'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🌊 Phát mượt must not slide a character that was simply placed somewhere else on the next frame (A on one frame,
# B on the next: it jumps, no streak). Running motion (walk, tween) stays smooth; per-layer ease "hold" snaps too.
SETUP = '''async (n)=>{ await kitAdd(); const rid=ppRoots()[ppRoots().length-1].id;
  while (S.frames.length < n) { const s=S.frames[S.frames.length-1]; await ensureLoaded(s); await insertFrames(S.frames.length, [frameCopyOf(s)]); }
  S.frames.forEach(f=>{ f.dur=100; f.ppKey=true; delete f.ppK; delete f.ppE; f.ppEase='inout'; }); return rid; }'''
X = '''([i, t, rid])=>{ const P=ppPoseAt(i, t, false), q=(P&&P[rid])||{}, l=ppLipAt(i, t), m=(l&&l.mv&&l.mv[rid])||{}; return (q.dx||0)+(m.x||0); }'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9777/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        rid = await pg.evaluate(SETUP, 4)
        print('smooth playback on', await pg.evaluate("ppSmoothOn()"))
        # 1) pose to pose: frames 1-2 at A, frames 3-4 at B (all keyframes) -> end of frame 2 is still exactly A
        await pg.evaluate("(rid)=>{ S.frames.forEach((f,i)=>{ const q=ppQ(f,rid); q.dx = i<2 ? -200 : 250; }); }", rid)
        a = await pg.evaluate(X, [1, 0.095, rid]); bb = await pg.evaluate(X, [2, 0, rid])
        print('placed A then B: jumps, no slide', abs(a + 200) < 1e-6 and abs(bb - 250) < 1e-6, a, bb)
        # only two frames A, B (and looping back) also jump
        print('two frames jump', await pg.evaluate("(rid)=>{ const P=ppPoseAt(0,0.095,true); return Math.abs(P[rid].dx+200)<1e-6 }", rid))
        # 2) running motion (moves every frame) is still blended
        await pg.evaluate("(rid)=>{ S.frames.forEach((f,i)=>{ ppQ(f,rid).dx = i*60; }); }", rid)
        m = await pg.evaluate(X, [1, 0.09, rid])
        print('moving every frame: still smooth', 60 < m < 120, m)
        # 3) the same with the 〰 path offset (lip.mv), like 🚶 Đi / 〰 Đường đi
        await pg.evaluate("(rid)=>{ S.frames.forEach((f,i)=>{ ppQ(f,rid).dx = 0; f.lip = { ...(f.lip||{}), mv: { [rid]: { x: i*50, y: 0 } } }; }); }", rid)
        m = await pg.evaluate(X, [1, 0.09, rid])
        print('path walk: still smooth', 50 < m < 100, m)
        # a path offset placed A then B jumps too
        await pg.evaluate("(rid)=>{ S.frames.forEach((f,i)=>{ f.lip.mv[rid].x = i<2 ? 0 : 300; }); }", rid)
        m = await pg.evaluate(X, [1, 0.095, rid])
        print('path offset A then B: jumps', abs(m) < 1e-6, m)
        # 4) a tween (key A, auto frames, key B) stays a tween
        await pg.evaluate("(rid)=>{ S.frames.forEach((f,i)=>{ f.lip=null; f.ppKey = i===0 || i===3; ppQ(f,rid).dx = i===3 ? 300 : 0; }); ppRetween(); }", rid)
        m = await pg.evaluate(X, [1, 0.09, rid]); m0 = await pg.evaluate(X, [1, 0, rid])
        print('tween still slides', m > m0 + 1, m0, m)
        # 5) per-layer ease "hold" (Dòng layer: Đoạn này = Giữ nguyên rồi nhảy) snaps even when the frame ease is smooth
        await pg.evaluate("(rid)=>{ ppLayerSetEase(S.frames[0], rid, 'hold'); ppRetween(); }", rid)
        print('layer hold: snaps', await pg.evaluate("(rid)=>{ const P=ppPoseAt(0,0.095,false); return P===S.frames[0].pp || Math.abs(P[rid].dx-(S.frames[0].pp[rid].dx||0))<1e-6 }", rid))
        # 6) two characters: the one placed elsewhere jumps, the walking one keeps blending
        rid2 = await pg.evaluate("async ()=>{ await kitAdd(); return ppRoots()[ppRoots().length-1].id }")
        await pg.evaluate("([a,b])=>{ S.frames.forEach((f,i)=>{ f.ppKey=true; delete f.ppK; delete f.ppE; f.lip=null; ppQ(f,a).dx = i<2 ? 0 : 300; ppQ(f,b).dx = i*60; }); }", [rid, rid2])
        r = await pg.evaluate("([a,b])=>{ const P=ppPoseAt(1,0.09,false); return [P[a].dx, P[b].dx] }", [rid, rid2])
        print('two characters: each its own way', abs(r[0]) < 1e-6 and 60 < r[1] < 120, r)
        # draws during playback without errors
        await pg.evaluate("startPlay()"); await pg.wait_for_timeout(700); await pg.evaluate("if (playing) stopPlay()")
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
