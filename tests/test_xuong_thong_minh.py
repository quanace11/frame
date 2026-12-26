import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9898'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🧠 Xương thông minh: in 🦴 Xưởng, tab 🧠 Thông minh: ① the forearm controls, ② Đặt dáng đầu, ③ forearm turned 90°,
# the "muscle" piece turned + grown, Đặt dáng cuối → a smart bone; the 0–100% slider shows it; ✓ Xong puts it on the
# character root (keyed by charRid). In the project the forearm's angle drives the muscle (half way = half), f.pp never
# holds the muscle offset, ✓ Bật/Tắt and 🗑 work, saved + reloaded, through 🧍 Kho (new ids), reopened in the workshop,
# undo, and a picture switch at t ≥ 0.5. A character without smart bones draws exactly as before (same pose object).
SETUP = """(()=>{ const mk=(w,h,col)=>{ const c=makeCanvas(w,h), x=c.getContext('2d'); x.fillStyle=col; x.fillRect(0,0,w,h); x.strokeStyle='#222'; x.lineWidth=4; x.strokeRect(2,2,w-4,h-4); return c; };
  const t=rsNewPiece(mk(160,260,'#3a7be0'),{name:'Thân',x:540,y:700}); t.role='torso';
  const a=rsNewPiece(mk(60,200,'#f2c9a0'),{name:'Bắp tay',x:660,y:670}); a.role='armR'; a.parent=t.id; a.jx=30; a.jy=10;
  const f=rsNewPiece(mk(50,180,'#f2c9a0'),{name:'Cẳng tay',x:660,y:850}); f.role='foreR'; f.parent=a.id; f.jx=25; f.jy=8;
  const m=rsNewPiece(mk(40,60,'#e05a5a'),{name:'Cơ',x:675,y:660}); m.parent=a.id; m.jx=20; m.jy=30; m.z=9;
  RS.pcs.push(t,a,f,m); rsChanged(); window._ids={t:t.id,a:a.id,f:f.id,m:m.id}; return true; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}, has_touch=True); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def ok(c, m):
            print(('ok  ' if c else 'FAIL'), m)
            if not c: errs.append(m)
        await pg.goto('http://localhost:9898/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        # a character without smart bones: the pose object goes through untouched
        ok(await pg.evaluate("(()=>{ const q={a:{r:3}}; return smPose(q)===q; })()"), 'no smart bones = the same pose (old projects draw as before)')
        await pg.evaluate("void rsOpen()"); await pg.wait_for_timeout(500)
        await pg.evaluate(SETUP)
        await pg.click('[data-rsm="smart"]'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("document.querySelectorAll('#rsTools .smStep').length===3"), '🧠 tab shows 3 numbered steps')
        ok(await pg.evaluate("document.querySelector('[data-sma=\"start\"]').disabled && document.querySelector('[data-sma=\"end\"]').disabled"), 'steps 2 + 3 wait for step 1')
        # ① tap the forearm (canvas touch) then "Mảnh này điều khiển"
        D2S = """([x,y])=>{ const r=RS.cv.getBoundingClientRect(), q=mApply(RS.vw,x,y); return [r.left+q.x/DPR, r.top+q.y/DPR]; }"""
        async def drag(src, dst):
            a = await pg.evaluate(D2S, src); z = await pg.evaluate(D2S, dst)
            await pg.evaluate("""async ([a,z])=>{ const cv=RS.cv, mk=(t,x,y)=>new PointerEvent(t,{pointerId:3,pointerType:'touch',clientX:x,clientY:y,pressure:0.5,buttons:1,bubbles:true,cancelable:true});
              cv.dispatchEvent(mk('pointerdown',a[0],a[1])); for(let k=1;k<=12;k++){ cv.dispatchEvent(mk('pointermove',a[0]+(z[0]-a[0])*k/12,a[1]+(z[1]-a[1])*k/12)); await new Promise(r=>setTimeout(r,5)); } cv.dispatchEvent(mk('pointerup',z[0],z[1])); }""", [a, z])
            await pg.wait_for_timeout(100)
        await drag([660, 900], [660, 900])
        ok(await pg.evaluate("RS.sel===_ids.f"), 'tapping the forearm selects it')
        await pg.click('[data-sma="ctl"]'); await pg.click('[data-sma="start"]')
        ok(await pg.evaluate("RS.smCtl===_ids.f && RS.smStart && RS.smStart.a0===0"), '① control + ② start pose recorded')
        # ③ turn the forearm ~90° (drag its end round the elbow), turn + grow the muscle, Đặt dáng cuối
        j = await pg.evaluate("(()=>{ const p=rsPc(_ids.f); return rsJD(p); })()")
        await drag([j['x'], j['y'] + 150], [j['x'] - 150, j['y'] + 2])
        r = await pg.evaluate("RS.sp[_ids.f].r")
        ok(80 < r < 100, 'forearm turned by dragging ~90°: %.1f' % r)
        await pg.evaluate("RS.sel=_ids.m; RS.sp[_ids.m]={r:-20}; smRsAct('bg'); smRsAct('bg'); smRsAct('bg')")
        await pg.screenshot(path='xtm_1_cuoi.png')
        await pg.click('[data-sma="end"]'); await pg.wait_for_timeout(200)
        s = await pg.evaluate("RS.smart[0]")
        ok(s and s['ctl'] == await pg.evaluate("_ids.f") and abs(s['a1'] - r) < 0.01 and list(s['d'].keys()) == [await pg.evaluate("_ids.m")], 'smart bone made: forearm → muscle only: %s' % s)
        ok(s and abs(s['d'][await pg.evaluate("_ids.m")]['r'] + 20) < 0.01 and s['d'][await pg.evaluate("_ids.m")]['sx'] > 0.25, 'end pose difference: turn + size')
        ok(await pg.evaluate("RS.undo.length>0 && Object.keys(RS.sp).length===0"), 'one workshop undo step, pose cleared')
        # slider: 50% = half way
        await pg.evaluate("(()=>{ const i=document.querySelector('#smT'); i.value=50; i.dispatchEvent(new Event('input')); })()")
        v = await pg.evaluate("(()=>{ const v=smRsView(); return [v[_ids.f].r, v[_ids.m].r, v[_ids.m].s]; })()")
        ok(abs(v[0] - r / 2) < 0.01 and abs(v[1] + 10) < 0.01 and abs(v[2] - (1 + s['d'][await pg.evaluate("_ids.m")]['sx'] / 2)) < 0.01, 'slider 50%% = half way: %s' % v)
        await pg.screenshot(path='xtm_2_thu.png')
        # workshop undo / redo keep the list
        await pg.evaluate("rsUndo()"); ok(await pg.evaluate("RS.smart.length===0"), 'workshop undo removes it')
        await pg.evaluate("rsRedo()"); ok(await pg.evaluate("RS.smart.length===1"), 'redo brings it back')
        # ✓ Xong → character
        await pg.evaluate("document.querySelector('#rsDone').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#rsKho').checked=false")
        await pg.click('.ov .btns >> text=✓ Tạo nhân vật'); await pg.wait_for_timeout(900)
        for _ in range(2):
            if await pg.evaluate("!!document.querySelector('.ov')"): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        root = await pg.evaluate("(()=>{ const r=ppPart(_ids.t); return r && r.smart; })()")
        ok(root and len(root) == 1 and root[0]['ctl'] == await pg.evaluate("charRid(ppPart(_ids.f))"), 'smart bone stored on the character root: %s' % (root and root[0]['ctl']))
        # in the project: the forearm angle drives the muscle
        M = """(r)=>{ const f=curFrame(); f.pp=f.pp||{}; f.pp[_ids.f]={...(f.pp[_ids.f]||{}), r}; const M=ppMats(f.pp), A=ppMats({...f.pp,[_ids.f]:{...f.pp[_ids.f],r:0}}); return [Math.atan2(M[_ids.m][1],M[_ids.m][0])/DEG - Math.atan2(A[_ids.m][1],A[_ids.m][0])/DEG + r*0, Math.hypot(M[_ids.m][0],M[_ids.m][1]), !(f.pp[_ids.m]&&(f.pp[_ids.m].r||f.pp[_ids.m].sx))]; }"""
        a0 = await pg.evaluate(M, 0); a1 = await pg.evaluate(M, r); ah = await pg.evaluate(M, r / 2)
        print('muscle', a0, ah, a1)
        ok(abs(a1[0] + 20) < 0.5 and a1[1] > 1.25, 'forearm at the end angle: muscle turned −20° + bigger')
        ok(abs(ah[0] + 10) < 0.5, 'half way: half the turn')
        ok(a1[2] and ah[2], 'f.pp never holds the driven offset')
        ok(await pg.evaluate(f"(()=>{{ const q={{[_ids.f]:{{r:{r*2}}}}}, M=ppMats(q), A=ppMats({{[_ids.f]:{{r:{r}}}}}); return Math.abs(M[_ids.m][0]-A[_ids.m][0])<1e-9; }})()"), 'past the end angle it stays at 100%')
        # off / on
        await pg.evaluate("(()=>{ const r=ppPart(_ids.t); r.smart=[{...r.smart[0], on:false}]; })()")
        ok(abs((await pg.evaluate(M, r))[0]) < 0.5, 'turned off: no effect')
        await pg.evaluate("(()=>{ const r=ppPart(_ids.t); r.smart=[{...r.smart[0], on:true}]; })()")
        # picture switch at t >= 0.5
        sw = await pg.evaluate(f"(()=>{{ const r=ppPart(_ids.t), k=charRid(ppPart(_ids.m)), s=r.smart[0]; const L=[{{...s, d:{{[k]:{{...s.d[k], v:1}}}}}}]; const at=t=>smApply(L,{{[_ids.f]:{{r:{r}*t}}}},x=>x===s.ctl?_ids.f:x===k?_ids.m:null)[_ids.m].v; return [at(0.4)||0, at(0.6)]; }})()")
        ok(sw == [0, 1], 'picture switches once t ≥ 0.5: %s' % sw)
        # save + reload
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(900); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("window._ids=JSON.parse(sessionStorage.getItem('x')||'null')||window._ids")
        ok(await pg.evaluate("S.pp.parts.some(p=>!p.parent&&p.smart&&p.smart.length===1)"), 'kept after save + reload')
        # 🧍 Kho → new ids, still driven
        res = await pg.evaluate("""(async()=>{ const root=S.pp.parts.find(p=>!p.parent&&p.smart); const e=await charLibStore(charParts(root),'Cơ bắp'); const map=await charAddRec(await charRecOf(e.id), {id:e.id, v:1});
          const nr=ppPart(Object.values(map).find(id=>!ppPart(id).parent)); const by=n=>charParts(nr).find(q=>q.name.startsWith(n)).id; const fo=by('Cẳng tay'), mu=by('Cơ'), s=nr.smart&&nr.smart[0];
          const A=ppMats({}), B=ppMats({[fo]:{r:s.a1}}); return [!!s, Math.atan2(B[mu][1],B[mu][0])/DEG-Math.atan2(A[mu][1],A[mu][0])/DEG]; })()""")
        ok(res[0] and abs(res[1] + 20) < 0.5, 'through 🧍 Kho (new part ids) the smart bone still drives: %s' % res)
        # reopen in the workshop: the list comes back keyed by piece ids
        await pg.evaluate("ppSel=S.pp.parts.find(p=>!p.parent&&p.smart).id; void rsOpen(ppSel)"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("RS.smart.length===1 && !!rsPc(RS.smart[0].ctl) && Object.keys(RS.smart[0].d).every(k=>!!rsPc(k))"), 'reopened in the workshop with its smart bone')
        await pg.click('[data-rsm="smart"]'); await pg.wait_for_timeout(200)
        await pg.click('.smItem [data-sml="del"]'); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("RS.smart.length===0"), '🗑 deletes it')
        await pg.evaluate("document.querySelector('#rsDone').click()"); await pg.wait_for_timeout(900)
        ok(await pg.evaluate("!RS && !ppPart(ppSel).smart"), '✓ Xong writes the removal back')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("!!(ppPart(ppSel).smart&&ppPart(ppSel).smart.length)"), 'undo brings the smart bone back')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
