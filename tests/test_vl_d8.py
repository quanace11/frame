import os, subprocess, time, asyncio, atexit, sys
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT)
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen([sys.executable,'-m','http.server','9938'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
atexit.register(srv.kill);time.sleep(1)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
  pg=await b.new_page(viewport={'width':1180,'height':820});errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  await pg.goto('http://localhost:9938/index.html');await pg.click('.dlg .btns >> text=Bắt đầu vẽ');pg.set_default_timeout(8000)
  meta=await pg.evaluate("()=>({api:!!window.FrameFightDirector,button:!!document.querySelector('#frameFightDirectorBtn')})")
  assert meta['api'] and meta['button'],meta
  bad=await pg.evaluate("()=>FrameFightDirector.impactPreview('bonk',999999,2)")
  assert not bad['ok'],bad
  plan=await pg.evaluate("()=>FrameFightDirector.planShot('talk')")
  assert plan['ok'],plan
  await pg.click('[data-tool="puppet"]');await pg.click('#moreBtn');await pg.click('#frameFightDirectorBtn')
  await pg.wait_for_selector('#frameImpactApply');await pg.keyboard.press('Escape')
  for w,h in [(640,360),(360,640)]:
   result=await pg.evaluate("""async([w,h])=>{
     await createProject(w,h,'D8');
     const f=curFrame();f.dur=100;f.cam={z:1.4,x:W/2,y:H/2,tr:'cut'};
     const mid=prodHold(f),next=prodHold(f);mid.dur=600;next.scene='next';
     S.frames.push(mid,next);histRebase();
     const camera=()=>JSON.stringify(S.frames.map(g=>g.cam)),old=camera(),D=FrameFightDirector;
     const a=await D.addImpact('bonk',200,.65);
     if(!a.ok || S.audio.sfx.at(-1).dt!==.2 || !camFx(1,.1).sh || !camFx(1,.1).spark || camFx(1,.05).sh)return 'initial';
     const r=await D.moveImpact(a.id,400);
     if(!r.ok || clipStart(S.audio.sfx.at(-1),'sfx',frameStartTimes())!==.4 || camFx(1,.1).sh || !camFx(1,.3).spark || !camFx(1,.3).sh)return 'move';
     if((await D.moveImpact(a.id,700)).ok||camFx(2,0).sh||camera()!==old)return 'scope';
     await undo();if(!camFx(1,.1).sh)return 'undo';
     await redo();if(!camFx(1,.3).sh)return 'redo';
     await D.addImpact('whoosh',0,1);
     return !camFx(0,0).sh && !camFx(0,0).spark && S.audio.sfx.length===2;
   }""",[w,h])
   assert result is True,result
  assert await pg.evaluate('''async()=>{
   await createProject(640,360,'duel');await kitAdd();await kitAdd();
   const f=curFrame(),next=prodHold(f);next.scene='KEEP';next.cam={x:320,y:180,z:1.2,tr:'cut'};
   S.frames.push(prodHold(f),prodHold(f),prodHold(f),next);histRebase();
   const old=JSON.stringify(next.cam);
   const result=await FrameFightDirector.applyShot('duel');
   return result.ok && f.cam.k==='follow' && S.frames[2].cam.k==='dr' && S.frames[3].cam.z===1 && JSON.stringify(next.cam)===old;
  }''')
  print('D8 shot preset planning and synchronized 200ms SFX/camera impact: PASS')
  await b.close();print('ERRORS',errs)
  if errs:raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
