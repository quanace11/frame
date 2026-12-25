import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9839'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL G1] 🧘 Thư viện tư thế (docs/giai-doan-2-vo-thuat.md, G1).
#   - 15 tư thế có sẵn, mỗi tư thế có ảnh xem trước vẽ đúng nhân vật đang chọn
#   - áp = 1 bước hoàn tác, đúng góc tay chân, chân vẫn trên mặt đất (≤ 1 px), áp 2 lần không đổi; nằm = thân ngang
#   - lật trái/phải; chỉ thân trên (chân giữ nguyên góc) / chỉ thân dưới (tay giữ nguyên); 🔒 giữ tay phải; 📌 bàn chân ghim đứng yên
#   - ⭐ lưu tư thế của tôi từ nhân vật A rồi áp cho nhân vật B (khác dự án vẫn còn: localStorage); xoá được
#   - frame ☑ chọn nhiều: áp cho cả các frame đó trong 1 bước
SETUP = r"""async () => {
  localStorage.removeItem('fs-poselib'); localStorage.removeItem('fs-pbopt');
  await createProject(1280, 720, 'G1');
  for (let k = 0; k < 2; k++) await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[k].c, fighter: true });
  const [a, b] = ppRoots().map(p => p.id);
  window._abs = rid => Object.fromEntries(Object.entries(ppCurAbs(curFrame(), rid)).map(([k, v]) => [k, Math.round(v * 10) / 10]));
  window._low = rid => pbLowest(rid, ppPoseFor0(curFrame()));
  window._O = (o = {}) => ({ part: 'all', mir: 0, lock: [], ...o });
  window._tip = (rid, r) => { const p = lyrParts(rid).find(x => x.role === r), M = ppMats(ppPoseFor0(curFrame())), t = ppTipOf(p); return mApply(M[p.id], t.x, t.y); };
  window._pp = rid => JSON.stringify(lyrParts(rid).map(p => { const q = (curFrame().pp || {})[p.id] || {}; return [q.r || 0, q.dx || 0, q.dy || 0, q.sy == null ? 1 : q.sy].map(v => Math.round(v * 1000) / 1000); }));
  return { a, b, n: PB_POSES.length, names: PB_POSES.map(x => x[1]) };
}"""
def ok(c, m, d=''):
    print(('OK  ' if c else 'FAIL'), m, '' if c else d)
    if not c: FAILS.append(m)
FAILS = []
def near(a, b, t=3): return abs(((a - b + 180) % 360) - 180) <= t
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9839/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        r = await pg.evaluate(SETUP); a, b = r['a'], r['b']
        need = ['Đứng bình thường', 'khoanh tay', 'tấn', 'Thủ thế', 'rút kiếm', 'gậy một tay', 'gậy hai tay', 'thiền', 'Cúi chào', 'Quỳ', 'Ngã', 'Nằm', 'bật nhảy', 'Lơ lửng', 'Tiếp đất']
        ok(r['n'] == 15 and all(any(n in x for x in r['names']) for n in need), '15 tư thế có sẵn theo danh sách G1', r['names'])
        await pg.evaluate(f"ppSel = '{a}'")
        await pg.evaluate('histFlush()'); g0 = await pg.evaluate(f"_low('{a}')"); u0 = await pg.evaluate('undoStack.length')
        await pg.evaluate(f"pbApply('b:tan', _O(), '{a}')")
        A = await pg.evaluate(f"_abs('{a}')"); g1 = await pg.evaluate(f"_low('{a}')")
        ok(near(A['legL'], 135) and near(A['legR'], 45) and near(A['shinL'], 95) and near(A['shinR'], 85), 'Đứng tấn: đúng góc đùi / ống chân', A)
        ok(abs(g1 - g0) <= 1, f'chân vẫn trên mặt đất ({g0:.1f} → {g1:.1f})')
        ok(await pg.evaluate('undoStack.length') == u0 + 1, '1 bước hoàn tác')
        P1 = await pg.evaluate(f"_pp('{a}')"); await pg.evaluate(f"pbApply('b:tan', _O(), '{a}')")
        ok(await pg.evaluate(f"_pp('{a}')") == P1, 'áp 2 lần không đổi (không cộng dồn)')
        await pg.evaluate(f"pbApply('b:bow', _O(), '{a}')"); await pg.evaluate(f"pbApply('b:bow', _O(), '{a}')")
        tr = await pg.evaluate(f"(curFrame().pp['{a}'] || {{}}).r"); ok(abs(tr - 22) < 0.5, 'Cúi chào 2 lần: thân vẫn 22° (tuyệt đối)', tr)
        await pg.evaluate(f"pbApply('b:lie', _O(), '{a}')"); A = await pg.evaluate(f"_abs('{a}')"); gl = await pg.evaluate(f"_low('{a}')")
        ok(near(A['legL'], 180, 5) and near(A['armL'], 176, 6) and abs(gl - g0) <= 1, f'Nằm: thân ngang, tay chân dọc theo thân, nằm trên đất ({gl:.1f})', A)
        await pg.evaluate(f"pbApply('b:float', _O(), '{a}')"); gf = await pg.evaluate(f"_low('{a}')"); h = await pg.evaluate(f"pbHeight('{a}')")
        ok(g0 - gf > 0.15 * h, f'Lơ lửng: lên khỏi mặt đất {g0 - gf:.0f} px', (g0, gf, h))
        # mirror
        await pg.evaluate(f"pbApply('b:guard', _O({{ mir: 1 }}), '{a}')"); A = await pg.evaluate(f"_abs('{a}')")
        ok(near(A['armL'], 205) and near(A['foreL'], 255) and near(A['legR'], 72) and near(A['legL'], 112), 'Lật: tay trái làm việc của tay phải (180° − góc, thân nghiêng phía kia 5°)', A)
        # top / bottom
        await pg.evaluate(f"pbApply('b:tan', _O(), '{a}')"); L0 = await pg.evaluate(f"_abs('{a}')")
        await pg.evaluate(f"pbApply('b:cross', _O({{ part: 'top' }}), '{a}')"); A = await pg.evaluate(f"_abs('{a}')")
        ok(all(near(A[k], L0[k], 1) for k in ('legL', 'legR', 'shinL', 'shinR')) and near(A['foreR'], 172) and near(A['foreL'], 8), 'Thân trên: tay khoanh, chân giữ thế tấn', A)
        T0 = A; await pg.evaluate(f"pbApply('b:kneel', _O({{ part: 'bottom' }}), '{a}')"); A = await pg.evaluate(f"_abs('{a}')")
        sy = await pg.evaluate(f"(curFrame().pp[lyrParts('{a}').find(p => p.role === 'shinL').id] || {{}}).sy")
        ok(all(near(A[k], T0[k], 1) for k in ('armL', 'armR', 'foreL', 'foreR')) and sy and sy < 0.3, 'Thân dưới: quỳ, tay vẫn khoanh', (A, sy))
        # lock right arm
        await pg.evaluate(f"pbApply('b:stand', _O(), '{a}')"); await pg.evaluate(f"pbApply('b:staff1', _O(), '{a}')"); R0 = await pg.evaluate(f"_abs('{a}')")
        await pg.evaluate(f"pbApply('b:cheer' in {{}} ? '' : 'b:fall', _O({{ lock: ['armR'] }}), '{a}')"); A = await pg.evaluate(f"_abs('{a}')")
        ok(near(A['armR'], R0['armR'], 1) and near(A['foreR'], R0['foreR'], 1) and not near(A['armL'], R0['armL'], 10), '🔒 Giữ tay phải: tay phải đúng như cũ (cả khi thân ngã nghiêng)', (R0, A))
        # 📌 pinned foot
        await pg.evaluate(f"pbApply('b:stand', _O(), '{a}')"); await pg.evaluate(f"(() => {{ const s = lyrParts('{a}').find(p => p.role === 'shinL'); ppQ(curFrame(), s.id).pin = 1; }})()")
        t0 = await pg.evaluate(f"_tip('{a}', 'shinL')"); await pg.evaluate(f"pbApply('b:guard', _O(), '{a}')"); t1 = await pg.evaluate(f"_tip('{a}', 'shinL')")
        ok(((t0['x'] - t1['x']) ** 2 + (t0['y'] - t1['y']) ** 2) ** 0.5 <= 1.5, '📌 bàn chân ghim đứng yên', (t0, t1))
        await pg.evaluate(f"(() => {{ const s = lyrParts('{a}').find(p => p.role === 'shinL'); delete ppQ(curFrame(), s.id).pin; }})()")
        # ⭐ my pose: A → B
        await pg.evaluate(f"pbApply('b:guard', _O(), '{a}')"); await pg.evaluate(f"(() => {{ const hd = lyrParts('{a}').find(p => p.role === 'foreR'); ppQ(curFrame(), hd.id).r += 25; }})()")
        SA = await pg.evaluate(f"_abs('{a}')")
        e = await pg.evaluate(f"pbSave('Thế riêng', '{a}').then(e => e && e.id)")
        ok(bool(e) and await pg.evaluate("JSON.parse(localStorage.getItem('fs-poselib')).length") == 1, '⭐ lưu tư thế của tôi (theo máy)')
        await pg.evaluate(f"pbApply('m:{e}', _O(), '{b}')"); SB = await pg.evaluate(f"_abs('{b}')")
        ok(all(near(SA[k], SB[k], 2) for k in SA), 'tư thế của tôi áp cho nhân vật khác: cùng góc tay chân', (SA, SB))
        # ☑ two frames
        await pg.evaluate("insertFrames(S.cur + 1, [frameCopyOf(curFrame())]); ppRetween(); buildStrip()")
        await pg.wait_for_timeout(200)
        await pg.evaluate("msel.clear(); S.frames.slice(0, 2).forEach(f => msel.add(f.id))"); u1 = await pg.evaluate('undoStack.length')
        n = await pg.evaluate(f"pbApply('b:zen', _O(), '{b}')")
        both = await pg.evaluate(f"S.frames.slice(0, 2).map(f => Math.round(ppCurAbs(f, '{b}').legL))")
        ok(n == 2 and all(near(v, 165) for v in both) and await pg.evaluate('undoStack.length') == u1 + 1, 'frame ☑: áp cho 2 frame trong 1 bước', (n, both))
        await pg.evaluate("msel.clear(); selectFrame(0)")
        # dialog
        await pg.evaluate(f"setTool('puppet'); ppSel = '{a}'; ppSyncBar(); void menuRun('poselib')"); await pg.wait_for_selector('.pbCard')
        await pg.wait_for_timeout(1500)
        cards = await pg.locator('.pbCard').count()
        blank = await pg.evaluate("[...document.querySelectorAll('.pbCard canvas')].filter(c => { const d = c.getContext('2d').getImageData(0, 0, 96, 96).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200) n++; return n < 50; }).length")
        ok(cards == 16 and blank == 0, f'hộp: {cards} thẻ (15 + 1 của tôi), mỗi thẻ có ảnh xem trước nhân vật', (cards, blank))
        await pg.screenshot(path='vl-g1.png')
        u2 = await pg.evaluate('undoStack.length'); await pg.click('.pbCard[data-pb="b:prejump"]'); await pg.wait_for_timeout(800)
        A = await pg.evaluate(f"_abs('{a}')"); ok(near(A['legL'], 128) and await pg.evaluate('undoStack.length') == u2 + 1, 'chạm thẻ = áp tư thế (1 bước hoàn tác)', A)
        await pg.click('[data-pbx]'); await pg.wait_for_timeout(500)
        ok(await pg.locator('.pbCard').count() == 15 and await pg.evaluate("JSON.parse(localStorage.getItem('fs-poselib')).length") == 0, '🗑 xoá tư thế của tôi')
        await pg.click('.ov .btns button')
        ok(await pg.evaluate("FEATURES.some(f => f.id === 'poselib') && !!$('#pbBtn')"), '🔎 tìm được + nút 🧘 ở tab Tạo dáng')
        print('ERR', errs)
        await br.close()
        if FAILS or errs: sys.exit(1)
asyncio.run(main())
