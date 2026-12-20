import os, subprocess, time, asyncio, atexit, shutil, json, base64
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT)
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen(['python3','-m','http.server','9751'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
atexit.register(srv.kill);time.sleep(1)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
  for w,h,key in [(1280,720,False),(720,1280,True)]:
   await scene(b,w,h,key)
  await b.close()

async def scene(b,w,h,key):
  pg=await b.new_page(viewport={'width':1280,'height':800});errs=[];requests=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  async def block(route):
   requests.append('Gemini')
   await route.abort()
  await pg.route('https://generativelanguage.googleapis.com/**',block)
  if key:await pg.add_init_script("localStorage.setItem('fs-gemini-key','FAKE-D9')")
  await pg.goto('http://localhost:9751/index.html')
  await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
  pg.set_default_timeout(30000)
  deps=await pg.evaluate("""()=>['FrameLocalScene','FramePoseCommands','FrameStudioControl','FrameFightDirector'].filter(k=>!window[k])""")
  assert not deps,'Missing dependencies: '+', '.join(deps)
  print(w,h,'open',len(requests))
  await pg.evaluate("([w,h])=>createProject(w,h,'Vo lam')",[w,h])
  async def panel(selector):
   await pg.click('[data-tool="puppet"]');await pg.click('#moreBtn')
   await pg.click(selector)
  for color in ('red','blue'):
   await panel('#frameStudioControlBtn')
   await pg.click('.dlg .btns >> text=Thêm mẫu')
   await pg.click('[data-kf="'+color+'"]')
   await pg.click('.dlg .btns >> text=Thêm võ sĩ')
   await pg.wait_for_function('n=>ppRoots().filter(r=>r.kit?.o?.fighter).length===n',arg=1 if color=='red' else 2)
  roots=await pg.evaluate("""async()=>{
    const ids=ppRoots().filter(r=>r.kit?.o?.fighter).map(r=>r.id);
  const place = (parts, x, y, tall) => { const root = parts.find(p => !p.parent); for (const f of S.frames) { f.pp = f.pp || {}; f.pp[root.id] = { r: 0, dx: 0, dy: 0, sx: 1, sy: 1 }; }
    const f = curFrame(), M = ppMats(f.pp); let y0 = 1e9, y1 = -1e9; parts.forEach(p => { [[p.ox, p.oy], [p.ox + p.c.width, p.oy + p.c.height]].forEach(([u, v]) => { const q = mApply(M[p.id], u, v); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); });
    const s = tall / (y1 - y0); for (const g of S.frames) { g.pp[root.id].sx = s; g.pp[root.id].sy = s; }
    const M2 = ppMats(f.pp), sh = parts.filter(p => /^shin/.test(p.role)).map(p => mApply(M2[p.id], p.tip.x, p.tip.y));
    for (const g of S.frames) { g.pp[root.id].dx = x - (sh[0].x + sh[1].x) / 2; g.pp[root.id].dy = y - Math.max(sh[0].y, sh[1].y); }
    return root.id; };
  const hy = bfHy(), ry = bfRy(hy), tall = (ry - hy) * 0.9;
    place(lyrParts(ids[0]),W*.25,ry,tall);
    place(lyrParts(ids[1]),W*.57,ry,tall);
    await bfInsert({n:1});histFlush();
    const st=stgOf(curFrame());
    await stgSet({...st,on:{...st.on,[ids[0]]:1,[ids[1]]:1}});
    const T=ppRoots().find(p=>p.ob).id;
  const feet = (rid, f) => { const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P); return stgFoot(rid, M, P); };
  for (const f of S.frames) { const ft = feet(T, f), q = ppQ(f, T); q.dx = (q.dx || 0) + W * 0.8 - ft.x; q.dy = (q.dy || 0) + ry - ft.y; f.ver++; }
  histFlush();
    return ids;
  }""")
  await panel('#frameLocalSceneBtn')
  desc=json.loads(await pg.input_value('#frameSceneJson'))['project']
  assert 'FAKE-D9' not in str(desc)
  arm=next(j['id'] for j in desc['joints'] if j['actorId']==roots[0] and j['role']=='armR')
  await pg.fill('#frameSceneJson','{}')
  await pg.click('#frameScenePaste')
  assert 'actorId' in await pg.inner_text('#frameSceneResult')
  event=dict(version=1,sceneId=desc['sceneId'],id='hit1',frameId=desc['frames'][0]['id'],offsetMs=0,actorId=roots[0],partId=arm,anchor='tip',kind='hit',targetId=roots[1],strength=.65,seed=17)
  await pg.fill('#frameSceneJson',json.dumps([event]))
  await pg.click('#frameScenePaste')
  assert 'add-event' in await pg.inner_text('#frameSceneResult')
  await pg.keyboard.press('Escape')
  await panel('#framePoseCommandsBtn')
  await pg.select_option('#posePart',arm)
  await pg.fill('#framePoseRot','12')
  await pg.click('#framePoseAddControl')
  await pg.click('#framePosePreview')
  await pg.click('#framePoseApply')
  await pg.wait_for_function("document.querySelector('#framePoseStatus').textContent.includes('Đã áp dụng')")
  await pg.keyboard.press('Escape')
  await pg.click('#undoBtn')
  await pg.click('#redoBtn')
  print(w,h,'preview/edit',len(requests))
  for actor,motion in [(0,'guard_stance'),(1,'retreat_dodge'),(0,'spring_jump')]:
   await panel('#frameStudioControlBtn')
   await pg.select_option('#frameActorSelect',roots[actor])
   await pg.select_option('#frameActionSelect',motion)
   await pg.click('#frameControlPreview')
   await pg.wait_for_selector('#vlFig')
   await pg.click('#frameControlApply')
   await pg.wait_for_selector('#frameControlApply',state='detached')
  # Keep the actual generated poses. The encoder, not the timeline, should output 360 frames.
  await pg.evaluate("""async()=>{
    const n=S.frames.length,hold=prodHold(S.frames.at(-1));
    hold.dur=5000;
    S.frames.forEach((f,i)=>{f.dur=Math.floor(10000*(i+1)/n)-Math.floor(10000*i/n)});
    S.frames.push(hold);
    S.xfOpt.vfps=24; S.xfOpt.res=1;await selectFrame(0);buildStrip();updateFrameUI();
  }""")
  await panel('#frameFightDirectorBtn')
  await pg.select_option('#frameShotKind','duel')
  await pg.click('#frameShotApply')
  await pg.wait_for_function("document.querySelector('#frameShotStatus').textContent.includes('Đã bám')")
  await pg.select_option('#frameImpactKind','slap')
  await pg.fill('#frameImpactMs','200')
  await pg.click('#frameImpactApply')
  await pg.wait_for_selector('#impactList option',state='attached')
  await pg.keyboard.press('Escape')
  blast=await pg.evaluate("""async([a,b])=>{
    const at=S.frames.at(-1).id;
    const result=await zcSet(a,{id:'d9-shot',at,ms:400,ch:.4,side:'R',tg:null,dir:1,
      sp:W*1.2,r:W*.03,col:'#7fd8ff',re:{[b]:'dodge'},pierce:false,v:.8,seed:3});
    return [result?.ev.map(e=>e.kind),sxEvents().map(e=>e.k)];
  }""",roots)
  print('blast',blast)
  assert blast[0]==['dodge','break'] and 'break' in blast[1],blast
  stats=await pg.evaluate("""()=>({seconds:frameStartTimes().at(-1),impact:S.audio.sfx.at(-1).dt,
    poses:new Set(S.frames.map(f=>JSON.stringify(f.pp))).size,actors:ppRoots().filter(r=>r.kit?.o?.fighter).length})""")
  assert abs(stats['seconds']-15)<.002 and stats['impact']==.2 and stats['poses']>10 and stats['actors']==2,stats
  print(stats)
  await pg.screenshot(path=f'vl-d9-{w}.png')
  # ZIP round-trip: IDs, frame duration, camera and SFX must survive.
  async def snapshot():
   return await pg.evaluate("""()=>({ids:S.frames.map(f=>f.id),dur:S.frames.map(f=>f.dur),cam:S.frames.map(f=>f.cam||null),stage:S.frames.map(f=>f.lip?.stg),pose:S.frames.map(f=>f.pp),sfx:S.audio.sfx.map(x=>[x.frameId,x.kind,x.dt,x.vol,x.vlImpact]),parts:S.pp.parts.map(p=>[p.id,p.zc||null,p.brk||null])})""")
  before=await snapshot()
  old=await pg.evaluate('curProjId')
  await pg.evaluate("""()=>{window._d9MakeZip=makeZip;makeZip=files=>{window._d9Zip=window._d9MakeZip(files);return window._d9Zip;};exportZip();}""")
  await pg.wait_for_selector('.dlg:has-text("Xuất xong")',timeout=30000);await pg.click('.dlg .btns >> text=Đóng')
  archive=await pg.evaluate("""async()=>new Promise((resolve,reject)=>{
    const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(window._d9Zip);
  })""")
  with open(f'vl-d9-{w}.zip','wb') as out:out.write(base64.b64decode(archive))
  await pg.evaluate("""async()=>importZip(new File([window._d9Zip],'d9.zip',{type:'application/zip'}))""")
  after=await snapshot()
  assert await pg.evaluate('curProjId')!=old
  # Playwright maps undefined optional flags to None. JSON omits them in ZIP.
  for data in (before,after):
   for pose in data['pose']:
    for joint in pose.values():
     for k in ('fl','h','v'):
      if joint.get(k) is None:joint.pop(k,None)
  for field in before:assert before[field]==after[field],field
  assert await pg.evaluate("sxEvents().some(e=>e.k==='break') && zcEvents().some(e=>e.kind==='dodge')")
  print(w,h,'zip',len(requests))
  await pg.evaluate('()=>{S.xfOpt.vfps=24;S.xfOpt.res=1}')
  # Video export is checked when WebCodecs is available; otherwise report explicitly.
  if await pg.evaluate("typeof VideoEncoder==='function'"):
   result=await pg.evaluate("""async()=>{if(!await fastVideoCfg(...vxResSize(...xrOut()),vxFps()))return null;const blob=await exportVideoFast(()=>{},()=>false);if(!blob)throw Error('empty MP4');const v=document.createElement('video');const duration=await new Promise((res,rej)=>{v.onloadedmetadata=()=>res(v.duration);v.onerror=()=>rej(Error('video metadata'));v.src=URL.createObjectURL(blob)});window._d9Mp4=blob;return {duration,size:blob.size,fps:vxFps()}}""")
   if result is not None:
    assert result['size']>1000 and result['fps']==24 and abs(result['duration']-15)<=1/24,result
    data=await pg.evaluate("""()=>new Promise((resolve,reject)=>{
      const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(window._d9Mp4);
    })""")
    name=f'vl-d9-{w}.mp4'
    with open(name,'wb') as out:out.write(base64.b64decode(data))
    if shutil.which('ffmpeg'):
     for i,t in enumerate((1,4,8.7,11,14),1):
      subprocess.run(['ffmpeg','-loglevel','error','-y','-ss',str(t),'-i',name,'-frames:v','1','-threads','1',f'vl-d9-{w}-shot{i}.png'],check=True)
    else:print('UNVERIFIED: ffmpeg unavailable')
    if shutil.which('ffprobe'):
     streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type,width,height,nb_frames,duration','-of','json',name]))['streams']
     print(streams)
     assert any(t['codec_type']=='video' and t['nb_frames']=='360' and (t['width'],t['height'])==(w,h) for t in streams)
     if await pg.evaluate('fastAudioCfg(48000,2)'):assert any(t['codec_type']=='audio' for t in streams)
    else:print('UNVERIFIED: ffprobe unavailable')
   else:print('UNVERIFIED: encoder unavailable')
  else:print('UNVERIFIED: WebCodecs unavailable')
  print(w,h,'export',len(requests),'ERRORS',errs)
  assert not requests and not errs
  await pg.close()
asyncio.run(main())
