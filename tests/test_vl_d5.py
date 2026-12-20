import os, subprocess, time, asyncio, atexit
from playwright.async_api import async_playwright

HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT)
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen(['python3','-m','http.server','9935'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
atexit.register(srv.kill);time.sleep(1)

async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
  pg=await b.new_page(viewport={'width':1180,'height':820});errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  await pg.goto('http://localhost:9935/index.html')
  await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
  pg.set_default_timeout(8000)
  meta=await pg.evaluate("""()=>({
    api:!!window.FrameLocalScene,
    version:window.FrameLocalScene&&FrameLocalScene.version,
    hasPreview:typeof FrameLocalScene?.preview==='function',
    button:!!document.querySelector('#frameLocalSceneBtn'),
    guard:!!window.__frameAiGuardInstalled
  })""")
  assert meta['api'] and meta['version']==1 and meta['hasPreview'] and meta['button'] and meta['guard'],meta
  summary=await pg.evaluate("()=>FrameLocalScene.summary()")
  frame=summary["frames"][0]
  valid={"version":1,"sceneId":summary["sceneId"],"id":"hit-1","frameId":frame["id"],"offsetMs":0,"actorId":"fighter-a","partId":"hand-r","anchor":"tip","kind":"hit","targetId":"fighter-b","strength":0.7,"seed":17}
  result=await pg.evaluate("(v)=>FrameLocalScene.preview([v])",valid)
  assert result['ok'] and len(result['changes'])==1,result
  for key,value in [('strength',1.2),('offsetMs',-1),('kind','eval'),('actorId','bad id')]:
   bad={**valid,key:value};r=await pg.evaluate("(v)=>FrameLocalScene.preview([v])",bad)
   assert not r['ok'] and r['changes']==[] and any(e['field']==key for e in r['errors']),(key,r)
  unknown={**valid,"script":"alert(1)"}
  r=await pg.evaluate("(v)=>FrameLocalScene.preview([v])",unknown)
  assert not r['ok'] and r['changes']==[],r
  # Gemini host requests are rejected before reaching the network.
  guard=await pg.evaluate("""async()=>{let caught='';try{await fetch('https://generativelanguage.googleapis.com/v1beta/models/test')}catch(e){caught=e.code||e.message}return caught}""")
  assert guard=='FRAME_AI_DISABLED',guard
  # A regular same-origin request is not intercepted by the AI guard.
  ordinary=await pg.evaluate("""async()=>{const r=await fetch('/index.html');return r.ok}""")
  assert ordinary,ordinary
  await pg.click('#moreBtn');await pg.click('#frameLocalSceneBtn')
  await pg.wait_for_selector('#frameSceneJson')
  print('D5 local scene API, validation, no-code execution, UI and AI network guard: PASS')
  print('PAGE_ERRORS',errs)
  await b.close()
  if errs: raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
