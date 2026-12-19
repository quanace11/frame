import os, subprocess, time, asyncio, shutil, json
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE);DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT);CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen(['python3','-m','http.server','9934'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
import atexit;atexit.register(srv.kill);time.sleep(1)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
  pg=await b.new_page(viewport={'width':1280,'height':800});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  def check(n,ok):
   print(n,bool(ok))
   if not ok:errs.append('FAIL '+n)
  await pg.goto('http://localhost:9934/index.html');await pg.wait_for_timeout(700)
  if await pg.locator('.dlg .btns >> text=Bắt đầu vẽ').count(): await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
  await pg.wait_for_timeout(200)
  prereq=await pg.evaluate("""()=>({d1:typeof KIT_FIGHTERS!=='undefined',d2:!!ASSET_CATS.arenaWide,d3:!!(MX_MOVES.guard_stance&&MX_MOVES.retreat_dodge&&MX_MOVES.spring_jump)})""")
  print('D1-D3 prerequisites currently available on main:',prereq)
  # Two independently rigged fighters, using the current kit builder as a fallback until D1 merges.
  await pg.evaluate("""async()=>{await kitAdd({...kitOpt,c:0,num:10});await kitAdd({...kitOpt,c:1,num:9});}""")
  roots=await pg.evaluate("""()=>S.pp.parts.filter(p=>!p.parent).map(p=>p.id)""")
  check('two independent sample fighters exist',len(roots)==2)
  # If D2 has merged, insert its original three layers through the existing library insertion path.
  if prereq['d2']:
   await pg.evaluate("""async()=>{await assetToLayer('arenaWide','forest',null);await assetToLayer('arenaWide','floor',null);await assetToLayer('arenaWide','bamboo',null);}""")
  # Keep the second fighter farther back; both roots share the same stage projection for every frame.
  await pg.evaluate("""async(ids)=>{const [a,b]=ids;S.frames.forEach(f=>{const q=ppQ(f,b);q.dy=(q.dy||0)-H*.16;});await stgSet({hy:Math.round(H*.4),ry:Math.round(H*.82),on:{[a]:1,[b]:1}});ppSel=a;S.cur=0;}""",roots)
  # Prefer the D3 moves when available; use the already shipped equivalent motions otherwise.
  moves=['stance','dodge','leap']
  if prereq['d3']: moves=['guard_stance','retreat_dodge','spring_jump']
  for move in moves:
   await pg.evaluate("""async(k)=>{S.cur=S.frames.length-1;ppSel=ppRoots()[0].id;if(MX_MOVES[k]){MX.sp='mid';MX.part='all';MX.mir=false;await mxUse('g:'+k);stopPlay();}else await ppGesture(k,{dur:.08});}""",move)
  # Extend stage metadata to every generated frame, then make an exact six-second scene.
  await pg.evaluate("""async(ids)=>{await stgSet({hy:Math.round(H*.4),ry:Math.round(H*.82),on:{[ids[0]]:1,[ids[1]]:1}});const d=6000/S.frames.length;S.frames.forEach(f=>f.dur=d);const n=S.frames.length,mid=Math.max(1,Math.floor(n/2));S.frames[0].cam={z:1,x:W/2,y:H/2,tr:'cut'};S.frames[mid].cam={z:1.45,x:W*.52,y:H*.48,tr:'smooth',d:1,s:{z:1,x:W/2,y:H/2},e:'linear'};S.frames[n-1].cam={z:1.1,x:W*.5,y:H*.5,tr:'smooth',d:.8,s:{z:1.45,x:W*.52,y:H*.48},e:'linear'};S.audio=S.audio||{};S.audio.sfx=[{id:newId(),frameId:S.frames[Math.floor(n*.35)].id,kind:'punch',vol:.9},{id:newId(),frameId:S.frames[Math.floor(n*.72)].id,kind:'whoosh',vol:.8}];S.cur=0;updateFrameUI();scheduleSave();}""",roots)
  stats=await pg.evaluate("""()=>({n:S.frames.length,sec:frameStartTimes()[S.frames.length],stage:S.frames.every(f=>f.lip&&f.lip.stg&&Object.keys(f.lip.stg.on).length===2),camera:[camAt(0,0).z,camAt(Math.floor(S.frames.length/2),.5).z,camAt(S.frames.length-1,.4).z],sfx:S.audio.sfx.map(x=>x.kind),roles:S.pp.parts.filter(p=>!p.parent).map(p=>p.id)})""")
  print('scene stats',stats)
  check('scene duration is six seconds',abs(stats['sec']-6)<.02)
  check('both fighters remain on the stage across the whole scene',stats['stage'])
  check('camera has a wide start, push-in and return shot',stats['camera'][0]<stats['camera'][1] and stats['camera'][2]<stats['camera'][1])
  check('two separate sound events are attached to scene frames',stats['sfx']==['punch','whoosh'])
  await pg.screenshot(path='d4-doi-luyen.png',full_page=False)
  # Render the soundtrack with the app's own mixer and verify there is audible energy.
  audio=await pg.evaluate("""async()=>{try{const total=frameStartTimes()[S.frames.length],ac=new OfflineAudioContext(1,Math.ceil(44100*total),44100);await scheduleAudio(ac,ac.destination,0,total,0);const b=await ac.startRendering(),d=b.getChannelData(0);let e=0,n=0;for(let i=0;i<d.length;i+=100){e+=Math.abs(d[i]);n++;}return {supported:true,energy:e/Math.max(1,n),duration:b.duration};}catch(e){return {supported:false,error:String(e)};}}""")
  print('audio render',audio)
  check('audio mixer can render the fight SFX track',audio['supported'] and audio['energy']>0.0001)
  # ZIP round-trip: frame ids/durations, stage tags, camera keys and SFX must survive together.
  before=await pg.evaluate("""()=>({ids:S.frames.map(f=>f.id),dur:S.frames.map(f=>f.dur),stage:S.frames.map(f=>!!(f.lip&&f.lip.stg)),cam:S.frames.map(f=>f.cam?{z:f.cam.z,tr:f.cam.tr}:null),sfx:S.audio.sfx.map(x=>[x.frameId,x.kind])})""")
  await pg.evaluate("""()=>{window._d4MakeZip=makeZip;makeZip=files=>{window._d4Zip=window._d4MakeZip(files);return window._d4Zip;};exportZip();}""")
  await pg.wait_for_selector('.dlg:has-text("Xuất xong")',timeout=25000)
  await pg.click('.dlg .btns >> text=Đóng');await pg.wait_for_timeout(150)
  await pg.evaluate("""async()=>{await importZip(new File([window._d4Zip],'d4.zip',{type:'application/zip'}));}""")
  await pg.wait_for_timeout(1800)
  after=await pg.evaluate("""()=>({ids:S.frames.map(f=>f.id),dur:S.frames.map(f=>f.dur),stage:S.frames.map(f=>!!(f.lip&&f.lip.stg)),cam:S.frames.map(f=>f.cam?{z:f.cam.z,tr:f.cam.tr}:null),sfx:S.audio.sfx.map(x=>[x.frameId,x.kind])})""")
  check('ZIP round-trip restores the same frames and timing',before['ids']==after['ids'] and all(abs(a-b)<.02 for a,b in zip(before['dur'],after['dur'])))
  check('ZIP round-trip restores stage, camera and SFX together',before['stage']==after['stage'] and before['cam']==after['cam'] and before['sfx']==after['sfx'])
  # Video export is optional on browsers without WebCodecs. If supported, inspect the actual file duration.
  enc=await pg.evaluate("typeof VideoEncoder==='function'")
  if enc:
   result=await pg.evaluate("""async()=>{try{const blob=await exportVideoFast(()=>{},()=>false);if(!blob)return 'unsupported';window._d4Mp4=Array.from(new Uint8Array(await blob.arrayBuffer()));return blob.size;}catch(e){return 'ERR '+e.message;}}""")
   print('video export',result)
   if isinstance(result,int) and result>1000 and shutil.which('ffprobe'):
    open('d4.mp4','wb').write(bytes(await pg.evaluate("window._d4Mp4")))
    probe=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1','d4.mp4'],capture_output=True,text=True)
    try: duration=float(probe.stdout.strip())
    except ValueError: duration=0
    print('export duration',duration)
    check('exported video is approximately six seconds',abs(duration-6)<.15)
   elif result=='unsupported': print('video export not supported by this browser build')
   else: check('video export returns a valid blob',isinstance(result,int) and result>1000)
  else: print('SKIP video encoding: WebCodecs VideoEncoder is unavailable')
  print('ERR',errs);await b.close()
  if errs:raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
