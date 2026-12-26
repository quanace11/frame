import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9856'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL J1] 🎛 Điều khiển khớp bằng lệnh chữ (AI bên ngoài viết, Frame chạy offline): 8 lệnh mẫu của kế hoạch làm đúng
# việc; khoá giữ đầu mút ≤ 2 px; lệnh sai = không áp gì; cả lô = 1 bước hoàn tác; hộp thoại có xem trước, Huỷ trả lại.
SETUP = r"""async () => {
  await createProject(1280, 720, 'J1');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f0 = curFrame(), [a, b] = ppRoots().map(p => p.id);
  for (const id of [a, b]) ppOffSet(f0, id, 0);
  fcShift(f0, a, W / 2 - 90 - fcX(f0, a), 0); fcShift(f0, b, W / 2 + 90 - fcX(f0, b), 0);
  for (let k = 1; k < 8; k++) { await ensureLoaded(S.frames[S.frames.length - 1]); S.frames.push(frameCopyOf(S.frames[0], true)); }
  S.frames.forEach((f, i) => { f.pp = ppClone(f.pp || {}); for (const id of [a, b]) ppLayerSetKey(f, id, i === 0 || i === 7); });
  // frame 7: A đấm (tay phải duỗi ra), để thử "lực"
  ppQ(S.frames[7], jcRole(a, 'armR').id).r = (ppQ(S.frames[7], jcRole(a, 'armR').id).r || 0) - 50;
  ppRetween(); buildStrip(); ppSel = a; selectFrame(4); histRebase();
  return [a, b];
}"""
TIP = "([rid, role, i]) => { const p = jcRole(rid, role); const t = jcTip(S.frames[i], p); return [t.x, t.y]; }"
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9856/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        a, b = await pg.evaluate(SETUP)
        run = lambda txt, extra='': pg.evaluate(f"([t, a]) => jcRun(t, {{ rid: a{extra} }}).then(r => JSON.parse(JSON.stringify(r)))", [txt, a])
        # 1. nâng tay phải 15 (+ khoá chân trái): bàn tay đi lên, chân trái đứng yên
        h0 = await pg.evaluate(TIP, [a, 'foreR', 4]); fL0 = await pg.evaluate(TIP, [a, 'shinL', 4]); nu = await pg.evaluate('undoStack.length')
        r = await run('khoá chân trái\nnâng tay phải 15'); print(r)
        h1 = await pg.evaluate(TIP, [a, 'foreR', 4]); fL1 = await pg.evaluate(TIP, [a, 'shinL', 4])
        ok(r['ok'] and h1[1] < h0[1] - 3, f'nâng tay phải: bàn tay lên {h0[1] - h1[1]:.1f} px')
        ok(abs(fL1[0] - fL0[0]) + abs(fL1[1] - fL0[1]) < 1, 'chân trái khoá: không nhúc nhích')
        ok(await pg.evaluate('undoStack.length') == nu + 1, 'cả lô lệnh = 1 bước hoàn tác')
        ok(await pg.evaluate(f"ppLayerKey(S.frames[4], '{a}') && !ppLayerKey(S.frames[4], '{b}')", ) , 'frame sửa thành keyframe của người đó, người kia không đổi')
        await pg.evaluate('undo()'); await pg.wait_for_timeout(100)
        h2 = await pg.evaluate(TIP, [a, 'foreR', 4]); ok(abs(h2[1] - h0[1]) < 0.5, '↶ hoàn tác trả lại tay cũ')
        # góc chính xác: xoay 30 độ = 30 độ
        r0 = await pg.evaluate(f"ppQ(S.frames[4], jcRole('{a}', 'foreL').id).r || 0")
        r = await run('xoay cẳng tay trái 30'); r1 = await pg.evaluate(f"ppQ(S.frames[4], jcRole('{a}', 'foreL').id).r || 0")
        ok(r['ok'] and abs(r1 - r0 - 30) < 0.01, f'xoay cẳng tay trái đúng 30° ({r1 - r0:.2f})')
        await pg.evaluate('undo()')
        # 2. hạ hông 20: gốc xuống 20 px, 2 bàn chân đứng yên
        fr0 = await pg.evaluate(TIP, [a, 'shinR', 4]); y0 = await pg.evaluate(f"fcWorld(S.frames[4], ppPart('{a}'), {{ x: ppPart('{a}').px, y: ppPart('{a}').py }}).y")
        r = await run('hạ hông 20'); y1 = await pg.evaluate(f"fcWorld(S.frames[4], ppPart('{a}'), {{ x: ppPart('{a}').px, y: ppPart('{a}').py }}).y"); fr1 = await pg.evaluate(TIP, [a, 'shinR', 4])
        print(r)
        ok(abs(y1 - y0 - 20) < 0.5, f'hạ hông đúng 20 px ({y1 - y0:.2f})')
        ok(abs(fr1[0] - fr0[0]) + abs(fr1[1] - fr0[1]) < 2, f'bàn chân đứng yên khi hạ hông (lệch {abs(fr1[0] - fr0[0]) + abs(fr1[1] - fr0[1]):.2f})')
        await pg.evaluate('undo()')
        # 4. với tay phải tới vai đối thủ
        r = await run('với tay phải tới đối thủ vai'); print(r)
        ok('xa quá' in r['lines'][0]['msg'], 'đứng xa: báo xa quá tầm tay (không kéo tay rời khớp)')
        await pg.evaluate('undo()')
        await pg.evaluate(f"(() => {{ fcShift(S.frames[4], '{b}', -45, 0); ppLayerSetKey(S.frames[4], '{b}', true); histRebase(); }})()")
        r = await run('với tay phải tới đối thủ vai'); print(r)
        d = await pg.evaluate(f"(() => {{ const f = S.frames[4], t = jcTip(f, jcRole('{a}', 'foreR')), s = jcSpotPt(f, '{b}', 'shoulder', t); return Math.hypot(t.x - s.x, t.y - s.y); }})()")
        ok(d < 3, f'đứng gần: bàn tay chạm vai đối thủ (còn cách {d:.1f} px)')
        await pg.evaluate('undo()')
        # 5. sớm 3: keyframe ở frame 8 dời về frame 5
        await pg.evaluate("selectFrame(7)")
        q7 = await pg.evaluate(f"JSON.stringify(S.frames[7].pp[jcRole('{a}', 'armR').id])")
        r = await run('sớm 3'); print(r)
        ok(r['ok'] and await pg.evaluate(f"ppLayerKey(S.frames[4], '{a}') && !ppLayerKey(S.frames[7], '{a}')"), 'sớm 3: keyframe đấm dời từ frame 8 về frame 5')
        ok(await pg.evaluate(f"JSON.stringify(S.frames[4].pp[jcRole('{a}', 'armR').id])") == q7, 'dáng đấm nằm ở frame 5')
        await pg.evaluate('undo()'); await pg.evaluate("selectFrame(4)")
        # 6. giảm nghiêng 50%
        await pg.evaluate(f"(() => {{ ppQ(S.frames[4], '{a}').r = 20; ppLayerSetKey(S.frames[4], '{a}', true); histRebase(); }})()")
        r = await run('giảm nghiêng 50%'); rr = await pg.evaluate(f"ppQ(S.frames[4], '{a}').r")
        ok(abs(rr - 10) < 0.01, f'giảm nghiêng 50%: 20° → {rr:.2f}°')
        await pg.evaluate('undo()')
        # 7. tăng lực 30% ở frame 8 (so với frame 7)
        await pg.evaluate("selectFrame(7)")
        arm = await pg.evaluate(f"jcRole('{a}', 'armR').id")
        r6 = await pg.evaluate(f"ppPoseFor0(S.frames[6])['{arm}'].r || 0"); r7 = await pg.evaluate(f"S.frames[7].pp['{arm}'].r || 0")
        r = await run('tăng lực 30%'); r7b = await pg.evaluate(f"S.frames[7].pp['{arm}'].r || 0")
        ok(abs((r7b - r6) - 1.3 * (r7 - r6)) < 0.6, f'tăng lực 30%: chuyển động tay {r7 - r6:.1f}° → {r7b - r6:.1f}°')
        await pg.evaluate('undo()')
        # 8. giữ 0.5 s
        n0 = await pg.evaluate('S.frames.length'); dur = await pg.evaluate('S.frames[7].dur')
        r = await run('giữ 0.5'); n1 = await pg.evaluate('S.frames.length')
        ok(n1 - n0 == max(1, round(500 / dur)), f'giữ 0,5 s: thêm {n1 - n0} frame ({dur} ms/frame)')
        ok(await pg.evaluate(f"JSON.stringify(S.frames[8].pp['{arm}']) === JSON.stringify(S.frames[7].pp['{arm}'])"), 'frame thêm giữ đúng dáng')
        await pg.evaluate('undo()'); ok(await pg.evaluate('S.frames.length') == n0, '↶ bỏ frame đã thêm')
        await pg.evaluate("selectFrame(4)")
        # lệnh sai: không áp gì
        nu = await pg.evaluate('undoStack.length'); ppb = await pg.evaluate('JSON.stringify(S.frames.map(f => f.pp))')
        r = await run('nâng tay phải 10\nbay lên trời')
        ok(not r['ok'] and r['lines'][1]['msg'] and await pg.evaluate('undoStack.length') == nu and await pg.evaluate('JSON.stringify(S.frames.map(f => f.pp))') == ppb, 'có dòng sai thì báo dòng đó và không áp gì')
        # tiếng Anh / không dấu
        r = await run('raise arm r 10; lock leg l'); ok(r['ok'], 'đọc được lệnh tiếng Anh / không dấu'); await pg.evaluate('undo()')
        # hộp thoại: xem trước rồi Huỷ = trả lại
        ppb = await pg.evaluate('JSON.stringify(S.frames.map(f => f.pp))')
        await pg.evaluate("(() => { jcDialog(); return 0; })()"); await pg.wait_for_selector('#jcTxt')
        await pg.fill('#jcTxt', 'nâng tay phải 20'); await pg.click('.jcPrevB'); await pg.wait_for_timeout(500)
        ok('✓' in await pg.inner_text('#jcRep') and await pg.evaluate('JSON.stringify(S.frames.map(f => f.pp))') != ppb, 'xem trước: áp thử + báo kết quả từng dòng')
        ok(await pg.locator('[data-jce]').count() == 8 and await pg.locator('#jcHelp').count() == 1, '8 lệnh mẫu có nhãn + nút chép hướng dẫn cho AI')
        await pg.click('.ov .btns button:has-text("Huỷ")'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate('JSON.stringify(S.frames.map(f => f.pp))') == ppb, 'Huỷ sau xem trước: trả lại như cũ')
        await pg.evaluate("(() => { jcDialog(); return 0; })()"); await pg.wait_for_selector('#jcTxt')
        await pg.fill('#jcTxt', 'nâng tay phải 20'); await pg.click('.ov .btns button:has-text("Áp dụng")'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#jcTxt').count() == 0 and await pg.evaluate('JSON.stringify(S.frames.map(f => f.pp))') != ppb, '✓ Áp dụng giữ kết quả')
        ok(await pg.evaluate("fdSearch('dieu khien khop').some(x => x.id === 'jctl')"), '🔎 tìm thấy')
        print('ERR', errs)
        await br.close()
        if errs: raise SystemExit(1)
asyncio.run(main())
