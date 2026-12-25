import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9854'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL H5] 🕊 Khinh công nâng cao: các kiểu bay (KC_KINDS; 🦅 🌀 ☁️ đo riêng ở test_r15_qinggong_moves.py) trên kcJump. Mỗi kiểu: điểm xuất phát / đỉnh / điểm đáp đúng,
# độ cao + thời gian bay chỉnh được, bóng ở sàn (q.gh > 0 khi bay), hạ người lấy đà + khuỵu gối khi đáp (không "thang máy"),
# chân co khi bay, tay giang lên khi bay; lộn = 1 vòng, tung cước = chân trước duỗi ra; đáp rồi trượt; 🎥 camera theo không
# cắt đầu / chân; 1 bước hoàn tác.
RUN = r"""async ([k, o]) => {
  const rid = ppRoots()[0].id; selectFrame(0); const f0 = S.frames[0], u0 = undoStack.length, n0 = S.frames.length;
  const tall = kcTall(f0, rid), hipY = f => { const M = kcM(f), R = ppPart(rid); return mApply(M[rid], R.px, R.py).y; };
  const legLen = f => { const M = kcM(f); return Math.max(...kcShins(rid).map(s => { const L = ppPart(s.parent), a = mApply(M[L.id], L.px, L.py), b = kcTip(f, s, M); return Math.hypot(b.x - a.x, b.y - a.y); })); };
  const armUp = f => { const M = kcM(f); return kcParts(rid).filter(p => /^fore[LR]$/.test(p.role)).map(p => { const up = ppPart(p.parent), sh = mApply(M[up.id], up.px, up.py); return kcTip(f, p, M).y - sh.y; }); };
  const st = { hip: hipY(f0), leg: legLen(f0), arm: armUp(f0), foot: kcFoot(f0, rid), r: (ppQ(f0, rid).r || 0) };
  const r = await kcJump(rid, { k, ...o }); histFlush();
  const fr = r.addedFrames, ph = r.plan.map(p => p.ph);
  const rows = fr.map((f, j) => ({ ph: ph[j], gh: (f.pp[rid] || {}).gh || 0, up: r.plan[j].gh, hip: hipY(f) - st.hip, leg: legLen(f) / st.leg, arm: Math.min(...armUp(f)) / tall, r: (f.pp[rid] || {}).r || 0,
    foot: (ft => ({ x: ft.x, y: ft.y }))(kcFoot(f, rid)), pf: r.plan[j].foot }));
  const kick = k === 'kick' ? Math.max(...fr.map(f => { const M = kcM(f), sh = kcShins(rid).map(s => kcTip(f, s, M)); const R = ppPart(rid), h = mApply(M[rid], R.px, R.py); return Math.max(...sh.map(t => (t.x - h.x) * (o.dir || 1))); })) / st.leg : 0;
  let cam = null;
  if (o.cam !== undefined) { const parts = kcParts(rid); cam = fr.map(f => { const i = S.frames.indexOf(f), q = fcBounds(f, parts), b = camBox(camAt(i, 0)); return Math.max(b.cx - b.hw - q.l, q.r - b.cx - b.hw, b.cy - b.hh - q.t, q.b - b.cy - b.hh); }); }
  const out = { n: fr.length, du: undoStack.length - u0, rows, st, tall, to: r.to, kick, cam };
  await undo(); out.back = S.frames.length === n0;
  return out;
}"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9854/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.evaluate("(async () => { await createProject(1280, 720, 'H5'); await kitAdd({ ...kitOpt, c: 0, fighter: true }); const f = curFrame(), id = ppRoots()[0].id; ppOffSet(f, id, 0); fcShift(f, id, W * 0.4 - fcX(f, id), 0); histRebase(); })()")
        kinds = await pg.evaluate("Object.keys(KC_KINDS)")
        ok(len(kinds) >= 8, f'{len(kinds)} kiểu bay: {kinds}')
        R = {}
        for k in kinds:
            R[k] = await pg.evaluate(RUN, [k, {'dir': 1}])
            x = R[k]; rows = x['rows']; air = [r for r in rows if r['ph'] == 'air']
            print(k, json.dumps({'n': x['n'], 'gh': [round(r['gh']) for r in rows], 'hip': [round(r['hip']) for r in rows], 'leg': [round(r['leg'], 2) for r in rows], 'arm': [round(r['arm'], 2) for r in rows], 'r': [round(r['r']) for r in rows]}))
            ok(x['du'] == 1 and x['back'], f'{k}: 1 bước hoàn tác, ↶ trả lại')
            ok(all(r['gh'] > 0 for r in air) and all(r['gh'] == 0 for r in rows if r['ph'] != 'air'), f'{k}: bay = có độ cao trên sàn (bóng ở sàn), nhún/đáp = trên sàn')
            pk = max(range(len(air)), key=lambda j: air[j]['up'])   # đỉnh của đường bay (q.gh = độ cao bàn chân, lộn ngược thì chân cao hơn)
            if k != 'dive': ok(abs(pk - (len(air) - 1) / 2) <= 1, f'{k}: đỉnh ở giữa lúc bay ({pk}/{len(air)})')
            land = next(r for r in rows if r['ph'] == 'land')
            ok(abs(land['foot']['x'] - land['pf']['x']) < 2 and abs(land['foot']['y'] - land['pf']['y']) < 2, f'{k}: chân đáp đúng chỗ (≤ 2 px)')
            crouch = [r for r in rows if r['ph'] == 'crouch']
            ok(crouch[-1]['hip'] > 0.04 * x['tall'] and land['hip'] > 0.04 * x['tall'], f'{k}: hạ người lấy đà + khuỵu khi đáp (không thang máy) {crouch[-1]["hip"]:.1f}/{land["hip"]:.1f}')
            mid = air[pk]
            if k not in ('flip', 'spin'): ok(mid['leg'] < 0.97 or k == 'kick', f'{k}: chân co khi bay ({mid["leg"]:.2f})')
            if k not in ('flip', 'spin', 'hover'): ok(mid['arm'] < min(x['st']['arm']) / x['tall'] - 0.1, f'{k}: tay giang lên khi bay ({mid["arm"]:.2f})')
            ok(rows[-1]['hip'] < 0.01 * x['tall'] + 0.5, f'{k}: đứng lên lại cuối')
        # hướng + quãng
        ok(R['up']['rows'][-1]['foot']['x'] - R['up']['st']['foot']['x'] == 0 or abs(R['up']['rows'][-1]['foot']['x'] - R['up']['st']['foot']['x']) < 2, '⬆ thẳng lên: đáp tại chỗ')
        ok(R['back']['to']['x'] < R['back']['st']['foot']['x'] - 50 and R['leap']['to']['x'] > R['leap']['st']['foot']['x'] + 50, '↩ lùi đáp phía sau, 🕊 tới đáp phía trước')
        ok(max(r['gh'] for r in R['dash']['rows']) < 0.5 * max(r['gh'] for r in R['up']['rows']), '💨 lướt ngang thấp hơn nhảy lên')
        # lộn 1 vòng
        rs = [r['r'] for r in R['flip']['rows'] if r['ph'] == 'air']
        ok(all(b > a for a, b in zip(rs, rs[1:])) and rs[-1] - rs[0] > 200, f'🤸 lộn: xoay một chiều, gần 1 vòng ({rs[0]:.0f} → {rs[-1]:.0f})')
        ok(R['kick']['kick'] > 0.75, f'🦶 tung cước: chân duỗi ra trước ({R["kick"]["kick"]:.2f} × chân)')
        lr = [r['r'] for r in R['lunge']['rows'] if r['ph'] == 'air']; kr = [r['r'] for r in R['knock']['rows'] if r['ph'] == 'air']
        ok(max(lr) > 10 and min(kr) < -10, '➡ lao tới ngả về trước, 💥 bị đánh bay ngả ra sau')
        # trượt sau khi đáp: theo hướng bay
        for k in ('knock', 'lunge'):
            rows = R[k]['rows']; land = next(r for r in rows if r['ph'] == 'land'); end = rows[-1]
            sl = [r for r in rows if r['ph'] == 'slide']
            d = (end['foot']['x'] - land['foot']['x']) * (1 if R[k]['to']['x'] > R[k]['st']['foot']['x'] else -1)
            ok(len(sl) == 3 and d > 0.08 * R[k]['tall'], f'{k}: đáp rồi trượt tiếp {d:.1f} px theo hướng bay')
        # chỉnh độ cao + thời gian bay
        lo = await pg.evaluate(RUN, ['leap', {'h': 0.2, 'n': 4}]); hi = await pg.evaluate(RUN, ['leap', {'h': 0.6, 'n': 10, 'dur': 60}])
        ok(max(r['gh'] for r in hi['rows']) > 2.2 * max(r['gh'] for r in lo['rows']), 'cao hơn khi tăng độ cao')
        ok(sum(1 for r in hi['rows'] if r['ph'] == 'air') == 10 and sum(1 for r in lo['rows'] if r['ph'] == 'air') == 4, 'số hình bay = thời gian bay chỉnh được')
        # 🎥 camera theo: zoom 2× vào người rồi nhảy cao
        await pg.evaluate("(() => { const f = S.frames[0], id = ppRoots()[0].id, q = fcBounds(f, kcParts(id)); f.cam = { z: 2, x: (q.l + q.r) / 2, y: (q.t + q.b) / 2, tr: 'cut' }; histRebase(); })()")
        no = await pg.evaluate(RUN, ['up', {'h': 0.8, 'cam': False}])
        yes = await pg.evaluate(RUN, ['up', {'h': 0.8, 'cam': True}])
        print('cam off', [round(v) for v in no['cam']], 'on', [round(v) for v in yes['cam']])
        ok(max(no['cam']) > 5, 'không bật camera theo: đầu ra ngoài khung (để so sánh)')
        ok(max(yes['cam']) <= 1, '🎥 camera theo: cả người trong khung mọi frame')
        restored = await pg.evaluate("""async () => {
          const f = frameCopyOf(S.frames[0], true); delete f.cam; f.scene = "Next"; S.frames.splice(1, 0, f); loaded.push(f); histRebase();
          const prior = camAt(1, 0); await kcJump(ppRoots()[0].id, {k: "up", h: 0.8, cam: true});
          const after = camAt(S.frames.indexOf(f), 0); await undo(); return ["x","y","z"].every(k => Math.abs(prior[k] - after[k]) < 0.01);
        }""")
        ok(restored, "camera cảnh sau giữ nguyên khi bật theo người")
        # hộp thoại
        await pg.evaluate("(() => { setTool('puppet'); kcDialog(); return 0; })()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#kcK option').count() == len(kinds) and await pg.locator('#kcCam').count() == 1, 'hộp thoại 🕊 có kiểu bay + camera theo')
        await pg.click('.ov button:has-text("Đóng")'); await pg.wait_for_timeout(200)
        print('ERR', errs)
        await br.close()
        if errs: raise SystemExit(1)
asyncio.run(main())
