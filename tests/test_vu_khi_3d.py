import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, json, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9731'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🗡 Vũ khí trong 🦶 Võ thuật có trọng lượng (PR 367 + sửa): đâm / chém / quét / đỡ. Đo ĐỘC LẬP trên hình vẽ: đầu vũ khí của người đánh và thân vũ khí
# của người đỡ có nằm đúng điểm chạm không, ở nhiều góc máy; cầm chắc trong tay của góc hình đang hiện, không bị kéo dài; bảng chặn khi chưa cầm gì.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
# đứng cách nhau gap px, mặt nhìn nhau, bật Tự lật góc đối diện
READY = """async gap=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g;
  await selectFrame(5); await r3Write(vwGroup(R25.a.root[0]),[[5,{v:1,yaw:90,x:640-gap/2,y:640,h:0,s:330,p:{},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[5,{v:1,yaw:270,x:640+gap/2,y:640,h:0,s:264,p:{},e:'inout'}]]); histFlush(); return [R25.A,R25.B,S.frames[5].id];}"""
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.r3,f.lip,f.shake,f.flash]),S.pp.parts.map(p=>[p.id,p.st||null]),undoStack.length,S.cur])"
# khoảng cách (px của khung) từ điểm chạm (trúng người: chỗ đó trên thân VẼ của người bị đánh) tới thân vũ khí VẼ RA, tính từ ma trận vẽ; hand = chỗ nắm cách lòng bàn tay vẽ; long = dài gấp mấy lần độ dài thật
GAP = """([i,ids])=>{const f=S.frames[i], c=fgContacts(i,i)[0], M=ppMats(ppPoseFor0(f)), o=[c.x,c.y,c.kind]; { const k=r3KeyOf(f,c.targetG), t=k&&k.t, T=vwShown(f,vwAll().find(q=>q[0].vw.g===c.targetG)); if(t&&t.limb==='chest'){ const z=stgOf(f), at=v=>c3Ok(z.c)?c3View(z,z.c,v.X,v.Z,v.H):stgProj(z,v.X,v.Z,v.H), p=fgTouchPt(fgMapOf(T,!!f.pp[T.id].fl),M,'chest'), w=at({X:t.X+t.o[0],Z:t.Z+t.o[1],H:t.H+t.o[2]}); c.x+=p.x-w.x; c.y+=p.y-w.y; } } for(const [id,g] of [[c.weaponId,c.actorG],[c.targetWeaponId,c.targetG]]){ if(!id){o.push(null);continue;} const s=kcShaft(ppPart(id)), q=v=>mApply(M[id],v.x,v.y), a=q(s.g), b=q(s.b), dx=b.x-a.x, dy=b.y-a.y, t=clamp(((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy),0,1), T=vwShown(f,vwAll().find(q=>q[0].vw.g===g)), h=tgOf(ppPart(id),f.pp), fore=ppPart(h.id), k=r3KeyOf(f,g), map=fgMapOf(T,!!f.pp[T.id].fl), sd=vwSideIn(map,fore.id), h1=fgTouchPt(map,M,'hand'+sd), h2=rjAt(map.joints['wrist'+sd],M), hp={x:h1.x+(h2.x-h1.x)*.45,y:h1.y+(h2.y-h1.y)*.45}, z=stgOf(f), w=c3Ok(z.c)?c3View(z,z.c,k.t.X,k.t.Z,k.t.H).s:stgProj(z,k.t.X,k.t.Z,0).s;
  o.push({gap:Math.hypot(a.x+dx*t-c.x,a.y+dy*t-c.y),at:t,hand:Math.hypot(a.x-hp.x,a.y-hp.y),mine:(ppCharOf(fore)||fore.id)===T.id,long:Math.hypot(dx,dy)/(k.wp.len*k.s*w)}); } return o;}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def fight(fn, *a): return await ev("async([n,a])=>JSON.parse(JSON.stringify(await FrameStudioFight3D[n](...a)))", [fn, list(a)])
        async def check(L, t):
            m = await fight('measure'); ok(m['ok'] and not m['errors'] and m['soleLock']['max'] <= 2 and m['contact']['max'] <= 5 and m['contact']['n'] >= len(L), f"{t}: đế {m['soleLock']['max']:.2f} px, chạm {m['contact']['max']:.2f} px")
            for c in L:
                q = await ev(GAP, [c['frameIndex'], None]); W = [w for w in q[3:] if w]; ok(W and all(w['gap'] <= 5 and w['hand'] <= 1 and w['mine'] and w['long'] <= 1.05 for w in W), f"  {t}, {c['attack']} {c['kind']}: vũ khí vẽ ra cách điểm chạm {', '.join('%.2f' % w['gap'] for w in W)} px, nắm lệch tay {max(w['hand'] for w in W):.2f} px, dài {max(w['long'] for w in W):.3f} lần, đúng người {all(w['mine'] for w in W)}")
                ok(W[0]['at'] > .75, f"  chạm ở gần mũi ({W[0]['at']:.2f})") if L[0] is c and not t.startswith('máy') else None
        await pg.goto('http://localhost:9731/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'vu khi')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 330); await pg.wait_for_timeout(450); await ev("histFlush()")
        base = {'motion': 'grounded', 'fighterA': A, 'fighterB': B, 'fps': 12}; one = lambda by, atk, re: {'by': by, 'attack': atk, 'reaction': re}
        # chưa cầm gì: API từ chối, bảng khoá nút Dựng và nói lý do
        s0 = await ev(SIG); r = await fight('createFight', {**base, 'frameId': F0, 'beats': [one('a', 'thrust', 'hit')]}); ok(not r['ok'] and r['error']['code'] == 'WEAPON_REQUIRED' and await ev(SIG) == s0, 'không cầm vũ khí: từ chối, không ghi gì')
        await ev("()=>{window._d=menuRun('fightg');}"); await pg.wait_for_selector('#fgCv'); await pg.select_option('[data-fg="atk"][data-n="0"]', 'thrust'); ok(await ev("document.querySelector('#fgGo').disabled&&/đang được cầm/.test(document.querySelector('#fgMsg').textContent)&&!document.querySelector('[data-fg=hand][data-n=\"0\"]')"), 'bảng: chưa cầm vũ khí thì khoá nút Dựng, nói lý do'); await pg.select_option('[data-fg="atk"][data-n="0"]', 'palm'); ok(not await ev("document.querySelector('#fgGo').disabled"), 'đổi sang chưởng: dựng được'); await pg.click('.ov .rowbtns >> text=Đóng') if await pg.locator('.ov .rowbtns').count() else await pg.click('.r3Dlg button:text-is("Đóng")'); await pg.wait_for_function("!FGD")
        # tay không: key không có gì thêm
        r = await fight('createFight', {**base, 'frameId': F0, 'beats': [one('a', 'palm', 'block')]}); ok(r['ok'] and not await ev("S.frames.some(f=>Object.values(f.r3||{}).some(k=>k.wp||k.t&&k.t.wc))"), 'đánh tay không: dữ liệu như trước'); await ev("undo()")
        # A cầm gậy tay phải, B cầm kiếm tay trái (rút từ lưng như người dùng làm). Hộp thoại hỏi hiện ở frame nào: chọn mặc định
        WP = await ev("""async([A,B])=>{const ask=window.ppShowAsk; window.ppShowAsk=async()=>null; const add=async(k,g,side,len)=>{await prAdd(k); const w=ppRoots().filter(p=>p.prop&&p.prop.k===k).pop(), f=curFrame(), root=vwShown(f,vwAll().find(q=>q[0].vw.g===g)).id, sh=kcShaft(w), s=len*kcTall(f,root)/Math.hypot(sh.b.x-sh.e.x,sh.b.y-sh.e.y); ppOffSet(f,w.id,0); ppQ(f,w.id).sx=s; ppQ(f,w.id).sy=s; await kcBack(w.id,root); await kcPass(w.id,'draw',vwBody(ppPart(root),!!(ppQ(f,root).fl)).part['foreArm'+side].id); return w.id;}; const o=[await add('staff',A,'R',1),await add('sword',B,'L',.6)]; window.ppShowAsk=ask; await selectFrame(S.frames.length-1); histFlush(); return [...o,S.frames[S.cur].id];}""", [A, B])
        base['frameId'] = WP[2]; s1 = await ev(SIG); T = [one('a', 'thrust', 'block'), one('b', 'slash', 'block'), one('a', 'sweep', 'hit')]
        r = await fight('createFight', {**base, 'beats': T}); C = r.get('contacts', []); ok(r['ok'] and [(c['weaponId'], c['targetWeaponId']) for c in C] == [(WP[0], WP[1]), (WP[1], WP[0]), (WP[0], None)], 'đâm, chém, quét, đỡ: sự kiện gắn đúng đạo cụ'); L = C[:3]
        await check(L, 'nhìn ngang'); s2 = await ev(SIG)
        ok(await ev("w=>S.frames.every(f=>!f.r3||Object.values(f.r3).every(k=>!k.wp||k.wp.id!==w[0]&&k.wp.id!==w[1]||f.pp[k.wp.id].tgh))", WP), 'mọi hình trong đoạn đều đang cầm')
        await pg.screenshot(path='vu_khi_3d.png'); await ev("undo()"); ok(await ev(SIG) == s1, '1 bước hoàn tác'); await ev("redo()"); ok(await ev(SIG) == s2, 'làm lại y hệt')
        # máy quay ở các góc khác: người, tay và vũ khí tính lại, vẫn chạm đúng chỗ
        F = await ev("S.frames.findIndex(f=>f.id==='%s')+1" % WP[2]); fid = await ev("i=>S.frames[i].id", F)
        for deg in (45, 90, 135, 180, 225, 270, 315):
            q = await ev("async([a,d])=>JSON.parse(JSON.stringify(await FrameStudioCamera3D.setKeys([{frameId:a,camera:{fit:{angle:d}},ease:'linear'}])))", [fid, deg]); ok(q['ok'], f'đặt máy {deg}°'); await check(L, f'máy {deg}°')
            if deg in (90, 270):   # nhìn từ sau lưng một người
                q = await ev("""([i,w])=>{const f=S.frames[i], P=ppPoseFor0(f), o=fgWpOrder(stgOrder([...S.pp.parts].sort((a,b)=>a.z-b.z),ppMats(P)),P).map(p=>ppCharOf(p)||p.id), by=w=>{const h=ppPart(P[w].tgh.id); return ppCharOf(h)||h.id;}; return w.map(w=>[P[w].tgh.z,o.indexOf(w)<o.indexOf(by(w))]);}""", [L[0]['frameIndex'], WP[:2]]); back = 0 if deg == 270 else 1; ok(q[back] == [-1, True] and q[1 - back] == [1, False], f'máy {deg}°: người quay lưng thì vũ khí ở sau lưng họ, người kia thì ở trước {q}')
        # lưu và mở lại; người dùng buông vũ khí thì dựng lại góc máy không nhặt lên
        R3 = "()=>JSON.stringify(S.frames.map(f=>[f.id,f.r3]))"; k0 = await ev(R3); await ev("async()=>{histFlush(); await saveProject();}"); await pg.wait_for_function("!saving&&!saveAgain", timeout=30000); await pg.reload(); await pg.wait_for_timeout(1200)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_function("S.frames.length>100", timeout=15000); ok(await ev(R3) == k0, 'lưu, mở lại: dữ liệu y hệt'); await check(L, 'máy 315° sau khi mở lại')
        i = L[2]['frameIndex'] + 12; await ev("async([i,w])=>{await selectFrame(i); await prDrop(w,false);}", [i, WP[0]]); q = await ev("async([a,i,w])=>{await FrameStudioCamera3D.setKeys([{frameId:a,camera:{fit:{angle:0}},ease:'linear'}]); return [!!kcHolder(S.frames[i-1],w),!!kcHolder(S.frames[i+1],w)];}", [fid, i, WP[0]]); ok(q == [True, False], 'buông vũ khí giữa đoạn: đổi góc máy vẫn buông')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
