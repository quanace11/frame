import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9853'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL H4] 🤝 Nắm / túm / kéo: tay A dính vào 1 điểm trên B (lệch ≤ 3 px) từ frame này tới frame buông;
# ✊ nắm theo = tay A bám theo B đang di chuyển; 🫳 kéo = B bị tay A kéo đi; sau frame buông 2 người chuyển động độc lập
# (B ở lại chỗ bị kéo tới, không giật); cả việc = 1 bước hoàn tác; hộp thoại mở được.
SETUP = r"""async ([o]) => {
  await createProject(1280, 720, 'H4');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f0 = curFrame(), [a, b] = ppRoots().map(p => p.id);
  for (const id of [a, b]) ppOffSet(f0, id, 0);
  fcShift(f0, a, W / 2 - 45 - fcX(f0, a), 0); fcShift(f0, b, W / 2 + 45 - fcX(f0, b), 0);
  for (let k = 1; k < 24; k++) { await ensureLoaded(S.frames[S.frames.length - 1]); S.frames.push(frameCopyOf(S.frames[0], true)); }
  S.frames.forEach((f, i) => { f.pp = ppClone(f.pp || {}); for (const id of [a, b]) ppLayerSetKey(f, id, i === 0 || i === 23); });
  const L = S.frames[23];
  if (o.bMove) fcShift(L, b, o.bMove, 0);
  if (o.aMove) fcShift(L, a, o.aMove, 0);
  ppRetween(); buildStrip(); selectFrame(o.at); histRebase();
  window._ab = [a, b];
  return [a, b];
}"""
# vị trí gốc + đầu tay A + điểm nắm của B ở mọi frame
STATE = r"""(([a, b, sd, bs, spot]) => {
  const hand = grHand(a, sd), sp = grSpot(S.frames[0], b, spot, bs), R = ppPart(b);
  return S.frames.map(f => { const M = ppMats(ppPoseFor0(f)), h = grTipPt(f, hand, null), t = grW(f, sp.p, sp.pt), r = mApply(M[b], R.px, R.py);
    return { h: [h.x, h.y], t: [t.x, t.y], br: [r.x, r.y], e: Math.hypot(h.x - t.x, h.y - t.y) }; });
})"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9853/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        # ---- 1. ✊ nắm theo cổ tay, B đi sang phải 120 px trong lúc bị nắm
        a, b = await pg.evaluate(SETUP, [{'at': 2, 'bMove': 30}])
        before = await pg.evaluate(STATE, [a, b, 'R', 'L', 'wrist'])
        ppb = await pg.evaluate("JSON.stringify(S.frames.map(f => f.pp))")
        nu = await pg.evaluate("undoStack.length")
        res = await pg.evaluate(f"grApply({{ a: '{a}', b: '{b}', sd: 'R', bs: 'L', spot: 'wrist', k: 'hold', n: 10 }}).then(r => r && {{ err: r.err, errs: r.errs, to: r.to, from: r.from }})")
        print('hold', json.dumps(res))
        st = await pg.evaluate(STATE, [a, b, 'R', 'L', 'wrist'])
        ids = await pg.evaluate("S.frames.map(f => f.id)")
        ok(res and res['err'] <= 3, f"✊ nắm: lệch lớn nhất {res and res['err']} px ≤ 3")
        held = [st[i]['e'] for i in range(2, 12)]
        ok(max(held) <= 3, f"✊ đo lại từng frame 2–11: {max(held):.2f} px")
        ok(res['from'] == ids[2] and res['to'] == ids[11], 'frame buông = frame thứ 10 tính từ frame đầu')
        ok(st[11]['t'][0] - st[2]['t'][0] > 8, f"B vẫn đi (điểm nắm dời {st[11]['t'][0] - st[2]['t'][0]:.1f} px), tay A theo")
        ok(all(abs(st[i]['br'][0] - before[i]['br'][0]) < 2 for i in range(0, 12)) and abs(st[23]['br'][0] - before[23]['br'][0]) < 0.5, 'B đi gần đúng đường cũ (với tới được nên B gần như không bị kéo)')
        ok(max(st[i]['e'] for i in range(14, 24)) > 6, 'sau khi buông tay A không còn dính vào B')
        ok(all(abs(st[i]['h'][0] - before[i]['h'][0]) < 0.5 for i in (0, 1, 23)), 'frame trước đoạn nắm và keyframe sau không đổi')
        ok(await pg.evaluate("undoStack.length") == nu + 1, 'cả việc nắm = 1 bước hoàn tác')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("JSON.stringify(S.frames.map(f => f.pp))") == ppb, '↶ hoàn tác trả lại đúng dáng cũ')
        # ---- 2. ✊ nắm cổ áo khi đứng xa: B bị kéo lại phần còn thiếu, vẫn ≤ 3 px
        a, b = await pg.evaluate(SETUP, [{'at': 0, 'bMove': 0}])
        await pg.evaluate(f"fcShift(S.frames[0], '{b}', 160, 0); ppRetween()")
        res = await pg.evaluate(f"grApply({{ a: '{a}', b: '{b}', sd: 'R', bs: 'L', spot: 'collar', k: 'hold', n: 6 }}).then(r => r && {{ err: r.err }})")
        ok(res and res['err'] <= 3, f"✊ cổ áo xa quá tầm: lệch {res and res['err']} px ≤ 3")
        # ---- 3. 🫳 kéo: A lùi sang trái 140 px, B bị kéo theo tay A rồi buông
        a, b = await pg.evaluate(SETUP, [{'at': 2, 'aMove': -140}])
        before = await pg.evaluate(STATE, [a, b, 'R', 'L', 'wrist'])
        res = await pg.evaluate(f"grApply({{ a: '{a}', b: '{b}', sd: 'R', bs: 'L', spot: 'wrist', k: 'drag', n: 12 }}).then(r => r && {{ err: r.err, dragged: r.dragged }})")
        print('drag', json.dumps(res))
        st = await pg.evaluate(STATE, [a, b, 'R', 'L', 'wrist'])
        ok(res and res['err'] <= 3, f"🫳 kéo: lệch {res and res['err']} px ≤ 3")
        ok(max(st[i]['e'] for i in range(2, 14)) <= 3, '🫳 đo lại từng frame 2–13 ≤ 3 px')
        dh = st[13]['h'][0] - st[2]['h'][0]; db = st[13]['br'][0] - st[2]['br'][0]
        ok(dh < -30 and abs(db - dh) < 4, f"B đi theo tay A (tay {dh:.1f}, B {db:.1f})")
        ok(all(abs(st[i]['br'][0] - before[i]['br'][0]) < 0.5 for i in (0, 1)), 'B trước đoạn kéo không đổi')
        dx = res['dragged']['x']
        jump = abs((st[14]['br'][0] - st[13]['br'][0]) - (before[14]['br'][0] - before[13]['br'][0]))
        ok(jump < 1, f"buông: B ở lại chỗ bị kéo tới, không giật ({jump:.2f} px)")
        ok(abs(st[23]['br'][0] - (before[23]['br'][0] + dx)) < 0.5, 'sau khi buông B chuyển động như cũ, dời đúng đoạn bị kéo')
        ok(abs(st[23]['h'][0] - before[23]['h'][0]) < 0.5, 'A sau khi buông không đổi')
        a, b = await pg.evaluate(SETUP, [{'at': 2, 'aMove': -140}])
        ok(await pg.evaluate("""async ([a,b]) => {
          S.frames[18].scene = 'next'; histRebase();
          const w = ppPart(b), old = w.prop, h = grHand(a, 'R'); w.prop = true;
          const f = {pp:{[b]:{tgh:{id:h.id}}}};
          const held = grWeaponOf(a, f, h) === w; f.pp[b].tgh.bk = 1;
          const stowed = !grWeaponOf(a, f, h); w.prop = old;
          return held && stowed && !await grApply({a,b,n:20}) && !await grApply({a,b,n:3,wp:true}) && !await grApply({a,b:a,n:3});
        }""", [a,b]), 'kiểm tra tay cầm, vũ khí cất, cảnh và hai người khác nhau')
        before = await pg.evaluate(STATE, [a, b, 'R', 'L', 'wrist'])
        ok(await pg.evaluate("async ([a,b]) => !!await grApply({a,b,k:'drag',n:12})", [a,b]), 'kéo trong một cảnh')
        st = await pg.evaluate(STATE, [a, b, 'R', 'L', 'wrist'])
        ok(st[18:] == before[18:], 'kéo không dịch người ở cảnh sau')

        # ---- 4. hộp thoại
        await pg.evaluate("(() => { setTool('puppet'); grDialog(); return 0; })()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#grA').count() == 1 and await pg.locator('#grSp option').count() == 6, 'hộp thoại 🤝 có A, B, 6 chỗ nắm')
        await pg.click('.ov button:has-text("Huỷ")'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("fdSearch('keo nam').some(x => x.id === 'grab')"), '🔎 tìm thấy Nắm / túm / kéo')
        print('ERR', errs)
        await br.close()
        if errs: raise SystemExit(1)
asyncio.run(main())
