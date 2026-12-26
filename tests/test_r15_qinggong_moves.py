import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9474'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R15] 🦅 Lao bổ xuống, 🌀 Lộn hai vòng, ☁️ Lơ lửng. Dựng thật trên 2 nhân vật (khung ngang mặt →, khung dọc mặt ←) rồi đo HÌNH TRÊN KHUNG
# (đã chiếu 🏟 sân khấu): cỡ người không đổi khi lộn ngược (mọi kiểu bay, cả giữa 2 frame lúc phát mượt), đáp đứng thẳng, đúng đường bay.
RUN = r"""async ([k, dir]) => {
  selectFrame(0); const rid = ppRoots()[0].id, u0 = undoStack.length, n0 = S.frames.length;
  const mid = M => { let x = 0, y = 0, n = 0; for (const p of kcParts(rid)) { const c = tgCenter(p), q = mApply(M[p.id], c.x, c.y); x += q.x; y += q.y; n++; } return { x: x / n, y: y / n }; };
  const row = (pose, lip) => { const M = ppMats(stgTag({ ...pose }, lip)); return { s: Math.hypot(M[rid][0], M[rid][1]), ...mid(M), r: (pose[rid] || {}).r || 0 }; };
  const tall = kcTall(S.frames[0], rid), r = await kcJump(rid, { k, dir }); histFlush();
  const fr = r.addedFrames, rows = fr.map((f, j) => ({ ph: r.plan[j].ph, ...row(f.pp, f.lip) }));
  const half = fr.slice(0, -1).map(f => row(ppPoseAt(S.frames.indexOf(f), f.dur / 2000), f.lip).s);
  const legs = fr.map(f => { const M = kcM(f), t = kcShins(rid).map(s => kcTip(f, s, M).y); return Math.abs(t[0] - t[1]) / tall; });
  const out = { rows, half, legs, tall, du: undoStack.length - u0 };
  await undo(); out.back = S.frames.length === n0; return out;
}"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9474/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        for name, w, h, opt, d in (('võ sĩ, ngang, →', 1280, 720, '{ ...kitOpt, c: 0, fighter: true }', 1), ('cầu thủ, dọc, ←', 1080, 1920, '{ ...kitOpt, c: 2 }', -1)):
            await pg.evaluate("(async () => { await createProject(%d, %d, 'R15'); await kitAdd(%s); const f = curFrame(), id = ppRoots()[0].id; ppOffSet(f, id, 0); fcShift(f, id, W * 0.5 - fcX(f, id), 0); histRebase(); })()" % (w, h, opt))
            R = {}
            for k in await pg.evaluate('Object.keys(KC_KINDS)'):
                x = R[k] = await pg.evaluate(RUN, [k, d]); rows = x['rows']; s0 = rows[0]['s']; air = [r for r in rows if r['ph'] == 'air']
                ok(x['du'] == 1 and x['back'], f'{name} · {k}: 1 bước hoàn tác')
                off, mid = (max(abs(s / s0 - 1) for s in q) for q in ([r['s'] for r in rows], x['half']))
                ok(off < 0.02 and mid < 0.12, f'{name} · {k}: cỡ người không đổi suốt cú bay (lệch {off * 100:.1f}%, giữa 2 frame {mid * 100:.1f}%)')
                last = (air[-1]['r'] + 180) % 360 - 180
                ok(abs(last) < 60, f'{name} · {k}: sắp đáp thì người đã gần thẳng ({last:.0f}°)')
                step = max(abs(b['r'] - a['r']) for a, b in zip(air, air[1:]))
                ok(step < 150, f'{name} · {k}: mỗi frame xoay < 150° nên phát mượt đi đúng chiều ({step:.0f}°)')
            T = R['dive']['tall']
            # 🌀 đủ 2 vòng, một chiều
            rs = [r['r'] * d for r in R['spin']['rows'] if r['ph'] == 'air']
            ok(all(b > a for a, b in zip(rs, rs[1:])) and rs[-1] > 660, f'{name} · 🌀 xoay một chiều gần 2 vòng ({rs[-1]:.0f}°)')
            # 🦅 đỉnh ở nửa đầu, chúi đầu theo hướng mặt, rơi nhanh dần
            a = [r for r in R['dive']['rows'] if r['ph'] == 'air']; pk = min(range(len(a)), key=lambda j: a[j]['y'])
            fall = [n['y'] - m['y'] for m, n in zip(a[pk:], a[pk + 1:])]
            ok(pk < len(a) / 2 and fall[-1] > 1.5 * fall[0], f'{name} · 🦅 lên nhanh (đỉnh {pk + 1}/{len(a)}), rơi nhanh dần')
            ok(max(r['r'] * d for r in a[pk:]) > 50 and a[0]['r'] * d < 10, f'{name} · 🦅 chúi đầu > 50° lúc lao xuống')
            # ☁️ treo: hơn nửa thời gian ở gần đỉnh, có nhấp nhô, không trôi ngang, hai chân lệch nhau
            a = [r for r in R['hover']['rows'] if r['ph'] == 'air']; top = min(r['y'] for r in a); hold = [r for r in a if r['y'] - top < 0.06 * T]
            ok(len(hold) >= len(a) / 2, f'{name} · ☁️ treo trên không {len(hold)}/{len(a)} hình')
            ok(max(r['y'] for r in hold) - top > 0.005 * T and max(r['r'] for r in a) - min(r['r'] for r in a) > 3, f'{name} · ☁️ nhấp nhô + đung đưa nhẹ')
            ok(max(r['x'] for r in a) - min(r['x'] for r in a) < 0.06 * T, f'{name} · ☁️ tại chỗ')
            ok(R['hover']['legs'][2 + len(a) // 2] > 0.02, f'{name} · ☁️ hai chân thả lệch nhau')
        print('ERR', errs)
        await br.close()
        if errs: raise SystemExit(1)
asyncio.run(main())
