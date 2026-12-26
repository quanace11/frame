import os, subprocess, time, asyncio, atexit, sys
from playwright.async_api import async_playwright

HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT)
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen([sys.executable,'-m','http.server','9730'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
atexit.register(srv.kill);time.sleep(1)

async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
  pg=await b.new_page(viewport={'width':1180,'height':820});errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  network=[]
  async def block(route):
   network.append(route.request.url.split('?')[0]); await route.abort()
  await pg.route('https://generativelanguage.googleapis.com/**',block)
  await pg.goto('http://localhost:9730/index.html')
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
  assert not await pg.evaluate("FrameLocalScene.preview([]).ok")
  await pg.evaluate('async()=>{await kitAdd();await kitAdd();curFrame().dur=120}')
  summary=await pg.evaluate("()=>FrameLocalScene.summary()")
  frame=summary["frames"][0]
  assert frame['durationMs']==120
  valid={"version":1,"sceneId":summary["sceneId"],"id":"hit-1","frameId":frame["id"],"offsetMs":0,"actorId":summary["actors"][0]["id"],"partId":summary["joints"][0]["id"],"anchor":"tip","kind":"hit","targetId":summary["actors"][1]["id"],"strength":0.7,"seed":17}
  result=await pg.evaluate("(v)=>FrameLocalScene.preview([v])",valid)
  assert result['ok'] and len(result['changes'])==1,result
  for key,value in [('offsetMs',120),('partId',valid['targetId']),('strength',1.2),('offsetMs',-1),('kind','eval'),('actorId','bad id')]:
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
  await pg.click('[data-tool="puppet"]');await pg.click('#moreBtn');await pg.click('#frameLocalSceneBtn')
  await pg.wait_for_selector('#frameSceneJson')
  await pg.fill('#frameSceneJson','{}');await pg.click('#frameScenePaste')
  assert 'actorId' in await pg.inner_text('#frameSceneResult')
  await pg.keyboard.press('Escape')
  async def roundtrip(label):
   assert not network
   await pg.evaluate("""async()=>{await createProject(320,180,'D5');await kitAdd();await undo();await redo();
    if(!S.pp?.parts.length)throw Error('no pose');
    window._old=curProjId;const make=makeZip;makeZip=f=>(window._z=make(f));void exportZip()}""")
   await pg.wait_for_selector('.dlg:has-text("Xuất xong")',timeout=20000)
   await pg.click('.dlg .btns >> text=Đóng')
   await pg.evaluate('importZip(window._z)')
   assert await pg.evaluate('curProjId!==window._old')
   out=await pg.evaluate("async()=>typeof VideoEncoder==='function'?(await exportVideoFast(()=>{},()=>false))?.size:0")
   print(label,'ZIP/MP4',out or 'codec unavailable','AI requests',len(network))
   assert not network
  await roundtrip('empty')
  await pg.evaluate("localStorage.setItem('fs-gemini-key','FAKE-TEST')")
  await pg.reload();await pg.wait_for_timeout(600)
  await pg.evaluate('()=>{void aiKeyDialog()}')
  await pg.fill('#aiKeyIn','FAKE-TEST')
  await pg.click('.dlg .btns >> text=Kiểm tra key')
  await pg.evaluate('''async()=>{await Promise.allSettled([ksAi("demo"),geminiGenerate({key:"FAKE-TEST",model:"test",prompt:"demo",images:[]}),fetch(new URL("https://generativelanguage.googleapis.com/test"))])}''')
  assert not network,network
  assert 'FAKE-TEST' not in await pg.evaluate('JSON.stringify(FrameLocalScene.exportDescriptor())')
  await pg.keyboard.press('Escape')
  await roundtrip('saved fake key')
  print('D5 local scene API, validation, no-code execution, UI and AI network guard: PASS')
  print('ERRORS',errs)
  await b.close()
  if errs: raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
