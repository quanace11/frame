import os, subprocess, time, asyncio, sys
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE);DIST=os.environ.get('FS_DIST') or os.path.join(ROOT,'dist')
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);os.chdir(OUT);CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
srv=subprocess.Popen([sys.executable,'-m','http.server','9932'],cwd=DIST,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
import atexit;atexit.register(srv.kill);time.sleep(1)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox']);pg=await b.new_page(viewport={'width':1180,'height':820});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  def check(n,ok):
   print(n,bool(ok))
   if not ok:errs.append('FAIL '+n)
  await pg.goto('http://localhost:9932/index.html');await pg.wait_for_timeout(500)
  wide=await pg.evaluate("""(()=>{const C=ASSET_CATS.arenaWide;return {ratio:C.w/C.h,keys:Object.keys(C.items),pixels:Object.keys(C.items).map(k=>{const c=assetRender('arenaWide',k,1,{...assetOpt,flip:false}),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let a=0,z=0;for(let i=3;i<d.length;i+=4)d[i]?a++:z++;return {a,z};})}})()""")
  tall=await pg.evaluate("""(()=>{const C=ASSET_CATS.arenaTall;return {ratio:C.w/C.h,keys:Object.keys(C.items),pixels:Object.keys(C.items).map(k=>{const c=assetRender('arenaTall',k,1,{...assetOpt,flip:false}),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let a=0,z=0;for(let i=3;i<d.length;i+=4)d[i]?a++:z++;return {a,z};})}})()""")
  check('wide 16:9 group contains floor, forest and bamboo',abs(wide['ratio']-16/9)<.002 and wide['keys']==['floor','forest','bamboo'])
  check('portrait 9:16 group contains all three matching layers',abs(tall['ratio']-9/16)<.002 and tall['keys']==['floor','forest','bamboo'])
  check('all six original drawings render visible pixels',all(v['a']>1000 for v in wide['pixels']+tall['pixels']))
  check('forest and foreground art retain transparent pixels',all(v['z']>1000 for v in [wide['pixels'][1],wide['pixels'][2],tall['pixels'][1],tall['pixels'][2]]))
  lib=await pg.evaluate("""async()=> (await libList('asset')).map(x=>x.id).filter(x=>x.startsWith('asset:arena'))""")
  check('all six items appear in the existing Kho hình asset tab',len(lib)==6 and 'asset:arenaWide:floor' in lib and 'asset:arenaTall:bamboo' in lib)
  await pg.evaluate("""async()=>{await assetToLayer('arenaWide','floor',null);window._arenaInserted=S.pp?S.pp.parts.length:0;}""")
  check('floor inserts through the existing asset-to-layer path',await pg.evaluate("S.pp && S.pp.parts.length>0"))
  print('ERR',errs);await b.close()
  if errs:raise AssertionError('; '.join(errs))
asyncio.run(main());srv.kill()
