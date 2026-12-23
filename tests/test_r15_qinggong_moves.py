import os, subprocess, time, atexit, asyncio, json
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist'); PORT='9960'
srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); atexit.register(srv.kill); time.sleep(1)
async def main():
 errors=[]
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox']); page=await b.new_page(); page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto(f'http://localhost:{PORT}/index.html'); await page.wait_for_function("typeof kcJump === 'function'")
  got=await page.evaluate("() => ['dive','spin','hover'].map(k => [k, !!KC_KINDS[k], KC_KINDS[k] && KC_KINDS[k][1].n])")
  if not all(q[1] for q in got): errors.append(got)
  print('OK R15 qinggong presets',json.dumps(got,ensure_ascii=False))
  print('ERR',json.dumps(errors,ensure_ascii=False)); await b.close()
asyncio.run(main())
