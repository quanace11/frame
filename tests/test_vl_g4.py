import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9656'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL G4] 🔗 Chuỗi động tác (docs/giai-doan-2-vo-thuat.md, G4).
#   - mẫu chuỗi võ 8 động tác dựng sau frame đang xem, 1 bước hoàn tác; mỗi động tác bắt đầu từ dáng cuối động tác trước
#   - không dịch chuyển tức thời (mọi điểm đầu mút đi ít mỗi frame ở chỗ nối), không tự về đứng thẳng giữa 2 động tác
#   - chỉnh Chuyển tiếp = thêm/bớt frame; 🦶 chân trụ đứng yên khi chân không nhấc
#   - giữ hướng (lật), chỗ đứng, kiếm vẫn trong tay ở mọi frame
#   - thay 1 động tác giữa chuỗi: frame ngoài chuỗi + các động tác trước giữ nguyên; lưu / mở lại vẫn sửa được
SETUP = r"""async () => {
  localStorage.removeItem('fs-chain');
  await createProject(1280, 720, 'G4');
  await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[0].c, fighter: true });
  const rid = ppRoots()[0].id;
  await assetToLayer('prop', 'sword'); const sw = ppRoots().find(p => p.prop).id; ppSel = rid;
  const fore = lyrParts(rid).find(p => p.role === 'foreR').id; await prHold(sw, fore);
  ppQ(curFrame(), rid).fl = 1; ppQ(curFrame(), rid).dx = -150;   // facing left, standing off-centre
  const f0 = curFrame(); f0.dur = 400;
  const fx = frameCopyOf(f0); fx.dur = 700; insertFrames(1, [fx]); ppQ(fx, rid).dx = 120; ppLayerSetKey(fx, rid, true);   // a frame after the chain place
  selectFrame(0); setTool('puppet'); ppSel = rid; ppSyncBar(); buildStrip();
  const H0 = cgBox(rid).h;
  window._tips = f => { const M = ppMats(ppPoseFor0(f)), o = {}; for (const p of lyrParts(rid)) { if (!M[p.id]) continue; const t = ppTipOf(p); o[p.role || p.id] = mApply(M[p.id], t.x, t.y); } return o; };
  window._jump = (a, b) => { const A = _tips(a), B = _tips(b); let m = 0; for (const k in A) if (B[k]) m = Math.max(m, Math.hypot(A[k].x - B[k].x, A[k].y - B[k].y)); return m; };
  window._held = f => { const P = ppPoseFor0(f), t = tgOf(ppPart(sw), P); return !!t && t.id === fore; };
  window._pp = f => JSON.stringify(lyrParts(rid).map(p => f.pp[p.id] || null));
  window._D = (items, o = {}) => ({ rid, sp: 80, plant: 1, items: items.map(([m, tr, hold]) => ({ m, tr, hold, mir: 0 })), ...o });
  return { rid, sw, fx: fx.id, h: H0 };
}"""
TPL = "CN_TPL.map(([m, tr, hold]) => [m, tr, hold])"
def ok(c, m, d=''):
    print(('OK  ' if c else 'FAIL'), m, '' if c else d)
    if not c: FAILS.append(m)
FAILS = []
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9656/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        r = await pg.evaluate(SETUP); rid, h = r['rid'], r['h']
        await pg.wait_for_timeout(300)
        fx0 = await pg.evaluate(f"_pp(S.frames.find(f => f.id === '{r['fx']}'))")
        u0 = await pg.evaluate('histFlush(), undoStack.length')
        n = await pg.evaluate(f"cnApply(_D({TPL}), {{ quiet: 1 }})")
        out = await pg.evaluate('CN_OUT')
        ok(n > 8 and len(out['items']) == 8 and out['items'][0]['a'] == 1, f'mẫu chuỗi võ: 8 động tác, {n} frame sau frame 1', out)
        ok(await pg.evaluate('histFlush(), undoStack.length') == u0 + 1, '1 bước hoàn tác')
        ok(await pg.evaluate(f"S.frames[S.frames.length - 1].id === '{r['fx']}'") and await pg.evaluate(f"_pp(S.frames.find(f => f.id === '{r['fx']}'))") == fx0, 'frame sau chỗ chèn giữ nguyên')
        # continuity at every joint between two moves
        J = await pg.evaluate("CN_OUT.items.map(x => _jump(S.frames[x.a - 1], S.frames[x.a]))")
        ok(max(J) < 0.45 * h, f'không dịch chuyển tức thời: chỗ nối đi tối đa {max(J):.0f} px (cao {h:.0f})', J)
        # the next move starts from the previous end: first frame of move k is close to the end of move k−1, not to a standing pose
        S0 = await pg.evaluate("_jump(S.frames[0], S.frames[CN_OUT.items[2].a - 1])")
        ok(S0 > 0.1 * h, 'giữa chuỗi không tự về dáng đứng ban đầu', S0)
        all_held = await pg.evaluate("S.frames.slice(1, -1).every(f => _held(f))")
        fl = await pg.evaluate(f"S.frames.slice(1, -1).every(f => f.pp['{rid}'] && f.pp['{rid}'].fl === 1)")
        ok(all_held, '🗡 kiếm vẫn trong tay ở mọi frame của chuỗi')
        ok(fl, '↔ giữ hướng nhìn (lật) ở mọi frame')
        ok(await pg.evaluate("""async () => {
          const d = cnDefOf(S.frames[1]), ids = S.frames.map(f => f.id).join();
          const r = await cnApply({...d, items:[...d.items,{m:'missing'}]}, {rebuild:1,quiet:1});
          const first = S.frames.shift();
          try {
            const t = await cnApply(d, {rebuild:1,quiet:1});
            await cnRemove(d.id);
            return !r && !t && [first,...S.frames].map(f => f.id).join() === ids;
          } finally { S.frames.unshift(first); }
        }"""), 'mất động tác hoặc frame gốc không xoá chuỗi cũ')
        # A released foot must plant at its NEW landing height, not an earlier ground line.
        replant = await pg.evaluate("""(() => {
          const rid = ppRoots().find(r => !r.prop).id, f = S.frames[0];
          const P = ppClone(ppPoseFor0(f)), foot = cnFeet(rid, f, P).shinL;
          if (!foot) return { ok: false, why: 'no shinL' };
          const moved = ppClone(P); moved[rid] = { ...(moved[rid] || {}), dy: (moved[rid]?.dy || 0) + 12 };
          const now = cnFeet(rid, f, moved).shinL;
          const st = { foot: 'shinL', pin: null, ground: foot.y, h: cnH(rid) };
          cnPlant(rid, f, moved, st);
          return { ok: !!st.pin && Math.abs(st.pin.y - now.y) < 0.01 && Math.abs(st.pin.x - now.x) < 0.01,
            oldY: foot.y, newY: now.y, pin: st.pin };
        })()""")
        ok(replant['ok'], '🦶 tiếp đất lại tại vị trí mới sau khi chân đã nhấc', replant)
        # transition time: +4 frames on move 2
        cnt0 = await pg.evaluate('S.frames.length'); a1 = await pg.evaluate("CN_OUT.items.slice(0, 1).map(x => _pp(S.frames[x.b]))")
        await pg.evaluate("(() => { const d = cnDefOf(S.frames[1]); const D = JSON.parse(JSON.stringify(d)); D.items[1].tr += 4; window._D2 = D; })()")
        await pg.evaluate("cnApply(_D2, { rebuild: 1, quiet: 1 })")
        ok(await pg.evaluate('S.frames.length') == cnt0 + 4, 'Chuyển tiếp +4 = 4 frame nữa')
        ok(await pg.evaluate("CN_OUT.items.slice(0, 1).map(x => _pp(S.frames[x.b]))") == a1, 'dựng lại: động tác trước chỗ sửa giữ nguyên')
        # 🦶 planted support foot over a pose move (Thu thế = 🧘 Đứng): the low foot stays put
        drift = await pg.evaluate("""(() => { const it = CN_OUT.items[7], A = _tips(S.frames[it.a - 1]); const k = A.shinL.y > A.shinR.y ? 'shinL' : 'shinR'; let m = 0; for (let i = it.a; i <= it.b; i++) { const B = _tips(S.frames[i]); m = Math.max(m, Math.hypot(B[k].x - A[k].x, B[k].y - A[k].y)); } return m; })()""")
        ok(drift <= 2, f'🦶 chân trụ đứng yên khi thu thế (lệch {drift:.1f} px)')
        # replace move 5 (🌀 Chém xoay → 🦵 Đá) in the middle
        before = await pg.evaluate("CN_OUT.items.slice(0, 4).map(x => S.frames.slice(x.a, x.b + 1).map(_pp).join('|'))")
        u1 = await pg.evaluate('histFlush(), undoStack.length')
        await pg.evaluate("(() => { const D = JSON.parse(JSON.stringify(cnDefOf(S.frames[1]))); D.items[4].m = 'g:kick'; window._D3 = D; })()")
        await pg.evaluate("cnApply(_D3, { rebuild: 1, quiet: 1 })")
        ok(await pg.evaluate("CN_OUT.items.slice(0, 4).map(x => S.frames.slice(x.a, x.b + 1).map(_pp).join('|'))") == before, 'thay động tác 5: 4 động tác trước giữ nguyên từng frame')
        ok(await pg.evaluate("cnDefOf(S.frames[1]).items[4].m") == 'g:kick' and await pg.evaluate(f"_pp(S.frames.find(f => f.id === '{r['fx']}'))") == fx0, 'động tác 5 là Đá, frame ngoài chuỗi không đổi')
        ok(await pg.evaluate('histFlush(), undoStack.length') == u1 + 1, 'thay = 1 bước hoàn tác')
        await pg.evaluate('undo()'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("cnDefOf(S.frames[1]).items[4].m") == 'g:spin', 'hoàn tác: về Chém xoay')
        # save / reopen keeps the chain editable
        await pg.evaluate("(async () => { const id = curProjId; await saveProject(); await createProject(640, 360, 'khác'); await openProject(id); })()")
        await pg.wait_for_timeout(800)
        ok(await pg.evaluate("!!cnDefOf(S.frames[1]) && cnDefOf(S.frames[1]).items.length === 8 && cnIdx(cnDefOf(S.frames[1]).id).length > 8"), 'lưu rồi mở lại: chuỗi vẫn sửa được')
        # dialog: on a chain frame = edit mode
        await pg.evaluate("selectFrame(3)"); await pg.wait_for_timeout(200)
        await pg.evaluate("void cnDialog()"); await pg.wait_for_selector('.cnRow')
        rows = await pg.locator('.cnRow').count(); upd = await pg.locator('.ov .btns >> text=✓ Cập nhật chuỗi').count()
        ok(rows == 8 and upd == 1, f'hộp thoại trên frame của chuỗi = sửa chuỗi ({rows} hàng)')
        await pg.screenshot(path='vl-g4.png')
        await pg.click('[data-cnx="7"]'); await pg.click('.ov .btns >> text=✓ Cập nhật chuỗi'); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("cnDefOf(S.frames[1]).items.length") == 7, 'bỏ 1 động tác trong hộp → chuỗi 7 động tác')
        await pg.evaluate("stopPlay && playing && stopPlay()")
        ok(await pg.evaluate("FEATURES.some(f => f.id === 'chain') && !!$('#cnBtn')"), '🔎 tìm được + nút 🔗 Chuỗi…')
        print('ERR', errs)
        await br.close()
        if FAILS or errs: sys.exit(1)
asyncio.run(main())
