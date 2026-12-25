import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9838'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL F5] ⚖ Trọng tâm và cân bằng (docs/giai-doan-2-vo-thuat.md, F5). Dự án 1280×720 (720p).
#   - đứng 1 chân (đá): trọng tâm dời về chân trụ, chân trụ lệch ≤ 2 px; đá chân phải → chân trái giữ, và ngược lại
#   - tiếp đất sau khi nhảy: frame chạm đất + 2 frame sau hạ hông, gối gập, bàn chân ≤ 2 px; không đứng thẳng đơ
#   - chạy rồi dừng: frame dừng nghiêng người theo hướng chạy, bàn chân ≤ 2 px
#   - mất cân bằng (đứng 1 chân, trọng tâm quá xa): frame sau đặt chân kia xuống đỡ
#   - chạy lại không cộng dồn; mức Tắt = trả đúng dáng cũ; Mạnh > Nhẹ; 1 bước hoàn tác; hộp thoại Menu → Nhân vật → ⚖
SETUP = r"""async () => {
  await createProject(1280, 720, 'F5');
  await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[0].c, fighter: true });
  const rid = ppRoots()[0].id, R = r => lyrParts(rid).find(p => p.role === r);
  const f0 = S.frames[0]; f0.dur = 100;
  const plan = [
    {}, {}, // 0-1 đứng
    { legR: -70 }, { legR: -85 }, { legR: -70 },   // 2-4 đá chân phải (chân trái trụ)
    {}, { legL: 70 }, {},                            // 5 đứng, 6 đá chân trái, 7 đứng
    { root: { dy: -140 } }, { root: { dy: -160 } },  // 8-9 trên không
    {}, {}, {}, {},                                  // 10-13 trên đất (chạm đất ở 10)
    { root: { dx: 80 } }, { root: { dx: 160 } }, { root: { dx: 240 } }, { root: { dx: 240 } }, { root: { dx: 240 } },   // 14-18 chạy rồi dừng ở 17
    { root: { dx: 240 }, legL: 40, legR: -80 }, { root: { dx: 240 }, legL: 40, legR: -80 },   // 19-20 mất cân bằng
  ];
  for (let i = 1; i < plan.length; i++) { const f = frameCopyOf(f0); f.dur = 100; S.frames.push(f); }
  plan.forEach((o, i) => { const f = S.frames[i]; f.pp = JSON.parse(JSON.stringify(f0.pp || {})); f.ppKey = true;
    for (const k in o) { const id = k === 'root' ? rid : R(k).id, q = ppQ(f, id); if (k === 'root') Object.assign(q, { ...q, dx: (q.dx || 0) + (o.root.dx || 0), dy: (q.dy || 0) + (o.root.dy || 0) }); else q.r = (q.r || 0) + o[k]; } f.ver++; });
  { const L = R('shinL'), g = bnFootOf(ppMats(ppPoseFor0(S.frames[0])), L).y; for (const i of [19, 20]) { const f = S.frames[i], y = bnFootOf(ppMats(ppPoseFor0(f)), L).y; ppQ(f, rid).dy = (ppQ(f, rid).dy || 0) + g - y; } }   // nghiêng trên chân trái, bàn chân vẫn chạm đất
  ppRetween(); buildStrip(); histRebase(); render();
  window._rid = rid;
  window._snap = () => { const legs = bnLegs(rid), mass = bnMass(rid); return S.frames.map(f => { const P = ppPoseFor0(f), M = ppMats(P), c = bnCom(M, mass, P), q = (f.pp || {})[rid] || {}; return { feet: legs.map(l => bnFootOf(M, l.lo)), com: c, dx: q.dx || 0, dy: q.dy || 0, r: q.r || 0, kn: legs.map(l => ((f.pp || {})[l.lo.id] || {}).r || 0) }; }); };
  window._poses = () => JSON.stringify(S.frames.map(f => { const o = {}; for (const id in f.pp || {}) { const q = f.pp[id]; o[id] = [q.r || 0, q.dx || 0, q.dy || 0].map(v => Math.round(v * 1e4) / 1e4); } return o; }));
  return { rid, h: cgBox(rid).h, legs: bnLegs(rid).map(l => l.s) };
}"""
def ok(c, m, d=''):
    print(('OK  ' if c else 'FAIL'), m, '' if c else d)
    if not c: FAILS.append(m)
FAILS = []
def dist(a, b): return ((a['x'] - b['x']) ** 2 + (a['y'] - b['y']) ** 2) ** 0.5
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9838/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        r = await pg.evaluate(SETUP); h = r['h']; print('h', h, r['legs'])
        A = await pg.evaluate('_snap()'); P0 = await pg.evaluate('_poses()')
        u0 = await pg.evaluate('undoStack.length')
        res = await pg.evaluate("bnApply(_rid, { lv: 2, kick: 1, land: 1, stop: 1, step: 1 }).then(r => ({ n: r.n, ev: r.ev }))"); print('ev', res)
        B = await pg.evaluate('_snap()'); P1 = await pg.evaluate('_poses()')
        ok(await pg.evaluate('undoStack.length') == u0 + 1, '1 bước hoàn tác')
        # 🦵 kick right (frames 2-4): left foot (index 0) holds
        for i, sup in ((2, 0), (3, 0), (4, 0), (6, 1)):
            d0 = abs(A[i]['com']['x'] - A[i]['feet'][sup]['x']); d1 = abs(B[i]['com']['x'] - B[i]['feet'][sup]['x']); drift = dist(A[i]['feet'][sup], B[i]['feet'][sup])
            ok(d1 < 0.5 * d0 + 0.02 * h and drift <= 2, f'frame {i + 1}: đá {"phải" if sup == 0 else "trái"} → trọng tâm dồn về chân {"trái" if sup == 0 else "phải"} ({d0:.0f} → {d1:.0f} px), chân trụ lệch {drift:.2f} px')
        ok(B[0] == A[0] and B[1] == A[1], 'frame đứng 2 chân không đổi')
        # 🛬 landing at frame 10 (index 10)
        dys = [B[i]['dy'] - A[i]['dy'] for i in (10, 11, 12, 13)]
        fd = max(dist(A[i]['feet'][j], B[i]['feet'][j]) for i in (10, 11, 12) for j in (0, 1))
        kn = [abs(B[10]['kn'][j] - A[10]['kn'][j]) for j in (0, 1)]
        ok(dys[0] > 0.03 * h and dys[0] > dys[1] > dys[2] > 0 and abs(dys[3]) < 1e-6 and fd <= 2 and min(kn) > 2, f'tiếp đất: hạ hông {[round(v, 1) for v in dys]}, gối gập {[round(v, 1) for v in kn]}°, bàn chân lệch {fd:.2f} px', (dys, kn, fd))
        ok(B[8] == A[8] and B[9] == A[9], 'lúc trên không không đổi')
        # 🏃 stop at frame 17
        rr = [B[i]['r'] - A[i]['r'] for i in (16, 17, 18)]; fd2 = max(dist(A[i]['feet'][j], B[i]['feet'][j]) for i in (17, 18) for j in (0, 1))
        ok(abs(rr[0]) < 1e-6 and rr[1] > 3 and 0 < rr[2] < rr[1] and fd2 <= 2, f'dừng lại: người còn đà nghiêng tới {[round(v, 1) for v in rr]}°, bàn chân lệch {fd2:.2f} px', (rr, fd2))
        # 🦶 unbalanced at 19 → frame 20 puts the right foot down
        G = max(A[i]['feet'][j]['y'] for i in (0, 1) for j in (0, 1))
        ok(any(e['i'] == 20 and e['k'] == 'step' for e in res['ev']) and abs(B[20]['feet'][1]['y'] - G) <= 2 and A[20]['feet'][1]['y'] < G - 0.05 * h, f'mất cân bằng: frame 21 đặt chân phải xuống đỡ (cao {A[20]["feet"][1]["y"]:.0f} → {B[20]["feet"][1]["y"]:.0f}, đất {G:.0f})', res['ev'])
        # rerun = same
        await pg.evaluate("bnApply(_rid, { lv: 2, kick: 1, land: 1, stop: 1, step: 1 })")
        ok(await pg.evaluate('_poses()') == P1, 'chạy lại không cộng dồn')
        await pg.evaluate("bnApply(_rid, { lv: 0, kick: 1, land: 1, stop: 1, step: 1 })")
        P2 = await pg.evaluate('_poses()')
        if P2 != P0:
            a, b = json.loads(P0), json.loads(P2)
            print('diff', [(i, k, a[i].get(k), b[i].get(k)) for i in range(len(a)) for k in set(a[i]) | set(b[i]) if a[i].get(k) != b[i].get(k)][:8])
        ok(P2 == P0, 'mức Tắt = trả đúng dáng cũ')
        await pg.evaluate("bnApply(_rid, { lv: 1, kick: 1, land: 1, stop: 1, step: 1 })"); L1 = await pg.evaluate('_snap()')
        await pg.evaluate("bnApply(_rid, { lv: 3, kick: 1, land: 1, stop: 1, step: 1 })"); L3 = await pg.evaluate('_snap()')
        ok(L3[10]['dy'] > L1[10]['dy'] > 0 and L3[17]['r'] > L1[17]['r'] > 0, 'mức Mạnh cường điệu hơn Nhẹ', (L1[10]['dy'], L3[10]['dy'], L1[17]['r'], L3[17]['r']))
        for _ in range(5): await pg.evaluate("undo()")
        await pg.wait_for_timeout(200)
        ok(await pg.evaluate('_poses()') == P0, 'hoàn tác về dáng ban đầu')
        # dialog
        await pg.evaluate("setTool('puppet'); ppSel = _rid; ppSyncBar(); void menuRun('balance')"); await pg.wait_for_selector('[data-bnl]')
        await pg.click('[data-bnl="3"]'); await pg.screenshot(path='vl-f5.png')
        await pg.click('.ov .btns button.primary'); await pg.wait_for_timeout(600)
        tt = await pg.evaluate("$('#toast').textContent"); ok('⚖ Đã sửa' in tt and await pg.evaluate("JSON.parse(localStorage.getItem('fs-bal')).lv") == 3, 'hộp ⚖: Mạnh + ✓ Áp dụng, nhớ lựa chọn', tt)
        await pg.evaluate("selectFrame(10); render()"); await pg.wait_for_timeout(300); await pg.screenshot(path='vl-f5-land.png')
        ok(await pg.evaluate("FEATURES.some(f => f.id === 'balance') && !!$('#bnBtn')"), '🔎 tìm được + nút ⚖ ở tab Tạo frame')
        print('ERR', errs)
        await br.close()
        if FAILS or errs: sys.exit(1)
asyncio.run(main())
