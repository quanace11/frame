import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9842'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL H1] Cấu trúc hoàn chỉnh của một đòn: lực từng lượt (🪶 Nhẹ / ✊ Vừa / 💥 Mạnh) đổi nhịp chuẩn bị, tích lực, dừng
# hình, dư lực và sức va chạm; ↪ Nối thẳng bỏ thu thế, lượt sau bắt đầu từ dư lực; đổi tốc độ không đổi điểm chạm;
# mỗi chiêu mặc định đủ rõ khi tắt hiệu ứng (read.swing ≥ 30°); hộp thoại có ô Lực + Nối.
SETUP = r"""async ([o]) => {
  await createProject(1280, 720, 'H1');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id);
  for (const id of [a, b]) ppOffSet(f, id, 0);
  await stgSet({ hy: 288, ry: 590, on: { [a]: 1, [b]: 1 } }, S.frames);
  const place = (id, x, y) => { const v = stgXZH(f, id), q = ppQ(f, id); q.dx = (q.dx || 0) + x - v.ft.x; q.dy = (q.dy || 0) + y - v.ft.y; };
  place(a, W / 2 - 0.06 * W / 2, 590); place(b, W / 2 + 0.06 * W / 2, 590);
  histRebase(); window._ab = [a, b];
  const n = await fcApply({ a, b, beats: o.beats, dur: o.dur || 80, fx: true, hitMs: 0, lock: true, reach: 'step', rh: { on: true, pre: 1, wind: 1, rel: 1, fol: 1, rec: 1, stop: 1 } });
  const ix = id => S.frames.findIndex(g => g.id === id);
  return { n, total: S.frames.length,
    phases: FC_OUT.phases.map(x => ({ f: x.f, nx: x.nx, stop: x.stop, read: x.read, len: Object.fromEntries(Object.entries(x.ph).map(([k, v]) => [k, v.length])),
      ids: Object.fromEntries(Object.entries(x.ph).map(([k, v]) => [k, v.map(ix)])) })),
    hits: FC_OUT.events.filter(e => e.kind === 'hit' || e.kind === 'block').map(e => ({ x: +e.x.toFixed(1), y: +e.y.toFixed(1), s: +e.strength.toFixed(3), dur: S.frames[ix(e.frameId)].dur })) };
}"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9842/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        run = lambda beats, dur=80: pg.evaluate(SETUP, [{'beats': beats, 'dur': dur}])
        # 1. nhẹ / vừa / mạnh: nhịp khác nhau
        R = {}
        for f in ['light', 'mid', 'heavy']:
            R[f] = await run([{'by': 'a', 'atk': 'punch', 're': 'hit', 'f': f}])
            print(f, json.dumps({k: R[f][k] for k in ['phases', 'hits']}, ensure_ascii=False))
        L = {f: R[f]['phases'][0]['len'] for f in R}
        ok(L['light']['wind'] <= L['mid']['wind'] < L['heavy']['wind'], f'tích lực: nhẹ ≤ vừa < mạnh {[L[f]["wind"] for f in R]}')
        ok(L['light']['pre'] + L['light']['rel'] < L['heavy']['pre'] + L['heavy']['rel'], 'chuẩn bị + phát lực: mạnh dài hơn nhẹ')
        ok(L['light']['fol'] < L['heavy']['fol'], 'dư lực: mạnh dài hơn nhẹ')
        st = {f: R[f]['phases'][0]['stop'] for f in R}
        ok(st['light'] < st['mid'] < st['heavy'], f'dừng hình: nhẹ < vừa < mạnh {st}')
        ok([R[f]['hits'][0]['dur'] for f in R] == [80 + 80 * st[f] for f in R], 'frame trúng dài thêm đúng số hình dừng')
        sv = [R[f]['hits'][0]['s'] for f in R]
        ok(sv[0] < sv[1] <= sv[2], f'sức va chạm gửi cho D tăng theo lực {sv}')
        # 2. tốc độ không đổi điểm chạm
        pts = []
        for dur in [60, 80, 110]:
            r = await run([{'by': 'a', 'atk': 'punch', 're': 'hit', 'f': 'heavy'}], dur); h = r['hits'][0]; pts.append((h['x'], h['y']))
        ok(max(abs(x - pts[0][0]) + abs(y - pts[0][1]) for x, y in pts) < 0.5, f'đổi tốc độ, điểm chạm giữ nguyên {pts}')
        # 3. ↪ Nối thẳng: bỏ thu thế, lượt sau bắt đầu ngay sau dư lực
        two = lambda nx: [{'by': 'a', 'atk': 'punch', 're': 'block', 'nx': nx}, {'by': 'a', 'atk': 'kick', 're': 'hit'}]
        r0, r1 = await run(two('0')), await run(two('1'))
        p0, p1 = r1['phases']
        ok(r0['phases'][0]['len']['rec'] > 0 and p0['len']['rec'] == 0 and p0['nx'], f'nối thẳng: lượt 1 không thu thế ({r0["phases"][0]["len"]} → {p0["len"]})')
        ok(r1['total'] < r0['total'], f'nối thẳng: ngắn hơn ({r0["total"]} → {r1["total"]} frame)')
        last = max(i for v in p0['ids'].values() for i in v); first = min(i for v in p1['ids'].values() for i in v if v)
        ok(first - last <= 3, f'lượt sau bắt đầu ngay sau dư lực (frame {last} → {first})')
        r = await run([{'by': 'a', 'atk': 'punch', 're': 'hit', 'nx': '1'}])
        ok(r['phases'][0]['len']['rec'] > 0, 'lượt cuối luôn thu thế (không có lượt sau để nối)')
        # 4. mỗi chiêu mặc định đủ rõ khi tắt hiệu ứng
        atks = await pg.evaluate('Object.keys(FC_ATK)')
        for atk in atks:
            r = await run([{'by': 'a', 'atk': atk, 're': 'hit'}])
            rd = r['phases'][0]['read'] if r['phases'] else None
            ok(rd and rd['ok'] and (rd['swing'] >= 30 or rd['move'] >= 0.05), f'{atk}: đủ rõ khi tắt hiệu ứng {rd}')
        # 5. hộp thoại: ô Lực + Nối, lưu
        await pg.evaluate(SETUP.replace("const n = await fcApply", "return 0; const n = await fcApply"), [{'beats': []}])
        await pg.evaluate("setTool('puppet'); void fcDialog()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('.fcBeat select[data-fck="f"]').count() >= 1 and await pg.locator('.fcBeat select[data-fck="nx"]').count() >= 1, 'hộp thoại có ô Lực + Nối')
        await pg.select_option('.fcBeat select[data-fck="f"] >> nth=0', 'heavy')
        await pg.screenshot(path='vl_h1_dialog.png')
        await pg.evaluate('FC_OUT = { steps: [], events: [] }')   # FC_OUT cũ (3 lượt ở phần 3) không được tính là xong
        await pg.click('.dlg .btns >> text=✓ Tạo trận đánh')
        await pg.wait_for_function('FC_OUT && FC_OUT.phases && FC_OUT.phases.length === 3', timeout=30000)
        sv = await pg.evaluate("JSON.parse(localStorage.getItem('fs-fight')).beats[0].f")
        ph = await pg.evaluate("FC_OUT.phases[0].f")
        ok(sv == 'heavy' and ph == 'heavy', f'hộp thoại: lưu lực {sv}, lượt {ph}')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
