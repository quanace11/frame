import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, re, base64
from playwright.async_api import async_playwright
# ⭐ Font riêng: add a font file (IDB, FontFace), text uses it, survives reload, delete, missing-font fallback + warning, ZIP carry
srv = subprocess.Popen([sys.executable,'-m','http.server','9983'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
css = open(os.path.join(ROOT, 'src', 'css', 'fonts.css')).read()
FONT = os.path.join(OUT, 'Chu Cua Toi.woff2')
open(FONT, 'wb').write(base64.b64decode(re.search(r'base64,([A-Za-z0-9+/=]+)', css).group(1)))
# ink count of the selected text drawn alone
INK = """(()=>{const c=makeCanvas(),x=c.getContext('2d',{willReadFrequently:true}); x.fillStyle='#fff';x.fillRect(0,0,W,H); trSkip=true; drawTexts(x,curFrame(),null,0,0); trSkip=false;
  const d=x.getImageData(0,0,W,H).data; let n=0, h=0; for(let i=0;i<d.length;i+=4){ if(d[i]<100){n++; h=(h*31+i)%1000003;} } return [n,h]; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':1180,'height':820}); pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9983/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        await pg.evaluate("setTool('fx'); openTab('fx','text'); fxEdit(f=>{f.texts=[{id:'t1',str:'Tiếng Việt ổn',x:W/2,y:H/2,size:120,color:'#111111',style:'caption',rot:0}]}); fxSel='t1'; fxSyncBar()")
        await pg.wait_for_timeout(400)
        check('font row shows Có sẵn + Thêm', await pg.evaluate("!!document.querySelector('#ufRow [data-uf=\"\"].on') && !!document.getElementById('ufAdd')"))
        ink0 = await pg.evaluate(INK)
        async with pg.expect_file_chooser() as fc: await pg.click('#ufAdd')
        await (await fc.value).set_files(FONT); await pg.wait_for_timeout(1200)
        check('font added + stored', await pg.evaluate("UF.list.length===1 && UF.list[0].name==='Chu Cua Toi' && ufHas('Chu Cua Toi')"))
        check('selected text uses it', await pg.evaluate("curFrame().texts[0].font==='Chu Cua Toi'"))
        check('chip drawn in its own font, marked on', await pg.evaluate("(()=>{const b=document.querySelector('#ufRow .ufc'); return b && b.classList.contains('on') && b.style.fontFamily.includes('fsu Chu Cua Toi') && b.textContent.includes('Tiếng Việt ổn không?')})()"))
        ink1 = await pg.evaluate(INK); print('ink', ink0, ink1)
        check('text drawn differently with the new font', ink1 != ink0 and ink1[0] > 500)
        await pg.screenshot(path='font_rieng.png')
        # new text picks the chosen font when nothing selected
        await pg.evaluate("fxSel=null; fxSyncBar(); ufChoose('Chu Cua Toi')")
        check('next new text font', await pg.evaluate("ufNew==='Chu Cua Toi'"))
        await pg.evaluate("ufChoose('')")
        # undo of the font change
        await pg.evaluate("fxSel='t1'; fxSyncBar(); ufChoose('')"); await pg.wait_for_timeout(700)
        check('back to built-in', await pg.evaluate("!curFrame().texts[0].font"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo restores the font', await pg.evaluate("curFrame().texts[0].font==='Chu Cua Toi'"))
        # ZIP carries the font
        out = await pg.evaluate("(async()=>{const files=[]; const l=await ufZipOut(files); return [l, files.map(f=>[f.name,f.data.length])]})()"); print('zip', out)
        check('ZIP has fonts/…woff2', len(out[0]) == 1 and out[1][0][0].startswith('fonts/') and out[1][0][1] > 1000)
        await pg.evaluate("saveProject && saveProject()"); await pg.wait_for_timeout(800)
        # reload: font is loaded from IndexedDB, text keeps it
        await pg.reload(); await pg.wait_for_timeout(1800)
        d = await pg.query_selector('.dlg .btns >> text=Bắt đầu vẽ')
        if d: await d.click(); await pg.wait_for_timeout(300)
        check('after reload: font registered', await pg.evaluate("(async()=>{await ufReady(); return ufHas('Chu Cua Toi')})()"))
        await pg.evaluate("fontsReady()")
        # delete with long-press (contextmenu) → modal → Xoá
        await pg.evaluate("setTool('fx'); openTab('fx','text'); fxSel=(curFrame().texts[0]||{}).id||null; fxSyncBar()"); await pg.wait_for_timeout(300)
        await pg.dispatch_event('#ufRow .ufc', 'contextmenu'); await pg.wait_for_timeout(300)
        await pg.click('.dlg .btns >> text=Xoá'); await pg.wait_for_timeout(500)
        check('deleted', await pg.evaluate("UF.list.length===0 && !ufHas('Chu Cua Toi')"))
        # missing font: built-in font + a warning once + ⚠ chip
        await pg.evaluate("window.__tl=[]; const t0=toast; toast=(m,ms)=>{__tl.push(m); t0(m,ms)}; UF.warned.clear(); fxEdit(f=>{f.texts=[{id:'t2',str:'Xin chào',x:W/2,y:H/2,size:120,color:'#111111',style:'caption',rot:0,font:'Chu Cua Toi'}]}); fxSel='t2'; fxSyncBar()")
        await pg.wait_for_timeout(400)
        check('missing font warned', 'chưa có font' in (await pg.evaluate("__tl.join('|')")) and (await pg.evaluate("__tl.filter(m=>m.includes('chưa có font')).length")) == 1)
        check('⚠ chip for missing font', await pg.evaluate("!!document.querySelector('#ufRow .miss')"))
        check('draws with built-in font', await pg.evaluate("fxFont('caption','Chu Cua Toi').includes('system-ui') && !fxFont('caption','Chu Cua Toi').includes('fsu')"))
        # opening a ZIP brings the font back
        b64 = base64.b64encode(open(FONT,'rb').read()).decode()
        await pg.evaluate("""(async(b64)=>{const s=atob(b64),u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); await ufZipIn([{name:'Chu Cua Toi', file:'fonts/x.woff2', ext:'woff2'}], f=>f==='fonts/x.woff2'?u.buffer:null)})""", b64)
        await pg.wait_for_timeout(400)
        check('ZIP import re-adds the font', await pg.evaluate("ufHas('Chu Cua Toi') && UF.list.length===1"))
        check('find entry', await pg.evaluate("FEATURES.some(f=>f.id==='ufont')"))
        await b.close()
        print('ERR', errs)
asyncio.run(main())
