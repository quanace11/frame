import os, subprocess, time, atexit, asyncio, json
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist'); PORT='9963'
srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); atexit.register(srv.kill); time.sleep(1)
async def main():
 errors=[]
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox']); page=await b.new_page(); page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto(f'http://localhost:{PORT}/index.html'); await page.wait_for_function("typeof FrameStudioFightDirector !== 'undefined'")
  got=await page.evaluate("""() => {
    const s=FrameStudioFightDirector.getSchema();
    return {version:FrameStudioFightDirector.version, plan:typeof FrameStudioFightDirector.plan,
      render:typeof FrameStudioFightDirector.render, ground:!!s.ground, routes:s.routing};
  }""")
  if got['version']!=1 or got['plan']!='function' or got['render']!='function' or not got['ground']: errors.append(got)
  print('OK R17 unified fight director',json.dumps(got,ensure_ascii=False))
  print('ERR',json.dumps(errors,ensure_ascii=False)); await b.close()
asyncio.run(main())
