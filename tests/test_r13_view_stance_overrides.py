import os, subprocess, time, atexit, asyncio, json
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist'); PORT='9959'
srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); atexit.register(srv.kill); time.sleep(1)
async def main():
 errors=[]
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox']); page=await b.new_page(); page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto(f'http://localhost:{PORT}/index.html'); await page.wait_for_timeout(800)
  ok=await page.evaluate("() => typeof FrameStudioFight3D !== 'undefined' && typeof FrameStudioFight3D.getSchema === 'function'")
  if not ok: errors.append('Fight API did not load')
  print('OK R13 fight API loaded' if ok else 'FAIL R13 fight API loaded')
  print('ERR',json.dumps(errors,ensure_ascii=False)); await b.close()
asyncio.run(main())
