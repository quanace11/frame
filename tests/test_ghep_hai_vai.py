import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, json, re, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9846'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🥢 Ghép hai vai theo nhịp (beat-pair.js, beat-pair-ui.js). Ca thử: vai xanh đâm trúng lúc 3,15 giây trong một dự án riêng. Hai hàng nhãn, chạm một cặp =
# tua tới lúc chạm; đổi phản ứng của vai đỏ mà từng mảnh của vai xanh giữ y nguyên; kéo cả cặp thì tiếng + tia lửa đi cùng; khoá thì nêu 2 mốc; màn dọc.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
WPN = open(os.path.join(HERE, 'test_vu_khi_3d.py'), encoding='utf-8').read(); READY = re.search(r'READY = """(.*?)"""', WPN, re.S).group(1); HOLD = re.search(r'WP = await ev\("""(.*?)"""', WPN, re.S).group(1)   # cùng 2 người, cùng cách cầm vũ khí với test_vu_khi_3d
BLADE = re.search(r'SETUP = """(.*?)"""', open(os.path.join(HERE, 'test_kiem_va_cham.py'), encoding='utf-8').read(), re.S).group(1)
# mọi thứ của 1 người ở mọi frame: mảnh (ma trận vẽ ra + tư thế), khoá 3D trừ nhãn sự kiện, frame, thời lượng
MAN = """g=>JSON.stringify(S.frames.map(f=>{const G=vwAll().find(q=>q[0].vw.g===g), r=vwShown(f,G), M=ppMats(ppPoseFor0(f)), k=f.r3&&f.r3[g]; return [f.id,f.dur,r&&r.id,G.flatMap(q=>lyrParts(q.id)).map(p=>f.pp[p.id]||0),r&&lyrParts(r.id).map(p=>M[p.id].map(v=>Math.round(v*1e4))),k&&{...k,ev:0,sg:0}];}))"""
ALL = "()=>JSON.stringify(S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.r3,f.nh,f.lip,f.shake||0,!!f.flash]))"
SFX = "()=>{const T=frameStartTimes(); return ((S.audio&&S.audio.sfx)||[]).map(c=>[c.id,c.kind,Math.round(clipStart(c,'sfx',T)*1000)/1000,!!(c.kb&&kbLive(c,T))]);}"
# hình trong bảng: phần bề ngang / bề cao có hình (khác màu nền ở góc), điểm tối nhất, số điểm hình thật trên 1 px màn hình
PIC = "()=>{const c=document.querySelector('#gnCv'), w=c.width, h=c.height, d=c.getContext('2d').getImageData(0,0,w,h).data; let a=w,b=h,e=0,g=0,m=255; for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=d[(y*w+x)*4]+d[(y*w+x)*4+1]+d[(y*w+x)*4+2]; if(v<600){a=Math.min(a,x);e=Math.max(e,x);b=Math.min(b,y);g=Math.max(g,y);} m=Math.min(m,v/3);} return {w:(e-a)/w,h:(g-b)/h,edge:Math.min(a,b,w-1-e,h-1-g),dark:m,dpr:w/c.clientWidth};}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=2, has_touch=True); pg = await ctx.new_page(); pg.set_default_timeout(12000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        idle = lambda: pg.wait_for_function("GND&&!GND.busy&&GND.pairs.length>0", timeout=60000)
        async def tap(s): await pg.locator(s).first.scroll_into_view_if_needed(); await pg.tap(s); await pg.wait_for_timeout(120); await idle()
        await pg.goto('http://localhost:9846/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'Ghep hai vai')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 330); await pg.wait_for_timeout(450); await ev("histFlush()"); WP = await ev(HOLD, [A, B])
        r = await ev("async([a,b,f])=>{const q=(by,atk,re)=>fgClean({by,atk,re}), r=await fgApply(gnGroup(a),gnGroup(b),[q('a','thrust','block'),q('b','slash','block'),q('a','slash','block')],{at:S.frames.findIndex(x=>x.id===f),fps:24,fx:true}); histFlush(); return r.contacts.map(c=>c.i);}", [A, B, WP[2]]); ok(len(r) == 3, f'trận thử 3 lượt, chạm ở frame {r}')
        # --- mở bảng: 2 hàng, nhãn, chọn cặp = tua tới ---
        await ev("()=>{window._d=menuRun('beatpair');}"); await pg.wait_for_selector('.gnTag'); q = await ev("[...document.querySelectorAll('.gnRow')].map(r=>[...r.querySelectorAll('.gnTag')].map(t=>t.textContent))"); ok(q == [['Tấn công', 'Đỡ', 'Tấn công'], ['Đỡ', 'Tấn công', 'Đỡ']], f'hai hàng song song: {q}')
        q = await ev("[...document.querySelectorAll('.gnR0 .gnTag')].map((t,n)=>Math.abs(t.getBoundingClientRect().x+t.offsetWidth/2-document.querySelectorAll('.gnR1 .gnTag')[n].getBoundingClientRect().x-document.querySelectorAll('.gnR1 .gnTag')[n].offsetWidth/2))"); ok(max(q) < 1, 'hai thẻ của một cặp thẳng hàng')
        for n in (2, 1, 1): await tap(f'.gnR0 .gnTag >> nth={n}'); ok(await ev("[S.cur,GND.pairs.indexOf(gnSel())]") == [r[n], n], f'chạm cặp {n + 1}: tua thẳng tới frame {r[n] + 1}')
        await tap('#gnNext'); ok(await ev("S.cur") == r[2], 'Cặp sau ▶'); await tap('#gnPrev'); await tap('#gnPrev'); ok(await ev("S.cur") == r[0], '◀ Cặp trước')
        # --- đặt đòn đâm của vai xanh vào đúng 3,15 giây ---
        a0 = await ev("g=>JSON.stringify(S.frames.map(f=>[f.pp,f.r3&&f.r3[g]&&{...f.r3[g]}]))", A); s0 = await ev(SFX); t0 = await ev("gnSel().t"); undo0 = await ev("undoStack.length"); await pg.fill('#gnT', '3,15'); await tap('#gnSet'); t1 = await ev("gnSel().t"); ok(abs(t1 - 3.15) < 1e-3, f'đòn đâm chạm lúc {t1:.3f} s (trước đó {t0:.3f} s)')
        ok(await ev("undoStack.length") == undo0 + 1 and await ev("g=>JSON.stringify(S.frames.map(f=>[f.pp,f.r3&&f.r3[g]&&{...f.r3[g]}]))", A) == a0, 'dời = 1 bước hoàn tác, không tư thế nào đổi')
        s1 = await ev(SFX); k = {c[0]: c for c in s1}; at = [c for c in s0 if abs(c[2] - t0) < 0.12]; ok(len(at) >= 1 and all(abs(k[c[0]][2] - c[2] - (t1 - t0)) < 0.06 and k[c[0]][3] == c[3] for c in at) and any(c[1] == 'kxclang' and c[3] for c in [k[c[0]] for c in at]), f'{len(at)} tiếng + tia lửa ở nhịp này dời theo, hai lưỡi vẫn chạm: {[k[c[0]][1:] for c in at]}')
        # --- đổi phản ứng của vai đỏ ---
        blue = await ev(MAN, A); red = await ev(MAN, B); full = await ev(ALL); i = await ev("S.cur"); red_seen = {red}
        for re_, name, kind in (('dodge', 'Né', 'whoosh'), ('hit', 'Trúng đòn', 'punch'), ('miss', 'Ngoài tầm', 'whoosh'), ('block', 'Đỡ', None)):
            await tap(f'[data-gnre="{re_}"]'); w = await ev("GND.warn"); m = await ev("()=>{const m=fgMeasure(); return [m.sole.max,m.contact.max,m.errors.length];}"); now = await ev(MAN, B); snd = [c for c in await ev(SFX) if abs(c[2] - t1) < 0.05]
            ok(await ev("gnSel().re") == re_ and await ev("document.querySelectorAll('.gnR1 .gnTag')[0].textContent") == name and abs(await ev("gnSel().t") - 3.15) < 1e-3, f'vai đỏ: {name}, vẫn ở 3,15 giây {w}')
            ok(await ev(MAN, A) == blue, '  vai xanh giữ y nguyên từng mảnh ở mọi frame'); ok(now not in red_seen, '  vai đỏ đổi dáng thật'); red_seen.add(now); ok(m[0] <= 2 and m[1] <= 5 and not m[2], f'  đế khoá {m[0]:.2f} px, chạm {m[1]:.2f} px')
            ok(any(c[1] == kind for c in snd) if kind else any(c[1] == 'kxclang' and c[3] for c in snd), f'  tiếng ở nhịp này: {[c[1] for c in snd]}'); ok(kind is None or not any(c[1] == 'kxclang' and c[3] for c in snd), '  không còn tia lửa khi hai lưỡi không đỡ nhau') if kind else None
            if re_ == 'hit':   # đúng frame chạm có chớp trắng + máy quay phóng: hình đứng yên vẫn rõ, đủ hai người, đủ vũ khí; Toàn cảnh = khung phim; dự án và hình xuất không đổi
                keep = await ev(ALL); await ev("()=>{curFrame().flash=true; curFrame().cam={z:3,x:W*.2,y:H*.2}; gnPaint(document.querySelector('.ov'));}"); await pg.wait_for_timeout(300); v = await ev(PIC); ok(v['dark'] < 60 and v['h'] > .7 and v['edge'] > 4 and abs(v['dpr'] - 2) < .02, f'  nhìn sát ở frame chớp trắng: rõ, lớn, không cắt ai {v}')
                out = await ev("()=>{const c=makeCanvas(), x=c.getContext('2d',{willReadFrequently:true}), i=S.cur, T=frameStartTimes(); drawFrameBase(x,S.frames[i],bgOf(S.frames[i]),false); const b=makeCanvas(); b.getContext('2d').drawImage(c,0,0); drawFrameFx(x,i,b,T[i],0,null,null); const d=x.getImageData(0,0,W,H).data; let m=255; for(let k=0;k<d.length;k+=4) m=Math.min(m,d[k]); return m;}"); ok(out > 200, f'  phim xuất vẫn có chớp trắng ({out})')
                await ev("()=>{curFrame().flash=false; delete curFrame().cam; curFrame().cam=null;}"); await tap('#gnFull'); z = await ev(PIC); ok(z['h'] < v['h'] * .7 and z['dark'] < 60 and await ev("[GND.box.w,GND.box.h]") == [1280, 720], f'  Toàn cảnh: thấy cả khung phim {z}'); await pg.screenshot(path='ghep_hai_vai_toan_canh.png'); await tap('#gnFull'); ok(abs((await ev(PIC))['h'] - v['h']) < .02, '  bấm lại: về nhìn sát')
                await ev("k=>{const o=JSON.parse(k)[S.cur]; curFrame().flash=o[8];}", keep); await ev("()=>gnPaint(document.querySelector('.ov'))"); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'ghep_hai_vai_{re_}.png')
        for _ in range(4): await tap('#gnUndo')
        ok(await ev(ALL) == full, 'hoàn tác trong bảng: 4 lần đổi = 4 bước, về y như cũ')
        # --- kéo cả cặp bằng ngón tay ---
        async def drag(n, dx, drop=True):
            x = await ev("n=>{const r=document.querySelectorAll('.gnR0 .gnTag')[n].getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2];}", n); await pg.mouse.move(*x); await pg.mouse.down()
            for s in range(1, 6): await pg.mouse.move(x[0] + dx * s / 5, x[1])
            t = await ev("document.querySelector('#gnAt').textContent"); await pg.mouse.up(); await pg.wait_for_timeout(120); await idle(); return t
        t = await drag(0, 60); t2 = await ev("gnSel().t"); d = 60 / await ev("GND.pps"); ok('→' in t and t2 > 3.2 and await ev("gnSel().i") == i and await ev("S.cur") == i, f'kéo thẻ: {t}, chạm mới {t2:.2f} s'); q = {c[0]: c for c in await ev(SFX)}; ok(all(abs(q[c[0]][2] - k[c[0]][2] - (t2 - t1)) < 0.06 for c in at), 'tiếng đi cùng khi kéo')
        await tap('#gnUndo'); ok(await ev(ALL) == full, 'hoàn tác kéo')
        # --- khoá: nêu đúng 2 mốc, không tự bỏ khoá ---
        await ev("async()=>{const p=GND.pairs[1], q=p.marks.find(m=>m.m.k==='hit'); await nhLock(q.m.id,true); histFlush();}"); full = await ev(ALL); await tap('.gnR0 .gnTag >> nth=2'); await pg.fill('#gnT', '1'); await tap('#gnSet'); q = await ev("[document.querySelectorAll('[data-gnq]').length,document.querySelector('#gnClash').textContent]"); ok(q[0] == 2 and 'đang khoá' in q[1] and await ev(ALL) == full, f'vướng khoá: {q[1][:150]}'); await pg.screenshot(path='ghep_hai_vai_khoa.png')
        await tap('.gnR0 .gnTag >> nth=1'); await tap('[data-gnmv="1"]'); ok(await ev("document.querySelectorAll('[data-gnq]').length") == 1 and await ev(ALL) == full, 'cặp đang khoá: không dời, nói rõ mốc'); t = await ev("gnSel().t"); await tap('#gnFree'); ok(abs(await ev("gnSel().t") - t - .05) < 2e-3 and not await ev("gnSel().lock.length"), 'Mở khoá rồi dời'); await tap('#gnUndo'); ok(await ev(ALL) == full, 'hoàn tác trả cả khoá')
        # --- phát thử, đóng, lưu, mở lại ---
        await pg.tap('#gnSlow'); await pg.wait_for_timeout(500); ok(await ev("!!GND.play"), 'phát chậm quanh cặp'); await pg.tap('#gnPlay'); ok(not await ev("!!GND.play"), 'dừng'); await tap('.gnR0 .gnTag >> nth=2'); await tap('[data-gnat="counter"]'); ok(await ev("document.querySelectorAll('.gnR0 .gnTag')[2].textContent") == 'Phản công', 'đổi nhãn Tấn công → Phản công')
        full = await ev(ALL); await pg.keyboard.press('Escape'); await pg.wait_for_function("!GND"); await ev("async()=>{histFlush(); await saveProject();}"); await pg.wait_for_function("!saving&&!saveAgain", timeout=30000)
        await pg.reload(); await pg.wait_for_timeout(1200)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_function("S.frames.length>50", timeout=15000); ok(json.loads(await ev(ALL)) == json.loads(full), 'lưu, mở lại: y hệt')
        # --- tablet dọc ---
        await pg.set_viewport_size({'width': 800, 'height': 1280}); await ev("()=>{window._d=menuRun('beatpair');}"); await pg.wait_for_selector('.gnTag'); await tap('.gnR0 .gnTag >> nth=0')
        q = await ev("()=>{const d=document.querySelector('.gnWrap'); return [d.scrollWidth<=d.clientWidth+1,[...d.querySelectorAll('button,input,select,summary')].filter(e=>e.offsetParent&&(e.offsetHeight<42)).map(e=>e.id||e.textContent+e.offsetHeight)];}"); ok(q == [True, []], f'màn dọc: không tràn ngang, nút đủ to {q}'); await tap('[data-gnre="dodge"]'); ok(await ev("gnSel().re") == 'dodge', 'màn dọc: đổi phản ứng'); await pg.screenshot(path='ghep_hai_vai_doc.png'); await pg.keyboard.press('Escape'); await pg.wait_for_function("!GND"); await pg.set_viewport_size({'width': 1280, 'height': 800})
        # --- nhân vật 1 góc: đánh bằng 🥋, ghép cặp bằng tay ---
        await ev("createProject(1280,720,'Mot goc')"); await pg.wait_for_function("S.frames.length===1")
        q = await ev("""async()=>{for(const fp of KIT_FIGHTERS) await kitAdd({...kitOpt,c:fp.c,fighter:true}); const R=bthChars().map(c=>c.group[0].id); await selectFrame(0); R.forEach((r,n)=>{ppQ(curFrame(),r).dx=(n?1:-1)*W*.1;}); curFrame().ver++; histFlush(); await fcApply({a:R[0],b:R[1],beats:[{by:'a',atk:'punch',re:'block'},{by:'b',atk:'kick',re:'dodge'}],dur:80,fx:true,lock:true}); histFlush(); return [R,FC_OUT.events.filter(e=>/hit|block|dodge/.test(e.kind)).map(e=>S.frames.findIndex(f=>f.id===e.frameId)),S.frames.length];}"""); R, C, n = q; ok(len(C) >= 2, f'trận 1 góc: {n} frame, chạm ở {C}')
        await ev("i=>selectFrame(i)", C[0]); await ev("()=>{window._d=menuRun('beatpair');}"); await pg.wait_for_selector('#gnAdd'); await pg.tap('#gnAdd'); await pg.wait_for_function("GND&&!GND.busy&&GND.pairs.length===1"); ok(await ev("[gnSel().kind,gnSel().re,gnSel().i,GND.A===gnSel().att]") == ['flat', 'block', C[0], True], 'ghép tay một cặp')
        await pg.keyboard.press('Escape'); await pg.wait_for_function("!GND"); await ev("i=>selectFrame(i)", C[1]); await ev("()=>{window._d=menuRun('beatpair');}"); await pg.wait_for_selector('#gnMan'); await ev("document.querySelector('#gnMan').open=true"); await pg.select_option('#gnBy', 'b'); await pg.select_option('#gnNew', 'dodge'); await pg.tap('#gnAdd'); await pg.wait_for_function("GND&&!GND.busy&&GND.pairs.length===2"); ok(await ev("[...document.querySelectorAll('.gnTag')].map(t=>t.textContent)") == ['Tấn công', 'Né', 'Đỡ', 'Tấn công'], 'ghép thêm lượt sau'); await tap('.gnR0 .gnTag')
        FL = "id=>JSON.stringify(S.frames.map(f=>[f.id,f.dur,lyrParts(id).map(p=>f.pp[p.id]||0)]))"; a, d = (await ev("[gnSel().att,gnSel().def]")); s0 = await ev(FL, a); d0 = await ev(FL, d); f0 = await ev(ALL); seen = {d0}
        for re_ in ('hit', 'dodge', 'miss', 'block'):
            await tap(f'[data-gnre="{re_}"]'); w = await ev("GND.warn"); x = await ev(FL, d); ok(await ev("gnSel().re") == re_ and await ev(FL, a) == s0 and x not in seen, f'1 góc → {re_}: người đánh y nguyên, người kia đổi dáng. {w}'); ok(('vẫn chạm' in w) == (re_ == 'miss') or re_ == 'dodge', '  báo khi nắm đấm vẫn nằm trên người kia'); seen.add(x); y, z = json.loads(x), json.loads(d0); ok(y[C[1]:] == z[C[1]:], '  từ lượt sau trở đi không đổi'); await pg.screenshot(path=f'ghep_hai_vai_phang_{re_}.png')
        for _ in range(4): await tap('#gnUndo')
        ok(await ev(ALL) == f0, 'hoàn tác hết'); await pg.locator('#gnDel').scroll_into_view_if_needed(); await pg.tap('#gnDel'); await pg.wait_for_function("GND&&!GND.busy&&GND.pairs.length===1"); ok(await ev("S.frames.filter(f=>f.nh).length") == 1, 'bỏ ghép 1 cặp, cặp kia còn'); await pg.keyboard.press('Escape'); await pg.wait_for_function("!GND")
        # --- kiếm vẽ tay chạm nhau trong phim: lấy cặp từ chỗ chạm thật ---
        ok(await ev("createProject(1080,1920,'Kiem cham')"), 'dự án mới: bài cũ lưu xong rồi mới chuyển'); await pg.wait_for_function("S.frames.length===1&&!(S.pp&&S.pp.parts.length)"); W, H, *_ = await ev(BLADE); u = W / 10; cx, cy = W / 2, H / 2; fl = [cx + 3 * u, cy + .3 * u, cx - u, cy + .3 * u]
        await ev("L=>T.all(L)", [[[cx - 3 * u, cy - 2 * u, cx + u, cy - 2 * u], fl]] * 3 + [[[cx - 3 * u, cy + 2 * u, cx + u, cy + 2 * u], fl]] * 3); await ev("()=>{window._d=menuRun('beatpair');}"); await pg.wait_for_selector('#gnFound'); await pg.tap('#gnFound'); await pg.wait_for_function("GND&&!GND.busy&&GND.pairs.length===1"); e = await ev("(e=>[e.kind,e.t])(kbScan().events[0])"); q = await ev("[GND.pairs[0].re,GND.pairs[0].t]"); ok(q[0] == e[0] == 'block' and abs(q[1] - e[1]) <= .09 and not await ev("!!document.querySelector('#gnFound')"), f'lấy cặp từ chỗ kiếm chạm: {q}, chạm thật {e}'); await pg.keyboard.press('Escape'); await pg.wait_for_function("!GND")
        ok(await ev("fdSearch('ghep hai vai')[0].id") == 'beatpair', '🔎 tìm thấy bảng')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
