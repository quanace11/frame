import os, sys, subprocess, time, asyncio, atexit
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist')
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
os.chdir(OUT)
PORT = 9937
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
atexit.register(srv.kill)
time.sleep(1)

def ok(condition, message):
    print(('OK  ' if condition else 'FAIL ') + message)
    if not condition:
        raise SystemExit(1)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        page = await browser.new_page(viewport={'width': 1280, 'height': 720})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await page.goto(f'http://localhost:{PORT}/index.html')
        await page.wait_for_timeout(800)
        await page.click('text=Bắt đầu vẽ')
        await page.evaluate("void pszDialog()")
        await page.fill('#pszW','1280'); await page.fill('#pszH','720')
        await page.click('.dlg .btns >> text=＋ Tạo dự án')
        await page.wait_for_function('W === 1280 && H === 720')
        await page.evaluate("""(async()=>{
          for(let i=0;i<4;i++){const f=newFrameObj(S.bgs[0].id);S.frames.push(f);loaded.push(f);}
          buildStrip();updateFrameUI();setTool('puppet');selectFrame(0);
          await kitAdd();await kitAdd({...kitOpt,body:'#2850c8'});await kitAdd({...kitOpt,body:'#b04030'});await kitAdd({...kitOpt,body:'#208050'});await kitAdd({...kitOpt,body:'#805020'});await kitAdd({...kitOpt,body:'#804080'});
        })()""")
        await page.wait_for_timeout(1200)
        setup = await page.evaluate("""(async()=>{
          const roots=ppRoots().slice(0,6);
          if(roots.length!==6) return {error:'expected six roots',count:roots.length};
          const sizes=[15,12,10];
          for(let i=0;i<3;i++){
            const r=roots[i];let ps=lyrParts(r.id),children=new Set(S.pp.parts.filter(p=>p.parent).map(p=>p.parent));
            while(ps.length>sizes[i]){
              const leaf=ps.slice().reverse().find(p=>p.id!==r.id&&!children.has(p.id));
              if(!leaf)return {error:'cannot trim leaf parts',i,count:ps.length};
              S.pp.parts=S.pp.parts.filter(p=>p.id!==leaf.id);ps=lyrParts(r.id);children=new Set(S.pp.parts.filter(p=>p.parent).map(p=>p.parent));
            }
            while(ps.length<sizes[i]){
              const leaf=ps.find(p=>p.id!==r.id&&!children.has(p.id))||ps[ps.length-1];
              const copy={...leaf,id:newId(),parent:r.id,name:'R1 QA extra',role:'other',z:Math.max(...ps.map(p=>p.z||0))+1};
              S.pp.parts.push(copy);ps=lyrParts(r.id);children=new Set(S.pp.parts.filter(p=>p.parent).map(p=>p.parent));
            }
            const anchor=lyrParts(r.id)[1];anchor.px+=i*4;anchor.py+=i*3;
          }
          await vwSetGroup(roots[0].id,{front:roots[0].id,q34R:roots[1].id,back:roots[2].id},'R1 QA character');
          await vwSetGroup(roots[3].id,{front:roots[3].id,q34R:roots[4].id},'R1 second character');
          ppSel=roots[0].id;ppSyncBar();
          return {ids:roots.slice(0,3).map(r=>r.id),parts:roots.slice(0,3).map(r=>lyrParts(r.id).length),spare:roots[5].id,group:roots[0].vw.g,secondGroup:roots[3].vw.g,frameId:S.frames[1].id};
        })()""")
        ok(not setup.get('error'), 'create three independent view roots')
        ok(len(set(setup['ids'])) == 3, 'each direction has its own stable root ID')
        ok(setup['parts'] == [15,12,10], 'independent skeletons preserve distinct 15/12/10-part structures')
        await page.click('#vwSetBtn')
        await page.wait_for_selector('.ov:last-child #vwManagerRows')
        manager = await page.evaluate("""(()=>{const s=[...document.querySelectorAll('.ov:last-child [data-vw-status]')].map(e=>e.textContent);return {angles:document.querySelectorAll('.ov:last-child [data-vk]').length,thumbs:document.querySelectorAll('.ov:last-child [data-vw-thumb]').length,name:document.querySelector('.ov:last-child #vwGroupName')?.value,mirror:document.querySelector('.ov:last-child #vwMirrorEnabled')?.checked,status:s};})()""")
        ok(manager['angles'] == 8 and manager['thumbs'] == 8 and manager['name'] == 'R1 QA character' and manager['mirror'] is True and manager['status'].count('Skeleton độc lập') == 3 and manager['status'].count('Ảnh lật ngang') == 1 and manager['status'].count('Chưa có dữ liệu') == 4, 'manager distinguishes independent skeleton, mirrored image and missing direction')
        await page.locator('.ov:last-child #vwMirrorEnabled').uncheck()
        mirror_ui_off = await page.locator('.ov:last-child [data-vw-status]').all_text_contents()
        ok(mirror_ui_off.count('Ảnh lật ngang') == 0 and mirror_ui_off.count('Chưa có dữ liệu') == 5, 'manager immediately changes mirrored direction to missing when mirror is disabled')
        await page.locator('.ov:last-child #vwMirrorEnabled').check()
        await page.locator('.ov:last-child button').filter(has_text='Huỷ').click()
        api = await page.evaluate("""(()=>{
          const api=window.FrameStudioViews;
          if(!api) return {error:'missing FrameStudioViews'};
          const g=api.get(%s);
          const a=[api.skeleton(%s,0),api.skeleton(%s,45),api.skeleton(%s,180)];
          return {version:api.version,name:g.name,angles:g.availableAngles,missing:g.missingAngles,roots:a.map(x=>x.rootId),counts:a.map(x=>x.parts.length),pivots:a.map(x=>x.parts[1].pivot),valid:a.every(x=>x.ok&&x.parts.every(p=>Number.isFinite(p.pivot.x)&&Number.isFinite(p.pivot.y)))};
        })()""" % (repr(setup['group']), repr(setup['group']), repr(setup['group']), repr(setup['group'])))
        ok(api.get('version') == 1 and api.get('name') == 'R1 QA character', 'public API exposes versioned logical group and name')
        groups = await page.evaluate("FrameStudioViews.list().map(g=>g.id)")
        ok(len(groups) == 2 and len(set(groups)) == 2 and setup['group'] != setup['secondGroup'], 'two logical characters remain in independent groups')
        ok(set(api.get('angles', [])) == {0,45,180,315}, 'API reports exact available azimuths')
        ok(90 in api.get('missing', []) and 270 in api.get('missing', []), 'API reports missing independent directions')
        ok(len(set(api.get('roots', []))) == 3 and api.get('valid'), 'API returns separate skeleton trees with finite pivots')
        ok(len({(p['x'],p['y']) for p in api.get('pivots', [])}) == 3, 'each view exposes its own independently editable pivot coordinates')
        mirrored = await page.evaluate("""(()=>{const g=FrameStudioViews.get(%s);const v=g.views.find(x=>x.angle===315);return {root:v.rootId,mirrored:v.mirrored,missing:g.missingAngles.includes(315)};})()""" % repr(setup['group']))
        ok(mirrored['root'] == setup['ids'][1] and mirrored['mirrored'] and mirrored['missing'], 'unassigned opposite direction is explicitly reported as mirrored, not independent')
        mirror_off = await page.evaluate("""FrameStudioViews.setMirroring(%s,false)""" % repr(setup['group']))
        off_view = await page.evaluate("""(()=>{const g=FrameStudioViews.get(%s),v=g.views.find(x=>x.angle===315);return {enabled:g.mirrorEnabled,type:v.type,root:v.rootId,mirrored:g.mirroredAngles};})()""" % repr(setup['group']))
        ok(mirror_off.get('ok') and off_view == {'enabled':False,'type':'missing','root':None,'mirrored':[]}, 'turning mirror off distinguishes missing data from mirrored image')
        mirror_on = await page.evaluate("""FrameStudioViews.setMirroring(%s,true)""" % repr(setup['group']))
        on_view = await page.evaluate("""(()=>{const g=FrameStudioViews.get(%s),v=g.views.find(x=>x.angle===315);return {enabled:g.mirrorEnabled,type:v.type,root:v.rootId};})()""" % repr(setup['group']))
        ok(mirror_on.get('ok') and on_view == {'enabled':True,'type':'mirrored','root':setup['ids'][1]}, 'turning mirror on restores the mirrored direction without creating a fake skeleton')
        linked = await page.evaluate("""FrameStudioViews.link(%s,90,%s)""" % (repr(setup['group']), repr(setup['spare'])))
        ok(linked.get('ok') and 90 in await page.evaluate("FrameStudioViews.get(%s).availableAngles" % repr(setup['group'])), 'API links an independent root into an empty azimuth')
        duplicate_link = await page.evaluate("""FrameStudioViews.link(%s,135,%s)""" % (repr(setup['group']), repr(setup['spare'])))
        duplicate_state = await page.evaluate("""(()=>{const g=FrameStudioViews.get(%s);return {same:g.views.find(v=>v.angle===90)?.rootId===%s,other:!!g.views.find(v=>v.angle===135)?.rootId};})()""" % (repr(setup['group']), repr(setup['spare'])))
        ok(duplicate_link.get('error',{}).get('code') == 'ROOT_ALREADY_ASSIGNED' and duplicate_state == {'same':True,'other':False}, 'API rejects reusing an assigned root and preserves the existing link unchanged')
        unlinked = await page.evaluate("""FrameStudioViews.unlink(%s,90)""" % repr(setup['group']))
        ok(unlinked.get('ok') and 90 in await page.evaluate("FrameStudioViews.get(%s).missingAngles" % repr(setup['group'])), 'API unlinks an angle without deleting its source character')
        detached = await page.evaluate("""(()=>{const r=ppPart(%s);return !!r&&!r.vw&&!ppOffAt(S.frames[1],r.id);})()""" % repr(setup['spare']))
        ok(detached, 'detached view remains in the project and becomes visible')
        lib_id = await page.evaluate("""(async()=>{const r=ppPart(%s);const rec=await charLibStore(charParts(r),'R1 library view',{link:false});return rec&&rec.id;})()""" % repr(setup['spare']))
        ok(bool(lib_id), 'save a standalone character into the character library')
        await page.evaluate("void vwSetupDialog()")
        await page.wait_for_selector('#vwLibraryAngle')
        await page.select_option('#vwLibraryAngle','sideR')
        await page.click('.ov:last-child .btns >> text=＋ Thêm từ Kho')
        await page.wait_for_selector('#chList .ch-item')
        await page.locator('#chList .ch-item').first().locator('[data-a=add]').click()
        await page.wait_for_function("""(g)=>{const v=FrameStudioViews.get(g).views.find(x=>x.angle===90);return v&&v.type==='independent'&&v.rootId!==%s;}""" % repr(setup['spare']), arg=setup['group'])
        library_link = await page.evaluate("""(g,old)=>{const v=FrameStudioViews.get(g).views.find(x=>x.angle===90),r=ppPart(v.rootId),ids=new Set(lyrParts(r.id).map(p=>p.id));return {newId:r.id!==old,group:v.rootId&&r.vw.g===g,parents:lyrParts(r.id).every(p=>!p.parent||ids.has(p.parent))};}""", setup['group'], setup['spare'])
        ok(library_link == {'newId':True,'group':True,'parents':True}, 'character selected from library links as a new angle with remapped root and intact parent tree')
        preview = await page.evaluate("""(()=>FrameStudioViews.preview(%s,45,%s,'frame'))()""" % (repr(setup['group']), repr(setup['frameId'])))
        ok(preview.get('ok') and preview.get('affectedFrames') == 1, 'preview is non-mutating and targets one timeline frame')
        switched = await page.evaluate("""FrameStudioViews.switchAt(%s,45,%s,'frame')""" % (repr(setup['group']), repr(setup['frameId'])))
        ok(switched.get('ok'), 'AI/API frame-scoped angle switch succeeds')
        state = await page.evaluate("""(()=>{
          const [a,b]=ppRoots().slice(0,2),f=S.frames[1];
          return {sourceHidden:!!ppOffAt(f,a.id),targetVisible:!ppOffAt(f,b.id),otherFrames:S.frames.filter((x,i)=>i!==1).every(x=>!ppOffAt(x,a.id)&&!!ppOffAt(x,b.id))};
        })()""")
        ok(state['sourceHidden'] and state['targetVisible'] and state['otherFrames'], 'single-frame switch leaves all other timeline frames unchanged')
        await page.evaluate("undo()")
        await page.wait_for_timeout(400)
        restored = await page.evaluate("""(()=>{const [a,b]=ppRoots().slice(0,2),f=S.frames[1];return !ppOffAt(f,a.id)&&!!ppOffAt(f,b.id);})()""")
        ok(restored, 'one undo restores the previous view')
        await page.evaluate("mselOn=true;msel.clear();msel.add(S.frames[2].id)")
        from_preview = await page.evaluate("""FrameStudioViews.preview(%s,45,%s,'from')""" % (repr(setup['group']), repr(setup['frameId'])))
        ok(from_preview.get('ok') and from_preview.get('affectedFrames') == 4, 'from-frame API preview ignores unrelated UI multi-selection')
        from_switch = await page.evaluate("""FrameStudioViews.switchAt(%s,45,%s,'from')""" % (repr(setup['group']), repr(setup['frameId'])))
        ok(from_switch.get('ok') and from_switch.get('affectedFrames') == 4, 'from-frame API applies the complete source-view run')
        from_state = await page.evaluate("""(()=>{const [a,b]=ppRoots().slice(0,2);return !ppOffAt(S.frames[0],a.id) && S.frames.slice(1).every(f=>!!ppOffAt(f,a.id)&&!ppOffAt(f,b.id));})()""")
        ok(from_state, 'from-frame API switches every subsequent source-visible frame, not only selected frames')
        await page.evaluate("mselOn=false;msel.clear();undo()")
        await page.wait_for_timeout(300)
        zip_result = await page.evaluate("""(async()=>{
          for(const p of S.pp.parts){if(!p.png)await encodePart(p);for(const a of p.alts||[])if(!a.png)await encodeHolder(a);}
          const blank=new Uint8Array(await (await toBlob(makeCanvas())).arrayBuffer()),files=[];
          const frames=S.frames.map((f,i)=>{
            const n=String(i+1).padStart(3,'0'),char='layers/char_'+n+'.png',frame='frames/frame_'+n+'.png';
            files.push({name:char,data:blank},{name:frame,data:blank});
            return {index:i+1,id:f.id,file:frame,char_layer:char,bg_layer:'layers/bg_01.png',duration_ms:f.dur,pp:f.pp||{},ppKey:f.ppKey,ppK:f.ppK||null,ppE:f.ppE||null,ppEase:f.ppEase,lip:f.lip||null,texts:[],vector:[]};
          });
          files.push({name:'layers/bg_01.png',data:blank});
          const parts=[];
          for(const p of S.pp.parts){
            const file='puppet/part_'+p.id+'.png';files.push({name:file,data:new Uint8Array(p.png)});
            const alts=(p.alts||[]).map((a,i)=>{const af=file.replace('.png','_v'+(i+1)+'.png');files.push({name:af,data:new Uint8Array(a.png)});return {file:af,...ppAltMeta(a)};});
            parts.push({...ppPartMeta(p),file,alts});
          }
          const timing={app:'frame-studio',projectName:'R1 ZIP roundtrip',version:1,width:W,height:H,total_ms:frames.reduce((n,f)=>n+f.duration_ms,0),frames,backgrounds:['layers/bg_01.png'],puppet:{parts},panos:[],refs:null,ser:null,media:null,fonts:null,marks:[]};
          files.unshift({name:'timing.json',data:new TextEncoder().encode(JSON.stringify(timing))});
          const blob=makeZip(files);window.saveBeforeLeaving=async()=>true;
          await importZip(new File([blob],'r1-roundtrip.zip',{type:'application/zip'}));
          const groups=FrameStudioViews.list();
          const g1=ppRoots().filter(r=>r.vw&&r.vw.g===%s),g2=ppRoots().filter(r=>r.vw&&r.vw.g===%s);return {groups:groups.length,n:S.pp.parts.length,first:FrameStudioViews.get(%s).name,second:FrameStudioViews.get(%s).name,visible:[g1.filter(r=>!ppOffAt(S.frames[0],r.id)).length,g2.filter(r=>!ppOffAt(S.frames[0],r.id)).length]};
        })()""" % (repr(setup['group']), repr(setup['secondGroup']), repr(setup['group']), repr(setup['secondGroup'])))
        ok(zip_result['groups'] == 2 and zip_result['n'] >= 37 and zip_result['first'] == 'R1 QA character' and zip_result['second'] == 'R1 second character' and zip_result['visible'] == [1,1], 'ZIP roundtrip preserves group IDs, visibility, names and independent part trees')
        renamed = await page.evaluate("""FrameStudioViews.rename(%s,'Hero R1')""" % repr(setup['group']))
        ok(renamed.get('ok') and (await page.evaluate("FrameStudioViews.get(%s).name" % repr(setup['group']))) == 'Hero R1', 'API rename updates the logical group')
        await page.evaluate("await saveProject()")
        original_project = await page.evaluate("curProjId")
        original_state = await page.evaluate("""(g)=>({name:FrameStudioViews.get(g).name,roots:FrameStudioViews.get(g).views.filter(v=>v.type==='independent').map(v=>v.rootId).sort(),parents:S.pp.parts.filter(p=>p.parent).map(p=>[p.id,p.parent]).sort()})""", setup['group'])
        await page.evaluate("void projectsDialog()")
        await page.wait_for_selector('.prow[data-id="%s"] [data-pa="dup"]' % original_project)
        await page.click('.prow[data-id="%s"] [data-pa="dup"]' % original_project)
        await page.wait_for_timeout(700)
        duplicate_project = await page.evaluate("""(async(id)=>{const L=await projIndex();return L.find(p=>p.id!==id&&p.name==='R1 ZIP roundtrip (bản sao)')?.id||null;})()""", original_project)
        ok(bool(duplicate_project), 'project duplication creates a separate project record')
        if duplicate_project:
            await page.click('.prow[data-id="%s"] [data-pa="open"]' % duplicate_project)
            await page.wait_for_function("(id)=>curProjId===id", arg=duplicate_project)
            clone_state = await page.evaluate("""(g)=>({name:FrameStudioViews.get(g).name,roots:FrameStudioViews.get(g).views.filter(v=>v.type==='independent').map(v=>v.rootId).sort(),parents:S.pp.parts.filter(p=>p.parent).map(p=>[p.id,p.parent]).sort()})""", setup['group'])
            ok(clone_state == original_state, 'project clone preserves view-group/root IDs and complete parent links in its own project scope')
            await page.evaluate("""async(g)=>{await FrameStudioViews.rename(g,'Clone only');await saveProject();}""", setup['group'])
            await page.evaluate("""async(id)=>await openProject(id)""", original_project)
            original_after_clone = await page.evaluate("FrameStudioViews.get(%s).name" % repr(setup['group']))
            ok(original_after_clone == 'Hero R1', 'editing the cloned project does not mutate the original project group')
        ok(await page.evaluate('W === 1280 && H === 720'), 'landscape screenshot uses an actual 1280x720 project canvas')
        await page.screenshot(path='rig_r1_16x9.png', full_page=True)
        await page.evaluate("void pszDialog()")
        await page.fill('#pszW','720'); await page.fill('#pszH','1280')
        await page.click('.dlg .btns >> text=＋ Tạo dự án')
        await page.wait_for_function('W === 720 && H === 1280')
        await page.evaluate('kitAdd()'); await page.wait_for_timeout(800)
        ok(await page.evaluate('W === 720 && H === 1280'), 'portrait screenshot uses an actual 720x1280 project canvas')
        await page.screenshot(path='rig_r1_9x16.png', full_page=True)
        ok(not errors, 'no uncaught browser errors: ' + repr(errors))
        await browser.close()
        print('ERR', errors)

asyncio.run(main())
