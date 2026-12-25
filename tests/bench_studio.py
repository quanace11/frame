import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9761'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9761/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        start=time.time()
        hd = '--720p' in sys.argv
        result=await pg.evaluate("""async hd=>{
          if(hd) {
            await createProject(1280,720,'Benchmark');
            await ksBuild([70,50,70,75,50,60,20].map((sec,i)=>({name:'Shot '+i,sec,text:String(i+2)})),'end');
            S.frames[0].dur=45000;
            await selectFrame(0);
            await kitAdd();
            for (const [i,f] of S.frames.entries()) {
              for (const root of ppRoots()) { ppOffSet(f,root.id,0); ppQ(f,root.id).dx=(i%2===0?1:-1)*60; }
              f.cam={x:640,y:360,z:1+(i%3)*0.2};
            }
            S.audio={sfx:S.frames.map(f=>({id:newId(),frameId:f.id,kind:'punch',vol:0.5}))};
          } else {
            await createProject(320,180,'Benchmark');
            await ksBuild(Array.from({length:599},(_,i)=>({name:'Shot '+i,sec:1,text:String(i)})),'end');
            S.frames[0].dur=1000;
          }
          S.xfOpt.vfps=24;
          const blob=await exportVideoFast(()=>{},()=>false);
          if(!blob) return 'encoder unavailable';
          const v=document.createElement('video');v.src=URL.createObjectURL(blob);
          await new Promise((res,rej)=>{v.onloadedmetadata=res; v.onerror=rej});
          return [v.duration,v.videoWidth,v.videoHeight,blob.size,loaded.length]
        }""",hd)
        print(result,time.time()-start,errs)
        assert not errs and result[:3] == ([440,1280,720] if hd else [600,320,180]) and result[3]>0
        await b.close()
asyncio.run(main())
