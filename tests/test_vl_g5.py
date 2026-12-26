# Frame VL G5 · Chuyển động phụ và độ trễ: ⚖ dồn trọng lượng giữa 2 chân (mới, trong 😌 Tự sống động) + kiểm tra chung với
# 🫁 thở / 🍃 đung đưa / 🎐 chuyển động phụ (E7): bàn chân đứng yên khi hông dời, tua tới cùng 1 thời điểm luôn cùng dáng,
# phát lặp không cộng dồn, tắt riêng từng mục, nhân vật không có chân thì ⚖ không làm gì, khung đang sửa đứng yên.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9852'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
# dáng sống động ở thời điểm phim t (frame i): gốc, hông, 2 bàn chân, thân
AT = r"""((rid, i, t) => { alClock = { i, t }; try {
  const P = alPose(ppPoseFor0(S.frames[i])), M = ppMats(P), parts = lyrParts(rid), R = ppPart(rid);
  const tip = r => { const p = parts.find(q => q.role === r); return p ? mApply(M[p.id], ...(q => [q.x, q.y])(ppTipOf(p))) : null; };
  const hip = mApply(M[rid], R.px, R.py), tor = parts.find(p => p.role === 'torso') || R;
  return { hip: [hip.x, hip.y], fL: tip('shinL'), fR: tip('shinR'), r: (P[rid] || {}).r || 0, sy: (P[tor.id] || {}).sy || 1 };
} finally { alClock = null; } })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9852/index.html'); await pg.wait_for_timeout(1000)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        # layer 1 mảnh (không chân), thêm khi mới có 1 frame (không hiện hộp hỏi hiện ở frame nào)
        one = await pg.evaluate("""(async () => { const c = document.createElement('canvas'); c.width = 60; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 60, 160);
          const before = new Set(ppRoots().map(p => p.id)); await imgToLayer(c, null); return (ppRoots().find(p => !before.has(p.id)) || {}).id || null; })()""")
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet'); for (let k = 0; k < 9; k++) addFrame(); S.frames.forEach(f => { f.dur = 500; if (f.lip && f.lip.off) { f.lip = { ...f.lip }; delete f.lip.off; } }); selectFrame(0)})()"); await pg.wait_for_timeout(800)
        rid = await pg.evaluate(f"lyrOrder().map(p => p.id).find(id => id !== '{one}')")
        # ---- 1. ⚖ bật riêng: hông qua lại, bàn chân đứng yên
        await pg.evaluate(f"alSet(ppPart('{rid}'), {{ ws: 1, lv: 3, seed: 5 }})")
        base = await pg.evaluate(f"(() => {{ alClock = null; const P = ppPoseFor0(S.frames[0]), M = ppMats(P), R = ppPart('{rid}'); const h = mApply(M['{rid}'], R.px, R.py); return [h.x, h.y]; }})()")
        await pg.evaluate(f"alSet(ppPart('{rid}'), null)"); f0 = await pg.evaluate(f"{AT}('{rid}', 0, 0)"); f0 = (f0['fL'], f0['fR'])
        await pg.evaluate(f"alSet(ppPart('{rid}'), {{ ws: 1, lv: 3, seed: 5 }})")
        xs, slip = [], 0
        for k in range(33):
            t = k * 0.2; r = await pg.evaluate(f"{AT}('{rid}', 0, {t})")
            xs.append(r['hip'][0] - base[0])
            for a, c in ((f0[0], r['fL']), (f0[1], r['fR'])): slip = max(slip, abs(a['x'] - c['x']), abs(a['y'] - c['y']))
        check('⚖ hông dời qua lại (cả 2 phía)', max(xs) > 3 and min(xs) < -3, (round(min(xs), 1), round(max(xs), 1)))
        check('⚖ bàn chân đứng yên', slip < 1.5, round(slip, 2))
        # chân vẫn dính khớp
        gap = await pg.evaluate(f"""(() => {{ alClock = {{ i: 0, t: 1.6 }}; try {{ const P = alPose(ppPoseFor0(S.frames[0])), M = ppMats(P); let g = 0;
          for (const p of lyrParts('{rid}')) if (p.parent) {{ const u = mApply(M[p.id], p.px, p.py), v = mApply(M[p.parent], p.px, p.py); g = Math.max(g, Math.hypot(u.x - v.x, u.y - v.y)); }} return g; }} finally {{ alClock = null; }} }})()""")
        check('khớp không hở', gap < 0.5, gap)
        # ---- 2. mức: Nhiều > Ít
        await pg.evaluate(f"alSet(ppPart('{rid}'), {{ ws: 1, lv: 1, seed: 5 }})")
        lo = max([abs((await pg.evaluate(f"{AT}('{rid}', 0, {k * 0.2})"))['hip'][0] - base[0]) for k in range(33)])
        check('mức Ít < Nhiều', lo < max(abs(v) for v in xs) * 0.6, (round(lo, 1), round(max(abs(v) for v in xs), 1)))
        # ---- 3. tua tới cùng thời điểm = cùng dáng; phát lặp lại không cộng dồn
        await pg.evaluate(f"alSet(ppPart('{rid}'), {{ ws: 1, br: 1, sw: 1, lv: 2, seed: 5 }})")
        both = [await pg.evaluate(f"{AT}('{rid}', 0, {k * 0.2})") for k in range(33)]
        drift = max(abs(sample[key][axis] - foot[axis]) for sample in both
                    for key,foot in zip(('fL','fR'),f0) for axis in ('x','y'))
        check('thở + đung đưa + dồn trọng lượng không trượt chân', drift < 1.5, drift)
        a1 = await pg.evaluate(f"{AT}('{rid}', 3, 1.7)")
        for k in [8, 0, 5, 9, 2]: await pg.evaluate(f"{AT}('{rid}', {k}, 0.3)")
        a2 = await pg.evaluate(f"{AT}('{rid}', 3, 1.7)")
        check('tua đi tua lại: cùng dáng', json.dumps(a1, sort_keys=True) == json.dumps(a2, sort_keys=True))
        loop = []
        for n in range(3):
            await pg.evaluate("selectFrame(0)")
            loop.append(await pg.evaluate(f"{AT}('{rid}', 4, 2.1)"))
        check('phát lặp 3 lần: không cộng dồn', len({json.dumps(x, sort_keys=True) for x in loop}) == 1)
        # ---- 4. tắt riêng từng mục
        def same(a, c): return abs(a['hip'][0] - c['hip'][0]) < 1e-6 and abs(a['sy'] - c['sy']) < 1e-9 and abs(a['r'] - c['r']) < 1e-9
        await pg.evaluate(f"alSet(ppPart('{rid}'), {{ br: 1, lv: 2, seed: 5 }})")
        only_br = await pg.evaluate(f"{AT}('{rid}', 0, 1.3)")
        check('chỉ thở: hông ngang + góc không đổi, thân phồng', abs(only_br['hip'][0] - base[0]) < 1e-6 and only_br['r'] == 0 and abs(only_br['sy'] - 1) > 1e-4, only_br)
        check('thở: bàn chân vẫn trên sàn', abs(only_br['fL']['y'] - f0[0]['y']) < 0.5 and abs(only_br['fR']['y'] - f0[1]['y']) < 0.5, (only_br['fL'], f0[0]))
        await pg.evaluate(f"alSet(ppPart('{rid}'), {{ ws: 1, lv: 2, seed: 5 }})")
        only_ws = await pg.evaluate(f"{AT}('{rid}', 0, 1.3)")
        check('⚖: bàn chân vẫn trên sàn', abs(only_ws['fL']['y'] - f0[0]['y']) < 0.5, (only_ws['fL'], f0[0]))
        check('chỉ ⚖: thân không phồng, không nghiêng', abs(only_ws['sy'] - 1) < 1e-9 and abs(only_ws['r']) < 1e-9 and abs(only_ws['hip'][0] - base[0]) > 0.5, only_ws)
        await pg.evaluate(f"alSet(ppPart('{rid}'), null)")
        off = await pg.evaluate(f"{AT}('{rid}', 0, 1.3)")
        check('tắt hết = đúng dáng gốc', abs(off['hip'][0] - base[0]) < 1e-6 and abs(off['sy'] - 1) < 1e-9)
        # ---- 5. chỉ áp cho mảnh có dữ liệu phù hợp: layer 1 mảnh (không chân) thì ⚖ không làm gì
        if one:
            await pg.evaluate(f"alSet(ppPart('{one}'), {{ ws: 1, lv: 3, seed: 2 }})")
            q = await pg.evaluate(f"(() => {{ alClock = {{ i: 0, t: 1.6 }}; try {{ return JSON.stringify(alPose(ppPoseFor0(S.frames[0]))['{one}'] || {{}}) === JSON.stringify(ppPoseFor0(S.frames[0])['{one}'] || {{}}); }} finally {{ alClock = null; }} }})()")
            check('layer không có chân: ⚖ bỏ qua', q)
        else: check('layer 1 mảnh tạo được', False)
        # ---- 6. khung đang sửa đứng yên (không alClock)
        await pg.evaluate(f"alSet(ppPart('{rid}'), {{ ws: 1, br: 1, sw: 1, lv: 3, seed: 5 }})")
        still = await pg.evaluate(f"(() => {{ alClock = null; return JSON.stringify(alPose(ppPoseFor0(S.frames[0]))) === JSON.stringify(ppPoseFor0(S.frames[0])); }})()")
        check('khung đang sửa đứng yên', still)
        # ---- 7. hộp thoại có ô ⚖, 1 lần hoàn tác
        await pg.evaluate(f"alSet(ppPart('{rid}'), null); histFlush && histFlush(); ppSel = '{rid}'; void alDialog()"); await pg.wait_for_timeout(300)
        check('hộp thoại có ⚖ Dồn trọng lượng', await pg.locator('[data-alk="ws"]').count() == 1)
        await pg.click('[data-alk="ws"]'); await pg.click('.dlg .btns >> text=✓ Áp + xem thử'); await pg.wait_for_timeout(900)
        await pg.evaluate("stopPlay()")
        check('lưu ws', await pg.evaluate(f"!!(ppPart('{rid}').alive && ppPart('{rid}').alive.ws)"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('hoàn tác 1 bước', await pg.evaluate(f"!(ppPart('{rid}').alive && ppPart('{rid}').alive.ws)"))
        await b.close()
    print('FAILS', fails)
    print('ERR', errs if not fails else errs + ['FAIL: ' + ', '.join(fails)])
asyncio.run(main())
