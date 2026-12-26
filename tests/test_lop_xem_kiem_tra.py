import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9565'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 👁 Lớp xem kiểm tra trước khi xuất (motion-overlay.js): phim sạch = 0 lỗi; 🦶 chân trụ trượt (nhân vật thường + đế khoá 3D), 🔗 khớp rời,
# ⚔ xuyên người (kbThrough giả) được đánh dấu đúng frame; nhảy lên không tính là tiếp đất; dấu có trên màn hình (cả lúc phát)
# nhưng KHÔNG có trong hình xuất; ✅ Kiểm tra trước khi xuất kể đúng loại lỗi + số frame.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
SETUP = r"""async () => {
  await createProject(1280, 720, 'CK');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const [a, b] = ppRoots().map(p => p.id); await prAdd('sword'); const f0 = curFrame(), sw = ppRoots().find(r => r.prop).id;
  for (const id of [a, b, sw]) ppOffSet(f0, id, 0);
  fcShift(f0, a, W / 2 - 300 - fcX(f0, a), 0); fcShift(f0, b, W / 2 + 300 - fcX(f0, b), 0); await prHold(sw, fcRole(a, 'foreR').id);
  for (let k = 1; k < 10; k++) { await ensureLoaded(S.frames[S.frames.length - 1]); S.frames.push(frameCopyOf(S.frames[0], true)); }
  S.frames.forEach(f => { f.pp = ppClone(f.pp || {}); for (const id of [a, b, sw]) ppLayerSetKey(f, id, true); });
  ppRetween(); buildStrip(); updateFrameUI(); selectFrame(0); histRebase(); return [a, b, sw];
}"""
FIND = "() => ckFind().map(e => ({i: e.i, rid: e.rid, pid: e.pid || null, kind: e.kind, msg: e.msg, at: e.at, can: e.can}))"
# hình xuất: đi đúng đường của video / PNG / GIF, băm mọi pixel
SHOT = """async i => { const c = makeCanvas(W, H), base = makeCanvas(W, H), x = c.getContext('2d', {willReadFrequently: true}); await renderFinalFrame(x, i, base, 0, false);
  const d = x.getImageData(0, 0, W, H).data; let h = 5381, ink = 0; for (let k = 0; k < d.length; k++) { h = (h * 33 + d[k]) | 0; if (k % 4 === 0 && d[k] < 200) ink++; } return [h, ink]; }"""
SCREEN = "() => { render(); const v = document.getElementById('view'), d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let h = 5381; for (let k = 0; k < d.length; k += 1) h = (h * 33 + d[k]) | 0; return h; }"
READY = """async()=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g;
  await selectFrame(5); await r3Write(vwGroup(R25.a.root[0]),[[5,{v:1,yaw:90,x:475,y:640,h:0,s:330,p:{},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[5,{v:1,yaw:270,x:805,y:640,h:0,s:264,p:{},e:'inout'}]]); histFlush(); return [R25.A,R25.B,S.frames[5].id];}"""
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e))); ev = pg.evaluate
        await pg.goto('http://localhost:9565/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        a, b, sw = await ev(SETUP); find = lambda: ev(FIND)
        async def on(): await ev("() => ckSet(true)"); await pg.wait_for_function("CK.on && CK.data")
        L = await find(); ok(not L, f"phim sạch: 0 lỗi {[e['msg'] for e in L]}")
        # ---- bật từ Menu; trên màn hình có, trong hình xuất không ----
        e0, s0, u0 = await ev(SHOT, 0), await ev(SCREEN), await ev("undoStack.length"); ok(e0[1] > 500, 'hình xuất có nhân vật')
        await ev("menuRun('ckview')"); await pg.wait_for_function("CK.on && CK.data"); ok(await pg.locator('#ckBar').is_visible() and 'Không có lỗi' in await pg.inner_text('#ckSum'), 'Menu → Xem bật thanh lớp xem, báo không có lỗi')
        ok(await ev(SCREEN) != s0, 'màn hình có dấu'); ok(await ev(SHOT, 0) == e0, 'hình xuất y hệt lúc tắt lớp xem'); ok(await ev("undoStack.length") == u0, 'bật / tắt không thành bước hoàn tác')
        P = await ev("() => CK.data.pts[0]"); ok(len(P['men']) == 2 and all(m['foot'][s]['on'] and m['wrist'][s] for m in P['men'] for s in 'LR') and list(P['props']) == [sw], 'đủ 2 người: 2 bàn chân, 2 cổ tay; mũi kiếm đang cầm')
        d = await ev("sw => { const {M} = ckPose(0), t = CK.data.pts[0].props[sw], q = mcW(M, ppPart(sw), kcShaft(ppPart(sw)).b); return Math.hypot(t.x - q.x, t.y - q.y); }", sw); ok(d < .01, 'vệt kiếm bám đúng mũi')
        # ---- cài lỗi ----
        await ev("""([a, b]) => { const F = S.frames; ppQ(F[3], a).dx = (ppQ(F[3], a).dx || 0) + 40;            // 🦶 cả người trượt ở frame 4, về chỗ cũ ở frame 5
          const arm = fcRole(b, 'foreL'); ppQ(F[6], arm.id).dx = 70;                                             // 🔗 cẳng tay rời khuỷu ở frame 7
          const small = fcRole(b, 'foreR'); ppQ(F[7], small.id).dx = 3; F.forEach(f => f.ver++); ppRetween(); scheduleSave(); }""", [a, b])
        L = await find(); [print('  ', e['i'] + 1, e['kind'], e['msg']) for e in L]
        ok({e['i'] for e in L if e['kind'] == 'slide'} == {3, 4} and all(e['rid'] == a for e in L if e['kind'] == 'slide'), 'trượt chân ở frame 4 và 5, đúng người')
        g = [e for e in L if e['kind'] == 'gap']; ok(len(g) == 1 and g[0]['i'] == 6 and g[0]['rid'] == b, 'khớp rời chỉ ở frame 7; xê dịch 3 px không báo')
        await pg.wait_for_function("CK.data && CK.data.by.size === 3"); ok(await ev("() => S.frames.map((f, i) => f.el.querySelector('.ckb') ? i : -1).filter(i => i >= 0)") == [3, 4, 6], 'dấu đỏ trên đúng 3 frame của dòng frame')
        await ev("selectFrame(0)"); await pg.click('[data-ck=next]'); ok(await ev("S.cur") == 3, '▶ tới frame lỗi đầu'); await pg.click('[data-ck=prev]'); ok(await ev("S.cur") == 6, '◀ vòng về frame lỗi cuối')
        await pg.wait_for_timeout(300); q = await ev("() => { const r = id => document.getElementById(id).getBoundingClientRect(), c = r('ckBar'); return ['ppbar', 'lyrPanel'].filter(id => { const e = r(id); return e.width && e.left < c.right - 1 && e.right > c.left + 1 && e.top < c.bottom && e.bottom > c.top; }); }"); ok(q == [], f'thanh không che bảng Ghép / bảng bên {q}')
        x6 = await ev(SHOT, 6); await pg.screenshot(path='ck_gap.png'); await ev("ckSet(false)"); ok(await ev(SHOT, 6) == x6 and await ev("!document.querySelector('.ckb') && ckBar.hidden"), 'frame lỗi: hình xuất không có vòng đỏ; tắt là hết dấu')
        # ---- phát: có trên màn hình, video không có ----
        await on(); await ev("() => { window.CKN = 0; const o = CanvasRenderingContext2D.prototype.ellipse; CanvasRenderingContext2D.prototype.ellipse = function (...q) { if (this.canvas === document.getElementById('view')) CKN++; return o.apply(this, q); }; }")
        await ev("startPlay()"); await pg.wait_for_function("playing && CKN > 4"); await ev("stopPlay()"); ok(True, '▶ Phát: dấu vẫn chạy theo')
        # ---- ✅ trước khi xuất ----
        rows = [r for r in await ev("pfCheck()") if r.get('ck')]; print('  ', [r['text'] for r in rows]); ok(len(rows) == 2 and any('Trượt chân' in r['text'] and '4, 5' in r['text'] for r in rows) and any('Khớp rời' in r['text'] and '7' in r['text'] for r in rows) and all(r['lv'] == 'yel' for r in rows), 'hộp Xuất kể 2 loại lỗi + số frame, chỉ nhắc chứ không chặn')
        await ev("ckSet(false)"); await ev("async () => pfGo((await pfCheck()).find(r => r.ck && /Khớp/.test(r.text)))"); ok(await ev("S.cur === 6 && CK.on"), 'Tới chỗ đó: đúng frame + tự bật lớp xem')
        # ---- 🔧 sửa / ✓ cố ý ----
        await ev("() => histFlush()"); u = await ev("undoStack.length"); await ev("async () => { await mcRun(); await mcFixOne(MC.list.find(e => e.kind === 'gap')); }"); ok(not [e for e in await find() if e['kind'] == 'gap'] and await ev("undoStack.length") == u + 1, '🔧 Sửa khớp rời = 1 bước hoàn tác')
        await ev("undo()"); await ev("async () => { await mcRun(); await mcMarkOk(MC.list.find(e => e.kind === 'gap')); }"); ok(not [e for e in await find() if e['kind'] == 'gap'], '✓ Cố ý: không nhắc nữa')
        await ev("undo()"); n = await ev("async () => { await mcRun(); const n = await mcFixAll(); return n; }"); L = await find(); ok(n >= 2 and not L, f'🔧 Sửa tất cả: {n} chỗ, còn {len(L)}'); await ev("undo()"); ok(len(await find()) == 3, 'hoàn tác: 3 lỗi trở lại')
        # ---- ⚔ đạo cụ xuyên người, đọc từ kbThrough ----
        old = await ev("typeof window.kbThrough")
        await ev("([a, b, sw]) => { window.CK0 = window.kbThrough; window.kbThrough = idx => [2, 5].filter(i => idx.includes(i)).map(i => ({ i, propId: sw, targetRootId: b, targetPartId: fcRole(b, 'head').id, kind: 'head', x: 640, y: 300, msg: 'Kiếm đi qua đầu', ok: i === 5 })); }", [a, b, sw])
        L = [e for e in await find() if e['kind'] == 'pierce']; ok(len(L) == 1 and L[0]['i'] == 2 and L[0]['at'] == {'x': 640, 'y': 300}, f'xuyên người: báo frame 3, bỏ qua chỗ đã đánh dấu cố ý (kbThrough thật: {old})'); await ev("() => { window.kbThrough = window.CK0; }")
        if old == 'function':   # có 🗡 Kiếm và va chạm (blade-contact.js): đưa người kia vào giữa lưỡi kiếm ở frame 9
            await ev("([b, sw]) => { const f = S.frames[8], t = CK.data.pts[8].props[sw]; fcShift(f, b, t.x - 30 - fcX(f, b), 0); f.ver++; }", [b, sw]); L = [e for e in await find() if e['kind'] == 'pierce']; ok([e['i'] for e in L] == [8] and L[0]['rid'] == b, f"kiếm xuyên người thật: chỉ báo frame 9 {[(e['i'] + 1, e['msg']) for e in L]}")
            await ev("([b]) => { S.frames[8].pp[b] = { ...S.frames[7].pp[b] }; S.frames[8].ver++; }", [b]); ok(not [e for e in await find() if e['kind'] == 'pierce'], 'dời người ra: hết báo')
        # ---- nhảy: giữa đường bay không phải tiếp đất ----
        await ev("""async a => { S.frames.forEach((f, i) => { const q = ppQ(f, a); if (i === 3) q.dx -= 40; f.ver++; }); await ppSnapStep(() => { [4, 5, 6].forEach((i, k) => { fcShift(S.frames[i], a, 0, [-60, -90, -60][k]); }); }); await ckSet(true); }""", a); await pg.wait_for_function("CK.data")
        f = await ev("() => CK.data.pts.map(q => q.men[0].foot.L.on)"); ok(f == [True] * 4 + [False] * 3 + [True] * 3, f'nhảy ở frame 5–7: chỉ tính tiếp đất trước và sau {f}')
        ok(not [e for e in await find() if e['kind'] == 'slide'], 'nhảy tại chỗ: không báo trượt')
        # ---- máy dọc: thanh nằm trong màn hình ----
        await pg.set_viewport_size({'width': 800, 'height': 1280}); await pg.wait_for_timeout(400); bx = await ev("() => { const r = ckBar.getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return [r.left - s.left, s.right - r.right, Math.min(...[...ckBar.children].map(c => c.getBoundingClientRect().height))]; }"); await pg.screenshot(path='ck_portrait.png'); ok(bx[0] >= 0 and bx[1] >= 0 and bx[2] >= 28, f'màn dọc: thanh nằm gọn {bx}')
        await pg.set_viewport_size({'width': 1280, 'height': 800}); await ev("ckSet(false)")
        # ---- 🦶 đế khoá 3D ----
        await ev("createProject(1280,720,'3D')"); await pg.wait_for_function("S.frames.length === 1 && !S.pp"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY); await ev("histFlush()")
        r = await ev("async o => { const r = await FrameStudioFight3D.createFight(o); return [r.ok, r.addedFrameIds.length]; }", {'motion': 'grounded', 'fighterA': A, 'fighterB': B, 'frameId': F0, 'fps': 24, 'beats': [{'by': 'a', 'attack': 'palm', 'reaction': 'hit'}]}); ok(r[0], f'dựng trận 3D {r[1]} frame')
        L = await find(); ok(not L, f"trận 3D nguyên bản: 0 báo động giả {[e['msg'] for e in L[:4]]}")
        i = await ev("""g => { const i = S.frames.findIndex((f, i) => { const k = r3KeyOf(f, g), q = i && r3KeyOf(S.frames[i - 1], g); return i > 7 && k && q && k.g && q.g && k.g.L.m === 'lock' && q.g.L.m === 'lock' && k.g.R.m === 'lock' && q.g.R.m === 'lock'; });
          const T = vwShown(S.frames[i], vwAll().find(q => q[0].vw.g === g)); ppQ(S.frames[i], T.id).dx = (ppQ(S.frames[i], T.id).dx || 0) + 25; S.frames[i].ver++; return i; }""", A)
        L = await find(); print('  ', i + 1, [(e['i'] + 1, e['msg']) for e in L][:4]); ok(i > 0 and L and all(e['kind'] == 'slide' and e['i'] == i for e in L), 'đế khoá bị xê 25 px: báo đúng frame đó')
        print('ERR', errs); await br.close()
asyncio.run(main())
