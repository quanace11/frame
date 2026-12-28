"""Build first with python tools/build.py. Use CHROME for a custom Chromium path."""
import os, pathlib, subprocess, socket, time
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[1]
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
server = subprocess.Popen(['python','-m','http.server',str(port),'--bind','127.0.0.1'],
                          cwd=root/'dist', stderr=subprocess.DEVNULL)
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{port}/')
        page.wait_for_function('typeof elBuild === "function" && S.frames.length')
        evaluate = page.evaluate
        for direction in (1,-1):
            for follow in (False,True):
                report = evaluate("""async ([dir,follow])=>{
                  const a=window.testActor=await elBuild(dir,follow);
                  const phases=elMeasure(a),T=frameStartTimes();
                  const steps=S.audio.sfx.filter(s=>s.elActor&&elLanding(s));
                  const errors=steps.map((c,i)=>Math.abs(clipStart(c,'sfx',T)*24-[26,50,76][i]));
                  const body=mspCast(a,-1,null,dir).c.body;
                  let bad=0,neck=0;
                  const h=lyrParts(a).find(p=>p.role==='head');
                  for(let i=0;i<480;i++)for(let sub=0;sub<4;sub++){
                    const M=ppMats(ppPoseAt(i,sub/96,false));
                    const pivot=p=>mspAt(M,p,mspPiv(p));
                    neck=Math.max(neck,mspFar(pivot(h),mspAt(M,body.torso,mspPiv(h))));
                    for(const k of ['L','R']){
                      const lo=body['shin'+k],hip=pivot(body['thigh'+k]),knee=pivot(lo),foot=mspAt(M,lo,ppTipOf(lo));
                      if(dir*((knee.x-hip.x)*(foot.y-hip.y)-(knee.y-hip.y)*(foot.x-hip.x))<=0)bad++;
                    }
                  }
                  return {dir,follow,bad,neck,n:phases.length,max:Math.max(...phases.map(p=>p.travel)),
                      steps:errors,out:S.audio.sfx.filter(c=>c.elOutside).length,track:camAt(5).x!==camAt(74).x};
                }""",[direction,follow])
                print(report,flush=True)
                assert report['track']==follow and report['max']<=2 and report['n']==5
                assert report['bad']==0 and report['neck']<.01
                assert len(report['steps'])==3 and max(report['steps'])<=1 and report['out']==2
                release=evaluate("""async()=>{
                  const radio=tgRadioFor(testActor),id=radio.id;
                  S.cur=361;
                  const matrix=i=>ppMats(S.frames[i].pp)[id];
                  const held=matrix(361);
                  await tgRadioRelease(testActor);
                  const loose=matrix(361),later=matrix(450);
                  const err=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
                  const result=[err(held,loose),err(loose,later),!!S.frames[360].pp[id].tgh,!!S.frames[361].pp[id].tgh];
                  await undo();S.cur=0;
                  return [...result,!!S.frames[361].pp[id].tgh];
                }""")
                print('release',release,flush=True)
                assert max(release[:2])<.01 and release[2:]==[True,False,True]
        assert evaluate("""async()=>{
          const r=ppPart(testActor),o={i:121,rid:r.id,kind:'hand',reaction:r.sets[4].id,end:151,sound:'outside',lock:true};
          await ppSnapStep(()=>{drEventWrite(o)});
          if(drEventWrite(o)||!S.frames[150].pp[r.id].elHold||S.audio.sfx.length!==6)return false;
          await undo();
          if(S.frames[121].cam||S.audio.sfx.length!==5||S.frames[150].pp[r.id].elHold)return false;
          await redo();await saveProject();await openProject(curProjId);
          return S.frames[121].cam.locked&&S.frames[150].pp[r.id].elHold&&ppPart(r.id).sets.length===6;
        }""")
        assert evaluate("""async()=>{
          const before=S.frames.length;
          const res=await dlRun({role:'narrator',lip:true,split:true});
          if(res.nl||res.na||S.frames.length!==before)return false;
          const r=ppPart(testActor);
          const edit=tgRadioDialog(r.id);
          const x=document.querySelector('#tgX');x.value='12';x.dispatchEvent(new Event('input',{bubbles:true}));
          x.closest('.ov').querySelector('.btn.primary').click();await edit;
          const grip=()=>lyrParts(r.id).flatMap(p=>p.alts||[]).find(a=>a.elGrip?.x===12);
          if(!grip())return false;
          await undo();return !grip();
        }""")
        print(evaluate("""async()=>{
          await createProject(1280,720,'Thử rig');await kitAdd();
          const r=ppRoots()[0].id;await elInsert(r,1,true);
          const max=Math.max(...elMeasure(r).map(p=>p.travel));
          if(S.frames.length!==337||max>2)throw Error('insert '+max);
          await undo();if(S.frames.length!==1)throw Error('undo');
          return {kit:max};
        }"""))
        # Re-cast two real part hierarchies. Reject duplicate roles before
        # changing project, then verify wrist lock and the cut on the turn.
        assert evaluate("""async()=>{
          await createProject(1280,720,'Casting');
          const a=await mspFigure(370,610,1.25,'#2c4477','A');
          const b=await mspFigure(940,610,1.05,'#cc5533','B');
          const before=curProjId;
          try{await elBuild(1,false,[a,a]);return false}catch(e){if(curProjId!==before)return false}
          const actor=await elBuild(1,false,[a,b]);
          if(!S.frames[275].cam||S.frames[275].cam.tr!=='cut')return false;
          const radio=tgRadioFor(actor),h=lyrParts(actor).find(p=>p.role==='head');
          for(let i=110;i<=360;i+=5){
            const M=ppMats(S.frames[i].pp),pt=tgCenter(h);
            const mouth=mspAt(M,h,{x:pt.x+.46*h.c.width,y:pt.y+.23*h.c.height});
            const g=mspAt(M,radio,mspPiv(radio));
            if(Math.hypot(g.x-mouth.x-9,g.y-mouth.y-14)>1)return false;
          }
          return true;
        }""")
        evaluate((root/'tests/assets/r25_fixture.js').read_text())
        for angle in [0,45,90,135,180]:
            result=evaluate("""async angle=>{
              await createProject(1280,720,'Rig source');
              const source=await R25.make(456,.87);
              const file=await fscPack(ppPart(source.root[angle]),'Góc '+angle);
              await createProject(1280,720,'Rig import');
              const rec=await fscRead(file.u8);
              const ids=await charAddRec({w:rec.w,h:rec.h,pose:rec.pose,parts:rec.parts.map(p=>({...p,png:b64u8(p.png)}))});
              const rid=ids[rec.root],cast=mspCast(rid,-1,null,1);
              if(!cast.ok)throw Error(JSON.stringify(cast));
              const report=[];
              for(const dir of [1,-1]){
                await elInsert(rid,dir,true);
                const phases=elMeasure(rid);
                const B=mspCast(rid,-1,null,dir).c.body;
                for(const i of [1,95,275,336]){
                  const M=ppMats(S.frames[i].pp);
                  const hip=k=>mspAt(M,B['thigh'+k],mspPiv(B['thigh'+k])).x;
                  const ankle=k=>mspAt(M,B['shin'+k],ppTipOf(B['shin'+k])).x;
                  if(Math.abs(hip('L')-hip('R'))>8&&(hip('L')-hip('R'))*(ankle('L')-ankle('R'))<0)
                    throw Error('Crossed stance at '+i);
                }
                report.push({dir,count:phases.length,max:Math.max(...phases.map(q=>q.travel))});
                await undo();
              }
              return report;
            }""",angle)
            print(angle,result,flush=True)
            assert all(r['count']==5 and r['max']<=2 for r in result)
        assert not errors, errors
finally:
    server.terminate()
    server.wait()
