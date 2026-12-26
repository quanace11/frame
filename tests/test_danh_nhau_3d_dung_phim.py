import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, math, zipfile, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9700'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🎬 Dựng phim đánh nhau 3D: bay quanh ngay trước trận không bị mất, người đánh đứng gần máy hơn mà không che chỗ chạm, lúc té máy lùi ra,
# sàn võ đài luôn tô kín kể cả khi máy đứng trên võ đài, bóng nằm dưới chân trụ khi đá.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true").replace("'Sư huynh',false", "'Sư huynh',true")
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
# bóng của nhân vật (vẽ riêng, khung rộng gấp đôi): tâm bóng, và bàn chân thấp nhất trên khung
SHADOW = """([i,g])=>{const f=S.frames[i], r=vwShown(f,vwAll().find(q=>q[0].vw.g===g)), P=ppPoseFor0(f), M=ppMats(P,f.lip), k=.25, c=makeCanvas(W*2*k,H*2*k), x=c.getContext('2d');
 x.setTransform(k,0,0,k,W*k/2,H*k/2); stgShadow(x,r.id,M,P,f.lip); const d=x.getImageData(0,0,c.width,c.height).data; let n=0,sx=0,sy=0;
 for(let q=3;q<d.length;q+=4) if(d[q]){const u=(q-3)/4; n+=d[q]; sx+=d[q]*(u%c.width); sy+=d[q]*Math.floor(u/c.width);}
 const F=S.pp.parts.filter(p=>/^shin/.test(p.role)&&(ppCharOf(p)||p.id)===r.id).map(p=>{const t=ppTipOf(p); return mApply(M[p.id],t.x,t.y);}).sort((a,b)=>b.y-a.y);
 return {n, x:sx/n/k-W/2, y:sy/n/k-H/2, foot:F[0]};}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def call(ns, fn, *a): return await ev("async([n,fn,a])=>JSON.parse(JSON.stringify(await window[n][fn](...a)))", [ns, fn, list(a)])
        await pg.goto('http://localhost:9700/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(720,1280,'phim')"); await pg.wait_for_function("W===720&&H===1280"); await ev(FIX); await ev(SEED); await ev(MAP); await ev("histFlush()"); await pg.wait_for_timeout(450)
        A, B, F0 = await ev("[T.A,T.B,S.frames[0].id]")
        r = await call('FrameStudioCamera3D', 'move', F0, {'kind': 'orbit', 'frames': 12, 'degrees': 360}, {'backdrop': 'arena'}); ok(r['ok'], 'bay quanh 1 vòng trước trận')
        ang = "[...Array(13).keys()].map(i=>c3At(i).a)"; a0 = await ev(ang); await ev("selectFrame(12)")
        beats = [{'by': 'a', 'attack': 'jab', 'reaction': 'hit'}, {'by': 'b', 'attack': 'front', 'reaction': 'hit'}, {'by': 'a', 'attack': 'cross', 'reaction': 'block'}, {'by': 'b', 'attack': 'round', 'reaction': 'fall'}]
        r = await call('FrameStudioFight3D', 'createFight', {'fighterA': A, 'fighterB': B, 'frameId': await ev("S.frames[12].id"), 'beats': beats, 'camera': 'cuts', 'backdrop': 'arena'}); ok(r['ok'], 'dựng 4 lượt, đổi góc mỗi lượt')
        a1 = await ev(ang); turn = [(a1[i + 1] - a1[i]) for i in range(12)]
        ok(abs(a1[-1] - a1[0]) >= 270 and all(t * (a1[-1] - a1[0]) > 0 for t in turn), f'vòng bay ngay trước trận còn nguyên: {a1[0]:.0f}° → {a1[-1]:.0f}° (trước khi dựng {a0[0]:.0f}° → {a0[-1]:.0f}°)')
        idx = [await ev("id=>S.frames.findIndex(f=>f.id===id)", c['frameId']) for c in r['contacts']]; ok(len(idx) == 4 and max(c['error'] for c in r['contacts']) < .05, f'4 lượt đều chạm, lệch tối đa {max(c["error"] for c in r["contacts"]):.4f} chiều cao')
        near = await ev("""([idx,A,B,by])=>idx.map((i,n)=>{const st=c3StageOf(i), c=c3At(i), d=g=>{const r=vwShown(S.frames[i],vwAll().find(q=>q[0].vw.g===g)), w=c3Spots(i,[r.id])[0]; return c3View(st,c,w.X,w.Z,0).dep;}; return by[n]==='a'?d(B)-d(A):d(A)-d(B);})""", [idx, A, B, [x['by'] for x in beats]])
        ok(all(x > 0 for x in near), f'lúc chạm người đánh luôn gần máy hơn {[round(x) for x in near]}')
        d = await ev("i=>[c3At(i).d,c3At(S.frames.length-1).d]", idx[-1]); ok(d[1] > d[0] * 1.02, f'té ngã: máy lùi ra {d[0]:.0f} → {d[1]:.0f}')
        # máy đứng ngay trên võ đài: đáy khung vẫn là mặt sàn (210,181,144) hoặc vành (181,147,109) / (201,171,134), không phải màu nền
        fl = await ev("""i=>{const c=makeCanvas(W,H), x=c.getContext('2d'); c3Back(x,S.frames[i],W,H); return [...Array(9).keys()].map(n=>[...x.getImageData(Math.round(W*(n+1)/10),H-3,1,1).data].slice(0,3));}""", idx[1])
        ok(all(tuple(q) in {(210, 181, 144), (181, 147, 109), (201, 171, 134)} for q in fl), f'sàn võ đài tô kín tới đáy khung {sorted(set(map(tuple, fl)))}')
        s = await ev(SHADOW, [idx[1], B])
        ok(s['n'] > 0 and math.hypot(s['x'] - s['foot']['x'], s['y'] - s['foot']['y']) < 60, f'đá thẳng: tâm bóng cách chân trụ {math.hypot(s["x"] - s["foot"]["x"], s["y"] - s["foot"]["y"]):.0f} px')
        await ev("undo()"); await pg.wait_for_timeout(300); ok(await ev("S.frames.length") <= 13, '1 lần ↶ bỏ cả trận')
        # té giữa trận: máy lùi ra lúc nằm, tiến vào lại khi đã đứng dậy, cả 2 người vẫn trong khung
        beats = [{'by': 'a', 'attack': 'palm', 'reaction': 'fall'}, {'by': 'b', 'attack': 'jab', 'reaction': 'block'}]; n0 = await ev("S.frames.length")
        r = await call('FrameStudioFight3D', 'createFight', {'fighterA': A, 'fighterB': B, 'frameId': await ev("S.frames[S.frames.length-1].id"), 'beats': beats, 'camera': 'cuts', 'backdrop': 'arena'}); ok(r['ok'], 'té rồi đứng dậy đánh tiếp')
        hit = [await ev("id=>S.frames.findIndex(f=>f.id===id)", c['frameId']) for c in r['contacts']]; d = await ev("([a,b])=>{const v=[]; for(let i=a;i<b-5;i++) v.push(c3At(i).d); return v;}", hit)
        ok(d[-1] < max(d) * .9 and max(d) > d[0], f'máy: lúc trúng {d[0]:.0f}, lùi ra {max(d):.0f}, đứng dậy xong tiến lại {d[-1]:.0f}')
        x = await ev("([a,b])=>{const v=[]; for(let i=a;i<=b;i++){const st=c3StageOf(i), c=c3At(i); for(const p of c3Spots(i,S.pp.parts.filter(q=>q.vw&&vwShown(S.frames[i],vwAll().find(g=>g[0].vw.g===q.vw.g))===q).map(q=>q.id))) v.push(c3View(st,c,p.X,p.Z,0).x/W);} return [Math.min(...v),Math.max(...v),v.length];}", hit)
        ok(x[2] >= 2 * (hit[1] - hit[0]) and x[0] > .05 and x[1] < .95, f'2 người luôn trong khung ({x[0]:.2f}…{x[1]:.2f})')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
