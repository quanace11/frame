import os, subprocess, time, asyncio, atexit, shutil, json, base64
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT)
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen(['python3','-m','http.server','9939'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
atexit.register(srv.kill);time.sleep(1)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
  pg=await b.new_page(viewport={'width':1280,'height':800});errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  await pg.goto('http://localhost:9939/index.html');await pg.wait_for_timeout(500)
  if await pg.locator('.dlg .btns >> text=Bắt đầu vẽ').count():await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
  await pg.wait_for_timeout(150)
  deps=await pg.evaluate("""()=>['FrameLocalScene','FramePoseCommands','FrameStudioControl','FrameFightDirector'].filter(k=>!window[k])""")
  if deps:
   print('BLOCKED: waiting for merged ChatGPT prerequisites: '+', '.join(deps))
   await b.close();print('ERRORS',errs)
   if errs:raise AssertionError('; '.join(errs))
   return
  roots=await pg.evaluate("""async()=>{
    await createProject(640,360,'Vo lam 15 giay');
    assetOpt.size=3;
    await assetToLayer('arenaWide','forest',null);
    await assetToLayer('arenaWide','floor',{x:W/2,y:H*.8});
    for(const p of KIT_FIGHTERS) await kitAdd({...kitOpt,c:p.c,fighter:true});
    await assetToLayer('arenaWide','bamboo',{x:W/2,y:H*.5});
    const ids=ppRoots().filter(p=>p.kit?.o.fighter).map(p=>p.id);
    ids.forEach((id,i)=>Object.assign(ppQ(curFrame(),id),{dx:(i?1:-1)*W*.105,dy:i?-H*.1:0}));
    setTool('puppet');return ids;
  }""")
  assert len(roots)==2,roots
  # D5: validate one schema-v1 event against real actor/part/frame IDs.
  event=await pg.evaluate("""()=>{
    const s=FrameLocalScene.summary(),a=s.actors[0],j=s.joints.find(x=>x.actorId===a.id);
    return FrameLocalScene.preview([{version:1,sceneId:s.sceneId,id:'d9-hit',frameId:s.frames[0].id,offsetMs:0,
      actorId:a.id,partId:j.id,anchor:'tip',kind:'hit',targetId:s.actors[1]?.id,strength:.65,seed:17}]);
  }""")
  assert event['ok'],event
  # D6: a safe pose edit is applied as one undo transaction.
  pose=await pg.evaluate("""async()=>{
    const s=FrameLocalScene.summary(),a=s.actors[0],j=s.joints.find(x=>x.actorId===a.id);
    return FramePoseCommands.apply([{actorId:a.id,partId:j.id,frameIndex:0,rotationDelta:3,dx:0,dy:0}]);
  }""")
  assert pose['ok'],pose
  # D7: use the labeled UI control API, never a script string or AI endpoint.
  action=await pg.evaluate("(id)=>FrameStudioControl.run(id,'guard_stance')",roots[0])
  assert action['ok'],action
  # Normalize to exactly 360 frames / 15,000 ms at 24 fps for the final render.
  await pg.evaluate("""()=>{
    const base=curFrame(),frames=[];
    for(let i=0;i<360;i++){const f=i===0?base:frameCopyOf(base);f.dur=Math.floor(15000*(i+1)/360)-Math.floor(15000*i/360);f.scene='Vo lam';frames.push(f);}
    S.frames.splice(0,S.frames.length,...frames);loaded.push(...frames);S.cur=0;
    S.audio=S.audio||{};S.audio.sfx=[];
    const wide={z:1,x:W/2,y:H/2},near={z:1.55,x:W*.52,y:H*.47};
    [0,72,144,216,288,359].forEach((i,k)=>S.frames[i].cam=k===0?{...wide,tr:'cut'}:k===5?{...wide,tr:'cut'}:{...near,tr:'cut'});
    S.xfOpt.vfps=24;buildStrip();updateFrameUI();scheduleSave();
  }""")
  # D8: camera and SFX share one exact 200ms impact offset.
  impact=await pg.evaluate("async()=>FrameFightDirector.addImpact('bonk',200,.65)")
  assert impact['ok'],impact
  stats=await pg.evaluate("""()=>({frames:S.frames.length,seconds:frameStartTimes()[S.frames.length],dur:S.frames.reduce((a,f)=>a+f.dur,0),
    impact:S.audio.sfx.at(-1).dt,camera:S.frames[S.cur].cam.d,hit:S.frames[S.cur].cam.hit,
    actors:FrameLocalScene.summary().actors.length})""")
  assert stats['frames']==360 and abs(stats['seconds']-15)<.002 and stats['dur']==15000,stats
  assert stats['impact']==.2 and stats['camera']==.2 and stats['hit']==.65 and stats['actors']>=2,stats
  await pg.screenshot(path='vl-d9-15s.png',full_page=False)
  print('D9 integrated scene stats',stats)
  # ZIP round-trip: IDs, frame duration, camera and SFX must survive.
  before=await pg.evaluate("""()=>({ids:S.frames.map(f=>f.id),dur:S.frames.map(f=>f.dur),cam:S.frames.map(f=>f.cam||null),sfx:S.audio.sfx.map(x=>[x.frameId,x.kind,x.dt,x.vol]),parts:S.pp.parts.map(p=>p.id)})""")
  old=await pg.evaluate('curProjId')
  await pg.evaluate("""()=>{window._d9MakeZip=makeZip;makeZip=files=>{window._d9Zip=window._d9MakeZip(files);return window._d9Zip;};exportZip();}""")
  await pg.wait_for_selector('.dlg:has-text("Xuất xong")',timeout=30000);await pg.click('.dlg .btns >> text=Đóng')
  await pg.evaluate("""async()=>importZip(new File([window._d9Zip],'d9.zip',{type:'application/zip'}))""")
  after=await pg.evaluate("""()=>({ids:S.frames.map(f=>f.id),dur:S.frames.map(f=>f.dur),cam:S.frames.map(f=>f.cam||null),sfx:S.audio.sfx.map(x=>[x.frameId,x.kind,x.dt,x.vol]),parts:S.pp.parts.map(p=>p.id)})""")
  assert await pg.evaluate('curProjId')!=old and before==after,(before,after)
  # Video export is checked when WebCodecs is available; otherwise report explicitly.
  if await pg.evaluate("typeof VideoEncoder==='function'"):
   result=await pg.evaluate("""async()=>{if(!await fastVideoCfg(...vxResSize(...xrOut()),vxFps()))return null;const blob=await exportVideoFast(()=>{},()=>false);if(!blob)throw Error('empty MP4');const v=document.createElement('video');const duration=await new Promise((res,rej)=>{v.onloadedmetadata=()=>res(v.duration);v.onerror=()=>rej(Error('video metadata'));v.src=URL.createObjectURL(blob)});window._d9Mp4=blob;return {duration,size:blob.size,fps:vxFps()}}""")
   if result is not None:assert result['size']>1000 and result['fps']==24 and abs(result['duration']-15)<.15,result
   else:print('UNVERIFIED: browser encoder configuration unavailable')
  else:print('UNVERIFIED: WebCodecs VideoEncoder unavailable')
  portrait=await pg.evaluate("""async()=>{await createProject(360,640,'Vo lam doc');const shot=camClamp({z:1.25,x:W/2,y:H/2});return {w:W,h:H,shot};}""")
  assert portrait['w']==360 and portrait['h']==640 and portrait['shot']['z']>=1,portrait

  await b.close();print('ERRORS',errs)
  if errs:raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
