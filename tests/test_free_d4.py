import os, subprocess, time, asyncio, shutil, json, base64, sys
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE);DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT);CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen([sys.executable,'-m','http.server','9721'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
import atexit;atexit.register(srv.kill);time.sleep(1)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
  pg=await b.new_page(viewport={'width':1280,'height':800});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  def check(n,ok):
   print(n,bool(ok))
   if not ok:errs.append('FAIL '+n)
  await pg.goto('http://localhost:9721/index.html');await pg.wait_for_timeout(700)
  if await pg.locator('.dlg .btns >> text=Bắt đầu vẽ').count(): await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
  await pg.wait_for_timeout(200)
  roots=await pg.evaluate("""async()=>{
    await createProject(640,360,'Đối luyện');
    assetOpt.size=3;
    await assetToLayer('arenaWide','forest',null);
    await assetToLayer('arenaWide','floor',{x:W/2,y:H*.8});
    for(const p of KIT_FIGHTERS) await kitAdd({...kitOpt,c:p.c,fighter:true});
    await assetToLayer('arenaWide','bamboo',{x:W/2,y:H*.5});
    const f=curFrame(),ids=ppRoots().filter(p=>p.kit?.o.fighter).map(p=>p.id);
    for(const p of ppRoots()) ppOffSet(f,p.id,0);
    ids.forEach((id,i)=>Object.assign(ppQ(f,id),{dx:(i?1:-1)*W*.105,dy:i?-H*.10:0}));
    setTool('puppet');
    return ids;
  }""")
  assert len(set(roots))==2 and await pg.evaluate('ppRoots().length===5')
  for move,actor in [('guard_stance',0),('punch',0),('retreat_dodge',1),('spring_jump',1)]:
   added=await pg.evaluate("""async([k,id,mirror])=>{
     await selectFrame(S.frames.length-1);
     ppSel=id; MX.sp='mid';MX.part='all';MX.mir=mirror;
     const n=S.frames.length;
     await mxUse('g:'+k);stopPlay();
     S.audio ||= {}; S.audio.sfx ||= [];
     if(k==='punch') for(const i of [3,7]) S.audio.sfx.push({id:newId(),frameId:S.frames[n+i].id,kind:'punch',vol:.9});
     return S.frames.length-n;
   }""",[move,roots[actor],bool(actor)])
   assert added>0,move
  await pg.evaluate("""async([a,b])=>{
    await stgSet({hy:Math.round(H*.4),ry:Math.round(H*.82),on:{[a]:1,[b]:1}},S.frames);
    const n=S.frames.length,mid=Math.floor(n/2);
    S.frames.forEach((f,i)=>{f.dur=Math.floor(6000*(i+1)/n)-Math.floor(6000*i/n);delete f.cam;});
    const wide={z:1,x:W/2,y:H/2},near={z:1.25,x:W*.52,y:H*.48};
    S.frames[0].cam={...near,tr:'smooth',d:2,s:wide,e:'linear'};
    S.frames[mid].cam={...wide,tr:'smooth',d:2,s:near,e:'linear'};
    S.frames[n-1].cam={...wide,tr:'cut'};
    S.xfOpt.vfps=24;
    await selectFrame(0);updateFrameUI();scheduleSave();
  }""",roots)
  stats=await pg.evaluate("""()=>({n:S.frames.length,sec:frameStartTimes()[S.frames.length],stage:S.frames.every(f=>f.lip&&f.lip.stg&&Object.keys(f.lip.stg.on).length===2),camera:[camAt(0,0).z,camAt(Math.floor(S.frames.length/2),0).z,camAt(S.frames.length-1,.4).z],sfx:S.audio.sfx.map(x=>x.kind),roles:S.pp.parts.filter(p=>!p.parent).map(p=>p.id)})""")
  print('scene stats',stats)
  check('scene duration is six seconds',abs(stats['sec']-6)<.02)
  check('both fighters remain on the stage across the whole scene',stats['stage'])
  check('camera has a wide start, push-in and return shot',stats['camera'][0]<stats['camera'][1] and stats['camera'][2]<stats['camera'][1])
  check('punch and whoosh sound events are attached to scene frames',stats['sfx'].count('punch')==2 and stats['sfx'].count('whoosh')==2)
  await pg.screenshot(path='d4-doi-luyen.png',full_page=False)
  # Render the soundtrack with the app's own mixer and verify there is audible energy.
  audio=await pg.evaluate("""async()=>{try{const total=frameStartTimes()[S.frames.length],ac=new OfflineAudioContext(1,Math.ceil(44100*total),44100);await scheduleAudio(ac,ac.destination,0,total,0);const b=await ac.startRendering(),d=b.getChannelData(0);let e=0,n=0;for(let i=0;i<d.length;i+=100){e+=Math.abs(d[i]);n++;}return {supported:true,energy:e/Math.max(1,n),duration:b.duration};}catch(e){return {supported:false,error:String(e)};}}""")
  print('audio render',audio)
  check('audio mixer can render the fight SFX track',audio['supported'] and audio['energy']>0.0001)
  # ZIP round-trip: frame ids/durations, stage tags, camera keys and SFX must survive together.
  meta="""()=>({ids:S.frames.map(f=>f.id),dur:S.frames.map(f=>f.dur),
    stage:S.frames.map(f=>f.lip.stg),cam:S.frames.map(f=>f.cam||null),
    parts:S.pp.parts.map(p=>[p.id,p.role,p.lname,p.kit?.o?.c]),sfx:S.audio.sfx.map(x=>[x.frameId,x.kind,x.vol])})"""
  before=await pg.evaluate(meta)
  old=await pg.evaluate('curProjId')
  await pg.evaluate("""()=>{window._d4MakeZip=makeZip;makeZip=files=>{window._d4Zip=window._d4MakeZip(files);return window._d4Zip;};exportZip();}""")
  await pg.wait_for_selector('.dlg:has-text("Xuất xong")',timeout=25000)
  await pg.click('.dlg .btns >> text=Đóng');await pg.wait_for_timeout(150)
  await pg.evaluate("""async()=>{await importZip(new File([window._d4Zip],'d4.zip',{type:'application/zip'}));}""")
  after=await pg.evaluate(meta)
  check('new project and same layers',await pg.evaluate('curProjId')!=old and before['parts']==after['parts'])
  check('ZIP round-trip restores the same frames and timing',before['ids']==after['ids'] and all(abs(a-b)<.02 for a,b in zip(before['dur'],after['dur'])))
  check('ZIP round-trip restores stage, camera and SFX together',before['stage']==after['stage'] and before['cam']==after['cam'] and before['sfx']==after['sfx'])
  # Video export is optional on browsers without WebCodecs. If supported, inspect the actual file duration.
  enc=await pg.evaluate("typeof VideoEncoder==='function'")
  if enc:
   result=await pg.evaluate("""async()=>{
     S.xfOpt.vfps=24;
     if(!await fastVideoCfg(...vxResSize(...xrOut()),vxFps()))return null;
     const blob=await exportVideoFast(()=>{},()=>false);
     if(!blob)throw Error('empty MP4');
     const v=document.createElement('video');
     const duration=await new Promise((resolve,reject)=>{
       v.onloadedmetadata=()=>resolve(v.duration);v.onerror=()=>reject(Error('video metadata'));
       v.src=URL.createObjectURL(blob);
     });
     window._d4Mp4=blob;
     return {duration,size:blob.size,fps:vxFps()};
   }""")
   print('video export',result)
   if result is None: print('SKIP unsupported codec')
   else:
    check('six seconds at 24 fps',result['size']>1000 and result['fps']==24 and abs(result['duration']-6)<.15)
    if shutil.which('ffprobe'):
     data=await pg.evaluate("""()=>new Promise((resolve,reject)=>{
       const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(window._d4Mp4);
     })""")
     with open('d4.mp4','wb') as out: out.write(base64.b64decode(data))
     probe=subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type,nb_frames','-of','json','d4.mp4'])
     streams=json.loads(probe)['streams']
     print(streams)
     check('144 video frames',any(t['codec_type']=='video' and t['nb_frames']=='144' for t in streams))
     if await pg.evaluate('fastAudioCfg(48000,2)'):
      check('encoded audio',any(t['codec_type']=='audio' for t in streams))
     else: print('SKIP audio codec unsupported')
    else: print('SKIP ffprobe unavailable')
  else: print('SKIP video encoding: WebCodecs VideoEncoder is unavailable')
  print('ERR',errs);await b.close()
  if errs:raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
