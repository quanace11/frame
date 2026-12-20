import os, subprocess, time, asyncio, atexit
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT)
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen(['python3','-m','http.server','9936'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
atexit.register(srv.kill);time.sleep(1)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
  pg=await b.new_page(viewport={'width':1180,'height':820});errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  await pg.goto('http://localhost:9936/index.html')
  await pg.click('.dlg .btns >> text=Bắt đầu vẽ');pg.set_default_timeout(8000)
  meta=await pg.evaluate("()=>({api:!!window.FramePoseCommands,button:!!document.querySelector('#framePoseCommandsBtn')})")
  assert meta['api'] and meta['button'],meta
  bad=await pg.evaluate("""()=>FramePoseCommands.preview([{actorId:'nope',partId:'bad',frameIndex:999,rotationDelta:999,dx:0,dy:0}])""")
  assert not bad['ok'] and bad['changes']==[] and len(bad['errors'])>=4,bad
  before=await pg.evaluate("()=>({frames:S.frames.length,cur:S.cur})")
  result=await pg.evaluate("""async()=>FramePoseCommands.apply([{actorId:'nope',partId:'bad',frameIndex:999,rotationDelta:1,dx:0,dy:0}])""")
  after=await pg.evaluate("()=>({frames:S.frames.length,cur:S.cur})")
  assert not result['ok'] and before==after,(result,before,after)
  await pg.click('#moreBtn');await pg.click('#framePoseCommandsBtn');await pg.wait_for_selector('#framePoseCommands')
  controls=await pg.evaluate("()=>!!document.querySelector('#framePoseRot')&&!!document.querySelector('#framePoseAddControl')")
  assert controls, 'numeric pose controls missing'
  print('D6 validation, atomic rejection, no mutation on invalid input and UI: PASS')
  await b.close();print('ERRORS',errs)
  if errs: raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
