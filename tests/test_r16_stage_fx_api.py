import os, subprocess, time, atexit, asyncio, json
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist'); PORT='9961'
srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); atexit.register(srv.kill); time.sleep(1)
async def main():
 errors=[]
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox']); page=await b.new_page(); page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto(f'http://localhost:{PORT}/index.html'); await page.wait_for_function("typeof FrameStudioStageFX !== 'undefined'")
  got=await page.evaluate("""() => {
    const api=FrameStudioStageFX, before=api.getOptions(), schema=api.getSchema();
    const bad=api.setOptions({enabled:'yes'}), good=api.setOptions({enabled:false,lite:true,noFlash:true}), after=api.getOptions();
    api.setOptions(before);
    return {schema, bad, good, after};
  }""")
  if not got['good']['ok'] or got['bad']['ok'] or not got['after']['lite'] or not got['after']['noFlash']: errors.append(got)
  print('OK R16 stage FX API' if not errors else 'FAIL R16 stage FX API',json.dumps(got,ensure_ascii=False))
  print('ERR',json.dumps(errors,ensure_ascii=False)); await b.close()
asyncio.run(main())
