import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9874'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL I1] 📚 Kho động tác dùng chung (docs/giai-doan-2-vo-thuat.md, I1).
#   - 100 động tác, 10 nhóm đúng số lượng kế hoạch, không trùng, không có 2 động tác chỉ khác tốc độ / lật
#   - mỗi động tác có hình xem trước chuyển động, tìm không dấu, tab nhóm
#   - dùng được trên 2 nhân vật khác tỉ lệ (góc tay/chân màn hình như nhau), không NaN
#   - biên độ / lực / hướng / tốc độ, 💾 lưu phiên bản vào ⭐ Của tôi, dùng + xoá phiên bản, 1 bước hoàn tác
SETUP = r"""async () => {
  localStorage.removeItem('fs-mxv'); localStorage.removeItem('fs-mlib');
  Object.assign(MX, { g: 'base', sel: null, sp: 'mid', part: 'all', amp: 1, str: 1, mir: false });
  await createProject(1280, 720, 'I1');
  await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[0].c, fighter: true });
  await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[1].c, fighter: true });
  const [A, B] = ppRoots().map(p => p.id);
  // B = khác tỉ lệ: to hơn 1,4 lần, thân dài thêm 30 %
  const f = curFrame(); ppQ(f, B).sx = 1.4; ppQ(f, B).sy = 1.4; ppQ(f, B).dx = (ppQ(f, B).dx || 0) + 300;
  const tor = lyrParts(B).find(p => p.role === 'torso'); if (tor && tor.id !== B) ppQ(f, tor.id).sy = 1.3;
  setTool('puppet'); ppSel = A; ppSyncBar();
  window._A = A; window._B = B;
  window._abs = (pose, ch) => ppCurAbs({ pp: pose }, ch);
  return { A, B, n: S.frames.length };
}"""
def ok(c, m, d=''):
    print(('OK  ' if c else 'FAIL'), m, '' if c else d)
    if not c: FAILS.append(m)
FAILS = []
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9874/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        await pg.evaluate(SETUP); await pg.wait_for_timeout(300)
        # --- 100 moves, 10 groups ---
        g = await pg.evaluate("KD_GROUPS.slice(0, 10).map(x => [x[0], x[2].length])")
        ok([n for _, n in g] == [15, 10, 12, 10, 10, 12, 8, 8, 8, 7], 'số động tác mỗi nhóm đúng kế hoạch', g)
        ids = await pg.evaluate("KD_GROUPS.slice(0, 10).flatMap(x => x[2])")
        ok(len(ids) == 100 and len(set(ids)) == 100, f'tổng 100 động tác, không trùng id ({len(set(ids))})')
        miss = await pg.evaluate("KD_GROUPS.flatMap(x => x[2]).filter(id => !mxItem(id))")
        ok(not miss, 'mọi id đều có thẻ', miss)
        names = await pg.evaluate("KD_GROUPS.slice(0, 10).flatMap(x => x[2]).map(id => mxItem(id).name)")
        ok(len(set(names)) == 100, 'không có 2 động tác cùng tên', [n for n in names if names.count(n) > 1])
        same = await pg.evaluate("""(() => { const gs = KD_GROUPS.slice(0, 10).flatMap(x => x[2]).filter(id => id.startsWith('g:')).map(id => [id, JSON.stringify(GESTURES[id.slice(2)][1])]);
          const out = []; for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) if (gs[i][1] === gs[j][1]) out.push(gs[i][0] + '=' + gs[j][0]); return out; })()""")
        ok(not same, 'không có 2 động tác cùng dữ liệu (biến thể tốc độ / lật không tính)', same)
        # --- preview ---
        still = await pg.evaluate("""KD_GROUPS.slice(0, 10).flatMap(x => x[2]).filter(id => { const L = mxStates(id, false); if (L.length < 4) return true;
          return !L.some(s => Object.keys(MX_REST).some(r => Math.abs(s.a[r] - MX_REST[r]) > 4) || Math.abs(s.head) > 3 || Math.abs(s.torso) > 3 || Math.abs(s.dy) > 0.005 || Math.abs(s.dx) > 0.01); })""")
        ok(not still, 'mỗi động tác có hình xem trước chuyển động', still)
        # --- search ---
        s1 = await pg.evaluate("mxSearch('da vong')"); s2 = await pg.evaluate("mxSearch('kiếm')"); s3 = await pg.evaluate("mxSearch('trúng')")
        ok('g:roundhouse' in s1, 'tìm "da vong" ra Đá vòng cầu', s1)
        ok(len(s2) >= 6 and 'g:overhead_cut' in s2, f'tìm "kiếm" ra các chiêu kiếm ({len(s2)})', s2)
        ok('g:hit_face' in s3 and 'g:hit_gut' in s3, 'tìm có dấu "trúng" ra trúng đòn', s3)
        # --- every move on 2 characters of different proportions ---
        bad = await pg.evaluate("""(async () => { const bad = []; for (const id of KD_GROUPS.flatMap(x => x[2]).filter(id => id.startsWith('g:'))) for (const ch of [_A, _B]) {
            const r = await ppGesture(id.slice(2), { raw: 1, ch, dur: 0.08 }); if (!r || !r.poses || !r.poses.length) { bad.push(id + ':empty'); continue; }
            for (const P of r.poses) { const M = ppMats(P); if (Object.values(M).some(m => m.some(v => !Number.isFinite(v)))) { bad.push(id + ':nan'); break; } } } return bad; })()""")
        ok(not bad, 'mọi động tác chạy trên 2 nhân vật (khác tỉ lệ), không NaN', bad)
        diff = await pg.evaluate("""(async () => { let m = 0; for (const id of ['jab', 'side_kick', 'sky_rise', 'tiger_claw']) {
            const a = await ppGesture(id, { raw: 1, ch: _A }), b = await ppGesture(id, { raw: 1, ch: _B }), k = a.isKey.indexOf(true);
            const A = _abs(a.poses[k], _A), B = _abs(b.poses[k], _B);
            for (const r of ['armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR']) if (A[r] != null && B[r] != null) m = Math.max(m, Math.abs(((A[r] - B[r]) % 360 + 540) % 360 - 180)); } return m; })()""")
        ok(diff < 4, f'nhân vật khác tỉ lệ: góc tay/chân trên màn hình như nhau (lệch ≤ {diff:.1f}°)')
        # --- amplitude / strength / direction ---
        amp = await pg.evaluate("""(() => { const G = GESTURES.jab, k = 1, dev = g => Math.abs(wrapRad((g[1][k].a.armL - MX_REST.armL) * DEG) / DEG);
          return [dev(G), dev(mxVariantG(G, 1.4, 1)), dev(mxVariantG(G, 0.6, 1)), G[1][1].n, mxVariantG(GESTURES.hammer, 1, 1.5)[1][1].shake, GESTURES.hammer[1][1].shake]; })()""")
        ok(amp[1] > amp[0] * 1.3 and amp[2] < amp[0] * 0.7, f'biên độ Lớn / Nhỏ đổi độ vung tay ({amp[2]:.0f} < {amp[0]:.0f} < {amp[1]:.0f})')
        ok(amp[4] > amp[5], f'lực Mạnh: rung mạnh hơn ({amp[5]} → {amp[4]})')
        st = await pg.evaluate("""(() => { const G = GESTURES.uppercut; const n = g => g[1].reduce((s, k) => s + (k.sfx ? (k.n || 0) : 0), 0); return [n(G), n(mxVariantG(G, 1, 1.5)) <= n(G), n(mxVariantG(G, 1, 0.6)) >= n(G)]; })()""")
        ok(st[1] and st[2], 'lực Mạnh ra đòn nhanh hơn, Nhẹ chậm hơn')
        mir = await pg.evaluate("""(async () => { const a = await ppGesture('jab', { raw: 1, ch: _A, mir: false }), b = await ppGesture('jab', { raw: 1, ch: _A, mir: true }), k = a.isKey.indexOf(true);
          const A = _abs(a.poses[k], _A), B = _abs(b.poses[k], _A); return [A.armL, B.armR]; })()""")
        ok(abs(((mir[0] - (180 - mir[1])) % 360 + 540) % 360 - 180) < 4, '↔ Đổi hướng: tay kia đánh về phía bên kia', mir)
        # --- use one: 1 undo step, frames added ---
        n0 = await pg.evaluate("S.frames.length"); u0 = await pg.evaluate("histFlush(), undoStack.length")
        await pg.evaluate("(async () => { ppSel = _A; await mxUse('g:roundhouse'); stopPlay(); })()"); await pg.wait_for_timeout(200)
        n1 = await pg.evaluate("S.frames.length")
        ok(n1 > n0, f'✓ Dùng: thêm frame ({n0} → {n1})')
        ok(await pg.evaluate("histFlush(), undoStack.length") == u0 + 1, '1 bước hoàn tác')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("S.frames.length") == n0, 'hoàn tác: về như cũ')
        # --- 💾 versions ---
        await pg.evaluate("Object.assign(MX, { amp: 1.4, str: 1.5, sp: 'fast', mir: true })")
        v = await pg.evaluate("mxVerSave('g:hook')")
        ok(v and 'v:' + v['id'] in await pg.evaluate("mxGroupIds('mine')"), '💾 Lưu phiên bản: có trong ⭐ Của tôi', v)
        ok(v and 'biên độ lớn' in v['name'] and 'lực mạnh' in v['name'] and 'đổi hướng' in v['name'], 'tên phiên bản ghi rõ đã chỉnh gì', v and v['name'])
        await pg.evaluate("Object.assign(MX, { amp: 1, str: 1, sp: 'mid', mir: false })")
        pv = await pg.evaluate(f"(() => {{ const a = mxStates('v:{v['id']}'), b = mxStates('g:hook'); return [a.length, b.length, JSON.stringify(a) !== JSON.stringify(b)]; }})()")
        ok(pv[2], 'phiên bản xem trước khác bản gốc', pv)
        r = await pg.evaluate(f"""(async () => {{ ppSel = _A; const n = S.frames.length; await mxUse('v:{v['id']}'); stopPlay();
          const a = await ppGesture('hook', {{ raw: 1, ch: _A, mir: true, g: mxVariantG(GESTURES.hook, 1.4, 1.5) }}); return [S.frames.length - n, a.poses.length, a.dur]; }})()""")
        ok(r[0] == r[1] and r[0] > 0, f'dùng phiên bản = đúng động tác + biên độ + lực đã lưu ({r[0]} frame)', r)
        ok(await pg.evaluate("S.frames[S.cur + 1] ? S.frames[S.cur + 1].dur : 60") == 60, 'phiên bản giữ tốc độ Nhanh (60 ms / hình)')
        await pg.evaluate(f"mxVerDel('{v['id']}')")
        ok(f"v:{v['id']}" not in await pg.evaluate("mxGroupIds('mine')"), '✕ xoá phiên bản')
        # --- dialog ---
        await pg.evaluate("Object.assign(MX, { g: 'base', sel: null }); void mxDialog()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('[data-mxg]').count() == 13, f"{await pg.locator('[data-mxg]').count()} tab (10 nhóm + cảm xúc + ⭐ + 🎭)")
        ok(await pg.locator('#mxGrid [data-mxid]').count() == 15, 'tab Đứng, sinh hoạt: 15 thẻ')
        await pg.click('[data-mxg="hit"]'); await pg.wait_for_timeout(100)
        ok(await pg.locator('#mxGrid [data-mxid]').count() == 12, 'tab Trúng đòn, ngã: 12 thẻ')
        await pg.click('[data-mxid="g:knockback"]'); await pg.click('[data-mxa="1.4"]'); await pg.click('[data-mxf="1.5"]'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("MX.amp === 1.4 && MX.str === 1.5 && JSON.parse(localStorage.getItem('fs-mlib')).amp === 1.4"), 'chọn biên độ / lực: nhớ lại lần sau')
        await pg.screenshot(path='vl_i1_dialog.png')
        await pg.click('#mxSaveV'); await pg.wait_for_timeout(100)
        await pg.click('[data-mxg="mine"]'); await pg.wait_for_timeout(100)
        ok(await pg.locator('#mxGrid [data-mxdel]').count() == 1, 'thẻ phiên bản có nút ✕')
        await pg.click('#mxGrid [data-mxdel]'); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("mxVers().length") == 0, '✕ trong hộp thoại xoá phiên bản')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("mxLibItems('mo').length") >= 110, 'Kho → Chuyển động có đủ thẻ')
        print('ERR', errs)
        await br.close()
        if FAILS or errs: sys.exit(1)
asyncio.run(main())
