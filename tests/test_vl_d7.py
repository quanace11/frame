import os, subprocess, time, asyncio, atexit, sys
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT)
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen([sys.executable,'-m','http.server','9653'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
atexit.register(srv.kill);time.sleep(1)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
  pg=await b.new_page(viewport={'width':1180,'height':820});errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  await pg.goto('http://localhost:9653/index.html')
  await pg.click('.dlg .btns >> text=Bắt đầu vẽ');pg.set_default_timeout(8000)
  meta=await pg.evaluate("""()=>({api:!!window.FrameStudioControl,button:!!document.querySelector('#frameStudioControlBtn'),
    motions:FrameStudioControl.motions().map(m=>m.id)})""")
  assert meta['api'] and meta['button'] and all(x in meta['motions'] for x in ['guard_stance','retreat_dodge','spring_jump']),meta
  async def panel():
   await pg.click('[data-tool="puppet"]');await pg.click('#moreBtn')
   await pg.click('#frameStudioControlBtn')
  for color in ['red','blue']:
   await panel()
   await pg.click('.dlg .btns >> text=Thêm mẫu')
   await pg.click('[data-kf="'+color+'"]')
   await pg.click('.dlg .btns >> text=Thêm võ sĩ')
   await pg.wait_for_function('n=>FrameStudioControl.actors().length===n',arg=1 if color=='red' else 2)
  actors=await pg.evaluate("()=>FrameStudioControl.actors()")
  assert len(actors)==2,actors
  for i,m in enumerate(['guard_stance','retreat_dodge']):
   await panel()
   await pg.select_option('#frameActorSelect',actors[i]['id'])
   await pg.select_option('#frameActionSelect',m)
   await pg.fill('#vlLift','20')
   await pg.click('#frameControlPreview')
   await pg.wait_for_selector('#vlFig')
   await pg.click('#frameControlApply')
   await pg.wait_for_selector('#frameControlApply',state='detached')
  assert await pg.evaluate('S.cur===S.frames.length-1 && S.cur>20')
  if actors:
   p=await pg.evaluate("(id)=>FrameStudioControl.preview(id,'retreat_dodge')",actors[0]['id'])
   assert p['ok'] and p['frames']>0,p
  # Selecting a missing ID is rejected before any timeline call.
  bad=await pg.evaluate("()=>FrameStudioControl.preview('missing-actor','retreat_dodge')")
  assert not bad['ok'],bad
  print('D7 accessible UI, action catalog, preview and missing-actor rejection: PASS')
  await b.close();print('ERRORS',errs)
  if errs: raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
