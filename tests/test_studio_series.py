import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9873'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9873/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        pg.set_default_timeout(6500)
        ok(await pg.evaluate("""async()=>{
          const a=curProjId;
          await createProject(320,180,'B'); const b=curProjId;
          curFrame().dur=555;await saveNow();curFrame().dur=999;scheduleSave();
          const orig=idbBlobPut;
          idbBlobPut=async()=>{throw Error('mock disk full')};
          try {
            const res=await openProject(a);
            return res===false && curProjId===b && curFrame().dur===999 &&
                (await idbGet('project:'+b)).frames[0].dur===555;
          } finally { idbBlobPut=orig; }
        }"""), "failed save blocks project switch")
        await pg.click('text=Ở lại')
        ok(await pg.evaluate("""async()=>{
          if(!await saveNow())return false;
          const orig=idbBlobPut;
          idbBlobPut=async(...args)=>{await new Promise(r=>setTimeout(r,120));return orig(...args)};
          try { return !await saveNow(10) } finally { idbBlobPut=orig }
        }"""), "timeout never reports saved")
        # máy chậm: 6 frame, mỗi ảnh mã hoá 120 ms, chờ tối đa 400 ms KHÔNG tiến triển -> vẫn là lưu được, không phải lỗi
        ok(await pg.evaluate("""async()=>{
          await saveNow(); const tb=toBlob, keep=S.frames.slice(); let n=0;
          for(let k=0;k<5;k++){const f=newFrameObj(curFrame().bgId); S.frames.push(f);} S.frames.forEach(f=>f.ver++);
          toBlob=async(...a)=>{n++;await new Promise(r=>setTimeout(r,120));return tb(...a)};
          const t0=Date.now();
          try { const r=await saveNow(400); return r&&n>=6&&Date.now()-t0>600; } finally { toBlob=tb; S.frames=keep; buildStrip(); }
        }"""), "slow save that keeps moving is not a failed save")
        await pg.evaluate("saveNow()")
        ok(await pg.evaluate("""async()=>{
          const before=toBlob;curFrame().ver++;
          try {toBlob=async()=>null;return !await saveNow();} finally {toBlob=before;}
        }"""), "failed canvas encoding prevents save")
        await pg.evaluate("saveNow()")
        ok(await pg.evaluate(r"""()=>prodParse('MINH:\nChuyến tàu vừa đi rồi.\n\nIm lặng ba giây.')[0].gap===3"""), "scripted pause")

        script = '\n\n'.join('## CẢNH %d – Tên\n\n%s – %s\n\nLAN ANH:\n\n"Đi thôi!"' % (i+1,a,b) for i,(a,b) in enumerate(zip(
            '00:00 00:45 01:55 02:45 03:55 05:10 06:00 07:00'.split(),
            '00:45 01:55 02:45 03:55 05:10 06:00 07:00 07:20'.split())))
        ok(await pg.evaluate("""async txt=>{
          const cards=ksSplit(txt);
          await ksBuild(cards,'new');
          return cards.length===8 && frameStartTimes().at(-1)===440 && prodParse(curFrame().xn)[0].name==='LAN ANH'
        }""", script), "8 scenes, exact 440 seconds")
        ok(await pg.evaluate(r"""()=>ksSplit(Array(65).fill('a').join('\n\n')).length===65 && ksClean([{say:'a'.repeat(600),sec:75}])[0].say.length===600"""), "no 60 card / 400 char truncation")
        await pg.click('#menuBtn')
        await pg.click('[data-m=studio]')
        await pg.fill('#prodTitle','Chuyến tàu')
        await pg.select_option('[data-state="0"]','4')
        await pg.click('#prodKeep')
        await pg.wait_for_selector('#prodTitle')
        ok(await pg.input_value('#prodTitle')=='Chuyến tàu' and await pg.input_value('[data-state="0"]')=='4', "series and status retained")
        await pg.click('[data-lines="0"]')
        await pg.click('text=Lưu bảng')
        ok(await pg.evaluate("""async()=>{await saveNow();const p=await idbGet('project:'+curProjId);
          return p.ser.studio[curFrame().id].lines[0].say==='Đi thôi!' && p.ser.name==='Chuyến tàu'}"""),"saved dialogue")
        ok(await pg.evaluate("""async()=>{
          await createProject(320,180,'10 minutes');
          await ksBuild(Array.from({length:599},(_,i)=>({name:'Shot '+i,sec:1})),'end');
          curFrame(); S.frames[0].dur=1000;
          await buildPlayCache([40,49]);
          return frameStartTimes().at(-1)===600 && pqBuilt()===12 && loaded.length<=MAX_LOADED;
        }"""),"10 minute project, range cache bounded")
        await pg.evaluate("""async()=>{await createProject(480,270,'Test');await kitAdd();await kitAdd();curFrame().dur=2000;setTool('puppet');}""")
        ok(await pg.evaluate("""async()=>{
          const [a,b]=ppRoots();
          await prodDirect(sceneList()[0],[{rid:a.id,listener:b.id,say:'Đi thôi',sec:1,gap:1,shot:'close',reaction:'wow'}]);
          return Math.abs(frameStartTimes().at(-1)-2)<0.001 && !!curFrame().cam && S.frames.length>=2;
        }"""),"dialogue, reaction, pause and camera keep duration")
        ok(await pg.evaluate("""async()=>{
          const [a,b]=ppRoots(),next=S.frames[1]; next.scene='KEEP'; const d=next.dur;
          const n=await fcApply({a:a.id,b:b.id,beats:[{atk:'punch',re:'block'}],lock:true,hitMs:160,dur:80});
          return n>0 && S.frames[n+1]===next && next.dur===d && S.frames.some(f=>f.dur===240)
        }"""),"fight inserts frames without overwriting next scene")
        await pg.evaluate("void prodViews()")
        await pg.wait_for_selector('#prodSetup')
        await pg.keyboard.press('Escape')
        await pg.evaluate("void prodComedy()")
        await pg.click('[data-gag=hungry]')
        await pg.wait_for_timeout(900)
        await pg.evaluate("stopPlay()")
        ok(await pg.evaluate("""async()=>{
          const [a,b]=ppRoots();
          await vwSetGroup(a.id,{front:a.id,high:b.id});
          return vwSwitch('high',a.id)
        }"""),"high angle switch")
        await pg.evaluate("void prodViews()")
        await pg.wait_for_selector('[data-view=high]')
        await pg.keyboard.press('Escape')
        ok(await pg.evaluate("""async()=>{
          await createProject(320,180,'Two shots');
          S.frames[0].dur=500;
          await ksBuild([{name:'Second',sec:0.5,shot:'wide'}],'end');
          S.audio={sfx:S.frames.map(f=>({id:newId(),frameId:f.id,kind:'punch',vol:0.5}))};
          const id=curProjId;
          const done=await vqScenes({quiet:true});
          queueThumbFor(curFrame());
          await createProject(320,180,'Other');
          await flushThumbs();
          if (!await openProject(id)) return false;
          const old=await vqState(), next=S.frames[1];
          if (done?.length!==2 || vqStillDone(old,vqScenesNow()).length!==2) return false;
          next.texts=[ksTextObj('Change')];
          if (vqStillDone(old,vqScenesNow()).length!==1) return false;
          next.tr={k:'cross',d:0.3};
          if (vqStillDone(old,vqScenesNow()).length!==0) return false;
          delete next.tr; next.texts=[];
          S.audio.sfx[0].vol=0.25;
          if (vqStillDone(old,vqScenesNow()).length!==0) return false;
          S.audio.sfx[0].vol=0.5;
          return await vqJoin(id,vqScenesNow(),done) &&
            id!==curProjId && vtList().length===2 && Math.abs(vtEnd()-1)<0.001;
        }"""),"two scenes retained after reopen and assembled as new project")
        ok(await pg.evaluate("""async()=>{
          await createProject(480,270,'Retake');
          const f=curFrame(); f.dur=2000; f.scene='Intro'; f.xn='MINH: Đi thôi!';
          const play=startPlay(); stopPlay(); await play;
          return !playing && !playPreparing;
        }"""),"stopping during cache preparation cancels playback")
        ok(await pg.evaluate("""async()=>{
          const f=curFrame(), line={say:'Đi thôi!',sec:1,gap:0,clip:'take1'};
          S.audio={voice:{id:line.clip,frameId:f.id,vol:1}};
          prodUpdate(f.id,{lines:[line],state:4});
          const before={done:vqScenesNow()};
          f.texts=[ksTextObj('Sửa chữ')]; markEdited(f);
          if (vqStillDone(before,vqScenesNow()).length) return false;
          await prodDirect(sceneList()[0],[{...line,shot:'close',vol:60}]);
          if (S.frames.length!==2 || !f.cam || !prodLastTake(f.id)) return false;
          await prodDirect(sceneList()[0],[{...line,sec:0.6,vol:80}]);
          return S.frames.length===2 && !f.cam && f.dur===600 && S.audio.voice.vol===0.8;
        }"""),"same-length text edit invalidates export and retake replaces camera, cuts and volume")
        await pg.evaluate("""()=>{
          curFrame().cam={z:1.5,x:240,y:135};
          void prodDirect(sceneList()[0],[{say:'Again',sec:1,gap:0}]);
        }""")
        await pg.click('.dlg .btns >> text=Giữ nguyên cảnh')
        ok(await pg.evaluate('curFrame().cam.z===1.5 && curFrame().dur===600'),"preserve manual changes before a retake")
        await pg.evaluate('void shotsDialog()')
        await pg.click('[data-sc=dup][data-k="0"]')
        await pg.wait_for_function("sceneList().length===2 && !!S.ser.studio[S.frames[sceneList()[1].a].id]")
        ok(await pg.evaluate("""()=>{
          const [a,b]=sceneList().map(s=>S.frames[s.a]);
          const orig=S.ser.studio[a.id],copy=S.ser.studio[b.id];
          return b.xn===a.xn && !!a.xn && copy.state===0 && copy.lines[0]!==orig.lines[0] &&
            copy.lines[0].say===orig.lines[0].say && !copy.lines[0].clip && orig.lines[0].clip==='take1';
        }"""),"duplicate gets independent dialogue and notes, leaving the recording in place")
        await b.close()
        print('ERR',errs)
        assert not errs
asyncio.run(main())
