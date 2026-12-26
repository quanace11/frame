import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9843'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL H2] Tương tác giữa hai nhân vật: 🎯 nhắm Mặt / Thân / Chân trúng đúng mảnh; đỡ chạm đúng tay hoặc vũ khí đang cầm;
# hụt = không trúng; người kia không phản ứng trước lúc chạm; né / đỡ sớm 0–3 hình + kiểm tra né thoát; 🔄 Tính lại sau khi dời
# người (1 bước undo, lưu cùng dự án); đòn không chạm được thì FC_OUT.advice có lời đề xuất; hộp thoại có ô Nhắm + Sớm.
SETUP = r"""async ([o]) => {
  await createProject(1280, 720, 'H2');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id);
  for (const id of [a, b]) ppOffSet(f, id, 0);
  await stgSet({ hy: 288, ry: 590, on: { [a]: 1, [b]: 1 } }, S.frames);
  const place = (id, x, y) => { const v = stgXZH(f, id), q = ppQ(f, id); q.dx = (q.dx || 0) + x - v.ft.x; q.dy = (q.dy || 0) + y - v.ft.y; };
  place(a, W / 2 - o.gap * W / 2, 590); place(b, W / 2 + o.gap * W / 2, o.footB || 590);
  if (o.sword) {   // B cầm kiếm ở tay phía trước (tay phải khi quay sang trái)
    await assetToLayer('prop', 'sword'); const sw = ppRoots().find(p => p.id !== a && p.id !== b).id;
    await prHold(sw, lyrParts(b).find(p => p.role === 'foreR').id); window._sw = sw;
  }
  histRebase(); histFlush(); window._ab = [a, b]; window._u0 = undoStack.length;
  if (o.noRun) return 0;
  return await fcApply({ a, b, beats: o.beats, dur: 80, fx: true, hitMs: 0, lock: o.lock !== false, reach: o.reach || 'step' });
}"""
INFO = r"""(n) => {
  const [a, b] = window._ab, ix = id => S.frames.findIndex(g => g.id === id);
  return { n, total: S.frames.length, advice: FC_OUT.advice || [],
    ev: FC_OUT.events.map(e => ({ k: e.kind, i: ix(e.frameId), part: e.targetPartId ? (ppPart(e.targetPartId).role || (e.targetPartId === window._sw ? 'sword' : '?')) : null, x: e.x, y: e.y, lead: e.lead, clear: e.clear, reason: e.reason })) };
}"""
# lần đầu tư thế thân trên của B (tay, đầu) khác frame 0 (chân do khoá chân trụ giải lại, không phải phản ứng)
MOVE = r"""() => { const b = window._ab[1], parts = lyrParts(b).filter(p => p.parent && !/^(leg|shin)[LR]$/.test(p.role)), f0 = S.frames[0];
  for (let i = 1; i < S.frames.length; i++) { const f = S.frames[i]; if (parts.some(p => Math.abs(((f.pp[p.id] || {}).r || 0) - ((f0.pp[p.id] || {}).r || 0)) > 0.5)) return i; } return -1; }"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9843/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        async def run(o):
            n = await pg.evaluate(SETUP, [{'gap': 0.06, **o}]); return await pg.evaluate(INFO, n)
        # 1. nhắm đúng bộ phận
        for atk, tg, want in [('punch', 'head', ['head']), ('punch', 'torso', ['torso']), ('kick', 'legs', ['legL', 'legR', 'shinL', 'shinR'])]:
            r = await run({'beats': [{'by': 'a', 'atk': atk, 're': 'hit', 'tg': tg}]})
            h = [e for e in r['ev'] if e['k'] == 'hit']
            print(atk, tg, r['ev'], r['advice'])
            ok(len(h) == 1 and h[0]['part'] in want, f'{atk} nhắm {tg}: trúng {h[0]["part"] if h else None}')
        # 2. đỡ chạm đúng tay đỡ / vũ khí
        r = await run({'beats': [{'by': 'a', 'atk': 'punch', 're': 'block'}]})
        bl = [e for e in r['ev'] if e['k'] == 'block']
        ok(len(bl) == 1 and bl[0]['part'] in ('foreL', 'foreR', 'armL', 'armR'), f'đỡ tay không: chạm tay đỡ ({bl[0]["part"] if bl else None})')
        r = await run({'sword': 1, 'beats': [{'by': 'a', 'atk': 'punch', 're': 'block'}]})
        bl = [e for e in r['ev'] if e['k'] == 'block']
        ok(len(bl) == 1 and bl[0]['part'] == 'sword', f'đỡ bằng kiếm: chạm vào kiếm ({bl[0]["part"] if bl else None}) {r["advice"]}')
        # 3. đánh vào khoảng không thì không ai bị trúng; 8. có lời đề xuất
        r = await run({'gap': 0.4, 'reach': 'miss', 'beats': [{'by': 'a', 'atk': 'punch', 're': 'hit'}]})
        ok([e['k'] for e in r['ev']] == ['swing', 'miss'] and r['advice'] and r['advice'][0]['reason'] == 'reach' and 'Bước tới' in r['advice'][0]['text'], f'xa quá tầm: hụt, không trúng, có đề xuất {r["advice"]}')
        mv = await pg.evaluate(MOVE); dbg = await pg.evaluate("(i) => i < 0 ? null : lyrParts(window._ab[1]).filter(p => p.parent).map(p => [p.role, +(((S.frames[i].pp[p.id] || {}).r || 0) - ((S.frames[0].pp[p.id] || {}).r || 0)).toFixed(2)])", mv)
        ok(mv == -1, f'hụt: người kia không phản ứng {mv} {dbg}')
        r = await run({'footB': 430, 'beats': [{'by': 'a', 'atk': 'punch', 're': 'hit'}]})
        ok(r['advice'] and r['advice'][0]['reason'] == 'z' and 'độ sâu' in r['advice'][0]['text'], f'lệch độ sâu: có đề xuất {r["advice"]}')
        # 4. không phản ứng trước lúc chạm
        r = await run({'beats': [{'by': 'a', 'atk': 'punch', 're': 'hit'}]})
        hi = [e['i'] for e in r['ev'] if e['k'] == 'hit'][0]; mv = await pg.evaluate(MOVE)
        ok(mv >= hi, f'trúng đòn: người kia bắt đầu phản ứng ở frame {mv}, lúc chạm {hi}')
        # 5. né sớm
        firsts = {}
        for ld in [0, 2]:
            r = await run({'beats': [{'by': 'a', 'atk': 'punch', 're': 'dodge', 'ld': str(ld)}]})
            d = [e for e in r['ev'] if e['k'] == 'dodge'][0]; firsts[ld] = (await pg.evaluate(MOVE)) - d['i']
            ok(d['lead'] == ld and d['clear'] is True, f'né sớm {ld}: lead {d["lead"]}, thoát {d["clear"]}')
        ok(firsts[2] == firsts[0] - 2, f'né sớm 2 hình: bắt đầu né sớm hơn đúng 2 hình ({firsts})')
        # 6. dời người kia rồi 🔄 Tính lại
        r0 = await run({'gap': 0.06, 'beats': [{'by': 'a', 'atk': 'punch', 're': 'hit', 'tg': 'torso'}, {'by': 'b', 'atk': 'kick', 're': 'block'}]})
        fid = await pg.evaluate('S.frames[1].fc && S.frames[1].fc.id && S.frames[1].fc.d ? S.frames[1].fc.id : null')
        ok(fid and await pg.evaluate(f"S.frames.slice(1).every(f => f.fc && f.fc.id === '{fid}')"), 'mọi frame của trận được đánh dấu f.fc')
        h0 = [e for e in r0['ev'] if e['k'] == 'hit'][0]
        await pg.evaluate("(() => { const f = S.frames[0], q = ppQ(f, window._ab[1]); q.dx = (q.dx || 0) + 50; histFlush(); window._u1 = undoStack.length; window._n1 = S.frames.length; })()")
        n = await pg.evaluate(f"fcRebuild('{fid}')")
        r1 = await pg.evaluate(INFO, n); h1 = [e for e in r1['ev'] if e['k'] == 'hit'][0]
        print('rebuild', h0, h1, r1['total'])
        ok(n > 0 and h1['part'] == 'torso' and h1['x'] - h0['x'] > 20, f'tính lại: vẫn trúng Thân, chỗ chạm dời theo người kia ({h0["x"]:.0f} → {h1["x"]:.0f})')
        ok(await pg.evaluate(f"S.frames.slice(1).every(f => f.fc && f.fc.id === '{fid}') && !!S.frames[1].fc.d"), 'tính lại: giữ id trận')
        ok(await pg.evaluate('histFlush(), undoStack.length - window._u1') == 1, 'tính lại = 1 bước hoàn tác')
        await pg.evaluate('undo()'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate('S.frames.length === window._n1'), 'hoàn tác: về trận cũ')
        await pg.evaluate('redo()'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("(async () => { const id = curProjId; await saveProject(); await createProject(640, 360, 'khác'); await openProject(id); return S.frames[1].fc && !!S.frames[1].fc.d; })()"), 'mở lại dự án: còn dấu trận')
        # 7. hộp thoại: ô nhắm + sớm, nút tính lại
        await pg.evaluate("selectFrame(2); setTool('puppet'); void fcDialog()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('.fcBeat select[data-fck="tg"]').count() >= 1 and await pg.locator('.fcBeat select[data-fck="ld"]').count() >= 1, 'hộp thoại có ô Nhắm + Né sớm')
        ok(await pg.locator('#fcRe').count() == 1, 'đứng trên frame của trận: có nút 🔄 Tính lại')
        await pg.screenshot(path='vl_h2_dialog.png')
        nb = await pg.evaluate('S.frames.length'); await pg.click('#fcRe'); await pg.wait_for_timeout(2500)
        ok(await pg.locator('#fcRe').count() == 0 and await pg.evaluate(f'S.frames.length') > 1, 'bấm 🔄 Tính lại: hộp đóng, trận dựng lại')
        print('ERR', errs)
        await br.close()
asyncio.run(main())
