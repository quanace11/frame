import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9657'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL G2] 🪄 Nội suy thông minh (docs/giai-doan-2-vo-thuat.md, G2).
#   - 2 keyframe đứng → tung quyền: 🔙 tay thu về trước khi duỗi, 🎯 vượt quá rồi về, 🌀 thân đi trước, cẳng tay đi sau
#   - góc ngắn nhất (170° → −170° không quay cả vòng), 📐 giới hạn khớp không bị vượt khi lấy đà
#   - không giật ở keyframe cuối, xem chậm 0,25× khớp liền, hình giữa sửa tay được, ↺ Bỏ, chạy lại không cộng dồn
#   - 📏 thêm hình giữa, 1 bước hoàn tác, lưu / mở lại giữ, hộp thoại áp được
SETUP = r"""async () => {
  localStorage.removeItem('fs-ni');
  await createProject(1280, 720, 'G2');
  await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[0].c, fighter: true });
  const rid = ppRoots()[0].id; ppSel = rid;
  const P = role => lyrParts(rid).find(p => p.role === role).id;
  const f0 = curFrame(); f0.dur = 80;
  const add = [];
  for (let k = 1; k < 8; k++) { const f = frameCopyOf(f0); f.dur = 80; f.ppKey = false; add.push(f); }
  insertFrames(1, add);
  const B = S.frames[7]; ppLayerSetKey(B, rid, true);
  ppQ(B, P('armR')).r = (ppQ(f0, P('armR')).r || 0) - 80;
  ppQ(B, P('foreR')).r = (ppQ(f0, P('foreR')).r || 0) - 40;
  ppQ(B, rid).r = (ppQ(f0, rid).r || 0) - 12;
  ppQ(B, P('head')).r = (ppQ(f0, P('head')).r || 0) + 8;
  ppRetween(); selectFrame(0); setTool('puppet'); ppSel = rid; ppSyncBar(); buildStrip();
  window._P = P; window._rid = rid;
  window._r = (i, role) => { const q = S.frames[i].pp[role === 'root' ? rid : P(role)]; return (q && q.r) || 0; };
  window._prog = (i, role) => { const a = _r(0, role), b = _r(7, role); return (_r(i, role) - a) / (b - a); };
  window._tips = pose => { const M = ppMats(pose), o = {}; for (const p of lyrParts(rid)) { if (!M[p.id]) continue; const t = ppTipOf(p); o[p.role || p.id] = mApply(M[p.id], t.x, t.y); } return o; };
  return { rid, h: cgBox(rid).h };
}"""
def ok(c, m, d=''):
    print(('OK  ' if c else 'FAIL'), m, '' if c else d)
    if not c: FAILS.append(m)
FAILS = []
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9657/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        r = await pg.evaluate(SETUP); h = r['h']
        await pg.wait_for_timeout(300)
        lin = await pg.evaluate("[1,2,3,4,5,6].map(i => _prog(i, 'armR'))")
        ok(all(-0.01 <= v <= 1.01 for v in lin), 'trước: tự chuyển thường không lấy đà / vượt đà', lin)
        u0 = await pg.evaluate('histFlush(), undoStack.length')
        await pg.evaluate("niApply({ ...NI_PRESETS[0][2] }, { quiet: 1 })")
        ok(await pg.evaluate('histFlush(), undoStack.length') == u0 + 1, '1 bước hoàn tác')
        ok(await pg.evaluate("S.frames.length") == 8, 'không thêm frame khi không chọn Số hình')
        ok(await pg.evaluate("[1,2,3,4,5,6].every(i => ppLayerKey(S.frames[i], _rid) && niIsBaked(S.frames[i], _rid))"), 'hình giữa thành keyframe ◆ (sửa tay được)')
        arm = await pg.evaluate("[1,2,3,4,5,6].map(i => _prog(i, 'armR'))")
        fore = await pg.evaluate("[1,2,3,4,5,6].map(i => _prog(i, 'foreR'))")
        root = await pg.evaluate("[1,2,3,4,5,6].map(i => _prog(i, 'root'))")
        ok(min(arm[:2]) < -0.02, f'🔙 lấy đà: tay thu về trước khi đấm ({min(arm[:2]):.2f})', arm)
        ok(max(arm) > 1.01 or max(fore) > 1.01, '🎯 vượt đà rồi về', (arm, fore))
        ok(root[2] > fore[2] + 0.05, f'🌀 lệch nhịp: thân đi trước cẳng tay (thân {root[2]:.2f} > cẳng tay {fore[2]:.2f})', (root, fore))
        # no jerk at the end key: the last step is smaller than the biggest step
        steps = await pg.evaluate("""(() => { const out = []; for (let i = 1; i < 8; i++) { const A = _tips(S.frames[i-1].pp), B = _tips(S.frames[i].pp); let m = 0; for (const k in A) if (B[k]) m = Math.max(m, Math.hypot(A[k].x - B[k].x, A[k].y - B[k].y)); out.push(m); } return out; })()""")
        ok(steps[-1] < max(steps) * 0.6 and max(steps) < 0.45 * h, f'không giật ở keyframe cuối (bước cuối {steps[-1]:.1f}, lớn nhất {max(steps):.1f})', steps)
        # slow motion 0.25×: smooth playback poses keep the joints and move little each sample
        slow = await pg.evaluate("""(() => { let m = 0, bad = 0, prev = null; for (let i = 0; i < 7; i++) for (let k = 0; k < 8; k++) { const P = ppPoseAt(i, S.frames[i].dur * k / 8000); const T = _tips(P); for (const q of Object.values(T)) if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) bad++; if (prev) for (const key in T) if (prev[key]) m = Math.max(m, Math.hypot(T[key].x - prev[key].x, T[key].y - prev[key].y)); prev = T; } return { m, bad }; })()""")
        ok(slow['bad'] == 0 and slow['m'] < 0.2 * h, f"xem chậm 0,25×: khớp liền, mỗi mẫu đi ≤ {slow['m']:.1f} px", slow)
        # rerun = same result (old in-betweens taken out first)
        s1 = await pg.evaluate("JSON.stringify(S.frames.map(f => f.pp))")
        await pg.evaluate("niApply({ ...NI_PRESETS[0][2] }, { quiet: 1, segs: [{ a: 0, b: 7 }] })")
        ok(await pg.evaluate("JSON.stringify(S.frames.map(f => f.pp))") == s1, 'chạy lại không cộng dồn')
        ok(await pg.evaluate("niSegs(_rid).length === 1 && niSegs(_rid)[0].b === 7"), 'hình giữa đã nội suy không tính là keyframe mới của đoạn')
        # hand edit of one in-between survives a retween
        await pg.evaluate("(() => { ppQ(S.frames[3], _P('armR')).r = 33; ppRetween(); })()")
        ok(await pg.evaluate("_r(3, 'armR')") == 33, 'sửa tay 1 hình giữa: giữ nguyên')
        # ↺ remove
        await pg.evaluate("niRemove({ quiet: 1 })")
        ok(await pg.evaluate("[1,2,3,4,5,6].every(i => !ppLayerKey(S.frames[i], _rid) && !niIsBaked(S.frames[i], _rid)) && !S.frames[0].pp[_rid].ni"), '↺ Bỏ: về tự chuyển thường')
        lin2 = await pg.evaluate("[1,2,3,4,5,6].map(i => _prog(i, 'armR'))")
        ok(all(-0.01 <= v <= 1.01 for v in lin2), 'sau ↺ Bỏ: không còn lấy đà', lin2)
        await pg.evaluate('undo()'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("niIsBaked(S.frames[2], _rid)"), 'hoàn tác ↺ Bỏ: nội suy trở lại')
        await pg.evaluate("niRemove({ quiet: 1 })")
        # shortest way round: 170° → −170°
        wrap = await pg.evaluate("""(async () => { ppQ(S.frames[0], _P('foreR')).r = 170; ppQ(S.frames[7], _P('foreR')).r = -170; ppRetween();
          await niApply({ ...NI_PRESETS[4][2] }, { quiet: 1 }); return [1,2,3,4,5,6].map(i => { const r = _r(i, 'foreR'); return Math.abs(((r + 540) % 360) - 180); }); })()""")
        ok(min(wrap) >= 165, f'góc ngắn nhất: 170° → −170° đi qua 180°, không quay cả vòng (nhỏ nhất {min(wrap):.0f}°)', wrap)
        await pg.evaluate("niRemove({ quiet: 1 })")
        # 📐 joint limit: the dip never passes the limit
        lim = await pg.evaluate("""(async () => { const p = ppPart(_P('armR')), a = _r(0, 'armR'), b = _r(7, 'armR');
          p.al = [Math.min(a, b), Math.max(a, b)]; await niApply({ ...NI_PRESETS[0][2], ant: 0.32 }, { quiet: 1 });
          const v = [1,2,3,4,5,6].map(i => jlInside(p, _r(i, 'armR'))); delete p.al; await niRemove({ quiet: 1 }); return v; })()""")
        ok(all(lim), '📐 lấy đà không vượt giới hạn góc', lim)
        # 📏 at least 12 in-betweens
        await pg.evaluate("niApply({ ...NI_PRESETS[1][2], n: 12 }, { quiet: 1 })")
        ok(await pg.evaluate("S.frames.length") == 14 and await pg.evaluate("NI_OUT.segs[0].b") == 13, '📏 Số hình giữa 12: thêm 6 frame, keyframe cuối dời theo')
        await pg.evaluate('undo()'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("S.frames.length") == 8, 'hoàn tác: về 8 frame')
        # save / reopen
        await pg.evaluate("niApply({ ...NI_PRESETS[0][2] }, { quiet: 1 })")
        await pg.evaluate("(async () => { const id = curProjId; await saveProject(); await createProject(640, 360, 'khác'); await openProject(id); })()")
        await pg.wait_for_timeout(800)
        ok(await pg.evaluate("(() => { const rid = ppRoots()[0].id; return niIsBaked(S.frames[3], rid) && S.frames[0].pp[rid].ni.o.ant === 0.2; })()"), 'lưu rồi mở lại: giữ nội suy + tuỳ chọn')
        # dialog
        await pg.evaluate("(() => { ppSel = ppRoots()[0].id; selectFrame(2); })()"); await pg.wait_for_timeout(200)
        await pg.evaluate("void niDialog()"); await pg.wait_for_selector('#niGraph')
        ok(await pg.locator('[data-nipre]').count() == 5 and await pg.locator('.ov .btns >> text=↺ Bỏ nội suy').count() == 1, 'hộp thoại: 5 kiểu mẫu + ↺ Bỏ khi đã nội suy')
        await pg.click('[data-nipre="soft"]'); await pg.screenshot(path='vl-g2.png')
        await pg.click('.ov .btns >> text=✓ Áp dụng'); await pg.wait_for_timeout(800)
        await pg.evaluate("playing && stopPlay()")
        ok(await pg.evaluate("S.frames[0].pp[ppRoots()[0].id].ni.o.lag === 0.16"), 'chạm 🪶 Nhẹ nhàng + ✓ Áp dụng = áp kiểu đó')
        ok(await pg.evaluate("FEATURES.some(f => f.id === 'smartib') && !!$('#lgNi')"), '🔎 tìm được + nút 🪄 Nội suy')
        print('ERR', errs)
        await br.close()
        if FAILS or errs: sys.exit(1)
asyncio.run(main())
