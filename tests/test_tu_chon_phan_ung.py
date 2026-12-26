import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, json, subprocess
from playwright.async_api import async_playwright
sys.path.insert(0, HERE); import ba_vai_png as V
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9710'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🥢 Tự chọn phản ứng (hit-choice.js, hit-choice-ui.js). Ba nhân vật PNG nhiều mảnh: lão ngồi yên, Hắc Phong bật ngược, Tiểu Bạch rụt đầu. Mốc đặt tay dù
# hai hình không chạm; mức, hướng, chỗ dừng, giữ, hồi thế đổi được; dáng sửa tay còn nguyên; tiếng, rung, bụi, lá đi theo mốc, không nhân đôi; tắt tiếng thép.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + str(m), flush=True)
    if not c: raise SystemExit(1)
MAN = "id=>{const ids=lyrParts(id).map(p=>p.id); return S.frames.map(f=>{const M=ppMats(ppPoseFor0(f)); return JSON.stringify([ids.map(p=>M[p].map(v=>Math.round(v*100)/100)),(ppPoseFor0(f)[id]||{}).h||0]);});}"
AT = "([id,t])=>{const T=frameStartTimes(); let i=0; while(i<S.frames.length-1&&T[i+1]<=t+1e-6)i++; const P=ppPoseAt(i,t-T[i],false), l=ppLipAt(i,t-T[i],false), m=l&&l.mv&&l.mv[id]||{x:0,y:0}, M=ppMats(P); return lyrParts(id).map(p=>{const v=M[p.id]; return [p.role||p.name,Math.round(mApply(v,p.px,p.py).x+m.x),Math.round(mApply(v,p.px,p.py).y+m.y),Math.round(Math.atan2(v[1],v[0])*180/Math.PI)];});}"
SFX = "()=>{const T=frameStartTimes(); return ((S.audio&&S.audio.sfx)||[]).map(c=>[c.id,c.kind,Math.round(clipStart(c,'sfx',T)*1000)/1000]);}"
ALL = "()=>JSON.stringify(S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.ppE,f.nh,f.lip,f.shake||0]))+JSON.stringify((S.audio&&S.audio.sfx)||[])"
RX = "b=>{const q=rxFind(b); return q&&{...q.m.rx,base:0,mv:0,i:q.i};}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, has_touch=True); pg = await ctx.new_page(); pg.set_default_timeout(15000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        ev = pg.evaluate; idle = lambda: pg.wait_for_function("GND&&!GND.busy", timeout=60000)
        async def tap(s): await pg.locator(s).first.scroll_into_view_if_needed(); await pg.locator(s).first.click(); await pg.wait_for_timeout(60); await idle()
        async def fill(s, v): await pg.locator(s).first.scroll_into_view_if_needed(); await pg.fill(s, v); await pg.locator(s).first.press('Tab'); await pg.wait_for_timeout(60); await idle()
        async def pick(s, v): await pg.locator(s).first.scroll_into_view_if_needed(); await pg.select_option(s, v); await pg.wait_for_timeout(60); await idle()
        async def opened(b_): await ev("b=>{window._d=gnDialog(b);}", b_); await pg.wait_for_selector('#gnBody h4'); await pg.wait_for_timeout(250); await idle()
        async def closed(): await pg.click('.rjDlg > .btns .btn'); await pg.wait_for_function("GND===null")
        await pg.goto('http://localhost:9710/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'Mot ngon tay thu')"); await pg.wait_for_function("W===1280&&H===720"); ids = await V.load(pg, V.make(os.path.join(OUT, 'ba_vai'))); sw = await ev(V.STAGE, ids); C = await ev("ids=>Object.fromEntries(Object.entries(ids).map(([k,v])=>[k,kbWho(v)]))", ids)
        lao, bach, hac = ids['lao'], ids['bach'], ids['hac']; ok(await ev("ids=>Object.values(ids).map(i=>lyrParts(i).length)", ids) == [10, 6, 7], 'ba nhân vật PNG nhiều mảnh: 10, 6 và 7 mảnh')
        still0 = await ev(MAN, lao); plain = await ev(ALL)
        # --- đặt mốc bằng tay dù hai hình không chạm, trong bảng ---
        await ev("selectFrame(5)"); await ev("([a,b])=>{window._d=gnDialog();}", [C['lao'], C['hac']]); await pg.wait_for_selector('#gnAdd'); await idle(); await pick('#gnA', C['lao']); await pick('#gnB', C['hac'])
        ok(await ev("([a,b])=>{const box=r=>{const B=ppBoxOf(S.frames[0],r); return mApply(B.M,(B.x0+B.x1)/2,0).x;}; return Math.abs(box(a)-box(b))>120;}", [lao, hac]), 'hai người đứng cách nhau')
        await tap('#gnAdd'); await pg.wait_for_selector('[data-rxk]'); ok(await ev("[...document.querySelectorAll('[data-rxk]')].map(b=>b.textContent)") == ['Bật ngược', 'Loạng choạng', 'Giật mình', 'Rụt đầu', 'Giữ yên'], 'mốc đặt tay có 5 kiểu phản ứng tự chọn'); K = await ev("GND.sel"); u0 = await ev("undoStack.length"); before = await ev(ALL)
        await tap('[data-rxk=knock]'); r = await ev(RX, K); ok(r['k'] == 'knock' and r['lv'] == 1 and await ev("undoStack.length") == u0 + 1, 'Bật ngược: 1 bước hoàn tác')
        t = await ev("b=>rxTimes(rxFind(b))", K); a, z = await ev(AT, [hac, t['t'] - .02]), await ev(AT, [hac, t['stop'] + .05]); ok(a[6][0] and z[0][1] < a[0][1] - 90 and any(abs(q[3] - w[3]) > 15 for q, w in zip(a, z)), f"Hắc Phong văng ra xa lão: x {a[0][1]} → {z[0][1]}, thân và tay chân đổi dáng")
        w = await ev("b=>{const q=rxFind(b); return rxWhere(rxIdx(q.m.rx.st.stop.f),q.m.c,q.m.rx.rid);}", K); ok(w['x'] - w['w'] / 2 >= 0, 'quãng tự động không đẩy người ra khỏi khung')
        lao_ok = lambda L: set(L) == set(still0); ok(lao_ok(await ev(MAN, lao)), 'lão (người ra đòn) không đổi một điểm nào')
        await tap('#gnUndo'); ok(await ev(ALL) == before, 'Hoàn tác trả đúng phim trước đó, cả frame lẫn tiếng'); await tap('[data-rxk=knock]')
        # --- mức, hướng, quãng, bay, giữ, hồi thế ---
        async def where(): t = await ev("b=>rxTimes(rxFind(b))", K); q = (await ev(AT, [hac, t['stop'] + .02]))[0]; return q[1], q[2], t
        x1 = (await where())[0]; await tap('[data-rxl="0.6"]'); x0 = (await where())[0]; ok(x0 > x1 + 15, f'mức Nhẹ văng gần hơn mức Vừa ({x0} so với {x1})')
        await tap('[data-rxl="1.6"]'); await tap('[data-rxd="0"]'); x2 = (await where())[0]; ok(x2 > a[0][1] + 90, f'hướng → : văng sang phải (x {x2})'); await tap('[data-rxd="null"]')
        await fill('#rxN_dist', '20%'); r = await ev(RX, K); s = await ev("b=>{const m=rxFind(b).m.rx; const f=S.frames[rxIdx(m.st.stop.f)]; return f.lip.mv[m.rid].x;}", K); ok(abs(r['dist'] - .2) < 1e-6 and abs(s + 256) < 1, f'quãng văng 20% khung = {s} px')
        await fill('#rxN_fly', '0,8'); await pick('#rxEnd', 'home'); await fill('#rxN_hold', '0,4'); await fill('#rxN_rec', '0,6'); _, _, t = await where(); T = t['t']; ok(abs(t['stop'] - T - .8) < .05 and abs(t['end'] - T - 1.8) < .06, f"bay 0,8 s, giữ 0,4 s, hồi thế 0,6 s: dừng +{t['stop'] - T:.2f}, xong +{t['end'] - T:.2f}")
        h1, h2, h3 = [await ev(AT, [hac, T + d]) for d in (.82, 1.17, 1.82)]; ok(all(abs(p_[1] - q_[1]) <= 2 and abs(p_[3] - q_[3]) <= 2 for p_, q_ in zip(h1, h2)) and all(abs(p_[1] - q_[1]) <= 2 for p_, q_ in zip(a, h3)), 'trong lúc giữ thì đứng yên, hồi thế xong về đúng chỗ và dáng cũ')
        # --- dáng: sửa tay một dáng rồi đổi thông số khác, dáng đó còn nguyên ---
        await ev("document.querySelector('#rxPoses').open=true"); await tap('[data-rxgo=stop]'); ok(await ev("b=>S.cur===rxIdx(rxFind(b).m.rx.st.stop.f)", K), 'Xem: tua tới đúng dáng')
        await pg.locator('[data-rxed=stop]').click(); await pg.wait_for_function("GND===null"); await pg.wait_for_timeout(250); ok(await ev("b=>S.tool==='puppet'&&ppSel===rxFind(b).m.rx.rid&&S.cur===rxIdx(rxFind(b).m.rx.st.stop.f)", K), 'Sửa tay: ra khung vẽ, đúng người, đúng hình')
        await ev("id=>{ppSel=lyrParts(id).find(p=>p.role==='head').id; ppEdit(q=>{q.r=(q.r||0)+40;}); histFlush();}", hac)
        hd = await ev("([id,b])=>{const h=lyrParts(id).find(p=>p.role==='head'); return S.frames[rxIdx(rxFind(b).m.rx.st.stop.f)].pp[h.id].r;}", [hac, K])
        await opened(None); ok(await ev("b=>GND.sel===b", K) and await ev("document.querySelector('[data-rxst=stop]').textContent.includes('đã sửa tay')"), 'mở lại bảng: về đúng cặp, ghi “đã sửa tay”')
        await tap('[data-rxl="1"]'); await fill('#rxN_hold', '0,5'); hd2 = await ev("([id,b])=>{const h=lyrParts(id).find(p=>p.role==='head'); return S.frames[rxIdx(rxFind(b).m.rx.st.stop.f)].pp[h.id].r;}", [hac, K]); ok(abs(hd - hd2) < 1e-6, 'đổi mức và thời gian giữ: dáng sửa tay còn nguyên')
        await tap('[data-rxun=stop]'); hd3 = await ev("([id,b])=>{const h=lyrParts(id).find(p=>p.role==='head'); return S.frames[rxIdx(rxFind(b).m.rx.st.stop.f)].pp[h.id].r||0;}", [hac, K]); ok(abs(hd3 - hd) > 20, 'Bỏ sửa tay: về dáng có sẵn')
        v = await ev("pbList().find(p=>true).id"); await pick('[data-rxsrc=stop]', v); ok((await ev(RX, K))['src']['stop'] == v, 'chọn được dáng của Thư viện tư thế cho một chặng'); await pick('[data-rxsrc=stop]', '')
        # --- chỉ chỗ dừng trên hình ---
        await tap('#rxPick'); await pg.wait_for_timeout(150); await pg.locator('#gnCv').scroll_into_view_if_needed(); bx = await pg.locator('#gnCv').bounding_box(); await pg.mouse.click(bx['x'] + bx['width'] * .2, bx['y'] + bx['height'] * .75); await pg.wait_for_timeout(100); await idle(); r = await ev(RX, K); c = await ev("([id,b])=>rxCentre({...S.frames[rxIdx(rxFind(b).m.rx.st.stop.f)]},id)", [hac, K]); ok(abs(r['to']['x'] - 256) < 6 and abs(r['to']['y'] - 540) < 6 and abs(c['x'] - 256) < 8 and abs(c['y'] - 540) < 8, f"chạm lên hình: người dừng đúng chỗ đó ({c['x']:.0f}, {c['y']:.0f})")
        # --- lớp tiếng / rung / bụi / lá: độ trễ riêng, tắt được ---
        await pick('#rxEnd', 'stay'); await tap('[data-rxf=leaf]'); await fill('[data-rxfd=leaf]', '0,3'); await fill('[data-rxfd=dust]', '0,1'); await fill('[data-rxfd=snd]', '0,05'); await fill('[data-rxfd=shake]', '0,02')
        L = await ev("b=>{const T=frameStartTimes(), w=rxTimes(rxFind(b)); return {w, fx:rxFxList(T,['shake','dust','leaf']).map(o=>[o.k,Math.round((o.t-w.stop)*1000)/1000])};}", K); s = await ev(SFX); ok(dict(map(tuple, L['fx'])) == {'shake': .02, 'dust': .1, 'leaf': .3} and [q[1] for q in s] == ['bonk', 'kxland'] and abs(s[0][2] - L['w']['t'] - .05) < .003 and abs(s[1][2] - L['w']['stop']) < .003, f"mỗi lớp trễ riêng: {L['fx']}, tiếng {s}")
        N = "([b,d])=>{const T=frameStartTimes(), t=rxTimes(rxFind(b)).stop+d; let i=0; while(i<S.frames.length-1&&T[i+1]<=t)i++; const c=makeCanvas(W,H); return [rxDraw(c.getContext('2d'),i,t-T[i]), rxShake(t,T)];}"
        q = [await ev(N, [K, d]) for d in (-.05, .06, .25)]; ok(q[0] == [0, 0] and q[1][0] == 0 and q[1][1] > 0 and q[2][0] > 5, f'trước va đập không rung, không bụi; sau đó mới có: {q}'); ok(await ev(N, [K, .25]) == q[2], 'tua lại đúng chỗ: cùng số hạt, cùng mức rung')
        n0 = len(s); await tap('[data-rxf=thud]'); s = await ev(SFX); ok(len(s) == n0 - 1 and s[0][1] == 'bonk', 'tắt Tiếng va đập: chỉ tiếng đó mất'); await tap('[data-rxf=thud]')
        # --- dời cả cặp / dời riêng mốc: mọi lớp đi theo ---
        async def rel(): return await ev("b=>{const T=frameStartTimes(), w=rxTimes(rxFind(b)); return [w.t,(S.audio.sfx||[]).map(c=>[c.kind,Math.round((clipStart(c,'sfx',T)-w.t)*100)/100]),rxFxList(T,['shake','dust','leaf']).map(o=>[o.k,Math.round((o.t-w.stop)*100)/100])];}", K)
        r0 = await rel(); await pg.fill('#gnT', f"{r0[0] + .5:.2f}"); await tap('#gnSet'); r1 = await rel(); ok(abs(r1[0] - r0[0] - .5) < .03 and r1[1:] == r0[1:], f'dời cặp +0,5 s: tiếng, rung, bụi, lá giữ đúng độ trễ {r1[1]}')
        d0 = await ev("S.frames.map(f=>f.dur).reduce((a,b)=>a+b)"); await tap('[data-rxm="-1"]'); r2 = await rel(); ok(-.07 < r2[0] - r1[0] < -.01 and len(r2[1]) == len(r1[1]) and all(abs(p_[1] - q_[1]) <= .03 for p_, q_ in zip(r1[1], r2[1])) and abs(await ev("S.frames.map(f=>f.dur).reduce((a,b)=>a+b)") - d0) < 1, 'Sớm 0,04 s: phản ứng và tiếng dời theo, phim không dài ngắn đi')
        # --- phát, tua lại, phát lại: mỗi tiếng lên lịch đúng 1 lần ---
        cnt = await ev("""async()=>{const out=[]; for(let k=0;k<3;k++){const T=frameStartTimes(), tot=T[S.frames.length], C=new OfflineAudioContext(1,Math.ceil(44100*(tot+1)),44100); let n=0; const o=C.createBufferSource.bind(C); C.createBufferSource=()=>{const s=o(), st=s.start.bind(s); s.start=(...a)=>{n++; return st(...a);}; return s;}; await scheduleAudio(C,C.destination,0,tot); out.push(n);} return [out,S.audio.sfx.length];}"""); ok(len(set(cnt[0])) == 1 and cnt[0][0] == cnt[1] == 2, f'phát 3 lần: {cnt[0]} tiếng mỗi lần, đúng số đoạn')
        await tap('#gnPlay'); await pg.wait_for_timeout(300); await tap('#gnPlay'); ok(len(await ev(SFX)) == 2, 'phát thử không sinh thêm tiếng')
        await pg.screenshot(path='tu_chon_phan_ung.png'); await closed()
        # --- lão giữ yên, Tiểu Bạch rụt đầu ---
        await ev("selectFrame(2)"); K1, K2 = await ev("async([h,l,b])=>{await selectFrame(2); return [await gnAdd(2,h,l,'block'),await gnAdd(2,h,b,'dodge')];}", [C['hac'], C['lao'], C['bach']]); b0 = await ev(MAN, bach); z0 = await ev("S.pp.parts.slice().sort((a,b)=>a.z-b.z).map(p=>p.id)")
        await opened(K1)
        R = await ev("async([h,l,b,k1,k2])=>{const P=(a,b,k)=>gnPairs(a,b).find(q=>q.b===k); return [await rxSet(P(h,l,k1),{k:'still',hold:1.2}), await rxSet(P(h,b,k2),{k:'duck'})];}", [C['hac'], C['lao'], C['bach'], K1, K2]); ok(all(q.get('ok') for q in R), f'Giữ yên + Rụt đầu {R}'); await closed()
        ok(lao_ok(await ev(MAN, lao)), 'lão vẫn ngồi yên, không mảnh nào xê dịch')
        t = await ev("b=>rxTimes(rxFind(b))", K2); p0, p1, p2 = [await ev(AT, [bach, q]) for q in (t['t'] - .4, t['t'] + .2, t['end'] + .1)]; dif = [q[0] for q, w in zip(p0, p1) if q[1:] != w[1:]]; hy = [next(q[2] for q in L_ if q[0] == 'head') for L_ in (p0, p1)]; ok(dif == ['head'] and hy[1] > hy[0] + 10 and p2 == p0, f'Tiểu Bạch chỉ rụt đầu ({hy[1] - hy[0]} px), rồi trở lại, thân và tay chân đứng yên')
        ok(await ev("S.pp.parts.slice().sort((a,b)=>a.z-b.z).map(p=>p.id)") == z0, 'thứ tự lớp trước sau giữ nguyên')
        # --- lấy dáng từ frame khác; hai phản ứng chồng nhau của cùng một người; gỡ mốc ---
        r = await ev("""async([l,h,k,id])=>{const P=()=>gnPairs(l,h).find(q=>q.b===k), arm=lyrParts(id).find(p=>p.role==='armR').id, R=await rxGrab(P(),'stop',0), q=S.frames[rxIdx(rxFind(k).m.rx.st.stop.f)].pp[arm].r, w=S.frames[0].pp[arm].r; await undo(); return [R.ok,Math.abs(q-w)<1e-6];}""", [C['lao'], C['hac'], K, hac]); ok(r == [1, True], 'Lấy dáng từ frame 1 cho chặng Lúc dừng')
        q0 = await ev(ALL); r = await ev("""async([l,h,k,A])=>{const all=eval('('+A+')'), i=rxFind(k).i+3, b=await gnAdd(i,l,h,'hit'), a1=all(), P=x=>gnPairs(l,h).find(q=>q.b===x); const R1=await rxSet(P(b),{k:'flinch'}), R2=await rxSet(P(k),{lv:.6}), n=rxAll(h).length; await undo(); const R3=await nhRemove(nhOf(S.frames[i]).filter(m=>m.b===b).map(m=>m.id)); histFlush(); return [R1.why||1,R2.why||1,n,rxAll(h).length,!!rxFind(b)];}""", [C['lao'], C['hac'], K, ALL]); ok(r == [1, 1, 2, 1, False], f'thêm Giật mình ngay trong lúc bay rồi đổi mức cú bay: cả hai còn; gỡ mốc thì phản ứng đi theo {r}')
        f0, f1 = await ev(MAN, hac), await ev("([id,b])=>{const m=rxFind(b).m.rx; return S.frames[rxIdx(m.st.stop.f)].pp[id].r;}", [hac, K]); ok(len(set(f0)) > 5 and -60 < f1 < -10, 'cú bay vẫn nguyên sau khi gỡ mốc kia ' + str([len(set(f0)), f1]))
        # --- ngón tay giữ kiếm: không có tiếng thép dù có lưỡi khác nằm đúng chỗ đó ---
        E = "()=>kbHits(kbScan()).map(e=>Math.round(e.t*100)/100)"; await ev("()=>{S.cur=0; window._p=prAdd('sword').then(q=>{window._sw=q.id;});}"); await pg.wait_for_selector('.ov .btns .btn'); await pg.click('.ov:last-child .btns .btn.primary'); await pg.wait_for_function("window._sw")
        # Tiểu Bạch cầm thanh kiếm thứ hai, dựng đứng đúng chỗ kiếm Hắc Phong bổ xuống
        await ev("""([a,l,k])=>{const s=ppPart(_sw), hid=lyrParts(l).find(p=>p.role==='armR').id, h=S.frames[rxFind(k).i], A=kcShaft(ppPart(a)), Z=kcShaft(s), m=ppMats(ppPoseFor0(h))[a], u=mApply(m,(A.g.x+A.b.x)/2,(A.g.y+A.b.y)/2), v={x:(Z.g.x+Z.b.x)/2,y:(Z.g.y+Z.b.y)/2};
          for(const f of S.frames){const q=ppQ(f,_sw); for(const z in q) delete q[z]; q.tgh={id:hid,rel:mMul(mInv(ppMats(ppPoseFor0(f))[hid]),mT(u.x-v.x,u.y-v.y))}; ppLayerSetKey(f,_sw,true); f.ver++;} histFlush();}""", [sw, bach, K1])
        async def bare(v): return await ev("async([h,l,k,v])=>{const R=await rxSet(gnPairs(h,l).find(q=>q.b===k),{bare:v}); return R;}", [C['hac'], C['lao'], K1, v])
        await bare(False); e0 = await ev(E); await bare(True); e1 = await ev(E); w = await ev("rxMutes()"); ok(len(e0) >= 1 and len(e1) < len(e0) and not any(m['a'] <= q <= m['b'] for q in e1 for m in w), f'có 2 lưỡi chạm nhau {e0}, tắt tiếng thép: {e1}')
        await ev("kbSync&&kbSync()"); T1 = await ev("b=>rxTimes(rxFind(b))", K1); ok(not any(q[1] == 'kxclang' and T1['t'] - .15 <= q[2] <= T1['t'] + 1.2 for q in await ev(SFX)), 'đặt tiếng kiếm tự động: không có tiếng thép trong lúc ngón tay giữ kiếm')
        # --- lưu, mở lại, màn dọc, bỏ phản ứng ---
        full = await ev(ALL); await ev("async()=>{histFlush(); await saveProject();}"); await pg.wait_for_function("!saving&&!saveAgain", timeout=30000); await pg.reload(); await pg.wait_for_function("typeof rxFind==='function'&&S.pp&&S.pp.parts.length>4", timeout=20000); await pg.wait_for_timeout(500)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        ok(json.loads('[' + (await ev(ALL)).replace('][', '],[') + ']') == json.loads('[' + full.replace('][', '],[') + ']'), 'lưu rồi mở lại: y nguyên')
        SIG = "()=>JSON.stringify(rxAll().map(q=>[q.i,q.m.rx.k,q.m.rx.lv,q.m.rx.to,q.m.rx.fx,rxTimes(q)]))"; s0 = await ev(SIG); await ev("()=>{const m=makeZip; window.__d=null; makeZip=f=>{makeZip=m; return window.__d=m(f);}; exportZip();}"); await pg.wait_for_function("!!window.__d", timeout=20000); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await ev("async()=>{await importZip(new File([window.__d],'a.zip'));}"); await pg.wait_for_timeout(1000); ok(await ev(SIG) == s0, 'ZIP ra rồi vào: y nguyên')
        await pg.set_viewport_size({'width': 800, 'height': 1280}); await opened(K); small = await ev("[...document.querySelectorAll('#gnBody button,#gnBody select,#gnBody .rjIn')].filter(e=>e.offsetParent).map(e=>[e.textContent.slice(0,20),Math.round(e.getBoundingClientRect().height),Math.round(e.getBoundingClientRect().width)]).filter(q=>q[1]<42||q[2]<42)"); over = await ev("(()=>{const b=document.querySelector('#gnBody').getBoundingClientRect(); return [...document.querySelectorAll('#gnBody *')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>b.right+2&&!['OPTION'].includes(e.tagName)).map(e=>e.className||e.id);})()"); ok(not small and not over, f'màn dọc: nút đủ to, không lòi {small} {over}'); await pg.screenshot(path='tu_chon_phan_ung_doc.png')
        await tap('#rxOffBtn'); s = await ev(SFX); ok(not await ev(RX, K) and 'kxland' not in [q[1] for q in s], 'Bỏ phản ứng tự chọn: tiếng của nó đi theo'); g = await ev(MAN, hac); ok(await ev("([h])=>S.frames.every(f=>!(f.lip&&f.lip.mv&&f.lip.mv[h]))", [hac]), 'Hắc Phong về đúng chỗ cũ'); await closed()
        print('ERR', errs); ok(not errs, 'không lỗi trang'); await b.close()
asyncio.run(main())
print('ERR []')
