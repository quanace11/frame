import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, math, zipfile, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9701'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🦵 Chân trong 🥋 Đánh nhau 3D: gối luôn gập về phía trước người (trước đây chân bước ra trước gập ngược ra sau), mũi chân không quay ra sau lưng,
# giữa bước không xoạc chân, đòn đá vẫn chạm trên hình. Đo cả bộ xương 3D lẫn khớp vẽ trên hình 2D ở góc nghiêng.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true").replace("'Sư huynh',false", "'Sư huynh',true")
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
# mỗi frame × mỗi người đang đứng: độ nhô của gối ra trước hông (3D), hướng mũi chân, độ xoạc 2 cổ chân, và phía gập của gối trên hình 2D (góc nghiêng)
LEGS = """([gs,from])=>{const out=[]; for(let i=from;i<S.frames.length;i++) for(const g of gs){const f=S.frames[i], group=vwAll().find(q=>q[0].vw.g===g), k=r3KeyOf(f,g), r=vwShown(f,group); if(!k||Math.abs(k.p.hipLean||0)>30) continue;
  const L=r3Skel(group).len, F=r3Fk(L,k.p), J=F.J, see=c3See(f,k), sd=Math.sin(see.yaw*DEG), {map}=r3Map(r,vwKindOn(f,r)!==r.vw.k), M=ppMats(ppPoseFor0(f)); const o={i,g,wide:Math.hypot(J.ankleL.r-J.ankleR.r,J.ankleL.f-J.ankleR.f)/(L.thigh+L.shin),bend:[],toe:[],flat:[]};
  for(const s of ['L','R']){const h=J['hip'+s],n=J['knee'+s],a=J['ankle'+s],u=r3Unit(r3Add(a,h,-1)),v=r3Add(n,h,-1),b=r3Add(v,u,-r3Dot(v,u)); if(r3Len(b)<.02) continue;
    if((k.p['legOut'+s]||0)<35){ {const U=r3Ap(r3T(F.P),u), B=r3Ap(r3T(F.P),b); o.bend.push((B.f*-U.u+B.u*U.f)/r3Len(b));} o.toe.push(J['foot'+s].f-a.f);
      if(Math.abs(sd)>.92){const [H1,K,A]=['hip','knee','ankle'].map(q=>rjAt(map.joints[q+s],M)), m=Math.hypot(A.x-H1.x,A.y-H1.y)||1, c=((K.x-H1.x)*(A.y-H1.y)-(K.y-H1.y)*(A.x-H1.x))/m/k.s; o.flat.push(c*Math.sign(sd));}}}
  out.push(o);} return out;}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def call(ns, fn, *a): return await ev("async([n,fn,a])=>JSON.parse(JSON.stringify(await window[n][fn](...a)))", [ns, fn, list(a)])
        await pg.goto('http://localhost:9701/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(720,1280,'phim')"); await pg.wait_for_function("W===720&&H===1280"); await ev(FIX); await ev(SEED); await ev(MAP); await ev("histFlush()"); await pg.wait_for_timeout(450)
        A, B, F0 = await ev("[T.A,T.B,S.frames[0].id]")
        # IK: từ dáng đứng thẳng đưa cổ chân ra trước / ra sau / lên cao, gối phải nhô ra trước
        q = await ev("""()=>{const L=R3_LEN, o=[]; for(const s of ['L','R']) for(const [f,u] of [[.25,-.3],[.1,-.3],[0,-.3],[-.2,-.3],[.3,-.1]]){const p=r3Ik(L,{},'ankle'+s,r3V(0,u,f)), J=r3Fk(L,p.pose).J, h=J['hip'+s], a=J['ankle'+s], n=J['knee'+s], e=r3Unit(r3Add(a,h,-1)), v=r3Add(n,h,-1), b=r3Add(v,e,-r3Dot(v,e)); o.push([b.f*-e.u+b.u*e.f, p.error, J['foot'+s].f-a.f]);} return o;}""")
        ok(all(a > .02 and e < .005 and t > .03 for a, e, t in q), f'IK từ chân thẳng: gối luôn nhô ra trước, mũi chân hướng ra trước ({min(a for a, _, _ in q):.3f})')
        await call('FrameStudioCamera3D', 'move', F0, {'kind': 'orbit', 'frames': 4, 'degrees': 10}, {'backdrop': 'arena'}); await ev("selectFrame(4)")
        beats = [{'by': x, 'attack': k, 'reaction': r} for x, k, r in [('a', 'jab', 'block'), ('b', 'body', 'hit'), ('a', 'cross', 'dodge'), ('b', 'front', 'block'), ('a', 'low', 'hit'), ('b', 'front', 'dodge'), ('a', 'front', 'hit')]]
        r = await call('FrameStudioFight3D', 'createFight', {'fighterA': A, 'fighterB': B, 'frameId': await ev("S.frames[4].id"), 'beats': beats, 'camera': 'cuts', 'backdrop': 'arena'}); ok(r['ok'], 'dựng 7 lượt')
        ok(max(c['error'] for c in r['contacts'] if c['kind'] != 'dodge') < .02, f'đòn vẫn chạm trên hình {[round(c["error"] or 0, 4) for c in r["contacts"]]}')
        q = await ev(LEGS, [[A, B], 5]); bend = [v for o in q for v in o['bend']]; toe = [v for o in q for v in o['toe']]; flat = [v for o in q for v in o['flat']]; wide = max(q, key=lambda o: o['wide'])
        ok(len(bend) > 150 and min(bend) > .3, f'gối 3D luôn gập ra trước ở {len(bend)} chân (ít nhất {min(bend):.2f})')
        ok(len(flat) > 60 and min(flat) > -.012, f'gối trên hình 2D góc nghiêng cũng vậy ở {len(flat)} chân (ít nhất {min(flat):.3f})')
        ok(min(toe) > 0, f'mũi chân luôn hướng ra trước ({min(toe):.3f})')
        ok(wide['wide'] < 1.45, f'không xoạc chân: 2 bàn chân cách nhau nhiều nhất {wide["wide"]:.2f} × dài chân (frame {wide["i"]})')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
