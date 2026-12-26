import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, re, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9706'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🕊 Không chiến 3D (R8): chân khoá lúc đứng, không khoá lúc bay, bóng ở trên sàn, đường bay parabol, chạm đòn, rơi rồi gập gối, đánh hụt, đỡ, đổi người
# ra đòn, đổi chân trước, 2 người cao thấp khác nhau, máy quay xoay, sửa lại đoạn đã dựng, 1 bước hoàn tác, tua ngược, ZIP, bảng 🕊 trên màn hình.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read(); SRC = open(os.path.join(HERE, 'test_vo_thuat_r4r5.py'), encoding='utf-8').read(); READY = re.search(r'READY = """(.*?)"""', SRC, re.S).group(1); SHOE = re.search(r'SHOE = """(.*?)"""', SRC, re.S).group(1)   # SHOE = đo độc lập bằng màu giày trên ảnh
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.r3,f.lip,f.shake,f.flash]),S.pp.parts.map(p=>[p.id,p.st||null]),undoStack.length,S.cur])"
# vật lý của từng người từ keyframe: độ cao hông (px), bàn chân, bóng (chỗ đứng trên sàn)
FLY = """([g,from,to])=>{const o=[]; for(let i=from;i<=to;i++){const f=S.frames[i],k=r3KeyOf(f,g),st=stgOf(f),b=k&&vwBox(f,vwShown(f,vwAll().find(q=>q[0].vw.g===g)).id); o.push({i,X:stgInv(st,k.x,k.y).X,y:k.y,h:k.h||0,hp:k.g.hp,L:k.g.L.m,R:k.g.R.m,LH:k.g.L.H,RH:k.g.R.H,ph:k.ph.k,a:k.ph.a,bottom:b.y+b.h,kL:k.p.kneeL,kR:k.p.kneeR});} return o;}"""
HASH = "async i=>{await selectFrame(i); const f=S.frames[i],c=makeCanvas(320,180),x=c.getContext('2d'); x.scale(.25,.25); drawFrameBase(x,f,bgOf(f)); drawPuppet(x,f.pp,f.lip); let k=5381; for(const v of x.getImageData(0,0,320,180).data) k=(k*33+v)|0; return k;}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, accept_downloads=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def air(fn, *a): return await ev("async([n,a])=>JSON.parse(JSON.stringify(await FrameStudioAirFight[n](...a)))", [fn, list(a)])
        async def back(): await ev("undo()"); await pg.wait_for_timeout(30)
        def near(m, t, sole=2, touch=5):
            ok(m['ok'] and not m['errors'] and m['soleLock']['max'] <= sole and m['lockedPhases'] > 3, f"{t}: đế khoá lệch nhiều nhất {m['soleLock']['max']:.3f} px (frame {m['soleLock'].get('frame')}), {m['lockedPhases']} pha khoá")
            ok(m['contact']['max'] <= touch, f"{t}: điểm chạm lệch nhiều nhất {m['contact']['max']:.3f} px (frame {m['contact'].get('frame')}, {m['contact']['n']} frame chạm)")
        await pg.goto('http://localhost:9706/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'khong chien')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 420); await pg.wait_for_timeout(450); await ev("histFlush()")
        base = {'fighterA': A, 'fighterB': B, 'frameId': F0, 'camera': 'none'}
        # --- xem trước, dựng, hoàn tác ---
        s0 = await ev(SIG); v = await air('preview', base); q = await air('getSchema'); ok(q['ok'] and (await air('help'))['ok'], 'getSchema, help'); ok(v['ok'] and v['frames'] == 150 and v['fps'] == 30 and await ev(SIG) == s0, 'xem trước 5 giây = 150 frame, dự án không đổi gì')
        u0 = await ev("undoStack.length"); r = await air('create', base); ok(r['ok'] and len(r['addedFrameIds']) == 150 and await ev("undoStack.length") == u0 + 1, 'dựng = 1 bước hoàn tác')
        near(await air('measure'), 'máy cố định')
        for g, t in ((A, 'người A'), (B, 'người B')):
            q = await ev(SHOE, [g, 6, 155]); ok(q['n'] > 20 and q['worst'] <= 2, f"{t}: đo màu giày trên ảnh, xê dịch nhiều nhất {q['worst']} px trong {q['n']} frame khoá (frame {q['at']})")
        ok([(c['kind'], c['actorGroupId'] == A) for c in r['contacts']] == [('block', True), ('block', False), ('hit', True)], '3 lần chạm: B đỡ dưới đất, A đỡ trên không, B trúng đòn')
        # --- bay thật: không khoá chân, parabol, bóng trên sàn, chân co lệch, rơi rồi gập gối ---
        idx = await ev("()=>Object.fromEntries(S.frames.map((f,i)=>[f.id,i]))")
        for g, k in ((A, 'a'), (B, 'b')):
            t0, t1 = idx[r['launch'][k]], idx[r['land'][k]]; L = await ev(FLY, [g, 6, 155]); L = {o['i']: o for o in L}; mid = [L[i] for i in range(t0 + 2, t1 - 1)]
            ok(all(o['L'] == 'air' and o['R'] == 'air' and o['h'] > 0 for o in mid), f'{k}: {len(mid)} frame trên không, không bàn chân nào bị khoá'); up = [(i, o['LH'], o['RH']) for i, o in L.items() if (o['L'] == 'lock' and o['LH'] > .5) or (o['R'] == 'lock' and o['RH'] > .5)]; ok(not up, f'{k}: bàn chân khoá luôn nằm trên sàn {up[:3]}')
            ok(max(o['h'] for o in mid) > .35 and max(o['y'] for o in L.values()) - min(o['y'] for o in L.values()) < 1.5, f"{k}: người lên cao {max(o['h'] for o in mid):.2f} chiều cao, bóng không rời sàn (y lệch {max(o['y'] for o in L.values()) - min(o['y'] for o in L.values()):.2f} px)")
            H = [o['hp'] for o in mid]; dd = [H[i + 1] - 2 * H[i] + H[i - 1] for i in range(1, len(H) - 1)]; ok(sum(1 for d in dd if d < 1e-4) >= len(dd) - 4, f'{k}: hông rơi theo trọng lực, chỉ đổi vận tốc lúc chạm đòn')
            up = L[(t0 + t1) // 2 - 8]; ok(abs(up['kL'] - up['kR']) > 8 or abs(up['LH'] - up['RH']) > 8, f"{k}: 2 chân co lệch nhau (gối {up['kL']:.0f}° / {up['kR']:.0f}°)")
            stand, deep = L[155]['hp'], min(L[i]['hp'] for i in range(t1, 150)); ok(deep < stand - .05, f'{k}: chạm đất rồi hông hạ thêm {stand - deep:.2f} chiều cao, sau đó đứng về thế')
            ok(min(L[t1 - 1]['kL'], L[t1 - 1]['kR']) < min(L[t1 + 5]['kL'], L[t1 + 5]['kR']), f'{k}: chân duỗi đón đất rồi mới gập')
        q = await ev("([c,A,B])=>{const i=c.frameIndex,x=(j,g)=>r3KeyOf(S.frames[j],g).x, sg=Math.sign(x(i,B)-x(i,A)); let e=i; while(/contact|hold/.test(r3KeyOf(S.frames[e],A).ph.k)) e++; let s=i; while(sg*(x(s,B)-x(s-1,B))<1&&s<i+20) s++; return {rel:e,start:s,v:sg*(x(e+1,B)-x(e,B)),bk:-sg*(x(e+6,A)-x(e,A)),far:sg*(x(155,B)-x(i,B))};}", [r['contacts'][2], A, B]); ok(q['start'] <= q['rel'] + 1 and q['v'] > 0 and q['bk'] > 0 and q['far'] > 60, f"trúng đòn: B bắt đầu văng ở frame {q['start']} (rời chân {q['rel']}), văng {q['far']:.0f} px theo hướng đòn, A bật ngược lại")
        # --- tua ngược ---
        L = list(range(6, 156, 13)); a1 = [await ev(HASH, i) for i in L]; a2 = [await ev(HASH, i) for i in reversed(L)][::-1]; ok(a1 == a2, 'tua ngược ra đúng hình lúc tua xuôi')
        # --- máy quay ---
        W0 = "g=>JSON.stringify(S.frames.map(f=>{const k=r3KeyOf(f,g); return k&&k.g?[k.g.L.X,k.g.L.Z,k.g.R.X,k.g.R.Z]:0;}))"; w0 = [await ev(W0, g) for g in (A, B)]; last = r['addedFrameIds'][-1]
        for deg in (45, 90, 135, -45, -90, -135):
            q = await ev("async([a,b,d])=>JSON.parse(JSON.stringify(await FrameStudioCamera3D.setKeys([{frameId:a,camera:{fit:{angle:d}},ease:'linear'},{frameId:b,camera:{fit:{angle:d+30}},ease:'linear'}])))", [F0, last, deg]); ok(q['ok'], f'máy quay {deg}° → {deg + 30}°'); near(await air('measure'), f'máy xoay từ {deg}° (so với điểm neo chiếu lại)'); ok([await ev(W0, g) for g in (A, B)] == w0, f'{deg}°: điểm chân trong cảnh không đổi'); await back()
        # --- sửa lại đoạn đã dựng, chặn chèn vào giữa ---
        mid = r['addedFrameIds'][70]; q = await air('create', {**base, 'frameId': mid}); ok(not q['ok'] and q['error']['code'] == 'SEGMENT_HERE', 'chèn vào giữa đoạn đã dựng thì báo, không tự ghi')
        q = await air('getSegment', mid); ok(q['ok'] and q['recipe'] == v['recipe'] and len(q['frameIds']) == 150, 'đọc lại được công thức của đoạn'); ok((await ev("async id=>JSON.parse(JSON.stringify(FrameStudioFight3D.getSegment(id)))", mid))['recipe'] is None, 'API đánh nhau dưới đất không nhận nhầm đoạn này')
        n0 = await ev("S.frames.length"); del base['frameId']; r2 = await air('create', {**base, **{k: x for k, x in q['recipe'].items()}, 'replaceFrameId': mid, 'finish': 'twin', 'seconds': [.6, 1, 1, 1, 1]}); ok(r2['ok'] and await ev("S.frames.length") == n0 - 12, 'dựng lại đúng đoạn đó, ngắn hơn 12 frame'); near(await air('measure'), 'dựng lại: song chưởng'); await back(); ok(await ev("S.frames.length") == n0, 'hoàn tác 1 lần: đoạn cũ trở lại')
        # --- ZIP ---
        await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=30000)
        async with pg.expect_download() as d: await pg.click('text=Lưu file ZIP')
        zp = os.path.join(OUT, 'khong_chien.zip'); await (await d.value).save_as(zp); await pg.keyboard.press('Escape'); m0 = await air('measure'); k0 = await ev("JSON.stringify(S.frames.map(f=>f.r3))")
        await ev("async b=>{const u=Uint8Array.from(atob(b),c=>c.charCodeAt(0)); await importZip(new File([u],'k.zip',{type:'application/zip'}));}", base64.b64encode(open(zp, 'rb').read()).decode()); await pg.wait_for_function("n=>S.frames.length===n", arg=n0); await pg.wait_for_timeout(500)
        ok(await ev("JSON.stringify(S.frames.map(f=>f.r3))") == k0, 'mở lại ZIP: mọi keyframe còn nguyên'); m1 = await air('measure'); near(m1, 'sau khi mở lại ZIP'); a3 = [await ev(HASH, i) for i in L]; ok(a3 == a1, 'mở lại ZIP: hình y như trước'); q = await air('getSegment', await ev("S.frames[80].id")); ok(q['ok'] and q['recipe'] == v['recipe'], 'mở lại ZIP vẫn sửa được đoạn')
        q = await ev("()=>vwAll().map(g=>g[0].vw.g)"); A, B = q[0], q[1]; await ev("async()=>{S.frames.splice(6); await selectFrame(5); histFlush();}"); base = {'fighterA': A, 'fighterB': B, 'camera': 'none'}
        # --- các biến thể ---
        for t, o in (('B ra đòn, 2 người đổi chân trước', {'by': 'b', 'finish': 'palm', 'a': {'lead': 'R'}, 'b': {'lead': 'R'}}), ('đỡ được', {'result': 'block'}), ('nhắm đầu, thế khác', {'target': 'head', 'a': {'stance': 'horse'}, 'b': {'stance': 'bow', 'guard': 'high'}}), ('nhảy thấp, nhịp nhanh', {'height': .3, 'seconds': [.5, .6, .8, .8, .6]})):
            r = await air('create', {**base, **o}); ok(r['ok'], t); near(await air('measure'), t); await back()
        r = await air('create', {**base, 'result': 'miss'}); C = r['contacts']; ok(r['ok'] and C[-1]['kind'] == 'miss' or all(c['kind'] != 'hit' for c in C), 'đánh hụt: không có va chạm trúng'); q = await ev("g=>S.frames.some(f=>{const k=r3KeyOf(f,g); return k&&k.ph&&k.ph.k==='knock'})", B); ok(not q, 'đánh hụt: người kia không bị văng'); near(await air('measure'), 'đánh hụt'); await back()
        r = await air('create', {**base, 'camera': 'fit', 'effects': True}); q = await ev("()=>{const c=makeCanvas(160,90),x=c.getContext('2d',{willReadFrequently:true}); let t=90,n=0; for(let i=6;i<=155;i++){const f=S.frames[i]; x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,160,90); x.setTransform(.125,0,0,.125,0,0); drawPuppet(x,f.pp,f.lip); const d=x.getImageData(0,0,160,90).data,on=(u,v)=>d[(v*160+u)*4+3]>40; for(let u=0;u<160;u++){if(on(u,0)||on(u,89)) n++; for(let v=0;v<t;v++) if(on(u,v)) t=v;} for(let v=0;v<90;v++) if(on(0,v)||on(159,v)) n++;} return {t:t*8,n,land:sxEvents().filter(e=>e.k==='land').map(e=>[e.id,Math.round(e.t*30)]),snd:S.audio.sfx.length}}"); ok(q['n'] == 0 and q['t'] >= 16, f"máy vừa khung: cả lúc nhảy cao nhất vẫn thấy đủ 2 người (cách mép trên {q['t']} px)"); ok(len(q['land']) == 2 and len({v[0] for v in q['land']}) == 2 and q['snd'] > 0, 'hiệu ứng: mỗi người tung bụi đúng 1 lần lúc tiếp đất, có tiếng'); near(await air('measure'), 'máy vừa khung + hiệu ứng'); await back()
        for o, c in (({'finish': 'xoay'}, 'INVALID_ARGUMENT'), ({'height': 3}, 'OUT_OF_RANGE'), ({'seconds': [1, 1]}, 'INVALID_ARGUMENT'), ({'fighterB': A}, 'INVALID_ARGUMENT'), ({'la': 1}, 'INVALID_ARGUMENT'), ({'frameId': 'x'}, 'FRAME_NOT_FOUND')):
            q = await air('create', {**base, **o}); ok(not q['ok'] and q['error']['code'] == c, f'{list(o)[0]} sai → {c}')
        # --- bảng 🕊 ---
        s1 = await ev(SIG); await ev("void afDialog()"); await pg.wait_for_selector('#afGo:enabled'); await pg.click('#afPlay'); await pg.select_option('[data-af=fin]', 'twin'); await pg.select_option('[data-afs="b.stance"]', 'bow'); await ev("()=>{const e=document.querySelector('[data-aft=\"4\"]'); e.value=1.5; e.dispatchEvent(new Event('input'));}"); await pg.click('[data-afv="45"]'); await pg.click('#afNext')
        ok('165 frame' in await pg.inner_text('#afMsg'), 'đổi thời gian nhịp 5: 165 frame'); ok(await ev("[...document.querySelectorAll('.dlg button, .dlg select')].filter(e=>e.offsetWidth&&(e.offsetHeight<43||e.offsetWidth<43)).map(e=>e.id||e.textContent)") == [], 'nút trong bảng đủ to cho ngón tay'); await pg.screenshot(path='khong_chien_bang.png'); ok(await ev(SIG) == s1, 'mở bảng, chỉnh, xem thử: dự án không đổi gì')
        await pg.click('#afGo'); await pg.wait_for_function("S.frames.length===171", timeout=60000); await ev("stopPlay()"); q = await air('getSegment', await ev("S.frames[60].id")); ok(q['ok'] and q['recipe']['finish'] == 'twin' and q['recipe']['seconds'][4] == 1.5 and q['recipe']['b']['stance'] == 'bow', 'bảng ghi đúng lựa chọn, đọc lại được'); near(await air('measure'), 'dựng từ bảng')
        await ev("selectFrame(60)"); await ev("void afDialog()"); await pg.wait_for_selector('#afEdit.on'); ok('Dựng lại 165 frame' in await pg.inner_text('#afMsg'), 'đứng trong đoạn: mở bảng là sửa đoạn đó'); await pg.keyboard.press('Escape'); await pg.wait_for_function("!document.querySelector('#afGo')")
        await ev("void fgDialog()"); await pg.wait_for_selector('#fgGo:enabled'); ok(await pg.locator('#fgEdit').count() == 0, 'bảng 🦶 không nhận nhầm đoạn không chiến'); await pg.keyboard.press('Escape'); await pg.wait_for_function("!document.querySelector('#fgGo')")
        await back(); ok(await ev("S.frames.length") == 6, 'hoàn tác 1 lần: bỏ hết đoạn vừa dựng')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()
