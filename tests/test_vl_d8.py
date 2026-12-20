import os, subprocess, time, asyncio, atexit
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT)
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen(['python3','-m','http.server','9938'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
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
  applied=await pg.evaluate("async()=>FrameFightDirector.addImpact('bonk',200,0.65)")
  assert applied['ok'],applied
  state=await pg.evaluate("""()=>{const f=S.frames[S.cur],s=(S.audio.sfx||[]).at(-1);return {dt:s&&s.dt,d:f.cam&&f.cam.d,hit:f.cam&&f.cam.hit,kind:s&&s.kind,frameId:s&&s.frameId===f.id}}""")
  assert state['dt']==0.2 and state['d']==0.2 and state['hit']==0.65 and state['kind']=='bonk' and state['frameId'],state
  print('D8 shot preset planning and synchronized 200ms SFX/camera impact: PASS')
  await b.close();print('ERRORS',errs)
  if errs:raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
