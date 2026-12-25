import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, re, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9786'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🔔 Hụt · chạm thép · đặt chân tách riêng (motion-events.js) trên đoạn 95 hình, 30 hình/giây: một người cầm kiếm, một người tay không.
# Tiếng không lặp khi tua, dừng, lặp vòng. + ✋ tay mở / nắm kiếm / trảo theo tên và bên, báo đúng tên hình còn thiếu, chuôi khít điểm nắm ở góc nghiêng và 3/4.
ERR = []
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read(); READY = re.search(r'READY = """(.*?)"""', open(os.path.join(HERE, 'test_vo_thuat_r4r5.py'), encoding='utf-8').read(), re.S).group(1)
# Bàn chân đi theo đường cho sẵn (FEET: [frame, dx người, đang nhấc?]) nên biết trước đáp án. Tay và thân theo bảng mốc của bài thử
BUILD = """async()=>{ await createProject(1280,720,"thu"); await kitAdd(); await kitAdd(); const R=ppRoots().map(p=>p.id), ask=window.ppShowAsk; window.ppShowAsk=async()=>null; for(let k=0;k<94;k++) addFrame(); await selectFrame(0); await prAdd('sword'); window.ppShowAsk=ask; const SW=ppRoots().find(p=>p.prop).id;
  const K=[[0,[0,30,3,12,84,9,7,130],[0,49,4,21,97,132,9,135]],[13,[9,34,4,21,93,14,5,124],[19,58,7,43,105,147,14,132]],[24,[-23,58,1,9,87,3,11,135],[30,67,9,55,108,142,16,134]],[29,[61,79,17,69,102,2,-30,13],[-34,84,-10,71,102,139,9,118]],[32,[62,77,16,70,101,2,-34,6],[-68,96,-15,78,99,133,5,103]],[38,[9,47,6,18,92,6,-9,68],[-49,105,-5,17,81,111,29,136]],[44,[-33,49,-5,6,71,13,5,116],[47,92,18,4,65,104,71,104]],[49,[-42,54,-7,4,69,17,10,129],[60,100,21,0,62,95,76,102]],[61,[-16,39,1,15,95,22,12,125],[0,122,7,37,112,148,23,92]],[66,[28,56,9,50,107,6,-8,53],[-12,126,3,32,107,142,20,90]],[78,[7,38,4,24,91,-7,6,110],[-10,104,3,24,98,134,17,119]],[94,[0,30,3,12,84,9,7,130],[0,49,4,21,97,132,9,135]]];
  const at=(f,s)=>{let j=1;while(j<K.length-1&&K[j][0]<f)j++; const a=K[j-1],b=K[j],k=s>0?1:2; return a[k].map((v,i)=>{const d=s<0&&j===3&&i===3?2:0,u=Math.max(0,Math.min(1,(f-a[0]-d)/(b[0]-a[0]-d)));return v+(b[k][i]-v)*u*u*(3-2*u);});};
  // mỗi bước: chân nào, từ frame, tới frame, dời bao nhiêu (phần chiều cao người). Đáp án = frame cuối của mỗi bước
  const STEP=[[0,'R',24,29,.14],[0,'R',32,38,-.14],[1,'L',29,32,.1],[1,'R',38,44,-.12],[0,'L',61,66,.12],[0,'L',68,78,-.12]], rest=[], tall=kcTall(S.frames[0],R[0]);
  S.frames.forEach((f,i)=>{ f.dur=1000/30; for(const r of [...R,SW]) ppOffSet(f,r,0); R.forEach((r,n)=>{ const s=n?-1:1, v=at(i,s), q=ppQ(f,r); q.sx=q.sy=.8; q.dx=(n?.2:-.22)*W; q.dy=0; ppLayerSetKey(f,r,true);
      const lo={L:fcRole(r,'shinL'),R:fcRole(r,'shinR')}; if(!rest[n]) rest[n]=Object.fromEntries(['L','R'].map(k=>[k,fcWorld(f,lo[k],ppTipOf(lo[k]))]));
const off={L:0,R:0},up={L:0,R:0}; for(const [m,c,a,b,d] of STEP){ if(m!==n) continue; const u=Math.max(0,Math.min(1,(i-a)/(b-a))); off[c]+=d*tall*u*u*(3-2*u); up[c]+=Math.sin(Math.PI*u)*.06*tall; } q.dx+=(off.L+off.R)/2+s*(v[0]-K[0][n?2:1][0])/480*tall*.1; q.dy+=.05*tall+v[1]/480*tall*.1; const main=fcRole(r,'armR'), low=fcRole(r,'foreR'); ppQ(f,main.id).r=-v[3]*s; ppQ(f,low.id).r=-(v[4]-v[3])*s; ppQ(f,fcRole(r,'armL').id).r=v[6]*s/2;
      for(const k of ['L','R']){ const T={...rest[n][k]}; T.x+=off[k]; T.y-=up[k]; fcIK(f,lo[k],T,1); const w=fcWorld(f,lo[k],ppTipOf(lo[k])), er=Math.hypot(w.x-T.x,w.y-T.y); if(er>1.5) (window.BAD=window.BAD||[]).push([i,n,k,+er.toFixed(1)]); } });
    ppLayerSetKey(f,SW,true); f.ver++; });
  { const w=ppPart(SW), h=kcShaft(w), z=.6*tall*.8/Math.hypot(h.b.x-h.e.x,h.b.y-h.e.y); for(const f of S.frames) ppQ(f,SW).sx=ppQ(f,SW).sy=z; } await selectFrame(0); await prHold(SW,fcRole(R[0],'foreR').id); { const l=kbBlade(ppPart(SW),ppMats(ppPoseFor0(S.frames[29]))); await kbTurn(ppPart(SW),0,94,wrapRad(-Math.atan2(l.b.y-l.a.y,l.b.x-l.a.x))/DEG); } { const f=S.frames[29], M=ppMats(ppPoseFor0(f)), x=Math.min(...S.pp.parts.filter(p=>ppCharOf(p)===R[1]&&p.c).flatMap(p=>[[0,0],[p.c.width,0],[0,p.c.height],[p.c.width,p.c.height]].map(c=>mApply(M[p.id],p.ox+c[0],p.oy+c[1]).x))), go=kbBlade(ppPart(SW),M).b.x+.1*tall-x; for(const g of S.frames) ppQ(g,R[1]).dx+=go; }
  S.frames.forEach(f=>f.ver++); histFlush(); setTool('puppet'); window.Q={A:R[0],B:R[1],SW,STEP}; return [Q.A,Q.B,SW,S.frames.length,window.BAD||[]]; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required']); ctx = await b.new_context(viewport={'width': 1280, 'height': 900}); await ctx.add_init_script("setInterval(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')),200)")
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: ERR.append(str(e))); ev = pg.evaluate
        for _ in range(40):
            try: await pg.goto('http://localhost:9786/index.html'); break
            except Exception: await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(700)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        A, B, SW, n, bad = await ev(BUILD); ok(n == 95 and not bad, 'đoạn thử 95 hình, 30 hình/giây, 2 người')
        E = await ev("(()=>{const E=mvtScan();return {miss:E.miss.map(e=>[e.i,e.by,e.weapon]),steel:E.steel.length,foot:E.foot.map(e=>[e.i,e.by===Q.A?0:1,e.side,e.off])};})()"); print(E)
        await ev('selectFrame(29)'); await pg.wait_for_timeout(300); await pg.screenshot(path='su_kien_dam_hut.png')
        want = sorted((await ev("Q.STEP")), key=lambda s: s[3]); got = E['foot']; near = [min([abs(g[0] - w[3]) for g in got if g[1] == w[0]] or [99]) for w in want]
        ok(len(got) == len(want) and max(near) <= 1, f'đặt chân: đúng {len(want)} lần đã dựng, lệch nhiều nhất {max(near)} hình')
        ok(E['steel'] == 0 and len(E['miss']) == 1 and 26 <= E['miss'][0][0] <= 30 and E['miss'][0][1:] == [A, SW], f"không có chạm thép (người kia tay không), đúng 1 cú hụt lúc đâm, hình {[m[0] for m in E['miss']]}")
        # khuỵu gối, ngả người làm chiều cao đo được đổi theo từng hình: bàn chân đứng yên vẫn là đứng yên
        same = await ev("()=>{const o=kcTall,a=JSON.stringify(mvtScan().foot.map(e=>e.id)); kcTall=(f,r)=>o(f,r)*(1+.06*Math.sin(S.frames.indexOf(f)/3)); MVT.sig=''; const b=JSON.stringify(mvtScan().foot.map(e=>e.id)); kcTall=o; MVT.sig=''; mvtScan(); return a===b;}"); ok(same, 'chiều cao đo được dao động 6%: không sinh thêm lần đặt chân')
        # --- tiếng ---
        u0 = await ev("undoStack.length"); r = await ev("FrameStudioMotionEvents.sync()"); C = await ev("S.audio.sfx.map(c=>[c.kind,c.me&&c.me.k])"); ok(r['added'] == len(want) + len(E['miss']) and await ev("undoStack.length") == u0 + 1, f"đặt {r['added']} tiếng = 1 bước hoàn tác")
        ok(sum(c == ['step', 'foot'] for c in C) == len(want) and sum(c == ['whoosh', 'miss'] for c in C) == len(E['miss']) and not any(c[0] == 'kxclang' for c in C), 'mỗi loại một tiếng riêng, không có tiếng thép')
        r = await ev("FrameStudioMotionEvents.sync()"); ok(r['added'] == r['removed'] == r['moved'] == 0 and await ev("undoStack.length") == u0 + 1, 'chạy lại: không thêm tiếng, không thêm bước hoàn tác')
        # --- tua, dừng, lặp: đếm số nguồn tiếng thật sự được bật ---
        await ev("()=>{window.HIT=[]; const s=AudioBufferSourceNode.prototype.start, t=AudioBufferSourceNode.prototype.stop; AudioBufferSourceNode.prototype.start=function(...a){if(this.context instanceof AudioContext){this._on=1;HIT.push(this);}return s.apply(this,a);}; AudioBufferSourceNode.prototype.stop=function(...a){this._on=0;return t.apply(this,a);}; window.LIVE=()=>HIT.filter(h=>h._on).length;}")
        await ev("async()=>{for(const i of [30,20,40,10,60,29,31,29,31,0]) await selectFrame(i);}"); bx = await pg.locator('#scrub').bounding_box(); await pg.mouse.move(bx['x'] + 20, bx['y'] + bx['height'] / 2); await pg.mouse.down()
        for x in (300, 100, 400, 60): await pg.mouse.move(bx['x'] + min(x, bx['width'] - 10), bx['y'] + bx['height'] / 2, steps=6)
        await pg.mouse.up(); await pg.wait_for_timeout(200); ok(await ev("HIT.length") == 0, 'tua qua lại: không phát tiếng nào')
        N = await ev("S.audio.sfx.length")
        # hẹn 3 lần liền trong lúc còn đang giải mã, rồi dừng: chỉ lần cuối được kêu, dừng xong thì im hết
        await ev("async()=>{playAudioFrom(0);playAudioFrom(0);playAudioFrom(0); await new Promise(r=>setTimeout(r,900));}"); k = await ev("LIVE()"); ok(k == N, f'gọi phát 3 lần liền: mỗi tiếng đúng 1 lần ({k}/{N})')
        await ev("async()=>{playAudioFrom(0); stopPlay(); await new Promise(r=>setTimeout(r,900));}"); ok(await ev("LIVE()") == 0, 'dừng ngay khi tiếng còn đang giải mã: im hẳn')
        await ev("()=>{HIT.length=0; S.loop=true;}"); await ev("()=>{selectFrame(0).then(()=>startPlay());}"); await pg.wait_for_function("playing", timeout=60000); await pg.wait_for_function('n=>HIT.length>n+1', arg=N, timeout=20000); k = await ev("[LIVE(),HIT.length]"); await ev("stopPlay()"); ok(k[0] <= N and k[1] > N, f'lặp vòng: không chồng tiếng ({k})'); await ev("S.loop=false")
        # sửa động tác: tiếng cũ im ngay
        f0 = got[0]; await ev("e=>{const r=e[1]?Q.B:Q.A; S.frames.forEach((f,i)=>{ if(i>20&&i<60) for(const k of ['leg','shin']) for(const s of ['L','R']){const p=fcRole(r,k+s); f.pp[p.id]={...S.frames[20].pp[p.id]};} const q=S.frames[20].pp[r]; if(i>20&&i<60){f.pp[r]={...f.pp[r],dx:q.dx,dy:q.dy};} f.ver++; }); histFlush();}", f0); await pg.wait_for_timeout(450)
        z = await ev("i=>{const T=frameStartTimes(),c=S.audio.sfx.filter(c=>c.me&&c.me.k==='foot'&&Math.abs(clipFrame(c,'sfx')-i)<2)[0]; return !!mvtLive(c,T);}", f0[0]); ok(z is False, 'bỏ bước chân trong động tác: tiếng cũ ở đó im'); r = await ev("FrameStudioMotionEvents.sync({types:['foot']})"); ok(r['removed'] >= 1 and r['added'] == 0, f"đặt lại: bỏ {r['removed']} tiếng thừa")
        # --- bảng ---
        await ev("()=>{menuRun('blades');}"); await pg.wait_for_selector('#mvtFeet'); await pg.click('#mvtFeet summary'); await pg.locator('#mvt_miss').scroll_into_view_if_needed(); await pg.screenshot(path='su_kien_chuyen_dong.png'); ok(await ev("[...document.querySelectorAll('#kbBody button,#mvtFeet summary')].filter(b=>b.offsetParent).every(b=>b.getBoundingClientRect().height>=42)"), 'nút cao từ 42 px')
        k = await ev("S.audio.sfx.length"); await pg.click('[data-mvto="0"]'); await pg.wait_for_function("mvtScan().foot[0].off"); ok(await ev("S.audio.sfx.length") == k - 1, 'Không tính: bỏ luôn tiếng của lần đó'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); await ev("undo()"); ok(not await ev("mvtScan().foot[0].off") and await ev("S.audio.sfx.length") == k, 'hoàn tác 1 bước')
        SIG = "()=>JSON.stringify([S.audio.sfx.map(c=>[S.frames.findIndex(f=>f.id===c.frameId),c.dt||0,c.kind,c.me]),mvtScan().foot.map(e=>[e.i,e.side])])"; s0 = await ev(SIG); await ev("async()=>{histFlush(); await saveProject();}"); await pg.wait_for_function("!saving&&!saveAgain", timeout=30000); await pg.reload(); await pg.wait_for_function("typeof mvtScan==='function'&&S.pp&&S.pp.parts.length>4&&S.frames.length===95", timeout=20000); await pg.wait_for_timeout(500); s1 = await ev(SIG); print(s0, s1, sep='\n') if s1.count('step') != s0.count('step') else None; ok(re.sub(r'"key":"[^"]*"', '', s1) == re.sub(r'"key":"[^"]*"', '', s0), 'lưu và mở lại: y hệt')

        # ===== ✋ tay theo tên và bên =====
        P = lambda n: ev("n=>{const o=hnParse(n); return [o.side,o.view,o.sh];}", n)
        for nm, w in {'tay_phai_mo_01.png': ['R', None, 'open'], 'Bàn tay trái mở nghiêng.png': ['L', 'side', 'open'], 'tay_trai_cheo_trao_01.png': ['L', 'q34', 'claw'], 'tay phải móng vuốt.png': ['R', None, 'claw'], 'right_side_claw.png': ['R', 'side', 'claw'], 'tay_phai_cheo_nam_kiem.png': ['R', 'q34', 'grip'], 'tay_phai_long_ban_tay.png': ['R', None, 'palm']}.items(): q = await P(nm); ok(q == w, f'đọc tên “{nm}”: {q}')
        ok(await ev("['L','R'].every(s=>['open','grip','claw'].every(sh=>{const o=hnParse(hnFile('q34R',s,sh));return o.side===s&&o.sh===sh;}))"), 'tên tệp gợi ý đọc lại đúng')
        await ev("createProject(1280,720,'tay')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 420); await pg.wait_for_timeout(450); await ev("histFlush()")
        SW = await ev("""async g=>{const ask=window.ppShowAsk; window.ppShowAsk=async()=>null; await prAdd('sword'); const w=ppRoots().filter(p=>p.prop).pop(), f=curFrame(), root=vwShown(f,vwAll().find(q=>q[0].vw.g===g)).id, sh=kcShaft(w), s=.6*kcTall(f,root)/Math.hypot(sh.b.x-sh.e.x,sh.b.y-sh.e.y); ppOffSet(f,w.id,0); ppQ(f,w.id).sx=s; ppQ(f,w.id).sy=s; await kcBack(w.id,root); await kcPass(w.id,'draw',fcRole(root,'foreR').id); window.ppShowAsk=ask; await selectFrame(S.frames.length-1); histFlush(); return w.id;}""", A)
        await ev("async g=>{await FrameStudioPoses.addHands(g);}", A); r = await ev("async g=>{const L=()=>FrameStudioPoses.listPictures(g).pictures.filter(p=>p.shape==='claw').length,a=L(); const r=await FrameStudioPoses.addHands(g,{shapes:['claw']}); return [a,r.added,L()];}", A); ok(r[0] == 0 and r[1] == r[2] > 0, f'bộ tay vẽ sẵn không kèm trảo; thêm riêng khi cần: {r}'); ST = """g=>{const i=S.cur,f=S.frames[i],G=vwAll().find(q=>q[0].vw.g===g),T=vwShown(f,G),fl=!!(f.pp[T.id]||{}).fl,P=ppPoseFor0(f),M=ppMats(P),w=kbWeapons()[0],k=kcShaft(w).g,e=mApply(M[w.id],k.x,k.y),q=hnGripAt(w,P,M),o={kind:vwKindOn(f,T),hold:hnHolds(f,T,fl),err:q&&Math.hypot(q.x-e.x,q.y-e.y),need:hnNeed(G).filter(n=>n.frames.includes(i)).map(n=>[n.sh,n.side,n.kind])}; for(const s of ['L','R']){const h=psHandPart(T,fl?psFlip(s):s),v=h&&(P[h.id]||{}).pv; o[s]=v?h.alts[v-1].ps.sh+(((h.alts[v-1].ps.side===(fl?psFlip(s):s)))?'':'!'):null;} return o;}"""
        # chưa có hình nắm kiếm cho góc 3/4: giữ hình cũ, báo đúng tên. Thêm hình nghiêng thôi thì góc 3/4 vẫn báo thiếu, không mượn
        GRIP = """async([g,k])=>{const G=vwAll().find(q=>q[0].vw.g===g),r=G.find(r=>r.vw.k===k),D=psNew(); for(const s of ['L','R']){const q=psHandMake(r,s,'fist'); if(!q) continue; q.ps={...q.ps,sh:'grip',uid:newId(),gx:(q.ps.ax+2*q.ps.hx)/3,gy:(q.ps.ay+2*q.ps.hy)/3,fr:'all'}; psDraftAdd(D,q);} await psCommit(D,[G]);}"""
        TURN = "async([g,k])=>{const T=vwShown(curFrame(),vwAll().find(q=>q[0].vw.g===g)); await vwSwitch(k,T.id,{frameIndex:S.cur,scope:'frame'});}"
        await ev(GRIP, [A, 'sideR']); q = await ev(ST, A); ok(q['kind'] == 'sideR' and q['R'] == 'grip' and q['err'] <= .5, f"góc nghiêng: tay phải nắm kiếm, chuôi lệch điểm nắm {q['err']:.2f} px")
        await ev(TURN, [A, 'q34R']); q = await ev(ST, A); ok(q['R'] is None and ['grip', 'R', 'q34R'] in q['need'], f"góc 3/4 chưa có hình: giữ hình cũ, báo thiếu {q['need']}")
        await ev(GRIP, [A, 'q34R'])
        for k in ('q34R', 'q34L', 'sideL', 'sideR'): await ev(TURN, [A, k]); q = await ev(ST, A); ok(q['kind'] == k and q['hold'] == {'R': SW} and q['R'] == 'grip' and q['err'] <= .5, f"góc {k}: vẫn tay phải cầm, chuôi lệch {q['err']:.2f} px")
        # trảo + tay mở: chỉ khi được chọn; chưa có hình thì báo tên
        LOCK = "async([g,t])=>await FrameStudioPoses.setFrames(g,[curFrame().id],t,{overwrite:true})"
        ok(await ev("Object.keys(PS_ACTS).every(a=>Object.keys(PS_PHS).every(k=>['L','R'].every(s=>psWantHand({a,k,s},s)!=='claw')))") and await ev("g=>!S.frames.some(f=>S.pp.parts.some(p=>{const v=(f.pp[p.id]||{}).pv;return v&&p.alts[v-1].ps.sh==='claw';}))", A), 'trảo không bao giờ được chọn tự động')
        for sh in ('open', 'claw'): r = await ev(LOCK, [A, {'leftHand': sh}]); q = await ev(ST, A); ok(r['ok'] and q['L'] == sh and q['R'] == 'grip', f'chọn {sh} cho tay trái: đúng bên, tay phải vẫn nắm kiếm')
        await ev("async g=>{for(const k of ['front','q34R','sideR','rearR','back']) await FrameStudioPoses.remove(g,{kind:'hand',shape:'claw',side:'L',angle:({front:0,q34R:45,sideR:90,rearR:135,back:180})[k]});}", A); q = await ev(ST, A); ok(q['L'] is None and ['claw', 'L', 'sideR'] in q['need'], f"bỏ hình trảo: giữ hình cũ, báo thiếu {q['need']}")
        await ev("()=>{menuRun('handlib');}"); await pg.wait_for_selector('#hnCv'); await pg.click('[data-hnt="miss"]'); t = await pg.inner_text('#hnBody'); ok('Trảo' in t and 'tay_trai_nghieng_quay_phai_trao_01.png' in t, 'bảng ghi tên hình thiếu và tên tệp gợi ý'); await pg.screenshot(path='tay_con_thieu.png')
        await b.close()
asyncio.run(main()); srv.kill()
print('ERR', ERR)
if ERR: sys.exit(1)
