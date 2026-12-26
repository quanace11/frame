import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9837'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL F4] 🧪 Thử 4 dáng khó: che khớp, chống lộ mảnh (docs/giai-doan-2-vo-thuat.md, F4).
#   - võ sĩ mẫu (khớp tròn sẵn): gập tay, ngồi xổm, đá cao, giơ tay qua đầu = không hở, không viền trắng
#   - nhân vật tay/chân hình chữ nhật (đầu vuông): báo hở đúng khớp + đúng dáng, nói rõ mảnh cần vẽ thêm;
#     cẳng tay còn giấy trắng ở đầu khuất = báo viền trắng; kiểm tra không đổi dữ liệu, không thêm bước hoàn tác
#   - 📐 giới hạn khớp áp vào dáng thử (gối bị khoá = không gập = không báo)
#   - hộp: 4 ảnh dáng, mỗi chỗ 1 dòng; ◯ Bo tròn mọi khớp hở = 1 bước hoàn tác, sau đó hết hở; ✎ Vẽ ở dáng này mở ✎ Vẽ lại mảnh
#     với tay chân gập thử (không đổi tư thế frame); 🩺 có nút 🧪
SETUP = r"""async () => {
  await createProject(1280, 720, 'F4');
  for (let k = 0; k < 2; k++) await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[k].c, fighter: true });
  const a = ppRoots()[0].id;
  const rect = (w, h, col, border) => { const c = makeCanvas(w, h), x = c.getContext('2d'); x.fillStyle = border ? '#fff' : col; x.fillRect(0, 0, w, h); if (border) { x.fillStyle = col; x.fillRect(5, 0, w - 10, h); } x.strokeStyle = '#222'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2); return c; };
  const id = () => newId(), T = id();
  const mk = (o) => ({ alts: [], hard: 1, ...o });
  const parts = [
    mk({ id: T, name: 'Thân', role: 'torso', parent: null, z: 5, ox: 1000, oy: 200, px: 1040, py: 360, tip: { x: 1040, y: 200 }, c: rect(80, 160, '#2a6fd6') }),
    mk({ id: id(), name: 'Đầu', role: 'head', parent: T, z: 6, ox: 1010, oy: 140, px: 1040, py: 200, tip: { x: 1040, y: 140 }, c: rect(60, 60, '#f2c79b') }),
  ];
  const limb = (side, up, lo, x, y, w, L, col, bord) => { const U = id(); parts.push(mk({ id: U, name: PP_ROLES[up], role: up, parent: T, z: 4, ox: x, oy: y, px: x + w / 2, py: y + 6, tip: { x: x + w / 2, y: y + L }, c: rect(w, L, col) })); parts.push(mk({ id: id(), name: PP_ROLES[lo], role: lo, parent: U, z: 4.5, ox: x, oy: y + L, px: x + w / 2, py: y + L, tip: { x: x + w / 2, y: y + 2 * L }, c: rect(w, L, col, bord) })); };
  limb('L', 'armL', 'foreL', 970, 205, 26, 80, '#2a6fd6');
  { const fl = parts[parts.length - 1], c = makeCanvas(26, 96), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 26, 96); x.drawImage(fl.c, 0, 16); fl.c = c; fl.oy -= 16; fl.z = 3.5; }
  limb('R', 'armR', 'foreR', 1084, 205, 26, 80, '#2a6fd6');
  limb('L', 'legL', 'shinL', 1002, 360, 34, 90, '#333a55', true);
  limb('R', 'legR', 'shinR', 1044, 360, 34, 90, '#333a55');
  ppPushChar(parts); ppShowAdded(); histFlush();
  return { a, b: T };
}"""
def ok(c, m, d=''):
    print(('OK  ' if c else 'FAIL'), m, '' if c else d)
    if not c: FAILS.append(m)
FAILS = []
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9837/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        r = await pg.evaluate(SETUP); a, b = r['a'], r['b']
        await pg.evaluate("(() => { window._meta = () => JSON.stringify(S.pp.parts.map(ppPartMeta)) + JSON.stringify(S.frames.map(f => f.pp)); })()")
        await pg.evaluate("(() => { window._it = rid => cgCheck(rid).items.map(i => [i.pose, i.kind, ppPart(i.pid).role, i.px, i.msg]); })()")
        k2 = await pg.evaluate(f"ppRoots().filter(r => r.id !== '{b}' && lyrParts(r.id).length >= 10).map(r => cgCheck(r.id).items.length)")
        ok(len(k2) >= 2 and all(n == 0 for n in k2), 'võ sĩ mẫu: 4 dáng khó không hở, không viền trắng', k2)
        n_poses = await pg.evaluate(f"cgCheck('{a}').poses.map(p => p.k).join(',')"); ok(n_poses == 'bend,squat,kick,over', '4 dáng: gập tay, ngồi xổm, đá cao, giơ tay qua đầu', n_poses)
        m0 = await pg.evaluate('_meta()'); u0 = await pg.evaluate('undoStack.length')
        it = await pg.evaluate(f"_it('{b}')"); print('chữ nhật', [x[:4] for x in it])
        has = lambda pose, kind, role: any(x[0] == pose and x[1] == kind and x[2] == role for x in it)
        ok(has('bend', 'hole', 'foreR'), 'gập tay: hở ở khuỷu tay phải', it)
        ok(has('squat', 'hole', 'shinR'), 'ngồi xổm: hở ở đầu gối phải', it)
        ok(has('kick', 'hole', 'legR'), 'đá cao: hở ở hông phải', it)
        ok(has('bend', 'white', 'foreL') and any('Cẳng tay trái' in x[4] for x in it if x[1] == 'white'), 'gập tay: lộ giấy trắng, chỉ đúng Cẳng tay trái', it)
        msg = next((x[4] for x in it if x[2] == 'foreR'), '')
        ok('Cẳng tay phải' in msg and 'khuỷu tay phải' in msg and 'vẽ thêm' in msg, 'nói rõ mảnh nào cần vẽ thêm', msg)
        ok(await pg.evaluate('_meta()') == m0 and await pg.evaluate('undoStack.length') == u0, 'kiểm tra không đổi dữ liệu, không thêm bước hoàn tác')
        # 📐 limits apply: lock the right knee → it no longer bends in the squat
        await pg.evaluate(f"(() => {{ const s = lyrParts('{b}').find(p => p.role === 'shinR'); window._al = s.al; s.al = [-3, 3]; }})()")
        it2 = await pg.evaluate(f"_it('{b}')")
        ok(not any(x[0] == 'squat' and x[2] == 'shinR' for x in it2), 'gối bị 📐 khoá: dáng thử không gập gối đó, không báo', it2)
        await pg.evaluate(f"(() => {{ const s = lyrParts('{b}').find(p => p.role === 'shinR'); if (window._al) s.al = window._al; else delete s.al; }})()")
        # ---- dialog
        await pg.evaluate(f"setTool('puppet'); ppSel = '{b}'; ppSyncBar()")
        await pg.evaluate("void menuRun('jointgap')"); await pg.wait_for_selector('.cgPose')
        ok(await pg.locator('.cgPose').count() == 4, 'hộp có 4 ảnh dáng')
        ok(await pg.locator('.cgRow').count() == len(it), 'mỗi chỗ hở 1 dòng', await pg.locator('.cgRow').count())
        await pg.screenshot(path='vl-f4.png')
        ok(await pg.evaluate('_meta()') == m0, 'mở hộp không đổi dữ liệu')
        await pg.click('#cgRoundAll'); await pg.wait_for_selector('.cgPose'); await pg.wait_for_timeout(300)
        it3 = await pg.evaluate(f"_it('{b}')"); print('sau bo tròn', [x[:4] for x in it3])
        ok(not any(x[1] == 'hole' for x in it3), '◯ Bo tròn mọi khớp hở: hết hở', it3)
        await pg.screenshot(path='vl-f4-round.png')
        await pg.click('.ov .btns button'); await pg.wait_for_timeout(200)
        await pg.evaluate("histFlush(); undo()"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate(f"_it('{b}').filter(x => x[1] === 'hole').length") == sum(1 for x in it if x[1] == 'hole'), '1 bước hoàn tác trả lại như cũ')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(200)
        ok(await pg.evaluate(f"_it('{b}').filter(x => x[1] === 'hole').length") == 0, 'làm lại = bo tròn lại')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        # ✎ Vẽ ở dáng này
        fp0 = await pg.evaluate("JSON.stringify(curFrame().pp)")
        await pg.evaluate("void menuRun('jointgap')"); await pg.wait_for_selector('.cgRow')
        await pg.click('.cgRow[data-kind="hole"] [data-cga="paint"]'); await pg.wait_for_timeout(300)
        st = await pg.evaluate("[ppPaint, !!ppJE, Object.keys(ppPrev).length, JSON.stringify(curFrame().pp)]")
        ok(st[0] == 'brush' and st[1] and st[2] > 0 and st[3] == fp0, '✎ Vẽ ở dáng này: mở ✎ Vẽ lại mảnh, tay chân gập thử, tư thế frame giữ nguyên', st[:3])
        await pg.screenshot(path='vl-f4-paint.png')
        await pg.evaluate("ppJEStop()")
        await pg.evaluate("void menuRun('jointgap')"); await pg.wait_for_selector('.cgRow')
        ok(await pg.locator('.cgRow[data-kind="white"] [data-cga="round"]').count() == 0, 'dòng viền trắng không có ◯ Bo tròn (bo tròn không xoá giấy)')
        await pg.click('.cgRow[data-kind="white"] [data-cga="erase"]'); await pg.wait_for_timeout(300)
        st = await pg.evaluate("[ppPaint, ppPart(ppSel) && ppPart(ppSel).role]")
        ok(st == ['erase', 'foreL'], '🧽 Tẩy ở dáng này: tẩy đúng Cẳng tay trái', st)
        await pg.evaluate("ppJEStop()")
        await pg.evaluate("void menuRun('rigcheck')"); await pg.wait_for_selector('#rkGap')
        await pg.click('#rkGap'); await pg.wait_for_selector('.cgPose'); ok(True, '🩺 Kiểm tra bộ xương có nút 🧪 Thử 4 dáng khó')
        await pg.click('.ov .btns button')
        ok(await pg.evaluate("FEATURES.some(f => f.id === 'jointgap') && !!$('#cgBtn')"), '🔎 tìm được + nút 🧪 trên thanh 🔧 Sửa khớp')
        print('ERR', errs)
        await br.close()
        if FAILS or errs: sys.exit(1)
asyncio.run(main())
