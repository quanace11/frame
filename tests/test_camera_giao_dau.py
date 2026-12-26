import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9717'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9717/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        pg.set_default_timeout(6500)
        for w,h in [(960,540),(540,960)]:
            ok(await pg.evaluate("""async ([w,h])=>{
              await createProject(w,h,'Duel');
              await kitAdd(); await kitAdd();
              const [a,b]=lyrOrder().map(p=>p.id),f=curFrame();
              for(const [id,sign] of [[a,-1],[b,1]]){
                ppOffSet(f,id,0);ppQ(f,id).dx=W*.16*sign;
              }
              f.cam={z:1.1,x:W/2,y:H/2,tr:'cut'};
              const next=prodHold(f);next.scene='Next';S.frames.push(next);
              histRebase();
              const opt={a,b,beats:[{atk:'punch',re:'hit'}],dur:80,fx:true,hitMs:120,lock:true};
              const n=await fcApply({...opt,duo:true,multi:true});
              const inserted=S.frames.slice(1,n+1),hits=inserted.filter(x=>x.flash);
              if (hits.length!==2 || hits.some(x=>x.dur!==200||x.cam.tr!=='cut') ||
                  S.audio.sfx.length!==2 || !hits.every((x,i)=>S.audio.sfx[i].frameId===x.id)) return false;
              for (const x of hits) {
                const M=ppMats(ppPoseFor0(x));
                const hand=lyrParts(a).find(p=>p.role==='foreR'),body=lyrParts(b).find(p=>p.role==='torso');
                const pos=(p,t)=>mApply(M[p.id],t.x,t.y),u=pos(hand,ppTipOf(hand)),v=pos(body,fcSurface(x,body,tgCenter(body),fcX(x,a)));
                if(Math.hypot(u.x-v.x,u.y-v.y)>1) return false;
              }
              const parts=[...lyrParts(a),...lyrParts(b)];
              if (!inserted.some(x=>x.cam.z>1)) return false;
              for (const x of inserted.slice(0,-1)) {
                const q=fcBounds(x,parts);
                for (const c of [x.cam,x.cam.s].filter(Boolean)) {
                  const k=camBox(c);
                  if (q.l<k.cx-k.hw-1 || q.r>k.cx+k.hw+1 || q.t<k.cy-k.hh-1 || q.b>k.cy+k.hh+1) return false;
                }
              }
              if (S.frames[n+1]!==next || next.cam || camAt(n+1).z!==1.1) return false;
              await undo();
              if(S.frames.length!==2||S.audio?.sfx?.length) return false;
              await redo();
              if(S.frames.length!==n+2 || S.audio.sfx.length!==2) return false;
              await undo();
              await fcApply({...opt,multi:true,beats:[{atk:'punch',re:'dodge'}]});
              return S.audio.sfx.length===2 && S.audio.sfx.every(s=>s.kind==='whoosh') &&
                S.frames.slice(1,-1).every(x=>!x.flash && !x.shake && !x.cam && x.dur===80);
            }""",[w,h]),f'{w}x{h} two contacts, both actors framed, undo/redo, dodge')
        await pg.evaluate('void fcDialog()')
        await pg.wait_for_selector('#fcDuo')
        ok(not await pg.is_checked('#fcDuo') and not await pg.is_checked('#fcMulti'),'opt-in controls')
        await b.close()
        print('ERR',errs)
        assert not errs
asyncio.run(main())
