import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9855'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL H6] 👥 Đánh nhiều người: 1 đấu 2 / 1 đấu 3 chạy được; mỗi lượt đúng cặp; người chờ thủ thế (hông nhún) mà bàn chân
# đứng yên trừ lúc bước; người chờ không đứng chồng lên ai; trước / sau theo độ sâu; sửa 1 người ở 1 frame không đổi người khác;
# cả trận = 1 bước hoàn tác; hộp thoại mở được.
SETUP = r"""async ([n]) => {
  await createProject(1280, 720, 'H6');
  for (let k = 0; k < n; k++) await kitAdd({ ...kitOpt, c: k % 4, fighter: true });
  const f0 = curFrame(), ids = ppRoots().map(p => p.id);
  for (const id of ids) ppOffSet(f0, id, 0);
  const xs = [W / 2, W / 2 - 170, W / 2 + 170, W / 2 + 360], ys = [0, 0, 26, -20];
  ids.forEach((id, k) => fcShift(f0, id, xs[k] - fcX(f0, id), ys[k]));
  buildStrip(); selectFrame(0); histRebase();
  return ids;
}"""
# chỗ gốc, bàn chân (thế giới chưa chiếu) của mỗi người ở mọi frame
STATE = r"""(ids => S.frames.map(f => { const o = {}; for (const id of ids) { const M = kcM(f), r = ppPart(id), p = mApply(M[id], r.px, r.py);
  o[id] = { x: fcX(f, id), ry: p.y, ft: kcShins(id).map(s => { const t = kcTip(f, s, M); return [t.x, t.y]; }), tall: kcTall(f, id) }; } return o; }))"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
def check_idle(st, out, ids, tag):
    moved = steps = still = 0; dip = 0; close = 1e9
    for sp in out['spans']:
        for id in ids:
            if id in (sp['a'], sp['b']): continue
            fr = range(sp['from'], sp['to'] + 1)
            ys = [st[i][id]['ry'] for i in fr]; dip = max(dip, max(ys) - min(ys))
            for i in fr:
                d = max(abs(a[0] - b[0]) + abs(a[1] - b[1]) for a, b in zip(st[i][id]['ft'], st[i - 1][id]['ft']))
                if d < 0.6: still += 1
                else: steps += 1
                for o in ids:
                    if o == id or abs(max(t[1] for t in st[i][id]['ft']) - max(t[1] for t in st[i][o]['ft'])) >= 0.06 * 720: continue   # khác làn độ sâu = được đứng chồng (trước / sau)
                    c = abs(st[i][id]['x'] - st[i][o]['x']) / st[i][id]['tall']
                    if c < close: close = c; who = (i, ids.index(id), ids.index(o), round(st[i][id]['ft'][0][1]), round(st[i][o]['ft'][0][1]), sp['a'] == o or sp['b'] == o)
    print(tag, 'dip', round(dip, 2), 'still', still, 'steps', steps, 'closest', round(close, 3), who)
    ok(dip > 1, f'{tag}: người chờ nhún hông ({dip:.1f} px)')
    ok(still >= 2 * steps, f'{tag}: bàn chân người chờ đứng yên {still} frame, bước {steps} frame')
    ok(close > 0.3, f'{tag}: người chờ không chồng lên ai (gần nhất {close:.2f} × cao)')
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9855/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        # ---- 1. 1 đấu 2
        ids = await pg.evaluate(SETUP, [3]); h, e1, e2 = ids
        rows = [{'a': e1, 'b': h, 'atk': 'punch', 're': 'block'}, {'a': h, 'b': e1, 'atk': 'kick', 're': 'hit'},
                {'a': e2, 'b': h, 'atk': 'kick', 're': 'dodge'}, {'a': h, 'b': e2, 'atk': 'punch', 're': 'hit'}, {'a': h, 'b': e1, 'atk': 'punch', 're': 'fall'}]
        # Một lượt sai không được bị lọc âm thầm khiến trận chỉ chạy một phần.
        before_bad = await pg.evaluate("[S.frames.length, undoStack.length]")
        bad = await pg.evaluate("rows => gwApply({ rows }).then(r => r === null)", [rows[0], {'a': e1, 'b': h, 'atk': 'not-an-attack', 're': 'block'}])
        ok(bad and await pg.evaluate("[S.frames.length, undoStack.length]") == before_bad, 'lượt sai: từ chối toàn bộ, không thêm frame hoặc undo step')
        ppb = await pg.evaluate("JSON.stringify(S.frames.map(f => f.pp))"); n0 = await pg.evaluate("S.frames.length")
        nu = await pg.evaluate("undoStack.length")
        out = await pg.evaluate("rows => gwApply({ rows }).then(r => r && { spans: r.spans.map(s => ({ ...s })), end: r.end, i0: r.i0 })", rows)
        print('1v2', json.dumps(out))
        ok(out and len(out['spans']) == 5, '1 đấu 2: đủ 5 lượt')
        ok(all(s['a'] == r['a'] and s['b'] == r['b'] for s, r in zip(out['spans'], rows)), 'mỗi lượt đúng người đánh / người bị đánh (đổi mục tiêu giữa trận)')
        ok(all(out['spans'][k + 1]['from'] == out['spans'][k]['to'] + 1 for k in range(4)), 'các lượt nối liền nhau')
        n1 = await pg.evaluate("S.frames.length"); ok(n1 == n0 + out['end'] - out['i0'], f'thêm {n1 - n0} frame')
        st = await pg.evaluate(STATE, ids)
        check_idle(st, out, ids, '1v2')
        ok(await pg.evaluate("ids => S.frames.slice(1).every(f => { const s = stgOf(f); return s && stgOk(s) && ids.every(id => s.on[id]); })", ids), '🏟 sân khấu bật cho cả 3 người')
        ok(await pg.evaluate("ids => S.frames.slice(1).every(f => ids.every(id => ppLayerKey(f, id)))", ids), 'mọi frame của trận là keyframe của mọi người')
        # trước / sau theo độ sâu: người đứng thấp hơn trên màn hình (gần) vẽ sau
        order = await pg.evaluate("""ids => { const f = S.frames[S.frames.length - 1]; const P = ppPoseFor0(f), M = ppMats(P); stgApply(f, P, M);
          const o = stgOrder(lyrOrder().flatMap(r => lyrParts(r.id)).reverse(), M); const last = id => o.map(p => ppCharOf(p) || p.id).lastIndexOf(id);
          return ids.map(id => [kcFoot(f, id).y, last(id)]); }""", ids)
        print('order', order)
        srt = sorted(order); ok(all(srt[k][1] < srt[k + 1][1] for k in range(len(srt) - 1)), 'người gần (chân thấp hơn) vẽ sau người xa')
        ok(await pg.evaluate("undoStack.length") == nu + 1, 'cả trận = 1 bước hoàn tác')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(150)
        ppa = await pg.evaluate("JSON.stringify(S.frames.map(f => f.pp))")
        ok(await pg.evaluate("S.frames.length") == n0 and ppa == ppb, '↶ trả lại đúng như trước')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(150)
        # sửa 1 người ở 1 frame không đổi người khác
        k = out['spans'][2]['from'] + 2
        others = await pg.evaluate(f"""ids => {{ const b = JSON.stringify(S.frames.map(f => ids.slice(1).map(id => lyrParts(id).map(p => f.pp[p.id])))); const q = ppQ(S.frames[{k}], ids[0]); q.r = (q.r || 0) + 25; ppRetween();
          return b === JSON.stringify(S.frames.map(f => ids.slice(1).map(id => lyrParts(id).map(p => f.pp[p.id])))); }}""", ids)
        ok(others, 'sửa người 1 ở 1 frame: 2 người kia không đổi ở mọi frame')
        # ---- 2. 1 đấu 3 (theo mẫu của hộp thoại)
        ids = await pg.evaluate(SETUP, [4]); h = ids[0]
        rows = []
        for j, en in enumerate(ids[1:]): rows += [{'a': en, 'b': h, 'atk': 'punch', 're': 'block'}, {'a': h, 'b': en, 'atk': 'kick' if j % 2 else 'punch', 're': 'hit'}]
        out = await pg.evaluate("rows => gwApply({ rows }).then(r => r && { spans: r.spans.map(s => ({ ...s })), end: r.end, i0: r.i0 })", rows)
        ok(out and len(out['spans']) == 6, f"1 đấu 3: đủ 6 lượt")
        st = await pg.evaluate(STATE, ids)
        check_idle(st, out, ids, '1v3')
        # ---- 3. hộp thoại
        await pg.evaluate("undo()"); await pg.wait_for_timeout(100)
        await pg.evaluate("(() => { setTool('puppet'); gwDialog(); return 0; })()"); await pg.wait_for_timeout(300)
        await pg.click('[data-gwt="3"]'); await pg.wait_for_timeout(100)
        ok(await pg.locator('[data-gwr]').count() == 9, 'hộp thoại 👥: mẫu 1 đấu 3 = 9 lượt')
        # lượt chọn cùng 1 người ở 2 bên: hộp thoại vẫn mở, chỉ đúng lượt sai, không tạo gì; sửa lại thì tạo được
        before = await pg.evaluate("[S.frames.length, undoStack.length]")
        b0 = await pg.locator('[data-gwr="1"] [data-f="b"]').input_value(); a0 = await pg.locator('[data-gwr="1"] [data-f="a"]').input_value()
        await pg.select_option('[data-gwr="1"] [data-f="b"]', a0); await pg.click('.ov button:has-text("Tạo trận")'); await pg.wait_for_timeout(200)
        msg = await pg.locator('#gwErr').inner_text() if await pg.locator('#gwErr').is_visible() else ''
        ok('Lượt 2' in msg and 'cùng 1 người' in msg, f'hộp thoại chỉ đúng lượt sai: {msg}')
        ok(await pg.locator('#gwErr').is_visible() and await pg.evaluate("[S.frames.length, undoStack.length]") == before, 'hộp thoại vẫn mở, chưa tạo gì')
        await pg.screenshot(path='vl_h6_luot_sai.png')
        await pg.select_option('[data-gwr="1"] [data-f="b"]', b0); ok(not await pg.locator('#gwErr').is_visible(), 'sửa lượt thì dòng báo lỗi tắt')
        await pg.click('.ov button:has-text("Tạo trận")'); await pg.wait_for_function("GW_OUT && GW_OUT.spans.length === 9", timeout=60000)
        ok(await pg.evaluate("undoStack.length") == before[1] + 1, 'sửa xong tạo đủ 9 lượt, 1 bước hoàn tác')
        await pg.evaluate("stopPlay(); gwDialog(); 0"); await pg.wait_for_timeout(300)
        await pg.click('.ov button:has-text("Huỷ")'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("fdSearch('danh nhieu nguoi').some(x => x.id === 'gwar')"), '🔎 tìm thấy Đánh nhiều người')
        print('ERR', errs)
        await br.close()
        if errs: raise SystemExit(1)
asyncio.run(main())
