import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, base64, json, zipfile
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9743'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Nhiều góc + dòng thời gian: ghép 5 góc 1 lần, bảng bộ phận thiếu, kiếm luôn ở đúng tay của nhân vật khi đổi hướng (cả hình lật),
# xem từng hình quanh lúc quay, và ZIP: 2 nhân vật + 2 kiếm + mốc tư thế + âm thanh mở lại y hệt, đổi 1 tư thế thì chỉ chỗ đó đổi, xuất thử được.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
TOOLS = r"""(()=>{ window.Q = {
  give: async (rid, side) => { const ask = window.ppShowAsk; window.ppShowAsk = async () => null; await prAdd('sword'); window.ppShowAsk = ask; const w = ppRoots().filter(p => p.prop).pop(); for (const f of S.frames) ppOffSet(f, w.id, 0); await prHold(w.id, vwBody(ppPart(rid), false).part['foreArm' + side].id); return w.id; },
  // tay (theo mốc trái / phải vẽ trong bài thử, không hỏi app) đang cầm kiếm w ở frame f; hình lật thì tên trên mảnh đổi bên
  hand: (f, w) => { const h = ppPart(kcHolder(f, w).id), r = ppPart(ppCharOf(h)), nm = /phải/.test(h.name) ? 'R' : 'L', fl = !!(f.pp[r.id] || {}).fl; return fl ? (nm === 'R' ? 'L' : 'R') : nm; },
  // chỗ cầm kiếm cách đầu cẳng tay đang cầm (px)
  gap: (f, w) => { const M = ppMats(vwPose(f)), h = ppPart(kcHolder(f, w).id), t = ppTipOf(h), a = mApply(M[h.id], t.x, t.y), g = kcShaft(ppPart(w)).g, b = mApply(M[w], g.x, g.y); return Math.hypot(a.x - b.x, a.y - b.y); },
  tip: (f, w) => { const M = ppMats(vwPose(f)), s = kcShaft(ppPart(w)), a = mApply(M[w], s.g.x, s.g.y), b = mApply(M[w], s.b.x, s.b.y); return Math.sign(b.x - a.x); },
  png: async i => { const f = S.frames[i], c = makeCanvas(W, H); await ensureLoaded(f); await ensureLoaded(bgOf(f)); drawFrameBase(c.getContext('2d'), f, bgOf(f)); return c.toDataURL('image/png'); },
  data: () => JSON.stringify([S.pp.parts.map(p => [p.id, p.name, p.parent, p.role, p.px, p.py, p.tip, p.z, p.vw || null, p.prop || null]), S.frames.map(f => [f.id, f.dur, f.pp, f.ppK, f.ppE || null, (f.lip || {}).off || null]), ((S.audio || {}).sfx || []).map(s => [s.frameId, s.dt || 0, s.kind, s.vol]), voiceClips().map(c => [c.frameId, c.buf.byteLength]), (S.marks || []).map(m => [m.at, m.name])]),
}; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 820, 'height': 1180}, accept_downloads=True)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
        await pg.goto('http://localhost:9743/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ'); await ev(FIX); await ev(TOOLS); await ev("R25.seed()")
        # ---- ghép nhiều layer 1 lần
        await ev("(async()=>{for(const a of R25.angles) await vwUnlink(R25.a.root[a]); S.frames.forEach(f=>{for(const a of R25.angles) ppOffSet(f,R25.a.root[a],a?1:0);}); histFlush(); ppSel=R25.a.root[0]; void vwSetupDialog(ppSel);})()")
        await pg.wait_for_selector('#vwMany'); await pg.click('#vwMany'); await pg.wait_for_selector('[data-vlk]')
        ok(await ev("document.querySelectorAll('[data-vlk]').length") == 5, 'hiện đủ 5 layer chưa ghép')
        go = '.ov:last-child .btns .btn:last-child'; root = await ev("R25.a.root")
        for a in root: await pg.select_option(f'[data-vlk="{root[a]}"] select', 'front')
        ok(await pg.is_disabled(go) and await pg.is_visible('#vlMsg'), '2 layer cùng 1 góc: khoá nút Ghép, nói lý do')
        for a in root: await pg.select_option(f'[data-vlk="{root[a]}"] select', await ev(f'R25.KIND[{a}]'))
        n0 = await ev("undoStack.length"); await pg.click(go); await pg.wait_for_selector('#vwBodyBtn')
        ok(await ev("vwGroup(R25.a.root[0]).length===5 && undoStack.length") == n0 + 1, 'ghép 5 góc = 1 bước hoàn tác')
        ok(await ev("S.frames.every(f=>vwGroup(R25.a.root[0]).filter(r=>vwOn(f,r)).length===1)"), 'mỗi frame chỉ 1 góc hiện')
        # ---- bảng bộ phận
        await pg.click('#vwBodyBtn'); await pg.wait_for_selector('.vbTab'); cell = lambda r: ev("r=>[...document.querySelectorAll(`[data-vbr=\"${r}\"] td`)].map(e=>e.className)", r)
        ok(await cell('palmR') == ['vb-ok', 'vb-ok', 'vb-unsure', 'vb-joined', 'vb-ok'], 'góc 135° chưa cắt bàn tay phải, góc 90° cần xác nhận bên')
        ok((await cell('head')) == ['vb-ok'] * 5 and (await cell('eyes'))[0] == 'vb-missing' and (await cell('eyes'))[4] == 'vb-away' and 'thiếu mắt' in await pg.inner_text('#vbMiss'), 'mắt: thiếu ở góc trước, không tính thiếu ở sau lưng')
        await pg.screenshot(path='quay_nguoi_bo_phan.png'); await pg.click('.ov:last-child >> text=Đóng'); await pg.wait_for_selector('#vwBodyBtn'); await pg.click('.ov:last-child .btns >> text=Xong')
        # ---- kiếm ở đúng tay của nhân vật
        await ev("(async()=>{for(const n of [R25.a,R25.b]) await vwMeta(vwGroup(n.root[0]),{mirror:true}); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g; await selectFrame(0); for(const f of S.frames){ppQ(f,R25.part(R25.a.root[0],'armR').id).r=45; ppLayerSetKey(f,R25.a.root[0],true);} Q.wa=await Q.give(R25.a.root[0],'R'); Q.wb=await Q.give(R25.b.root[0],'L');})()")
        for w, nv, side in (('wa', 'a', 'R'), ('wb', 'b', 'L')):
            r = await ev("""([w,nv])=>{const g=vwGroup(R25[nv].root[0]), S0=g.find(r=>r.id===R25[nv].root[0]), av=vwAvail(g), o={}; for(const [a,k] of Object.entries(VW_ANGLES)){ const f=vwDraft(curFrame()); if(k!=='front') vwCarry([f],S0,ppPart(av[k].rid),av[k].fl,false); o[a]=[Q.hand(f,Q[w]),Math.round(Q.gap(f,Q[w])),Q.tip(f,Q[w])]; } return o;}""", [w, nv])
            ok(all(v[0] == side for v in r.values()), f'{w}: tay {side} cầm kiếm ở cả 8 hướng {r}')
            ok(max(v[1] for v in r.values()) - min(v[1] for v in r.values()) <= 6, f'{w}: chuôi luôn sát đầu cẳng tay')
        r = await ev("""()=>{const g=vwGroup(R25.a.root[0]),av=vwAvail(g),f=vwDraft(curFrame()),d=vwDraft(curFrame()); let s=ppPart(R25.a.root[0]); vwCarry([d],s,ppPart(av.back.rid),av.back.fl,false); for(const k of ['q34L','sideL','rearL','back']){const T=ppPart(av[k].rid); vwCarry([f],s,T,av[k].fl,false); s=T;} const m=x=>vwMeasure(x,av.back.rid).abs; return [Q.tip(curFrame(),Q.wa),Q.tip(d,Q.wa),Math.abs(wrapRad(m(d).armR-m(f).armR)),Q.hand(f,Q.wa)];}""")
        ok(r[0] == -1 and r[1] == 1 and r[2] < 0.02 and r[3] == 'R', f'mặt trước kiếm chĩa trái màn hình, sau lưng chĩa phải; quay từng nấc hay quay thẳng ra cùng dáng {r}')
        await ev("(async()=>{for(const [i,a] of [[2,90],[4,180]]) {const r=await FrameStudioViews.switchAt(R25.A,a,S.frames[i].id,'from'); if(!r.ok) throw Error(r.error.message);} await FrameStudioViews.switchAt(R25.B,270,S.frames[3].id,'from');})()")
        ok(await ev("S.frames.every(f=>Q.hand(f,Q.wa)==='R'&&Q.hand(f,Q.wb)==='L')"), 'đổi góc thật trên dòng thời gian: không frame nào đổi tay')
        # hoàn tác / làm lại (tua ngược dữ liệu)
        d = await ev("Q.data()"); await ev("undo()"); await pg.wait_for_timeout(250); await ev("redo()"); await pg.wait_for_timeout(250); ok(d == await ev("Q.data()"), 'hoàn tác rồi làm lại y hệt')
        # ---- xem từng hình quanh lúc quay
        t = await ev("JSON.parse(JSON.stringify(FrameStudioViews.turns(R25.A,2)))"); T = t['turns']
        ok([(q['frameNumber'], q['fromAngle'], q['toAngle']) for q in T] == [(3, 0, 90), (5, 90, 180)] and [f['number'] for f in T[0]['frames']] == [1, 2, 3, 4, 5], 'tìm đúng 2 lần quay, mỗi bên 2 hình')
        ok(all(f['held'][0]['hand'] == 'R' and not f['warnings'] for q in T for f in q['frames']), 'không cảnh báo khi quay đúng')
        w = await ev("""()=>{const keep=S.frames[4].pp, f=S.frames[4]; f.pp=ppClone(keep); const T=vwShown(f,vwGroup(R25.a.root[0])), o=f.pp[Q.wa]; f.pp[Q.wa]={...o,tgh:{...o.tgh,id:vwBody(T,false).part.foreArmL.id}}; f.pp[T.id].dx=(f.pp[T.id].dx||0)+200; const w=FrameStudioViews.turns(R25.A,1).turns[1].frames[1].warnings.map(x=>x.code); f.pp=keep; return w;}""")
        ok(w == ['HAND_CHANGED', 'FOOT_JUMP'], f'kiếm sang tay kia + nhảy chỗ đứng: báo cả hai {w}')
        s0 = await ev("Q.data()"); await ev("void vwTurnDialog(R25.a.root[0])"); await pg.wait_for_selector('[data-vti]')
        ok(await ev("document.querySelectorAll('[data-vti]').length") >= 5 and 'tay phải' in await pg.inner_text('#vtInfo'), 'bảng: dãy hình + tay đang cầm')
        ok(await ev("[...document.querySelectorAll('.ov:last-child button')].every(b=>b.getBoundingClientRect().height>=43.5) && (d=>d.scrollWidth<=d.clientWidth+1)(document.querySelector('.ov:last-child .dlg'))"), 'nút ≥ 44 px, bảng không tràn ngang')
        await pg.screenshot(path='quay_nguoi.png'); a = await pg.inner_text('#vtInfo'); await pg.click('#vtNext'); ok(a != await pg.inner_text('#vtInfo'), 'Sau ▶ sang hình kế'); await pg.click('#vtPlay'); await pg.wait_for_timeout(900); await pg.click('#vtPlay')
        await ev("document.querySelector('[data-vti=\"0\"]').click()"); n = int(await pg.inner_text('[data-vti="0"] b')); await pg.click('.ov:last-child >> text=Tới frame này'); await pg.wait_for_timeout(200)
        ok(await ev("S.cur+1") == n and s0 == await ev("Q.data()"), 'Tới frame này; xem không đổi dự án')
        # ---- ZIP: mọi lớp còn sửa được
        await ev("S.audio=S.audio||{}; S.audio.sfx=[{id:newId(),frameId:S.frames[2].id,dt:.05,kind:'crash',vol:.8}]; S.marks=[{id:newId(),at:S.frames[4].id,name:'Quay lưng',col:'#ffb21e'}]; scheduleSave()"); await ev("selectFrame(1)"); await pg.set_input_files('#voiceFile', os.path.join(ASSETS, 'voice.wav')); await pg.wait_for_timeout(700)
        await ev("document.querySelectorAll('.ov').forEach(o=>o.remove())"); d0 = await ev("Q.data()"); pic = [await ev(f"Q.png({i})") for i in range(6)]; keep = await ev("JSON.stringify([Q.wa,Q.wb,R25.a,R25.b,R25.A,R25.B])"); film = await ev("asFilm()")
        ok(film == {'chars': 2, 'views': 10, 'props': 2, 'keys': 6, 'sounds': 2, 'marks': 1, 'flat': False}, f'đếm lớp sửa được {film}')
        await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=30000)
        async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
        path = os.path.join(OUT, 'quay_nguoi.zip'); await (await dl.value).save_as(path); await pg.keyboard.press('Escape')
        async def imp(raw): await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'q.zip',{type:'application/zip'}));}", base64.b64encode(raw).decode()); await pg.wait_for_timeout(900)
        await pg.reload(); await pg.wait_for_function("window.FrameStudioViews"); await pg.wait_for_timeout(700); await ev(FIX); await ev(TOOLS); await imp(open(path, 'rb').read())
        ok('2 nhân vật (10 góc) · 2 đạo cụ' in await pg.inner_text('#toast'), 'mở ZIP: báo sửa riêng được gì'); await ev(f"(()=>{{[Q.wa,Q.wb,R25.a,R25.b,R25.A,R25.B]={keep};}})()")
        d1 = await ev("Q.data()"); ok(d0 == d1, 'mở lại ZIP: nhân vật, góc, kiếm, tư thế, âm thanh, mốc y hệt'); ok(pic == [await ev(f"Q.png({i})") for i in range(6)], 'cả 6 hình PNG y hệt')
        # đổi riêng 1 tư thế của nhân vật xanh ở hình 5
        await ev("(async()=>{await selectFrame(4); const f=curFrame(), T=vwShown(f,vwGroup(R25.b.root[0])), b=ppState(f), q=vwBody(T,!!f.pp[T.id].fl).part.upperArmL; ppQ(f,q.id).r=(ppQ(f,q.id).r||0)-40; ppMarkKey(f,q.id); f.ver++; ppRetween(); scheduleSave(); requestRender();})()"); await pg.wait_for_timeout(600)
        new = [await ev(f"Q.png({i})") for i in range(6)]; ok([i for i in range(6) if new[i] != pic[i]] == [4], 'đổi 1 tư thế: chỉ hình 5 khác')
        a, c = json.loads(d0), json.loads(await ev("Q.data()")); who = await ev("[...vwGroup(R25.b.root[0]).flatMap(r=>lyrParts(r.id).map(p=>p.id))]")
        ok(a[0] == c[0] and a[2:] == c[2:] and all(a[1][i] == c[1][i] for i in range(6) if i != 4) and all(k in who for k in c[1][4][2] if c[1][4][2][k] != a[1][4][2].get(k)), 'nhân vật kia, kiếm, tiếng và các mốc khác giữ nguyên')
        mp4 = await ev("(async()=>{const o=await exportVideoFast(()=>{},()=>false); const x=o&&(o.blob||o); return x?x.size:0;})()"); ok(mp4 > 5000, f'xuất thử video sau khi sửa: {mp4} byte')
        # phim ghép phẳng: nói rõ là không đổi riêng tư thế được
        flat = await ev("(()=>{const p=S.pp, b=S.frames.map(f=>f.bgId); S.pp=null; S.frames.forEach((f,i)=>f.bgId='x'+i); const q=asFilm(), t=asFilmText(q); S.pp=p; S.frames.forEach((f,i)=>f.bgId=b[i]); return [q.flat,t];})()"); ok(flat[0] and 'ghép phẳng' in flat[1], 'phim ảnh ghép phẳng: báo rõ')
        # ZIP cũ không có trường góc / người cầm: vẫn mở
        zi = zipfile.ZipFile(path); old = os.path.join(OUT, 'quay_nguoi_cu.zip')
        with zipfile.ZipFile(old, 'w') as zo:
            for nm in zi.namelist():
                raw = zi.read(nm)
                if nm == 'timing.json':
                    j = json.loads(raw); [q.pop('vw', None) for q in j['puppet']['parts']]; j.pop('marks', None); raw = json.dumps(j).encode()
                zo.writestr(nm, raw)
        await imp(open(old, 'rb').read()); ok(await ev("S.pp.parts.length") == len(a[0]) and pic == [await ev(f"Q.png({i})") for i in range(6)], 'ZIP đời cũ (không có góc nhân vật): mở được, hình không đổi')
        print('ERR', errs); await b.close()
asyncio.run(main())
