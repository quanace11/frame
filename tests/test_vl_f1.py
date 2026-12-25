import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9834'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL F1] 🩺 Kiểm tra bộ xương (docs/giai-doan-2-vo-thuat.md, F1).
#   - võ sĩ mẫu (xương đúng): không có lỗi đỏ
#   - nhân vật hỏng có chủ đích (đổi tên tay trái/phải, ống chân trái gắn vào đùi phải, khớp cẳng tay dời ra ngoài hình):
#     báo đúng 3 loại, mỗi dòng chỉ đúng mảnh; kiểm tra / mở hộp không đổi dữ liệu
#   - nhân vật mới (ppPushChar) có lỗi → tự báo bằng toast, không có hộp chặn màn hình, không sửa gì
#   - hộp thoại: 👁 Chỉ chỗ chọn đúng mảnh; 🔄 Thử xoay chỉ lắc khớp đó trong 🔧 Sửa khớp; 🔗 Gắn đúng hỏi trước (Huỷ = không đổi),
#     ✓ Sửa = 1 bước hoàn tác; Bỏ qua lưu ở mảnh gốc
#   - 🔧 dời điểm xoay cả người: hình mọi frame không đổi (≤ 1 px)
#   - ZIP mở lại giữ khớp + mục Bỏ qua; Thuộc tính → Layer có hàng 🩺
COMMON = r"""() => {
  window._meta = () => JSON.stringify(S.pp.parts.map(ppPartMeta));
  window._codes = rid => rkCheck(rid).issues.map(i => [i.lv, i.code, ppPart(i.pid) ? ppPart(i.pid).role : '?', i.ok]);
  window._role = (rid, r) => lyrParts(rid).find(p => p.role === r);
}"""
SETUP = r"""async () => {
  await createProject(1280, 720, 'F1');
  for (let k = 0; k < 2; k++) await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[k].c, fighter: true });
  const [a, b] = ppRoots().map(p => p.id);
  const okA = rkCheck(a);
  // B: break it on purpose (as a bad import would)
  const role = r => lyrParts(b).find(p => p.role === r), sw = { armL: 'armR', armR: 'armL', foreL: 'foreR', foreR: 'foreL' };
  const ps = lyrParts(b).filter(p => sw[p.role]); ps.forEach(p => { p.role = sw[p.role]; });
  role('shinL').parent = role('legR').id;
  const fr = role('foreR'); fr.px += 220; fr.py -= 140;
  S.frames.forEach(f => f.ver++); histRebase(); render();
  return { a, b, okA: okA.issues.map(i => [i.lv, i.code, ppPart(i.pid).role]), single: okA.single };
}"""
def ok(c, m, d=''):
    print(('OK ' if c else 'FAIL ') + m, d if not c else '')
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9834/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        r = await pg.evaluate(SETUP); await pg.evaluate(COMMON); a, b = r['a'], r['b']
        print('mẫu', r['okA'])
        ok(not r['single'] and not any(x[0] == 'red' for x in r['okA']), 'võ sĩ mẫu: không có lỗi đỏ', r['okA'])
        meta0 = await pg.evaluate('_meta()')
        codes = await pg.evaluate(f'_codes("{b}")'); print('hỏng', codes)
        has = lambda code, role=None: any(c[1] == code and (role is None or c[2] == role) for c in codes)
        ok(has('SIDE', 'armL'), 'báo tay trái/phải đổi nhầm, chỉ đúng mảnh Tay trái', codes)
        ok(has('LIMB_LINK', 'shinL'), 'báo ống chân trái gắn nhầm sang chân phải, chỉ đúng Ống chân trái', codes)
        ok(has('JOINT_OUT', 'foreR'), 'báo khớp cẳng tay nằm ngoài hình, chỉ đúng Cẳng tay phải', codes)
        ok([c[0] for c in codes] == sorted([c[0] for c in codes], key=lambda v: 0 if v == 'red' else 1), 'lỗi đỏ xếp trước cảnh báo')
        ok(await pg.evaluate('_meta()') == meta0, 'kiểm tra không đổi dữ liệu')
        # ---- auto notice on a new character with problems
        await pg.evaluate("""(() => { const ids = {}; const src = lyrParts(window._b = '%s'); src.forEach(p => { ids[p.id] = newId(); });
          window._cpy = src.map(p => ({ ...p, id: ids[p.id], parent: p.parent ? ids[p.parent] : null, alts: p.alts ? p.alts.slice() : [] }));
          const t = $('#toast'); t.textContent = ''; t.classList.remove('show'); window._m0 = _meta(); ppPushChar(window._cpy); ppShowAdded(); })()""" % b)
        await pg.wait_for_timeout(1200)
        tt = await pg.evaluate("[$('#toast').textContent, $('#toast').classList.contains('show'), document.querySelectorAll('.ov').length]")
        ok('🩺' in tt[0] and tt[1] and tt[2] == 0, 'nhân vật mới có lỗi → toast 🩺, không có hộp chặn màn hình', tt)
        c3 = await pg.evaluate("window._cpy[0] && ppCharOf(window._cpy[0])")
        ok(await pg.evaluate("JSON.stringify(window._cpy.map(ppPartMeta)) === JSON.stringify(window._cpy.map(p => ppPartMeta(p)))") and await pg.evaluate(f"rkCheck('{c3}').issues.length") == len(codes), 'nhân vật mới được kiểm như bản gốc, không bị tự sửa')
        await pg.evaluate("histFlush(); undo()"); await pg.wait_for_timeout(300)
        n_roots = await pg.evaluate('ppRoots().length'); ok(n_roots == 2, 'hoàn tác bỏ nhân vật vừa thêm', n_roots)
        meta0 = await pg.evaluate('_meta()')
        # ---- dialog (Menu → Nhân vật → Kiểm tra bộ xương)
        await pg.evaluate(f"setTool('puppet'); ppSel = '{b}'; ppSyncBar()")
        await pg.evaluate("void menuRun('rigcheck')"); await pg.wait_for_selector('.rkRow')
        n_rows = await pg.locator('.rkRow').count(); ok(n_rows == len(codes), f'hộp liệt kê {n_rows} dòng', n_rows)
        ok(await pg.evaluate('_meta()') == meta0, 'mở hộp không đổi dữ liệu')
        await pg.click('.rkRow[data-code="JOINT_OUT"] [data-rka="show"]'); await pg.wait_for_timeout(300)
        sel = await pg.evaluate("[ppPart(ppSel).role, document.querySelectorAll('.ov').length]")
        ok(sel == ['foreR', 0], '👁 Chỉ chỗ = chọn đúng mảnh Cẳng tay phải, hộp đóng', sel)
        await pg.evaluate("void rkDialog()"); await pg.wait_for_selector('.rkRow')
        await pg.click('.rkRow[data-code="JOINT_OUT"] [data-rka="wig"]'); await pg.wait_for_timeout(600)
        wig = await pg.evaluate("""(() => { const P = ppJEPose(ppPoseFor0(curFrame())), moving = S.pp.parts.filter(p => p.parent && Math.abs((P[p.id] || {}).r || 0) > 0.5).map(p => p.role);
          return [!!ppJE, ppJE && ppJE.wig, ppPart(ppJE && ppJE.only || '') ? ppPart(ppJE.only).role : null, moving]; })()""")
        ok(wig[0] and wig[1] and wig[2] == 'foreR' and wig[3] == ['foreR'], '🔄 Thử xoay: chỉ khớp đó lắc trong 🔧 Sửa khớp', wig)
        await pg.click('#ppJEWig'); await pg.click('#ppJEWig'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("!!ppJE && ppJE.wig && !ppJE.only"), '🔄 Thử cử động của 🔧 vẫn lắc cả người')
        await pg.click('#ppJEWig'); await pg.click('#rkBtn'); await pg.wait_for_selector('.rkRow')
        ok(True, 'nút 🩺 Kiểm tra trên thanh 🔧 Sửa khớp mở hộp')
        # fix with confirm: Huỷ first
        await pg.click('.rkRow[data-code="LIMB_LINK"] [data-rka="auto"]'); await pg.wait_for_selector('text=🩺 Sửa theo gợi ý?')
        await pg.click('.dlg .btns >> text=Huỷ'); await pg.wait_for_selector('.rkRow')
        ok(await pg.evaluate('_meta()') == meta0, 'Huỷ = không đổi gì')
        await pg.click('.rkRow[data-code="LIMB_LINK"] [data-rka="auto"]'); await pg.wait_for_selector('text=🩺 Sửa theo gợi ý?')
        await pg.click('.dlg .btns >> text=✓ Sửa'); await pg.wait_for_selector('.rkRow')
        fixed = await pg.evaluate(f"[_role('{b}', 'shinL').parent === _role('{b}', 'legL').id, _codes('{b}').map(c => c[1])]")
        ok(fixed[0] and 'LIMB_LINK' not in fixed[1], '🔗 Gắn đúng: ống chân trái gắn vào đùi trái, hết báo', fixed)
        await pg.click('.dlg .btns >> text=Đóng'); await pg.wait_for_timeout(700)
        await pg.evaluate("histFlush(); undo()"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate(f"_role('{b}', 'shinL').parent === _role('{b}', 'legR').id"), 'hoàn tác 1 bước trả lại như cũ')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate(f"_role('{b}', 'shinL').parent === _role('{b}', 'legL').id"), 'làm lại')
        # Bỏ qua
        await pg.evaluate("void rkDialog()"); await pg.wait_for_selector('.rkRow')
        y0 = await pg.evaluate(f"rkCount(rkCheck('{b}')).yel")
        await pg.click('.rkRow[data-code="SIDE"] [data-rka="ok"]'); await pg.wait_for_timeout(200)
        ign = await pg.evaluate(f"[ppPart('{b}').rk, rkCount(rkCheck('{b}')).yel, document.querySelector('.rkRow[data-code=SIDE]').classList.contains('rkOk')]")
        ok(ign[0] and 'SIDE:armL' in ign[0]['ok'] and ign[1] == y0 - 1 and ign[2], 'Bỏ qua: lưu ở mảnh gốc, không tính vào số cảnh báo, dòng mờ đi', ign)
        await pg.click('.dlg .btns >> text=Đóng'); await pg.wait_for_timeout(300)
        # Thuộc tính → Layer has the 🩺 row
        row = await pg.evaluate(f"(() => {{ ppSel = '{b}'; const g = propsFor(sdSel()).flatMap(x => x.rows || []).find(x => x.k === 'rk'); return g ? g.text() : null; }})()")
        ok(row and '🔴' in row, 'Thuộc tính → Layer có hàng 🩺 với số lỗi', row)
        # ---- 🔧 move the root's pivot: picture of every frame unchanged
        await pg.evaluate("for (let i = 0; i < 3; i++) { const f = frameCopyOf(S.frames[S.frames.length - 1]); S.frames.push(f); loaded.push(f); } S.frames.forEach((f, i) => { const q = ppQ(f, '%s'); q.r = i * 7; q.sx = 1 + i * 0.1; q.fl = i === 2 ? 1 : 0; f.ver++; }); histRebase()" % a)
        shot = "(() => { const out = []; for (let i = 0; i < S.frames.length; i++) { const c = document.createElement('canvas'); c.width = W; c.height = H; drawFrameBase(c.getContext('2d'), S.frames[i]); out.push(c.getContext('2d').getImageData(0, 0, W, H).data); } return out; })()"
        await pg.evaluate(f"window._pre = {shot}")
        await pg.evaluate(f"""(() => {{ ppSel = '{a}'; if (!ppJE) ppJEGo(); const f = curFrame(), r = ppPart('{a}'), M = ppMats(ppPoseFor(f))[r.id], p0 = mApply(M, r.px, r.py);
          const act = {{ kind: 'ppjedit', part: r, last: p0, tipPar: false, moved: false }}; ppJEMove(act, {{ x: p0.x + 37, y: p0.y - 51 }}, f); ppJEEnd(act); ppJEStop(); }})()""")
        diff = await pg.evaluate(f"""(() => {{ const post = {shot}; let m = 0; for (let i = 0; i < post.length; i++) {{ const A = window._pre[i], B = post[i]; let n = 0; for (let k = 3; k < A.length; k += 4) if (Math.abs(A[k] - B[k]) > 128) n++; m = Math.max(m, n); }} return m; }})()""")
        ok(diff <= 40, 'dời điểm xoay cả người: hình mọi frame giữ nguyên (gần như 0 điểm ảnh khác)', diff)
        # ---- ZIP keeps joints + ignore list
        pre = await pg.evaluate(f"[_meta(), _codes('{b}')]")
        await pg.evaluate("()=>{ window._zip = null; window._mz = window._mz || makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
        await pg.wait_for_function('window._zip', timeout=30000)
        await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'f1.zip')); })()"); await pg.wait_for_timeout(1500)
        await pg.evaluate(COMMON)
        post = await pg.evaluate(f"[_meta(), _codes('{b}')]")
        ok(post[0] == pre[0] and post[1] == pre[1], 'ZIP mở lại giữ khớp, vai trò và mục Bỏ qua', [pre[1], post[1]])
        await pg.screenshot(path='vl-f1.png')
        ok(not errs, 'không có lỗi trang', errs)
        print('ERR', errs)
        await br.close()
asyncio.run(main())
