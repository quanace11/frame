import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, re, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9476'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🐉 Hiệu ứng nội lực + máy quay trận đấu + chuyển động phụ qua lúc đổi góc: xem thử không đụng dự án, 1 bước hoàn tác, không đè thứ đang có,
# tua lùi giống hệt, bám đúng chỗ khi máy xoay, công tắc bản sạch / bản đủ, ZIP mở lại y nguyên.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true").replace("'Sư huynh',false", "'Sư huynh',true")
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
# 180 frame 30 hình/giây: A trái, B phải, đối mặt, dang tay
STAND = """async()=>{ await ppSnapStep(async()=>({addedFrames:await c3Grow(S.frames.length,180-S.frames.length)})); S.frames.forEach(f=>{f.dur=1000/30;});
 const st=c3StageOf(0), key=(X,yaw)=>{const p=stgProj(st,X,0,0); return r3Norm({yaw,x:p.x,y:p.y,h:0,s:300,p:{armFwdL:80,armFwdR:80,elbowL:15,elbowR:15,legFwdL:22,legFwdR:-22,kneeL:20},e:'linear'});};
 for(const [g,X,yaw] of [[T.A,-300,90],[T.B,300,-90]]) await r3Write(vwAll().find(v=>v[0].vw.g===g),[[0,key(X,yaw)],[179,key(X,yaw)]]); await selectFrame(0); histFlush(); }"""
# băm hình ở giây t đúng như lúc xuất
HASH = """async ts=>{const out=[]; for(const t of ts){const c=await fvShot(t,{w:480}), d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h=2166136261; for(let k=0;k<d.length;k+=4){h=Math.imul(h^d[k]^(d[k+1]<<8)^(d[k+2]<<16),16777619);} out.push(h>>>0);} return out;}"""
STATE = "JSON.stringify([S.frames.map(f=>[f.id,f.fv,f.cam,f.c3,f.lip&&f.lip.stg,f.pp]),S.audio&&S.audio.sfx,S.fvm])"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def api(fn, *a): return await ev("async([fn,a])=>JSON.parse(JSON.stringify(await FrameStudioFightFx[fn](...a)))", [fn, list(a)])
        await pg.goto('http://localhost:9476/index.html'); await pg.wait_for_timeout(600); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'noi luc')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev(SEED); await ev(MAP); await ev(STAND)
        A, B = await ev("[T.A,T.B]"); F = await ev("S.frames.map(f=>f.id)"); plain = (await ev(HASH, [2.6]))[0]
        duel = {'characterA': A, 'characterB': B, 'frameId': F[0], 'chargeMs': 1500, 'seed': 5}
        # --- xem thử ---
        s0 = await ev(STATE); u0 = await ev("undoStack.length"); r = await api('previewDuel', duel); im = await api('previewImage', {'frameId': F[90], 'width': 320, 'duel': duel})
        ok(r['ok'] and im['ok'] and len(im['dataUrl']) > 5000 and r['missingMs'] == 0, f"xem thử: {len(r['effects'])} hiệu ứng, có ảnh"); ok(await ev(STATE) == s0 and await ev("undoStack.length") == u0, 'xem thử không đổi dự án')
        # --- lỗi nói rõ ---
        for q, code in [({**duel, 'characterB': A}, 'INVALID_ARGUMENT'), ({**duel, 'characterB': 'x'}, 'CHARACTER_NOT_FOUND'), ({**duel, 'frameId': 'x'}, 'FRAME_NOT_FOUND'), ({**duel, 'intensity': 9}, 'OUT_OF_RANGE'), ({**duel, 'foo': 1}, 'INVALID_ARGUMENT'), ({**duel, 'frameId': F[150]}, 'TOO_SHORT')]:
            r = await api('createDuel', q); ok(not r['ok'] and r['error']['code'] == code, f'báo {code}')
        ok(await ev(STATE) == s0, 'lệnh lỗi không đổi gì')
        # --- áp = 1 bước, đủ khung, đẩy vào rồi lùi ra trước khi rồng hiện ---
        r = await api('createDuel', duel); ok(r['ok'] and len(r['effectIds']) == 9 and not r['addedFrameIds'], f"dựng song long: {r.get('error') or len(r['effectIds'])}"); ok(r['framing']['allInside'], f"bàn chân, đầu, đầu rồng luôn trong khung, sát mép nhất {r['framing']['smallestMarginPx']} px")
        ok(await ev("undoStack.length") == u0 + 1, '1 bước hoàn tác'); s1 = await ev(STATE); await ev("undo()"); await pg.wait_for_timeout(200); ok(await ev(STATE) == s0, 'hoàn tác trả đúng như cũ'); await ev("redo()"); await pg.wait_for_timeout(200); ok(await ev(STATE) == s1, 'làm lại đúng như trước')
        z = await ev("""()=>{const T=frameStartTimes(), d=fvAll().find(q=>q.e.k==='dragon'), t=T[d.i]+d.e.ms/1000, at=u=>{const q=zcIdx(u); return camAt(q.i,q.tIn).z;}; let top=0; for(let u=0;u<t;u+=.05) top=Math.max(top,at(u)); return [top,at(t),at(t+.5),S.frames.filter(f=>f.c3).length];}""")
        ok(z[0] > 1.05 and abs(z[1] - 1) < .002 and abs(z[2] - 1) < .002 and z[3] == 1, f'đẩy vào {z[0]:.2f}×, lùi về {z[1]:.2f}× trước khi rồng hiện, máy 3D đứng yên')
        r = await api('createDuel', duel); ok(not r['ok'] and r['error']['code'] == 'CONFLICT', 'đặt lần 2 lên chỗ đã có: hỏi trước'); r = await api('createDuel', {**duel, 'replace': True, 'seed': 6}); ok(r['ok'] and len((await api('listEffects'))['effects']) == 9 and await ev("S.audio.sfx.filter(x=>x.fv).length") == await ev("new Set(S.audio.sfx.filter(x=>x.fv).map(x=>x.fv)).size"), 'replace: thay, không nhân đôi hiệu ứng hay tiếng')
        # --- tua lùi, lớp trước / sau ---
        ts = [0.8, 1.9, 2.6, 3.2, 3.55, 3.9, 4.8]; h1 = await ev(HASH, ts); h2 = (await ev(HASH, ts[::-1]))[::-1]; ok(h1 == h2 and len(set(h1)) == len(ts), 'tua tới và tua lùi ra hình giống hệt')
        q = await ev("""g=>{const t=2.75,i=zcIdx(t).i, M=ppMats(ppPoseFor0(S.frames[i])), rid=fvWho(g,i).rid, dep=fvDep(M,rid), D0=FV_DRAFT; FV_DRAFT=fvAll().filter(q=>q.e.k==='dragon'&&q.e.g===g); const L=fvPlan(t,M); FV_DRAFT=D0; return [L.filter(v=>v.dep>dep).length,L.filter(v=>v.dep<dep).length];}""", A); ok(q[0] > 3 and q[1] > 3, f'thân rồng: {q[0]} đoạn sau lưng, {q[1]} đoạn trước mặt')
        # --- rung tắt dần ---
        sh = await ev("()=>{const q=fvAll().find(v=>v.e.k==='blast'),T=frameStartTimes(),t=T[q.i]+q.e.ms/1000; return [-.02,0,.1,.2,.35,.6].map(d=>fvShake(t+d,T));}"); ok(sh[0] == 0 and sh[1] > sh[2] > sh[3] > sh[4] and sh[5] == 0, f'rung tắt dần {[round(v, 1) for v in sh]}')
        # --- bản sạch từ cùng timeline ---
        s2 = await ev("JSON.stringify([S.frames.map(f=>[f.fv,f.cam,f.dur,f.pp]),S.audio.sfx])"); r = await api('setSwitches', {'effects': False, 'shake': False, 'zoom': False, 'sounds': False}); ok(r['ok'] and not any(r['switches'].values()), 'tắt cả 4 công tắc')
        cl = await ev("""async()=>{const h=async(t,l)=>{const c=await fvShot(t,{w:480,...(l?{list:l}:{})}), d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let s=0; for(let k=0;k<d.length;k+=4) s=(s*31+d[k]+d[k+1]*3+d[k+2]*7)>>>0; return s;}; const a=[await h(.8),await h(2.6),await h(3.6)]; S.fvm=null; const cams=S.frames.map(f=>f.cam); S.frames.forEach(f=>{f.cam=null;}); const b=[await h(.8,[]),await h(2.6,[]),await h(3.6,[])]; S.frames.forEach((f,i)=>{f.cam=cams[i];}); S.fvm={fx:1,sh:1,zm:1,sd:1}; return [a,b];}""")
        ok(cl[0] == cl[1], 'bản sạch = đúng hình không có hiệu ứng, rung, zoom'); ok(await ev("JSON.stringify([S.frames.map(f=>[f.fv,f.cam,f.dur,f.pp]),S.audio.sfx])") == s2, 'công tắc không sửa timeline')
        n = await ev("""async()=>{const oc=()=>new OfflineAudioContext(1,8000*6,8000), run=async()=>{const c=oc(); await scheduleAudio(c,c.destination,0,0); const b=await c.startRendering(), d=b.getChannelData(0); let e=0; for(const v of d) e+=v*v; return e;}; const off=await run(); await fvMuteSet({}); return [off,await run()];}"""); ok(n[0] == 0 and n[1] > 0.5, f'công tắc tiếng: {n[0]:.2f} / {n[1]:.1f}')
        ok(await ev(HASH, ts) == h1, 'bật lại: hình như cũ')
        ok(await ev("()=>{const k=S.audio.sfx.filter(x=>x.fv).map(x=>x.kind+x.frameId+x.dt);return k.length>=4&&new Set(k).size===k.length}"), 'cùng loại cùng lúc chỉ 1 tiếng')
        # --- sửa, thêm, gợi ý, dời máy ---
        e = (await api('listEffects'))['effects']; dr = next(x for x in e if x['kind'] == 'dragon'); r = await api('updateEffect', dr['effectId'], {'color': '#62d6ff', 'offset': {'x': 0.2, 'height': 0.1}, 'delayMs': 10}); ok(r['ok'] and r['effect']['color'] == '#62d6ff' and r['effect']['offset']['x'] == 0.2 and r['effect']['point'] == dr['point'], 'sửa màu, neo, thời gian; chỗ gặp giữ nguyên'); r = await api('updateEffect', dr['effectId'], {'targetId': A if dr['characterId'] == A else B}); ok(not r['ok'], 'không tự nhắm chính mình')
        r = await api('addEffects', [{'kind': 'beam', 'frameId': F[20], 'characterId': A, 'targetId': B}, {'kind': 'spark', 'frameId': F[24], 'characterId': B, 'joint': 'wristL', 'shake': 0}]); ok(r['ok'] and len(r['effectIds']) == 2, 'thêm tia chỉ lực và tia va chạm'); r = await api('removeEffects', r['effectIds']); ok(r['ok'] and r['removed'] == 2 and await ev("S.audio.sfx.filter(x=>x.fv).every(x=>fvAll().some(q=>q.e.id===x.fv))"), 'xoá hiệu ứng thì tiếng của nó đi theo')
        r = await ev("""async()=>{const g=vwAll().find(v=>v[0].vw.g===T.B), k=(i,h)=>[i,{...r3At(T.B,i),h,e:'linear'}]; await r3Write(g,[k(130,0),k(136,.4),k(142,0)]); const n=FrameStudioFightFx.suggest({fromFrameId:S.frames[125].id}).effects; await undo(); return n;}"""); ok(any(x['kind'] == 'dust' and x['characterId'] == B and x['frameId'] == F[142] for x in r), 'tự gợi ý bụi đúng frame chạm đất')
        # danh sách va chạm của trận đấu (FrameStudioFight3D.getContacts, dựng giả theo đúng hợp đồng): đỡ = tia đúng điểm chạm, né = không có tia, chỉ lực = tia bay từ frame phóng tới frame chạm
        r = await ev("""([A,B])=>{const old=window.FrameStudioFight3D, id=n=>S.frames[n].id, c=(i,kind,o)=>({frameId:id(i),frameIndex:i,kind,limb:'handL',strength:1,actorGroupId:A,targetGroupId:B,world:{X:5,Z:6,H:200},ranged:false,launchFrameId:null,...o});
          window.FrameStudioFight3D={getContacts:()=>({ok:true,contacts:[c(20,'block'),c(30,'dodge'),c(46,'hit',{ranged:true,launchFrameId:id(40)})]})}; try{return FrameStudioFightFx.suggest({toFrameId:id(60)}).effects.filter(x=>x.kind!=='dust');}finally{window.FrameStudioFight3D=old;}}""", [A, B])
        ok([(x['kind'], x['frameId'], x['joint']) for x in r] == [('spark', F[20], 'handL'), ('beam', F[40], 'handL')] and r[0]['point'] == {'x': 5, 'z': 6, 'height': 200} and abs(r[1]['durationMs'] - 200) < 1, 'tự đặt tia theo danh sách va chạm của trận đấu')
        r = await api('addEffects', r); ok(r['ok'] and len(r['effectIds']) == 2, 'gợi ý đưa thẳng vào addEffects được'); await api('removeEffects', r['effectIds'])
        # máy bay quanh: chỗ gặp (điểm thế giới) chiếu lại đúng, chân 2 người khoá trong thế giới
        r = await ev("""async([A,B])=>{const out=[]; for(const a of [45,90,135,-45,-90,-135]){await c3Write(0,[[0,c3Norm({...c3At(0),a,d:c3At(0).d*1.3,o:0})]],{clear:true}); const i=100, q=fvAll().find(v=>v.e.k==='blast').e.p, st=fvStage(S.frames[i]), c=fvCam(st), s=c3View(st,c,q.X,q.Z,q.H), wa=fvWho(A,i), wb=fvWho(B,i), u=fvUn(st,s.x,s.y,s.dep); out.push([a,Math.hypot(u.X-q.X,u.Z-q.Z,u.H-q.H),wa.X,wb.X,!s.near,(await fvShot(3.6,{w:160})).width]); } for(let k=0;k<6;k++) await undo(); return out;}""", [A, B])
        ok(all(x[1] < .01 and abs(x[2] + 300) < 1 and abs(x[3] - 300) < 1 and x[4] for x in r), f'máy 45/90/135° hai chiều: neo thế giới lệch tối đa {max(x[1] for x in r):.4f} px')
        # người kia ẩn: báo, không vẽ bậy
        r = await ev("""async([A,B,id])=>{const g=vwAll().find(v=>v[0].vw.g===B), f=S.frames[5], l=f.lip; f.lip={...l,off:Object.fromEntries(g.map(r=>[r.id,1]))}; f.ver++; const q=await FrameStudioFightFx.addEffects([{kind:'beam',frameId:id,characterId:A,targetId:B}]); await fvShot(5/30+.01,{w:160}); f.lip=l; f.ver++; return q;}""", [A, B, F[5]]); ok(not r['ok'] and r['error']['code'] == 'NOT_VISIBLE', 'nhân vật đang ẩn: báo NOT_VISIBLE')
        # --- ZIP + mở lại ---
        await api('setSwitches', {'shake': False}); keep = "JSON.stringify([S.frames.map(f=>f.fv||0),S.fvm,S.frames.map(f=>f.cam||0),(S.audio.sfx||[]).filter(x=>x.fv).map(x=>[x.kind,x.dt,x.fv])])"; k0 = await ev(keep); h3 = await ev(HASH, [2.6, 3.6]); pid = await ev("curProjId")
        await ev("()=>{const m=makeZip; makeZip=f=>{window._z=m(f); makeZip=m; return window._z;}; void exportZip();}"); await pg.wait_for_function("!!window._z", timeout=60000); await ev("async()=>{window._z=await window._z; document.querySelectorAll('.ov').forEach(o=>o.remove()); await importZip(new File([window._z],'nl.zip',{type:'application/zip'}));}"); await pg.wait_for_function("id=>curProjId!==id&&S.frames.length===180", arg=pid); await pg.wait_for_timeout(400)
        ok(await ev(keep) == k0, 'ZIP: hiệu ứng, công tắc, máy quay, tiếng giữ nguyên'); ok(await ev(HASH, [2.6, 3.6]) == h3, 'ZIP mở lại: hình giống hệt')
        await ev("async id=>{await saveProject(); await openProject(id);}", pid); await pg.wait_for_function("id=>curProjId===id&&S.frames.length===180", arg=pid); ok(await ev(keep) == k0, 'dự án lưu trong máy mở lại y nguyên')
        # --- bảng trên tablet dọc ---
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await ev("selectFrame(0)"); await pg.wait_for_timeout(200); s3 = await ev(STATE); await ev("void fvDialog()"); await pg.wait_for_selector('#fvGo'); await pg.wait_for_timeout(300); await pg.click('#fvDuel'); await pg.wait_for_selector('#fvRep')
        sm = await ev("[...document.querySelectorAll('.r3Dlg button,.r3Dlg select,.r3Dlg input[type=range],.r3Dlg label.vwChk')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<42).map(e=>e.id||e.textContent)"); ok(not sm, f'nút đủ to {sm}'); ok(await ev("document.querySelector('.r3Dlg').scrollWidth<=document.querySelector('.r3Dlg').clientWidth+1"), 'bảng không tràn ngang'); await pg.screenshot(path='noi_luc_doc.png')
        await pg.click('#fvPlay'); await pg.wait_for_timeout(700); await pg.click('#fvPlay'); ok(await ev("FVD.t>.1") and await ev(STATE) == s3, 'phát xem thử trong bảng, dự án chưa đổi'); await pg.keyboard.press('Escape'); await pg.wait_for_function("!FVD"); ok(await ev(STATE) == s3, 'đóng bảng: không đổi gì')
        u = await ev("undoStack.length"); await ev("void fvDialog()"); await pg.wait_for_selector('#fvGo'); await pg.click('[data-fvadd=dust]'); await pg.click('#fvGo'); await pg.wait_for_function("!FVD"); await pg.wait_for_timeout(600); ok(await ev("undoStack.length") == u + 1 and await ev("fvAll().filter(q=>q.i===0&&q.e.k==='dust').length") == 1, 'thêm 1 hiệu ứng trong bảng = 1 bước')
        # --- 🎐 chuyển động phụ qua lúc đổi góc ---
        r = await ev("""async()=>{ const g=vwAll().find(v=>v[0].vw.g===T.A)||vwAll()[0], G=g[0].vw.g, st=c3StageOf(0), k=(yaw,X)=>{const p=stgProj(st,X,0,0); return r3Norm({yaw,x:p.x,y:p.y,h:0,s:300,p:{},e:'linear'});};
          const eyes=S.pp.parts.filter(p=>p.name==='Mắt'&&g.some(r=>r.id===ppCharOf(p))); eyes.forEach((p,n)=>{p.name='Mảnh '+n; p.tip={x:p.px,y:p.py+60};}); const q=await FrameStudioFightFx.setSecondaryMotion(eyes.map(p=>({partId:p.id,kind:'hair',level:3,minDeg:-35,maxDeg:35}))); if(!q.ok) return q;
          await r3Write(g,[[0,k(0,-300)],[20,k(10,-300)],[32,k(80,100)],[44,k(90,100)],[179,k(90,100)]]); const at=[]; for(let i=15;i<70;i++){const r=vwShown(S.frames[i],g), p=eyes.find(e=>ppCharOf(e)===r.id); folMemo=null; const o=folOffsets({i,tIn:0})||{}, f=folFlip(ppMats(ppPoseFor0(S.frames[i]))[p.parent]); at.push([r.id,(o[p.id]||0)*f]);} const back=[]; for(let i=69;i>=15;i--){const r=vwShown(S.frames[i],g), p=eyes.find(e=>ppCharOf(e)===r.id); back.push((folOffsets({i,tIn:0})||{})[p.id]||0);} back.reverse();
          const f2=[]; for(let i=15;i<70;i++){const r=vwShown(S.frames[i],g), p=eyes.find(e=>ppCharOf(e)===r.id); f2.push((folOffsets({i,tIn:0})||{})[p.id]||0);} return {ok:true,at,same:JSON.stringify(back)===JSON.stringify(f2),lim:Math.max(...f2.map(Math.abs))}; }""")
        ok(r['ok'], 'gán chuyển động phụ qua API'); sw = [n for n in range(1, len(r['at'])) if r['at'][n][0] != r['at'][n - 1][0]]; peak = max(abs(v[1]) for v in r['at']); jump = max(abs(r['at'][n][1] - r['at'][n - 1][1]) for n in sw)
        ok(sw and all(abs(r['at'][n - 1][1]) > 2 for n in sw) and jump <= 8, f'đổi góc giữa lúc lắc: {len(sw)} lần, lệch {jump:.1f}° (lắc tối đa {peak:.1f}°)'); ok(r['same'] and r['lim'] <= 35, 'tua lùi giống hệt, không quá giới hạn góc'); ok(abs(r['at'][-1][1]) < 1.5, 'đứng yên thì về chỗ nghỉ')
        print('ERR', errs)
        await b.close(); raise SystemExit(1 if errs else 0)
asyncio.run(main())
