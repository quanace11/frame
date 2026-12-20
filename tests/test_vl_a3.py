import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, math
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3', '-m', 'http.server', '9764'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL A3] Khinh công và đạo cụ (docs/2.5d-chia-viec.md, mục A3): leap-staff.js
#   - 🕊 nhảy từ chỗ đang đứng tới điểm đáp: đáp cách đích ≤ 2 px (có 🏟 sân khấu và không), bóng ở sàn, bụi khi đáp
#   - 🎋 gậy: đeo lưng → rút ra tay phải → đổi sang tay trái → cất lên lưng; gậy chỉ 1 layer, ở đúng 1 chỗ mỗi frame,
#     chỗ cầm ≤ 3 px đầu cẳng tay đang cầm, trên lưng thì đi theo thân
#   - thử lỗi: tua qua mốc 2 lần cho cùng kết quả, undo / redo không mất hay nhân đôi gậy, không có gậy vẫn nhảy,
#     thiếu ống chân thì báo đúng vai trò, không đổi gì
SETUP = r"""async ([o]) => {
  await createProject(720, 1280, 'A3');
  await kitAdd({ ...kitOpt });
  const f = curFrame(), rid = ppRoots()[0].id; ppOffSet(f, rid, 0);
  if (o.staff) await assetToLayer('prop', 'staff');   // 1 frame: không hỏi hiện ở đâu
  if (o.stage) await stgSet({ hy: 520, ry: 1150, on: { [rid]: 1 } }, S.frames);
  for (let k = 0; k < 2; k++) await addFrame();
  S.frames.forEach(fr => { if (fr.lip) delete fr.lip.off; });
  selectFrame(0); histRebase();
  window._rid = rid;
  return rid;
}"""
FEET = r"""(i) => { const F = fcFeet(S.frames[i], window._rid); return { x: (F.L.x + F.R.x) / 2, y: (F.L.y + F.R.y) / 2 }; }"""
STAFF = r"""() => {
  const rid = window._rid, sw = ppRoots().filter(r => r.prop), out = { n: sw.length, frames: [] };
  if (!sw.length) return out;
  const p = sw[0];
  S.frames.forEach((f, i) => {
    const P = ppPoseFor0(f), sl = lqSlot(p, P), M = ppMats(P), g = lqGrip(p), G = mApply(M[p.id], g.x, g.y);
    const r = { i, k: sl ? sl.k : (P[p.id] && P[p.id].tgo ? 'free' : 'none') };
    if (sl && sl.k !== 'back') { const h = lqHand(rid, sl.k), t = h.tip || ppTipOf(h), T = mApply(M[h.id], t.x, t.y); r.d = Math.hypot(T.x - G.x, T.y - G.y); }
    if (sl && sl.k === 'back') { const t = lqTorso(rid), Mt = M[t.id], loc = mApply(mInv(Mt), G.x, G.y); r.loc = loc; }
    out.frames.push(r);
  });
  out.hs = Object.keys(p.hs || {}).length;
  return out;
}"""
def ok(c, m, errs):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: errs.append(m)
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); perr = []; pg.on('pageerror', lambda e: perr.append(e.stack or str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9764/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        # ---------- 🕊 khinh công, có và không có sân khấu ----------
        for stage in (False, True):
            tag = 'stage' if stage else 'flat'
            await pg.evaluate(SETUP, [{'stage': stage}])
            F0 = await pg.evaluate(FEET, 0)
            T = {'x': F0['x'] + 180, 'y': F0['y'] + (-90 if stage else 30)}
            n0 = await pg.evaluate("S.frames.length"); u0 = await pg.evaluate("undoStack.length")
            r = await pg.evaluate("(T) => lqJump(window._rid, T, { hi: 'mid', air: 0.6, fx: 1, stay: 1 })", T)
            print(tag, 'jump', {k: r[k] for k in ('at', 'n', 'land')}, [e['kind'] for e in r['events']])
            ok(await pg.evaluate("undoStack.length") == u0 + 1, f'{tag}: nhảy = 1 bước undo', errs)
            ok(await pg.evaluate("S.frames.length") == n0 + r['n'], f'{tag}: thêm {r["n"]} frame', errs)
            li = await pg.evaluate("id => S.frames.findIndex(f => f.id === id)", r['land'])
            worst = 0
            for i in range(li, 1 + r['n']):
                F = await pg.evaluate(FEET, i); worst = max(worst, math.hypot(F['x'] - T['x'], F['y'] - T['y']))
            print(tag, 'đáp lệch tối đa', round(worst, 2))
            ok(worst <= 2, f'{tag}: đáp cách đích ≤ 2 px ({worst:.2f})', errs)
            Fn = await pg.evaluate(FEET, 1 + r['n'])
            ok(math.hypot(Fn['x'] - T['x'], Fn['y'] - T['y']) <= 2, f'{tag}: frame sau ở lại chỗ đáp', errs)
            # cao nhất giữa đoạn
            air = await pg.evaluate("""(n) => { const out = []; for (let i = 3; i < n; i++) { const f = S.frames[i], P = ppPoseFor0(f), F = fcFeet(f, window._rid); out.push({ gh: (P[window._rid] && P[window._rid].gh) || 0, y: Math.max(F.L.y, F.R.y), nb: !!(f.lip && f.lip.nb && f.lip.nb[window._rid] && f.lip.nb[window._rid].sd) }); } return out; }""", 1 + r['n'] - 4)
            mid = air[len(air) // 2]
            ok(mid['y'] < min(F0['y'], T['y']) - 100, f'{tag}: giữa đoạn bay lên cao ({mid["y"]:.0f})', errs)
            if stage: ok(all(a['gh'] > 0 for a in air[1:]), 'stage: độ cao gh trên không → bóng trên sàn (stgShadow)', errs)
            else: ok(all(a['nb'] for a in air), 'flat: bóng 🌑 lip.nb ở mọi frame bay', errs)
            ev = await pg.evaluate("(id) => { const T = frameStartTimes(), i = S.frames.findIndex(f => f.id === id); return sxEvents().filter(e => e.k === 'land').map(e => ({ t: e.t, at: T[i], x: e.x, y: e.y })); }", r['land'])
            hit = [e for e in ev if abs(e['t'] - e['at']) < 1e-6 and math.hypot(e['x'] - T['x'], e['y'] - T['y']) < 40]   # 🏟: bụi ở bàn chân thấp nhất
            ok(len(hit) == 1, f'{tag}: 1 đám bụi lúc đáp ở chỗ đáp ({len(ev)} sự kiện land)', errs)
            await pg.evaluate("id => selectFrame(S.frames.findIndex(f => f.id === id) - 2)", r['land']); await pg.wait_for_timeout(150)
            await pg.screenshot(path=f'vl_a3_{tag}.png')
            await pg.evaluate("undo()"); await pg.wait_for_timeout(100)
            ok(await pg.evaluate("S.frames.length") == n0, f'{tag}: hoàn tác bỏ hết frame nhảy', errs)
            await pg.evaluate("redo()"); await pg.wait_for_timeout(100)
            ok(await pg.evaluate("S.frames.length") == n0 + r['n'], f'{tag}: làm lại', errs)
        # ---------- thiếu ống chân: báo đúng vai trò, không đổi gì ----------
        await pg.evaluate(SETUP, [{'stage': False}])
        bad = await pg.evaluate("""async () => { const sh = lyrParts(window._rid).find(p => p.role === 'shinL'); sh.role = ''; const n = S.frames.length, u = undoStack.length;
            const r = await lqJump(window._rid, { x: 300, y: 1000 }); return { r, same: S.frames.length === n && undoStack.length === u }; }""")
        print('thiếu chân', bad)
        ok(bad['r'].get('err') == 'legs' and 'shinL' in bad['r'].get('roles', []) and bad['same'], 'thiếu ống chân trái: báo shinL, không đổi gì', errs)
        # ---------- 🎋 gậy: lưng → tay phải → tay trái → lưng ----------
        await pg.evaluate(SETUP, [{'stage': False, 'staff': True}])
        sid = await pg.evaluate("() => ppRoots().find(r => r.prop).id")
        await pg.wait_for_timeout(300)
        r = await pg.evaluate("sid => lqBack(sid, window._rid, 'R')", sid); ok(r and r.get('ok'), 'đeo gậy lên lưng', errs)
        st = await pg.evaluate(STAFF)
        ok(all(f['k'] == 'back' for f in st['frames']), 'gậy trên lưng ở mọi frame', errs)
        loc0 = st['frames'][0]['loc']
        # thân xoay ở frame 2: gậy vẫn đi theo thân (cùng chỗ trong toạ độ thân)
        await pg.evaluate("() => { const f = S.frames[2], t = lqTorso(window._rid); ppQ(f, window._rid).r = (ppQ(f, window._rid).r || 0) + 15; ppLayerSetKey(f, window._rid, true); f.ver++; histRebase(); }")
        st = await pg.evaluate(STAFF); l2 = st['frames'][2]['loc']
        ok(math.hypot(l2['x'] - loc0['x'], l2['y'] - loc0['y']) <= 1, 'gậy trên lưng đi theo thân khi nghiêng người', errs)
        u0 = await pg.evaluate("undoStack.length"); n0 = await pg.evaluate("S.frames.length")
        await pg.evaluate("selectFrame(0)")
        dr = await pg.evaluate("sid => lqDraw(sid, window._rid, 'R')", sid)
        u1 = await pg.evaluate("undoStack.length"); ok(u1 == u0 + 1, f'rút gậy = 1 bước undo ({u1 - u0})', errs)
        await pg.evaluate("id => selectFrame(S.frames.findIndex(f => f.id === id) + 4)", dr['grab'])
        sw = await pg.evaluate("sid => lqSwap(sid, window._rid)", sid)
        await pg.evaluate("id => selectFrame(S.frames.findIndex(f => f.id === id) + 2)", sw['swap'])
        so = await pg.evaluate("sid => lqStow(sid, window._rid)", sid)
        print('draw/swap/stow', dr.get('ok'), sw.get('to'), so.get('ok'))
        st = await pg.evaluate(STAFF)
        seq = ''.join({'back': 'B', 'R': 'R', 'L': 'L', 'free': 'f', 'none': '-'}[f['k']] for f in st['frames'])
        print('chỗ gậy theo frame', seq, 'chỗ giữ', st['hs'])
        ok(st['n'] == 1, 'chỉ 1 layer gậy', errs)
        ok('-' not in seq and seq.startswith('B') and 'R' in seq and 'L' in seq and seq.rstrip('B') != seq and seq.index('R') < seq.index('L'), 'gậy: lưng → phải → trái → lưng, frame nào cũng ở đúng 1 chỗ', errs)
        far = [(f['i'], round(f['d'], 2)) for f in st['frames'] if 'd' in f and f['d'] > 3]
        ok(not far, f'chỗ cầm theo đúng tay ≤ 3 px {far}', errs)
        ok(st['hs'] <= 4, 'không dồn chỗ giữ thừa', errs)
        # tua qua các mốc 2 lần: cùng kết quả
        a1 = await pg.evaluate("() => { const o = []; for (let i = 0; i < S.frames.length; i++) { selectFrame(i); const M = ppMats(ppPoseFor(curFrame())), p = ppRoots().find(r => r.prop); o.push(M[p.id].map(v => +v.toFixed(3)).join(',')); } return o; }")
        a2 = await pg.evaluate("() => { const o = []; for (let i = S.frames.length - 1; i >= 0; i--) { selectFrame(i); const M = ppMats(ppPoseFor(curFrame())), p = ppRoots().find(r => r.prop); o.unshift(M[p.id].map(v => +v.toFixed(3)).join(',')); } return o; }")
        ok(a1 == a2, 'tua tới / tua lùi qua mốc: gậy ở cùng chỗ', errs)
        # phát mượt giữa các frame: gậy liền tay (không nhảy về chỗ cũ)
        sm = await pg.evaluate("""() => { const p = ppRoots().find(r => r.prop), rid = window._rid; let worst = 0;
            for (let i = 0; i < S.frames.length - 1; i++) { const P = ppPoseAt(i, S.frames[i].dur * 0.95), sl = lqSlot(p, P); if (!sl || sl.k === 'back') continue;
              const M = ppMats(P), g = lqGrip(p), G = mApply(M[p.id], g.x, g.y), h = lqHand(rid, sl.k), t = h.tip || ppTipOf(h), T = mApply(M[h.id], t.x, t.y); worst = Math.max(worst, Math.hypot(G.x - T.x, G.y - T.y)); } return worst; }""")
        ok(sm <= 3, f'phát mượt: gậy vẫn trong tay ({sm:.2f})', errs)
        # undo / redo 3 lần: gậy không mất, không nhân đôi
        for k in range(3): await pg.evaluate("undo()")
        st = await pg.evaluate(STAFF); seq0 = ''.join({'back': 'B', 'R': 'R', 'L': 'L', 'free': 'f', 'none': '-'}[f['k']] for f in st['frames'])
        ok(st['n'] == 1 and set(seq0) == {'B'} and await pg.evaluate("S.frames.length") == n0, f'hoàn tác 3 bước: về gậy trên lưng ({seq0})', errs)
        for k in range(3): await pg.evaluate("redo()")
        st = await pg.evaluate(STAFF); seq2 = ''.join({'back': 'B', 'R': 'R', 'L': 'L', 'free': 'f', 'none': '-'}[f['k']] for f in st['frames'])
        ok(st['n'] == 1 and seq2 == seq, f'làm lại 3 bước: như trước ({seq2})', errs)
        # nhảy khi đang cầm gậy: gậy đi theo tay
        await pg.evaluate("() => { const i = S.frames.findIndex((f, j) => { const p = ppRoots().find(r => r.prop); return lqSlot(p, ppPoseFor0(f))?.k === 'L'; }); selectFrame(i); }")
        F0 = await pg.evaluate(FEET, await pg.evaluate("S.cur"))
        jr = await pg.evaluate("(T) => lqJump(window._rid, T, { hi: 'lo', air: 0.4, fx: 1, stay: 1 })", {'x': F0['x'] - 120, 'y': F0['y']})
        st = await pg.evaluate(STAFF)
        far = [(f['i'], round(f['d'], 2)) for f in st['frames'] if 'd' in f and f['d'] > 3]
        ok(jr.get('n') and st['n'] == 1 and not far, f'nhảy khi cầm gậy: gậy theo tay {far}', errs)
        # lưu / mở lại: chỗ giữ còn
        sv = await pg.evaluate("() => { const p = ppRoots().find(r => r.prop), m = ppPartMeta(p); return !!(m.hs && Object.keys(m.hs).length); }")
        ok(sv, 'chỗ giữ lưu qua ppPartMeta', errs)
        # ---------- giao diện: nút, hộp thoại, Menu, Tìm ----------
        await pg.evaluate("setTool('puppet')"); await pg.wait_for_timeout(200)
        ok(await pg.locator('#lqBtn').count() == 1, 'nút 🕊 Khinh công… có trên hàng Cử chỉ', errs)
        await pg.evaluate("void lqDialog()"); await pg.wait_for_timeout(300)
        for sel in ('#lqWho', '#lqHi', '#lqAir', '#lqX', '#lqY', '#lqPickBtn', '#lqGoBtn', '#lqProp', '[data-lqa="draw"]'):
            ok(await pg.locator('.ov ' + sel).count() == 1, 'hộp thoại có ' + sel, errs)
        await pg.screenshot(path='vl_a3_dialog.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        ok(await pg.evaluate("fdSearch('khinh cong').some(x => x.id === 'leap')"), '/ Tìm thấy Khinh công', errs)
        ok(await pg.evaluate("[...document.querySelectorAll('.ov')].length") == 0, 'Esc đóng hộp thoại', errs)
        if perr: print('PAGE ERRORS', perr[:3]); errs.append('page errors')
        await b.close()
    print('ERR', errs)
asyncio.run(main())
