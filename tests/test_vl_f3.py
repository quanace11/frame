import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, math
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9836'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL F3] 🧍 IK toàn thân (docs/giai-doan-2-vo-thuat.md, F3), kéo bằng chuột thật trên khung ở chế độ Kéo để IK.
#   - kéo bàn tay quá tầm: tay duỗi, thân nghiêng, hông dịch, bàn tay tới đúng chỗ; xương không dài ra
#   - kéo về gần: thân về như lúc đầu kéo (không dính dáng nghiêng)
#   - rất xa: nghiêng ≤ 35°, dịch ≤ 0,18 chiều cao, báo Ngoài tầm
#   - 📌 2 bàn chân: hông dịch mà bàn chân đứng yên (≤ 2 px)
#   - tắt 🧍 Cả thân với: chỉ tay duỗi, thân không đổi
#   - nhân vật khác tỉ lệ (to 1,6×) cũng với tới; mục tiêu đi qua sát vai: khuỷu không đổi phía, không giật
#   - mỗi lần kéo = 1 bước hoàn tác
COMMON = r"""() => {
  window._scr = (x, y) => { const m = viewMat(), r = view.getBoundingClientRect(); return { x: (m[0] * x + m[2] * y + m[4]) / DPR + r.left, y: (m[1] * x + m[3] * y + m[5]) / DPR + r.top }; };
  window._g = rid => { const f = curFrame(), M = ppMats(ppPoseFor0(f)), of = r => lyrParts(rid).find(p => p.role === r), up = of('armR'), lo = of('foreR'), t = ppTipOf(lo), w = (p, x, y) => mApply(M[p.id], x, y);
    const S0 = w(up, up.px, up.py), E = w(lo, lo.px, lo.py), Hd = w(lo, t.x, t.y), feet = ['shinL', 'shinR'].map(r => { const p = of(r), q = ppTipOf(p); return w(p, q.x, q.y); });
    const torso = of('torso'), P = ppPoseFor0(f);
    return { S: S0, E, H: Hd, L1: Math.hypot(E.x - S0.x, E.y - S0.y), L2: Math.hypot(Hd.x - E.x, Hd.y - E.y), cross: (E.x - S0.x) * (Hd.y - E.y) - (E.y - S0.y) * (Hd.x - E.x),
      lean: ((P[torso.id] || {}).r || 0), rootDx: ((P[rid] || {}).dx || 0), feet, h: (() => { const b = ppBoxOf(f, rid); return b.y1 - b.y0; })() }; };
}"""
def ok(c, m, d=''):
    print(('OK ' if c else 'FAIL ') + m, d if not c else '')
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9836/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        rid = await pg.evaluate("""async () => { await createProject(1280, 720, 'F3'); await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[0].c, fighter: true });
          const rid = ppRoots()[0].id; S.frames[0].pp[rid] = { ...(S.frames[0].pp[rid] || {}), dx: -250 }; histRebase(); setTool('puppet'); ppSel = rid; ppSyncBar(); render(); return rid; }""")
        await pg.evaluate(COMMON)
        await pg.click('[data-ppd="ik"]'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("$('#wbBtn').classList.contains('on') && WB.on"), 'nút 🧍 Cả thân với bật sẵn')
        async def drag(pts, steps=8):
            a = await pg.evaluate(f"_scr({pts[0][0]}, {pts[0][1]})"); await pg.mouse.move(a['x'], a['y']); await pg.mouse.down()
            for x, y in pts[1:]:
                b = await pg.evaluate(f"_scr({x}, {y})"); await pg.mouse.move(b['x'], b['y'], steps=steps)
            await pg.mouse.up(); await pg.wait_for_timeout(200)
        async def drag_record(pts, steps=6):
            a = await pg.evaluate(f"_scr({pts[0][0]}, {pts[0][1]})"); await pg.mouse.move(a['x'], a['y']); await pg.mouse.down(); rec = []
            for x, y in pts[1:]:
                b = await pg.evaluate(f"_scr({x}, {y})"); await pg.mouse.move(b['x'], b['y'], steps=steps); rec.append(await pg.evaluate(f"_g('{rid}')"))
            await pg.mouse.up(); await pg.wait_for_timeout(200); return rec
        g0 = await pg.evaluate(f"_g('{rid}')"); R = g0['L1'] + g0['L2']
        hand = (g0['H']['x'] - 2 * (g0['H']['x'] - g0['E']['x']) / max(1, g0['L2']), g0['H']['y'] - 2 * (g0['H']['y'] - g0['E']['y']) / max(1, g0['L2']))
        hand = ((g0['E']['x'] + g0['H']['x'] * 3) / 4, (g0['E']['y'] + g0['H']['y'] * 3) / 4)   # bấm trên cẳng tay, gần bàn tay
        T1 = (g0['S']['x'] + R * 1.3, g0['S']['y'] + R * 0.1)
        await pg.evaluate("ppSel = null")
        n0 = await pg.evaluate("undoStack.length")
        await drag([hand, T1])
        g1 = await pg.evaluate(f"_g('{rid}')")
        miss = math.hypot(g1['H']['x'] - T1[0], g1['H']['y'] - T1[1])
        print('g0', {k: g0[k] for k in ('lean', 'rootDx', 'L1', 'L2')}, 'g1', {k: g1[k] for k in ('lean', 'rootDx', 'L1', 'L2')}, 'miss', round(miss, 1))
        ok(abs(g1['L1'] - g0['L1']) < 0.5 and abs(g1['L2'] - g0['L2']) < 0.5, 'xương giữ nguyên chiều dài')
        ok(abs(g1['lean'] - g0['lean']) > 3 and miss < 6, f'kéo quá tầm 1,3×: thân nghiêng {g1["lean"] - g0["lean"]:.1f}°, bàn tay tới đúng chỗ (lệch {miss:.1f} px)', [g1['lean'], miss])
        ok(await pg.evaluate("undoStack.length") == n0 + 1, 'mỗi lần kéo = 1 bước hoàn tác')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        gu = await pg.evaluate(f"_g('{rid}')"); ok(abs(gu['lean'] - g0['lean']) < 0.01 and abs(gu['H']['x'] - g0['H']['x']) < 0.5, 'hoàn tác: về dáng cũ')
        # back in reach during the same drag → body comes back
        near = (g0['S']['x'] + R * 0.7, g0['S']['y'] + R * 0.3)
        await drag([hand, T1, near])
        g2 = await pg.evaluate(f"_g('{rid}')")
        ok(abs(g2['lean'] - g0['lean']) < 0.5 and abs(g2['rootDx'] - g0['rootDx']) < 0.5 and math.hypot(g2['H']['x'] - near[0], g2['H']['y'] - near[1]) < 3, 'kéo ra xa rồi về gần trong 1 lần kéo: thân về như lúc đầu', [g2['lean'], g2['rootDx']])
        await pg.evaluate("undo()")
        # very far: limits + note
        await pg.evaluate("$('#toast').textContent = ''")
        T3 = (g0['S']['x'] + R * 4, g0['S']['y'] - R * 0.5)
        await drag([hand, T3])
        g3 = await pg.evaluate(f"_g('{rid}')"); note = await pg.evaluate("$('#toast').textContent")
        ok(abs(g3['lean'] - g0['lean']) <= 35.01 and abs(g3['rootDx'] - g0['rootDx']) <= 0.18 * g0['h'] + 0.5 and 'Ngoài tầm' in note, f'rất xa: nghiêng ≤ 35°, dịch ≤ 0,18 chiều cao, báo Ngoài tầm', [g3['lean'], g3['rootDx'] - g0['rootDx'], note])
        await pg.evaluate("undo()")
        # feet pinned
        await pg.evaluate(f"(() => {{ const f = curFrame(); for (const r of ['shinL', 'shinR']) {{ const p = lyrParts('{rid}').find(q => q.role === r); if (!jlPinned(f, p)) jlPinToggle(p, f); }} ppSel = null; }})()")
        gp = await pg.evaluate(f"_g('{rid}')")
        T4 = (g0['S']['x'] + R * 2.0, g0['S']['y'] + R * 0.2)
        await drag([hand, T4])
        g4 = await pg.evaluate(f"_g('{rid}')")
        fd = max(math.hypot(g4['feet'][k]['x'] - gp['feet'][k]['x'], g4['feet'][k]['y'] - gp['feet'][k]['y']) for k in range(2))
        ok(abs(g4['rootDx'] - gp['rootDx']) > 3 and fd <= 2, f'📌 2 bàn chân: hông dịch {g4["rootDx"] - gp["rootDx"]:.1f} px, bàn chân lệch {fd:.2f} px', [g4['rootDx'], fd])
        await pg.evaluate("undo(); undo(); undo()"); await pg.wait_for_timeout(200)
        # off
        await pg.click('#wbBtn'); ok(not await pg.evaluate('WB.on'), 'tắt 🧍 Cả thân với')
        g5a = await pg.evaluate(f"_g('{rid}')"); await drag([hand, T1]); g5 = await pg.evaluate(f"_g('{rid}')")
        ok(abs(g5['lean'] - g5a['lean']) < 0.01 and abs(g5['rootDx'] - g5a['rootDx']) < 0.01, 'tắt: thân và hông không đổi, chỉ tay duỗi')
        await pg.evaluate("undo()"); await pg.click('#wbBtn')
        # a smooth path that passes close to the shoulder: the elbow never flips side, no jumps
        path = [hand] + [(g0['S']['x'] + R * (0.85 - 0.75 * math.sin(math.pi * k / 10)), g0['S']['y'] + R * (0.35 - 0.6 * k / 10)) for k in range(11)]
        last = path[-1]; path += [(last[0] + (g0['S']['x'] + R * 1.25 - last[0]) * u / 6, last[1] + (g0['S']['y'] - R * 0.2 - last[1]) * u / 6) for u in range(1, 7)]
        rec = await drag_record(path, steps=4)
        bent = [r for r in rec if abs(r['cross']) > 0.05 * r['L1'] * r['L2']]
        sides = set(1 if r['cross'] > 0 else -1 for r in bent)
        jump = max(abs(rec[k + 1]['lean'] - rec[k]['lean']) for k in range(len(rec) - 1))
        ok(len(sides) <= 1 and jump < 12, f'mục tiêu đi sát vai rồi ra xa: khuỷu không đổi phía, thân không giật (bước lớn nhất {jump:.1f}°)', [sides, jump])
        await pg.evaluate("undo()")
        # another size
        rid2 = await pg.evaluate("""async () => { await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[1].c, fighter: true }); const r2 = ppRoots().find(r => r.id !== '%s'); const q = ppQ(S.frames[0], r2.id); q.sx = 1.6; q.sy = 1.6; q.dx = (q.dx || 0) + 200; S.frames[0].ver++; histRebase(); ppSel = null; render(); return r2.id; }""" % rid)
        await pg.evaluate("document.querySelectorAll('.ov .btns button').forEach(b => { if (/Từ frame này|Hủy|Huỷ|Đóng/.test(b.textContent)) b.click(); })"); await pg.wait_for_timeout(300)
        h0 = await pg.evaluate(f"_g('{rid2}')"); R2 = h0['L1'] + h0['L2']
        hand2 = ((h0['E']['x'] + h0['H']['x'] * 3) / 4, (h0['E']['y'] + h0['H']['y'] * 3) / 4); T6 = (h0['S']['x'] + R2 * 1.25, h0['S']['y'] + R2 * 0.1)
        await drag([hand2, T6]); h1 = await pg.evaluate(f"_g('{rid2}')")
        m6 = math.hypot(h1['H']['x'] - T6[0], h1['H']['y'] - T6[1])
        ok(m6 < 6 and abs(h1['L1'] - h0['L1']) < 0.5, f'nhân vật to 1,6×: bàn tay tới chỗ (lệch {m6:.1f} px), xương không dài ra', m6)
        await pg.screenshot(path='vl-f3.png')
        ok(not errs, 'không có lỗi trang', errs)
        print('ERR', errs)
        await br.close()
asyncio.run(main())
