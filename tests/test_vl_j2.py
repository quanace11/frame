import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9857'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL J2] 🔎 Kiểm tra chuyển động: phim sạch = 0 lỗi; cài sẵn từng loại lỗi thì mỗi loại được báo đúng frame + người;
# 🤪 tắt giới hạn = phóng đại cố ý (không tính lỗi); 🔧 Sửa tất cả = 1 bước undo, kiểm tra lại ít lỗi hơn; ✓ Cố ý ẩn lỗi.
SETUP = r"""async () => {
  await createProject(1280, 720, 'J2');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const [a, b] = ppRoots().map(p => p.id); await prAdd('sword'); const f0 = curFrame(), sw = ppRoots().find(r => r.prop).id;
  for (const id of [a, b, sw]) ppOffSet(f0, id, 0);
  fcShift(f0, sw, 120 - fcX(f0, sw), 0);
  fcShift(f0, a, W / 2 - 150 - fcX(f0, a), 0); fcShift(f0, b, W / 2 + 150 - fcX(f0, b), 0);
  for (let k = 1; k < 8; k++) { await ensureLoaded(S.frames[S.frames.length - 1]); S.frames.push(frameCopyOf(S.frames[0], true)); }
  S.frames.forEach(f => { f.pp = ppClone(f.pp || {}); for (const id of [a, b, sw]) ppLayerSetKey(f, id, true); });
  ppRetween(); buildStrip(); ppSel = a; selectFrame(0); histRebase();
  return [a, b, sw];
}"""
KINDS = "() => { const o = {}; for (const e of MC_OUT.list) if (e.sev !== 'ex') o[e.kind] = (o[e.kind] || 0) + 1; return o; }"
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9857/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        a, b, sw = await pg.evaluate(SETUP)
        run = lambda: pg.evaluate("() => mcRun().then(o => JSON.parse(JSON.stringify(o)))")
        r = await run(); ok(r['n'] == 0, f"phim sạch: {r['n']} lỗi {[e['msg'] for e in r['list']]}")
        # ---- cài lỗi ----
        await pg.evaluate(f"""() => {{ const a = '{a}', b = '{b}', F = S.frames;
          const arm = fcRole(a, 'armR'); arm.al = [-30, 30];
          ppQ(F[2], arm.id).r = 80;                                   // 📐 lỗi thật
          ppQ(F[3], arm.id).r = 80; ppQ(F[3], a).jx = 1;               // 🤪 phóng đại cố ý
          const q5 = ppQ(F[5], a); q5.dx = (q5.dx || 0) + 40;          // 🦶 cả người trượt 40 px ở frame 6
          const sh = fcRole(b, 'shinL'); F.forEach(f => {{ ppQ(f, sh.id).r = 25; }}); const ft = fcWorld(F[6], sh, ppTipOf(sh)); for (let k = 0; k < 4; k++) ppIKDrag(sh, ft, F[6], !k);   // ⇄ gối B gập ngược ở frame 7, bàn chân giữ chỗ
          const fo = fcRole(a, 'foreR'), qf = ppQ(F[1], fo.id), r0 = qf.r || 0; qf.r = r0 + 90; const t = fcWorld(F[1], fo, ppTipOf(fo)); qf.r = r0;
          S.audio = S.audio || {{}}; S.audio.sfx = [...(S.audio.sfx || []), {{ id: newId(), frameId: F[1].id, dt: 0, kind: 'punch', vol: 1, kx: 'hit', x: t.x, y: t.y }}];   // 🎯 tay chưa duỗi tới (trong tầm)
          {{ const sp = ppPart('{sw}'), m = prOf(sp), P4 = ppPoseFor0(F[4]), im = ppImg(sp, P4[sp.id]), M4 = ppMats(P4), g = mApply(M4[sp.id], im.x + m.g.x * im.c.width, im.y + m.g.y * im.c.height), fl = fcRole(a, 'foreL'), h = fcWorld(F[4], fl, ppTipOf(fl)); fcShift(F[4], '{sw}', h.x - g.x, h.y - g.y); }}   // 🗡 frame 5 kiếm trong tay, frame 6 rơi về chỗ cũ
          F[7].cam = {{ z: 4, x: 0, y: 0 }};                            // 🎥 khung camera ở góc trái trên: không ai trong khung
          ppRetween(); buildStrip(); requestRender(); }}""")
        r = await run(); k = await pg.evaluate(KINDS); print(k); [print(' ', e['sev'], e['i'] + 1, e['kind'], e['msg']) for e in r['list']]
        ok(k.get('lim') == 1 and any(e['kind'] == 'lim' and e['i'] == 2 and e['sev'] == 'red' for e in r['list']), 'góc vượt giới hạn ở frame 3')
        ok(any(e['kind'] == 'lim' and e['i'] == 3 and e['sev'] == 'ex' for e in r['list']), '🤪 frame 4 = phóng đại cố ý, không tính lỗi')
        ok(k.get('slide', 0) == 2 and all(e['rid'] == a for e in r['list'] if e['kind'] == 'slide') and {e['i'] for e in r['list'] if e['kind'] == 'slide'} <= {5, 6}, 'trượt chân A ở frame 6 (và 7 khi quay về)')
        ok(k.get('bend') == 1 and any(e['kind'] == 'bend' and e['i'] == 6 and e['rid'] == b for e in r['list']), 'gối B gập ngược ở frame 7')
        ok(k.get('hit') == 1 and any(e['kind'] == 'hit' and e['i'] == 1 for e in r['list']), 'đòn chưa chạm ở frame 2')
        ok(k.get('prop') == 1 and any(e['kind'] == 'prop' and e['i'] == 5 and e['rid'] == sw and e['sev'] == 'yel' for e in r['list']), 'kiếm rời tay ở frame 6 (gợi ý)')
        ok(k.get('cam', 0) == 2 and all(e['i'] == 7 for e in r['list'] if e['kind'] == 'cam'), 'cả 2 ra khỏi khung camera ở frame 8')
        ok(all(e.get('at') and e['at']['x'] == e['at']['x'] for e in r['list']), 'mỗi lỗi có chỗ trên khung')
        # ---- Tới: chọn frame + vòng đỏ ----
        e = next(e for e in r['list'] if e['kind'] == 'bend')
        await pg.evaluate("id => mcGo(MC.list.find(e => e.id === id))", e['id']); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("S.cur") == 6 and await pg.evaluate("!!MC.mark && MC.mark.fid === curFrame().id"), 'Tới = frame 7 + đánh dấu chỗ lỗi')
        await pg.screenshot(path='vl_j2_toi.png')
        # ---- ✓ Cố ý ----
        nu = await pg.evaluate("undoStack.length")
        await pg.evaluate("() => mcMarkOk(MC.list.find(e => e.kind === 'hit'))")
        r = await run(); ok(not any(e['kind'] == 'hit' for e in r['list']) and r['marked'] == 1, '✓ Cố ý: đòn hụt không báo nữa')
        await pg.evaluate("undo()"); r = await run(); ok(any(e['kind'] == 'hit' for e in r['list']), '↶ bỏ đánh dấu cố ý')
        # ---- 🔧 Sửa tất cả ----
        before = r['n']; nu = await pg.evaluate("undoStack.length")
        n = await pg.evaluate("() => mcFixAll()"); r2 = await run(); k2 = await pg.evaluate(KINDS); print('sau sửa', k2); [print('  ', e['i'] + 1, e['kind'], e['msg']) for e in r2['list']]
        ok(await pg.evaluate("undoStack.length") == nu + 1, 'Sửa tất cả = 1 bước undo')
        ok(n >= 4 and r2['n'] < before and not k2.get('lim') and not k2.get('bend') and not k2.get('hit'), f'sửa {n} chỗ: trước {before} → sau {r2["n"]}')
        ok(k2.get('slide', 0) == 0, 'bàn chân về chỗ cũ (hết trượt)')
        ok(k2.get('cam') == 2 and k2.get('prop') == 1, 'ra khỏi camera / vũ khí rời tay chỉ gợi ý, không tự sửa')
        ok(any(e['kind'] == 'lim' and e['sev'] == 'ex' for e in r2['list']), 'phóng đại cố ý giữ nguyên')
        await pg.evaluate("undo()"); r3 = await run(); ok(r3['n'] == before, '↶ trả về đủ lỗi như trước')
        # ---- hộp thoại ----
        await pg.evaluate("(() => { mcDialog(); return 0; })()"); await pg.wait_for_timeout(500)
        ok(await pg.locator('.mcRow').count() == len(r3['list']), 'hộp thoại liệt kê mọi lỗi')
        await pg.screenshot(path='vl_j2_hop.png')
        await pg.click('.mcFixAllB'); await pg.wait_for_timeout(600)
        txt = await pg.inner_text('#mcCmp'); ok('Trước' in txt and 'Sau' in txt, 'so trước / sau: ' + txt)
        await pg.click('#mcUndo'); await pg.wait_for_timeout(400)
        ok((await run())['n'] == before, '↶ Huỷ trong hộp trả lại')
        await pg.click('.mcRow [data-mcfix]'); await pg.wait_for_timeout(500)
        ok('Trước' in await pg.inner_text('#mcCmp'), '🔧 Sửa 1 lỗi + so sánh')
        await pg.click('.ov .btns >> text=Đóng'); await pg.wait_for_timeout(300)
        # menu + tìm
        ok(await pg.evaluate("FEATURES.some(f => f.id === 'mcheck')"), 'có trong 🔎 Tìm')
        await br.close()
        print('ERR', errs)
asyncio.run(main())
