import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, json, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3', '-m', 'http.server', '9702'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🦶 Võ thuật có trọng lượng (R4 + R5): đế chân khoá trên HÌNH (720p), điểm chạm, thời điểm phản ứng, đánh hụt, 2 người cao thấp khác nhau,
# đổi chân trước, 24 / 60 fps, bắn từ xa, thiếu hình tay, 1 bước hoàn tác, tua ngược, luồng cũ giữ nguyên.
# Nhân vật thử vẽ bằng code (assets/r25_fixture.js), người B cao 0,8 lần người A.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
# đứng cách nhau gap px, mặt nhìn nhau, bật Tự lật góc đối diện
READY = """async gap=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g;
  await selectFrame(5); await r3Write(vwGroup(R25.a.root[0]),[[5,{v:1,yaw:90,x:640-gap/2,y:640,h:0,s:330,p:{},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[5,{v:1,yaw:270,x:640+gap/2,y:640,h:0,s:264,p:{},e:'inout'}]]); histFlush(); return [R25.A,R25.B,S.frames[5].id];}"""
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.r3,f.lip,f.shake,f.flash]),S.pp.parts.map(p=>[p.id,p.st||null]),undoStack.length,S.cur])"
# đo ĐỘC LẬP với app: vẽ frame ra ảnh rồi tìm màu giày (#2a2a33) quanh điểm khoá; trả độ xê dịch lớn nhất của mép dưới và 2 mép bên trong từng pha khoá
SHOE = """async ([g,from,to])=>{const run={}; let worst=0, at=-1, n=0; const c=makeCanvas(W,H), x=c.getContext('2d',{willReadFrequently:true}); for(let i=from;i<=to;i++){const f=S.frames[i], k=r3KeyOf(f,g), st=stgOf(f), P={}; await ensureLoaded(f); x.fillStyle='#fff'; x.fillRect(0,0,W,H); const only=ppOnlyRoot; ppOnlyRoot=vwShown(f,vwAll().find(q=>q[0].vw.g===g)).id; drawPuppet(x,f.pp,{...f.lip,nb:undefined}); ppOnlyRoot=only;
  for(const s of ['L','R']) P[s]=stgProj(st,k.g[s].X,k.g[s].Z,0); if(Math.abs(P.L.x-P.R.x)<44) {delete run.L; delete run.R; continue;}
  for(const s of ['L','R']){ if(k.g[s].m!=='lock'){delete run[s]; continue;} const X=Math.round(P[s].x)-22, Y=Math.round(P[s].y)-26, d=x.getImageData(X,Y,44,40).data; let x0=99,x1=-1,y1=-1; for(let p=0;p<d.length;p+=4) if(Math.abs(d[p]-42)<9&&Math.abs(d[p+1]-42)<9&&Math.abs(d[p+2]-51)<9&&d[p+3]>200){const u=(p/4)%44, v=(p/4/44)|0; x0=Math.min(x0,u); x1=Math.max(x1,u); y1=Math.max(y1,v);} if(x1<0){delete run[s];continue;}
    const q=[X+x0,X+x1,Y+y1], key=[k.g[s].X,k.g[s].Z].map(Math.round).join(); if(!run[s]||run[s].key!==key){run[s]={key,q};continue;} n++; const e=Math.max(...q.map((v,j)=>Math.abs(v-run[s].q[j]))); if(e>worst){worst=e;at=i;}}} return {worst,at,n};}"""
# hông người bị đánh (px, + = lùi ra xa người đánh) quanh lúc chạm: [frame chạm, frame rời tay, dời lúc chạm, dời tới rời + 1, dời sau 12 hình]
REACT = """([c,A,B])=>{const i=c.frameIndex, a=c.actorGroupId, b=c.targetGroupId, x=j=>r3KeyOf(S.frames[j],b).x, sg=Math.sign(x(i)-r3KeyOf(S.frames[i],a).x), ph=(j,g)=>r3KeyOf(S.frames[j],g).ph.k; let r=i; while(r3KeyOf(S.frames[r],a).t) r++; const v=j=>sg*(x(j)-x(j-1)); let s=i; while(v(s)<.4&&s<i+30) s++; return {hit:i,rel:r,start:s,before:sg*(x(i)-x(i-4)),far:sg*(x(Math.min(S.frames.length-1,r+12))-x(i)),ph:[ph(i,b),ph(r+1,b)]};}"""
# số lần ống chân trái / phải đổi thứ tự trước - sau trong lúc cùng một góc hình đang hiện
LEGS = """gs=>gs.map(g=>{let last='',n=0,seen=0; S.frames.forEach(f=>{const k=r3KeyOf(f,g); if(!k||!k.g) return; const T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)), map=fgMapOf(T,!!(f.pp[T.id]||{}).fl), o=ldOrder([...S.pp.parts].sort((a,b)=>a.z-b.z),ppMats(ppPoseFor0(f))).map(p=>p.id), at=s=>o.indexOf(map.joints['knee'+s].partId), now=T.id+(at('L')>at('R')?'L':'R'); seen++; if(last&&last!==now&&last.slice(0,-1)===T.id) n++; last=now;}); return [n,seen];})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def fight(fn, *a): return await ev("async([n,a])=>JSON.parse(JSON.stringify(await FrameStudioFight3D[n](...a)))", [fn, list(a)])
        async def back(n=1):
            for _ in range(n): await ev("undo()")
        def near(m, t, sole=2, touch=5):
            ok(m['ok'] and not m['errors'] and m['soleLock']['max'] <= sole and m['lockedPhases'] > 1, f"{t}: đế khoá lệch nhiều nhất {m['soleLock']['max']:.3f} px (frame {m['soleLock'].get('frame')}), mép đế {m['soleEdge']['max']:.2f} px, {m['lockedPhases']} pha khoá / {m['frames']} frame")
            ok(m['contact']['max'] <= touch, f"{t}: điểm chạm lệch nhiều nhất {m['contact']['max']:.3f} px (frame {m['contact'].get('frame')}, {m['contact']['n']} frame chạm)")
        await pg.goto('http://localhost:9702/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'vo thuat')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 330); await pg.wait_for_timeout(450); await ev("histFlush()")
        base = {'motion': 'grounded', 'fighterA': A, 'fighterB': B, 'frameId': F0, 'fps': 30}
        T = [{'by': 'a', 'attack': 'palm', 'reaction': 'block'}, {'by': 'b', 'attack': 'finger', 'reaction': 'dodge'}, {'by': 'a', 'attack': 'palm', 'reaction': 'hit'}]
        # xem trước không đổi dự án; dựng = 1 bước
        s0 = await ev(SIG); v = await fight('preview', {**base, 'beats': T}); await fight('getSchema'); await fight('getStance', A); await fight('measure'); ok(v['ok'] and v['frames'] > 90 and await ev(SIG) == s0, f"xem trước {v['frames']} frame, dự án không đổi gì")
        u0 = await ev("undoStack.length"); r = await fight('createFight', {**base, 'beats': T}); ok(r['ok'] and len(r['addedFrameIds']) == v['frames'] and await ev("undoStack.length") == u0 + 1, 'dựng 3 lượt = 1 bước hoàn tác')
        near(await fight('measure'), 'máy cố định')
        for g, t in ((A, 'người A'), (B, 'người B')):
            q = await ev(SHOE, [g, 6, 5 + v['frames']]); ok(q['n'] > 20 and q['worst'] <= 2, f"{t}: đo màu giày trên ảnh, xê dịch nhiều nhất {q['worst']} px trong {q['n']} frame khoá (frame {q['at']})")
        C = r['contacts']; ok([c['kind'] for c in C] == ['block', 'dodge', 'hit'] and all(c['actorGroupId'] != c['targetGroupId'] and c['contactId'] for c in C), 'mỗi đòn 1 sự kiện chung cho 2 người')
        for c in (C[0], C[2]):
            q = await ev(REACT, [c, A, B]); ok(q['before'] < 2 and q['hit'] <= q['start'] <= q['rel'] + 1 and q['far'] > 8, f"{c['kind']}: hông bắt đầu lùi ở frame {q['start']} (chạm {q['hit']}, rời tay {q['rel']}), lùi {q['far']:.0f} px, pha {q['ph']}")
        ok(await ev("([c,g])=>!/absorb|knock/.test([0,1,2,3,4,5].map(d=>r3KeyOf(S.frames[c.frameIndex+d],g).ph.k).join())", [C[1], A]), 'né được thì không có phản ứng trúng đòn')
        # lúc chạm phải NHÌN THẤY tay đỡ và tay đánh: giấu riêng mảnh đó đi thì ảnh cả 2 người phải đổi rõ
        q = await ev("""async c=>{const f=S.frames[c.frameIndex], out=[]; await ensureLoaded(f); const shot=pp=>{const k=makeCanvas(W,H), x=k.getContext('2d',{willReadFrequently:true}); drawPuppet(x,pp,f.lip); return x.getImageData(0,0,W,H).data;}, base=shot(f.pp);
          for(const g of [c.targetGroupId,c.actorGroupId]){const r=vwShown(f,vwAll().find(q=>q[0].vw.g===g)), L=S.pp.parts.filter(p=>ppCharOf(p)===r.id&&/^fore/.test(p.role||'')).map(p=>{const d=shot({...f.pp,[p.id]:{...f.pp[p.id],h:true}}); let n=0; for(let i=0;i<d.length;i+=4) if(Math.abs(d[i]-base[i])+Math.abs(d[i+1]-base[i+1])+Math.abs(d[i+2]-base[i+2])+Math.abs(d[i+3]-base[i+3])>30) n++; return n;}); out.push(L);} return out;}""", C[0]); ok(all(len(v) == 2 and min(v) > 150 for v in q), f'lúc chạm thấy đủ 2 cẳng tay của người đỡ và người đánh (số điểm ảnh {q})')
        # 2 bàn chân cách nhau thật trong không gian, không phải chỉ trên hình
        q = await ev("([A,B])=>{let m=9;for(const f of S.frames) for(const g of [A,B]){const k=r3KeyOf(f,g); if(k&&k.g&&k.ph.k==='guard'&&k.g.L.m==='lock'&&k.g.R.m==='lock') m=Math.min(m,Math.hypot(k.g.L.X-k.g.R.X,k.g.L.Z-k.g.R.Z)/k.s);} return m;}", [A, B]); ok(.15 < q < 1, f'2 bàn chân ở thế thủ cách nhau ít nhất {q:.2f} chiều cao')
        # tua ngược = tua xuôi
        q = await ev("async()=>{const h=async i=>{await selectFrame(i); const d=viewCtxHash(i); return d;}; const viewCtxHash=i=>{const f=S.frames[i],c=makeCanvas(320,180),x=c.getContext('2d'); x.scale(.25,.25); drawFrameBase(x,f,bgOf(f)); let k=5381; for(const v of x.getImageData(0,0,320,180).data) k=(k*33+v)|0; return k;}; const L=[]; for(let i=6;i<S.frames.length;i+=17) L.push(i); const a=[]; for(const i of L) a.push(await h(i)); const b=[]; for(const i of [...L].reverse()) b.unshift(await h(i)); return [a.join()===b.join(),new Set(a).size,L.length];}"); ok(q[0] and q[1] > q[2] * .6, f'tua ngược ra đúng hình như tua xuôi ({q[2]} frame)')
        await back(); ok(json.loads(await ev(SIG))[:2] == json.loads(s0)[:2], 'hoàn tác 1 lần: dự án về y như trước')
        # đánh hụt
        r = await fight('createFight', {**base, 'stepIn': False, 'beats': [{'by': 'a', 'attack': 'palm', 'reaction': 'hit'}]}); ok(r['ok'] and r['contacts'][0]['kind'] == 'miss' and any(n['code'] == 'OUT_OF_RANGE' for n in r['notes']), 'xa quá tầm + không bước tới = đánh hụt, có báo')
        q = await ev("([g,n])=>{const L=S.frames.slice(n).map(f=>r3KeyOf(f,g)); return [L.some(k=>/absorb|knock|brace/.test(k.ph.k)),Math.max(...L.map(k=>k.x))-Math.min(...L.map(k=>k.x))];}", [B, await ev('id=>S.frames.findIndex(f=>f.id===id)-6', r['beats'][0]['contactAt'])]); ok(not q[0] and q[1] < 6, f'người kia không phản ứng (hông xê {q[1]:.1f} px)'); await back()
        # đổi chân trước, 4 thế đứng, 24 và 60 hình/giây, 2 chưởng, bắn từ xa
        for t, o, fps in (('chân phải trước, cung bộ / hư bộ, 24 fps', {'a': {'lead': 'R', 'stance': 'bow'}, 'b': {'lead': 'L', 'stance': 'empty'}, 'fps': 24, 'beats': [{'by': 'b', 'attack': 'palm2', 'reaction': 'hit'}]}, 24), ('mã bộ, 60 fps, gồng rồi chỉ lực bắn từ xa', {'a': {'stance': 'horse', 'guard': 'low'}, 'fps': 60, 'beats': [{'by': 'a', 'attack': 'charge'}, {'by': 'a', 'attack': 'finger', 'reaction': 'hit', 'ranged': True}]}, 60)):
            r = await fight('createFight', {**base, **o}); ok(r['ok'], t); near(await fight('measure'), t); d = await ev("id=>S.frames.find(f=>f.id===id).dur", r['addedFrameIds'][3]); ok(abs(d - 1000 / fps) < .01, f'{t}: mỗi hình {d:.2f} ms')
            c = r['contacts'][-1]
            if c['ranged']: i = [await ev("id=>S.frames.findIndex(f=>f.id===id)", x) for x in (c['launchFrameId'], c['frameId'])]; q = await ev(REACT, [c, A, B]); ok(i[0] < i[1] <= q['start'] <= q['rel'] + 1, f'bắn từ xa: phóng frame {i[0]}, tới frame {i[1]}, phản ứng từ frame {q["start"]}')
            await back()
        r = await fight('createFight', {**base, 'beats': [{'by': 'both', 'attack': 'charge', 'speed': 1.5}, {'by': 'both', 'attack': 'clash', 'holdMs': 600, 'distance': 1.5}]}); m = r['beats'][1]; ok(r['ok'] and m['recoilAt'] and not r['contacts'], 'cả hai vận khí rồi đấu chưởng: không chạm người, có mốc đẩy và mốc dội'); q = await fight('measure'); ok(q['soleLock']['max'] <= 2, f"đấu chưởng: đế khoá lệch {q['soleLock']['max']:.3f} px")
        q = await ev("([a,b,A,B])=>{const i=S.frames.findIndex(f=>f.id===a), j=S.frames.findIndex(f=>f.id===b), k=(n,g)=>r3KeyOf(S.frames[n],g), gap=n=>Math.abs(k(n,A).x-k(n,B).x); return [j-i,gap(i),gap(j),gap(j+17),k(j+4,A).g.L.m,k(j+4,B).g.R.m,k(j-1,A).g[k(j-1,A).g.lead].m];}", [m['contactAt'], m['recoilAt'], A, B]); ok(q[0] == 18 and abs(q[1] - q[2]) < 30 and q[3] - q[2] > 80 and q[4:] == ['slide', 'slide', 'lock'], f'giữ thế đẩy {q[0]} hình rồi cả hai trượt lùi, xa thêm {q[3] - q[2]:.0f} px'); await back()
        lead = [await ev("async([o,l])=>{await FrameStudioFight3D.createFight({...o,start:'guard',a:{lead:l},beats:[{by:'b',attack:'finger',reaction:'miss'}]}); const k=r3KeyOf(S.frames[7],o.fighterA); await undo(); return Math.sign(k.g.L.X-k.g.R.X);}", [base, l]) for l in 'LR']; ok(lead == [1, -1], f'đổi chân trước: đúng chân đó đứng phía đối thủ {lead}')
        auto = await ev("async o=>{await FrameStudioFight3D.createFight({...o,start:'guard',beats:[{by:'b',attack:'finger',reaction:'miss'}]}); const a=r3KeyOf(S.frames[7],o.fighterA), b=r3KeyOf(S.frames[7],o.fighterB), q=[Math.sign(a.g.L.X-a.g.R.X),Math.sign(b.g.L.X-b.g.R.X)]; await undo(); return q;}", base); ok(auto == [-1, -1], f'mặc định tự chọn chân dẫn: A nhìn phải dùng chân phải, B nhìn trái dùng chân trái {auto}')
        # máy quay ra phía sau (180°): trên hình 2 người đổi bên nên chân dẫn cũng đổi; đoạn sau đứng tiếp thì giữ chân đang dẫn
        LEAD = "([i,A,B])=>[A,B].map(g=>r3KeyOf(S.frames.at(i),g).g.lead)"; one = {'start': 'guard', 'beats': [{'by': 'b', 'attack': 'finger', 'reaction': 'miss'}]}
        await ev("async id=>{const i=S.frames.findIndex(f=>f.id===id), c=c3Fit(i,vwAll().map(g=>vwShown(S.frames[i],g).id),180,1,0,i); await ppSnapStep(()=>{c3Stage(i); S.frames[i].c3=c3Norm(c,'hold'); c3Bake(i,{force:true});});}", F0); r = await fight('createFight', {**base, **one}); q = await ev(LEAD, [-1, A, B]); ok(r['ok'] and q == ['L', 'R'], f'máy ở phía sau: chân dẫn theo hướng nhìn thấy trên hình {q}'); await back(2)
        # hai chân không đổi lớp trước / sau qua lại khi đánh: nhìn ngang và nhìn từ trước / sau lưng
        for az in (0, 90):
            await ev("async ([id,az])=>{const i=S.frames.findIndex(f=>f.id===id), c=c3Fit(i,vwAll().map(g=>vwShown(S.frames[i],g).id),az,1,0,i); await ppSnapStep(()=>{c3Stage(i); S.frames[i].c3=c3Norm(c,'hold'); c3Bake(i,{force:true});});}", [F0, az]); r = await fight('createFight', {**base, 'beats': T}); q = await ev(LEGS, [A, B]); ok(r['ok'] and all(n <= 1 and seen > 90 for n, seen in q), f'máy {az}°: 2 chân đổi lớp trước / sau {[n for n, _ in q]} lần'); await back(2)
        r = await fight('createFight', {**base, **one, 'a': {'lead': 'L'}, 'b': {'lead': 'R'}}); last = r['addedFrameIds'][-1]; got = []
        for lead in ({}, {'a': {'lead': 'auto'}, 'b': {'lead': 'auto'}}): r = await fight('createFight', {**base, **one, **lead, 'frameId': last}); got.append(await ev(LEAD, [-1, A, B]) if r['ok'] else r); await back()
        ok(got == [['L', 'R']] * 2, f'đánh tiếp đoạn trước: giữ chân đang dẫn {got}'); await back()
        # thiếu hình tay: báo, không giấu
        ok({n['code'] for n in v['warnings']} >= {'NO_PALM_DRAWING', 'NO_FINGER_DRAWING', 'ONE_PIECE_TORSO'}, 'thiếu hình chưởng / chỉ lực / thân 1 mảnh: báo rõ')
        hand = "R25.part(R25.a.root[90],'Bàn tay phải')"; await ev(f"()=>{{S.pp.parts=S.pp.parts.filter(p=>p!=={hand}); render(); scheduleSave(); histFlush();}}"); await pg.wait_for_timeout(500); r = await fight('createFight', {**base, 'beats': T}); ok(r['ok'], 'thiếu mảnh bàn tay ở góc nghiêng vẫn dựng được'); near(await fight('measure'), 'thiếu bàn tay'); await back(2); ok(await ev(f"!!{hand}"), 'hoàn tác trả lại bàn tay')
        # thế đứng riêng, dựng lại đoạn cũ, chặn chèn vào giữa
        r = await fight('setStance', A, 'stagger', {'length': .38, 'drop': .06}); q = await fight('getStance', A); q2 = await fight('getStance', B); ok(r['own'] and q['stances'][0]['values']['length'] == .38 and not q2['stances'][0]['own'], 'thế đứng lưu riêng cho 1 nhân vật')
        r = await fight('createFight', {**base, 'beats': T}); n = await ev("S.frames.length"); mid = r['addedFrameIds'][40]; q = await fight('createFight', {**base, 'frameId': mid, 'beats': T}); ok(not q['ok'] and q['error']['code'] == 'SEGMENT_HERE' and await ev("S.frames.length") == n, 'chèn vào giữa đoạn đã dựng: báo, không ghi')
        seg = (await fight('getSegment', mid))['recipe']; ok(seg['beats'] == T and seg['fps'] == 30, 'đọc lại được công thức của đoạn'); q = await fight('createFight', {k: x for k, x in {**base, 'beats': T[:1], 'replaceFrameId': mid}.items() if k != 'frameId'}); ok(q['ok'] and await ev("S.frames.length") == 6 + len(q['addedFrameIds']) < n and await ev("id=>S.frames[5].id===id", F0), 'dựng lại đoạn cũ: thay đúng đoạn đó'); await back(); ok(await ev("S.frames.length") == n, 'hoàn tác trả lại đoạn cũ'); await back(2)
        # sai đầu vào không ghi gì; luồng cũ giữ nguyên
        s1 = await ev(SIG); bad = [await fight('createFight', x) for x in ({**base, 'beats': [{'by': 'a', 'attack': 'bay', 'reaction': 'hit'}]}, {**base, 'beats': T, 'fps': 'x'}, {**base, 'beats': T, 'lạ': 1}, {**base, 'fighterB': A, 'beats': T}, {**base, 'motion': 'gì', 'beats': T}, {**base, 'beats': T, 'tune': {'hip': {'amp': 99}}}, {**base, 'frameId': 'không có', 'beats': T})]; ok(all(not x['ok'] for x in bad) and await ev(SIG) == s1, f"đầu vào sai: {[x['error']['code'] for x in bad]}, không ghi gì")
        # vũ khí 3D: đâm bằng gậy, kiếm đỡ; điểm chạm phải nhận đúng hai đạo cụ
        WPS = await ev("""async([A,B])=>{const add=async(k,rid,side)=>{await prAdd(k); const w=ppRoots().find(p=>p.prop&&p.prop.k===k&&!S.frames[S.cur].pp?.[p.id]?.tgh); const f=curFrame(),g=vwAll().find(q=>q[0].vw.g===rid),root=(vwShown(f,g)||g[0]).id,sh=kcShaft(w),len=Math.hypot(sh.b.x-sh.e.x,sh.b.y-sh.e.y),scale=.72*kcTall(f,root)/Math.max(1,len); ppOffSet(f,w.id,0); ppQ(f,w.id).sx=scale; ppQ(f,w.id).sy=scale; await kcBack(w.id,root); await kcPass(w.id,'draw',fcRole(root,'fore'+side).id); return {id:w.id,root};}; const a=await add('staff',A,'R'),b=await add('sword',B,'L'); return [a.id,b.id,S.frames[S.cur].id,a.root];}""", [A,B])
        r = await fight('createFight', {**base, 'frameId': WPS[2], 'motion': 'grounded', 'beats': [{'by': 'a', 'attack': 'thrust', 'reaction': 'block'}, {'by': 'b', 'attack': 'slash', 'reaction': 'block'}, {'by': 'a', 'attack': 'sweep', 'reaction': 'dodge'}]})
        cc = r.get('contacts', [])
        ok(r['ok'] and len(cc) == 3 and cc[0].get('weaponId') == WPS[0] and cc[0].get('targetWeaponId') == WPS[1] and cc[1].get('weaponId') == WPS[1] and cc[1].get('targetWeaponId') == WPS[0] and cc[2].get('weaponId') == WPS[0], f"đâm gậy / kiếm đỡ / chém và quét: sự kiện gắn đúng đạo cụ {cc}")
        await back()
        await ev("async w=>{await kcPass(w,'stow')}", WPS[0]); before = await ev("S.frames.length"); stowFrame = await ev("S.frames[S.cur].id")
        badWeapon = await fight('createFight', {**base, 'frameId': stowFrame, 'motion': 'grounded', 'beats': [{'by': 'a', 'attack': 'thrust', 'reaction': 'hit'}]})
        ok(not badWeapon['ok'] and badWeapon['error']['code'] == 'WEAPON_REQUIRED' and await ev("S.frames.length") == before, 'không có vũ khí: từ chối trước khi chèn frame')
        await ev("async([w,A])=>kcPass(w,'draw',fcRole(A,'foreR').id)", [WPS[0],WPS[3]])
        old = {'fighterA': A, 'fighterB': B, 'frameId': F0, 'beats': [{'by': 'a', 'attack': 'cross', 'reaction': 'block'}, {'by': 'b', 'attack': 'front', 'reaction': 'hit'}]}; K = "gs=>JSON.stringify(S.frames.map(f=>gs.map(g=>{const k=r3KeyOf(f,g); return k&&[k.x,k.y,k.yaw,k.p,!!k.g];})))"; r = await fight('createFight', old); k1 = await ev(K, [A, B]); await back(); r2 = await fight('createFight', {**old, 'motion': 'classic'}); ok(r['ok'] and r2['ok'] and k1 == await ev(K, [A, B]) and 'true' not in k1 and r['contacts'][0]['error'] < .02, 'không có motion / classic: đường cũ y như trước, không có chân khoá')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
